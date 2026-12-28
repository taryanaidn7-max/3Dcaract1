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
  | 'using_pc';

export type BedroomInteractionMode = 'play' | 'decorate';

export type TimePresetId = 'morning' | 'day' | 'sunset' | 'night';

export interface FurnitureItemMeta {
  id: FurnitureId;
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

export interface SavedBedroomState {
  placements: Record<FurnitureId, FurniturePlacement>;
  timeHours: number;
  autoCycleTime: boolean;
  lampOn: boolean;
  paintingArt: PaintingArtId;
  energy: number;
  mood: number;
  soundEnabled: boolean;
}

export const ROOM_BOUNDS = {
  minX: -3.65,
  maxX: 3.65,
  minZ: -1.25,
  maxZ: 1.15,
  wallZ: -1.32,
  wallHeight: 3.15,
  deskTopY: 0.74,
  bedMattressTopY: 0.44,
  chairSeatTopY: 0.445,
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
