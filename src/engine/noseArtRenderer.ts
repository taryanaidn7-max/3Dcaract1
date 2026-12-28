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
  ctx.strokeStyle = `rgba(${r},${g},${b},0.94)`;
  ctx.fillStyle = `rgba(${r},${g},${b},0.94)`;

  const cx = w * 0.5;
  const cy = h * 0.52;

  if (style === 'angle_left') {
    // Classic anime `<` drawn nose line (slightly angled, tapering gracefully)
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(cx + 18, cy - 42);
    ctx.quadraticCurveTo(cx - 8, cy - 8, cx - 22, cy + 8);
    ctx.quadraticCurveTo(cx - 4, cy + 20, cx + 16, cy + 32);
    ctx.stroke();

    // Subtle soft warm cast tint inside the angle
    ctx.fillStyle = `rgba(${r},${g},${b},0.14)`;
    ctx.beginPath();
    ctx.moveTo(cx + 18, cy - 42);
    ctx.quadraticCurveTo(cx - 8, cy - 8, cx - 22, cy + 8);
    ctx.quadraticCurveTo(cx - 4, cy + 20, cx + 16, cy + 32);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'angle_right') {
    // Mirrored anime `>` drawn nose line
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 42);
    ctx.quadraticCurveTo(cx + 8, cy - 8, cx + 22, cy + 8);
    ctx.quadraticCurveTo(cx + 4, cy + 20, cx - 16, cy + 32);
    ctx.stroke();

    ctx.fillStyle = `rgba(${r},${g},${b},0.14)`;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 42);
    ctx.quadraticCurveTo(cx + 8, cy - 8, cx + 22, cy + 8);
    ctx.quadraticCurveTo(cx + 4, cy + 20, cx - 16, cy + 32);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'bridge_angle') {
    // Shonen/Seinen crisp bridge stroke descending into `<` nose tip
    ctx.lineWidth = strokeW * 0.82;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 78);
    ctx.quadraticCurveTo(cx + 4, cy - 34, cx - 20, cy + 12);
    ctx.lineTo(cx + 14, cy + 30);
    ctx.stroke();

    // Tiny subtle nostril accent opposite tip
    ctx.beginPath();
    ctx.arc(cx + 28, cy + 20, Math.max(2.2, strokeW * 0.28), 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'soft_shadow_l') {
    // Soft anime cel-shaded `<` nose shadow triangle + crisp edge line
    ctx.fillStyle = `rgba(${r},${g},${b},0.34)`;
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy - 58);
    ctx.quadraticCurveTo(cx - 6, cy - 12, cx - 24, cy + 10);
    ctx.lineTo(cx + 16, cy + 30);
    ctx.quadraticCurveTo(cx + 6, cy - 6, cx + 10, cy - 58);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = strokeW * 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy - 56);
    ctx.quadraticCurveTo(cx - 6, cy - 12, cx - 24, cy + 10);
    ctx.lineTo(cx + 14, cy + 29);
    ctx.stroke();
  } else if (style === 'dot_minimal') {
    // Minimal cute anime nose dot / micro-slash
    ctx.lineWidth = strokeW * 0.95;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 8);
    ctx.quadraticCurveTo(cx - 10, cy + 4, cx + 2, cy + 12);
    ctx.stroke();
  } else if (style === 'button_arc') {
    // Soft curved button-nose underscore arc + delicate nostril dashes
    ctx.lineWidth = strokeW * 0.88;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy + 10);
    ctx.quadraticCurveTo(cx, cy + 22, cx + 20, cy + 10);
    ctx.stroke();

    ctx.lineWidth = strokeW * 0.65;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 16);
    ctx.lineTo(cx - 8, cy + 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
