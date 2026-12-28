import * as THREE from 'three';
import { MouthStyleId } from '../types/character';

/**
 * Renders crisp 512x512 hand-illustrated 2D anime & doll mouths onto a transparent CanvasTexture.
 * Designed to project seamlessly onto the curved lower-face decal mesh with zero 3D geometry bulk.
 */
export function createDrawnMouthTexture(
  mouthColorHex: string,
  mouthStyle: MouthStyleId,
  anisotropy: number,
): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  const cx = S * 0.5;
  const cy = S * 0.5;

  const base = new THREE.Color(mouthColorHex);
  const inkCol = base.clone().multiplyScalar(0.52);
  const deepInk = base.clone().multiplyScalar(0.34);
  const cavityDark = base.clone().lerp(new THREE.Color('#4d1c27'), 0.68);
  const cavityMid = base.clone().lerp(new THREE.Color('#9c3b4c'), 0.52);
  const tongueCol = base.clone().lerp(new THREE.Color('#f493a1'), 0.65);
  const tongueHi = base.clone().lerp(new THREE.Color('#ffd3da'), 0.72);
  const lipSoft = base.clone().lerp(new THREE.Color('#f3a3a8'), 0.35);

  const hexBase = `#${base.getHexString()}`;
  const hexInk = `#${inkCol.getHexString()}`;
  const hexDeep = `#${deepInk.getHexString()}`;
  const hexCavDark = `#${cavityDark.getHexString()}`;
  const hexCavMid = `#${cavityMid.getHexString()}`;
  const hexTongue = `#${tongueCol.getHexString()}`;
  const hexTongueHi = `#${tongueHi.getHexString()}`;
  const hexLipSoft = `#${lipSoft.getHexString()}`;

  const rgbBase = `${Math.round(base.r * 255)},${Math.round(base.g * 255)},${Math.round(base.b * 255)}`;

  // Helper: subtle soft lower-lip blush shadow beneath closed anime mouths
  const drawLowerLipHint = (yOff: number, rx: number, ry: number, alpha = 0.28) => {
    const grd = ctx.createRadialGradient(cx, cy + yOff, 4, cx, cy + yOff, rx);
    grd.addColorStop(0, `rgba(${rgbBase},${alpha})`);
    grd.addColorStop(0.65, `rgba(${rgbBase},${alpha * 0.45})`);
    grd.addColorStop(1, `rgba(${rgbBase},0)`);
    ctx.save();
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.ellipse(cx, cy + yOff, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Helper: rich anime mouth cavity gradient + soft lower tongue curve
  const fillCavityWithTongue = (topY: number, botY: number, tongueOffsetY: number, tongueRx: number, tongueRy: number) => {
    const grd = ctx.createLinearGradient(0, topY, 0, botY);
    grd.addColorStop(0, hexCavDark);
    grd.addColorStop(0.55, hexCavMid);
    grd.addColorStop(1, hexCavMid);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, S, S);

    const tGrd = ctx.createRadialGradient(cx, cy + tongueOffsetY - 12, 8, cx, cy + tongueOffsetY, tongueRx);
    tGrd.addColorStop(0, hexTongueHi);
    tGrd.addColorStop(0.6, hexTongue);
    tGrd.addColorStop(1, hexCavMid);
    ctx.fillStyle = tGrd;
    ctx.beginPath();
    ctx.ellipse(cx, cy + tongueOffsetY, tongueRx, tongueRy, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (mouthStyle) {
    case 'neutral': {
      drawLowerLipHint(32, 66, 22, 0.26);
      // Crisp delicate anime neutral mouth with softly tapered ends
      ctx.beginPath();
      ctx.moveTo(156, 252);
      ctx.quadraticCurveTo(256, 268, 356, 252);
      ctx.quadraticCurveTo(256, 256, 156, 252);
      ctx.closePath();
      ctx.fillStyle = hexInk;
      ctx.fill();
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 10;
      ctx.stroke();
      break;
    }

    case 'smile': {
      drawLowerLipHint(46, 78, 22, 0.25);
      // Warm graceful curved anime smile
      ctx.beginPath();
      ctx.moveTo(114, 218);
      ctx.quadraticCurveTo(256, 304, 398, 218);
      ctx.quadraticCurveTo(256, 286, 114, 218);
      ctx.closePath();
      ctx.fillStyle = hexInk;
      ctx.fill();
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 11;
      ctx.stroke();
      break;
    }

    case 'happy': {
      // Bright cheerful open D-shaped anime smile with clean top teeth & pink tongue
      const drawHappyPath = () => {
        ctx.beginPath();
        ctx.moveTo(106, 206);
        ctx.quadraticCurveTo(256, 226, 406, 206);
        ctx.bezierCurveTo(394, 356, 326, 378, 256, 378);
        ctx.bezierCurveTo(186, 378, 118, 356, 106, 206);
        ctx.closePath();
      };

      ctx.save();
      drawHappyPath();
      ctx.clip();
      fillCavityWithTongue(200, 382, 100, 128, 72);

      // Clean white top teeth strip
      ctx.fillStyle = '#fffdfa';
      ctx.beginPath();
      ctx.moveTo(116, 198);
      ctx.quadraticCurveTo(256, 218, 396, 198);
      ctx.lineTo(392, 246);
      ctx.quadraticCurveTo(256, 260, 120, 246);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      drawHappyPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }

    case 'cat_w': {
      drawLowerLipHint(44, 72, 20, 0.22);
      // Iconic cute :3 cat mouth
      ctx.beginPath();
      ctx.moveTo(118, 226);
      ctx.quadraticCurveTo(186, 304, 256, 240);
      ctx.quadraticCurveTo(326, 304, 394, 226);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 18;
      ctx.stroke();
      break;
    }

    case 'cat_open': {
      // Playful open :3 cat smile with rosy interior & pink tongue
      const drawCatOpenPath = () => {
        ctx.beginPath();
        ctx.moveTo(122, 222);
        ctx.quadraticCurveTo(188, 266, 256, 224);
        ctx.quadraticCurveTo(324, 266, 390, 222);
        ctx.bezierCurveTo(376, 354, 318, 378, 256, 378);
        ctx.bezierCurveTo(194, 378, 136, 354, 122, 222);
        ctx.closePath();
      };

      ctx.save();
      drawCatOpenPath();
      ctx.clip();
      fillCavityWithTongue(216, 382, 102, 118, 68);
      ctx.restore();

      drawCatOpenPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }

    case 'smirk': {
      drawLowerLipHint(34, 62, 18, 0.20);
      // Confident asymmetric upturned anime smirk
      ctx.beginPath();
      ctx.moveTo(132, 276);
      ctx.quadraticCurveTo(278, 276, 394, 196);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 17;
      ctx.stroke();

      // Subtle cheeky corner dimple flick
      ctx.beginPath();
      ctx.moveTo(386, 182);
      ctx.quadraticCurveTo(404, 198, 400, 214);
      ctx.lineWidth = 10;
      ctx.stroke();
      break;
    }

    case 'fang_smile': {
      drawLowerLipHint(44, 74, 20, 0.24);
      // Cute side fang (yaeba) peeking down cleanly below the lip line
      ctx.beginPath();
      ctx.moveTo(304, 248);
      ctx.lineTo(324, 304);
      ctx.lineTo(346, 240);
      ctx.closePath();
      ctx.fillStyle = '#fffdfa';
      ctx.fill();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 11;
      ctx.stroke();

      // Sweet smile line drawn over fang top
      ctx.beginPath();
      ctx.moveTo(116, 222);
      ctx.quadraticCurveTo(256, 296, 396, 222);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 17;
      ctx.stroke();
      break;
    }

    case 'vampire_fangs': {
      drawLowerLipHint(40, 72, 18, 0.20);
      // Twin crisp white vampire fangs
      [
        [158, 250, 178, 314, 200, 258],
        [312, 258, 334, 314, 354, 250],
      ].forEach(([x0, y0, x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fillStyle = '#fffdfa';
        ctx.fill();
        ctx.strokeStyle = hexDeep;
        ctx.lineWidth = 11;
        ctx.stroke();
      });

      // Mischievous smirk/smile line
      ctx.beginPath();
      ctx.moveTo(112, 236);
      ctx.quadraticCurveTo(256, 276, 400, 236);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 17;
      ctx.stroke();
      break;
    }

    case 'tongue_out': {
      // Cheeky :P playful tongue sticking out
      // Soft glossy pink tongue
      const drawTonguePath = () => {
        ctx.beginPath();
        ctx.moveTo(176, 236);
        ctx.bezierCurveTo(172, 366, 224, 396, 266, 392);
        ctx.bezierCurveTo(324, 386, 356, 344, 348, 236);
        ctx.closePath();
      };
      ctx.save();
      drawTonguePath();
      ctx.clip();
      const tGrd = ctx.createLinearGradient(0, 230, 0, 395);
      tGrd.addColorStop(0, hexCavMid);
      tGrd.addColorStop(0.28, hexTongue);
      tGrd.addColorStop(1, hexTongueHi);
      ctx.fillStyle = tGrd;
      ctx.fillRect(0, 0, S, S);

      // Cute glossy highlight on tongue tip
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(294, 342, 26, 15, -0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawTonguePath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 13;
      ctx.stroke();

      // Delicate center tongue crease
      ctx.beginPath();
      ctx.moveTo(262, 248);
      ctx.quadraticCurveTo(266, 294, 262, 326);
      ctx.strokeStyle = hexCavMid;
      ctx.lineWidth = 9;
      ctx.stroke();

      // Crisp upper smile arc over tongue root
      ctx.beginPath();
      ctx.moveTo(116, 224);
      ctx.quadraticCurveTo(256, 258, 396, 224);
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 18;
      ctx.stroke();
      break;
    }

    case 'grin_teeth': {
      // Bright confident wide white-toothed anime grin
      const drawGrinPath = () => {
        ctx.beginPath();
        ctx.moveTo(92, 206);
        ctx.quadraticCurveTo(256, 232, 420, 206);
        ctx.bezierCurveTo(400, 336, 330, 356, 256, 356);
        ctx.bezierCurveTo(182, 356, 112, 336, 92, 206);
        ctx.closePath();
      };

      ctx.save();
      drawGrinPath();
      ctx.clip();
      const teethGrd = ctx.createLinearGradient(0, 204, 0, 356);
      teethGrd.addColorStop(0, '#f4efee');
      teethGrd.addColorStop(0.25, '#ffffff');
      teethGrd.addColorStop(0.85, '#fcf9f8');
      teethGrd.addColorStop(1, '#e8dfe0');
      ctx.fillStyle = teethGrd;
      ctx.fillRect(0, 0, S, S);

      // Subtle central bite line hint
      ctx.beginPath();
      ctx.moveTo(132, 286);
      ctx.quadraticCurveTo(256, 300, 380, 286);
      ctx.strokeStyle = 'rgba(130,110,120,0.28)';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();

      drawGrinPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 15;
      ctx.stroke();
      break;
    }

    case 'sharp_teeth': {
      // Edgy jagged shark-teeth anime grin
      const drawSharkPath = () => {
        ctx.beginPath();
        ctx.moveTo(92, 204);
        ctx.quadraticCurveTo(256, 234, 420, 204);
        ctx.bezierCurveTo(398, 336, 332, 358, 256, 358);
        ctx.bezierCurveTo(180, 358, 114, 336, 92, 204);
        ctx.closePath();
      };

      ctx.save();
      drawSharkPath();
      ctx.clip();
      ctx.fillStyle = hexCavDark;
      ctx.fillRect(0, 0, S, S);

      // Sharp jagged white sawtooth upper & lower teeth
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(92, 196);
      ctx.lineTo(134, 284);
      ctx.lineTo(174, 212);
      ctx.lineTo(214, 294);
      ctx.lineTo(256, 216);
      ctx.lineTo(298, 294);
      ctx.lineTo(338, 212);
      ctx.lineTo(378, 284);
      ctx.lineTo(420, 196);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 9;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(116, 358);
      ctx.lineTo(164, 292);
      ctx.lineTo(208, 358);
      ctx.lineTo(256, 290);
      ctx.lineTo(304, 358);
      ctx.lineTo(348, 292);
      ctx.lineTo(396, 358);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawSharkPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 15;
      ctx.stroke();
      break;
    }

    case 'pout': {
      // Cute puffed sulky anime pout
      // Soft rosy cushiony lower lip tint
      const pGrd = ctx.createRadialGradient(cx, 292, 6, cx, 296, 68);
      pGrd.addColorStop(0, hexLipSoft);
      pGrd.addColorStop(0.65, `rgba(${rgbBase},0.42)`);
      pGrd.addColorStop(1, `rgba(${rgbBase},0)`);
      ctx.fillStyle = pGrd;
      ctx.beginPath();
      ctx.ellipse(cx, 294, 68, 30, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny glossy highlight dot on lower lip
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.ellipse(cx + 12, 290, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate pouty 'm' upper lip crease
      ctx.beginPath();
      ctx.moveTo(176, 274);
      ctx.quadraticCurveTo(214, 232, 256, 250);
      ctx.quadraticCurveTo(298, 232, 336, 274);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 16;
      ctx.stroke();
      break;
    }

    case 'full_lips': {
      // Soft plump tinted stylized doll lips (Cupid's bow upper + cushiony glossy lower lip)
      // Upper lip gradient
      const upGrd = ctx.createLinearGradient(0, 198, 0, 266);
      upGrd.addColorStop(0, `rgba(${rgbBase},0.55)`);
      upGrd.addColorStop(0.55, hexBase);
      upGrd.addColorStop(1, hexInk);
      ctx.fillStyle = upGrd;
      ctx.beginPath();
      ctx.moveTo(126, 258);
      ctx.bezierCurveTo(174, 200, 224, 200, 256, 222);
      ctx.bezierCurveTo(288, 200, 338, 200, 386, 258);
      ctx.quadraticCurveTo(256, 272, 126, 258);
      ctx.closePath();
      ctx.fill();

      // Plump lower lip cushion
      const loGrd = ctx.createRadialGradient(cx, 292, 10, cx, 294, 122);
      loGrd.addColorStop(0, hexLipSoft);
      loGrd.addColorStop(0.7, hexBase);
      loGrd.addColorStop(1, `rgba(${rgbBase},0.15)`);
      ctx.fillStyle = loGrd;
      ctx.beginPath();
      ctx.moveTo(136, 260);
      ctx.quadraticCurveTo(256, 272, 376, 260);
      ctx.bezierCurveTo(352, 336, 304, 344, 256, 344);
      ctx.bezierCurveTo(208, 344, 160, 336, 136, 260);
      ctx.closePath();
      ctx.fill();

      // Glossy porcelain doll lip specular shine
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.ellipse(226, 298, 32, 12, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(294, 302, 16, 8, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Delicate fine lip parting line
      ctx.beginPath();
      ctx.moveTo(124, 258);
      ctx.quadraticCurveTo(256, 276, 388, 258);
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 11;
      ctx.stroke();
      break;
    }

    case 'wavy_awkward': {
      drawLowerLipHint(38, 68, 18, 0.20);
      // Cute squiggly nervous/embarrassed (~) anime mouth
      ctx.beginPath();
      ctx.moveTo(120, 264);
      ctx.quadraticCurveTo(158, 224, 194, 264);
      ctx.quadraticCurveTo(228, 302, 262, 260);
      ctx.quadraticCurveTo(298, 224, 334, 264);
      ctx.quadraticCurveTo(366, 296, 394, 258);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 17;
      ctx.stroke();
      break;
    }

    case 'sad': {
      drawLowerLipHint(42, 62, 18, 0.22);
      // Gentle downturned sad frown
      ctx.beginPath();
      ctx.moveTo(140, 286);
      ctx.quadraticCurveTo(256, 212, 372, 286);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 17;
      ctx.stroke();
      break;
    }

    case 'angry': {
      drawLowerLipHint(36, 66, 18, 0.18);
      // Tense intense downturned anime frown
      ctx.beginPath();
      ctx.moveTo(126, 288);
      ctx.lineTo(198, 240);
      ctx.lineTo(314, 240);
      ctx.lineTo(386, 288);
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 19;
      ctx.stroke();
      break;
    }

    case 'surprised': {
      // Cute tall vertical 'o' surprised anime mouth
      const drawOPath = () => {
        ctx.beginPath();
        ctx.ellipse(cx, 264, 62, 82, 0, 0, Math.PI * 2);
      };

      ctx.save();
      drawOPath();
      ctx.clip();
      fillCavityWithTongue(180, 350, 66, 68, 46);
      ctx.restore();

      drawOPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }

    case 'soft_line_shadow': {
      // Classic clean anime split-center lip line + subtle lower lip shadow dash
      drawLowerLipHint(34, 58, 18, 0.30);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(138, 250);
      ctx.quadraticCurveTo(188, 262, 232, 258);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(280, 258);
      ctx.quadraticCurveTo(324, 262, 374, 250);
      ctx.stroke();
      // Delicate lower lip shadow accent
      ctx.beginPath();
      ctx.moveTo(222, 294);
      ctx.quadraticCurveTo(256, 304, 290, 294);
      ctx.strokeStyle = `rgba(${rgbBase},0.65)`;
      ctx.lineWidth = 10;
      ctx.stroke();
      break;
    }

    case 'confident_grin': {
      // Asymmetric shonen protagonist confident side-grin showing white upper teeth
      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(116, 266);
        ctx.quadraticCurveTo(266, 256, 408, 184);
        ctx.bezierCurveTo(404, 286, 344, 336, 246, 326);
        ctx.quadraticCurveTo(156, 318, 116, 266);
        ctx.closePath();
      };
      ctx.save();
      drawPath();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, S, S);
      // Soft side corner dark accent
      ctx.fillStyle = hexCavDark;
      ctx.beginPath();
      ctx.ellipse(390, 244, 28, 36, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }

    case 'laugh_wide': {
      // Huge joyful anime laugh with bright white top teeth & full pink tongue
      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(84, 190);
        ctx.quadraticCurveTo(256, 224, 428, 190);
        ctx.bezierCurveTo(418, 378, 340, 412, 256, 412);
        ctx.bezierCurveTo(172, 412, 94, 378, 84, 190);
        ctx.closePath();
      };
      ctx.save();
      drawPath();
      ctx.clip();
      fillCavityWithTongue(186, 414, 118, 148, 88);
      ctx.fillStyle = '#fffdfa';
      ctx.beginPath();
      ctx.moveTo(92, 184);
      ctx.quadraticCurveTo(256, 218, 420, 184);
      ctx.lineTo(412, 248);
      ctx.quadraticCurveTo(256, 270, 100, 248);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 15;
      ctx.stroke();
      break;
    }

    case 'shout_battle': {
      // Intense battle-cry open shouting mouth with both top & bottom white teeth strips
      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(106, 226);
        ctx.quadraticCurveTo(256, 168, 406, 226);
        ctx.bezierCurveTo(422, 344, 346, 384, 256, 384);
        ctx.bezierCurveTo(166, 384, 90, 344, 106, 226);
        ctx.closePath();
      };
      ctx.save();
      drawPath();
      ctx.clip();
      fillCavityWithTongue(170, 388, 92, 126, 62);
      // Top teeth
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(106, 184);
      ctx.lineTo(406, 184);
      ctx.lineTo(400, 238);
      ctx.quadraticCurveTo(256, 224, 112, 238);
      ctx.closePath();
      ctx.fill();
      // Bottom teeth
      ctx.beginPath();
      ctx.moveTo(118, 388);
      ctx.lineTo(394, 388);
      ctx.lineTo(386, 336);
      ctx.quadraticCurveTo(256, 354, 126, 336);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 15;
      ctx.stroke();
      break;
    }

    case 'side_fang_grin': {
      // Mischievous open anime grin with prominent pointed canine fang
      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(104, 218);
        ctx.quadraticCurveTo(256, 234, 408, 210);
        ctx.bezierCurveTo(394, 342, 326, 366, 256, 366);
        ctx.bezierCurveTo(186, 366, 118, 342, 104, 218);
        ctx.closePath();
      };
      ctx.save();
      drawPath();
      ctx.clip();
      fillCavityWithTongue(210, 368, 96, 116, 62);
      // Prominent white fang hanging down on right
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(318, 212);
      ctx.lineTo(342, 294);
      ctx.lineTo(368, 210);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.restore();
      drawPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }

    case 'clenched_grit': {
      // Determined / angry gritted clenched teeth with vertical tooth lines
      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(100, 232);
        ctx.quadraticCurveTo(256, 200, 412, 232);
        ctx.quadraticCurveTo(420, 296, 396, 314);
        ctx.quadraticCurveTo(256, 286, 116, 314);
        ctx.quadraticCurveTo(92, 296, 100, 232);
        ctx.closePath();
      };
      ctx.save();
      drawPath();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(72,46,56,0.55)';
      ctx.lineWidth = 8;
      // Horizontal bite seam
      ctx.beginPath();
      ctx.moveTo(96, 262);
      ctx.quadraticCurveTo(256, 246, 416, 262);
      ctx.stroke();
      // Vertical teeth dividers
      [164, 210, 256, 302, 348].forEach((tx) => {
        ctx.beginPath();
        ctx.moveTo(tx, 204);
        ctx.lineTo(tx, 316);
        ctx.stroke();
      });
      ctx.restore();
      drawPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 15;
      ctx.stroke();
      break;
    }

    case 'blep_side': {
      // Cute playful mini tongue peeking out of right corner
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(286, 252);
      ctx.bezierCurveTo(292, 336, 356, 344, 370, 286);
      ctx.quadraticCurveTo(374, 258, 352, 242);
      ctx.closePath();
      ctx.fillStyle = hexTongue;
      ctx.fill();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.ellipse(338, 296, 14, 9, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(132, 256);
      ctx.quadraticCurveTo(256, 274, 382, 238);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 16;
      ctx.stroke();
      break;
    }

    case 'kiss_pucker': {
      // Cute puckered rosy kiss lips
      const kGrd = ctx.createRadialGradient(cx, 262, 6, cx, 262, 74);
      kGrd.addColorStop(0, hexLipSoft);
      kGrd.addColorStop(0.65, hexBase);
      kGrd.addColorStop(1, `rgba(${rgbBase},0.15)`);
      ctx.fillStyle = kGrd;
      ctx.beginPath();
      ctx.moveTo(188, 258);
      ctx.bezierCurveTo(212, 206, 242, 214, 256, 232);
      ctx.bezierCurveTo(270, 214, 300, 206, 324, 258);
      ctx.bezierCurveTo(312, 314, 276, 326, 256, 316);
      ctx.bezierCurveTo(236, 326, 200, 314, 188, 258);
      ctx.closePath();
      ctx.fill();
      // Puckered center heart crease
      ctx.beginPath();
      ctx.moveTo(208, 262);
      ctx.quadraticCurveTo(234, 244, 256, 264);
      ctx.quadraticCurveTo(278, 244, 304, 262);
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.ellipse(238, 286, 16, 8, -0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'glossy_lipstick': {
      // Glamorous high-shine tinted anime lips with bold Cupid's bow
      ctx.fillStyle = hexBase;
      ctx.beginPath();
      ctx.moveTo(106, 258);
      ctx.bezierCurveTo(164, 184, 222, 188, 256, 218);
      ctx.bezierCurveTo(290, 188, 348, 184, 406, 258);
      ctx.bezierCurveTo(374, 346, 314, 360, 256, 360);
      ctx.bezierCurveTo(198, 360, 138, 346, 106, 258);
      ctx.closePath();
      ctx.fill();

      // Deeper upper lip shadow
      ctx.fillStyle = `rgba(60,12,24,0.22)`;
      ctx.beginPath();
      ctx.moveTo(108, 258);
      ctx.bezierCurveTo(164, 186, 222, 190, 256, 218);
      ctx.bezierCurveTo(290, 190, 348, 186, 404, 258);
      ctx.quadraticCurveTo(256, 274, 108, 258);
      ctx.closePath();
      ctx.fill();

      // Glossy studio specular streaks
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.ellipse(214, 304, 38, 14, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(306, 304, 22, 11, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(232, 224, 18, 6, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(108, 258);
      ctx.quadraticCurveTo(256, 276, 404, 258);
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 10;
      ctx.stroke();
      break;
    }

    case 'chew_puffed': {
      // Cute munching / puffed-cheek compact anime mouth with side dimples
      drawLowerLipHint(32, 46, 16, 0.28);
      ctx.beginPath();
      ctx.moveTo(196, 254);
      ctx.quadraticCurveTo(228, 278, 256, 258);
      ctx.quadraticCurveTo(284, 278, 316, 254);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 15;
      ctx.stroke();
      // Cute cheek dimple brackets
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(180, 236);
      ctx.quadraticCurveTo(168, 256, 180, 276);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(332, 236);
      ctx.quadraticCurveTo(344, 256, 332, 276);
      ctx.stroke();
      break;
    }

    case 'flat_deadpan': {
      // Minimalist dry horizontal deadpan anime dash
      ctx.beginPath();
      ctx.moveTo(156, 260);
      ctx.lineTo(356, 260);
      ctx.strokeStyle = hexInk;
      ctx.lineWidth = 16;
      ctx.stroke();
      break;
    }

    case 'tooth_gap_happy': {
      // Bright happy open smile with cute slightly segmented top anime teeth
      const drawPath = () => {
        ctx.beginPath();
        ctx.moveTo(106, 210);
        ctx.quadraticCurveTo(256, 232, 406, 210);
        ctx.bezierCurveTo(392, 344, 326, 368, 256, 368);
        ctx.bezierCurveTo(186, 368, 120, 344, 106, 210);
        ctx.closePath();
      };
      ctx.save();
      drawPath();
      ctx.clip();
      fillCavityWithTongue(206, 372, 96, 126, 68);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(116, 206);
      ctx.lineTo(396, 206);
      ctx.lineTo(390, 256);
      ctx.quadraticCurveTo(256, 272, 122, 256);
      ctx.closePath();
      ctx.fill();
      // Cute subtle center tooth notch
      ctx.fillStyle = hexCavDark;
      ctx.fillRect(249, 232, 14, 34);
      ctx.restore();
      drawPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }

    case 'open':
    default: {
      // Soft rounded open singing/speaking anime mouth
      const drawOpenPath = () => {
        ctx.beginPath();
        ctx.ellipse(cx, 264, 96, 74, 0, 0, Math.PI * 2);
      };

      ctx.save();
      drawOpenPath();
      ctx.clip();
      fillCavityWithTongue(188, 344, 68, 92, 50);

      // Subtle small top teeth gleam
      ctx.fillStyle = 'rgba(255,253,250,0.92)';
      ctx.beginPath();
      ctx.ellipse(cx, 200, 62, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawOpenPath();
      ctx.strokeStyle = hexDeep;
      ctx.lineWidth = 14;
      ctx.stroke();
      break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
