import * as THREE from 'three';
import { EyeIrisMode, EyeStyleId } from '../types/character';

/**
 * Renders crisp 512x512 hand-illustrated 2D anime eyes onto a transparent CanvasTexture.
 * Orientation convention (viewed from front):
 *   x < 256 = OUTER temple side (eyeliner wings / lash flicks sweep left)
 *   x > 256 = INNER nose-bridge side
 * Left eye mirrors UV horizontally (u -> 1 - u) so outer wings sweep symmetrically to both temples.
 */
export function createDrawnEyeTexture(
  eyeColorHex: string,
  mode: EyeIrisMode,
  eyeStyle: EyeStyleId,
  anisotropy: number,
  forceWinkClosed = false,
): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  const cx = S * 0.52;
  const cy = S * 0.52;

  const base = new THREE.Color(eyeColorHex);
  const dark = base.clone().multiplyScalar(0.28);
  const deep = base.clone().multiplyScalar(0.14);
  const bright = base.clone().lerp(new THREE.Color('#ffffff'), 0.56);
  const softGlow = base.clone().lerp(new THREE.Color('#ffffff'), 0.72);

  const hexBase = `#${base.getHexString()}`;
  const hexDark = `#${dark.getHexString()}`;
  const hexDeep = `#${deep.getHexString()}`;
  const hexBright = `#${bright.getHexString()}`;
  const hexGlow = `#${softGlow.getHexString()}`;

  const ink = '#2b2029';
  const softInk = '#473642';

  const effectiveStyle: EyeStyleId = forceWinkClosed ? 'happy' : eyeStyle;

  // 1. PURE LINE / CLOSED / HAPPY / DEADPAN STYLES (Zero sclera, crisp tapered 2D brush strokes)
  if (effectiveStyle === 'closed') {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Graceful downward curved closed lash
    ctx.beginPath();
    ctx.moveTo(86, 250);
    ctx.quadraticCurveTo(256, 336, 426, 258);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 24;
    ctx.stroke();

    // Subtle delicate outer lash flicks
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(106, 268);
    ctx.quadraticCurveTo(72, 286, 56, 272);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(140, 286);
    ctx.quadraticCurveTo(116, 314, 96, 312);
    ctx.stroke();
    ctx.restore();
    return finalizeTexture(canvas, anisotropy);
  }

  if (effectiveStyle === 'happy') {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Joyful upward laughing crescent arc (^ ^)
    ctx.beginPath();
    ctx.moveTo(82, 294);
    ctx.quadraticCurveTo(256, 178, 426, 292);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 26;
    ctx.stroke();

    // Cute outer corner upward flick
    ctx.beginPath();
    ctx.moveTo(96, 282);
    ctx.quadraticCurveTo(64, 272, 52, 254);
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();
    return finalizeTexture(canvas, anisotropy);
  }

  if (effectiveStyle === 'tired_line') {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(92, 260);
    ctx.lineTo(422, 260);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 26;
    ctx.stroke();
    // Subtle bored upper crease
    ctx.beginPath();
    ctx.moveTo(132, 218);
    ctx.lineTo(378, 218);
    ctx.strokeStyle = 'rgba(65,48,58,0.45)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
    return finalizeTexture(canvas, anisotropy);
  }

  // 2. OPEN EYE STYLES — Define crisp eye aperture path (clipped sclera + iris + detailed upper lashes)
  const drawAperturePath = (style: EyeStyleId) => {
    ctx.beginPath();
    if (style === 'sharp_fierce') {
      // Cool angular anime eye with lifted outer temple corner
      ctx.moveTo(72, 186);
      ctx.quadraticCurveTo(246, 168, 426, 236);
      ctx.quadraticCurveTo(372, 344, 240, 342);
      ctx.quadraticCurveTo(126, 338, 72, 186);
    } else if (style === 'cat_slit') {
      // Sleek feline almond sweeping upward on the outer side
      ctx.moveTo(64, 176);
      ctx.quadraticCurveTo(234, 134, 426, 248);
      ctx.quadraticCurveTo(356, 360, 232, 356);
      ctx.quadraticCurveTo(116, 348, 64, 176);
    } else if (style === 'smug_half') {
      // Relaxed straight half-closed upper lid + soft rounded lower curve
      ctx.moveTo(76, 214);
      ctx.lineTo(426, 224);
      ctx.quadraticCurveTo(384, 346, 248, 348);
      ctx.quadraticCurveTo(122, 346, 76, 214);
    } else if (style === 'narrow') {
      // Sleek narrow almond eye
      ctx.moveTo(76, 232);
      ctx.quadraticCurveTo(256, 174, 430, 246);
      ctx.quadraticCurveTo(364, 332, 248, 332);
      ctx.quadraticCurveTo(136, 332, 76, 232);
    } else if (style === 'sleepy') {
      // Soft heavy droopy upper lid
      ctx.moveTo(86, 248);
      ctx.quadraticCurveTo(254, 182, 422, 236);
      ctx.quadraticCurveTo(382, 354, 248, 354);
      ctx.quadraticCurveTo(126, 352, 86, 248);
    } else if (style === 'wide_shock') {
      // Big circular startled eye
      ctx.ellipse(256, 262, 168, 178, 0, 0, Math.PI * 2);
    } else if (style === 'dot_cute') {
      // Adorable compact glossy oval doll-button eye
      ctx.ellipse(256, 268, 118, 146, 0, 0, Math.PI * 2);
    } else if (style === 'large_natural' || style === 'sparkle' || style === 'wink') {
      // Tall expressive classic anime eye
      ctx.ellipse(256, 266, 166, 166, 0, 0, Math.PI * 2);
    } else if (style === 'soft_anime') {
      // Warm gentle rounded anime eye slightly tilted down at outer corner
      ctx.moveTo(84, 268);
      ctx.bezierCurveTo(118, 134, 378, 132, 424, 258);
      ctx.bezierCurveTo(396, 386, 120, 392, 84, 268);
    } else if (style === 'shonen_hero') {
      // Bold determined angular shonen hero eye
      ctx.moveTo(64, 198);
      ctx.lineTo(256, 176);
      ctx.lineTo(432, 224);
      ctx.lineTo(416, 336);
      ctx.quadraticCurveTo(248, 350, 86, 326);
      ctx.closePath();
    } else if (style === 'stoic_cool') {
      // Sleek cool flat-lidded male anime eye
      ctx.moveTo(62, 218);
      ctx.lineTo(434, 232);
      ctx.quadraticCurveTo(382, 324, 248, 324);
      ctx.quadraticCurveTo(122, 324, 62, 218);
    } else if (style === 'dragon_slit') {
      // Fierce dramatic slanted feline/dragon anime eye
      ctx.moveTo(56, 168);
      ctx.quadraticCurveTo(242, 162, 434, 260);
      ctx.quadraticCurveTo(342, 344, 226, 338);
      ctx.quadraticCurveTo(116, 332, 56, 168);
    } else if (style === 'sharp_tsurime') {
      // Razor-sharp upturned anime rival eye
      ctx.moveTo(54, 174);
      ctx.quadraticCurveTo(238, 178, 434, 254);
      ctx.quadraticCurveTo(366, 342, 236, 336);
      ctx.quadraticCurveTo(114, 328, 54, 174);
    } else if (style === 'crimson_wing') {
      // Bold stylized winged warrior/demon-hunter eye
      ctx.moveTo(66, 184);
      ctx.quadraticCurveTo(248, 182, 430, 248);
      ctx.quadraticCurveTo(374, 336, 244, 336);
      ctx.quadraticCurveTo(126, 334, 66, 184);
    } else if (style === 'serious_glare') {
      // Heavy intense glare eye with low sharp angled top bar
      ctx.moveTo(62, 198);
      ctx.lineTo(436, 256);
      ctx.lineTo(414, 330);
      ctx.quadraticCurveTo(246, 340, 84, 314);
      ctx.closePath();
    } else if (style === 'calm_prince') {
      // Refined handsome bishonen almond eye
      ctx.moveTo(68, 224);
      ctx.quadraticCurveTo(248, 168, 430, 246);
      ctx.quadraticCurveTo(372, 340, 248, 340);
      ctx.quadraticCurveTo(126, 338, 68, 224);
    } else if (style === 'rinne_rings') {
      // Iconic sharp almond ocular-power eye
      ctx.moveTo(64, 214);
      ctx.quadraticCurveTo(250, 166, 432, 244);
      ctx.quadraticCurveTo(368, 342, 248, 342);
      ctx.quadraticCurveTo(124, 340, 64, 214);
    } else if (style === 'doe_gentle') {
      // Large sweet tareme droopy-outer-corner anime eye
      ctx.moveTo(80, 286);
      ctx.bezierCurveTo(106, 134, 376, 122, 428, 246);
      ctx.bezierCurveTo(404, 386, 126, 398, 80, 286);
    } else if (style === 'long_lash_glam') {
      // Elegant glamorous sweeping almond anime eye
      ctx.moveTo(68, 210);
      ctx.bezierCurveTo(128, 122, 368, 138, 428, 254);
      ctx.bezierCurveTo(384, 368, 132, 372, 68, 210);
    } else if (style === 'star_idol' || style === 'crescent_iris' || style === 'heart_shine' || style === 'doll_big_ring') {
      // Tall sparkling idol / shojo anime eye
      ctx.ellipse(256, 266, 168, 170, 0, 0, Math.PI * 2);
    } else if (style === 'almond_elegant') {
      // Refined sleek upturned almond eye
      ctx.moveTo(64, 212);
      ctx.bezierCurveTo(136, 134, 368, 136, 434, 250);
      ctx.bezierCurveTo(376, 356, 134, 362, 64, 212);
    } else if (style === 'droopy_puppy') {
      // Adorable droopy-corner big shiny puppy anime eye
      ctx.moveTo(76, 294);
      ctx.bezierCurveTo(100, 128, 378, 118, 430, 238);
      ctx.bezierCurveTo(408, 396, 126, 404, 76, 294);
    } else if (style === 'fierce_beast') {
      // Wide intense predator / beast-slit battle eye
      ctx.moveTo(46, 164);
      ctx.quadraticCurveTo(246, 152, 438, 252);
      ctx.quadraticCurveTo(360, 354, 234, 348);
      ctx.quadraticCurveTo(106, 340, 46, 164);
    } else if (style === 'fox_sly') {
      // Narrow mysterious kitsune/fox sly sweeping almond eye
      ctx.moveTo(52, 198);
      ctx.quadraticCurveTo(238, 176, 436, 260);
      ctx.quadraticCurveTo(340, 312, 232, 306);
      ctx.quadraticCurveTo(118, 298, 52, 198);
    } else if (style === 'sparkle_galaxy' || style === 'crying_teary' || style === 'classic_shojo') {
      // Extra tall luminous shojo / galaxy / teary anime eye
      ctx.ellipse(256, 266, 170, 176, 0, 0, Math.PI * 2);
    } else if (style === 'half_wink_smug') {
      // Confident low-lidded teasing smirk eye
      ctx.moveTo(64, 224);
      ctx.quadraticCurveTo(248, 214, 434, 236);
      ctx.quadraticCurveTo(376, 336, 248, 336);
      ctx.quadraticCurveTo(124, 334, 64, 224);
    } else if (style === 'cyber_hex' || style === 'cross_spark' || style === 'yandere_blank') {
      // Crisp sharp expressive anime oval
      ctx.moveTo(68, 206);
      ctx.quadraticCurveTo(250, 148, 430, 242);
      ctx.quadraticCurveTo(376, 360, 248, 360);
      ctx.quadraticCurveTo(120, 356, 68, 206);
    } else {
      // round_anime, cute_lash, spiral_hypno, dark_void, spiral_daze — classic harmonious anime doll oval
      ctx.ellipse(256, 268, 160, 158, 0, 0, Math.PI * 2);
    }
    ctx.closePath();
  };

  // Stylized eyes always show their expressive anime iris art; classic base shapes respect eyeIrisMode
  const stylizedAnimeIrises: EyeStyleId[] = [
    'sparkle',
    'cute_lash',
    'cat_slit',
    'sharp_fierce',
    'smug_half',
    'wide_shock',
    'spiral_hypno',
    'dark_void',
    'dot_cute',
    'wink',
    'star_idol',
    'long_lash_glam',
    'crescent_iris',
    'doe_gentle',
    'heart_shine',
    'doll_big_ring',
    'shonen_hero',
    'stoic_cool',
    'dragon_slit',
    'sharp_tsurime',
    'crimson_wing',
    'serious_glare',
    'calm_prince',
    'rinne_rings',
    'almond_elegant',
    'droopy_puppy',
    'fierce_beast',
    'fox_sly',
    'sparkle_galaxy',
    'crying_teary',
    'spiral_daze',
    'cross_spark',
    'cyber_hex',
    'yandere_blank',
    'half_wink_smug',
    'classic_shojo',
  ];
  const isDollReferenceBlank = mode === 'doll_reference' && !stylizedAnimeIrises.includes(effectiveStyle);

  // Fill sclera & iris clipped cleanly inside the aperture
  ctx.save();
  drawAperturePath(effectiveStyle);
  ctx.clip();

  if (isDollReferenceBlank) {
    // Clean sculpted porcelain doll eye matching Reference Images 1 & 3 (soft ivory sclera, subtle upper lid shade)
    const grd = ctx.createRadialGradient(256, 240, 24, 256, 270, 195);
    grd.addColorStop(0, '#fffdfb');
    grd.addColorStop(0.72, '#f6eeeb');
    grd.addColorStop(1, '#e6d8d4');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, S, S);

    // Very soft upper lash drop-shadow inside eye
    const topShad = ctx.createLinearGradient(0, 100, 0, 210);
    topShad.addColorStop(0, 'rgba(72,50,62,0.16)');
    topShad.addColorStop(1, 'rgba(72,50,62,0)');
    ctx.fillStyle = topShad;
    ctx.fillRect(0, 90, S, 130);
  } else if (effectiveStyle === 'dot_cute') {
    // Glossy deep dark doll-button eye with tinted lower depth & crisp catchlights
    const grd = ctx.createRadialGradient(256, 315, 18, 256, 266, 155);
    grd.addColorStop(0, `#${base.clone().lerp(new THREE.Color('#3b2c44'), 0.45).getHexString()}`);
    grd.addColorStop(0.68, '#231a24');
    grd.addColorStop(1, '#140e16');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, S, S);

    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.ellipse(212, 208, 36, 30, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.arc(302, 314, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (effectiveStyle === 'spiral_hypno') {
    // Crisp white sclera + concentric hypnotic anime rings
    ctx.fillStyle = '#faf7f6';
    ctx.fillRect(0, 0, S, S);

    const irisR = 132;
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, irisR);
    bg.addColorStop(0, hexBright);
    bg.addColorStop(1, hexBase);
    ctx.beginPath();
    ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.strokeStyle = hexDeep;
    [130, 100, 72, 44].forEach((r) => {
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#18121c';
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.ellipse(cx - 52, cy - 52, 24, 18, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (effectiveStyle === 'rinne_rings') {
    // Full-eye concentric anime ocular power ripples
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 185);
    bg.addColorStop(0, hexGlow);
    bg.addColorStop(0.55, hexBright);
    bg.addColorStop(1, hexBase);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = hexDeep;
    [164, 134, 104, 74, 46].forEach((r) => {
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.fillStyle = '#140f18';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(cx - 42, cy - 38, 18, 12, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (effectiveStyle === 'spiral_daze') {
    // Comic/anime dizzy continuous Archimedes spiral eye
    ctx.fillStyle = '#fcf9f8';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let step = 0; step <= 130; step++) {
      const a = step * 0.16;
      const rr = step * 1.05;
      const sx = cx + Math.cos(a) * rr;
      const sy = cy + Math.sin(a) * rr;
      if (step === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  } else {
    // Sclera base
    ctx.fillStyle = effectiveStyle === 'dark_void' ? '#16111b' : '#fbf8f7';
    ctx.fillRect(0, 0, S, S);

    // Subtle soft sclera shading near top eyelid
    if (effectiveStyle !== 'dark_void') {
      const sclShad = ctx.createLinearGradient(0, 120, 0, 260);
      sclShad.addColorStop(0, 'rgba(130,115,140,0.22)');
      sclShad.addColorStop(1, 'rgba(130,115,140,0)');
      ctx.fillStyle = sclShad;
      ctx.fillRect(0, 100, S, 180);
    }

    // Iris dimensions tailored to style
    const irisRx =
      effectiveStyle === 'wide_shock' || effectiveStyle === 'serious_glare'
        ? 68
        : effectiveStyle === 'stoic_cool' || effectiveStyle === 'shonen_hero'
          ? 84
          : effectiveStyle === 'sharp_fierce' ||
              effectiveStyle === 'smug_half' ||
              effectiveStyle === 'sharp_tsurime' ||
              effectiveStyle === 'crimson_wing' ||
              effectiveStyle === 'calm_prince'
            ? 94
            : effectiveStyle === 'narrow' || effectiveStyle === 'dragon_slit'
              ? 96
              : effectiveStyle === 'cat_slit'
                ? 106
                : effectiveStyle === 'doll_big_ring' || effectiveStyle === 'star_idol' || effectiveStyle === 'doe_gentle'
                  ? 126
                  : 118;
    const irisRy =
      effectiveStyle === 'wide_shock' || effectiveStyle === 'serious_glare'
        ? 70
        : effectiveStyle === 'stoic_cool' || effectiveStyle === 'shonen_hero'
          ? 84
          : effectiveStyle === 'sharp_fierce' ||
              effectiveStyle === 'smug_half' ||
              effectiveStyle === 'sharp_tsurime' ||
              effectiveStyle === 'crimson_wing' ||
              effectiveStyle === 'calm_prince'
            ? 94
            : effectiveStyle === 'narrow' || effectiveStyle === 'dragon_slit'
              ? 92
              : effectiveStyle === 'doll_big_ring' || effectiveStyle === 'star_idol' || effectiveStyle === 'doe_gentle'
                ? 136
                : 128;
    const irisCy =
      effectiveStyle === 'smug_half' || effectiveStyle === 'stoic_cool'
        ? 278
        : effectiveStyle === 'sharp_fierce' ||
            effectiveStyle === 'shonen_hero' ||
            effectiveStyle === 'sharp_tsurime' ||
            effectiveStyle === 'serious_glare'
          ? 268
          : effectiveStyle === 'wide_shock'
            ? 262
            : 270;

    // Multi-stop luminous anime iris gradient
    const irisGrad = ctx.createLinearGradient(0, irisCy - irisRy, 0, irisCy + irisRy);
    if (effectiveStyle === 'dark_void') {
      irisGrad.addColorStop(0, hexBright);
      irisGrad.addColorStop(0.45, hexBase);
      irisGrad.addColorStop(1, hexDark);
    } else {
      irisGrad.addColorStop(0, hexDeep);
      irisGrad.addColorStop(0.28, hexDark);
      irisGrad.addColorStop(0.58, hexBase);
      irisGrad.addColorStop(0.88, hexBright);
      irisGrad.addColorStop(1, hexGlow);
    }

    ctx.beginPath();
    ctx.ellipse(cx, irisCy, irisRx, irisRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = irisGrad;
    ctx.fill();

    // Crisp outer limbal ring
    ctx.lineWidth = effectiveStyle === 'wide_shock' ? 8 : 11;
    ctx.strokeStyle = effectiveStyle === 'dark_void' ? hexDark : hexDeep;
    ctx.stroke();

    // Soft radial inner anime sheen / crescent bounce light at lower iris
    const bounce = ctx.createRadialGradient(cx, irisCy + irisRy * 0.44, 6, cx, irisCy + irisRy * 0.44, irisRx * 0.72);
    bounce.addColorStop(0, 'rgba(255,255,255,0.78)');
    bounce.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    bounce.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bounce;
    ctx.beginPath();
    ctx.ellipse(cx, irisCy + irisRy * 0.42, irisRx * 0.72, irisRy * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle radial iris spokes for high-detail anime finish
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 3;
    for (let a = 0; a < 16; a++) {
      const ang = (a * Math.PI * 2) / 16;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * irisRx * 0.34, irisCy + Math.sin(ang) * irisRy * 0.34);
      ctx.lineTo(cx + Math.cos(ang) * irisRx * 0.86, irisCy + Math.sin(ang) * irisRy * 0.86);
      ctx.stroke();
    }
    ctx.restore();

    // Pupil
    ctx.fillStyle = hexDeep;
    if (effectiveStyle === 'cat_slit' || effectiveStyle === 'dragon_slit' || effectiveStyle === 'fierce_beast' || effectiveStyle === 'fox_sly') {
      ctx.beginPath();
      ctx.ellipse(cx, irisCy, irisRx * (effectiveStyle === 'fierce_beast' ? 0.14 : 0.18), irisRy * 0.80, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (effectiveStyle === 'wide_shock' || effectiveStyle === 'serious_glare' || effectiveStyle === 'yandere_blank') {
      ctx.beginPath();
      ctx.arc(cx, irisCy, irisRx * (effectiveStyle === 'yandere_blank' ? 0.22 : 0.30), 0, Math.PI * 2);
      ctx.fill();
    } else if (effectiveStyle === 'cyber_hex') {
      // Glowing digital hexagon reticle iris
      ctx.strokeStyle = hexGlow;
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const hx = cx + Math.cos(a) * irisRx * 0.68;
        const hy = irisCy + Math.sin(a) * irisRy * 0.68;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, irisCy, irisRx * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0d1018';
      ctx.beginPath();
      ctx.arc(cx, irisCy, irisRx * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (effectiveStyle === 'cross_spark') {
      // Dramatic crisp 4-point cross-spark pupil
      ctx.fillStyle = '#120d16';
      ctx.beginPath();
      ctx.ellipse(cx, irisCy, irisRx * 0.34, irisRy * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffef2';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? irisRx * 0.72 : irisRx * 0.14;
        const a = (i * Math.PI) / 4;
        const px = cx + Math.cos(a) * rr;
        const py = irisCy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (effectiveStyle === 'doll_big_ring') {
      // Prominent dark inner iris core + luminous outer colored ring
      ctx.beginPath();
      ctx.ellipse(cx, irisCy, irisRx * 0.52, irisRy * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hexGlow;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(cx, irisCy, irisRx * 0.76, irisRy * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(cx, irisCy - 4, irisRx * 0.36, irisRy * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Upper-eyelid cast shadow across top of iris (creates authentic anime depth!)
    const castY =
      effectiveStyle === 'smug_half'
        ? 258
        : effectiveStyle === 'sharp_fierce' || effectiveStyle === 'sleepy'
          ? 240
          : 218;
    const castGrad = ctx.createLinearGradient(0, 120, 0, castY);
    castGrad.addColorStop(0, 'rgba(20,14,28,0.42)');
    castGrad.addColorStop(0.75, 'rgba(20,14,28,0.22)');
    castGrad.addColorStop(1, 'rgba(20,14,28,0)');
    ctx.fillStyle = castGrad;
    ctx.fillRect(0, 100, S, castY - 90);

    // Specular anime catchlights
    if (effectiveStyle === 'sparkle' || effectiveStyle === 'star_idol') {
      // Bright 4-point idol star + big glossy highlight + twinkling dust
      const drawStar = (sx: number, sy: number, outer: number, inner: number, col: string) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? outer : inner;
          const a = (i * Math.PI) / 4;
          const px = sx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawStar(
        effectiveStyle === 'star_idol' ? cx : cx + 8,
        effectiveStyle === 'star_idol' ? irisCy - 2 : irisCy - 10,
        effectiveStyle === 'star_idol' ? 76 : 56,
        effectiveStyle === 'star_idol' ? 22 : 16,
        'rgba(255,253,230,0.98)',
      );
      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      ctx.beginPath();
      ctx.ellipse(cx - irisRx * 0.48, irisCy - irisRy * 0.36, 32, 24, -0.35, 0, Math.PI * 2);
      ctx.fill();
      [
        [cx + 50, irisCy + 54, 14],
        [cx - 42, irisCy + 62, 10],
        [cx + 62, irisCy - 38, 9],
      ].forEach(([dx, dy, dr]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (effectiveStyle === 'heart_shine') {
      // Cute glowing anime heart highlight in center-lower iris + glossy top catchlight
      const hx = cx + 6;
      const hy = irisCy + 12;
      ctx.fillStyle = 'rgba(255,235,244,0.95)';
      ctx.beginPath();
      ctx.moveTo(hx, hy + 34);
      ctx.bezierCurveTo(hx - 48, hy + 4, hx - 46, hy - 34, hx, hy - 12);
      ctx.bezierCurveTo(hx + 46, hy - 34, hx + 48, hy + 4, hx, hy + 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      ctx.beginPath();
      ctx.ellipse(cx - irisRx * 0.44, irisCy - irisRy * 0.38, 30, 22, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (effectiveStyle === 'crescent_iris') {
      // Luminous lower glowing crescent moon arc inside rich iris
      ctx.strokeStyle = 'rgba(255,255,255,0.90)';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, irisCy + 10, irisRx * 0.62, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      ctx.beginPath();
      ctx.ellipse(cx - irisRx * 0.42, irisCy - irisRy * 0.34, 28, 20, -0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (effectiveStyle === 'yandere_blank') {
      // Deliberately stark highlight-free shadowed yandere gaze (heavy dark upper shadow)
      const yanShad = ctx.createLinearGradient(0, 120, 0, 310);
      yanShad.addColorStop(0, 'rgba(12,8,18,0.72)');
      yanShad.addColorStop(0.65, 'rgba(12,8,18,0.34)');
      yanShad.addColorStop(1, 'rgba(12,8,18,0)');
      ctx.fillStyle = yanShad;
      ctx.fillRect(0, 100, S, 220);
    } else if (effectiveStyle === 'sparkle_galaxy') {
      // Cosmic galaxy constellation specks + twin glowing stars
      const specks = [
        [-48, -42, 26], [42, -32, 11], [54, 34, 15], [-34, 52, 12],
        [8, 66, 9], [-62, 12, 8], [26, -58, 7], [-10, -24, 6],
      ];
      specks.forEach(([dx, dy, dr], idx) => {
        ctx.fillStyle = idx === 0 ? 'rgba(255,255,255,0.98)' : idx % 2 === 0 ? 'rgba(255,244,195,0.92)' : 'rgba(215,240,255,0.90)';
        ctx.beginPath();
        ctx.arc(cx + dx, irisCy + dy, dr, 0, Math.PI * 2);
        ctx.fill();
      });
      // Center luminous galaxy star
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? 40 : 10;
        const a = (i * Math.PI) / 4;
        const px = cx + 22 + Math.cos(a) * rr;
        const py = irisCy + 14 + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (effectiveStyle === 'crying_teary') {
      // Shimmering teary pools along lower eyelid + extra glistening glossy catchlights
      const tearPool = ctx.createLinearGradient(0, 315, 0, 420);
      tearPool.addColorStop(0, 'rgba(215,242,255,0.12)');
      tearPool.addColorStop(0.55, 'rgba(235,250,255,0.82)');
      tearPool.addColorStop(1, 'rgba(255,255,255,0.94)');
      ctx.fillStyle = tearPool;
      ctx.beginPath();
      ctx.ellipse(256, 392, 164, 54, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      ctx.beginPath();
      ctx.ellipse(cx - irisRx * 0.44, irisCy - irisRy * 0.34, 34, 26, -0.32, 0, Math.PI * 2);
      ctx.fill();
      [
        [cx + 48, irisCy + 64, 20],
        [cx - 56, irisCy + 72, 16],
        [cx + 8, irisCy + 82, 14],
      ].forEach(([tx, ty, tr]) => {
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (effectiveStyle === 'classic_shojo' || effectiveStyle === 'droopy_puppy') {
      // Big watery multi-highlight classic shojo / puppy shine
      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      ctx.beginPath();
      ctx.ellipse(cx - irisRx * 0.44, irisCy - irisRy * 0.38, 36, 28, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(cx + irisRx * 0.38, irisCy + irisRy * 0.32, 22, 16, 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - irisRx * 0.30, irisCy + irisRy * 0.44, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'anime_glossy' || stylizedAnimeIrises.includes(effectiveStyle)) {
      ctx.fillStyle = 'rgba(255,255,255,0.97)';
      ctx.beginPath();
      ctx.ellipse(
        cx - irisRx * 0.42,
        irisCy - irisRy * 0.36,
        Math.max(16, irisRx * 0.25),
        Math.max(13, irisRy * 0.19),
        -0.35,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(cx + irisRx * 0.38, irisCy + irisRy * 0.30, Math.max(7, irisRx * 0.11), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.84)';
      ctx.beginPath();
      ctx.arc(cx - irisRx * 0.34, irisCy - irisRy * 0.30, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. CRISP HAND-INKED UPPER EYELINER & LASHES (No lower eyelid clutter!)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (effectiveStyle === 'sharp_fierce') {
    // Bold tapered winged shonen/anime eyeliner
    ctx.beginPath();
    ctx.moveTo(40, 158);
    ctx.quadraticCurveTo(232, 146, 434, 238);
    ctx.quadraticCurveTo(246, 178, 76, 198);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    // Subtle outer corner flick
    ctx.beginPath();
    ctx.moveTo(74, 188);
    ctx.lineTo(36, 142);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 12;
    ctx.stroke();
  } else if (effectiveStyle === 'cat_slit') {
    // Dramatic winged feline eyeliner sweeping up toward outer temple
    ctx.beginPath();
    ctx.moveTo(28, 134);
    ctx.quadraticCurveTo(212, 118, 430, 248);
    ctx.quadraticCurveTo(236, 152, 72, 192);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (effectiveStyle === 'smug_half') {
    // Confident straight thick upper lash bar
    ctx.beginPath();
    ctx.moveTo(54, 206);
    ctx.lineTo(432, 220);
    ctx.lineTo(426, 236);
    ctx.lineTo(76, 228);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (effectiveStyle === 'narrow') {
    ctx.beginPath();
    ctx.moveTo(64, 224);
    ctx.quadraticCurveTo(254, 158, 434, 244);
    ctx.quadraticCurveTo(256, 184, 78, 238);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (effectiveStyle === 'sleepy') {
    ctx.beginPath();
    ctx.moveTo(76, 244);
    ctx.quadraticCurveTo(254, 168, 428, 232);
    ctx.quadraticCurveTo(254, 196, 88, 256);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (effectiveStyle === 'wide_shock') {
    // Clean delicate crisp outline around the wide startled eye
    ctx.beginPath();
    ctx.ellipse(256, 262, 168, 178, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 18;
    ctx.stroke();
  } else if (effectiveStyle === 'dot_cute') {
    // Tiny cute soft top accent
    ctx.beginPath();
    ctx.ellipse(256, 268, 122, 148, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    ctx.stroke();
  } else if (effectiveStyle === 'shonen_hero') {
    // Crisp bold shonen hero angular frame
    ctx.beginPath();
    ctx.moveTo(48, 192);
    ctx.lineTo(256, 162);
    ctx.lineTo(438, 222);
    ctx.lineTo(428, 238);
    ctx.lineTo(256, 186);
    ctx.lineTo(72, 210);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    // Subtle sharp lower outer corner edge
    ctx.beginPath();
    ctx.moveTo(88, 326);
    ctx.quadraticCurveTo(248, 350, 412, 336);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 9;
    ctx.stroke();
  } else if (effectiveStyle === 'stoic_cool') {
    // Clean cool straight flat upper bar + crisp minimal lower frame
    ctx.beginPath();
    ctx.moveTo(46, 208);
    ctx.lineTo(438, 228);
    ctx.lineTo(432, 244);
    ctx.lineTo(66, 232);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(118, 322);
    ctx.quadraticCurveTo(248, 330, 382, 322);
    ctx.strokeStyle = softInk;
    ctx.lineWidth = 8;
    ctx.stroke();
  } else if (effectiveStyle === 'dragon_slit') {
    // Stylized violet/indigo winged dragon eyeliner sweeping down around outer eye
    ctx.beginPath();
    ctx.moveTo(22, 134);
    ctx.quadraticCurveTo(228, 136, 440, 258);
    ctx.quadraticCurveTo(246, 174, 70, 184);
    ctx.closePath();
    ctx.fillStyle = '#4e55a8';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(44, 158);
    ctx.quadraticCurveTo(234, 156, 436, 260);
    ctx.quadraticCurveTo(244, 182, 64, 192);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(74, 304);
    ctx.quadraticCurveTo(234, 344, 424, 272);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.stroke();
  } else if (effectiveStyle === 'sharp_tsurime') {
    // Razor sharp upturned anime rival eyeliner
    ctx.beginPath();
    ctx.moveTo(26, 146);
    ctx.quadraticCurveTo(230, 158, 438, 252);
    ctx.quadraticCurveTo(242, 190, 62, 192);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (effectiveStyle === 'crimson_wing') {
    // Dramatic crimson-orange outer eyeliner accent + black inner lash line
    ctx.beginPath();
    ctx.moveTo(24, 144);
    ctx.quadraticCurveTo(88, 294, 186, 344);
    ctx.quadraticCurveTo(106, 336, 52, 236);
    ctx.closePath();
    ctx.fillStyle = '#e55432';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(44, 166);
    ctx.quadraticCurveTo(242, 168, 434, 248);
    ctx.quadraticCurveTo(248, 194, 70, 198);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (effectiveStyle === 'serious_glare') {
    // Thick fierce angled brow-shadowed upper lash bar
    ctx.beginPath();
    ctx.moveTo(42, 178);
    ctx.lineTo(442, 248);
    ctx.lineTo(432, 268);
    ctx.lineTo(60, 214);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(96, 316);
    ctx.quadraticCurveTo(248, 342, 412, 330);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 9;
    ctx.stroke();
  } else if (effectiveStyle === 'calm_prince' || effectiveStyle === 'rinne_rings') {
    // Refined sleek bishonen upper & delicate lower lash lines
    ctx.beginPath();
    ctx.moveTo(46, 214);
    ctx.quadraticCurveTo(246, 150, 436, 244);
    ctx.quadraticCurveTo(248, 178, 72, 232);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(116, 334);
    ctx.quadraticCurveTo(250, 346, 384, 332);
    ctx.strokeStyle = softInk;
    ctx.lineWidth = 8;
    ctx.stroke();
  } else if (effectiveStyle === 'long_lash_glam') {
    // Glamorous winged upper liner + dramatic sweeping outer lashes
    ctx.beginPath();
    ctx.moveTo(34, 164);
    ctx.bezierCurveTo(114, 108, 372, 118, 432, 254);
    ctx.bezierCurveTo(372, 152, 132, 146, 74, 222);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    [
      [68, 198, 16, 146, 14],
      [98, 162, 36, 104, 13],
      [138, 136, 86, 78, 11],
      [186, 118, 154, 68, 9],
    ].forEach(([x0, y0, x1, y1, lw]) => {
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 - 16, x1, y1);
      ctx.stroke();
    });
  } else if (effectiveStyle === 'fox_sly') {
    // Sleek sweeping upturned fox/kitsune eyeliner
    ctx.beginPath();
    ctx.moveTo(22, 174);
    ctx.quadraticCurveTo(234, 152, 440, 258);
    ctx.quadraticCurveTo(238, 192, 62, 212);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else if (effectiveStyle === 'fierce_beast') {
    // Bold predatory thick winged eyeliner + dark lower frame
    ctx.beginPath();
    ctx.moveTo(18, 136);
    ctx.quadraticCurveTo(234, 134, 442, 252);
    ctx.quadraticCurveTo(246, 178, 56, 182);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(78, 316);
    ctx.quadraticCurveTo(238, 354, 420, 272);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 12;
    ctx.stroke();
  } else if (effectiveStyle === 'almond_elegant' || effectiveStyle === 'half_wink_smug') {
    // Silky winged almond liner
    ctx.beginPath();
    ctx.moveTo(32, effectiveStyle === 'half_wink_smug' ? 210 : 186);
    ctx.quadraticCurveTo(238, effectiveStyle === 'half_wink_smug' ? 196 : 122, 436, 248);
    ctx.quadraticCurveTo(246, effectiveStyle === 'half_wink_smug' ? 228 : 158, 70, effectiveStyle === 'half_wink_smug' ? 236 : 220);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  } else {
    // Classic clean curved anime doll upper lash arch (thickest at top center, gently tapered at inner/outer ends)
    const archY =
      effectiveStyle === 'large_natural' ||
      effectiveStyle === 'sparkle' ||
      effectiveStyle === 'wink' ||
      effectiveStyle === 'star_idol' ||
      effectiveStyle === 'crescent_iris' ||
      effectiveStyle === 'heart_shine' ||
      effectiveStyle === 'doll_big_ring' ||
      effectiveStyle === 'doe_gentle' ||
      effectiveStyle === 'droopy_puppy' ||
      effectiveStyle === 'sparkle_galaxy' ||
      effectiveStyle === 'crying_teary' ||
      effectiveStyle === 'classic_shojo'
        ? 96
        : 106;
    ctx.beginPath();
    ctx.moveTo(86, effectiveStyle === 'doe_gentle' || effectiveStyle === 'droopy_puppy' ? 288 : 266);
    ctx.bezierCurveTo(106, archY - 12, 398, archY - 12, 424, 262);
    ctx.bezierCurveTo(392, archY + 28, 118, archY + 28, 86, effectiveStyle === 'doe_gentle' || effectiveStyle === 'droopy_puppy' ? 288 : 266);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();

    // Fluttering individual outer eyelashes for expressive cute/shojo styles
    if (
      effectiveStyle === 'cute_lash' ||
      effectiveStyle === 'sparkle' ||
      effectiveStyle === 'wink' ||
      effectiveStyle === 'star_idol' ||
      effectiveStyle === 'heart_shine' ||
      effectiveStyle === 'crescent_iris' ||
      effectiveStyle === 'doe_gentle' ||
      effectiveStyle === 'droopy_puppy' ||
      effectiveStyle === 'sparkle_galaxy' ||
      effectiveStyle === 'crying_teary' ||
      effectiveStyle === 'classic_shojo'
    ) {
      const spikes: Array<[number, number, number, number, number]> =
        effectiveStyle === 'cute_lash' || effectiveStyle === 'star_idol' || effectiveStyle === 'classic_shojo'
          ? [
              [96, 212, 42, 176, 12],
              [124, 168, 66, 122, 11],
              [168, 134, 126, 86, 10],
              [224, 112, 206, 68, 9],
            ]
          : [
              [94, 216, 48, 184, 11],
              [122, 172, 78, 136, 10],
            ];
      ctx.strokeStyle = ink;
      spikes.forEach(([x0, y0, x1, y1, lw]) => {
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 - 12, x1, y1);
        ctx.stroke();
      });
    }
  }

  // Subtle delicate upper eyelid crease only for expressive anime styles (never on doll_reference)
  if (!isDollReferenceBlank && effectiveStyle !== 'dot_cute' && effectiveStyle !== 'dark_void') {
    ctx.beginPath();
    ctx.moveTo(132, 118);
    ctx.quadraticCurveTo(256, 78, 378, 126);
    ctx.strokeStyle = softInk;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  ctx.restore();
  return finalizeTexture(canvas, anisotropy);
}

function finalizeTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
