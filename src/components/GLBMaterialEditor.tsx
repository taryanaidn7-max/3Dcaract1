import React from 'react';
import {
  CharacterConfig,
  CustomGLBAttachment,
  CustomGLBMaterialConfig,
  GLBNormalPatternId,
} from '../types/character';
import { HAIR_SWATCHES } from '../data/presets';
import { createDefaultCustomGLBMaterial } from '../engine/glbMaterials';
import { useLanguage } from '../i18n/LanguageContext';
import { ColorField, OptionGrid, SliderRow } from './StudioControls';

interface GLBMaterialEditorProps {
  attachment: CustomGLBAttachment;
  characterConfig: CharacterConfig;
  onUpdate: (patch: Partial<CustomGLBAttachment>) => void;
}

export function GLBMaterialEditor({
  attachment,
  characterConfig,
  onUpdate,
}: GLBMaterialEditorProps) {
  const { t } = useLanguage();
  const mat: CustomGLBMaterialConfig =
    attachment.material ??
    createDefaultCustomGLBMaterial(
      characterConfig.materials.hairColor,
      characterConfig.materials.hairGradientColor,
      characterConfig.materials.hairHighlightColor,
    );

  const updateMat = (patch: Partial<CustomGLBMaterialConfig>, forceCustom = true) => {
    onUpdate({
      material: {
        ...mat,
        ...patch,
        mode: forceCustom ? 'custom' : (patch.mode ?? mat.mode),
      },
    });
  };

  const applyPreset = (
    presetId:
      | 'original'
      | 'sync_hair'
      | 'glossy_anime'
      | 'matte_clay'
      | 'metallic'
      | 'hologram'
      | 'neon',
  ) => {
    if (presetId === 'original') {
      updateMat({ mode: 'original' }, false);
      return;
    }
    if (presetId === 'sync_hair') {
      updateMat({
        mode: 'custom',
        baseColor: characterConfig.materials.hairColor,
        gradientColor: characterConfig.materials.hairGradientColor,
        gradientStrength: characterConfig.materials.hairSurface.gradientStrength,
        highlightColor: characterConfig.materials.hairHighlightColor,
        roughness: characterConfig.materials.hairSurface.roughness,
        glossiness: characterConfig.materials.hairSurface.glossiness,
        metallic: characterConfig.materials.hairSurface.metallic,
        sheen: 0.45,
        iridescence: 0.0,
        emissiveIntensity: 0.0,
        normalPattern: 'hair_strands',
        normalStrength: 1.0,
        useOriginalTexture: false,
      });
      return;
    }
    if (presetId === 'glossy_anime') {
      updateMat({
        mode: 'custom',
        roughness: 0.22,
        glossiness: 0.88,
        metallic: 0.05,
        sheen: 0.55,
        iridescence: 0.0,
        emissiveIntensity: 0.0,
        normalPattern: 'hair_strands',
        normalStrength: 0.85,
      });
      return;
    }
    if (presetId === 'matte_clay') {
      updateMat({
        mode: 'custom',
        roughness: 0.88,
        glossiness: 0.0,
        metallic: 0.0,
        sheen: 0.05,
        iridescence: 0.0,
        emissiveIntensity: 0.0,
        normalPattern: 'matte_porcelain',
        normalStrength: 0.7,
      });
      return;
    }
    if (presetId === 'metallic') {
      updateMat({
        mode: 'custom',
        roughness: 0.18,
        glossiness: 0.75,
        metallic: 0.92,
        sheen: 0.2,
        iridescence: 0.12,
        emissiveIntensity: 0.0,
      });
      return;
    }
    if (presetId === 'hologram') {
      updateMat({
        mode: 'custom',
        roughness: 0.16,
        glossiness: 0.92,
        metallic: 0.25,
        sheen: 0.6,
        iridescence: 1.0,
        emissiveIntensity: 0.2,
        opacity: 0.92,
      });
      return;
    }
    if (presetId === 'neon') {
      updateMat({
        mode: 'custom',
        roughness: 0.28,
        glossiness: 0.7,
        metallic: 0.1,
        emissiveColor: mat.baseColor,
        emissiveIntensity: 1.15,
      });
    }
  };

  return (
    <div className="space-y-2.5 pt-1">
      {/* Mode Selector: Original GLB vs Custom Shader */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#d4dae5]">
        <button
          type="button"
          onClick={() => updateMat({ mode: 'original' }, false)}
          className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors ${
            mat.mode === 'original'
              ? 'bg-[#eceff4] text-[#1f222e] shadow-xs'
              : 'text-[#4f5466] hover:text-[#1f222e]'
          }`}
        >
          {t('Original GLB', 'Asli GLB')}
        </button>
        <button
          type="button"
          onClick={() => updateMat({ mode: 'custom' })}
          className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors ${
            mat.mode === 'custom'
              ? 'bg-[#322d4c] text-[#eef1f7] shadow-xs'
              : 'text-[#4f5466] hover:text-[#1f222e]'
          }`}
        >
          {t('Custom Color & FX', 'Custom Warna & Efek')}
        </button>
      </div>

      {/* Quick Effect Presets */}
      <div>
        <div className="text-[11px] font-semibold text-[#3c404f] mb-1.5">
          {t('Quick Presets', 'Preset Cepat')}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {[
            { id: 'sync_hair', label: t('Match Hair', 'Ikut Rambut') },
            { id: 'glossy_anime', label: 'Glossy' },
            { id: 'matte_clay', label: 'Matte' },
            { id: 'metallic', label: 'Metallic' },
            { id: 'hologram', label: 'Hologram' },
            { id: 'neon', label: 'Neon Glow' },
          ].map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => applyPreset(pr.id as any)}
              className="px-2 py-1.5 text-[10px] font-medium rounded-md border border-[#c5ccd9] bg-[#eceff4] text-[#2c3040] hover:bg-[#dfe4ee] transition-colors truncate"
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>

      {/* Color & Gradient */}
      <div className="p-2.5 bg-[#dce1eb] border border-[#c8d0de] rounded-lg space-y-1.5">
        <div className="text-[11px] font-semibold text-[#1c1d26]">
          {t('Color & Gradient', 'Warna & Gradasi')}
        </div>

        <ColorField
          label={t('Primary Color (Top)', 'Warna Utama (Atas)')}
          value={mat.baseColor}
          onChange={(baseColor) => updateMat({ baseColor })}
        />

        {/* Quick Color & Gradient Swatches */}
        <div className="grid grid-cols-4 gap-1 pb-1">
          {HAIR_SWATCHES.map((sw) => {
            const active =
              mat.mode === 'custom' &&
              sw.hex.toLowerCase() === mat.baseColor.toLowerCase();
            return (
              <button
                key={sw.name}
                type="button"
                title={sw.name}
                onClick={() =>
                  updateMat({
                    baseColor: sw.hex,
                    gradientColor: sw.grad,
                    highlightColor: sw.hi,
                  })
                }
                className={`h-6 rounded border transition-transform hover:scale-[1.03] ${
                  active ? 'ring-2 ring-[#2f2a48] ring-offset-1 border-[#2f2a48]' : 'border-[#cfd5e2]'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${sw.hi} 0%, ${sw.hex} 45%, ${sw.grad} 100%)`,
                }}
              />
            );
          })}
        </div>

        <ColorField
          label={t('Gradient Color (Bottom)', 'Warna Gradasi (Bawah)')}
          value={mat.gradientColor}
          onChange={(gradientColor) => updateMat({ gradientColor })}
        />
        <SliderRow
          label={t('Gradient Strength', 'Kekuatan Gradasi')}
          value={mat.gradientStrength}
          min={0}
          max={1}
          step={0.01}
          onChange={(gradientStrength) => updateMat({ gradientStrength })}
        />

        <label className="flex items-center gap-2 pt-1 text-[11px] text-[#454a5c] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={mat.useOriginalTexture}
            onChange={(e) => updateMat({ useOriginalTexture: e.target.checked })}
            className="rounded border-[#c3cad8] accent-[#2f2a48]"
          />
          {t('Keep original GLB texture (if present)', 'Pertahankan tekstur bawaan GLB (jika ada)')}
        </label>
      </div>

      {/* Normal Map Surface */}
      <div className="p-2.5 bg-[#dce1eb] border border-[#c8d0de] rounded-lg space-y-1.5">
        <div className="text-[11px] font-semibold text-[#1c1d26]">
          {t('Normal Map & Texture', 'Normal Map & Tekstur')}
        </div>
        <OptionGrid<GLBNormalPatternId>
          value={mat.normalPattern}
          onChange={(normalPattern) => updateMat({ normalPattern })}
          options={[
            { id: 'smooth', label: t('Smooth / Orig', 'Halus / Asli') },
            { id: 'hair_strands', label: t('Hair Strands', 'Serat Rambut') },
            { id: 'silk_rib', label: t('Silk Rib', 'Serat Sutra') },
            { id: 'fabric_weave', label: t('Fabric Weave', 'Anyaman Kain') },
            { id: 'matte_porcelain', label: t('Porcelain Grain', 'Porselen Matte') },
            { id: 'wave_ripples', label: t('Wave Ripples', 'Riak Gelombang') },
          ]}
        />
        <SliderRow
          label={t('Normal Strength', 'Kekuatan Normal')}
          value={mat.normalStrength}
          min={0}
          max={2.2}
          step={0.05}
          format={(v) => `${v.toFixed(2)}x`}
          onChange={(normalStrength) => updateMat({ normalStrength })}
        />
      </div>

      {/* Glossy, Metallic & Extra Effects */}
      <div className="p-2.5 bg-[#dce1eb] border border-[#c8d0de] rounded-lg space-y-1">
        <div className="text-[11px] font-semibold text-[#1c1d26] mb-1">
          {t('Glossy, Metallic & Extra FX', 'Glossy, Metallic & Efek Lain')}
        </div>
        <SliderRow
          label={t('Glossy (Clearcoat)', 'Kilap (Clearcoat)')}
          value={mat.glossiness}
          min={0}
          max={1}
          step={0.01}
          onChange={(glossiness) => updateMat({ glossiness })}
        />
        <SliderRow
          label={t('Roughness (Smooth ↔ Rough)', 'Kekasaran (Halus ↔ Kasar)')}
          value={mat.roughness}
          min={0.04}
          max={1}
          step={0.01}
          onChange={(roughness) => updateMat({ roughness })}
        />
        <SliderRow
          label={t('Metallic', 'Metalik')}
          value={mat.metallic}
          min={0}
          max={1}
          step={0.01}
          onChange={(metallic) => updateMat({ metallic })}
        />
        <SliderRow
          label={t('Sheen (Soft Glow)', 'Sheen (Kilau Halus)')}
          value={mat.sheen}
          min={0}
          max={1}
          step={0.01}
          onChange={(sheen) => updateMat({ sheen })}
        />
        <ColorField
          label={t('Highlight / Sheen Tint', 'Warna Sorotan / Sheen')}
          value={mat.highlightColor}
          onChange={(highlightColor) => updateMat({ highlightColor })}
        />
        <SliderRow
          label={t('Iridescence (Rainbow / Holo)', 'Iridescence (Pelangi / Holo)')}
          value={mat.iridescence}
          min={0}
          max={1}
          step={0.01}
          onChange={(iridescence) => updateMat({ iridescence })}
        />
        <ColorField
          label={t('Emissive Glow Color', 'Warna Cahaya Emissive')}
          value={mat.emissiveColor}
          onChange={(emissiveColor) => updateMat({ emissiveColor })}
        />
        <SliderRow
          label={t('Glow / Emissive Intensity', 'Intensitas Cahaya / Glow')}
          value={mat.emissiveIntensity}
          min={0}
          max={2.0}
          step={0.02}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(emissiveIntensity) => updateMat({ emissiveIntensity })}
        />
        <SliderRow
          label={t('Opacity (Transparency)', 'Opasitas (Transparansi)')}
          value={mat.opacity}
          min={0.15}
          max={1}
          step={0.01}
          onChange={(opacity) => updateMat({ opacity })}
        />
        <label className="flex items-center gap-2 pt-1 text-[11px] text-[#454a5c] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={mat.doubleSide}
            onChange={(e) => updateMat({ doubleSide: e.target.checked })}
            className="rounded border-[#c3cad8] accent-[#2f2a48]"
          />
          {t('Double-Sided (render front & back)', 'Dua Sisi (render sisi depan & belakang)')}
        </label>
      </div>
    </div>
  );
}
