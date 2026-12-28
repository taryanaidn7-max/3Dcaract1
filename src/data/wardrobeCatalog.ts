import type {
  BottomClothingStyleId,
  ClothingConfig,
  ShoeStyleId,
  TopClothingStyleId,
} from '../types/character';

export type WardrobeCategory =
  | 'all'
  | 'mens_street'
  | 'tactical_ninja'
  | 'casual'
  | 'school_formal'
  | 'anime_hero'
  | 'traditional'
  | 'fantasy_armor'
  | 'sport';

export interface WardrobeCategoryMeta {
  id: WardrobeCategory;
  label: string;
}

export const WARDROBE_CATEGORIES: WardrobeCategoryMeta[] = [
  { id: 'all', label: 'Semua' },
  { id: 'mens_street', label: 'Cowok & Street' },
  { id: 'tactical_ninja', label: 'Taktis & Ninja' },
  { id: 'casual', label: 'Kasual' },
  { id: 'school_formal', label: 'Sekolah & Formal' },
  { id: 'anime_hero', label: 'Hero & Anime' },
  { id: 'traditional', label: 'Tradisional' },
  { id: 'fantasy_armor', label: 'Fantasi & Armor' },
  { id: 'sport', label: 'Sport' },
];

export interface OutfitAutoMatch {
  bottomStyle: BottomClothingStyleId;
  shoeStyle: ShoeStyleId;
  topColor: string;
  topAccentColor: string;
  bottomColor: string;
  bottomAccentColor: string;
  shoeColor: string;
  shoeAccentColor: string;
  topLength?: number;
}

export interface TopCatalogItem {
  id: TopClothingStyleId;
  label: string;
  category: Exclude<WardrobeCategory, 'all'>;
  autoMatch: OutfitAutoMatch;
}

export interface BottomCatalogItem {
  id: BottomClothingStyleId;
  label: string;
  category: Exclude<WardrobeCategory, 'all'>;
}

export interface ShoeCatalogItem {
  id: ShoeStyleId;
  label: string;
  category: Exclude<WardrobeCategory, 'all'>;
}

export const TOP_CATALOG_ITEMS: TopCatalogItem[] = [
  // ---- CASUAL & STREET ----
  {
    id: 'tank_top',
    label: 'Tank Top (Ref)',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'short_pants',
      shoeStyle: 'doll_socks',
      topColor: '#eae6e4',
      topAccentColor: '#d2c8c4',
      bottomColor: '#e4dfdc',
      bottomAccentColor: '#ccc5c2',
      shoeColor: '#eae6e4',
      shoeAccentColor: '#d6ceca',
      topLength: 1.0,
    },
  },
  {
    id: 't_shirt',
    label: 'T-Shirt',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'jeans',
      shoeStyle: 'sneakers',
      topColor: '#f0ece8',
      topAccentColor: '#36496b',
      bottomColor: '#3c567a',
      bottomAccentColor: '#293952',
      shoeColor: '#f2f3f6',
      shoeAccentColor: '#36496b',
      topLength: 1.0,
    },
  },
  {
    id: 'polo_shirt',
    label: 'Kaos Polo',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'bermuda_shorts',
      shoeStyle: 'slip_on',
      topColor: '#f2c744',
      topAccentColor: '#ffffff',
      bottomColor: '#334057',
      bottomAccentColor: '#242e3f',
      shoeColor: '#e9ebef',
      shoeAccentColor: '#334057',
      topLength: 1.0,
    },
  },
  {
    id: 'blouse',
    label: 'Blouse',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'skirt',
      shoeStyle: 'wedges_heels',
      topColor: '#f4ecee',
      topAccentColor: '#d48aa0',
      bottomColor: '#483b54',
      bottomAccentColor: '#d48aa0',
      shoeColor: '#4a3644',
      shoeAccentColor: '#e6c8d2',
      topLength: 1.0,
    },
  },
  {
    id: 'sweater',
    label: 'Sweater',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'wide_trousers',
      shoeStyle: 'slip_on',
      topColor: '#8aa395',
      topAccentColor: '#e6e1d6',
      bottomColor: '#3b3c46',
      bottomAccentColor: '#2a2b34',
      shoeColor: '#d9d3c7',
      shoeAccentColor: '#4a4a52',
      topLength: 1.02,
    },
  },
  {
    id: 'hoodie',
    label: 'Hoodie',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'cargo_pants',
      shoeStyle: 'sneakers',
      topColor: '#363c4d',
      topAccentColor: '#e8e9ee',
      bottomColor: '#4f5547',
      bottomAccentColor: '#2f332a',
      shoeColor: '#eef0f4',
      shoeAccentColor: '#2e3340',
      topLength: 1.04,
    },
  },
  {
    id: 'jacket',
    label: 'Jacket',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'jeans',
      shoeStyle: 'boots',
      topColor: '#2d3b52',
      topAccentColor: '#e4e7ec',
      bottomColor: '#394f6e',
      bottomAccentColor: '#222d40',
      shoeColor: '#3c2c24',
      shoeAccentColor: '#1f1816',
      topLength: 1.02,
    },
  },
  {
    id: 'bomber_jacket',
    label: 'Street Bomber',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'cargo_pants',
      shoeStyle: 'basketball_hightops',
      topColor: '#2d4739',
      topAccentColor: '#e8833a',
      bottomColor: '#262930',
      bottomAccentColor: '#454a54',
      shoeColor: '#23262e',
      shoeAccentColor: '#e8833a',
      topLength: 0.98,
    },
  },
  {
    id: 'biker_jacket',
    label: 'Jaket Motor',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'biker_leather_pants',
      shoeStyle: 'combat_boots',
      topColor: '#22232a',
      topAccentColor: '#c9cdd6',
      bottomColor: '#1f2027',
      bottomAccentColor: '#9096a4',
      shoeColor: '#1d1e24',
      shoeAccentColor: '#8d929e',
      topLength: 1.0,
    },
  },
  // ---- NEW COWOK & STREETWEAR ----
  {
    id: 'flannel_shirt',
    label: 'Kemeja Flanel Cowok',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'ripped_jeans',
      shoeStyle: 'high_top_canvas',
      topColor: '#8f252e',
      topAccentColor: '#f0eee9',
      bottomColor: '#364d6e',
      bottomAccentColor: '#223147',
      shoeColor: '#23242b',
      shoeAccentColor: '#f2f3f5',
      topLength: 1.02,
    },
  },
  {
    id: 'denim_jacket',
    label: 'Jaket Denim Cowok',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'ripped_jeans',
      shoeStyle: 'work_leather_boots',
      topColor: '#3a577d',
      topAccentColor: '#ece9e4',
      bottomColor: '#262b36',
      bottomAccentColor: '#5c667a',
      shoeColor: '#69442a',
      shoeAccentColor: '#2b1e16',
      topLength: 1.0,
    },
  },
  {
    id: 'varsity_jacket',
    label: 'Jaket Varsity Cowok',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'cargo_jogger',
      shoeStyle: 'basketball_hightops',
      topColor: '#223b6e',
      topAccentColor: '#f0ece4',
      bottomColor: '#262932',
      bottomAccentColor: '#485060',
      shoeColor: '#f2f3f6',
      shoeAccentColor: '#223b6e',
      topLength: 0.98,
    },
  },
  {
    id: 'trench_coat',
    label: 'Long Trench Coat',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'suit_trousers',
      shoeStyle: 'work_leather_boots',
      topColor: '#a68c6d',
      topAccentColor: '#362d26',
      bottomColor: '#24262e',
      bottomAccentColor: '#3d3630',
      shoeColor: '#2b201c',
      shoeAccentColor: '#523e36',
      topLength: 1.42,
    },
  },
  {
    id: 'techwear_parka',
    label: 'Jaket Techwear',
    category: 'tactical_ninja',
    autoMatch: {
      bottomStyle: 'cargo_jogger',
      shoeStyle: 'tactical_boots',
      topColor: '#1f222a',
      topAccentColor: '#33d4b8',
      bottomColor: '#1b1d24',
      bottomAccentColor: '#33d4b8',
      shoeColor: '#1a1c22',
      shoeAccentColor: '#33d4b8',
      topLength: 1.08,
    },
  },
  {
    id: 'zip_cardigan',
    label: 'Kardigan Cowok',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'chino_pants',
      shoeStyle: 'slip_on',
      topColor: '#4d5766',
      topAccentColor: '#f2f0ec',
      bottomColor: '#b59f84',
      bottomAccentColor: '#695948',
      shoeColor: '#eae7e1',
      shoeAccentColor: '#4d5766',
      topLength: 1.04,
    },
  },
  {
    id: 'muscle_compression',
    label: 'Kaos Gym Fit',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'track_pants',
      shoeStyle: 'sport_shoes',
      topColor: '#262a34',
      topAccentColor: '#d9483b',
      bottomColor: '#1f222b',
      bottomAccentColor: '#d9483b',
      shoeColor: '#242730',
      shoeAccentColor: '#d9483b',
      topLength: 0.98,
    },
  },
  {
    id: 'sleeveless_hoodie',
    label: 'Hoodie Tanpa Lengan',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'denim_shorts',
      shoeStyle: 'high_top_canvas',
      topColor: '#323642',
      topAccentColor: '#e8b642',
      bottomColor: '#3a5478',
      bottomAccentColor: '#263954',
      shoeColor: '#22242c',
      shoeAccentColor: '#f2f2f5',
      topLength: 1.02,
    },
  },
  {
    id: 'street_oversized_tee',
    label: 'Kaos Oversize Street',
    category: 'mens_street',
    autoMatch: {
      bottomStyle: 'cargo_pants',
      shoeStyle: 'high_top_canvas',
      topColor: '#24262e',
      topAccentColor: '#e8683a',
      bottomColor: '#525748',
      bottomAccentColor: '#2c3027',
      shoeColor: '#23252c',
      shoeAccentColor: '#f0f1f4',
      topLength: 1.12,
    },
  },
  // ---- NEW TACTICAL & NINJA ----
  {
    id: 'tactical_vest_shirt',
    label: 'Baju & Rompi Taktis',
    category: 'tactical_ninja',
    autoMatch: {
      bottomStyle: 'tactical_pants',
      shoeStyle: 'tactical_boots',
      topColor: '#343b30',
      topAccentColor: '#23262b',
      bottomColor: '#3b4236',
      bottomAccentColor: '#202329',
      shoeColor: '#232426',
      shoeAccentColor: '#575245',
      topLength: 1.0,
    },
  },
  {
    id: 'ninja_shinobi_gear',
    label: 'Pakaian Ninja Full',
    category: 'tactical_ninja',
    autoMatch: {
      bottomStyle: 'ninja_hakama_pants',
      shoeStyle: 'ninja_tabi',
      topColor: '#1f222e',
      topAccentColor: '#8c2432',
      bottomColor: '#1d202b',
      bottomAccentColor: '#d9d6cf',
      shoeColor: '#1b1d26',
      shoeAccentColor: '#d9d6cf',
      topLength: 1.04,
    },
  },
  {
    id: 'military_commander',
    label: 'Seragam Komandan',
    category: 'tactical_ninja',
    autoMatch: {
      bottomStyle: 'tactical_pants',
      shoeStyle: 'combat_boots',
      topColor: '#263442',
      topAccentColor: '#e0b84c',
      bottomColor: '#212b36',
      bottomAccentColor: '#36271f',
      shoeColor: '#1b1b20',
      shoeAccentColor: '#45434c',
      topLength: 1.08,
    },
  },
  {
    id: 'leather_vest',
    label: 'Rompi / Vest',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'casual_pants',
      shoeStyle: 'boots',
      topColor: '#5c3428',
      topAccentColor: '#ede8e2',
      bottomColor: '#35343c',
      bottomAccentColor: '#5c3428',
      shoeColor: '#472a20',
      shoeAccentColor: '#231714',
      topLength: 1.0,
    },
  },
  {
    id: 'casual_outfit',
    label: 'Casual Outfit',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'casual_pants',
      shoeStyle: 'sneakers',
      topColor: '#4d658a',
      topAccentColor: '#f2f0ec',
      bottomColor: '#b8a58e',
      bottomAccentColor: '#695c4e',
      shoeColor: '#f2f3f5',
      shoeAccentColor: '#4d658a',
      topLength: 1.0,
    },
  },
  {
    id: 'dress',
    label: 'Dress',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'short_pants',
      shoeStyle: 'high_heels',
      topColor: '#d98fa4',
      topAccentColor: '#fff5f7',
      bottomColor: '#f5eef0',
      bottomAccentColor: '#d98fa4',
      shoeColor: '#b85c77',
      shoeAccentColor: '#fff0f4',
      topLength: 1.0,
    },
  },

  // ---- SCHOOL & FORMAL ----
  {
    id: 'school_uniform',
    label: 'Sailor Uniform',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'pleated_skirt',
      shoeStyle: 'loafers_kneesocks',
      topColor: '#f3f2f0',
      topAccentColor: '#24345c',
      bottomColor: '#24345c',
      bottomAccentColor: '#f0f1f4',
      shoeColor: '#382520',
      shoeAccentColor: '#f2f2f5',
      topLength: 1.0,
    },
  },
  {
    id: 'sailor_magical',
    label: 'Magical Sailor',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'frilly_skirt',
      shoeStyle: 'knee_high_boots',
      topColor: '#f8f7fa',
      topAccentColor: '#d63e6c',
      bottomColor: '#2e4d94',
      bottomAccentColor: '#f8f7fa',
      shoeColor: '#d63e6c',
      shoeAccentColor: '#f7d86c',
      topLength: 0.96,
    },
  },
  {
    id: 'gakuran',
    label: 'Gakuran Jepang',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'suit_trousers',
      shoeStyle: 'dress_oxfords',
      topColor: '#1f222b',
      topAccentColor: '#e2bc57',
      bottomColor: '#1f222b',
      bottomAccentColor: '#15171d',
      shoeColor: '#1b1a20',
      shoeAccentColor: '#3a363c',
      topLength: 1.04,
    },
  },
  {
    id: 'academy_blazer',
    label: 'Academy Blazer',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'pleated_skirt',
      shoeStyle: 'school_shoes',
      topColor: '#2b395c',
      topAccentColor: '#a62e44',
      bottomColor: '#522938',
      bottomAccentColor: '#e6dfd8',
      shoeColor: '#36231e',
      shoeAccentColor: '#ececef',
      topLength: 1.02,
    },
  },
  {
    id: 'sweater_vest',
    label: 'Preppy Vest',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'pleated_skirt',
      shoeStyle: 'loafers_kneesocks',
      topColor: '#c9b38f',
      topAccentColor: '#8c2a3c',
      bottomColor: '#384054',
      bottomAccentColor: '#d9d3c7',
      shoeColor: '#3d2820',
      shoeAccentColor: '#f0f0f4',
      topLength: 1.0,
    },
  },
  {
    id: 'dress_shirt',
    label: 'Kemeja Formal',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'suit_trousers',
      shoeStyle: 'dress_oxfords',
      topColor: '#f1f2f5',
      topAccentColor: '#2b4470',
      bottomColor: '#2a2e3a',
      bottomAccentColor: '#1c1f28',
      shoeColor: '#211c1b',
      shoeAccentColor: '#453b38',
      topLength: 1.0,
    },
  },
  {
    id: 'tuxedo_suit',
    label: 'Jas Tuxedo',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'suit_trousers',
      shoeStyle: 'dress_oxfords',
      topColor: '#1e2029',
      topAccentColor: '#a82234',
      bottomColor: '#1e2029',
      bottomAccentColor: '#14151c',
      shoeColor: '#16161b',
      shoeAccentColor: '#383842',
      topLength: 1.06,
    },
  },
  {
    id: 'maid_apron',
    label: 'Maid / Cafe Dress',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'frilly_skirt',
      shoeStyle: 'loafers_kneesocks',
      topColor: '#24252e',
      topAccentColor: '#f7f7fa',
      bottomColor: '#24252e',
      bottomAccentColor: '#f7f7fa',
      shoeColor: '#1e1c22',
      shoeAccentColor: '#f7f7fa',
      topLength: 0.98,
    },
  },
  {
    id: 'lab_coat',
    label: 'Jas Lab / Dokter',
    category: 'school_formal',
    autoMatch: {
      bottomStyle: 'suit_trousers',
      shoeStyle: 'dress_oxfords',
      topColor: '#f2f4f7',
      topAccentColor: '#325a80',
      bottomColor: '#2d323e',
      bottomAccentColor: '#21252e',
      shoeColor: '#232024',
      shoeAccentColor: '#464148',
      topLength: 1.38,
    },
  },

  // ---- ANIME & HERO ----
  {
    id: 'superhero_suit',
    label: 'Superhero Suit',
    category: 'anime_hero',
    autoMatch: {
      bottomStyle: 'hero_tights',
      shoeStyle: 'hero_boots',
      topColor: '#22478f',
      topAccentColor: '#d62e39',
      bottomColor: '#22478f',
      bottomAccentColor: '#f0c43c',
      shoeColor: '#d62e39',
      shoeAccentColor: '#f0c43c',
      topLength: 1.0,
    },
  },
  {
    id: 'saiyan_armor',
    label: 'Battle Armor',
    category: 'anime_hero',
    autoMatch: {
      bottomStyle: 'hero_tights',
      shoeStyle: 'hero_boots',
      topColor: '#f2f3f5',
      topAccentColor: '#d99f2b',
      bottomColor: '#22386e',
      bottomAccentColor: '#d99f2b',
      shoeColor: '#f2f3f5',
      shoeAccentColor: '#d99f2b',
      topLength: 0.98,
    },
  },
  {
    id: 'cyber_plugsuit',
    label: 'Cyber Plugsuit',
    category: 'anime_hero',
    autoMatch: {
      bottomStyle: 'hero_tights',
      shoeStyle: 'hero_boots',
      topColor: '#c92e3a',
      topAccentColor: '#222633',
      bottomColor: '#c92e3a',
      bottomAccentColor: '#2bd4e8',
      shoeColor: '#222633',
      shoeAccentColor: '#2bd4e8',
      topLength: 1.0,
    },
  },
  {
    id: 'scout_cloak',
    label: 'Scout Cloak',
    category: 'anime_hero',
    autoMatch: {
      bottomStyle: 'long_pants',
      shoeStyle: 'knee_high_boots',
      topColor: '#7a5a3a',
      topAccentColor: '#2d573d',
      bottomColor: '#e6e2d8',
      bottomAccentColor: '#4f3828',
      shoeColor: '#472f22',
      shoeAccentColor: '#2a1c15',
      topLength: 0.92,
    },
  },
  {
    id: 'fur_collar_coat',
    label: 'Fur-Collar Coat',
    category: 'anime_hero',
    autoMatch: {
      bottomStyle: 'cargo_pants',
      shoeStyle: 'combat_boots',
      topColor: '#263445',
      topAccentColor: '#dde3e8',
      bottomColor: '#1f242e',
      bottomAccentColor: '#697482',
      shoeColor: '#1f2026',
      shoeAccentColor: '#8d96a6',
      topLength: 1.16,
    },
  },
  {
    id: 'pirate_captain',
    label: 'Pirate Captain',
    category: 'anime_hero',
    autoMatch: {
      bottomStyle: 'long_pants',
      shoeStyle: 'knee_high_boots',
      topColor: '#8f1f2d',
      topAccentColor: '#e5be54',
      bottomColor: '#22242d',
      bottomAccentColor: '#e5be54',
      shoeColor: '#241b1a',
      shoeAccentColor: '#e5be54',
      topLength: 1.24,
    },
  },

  // ---- TRADITIONAL & MARTIAL ----
  {
    id: 'martial_gi',
    label: 'Martial Arts Gi',
    category: 'traditional',
    autoMatch: {
      bottomStyle: 'martial_gi_pants',
      shoeStyle: 'martial_slippers',
      topColor: '#eb6c22',
      topAccentColor: '#1f3670',
      bottomColor: '#eb6c22',
      bottomAccentColor: '#1f3670',
      shoeColor: '#1f3670',
      shoeAccentColor: '#eb6c22',
      topLength: 1.04,
    },
  },
  {
    id: 'kimono_haori',
    label: 'Kimono & Haori',
    category: 'traditional',
    autoMatch: {
      bottomStyle: 'hakama',
      shoeStyle: 'geta_sandals',
      topColor: '#266957',
      topAccentColor: '#1e2128',
      bottomColor: '#1f222a',
      bottomAccentColor: '#c9a653',
      shoeColor: '#8f623d',
      shoeAccentColor: '#f2f0ec',
      topLength: 1.18,
    },
  },
  {
    id: 'kungfu_tang',
    label: 'Kung Fu Tang',
    category: 'traditional',
    autoMatch: {
      bottomStyle: 'martial_gi_pants',
      shoeStyle: 'martial_slippers',
      topColor: '#a8222a',
      topAccentColor: '#e6c056',
      bottomColor: '#1f2026',
      bottomAccentColor: '#e6c056',
      shoeColor: '#1d1e24',
      shoeAccentColor: '#f2f1ed',
      topLength: 1.05,
    },
  },
  {
    id: 'shinobi_vest',
    label: 'Shinobi Ninja',
    category: 'traditional',
    autoMatch: {
      bottomStyle: 'shinobi_pants',
      shoeStyle: 'ninja_tabi',
      topColor: '#3f5741',
      topAccentColor: '#242936',
      bottomColor: '#242936',
      bottomAccentColor: '#e6e3dc',
      shoeColor: '#222633',
      shoeAccentColor: '#e6e3dc',
      topLength: 1.0,
    },
  },
  {
    id: 'miko_robe',
    label: 'Shrine Miko',
    category: 'traditional',
    autoMatch: {
      bottomStyle: 'hakama',
      shoeStyle: 'geta_sandals',
      topColor: '#f7f5f2',
      topAccentColor: '#c92a35',
      bottomColor: '#c92a35',
      bottomAccentColor: '#f7f5f2',
      shoeColor: '#9c6844',
      shoeAccentColor: '#c92a35',
      topLength: 1.02,
    },
  },

  // ---- FANTASY & ARMOR ----
  {
    id: 'samurai_armor',
    label: 'Samurai Armor',
    category: 'fantasy_armor',
    autoMatch: {
      bottomStyle: 'hakama',
      shoeStyle: 'armor_sabatons',
      topColor: '#8c222a',
      topAccentColor: '#d9b24c',
      bottomColor: '#21232d',
      bottomAccentColor: '#d9b24c',
      shoeColor: '#362226',
      shoeAccentColor: '#d9b24c',
      topLength: 1.04,
    },
  },
  {
    id: 'knight_plate',
    label: 'Knight Plate',
    category: 'fantasy_armor',
    autoMatch: {
      bottomStyle: 'armor_greaves_pants',
      shoeStyle: 'armor_sabatons',
      topColor: '#bcc5d1',
      topAccentColor: '#2f4d87',
      bottomColor: '#3d4554',
      bottomAccentColor: '#bcc5d1',
      shoeColor: '#aeb8c6',
      shoeAccentColor: '#2f4d87',
      topLength: 1.06,
    },
  },
  {
    id: 'fantasy_outfit',
    label: 'Fantasy Tunic',
    category: 'fantasy_armor',
    autoMatch: {
      bottomStyle: 'long_skirt',
      shoeStyle: 'knee_high_boots',
      topColor: '#3d2c5a',
      topAccentColor: '#d9b664',
      bottomColor: '#2c2240',
      bottomAccentColor: '#d9b664',
      shoeColor: '#3c2a26',
      shoeAccentColor: '#d9b664',
      topLength: 1.05,
    },
  },

  // ---- SPORT ----
  {
    id: 'basketball_jersey',
    label: 'Jersey Basket',
    category: 'sport',
    autoMatch: {
      bottomStyle: 'basketball_shorts',
      shoeStyle: 'basketball_hightops',
      topColor: '#22479e',
      topAccentColor: '#f5f6fa',
      bottomColor: '#22479e',
      bottomAccentColor: '#f5f6fa',
      shoeColor: '#f2f4f8',
      shoeAccentColor: '#22479e',
      topLength: 1.02,
    },
  },
  {
    id: 'soccer_jersey',
    label: 'Jersey Bola',
    category: 'sport',
    autoMatch: {
      bottomStyle: 'basketball_shorts',
      shoeStyle: 'sport_shoes',
      topColor: '#e8a825',
      topAccentColor: '#1e3c78',
      bottomColor: '#1e3c78',
      bottomAccentColor: '#e8a825',
      shoeColor: '#212530',
      shoeAccentColor: '#e8a825',
      topLength: 1.0,
    },
  },
  {
    id: 'track_jacket',
    label: 'Jaket Training',
    category: 'sport',
    autoMatch: {
      bottomStyle: 'track_pants',
      shoeStyle: 'sport_shoes',
      topColor: '#c92c38',
      topAccentColor: '#f5f6f8',
      bottomColor: '#222630',
      bottomAccentColor: '#f5f6f8',
      shoeColor: '#f2f3f6',
      shoeAccentColor: '#c92c38',
      topLength: 1.0,
    },
  },

  // ---- NONE ----
  {
    id: 'none',
    label: 'Tanpa Baju',
    category: 'casual',
    autoMatch: {
      bottomStyle: 'short_pants',
      shoeStyle: 'barefoot',
      topColor: '#eae6e4',
      topAccentColor: '#d2c8c4',
      bottomColor: '#e4dfdc',
      bottomAccentColor: '#ccc5c2',
      shoeColor: '#eae6e4',
      shoeAccentColor: '#d6ceca',
      topLength: 1.0,
    },
  },
];

export const BOTTOM_CATALOG_ITEMS: BottomCatalogItem[] = [
  // Taktis & Ninja
  { id: 'tactical_pants', label: 'Celana Taktikal', category: 'tactical_ninja' },
  { id: 'cargo_pants', label: 'Celana Kargo', category: 'tactical_ninja' },
  { id: 'cargo_jogger', label: 'Celana Kargo Jogger', category: 'tactical_ninja' },
  { id: 'ninja_hakama_pants', label: 'Celana Ninja Wrap', category: 'tactical_ninja' },
  { id: 'shinobi_pants', label: 'Celana Shinobi', category: 'tactical_ninja' },
  // Cowok & Street
  { id: 'ripped_jeans', label: 'Jeans Dengkul Sobek', category: 'mens_street' },
  { id: 'chino_pants', label: 'Celana Chino Cowok', category: 'mens_street' },
  { id: 'denim_shorts', label: 'Pendek Jeans Sobek', category: 'mens_street' },
  { id: 'biker_leather_pants', label: 'Celana Kulit Motor', category: 'mens_street' },
  // Casual
  { id: 'short_pants', label: 'Short Pants (Ref)', category: 'casual' },
  { id: 'bermuda_shorts', label: 'Celana Tanggung', category: 'casual' },
  { id: 'jeans', label: 'Jeans', category: 'casual' },
  { id: 'wide_trousers', label: 'Celana Wide', category: 'casual' },
  { id: 'long_pants', label: 'Long Pants', category: 'casual' },
  { id: 'casual_pants', label: 'Casual Pants', category: 'casual' },
  { id: 'skirt', label: 'Rok Angin (A-Line)', category: 'casual' },
  // School & Formal
  { id: 'pleated_skirt', label: 'Rok Lipit Angin', category: 'school_formal' },
  { id: 'frilly_skirt', label: 'Rok Renda / Maid', category: 'school_formal' },
  { id: 'suit_trousers', label: 'Celana Bahan Formal', category: 'school_formal' },
  { id: 'long_skirt', label: 'Rok Panjang Angin', category: 'school_formal' },
  // Traditional & Martial
  { id: 'hakama', label: 'Hakama Jepang', category: 'traditional' },
  { id: 'martial_gi_pants', label: 'Celana Gi / Dojo', category: 'traditional' },
  { id: 'kimono_skirt', label: 'Rok Kimono Wrap', category: 'traditional' },
  // Hero & Armor
  { id: 'hero_tights', label: 'Hero / Tech Tights', category: 'anime_hero' },
  { id: 'armor_greaves_pants', label: 'Celana Armor Plate', category: 'fantasy_armor' },
  // Sport
  { id: 'basketball_shorts', label: 'Celana Basket', category: 'sport' },
  { id: 'track_pants', label: 'Celana Training', category: 'sport' },
  // None
  { id: 'none', label: 'Tanpa Celana', category: 'casual' },
];

export const SHOE_CATALOG_ITEMS: ShoeCatalogItem[] = [
  // Taktis & Ninja
  { id: 'tactical_boots', label: 'Boots Taktikal', category: 'tactical_ninja' },
  { id: 'ninja_tabi', label: 'Sepatu Ninja Tabi', category: 'tactical_ninja' },
  { id: 'combat_boots', label: 'Combat Boots', category: 'tactical_ninja' },
  // Cowok & Street
  { id: 'high_top_canvas', label: 'Kanvas High-Top', category: 'mens_street' },
  { id: 'work_leather_boots', label: 'Boots Kulit Cowok', category: 'mens_street' },
  // Casual
  { id: 'doll_socks', label: 'Doll Socks (Ref)', category: 'casual' },
  { id: 'sneakers', label: 'Sneakers', category: 'casual' },
  { id: 'slip_on', label: 'Slip-On', category: 'casual' },
  { id: 'boots', label: 'Boots', category: 'casual' },
  { id: 'sandals', label: 'Sandal Strap', category: 'casual' },
  { id: 'flip_flops', label: 'Sandal Jepit', category: 'casual' },
  { id: 'high_heels', label: 'Hak Tinggi', category: 'casual' },
  { id: 'wedges_heels', label: 'Wedges', category: 'casual' },
  // School & Formal
  { id: 'school_shoes', label: 'School Shoes', category: 'school_formal' },
  { id: 'loafers_kneesocks', label: 'Loafers + Kaos Kaki', category: 'school_formal' },
  { id: 'dress_oxfords', label: 'Pantofel Oxford', category: 'school_formal' },
  // Traditional & Martial
  { id: 'geta_sandals', label: 'Sandal Geta', category: 'traditional' },
  { id: 'martial_slippers', label: 'Sepatu Dojo / Kungfu', category: 'traditional' },
  // Hero & Fantasy Armor
  { id: 'hero_boots', label: 'Hero Knee Boots', category: 'anime_hero' },
  { id: 'knee_high_boots', label: 'Boots Tinggi', category: 'fantasy_armor' },
  { id: 'armor_sabatons', label: 'Sepatu Armor Plate', category: 'fantasy_armor' },
  { id: 'safety_boots', label: 'Sepatu Safety', category: 'casual' },
  // Sport
  { id: 'sport_shoes', label: 'Sepatu Sport', category: 'sport' },
  { id: 'basketball_hightops', label: 'Basket High-Tops', category: 'sport' },
  // Barefoot
  { id: 'barefoot', label: 'Tanpa Alas Kaki', category: 'casual' },
];

const TOP_CATALOG_BY_ID: Record<TopClothingStyleId, TopCatalogItem> = TOP_CATALOG_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TopClothingStyleId, TopCatalogItem>
);

const BOTTOM_LABEL_BY_ID: Record<BottomClothingStyleId, string> = BOTTOM_CATALOG_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<BottomClothingStyleId, string>
);

const SHOE_LABEL_BY_ID: Record<ShoeStyleId, string> = SHOE_CATALOG_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<ShoeStyleId, string>
);

export function getTopCatalogItem(id: TopClothingStyleId): TopCatalogItem | undefined {
  return TOP_CATALOG_BY_ID[id];
}

export function getBottomLabel(id: BottomClothingStyleId): string {
  return BOTTOM_LABEL_BY_ID[id] ?? id;
}

export function getShoeLabel(id: ShoeStyleId): string {
  return SHOE_LABEL_BY_ID[id] ?? id;
}

export function getAutoMatchedClothing(
  prev: ClothingConfig,
  topStyle: TopClothingStyleId,
  options: { autoMatchPieces?: boolean; applyPalette?: boolean } = {}
): ClothingConfig {
  const { autoMatchPieces = true, applyPalette = true } = options;
  const item = TOP_CATALOG_BY_ID[topStyle];
  if (!item || !autoMatchPieces) {
    return { ...prev, topStyle };
  }
  const m = item.autoMatch;
  if (!applyPalette) {
    return {
      ...prev,
      topStyle,
      bottomStyle: m.bottomStyle,
      shoeStyle: m.shoeStyle,
      topLength: m.topLength ?? prev.topLength ?? 1.0,
    };
  }
  return {
    ...prev,
    topStyle,
    bottomStyle: m.bottomStyle,
    shoeStyle: m.shoeStyle,
    topColor: m.topColor,
    topAccentColor: m.topAccentColor,
    bottomColor: m.bottomColor,
    bottomAccentColor: m.bottomAccentColor,
    shoeColor: m.shoeColor,
    shoeAccentColor: m.shoeAccentColor,
    topLength: m.topLength ?? 1.0,
  };
}
