import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Armchair,
  BedDouble,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Hand,
  Image as ImageIcon,
  Keyboard,
  LampDesk,
  Laptop,
  Moon,
  Move,
  Music,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CharacterConfig } from '../types/character';
import {
  BedroomInteractionMode,
  CharacterActivity,
  createDefaultPlacements,
  FURNITURE_CATALOG,
  FURNITURE_ORDER,
  FurnitureId,
  FurniturePlacement,
  PaintingArtId,
  ROOM_BOUNDS,
  SavedBedroomState,
  TimePresetId,
} from '../types/game';
import { createCharacterMaterials } from '../engine/materials';
import { applyBodyProportions, createHumanoidRig, HumanoidRig } from '../engine/skeleton';
import { populateModularBody } from '../engine/bodyBuilder';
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
import { updateRigAnimation } from '../engine/animator';
import { buildBedroomScene, BedroomSceneAssets } from '../engine/bedroomBuilder';
import { disposeGroupGeometries } from '../engine/geometryUtils';
import { playCozyChime, playLampSwitch, playSoftClick } from '../engine/gameAudio';
import { useLanguage } from '../i18n/LanguageContext';

const GAME_STORAGE_KEY = 'atelier_bedroom_game_v1';

interface BedroomGameViewProps {
  characterConfig: CharacterConfig;
  onOpenStudio: () => void;
}

function loadSavedBedroomState(): SavedBedroomState {
  const defaults = createDefaultPlacements();
  const fallback: SavedBedroomState = {
    placements: defaults,
    timeHours: 9.25,
    autoCycleTime: true,
    lampOn: false,
    paintingArt: 'nature',
    energy: 86,
    mood: 82,
    soundEnabled: true,
  };
  try {
    const raw = localStorage.getItem(GAME_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedBedroomState>;
    const mergedPlacements = { ...defaults };
    if (parsed.placements && typeof parsed.placements === 'object') {
      for (const id of FURNITURE_ORDER) {
        const p = parsed.placements[id];
        if (p && typeof p.x === 'number' && typeof p.y === 'number' && typeof p.z === 'number') {
          mergedPlacements[id] = {
            id,
            x: p.x,
            y: p.y,
            z: p.z,
            rotY: typeof p.rotY === 'number' ? p.rotY : 0,
          };
        }
      }
    }
    return {
      placements: mergedPlacements,
      timeHours: typeof parsed.timeHours === 'number' ? parsed.timeHours : fallback.timeHours,
      autoCycleTime: typeof parsed.autoCycleTime === 'boolean' ? parsed.autoCycleTime : true,
      lampOn: typeof parsed.lampOn === 'boolean' ? parsed.lampOn : false,
      paintingArt: parsed.paintingArt === 'cat' ? 'cat' : 'nature',
      energy: typeof parsed.energy === 'number' ? THREE.MathUtils.clamp(parsed.energy, 10, 100) : 86,
      mood: typeof parsed.mood === 'number' ? THREE.MathUtils.clamp(parsed.mood, 10, 100) : 82,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return fallback;
  }
}

function formatClock(hoursFloat: number): string {
  const wrapped = ((hoursFloat % 24) + 24) % 24;
  const h = Math.floor(wrapped);
  const m = Math.floor((wrapped - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getTimeLabel(hoursFloat: number, isId: boolean): string {
  const h = ((hoursFloat % 24) + 24) % 24;
  if (h >= 5 && h < 10) return isId ? 'Pagi' : 'Morning';
  if (h >= 10 && h < 15.5) return isId ? 'Siang' : 'Day';
  if (h >= 15.5 && h < 19) return isId ? 'Sore' : 'Sunset';
  return isId ? 'Malam' : 'Night';
}

function isPointOverDesk(x: number, z: number, desk: FurniturePlacement): boolean {
  const meta = FURNITURE_CATALOG.desk;
  const dx = x - desk.x;
  const dz = z - desk.z;
  const cos = Math.cos(-desk.rotY);
  const sin = Math.sin(-desk.rotY);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.abs(lx) <= meta.halfW - 0.04 && Math.abs(lz) <= meta.halfD - 0.02;
}

function localToWorldXZ(origin: FurniturePlacement, lx: number, lz: number): { x: number; z: number } {
  const cos = Math.cos(origin.rotY);
  const sin = Math.sin(origin.rotY);
  return {
    x: origin.x + lx * cos + lz * sin,
    z: origin.z - lx * sin + lz * cos,
  };
}

function createSleepZSprite(): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(255, 250, 235, 0.92)';
  ctx.font = 'bold 78px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Z', 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 });
  return new THREE.Sprite(mat);
}

export function BedroomGameView({ characterConfig, onOpenStudio }: BedroomGameViewProps) {
  const { lang, t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const initialStateRef = useRef<SavedBedroomState>(loadSavedBedroomState());

  const [mode, setMode] = useState<BedroomInteractionMode>('play');
  const [selectedFurniture, setSelectedFurniture] = useState<FurnitureId | null>(null);
  const [placements, setPlacements] = useState<Record<FurnitureId, FurniturePlacement>>(
    initialStateRef.current.placements,
  );
  const [activity, setActivity] = useState<CharacterActivity>('idle');
  const [contextTarget, setContextTarget] = useState<FurnitureId | null>(null);
  const [nearbyItem, setNearbyItem] = useState<FurnitureId | null>(null);
  const [showKeyGuide, setShowKeyGuide] = useState<boolean>(false);
  const [timeHours, setTimeHours] = useState<number>(initialStateRef.current.timeHours);
  const [autoCycleTime, setAutoCycleTime] = useState<boolean>(initialStateRef.current.autoCycleTime);
  const [lampOn, setLampOn] = useState<boolean>(initialStateRef.current.lampOn);
  const [paintingArt, setPaintingArt] = useState<PaintingArtId>(initialStateRef.current.paintingArt);
  const [energy, setEnergy] = useState<number>(initialStateRef.current.energy);
  const [mood, setMood] = useState<number>(initialStateRef.current.mood);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialStateRef.current.soundEnabled);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Refs synced cleanly for zero-restart 3D loop
  const stateRef = useRef({
    mode,
    selectedFurniture,
    placements,
    activity,
    timeHours,
    autoCycleTime,
    lampOn,
    paintingArt,
    energy,
    mood,
    soundEnabled,
  });
  stateRef.current.mode = mode;
  stateRef.current.selectedFurniture = selectedFurniture;
  stateRef.current.placements = placements;
  stateRef.current.activity = activity;
  stateRef.current.lampOn = lampOn;
  stateRef.current.paintingArt = paintingArt;
  stateRef.current.autoCycleTime = autoCycleTime;
  stateRef.current.soundEnabled = soundEnabled;

  // Mutable live clock & navigation refs inside animation loop
  const simRef = useRef({
    timeHours: initialStateRef.current.timeHours,
    energy: initialStateRef.current.energy,
    mood: initialStateRef.current.mood,
    charX: -0.2,
    charZ: 0.45,
    charY: 0,
    jumpVelY: 0,
    charYaw: 0,
    walkTarget: null as { x: number; z: number; then?: { act: CharacterActivity; item?: FurnitureId } } | null,
    activeAction: 'idle' as CharacterActivity,
    nearbyItem: null as FurnitureId | null,
    elapsed: 0,
    lastUiSync: 0,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const bedroomRef = useRef<BedroomSceneAssets | null>(null);
  const rigRef = useRef<HumanoidRig | null>(null);
  const charAnchorRef = useRef<THREE.Group | null>(null);
  const dragRef = useRef<{
    id: FurnitureId;
    plane: THREE.Plane;
    offset: THREE.Vector3;
    deskChildren: Array<{ id: FurnitureId; dx: number; dz: number }>;
  } | null>(null);

  const showToast = (msg: string) => {
    setStatusNote(msg);
  };

  useEffect(() => {
    if (!statusNote) return;
    const id = window.setTimeout(() => setStatusNote(null), 2200);
    return () => window.clearTimeout(id);
  }, [statusNote]);

  // Persist bedroom state gently whenever arrangements/settings change
  useEffect(() => {
    const saveObj: SavedBedroomState = {
      placements,
      timeHours: simRef.current.timeHours,
      autoCycleTime,
      lampOn,
      paintingArt,
      energy: simRef.current.energy,
      mood: simRef.current.mood,
      soundEnabled,
    };
    try {
      localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(saveObj));
    } catch {
      // Ignore storage quota issues quietly
    }
  }, [placements, autoCycleTime, lampOn, paintingArt, soundEnabled]);

  // Trigger quick manual emote / activity
  const triggerEmoteAction = (emote: CharacterActivity, labelMsg: string) => {
    const sim = simRef.current;
    // Step out cleanly if currently sitting or sleeping
    if (sim.activeAction === 'sleeping_bed' || sim.activeAction === 'sitting_bed') {
      const bedSpot = localToWorldXZ(stateRef.current.placements.bed, 0.08, 0.92);
      sim.charX = THREE.MathUtils.clamp(bedSpot.x, -3.2, 3.2);
      sim.charZ = THREE.MathUtils.clamp(bedSpot.z, -0.8, 0.95);
      sim.charYaw = stateRef.current.placements.bed.rotY;
    } else if (sim.activeAction === 'sitting_chair' || sim.activeAction === 'using_pc') {
      const ch = stateRef.current.placements.chair;
      const stepOut = localToWorldXZ(ch, 0.56, 0.1);
      sim.charX = THREE.MathUtils.clamp(stepOut.x, -3.2, 3.2);
      sim.charZ = THREE.MathUtils.clamp(stepOut.z, -0.8, 0.95);
    }
    sim.walkTarget = null;
    sim.activeAction = emote;
    setActivity(emote);
    playSoftClick(stateRef.current.soundEnabled);
    showToast(labelMsg);
  };

  const triggerJump = () => {
    const sim = simRef.current;
    if (sim.charY > 0.01) return;
    if (sim.activeAction === 'sleeping_bed' || sim.activeAction === 'sitting_bed') {
      const bedSpot = localToWorldXZ(stateRef.current.placements.bed, 0.08, 0.92);
      sim.charX = THREE.MathUtils.clamp(bedSpot.x, -3.2, 3.2);
      sim.charZ = THREE.MathUtils.clamp(bedSpot.z, -0.8, 0.95);
    } else if (sim.activeAction === 'sitting_chair' || sim.activeAction === 'using_pc') {
      const ch = stateRef.current.placements.chair;
      const stepOut = localToWorldXZ(ch, 0.56, 0.1);
      sim.charX = THREE.MathUtils.clamp(stepOut.x, -3.2, 3.2);
      sim.charZ = THREE.MathUtils.clamp(stepOut.z, -0.8, 0.95);
    }
    sim.walkTarget = null;
    sim.jumpVelY = 3.6;
    sim.activeAction = 'jumping';
    setActivity('jumping');
    playSoftClick(stateRef.current.soundEnabled);
  };

  const handleContextInteract = () => {
    const sim = simRef.current;
    const act = sim.activeAction;
    if (act === 'sitting_bed') {
      startWalkToActivity('sleeping_bed', 'bed');
      return;
    }
    if (act === 'sleeping_bed') {
      startWalkToActivity('idle');
      return;
    }
    if (act === 'sitting_chair') {
      sim.activeAction = 'using_pc';
      setActivity('using_pc');
      playSoftClick(stateRef.current.soundEnabled);
      showToast(t('Using Laptop', 'Menggunakan Laptop'));
      return;
    }
    if (act === 'using_pc') {
      startWalkToActivity('idle');
      return;
    }

    const near = sim.nearbyItem;
    if (!near) {
      triggerEmoteAction('waving', t('Waving', 'Melambai'));
      return;
    }
    if (near === 'bed') {
      startWalkToActivity('sitting_bed', 'bed');
    } else if (near === 'chair') {
      startWalkToActivity('sitting_chair', 'chair');
    } else if (near === 'pc') {
      startWalkToActivity('using_pc', 'chair');
    } else if (near === 'lamp') {
      toggleLamp();
    } else if (near === 'painting') {
      cyclePainting();
    } else if (near === 'alarm_clock') {
      applyTimePreset(sim.timeHours >= 19 || sim.timeHours < 6 ? 'morning' : 'night');
    } else if (near === 'plant') {
      triggerEmoteAction('waving', t('Caring for plant', 'Menyiram / Merawat Tanaman'));
    } else if (near === 'wardrobe') {
      triggerEmoteAction('stretching', t('Checking outfit', 'Melihat Pakaian di Lemari'));
    }
  };

  const cycleTimePreset = () => {
    const h = ((simRef.current.timeHours % 24) + 24) % 24;
    if (h >= 5 && h < 10) applyTimePreset('day');
    else if (h >= 10 && h < 15.5) applyTimePreset('sunset');
    else if (h >= 15.5 && h < 19) applyTimePreset('night');
    else applyTimePreset('morning');
  };

  // Keyboard shortcuts (WASD / Arrows movement, Shift run, Space jump, E interact, 1-7 activities, L/P/T/B/K)
  const keyActionsRef = useRef({
    handleContextInteract,
    triggerJump,
    triggerEmoteAction,
    startWalkToActivity: (_act: CharacterActivity, _id?: FurnitureId) => {},
    toggleLamp: () => {},
    cyclePainting: () => {},
    cycleTimePreset,
    rotateSelectedFurniture: () => {},
  });
  keyActionsRef.current.handleContextInteract = handleContextInteract;
  keyActionsRef.current.triggerJump = triggerJump;
  keyActionsRef.current.triggerEmoteAction = triggerEmoteAction;
  keyActionsRef.current.cycleTimePreset = cycleTimePreset;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      keysRef.current[code] = true;

      if (e.repeat) return;
      if (code === 'KeyH') {
        setDockOpen((v) => !v);
        return;
      }
      if (code === 'KeyK') {
        setShowKeyGuide((v) => !v);
        return;
      }
      if (code === 'KeyB') {
        setMode((m) => (m === 'play' ? 'decorate' : 'play'));
        setContextTarget(null);
        playSoftClick(stateRef.current.soundEnabled);
        return;
      }
      if (stateRef.current.mode === 'decorate') {
        if (code === 'KeyR') keyActionsRef.current.rotateSelectedFurniture();
        return;
      }

      if (code === 'Space') {
        e.preventDefault();
        keyActionsRef.current.triggerJump();
      } else if (code === 'KeyE') {
        keyActionsRef.current.handleContextInteract();
      } else if (code === 'KeyF' || code === 'Escape') {
        keyActionsRef.current.startWalkToActivity('idle');
      } else if (code === 'Digit1') {
        keyActionsRef.current.triggerEmoteAction('waving', lang === 'id' ? 'Melambai' : 'Waving');
      } else if (code === 'Digit2') {
        keyActionsRef.current.triggerEmoteAction('dancing', lang === 'id' ? 'Menari' : 'Dancing');
      } else if (code === 'Digit3') {
        keyActionsRef.current.triggerEmoteAction('stretching', lang === 'id' ? 'Peregangan / Ceria' : 'Stretch / Cheer');
      } else if (code === 'Digit4') {
        keyActionsRef.current.triggerEmoteAction('exercising', lang === 'id' ? 'Olahraga / Latihan' : 'Exercise / Form');
      } else if (code === 'Digit5') {
        keyActionsRef.current.startWalkToActivity('sitting_chair', 'chair');
      } else if (code === 'Digit6') {
        keyActionsRef.current.startWalkToActivity('sitting_bed', 'bed');
      } else if (code === 'Digit7') {
        keyActionsRef.current.startWalkToActivity('sleeping_bed', 'bed');
      } else if (code === 'KeyL') {
        keyActionsRef.current.toggleLamp();
      } else if (code === 'KeyP') {
        keyActionsRef.current.cyclePainting();
      } else if (code === 'KeyT') {
        keyActionsRef.current.cycleTimePreset();
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [lang]);

  // Command helpers shared by HUD buttons & 3D clicks
  const startWalkToActivity = (targetAct: CharacterActivity, furnitureId?: FurnitureId) => {
    const curPlacements = stateRef.current.placements;
    if (targetAct === 'idle') {
      simRef.current.walkTarget = null;
      simRef.current.activeAction = 'idle';
      // Gently step slightly in front if currently seated/sleeping
      if (stateRef.current.activity === 'sleeping_bed' || stateRef.current.activity === 'sitting_bed') {
        const bedSpot = localToWorldXZ(curPlacements.bed, 0.08, 0.92);
        simRef.current.charX = THREE.MathUtils.clamp(bedSpot.x, -3.2, 3.2);
        simRef.current.charZ = THREE.MathUtils.clamp(bedSpot.z, -0.8, 0.95);
        simRef.current.charYaw = curPlacements.bed.rotY;
      } else if (stateRef.current.activity === 'sitting_chair' || stateRef.current.activity === 'using_pc') {
        const ch = curPlacements.chair;
        const stepOut = localToWorldXZ(ch, 0.56, 0.1);
        simRef.current.charX = THREE.MathUtils.clamp(stepOut.x, -3.2, 3.2);
        simRef.current.charZ = THREE.MathUtils.clamp(stepOut.z, -0.8, 0.95);
      }
      setActivity('idle');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'sitting_chair' || targetAct === 'using_pc') {
      const ch = curPlacements.chair;
      const approach = localToWorldXZ(ch, 0, 0.48);
      simRef.current.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
        z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
        then: { act: targetAct, item: 'chair' },
      };
      simRef.current.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'sitting_bed' || targetAct === 'sleeping_bed') {
      const bed = curPlacements.bed;
      const approach = localToWorldXZ(bed, 0.08, 0.86);
      simRef.current.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
        z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
        then: { act: targetAct, item: furnitureId ?? 'bed' },
      };
      simRef.current.activeAction = 'walking';
      setActivity('walking');
      if (targetAct === 'sleeping_bed') {
        playCozyChime(stateRef.current.soundEnabled, true);
      } else {
        playSoftClick(stateRef.current.soundEnabled);
      }
    }
  };

  const applyTimePreset = (preset: TimePresetId) => {
    const target = preset === 'morning' ? 7.5 : preset === 'day' ? 12.5 : preset === 'sunset' ? 17.8 : 22.0;
    simRef.current.timeHours = target;
    setTimeHours(target);
    if (preset === 'night' && !lampOn) {
      setLampOn(true);
    }
    playCozyChime(soundEnabled, preset === 'night');
  };

  const toggleLamp = () => {
    setLampOn((prev) => {
      const next = !prev;
      playLampSwitch(stateRef.current.soundEnabled, next);
      showToast(next ? t('Lamp turned on', 'Lampu belajar dinyalakan') : t('Lamp turned off', 'Lampu belajar dimatikan'));
      return next;
    });
  };

  const cyclePainting = () => {
    setPaintingArt((prev) => {
      const next = prev === 'nature' ? 'cat' : 'nature';
      playSoftClick(stateRef.current.soundEnabled);
      showToast(
        next === 'nature'
          ? t('Painting: Coastal Meadow', 'Lukisan: Padang Pantai')
          : t('Painting: Sleepy Cat', 'Lukisan: Kucing Tidur'),
      );
      return next;
    });
  };

  const rotateSelectedFurniture = () => {
    if (!selectedFurniture) return;
    const meta = FURNITURE_CATALOG[selectedFurniture];
    if (!meta.rotatable) return;
    setPlacements((prev) => {
      const cur = prev[selectedFurniture];
      return {
        ...prev,
        [selectedFurniture]: {
          ...cur,
          rotY: cur.rotY + Math.PI / 2,
        },
      };
    });
    playSoftClick(soundEnabled);
  };

  const resetRoomLayout = () => {
    const fresh = createDefaultPlacements();
    setPlacements(fresh);
    setActivity('idle');
    simRef.current.activeAction = 'idle';
    simRef.current.walkTarget = null;
    simRef.current.charX = -0.2;
    simRef.current.charZ = 0.45;
    playSoftClick(soundEnabled);
    showToast(t('Room layout reset', 'Tata letak kamar dikembalikan'));
  };

  keyActionsRef.current.startWalkToActivity = startWalkToActivity;
  keyActionsRef.current.toggleLamp = toggleLamp;
  keyActionsRef.current.cyclePainting = cyclePainting;
  keyActionsRef.current.rotateSelectedFurniture = rotateSelectedFurniture;

  // Sync placements onto 3D groups smoothly
  useEffect(() => {
    const br = bedroomRef.current;
    if (!br) return;
    for (const id of FURNITURE_ORDER) {
      const p = placements[id];
      const grp = br.furnitureMap[id];
      if (!grp || !p) continue;
      grp.position.set(p.x, p.y, p.z);
      grp.rotation.set(0, p.rotY, 0);
    }
  }, [placements]);

  useEffect(() => {
    bedroomRef.current?.setLampState(lampOn);
  }, [lampOn]);

  useEffect(() => {
    bedroomRef.current?.setPaintingArt(paintingArt);
  }, [paintingArt]);

  // Mount Three.js Cozy Linear Bedroom Scene ONCE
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

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 1000, container.clientHeight || 640);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1d202b');
    scene.fog = new THREE.Fog('#1d202b', 10, 22);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 40);
    camera.position.set(0, 1.85, 5.55);
    camera.lookAt(0, 1.15, -0.35);

    // Day/Night dynamic lighting rig (<= 1 shadow caster)
    const hemiLight = new THREE.HemisphereLight('#d9ecff', '#a88464', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2da', 1.45);
    sunLight.position.set(2.8, 4.6, 4.2);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 16;
    sunLight.shadow.camera.left = -5;
    sunLight.shadow.camera.right = 5;
    sunLight.shadow.camera.top = 4;
    sunLight.shadow.camera.bottom = -2;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#cddcff', 0.35);
    fillLight.position.set(-4.0, 2.2, 2.8);
    scene.add(fillLight);

    // Build bedroom diorama & 2D window backdrop
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const bedroom = buildBedroomScene(maxAniso);
    bedroomRef.current = bedroom;
    scene.add(bedroom.roomGroup);

    // Apply initial placements, lamp, painting, and clock
    const init = initialStateRef.current;
    for (const id of FURNITURE_ORDER) {
      const p = init.placements[id];
      const grp = bedroom.furnitureMap[id];
      if (grp && p) {
        grp.position.set(p.x, p.y, p.z);
        grp.rotation.set(0, p.rotY, 0);
      }
    }
    bedroom.setLampState(init.lampOn);
    bedroom.setPaintingArt(init.paintingArt);
    bedroom.updateClocks(init.timeHours);

    // Build the exact customized 3D Character inside charAnchor group
    const charAnchor = new THREE.Group();
    charAnchor.name = 'GameCharacterAnchor';
    scene.add(charAnchor);
    charAnchorRef.current = charAnchor;

    const mats = createCharacterMaterials(characterConfig, maxAniso);
    const rig = createHumanoidRig();
    rigRef.current = rig;
    charAnchor.add(rig.root);

    const bodyType = characterConfig.bodyType ?? 'female';
    populateModularBody(rig, mats, bodyType, characterConfig.face);
    buildFaceEyes(rig, characterConfig.face, mats, bodyType);
    buildFaceEyebrows(rig, characterConfig.face, mats, bodyType);
    buildFaceNose(rig, characterConfig.face, mats, bodyType);
    buildFaceMouth(rig, characterConfig.face, mats, bodyType);
    buildHairTop(rig, characterConfig.hair, mats);
    buildHairFront(rig, characterConfig.hair, mats);
    buildHairSide(rig, 'left', characterConfig.hair, mats);
    buildHairSide(rig, 'right', characterConfig.hair, mats);
    buildHairBack(rig, characterConfig.hair, mats);
    buildHairAccessory(rig, characterConfig.hair, mats);
    buildTopClothing(rig, characterConfig.clothing, mats, bodyType, characterConfig.proportions);
    buildBottomClothing(rig, characterConfig.clothing, mats, bodyType);
    buildShoes(rig, characterConfig.clothing, mats, bodyType);
    applyBodyProportions(rig, characterConfig.proportions, bodyType);

    // Floating cozy "Z" sleep particles above bed pillow
    const sleepZs: THREE.Sprite[] = [createSleepZSprite(), createSleepZSprite(), createSleepZSprite()];
    sleepZs.forEach((s) => {
      s.visible = false;
      scene.add(s);
    });

    // Raycasting for clicking furniture, walking on floor, and dragging items in Decorate mode
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const tmpHit = new THREE.Vector3();
    let downX = 0;
    let downY = 0;

    const updateNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(bedroom.pickableHitboxes, false);
      const hitId = hits[0]?.object.userData.furnitureId as FurnitureId | undefined;

      if (stateRef.current.mode === 'decorate') {
        if (!hitId) {
          setSelectedFurniture(null);
          return;
        }
        setSelectedFurniture(hitId);
        const curPlacements = stateRef.current.placements;
        const p = curPlacements[hitId];
        const meta = FURNITURE_CATALOG[hitId];

        const plane =
          meta.surface === 'wall'
            ? new THREE.Plane(new THREE.Vector3(0, 0, 1), -(ROOM_BOUNDS.wallZ + 0.04))
            : new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y);

        raycaster.ray.intersectPlane(plane, tmpHit);
        const offset = new THREE.Vector3(p.x - tmpHit.x, p.y - tmpHit.y, p.z - tmpHit.z);

        // If moving the desk, bring along any tabletop items currently sitting on it!
        const deskChildren: Array<{ id: FurnitureId; dx: number; dz: number }> = [];
        if (hitId === 'desk') {
          for (const cid of ['lamp', 'pc', 'alarm_clock'] as FurnitureId[]) {
            const cp = curPlacements[cid];
            if (Math.abs(cp.y - ROOM_BOUNDS.deskTopY) < 0.05 && isPointOverDesk(cp.x, cp.z, p)) {
              deskChildren.push({ id: cid, dx: cp.x - p.x, dz: cp.z - p.z });
            }
          }
        }
        dragRef.current = { id: hitId, plane, offset, deskChildren };
        renderer.domElement.style.cursor = 'grabbing';
        playSoftClick(stateRef.current.soundEnabled);
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);

      const drag = dragRef.current;
      if (drag && stateRef.current.mode === 'decorate') {
        const meta = FURNITURE_CATALOG[drag.id];
        if (!raycaster.ray.intersectPlane(drag.plane, tmpHit)) return;
        const rawX = tmpHit.x + drag.offset.x;
        const rawY = tmpHit.y + drag.offset.y;
        const rawZ = tmpHit.z + drag.offset.z;

        const nextX = THREE.MathUtils.clamp(
          rawX,
          ROOM_BOUNDS.minX + meta.halfW * 0.65,
          ROOM_BOUNDS.maxX - meta.halfW * 0.65,
        );

        setPlacements((prev) => {
          const cur = prev[drag.id];
          if (meta.surface === 'wall') {
            return {
              ...prev,
              [drag.id]: {
                ...cur,
                x: Number(nextX.toFixed(3)),
                y: Number(THREE.MathUtils.clamp(rawY, 0.95, 2.75).toFixed(3)),
                z: ROOM_BOUNDS.wallZ + 0.04,
              },
            };
          }

          const nextZ = THREE.MathUtils.clamp(
            rawZ,
            ROOM_BOUNDS.minZ + meta.halfD * 0.65,
            ROOM_BOUNDS.maxZ - meta.halfD * 0.55,
          );

          // Auto-snap tabletop items onto desk surface when dragged over desk footprint
          let nextY = 0;
          if (meta.surface === 'tabletop') {
            nextY = isPointOverDesk(nextX, nextZ, prev.desk) ? ROOM_BOUNDS.deskTopY : 0;
          }

          const updated: Record<FurnitureId, FurniturePlacement> = {
            ...prev,
            [drag.id]: {
              ...cur,
              x: Number(nextX.toFixed(3)),
              y: nextY,
              z: Number(nextZ.toFixed(3)),
            },
          };

          if (drag.id === 'desk' && drag.deskChildren.length > 0) {
            for (const ch of drag.deskChildren) {
              updated[ch.id] = {
                ...prev[ch.id],
                x: Number((nextX + ch.dx).toFixed(3)),
                z: Number((nextZ + ch.dz).toFixed(3)),
                y: ROOM_BOUNDS.deskTopY,
              };
            }
          }
          return updated;
        });
        return;
      }

      const hits = raycaster.intersectObjects(bedroom.pickableHitboxes, false);
      if (hits.length > 0) {
        renderer.domElement.style.cursor = stateRef.current.mode === 'decorate' ? 'grab' : 'pointer';
      } else {
        renderer.domElement.style.cursor = stateRef.current.mode === 'play' ? 'default' : 'default';
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      if (dragRef.current) {
        dragRef.current = null;
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
      if (stateRef.current.mode !== 'play') return;

      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(bedroom.pickableHitboxes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.furnitureId as FurnitureId | undefined;
        if (!hitId) return;
        setContextTarget(hitId);
        if (hitId === 'lamp') {
          toggleLamp();
        } else if (hitId === 'painting') {
          cyclePainting();
        } else if (hitId === 'chair') {
          startWalkToActivity('sitting_chair', 'chair');
        } else if (hitId === 'pc') {
          startWalkToActivity('using_pc', 'chair');
        } else if (hitId === 'bed') {
          startWalkToActivity('sitting_bed', 'bed');
        } else if (hitId === 'alarm_clock') {
          applyTimePreset(simRef.current.timeHours >= 19 || simRef.current.timeHours < 6 ? 'morning' : 'night');
        } else {
          playSoftClick(stateRef.current.soundEnabled);
        }
        return;
      }

      // Clicking open floor walks character right there
      const fHits = raycaster.intersectObject(bedroom.floorHitbox, false);
      if (fHits.length > 0) {
        const pt = fHits[0].point;
        setContextTarget(null);
        simRef.current.walkTarget = {
          x: THREE.MathUtils.clamp(pt.x, -3.35, 3.35),
          z: THREE.MathUtils.clamp(pt.z, -0.85, 1.0),
        };
        simRef.current.activeAction = 'walking';
        setActivity('walking');
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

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
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const sim = simRef.current;
      sim.elapsed += dt;

      // Advance in-game clock (faster gently while sleeping!)
      if (stateRef.current.autoCycleTime || sim.activeAction === 'sleeping_bed') {
        const rate = sim.activeAction === 'sleeping_bed' ? 1.1 : 0.085;
        sim.timeHours = (sim.timeHours + dt * rate) % 24;
      }

      // Update Daily Energy & Mood meters smoothly
      if (sim.activeAction === 'sleeping_bed') {
        sim.energy = Math.min(100, sim.energy + dt * 9.5);
        sim.mood = Math.min(100, sim.mood + dt * 2.2);
      } else if (sim.activeAction === 'sitting_bed') {
        sim.energy = Math.min(100, sim.energy + dt * 2.4);
        sim.mood = Math.min(100, sim.mood + dt * 1.4);
      } else if (sim.activeAction === 'using_pc') {
        sim.energy = Math.max(8, sim.energy - dt * 1.2);
        sim.mood = Math.min(100, sim.mood + dt * 3.1);
      } else if (sim.activeAction === 'sitting_chair') {
        sim.energy = Math.min(100, sim.energy + dt * 1.6);
      } else if (sim.activeAction === 'dancing' || sim.activeAction === 'waving' || sim.activeAction === 'stretching') {
        sim.energy = Math.max(8, sim.energy - dt * 1.0);
        sim.mood = Math.min(100, sim.mood + dt * 3.4);
      } else if (sim.activeAction === 'exercising') {
        sim.energy = Math.max(8, sim.energy - dt * 2.3);
        sim.mood = Math.min(100, sim.mood + dt * 2.8);
      } else if (sim.activeAction === 'running') {
        sim.energy = Math.max(8, sim.energy - dt * 1.6);
        sim.mood = Math.min(100, sim.mood + dt * 0.8);
      } else if (sim.activeAction === 'walking') {
        sim.energy = Math.max(8, sim.energy - dt * 0.6);
      }

      // Jump gravity arc physics
      if (sim.charY > 0 || sim.jumpVelY > 0) {
        sim.charY += sim.jumpVelY * dt;
        sim.jumpVelY -= 11.5 * dt;
        if (sim.charY <= 0) {
          sim.charY = 0;
          sim.jumpVelY = 0;
          if (sim.activeAction === 'jumping') {
            sim.activeAction = 'idle';
            setActivity('idle');
          }
        }
      }

      // Keyboard movement in Play mode (Shift to run!)
      const ks = keysRef.current;
      let moveX = 0;
      let moveZ = 0;
      const isRunningKey = Boolean(ks.ShiftLeft || ks.ShiftRight);
      if (stateRef.current.mode === 'play') {
        if (ks.KeyA || ks.ArrowLeft) moveX -= 1;
        if (ks.KeyD || ks.ArrowRight) moveX += 1;
        if (ks.KeyW || ks.ArrowUp) moveZ -= 1;
        if (ks.KeyS || ks.ArrowDown) moveZ += 1;
      }

      if (moveX !== 0 || moveZ !== 0) {
        // Cancel auto walk/sit/emote if user walks manually
        const nextMoveAct: CharacterActivity =
          sim.charY > 0.01 ? 'jumping' : isRunningKey ? 'running' : 'walking';
        if (sim.activeAction !== nextMoveAct) {
          if (sim.activeAction === 'sleeping_bed' || sim.activeAction === 'sitting_bed') {
            const bedSpot = localToWorldXZ(stateRef.current.placements.bed, 0.08, 0.92);
            sim.charX = bedSpot.x;
            sim.charZ = bedSpot.z;
          }
          setActivity(nextMoveAct);
        }
        sim.walkTarget = null;
        sim.activeAction = nextMoveAct;
        const len = Math.hypot(moveX, moveZ);
        const speed = isRunningKey ? 2.95 : 1.72;
        sim.charX = THREE.MathUtils.clamp(sim.charX + (moveX / len) * speed * dt, -3.35, 3.35);
        sim.charZ = THREE.MathUtils.clamp(sim.charZ + (moveZ / len) * speed * dt, -0.82, 1.0);
        const targetYaw = Math.atan2(moveX, moveZ);
        let diff = targetYaw - sim.charYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        sim.charYaw += diff * Math.min(1, dt * 12);
      } else if (sim.walkTarget) {
        const dx = sim.walkTarget.x - sim.charX;
        const dz = sim.walkTarget.z - sim.charZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.08) {
          const then = sim.walkTarget.then;
          sim.walkTarget = null;
          if (then) {
            sim.activeAction = then.act;
            setActivity(then.act);
          } else {
            sim.activeAction = 'idle';
            setActivity('idle');
          }
        } else {
          sim.activeAction = 'walking';
          const speed = 1.85;
          sim.charX += (dx / dist) * Math.min(dist, speed * dt);
          sim.charZ += (dz / dist) * Math.min(dist, speed * dt);
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - sim.charYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          sim.charYaw += diff * Math.min(1, dt * 11);
        }
      } else if (sim.activeAction === 'walking' || sim.activeAction === 'running') {
        sim.activeAction = 'idle';
        setActivity('idle');
      }

      // Compute nearest interactive item for [E] prompt
      const curPlacementsForNear = stateRef.current.placements;
      let bestNear: FurnitureId | null = null;
      let bestDist = 1.28;
      for (const id of ['bed', 'chair', 'pc', 'lamp', 'painting', 'alarm_clock', 'plant', 'wardrobe'] as FurnitureId[]) {
        const p = curPlacementsForNear[id];
        const d = Math.hypot(p.x - sim.charX, p.z - sim.charZ);
        if (d < bestDist) {
          bestDist = d;
          bestNear = id;
        }
      }
      if (bestNear !== sim.nearbyItem) {
        sim.nearbyItem = bestNear;
        setNearbyItem(bestNear);
      }

      // Apply character anchor & pose matching current daily activity
      const curPlacements = curPlacementsForNear;
      const act = sim.activeAction;
      let targetEyeOpen = true;

      if (act === 'sleeping_bed') {
        const bed = curPlacements.bed;
        const posXZ = localToWorldXZ(bed, -0.06, 0.0);
        charAnchor.position.set(posXZ.x, ROOM_BOUNDS.bedMattressTopY + 0.115, posXZ.z);
        charAnchor.rotation.set(0, bed.rotY + Math.PI / 2, 0);
        rig.root.position.set(0, 0, 0.83);
        rig.root.rotation.set(-Math.PI / 2, 0, 0);
        updateRigAnimation(rig, 'pose_side_neutral', sim.elapsed, dt, 12);
        // Subtle peaceful sleeping breathing
        rig.chest.rotation.x += Math.sin(sim.elapsed * 1.45) * 0.035;
        rig.leftUpperArm.rotation.z = 0.24;
        rig.rightUpperArm.rotation.z = -0.24;
        rig.leftLowerArm.rotation.x = -0.35;
        rig.rightLowerArm.rotation.x = -0.35;
        targetEyeOpen = false;
      } else if (act === 'sitting_bed') {
        const bed = curPlacements.bed;
        const posXZ = localToWorldXZ(bed, 0.08, 0.56);
        charAnchor.position.set(posXZ.x, 0.02, posXZ.z);
        charAnchor.rotation.set(0, bed.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'pose_relaxed_sit', sim.elapsed, dt, 11);
      } else if (act === 'sitting_chair' || act === 'using_pc') {
        const ch = curPlacements.chair;
        const posXZ = localToWorldXZ(ch, 0, 0.05);
        charAnchor.position.set(posXZ.x, 0.0, posXZ.z);
        charAnchor.rotation.set(0, ch.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'sitting', sim.elapsed, dt, 11);
        if (act === 'using_pc') {
          const typeOsc = Math.sin(sim.elapsed * 10);
          rig.leftUpperArm.rotation.set(-0.72, 0.16, 0.18);
          rig.rightUpperArm.rotation.set(-0.72, -0.16, -0.18);
          rig.leftLowerArm.rotation.set(-0.78 + typeOsc * 0.06, 0, 0);
          rig.rightLowerArm.rotation.set(-0.78 - typeOsc * 0.06, 0, 0);
          rig.head.rotation.x = 0.22;
        }
      } else {
        charAnchor.position.set(sim.charX, sim.charY, sim.charZ);
        charAnchor.rotation.set(0, sim.charYaw, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        const rigAnim =
          act === 'running'
            ? 'running'
            : act === 'walking'
              ? 'walking'
              : act === 'jumping'
                ? 'jumping'
                : act === 'waving'
                  ? 'waving'
                  : act === 'dancing'
                    ? 'dancing'
                    : act === 'stretching'
                      ? 'pose_cheerful'
                      : act === 'exercising'
                        ? 'kungfu_combo'
                        : 'idle';
        updateRigAnimation(rig, rigAnim, sim.elapsed * 1.15, dt, 11);
      }

      // Close eyes while sleeping, natural gentle blink when awake
      let blinkScaleY = 1.0;
      if (!targetEyeOpen) {
        blinkScaleY = 0.05;
      } else {
        const cycle = sim.elapsed % 4.0;
        if (cycle > 3.78) {
          const bt = (cycle - 3.78) / 0.22;
          blinkScaleY = Math.max(0.05, Math.abs(Math.cos(bt * Math.PI)));
        }
      }
      rig.slots.faceEyes.children.forEach((eyeObj) => {
        eyeObj.scale.y = blinkScaleY;
      });
      updateWindSkirts(rig, sim.elapsed);

      // Gentle Z z z rising particles when sleeping
      const bed = curPlacements.bed;
      const headXZ = localToWorldXZ(bed, -0.68, 0.0);
      sleepZs.forEach((spr, idx) => {
        if (act === 'sleeping_bed') {
          spr.visible = true;
          const phase = (sim.elapsed * 0.55 + idx * 0.33) % 1;
          spr.position.set(
            headXZ.x + Math.sin(phase * Math.PI * 2 + idx) * 0.10 + phase * 0.16,
            ROOM_BOUNDS.bedMattressTopY + 0.35 + phase * 0.72,
            headXZ.z + 0.12,
          );
          const sc = 0.14 + phase * 0.14;
          spr.scale.set(sc, sc, 1);
          spr.material.opacity = Math.sin(phase * Math.PI) * 0.9;
        } else {
          spr.visible = false;
        }
      });

      // Gentle breeze sway on potted plant foliage
      bedroom.plantFoliage.rotation.z = Math.sin(sim.elapsed * 1.3) * 0.025;

      // Dynamic Day/Night lighting, window 2D scenery parallax, clock hands & laptop screen!
      const h = ((sim.timeHours % 24) + 24) % 24;
      let nightFactor = 0;
      if (h >= 16 && h < 20) nightFactor = THREE.MathUtils.smoothstep(h, 16, 20);
      else if (h >= 20 || h < 5) nightFactor = 1;
      else if (h >= 5 && h < 8) nightFactor = 1 - THREE.MathUtils.smoothstep(h, 5, 8);
      const duskPeak = Math.max(
        Math.exp(-Math.pow((h - 17.8) / 1.35, 2)),
        Math.exp(-Math.pow((h - 6.3) / 1.15, 2)),
      );

      // Linear side-scrolling camera gently follows character & zooms slightly back in Decorate mode
      const targetCamX =
        stateRef.current.mode === 'decorate'
          ? 0
          : THREE.MathUtils.clamp(charAnchor.position.x * 0.40, -1.25, 1.25);
      const targetCamZ = stateRef.current.mode === 'decorate' ? 6.65 : 5.45;
      const targetCamY = stateRef.current.mode === 'decorate' ? 2.15 : 1.78;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.5, dt);
      camera.lookAt(camera.position.x * 0.72, 1.12, -0.35);

      bedroom.setWindowDayNight(h, camera.position.x);
      bedroom.updateClocks(h);
      bedroom.updateScreenGlow(nightFactor, act === 'using_pc', sim.elapsed);

      // Adjust room lighting mood between bright morning, golden sunset, and cozy night
      sunLight.intensity = THREE.MathUtils.lerp(1.48, 0.24, nightFactor);
      sunLight.color.set(
        duskPeak > 0.35 ? '#ffa96c' : nightFactor > 0.65 ? '#7a92cc' : '#fff2dc',
      );
      hemiLight.intensity = THREE.MathUtils.lerp(0.86, stateRef.current.lampOn ? 0.36 : 0.20, nightFactor);
      hemiLight.color.set(nightFactor > 0.6 ? '#4f6294' : duskPeak > 0.35 ? '#ffd4b0' : '#d9ecff');
      fillLight.intensity = THREE.MathUtils.lerp(0.35, 0.14, nightFactor);
      const bgCol = new THREE.Color('#272b38').lerp(new THREE.Color('#10131e'), nightFactor);
      scene.background = bgCol;
      if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(bgCol);

      // Show golden selection ring under selected furniture in Decorate mode
      const selId = stateRef.current.mode === 'decorate' ? stateRef.current.selectedFurniture : null;
      if (selId && curPlacements[selId]) {
        const sp = curPlacements[selId];
        const meta = FURNITURE_CATALOG[selId];
        if (meta.surface === 'wall') {
          bedroom.selectionRing.visible = false;
        } else {
          bedroom.selectionRing.visible = true;
          bedroom.selectionRing.position.set(sp.x, sp.y + 0.016, sp.z);
          const sc = Math.max(meta.halfW, meta.halfD) * 1.45;
          bedroom.selectionRing.scale.set(sc, sc, 1);
        }
      } else {
        bedroom.selectionRing.visible = false;
      }

      // Periodically sync clock & meters to React HUD (~5 Hz max)
      if (now - sim.lastUiSync > 240) {
        sim.lastUiSync = now;
        setTimeHours(sim.timeHours);
        setEnergy(Math.round(sim.energy));
        setMood(Math.round(sim.mood));
      }

      renderer.render(scene, camera);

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
      window.removeEventListener('pointerup', handlePointerUp);
      sleepZs.forEach((s) => {
        s.material.map?.dispose();
        s.material.dispose();
      });
      bedroom.dispose();
      mats.dispose();
      disposeGroupGeometries(rig.root);
      envTarget.dispose();
      renderer.dispose();
    };
  }, [characterConfig]);

  const isNight = timeHours >= 19 || timeHours < 5.5;
  const selectedMeta = selectedFurniture ? FURNITURE_CATALOG[selectedFurniture] : null;

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden bg-[#161923] select-none">
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Minimal Status HUD (Clock + Energy/Mood, solid dark backing, no blur over WebGL) */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-4 px-4 py-2.5 rounded-xl bg-[#1a1d28]/92 border border-white/12 text-white shadow-lg">
        <div className="flex items-center gap-2 pr-3 border-r border-white/12">
          {isNight ? (
            <Moon className="w-4 h-4 text-[#b7c7ff]" />
          ) : (
            <Sun className="w-4 h-4 text-[#ffd27a]" />
          )}
          <div>
            <div className="text-[16px] font-bold font-mono-tabular leading-none">
              {formatClock(timeHours)}
            </div>
            <div className="text-[11px] text-[#aeb6cb] mt-0.5 leading-none">
              {getTimeLabel(timeHours, lang === 'id')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 text-[11px]">
          <div className="w-24">
            <div className="flex justify-between text-[#c6cce0] mb-1">
              <span>{t('Energy', 'Energi')}</span>
              <span className="font-mono-tabular">{Math.round(energy)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6ec89c] transition-all duration-200"
                style={{ width: `${Math.round(energy)}%` }}
              />
            </div>
          </div>

          <div className="w-24">
            <div className="flex justify-between text-[#c6cce0] mb-1">
              <span>{t('Mood', 'Suasana')}</span>
              <span className="font-mono-tabular">{Math.round(mood)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#f4be6c] transition-all duration-200"
                style={{ width: `${Math.round(mood)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top-Right Compact Controls: Time Cycle, Decorate Mode & Edit Character */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <div className="flex items-center p-1 rounded-xl bg-[#1a1d28]/92 border border-white/12 shadow-lg">
          <button
            type="button"
            onClick={() => applyTimePreset('morning')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
              timeHours >= 5 && timeHours < 10 ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'
            }`}
            title={t('Morning', 'Pagi')}
          >
            <Sunrise className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Morning', 'Pagi')}</span>
          </button>
          <button
            type="button"
            onClick={() => applyTimePreset('day')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
              timeHours >= 10 && timeHours < 15.5 ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'
            }`}
            title={t('Day', 'Siang')}
          >
            <Sun className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Day', 'Siang')}</span>
          </button>
          <button
            type="button"
            onClick={() => applyTimePreset('sunset')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
              timeHours >= 15.5 && timeHours < 19 ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'
            }`}
            title={t('Sunset', 'Sore')}
          >
            <Sunset className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Sunset', 'Sore')}</span>
          </button>
          <button
            type="button"
            onClick={() => applyTimePreset('night')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
              isNight ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'
            }`}
            title={t('Night', 'Malam')}
          >
            <Moon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Night', 'Malam')}</span>
          </button>
          <div className="w-px h-4 bg-white/12 mx-1" />
          <button
            type="button"
            onClick={() => setAutoCycleTime((v) => !v)}
            className="p-1.5 rounded-lg text-[#c8cfe2] hover:bg-white/12"
            title={autoCycleTime ? t('Pause Day/Night Cycle', 'Jeda Pergantian Waktu') : t('Resume Day/Night Cycle', 'Jalankan Waktu Otomatis')}
          >
            {autoCycleTime ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-1.5 rounded-lg text-[#c8cfe2] hover:bg-white/12"
            title={soundEnabled ? t('Mute Sound', 'Bisukan Suara') : t('Enable Sound', 'Aktifkan Suara')}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === 'play' ? 'decorate' : 'play'));
            setContextTarget(null);
            playSoftClick(soundEnabled);
          }}
          className={`px-3 py-2 rounded-xl text-[12px] font-semibold flex items-center gap-1.5 border shadow-lg transition-colors whitespace-nowrap shrink-0 ${
            mode === 'decorate'
              ? 'bg-[#f59e0b] text-[#1c1d26] border-[#f59e0b]'
              : 'bg-[#1a1d28]/92 text-white border-white/12 hover:bg-[#272b3b]'
          }`}
        >
          <Move className="w-3.5 h-3.5" />
          {mode === 'decorate' ? t('Done Moving', 'Selesai Atur') : t('Arrange Room', 'Atur Kamar')}
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          className="px-3 py-2 rounded-xl text-[12px] font-semibold bg-[#f8f9fb] text-[#1c1d26] border border-[#d6dce7] hover:bg-white shadow-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Palette className="w-3.5 h-3.5" />
          {t('Edit Character', 'Edit Karakter')}
        </button>
      </div>

      {/* Subtle Transient Toast Feedback */}
      {statusNote && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-lg bg-[#1a1d28]/95 border border-white/12 text-white text-[12px] font-medium shadow-md">
          {statusNote}
        </div>
      )}

      {/* Contextual Proximity [E] Prompt or Bed Action Strip */}
      {mode === 'play' && contextTarget === 'bed' ? (
        <div className="absolute bottom-[98px] left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1a1d28]/95 border border-white/14 shadow-lg text-white">
          <span className="text-[11px] text-[#b5bdd3] pr-1">{t('Bed:', 'Tempat Tidur:')}</span>
          <button
            type="button"
            onClick={() => {
              startWalkToActivity('sitting_bed', 'bed');
              setContextTarget(null);
            }}
            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white/12 hover:bg-white/20"
          >
            {t('Sit on Edge', 'Duduk di Tepi')}
          </button>
          <button
            type="button"
            onClick={() => {
              startWalkToActivity('sleeping_bed', 'bed');
              setContextTarget(null);
            }}
            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#7c9cf5] text-[#141724] hover:bg-[#95b0f8]"
          >
            {t('Sleep', 'Tidur')}
          </button>
        </div>
      ) : (
        mode === 'play' &&
        (nearbyItem || activity === 'sitting_bed' || activity === 'sleeping_bed' || activity === 'sitting_chair' || activity === 'using_pc') && (
          <button
            type="button"
            onClick={handleContextInteract}
            className="absolute bottom-[98px] left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1a1d28]/94 border border-white/14 shadow-lg text-white text-[11px] hover:bg-[#25293a] transition-colors"
          >
            <span className="px-1.5 py-0.5 rounded bg-[#f4be6c] text-[#1c1d26] font-mono font-bold text-[10px]">
              E
            </span>
            <span className="font-medium">
              {activity === 'sitting_bed'
                ? t('Sleep on Bed', 'Tidur di Kasur')
                : activity === 'sleeping_bed'
                  ? t('Wake Up', 'Bangun dari Kasur')
                  : activity === 'sitting_chair'
                    ? t('Use Laptop', 'Pakai Laptop')
                    : activity === 'using_pc'
                      ? t('Stand Up', 'Berdiri')
                      : nearbyItem === 'bed'
                        ? t('Sit on Bed Edge', 'Duduk di Tepi Kasur')
                        : nearbyItem === 'chair'
                          ? t('Sit on Chair', 'Duduk di Kursi')
                          : nearbyItem === 'pc'
                            ? t('Use Laptop', 'Pakai Laptop')
                            : nearbyItem === 'lamp'
                              ? lampOn
                                ? t('Turn Off Lamp', 'Matikan Lampu')
                                : t('Turn On Lamp', 'Nyalakan Lampu')
                              : nearbyItem === 'painting'
                                ? t('Swap Painting', 'Ganti Lukisan')
                                : nearbyItem === 'alarm_clock'
                                  ? t('Toggle Day / Night', 'Ganti Siang / Malam')
                                  : nearbyItem === 'plant'
                                    ? t('Tend Plant', 'Rawat Tanaman')
                                    : t('Check Wardrobe', 'Lihat Lemari')}
            </span>
          </button>
        )
      )}

      {/* Optional Compact Keyboard Guide Card (toggle with K) */}
      {showKeyGuide && (
        <div className="absolute top-20 left-4 z-20 w-72 rounded-xl bg-[#1a1d28]/96 border border-white/14 shadow-xl p-3.5 text-white text-[11px]">
          <div className="flex items-center justify-between mb-2.5 pb-1.5 border-b border-white/12">
            <span className="font-semibold flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-[#f4be6c]" />
              {t('Keyboard Controls', 'Kontrol Keyboard')}
            </span>
            <button
              type="button"
              onClick={() => setShowKeyGuide(false)}
              className="p-0.5 text-[#aeb6cb] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1.5">
            {[
              ['WASD / Panah', t('Walk around room', 'Jalan keliling kamar')],
              ['Shift + Gerak', t('Run faster', 'Berlari lebih cepat')],
              ['Space', t('Jump', 'Melompat')],
              ['E', t('Interact with nearby item', 'Interaksi barang terdekat')],
              ['F / Esc', t('Stand up / Idle', 'Bangun / Berdiri diam')],
              ['1 · 2 · 3 · 4', t('Wave / Dance / Cheer / Exercise', 'Lambai / Menari / Ceria / Olahraga')],
              ['5 · 6 · 7', t('Chair / Bed edge / Sleep', 'Kursi / Tepi kasur / Tidur')],
              ['L · P · T', t('Lamp / Painting / Time', 'Lampu / Lukisan / Siang-Malam')],
              ['B · R', t('Arrange room / Rotate item', 'Atur kamar / Putar 90°')],
            ].map(([k, desc]) => (
              <div key={k} className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-[#f4be6c] bg-white/8 px-1.5 py-0.5 rounded shrink-0">
                  {k}
                </span>
                <span className="text-[#c9d0e3] text-right truncate">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 max-w-[95vw] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 px-3 py-0.5 rounded-t-lg bg-[#1a1d28]/92 border border-b-0 border-white/12 text-[#c8cfe2] text-[10px] font-medium flex items-center gap-1 hover:text-white"
        >
          {dockOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          {dockOpen ? t('Hide Controls', 'Sembunyikan') : t('Show Controls', 'Kontrol')}
        </button>

        {dockOpen && (
          <div className="px-3 py-2 rounded-xl bg-[#1a1d28]/94 border border-white/12 shadow-xl flex items-center gap-1.5 overflow-x-auto max-w-[95vw]">
            {mode === 'play' ? (
              <>
                <button
                  type="button"
                  onClick={() => startWalkToActivity('sitting_chair', 'chair')}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    activity === 'sitting_chair'
                      ? 'bg-[#f5f7fb] text-[#1c1d26]'
                      : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                >
                  <Armchair className="w-3.5 h-3.5" />
                  {t('Chair', 'Kursi')}
                </button>
                <button
                  type="button"
                  onClick={() => startWalkToActivity('using_pc', 'chair')}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    activity === 'using_pc'
                      ? 'bg-[#f5f7fb] text-[#1c1d26]'
                      : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                >
                  <Laptop className="w-3.5 h-3.5" />
                  {t('Laptop', 'Laptop')}
                </button>
                <button
                  type="button"
                  onClick={() => startWalkToActivity('sitting_bed', 'bed')}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    activity === 'sitting_bed'
                      ? 'bg-[#f5f7fb] text-[#1c1d26]'
                      : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                >
                  <BedDouble className="w-3.5 h-3.5" />
                  {t('Bed Edge', 'Tepi Kasur')}
                </button>
                <button
                  type="button"
                  onClick={() => startWalkToActivity('sleeping_bed', 'bed')}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    activity === 'sleeping_bed'
                      ? 'bg-[#7c9cf5] text-[#141724]'
                      : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  {t('Sleep', 'Tidur')}
                </button>

                <div className="w-px h-5 bg-white/14 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={() => triggerEmoteAction('waving', t('Waving', 'Melambai'))}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    activity === 'waving' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                  title="Shortcut: 1"
                >
                  <Hand className="w-3.5 h-3.5" />
                  {t('Wave', 'Lambai')}
                </button>
                <button
                  type="button"
                  onClick={() => triggerEmoteAction('dancing', t('Dancing', 'Menari'))}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    activity === 'dancing' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                  title="Shortcut: 2"
                >
                  <Music className="w-3.5 h-3.5" />
                  {t('Dance', 'Menari')}
                </button>
                <button
                  type="button"
                  onClick={() => triggerEmoteAction('exercising', t('Exercise', 'Olahraga'))}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    activity === 'exercising' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                  title="Shortcut: 4"
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  {t('Exercise', 'Olahraga')}
                </button>

                {activity !== 'idle' && activity !== 'walking' && activity !== 'running' && (
                  <button
                    type="button"
                    onClick={() => startWalkToActivity('idle')}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#f4be6c] text-[#1c1d26] hover:bg-[#f7cd8b] whitespace-nowrap shrink-0"
                    title="Shortcut: F"
                  >
                    {t('Stop / Stand', 'Bangun')}
                  </button>
                )}

                <div className="w-px h-5 bg-white/14 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={toggleLamp}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    lampOn ? 'bg-[#f5d27b]/22 text-[#ffe191]' : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                  title="Shortcut: L"
                >
                  <LampDesk className="w-3.5 h-3.5" />
                  {lampOn ? t('On', 'Nyala') : t('Off', 'Mati')}
                </button>
                <button
                  type="button"
                  onClick={cyclePainting}
                  className="p-1.5 rounded-lg text-[#d5dbee] hover:bg-white/12 shrink-0"
                  title={t('Swap Painting (P)', 'Ganti Lukisan (P)')}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowKeyGuide((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    showKeyGuide ? 'bg-white/20 text-white' : 'text-[#c4cbe0] hover:bg-white/12'
                  }`}
                  title={t('Keyboard Controls (K)', 'Tombol Keyboard (K)')}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span className="font-mono text-[10px]">K</span>
                </button>
              </>
            ) : (
              <>
                <span className="text-[11px] font-semibold text-[#f5b642] px-1.5 whitespace-nowrap shrink-0">
                  {t('Drag any item:', 'Seret barang:')}
                </span>
                {FURNITURE_ORDER.map((id) => {
                  const meta = FURNITURE_CATALOG[id];
                  const active = selectedFurniture === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setSelectedFurniture(id);
                        playSoftClick(soundEnabled);
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[#f59e0b] text-[#1c1d26]'
                          : 'text-[#d5dbee] hover:bg-white/12'
                      }`}
                    >
                      {lang === 'id' ? meta.labelId : meta.labelEn}
                    </button>
                  );
                })}
                <div className="w-px h-5 bg-white/14 mx-1 shrink-0" />
                {selectedMeta?.rotatable && (
                  <button
                    type="button"
                    onClick={rotateSelectedFurniture}
                    className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/12 text-white hover:bg-white/22 flex items-center gap-1 whitespace-nowrap shrink-0"
                    title={t('Rotate 90°', 'Putar 90°')}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    90°
                  </button>
                )}
                {selectedFurniture === 'painting' && (
                  <button
                    type="button"
                    onClick={cyclePainting}
                    className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/12 text-white hover:bg-white/22 whitespace-nowrap shrink-0"
                  >
                    {t('Swap Art', 'Ganti Lukisan')}
                  </button>
                )}
                {selectedFurniture === 'lamp' && (
                  <button
                    type="button"
                    onClick={toggleLamp}
                    className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/12 text-white hover:bg-white/22 whitespace-nowrap shrink-0"
                  >
                    {lampOn ? t('Turn Off', 'Matikan') : t('Turn On', 'Nyalakan')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetRoomLayout}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium text-[#d5dbee] hover:bg-white/12 flex items-center gap-1 whitespace-nowrap shrink-0"
                  title={t('Reset all positions', 'Reset semua posisi')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Tiny Clock Legend note in Play mode */}
      {mode === 'play' && contextTarget === 'alarm_clock' && (
        <div className="pointer-events-none absolute top-20 right-4 z-10 flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1a1d28]/90 border border-white/10 text-[11px] text-[#dce2f5]">
          <Clock className="w-3.5 h-3.5 text-[#f4be6c]" />
          {t('Alarm clock toggles Day / Night', 'Jam weker mengganti Siang / Malam')}
        </div>
      )}
    </div>
  );
}
