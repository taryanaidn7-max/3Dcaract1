export type RoomId = 'bedroom' | 'kitchen';

export type KitchenLayoutOrder = 'stove_left' | 'sink_left';

export type PlateContentId = 'empty' | 'food' | 'fruit';

export type FurnitureId =
  | 'bed'
  | 'wardrobe'
  | 'desk'
  | 'chair'
  | 'plant'
  | 'lamp'
  | 'painting'
  | 'wall_clock'
  | 'alarm_clock'
  | 'pc';

export type KitchenFurnitureId =
  | 'kitchen_set'
  | 'fridge'
  | 'water_dispenser'
  | 'kitchen_plant'
  | 'dining_table'
  | 'dining_chair_l'
  | 'dining_chair_r'
  | 'plate'
  | 'glass'
  | 'pitcher';

export type AnyFurnitureId = FurnitureId | KitchenFurnitureId | 'window';

export type FurnitureSurface = 'floor' | 'wall' | 'tabletop';

export type PaintingArtId = 'nature' | 'cat';

export type CharacterActivity =
  | 'idle'
  | 'walking'
  | 'running'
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

export type BedroomInteractionMode = 'play' | 'decorate';

export type TimePresetId = 'morning' | 'day' | 'sunset' | 'night';

export interface FurnitureItemMeta {
  id: AnyFurnitureId;
  labelId: string;
  labelEn: string;
  surface: FurnitureSurface;
  halfW: number;
  halfD: number;
  height: number;
  rotatable: boolean;
}

export interface FurniturePlacement {
  id: FurnitureId;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface KitchenFurniturePlacement {
  id: KitchenFurnitureId;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface SavedBedroomState {
  activeRoom: RoomId;
  placements: Record<FurnitureId, FurniturePlacement>;
  bedroomWindowX: number;
  kitchenPlacements: Record<KitchenFurnitureId, KitchenFurniturePlacement>;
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

export const FURNITURE_CATALOG: Record<FurnitureId, FurnitureItemMeta> = {
  bed: {
    id: 'bed',
    labelId: 'Tempat Tidur',
    labelEn: 'Bed',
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
    surface: 'floor',
    halfW: 0.24,
    halfD: 0.24,
    height: 0.88,
    rotatable: true,
  },
  lamp: {
    id: 'lamp',
    labelId: 'Lampu Belajar',
    labelEn: 'Desk Lamp',
    surface: 'tabletop',
    halfW: 0.14,
    halfD: 0.14,
    height: 0.48,
    rotatable: true,
  },
  pc: {
    id: 'pc',
    labelId: 'Laptop / PC',
    labelEn: 'Laptop / PC',
    surface: 'tabletop',
    halfW: 0.22,
    halfD: 0.17,
    height: 0.28,
    rotatable: true,
  },
  alarm_clock: {
    id: 'alarm_clock',
    labelId: 'Jam Weker',
    labelEn: 'Alarm Clock',
    surface: 'tabletop',
    halfW: 0.09,
    halfD: 0.07,
    height: 0.19,
    rotatable: true,
  },
  painting: {
    id: 'painting',
    labelId: 'Lukisan',
    labelEn: 'Painting',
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
    surface: 'wall',
    halfW: 0.22,
    halfD: 0.04,
    height: 0.44,
    rotatable: false,
  },
};

export const KITCHEN_FURNITURE_CATALOG: Record<KitchenFurnitureId, FurnitureItemMeta> = {
  kitchen_set: {
    id: 'kitchen_set',
    labelId: 'Kitchen Set',
    labelEn: 'Kitchen Set',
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
    surface: 'floor',
    halfW: 0.20,
    halfD: 0.20,
    height: 1.32,
    rotatable: true,
  },
  kitchen_plant: {
    id: 'kitchen_plant',
    labelId: 'Pot Bunga',
    labelEn: 'Potted Plant',
    surface: 'floor',
    halfW: 0.24,
    halfD: 0.24,
    height: 0.88,
    rotatable: true,
  },
  dining_table: {
    id: 'dining_table',
    labelId: 'Meja Makan',
    labelEn: 'Dining Table',
    surface: 'floor',
    halfW: 0.80,
    halfD: 0.46,
    height: 0.74,
    rotatable: true,
  },
  dining_chair_l: {
    id: 'dining_chair_l',
    labelId: 'Kursi Makan 1',
    labelEn: 'Dining Chair 1',
    surface: 'floor',
    halfW: 0.26,
    halfD: 0.26,
    height: 0.88,
    rotatable: true,
  },
  dining_chair_r: {
    id: 'dining_chair_r',
    labelId: 'Kursi Makan 2',
    labelEn: 'Dining Chair 2',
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
    surface: 'tabletop',
    halfW: 0.14,
    halfD: 0.14,
    height: 0.12,
    rotatable: true,
  },
  glass: {
    id: 'glass',
    labelId: 'Gelas',
    labelEn: 'Glass',
    surface: 'tabletop',
    halfW: 0.06,
    halfD: 0.06,
    height: 0.14,
    rotatable: false,
  },
  pitcher: {
    id: 'pitcher',
    labelId: 'Tempat Air Minum',
    labelEn: 'Water Pitcher',
    surface: 'tabletop',
    halfW: 0.11,
    halfD: 0.10,
    height: 0.24,
    rotatable: true,
  },
};

export const FURNITURE_ORDER: FurnitureId[] = [
  'bed',
  'wardrobe',
  'desk',
  'chair',
  'plant',
  'lamp',
  'pc',
  'alarm_clock',
  'painting',
  'wall_clock',
];

export const KITCHEN_FURNITURE_ORDER: KitchenFurnitureId[] = [
  'kitchen_set',
  'fridge',
  'water_dispenser',
  'kitchen_plant',
  'dining_table',
  'dining_chair_l',
  'dining_chair_r',
  'plate',
  'glass',
  'pitcher',
];

export const KITCHEN_TABLETOP_IDS: KitchenFurnitureId[] = ['plate', 'glass', 'pitcher'];

export function createDefaultPlacements(): Record<FurnitureId, FurniturePlacement> {
  return {
    bed: { id: 'bed', x: -2.02, y: 0, z: -0.58, rotY: 0 },
    wardrobe: { id: 'wardrobe', x: 2.86, y: 0, z: -0.92, rotY: 0 },
    desk: { id: 'desk', x: 1.48, y: 0, z: -0.92, rotY: 0 },
    chair: { id: 'chair', x: 1.48, y: 0, z: -0.22, rotY: Math.PI },
    plant: { id: 'plant', x: -3.18, y: 0, z: 0.22, rotY: 0.35 },
    lamp: { id: 'lamp', x: 1.02, y: ROOM_BOUNDS.deskTopY, z: -1.02, rotY: 0.38 },
    pc: { id: 'pc', x: 1.54, y: ROOM_BOUNDS.deskTopY, z: -0.90, rotY: 0 },
    alarm_clock: { id: 'alarm_clock', x: 1.98, y: ROOM_BOUNDS.deskTopY, z: -1.02, rotY: -0.18 },
    painting: { id: 'painting', x: -2.08, y: 1.88, z: ROOM_BOUNDS.wallZ + 0.04, rotY: 0 },
    wall_clock: { id: 'wall_clock', x: 1.54, y: 2.18, z: ROOM_BOUNDS.wallZ + 0.04, rotY: 0 },
  };
}

export function createDefaultKitchenPlacements(): Record<KitchenFurnitureId, KitchenFurniturePlacement> {
  return {
    kitchen_set: { id: 'kitchen_set', x: -1.14, y: 0, z: -0.94, rotY: 0 },
    fridge: { id: 'fridge', x: -3.62, y: 0, z: -0.92, rotY: 0 },
    water_dispenser: { id: 'water_dispenser', x: 1.32, y: 0, z: -0.98, rotY: 0 },
    kitchen_plant: { id: 'kitchen_plant', x: 3.55, y: 0, z: -0.92, rotY: 0.35 },
    dining_table: { id: 'dining_table', x: 2.22, y: 0, z: 0.16, rotY: 0 },
    dining_chair_l: { id: 'dining_chair_l', x: 1.28, y: 0, z: 0.16, rotY: Math.PI / 2 },
    dining_chair_r: { id: 'dining_chair_r', x: 3.16, y: 0, z: 0.16, rotY: -Math.PI / 2 },
    plate: { id: 'plate', x: 1.80, y: ROOM_BOUNDS.diningTableTopY, z: 0.16, rotY: 0 },
    glass: { id: 'glass', x: 2.02, y: ROOM_BOUNDS.diningTableTopY, z: -0.06, rotY: 0 },
    pitcher: { id: 'pitcher', x: 2.48, y: ROOM_BOUNDS.diningTableTopY, z: -0.04, rotY: -0.35 },
  };
}
