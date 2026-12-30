import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FlipHorizontal2,
  Move3d,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AnimationId,
  ArticulatedJointId,
  JointPoseOverrides,
  JointRotationTuple,
  JointViewMode,
  SavedPoseEntry,
} from '../types/character';
import { ARTICULATED_JOINTS, JOINT_COLORS } from '../engine/jointStickman';
import { useLanguage } from '../i18n/LanguageContext';
import { SectionTitle, SliderRow } from './StudioControls';

interface JointPoseControlsProps {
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
  animationId: AnimationId;
  onSelectAnimation: (id: AnimationId) => void;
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
}

const GROUPS: Array<'Torso & Head' | 'Left Arm' | 'Right Arm' | 'Left Leg' | 'Right Leg'> = [
  'Torso & Head',
  'Left Arm',
  'Right Arm',
  'Left Leg',
  'Right Leg',
];

const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

function hexFromInt(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function countModifiedJoints(overrides: JointPoseOverrides): number {
  let n = 0;
  for (const key of Object.keys(overrides) as ArticulatedJointId[]) {
    const ov = overrides[key];
    if (ov && (Math.abs(ov[0]) > 0.005 || Math.abs(ov[1]) > 0.005 || Math.abs(ov[2]) > 0.005)) {
      n += 1;
    }
  }
  return n;
}

export function JointPoseControls({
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
  animationId,
  onSelectAnimation,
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
}: JointPoseControlsProps) {
  const { t, jointLabel } = useLanguage();
  const activeId: ArticulatedJointId = selectedJoint ?? 'UpperChest';
  const activeMeta =
    ARTICULATED_JOINTS.find((j) => j.id === activeId) ?? ARTICULATED_JOINTS[0];
  const [groupFilter, setGroupFilter] = useState<typeof GROUPS[number]>(activeMeta.group);

  // Add / Save Pose local state
  const [newPoseName, setNewPoseName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const activeGroup = selectedJoint ? activeMeta.group : groupFilter;
  const visibleJoints = ARTICULATED_JOINTS.filter((j) => j.group === activeGroup);

  const currentRot: JointRotationTuple = jointOverrides[activeId] ?? [0, 0, 0];
  const degX = Math.round(currentRot[0] * RAD_TO_DEG);
  const degY = Math.round(currentRot[1] * RAD_TO_DEG);
  const degZ = Math.round(currentRot[2] * RAD_TO_DEG);
  const modifiedCount = countModifiedJoints(jointOverrides);
  const hasAnyOverride = modifiedCount > 0 || Math.abs(hipsOffsetY) > 0.002;

  const setAxisDeg = (axis: 0 | 1 | 2, deg: number) => {
    const next: JointRotationTuple = [...currentRot] as JointRotationTuple;
    next[axis] = deg * DEG_TO_RAD;
    onUpdateJointOverride(activeId, next);
  };

  const handleMirror = () => {
    if (!activeMeta.mirrorId) return;
    // Standard sagittal mirror: preserve X bend, negate Y twist & Z roll
    const mirrored: JointRotationTuple = [currentRot[0], -currentRot[1], -currentRot[2]];
    onUpdateJointOverride(activeMeta.mirrorId, mirrored);
  };

  const groupLabel = (g: typeof GROUPS[number]): string => {
    if (g === 'Torso & Head') return t('Torso', 'Badan');
    if (g === 'Left Arm') return t('L Arm', 'Lengan Kr');
    if (g === 'Right Arm') return t('R Arm', 'Lengan Kn');
    if (g === 'Left Leg') return t('L Leg', 'Kaki Kr');
    return t('R Leg', 'Kaki Kn');
  };

  const handleSaveClick = () => {
    const fallbackName = t(
      `Custom Pose ${savedPoses.length + 1}`,
      `Pose Kustom ${savedPoses.length + 1}`,
    );
    const trimmed = newPoseName.trim() || fallbackName;
    onSaveNewPose(trimmed);
    setNewPoseName('');
  };

  const handleStartRename = (entry: SavedPoseEntry) => {
    setEditingId(entry.id);
    setEditingName(entry.name);
  };

  const handleCommitRename = () => {
    if (!editingId) return;
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameSavedPose(editingId, trimmed);
    }
    setEditingId(null);
    setEditingName('');
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSavedPoses = normalizedQuery
    ? savedPoses.filter((p) => p.name.toLowerCase().includes(normalizedQuery))
    : savedPoses;

  const activeSavedEntry = activeSavedPoseId
    ? savedPoses.find((p) => p.id === activeSavedPoseId) ?? null
    : null;

  return (
    <div className="mt-4 pt-3 border-t border-[#e3e7f0]">
      <SectionTitle
        title={t('Dummy 13 Joint View', 'Tampilan Sendi Dummy 13')}
        action={
          <button
            type="button"
            onClick={() => onToggleJointView(!showJointView)}
            className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors ${
              showJointView
                ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                : 'bg-[#eceff4] text-[#4f5466] border-[#c5ccd9] hover:bg-[#dfe4ee]'
            }`}
          >
            {showJointView ? t('ON', 'AKTIF') : t('OFF', 'MATI')}
          </button>
        }
      />

      {/* Display Style Switcher */}
      <div className="grid grid-cols-3 gap-1 bg-[#d4dae5] p-0.5 rounded-lg mb-2">
        {(
          [
            { id: 'overlay', label: t('Overlay', 'Tumpuk') },
            { id: 'stickman', label: 'Stickman' },
            { id: 'ghost', label: t('Ghost X-Ray', 'Transparan') },
          ] as Array<{ id: JointViewMode; label: string }>
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              if (!showJointView) onToggleJointView(true);
              onChangeJointViewMode(m.id);
            }}
            className={`py-1.5 text-[11px] font-medium rounded-md transition-colors ${
              showJointView && jointViewMode === m.id
                ? 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                : 'text-[#4f5466] hover:text-[#1f222e]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Interactive 3D Rotation Gizmo Toggle */}
      <button
        type="button"
        onClick={() => {
          const next = !enableJointGizmo;
          onToggleJointGizmo(next);
          if (next && !showJointView) onToggleJointView(true);
        }}
        className={`w-full mb-2.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border flex items-center justify-between transition-colors ${
          showJointView && enableJointGizmo
            ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
            : 'bg-[#eceff4] text-[#353949] border-[#c5ccd9] hover:bg-[#dfe4ee]'
        }`}
      >
        <span className="flex items-center gap-1.5">
          <Move3d className="w-3.5 h-3.5" />
          {t('3D Rotate Gizmo', 'Gizmo Putar 3D')}
        </span>
        <span className="text-[10px] font-semibold">
          {showJointView && enableJointGizmo ? t('ON', 'AKTIF') : t('OFF', 'MATI')}
        </span>
      </button>

      {/* Compact Color Legend matching stickman dot types */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#5e6375] mb-3 px-0.5">
        <span className="flex items-center gap-1">
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: hexFromInt(JOINT_COLORS.core) }}
          />
          {t('Spine', 'Tulang Belakang')}
        </span>
        <span className="flex items-center gap-1">
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: hexFromInt(JOINT_COLORS.ball) }}
          />
          {t('Ball', 'Sendi Bola')}
        </span>
        <span className="flex items-center gap-1">
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: hexFromInt(JOINT_COLORS.hinge) }}
          />
          {t('Hinge', 'Engsel')}
        </span>
        <span className="flex items-center gap-1">
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: hexFromInt(JOINT_COLORS.extremity) }}
          />
          {t('Hand/Foot', 'Tangan/Kaki')}
        </span>
      </div>

      <SectionTitle
        title={t('Manual Joint Pose', 'Pose Sendi Manual')}
        action={
          <div className="flex items-center gap-2">
            {animationId !== 'pose_custom_joint' && (
              <button
                type="button"
                onClick={() => {
                  onSelectAnimation('pose_custom_joint');
                  if (!showJointView) onToggleJointView(true);
                }}
                className="text-[10px] font-semibold text-[#2f2a48] hover:underline"
              >
                {t('Neutral Base', 'Pose Netral')}
              </button>
            )}
            {hasAnyOverride && (
              <button
                type="button"
                onClick={onResetAllJoints}
                className="flex items-center gap-0.5 text-[10px] font-medium text-[#5e6375] hover:text-[#1c1d26]"
              >
                <RotateCcw className="w-2.5 h-2.5" /> {t('Reset All', 'Reset Semua')}
              </button>
            )}
          </div>
        }
      />

      {/* Body region tabs */}
      <div className="flex flex-wrap gap-1 mb-2">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              setGroupFilter(g);
              const first = ARTICULATED_JOINTS.find((j) => j.group === g);
              if (first) onSelectJoint(first.id);
            }}
            className={`px-2 py-1 text-[10px] font-medium rounded border transition-colors ${
              activeGroup === g
                ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                : 'bg-[#eceff4] text-[#4f5466] border-[#c5ccd9] hover:bg-[#dfe4ee]'
            }`}
          >
            {groupLabel(g)}
          </button>
        ))}
      </div>

      {/* Clickable Joint Chips */}
      <div className="grid grid-cols-2 gap-1 mb-3">
        {visibleJoints.map((joint) => {
          const isActive = joint.id === activeId;
          const ov = jointOverrides[joint.id];
          const isModified = Boolean(
            ov && (Math.abs(ov[0]) > 0.005 || Math.abs(ov[1]) > 0.005 || Math.abs(ov[2]) > 0.005),
          );
          return (
            <button
              key={joint.id}
              type="button"
              onClick={() => {
                onSelectJoint(joint.id);
                if (!showJointView) onToggleJointView(true);
              }}
              className={`px-2 py-1.5 text-[11px] font-medium rounded-lg border flex items-center justify-between gap-1 text-left transition-colors ${
                isActive
                  ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                  : 'bg-[#eceff4] text-[#353949] border-[#c5ccd9] hover:bg-[#dfe4ee]'
              }`}
            >
              <span className="truncate">{jointLabel(joint.id)}</span>
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: isModified
                    ? '#fb7185'
                    : hexFromInt(JOINT_COLORS[joint.category]),
                }}
              />
            </button>
          );
        })}
      </div>

      {/* Active Joint Rotation Sliders */}
      <div className="rounded-lg border border-[#c5ccd9] bg-[#dce1eb] p-2.5 mb-2.5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: hexFromInt(JOINT_COLORS[activeMeta.category]) }}
            />
            <span className="text-[12px] font-semibold text-[#1c1d26] truncate">
              {jointLabel(activeMeta.id)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {activeMeta.mirrorId && (
              <button
                type="button"
                onClick={handleMirror}
                className="px-1.5 py-0.5 text-[10px] font-medium rounded border border-[#d6dce7] text-[#4f5466] hover:bg-[#f0f3f8] flex items-center gap-1"
                title={t('Copy mirrored rotation to opposite limb', 'Salin rotasi cermin ke sisi berlawanan')}
              >
                <FlipHorizontal2 className="w-2.5 h-2.5" /> {t('Mirror', 'Cermin')}
              </button>
            )}
            <button
              type="button"
              onClick={() => onResetJoint(activeId)}
              className="px-1.5 py-0.5 text-[10px] font-medium rounded border border-[#d6dce7] text-[#4f5466] hover:bg-[#f0f3f8]"
              title={t('Reset selected joint angle', 'Reset sudut sendi terpilih')}
            >
              Reset
            </button>
          </div>
        </div>

        <SliderRow
          label={t('Bend X (°)', 'Tekuk X (°)')}
          value={degX}
          min={-activeMeta.maxDeg[0]}
          max={activeMeta.maxDeg[0]}
          step={1}
          onChange={(v) => setAxisDeg(0, v)}
          format={(v) => `${Math.round(v)}°`}
        />
        <SliderRow
          label={t('Twist Y (°)', 'Putar Y (°)')}
          value={degY}
          min={-activeMeta.maxDeg[1]}
          max={activeMeta.maxDeg[1]}
          step={1}
          onChange={(v) => setAxisDeg(1, v)}
          format={(v) => `${Math.round(v)}°`}
        />
        <SliderRow
          label={t('Tilt Z (°)', 'Miring Z (°)')}
          value={degZ}
          min={-activeMeta.maxDeg[2]}
          max={activeMeta.maxDeg[2]}
          step={1}
          onChange={(v) => setAxisDeg(2, v)}
          format={(v) => `${Math.round(v)}°`}
        />

        <p className="text-[10px] text-[#7a8094] mt-1.5 leading-snug">
          {t(
            'Tip: Turn on View Joint and click any colored dot on the 3D doll to attach the rotation rings, then drag to pose directly.',
            'Tips: Aktifkan Lihat Sendi lalu klik titik warna pada boneka 3D untuk memunculkan ring putar dan geser langsung.',
          )}
        </p>
      </div>

      {/* Hips Height (Y) Offset Slider for crouching/kneeling/jumping poses */}
      <div className="rounded-lg border border-[#c5ccd9] bg-[#dce1eb] px-2.5 py-2 mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-medium text-[#353949]">
            {t('Hips Height Offset (Y)', 'Tinggi Pinggul (Y)')}
          </span>
          {Math.abs(hipsOffsetY) > 0.002 && (
            <button
              type="button"
              onClick={() => onChangeHipsOffsetY(0)}
              className="text-[10px] font-medium text-[#5e6375] hover:text-[#1c1d26]"
            >
              Reset
            </button>
          )}
        </div>
        <SliderRow
          label={t('Ground Adjust', 'Posisi Vertikal')}
          value={hipsOffsetY}
          min={-0.5}
          max={0.35}
          step={0.005}
          onChange={onChangeHipsOffsetY}
          format={(v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)} cm`}
        />
      </div>

      {/* Add & Save Custom Poses Manager */}
      <SectionTitle
        title={t('Add & Save Pose', 'Tambah & Simpan Pose')}
        action={
          <button
            type="button"
            onClick={onStartNewPose}
            className="flex items-center gap-0.5 text-[10px] font-semibold text-[#2f2a48] hover:underline"
          >
            <Plus className="w-3 h-3" /> {t('New Pose', 'Pose Baru')}
          </button>
        }
      />

      <div className="rounded-lg border border-[#c5ccd9] bg-[#dce1eb] p-2.5">
        <div className="flex gap-1.5 mb-2">
          <input
            type="text"
            value={newPoseName}
            onChange={(e) => setNewPoseName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveClick();
            }}
            placeholder={t(
              `Custom Pose ${savedPoses.length + 1}`,
              `Pose Kustom ${savedPoses.length + 1}`,
            )}
            className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] bg-[#eceff4] border border-[#c5ccd9] rounded-md text-[#1f222e] placeholder:text-[#7a8094] focus:outline-none focus:border-[#322d4c]"
          />
          <button
            type="button"
            onClick={handleSaveClick}
            className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#322d4c] text-[#eef1f7] rounded-md hover:bg-[#3f385f] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Save className="w-3 h-3" />
            {t('Save', 'Simpan Pose')}
          </button>
        </div>

        {activeSavedEntry && (
          <div className="flex items-center justify-between gap-2 mb-2 px-2 py-1.5 rounded-md bg-[#d4dae5] border border-[#c0c8d6]">
            <span className="text-[10px] text-[#4f5466] truncate">
              {t('Editing:', 'Mengedit:')} <strong className="text-[#1f222e]">{activeSavedEntry.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => onUpdateSavedPose(activeSavedEntry.id)}
              className="px-2 py-0.5 text-[10px] font-semibold rounded bg-[#eceff4] border border-[#c0c8d6] text-[#2f2a48] hover:bg-[#dfe4ee] shrink-0"
            >
              {t('Update', 'Perbarui')}
            </button>
          </div>
        )}

        <div className="flex items-center justify-between text-[10px] font-semibold text-[#5e6375] uppercase tracking-wider mt-1 mb-1.5">
          <span>
            {t('Saved Poses', 'Pose Tersimpan')} ({savedPoses.length})
          </span>
          <span className="font-normal normal-case tracking-normal text-[#7a8094]">
            {modifiedCount} {t('joints moved', 'sendi diubah')}
          </span>
        </div>

        {savedPoses.length > 4 && (
          <div className="relative mb-2">
            <Search className="w-3 h-3 text-[#8c92a4] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('Search saved poses...', 'Cari pose tersimpan...')}
              className="w-full pl-6 pr-6 py-1 text-[11px] bg-[#eceff4] border border-[#c5ccd9] rounded-md text-[#1f222e] placeholder:text-[#7a8094] focus:outline-none focus:border-[#322d4c]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#8c92a4] hover:text-[#1f222e]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {savedPoses.length === 0 ? (
          <div className="py-3 px-2 text-center text-[11px] text-[#6d7285] rounded-md bg-[#e3e7ee] border border-dashed border-[#c0c8d6]">
            {t(
              'No saved poses yet. Move joints on the doll and click Save.',
              'Belum ada pose tersimpan. Gerakkan sendi boneka lalu klik Simpan Pose.',
            )}
          </div>
        ) : filteredSavedPoses.length === 0 ? (
          <div className="py-2.5 px-2 text-center text-[11px] text-[#7a8094]">
            {t('No matching poses.', 'Pose tidak ditemukan.')}
          </div>
        ) : (
          <div className="max-h-60 overflow-y-auto studio-scroll space-y-1 pr-0.5">
            {filteredSavedPoses.map((entry) => {
              const isSelected = entry.id === activeSavedPoseId;
              const isEditing = editingId === entry.id;
              const jCount = countModifiedJoints(entry.overrides);
              return (
                <div
                  key={entry.id}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md border transition-colors ${
                    isSelected
                      ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                      : 'bg-[#eceff4] text-[#1f222e] border-[#c5ccd9] hover:border-[#a7b2c7]'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-1 min-w-0">
                      <input
                        type="text"
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCommitRename();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] bg-[#e3e7ee] text-[#1f222e] border border-[#c0c8d6] rounded focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCommitRename}
                        className={`p-1 rounded ${
                          isSelected ? 'hover:bg-white/15 text-white' : 'hover:bg-[#e8ecf4] text-[#2f2a48]'
                        }`}
                        title={t('Save name', 'Simpan nama')}
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className={`p-1 rounded ${
                          isSelected ? 'hover:bg-white/15 text-white/80' : 'hover:bg-[#e8ecf4] text-[#5e6375]'
                        }`}
                        title={t('Cancel', 'Batal')}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onLoadSavedPose(entry)}
                        className="flex-1 min-w-0 text-left flex items-center justify-between gap-1.5"
                      >
                        <span className="text-[11px] font-medium truncate">{entry.name}</span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#e8ecf4] text-[#4f5466]'
                          }`}
                        >
                          {jCount} {t('jts', 'sendi')}
                        </span>
                      </button>
                      <div className="flex items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartRename(entry)}
                          className={`p-1 rounded transition-colors ${
                            isSelected ? 'hover:bg-white/15 text-white/85' : 'hover:bg-[#e8ecf4] text-[#5e6375]'
                          }`}
                          title={t('Rename pose', 'Ganti nama pose')}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateSavedPose(entry.id)}
                          className={`p-1 rounded transition-colors ${
                            isSelected ? 'hover:bg-white/15 text-white/85' : 'hover:bg-[#e8ecf4] text-[#5e6375]'
                          }`}
                          title={t('Duplicate pose', 'Duplikasi pose')}
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedPose(entry.id)}
                          className={`p-1 rounded transition-colors ${
                            isSelected
                              ? 'hover:bg-rose-500/30 text-rose-200'
                              : 'hover:bg-rose-50 text-rose-600'
                          }`}
                          title={t('Delete pose', 'Hapus pose')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* JSON Export / Import for Unlimited Pose Backups */}
        <div className="grid grid-cols-2 gap-1.5 mt-2.5 pt-2 border-t border-[#c5ccd9]">
          <button
            type="button"
            disabled={savedPoses.length === 0}
            onClick={onExportPoses}
            className="px-2 py-1 text-[10px] font-medium rounded border border-[#c5ccd9] bg-[#eceff4] text-[#353949] hover:bg-[#dfe4ee] disabled:opacity-50 flex items-center justify-center gap-1"
          >
            <Download className="w-3 h-3" />
            {t('Export JSON', 'Ekspor JSON')}
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="px-2 py-1 text-[10px] font-medium rounded border border-[#c5ccd9] bg-[#eceff4] text-[#353949] hover:bg-[#dfe4ee] flex items-center justify-center gap-1"
          >
            <Upload className="w-3 h-3" />
            {t('Import JSON', 'Impor JSON')}
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportPoses(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}
