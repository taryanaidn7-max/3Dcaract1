import * as THREE from 'three';
import { HairConfig } from '../types/character';
import { CharacterMaterialSet } from './materials';
import {
  addSheet,
  buildCroppedUndercutBaseCap,
  clearFront,
  skullPt,
} from './ref31HairSheetBuilder';
import {
  addApexDrapeLeaf,
  addApexShortCanopy,
  addSculptedBun,
  addUpwardConvergingBunBase,
  crownApexPt,
} from './ref32To39HairSheetBuilders';

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const hash01 = (n: number) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Reusable dramatic curved anime ponytail / twintail built from layered flat wide
 * sculpted leaf ribbons flaring smoothly from a tie ring to wispy tapered tips.
 */
function addLayeredTail(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  origin: [number, number, number],
  spine: [number, number, number][],
  cfg: {
    tieRadius?: number;
    strandCount?: number;
    mainWidth?: number;
    mainThick?: number;
    fanSpread?: number;
    outDir?: [number, number, number];
  },
): void {
  const tieR = cfg.tieRadius ?? 0.014;
  const bandGeom = new THREE.TorusGeometry(tieR, 0.0042, 8, 22);
  const band = new THREE.Mesh(bandGeom, mat);
  band.name = `${prefix}_Band`;
  band.position.set(origin[0], origin[1], origin[2]);
  const dir = new THREE.Vector3(
    spine[0][0] - origin[0],
    spine[0][1] - origin[1],
    spine[0][2] - origin[2],
  ).normalize();
  band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  band.castShadow = true;
  band.receiveShadow = true;
  slot.add(band);

  const count = cfg.strandCount ?? 6;
  const mainW = cfg.mainWidth ?? 0.024;
  const mainT = cfg.mainThick ?? 0.0036;
  const spread = cfg.fanSpread ?? 0.018;
  const out = cfg.outDir ?? [origin[0] >= 0 ? 0.78 : -0.78, 0.35, -0.50];

  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0 : i / (count - 1) - 0.5;
    const isCore = i === Math.floor(count / 2);
    const pts: [number, number, number][] = [origin];
    spine.forEach((p, idx) => {
      const f = (idx + 1) / spine.length;
      const sx = u * spread * (0.4 + f * 1.15);
      const sy = -Math.abs(u) * spread * 0.55 * f + (i % 2 === 0 ? 0.004 : -0.006) * f;
      const sz = u * spread * 0.45 * f;
      pts.push([p[0] + sx, p[1] + sy, p[2] + sz]);
    });
    const wScale = isCore ? 1.12 : 0.72 + (1 - Math.abs(u)) * 0.25;
    addSheet(
      slot,
      mat,
      `${prefix}_Leaf_${i}`,
      {
        points: pts,
        wRoot: mainW * 0.48,
        wBelly: mainW * wScale,
        wTip: 0.0005,
        tRoot: mainT * 0.72,
        tBelly: mainT * (isCore ? 1.05 : 0.78),
        tTip: 0.0003,
        bellyPos: 0.36,
        tipExp: 1.24,
        outStart: out,
        outEnd: [out[0], out[1] - 0.25, out[2]],
        edgePinch: 0.74,
        outerRidge: 0.26,
        innerFlatten: 0.74,
        lengthSegments: 26,
        radialSegments: 14,
      },
      volume,
    );
  }
}

/**
 * Reusable single curved ahoge leaf sprouting playfully from the crown apex.
 */
function addAhogeLeaf(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  name: string,
  sideSign: number,
  height = 0.068,
  reach = 0.056,
  zOff = 0.014,
): void {
  addSheet(
    slot,
    mat,
    name,
    {
      points: [
        crownApexPt(sideSign * 0.2, 0.008, 0.004, zOff),
        [sideSign * reach * 0.32, 0.286 + height * 0.65, zOff + 0.014],
        [sideSign * reach * 0.88, 0.286 + height * 0.92, zOff + 0.018],
        [sideSign * reach * 1.16, 0.286 + height * 0.56, zOff + 0.010],
      ],
      wRoot: 0.0085,
      wBelly: 0.0095,
      wTip: 0.0004,
      tRoot: 0.0020,
      tBelly: 0.0024,
      tTip: 0.00025,
      bellyPos: 0.34,
      tipExp: 1.18,
      outStart: [sideSign * 0.2, 0.35, 0.92],
      outEnd: [sideSign * 0.45, 0.22, 0.86],
      edgePinch: 0.74,
      outerRidge: 0.28,
      innerFlatten: 0.74,
      lengthSegments: 18,
      radialSegments: 12,
    },
    volume,
  );
}

/**
 * Reusable full-coverage apex-to-long-tip layered straight/shaggy canopy.
 * Every single sheet originates cleanly at the crown apex — ZERO bare helmet!
 */
function addApexLongCanopy(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  cfg: {
    len: number;
    baseTipY: number;
    midTipY: number;
    upperTipY: number;
    frontGapHalf: number;
    flareX: number;
    backZ: number;
    shaggyJitter?: number;
    wMain?: number;
    tMain?: number;
    countBase?: number;
    countMid?: number;
  },
): void {
  const hDrop = (y: number) => 0.200 + (y - 0.200) * cfg.len;
  const jit = cfg.shaggyJitter ?? 0.012;
  const cBase = cfg.countBase ?? 20;
  const cMid = cfg.countMid ?? 16;

  // Inner 360° upper crown seal eliminating any front scalp wedge behind bangs
  for (let i = 0; i < 16; i++) {
    const th = wrapAngle((i / 16) * Math.PI * 2);
    addApexDrapeLeaf(slot, mat, `${prefix}_UpperSeal_${i}`, volume, th, th, 0.192, {
      apexRadius: 0.005, apexY: 0.0002, radOffset: 0.0028, wRoot: 0.015, wBelly: 0.0265, tBelly: 0.0025, bellyPos: 0.45, midLift: 0.0022, tipFlare: 0.0, lengthSegments: 18,
    });
  }

  // Tier 1: Full-length inner canopy from apex
  for (let i = 0; i < cBase; i++) {
    const u = i / (cBase - 1);
    const th = wrapAngle(cfg.frontGapHalf + u * (Math.PI * 2 - cfg.frontGapHalf * 2));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const sideBias = Math.abs(sinT);
    const tipY = hDrop(cfg.baseTipY + sideBias * 0.045 + (i % 2 === 0 ? -jit : jit));
    addApexDrapeLeaf(slot, mat, `${prefix}_LongT1_${i}`, volume, th, th, tipY, {
      apexRadius: 0.007,
      apexY: 0.0006,
      radOffset: 0.0040,
      wRoot: 0.010,
      wBelly: cfg.wMain ?? 0.026,
      wTip: jit > 0.018 ? 0.0006 : 0.0022,
      tRoot: 0.0022,
      tBelly: cfg.tMain ?? 0.0026,
      bellyPos: 0.48,
      tipExp: jit > 0.018 ? 1.24 : 1.42,
      lengthSegments: 30,
      extraTailPts: [
        skullPt(th, 0.125, 0.010),
        [sinT * 0.136 * (1 + sideBias * 0.12), hDrop(-0.020), THREE.MathUtils.lerp(-0.016, cfg.backZ, Math.max(0.25, -cosT)) - 0.006],
        [sinT * 0.128 * cfg.flareX, tipY, THREE.MathUtils.lerp(-0.036, cfg.backZ - 0.020, Math.max(0.32, -cosT))],
      ],
    });
  }

  // Tier 2: Mid-length staggered layered shingles from apex
  for (let i = 0; i < cMid; i++) {
    const u = (i + 0.5) / cMid;
    const th = wrapAngle(cfg.frontGapHalf + 0.06 + u * (Math.PI * 2 - (cfg.frontGapHalf + 0.06) * 2));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const sideBias = Math.abs(sinT);
    const tipY = hDrop(cfg.midTipY + sideBias * 0.055 + (i % 2 === 0 ? -jit * 1.1 : jit * 1.1));
    addApexDrapeLeaf(slot, mat, `${prefix}_LongT2_${i}`, volume, th, th, tipY, {
      apexRadius: 0.011,
      apexY: 0.0028,
      radOffset: 0.0072,
      wRoot: 0.0095,
      wBelly: (cfg.wMain ?? 0.026) * 0.88,
      wTip: 0.0005,
      tRoot: 0.0021,
      tBelly: (cfg.tMain ?? 0.0026) * 0.94,
      bellyPos: 0.44,
      tipExp: 1.28,
      lengthSegments: 26,
      extraTailPts: [
        skullPt(th, 0.132, 0.013),
        [sinT * 0.144 * (1 + sideBias * 0.14), hDrop(0.015), THREE.MathUtils.lerp(-0.016, cfg.backZ - 0.012, Math.max(0.25, -cosT)) - 0.006],
        [sinT * 0.144 * (cfg.flareX * 0.96), tipY, THREE.MathUtils.lerp(-0.030, cfg.backZ - 0.030, Math.max(0.32, -cosT))],
      ],
    });
  }

  // Tier 3: Upper crown short feathered locks (airy lifted tips)
  const cTop = 15;
  for (let i = 0; i < cTop; i++) {
    const u = (i + 0.5) / cTop;
    const rA = hash01(1601 + i * 19);
    const th = wrapAngle(cfg.frontGapHalf + 0.08 + u * (Math.PI * 2 - (cfg.frontGapHalf + 0.08) * 2) + (rA - 0.5) * 0.05);
    const yTip = hDrop(cfg.upperTipY + Math.sin(u * Math.PI) * 0.014 + (rA - 0.5) * 0.024);
    addApexDrapeLeaf(slot, mat, `${prefix}_CrownT3_${i}`, volume, th, th, yTip, {
      apexRadius: 0.013, apexY: 0.0048, radOffset: 0.0098, wRoot: 0.009, wBelly: 0.0155, tBelly: 0.0023, bellyPos: 0.38, midLift: 0.0048, tipFlare: 0.0102 + rA * 0.0055, twist: (i % 2 === 0 ? 1 : -1) * 0.12,
    });
  }

  // Crown apex whorl seal (10 staggered airy top strands lifting slightly at tips)
  for (let i = 0; i < 10; i++) {
    const rA = hash01(1709 + i * 29);
    const a = (i / 10) * Math.PI * 2;
    addApexDrapeLeaf(slot, mat, `${prefix}_Whorl_${i}`, volume, a, a, 0.224 + (rA - 0.5) * 0.016, {
      apexRadius: 0.003, apexY: 0.0062, radOffset: 0.0104, wRoot: 0.0085, wBelly: 0.0135, tBelly: 0.0022, midLift: 0.0044, tipFlare: 0.0085 + rA * 0.0046, twist: (i % 2 === 0 ? -1 : 1) * 0.10, lengthSegments: 16,
    });
  }
}

// ============================================================================
// #40 — Shaggy Ahoge Crop (Screenshot 1 Row 1 Right: 32.1k white shaggy)
// ============================================================================
function buildRef40ShaggyAhogeCrop(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.060, clearEar: false, name: 'Ref40_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref40', { clearEars: false, sweepSign: 1, frontGapHalf: 0.65, sideDrop: -0.042, napeDrop: -0.042 });

  // Dense shaggy jagged brow-covering layered leaf bangs radiating straight from apex
  for (let i = 0; i < 13; i++) {
    const u = i / 12;
    const thRoot = THREE.MathUtils.lerp(-0.66, 0.66, u);
    const thTip = thRoot + (i % 2 === 0 ? -0.08 : 0.08);
    const jag = (i % 3 === 0 ? -0.018 : i % 3 === 1 ? 0.004 : -0.006);
    const yTip = drop(0.118 + Math.pow(Math.abs(u - 0.5) * 2, 1.8) * -0.022 + jag);
    addApexDrapeLeaf(slot, mat, `Ref40_Bang_${i}`, v, thRoot, thTip, yTip, {
      apexRadius: 0.010, apexY: 0.002 + (i % 2) * 0.003, radOffset: 0.005 + (i % 2) * 0.003,
      wRoot: 0.010, wBelly: 0.0185, wTip: 0.0004, tBelly: 0.0026, bellyPos: 0.46, tipExp: 1.24, midLift: 0.005, tipFlare: 0.006,
    });
  }

  // Fluffy flared cheek/jaw side tufts wrapping inward slightly like screenshot
  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    addApexDrapeLeaf(slot, mat, `Ref40_Fluff_${label}_0`, v, s * 0.85, s * 0.92, drop(0.058), {
      apexRadius: 0.012, apexY: 0.003, radOffset: 0.007, wBelly: 0.021, tBelly: 0.0028, tipExp: 1.22,
      extraTailPts: [[s * 0.138, drop(0.136), 0.044], [s * 0.128, drop(0.082), 0.036], [s * 0.098, drop(0.048), 0.042]],
    });
    addApexDrapeLeaf(slot, mat, `Ref40_Fluff_${label}_1`, v, s * 1.15, s * 1.22, drop(0.072), {
      apexRadius: 0.012, apexY: 0.002, radOffset: 0.006, wBelly: 0.020, tBelly: 0.0026, tipExp: 1.22,
      extraTailPts: [[s * 0.148, drop(0.144), 0.008], [s * 0.152, drop(0.098), -0.006], [s * 0.134, drop(0.064), 0.004]],
    });
  });

  // Playful curved top ahoge leaf
  addAhogeLeaf(slot, mat, v, 'Ref40_Ahoge', -1, 0.064, 0.062, 0.012);
}

// ============================================================================
// #41 — Dramatic Long Twintails (Screenshot 1 Row 2 Right: 7.6k BRS-style)
// ============================================================================
function buildRef41DramaticTwintails(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.3);
  const mat = mats.hair;
  const hDrop = (y: number) => 0.200 + (y - 0.200) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.120, napeY: 0.064, clearEar: true, name: 'Ref41_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref41', { clearEars: true, sweepSign: 0, frontGapHalf: 0.72, napeDrop: -0.016 });

  // Straight blunt layered bangs covering forehead neatly
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const th = THREE.MathUtils.lerp(-0.62, 0.62, u);
    const yTip = hDrop(0.146 + (i % 2 === 0 ? -0.004 : 0.003));
    addApexDrapeLeaf(slot, mat, `Ref41_Bang_${i}`, v, th, th, yTip, {
      apexRadius: 0.009, apexY: 0.001, radOffset: 0.005, wRoot: 0.010, wBelly: 0.0175, wTip: 0.0016, tBelly: 0.0024, bellyPos: 0.48, tipExp: 1.40,
    });
  }

  // Long slender curved cheek framing locks + iconic huge dramatic outward sweeping twintails
  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    addApexDrapeLeaf(slot, mat, `Ref41_SideLock_${label}`, v, s * 0.72, s * 0.76, hDrop(-0.025), {
      apexRadius: 0.011, apexY: 0.002, radOffset: 0.006, wBelly: 0.0155, wTip: 0.0005, tBelly: 0.0026,
      extraTailPts: [[s * 0.116, hDrop(0.112), 0.066], [s * 0.128, hDrop(0.036), 0.056], [s * 0.104, hDrop(-0.028), 0.062]],
    });
    addLayeredTail(slot, mat, v, `Ref41_TwinTail_${label}`, [s * 0.098, 0.246, -0.056], [
      [s * 0.146, 0.264, -0.088],
      [s * 0.208, hDrop(0.195), -0.118],
      [s * 0.242, hDrop(0.045), -0.110],
      [s * 0.268, hDrop(-0.145), -0.072],
      [s * 0.240, hDrop(-0.265), -0.020],
    ], { tieRadius: 0.017, strandCount: 7, mainWidth: 0.026, mainThick: 0.0038, fanSpread: 0.024 });
  });
}

// ============================================================================
// #42 — Cyan Boy Swept Crop (Screenshot 1 Row 4 Left-cyan: 45.3k)
// ============================================================================
function buildRef42CyanBoyCrop(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.120, napeY: 0.068, clearEar: true, name: 'Ref42_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref42', { clearEars: true, sweepSign: -1, frontGapHalf: 0.68 });

  // Soft long sweeping fringe angled cleanly across viewer's right brow/eye (+X)
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const thRoot = THREE.MathUtils.lerp(-0.56, 0.56, u);
    const thTip = thRoot + THREE.MathUtils.lerp(0.18, 0.24, u);
    const yTip = drop(THREE.MathUtils.lerp(0.132, 0.106, u) + (i % 2 === 0 ? -0.005 : 0.004));
    addApexDrapeLeaf(slot, mat, `Ref42_Bang_${i}`, v, thRoot, thTip, yTip, {
      apexRadius: 0.010, apexY: 0.002 + (i % 2) * 0.002, radOffset: 0.005 + (i % 2) * 0.002,
      wRoot: 0.010, wBelly: 0.019, wTip: 0.0005, tBelly: 0.0026, bellyPos: 0.48, tipExp: 1.32, midLift: 0.004,
    });
  }

  // Soft flared cheek ear tufts
  ([-1, 1] as const).forEach((s) => {
    addApexDrapeLeaf(slot, mat, `Ref42_EarTuft_${s > 0 ? 'R' : 'L'}`, v, s * 0.94, s * 0.98, drop(0.088), {
      apexRadius: 0.011, apexY: 0.002, radOffset: 0.006, wBelly: 0.017, tBelly: 0.0026,
      extraTailPts: [[s * 0.132, drop(0.146), 0.036], [s * 0.128, drop(0.098), 0.032]],
    });
  });

  addAhogeLeaf(slot, mat, v, 'Ref42_Ahoge', 1, 0.056, 0.050, 0.008);
}

// ============================================================================
// #43 — Side Ponytail Bob (Screenshot 1 Row 4 Left-pink: 45.3k)
// ============================================================================
function buildRef43SidePonytailBob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.215) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.062, clearEar: false, name: 'Ref43_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref43', { clearEars: false, sweepSign: 1, frontGapHalf: 0.68, sideDrop: -0.055, napeDrop: -0.042 });

  // Soft parted cute rounded bangs
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1;
    const rank = i < 4 ? 3 - i : i - 4;
    const thRoot = s * (0.08 + rank * 0.15);
    const thTip = s * (0.14 + rank * 0.17);
    addApexDrapeLeaf(slot, mat, `Ref43_Bang_${i}`, v, thRoot, thTip, drop(0.142 - rank * 0.004), {
      apexRadius: 0.010, apexY: 0.001, radOffset: 0.005, wBelly: 0.0175, tBelly: 0.0024, bellyPos: 0.46,
    });
  }

  // Cute chin-grazing bob cheek locks
  ([-1, 1] as const).forEach((s) => {
    addApexDrapeLeaf(slot, mat, `Ref43_BobCheek_${s > 0 ? 'R' : 'L'}`, v, s * 0.84, s * 0.84, drop(0.044), {
      apexRadius: 0.011, apexY: 0.002, radOffset: 0.006, wBelly: 0.020, wTip: 0.0018, tBelly: 0.0026,
      extraTailPts: [[s * 0.130, drop(0.118), 0.046], [s * 0.106, drop(0.044), 0.046]],
    });
  });

  // Perky high side ponytail on viewer's right (+X)
  addLayeredTail(slot, mat, v, 'Ref43_SideTail', [0.102, 0.236, -0.030], [
    [0.148, 0.242, -0.040],
    [0.190, drop(0.190), -0.046],
    [0.204, drop(0.112), -0.042],
    [0.186, drop(0.056), -0.034],
  ], { tieRadius: 0.014, strandCount: 6, mainWidth: 0.022, mainThick: 0.0032, fanSpread: 0.018 });
}

// ============================================================================
// #44 — Blonde Shaggy Long (Screenshot 1 Row 4 Right-left: 35k)
// ============================================================================
function buildRef44BlondeShaggyLong(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.78, 1.32);
  const mat = mats.hair;
  const hDrop = (y: number) => 0.200 + (y - 0.200) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.062, clearEar: false, name: 'Ref44_BaseCap' });
  addApexLongCanopy(slot, mat, v, 'Ref44', {
    len, baseTipY: -0.245, midTipY: -0.095, upperTipY: 0.098, frontGapHalf: 0.78, flareX: 1.24, backZ: -0.140, shaggyJitter: 0.024, wMain: 0.024, tMain: 0.0025,
  });

  // Jagged shaggy asymmetric forehead bangs sweeping down right-to-left
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const thRoot = THREE.MathUtils.lerp(0.68, -0.68, u);
    const thTip = thRoot - 0.10;
    const jag = i % 2 === 0 ? -0.018 : 0.006;
    addApexDrapeLeaf(slot, mat, `Ref44_Bang_${i}`, v, thRoot, thTip, hDrop(0.112 + jag), {
      apexRadius: 0.010, apexY: 0.002, radOffset: 0.005 + (i % 2) * 0.0025, wBelly: 0.0175, wTip: 0.0004, tBelly: 0.0025, tipExp: 1.22,
    });
  }
}

// ============================================================================
// #45 — Straight Hime Long (Screenshot 1 Row 4 Right-right: 35k)
// ============================================================================
function buildRef45StraightHimeLong(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.78, 1.32);
  const mat = mats.hair;
  const hDrop = (y: number) => 0.200 + (y - 0.200) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.062, clearEar: false, name: 'Ref45_BaseCap' });
  addApexLongCanopy(slot, mat, v, 'Ref45', {
    len, baseTipY: -0.255, midTipY: -0.115, upperTipY: 0.112, frontGapHalf: 0.76, flareX: 1.12, backZ: -0.132, shaggyJitter: 0.008, wMain: 0.027, tMain: 0.0024,
  });

  // Clean straight blunt fringe across brows + sharp straight jaw-length hime cheek cuts
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const th = THREE.MathUtils.lerp(-0.58, 0.58, u);
    addApexDrapeLeaf(slot, mat, `Ref45_Blunt_${i}`, v, th, th, hDrop(0.146), {
      apexRadius: 0.009, apexY: 0.001, radOffset: 0.005, wBelly: 0.018, wTip: 0.0038, tBelly: 0.0024, bellyPos: 0.50, tipExp: 1.56,
    });
  }
  ([-1, 1] as const).forEach((s) => {
    addApexDrapeLeaf(slot, mat, `Ref45_HimeSide_${s > 0 ? 'R' : 'L'}`, v, s * 0.74, s * 0.74, hDrop(0.036), {
      apexRadius: 0.011, apexY: 0.002, radOffset: 0.006, wBelly: 0.021, wTip: 0.0042, tBelly: 0.0026, bellyPos: 0.50, tipExp: 1.52,
      extraTailPts: [[s * 0.120, hDrop(0.126), 0.062], [s * 0.112, hDrop(0.036), 0.062]],
    });
  });
}

// ============================================================================
// #46 — Silky Straight Long (Screenshot 2 Row 1 Left: 5.1k white long)
// ============================================================================
function buildRef46SilkyStraightLong(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.78, 1.32);
  const mat = mats.hair;
  const hDrop = (y: number) => 0.200 + (y - 0.200) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.062, clearEar: false, name: 'Ref46_BaseCap' });
  addApexLongCanopy(slot, mat, v, 'Ref46', {
    len, baseTipY: -0.275, midTipY: -0.145, upperTipY: 0.120, frontGapHalf: 0.74, flareX: 1.18, backZ: -0.136, shaggyJitter: 0.006, wMain: 0.028, tMain: 0.0024,
  });

  // Airy delicate center-parted wispy bangs
  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    for (let i = 0; i < 3; i++) {
      const th0 = s * (0.08 + i * 0.18);
      const th1 = s * (0.14 + i * 0.22);
      addApexDrapeLeaf(slot, mat, `Ref46_Wisp_${label}_${i}`, v, th0, th1, hDrop(0.146 - i * 0.012), {
        apexRadius: 0.009, apexY: 0.001, radOffset: 0.005, wBelly: 0.0135 - i * 0.001, wTip: 0.0005, tBelly: 0.0020,
      });
    }
    addApexDrapeLeaf(slot, mat, `Ref46_Cheek_${label}`, v, s * 0.72, s * 0.74, hDrop(-0.048), {
      apexRadius: 0.011, apexY: 0.002, radOffset: 0.006, wBelly: 0.017, wTip: 0.0008, tBelly: 0.0024,
      extraTailPts: [[s * 0.122, hDrop(0.118), 0.064], [s * 0.120, hDrop(0.020), 0.056], [s * 0.098, hDrop(-0.048), 0.054]],
    });
  });
}

// ============================================================================
// #47 — Swept Side Pomp (Screenshot 2 Row 1 Right: 12.8k white swept boy)
// ============================================================================
function buildRef47SweptSidePomp(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.198, sideY: 0.124, napeY: 0.068, clearEar: true, name: 'Ref47_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref47', { clearEars: true, sweepSign: 1, frontGapHalf: 0.90 });

  // Clean forehead exposed + bold sweeping layered wave crest sweeping right→left up into a sleek sharp crest!
  const crestWaves = [
    { pts: [crownApexPt(0.75, 0.014, 0.003), clearFront([0.052, 0.242, 0.096], 0.007), clearFront([0.000, 0.268, 0.104], 0.011), clearFront([-0.062, drop(0.278), 0.088], 0.012), [-0.114, drop(0.262), 0.058]] as [number, number, number][], w: 0.025, t: 0.0040 },
    { pts: [crownApexPt(0.42, 0.014, 0.004), clearFront([0.026, 0.258, 0.088], 0.008), clearFront([-0.028, 0.284, 0.088], 0.012), [-0.088, drop(0.292), 0.066], [-0.132, drop(0.268), 0.036]] as [number, number, number][], w: 0.024, t: 0.0038 },
    { pts: [crownApexPt(0.95, 0.014, 0.003), clearFront([0.072, 0.228, 0.082], 0.006), clearFront([0.024, 0.254, 0.098], 0.010), clearFront([-0.036, drop(0.264), 0.092], 0.010), [-0.092, drop(0.242), 0.068]] as [number, number, number][], w: 0.021, t: 0.0034 },
    { pts: [crownApexPt(0.15, 0.014, 0.005), [-0.006, 0.286, 0.058], [-0.058, 0.300, 0.044], [-0.108, drop(0.290), 0.022], [-0.138, drop(0.262), 0.000]] as [number, number, number][], w: 0.022, t: 0.0034 },
    { pts: [crownApexPt(1.18, 0.014, 0.002), [0.092, 0.232, 0.054], [0.114, 0.214, 0.034], [0.116, drop(0.184), 0.016]] as [number, number, number][], w: 0.018, t: 0.0030 },
  ];
  crestWaves.forEach((cw, i) => {
    addSheet(slot, mat, `Ref47_Crest_${i}`, {
      points: cw.pts, wRoot: cw.w * 0.56, wBelly: cw.w, tRoot: cw.t * 0.7, tBelly: cw.t,
      bellyPos: 0.44, outStart: [0.22, 0.65, 0.72], outEnd: [-0.68, 0.55, 0.48],
      edgePinch: 0.74, outerRidge: 0.28, innerFlatten: 0.76,
    }, v);
  });
}

// ============================================================================
// #48 — Blue Leaf-Shingle Crop (Screenshot 2 Row 2 Left: 5.7k iconic blue bowl)
// 100% dense overlapping layered leaf petals from apex around full 360°!
// ============================================================================
function buildRef48BlueLeafCrop(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.190, sideY: 0.118, napeY: 0.068, clearEar: false, name: 'Ref48_BaseCap' });

  // 3 full-360° staggered tiers of slimmer tapered hair locks with softly lifted/opened tips
  const tiers = [
    { name: 'T1', count: 26, yBase: 0.126, yFront: 0.124, rad: 0.0040, apexY: 0.0006, w: 0.0175, t: 0.0032, flare: 0.0062 },
    { name: 'T2', count: 22, yBase: 0.156, yFront: 0.152, rad: 0.0072, apexY: 0.0032, w: 0.0162, t: 0.0030, flare: 0.0095 },
    { name: 'T3', count: 18, yBase: 0.194, yFront: 0.188, rad: 0.0102, apexY: 0.0056, w: 0.0148, t: 0.0026, flare: 0.0125 },
  ];
  tiers.forEach((tr, tIdx) => {
    for (let i = 0; i < tr.count; i++) {
      const rA = hash01(1811 + tIdx * 97 + i * 23);
      const rB = hash01(1907 + tIdx * 101 + i * 31);
      const th = wrapAngle(((i + tIdx * 0.5) / tr.count) * Math.PI * 2 + (rA - 0.5) * 0.05);
      const isFront = Math.cos(th) > 0.2;
      const alt = (rB - 0.5) * 0.020 + (i % 2 === 0 ? -0.005 : 0.005);
      const yTip = drop((isFront ? tr.yFront : tr.yBase - 0.016) + alt);
      const sw = isFront ? -0.10 : 0.08 * Math.sign(Math.sin(th) || 1);
      addApexDrapeLeaf(slot, mat, `Ref48_${tr.name}_${i}`, v, wrapAngle(th - sw), th, yTip, {
        apexRadius: 0.006 + tIdx * 0.003,
        apexY: tr.apexY,
        radOffset: tr.rad,
        wRoot: 0.009,
        wBelly: tr.w,
        wTip: 0.0007,
        tRoot: 0.0022,
        tBelly: tr.t,
        bellyPos: 0.42,
        tipExp: 1.22,
        edgePinch: 0.68,
        outerRidge: 0.30,
        innerFlatten: 0.72,
        midLift: 0.0044 + tIdx * 0.0008,
        tipFlare: tr.flare + rA * 0.0048,
        twist: (i % 2 === 0 ? 1 : -1) * 0.12,
      });
    }
  });
}

// ============================================================================
// #49 — Braided Crown Bun (Screenshot 2 Row 3 Left: 3.1k sleek high ball bun)
// ============================================================================
function buildRef49BraidedCrownBun(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const mat = mats.hair;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.198, sideY: 0.124, napeY: 0.072, name: 'Ref49_BaseCap' });
  addUpwardConvergingBunBase(slot, mat, v, 'Ref49', [0.0, 0.324, -0.016], false);
  addSculptedBun(slot, mat, v, 'Ref49_Bun', [0.0, 0.324, -0.016], 0.056, 0.048, 0.054, false);
}

// ============================================================================
// #50 — Airy Low Twintails (Screenshot 2 Row 3 Right: 3.1k white low tails)
// ============================================================================
function buildRef50AiryLowTwintails(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.3);
  const mat = mats.hair;
  const hDrop = (y: number) => 0.200 + (y - 0.200) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.120, napeY: 0.066, clearEar: true, name: 'Ref50_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref50', { clearEars: true, sweepSign: 0, frontGapHalf: 0.68 });

  // Soft parted airy forehead bangs
  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    for (let i = 0; i < 4; i++) {
      const th0 = s * (0.06 + i * 0.16);
      const th1 = s * (0.12 + i * 0.18);
      addApexDrapeLeaf(slot, mat, `Ref50_Bang_${label}_${i}`, v, th0, th1, hDrop(0.140 - i * 0.008), {
        apexRadius: 0.009, apexY: 0.002, radOffset: 0.005, wBelly: 0.0155, wTip: 0.0005, tBelly: 0.0024,
      });
    }
    // Low flared medium twin-tails sweeping outward past cheeks/shoulders
    addLayeredTail(slot, mat, v, `Ref50_LowTail_${label}`, [s * 0.100, 0.132, -0.044], [
      [s * 0.138, hDrop(0.108), -0.048],
      [s * 0.172, hDrop(0.010), -0.036],
      [s * 0.184, hDrop(-0.088), -0.012],
      [s * 0.162, hDrop(-0.142), 0.014],
    ], { tieRadius: 0.014, strandCount: 6, mainWidth: 0.024, mainThick: 0.0032, fanSpread: 0.018 });
  });

  addAhogeLeaf(slot, mat, v, 'Ref50_Ahoge', -1, 0.048, 0.044, 0.010);
}

// ============================================================================
// #51 — Windswept Blonde Spikes (Screenshot 2 Row 4 Left: 14.6k JRPG spiky)
// ============================================================================
function buildRef51WindsweptBlonde(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.064, clearEar: false, name: 'Ref51_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref51', { clearEars: false, sweepSign: 1, frontGapHalf: 0.62, sideDrop: -0.032, napeDrop: -0.026 });

  // Dynamic wide spiky fan sweeping vigorously right-to-left across forehead and temples
  const windSpikes = [
    { th0: 0.35, pts: [clearFront([0.042, 0.254, 0.098], 0.007), clearFront([-0.016, 0.214, 0.128], 0.012), clearFront([-0.088, drop(0.150), 0.118], 0.012), [-0.144, drop(0.088), 0.082]] as [number, number, number][], w: 0.025 },
    { th0: 0.10, pts: [clearFront([0.018, 0.262, 0.092], 0.007), clearFront([-0.044, 0.226, 0.122], 0.012), clearFront([-0.116, drop(0.168), 0.104], 0.012), [-0.168, drop(0.108), 0.064]] as [number, number, number][], w: 0.024 },
    { th0: 0.65, pts: [clearFront([0.068, 0.246, 0.084], 0.006), clearFront([0.016, 0.204, 0.122], 0.010), clearFront([-0.042, drop(0.142), 0.124], 0.010), [-0.086, drop(0.082), 0.106]] as [number, number, number][], w: 0.022 },
    { th0: 0.90, pts: [clearFront([0.084, 0.236, 0.068], 0.006), clearFront([0.056, 0.194, 0.108], 0.009), clearFront([0.024, drop(0.136), 0.122], 0.009), [0.004, drop(0.088), 0.114]] as [number, number, number][], w: 0.020 },
    // Wild flaring outward spikes on viewer's right (+X) and left (-X)
    { th0: 1.05, pts: [[0.094, 0.248, 0.046], [0.142, 0.232, 0.044], [0.184, 0.206, 0.026], [0.204, 0.174, 0.008]] as [number, number, number][], w: 0.022 },
    { th0: 1.25, pts: [[0.096, 0.264, 0.016], [0.148, 0.270, 0.012], [0.194, 0.264, -0.006], [0.214, 0.244, -0.024]] as [number, number, number][], w: 0.021 },
    { th0: -0.95, pts: [[-0.084, 0.258, 0.040], [-0.140, 0.258, 0.030], [-0.186, 0.242, 0.006], [-0.204, 0.214, -0.018]] as [number, number, number][], w: 0.022 },
    { th0: -1.18, pts: [[-0.090, 0.236, 0.028], [-0.142, 0.206, 0.024], [-0.178, 0.162, 0.008], [-0.188, drop(0.112), -0.012]] as [number, number, number][], w: 0.021 },
    { th0: 0.48, pts: [[0.046, 0.276, 0.022], [0.096, 0.300, 0.016], [0.144, 0.306, -0.006], [0.172, 0.292, -0.026]] as [number, number, number][], w: 0.020 },
  ];
  windSpikes.forEach((ws, i) => {
    addSheet(slot, mat, `Ref51_WindSpike_${i}`, {
      points: [crownApexPt(ws.th0, 0.012, 0.005), ...ws.pts],
      wRoot: ws.w * 0.56, wBelly: ws.w, wTip: 0.0004,
      tRoot: 0.0024, tBelly: 0.0034, tTip: 0.0003,
      bellyPos: 0.42, tipExp: 1.24, outStart: [Math.sin(ws.th0) * 0.4, 0.65, 0.65],
      edgePinch: 0.74, outerRidge: 0.28, innerFlatten: 0.76, lengthSegments: 22, radialSegments: 14,
    }, v);
  });
}

// ============================================================================
// #52 — Petal Layered Bob (Screenshot 2 Row 5 Left: 4.6k pink petal bob)
// Wide soft overlapping flower-petal leaves flaring subtly at jaw/chin tips
// ============================================================================
function buildRef52PetalLayeredBob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.215) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.062, clearEar: false, name: 'Ref52_BaseCap' });

  // Outer wide rounded petal silhouette draping seamlessly from apex right down around jaw/chin
  const outerPetals = 16;
  for (let i = 0; i < outerPetals; i++) {
    const th = wrapAngle((i / outerPetals) * Math.PI * 2);
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const isFront = cosT > 0.35;
    const tipY = drop(isFront ? 0.088 + Math.abs(sinT) * -0.042 : 0.036 + (i % 2 === 0 ? -0.008 : 0.008));
    const flare = isFront ? 0.122 : 0.148;
    addApexDrapeLeaf(slot, mat, `Ref52_PetalOut_${i}`, v, th, th, tipY, {
      apexRadius: 0.007, apexY: 0.001, radOffset: 0.0046,
      wRoot: 0.011, wBelly: 0.030, wTip: 0.0010, tRoot: 0.0024, tBelly: 0.0034,
      bellyPos: 0.56, tipExp: 1.20, edgePinch: 0.72, outerRidge: 0.22, innerFlatten: 0.76, lengthSegments: 26,
      extraTailPts: [
        skullPt(th, 0.132, 0.014),
        [sinT * (flare * 0.96), drop(0.088), -0.012 + cosT * (isFront ? 0.136 : 0.150)],
        [sinT * flare, tipY, -0.012 + cosT * (isFront ? 0.118 : 0.138)],
      ],
    });
  }

  // Secondary overlapping shorter upper locks fanning softly with airy flared tips
  const innerPetals = 13;
  for (let i = 0; i < innerPetals; i++) {
    const rA = hash01(2003 + i * 17);
    const th = wrapAngle(((i + 0.5) / innerPetals) * Math.PI * 2 + (rA - 0.5) * 0.04);
    const tipY = drop(0.144 + (rA - 0.5) * 0.022);
    addApexDrapeLeaf(slot, mat, `Ref52_PetalTop_${i}`, v, th, th, tipY, {
      apexRadius: 0.010, apexY: 0.0042, radOffset: 0.0080,
      wRoot: 0.009, wBelly: 0.0195, wTip: 0.0007, tRoot: 0.0021, tBelly: 0.0028,
      bellyPos: 0.44, tipExp: 1.20, midLift: 0.0048, tipFlare: 0.0105 + rA * 0.0050, twist: (i % 2 === 0 ? 1 : -1) * 0.11,
    });
  }
}

export function buildRef40To52FrontHair(
  slot: THREE.Group,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): boolean {
  switch (hair.frontStyle) {
    case 'ref_40_shaggy_ahoge_crop':
      buildRef40ShaggyAhogeCrop(slot, hair, mats);
      return true;
    case 'ref_41_dramatic_twintails':
      buildRef41DramaticTwintails(slot, hair, mats);
      return true;
    case 'ref_42_cyan_boy_crop':
      buildRef42CyanBoyCrop(slot, hair, mats);
      return true;
    case 'ref_43_side_ponytail_bob':
      buildRef43SidePonytailBob(slot, hair, mats);
      return true;
    case 'ref_44_blonde_shaggy_long':
      buildRef44BlondeShaggyLong(slot, hair, mats);
      return true;
    case 'ref_45_straight_hime_long':
      buildRef45StraightHimeLong(slot, hair, mats);
      return true;
    case 'ref_46_silky_straight_long':
      buildRef46SilkyStraightLong(slot, hair, mats);
      return true;
    case 'ref_47_swept_side_pomp':
      buildRef47SweptSidePomp(slot, hair, mats);
      return true;
    case 'ref_48_blue_leaf_crop':
      buildRef48BlueLeafCrop(slot, hair, mats);
      return true;
    case 'ref_49_braided_crown_bun':
      buildRef49BraidedCrownBun(slot, hair, mats);
      return true;
    case 'ref_50_airy_low_twintails':
      buildRef50AiryLowTwintails(slot, hair, mats);
      return true;
    case 'ref_51_windswept_blonde':
      buildRef51WindsweptBlonde(slot, hair, mats);
      return true;
    case 'ref_52_petal_layered_bob':
      buildRef52PetalLayeredBob(slot, hair, mats);
      return true;
    default:
      return false;
  }
}
