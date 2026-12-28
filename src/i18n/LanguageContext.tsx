import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ArticulatedJointId } from '../types/character';
import { WardrobeCategory } from '../data/wardrobeCatalog';

export type Language = 'id' | 'en';

const LANG_STORAGE_KEY = 'atelier_doll_3d_lang_v1';

const JOINT_LABELS: Record<ArticulatedJointId, { en: string; id: string }> = {
  Hips: { en: 'Pelvis / Hips', id: 'Pinggul / Pelvis' },
  Spine: { en: 'Waist / Spine', id: 'Pinggang / Tulang Belakang' },
  Chest: { en: 'Lower Chest', id: 'Dada Bawah' },
  UpperChest: { en: 'Upper Chest', id: 'Dada Atas' },
  Neck: { en: 'Neck Base', id: 'Pangkal Leher' },
  Head: { en: 'Head Pivot', id: 'Kepala' },

  LeftShoulder: { en: 'L Clavicle', id: 'Selangka Kiri' },
  LeftUpperArm: { en: 'L Shoulder', id: 'Bahu Kiri' },
  LeftLowerArm: { en: 'L Elbow', id: 'Siku Kiri' },
  LeftHand: { en: 'L Wrist', id: 'Pergelangan Kiri' },
  LeftFingers: { en: 'L Fingers Base (MCP)', id: 'Pangkal 4 Jari Kiri' },
  LeftFingersMid: { en: 'L Fingers Mid (PIP)', id: 'Ruas Tengah 4 Jari Kiri' },
  LeftFingersDistal: { en: 'L Fingers Tip (DIP)', id: 'Ruas Ujung 4 Jari Kiri' },
  LeftThumb: { en: 'L Thumb Base', id: 'Pangkal Ibu Jari Kiri' },
  LeftThumbMid: { en: 'L Thumb Mid (IP)', id: 'Ruas Tengah Ibu Jari Kiri' },

  RightShoulder: { en: 'R Clavicle', id: 'Selangka Kanan' },
  RightUpperArm: { en: 'R Shoulder', id: 'Bahu Kanan' },
  RightLowerArm: { en: 'R Elbow', id: 'Siku Kanan' },
  RightHand: { en: 'R Wrist', id: 'Pergelangan Kanan' },
  RightFingers: { en: 'R Fingers Base (MCP)', id: 'Pangkal 4 Jari Kanan' },
  RightFingersMid: { en: 'R Fingers Mid (PIP)', id: 'Ruas Tengah 4 Jari Kanan' },
  RightFingersDistal: { en: 'R Fingers Tip (DIP)', id: 'Ruas Ujung 4 Jari Kanan' },
  RightThumb: { en: 'R Thumb Base', id: 'Pangkal Ibu Jari Kanan' },
  RightThumbMid: { en: 'R Thumb Mid (IP)', id: 'Ruas Tengah Ibu Jari Kanan' },

  LeftUpperLeg: { en: 'L Hip Ball', id: 'Pangkal Paha Kiri' },
  LeftLowerLeg: { en: 'L Knee Hinge', id: 'Lutut Kiri' },
  LeftFoot: { en: 'L Ankle', id: 'Pergelangan Kaki Kiri' },
  LeftToe: { en: 'L Toe Hinge', id: 'Ujung Jari Kaki Kiri' },

  RightUpperLeg: { en: 'R Hip Ball', id: 'Pangkal Paha Kanan' },
  RightLowerLeg: { en: 'R Knee Hinge', id: 'Lutut Kanan' },
  RightFoot: { en: 'R Ankle', id: 'Pergelangan Kaki Kanan' },
  RightToe: { en: 'R Toe Hinge', id: 'Ujung Jari Kaki Kanan' },
};

const WARDROBE_CATEGORY_LABELS: Record<WardrobeCategory, { en: string; id: string }> = {
  all: { en: 'All', id: 'Semua' },
  mens_street: { en: 'Mens & Street', id: 'Cowok & Street' },
  tactical_ninja: { en: 'Tactical & Ninja', id: 'Taktis & Ninja' },
  casual: { en: 'Casual', id: 'Kasual' },
  school_formal: { en: 'School & Formal', id: 'Sekolah & Formal' },
  anime_hero: { en: 'Hero & Anime', id: 'Hero & Anime' },
  traditional: { en: 'Traditional', id: 'Tradisional' },
  fantasy_armor: { en: 'Fantasy & Armor', id: 'Fantasi & Armor' },
  sport: { en: 'Sport', id: 'Sport' },
};

const WARDROBE_ITEM_LABELS: Record<string, { en: string; id: string }> = {
  // Tops
  tshirt: { en: 'Classic T-Shirt', id: 'Kaos Klasik' },
  tank_top: { en: 'Tank Top', id: 'Tank Top' },
  crop_top: { en: 'Crop Top', id: 'Crop Top' },
  hoodie: { en: 'Cozy Hoodie', id: 'Hoodie Kasual' },
  cardigan: { en: 'Knit Cardigan', id: 'Kardigan Rajut' },
  sweater: { en: 'Sweater', id: 'Sweater' },
  jacket: { en: 'Street Jacket', id: 'Jaket Street' },
  dress: { en: 'Pleated Dress', id: 'Gaun Lipit' },
  school_uniform: { en: 'Sailor Uniform', id: 'Seragam Sailor' },
  dress_shirt: { en: 'Dress Shirt & Tie', id: 'Kemeja & Dasi' },
  polo_shirt: { en: 'Polo Shirt', id: 'Kaos Polo' },
  gakuran: { en: 'Gakuran Uniform', id: 'Seragam Gakuran' },
  academy_blazer: { en: 'Academy Blazer', id: 'Blazer Akademi' },
  sailor_magical: { en: 'Magical Sailor', id: 'Sailor Magis' },
  tuxedo_suit: { en: 'Tuxedo Suit', id: 'Jas Tuksedo' },
  sweater_vest: { en: 'Sweater Vest', id: 'Rompi Rajut' },
  maid_apron: { en: 'Maid Apron', id: 'Baju Maid' },
  lab_coat: { en: 'Lab Coat', id: 'Jas Lab' },
  martial_gi: { en: 'Martial Arts Gi', id: 'Baju Bela Diri Gi' },
  kimono_haori: { en: 'Kimono Haori', id: 'Kimono Haori' },
  kungfu_tang: { en: 'Kung Fu Tang Suit', id: 'Baju Kung Fu Tang' },
  shinobi_vest: { en: 'Shinobi Flak Vest', id: 'Rompi Shinobi' },
  miko_robe: { en: 'Miko Shrine Robe', id: 'Jubah Miko' },
  superhero_suit: { en: 'Superhero Suit', id: 'Kostum Superhero' },
  saiyan_armor: { en: 'Battle Armor', id: 'Armor Petarung' },
  knight_plate: { en: 'Knight Plate Armor', id: 'Armor Ksatria' },
  cyber_plugsuit: { en: 'Cyber Plugsuit', id: 'Plugsuit Siber' },
  pirate_captain: { en: 'Pirate Captain Coat', id: 'Mantel Bajak Laut' },
  fur_collar_coat: { en: 'Fur Collar Coat', id: 'Mantel Kerah Bulu' },
  scout_cloak: { en: 'Scout Cloak', id: 'Jubah Pengintai' },
  basketball_jersey: { en: 'Basketball Jersey', id: 'Jersey Basket' },
  soccer_jersey: { en: 'Soccer Jersey', id: 'Jersey Sepak Bola' },
  track_jacket: { en: 'Track Jacket', id: 'Jaket Olahraga' },
  bomber_jacket: { en: 'Bomber Jacket', id: 'Jaket Bomber' },
  tactical_vest_shirt: { en: 'Tactical Ops Vest', id: 'Rompi Taktikal' },
  ninja_shinobi_gear: { en: 'Full Ninja Suit', id: 'Pakaian Ninja Full' },
  flannel_shirt: { en: 'Open Flannel Shirt', id: 'Kemeja Flanel' },
  denim_jacket: { en: 'Denim Jacket', id: 'Jaket Denim' },
  varsity_jacket: { en: 'Varsity Jacket', id: 'Jaket Varsity' },
  trench_coat: { en: 'Trench Coat', id: 'Mantel Trench' },
  techwear_parka: { en: 'Techwear Parka', id: 'Parka Techwear' },
  zip_cardigan: { en: 'Zip Cardigan', id: 'Kardigan Resleting' },
  sleeveless_hoodie: { en: 'Sleeveless Hoodie', id: 'Hoodie Tanpa Lengan' },
  street_oversized_tee: { en: 'Oversized Street Tee', id: 'Kaos Oversize' },
  military_commander: { en: 'Commander Coat', id: 'Seragam Komandan' },
  // Bottoms
  shorts: { en: 'Short Pants', id: 'Celana Pendek' },
  jeans: { en: 'Classic Jeans', id: 'Jeans Klasik' },
  pants: { en: 'Straight Pants', id: 'Celana Panjang' },
  skirt: { en: 'A-Line Skirt', id: 'Rok A-Line' },
  pleated_skirt: { en: 'Pleated Skirt', id: 'Rok Lipit' },
  leggings: { en: 'Leggings', id: 'Legging' },
  slacks: { en: 'Dress Slacks', id: 'Celana Bahan Formal' },
  long_skirt: { en: 'Long Skirt', id: 'Rok Panjang' },
  frilly_skirt: { en: 'Frilly Skirt', id: 'Rok Renda' },
  hakama_pants: { en: 'Hakama Pants', id: 'Celana Hakama' },
  martial_pants: { en: 'Martial Arts Pants', id: 'Celana Bela Diri' },
  kimono_skirt: { en: 'Kimono Skirt', id: 'Rok Kimono' },
  armor_greaves: { en: 'Armor Greaves', id: 'Pelindung Kaki Armor' },
  plugsuit_legs: { en: 'Cyber Suit Legs', id: 'Celana Plugsuit' },
  sport_shorts: { en: 'Sport Shorts', id: 'Celana Olahraga' },
  track_pants: { en: 'Track Pants', id: 'Celana Training' },
  cargo_pants: { en: 'Cargo Pants', id: 'Celana Cargo' },
  tactical_pants: { en: 'Tactical Pants', id: 'Celana Taktikal' },
  ripped_knee_jeans: { en: 'Ripped Knee Jeans', id: 'Celana Dengkul Sobek' },
  ninja_pants: { en: 'Ninja Shinobi Pants', id: 'Celana Ninja' },
  jogger_pants: { en: 'Jogger Pants', id: 'Celana Jogger' },
  chino_pants: { en: 'Chino Pants', id: 'Celana Chino' },
  baggy_street_pants: { en: 'Baggy Street Pants', id: 'Celana Baggy Street' },
  // Shoes
  sneakers: { en: 'Sneakers', id: 'Sepatu Sneakers' },
  school_shoes: { en: 'School Loafers', id: 'Sepatu Sekolah' },
  boots: { en: 'Classic Boots', id: 'Sepatu Bot' },
  heels: { en: 'Heels', id: 'Sepatu Hak' },
  sandals: { en: 'Sandals', id: 'Sandal' },
  ankle_boots: { en: 'Ankle Boots', id: 'Bot Mata Kaki' },
  mary_janes: { en: 'Mary Janes', id: 'Sepatu Mary Jane' },
  dress_oxfords: { en: 'Dress Oxfords', id: 'Sepatu Pantofel' },
  combat_boots: { en: 'Combat Boots', id: 'Sepatu Bot Tempur' },
  knee_boots: { en: 'Knee-High Boots', id: 'Bot Setinggi Lutut' },
  shinobi_sandals: { en: 'Shinobi Sandals', id: 'Sandal Shinobi' },
  geta_sandals: { en: 'Geta Sandals', id: 'Sandal Geta' },
  kungfu_shoes: { en: 'Kung Fu Shoes', id: 'Sepatu Kung Fu' },
  armor_boots: { en: 'Knight Armor Boots', id: 'Bot Armor Ksatria' },
  cyber_boots: { en: 'Cyber Boots', id: 'Bot Siber' },
  high_top_sneakers: { en: 'High-Top Sneakers', id: 'Sneakers High-Top' },
  running_shoes: { en: 'Running Shoes', id: 'Sepatu Lari' },
  tactical_boots: { en: 'Tactical Boots', id: 'Bot Taktikal' },
  ninja_tabi_boots: { en: 'Ninja Tabi Boots', id: 'Bot Tabi Ninja' },
  chunky_street_sneakers: { en: 'Chunky Sneakers', id: 'Sneakers Chunky' },
  work_boots: { en: 'Work Boots', id: 'Sepatu Bot Kerja' },
  none: { en: 'None', id: 'Tidak Ada' },
};

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (en: string, id: string) => string;
  jointLabel: (id: ArticulatedJointId) => string;
  wardrobeCategoryLabel: (cat: WardrobeCategory) => string;
  wardrobeItemLabel: (id: string, fallback: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'id';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(loadInitialLanguage);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'id' ? 'en' : 'id');
  }, [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback((en: string, id: string) => (lang === 'id' ? id : en), [lang]);

  const jointLabel = useCallback(
    (id: ArticulatedJointId) => {
      const entry = JOINT_LABELS[id];
      return entry ? entry[lang] : id;
    },
    [lang],
  );

  const wardrobeCategoryLabel = useCallback(
    (cat: WardrobeCategory) => {
      const entry = WARDROBE_CATEGORY_LABELS[cat];
      return entry ? entry[lang] : cat;
    },
    [lang],
  );

  const wardrobeItemLabel = useCallback(
    (id: string, fallback: string) => {
      const entry = WARDROBE_ITEM_LABELS[id];
      return entry ? entry[lang] : fallback;
    },
    [lang],
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        jointLabel,
        wardrobeCategoryLabel,
        wardrobeItemLabel,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
