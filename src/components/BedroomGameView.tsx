import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Armchair,
  ArrowDownToLine,
  ArrowLeftRight,
  Bath,
  BedDouble,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  DoorOpen,
  Droplets,
  Dumbbell,
  Flame,
  Hand,
  Image as ImageIcon,
  Keyboard,
  LampDesk,
  Laptop,
  Library,
  Lightbulb,
  LocateFixed,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Music,
  PackageOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  ShowerHead,
  Sofa,
  Sparkles,
  Store,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  Tv,
  UserRound,
  Utensils,
  Volume2,
  VolumeX,
  WashingMachine,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CharacterConfig } from '../types/character';
import {
  BedroomInteractionMode,
  CharacterActivity,
  createDefaultBalconyItems,
  createDefaultBathroomItems,
  createDefaultBedroomItems,
  createDefaultGameSettings,
  createDefaultKitchenItems,
  createDefaultLivingRoomItems,
  createDefaultMallItems,
  createDefaultMarketItems,
  createDefaultWorldMapItems,
  DECOR_LIBRARY,
  DECOR_ORDER,
  DecorCategory,
  DecorItemId,
  GameSettings,
  getRoomWalkBounds,
  KitchenLayoutOrder,
  PaintingArtId,
  PICKABLE_DECOR_IDS,
  PlacedDecorItem,
  PlateContentId,
  ROOM_BOUNDS,
  ROOM_LIST,
  RoomId,
  SavedGameState,
  SURFACE_SUPPORT_HEIGHTS,
  TimePresetId,
  WORLD_DISTRICTS,
  WORLD_GATES,
  WorldGateMeta,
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
import { createDecorLibraryContext } from '../engine/decorLibrary';
import { buildBedroomScene, BedroomSceneAssets } from '../engine/bedroomBuilder';
import { buildKitchenScene, KitchenSceneAssets } from '../engine/kitchenBuilder';
import { buildLivingRoomScene, LivingRoomSceneAssets } from '../engine/livingRoomBuilder';
import { buildBathroomScene, BathroomSceneAssets } from '../engine/bathroomBuilder';
import { buildBalconyScene, BalconySceneAssets } from '../engine/balconyBuilder';
import { buildWorldMapScene, WorldMapSceneAssets } from '../engine/worldMapBuilder';
import { buildMallScene, MallSceneAssets } from '../engine/mallBuilder';
import { buildMarketScene, MarketSceneAssets } from '../engine/marketBuilder';
import { disposeGroupGeometries } from '../engine/geometryUtils';
import { playCozyChime, playLampSwitch, playSoftClick, setMasterAudioVolume } from '../engine/gameAudio';
import { useLanguage } from '../i18n/LanguageContext';
import { GamePauseMenu } from './GamePauseMenu';
import { JoystickVector, VirtualJoystick } from './VirtualJoystick';

const GAME_STORAGE_KEY_V3 = 'atelier_life_game_v3';
const GAME_STORAGE_KEY_V2 = 'atelier_life_game_v2';
const LEGACY_STORAGE_KEY_V1 = 'atelier_bedroom_game_v1';
const GAME_SETTINGS_KEY_V1 = 'atelier_game_settings_v1';

interface BedroomGameViewProps {
  characterConfig: CharacterConfig;
  activeRoom: RoomId;
  onChangeRoom: (room: RoomId) => void;
  menuOpen: boolean;
  onSetMenuOpen: (open: boolean) => void;
  onOpenStudio: () => void;
}

function loadSavedSettings(): GameSettings {
  const def = createDefaultGameSettings();
  try {
    const raw = localStorage.getItem(GAME_SETTINGS_KEY_V1);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<GameSettings>;
    return {
      graphicsQuality: p.graphicsQuality === 'low' || p.graphicsQuality === 'medium' ? p.graphicsQuality : 'high',
      shadowsEnabled: typeof p.shadowsEnabled === 'boolean' ? p.shadowsEnabled : def.shadowsEnabled,
      brightness: typeof p.brightness === 'number' ? THREE.MathUtils.clamp(p.brightness, 0.75, 1.3) : def.brightness,
      cameraFov: typeof p.cameraFov === 'number' ? THREE.MathUtils.clamp(p.cameraFov, 28, 48) : def.cameraFov,
      soundVolume: typeof p.soundVolume === 'number' ? THREE.MathUtils.clamp(p.soundVolume, 0, 1) : def.soundVolume,
      walkSpeedMult:
        typeof p.walkSpeedMult === 'number' ? THREE.MathUtils.clamp(p.walkSpeedMult, 0.75, 1.45) : def.walkSpeedMult,
      showStatusHud: typeof p.showStatusHud === 'boolean' ? p.showStatusHud : def.showStatusHud,
      edgePortalEnabled: typeof p.edgePortalEnabled === 'boolean' ? p.edgePortalEnabled : def.edgePortalEnabled,
    };
  } catch {
    return def;
  }
}

function sanitizePlacedItems(rawList: unknown, fallback: PlacedDecorItem[]): PlacedDecorItem[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return fallback;
  const out: PlacedDecorItem[] = [];
  const seenUid = new Set<string>();
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<PlacedDecorItem>;
    if (
      typeof rec.id !== 'string' ||
      !(rec.id in DECOR_LIBRARY) ||
      typeof rec.x !== 'number' ||
      typeof rec.y !== 'number' ||
      typeof rec.z !== 'number'
    ) {
      continue;
    }
    let uid = typeof rec.uid === 'string' && rec.uid.trim() ? rec.uid.trim() : `item_${rec.id}_${out.length}`;
    while (seenUid.has(uid)) uid = `${uid}_x`;
    seenUid.add(uid);
    out.push({
      uid,
      id: rec.id as DecorItemId,
      x: rec.x,
      y: rec.y,
      z: rec.z,
      rotY: typeof rec.rotY === 'number' ? rec.rotY : 0,
    });
  }
  return out.length > 0 ? out : fallback;
}

function migrateLegacyRecordToItems(
  record: unknown,
  prefix: 'br' | 'kt',
  defaults: PlacedDecorItem[],
): PlacedDecorItem[] {
  if (!record || typeof record !== 'object') return defaults;
  const recMap = record as Record<string, { id?: string; x?: number; y?: number; z?: number; rotY?: number }>;
  const out: PlacedDecorItem[] = [];
  for (const [key, val] of Object.entries(recMap)) {
    if (!val || typeof val.x !== 'number' || typeof val.y !== 'number' || typeof val.z !== 'number') continue;
    const normalizedId =
      key === 'dining_chair_l' || key === 'dining_chair_r' ? 'dining_chair' : (val.id ?? key);
    if (!(normalizedId in DECOR_LIBRARY)) continue;
    out.push({
      uid: `${prefix}_${key}`,
      id: normalizedId as DecorItemId,
      x: val.x,
      y: val.y,
      z: val.z,
      rotY: typeof val.rotY === 'number' ? val.rotY : 0,
    });
  }
  return out.length > 0 ? out : defaults;
}

function isValidRoomId(val: unknown): val is RoomId {
  return (
    val === 'world_map' ||
    val === 'mall' ||
    val === 'market' ||
    val === 'bedroom' ||
    val === 'kitchen' ||
    val === 'livingroom' ||
    val === 'bathroom' ||
    val === 'balcony'
  );
}

function getNextRoomInList(current: RoomId): RoomId {
  const idx = ROOM_LIST.findIndex((r) => r.id === current);
  return ROOM_LIST[(idx + 1) % ROOM_LIST.length].id;
}

function loadSavedGameState(): SavedGameState {
  const defaultBedroom = createDefaultBedroomItems();
  const defaultKitchen = createDefaultKitchenItems();
  const defaultLiving = createDefaultLivingRoomItems();
  const defaultBathroom = createDefaultBathroomItems();
  const defaultBalcony = createDefaultBalconyItems();
  const defaultMall = createDefaultMallItems();
  const defaultMarket = createDefaultMarketItems();
  const defaultWorldMap = createDefaultWorldMapItems();
  const fallback: SavedGameState = {
    activeRoom: 'world_map',
    bedroomItems: defaultBedroom,
    kitchenItems: defaultKitchen,
    livingItems: defaultLiving,
    bathroomItems: defaultBathroom,
    balconyItems: defaultBalcony,
    mallItems: defaultMall,
    marketItems: defaultMarket,
    worldMapItems: defaultWorldMap,
    bedroomWindowX: -0.05,
    kitchenWindowX: -1.55,
    livingWindowX: -0.15,
    bathroomWindowX: 0.65,
    kitchenLayout: 'stove_left',
    plateContent: 'food',
    kitchenLightOn: false,
    livingLightOn: false,
    bathroomLightOn: true,
    balconyLightOn: false,
    mallLightOn: true,
    marketLightOn: true,
    tvOn: true,
    washingActive: false,
    timeHours: 9.25,
    autoCycleTime: true,
    lampOn: false,
    paintingArt: 'nature',
    energy: 86,
    mood: 82,
    soundEnabled: true,
  };

  try {
    const rawV3 = localStorage.getItem(GAME_STORAGE_KEY_V3);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<SavedGameState>;
      return {
        activeRoom: isValidRoomId(parsed.activeRoom) ? parsed.activeRoom : 'world_map',
        bedroomItems: sanitizePlacedItems(parsed.bedroomItems, defaultBedroom),
        kitchenItems: sanitizePlacedItems(parsed.kitchenItems, defaultKitchen),
        livingItems: sanitizePlacedItems(parsed.livingItems, defaultLiving),
        bathroomItems: sanitizePlacedItems(parsed.bathroomItems, defaultBathroom),
        balconyItems: sanitizePlacedItems(parsed.balconyItems, defaultBalcony),
        mallItems: sanitizePlacedItems(parsed.mallItems, defaultMall),
        marketItems: sanitizePlacedItems(parsed.marketItems, defaultMarket),
        worldMapItems: sanitizePlacedItems(parsed.worldMapItems, defaultWorldMap),
        bedroomWindowX:
          typeof parsed.bedroomWindowX === 'number'
            ? THREE.MathUtils.clamp(parsed.bedroomWindowX, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX)
            : fallback.bedroomWindowX,
        kitchenWindowX:
          typeof parsed.kitchenWindowX === 'number'
            ? THREE.MathUtils.clamp(parsed.kitchenWindowX, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX)
            : fallback.kitchenWindowX,
        livingWindowX:
          typeof parsed.livingWindowX === 'number'
            ? THREE.MathUtils.clamp(parsed.livingWindowX, ROOM_BOUNDS.livingWindowMinX, ROOM_BOUNDS.livingWindowMaxX)
            : fallback.livingWindowX,
        bathroomWindowX:
          typeof parsed.bathroomWindowX === 'number'
            ? THREE.MathUtils.clamp(parsed.bathroomWindowX, ROOM_BOUNDS.bathroomWindowMinX, ROOM_BOUNDS.bathroomWindowMaxX)
            : fallback.bathroomWindowX,
        kitchenLayout: parsed.kitchenLayout === 'sink_left' ? 'sink_left' : 'stove_left',
        plateContent:
          parsed.plateContent === 'empty' || parsed.plateContent === 'fruit' ? parsed.plateContent : 'food',
        kitchenLightOn: typeof parsed.kitchenLightOn === 'boolean' ? parsed.kitchenLightOn : false,
        livingLightOn: typeof parsed.livingLightOn === 'boolean' ? parsed.livingLightOn : false,
        bathroomLightOn: typeof parsed.bathroomLightOn === 'boolean' ? parsed.bathroomLightOn : true,
        balconyLightOn: typeof parsed.balconyLightOn === 'boolean' ? parsed.balconyLightOn : false,
        mallLightOn: typeof parsed.mallLightOn === 'boolean' ? parsed.mallLightOn : true,
        marketLightOn: typeof parsed.marketLightOn === 'boolean' ? parsed.marketLightOn : true,
        tvOn: typeof parsed.tvOn === 'boolean' ? parsed.tvOn : true,
        washingActive: typeof parsed.washingActive === 'boolean' ? parsed.washingActive : false,
        timeHours: typeof parsed.timeHours === 'number' ? parsed.timeHours : fallback.timeHours,
        autoCycleTime: typeof parsed.autoCycleTime === 'boolean' ? parsed.autoCycleTime : true,
        lampOn: typeof parsed.lampOn === 'boolean' ? parsed.lampOn : false,
        paintingArt: parsed.paintingArt === 'cat' ? 'cat' : 'nature',
        energy: typeof parsed.energy === 'number' ? THREE.MathUtils.clamp(parsed.energy, 10, 100) : 86,
        mood: typeof parsed.mood === 'number' ? THREE.MathUtils.clamp(parsed.mood, 10, 100) : 82,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      };
    }

    const rawLegacy = localStorage.getItem(GAME_STORAGE_KEY_V2) ?? localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    if (!rawLegacy) return fallback;
    const legacy = JSON.parse(rawLegacy) as Record<string, unknown>;
    return {
      ...fallback,
      activeRoom: isValidRoomId(legacy.activeRoom) ? legacy.activeRoom : 'bedroom',
      bedroomItems: migrateLegacyRecordToItems(legacy.placements, 'br', defaultBedroom),
      kitchenItems: migrateLegacyRecordToItems(legacy.kitchenPlacements, 'kt', defaultKitchen),
      bedroomWindowX:
        typeof legacy.bedroomWindowX === 'number'
          ? THREE.MathUtils.clamp(legacy.bedroomWindowX, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX)
          : fallback.bedroomWindowX,
      kitchenWindowX:
        typeof legacy.kitchenWindowX === 'number'
          ? THREE.MathUtils.clamp(legacy.kitchenWindowX, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX)
          : fallback.kitchenWindowX,
      kitchenLayout: legacy.kitchenLayout === 'sink_left' ? 'sink_left' : 'stove_left',
      plateContent:
        legacy.plateContent === 'empty' || legacy.plateContent === 'fruit' ? legacy.plateContent : 'food',
      kitchenLightOn: typeof legacy.kitchenLightOn === 'boolean' ? legacy.kitchenLightOn : false,
      timeHours: typeof legacy.timeHours === 'number' ? legacy.timeHours : fallback.timeHours,
      autoCycleTime: typeof legacy.autoCycleTime === 'boolean' ? legacy.autoCycleTime : true,
      lampOn: typeof legacy.lampOn === 'boolean' ? legacy.lampOn : false,
      paintingArt: legacy.paintingArt === 'cat' ? 'cat' : 'nature',
      energy: typeof legacy.energy === 'number' ? THREE.MathUtils.clamp(legacy.energy, 10, 100) : 86,
      mood: typeof legacy.mood === 'number' ? THREE.MathUtils.clamp(legacy.mood, 10, 100) : 82,
      soundEnabled: typeof legacy.soundEnabled === 'boolean' ? legacy.soundEnabled : true,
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

function getSupportingSurfaceY(
  x: number,
  z: number,
  items: PlacedDecorItem[],
  excludeUid?: string,
): number {
  let bestY = 0;
  for (const item of items) {
    if (item.uid === excludeUid) continue;
    const supportH = SURFACE_SUPPORT_HEIGHTS[item.id];
    if (!supportH) continue;
    const meta = DECOR_LIBRARY[item.id];
    if (isPointOverBox(x, z, item, meta.halfW, meta.halfD) && supportH > bestY) {
      bestY = supportH;
    }
  }
  return bestY;
}

function findClosestItem(
  items: PlacedDecorItem[],
  idOrIds: DecorItemId | DecorItemId[],
  x: number,
  z: number,
  maxDist = Infinity,
  excludeUid?: string | null,
): { item: PlacedDecorItem; dist: number } | null {
  const allowed = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
  let best: PlacedDecorItem | null = null;
  let bestDist = maxDist;
  for (const item of items) {
    if (excludeUid && item.uid === excludeUid) continue;
    if (!allowed.includes(item.id)) continue;
    const d = Math.hypot(item.x - x, item.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best ? { item: best, dist: bestDist } : null;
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

function getModuleWorldX(ks: PlacedDecorItem, layout: KitchenLayoutOrder, module: 'stove' | 'sink'): number {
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

/**
 * Resolves both KeyboardEvent.code AND KeyboardEvent.key so WASD, Arrow keys, Space,
 * and action hotkeys work reliably on desktop, iframes, and Android/mobile keyboards
 * where e.code may be empty or 'Unidentified'.
 */
function resolveKeyCode(e: KeyboardEvent): string {
  if (e.code && e.code !== 'Unidentified' && e.code !== '') {
    return e.code;
  }
  const k = e.key;
  if (!k) return '';
  if (k === ' ' || k === 'Spacebar') return 'Space';
  if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') return k;
  if (k === 'Shift') return 'ShiftLeft';
  if (k === 'Escape' || k === 'Esc') return 'Escape';
  if (k === 'Tab') return 'Tab';
  if (k === 'Delete' || k === 'Del') return 'Delete';
  if (k === 'Backspace') return 'Backspace';
  if (k === '[' || k === '{') return 'BracketLeft';
  if (k === ']' || k === '}') return 'BracketRight';
  if (k === '=' || k === '+') return 'Equal';
  if (k === '-' || k === '_') return 'Minus';
  const lower = k.toLowerCase();
  if (lower.length === 1 && lower >= 'a' && lower <= 'z') {
    return `Key${lower.toUpperCase()}`;
  }
  if (lower.length === 1 && lower >= '0' && lower <= '9') {
    return `Digit${lower}`;
  }
  return k;
}

export function BedroomGameView({
  characterConfig,
  activeRoom,
  onChangeRoom,
  menuOpen,
  onSetMenuOpen,
  onOpenStudio,
}: BedroomGameViewProps) {
  const { lang, t } = useLanguage();
  const langRef = useRef(lang);
  langRef.current = lang;

  const gameRootRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const initialStateRef = useRef<SavedGameState>(loadSavedGameState());

  const [mode, setMode] = useState<BedroomInteractionMode>('play');
  const [selectedUid, setSelectedUid] = useState<string | 'window' | null>(null);
  const [showLibraryPicker, setShowLibraryPicker] = useState<boolean>(false);
  const [libraryFilter, setLibraryFilter] = useState<'all' | DecorCategory>('all');

  const [bedroomItems, setBedroomItems] = useState<PlacedDecorItem[]>(initialStateRef.current.bedroomItems);
  const [kitchenItems, setKitchenItems] = useState<PlacedDecorItem[]>(initialStateRef.current.kitchenItems);
  const [livingItems, setLivingItems] = useState<PlacedDecorItem[]>(initialStateRef.current.livingItems);
  const [bathroomItems, setBathroomItems] = useState<PlacedDecorItem[]>(initialStateRef.current.bathroomItems);
  const [balconyItems, setBalconyItems] = useState<PlacedDecorItem[]>(initialStateRef.current.balconyItems);
  const [mallItems, setMallItems] = useState<PlacedDecorItem[]>(initialStateRef.current.mallItems);
  const [marketItems, setMarketItems] = useState<PlacedDecorItem[]>(initialStateRef.current.marketItems);
  const [worldMapItems, setWorldMapItems] = useState<PlacedDecorItem[]>(initialStateRef.current.worldMapItems);
  const [bedroomWindowX, setBedroomWindowX] = useState<number>(initialStateRef.current.bedroomWindowX);
  const [kitchenWindowX, setKitchenWindowX] = useState<number>(initialStateRef.current.kitchenWindowX);
  const [livingWindowX, setLivingWindowX] = useState<number>(initialStateRef.current.livingWindowX);
  const [bathroomWindowX, setBathroomWindowX] = useState<number>(initialStateRef.current.bathroomWindowX);

  const [kitchenLayout, setKitchenLayout] = useState<KitchenLayoutOrder>(initialStateRef.current.kitchenLayout);
  const [plateContent, setPlateContent] = useState<PlateContentId>(initialStateRef.current.plateContent);
  const [kitchenLightOn, setKitchenLightOn] = useState<boolean>(initialStateRef.current.kitchenLightOn);
  const [livingLightOn, setLivingLightOn] = useState<boolean>(initialStateRef.current.livingLightOn);
  const [bathroomLightOn, setBathroomLightOn] = useState<boolean>(initialStateRef.current.bathroomLightOn);
  const [balconyLightOn, setBalconyLightOn] = useState<boolean>(initialStateRef.current.balconyLightOn);
  const [mallLightOn, setMallLightOn] = useState<boolean>(initialStateRef.current.mallLightOn);
  const [marketLightOn, setMarketLightOn] = useState<boolean>(initialStateRef.current.marketLightOn);
  const [tvOn, setTvOn] = useState<boolean>(initialStateRef.current.tvOn);
  const [washingActive, setWashingActive] = useState<boolean>(initialStateRef.current.washingActive);
  const [edgePortalSide, setEdgePortalSide] = useState<'left' | 'right' | null>(null);
  const [edgeTargetRoom, setEdgeTargetRoom] = useState<RoomId>(() => getNextRoomInList(activeRoom));
  const [nearbyGate, setNearbyGate] = useState<WorldGateMeta | null>(null);
  const [currentDistrictId, setCurrentDistrictId] = useState<string>('housing');

  const [activity, setActivity] = useState<CharacterActivity>('idle');
  const [contextTargetId, setContextTargetId] = useState<DecorItemId | null>(null);
  const [nearbyItem, setNearbyItem] = useState<{
    uid: string;
    id: DecorItemId;
    subZone?: 'stove' | 'sink';
  } | null>(null);
  const [nearbyPickable, setNearbyPickable] = useState<{ uid: string; id: DecorItemId } | null>(null);
  const [carriedItem, setCarriedItem] = useState<{ room: RoomId; uid: string; id: DecorItemId } | null>(null);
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
  const [panMode, setPanMode] = useState<boolean>(false);
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [isCamAdjusted, setIsCamAdjusted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState<boolean>(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());

  useEffect(() => {
    setMasterAudioVolume(settings.soundVolume);
    try {
      localStorage.setItem(GAME_SETTINGS_KEY_V1, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  const camViewRef = useRef({ zoom: 1.0, panX: 0, panY: 0 });
  const returnMapXRef = useRef<number>(-35.5);
  const pseudoFullscreenRef = useRef(pseudoFullscreen);
  pseudoFullscreenRef.current = pseudoFullscreen;
  const onSetMenuOpenRef = useRef(onSetMenuOpen);
  onSetMenuOpenRef.current = onSetMenuOpen;
  const joystickRef = useRef<JoystickVector>({ x: 0, y: 0, magnitude: 0, active: false });

  // Refs synced cleanly for zero-restart 3D loop
  const stateRef = useRef({
    activeRoom,
    mode,
    panMode,
    menuOpen,
    settings,
    selectedUid,
    bedroomItems,
    kitchenItems,
    livingItems,
    bathroomItems,
    balconyItems,
    mallItems,
    marketItems,
    worldMapItems,
    bedroomWindowX,
    kitchenWindowX,
    livingWindowX,
    bathroomWindowX,
    kitchenLayout,
    plateContent,
    kitchenLightOn,
    livingLightOn,
    bathroomLightOn,
    balconyLightOn,
    mallLightOn,
    marketLightOn,
    tvOn,
    washingActive,
    activity,
    carriedItem,
    autoCycleTime,
    lampOn,
    paintingArt,
    soundEnabled,
  });
  stateRef.current.activeRoom = activeRoom;
  stateRef.current.mode = mode;
  stateRef.current.panMode = panMode;
  stateRef.current.menuOpen = menuOpen;
  stateRef.current.settings = settings;
  stateRef.current.selectedUid = selectedUid;
  stateRef.current.bedroomItems = bedroomItems;
  stateRef.current.kitchenItems = kitchenItems;
  stateRef.current.livingItems = livingItems;
  stateRef.current.bathroomItems = bathroomItems;
  stateRef.current.balconyItems = balconyItems;
  stateRef.current.mallItems = mallItems;
  stateRef.current.marketItems = marketItems;
  stateRef.current.worldMapItems = worldMapItems;
  stateRef.current.bedroomWindowX = bedroomWindowX;
  stateRef.current.kitchenWindowX = kitchenWindowX;
  stateRef.current.livingWindowX = livingWindowX;
  stateRef.current.bathroomWindowX = bathroomWindowX;
  stateRef.current.kitchenLayout = kitchenLayout;
  stateRef.current.plateContent = plateContent;
  stateRef.current.kitchenLightOn = kitchenLightOn;
  stateRef.current.livingLightOn = livingLightOn;
  stateRef.current.bathroomLightOn = bathroomLightOn;
  stateRef.current.balconyLightOn = balconyLightOn;
  stateRef.current.mallLightOn = mallLightOn;
  stateRef.current.marketLightOn = marketLightOn;
  stateRef.current.tvOn = tvOn;
  stateRef.current.washingActive = washingActive;
  stateRef.current.activity = activity;
  stateRef.current.carriedItem = carriedItem;
  stateRef.current.lampOn = lampOn;
  stateRef.current.paintingArt = paintingArt;
  stateRef.current.autoCycleTime = autoCycleTime;
  stateRef.current.soundEnabled = soundEnabled;

  const getActiveItems = (room: RoomId = stateRef.current.activeRoom): PlacedDecorItem[] => {
    if (room === 'world_map') return stateRef.current.worldMapItems;
    if (room === 'mall') return stateRef.current.mallItems;
    if (room === 'market') return stateRef.current.marketItems;
    if (room === 'kitchen') return stateRef.current.kitchenItems;
    if (room === 'livingroom') return stateRef.current.livingItems;
    if (room === 'bathroom') return stateRef.current.bathroomItems;
    if (room === 'balcony') return stateRef.current.balconyItems;
    return stateRef.current.bedroomItems;
  };

  const setActiveRoomItems = (
    room: RoomId,
    updater: (prev: PlacedDecorItem[]) => PlacedDecorItem[],
  ) => {
    if (room === 'world_map') setWorldMapItems(updater);
    else if (room === 'mall') setMallItems(updater);
    else if (room === 'market') setMarketItems(updater);
    else if (room === 'kitchen') setKitchenItems(updater);
    else if (room === 'livingroom') setLivingItems(updater);
    else if (room === 'bathroom') setBathroomItems(updater);
    else if (room === 'balcony') setBalconyItems(updater);
    else setBedroomItems(updater);
  };

  const simRef = useRef({
    timeHours: initialStateRef.current.timeHours,
    energy: initialStateRef.current.energy,
    mood: initialStateRef.current.mood,
    charX: initialStateRef.current.activeRoom === 'world_map' ? -35.5 : -0.2,
    charZ: initialStateRef.current.activeRoom === 'world_map' ? 0.25 : 0.45,
    charY: 0,
    jumpVelY: 0,
    charYaw: 0,
    walkTarget: null as {
      x: number;
      z: number;
      then?: { act: CharacterActivity; targetUid?: string };
      gateTarget?: WorldGateMeta;
    } | null,
    activeAction: 'idle' as CharacterActivity,
    activeSitUid: null as string | null,
    nearbyItem: null as { uid: string; id: DecorItemId; subZone?: 'stove' | 'sink' } | null,
    nearbyPickable: null as { uid: string; id: DecorItemId } | null,
    carriedItem: null as { room: RoomId; uid: string; id: DecorItemId } | null,
    edgePortalSide: null as 'left' | 'right' | null,
    nearbyGateId: null as string | null,
    districtId: 'housing',
    elapsed: 0,
    lastUiSync: 0,
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const bedroomRef = useRef<BedroomSceneAssets | null>(null);
  const kitchenRef = useRef<KitchenSceneAssets | null>(null);
  const livingRef = useRef<LivingRoomSceneAssets | null>(null);
  const bathroomRef = useRef<BathroomSceneAssets | null>(null);
  const balconyRef = useRef<BalconySceneAssets | null>(null);
  const worldMapRef = useRef<WorldMapSceneAssets | null>(null);
  const mallRef = useRef<MallSceneAssets | null>(null);
  const marketRef = useRef<MarketSceneAssets | null>(null);
  const dragRef = useRef<{
    targetUid: string | 'window';
    plane: THREE.Plane;
    offset: THREE.Vector3;
    children: Array<{ uid: string; dx: number; dz: number; baseY: number }>;
  } | null>(null);

  const showToast = (msg: string) => setStatusNote(msg);

  const focusGameViewport = () => {
    if (document.activeElement instanceof HTMLButtonElement) {
      document.activeElement.blur();
    }
    gameRootRef.current?.focus({ preventScroll: true });
  };

  // Restrict zoom-out on indoor rooms so front cutaway slab & outer void never become visible
  const clampCameraView = (
    room: RoomId = stateRef.current.activeRoom,
    curMode: BedroomInteractionMode = stateRef.current.mode,
  ) => {
    const cv = camViewRef.current;
    const minZoom = room === 'world_map' ? 0.88 : curMode === 'decorate' ? 0.96 : 1.0;
    const maxZoom = room === 'world_map' ? 2.2 : 2.6;
    cv.zoom = THREE.MathUtils.clamp(cv.zoom, minZoom, maxZoom);
    if (room === 'world_map') {
      cv.panX = THREE.MathUtils.clamp(cv.panX, -4.0, 4.0);
      cv.panY = THREE.MathUtils.clamp(cv.panY, -0.18, 1.25);
    } else {
      const zExtra = Math.max(0, cv.zoom - 1.0);
      const maxPanX = 0.65 + zExtra * 1.85;
      const minPanY = -0.06 - zExtra * 0.28;
      const maxPanY = 0.62 + zExtra * 0.35;
      cv.panX = THREE.MathUtils.clamp(cv.panX, -maxPanX, maxPanX);
      cv.panY = THREE.MathUtils.clamp(cv.panY, minPanY, maxPanY);
    }
  };

  const syncCamUi = () => {
    clampCameraView();
    const cv = camViewRef.current;
    setZoomPct(Math.round(cv.zoom * 100));
    setIsCamAdjusted(
      Math.abs(cv.zoom - 1.0) > 0.02 || Math.abs(cv.panX) > 0.03 || Math.abs(cv.panY) > 0.03,
    );
  };

  const zoomCameraBy = (factor: number) => {
    const cv = camViewRef.current;
    cv.zoom *= factor;
    syncCamUi();
  };

  const resetCameraView = () => {
    camViewRef.current.zoom = 1.0;
    camViewRef.current.panX = 0;
    camViewRef.current.panY = 0;
    syncCamUi();
    playSoftClick(stateRef.current.soundEnabled);
  };

  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (active) setPseudoFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    playSoftClick(stateRef.current.soundEnabled);
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
      setIsFullscreen(false);
      setPseudoFullscreen(false);
      return;
    }
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      setIsFullscreen(false);
      return;
    }
    const target = gameRootRef.current ?? document.documentElement;
    if (target.requestFullscreen) {
      try {
        await target.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch {
        // Fall back to full-window inset mode cleanly
      }
    }
    setPseudoFullscreen(true);
    setIsFullscreen(true);
  };

  useEffect(() => {
    if (!statusNote) return;
    const id = window.setTimeout(() => setStatusNote(null), 2200);
    return () => window.clearTimeout(id);
  }, [statusNote]);

  // Focus game viewport on mount & room switches so keyboard works right away
  useEffect(() => {
    setEdgeTargetRoom(activeRoom === 'world_map' ? 'mall' : 'world_map');
    setSelectedUid(null);
    setContextTargetId(null);
    setEdgePortalSide(null);
    setNearbyGate(null);
    simRef.current.edgePortalSide = null;
    simRef.current.nearbyGateId = null;
    simRef.current.walkTarget = null;
    simRef.current.activeAction = 'idle';
    simRef.current.activeSitUid = null;
    simRef.current.charY = 0;
    simRef.current.jumpVelY = 0;
    simRef.current.nearbyItem = null;
    simRef.current.nearbyPickable = null;
    setNearbyItem(null);
    setNearbyPickable(null);
    setActivity('idle');
    camViewRef.current.panX = 0;
    camViewRef.current.panY = 0;
    clampCameraView(activeRoom, stateRef.current.mode);
    setZoomPct(Math.round(camViewRef.current.zoom * 100));
    if (activeRoom === 'world_map') {
      if (Math.abs(simRef.current.charX) < 4 && simRef.current.charX === -0.2) {
        simRef.current.charX = returnMapXRef.current;
      }
      simRef.current.charZ = THREE.MathUtils.clamp(simRef.current.charZ, -1.15, 2.5);
    } else if (Math.abs(simRef.current.charX) > 3.6 || Math.abs(simRef.current.charX) < 2.6) {
      simRef.current.charX = activeRoom === 'kitchen' ? 0.25 : activeRoom === 'livingroom' ? 0.05 : -0.15;
      simRef.current.charZ = 0.52;
      simRef.current.charYaw = 0;
    }
    const tid = window.setTimeout(focusGameViewport, 40);
    return () => window.clearTimeout(tid);
  }, [activeRoom]);

  // Persist game state whenever unified room item arrays / settings change
  useEffect(() => {
    const saveObj: SavedGameState = {
      activeRoom,
      bedroomItems,
      kitchenItems,
      livingItems,
      bathroomItems,
      balconyItems,
      mallItems,
      marketItems,
      worldMapItems,
      bedroomWindowX,
      kitchenWindowX,
      livingWindowX,
      bathroomWindowX,
      kitchenLayout,
      plateContent,
      kitchenLightOn,
      livingLightOn,
      bathroomLightOn,
      balconyLightOn,
      mallLightOn,
      marketLightOn,
      tvOn,
      washingActive,
      timeHours: simRef.current.timeHours,
      autoCycleTime,
      lampOn,
      paintingArt,
      energy: simRef.current.energy,
      mood: simRef.current.mood,
      soundEnabled,
    };
    try {
      localStorage.setItem(GAME_STORAGE_KEY_V3, JSON.stringify(saveObj));
    } catch {
      // Ignore quota issues silently
    }
  }, [
    activeRoom,
    bedroomItems,
    kitchenItems,
    livingItems,
    bathroomItems,
    balconyItems,
    mallItems,
    marketItems,
    worldMapItems,
    bedroomWindowX,
    kitchenWindowX,
    livingWindowX,
    bathroomWindowX,
    kitchenLayout,
    plateContent,
    kitchenLightOn,
    livingLightOn,
    bathroomLightOn,
    balconyLightOn,
    mallLightOn,
    marketLightOn,
    tvOn,
    washingActive,
    autoCycleTime,
    lampOn,
    paintingArt,
    soundEnabled,
  ]);

  const getDecorLabel = (id: DecorItemId): string => {
    const m = DECOR_LIBRARY[id];
    return langRef.current === 'id' ? m.labelId : m.labelEn;
  };

  const putDownCarriedItem = (silent = false): boolean => {
    const sim = simRef.current;
    const ci = sim.carriedItem;
    if (!ci) return false;

    const bounds = getRoomWalkBounds(ci.room);
    const dropX = THREE.MathUtils.clamp(
      sim.charX + Math.sin(sim.charYaw) * 0.50,
      bounds.minX + 0.18,
      bounds.maxX - 0.18,
    );
    const dropZ = THREE.MathUtils.clamp(
      sim.charZ + Math.cos(sim.charYaw) * 0.50,
      bounds.minZ + 0.12,
      bounds.maxZ - 0.12,
    );
    const meta = DECOR_LIBRARY[ci.id];

    setActiveRoomItems(ci.room, (prev) => {
      let nextX = dropX;
      let nextZ = dropZ;
      let nextY = 0;

      if (meta.surface === 'tabletop') {
        nextY = getSupportingSurfaceY(nextX, nextZ, prev, ci.uid);
        if (nextY === 0) {
          // Snap gently to the nearest supporting table/desk/counter if character is standing beside one
          const nearSurf = findClosestItem(
            prev,
            ['desk', 'dining_table', 'kitchen_set', 'coffee_table', 'tv_cabinet', 'patio_table'],
            sim.charX,
            sim.charZ,
            1.45,
          );
          if (nearSurf) {
            const sm = DECOR_LIBRARY[nearSurf.item.id];
            nextX = THREE.MathUtils.clamp(nextX, nearSurf.item.x - sm.halfW + 0.16, nearSurf.item.x + sm.halfW - 0.16);
            nextZ = THREE.MathUtils.clamp(nextZ, nearSurf.item.z - sm.halfD + 0.12, nearSurf.item.z + sm.halfD - 0.12);
            nextY = SURFACE_SUPPORT_HEIGHTS[nearSurf.item.id] ?? 0;
          }
        }
      }

      return prev.map((it) =>
        it.uid === ci.uid
          ? {
              ...it,
              x: Number(nextX.toFixed(3)),
              y: nextY,
              z: Number(nextZ.toFixed(3)),
              rotY: Number(sim.charYaw.toFixed(3)),
            }
          : it,
      );
    });

    sim.carriedItem = null;
    setCarriedItem(null);
    if (!silent) {
      playSoftClick(stateRef.current.soundEnabled);
      showToast(t(`Put down ${getDecorLabel(ci.id)}`, `Meletakkan ${getDecorLabel(ci.id)}`));
    }
    return true;
  };

  const handlePickUp = () => {
    const sim = simRef.current;
    if (sim.carriedItem) {
      showToast(t('Already holding an item — press Put first', 'Sedang membawa barang — tekan Taruh dulu'));
      return;
    }

    const room = stateRef.current.activeRoom;
    const items = getActiveItems(room);
    const closest = findClosestItem(items, PICKABLE_DECOR_IDS, sim.charX, sim.charZ, 1.52);

    if (!closest) {
      showToast(
        t(
          'Move near a small item (plate, glass, pitcher, lamp, laptop, clock, or plant) to pick up',
          'Dekati barang kecil (piring, gelas, teko, lampu, laptop, jam, atau pot bunga) untuk mengambil',
        ),
      );
      return;
    }

    if (
      sim.activeAction === 'sitting_chair' ||
      sim.activeAction === 'sitting_bed' ||
      sim.activeAction === 'sleeping_bed' ||
      sim.activeAction === 'using_pc' ||
      sim.activeAction === 'eating_table' ||
      sim.activeAction === 'cooking' ||
      sim.activeAction === 'washing_dishes' ||
      sim.activeAction === 'sitting_sofa' ||
      sim.activeAction === 'sitting_lounge' ||
      sim.activeAction === 'using_toilet' ||
      sim.activeAction === 'washing_hands' ||
      sim.activeAction === 'taking_bath' ||
      sim.activeAction === 'taking_shower'
    ) {
      stepOutOfSeatedState();
      sim.activeAction = 'idle';
      sim.activeSitUid = null;
      setActivity('idle');
    }
    sim.walkTarget = null;
    if (Math.hypot(closest.item.x - sim.charX, closest.item.z - sim.charZ) > 0.04) {
      sim.charYaw = Math.atan2(closest.item.x - sim.charX, closest.item.z - sim.charZ);
    }

    const picked = { room, uid: closest.item.uid, id: closest.item.id };
    sim.carriedItem = picked;
    sim.nearbyPickable = null;
    setCarriedItem(picked);
    setNearbyPickable(null);
    playSoftClick(stateRef.current.soundEnabled);
    showToast(t(`Picked up ${getDecorLabel(closest.item.id)}`, `Mengambil ${getDecorLabel(closest.item.id)}`));
  };

  const handlePutDown = () => {
    if (!putDownCarriedItem(false)) {
      showToast(t('Nothing in hands to put down', 'Tidak ada barang yang sedang dipegang'));
    }
  };

  const getRoomLabel = (room: RoomId) => {
    const found = ROOM_LIST.find((r) => r.id === room);
    if (!found) return room;
    return langRef.current === 'id' ? found.labelId : found.labelEn;
  };

  const switchRoom = (next: RoomId, enterFrom?: 'left' | 'right', gateX?: number) => {
    const prev = stateRef.current.activeRoom;
    if (next === prev) return;
    putDownCarriedItem(true);
    if (prev === 'world_map') {
      returnMapXRef.current = typeof gateX === 'number' ? gateX : simRef.current.charX;
    }
    if (next === 'world_map') {
      simRef.current.charX = THREE.MathUtils.clamp(
        returnMapXRef.current,
        ROOM_BOUNDS.worldMapMinX + 0.5,
        ROOM_BOUNDS.worldMapMaxX - 0.5,
      );
      simRef.current.charZ = 0.18;
      simRef.current.charYaw = 0;
    } else if (enterFrom === 'left') {
      simRef.current.charX = -2.95;
      simRef.current.charZ = 0.42;
      simRef.current.charYaw = Math.PI / 2;
    } else if (enterFrom === 'right') {
      simRef.current.charX = 2.95;
      simRef.current.charZ = 0.42;
      simRef.current.charYaw = -Math.PI / 2;
    } else {
      simRef.current.charX = next === 'kitchen' ? 0.25 : next === 'livingroom' ? 0.05 : -0.15;
      simRef.current.charZ = 0.52;
      simRef.current.charYaw = 0;
    }
    onChangeRoom(next);
    showToast(
      langRef.current === 'id' ? `Masuk ke ${getRoomLabel(next)}` : `Entered ${getRoomLabel(next)}`,
    );
    playSoftClick(stateRef.current.soundEnabled);
  };

  const enterWorldGate = (gate: WorldGateMeta) => {
    switchRoom(gate.targetRoom, 'left', gate.x);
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
    const items = getActiveItems();
    const sitItem = sim.activeSitUid ? items.find((i) => i.uid === sim.activeSitUid) : undefined;

    if (act === 'sleeping_bed' || act === 'sitting_bed') {
      const bed = sitItem ?? items.find((i) => i.id === 'bed');
      if (bed) {
        const spot = localToWorldXZ(bed, 0.08, 0.92);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.2, 3.2);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.8, 0.95);
        sim.charYaw = bed.rotY;
      }
    } else if (act === 'sitting_chair' || act === 'using_pc') {
      const ch = sitItem ?? items.find((i) => i.id === 'chair');
      if (ch) {
        const spot = localToWorldXZ(ch, 0.56, 0.1);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.2, 3.2);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.8, 0.95);
      }
    } else if (act === 'eating_table') {
      const ch = sitItem ?? items.find((i) => i.id === 'dining_chair');
      if (ch) {
        const spot = localToWorldXZ(ch, 0, 0.56);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.2, 3.2);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.8, 0.95);
      }
    } else if (act === 'sitting_sofa') {
      const sofa = sitItem ?? items.find((i) => i.id === 'sofa');
      if (sofa) {
        const spot = localToWorldXZ(sofa, 0, 0.68);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.4, 3.4);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.78, 0.98);
      }
    } else if (act === 'sitting_lounge') {
      const lc = sitItem ?? items.find((i) => i.id === 'lounge_chair');
      if (lc) {
        const spot = localToWorldXZ(lc, 0.52, 0.25);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.4, 3.4);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.78, 0.98);
      }
    } else if (act === 'using_toilet') {
      const tl = sitItem ?? items.find((i) => i.id === 'toilet');
      if (tl) {
        const spot = localToWorldXZ(tl, 0, 0.62);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.4, 3.4);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.78, 0.98);
      }
    } else if (act === 'washing_hands') {
      const sk = sitItem ?? items.find((i) => i.id === 'bathroom_sink');
      if (sk) {
        const spot = localToWorldXZ(sk, 0, 0.66);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.4, 3.4);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.78, 0.98);
      }
    } else if (act === 'taking_bath') {
      const tb = sitItem ?? items.find((i) => i.id === 'bathtub');
      if (tb) {
        const spot = localToWorldXZ(tb, 0, 0.72);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.4, 3.4);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.78, 0.98);
      }
    } else if (act === 'taking_shower') {
      const sh = sitItem ?? items.find((i) => i.id === 'shower_unit');
      if (sh) {
        const spot = localToWorldXZ(sh, 0.1, 0.76);
        sim.charX = THREE.MathUtils.clamp(spot.x, -3.4, 3.4);
        sim.charZ = THREE.MathUtils.clamp(spot.z, -0.78, 0.98);
      }
    } else if (act === 'sitting_bench') {
      const mb = sitItem ?? items.find((i) => i.id === 'mall_bench');
      if (mb) {
        const b = getRoomWalkBounds(stateRef.current.activeRoom);
        const spot = localToWorldXZ(mb, 0, 0.56);
        sim.charX = THREE.MathUtils.clamp(spot.x, b.minX, b.maxX);
        sim.charZ = THREE.MathUtils.clamp(spot.z, b.minZ, b.maxZ);
      }
    }
    sim.activeSitUid = null;
  };

  const triggerEmoteAction = (emote: CharacterActivity, labelMsg: string) => {
    stepOutOfSeatedState();
    simRef.current.walkTarget = null;
    simRef.current.activeAction = emote;
    setActivity(emote);
    playSoftClick(stateRef.current.soundEnabled);
    showToast(labelMsg);
  };

  const handleToggleCrouch = () => {
    const sim = simRef.current;
    if (sim.activeAction === 'crouching' || sim.activeAction === 'crouch_walking') {
      sim.walkTarget = null;
      sim.activeAction = 'idle';
      setActivity('idle');
      playSoftClick(stateRef.current.soundEnabled);
      showToast(t('Standing', 'Berdiri'));
      return;
    }
    stepOutOfSeatedState();
    sim.walkTarget = null;
    sim.activeAction = 'crouching';
    setActivity('crouching');
    playSoftClick(stateRef.current.soundEnabled);
    showToast(t('Crouching', 'Jongkok'));
  };

  const startWalkToActivity = (targetAct: CharacterActivity, targetUid?: string) => {
    const sim = simRef.current;
    if (targetAct === 'idle') {
      sim.walkTarget = null;
      stepOutOfSeatedState();
      sim.activeAction = 'idle';
      setActivity('idle');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    const items = getActiveItems();
    const resolveTarget = (allowedIds: DecorItemId[]) =>
      (targetUid ? items.find((i) => i.uid === targetUid && allowedIds.includes(i.id)) : undefined) ??
      findClosestItem(items, allowedIds, sim.charX, sim.charZ)?.item;

    if (targetAct === 'cooking' || targetAct === 'washing_dishes') {
      const ks = resolveTarget(['kitchen_set']);
      if (!ks) {
        showToast(t('Add a Kitchen Set first in Arrange', 'Tambahkan Kitchen Set dulu di Atur Ruang'));
        return;
      }
      const modX = getModuleWorldX(
        ks,
        stateRef.current.kitchenLayout,
        targetAct === 'cooking' ? 'stove' : 'sink',
      );
      sim.activeSitUid = ks.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(modX, -3.25, 3.25),
        z: THREE.MathUtils.clamp(ks.z + 0.72, -0.55, 0.95),
        then: { act: targetAct, targetUid: ks.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'eating_table') {
      const ch = resolveTarget(['dining_chair']);
      if (!ch) {
        showToast(t('Add a Dining Chair first in Arrange', 'Tambahkan Kursi Makan dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(ch, 0, 0.45);
      sim.activeSitUid = ch.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
        z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
        then: { act: 'eating_table', targetUid: ch.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'sitting_chair' || targetAct === 'using_pc') {
      const ch = resolveTarget(['chair']);
      if (!ch) {
        showToast(t('Add a Study Chair first in Arrange', 'Tambahkan Kursi Belajar dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(ch, 0, 0.48);
      sim.activeSitUid = ch.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
        z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
        then: { act: targetAct, targetUid: ch.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'sitting_bed' || targetAct === 'sleeping_bed') {
      const bed = resolveTarget(['bed']);
      if (!bed) {
        showToast(t('Add a Bed first in Arrange', 'Tambahkan Tempat Tidur dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(bed, 0.08, 0.86);
      sim.activeSitUid = bed.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.25, 3.25),
        z: THREE.MathUtils.clamp(approach.z, -0.95, 0.98),
        then: { act: targetAct, targetUid: bed.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      if (targetAct === 'sleeping_bed') playCozyChime(stateRef.current.soundEnabled, true);
      else playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'sitting_sofa') {
      const sofa = resolveTarget(['sofa']);
      if (!sofa) {
        showToast(t('Add a Living Sofa first in Arrange', 'Tambahkan Sofa Tamu dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(sofa, 0, 0.62);
      sim.activeSitUid = sofa.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.45, 3.45),
        z: THREE.MathUtils.clamp(approach.z, -0.78, 0.98),
        then: { act: 'sitting_sofa', targetUid: sofa.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'sitting_lounge') {
      const lc = resolveTarget(['lounge_chair']);
      if (!lc) {
        showToast(t('Add a Lounge Chair first in Arrange', 'Tambahkan Kursi Santai dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(lc, 0.48, 0.15);
      sim.activeSitUid = lc.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.45, 3.45),
        z: THREE.MathUtils.clamp(approach.z, -0.78, 0.98),
        then: { act: 'sitting_lounge', targetUid: lc.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'using_toilet') {
      const tl = resolveTarget(['toilet']);
      if (!tl) {
        showToast(t('Add a Toilet first in Arrange', 'Tambahkan Toilet Duduk dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(tl, 0, 0.56);
      sim.activeSitUid = tl.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.45, 3.45),
        z: THREE.MathUtils.clamp(approach.z, -0.78, 0.98),
        then: { act: 'using_toilet', targetUid: tl.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'washing_hands') {
      const sk = resolveTarget(['bathroom_sink']);
      if (!sk) {
        showToast(t('Add a Bathroom Sink first in Arrange', 'Tambahkan Wastapel dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(sk, 0, 0.56);
      sim.activeSitUid = sk.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.45, 3.45),
        z: THREE.MathUtils.clamp(approach.z, -0.78, 0.98),
        then: { act: 'washing_hands', targetUid: sk.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'taking_bath') {
      const tb = resolveTarget(['bathtub']);
      if (!tb) {
        showToast(t('Add a Bathtub first in Arrange', 'Tambahkan Bak Berendam dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(tb, 0, 0.66);
      sim.activeSitUid = tb.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.45, 3.45),
        z: THREE.MathUtils.clamp(approach.z, -0.78, 0.98),
        then: { act: 'taking_bath', targetUid: tb.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playCozyChime(stateRef.current.soundEnabled, false);
      return;
    }

    if (targetAct === 'taking_shower') {
      const sh = resolveTarget(['shower_unit']);
      if (!sh) {
        showToast(t('Add a Shower first in Arrange', 'Tambahkan Shower dulu di Atur Ruang'));
        return;
      }
      const approach = localToWorldXZ(sh, 0.08, 0.68);
      sim.activeSitUid = sh.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, -3.45, 3.45),
        z: THREE.MathUtils.clamp(approach.z, -0.78, 0.98),
        then: { act: 'taking_shower', targetUid: sh.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
      return;
    }

    if (targetAct === 'sitting_bench') {
      const mb = resolveTarget(['mall_bench']);
      if (!mb) {
        showToast(t('Add a Plaza Bench first in Arrange', 'Tambahkan Bangku dulu di Atur Ruang'));
        return;
      }
      const b = getRoomWalkBounds(stateRef.current.activeRoom);
      const approach = localToWorldXZ(mb, 0, 0.56);
      sim.activeSitUid = mb.uid;
      sim.walkTarget = {
        x: THREE.MathUtils.clamp(approach.x, b.minX, b.maxX),
        z: THREE.MathUtils.clamp(approach.z, b.minZ, b.maxZ),
        then: { act: 'sitting_bench', targetUid: mb.uid },
      };
      sim.activeAction = 'walking';
      setActivity('walking');
      playSoftClick(stateRef.current.soundEnabled);
    }
  };

  const handleSitOrStand = () => {
    const sim = simRef.current;
    const act = sim.activeAction;
    const seatedOrLow =
      act === 'sitting_chair' ||
      act === 'sitting_bed' ||
      act === 'sleeping_bed' ||
      act === 'using_pc' ||
      act === 'eating_table' ||
      act === 'sitting_sofa' ||
      act === 'sitting_lounge' ||
      act === 'sitting_bench' ||
      act === 'using_toilet' ||
      act === 'washing_hands' ||
      act === 'taking_bath' ||
      act === 'taking_shower' ||
      act === 'sitting_floor' ||
      act === 'crouching' ||
      act === 'crouch_walking' ||
      act === 'cooking' ||
      act === 'washing_dishes';

    if (seatedOrLow) {
      startWalkToActivity('idle');
      showToast(t('Standing', 'Berdiri'));
      return;
    }

    const items = getActiveItems();
    const nearChair = findClosestItem(items, 'chair', sim.charX, sim.charZ, 1.55);
    if (nearChair) {
      startWalkToActivity('sitting_chair', nearChair.item.uid);
      return;
    }
    const nearDiningChair = findClosestItem(items, 'dining_chair', sim.charX, sim.charZ, 1.65);
    if (nearDiningChair) {
      startWalkToActivity('eating_table', nearDiningChair.item.uid);
      return;
    }
    const nearSofa = findClosestItem(items, 'sofa', sim.charX, sim.charZ, 1.85);
    if (nearSofa) {
      startWalkToActivity('sitting_sofa', nearSofa.item.uid);
      return;
    }
    const nearLounge = findClosestItem(items, 'lounge_chair', sim.charX, sim.charZ, 1.65);
    if (nearLounge) {
      startWalkToActivity('sitting_lounge', nearLounge.item.uid);
      return;
    }
    const nearBench = findClosestItem(items, 'mall_bench', sim.charX, sim.charZ, 1.75);
    if (nearBench) {
      startWalkToActivity('sitting_bench', nearBench.item.uid);
      return;
    }
    const nearToilet = findClosestItem(items, 'toilet', sim.charX, sim.charZ, 1.45);
    if (nearToilet) {
      startWalkToActivity('using_toilet', nearToilet.item.uid);
      return;
    }
    const nearTub = findClosestItem(items, 'bathtub', sim.charX, sim.charZ, 1.75);
    if (nearTub) {
      startWalkToActivity('taking_bath', nearTub.item.uid);
      return;
    }
    const nearBed = findClosestItem(items, 'bed', sim.charX, sim.charZ, 1.85);
    if (nearBed) {
      startWalkToActivity('sitting_bed', nearBed.item.uid);
      return;
    }

    sim.walkTarget = null;
    sim.activeAction = 'sitting_floor';
    setActivity('sitting_floor');
    playSoftClick(stateRef.current.soundEnabled);
    showToast(t('Sitting on floor', 'Duduk di lantai'));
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
    const room = stateRef.current.activeRoom;
    if (room === 'kitchen') {
      setKitchenLightOn((prev) => {
        const next = !prev;
        setLampOn(next);
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Lights turned on', 'Lampu dinyalakan') : t('Lights turned off', 'Lampu dimatikan'));
        return next;
      });
    } else if (room === 'livingroom') {
      setLivingLightOn((prev) => {
        const next = !prev;
        setLampOn(next);
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Lights turned on', 'Lampu dinyalakan') : t('Lights turned off', 'Lampu dimatikan'));
        return next;
      });
    } else if (room === 'bathroom') {
      setBathroomLightOn((prev) => {
        const next = !prev;
        setLampOn(next);
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Lights turned on', 'Lampu dinyalakan') : t('Lights turned off', 'Lampu dimatikan'));
        return next;
      });
    } else if (room === 'balcony') {
      setBalconyLightOn((prev) => {
        const next = !prev;
        setLampOn(next);
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Terrace lights on', 'Lampu balkon nyala') : t('Terrace lights off', 'Lampu balkon mati'));
        return next;
      });
    } else if (room === 'mall') {
      setMallLightOn((prev) => {
        const next = !prev;
        setLampOn(next);
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Mall lights on', 'Lampu mall nyala') : t('Mall lights off', 'Lampu mall redup'));
        return next;
      });
    } else if (room === 'market') {
      setMarketLightOn((prev) => {
        const next = !prev;
        setLampOn(next);
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Market lanterns on', 'Lampion pasar nyala') : t('Market lanterns dim', 'Lampion pasar redup'));
        return next;
      });
    } else {
      setLampOn((prev) => {
        const next = !prev;
        playLampSwitch(stateRef.current.soundEnabled, next);
        showToast(next ? t('Lamp turned on', 'Lampu dinyalakan') : t('Lamp turned off', 'Lampu dimatikan'));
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
    if (simRef.current.activeAction === 'cooking') {
      window.setTimeout(() => startWalkToActivity('cooking', simRef.current.activeSitUid ?? undefined), 60);
    } else if (simRef.current.activeAction === 'washing_dishes') {
      window.setTimeout(() => startWalkToActivity('washing_dishes', simRef.current.activeSitUid ?? undefined), 60);
    }
  };

  const nudgeCurrentWindow = (deltaX: number) => {
    const room = stateRef.current.activeRoom;
    if (room === 'kitchen') {
      setKitchenWindowX((x) =>
        Number(THREE.MathUtils.clamp(x + deltaX, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX).toFixed(2)),
      );
    } else if (room === 'livingroom') {
      setLivingWindowX((x) =>
        Number(THREE.MathUtils.clamp(x + deltaX, ROOM_BOUNDS.livingWindowMinX, ROOM_BOUNDS.livingWindowMaxX).toFixed(2)),
      );
    } else if (room === 'bathroom') {
      setBathroomWindowX((x) =>
        Number(THREE.MathUtils.clamp(x + deltaX, ROOM_BOUNDS.bathroomWindowMinX, ROOM_BOUNDS.bathroomWindowMaxX).toFixed(2)),
      );
    } else if (room === 'bedroom') {
      setBedroomWindowX((x) =>
        Number(THREE.MathUtils.clamp(x + deltaX, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX).toFixed(2)),
      );
    } else {
      showToast(t('Open balcony faces outdoors directly', 'Balkon terbuka menghadap langsung ke pemandangan luar'));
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

  const toggleTvPower = () => {
    setTvOn((prev) => {
      const next = !prev;
      playSoftClick(stateRef.current.soundEnabled);
      showToast(next ? t('TV turned on', 'TV dinyalakan') : t('TV turned off', 'TV dimatikan'));
      return next;
    });
  };

  const toggleWasher = () => {
    setWashingActive((prev) => {
      const next = !prev;
      playSoftClick(stateRef.current.soundEnabled);
      showToast(next ? t('Washing machine running', 'Mesin cuci dinyalakan') : t('Washing machine stopped', 'Mesin cuci dimatikan'));
      return next;
    });
  };

  const applyTimePreset = (preset: TimePresetId) => {
    const target = preset === 'morning' ? 7.5 : preset === 'day' ? 12.5 : preset === 'sunset' ? 17.8 : 22.0;
    simRef.current.timeHours = target;
    setTimeHours(target);
    if (preset === 'night') {
      const r = stateRef.current.activeRoom;
      if (r === 'kitchen' && !stateRef.current.kitchenLightOn) setKitchenLightOn(true);
      if (r === 'livingroom' && !stateRef.current.livingLightOn) setLivingLightOn(true);
      if (r === 'bathroom' && !stateRef.current.bathroomLightOn) setBathroomLightOn(true);
      if (r === 'balcony' && !stateRef.current.balconyLightOn) setBalconyLightOn(true);
      if (!stateRef.current.lampOn) setLampOn(true);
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

  const handleContextInteract = () => {
    const sim = simRef.current;
    const act = sim.activeAction;
    if (act === 'sitting_bed') return startWalkToActivity('sleeping_bed', sim.activeSitUid ?? undefined);
    if (
      act === 'sleeping_bed' ||
      act === 'using_pc' ||
      act === 'cooking' ||
      act === 'washing_dishes' ||
      act === 'eating_table' ||
      act === 'sitting_sofa' ||
      act === 'sitting_lounge' ||
      act === 'sitting_bench' ||
      act === 'using_toilet' ||
      act === 'washing_hands' ||
      act === 'taking_bath' ||
      act === 'taking_shower'
    ) {
      return startWalkToActivity('idle');
    }
    if (act === 'sitting_chair') {
      sim.activeAction = 'using_pc';
      setActivity('using_pc');
      playSoftClick(stateRef.current.soundEnabled);
      showToast(t('Using Laptop', 'Menggunakan Laptop'));
      return;
    }

    if (stateRef.current.activeRoom === 'world_map' && sim.nearbyGateId) {
      const gate = WORLD_GATES.find((g) => g.id === sim.nearbyGateId);
      if (gate) {
        enterWorldGate(gate);
        return;
      }
    }

    const near = sim.nearbyItem;
    if (!near) return triggerEmoteAction('waving', t('Waving', 'Melambai'));

    if (near.id === 'bed') startWalkToActivity('sitting_bed', near.uid);
    else if (near.id === 'chair') startWalkToActivity('sitting_chair', near.uid);
    else if (near.id === 'sofa') startWalkToActivity('sitting_sofa', near.uid);
    else if (near.id === 'lounge_chair') startWalkToActivity('sitting_lounge', near.uid);
    else if (near.id === 'mall_bench') startWalkToActivity('sitting_bench', near.uid);
    else if (near.id === 'shop_display') triggerEmoteAction('waving', t('Browsing Mall Store', 'Melihat Etalase Toko'));
    else if (near.id === 'market_stall') triggerEmoteAction('waving', t('Browsing Market Stall', 'Melihat Lapak Pasar'));
    else if (near.id === 'toilet') startWalkToActivity('using_toilet', near.uid);
    else if (near.id === 'bathroom_sink') startWalkToActivity('washing_hands', near.uid);
    else if (near.id === 'bathtub') startWalkToActivity('taking_bath', near.uid);
    else if (near.id === 'shower_unit') startWalkToActivity('taking_shower', near.uid);
    else if (near.id === 'tv' || near.id === 'tv_cabinet') toggleTvPower();
    else if (near.id === 'washing_machine') toggleWasher();
    else if (near.id === 'bath_rack') triggerEmoteAction('waving', t('Taking soap & towel', 'Mengambil sabun & handuk'));
    else if (near.id === 'pc') {
      const nearChair = findClosestItem(getActiveItems(), 'chair', sim.charX, sim.charZ, 3.0);
      if (nearChair) startWalkToActivity('using_pc', nearChair.item.uid);
      else triggerEmoteAction('waving', t('Place a Study Chair nearby to use Laptop', 'Taruh Kursi Belajar dekat laptop untuk memakainya'));
    } else if (near.id === 'dining_chair') startWalkToActivity('eating_table', near.uid);
    else if (near.id === 'dining_table') startWalkToActivity('eating_table');
    else if (near.id === 'coffee_table') startWalkToActivity('sitting_sofa');
    else if (near.id === 'patio_table') startWalkToActivity('sitting_lounge');
    else if (near.id === 'kitchen_set') {
      if (near.subZone === 'sink') startWalkToActivity('washing_dishes', near.uid);
      else startWalkToActivity('cooking', near.uid);
    } else if (near.id === 'plate') cyclePlateContent();
    else if (near.id === 'lamp') toggleLampOrLight();
    else if (near.id === 'painting') cyclePainting();
    else if (near.id === 'alarm_clock') applyTimePreset(sim.timeHours >= 19 || sim.timeHours < 6 ? 'morning' : 'night');
    else if (near.id === 'fridge') triggerEmoteAction('waving', t('Opened Fridge', 'Membuka Kulkas'));
    else if (near.id === 'water_dispenser') triggerEmoteAction('waving', t('Getting Water', 'Mengambil Air Minum'));
    else if (near.id === 'glass' || near.id === 'pitcher') triggerEmoteAction('waving', t('Pouring Water', 'Menuang Air Minum'));
    else if (near.id === 'plant' || near.id === 'kitchen_plant' || near.id === 'flower_pot_table' || near.id === 'balcony_planter') {
      simRef.current.mood = Math.min(100, simRef.current.mood + 3);
      triggerEmoteAction('waving', t('Caring for plant', 'Merawat Tanaman'));
    } else if (near.id === 'wardrobe') triggerEmoteAction('stretching', t('Checking outfit', 'Melihat Pakaian di Lemari'));
    else triggerEmoteAction('waving', t('Waving', 'Melambai'));
  };

  const addItemToRoom = (itemId: DecorItemId) => {
    const room = stateRef.current.activeRoom;
    const meta = DECOR_LIBRARY[itemId];
    const items = getActiveItems(room);
    const prefix = room.slice(0, 2);
    const uid = `${prefix}_${itemId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

    const countSame = items.filter((i) => i.id === itemId).length;
    const staggerX = ((countSame % 4) - 1.5) * 0.28;
    const bounds = getRoomWalkBounds(room);

    let x = 0;
    let y = 0;
    let z = 0.25;

    if (meta.surface === 'wall') {
      const winX =
        room === 'kitchen'
          ? stateRef.current.kitchenWindowX
          : room === 'livingroom'
            ? stateRef.current.livingWindowX
            : room === 'bathroom'
              ? stateRef.current.bathroomWindowX
              : stateRef.current.bedroomWindowX;
      x = winX > 0 ? -2.2 + staggerX * 0.5 : 2.2 + staggerX * 0.5;
      x = Number(THREE.MathUtils.clamp(x, bounds.minX + meta.halfW, bounds.maxX - meta.halfW).toFixed(3));
      y = room === 'balcony' ? 0.72 : 1.92;
      z = ROOM_BOUNDS.wallZ + (room === 'balcony' ? 0.08 : 0.04);
    } else if (meta.surface === 'tabletop') {
      const preferredOrder: DecorItemId[] =
        itemId === 'tv'
          ? ['tv_cabinet', 'desk', 'coffee_table', 'dining_table', 'kitchen_set', 'patio_table']
          : itemId === 'flower_pot_table'
            ? ['coffee_table', 'patio_table', 'dining_table', 'tv_cabinet', 'desk', 'kitchen_set']
            : ['dining_table', 'desk', 'coffee_table', 'patio_table', 'tv_cabinet', 'kitchen_set'];
      const surf =
        (itemId === 'tv' ? items.find((i) => i.id === 'tv_cabinet') : undefined) ??
        findClosestItem(items, preferredOrder, simRef.current.charX, simRef.current.charZ)?.item ??
        items.find((i) => preferredOrder.includes(i.id));
      if (surf) {
        const sm = DECOR_LIBRARY[surf.id];
        x = Number(
          THREE.MathUtils.clamp(
            surf.x + (itemId === 'tv' ? 0 : staggerX * 0.7),
            surf.x - sm.halfW + 0.14,
            surf.x + sm.halfW - 0.14,
          ).toFixed(3),
        );
        z = Number(
          THREE.MathUtils.clamp(surf.z, surf.z - sm.halfD + 0.1, surf.z + sm.halfD - 0.1).toFixed(3),
        );
        y = SURFACE_SUPPORT_HEIGHTS[surf.id] ?? 0;
      } else {
        x = Number(THREE.MathUtils.clamp(simRef.current.charX + staggerX, bounds.minX + 0.4, bounds.maxX - 0.4).toFixed(3));
        z = Number(THREE.MathUtils.clamp(0.18 + (countSame % 2) * 0.22, bounds.minZ + 0.2, bounds.maxZ - 0.2).toFixed(3));
      }
    } else {
      const baseX = itemId === 'kitchen_set' ? 0 : simRef.current.charX + staggerX * 0.9;
      x = Number(
        THREE.MathUtils.clamp(
          baseX,
          bounds.minX + meta.halfW * 0.7,
          bounds.maxX - meta.halfW * 0.7,
        ).toFixed(3),
      );
      z = Number(
        THREE.MathUtils.clamp(
          itemId === 'kitchen_set' ? -0.94 : itemId === 'balcony_planter' ? -1.02 : 0.15 + (countSame % 3) * 0.18,
          bounds.minZ + meta.halfD * 0.4,
          bounds.maxZ - meta.halfD * 0.4,
        ).toFixed(3),
      );
    }

    const newItem: PlacedDecorItem = { uid, id: itemId, x, y, z, rotY: 0 };
    setActiveRoomItems(room, (prev) => [...prev, newItem]);
    if (stateRef.current.mode !== 'decorate') {
      putDownCarriedItem(true);
      setMode('decorate');
    }
    setSelectedUid(uid);
    playSoftClick(stateRef.current.soundEnabled);
    showToast(
      langRef.current === 'id'
        ? `Menambahkan ${getDecorLabel(itemId)} ke ${getRoomLabel(room)}`
        : `Added ${getDecorLabel(itemId)} to ${getRoomLabel(room)}`,
    );
  };

  const deleteSelectedFurniture = () => {
    const uid = stateRef.current.selectedUid;
    if (!uid || uid === 'window') return;
    const room = stateRef.current.activeRoom;
    const existing = getActiveItems(room).find((i) => i.uid === uid);
    if (!existing) return;

    if (simRef.current.activeSitUid === uid) {
      simRef.current.walkTarget = null;
      simRef.current.activeAction = 'idle';
      simRef.current.activeSitUid = null;
      setActivity('idle');
    }
    if (simRef.current.carriedItem?.uid === uid) {
      simRef.current.carriedItem = null;
      setCarriedItem(null);
    }

    setActiveRoomItems(room, (prev) => prev.filter((it) => it.uid !== uid));
    setSelectedUid(null);
    playSoftClick(stateRef.current.soundEnabled);
    showToast(t(`Removed ${getDecorLabel(existing.id)}`, `Menghapus ${getDecorLabel(existing.id)}`));
  };

  const rotateSelectedFurniture = () => {
    const uid = stateRef.current.selectedUid;
    if (!uid || uid === 'window') return;
    const room = stateRef.current.activeRoom;
    const target = getActiveItems(room).find((it) => it.uid === uid);
    if (!target || !DECOR_LIBRARY[target.id].rotatable) return;

    setActiveRoomItems(room, (prev) =>
      prev.map((it) => (it.uid === uid ? { ...it, rotY: it.rotY + Math.PI / 2 } : it)),
    );
    playSoftClick(stateRef.current.soundEnabled);
  };

  const resetRoomLayout = () => {
    simRef.current.activeSitUid = null;
    simRef.current.carriedItem = null;
    setCarriedItem(null);
    setSelectedUid(null);

    const room = stateRef.current.activeRoom;
    if (room === 'world_map') {
      setWorldMapItems(createDefaultWorldMapItems());
      simRef.current.charX = -35.5;
      simRef.current.charZ = 0.25;
      showToast(t('World street map reset', 'Peta jalan panjang dikembalikan'));
    } else if (room === 'mall') {
      setMallItems(createDefaultMallItems());
      simRef.current.charX = 0.0;
      simRef.current.charZ = 0.56;
      showToast(t('Shopping mall layout reset', 'Tata letak mall dikembalikan'));
    } else if (room === 'market') {
      setMarketItems(createDefaultMarketItems());
      simRef.current.charX = 0.0;
      simRef.current.charZ = 0.56;
      showToast(t('Market hall layout reset', 'Tata letak pasar dikembalikan'));
    } else if (room === 'kitchen') {
      setKitchenItems(createDefaultKitchenItems());
      setKitchenWindowX(-1.55);
      setKitchenLayout('stove_left');
      setPlateContent('food');
      simRef.current.charX = 0.25;
      simRef.current.charZ = 0.45;
      showToast(t('Kitchen layout reset', 'Tata letak dapur dikembalikan'));
    } else if (room === 'livingroom') {
      setLivingItems(createDefaultLivingRoomItems());
      setLivingWindowX(-0.15);
      setTvOn(true);
      simRef.current.charX = 0.05;
      simRef.current.charZ = 0.52;
      showToast(t('Living room layout reset', 'Tata letak ruang tamu dikembalikan'));
    } else if (room === 'bathroom') {
      setBathroomItems(createDefaultBathroomItems());
      setBathroomWindowX(0.65);
      setWashingActive(false);
      simRef.current.charX = 0.0;
      simRef.current.charZ = 0.52;
      showToast(t('Bathroom layout reset', 'Tata letak kamar mandi dikembalikan'));
    } else if (room === 'balcony') {
      setBalconyItems(createDefaultBalconyItems());
      simRef.current.charX = 0.0;
      simRef.current.charZ = 0.58;
      showToast(t('Balcony layout reset', 'Tata letak balkon dikembalikan'));
    } else {
      setBedroomItems(createDefaultBedroomItems());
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

  // Fresh callback bridge for global keyboard listener (never re-binds listener on render)
  const keyActionsRef = useRef({
    handleContextInteract,
    handlePickUp,
    handlePutDown,
    handleSitOrStand,
    handleToggleCrouch,
    triggerJump,
    triggerEmoteAction,
    startWalkToActivity,
    toggleLampOrLight,
    cyclePainting,
    cycleTimePreset,
    rotateSelectedFurniture,
    deleteSelectedFurniture,
    swapKitchenStoveSink,
    nudgeCurrentWindow,
    switchRoom,
    enterWorldGate,
    zoomCameraBy,
    resetCameraView,
    putDownCarriedItem,
    getActiveItems,
  });
  keyActionsRef.current = {
    handleContextInteract,
    handlePickUp,
    handlePutDown,
    handleSitOrStand,
    handleToggleCrouch,
    triggerJump,
    triggerEmoteAction,
    startWalkToActivity,
    toggleLampOrLight,
    cyclePainting,
    cycleTimePreset,
    rotateSelectedFurniture,
    deleteSelectedFurniture,
    swapKitchenStoveSink,
    nudgeCurrentWindow,
    switchRoom,
    enterWorldGate,
    zoomCameraBy,
    resetCameraView,
    putDownCarriedItem,
    getActiveItems,
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const code = resolveKeyCode(e);
      if (!code) return;

      // Prevent focused UI buttons from intercepting Space/Arrow/Enter or scrolling the page
      if (document.activeElement instanceof HTMLButtonElement) {
        document.activeElement.blur();
      }
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space' ||
        code === 'Tab'
      ) {
        e.preventDefault();
      }

      keysRef.current[code] = true;
      keysRef.current.ShiftLeft = e.shiftKey;
      if (e.repeat) return;

      const act = keyActionsRef.current;
      const curLangId = langRef.current === 'id';

      if (code === 'KeyM') {
        onSetMenuOpenRef.current(!stateRef.current.menuOpen);
        return;
      }
      if (stateRef.current.menuOpen) {
        if (code === 'Escape') onSetMenuOpenRef.current(false);
        return;
      }

      if (code === 'Tab') {
        act.switchRoom(getNextRoomInList(stateRef.current.activeRoom));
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
        if (stateRef.current.mode === 'play') act.putDownCarriedItem(true);
        setMode((m) => (m === 'play' ? 'decorate' : 'play'));
        setContextTargetId(null);
        playSoftClick(stateRef.current.soundEnabled);
        return;
      }
      if (code === 'Equal' || code === 'NumpadAdd') {
        act.zoomCameraBy(1.16);
        return;
      }
      if (code === 'Minus' || code === 'NumpadSubtract') {
        act.zoomCameraBy(1 / 1.16);
        return;
      }
      if (code === 'Digit0' || code === 'Numpad0') {
        act.resetCameraView();
        return;
      }
      if (code === 'Escape' && pseudoFullscreenRef.current) {
        setPseudoFullscreen(false);
        setIsFullscreen(false);
        return;
      }
      if (code === 'BracketLeft') {
        act.nudgeCurrentWindow(-0.22);
        return;
      }
      if (code === 'BracketRight') {
        act.nudgeCurrentWindow(0.22);
        return;
      }
      if (code === 'KeyX') {
        act.swapKitchenStoveSink();
        return;
      }

      if (stateRef.current.mode === 'decorate') {
        if (code === 'KeyR') act.rotateSelectedFurniture();
        else if (code === 'Delete' || code === 'Backspace') act.deleteSelectedFurniture();
        else if (code === 'KeyQ') setShowLibraryPicker((v) => !v);
        return;
      }

      const activeItems = act.getActiveItems();
      const hasKitchenSet = activeItems.some((i) => i.id === 'kitchen_set');
      const hasDiningChair = activeItems.some((i) => i.id === 'dining_chair');

      if (code === 'Space') {
        act.triggerJump();
      } else if (code === 'KeyE' || code === 'Enter') {
        act.handleContextInteract();
      } else if (code === 'KeyC') {
        act.handleToggleCrouch();
      } else if (code === 'KeyG') {
        if (simRef.current.carriedItem) act.handlePutDown();
        else act.handlePickUp();
      } else if (code === 'KeyF' || code === 'Escape') {
        act.handleSitOrStand();
      } else if (code === 'Digit1') {
        act.triggerEmoteAction('waving', curLangId ? 'Melambai' : 'Waving');
      } else if (code === 'Digit2') {
        act.triggerEmoteAction('dancing', curLangId ? 'Menari' : 'Dancing');
      } else if (code === 'Digit3') {
        act.triggerEmoteAction('stretching', curLangId ? 'Peregangan / Ceria' : 'Stretch / Cheer');
      } else if (code === 'Digit4') {
        act.triggerEmoteAction('exercising', curLangId ? 'Olahraga / Latihan' : 'Exercise / Form');
      } else if (code === 'Digit5') {
        if (hasKitchenSet && stateRef.current.activeRoom === 'kitchen') act.startWalkToActivity('cooking');
        else if (activeItems.some((i) => i.id === 'chair')) act.startWalkToActivity('sitting_chair');
        else if (hasKitchenSet) act.startWalkToActivity('cooking');
      } else if (code === 'Digit6') {
        if (hasKitchenSet && stateRef.current.activeRoom === 'kitchen') act.startWalkToActivity('washing_dishes');
        else if (activeItems.some((i) => i.id === 'bed')) act.startWalkToActivity('sitting_bed');
        else if (hasKitchenSet) act.startWalkToActivity('washing_dishes');
      } else if (code === 'Digit7') {
        if (hasDiningChair && stateRef.current.activeRoom === 'kitchen') act.startWalkToActivity('eating_table');
        else if (activeItems.some((i) => i.id === 'bed')) act.startWalkToActivity('sleeping_bed');
        else if (hasDiningChair) act.startWalkToActivity('eating_table');
      } else if (code === 'KeyL') {
        act.toggleLampOrLight();
      } else if (code === 'KeyP') {
        if (activeItems.some((i) => i.id === 'painting')) act.cyclePainting();
      } else if (code === 'KeyT') {
        act.cycleTimePreset();
      }
    };

    const up = (e: KeyboardEvent) => {
      const code = resolveKeyCode(e);
      if (code) keysRef.current[code] = false;
      keysRef.current.ShiftLeft = e.shiftKey;
      if (!e.shiftKey) keysRef.current.ShiftRight = false;
    };

    const clearKeys = () => {
      keysRef.current = {};
    };

    window.addEventListener('keydown', down, { capture: true });
    window.addEventListener('keyup', up, { capture: true });
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);
    return () => {
      window.removeEventListener('keydown', down, { capture: true });
      window.removeEventListener('keyup', up, { capture: true });
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
    };
  }, []);

  // Sync unified room item managers whenever items, states, or held item change
  useEffect(() => {
    bedroomRef.current?.itemManager.sync(
      bedroomItems,
      carriedItem?.room === 'bedroom' ? carriedItem.uid : null,
      {
        lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [bedroomItems, carriedItem, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    kitchenRef.current?.itemManager.sync(
      kitchenItems,
      carriedItem?.room === 'kitchen' ? carriedItem.uid : null,
      {
        lampOn: kitchenLightOn || lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [kitchenItems, carriedItem, kitchenLightOn, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    livingRef.current?.itemManager.sync(
      livingItems,
      carriedItem?.room === 'livingroom' ? carriedItem.uid : null,
      {
        lampOn: livingLightOn || lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [livingItems, carriedItem, livingLightOn, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    bathroomRef.current?.itemManager.sync(
      bathroomItems,
      carriedItem?.room === 'bathroom' ? carriedItem.uid : null,
      {
        lampOn: bathroomLightOn || lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [bathroomItems, carriedItem, bathroomLightOn, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    balconyRef.current?.itemManager.sync(
      balconyItems,
      carriedItem?.room === 'balcony' ? carriedItem.uid : null,
      {
        lampOn: balconyLightOn || lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [balconyItems, carriedItem, balconyLightOn, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    mallRef.current?.itemManager.sync(
      mallItems,
      carriedItem?.room === 'mall' ? carriedItem.uid : null,
      {
        lampOn: mallLightOn || lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [mallItems, carriedItem, mallLightOn, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    marketRef.current?.itemManager.sync(
      marketItems,
      carriedItem?.room === 'market' ? carriedItem.uid : null,
      {
        lampOn: marketLightOn || lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [marketItems, carriedItem, marketLightOn, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    worldMapRef.current?.itemManager.sync(
      worldMapItems,
      carriedItem?.room === 'world_map' ? carriedItem.uid : null,
      {
        lampOn,
        paintingArt,
        kitchenLayout,
        plateContent,
        timeHours: simRef.current.timeHours,
      },
    );
  }, [worldMapItems, carriedItem, lampOn, paintingArt, kitchenLayout, plateContent]);

  useEffect(() => {
    bedroomRef.current?.setWindowX(bedroomWindowX);
  }, [bedroomWindowX]);

  useEffect(() => {
    kitchenRef.current?.setWindowX(kitchenWindowX);
  }, [kitchenWindowX]);

  useEffect(() => {
    livingRef.current?.setWindowX(livingWindowX);
  }, [livingWindowX]);

  useEffect(() => {
    bathroomRef.current?.setWindowX(bathroomWindowX);
  }, [bathroomWindowX]);

  useEffect(() => {
    bedroomRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
    kitchenRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
    livingRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
    bathroomRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
    balconyRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
    mallRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
    marketRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
    worldMapRef.current?.itemManager.setKitchenLayoutAll(kitchenLayout);
  }, [kitchenLayout]);

  useEffect(() => {
    bedroomRef.current?.itemManager.setPlateContentAll(plateContent);
    kitchenRef.current?.itemManager.setPlateContentAll(plateContent);
    livingRef.current?.itemManager.setPlateContentAll(plateContent);
    bathroomRef.current?.itemManager.setPlateContentAll(plateContent);
    balconyRef.current?.itemManager.setPlateContentAll(plateContent);
    mallRef.current?.itemManager.setPlateContentAll(plateContent);
    marketRef.current?.itemManager.setPlateContentAll(plateContent);
    worldMapRef.current?.itemManager.setPlateContentAll(plateContent);
  }, [plateContent]);

  useEffect(() => {
    bedroomRef.current?.itemManager.setLampStateAll(lampOn);
  }, [lampOn]);

  useEffect(() => {
    kitchenRef.current?.setLightState(kitchenLightOn);
  }, [kitchenLightOn]);

  useEffect(() => {
    livingRef.current?.setLightState(livingLightOn);
  }, [livingLightOn]);

  useEffect(() => {
    bathroomRef.current?.setLightState(bathroomLightOn);
  }, [bathroomLightOn]);

  useEffect(() => {
    balconyRef.current?.setLightState(balconyLightOn);
  }, [balconyLightOn]);

  useEffect(() => {
    mallRef.current?.setLightState(mallLightOn);
  }, [mallLightOn]);

  useEffect(() => {
    marketRef.current?.setLightState(marketLightOn);
  }, [marketLightOn]);

  useEffect(() => {
    bedroomRef.current?.itemManager.setPaintingArtAll(paintingArt);
    kitchenRef.current?.itemManager.setPaintingArtAll(paintingArt);
    livingRef.current?.itemManager.setPaintingArtAll(paintingArt);
    bathroomRef.current?.itemManager.setPaintingArtAll(paintingArt);
    balconyRef.current?.itemManager.setPaintingArtAll(paintingArt);
    mallRef.current?.itemManager.setPaintingArtAll(paintingArt);
    marketRef.current?.itemManager.setPaintingArtAll(paintingArt);
    worldMapRef.current?.itemManager.setPaintingArtAll(paintingArt);
  }, [paintingArt]);

  // Mount Three.js Scene holding BOTH Bedroom & Kitchen sharing 1 DecorLibraryContext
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
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 1000, container.clientHeight || 640);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#c8dceb');
    scene.fog = new THREE.Fog('#c8dceb', 24, 72);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const isInitialWorldMap = stateRef.current.activeRoom === 'world_map';
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, isInitialWorldMap ? 160 : 40);
    camera.position.set(isInitialWorldMap ? simRef.current.charX : 0, isInitialWorldMap ? 2.32 : 1.82, isInitialWorldMap ? 6.9 : 4.5);
    camera.lookAt(isInitialWorldMap ? simRef.current.charX : 0, isInitialWorldMap ? 1.38 : 1.12, -0.35);

    const hemiLight = new THREE.HemisphereLight('#eef4fb', '#c5aa8d', 1.14);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2df', 1.06);
    sunLight.position.set(2.8, 4.6, 4.2);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 18;
    sunLight.shadow.camera.left = -6;
    sunLight.shadow.camera.right = 6;
    sunLight.shadow.camera.top = 5;
    sunLight.shadow.camera.bottom = -3;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight('#e2eaf8', 0.68);
    fillLight.position.set(-4.0, 2.6, 3.2);
    scene.add(fillLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const decorCtx = createDecorLibraryContext(maxAniso);
    const bedroom = buildBedroomScene(maxAniso, decorCtx);
    const kitchen = buildKitchenScene(maxAniso, decorCtx);
    const livingroom = buildLivingRoomScene(maxAniso, decorCtx);
    const bathroom = buildBathroomScene(maxAniso, decorCtx);
    const balcony = buildBalconyScene(maxAniso, decorCtx);
    const mall = buildMallScene(maxAniso, decorCtx);
    const market = buildMarketScene(maxAniso, decorCtx);
    const worldMap = buildWorldMapScene(maxAniso, decorCtx);
    bedroomRef.current = bedroom;
    kitchenRef.current = kitchen;
    livingRef.current = livingroom;
    bathroomRef.current = bathroom;
    balconyRef.current = balcony;
    mallRef.current = mall;
    marketRef.current = market;
    worldMapRef.current = worldMap;
    scene.add(
      bedroom.roomGroup,
      kitchen.roomGroup,
      livingroom.roomGroup,
      bathroom.roomGroup,
      balcony.roomGroup,
      mall.roomGroup,
      market.roomGroup,
      worldMap.roomGroup,
    );

    const getSceneAssets = (room: RoomId) => {
      if (room === 'world_map') return worldMap;
      if (room === 'mall') return mall;
      if (room === 'market') return market;
      if (room === 'kitchen') return kitchen;
      if (room === 'livingroom') return livingroom;
      if (room === 'bathroom') return bathroom;
      if (room === 'balcony') return balcony;
      return bedroom;
    };

    // Apply initial states cleanly to all arenas
    const curState = stateRef.current;
    bedroom.setWindowX(curState.bedroomWindowX);
    bedroom.itemManager.sync(curState.bedroomItems, curState.carriedItem?.room === 'bedroom' ? curState.carriedItem.uid : null, {
      lampOn: curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    bedroom.itemManager.updateClocksAll(simRef.current.timeHours);

    kitchen.setWindowX(curState.kitchenWindowX);
    kitchen.itemManager.sync(curState.kitchenItems, curState.carriedItem?.room === 'kitchen' ? curState.carriedItem.uid : null, {
      lampOn: curState.kitchenLightOn || curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    kitchen.setLightState(curState.kitchenLightOn);
    kitchen.itemManager.updateClocksAll(simRef.current.timeHours);

    livingroom.setWindowX(curState.livingWindowX);
    livingroom.itemManager.sync(curState.livingItems, curState.carriedItem?.room === 'livingroom' ? curState.carriedItem.uid : null, {
      lampOn: curState.livingLightOn || curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    livingroom.setLightState(curState.livingLightOn);
    livingroom.itemManager.updateClocksAll(simRef.current.timeHours);

    bathroom.setWindowX(curState.bathroomWindowX);
    bathroom.itemManager.sync(curState.bathroomItems, curState.carriedItem?.room === 'bathroom' ? curState.carriedItem.uid : null, {
      lampOn: curState.bathroomLightOn || curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    bathroom.setLightState(curState.bathroomLightOn);
    bathroom.itemManager.updateClocksAll(simRef.current.timeHours);

    balcony.itemManager.sync(curState.balconyItems, curState.carriedItem?.room === 'balcony' ? curState.carriedItem.uid : null, {
      lampOn: curState.balconyLightOn || curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    balcony.setLightState(curState.balconyLightOn);
    balcony.itemManager.updateClocksAll(simRef.current.timeHours);

    mall.itemManager.sync(curState.mallItems, curState.carriedItem?.room === 'mall' ? curState.carriedItem.uid : null, {
      lampOn: curState.mallLightOn || curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    mall.setLightState(curState.mallLightOn);
    mall.itemManager.updateClocksAll(simRef.current.timeHours);

    market.itemManager.sync(curState.marketItems, curState.carriedItem?.room === 'market' ? curState.carriedItem.uid : null, {
      lampOn: curState.marketLightOn || curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    market.setLightState(curState.marketLightOn);
    market.itemManager.updateClocksAll(simRef.current.timeHours);

    worldMap.itemManager.sync(curState.worldMapItems, curState.carriedItem?.room === 'world_map' ? curState.carriedItem.uid : null, {
      lampOn: curState.lampOn,
      paintingArt: curState.paintingArt,
      kitchenLayout: curState.kitchenLayout,
      plateContent: curState.plateContent,
      timeHours: simRef.current.timeHours,
    });
    worldMap.itemManager.updateClocksAll(simRef.current.timeHours);

    bedroom.roomGroup.visible = curState.activeRoom === 'bedroom';
    kitchen.roomGroup.visible = curState.activeRoom === 'kitchen';
    livingroom.roomGroup.visible = curState.activeRoom === 'livingroom';
    bathroom.roomGroup.visible = curState.activeRoom === 'bathroom';
    balcony.roomGroup.visible = curState.activeRoom === 'balcony';
    mall.roomGroup.visible = curState.activeRoom === 'mall';
    market.roomGroup.visible = curState.activeRoom === 'market';
    worldMap.roomGroup.visible = curState.activeRoom === 'world_map';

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

    const activePointers = new Map<number, { x: number; y: number }>();
    const pinchPrev = { dist: 0, midX: 0, midY: 0 };
    let panDrag: {
      pointerId: number;
      lastX: number;
      lastY: number;
      active: boolean;
      forcePan: boolean;
    } | null = null;
    let uiZoomTimer = 0;
    const scheduleCamUiSync = () => {
      if (uiZoomTimer) return;
      uiZoomTimer = window.setTimeout(() => {
        uiZoomTimer = 0;
        syncCamUi();
      }, 60);
    };

    const getWorldPerPx = () => {
      const baseZ =
        stateRef.current.activeRoom === 'world_map'
          ? stateRef.current.mode === 'decorate'
            ? 7.6
            : 6.9
          : stateRef.current.mode === 'decorate'
            ? 4.95
            : 4.45;
      const dist = THREE.MathUtils.clamp(baseZ / camViewRef.current.zoom, 1.85, 8.6);
      return (2 * dist * Math.tan(THREE.MathUtils.degToRad(17.5))) / Math.max(240, renderer.domElement.clientHeight);
    };

    const updateNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handleWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const factor = Math.exp(-ev.deltaY * 0.0014);
      camViewRef.current.zoom *= factor;
      clampCameraView();
      scheduleCamUiSync();
    };

    const handleContextMenu = (ev: MouseEvent) => {
      ev.preventDefault();
    };

    const handlePointerDown = (ev: PointerEvent) => {
      focusGameViewport();
      activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (activePointers.size === 2) {
        dragRef.current = null;
        panDrag = null;
        const pts = Array.from(activePointers.values());
        pinchPrev.dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchPrev.midX = (pts[0].x + pts[1].x) * 0.5;
        pinchPrev.midY = (pts[0].y + pts[1].y) * 0.5;
        return;
      }

      downX = ev.clientX;
      downY = ev.clientY;
      const explicitPan =
        ev.button === 2 ||
        ev.button === 1 ||
        (ev.button === 0 && (stateRef.current.panMode || ev.shiftKey || ev.altKey));

      if (explicitPan) {
        panDrag = {
          pointerId: ev.pointerId,
          lastX: ev.clientX,
          lastY: ev.clientY,
          active: true,
          forcePan: true,
        };
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }

      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);

      const curRoom = stateRef.current.activeRoom;
      const activeScene = getSceneAssets(curRoom);
      const winHitbox = 'windowHitbox' in activeScene ? activeScene.windowHitbox : undefined;
      const hits = raycaster.intersectObjects(activeScene.itemManager.getHitboxes(winHitbox), false);
      const hitUid = hits[0]?.object.userData.itemUid as string | undefined;

      if (stateRef.current.mode === 'decorate') {
        if (!hitUid) {
          setSelectedUid(null);
          if (ev.button === 0) {
            panDrag = {
              pointerId: ev.pointerId,
              lastX: ev.clientX,
              lastY: ev.clientY,
              active: false,
              forcePan: false,
            };
          }
          return;
        }
        setSelectedUid(hitUid);

        if (hitUid === 'window') {
          const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(ROOM_BOUNDS.wallZ + 0.02));
          raycaster.ray.intersectPlane(plane, tmpHit);
          const curWinX =
            curRoom === 'kitchen'
              ? stateRef.current.kitchenWindowX
              : curRoom === 'livingroom'
                ? stateRef.current.livingWindowX
                : curRoom === 'bathroom'
                  ? stateRef.current.bathroomWindowX
                  : stateRef.current.bedroomWindowX;
          dragRef.current = {
            targetUid: 'window',
            plane,
            offset: new THREE.Vector3(curWinX - tmpHit.x, 0, 0),
            children: [],
          };
          renderer.domElement.style.cursor = 'ew-resize';
          playSoftClick(stateRef.current.soundEnabled);
          return;
        }

        const roomItems = getActiveItems();
        const item = roomItems.find((i) => i.uid === hitUid);
        if (!item) return;

        const meta = DECOR_LIBRARY[item.id];
        const plane =
          meta.surface === 'wall'
            ? new THREE.Plane(new THREE.Vector3(0, 0, 1), -(ROOM_BOUNDS.wallZ + 0.04))
            : new THREE.Plane(new THREE.Vector3(0, 1, 0), -item.y);
        raycaster.ray.intersectPlane(plane, tmpHit);
        const offset = new THREE.Vector3(item.x - tmpHit.x, item.y - tmpHit.y, item.z - tmpHit.z);

        // If dragging any surface item (desk, dining_table, kitchen_set), carry tabletop items atop it!
        const children: Array<{ uid: string; dx: number; dz: number; baseY: number }> = [];
        const supportH = SURFACE_SUPPORT_HEIGHTS[item.id];
        if (supportH) {
          for (const other of roomItems) {
            if (other.uid === item.uid) continue;
            if (
              DECOR_LIBRARY[other.id].surface === 'tabletop' &&
              Math.abs(other.y - supportH) < 0.06 &&
              isPointOverBox(other.x, other.z, item, meta.halfW, meta.halfD)
            ) {
              children.push({ uid: other.uid, dx: other.x - item.x, dz: other.z - item.z, baseY: supportH });
            }
          }
        }

        dragRef.current = { targetUid: item.uid, plane, offset, children };
        renderer.domElement.style.cursor = 'grabbing';
        playSoftClick(stateRef.current.soundEnabled);
        return;
      }

      if (ev.button === 0) {
        panDrag = {
          pointerId: ev.pointerId,
          lastX: ev.clientX,
          lastY: ev.clientY,
          active: false,
          forcePan: false,
        };
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      if (activePointers.has(ev.pointerId)) {
        activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      }
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        if (pinchPrev.dist > 5) {
          camViewRef.current.zoom *= dist / pinchPrev.dist;
          const worldPerPx = getWorldPerPx();
          camViewRef.current.panX -= (midX - pinchPrev.midX) * worldPerPx;
          camViewRef.current.panY += (midY - pinchPrev.midY) * worldPerPx;
          clampCameraView();
          scheduleCamUiSync();
        }
        pinchPrev.dist = dist;
        pinchPrev.midX = midX;
        pinchPrev.midY = midY;
        return;
      }

      if (panDrag && ev.pointerId === panDrag.pointerId) {
        const dx = ev.clientX - panDrag.lastX;
        const dy = ev.clientY - panDrag.lastY;
        if (!panDrag.active && Math.hypot(ev.clientX - downX, ev.clientY - downY) > 5) {
          panDrag.active = true;
        }
        if (panDrag.active) {
          const worldPerPx = getWorldPerPx();
          camViewRef.current.panX -= dx * worldPerPx;
          camViewRef.current.panY += dy * worldPerPx;
          clampCameraView();
          panDrag.lastX = ev.clientX;
          panDrag.lastY = ev.clientY;
          renderer.domElement.style.cursor = 'grabbing';
          scheduleCamUiSync();
          return;
        }
      }

      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const room = stateRef.current.activeRoom;
      const activeScene = getSceneAssets(room);
      const drag = dragRef.current;

      if (drag && stateRef.current.mode === 'decorate') {
        if (!raycaster.ray.intersectPlane(drag.plane, tmpHit)) return;
        const rawX = tmpHit.x + drag.offset.x;
        const rawY = tmpHit.y + drag.offset.y;
        const rawZ = tmpHit.z + drag.offset.z;

        if (drag.targetUid === 'window') {
          if (room === 'kitchen') {
            setKitchenWindowX(
              Number(THREE.MathUtils.clamp(rawX, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX).toFixed(2)),
            );
          } else if (room === 'livingroom') {
            setLivingWindowX(
              Number(THREE.MathUtils.clamp(rawX, ROOM_BOUNDS.livingWindowMinX, ROOM_BOUNDS.livingWindowMaxX).toFixed(2)),
            );
          } else if (room === 'bathroom') {
            setBathroomWindowX(
              Number(THREE.MathUtils.clamp(rawX, ROOM_BOUNDS.bathroomWindowMinX, ROOM_BOUNDS.bathroomWindowMaxX).toFixed(2)),
            );
          } else {
            setBedroomWindowX(
              Number(THREE.MathUtils.clamp(rawX, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX).toFixed(2)),
            );
          }
          return;
        }

        const dragUid = drag.targetUid;
        const rBounds = getRoomWalkBounds(room);
        setActiveRoomItems(room, (prev) => {
          const dragged = prev.find((i) => i.uid === dragUid);
          if (!dragged) return prev;
          const meta = DECOR_LIBRARY[dragged.id];
          const nextX = THREE.MathUtils.clamp(
            rawX,
            rBounds.minX + meta.halfW * 0.65,
            rBounds.maxX - meta.halfW * 0.65,
          );
          const childMap = new Map(drag.children.map((c) => [c.uid, c]));

          if (meta.surface === 'wall') {
            return prev.map((it) =>
              it.uid === dragUid
                ? {
                    ...it,
                    x: Number(nextX.toFixed(3)),
                    y: Number(THREE.MathUtils.clamp(rawY, 0.95, 2.75).toFixed(3)),
                    z: ROOM_BOUNDS.wallZ + 0.04,
                  }
                : it,
            );
          }

          const nextZ = THREE.MathUtils.clamp(
            rawZ,
            rBounds.minZ + meta.halfD * 0.45,
            rBounds.maxZ - meta.halfD * 0.45,
          );
          const nextY =
            meta.surface === 'tabletop' ? getSupportingSurfaceY(nextX, nextZ, prev, dragUid) : 0;

          return prev.map((it) => {
            if (it.uid === dragUid) {
              return { ...it, x: Number(nextX.toFixed(3)), y: nextY, z: Number(nextZ.toFixed(3)) };
            }
            const ch = childMap.get(it.uid);
            if (ch) {
              return {
                ...it,
                x: Number((nextX + ch.dx).toFixed(3)),
                z: Number((nextZ + ch.dz).toFixed(3)),
                y: ch.baseY,
              };
            }
            return it;
          });
        });
        return;
      }

      if (stateRef.current.panMode) {
        renderer.domElement.style.cursor = 'grab';
        return;
      }

      const winHitbox = 'windowHitbox' in activeScene ? activeScene.windowHitbox : undefined;
      const hits = raycaster.intersectObjects(activeScene.itemManager.getHitboxes(winHitbox), false);
      if (hits.length > 0) {
        const hid = hits[0].object.userData.itemUid as string | undefined;
        if (stateRef.current.mode === 'decorate') {
          renderer.domElement.style.cursor = hid === 'window' ? 'ew-resize' : 'grab';
        } else {
          renderer.domElement.style.cursor = hid === 'window' ? 'default' : 'pointer';
        }
      } else {
        renderer.domElement.style.cursor = 'default';
      }
    };

    const handlePointerCancel = (ev: PointerEvent) => {
      activePointers.delete(ev.pointerId);
      if (panDrag && ev.pointerId === panDrag.pointerId) panDrag = null;
      dragRef.current = null;
      renderer.domElement.style.cursor = stateRef.current.panMode ? 'grab' : 'default';
    };

    const handlePointerUp = (ev: PointerEvent) => {
      activePointers.delete(ev.pointerId);
      if (panDrag && ev.pointerId === panDrag.pointerId) {
        const wasActivePan = panDrag.active || panDrag.forcePan;
        panDrag = null;
        renderer.domElement.style.cursor = stateRef.current.panMode ? 'grab' : 'default';
        if (wasActivePan) {
          syncCamUi();
          return;
        }
      }
      if (dragRef.current) {
        dragRef.current = null;
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
      if (stateRef.current.mode !== 'play') return;

      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const curRoom = stateRef.current.activeRoom;
      const activeScene = getSceneAssets(curRoom);
      const winHitbox = 'windowHitbox' in activeScene ? activeScene.windowHitbox : undefined;

      // World map entrance gates click handling
      if (curRoom === 'world_map') {
        const gHits = raycaster.intersectObjects(worldMap.gateHitboxes, false);
        if (gHits.length > 0) {
          const gid = gHits[0].object.userData.gateId as string | undefined;
          const gate = gid ? WORLD_GATES.find((g) => g.id === gid) : undefined;
          if (gate) {
            if (Math.abs(gate.x - simRef.current.charX) < 2.15) {
              keyActionsRef.current.enterWorldGate(gate);
            } else {
              simRef.current.walkTarget = { x: gate.x, z: 0.15, gateTarget: gate };
              simRef.current.activeAction = 'walking';
              setActivity('walking');
              playSoftClick(stateRef.current.soundEnabled);
            }
            return;
          }
        }
      }

      const hits = raycaster.intersectObjects(activeScene.itemManager.getHitboxes(winHitbox), false);

      if (hits.length > 0) {
        const hitUid = hits[0].object.userData.itemUid as string | undefined;
        const hitId = hits[0].object.userData.itemId as DecorItemId | undefined;
        if (!hitUid || hitUid === 'window' || !hitId) return;
        setContextTargetId(hitId);
        const items = getActiveItems();
        const clickedItem = items.find((i) => i.uid === hitUid);

        if (hitId === 'kitchen_set' && clickedItem) {
          const hx = hits[0].point.x;
          const stoveX = getModuleWorldX(clickedItem, stateRef.current.kitchenLayout, 'stove');
          const sinkX = getModuleWorldX(clickedItem, stateRef.current.kitchenLayout, 'sink');
          if (Math.abs(hx - stoveX) <= 0.72) startWalkToActivity('cooking', clickedItem.uid);
          else if (Math.abs(hx - sinkX) <= 0.72) startWalkToActivity('washing_dishes', clickedItem.uid);
          else swapKitchenStoveSink();
        } else if (hitId === 'plate') {
          cyclePlateContent();
        } else if (hitId === 'fridge') {
          triggerEmoteAction('waving', langRef.current === 'id' ? 'Membuka Kulkas' : 'Opened Fridge');
        } else if (hitId === 'water_dispenser') {
          triggerEmoteAction('waving', langRef.current === 'id' ? 'Mengambil Air Minum' : 'Getting Water');
        } else if (hitId === 'glass' || hitId === 'pitcher') {
          triggerEmoteAction('waving', langRef.current === 'id' ? 'Menuang Air Minum' : 'Pouring Water');
        } else if (hitId === 'dining_chair') {
          startWalkToActivity('eating_table', hitUid);
        } else if (hitId === 'dining_table' && clickedItem) {
          const nearChair = findClosestItem(items, 'dining_chair', clickedItem.x, clickedItem.z, 3.0);
          startWalkToActivity('eating_table', nearChair?.item.uid);
        } else if (hitId === 'sofa') {
          startWalkToActivity('sitting_sofa', hitUid);
        } else if (hitId === 'coffee_table' && clickedItem) {
          const nearSofa = findClosestItem(items, 'sofa', clickedItem.x, clickedItem.z, 3.0);
          startWalkToActivity('sitting_sofa', nearSofa?.item.uid);
        } else if (hitId === 'tv' || hitId === 'tv_cabinet') {
          toggleTvPower();
        } else if (hitId === 'lounge_chair') {
          startWalkToActivity('sitting_lounge', hitUid);
        } else if (hitId === 'patio_table' && clickedItem) {
          const nearLc = findClosestItem(items, 'lounge_chair', clickedItem.x, clickedItem.z, 3.0);
          startWalkToActivity('sitting_lounge', nearLc?.item.uid);
        } else if (hitId === 'mall_bench') {
          startWalkToActivity('sitting_bench', hitUid);
        } else if (hitId === 'shop_display') {
          triggerEmoteAction('waving', langRef.current === 'id' ? 'Melihat Etalase Toko' : 'Browsing Shop');
        } else if (hitId === 'market_stall') {
          triggerEmoteAction('waving', langRef.current === 'id' ? 'Melihat Lapak Pasar' : 'Browsing Stall');
        } else if (hitId === 'toilet') {
          startWalkToActivity('using_toilet', hitUid);
        } else if (hitId === 'bathroom_sink') {
          startWalkToActivity('washing_hands', hitUid);
        } else if (hitId === 'bathtub') {
          startWalkToActivity('taking_bath', hitUid);
        } else if (hitId === 'shower_unit') {
          startWalkToActivity('taking_shower', hitUid);
        } else if (hitId === 'washing_machine') {
          toggleWasher();
        } else if (hitId === 'bath_rack') {
          triggerEmoteAction('waving', langRef.current === 'id' ? 'Mengambil sabun & handuk' : 'Taking soap & towel');
        } else if (hitId === 'flower_pot_table' || hitId === 'balcony_planter' || hitId === 'plant' || hitId === 'kitchen_plant') {
          triggerEmoteAction('waving', langRef.current === 'id' ? 'Merawat Tanaman' : 'Caring for plant');
        } else if (hitId === 'lamp') {
          toggleLampOrLight();
        } else if (hitId === 'painting') {
          cyclePainting();
        } else if (hitId === 'chair') {
          startWalkToActivity('sitting_chair', hitUid);
        } else if (hitId === 'pc' && clickedItem) {
          const nearChair = findClosestItem(items, 'chair', clickedItem.x, clickedItem.z, 3.0);
          startWalkToActivity('using_pc', nearChair?.item.uid);
        } else if (hitId === 'bed') {
          startWalkToActivity('sitting_bed', hitUid);
        } else if (hitId === 'alarm_clock') {
          applyTimePreset(simRef.current.timeHours >= 19 || simRef.current.timeHours < 6 ? 'morning' : 'night');
        } else {
          playSoftClick(stateRef.current.soundEnabled);
        }
        return;
      }

      const fHits = raycaster.intersectObject(activeScene.floorHitbox, false);
      if (fHits.length > 0) {
        const pt = fHits[0].point;
        const rBounds = getRoomWalkBounds(curRoom);
        setContextTargetId(null);
        simRef.current.walkTarget = {
          x: THREE.MathUtils.clamp(pt.x, rBounds.minX, rBounds.maxX),
          z: THREE.MathUtils.clamp(pt.z, rBounds.minZ, rBounds.maxZ),
        };
        simRef.current.activeAction = 'walking';
        setActivity('walking');
      }
    };

    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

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

    let prevQuality = stateRef.current.settings.graphicsQuality;
    let prevShadows = stateRef.current.settings.shadowsEnabled;
    let prevTickRoom = stateRef.current.activeRoom;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const gs = stateRef.current.settings;
      if (gs.graphicsQuality !== prevQuality) {
        prevQuality = gs.graphicsQuality;
        const maxPr = gs.graphicsQuality === 'low' ? 1 : gs.graphicsQuality === 'medium' ? 1.5 : 2;
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxPr));
      }
      if (gs.shadowsEnabled !== prevShadows) {
        prevShadows = gs.shadowsEnabled;
        const en = !isSoftwareGl && gs.shadowsEnabled;
        renderer.shadowMap.enabled = en;
        sunLight.castShadow = en;
      }
      renderer.toneMappingExposure = gs.brightness * 1.06;
      const curRoom = stateRef.current.activeRoom;
      const desiredFar = curRoom === 'world_map' ? 160 : 40;
      if (Math.abs(camera.fov - gs.cameraFov) > 0.1 || camera.far !== desiredFar) {
        camera.fov = gs.cameraFov;
        camera.far = desiredFar;
        camera.updateProjectionMatrix();
      }

      const sim = simRef.current;
      const activeScene = getSceneAssets(curRoom);
      const roomItems = getActiveItems();
      const walkBounds = getRoomWalkBounds(curRoom);
      bedroom.roomGroup.visible = curRoom === 'bedroom';
      kitchen.roomGroup.visible = curRoom === 'kitchen';
      livingroom.roomGroup.visible = curRoom === 'livingroom';
      bathroom.roomGroup.visible = curRoom === 'bathroom';
      balcony.roomGroup.visible = curRoom === 'balcony';
      mall.roomGroup.visible = curRoom === 'mall';
      market.roomGroup.visible = curRoom === 'market';
      worldMap.roomGroup.visible = curRoom === 'world_map';

      if (!stateRef.current.menuOpen) {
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
        } else if (sim.activeAction === 'taking_bath' || sim.activeAction === 'taking_shower') {
          sim.energy = Math.min(100, sim.energy + dt * 4.5);
          sim.mood = Math.min(100, sim.mood + dt * 4.2);
        } else if (
          sim.activeAction === 'sitting_sofa' ||
          sim.activeAction === 'sitting_lounge' ||
          sim.activeAction === 'sitting_bench'
        ) {
          sim.energy = Math.min(100, sim.energy + dt * 3.2);
          sim.mood = Math.min(100, sim.mood + dt * 2.8);
        } else if (sim.activeAction === 'washing_hands' || sim.activeAction === 'using_toilet') {
          sim.energy = Math.min(100, sim.energy + dt * 1.0);
          sim.mood = Math.min(100, sim.mood + dt * 1.6);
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

        // Keyboard + Virtual Joystick manual movement
        const ks = keysRef.current;
        const joy = joystickRef.current;
        let moveX = 0;
        let moveZ = 0;
        const isRunningKey = Boolean(ks.ShiftLeft || ks.ShiftRight);
        if (stateRef.current.mode === 'play') {
          if (ks.KeyA || ks.ArrowLeft) moveX -= 1;
          if (ks.KeyD || ks.ArrowRight) moveX += 1;
          if (ks.KeyW || ks.ArrowUp) moveZ -= 1;
          if (ks.KeyS || ks.ArrowDown) moveZ += 1;
          if (joy.magnitude > 0.01) {
            moveX += joy.x;
            moveZ += joy.y;
          }
        }

        const rawLen = Math.hypot(moveX, moveZ);
        const clampedMag = Math.min(1, rawLen);
        const isCrouchedState = sim.activeAction === 'crouching' || sim.activeAction === 'crouch_walking';
        const isRunningJoy = joy.magnitude >= 0.78;
        const wantsRun = isRunningKey || isRunningJoy;

        if (clampedMag > 0.02) {
          const nextMoveAct: CharacterActivity =
            sim.charY > 0.01
              ? 'jumping'
              : isCrouchedState
                ? 'crouch_walking'
                : wantsRun
                  ? 'running'
                  : 'walking';
          if (sim.activeAction !== nextMoveAct) {
            stepOutOfSeatedState();
            setActivity(nextMoveAct);
          }
          sim.walkTarget = null;
          sim.activeAction = nextMoveAct;
          const speed =
            (isCrouchedState ? 0.96 : wantsRun ? (curRoom === 'world_map' ? 4.2 : 2.95) : curRoom === 'world_map' ? 2.25 : 1.72) *
            Math.max(0.45, clampedMag) *
            gs.walkSpeedMult;
          sim.charX = THREE.MathUtils.clamp(sim.charX + (moveX / rawLen) * speed * dt, walkBounds.minX, walkBounds.maxX);
          sim.charZ = THREE.MathUtils.clamp(sim.charZ + (moveZ / rawLen) * speed * dt, walkBounds.minZ, walkBounds.maxZ);
          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = targetYaw - sim.charYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          sim.charYaw += diff * Math.min(1, dt * 12);
        } else if (sim.walkTarget) {
          const dx = sim.walkTarget.x - sim.charX;
          const dz = sim.walkTarget.z - sim.charZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.1) {
            const then = sim.walkTarget.then;
            const gateTarget = sim.walkTarget.gateTarget;
            sim.walkTarget = null;
            if (gateTarget) {
              sim.activeAction = 'idle';
              setActivity('idle');
              keyActionsRef.current.enterWorldGate(gateTarget);
            } else if (then) {
              sim.activeAction = then.act;
              if (then.targetUid) sim.activeSitUid = then.targetUid;
              setActivity(then.act);
            } else {
              sim.activeAction = 'idle';
              setActivity('idle');
            }
          } else {
            sim.activeAction = 'walking';
            const speed = (curRoom === 'world_map' ? 2.45 : 1.85) * gs.walkSpeedMult;
            sim.charX += (dx / dist) * Math.min(dist, speed * dt);
            sim.charZ += (dz / dist) * Math.min(dist, speed * dt);
            const targetYaw = Math.atan2(dx, dz);
            let diff = targetYaw - sim.charYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            sim.charYaw += diff * Math.min(1, dt * 11);
          }
        } else if (sim.activeAction === 'crouch_walking') {
          sim.activeAction = 'crouching';
          setActivity('crouching');
        } else if (sim.activeAction === 'walking' || sim.activeAction === 'running') {
          sim.activeAction = 'idle';
          setActivity('idle');
        }

        // Unified proximity detection across ALL items placed in the active room!
        let bestNear: { uid: string; id: DecorItemId; subZone?: 'stove' | 'sink' } | null = null;
        let bestDist = 1.38;
        const heldUid = sim.carriedItem?.room === stateRef.current.activeRoom ? sim.carriedItem.uid : null;

        for (const item of roomItems) {
          if (item.uid === heldUid) continue;
          if (item.id === 'kitchen_set') {
            const stX = getModuleWorldX(item, stateRef.current.kitchenLayout, 'stove');
            const skX = getModuleWorldX(item, stateRef.current.kitchenLayout, 'sink');
            const dStove = Math.hypot(stX - sim.charX, item.z + 0.55 - sim.charZ);
            if (dStove < bestDist) {
              bestDist = dStove;
              bestNear = { uid: item.uid, id: 'kitchen_set', subZone: 'stove' };
            }
            const dSink = Math.hypot(skX - sim.charX, item.z + 0.55 - sim.charZ);
            if (dSink < bestDist) {
              bestDist = dSink;
              bestNear = { uid: item.uid, id: 'kitchen_set', subZone: 'sink' };
            }
            continue;
          }
          if (item.id === 'desk' || item.id === 'wall_clock' || item.id === 'rug') continue;
          const d = Math.hypot(item.x - sim.charX, item.z - sim.charZ);
          if (d < bestDist) {
            bestDist = d;
            bestNear = { uid: item.uid, id: item.id };
          }
        }

        let bestPick: { uid: string; id: DecorItemId } | null = null;
        if (!sim.carriedItem) {
          const foundPick = findClosestItem(roomItems, PICKABLE_DECOR_IDS, sim.charX, sim.charZ, 1.52);
          if (foundPick) {
            bestPick = { uid: foundPick.item.uid, id: foundPick.item.id };
          }
        }

        if (
          bestNear?.uid !== sim.nearbyItem?.uid ||
          bestNear?.subZone !== sim.nearbyItem?.subZone
        ) {
          sim.nearbyItem = bestNear;
          setNearbyItem(bestNear);
        }
        if (bestPick?.uid !== sim.nearbyPickable?.uid) {
          sim.nearbyPickable = bestPick;
          setNearbyPickable(bestPick);
        }

        // Edge-of-room portal trigger indoors when character walks half out left or right doorway
        const nextPortal: 'left' | 'right' | null =
          curRoom !== 'world_map' && stateRef.current.mode === 'play' && gs.edgePortalEnabled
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

        // World Map entrance gates & active biome district tracking
        if (curRoom === 'world_map') {
          let foundGate: WorldGateMeta | null = null;
          if (stateRef.current.mode === 'play') {
            let bestGD = 2.15;
            for (const g of WORLD_GATES) {
              const d = Math.abs(g.x - sim.charX);
              if (d < bestGD && sim.charZ <= 2.25) {
                bestGD = d;
                foundGate = g;
              }
            }
          }
          const nextGateId = foundGate ? foundGate.id : null;
          if (nextGateId !== sim.nearbyGateId) {
            sim.nearbyGateId = nextGateId;
            setNearbyGate(foundGate);
          }
          const activeDist =
            WORLD_DISTRICTS.find((d) => sim.charX >= d.minX && sim.charX <= d.maxX) ?? WORLD_DISTRICTS[0];
          if (activeDist.id !== sim.districtId) {
            sim.districtId = activeDist.id;
            setCurrentDistrictId(activeDist.id);
          }
        } else if (sim.nearbyGateId !== null) {
          sim.nearbyGateId = null;
          setNearbyGate(null);
        }
      }

      // Character animation & furniture seating/use pose mapping (room-agnostic!)
      const act = sim.activeAction;
      const isCarryingNow = Boolean(sim.carriedItem);
      let targetEyeOpen = true;
      const activeSitItem = sim.activeSitUid ? roomItems.find((i) => i.uid === sim.activeSitUid) : undefined;
      const activeBed = (activeSitItem?.id === 'bed' ? activeSitItem : undefined) ?? roomItems.find((i) => i.id === 'bed');
      const activeChair = (activeSitItem?.id === 'chair' ? activeSitItem : undefined) ?? roomItems.find((i) => i.id === 'chair');
      const activeDiningChair =
        (activeSitItem?.id === 'dining_chair' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'dining_chair');
      const activeKitchenSet =
        (activeSitItem?.id === 'kitchen_set' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'kitchen_set');
      const activeSofa = (activeSitItem?.id === 'sofa' ? activeSitItem : undefined) ?? roomItems.find((i) => i.id === 'sofa');
      const activeLounge =
        (activeSitItem?.id === 'lounge_chair' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'lounge_chair');
      const activeBench =
        (activeSitItem?.id === 'mall_bench' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'mall_bench');
      const activeToilet =
        (activeSitItem?.id === 'toilet' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'toilet');
      const activeSink =
        (activeSitItem?.id === 'bathroom_sink' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'bathroom_sink');
      const activeBathtub =
        (activeSitItem?.id === 'bathtub' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'bathtub');
      const activeShower =
        (activeSitItem?.id === 'shower_unit' ? activeSitItem : undefined) ??
        roomItems.find((i) => i.id === 'shower_unit');

      if (act === 'sleeping_bed' && activeBed) {
        const posXZ = localToWorldXZ(activeBed, -0.06, 0.0);
        charAnchor.position.set(posXZ.x, ROOM_BOUNDS.bedMattressTopY + 0.115, posXZ.z);
        charAnchor.rotation.set(0, activeBed.rotY + Math.PI / 2, 0);
        rig.root.position.set(0, 0, 0.83);
        rig.root.rotation.set(-Math.PI / 2, 0, 0);
        updateRigAnimation(rig, 'pose_side_neutral', sim.elapsed, dt, 12);
        rig.chest.rotation.x += Math.sin(sim.elapsed * 1.45) * 0.035;
        rig.leftUpperArm.rotation.z = 0.24;
        rig.rightUpperArm.rotation.z = -0.24;
        rig.leftLowerArm.rotation.x = -0.35;
        rig.rightLowerArm.rotation.x = -0.35;
        targetEyeOpen = false;
      } else if (act === 'sitting_bed' && activeBed) {
        const posXZ = localToWorldXZ(activeBed, 0.08, 0.56);
        charAnchor.position.set(posXZ.x, 0.02, posXZ.z);
        charAnchor.rotation.set(0, activeBed.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'pose_relaxed_sit', sim.elapsed, dt, 11);
      } else if (act === 'sitting_sofa' && activeSofa) {
        const posXZ = localToWorldXZ(activeSofa, 0.0, 0.12);
        charAnchor.position.set(posXZ.x, 0.02, posXZ.z);
        charAnchor.rotation.set(0, activeSofa.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'pose_relaxed_sit', sim.elapsed, dt, 11);
      } else if (act === 'sitting_lounge' && activeLounge) {
        const posXZ = localToWorldXZ(activeLounge, 0.0, 0.08);
        charAnchor.position.set(posXZ.x, -0.02, posXZ.z);
        charAnchor.rotation.set(0, activeLounge.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'pose_relaxed_sit', sim.elapsed, dt, 11);
        rig.chest.rotation.x = -0.24;
        rig.head.rotation.x = 0.08;
      } else if (act === 'sitting_bench' && activeBench) {
        const posXZ = localToWorldXZ(activeBench, 0.0, 0.08);
        charAnchor.position.set(posXZ.x, 0.02, posXZ.z);
        charAnchor.rotation.set(0, activeBench.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'pose_relaxed_sit', sim.elapsed, dt, 11);
      } else if (act === 'using_toilet' && activeToilet) {
        const posXZ = localToWorldXZ(activeToilet, 0.0, 0.08);
        charAnchor.position.set(posXZ.x, 0.0, posXZ.z);
        charAnchor.rotation.set(0, activeToilet.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'sitting', sim.elapsed, dt, 11);
      } else if (act === 'washing_hands' && activeSink) {
        const posXZ = localToWorldXZ(activeSink, 0.0, 0.54);
        charAnchor.position.set(posXZ.x, 0, posXZ.z);
        charAnchor.rotation.set(0, activeSink.rotY + Math.PI, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'idle', sim.elapsed, dt, 11);
        const scrub = Math.sin(sim.elapsed * 7.4);
        rig.rightUpperArm.rotation.set(-0.82, -0.18 + scrub * 0.14, -0.14);
        rig.rightLowerArm.rotation.set(-0.62 + scrub * 0.14, 0, 0);
        rig.leftUpperArm.rotation.set(-0.82, 0.18 - scrub * 0.14, 0.14);
        rig.leftLowerArm.rotation.set(-0.62 - scrub * 0.14, 0, 0);
        rig.head.rotation.x = 0.24;
      } else if (act === 'taking_bath' && activeBathtub) {
        const posXZ = localToWorldXZ(activeBathtub, -0.08, 0.02);
        charAnchor.position.set(posXZ.x, 0.12, posXZ.z);
        charAnchor.rotation.set(0, activeBathtub.rotY + Math.PI / 2, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'pose_relaxed_sit', sim.elapsed, dt, 11);
        rig.chest.rotation.x = -0.22;
        rig.leftUpperArm.rotation.set(-0.35, 0.18, 0.28);
        rig.rightUpperArm.rotation.set(-0.35, -0.18, -0.28);
      } else if (act === 'taking_shower' && activeShower) {
        const posXZ = localToWorldXZ(activeShower, 0.06, 0.04);
        charAnchor.position.set(posXZ.x, 0.06, posXZ.z);
        charAnchor.rotation.set(0, activeShower.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'idle', sim.elapsed, dt, 11);
        const wash = Math.sin(sim.elapsed * 5.2);
        rig.rightUpperArm.rotation.set(-1.35 + wash * 0.15, -0.25, -0.35);
        rig.rightLowerArm.rotation.set(-1.05 + wash * 0.2, 0, 0);
        rig.leftUpperArm.rotation.set(-0.55 - wash * 0.12, 0.16, 0.24);
        rig.leftLowerArm.rotation.set(-0.55, 0, 0);
        rig.head.rotation.x = -0.12;
      } else if ((act === 'sitting_chair' || act === 'using_pc') && activeChair) {
        const posXZ = localToWorldXZ(activeChair, 0, 0.05);
        charAnchor.position.set(posXZ.x, 0, posXZ.z);
        charAnchor.rotation.set(0, activeChair.rotY, 0);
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
      } else if (act === 'eating_table' && activeDiningChair) {
        const posXZ = localToWorldXZ(activeDiningChair, 0, 0.04);
        charAnchor.position.set(posXZ.x, 0, posXZ.z);
        charAnchor.rotation.set(0, activeDiningChair.rotY, 0);
        rig.root.position.set(0, 0, 0);
        rig.root.rotation.set(0, 0, 0);
        updateRigAnimation(rig, 'sitting', sim.elapsed, dt, 11);
        const bite = Math.sin(sim.elapsed * 3.1) * 0.5 + 0.5;
        rig.rightUpperArm.rotation.set(-0.75 - bite * 0.45, -0.12, -0.14);
        rig.rightLowerArm.rotation.set(-0.85 - bite * 0.48, 0, 0);
        rig.leftUpperArm.rotation.set(-0.48, 0.14, 0.16);
        rig.leftLowerArm.rotation.set(-0.65, 0, 0);
        rig.head.rotation.x = 0.18 + bite * 0.08;
      } else if ((act === 'cooking' || act === 'washing_dishes') && activeKitchenSet) {
        const targetX = getModuleWorldX(
          activeKitchenSet,
          stateRef.current.kitchenLayout,
          act === 'cooking' ? 'stove' : 'sink',
        );
        sim.charX = THREE.MathUtils.damp(sim.charX, targetX, 8, dt);
        charAnchor.position.set(sim.charX, 0, activeKitchenSet.z + 0.68);
        charAnchor.rotation.set(0, Math.PI, 0);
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
              : act === 'crouching'
                ? 'crouching'
                : act === 'crouch_walking'
                  ? 'crouch_walking'
                  : act === 'sitting_floor'
                    ? 'sitting_floor'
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
        updateRigAnimation(rig, rigAnim, sim.elapsed * 1.15, dt, 11, undefined, 0, null, isCarryingNow);
      }

      // Sync carried object in front of doll's hands
      const ci = sim.carriedItem;
      if (ci) {
        const carriedScene = getSceneAssets(ci.room);
        const carriedGrp = carriedScene.itemManager.getGroup(ci.uid);
        if (carriedGrp) {
          const isTallPlant = ci.id === 'plant' || ci.id === 'kitchen_plant' || ci.id === 'balcony_planter';
          const forwardDist = isTallPlant ? 0.34 : 0.30;
          const itemOffsetY = isTallPlant ? -0.14 : ci.id === 'lamp' ? -0.05 : 0.0;
          const baseCarryY =
            act === 'crouching' || act === 'crouch_walking'
              ? 0.56
              : act === 'sitting_floor'
                ? 0.44
                : 0.88;
          carriedGrp.position.set(
            charAnchor.position.x + Math.sin(charAnchor.rotation.y) * forwardDist,
            Math.max(0.04, charAnchor.position.y + baseCarryY + itemOffsetY),
            charAnchor.position.z + Math.cos(charAnchor.rotation.y) * forwardDist,
          );
          carriedGrp.rotation.set(0, charAnchor.rotation.y, 0);
        }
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

      // Sleep Z particles over whichever bed the character is sleeping on in EITHER room
      if (act === 'sleeping_bed' && activeBed) {
        const headXZ = localToWorldXZ(activeBed, -0.68, 0.0);
        sleepZs.forEach((spr, idx) => {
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
        });
      } else {
        sleepZs.forEach((spr) => {
          spr.visible = false;
        });
      }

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

      clampCameraView(curRoom, stateRef.current.mode);
      const cv = camViewRef.current;
      const isWorld = curRoom === 'world_map';
      const fovFactor =
        Math.tan(THREE.MathUtils.degToRad(35 / 2)) / Math.tan(THREE.MathUtils.degToRad(gs.cameraFov / 2));

      const baseCamX = isWorld
        ? THREE.MathUtils.clamp(charAnchor.position.x, -38.5, 38.5)
        : stateRef.current.mode === 'decorate'
          ? 0
          : THREE.MathUtils.clamp(charAnchor.position.x * 0.42, -1.35, 1.35);
      const baseCamZ = isWorld
        ? stateRef.current.mode === 'decorate'
          ? 7.6
          : 6.9
        : (stateRef.current.mode === 'decorate' ? 4.95 : 4.45) * Math.min(1.12, fovFactor);
      const baseCamY = isWorld
        ? stateRef.current.mode === 'decorate'
          ? 2.65
          : 2.32
        : stateRef.current.mode === 'decorate'
          ? 2.02
          : 1.76;

      const targetCamX = baseCamX + cv.panX;
      const targetCamY = baseCamY + cv.panY;
      const targetCamZ = isWorld
        ? THREE.MathUtils.clamp(baseCamZ / cv.zoom, 2.6, 8.6)
        : THREE.MathUtils.clamp(baseCamZ / cv.zoom, 1.85, baseCamZ * 1.03);

      if (curRoom !== prevTickRoom) {
        prevTickRoom = curRoom;
        camera.position.set(targetCamX, targetCamY, targetCamZ);
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 7.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 7.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 7.5, dt);
      }

      if (isWorld) {
        camera.lookAt(camera.position.x, 1.38 + (camera.position.y - baseCamY), -0.35);
        sunLight.position.set(camera.position.x + 3.4, 6.2, 5.2);
        sunLight.target.position.set(camera.position.x, 0, 0.2);
        sunLight.target.updateMatrixWorld();
      } else {
        camera.lookAt(
          (camera.position.x - cv.panX) * 0.72 + cv.panX,
          1.12 + (camera.position.y - baseCamY),
          -0.35,
        );
        sunLight.position.set(2.8, 4.6, 4.2);
        sunLight.target.position.set(0, 0, 0);
        sunLight.target.updateMatrixWorld();
      }

      const activeLightOn =
        curRoom === 'kitchen'
          ? stateRef.current.kitchenLightOn
          : curRoom === 'livingroom'
            ? stateRef.current.livingLightOn
            : curRoom === 'bathroom'
              ? stateRef.current.bathroomLightOn
              : curRoom === 'balcony'
                ? stateRef.current.balconyLightOn
                : curRoom === 'mall'
                  ? stateRef.current.mallLightOn
                  : curRoom === 'market'
                    ? stateRef.current.marketLightOn
                    : stateRef.current.lampOn;
      activeScene.setWindowDayNight(h, camera.position.x);
      activeScene.itemManager.updateClocksAll(h);
      activeScene.itemManager.updateScreensAll(nightFactor, act === 'using_pc', sim.elapsed);
      activeScene.itemManager.updateEffectsAll(dt, sim.elapsed, {
        isCooking: act === 'cooking',
        isWashing: act === 'washing_dishes',
        lightOn: activeLightOn,
        tvOn: stateRef.current.tvOn,
        washingActive: stateRef.current.washingActive,
        isWashingHands: act === 'washing_hands',
        isTakingBath: act === 'taking_bath',
        isTakingShower: act === 'taking_shower',
      });

      // Soft airy lighting & gentle low-contrast shadow balance
      sunLight.intensity = THREE.MathUtils.lerp(isWorld ? 1.08 : 0.96, 0.42, nightFactor);
      sunLight.color.set(duskPeak > 0.35 ? '#ffd4b0' : nightFactor > 0.65 ? '#9ab0e0' : '#fff4e4');
      hemiLight.intensity = THREE.MathUtils.lerp(isWorld ? 1.18 : 1.04, activeLightOn ? 0.58 : 0.46, nightFactor);
      hemiLight.color.set(nightFactor > 0.6 ? '#7d92c4' : duskPeak > 0.35 ? '#fae0c8' : '#edf4fb');
      fillLight.intensity = THREE.MathUtils.lerp(0.68, 0.34, nightFactor);
      scene.environmentIntensity = THREE.MathUtils.lerp(0.72, 0.38, nightFactor);

      const bgCol = isWorld
        ? new THREE.Color('#c8dceb')
            .lerp(new THREE.Color('#e6baa0'), duskPeak * 0.65)
            .lerp(new THREE.Color('#24304c'), nightFactor)
        : new THREE.Color('#343b4d').lerp(new THREE.Color('#1d2334'), nightFactor);
      scene.background = bgCol;
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(bgCol);
        scene.fog.near = isWorld ? 28 : 12;
        scene.fog.far = isWorld ? 82 : 26;
      }

      // Selection highlight ring in Arrange mode for whichever item UID is selected
      const selUid = stateRef.current.mode === 'decorate' ? stateRef.current.selectedUid : null;
      const selectedItemObj = selUid && selUid !== 'window' ? roomItems.find((i) => i.uid === selUid) : undefined;
      bedroom.selectionRing.visible = false;
      kitchen.selectionRing.visible = false;
      livingroom.selectionRing.visible = false;
      bathroom.selectionRing.visible = false;
      balcony.selectionRing.visible = false;
      mall.selectionRing.visible = false;
      market.selectionRing.visible = false;
      worldMap.selectionRing.visible = false;
      if (selectedItemObj) {
        const meta = DECOR_LIBRARY[selectedItemObj.id];
        if (meta.surface !== 'wall') {
          activeScene.selectionRing.visible = true;
          activeScene.selectionRing.position.set(selectedItemObj.x, selectedItemObj.y + 0.016, selectedItemObj.z);
          const sc = Math.max(meta.halfW * 0.9, meta.halfD) * 1.4;
          activeScene.selectionRing.scale.set(sc, sc, 1);
        }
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
      clearTimeout(uiZoomTimer);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('wheel', handleWheel);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      sleepZs.forEach((s) => {
        s.material.map?.dispose();
        s.material.dispose();
      });
      bedroom.dispose();
      kitchen.dispose();
      livingroom.dispose();
      bathroom.dispose();
      balcony.dispose();
      mall.dispose();
      market.dispose();
      worldMap.dispose();
      decorCtx.dispose();
      mats.dispose();
      disposeGroupGeometries(rig.root);
      envTarget.dispose();
      renderer.dispose();
    };
  }, [characterConfig]);

  const activeItemsList =
    activeRoom === 'world_map'
      ? worldMapItems
      : activeRoom === 'mall'
        ? mallItems
        : activeRoom === 'market'
          ? marketItems
          : activeRoom === 'kitchen'
            ? kitchenItems
            : activeRoom === 'livingroom'
              ? livingItems
              : activeRoom === 'bathroom'
                ? bathroomItems
                : activeRoom === 'balcony'
                  ? balconyItems
                  : bedroomItems;
  const selectedItemObj =
    selectedUid && selectedUid !== 'window' ? activeItemsList.find((i) => i.uid === selectedUid) : undefined;
  const selectedRotatable = selectedItemObj ? DECOR_LIBRARY[selectedItemObj.id].rotatable : false;
  const roomHasPlate = activeItemsList.some((i) => i.id === 'plate');
  const roomHasKitchenSet = activeItemsList.some((i) => i.id === 'kitchen_set');
  const roomHasBed = activeItemsList.some((i) => i.id === 'bed');
  const roomHasChair = activeItemsList.some((i) => i.id === 'chair');
  const roomHasPc = activeItemsList.some((i) => i.id === 'pc');
  const roomHasDiningChair = activeItemsList.some((i) => i.id === 'dining_chair');
  const roomHasSofa = activeItemsList.some((i) => i.id === 'sofa');
  const roomHasTv = activeItemsList.some((i) => i.id === 'tv');
  const roomHasLounge = activeItemsList.some((i) => i.id === 'lounge_chair');
  const roomHasBench = activeItemsList.some((i) => i.id === 'mall_bench');
  const roomHasShower = activeItemsList.some((i) => i.id === 'shower_unit');
  const roomHasBathtub = activeItemsList.some((i) => i.id === 'bathtub');
  const roomHasBathSink = activeItemsList.some((i) => i.id === 'bathroom_sink');
  const roomHasToilet = activeItemsList.some((i) => i.id === 'toilet');
  const roomHasWasher = activeItemsList.some((i) => i.id === 'washing_machine');
  const roomHasPainting = activeItemsList.some((i) => i.id === 'painting');

  const isNight = timeHours >= 19 || timeHours < 5.5;
  const activeDistrict =
    WORLD_DISTRICTS.find((d) => d.id === currentDistrictId) ?? WORLD_DISTRICTS[0];
  const activeLightState =
    activeRoom === 'kitchen'
      ? kitchenLightOn
      : activeRoom === 'livingroom'
        ? livingLightOn
        : activeRoom === 'bathroom'
          ? bathroomLightOn
          : activeRoom === 'balcony'
            ? balconyLightOn
            : activeRoom === 'mall'
              ? mallLightOn
              : activeRoom === 'market'
                ? marketLightOn
                : lampOn;
  const activeWindowX =
    activeRoom === 'kitchen'
      ? kitchenWindowX
      : activeRoom === 'livingroom'
        ? livingWindowX
        : activeRoom === 'bathroom'
          ? bathroomWindowX
          : bedroomWindowX;
  const activeWinMin =
    activeRoom === 'kitchen'
      ? ROOM_BOUNDS.kitchenWindowMinX
      : activeRoom === 'livingroom'
        ? ROOM_BOUNDS.livingWindowMinX
        : activeRoom === 'bathroom'
          ? ROOM_BOUNDS.bathroomWindowMinX
          : ROOM_BOUNDS.bedroomWindowMinX;
  const activeWinMax =
    activeRoom === 'kitchen'
      ? ROOM_BOUNDS.kitchenWindowMaxX
      : activeRoom === 'livingroom'
        ? ROOM_BOUNDS.livingWindowMaxX
        : activeRoom === 'bathroom'
          ? ROOM_BOUNDS.bathroomWindowMaxX
          : ROOM_BOUNDS.bedroomWindowMaxX;

  const filteredCatalog = DECOR_ORDER.filter(
    (id) => libraryFilter === 'all' || DECOR_LIBRARY[id].category === libraryFilter,
  );

  const getContextPromptText = () => {
    if (activity === 'sitting_bed') return t('Sleep on Bed', 'Tidur di Kasur');
    if (activity === 'sleeping_bed') return t('Wake Up', 'Bangun dari Kasur');
    if (activity === 'sitting_chair') return t('Use Laptop', 'Pakai Laptop');
    if (
      activity === 'using_pc' ||
      activity === 'eating_table' ||
      activity === 'sitting_sofa' ||
      activity === 'sitting_lounge' ||
      activity === 'sitting_bench' ||
      activity === 'using_toilet'
    ) {
      return t('Stand Up', 'Berdiri');
    }
    if (activity === 'cooking') return t('Stop Cooking', 'Selesai Masak');
    if (activity === 'washing_dishes') return t('Stop Washing', 'Selesai Cuci');
    if (activity === 'washing_hands') return t('Stop Washing Hands', 'Selesai Cuci Tangan');
    if (activity === 'taking_bath') return t('Step Out of Tub', 'Keluar dari Bak');
    if (activity === 'taking_shower') return t('Turn Off Shower', 'Selesai Mandi');

    if (activeRoom === 'world_map' && nearbyGate) {
      return `${t('Enter', 'Masuk')}: ${lang === 'id' ? nearbyGate.labelId : nearbyGate.labelEn}`;
    }

    if (nearbyItem?.id === 'kitchen_set') {
      return nearbyItem.subZone === 'sink' ? t('Wash Dishes', 'Cuci Piring') : t('Cook at Stove', 'Masak di Kompor');
    }
    if (nearbyItem?.id === 'plate') {
      return plateContent === 'empty'
        ? t('Fill Plate with Meal', 'Isi Piring: Makanan')
        : plateContent === 'food'
          ? t('Fill Plate with Fruits', 'Isi Piring: Buah')
          : t('Empty Plate', 'Kosongkan Piring');
    }
    if (nearbyItem?.id === 'fridge') return t('Open Fridge', 'Buka Kulkas');
    if (nearbyItem?.id === 'water_dispenser') return t('Get Drinking Water', 'Ambil Air Minum');
    if (nearbyItem?.id === 'glass' || nearbyItem?.id === 'pitcher') return t('Pour Water', 'Tuang Air');
    if (nearbyItem?.id === 'dining_chair' || nearbyItem?.id === 'dining_table') return t('Sit & Eat', 'Duduk & Makan');
    if (nearbyItem?.id === 'sofa' || nearbyItem?.id === 'coffee_table') return t('Sit on Sofa', 'Duduk di Sofa');
    if (nearbyItem?.id === 'tv' || nearbyItem?.id === 'tv_cabinet') return tvOn ? t('Turn Off TV', 'Matikan TV') : t('Turn On TV', 'Nyalakan TV');
    if (nearbyItem?.id === 'lounge_chair' || nearbyItem?.id === 'patio_table') return t('Relax on Lounge Chair', 'Santai di Kursi Balkon');
    if (nearbyItem?.id === 'mall_bench') return t('Sit on Plaza Bench', 'Duduk di Bangku');
    if (nearbyItem?.id === 'shop_display') return t('Browse Shop Display', 'Lihat Etalase Toko');
    if (nearbyItem?.id === 'market_stall') return t('Browse Market Stall', 'Lihat Lapak Pasar');
    if (nearbyItem?.id === 'toilet') return t('Sit on Toilet', 'Pakai Toilet');
    if (nearbyItem?.id === 'bathroom_sink') return t('Wash Hands', 'Cuci Tangan');
    if (nearbyItem?.id === 'bathtub') return t('Soak in Bathtub', 'Berendam');
    if (nearbyItem?.id === 'shower_unit') return t('Take a Shower', 'Mandi Shower');
    if (nearbyItem?.id === 'washing_machine') return washingActive ? t('Stop Washer', 'Matikan Mesin Cuci') : t('Start Washer', 'Nyalakan Mesin Cuci');
    if (nearbyItem?.id === 'bath_rack') return t('Grab Soap & Towel', 'Ambil Sabun & Handuk');
    if (nearbyItem?.id === 'bed') return t('Sit on Bed Edge', 'Duduk di Tepi Kasur');
    if (nearbyItem?.id === 'chair') return t('Sit on Chair', 'Duduk di Kursi');
    if (nearbyItem?.id === 'pc') return t('Use Laptop', 'Pakai Laptop');
    if (nearbyItem?.id === 'lamp') return lampOn ? t('Turn Off Lamp', 'Matikan Lampu') : t('Turn On Lamp', 'Nyalakan Lampu');
    if (nearbyItem?.id === 'painting') return t('Swap Painting', 'Ganti Lukisan');
    if (nearbyItem?.id === 'alarm_clock') return t('Toggle Day / Night', 'Ganti Siang / Malam');
    if (
      nearbyItem?.id === 'plant' ||
      nearbyItem?.id === 'kitchen_plant' ||
      nearbyItem?.id === 'flower_pot_table' ||
      nearbyItem?.id === 'balcony_planter'
    ) {
      return t('Tend Plant', 'Rawat Tanaman');
    }
    if (nearbyItem?.id === 'wardrobe') return t('Check Wardrobe', 'Lihat Lemari');
    return t('Interact', 'Interaksi');
  };

  return (
    <div
      ref={gameRootRef}
      tabIndex={0}
      className={
        pseudoFullscreen
          ? 'fixed inset-0 z-50 w-screen h-screen overflow-hidden bg-[#161923] select-none outline-none'
          : 'relative flex-1 w-full h-full overflow-hidden bg-[#161923] select-none outline-none'
      }
    >
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Top-Left Minimal Status HUD + Fullscreen Pause Menu Trigger */}
      <div className={`absolute ${isFullscreen ? 'top-2.5' : 'top-11'} left-2.5 z-10 flex items-center gap-1.5`}>
        {isFullscreen && (
          <button
            type="button"
            onClick={() => onSetMenuOpen(true)}
            className="px-2 py-1 rounded-lg bg-[#141722]/40 hover:bg-[#141722]/60 border border-white/16 text-white text-[10px] font-semibold flex items-center gap-1 shadow-sm transition-colors"
          >
            <Pause className="w-3 h-3" />
            <span>{t('Menu (Pause)', 'Menu')}</span>
          </button>
        )}

        {settings.showStatusHud && (
          <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-[#141722]/32 border border-white/14 text-white shadow-sm">
            <div className="flex items-center gap-1.5 pr-2 border-r border-white/14">
              {isNight ? <Moon className="w-3 h-3 text-[#b7c7ff]" /> : <Sun className="w-3 h-3 text-[#ffd27a]" />}
              <div className="leading-none">
                <div className="text-[11px] font-bold font-mono-tabular leading-none">{formatClock(timeHours)}</div>
                <div className="text-[8.5px] text-white/75 mt-0.5 leading-none">{getTimeLabel(timeHours, lang === 'id')}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[9px]">
              <div className="w-14">
                <div className="flex justify-between text-white/80 mb-0.5 leading-none">
                  <span>{t('Energy', 'Energi')}</span>
                  <span className="font-mono-tabular">{Math.round(energy)}%</span>
                </div>
                <div className="h-1 w-full rounded-full bg-white/18 overflow-hidden">
                  <div className="h-full rounded-full bg-[#6ec89c]" style={{ width: `${Math.round(energy)}%` }} />
                </div>
              </div>
              <div className="w-14">
                <div className="flex justify-between text-white/80 mb-0.5 leading-none">
                  <span>{t('Mood', 'Suasana')}</span>
                  <span className="font-mono-tabular">{Math.round(mood)}%</span>
                </div>
                <div className="h-1 w-full rounded-full bg-white/18 overflow-hidden">
                  <div className="h-full rounded-full bg-[#f4be6c]" style={{ width: `${Math.round(mood)}%` }} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Top-Center World District Locator or Indoor Exit-to-Street Button */}
      <div
        className={`absolute ${
          isFullscreen ? 'top-11 md:top-2.5' : 'top-[76px] md:top-11'
        } left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5`}
      >
        {activeRoom === 'world_map' ? (
          <div className="px-2.5 py-0.5 md:py-1 rounded-lg bg-[#141722]/36 border border-white/14 text-white text-[10px] font-medium flex items-center gap-1.5 shadow-sm whitespace-nowrap">
            <Compass className="w-3 h-3 text-[#f4be6c]" />
            <span>{lang === 'id' ? activeDistrict.labelId : activeDistrict.labelEn}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => switchRoom('world_map')}
            className="px-2.5 py-0.5 md:py-1 rounded-lg bg-[#141722]/42 hover:bg-[#141722]/65 border border-[#f4be6c]/45 text-white text-[10px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap"
            title={t('Exit back out onto the long street map', 'Keluar kembali ke peta jalan panjang')}
          >
            <LogOut className="w-3 h-3 text-[#f4be6c]" />
            <span>{t('Exit to Street', 'Keluar ke Peta Jalan')}</span>
          </button>
        )}
      </div>

      {/* Top-Right Compact Controls (Time, Zoom/Pan, Arrange, Fullscreen) */}
      <div className={`absolute ${isFullscreen ? 'top-2.5' : 'top-11'} right-2.5 z-10 flex items-center gap-1`}>
        <div className="hidden xl:flex items-center p-0.5 rounded-lg bg-[#141722]/32 border border-white/14 shadow-sm">
          <button type="button" onClick={() => applyTimePreset('morning')} className={`p-1 rounded-md ${timeHours >= 5 && timeHours < 10 ? 'bg-white/22 text-white' : 'text-white/75 hover:text-white'}`} title={t('Morning', 'Pagi')}>
            <Sunrise className="w-3 h-3" />
          </button>
          <button type="button" onClick={() => applyTimePreset('day')} className={`p-1 rounded-md ${timeHours >= 10 && timeHours < 15.5 ? 'bg-white/22 text-white' : 'text-white/75 hover:text-white'}`} title={t('Day', 'Siang')}>
            <Sun className="w-3 h-3" />
          </button>
          <button type="button" onClick={() => applyTimePreset('sunset')} className={`p-1 rounded-md ${timeHours >= 15.5 && timeHours < 19 ? 'bg-white/22 text-white' : 'text-white/75 hover:text-white'}`} title={t('Sunset', 'Sore')}>
            <Sunset className="w-3 h-3" />
          </button>
          <button type="button" onClick={() => applyTimePreset('night')} className={`p-1 rounded-md ${isNight ? 'bg-white/22 text-white' : 'text-white/75 hover:text-white'}`} title={t('Night', 'Malam')}>
            <Moon className="w-3 h-3" />
          </button>
          <div className="w-px h-3 bg-white/14 mx-0.5" />
          <button type="button" onClick={() => setAutoCycleTime((v) => !v)} className="p-1 rounded-md text-white/80 hover:bg-white/14">
            {autoCycleTime ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
          <button type="button" onClick={() => setSoundEnabled((v) => !v)} className="p-1 rounded-md text-white/80 hover:bg-white/14">
            {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
          </button>
        </div>

        {/* Camera Zoom In/Out, Pan Mode & Reset */}
        <div className="flex items-center p-0.5 rounded-lg bg-[#141722]/32 border border-white/14 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setPanMode((p) => !p);
              playSoftClick(soundEnabled);
            }}
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 transition-colors ${
              panMode ? 'bg-[#f4be6c]/85 text-[#1c1d26]' : 'text-white/85 hover:bg-white/14'
            }`}
            title={t('Pan View Mode (or drag canvas / right-drag)', 'Mode Geser Layar (atau seret layar)')}
          >
            <Hand className="w-3 h-3" />
            <span className="hidden sm:inline">{t('Pan', 'Geser')}</span>
          </button>
          <div className="w-px h-3 bg-white/14 mx-0.5" />
          <button
            type="button"
            onClick={() => zoomCameraBy(1 / 1.18)}
            className="p-1 rounded-md text-white/80 hover:bg-white/14 hover:text-white"
            title={t('Zoom Out (-)', 'Perkecil / Zoom Out (-)')}
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={resetCameraView}
            className="px-1 py-0.5 rounded text-[9.5px] font-mono-tabular text-white/90 hover:bg-white/14"
            title={t('Reset Zoom & Pan (0)', 'Reset Zoom & Geser (0)')}
          >
            {zoomPct}%
          </button>
          <button
            type="button"
            onClick={() => zoomCameraBy(1.18)}
            className="p-1 rounded-md text-white/80 hover:bg-white/14 hover:text-white"
            title={t('Zoom In (+)', 'Perbesar / Zoom In (+)')}
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          {isCamAdjusted && (
            <button
              type="button"
              onClick={resetCameraView}
              className="p-1 rounded-md text-[#f4be6c] hover:bg-white/14"
              title={t('Center Camera (0)', 'Kembalikan Kamera (0)')}
            >
              <LocateFixed className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (mode === 'play') {
              putDownCarriedItem(true);
              setMode('decorate');
            } else {
              setMode('play');
              setShowLibraryPicker(false);
            }
            setContextTargetId(null);
            playSoftClick(soundEnabled);
            focusGameViewport();
          }}
          className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 border shadow-sm transition-colors whitespace-nowrap shrink-0 ${
            mode === 'decorate'
              ? 'bg-[#f59e0b]/85 text-[#1c1d26] border-[#f59e0b]/80'
              : 'bg-[#141722]/32 text-white border-white/14 hover:bg-[#141722]/52'
          }`}
        >
          <Move className="w-3 h-3" />
          {mode === 'decorate' ? t('Done', 'Selesai') : t('Arrange', 'Atur Ruang')}
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          className={`p-1.5 rounded-lg border shadow-sm transition-colors shrink-0 ${
            isFullscreen
              ? 'bg-[#f4be6c]/85 text-[#1c1d26] border-[#f4be6c]/80'
              : 'bg-[#141722]/32 text-white border-white/14 hover:bg-[#141722]/52'
          }`}
          title={isFullscreen ? t('Exit Fullscreen', 'Keluar Layar Penuh') : t('Fullscreen Mode', 'Mode Layar Penuh')}
          aria-label={isFullscreen ? t('Exit Fullscreen', 'Keluar Layar Penuh') : t('Fullscreen Mode', 'Mode Layar Penuh')}
        >
          {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
        </button>
      </div>

      {/* Edge-of-Room Portal Dropdown when character walks half out left/right edge */}
      {mode === 'play' && edgePortalSide && (
        <div
          className={`absolute top-1/2 -translate-y-1/2 z-20 w-44 rounded-lg bg-[#141722]/52 border border-[#f4be6c]/55 shadow-md p-2 text-white ${
            edgePortalSide === 'left' ? 'left-2.5' : 'right-2.5'
          }`}
        >
          <div className="flex items-center gap-1 text-[10px] font-semibold text-[#f4be6c] mb-1.5">
            <DoorOpen className="w-3.5 h-3.5" />
            {t('Move to Another Arena', 'Pindah Arena')}
          </div>
          <select
            value={edgeTargetRoom}
            onChange={(e) => setEdgeTargetRoom(e.target.value as RoomId)}
            aria-label={t('Select next room', 'Pilih kamar tujuan')}
            className="w-full px-2 py-1 rounded-md bg-[#141722]/60 border border-white/15 text-white text-[10.5px] font-medium mb-1.5 focus:outline-none focus:border-[#f4be6c]"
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
            className="w-full py-1 rounded-md bg-[#f4be6c]/85 text-[#1c1d26] text-[10.5px] font-bold hover:bg-[#f7cd8b] transition-colors"
          >
            {t('Enter Arena', 'Masuk Arena')}
          </button>
        </div>
      )}

      {/* Transient Toast */}
      {statusNote && (
        <div className={`pointer-events-none absolute ${isFullscreen ? 'top-12' : 'top-20'} left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-md bg-[#141722]/48 border border-white/14 text-white text-[10px] font-medium shadow-sm`}>
          {statusNote}
        </div>
      )}

      {/* Unified 1-Library Decoration Catalog Picker in Arrange mode */}
      {mode === 'decorate' && showLibraryPicker && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,520px)] rounded-xl bg-[#141722]/58 border border-white/18 shadow-lg p-2.5 text-white">
          <div className="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-white/12">
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#f4be6c]">
              <Library className="w-3.5 h-3.5" />
              <span>{t('Shared Decoration Library (All Rooms)', 'Katalog Dekorasi Gabungan (Bebas Semua Ruang)')}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowLibraryPicker(false)}
              className="p-0.5 rounded text-white/70 hover:text-white hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 mb-2 flex-wrap">
            {(
              [
                { id: 'all', labelId: `Semua (${DECOR_ORDER.length})`, labelEn: `All (${DECOR_ORDER.length})` },
                { id: 'bedroom', labelId: 'Kamar Tidur', labelEn: 'Bedroom' },
                { id: 'livingroom', labelId: 'Ruang Tamu', labelEn: 'Living' },
                { id: 'kitchen', labelId: 'Dapur', labelEn: 'Kitchen' },
                { id: 'bathroom', labelId: 'Kamar Mandi', labelEn: 'Bath' },
                { id: 'balcony', labelId: 'Balkon', labelEn: 'Balcony' },
                { id: 'commercial', labelId: 'Mall & Pasar', labelEn: 'Mall & Market' },
                { id: 'decor', labelId: 'Dekor', labelEn: 'Decor' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLibraryFilter(tab.id)}
                className={`px-2 py-0.5 rounded-md text-[9.5px] font-semibold transition-colors ${
                  libraryFilter === tab.id
                    ? 'bg-[#f4be6c]/85 text-[#1c1d26]'
                    : 'bg-white/10 text-white/80 hover:bg-white/18'
                }`}
              >
                {lang === 'id' ? tab.labelId : tab.labelEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
            {filteredCatalog.map((id) => {
              const meta = DECOR_LIBRARY[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => addItemToRoom(id)}
                  className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg bg-white/10 hover:bg-[#6ec89c]/28 border border-white/10 hover:border-[#6ec89c]/55 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-white truncate">
                      {lang === 'id' ? meta.labelId : meta.labelEn}
                    </div>
                    <div className="text-[8px] text-white/60 uppercase tracking-wide">
                      {meta.surface === 'wall'
                        ? t('Wall', 'Dinding')
                        : meta.surface === 'tabletop'
                          ? t('Tabletop', 'Atas Meja')
                          : t('Floor', 'Lantai')}
                    </div>
                  </div>
                  <Plus className="w-3 h-3 text-[#6ec89c] shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Window Slider Helper when in Decorate mode & Window is selected */}
      {mode === 'decorate' &&
        !showLibraryPicker &&
        selectedUid === 'window' &&
        activeRoom !== 'balcony' &&
        activeRoom !== 'world_map' &&
        activeRoom !== 'mall' &&
        activeRoom !== 'market' && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141722]/38 border border-white/14 shadow-sm text-white text-[10px]">
          <span className="font-semibold text-[#f4be6c]">{t('Window', 'Jendela')}</span>
          <button
            type="button"
            onClick={() => nudgeCurrentWindow(-0.22)}
            className="p-0.5 rounded bg-white/14 hover:bg-white/24"
          >
            <ChevronLeft className="w-3 h-3" />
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
              else if (activeRoom === 'livingroom') setLivingWindowX(val);
              else if (activeRoom === 'bathroom') setBathroomWindowX(val);
              else setBedroomWindowX(val);
            }}
            className="w-28 accent-[#f4be6c]"
          />
          <button
            type="button"
            onClick={() => nudgeCurrentWindow(0.22)}
            className="p-0.5 rounded bg-white/14 hover:bg-white/24"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Prominent Gate Entrance Button on World Map */}
      {mode === 'play' && !menuOpen && activeRoom === 'world_map' && nearbyGate && (
        <div className="absolute bottom-[132px] lg:bottom-16 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={() => enterWorldGate(nearbyGate)}
            className="px-3.5 py-1.5 rounded-xl bg-[#f4be6c]/92 hover:bg-[#f7cd8b] text-[#1c1d26] border border-white/30 shadow-md flex items-center gap-2 text-[11px] font-bold transition-colors"
          >
            <DoorOpen className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t('Masuk', 'Masuk')}: {lang === 'id' ? nearbyGate.labelId : nearbyGate.labelEn}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#1c1d26]/18 font-mono text-[9.5px] leading-none">E</span>
          </button>
        </div>
      )}

      {/* Contextual Proximity [E] & Carried Item Badge */}
      {mode === 'play' &&
        !menuOpen &&
        (carriedItem ||
          (nearbyItem && !(activeRoom === 'world_map' && nearbyGate)) ||
          activity === 'sitting_bed' ||
          activity === 'sleeping_bed' ||
          activity === 'sitting_chair' ||
          activity === 'using_pc' ||
          activity === 'cooking' ||
          activity === 'washing_dishes' ||
          activity === 'eating_table' ||
          activity === 'sitting_sofa' ||
          activity === 'sitting_lounge' ||
          activity === 'sitting_bench' ||
          activity === 'using_toilet' ||
          activity === 'washing_hands' ||
          activity === 'taking_bath' ||
          activity === 'taking_shower') && (
        <div className="absolute bottom-[126px] lg:bottom-14 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
          {carriedItem && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#272236]/48 border border-[#f4be6c]/50 shadow-sm text-white text-[10px]">
              <PackageOpen className="w-3 h-3 text-[#f4be6c]" />
              <span className="font-semibold text-[#ffe191]">{getDecorLabel(carriedItem.id)}</span>
            </div>
          )}
          {(nearbyItem ||
            activity === 'sitting_bed' ||
            activity === 'sleeping_bed' ||
            activity === 'sitting_chair' ||
            activity === 'using_pc' ||
            activity === 'cooking' ||
            activity === 'washing_dishes' ||
            activity === 'eating_table' ||
            activity === 'sitting_sofa' ||
            activity === 'sitting_lounge' ||
            activity === 'sitting_bench' ||
            activity === 'using_toilet' ||
            activity === 'washing_hands' ||
            activity === 'taking_bath' ||
            activity === 'taking_shower') && (
            <button
              type="button"
              onClick={handleContextInteract}
              className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#141722]/38 border border-white/14 shadow-sm text-white text-[10px] hover:bg-[#141722]/58"
            >
              <span className="px-1 py-0.5 rounded bg-[#f4be6c]/85 text-[#1c1d26] font-mono font-bold text-[9px] leading-none">E</span>
              <span className="font-medium">{getContextPromptText()}</span>
            </button>
          )}
        </div>
      )}

      {/* Virtual Joystick (Bottom-Left) + Standard Action Pad (Bottom-Right) in Play Mode */}
      {mode === 'play' && !menuOpen && (
        <>
          <div className="absolute bottom-2.5 left-2.5 z-10">
            <VirtualJoystick
              onChange={(vec) => {
                joystickRef.current = vec;
              }}
              label={t('Move', 'Gerak')}
              runLabel={t('Run', 'Lari')}
            />
          </div>

          <div className="absolute bottom-2.5 right-2.5 z-10 w-[166px] sm:w-[184px] rounded-xl bg-[#141722]/34 border border-white/14 shadow-sm p-1.5 text-white flex flex-col gap-1">
            {/* Primary Posture & Carry Row: Duduk/Berdiri, Jongkok, Pick Up, Put */}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={handleSitOrStand}
                className={`px-1.5 py-1 rounded-lg text-[9.5px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                  activity === 'sitting_chair' ||
                  activity === 'sitting_bed' ||
                  activity === 'sleeping_bed' ||
                  activity === 'using_pc' ||
                  activity === 'eating_table' ||
                  activity === 'sitting_sofa' ||
                  activity === 'sitting_lounge' ||
                  activity === 'sitting_bench' ||
                  activity === 'using_toilet' ||
                  activity === 'washing_hands' ||
                  activity === 'taking_bath' ||
                  activity === 'taking_shower' ||
                  activity === 'sitting_floor' ||
                  activity === 'crouching' ||
                  activity === 'crouch_walking'
                    ? 'bg-[#f4be6c]/80 text-[#1c1d26] hover:bg-[#f7cd8b]/90'
                    : 'bg-white/12 text-white hover:bg-white/22'
                }`}
                title={t('Sit / Stand (F)', 'Duduk / Berdiri (F)')}
              >
                <Armchair className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {activity === 'sitting_chair' ||
                  activity === 'sitting_bed' ||
                  activity === 'sleeping_bed' ||
                  activity === 'using_pc' ||
                  activity === 'eating_table' ||
                  activity === 'sitting_sofa' ||
                  activity === 'sitting_lounge' ||
                  activity === 'sitting_bench' ||
                  activity === 'using_toilet' ||
                  activity === 'washing_hands' ||
                  activity === 'taking_bath' ||
                  activity === 'taking_shower' ||
                  activity === 'sitting_floor' ||
                  activity === 'crouching' ||
                  activity === 'crouch_walking'
                    ? t('Stand', 'Berdiri')
                    : t('Sit', 'Duduk')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleCrouch}
                className={`px-1.5 py-1 rounded-lg text-[9.5px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                  activity === 'crouching' || activity === 'crouch_walking'
                    ? 'bg-[#69b8f5]/80 text-[#141724]'
                    : 'bg-white/12 text-white hover:bg-white/22'
                }`}
                title={t('Crouch (C)', 'Jongkok (C)')}
              >
                <UserRound className="w-3 h-3 shrink-0" />
                <span className="truncate">{t('Crouch', 'Jongkok')}</span>
              </button>

              <button
                type="button"
                onClick={handlePickUp}
                disabled={Boolean(carriedItem)}
                className={`px-1.5 py-1 rounded-lg text-[9.5px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                  carriedItem
                    ? 'bg-white/6 text-white/35 cursor-not-allowed'
                    : nearbyPickable
                      ? 'bg-[#6ec89c]/80 text-[#141724] hover:bg-[#82d7ad]/90'
                      : 'bg-white/12 text-white hover:bg-white/22'
                }`}
                title={
                  nearbyPickable
                    ? `${t('Pick Up', 'Ambil')} (${getDecorLabel(nearbyPickable.id)}) [G]`
                    : t('Pick Up nearby item (G)', 'Ambil barang terdekat (G)')
                }
              >
                <PackageOpen className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {nearbyPickable ? getDecorLabel(nearbyPickable.id) : t('Pick Up', 'Pick Up')}
                </span>
              </button>

              <button
                type="button"
                onClick={handlePutDown}
                disabled={!carriedItem}
                className={`px-1.5 py-1 rounded-lg text-[9.5px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                  carriedItem
                    ? 'bg-[#f4be6c]/80 text-[#1c1d26] hover:bg-[#f7cd8b]/90'
                    : 'bg-white/6 text-white/35 cursor-not-allowed'
                }`}
                title={t('Put down held item (G)', 'Letakkan barang (G)')}
              >
                <ArrowDownToLine className="w-3 h-3 shrink-0" />
                <span className="truncate">{t('Put', 'Put')}</span>
              </button>
            </div>

            {/* Secondary Standard Movement & Emote Row */}
            <div className="grid grid-cols-4 gap-0.5 pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={triggerJump}
                className={`py-1 rounded-md text-[8.5px] font-medium flex flex-col items-center gap-0.5 transition-colors leading-none ${
                  activity === 'jumping' ? 'bg-[#cfd6e3]/85 text-[#1c1d26]' : 'bg-white/10 text-[#e4e8f2] hover:bg-white/18'
                }`}
                title={t('Jump (Space)', 'Lompat (Spasi)')}
              >
                <ChevronUp className="w-3 h-3" />
                <span>{t('Jump', 'Lompat')}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerEmoteAction('waving', t('Waving', 'Melambai'))}
                className={`py-1 rounded-md text-[8.5px] font-medium flex flex-col items-center gap-0.5 transition-colors leading-none ${
                  activity === 'waving' ? 'bg-[#cfd6e3]/85 text-[#1c1d26]' : 'bg-white/10 text-[#e4e8f2] hover:bg-white/18'
                }`}
                title={t('Wave (1)', 'Lambai (1)')}
              >
                <Hand className="w-3 h-3" />
                <span>{t('Wave', 'Lambai')}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerEmoteAction('dancing', t('Dancing', 'Menari'))}
                className={`py-1 rounded-md text-[8.5px] font-medium flex flex-col items-center gap-0.5 transition-colors leading-none ${
                  activity === 'dancing' ? 'bg-[#cfd6e3]/85 text-[#1c1d26]' : 'bg-white/10 text-[#e4e8f2] hover:bg-white/18'
                }`}
                title={t('Dance (2)', 'Menari (2)')}
              >
                <Music className="w-3 h-3" />
                <span>{t('Dance', 'Menari')}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerEmoteAction('stretching', t('Stretching', 'Peregangan'))}
                className={`py-1 rounded-md text-[8.5px] font-medium flex flex-col items-center gap-0.5 transition-colors leading-none ${
                  activity === 'stretching' ? 'bg-[#cfd6e3]/85 text-[#1c1d26]' : 'bg-white/10 text-[#e4e8f2] hover:bg-white/18'
                }`}
                title={t('Stretch (3)', 'Regang (3)')}
              >
                <Sparkles className="w-3 h-3" />
                <span>{t('Stretch', 'Regang')}</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Keyboard Controls Card (K) */}
      {showKeyGuide && (
        <div className={`absolute ${isFullscreen ? 'top-12' : 'top-20'} left-2.5 z-20 w-60 rounded-lg bg-[#141722]/52 border border-white/14 shadow-md p-2.5 text-white text-[10px]`}>
          <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-white/12">
            <span className="font-semibold flex items-center gap-1">
              <Keyboard className="w-3 h-3 text-[#f4be6c]" />
              {t('Keyboard Controls', 'Kontrol Keyboard')}
            </span>
            <button type="button" onClick={() => setShowKeyGuide(false)} className="p-0.5 text-white/70 hover:text-white">
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-1">
            {[
              ['Tab', t('Switch Arena', 'Pindah Arena')],
              ['WASD / Panah', t('Walk around', 'Jalan keliling')],
              ['Shift + Gerak', t('Run faster', 'Berlari lebih cepat')],
              ['Space · C', t('Jump / Crouch', 'Melompat / Jongkok')],
              ['G', t('Pick Up / Put item', 'Ambil / Letakkan barang')],
              ['E', t('Interact nearby', 'Interaksi barang terdekat')],
              ['F / Esc', t('Sit / Stand up', 'Duduk / Berdiri')],
              ['1 · 2 · 3 · 4', t('Wave / Dance / Cheer / Sport', 'Lambai / Menari / Ceria / Olahraga')],
              ['5 · 6 · 7', activeRoom === 'kitchen' ? t('Cook / Wash / Eat', 'Masak / Cuci / Makan') : t('Chair / Bed edge / Sleep', 'Kursi / Tepi kasur / Tidur')],
              ['X', t('Swap Stove ↔ Sink', 'Tukar Kompor ↔ Cuci Piring')],
              ['[ · ]', t('Slide Window Left / Right', 'Geser Jendela Kiri / Kanan')],
              ['L · T', t('Light / Day-Night', 'Lampu / Siang-Malam')],
              ['B · R · Del', t('Arrange / Rotate / Delete', 'Atur ruang / Putar / Hapus')],
              ['Scroll · + / -', t('Zoom In / Out', 'Perbesar / Perkecil tampilan')],
              ['Seret · 0', t('Pan view / Reset camera', 'Geser tampilan / Reset kamera')],
            ].map(([k, desc]) => (
              <div key={k} className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] text-[#f4be6c] bg-white/10 px-1 py-0.5 rounded shrink-0">{k}</span>
                <span className="text-white/85 text-right truncate">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Bottom Dock */}
      <div
        className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center ${
          mode === 'play' ? 'hidden lg:flex max-w-[calc(100vw-22rem)]' : 'max-w-[95vw]'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-0.5 px-2 py-0.5 rounded-t-md bg-[#141722]/32 border border-b-0 border-white/14 text-white/85 text-[9px] font-medium flex items-center gap-0.5 hover:text-white leading-none"
        >
          {dockOpen ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronUp className="w-2.5 h-2.5" />}
          {dockOpen ? t('Hide', 'Tutup') : t('Controls', 'Kontrol')}
        </button>

        {dockOpen && (
          <div className="px-1.5 py-0.5 rounded-lg bg-[#141722]/32 border border-white/14 shadow-sm flex items-center gap-0.5 overflow-x-auto max-w-full">
            {mode === 'play' ? (
              <>
                {roomHasChair && (
                  <button type="button" onClick={() => startWalkToActivity('sitting_chair')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sitting_chair' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Armchair className="w-3 h-3" />
                    {t('Chair', 'Kursi')}
                  </button>
                )}
                {roomHasPc && roomHasChair && (
                  <button type="button" onClick={() => startWalkToActivity('using_pc')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'using_pc' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Laptop className="w-3 h-3" />
                    Laptop
                  </button>
                )}
                {roomHasBed && (
                  <>
                    <button type="button" onClick={() => startWalkToActivity('sitting_bed')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sitting_bed' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <BedDouble className="w-3 h-3" />
                      {t('Bed', 'Kasur')}
                    </button>
                    <button type="button" onClick={() => startWalkToActivity('sleeping_bed')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sleeping_bed' ? 'bg-[#7c9cf5]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Moon className="w-3 h-3" />
                      {t('Sleep', 'Tidur')}
                    </button>
                  </>
                )}
                {roomHasSofa && (
                  <button type="button" onClick={() => startWalkToActivity('sitting_sofa')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sitting_sofa' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Sofa className="w-3 h-3" />
                    {t('Sofa', 'Sofa')}
                  </button>
                )}
                {roomHasTv && (
                  <button type="button" onClick={toggleTvPower} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${tvOn ? 'bg-[#69b8f5]/85 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Tv className="w-3 h-3" />
                    TV
                  </button>
                )}
                {roomHasLounge && (
                  <button type="button" onClick={() => startWalkToActivity('sitting_lounge')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sitting_lounge' ? 'bg-[#6ec89c]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Armchair className="w-3 h-3" />
                    {t('Lounge', 'Santai')}
                  </button>
                )}
                {roomHasBench && (
                  <button type="button" onClick={() => startWalkToActivity('sitting_bench')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'sitting_bench' ? 'bg-[#6ec89c]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Store className="w-3 h-3" />
                    {t('Bench', 'Bangku')}
                  </button>
                )}
                {roomHasShower && (
                  <button type="button" onClick={() => startWalkToActivity('taking_shower')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'taking_shower' ? 'bg-[#69b8f5]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <ShowerHead className="w-3 h-3" />
                    Shower
                  </button>
                )}
                {roomHasBathtub && (
                  <button type="button" onClick={() => startWalkToActivity('taking_bath')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'taking_bath' ? 'bg-[#69b8f5]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Bath className="w-3 h-3" />
                    {t('Bath', 'Berendam')}
                  </button>
                )}
                {roomHasBathSink && (
                  <button type="button" onClick={() => startWalkToActivity('washing_hands')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'washing_hands' ? 'bg-[#69b8f5]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Droplets className="w-3 h-3" />
                    {t('Sink', 'Wastapel')}
                  </button>
                )}
                {roomHasToilet && (
                  <button type="button" onClick={() => startWalkToActivity('using_toilet')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'using_toilet' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Armchair className="w-3 h-3" />
                    Toilet
                  </button>
                )}
                {roomHasWasher && (
                  <button type="button" onClick={toggleWasher} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${washingActive ? 'bg-[#6ec89c]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <WashingMachine className="w-3 h-3" />
                    {t('Washer', 'Cuci')}
                  </button>
                )}
                {roomHasKitchenSet && (
                  <>
                    <button type="button" onClick={() => startWalkToActivity('cooking')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'cooking' ? 'bg-[#f59e0b]/90 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Flame className="w-3 h-3" />
                      {t('Cook', 'Masak')}
                    </button>
                    <button type="button" onClick={() => startWalkToActivity('washing_dishes')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'washing_dishes' ? 'bg-[#69b8f5]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                      <Droplets className="w-3 h-3" />
                      {t('Wash', 'Cuci')}
                    </button>
                  </>
                )}
                {roomHasDiningChair && (
                  <button type="button" onClick={() => startWalkToActivity('eating_table')} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'eating_table' ? 'bg-[#6ec89c]/90 text-[#141724]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                    <Utensils className="w-3 h-3" />
                    {t('Eat', 'Makan')}
                  </button>
                )}
                {roomHasPlate && (
                  <button
                    type="button"
                    onClick={cyclePlateContent}
                    className="px-1.5 py-1 rounded text-[9.5px] font-medium bg-white/10 text-[#dce2f5] hover:bg-white/20 flex items-center gap-1 whitespace-nowrap shrink-0"
                    title={t('Fill Plate (Empty / Meal / Fruit)', 'Isi Piring (Kosong / Makanan / Buah)')}
                  >
                    {t('Plate:', 'Piring:')}{' '}
                    {plateContent === 'empty'
                      ? t('Empty', 'Kosong')
                      : plateContent === 'food'
                        ? t('Meal', 'Makan')
                        : t('Fruit', 'Buah')}
                  </button>
                )}
                {roomHasKitchenSet && (
                  <button
                    type="button"
                    onClick={swapKitchenStoveSink}
                    className="px-1.5 py-1 rounded text-[9.5px] font-semibold bg-white/10 text-[#ffe191] hover:bg-white/20 flex items-center gap-1 whitespace-nowrap shrink-0"
                    title={t('Swap Stove & Sink (X)', 'Tukar Kompor & Cuci Piring (X)')}
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    {t('Swap', 'Tukar')}
                  </button>
                )}

                <div className="w-px h-3.5 bg-white/14 mx-0.5 shrink-0" />

                <button type="button" onClick={() => triggerEmoteAction('waving', t('Waving', 'Melambai'))} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'waving' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                  <Hand className="w-3 h-3" />
                  {t('Wave', 'Lambai')}
                </button>
                <button type="button" onClick={() => triggerEmoteAction('dancing', t('Dancing', 'Menari'))} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'dancing' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                  <Music className="w-3 h-3" />
                  {t('Dance', 'Menari')}
                </button>
                <button type="button" onClick={() => triggerEmoteAction('exercising', t('Exercise', 'Olahraga'))} className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${activity === 'exercising' ? 'bg-[#cfd6e3]/82 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'}`}>
                  <Dumbbell className="w-3 h-3" />
                  {t('Sport', 'Olahraga')}
                </button>

                {activity !== 'idle' && activity !== 'walking' && activity !== 'running' && (
                  <button type="button" onClick={() => startWalkToActivity('idle')} className="px-2 py-1 rounded text-[9.5px] font-semibold bg-[#f4be6c]/90 text-[#1c1d26] hover:bg-[#f7cd8b] whitespace-nowrap shrink-0">
                    {t('Stand', 'Bangun')}
                  </button>
                )}

                <div className="w-px h-3.5 bg-white/14 mx-0.5 shrink-0" />

                <button
                  type="button"
                  onClick={toggleLampOrLight}
                  className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    activeLightState ? 'bg-[#f5d27b]/22 text-[#ffe191]' : 'text-[#d5dbee] hover:bg-white/12'
                  }`}
                >
                  {activeRoom === 'bedroom' ? <LampDesk className="w-3 h-3" /> : <Lightbulb className="w-3 h-3" />}
                  {activeLightState ? t('On', 'Nyala') : t('Off', 'Mati')}
                </button>
                {roomHasPainting && (
                  <button type="button" onClick={cyclePainting} className="p-1 rounded text-[#d5dbee] hover:bg-white/12 shrink-0" title={t('Swap Painting (P)', 'Ganti Lukisan (P)')}>
                    <ImageIcon className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowKeyGuide((v) => !v)}
                  className={`px-1.5 py-1 rounded text-[9.5px] font-medium flex items-center gap-0.5 whitespace-nowrap shrink-0 ${showKeyGuide ? 'bg-white/20 text-white' : 'text-[#c4cbe0] hover:bg-white/12'}`}
                  title={t('Keyboard Controls (K)', 'Tombol Keyboard (K)')}
                >
                  <Keyboard className="w-3 h-3" />
                  <span className="font-mono text-[9px]">K</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowLibraryPicker((v) => !v);
                    playSoftClick(soundEnabled);
                  }}
                  className={`px-2 py-0.5 rounded text-[9.5px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    showLibraryPicker
                      ? 'bg-[#6ec89c]/90 text-[#141724]'
                      : 'bg-[#6ec89c]/25 text-[#9ee8c4] hover:bg-[#6ec89c]/40'
                  }`}
                  title={t('Open shared 1-library catalog (Q)', 'Buka katalog dekorasi gabungan (Q)')}
                >
                  <Plus className="w-3 h-3" />
                  {t('Catalog', 'Katalog')}
                </button>

                <div className="w-px h-3.5 bg-white/14 mx-0.5 shrink-0" />

                {activeRoom !== 'balcony' &&
                  activeRoom !== 'world_map' &&
                  activeRoom !== 'mall' &&
                  activeRoom !== 'market' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUid('window');
                      playSoftClick(soundEnabled);
                    }}
                    className={`px-2 py-0.5 rounded text-[9.5px] font-medium whitespace-nowrap shrink-0 ${
                      selectedUid === 'window' ? 'bg-[#f59e0b]/90 text-[#1c1d26]' : 'text-[#ffe191] bg-white/8 hover:bg-white/16'
                    }`}
                  >
                    {t('Window', 'Jendela')}
                  </button>
                )}

                {activeItemsList.map((item, idx) => {
                  const meta = DECOR_LIBRARY[item.id];
                  const active = selectedUid === item.uid;
                  const dupCount = activeItemsList.slice(0, idx).filter((o) => o.id === item.id).length;
                  const label = lang === 'id' ? meta.labelId : meta.labelEn;
                  return (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => {
                        setSelectedUid(item.uid);
                        playSoftClick(soundEnabled);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium whitespace-nowrap shrink-0 ${
                        active ? 'bg-[#f59e0b]/90 text-[#1c1d26]' : 'text-[#d5dbee] hover:bg-white/12'
                      }`}
                    >
                      {dupCount > 0 ? `${label} #${dupCount + 1}` : label}
                    </button>
                  );
                })}

                <div className="w-px h-3.5 bg-white/14 mx-0.5 shrink-0" />

                {roomHasPlate && (
                  <button
                    type="button"
                    onClick={cyclePlateContent}
                    className="px-2 py-0.5 rounded text-[9.5px] font-medium bg-white/10 text-white hover:bg-white/22 whitespace-nowrap shrink-0"
                  >
                    {t('Plate:', 'Piring:')}{' '}
                    {plateContent === 'empty'
                      ? t('Empty', 'Kosong')
                      : plateContent === 'food'
                        ? t('Meal', 'Makan')
                        : t('Fruit', 'Buah')}
                  </button>
                )}
                {roomHasKitchenSet && (
                  <button
                    type="button"
                    onClick={swapKitchenStoveSink}
                    className="px-2 py-0.5 rounded text-[9.5px] font-semibold bg-[#799182]/85 text-white hover:bg-[#8ca394] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    {t('Swap Stove ↔ Sink', 'Tukar Kompor ↔ Cuci Piring')}
                  </button>
                )}

                {selectedRotatable && (
                  <button
                    type="button"
                    onClick={rotateSelectedFurniture}
                    className="px-2 py-0.5 rounded text-[9.5px] font-medium bg-white/10 text-white hover:bg-white/22 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <RotateCw className="w-3 h-3" />
                    90°
                  </button>
                )}

                {selectedItemObj && (
                  <button
                    type="button"
                    onClick={deleteSelectedFurniture}
                    className="px-2 py-0.5 rounded text-[9.5px] font-medium bg-[#d95b5b]/80 text-white hover:bg-[#e46c6c] flex items-center gap-1 whitespace-nowrap shrink-0"
                    title={t('Delete selected item (Del)', 'Hapus barang terpilih (Del)')}
                  >
                    <Trash2 className="w-3 h-3" />
                    {t('Delete', 'Hapus')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={resetRoomLayout}
                  className="px-2 py-0.5 rounded text-[9.5px] font-medium text-[#d5dbee] hover:bg-white/12 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {mode === 'play' && contextTargetId === 'alarm_clock' && (
        <div className={`pointer-events-none absolute ${isFullscreen ? 'top-12' : 'top-20'} right-2.5 z-10 flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#141722]/38 border border-white/12 text-[9.5px] text-white/90`}>
          <Clock className="w-3 h-3 text-[#f4be6c]" />
          {t('Alarm clock toggles Day / Night', 'Jam weker: Siang / Malam')}
        </div>
      )}

      {/* Scrollable Game Pause Menu with Top Arena Dropdown, Character Studio, Settings & About */}
      <GamePauseMenu
        open={menuOpen}
        activeRoom={activeRoom}
        timeHours={timeHours}
        autoCycleTime={autoCycleTime}
        soundEnabled={soundEnabled}
        showKeyGuide={showKeyGuide}
        settings={settings}
        onClose={() => {
          onSetMenuOpen(false);
          focusGameViewport();
        }}
        onChangeRoom={(room) => switchRoom(room)}
        onOpenStudio={onOpenStudio}
        onToggleAutoCycleTime={() => setAutoCycleTime((v) => !v)}
        onApplyTimePreset={applyTimePreset}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        onToggleKeyGuide={() => setShowKeyGuide((v) => !v)}
        onResetRoomLayout={resetRoomLayout}
        onResetCamera={resetCameraView}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onResetSettings={() => {
          setSettings(createDefaultGameSettings());
          showToast(t('Settings reset to default', 'Pengaturan dikembalikan ke awal'));
        }}
      />
    </div>
  );
}
