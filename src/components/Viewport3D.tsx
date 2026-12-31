import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AnimationId,
  ArticulatedJointId,
  CameraViewId,
  CharacterConfig,
  CustomGLBAttachment,
  JointPoseOverrides,
  JointRotationTuple,
  JointViewMode,
  ProjectionMode,
} from '../types/character';
import { createCharacterMaterials, CharacterMaterialSet } from '../engine/materials';
import { applyBodyProportions, createHumanoidRig, HumanoidRig } from '../engine/skeleton';
import { buildHeadMesh, populateModularBody } from '../engine/bodyBuilder';
import {
  buildFaceEyebrows,
  buildFaceEyes,
  buildFaceMouth,
  buildFaceNose,
} from '../engine/faceBuilder';
import {
  buildHairAccessory,
  buildHairBack,
  buildHairFront,
  buildHairSide,
  buildHairTop,
} from '../engine/hairBuilder';
import {
  buildBottomClothing,
  buildShoes,
  buildTopClothing,
  updateWindSkirts,
} from '../engine/clothingBuilder';
import {
  getArticulatedBone,
  getBaseJointRotation,
  updateRigAnimation,
} from '../engine/animator';
import {
  downloadDataUrlPNG,
  exportCharacterGLB,
  exportModularGLBPack,
} from '../engine/exporters';
import { disposeGroupGeometries } from '../engine/geometryUtils';
import {
  applyCustomGLBMaterial,
  disposeCustomGLBMaterials,
  prepareImportedGLBForMaterials,
} from '../engine/glbMaterials';
import {
  ARTICULATED_JOINTS,
  createJointStickmanRig,
  JointStickmanRig,
} from '../engine/jointStickman';

export interface Viewport3DHandle {
  setCameraView: (view: CameraViewId) => void;
  exportGLB: () => Promise<void>;
  exportModularGLB: () => Promise<void>;
  exportPNG: (transparentBg?: boolean) => void;
  captureThumbnail: () => string;
  mountImportedGLB: (attachment: CustomGLBAttachment, sceneGroup: THREE.Group) => void;
  removeImportedGLB: (id: string) => void;
}

interface Viewport3DProps {
  config: CharacterConfig;
  animationId: AnimationId;
  isPlaying: boolean;
  animSpeed: number;
  projection: ProjectionMode;
  showSkeleton: boolean;
  showJointView: boolean;
  jointViewMode: JointViewMode;
  selectedJoint: ArticulatedJointId | null;
  onSelectJoint: (joint: ArticulatedJointId | null) => void;
  jointOverrides: JointPoseOverrides;
  onUpdateJointOverride: (joint: ArticulatedJointId, rot: JointRotationTuple) => void;
  hipsOffsetY: number;
  enableJointGizmo: boolean;
  showGrid: boolean;
  turntableSpin: boolean;
  headHairOnly?: boolean;
  customAttachments: CustomGLBAttachment[];
}

const HEAD_HAIR_VISIBLE_SLOTS = new Set<string>([
  'head',
  'hairTop',
  'hairFront',
  'hairSideLeft',
  'hairSideRight',
  'hairBack',
  'hairAccessory',
]);

const CAMERA_PRESETS: Record<
  CameraViewId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  front: { pos: [0, 0.96, 2.55], target: [0, 0.88, 0] },
  side: { pos: [-2.55, 0.94, 0.0], target: [0, 0.86, 0] },
  back: { pos: [0, 0.96, -2.55], target: [0, 0.88, 0] },
  three_quarter: { pos: [1.55, 1.05, 2.1], target: [0, 0.88, 0] },
  face: { pos: [0, 1.44, 0.78], target: [0, 1.41, 0.02] },
};

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grd = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grd.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grd.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grd = ctx.createRadialGradient(256, 200, 36, 256, 256, 360);
  grd.addColorStop(0, '#252836');
  grd.addColorStop(0.56, '#171923');
  grd.addColorStop(1, '#0e1017');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(function Viewport3D(
  {
    config,
    animationId,
    isPlaying,
    animSpeed,
    projection,
    showSkeleton,
    showJointView,
    jointViewMode,
    selectedJoint,
    onSelectJoint,
    jointOverrides,
    onUpdateJointOverride,
    hipsOffsetY,
    enableJointGizmo,
    showGrid,
    turntableSpin,
    headHairOnly = false,
    customAttachments,
  },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mutable scene references so React state updates never recreate WebGLRenderer
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const perspCamRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoCamRef = useRef<THREE.OrthographicCamera | null>(null);
  const activeCamRef = useRef<THREE.Camera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const transformControlsRef = useRef<TransformControls | null>(null);
  const draggingJointRef = useRef<ArticulatedJointId | null>(null);
  const gizmoDragEndTsRef = useRef<number>(0);
  const rigRef = useRef<HumanoidRig | null>(null);
  const matsRef = useRef<CharacterMaterialSet | null>(null);
  const skelHelperRef = useRef<THREE.SkeletonHelper | null>(null);
  const stickmanRef = useRef<JointStickmanRig | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const floorShadowRef = useRef<THREE.Mesh | null>(null);
  const contactPlaneRef = useRef<THREE.Mesh | null>(null);
  const backdropTexRef = useRef<THREE.Texture | null>(null);
  const customModelsMapRef = useRef<Map<string, THREE.Group>>(new Map());
  const hoveredJointRef = useRef<ArticulatedJointId | null>(null);
  const onSelectJointRef = useRef(onSelectJoint);
  onSelectJointRef.current = onSelectJoint;
  const onUpdateJointOverrideRef = useRef(onUpdateJointOverride);
  onUpdateJointOverrideRef.current = onUpdateJointOverride;
  const savedMatGhostRef = useRef<
    Map<THREE.Material, { transparent: boolean; opacity: number; depthWrite: boolean }>
  >(new Map());

  // Live animation & transition refs
  const animStateRef = useRef({
    animationId,
    isPlaying,
    animSpeed,
    turntableSpin,
    showJointView,
    jointViewMode,
    selectedJoint,
    jointOverrides,
    hipsOffsetY,
    enableJointGizmo,
    showGrid,
    headHairOnly,
    elapsed: 0,
  });
  animStateRef.current.animationId = animationId;
  animStateRef.current.isPlaying = isPlaying;
  animStateRef.current.animSpeed = animSpeed;
  animStateRef.current.turntableSpin = turntableSpin;
  animStateRef.current.showJointView = showJointView;
  animStateRef.current.jointViewMode = jointViewMode;
  animStateRef.current.selectedJoint = selectedJoint;
  animStateRef.current.jointOverrides = jointOverrides;
  animStateRef.current.hipsOffsetY = hipsOffsetY;
  animStateRef.current.enableJointGizmo = enableJointGizmo;
  animStateRef.current.showGrid = showGrid;
  animStateRef.current.headHairOnly = headHairOnly;

  const camTransitionRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(0, 0.96, 2.55),
    targetLook: new THREE.Vector3(0, 0.88, 0),
  });

  // Diff cache so swapping one module never unnecessarily rebuilds unrelated meshes
  const prevConfigRef = useRef<CharacterConfig | null>(null);
  const configRef = useRef<CharacterConfig>(config);
  configRef.current = config;

  // Initialize Three.js WebGLRenderer, studio lighting, and HumanoidRig ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.80;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context lost. Attempting restore...');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Scene & Studio Environment
    const scene = new THREE.Scene();
    const backdropTex = createStudioBackdropTexture();
    backdropTexRef.current = backdropTex;
    scene.background = backdropTex;
    scene.fog = new THREE.Fog('#141620', 7.5, 19);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;
    roomEnv.dispose();
    pmrem.dispose();

    // Cameras (Perspective & Orthographic)
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;

    const perspCam = new THREE.PerspectiveCamera(34, aspect, 0.05, 50);
    perspCam.position.set(0, 0.96, 2.55);
    perspCamRef.current = perspCam;

    const frustum = 2.05;
    const orthoCam = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.05,
      50,
    );
    orthoCam.position.set(0, 0.96, 2.55);
    orthoCamRef.current = orthoCam;
    activeCamRef.current = perspCam;

    // OrbitControls
    const controls = new OrbitControls(perspCam, renderer.domElement);
    controls.target.set(0, 0.88, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.55;
    controls.maxDistance = 6.5;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI - 0.04;
    controls.screenSpacePanning = true;
    controls.update();
    controls.addEventListener('start', () => {
      camTransitionRef.current.active = false;
    });
    controlsRef.current = controls;

    // Balanced Studio Porcelain Lighting Rig (soft contrast, zero blown-out white glare)
    const hemiLight = new THREE.HemisphereLight('#d6dceb', '#ad8f88', 0.56);
    hemiLight.position.set(0, 5, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#f9efe6', 0.94);
    keyLight.position.set(2.4, 3.1, 2.3);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 2.2;
    keyLight.shadow.camera.bottom = -0.4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Warm soft fill light so shadows stay gentle and contrast is reduced
    const fillLight = new THREE.DirectionalLight('#ecd0c8', 0.34);
    fillLight.position.set(-2.5, 1.5, 1.5);
    scene.add(fillLight);

    // Controlled rim light separating hair from dark studio backdrop without white glare
    const rimLight = new THREE.DirectionalLight('#d0cae8', 0.52);
    rimLight.position.set(-0.6, 2.3, -2.8);
    scene.add(rimLight);

    // Soft secondary edge backlight
    const edgeRim = new THREE.DirectionalLight('#c5cfe6', 0.22);
    edgeRim.position.set(1.8, 1.9, -2.2);
    scene.add(edgeRim);

    // Subtle dark studio floor shadow receiver + contact shadow plane + toggleable studio grid
    const floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.ShadowMaterial({ opacity: 0.34 }),
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.receiveShadow = true;
    scene.add(floorShadow);
    floorShadowRef.current = floorShadow;

    const contactTex = createContactShadowTexture();
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.96),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.002;
    scene.add(contactPlane);
    contactPlaneRef.current = contactPlane;

    const grid = new THREE.GridHelper(6, 24, '#3a4158', '#242838');
    grid.position.y = 0.001;
    grid.visible = showGrid;
    scene.add(grid);
    gridHelperRef.current = grid;

    // Build initial Character Rig & Modules
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createCharacterMaterials(configRef.current, maxAniso);
    matsRef.current = mats;

    const rig = createHumanoidRig();
    rigRef.current = rig;
    scene.add(rig.root);

    const initBodyType = configRef.current.bodyType ?? 'female';
    populateModularBody(rig, mats, initBodyType, configRef.current.face);
    buildFaceEyes(rig, configRef.current.face, mats, initBodyType);
    buildFaceEyebrows(rig, configRef.current.face, mats, initBodyType);
    buildFaceNose(rig, configRef.current.face, mats, initBodyType);
    buildFaceMouth(rig, configRef.current.face, mats, initBodyType);
    buildHairTop(rig, configRef.current.hair, mats);
    buildHairFront(rig, configRef.current.hair, mats);
    buildHairSide(rig, 'left', configRef.current.hair, mats);
    buildHairSide(rig, 'right', configRef.current.hair, mats);
    buildHairBack(rig, configRef.current.hair, mats);
    buildHairAccessory(rig, configRef.current.hair, mats);
    buildTopClothing(rig, configRef.current.clothing, mats, initBodyType, configRef.current.proportions);
    buildBottomClothing(rig, configRef.current.clothing, mats, initBodyType);
    buildShoes(rig, configRef.current.clothing, mats, initBodyType);
    applyBodyProportions(rig, configRef.current.proportions, initBodyType);

    prevConfigRef.current = configRef.current;

    const skelHelper = new THREE.SkeletonHelper(rig.hips);
    skelHelper.visible = showSkeleton;
    scene.add(skelHelper);
    skelHelperRef.current = skelHelper;

    // Dummy 13 Stickman View Joint overlay with clickable X-ray dots
    const stickman = createJointStickmanRig(rig);
    stickman.setVisible(showJointView);
    scene.add(stickman.group);
    stickmanRef.current = stickman;

    // Interactive 3D TransformControls rotation gizmo for direct bone posing
    const tc = new TransformControls(perspCam, renderer.domElement);
    tc.setMode('rotate');
    tc.setSpace('local');
    tc.setSize(0.42);
    const tcHelper = tc.getHelper();
    tcHelper.visible = false;
    scene.add(tcHelper);
    transformControlsRef.current = tc;

    const handleGizmoDragging = (event: { value: unknown }) => {
      const isDragging = Boolean(event.value);
      controls.enabled = !isDragging;
      if (isDragging) {
        draggingJointRef.current = animStateRef.current.selectedJoint;
        camTransitionRef.current.active = false;
      } else {
        draggingJointRef.current = null;
        gizmoDragEndTsRef.current = performance.now();
      }
    };

    const handleGizmoObjectChange = () => {
      const jId = draggingJointRef.current;
      const currentRig = rigRef.current;
      if (!jId || !currentRig) return;
      const bone = getArticulatedBone(currentRig, jId);
      const anim = animStateRef.current;
      const base = getBaseJointRotation(currentRig, anim.animationId, anim.elapsed, jId);
      const meta = ARTICULATED_JOINTS.find((j) => j.id === jId);
      const maxX = meta ? THREE.MathUtils.degToRad(meta.maxDeg[0]) : Math.PI;
      const maxY = meta ? THREE.MathUtils.degToRad(meta.maxDeg[1]) : Math.PI;
      const maxZ = meta ? THREE.MathUtils.degToRad(meta.maxDeg[2]) : Math.PI;

      const delta: JointRotationTuple = [
        THREE.MathUtils.clamp(bone.rotation.x - base[0], -maxX, maxX),
        THREE.MathUtils.clamp(bone.rotation.y - base[1], -maxY, maxY),
        THREE.MathUtils.clamp(bone.rotation.z - base[2], -maxZ, maxZ),
      ];
      onUpdateJointOverrideRef.current(jId, delta);
    };

    tc.addEventListener('dragging-changed', handleGizmoDragging);
    tc.addEventListener('objectChange', handleGizmoObjectChange);

    // Interactive joint dot picking (only active when View Joint is enabled)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastHoverCheck = 0;

    const updatePointerNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownX = ev.clientX;
      pointerDownY = ev.clientY;
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (!animStateRef.current.showJointView || !stickmanRef.current || !activeCamRef.current) {
        if (hoveredJointRef.current !== null) {
          hoveredJointRef.current = null;
          renderer.domElement.style.cursor = '';
        }
        return;
      }
      const nowMs = performance.now();
      if (nowMs - lastHoverCheck < 45) return;
      lastHoverCheck = nowMs;
      updatePointerNdc(ev);
      raycaster.setFromCamera(pointerNdc, activeCamRef.current);
      const hits = raycaster.intersectObjects(stickmanRef.current.clickableDots, false);
      const nextHover = (hits[0]?.object.userData.jointId as ArticulatedJointId | undefined) ?? null;
      hoveredJointRef.current = nextHover;
      renderer.domElement.style.cursor = nextHover ? 'pointer' : '';
    };

    const handlePointerUp = (ev: PointerEvent) => {
      if (!animStateRef.current.showJointView || !stickmanRef.current || !activeCamRef.current) return;
      if (draggingJointRef.current !== null || performance.now() - gizmoDragEndTsRef.current < 160) return;
      if (Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY) > 6) return;
      updatePointerNdc(ev);
      raycaster.setFromCamera(pointerNdc, activeCamRef.current);
      const hits = raycaster.intersectObjects(stickmanRef.current.clickableDots, false);
      if (hits.length > 0) {
        const jId = hits[0].object.userData.jointId as ArticulatedJointId | undefined;
        if (jId) onSelectJointRef.current(jId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    if (!isSoftwareGl) {
      renderer.compile(scene, perspCam);
    }

    // ResizeObserver for seamless split-pane / collapsible panel resizing
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const asp = w / h;
      perspCam.aspect = asp;
      perspCam.updateProjectionMatrix();

      orthoCam.left = (-frustum * asp) / 2;
      orthoCam.right = (frustum * asp) / 2;
      orthoCam.top = frustum / 2;
      orthoCam.bottom = -frustum / 2;
      orthoCam.updateProjectionMatrix();

      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Paced Animation Loop (using afterDraw fenceSync on software WebGL!)
    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const anim = animStateRef.current;
      if (anim.isPlaying) {
        anim.elapsed += rawDt * anim.animSpeed;
      }

      if (rigRef.current) {
        updateRigAnimation(
          rigRef.current,
          anim.animationId,
          anim.elapsed,
          rawDt,
          10,
          anim.jointOverrides,
          anim.hipsOffsetY,
          draggingJointRef.current,
        );

        // Realistic periodic eye blink: smoothly squints each eye vertically around its own center until completely closed
        const curEyeStyle = configRef.current.face.eyeStyle;
        const canBlink = anim.isPlaying && curEyeStyle !== 'closed' && curEyeStyle !== 'happy';
        let blinkScaleY = 1.0;
        if (canBlink) {
          const cycle = anim.elapsed % 3.8;
          const blinkStart = 3.58;
          if (cycle > blinkStart) {
            const bt = cycle - blinkStart; // 0 .. 0.22s total blink duration
            if (bt < 0.09) {
              // Smooth close (squint down to shut)
              const u = bt / 0.09;
              const ease = u * u * (3 - 2 * u);
              blinkScaleY = THREE.MathUtils.lerp(1.0, 0.04, ease);
            } else if (bt < 0.125) {
              // Brief shut hold
              blinkScaleY = 0.04;
            } else {
              // Smooth reopen
              const u = Math.min(1, (bt - 0.125) / 0.095);
              const ease = u * u * (3 - 2 * u);
              blinkScaleY = THREE.MathUtils.lerp(0.04, 1.0, ease);
            }
          }
        }
        rigRef.current.slots.faceEyes.children.forEach((eyeObj) => {
          // On 'wink' or 'half_wink_smug', the left eye is already drawn shut so only blink the open right eye
          if ((curEyeStyle === 'wink' || curEyeStyle === 'half_wink_smug') && eyeObj.name === 'LeftDrawnEye') {
            eyeObj.scale.y = 1.0;
          } else {
            eyeObj.scale.y = blinkScaleY;
          }
        });

        if (anim.isPlaying) {
          updateWindSkirts(rigRef.current, anim.elapsed);
        }

        // Optional turnaround turntable spin
        if (anim.turntableSpin) {
          rigRef.current.root.rotation.y += rawDt * 0.65;
        } else {
          rigRef.current.root.rotation.y = THREE.MathUtils.damp(
            rigRef.current.root.rotation.y,
            0,
            7,
            rawDt,
          );
        }
      }

      // Smooth damped camera preset transitions
      const cam = activeCamRef.current;
      if (cam && controlsRef.current && camTransitionRef.current.active) {
        const tr = camTransitionRef.current;
        cam.position.x = THREE.MathUtils.damp(cam.position.x, tr.targetPos.x, 7.5, rawDt);
        cam.position.y = THREE.MathUtils.damp(cam.position.y, tr.targetPos.y, 7.5, rawDt);
        cam.position.z = THREE.MathUtils.damp(cam.position.z, tr.targetPos.z, 7.5, rawDt);
        controlsRef.current.target.x = THREE.MathUtils.damp(controlsRef.current.target.x, tr.targetLook.x, 7.5, rawDt);
        controlsRef.current.target.y = THREE.MathUtils.damp(controlsRef.current.target.y, tr.targetLook.y, 7.5, rawDt);
        controlsRef.current.target.z = THREE.MathUtils.damp(controlsRef.current.target.z, tr.targetLook.z, 7.5, rawDt);

        if (
          cam.position.distanceTo(tr.targetPos) < 0.008 &&
          controlsRef.current.target.distanceTo(tr.targetLook) < 0.008
        ) {
          tr.active = false;
        }
      }

      controlsRef.current?.update();
      if (stickmanRef.current && anim.showJointView) {
        stickmanRef.current.update(anim.selectedJoint, hoveredJointRef.current);
      }
      if (activeCamRef.current) {
        if (gridHelperRef.current) {
          const camY = activeCamRef.current.position.y;
          const belowFloor = camY <= 0.02;
          const lookingUpAtHead =
            anim.headHairOnly &&
            controlsRef.current !== null &&
            camY < controlsRef.current.target.y - 0.05;
          gridHelperRef.current.visible = anim.showGrid && !belowFloor && !lookingUpAtHead;
        }
        renderer.render(scene, activeCamRef.current);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      tc.removeEventListener('dragging-changed', handleGizmoDragging);
      tc.removeEventListener('objectChange', handleGizmoObjectChange);
      tc.detach();
      tc.dispose();
      transformControlsRef.current = null;
      controls.dispose();
      envTarget.dispose();
      backdropTex.dispose();
      contactTex.dispose();
      stickmanRef.current?.dispose();
      stickmanRef.current = null;
      matsRef.current?.dispose();
      if (rigRef.current) disposeGroupGeometries(rigRef.current.root);
      renderer.dispose();
    };
  }, []);

  // Surgical live updates when character config changes (rebuilding ONLY changed modules!)
  useEffect(() => {
    const rig = rigRef.current;
    const renderer = rendererRef.current;
    if (!rig || !renderer) return;

    const prev = prevConfigRef.current;
    let mats = matsRef.current;

    const bodyType = config.bodyType ?? 'female';
    const bodyTypeChanged = !prev || (prev.bodyType ?? 'female') !== bodyType;

    // 1. Check if materials need refresh
    const materialsChanged =
      !prev ||
      prev.materials !== config.materials ||
      prev.face.eyeStyle !== config.face.eyeStyle ||
      prev.face.eyeColor !== config.face.eyeColor ||
      prev.face.eyeIrisMode !== config.face.eyeIrisMode ||
      prev.face.eyebrowStyle !== config.face.eyebrowStyle ||
      prev.face.eyebrowColor !== config.face.eyebrowColor ||
      prev.face.noseLineStyle !== config.face.noseLineStyle ||
      prev.face.noseLineThickness !== config.face.noseLineThickness ||
      prev.face.noseLineColor !== config.face.noseLineColor ||
      prev.face.mouthStyle !== config.face.mouthStyle ||
      prev.face.mouthColor !== config.face.mouthColor ||
      prev.hair.accessoryColor !== config.hair.accessoryColor ||
      prev.clothing.topColor !== config.clothing.topColor ||
      prev.clothing.topAccentColor !== config.clothing.topAccentColor ||
      prev.clothing.bottomColor !== config.clothing.bottomColor ||
      prev.clothing.bottomAccentColor !== config.clothing.bottomAccentColor ||
      prev.clothing.shoeColor !== config.clothing.shoeColor ||
      prev.clothing.shoeAccentColor !== config.clothing.shoeAccentColor;

    if (materialsChanged || !mats) {
      const oldMats = mats;
      mats = createCharacterMaterials(config, renderer.capabilities.getMaxAnisotropy());
      matsRef.current = mats;

      // Re-assign updated materials cleanly to existing meshes without tearing down geometry
      const rebind = (group: THREE.Group, mat: THREE.Material) => {
        group.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            (c as THREE.Mesh).material = mat;
          }
        });
      };

      if (bodyTypeChanged) {
        populateModularBody(rig, mats, bodyType, config.face);
      } else {
        // Body slots
        rebind(rig.slots.neck, mats.skin);
        rebind(rig.slots.torso, mats.skin);
        rebind(rig.slots.leftShoulder, mats.skin);
        rebind(rig.slots.rightShoulder, mats.skin);
        rebind(rig.slots.leftUpperArm, mats.skin);
        rebind(rig.slots.rightUpperArm, mats.skin);
        rebind(rig.slots.leftLowerArm, mats.skin);
        rebind(rig.slots.rightLowerArm, mats.skin);
        rebind(rig.slots.leftHand, mats.skin);
        rebind(rig.slots.leftFingers, mats.skin);
        rebind(rig.slots.leftFingersMid, mats.skin);
        rebind(rig.slots.leftFingersDistal, mats.skin);
        rebind(rig.slots.leftThumb, mats.skin);
        rebind(rig.slots.leftThumbMid, mats.skin);
        rebind(rig.slots.rightHand, mats.skin);
        rebind(rig.slots.rightFingers, mats.skin);
        rebind(rig.slots.rightFingersMid, mats.skin);
        rebind(rig.slots.rightFingersDistal, mats.skin);
        rebind(rig.slots.rightThumb, mats.skin);
        rebind(rig.slots.rightThumbMid, mats.skin);
        rebind(rig.slots.hip, mats.skin);
        rebind(rig.slots.leftUpperLeg, mats.skin);
        rebind(rig.slots.rightUpperLeg, mats.skin);
        rebind(rig.slots.leftLowerLeg, mats.skin);
        rebind(rig.slots.rightLowerLeg, mats.skin);
        rebind(rig.slots.leftFoot, mats.skin);
        rebind(rig.slots.rightFoot, mats.skin);

        // Head cranium vs ears
        if (prev && (prev.face.noseStyle !== config.face.noseStyle || prev.face.noseSize !== config.face.noseSize)) {
          buildHeadMesh(rig, mats, bodyType, config.face);
        } else {
          rig.slots.head.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              const m = c as THREE.Mesh;
              if (m.name === 'HeadCranium') m.material = mats!.headSkin;
              else if (m.name === 'InnerEarConcha') m.material = mats!.mouth;
              else m.material = mats!.skin;
            }
          });
        }
      }

      // Hair slots
      rebind(rig.slots.hairTop, mats.hair);
      rebind(rig.slots.hairFront, mats.hair);
      rebind(rig.slots.hairSideLeft, mats.hair);
      rebind(rig.slots.hairSideRight, mats.hair);
      // Rebuild back hair / accessory / face / clothing if materials changed (they mix main/accent mats)
      buildFaceEyes(rig, config.face, mats, bodyType);
      buildFaceEyebrows(rig, config.face, mats, bodyType);
      buildFaceNose(rig, config.face, mats, bodyType);
      buildFaceMouth(rig, config.face, mats, bodyType);
      buildHairBack(rig, config.hair, mats);
      buildHairAccessory(rig, config.hair, mats);
      buildTopClothing(rig, config.clothing, mats, bodyType, config.proportions);
      buildBottomClothing(rig, config.clothing, mats, bodyType);
      buildShoes(rig, config.clothing, mats, bodyType);

      oldMats?.dispose();
    } else if (bodyTypeChanged) {
      // Body type switched (female <-> male): rebuild anatomy, facial decals, and clothing fit
      populateModularBody(rig, mats, bodyType, config.face);
      buildFaceEyes(rig, config.face, mats, bodyType);
      buildFaceEyebrows(rig, config.face, mats, bodyType);
      buildFaceNose(rig, config.face, mats, bodyType);
      buildFaceMouth(rig, config.face, mats, bodyType);
      buildTopClothing(rig, config.clothing, mats, bodyType, config.proportions);
      buildBottomClothing(rig, config.clothing, mats, bodyType);
      buildShoes(rig, config.clothing, mats, bodyType);
    } else {
      // 2. Surgical per-slot rebuilds (changing eyes NEVER touches head; changing hair NEVER touches body!)
      if (
        prev.face.eyeStyle !== config.face.eyeStyle ||
        prev.face.eyeSize !== config.face.eyeSize ||
        prev.face.eyeSpacing !== config.face.eyeSpacing ||
        prev.face.eyeHeight !== config.face.eyeHeight ||
        prev.face.eyeRotation !== config.face.eyeRotation
      ) {
        buildFaceEyes(rig, config.face, mats, bodyType);
      }

      if (
        prev.face.eyebrowStyle !== config.face.eyebrowStyle ||
        prev.face.eyebrowSize !== config.face.eyebrowSize ||
        prev.face.eyebrowSpacing !== config.face.eyebrowSpacing ||
        prev.face.eyebrowHeight !== config.face.eyebrowHeight ||
        prev.face.eyebrowRotation !== config.face.eyebrowRotation
      ) {
        buildFaceEyebrows(rig, config.face, mats, bodyType);
      }

      if (
        prev.face.noseStyle !== config.face.noseStyle ||
        prev.face.noseSize !== config.face.noseSize
      ) {
        buildHeadMesh(rig, mats, bodyType, config.face);
        buildFaceNose(rig, config.face, mats, bodyType);
        buildFaceMouth(rig, config.face, mats, bodyType);
        buildFaceEyes(rig, config.face, mats, bodyType);
      } else if (
        prev.face.noseHeight !== config.face.noseHeight ||
        prev.face.noseLineStyle !== config.face.noseLineStyle ||
        prev.face.noseLineThickness !== config.face.noseLineThickness ||
        prev.face.noseLineColor !== config.face.noseLineColor
      ) {
        buildFaceNose(rig, config.face, mats, bodyType);
      }

      if (
        prev.face.mouthStyle !== config.face.mouthStyle ||
        prev.face.mouthSize !== config.face.mouthSize ||
        prev.face.mouthHeight !== config.face.mouthHeight
      ) {
        buildFaceMouth(rig, config.face, mats, bodyType);
      }

      const hairVolChanged = prev.hair.volume !== config.hair.volume;
      const hairLenChanged = prev.hair.lengthScale !== config.hair.lengthScale;

      if (
        prev.hair.topStyle !== config.hair.topStyle ||
        prev.hair.frontStyle !== config.hair.frontStyle ||
        hairVolChanged
      ) {
        buildHairTop(rig, config.hair, mats);
      }
      if (prev.hair.frontStyle !== config.hair.frontStyle || hairVolChanged) {
        buildHairFront(rig, config.hair, mats);
      }
      if (prev.hair.leftSideStyle !== config.hair.leftSideStyle || hairVolChanged || hairLenChanged) {
        buildHairSide(rig, 'left', config.hair, mats);
      }
      if (prev.hair.rightSideStyle !== config.hair.rightSideStyle || hairVolChanged || hairLenChanged) {
        buildHairSide(rig, 'right', config.hair, mats);
      }
      if (prev.hair.backStyle !== config.hair.backStyle || hairVolChanged || hairLenChanged) {
        buildHairBack(rig, config.hair, mats);
      }
      if (
        prev.hair.accessoryStyle !== config.hair.accessoryStyle ||
        prev.hair.accessoryScale !== config.hair.accessoryScale ||
        hairVolChanged
      ) {
        buildHairAccessory(rig, config.hair, mats);
      }

      const hipOrTorsoFitChanged =
        prev.proportions.hipWidth !== config.proportions.hipWidth ||
        prev.proportions.hipSize !== config.proportions.hipSize ||
        prev.proportions.thighSize !== config.proportions.thighSize ||
        prev.proportions.waistWidth !== config.proportions.waistWidth ||
        prev.proportions.shoulderWidth !== config.proportions.shoulderWidth ||
        prev.proportions.torsoHeight !== config.proportions.torsoHeight ||
        prev.clothing.bottomStyle !== config.clothing.bottomStyle ||
        prev.clothing.bottomScale !== config.clothing.bottomScale;

      if (
        prev.clothing.topStyle !== config.clothing.topStyle ||
        prev.clothing.topScale !== config.clothing.topScale ||
        (prev.clothing.topLength ?? 1.0) !== (config.clothing.topLength ?? 1.0) ||
        hipOrTorsoFitChanged
      ) {
        buildTopClothing(rig, config.clothing, mats, bodyType, config.proportions);
      }
      if (
        prev.clothing.bottomStyle !== config.clothing.bottomStyle ||
        prev.clothing.bottomScale !== config.clothing.bottomScale
      ) {
        buildBottomClothing(rig, config.clothing, mats, bodyType);
      }
      if (
        prev.clothing.shoeStyle !== config.clothing.shoeStyle ||
        prev.clothing.shoeScale !== config.clothing.shoeScale
      ) {
        buildShoes(rig, config.clothing, mats, bodyType);
      }
    }

    // 3. Apply live body proportions
    applyBodyProportions(rig, config.proportions, bodyType);

    // 3b. Apply procedural hair position jog offsets cleanly
    const hx = config.hair.offsetX ?? 0;
    const hy = config.hair.offsetY ?? 0;
    const hz = config.hair.offsetZ ?? 0;
    rig.slots.hairTop.position.set(hx, hy, hz);
    rig.slots.hairFront.position.set(hx, hy, hz);
    rig.slots.hairSideLeft.position.set(hx, hy, hz);
    rig.slots.hairSideRight.position.set(hx, hy, hz);
    rig.slots.hairBack.position.set(hx, hy, hz);
    rig.slots.hairAccessory.position.set(hx, hy, hz);

    // 4. Modular visibility toggles
    const vm = config.visibleModules;
    rig.slots.head.visible = vm.head;
    rig.slots.neck.visible = vm.neck;
    rig.slots.torso.visible = vm.torso;
    rig.slots.leftShoulder.visible = vm.shoulders;
    rig.slots.rightShoulder.visible = vm.shoulders;
    rig.slots.leftUpperArm.visible = vm.upperArms;
    rig.slots.rightUpperArm.visible = vm.upperArms;
    rig.slots.leftLowerArm.visible = vm.lowerArms;
    rig.slots.rightLowerArm.visible = vm.lowerArms;
    rig.slots.leftHand.visible = vm.hands;
    rig.slots.leftFingers.visible = vm.hands;
    rig.slots.leftFingersMid.visible = vm.hands;
    rig.slots.leftFingersDistal.visible = vm.hands;
    rig.slots.leftThumb.visible = vm.hands;
    rig.slots.leftThumbMid.visible = vm.hands;
    rig.slots.rightHand.visible = vm.hands;
    rig.slots.rightFingers.visible = vm.hands;
    rig.slots.rightFingersMid.visible = vm.hands;
    rig.slots.rightFingersDistal.visible = vm.hands;
    rig.slots.rightThumb.visible = vm.hands;
    rig.slots.rightThumbMid.visible = vm.hands;
    rig.slots.hip.visible = vm.hip;
    rig.slots.leftUpperLeg.visible = vm.upperLegs;
    rig.slots.rightUpperLeg.visible = vm.upperLegs;
    rig.slots.leftLowerLeg.visible = vm.lowerLegs;
    rig.slots.rightLowerLeg.visible = vm.lowerLegs;
    rig.slots.leftFoot.visible = vm.feet;
    rig.slots.rightFoot.visible = vm.feet;

    prevConfigRef.current = config;
  }, [config]);

  // Projection switching (Perspective <-> Orthographic)
  useEffect(() => {
    const persp = perspCamRef.current;
    const ortho = orthoCamRef.current;
    const controls = controlsRef.current;
    if (!persp || !ortho || !controls) return;

    const currentCam = activeCamRef.current || persp;
    const nextCam = projection === 'orthographic' ? ortho : persp;
    if (currentCam !== nextCam) {
      nextCam.position.copy(currentCam.position);
      nextCam.quaternion.copy(currentCam.quaternion);
      if (nextCam instanceof THREE.OrthographicCamera) {
        const dist = currentCam.position.distanceTo(controls.target);
        nextCam.zoom = THREE.MathUtils.clamp(2.5 / Math.max(0.5, dist), 0.45, 3.8);
        nextCam.updateProjectionMatrix();
      }
      controls.object = nextCam;
      controls.update();
      if (transformControlsRef.current) {
        transformControlsRef.current.camera = nextCam;
      }
      activeCamRef.current = nextCam;
    }
  }, [projection]);

  // Skeleton, Stickman View Joint & Grid visibility toggles
  useEffect(() => {
    if (skelHelperRef.current) skelHelperRef.current.visible = showSkeleton;
  }, [showSkeleton]);

  useEffect(() => {
    const rig = rigRef.current;
    const stickman = stickmanRef.current;
    if (!rig || !stickman) return;

    stickman.setVisible(showJointView);

    const saved = savedMatGhostRef.current;
    const restoreGhost = () => {
      saved.forEach((orig, mat) => {
        mat.transparent = orig.transparent;
        mat.opacity = orig.opacity;
        mat.depthWrite = orig.depthWrite;
        mat.needsUpdate = true;
      });
      saved.clear();
    };

    if (!showJointView) {
      rig.root.visible = true;
      restoreGhost();
      hoveredJointRef.current = null;
      return;
    }

    if (jointViewMode === 'stickman') {
      rig.root.visible = false;
      restoreGhost();
    } else if (jointViewMode === 'ghost') {
      rig.root.visible = true;
      rig.root.traverse((child) => {
        if (!(child as THREE.Mesh).isMesh) return;
        const m = (child as THREE.Mesh).material;
        const list = Array.isArray(m) ? m : [m];
        for (const mat of list) {
          if (!mat) continue;
          if (!saved.has(mat)) {
            saved.set(mat, {
              transparent: mat.transparent,
              opacity: mat.opacity,
              depthWrite: mat.depthWrite,
            });
          }
          mat.transparent = true;
          mat.opacity = 0.24;
          mat.depthWrite = false;
          mat.needsUpdate = true;
        }
      });
    } else {
      // 'overlay'
      rig.root.visible = true;
      restoreGhost();
    }
  }, [showJointView, jointViewMode, config]);

  useEffect(() => {
    if (gridHelperRef.current) gridHelperRef.current.visible = showGrid;
  }, [showGrid]);

  // Attach/detach 3D TransformControls gizmo to the currently selected bone
  useEffect(() => {
    const tc = transformControlsRef.current;
    const rig = rigRef.current;
    if (!tc || !rig) return;
    const helper = tc.getHelper();
    if (showJointView && enableJointGizmo && selectedJoint) {
      const bone = getArticulatedBone(rig, selectedJoint);
      tc.attach(bone);
      helper.visible = true;
    } else {
      tc.detach();
      helper.visible = false;
      draggingJointRef.current = null;
      if (controlsRef.current) controlsRef.current.enabled = true;
    }
  }, [showJointView, enableJointGizmo, selectedJoint]);

  // Update transforms, bone parent & material shaders of custom imported GLB attachments live
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    for (const att of customAttachments) {
      const grp = customModelsMapRef.current.get(att.id);
      if (!grp) continue;
      const targetBone = rig.bonesByName[att.boneTarget] || rig.head;
      if (grp.parent !== targetBone) {
        targetBone.add(grp);
      }
      grp.visible = headHairOnly ? att.visible && att.boneTarget === 'Head' : att.visible;
      grp.scale.setScalar(att.scale);
      grp.position.set(att.offsetX, att.offsetY, att.offsetZ);
      grp.rotation.set(att.rotX, att.rotY, att.rotZ);
      applyCustomGLBMaterial(grp, att.material);
    }
  }, [customAttachments, headHairOnly]);

  // Head & Hair Only isolation view (clean mannequin hair-preview mode)
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;

    if (floorShadowRef.current) floorShadowRef.current.visible = !headHairOnly;
    if (contactPlaneRef.current) contactPlaneRef.current.visible = !headHairOnly;

    if (headHairOnly) {
      for (const [key, slot] of Object.entries(rig.slots)) {
        slot.visible = HEAD_HAIR_VISIBLE_SLOTS.has(key);
      }
      return;
    }

    // Restore full character visibility respecting modular body toggles
    for (const slot of Object.values(rig.slots)) {
      slot.visible = true;
    }
    const vm = config.visibleModules;
    rig.slots.head.visible = vm.head;
    rig.slots.neck.visible = vm.neck;
    rig.slots.torso.visible = vm.torso;
    rig.slots.leftShoulder.visible = vm.shoulders;
    rig.slots.rightShoulder.visible = vm.shoulders;
    rig.slots.leftUpperArm.visible = vm.upperArms;
    rig.slots.rightUpperArm.visible = vm.upperArms;
    rig.slots.leftLowerArm.visible = vm.lowerArms;
    rig.slots.rightLowerArm.visible = vm.lowerArms;
    rig.slots.leftHand.visible = vm.hands;
    rig.slots.leftFingers.visible = vm.hands;
    rig.slots.leftFingersMid.visible = vm.hands;
    rig.slots.leftFingersDistal.visible = vm.hands;
    rig.slots.leftThumb.visible = vm.hands;
    rig.slots.leftThumbMid.visible = vm.hands;
    rig.slots.rightHand.visible = vm.hands;
    rig.slots.rightFingers.visible = vm.hands;
    rig.slots.rightFingersMid.visible = vm.hands;
    rig.slots.rightFingersDistal.visible = vm.hands;
    rig.slots.rightThumb.visible = vm.hands;
    rig.slots.rightThumbMid.visible = vm.hands;
    rig.slots.hip.visible = vm.hip;
    rig.slots.leftUpperLeg.visible = vm.upperLegs;
    rig.slots.rightUpperLeg.visible = vm.upperLegs;
    rig.slots.leftLowerLeg.visible = vm.lowerLegs;
    rig.slots.rightLowerLeg.visible = vm.lowerLegs;
    rig.slots.leftFoot.visible = vm.feet;
    rig.slots.rightFoot.visible = vm.feet;
  }, [headHairOnly, config]);

  // Imperative actions exposed to parent Studio App
  useImperativeHandle(ref, () => ({
    setCameraView: (view: CameraViewId) => {
      const preset = CAMERA_PRESETS[view];
      camTransitionRef.current = {
        active: true,
        targetPos: new THREE.Vector3(...preset.pos),
        targetLook: new THREE.Vector3(...preset.target),
      };
      if (activeCamRef.current instanceof THREE.OrthographicCamera) {
        activeCamRef.current.zoom = view === 'face' ? 3.2 : 1.05;
        activeCamRef.current.updateProjectionMatrix();
      }
    },
    exportGLB: async () => {
      if (!rigRef.current) return;
      await exportCharacterGLB(rigRef.current, configRef.current.name);
    },
    exportModularGLB: async () => {
      if (!rigRef.current) return;
      await exportModularGLBPack(rigRef.current, configRef.current);
    },
    exportPNG: (transparentBg = false) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const cam = activeCamRef.current;
      if (!renderer || !scene || !cam) return;

      const prevBg = scene.background;
      const prevGrid = gridHelperRef.current?.visible ?? false;
      const prevSkel = skelHelperRef.current?.visible ?? false;
      const prevStick = stickmanRef.current?.group.visible ?? false;
      const prevGizmo = transformControlsRef.current?.getHelper().visible ?? false;
      if (transparentBg) scene.background = null;
      if (gridHelperRef.current) gridHelperRef.current.visible = false;
      if (skelHelperRef.current) skelHelperRef.current.visible = false;
      if (transformControlsRef.current) transformControlsRef.current.getHelper().visible = false;
      if (stickmanRef.current && jointViewMode !== 'stickman') {
        stickmanRef.current.setVisible(false);
      }

      renderer.render(scene, cam);
      const dataUrl = renderer.domElement.toDataURL('image/png');

      scene.background = prevBg;
      if (gridHelperRef.current) gridHelperRef.current.visible = prevGrid;
      if (skelHelperRef.current) skelHelperRef.current.visible = prevSkel;
      if (transformControlsRef.current) transformControlsRef.current.getHelper().visible = prevGizmo;
      if (stickmanRef.current) stickmanRef.current.setVisible(prevStick);
      renderer.render(scene, cam);

      downloadDataUrlPNG(dataUrl, configRef.current.name);
    },
    captureThumbnail: () => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const cam = activeCamRef.current;
      if (!renderer || !scene || !cam) return '';
      renderer.render(scene, cam);
      // Downscale thumbnail cleanly for localStorage efficiency
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 180;
      thumbCanvas.height = 220;
      const ctx = thumbCanvas.getContext('2d');
      if (!ctx) return '';
      const src = renderer.domElement;
      const srcAsp = src.width / src.height;
      const dstAsp = thumbCanvas.width / thumbCanvas.height;
      let sx = 0, sy = 0, sw = src.width, sh = src.height;
      if (srcAsp > dstAsp) {
        sw = src.height * dstAsp;
        sx = (src.width - sw) / 2;
      } else {
        sh = src.width / dstAsp;
        sy = (src.height - sh) / 2;
      }
      ctx.drawImage(src, sx, sy, sw, sh, 0, 0, thumbCanvas.width, thumbCanvas.height);
      return thumbCanvas.toDataURL('image/jpeg', 0.78);
    },
    mountImportedGLB: (attachment: CustomGLBAttachment, sceneGroup: THREE.Group) => {
      const rig = rigRef.current;
      if (!rig) return;
      const targetBone = rig.bonesByName[attachment.boneTarget] || rig.head;
      sceneGroup.position.set(attachment.offsetX, attachment.offsetY, attachment.offsetZ);
      sceneGroup.rotation.set(attachment.rotX, attachment.rotY, attachment.rotZ);
      sceneGroup.scale.setScalar(attachment.scale);
      sceneGroup.visible = attachment.visible;
      targetBone.add(sceneGroup);
      prepareImportedGLBForMaterials(sceneGroup);
      applyCustomGLBMaterial(sceneGroup, attachment.material);
      customModelsMapRef.current.set(attachment.id, sceneGroup);
    },
    removeImportedGLB: (id: string) => {
      const grp = customModelsMapRef.current.get(id);
      if (grp) {
        disposeCustomGLBMaterials(grp);
        grp.parent?.remove(grp);
        disposeGroupGeometries(grp);
        customModelsMapRef.current.delete(id);
      }
    },
  }));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#141620]">
      {/* Dedicated isolated WebGL canvas container (no React children inside) */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141620] p-6 text-center">
          <div className="max-w-sm rounded-xl border border-[#2d3244] bg-[#1c202e] p-6 shadow-sm">
            <h2 className="text-base font-semibold text-white">3D Viewport Notice</h2>
            <p className="mt-2 text-sm text-[#a6adc4]">{webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
});
