import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const MESH_AI_RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: {
      type: 'string',
      description: 'Concise 1-2 sentence explanation of the edits applied, matching the user prompt language.',
    },
    operations: {
      type: 'array',
      description: 'Ordered list of mesh, material, transform, or primitive operations to apply to the 3D model.',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          type: {
            type: 'string',
            enum: [
              'clear_scene',
              'transform',
              'geometry',
              'material',
              'visibility',
              'add_primitive',
              'delete_part',
            ],
          },
          target: {
            type: 'string',
            description: 'Exact mesh name from the scene summary, or "all" / "selected" to target all meshes or the selected mesh.',
          },
          // Transform params
          position: {
            type: 'array',
            items: { type: 'number' },
            description: 'Relative or absolute [x, y, z] translation delta in meters.',
          },
          positionMode: {
            type: 'string',
            enum: ['add', 'set'],
          },
          rotationDeg: {
            type: 'array',
            items: { type: 'number' },
            description: 'Euler rotation [x, y, z] in degrees.',
          },
          rotationMode: {
            type: 'string',
            enum: ['add', 'set'],
          },
          scale: {
            type: 'array',
            items: { type: 'number' },
            description: 'Scale multiplier [x, y, z].',
          },
          uniformScale: {
            type: 'number',
            description: 'Uniform scale multiplier (e.g. 1.2 for +20%).',
          },
          centerPivot: { type: 'boolean' },
          groundToFloor: { type: 'boolean' },
          mirrorAxis: {
            type: 'string',
            enum: ['none', 'x', 'y', 'z'],
          },
          // Geometry modifier params
          modifier: {
            type: 'string',
            enum: [
              'smooth',
              'inflate',
              'taper_y',
              'twist_y',
              'bend_x',
              'flatten_y',
              'noise_sculpt',
              'extrude_face',
              'subdivide',
              'recompute_smooth_normals',
              'recompute_flat_normals',
              'flip_normals',
            ],
          },
          strength: {
            type: 'number',
            description: 'Modifier intensity (e.g. 0.05..0.6 for smooth/taper/bend, -0.05..0.08 for inflate, radians for twist).',
          },
          iterations: {
            type: 'integer',
            description: 'Iterations for Laplacian smooth (1..5).',
          },
          // Material params
          color: {
            type: 'string',
            description: 'Hex color string like #d4af37.',
          },
          gradientColor: {
            type: 'string',
            description: 'Secondary bottom/tip hex color for vertical gradient.',
          },
          gradientStrength: {
            type: 'number',
            description: '0..1 vertical gradient blend strength.',
          },
          normalPattern: {
            type: 'string',
            enum: [
              'smooth',
              'hair_strands',
              'silk_rib',
              'fabric_weave',
              'denim',
              'matte_porcelain',
              'wave_ripples',
            ],
          },
          normalStrength: { type: 'number' },
          roughness: { type: 'number' },
          metalness: { type: 'number' },
          clearcoat: { type: 'number' },
          emissiveColor: { type: 'string' },
          emissiveIntensity: { type: 'number' },
          opacity: { type: 'number' },
          wireframe: { type: 'boolean' },
          doubleSide: { type: 'boolean' },
          // Visibility params
          visible: { type: 'boolean' },
          // Add primitive params
          name: { type: 'string' },
          shape: {
            type: 'string',
            enum: [
              'sphere',
              'box',
              'cylinder',
              'cone',
              'torus',
              'capsule',
              'octahedron',
              'ring',
              'plane',
            ],
          },
        },
        required: ['type'],
      },
    },
  },
  required: ['summary', 'operations'],
};

const SYSTEM_INSTRUCTION = `You are a precision 3D OBJ/GLB mesh modeling & editing copilot inside Atelier Doll 3D.
The user gives natural-language instructions (often in Indonesian or English) to EITHER edit the currently loaded 3D OBJ/GLB model OR build a brand-new 3D model from scratch based on their prompt and any attached reference files (images, .zip archives, .obj, .glb).

You receive:
- Scene summary: list of mesh parts (names, vertex/triangle counts, bounding box, current transforms, and current PBR material properties).
- Currently selected part name (if any).
- Attached file summaries (images, .zip archive file lists, loaded .obj/.glb files) if the user attached files.
- Visual images: optionally a screenshot of the current 3D viewport AND/OR user-attached reference images (including images extracted from .zip archives).

Your job is to output ONLY valid JSON matching the schema with concrete, sensible operations that accurately fulfill the user's request:
1. Building from scratch vs Editing existing model:
   - If the user asks to CREATE / BUAT / GENERATE a brand-new object (especially when attaching a reference image of a hat, sword, helmet, character head, prop, furniture, etc. without an attached .obj/.glb), emit {"type": "clear_scene"} FIRST, followed by a thoughtful multi-part composition of "add_primitive" operations (with accurate positions, rotations, non-uniform scales, and matching PBR colors/materials) plus any "geometry" modifiers (taper_y, bend_x, smooth, subdivide, inflate) and a final {"type": "transform", "target": "all", "groundToFloor": true} so the created 3D model closely resembles the reference image and prompt!
   - If the user attached an .obj or .glb (or .zip containing a 3D model) OR wants to modify the currently loaded model, DO NOT emit "clear_scene"; instead edit the existing parts using "transform", "geometry", "material", "visibility", "delete_part", and/or "add_primitive" to add new accessories/details.
2. Target resolution:
   - Use "selected" when the user refers to the active/selected part or says "bagian ini" / "this part".
   - Use "all" when the user wants a whole-model change (e.g., scale model, make whole mesh gold/glossy, smooth whole model, ground to floor).
   - Use an exact part name from the scene summary (or a newly added primitive's name) when targeting a specific sub-mesh.
3. Material styling guidelines:
   - Match colors accurately from any attached reference image when present.
   - Glossy / mengkilap / clearcoat: roughness 0.12-0.24, clearcoat 0.85-1.0, metalness 0.05-0.25.
   - Metallic / chrome / gold / silver: metalness 0.85-1.0, roughness 0.12-0.28, clearcoat 0.5-0.8, appropriate hex color (gold #e2b857, silver #cfd8e3, rose gold #d99b8c, obsidian #1d202b).
   - Matte / doff / clay / porcelain: roughness 0.72-0.92, metalness 0.0, clearcoat 0.0-0.1, optional normalPattern "matte_porcelain".
   - Gradient / gradasi: set color (top), gradientColor (bottom/tip), and gradientStrength (0.65-1.0).
   - Neon / glow / cyber: set emissiveColor and emissiveIntensity (0.8-2.0).
   - Fabric / kain / denim / rambut: pick matching normalPattern ("fabric_weave", "denim", "silk_rib", "hair_strands") and normalStrength (0.6-1.4).
4. Geometry modifiers:
   - "subdivide" / tambah titik grid: increases mesh vertex/wireframe density for finer sculpting.
   - "smooth" / haluskan: modifier "smooth", strength 0.25-0.55, iterations 1-3.
   - "inflate" / tebalkan / gembungkan: modifier "inflate", strength 0.01-0.06 (or negative -0.01..-0.04 to slim/shrink along normals).
   - "taper_y" / runcingkan ke atas: modifier "taper_y", strength 0.2-0.6 (positive narrows top, negative widens top).
   - "twist_y" / puntir: modifier "twist_y", strength 0.5-2.0 (radians).
   - "bend_x" / lengkungkan: modifier "bend_x", strength 0.2-0.8.
   - "extrude_face": pushes front/face region outward or inward.
   - "noise_sculpt" / tekstur organik / berbatu: modifier "noise_sculpt", strength 0.015-0.05.
   - "recompute_flat_normals" for low-poly / faceted look; "recompute_smooth_normals" for smooth shading.
5. Adding primitives ("add_primitive"):
   - Available shapes: sphere, box, cylinder, cone, torus, capsule, octahedron, ring, plane.
   - Position and scale thoughtfully (in meters, centered near X=0, Z=0, Y>=0) so all parts connect seamlessly with no floating gaps.
6. Always reply with a concise, friendly summary in the same language as the user's prompt.`;

interface MeshAIMeshPartSummary {
  name: string;
  vertexCount: number;
  triangleCount: number;
  visible: boolean;
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: [number, number, number];
  color: string;
  roughness: number;
  metalness: number;
}

interface MeshAIAttachmentPayload {
  name: string;
  kind: 'image' | 'zip' | 'obj' | 'glb';
  summary?: string;
  imagesBase64?: string[];
}

interface MeshAIRequestBody {
  prompt?: string;
  selectedMeshName?: string | null;
  modelName?: string;
  bounds?: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  };
  parts?: MeshAIMeshPartSummary[];
  snapshotBase64?: string | null;
  attachments?: MeshAIAttachmentPayload[];
}

async function createAppServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/mesh-ai', async (req, res) => {
    try {
      const clientKeyHeader = req.headers['x-gemini-api-key'];
      const apiKey =
        (typeof clientKeyHeader === 'string' && clientKeyHeader.trim().length > 10
          ? clientKeyHeader.trim()
          : null) || process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY belum terkonfigurasi. Masukkan API Key Anda di kolom input aplikasi atau melalui panel Secrets.',
        });
      }

      const body = (req.body ?? {}) as MeshAIRequestBody;
      const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 6) : [];
      let prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt && attachments.length > 0) {
        prompt =
          'Buatkan atau sesuaikan model 3D di scene agar sesuai dengan file lampiran referensi yang diberikan.';
      }
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt perintah AI tidak boleh kosong.' });
      }
      if (prompt.length > 2500) {
        return res.status(400).json({ error: 'Prompt terlalu panjang (maksimal 2500 karakter).' });
      }

      const parts = Array.isArray(body.parts) ? body.parts.slice(0, 60) : [];
      const sceneContextText = JSON.stringify(
        {
          modelName: body.modelName || 'Untitled Model',
          selectedMeshName: body.selectedMeshName || null,
          bounds: body.bounds || null,
          partCount: parts.length,
          parts,
        },
        null,
        2,
      );

      const attachmentSummaryLines = attachments.map(
        (att, idx) => `${idx + 1}. [${att.kind.toUpperCase()}] ${att.name}${att.summary ? ` — ${att.summary}` : ''}`,
      );
      const attachmentsBlock =
        attachmentSummaryLines.length > 0
          ? `\n\nAttached Reference Files:\n${attachmentSummaryLines.join('\n')}`
          : '';

      const userPromptText = `Scene Summary:\n${sceneContextText}${attachmentsBlock}\n\nUser Instruction:\n${prompt}`;

      const inputContent: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; data: string; mime_type: 'image/jpeg' | 'image/png' }
      > = [{ type: 'text', text: userPromptText }];

      const appendDataUrlImage = (dataUrl: string | null | undefined, label?: string) => {
        if (typeof dataUrl !== 'string' || dataUrl.length < 64) return false;
        const match = dataUrl.match(/^data:(image\/(?:png|jpeg));base64,(.+)$/);
        if (!match || match[2].length >= 4_500_000) return false;
        if (label) {
          inputContent.push({ type: 'text', text: label });
        }
        inputContent.push({
          type: 'image',
          mime_type: match[1] as 'image/png' | 'image/jpeg',
          data: match[2],
        });
        return true;
      };

      // Attach current 3D viewport snapshot first (if enabled)
      appendDataUrlImage(body.snapshotBase64, 'Current 3D Viewport Snapshot:');

      // Attach up to 4 user-uploaded reference images (direct images or extracted from .zip)
      let attachedImagesCount = 0;
      for (const att of attachments) {
        if (!Array.isArray(att.imagesBase64)) continue;
        for (const imgUrl of att.imagesBase64) {
          if (attachedImagesCount >= 4) break;
          if (appendDataUrlImage(imgUrl, `Reference Image from "${att.name}":`)) {
            attachedImagesCount += 1;
          }
        }
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction: SYSTEM_INSTRUCTION,
        input: inputContent,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: MESH_AI_RESPONSE_SCHEMA,
        },
      });

      const rawText = interaction.output_text;
      if (!rawText) {
        return res.status(502).json({
          error: 'Model AI tidak mengembalikan output JSON. Silakan coba ulangi perintah Anda.',
        });
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return res.status(502).json({
          error: 'Gagal membaca respons terstruktur dari AI. Silakan coba lagi.',
        });
      }

      return res.json(parsed);
    } catch (err: unknown) {
      console.error('[POST /api/mesh-ai] Error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menghubungi layanan Gemini AI.';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Doll 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

createAppServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
