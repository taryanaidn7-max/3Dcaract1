import * as THREE from 'three';
import { NoseLineStyleId } from '../types/character';

/**
 * Generates a crisp 2D hand-drawn anime nose line decal texture (e.g. `<`, `>`, bridge + `<`,
 * soft shadow wedge, dot, or button arc) with user-adjustable stroke thickness.
 */
export function createDrawnNoseTexture(
  style: NoseLineStyleId,
  thickness: number,
  colorHex: string,
  anisotropy = 4,
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  if (style === 'none') {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const col = new THREE.Color(colorHex || '#6d4a44');
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const th = THREE.MathUtils.clamp(thickness || 1.0, 0.25, 2.8);
  const strokeW = 7.5 * th;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(${r},${g},${b},0.68)`;
  ctx.fillStyle = `rgba(${r},${g},${b},0.68)`;

  const cx = w * 0.5;
  const cy = h * 0.52;

  if (style === 'angle_left') {
    // Classic anime `<` drawn nose line (clean crisp stroke, zero dark shadow fill under nose)
    ctx.lineWidth = strokeW * 0.85;
    ctx.beginPath();
    ctx.moveTo(cx + 14, cy - 38);
    ctx.quadraticCurveTo(cx - 6, cy - 6, cx - 18, cy + 8);
    ctx.quadraticCurveTo(cx - 4, cy + 18, cx + 10, cy + 26);
    ctx.stroke();
  } else if (style === 'angle_right') {
    // Mirrored anime `>` drawn nose line (clean crisp stroke, zero dark shadow fill under nose)
    ctx.lineWidth = strokeW * 0.85;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 38);
    ctx.quadraticCurveTo(cx + 6, cy - 6, cx + 18, cy + 8);
    ctx.quadraticCurveTo(cx + 4, cy + 18, cx - 10, cy + 26);
    ctx.stroke();
  } else if (style === 'bridge_angle') {
    // Shonen/Seinen crisp bridge stroke descending into subtle `<` nose tip
    ctx.lineWidth = strokeW * 0.72;
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy - 72);
    ctx.quadraticCurveTo(cx + 3, cy - 30, cx - 16, cy + 10);
    ctx.lineTo(cx + 10, cy + 24);
    ctx.stroke();
  } else if (style === 'soft_shadow_l') {
    // Delicate clean anime nose edge stroke (no heavy dark mustache shadow fill)
    ctx.lineWidth = strokeW * 0.78;
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy - 52);
    ctx.quadraticCurveTo(cx - 5, cy - 10, cx - 20, cy + 8);
    ctx.lineTo(cx + 10, cy + 24);
    ctx.stroke();
  } else if (style === 'dot_minimal') {
    // Minimal cute anime nose dot / micro-slash
    ctx.lineWidth = strokeW * 0.82;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6);
    ctx.quadraticCurveTo(cx - 8, cy + 4, cx + 2, cy + 10);
    ctx.stroke();
  } else if (style === 'button_arc') {
    // Delicate vertical/angled tip highlight tick (no horizontal mustache curve under nose)
    ctx.lineWidth = strokeW * 0.72;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy - 14);
    ctx.quadraticCurveTo(cx - 8, cy + 2, cx + 2, cy + 12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
