export type BodyTypeId = 'female' | 'male';

export type BodyPresetId =
  | 'standard'
  | 'slim'
  | 'athletic'
  | 'soft'
  | 'tall'
  | 'short'
  | 'custom';

export type EyeStyleId =
  | 'round_anime'
  | 'soft_anime'
  | 'large_natural'
  | 'sparkle'
  | 'cute_lash'
  | 'cat_slit'
  | 'sharp_fierce'
  | 'smug_half'
  | 'narrow'
  | 'sleepy'
  | 'wide_shock'
  | 'spiral_hypno'
  | 'dark_void'
  | 'dot_cute'
  | 'closed'
  | 'happy'
  | 'wink'
  | 'tired_line'
  | 'star_idol'
  | 'long_lash_glam'
  | 'crescent_iris'
  | 'doe_gentle'
  | 'heart_shine'
  | 'doll_big_ring'
  | 'shonen_hero'
  | 'stoic_cool'
  | 'dragon_slit'
  | 'sharp_tsurime'
  | 'crimson_wing'
  | 'serious_glare'
  | 'calm_prince'
  | 'rinne_rings'
  | 'almond_elegant'
  | 'droopy_puppy'
  | 'fierce_beast'
  | 'fox_sly'
  | 'sparkle_galaxy'
  | 'crying_teary'
  | 'spiral_daze'
  | 'cross_spark'
  | 'cyber_hex'
  | 'yandere_blank'
  | 'half_wink_smug'
  | 'classic_shojo';

export type EyeIrisMode = 'doll_reference' | 'anime_glossy' | 'soft_gradient';

export type EyebrowStyleId =
  | 'soft'
  | 'straight'
  | 'curved'
  | 'thin'
  | 'thick'
  | 'angry'
  | 'sad_worried'
  | 'smug_asym'
  | 'short_oval'
  | 'sharp_angled'
  | 'notched'
  | 'feathered'
  | 'furrowed_intense'
  | 'surprised_high'
  | 'winged_flare'
  | 'wedge_block'
  | 'needle_sharp'
  | 'double_split'
  | 'curved_s_wave'
  | 'kinked_cool'
  | 'bushy_rugged'
  | 'upturned_sass'
  | 'high_crescent'
  | 'sketch_lines';

export type NoseStyleId = 'small' | 'large';

export type NoseLineStyleId =
  | 'angle_left'
  | 'angle_right'
  | 'bridge_angle'
  | 'soft_shadow_l'
  | 'dot_minimal'
  | 'button_arc'
  | 'none';

export type MouthStyleId =
  | 'neutral'
  | 'smile'
  | 'happy'
  | 'cat_w'
  | 'cat_open'
  | 'smirk'
  | 'fang_smile'
  | 'vampire_fangs'
  | 'tongue_out'
  | 'grin_teeth'
  | 'sharp_teeth'
  | 'pout'
  | 'full_lips'
  | 'wavy_awkward'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'open'
  | 'soft_line_shadow'
  | 'confident_grin'
  | 'laugh_wide'
  | 'shout_battle'
  | 'side_fang_grin'
  | 'clenched_grit'
  | 'blep_side'
  | 'kiss_pucker'
  | 'glossy_lipstick'
  | 'chew_puffed'
  | 'flat_deadpan'
  | 'tooth_gap_happy';

export type HairFrontStyleId =
  | 'reference_parted'
  | 'straight_blunt'
  | 'wavy_wispy'
  | 'side_swept'
  | 'center_curtain'
  | 'layered_feathered'
  | 'male_spiky'
  | 'male_curtain'
  | 'male_slick_back'
  | 'male_messy_crop'
  | 'male_widow_peak'
  | 'male_emo_sweep'
  | 'male_jagged_shonen'
  | 'male_pompadour_front'
  | 'male_single_strand'
  | 'male_curly_fringe'
  | 'female_hime_blunt'
  | 'female_zigzag_cute'
  | 'female_asym_long'
  | 'male_parted_center'
  | 'male_vegeta_front'
  | 'male_side_part'
  | 'braid_bangs_soft'
  | 'sleek_diagonal_sweep'
  | 'ref_01_buzz_wisps'
  | 'ref_02_center_fluffy_bob'
  | 'ref_03_soft_short_fringe'
  | 'ref_04_swept_up_wisps'
  | 'ref_05_peaked_undercut'
  | 'ref_06_long_left_sweep'
  | 'ref_07_fuzzy_crew'
  | 'ref_08_slick_left_flick'
  | 'ref_09_pompadour_left_swoop'
  | 'ref_10_bowl_micro_fringe'
  | 'ref_11_wild_beast_mane'
  | 'ref_12_curly_forehead_loop'
  | 'ref_13_shaggy_right_sweep'
  | 'ref_14_thick_mushroom_sweep'
  | 'ref_15_asym_side_drape'
  | 'ref_16_fluffy_wild_shonen'
  | 'ref_17_short_spiky_up'
  | 'ref_18_curly_undercut'
  | 'ref_19_classic_crew_square'
  | 'ref_20_spiky_buzz_fringe'
  | 'ref_21_widow_receding'
  | 'ref_22_anime_hero_windswept'
  | 'ref_23_neat_schoolboy_part'
  | 'ref_24_long_curtain_hime'
  | 'ref_25_messy_ahoge_shaggy'
  | 'ref_26_blunt_bowl_bob'
  | 'ref_28_cat_ear_fluffy'
  | 'ref_29_a_line_center_bob'
  | 'ref_30_hime_blunt_bob'
  | 'ref_31_asym_swept_spikes'
  | 'ref_32_layered_swept_short'
  | 'ref_33_spiky_high_bun'
  | 'ref_34_long_layered_feather'
  | 'ref_35_soft_side_part'
  | 'ref_36_curtain_middle_part'
  | 'ref_37_spiky_crown_updo'
  | 'ref_38_elegant_top_bun'
  | 'ref_39_heavy_curtain_bob'
  | 'ref_40_shaggy_ahoge_crop'
  | 'ref_41_dramatic_twintails'
  | 'ref_42_cyan_boy_crop'
  | 'ref_43_side_ponytail_bob'
  | 'ref_44_blonde_shaggy_long'
  | 'ref_45_straight_hime_long'
  | 'ref_46_silky_straight_long'
  | 'ref_47_swept_side_pomp'
  | 'ref_48_blue_leaf_crop'
  | 'ref_49_braided_crown_bun'
  | 'ref_50_airy_low_twintails'
  | 'ref_51_windswept_blonde'
  | 'ref_52_petal_layered_bob'
  | 'ref_53_hime_blunt_flare'
  | 'ref_54_high_topknot_bun'
  | 'ref_55_messy_side_bun'
  | 'ref_56_retro_flip_long'
  | 'ref_57_visor_flame_topknot'
  | 'ref_58_wavy_side_part_long'
  | 'ref_59_center_drape_waves'
  | 'ref_60_soft_bangs_side_braid'
  | 'ref_61_leaf_petal_bob'
  | 'ref_62_high_pony_feathered'
  | 'ref_63_slick_center_tendrils'
  | 'ref_64_tall_waterfall_pony'
  | 'ref_65_dome_bob_micro'
  | 'ref_66_sculpted_cloud_curls'
  | 'ref_67_parted_wavy_short'
  | 'ref_68_tall_beehive_updo'
  | 'ref_69_braided_crown_chignon'
  | 'ref_70_side_swept_low_braid'
  | 'ref_71_puff_bangs_twin_braids'
  | 'ref_72_feathered_low_braid'
  | 'ref_73_sleek_parted_waves'
  | 'ref_74_male_shonen_messy_crop'
  | 'ref_75_male_wild_spiky_shaggy'
  | 'ref_76_male_chunky_side_bangs'
  | 'ref_77_male_slick_back_textured'
  | 'ref_78_male_halfback_mullet'
  | 'ref_79_male_sharp_quiff_fade'
  | 'ref_80_male_middle_part_feathered'
  | 'ref_81_male_windswept_flame_crop'
  | 'ref_82_male_bubble_afro_puff'
  | 'ref_83_male_retro_cowlick_crop'
  | 'ref_84_male_spiky_fade_crest'
  | 'ref_85_male_clean_pompadour_box'
  | 'ref_86_male_ringlet_curl_top'
  | 'ref_87_male_curly_box_fade'
  | 'ref_88_male_messy_spiky_tuft'
  | 'ref_89_soft_scallop_wavy_lob'
  | 'ref_90_retro_flip_lob'
  | 'ref_91_fluffy_bell_bob'
  | 'ref_92_layered_wolf_shag'
  | 'ref_93_high_pony_layered_bangs'
  | 'ref_94_double_space_buns_blunt'
  | 'ref_95_p3_winged_side_pomp'
  | 'ref_96_p3_textured_halfup_shag'
  | 'ref_97_p3_executive_quiff'
  | 'ref_98_p3_side_part_beard'
  | 'ref_99_p3_swept_wave_tendrils'
  | 'ref_100_p3_widow_peak_pomp'
  | 'ref_101_p3_short_crest_taper'
  | 'ref_102_p3_textured_crop_fade'
  | 'ref_103_p3_slick_ribbed_cornrow'
  | 'ref_104_p3_fluffy_retro_shag'
  | 'ref_105_p3_layered_quiff_fade'
  | 'ref_106_p3_halfback_wavy_mullet'
  | 'ref_107_p3_spiky_slick_brushup'
  | 'ref_108_p3_chunky_side_ahoge'
  | 'ref_109_p3_fluffy_retro_perm_lob'
  | 'ref_110_p3_sleek_blunt_part_bob'
  | 'ref_111_p3_ariel_swoop_long'
  | 'ref_112_p3_layered_wispy_long'
  | 'ref_113_p3_soft_shonen_bowl_ahoge'
  | 'ref_114_p3_classic_part_taper'
  | 'ref_115_p3_wild_spiky_anime_hero'
  | 'none';

export type HairSideStyleId =
  | 'reference_drape'
  | 'reference_stray'
  | 'long_straight'
  | 'soft_wavy'
  | 'short_bob'
  | 'layered_cheek'
  | 'male_taper_short'
  | 'male_textured_side'
  | 'female_hime_blocks'
  | 'male_side_flares'
  | 'curly_side_puffs'
  | 'side_braid_strand'
  | 'none';

export type HairBackStyleId =
  | 'reference_long_layered'
  | 'long_straight'
  | 'long_wavy'
  | 'short_bob'
  | 'ponytail'
  | 'twin_tail'
  | 'medium_hair'
  | 'layered_hair'
  | 'side_ponytail'
  | 'twin_bun'
  | 'male_short_taper'
  | 'male_spiky_back'
  | 'male_wolf_cut'
  | 'male_slick_undercut'
  | 'male_wild_spikes'
  | 'male_samurai_tail'
  | 'male_curly_back'
  | 'female_drill_twins'
  | 'female_low_pigtails'
  | 'female_fluffy_bob'
  | 'female_wolf_layered'
  | 'male_vegeta_back'
  | 'braid_single_back'
  | 'braid_twin_back'
  | 'male_braid_tail'
  | 'none';

export type HairTopStyleId =
  | 'reference_smooth'
  | 'voluminous_crown'
  | 'parted_sleek'
  | 'male_short_crop'
  | 'male_spiky_crown'
  | 'male_buzz_cut'
  | 'super_spiky_crown'
  | 'widow_peak_crown'
  | 'mohawk_ridge'
  | 'pompadour_crown'
  | 'afro_cloud'
  | 'flat_top_crown'
  | 'cat_tufts_crown'
  | 'ahoge_crown'
  | 'topknot_bun_crown'
  | 'odango_high_crown'
  | 'vegeta_flame_crown'
  | 'parted_center_crown'
  | 'side_part_crown'
  | 'none';

export type HairAccessoryStyleId =
  | 'hair_bow'
  | 'bunny_ears'
  | 'ribbon'
  | 'cat_ears'
  | 'headband'
  | 'hair_clip'
  | 'hair_pin'
  | 'none';

export type TopClothingStyleId =
  | 'tank_top'
  | 't_shirt'
  | 'dress_shirt'
  | 'polo_shirt'
  | 'blouse'
  | 'sweater'
  | 'hoodie'
  | 'jacket'
  | 'biker_jacket'
  | 'leather_vest'
  | 'dress'
  | 'school_uniform'
  | 'casual_outfit'
  | 'fantasy_outfit'
  | 'gakuran'
  | 'academy_blazer'
  | 'sailor_magical'
  | 'tuxedo_suit'
  | 'sweater_vest'
  | 'maid_apron'
  | 'lab_coat'
  | 'martial_gi'
  | 'kimono_haori'
  | 'kungfu_tang'
  | 'shinobi_vest'
  | 'samurai_armor'
  | 'miko_robe'
  | 'superhero_suit'
  | 'saiyan_armor'
  | 'knight_plate'
  | 'cyber_plugsuit'
  | 'pirate_captain'
  | 'fur_collar_coat'
  | 'scout_cloak'
  | 'basketball_jersey'
  | 'soccer_jersey'
  | 'track_jacket'
  | 'bomber_jacket'
  | 'tactical_vest_shirt'
  | 'ninja_shinobi_gear'
  | 'flannel_shirt'
  | 'denim_jacket'
  | 'varsity_jacket'
  | 'trench_coat'
  | 'techwear_parka'
  | 'zip_cardigan'
  | 'muscle_compression'
  | 'sleeveless_hoodie'
  | 'street_oversized_tee'
  | 'military_commander'
  | 'none';

export type BottomClothingStyleId =
  | 'short_pants'
  | 'bermuda_shorts'
  | 'long_pants'
  | 'jeans'
  | 'cargo_pants'
  | 'track_pants'
  | 'wide_trousers'
  | 'skirt'
  | 'pleated_skirt'
  | 'casual_pants'
  | 'hakama'
  | 'martial_gi_pants'
  | 'shinobi_pants'
  | 'basketball_shorts'
  | 'suit_trousers'
  | 'hero_tights'
  | 'armor_greaves_pants'
  | 'long_skirt'
  | 'frilly_skirt'
  | 'kimono_skirt'
  | 'tactical_pants'
  | 'ripped_jeans'
  | 'cargo_jogger'
  | 'ninja_hakama_pants'
  | 'chino_pants'
  | 'denim_shorts'
  | 'biker_leather_pants'
  | 'none';

export type ShoeStyleId =
  | 'doll_socks'
  | 'boots'
  | 'sneakers'
  | 'sport_shoes'
  | 'slip_on'
  | 'safety_boots'
  | 'high_heels'
  | 'wedges_heels'
  | 'school_shoes'
  | 'sandals'
  | 'flip_flops'
  | 'geta_sandals'
  | 'ninja_tabi'
  | 'martial_slippers'
  | 'armor_sabatons'
  | 'hero_boots'
  | 'basketball_hightops'
  | 'dress_oxfords'
  | 'combat_boots'
  | 'knee_high_boots'
  | 'loafers_kneesocks'
  | 'tactical_boots'
  | 'high_top_canvas'
  | 'work_leather_boots'
  | 'barefoot';

export type TexturePatternId =
  | 'smooth'
  | 'matte_porcelain'
  | 'fabric_weave'
  | 'denim'
  | 'silk_rib'
  | 'hair_strands';

export type AnimationId =
  | 'idle'
  | 'pose_a'
  | 'pose_side_neutral'
  | 'pose_t'
  | 'action_standby'
  | 'pose_cute_tilt'
  | 'pose_hands_behind'
  | 'pose_model'
  | 'pose_cheerful'
  | 'pose_shy'
  | 'pose_curtsy'
  | 'pose_superhero_landing'
  | 'pose_sprint_start'
  | 'pose_martial_guard'
  | 'pose_leap_strike'
  | 'pose_relaxed_sit'
  | 'pose_peace_sign'
  | 'pose_thinking'
  | 'pose_arms_crossed'
  | 'pose_bow'
  | 'pose_salute'
  | 'pose_kneeling'
  | 'pose_fashion_lookback'
  | 'pose_hero_ready'
  | 'pose_custom_joint'
  | 'walking'
  | 'running'
  | 'crouching'
  | 'crouch_walking'
  | 'sitting_floor'
  | 'jumping'
  | 'waving'
  | 'dancing'
  | 'sitting'
  | 'kungfu_combo'
  | 'kungfu_punches'
  | 'kungfu_kick'
  | 'kungfu_crane';

export type JointViewMode = 'overlay' | 'stickman' | 'ghost';

export type ArticulatedJointId =
  | 'Hips'
  | 'Spine'
  | 'Chest'
  | 'UpperChest'
  | 'Neck'
  | 'Head'
  | 'LeftShoulder'
  | 'LeftUpperArm'
  | 'LeftLowerArm'
  | 'LeftHand'
  | 'LeftFingers'
  | 'LeftFingersMid'
  | 'LeftFingersDistal'
  | 'LeftThumb'
  | 'LeftThumbMid'
  | 'RightShoulder'
  | 'RightUpperArm'
  | 'RightLowerArm'
  | 'RightHand'
  | 'RightFingers'
  | 'RightFingersMid'
  | 'RightFingersDistal'
  | 'RightThumb'
  | 'RightThumbMid'
  | 'LeftUpperLeg'
  | 'LeftLowerLeg'
  | 'LeftFoot'
  | 'LeftToe'
  | 'RightUpperLeg'
  | 'RightLowerLeg'
  | 'RightFoot'
  | 'RightToe';

export type JointRotationTuple = [number, number, number];
export type JointPoseOverrides = Partial<Record<ArticulatedJointId, JointRotationTuple>>;

export interface SavedPoseEntry {
  id: string;
  name: string;
  baseAnimationId: AnimationId;
  overrides: JointPoseOverrides;
  hipsOffsetY: number;
  updatedAt: string;
}

export type CameraViewId = 'front' | 'side' | 'back' | 'three_quarter' | 'face';
export type ProjectionMode = 'perspective' | 'orthographic';

export type ModularSlotCategory =
  | 'body'
  | 'head'
  | 'eyes'
  | 'eyebrows'
  | 'nose'
  | 'mouth'
  | 'hair/front'
  | 'hair/side'
  | 'hair/back'
  | 'hair/accessories'
  | 'clothes'
  | 'pants'
  | 'shoes'
  | 'accessories'
  | 'animations';

export type BoneAttachTarget =
  | 'Head'
  | 'Neck'
  | 'UpperChest'
  | 'Chest'
  | 'Spine'
  | 'Hips'
  | 'LeftUpperArm'
  | 'RightUpperArm'
  | 'LeftHand'
  | 'RightHand'
  | 'LeftFoot'
  | 'RightFoot';

export interface BodyProportions {
  headSize: number;      // 0.85 - 1.15
  headWidth: number;     // 0.85 - 1.15
  neckLength: number;    // 0.80 - 1.25
  shoulderWidth: number; // 0.82 - 1.22
  torsoHeight: number;   // 0.85 - 1.20
  waistWidth: number;    // 0.78 - 1.25
  hipWidth: number;      // 0.82 - 1.25
  hipSize: number;       // 0.72 - 1.40 (glute & hip fullness/volume)
  armLength: number;     // 0.85 - 1.20
  armThickness: number;  // 0.80 - 1.25
  handSize: number;      // 0.85 - 1.20
  thighSize: number;     // 0.80 - 1.25
  calfSize: number;      // 0.80 - 1.25
  legLength: number;     // 0.85 - 1.20
  footSize: number;      // 0.85 - 1.20
}

export interface FaceConfig {
  eyeStyle: EyeStyleId;
  eyeIrisMode: EyeIrisMode;
  eyeSize: number;       // 0.75 - 1.30
  eyeSpacing: number;    // 0.80 - 1.25
  eyeHeight: number;     // -0.025 - 0.025
  eyeRotation: number;   // -0.35 - 0.35 (radians)
  eyeColor: string;

  eyebrowStyle: EyebrowStyleId;
  eyebrowSize: number;     // 0.75 - 1.30
  eyebrowSpacing: number;  // 0.80 - 1.25
  eyebrowHeight: number;   // -0.02 - 0.025
  eyebrowRotation: number; // -0.35 - 0.35
  eyebrowColor: string;

  noseStyle: NoseStyleId;
  noseSize: number;          // 0.70 - 1.35
  noseHeight: number;        // -0.02 - 0.02
  noseDepth: number;         // 0.70 - 1.35
  noseLineStyle?: NoseLineStyleId;
  noseLineThickness?: number; // 0.30 - 2.50
  noseLineColor?: string;

  mouthStyle: MouthStyleId;
  mouthSize: number;      // 0.70 - 1.35
  mouthHeight: number;    // -0.02 - 0.02
  mouthColor: string;
}

export interface HairConfig {
  frontStyle: HairFrontStyleId;
  leftSideStyle: HairSideStyleId;
  rightSideStyle: HairSideStyleId;
  backStyle: HairBackStyleId;
  topStyle: HairTopStyleId;
  accessoryStyle: HairAccessoryStyleId;
  accessoryColor: string;
  accessoryScale: number;
  volume: number;         // 0.85 - 1.20
  lengthScale: number;    // 0.75 - 1.25
  offsetX?: number;       // -0.15 - 0.15
  offsetY?: number;       // -0.15 - 0.15
  offsetZ?: number;       // -0.15 - 0.15
}

export interface ClothingConfig {
  topStyle: TopClothingStyleId;
  topColor: string;
  topAccentColor: string;
  topScale: number;
  topLength?: number;

  bottomStyle: BottomClothingStyleId;
  bottomColor: string;
  bottomAccentColor: string;
  bottomScale: number;

  shoeStyle: ShoeStyleId;
  shoeColor: string;
  shoeAccentColor: string;
  shoeScale: number;
}

export interface MaterialSurfaceSettings {
  roughness: number;
  glossiness: number;
  metallic: number;
  texture: TexturePatternId;
  gradientStrength: number;
  highlightIntensity: number;
}

export interface MaterialConfig {
  skinColor: string;
  skinBlushColor: string;
  skinSurface: MaterialSurfaceSettings;

  hairColor: string;
  hairGradientColor: string;
  hairHighlightColor: string;
  hairSurface: MaterialSurfaceSettings;

  clothingSurface: MaterialSurfaceSettings;
  shoeSurface: MaterialSurfaceSettings;
}

export type GLBNormalPatternId =
  | 'smooth'
  | 'hair_strands'
  | 'matte_porcelain'
  | 'fabric_weave'
  | 'denim'
  | 'silk_rib'
  | 'wave_ripples';

export interface CustomGLBMaterialConfig {
  mode: 'original' | 'custom';
  baseColor: string;
  gradientColor: string;
  gradientStrength: number;
  highlightColor: string;
  useOriginalTexture: boolean;
  normalPattern: GLBNormalPatternId;
  normalStrength: number;
  roughness: number;
  glossiness: number;
  metallic: number;
  sheen: number;
  iridescence: number;
  emissiveColor: string;
  emissiveIntensity: number;
  opacity: number;
  doubleSide: boolean;
}

export interface CustomGLBAttachment {
  id: string;
  name: string;
  category: ModularSlotCategory;
  boneTarget: BoneAttachTarget;
  visible: boolean;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  fileSizeBytes: number;
  // Runtime buffer URL or data URL (not persisted if huge, or stored cleanly in memory)
  objectUrl?: string;
  material?: CustomGLBMaterialConfig;
}

export interface CharacterConfig {
  id: string;
  name: string;
  updatedAt: string;
  bodyType: BodyTypeId;
  bodyPreset: BodyPresetId;
  proportions: BodyProportions;
  face: FaceConfig;
  hair: HairConfig;
  clothing: ClothingConfig;
  materials: MaterialConfig;
  visibleModules: {
    head: boolean;
    neck: boolean;
    torso: boolean;
    shoulders: boolean;
    upperArms: boolean;
    lowerArms: boolean;
    hands: boolean;
    hip: boolean;
    upperLegs: boolean;
    lowerLegs: boolean;
    feet: boolean;
  };
}

export interface SavedCharacterEntry {
  id: string;
  name: string;
  updatedAt: string;
  thumbnail?: string;
  config: CharacterConfig;
}

export interface AssetManifestItem {
  id: string;
  name: string;
  category: ModularSlotCategory;
  path: string;
  format: 'procedural-glb' | 'imported-glb';
  boneTarget: BoneAttachTarget;
  description: string;
  styleKey?: string;
}
