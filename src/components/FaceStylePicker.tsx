import React from 'react';
import {
  EyebrowStyleId,
  EyeStyleId,
  MouthStyleId,
  NoseLineStyleId,
  NoseStyleId,
} from '../types/character';

interface TileOption<T extends string> {
  id: T;
  label: string;
}

const EYE_OPTIONS: TileOption<EyeStyleId>[] = [
  { id: 'round_anime', label: 'Round' },
  { id: 'soft_anime', label: 'Soft' },
  { id: 'large_natural', label: 'Large' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'star_idol', label: 'Star Idol' },
  { id: 'cute_lash', label: 'Cute Lash' },
  { id: 'long_lash_glam', label: 'Glam Lash' },
  { id: 'crescent_iris', label: 'Crescent' },
  { id: 'doe_gentle', label: 'Doe Gentle' },
  { id: 'heart_shine', label: 'Heart Shine' },
  { id: 'doll_big_ring', label: 'Doll Ring' },
  { id: 'cat_slit', label: 'Cat Slit' },
  { id: 'shonen_hero', label: 'Shonen Hero' },
  { id: 'stoic_cool', label: 'Stoic Cool' },
  { id: 'dragon_slit', label: 'Dragon Slit' },
  { id: 'sharp_tsurime', label: 'Tsurime' },
  { id: 'crimson_wing', label: 'Winged Edge' },
  { id: 'serious_glare', label: 'Serious' },
  { id: 'calm_prince', label: 'Calm Prince' },
  { id: 'sharp_fierce', label: 'Fierce' },
  { id: 'smug_half', label: 'Smug Half' },
  { id: 'narrow', label: 'Narrow' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'wide_shock', label: 'Wide Shock' },
  { id: 'rinne_rings', label: 'Rinne Ring' },
  { id: 'spiral_hypno', label: 'Spiral' },
  { id: 'dark_void', label: 'Dark Void' },
  { id: 'dot_cute', label: 'Gloss Dot' },
  { id: 'closed', label: 'Closed' },
  { id: 'happy', label: 'Happy Arc' },
  { id: 'wink', label: 'Wink' },
  { id: 'half_wink_smug', label: 'Smug Wink' },
  { id: 'tired_line', label: 'Deadpan' },
  { id: 'almond_elegant', label: 'Almond Glam' },
  { id: 'droopy_puppy', label: 'Puppy Tareme' },
  { id: 'classic_shojo', label: 'Shojo Spark' },
  { id: 'sparkle_galaxy', label: 'Galaxy Star' },
  { id: 'crying_teary', label: 'Teary Eyes' },
  { id: 'fox_sly', label: 'Fox Sly' },
  { id: 'fierce_beast', label: 'Beast Slit' },
  { id: 'cross_spark', label: 'Cross Spark' },
  { id: 'cyber_hex', label: 'Cyber Hex' },
  { id: 'spiral_daze', label: 'Dizzy Spiral' },
  { id: 'yandere_blank', label: 'Blank Stare' },
];

const EYEBROW_OPTIONS: TileOption<EyebrowStyleId>[] = [
  { id: 'soft', label: 'Soft (Ref)' },
  { id: 'straight', label: 'Straight' },
  { id: 'curved', label: 'Arched' },
  { id: 'thin', label: 'Thin' },
  { id: 'thick', label: 'Thick' },
  { id: 'angry', label: 'Angry' },
  { id: 'sad_worried', label: 'Worried' },
  { id: 'smug_asym', label: 'Smug' },
  { id: 'short_oval', label: 'Short Pill' },
  { id: 'sharp_angled', label: 'Sharp Peak' },
  { id: 'notched', label: 'Notched' },
  { id: 'feathered', label: 'Feathered' },
  { id: 'furrowed_intense', label: 'Intense' },
  { id: 'surprised_high', label: 'Surprised' },
  { id: 'winged_flare', label: 'Winged' },
  { id: 'wedge_block', label: 'Wedge' },
  { id: 'needle_sharp', label: 'Needle' },
  { id: 'double_split', label: 'Double Split' },
  { id: 'curved_s_wave', label: 'S-Wave' },
  { id: 'kinked_cool', label: 'Kinked' },
  { id: 'bushy_rugged', label: 'Bushy' },
  { id: 'upturned_sass', label: 'Upturned' },
  { id: 'high_crescent', label: 'Crescent' },
  { id: 'sketch_lines', label: 'Sketch' },
];

const NOSE_OPTIONS: TileOption<NoseStyleId>[] = [
  { id: 'small', label: 'Small' },
  { id: 'large', label: 'Large' },
];

const NOSE_LINE_OPTIONS: TileOption<NoseLineStyleId>[] = [
  { id: 'angle_left', label: 'Garis <' },
  { id: 'angle_right', label: 'Garis >' },
  { id: 'bridge_angle', label: 'Bridge <' },
  { id: 'soft_shadow_l', label: 'Soft L' },
  { id: 'dot_minimal', label: 'Dot Tip' },
  { id: 'button_arc', label: 'Button Arc' },
  { id: 'none', label: 'Tanpa Garis' },
];

const MOUTH_OPTIONS: TileOption<MouthStyleId>[] = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'soft_line_shadow', label: 'Soft Line' },
  { id: 'smile', label: 'Smile' },
  { id: 'happy', label: 'Happy' },
  { id: 'confident_grin', label: 'Hero Grin' },
  { id: 'laugh_wide', label: 'Wide Laugh' },
  { id: 'shout_battle', label: 'Battle Shout' },
  { id: 'cat_w', label: 'Cat :3' },
  { id: 'cat_open', label: 'Cat Open' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'fang_smile', label: 'Cute Fang' },
  { id: 'side_fang_grin', label: 'Side Fang' },
  { id: 'vampire_fangs', label: 'Twin Fangs' },
  { id: 'tongue_out', label: 'Blep :P' },
  { id: 'blep_side', label: 'Side Blep' },
  { id: 'grin_teeth', label: 'Big Grin' },
  { id: 'clenched_grit', label: 'Grit Teeth' },
  { id: 'sharp_teeth', label: 'Shark Grin' },
  { id: 'tooth_gap_happy', label: 'Cheeky Grin' },
  { id: 'pout', label: 'Pout' },
  { id: 'chew_puffed', label: 'Puffed Chew' },
  { id: 'kiss_pucker', label: 'Kiss' },
  { id: 'full_lips', label: 'Full Lips' },
  { id: 'glossy_lipstick', label: 'Glossy Lip' },
  { id: 'wavy_awkward', label: 'Wavy ~' },
  { id: 'flat_deadpan', label: 'Deadpan' },
  { id: 'sad', label: 'Sad' },
  { id: 'angry', label: 'Angry' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'open', label: 'Open' },
];

function EyeIcon({ id, color }: { id: EyeStyleId; color: string }) {
  const stroke = '#2c222a';
  if (id === 'closed') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 15 Q24 25 40 15" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'happy') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 21 Q24 9 40 21" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'tired_line') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <line x1="9" y1="16" x2="39" y2="16" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'wink') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="14" cy="17" rx="7.5" ry="8.5" fill="#fff" stroke={stroke} strokeWidth="2" />
        <circle cx="14" cy="17" r="4.8" fill={color} />
        <circle cx="12" cy="14.5" r="1.8" fill="#fff" />
        <path d="M27 19 Q34 11 41 19" fill="none" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'dot_cute') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="16" rx="9" ry="10.5" fill="#231b24" />
        <circle cx="21" cy="13" r="3" fill="#fff" />
        <circle cx="27" cy="19" r="1.2" fill="#fff" />
      </svg>
    );
  }
  if (id === 'dark_void') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="14" ry="10" fill="#17131d" stroke={stroke} strokeWidth="2.2" />
        <circle cx="24" cy="17" r="6.5" fill={color} />
        <circle cx="24" cy="17" r="2.6" fill="#120e16" />
        <circle cx="21.5" cy="14.5" r="2" fill="#fff" />
      </svg>
    );
  }
  if (id === 'spiral_hypno') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="14" ry="10" fill="#fff" stroke={stroke} strokeWidth="2.2" />
        <circle cx="24" cy="17" r="8.2" fill={color} fillOpacity="0.35" stroke={stroke} strokeWidth="1.5" />
        <circle cx="24" cy="17" r="5.2" fill="none" stroke={stroke} strokeWidth="1.4" />
        <circle cx="24" cy="17" r="2.2" fill={stroke} />
      </svg>
    );
  }
  if (id === 'cat_slit') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 18 Q24 8 41 13 Q37 25 22 25 Q10 24 8 18 Z" fill="#fff" stroke={stroke} strokeWidth="2.2" />
        <circle cx="24" cy="17" r="6.8" fill={color} />
        <ellipse cx="24" cy="17" rx="1.6" ry="5.6" fill="#1b141d" />
        <circle cx="21" cy="14.5" r="1.8" fill="#fff" />
        <path d="M7 17 Q24 7 43 11" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'sharp_fierce' || id === 'smug_half') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 14 L40 13 Q36 24 23 24 Q11 24 8 14 Z" fill="#fff" stroke={stroke} strokeWidth="2" />
        <circle cx="24" cy="18" r="5.5" fill={color} />
        <circle cx="24" cy="18" r="2.3" fill="#1c1620" />
        <circle cx="21.5" cy="16" r="1.5" fill="#fff" />
        <line x1="6" y1="13" x2="42" y2={id === 'sharp_fierce' ? '11' : '13'} stroke={stroke} strokeWidth="3.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'wide_shock') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="16" rx="12" ry="12" fill="#fff" stroke={stroke} strokeWidth="2.2" />
        <circle cx="24" cy="16" r="4.5" fill={color} stroke={stroke} strokeWidth="1.2" />
        <circle cx="24" cy="16" r="1.8" fill="#18141c" />
        <circle cx="22" cy="14" r="1.2" fill="#fff" />
      </svg>
    );
  }

  if (id === 'star_idol') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.5" ry="11" fill="#fff" />
        <circle cx="24" cy="17" r="7.8" fill={color} />
        <path d="M24 10.5 L25.6 15.2 L30.2 16.8 L25.6 18.4 L24 23 L22.4 18.4 L17.8 16.8 L22.4 15.2 Z" fill="#fffbe6" />
        <path d="M10 17 Q24 4 38 17" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'long_lash_glam') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 18 Q24 7 40 16 Q35 26 23 26 Q11 25 8 18 Z" fill="#fff" />
        <circle cx="24" cy="17.5" r="6.8" fill={color} />
        <circle cx="24" cy="17.5" r="2.8" fill="#1a1420" />
        <circle cx="21" cy="15" r="2" fill="#fff" />
        <path d="M7 17 Q24 5 42 13" fill="none" stroke={stroke} strokeWidth="3.6" strokeLinecap="round" />
        <line x1="36" y1="11" x2="43" y2="6" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
        <line x1="38" y1="15" x2="44" y2="12" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'crescent_iris') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.5" ry="10.2" fill="#fff" />
        <circle cx="24" cy="17" r="7.4" fill={color} />
        <circle cx="24" cy="16" r="3" fill="#1b1522" />
        <path d="M19 20 Q24 23.5 29 20" fill="none" stroke="#fff7d6" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="21" cy="13.5" r="1.8" fill="#fff" />
        <path d="M10 17 Q24 5 38 17" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'doe_gentle') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.8" ry="11.2" fill="#fff" />
        <circle cx="24" cy="17.5" r="8" fill={color} />
        <circle cx="24" cy="17.5" r="3.4" fill="#1d1624" />
        <circle cx="20.5" cy="14" r="2.4" fill="#fff" />
        <circle cx="27" cy="20.5" r="1.2" fill="#fff" />
        <path d="M10 18 Q24 5 39 19" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'heart_shine') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.5" ry="10.8" fill="#fff" />
        <circle cx="24" cy="17" r="7.6" fill={color} />
        <path d="M24 20.5 C20.5 18 19.5 14.5 21.8 14 C23 13.8 24 15 24 15.8 C24 15 25 13.8 26.2 14 C28.5 14.5 27.5 18 24 20.5 Z" fill="#ffd9e8" />
        <path d="M10 17 Q24 4.5 38 17" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'doll_big_ring') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.5" ry="11.2" fill="#fff" />
        <circle cx="24" cy="17" r="8.2" fill={color} stroke="#1a1322" strokeWidth="1.6" />
        <circle cx="24" cy="17" r="5" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.2" />
        <circle cx="24" cy="17" r="2.8" fill="#1a1322" />
        <circle cx="20.5" cy="13.5" r="2.2" fill="#fff" />
        <path d="M10 17 Q24 4 38 17" fill="none" stroke={stroke} strokeWidth="3.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'shonen_hero') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M9 13 L39 11 L37 24 L12 24 Z" fill="#fff" stroke={stroke} strokeWidth="1.8" />
        <circle cx="24" cy="18" r="5.6" fill={color} />
        <circle cx="24" cy="18" r="2.4" fill="#18131d" />
        <circle cx="21.5" cy="15.5" r="1.6" fill="#fff" />
        <path d="M7 13 L41 10" fill="none" stroke={stroke} strokeWidth="3.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'stoic_cool') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 14 L40 14 Q36 23 24 23 Q12 23 8 14 Z" fill="#fff" stroke={stroke} strokeWidth="1.8" />
        <circle cx="24" cy="18" r="4.8" fill={color} />
        <circle cx="24" cy="18" r="2.1" fill="#18131d" />
        <circle cx="22" cy="16.2" r="1.2" fill="#fff" />
        <line x1="6" y1="14" x2="42" y2="14" stroke={stroke} strokeWidth="3.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'dragon_slit') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M7 19 Q22 9 41 11 Q36 24 21 24 Q10 24 7 19 Z" fill="#fff" stroke={stroke} strokeWidth="2" />
        <circle cx="24" cy="17.5" r="6.2" fill={color} />
        <path d="M24 12 L25.6 17.5 L24 23 L22.4 17.5 Z" fill="#140f19" />
        <circle cx="21.5" cy="15" r="1.4" fill="#fff" />
        <path d="M6 18 Q23 7 43 10" fill="none" stroke={stroke} strokeWidth="3.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'sharp_tsurime') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 18 L40 10 L36 23 L13 24 Z" fill="#fff" stroke={stroke} strokeWidth="1.8" />
        <circle cx="24" cy="17.5" r="5.4" fill={color} />
        <circle cx="24" cy="17.5" r="2.2" fill="#18131d" />
        <circle cx="21.5" cy="15.5" r="1.5" fill="#fff" />
        <path d="M7 18 L42 9" fill="none" stroke={stroke} strokeWidth="3.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'crimson_wing') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M6 13 L15 22 L38 20 L40 12 Z" fill="#fff" stroke={stroke} strokeWidth="1.8" />
        <circle cx="24" cy="17" r="5.4" fill={color} />
        <circle cx="24" cy="17" r="2.2" fill="#18131d" />
        <path d="M5 11 L15 21 L41 12" fill="none" stroke="#d9534f" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M7 12 L41 11" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'serious_glare') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M9 12 L39 16 L36 24 L11 23 Z" fill="#fff" stroke={stroke} strokeWidth="1.8" />
        <circle cx="24" cy="18.5" r="4.6" fill={color} />
        <circle cx="24" cy="18.5" r="2" fill="#16111c" />
        <line x1="7" y1="11" x2="41" y2="16" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'calm_prince') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 16 Q24 10 40 15 Q36 24 24 24 Q12 24 8 16 Z" fill="#fff" stroke={stroke} strokeWidth="1.8" />
        <circle cx="24" cy="18" r="5.6" fill={color} />
        <circle cx="24" cy="18" r="2.3" fill="#1a1521" />
        <circle cx="21.5" cy="15.8" r="1.5" fill="#fff" />
        <path d="M7 16 Q24 9 41 14" fill="none" stroke={stroke} strokeWidth="3.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'rinne_rings') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="13.5" ry="9.5" fill="#eee6f7" stroke={stroke} strokeWidth="2" />
        <circle cx="24" cy="17" r="7.5" fill="none" stroke={color} strokeWidth="1.4" />
        <circle cx="24" cy="17" r="4.8" fill="none" stroke={color} strokeWidth="1.4" />
        <circle cx="24" cy="17" r="2.1" fill={stroke} />
      </svg>
    );
  }
  if (id === 'almond_elegant') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M7 18 Q24 7 41 14 Q36 24 23 24 Q11 24 7 18 Z" fill="#fff" stroke={stroke} strokeWidth="1.9" />
        <circle cx="24" cy="17" r="6.4" fill={color} />
        <circle cx="24" cy="17" r="2.6" fill="#18131e" />
        <circle cx="21" cy="14.5" r="1.8" fill="#fff" />
        <path d="M6 17 Q24 6 43 11" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'droopy_puppy') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M9 15 Q24 6 40 20 Q35 27 23 26 Q11 25 9 15 Z" fill="#fff" stroke={stroke} strokeWidth="1.9" />
        <circle cx="24" cy="18" r="7.4" fill={color} />
        <circle cx="24" cy="18" r="3.1" fill="#1b1521" />
        <circle cx="20.5" cy="14.5" r="2.3" fill="#fff" />
        <circle cx="27" cy="21" r="1.2" fill="#fff" />
        <path d="M8 14 Q24 5 41 19" fill="none" stroke={stroke} strokeWidth="3.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'fierce_beast') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M7 16 L41 10 L37 23 L12 24 Z" fill="#fff" stroke={stroke} strokeWidth="2" />
        <circle cx="24" cy="17.5" r="6.0" fill={color} />
        <path d="M24 11.5 L25.4 17.5 L24 23.5 L22.6 17.5 Z" fill="#120d16" />
        <path d="M6 15 L42 9" fill="none" stroke={stroke} strokeWidth="3.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'fox_sly') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M7 19 Q24 12 41 11 Q35 21 23 22 Q12 22 7 19 Z" fill="#fff" stroke={stroke} strokeWidth="1.9" />
        <circle cx="24" cy="17" r="4.6" fill={color} />
        <circle cx="24" cy="17" r="2.0" fill="#18131d" />
        <path d="M6 19 Q24 11 42 9" fill="none" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'sparkle_galaxy') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="13" ry="11" fill="#fff" />
        <circle cx="24" cy="17" r="8.2" fill={color} />
        <circle cx="24" cy="17" r="3.8" fill="#1a1230" />
        <path d="M20 12 L21 14 L23 15 L21 16 L20 18 L19 16 L17 15 L19 14 Z" fill="#fff" />
        <circle cx="28" cy="14" r="1.4" fill="#ffe89e" />
        <circle cx="26.5" cy="21" r="1.2" fill="#e0f4ff" />
        <path d="M10 17 Q24 4 38 17" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'crying_teary') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.5" ry="10.8" fill="#fff" />
        <circle cx="24" cy="17" r="7.5" fill={color} />
        <circle cx="24" cy="17" r="3" fill="#1c1623" />
        <circle cx="20.5" cy="14" r="2.2" fill="#fff" />
        <path d="M13 23 Q24 27 35 23" fill="none" stroke="#9ad8ff" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M10 17 Q24 5 38 17" fill="none" stroke={stroke} strokeWidth="3.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'spiral_daze') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="16.5" rx="12.5" ry="11" fill="#fff" stroke={stroke} strokeWidth="2.1" />
        <path d="M24 16.5 m-1 0 a1.5 1.5 0 1 1 3 0 a3.5 3.5 0 1 1 -7 0 a6 6 0 1 1 12 0" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'cross_spark') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 15 L40 12 L37 24 L11 24 Z" fill="#fff" stroke={stroke} strokeWidth="1.9" />
        <circle cx="24" cy="18" r="6.4" fill={color} />
        <line x1="24" y1="12.5" x2="24" y2="23.5" stroke="#fff9d6" strokeWidth="2" strokeLinecap="round" />
        <line x1="18.5" y1="18" x2="29.5" y2="18" stroke="#fff9d6" strokeWidth="2" strokeLinecap="round" />
        <path d="M7 14 L41 11" fill="none" stroke={stroke} strokeWidth="3.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'cyber_hex') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M8 15 L40 13 L37 23 L11 23 Z" fill="#171b24" stroke={stroke} strokeWidth="2" />
        <polygon points="24,11.5 29.5,14.8 29.5,20.8 24,24 18.5,20.8 18.5,14.8" fill="none" stroke={color} strokeWidth="1.9" />
        <circle cx="24" cy="17.8" r="2.2" fill={color} />
      </svg>
    );
  }
  if (id === 'yandere_blank') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.5" ry="10.8" fill="#ece8f0" stroke={stroke} strokeWidth="2" />
        <circle cx="24" cy="18" r="6.8" fill={color} fillOpacity="0.65" />
        <circle cx="24" cy="18" r="1.8" fill="#140f18" />
        <path d="M10 14 Q24 8 38 14" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'half_wink_smug') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <path d="M6 14 L22 14 Q20 22 14 22 Q8 22 6 14 Z" fill="#fff" stroke={stroke} strokeWidth="1.9" />
        <circle cx="14" cy="18" r="4.0" fill={color} />
        <line x1="5" y1="14" x2="23" y2="13" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        <path d="M27 16 L41 12 L30 21" fill="none" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'classic_shojo') {
    return (
      <svg viewBox="0 0 48 32" className="w-10 h-6">
        <ellipse cx="24" cy="17" rx="12.5" ry="11.5" fill="#fff" />
        <circle cx="24" cy="17.5" r="8.2" fill={color} />
        <circle cx="24" cy="17.5" r="3.4" fill="#1c1524" />
        <circle cx="20" cy="13.5" r="2.7" fill="#fff" />
        <circle cx="28" cy="14" r="1.3" fill="#fff" />
        <circle cx="26.5" cy="21" r="1.5" fill="#fff" />
        <path d="M9 17 Q24 3.5 39 17" fill="none" stroke={stroke} strokeWidth="3.3" strokeLinecap="round" />
      </svg>
    );
  }

  const ry = id === 'narrow' ? 6.5 : id === 'sleepy' ? 7.8 : id === 'large_natural' || id === 'sparkle' ? 11.2 : 10;
  const rx = id === 'narrow' || id === 'soft_anime' ? 13.5 : 12.2;
  return (
    <svg viewBox="0 0 48 32" className="w-10 h-6">
      <ellipse cx="24" cy="17" rx={rx} ry={ry} fill="#fff" />
      <circle cx="24" cy="17" r={Math.min(7.5, ry * 0.72)} fill={color} />
      <circle cx="24" cy="17" r={Math.min(3.2, ry * 0.3)} fill="#1d1722" />
      {id === 'sparkle' ? (
        <path d="M24 11 L25.5 15 L29.5 16.5 L25.5 18 L24 22 L22.5 18 L18.5 16.5 L22.5 15 Z" fill="#fffbe0" />
      ) : (
        <circle cx="21" cy="14" r="2.2" fill="#fff" />
      )}
      <path d={`M${24 - rx - 1} ${17} Q24 ${17 - ry - 2} ${24 + rx + 1} ${17}`} fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" />
      {id === 'cute_lash' && (
        <>
          <line x1="33" y1="10" x2="37" y2="6" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="36" y1="13" x2="41" y2="10" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="28" y1="7" x2="30" y2="3" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function BrowIcon({ id, color }: { id: EyebrowStyleId; color: string }) {
  const c = color || '#45353d';
  switch (id) {
    case 'straight':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <line x1="8" y1="12" x2="40" y2="12" stroke={c} strokeWidth="3.8" strokeLinecap="round" />
        </svg>
      );
    case 'curved':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 16 Q22 4 40 15" fill="none" stroke={c} strokeWidth="3.4" strokeLinecap="round" />
        </svg>
      );
    case 'thin':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 14 Q24 8 40 14" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'thick':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 14 Q24 8 40 14" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" />
        </svg>
      );
    case 'angry':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 8 L40 17" fill="none" stroke={c} strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'sad_worried':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 17 Q24 12 40 7" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'smug_asym':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M5 14 L21 13" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M27 12 Q35 4 43 11" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'short_oval':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <line x1="17" y1="12" x2="31" y2="12" stroke={c} strokeWidth="5.4" strokeLinecap="round" />
        </svg>
      );
    case 'sharp_angled':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 15 L29 7 L41 15" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'notched':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 14 Q18 9 27 10" fill="none" stroke={c} strokeWidth="4" strokeLinecap="round" />
          <path d="M33 11 L40 14" fill="none" stroke={c} strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      );
    case 'feathered':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M9 13 Q24 8 39 13" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M12 16 Q24 11 36 15" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M15 9 Q26 6 38 10" fill="none" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'furrowed_intense':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 6 L40 18" fill="none" stroke={c} strokeWidth="5.8" strokeLinecap="round" />
        </svg>
      );
    case 'surprised_high':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M10 18 Q24 2 38 18" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'winged_flare':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 14 L28 9 L41 6 L34 14 L8 16 Z" fill={c} />
        </svg>
      );
    case 'wedge_block':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 10 L38 8 L40 16 L8 15 Z" fill={c} />
        </svg>
      );
    case 'needle_sharp':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M7 15 L41 9 L26 14 Z" fill={c} />
        </svg>
      );
    case 'double_split':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 13 Q20 8 30 10 L40 8" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M28 11 L39 16" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'curved_s_wave':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 15 Q18 6 28 13 Q35 17 41 11" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'kinked_cool':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 13 L31 8 L40 15" fill="none" stroke={c} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bushy_rugged':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 13 L14 8 L20 11 L27 7 L34 11 L40 9 L38 16 L9 16 Z" fill={c} />
        </svg>
      );
    case 'upturned_sass':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 16 Q24 14 40 7" fill="none" stroke={c} strokeWidth="3.4" strokeLinecap="round" />
        </svg>
      );
    case 'high_crescent':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M9 17 Q24 4 39 16 Q24 9 9 17 Z" fill={c} />
        </svg>
      );
    case 'sketch_lines':
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 14 L38 11" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" />
          <path d="M12 10 L36 8" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M10 17 L34 15" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'soft':
    default:
      return (
        <svg viewBox="0 0 48 24" className="w-10 h-5">
          <path d="M8 14 Q24 7 40 14" fill="none" stroke={c} strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
  }
}

function NoseIcon({ id }: { id: NoseStyleId }) {
  const c = '#5c403e';
  const fill = '#ecc0b4';
  if (id === 'large') {
    return (
      <svg viewBox="0 0 44 28" className="w-10 h-6">
        <path
          d="M19 4 L11 18 Q10 21 14 21 L25 20"
          fill={fill}
          stroke={c}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 44 28" className="w-10 h-6">
      <path
        d="M22 9 L18 16.5 Q18 18.5 21 18.5 L25 18"
        fill={fill}
        stroke={c}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NoseLineIcon({ id, color }: { id: NoseLineStyleId; color: string }) {
  const c = color || '#6d4a44';
  switch (id) {
    case 'angle_left':
      return (
        <svg viewBox="0 0 44 28" className="w-10 h-6">
          <path d="M25 6 L17 15.5 L25 21" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'angle_right':
      return (
        <svg viewBox="0 0 44 28" className="w-10 h-6">
          <path d="M19 6 L27 15.5 L19 21" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bridge_angle':
      return (
        <svg viewBox="0 0 44 28" className="w-10 h-6">
          <path d="M24 3 L17 16 L24 22" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 3 L20 15" fill="none" stroke={c} strokeOpacity="0.35" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'soft_shadow_l':
      return (
        <svg viewBox="0 0 44 28" className="w-10 h-6">
          <path d="M23 7 Q20 14 19 18 Q20 20.5 25 20" fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'dot_minimal':
      return (
        <svg viewBox="0 0 44 28" className="w-10 h-6">
          <path d="M23 11 L20 17" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="19.5" r="1.4" fill={c} />
        </svg>
      );
    case 'button_arc':
      return (
        <svg viewBox="0 0 44 28" className="w-10 h-6">
          <path d="M16 17 Q22 22 28 17" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="19" cy="18.5" r="1.2" fill={c} />
          <circle cx="25" cy="18.5" r="1.2" fill={c} />
        </svg>
      );
    case 'none':
    default:
      return (
        <svg viewBox="0 0 44 28" className="w-10 h-6">
          <line x1="14" y1="14" x2="30" y2="14" stroke="#b0b5c4" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
        </svg>
      );
  }
}

function MouthIcon({ id, color }: { id: MouthStyleId; color: string }) {
  const c = color || '#8f4f4c';
  switch (id) {
    case 'neutral':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <line x1="14" y1="13" x2="34" y2="13" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'smile':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 10 Q24 21 37 10" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'happy':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 8 Q24 10 37 8 Q34 22 24 22 Q14 22 11 8 Z" fill="#d96b73" stroke={c} strokeWidth="2.2" />
          <rect x="15" y="9" width="18" height="3.2" rx="1" fill="#fff" />
        </svg>
      );
    case 'cat_w':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M10 11 Q17 20 24 12 Q31 20 38 11" fill="none" stroke={c} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'cat_open':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 10 Q17 15 24 10 Q31 15 37 10 Q34 22 24 22 Q14 22 11 10 Z" fill="#d96b73" stroke={c} strokeWidth="2.2" />
        </svg>
      );
    case 'smirk':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M12 16 Q25 16 37 8" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'fang_smile':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 11 Q24 20 37 11" fill="none" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M29 14 L31.5 21 L34 13" fill="#fff" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'vampire_fangs':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 12 Q24 14 37 12" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M14 13 L16.5 20 L19 13" fill="#fff" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M29 13 L31.5 20 L34 13" fill="#fff" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'tongue_out':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M17 11 Q24 25 31 11 Z" fill="#f07582" stroke={c} strokeWidth="2" />
          <line x1="24" y1="12" x2="24" y2="19" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
          <line x1="11" y1="11" x2="37" y2="11" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'grin_teeth':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M9 9 Q24 11 39 9 Q36 21 24 21 Q12 21 9 9 Z" fill="#fff" stroke={c} strokeWidth="2.2" />
          <line x1="17" y1="10" x2="17" y2="19" stroke={c} strokeWidth="1.3" />
          <line x1="24" y1="10" x2="24" y2="20" stroke={c} strokeWidth="1.3" />
          <line x1="31" y1="10" x2="31" y2="19" stroke={c} strokeWidth="1.3" />
        </svg>
      );
    case 'sharp_teeth':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M9 9 Q24 11 39 9 Q36 21 24 21 Q12 21 9 9 Z" fill="#d96b73" stroke={c} strokeWidth="2" />
          <path d="M11 10 L15 17 L19 10 L24 18 L29 10 L33 17 L37 10" fill="#fff" stroke={c} strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case 'pout':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M15 15 Q20 9 24 12 Q28 9 33 15" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M19 19 Q24 21 29 19" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'full_lips':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M10 13 Q18 6 24 10 Q30 6 38 13 Q30 22 24 22 Q18 22 10 13 Z" fill="#e67e88" stroke={c} strokeWidth="1.8" />
          <line x1="13" y1="13.5" x2="35" y2="13.5" stroke={c} strokeWidth="1.4" />
        </svg>
      );
    case 'wavy_awkward':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M10 14 Q16 9 21 14 Q26 19 31 14 Q35 10 38 14" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'sad':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M12 18 Q24 8 36 18" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'angry':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 17 L19 11 L29 11 L37 17" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'surprised':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <ellipse cx="24" cy="13" rx="5.5" ry="7.2" fill="#d96b73" stroke={c} strokeWidth="2.4" />
        </svg>
      );
    case 'soft_line_shadow':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M13 12 Q24 15 35 12" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M19 18 Q24 20 29 18" fill="none" stroke={c} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'confident_grin':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M10 13 Q24 12 38 7 Q35 20 24 20 Q13 20 10 13 Z" fill="#fff" stroke={c} strokeWidth="2.2" />
        </svg>
      );
    case 'laugh_wide':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M8 7 Q24 9 40 7 Q38 23 24 23 Q10 23 8 7 Z" fill="#d96b73" stroke={c} strokeWidth="2.1" />
          <path d="M11 8 Q24 10 37 8 L35 12 L13 12 Z" fill="#fff" />
        </svg>
      );
    case 'shout_battle':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 9 Q24 5 37 9 L39 20 Q24 23 9 20 Z" fill="#c94f5d" stroke={c} strokeWidth="2.2" />
          <path d="M13 10 L35 10 L34 13 L14 13 Z" fill="#fff" />
        </svg>
      );
    case 'side_fang_grin':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 15 Q24 18 37 9" fill="none" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M30 13 L33 20 L35.5 11" fill="#fff" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'clenched_grit':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <rect x="10" y="9" width="28" height="9" rx="3" fill="#fff" stroke={c} strokeWidth="2.2" />
          <line x1="11" y1="13.5" x2="37" y2="13.5" stroke={c} strokeWidth="1.4" />
          <line x1="19" y1="9" x2="19" y2="18" stroke={c} strokeWidth="1.2" />
          <line x1="29" y1="9" x2="29" y2="18" stroke={c} strokeWidth="1.2" />
        </svg>
      );
    case 'blep_side':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M11 12 Q24 17 37 11" fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M26 13 Q31 24 35 12 Z" fill="#f07582" stroke={c} strokeWidth="1.8" />
        </svg>
      );
    case 'kiss_pucker':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M18 11 Q24 7 30 11 Q26 14 30 17 Q24 21 18 17 Q22 14 18 11 Z" fill="#e67e88" stroke={c} strokeWidth="1.8" />
        </svg>
      );
    case 'glossy_lipstick':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M9 13 Q18 5 24 10 Q30 5 39 13 Q30 22 24 22 Q18 22 9 13 Z" fill="#d94f68" stroke={c} strokeWidth="1.7" />
          <ellipse cx="21" cy="17.5" rx="4.5" ry="1.5" fill="#fff" fillOpacity="0.7" />
        </svg>
      );
    case 'chew_puffed':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M16 14 Q24 10 32 14" fill="none" stroke={c} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M11 10 Q8 14 11 18" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M37 10 Q40 14 37 18" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'flat_deadpan':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <line x1="11" y1="14" x2="37" y2="14" stroke={c} strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'tooth_gap_happy':
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <path d="M10 9 Q24 11 38 9 Q35 22 24 22 Q13 22 10 9 Z" fill="#d96b73" stroke={c} strokeWidth="2.1" />
          <rect x="14" y="10" width="8.5" height="4.2" rx="1" fill="#fff" />
          <rect x="25.5" y="10" width="8.5" height="4.2" rx="1" fill="#fff" />
        </svg>
      );
    case 'open':
    default:
      return (
        <svg viewBox="0 0 48 26" className="w-10 h-5">
          <ellipse cx="24" cy="13" rx="9" ry="6.2" fill="#d96b73" stroke={c} strokeWidth="2.4" />
        </svg>
      );
  }
}

function VisualTileGrid<T extends string>({
  options,
  value,
  onChange,
  renderIcon,
  columns = 3,
}: {
  options: TileOption<T>[];
  value: T;
  onChange: (val: T) => void;
  renderIcon: (id: T) => React.ReactNode;
  columns?: 2 | 3;
}) {
  return (
    <div className={`grid ${columns === 2 ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5`}>
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            title={opt.label}
            className={`flex flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-2 transition-colors ${
              active
                ? 'border-[#332e4d] bg-[#d8d5e8] text-[#1f222e] shadow-[inset_0_0_0_1px_#332e4d]'
                : 'border-[#c8d0de] bg-[#eceff4] text-[#454a5c] hover:border-[#a7b2c7] hover:bg-[#dfe4ee]'
            }`}
          >
            <div className="flex items-center justify-center">{renderIcon(opt.id)}</div>
            <span className="text-[10px] font-medium leading-tight truncate max-w-full">
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function EyeStyleGrid({
  value,
  color,
  onChange,
}: {
  value: EyeStyleId;
  color: string;
  onChange: (val: EyeStyleId) => void;
}) {
  return (
    <VisualTileGrid
      options={EYE_OPTIONS}
      value={value}
      onChange={onChange}
      renderIcon={(id) => <EyeIcon id={id} color={color} />}
    />
  );
}

export function EyebrowStyleGrid({
  value,
  color,
  onChange,
}: {
  value: EyebrowStyleId;
  color: string;
  onChange: (val: EyebrowStyleId) => void;
}) {
  return (
    <VisualTileGrid
      options={EYEBROW_OPTIONS}
      value={value}
      onChange={onChange}
      renderIcon={(id) => <BrowIcon id={id} color={color} />}
    />
  );
}

export function NoseStyleGrid({
  value,
  onChange,
}: {
  value: NoseStyleId;
  onChange: (val: NoseStyleId) => void;
}) {
  return (
    <VisualTileGrid
      columns={2}
      options={NOSE_OPTIONS}
      value={value}
      onChange={onChange}
      renderIcon={(id) => <NoseIcon id={id} />}
    />
  );
}

export function NoseLineStyleGrid({
  value,
  color,
  onChange,
}: {
  value: NoseLineStyleId;
  color: string;
  onChange: (val: NoseLineStyleId) => void;
}) {
  return (
    <VisualTileGrid
      columns={3}
      options={NOSE_LINE_OPTIONS}
      value={value}
      onChange={onChange}
      renderIcon={(id) => <NoseLineIcon id={id} color={color} />}
    />
  );
}

export function MouthStyleGrid({
  value,
  color,
  onChange,
}: {
  value: MouthStyleId;
  color: string;
  onChange: (val: MouthStyleId) => void;
}) {
  return (
    <VisualTileGrid
      options={MOUTH_OPTIONS}
      value={value}
      onChange={onChange}
      renderIcon={(id) => <MouthIcon id={id} color={color} />}
    />
  );
}
