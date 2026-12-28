import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Armchair,
  ArrowLeftRight,
  BedDouble,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  DoorOpen,
  Droplets,
  Dumbbell,
  Flame,
  Hand,
  Image as ImageIcon,
  Keyboard,
  LampDesk,
  Laptop,
  Lightbulb,
  Moon,
  Move,
  Music,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sun,
  Sunrise,
  Sunset,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CharacterConfig } from '../types/character';
import {
  AnyFurnitureId,
  BedroomInteractionMode,
  CharacterActivity,
  createDefaultKitchenPlacements,
  createDefaultPlacements,
  FURNITURE_CATALOG,
  FURNITURE_ORDER,
  FurnitureId,
  FurniturePlacement,
  KITCHEN_FURNITURE_CATALOG,
  KITCHEN_FURNITURE_ORDER,
  KITCHEN_TABLETOP_IDS,
  KitchenFurnitureId,
  KitchenFurniturePlacement,
  KitchenLayoutOrder,
  PaintingArtId,
  PlateContentId,
  ROOM_BOUNDS,
  ROOM_LIST,
  RoomId,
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
import { buildKitchenScene, KitchenSceneAssets } from '../engine/kitchenBuilder';
import { disposeGroupGeometries } from '../engine/geometryUtils';
import { playCozyChime, playLampSwitch, playSoftClick } from '../engine/gameAudio';
import { useLanguage } from '../i18n/LanguageContext';

const GAME_STORAGE_KEY_V2 = 'atelier_life_game_v2';
const LEGACY_STORAGE_KEY_V1 = 'atelier_bedroom_game_v1';

interface BedroomGameViewProps {
  characterConfig: CharacterConfig;
  activeRoom: RoomId;
  onChangeRoom: (room: RoomId) => void;
}

function loadSavedGameState(): SavedBedroomState {
  const defaults = createDefaultPlacements();
  const kitchenDefaults = createDefaultKitchenPlacements();
  const fallback: SavedBedroomState = {
    activeRoom: 'bedroom',
    placements: defaults,
    bedroomWindowX: -0.05,
    kitchenPlacements: kitchenDefaults,
    kitchenWindowX: -1.55,
    kitchenLayout: 'stove_left',
    plateContent: 'food',
    kitchenLightOn: false,
    timeHours: 9.25,
    autoCycleTime: true,
    lampOn: false,
    paintingArt: 'nature',
    energy: 86,
    mood: 82,
    soundEnabled: true,
  };
  try {
    const raw = localStorage.getItem(GAME_STORAGE_KEY_V2) ?? localStorage.getItem(LEGACY_STORAGE_KEY_V1);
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

    const mergedKitchenPlacements = { ...kitchenDefaults };
    if (parsed.kitchenPlacements && typeof parsed.kitchenPlacements === 'object') {
      for (const id of KITCHEN_FURNITURE_ORDER) {
        const p = parsed.kitchenPlacements[id];
        if (p && typeof p.x === 'number' && typeof p.y === 'number' && typeof p.z === 'number') {
          mergedKitchenPlacements[id] = {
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
      activeRoom: parsed.activeRoom === 'kitchen' ? 'kitchen' : 'bedroom',
      placements: mergedPlacements,
      bedroomWindowX:
        typeof parsed.bedroomWindowX === 'number'
          ? THREE.MathUtils.clamp(parsed.bedroomWindowX, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX)
          : fallback.bedroomWindowX,
      kitchenPlacements: mergedKitchenPlacements,
      kitchenWindowX:
        typeof parsed.kitchenWindowX === 'number'
          ? THREE.MathUtils.clamp(parsed.kitchenWindowX, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX)
          : fallback.kitchenWindowX,
      kitchenLayout: parsed.kitchenLayout === 'sink_left' ? 'sink_left' : 'stove_left',
      plateContent:
        parsed.plateContent === 'empty' || parsed.plateContent === 'fruit' ? parsed.plateContent : 'food',
      kitchenLightOn: typeof parsed.kitchenLightOn === 'boolean' ? parsed.kitchenLightOn : false,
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

function isPointOverBox(
  x: number,
  z: number,
  box: { x: number; z: number; rotY: number },
  halfW: number,
  halfD: number,
): boolean {
  const dx = x - box.x;
  const dz = z - box.z;
  const cos = Math.cos(-box.rotY);
  const sin = Math.sin(-box.rotY);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.abs(lx) <= halfW - 0.04 && Math.abs(lz) <= halfD - 0.02;
}

function isPointOverDesk(x: number, z: number, desk: FurniturePlacement): boolean {
  return isPointOverBox(x, z, desk, FURNITURE_CATALOG.desk.halfW, FURNITURE_CATALOG.desk.halfD);
}

function getKitchenTabletopY(
  x: number,
  z: number,
  kp: Record<KitchenFurnitureId, KitchenFurniturePlacement>,
): number {
  if (
    isPointOverBox(
      x,
      z,
      kp.dining_table,
      KITCHEN_FURNITURE_CATALOG.dining_table.halfW,
      KITCHEN_FURNITURE_CATALOG.dining_table.halfD,
    )
  ) {
    return ROOM_BOUNDS.diningTableTopY;
  }
  if (
    isPointOverBox(
      x,
      z,
      kp.kitchen_set,
      KITCHEN_FURNITURE_CATALOG.kitchen_set.halfW,
      KITCHEN_FURNITURE_CATALOG.kitchen_set.halfD,
    )
  ) {
    return ROOM_BOUNDS.kitchenCounterTopY;
  }
  return 0;
}

function localToWorldXZ(
  origin: { x: number; z: number; rotY: number },
  lx: number,
  lz: number,
): { x: number; z: number } {
  const cos = Math.cos(origin.rotY);
  const sin = Math.sin(origin.rotY);
  return {
    x: origin.x + lx * cos + lz * sin,
    z: origin.z - lx * sin + lz * cos,
  };
}

function getModuleWorldX(ks: KitchenFurniturePlacement, layout: KitchenLayoutOrder, module: 'stove' | 'sink'): number {
  const isLeft = (module === 'stove' && layout === 'stove_left') || (module === 'sink' && layout === 'sink_left');
  return ks.x + (isLeft ? -ROOM_BOUNDS.kitchenModuleOffsetX : ROOM_BOUNDS.kitchenModuleOffsetX);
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

function isAnyKitchenFurnitureId(id: AnyFurnitureId): id is KitchenFurnitureId {
  return (
    id === 'kitchen_set' ||
    id === 'fridge' ||
    id === 'water_dispenser' ||
    id === 'kitchen_plant' ||
    id === 'dining_table' ||
    id === 'dining_chair_l' ||
    id === 'dining_chair_r' ||
    id === 'plate' ||
    id === 'glass' ||
    id === 'pitcher'
  );
}

export function BedroomGameView({ characterConfig, activeRoom, onChangeRoom }: BedroomGameViewProps) {
  const { lang, t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const initialStateRef = useRef<SavedBedroomState>(loadSavedGameState());

  const [mode, setMode] = useState<BedroomInteractionMode>('play');
  const [selectedFurniture, setSelectedFurniture] = useState<AnyFurnitureId | null>(null);

  const [placements, setPlacements] = useState<Record<FurnitureId, FurniturePlacement>>(
    initialStateRef.current.placements,
  );
  const [bedroomWindowX, setBedroomWindowX] = useState<number>(initialStateRef.current.bedroomWindowX);

  const [kitchenPlacements, setKitchenPlacements] = useState<Record<KitchenFurnitureId, KitchenFurniturePlacement>>(
    initialStateRef.current.kitchenPlacements,
  );
  const [kitchenWindowX, setKitchenWindowX] = useState<number>(initialStateRef.current.kitchenWindowX);
  const [kitchenLayout, setKitchenLayout] = useState<KitchenLayoutOrder>(initialStateRef.current.kitchenLayout);
  const [plateContent, setPlateContent] = useState<PlateContentId>(initialStateRef.current.plateContent);
  const [kitchenLightOn, setKitchenLightOn] = useState<boolean>(initialStateRef.current.kitchenLightOn);
  const [edgePortalSide, setEdgePortalSide] = useState<'left' | 'right' | null>(null);
  const [edgeTargetRoom, setEdgeTargetRoom] = useState<RoomId>(() =>
    activeRoom === 'bedroom' ? 'kitchen' : 'bedroom',
  );

  const [activity, setActivity] = useState<CharacterActivity>('idle');
  const [contextTarget, setContextTarget] = useState<AnyFurnitureId | null>(null);
  const [nearbyItem, setNearbyItem] = useState<string | null>(null);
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
    activeRoom,
    mode,
    selectedFurniture,
    placements,
    bedroomWindowX,
    kitchenPlacements,
    kitchenWindowX,
    kitchenLayout,
    kitchenLightOn,
    activity,
    autoCycleTime,
    lampOn,
    paintingArt,
    soundEnabled,
  });
  stateRef.current.activeRoom = activeRoom;
  stateRef.current.mode = mode;
  stateRef.current.selectedFurniture = selectedFurniture;
  stateRef.current.placements = placements;
  stateRef.current.bedroomWindowX = bedroomWindowX;
  stateRef.current.kitchenPlacements = kitchenPlacements;
  stateRef.current.kitchenWindowX = kitchenWindowX;
  stateRef.current.kitchenLayout = kitchenLayout;
  stateRef.current.kitchenLightOn = kitchenLightOn;
  stateRef.current.activity = activity;
  stateRef.current.lampOn = lampOn;
  stateRef.current.paintingArt = paintingArt;
  stateRef.current.autoCycleTime = autoCycleTime;
  stateRef.current.soundEnabled = soundEnabled;

  const simRef = useRef({
    timeHours: initialStateRef.current.timeHours,
    energy: initialStateRef.current.energy,
    mood: initialStateRef.current.mood,
    charX: -0.2,
    charZ: 0.45,
    charY: 0,
    jumpVelY: 0,
    charYaw: 0,
    walkTarget: null as { x: number; z: number; then?: { act: CharacterActivity; item?: string } } | null,
    activeAction: 'idle' as CharacterActivity,
    nearbyItem: null as string | null,
    edgePortalSide: null as 'left' | 'right' | null,
    diningChairUsed: 'dining_chair_l' as 'dining_chair_l' | 'dining_chair_r',
    elapsed: 0,
    lastUiSync: 0,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const bedroomRef = useRef<BedroomSceneAssets | null>(null);
  const kitchenRef = useRef<KitchenSceneAssets | null>(null);
  const dragRef = useRef<{
    id: AnyFurnitureId;
    plane: THREE.Plane;
    offset: THREE.Vector3;
    deskChildren: Array<{ id: FurnitureId; dx: number; dz: number }>;
    tableChildren: Array<{ id: KitchenFurnitureId; dx: number; dz: number; baseY: number }>;
  } | null>(null);

  const showToast = (msg: string) => setStatusNote(msg);

  useEffect(() => {
    if (!statusNote) return;
    const id = window.setTimeout(() => setStatusNote(null), 2200);
    return () => window.clearTimeout(id);
  }, [statusNote]);

  // Keep edge portal default selection pointing at the other room
  useEffect(() => {
    setEdgeTargetRoom(activeRoom === 'bedroom' ? 'kitchen' : 'bedroom');
    setSelectedFurniture(null);
    setContextTarget(null);
    setEdgePortalSide(null);
    simRef.current.edgePortalSide = null;
    simRef.current.walkTarget = null;
    simRef.current.activeAction = 'idle';
    simRef.current.charY = 0;
    simRef.current.jumpVelY = 0;
    simRef.current.nearbyItem = null;
    setNearbyItem(null);
    setActivity('idle');
    // Only reset to center if character wasn't placed entering from opposite edge
    if (Math.abs(simRef.current.charX) < 2.6) {
      simRef.current.charX = activeRoom === 'kitchen' ? 0.25 : -0.2;
      simRef.current.charZ = 0.45;
      simRef.current.charYaw = 0;
    }
  }, [activeRoom]);

  // Persist game state gently whenever layouts/settings change
  useEffect(() => {
    const saveObj: SavedBedroomState = {
      activeRoom,
      placements,
      bedroomWindowX,
      kitchenPlacements,
      kitchenWindowX,
      kitchenLayout,
      plateContent,
      kitchenLightOn,
      timeHours: simRef.current.timeHours,
      autoCycleTime,
      lampOn,
      paintingArt,
      energy: simRef.current.energy,
      mood: simRef.current.mood,
      soundEnabled,
    };
    try {
      localStorage.setItem(GAME_STORAGE_KEY_V2, JSON.stringify(saveObj));
    } catch {
      // Ignore quota issues silently
    }
  }, [
    activeRoom,
    placements,
    bedroomWindowX,
    kitchenPlacements,
    kitchenWindowX,
    kitchenLayout,
    plateContent,
    kitchenLightOn,
    autoCycleTime,
    lampOn,
    paintingArt,
    soundEnabled,
  ]);

  const switchRoom = (next: RoomId, enterFrom?: 'left' | 'right') => {
    if (next === stateRef.current.activeRoom) return;
    if (enterFrom === 'left') {
      simRef.current.charX = -2.95;
      simRef.current.charZ = 0.35;
      simRef.current.charYaw = Math.PI / 2;
    } else if (enterFrom === 'right') {
      simRef.current.charX = 2.95;
      simRef.current.charZ = 0.35;
      simRef.current.charYaw = -Math.PI / 2;
    } else {
      simRef.current.charX = next === 'kitchen' ? 0.25 : -0.2;
      simRef.current.charZ = 0.45;
      simRef.current.charYaw = 0;
    }
    onChangeRoom(next);
    showToast(
      next === 'kitchen'
        ? t('Entered Kitchen', 'Pindah ke Dapur')
        : t('Entered Bedroom', 'Pindah ke Kamar Tidur'),
    );
    playSoftClick(stateRef.current.soundEnabled);
  };

  const cyclePlateContent = () => {
    setPlateContent((prev) => {
      const next: PlateContentId = prev === 'empty' ? 'food' : prev === 'food' ? 'fruit' : 'empty';
      playSoftClick(stateRef.current.soundEnabled);
      showToast(
        next === 'empty'
          ? t('Plate: Empty', 'Piring: Kosong')
          : next === 'food'
            ? t('Plate: Meal', 'Piring: Diisi Makanan')
            : t('Plate: Fruits', 'Piring: Diisi Buah-buahan'),
      );
      return next;
    });
  };

  const stepOutOfSeatedState = () => {
    const sim = simRef.current;
    const act = sim.activeAction;
    if (stateRef.current.activeRoom === 'bedroom') {
      const p = stateRef.current.placements;
      if (act === 'sleeping_bed' || act === 'sitting_bed') {
        const spot = localToWorldXZ(p.bed, 0.08, 0.92);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.2, 3.2);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.8, 0.95);
        sim.charYaw = p.bed.rotY;
      } else if (act === 'sitting_chair' || act === 'using_pc') {
        const spot = localToWorldXZ(p.chair, 0.56, 0.1);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.2, 3.2);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.8, 0.95);
      }
    } else if (act === 'eating_table') {
      const ch = stateRef.current.kitchenPlacements[sim.diningChairUsed];
      const spot = localToWorldXZ(ch, 0, 0.56);
      sim.charX = THREE.MathUtils.clamp(spot.x, -3.2, 3.2);
      sim.charZ = THREE.MathUtils.clamp(spot.z, -0.8, 0.95);
    }
  };

  const triggerEmoteAction = (emote: CharacterActivity, labelMsg: string) => {
    stepOutOfSeatedState();
    simRef.current.walkTarget = null;
    simRef.current.activeAction = emote;
    setActivity(emote);
    playSoftClick(stateRef.current.soundEnabled);
    showToast(labelMsg);
  };

  const triggerJump = () => {
    const sim = simRef.current;
    if (sim.charY > 0.01) return;
    stepOutOfSeatedState();
    sim.walkTarget = null;
    sim.jumpVelY = 3.6;
    sim.activeAction = 'jumping';
    setActivity('jumping');
    playSoftClick(stateRef.current.soundEnabled);
  };

  const toggleLampOrLight = () => {
    if (stateRef.current.activeRoom === 'kitchen') {
      setKitchenLightOn((prev) => {
        const next = !prev;
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Kitchen light on', 'Lampu dapur dinyalakan') : t('Kitchen light off', 'Lampu dapur dimatikan'));
        return next;
      });
    } else {
      setLampOn((prev) => {
        const next = !prev;
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Lamp turned on', 'Lampu belajar dinyalakan') : t('Lamp turned off', 'Lampu belajar dimatikan'));
        return next;
      });
    }
  };

  const swapKitchenStoveSink = () => {
    setKitchenLayout((prev) => {
      const next: KitchenLayoutOrder = prev === 'stove_left' ? 'sink_left' : 'stove_left';
      playSoftClick(stateRef.current.soundEnabled);
      showToast(
        next === 'stove_left'
          ? t('Stove left · Sink right', 'Kompor di kiri · Cuci piring di kanan')
          : t('Sink left · Stove right', 'Cuci piring di kiri · Kompor di kanan'),
      );
      return next;
    });
    // If character is currently cooking or washing, re-target smoothly to the swapped spot
    if (simRef.current.activeAction === 'cooking') {
      window.setTimeout(() => startWalkToActivity('cooking'), 60);
    } else if (simRef.current.activeAction === 'washing_dishes') {
      window.setTimeout(() => startWalkToActivity('washing_dishes'), 60);
    }
  };

  const nudgeCurrentWindow = (deltaX: number) => {
    if (stateRef.current.activeRoom === 'kitchen') {
      setKitchenWindowX((x) =>
        Number(THREE.MathUtils.clamp(x + deltaX, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX).toFixed(2)),
      );
    } else {
      setBedroomWindowX((x) =>
        Number(THREE.MathUtils.clamp(x + deltaX, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX).toFixed(2)),
      );
    }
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

  const applyTimePreset = (preset: TimePresetId) => {
    const target = preset === 'morning' ? 7.5 : preset === 'day' ? 12.5 : preset === 'sunset' ? 17.8 : 22.0;
    simRef.current.timeHours = target;
    setTimeHours(target);
    if (preset === 'night') {
      if (stateRef.current.activeRoom === 'kitchen' && !stateRef.current.kitchenLightOn) setKitchenLightOn(true);
      if (stateRef.current.activeRoom === 'bedroom' && !stateRef.current.lampOn) setLampOn(true);
    }
    playCozyChime(stateRef.current.soundEnabled, preset === 'night');
  };

  const cycleTimePreset = () => {
    const h = ((simRef.current.timeHours % 24) + 24) % 24;
    if (h >= 5 && h < 10) applyTimePreset('day');
    else if (h >= 10 && h < 15.5) applyTimePreset('sunset');
    else if (h >= 15.5 && h < 19) applyTimePreset('night');
    else applyTimePreset('morning');
  };

  const startWalkToActivity = (targetAct: CharacterActivity, itemOverride?: string) => {
    const sim = simRef.current;
    if (targetAct === 'idle') {
      sim.walkTarget = null;
      stepOutOfSeatedState();
      sim.activeAction = 'idle';
      setActivity('idle');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (stateRef.current.activeRoom === 'kitchen') {
      const kp = stateRef.current.kitchenPlacements;
      const layout = stateRef.current.kitchenLayout;
      if (targetAct === 'cooking') {
        const stoveX = getModuleWorldX(kp.kitchen_set, layout, 'stove');
        sim.walkTarget = {
          x: THREE.MathUtils.clamp(stoveX, -3.25, 3.25),
          z: THREE.MathUtils.clamp(kp.kitchen_set.z + 0.72, -0.55, 0.95),
          then: { act: 'cooking', item: 'stove' },
        };
        sim.activeAction = 'walking';
        setActivity('walking');
        playSoftClick(stateRef.current.soundEnabled);
        return;
      }
      if (targetAct === 'washing_dishes') {
        const sinkX = getModuleWorldX(kp.kitchen_set, layout, 'sink');
        sim.walkTarget = {
          x: THREE.MathUtils.clamp(sinkX, -3.25, 3.25),
          z: THREE.MathUtils.clamp(kp.kitchen_set.z + 0.72, -0.55, 0.95),
          then: { act: 'washing_dishes', item: 'sink' },
        };
        sim.activeAction = 'walking';
        setActivity('walking');
        playSoftClick(stateRef.current.soundEnabled);
        return;
      }
      if (targetAct === 'eating_table') {
        const chairKey: 'dining_chair_l' | 'dining_chair_r' =
          itemOverride === 'dining_chair_r' ? 'dining_chair_r' : 'dining_chair_l';
        sim.diningChairUsed = chairKey;
        const ch = kp[chairKey];
        const approach = localToWorldXZ(ch, 0, 0.45);
        sim.walkTarget = {
          x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
          z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
          then: { act: 'eating_table', item: chairKey },
        };
        sim.activeAction = 'walking';
        setActivity('walking');
        playSoftClick(stateRef.current.soundEnabled);
        return;
      }
      return;
    }

    // Bedroom activities
    const curPlacements = stateRef.current.placements;
    if (targetAct === 'sitting_chair' || targetAct === 'using_pc') {
      const ch = curPlacements.chair;
      const approach = localToWorldXZ(ch, 0, 0.48);
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
        z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
        then: { act: targetAct, item: 'chair' },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }
    if (targetAct === 'sitting_bed' || targetAct === 'sleeping_bed') {
      const bed = curPlacements.bed;
      const approach = localToWorldXZ(bed, 0.08, 0.86);
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
        z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
        then: { act: targetAct, item: itemOverride ?? 'bed' },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      if (targetAct === 'sleeping_bed') playCozyChime(stateRef.current.soundEnabled, true);
      else playSoftClick(stateRef.current.soundEnabled);
    }
  };

  const handleContextInteract = () => {
    const sim = simRef.current;
    const act = sim.activeAction;
    if (stateRef.current.activeRoom === 'bedroom') {
      if (act === 'sitting_bed') return startWalkToActivity('sleeping_bed', 'bed');
      if (act === 'sleeping_bed' || act === 'using_pc') return startWalkToActivity('idle');
      if (act === 'sitting_chair') {
        sim.activeAction = 'using_pc';
        setActivity('using_pc');
        playSoftClick(stateRef.current.soundEnabled);
        showToast(t('Using Laptop', 'Menggunakan Laptop'));
        return;
      }
      const near = sim.nearbyItem;
      if (!near) return triggerEmoteAction('waving', t('Waving', 'Melambai'));
      if (near === 'bed') startWalkToActivity('sitting_bed', 'bed');
      else if (near === 'chair') startWalkToActivity('sitting_chair', 'chair');
      else if (near === 'pc') startWalkToActivity('using_pc', 'chair');
      else if (near === 'lamp') toggleLampOrLight();
      else if (near === 'painting') cyclePainting();
      else if (near === 'alarm_clock') applyTimePreset(sim.timeHours >= 19 || sim.timeHours < 6 ? 'morning' : 'night');
      else if (near === 'plant') triggerEmoteAction('waving', t('Caring for plant', 'Merawat Tanaman'));
      else if (near === 'wardrobe') triggerEmoteAction('stretching', t('Checking outfit', 'Melihat Pakaian di Lemari'));
      return;
    }

    // Kitchen context interaction
    if (act === 'cooking' || act === 'washing_dishes' || act === 'eating_table') {
      return startWalkToActivity('idle');
    }
    const near = sim.nearbyItem;
    if (near === 'stove') startWalkToActivity('cooking');
    else if (near === 'sink') startWalkToActivity('washing_dishes');
    else if (near === 'plate') cyclePlateContent();
    else if (near === 'fridge') triggerEmoteAction('waving', t('Opened Fridge', 'Membuka Kulkas'));
    else if (near === 'water_dispenser') triggerEmoteAction('waving', t('Getting Water', 'Mengambil Air Minum'));
    else if (near === 'dining_chair_l' || near === 'dining_table') startWalkToActivity('eating_table', 'dining_chair_l');
    else if (near === 'dining_chair_r') startWalkToActivity('eating_table', 'dining_chair_r');
    else triggerEmoteAction('waving', t('Waving', 'Melambai'));
  };

  const rotateSelectedFurniture = () => {
    if (!selectedFurniture || selectedFurniture === 'window') return;
    if (stateRef.current.activeRoom === 'kitchen' && isAnyKitchenFurnitureId(selectedFurniture)) {
      const meta = KITCHEN_FURNITURE_CATALOG[selectedFurniture];
      if (!meta.rotatable) return;
      setKitchenPlacements((prev) => ({
        ...prev,
        [selectedFurniture]: { ...prev[selectedFurniture], rotY: prev[selectedFurniture].rotY + Math.PI / 2 },
      }));
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }
    if (!isAnyKitchenFurnitureId(selectedFurniture)) {
      const meta = FURNITURE_CATALOG[selectedFurniture];
      if (!meta.rotatable) return;
      setPlacements((prev) => ({
        ...prev,
        [selectedFurniture]: { ...prev[selectedFurniture], rotY: prev[selectedFurniture].rotY + Math.PI / 2 },
      }));
      playSoftClick(stateRef.current.soundEnabled);
    }
  };

  const resetRoomLayout = () => {
    if (stateRef.current.activeRoom === 'kitchen') {
      setKitchenPlacements(createDefaultKitchenPlacements());
      setKitchenWindowX(-1.55);
      setKitchenLayout('stove_left');
      setPlateContent('food');
      simRef.current.charX = 0.25;
      simRef.current.charZ = 0.45;
      showToast(t('Kitchen layout reset', 'Tata letak dapur dikembalikan'));
    } else {
      setPlacements(createDefaultPlacements());
      setBedroomWindowX(-0.05);
      simRef.current.charX = -0.2;
      simRef.current.charZ = 0.45;
      showToast(t('Bedroom layout reset', 'Tata letak kamar dikembalikan'));
    }
    setActivity('idle');
    simRef.current.activeAction = 'idle';
    simRef.current.walkTarget = null;
    playSoftClick(stateRef.current.soundEnabled);
  };

  // Fresh callback bridge for single keyboard listener
  const keyActionsRef = useRef({
    handleContextInteract,
    triggerJump,
    triggerEmoteAction,
    startWalkToActivity,
    toggleLampOrLight,
    cyclePainting,
    cycleTimePreset,
    rotateSelectedFurniture,
    swapKitchenStoveSink,
    nudgeCurrentWindow,
    switchRoom,
  });
  keyActionsRef.current = {
    handleContextInteract,
    triggerJump,
    triggerEmoteAction,
    startWalkToActivity,
    toggleLampOrLight,
    cyclePainting,
    cycleTimePreset,
    rotateSelectedFurniture,
    swapKitchenStoveSink,
    nudgeCurrentWindow,
    switchRoom,
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      keysRef.current[code] = true;
      if (e.repeat) return;

      if (code === 'Tab') {
        e.preventDefault();
        keyActionsRef.current.switchRoom(stateRef.current.activeRoom === 'bedroom' ? 'kitchen' : 'bedroom');
        return;
      }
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
      if (code === 'BracketLeft') {
        keyActionsRef.current.nudgeCurrentWindow(-0.22);
        return;
      }
      if (code === 'BracketRight') {
        keyActionsRef.current.nudgeCurrentWindow(0.22);
        return;
      }
      if (code === 'KeyX' && stateRef.current.activeRoom === 'kitchen') {
        keyActionsRef.current.swapKitchenStoveSink();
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
        if (stateRef.current.activeRoom === 'kitchen') keyActionsRef.current.startWalkToActivity('cooking');
        else keyActionsRef.current.startWalkToActivity('sitting_chair', 'chair');
      } else if (code === 'Digit6') {
        if (stateRef.current.activeRoom === 'kitchen') keyActionsRef.current.startWalkToActivity('washing_dishes');
        else keyActionsRef.current.startWalkToActivity('sitting_bed', 'bed');
      } else if (code === 'Digit7') {
        if (stateRef.current.activeRoom === 'kitchen') keyActionsRef.current.startWalkToActivity('eating_table', 'dining_chair_l');
        else keyActionsRef.current.startWalkToActivity('sleeping_bed', 'bed');
      } else if (code === 'KeyL') {
        keyActionsRef.current.toggleLampOrLight();
      } else if (code === 'KeyP' && stateRef.current.activeRoom === 'bedroom') {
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

  // Sync bedroom & kitchen placements + movable windows + lights + swap state
  useEffect(() => {
    const br = bedroomRef.current;
    if (!br) return;
    for (const id of FURNITURE_ORDER) {
      const p = placements[id];
      const grp = br.furnitureMap[id];
      if (grp && p) {
        grp.position.set(p.x, p.y, p.z);
        grp.rotation.set(0, p.rotY, 0);
      }
    }
  }, [placements]);

  useEffect(() => {
    bedroomRef.current?.setWindowX(bedroomWindowX);
  }, [bedroomWindowX]);

  useEffect(() => {
    const kt = kitchenRef.current;
    if (!kt) return;
    for (const id of KITCHEN_FURNITURE_ORDER) {
      const p = kitchenPlacements[id];
      const grp = kt.furnitureMap[id];
      if (grp && p) {
        grp.position.set(p.x, p.y, p.z);
        grp.rotation.set(0, p.rotY, 0);
      }
    }
  }, [kitchenPlacements]);

  useEffect(() => {
    kitchenRef.current?.setWindowX(kitchenWindowX);
  }, [kitchenWindowX]);

  useEffect(() => {
    kitchenRef.current?.setKitchenLayout(kitchenLayout);
  }, [kitchenLayout]);

  useEffect(() => {
    kitchenRef.current?.setPlateContent(plateContent);
  }, [plateContent]);

  useEffect(() => {
    bedroomRef.current?.setLampState(lampOn);
  }, [lampOn]);

  useEffect(() => {
    kitchenRef.current?.setLightState(kitchenLightOn);
  }, [kitchenLightOn]);

  useEffect(() => {
    bedroomRef.current?.setPaintingArt(paintingArt);
  }, [paintingArt]);

  // Mount Three.js Scene holding BOTH Bedroom & Kitchen (instant zero-flicker switch!)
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

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const bedroom = buildBedroomScene(maxAniso);
    const kitchen = buildKitchenScene(maxAniso);
    bedroomRef.current = bedroom;
    kitchenRef.current = kitchen;
    scene.add(bedroom.roomGroup, kitchen.roomGroup);

    // Apply initial states
    const init = initialStateRef.current;
    bedroom.setWindowX(init.bedroomWindowX);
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

    kitchen.setWindowX(init.kitchenWindowX);
    kitchen.setKitchenLayout(init.kitchenLayout);
    kitchen.setPlateContent(init.plateContent);
    kitchen.setLightState(init.kitchenLightOn);
    for (const id of KITCHEN_FURNITURE_ORDER) {
      const p = init.kitchenPlacements[id];
      const grp = kitchen.furnitureMap[id];
      if (grp && p) {
        grp.position.set(p.x, p.y, p.z);
        grp.rotation.set(0, p.rotY, 0);
      }
    }
    bedroom.roomGroup.visible = stateRef.current.activeRoom === 'bedroom';
    kitchen.roomGroup.visible = stateRef.current.activeRoom === 'kitchen';

    // Character doll
    const charAnchor = new THREE.Group();
    charAnchor.name = 'GameCharacterAnchor';
    scene.add(charAnchor);

    const mats = createCharacterMaterials(characterConfig, maxAniso);
    const rig: HumanoidRig = createHumanoidRig();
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

    const sleepZs: THREE.Sprite[] = [createSleepZSprite(), createSleepZSprite(), createSleepZSprite()];
    sleepZs.forEach((s) => {
      s.visible = false;
      scene.add(s);
    });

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

      const isKitchen = stateRef.current.activeRoom === 'kitchen';
      const pickables = isKitchen ? kitchen.pickableHitboxes : bedroom.pickableHitboxes;
      const hits = raycaster.intersectObjects(pickables, false);
      const hitId = hits[0]?.object.userData.furnitureId as AnyFurnitureId | undefined;

      if (stateRef.current.mode === 'decorate') {
        if (!hitId) {
          setSelectedFurniture(null);
          return;
        }
        setSelectedFurniture(hitId);

        if (hitId === 'window') {
          const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(ROOM_BOUNDS.wallZ + 0.02));
          raycaster.ray.intersectPlane(plane, tmpHit);
          const curWinX = isKitchen ? stateRef.current.kitchenWindowX : stateRef.current.bedroomWindowX;
          dragRef.current = {
            id: 'window',
            plane,
            offset: new THREE.Vector3(curWinX - tmpHit.x, 0, 0),
            deskChildren: [],
            tableChildren: [],
          };
          renderer.domElement.style.cursor = 'ew-resize';
          playSoftClick(stateRef.current.soundEnabled);
          return;
        }

        if (isKitchen && isAnyKitchenFurnitureId(hitId)) {
          const kp = stateRef.current.kitchenPlacements;
          const p = kp[hitId];
          const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y);
          raycaster.ray.intersectPlane(plane, tmpHit);
          const tableChildren: Array<{ id: KitchenFurnitureId; dx: number; dz: number; baseY: number }> = [];
          if (hitId === 'dining_table') {
            for (const cid of KITCHEN_TABLETOP_IDS) {
              const cp = kp[cid];
              if (
                Math.abs(cp.y - ROOM_BOUNDS.diningTableTopY) < 0.05 &&
                isPointOverBox(
                  cp.x,
                  cp.z,
                  p,
                  KITCHEN_FURNITURE_CATALOG.dining_table.halfW,
                  KITCHEN_FURNITURE_CATALOG.dining_table.halfD,
                )
              ) {
                tableChildren.push({ id: cid, dx: cp.x - p.x, dz: cp.z - p.z, baseY: ROOM_BOUNDS.diningTableTopY });
              }
            }
          }
          dragRef.current = {
            id: hitId,
            plane,
            offset: new THREE.Vector3(p.x - tmpHit.x, 0, p.z - tmpHit.z),
            deskChildren: [],
            tableChildren,
          };
          renderer.domElement.style.cursor = 'grabbing';
          playSoftClick(stateRef.current.soundEnabled);
          return;
        }

        if (!isKitchen && !isAnyKitchenFurnitureId(hitId)) {
          const curPlacements = stateRef.current.placements;
          const p = curPlacements[hitId];
          const meta = FURNITURE_CATALOG[hitId];
          const plane =
            meta.surface === 'wall'
              ? new THREE.Plane(new THREE.Vector3(0, 0, 1), -(ROOM_BOUNDS.wallZ + 0.04))
              : new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y);
          raycaster.ray.intersectPlane(plane, tmpHit);
          const offset = new THREE.Vector3(p.x - tmpHit.x, p.y - tmpHit.y, p.z - tmpHit.z);
          const deskChildren: Array<{ id: FurnitureId; dx: number; dz: number }> = [];
          if (hitId === 'desk') {
            for (const cid of ['lamp', 'pc', 'alarm_clock'] as FurnitureId[]) {
              const cp = curPlacements[cid];
              if (Math.abs(cp.y - ROOM_BOUNDS.deskTopY) < 0.05 && isPointOverDesk(cp.x, cp.z, p)) {
                deskChildren.push({ id: cid, dx: cp.x - p.x, dz: cp.z - p.z });
              }
            }
          }
          dragRef.current = { id: hitId, plane, offset, deskChildren, tableChildren: [] };
          renderer.domElement.style.cursor = 'grabbing';
          playSoftClick(stateRef.current.soundEnabled);
        }
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const isKitchen = stateRef.current.activeRoom === 'kitchen';
      const drag = dragRef.current;

      if (drag && stateRef.current.mode === 'decorate') {
        if (!raycaster.ray.intersectPlane(drag.plane, tmpHit)) return;
        const rawX = tmpHit.x + drag.offset.x;
        const rawY = tmpHit.y + drag.offset.y;
        const rawZ = tmpHit.z + drag.offset.z;

        if (drag.id === 'window') {
          if (isKitchen) {
            setKitchenWindowX(
              Number(THREE.MathUtils.clamp(rawX, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX).toFixed(2)),
            );
          } else {
            setBedroomWindowX(
              Number(THREE.MathUtils.clamp(rawX, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX).toFixed(2)),
            );
          }
          return;
        }

        if (isKitchen && isAnyKitchenFurnitureId(drag.id)) {
          const meta = KITCHEN_FURNITURE_CATALOG[drag.id];
          const nextX = THREE.MathUtils.clamp(
            rawX,
            ROOM_BOUNDS.minX + meta.halfW * 0.72,
            ROOM_BOUNDS.maxX - meta.halfW * 0.72,
          );
          const kid = drag.id;
          const nextZ =
            kid === 'kitchen_set'
              ? -0.94
              : THREE.MathUtils.clamp(rawZ, ROOM_BOUNDS.minZ + meta.halfD * 0.55, ROOM_BOUNDS.maxZ - meta.halfD * 0.55);
          setKitchenPlacements((prev) => {
            const nextY = meta.surface === 'tabletop' ? getKitchenTabletopY(nextX, nextZ, prev) : 0;
            const updated: Record<KitchenFurnitureId, KitchenFurniturePlacement> = {
              ...prev,
              [kid]: { ...prev[kid], x: Number(nextX.toFixed(3)), y: nextY, z: Number(nextZ.toFixed(3)) },
            };
            if (kid === 'dining_table' && drag.tableChildren.length > 0) {
              for (const ch of drag.tableChildren) {
                updated[ch.id] = {
                  ...prev[ch.id],
                  x: Number((nextX + ch.dx).toFixed(3)),
                  z: Number((nextZ + ch.dz).toFixed(3)),
                  y: ch.baseY,
                };
              }
            }
            return updated;
          });
          return;
        }

        if (!isKitchen && !isAnyKitchenFurnitureId(drag.id)) {
          const meta = FURNITURE_CATALOG[drag.id];
          const nextX = THREE.MathUtils.clamp(
            rawX,
            ROOM_BOUNDS.minX + meta.halfW * 0.65,
            ROOM_BOUNDS.maxX - meta.halfW * 0.65,
          );
          setPlacements((prev) => {
            const cur = prev[drag.id as FurnitureId];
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
            const nextY =
              meta.surface === 'tabletop' && isPointOverDesk(nextX, nextZ, prev.desk) ? ROOM_BOUNDS.deskTopY : 0;
            const updated: Record<FurnitureId, FurniturePlacement> = {
              ...prev,
              [drag.id]: { ...cur, x: Number(nextX.toFixed(3)), y: nextY, z: Number(nextZ.toFixed(3)) },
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
        }
        return;
      }

      const pickables = isKitchen ? kitchen.pickableHitboxes : bedroom.pickableHitboxes;
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const hid = hits[0].object.userData.furnitureId as AnyFurnitureId | undefined;
        if (stateRef.current.mode === 'decorate') {
          renderer.domElement.style.cursor = hid === 'window' ? 'ew-resize' : 'grab';
        } else {
          renderer.domElement.style.cursor = hid === 'window' ? 'default' : 'pointer';
        }
      } else {
        renderer.domElement.style.cursor = 'default';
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
      const isKitchen = stateRef.current.activeRoom === 'kitchen';
      const pickables = isKitchen ? kitchen.pickableHitboxes : bedroom.pickableHitboxes;
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.furnitureId as AnyFurnitureId | undefined;
        if (!hitId || hitId === 'window') return;
        setContextTarget(hitId);

        if (isKitchen) {
          if (hitId === 'kitchen_set') {
            const hx = hits[0].point.x;
            const ks = stateRef.current.kitchenPlacements.kitchen_set;
            const stoveX = getModuleWorldX(ks, stateRef.current.kitchenLayout, 'stove');
            const sinkX = getModuleWorldX(ks, stateRef.current.kitchenLayout, 'sink');
            if (Math.abs(hx - stoveX) <= 0.72) startWalkToActivity('cooking');
            else if (Math.abs(hx - sinkX) <= 0.72) startWalkToActivity('washing_dishes');
            else swapKitchenStoveSink();
          } else if (hitId === 'plate') {
            cyclePlateContent();
          } else if (hitId === 'fridge') {
            triggerEmoteAction('waving', t('Opened Fridge', 'Membuka Kulkas'));
          } else if (hitId === 'water_dispenser') {
            triggerEmoteAction('waving', t('Getting Water', 'Mengambil Air Minum'));
          } else if (hitId === 'dining_table' || hitId === 'dining_chair_l') {
            startWalkToActivity('eating_table', 'dining_chair_l');
          } else if (hitId === 'dining_chair_r') {
            startWalkToActivity('eating_table', 'dining_chair_r');
          }
          return;
        }

        if (hitId === 'lamp') toggleLampOrLight();
        else if (hitId === 'painting') cyclePainting();
        else if (hitId === 'chair') startWalkToActivity('sitting_chair', 'chair');
        else if (hitId === 'pc') startWalkToActivity('using_pc', 'chair');
        else if (hitId === 'bed') startWalkToActivity('sitting_bed', 'bed');
        else if (hitId === 'alarm_clock') applyTimePreset(simRef.current.timeHours >= 19 || simRef.current.timeHours < 6 ? 'morning' : 'night');
        else playSoftClick(stateRef.current.soundEnabled);
        return;
      }

      const fHits = raycaster.intersectObject(isKitchen ? kitchen.floorHitbox : bedroom.floorHitbox, false);
      if (fHits.length > 0) {
        const pt = fHits[0].point;
        setContextTarget(null);
        simRef.current.walkTarget = {
          x: THREE.MathUtils.clamp(pt.x, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX),
          z: THREE.MathUtils.clamp(pt.z, -0.78, 1.0),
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

    if (!isSoftwareGl) renderer.compile(scene, camera);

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
        if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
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
      const isKitchen = stateRef.current.activeRoom === 'kitchen';
      bedroom.roomGroup.visible = !isKitchen;
      kitchen.roomGroup.visible = isKitchen;

      sim.elapsed += dt;
      if (stateRef.current.autoCycleTime || sim.activeAction === 'sleeping_bed') {
        const rate = sim.activeAction === 'sleeping_bed' ? 1.1 : 0.085;
        sim.timeHours = (sim.timeHours + dt * rate) % 24;
      }

      // Daily meters
      if (sim.activeAction === 'sleeping_bed') {
        sim.energy = Math.min(100, sim.energy + dt * 9.5);
        sim.mood = Math.min(100, sim.mood + dt * 2.2);
      } else if (sim.activeAction === 'eating_table') {
        sim.energy = Math.min(100, sim.energy + dt * 7.2);
        sim.mood = Math.min(100, sim.mood + dt * 3.8);
      } else if (sim.activeAction === 'cooking') {
        sim.energy = Math.max(8, sim.energy - dt * 1.1);
        sim.mood = Math.min(100, sim.mood + dt * 2.8);
      } else if (sim.activeAction === 'washing_dishes') {
        sim.energy = Math.max(8, sim.energy - dt * 0.9);
        sim.mood = Math.min(100, sim.mood + dt * 1.6);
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

      // Keyboard manual movement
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
        const nextMoveAct: CharacterActivity = sim.charY > 0.01 ? 'jumping' : isRunningKey ? 'running' : 'walking';
        if (sim.activeAction !== nextMoveAct) {
          stepOutOfSeatedState();
          setActivity(nextMoveAct);
        }
        sim.walkTarget = null;
        sim.activeAction = nextMoveAct;
        const len = Math.hypot(moveX, moveZ);
        const speed = isRunningKey ? 2.95 : 1.72;
        sim.charX = THREE.MathUtils.clamp(sim.charX + (moveX / len) * speed * dt, ROOM_BOUNDS.minX, ROOM_BOUNDS.maxX);
        sim.charZ = THREE.MathUtils.clamp(sim.charZ + (moveZ / len) * speed * dt, -0.78, 1.0);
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

      // Proximity detection for [E] prompt
      let bestNear: string | null = null;
      let bestDist = 1.32;
      if (!isKitchen) {
        const bp = stateRef.current.placements;
        for (const id of ['bed', 'chair', 'pc', 'lamp', 'painting', 'alarm_clock', 'plant', 'wardrobe'] as FurnitureId[]) {
          const p = bp[id];
          const d = Math.hypot(p.x - sim.charX, p.z - sim.charZ);
          if (d < bestDist) {
            bestDist = d;
            bestNear = id;
          }
        }
      } else {
        const kp = stateRef.current.kitchenPlacements;
        const stX = getModuleWorldX(kp.kitchen_set, stateRef.current.kitchenLayout, 'stove');
        const skX = getModuleWorldX(kp.kitchen_set, stateRef.current.kitchenLayout, 'sink');
        const candidates: Array<[string, number, number]> = [
          ['stove', stX, kp.kitchen_set.z + 0.55],
          ['sink', skX, kp.kitchen_set.z + 0.55],
          ['plate', kp.plate.x, kp.plate.z],
          ['fridge', kp.fridge.x, kp.fridge.z],
          ['water_dispenser', kp.water_dispenser.x, kp.water_dispenser.z],
          ['dining_chair_l', kp.dining_chair_l.x, kp.dining_chair_l.z],
          ['dining_chair_r', kp.dining_chair_r.x, kp.dining_chair_r.z],
          ['dining_table', kp.dining_table.x, kp.dining_table.z],
        ];
        for (const [k, cx, cz] of candidates) {
          const d = Math.hypot(cx - sim.charX, cz - sim.charZ);
          if (d < bestDist) {
            bestDist = d;
            bestNear = k;
          }
        }
      }
      if (bestNear !== sim.nearbyItem) {
        sim.nearbyItem = bestNear;
        setNearbyItem(bestNear);
      }

      // Edge-of-room portal trigger when character walks half out left or right doorway!
      const nextPortal: 'left' | 'right' | null =
        stateRef.current.mode === 'play'
          ? sim.charX <= -ROOM_BOUNDS.edgePortalTriggerX
            ? 'left'
            : sim.charX >= ROOM_BOUNDS.edgePortalTriggerX
              ? 'right'
              : null
          : null;
      if (nextPortal !== sim.edgePortalSide) {
        sim.edgePortalSide = nextPortal;
        setEdgePortalSide(nextPortal);
      }

      // Character animation pose mapping
      const act = sim.activeAction;
      let targetEyeOpen = true;

      if (!isKitchen && act === 'sleeping_bed') {
        const bed = stateRef.current.placements.bed;
        const posXZ = localToWorldXZ(bed, -0.06, 0.0);
        charAnchor.position.set(posXZ.x, ROOM_BOUNDS.bedMattressTopY + 0.115, posXZ.z);
        charAnchor.rotation.set(0, bed.rotY + Math.PI / 2, 0);
        rig.root.position.set(0, 0, 0.83);
        rig.root.rotation.set(-Math.PI / 2, 0, 0);
        updateRigAnimation(rig, 'pose_side_neutral', sim.elapsed, dt, 12);
        rig.chest.rotation.x += Math.sin(sim.elapsed * 1.45) * 0.035;
        rig.leftUpperArm.rotation.z = 0.24;
        rig.rightUpperArm.rotation.z = -0.24;
        rig.leftLowerArm.rotation.x = -0.35;
        rig.rightLowerArm.rotation.x = -0.35;
        targetEyeOpen = false;
      } else if (!isKitchen && act === 'sitting_bed') {
        const bed = stateRef.current.placements.bed;
        const posXZ = localToWorldXZ(bed, 0.08, 0.56);
        charAnchor.position.set(posXZ.x, 0.02, posXZ.z);
        charAnchor.rotation.set(0, bed.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'pose_relaxed_sit', sim.elapsed, dt, 11);
      } else if (!isKitchen && (act === 'sitting_chair' || act === 'using_pc')) {
        const ch = stateRef.current.placements.chair;
        const posXZ = localToWorldXZ(ch, 0, 0.05);
        charAnchor.position.set(posXZ.x, 0, posXZ.z);
        charAnchor.rotation.set(0, ch.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'sitting', sim.elapsed, dt, 11);
        if (act === 'using_pc') {
          const osc = Math.sin(sim.elapsed * 10);
          rig.leftUpperArm.rotation.set(-0.72, 0.16, 0.18);
          rig.rightUpperArm.rotation.set(-0.72, -0.16, -0.18);
          rig.leftLowerArm.rotation.set(-0.78 + osc * 0.06, 0, 0);
          rig.rightLowerArm.rotation.set(-0.78 - osc * 0.06, 0, 0);
          rig.head.rotation.x = 0.22;
        }
      } else if (isKitchen && act === 'eating_table') {
        const ch = stateRef.current.kitchenPlacements[sim.diningChairUsed];
        const posXZ = localToWorldXZ(ch, 0, 0.04);
        charAnchor.position.set(posXZ.x, 0, posXZ.z);
        charAnchor.rotation.set(0, ch.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'sitting', sim.elapsed, dt, 11);
        const bite = Math.sin(sim.elapsed * 3.1) * 0.5 + 0.5;
        rig.rightUpperArm.rotation.set(-0.75 - bite * 0.45, -0.12, -0.14);
        rig.rightLowerArm.rotation.set(-0.85 - bite * 0.48, 0, 0);
        rig.leftUpperArm.rotation.set(-0.48, 0.14, 0.16);
        rig.leftLowerArm.rotation.set(-0.65, 0, 0);
        rig.head.rotation.x = 0.18 + bite * 0.08;
      } else if (isKitchen && (act === 'cooking' || act === 'washing_dishes')) {
        const ks = stateRef.current.kitchenPlacements.kitchen_set;
        const targetX = getModuleWorldX(ks, stateRef.current.kitchenLayout, act === 'cooking' ? 'stove' : 'sink');
        sim.charX = THREE.MathUtils.damp(sim.charX, targetX, 8, dt);
        charAnchor.position.set(sim.charX, 0, ks.z + 0.68);
        charAnchor.rotation.set(0, Math.PI, 0); // face back wall counter
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'idle', sim.elapsed, dt, 11);
        const motion = Math.sin(sim.elapsed * (act === 'cooking' ? 4.8 : 7.2));
        rig.rightUpperArm.rotation.set(-0.85, -0.12 + motion * 0.12, -0.18);
        rig.rightLowerArm.rotation.set(-0.65 + motion * 0.15, 0, 0);
        rig.leftUpperArm.rotation.set(-0.72, 0.18, 0.16);
        rig.leftLowerArm.rotation.set(-0.58 - (act === 'washing_dishes' ? motion * 0.18 : 0), 0, 0);
        rig.head.rotation.x = 0.22;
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

      let blinkScaleY = 1.0;
      if (!targetEyeOpen) blinkScaleY = 0.05;
      else {
        const cycle = sim.elapsed % 4.0;
        if (cycle > 3.78) blinkScaleY = Math.max(0.05, Math.abs(Math.cos(((cycle - 3.78) / 0.22) * Math.PI)));
      }
      rig.slots.faceEyes.children.forEach((eyeObj) => {
        eyeObj.scale.y = blinkScaleY;
      });
      updateWindSkirts(rig, sim.elapsed);

      // Sleep Z particles (Bedroom only)
      const bed = stateRef.current.placements.bed;
      const headXZ = localToWorldXZ(bed, -0.68, 0.0);
      sleepZs.forEach((spr, idx) => {
        if (!isKitchen && act === 'sleeping_bed') {
          spr.visible = true;
          const phase = (sim.elapsed * 0.55 + idx * 0.33) % 1;
          spr.position.set(
            headXZ.x + Math.sin(phase * Math.PI * 2 + idx) * 0.1 + phase * 0.16,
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

      bedroom.plantFoliage.rotation.z = Math.sin(sim.elapsed * 1.3) * 0.025;

      // Dynamic Day/Night lighting & camera tracking
      const h = ((sim.timeHours % 24) + 24) % 24;
      let nightFactor = 0;
      if (h >= 16 && h < 20) nightFactor = THREE.MathUtils.smoothstep(h, 16, 20);
      else if (h >= 20 || h < 5) nightFactor = 1;
      else if (h >= 5 && h < 8) nightFactor = 1 - THREE.MathUtils.smoothstep(h, 5, 8);
      const duskPeak = Math.max(
        Math.exp(-Math.pow((h - 17.8) / 1.35, 2)),
        Math.exp(-Math.pow((h - 6.3) / 1.15, 2)),
      );

      const targetCamX =
        stateRef.current.mode === 'decorate'
          ? 0
          : THREE.MathUtils.clamp(charAnchor.position.x * 0.44, -1.62, 1.62);
      const targetCamZ = stateRef.current.mode === 'decorate' ? 6.65 : 5.45;
      const targetCamY = stateRef.current.mode === 'decorate' ? 2.15 : 1.78;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.5, dt);
      camera.lookAt(camera.position.x * 0.72, 1.12, -0.35);

      if (isKitchen) {
        kitchen.setWindowDayNight(h, camera.position.x);
        kitchen.updateEffects(dt, sim.elapsed, act === 'cooking', act === 'washing_dishes');
      } else {
        bedroom.setWindowDayNight(h, camera.position.x);
        bedroom.updateClocks(h);
        bedroom.updateScreenGlow(nightFactor, act === 'using_pc', sim.elapsed);
      }

      const activeLightOn = isKitchen ? stateRef.current.kitchenLightOn : stateRef.current.lampOn;
      sunLight.intensity = THREE.MathUtils.lerp(1.48, 0.24, nightFactor);
      sunLight.color.set(duskPeak > 0.35 ? '#ffa96c' : nightFactor > 0.65 ? '#7a92cc' : '#fff2dc');
      hemiLight.intensity = THREE.MathUtils.lerp(0.86, activeLightOn ? 0.40 : 0.22, nightFactor);
      hemiLight.color.set(nightFactor > 0.6 ? '#4f6294' : duskPeak > 0.35 ? '#ffd4b0' : '#d9ecff');
      fillLight.intensity = THREE.MathUtils.lerp(0.35, 0.14, nightFactor);
      const bgCol = new THREE.Color('#272b38').lerp(new THREE.Color('#10131e'), nightFactor);
      scene.background = bgCol;
      if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(bgCol);

      // Selection highlight ring in Arrange mode
      const selId = stateRef.current.mode === 'decorate' ? stateRef.current.selectedFurniture : null;
      if (!isKitchen && selId && selId !== 'window' && !isAnyKitchenFurnitureId(selId)) {
        const sp = stateRef.current.placements[selId];
        const meta = FURNITURE_CATALOG[selId];
        bedroom.selectionRing.visible = meta.surface !== 'wall';
        bedroom.selectionRing.position.set(sp.x, sp.y + 0.016, sp.z);
        const sc = Math.max(meta.halfW, meta.halfD) * 1.45;
        bedroom.selectionRing.scale.set(sc, sc, 1);
      } else {
        bedroom.selectionRing.visible = false;
      }

      if (isKitchen && selId && selId !== 'window' && isAnyKitchenFurnitureId(selId)) {
        const sp = stateRef.current.kitchenPlacements[selId];
        const meta = KITCHEN_FURNITURE_CATALOG[selId];
        kitchen.selectionRing.visible = true;
        kitchen.selectionRing.position.set(sp.x, sp.y + 0.016, sp.z);
        const sc = Math.max(meta.halfW * 0.85, meta.halfD) * 1.35;
        kitchen.selectionRing.scale.set(sc, sc, 1);
      } else {
        kitchen.selectionRing.visible = false;
      }

      if (now - sim.lastUiSync > 240) {
        sim.lastUiSync = now;
        setTimeHours(sim.timeHours);
        setEnergy(Math.round(sim.energy));
        setMood(Math.round(sim.mood));
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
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
      kitchen.dispose();
      mats.dispose();
      disposeGroupGeometries(rig.root);
      envTarget.dispose();
      renderer.dispose();
    };
  }, [characterConfig]);

  const isNight = timeHours >= 19 || timeHours < 5.5;
  const activeWindowX = activeRoom === 'kitchen' ? kitchenWindowX : bedroomWindowX;
  const activeWinMin = activeRoom === 'kitchen' ? ROOM_BOUNDS.kitchenWindowMinX : ROOM_BOUNDS.bedroomWindowMinX;
  const activeWinMax = activeRoom === 'kitchen' ? ROOM_BOUNDS.kitchenWindowMaxX : ROOM_BOUNDS.bedroomWindowMaxX;
  const selectedRotatable =
    selectedFurniture && selectedFurniture !== 'window'
      ? activeRoom === 'kitchen' && isAnyKitchenFurnitureId(selectedFurniture)
        ? KITCHEN_FURNITURE_CATALOG[selectedFurniture].rotatable
        : !isAnyKitchenFurnitureId(selectedFurniture)
          ? FURNITURE_CATALOG[selectedFurniture].rotatable
          : false
      : false;

  const getContextPromptText = () => {
    if (activeRoom === 'bedroom') {
      if (activity === 'sitting_bed') return t('Sleep on Bed', 'Tidur di Kasur');
      if (activity === 'sleeping_bed') return t('Wake Up', 'Bangun dari Kasur');
      if (activity === 'sitting_chair') return t('Use Laptop', 'Pakai Laptop');
      if (activity === 'using_pc') return t('Stand Up', 'Berdiri');
      if (nearbyItem === 'bed') return t('Sit on Bed Edge', 'Duduk di Tepi Kasur');
      if (nearbyItem === 'chair') return t('Sit on Chair', 'Duduk di Kursi');
      if (nearbyItem === 'pc') return t('Use Laptop', 'Pakai Laptop');
      if (nearbyItem === 'lamp') return lampOn ? t('Turn Off Lamp', 'Matikan Lampu') : t('Turn On Lamp', 'Nyalakan Lampu');
      if (nearbyItem === 'painting') return t('Swap Painting', 'Ganti Lukisan');
      if (nearbyItem === 'alarm_clock') return t('Toggle Day / Night', 'Ganti Siang / Malam');
      if (nearbyItem === 'plant') return t('Tend Plant', 'Rawat Tanaman');
      return t('Check Wardrobe', 'Lihat Lemari');
    }
    if (activity === 'cooking') return t('Stop Cooking', 'Selesai Masak');
    if (activity === 'washing_dishes') return t('Stop Washing', 'Selesai Cuci');
    if (activity === 'eating_table') return t('Stand Up', 'Bangun');
    if (nearbyItem === 'stove') return t('Cook at Stove', 'Masak di Kompor');
    if (nearbyItem === 'sink') return t('Wash Dishes', 'Cuci Piring');
    if (nearbyItem === 'plate') {
      return plateContent === 'empty'
        ? t('Fill Plate with Meal', 'Isi Piring: Makanan')
        : plateContent === 'food'
          ? t('Fill Plate with Fruits', 'Isi Piring: Buah')
          : t('Empty Plate', 'Kosongkan Piring');
    }
    if (nearbyItem === 'fridge') return t('Open Fridge', 'Buka Kulkas');
    if (nearbyItem === 'water_dispenser') return t('Get Drinking Water', 'Ambil Air Minum');
    return t('Sit & Eat', 'Duduk & Makan');
  };

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden bg-[#161923] select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Minimal Status HUD */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-3.5 px-3.5 py-2 rounded-xl bg-[#1a1d28]/92 border border-white/12 text-white shadow-lg">
        <div className="flex items-center gap-2 pr-3 border-r border-white/12">
          {isNight ? <Moon className="w-4 h-4 text-[#b7c7ff]" /> : <Sun className="w-4 h-4 text-[#ffd27a]" />}
          <div>
            <div className="text-[15px] font-bold font-mono-tabular leading-none">{formatClock(timeHours)}</div>
            <div className="text-[10px] text-[#aeb6cb] mt-0.5 leading-none">{getTimeLabel(timeHours, lang === 'id')}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <div className="w-20">
            <div className="flex justify-between text-[#c6cce0] mb-0.5">
              <span>{t('Energy', 'Energi')}</span>
              <span className="font-mono-tabular">{Math.round(energy)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
              <div className="h-full rounded-full bg-[#6ec89c]" style={{ width: `${Math.round(energy)}%` }} />
            </div>
          </div>
          <div className="w-20">
            <div className="flex justify-between text-[#c6cce0] mb-0.5">
              <span>{t('Mood', 'Suasana')}</span>
              <span className="font-mono-tabular">{Math.round(mood)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
              <div className="h-full rounded-full bg-[#f4be6c]" style={{ width: `${Math.round(mood)}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Top-Right Compact Controls (No character-editing buttons in game mode!) */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <div className="hidden xl:flex items-center p-1 rounded-xl bg-[#1a1d28]/92 border border-white/12 shadow-lg">
          <button type="button" onClick={() => applyTimePreset('morning')} className={`p-1.5 rounded-lg ${timeHours >= 5 && timeHours < 10 ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'}`} title={t('Morning', 'Pagi')}>
            <Sunrise className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => applyTimePreset('day')} className={`p-1.5 rounded-lg ${timeHours >= 10 && timeHours < 15.5 ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'}`} title={t('Day', 'Siang')}>
            <Sun className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => applyTimePreset('sunset')} className={`p-1.5 rounded-lg ${timeHours >= 15.5 && timeHours < 19 ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'}`} title={t('Sunset', 'Sore')}>
            <Sunset className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => applyTimePreset('night')} className={`p-1.5 rounded-lg ${isNight ? 'bg-white/18 text-white' : 'text-[#b5bdd3] hover:text-white'}`} title={t('Night', 'Malam')}>
            <Moon className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-white/12 mx-1" />
          <button type="button" onClick={() => setAutoCycleTime((v) => !v)} className="p-1.5 rounded-lg text-[#c8cfe2] hover:bg-white/12">
            {autoCycleTime ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button type="button" onClick={() => setSoundEnabled((v) => !v)} className="p-1.5 rounded-lg text-[#c8cfe2] hover:bg-white/12">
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
          {mode === 'decorate' ? t('Done', 'Selesai') : t('Arrange', 'Atur Ruang')}
        </button>
      </div>

      {/* Edge-of-Room Portal Dropdown when character walks half out left/right edge */}
      {mode === 'play' && edgePortalSide && (
        <div
          className={`absolute top-1/2 -translate-y-1/2 z-20 w-56 rounded-xl bg-[#1a1d28]/96 border border-[#f4be6c]/60 shadow-2xl p-3 text-white ${
            edgePortalSide === 'left' ? 'left-4' : 'right-4'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#f4be6c] mb-2">
            <DoorOpen className="w-4 h-4" />
            {t('Move to Another Arena', 'Pindah ke Arena Lain')}
          </div>
          <select
            value={edgeTargetRoom}
            onChange={(e) => setEdgeTargetRoom(e.target.value as RoomId)}
            aria-label={t('Select next room', 'Pilih kamar tujuan')}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#262a3a] border border-white/15 text-white text-[12px] font-medium mb-2 focus:outline-none focus:border-[#f4be6c]"
          >
            {ROOM_LIST.filter((r) => r.id !== activeRoom).map((r) => (
              <option key={r.id} value={r.id}>
                {lang === 'id' ? r.labelId : r.labelEn}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => switchRoom(edgeTargetRoom, edgePortalSide === 'left' ? 'right' : 'left')}
            className="w-full py-1.5 rounded-lg bg-[#f4be6c] text-[#1c1d26] text-[12px] font-bold hover:bg-[#f7cd8b] transition-colors"
          >
            {t('Enter Arena', 'Masuk Arena')}
          </button>
        </div>
      )}

      {/* Transient Toast */}
      {statusNote && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-lg bg-[#1a1d28]/95 border border-white/12 text-white text-[12px] font-medium shadow-md">
          {statusNote}
        </div>
      )}

      {/* Window Slider Helper when in Decorate mode & Window is selected */}
      {mode === 'decorate' && selectedFurniture === 'window' && (
        <div className="absolute bottom-[98px] left-1/2 -translate-x-1/2 z-10 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#1a1d28]/96 border border-white/14 shadow-lg text-white text-[11px]">
          <span className="font-semibold text-[#f4be6c]">{t('Window Position', 'Posisi Jendela')}</span>
          <button
            type="button"
            onClick={() => nudgeCurrentWindow(-0.22)}
            className="p-1 rounded bg-white/12 hover:bg-white/22"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            min={activeWinMin}
            max={activeWinMax}
            step={0.02}
            value={activeWindowX}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (activeRoom === 'kitchen') setKitchenWindowX(val);
              else setBedroomWindowX(val);
            }}
            className="w-36 accent-[#f4be6c]"
          />
          <button
            type="button"
            onClick={() => nudgeCurrentWindow(0.22)}
            className="p-1 rounded bg-white/12 hover:bg-white/22"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Contextual Proximity [E] Prompt */}
      {mode === 'play' &&
        (nearbyItem ||
          activity === 'sitting_bed' ||
          activity === 'sleeping_bed' ||
          activity === 'sitting_chair' ||
          activity === 'using_pc' ||
          activity === 'cooking' ||
          activity === 'washing_dishes' ||
          activity === 'eating_table') && (
          <button
            type="button"
            onClick={handleContextInteract}
            className="absolute bottom-[98px] left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1a1d28]/94 border border-white/14 shadow-lg text-white text-[11px] hover:bg-[#25293a]"
          >
            <span className="px-1.5 py-0.5 rounded bg-[#f4be6c] text-[#1c1d26] font-mono font-bold text-[10px]">E</span>
            <span className="font-medium">{getContextPromptText()}</span>
          </button>
        )}

      {/* Keyboard Controls Card (K) */}
      {showKeyGuide && (
        <div className="absolute top-20 left-4 z-20 w-72 rounded-xl bg-[#1a1d28]/96 border border-white/14 shadow-xl p-3.5 text-white text-[11px]">
          <div className="flex items-center justify-between mb-2.5 pb-1.5 border-b border-white/12">
            <span className="font-semibold flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-[#f4be6c]" />
              {t('Keyboard Controls', 'Kontrol Keyboard')}
            </span>
            <button type="button" onClick={() => setShowKeyGuide(false)} className="p-0.5 text-[#aeb6cb] hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1.5">
            {[
              ['Tab', t('Switch Bedroom / Kitchen', 'Ganti Kamar / Dapur')],
              ['WASD / Panah', t('Walk around', 'Jalan keliling')],
              ['Shift + Gerak', t('Run faster', 'Berlari lebih cepat')],
              ['Space', t('Jump', 'Melompat')],
              ['E', t('Interact nearby', 'Interaksi barang terdekat')],
              ['F / Esc', t('Stand up / Stop', 'Bangun / Berhenti')],
              ['1 · 2 · 3 · 4', t('Wave / Dance / Cheer / Sport', 'Lambai / Menari / Ceria / Olahraga')],
              ['5 · 6 · 7', activeRoom === 'kitchen' ? t('Cook / Wash / Eat', 'Masak / Cuci / Makan') : t('Chair / Bed edge / Sleep', 'Kursi / Tepi kasur / Tidur')],
              ['X', t('Swap Stove ↔ Sink (Kitchen)', 'Tukar Kompor ↔ Cuci Piring')],
              ['[ · ]', t('Slide Window Left / Right', 'Geser Jendela Kiri / Kanan')],
              ['L · T', t('Light / Day-Night', 'Lampu / Siang-Malam')],
              ['B · R', t('Arrange / Rotate 90°', 'Atur ruang / Putar 90°')],
            ].map(([k, desc]) => (
              <div key={k} className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-[#f4be6c] bg-white/8 px-1.5 py-0.5 rounded shrink-0">{k}</span>
                <span className="text-[#c9d0e3] text-right truncate">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Bottom Dock */}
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
                {activeRoom === 'bedroom' ? (
                  <>
                    <button type="button" onClick={() => startWalkToActivity('sitting_chair', 'chair')} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sitting_chair' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Armchair className="w-3.5 h-3.5" />
                      {t('Chair', 'Kursi')}
                    </button>
                    <button type="button" onClick={() => startWalkToActivity('using_pc', 'chair')} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'using_pc' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Laptop className="w-3.5 h-3.5" />
                      Laptop
                    </button>
                    <button type="button" onClick={() => startWalkToActivity('sitting_bed', 'bed')} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sitting_bed' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <BedDouble className="w-3.5 h-3.5" />
                      {t('Bed Edge', 'Tepi Kasur')}
                    </button>
                    <button type="button" onClick={() => startWalkToActivity('sleeping_bed', 'bed')} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sleeping_bed' ? 'bg-[#7c9cf5] text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Moon className="w-3.5 h-3.5" />
                      {t('Sleep', 'Tidur')}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => startWalkToActivity('cooking')} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'cooking' ? 'bg-[#f59e0b] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Flame className="w-3.5 h-3.5" />
                      {t('Cook', 'Masak')}
                    </button>
                    <button type="button" onClick={() => startWalkToActivity('washing_dishes')} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'washing_dishes' ? 'bg-[#69b8f5] text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Droplets className="w-3.5 h-3.5" />
                      {t('Wash', 'Cuci Piring')}
                    </button>
                    <button type="button" onClick={() => startWalkToActivity('eating_table', 'dining_chair_l')} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'eating_table' ? 'bg-[#6ec89c] text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Utensils className="w-3.5 h-3.5" />
                      {t('Eat', 'Makan')}
                    </button>
                    <button
                      type="button"
                      onClick={cyclePlateContent}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-medium bg-white/12 text-[#dce2f5] hover:bg-white/20 flex items-center gap-1 whitespace-nowrap shrink-0"
                      title={t('Fill Plate (Empty / Meal / Fruit)', 'Isi Piring (Kosong / Makanan / Buah)')}
                    >
                      {t('Plate:', 'Piring:')}{' '}
                      {plateContent === 'empty'
                        ? t('Empty', 'Kosong')
                        : plateContent === 'food'
                          ? t('Meal', 'Makan')
                          : t('Fruit', 'Buah')}
                    </button>
                    <button
                      type="button"
                      onClick={swapKitchenStoveSink}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-white/12 text-[#ffe191] hover:bg-white/20 flex items-center gap-1 whitespace-nowrap shrink-0"
                      title={t('Swap Stove & Sink (X)', 'Tukar Kompor & Cuci Piring (X)')}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      {t('Swap', 'Tukar')}
                    </button>
                  </>
                )}

                <div className="w-px h-5 bg-white/14 mx-0.5 shrink-0" />

                <button type="button" onClick={() => triggerEmoteAction('waving', t('Waving', 'Melambai'))} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'waving' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                  <Hand className="w-3.5 h-3.5" />
                  {t('Wave', 'Lambai')}
                </button>
                <button type="button" onClick={() => triggerEmoteAction('dancing', t('Dancing', 'Menari'))} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'dancing' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                  <Music className="w-3.5 h-3.5" />
                  {t('Dance', 'Menari')}
                </button>
                <button type="button" onClick={() => triggerEmoteAction('exercising', t('Exercise', 'Olahraga'))} className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'exercising' ? 'bg-[#f5f7fb] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                  <Dumbbell className="w-3.5 h-3.5" />
                  {t('Sport', 'Olahraga')}
                </button>

                {activity !== 'idle' && activity !== 'walking' && activity !== 'running' && (
                  <button type="button" onClick={() => startWalkToActivity('idle')} className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#f4be6c] text-[#1c1d26] hover:bg-[#f7cd8b] whitespace-nowrap shrink-0">
                    {t('Stand', 'Bangun')}
                  </button>
                )}

                <div className="w-px h-5 bg-white/14 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={toggleLampOrLight}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    (activeRoom === 'kitchen' ? kitchenLightOn : lampOn) ? 'bg-[#f5d27b]/22 text-[#ffe191]' : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                >
                  {activeRoom === 'kitchen' ? <Lightbulb className="w-3.5 h-3.5" /> : <LampDesk className="w-3.5 h-3.5" />}
                  {(activeRoom === 'kitchen' ? kitchenLightOn : lampOn) ? t('On', 'Nyala') : t('Off', 'Mati')}
                </button>
                {activeRoom === 'bedroom' && (
                  <button type="button" onClick={cyclePainting} className="p-1.5 rounded-lg text-[#d5dbee] hover:bg-white/12 shrink-0" title={t('Swap Painting (P)', 'Ganti Lukisan (P)')}>
                    <ImageIcon className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowKeyGuide((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${showKeyGuide ? 'bg-white/20 text-white' : 'text-[#c4cbe0] hover:bg-white/12'}`}
                  title={t('Keyboard Controls (K)', 'Tombol Keyboard (K)')}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span className="font-mono text-[10px]">K</span>
                </button>
              </>
            ) : (
              <>
                <span className="text-[11px] font-semibold text-[#f5b642] px-1 whitespace-nowrap shrink-0">
                  {t('Drag:', 'Seret:')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFurniture('window');
                    playSoftClick(soundEnabled);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    selectedFurniture === 'window' ? 'bg-[#f59e0b] text-[#1c1d26]' : 'text-[#ffe191] bg-white/8 hover:bg-white/16'
                  }`}
                >
                  {t('Window', 'Jendela')}
                </button>

                {activeRoom === 'bedroom'
                  ? FURNITURE_ORDER.map((id) => {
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
                          className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 ${
                            active ? 'bg-[#f59e0b] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'
                          }`}
                        >
                          {lang === 'id' ? meta.labelId : meta.labelEn}
                        </button>
                      );
                    })
                  : KITCHEN_FURNITURE_ORDER.map((id) => {
                      const meta = KITCHEN_FURNITURE_CATALOG[id];
                      const active = selectedFurniture === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setSelectedFurniture(id);
                            playSoftClick(soundEnabled);
                          }}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 ${
                            active ? 'bg-[#f59e0b] text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'
                          }`}
                        >
                          {lang === 'id' ? meta.labelId : meta.labelEn}
                        </button>
                      );
                    })}

                <div className="w-px h-5 bg-white/14 mx-1 shrink-0" />

                {activeRoom === 'kitchen' && (
                  <>
                    <button
                      type="button"
                      onClick={cyclePlateContent}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/12 text-white hover:bg-white/22 whitespace-nowrap shrink-0"
                    >
                      {t('Plate:', 'Piring:')}{' '}
                      {plateContent === 'empty'
                        ? t('Empty', 'Kosong')
                        : plateContent === 'food'
                          ? t('Meal', 'Makan')
                          : t('Fruit', 'Buah')}
                    </button>
                    <button
                      type="button"
                      onClick={swapKitchenStoveSink}
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#799182] text-white hover:bg-[#8ca394] flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      {t('Swap Stove ↔ Sink', 'Tukar Kompor ↔ Cuci Piring')}
                    </button>
                  </>
                )}

                {selectedRotatable && (
                  <button
                    type="button"
                    onClick={rotateSelectedFurniture}
                    className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/12 text-white hover:bg-white/22 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    90°
                  </button>
                )}

                <button
                  type="button"
                  onClick={resetRoomLayout}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium text-[#d5dbee] hover:bg-white/12 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {mode === 'play' && activeRoom === 'bedroom' && contextTarget === 'alarm_clock' && (
        <div className="pointer-events-none absolute top-20 right-4 z-10 flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1a1d28]/90 border border-white/10 text-[11px] text-[#dce2f5]">
          <Clock className="w-3.5 h-3.5 text-[#f4be6c]" />
          {t('Alarm clock toggles Day / Night', 'Jam weker mengganti Siang / Malam')}
        </div>
      )}
    </div>
  );
}
