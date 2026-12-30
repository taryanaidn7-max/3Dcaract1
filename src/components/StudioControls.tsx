import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

interface SectionTitleProps {
  title: string;
  action?: React.ReactNode;
}

export function SectionTitle({ title, action }: SectionTitleProps) {
  return (
    <div className="flex items-center justify-between pt-4 pb-2 first:pt-1 border-b border-[#e4e8f0] mb-3">
      <h3 className="text-[13px] font-semibold tracking-tight text-[#1c1d26]">{title}</h3>
      {action}
    </div>
  );
}

export interface TouchSafeSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (val: number) => void;
  ariaLabel?: string;
  variant?: 'light' | 'dark';
  accentClass?: string;
  className?: string;
}

function quantizeSliderValue(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, raw));
  if (step <= 0) return clamped;
  const steps = Math.round((clamped - min) / step);
  const next = Math.min(max, Math.max(min, min + steps * step));
  const stepStr = String(step);
  const dotIdx = stepStr.indexOf('.');
  const decimals = dotIdx >= 0 ? stepStr.length - dotIdx - 1 : 0;
  return decimals > 0 ? Number(next.toFixed(Math.min(decimals, 6))) : Math.round(next);
}

/**
 * Custom accessible slider engineered for mobile & desktop:
 * - Desktop (mouse/pen): instant click-to-jump and smooth horizontal drag.
 * - Mobile (touch): NEVER alters value on touchstart or during vertical page scrolling;
 *   only activates slider dragging when the finger moves deliberately horizontally
 *   (|dx| > |dy| * 1.35 past a 7px deadzone).
 */
export function TouchSafeSlider({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  ariaLabel,
  variant = 'light',
  accentClass,
  className = 'w-full',
}: TouchSafeSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const propsRef = useRef({ value, min, max, step, onChange });
  propsRef.current = { value, min, max, step, onChange };

  const computeFromClientX = (clientX: number, rect?: DOMRect): number => {
    const el = trackRef.current;
    const r = rect ?? el?.getBoundingClientRect();
    const { min: lo, max: hi, step: st, value: cur } = propsRef.current;
    if (!r || r.width <= 0) return cur;
    const ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    return quantizeSliderValue(lo + ratio * (hi - lo), lo, hi, st);
  };

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    let intent: 'idle' | 'pending' | 'horizontal' | 'vertical' = 'idle';
    let startX = 0;
    let startY = 0;
    let activeTouchId: number | null = null;
    let cachedRect: DOMRect | null = null;

    const findTouch = (list: TouchList): Touch | null => {
      if (activeTouchId === null) return list[0] ?? null;
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === activeTouchId) return list[i];
      }
      return null;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      activeTouchId = t.identifier;
      startX = t.clientX;
      startY = t.clientY;
      cachedRect = el.getBoundingClientRect();
      intent = 'pending';
      // Intentionally do NOT call preventDefault or change value here so vertical scroll works seamlessly
    };

    const onTouchMove = (e: TouchEvent) => {
      if (intent === 'idle' || intent === 'vertical') return;
      const t = findTouch(e.touches);
      if (!t) return;

      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (intent === 'pending') {
        const dist = Math.hypot(dx, dy);
        if (dist < 7) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.35) {
          intent = 'horizontal';
          setDragging(true);
        } else {
          // Vertical or diagonal scroll — release immediately without touching slider value
          intent = 'vertical';
          return;
        }
      }

      if (intent === 'horizontal') {
        if (e.cancelable) e.preventDefault();
        const nextVal = computeFromClientX(t.clientX, cachedRect ?? undefined);
        if (nextVal !== propsRef.current.value) {
          propsRef.current.onChange(nextVal);
        }
      }
    };

    const onTouchEnd = () => {
      if (intent === 'horizontal') {
        setDragging(false);
      }
      intent = 'idle';
      activeTouchId = null;
      cachedRect = null;
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Touch is handled exclusively by the scroll-safe touch listeners above
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;
    e.preventDefault();
    const el = trackRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    const nextVal = computeFromClientX(e.clientX);
    if (nextVal !== value) onChange(nextVal);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (!dragging) return;
    const nextVal = computeFromClientX(e.clientX);
    if (nextVal !== value) onChange(nextVal);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (dragging) {
      setDragging(false);
      try {
        trackRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let next = value;
    const bigStep = step * 5;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = value + step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = value - step;
    else if (e.key === 'PageUp') next = value + bigStep;
    else if (e.key === 'PageDown') next = value - bigStep;
    else if (e.key === 'Home') next = min;
    else if (e.key === 'End') next = max;
    else return;
    e.preventDefault();
    const q = quantizeSliderValue(next, min, max, step);
    if (q !== value) onChange(q);
  };

  const span = max - min;
  const pct = span > 0 ? Math.min(100, Math.max(0, ((value - min) / span) * 100)) : 0;

  const isDark = variant === 'dark';
  const trackBg = isDark ? 'bg-white/15' : 'bg-[#ccd3e0]';
  const fillBg = accentClass ?? (isDark ? 'bg-indigo-400' : 'bg-[#322d4c]');
  const thumbCls = isDark
    ? 'bg-[#e6eaf2] border-indigo-400 shadow-sm'
    : 'bg-[#eceff4] border-[#322d4c] shadow-xs';

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      style={{ touchAction: 'pan-y' }}
      className={`relative h-5 flex items-center select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#383254] rounded-full ${className}`}
    >
      <div className={`relative w-full h-[5px] rounded-full ${trackBg} overflow-hidden`}>
        <div
          className={`absolute left-0 top-0 bottom-0 rounded-full ${fillBg}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div
        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[15px] h-[15px] rounded-full border-2 pointer-events-none transition-transform ${thumbCls} ${
          dragging ? 'scale-115' : 'scale-100'
        }`}
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (val: number) => string;
  onChange: (val: number) => void;
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 0.01,
  format,
  onChange,
}: SliderRowProps) {
  const display = format ? format(value) : `${Math.round(value * 100)}%`;
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[12px] font-medium text-[#3c404f]">{label}</span>
        <span className="text-[11px] font-mono-tabular text-[#676c7e]">{display}</span>
      </div>
      <TouchSafeSlider
        ariaLabel={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

interface OptionItem<T extends string> {
  id: T;
  label: string;
}

interface OptionGridProps<T extends string> {
  options: OptionItem<T>[];
  value: T;
  columns?: 2 | 3;
  onChange: (id: T) => void;
}

export function OptionGrid<T extends string>({
  options,
  value,
  columns = 2,
  onChange,
}: OptionGridProps<T>) {
  return (
    <div
      className={`grid gap-1.5 ${
        columns === 3 ? 'grid-cols-3' : 'grid-cols-2'
      }`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`px-2.5 py-2 text-[12px] font-medium rounded-lg border text-left transition-colors truncate whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#383254] ${
              active
                ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                : 'bg-[#eceff4] text-[#2e313e] border-[#c8d0de] hover:border-[#a7b2c7] hover:bg-[#dfe4ee]'
            }`}
            title={opt.label}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  swatches?: Array<{ name: string; hex: string }>;
}

export function ColorField({ label, value, onChange, swatches }: ColorFieldProps) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[12px] font-medium text-[#3c404f]">{label}</span>
        <label className="flex items-center gap-2 cursor-pointer">
          <span className="text-[11px] font-mono-tabular text-[#676c7e] uppercase">{value}</span>
          <span
            className="w-6 h-6 rounded-md border border-[#cfd5e2] shadow-xs inline-block shrink-0"
            style={{ backgroundColor: value }}
          />
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="sr-only"
          />
        </label>
      </div>
      {swatches && swatches.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {swatches.map((sw) => {
            const active = sw.hex.toLowerCase() === value.toLowerCase();
            return (
              <button
                key={sw.name}
                type="button"
                title={sw.name}
                onClick={() => onChange(sw.hex)}
                className={`w-6 h-6 rounded-md border transition-transform hover:scale-105 ${
                  active ? 'ring-2 ring-[#2f2a48] ring-offset-1 border-[#2f2a48]' : 'border-[#cbd2df]'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SegmentedSubTabsProps<T extends string> {
  tabs: Array<{ id: T; label: string }>;
  active: T;
  onChange: (id: T) => void;
}

export function SegmentedSubTabs<T extends string>({
  tabs,
  active,
  onChange,
}: SegmentedSubTabsProps<T>) {
  return (
    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#d4dae5] mb-3">
      {tabs.map((t) => {
        const isOn = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`flex-1 py-1.5 px-2 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap truncate ${
              isOn
                ? 'bg-[#eceff4] text-[#1f222e] shadow-xs'
                : 'text-[#4f5466] hover:text-[#1f222e]'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

interface JogPositionPadProps {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  stepSize?: number;
  onStepSizeChange?: (step: number) => void;
  onChange: (axis: 'offsetX' | 'offsetY' | 'offsetZ', nextValue: number) => void;
  onReset: () => void;
  title?: string;
}

const JOG_STEPS = [
  { label: '1 mm', value: 0.001 },
  { label: '5 mm', value: 0.005 },
  { label: '15 mm', value: 0.015 },
];

export function JogPositionPad({
  offsetX,
  offsetY,
  offsetZ,
  stepSize = 0.005,
  onStepSizeChange,
  onChange,
  onReset,
  title,
}: JogPositionPadProps) {
  const { t } = useLanguage();
  const [localStep, setLocalStep] = React.useState(stepSize);
  const activeStep = onStepSizeChange ? stepSize : localStep;
  const setActiveStep = onStepSizeChange ?? setLocalStep;
  const resolvedTitle = title ?? t('Position Jog (Nudge)', 'Jog Posisi (Geser)');

  const roundVal = (n: number) => Math.round(n * 10000) / 10000;

  const axes: Array<{
    key: 'offsetX' | 'offsetY' | 'offsetZ';
    label: string;
    negLabel: string;
    posLabel: string;
    value: number;
  }> = [
    { key: 'offsetX', label: t('X (Left / Right)', 'X (Kiri / Kanan)'), negLabel: t('◀ Right', '◀ Kanan'), posLabel: t('Left ▶', 'Kiri ▶'), value: offsetX },
    { key: 'offsetY', label: t('Y (Down / Up)', 'Y (Turun / Naik)'), negLabel: t('▼ Down', '▼ Turun'), posLabel: t('Up ▲', 'Naik ▲'), value: offsetY },
    { key: 'offsetZ', label: t('Z (Back / Front)', 'Z (Mundur / Maju)'), negLabel: t('◀ Back', '◀ Mundur'), posLabel: t('Front ▶', 'Maju ▶'), value: offsetZ },
  ];

  return (
    <div className="p-2.5 bg-[#dce1eb] border border-[#c8d0de] rounded-lg space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#1f222e]">{resolvedTitle}</span>
        <div className="flex items-center gap-1">
          {JOG_STEPS.map((st) => (
            <button
              key={st.label}
              type="button"
              onClick={() => setActiveStep(st.value)}
              className={`px-1.5 py-0.5 text-[10px] font-mono-tabular rounded border transition-colors ${
                Math.abs(activeStep - st.value) < 0.0001
                  ? 'bg-[#322d4c] text-[#eef1f7] border-[#322d4c]'
                  : 'bg-[#eceff4] text-[#4c5163] border-[#c4ccda] hover:bg-[#dfe4ee]'
              }`}
            >
              {st.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onReset}
            className="ml-1 px-1.5 py-0.5 text-[10px] font-medium rounded border border-[#c4ccda] bg-[#eceff4] text-[#454a5c] hover:bg-[#dfe4ee]"
            title={t('Reset position', 'Reset posisi')}
          >
            Reset
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        {axes.map((ax) => (
          <div key={ax.key} className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#454a5c] w-[104px] shrink-0 truncate">{ax.label}</span>
            <div className="flex items-center gap-1 flex-1 justify-end">
              <button
                type="button"
                onClick={() => onChange(ax.key, roundVal(ax.value - activeStep))}
                className="px-2 py-1 text-[11px] font-medium rounded bg-[#eceff4] border border-[#c0c8d6] text-[#2c3040] hover:bg-[#dfe4ee] active:scale-95 transition-all"
              >
                {ax.negLabel}
              </button>
              <span className="w-[54px] text-center text-[11px] font-mono-tabular text-[#4c5163]">
                {(ax.value * 1000).toFixed(0)}mm
              </span>
              <button
                type="button"
                onClick={() => onChange(ax.key, roundVal(ax.value + activeStep))}
                className="px-2 py-1 text-[11px] font-medium rounded bg-[#eceff4] border border-[#c0c8d6] text-[#2c3040] hover:bg-[#dfe4ee] active:scale-95 transition-all"
              >
                {ax.posLabel}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

