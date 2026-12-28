export type RoomId = 'bedroom' | 'kitchen';

export type KitchenLayoutOrder = 'stove_left' | 'sink_left';

export type PlateContentId = 'empty' | 'food' | 'fruit';

export type DecorItemId =
  | 'bed'
  | 'wardrobe'
  | 'desk'
  | 'chair'
  | 'plant'
  | 'lamp'
  | 'pc'
  | 'alarm_clock'
  | 'painting'
  | 'wall_clock'
  | 'kitchen_set'
  | 'fridge'
  | 'water_dispenser'
  | 'kitchen_plant'
  | 'dining_table'
  | 'dining_chair'
  | 'plate'
  | 'glass'
  | 'pitcher';

// Legacy aliases preserved for clean compatibility
export type FurnitureId = DecorItemId;
export type KitchenFurnitureId = DecorItemId;
export type AnyFurnitureId = DecorItemId | 'window';

export type FurnitureSurface = 'floor' | 'wall' | 'tabletop';

export type DecorCategory = 'bedroom' | 'kitchen' | 'decor';

export type PaintingArtId = 'nature' | 'cat';

export type CharacterActivity =
  | 'idle'
  | 'walking'
  | 'running'
  | 'crouching'
  | 'crouch_walking'
  | 'sitting_floor'
  | 'jumping'
  | 'waving'
  | 'dancing'
  | 'stretching'
  | 'exercising'
  | 'sitting_chair'
  | 'sitting_bed'
  | 'sleeping_bed'
  | 'using_pc'
  | 'cooking'
  | 'washing_dishes'
  | 'eating_table';

export const PICKABLE_DECOR_IDS: DecorItemId[] = [
  'alarm_clock',
  'lamp',
  'plant',
  'pc',
  'plate',
  'glass',
  'pitcher',
  'kitchen_plant',
];

export type BedroomInteractionMode = 'play' | 'decorate';

export type TimePresetId = 'morning' | 'day' | 'sunset' | 'night';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  shadowsEnabled: boolean;
  brightness: number;
  cameraFov: number;
  soundVolume: number;
  walkSpeedMult: number;
  showStatusHud: boolean;
  edgePortalEnabled: boolean;
}

export function createDefaultGameSettings(): GameSettings {
  return {
    graphicsQuality: 'high',
    shadowsEnabled: true,
    brightness: 0.98,
    cameraFov: 35,
    soundVolume: 0.85,
    walkSpeedMult: 1.0,
    showStatusHud: true,
    edgePortalEnabled: true,
  };
}

export interface DecorItemMeta {
  id: DecorItemId;
  labelId: string;
  labelEn: string;
  category: DecorCategory;
  surface: FurnitureSurface;
  halfW: number;
  halfD: number;
  height: number;
  rotatable: boolean;
  pickable?: boolean;
}

export interface PlacedDecorItem {
  uid: string;
  id: DecorItemId;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface SavedGameState {
  activeRoom: RoomId;
  bedroomItems: PlacedDecorItem[];
  kitchenItems: PlacedDecorItem[];
  bedroomWindowX: number;
  kitchenWindowX: number;
  kitchenLayout: KitchenLayoutOrder;
  plateContent: PlateContentId;
  kitchenLightOn: boolean;
  timeHours: number;
  autoCycleTime: boolean;
  lampOn: boolean;
  paintingArt: PaintingArtId;
  energy: number;
  mood: number;
  soundEnabled: boolean;
}

export const ROOM_LIST: Array<{ id: RoomId; labelId: string; labelEn: string }> = [
  { id: 'bedroom', labelId: 'Kamar Tidur', labelEn: 'Bedroom' },
  { id: 'kitchen', labelId: 'Dapur', labelEn: 'Kitchen' },
];

export const ROOM_BOUNDS = {
  minX: -3.95,
  maxX: 3.95,
  edgePortalTriggerX: 3.46,
  minZ: -1.25,
  maxZ: 1.15,
  wallZ: -1.32,
  wallHeight: 3.15,
  deskTopY: 0.74,
  bedMattressTopY: 0.44,
  chairSeatTopY: 0.445,
  diningTableTopY: 0.74,
  diningChairSeatTopY: 0.44,
  kitchenCounterTopY: 0.86,
  bedroomWindowMinX: -2.42,
  bedroomWindowMaxX: 2.42,
  kitchenWindowMinX: -2.56,
  kitchenWindowMaxX: 2.56,
  kitchenModuleOffsetX: 1.32,
};

export const DECOR_LIBRARY: Record<DecorItemId, DecorItemMeta> = {
  bed: {
    id: 'bed',
    labelId: 'Tempat Tidur',
    labelEn: 'Bed',
    category: 'bedroom',
    surface: 'floor',
    halfW: 1.05,
    halfD: 0.62,
    height: 0.92,
    rotatable: true,
  },
  wardrobe: {
    id: 'wardrobe',
    labelId: 'Lemari',
    labelEn: 'Wardrobe',
    category: 'bedroom',
    surface: 'floor',
    halfW: 0.62,
    halfD: 0.30,
    height: 2.05,
    rotatable: true,
  },
  desk: {
    id: 'desk',
    labelId: 'Meja Belajar',
    labelEn: 'Study Desk',
    category: 'bedroom',
    surface: 'floor',
    halfW: 0.72,
    halfD: 0.32,
    height: 0.74,
    rotatable: true,
  },
  chair: {
    id: 'chair',
    labelId: 'Kursi Belajar',
    labelEn: 'Study Chair',
    category: 'bedroom',
    surface: 'floor',
    halfW: 0.28,
    halfD: 0.28,
    height: 0.92,
    rotatable: true,
  },
  plant: {
    id: 'plant',
    labelId: 'Pot Bunga',
    labelEn: 'Potted Plant',
    category: 'decor',
    surface: 'floor',
    halfW: 0.24,
    halfD: 0.24,
    height: 0.88,
    rotatable: true,
    pickable: true,
  },
  lamp: {
    id: 'lamp',
    labelId: 'Lampu Belajar',
    labelEn: 'Desk Lamp',
    category: 'decor',
    surface: 'tabletop',
    halfW: 0.14,
    halfD: 0.14,
    height: 0.48,
    rotatable: true,
    pickable: true,
  },
  pc: {
    id: 'pc',
    labelId: 'Laptop / PC',
    labelEn: 'Laptop / PC',
    category: 'decor',
    surface: 'tabletop',
    halfW: 0.22,
    halfD: 0.17,
    height: 0.28,
    rotatable: true,
    pickable: true,
  },
  alarm_clock: {
    id: 'alarm_clock',
    labelId: 'Jam Weker',
    labelEn: 'Alarm Clock',
    category: 'decor',
    surface: 'tabletop',
    halfW: 0.09,
    halfD: 0.07,
    height: 0.19,
    rotatable: true,
    pickable: true,
  },
  painting: {
    id: 'painting',
    labelId: 'Lukisan',
    labelEn: 'Painting',
    category: 'decor',
    surface: 'wall',
    halfW: 0.46,
    halfD: 0.04,
    height: 0.62,
    rotatable: false,
  },
  wall_clock: {
    id: 'wall_clock',
    labelId: 'Jam Dinding',
    labelEn: 'Wall Clock',
    category: 'decor',
    surface: 'wall',
    halfW: 0.22,
    halfD: 0.04,
    height: 0.44,
    rotatable: false,
  },
  kitchen_set: {
    id: 'kitchen_set',
    labelId: 'Kitchen Set',
    labelEn: 'Kitchen Set',
    category: 'kitchen',
    surface: 'floor',
    halfW: 2.04,
    halfD: 0.34,
    height: 0.96,
    rotatable: false,
  },
  fridge: {
    id: 'fridge',
    labelId: 'Kulkas',
    labelEn: 'Fridge',
    category: 'kitchen',
    surface: 'floor',
    halfW: 0.39,
    halfD: 0.33,
    height: 1.92,
    rotatable: true,
  },
  water_dispenser: {
    id: 'water_dispenser',
    labelId: 'Dispenser Air',
    labelEn: 'Water Dispenser',
    category: 'kitchen',
    surface: 'floor',
    halfW: 0.20,
    halfD: 0.20,
    height: 1.32,
    rotatable: true,
  },
  kitchen_plant: {
    id: 'kitchen_plant',
    labelId: 'Pot Tanaman Hias',
    labelEn: 'Herb Pot',
    category: 'decor',
    surface: 'floor',
    halfW: 0.24,
    halfD: 0.24,
    height: 0.88,
    rotatable: true,
    pickable: true,
  },
  dining_table: {
    id: 'dining_table',
    labelId: 'Meja Makan',
    labelEn: 'Dining Table',
    category: 'kitchen',
    surface: 'floor',
    halfW: 0.80,
    halfD: 0.46,
    height: 0.74,
    rotatable: true,
  },
  dining_chair: {
    id: 'dining_chair',
    labelId: 'Kursi Makan',
    labelEn: 'Dining Chair',
    category: 'kitchen',
    surface: 'floor',
    halfW: 0.26,
    halfD: 0.26,
    height: 0.88,
    rotatable: true,
  },
  plate: {
    id: 'plate',
    labelId: 'Piring',
    labelEn: 'Plate',
    category: 'decor',
    surface: 'tabletop',
    halfW: 0.14,
    halfD: 0.14,
    height: 0.12,
    rotatable: true,
    pickable: true,
  },
  glass: {
    id: 'glass',
    labelId: 'Gelas',
    labelEn: 'Glass',
    category: 'decor',
    surface: 'tabletop',
    halfW: 0.06,
    halfD: 0.06,
    height: 0.14,
    rotatable: false,
    pickable: true,
  },
  pitcher: {
    id: 'pitcher',
    labelId: 'Tempat Air Minum',
    labelEn: 'Water Pitcher',
    category: 'decor',
    surface: 'tabletop',
    halfW: 0.11,
    halfD: 0.10,
    height: 0.24,
    rotatable: true,
    pickable: true,
  },
};

export const DECOR_ORDER: DecorItemId[] = [
  'bed',
  'wardrobe',
  'desk',
  'chair',
  'kitchen_set',
  'fridge',
  'water_dispenser',
  'dining_table',
  'dining_chair',
  'plant',
  'kitchen_plant',
  'lamp',
  'pc',
  'alarm_clock',
  'plate',
  'glass',
  'pitcher',
  'painting',
  'wall_clock',
];

export const SURFACE_SUPPORT_HEIGHTS: Partial<Record<DecorItemId, number>> = {
  desk: ROOM_BOUNDS.deskTopY,
  dining_table: ROOM_BOUNDS.diningTableTopY,
  kitchen_set: ROOM_BOUNDS.kitchenCounterTopY,
};

export function createDefaultBedroomItems(): PlacedDecorItem[] {
  return [
    { uid: 'br_bed', id: 'bed', x: -2.02, y: 0, z: -0.58, rotY: 0 },
    { uid: 'br_wardrobe', id: 'wardrobe', x: 2.86, y: 0, z: -0.92, rotY: 0 },
    { uid: 'br_desk', id: 'desk', x: 1.48, y: 0, z: -0.92, rotY: 0 },
    { uid: 'br_chair', id: 'chair', x: 1.48, y: 0, z: -0.22, rotY: Math.PI },
    { uid: 'br_plant', id: 'plant', x: -3.18, y: 0, z: 0.22, rotY: 0.35 },
    { uid: 'br_lamp', id: 'lamp', x: 1.02, y: ROOM_BOUNDS.deskTopY, z: -1.02, rotY: 0.38 },
    { uid: 'br_pc', id: 'pc', x: 1.54, y: ROOM_BOUNDS.deskTopY, z: -0.90, rotY: 0 },
    { uid: 'br_alarm_clock', id: 'alarm_clock', x: 1.98, y: ROOM_BOUNDS.deskTopY, z: -1.02, rotY: -0.18 },
    { uid: 'br_painting', id: 'painting', x: -2.08, y: 1.88, z: ROOM_BOUNDS.wallZ + 0.04, rotY: 0 },
    { uid: 'br_wall_clock', id: 'wall_clock', x: 1.54, y: 2.18, z: ROOM_BOUNDS.wallZ + 0.04, rotY: 0 },
  ];
}

export function createDefaultKitchenItems(): PlacedDecorItem[] {
  return [
    { uid: 'kt_kitchen_set', id: 'kitchen_set', x: -1.14, y: 0, z: -0.94, rotY: 0 },
    { uid: 'kt_fridge', id: 'fridge', x: -3.62, y: 0, z: -0.92, rotY: 0 },
    { uid: 'kt_water_dispenser', id: 'water_dispenser', x: 1.32, y: 0, z: -0.98, rotY: 0 },
    { uid: 'kt_plant', id: 'kitchen_plant', x: 3.55, y: 0, z: -0.92, rotY: 0.35 },
    { uid: 'kt_dining_table', id: 'dining_table', x: 2.22, y: 0, z: 0.16, rotY: 0 },
    { uid: 'kt_dining_chair_l', id: 'dining_chair', x: 1.28, y: 0, z: 0.16, rotY: Math.PI / 2 },
    { uid: 'kt_dining_chair_r', id: 'dining_chair', x: 3.16, y: 0, z: 0.16, rotY: -Math.PI / 2 },
    { uid: 'kt_plate', id: 'plate', x: 1.80, y: ROOM_BOUNDS.diningTableTopY, z: 0.16, rotY: 0 },
    { uid: 'kt_glass', id: 'glass', x: 2.02, y: ROOM_BOUNDS.diningTableTopY, z: -0.06, rotY: 0 },
    { uid: 'kt_pitcher', id: 'pitcher', x: 2.48, y: ROOM_BOUNDS.diningTableTopY, z: -0.04, rotY: -0.35 },
  ];
}
