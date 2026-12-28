import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Archive,
  Box,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileBox,
  FlipHorizontal2,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  MousePointer2,
  Move,
  Palette,
  Paperclip,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Send,
  Sparkles,
  SquareDashedMousePointer,
  Trash2,
  Undo2,
  Upload,
  UserPlus,
  Wand2,
  Waypoints,
  X,
} from 'lucide-react';
import {
  BoneAttachTarget,
  GLBNormalPatternId,
  ModularSlotCategory,
} from '../types/character';
import { TouchSafeSlider } from './StudioControls';
import {
  addPrimitiveToGroup,
  AIAttachmentItem,
  applyAIOperations,
  applyEditorMaterialToMesh,
  applyGeometryModifier,
  buildFaceHighlightGeometry,
  buildMountableCloneForCharacter,
  captureVertexBasePositions,
  centerModelPivot,
  cloneEditorGroupSnapshot,
  createStarterModel,
  deleteSelectedFaces,
  disposeEditorGroup,
  duplicateMeshInGroup,
  EditorMaterialProps,
  EditorPartInfo,
  exportEditorModelGLB,
  exportEditorModelOBJ,
  extractEditorParts,
  extractSceneSummaryForAI,
  extrudeSelectedFaces,
  findMeshByEditorId,
  GeometryModifierId,
  getEditableMeshes,
  getWeldedVertexData,
  groundModelToFloor,
  insetSelectedFaces,
  loadMeshFileForEditor,
  MeshAIResponse,
  mirrorObjectAxis,
  moveVertexClusterWithFalloff,
  normalizeModelScale,
  PrimitiveShapeId,
  processAIAttachmentFile,
  selectFaceTriangles,
  StarterModelId,
  subdivideMeshGeometry,
  WeldedVertexData,
} from '../engine/meshEditorEngine';

type EditorInspectorTab = 'ai' | 'parts' | 'sculpt' | 'grid' | 'material';
type GizmoMode = 'select' | 'translate' | 'rotate' | 'scale';
type MeshEditMode = 'object' | 'vertex' | 'face';

interface AIHistoryItem {
  id: string;
  prompt: string;
  summary: string;
  opsCount: number;
  attachmentNames?: string[];
  timestamp: string;
}

interface MeshEditorWorkspaceProps {
  onMountToCharacter: (
    sceneGroup: THREE.Group,
    fileName: string,
    category: ModularSlotCategory,
    boneTarget: BoneAttachTarget,
  ) => void;
  onNotify: (msg: string) => void;
}

const NORMAL_PATTERNS: Array<{ id: GLBNormalPatternId; label: string }> = [
  { id: 'smooth', label: 'Smooth (Default)' },
  { id: 'matte_porcelain', label: 'Matte Porcelain' },
  { id: 'hair_strands', label: 'Hair Strands' },
  { id: 'silk_rib', label: 'Silk Rib' },
  { id: 'fabric_weave', label: 'Fabric Weave' },
  { id: 'denim', label: 'Denim Twill' },
  { id: 'wave_ripples', label: 'Wave Ripples' },
];

const AI_QUICK_PROMPTS = [
  {
    label: 'Haluskan & Glossy',
    prompt: 'Haluskan permukaan mesh dengan smooth dan berikan efek glossy mengkilap',
  },
  {
    label: 'Emas Metalik',
    prompt: 'Ubah material menjadi emas metalik mengkilap dengan sedikit gradasi hangat',
  },
  {
    label: 'Cyber Neon',
    prompt: 'Beri warna gradasi biru cyan ke ungu neon dengan efek emissive glow dan glossy',
  },
  {
    label: 'Ramping & Runcing',
    prompt: 'Rampingkan sedikit bentuknya dan taper ke atas agar lebih lancip elegan',
  },
  {
    label: 'Tambah Halo Emas',
    prompt: 'Tambahkan aksesoris cincin halo emas glowing di bagian atas model',
  },
  {
    label: 'Low-Poly Flat',
    prompt: 'Ubah shading menjadi flat normals bergaya low-poly dengan warna doff matte',
  },
];

const MATERIAL_PRESETS: Array<{
  label: string;
  patch: Partial<EditorMaterialProps>;
}> = [
  {
    label: 'Glossy',
    patch: { roughness: 0.14, metalness: 0.1, clearcoat: 0.95, emissiveIntensity: 0 },
  },
  {
    label: 'Gold',
    patch: {
      color: '#e6c162',
      gradientColor: '#9c6e21',
      gradientStrength: 0.35,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.65,
      emissiveIntensity: 0,
    },
  },
  {
    label: 'Chrome',
    patch: {
      color: '#dce4f0',
      gradientStrength: 0,
      roughness: 0.08,
      metalness: 0.98,
      clearcoat: 0.85,
      emissiveIntensity: 0,
    },
  },
  {
    label: 'Neon',
    patch: {
      color: '#19d3ff',
      gradientColor: '#8b5cf6',
      gradientStrength: 0.85,
      roughness: 0.16,
      metalness: 0.15,
      clearcoat: 0.9,
      emissiveColor: '#38bdf8',
      emissiveIntensity: 1.15,
    },
  },
  {
    label: 'Matte',
    patch: {
      roughness: 0.86,
      metalness: 0.0,
      clearcoat: 0.0,
      normalPattern: 'matte_porcelain',
      normalStrength: 0.55,
      emissiveIntensity: 0,
    },
  },
  {
    label: 'Fabric',
    patch: {
      roughness: 0.82,
      metalness: 0.02,
      clearcoat: 0.0,
      normalPattern: 'fabric_weave',
      normalStrength: 1.15,
      emissiveIntensity: 0,
    },
  },
];

const BONE_OPTIONS: BoneAttachTarget[] = [
  'Head',
  'Neck',
  'Chest',
  'Spine',
  'Hips',
  'LeftUpperArm',
  'RightUpperArm',
  'LeftHand',
  'RightHand',
  'LeftFoot',
  'RightFoot',
];

const CATEGORY_OPTIONS: Array<{ id: ModularSlotCategory; label: string }> = [
  { id: 'hair/accessories', label: 'Aksesoris Kepala' },
  { id: 'hair/front', label: 'Rambut / Wig' },
  { id: 'clothes', label: 'Baju / Atasan' },
  { id: 'pants', label: 'Celana / Bawahan' },
  { id: 'shoes', label: 'Sepatu' },
  { id: 'head', label: 'Kepala / Topeng' },
  { id: 'body', label: 'Prop Tubuh / Tangan' },
];

function createEditorBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grd = ctx.createRadialGradient(256, 210, 30, 256, 256, 360);
  grd.addColorStop(0, '#232737');
  grd.addColorStop(0.58, '#151824');
  grd.addColorStop(1, '#0d0f17');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVertexDotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.beginPath();
  ctx.arc(32, 32, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#0b1020';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(32, 32, 18, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MAX_UNDO_STEPS = 20;

export const MeshEditorWorkspace: React.FC<MeshEditorWorkspaceProps> = ({
  onMountToCharacter,
  onNotify,
}) => {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const aiAttachInputRef = useRef<HTMLInputElement>(null);

  // Three.js mutable refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const boxHelperRef = useRef<THREE.BoxHelper | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);

  // Blender-style Edit Mode Three.js overlays
  const editOverlayGroupRef = useRef<THREE.Group | null>(null);
  const wireframeOverlayRef = useRef<THREE.LineSegments | null>(null);
  const vertexPointsRef = useRef<THREE.Points | null>(null);
  const selectedVertexMarkerRef = useRef<THREE.Mesh | null>(null);
  const faceHighlightRef = useRef<THREE.Mesh | null>(null);
  const vertexHandleRef = useRef<THREE.Object3D | null>(null);

  // Active edit-mode drag caches
  const weldedDataRef = useRef<WeldedVertexData | null>(null);
  const dragBasePositionsRef = useRef<Float32Array | null>(null);
  const dragWeldedRef = useRef<WeldedVertexData | null>(null);
  const dragStartLocalRef = useRef<THREE.Vector3>(new THREE.Vector3());

  // Undo / Redo snapshot stacks
  const undoStackRef = useRef<THREE.Group[]>([]);
  const redoStackRef = useRef<THREE.Group[]>([]);
  const draggingUndoSavedRef = useRef(false);

  // React UI state
  const [modelName, setModelName] = useState<string>('Royal_Crown_Tiara.glb');
  const [parts, setParts] = useState<EditorPartInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate');
  const [globalWireframe, setGlobalWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<EditorInspectorTab>('ai');
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  // Sculpt & Material scope
  const [applyToAll, setApplyToAll] = useState(false);
  const [sculptStrength, setSculptStrength] = useState(0.28);
  const [smoothIterations, setSmoothIterations] = useState(2);

  // Mount to Character modal popover
  const [showMountDialog, setShowMountDialog] = useState(false);
  const [mountCategory, setMountCategory] = useState<ModularSlotCategory>('hair/accessories');
  const [mountBone, setMountBone] = useState<BoneAttachTarget>('Head');

  const [editMode, setEditMode] = useState<MeshEditMode>('object');
  const [selectedVertexIdx, setSelectedVertexIdx] = useState<number | null>(null);
  const [selectedVertexCount, setSelectedVertexCount] = useState<number>(0);
  const [proportionalRadius, setProportionalRadius] = useState<number>(0.12);
  const [selectedFaces, setSelectedFaces] = useState<number[]>([]);
  const [extrudeDepth, setExtrudeDepth] = useState<number>(0.08);
  const [insetAmount, setInsetAmount] = useState<number>(0.24);

  // AI Attachments (images, .zip, .obj, .glb)
  const [aiAttachments, setAiAttachments] = useState<AIAttachmentItem[]>([]);
  const [isProcessingAttach, setIsProcessingAttach] = useState(false);

  // AI Tool state & localStorage API Key
  const [aiPrompt, setAiPrompt] = useState('');
  const [includeVisualContext, setIncludeVisualContext] = useState(true);
  const [apiKeyInput, setApiKeyInput] = useState<string>(() => {
    try {
      return localStorage.getItem('atelier_gemini_api_key') || '';
    } catch {
      return '';
    }
  });
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiHistory, setAiHistory] = useState<AIHistoryItem[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('atelier_gemini_api_key', apiKeyInput.trim());
    } catch {}
  }, [apiKeyInput]);

  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;
  const gizmoModeRef = useRef<GizmoMode>('translate');
  gizmoModeRef.current = gizmoMode;
  const editModeRef = useRef<MeshEditMode>('object');
  editModeRef.current = editMode;
  const selectedVertexIdxRef = useRef<number | null>(null);
  selectedVertexIdxRef.current = selectedVertexIdx;
  const proportionalRadiusRef = useRef<number>(0.12);
  proportionalRadiusRef.current = proportionalRadius;
  const selectedFacesRef = useRef<number[]>([]);
  selectedFacesRef.current = selectedFaces;

  const selectedPart = useMemo(
    () => parts.find((p) => p.id === selectedId) ?? parts[0] ?? null,
    [parts, selectedId],
  );

  const totalStats = useMemo(() => {
    let vertices = 0;
    let triangles = 0;
    for (const p of parts) {
      vertices += p.vertexCount;
      triangles += p.triangleCount;
    }
    return { vertices, triangles };
  }, [parts]);

  const rebuildEditOverlays = useCallback(
    (
      nextId?: string | null,
      nextEditMode?: MeshEditMode,
      nextVertexIdx?: number | null,
      nextFaces?: number[],
    ) => {
      const root = modelRootRef.current;
      const tc = transformRef.current;
      const bh = boxHelperRef.current;
      const overlayGroup = editOverlayGroupRef.current;
      const wireSegs = wireframeOverlayRef.current;
      const vertPts = vertexPointsRef.current;
      const vertMarker = selectedVertexMarkerRef.current;
      const faceHi = faceHighlightRef.current;
      const vertHandle = vertexHandleRef.current;

      if (
        !root ||
        !tc ||
        !bh ||
        !overlayGroup ||
        !wireSegs ||
        !vertPts ||
        !vertMarker ||
        !faceHi ||
        !vertHandle
      ) {
        return;
      }

      const activeId = nextId !== undefined ? nextId : selectedIdRef.current;
      const activeEdit = nextEditMode ?? editModeRef.current;
      const activeVert = nextVertexIdx !== undefined ? nextVertexIdx : selectedVertexIdxRef.current;
      const activeFaces = nextFaces !== undefined ? nextFaces : selectedFacesRef.current;
      const mesh = findMeshByEditorId(root, activeId);

      if (!mesh) {
        bh.visible = false;
        overlayGroup.visible = false;
        tc.detach();
        weldedDataRef.current = null;
        setSelectedVertexCount(0);
        return;
      }

      mesh.updateMatrixWorld(true);
      bh.setFromObject(mesh);

      if (activeEdit === 'object') {
        overlayGroup.visible = false;
        vertMarker.visible = false;
        faceHi.visible = false;
        bh.visible = true;
        weldedDataRef.current = null;
        const activeGizmo = gizmoModeRef.current;
        if (activeGizmo === 'select') {
          tc.detach();
        } else {
          tc.setMode(activeGizmo);
          tc.attach(mesh);
        }
        return;
      }

      // Edit Mode ('vertex' or 'face')
      bh.visible = false;
      overlayGroup.visible = true;
      overlayGroup.position.copy(mesh.position);
      overlayGroup.quaternion.copy(mesh.quaternion);
      overlayGroup.scale.copy(mesh.scale);
      overlayGroup.updateMatrixWorld(true);

      // Crisp wireframe overlay over active mesh
      wireSegs.geometry.dispose();
      wireSegs.geometry = new THREE.WireframeGeometry(mesh.geometry);
      wireSegs.visible = true;

      if (activeEdit === 'vertex') {
        faceHi.visible = false;
        const welded = getWeldedVertexData(mesh);
        weldedDataRef.current = welded;
        setSelectedVertexCount(welded.clusters.length);

        const count = welded.clusters.length;
        const colors = new Float32Array(count * 3);
        const cNormal = new THREE.Color('#38bdf8');
        const cActive = new THREE.Color('#fbbf24');
        for (let i = 0; i < count; i++) {
          const col = i === activeVert ? cActive : cNormal;
          colors[i * 3] = col.r;
          colors[i * 3 + 1] = col.g;
          colors[i * 3 + 2] = col.b;
        }
        const ptsGeom = new THREE.BufferGeometry();
        ptsGeom.setAttribute(
          'position',
          new THREE.BufferAttribute(new Float32Array(welded.positions), 3),
        );
        ptsGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        vertPts.geometry.dispose();
        vertPts.geometry = ptsGeom;
        vertPts.visible = true;

        if (activeVert !== null && activeVert >= 0 && activeVert < count) {
          const localPos = new THREE.Vector3(
            welded.positions[activeVert * 3],
            welded.positions[activeVert * 3 + 1],
            welded.positions[activeVert * 3 + 2],
          );
          vertMarker.position.copy(localPos);
          vertMarker.visible = true;

          const worldPos = localPos.clone();
          mesh.localToWorld(worldPos);
          vertHandle.position.copy(worldPos);
          vertHandle.updateMatrixWorld(true);
          tc.setMode('translate');
          tc.attach(vertHandle);
        } else {
          vertMarker.visible = false;
          tc.detach();
        }
        return;
      }

      // Face Edit Mode
      vertPts.visible = false;
      vertMarker.visible = false;
      tc.detach();
      weldedDataRef.current = null;
      if (activeFaces.length > 0) {
        faceHi.geometry.dispose();
        faceHi.geometry = buildFaceHighlightGeometry(mesh, activeFaces);
        faceHi.visible = true;
      } else {
        faceHi.visible = false;
      }
    },
    [],
  );

  const syncSelectionVisuals = useCallback(
    (nextId: string | null, mode?: GizmoMode) => {
      if (mode) gizmoModeRef.current = mode;
      rebuildEditOverlays(nextId);
    },
    [rebuildEditOverlays],
  );

  const syncPartsFromScene = useCallback(
    (preferredSelectId?: string | null) => {
      const root = modelRootRef.current;
      if (!root) return;
      const nextParts = extractEditorParts(root);
      setParts(nextParts);

      let nextId = preferredSelectId !== undefined ? preferredSelectId : selectedIdRef.current;
      if (!nextId || !nextParts.some((p) => p.id === nextId)) {
        nextId = nextParts[0]?.id ?? null;
      }
      if (nextId !== selectedIdRef.current) {
        setSelectedVertexIdx(null);
        selectedVertexIdxRef.current = null;
        setSelectedFaces([]);
        selectedFacesRef.current = [];
      }
      setSelectedId(nextId);
      selectedIdRef.current = nextId;
      rebuildEditOverlays(nextId);
    },
    [rebuildEditOverlays],
  );

  const pushUndoSnapshot = useCallback(() => {
    const root = modelRootRef.current;
    if (!root) return;
    const snap = cloneEditorGroupSnapshot(root);
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > MAX_UNDO_STEPS) {
      const dropped = undoStackRef.current.shift();
      if (dropped) disposeEditorGroup(dropped);
    }
    // Clear redo stack on new edit
    redoStackRef.current.forEach((g) => disposeEditorGroup(g));
    redoStackRef.current = [];
    setUndoCount(undoStackRef.current.length);
    setRedoCount(0);
  }, []);

  const replaceActiveModel = useCallback(
    (newGroup: THREE.Group, nextName: string, resetHistory = true) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const tc = transformRef.current;
      if (tc) tc.detach();

      if (modelRootRef.current) {
        scene.remove(modelRootRef.current);
        disposeEditorGroup(modelRootRef.current);
      }

      if (resetHistory) {
        undoStackRef.current.forEach((g) => disposeEditorGroup(g));
        redoStackRef.current.forEach((g) => disposeEditorGroup(g));
        undoStackRef.current = [];
        redoStackRef.current = [];
        setUndoCount(0);
        setRedoCount(0);
      }

      modelRootRef.current = newGroup;
      scene.add(newGroup);
      setModelName(nextName);
      setGlobalWireframe(false);
      setSelectedVertexIdx(null);
      selectedVertexIdxRef.current = null;
      setSelectedFaces([]);
      selectedFacesRef.current = [];

      // Frame camera cleanly onto loaded model
      const box = new THREE.Box3().setFromObject(newGroup);
      const center = box.isEmpty() ? new THREE.Vector3(0, 0.4, 0) : box.getCenter(new THREE.Vector3());
      const size = box.isEmpty() ? new THREE.Vector3(1, 1, 1) : box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.5);
      if (cameraRef.current && orbitRef.current) {
        cameraRef.current.position.set(
          center.x + maxDim * 1.45,
          center.y + maxDim * 0.85,
          center.z + maxDim * 1.75,
        );
        orbitRef.current.target.copy(center);
        orbitRef.current.update();
      }

      const meshes = getEditableMeshes(newGroup);
      const firstId = meshes[0]?.userData.editorId ?? null;
      syncPartsFromScene(firstId);
    },
    [syncPartsFromScene],
  );

  const handleUndo = useCallback(() => {
    if (undoStackRef.current.length === 0 || !modelRootRef.current || !sceneRef.current) return;
    const currentSnap = cloneEditorGroupSnapshot(modelRootRef.current);
    redoStackRef.current.push(currentSnap);
    const prev = undoStackRef.current.pop()!;

    const tc = transformRef.current;
    if (tc) tc.detach();
    sceneRef.current.remove(modelRootRef.current);
    disposeEditorGroup(modelRootRef.current);

    modelRootRef.current = prev;
    sceneRef.current.add(prev);
    setSelectedVertexIdx(null);
    selectedVertexIdxRef.current = null;
    setSelectedFaces([]);
    selectedFacesRef.current = [];
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    syncPartsFromScene();
  }, [syncPartsFromScene]);

  const handleRedo = useCallback(() => {
    if (redoStackRef.current.length === 0 || !modelRootRef.current || !sceneRef.current) return;
    const currentSnap = cloneEditorGroupSnapshot(modelRootRef.current);
    undoStackRef.current.push(currentSnap);
    const next = redoStackRef.current.pop()!;

    const tc = transformRef.current;
    if (tc) tc.detach();
    sceneRef.current.remove(modelRootRef.current);
    disposeEditorGroup(modelRootRef.current);

    modelRootRef.current = next;
    sceneRef.current.add(next);
    setSelectedVertexIdx(null);
    selectedVertexIdxRef.current = null;
    setSelectedFaces([]);
    selectedFacesRef.current = [];
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    syncPartsFromScene();
  }, [syncPartsFromScene]);

  const handleResetCamera = useCallback(() => {
    const root = modelRootRef.current;
    const cam = cameraRef.current;
    const orbit = orbitRef.current;
    if (!root || !cam || !orbit) return;
    const box = new THREE.Box3().setFromObject(root);
    const center = box.isEmpty() ? new THREE.Vector3(0, 0.4, 0) : box.getCenter(new THREE.Vector3());
    const size = box.isEmpty() ? new THREE.Vector3(1, 1, 1) : box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    cam.position.set(
      center.x + maxDim * 1.45,
      center.y + maxDim * 0.85,
      center.z + maxDim * 1.75,
    );
    orbit.target.copy(center);
    orbit.update();
  }, []);

  // Initialize Three.js Studio Editor Scene
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const width = host.clientWidth || 900;
    const height = host.clientHeight || 640;

    const scene = new THREE.Scene();
    const backdropTex = createEditorBackdropTexture();
    scene.background = backdropTex;
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.02, 100);
    camera.position.set(1.6, 1.05, 1.9);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });

    // Detect software GL (SwiftShader / llvmpipe) to adapt pixelRatio & shadow quality
    const gl = renderer.getContext();
    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = dbgInfo ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(gpuStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.25 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio IBL environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Lighting rig: warm key, cool fill/rim, subtle hemisphere
    const hemi = new THREE.HemisphereLight(0xdce6ff, 0x262938, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.9);
    keyLight.position.set(3.2, 4.6, 3.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88b4ff, 1.15);
    rimLight.position.set(-3.0, 2.4, -2.8);
    scene.add(rimLight);

    // Ground grid + subtle shadow receiver floor
    const grid = new THREE.GridHelper(6, 24, 0x4b5575, 0x242838);
    grid.position.y = 0;
    scene.add(grid);
    gridRef.current = grid;

    const floorGeo = new THREE.PlaneGeometry(8, 8);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.28 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.001;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Selection bounding box helper
    const boxHelper = new THREE.BoxHelper(new THREE.Object3D(), 0x818cf8);
    boxHelper.visible = false;
    scene.add(boxHelper);
    boxHelperRef.current = boxHelper;

    // Blender-style Edit Mode Overlays (Wireframe, Clickable Vertices, Selected Vertex Marker, Face Highlight)
    const editOverlayGroup = new THREE.Group();
    editOverlayGroup.visible = false;
    scene.add(editOverlayGroup);
    editOverlayGroupRef.current = editOverlayGroup;

    const wireMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthTest: true,
    });
    const wireframeOverlay = new THREE.LineSegments(new THREE.BufferGeometry(), wireMat);
    wireframeOverlay.renderOrder = 2;
    editOverlayGroup.add(wireframeOverlay);
    wireframeOverlayRef.current = wireframeOverlay;

    const vertexDotTex = createVertexDotTexture();
    const vertexPtsMat = new THREE.PointsMaterial({
      size: 11,
      sizeAttenuation: false,
      map: vertexDotTex,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.25,
      depthTest: false,
    });
    const vertexPoints = new THREE.Points(new THREE.BufferGeometry(), vertexPtsMat);
    vertexPoints.renderOrder = 4;
    editOverlayGroup.add(vertexPoints);
    vertexPointsRef.current = vertexPoints;

    const markerGeo = new THREE.SphereGeometry(0.012, 12, 10);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      depthTest: false,
    });
    const selectedVertexMarker = new THREE.Mesh(markerGeo, markerMat);
    selectedVertexMarker.visible = false;
    selectedVertexMarker.renderOrder = 5;
    editOverlayGroup.add(selectedVertexMarker);
    selectedVertexMarkerRef.current = selectedVertexMarker;

    const faceHiMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    const faceHighlight = new THREE.Mesh(new THREE.BufferGeometry(), faceHiMat);
    faceHighlight.visible = false;
    faceHighlight.renderOrder = 3;
    editOverlayGroup.add(faceHighlight);
    faceHighlightRef.current = faceHighlight;

    const vertexHandle = new THREE.Object3D();
    scene.add(vertexHandle);
    vertexHandleRef.current = vertexHandle;

    // Orbit + Transform controls
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.target.set(0, 0.35, 0);
    orbit.minDistance = 0.25;
    orbit.maxDistance = 14;
    orbit.update();
    orbitRef.current = orbit;

    const transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.setMode('translate');
    transformControls.setSize(0.85);
    const tcHelper = transformControls.getHelper();
    scene.add(tcHelper);
    transformRef.current = transformControls;

    const handleDraggingChanged = (event: { value: unknown }) => {
      const isDragging = Boolean(event.value);
      orbit.enabled = !isDragging;
      if (isDragging && !draggingUndoSavedRef.current) {
        draggingUndoSavedRef.current = true;
        pushUndoSnapshot();
        if (editModeRef.current === 'vertex' && selectedVertexIdxRef.current !== null) {
          const root = modelRootRef.current;
          const mesh = root ? findMeshByEditorId(root, selectedIdRef.current) : null;
          if (mesh) {
            const welded = getWeldedVertexData(mesh);
            const cIdx = selectedVertexIdxRef.current;
            if (cIdx >= 0 && cIdx < welded.clusters.length) {
              dragBasePositionsRef.current = captureVertexBasePositions(mesh);
              dragWeldedRef.current = welded;
              dragStartLocalRef.current.set(
                welded.positions[cIdx * 3],
                welded.positions[cIdx * 3 + 1],
                welded.positions[cIdx * 3 + 2],
              );
            }
          }
        }
      } else if (!isDragging) {
        draggingUndoSavedRef.current = false;
        dragBasePositionsRef.current = null;
        dragWeldedRef.current = null;
        syncPartsFromScene();
      }
    };
    transformControls.addEventListener('dragging-changed', handleDraggingChanged);

    const tmpWorld = new THREE.Vector3();
    const tmpDelta = new THREE.Vector3();

    const handleTransformChange = () => {
      const root = modelRootRef.current;
      const sel = root ? findMeshByEditorId(root, selectedIdRef.current) : null;
      if (!sel) return;

      if (
        editModeRef.current === 'vertex' &&
        selectedVertexIdxRef.current !== null &&
        dragBasePositionsRef.current &&
        dragWeldedRef.current &&
        vertexHandleRef.current
      ) {
        sel.updateMatrixWorld(true);
        tmpWorld.copy(vertexHandleRef.current.position);
        const curLocal = sel.worldToLocal(tmpWorld);
        tmpDelta.subVectors(curLocal, dragStartLocalRef.current);

        moveVertexClusterWithFalloff(
          sel,
          dragBasePositionsRef.current,
          dragWeldedRef.current,
          selectedVertexIdxRef.current,
          tmpDelta,
          proportionalRadiusRef.current,
        );

        // Live-update wireframe, vertex dots, and active vertex marker
        if (wireframeOverlayRef.current) {
          wireframeOverlayRef.current.geometry.dispose();
          wireframeOverlayRef.current.geometry = new THREE.WireframeGeometry(sel.geometry);
        }
        if (vertexPointsRef.current) {
          const posAttr = vertexPointsRef.current.geometry.getAttribute(
            'position',
          ) as THREE.BufferAttribute | undefined;
          if (posAttr && posAttr.array.length === dragWeldedRef.current.positions.length) {
            (posAttr.array as Float32Array).set(dragWeldedRef.current.positions);
            posAttr.needsUpdate = true;
          }
        }
        if (selectedVertexMarkerRef.current) {
          selectedVertexMarkerRef.current.position.copy(curLocal);
        }
        if (boxHelperRef.current) {
          boxHelperRef.current.setFromObject(sel);
        }
        return;
      }

      if (boxHelperRef.current) {
        boxHelperRef.current.setFromObject(sel);
      }
    };
    transformControls.addEventListener('objectChange', handleTransformChange);

    // Click-to-select for Object Mode, Vertex Edit Mode, and Face Edit Mode
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const projVec = new THREE.Vector3();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 5 || transformControls.dragging) return;
      const root = modelRootRef.current;
      if (!root) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const clickPxX = e.clientX - rect.left;
      const clickPxY = e.clientY - rect.top;
      pointer.x = (clickPxX / rect.width) * 2 - 1;
      pointer.y = -(clickPxY / rect.height) * 2 + 1;

      const mode = editModeRef.current;

      // 1. VERTEX EDIT MODE: screen-space nearest welded vertex picking
      if (mode === 'vertex') {
        const activeMesh = findMeshByEditorId(root, selectedIdRef.current);
        const welded = weldedDataRef.current;
        if (activeMesh && welded && welded.clusters.length > 0) {
          activeMesh.updateMatrixWorld(true);
          let bestIdx = -1;
          let bestScore = Infinity;
          const hitRadiusPx = 18;

          for (let c = 0; c < welded.clusters.length; c++) {
            projVec.set(
              welded.positions[c * 3],
              welded.positions[c * 3 + 1],
              welded.positions[c * 3 + 2],
            );
            activeMesh.localToWorld(projVec);
            projVec.project(camera);
            if (projVec.z < -1 || projVec.z > 1) continue;

            const sx = (projVec.x * 0.5 + 0.5) * rect.width;
            const sy = (-projVec.y * 0.5 + 0.5) * rect.height;
            const dPx = Math.hypot(sx - clickPxX, sy - clickPxY);
            if (dPx <= hitRadiusPx) {
              // Prefer closest to camera when multiple vertices overlap on screen
              const score = dPx * 0.65 + (projVec.z + 1) * 14;
              if (score < bestScore) {
                bestScore = score;
                bestIdx = c;
              }
            }
          }

          if (bestIdx >= 0) {
            selectedVertexIdxRef.current = bestIdx;
            setSelectedVertexIdx(bestIdx);
            rebuildEditOverlays(selectedIdRef.current, 'vertex', bestIdx);
            return;
          }
        }
        // Fallback: allow clicking another mesh to switch active part
        raycaster.setFromCamera(pointer, camera);
        const meshes = getEditableMeshes(root).filter((m) => m.visible);
        const hits = raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const hitMesh = hits[0].object as THREE.Mesh;
          const hitId = String(hitMesh.userData.editorId);
          if (hitId !== selectedIdRef.current) {
            selectedIdRef.current = hitId;
            setSelectedId(hitId);
            selectedVertexIdxRef.current = null;
            setSelectedVertexIdx(null);
            rebuildEditOverlays(hitId, 'vertex', null);
          }
        }
        return;
      }

      // 2. FACE EDIT MODE: raycast triangles & select coplanar quad faces
      if (mode === 'face') {
        raycaster.setFromCamera(pointer, camera);
        const activeMesh = findMeshByEditorId(root, selectedIdRef.current);
        if (activeMesh && activeMesh.visible) {
          const hits = raycaster.intersectObject(activeMesh, false);
          if (hits.length > 0 && typeof hits[0].faceIndex === 'number') {
            const picked = selectFaceTriangles(activeMesh, hits[0].faceIndex, true);
            let nextFaces: number[];
            if (e.shiftKey) {
              const cur = new Set(selectedFacesRef.current);
              const allPresent = picked.every((t) => cur.has(t));
              if (allPresent) {
                picked.forEach((t) => cur.delete(t));
              } else {
                picked.forEach((t) => cur.add(t));
              }
              nextFaces = Array.from(cur).sort((a, b) => a - b);
            } else {
              nextFaces = picked;
            }
            selectedFacesRef.current = nextFaces;
            setSelectedFaces(nextFaces);
            rebuildEditOverlays(selectedIdRef.current, 'face', null, nextFaces);
            return;
          }
        }

        // Clicking another mesh switches active part and picks its face immediately
        const meshes = getEditableMeshes(root).filter((m) => m.visible);
        const hits = raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const hitMesh = hits[0].object as THREE.Mesh;
          const hitId = String(hitMesh.userData.editorId);
          const picked =
            typeof hits[0].faceIndex === 'number'
              ? selectFaceTriangles(hitMesh, hits[0].faceIndex, true)
              : [];
          selectedIdRef.current = hitId;
          setSelectedId(hitId);
          selectedFacesRef.current = picked;
          setSelectedFaces(picked);
          rebuildEditOverlays(hitId, 'face', null, picked);
        }
        return;
      }

      // 3. OBJECT MODE: select part
      raycaster.setFromCamera(pointer, camera);
      const meshes = getEditableMeshes(root).filter((m) => m.visible);
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        const hitId = String(hitMesh.userData.editorId);
        setSelectedId(hitId);
        selectedIdRef.current = hitId;
        syncSelectionVisuals(hitId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Load starter model
    const starter = createStarterModel('anime_crown');
    replaceActiveModel(starter.group, starter.name, true);

    // Animation loop (paced gracefully on software GL)
    let rafId = 0;
    let lastFrameTime = 0;
    const minIntervalMs = isSoftwareGl ? 33 : 0;

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (minIntervalMs > 0 && now - lastFrameTime < minIntervalMs) return;
      lastFrameTime = now;
      orbit.update();
      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(animate);

    // ResizeObserver for crisp layout transitions
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(100, entry.contentRect.width);
      const h = Math.max(100, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      transformControls.removeEventListener('dragging-changed', handleDraggingChanged);
      transformControls.removeEventListener('objectChange', handleTransformChange);
      transformControls.detach();
      transformControls.dispose();
      orbit.dispose();

      wireframeOverlay.geometry.dispose();
      wireMat.dispose();
      vertexPoints.geometry.dispose();
      vertexPtsMat.dispose();
      vertexDotTex.dispose();
      markerGeo.dispose();
      markerMat.dispose();
      faceHighlight.geometry.dispose();
      faceHiMat.dispose();

      if (modelRootRef.current) {
        disposeEditorGroup(modelRootRef.current);
        modelRootRef.current = null;
      }
      undoStackRef.current.forEach((g) => disposeEditorGroup(g));
      redoStackRef.current.forEach((g) => disposeEditorGroup(g));
      undoStackRef.current = [];
      redoStackRef.current = [];

      floorGeo.dispose();
      floorMat.dispose();
      backdropTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync grid visibility
  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
    }
  }, [showGrid]);

  // Sync gizmo & edit overlays when mode or selection changes
  useEffect(() => {
    rebuildEditOverlays(selectedId, editMode, selectedVertexIdx, selectedFaces);
  }, [gizmoMode, selectedId, editMode, selectedVertexIdx, selectedFaces, rebuildEditOverlays]);

  // Blender-style Edit Mode topology action handlers
  const handleSwitchEditMode = useCallback(
    (nextMode: MeshEditMode) => {
      editModeRef.current = nextMode;
      setEditMode(nextMode);
      if (nextMode !== 'vertex') {
        selectedVertexIdxRef.current = null;
        setSelectedVertexIdx(null);
      }
      if (nextMode !== 'face') {
        selectedFacesRef.current = [];
        setSelectedFaces([]);
      }
      rebuildEditOverlays(selectedIdRef.current, nextMode, null, []);
    },
    [rebuildEditOverlays],
  );

  const handleExtrudeSelectedFaces = useCallback(
    (customDist?: number) => {
      const root = modelRootRef.current;
      const mesh = root ? findMeshByEditorId(root, selectedIdRef.current) : null;
      const faces = selectedFacesRef.current;
      if (!mesh || faces.length === 0) {
        onNotify('Klik dulu bidang (face) pada objek sebelum Extrude.');
        return;
      }
      const dist = customDist !== undefined ? customDist : extrudeDepth;
      pushUndoSnapshot();
      const newCap = extrudeSelectedFaces(mesh, faces, dist);
      selectedFacesRef.current = newCap;
      setSelectedFaces(newCap);
      syncPartsFromScene();
      rebuildEditOverlays(selectedIdRef.current, 'face', null, newCap);
      onNotify(
        dist >= 0
          ? `Extrude face keluar (+${dist.toFixed(2)}m).`
          : `Extrude face ke dalam (${dist.toFixed(2)}m).`,
      );
    },
    [extrudeDepth, onNotify, pushUndoSnapshot, rebuildEditOverlays, syncPartsFromScene],
  );

  const handleInsetSelectedFaces = useCallback(() => {
    const root = modelRootRef.current;
    const mesh = root ? findMeshByEditorId(root, selectedIdRef.current) : null;
    const faces = selectedFacesRef.current;
    if (!mesh || faces.length === 0) {
      onNotify('Klik dulu bidang (face) pada objek sebelum Inset.');
      return;
    }
    pushUndoSnapshot();
    const innerFaces = insetSelectedFaces(mesh, faces, insetAmount);
    selectedFacesRef.current = innerFaces;
    setSelectedFaces(innerFaces);
    syncPartsFromScene();
    rebuildEditOverlays(selectedIdRef.current, 'face', null, innerFaces);
    onNotify('Inset face berhasil. Sekarang bisa langsung di-Extrude.');
  }, [insetAmount, onNotify, pushUndoSnapshot, rebuildEditOverlays, syncPartsFromScene]);

  const handleSubdivideActiveMesh = useCallback(
    (onlySelectedFaces = false) => {
      const root = modelRootRef.current;
      const mesh = root ? findMeshByEditorId(root, selectedIdRef.current) : null;
      if (!mesh) return;
      const targetTris =
        onlySelectedFaces && selectedFacesRef.current.length > 0
          ? selectedFacesRef.current
          : undefined;
      pushUndoSnapshot();
      const { addedTriangles, capped } = subdivideMeshGeometry(mesh, targetTris);
      if (capped) {
        onNotify('Batas kepadatan grid tercapai (maks 24.000 tris) agar viewport tetap lancar.');
        return;
      }
      selectedVertexIdxRef.current = null;
      setSelectedVertexIdx(null);
      selectedFacesRef.current = [];
      setSelectedFaces([]);
      syncPartsFromScene();
      rebuildEditOverlays(selectedIdRef.current, editModeRef.current, null, []);
      onNotify(`Titik & garis grid ditambahkan (+${addedTriangles} segitiga baru).`);
    },
    [onNotify, pushUndoSnapshot, rebuildEditOverlays, syncPartsFromScene],
  );

  const handleDeleteSelectedFaces = useCallback(() => {
    const root = modelRootRef.current;
    const mesh = root ? findMeshByEditorId(root, selectedIdRef.current) : null;
    const faces = selectedFacesRef.current;
    if (!mesh || faces.length === 0) return;
    pushUndoSnapshot();
    const ok = deleteSelectedFaces(mesh, faces);
    if (!ok) {
      onNotify('Tidak dapat menghapus semua face dari mesh.');
      return;
    }
    selectedFacesRef.current = [];
    setSelectedFaces([]);
    syncPartsFromScene();
    rebuildEditOverlays(selectedIdRef.current, 'face', null, []);
    onNotify('Face terpilih dihapus.');
  }, [onNotify, pushUndoSnapshot, rebuildEditOverlays, syncPartsFromScene]);

  // Keyboard shortcuts (Blender-inspired Tab, 1/2/3, E for Extrude in Face Mode, Ctrl+Z/Shift+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        handleSwitchEditMode(editModeRef.current === 'object' ? 'vertex' : 'object');
        return;
      }
      if (e.key === '1') handleSwitchEditMode('object');
      if (e.key === '2') handleSwitchEditMode('vertex');
      if (e.key === '3') handleSwitchEditMode('face');

      const key = e.key.toLowerCase();
      if (editModeRef.current === 'face') {
        if (key === 'e') {
          e.preventDefault();
          handleExtrudeSelectedFaces();
        } else if (key === 'i') {
          e.preventDefault();
          handleInsetSelectedFaces();
        }
        return;
      }
      if (editModeRef.current === 'object') {
        if (key === 'q') setGizmoMode('select');
        if (key === 'w') setGizmoMode('translate');
        if (key === 'e') setGizmoMode('rotate');
        if (key === 'r') setGizmoMode('scale');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleExtrudeSelectedFaces,
    handleInsetSelectedFaces,
    handleRedo,
    handleSwitchEditMode,
    handleUndo,
  ]);

  // File import handler (.obj / .glb / .gltf)
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const { group, format } = await loadMeshFileForEditor(file);
      replaceActiveModel(group, file.name, true);
      onNotify(`Berhasil memuat ${format.toUpperCase()}: ${file.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat file 3D.';
      onNotify(msg);
    }
  };

  const handleLoadStarter = (starterId: StarterModelId) => {
    const { group, name } = createStarterModel(starterId);
    replaceActiveModel(group, name, true);
    onNotify(`Model starter dimuat: ${name}`);
  };

  // Global wireframe toggle
  const handleToggleGlobalWireframe = () => {
    const root = modelRootRef.current;
    if (!root) return;
    const next = !globalWireframe;
    setGlobalWireframe(next);
    getEditableMeshes(root).forEach((mesh) => {
      applyEditorMaterialToMesh(mesh, { wireframe: next });
    });
    syncPartsFromScene();
  };

  // Part operations
  const handleSelectPart = (id: string) => {
    setSelectedId(id);
    selectedIdRef.current = id;
    syncSelectionVisuals(id);
  };

  const handleTogglePartVisibility = (id: string) => {
    const root = modelRootRef.current;
    const mesh = root ? findMeshByEditorId(root, id) : null;
    if (!mesh) return;
    pushUndoSnapshot();
    mesh.visible = !mesh.visible;
    syncPartsFromScene();
  };

  const handleRenamePart = (id: string, nextName: string) => {
    const root = modelRootRef.current;
    const mesh = root ? findMeshByEditorId(root, id) : null;
    if (!mesh) return;
    mesh.name = nextName;
    syncPartsFromScene();
  };

  const handleDuplicatePart = (id: string) => {
    const root = modelRootRef.current;
    const mesh = root ? findMeshByEditorId(root, id) : null;
    if (!root || !mesh) return;
    pushUndoSnapshot();
    const copy = duplicateMeshInGroup(root, mesh);
    syncPartsFromScene(String(copy.userData.editorId));
    onNotify(`Duplikasi bagian "${mesh.name}"`);
  };

  const handleDeletePart = (id: string) => {
    const root = modelRootRef.current;
    if (!root) return;
    const all = getEditableMeshes(root);
    if (all.length <= 1) {
      onNotify('Minimal harus ada 1 mesh di dalam scene.');
      return;
    }
    const mesh = findMeshByEditorId(root, id);
    if (!mesh) return;
    pushUndoSnapshot();
    transformRef.current?.detach();
    root.remove(mesh);
    mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => m?.dispose());
    syncPartsFromScene();
  };

  const handleAddPrimitive = (shape: PrimitiveShapeId) => {
    const root = modelRootRef.current;
    if (!root) return;
    pushUndoSnapshot();
    const added = addPrimitiveToGroup(root, { shape });
    syncPartsFromScene(String(added.userData.editorId));
    onNotify(`Menambahkan primitive ${shape}`);
  };

  // Numeric transform updates
  const updateSelectedTransform = (
    field: 'position' | 'rotationDeg' | 'scale',
    axisIdx: 0 | 1 | 2,
    value: number,
  ) => {
    const root = modelRootRef.current;
    const mesh = root ? findMeshByEditorId(root, selectedId) : null;
    if (!mesh || Number.isNaN(value)) return;
    if (field === 'position') {
      if (axisIdx === 0) mesh.position.x = value;
      if (axisIdx === 1) mesh.position.y = value;
      if (axisIdx === 2) mesh.position.z = value;
    } else if (field === 'rotationDeg') {
      const rad = THREE.MathUtils.degToRad(value);
      if (axisIdx === 0) mesh.rotation.x = rad;
      if (axisIdx === 1) mesh.rotation.y = rad;
      if (axisIdx === 2) mesh.rotation.z = rad;
    } else if (field === 'scale') {
      const safe = Math.abs(value) < 0.01 ? 0.01 : value;
      if (axisIdx === 0) mesh.scale.x = safe;
      if (axisIdx === 1) mesh.scale.y = safe;
      if (axisIdx === 2) mesh.scale.z = safe;
    }
    mesh.updateMatrixWorld(true);
    if (boxHelperRef.current) boxHelperRef.current.setFromObject(mesh);
    syncPartsFromScene();
  };

  // Whole-model / Target utilities
  const handleModelUtility = (
    action: 'center' | 'ground' | 'normalize' | 'mirror_x' | 'mirror_y' | 'mirror_z',
  ) => {
    const root = modelRootRef.current;
    if (!root) return;
    pushUndoSnapshot();
    if (action === 'center') centerModelPivot(root);
    if (action === 'ground') groundModelToFloor(root);
    if (action === 'normalize') {
      normalizeModelScale(root, 1.25);
      groundModelToFloor(root);
    }
    if (action === 'mirror_x' || action === 'mirror_y' || action === 'mirror_z') {
      const axis = action.slice(-1) as 'x' | 'y' | 'z';
      const targets = applyToAll
        ? getEditableMeshes(root)
        : [findMeshByEditorId(root, selectedId)].filter((m): m is THREE.Mesh => Boolean(m));
      targets.forEach((m) => mirrorObjectAxis(m, axis));
    }
    syncPartsFromScene();
  };

  // Sculpt / Geometry Modifier handler
  const handleRunModifier = (modifier: GeometryModifierId, customStrength?: number) => {
    const root = modelRootRef.current;
    if (!root) return;
    const targets = applyToAll
      ? getEditableMeshes(root)
      : [findMeshByEditorId(root, selectedId)].filter((m): m is THREE.Mesh => Boolean(m));
    if (targets.length === 0) return;

    pushUndoSnapshot();
    const strength = customStrength !== undefined ? customStrength : sculptStrength;
    targets.forEach((mesh) => {
      applyGeometryModifier(mesh, modifier, strength, smoothIterations);
    });
    syncPartsFromScene();
    onNotify(`Modifier "${modifier}" diterapkan ke ${targets.length} bagian.`);
  };

  // Material update handler
  const handleMaterialPatch = (patch: Partial<EditorMaterialProps>, saveUndo = false) => {
    const root = modelRootRef.current;
    if (!root) return;
    const targets = applyToAll
      ? getEditableMeshes(root)
      : [findMeshByEditorId(root, selectedId)].filter((m): m is THREE.Mesh => Boolean(m));
    if (targets.length === 0) return;

    if (saveUndo) pushUndoSnapshot();
    targets.forEach((mesh) => {
      applyEditorMaterialToMesh(mesh, patch);
    });
    syncPartsFromScene();
  };

  // Capture clean viewport snapshot for multimodal AI context
  const captureViewportSnapshot = (): string | null => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return null;

    const tcHelper = transformRef.current?.getHelper();
    const bh = boxHelperRef.current;
    const overlay = editOverlayGroupRef.current;
    const prevTcVis = tcHelper?.visible ?? false;
    const prevBhVis = bh?.visible ?? false;
    const prevOvVis = overlay?.visible ?? false;
    if (tcHelper) tcHelper.visible = false;
    if (bh) bh.visible = false;
    if (overlay) overlay.visible = false;

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.72);

    if (tcHelper) tcHelper.visible = prevTcVis;
    if (bh) bh.visible = prevBhVis;
    if (overlay) overlay.visible = prevOvVis;
    renderer.render(scene, camera);
    return dataUrl;
  };

  // Handle AI multi-file attachments (Image, .zip, .obj, .glb)
  const handleAddAIAttachments = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    setIsProcessingAttach(true);
    setAiError(null);
    const addedItems: AIAttachmentItem[] = [];
    let latestMeshToLoad: { group: THREE.Group; fileName: string } | null = null;

    try {
      for (const file of fileList.slice(0, 6)) {
        const processed = await processAIAttachmentFile(file);
        addedItems.push(processed);
        if (processed.extractedMesh) {
          latestMeshToLoad = {
            group: cloneEditorGroupSnapshot(processed.extractedMesh.group),
            fileName: processed.extractedMesh.fileName,
          };
        }
      }

      if (addedItems.length > 0) {
        setAiAttachments((prev) => [...prev, ...addedItems].slice(0, 6));
      }

      if (latestMeshToLoad) {
        pushUndoSnapshot();
        replaceActiveModel(latestMeshToLoad.group, latestMeshToLoad.fileName, false);
        onNotify(`File 3D lampiran "${latestMeshToLoad.fileName}" dimuat ke viewport untuk diedit AI.`);
      } else if (addedItems.length > 0) {
        onNotify(`${addedItems.length} file lampiran siap dikirim bersama prompt AI.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file lampiran.';
      setAiError(msg);
    } finally {
      setIsProcessingAttach(false);
    }
  };

  const handleRemoveAIAttachment = (id: string) => {
    setAiAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.extractedMesh?.group) {
        disposeEditorGroup(target.extractedMesh.group);
      }
      return prev.filter((a) => a.id !== id);
    });
  };

  const handleClearAIAttachments = () => {
    setAiAttachments((prev) => {
      prev.forEach((a) => {
        if (a.extractedMesh?.group) disposeEditorGroup(a.extractedMesh.group);
      });
      return [];
    });
  };

  // Execute AI Mesh Edit / Generation via server-side /api/mesh-ai
  const handleRunAI = async (overridePrompt?: string) => {
    const promptText = (overridePrompt ?? aiPrompt).trim();
    const root = modelRootRef.current;
    if ((!promptText && aiAttachments.length === 0) || !root || aiBusy) return;

    setAiBusy(true);
    setAiError(null);

    try {
      const summary = extractSceneSummaryForAI(root, modelName, selectedId);
      const snapshotBase64 = includeVisualContext ? captureViewportSnapshot() : null;

      const attachmentsPayload = aiAttachments.map((att) => ({
        name: att.name,
        kind: att.kind,
        summary: att.summary,
        imagesBase64: att.imagesBase64,
      }));

      const response = await fetch('/api/mesh-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': apiKeyInput.trim(),
        },
        body: JSON.stringify({
          prompt: promptText,
          ...summary,
          snapshotBase64,
          attachments: attachmentsPayload,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof payload.error === 'string'
            ? payload.error
            : `Gagal memproses AI (${response.status})`,
        );
      }

      const aiResult = payload as MeshAIResponse;
      const ops = Array.isArray(aiResult.operations) ? aiResult.operations : [];
      const rebuiltFromScratch = ops.some((op) => op.type === 'clear_scene');
      const displayPrompt =
        promptText || `Buat / edit model sesuai lampiran (${aiAttachments.map((a) => a.name).join(', ')})`;

      if (ops.length > 0) {
        pushUndoSnapshot();
        const { appliedCount, newlyAddedId } = applyAIOperations(root, ops, selectedId);
        if (rebuiltFromScratch) {
          handleResetCamera();
        }
        syncPartsFromScene(newlyAddedId ?? undefined);
        setAiHistory((prev) => [
          {
            id: `ai_${Date.now()}`,
            prompt: displayPrompt,
            summary: aiResult.summary || `${appliedCount} operasi berhasil diterapkan.`,
            opsCount: appliedCount,
            attachmentNames: aiAttachments.map((a) => a.name),
            timestamp: new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
          ...prev.slice(0, 14),
        ]);
        if (!overridePrompt) setAiPrompt('');
        onNotify(`AI Tool menerapkan ${appliedCount} perubahan.`);
      } else {
        setAiHistory((prev) => [
          {
            id: `ai_${Date.now()}`,
            prompt: displayPrompt,
            summary: aiResult.summary || 'Tidak ada perubahan geometri yang diperlukan.',
            opsCount: 0,
            attachmentNames: aiAttachments.map((a) => a.name),
            timestamp: new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
          ...prev.slice(0, 14),
        ]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan pada AI Tool.';
      setAiError(msg);
    } finally {
      setAiBusy(false);
    }
  };

  // Export handlers
  const handleExportGLB = async () => {
    const root = modelRootRef.current;
    if (!root || isExporting) return;
    setIsExporting(true);
    try {
      await exportEditorModelGLB(root, modelName);
      onNotify(`Diekspor sebagai GLB: ${modelName}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal ekspor GLB.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportOBJ = () => {
    const root = modelRootRef.current;
    if (!root) return;
    try {
      exportEditorModelOBJ(root, modelName);
      onNotify(`Diekspor sebagai OBJ: ${modelName}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal ekspor OBJ.');
    }
  };

  const handleConfirmMountToCharacter = () => {
    const root = modelRootRef.current;
    if (!root) return;
    const mountable = buildMountableCloneForCharacter(root, modelName, mountCategory, mountBone);
    setShowMountDialog(false);
    onMountToCharacter(mountable, modelName, mountCategory, mountBone);
  };

  const activeMat = selectedPart?.material ?? null;

  return (
    <div className="flex flex-1 overflow-hidden bg-[#0e1017]">
      {/* Hidden file picker for .obj / .glb / .gltf */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".obj,.glb,.gltf"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Hidden multi-file picker for AI Prompt attachments (Image, ZIP, OBJ, GLB) */}
      <input
        ref={aiAttachInputRef}
        type="file"
        multiple
        accept="image/*,.zip,.obj,.glb,.gltf"
        onChange={handleAddAIAttachments}
        className="hidden"
      />

      {/* Left / Center 3D Editor Canvas Area */}
      <div className="relative flex-1 overflow-hidden">
        {/* Isolated WebGL mount container — NO React children inside */}
        <div ref={canvasHostRef} className="absolute inset-0" />

        {/* Top-left Model Info & Import / Starter Bar */}
        <div className="pointer-events-auto absolute top-3.5 left-3.5 z-10 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#141724]/92 px-3 py-1.5 shadow-lg">
            <Box className="h-4 w-4 text-indigo-400" />
            <div className="leading-tight">
              <div className="max-w-[190px] truncate text-xs font-semibold text-white">
                {modelName}
              </div>
              <div className="text-[10px] text-slate-400">
                {parts.length} part · {totalStats.vertices.toLocaleString()} verts ·{' '}
                {totalStats.triangles.toLocaleString()} tris
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-indigo-400"
          >
            <Upload className="h-3.5 w-3.5" />
            Import OBJ / GLB
          </button>

          <div className="hidden items-center gap-1 rounded-xl border border-white/10 bg-[#141724]/92 p-1 shadow-lg lg:flex">
            {(
              [
                { id: 'full_face', label: 'Full Face' },
                { id: 'anime_crown', label: 'Crown' },
                { id: 'mecha_visor', label: 'Visor' },
                { id: 'katana_blade', label: 'Katana' },
                { id: 'sculpt_bust', label: 'Sculpt' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleLoadStarter(s.id)}
                className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Floating Interactive Edit Mode Context Bar (Blender-style Vertex & Face Tools) */}
        {editMode !== 'object' && (
          <div className="pointer-events-auto absolute top-16 left-3.5 z-10 flex max-w-[calc(100%-28px)] flex-wrap items-center gap-2 rounded-xl border border-sky-400/35 bg-[#111626]/95 px-3 py-2 shadow-2xl">
            {editMode === 'vertex' ? (
              <>
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                  <Waypoints className="h-3.5 w-3.5" />
                  Edit Titik Wireframe ({selectedVertexCount} titik)
                </span>
                <span className="text-[10px] text-slate-400">
                  {selectedVertexIdx !== null
                    ? `Titik #${selectedVertexIdx} aktif — seret panah X/Y/Z dengan mouse`
                    : 'Klik titik biru pada garis wireframe untuk menarik bentuk'}
                </span>
                <div className="h-4 w-px bg-white/10" />
                <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
                  <span>Soft Radius</span>
                  <TouchSafeSlider
                    ariaLabel="Soft Radius"
                    variant="dark"
                    accentClass="bg-sky-400"
                    className="w-20"
                    min={0}
                    max={0.45}
                    step={0.02}
                    value={proportionalRadius}
                    onChange={setProportionalRadius}
                  />
                  <span className="w-8 font-mono text-sky-300">
                    {proportionalRadius === 0 ? 'Off' : `${proportionalRadius.toFixed(2)}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSubdivideActiveMesh(false)}
                  className="flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-200 ring-1 ring-sky-400/40 transition hover:bg-sky-500/35"
                >
                  <Plus className="h-3 w-3" />
                  Tambah Titik Grid
                </button>
              </>
            ) : (
              <>
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                  <SquareDashedMousePointer className="h-3.5 w-3.5" />
                  Edit Face ({selectedFaces.length} tris terpilih)
                </span>
                {selectedFaces.length === 0 ? (
                  <span className="text-[10px] text-slate-400">
                    Klik bidang pada objek (Shift+Klik untuk pilih banyak)
                  </span>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
                      <span>Jarak</span>
                      <TouchSafeSlider
                        ariaLabel="Jarak Extrude"
                        variant="dark"
                        accentClass="bg-amber-400"
                        className="w-20"
                        min={-0.25}
                        max={0.35}
                        step={0.01}
                        value={extrudeDepth}
                        onChange={setExtrudeDepth}
                      />
                      <span className="w-10 font-mono text-amber-300">
                        {extrudeDepth >= 0 ? `+${extrudeDepth.toFixed(2)}` : extrudeDepth.toFixed(2)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExtrudeSelectedFaces(Math.abs(extrudeDepth) || 0.08)}
                      className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:bg-amber-400"
                    >
                      Extrude Keluar (+)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExtrudeSelectedFaces(-(Math.abs(extrudeDepth) || 0.08))}
                      className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-500/35"
                    >
                      Dorong Masuk (-)
                    </button>
                    <button
                      type="button"
                      onClick={handleInsetSelectedFaces}
                      className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-medium text-white transition hover:bg-white/20"
                    >
                      Inset
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubdivideActiveMesh(true)}
                      className="rounded-lg bg-sky-500/20 px-2 py-1 text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/35"
                    >
                      + Subdivide
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteSelectedFaces}
                      title="Hapus Face Terpilih"
                      className="rounded-lg bg-rose-500/20 p-1 text-rose-300 transition hover:bg-rose-500/35"
                    >
                      <Scissors className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* Bottom Floating Mode, Transform, View & Export Dock */}
        <div className="pointer-events-auto absolute bottom-4 left-1/2 z-10 flex max-w-[96%] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-[#141724]/95 px-2.5 py-2 shadow-2xl">
          {/* Blender-style Object / Vertex / Face Mode Switcher */}
          <div className="flex items-center gap-0.5 rounded-xl bg-white/[0.05] p-0.5">
            {(
              [
                { id: 'object', icon: Box, label: 'Object (1)' },
                { id: 'vertex', icon: Waypoints, label: 'Titik (2)' },
                { id: 'face', icon: SquareDashedMousePointer, label: 'Face / Extrude (3)' },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = editMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  title={`${m.label} — Tekan Tab untuk ganti mode`}
                  onClick={() => handleSwitchEditMode(m.id)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? m.id === 'vertex'
                        ? 'bg-sky-500 text-slate-950 shadow'
                        : m.id === 'face'
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'bg-indigo-500 text-white shadow'
                      : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{m.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {/* Object-Mode Gizmo Tools */}
          {editMode === 'object' && (
            <>
              <div className="h-5 w-px bg-white/10" />
              <div className="flex items-center gap-0.5 rounded-xl bg-white/[0.04] p-0.5">
                {(
                  [
                    { id: 'select', icon: MousePointer2, label: 'Pilih (Q)' },
                    { id: 'translate', icon: Move, label: 'Geser (W)' },
                    { id: 'rotate', icon: RotateCw, label: 'Putar (E)' },
                    { id: 'scale', icon: Maximize2, label: 'Skala (R)' },
                  ] as const
                ).map((tool) => {
                  const Icon = tool.icon;
                  const active = gizmoMode === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      title={tool.label}
                      onClick={() => setGizmoMode(tool.id)}
                      className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                        active
                          ? 'bg-indigo-500 text-white shadow'
                          : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden xl:inline">{tool.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="h-5 w-px bg-white/10" />

          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoCount === 0}
              title="Undo (Ctrl+Z)"
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoCount === 0}
              title="Redo (Ctrl+Shift+Z)"
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="h-5 w-px bg-white/10" />

          {/* View toggles */}
          <button
            type="button"
            onClick={handleToggleGlobalWireframe}
            title="Toggle Wireframe"
            className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
              globalWireframe
                ? 'bg-indigo-500/25 text-indigo-300'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            Wire
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            title="Toggle Grid"
            className={`rounded-lg p-1.5 transition ${
              showGrid
                ? 'bg-indigo-500/25 text-indigo-300'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetCamera}
            title="Reset Kamera"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <div className="h-5 w-px bg-white/10" />

          {/* Exports & Mount */}
          <button
            type="button"
            onClick={handleExportGLB}
            disabled={isExporting}
            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            .GLB
          </button>
          <button
            type="button"
            onClick={handleExportOBJ}
            className="flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-sky-500"
          >
            <Download className="h-3.5 w-3.5" />
            .OBJ
          </button>
          <button
            type="button"
            onClick={() => setShowMountDialog(true)}
            className="flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-violet-500"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Pasang ke Doll</span>
          </button>
        </div>

        {/* Mount to Character Dialog */}
        {showMountDialog && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#161926] p-5 shadow-2xl">
              <h3 className="text-sm font-semibold text-white">Pasang Mesh ke Karakter Doll</h3>
              <p className="mt-1 text-xs text-slate-400">
                Model hasil edit akan otomatis diskalakan dan dipasang ke tulang karakter utama.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Kategori Slot
                  </label>
                  <select
                    value={mountCategory}
                    onChange={(e) => setMountCategory(e.target.value as ModularSlotCategory)}
                    className="w-full rounded-lg border border-white/10 bg-[#0f111a] px-3 py-2 text-xs text-white outline-none focus:border-indigo-400"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Target Tulang (Bone)
                  </label>
                  <select
                    value={mountBone}
                    onChange={(e) => setMountBone(e.target.value as BoneAttachTarget)}
                    className="w-full rounded-lg border border-white/10 bg-[#0f111a] px-3 py-2 text-xs text-white outline-none focus:border-indigo-400"
                  >
                    {BONE_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMountDialog(false)}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmMountToCharacter}
                  className="rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  Pasang Sekarang
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Studio Mesh & AI Inspector */}
      <aside className="flex w-[356px] shrink-0 flex-col border-l border-white/[0.08] bg-[#141722]">
        {/* Sub-tab bar */}
        <div className="grid grid-cols-5 gap-1 border-b border-white/[0.08] p-2">
          {(
            [
              { id: 'ai', label: 'AI', icon: Sparkles },
              { id: 'parts', label: 'Parts', icon: Layers },
              { id: 'sculpt', label: 'Sculpt', icon: Wand2 },
              { id: 'grid', label: 'Grid', icon: Grid3X3 },
              { id: 'material', label: 'Material', icon: Palette },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = inspectorTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-medium transition ${
                  active
                    ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
          {/* ============ AI TOOL TAB ============ */}
          {inspectorTab === 'ai' && (
            <div className="space-y-4">
              {/* API Key Input (Stored in localStorage) */}
              <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#0f121b] p-3">
                <label className="block text-[11px] font-medium text-slate-300">
                  Gemini API Key (Disimpan di Local Storage)
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full rounded-lg border border-white/10 bg-[#0d0f17] px-3 py-2 text-xs font-mono text-white placeholder-slate-600 outline-none focus:border-indigo-400"
                />
                <div className="text-[10px] text-slate-500">
                  Kunci aman tersimpan di browser Anda dan dikirim terenkripsi ke backend saat request AI.
                </div>
              </div>

              {/* Prompt Input & Multi-File Attachments */}
              <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0f121b] p-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-medium text-slate-300">
                    Perintah Buat / Edit 3D
                  </label>
                  <button
                    type="button"
                    disabled={isProcessingAttach || aiBusy}
                    onClick={() => aiAttachInputRef.current?.click()}
                    className="flex items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-2 py-1 text-[10px] font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:opacity-45"
                  >
                    {isProcessingAttach ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Paperclip className="h-3 w-3" />
                    )}
                    Lampirkan File
                  </button>
                </div>

                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void handleRunAI();
                    }
                  }}
                  placeholder="Contoh: Buatkan helm mecha sesuai gambar lampiran, atau edit file .glb/.obj yang saya lampirkan..."
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#0d0f17] p-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-400"
                />

                {/* Attachment Drop/Hint + Chips */}
                {aiAttachments.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Lampiran ({aiAttachments.length}) — Image / ZIP / OBJ / GLB</span>
                      <button
                        type="button"
                        onClick={handleClearAIAttachments}
                        className="text-rose-300 hover:text-rose-200"
                      >
                        Hapus Semua
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {aiAttachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#151927] p-1.5"
                        >
                          {att.previewUrl ? (
                            <img
                              src={att.previewUrl}
                              alt={att.name}
                              className="h-8 w-8 shrink-0 rounded object-cover ring-1 ring-white/15"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-indigo-500/20 text-indigo-300">
                              {att.kind === 'zip' ? (
                                <Archive className="h-4 w-4" />
                              ) : att.kind === 'image' ? (
                                <ImageIcon className="h-4 w-4" />
                              ) : (
                                <FileBox className="h-4 w-4" />
                              )}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 leading-tight">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[11px] font-medium text-white">
                                {att.name}
                              </span>
                              <span className="shrink-0 rounded bg-white/10 px-1 py-0.5 text-[9px] font-semibold uppercase text-slate-300">
                                {att.kind}
                              </span>
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {att.summary}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveAIAttachment(att.id)}
                            title="Hapus lampiran"
                            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isProcessingAttach || aiBusy}
                    onClick={() => aiAttachInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-2.5 py-2 text-[11px] text-slate-400 transition hover:border-indigo-400/50 hover:bg-indigo-500/10 hover:text-indigo-200"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    Lampirkan Gambar, .ZIP, .OBJ, atau .GLB (opsional)
                  </button>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-400">
                    <input
                      type="checkbox"
                      checked={includeVisualContext}
                      onChange={(e) => setIncludeVisualContext(e.target.checked)}
                      className="rounded border-white/20 bg-[#0d0f17] accent-indigo-500"
                    />
                    Sertakan gambar 3D
                  </label>

                  <button
                    type="button"
                    onClick={() => void handleRunAI()}
                    disabled={aiBusy || (!aiPrompt.trim() && aiAttachments.length === 0)}
                    className="flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-45"
                  >
                    {aiBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Memproses...
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        Jalankan AI
                      </>
                    )}
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-200">
                  {aiError}
                </div>
              )}

              {/* Quick AI Prompt Chips */}
              <div>
                <div className="mb-2 text-[11px] font-medium text-slate-400">
                  Aksi Cepat AI (1 Klik)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {AI_QUICK_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={aiBusy}
                      onClick={() => void handleRunAI(item.prompt)}
                      className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 text-left text-[11px] font-medium text-slate-200 transition hover:border-indigo-400/50 hover:bg-indigo-500/15 disabled:opacity-40"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* AI Execution History */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-400">
                    Riwayat Edit AI ({aiHistory.length})
                  </span>
                  {undoCount > 0 && (
                    <button
                      type="button"
                      onClick={handleUndo}
                      className="flex items-center gap-1 text-[11px] text-indigo-300 hover:text-indigo-200"
                    >
                      <Undo2 className="h-3 w-3" />
                      Undo Terakhir
                    </button>
                  )}
                </div>

                {aiHistory.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[11px] text-slate-500">
                    Belum ada perintah AI yang dijalankan. Tulis prompt dan/atau lampirkan file
                    gambar, .zip, .obj, atau .glb di atas.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {aiHistory.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-white/[0.07] bg-[#0f121b] p-2.5"
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-500">
                          <span className="flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            {item.opsCount} operasi
                          </span>
                          <span>{item.timestamp}</span>
                        </div>
                        <div className="mt-1 text-[11px] font-medium text-slate-200">
                          “{item.prompt}”
                        </div>
                        {item.attachmentNames && item.attachmentNames.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.attachmentNames.map((n, i) => (
                              <span
                                key={`${item.id}_att_${i}`}
                                className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] text-indigo-300"
                              >
                                {n}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="mt-1 text-[11px] text-slate-400">{item.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============ PARTS & TRANSFORM TAB ============ */}
          {inspectorTab === 'parts' && (
            <div className="space-y-4">
              {/* Add Primitive */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-300">
                  <span>Tambah Geometri Primitive</span>
                  <Plus className="h-3.5 w-3.5 text-indigo-400" />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'sphere', label: 'Sphere' },
                      { id: 'box', label: 'Box' },
                      { id: 'cylinder', label: 'Cylinder' },
                      { id: 'cone', label: 'Cone' },
                      { id: 'torus', label: 'Torus' },
                      { id: 'capsule', label: 'Capsule' },
                    ] as const
                  ).map((sh) => (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => handleAddPrimitive(sh.id)}
                      className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] text-slate-200 transition hover:border-indigo-400/50 hover:bg-indigo-500/15"
                    >
                      + {sh.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scene Mesh List */}
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-300">
                  Daftar Mesh ({parts.length})
                </div>
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-white/[0.07] bg-[#0e111a] p-1.5">
                  {parts.map((part) => {
                    const isSel = part.id === selectedPart?.id;
                    return (
                      <div
                        key={part.id}
                        onClick={() => handleSelectPart(part.id)}
                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition ${
                          isSel
                            ? 'bg-indigo-500/25 text-white ring-1 ring-indigo-500/40'
                            : 'text-slate-300 hover:bg-white/[0.05]'
                        }`}
                      >
                        <input
                          type="text"
                          value={part.name}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleRenamePart(part.id, e.target.value)}
                          className="min-w-0 flex-1 bg-transparent text-xs font-medium text-inherit outline-none"
                        />
                        <span className="text-[10px] text-slate-500">
                          {part.triangleCount}t
                        </span>
                        <button
                          type="button"
                          title="Tampilkan / Sembunyikan"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePartVisibility(part.id);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          {part.visible ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <EyeOff className="h-3 w-3 text-slate-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Duplikasi"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicatePart(part.id);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Hapus"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePart(part.id);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Numeric Transform Editor */}
              {selectedPart && (
                <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#0f121b] p-3">
                  <div className="text-[11px] font-semibold text-indigo-300">
                    Transform: {selectedPart.name}
                  </div>

                  {(
                    [
                      { key: 'position', label: 'Position (m)', step: 0.02 },
                      { key: 'rotationDeg', label: 'Rotation (°)', step: 5 },
                      { key: 'scale', label: 'Scale', step: 0.05 },
                    ] as const
                  ).map((row) => (
                    <div key={row.key}>
                      <div className="mb-1 text-[10px] font-medium text-slate-400">
                        {row.label}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                          <label
                            key={axis}
                            className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#161a26] px-2 py-1"
                          >
                            <span
                              className={`text-[10px] font-bold ${
                                idx === 0
                                  ? 'text-rose-400'
                                  : idx === 1
                                    ? 'text-emerald-400'
                                    : 'text-sky-400'
                              }`}
                            >
                              {axis}
                            </span>
                            <input
                              type="number"
                              step={row.step}
                              value={selectedPart[row.key][idx as 0 | 1 | 2]}
                              onFocus={() => pushUndoSnapshot()}
                              onChange={(e) =>
                                updateSelectedTransform(
                                  row.key,
                                  idx as 0 | 1 | 2,
                                  parseFloat(e.target.value),
                                )
                              }
                              className="w-full min-w-0 bg-transparent text-[11px] text-white outline-none"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Alignment & Mirror Utilities */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-300">
                  Utilitas Pivot & Mirror
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleModelUtility('center')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Center Pivot
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModelUtility('ground')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Ground Y=0
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModelUtility('normalize')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Auto Scale
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModelUtility('mirror_x')}
                    className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    <FlipHorizontal2 className="h-3 w-3" /> Mirror X
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModelUtility('mirror_y')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Mirror Y
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModelUtility('mirror_z')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Mirror Z
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============ WIREFRAME EDIT MODE, VERTEX DRAG & FACE EXTRUDE TAB ============ */}
          {inspectorTab === 'grid' && (
            <div className="space-y-4">
              {/* Mode Switcher */}
              <div className="space-y-2 rounded-xl border border-sky-500/25 bg-sky-500/[0.08] p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
                    <Waypoints className="h-3.5 w-3.5 text-sky-400" />
                    Edit Wireframe & Extrude (Blender Mode)
                  </div>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-300">
                    Tab
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchEditMode('object')}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                      editMode === 'object'
                        ? 'bg-indigo-500 text-white'
                        : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Object
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchEditMode('vertex')}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                      editMode === 'vertex'
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Titik Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchEditMode('face')}
                    className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                      editMode === 'face'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Face Extrude
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  {editMode === 'vertex'
                    ? 'Klik titik biru mana saja pada garis wireframe objek di 3D, lalu seret panah X/Y/Z langsung dengan mouse.'
                    : editMode === 'face'
                      ? 'Klik bidang (face) pada objek di 3D (Shift+Klik untuk banyak bidang), lalu Extrude keluar/masuk atau Inset.'
                      : 'Pilih "Titik Grid" untuk menggeser titik wireframe dengan mouse, atau "Face Extrude" untuk menarik/mendorong bidang.'}
                </p>
              </div>

              {/* Vertex Drag & Subdivide Controls */}
              <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#0f121b] p-3">
                <div className="text-[11px] font-semibold text-sky-300">
                  Kontrol Titik Wireframe (Vertex)
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">Proportional Soft Radius</span>
                    <span className="font-mono text-sky-300">
                      {proportionalRadius === 0 ? '1 Titik Tajam' : `${proportionalRadius.toFixed(2)}m`}
                    </span>
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Proportional Soft Radius"
                    variant="dark"
                    accentClass="bg-sky-400"
                    min={0}
                    max={0.45}
                    step={0.02}
                    value={proportionalRadius}
                    onChange={setProportionalRadius}
                  />
                  <div className="mt-1 text-[10px] text-slate-500">
                    Geser ke 0 untuk menarik 1 titik saja, atau naikkan untuk menarik area sekitar secara halus.
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSubdivideActiveMesh(false)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Titik & Garis Grid (Subdivide)
                </button>
              </div>

              {/* True Topological Face Extrude & Inset Controls */}
              <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#0f121b] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-amber-300">
                    Extrude & Inset Bidang (Face)
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {selectedFaces.length} tris aktif
                  </span>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">Jarak Extrude</span>
                    <span className="font-mono text-amber-300">
                      {extrudeDepth >= 0 ? `+${extrudeDepth.toFixed(2)}m` : `${extrudeDepth.toFixed(2)}m`}
                    </span>
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Jarak Extrude"
                    variant="dark"
                    accentClass="bg-amber-400"
                    min={-0.25}
                    max={0.35}
                    step={0.01}
                    value={extrudeDepth}
                    onChange={setExtrudeDepth}
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (editMode !== 'face') {
                        handleSwitchEditMode('face');
                        onNotify('Mode Face aktif. Klik bidang pada objek lalu klik Extrude.');
                        return;
                      }
                      handleExtrudeSelectedFaces(Math.abs(extrudeDepth) || 0.08);
                    }}
                    className="rounded-lg bg-amber-500 px-2.5 py-2 text-[11px] font-semibold text-slate-950 transition hover:bg-amber-400"
                  >
                    Extrude Keluar (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editMode !== 'face') {
                        handleSwitchEditMode('face');
                        onNotify('Mode Face aktif. Klik bidang pada objek lalu klik Dorong Masuk.');
                        return;
                      }
                      handleExtrudeSelectedFaces(-(Math.abs(extrudeDepth) || 0.08));
                    }}
                    className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-2 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
                  >
                    Dorong Masuk (-)
                  </button>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">Inset Face (Bingkai Dalam)</span>
                    <span className="font-mono text-indigo-300">
                      {Math.round(insetAmount * 100)}%
                    </span>
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Inset Face"
                    variant="dark"
                    accentClass="bg-indigo-500"
                    min={0.08}
                    max={0.65}
                    step={0.02}
                    value={insetAmount}
                    onChange={setInsetAmount}
                  />
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={handleInsetSelectedFaces}
                    disabled={selectedFaces.length === 0}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
                  >
                    Inset (I)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSubdivideActiveMesh(true)}
                    disabled={selectedFaces.length === 0}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/15 disabled:opacity-40"
                  >
                    Subdivide
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelectedFaces}
                    disabled={selectedFaces.length === 0}
                    className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2 py-1.5 text-[11px] font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                  >
                    Hapus Face
                  </button>
                </div>
              </div>

              {/* Insert Block / Modular Primitives */}
              <div className="space-y-2">
                <div className="text-[11px] font-medium text-slate-300">
                  Insert Blok & Geometri Baru
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddPrimitive('box')}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    + Blok Kotak
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPrimitive('cylinder')}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    + Silinder
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPrimitive('sphere')}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    + Bola
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPrimitive('torus')}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    + Cincin Torus
                  </button>
                </div>
              </div>
            </div>
          )}
          {inspectorTab === 'sculpt' && (
            <div className="space-y-4">
              {/* Target Scope */}
              <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0f121b] p-2.5">
                <span className="text-[11px] text-slate-300">Target Modifikasi</span>
                <div className="flex rounded-lg bg-white/[0.05] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setApplyToAll(false)}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      !applyToAll ? 'bg-indigo-500 text-white' : 'text-slate-400'
                    }`}
                  >
                    Terpilih
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyToAll(true)}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      applyToAll ? 'bg-indigo-500 text-white' : 'text-slate-400'
                    }`}
                  >
                    Semua
                  </button>
                </div>
              </div>

              {/* Strength & Iterations Sliders */}
              <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#0f121b] p-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">Intensitas Modifier</span>
                    <span className="font-mono text-indigo-300">{sculptStrength.toFixed(2)}</span>
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Intensitas Modifier"
                    variant="dark"
                    accentClass="bg-indigo-500"
                    min={0.04}
                    max={0.85}
                    step={0.02}
                    value={sculptStrength}
                    onChange={setSculptStrength}
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">Iterasi Smooth</span>
                    <span className="font-mono text-indigo-300">{smoothIterations}x</span>
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Iterasi Smooth"
                    variant="dark"
                    accentClass="bg-indigo-500"
                    min={1}
                    max={5}
                    step={1}
                    value={smoothIterations}
                    onChange={(v) => setSmoothIterations(Math.round(v))}
                  />
                </div>
              </div>

              {/* Vertex Deformers */}
              <div>
                <div className="mb-2 text-[11px] font-medium text-slate-300">
                  Deformasi & Sculpting Vertex
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRunModifier('extrude_face', sculptStrength)}
                    className="rounded-xl border border-indigo-500/40 bg-indigo-500/20 px-3 py-2 text-left text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30 col-span-2"
                  >
                    + Extrude Face (Tarik Wajah/Fitur Keluar)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('smooth')}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Haluskan (Smooth)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('inflate', sculptStrength * 0.14)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Tebalkan (Inflate)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('inflate', -sculptStrength * 0.12)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Tipiskan (Slim)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('taper_y', sculptStrength)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Runcingkan (Taper)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('twist_y', sculptStrength * 2.2)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Puntir (Twist Y)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('bend_x', sculptStrength * 1.4)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Lengkung (Bend X)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('flatten_y', sculptStrength * 0.6)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Pipihkan (Flatten)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('noise_sculpt', sculptStrength * 0.14)}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    Organic Noise
                  </button>
                </div>
              </div>

              {/* Normals & Shading */}
              <div>
                <div className="mb-2 text-[11px] font-medium text-slate-300">
                  Shading & Normals
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRunModifier('recompute_smooth_normals')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-2 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Smooth Normals
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('recompute_flat_normals')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-2 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Flat Low-Poly
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunModifier('flip_normals')}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-2 text-[11px] text-slate-200 hover:bg-white/10"
                  >
                    Flip Normals
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============ MATERIAL & EFFECTS TAB ============ */}
          {inspectorTab === 'material' && activeMat && (
            <div className="space-y-4">
              {/* Target Scope */}
              <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0f121b] p-2.5">
                <span className="text-[11px] text-slate-300">Target Material</span>
                <div className="flex rounded-lg bg-white/[0.05] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setApplyToAll(false)}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      !applyToAll ? 'bg-indigo-500 text-white' : 'text-slate-400'
                    }`}
                  >
                    Terpilih
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyToAll(true)}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      applyToAll ? 'bg-indigo-500 text-white' : 'text-slate-400'
                    }`}
                  >
                    Semua
                  </button>
                </div>
              </div>

              {/* Finish Presets */}
              <div className="grid grid-cols-3 gap-1.5">
                {MATERIAL_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleMaterialPatch(preset.patch, true)}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:border-indigo-400/50 hover:bg-indigo-500/15"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Colors & Gradient */}
              <div className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#0f121b] p-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#161a26] px-2.5 py-1.5 text-[11px] text-slate-300">
                    <span>Warna Utama</span>
                    <input
                      type="color"
                      value={activeMat.color}
                      onChange={(e) => handleMaterialPatch({ color: e.target.value })}
                      className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#161a26] px-2.5 py-1.5 text-[11px] text-slate-300">
                    <span>Gradasi</span>
                    <input
                      type="color"
                      value={activeMat.gradientColor}
                      onChange={(e) => handleMaterialPatch({ gradientColor: e.target.value })}
                      className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">Kekuatan Gradasi</span>
                    <span className="font-mono text-indigo-300">
                      {Math.round(activeMat.gradientStrength * 100)}%
                    </span>
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Kekuatan Gradasi"
                    variant="dark"
                    accentClass="bg-indigo-500"
                    min={0}
                    max={1}
                    step={0.02}
                    value={activeMat.gradientStrength}
                    onChange={(v) => handleMaterialPatch({ gradientStrength: v })}
                  />
                </div>
              </div>

              {/* Procedural Normal Map */}
              <div className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#0f121b] p-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-300">
                    Tekstur Normal Map
                  </label>
                  <select
                    value={activeMat.normalPattern}
                    onChange={(e) =>
                      handleMaterialPatch(
                        { normalPattern: e.target.value as GLBNormalPatternId },
                        true,
                      )
                    }
                    className="w-full rounded-lg border border-white/10 bg-[#161a26] px-2.5 py-1.5 text-xs text-white outline-none"
                  >
                    {NORMAL_PATTERNS.map((np) => (
                      <option key={np.id} value={np.id}>
                        {np.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-slate-300">Kedalaman Normal</span>
                    <span className="font-mono text-indigo-300">
                      {activeMat.normalStrength.toFixed(2)}
                    </span>
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Kedalaman Normal"
                    variant="dark"
                    accentClass="bg-indigo-500"
                    min={0}
                    max={2.2}
                    step={0.05}
                    value={activeMat.normalStrength}
                    onChange={(v) => handleMaterialPatch({ normalStrength: v })}
                  />
                </div>
              </div>

              {/* PBR Surface Sliders */}
              <div className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#0f121b] p-3">
                {(
                  [
                    { key: 'roughness', label: 'Roughness (Doff)', min: 0.04, max: 1, step: 0.02 },
                    { key: 'metalness', label: 'Metallic', min: 0, max: 1, step: 0.02 },
                    { key: 'clearcoat', label: 'Glossy / Clearcoat', min: 0, max: 1, step: 0.02 },
                    { key: 'opacity', label: 'Opacity', min: 0.1, max: 1, step: 0.02 },
                  ] as const
                ).map((s) => (
                  <div key={s.key}>
                    <div className="mb-0.5 flex justify-between text-[11px]">
                      <span className="text-slate-300">{s.label}</span>
                      <span className="font-mono text-indigo-300">
                        {Math.round(activeMat[s.key] * 100)}%
                      </span>
                    </div>
                    <TouchSafeSlider
                      ariaLabel={s.label}
                      variant="dark"
                      accentClass="bg-indigo-500"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={activeMat[s.key]}
                      onChange={(v) => handleMaterialPatch({ [s.key]: v })}
                    />
                  </div>
                ))}

                {/* Emissive Glow */}
                <div className="border-t border-white/[0.06] pt-2">
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">Emissive Glow</span>
                    <input
                      type="color"
                      value={activeMat.emissiveColor}
                      onChange={(e) => handleMaterialPatch({ emissiveColor: e.target.value })}
                      className="h-4 w-6 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </div>
                  <TouchSafeSlider
                    ariaLabel="Emissive Glow"
                    variant="dark"
                    accentClass="bg-indigo-500"
                    min={0}
                    max={2.4}
                    step={0.05}
                    value={activeMat.emissiveIntensity}
                    onChange={(v) => handleMaterialPatch({ emissiveIntensity: v })}
                  />
                </div>

                {/* Wireframe & DoubleSide toggles */}
                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-300">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={activeMat.wireframe}
                      onChange={(e) => handleMaterialPatch({ wireframe: e.target.checked }, true)}
                      className="accent-indigo-500"
                    />
                    Wireframe
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={activeMat.doubleSide}
                      onChange={(e) => handleMaterialPatch({ doubleSide: e.target.checked }, true)}
                      className="accent-indigo-500"
                    />
                    Double-Sided
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
