export type RoomId = 'bedroom' | 'kitchen' | 'livingroom' | 'bathroom' | 'balcony';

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
  | 'pitcher'
  | 'sofa'
  | 'coffee_table'
  | 'tv_cabinet'
  | 'tv'
  | 'flower_pot_table'
  | 'rug'
  | 'toilet'
  | 'bathroom_sink'
  | 'bathtub'
  | 'shower_unit'
  | 'bath_rack'
  | 'washing_machine'
  | 'lounge_chair'
  | 'patio_table'
  | 'balcony_planter';

// Legacy aliases preserved for clean compatibility
export type FurnitureId = DecorItemId;
export type KitchenFurnitureId = DecorItemId;
export type AnyFurnitureId = DecorItemId | 'window';

export type FurnitureSurface = 'floor' | 'wall' | 'tabletop';

export type DecorCategory =
  | 'bedroom'
  | 'livingroom'
  | 'kitchen'
  | 'bathroom'
  | 'balcony'
  | 'decor';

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
  | 'eating_table'
  | 'sitting_sofa'
  | 'sitting_lounge'
  | 'using_toilet'
  | 'washing_hands'
  | 'taking_bath'
  | 'taking_shower';

export const PICKABLE_DECOR_IDS: DecorItemId[] = [
  'alarm_clock',
  'lamp',
  'plant',
  'pc',
  'plate',
  'glass',
  'pitcher',
  'kitchen_plant',
  'flower_pot_table',
  'balcony_planter',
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
  livingItems: PlacedDecorItem[];
  bathroomItems: PlacedDecorItem[];
  balconyItems: PlacedDecorItem[];
  bedroomWindowX: number;
  kitchenWindowX: number;
  livingWindowX: number;
  bathroomWindowX: number;
  kitchenLayout: KitchenLayoutOrder;
  plateContent: PlateContentId;
  kitchenLightOn: boolean;
  livingLightOn: boolean;
  bathroomLightOn: boolean;
  balconyLightOn: boolean;
  tvOn: boolean;
  washingActive: boolean;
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
  { id: 'livingroom', labelId: 'Ruang Tamu', labelEn: 'Living Room' },
  { id: 'kitchen', labelId: 'Dapur', labelEn: 'Kitchen' },
  { id: 'bathroom', labelId: 'Kamar Mandi', labelEn: 'Bathroom' },
  { id: 'balcony', labelId: 'Halaman Santai (Balkon)', labelEn: 'Balcony Terrace' },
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
  coffeeTableTopY: 0.44,
  tvCabinetTopY: 0.56,
  patioTableTopY: 0.50,
  sofaSeatTopY: 0.43,
  loungeSeatTopY: 0.40,
  bedroomWindowMinX: -2.42,
  bedroomWindowMaxX: 2.42,
  kitchenWindowMinX: -2.56,
  kitchenWindowMaxX: 2.56,
  livingWindowMinX: -2.42,
  livingWindowMaxX: 2.42,
  bathroomWindowMinX: -2.42,
  bathroomWindowMaxX: 2.42,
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
  sofa: {
    id: 'sofa',
    labelId: 'Sofa Tamu',
    labelEn: 'Living Sofa',
    category: 'livingroom',
    surface: 'floor',
    halfW: 1.06,
    halfD: 0.45,
    height: 0.84,
    rotatable: true,
  },
  coffee_table: {
    id: 'coffee_table',
    labelId: 'Meja Tamu',
    labelEn: 'Coffee Table',
    category: 'livingroom',
    surface: 'floor',
    halfW: 0.62,
    halfD: 0.34,
    height: 0.44,
    rotatable: true,
  },
  tv_cabinet: {
    id: 'tv_cabinet',
    labelId: 'Lemari Meja TV',
    labelEn: 'TV Cabinet',
    category: 'livingroom',
    surface: 'floor',
    halfW: 0.86,
    halfD: 0.26,
    height: 0.56,
    rotatable: true,
  },
  tv: {
    id: 'tv',
    labelId: 'Televisi (TV)',
    labelEn: 'Smart TV',
    category: 'livingroom',
    surface: 'tabletop',
    halfW: 0.62,
    halfD: 0.14,
    height: 0.76,
    rotatable: true,
  },
  flower_pot_table: {
    id: 'flower_pot_table',
    labelId: 'Pot Bunga Palsu',
    labelEn: 'Faux Flower Pot',
    category: 'decor',
    surface: 'tabletop',
    halfW: 0.12,
    halfD: 0.12,
    height: 0.30,
    rotatable: true,
    pickable: true,
  },
  rug: {
    id: 'rug',
    labelId: 'Karpet',
    labelEn: 'Area Rug',
    category: 'decor',
    surface: 'floor',
    halfW: 1.24,
    halfD: 0.72,
    height: 0.04,
    rotatable: true,
  },
  toilet: {
    id: 'toilet',
    labelId: 'Toilet Duduk',
    labelEn: 'Toilet',
    category: 'bathroom',
    surface: 'floor',
    halfW: 0.24,
    halfD: 0.34,
    height: 0.82,
    rotatable: true,
  },
  bathroom_sink: {
    id: 'bathroom_sink',
    labelId: 'Wastapel & Keran',
    labelEn: 'Bathroom Sink',
    category: 'bathroom',
    surface: 'floor',
    halfW: 0.42,
    halfD: 0.28,
    height: 1.72,
    rotatable: true,
  },
  bathtub: {
    id: 'bathtub',
    labelId: 'Bak Berendam',
    labelEn: 'Bathtub',
    category: 'bathroom',
    surface: 'floor',
    halfW: 0.86,
    halfD: 0.44,
    height: 0.74,
    rotatable: true,
  },
  shower_unit: {
    id: 'shower_unit',
    labelId: 'Shower & Tirai',
    labelEn: 'Shower & Curtain',
    category: 'bathroom',
    surface: 'floor',
    halfW: 0.56,
    halfD: 0.52,
    height: 2.25,
    rotatable: true,
  },
  bath_rack: {
    id: 'bath_rack',
    labelId: 'Rak Sabun Mandi',
    labelEn: 'Toiletries Rack',
    category: 'bathroom',
    surface: 'floor',
    halfW: 0.24,
    halfD: 0.18,
    height: 1.18,
    rotatable: true,
  },
  washing_machine: {
    id: 'washing_machine',
    labelId: 'Mesin Cuci',
    labelEn: 'Washing Machine',
    category: 'bathroom',
    surface: 'floor',
    halfW: 0.33,
    halfD: 0.32,
    height: 0.88,
    rotatable: true,
  },
  lounge_chair: {
    id: 'lounge_chair',
    labelId: 'Kursi Santai',
    labelEn: 'Lounge Chair',
    category: 'balcony',
    surface: 'floor',
    halfW: 0.42,
    halfD: 0.62,
    height: 0.82,
    rotatable: true,
  },
  patio_table: {
    id: 'patio_table',
    labelId: 'Meja Santai',
    labelEn: 'Patio Table',
    category: 'balcony',
    surface: 'floor',
    halfW: 0.44,
    halfD: 0.44,
    height: 0.50,
    rotatable: true,
  },
  balcony_planter: {
    id: 'balcony_planter',
    labelId: 'Tanaman Hias Pagar',
    labelEn: 'Rail Planter',
    category: 'balcony',
    surface: 'floor',
    halfW: 0.48,
    halfD: 0.20,
    height: 0.72,
    rotatable: true,
    pickable: true,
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
  'sofa',
  'coffee_table',
  'tv_cabinet',
  'tv',
  'flower_pot_table',
  'rug',
  'kitchen_set',
  'fridge',
  'water_dispenser',
  'dining_table',
  'dining_chair',
  'toilet',
  'bathroom_sink',
  'bathtub',
  'shower_unit',
  'bath_rack',
  'washing_machine',
  'lounge_chair',
  'patio_table',
  'balcony_planter',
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
  coffee_table: ROOM_BOUNDS.coffeeTableTopY,
  tv_cabinet: ROOM_BOUNDS.tvCabinetTopY,
  patio_table: ROOM_BOUNDS.patioTableTopY,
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

export function createDefaultLivingRoomItems(): PlacedDecorItem[] {
  return [
    { uid: 'lv_rug', id: 'rug', x: -1.25, y: 0, z: 0.05, rotY: 0 },
    { uid: 'lv_sofa', id: 'sofa', x: -1.35, y: 0, z: -0.78, rotY: 0 },
    { uid: 'lv_coffee_table', id: 'coffee_table', x: -1.35, y: 0, z: 0.22, rotY: 0 },
    { uid: 'lv_flower_pot', id: 'flower_pot_table', x: -1.35, y: ROOM_BOUNDS.coffeeTableTopY, z: 0.22, rotY: 0.2 },
    { uid: 'lv_tv_cabinet', id: 'tv_cabinet', x: 2.15, y: 0, z: -0.92, rotY: 0 },
    { uid: 'lv_tv', id: 'tv', x: 2.15, y: ROOM_BOUNDS.tvCabinetTopY, z: -0.92, rotY: 0 },
    { uid: 'lv_plant', id: 'plant', x: -3.25, y: 0, z: -0.75, rotY: 0.4 },
    { uid: 'lv_painting', id: 'painting', x: -2.18, y: 1.92, z: ROOM_BOUNDS.wallZ + 0.04, rotY: 0 },
    { uid: 'lv_wall_clock', id: 'wall_clock', x: 2.15, y: 2.18, z: ROOM_BOUNDS.wallZ + 0.04, rotY: 0 },
  ];
}

export function createDefaultBathroomItems(): PlacedDecorItem[] {
  return [
    { uid: 'ba_shower', id: 'shower_unit', x: -3.12, y: 0, z: -0.74, rotY: 0 },
    { uid: 'ba_rack', id: 'bath_rack', x: -2.18, y: 0, z: -1.04, rotY: 0 },
    { uid: 'ba_bathtub', id: 'bathtub', x: -0.78, y: 0, z: -0.76, rotY: 0 },
    { uid: 'ba_toilet', id: 'toilet', x: 0.78, y: 0, z: -0.88, rotY: 0 },
    { uid: 'ba_sink', id: 'bathroom_sink', x: 2.02, y: 0, z: -0.96, rotY: 0 },
    { uid: 'ba_washer', id: 'washing_machine', x: 3.16, y: 0, z: -0.92, rotY: 0 },
    { uid: 'ba_plant', id: 'kitchen_plant', x: 3.45, y: 0, z: 0.35, rotY: -0.3 },
  ];
}

export function createDefaultBalconyItems(): PlacedDecorItem[] {
  return [
    { uid: 'bk_lounge_l', id: 'lounge_chair', x: -1.48, y: 0, z: 0.06, rotY: Math.PI * 0.86 },
    { uid: 'bk_patio_table', id: 'patio_table', x: 0.0, y: 0, z: 0.04, rotY: 0 },
    { uid: 'bk_flower_pot', id: 'flower_pot_table', x: -0.08, y: ROOM_BOUNDS.patioTableTopY, z: 0.02, rotY: 0.15 },
    { uid: 'bk_lounge_r', id: 'lounge_chair', x: 1.48, y: 0, z: 0.06, rotY: -Math.PI * 0.86 },
    { uid: 'bk_planter_l', id: 'balcony_planter', x: -2.72, y: 0, z: -1.02, rotY: 0 },
    { uid: 'bk_plant_cl', id: 'plant', x: -0.88, y: 0, z: -1.02, rotY: 0.3 },
    { uid: 'bk_plant_cr', id: 'kitchen_plant', x: 0.92, y: 0, z: -1.02, rotY: -0.3 },
    { uid: 'bk_planter_r', id: 'balcony_planter', x: 2.72, y: 0, z: -1.02, rotY: 0 },
  ];
}
