let audioCtx: AudioContext | null = null;
let masterVolume = 0.85;

export function setMasterAudioVolume(vol: number): void {
  masterVolume = Math.max(0, Math.min(1, vol));
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSoftClick(enabled: boolean): void {
  if (!enabled || masterVolume <= 0.01) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(260, now + 0.045);
  gain.gain.setValueAtTime(0.085 * masterVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

export function playLampSwitch(enabled: boolean, on: boolean): void {
  if (!enabled || masterVolume <= 0.01) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(on ? 680 : 420, now);
  osc.frequency.exponentialRampToValueAtTime(on ? 880 : 280, now + 0.06);
  gain.gain.setValueAtTime(0.075 * masterVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

export function playCozyChime(enabled: boolean, isNight = false): void {
  if (!enabled || masterVolume <= 0.01) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const notes = isNight ? [392.0, 493.88, 587.33] : [523.25, 659.25, 783.99];
  const now = ctx.currentTime;
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const start = now + idx * 0.075;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.06 * masterVolume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.48);
  });
}
