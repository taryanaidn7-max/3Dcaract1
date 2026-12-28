import React, { useEffect, useRef, useState } from 'react';

export interface JoystickVector {
  x: number;
  y: number;
  magnitude: number;
  active: boolean;
}

interface VirtualJoystickProps {
  onChange: (vec: JoystickVector) => void;
  label?: string;
  runLabel?: string;
}

const MAX_RADIUS_PX = 28;
const DEADZONE = 0.1;

export function VirtualJoystick({ onChange, label = 'Gerak', runLabel = 'Lari' }: VirtualJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [thumbOffset, setThumbOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState<boolean>(false);
  const [isRunningZone, setIsRunningZone] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      onChangeRef.current({ x: 0, y: 0, magnitude: 0, active: false });
    };
  }, []);

  const updateFromClientPos = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, MAX_RADIUS_PX);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;
    const knobX = nx * clampedDist;
    const knobY = ny * clampedDist;
    setThumbOffset({ x: knobX, y: knobY });

    const rawMag = clampedDist / MAX_RADIUS_PX;
    if (rawMag <= DEADZONE) {
      setIsRunningZone(false);
      onChangeRef.current({ x: 0, y: 0, magnitude: 0, active: true });
      return;
    }
    const scaledMag = (rawMag - DEADZONE) / (1 - DEADZONE);
    setIsRunningZone(scaledMag >= 0.78);
    onChangeRef.current({
      x: nx * scaledMag,
      y: ny * scaledMag,
      magnitude: scaledMag,
      active: true,
    });
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setIsRunningZone(false);
    setThumbOffset({ x: 0, y: 0 });
    onChangeRef.current({ x: 0, y: 0, magnitude: 0, active: false });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    resetStick();
  };

  return (
    <div className="flex flex-col items-center gap-0.5 select-none touch-none">
      <div
        ref={padRef}
        role="application"
        aria-label={label}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-20 h-20 sm:w-[90px] sm:h-[90px] rounded-full border shadow-sm touch-none cursor-grab active:cursor-grabbing flex items-center justify-center transition-colors ${
          active
            ? isRunningZone
              ? 'bg-[#141722]/48 border-[#f4be6c]/70'
              : 'bg-[#141722]/46 border-white/35'
            : 'bg-[#141722]/28 border-white/18 hover:border-white/32'
        }`}
      >
        {/* Outer run-threshold subtle ring */}
        <div
          className={`pointer-events-none absolute inset-2 rounded-full border border-dashed transition-colors ${
            isRunningZone ? 'border-[#f4be6c]/55' : 'border-white/14'
          }`}
        />

        {/* Subtle directional guide ticks */}
        <div className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/35" />
        <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/35" />
        <div className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/35" />
        <div className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/35" />

        {/* Analog thumb nub */}
        <div
          className={`pointer-events-none w-8 h-8 sm:w-9 sm:h-9 rounded-full border shadow-sm flex items-center justify-center transition-colors ${
            active
              ? isRunningZone
                ? 'bg-[#f4be6c]/85 border-[#ffe3b3] text-[#1c1d26]'
                : 'bg-[#e7ecf7]/80 border-white text-[#1c1d26]'
              : 'bg-[#ffffff]/20 border-white/30 text-[#d5dbee]'
          }`}
          style={{
            transform: `translate3d(${thumbOffset.x.toFixed(1)}px, ${thumbOffset.y.toFixed(1)}px, 0)`,
          }}
        >
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              active ? 'bg-[#1c1d26]/40' : 'bg-white/35'
            }`}
          />
        </div>
      </div>

      <span className="px-1.5 py-0.5 rounded bg-[#141722]/32 border border-white/12 text-[9px] font-medium text-white/90 leading-none">
        {isRunningZone ? runLabel : label}
      </span>
    </div>
  );
}
