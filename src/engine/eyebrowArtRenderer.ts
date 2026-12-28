import * as THREE from 'three';
import { EyebrowStyleId } from '../types/character';

/**
 * Renders crisp 2D hand-drawn anime eyebrow art onto a 512x512 transparent canvas.
 * Orientation matches eyeArtRenderer:
 * - x < 256 is OUTER temple side (character's right eye temple)
 * - x > 256 is INNER nose-bridge side
 * Left eyebrow decal mirrors UV horizontally so both brows remain perfectly symmetrical
 * (except `smug_asym`, which uses `forceAsymLeft = true` for a cocked asymmetric arch).
 */
export function createDrawnEyebrowTexture(
  eyebrowColorHex: string,
  style: EyebrowStyleId,
  anisotropy = 4,
  forceAsymLeft = false,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const base = new THREE.Color(eyebrowColorHex);
  const darkCol = base.clone().multiplyScalar(0.55);
  const midCol = base.clone();
  const hiCol = base.clone().lerp(new THREE.Color('#ffffff'), 0.18);

  const hexBase = `#${midCol.getHexString()}`;
  const hexDark = `#${darkCol.getHexString()}`;
  const hexHi = `#${hiCol.getHexString()}`;

  // Subtle vertical gradient fill for natural painted anime ink depth
  const makeFill = (y0: number, y1: number) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, hexDark);
    g.addColorStop(0.45, hexBase);
    g.addColorStop(1, hexHi);
    return g;
  };

  // Helper to paint a smooth tapered calligraphic ribbon from top edge & bottom edge arrays
  const fillRibbon = (
    topPts: [number, number][],
    botPts: [number, number][],
    outlineWidth = 3.5,
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(topPts[0][0], topPts[0][1]);
    for (let i = 1; i < topPts.length; i++) {
      const prev = topPts[i - 1];
      const cur = topPts[i];
      const mx = (prev[0] + cur[0]) * 0.5;
      const my = (prev[1] + cur[1]) * 0.5;
      ctx.quadraticCurveTo(prev[0], prev[1], mx, my);
    }
    const lastTop = topPts[topPts.length - 1];
    ctx.lineTo(lastTop[0], lastTop[1]);

    for (let i = botPts.length - 1; i >= 0; i--) {
      const cur = botPts[i];
      if (i === botPts.length - 1) {
        ctx.lineTo(cur[0], cur[1]);
      } else {
        const next = botPts[i + 1];
        const mx = (next[0] + cur[0]) * 0.5;
        const my = (next[1] + cur[1]) * 0.5;
        ctx.quadraticCurveTo(next[0], next[1], mx, my);
      }
    }
    ctx.lineTo(botPts[0][0], botPts[0][1]);
    ctx.closePath();

    ctx.fillStyle = makeFill(180, 320);
    ctx.fill();
    if (outlineWidth > 0) {
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = outlineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  };

  // Helper to paint a single smooth quadratic stroke with tapered ink look
  const drawArchStroke = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    thickness: number,
  ) => {
    ctx.save();
    ctx.strokeStyle = hexBase;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
    ctx.restore();
  };

  // Helper to carve clean diagonal notch slit(s)
  const carveNotch = (nx: number, ny: number, width = 16, angle = -0.35) => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.translate(nx, ny);
    ctx.rotate(angle);
    ctx.fillStyle = '#000000';
    ctx.fillRect(-width * 0.5, -90, width, 180);
    ctx.restore();
  };

  switch (style) {
    case 'soft':
      fillRibbon(
        [
          [56, 272],
          [145, 224],
          [265, 214],
          [385, 228],
          [462, 250],
        ],
        [
          [56, 276],
          [148, 252],
          [265, 248],
          [382, 260],
          [462, 255],
        ],
      );
      break;

    case 'straight':
      fillRibbon(
        [
          [54, 244],
          [175, 234],
          [330, 232],
          [458, 238],
        ],
        [
          [58, 262],
          [175, 272],
          [330, 274],
          [456, 262],
        ],
      );
      break;

    case 'curved':
      fillRibbon(
        [
          [48, 294],
          [140, 212],
          [265, 186],
          [385, 216],
          [464, 262],
        ],
        [
          [52, 298],
          [145, 236],
          [265, 218],
          [382, 244],
          [460, 268],
        ],
      );
      break;

    case 'thin':
      fillRibbon(
        [
          [46, 276],
          [160, 226],
          [295, 216],
          [464, 246],
        ],
        [
          [48, 281],
          [162, 242],
          [295, 234],
          [462, 254],
        ],
        2,
      );
      break;

    case 'thick':
      fillRibbon(
        [
          [52, 246],
          [155, 210],
          [315, 206],
          [460, 224],
        ],
        [
          [60, 286],
          [165, 286],
          [320, 288],
          [454, 274],
        ],
        4.5,
      );
      break;

    case 'angry':
      fillRibbon(
        [
          [48, 208],
          [185, 224],
          [335, 256],
          [464, 294],
        ],
        [
          [58, 242],
          [185, 268],
          [330, 304],
          [452, 322],
        ],
        4,
      );
      // Inner brow furrow crease line
      drawArchStroke(432, 336, 458, 326, 476, 304, 7);
      break;

    case 'sad_worried':
      fillRibbon(
        [
          [54, 296],
          [175, 266],
          [335, 226],
          [460, 198],
        ],
        [
          [58, 314],
          [180, 292],
          [338, 258],
          [456, 226],
        ],
        3,
      );
      break;

    case 'smug_asym':
      if (forceAsymLeft) {
        // Cocked raised arch on left brow
        fillRibbon(
          [
            [52, 252],
            [155, 178],
            [295, 196],
            [458, 256],
          ],
          [
            [58, 268],
            [162, 216],
            [295, 236],
            [452, 276],
          ],
        );
      } else {
        // Low confident flat slant on right brow
        fillRibbon(
          [
            [52, 260],
            [190, 252],
            [335, 258],
            [460, 274],
          ],
          [
            [58, 282],
            [190, 286],
            [335, 294],
            [454, 294],
          ],
        );
      }
      break;

    case 'short_oval': {
      ctx.save();
      ctx.translate(275, 252);
      ctx.rotate(-0.06);
      ctx.beginPath();
      ctx.ellipse(0, 0, 108, 42, 0, 0, Math.PI * 2);
      ctx.fillStyle = makeFill(-42, 42);
      ctx.fill();
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'sharp_angled':
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(42, 276);
      ctx.lineTo(148, 192);
      ctx.lineTo(318, 218);
      ctx.lineTo(466, 254);
      ctx.lineTo(458, 282);
      ctx.lineTo(314, 256);
      ctx.lineTo(156, 232);
      ctx.lineTo(50, 284);
      ctx.closePath();
      ctx.fillStyle = makeFill(192, 284);
      ctx.fill();
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      break;

    case 'notched':
      fillRibbon(
        [
          [52, 244],
          [165, 210],
          [320, 210],
          [458, 236],
        ],
        [
          [60, 276],
          [170, 270],
          [322, 274],
          [452, 270],
        ],
        4,
      );
      carveNotch(162, 244, 22, -0.32);
      break;

    case 'feathered': {
      // Soft translucent under-wash + crisp individual anime hair strokes
      ctx.save();
      ctx.globalAlpha = 0.32;
      fillRibbon(
        [
          [58, 266],
          [175, 226],
          [325, 222],
          [456, 246],
        ],
        [
          [64, 278],
          [178, 264],
          [325, 264],
          [452, 264],
        ],
        0,
      );
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = hexBase;
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const t = i / 15;
        const x = 68 + t * 378;
        const archY = 248 - Math.sin(t * Math.PI) * 26;
        ctx.lineWidth = 5.5 + (1 - Math.abs(t - 0.5) * 1.4) * 4.5;
        ctx.beginPath();
        ctx.moveTo(x - 18, archY + 18);
        ctx.quadraticCurveTo(x - 2, archY - 2, x + 22, archY - 14 + t * 8);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'furrowed_intense':
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(40, 198);
      ctx.lineTo(190, 214);
      ctx.lineTo(468, 278);
      ctx.lineTo(454, 326);
      ctx.lineTo(188, 278);
      ctx.lineTo(54, 246);
      ctx.closePath();
      ctx.fillStyle = makeFill(198, 326);
      ctx.fill();
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.stroke();
      // Intense double furrow lines near nose bridge
      drawArchStroke(414, 336, 444, 332, 474, 310, 7.5);
      drawArchStroke(390, 348, 424, 346, 454, 332, 5.5);
      ctx.restore();
      break;

    case 'surprised_high':
      fillRibbon(
        [
          [64, 290],
          [160, 174],
          [285, 152],
          [402, 186],
          [454, 244],
        ],
        [
          [70, 296],
          [166, 200],
          [285, 180],
          [396, 212],
          [448, 252],
        ],
        3,
      );
      break;

    case 'winged_flare':
      // Dramatic tapered anime flare at outer temple
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(26, 212);
      ctx.quadraticCurveTo(135, 224, 285, 232);
      ctx.quadraticCurveTo(385, 236, 466, 260);
      ctx.lineTo(460, 278);
      ctx.quadraticCurveTo(360, 268, 265, 268);
      ctx.quadraticCurveTo(135, 270, 68, 260);
      ctx.quadraticCurveTo(44, 242, 26, 212);
      ctx.closePath();
      ctx.fillStyle = makeFill(212, 278);
      ctx.fill();
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
      break;

    case 'wedge_block':
      // Classic bold shonen hero rectangular wedge tapering to sharp inner corner
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(46, 220);
      ctx.lineTo(466, 242);
      ctx.lineTo(460, 278);
      ctx.lineTo(62, 282);
      ctx.closePath();
      ctx.fillStyle = makeFill(220, 282);
      ctx.fill();
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      break;

    case 'needle_sharp':
      // Ultra-sleek razor-thin anime katana blade brow
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(32, 258);
      ctx.quadraticCurveTo(190, 222, 474, 262);
      ctx.quadraticCurveTo(210, 246, 32, 258);
      ctx.closePath();
      ctx.fillStyle = hexDark;
      ctx.fill();
      ctx.restore();
      break;

    case 'double_split':
      fillRibbon(
        [
          [48, 244],
          [165, 214],
          [320, 216],
          [458, 244],
        ],
        [
          [56, 278],
          [170, 276],
          [320, 280],
          [452, 278],
        ],
        4,
      );
      carveNotch(136, 246, 17, -0.28);
      carveNotch(184, 244, 17, -0.28);
      break;

    case 'curved_s_wave':
      // Playful S-curve expressive brow
      fillRibbon(
        [
          [44, 232],
          [135, 262],
          [265, 210],
          [375, 216],
          [464, 258],
        ],
        [
          [48, 244],
          [138, 284],
          [265, 244],
          [372, 250],
          [460, 270],
        ],
        3.5,
      );
      break;

    case 'kinked_cool':
      // Geometric dogleg male anime brow (cool / stoic protagonist)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(42, 266);
      ctx.lineTo(136, 214);
      ctx.lineTo(340, 218);
      ctx.lineTo(466, 262);
      ctx.lineTo(456, 288);
      ctx.lineTo(334, 258);
      ctx.lineTo(148, 254);
      ctx.lineTo(54, 282);
      ctx.closePath();
      ctx.fillStyle = makeFill(214, 288);
      ctx.fill();
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      break;

    case 'bushy_rugged': {
      // Bold martial-arts anime thick textured brow with spiky jagged outer/inner hairs
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(36, 236);
      ctx.lineTo(74, 216);
      ctx.lineTo(66, 206);
      ctx.lineTo(142, 202);
      ctx.lineTo(164, 192);
      ctx.lineTo(256, 204);
      ctx.lineTo(366, 208);
      ctx.lineTo(458, 224);
      ctx.lineTo(476, 252);
      ctx.lineTo(452, 284);
      ctx.lineTo(354, 288);
      ctx.lineTo(212, 294);
      ctx.lineTo(116, 286);
      ctx.lineTo(56, 288);
      ctx.lineTo(68, 266);
      ctx.closePath();
      ctx.fillStyle = makeFill(192, 294);
      ctx.fill();
      ctx.strokeStyle = hexDark;
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'upturned_sass':
      // Sassy outward-sweeping upturned wing brow
      fillRibbon(
        [
          [44, 198],
          [165, 228],
          [315, 240],
          [462, 260],
        ],
        [
          [54, 214],
          [170, 256],
          [315, 268],
          [458, 276],
        ],
        3.5,
      );
      break;

    case 'high_crescent':
      // Delicate floating high moon-sliver anime brow
      fillRibbon(
        [
          [82, 242],
          [190, 196],
          [320, 196],
          [432, 240],
        ],
        [
          [86, 248],
          [192, 214],
          [320, 214],
          [428, 246],
        ],
        2.5,
      );
      break;

    case 'sketch_lines': {
      // Dynamic manga multi-line hand-sketched brow
      ctx.save();
      ctx.strokeStyle = hexBase;
      ctx.lineCap = 'round';
      const lines = [
        { dy: -16, w: 9, a: 0.92 },
        { dy: -2, w: 12, a: 0.96 },
        { dy: 12, w: 8.5, a: 0.85 },
        { dy: 24, w: 5.5, a: 0.7 },
      ];
      for (const l of lines) {
        ctx.globalAlpha = l.a;
        ctx.lineWidth = l.w;
        ctx.beginPath();
        ctx.moveTo(58 + l.dy * 0.4, 266 + l.dy);
        ctx.quadraticCurveTo(230, 220 + l.dy * 0.8, 452 - l.dy * 0.3, 256 + l.dy);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
