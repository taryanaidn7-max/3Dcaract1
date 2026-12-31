import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Accessibility,
  Bone,
  Camera,
  Download,
  Grid3X3,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCw,
  Scissors,
  X,
} from 'lucide-react';
import {
  AnimationId,
  ArticulatedJointId,
  AssetManifestItem,
  BoneAttachTarget,
  CameraViewId,
  CharacterConfig,
  CustomGLBAttachment,
  JointPoseOverrides,
  JointRotationTuple,
  JointViewMode,
  ModularSlotCategory,
  ProjectionMode,
  SavedCharacterEntry,
  SavedPoseEntry,
} from './types/character';
import { createReferenceCharacter } from './data/presets';
import { getAutoMatchedClothing } from './data/wardrobeCatalog';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import {
  AssetsLibraryPanel,
  BodyFacePanel,
  HairPanel,
  MaterialsPanel,
  WardrobePanel,
} from './components/InspectorPanels';
import { MeshEditorWorkspace } from './components/MeshEditorWorkspace';
import { BedroomGameView } from './components/BedroomGameView';
import { RoomId } from './types/game';
import { exportCharacterJSON, getDefaultGLBOffset, loadGLBFromFile } from './engine/exporters';
import { createDefaultCustomGLBMaterial } from './engine/glbMaterials';
import { useLanguage } from './i18n/LanguageContext';

type StudioTabId = 'game' | 'body_face' | 'hair' | 'wardrobe' | 'materials' | 'assets' | 'mesh_editor';

const STORAGE_KEY = 'atelier_doll_3d_saved_characters_v1';
const POSES_STORAGE_KEY = 'atelier_saved_poses_v1';

const REFERENCE_SHEETS = [
  {
    id: 'front',
    label: 'Front',
    src: '/assets/aistudio/Gemini_Generated_Image_r2hvonr2hvonr2hv_a64c651f.jpeg',
  },
  {
    id: 'side',
    label: 'Side',
    src: '/assets/aistudio/image_27d822d7.png',
  },
  {
    id: 'head',
    label: 'Head',
    src: '/assets/aistudio/image_a9f6a89d.png',
  },
  {
    id: 'hands',
    label: 'Hands',
    src: '/assets/aistudio/image_528d464c.png',
  },
  {
    id: 'hair',
    label: 'Hair',
    src: '/assets/aistudio/Gemini_Generated_Image_a5sfxra5sfxra5sf_97b1b059.jpeg',
  },
  {
    id: 'body',
    label: 'Body',
    src: '/assets/aistudio/Gemini_Generated_Image_hznqeghznqeghznq_47f7a94b.jpeg',
  },
  {
    id: 'male',
    label: 'Male',
    src: '/assets/aistudio/Gemini_Generated_Image_xbcyl9xbcyl9xbcy_695b0e5f.jpeg',
  },
];

function loadSavedCharacters(): SavedCharacterEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedPoses(): SavedPoseEntry[] {
  try {
    const raw = localStorage.getItem(POSES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function cloneOverrides(src: JointPoseOverrides): JointPoseOverrides {
  const out: JointPoseOverrides = {};
  for (const key of Object.keys(src) as ArticulatedJointId[]) {
    const v = src[key];
    if (v && Array.isArray(v) && v.length === 3) {
      out[key] = [
        Number(v[0].toFixed(4)),
        Number(v[1].toFixed(4)),
        Number(v[2].toFixed(4)),
      ];
    }
  }
  return out;
}

export default function App() {
  const { lang, setLang, t } = useLanguage();
  const viewportRef = useRef<Viewport3DHandle | null>(null);

  const [config, setConfig] = useState<CharacterConfig>(() => {
    const base = createReferenceCharacter();
    return {
      ...base,
      hair: {
        ...base.hair,
        frontStyle: 'ref_31_asym_swept_spikes',
        leftSideStyle: 'none',
        rightSideStyle: 'none',
        backStyle: 'none',
        topStyle: 'none',
        accessoryStyle: 'none',
      },
      materials: {
        ...base.materials,
        hairColor: '#cfd7e2',
        hairGradientColor: '#9ea8b8',
        hairHighlightColor: '#e4e9f0',
      },
    };
  });
  const [activeTab, setActiveTab] = useState<StudioTabId>('game');
  const [activeGameRoom, setActiveGameRoom] = useState<RoomId>(() => {
    try {
      const raw =
        localStorage.getItem('atelier_life_game_v3') ??
        localStorage.getItem('atelier_life_game_v2');
      if (raw) {
        const parsed = JSON.parse(raw) as { activeRoom?: string };
        if (
          parsed.activeRoom === 'world_map' ||
          parsed.activeRoom === 'mall' ||
          parsed.activeRoom === 'market' ||
          parsed.activeRoom === 'kitchen' ||
          parsed.activeRoom === 'livingroom' ||
          parsed.activeRoom === 'bathroom' ||
          parsed.activeRoom === 'balcony' ||
          parsed.activeRoom === 'bedroom'
        ) {
          return parsed.activeRoom;
        }
      }
    } catch {
      // ignore storage errors
    }
    return 'world_map';
  });
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [gameMenuOpen, setGameMenuOpen] = useState<boolean>(false);

  // Viewport & Animation state
  const [animationId, setAnimationId] = useState<AnimationId>('idle');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [projection, setProjection] = useState<ProjectionMode>('perspective');
  const [activeCamera, setActiveCamera] = useState<CameraViewId>('face');
  const [showSkeleton, setShowSkeleton] = useState<boolean>(false);
  const [showJointView, setShowJointView] = useState<boolean>(false);
  const [jointViewMode, setJointViewMode] = useState<JointViewMode>('overlay');
  const [enableJointGizmo, setEnableJointGizmo] = useState<boolean>(true);
  const [selectedJoint, setSelectedJoint] = useState<ArticulatedJointId | null>('UpperChest');
  const [jointOverrides, setJointOverrides] = useState<JointPoseOverrides>({});
  const [hipsOffsetY, setHipsOffsetY] = useState<number>(0);
  const [savedPoses, setSavedPoses] = useState<SavedPoseEntry[]>(() => loadSavedPoses());
  const [activeSavedPoseId, setActiveSavedPoseId] = useState<string | null>(null);
  const [requestedBodySubTab, setRequestedBodySubTab] = useState<'body' | 'face' | 'poses' | 'modules' | null>(null);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [turntableSpin, setTurntableSpin] = useState<boolean>(false);
  const [headHairOnly, setHeadHairOnly] = useState<boolean>(false);

  const handleSelectJointFrom3D = useCallback((joint: ArticulatedJointId | null) => {
    setSelectedJoint(joint);
    if (joint) {
      setActiveTab('body_face');
      setRequestedBodySubTab('poses');
      setInspectorOpen(true);
    }
  }, []);

  const handleUpdateJointOverride = useCallback(
    (joint: ArticulatedJointId, rot: JointRotationTuple) => {
      setJointOverrides((prev) => ({ ...prev, [joint]: rot }));
    },
    [],
  );

  const handleResetJoint = useCallback((joint: ArticulatedJointId) => {
    setJointOverrides((prev) => {
      const next = { ...prev };
      delete next[joint];
      return next;
    });
  }, []);

  const handleResetAllJoints = useCallback(() => {
    setJointOverrides({});
    setHipsOffsetY(0);
    setActiveSavedPoseId(null);
  }, []);

  const clearRequestedBodySubTab = useCallback(() => {
    setRequestedBodySubTab(null);
  }, []);

  // Reference Compare overlay
  const [showReference, setShowReference] = useState<boolean>(false);
  const [refSheetIdx, setRefSheetIdx] = useState<number>(0);

  // Persistence & Custom GLB state
  const [savedCharacters, setSavedCharacters] = useState<SavedCharacterEntry[]>(() =>
    loadSavedCharacters(),
  );
  const [customAttachments, setCustomAttachments] = useState<CustomGLBAttachment[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isAppFullscreen, setIsAppFullscreen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const onFs = () => setIsAppFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleAppFullscreen = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
      setIsAppFullscreen(false);
      return;
    }
    const el = document.documentElement;
    if (el.requestFullscreen) {
      try {
        await el.requestFullscreen();
        setIsAppFullscreen(true);
        return;
      } catch {
        // Fallback if embedded iframe restricts native fullscreen
      }
    }
    setIsAppFullscreen((v) => !v);
  };

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Keyboard shortcut 'H' to collapse/expand inspector drawer for Zen inspection (Studio modes only)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (activeTab === 'game') return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setInspectorOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab]);

  const persistSaved = (next: SavedCharacterEntry[]) => {
    setSavedCharacters(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      showNotice(t('Storage quota reached; export JSON to keep backups.', 'Kapasitas penyimpanan penuh; ekspor JSON untuk cadangan.'));
    }
  };

  const persistSavedPoses = (next: SavedPoseEntry[]) => {
    setSavedPoses(next);
    try {
      localStorage.setItem(POSES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      showNotice(t('Storage full; export pose JSON for backups.', 'Penyimpanan penuh; ekspor JSON pose sebagai cadangan.'));
    }
  };

  const handleSelectAnimation = (id: AnimationId) => {
    setAnimationId(id);
    setHipsOffsetY(0);
    setActiveSavedPoseId(null);
  };

  const handleStartNewPose = () => {
    setAnimationId('pose_custom_joint');
    setJointOverrides({});
    setHipsOffsetY(0);
    setActiveSavedPoseId(null);
    setShowJointView(true);
    setEnableJointGizmo(true);
    if (!selectedJoint) setSelectedJoint('UpperChest');
    showNotice(t('New custom pose ready. Move joints on the 3D doll!', 'Pose baru siap. Gerakkan sendi pada boneka 3D!'));
  };

  const handleSaveNewPose = (name: string) => {
    const id = `pose-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry: SavedPoseEntry = {
      id,
      name,
      baseAnimationId: animationId,
      overrides: cloneOverrides(jointOverrides),
      hipsOffsetY: Number(hipsOffsetY.toFixed(4)),
      updatedAt: new Date().toISOString(),
    };
    persistSavedPoses([entry, ...savedPoses]);
    setActiveSavedPoseId(id);
    showNotice(t(`Saved pose "${name}".`, `Pose "${name}" tersimpan.`));
  };

  const handleUpdateSavedPose = (id: string) => {
    const now = new Date().toISOString();
    const next = savedPoses.map((p) =>
      p.id === id
        ? {
            ...p,
            baseAnimationId: animationId,
            overrides: cloneOverrides(jointOverrides),
            hipsOffsetY: Number(hipsOffsetY.toFixed(4)),
            updatedAt: now,
          }
        : p,
    );
    persistSavedPoses(next);
    const updated = next.find((p) => p.id === id);
    showNotice(
      t(
        `Updated pose "${updated?.name ?? ''}".`,
        `Pose "${updated?.name ?? ''}" diperbarui.`,
      ),
    );
  };

  const handleLoadSavedPose = (entry: SavedPoseEntry) => {
    setAnimationId(entry.baseAnimationId);
    setJointOverrides(cloneOverrides(entry.overrides));
    setHipsOffsetY(entry.hipsOffsetY ?? 0);
    setActiveSavedPoseId(entry.id);
    showNotice(t(`Loaded pose "${entry.name}".`, `Memuat pose "${entry.name}".`));
  };

  const handleRenameSavedPose = (id: string, name: string) => {
    const now = new Date().toISOString();
    persistSavedPoses(savedPoses.map((p) => (p.id === id ? { ...p, name, updatedAt: now } : p)));
    showNotice(t(`Renamed pose to "${name}".`, `Nama pose diubah ke "${name}".`));
  };

  const handleDuplicateSavedPose = (id: string) => {
    const src = savedPoses.find((p) => p.id === id);
    if (!src) return;
    const copyId = `pose-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const dup: SavedPoseEntry = {
      ...src,
      id: copyId,
      name: `${src.name} ${t('(Copy)', '(Salinan)')}`,
      overrides: cloneOverrides(src.overrides),
      updatedAt: new Date().toISOString(),
    };
    persistSavedPoses([dup, ...savedPoses]);
    setActiveSavedPoseId(copyId);
    showNotice(t(`Duplicated "${src.name}".`, `Menduplikasi "${src.name}".`));
  };

  const handleDeleteSavedPose = (id: string) => {
    persistSavedPoses(savedPoses.filter((p) => p.id !== id));
    if (activeSavedPoseId === id) setActiveSavedPoseId(null);
    showNotice(t('Deleted saved pose.', 'Pose tersimpan dihapus.'));
  };

  const handleExportPoses = () => {
    try {
      const payload = JSON.stringify(savedPoses, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `atelier-doll-poses-${savedPoses.length}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showNotice(
        t(
          `Exported ${savedPoses.length} poses to JSON.`,
          `Berhasil mengekspor ${savedPoses.length} pose ke JSON.`,
        ),
      );
    } catch {
      showNotice(t('Could not export poses JSON.', 'Gagal mengekspor file JSON pose.'));
    }
  };

  const handleImportPoses = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
      const valid: SavedPoseEntry[] = [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Partial<SavedPoseEntry>;
        if (typeof rec.name !== 'string' || typeof rec.baseAnimationId !== 'string') continue;
        valid.push({
          id: `pose-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: rec.name.trim() || 'Pose',
          baseAnimationId: rec.baseAnimationId as AnimationId,
          overrides: rec.overrides && typeof rec.overrides === 'object' ? cloneOverrides(rec.overrides) : {},
          hipsOffsetY: typeof rec.hipsOffsetY === 'number' ? rec.hipsOffsetY : 0,
          updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
        });
      }
      if (valid.length === 0) {
        showNotice(t('No valid poses found in JSON.', 'Tidak ada pose valid di file JSON.'));
        return;
      }
      persistSavedPoses([...valid, ...savedPoses]);
      showNotice(
        t(
          `Imported ${valid.length} poses.`,
          `Berhasil mengimpor ${valid.length} pose.`,
        ),
      );
    } catch {
      showNotice(t('Could not read poses JSON file.', 'Gagal membaca file JSON pose.'));
    }
  };

  const handleCameraPreset = (view: CameraViewId) => {
    setActiveCamera(view);
    viewportRef.current?.setCameraView(view);
  };

  const handleSaveCharacter = () => {
    const thumb = viewportRef.current?.captureThumbnail() || '';
    const now = new Date().toISOString();
    const id = `saved-${Date.now()}`;
    const entry: SavedCharacterEntry = {
      id,
      name: config.name.trim() || t('Untitled Anime Doll', 'Karakter Tanpa Nama'),
      updatedAt: now,
      thumbnail: thumb,
      config: { ...config, id, updatedAt: now },
    };
    persistSaved([entry, ...savedCharacters]);
    showNotice(t(`Saved "${entry.name}" to library.`, `Menyimpan "${entry.name}" ke pustaka.`));
  };

  const handleDuplicateCharacter = (entry: SavedCharacterEntry) => {
    const now = new Date().toISOString();
    const copySuffix = t('(Copy)', '(Salinan)');
    const dup: SavedCharacterEntry = {
      ...entry,
      id: `saved-${Date.now()}`,
      name: `${entry.name} ${copySuffix}`,
      updatedAt: now,
      config: { ...entry.config, id: `saved-${Date.now()}`, name: `${entry.name} ${copySuffix}`, updatedAt: now },
    };
    persistSaved([dup, ...savedCharacters]);
    showNotice(t(`Duplicated "${entry.name}".`, `Menduplikasi "${entry.name}".`));
  };

  const handleDeleteSaved = (id: string) => {
    persistSaved(savedCharacters.filter((e) => e.id !== id));
    showNotice(t('Removed saved character.', 'Karakter tersimpan dihapus.'));
  };

  const handleLoadCharacter = (cfg: CharacterConfig) => {
    setConfig({
      ...createReferenceCharacter(),
      ...cfg,
      proportions: { ...createReferenceCharacter().proportions, ...cfg.proportions },
      face: { ...createReferenceCharacter().face, ...cfg.face },
      hair: { ...createReferenceCharacter().hair, ...cfg.hair },
      clothing: { ...createReferenceCharacter().clothing, ...cfg.clothing },
      materials: { ...createReferenceCharacter().materials, ...cfg.materials },
      visibleModules: { ...createReferenceCharacter().visibleModules, ...cfg.visibleModules },
    });
    showNotice(t(`Loaded "${cfg.name}".`, `Memuat "${cfg.name}".`));
  };

  const handleImportCharacterJSON = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as CharacterConfig;
      if (!parsed || typeof parsed !== 'object' || !parsed.face || !parsed.hair) {
        showNotice(t('Invalid character JSON format.', 'Format JSON karakter tidak valid.'));
        return;
      }
      handleLoadCharacter(parsed);
    } catch {
      showNotice(t('Could not read character JSON file.', 'Gagal membaca file JSON karakter.'));
    }
  };

  const handleExportGLB = async () => {
    if (!viewportRef.current || isExporting) return;
    setIsExporting(true);
    try {
      await viewportRef.current.exportGLB();
      showNotice(t(`Exported ${config.name}.glb`, `Berhasil ekspor ${config.name}.glb`));
    } catch {
      showNotice(t('GLB export failed. Please try again.', 'Ekspor GLB gagal. Silakan coba lagi.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportModularGLB = async () => {
    if (!viewportRef.current || isExporting) return;
    setIsExporting(true);
    try {
      await viewportRef.current.exportModularGLB();
      showNotice(t('Exported modular GLB pack (.zip)', 'Berhasil ekspor paket GLB modular (.zip)'));
    } catch {
      showNotice(t('Modular GLB export failed.', 'Ekspor GLB modular gagal.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPNG = (transparent: boolean) => {
    viewportRef.current?.exportPNG(transparent);
    showNotice(
      transparent
        ? t('Exported transparent PNG.', 'Berhasil ekspor PNG transparan.')
        : t('Exported studio PNG.', 'Berhasil ekspor PNG studio.'),
    );
  };

  const handleApplyManifestAsset = (item: AssetManifestItem) => {
    if (!item.styleKey) return;
    const key = item.styleKey;
    setConfig((prev) => {
      if (item.category === 'eyes') return { ...prev, face: { ...prev.face, eyeStyle: key as any } };
      if (item.category === 'eyebrows') return { ...prev, face: { ...prev.face, eyebrowStyle: key as any } };
      if (item.category === 'nose') return { ...prev, face: { ...prev.face, noseStyle: key as any } };
      if (item.category === 'mouth') return { ...prev, face: { ...prev.face, mouthStyle: key as any } };
      if (item.category === 'hair/front') return { ...prev, hair: { ...prev.hair, frontStyle: key as any } };
      if (item.category === 'hair/side') {
        return { ...prev, hair: { ...prev.hair, leftSideStyle: key as any, rightSideStyle: key as any } };
      }
      if (item.category === 'hair/back') return { ...prev, hair: { ...prev.hair, backStyle: key as any } };
      if (item.category === 'hair/accessories') return { ...prev, hair: { ...prev.hair, accessoryStyle: key as any } };
      if (item.category === 'clothes') {
        return { ...prev, clothing: getAutoMatchedClothing(prev.clothing, key as any) };
      }
      if (item.category === 'pants') return { ...prev, clothing: { ...prev.clothing, bottomStyle: key as any } };
      if (item.category === 'shoes') return { ...prev, clothing: { ...prev.clothing, shoeStyle: key as any } };
      return prev;
    });
    showNotice(`Applied ${item.name}`);
  };

  const handleUploadCustomGLB = async (
    file: File,
    category: ModularSlotCategory,
    boneTarget: BoneAttachTarget,
  ) => {
    try {
      const group = await loadGLBFromFile(file, { category, boneTarget });
      const defOffset = getDefaultGLBOffset(category, boneTarget);
      const att: CustomGLBAttachment = {
        id: `glb-${Date.now()}`,
        name: file.name,
        category,
        boneTarget,
        visible: true,
        scale: 1.0,
        offsetX: defOffset.offsetX,
        offsetY: defOffset.offsetY,
        offsetZ: defOffset.offsetZ,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        fileSizeBytes: file.size,
        material: createDefaultCustomGLBMaterial(
          config.materials.hairColor,
          config.materials.hairGradientColor,
          config.materials.hairHighlightColor,
        ),
      };
      viewportRef.current?.mountImportedGLB(att, group);
      setCustomAttachments((prev) => [att, ...prev]);
      showNotice(`Mounted "${file.name}" on ${boneTarget} bone.`);
    } catch {
      showNotice('Failed to parse GLB file. Verify valid glTF 2.0 format.');
    }
  };

  const handleUpdateAttachment = (id: string, patch: Partial<CustomGLBAttachment>) => {
    setCustomAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const handleRemoveAttachment = (id: string) => {
    viewportRef.current?.removeImportedGLB(id);
    setCustomAttachments((prev) => prev.filter((a) => a.id !== id));
    showNotice('Removed custom GLB asset.');
  };

  const handleMountEditedMeshToCharacter = (
    sceneGroup: THREE.Group,
    fileName: string,
    category: ModularSlotCategory,
    boneTarget: BoneAttachTarget,
  ) => {
    const defOffset = getDefaultGLBOffset(category, boneTarget);
    const att: CustomGLBAttachment = {
      id: `edited-${Date.now()}`,
      name: fileName,
      category,
      boneTarget,
      visible: true,
      scale: 1.0,
      offsetX: defOffset.offsetX,
      offsetY: defOffset.offsetY,
      offsetZ: defOffset.offsetZ,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      fileSizeBytes: 0,
      material: createDefaultCustomGLBMaterial(
        config.materials.hairColor,
        config.materials.hairGradientColor,
        config.materials.hairHighlightColor,
      ),
    };
    viewportRef.current?.mountImportedGLB(att, sceneGroup);
    setCustomAttachments((prev) => [att, ...prev]);
    setActiveTab(category.startsWith('hair/') ? 'hair' : 'assets');
    setInspectorOpen(true);
    showNotice(t(`Mounted "${fileName}" on ${boneTarget} bone.`, `Berhasil memasang "${fileName}" ke tulang ${boneTarget}.`));
  };

  const navItems: Array<{ id: StudioTabId; label: string }> = [
    { id: 'game', label: t('Bedroom Game', 'Game Kamar') },
    { id: 'body_face', label: t('Body & Face', 'Tubuh & Wajah') },
    { id: 'hair', label: t('Hair', 'Rambut') },
    { id: 'wardrobe', label: t('Wardrobe', 'Pakaian') },
    { id: 'materials', label: t('Materials', 'Material') },
    { id: 'assets', label: t('Assets', 'Aset') },
    { id: 'mesh_editor', label: t('3D Editor', 'Editor 3D') },
  ];

  const cameraButtons: Array<{ id: CameraViewId; label: string }> = [
    { id: 'front', label: t('Front', 'Depan') },
    { id: 'side', label: t('Side', 'Samping') },
    { id: 'back', label: t('Back', 'Belakang') },
    { id: 'three_quarter', label: '3/4' },
    { id: 'face', label: t('Face', 'Wajah') },
  ];

  const poses: Array<{ id: AnimationId; label: string }> = [
    { id: 'pose_superhero_landing', label: t('Dummy 13: Superhero Landing', 'Dummy 13: Mendarat Superhero') },
    { id: 'pose_sprint_start', label: t('Dummy 13: Sprint Start', 'Dummy 13: Start Lari') },
    { id: 'pose_martial_guard', label: t('Dummy 13: Fighter Guard', 'Dummy 13: Kuda-Kuda Petarung') },
    { id: 'pose_leap_strike', label: t('Dummy 13: Flying Leap', 'Dummy 13: Lompat Serang') },
    { id: 'pose_relaxed_sit', label: t('Dummy 13: Relaxed Seated', 'Dummy 13: Duduk Santai') },
    { id: 'pose_hero_ready', label: t('Dummy 13: Hero Ready', 'Dummy 13: Siap Tempur') },
    { id: 'pose_kneeling', label: t('Dummy 13: Kneeling', 'Dummy 13: Berlutut') },
    { id: 'pose_custom_joint', label: t('Dummy 13: Custom Joint Pose', 'Dummy 13: Pose Sendi Kustom') },
    { id: 'pose_a', label: t('Pose: A-Pose (Front)', 'Pose: A-Pose (Depan)') },
    { id: 'pose_side_neutral', label: t('Pose: Arms Down (Side)', 'Pose: Tangan Turun (Samping)') },
    { id: 'pose_t', label: 'Pose: T-Pose' },
    { id: 'action_standby', label: t('Pose: Hand on Hip', 'Pose: Tangan di Pinggang') },
    { id: 'pose_cute_tilt', label: t('Pose: Cute Tilt', 'Pose: Miring Manis') },
    { id: 'pose_hands_behind', label: t('Pose: Hands Behind', 'Pose: Tangan di Belakang') },
    { id: 'pose_model', label: t('Pose: Runway Model', 'Pose: Model Runway') },
    { id: 'pose_cheerful', label: t('Pose: Cheerful Greeting', 'Pose: Sapaan Ceria') },
    { id: 'pose_shy', label: t('Pose: Shy / Coy', 'Pose: Malu-Malu') },
    { id: 'pose_curtsy', label: t('Pose: Elegant Curtsy', 'Pose: Hormat Elegan') },
    { id: 'pose_peace_sign', label: t('Pose: Peace Sign', 'Pose: Peace Sign') },
    { id: 'pose_thinking', label: t('Pose: Thinking', 'Pose: Berpikir') },
    { id: 'pose_arms_crossed', label: t('Pose: Arms Crossed', 'Pose: Lipat Tangan') },
    { id: 'pose_bow', label: t('Pose: Polite Bow', 'Pose: Membungkuk Hormat') },
    { id: 'pose_salute', label: t('Pose: Salute', 'Pose: Hormat Tegas') },
    { id: 'pose_fashion_lookback', label: t('Pose: Fashion Lookback', 'Pose: Noleh Elegan') },
  ];

  const animations: Array<{ id: AnimationId; label: string }> = [
    { id: 'idle', label: t('Anim: Idle', 'Anim: Diam (Idle)') },
    { id: 'walking', label: t('Anim: Walking', 'Anim: Berjalan') },
    { id: 'running', label: t('Anim: Running', 'Anim: Berlari') },
    { id: 'jumping', label: t('Anim: Jumping', 'Anim: Melompat') },
    { id: 'waving', label: t('Anim: Waving', 'Anim: Melambai') },
    { id: 'dancing', label: t('Anim: Dancing', 'Anim: Menari') },
    { id: 'sitting', label: t('Anim: Sitting', 'Anim: Duduk') },
    { id: 'kungfu_combo', label: t('Anim: Kung Fu Combo', 'Anim: Kung Fu Kombo') },
    { id: 'kungfu_punches', label: t('Anim: Kung Fu Punches', 'Anim: Pukulan Kung Fu') },
    { id: 'kungfu_kick', label: t('Anim: Kung Fu High Kick', 'Anim: Tendangan Tinggi Kung Fu') },
    { id: 'kungfu_crane', label: t('Anim: Kung Fu Crane Form', 'Anim: Jurus Bangau Kung Fu') },
  ];

  return (
    <div className="relative flex flex-col h-screen w-screen overflow-hidden bg-[#141620]">
      {/* Strict 3-Zone Top Bar (Compact & transparent floating bar in Game mode) */}
      <header
        className={
          activeTab === 'game'
            ? 'absolute top-0 inset-x-0 h-9 bg-[#141722]/34 border-b border-white/12 px-2.5 md:px-3 flex items-center justify-between gap-2 z-20'
            : 'h-11 shrink-0 bg-[#e3e7ee]/90 border-b border-[#c5ccd9]/85 px-3 md:px-4 flex items-center justify-between gap-3 md:gap-6 z-20'
        }
      >
        {/* Zone 1: Single Wordmark */}
        <span
          className={`font-bold tracking-tight whitespace-nowrap shrink-0 ${
            activeTab === 'game' ? 'text-[12px] text-[#eef1f7]' : 'text-[13.5px] text-[#1f222e]'
          }`}
        >
          Atelier Doll 3D
        </span>

        {/* Zone 2: Menu (Pause) button in Game mode, Studio Tabs in Editor mode */}
        {activeTab === 'game' ? (
          <button
            type="button"
            onClick={() => setGameMenuOpen((v) => !v)}
            className={`px-2.5 py-1 text-[10.5px] font-semibold rounded-md transition-colors flex items-center gap-1 border cursor-pointer ${
              gameMenuOpen
                ? 'bg-[#f4be6c]/85 border-[#f4be6c]/80 text-[#1c1d26]'
                : 'bg-[#141722]/40 border-white/18 text-white hover:bg-[#141722]/62'
            }`}
            aria-expanded={gameMenuOpen}
          >
            <Pause className="w-3 h-3" />
            <span>{t('Menu (Pause)', 'Menu')}</span>
          </button>
        ) : (
          <nav className="flex items-center gap-4 md:gap-5 overflow-x-auto">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setInspectorOpen(true);
                  }}
                  className={`py-2.5 text-[12px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-[#2f2a48] text-[#1c1d26]'
                      : 'border-transparent text-[#5e6375] hover:text-[#1c1d26]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        {/* Zone 3: Language Switcher + Mode-Appropriate Action */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className={`flex items-center p-0.5 rounded-md border ${
              activeTab === 'game'
                ? 'bg-[#141722]/36 border-white/14'
                : 'bg-[#d6dce6]/85 border-[#c0c8d6]'
            }`}
            role="group"
            aria-label={t('Language', 'Bahasa')}
          >
            <button
              type="button"
              onClick={() => setLang('id')}
              className={`px-1.5 py-0.5 text-[9.5px] font-semibold rounded transition-colors ${
                lang === 'id'
                  ? activeTab === 'game'
                    ? 'bg-[#cfd6e3]/80 text-[#1c1d26]'
                    : 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                  : activeTab === 'game'
                    ? 'text-[#dce1ec]/80 hover:text-[#eef1f7]'
                    : 'text-[#4f5466] hover:text-[#1f222e]'
              }`}
              title="Bahasa Indonesia"
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 py-0.5 text-[9.5px] font-semibold rounded transition-colors ${
                lang === 'en'
                  ? activeTab === 'game'
                    ? 'bg-[#cfd6e3]/80 text-[#1c1d26]'
                    : 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                  : activeTab === 'game'
                    ? 'text-[#dce1ec]/80 hover:text-[#eef1f7]'
                    : 'text-[#4f5466] hover:text-[#1f222e]'
              }`}
              title="English"
            >
              EN
            </button>
          </div>
          {activeTab !== 'game' && (
            <>
              <button
                type="button"
                onClick={toggleAppFullscreen}
                className="p-1.5 rounded-md bg-[#eceff5]/80 text-[#1c1d26] hover:bg-[#dfe4ee] transition-colors shrink-0"
                title={isAppFullscreen ? t('Exit Fullscreen', 'Keluar Layar Penuh') : t('Fullscreen Mode', 'Mode Layar Penuh')}
                aria-label={isAppFullscreen ? t('Exit Fullscreen', 'Keluar Layar Penuh') : t('Fullscreen Mode', 'Mode Layar Penuh')}
              >
                {isAppFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportGLB}
                className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#2f2a48]/90 text-white rounded-md hover:bg-[#3f385f] disabled:opacity-60 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Download className="w-3 h-3" />
                {isExporting ? t('Exporting...', 'Mengekspor...') : t('Export GLB', 'Ekspor GLB')}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Global Quiet Toast Feedback */}
      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1f2130] border border-white/10 text-white text-[12px] font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Standalone Cozy 3D Daily-Life Game (Clean, no character editing menus) */}
      {activeTab === 'game' && (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <BedroomGameView
            characterConfig={config}
            activeRoom={activeGameRoom}
            onChangeRoom={setActiveGameRoom}
            menuOpen={gameMenuOpen}
            onSetMenuOpen={setGameMenuOpen}
            onOpenStudio={() => {
              setGameMenuOpen(false);
              setActiveTab('body_face');
              setInspectorOpen(true);
            }}
          />
        </div>
      )}

      {/* Standalone OBJ / GLB AI Mesh Editor Workspace */}
      {activeTab === 'mesh_editor' && (
        <MeshEditorWorkspace
          onMountToCharacter={handleMountEditedMeshToCharacter}
          onNotify={showNotice}
        />
      )}

      {/* Main Split Workspace: Full 3D Viewport + Collapsible Right Inspector */}
      <div
        className={
          activeTab === 'mesh_editor' || activeTab === 'game'
            ? 'hidden'
            : 'flex-1 flex min-h-0 overflow-hidden'
        }
      >
        {/* 3D Viewport Area (100% Unobstructed Center) */}
        <main className="relative flex-1 min-w-0 h-full overflow-hidden">
          <Viewport3D
            ref={viewportRef}
            config={config}
            animationId={animationId}
            isPlaying={isPlaying && activeTab !== 'mesh_editor' && activeTab !== 'game'}
            animSpeed={animSpeed}
            projection={projection}
            showSkeleton={showSkeleton}
            showJointView={showJointView}
            jointViewMode={jointViewMode}
            selectedJoint={selectedJoint}
            onSelectJoint={handleSelectJointFrom3D}
            jointOverrides={jointOverrides}
            onUpdateJointOverride={handleUpdateJointOverride}
            hipsOffsetY={hipsOffsetY}
            enableJointGizmo={enableJointGizmo}
            showGrid={showGrid}
            turntableSpin={turntableSpin}
            headHairOnly={headHairOnly}
            customAttachments={customAttachments}
          />

          {/* Compact View Joint Mode Bar (top-right, visible only when View Joint is ON) */}
          {showJointView && (
            <div className="absolute top-2.5 right-2.5 z-20 bg-[#e3e7ee]/85 border border-[#c0c8d6]/80 rounded-lg shadow-sm p-1 flex items-center gap-1">
              <span className="text-[10px] font-semibold text-[#1f222e] px-1 whitespace-nowrap">
                {t('View Joint', 'Lihat Sendi')}
              </span>
              {(
                [
                  { id: 'overlay', label: t('Overlay', 'Tumpuk') },
                  { id: 'stickman', label: 'Stickman' },
                  { id: 'ghost', label: t('Ghost', 'Transparan') },
                ] as Array<{ id: JointViewMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setJointViewMode(m.id)}
                  className={`px-1.5 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap ${
                    jointViewMode === m.id
                      ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                      : 'text-[#3c4152] hover:bg-[#eef1f6]/75'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <div className="w-px h-3.5 bg-[#c0c8d6]/85 mx-0.5" />
              <button
                type="button"
                onClick={() => setEnableJointGizmo((g) => !g)}
                className={`px-1.5 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap ${
                  enableJointGizmo
                    ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                    : 'text-[#3c4152] hover:bg-[#eef1f6]/75'
                }`}
                title={t('Toggle 3D Rotation Gizmo on Selected Joint', 'Aktifkan/Matikan Gizmo Putar 3D')}
              >
                Gizmo
              </button>
              <button
                type="button"
                onClick={() => setShowJointView(false)}
                className="p-0.5 text-[#555a6c] hover:text-[#1f222e] rounded hover:bg-[#eef1f6]/75"
                title={t('Close View Joint', 'Tutup Lihat Sendi')}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Optional Reference Turnaround Sheet Comparison Card */}
          {showReference && (
            <div className="absolute top-2.5 left-2.5 z-20 w-52 bg-[#e3e7ee]/85 border border-[#c0c8d6]/80 rounded-lg shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-2 py-1 border-b border-[#ccd3df]/85">
                <span className="text-[10.5px] font-semibold text-[#1f222e]">
                  {t('Reference Compare', 'Referensi')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowReference(false)}
                  className="p-0.5 text-[#555a6c] hover:text-[#1f222e]"
                  aria-label={t('Close reference sheet', 'Tutup lembar referensi')}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="p-1.5 bg-[#d6dce6]/70">
                <img
                  src={REFERENCE_SHEETS[refSheetIdx].src}
                  alt={REFERENCE_SHEETS[refSheetIdx].label}
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-contain rounded bg-[#e8ebf2]/90"
                />
              </div>
              <div className="flex flex-wrap items-center gap-0.5 p-1 bg-[#e3e7ee]/80 border-t border-[#ccd3df]/85">
                {REFERENCE_SHEETS.map((sheet, idx) => (
                  <button
                    key={sheet.id}
                    type="button"
                    onClick={() => setRefSheetIdx(idx)}
                    className={`flex-1 min-w-[40px] py-0.5 text-[9.5px] font-medium rounded transition-colors ${
                      refSheetIdx === idx
                        ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                        : 'text-[#484d5e] hover:bg-[#eef1f6]/75'
                    }`}
                  >
                    {sheet.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Unified Compact Bottom Viewport Dock (Zero backdrop-blur over WebGL) */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 max-w-[96%] bg-[#e3e7ee]/82 border border-[#c0c8d6]/80 rounded-lg shadow-sm px-1.5 py-0.5 flex items-center gap-1.5 overflow-x-auto">
            {/* Camera View Presets */}
            <div className="flex items-center gap-0.5 shrink-0">
              <Camera className="w-3 h-3 text-[#5b6072] mr-0.5" />
              {cameraButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => handleCameraPreset(btn.id)}
                  className={`px-1.5 py-0.5 text-[10px] font-medium rounded transition-colors whitespace-nowrap ${
                    activeCamera === btn.id
                      ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                      : 'text-[#424758] hover:bg-[#eef1f6]/70'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="w-px h-3.5 bg-[#c5ccd9]/80 shrink-0" />

            {/* Perspective / Orthographic Toggle */}
            <div className="flex items-center gap-0.5 bg-[#d4dae5]/80 p-0.5 rounded shrink-0">
              <button
                type="button"
                onClick={() => setProjection('perspective')}
                className={`px-1.5 py-0.5 text-[10px] font-medium rounded whitespace-nowrap ${
                  projection === 'perspective'
                    ? 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                    : 'text-[#555a6c] hover:text-[#1f222e]'
                }`}
              >
                Persp
              </button>
              <button
                type="button"
                onClick={() => setProjection('orthographic')}
                className={`px-1.5 py-0.5 text-[10px] font-medium rounded whitespace-nowrap ${
                  projection === 'orthographic'
                    ? 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                    : 'text-[#555a6c] hover:text-[#1f222e]'
                }`}
              >
                Ortho
              </button>
            </div>

            <div className="w-px h-3.5 bg-[#c5ccd9]/80 shrink-0" />

            {/* Rig Animation Controls */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="p-1 rounded bg-[#d4dae5]/80 text-[#1f222e] hover:bg-[#eceff4]"
                title={isPlaying ? t('Pause Animation', 'Jeda Animasi') : t('Play Animation', 'Putar Animasi')}
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              <select
                value={activeSavedPoseId ? `saved:${activeSavedPoseId}` : animationId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.startsWith('saved:')) {
                    const id = val.slice(6);
                    const found = savedPoses.find((p) => p.id === id);
                    if (found) handleLoadSavedPose(found);
                  } else {
                    handleSelectAnimation(val as AnimationId);
                  }
                }}
                aria-label={t('Character Pose and Animation', 'Pose dan Animasi Karakter')}
                className="px-1.5 py-0.5 text-[10px] font-medium bg-[#eaedf3] border border-[#c5ccd9]/85 rounded text-[#1f222e] focus:outline-none focus:border-[#322d4c]"
              >
                {savedPoses.length > 0 && (
                  <optgroup label={t('Saved Poses', 'Pose Tersimpan')}>
                    {savedPoses.map((p) => (
                      <option key={p.id} value={`saved:${p.id}`}>
                        ★ {p.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label={t('Studio Poses', 'Pose Studio')}>
                  {poses.map((pose) => (
                    <option key={pose.id} value={pose.id}>
                      {pose.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t('Motion Animations', 'Animasi Gerakan')}>
                  {animations.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </optgroup>
              </select>
              <select
                value={animSpeed}
                onChange={(e) => setAnimSpeed(parseFloat(e.target.value))}
                aria-label={t('Animation Speed', 'Kecepatan Animasi')}
                className="px-1 py-0.5 text-[10px] font-mono-tabular bg-[#eaedf3] border border-[#c5ccd9]/85 rounded text-[#484d5e]"
              >
                <option value={0.5}>0.5x</option>
                <option value={1.0}>1.0x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </div>

            <div className="w-px h-3.5 bg-[#c5ccd9]/80 shrink-0" />

            {/* Studio Toggles */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !headHairOnly;
                  setHeadHairOnly(next);
                  if (next) {
                    setShowJointView(false);
                    setShowSkeleton(false);
                    setActiveCamera('face');
                    viewportRef.current?.setCameraView('face');
                  }
                }}
                className={`px-1.5 py-0.5 rounded transition-colors flex items-center gap-1 text-[10px] font-medium whitespace-nowrap ${
                  headHairOnly
                    ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                    : 'text-[#484d5e] hover:bg-[#eef1f6]/70'
                }`}
                title={t(
                  'Head & Hair Only View: Hide body, clothes, and face decals',
                  'Tampilan Kepala & Rambut Saja: Sembunyikan badan, pakaian, dan detail wajah',
                )}
              >
                <Scissors className="w-3 h-3" />
                {t('Head & Hair', 'Kepala & Rambut')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !showJointView;
                  setShowJointView(next);
                  if (next) setHeadHairOnly(false);
                }}
                className={`px-1.5 py-0.5 rounded transition-colors flex items-center gap-1 text-[10px] font-medium whitespace-nowrap ${
                  showJointView
                    ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                    : 'text-[#484d5e] hover:bg-[#eef1f6]/70'
                }`}
                title={t('View Joint: Stickman Dummy 13 Skeleton & Joint Dots', 'Lihat Sendi: Kerangka Stickman Dummy 13 & Titik Sendi')}
              >
                <Accessibility className="w-3 h-3" />
                {t('View Joint', 'Lihat Sendi')}
              </button>
              <button
                type="button"
                onClick={() => setShowSkeleton((s) => !s)}
                className={`p-1 rounded transition-colors ${
                  showSkeleton
                    ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                    : 'text-[#484d5e] hover:bg-[#eef1f6]/70'
                }`}
                title={t('Toggle Humanoid Skeleton Lines', 'Tampilkan Garis Tulang Humanoid')}
              >
                <Bone className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`p-1 rounded transition-colors ${
                  showGrid ? 'bg-[#322d4c]/90 text-[#eef1f7]' : 'text-[#484d5e] hover:bg-[#eef1f6]/70'
                }`}
                title={t('Toggle Studio Floor Grid', 'Tampilkan Grid Lantai Studio')}
              >
                <Grid3X3 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setTurntableSpin((s) => !s)}
                className={`p-1 rounded transition-colors ${
                  turntableSpin
                    ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                    : 'text-[#484d5e] hover:bg-[#eef1f6]/70'
                }`}
                title={t('Toggle 360° Turntable Spin', 'Putar Otomatis 360°')}
              >
                <RotateCw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setShowReference((r) => !r)}
                className={`p-1 rounded transition-colors ${
                  showReference
                    ? 'bg-[#322d4c]/90 text-[#eef1f7]'
                    : 'text-[#484d5e] hover:bg-[#eef1f6]/70'
                }`}
                title={t('Toggle Reference Sheet Compare', 'Bandingkan Lembar Referensi')}
              >
                <ImageIcon className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setInspectorOpen((o) => !o)}
                className="p-1 rounded text-[#484d5e] hover:bg-[#eef1f6]/70 transition-colors"
                title={inspectorOpen ? t('Hide Inspector (H)', 'Sembunyikan Panel (H)') : t('Show Inspector (H)', 'Tampilkan Panel (H)')}
              >
                {inspectorOpen ? (
                  <PanelRightClose className="w-3 h-3" />
                ) : (
                  <PanelRightOpen className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>
        </main>

        {/* Collapsible Right Studio Inspector */}
        {inspectorOpen && (
          <aside className="w-[348px] shrink-0 h-full bg-[#e3e7ee] border-l border-[#c5ccd9] flex flex-col overflow-hidden z-10">
            <div className="px-4 py-3 border-b border-[#cfd6e2] flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-[14px] font-semibold text-[#1f222e]">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h2>
                <p className="text-[11px] text-[#5e6375] mt-0.5">
                  {config.name} · {t('11 Body Modules · Humanoid Rig', '11 Modul Tubuh · Rig Humanoid')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                className="p-1.5 rounded-md text-[#555a6c] hover:text-[#1f222e] hover:bg-[#d5dbe6]"
                title={t('Collapse Inspector (H)', 'Tutup Panel (H)')}
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto studio-scroll px-4 py-3">
              {activeTab === 'body_face' && (
                <BodyFacePanel
                  config={config}
                  animationId={animationId}
                  onSelectAnimation={handleSelectAnimation}
                  onChange={setConfig}
                  onFocusFace={() => handleCameraPreset('face')}
                  onFocusFullBody={() => handleCameraPreset('front')}
                  showJointView={showJointView}
                  onToggleJointView={setShowJointView}
                  jointViewMode={jointViewMode}
                  onChangeJointViewMode={setJointViewMode}
                  enableJointGizmo={enableJointGizmo}
                  onToggleJointGizmo={setEnableJointGizmo}
                  selectedJoint={selectedJoint}
                  onSelectJoint={setSelectedJoint}
                  jointOverrides={jointOverrides}
                  onUpdateJointOverride={handleUpdateJointOverride}
                  onResetJoint={handleResetJoint}
                  onResetAllJoints={handleResetAllJoints}
                  hipsOffsetY={hipsOffsetY}
                  onChangeHipsOffsetY={setHipsOffsetY}
                  savedPoses={savedPoses}
                  activeSavedPoseId={activeSavedPoseId}
                  onSaveNewPose={handleSaveNewPose}
                  onUpdateSavedPose={handleUpdateSavedPose}
                  onLoadSavedPose={handleLoadSavedPose}
                  onRenameSavedPose={handleRenameSavedPose}
                  onDuplicateSavedPose={handleDuplicateSavedPose}
                  onDeleteSavedPose={handleDeleteSavedPose}
                  onStartNewPose={handleStartNewPose}
                  onExportPoses={handleExportPoses}
                  onImportPoses={handleImportPoses}
                  requestedSubTab={requestedBodySubTab}
                  onClearRequestedSubTab={clearRequestedBodySubTab}
                />
              )}
              {activeTab === 'hair' && (
                <HairPanel
                  config={config}
                  onChange={setConfig}
                  customAttachments={customAttachments}
                  onUploadCustomGLB={handleUploadCustomGLB}
                  onUpdateAttachment={handleUpdateAttachment}
                  onRemoveAttachment={handleRemoveAttachment}
                />
              )}
              {activeTab === 'wardrobe' && <WardrobePanel config={config} onChange={setConfig} />}
              {activeTab === 'materials' && <MaterialsPanel config={config} onChange={setConfig} />}
              {activeTab === 'assets' && (
                <AssetsLibraryPanel
                  config={config}
                  savedCharacters={savedCharacters}
                  customAttachments={customAttachments}
                  onRenameCharacter={(name) => setConfig((prev) => ({ ...prev, name }))}
                  onSaveCharacter={handleSaveCharacter}
                  onLoadCharacter={handleLoadCharacter}
                  onDuplicateCharacter={handleDuplicateCharacter}
                  onDeleteSaved={handleDeleteSaved}
                  onImportCharacterJSON={handleImportCharacterJSON}
                  onExportGLB={handleExportGLB}
                  onExportModularGLB={handleExportModularGLB}
                  onExportJSON={() => {
                    exportCharacterJSON(config);
                    showNotice(`Exported ${config.name}.json`);
                  }}
                  onExportPNG={handleExportPNG}
                  onApplyManifestAsset={handleApplyManifestAsset}
                  onUploadCustomGLB={handleUploadCustomGLB}
                  onUpdateAttachment={handleUpdateAttachment}
                  onRemoveAttachment={handleRemoveAttachment}
                  isExporting={isExporting}
                />
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
