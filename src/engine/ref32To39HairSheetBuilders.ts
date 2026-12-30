import * as THREE from 'three';
import { HairConfig, HairFrontStyleId } from '../types/character';
import { CharacterMaterialSet } from './materials';
import {
  addSheet,
  buildCroppedUndercutBaseCap,
  clearFront,
  skullPt,
} from './ref31HairSheetBuilder';

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const hash01 = (n: number) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Tiny crown-whorl origin point sitting cleanly on top of the head apex so
 * radiating leaf sheets overlap like layered petals with zero bald spot or disc.
 */
export function crownApexPt(
  theta: number,
  radius: number,
  yOffset = 0,
  centerZ = -0.013,
): [number, number, number] {
  return [
    Math.sin(theta) * radius,
    0.284 + yOffset,
    centerZ + Math.cos(theta) * radius,
  ];
}

/**
 * Compact closed-pole hair crown patch sealing the exact top skull ring (y = 0.252..0.2865)
 * underneath radiating hair sheets so zero bald scalp hole ever shows from top-down camera angles
 * on either male (y = 0.280) or female (y = 0.278) heads.
 */
export function addCrownPolePatch(
  slot: THREE.Group,
  mat: THREE.Material,
  prefix: string,
): void {
  const rings = [
    { y: 0.2865, rx: 0.0, rz: 0.0, oz: -0.013 },
    { y: 0.2845, rx: 0.022, rz: 0.025, oz: -0.013 },
    { y: 0.2810, rx: 0.036, rz: 0.040, oz: -0.013 },
    { y: 0.2740, rx: 0.052, rz: 0.058, oz: -0.014 },
    { y: 0.2640, rx: 0.069, rz: 0.077, oz: -0.015 },
    { y: 0.2500, rx: 0.084, rz: 0.095, oz: -0.017 },
  ];
  const lonSegs = 28;
  const cols = lonSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / (rings.length - 1);
    for (let c = 0; c <= lonSegs; c++) {
      const u = c / lonSegs;
      const th = u * Math.PI * 2 - Math.PI;
      positions.push(
        Math.sin(th) * ring.rx,
        ring.y,
        ring.oz + Math.cos(th) * ring.rz,
      );
      uvs.push(u, 1 - v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let c = 0; c < lonSegs; c++) {
      const i0 = r * cols + c;
      const i1 = i0 + 1;
      const i2 = (r + 1) * cols + c;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1, i1, i2, i3);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = `${prefix}_CrownPolePatch`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  slot.add(mesh);
}

/**
 * Clean anatomical lower edge height clearing both ears cleanly:
 * theta = 0 front (+Z), ±1.36..±1.88 ears, ±PI center back nape (-Z)
 */
export function earAndNapeTipY(theta: number, baseRowDrop: number, clearEars = true): number {
  const a = Math.abs(wrapAngle(theta));
  if (a < 1.34) {
    const t = THREE.MathUtils.clamp((a - 0.96) / 0.38, 0, 1);
    return THREE.MathUtils.lerp(0.140, 0.112, t) + baseRowDrop * 0.35;
  }
  if (clearEars && a <= 1.88) {
    const arch = Math.exp(-Math.pow((a - 1.62) / 0.24, 2));
    return 0.124 + arch * 0.012 + baseRowDrop * 0.25;
  }
  const u = THREE.MathUtils.clamp((a - 1.88) / (Math.PI - 1.88), 0, 1);
  return THREE.MathUtils.lerp(0.098, 0.068, Math.pow(u, 0.85)) + baseRowDrop;
}

/**
 * Builds a single continuous flat, wide, thin sculpted leaf sheet originating
 * RIGHT AT the crown apex/whorl (`y ≈ 0.279..0.283`) and hugging the actual
 * 3D rounded dome shoulder down to `yTip`.
 * Completely replaces any visible helmet dome with genuine overlapping leaf sheets!
 */
export function addApexDrapeLeaf(
  slot: THREE.Group,
  mat: THREE.Material,
  name: string,
  volume: number,
  thRoot: number,
  thTip: number,
  yTip: number,
  opts?: {
    apexRadius?: number;
    apexY?: number;
    apexCenterZ?: number;
    radOffset?: number;
    wRoot?: number;
    wBelly?: number;
    wTip?: number;
    tRoot?: number;
    tBelly?: number;
    tTip?: number;
    bellyPos?: number;
    tipExp?: number;
    edgePinch?: number;
    outerRidge?: number;
    innerFlatten?: number;
    lengthSegments?: number;
    radialSegments?: number;
    extraTailPts?: [number, number, number][];
    midLift?: number;
    tipFlare?: number;
    twist?: number;
  },
): void {
  const delta = wrapAngle(thTip - thRoot);
  const apexR = opts?.apexRadius ?? 0.008;
  const apexY = opts?.apexY ?? 0.001;
  const apexZ = opts?.apexCenterZ ?? -0.015;
  const rad = opts?.radOffset ?? 0.004;
  const midLift = opts?.midLift ?? 0.003;
  const tipFlare = opts?.tipFlare ?? 0.0;

  const p0 = crownApexPt(thRoot, apexR, apexY, apexZ);

  const pts: [number, number, number][] = [p0];
  if (opts?.extraTailPts && opts.extraTailPts.length > 0) {
    // Follow rounded upper dome shoulder smoothly down to y=0.19 before custom tail
    const th1 = wrapAngle(thRoot + delta * 0.20);
    const th2 = wrapAngle(thRoot + delta * 0.42);
    const th3 = wrapAngle(thRoot + delta * 0.65);
    pts.push(
      skullPt(th1, 0.268, rad + midLift * 0.7),
      skullPt(th2, 0.238, rad + midLift + 0.002),
      skullPt(th3, 0.196, rad + midLift + 0.002),
      ...opts.extraTailPts,
    );
  } else {
    const th1 = wrapAngle(thRoot + delta * 0.22);
    const th2 = wrapAngle(thRoot + delta * 0.48);
    const th3 = wrapAngle(thRoot + delta * 0.76);
    const thEnd = wrapAngle(thRoot + delta);

    const y1 = Math.max(yTip + 0.024, THREE.MathUtils.lerp(0.274, yTip, 0.18));
    const y2 = Math.max(yTip + 0.012, THREE.MathUtils.lerp(0.262, yTip, 0.46));
    const y3 = Math.max(yTip + 0.004, THREE.MathUtils.lerp(0.244, yTip, 0.76));

    const r1 = rad + midLift * 0.55;
    const r2 = rad + midLift + 0.0018;
    const r3 = rad + Math.max(midLift + 0.0015, tipFlare * 0.50);
    const rEnd = rad + tipFlare;

    pts.push(
      skullPt(th1, Math.min(0.271, y1), r1),
      skullPt(th2, Math.min(0.252, y2), r2),
      skullPt(th3, Math.min(0.228, y3), r3),
      skullPt(thEnd, yTip, rEnd),
    );
  }

  const midTh = wrapAngle(thRoot + delta * 0.52);
  addSheet(
    slot,
    mat,
    name,
    {
      points: pts,
      wRoot: opts?.wRoot ?? 0.0135,
      wBelly: opts?.wBelly ?? 0.0205,
      wTip: opts?.wTip ?? 0.00045,
      tRoot: opts?.tRoot ?? 0.0022,
      tBelly: opts?.tBelly ?? 0.0027,
      tTip: opts?.tTip ?? 0.00028,
      bellyPos: opts?.bellyPos ?? 0.42,
      tipExp: opts?.tipExp ?? 1.26,
      outStart: [Math.sin(thRoot) * 0.55, 0.82, Math.cos(thRoot) * 0.55],
      outEnd: [Math.sin(midTh) * 0.96, 0.16, Math.cos(midTh) * 0.96],
      edgePinch: opts?.edgePinch ?? 0.72,
      outerRidge: opts?.outerRidge ?? 0.26,
      innerFlatten: opts?.innerFlatten ?? 0.74,
      twist: opts?.twist ?? 0,
      rootTuck: true,
      lengthSegments: opts?.lengthSegments ?? 24,
      radialSegments: opts?.radialSegments ?? 14,
    },
    volume,
  );
}

/**
 * Dense 360° radiating umbrella canopy originating RIGHT AT THE TOP CROWN APEX.
 * Completely eliminates any bald helmet dome on short styles (#32, #35, #36, #37).
 * Covers sides & back down to ear arch / nape in 3 staggered overlapping leaf tiers!
 */
export function addApexShortCanopy(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  cfg?: {
    clearEars?: boolean;
    sweepSign?: number; // +1 right→left, -1 left→right, 0 symmetrical
    frontGapHalf?: number; // skip narrow front arc covered by sculpted hero bangs
    napeDrop?: number;
    sideDrop?: number;
    apexCenterZ?: number;
    includeTopLayer?: boolean;
  },
): void {
  const clearEars = cfg?.clearEars ?? true;
  const sweepSign = cfg?.sweepSign ?? 1;
  const frontGap = cfg?.frontGapHalf ?? 0.72;
  const napeDrop = cfg?.napeDrop ?? 0;
  const sideDrop = cfg?.sideDrop ?? 0;
  const apexZ = cfg?.apexCenterZ ?? -0.015;

  const arcStart = frontGap;
  const arcSpan = Math.PI * 2 - frontGap * 2;

  // Inner 360° Upper-Crown Seal: 16 wide overlapping flat leaves covering the ENTIRE upper dome
  // (including the front wedge behind bangs!) down to y=0.194 so zero white scalp ever peeks through!
  const sealCount = 16;
  for (let i = 0; i < sealCount; i++) {
    const thTip = wrapAngle((i / sealCount) * Math.PI * 2);
    const thRoot = wrapAngle(thTip - 0.14 * sweepSign);
    addApexDrapeLeaf(slot, mat, `${prefix}_UpperSeal_${i}`, volume, thRoot, thTip, 0.192, {
      apexRadius: 0.005,
      apexY: 0.0002,
      apexCenterZ: apexZ,
      radOffset: 0.0028,
      wRoot: 0.015,
      wBelly: 0.0265,
      tRoot: 0.0022,
      tBelly: 0.0025,
      bellyPos: 0.45,
      midLift: 0.0022,
      tipFlare: 0.0,
      lengthSegments: 18,
      radialSegments: 12,
    });
  }

  // Tier 1 (Full Inner Canopy): 24 slimmer staggered locks with subtly lifted tips (no flat scale wall!)
  const t1Count = 24;
  for (let i = 0; i < t1Count; i++) {
    const u = i / (t1Count - 1);
    const rA = hash01(201 + i * 17);
    const rB = hash01(311 + i * 23);
    const thTip = wrapAngle(arcStart + u * arcSpan + (rA - 0.5) * 0.045);
    const sideBias = Math.abs(Math.sin(thTip));
    const sweep = (0.14 + (1 - sideBias) * 0.08) * sweepSign;
    const thRoot = wrapAngle(thTip - sweep * (Math.cos(thTip) > 0.35 ? 0.5 : 1.0));
    const yTip =
      earAndNapeTipY(thTip, sideBias > 0.65 ? sideDrop : napeDrop, clearEars) +
      (rB - 0.5) * 0.013 +
      (i % 2 === 0 ? -0.004 : 0.004);
    addApexDrapeLeaf(slot, mat, `${prefix}_ApexT1_${i}`, volume, thRoot, thTip, yTip, {
      apexRadius: 0.007,
      apexY: 0.0005,
      apexCenterZ: apexZ,
      radOffset: 0.0036,
      wRoot: 0.0095,
      wBelly: 0.0178,
      wTip: 0.0005,
      tRoot: 0.0021,
      tBelly: 0.0025,
      bellyPos: 0.42,
      tipExp: 1.24,
      midLift: 0.0028,
      tipFlare: 0.0056 + rA * 0.0046,
      twist: (i % 2 === 0 ? 1 : -1) * 0.09,
    });
  }

  // Tier 2 (Mid Layered Strands): 20 slimmer locks with organic varied lengths & gently flared tips
  const t2Count = 20;
  for (let i = 0; i < t2Count; i++) {
    const u = (i + 0.5) / t2Count;
    const rA = hash01(409 + i * 29);
    const rB = hash01(521 + i * 31);
    const thTip = wrapAngle(arcStart + 0.03 + u * (arcSpan - 0.06) + (rA - 0.5) * 0.06);
    const sideBias = Math.abs(Math.sin(thTip));
    const sweep = (0.20 + (1 - sideBias) * 0.08) * sweepSign;
    const thRoot = wrapAngle(thTip - sweep);
    const yBase = earAndNapeTipY(thTip, 0.046 + (sideBias > 0.65 ? sideDrop : napeDrop) * 0.6, clearEars);
    const yTip = yBase + (rB - 0.5) * 0.024 + (i % 2 === 0 ? -0.006 : 0.006);
    addApexDrapeLeaf(slot, mat, `${prefix}_ApexT2_${i}`, volume, thRoot, thTip, yTip, {
      apexRadius: 0.010,
      apexY: 0.0028,
      apexCenterZ: apexZ,
      radOffset: 0.0062,
      wRoot: 0.009,
      wBelly: 0.0158,
      wTip: 0.0005,
      tRoot: 0.0020,
      tBelly: 0.0024,
      bellyPos: 0.38,
      tipExp: 1.22,
      midLift: 0.0038,
      tipFlare: 0.0084 + rA * 0.0058,
      twist: (i % 2 === 0 ? -1 : 1) * 0.12,
    });
  }

  // Tier 3 (Upper Sculpted Lock Crown): 16 airy upper locks with softly opened tips
  if (cfg?.includeTopLayer !== false) {
    const t3Count = 16;
    for (let i = 0; i < t3Count; i++) {
      const u = (i + 0.5) / t3Count;
      const rA = hash01(619 + i * 37);
      const rB = hash01(733 + i * 41);
      const thTip = wrapAngle(arcStart + 0.06 + u * (arcSpan - 0.12) + (rA - 0.5) * 0.06);
      const thRoot = wrapAngle(thTip - 0.22 * sweepSign);
      const yTip = 0.172 + Math.sin(u * Math.PI) * 0.012 + (rB - 0.5) * 0.026 + (i % 2 === 0 ? -0.006 : 0.006);
      addApexDrapeLeaf(slot, mat, `${prefix}_ApexT3_${i}`, volume, thRoot, thTip, yTip, {
        apexRadius: 0.012,
        apexY: 0.0046,
        apexCenterZ: apexZ,
        radOffset: 0.0088,
        wRoot: 0.0085,
        wBelly: 0.0144,
        wTip: 0.0005,
        tRoot: 0.0019,
        tBelly: 0.0023,
        bellyPos: 0.36,
        tipExp: 1.22,
        midLift: 0.0046,
        tipFlare: 0.0102 + rA * 0.0060,
        twist: (i % 2 === 0 ? 1 : -1) * 0.14,
      });
    }
  }

  // Subtle crown whorl locks sealing the very center apex cleanly while keeping tips airy
  const whorlLeaves = 11;
  for (let i = 0; i < whorlLeaves; i++) {
    const rA = hash01(827 + i * 43);
    const rB = hash01(941 + i * 47);
    const a = (i / whorlLeaves) * Math.PI * 2;
    const thTip = wrapAngle(a + 0.24 * sweepSign + (rA - 0.5) * 0.07);
    addApexDrapeLeaf(slot, mat, `${prefix}_Whorl_${i}`, volume, a, thTip, 0.222 + (rB - 0.5) * 0.018, {
      apexRadius: 0.003,
      apexY: 0.0062,
      apexCenterZ: apexZ,
      radOffset: 0.0098,
      wRoot: 0.010,
      wBelly: 0.0140,
      wTip: 0.0005,
      tRoot: 0.0019,
      tBelly: 0.0022,
      bellyPos: 0.34,
      tipExp: 1.20,
      midLift: 0.0042,
      tipFlare: 0.0085 + rA * 0.0048,
      twist: (i % 2 === 0 ? -1 : 1) * 0.11,
      lengthSegments: 16,
      radialSegments: 12,
    });
  }
}

/**
 * Helper: Dense 360° flat wide upward-sweeping hair sheets converging tightly into a high crown bun base.
 * 32 staggered overlapping leaves cover the skull dome 100% with ZERO bare helmet showing.
 */
export function addUpwardConvergingBunBase(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  bunCenter: [number, number, number],
  leaveFrontPartGap = true,
): void {
  const count = 32;
  for (let i = 0; i < count; i++) {
    const th = wrapAngle((i / count) * Math.PI * 2);
    const absT = Math.abs(th);
    if (leaveFrontPartGap && absT < 0.06) continue;
    const layer = i % 2;
    const yStart = earAndNapeTipY(th, absT < 1.05 ? 0.064 : -0.002, true);
    const p0 = skullPt(th, yStart, 0.0018 + layer * 0.0014);
    const y1 = THREE.MathUtils.lerp(yStart, 0.214, 0.52);
    const p1 = skullPt(th, Math.max(yStart + 0.018, y1), 0.0048 + layer * 0.0022);
    const p2 = skullPt(th * 0.96, 0.258, 0.0056 + layer * 0.0020);
    const p3: [number, number, number] = [
      bunCenter[0] + Math.sin(th) * (0.030 + layer * 0.004),
      bunCenter[1] - 0.020,
      bunCenter[2] + Math.cos(th) * (0.030 + layer * 0.004),
    ];
    const p4: [number, number, number] = [
      bunCenter[0] + Math.sin(th) * 0.015,
      bunCenter[1] - 0.002,
      bunCenter[2] + Math.cos(th) * 0.015,
    ];
    addSheet(slot, mat, `${prefix}_Pull_${i}`, {
      points: [p0, p1, p2, p3, p4],
      wRoot: 0.020,
      wBelly: 0.021,
      wTip: 0.006,
      tRoot: 0.0022,
      tBelly: 0.0026,
      tTip: 0.0012,
      bellyPos: 0.36,
      outStart: [Math.sin(th), 0.14, Math.cos(th)],
      outEnd: [Math.sin(th) * 0.72, 0.68, Math.cos(th) * 0.72],
      edgePinch: 0.70,
      outerRidge: 0.26,
      innerFlatten: 0.76,
      lengthSegments: 22,
      radialSegments: 12,
    }, volume);
  }
}

/**
 * Helper: Sculpted coiled bun (sleek rounded wraps or spiky starburst bun).
 */
export function addSculptedBun(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  center: [number, number, number],
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  spiky: boolean,
): void {
  const coreGeom = new THREE.SphereGeometry(radiusX * 0.76, 22, 16);
  coreGeom.scale(1.0, radiusY / radiusX, radiusZ / radiusX);
  const core = new THREE.Mesh(coreGeom, mat);
  core.name = `${prefix}_Core`;
  core.position.set(center[0], center[1], center[2]);
  core.castShadow = true;
  core.receiveShadow = true;
  slot.add(core);

  const bandGeom = new THREE.TorusGeometry(radiusX * 0.78, 0.0055, 10, 26);
  bandGeom.rotateX(Math.PI / 2 - 0.18);
  const band = new THREE.Mesh(bandGeom, mat);
  band.name = `${prefix}_TieBand`;
  band.position.set(center[0], center[1] - radiusY * 0.62, center[2] + 0.003);
  band.castShadow = true;
  band.receiveShadow = true;
  slot.add(band);

  const wraps = spiky ? 8 : 10;
  for (let i = 0; i < wraps; i++) {
    const a0 = (i / wraps) * Math.PI * 2;
    const pts: [number, number, number][] = [];
    for (let k = 0; k <= 4; k++) {
      const u = k / 4;
      const a = a0 + u * 1.48;
      const elev = -0.58 + u * (spiky ? 1.18 : 1.10);
      const rFactor = Math.sqrt(Math.max(0.18, 1 - elev * elev * 0.56));
      const bump = 1.0 + (i % 2) * 0.07;
      pts.push([
        center[0] + Math.sin(a) * radiusX * rFactor * bump,
        center[1] + elev * radiusY * 0.94,
        center[2] + Math.cos(a) * radiusZ * rFactor * bump,
      ]);
    }
    const midA = a0 + 0.74;
    addSheet(slot, mat, `${prefix}_Wrap_${i}`, {
      points: pts,
      wRoot: spiky ? 0.012 : 0.015,
      wBelly: spiky ? 0.014 : 0.018,
      wTip: spiky ? 0.0012 : 0.0032,
      tRoot: 0.0022,
      tBelly: 0.0030,
      tTip: 0.0010,
      bellyPos: 0.45,
      outStart: [Math.sin(a0), -0.1, Math.cos(a0)],
      outEnd: [Math.sin(midA), 0.55, Math.cos(midA)],
      edgePinch: 0.70,
      outerRidge: 0.24,
      innerFlatten: 0.74,
      lengthSegments: 16,
      radialSegments: 12,
    }, volume);
  }

  if (spiky) {
    const spikeCount = 11;
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2 + 0.14;
      const h = (i % 2 === 0 ? 0.068 : 0.052) * (0.9 + (i % 3) * 0.08);
      const splay = i % 2 === 0 ? 0.044 : 0.032;
      addSheet(slot, mat, `${prefix}_Spike_${i}`, {
        points: [
          [center[0] + Math.sin(a) * radiusX * 0.35, center[1] + radiusY * 0.12, center[2] + Math.cos(a) * radiusZ * 0.35],
          [center[0] + Math.sin(a) * (radiusX * 0.6 + splay * 0.35), center[1] + radiusY * 0.65 + h * 0.38, center[2] + Math.cos(a) * (radiusZ * 0.6 + splay * 0.35)],
          [center[0] + Math.sin(a) * (radiusX * 0.65 + splay * 0.85), center[1] + radiusY * 0.75 + h * 0.88, center[2] + Math.cos(a) * (radiusZ * 0.65 + splay * 0.85)],
        ],
        wRoot: 0.0085,
        wBelly: 0.0078,
        wTip: 0.0004,
        tRoot: 0.0022,
        tBelly: 0.0024,
        tTip: 0.00025,
        bellyPos: 0.30,
        tipExp: 1.20,
        outStart: [Math.sin(a), 0.35, Math.cos(a)],
        outEnd: [Math.sin(a), 0.55, Math.cos(a)],
        edgePinch: 0.74,
        outerRidge: 0.28,
        innerFlatten: 0.74,
        lengthSegments: 14,
        radialSegments: 10,
      }, volume);
    }
  }
}

// ============================================================================
// #32 — Layered Swept Short (Row 1 Left in screenshot: 22k views)
// ============================================================================
function buildRef32LayeredSweptShort(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.122, napeY: 0.068, name: 'Ref32_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref32', { clearEars: true, sweepSign: 1, frontGapHalf: 0.68 });

  // Inner forehead layered flat leaves originating right near upper crown
  for (let i = 0; i < 11; i++) {
    const u = i / 10;
    const thRoot = THREE.MathUtils.lerp(0.54, -0.50, u);
    const thTip = thRoot - THREE.MathUtils.lerp(0.24, 0.14, u);
    const yTip = drop(0.148 + Math.sin(u * Math.PI) * 0.014 + (i % 2 === 0 ? -0.003 : 0.003));
    addApexDrapeLeaf(slot, mat, `Ref32_InnerBang_${i}`, v, thRoot, thTip, yTip, {
      apexRadius: 0.012, apexY: 0.001, radOffset: 0.0046, wRoot: 0.010, wBelly: 0.016, tBelly: 0.0022, midLift: 0.003,
    });
  }

  // Hero outer sculpted diagonal layered bang blades (sweeping right→left from apex)
  const heroBangs = [
    { pts: [crownApexPt(0.45, 0.016, 0.005), clearFront([0.056, 0.258, 0.088], 0.007), clearFront([0.012, 0.226, 0.120], 0.011), clearFront([-0.036, drop(0.180), 0.128], 0.011), clearFront([-0.068, drop(0.130), 0.114], 0.009)], w: 0.024, t: 0.0038, out: [-0.35, 0.30, 0.88] as [number, number, number] },
    { pts: [crownApexPt(0.75, 0.016, 0.005), clearFront([0.078, 0.248, 0.074], 0.006), clearFront([0.038, 0.218, 0.114], 0.010), clearFront([-0.006, drop(0.172), 0.126], 0.010), clearFront([-0.032, drop(0.126), 0.118], 0.008)], w: 0.020, t: 0.0034, out: [-0.20, 0.26, 0.94] as [number, number, number] },
    { pts: [crownApexPt(0.15, 0.016, 0.006), clearFront([0.022, 0.264, 0.090], 0.007), clearFront([-0.028, 0.232, 0.118], 0.011), clearFront([-0.078, drop(0.182), 0.114], 0.011), clearFront([-0.110, drop(0.126), 0.084], 0.008)], w: 0.022, t: 0.0036, out: [-0.62, 0.26, 0.74] as [number, number, number] },
    { pts: [crownApexPt(1.05, 0.016, 0.005), clearFront([0.088, 0.242, 0.066], 0.006), clearFront([0.068, 0.206, 0.106], 0.009), clearFront([0.044, drop(0.164), 0.120], 0.009), clearFront([0.024, drop(0.130), 0.116], 0.007)], w: 0.018, t: 0.0032, out: [0.22, 0.22, 0.95] as [number, number, number] },
    // Right-temple framing counter leaves from apex
    { pts: [crownApexPt(1.25, 0.016, 0.005), clearFront([0.066, 0.254, 0.078], 0.006), clearFront([0.092, 0.214, 0.096], 0.009), clearFront([0.106, drop(0.168), 0.092], 0.009), clearFront([0.108, drop(0.116), 0.064], 0.007)], w: 0.018, t: 0.0032, out: [0.76, 0.22, 0.62] as [number, number, number] },
    { pts: [crownApexPt(1.45, 0.016, 0.004), clearFront([0.076, 0.244, 0.062], 0.006), clearFront([0.114, 0.200, 0.076], 0.009), clearFront([0.132, drop(0.154), 0.056], 0.009), clearFront([0.126, drop(0.102), 0.036], 0.007)], w: 0.018, t: 0.0030, out: [0.90, 0.16, 0.40] as [number, number, number] },
  ];
  heroBangs.forEach((b, i) => {
    addSheet(slot, mat, `Ref32_HeroBang_${i}`, {
      points: b.pts, wRoot: b.w * 0.56, wBelly: b.w, tRoot: b.t * 0.68, tBelly: b.t,
      bellyPos: 0.44, tipExp: 1.32, outStart: b.out, edgePinch: 0.72, outerRidge: 0.26, innerFlatten: 0.76,
    }, v);
  });

  // Left cheek-framing flared layered side locks originating from apex
  [
    { th: -0.95, pts: [[-0.076, 0.242, 0.056], [-0.118, 0.204, 0.068], [-0.138, drop(0.158), 0.054], [-0.132, drop(0.104), 0.034]] as [number, number, number][], w: 0.020 },
    { th: -1.22, pts: [[-0.088, 0.230, 0.038], [-0.128, 0.190, 0.044], [-0.146, drop(0.144), 0.026], [-0.136, drop(0.094), 0.010]] as [number, number, number][], w: 0.018 },
  ].forEach((lk, i) => {
    addSheet(slot, mat, `Ref32_LeftLock_${i}`, {
      points: [crownApexPt(lk.th, 0.014, 0.005), ...lk.pts],
      wRoot: lk.w * 0.58, wBelly: lk.w, tRoot: 0.0024, tBelly: 0.0032,
      bellyPos: 0.44, outStart: [-0.88, 0.22, 0.42], edgePinch: 0.72, outerRidge: 0.24, innerFlatten: 0.74,
    }, v);
  });
}

// ============================================================================
// #33 — Spiky High Bun (Row 1 Right in screenshot: 16.8k views)
// ============================================================================
function buildRef33SpikyHighBun(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.215) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.198, sideY: 0.124, napeY: 0.072, name: 'Ref33_BaseCap' });
  addUpwardConvergingBunBase(slot, mat, v, 'Ref33', [0.0, 0.326, -0.022], true);
  addSculptedBun(slot, mat, v, 'Ref33_Bun', [0.0, 0.326, -0.022], 0.052, 0.050, 0.050, true);

  // Split parted front bangs & slender framing cheek strands rooted smoothly in upper hairline
  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    addSheet(slot, mat, `Ref33_BangMain_${label}`, {
      points: [
        crownApexPt(s * 0.16, 0.024, 0.001, 0.015),
        clearFront([s * 0.012, 0.232, 0.106], 0.007),
        clearFront([s * 0.038, 0.194, 0.124], 0.010),
        clearFront([s * 0.070, drop(0.146), 0.116], 0.009),
        clearFront([s * 0.088, drop(0.098), 0.086], 0.007),
      ],
      wRoot: 0.011, wBelly: 0.015, tRoot: 0.0020, tBelly: 0.0028,
      bellyPos: 0.44, outStart: [s * 0.45, 0.26, 0.84], edgePinch: 0.72, outerRidge: 0.26, innerFlatten: 0.76,
    }, v);
    addSheet(slot, mat, `Ref33_BangInner_${label}`, {
      points: [
        clearFront([s * 0.006, 0.234, 0.104], 0.006),
        clearFront([s * 0.018, 0.184, 0.122], 0.009),
        clearFront([s * 0.034, drop(0.138), 0.116], 0.008),
      ],
      wRoot: 0.007, wBelly: 0.0085, tRoot: 0.0016, tBelly: 0.0022,
      bellyPos: 0.36, outStart: [s * 0.22, 0.18, 0.96], edgePinch: 0.72, outerRidge: 0.24, innerFlatten: 0.76,
    }, v);
    addSheet(slot, mat, `Ref33_Tendril_${label}`, {
      points: [
        crownApexPt(s * 0.95, 0.022, 0.001, 0.0),
        skullPt(s * 0.78, 0.214, 0.006),
        skullPt(s * 0.88, 0.156, 0.011),
        [s * 0.108, drop(0.094), 0.056],
        [s * 0.088, drop(0.042), 0.050],
      ],
      wRoot: 0.009, wBelly: 0.0115, tRoot: 0.0020, tBelly: 0.0026,
      bellyPos: 0.42, outStart: [s * 0.86, 0.14, 0.48], edgePinch: 0.72, outerRidge: 0.24, innerFlatten: 0.74,
    }, v);
  });
}

// ============================================================================
// #34 — Long Layered Feather (Row 2 Left in screenshot: 15.2k views)
// FULL APEX-TO-TIP layered flat leaf umbrella — ZERO bare dome / ZERO button!
// ============================================================================
function buildRef34LongLayeredFeather(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.75, 1.35);
  const mat = mats.hair;
  const hDrop = (y: number) => 0.200 + (y - 0.200) * len;

  // Tight hidden anti-leak inner liner only (ZERO visible helmet!)
  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.062, clearEar: false, name: 'Ref34_BaseCap' });

  // Soft parted front bangs originating right along the top center-front parting line
  for (let i = 0; i < 8; i++) {
    const s = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    const x1 = s * (0.014 + rank * 0.026);
    const x2 = s * (0.026 + rank * 0.040);
    addSheet(slot, mat, `Ref34_Bang_${s > 0 ? 'R' : 'L'}_${rank}`, {
      points: [
        crownApexPt(s * (0.18 + rank * 0.16), 0.010, 0.004, -0.006),
        clearFront([s * (0.006 + rank * 0.014), 0.256, 0.088], 0.006),
        clearFront([x1, 0.204, 0.120], 0.010),
        clearFront([x2, hDrop(0.148 - rank * 0.006), 0.116 - rank * 0.010], 0.009),
      ],
      wRoot: 0.009, wBelly: 0.014 - rank * 0.001, tRoot: 0.0018, tBelly: 0.0024,
      bellyPos: 0.44, outStart: [s * 0.32, 0.28, 0.88], edgePinch: 0.72, outerRidge: 0.24, innerFlatten: 0.76,
    }, v);
  }

  // Face-framing curved cheek locks originating smoothly from the apex
  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    addSheet(slot, mat, `Ref34_FaceFrame_${label}`, {
      points: [
        crownApexPt(s * 0.65, 0.010, 0.004, -0.008),
        [s * 0.068, 0.252, 0.072],
        [s * 0.110, 0.194, 0.082],
        [s * 0.120, hDrop(0.110), 0.068],
        [s * 0.096, hDrop(0.018), 0.058],
      ],
      wRoot: 0.010, wBelly: 0.016, tRoot: 0.0020, tBelly: 0.0028,
      bellyPos: 0.44, outStart: [s * 0.78, 0.20, 0.58], edgePinch: 0.72, outerRidge: 0.24, innerFlatten: 0.76,
    }, v);

    // 4 signature outward-flaring feathered side wings — ALL rooted seamlessly at crown apex!
    const wingSpecs = [
      { th: 1.18, yTip: 0.106, xOut: 0.168, zMid: 0.016, zTip: -0.008, w: 0.019 },
      { th: 1.38, yTip: 0.014, xOut: 0.196, zMid: -0.012, zTip: -0.032, w: 0.022 },
      { th: 1.56, yTip: -0.088, xOut: 0.214, zMid: -0.042, zTip: -0.062, w: 0.023 },
      { th: 1.72, yTip: -0.182, xOut: 0.198, zMid: -0.072, zTip: -0.094, w: 0.022 },
    ];
    wingSpecs.forEach((ws, idx) => {
      addApexDrapeLeaf(slot, mat, `Ref34_Wing_${label}_${idx}`, v, s * ws.th, s * ws.th, hDrop(ws.yTip), {
        apexRadius: 0.012,
        apexY: 0.0038 - idx * 0.0005,
        radOffset: 0.0078 - idx * 0.0006,
        wRoot: 0.010,
        wBelly: ws.w,
        wTip: 0.0005,
        tRoot: 0.0022,
        tBelly: 0.0028,
        bellyPos: 0.42,
        tipExp: 1.26,
        lengthSegments: 28,
        extraTailPts: [
          [s * (0.132 + idx * 0.008), hDrop((0.18 + ws.yTip) * 0.56), ws.zMid],
          [s * (ws.xOut * 0.90), hDrop(ws.yTip + 0.040), ws.zTip + 0.008],
          [s * ws.xOut, hDrop(ws.yTip), ws.zTip],
        ],
      });
    });
  });

  // Inner 360° upper crown seal eliminating any front scalp wedge behind bangs
  for (let i = 0; i < 16; i++) {
    const th = wrapAngle((i / 16) * Math.PI * 2);
    addApexDrapeLeaf(slot, mat, `Ref34_UpperSeal_${i}`, v, th, th, 0.192, {
      apexRadius: 0.005, apexY: 0.0002, radOffset: 0.0028, wRoot: 0.015, wBelly: 0.0265, tBelly: 0.0025, bellyPos: 0.45, midLift: 0.0022, tipFlare: 0.0, lengthSegments: 18,
    });
  }

  // 3 FULL-COVERAGE APEX-TO-TIP LONG CASCADING FLAT LEAF TIERS (wraps seamlessly over top crown!)
  // Tier 1: Inner Full-Length Canopy (20 wide overlapping flat leaves from crown apex to -0.275)
  const innerCount = 20;
  for (let i = 0; i < innerCount; i++) {
    const u = i / (innerCount - 1);
    const th = wrapAngle(0.84 + u * (Math.PI * 2 - 1.68));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const sideBias = Math.abs(sinT);
    const tipY = hDrop(-0.275 + sideBias * 0.068 + (i % 2 === 0 ? -0.012 : 0.012));
    addApexDrapeLeaf(slot, mat, `Ref34_LongT1_${i}`, v, th, th, tipY, {
      apexRadius: 0.007,
      apexY: 0.0005,
      radOffset: 0.0040,
      wRoot: 0.010,
      wBelly: 0.0265, // generous width overlaps cleanly from crown down to tips!
      wTip: 0.0006,
      tRoot: 0.0022,
      tBelly: 0.0026,
      bellyPos: 0.48,
      tipExp: 1.32,
      lengthSegments: 30,
      extraTailPts: [
        skullPt(th, 0.120, 0.010),
        [sinT * 0.136 * (1 + sideBias * 0.14), hDrop(-0.025), THREE.MathUtils.lerp(-0.018, -0.136, Math.max(0.25, -cosT)) - 0.008],
        [sinT * 0.128 * 1.40, tipY, THREE.MathUtils.lerp(-0.045, -0.158, Math.max(0.32, -cosT))],
      ],
    });
  }

  // Tier 2: Mid-Length Shingled Feathered Leaves (16 staggered leaves from crown apex to -0.145)
  const midCount = 16;
  for (let i = 0; i < midCount; i++) {
    const u = (i + 0.5) / midCount;
    const th = wrapAngle(0.92 + u * (Math.PI * 2 - 1.84));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const sideBias = Math.abs(sinT);
    const tipY = hDrop(-0.145 + sideBias * 0.072 + (i % 2 === 0 ? -0.014 : 0.014));
    addApexDrapeLeaf(slot, mat, `Ref34_LongT2_${i}`, v, th, th, tipY, {
      apexRadius: 0.011,
      apexY: 0.0028,
      radOffset: 0.0072,
      wRoot: 0.010,
      wBelly: 0.0235,
      wTip: 0.0005,
      tRoot: 0.0021,
      tBelly: 0.0025,
      bellyPos: 0.44,
      tipExp: 1.28,
      lengthSegments: 28,
      extraTailPts: [
        skullPt(th, 0.128, 0.013),
        [sinT * 0.144 * (1 + sideBias * 0.16), hDrop(0.015), THREE.MathUtils.lerp(-0.018, -0.150, Math.max(0.25, -cosT)) - 0.008],
        [sinT * 0.148 * 1.25, tipY, THREE.MathUtils.lerp(-0.040, -0.168, Math.max(0.32, -cosT))],
      ],
    });
  }

  // Tier 3: Upper Crown Short Layered Feathers (14 locks with softly flared tips)
  const upperCount = 14;
  for (let i = 0; i < upperCount; i++) {
    const u = (i + 0.5) / upperCount;
    const rA = hash01(1213 + i * 19);
    const th = wrapAngle(0.94 + u * (Math.PI * 2 - 1.88));
    const yTip = hDrop(0.112 + Math.sin(u * Math.PI) * 0.016 + (rA - 0.5) * 0.022);
    addApexDrapeLeaf(slot, mat, `Ref34_CrownT3_${i}`, v, th, th, yTip, {
      apexRadius: 0.014,
      apexY: 0.0050,
      radOffset: 0.0102,
      wRoot: 0.009,
      wBelly: 0.016,
      tRoot: 0.0020,
      tBelly: 0.0024,
      bellyPos: 0.38,
      midLift: 0.0052,
      tipFlare: 0.0105 + rA * 0.0055,
      twist: (i % 2 === 0 ? 1 : -1) * 0.12,
    });
  }

  // Crown apex whorl seal (10 staggered airy top strands lifting slightly at tips)
  for (let i = 0; i < 10; i++) {
    const rA = hash01(1319 + i * 29);
    const a = (i / 10) * Math.PI * 2;
    addApexDrapeLeaf(slot, mat, `Ref34_Whorl_${i}`, v, a, a, 0.224 + (rA - 0.5) * 0.016, {
      apexRadius: 0.003, apexY: 0.0062, radOffset: 0.0106, wRoot: 0.0085, wBelly: 0.0135, tBelly: 0.0022, midLift: 0.0044, tipFlare: 0.0085 + rA * 0.0045, twist: (i % 2 === 0 ? -1 : 1) * 0.10, lengthSegments: 16,
    });
  }
}

// ============================================================================
// #35 — Soft Side-Parted Boy (Row 2 Right in screenshot: 11.5k views)
// ============================================================================
function buildRef35SoftSidePart(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.122, napeY: 0.068, name: 'Ref35_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref35', { clearEars: true, sweepSign: -1, frontGapHalf: 0.68 });

  // Inner forehead layered flat leaves sweeping left→right from crown apex
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const thRoot = THREE.MathUtils.lerp(-0.56, 0.44, u);
    const thTip = thRoot + THREE.MathUtils.lerp(0.24, 0.12, u);
    addApexDrapeLeaf(slot, mat, `Ref35_Inner_${i}`, v, thRoot, thTip, drop(0.154 + Math.sin(u * Math.PI) * 0.012), {
      apexRadius: 0.012, apexY: 0.001, radOffset: 0.0046, wRoot: 0.010, wBelly: 0.016, tBelly: 0.0022, midLift: 0.003,
    });
  }

  // Soft wide layered bangs parted high on viewer's left (-X) sweeping smoothly down right (+X)
  const bangLayers = [
    { th: -0.55, pts: [clearFront([-0.066, 0.256, 0.072], 0.007), clearFront([-0.022, 0.228, 0.116], 0.010), clearFront([0.036, drop(0.184), 0.122], 0.011), clearFront([0.088, drop(0.132), 0.100], 0.009)], w: 0.024, t: 0.0038 },
    { th: -0.80, pts: [clearFront([-0.078, 0.246, 0.062], 0.006), clearFront([-0.036, 0.214, 0.114], 0.010), clearFront([0.018, drop(0.172), 0.124], 0.010), clearFront([0.062, drop(0.122), 0.108], 0.008)], w: 0.022, t: 0.0034 },
    { th: -0.22, pts: [clearFront([-0.044, 0.264, 0.082], 0.007), clearFront([0.014, 0.236, 0.114], 0.010), clearFront([0.074, drop(0.190), 0.104], 0.010), clearFront([0.118, drop(0.130), 0.070], 0.008)], w: 0.022, t: 0.0036 },
    { th: -0.72, pts: [clearFront([-0.068, 0.250, 0.076], 0.006), clearFront([-0.052, 0.214, 0.108], 0.009), clearFront([-0.026, drop(0.172), 0.118], 0.009), clearFront([0.002, drop(0.136), 0.116], 0.007)], w: 0.018, t: 0.0032 },
    { th: -1.10, pts: [clearFront([-0.070, 0.246, 0.072], 0.006), clearFront([-0.106, 0.206, 0.076], 0.008), clearFront([-0.124, drop(0.160), 0.062], 0.008), clearFront([-0.122, drop(0.112), 0.042], 0.006)], w: 0.018, t: 0.0030 },
    { th: 1.05, pts: [[0.066, 0.246, 0.068], [0.116, 0.204, 0.076], [0.140, drop(0.156), 0.054], [0.134, drop(0.104), 0.032]] as [number, number, number][], w: 0.019, t: 0.0034 },
  ];
  bangLayers.forEach((b, i) => {
    addSheet(slot, mat, `Ref35_SweepBang_${i}`, {
      points: [crownApexPt(b.th, 0.016, 0.005), ...b.pts],
      wRoot: b.w * 0.56, wBelly: b.w, tRoot: b.t * 0.68, tBelly: b.t,
      bellyPos: 0.44, outStart: [0.18, 0.34, 0.92], edgePinch: 0.70, outerRidge: 0.22, innerFlatten: 0.76,
    }, v);
  });
}

// ============================================================================
// #36 — Curtain Middle Part (Row 3 Left in screenshot: 11k views)
// ============================================================================
function buildRef36CurtainMiddlePart(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.220) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.206, sideY: 0.122, napeY: 0.068, name: 'Ref36_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref36', { clearEars: true, sweepSign: 0, frontGapHalf: 0.58 });

  // Symmetrical puffed arching curtain wings springing cleanly from the exact center parting line
  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    const wings = [
      { z0: 0.006, pts: [clearFront([s * 0.008, 0.264, 0.090], 0.007), clearFront([s * 0.056, 0.254, 0.116], 0.014), clearFront([s * 0.106, drop(0.194), 0.108], 0.016), clearFront([s * 0.126, drop(0.130), 0.072], 0.012)], w: 0.025, t: 0.0040 },
      { z0: -0.012, pts: [clearFront([s * 0.010, 0.268, 0.068], 0.007), clearFront([s * 0.068, 0.256, 0.090], 0.012), clearFront([s * 0.126, drop(0.194), 0.072], 0.015), clearFront([s * 0.142, drop(0.128), 0.036], 0.011)], w: 0.024, t: 0.0038 },
      { z0: 0.010, pts: [clearFront([s * 0.012, 0.256, 0.096], 0.007), clearFront([s * 0.044, 0.232, 0.122], 0.011), clearFront([s * 0.084, drop(0.172), 0.118], 0.011), clearFront([s * 0.102, drop(0.118), 0.092], 0.009)], w: 0.018, t: 0.0032 },
    ];
    wings.forEach((wg, i) => {
      addSheet(slot, mat, `Ref36_Curtain_${label}_${i}`, {
        points: [[s * 0.004, 0.281, wg.z0], ...wg.pts],
        wRoot: wg.w * 0.54, wBelly: wg.w, tRoot: wg.t * 0.68, tBelly: wg.t,
        bellyPos: 0.44, tipExp: 1.32, outStart: [s * 0.42, 0.46, 0.78], outEnd: [s * 0.88, 0.16, 0.44],
        edgePinch: 0.72, outerRidge: 0.22, innerFlatten: 0.76,
      }, v);
    });
  });
}

// ============================================================================
// #37 — Spiky Crown Updo (Row 3 Right in screenshot: 11.7k views)
// ============================================================================
function buildRef37SpikyCrownUpdo(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const stretch = (p: [number, number, number], originY = 0.205): [number, number, number] => [
    p[0],
    originY + (p[1] - originY) * len,
    p[2],
  ];

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.198, sideY: 0.124, napeY: 0.070, name: 'Ref37_BaseCap' });
  addApexShortCanopy(slot, mat, v, 'Ref37', { clearEars: true, sweepSign: 1, frontGapHalf: 0.96, includeTopLayer: true });

  // Scalloped upward-sweeping hairline spikes above exposed forehead
  const frontRoots = 9;
  for (let i = 0; i < frontRoots; i++) {
    const u = i / (frontRoots - 1);
    const th = THREE.MathUtils.lerp(-1.12, 1.12, u);
    const peak = Math.exp(-Math.pow(th / 0.52, 2)) * 0.022 + (i % 2 === 0 ? 0.008 : 0);
    const p0 = skullPt(th, 0.192 - Math.abs(th) * 0.018, 0.002);
    const p1 = skullPt(th * 0.96, 0.228 + peak * 0.5, 0.012);
    const p2 = stretch(skullPt(th * 0.90, 0.284 + peak, 0.028 + Math.abs(Math.cos(th)) * 0.016));
    addSheet(slot, mat, `Ref37_FrontSpike_${i}`, {
      points: [p0, p1, p2],
      wRoot: 0.016, wBelly: 0.0185, wTip: 0.0004,
      tRoot: 0.0032, tBelly: 0.0044, tTip: 0.0003,
      bellyPos: 0.34, tipExp: 1.18,
      outStart: [Math.sin(th) * 0.9, 0.35, Math.cos(th) * 0.9],
      outEnd: [Math.sin(th) * 0.72, 0.68, Math.cos(th) * 0.72],
      edgePinch: 0.76, outerRidge: 0.32, innerFlatten: 0.74, lengthSegments: 16, radialSegments: 12,
    }, v);
  }

  // Dramatic starburst radial spike crown erupting from apex center
  const crownSpikes = 12;
  for (let i = 0; i < crownSpikes; i++) {
    const a = (i / crownSpikes) * Math.PI * 2 + 0.12;
    const h = i % 2 === 0 ? 0.338 : 0.314;
    const rMid = 0.088;
    const rTip = i % 2 === 0 ? 0.124 : 0.104;
    addSheet(slot, mat, `Ref37_CrownSpike_${i}`, {
      points: [
        crownApexPt(a, 0.012, 0.003),
        [Math.sin(a) * rMid, 0.284, -0.016 + Math.cos(a) * rMid],
        stretch([Math.sin(a) * rTip, h, -0.022 + Math.cos(a) * rTip], 0.235),
      ],
      wRoot: 0.014, wBelly: 0.020, wTip: 0.0004,
      tRoot: 0.0028, tBelly: 0.0042, tTip: 0.0003,
      bellyPos: 0.38, tipExp: 1.18,
      outStart: [Math.sin(a), 0.62, Math.cos(a)],
      outEnd: [Math.sin(a), 0.72, Math.cos(a)],
      edgePinch: 0.76, outerRidge: 0.32, innerFlatten: 0.74, lengthSegments: 16, radialSegments: 12,
    }, v);
  }

  addSheet(slot, mat, 'Ref37_ApexSpike', {
    points: [
      crownApexPt(0, 0.004, 0.004),
      [0.0, 0.304, 0.012],
      stretch([0.0, 0.354, 0.002], 0.24),
    ],
    wRoot: 0.016, wBelly: 0.019, wTip: 0.0004,
    tRoot: 0.0030, tBelly: 0.0044, tTip: 0.0003,
    bellyPos: 0.36, tipExp: 1.18,
    outStart: [0, 0.35, 0.94], outEnd: [0, 0.55, 0.84],
    edgePinch: 0.76, outerRidge: 0.34, innerFlatten: 0.74,
  }, v);
}

// ============================================================================
// #38 — Elegant Top Bun (Row 4 Left in screenshot: 11.7k views)
// ============================================================================
function buildRef38ElegantTopBun(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.210) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.198, sideY: 0.124, napeY: 0.072, name: 'Ref38_BaseCap' });
  addUpwardConvergingBunBase(slot, mat, v, 'Ref38', [0.0, 0.322, -0.020], false);
  addSculptedBun(slot, mat, v, 'Ref38_Bun', [0.0, 0.322, -0.020], 0.056, 0.052, 0.054, false);

  ([-1, 1] as const).forEach((s) => {
    const label = s > 0 ? 'R' : 'L';
    addSheet(slot, mat, `Ref38_TendrilMain_${label}`, {
      points: [
        crownApexPt(s * 0.55, 0.022, 0.002, 0.006),
        skullPt(s * 0.48, 0.222, 0.006),
        skullPt(s * 0.88, 0.172, 0.012),
        [s * 0.122, drop(0.110), 0.052],
        [s * 0.092, drop(0.036), 0.058],
      ],
      wRoot: 0.011, wBelly: 0.016, wTip: 0.0005,
      tRoot: 0.0020, tBelly: 0.0030, tTip: 0.0003,
      bellyPos: 0.44, outStart: [s * 0.72, 0.22, 0.66], outEnd: [s * 0.76, 0.08, 0.64],
      edgePinch: 0.70, outerRidge: 0.22, innerFlatten: 0.76, lengthSegments: 24, radialSegments: 14,
    }, v);
    addSheet(slot, mat, `Ref38_TendrilInner_${label}`, {
      points: [
        crownApexPt(s * 0.70, 0.022, 0.001, 0.002),
        skullPt(s * 0.58, 0.214, 0.005),
        skullPt(s * 0.96, 0.160, 0.009),
        [s * 0.112, drop(0.096), 0.044],
        [s * 0.086, drop(0.048), 0.046],
      ],
      wRoot: 0.009, wBelly: 0.012, wTip: 0.0005,
      tRoot: 0.0019, tBelly: 0.0025, tTip: 0.0003,
      bellyPos: 0.42, outStart: [s * 0.82, 0.16, 0.54],
      edgePinch: 0.70, outerRidge: 0.20, innerFlatten: 0.76, lengthSegments: 20, radialSegments: 12,
    }, v);
  });
}

// ============================================================================
// #39 — Heavy Curtain Bob (Row 4 Right in screenshot: 6.6k views)
// FULL APEX-TO-CHIN straight heavy leaf curtain — ZERO bare dome / ZERO button!
// ============================================================================
function buildRef39HeavyCurtainBob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.8, 1.25);
  const mat = mats.hair;
  const drop = (y: number, ref = 0.210) => ref + (y - ref) * len;

  buildCroppedUndercutBaseCap(slot, mat, v, { frontY: 0.194, sideY: 0.118, napeY: 0.064, clearEar: false, name: 'Ref39_BaseCap' });

  // Heavy straight vertical front/eye-covering curtain originating RIGHT AT crown apex
  const frontColumns = [
    { th: -0.78, yTip: 0.032, w: 0.023 },
    { th: -0.56, yTip: 0.026, w: 0.023 },
    { th: -0.34, yTip: 0.024, w: 0.023 },
    { th: -0.14, yTip: 0.036, w: 0.019 },
    // Narrow peeking gap around th = +0.06..+0.20
    { th: 0.34, yTip: 0.034, w: 0.021 },
    { th: 0.56, yTip: 0.026, w: 0.023 },
    { th: 0.78, yTip: 0.032, w: 0.023 },
  ];
  frontColumns.forEach((fc, i) => {
    const midX = Math.sin(fc.th) * 0.128;
    const midZ = -0.010 + Math.cos(fc.th) * 0.138;
    const tipX = Math.sin(fc.th) * 0.114;
    const tipZ = -0.008 + Math.cos(fc.th) * 0.124;
    addApexDrapeLeaf(slot, mat, `Ref39_FrontCurtain_${i}`, v, fc.th, fc.th, drop(fc.yTip), {
      apexRadius: 0.008, apexY: 0.001, radOffset: 0.005, wRoot: 0.011, wBelly: fc.w, wTip: 0.0040, tBelly: 0.0032, bellyPos: 0.50, tipExp: 1.48, lengthSegments: 26,
      extraTailPts: [
        skullPt(fc.th, 0.168, 0.011),
        [midX, drop(0.106), midZ],
        [tipX, drop(fc.yTip), tipZ],
      ],
    });
  });

  // Thin vertical center peeking wisp dangling right along the gap
  addApexDrapeLeaf(slot, mat, 'Ref39_CenterWisp', v, 0.08, 0.08, drop(0.072), {
    apexRadius: 0.008, apexY: 0.002, radOffset: 0.006, wRoot: 0.005, wBelly: 0.008, wTip: 0.0005, tBelly: 0.0022,
    extraTailPts: [
      skullPt(0.08, 0.168, 0.010),
      [0.012, drop(0.124), 0.124],
      [0.018, drop(0.072), 0.114],
    ],
  });

  // Full rounded straight bob draping cleanly ALL THE WAY FROM CROWN APEX down to chin/jawline
  // Tier 1: Inner Full-Length Bob Canopy (20 wide overlapping flat leaves)
  const bobCount = 20;
  for (let i = 0; i < bobCount; i++) {
    const u = i / (bobCount - 1);
    const th = wrapAngle(0.88 + u * (Math.PI * 2 - 1.76));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const yTip = drop(0.028 + (i % 2 === 0 ? -0.004 : 0.004));
    addApexDrapeLeaf(slot, mat, `Ref39_BobT1_${i}`, v, th, th, yTip, {
      apexRadius: 0.007, apexY: 0.0005, radOffset: 0.0042, wRoot: 0.010, wBelly: 0.0265, wTip: 0.0044, tBelly: 0.0028, bellyPos: 0.50, tipExp: 1.50, lengthSegments: 28,
      extraTailPts: [
        skullPt(th, 0.156, 0.012),
        [sinT * 0.136, drop(0.102), -0.018 + cosT * 0.144],
        [sinT * 0.116, yTip, -0.016 + cosT * 0.126],
      ],
    });
  }

  // Tier 2: Upper Layered Crown Locks (16 staggered locks with softly opened tips)
  const upperBob = 16;
  for (let i = 0; i < upperBob; i++) {
    const u = (i + 0.5) / upperBob;
    const rA = hash01(1427 + i * 23);
    const th = wrapAngle(0.90 + u * (Math.PI * 2 - 1.80));
    const yTip = drop(0.104 + Math.sin(u * Math.PI) * 0.014 + (rA - 0.5) * 0.022);
    addApexDrapeLeaf(slot, mat, `Ref39_BobT2_${i}`, v, th, th, yTip, {
      apexRadius: 0.011, apexY: 0.0032, radOffset: 0.0076, wRoot: 0.009, wBelly: 0.0175, wTip: 0.0014, tBelly: 0.0024, bellyPos: 0.40, midLift: 0.0046, tipFlare: 0.0095 + rA * 0.0055, twist: (i % 2 === 0 ? 1 : -1) * 0.11,
    });
  }

  // Crown apex whorl seal (10 staggered airy top strands)
  for (let i = 0; i < 10; i++) {
    const rA = hash01(1511 + i * 31);
    const a = (i / 10) * Math.PI * 2;
    addApexDrapeLeaf(slot, mat, `Ref39_Whorl_${i}`, v, a, a, 0.224 + (rA - 0.5) * 0.016, {
      apexRadius: 0.003, apexY: 0.0060, radOffset: 0.0102, wRoot: 0.0085, wBelly: 0.0135, tBelly: 0.0022, midLift: 0.0044, tipFlare: 0.0085 + rA * 0.0045, twist: (i % 2 === 0 ? -1 : 1) * 0.10, lengthSegments: 16,
    });
  }
}

export function buildRef32To39FrontHair(
  slot: THREE.Group,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): boolean {
  switch (hair.frontStyle) {
    case 'ref_32_layered_swept_short':
      buildRef32LayeredSweptShort(slot, hair, mats);
      return true;
    case 'ref_33_spiky_high_bun':
      buildRef33SpikyHighBun(slot, hair, mats);
      return true;
    case 'ref_34_long_layered_feather':
      buildRef34LongLayeredFeather(slot, hair, mats);
      return true;
    case 'ref_35_soft_side_part':
      buildRef35SoftSidePart(slot, hair, mats);
      return true;
    case 'ref_36_curtain_middle_part':
      buildRef36CurtainMiddlePart(slot, hair, mats);
      return true;
    case 'ref_37_spiky_crown_updo':
      buildRef37SpikyCrownUpdo(slot, hair, mats);
      return true;
    case 'ref_38_elegant_top_bun':
      buildRef38ElegantTopBun(slot, hair, mats);
      return true;
    case 'ref_39_heavy_curtain_bob':
      buildRef39HeavyCurtainBob(slot, hair, mats);
      return true;
    default:
      return false;
  }
}

export function isSelfContainedRefSheetHair(style: HairFrontStyleId): boolean {
  return (
    style === 'ref_31_asym_swept_spikes' ||
    style === 'ref_32_layered_swept_short' ||
    style === 'ref_33_spiky_high_bun' ||
    style === 'ref_34_long_layered_feather' ||
    style === 'ref_35_soft_side_part' ||
    style === 'ref_36_curtain_middle_part' ||
    style === 'ref_37_spiky_crown_updo' ||
    style === 'ref_38_elegant_top_bun' ||
    style === 'ref_39_heavy_curtain_bob' ||
    style === 'ref_40_shaggy_ahoge_crop' ||
    style === 'ref_41_dramatic_twintails' ||
    style === 'ref_42_cyan_boy_crop' ||
    style === 'ref_43_side_ponytail_bob' ||
    style === 'ref_44_blonde_shaggy_long' ||
    style === 'ref_45_straight_hime_long' ||
    style === 'ref_46_silky_straight_long' ||
    style === 'ref_47_swept_side_pomp' ||
    style === 'ref_48_blue_leaf_crop' ||
    style === 'ref_49_braided_crown_bun' ||
    style === 'ref_50_airy_low_twintails' ||
    style === 'ref_51_windswept_blonde' ||
    style === 'ref_52_petal_layered_bob'
  );
}
