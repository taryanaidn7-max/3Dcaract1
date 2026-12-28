import * as THREE from 'three';
import JSZip from 'jszip';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { BoneAttachTarget, GLBNormalPatternId, ModularSlotCategory } from '../types/character';
import { exportObjectToGLBBuffer } from './exporters';
import { getProceduralNormalMap } from './glbMaterials';

export type GeometryModifierId =
  | 'smooth'
  | 'inflate'
  | 'taper_y'
  | 'twist_y'
  | 'bend_x'
  | 'flatten_y'
  | 'noise_sculpt'
  | 'extrude_face'
  | 'subdivide'
  | 'recompute_smooth_normals'
  | 'recompute_flat_normals'
  | 'flip_normals';

export type PrimitiveShapeId =
  | 'sphere'
  | 'box'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'capsule'
  | 'octahedron'
  | 'ring'
  | 'plane';

export type StarterModelId = 'anime_crown' | 'mecha_visor' | 'katana_blade' | 'sculpt_bust' | 'full_face';

export interface AIAttachmentItem {
  id: string;
  name: string;
  kind: 'image' | 'zip' | 'obj' | 'glb';
  sizeBytes: number;
  summary: string;
  previewUrl?: string;
  imagesBase64: string[];
  extractedMesh?: {
    group: THREE.Group;
    fileName: string;
    format: 'obj' | 'glb';
  } | null;
}

export interface WeldedVertexData {
  clusters: number[][];
  clusterOf: Int32Array;
  positions: Float32Array;
}

export interface EditorMaterialProps {
  color: string;
  gradientColor: string;
  gradientStrength: number;
  normalPattern: GLBNormalPatternId;
  normalStrength: number;
  roughness: number;
  metalness: number;
  clearcoat: number;
  emissiveColor: string;
  emissiveIntensity: number;
  opacity: number;
  wireframe: boolean;
  doubleSide: boolean;
}

export interface EditorPartInfo {
  id: string;
  name: string;
  vertexCount: number;
  triangleCount: number;
  visible: boolean;
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: [number, number, number];
  material: EditorMaterialProps;
}

export interface MeshAIOperation {
  type:
    | 'clear_scene'
    | 'transform'
    | 'geometry'
    | 'material'
    | 'visibility'
    | 'add_primitive'
    | 'delete_part';
  target?: string;
  position?: [number, number, number];
  positionMode?: 'add' | 'set';
  rotationDeg?: [number, number, number];
  rotationMode?: 'add' | 'set';
  scale?: [number, number, number];
  uniformScale?: number;
  centerPivot?: boolean;
  groundToFloor?: boolean;
  mirrorAxis?: 'none' | 'x' | 'y' | 'z';
  modifier?: GeometryModifierId;
  strength?: number;
  iterations?: number;
  color?: string;
  gradientColor?: string;
  gradientStrength?: number;
  normalPattern?: GLBNormalPatternId;
  normalStrength?: number;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  emissiveColor?: string;
  emissiveIntensity?: number;
  opacity?: number;
  wireframe?: boolean;
  doubleSide?: boolean;
  visible?: boolean;
  name?: string;
  shape?: PrimitiveShapeId;
}

export interface MeshAIResponse {
  summary: string;
  operations: MeshAIOperation[];
}

let partIdCounter = 1;
function nextPartId(): string {
  partIdCounter += 1;
  return `part_${Date.now().toString(36)}_${partIdCounter}`;
}

export function createDefaultEditorMaterial(color = '#c7ccd8'): EditorMaterialProps {
  return {
    color,
    gradientColor: '#4c5672',
    gradientStrength: 0,
    normalPattern: 'smooth',
    normalStrength: 0.9,
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 0.15,
    emissiveColor: '#7c5cff',
    emissiveIntensity: 0,
    opacity: 1,
    wireframe: false,
    doubleSide: true,
  };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function sanitizeFileName(name: string): string {
  return (
    name
      .replace(/\.(obj|glb|gltf)$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'edited_mesh'
  );
}

function ensureUVAttribute(geom: THREE.BufferGeometry): void {
  if (geom.getAttribute('uv')) return;
  const pos = geom.getAttribute('position');
  if (!pos) return;
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  const minY = bb ? bb.min.y : -0.5;
  const spanY = bb ? Math.max(0.001, bb.max.y - bb.min.y) : 1;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uvs[i * 2] = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    uvs[i * 2 + 1] = THREE.MathUtils.clamp((y - minY) / spanY, 0, 1);
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function normalizeEditableMesh(mesh: THREE.Mesh, fallbackIndex: number): void {
  if (!mesh.userData.editorId) {
    mesh.userData.editorId = nextPartId();
  }
  if (!mesh.name || !mesh.name.trim()) {
    mesh.name = `Mesh_${fallbackIndex}`;
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Ensure standalone mutable BufferGeometry
  if (!mesh.geometry.getAttribute('normal')) {
    mesh.geometry.computeVertexNormals();
  }
  ensureUVAttribute(mesh.geometry);
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();

  const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const stdMat = rawMat as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | undefined;

  const baseHex =
    stdMat && 'color' in stdMat && stdMat.color instanceof THREE.Color
      ? `#${stdMat.color.getHexString()}`
      : '#c7ccd8';
  const emissiveHex =
    stdMat && 'emissive' in stdMat && stdMat.emissive instanceof THREE.Color
      ? `#${stdMat.emissive.getHexString()}`
      : '#7c5cff';

  const editorMat: EditorMaterialProps = mesh.userData.editorMat
    ? { ...mesh.userData.editorMat }
    : {
        color: baseHex,
        gradientColor: '#3a4259',
        gradientStrength: 0,
        normalPattern: 'smooth',
        normalStrength: 0.9,
        roughness: typeof stdMat?.roughness === 'number' ? stdMat.roughness : 0.38,
        metalness: typeof stdMat?.metalness === 'number' ? stdMat.metalness : 0.1,
        clearcoat:
          stdMat && 'clearcoat' in stdMat && typeof stdMat.clearcoat === 'number'
            ? stdMat.clearcoat
            : 0.1,
        emissiveColor: emissiveHex === '#000000' ? '#7c5cff' : emissiveHex,
        emissiveIntensity:
          typeof stdMat?.emissiveIntensity === 'number' && emissiveHex !== '#000000'
            ? stdMat.emissiveIntensity
            : 0,
        opacity: typeof stdMat?.opacity === 'number' ? stdMat.opacity : 1,
        wireframe: Boolean(stdMat?.wireframe),
        doubleSide: true,
      };

  const physMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(editorMat.color),
    roughness: editorMat.roughness,
    metalness: editorMat.metalness,
    clearcoat: editorMat.clearcoat,
    clearcoatRoughness: THREE.MathUtils.clamp(0.45 - editorMat.clearcoat * 0.35, 0.05, 0.7),
    emissive: new THREE.Color(editorMat.emissiveColor),
    emissiveIntensity: editorMat.emissiveIntensity,
    opacity: editorMat.opacity,
    transparent: editorMat.opacity < 0.99 || Boolean(stdMat?.transparent),
    wireframe: editorMat.wireframe,
    side: editorMat.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    map: stdMat?.map ?? null,
    alphaMap: stdMat?.alphaMap ?? null,
    normalMap: stdMat?.normalMap ?? null,
    envMapIntensity: 0.75,
  });

  mesh.userData.origNormalMap = stdMat?.normalMap ?? null;
  mesh.userData.editorMat = editorMat;
  mesh.material = physMat;
  applyEditorMaterialToMesh(mesh, editorMat);
}

/**
 * Flattens nested loaded hierarchy into direct children of a clean root group
 * (baking parent transforms cleanly onto each mesh) so per-part TransformControls
 * and exports work reliably for both OBJ and GLB files.
 */
function flattenToEditableRoot(sourceObject: THREE.Object3D, rootName: string): THREE.Group {
  const root = new THREE.Group();
  root.name = rootName;
  sourceObject.updateMatrixWorld(true);

  const usedNames = new Set<string>();
  let idx = 1;

  sourceObject.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const srcMesh = child as THREE.Mesh;
    const geom = srcMesh.geometry.clone();

    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    srcMesh.matrixWorld.decompose(pos, quat, scl);

    const rawName = (srcMesh.name || `Mesh_${idx}`).trim();
    let uniqueName = rawName;
    let suffix = 2;
    while (usedNames.has(uniqueName)) {
      uniqueName = `${rawName}_${suffix++}`;
    }
    usedNames.add(uniqueName);

    const mesh = new THREE.Mesh(geom, srcMesh.material);
    mesh.name = uniqueName;
    mesh.position.copy(pos);
    mesh.quaternion.copy(quat);
    mesh.scale.copy(scl);
    normalizeEditableMesh(mesh, idx);
    root.add(mesh);
    idx += 1;
  });

  normalizeModelScale(root, 1.25);
  groundModelToFloor(root);
  return root;
}

export async function loadMeshFromData(
  data: ArrayBuffer | string,
  fileName: string,
): Promise<{ group: THREE.Group; format: 'obj' | 'glb' }> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.obj')) {
    const text =
      typeof data === 'string' ? data : new TextDecoder('utf-8').decode(data);
    const loader = new OBJLoader();
    const parsed = loader.parse(text);
    const group = flattenToEditableRoot(parsed, fileName);
    if (group.children.length === 0) {
      throw new Error('File OBJ tidak mengandung mesh geometry yang valid.');
    }
    return { group, format: 'obj' };
  }

  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const buffer =
      typeof data === 'string' ? new TextEncoder().encode(data).buffer : data;
    const loader = new GLTFLoader();
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      loader.parse(buffer, '', resolve, reject);
    });
    const group = flattenToEditableRoot(gltf.scene, fileName);
    if (group.children.length === 0) {
      throw new Error('File GLB/GLTF tidak mengandung mesh geometry yang valid.');
    }
    return { group, format: 'glb' };
  }

  throw new Error('Format tidak didukung. Pilih file .obj, .glb, atau .gltf.');
}

export async function loadMeshFileForEditor(
  file: File,
): Promise<{ group: THREE.Group; format: 'obj' | 'glb' }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.obj')) {
    const text = await file.text();
    return loadMeshFromData(text, file.name);
  }
  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const buffer = await file.arrayBuffer();
    return loadMeshFromData(buffer, file.name);
  }
  throw new Error('Format tidak didukung. Pilih file .obj, .glb, atau .gltf.');
}

async function compressImageBlobToDataUrl(blob: Blob, maxDim = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Gagal memproses gambar referensi.'));
          return;
        }
        ctx.fillStyle = '#141722';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('File gambar tidak dapat dibaca.'));
    };
    img.src = url;
  });
}

export async function processAIAttachmentFile(file: File): Promise<AIAttachmentItem> {
  const id = `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const lower = file.name.toLowerCase();

  // 1. Image attachment
  if (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(lower)
  ) {
    const dataUrl = await compressImageBlobToDataUrl(file, 1024);
    return {
      id,
      name: file.name,
      kind: 'image',
      sizeBytes: file.size,
      summary: `Gambar referensi "${file.name}" (${Math.round(file.size / 1024)} KB)`,
      previewUrl: dataUrl,
      imagesBase64: [dataUrl],
      extractedMesh: null,
    };
  }

  // 2. Direct OBJ / GLB / GLTF attachment
  if (lower.endsWith('.obj') || lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const loaded = await loadMeshFileForEditor(file);
    const partList = extractEditorParts(loaded.group);
    const totalTris = partList.reduce((acc, p) => acc + p.triangleCount, 0);
    return {
      id,
      name: file.name,
      kind: loaded.format === 'obj' ? 'obj' : 'glb',
      sizeBytes: file.size,
      summary: `Model 3D ${loaded.format.toUpperCase()} "${file.name}" (${partList.length} part, ${totalTris.toLocaleString()} tris)`,
      imagesBase64: [],
      extractedMesh: {
        group: loaded.group,
        fileName: file.name,
        format: loaded.format,
      },
    };
  }

  // 3. ZIP archive attachment (extracts .glb/.gltf/.obj + up to 3 reference images)
  if (lower.endsWith('.zip') || file.type === 'application/zip' || file.type === 'application/x-zip-compressed') {
    const zip = await JSZip.loadAsync(file);
    const entryNames: string[] = [];
    let meshEntry: { name: string; file: JSZip.JSZipObject } | null = null;
    const imageEntries: Array<{ name: string; file: JSZip.JSZipObject }> = [];

    zip.forEach((relativePath, entry) => {
      if (entry.dir) return;
      if (relativePath.startsWith('__MACOSX/') || relativePath.split('/').pop()?.startsWith('.')) {
        return;
      }
      entryNames.push(relativePath);
      const lpath = relativePath.toLowerCase();
      if (!meshEntry && (lpath.endsWith('.glb') || lpath.endsWith('.gltf') || lpath.endsWith('.obj'))) {
        meshEntry = { name: relativePath.split('/').pop() || relativePath, file: entry };
      } else if (/\.(png|jpe?g|webp)$/i.test(lpath) && imageEntries.length < 3) {
        imageEntries.push({ name: relativePath.split('/').pop() || relativePath, file: entry });
      }
    });

    let extractedMesh: AIAttachmentItem['extractedMesh'] = null;
    if (meshEntry) {
      const target = meshEntry as { name: string; file: JSZip.JSZipObject };
      const isObj = target.name.toLowerCase().endsWith('.obj');
      const data = isObj
        ? await target.file.async('string')
        : await target.file.async('arraybuffer');
      const loaded = await loadMeshFromData(data, target.name);
      extractedMesh = {
        group: loaded.group,
        fileName: target.name,
        format: loaded.format,
      };
    }

    const imagesBase64: string[] = [];
    for (const imgEntry of imageEntries) {
      try {
        const blob = await imgEntry.file.async('blob');
        const dataUrl = await compressImageBlobToDataUrl(blob, 1024);
        imagesBase64.push(dataUrl);
      } catch {
        // Skip unreadable image inside zip
      }
    }

    const summaryParts = [
      `Arsip ZIP "${file.name}" (${entryNames.length} file: ${entryNames.slice(0, 8).join(', ')}${entryNames.length > 8 ? ', ...' : ''})`,
    ];
    if (extractedMesh) {
      summaryParts.push(`berisi mesh 3D "${extractedMesh.fileName}"`);
    }
    if (imagesBase64.length > 0) {
      summaryParts.push(`${imagesBase64.length} gambar referensi/tekstur`);
    }

    return {
      id,
      name: file.name,
      kind: 'zip',
      sizeBytes: file.size,
      summary: summaryParts.join(' — '),
      previewUrl: imagesBase64[0],
      imagesBase64,
      extractedMesh,
    };
  }

  throw new Error(
    `Format "${file.name}" tidak didukung. Lampirkan gambar (PNG/JPG/WebP), .zip, .obj, atau .glb.`,
  );
}

export function createStarterModel(id: StarterModelId): { group: THREE.Group; name: string } {
  const root = new THREE.Group();

  const addPart = (
    name: string,
    geometry: THREE.BufferGeometry,
    matPatch: Partial<EditorMaterialProps>,
    position: [number, number, number] = [0, 0, 0],
    rotation: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
  ) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial());
    mesh.name = name;
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.scale.set(...scale);
    mesh.userData.editorMat = { ...createDefaultEditorMaterial(), ...matPatch };
    normalizeEditableMesh(mesh, root.children.length + 1);
    root.add(mesh);
  };

  if (id === 'anime_crown') {
    root.name = 'Royal_Crown_Tiara.glb';
    addPart(
      'Crown_Band',
      new THREE.TorusGeometry(0.42, 0.055, 22, 64),
      { color: '#e6c162', metalness: 0.88, roughness: 0.2, clearcoat: 0.65 },
      [0, 0.14, 0],
      [Math.PI / 2, 0, 0],
    );
    const spikeCount = 7;
    for (let i = 0; i < spikeCount; i++) {
      const angle = (i / spikeCount) * Math.PI * 2;
      const isCenter = i === 0;
      const h = isCenter ? 0.34 : 0.22;
      addPart(
        isCenter ? 'Center_Spire' : `Crown_Spike_${i}`,
        new THREE.ConeGeometry(isCenter ? 0.075 : 0.052, h, 20, 4),
        { color: '#f1cf74', metalness: 0.9, roughness: 0.18, clearcoat: 0.7 },
        [Math.sin(angle) * 0.41, 0.14 + h * 0.45, Math.cos(angle) * 0.41],
        [0, angle, 0],
      );
    }
    addPart(
      'Front_Gemstone',
      new THREE.OctahedronGeometry(0.082, 1),
      {
        color: '#e13b72',
        gradientColor: '#7b1fa2',
        gradientStrength: 0.65,
        metalness: 0.12,
        roughness: 0.08,
        clearcoat: 1.0,
        emissiveColor: '#ff3d81',
        emissiveIntensity: 0.45,
      },
      [0, 0.25, 0.45],
      [0, 0, 0],
      [0.85, 1.25, 0.65],
    );
    groundModelToFloor(root);
    return { group: root, name: 'Royal_Crown_Tiara.glb' };
  }

  if (id === 'mecha_visor') {
    root.name = 'Cyber_Mecha_Visor.glb';
    addPart(
      'Visor_Frame',
      new THREE.TorusGeometry(0.42, 0.068, 20, 48, Math.PI * 1.18),
      { color: '#272c3a', metalness: 0.78, roughness: 0.28, clearcoat: 0.5 },
      [0, 0.22, -0.05],
      [Math.PI / 2, 0, -Math.PI * 0.09],
    );
    addPart(
      'Neon_Lens',
      new THREE.CylinderGeometry(0.41, 0.41, 0.17, 40, 4, true, -Math.PI * 0.45, Math.PI * 0.9),
      {
        color: '#19d3ff',
        gradientColor: '#6d5cff',
        gradientStrength: 0.8,
        roughness: 0.08,
        metalness: 0.2,
        clearcoat: 1.0,
        emissiveColor: '#19d3ff',
        emissiveIntensity: 0.85,
        opacity: 0.86,
      },
      [0, 0.22, -0.05],
      [0, 0, 0],
    );
    addPart(
      'Left_Ear_Pod',
      new THREE.CylinderGeometry(0.11, 0.11, 0.09, 28, 2),
      { color: '#394156', metalness: 0.82, roughness: 0.24, clearcoat: 0.6 },
      [-0.44, 0.22, -0.08],
      [0, 0, Math.PI / 2],
    );
    addPart(
      'Right_Ear_Pod',
      new THREE.CylinderGeometry(0.11, 0.11, 0.09, 28, 2),
      { color: '#394156', metalness: 0.82, roughness: 0.24, clearcoat: 0.6 },
      [0.44, 0.22, -0.08],
      [0, 0, Math.PI / 2],
    );
    groundModelToFloor(root);
    return { group: root, name: 'Cyber_Mecha_Visor.glb' };
  }

  if (id === 'katana_blade') {
    root.name = 'Stylized_Katana.obj';
    addPart(
      'Katana_Blade',
      new THREE.BoxGeometry(0.036, 0.96, 0.068, 4, 24, 4),
      {
        color: '#dde4ef',
        gradientColor: '#8d9bb3',
        gradientStrength: 0.55,
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.7,
      },
      [0, 0.72, 0],
    );
    addPart(
      'Tsuba_Guard',
      new THREE.CylinderGeometry(0.11, 0.11, 0.028, 32, 2),
      { color: '#d4a84f', metalness: 0.86, roughness: 0.26, clearcoat: 0.5 },
      [0, 0.24, 0],
    );
    addPart(
      'Tsuka_Grip',
      new THREE.CylinderGeometry(0.032, 0.036, 0.26, 24, 8),
      {
        color: '#252130',
        normalPattern: 'fabric_weave',
        normalStrength: 1.2,
        roughness: 0.74,
        metalness: 0.05,
        clearcoat: 0.05,
      },
      [0, 0.1, 0],
    );
    groundModelToFloor(root);
    return { group: root, name: 'Stylized_Katana.obj' };
  }

  if (id === 'full_face') {
    root.name = 'Full_Anime_Face.glb';
    addPart(
      'Skull_Head',
      new THREE.SphereGeometry(0.38, 24, 18),
      { color: '#f5d6c6', roughness: 0.55, metalness: 0.02, clearcoat: 0.15 },
      [0, 0.52, 0],
      [0, 0, 0],
      [0.88, 1.08, 0.94],
    );
    addPart(
      'Left_Eye',
      new THREE.SphereGeometry(0.068, 18, 14),
      {
        color: '#2d4b8e',
        gradientColor: '#19d3ff',
        gradientStrength: 0.55,
        roughness: 0.1,
        metalness: 0.1,
        clearcoat: 0.95,
      },
      [-0.125, 0.56, 0.295],
      [0, 0, 0],
      [1, 1.05, 0.65],
    );
    addPart(
      'Right_Eye',
      new THREE.SphereGeometry(0.068, 18, 14),
      {
        color: '#2d4b8e',
        gradientColor: '#19d3ff',
        gradientStrength: 0.55,
        roughness: 0.1,
        metalness: 0.1,
        clearcoat: 0.95,
      },
      [0.125, 0.56, 0.295],
      [0, 0, 0],
      [1, 1.05, 0.65],
    );
    addPart(
      'Nose_Bridge',
      new THREE.ConeGeometry(0.036, 0.095, 12, 2),
      { color: '#efcbb8', roughness: 0.52, metalness: 0.02 },
      [0, 0.465, 0.345],
      [Math.PI * 0.42, 0, 0],
      [0.85, 0.9, 0.72],
    );
    addPart(
      'Mouth_Lips',
      new THREE.CapsuleGeometry(0.016, 0.085, 8, 16),
      { color: '#d97188', roughness: 0.32, metalness: 0.05, clearcoat: 0.45 },
      [0, 0.345, 0.32],
      [0, 0, Math.PI / 2],
      [1, 1, 0.7],
    );
    groundModelToFloor(root);
    return { group: root, name: 'Full_Anime_Face.glb' };
  }

  // Default: sculpt_bust
  root.name = 'Sculpt_Artifact.obj';
  addPart(
    'Sculpt_Core',
    new THREE.SphereGeometry(0.38, 48, 36),
    {
      color: '#cfd6e6',
      gradientColor: '#7b87a8',
      gradientStrength: 0.35,
      roughness: 0.35,
      metalness: 0.1,
      clearcoat: 0.25,
    },
    [0, 0.52, 0],
  );
  addPart(
    'Pedestal_Base',
    new THREE.CylinderGeometry(0.28, 0.34, 0.16, 40, 4),
    { color: '#2b3040', roughness: 0.5, metalness: 0.45, clearcoat: 0.3 },
    [0, 0.08, 0],
  );
  groundModelToFloor(root);
  return { group: root, name: 'Sculpt_Artifact.obj' };
}

export function getEditableMeshes(root: THREE.Group): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshes.push(child as THREE.Mesh);
    }
  });
  return meshes;
}

export function findMeshByEditorId(root: THREE.Group, id: string | null): THREE.Mesh | null {
  if (!id) return null;
  for (const m of getEditableMeshes(root)) {
    if (m.userData.editorId === id) return m;
  }
  return null;
}

export function extractEditorParts(root: THREE.Group): EditorPartInfo[] {
  return getEditableMeshes(root).map((mesh) => {
    const pos = mesh.geometry.getAttribute('position');
    const idx = mesh.geometry.getIndex();
    const vertexCount = pos ? pos.count : 0;
    const triangleCount = idx ? Math.floor(idx.count / 3) : Math.floor(vertexCount / 3);
    const mat: EditorMaterialProps =
      mesh.userData.editorMat ?? createDefaultEditorMaterial();
    return {
      id: String(mesh.userData.editorId),
      name: mesh.name || 'Unnamed',
      vertexCount,
      triangleCount,
      visible: mesh.visible,
      position: [
        Number(mesh.position.x.toFixed(4)),
        Number(mesh.position.y.toFixed(4)),
        Number(mesh.position.z.toFixed(4)),
      ],
      rotationDeg: [
        Number(THREE.MathUtils.radToDeg(mesh.rotation.x).toFixed(1)),
        Number(THREE.MathUtils.radToDeg(mesh.rotation.y).toFixed(1)),
        Number(THREE.MathUtils.radToDeg(mesh.rotation.z).toFixed(1)),
      ],
      scale: [
        Number(mesh.scale.x.toFixed(3)),
        Number(mesh.scale.y.toFixed(3)),
        Number(mesh.scale.z.toFixed(3)),
      ],
      material: { ...mat },
    };
  });
}

export function applyEditorMaterialToMesh(
  mesh: THREE.Mesh,
  patch: Partial<EditorMaterialProps>,
): void {
  const prev: EditorMaterialProps = mesh.userData.editorMat ?? createDefaultEditorMaterial();
  const next: EditorMaterialProps = {
    ...prev,
    ...patch,
    gradientStrength: THREE.MathUtils.clamp(patch.gradientStrength ?? prev.gradientStrength, 0, 1),
    normalStrength: THREE.MathUtils.clamp(patch.normalStrength ?? prev.normalStrength, 0, 2.5),
    roughness: THREE.MathUtils.clamp(patch.roughness ?? prev.roughness, 0.04, 1),
    metalness: THREE.MathUtils.clamp(patch.metalness ?? prev.metalness, 0, 1),
    clearcoat: THREE.MathUtils.clamp(patch.clearcoat ?? prev.clearcoat, 0, 1),
    emissiveIntensity: THREE.MathUtils.clamp(patch.emissiveIntensity ?? prev.emissiveIntensity, 0, 3),
    opacity: THREE.MathUtils.clamp(patch.opacity ?? prev.opacity, 0.08, 1),
  };
  mesh.userData.editorMat = next;

  let mat = mesh.material as THREE.MeshPhysicalMaterial;
  if (!(mat instanceof THREE.MeshPhysicalMaterial)) {
    mat = new THREE.MeshPhysicalMaterial();
    mesh.material = mat;
  }

  // Vertical vertex-color gradient inside mesh local Y bounds
  const geom = mesh.geometry;
  const posAttr = geom.getAttribute('position');
  if (posAttr && next.gradientStrength > 0.01) {
    geom.computeBoundingBox();
    const bb = geom.boundingBox;
    const minY = bb ? bb.min.y : -0.5;
    const maxY = bb ? bb.max.y : 0.5;
    const spanY = Math.max(0.0005, maxY - minY);

    const topCol = new THREE.Color(next.color);
    const botCol = new THREE.Color(next.gradientColor);
    const mixedBot = topCol.clone().lerp(botCol, next.gradientStrength);
    const tmpCol = new THREE.Color();

    const colors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      const t = THREE.MathUtils.clamp((maxY - posAttr.getY(i)) / spanY, 0, 1);
      tmpCol.copy(topCol).lerp(mixedBot, t);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    mat.vertexColors = true;
    mat.color.set('#ffffff');
  } else {
    if (geom.getAttribute('color')) {
      geom.deleteAttribute('color');
    }
    mat.vertexColors = false;
    mat.color.set(next.color);
  }

  const procNormal = getProceduralNormalMap(next.normalPattern);
  const origNormal = (mesh.userData.origNormalMap as THREE.Texture | null) ?? null;
  mat.normalMap = procNormal || origNormal;
  mat.normalScale.set(next.normalStrength, next.normalStrength);

  mat.roughness = next.roughness;
  mat.metalness = next.metalness;
  mat.clearcoat = next.clearcoat;
  mat.clearcoatRoughness = THREE.MathUtils.clamp(0.45 - next.clearcoat * 0.37, 0.04, 0.72);
  mat.emissive.set(next.emissiveColor);
  mat.emissiveIntensity = next.emissiveIntensity;
  mat.opacity = next.opacity;
  mat.transparent = next.opacity < 0.99 || Boolean(mat.alphaMap);
  mat.wireframe = next.wireframe;
  mat.side = next.doubleSide ? THREE.DoubleSide : THREE.FrontSide;
  mat.envMapIntensity = 0.55 + next.clearcoat * 0.55 + next.metalness * 0.45;
  mat.needsUpdate = true;
}

/**
 * Spatial-hash welded vertex adjacency so Laplacian smoothing & normal welding
 * work seamlessly even on unindexed OBJ meshes without tearing UV/face seams.
 */
function buildWeldedVertexClusters(pos: THREE.BufferAttribute, precision = 1e4): {
  clusterOf: Int32Array;
  clusters: number[][];
} {
  const count = pos.count;
  const clusterOf = new Int32Array(count);
  const clusters: number[][] = [];
  const keyMap = new Map<string, number>();

  for (let i = 0; i < count; i++) {
    const key = `${Math.round(pos.getX(i) * precision)},${Math.round(pos.getY(i) * precision)},${Math.round(pos.getZ(i) * precision)}`;
    let cid = keyMap.get(key);
    if (cid === undefined) {
      cid = clusters.length;
      keyMap.set(key, cid);
      clusters.push([i]);
    } else {
      clusters[cid].push(i);
    }
    clusterOf[i] = cid;
  }
  return { clusterOf, clusters };
}

function computeWeldedSmoothNormals(geom: THREE.BufferGeometry): void {
  geom.computeVertexNormals();
  const pos = geom.getAttribute('position') as THREE.BufferAttribute | undefined;
  const norm = geom.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!pos || !norm) return;

  const { clusters } = buildWeldedVertexClusters(pos);
  const acc = new THREE.Vector3();
  for (const verts of clusters) {
    if (verts.length <= 1) continue;
    acc.set(0, 0, 0);
    for (const vi of verts) {
      acc.x += norm.getX(vi);
      acc.y += norm.getY(vi);
      acc.z += norm.getZ(vi);
    }
    if (acc.lengthSq() > 1e-8) {
      acc.normalize();
      for (const vi of verts) {
        norm.setXYZ(vi, acc.x, acc.y, acc.z);
      }
    }
  }
  norm.needsUpdate = true;
}

export function getWeldedVertexData(mesh: THREE.Mesh): WeldedVertexData {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos || pos.count === 0) {
    return { clusters: [], clusterOf: new Int32Array(0), positions: new Float32Array(0) };
  }
  const { clusters, clusterOf } = buildWeldedVertexClusters(pos);
  const positions = new Float32Array(clusters.length * 3);
  for (let c = 0; c < clusters.length; c++) {
    const rep = clusters[c][0];
    positions[c * 3] = pos.getX(rep);
    positions[c * 3 + 1] = pos.getY(rep);
    positions[c * 3 + 2] = pos.getZ(rep);
  }
  return { clusters, clusterOf, positions };
}

export function captureVertexBasePositions(mesh: THREE.Mesh): Float32Array {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos) return new Float32Array(0);
  return new Float32Array(pos.array as Float32Array);
}

/**
 * Blender-style interactive vertex dragging with optional Proportional Editing falloff.
 * Operates on welded vertex clusters so UV seams never tear apart.
 */
export function moveVertexClusterWithFalloff(
  mesh: THREE.Mesh,
  baseRawPositions: Float32Array,
  welded: WeldedVertexData,
  clusterIdx: number,
  localDelta: THREE.Vector3,
  proportionalRadius = 0,
): void {
  const geom = mesh.geometry;
  const pos = geom.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos || clusterIdx < 0 || clusterIdx >= welded.clusters.length) return;
  if (baseRawPositions.length !== pos.array.length) return;

  const repIdx = welded.clusters[clusterIdx][0];
  const anchorX = baseRawPositions[repIdx * 3];
  const anchorY = baseRawPositions[repIdx * 3 + 1];
  const anchorZ = baseRawPositions[repIdx * 3 + 2];
  const rSq = proportionalRadius > 0.0005 ? proportionalRadius * proportionalRadius : 0;

  for (let c = 0; c < welded.clusters.length; c++) {
    const verts = welded.clusters[c];
    const r0 = verts[0];
    const bx = baseRawPositions[r0 * 3];
    const by = baseRawPositions[r0 * 3 + 1];
    const bz = baseRawPositions[r0 * 3 + 2];

    let weight = 0;
    if (c === clusterIdx) {
      weight = 1;
    } else if (rSq > 0) {
      const dx = bx - anchorX;
      const dy = by - anchorY;
      const dz = bz - anchorZ;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < rSq) {
        const u = 1 - dSq / rSq;
        weight = u * u;
      }
    }

    const nx = bx + localDelta.x * weight;
    const ny = by + localDelta.y * weight;
    const nz = bz + localDelta.z * weight;
    welded.positions[c * 3] = nx;
    welded.positions[c * 3 + 1] = ny;
    welded.positions[c * 3 + 2] = nz;

    for (const vi of verts) {
      pos.setXYZ(vi, nx, ny, nz);
    }
  }

  pos.needsUpdate = true;
  computeWeldedSmoothNormals(geom);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();

  if (mesh.userData.editorMat?.gradientStrength > 0.01) {
    applyEditorMaterialToMesh(mesh, {});
  }
}

function ensureNonIndexedGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  if (mesh.geometry.getIndex()) {
    const nonIndexed = mesh.geometry.toNonIndexed();
    mesh.geometry.dispose();
    mesh.geometry = nonIndexed;
  }
  ensureUVAttribute(mesh.geometry);
  if (!mesh.geometry.getAttribute('normal')) {
    mesh.geometry.computeVertexNormals();
  }
  return mesh.geometry;
}

/**
 * Selects the clicked triangle and, if it forms a coplanar quad with an adjacent triangle
 * (sharing 2 welded vertices and normal dot > 0.992), selects both triangles like Blender quad faces.
 */
export function selectFaceTriangles(
  mesh: THREE.Mesh,
  triIndex: number,
  includeCoplanarQuad = true,
): number[] {
  const geom = mesh.geometry;
  const pos = geom.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos) return [];
  const idx = geom.getIndex();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  if (triIndex < 0 || triIndex >= triCount) return [];
  if (!includeCoplanarQuad) return [triIndex];

  const { clusterOf } = buildWeldedVertexClusters(pos);
  const getTriVerts = (t: number): [number, number, number] => [
    idx ? idx.getX(t * 3) : t * 3,
    idx ? idx.getX(t * 3 + 1) : t * 3 + 1,
    idx ? idx.getX(t * 3 + 2) : t * 3 + 2,
  ];

  const triNormal = (t: number, out: THREE.Vector3): THREE.Vector3 => {
    const [i0, i1, i2] = getTriVerts(t);
    const v0 = new THREE.Vector3(pos.getX(i0), pos.getY(i0), pos.getZ(i0));
    const v1 = new THREE.Vector3(pos.getX(i1), pos.getY(i1), pos.getZ(i1));
    const v2 = new THREE.Vector3(pos.getX(i2), pos.getY(i2), pos.getZ(i2));
    return out.subVectors(v1, v0).cross(v2.sub(v0)).normalize();
  };

  const [a0, a1, a2] = getTriVerts(triIndex);
  const cSet = new Set([clusterOf[a0], clusterOf[a1], clusterOf[a2]]);
  const targetN = triNormal(triIndex, new THREE.Vector3());
  const tmpN = new THREE.Vector3();

  let bestPartner = -1;
  let bestEdgeLenSq = -1;

  for (let t = 0; t < triCount; t++) {
    if (t === triIndex) continue;
    const [b0, b1, b2] = getTriVerts(t);
    const shared: number[] = [];
    if (cSet.has(clusterOf[b0])) shared.push(b0);
    if (cSet.has(clusterOf[b1])) shared.push(b1);
    if (cSet.has(clusterOf[b2])) shared.push(b2);
    if (shared.length !== 2) continue;

    triNormal(t, tmpN);
    if (targetN.dot(tmpN) > 0.992) {
      const dx = pos.getX(shared[0]) - pos.getX(shared[1]);
      const dy = pos.getY(shared[0]) - pos.getY(shared[1]);
      const dz = pos.getZ(shared[0]) - pos.getZ(shared[1]);
      const lenSq = dx * dx + dy * dy + dz * dz;
      if (lenSq > bestEdgeLenSq) {
        bestEdgeLenSq = lenSq;
        bestPartner = t;
      }
    }
  }

  return bestPartner >= 0 ? [triIndex, bestPartner].sort((a, b) => a - b) : [triIndex];
}

export function buildFaceHighlightGeometry(
  mesh: THREE.Mesh,
  triangleIndices: number[],
): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const geom = mesh.geometry;
  const pos = geom.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos || triangleIndices.length === 0) return out;
  const idx = geom.getIndex();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);

  const verts: number[] = [];
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  for (const t of triangleIndices) {
    if (t < 0 || t >= triCount) continue;
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    v0.set(pos.getX(i0), pos.getY(i0), pos.getZ(i0));
    v1.set(pos.getX(i1), pos.getY(i1), pos.getZ(i1));
    v2.set(pos.getX(i2), pos.getY(i2), pos.getZ(i2));
    e1.subVectors(v1, v0);
    e2.subVectors(v2, v0);
    fn.crossVectors(e1, e2).normalize().multiplyScalar(0.0012);
    verts.push(
      v0.x + fn.x, v0.y + fn.y, v0.z + fn.z,
      v1.x + fn.x, v1.y + fn.y, v1.z + fn.z,
      v2.x + fn.x, v2.y + fn.y, v2.z + fn.z,
    );
  }

  out.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  out.computeVertexNormals();
  return out;
}

/**
 * True Blender-style topological Extrude Face:
 * Duplicates selected faces, offsets them along averaged face normal (positive outward OR negative inward),
 * and generates clean quad side-wall triangles along all boundary edges.
 * Returns the new triangle indices of the extruded cap so user can continue extruding.
 */
export function extrudeSelectedFaces(
  mesh: THREE.Mesh,
  triangleIndices: number[],
  distance: number,
): number[] {
  if (triangleIndices.length === 0 || Math.abs(distance) < 0.0005) return triangleIndices;
  const geom = ensureNonIndexedGeometry(mesh);
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  const uv = geom.getAttribute('uv') as THREE.BufferAttribute;
  const triCount = Math.floor(pos.count / 3);

  const selectedSet = new Set(triangleIndices.filter((t) => t >= 0 && t < triCount));
  if (selectedSet.size === 0) return [];

  const { clusterOf } = buildWeldedVertexClusters(pos);

  // Average face normal of selected triangles
  const avgNormal = new THREE.Vector3();
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  // Collect directed welded edges of selected triangles to detect boundary edges
  const directedEdges = new Set<string>();
  const edgeData: Array<{ cA: number; cB: number; vA: number; vB: number }> = [];

  selectedSet.forEach((t) => {
    const i0 = t * 3;
    const i1 = t * 3 + 1;
    const i2 = t * 3 + 2;
    v0.set(pos.getX(i0), pos.getY(i0), pos.getZ(i0));
    v1.set(pos.getX(i1), pos.getY(i1), pos.getZ(i1));
    v2.set(pos.getX(i2), pos.getY(i2), pos.getZ(i2));
    e1.subVectors(v1, v0);
    e2.subVectors(v2, v0);
    fn.crossVectors(e1, e2);
    avgNormal.add(fn);

    const pairs: Array<[number, number]> = [
      [i0, i1],
      [i1, i2],
      [i2, i0],
    ];
    for (const [va, vb] of pairs) {
      const ca = clusterOf[va];
      const cb = clusterOf[vb];
      directedEdges.add(`${ca}_${cb}`);
      edgeData.push({ cA: ca, cB: cb, vA: va, vB: vb });
    }
  });

  if (avgNormal.lengthSq() < 1e-10) {
    avgNormal.set(0, 1, 0);
  } else {
    avgNormal.normalize();
  }
  const offset = avgNormal.clone().multiplyScalar(distance);

  const nextPos: number[] = [];
  const nextUv: number[] = [];
  const pushVert = (x: number, y: number, z: number, u: number, v: number) => {
    nextPos.push(x, y, z);
    nextUv.push(u, v);
  };

  // 1. Copy unselected triangles unchanged
  for (let t = 0; t < triCount; t++) {
    if (selectedSet.has(t)) continue;
    for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k;
      pushVert(pos.getX(vi), pos.getY(vi), pos.getZ(vi), uv.getX(vi), uv.getY(vi));
    }
  }

  // 2. Emit extruded cap triangles & record their new triangle indices
  const newCapIndices: number[] = [];
  selectedSet.forEach((t) => {
    const newTriIdx = Math.floor(nextPos.length / 9);
    newCapIndices.push(newTriIdx);
    for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k;
      pushVert(
        pos.getX(vi) + offset.x,
        pos.getY(vi) + offset.y,
        pos.getZ(vi) + offset.z,
        uv.getX(vi),
        uv.getY(vi),
      );
    }
  });

  // 3. Emit side-wall quads for every boundary edge (cA -> cB where cB -> cA is NOT selected)
  for (const edge of edgeData) {
    if (directedEdges.has(`${edge.cB}_${edge.cA}`)) continue;
    const ax = pos.getX(edge.vA);
    const ay = pos.getY(edge.vA);
    const az = pos.getZ(edge.vA);
    const au = uv.getX(edge.vA);
    const av = uv.getY(edge.vA);

    const bx = pos.getX(edge.vB);
    const by = pos.getY(edge.vB);
    const bz = pos.getZ(edge.vB);
    const bu = uv.getX(edge.vB);
    const bv = uv.getY(edge.vB);

    const eax = ax + offset.x;
    const eay = ay + offset.y;
    const eaz = az + offset.z;

    const ebx = bx + offset.x;
    const eby = by + offset.y;
    const ebz = bz + offset.z;

    // Triangle 1: A, B, B'
    pushVert(ax, ay, az, au, av);
    pushVert(bx, by, bz, bu, bv);
    pushVert(ebx, eby, ebz, bu, bv);

    // Triangle 2: A, B', A'
    pushVert(ax, ay, az, au, av);
    pushVert(ebx, eby, ebz, bu, bv);
    pushVert(eax, eay, eaz, au, av);
  }

  const nextGeom = new THREE.BufferGeometry();
  nextGeom.setAttribute('position', new THREE.Float32BufferAttribute(nextPos, 3));
  nextGeom.setAttribute('uv', new THREE.Float32BufferAttribute(nextUv, 2));
  nextGeom.computeVertexNormals();
  nextGeom.computeBoundingBox();
  nextGeom.computeBoundingSphere();

  mesh.geometry.dispose();
  mesh.geometry = nextGeom;
  if (mesh.userData.editorMat?.gradientStrength > 0.01) {
    applyEditorMaterialToMesh(mesh, {});
  }
  return newCapIndices;
}

/**
 * True Blender-style Inset Face:
 * Shrinks selected face(s) toward their centroid and builds connecting bevel border quads.
 * Returns the new inner face triangle indices so user can immediately extrude them.
 */
export function insetSelectedFaces(
  mesh: THREE.Mesh,
  triangleIndices: number[],
  insetFactor = 0.25,
): number[] {
  if (triangleIndices.length === 0) return [];
  const k = THREE.MathUtils.clamp(insetFactor, 0.05, 0.72);
  const geom = ensureNonIndexedGeometry(mesh);
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  const uv = geom.getAttribute('uv') as THREE.BufferAttribute;
  const triCount = Math.floor(pos.count / 3);

  const selectedSet = new Set(triangleIndices.filter((t) => t >= 0 && t < triCount));
  if (selectedSet.size === 0) return [];

  const { clusterOf } = buildWeldedVertexClusters(pos);

  // Centroid of unique welded vertices on the selected faces
  const uniqueClusterPos = new Map<number, THREE.Vector3>();
  const directedEdges = new Set<string>();
  const edgeData: Array<{ cA: number; cB: number; vA: number; vB: number }> = [];

  selectedSet.forEach((t) => {
    const i0 = t * 3;
    const i1 = t * 3 + 1;
    const i2 = t * 3 + 2;
    for (const vi of [i0, i1, i2]) {
      const c = clusterOf[vi];
      if (!uniqueClusterPos.has(c)) {
        uniqueClusterPos.set(c, new THREE.Vector3(pos.getX(vi), pos.getY(vi), pos.getZ(vi)));
      }
    }
    const pairs: Array<[number, number]> = [
      [i0, i1],
      [i1, i2],
      [i2, i0],
    ];
    for (const [va, vb] of pairs) {
      const ca = clusterOf[va];
      const cb = clusterOf[vb];
      directedEdges.add(`${ca}_${cb}`);
      edgeData.push({ cA: ca, cB: cb, vA: va, vB: vb });
    }
  });

  const centroid = new THREE.Vector3();
  uniqueClusterPos.forEach((p) => centroid.add(p));
  centroid.divideScalar(Math.max(1, uniqueClusterPos.size));

  const insetCoord = (vi: number): [number, number, number] => [
    THREE.MathUtils.lerp(pos.getX(vi), centroid.x, k),
    THREE.MathUtils.lerp(pos.getY(vi), centroid.y, k),
    THREE.MathUtils.lerp(pos.getZ(vi), centroid.z, k),
  ];

  const nextPos: number[] = [];
  const nextUv: number[] = [];
  const pushVert = (x: number, y: number, z: number, u: number, v: number) => {
    nextPos.push(x, y, z);
    nextUv.push(u, v);
  };

  for (let t = 0; t < triCount; t++) {
    if (selectedSet.has(t)) continue;
    for (let m = 0; m < 3; m++) {
      const vi = t * 3 + m;
      pushVert(pos.getX(vi), pos.getY(vi), pos.getZ(vi), uv.getX(vi), uv.getY(vi));
    }
  }

  const newInsetIndices: number[] = [];
  selectedSet.forEach((t) => {
    newInsetIndices.push(Math.floor(nextPos.length / 9));
    for (let m = 0; m < 3; m++) {
      const vi = t * 3 + m;
      const [ix, iy, iz] = insetCoord(vi);
      pushVert(ix, iy, iz, uv.getX(vi), uv.getY(vi));
    }
  });

  for (const edge of edgeData) {
    if (directedEdges.has(`${edge.cB}_${edge.cA}`)) continue;
    const ax = pos.getX(edge.vA);
    const ay = pos.getY(edge.vA);
    const az = pos.getZ(edge.vA);
    const au = uv.getX(edge.vA);
    const av = uv.getY(edge.vA);

    const bx = pos.getX(edge.vB);
    const by = pos.getY(edge.vB);
    const bz = pos.getZ(edge.vB);
    const bu = uv.getX(edge.vB);
    const bv = uv.getY(edge.vB);

    const [iax, iay, iaz] = insetCoord(edge.vA);
    const [ibx, iby, ibz] = insetCoord(edge.vB);

    pushVert(ax, ay, az, au, av);
    pushVert(bx, by, bz, bu, bv);
    pushVert(ibx, iby, ibz, bu, bv);

    pushVert(ax, ay, az, au, av);
    pushVert(ibx, iby, ibz, bu, bv);
    pushVert(iax, iay, iaz, au, av);
  }

  const nextGeom = new THREE.BufferGeometry();
  nextGeom.setAttribute('position', new THREE.Float32BufferAttribute(nextPos, 3));
  nextGeom.setAttribute('uv', new THREE.Float32BufferAttribute(nextUv, 2));
  nextGeom.computeVertexNormals();
  nextGeom.computeBoundingBox();
  nextGeom.computeBoundingSphere();

  mesh.geometry.dispose();
  mesh.geometry = nextGeom;
  if (mesh.userData.editorMat?.gradientStrength > 0.01) {
    applyEditorMaterialToMesh(mesh, {});
  }
  return newInsetIndices;
}

/**
 * 1-to-4 midpoint triangle subdivision (Tambah Titik & Garis Grid seperti Blender Subdivide).
 * If targetTriangles is provided and non-empty, subdivides only those triangles; otherwise subdivides the entire mesh.
 */
export function subdivideMeshGeometry(
  mesh: THREE.Mesh,
  targetTriangles?: number[],
): { addedTriangles: number; capped: boolean } {
  const geom = ensureNonIndexedGeometry(mesh);
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  const uv = geom.getAttribute('uv') as THREE.BufferAttribute;
  const triCount = Math.floor(pos.count / 3);
  const maxTris = 24000;

  const targetSet =
    targetTriangles && targetTriangles.length > 0
      ? new Set(targetTriangles.filter((t) => t >= 0 && t < triCount))
      : null;

  const countToSplit = targetSet ? targetSet.size : triCount;
  if (triCount + countToSplit * 3 > maxTris) {
    return { addedTriangles: 0, capped: true };
  }

  const nextPos: number[] = [];
  const nextUv: number[] = [];
  const pushV = (x: number, y: number, z: number, u: number, v: number) => {
    nextPos.push(x, y, z);
    nextUv.push(u, v);
  };

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = t * 3 + 1;
    const i2 = t * 3 + 2;

    const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0), au = uv.getX(i0), av = uv.getY(i0);
    const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1), bu = uv.getX(i1), bv = uv.getY(i1);
    const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2), cu = uv.getX(i2), cv = uv.getY(i2);

    if (targetSet && !targetSet.has(t)) {
      pushV(ax, ay, az, au, av);
      pushV(bx, by, bz, bu, bv);
      pushV(cx, cy, cz, cu, cv);
      continue;
    }

    const abx = (ax + bx) * 0.5, aby = (ay + by) * 0.5, abz = (az + bz) * 0.5, abu = (au + bu) * 0.5, abv = (av + bv) * 0.5;
    const bcx = (bx + cx) * 0.5, bcy = (by + cy) * 0.5, bcz = (bz + cz) * 0.5, bcu = (bu + cu) * 0.5, bcv = (bv + cv) * 0.5;
    const cax = (cx + ax) * 0.5, cay = (cy + ay) * 0.5, caz = (cz + az) * 0.5, cau = (cu + au) * 0.5, cav = (cv + av) * 0.5;

    // 4 sub-triangles
    pushV(ax, ay, az, au, av);
    pushV(abx, aby, abz, abu, abv);
    pushV(cax, cay, caz, cau, cav);

    pushV(abx, aby, abz, abu, abv);
    pushV(bx, by, bz, bu, bv);
    pushV(bcx, bcy, bcz, bcu, bcv);

    pushV(cax, cay, caz, cau, cav);
    pushV(bcx, bcy, bcz, bcu, bcv);
    pushV(cx, cy, cz, cu, cv);

    pushV(abx, aby, abz, abu, abv);
    pushV(bcx, bcy, bcz, bcu, bcv);
    pushV(cax, cay, caz, cau, cav);
  }

  const nextGeom = new THREE.BufferGeometry();
  nextGeom.setAttribute('position', new THREE.Float32BufferAttribute(nextPos, 3));
  nextGeom.setAttribute('uv', new THREE.Float32BufferAttribute(nextUv, 2));
  computeWeldedSmoothNormals(nextGeom);
  nextGeom.computeBoundingBox();
  nextGeom.computeBoundingSphere();

  mesh.geometry.dispose();
  mesh.geometry = nextGeom;
  if (mesh.userData.editorMat?.gradientStrength > 0.01) {
    applyEditorMaterialToMesh(mesh, {});
  }
  return { addedTriangles: countToSplit * 3, capped: false };
}

export function deleteSelectedFaces(mesh: THREE.Mesh, triangleIndices: number[]): boolean {
  const geom = ensureNonIndexedGeometry(mesh);
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  const uv = geom.getAttribute('uv') as THREE.BufferAttribute;
  const triCount = Math.floor(pos.count / 3);
  const removeSet = new Set(triangleIndices.filter((t) => t >= 0 && t < triCount));
  if (removeSet.size === 0 || triCount - removeSet.size < 1) return false;

  const nextPos: number[] = [];
  const nextUv: number[] = [];
  for (let t = 0; t < triCount; t++) {
    if (removeSet.has(t)) continue;
    for (let k = 0; k < 3; k++) {
      const vi = t * 3 + k;
      nextPos.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
      nextUv.push(uv.getX(vi), uv.getY(vi));
    }
  }

  const nextGeom = new THREE.BufferGeometry();
  nextGeom.setAttribute('position', new THREE.Float32BufferAttribute(nextPos, 3));
  nextGeom.setAttribute('uv', new THREE.Float32BufferAttribute(nextUv, 2));
  computeWeldedSmoothNormals(nextGeom);
  nextGeom.computeBoundingBox();
  nextGeom.computeBoundingSphere();

  mesh.geometry.dispose();
  mesh.geometry = nextGeom;
  if (mesh.userData.editorMat?.gradientStrength > 0.01) {
    applyEditorMaterialToMesh(mesh, {});
  }
  return true;
}

export function applyGeometryModifier(
  mesh: THREE.Mesh,
  modifier: GeometryModifierId,
  strength = 0.25,
  iterations = 1,
): void {
  let geom = mesh.geometry;
  const pos = geom.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos || pos.count === 0) return;

  if (modifier === 'subdivide') {
    subdivideMeshGeometry(mesh);
    return;
  }

  if (modifier === 'recompute_smooth_normals') {
    computeWeldedSmoothNormals(geom);
    return;
  }

  if (modifier === 'recompute_flat_normals') {
    if (geom.getIndex()) {
      const nonIndexed = geom.toNonIndexed();
      geom.dispose();
      geom = nonIndexed;
      mesh.geometry = geom;
    }
    geom.computeVertexNormals();
    return;
  }

  if (modifier === 'flip_normals') {
    const idx = geom.getIndex();
    if (idx) {
      const arr = idx.array as Uint16Array | Uint32Array;
      for (let i = 0; i + 2 < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
      idx.needsUpdate = true;
    } else {
      const attrs = Object.values(geom.attributes) as THREE.BufferAttribute[];
      for (let i = 0; i + 2 < pos.count; i += 3) {
        for (const attr of attrs) {
          const s = attr.itemSize;
          for (let k = 0; k < s; k++) {
            const i1 = (i + 1) * s + k;
            const i2 = (i + 2) * s + k;
            const tmp = attr.array[i1];
            (attr.array as Float32Array)[i1] = attr.array[i2];
            (attr.array as Float32Array)[i2] = tmp;
          }
          attr.needsUpdate = true;
        }
      }
    }
    geom.computeVertexNormals();
    return;
  }

  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  const bb = geom.boundingBox!;
  const center = bb.getCenter(new THREE.Vector3());
  const size = bb.getSize(new THREE.Vector3());
  const spanY = Math.max(0.0005, size.y);
  const radius = Math.max(0.05, geom.boundingSphere?.radius ?? 0.5);

  if (modifier === 'smooth') {
    const { clusterOf, clusters } = buildWeldedVertexClusters(pos);
    const numClusters = clusters.length;
    const neighbors: Array<Set<number>> = Array.from({ length: numClusters }, () => new Set<number>());

    const idx = geom.getIndex();
    const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    for (let t = 0; t < triCount; t++) {
      const a = clusterOf[idx ? idx.getX(t * 3) : t * 3];
      const b = clusterOf[idx ? idx.getX(t * 3 + 1) : t * 3 + 1];
      const c = clusterOf[idx ? idx.getX(t * 3 + 2) : t * 3 + 2];
      if (a !== b) {
        neighbors[a].add(b);
        neighbors[b].add(a);
      }
      if (b !== c) {
        neighbors[b].add(c);
        neighbors[c].add(b);
      }
      if (c !== a) {
        neighbors[c].add(a);
        neighbors[a].add(c);
      }
    }

    const alpha = THREE.MathUtils.clamp(strength, 0.05, 0.75);
    const passes = THREE.MathUtils.clamp(Math.round(iterations), 1, 6);
    const curX = new Float32Array(numClusters);
    const curY = new Float32Array(numClusters);
    const curZ = new Float32Array(numClusters);
    const nextX = new Float32Array(numClusters);
    const nextY = new Float32Array(numClusters);
    const nextZ = new Float32Array(numClusters);

    for (let c = 0; c < numClusters; c++) {
      const rep = clusters[c][0];
      curX[c] = pos.getX(rep);
      curY[c] = pos.getY(rep);
      curZ[c] = pos.getZ(rep);
    }

    for (let p = 0; p < passes; p++) {
      for (let c = 0; c < numClusters; c++) {
        const nb = neighbors[c];
        if (nb.size === 0) {
          nextX[c] = curX[c];
          nextY[c] = curY[c];
          nextZ[c] = curZ[c];
          continue;
        }
        let sx = 0;
        let sy = 0;
        let sz = 0;
        nb.forEach((n) => {
          sx += curX[n];
          sy += curY[n];
          sz += curZ[n];
        });
        const inv = 1 / nb.size;
        nextX[c] = curX[c] + (sx * inv - curX[c]) * alpha;
        nextY[c] = curY[c] + (sy * inv - curY[c]) * alpha;
        nextZ[c] = curZ[c] + (sz * inv - curZ[c]) * alpha;
      }
      curX.set(nextX);
      curY.set(nextY);
      curZ.set(nextZ);
    }

    for (let c = 0; c < numClusters; c++) {
      for (const vi of clusters[c]) {
        pos.setXYZ(vi, curX[c], curY[c], curZ[c]);
      }
    }
    pos.needsUpdate = true;
    computeWeldedSmoothNormals(geom);
  } else if (modifier === 'inflate') {
    computeWeldedSmoothNormals(geom);
    const norm = geom.getAttribute('normal') as THREE.BufferAttribute;
    const dist = THREE.MathUtils.clamp(strength, -0.25, 0.35) * radius;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) + norm.getX(i) * dist,
        pos.getY(i) + norm.getY(i) * dist,
        pos.getZ(i) + norm.getZ(i) * dist,
      );
    }
    pos.needsUpdate = true;
    computeWeldedSmoothNormals(geom);
  } else if (modifier === 'taper_y') {
    const k = THREE.MathUtils.clamp(strength, -0.85, 0.85);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (y - bb.min.y) / spanY;
      const factor = Math.max(0.12, 1 - k * t);
      const dx = (pos.getX(i) - center.x) * factor;
      const dz = (pos.getZ(i) - center.z) * factor;
      pos.setXYZ(i, center.x + dx, y, center.z + dz);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
  } else if (modifier === 'twist_y') {
    const angleSpan = THREE.MathUtils.clamp(strength, -Math.PI * 2, Math.PI * 2);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (y - bb.min.y) / spanY - 0.5;
      const theta = t * angleSpan;
      const cosA = Math.cos(theta);
      const sinA = Math.sin(theta);
      const dx = pos.getX(i) - center.x;
      const dz = pos.getZ(i) - center.z;
      pos.setXYZ(i, center.x + dx * cosA - dz * sinA, y, center.z + dx * sinA + dz * cosA);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
  } else if (modifier === 'bend_x') {
    const bend = THREE.MathUtils.clamp(strength, -1.5, 1.5);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (y - bb.min.y) / spanY;
      const offset = bend * t * t * spanY * 0.45;
      pos.setX(i, pos.getX(i) + offset);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
  } else if (modifier === 'flatten_y') {
    const factor = THREE.MathUtils.clamp(1 - strength, 0.15, 1.85);
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, center.y + (pos.getY(i) - center.y) * factor);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
  } else if (modifier === 'extrude_face') {
    computeWeldedSmoothNormals(geom);
    const norm = geom.getAttribute('normal') as THREE.BufferAttribute;
    const amount = THREE.MathUtils.clamp(strength, -0.4, 0.6) * radius;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const y = pos.getY(i);
      if (z > bb.min.z + size.z * 0.25 && y > bb.min.y + size.y * 0.1) {
        pos.setXYZ(
          i,
          pos.getX(i) + norm.getX(i) * amount,
          pos.getY(i) + norm.getY(i) * amount,
          pos.getZ(i) + norm.getZ(i) * amount * 1.8,
        );
      }
    }
    pos.needsUpdate = true;
    computeWeldedSmoothNormals(geom);
  } else if (modifier === 'noise_sculpt') {
    computeWeldedSmoothNormals(geom);
    const norm = geom.getAttribute('normal') as THREE.BufferAttribute;
    const amp = THREE.MathUtils.clamp(strength, 0.005, 0.15) * radius;
    const freq = 5.5 / radius;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n =
        Math.sin(x * freq + y * freq * 0.7) * Math.cos(z * freq - x * freq * 0.5) +
        0.5 * Math.sin(y * freq * 1.9 + z * freq * 1.3);
      const disp = n * amp;
      pos.setXYZ(i, x + norm.getX(i) * disp, y + norm.getY(i) * disp, z + norm.getZ(i) * disp);
    }
    pos.needsUpdate = true;
    computeWeldedSmoothNormals(geom);
  }

  geom.computeBoundingBox();
  geom.computeBoundingSphere();

  // Refresh vertical gradient vertex colors if active
  if (mesh.userData.editorMat?.gradientStrength > 0.01) {
    applyEditorMaterialToMesh(mesh, {});
  }
}

export function centerModelPivot(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  root.children.forEach((child) => {
    child.position.sub(center);
  });
  root.updateMatrixWorld(true);
}

export function groundModelToFloor(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  root.children.forEach((child) => {
    child.position.x -= center.x;
    child.position.z -= center.z;
    child.position.y -= box.min.y;
  });
  root.updateMatrixWorld(true);
}

export function normalizeModelScale(root: THREE.Group, targetMaxDim = 1.25): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  if (maxDim < 0.0001) return;
  const scaleFactor = targetMaxDim / maxDim;
  root.children.forEach((child) => {
    child.position.multiplyScalar(scaleFactor);
    child.scale.multiplyScalar(scaleFactor);
  });
  root.updateMatrixWorld(true);
}

export function mirrorObjectAxis(obj: THREE.Object3D, axis: 'x' | 'y' | 'z'): void {
  if (axis === 'x') obj.scale.x *= -1;
  if (axis === 'y') obj.scale.y *= -1;
  if (axis === 'z') obj.scale.z *= -1;
  obj.updateMatrixWorld(true);
}

export function addPrimitiveToGroup(
  root: THREE.Group,
  options: {
    name?: string;
    shape: PrimitiveShapeId;
    position?: [number, number, number];
    rotationDeg?: [number, number, number];
    scale?: [number, number, number];
    material?: Partial<EditorMaterialProps>;
  },
): THREE.Mesh {
  let geom: THREE.BufferGeometry;
  switch (options.shape) {
    case 'box':
      geom = new THREE.BoxGeometry(0.28, 0.28, 0.28, 3, 3, 3);
      break;
    case 'cylinder':
      geom = new THREE.CylinderGeometry(0.14, 0.14, 0.34, 24, 4);
      break;
    case 'cone':
      geom = new THREE.ConeGeometry(0.16, 0.36, 24, 4);
      break;
    case 'torus':
      geom = new THREE.TorusGeometry(0.22, 0.042, 16, 36);
      break;
    case 'capsule':
      geom = new THREE.CapsuleGeometry(0.12, 0.22, 8, 18);
      break;
    case 'octahedron':
      geom = new THREE.OctahedronGeometry(0.18, 1);
      break;
    case 'ring':
      geom = new THREE.RingGeometry(0.12, 0.24, 28, 2);
      break;
    case 'plane':
      geom = new THREE.PlaneGeometry(0.45, 0.45, 4, 4);
      break;
    case 'sphere':
    default:
      geom = new THREE.SphereGeometry(0.18, 24, 18);
      break;
  }

  const mesh = new THREE.Mesh(geom, new THREE.MeshPhysicalMaterial());
  const existingNames = new Set(getEditableMeshes(root).map((m) => m.name));
  const baseName =
    options.name?.trim() ||
    `${options.shape.charAt(0).toUpperCase()}${options.shape.slice(1)}`;
  let finalName = baseName;
  let counter = 2;
  while (existingNames.has(finalName)) {
    finalName = `${baseName}_${counter++}`;
  }
  mesh.name = finalName;

  if (options.position) {
    mesh.position.set(options.position[0], options.position[1], options.position[2]);
  } else {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const y = box.isEmpty() ? 0.2 : box.max.y + 0.16;
    mesh.position.set(0, y, 0);
  }
  if (options.rotationDeg) {
    mesh.rotation.set(
      THREE.MathUtils.degToRad(options.rotationDeg[0]),
      THREE.MathUtils.degToRad(options.rotationDeg[1]),
      THREE.MathUtils.degToRad(options.rotationDeg[2]),
    );
  }
  if (options.scale) {
    mesh.scale.set(
      options.scale[0] || 1,
      options.scale[1] || 1,
      options.scale[2] || 1,
    );
  }

  mesh.userData.editorMat = {
    ...createDefaultEditorMaterial('#7c8eff'),
    ...(options.material ?? {}),
  };
  normalizeEditableMesh(mesh, root.children.length + 1);
  root.add(mesh);
  return mesh;
}

export function duplicateMeshInGroup(root: THREE.Group, mesh: THREE.Mesh): THREE.Mesh {
  const cloned = new THREE.Mesh(mesh.geometry.clone(), new THREE.MeshPhysicalMaterial());
  cloned.name = `${mesh.name}_Copy`;
  cloned.position.copy(mesh.position).add(new THREE.Vector3(0.12, 0, 0));
  cloned.rotation.copy(mesh.rotation);
  cloned.scale.copy(mesh.scale);
  cloned.visible = mesh.visible;
  cloned.userData.editorMat = { ...(mesh.userData.editorMat ?? createDefaultEditorMaterial()) };
  cloned.userData.origNormalMap = mesh.userData.origNormalMap ?? null;
  normalizeEditableMesh(cloned, root.children.length + 1);
  root.add(cloned);
  return cloned;
}

export function cloneEditorGroupSnapshot(root: THREE.Group): THREE.Group {
  const snap = new THREE.Group();
  snap.name = root.name;
  for (const child of root.children) {
    if (!(child as THREE.Mesh).isMesh) continue;
    const src = child as THREE.Mesh;
    const geom = src.geometry.clone();
    const mat = (src.material as THREE.MeshPhysicalMaterial).clone();
    const copy = new THREE.Mesh(geom, mat);
    copy.name = src.name;
    copy.position.copy(src.position);
    copy.rotation.copy(src.rotation);
    copy.scale.copy(src.scale);
    copy.visible = src.visible;
    copy.castShadow = true;
    copy.receiveShadow = true;
    copy.userData.editorId = src.userData.editorId;
    copy.userData.editorMat = { ...(src.userData.editorMat ?? createDefaultEditorMaterial()) };
    copy.userData.origNormalMap = src.userData.origNormalMap ?? null;
    snap.add(copy);
  }
  return snap;
}

export function disposeEditorGroup(group: THREE.Group): void {
  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => m?.dispose());
  });
}

export function extractSceneSummaryForAI(
  root: THREE.Group,
  modelName: string,
  selectedId: string | null,
) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.isEmpty() ? new THREE.Vector3(0, 0, 0) : box.getSize(new THREE.Vector3());
  const parts = extractEditorParts(root);
  const selected = parts.find((p) => p.id === selectedId);
  return {
    modelName,
    selectedMeshName: selected?.name ?? null,
    bounds: box.isEmpty()
      ? null
      : {
          min: [
            Number(box.min.x.toFixed(3)),
            Number(box.min.y.toFixed(3)),
            Number(box.min.z.toFixed(3)),
          ],
          max: [
            Number(box.max.x.toFixed(3)),
            Number(box.max.y.toFixed(3)),
            Number(box.max.z.toFixed(3)),
          ],
          size: [
            Number(size.x.toFixed(3)),
            Number(size.y.toFixed(3)),
            Number(size.z.toFixed(3)),
          ],
        },
    parts: parts.map((p) => ({
      name: p.name,
      vertexCount: p.vertexCount,
      triangleCount: p.triangleCount,
      visible: p.visible,
      position: p.position,
      rotationDeg: p.rotationDeg,
      scale: p.scale,
      color: p.material.color,
      roughness: p.material.roughness,
      metalness: p.material.metalness,
    })),
  };
}

function resolveTargetMeshes(
  root: THREE.Group,
  target: string | undefined,
  selectedId: string | null,
): THREE.Mesh[] {
  const all = getEditableMeshes(root);
  if (!target || target === 'all' || target === '*') {
    return all;
  }
  if (target === 'selected') {
    const sel = findMeshByEditorId(root, selectedId);
    return sel ? [sel] : all;
  }
  const exact = all.filter((m) => m.name.toLowerCase() === target.toLowerCase());
  if (exact.length > 0) return exact;
  const fuzzy = all.filter((m) => m.name.toLowerCase().includes(target.toLowerCase()));
  return fuzzy.length > 0 ? fuzzy : all;
}

export function applyAIOperations(
  root: THREE.Group,
  operations: MeshAIOperation[],
  selectedId: string | null,
): { appliedCount: number; newlyAddedId: string | null } {
  let appliedCount = 0;
  let newlyAddedId: string | null = null;

  for (const op of operations) {
    if (op.type === 'clear_scene') {
      const existing = getEditableMeshes(root);
      for (const m of existing) {
        root.remove(m);
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mt) => mt?.dispose());
      }
      newlyAddedId = null;
      appliedCount += 1;
      continue;
    }

    if (op.type === 'add_primitive' && op.shape) {
      const matPatch: Partial<EditorMaterialProps> = {};
      if (op.color) matPatch.color = op.color;
      if (op.gradientColor) matPatch.gradientColor = op.gradientColor;
      if (typeof op.gradientStrength === 'number') matPatch.gradientStrength = op.gradientStrength;
      if (op.normalPattern) matPatch.normalPattern = op.normalPattern;
      if (typeof op.normalStrength === 'number') matPatch.normalStrength = op.normalStrength;
      if (typeof op.roughness === 'number') matPatch.roughness = op.roughness;
      if (typeof op.metalness === 'number') matPatch.metalness = op.metalness;
      if (typeof op.clearcoat === 'number') matPatch.clearcoat = op.clearcoat;
      if (op.emissiveColor) matPatch.emissiveColor = op.emissiveColor;
      if (typeof op.emissiveIntensity === 'number') matPatch.emissiveIntensity = op.emissiveIntensity;
      if (typeof op.opacity === 'number') matPatch.opacity = op.opacity;
      if (typeof op.wireframe === 'boolean') matPatch.wireframe = op.wireframe;

      const added = addPrimitiveToGroup(root, {
        name: op.name,
        shape: op.shape,
        position: op.position && op.position.length === 3 ? op.position : undefined,
        rotationDeg: op.rotationDeg && op.rotationDeg.length === 3 ? op.rotationDeg : undefined,
        scale: op.scale && op.scale.length === 3 ? op.scale : undefined,
        material: matPatch,
      });
      newlyAddedId = String(added.userData.editorId);
      appliedCount += 1;
      continue;
    }

    if (op.type === 'delete_part') {
      const targets = resolveTargetMeshes(root, op.target, selectedId);
      // Never leave the scene completely empty if target resolved to everything accidentally
      const removable = targets.length === getEditableMeshes(root).length ? [] : targets;
      for (const m of removable) {
        root.remove(m);
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mt) => mt?.dispose());
        appliedCount += 1;
      }
      continue;
    }

    const targets = resolveTargetMeshes(root, op.target, selectedId);

    if (op.type === 'visibility' && typeof op.visible === 'boolean') {
      for (const m of targets) {
        m.visible = op.visible;
      }
      appliedCount += 1;
      continue;
    }

    if (op.type === 'transform') {
      for (const m of targets) {
        if (op.position && op.position.length === 3) {
          if (op.positionMode === 'set') {
            m.position.set(op.position[0], op.position[1], op.position[2]);
          } else {
            m.position.x += op.position[0];
            m.position.y += op.position[1];
            m.position.z += op.position[2];
          }
        }
        if (op.rotationDeg && op.rotationDeg.length === 3) {
          const rx = THREE.MathUtils.degToRad(op.rotationDeg[0]);
          const ry = THREE.MathUtils.degToRad(op.rotationDeg[1]);
          const rz = THREE.MathUtils.degToRad(op.rotationDeg[2]);
          if (op.rotationMode === 'set') {
            m.rotation.set(rx, ry, rz);
          } else {
            m.rotation.x += rx;
            m.rotation.y += ry;
            m.rotation.z += rz;
          }
        }
        if (op.scale && op.scale.length === 3) {
          m.scale.x *= op.scale[0] || 1;
          m.scale.y *= op.scale[1] || 1;
          m.scale.z *= op.scale[2] || 1;
        }
        if (typeof op.uniformScale === 'number' && op.uniformScale > 0.05) {
          m.scale.multiplyScalar(THREE.MathUtils.clamp(op.uniformScale, 0.1, 8));
        }
        if (op.mirrorAxis && op.mirrorAxis !== 'none') {
          mirrorObjectAxis(m, op.mirrorAxis);
        }
      }
      if (op.centerPivot) centerModelPivot(root);
      if (op.groundToFloor) groundModelToFloor(root);
      appliedCount += 1;
      continue;
    }

    if (op.type === 'geometry' && op.modifier) {
      for (const m of targets) {
        applyGeometryModifier(m, op.modifier, op.strength ?? 0.28, op.iterations ?? 2);
      }
      appliedCount += 1;
      continue;
    }

    if (op.type === 'material') {
      const patch: Partial<EditorMaterialProps> = {};
      if (op.color) patch.color = op.color;
      if (op.gradientColor) patch.gradientColor = op.gradientColor;
      if (typeof op.gradientStrength === 'number') patch.gradientStrength = op.gradientStrength;
      if (op.normalPattern) patch.normalPattern = op.normalPattern;
      if (typeof op.normalStrength === 'number') patch.normalStrength = op.normalStrength;
      if (typeof op.roughness === 'number') patch.roughness = op.roughness;
      if (typeof op.metalness === 'number') patch.metalness = op.metalness;
      if (typeof op.clearcoat === 'number') patch.clearcoat = op.clearcoat;
      if (op.emissiveColor) patch.emissiveColor = op.emissiveColor;
      if (typeof op.emissiveIntensity === 'number') patch.emissiveIntensity = op.emissiveIntensity;
      if (typeof op.opacity === 'number') patch.opacity = op.opacity;
      if (typeof op.wireframe === 'boolean') patch.wireframe = op.wireframe;
      if (typeof op.doubleSide === 'boolean') patch.doubleSide = op.doubleSide;

      for (const m of targets) {
        applyEditorMaterialToMesh(m, patch);
      }
      appliedCount += 1;
    }
  }

  root.updateMatrixWorld(true);
  return { appliedCount, newlyAddedId };
}

export async function exportEditorModelGLB(root: THREE.Group, modelName: string): Promise<void> {
  root.updateMatrixWorld(true);
  const buffer = await exportObjectToGLBBuffer(root);
  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  triggerDownload(blob, `${sanitizeFileName(modelName)}.glb`);
}

export function exportEditorModelOBJ(root: THREE.Group, modelName: string): void {
  root.updateMatrixWorld(true);
  const exporter = new OBJExporter();
  const objText = exporter.parse(root);
  const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFileName(modelName)}.obj`);
}

/**
 * Clones and normalizes the edited model so it mounts seamlessly onto a bone slot
 * in Atelier Doll 3D's main character viewport.
 */
export function buildMountableCloneForCharacter(
  root: THREE.Group,
  modelName: string,
  category: ModularSlotCategory,
  boneTarget: BoneAttachTarget,
): THREE.Group {
  const cloned = cloneEditorGroupSnapshot(root);
  const wrapper = new THREE.Group();
  wrapper.name = `EditedMesh_${modelName}`;
  wrapper.add(cloned);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(cloned);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  const isHairAccessory = category === 'hair/accessories';
  const isHeadHair =
    !isHairAccessory &&
    (category.startsWith('hair/') || (boneTarget === 'Head' && category !== 'head'));

  if (maxDim > 0.0001) {
    const targetDim = isHairAccessory ? 0.19 : isHeadHair ? 0.275 : 0.24;
    cloned.scale.multiplyScalar(targetDim / maxDim);
    wrapper.updateMatrixWorld(true);

    const fitted = new THREE.Box3().setFromObject(cloned);
    const center = fitted.getCenter(new THREE.Vector3());
    if (isHeadHair) {
      cloned.position.x -= center.x;
      cloned.position.z -= center.z;
      cloned.position.y -= fitted.max.y;
    } else if (isHairAccessory) {
      cloned.position.x -= center.x;
      cloned.position.z -= center.z;
      cloned.position.y -= fitted.min.y;
    } else {
      cloned.position.sub(center);
    }
    wrapper.updateMatrixWorld(true);
  }

  return wrapper;
}
