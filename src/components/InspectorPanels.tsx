import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Package,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AnimationId,
  ArticulatedJointId,
  AssetManifestItem,
  BodyPresetId,
  BodyProportions,
  BodyTypeId,
  BoneAttachTarget,
  BottomClothingStyleId,
  CharacterConfig,
  CustomGLBAttachment,
  EyebrowStyleId,
  EyeIrisMode,
  EyeStyleId,
  HairAccessoryStyleId,
  HairBackStyleId,
  HairFrontStyleId,
  HairSideStyleId,
  HairTopStyleId,
  JointPoseOverrides,
  JointRotationTuple,
  JointViewMode,
  MaterialSurfaceSettings,
  ModularSlotCategory,
  MouthStyleId,
  NoseStyleId,
  SavedCharacterEntry,
  SavedPoseEntry,
  ShoeStyleId,
  TexturePatternId,
  TopClothingStyleId,
} from '../types/character';
import {
  BOTTOM_CATALOG_ITEMS,
  getAutoMatchedClothing,
  getBottomLabel,
  getShoeLabel,
  SHOE_CATALOG_ITEMS,
  TOP_CATALOG_ITEMS,
  WARDROBE_CATEGORIES,
  WardrobeCategory,
} from '../data/wardrobeCatalog';
import {
  BODY_PRESETS,
  BUILTIN_ASSET_MANIFEST,
  createMaleReferenceCharacter,
  createReferenceCharacter,
  HAIR_FULL_PRESETS,
  HAIR_SWATCHES,
  SKIN_SWATCHES,
  STANDARD_PROPORTIONS,
  STARTER_CHARACTER_PRESETS,
} from '../data/presets';
import {
  ColorField,
  JogPositionPad,
  OptionGrid,
  SectionTitle,
  SegmentedSubTabs,
  SliderRow,
} from './StudioControls';
import { getDefaultGLBOffset } from '../engine/exporters';
import {
  EyebrowStyleGrid,
  EyeStyleGrid,
  MouthStyleGrid,
  NoseLineStyleGrid,
  NoseStyleGrid,
} from './FaceStylePicker';
import { GLBMaterialEditor } from './GLBMaterialEditor';
import { JointPoseControls } from './JointPoseControls';
import { useLanguage } from '../i18n/LanguageContext';

/* ============================================================================
 * 1. BODY & FACE INSPECTOR PANEL
 * ========================================================================== */
interface BodyFacePanelProps {
  config: CharacterConfig;
  animationId: AnimationId;
  onSelectAnimation: (id: AnimationId) => void;
  onChange: (updater: (prev: CharacterConfig) => CharacterConfig) => void;
  onFocusFace: () => void;
  onFocusFullBody: () => void;
  showJointView: boolean;
  onToggleJointView: (show: boolean) => void;
  jointViewMode: JointViewMode;
  onChangeJointViewMode: (mode: JointViewMode) => void;
  enableJointGizmo: boolean;
  onToggleJointGizmo: (enabled: boolean) => void;
  selectedJoint: ArticulatedJointId | null;
  onSelectJoint: (joint: ArticulatedJointId | null) => void;
  jointOverrides: JointPoseOverrides;
  onUpdateJointOverride: (joint: ArticulatedJointId, rot: JointRotationTuple) => void;
  onResetJoint: (joint: ArticulatedJointId) => void;
  onResetAllJoints: () => void;
  hipsOffsetY: number;
  onChangeHipsOffsetY: (offset: number) => void;
  savedPoses: SavedPoseEntry[];
  activeSavedPoseId: string | null;
  onSaveNewPose: (name: string) => void;
  onUpdateSavedPose: (id: string) => void;
  onLoadSavedPose: (entry: SavedPoseEntry) => void;
  onRenameSavedPose: (id: string, name: string) => void;
  onDuplicateSavedPose: (id: string) => void;
  onDeleteSavedPose: (id: string) => void;
  onStartNewPose: () => void;
  onExportPoses: () => void;
  onImportPoses: (file: File) => void;
  requestedSubTab?: 'body' | 'face' | 'poses' | 'modules' | null;
  onClearRequestedSubTab?: () => void;
}

export function BodyFacePanel({
  config,
  animationId,
  onSelectAnimation,
  onChange,
  onFocusFace,
  onFocusFullBody,
  showJointView,
  onToggleJointView,
  jointViewMode,
  onChangeJointViewMode,
  enableJointGizmo,
  onToggleJointGizmo,
  selectedJoint,
  onSelectJoint,
  jointOverrides,
  onUpdateJointOverride,
  onResetJoint,
  onResetAllJoints,
  hipsOffsetY,
  onChangeHipsOffsetY,
  savedPoses,
  activeSavedPoseId,
  onSaveNewPose,
  onUpdateSavedPose,
  onLoadSavedPose,
  onRenameSavedPose,
  onDuplicateSavedPose,
  onDeleteSavedPose,
  onStartNewPose,
  onExportPoses,
  onImportPoses,
  requestedSubTab,
  onClearRequestedSubTab,
}: BodyFacePanelProps) {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState<'body' | 'face' | 'poses' | 'modules'>('body');
  const [facePart, setFacePart] = useState<'eyes' | 'eyebrows' | 'nose' | 'mouth'>('eyes');

  React.useEffect(() => {
    if (requestedSubTab) {
      setSubTab(requestedSubTab);
      onClearRequestedSubTab?.();
    }
  }, [requestedSubTab, onClearRequestedSubTab]);

  const updateProp = (key: keyof BodyProportions, value: number) => {
    onChange((prev) => ({
      ...prev,
      bodyPreset: 'custom',
      proportions: { ...prev.proportions, [key]: value },
    }));
  };

  const applyBodyPreset = (preset: BodyPresetId) => {
    if (preset === 'custom') {
      onChange((prev) => ({ ...prev, bodyPreset: 'custom' }));
      return;
    }
    onChange((prev) => ({
      ...prev,
      bodyPreset: preset,
      proportions: { ...BODY_PRESETS[preset] },
    }));
  };

  const proportionSliders: Array<{ key: keyof BodyProportions; label: string; min: number; max: number }> = [
    { key: 'headSize', label: t('Head Size', 'Ukuran Kepala'), min: 0.85, max: 1.15 },
    { key: 'headWidth', label: t('Head Width', 'Lebar Kepala'), min: 0.85, max: 1.15 },
    { key: 'neckLength', label: t('Neck Length', 'Panjang Leher'), min: 0.65, max: 1.25 },
    { key: 'shoulderWidth', label: t('Shoulder Width', 'Lebar Bahu'), min: 0.82, max: 1.22 },
    { key: 'torsoHeight', label: t('Torso Height', 'Tinggi Badan'), min: 0.85, max: 1.20 },
    { key: 'waistWidth', label: t('Waist Width', 'Lebar Pinggang'), min: 0.78, max: 1.25 },
    { key: 'hipWidth', label: t('Hip Width', 'Lebar Pinggul'), min: 0.82, max: 1.25 },
    { key: 'hipSize', label: t('Hip Size (Fullness)', 'Volume Pinggul'), min: 0.72, max: 1.40 },
    { key: 'armLength', label: t('Arm Length', 'Panjang Lengan'), min: 0.85, max: 1.20 },
    { key: 'armThickness', label: t('Arm Thickness', 'Tebal Lengan'), min: 0.80, max: 1.25 },
    { key: 'handSize', label: t('Hand Size', 'Ukuran Tangan'), min: 0.85, max: 1.20 },
    { key: 'thighSize', label: t('Thigh Size', 'Ukuran Paha'), min: 0.80, max: 1.25 },
    { key: 'calfSize', label: t('Calf Size', 'Ukuran Betis'), min: 0.80, max: 1.25 },
    { key: 'legLength', label: t('Leg Length', 'Panjang Kaki'), min: 0.85, max: 1.20 },
    { key: 'footSize', label: t('Foot Size', 'Ukuran Telapak'), min: 0.85, max: 1.20 },
  ];

  const moduleList: Array<{ key: keyof CharacterConfig['visibleModules']; label: string }> = [
    { key: 'head', label: t('Head', 'Kepala') },
    { key: 'neck', label: t('Neck', 'Leher') },
    { key: 'torso', label: t('Torso', 'Batang Tubuh') },
    { key: 'shoulders', label: t('Shoulders', 'Bahu') },
    { key: 'upperArms', label: t('Upper Arms', 'Lengan Atas') },
    { key: 'lowerArms', label: t('Lower Arms', 'Lengan Bawah') },
    { key: 'hands', label: t('Hands (5-Finger)', 'Tangan (5 Jari)') },
    { key: 'hip', label: t('Hip / Pelvis', 'Pinggul / Panggul') },
    { key: 'upperLegs', label: t('Upper Legs', 'Paha') },
    { key: 'lowerLegs', label: t('Lower Legs', 'Betis') },
    { key: 'feet', label: t('Feet', 'Telapak Kaki') },
  ];

  return (
    <div>
      <SegmentedSubTabs
        active={subTab}
        onChange={(id) => {
          setSubTab(id);
          if (id === 'face') onFocusFace();
          if (id === 'body' || id === 'poses') onFocusFullBody();
        }}
        tabs={[
          { id: 'body', label: t('Body', 'Tubuh') },
          { id: 'face', label: t('Face', 'Wajah') },
          { id: 'poses', label: t('Poses', 'Pose') },
          { id: 'modules', label: t('Layers', 'Layer') },
        ]}
      />

      {subTab === 'poses' && (
        <div>
          <SectionTitle title={t('Dummy 13 Action Poses', 'Pose Aksi Dummy 13')} />
          <OptionGrid<AnimationId>
            columns={2}
            value={animationId}
            onChange={onSelectAnimation}
            options={[
              { id: 'pose_superhero_landing', label: t('Superhero Landing', 'Mendarat Hero') },
              { id: 'pose_sprint_start', label: t('Sprint Start', 'Start Lari') },
              { id: 'pose_martial_guard', label: t('Fighter Guard', 'Siaga Petarung') },
              { id: 'pose_leap_strike', label: t('Flying Leap Strike', 'Serangan Lompat') },
              { id: 'pose_relaxed_sit', label: t('Relaxed Seated', 'Duduk Santai') },
              { id: 'pose_hero_ready', label: t('Hero Ready', 'Siap Tempur') },
              { id: 'pose_kneeling', label: t('Kneeling', 'Berlutut') },
              { id: 'pose_custom_joint', label: t('Custom Joint Base', 'Dasar Sendi Kustom') },
            ]}
          />

          <SectionTitle title={t('Studio Poses', 'Pose Studio')} />
          <OptionGrid<AnimationId>
            columns={2}
            value={animationId}
            onChange={onSelectAnimation}
            options={[
              { id: 'pose_a', label: t('A-Pose (Front Ref)', 'Pose-A (Depan)') },
              { id: 'pose_side_neutral', label: t('Arms Down (Side Ref)', 'Tangan Turun') },
              { id: 'pose_t', label: t('T-Pose (Rigging)', 'Pose-T (Rigging)') },
              { id: 'action_standby', label: t('Hand on Hip (Ref 04)', 'Tangan di Pinggul') },
              { id: 'pose_cute_tilt', label: t('Cute Tilt', 'Miring Manis') },
              { id: 'pose_hands_behind', label: t('Hands Behind Back', 'Tangan di Belakang') },
              { id: 'pose_model', label: t('Runway Contrapposto', 'Pose Model') },
              { id: 'pose_cheerful', label: t('Cheerful Greeting', 'Sapaan Ceria') },
              { id: 'pose_shy', label: t('Shy / Coy', 'Malu-Malu') },
              { id: 'pose_curtsy', label: t('Elegant Curtsy', 'Hormat Anggun') },
              { id: 'pose_peace_sign', label: t('Peace Sign', 'Pose Peace') },
              { id: 'pose_thinking', label: t('Thinking', 'Berpikir') },
              { id: 'pose_arms_crossed', label: t('Arms Crossed', 'Lipat Tangan') },
              { id: 'pose_bow', label: t('Polite Bow', 'Membungkuk Hormat') },
              { id: 'pose_salute', label: t('Salute', 'Hormat Tegas') },
              { id: 'pose_fashion_lookback', label: t('Fashion Lookback', 'Noleh Elegan') },
            ]}
          />

          <JointPoseControls
            showJointView={showJointView}
            onToggleJointView={onToggleJointView}
            jointViewMode={jointViewMode}
            onChangeJointViewMode={onChangeJointViewMode}
            enableJointGizmo={enableJointGizmo}
            onToggleJointGizmo={onToggleJointGizmo}
            selectedJoint={selectedJoint}
            onSelectJoint={onSelectJoint}
            jointOverrides={jointOverrides}
            onUpdateJointOverride={onUpdateJointOverride}
            onResetJoint={onResetJoint}
            onResetAllJoints={onResetAllJoints}
            hipsOffsetY={hipsOffsetY}
            onChangeHipsOffsetY={onChangeHipsOffsetY}
            animationId={animationId}
            onSelectAnimation={onSelectAnimation}
            savedPoses={savedPoses}
            activeSavedPoseId={activeSavedPoseId}
            onSaveNewPose={onSaveNewPose}
            onUpdateSavedPose={onUpdateSavedPose}
            onLoadSavedPose={onLoadSavedPose}
            onRenameSavedPose={onRenameSavedPose}
            onDuplicateSavedPose={onDuplicateSavedPose}
            onDeleteSavedPose={onDeleteSavedPose}
            onStartNewPose={onStartNewPose}
            onExportPoses={onExportPoses}
            onImportPoses={onImportPoses}
          />

          <SectionTitle title={t('Motion Animations', 'Animasi Gerakan')} />
          <OptionGrid<AnimationId>
            columns={2}
            value={animationId}
            onChange={onSelectAnimation}
            options={[
              { id: 'idle', label: t('Idle Breathing', 'Diam Bernapas') },
              { id: 'walking', label: t('Walking', 'Berjalan') },
              { id: 'running', label: t('Running', 'Berlari') },
              { id: 'jumping', label: t('Jumping', 'Melompat') },
              { id: 'waving', label: t('Waving', 'Melambai') },
              { id: 'dancing', label: t('Dancing', 'Menari') },
              { id: 'sitting', label: t('Sitting', 'Duduk') },
              { id: 'kungfu_combo', label: t('Kung Fu: Combo', 'Kung Fu: Kombo') },
              { id: 'kungfu_punches', label: t('Kung Fu: Punches', 'Kung Fu: Pukulan') },
              { id: 'kungfu_kick', label: t('Kung Fu: High Kick', 'Kung Fu: Tendangan') },
              { id: 'kungfu_crane', label: t('Kung Fu: Crane Form', 'Kung Fu: Jurus Bangau') },
            ]}
          />
        </div>
      )}

      {subTab === 'body' && (
        <div>
          <SectionTitle title={t('Character Body Type', 'Tipe Tubuh Karakter')} />
          <OptionGrid<BodyTypeId>
            columns={2}
            value={config.bodyType ?? 'female'}
            onChange={(bodyType) =>
              onChange((prev) => ({
                ...prev,
                bodyType,
              }))
            }
            options={[
              { id: 'female', label: t('Female (Doll)', 'Wanita (Boneka)') },
              { id: 'male', label: t('Male (Athletic)', 'Pria (Atletis)') },
            ]}
          />
          <div className="grid grid-cols-2 gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => onChange(() => createReferenceCharacter())}
              className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[#d6dce7] bg-[#f4f6fa] text-[#2e313e] hover:bg-[#e8ecf4] transition-colors"
            >
              {t('Female Ref Look', 'Tampilan Ref Wanita')}
            </button>
            <button
              type="button"
              onClick={() => onChange(() => createMaleReferenceCharacter())}
              className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[#2f2a48]/25 bg-[#eceaf5] text-[#2f2a48] hover:bg-[#e1ddf0] transition-colors"
            >
              {t('Male Ref Look', 'Tampilan Ref Pria')}
            </button>
          </div>

          <SectionTitle title={t('Skin Color', 'Warna Kulit')} />
          <ColorField
            label={t('Skin Tone', 'Warna Dasar Kulit')}
            value={config.materials.skinColor}
            onChange={(skinColor) =>
              onChange((prev) => ({ ...prev, materials: { ...prev.materials, skinColor } }))
            }
            swatches={SKIN_SWATCHES}
          />

          <SectionTitle
            title={t('Body Presets', 'Preset Tubuh')}
            action={
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    bodyPreset: 'standard',
                    proportions: { ...STANDARD_PROPORTIONS },
                  }))
                }
                className="flex items-center gap-1 text-[11px] font-medium text-[#525669] hover:text-[#1c1d26]"
              >
                <RotateCcw className="w-3 h-3" /> {t('Reset', 'Reset')}
              </button>
            }
          />
          <OptionGrid<BodyPresetId>
            columns={2}
            value={config.bodyPreset}
            onChange={applyBodyPreset}
            options={[
              { id: 'standard', label: t('Standard Body', 'Tubuh Standar') },
              { id: 'slim', label: t('Slim Body', 'Tubuh Ramping') },
              { id: 'athletic', label: t('Athletic Body', 'Tubuh Atletis') },
              { id: 'soft', label: t('Soft Body', 'Tubuh Lembut') },
              { id: 'tall', label: t('Tall Body', 'Tubuh Tinggi') },
              { id: 'short', label: t('Short Body', 'Tubuh Mungil') },
              { id: 'custom', label: t('Custom Body', 'Tubuh Kustom') },
            ]}
          />

          <SectionTitle title={t('Anatomy Proportions', 'Proporsi Anatomi')} />
          <div className="space-y-0.5">
            {proportionSliders.map((s) => (
              <SliderRow
                key={s.key}
                label={s.label}
                value={config.proportions[s.key]}
                min={s.min}
                max={s.max}
                onChange={(val) => updateProp(s.key, val)}
              />
            ))}
          </div>
        </div>
      )}

      {subTab === 'face' && (
        <div>
          <div className="mb-2.5 pb-2 border-b border-[#e5e9f1]">
            <ColorField
              label={t('Skin Color', 'Warna Kulit')}
              value={config.materials.skinColor}
              onChange={(skinColor) =>
                onChange((prev) => ({ ...prev, materials: { ...prev.materials, skinColor } }))
              }
              swatches={SKIN_SWATCHES}
            />
          </div>

          <SegmentedSubTabs
            active={facePart}
            onChange={setFacePart}
            tabs={[
              { id: 'eyes', label: t('Eyes', 'Mata') },
              { id: 'eyebrows', label: t('Brows', 'Alis') },
              { id: 'nose', label: t('Nose', 'Hidung') },
              { id: 'mouth', label: t('Mouth', 'Mulut') },
            ]}
          />

          {facePart === 'eyes' && (
            <div>
              <SectionTitle title={t('Eye Shape (44 Styles)', 'Bentuk Mata (44 Gaya)')} />
              <EyeStyleGrid
                value={config.face.eyeStyle}
                color={config.face.eyeColor}
                onChange={(eyeStyle) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyeStyle } }))
                }
              />

              <SectionTitle title={t('Iris Finish', 'Efek Iris')} />
              <OptionGrid<EyeIrisMode>
                columns={3}
                value={config.face.eyeIrisMode}
                onChange={(eyeIrisMode) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyeIrisMode } }))
                }
                options={[
                  { id: 'doll_reference', label: t('Doll Ref', 'Ref Boneka') },
                  { id: 'anime_glossy', label: t('Anime Gloss', 'Kilau Anime') },
                  { id: 'soft_gradient', label: t('Soft Glow', 'Gradasi Lembut') },
                ]}
              />

              <SectionTitle title={t('Eye Placement & Color', 'Posisi & Warna Mata')} />
              <ColorField
                label={t('Eye Iris Color', 'Warna Iris Mata')}
                value={config.face.eyeColor}
                onChange={(eyeColor) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyeColor } }))
                }
                swatches={[
                  { name: 'Violet', hex: '#4c3e70' },
                  { name: 'Sapphire', hex: '#3d5ea8' },
                  { name: 'Emerald', hex: '#2f8a78' },
                  { name: 'Amber', hex: '#b87638' },
                  { name: 'Crimson', hex: '#a63850' },
                  { name: 'Obsidian', hex: '#282634' },
                ]}
              />
              <SliderRow
                label={t('Eye Size', 'Ukuran Mata')}
                value={config.face.eyeSize}
                min={0.75}
                max={1.30}
                onChange={(eyeSize) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyeSize } }))
                }
              />
              <SliderRow
                label={t('Eye Spacing', 'Jarak Mata')}
                value={config.face.eyeSpacing}
                min={0.80}
                max={1.25}
                onChange={(eyeSpacing) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyeSpacing } }))
                }
              />
              <SliderRow
                label={t('Vertical Position', 'Posisi Vertikal')}
                value={config.face.eyeHeight}
                min={-0.025}
                max={0.025}
                step={0.001}
                format={(v) => `${v >= 0 ? '+' : ''}${(v * 1000).toFixed(0)} mm`}
                onChange={(eyeHeight) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyeHeight } }))
                }
              />
              <SliderRow
                label={t('Eye Tilt / Rotation', 'Kemiringan Mata')}
                value={config.face.eyeRotation}
                min={-0.35}
                max={0.35}
                step={0.01}
                format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                onChange={(eyeRotation) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyeRotation } }))
                }
              />
            </div>
          )}

          {facePart === 'eyebrows' && (
            <div>
              <SectionTitle title={t('Eyebrow Style (24 Styles)', 'Gaya Alis (24 Gaya)')} />
              <EyebrowStyleGrid
                value={config.face.eyebrowStyle}
                color={config.face.eyebrowColor}
                onChange={(eyebrowStyle) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyebrowStyle } }))
                }
              />

              <SectionTitle title={t('Eyebrow Placement & Color', 'Posisi & Warna Alis')} />
              <ColorField
                label={t('Eyebrow Color', 'Warna Alis')}
                value={config.face.eyebrowColor}
                onChange={(eyebrowColor) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyebrowColor } }))
                }
              />
              <SliderRow
                label={t('Size', 'Ukuran')}
                value={config.face.eyebrowSize}
                min={0.75}
                max={1.30}
                onChange={(eyebrowSize) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyebrowSize } }))
                }
              />
              <SliderRow
                label={t('Spacing', 'Jarak')}
                value={config.face.eyebrowSpacing}
                min={0.80}
                max={1.25}
                onChange={(eyebrowSpacing) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyebrowSpacing } }))
                }
              />
              <SliderRow
                label={t('Vertical Position', 'Posisi Vertikal')}
                value={config.face.eyebrowHeight}
                min={-0.02}
                max={0.025}
                step={0.001}
                format={(v) => `${v >= 0 ? '+' : ''}${(v * 1000).toFixed(0)} mm`}
                onChange={(eyebrowHeight) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyebrowHeight } }))
                }
              />
              <SliderRow
                label={t('Angle / Rotation', 'Sudut / Rotasi')}
                value={config.face.eyebrowRotation}
                min={-0.35}
                max={0.35}
                step={0.01}
                format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                onChange={(eyebrowRotation) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, eyebrowRotation } }))
                }
              />
            </div>
          )}

          {facePart === 'nose' && (
            <div>
              <SectionTitle title={t('2D Nose Line (< Anime Line)', 'Garis Hidung 2D (< Garis Anime)')} />
              <NoseLineStyleGrid
                value={config.face.noseLineStyle ?? 'angle_left'}
                color={config.face.noseLineColor ?? '#6d4a44'}
                onChange={(noseLineStyle) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, noseLineStyle } }))
                }
              />

              <SliderRow
                label={t('Nose Line Thickness', 'Ketebalan Garis Hidung')}
                value={config.face.noseLineThickness ?? 1.0}
                min={0.25}
                max={2.6}
                step={0.05}
                format={(v) => `${v.toFixed(2)}x`}
                onChange={(noseLineThickness) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, noseLineThickness } }))
                }
              />
              <SliderRow
                label={t('Nose Vertical Position', 'Posisi Vertikal Hidung')}
                value={config.face.noseHeight ?? 0.0}
                min={-0.015}
                max={0.015}
                step={0.001}
                format={(v) => `${v >= 0 ? '+' : ''}${(v * 1000).toFixed(0)} mm`}
                onChange={(noseHeight) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, noseHeight } }))
                }
              />
              <ColorField
                label={t('Nose Line Color', 'Warna Garis Hidung')}
                value={config.face.noseLineColor ?? '#6d4a44'}
                onChange={(noseLineColor) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, noseLineColor } }))
                }
                swatches={[
                  { name: 'Warm Brown', hex: '#6d4a44' },
                  { name: 'Soft Clay', hex: '#8f655c' },
                  { name: 'Dark Ink', hex: '#2e2226' },
                  { name: 'Deep Espresso', hex: '#523630' },
                ]}
              />

              <SectionTitle title={t('3D Nose Sculpt Shape', 'Bentuk Hidung 3D')} />
              <NoseStyleGrid
                value={config.face.noseStyle}
                onChange={(noseStyle) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, noseStyle } }))
                }
              />
              <SliderRow
                label={t('Nose Size / Protrusion', 'Ukuran / Tonjolan Hidung')}
                value={config.face.noseSize}
                min={0.35}
                max={2.2}
                step={0.02}
                onChange={(noseSize) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, noseSize } }))
                }
              />
            </div>
          )}

          {facePart === 'mouth' && (
            <div>
              <SectionTitle title={t('Mouth Expression (30 Styles)', 'Ekspresi Mulut (30 Gaya)')} />
              <MouthStyleGrid
                value={config.face.mouthStyle}
                color={config.face.mouthColor}
                onChange={(mouthStyle) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, mouthStyle } }))
                }
              />

              <SectionTitle title={t('Mouth Placement & Color', 'Posisi & Warna Mulut')} />
              <ColorField
                label={t('Lip Color', 'Warna Bibir')}
                value={config.face.mouthColor}
                onChange={(mouthColor) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, mouthColor } }))
                }
                swatches={[
                  { name: 'Soft Rose', hex: '#b97b74' },
                  { name: 'Coral Peach', hex: '#d4867c' },
                  { name: 'Berry Pink', hex: '#bf5e74' },
                  { name: 'Natural Tint', hex: '#c89288' },
                ]}
              />
              <SliderRow
                label={t('Mouth Size', 'Ukuran Mulut')}
                value={config.face.mouthSize}
                min={0.70}
                max={1.35}
                onChange={(mouthSize) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, mouthSize } }))
                }
              />
              <SliderRow
                label={t('Vertical Position', 'Posisi Vertikal')}
                value={config.face.mouthHeight}
                min={-0.02}
                max={0.02}
                step={0.001}
                format={(v) => `${v >= 0 ? '+' : ''}${(v * 1000).toFixed(0)} mm`}
                onChange={(mouthHeight) =>
                  onChange((prev) => ({ ...prev, face: { ...prev.face, mouthHeight } }))
                }
              />
            </div>
          )}
        </div>
      )}

      {subTab === 'modules' && (
        <div>
          <SectionTitle title={t('Independent Modular Body Objects', 'Objek Tubuh Modular Independen')} />
          <p className="text-[12px] text-[#5e6375] mb-3 leading-relaxed">
            {t(
              'Each anatomical region is an independent 3D mesh group mounted on the shared humanoid skeleton. Toggle layers to inspect modular isolation.',
              'Setiap bagian anatomi adalah grup mesh 3D independen pada kerangka humanoid. Aktif/nonaktifkan layer untuk memeriksa setiap bagian.',
            )}
          </p>
          <div className="divide-y divide-[#c8d0de] border border-[#c5ccd9] rounded-lg bg-[#eceff4] overflow-hidden">
            {moduleList.map((item) => {
              const isVis = config.visibleModules[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      visibleModules: { ...prev.visibleModules, [item.key]: !isVis },
                    }))
                  }
                  className="w-full flex items-center justify-between px-3 py-2 text-[12px] hover:bg-[#f4f6fa] transition-colors"
                >
                  <span className={isVis ? 'font-medium text-[#1c1d26]' : 'text-[#8a90a2] line-through'}>
                    {item.label}
                  </span>
                  {isVis ? (
                    <Eye className="w-3.5 h-3.5 text-[#383254]" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#9aa0b2]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. MODULAR HAIR & ACCESSORIES PANEL
 * ========================================================================== */
interface HairPanelProps {
  config: CharacterConfig;
  onChange: (updater: (prev: CharacterConfig) => CharacterConfig) => void;
  customAttachments: CustomGLBAttachment[];
  onUploadCustomGLB: (
    file: File,
    category: ModularSlotCategory,
    boneTarget: BoneAttachTarget,
  ) => void;
  onUpdateAttachment: (id: string, patch: Partial<CustomGLBAttachment>) => void;
  onRemoveAttachment: (id: string) => void;
}

export function HairPanel({
  config,
  onChange,
  customAttachments,
  onUploadCustomGLB,
  onUpdateAttachment,
  onRemoveAttachment,
}: HairPanelProps) {
  const { t } = useLanguage();
  const [slotTab, setSlotTab] = useState<'presets' | 'parts' | 'acc'>('presets');
  const [hideBaseOnImport, setHideBaseOnImport] = useState<boolean>(true);
  const [hairImportCat, setHairImportCat] = useState<ModularSlotCategory>('hair/front');
  const [glbCardMode, setGlbCardMode] = useState<Record<string, 'pos' | 'mat'>>({});
  const hairGlbInputRef = useRef<HTMLInputElement | null>(null);

  const isNoHair =
    config.hair.frontStyle === 'none' &&
    config.hair.leftSideStyle === 'none' &&
    config.hair.rightSideStyle === 'none' &&
    config.hair.backStyle === 'none' &&
    config.hair.topStyle === 'none';

  const setNoHair = () => {
    onChange((prev) => ({
      ...prev,
      hair: {
        ...prev.hair,
        frontStyle: 'none',
        leftSideStyle: 'none',
        rightSideStyle: 'none',
        backStyle: 'none',
        topStyle: 'none',
      },
    }));
  };

  const headHairAttachments = customAttachments.filter(
    (att) => att.category.startsWith('hair/') || (att.boneTarget === 'Head' && att.category !== 'head'),
  );

  return (
    <div>
      {/* Quick Bar: Tanpa Rambut & Import GLB Hair */}
      <div className="mb-3 p-2.5 bg-[#dce1eb] border border-[#c5ccd9] rounded-xl space-y-2">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={setNoHair}
            className={`px-2.5 py-2 text-[12px] font-semibold rounded-lg border transition-colors text-center ${
              isNoHair
                ? 'bg-[#2f2a48] text-white border-[#2f2a48]'
                : 'bg-[#f6f7fb] text-[#2c3040] border-[#d3d9e6] hover:bg-[#ebeff7]'
            }`}
          >
            {t('No Hair', 'Tanpa Rambut')}
          </button>
          <button
            type="button"
            onClick={() => hairGlbInputRef.current?.click()}
            className="px-2.5 py-2 text-[12px] font-semibold rounded-lg bg-[#2f2a48] text-white hover:bg-[#3f385f] transition-colors flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            {t('Import .GLB', 'Impor .GLB')}
          </button>
          <input
            ref={hairGlbInputRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                if (hideBaseOnImport) {
                  setNoHair();
                }
                onUploadCustomGLB(file, hairImportCat, 'Head');
              }
              e.target.value = '';
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="flex items-center gap-1.5 text-[11px] text-[#4c5163] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideBaseOnImport}
              onChange={(e) => setHideBaseOnImport(e.target.checked)}
              className="rounded border-[#c3cad8] accent-[#2f2a48]"
            />
            {t('Auto-hide base hair on import', 'Otomatis Tanpa Rambut saat impor')}
          </label>
          <select
            value={hairImportCat}
            onChange={(e) => setHairImportCat(e.target.value as ModularSlotCategory)}
            aria-label={t('Hair GLB Slot Category', 'Kategori Slot Rambut GLB')}
            className="px-1.5 py-0.5 text-[10px] font-medium bg-[#f6f7fb] border border-[#d6dce7] rounded text-[#3c404f]"
          >
            <option value="hair/front">{t('Full / Front Hair', 'Rambut Penuh / Depan')}</option>
            <option value="hair/back">{t('Back Hair', 'Rambut Belakang')}</option>
            <option value="hair/side">{t('Side Hair', 'Rambut Samping')}</option>
            <option value="hair/accessories">{t('Hair Accessory', 'Aksesori Rambut')}</option>
          </select>
        </div>
      </div>

      {/* Mounted Custom GLB Hair Assets + Jog Position Controls */}
      {headHairAttachments.length > 0 && (
        <div className="mb-3 space-y-2.5">
          <SectionTitle title={t(`Imported Hair GLB (${headHairAttachments.length})`, `Rambut GLB Terimpor (${headHairAttachments.length})`)} />
          {headHairAttachments.map((att) => {
            const def = getDefaultGLBOffset(att.category, att.boneTarget);
            const cardTab = glbCardMode[att.id] ?? 'pos';
            return (
              <div
                key={att.id}
                className="p-2.5 bg-[#dce1eb] border border-[#c5ccd9] rounded-xl space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[#1c1d26] truncate">
                      {att.name}
                    </div>
                    <div className="text-[10px] text-[#6b7082]">
                      {att.category} · {t('Bone', 'Tulang')}: {att.boneTarget}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateAttachment(att.id, { visible: !att.visible })}
                      className="p-1.5 text-[#525669] hover:text-[#1c1d26]"
                      title={t('Toggle Visibility', 'Tampilkan / Sembunyikan')}
                    >
                      {att.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
                      className="p-1.5 text-[#8a5860] hover:text-[#b42336]"
                      title={t('Remove GLB Hair', 'Hapus Rambut GLB')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#d4dae5]">
                  <button
                    type="button"
                    onClick={() => setGlbCardMode((m) => ({ ...m, [att.id]: 'pos' }))}
                    className={`py-1 text-[11px] font-semibold rounded-md transition-colors ${
                      cardTab === 'pos'
                        ? 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                        : 'text-[#4f5466] hover:text-[#1f222e]'
                    }`}
                  >
                    {t('Position & Jog', 'Posisi & Jog')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGlbCardMode((m) => ({ ...m, [att.id]: 'mat' }))}
                    className={`py-1 text-[11px] font-semibold rounded-md transition-colors ${
                      cardTab === 'mat'
                        ? 'bg-[#2f2a48] text-white shadow-xs'
                        : 'text-[#5b6072] hover:text-[#1c1d26]'
                    }`}
                  >
                    {t('Color & FX', 'Warna & Efek')}
                  </button>
                </div>

                {cardTab === 'pos' ? (
                  <div className="space-y-1">
                    <JogPositionPad
                      title={t('Jog Hair GLB Position', 'Jog Posisi Rambut GLB')}
                      offsetX={att.offsetX}
                      offsetY={att.offsetY}
                      offsetZ={att.offsetZ}
                      onChange={(axis, nextValue) =>
                        onUpdateAttachment(att.id, { [axis]: nextValue })
                      }
                      onReset={() =>
                        onUpdateAttachment(att.id, {
                          offsetX: def.offsetX,
                          offsetY: def.offsetY,
                          offsetZ: def.offsetZ,
                          scale: 1.0,
                          rotX: 0,
                          rotY: 0,
                          rotZ: 0,
                        })
                      }
                    />

                    <SliderRow
                      label={t('Scale', 'Skala')}
                      value={att.scale}
                      min={0.2}
                      max={3.0}
                      step={0.01}
                      onChange={(scale) => onUpdateAttachment(att.id, { scale })}
                    />
                    <SliderRow
                      label={t('Offset X (Left/Right)', 'Offset X (Kiri/Kanan)')}
                      value={att.offsetX}
                      min={-0.35}
                      max={0.35}
                      step={0.005}
                      format={(v) => `${(v * 1000).toFixed(0)} mm`}
                      onChange={(offsetX) => onUpdateAttachment(att.id, { offsetX })}
                    />
                    <SliderRow
                      label={t('Offset Y (Up/Down)', 'Offset Y (Naik/Turun)')}
                      value={att.offsetY}
                      min={-0.2}
                      max={0.6}
                      step={0.005}
                      format={(v) => `${(v * 1000).toFixed(0)} mm`}
                      onChange={(offsetY) => onUpdateAttachment(att.id, { offsetY })}
                    />
                    <SliderRow
                      label={t('Offset Z (Front/Back)', 'Offset Z (Maju/Mundur)')}
                      value={att.offsetZ}
                      min={-0.35}
                      max={0.35}
                      step={0.005}
                      format={(v) => `${(v * 1000).toFixed(0)} mm`}
                      onChange={(offsetZ) => onUpdateAttachment(att.id, { offsetZ })}
                    />
                    <SliderRow
                      label={t('Rotate X (Tilt)', 'Rotasi X (Miring)')}
                      value={att.rotX}
                      min={-Math.PI}
                      max={Math.PI}
                      step={0.02}
                      format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                      onChange={(rotX) => onUpdateAttachment(att.id, { rotX })}
                    />
                    <SliderRow
                      label={t('Rotate Y (Yaw)', 'Rotasi Y (Putar)')}
                      value={att.rotY}
                      min={-Math.PI}
                      max={Math.PI}
                      step={0.02}
                      format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                      onChange={(rotY) => onUpdateAttachment(att.id, { rotY })}
                    />
                    <SliderRow
                      label={t('Rotate Z (Roll)', 'Rotasi Z (Guling)')}
                      value={att.rotZ}
                      min={-Math.PI}
                      max={Math.PI}
                      step={0.02}
                      format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                      onChange={(rotZ) => onUpdateAttachment(att.id, { rotZ })}
                    />
                  </div>
                ) : (
                  <GLBMaterialEditor
                    attachment={att}
                    characterConfig={config}
                    onUpdate={(patch) => onUpdateAttachment(att.id, patch)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <SegmentedSubTabs
        active={slotTab}
        onChange={setSlotTab}
        tabs={[
          { id: 'presets', label: t('Styles', 'Gaya') },
          { id: 'parts', label: t('Modular Parts', 'Bagian Modular') },
          { id: 'acc', label: t('Accessories', 'Aksesori') },
        ]}
      />

      {slotTab === 'presets' && (
        <div>
          <div className="mb-2">
            <button
              type="button"
              onClick={setNoHair}
              className={`w-full px-3 py-2 text-[12px] font-semibold rounded-lg border text-left transition-colors flex items-center justify-between ${
                isNoHair
                  ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                  : 'bg-[#eceff4] text-[#2e313e] border-[#c8d0de] hover:border-[#a7b2c7] hover:bg-[#dfe4ee]'
              }`}
            >
              <span>{t('No Hair (Bald)', 'Tanpa Rambut')}</span>
              <span className="text-[10px] opacity-75">
                {isNoHair ? t('Active', 'Aktif') : t('Clear', 'Kosongkan')}
              </span>
            </button>
          </div>

          {(config.bodyType === 'male'
            ? (['ref30', 'male', 'female'] as const)
            : (['ref30', 'female', 'male'] as const)
          ).map((group) => {
            const presets = HAIR_FULL_PRESETS.filter((p) => p.category === group);
            return (
              <div key={group}>
                <SectionTitle
                  title={
                    group === 'ref30'
                      ? t('Reference Hairstyles (#01–#115)', 'Koleksi Model Rambut (#01–#115)')
                      : group === 'male'
                        ? t('Male Hairstyles', 'Gaya Rambut Pria')
                        : t('Female Hairstyles', 'Gaya Rambut Wanita')
                  }
                />
                <div className="grid grid-cols-2 gap-1.5">
                  {presets.map((preset) => {
                    const isMatch =
                      config.hair.backStyle === preset.backStyle &&
                      config.hair.frontStyle === preset.frontStyle &&
                      config.hair.topStyle === preset.topStyle;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            hair: {
                              ...prev.hair,
                              frontStyle: preset.frontStyle,
                              leftSideStyle: preset.leftSideStyle,
                              rightSideStyle: preset.rightSideStyle,
                              backStyle: preset.backStyle,
                              topStyle: preset.topStyle,
                            },
                          }))
                        }
                        className={`px-2.5 py-2 text-[12px] font-medium rounded-lg border text-left transition-colors truncate ${
                          isMatch
                            ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                            : 'bg-[#eceff4] text-[#2e313e] border-[#c8d0de] hover:border-[#a7b2c7] hover:bg-[#dfe4ee]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <SectionTitle title={t('Volume, Length & Position', 'Volume, Panjang & Posisi')} />
          <SliderRow
            label={t('Hair Volume', 'Volume Rambut')}
            value={config.hair.volume}
            min={0.85}
            max={1.20}
            onChange={(volume) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, volume } }))
            }
          />
          <SliderRow
            label={t('Back & Side Length', 'Panjang Belakang & Samping')}
            value={config.hair.lengthScale}
            min={0.75}
            max={1.25}
            onChange={(lengthScale) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, lengthScale } }))
            }
          />
          <div className="mt-2">
            <JogPositionPad
              title={t('Jog Hair Position', 'Jog Posisi Rambut')}
              offsetX={config.hair.offsetX ?? 0}
              offsetY={config.hair.offsetY ?? 0}
              offsetZ={config.hair.offsetZ ?? 0}
              onChange={(axis, nextValue) =>
                onChange((prev) => ({
                  ...prev,
                  hair: { ...prev.hair, [axis]: nextValue },
                }))
              }
              onReset={() =>
                onChange((prev) => ({
                  ...prev,
                  hair: { ...prev.hair, offsetX: 0, offsetY: 0, offsetZ: 0 },
                }))
              }
            />
          </div>

          <SectionTitle title={t('Quick Hair Palette', 'Palet Warna Rambut')} />
          <div className="grid grid-cols-4 gap-1.5">
            {HAIR_SWATCHES.map((sw) => {
              const active = sw.hex.toLowerCase() === config.materials.hairColor.toLowerCase();
              return (
                <button
                  key={sw.name}
                  type="button"
                  title={sw.name}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      materials: {
                        ...prev.materials,
                        hairColor: sw.hex,
                        hairGradientColor: sw.grad,
                        hairHighlightColor: sw.hi,
                      },
                    }))
                  }
                  className={`h-8 rounded-lg border transition-transform hover:scale-[1.03] ${
                    active ? 'ring-2 ring-[#2f2a48] ring-offset-1 border-[#2f2a48]' : 'border-[#cfd5e2]'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${sw.hi} 0%, ${sw.hex} 45%, ${sw.grad} 100%)`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {slotTab === 'parts' && (
        <div className="space-y-1">
          <SectionTitle title={t('Front Hair (Bangs)', 'Rambut Depan (Poni)')} />
          <OptionGrid<HairFrontStyleId>
            value={config.hair.frontStyle}
            onChange={(frontStyle) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, frontStyle } }))
            }
            options={[
              { id: 'ref_01_buzz_wisps', label: t('#01 Buzz 3-Wisps', '#01 Cepak 3 Helai') },
              { id: 'ref_02_center_fluffy_bob', label: t('#02 Fluffy Center Bob', '#02 Belah Tengah Mekar') },
              { id: 'ref_03_soft_short_fringe', label: t('#03 Soft Short Fringe', '#03 Poni Pendek Lembut') },
              { id: 'ref_04_swept_up_wisps', label: t('#04 Swept Up + Wisps', '#04 Spike Naik + Helai') },
              { id: 'ref_05_peaked_undercut', label: t('#05 Peaked Undercut', '#05 Puncak Undercut') },
              { id: 'ref_06_long_left_sweep', label: t('#06 Long Sweep Left', '#06 Poni Miring Kiri') },
              { id: 'ref_07_fuzzy_crew', label: t('#07 Fuzzy Crew Cut', '#07 Cepak Halus') },
              { id: 'ref_08_slick_left_flick', label: t('#08 Slick Left Flick', '#08 Sisir Kiri Rapi') },
              { id: 'ref_09_pompadour_left_swoop', label: t('#09 Left Swoop Volume', '#09 Jambul Miring Kiri') },
              { id: 'ref_10_bowl_micro_fringe', label: t('#10 Bowl Micro Fringe', '#10 Mangkok Poni Halus') },
              { id: 'ref_11_wild_beast_mane', label: t('#11 Wild Mane + Beard', '#11 Spike Liar + Janggut') },
              { id: 'ref_12_curly_forehead_loop', label: t('#12 Curly Forehead Loop', '#12 Keriting Spiral Dahi') },
              { id: 'ref_13_shaggy_right_sweep', label: t('#13 Shaggy Side Sweep', '#13 Acak Miring Kanan') },
              { id: 'ref_14_thick_mushroom_sweep', label: t('#14 Thick Mushroom', '#14 Jamur Tebal Miring') },
              { id: 'ref_15_asym_side_drape', label: t('#15 Asym Side Drape', '#15 Belah Tengah Samping') },
              { id: 'ref_16_fluffy_wild_shonen', label: t('#16 Fluffy Wild Shonen', '#16 Meledak Shonen') },
              { id: 'ref_17_short_spiky_up', label: t('#17 Short Spiky Up', '#17 Spike Pendek Rapi') },
              { id: 'ref_18_curly_undercut', label: t('#18 Curly Undercut', '#18 Keriting Undercut') },
              { id: 'ref_19_classic_crew_square', label: t('#19 Classic Crew Cut', '#19 Cepak Kotak Rapi') },
              { id: 'ref_20_spiky_buzz_fringe', label: t('#20 Buzz Micro Spikes', '#20 Cepak Poni Tajam') },
              { id: 'ref_21_widow_receding', label: t('#21 Widow Peak Buzz', '#21 Cepak Garis M') },
              { id: 'ref_22_anime_hero_windswept', label: t('#22 Hero Windswept', '#22 Spike Angin Hero') },
              { id: 'ref_23_neat_schoolboy_part', label: t('#23 Neat Schoolboy', '#23 Poni Belah Rapi') },
              { id: 'ref_24_long_curtain_hime', label: t('#24 Long Center Curtain', '#24 Tirai Panjang Tengah') },
              { id: 'ref_25_messy_ahoge_shaggy', label: t('#25 Messy Twin Ahoge', '#25 Acak + Ahoge Ganda') },
              { id: 'ref_26_blunt_bowl_bob', label: t('#26 Blunt Bowl Fringe', '#26 Poni Rata Mangkok') },
              { id: 'sleek_diagonal_sweep', label: t('#27 Sleek Side Sweep', '#27 Poni Miring Halus') },
              { id: 'ref_28_cat_ear_fluffy', label: t('#28 Cat-Ear Fluffy', '#28 Telinga Kucing Fluffy') },
              { id: 'ref_29_a_line_center_bob', label: t('#29 A-Line Center Bob', '#29 Bob Belah A-Line') },
              { id: 'ref_30_hime_blunt_bob', label: t('#30 Hime Blunt Bob', '#30 Hime Poni Rata') },
              { id: 'ref_31_asym_swept_spikes', label: t('#31 Asym Swept Crest', '#31 Spike Asimetris') },
              { id: 'ref_32_layered_swept_short', label: t('#32 Layered Swept Short', '#32 Pendek Berlapis') },
              { id: 'ref_33_spiky_high_bun', label: t('#33 Spiky High Bun', '#33 Sanggul Spike') },
              { id: 'ref_34_long_layered_feather', label: t('#34 Long Layered Feather', '#34 Panjang Feathered') },
              { id: 'ref_35_soft_side_part', label: t('#35 Soft Side Part', '#35 Belah Samping') },
              { id: 'ref_36_curtain_middle_part', label: t('#36 Curtain Middle Part', '#36 Belah Tengah Tirai') },
              { id: 'ref_37_spiky_crown_updo', label: t('#37 Spiky Crown Updo', '#37 Spike Mahkota') },
              { id: 'ref_38_elegant_top_bun', label: t('#38 Elegant Top Bun', '#38 Sanggul Elegan') },
              { id: 'ref_39_heavy_curtain_bob', label: t('#39 Heavy Curtain Bob', '#39 Bob Tirai Berat') },
              { id: 'ref_40_shaggy_ahoge_crop', label: t('#40 Shaggy Ahoge Crop', '#40 Shaggy Ahoge') },
              { id: 'ref_41_dramatic_twintails', label: t('#41 Dramatic Twintails', '#41 Kuncir Dua Panjang') },
              { id: 'ref_42_cyan_boy_crop', label: t('#42 Swept Boy Crop', '#42 Cowok Poni Miring') },
              { id: 'ref_43_side_ponytail_bob', label: t('#43 Side Ponytail Bob', '#43 Bob Kuncir Samping') },
              { id: 'ref_44_blonde_shaggy_long', label: t('#44 Shaggy Long', '#44 Panjang Shaggy') },
              { id: 'ref_45_straight_hime_long', label: t('#45 Straight Hime Long', '#45 Panjang Lurus Hime') },
              { id: 'ref_46_silky_straight_long', label: t('#46 Silky Straight Long', '#46 Panjang Halus') },
              { id: 'ref_47_swept_side_pomp', label: t('#47 Swept Side Pomp', '#47 Jambul Miring Rapi') },
              { id: 'ref_48_blue_leaf_crop', label: t('#48 Leaf-Shingle Crop', '#48 Mangkok Daun') },
              { id: 'ref_49_braided_crown_bun', label: t('#49 High Ball Bun', '#49 Sanggul Bola Tinggi') },
              { id: 'ref_50_airy_low_twintails', label: t('#50 Airy Low Twintails', '#50 Kuncir Dua Rendah') },
              { id: 'ref_51_windswept_blonde', label: t('#51 Windswept Spikes', '#51 Spike Angin Pirang') },
              { id: 'ref_52_petal_layered_bob', label: t('#52 Petal Layered Bob', '#52 Bob Kelopak Daun') },
              { id: 'ref_53_hime_blunt_flare', label: t('#53 Hime Blunt Flare', '#53 Hime Poni Rata Flare') },
              { id: 'ref_54_high_topknot_bun', label: t('#54 Swept High Topknot', '#54 Sanggul Tinggi Rapi') },
              { id: 'ref_55_messy_side_bun', label: t('#55 Wispy Side Mini-Bun', '#55 Sanggul Samping Mini') },
              { id: 'ref_56_retro_flip_long', label: t('#56 Retro Swoop Long', '#56 Panjang Poni Retro') },
              { id: 'ref_57_visor_flame_topknot', label: t('#57 Visor Flame Topknot', '#57 Visor Topknot Panjang') },
              { id: 'ref_58_wavy_side_part_long', label: t('#58 Wavy Side-Part Long', '#58 Panjang Belah Samping') },
              { id: 'ref_59_center_drape_waves', label: t('#59 Center-Part Flowing Waves', '#59 Gelombang Belah Tengah') },
              { id: 'ref_60_soft_bangs_side_braid', label: t('#60 Soft Bangs Side Braid', '#60 Kepang Samping Poni') },
              { id: 'ref_61_leaf_petal_bob', label: t('#61 Leaf Petal Short Bob', '#61 Bob Pendek Kelopak') },
              { id: 'ref_62_high_pony_feathered', label: t('#62 High Pony Feathered', '#62 Kuncir Tinggi Feather') },
              { id: 'ref_63_slick_center_tendrils', label: t('#63 Sleek Center Tendrils', '#63 Belah Tengah Helaian') },
              { id: 'ref_64_tall_waterfall_pony', label: t('#64 Waterfall High Ponytail', '#64 Kuncir Air Terjun') },
              { id: 'ref_65_dome_bob_micro', label: t('#65 Dome Bob Micro-Bangs', '#65 Bob Kubah Poni Pendek') },
              { id: 'ref_66_sculpted_cloud_curls', label: t('#66 Sculpted Cloud Curls', '#66 Keriting Awan Tebal') },
              { id: 'ref_67_parted_wavy_short', label: t('#67 Parted Wavy Short', '#67 Bob Gelombang Pendek') },
              { id: 'ref_68_tall_beehive_updo', label: t('#68 Tall Beehive Updo', '#68 Sanggul Beehive Tinggi') },
              { id: 'ref_69_braided_crown_chignon', label: t('#69 Braided Crown Chignon', '#69 Kepang Mahkota Sanggul') },
              { id: 'ref_70_side_swept_low_braid', label: t('#70 Side-Swept Low Braid', '#70 Kepang Rendah Samping') },
              { id: 'ref_71_puff_bangs_twin_braids', label: t('#71 Puff Bangs Twin Braids', '#71 Poni Puff Kepang Dua') },
              { id: 'ref_72_feathered_low_braid', label: t('#72 Feathered Low Braid', '#72 Kepang Tengkuk Halus') },
              { id: 'ref_73_sleek_parted_waves', label: t('#73 Sleek Center Waves', '#73 Gelombang Halus Tengah') },
              { id: 'ref_74_male_shonen_messy_crop', label: t('#74 Male Shonen Ahoge', '#74 Pria Shonen Ahoge') },
              { id: 'ref_75_male_wild_spiky_shaggy', label: t('#75 Male Wild Spiky Shaggy', '#75 Pria Spike Shaggy') },
              { id: 'ref_76_male_chunky_side_bangs', label: t('#76 Male Chunky Two-Block', '#76 Pria Poni Tebal Miring') },
              { id: 'ref_77_male_slick_back_textured', label: t('#77 Male Slick Back Pomp', '#77 Pria Slick Back Rapi') },
              { id: 'ref_78_male_halfback_mullet', label: t('#78 Male Half-Back Mullet', '#78 Pria Mullet Half-Back') },
              { id: 'ref_79_male_sharp_quiff_fade', label: t('#79 Male Sharp Quiff Fade', '#79 Pria Quiff Fade Tajam') },
              { id: 'ref_80_male_middle_part_feathered', label: t('#80 Male Center Curtain', '#80 Pria Belah Tengah Feather') },
              { id: 'ref_81_male_windswept_flame_crop', label: t('#81 Male Windswept Flame', '#81 Pria Jambul Angin') },
              { id: 'ref_82_male_bubble_afro_puff', label: t('#82 Male Bubble Afro Puff', '#82 Pria Afro Bubble') },
              { id: 'ref_83_male_retro_cowlick_crop', label: t('#83 Male Retro Cowlick', '#83 Pria Retro Cowlick') },
              { id: 'ref_84_male_spiky_fade_crest', label: t('#84 Male Spiky Fade Crest', '#84 Pria Spike Fade Atas') },
              { id: 'ref_85_male_clean_pompadour_box', label: t('#85 Male Clean Box Pompadour', '#85 Pria Pompadour Box') },
              { id: 'ref_86_male_ringlet_curl_top', label: t('#86 Male Ringlet Coil Top', '#86 Pria Ikal Ringlet Atas') },
              { id: 'ref_87_male_curly_box_fade', label: t('#87 Male Curly Box Fade', '#87 Pria Curly Box Fade') },
              { id: 'ref_88_male_messy_spiky_tuft', label: t('#88 Male Messy Spiky Short', '#88 Pria Spike Acak Pendek') },
              { id: 'ref_89_soft_scallop_wavy_lob', label: t('#89 Scallop Wavy Lob', '#89 Lob Poni Kerang') },
              { id: 'ref_90_retro_flip_lob', label: t('#90 Retro Side-Flip Lob', '#90 Lob Retro Tebal') },
              { id: 'ref_91_fluffy_bell_bob', label: t('#91 Fluffy Bell Bob', '#91 Bob Lonceng Tebal') },
              { id: 'ref_92_layered_wolf_shag', label: t('#92 Layered Wolf Shag', '#92 Wolf Shag Pendek') },
              { id: 'ref_93_high_pony_layered_bangs', label: t('#93 Layered High Ponytail', '#93 Kuncir Tinggi Tebal') },
              { id: 'ref_94_double_space_buns_blunt', label: t('#94 Double Space Buns Blunt', '#94 Sanggul Dua Poni Rata') },
              { id: 'ref_95_p3_winged_side_pomp', label: t('#95 Male Winged Side-Pomp', '#95 Pria Pomp Sayap') },
              { id: 'ref_96_p3_textured_halfup_shag', label: t('#96 Male Textured Half-Up', '#96 Pria Shag Half-Up') },
              { id: 'ref_97_p3_executive_quiff', label: t('#97 Male Executive Quiff', '#97 Pria Quiff Eksekutif') },
              { id: 'ref_98_p3_side_part_beard', label: t('#98 Male Short + Full Beard', '#98 Pria Pendek + Jenggot') },
              { id: 'ref_99_p3_swept_wave_tendrils', label: t('#99 Male Wave + Tendrils', '#99 Pria Wave + Helaian') },
              { id: 'ref_100_p3_widow_peak_pomp', label: t('#100 Male Widow Peak Pomp', '#100 Pria Pomp Widow Peak') },
              { id: 'ref_101_p3_short_crest_taper', label: t('#101 Male Short Crest Taper', '#101 Pria Pendek Crest') },
              { id: 'ref_102_p3_textured_crop_fade', label: t('#102 Male Crop High-Fade', '#102 Pria Crop High Fade') },
              { id: 'ref_103_p3_slick_ribbed_cornrow', label: t('#103 Male Slick Ribbed Back', '#103 Pria Slick Bergaris') },
              { id: 'ref_104_p3_fluffy_retro_shag', label: t('#104 Male Retro Wing Shag', '#104 Pria Shag Retro Wing') },
              { id: 'ref_105_p3_layered_quiff_fade', label: t('#105 Male Multi-Blade Quiff', '#105 Pria Quiff Blade Fade') },
              { id: 'ref_106_p3_halfback_wavy_mullet', label: t('#106 Male Mullet + Tendril', '#106 Pria Mullet Helaian') },
              { id: 'ref_107_p3_spiky_slick_brushup', label: t('#107 Male Spiky Brush-Up', '#107 Pria Brush-Up Spike') },
              { id: 'ref_108_p3_chunky_side_ahoge', label: t('#108 Male Chunky Crop Ahoge', '#108 Pria Poni Miring Ahoge') },
              { id: 'ref_109_p3_fluffy_retro_perm_lob', label: t('#109 Retro Wave Lob', '#109 Lob Wave Retro Tebal') },
              { id: 'ref_110_p3_sleek_blunt_part_bob', label: t('#110 Sleek Blunt Part Bob', '#110 Bob Rata Belah Tengah') },
              { id: 'ref_111_p3_ariel_swoop_long', label: t('#111 High-Swoop Long', '#111 Panjang Jambul Ombak') },
              { id: 'ref_112_p3_layered_wispy_long', label: t('#112 Wispy Layered Long', '#112 Panjang Layer Wispy') },
              { id: 'ref_113_p3_soft_shonen_bowl_ahoge', label: t('#113 Male Soft Fringe Ahoge', '#113 Pria Poni Halus Ahoge') },
              { id: 'ref_114_p3_classic_part_taper', label: t('#114 Male Classic Part Short', '#114 Pria Belah Rapi Pendek') },
              { id: 'ref_115_p3_wild_spiky_anime_hero', label: t('#115 Male Wild Anime Hero', '#115 Pria Hero Spike Acak') },
              { id: 'male_parted_center', label: 'Belah 2 (Center)' },
              { id: 'male_vegeta_front', label: 'Vegeta Peak' },
              { id: 'male_side_part', label: 'Belah Miring (7:3)' },
              { id: 'braid_bangs_soft', label: 'Braid Bangs Soft' },
              { id: 'male_curtain', label: 'Male Curtain' },
              { id: 'male_spiky', label: 'Male Spiky' },
              { id: 'male_jagged_shonen', label: 'Shonen Jagged' },
              { id: 'male_widow_peak', label: 'Warrior Peak' },
              { id: 'male_emo_sweep', label: 'Emo Sweep' },
              { id: 'male_messy_crop', label: 'Male Messy Crop' },
              { id: 'male_slick_back', label: 'Male Slick Back' },
              { id: 'male_pompadour_front', label: 'Pompadour Front' },
              { id: 'male_single_strand', label: 'Single Strand' },
              { id: 'male_curly_fringe', label: 'Curly Fringe' },
              { id: 'reference_parted', label: 'Reference Parted' },
              { id: 'female_hime_blunt', label: 'Hime Blunt' },
              { id: 'female_zigzag_cute', label: 'Zigzag Cute' },
              { id: 'female_asym_long', label: 'Asym Long' },
              { id: 'straight_blunt', label: 'Straight Blunt' },
              { id: 'wavy_wispy', label: 'Wavy Wispy' },
              { id: 'side_swept', label: 'Side Swept' },
              { id: 'center_curtain', label: 'Center Curtain' },
              { id: 'layered_feathered', label: 'Feathered' },
              { id: 'none', label: 'None' },
            ]}
          />

          <SectionTitle title={t('Left Side Hair', 'Rambut Samping Kiri')} />
          <OptionGrid<HairSideStyleId>
            value={config.hair.leftSideStyle}
            onChange={(leftSideStyle) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, leftSideStyle } }))
            }
            options={[
              { id: 'side_braid_strand', label: 'Side Braid (Kepang)' },
              { id: 'male_taper_short', label: 'Male Short Taper' },
              { id: 'male_textured_side', label: 'Male Textured' },
              { id: 'male_side_flares', label: 'Male Side Flares' },
              { id: 'curly_side_puffs', label: 'Curly Puffs' },
              { id: 'female_hime_blocks', label: 'Hime Blocks' },
              { id: 'reference_stray', label: 'Ref Stray Curve' },
              { id: 'reference_drape', label: 'Ref Drape' },
              { id: 'long_straight', label: 'Long Straight' },
              { id: 'soft_wavy', label: 'Soft Wavy' },
              { id: 'short_bob', label: 'Short Bob' },
              { id: 'layered_cheek', label: 'Layered Cheek' },
              { id: 'none', label: t('None', 'Kosong') },
            ]}
          />

          <SectionTitle title={t('Right Side Hair', 'Rambut Samping Kanan')} />
          <OptionGrid<HairSideStyleId>
            value={config.hair.rightSideStyle}
            onChange={(rightSideStyle) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, rightSideStyle } }))
            }
            options={[
              { id: 'side_braid_strand', label: 'Side Braid (Kepang)' },
              { id: 'male_taper_short', label: 'Male Short Taper' },
              { id: 'male_textured_side', label: 'Male Textured' },
              { id: 'male_side_flares', label: 'Male Side Flares' },
              { id: 'curly_side_puffs', label: 'Curly Puffs' },
              { id: 'female_hime_blocks', label: 'Hime Blocks' },
              { id: 'reference_drape', label: 'Ref Drape' },
              { id: 'reference_stray', label: 'Ref Stray Curve' },
              { id: 'long_straight', label: 'Long Straight' },
              { id: 'soft_wavy', label: 'Soft Wavy' },
              { id: 'short_bob', label: 'Short Bob' },
              { id: 'layered_cheek', label: 'Layered Cheek' },
              { id: 'none', label: t('None', 'Kosong') },
            ]}
          />

          <SectionTitle title={t('Back Hair', 'Rambut Belakang')} />
          <OptionGrid<HairBackStyleId>
            value={config.hair.backStyle}
            onChange={(backStyle) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, backStyle } }))
            }
            options={[
              { id: 'male_vegeta_back', label: 'Vegeta Flame Back' },
              { id: 'braid_single_back', label: 'Kepang Tunggal' },
              { id: 'braid_twin_back', label: 'Kepang Dua' },
              { id: 'male_braid_tail', label: 'Kepang Pria' },
              { id: 'male_short_taper', label: 'Male Short Taper' },
              { id: 'male_spiky_back', label: 'Male Spiky Back' },
              { id: 'male_wild_spikes', label: 'Wild Starburst' },
              { id: 'male_wolf_cut', label: 'Male Wolf Cut' },
              { id: 'male_samurai_tail', label: 'Samurai Tail' },
              { id: 'male_curly_back', label: 'Curly Back' },
              { id: 'male_slick_undercut', label: 'Male Undercut' },
              { id: 'reference_long_layered', label: 'Reference Layered' },
              { id: 'long_straight', label: 'Long Straight' },
              { id: 'long_wavy', label: 'Long Wavy' },
              { id: 'female_wolf_layered', label: 'Female Wolf Cut' },
              { id: 'short_bob', label: 'Short Bob' },
              { id: 'female_fluffy_bob', label: 'Fluffy Wave Bob' },
              { id: 'ponytail', label: 'Ponytail' },
              { id: 'side_ponytail', label: 'Side Ponytail' },
              { id: 'twin_tail', label: 'Twin Tail' },
              { id: 'female_drill_twins', label: 'Drill Twintails' },
              { id: 'female_low_pigtails', label: 'Low Pigtails' },
              { id: 'twin_bun', label: 'Twin Bun' },
              { id: 'medium_hair', label: 'Medium Hair' },
              { id: 'layered_hair', label: 'Layered Hair' },
              { id: 'none', label: 'None' },
            ]}
          />

          <SectionTitle title={t('Top Hair Crown', 'Mahkota Rambut Atas')} />
          <OptionGrid<HairTopStyleId>
            value={config.hair.topStyle}
            onChange={(topStyle) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, topStyle } }))
            }
            options={[
              { id: 'parted_center_crown', label: 'Belah 2 Crown' },
              { id: 'side_part_crown', label: 'Belah Miring Crown' },
              { id: 'vegeta_flame_crown', label: 'Vegeta Flame Crown' },
              { id: 'male_short_crop', label: 'Male Short Crop' },
              { id: 'male_spiky_crown', label: 'Male Spiky Crown' },
              { id: 'super_spiky_crown', label: 'Super Spiky' },
              { id: 'widow_peak_crown', label: 'Warrior Peak' },
              { id: 'mohawk_ridge', label: 'Punk Mohawk' },
              { id: 'pompadour_crown', label: 'Pompadour' },
              { id: 'afro_cloud', label: 'Afro Cloud' },
              { id: 'flat_top_crown', label: 'Flat Top' },
              { id: 'topknot_bun_crown', label: 'Samurai Topknot' },
              { id: 'male_buzz_cut', label: 'Male Buzz Cut' },
              { id: 'reference_smooth', label: 'Reference Smooth' },
              { id: 'voluminous_crown', label: 'Voluminous' },
              { id: 'parted_sleek', label: 'Parted Sleek' },
              { id: 'cat_tufts_crown', label: 'Cat Hair Tufts' },
              { id: 'ahoge_crown', label: 'Ahoge Crown' },
              { id: 'odango_high_crown', label: 'High Odango' },
              { id: 'none', label: t('None (Bald)', 'Kosong (Botak)') },
            ]}
          />
        </div>
      )}

      {slotTab === 'acc' && (
        <div>
          <SectionTitle title={t('Hair Accessories (Independent Mesh)', 'Aksesori Rambut (Mesh Independen)')} />
          <OptionGrid<HairAccessoryStyleId>
            value={config.hair.accessoryStyle}
            onChange={(accessoryStyle) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, accessoryStyle } }))
            }
            options={[
              { id: 'hair_bow', label: t('Hair Bow (Ref)', 'Pita Rambut (Ref)') },
              { id: 'bunny_ears', label: t('Bunny Ears', 'Telinga Kelinci') },
              { id: 'ribbon', label: t('Ribbon', 'Pita') },
              { id: 'cat_ears', label: t('Cat Ears', 'Telinga Kucing') },
              { id: 'headband', label: t('Headband', 'Bando') },
              { id: 'hair_clip', label: t('Hair Clip', 'Jepit Rambut') },
              { id: 'hair_pin', label: t('Hair Pin', 'Pin Rambut') },
              { id: 'none', label: t('None', 'Kosong') },
            ]}
          />

          <SectionTitle title={t('Accessory Fit & Finish', 'Ukuran & Warna Aksesori')} />
          <ColorField
            label={t('Accessory Color', 'Warna Aksesori')}
            value={config.hair.accessoryColor}
            onChange={(accessoryColor) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, accessoryColor } }))
            }
            swatches={[
              { name: 'Ref Slate Satin', hex: '#2d3547' },
              { name: 'Velvet Crimson', hex: '#8e2d44' },
              { name: 'Ivory Silk', hex: '#f0ece8' },
              { name: 'Blush Pink', hex: '#d88fa4' },
              { name: 'Midnight Gold', hex: '#c8a358' },
              { name: 'Obsidian', hex: '#1d1b26' },
            ]}
          />
          <SliderRow
            label={t('Accessory Scale', 'Skala Aksesori')}
            value={config.hair.accessoryScale}
            min={0.75}
            max={1.35}
            onChange={(accessoryScale) =>
              onChange((prev) => ({ ...prev, hair: { ...prev.hair, accessoryScale } }))
            }
          />
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. WARDROBE (CLOTHES, PANTS & SHOES) PANEL
 * ========================================================================== */
interface WardrobePanelProps {
  config: CharacterConfig;
  onChange: (updater: (prev: CharacterConfig) => CharacterConfig) => void;
}

export function WardrobePanel({ config, onChange }: WardrobePanelProps) {
  const { t, wardrobeCategoryLabel, wardrobeItemLabel } = useLanguage();
  const [tab, setTab] = useState<'tops' | 'bottoms' | 'shoes'>('tops');
  const [category, setCategory] = useState<WardrobeCategory>('all');
  const [autoMatchSet, setAutoMatchSet] = useState<boolean>(true);
  const [applySetColors, setApplySetColors] = useState<boolean>(true);

  const filteredTops =
    category === 'all'
      ? TOP_CATALOG_ITEMS
      : TOP_CATALOG_ITEMS.filter((item) => item.category === category);
  const filteredBottoms =
    category === 'all'
      ? BOTTOM_CATALOG_ITEMS
      : BOTTOM_CATALOG_ITEMS.filter((item) => item.category === category);
  const filteredShoes =
    category === 'all'
      ? SHOE_CATALOG_ITEMS
      : SHOE_CATALOG_ITEMS.filter((item) => item.category === category);

  const renderCategoryFilter = () => (
    <div className="mb-3 flex flex-wrap gap-1">
      {WARDROBE_CATEGORIES.map((cat) => {
        const active = category === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`rounded-md px-2 py-1 text-[10px] font-medium transition border ${
              active
                ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                : 'bg-[#eceff4] text-[#454a5c] border-[#c5ccd9] hover:bg-[#dfe4ee] hover:text-[#1f222e]'
            }`}
          >
            {wardrobeCategoryLabel(cat.id)}
          </button>
        );
      })}
    </div>
  );

  return (
    <div>
      <SegmentedSubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'tops', label: `${t('Tops', 'Atasan')} (${TOP_CATALOG_ITEMS.length - 1})` },
          { id: 'bottoms', label: `${t('Pants', 'Celana/Rok')} (${BOTTOM_CATALOG_ITEMS.length - 1})` },
          { id: 'shoes', label: `${t('Shoes', 'Sepatu')} (${SHOE_CATALOG_ITEMS.length - 1})` },
        ]}
      />

      {tab === 'tops' && (
        <div>
          {/* Auto-Match Outfit Control Bar */}
          <div className="mb-3 rounded-lg border border-[#d6dce7] bg-[#f1f3f9] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#1c1d26]">
                <input
                  type="checkbox"
                  checked={autoMatchSet}
                  onChange={(e) => setAutoMatchSet(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#bfc6d6] accent-[#2f2a48]"
                />
                <span>{t('Auto Pants & Shoes', 'Otomatis Celana & Sepatu')}</span>
              </label>
              {autoMatchSet && (
                <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-[#4c5163]">
                  <input
                    type="checkbox"
                    checked={applySetColors}
                    onChange={(e) => setApplySetColors(e.target.checked)}
                    className="h-3 w-3 rounded border-[#bfc6d6] accent-[#2f2a48]"
                  />
                  <span>{t('Set Colors', 'Warna Set')}</span>
                </label>
              )}
            </div>
            {autoMatchSet && (
              <div className="mt-1.5 text-[10px] text-[#52576b]">
                {t('Active', 'Aktif')}:{' '}
                {wardrobeItemLabel(config.clothing.bottomStyle, getBottomLabel(config.clothing.bottomStyle))} •{' '}
                {wardrobeItemLabel(config.clothing.shoeStyle, getShoeLabel(config.clothing.shoeStyle))}
              </div>
            )}
          </div>

          <SectionTitle title={t('Modular Tops & Outfits', 'Atasan & Pakaian Modular')} />
          {renderCategoryFilter()}
          <OptionGrid<TopClothingStyleId>
            value={config.clothing.topStyle}
            onChange={(topStyle) =>
              onChange((prev) => ({
                ...prev,
                clothing: getAutoMatchedClothing(prev.clothing, topStyle, {
                  autoMatchPieces: autoMatchSet,
                  applyPalette: applySetColors,
                }),
              }))
            }
            options={filteredTops.map((item) => ({
              id: item.id,
              label:
                item.id === 'none'
                  ? t('None (Base Tank Top)', 'Tanpa Baju (Tank Top)')
                  : wardrobeItemLabel(item.id, item.label),
            }))}
          />

          <SectionTitle title={t('Top Color & Sizing', 'Warna & Ukuran Atasan')} />
          <ColorField
            label={t('Primary Color', 'Warna Utama')}
            value={config.clothing.topColor}
            onChange={(topColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, topColor } }))
            }
            swatches={[
              { name: 'Ref Pearl White', hex: '#eae6e4' },
              { name: 'Charcoal Slate', hex: '#343847' },
              { name: 'Navy Blazer', hex: '#283452' },
              { name: 'Blush Rose', hex: '#dfaab8' },
              { name: 'Sage Mist', hex: '#8aa395' },
              { name: 'Royal Plum', hex: '#3d2c5a' },
            ]}
          />
          <ColorField
            label={t('Trim / Accent Color', 'Warna Aksen / List')}
            value={config.clothing.topAccentColor}
            onChange={(topAccentColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, topAccentColor } }))
            }
          />
          <SliderRow
            label={t('Garment Fit Scale', 'Skala Pas Baju')}
            value={config.clothing.topScale}
            min={0.90}
            max={1.18}
            onChange={(topScale) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, topScale } }))
            }
          />
          <SliderRow
            label={t('Top Length', 'Panjang Baju')}
            value={config.clothing.topLength ?? 1.0}
            min={0.75}
            max={1.65}
            step={0.02}
            onChange={(topLength) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, topLength } }))
            }
          />
        </div>
      )}

      {tab === 'bottoms' && (
        <div>
          <SectionTitle title={t('Modular Pants & Skirts', 'Celana & Rok Modular')} />
          {renderCategoryFilter()}
          <OptionGrid<BottomClothingStyleId>
            value={config.clothing.bottomStyle}
            onChange={(bottomStyle) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, bottomStyle } }))
            }
            options={filteredBottoms.map((item) => ({
              id: item.id,
              label:
                item.id === 'none'
                  ? t('None (Short Pants)', 'Tanpa Celana (Short Pants)')
                  : wardrobeItemLabel(item.id, item.label),
            }))}
          />

          <SectionTitle title={t('Bottom Color & Sizing', 'Warna & Ukuran Bawahan')} />
          <ColorField
            label={t('Primary Color', 'Warna Utama')}
            value={config.clothing.bottomColor}
            onChange={(bottomColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, bottomColor } }))
            }
            swatches={[
              { name: 'Ref Soft White', hex: '#e4dfdc' },
              { name: 'Indigo Denim', hex: '#3c567a' },
              { name: 'Academy Navy', hex: '#2a3450' },
              { name: 'Obsidian Black', hex: '#23242c' },
              { name: 'Warm Khaki', hex: '#b8a58e' },
              { name: 'Plaid Wine', hex: '#6e2c3e' },
            ]}
          />
          <ColorField
            label={t('Waistband / Cuff Color', 'Warna Pinggang / Manset')}
            value={config.clothing.bottomAccentColor}
            onChange={(bottomAccentColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, bottomAccentColor } }))
            }
          />
          <SliderRow
            label={t('Bottom Fit Scale', 'Skala Pas Bawahan')}
            value={config.clothing.bottomScale}
            min={0.90}
            max={1.18}
            onChange={(bottomScale) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, bottomScale } }))
            }
          />
        </div>
      )}

      {tab === 'shoes' && (
        <div>
          <SectionTitle title={t('Modular Footwear', 'Sepatu & Alas Kaki')} />
          {renderCategoryFilter()}
          <OptionGrid<ShoeStyleId>
            value={config.clothing.shoeStyle}
            onChange={(shoeStyle) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, shoeStyle } }))
            }
            options={filteredShoes.map((item) => ({
              id: item.id,
              label: wardrobeItemLabel(item.id, item.label),
            }))}
          />

          <SectionTitle title={t('Footwear Color & Sizing', 'Warna & Ukuran Sepatu')} />
          <ColorField
            label={t('Primary Color', 'Warna Utama')}
            value={config.clothing.shoeColor}
            onChange={(shoeColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, shoeColor } }))
            }
            swatches={[
              { name: 'Ref Pearl White', hex: '#eae6e4' },
              { name: 'Obsidian Leather', hex: '#232028' },
              { name: 'Chestnut Boot', hex: '#5c3c2e' },
              { name: 'Crisp Sneaker', hex: '#f4f5f7' },
              { name: 'Crimson Accent', hex: '#8e2d44' },
            ]}
          />
          <ColorField
            label={t('Sole / Cuff Accent', 'Warna Sol / Aksen')}
            value={config.clothing.shoeAccentColor}
            onChange={(shoeAccentColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, shoeAccentColor } }))
            }
          />
          <SliderRow
            label={t('Footwear Scale', 'Skala Sepatu')}
            value={config.clothing.shoeScale}
            min={0.92}
            max={1.15}
            onChange={(shoeScale) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, shoeScale } }))
            }
          />
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. MATERIAL & SHADER EDITOR PANEL
 * ========================================================================== */
interface MaterialsPanelProps {
  config: CharacterConfig;
  onChange: (updater: (prev: CharacterConfig) => CharacterConfig) => void;
}

export function MaterialsPanel({ config, onChange }: MaterialsPanelProps) {
  const { t } = useLanguage();
  const [target, setTarget] = useState<'skin' | 'hair' | 'clothing' | 'shoes'>('hair');

  const surfaceKeyMap = {
    skin: 'skinSurface',
    hair: 'hairSurface',
    clothing: 'clothingSurface',
    shoes: 'shoeSurface',
  } as const;

  const activeKey = surfaceKeyMap[target];
  const surface = config.materials[activeKey];

  const updateSurface = (patch: Partial<MaterialSurfaceSettings>) => {
    onChange((prev) => ({
      ...prev,
      materials: {
        ...prev.materials,
        [activeKey]: { ...prev.materials[activeKey], ...patch },
      },
    }));
  };

  return (
    <div>
      <SegmentedSubTabs
        active={target}
        onChange={setTarget}
        tabs={[
          { id: 'skin', label: t('Skin', 'Kulit') },
          { id: 'hair', label: t('Hair', 'Rambut') },
          { id: 'clothing', label: t('Clothes', 'Pakaian') },
          { id: 'shoes', label: t('Shoes', 'Sepatu') },
        ]}
      />

      {target === 'skin' && (
        <div>
          <SectionTitle title={t('Skin Color', 'Warna Kulit')} />
          <ColorField
            label={t('Skin Base Color', 'Warna Dasar Kulit')}
            value={config.materials.skinColor}
            onChange={(skinColor) =>
              onChange((prev) => ({ ...prev, materials: { ...prev.materials, skinColor } }))
            }
            swatches={SKIN_SWATCHES}
          />
        </div>
      )}

      {target === 'hair' && (
        <div>
          <SectionTitle title={t('Hair Color, Gradient & Highlight', 'Warna, Gradasi & Kilau Rambut')} />
          <ColorField
            label={t('Hair Root / Base Color', 'Warna Dasar Rambut')}
            value={config.materials.hairColor}
            onChange={(hairColor) =>
              onChange((prev) => ({ ...prev, materials: { ...prev.materials, hairColor } }))
            }
          />
          <ColorField
            label={t('Tip Gradient Color', 'Warna Gradasi Ujung')}
            value={config.materials.hairGradientColor}
            onChange={(hairGradientColor) =>
              onChange((prev) => ({
                ...prev,
                materials: { ...prev.materials, hairGradientColor },
              }))
            }
          />
          <ColorField
            label={t('Specular Highlight Tint', 'Warna Kilau Cahaya')}
            value={config.materials.hairHighlightColor}
            onChange={(hairHighlightColor) =>
              onChange((prev) => ({
                ...prev,
                materials: { ...prev.materials, hairHighlightColor },
              }))
            }
          />
        </div>
      )}

      {target === 'clothing' && (
        <div>
          <SectionTitle title={t('Garment Albedo Shortcuts', 'Pintasan Warna Pakaian')} />
          <ColorField
            label={t('Top Primary Color', 'Warna Utama Atasan')}
            value={config.clothing.topColor}
            onChange={(topColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, topColor } }))
            }
          />
          <ColorField
            label={t('Bottom Primary Color', 'Warna Utama Bawahan')}
            value={config.clothing.bottomColor}
            onChange={(bottomColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, bottomColor } }))
            }
          />
        </div>
      )}

      {target === 'shoes' && (
        <div>
          <SectionTitle title={t('Footwear Albedo Shortcuts', 'Pintasan Warna Sepatu')} />
          <ColorField
            label={t('Footwear Primary Color', 'Warna Utama Sepatu')}
            value={config.clothing.shoeColor}
            onChange={(shoeColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, shoeColor } }))
            }
          />
          <ColorField
            label={t('Footwear Accent Color', 'Warna Aksen Sepatu')}
            value={config.clothing.shoeAccentColor}
            onChange={(shoeAccentColor) =>
              onChange((prev) => ({ ...prev, clothing: { ...prev.clothing, shoeAccentColor } }))
            }
          />
        </div>
      )}

      <SectionTitle title={t('PBR Surface Properties', 'Properti Permukaan PBR')} />
      <SliderRow
        label={t('Roughness', 'Kekasaran')}
        value={surface.roughness}
        min={0.05}
        max={1.0}
        onChange={(roughness) => updateSurface({ roughness })}
      />
      <SliderRow
        label={t('Glossiness (Clearcoat)', 'Kilap (Clearcoat)')}
        value={surface.glossiness}
        min={0.0}
        max={1.0}
        onChange={(glossiness) => updateSurface({ glossiness })}
      />
      <SliderRow
        label={t('Metallic', 'Metalik')}
        value={surface.metallic}
        min={0.0}
        max={1.0}
        onChange={(metallic) => updateSurface({ metallic })}
      />
      <SliderRow
        label={t('Gradient / Blush Strength', 'Kekuatan Gradasi / Perona')}
        value={surface.gradientStrength}
        min={0.0}
        max={1.0}
        onChange={(gradientStrength) => updateSurface({ gradientStrength })}
      />
      <SliderRow
        label={t('Highlight Intensity', 'Intensitas Kilau')}
        value={surface.highlightIntensity}
        min={0.0}
        max={1.0}
        onChange={(highlightIntensity) => updateSurface({ highlightIntensity })}
      />

      <SectionTitle title={t('Procedural Surface Texture', 'Tekstur Permukaan Prosedural')} />
      <OptionGrid<TexturePatternId>
        value={surface.texture}
        onChange={(texture) => updateSurface({ texture })}
        options={[
          { id: 'smooth', label: t('Smooth Satin', 'Satin Halus') },
          { id: 'matte_porcelain', label: t('Porcelain Matte', 'Porselen Doff') },
          { id: 'hair_strands', label: t('Hair Strands', 'Serat Rambut') },
          { id: 'fabric_weave', label: t('Fabric Weave', 'Anyaman Kain') },
          { id: 'denim', label: t('Denim Twill', 'Denim Twill') },
          { id: 'silk_rib', label: t('Silk Rib', 'Sutra Halus') },
        ]}
      />
    </div>
  );
}

/* ============================================================================
 * 5. ASSET LIBRARY, GLB IMPORTER & SAVE/EXPORT PANEL
 * ========================================================================== */
interface AssetsLibraryPanelProps {
  config: CharacterConfig;
  savedCharacters: SavedCharacterEntry[];
  customAttachments: CustomGLBAttachment[];
  onRenameCharacter: (name: string) => void;
  onSaveCharacter: () => void;
  onLoadCharacter: (cfg: CharacterConfig) => void;
  onDuplicateCharacter: (entry: SavedCharacterEntry) => void;
  onDeleteSaved: (id: string) => void;
  onImportCharacterJSON: (file: File) => void;
  onExportGLB: () => void;
  onExportModularGLB: () => void;
  onExportJSON: () => void;
  onExportPNG: (transparent: boolean) => void;
  onApplyManifestAsset: (item: AssetManifestItem) => void;
  onUploadCustomGLB: (file: File, category: ModularSlotCategory, bone: BoneAttachTarget) => void;
  onUpdateAttachment: (id: string, patch: Partial<CustomGLBAttachment>) => void;
  onRemoveAttachment: (id: string) => void;
  isExporting: boolean;
}

export function AssetsLibraryPanel({
  config,
  savedCharacters,
  customAttachments,
  onRenameCharacter,
  onSaveCharacter,
  onLoadCharacter,
  onDuplicateCharacter,
  onDeleteSaved,
  onImportCharacterJSON,
  onExportGLB,
  onExportModularGLB,
  onExportJSON,
  onExportPNG,
  onApplyManifestAsset,
  onUploadCustomGLB,
  onUpdateAttachment,
  onRemoveAttachment,
  isExporting,
}: AssetsLibraryPanelProps) {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState<'save' | 'library' | 'glb'>('save');
  const [catFilter, setCatFilter] = useState<ModularSlotCategory | 'all'>('all');
  const [uploadCat, setUploadCat] = useState<ModularSlotCategory>('hair/accessories');
  const [uploadBone, setUploadBone] = useState<BoneAttachTarget>('Head');
  const [assetCardMode, setAssetCardMode] = useState<Record<string, 'pos' | 'mat'>>({});

  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  const filteredAssets =
    catFilter === 'all'
      ? BUILTIN_ASSET_MANIFEST
      : BUILTIN_ASSET_MANIFEST.filter((a) => a.category === catFilter);

  const downloadManifestJson = () => {
    const manifest = {
      schemaVersion: '1.0.0',
      rootDirectory: 'assets/',
      directories: [
        'assets/body/',
        'assets/head/',
        'assets/eyes/',
        'assets/eyebrows/',
        'assets/nose/',
        'assets/mouth/',
        'assets/hair/front/',
        'assets/hair/side/',
        'assets/hair/back/',
        'assets/hair/accessories/',
        'assets/clothes/',
        'assets/pants/',
        'assets/shoes/',
        'assets/accessories/',
        'assets/animations/',
      ],
      builtinAssets: BUILTIN_ASSET_MANIFEST,
      importedCustomAssets: customAttachments.map(({ objectUrl: _u, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assets_manifest.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <SegmentedSubTabs
        active={subTab}
        onChange={setSubTab}
        tabs={[
          { id: 'save', label: t('Save & Export', 'Simpan & Ekspor') },
          { id: 'library', label: t('Asset Tree', 'Daftar Aset') },
          { id: 'glb', label: t('Import GLB', 'Impor GLB') },
        ]}
      />

      {subTab === 'save' && (
        <div>
          <SectionTitle title={t('Character Profile', 'Profil Karakter')} />
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={config.name}
              onChange={(e) => onRenameCharacter(e.target.value)}
              placeholder={t('Character name...', 'Nama karakter...')}
              className="flex-1 px-2.5 py-2 text-[12px] bg-[#eceff4] border border-[#c5ccd9] rounded-lg focus:outline-none focus:border-[#322d4c]"
            />
            <button
              type="button"
              onClick={onSaveCharacter}
              className="px-3 py-2 text-[12px] font-medium bg-[#322d4c] text-[#eef1f7] rounded-lg hover:bg-[#3f385f] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" /> {t('Save', 'Simpan')}
            </button>
          </div>

          <SectionTitle title={t('Export Game-Ready Assets', 'Ekspor Aset Siap Pakai')} />
          <div className="grid grid-cols-2 gap-1.5 mb-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={onExportGLB}
              className="px-2.5 py-2 text-[12px] font-medium bg-[#322d4c] text-[#eef1f7] rounded-lg hover:bg-[#3f385f] disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> {t('Export GLB', 'Ekspor GLB')}
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={onExportModularGLB}
              className="px-2.5 py-2 text-[12px] font-medium bg-[#eceff4] text-[#1f222e] border border-[#c0c8d6] rounded-lg hover:bg-[#dfe4ee] disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5"
            >
              <Package className="w-3.5 h-3.5" /> {t('Modular GLB', 'GLB Modular')}
            </button>
            <button
              type="button"
              onClick={onExportJSON}
              className="px-2.5 py-2 text-[12px] font-medium bg-[#eceff4] text-[#1f222e] border border-[#c0c8d6] rounded-lg hover:bg-[#dfe4ee] transition-colors flex items-center justify-center gap-1.5"
            >
              <FileJson className="w-3.5 h-3.5" /> {t('Export JSON', 'Ekspor JSON')}
            </button>
            <button
              type="button"
              onClick={() => onExportPNG(false)}
              className="px-2.5 py-2 text-[12px] font-medium bg-[#eceff4] text-[#1f222e] border border-[#c0c8d6] rounded-lg hover:bg-[#dfe4ee] transition-colors flex items-center justify-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" /> {t('Export PNG', 'Ekspor PNG')}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mb-3">
            <button
              type="button"
              onClick={() => onExportPNG(true)}
              className="px-2.5 py-1.5 text-[11px] font-medium bg-[#eceff4] text-[#454a5c] border border-[#c5ccd9] rounded-lg hover:bg-[#dfe4ee] transition-colors"
            >
              {t('PNG (Transparent)', 'PNG (Transparan)')}
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="px-2.5 py-1.5 text-[11px] font-medium bg-[#eceff4] text-[#454a5c] border border-[#c5ccd9] rounded-lg hover:bg-[#dfe4ee] transition-colors flex items-center justify-center gap-1"
            >
              <Upload className="w-3 h-3" /> {t('Import JSON', 'Impor JSON')}
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportCharacterJSON(file);
                e.target.value = '';
              }}
            />
          </div>

          <SectionTitle title={t(`Saved Characters (${savedCharacters.length})`, `Karakter Tersimpan (${savedCharacters.length})`)} />
          {savedCharacters.length === 0 ? (
            <p className="text-[12px] text-[#6d7285] py-2">
              {t(
                'No saved characters yet. Click Save above to store your current modular build.',
                'Belum ada karakter tersimpan. Klik Simpan di atas untuk menyimpan karakter saat ini.',
              )}
            </p>
          ) : (
            <div className="space-y-2 mb-3">
              {savedCharacters.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-2.5 p-2 bg-[#eceff4] border border-[#c5ccd9] rounded-lg"
                >
                  {entry.thumbnail ? (
                    <img
                      src={entry.thumbnail}
                      alt={entry.name}
                      className="w-10 h-12 object-cover rounded border border-[#e4e8f0] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-12 rounded bg-[#eceff5] flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4 text-[#7c8296]" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-semibold text-[#1c1d26] truncate">
                      {entry.name}
                    </div>
                    <div className="text-[11px] text-[#73788b]">
                      {new Date(entry.updatedAt).toLocaleDateString()} · {entry.config.bodyPreset}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadCharacter(entry.config)}
                      className="px-2 py-1 text-[11px] font-medium bg-[#eceff5] text-[#1c1d26] rounded hover:bg-[#dfe4ee]"
                      title={t('Load Character', 'Muat Karakter')}
                    >
                      {t('Load', 'Muat')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateCharacter(entry)}
                      className="p-1.5 text-[#5c6173] hover:text-[#1c1d26] rounded hover:bg-[#f1f3f8]"
                      title={t('Duplicate Character', 'Duplikat Karakter')}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(entry.id)}
                      className="p-1.5 text-[#8a5860] hover:text-[#b42336] rounded hover:bg-[#fdf2f3]"
                      title={t('Delete Saved Character', 'Hapus Karakter')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <SectionTitle title={t('Studio Starter Presets', 'Preset Karakter Bawaan')} />
          <div className="grid grid-cols-2 gap-1.5">
            {STARTER_CHARACTER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onLoadCharacter(preset)}
                className="px-2.5 py-2 text-[12px] font-medium bg-[#eceff4] text-[#2b2e3b] border border-[#c8d0de] rounded-lg hover:border-[#322d4c] hover:bg-[#dfe4ee] text-left truncate transition-colors"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {subTab === 'library' && (
        <div>
          <SectionTitle
            title={t('Modular Asset Registry', 'Registri Aset Modular')}
            action={
              <button
                type="button"
                onClick={downloadManifestJson}
                className="text-[11px] font-medium text-[#383254] hover:underline flex items-center gap-1"
              >
                <FileJson className="w-3 h-3" /> manifest.json
              </button>
            }
          />
          <div className="mb-2.5">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as ModularSlotCategory | 'all')}
              className="w-full px-2.5 py-2 text-[12px] bg-[#eceff4] border border-[#c5ccd9] rounded-lg text-[#1f222e] focus:outline-none focus:border-[#322d4c]"
            >
              <option value="all">{t('assets/ (All Modular Folders)', 'assets/ (Semua Folder Modular)')}</option>
              <option value="body">assets/body/</option>
              <option value="head">assets/head/</option>
              <option value="eyes">assets/eyes/</option>
              <option value="eyebrows">assets/eyebrows/</option>
              <option value="nose">assets/nose/</option>
              <option value="mouth">assets/mouth/</option>
              <option value="hair/front">assets/hair/front/</option>
              <option value="hair/side">assets/hair/side/</option>
              <option value="hair/back">assets/hair/back/</option>
              <option value="hair/accessories">assets/hair/accessories/</option>
              <option value="clothes">assets/clothes/</option>
              <option value="pants">assets/pants/</option>
              <option value="shoes">assets/shoes/</option>
              <option value="animations">assets/animations/</option>
            </select>
          </div>

          <div className="space-y-1.5">
            {filteredAssets.map((item) => (
              <div
                key={item.id}
                className="p-2.5 bg-[#eceff4] border border-[#c8d0de] rounded-lg hover:border-[#a7b2c7] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[#1c1d26] truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] font-mono-tabular text-[#676d80] truncate">
                      {item.path}
                    </div>
                  </div>
                  {item.styleKey && (
                    <button
                      type="button"
                      onClick={() => onApplyManifestAsset(item)}
                      className="px-2 py-1 text-[11px] font-medium bg-[#eceff5] text-[#1c1d26] rounded hover:bg-[#2f2a48] hover:text-white transition-colors shrink-0"
                    >
                      {t('Apply', 'Pakai')}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[#666b7c] leading-snug">
                  {item.description} · {t('Bone', 'Tulang')}: {item.boneTarget}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'glb' && (
        <div>
          <SectionTitle title={t('Import Custom Modular GLB Asset', 'Impor Aset GLB Modular Kustom')} />
          <p className="text-[12px] text-[#5d6274] mb-3 leading-relaxed">
            {t(
              'Load any external .glb or .gltf 3D mesh and mount it directly onto a humanoid skeleton bone so it follows all animations and exports with the character.',
              'Muat file 3D .glb atau .gltf eksternal dan pasang langsung ke tulang kerangka humanoid agar mengikuti semua animasi dan ikut terekspor.',
            )}
          </p>

          <div className="space-y-2.5 mb-3">
            <div>
              <label className="block text-[11px] font-medium text-[#4e5366] mb-1">
                {t('Asset Library Folder', 'Folder Pustaka Aset')}
              </label>
              <select
                value={uploadCat}
                onChange={(e) => setUploadCat(e.target.value as ModularSlotCategory)}
                className="w-full px-2.5 py-2 text-[12px] bg-[#eceff4] border border-[#c5ccd9] rounded-lg"
              >
                <option value="hair/accessories">assets/hair/accessories/</option>
                <option value="hair/front">assets/hair/front/</option>
                <option value="hair/back">assets/hair/back/</option>
                <option value="clothes">assets/clothes/</option>
                <option value="pants">assets/pants/</option>
                <option value="shoes">assets/shoes/</option>
                <option value="accessories">assets/accessories/</option>
                <option value="head">assets/head/</option>
                <option value="body">assets/body/</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#4e5366] mb-1">
                {t('Target Humanoid Bone', 'Target Tulang Humanoid')}
              </label>
              <select
                value={uploadBone}
                onChange={(e) => setUploadBone(e.target.value as BoneAttachTarget)}
                className="w-full px-2.5 py-2 text-[12px] bg-[#eceff4] border border-[#c5ccd9] rounded-lg"
              >
                <option value="Head">Head</option>
                <option value="Neck">Neck</option>
                <option value="Chest">Chest</option>
                <option value="Spine">Spine</option>
                <option value="Hips">Hips</option>
                <option value="LeftUpperArm">LeftUpperArm</option>
                <option value="RightUpperArm">RightUpperArm</option>
                <option value="LeftHand">LeftHand</option>
                <option value="RightHand">RightHand</option>
                <option value="LeftFoot">LeftFoot</option>
                <option value="RightFoot">RightFoot</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => glbInputRef.current?.click()}
              className="w-full py-2.5 px-3 text-[12px] font-medium bg-[#322d4c] text-[#eef1f7] rounded-lg hover:bg-[#3f385f] transition-colors flex items-center justify-center gap-2"
            >
              <FolderOpen className="w-4 h-4" /> {t('Choose .GLB / .GLTF File', 'Pilih File .GLB / .GLTF')}
            </button>
            <input
              ref={glbInputRef}
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadCustomGLB(file, uploadCat, uploadBone);
                e.target.value = '';
              }}
            />
          </div>

          <SectionTitle title={t(`Mounted Custom GLB Assets (${customAttachments.length})`, `Aset GLB Kustom Terpasang (${customAttachments.length})`)} />
          {customAttachments.length === 0 ? (
            <p className="text-[12px] text-[#6d7285] py-2">
              {t('No custom GLB meshes mounted yet.', 'Belum ada mesh GLB kustom yang terpasang.')}
            </p>
          ) : (
            <div className="space-y-3">
              {customAttachments.map((att) => {
                const def = getDefaultGLBOffset(att.category, att.boneTarget);
                const cardTab = assetCardMode[att.id] ?? 'pos';
                return (
                  <div
                    key={att.id}
                    className="p-2.5 bg-[#dce1eb] border border-[#c5ccd9] rounded-lg space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-[#1f222e] truncate">
                          {att.name}
                        </div>
                        <div className="text-[11px] text-[#5e6375]">
                          {att.category} · {att.boneTarget}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateAttachment(att.id, { visible: !att.visible })}
                          className="p-1.5 text-[#525669] hover:text-[#1f222e]"
                          title={t('Toggle Visibility', 'Tampilkan / Sembunyikan')}
                        >
                          {att.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveAttachment(att.id)}
                          className="p-1.5 text-[#8a5860] hover:text-[#b42336]"
                          title={t('Remove Asset', 'Hapus Aset')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#d4dae5]">
                      <button
                        type="button"
                        onClick={() => setAssetCardMode((m) => ({ ...m, [att.id]: 'pos' }))}
                        className={`py-1 text-[11px] font-semibold rounded-md transition-colors ${
                          cardTab === 'pos'
                            ? 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                            : 'text-[#4f5466] hover:text-[#1f222e]'
                        }`}
                      >
                        {t('Position & Jog', 'Posisi & Jog')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssetCardMode((m) => ({ ...m, [att.id]: 'mat' }))}
                        className={`py-1 text-[11px] font-semibold rounded-md transition-colors ${
                          cardTab === 'mat'
                            ? 'bg-[#322d4c] text-[#eef1f7] shadow-xs'
                            : 'text-[#4f5466] hover:text-[#1f222e]'
                        }`}
                      >
                        {t('Color & FX', 'Warna & Efek')}
                      </button>
                    </div>

                    {cardTab === 'pos' ? (
                      <div className="space-y-1">
                        <JogPositionPad
                          title={t('Jog Asset Position', 'Jog Posisi Aset')}
                          offsetX={att.offsetX}
                          offsetY={att.offsetY}
                          offsetZ={att.offsetZ}
                          onChange={(axis, nextValue) =>
                            onUpdateAttachment(att.id, { [axis]: nextValue })
                          }
                          onReset={() =>
                            onUpdateAttachment(att.id, {
                              offsetX: def.offsetX,
                              offsetY: def.offsetY,
                              offsetZ: def.offsetZ,
                              scale: 1.0,
                              rotX: 0,
                              rotY: 0,
                              rotZ: 0,
                            })
                          }
                        />

                        <SliderRow
                          label={t('Scale', 'Skala')}
                          value={att.scale}
                          min={0.2}
                          max={3.0}
                          onChange={(scale) => onUpdateAttachment(att.id, { scale })}
                        />
                        <SliderRow
                          label="Offset X"
                          value={att.offsetX}
                          min={-0.4}
                          max={0.4}
                          step={0.005}
                          format={(v) => `${(v * 1000).toFixed(0)} mm`}
                          onChange={(offsetX) => onUpdateAttachment(att.id, { offsetX })}
                        />
                        <SliderRow
                          label="Offset Y"
                          value={att.offsetY}
                          min={-0.4}
                          max={0.5}
                          step={0.005}
                          format={(v) => `${(v * 1000).toFixed(0)} mm`}
                          onChange={(offsetY) => onUpdateAttachment(att.id, { offsetY })}
                        />
                        <SliderRow
                          label="Offset Z"
                          value={att.offsetZ}
                          min={-0.4}
                          max={0.4}
                          step={0.005}
                          format={(v) => `${(v * 1000).toFixed(0)} mm`}
                          onChange={(offsetZ) => onUpdateAttachment(att.id, { offsetZ })}
                        />
                        <SliderRow
                          label={t('Rotate X', 'Rotasi X')}
                          value={att.rotX}
                          min={-Math.PI}
                          max={Math.PI}
                          step={0.02}
                          format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                          onChange={(rotX) => onUpdateAttachment(att.id, { rotX })}
                        />
                        <SliderRow
                          label={t('Rotate Y', 'Rotasi Y')}
                          value={att.rotY}
                          min={-Math.PI}
                          max={Math.PI}
                          step={0.02}
                          format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                          onChange={(rotY) => onUpdateAttachment(att.id, { rotY })}
                        />
                        <SliderRow
                          label={t('Rotate Z', 'Rotasi Z')}
                          value={att.rotZ}
                          min={-Math.PI}
                          max={Math.PI}
                          step={0.02}
                          format={(v) => `${Math.round((v * 180) / Math.PI)}°`}
                          onChange={(rotZ) => onUpdateAttachment(att.id, { rotZ })}
                        />
                      </div>
                    ) : (
                      <GLBMaterialEditor
                        attachment={att}
                        characterConfig={config}
                        onUpdate={(patch) => onUpdateAttachment(att.id, patch)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
