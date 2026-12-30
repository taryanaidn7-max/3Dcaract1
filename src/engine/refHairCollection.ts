import * as THREE from 'three';
import { HairConfig, HairFrontStyleId } from '../types/character';
import { CharacterMaterialSet } from './materials';
import { createSculptedHairLock, HairLockOptions } from './geometryUtils';
import { addCurlyStrandCluster, addFeatheredStrandCluster } from './strandClusters';
import { buildRef31AsymSweptSpikes } from './ref31HairSheetBuilder';
import { buildRef32To39FrontHair } from './ref32To39HairSheetBuilders';
import { buildRef40To52FrontHair } from './ref40To52HairSheetBuilders';
import { buildRef53To73FrontHair } from './ref53To73HairBundleBuilder';
import { buildRef74To94FrontHair } from './ref74To94MaleHairBundleBuilder';
import { buildRef95To115FrontHair } from './ref95To115Preview3HairBuilder';

const SKULL_REF = [
  { y: 0.040, rx: 0.086, rz: 0.095, oz: -0.002 },
  { y: 0.064, rx: 0.104, rz: 0.113, oz: -0.008 },
  { y: 0.103, rx: 0.113, rz: 0.122, oz: -0.019 },
  { y: 0.128, rx: 0.115, rz: 0.126, oz: -0.019 },
  { y: 0.156, rx: 0.116, rz: 0.129, oz: -0.019 },
  { y: 0.196, rx: 0.112, rz: 0.126, oz: -0.020 },
  { y: 0.236, rx: 0.095, rz: 0.107, oz: -0.018 },
  { y: 0.264, rx: 0.065, rz: 0.073, oz: -0.015 },
  { y: 0.280, rx: 0.025, rz: 0.028, oz: -0.012 },
];

function sampleSkullY(wy: number) {
  if (wy <= SKULL_REF[0].y) return SKULL_REF[0];
  const last = SKULL_REF[SKULL_REF.length - 1];
  if (wy >= last.y) return last;
  for (let k = 0; k < SKULL_REF.length - 1; k++) {
    const a = SKULL_REF[k];
    const b = SKULL_REF[k + 1];
    if (wy >= a.y && wy <= b.y) {
      const t = (wy - a.y) / Math.max(1e-5, b.y - a.y);
      return {
        y: wy,
        rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
        rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
        oz: THREE.MathUtils.lerp(a.oz, b.oz, t),
      };
    }
  }
  return last;
}

function addLock(
  parent: THREE.Group,
  opts: HairLockOptions,
  mat: THREE.Material,
  name: string,
): THREE.Mesh {
  const geom = createSculptedHairLock(opts);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeSurfaceSampler(v: number, isBuzzCap = false) {
  const vEff = isBuzzCap ? Math.max(0.995, 0.99 + (v - 1) * 0.25) : Math.max(0.995, v);
  const baseRadius = isBuzzCap ? 0.122 : 0.1285;
  const capRx = baseRadius * (isBuzzCap ? 0.99 : 1.005) * vEff;
  const capRy = baseRadius * (isBuzzCap ? 1.035 : 1.052) * (1 + (vEff - 1) * 0.45);
  const capRz = baseRadius * (isBuzzCap ? 1.065 : 1.098) * vEff;
  const capCenterY = 0.163;
  const capCenterZ = -0.017;

  return (theta: number, y: number, rAdd = 0): [number, number, number] => {
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const sk = sampleSkullY(y);
    const dyCap = THREE.MathUtils.clamp((y - capCenterY) / capRy, -0.96, 0.96);
    const cosLat = Math.sqrt(Math.max(0.04, 1 - dyCap * dyCap));
    const frontSlim = THREE.MathUtils.smoothstep(cosT * capRz * cosLat, 0.0, 0.09) * 0.024;
    const domeRx = capRx * cosLat;
    const domeRz = capRz * cosLat * (1 - frontSlim);

    const lowerT = THREE.MathUtils.smoothstep(0.23 - y, 0.0, 0.11);
    const minRx = sk.rx + (isBuzzCap ? 0.0045 : 0.0085);
    const minRz = sk.rz + (isBuzzCap ? 0.0050 : 0.0095);
    const rx = Math.max(minRx, THREE.MathUtils.lerp(domeRx, sk.rx + (isBuzzCap ? 0.006 : 0.0108), lowerT * 0.65));
    const rz = Math.max(minRz, THREE.MathUtils.lerp(domeRz, sk.rz + (isBuzzCap ? 0.0065 : 0.0118), lowerT * 0.65));
    const oz = THREE.MathUtils.lerp(capCenterZ, sk.oz, lowerT * 0.6);

    return [sinT * (rx + rAdd), y, oz + cosT * (rz + rAdd)];
  };
}

/**
 * Reusable 3-tier thin stacked hair-ribbon curtain + feathered wispy strand tips ("tumpukan tipis & helai-helai").
 * Guarantees sleek/even bangs flow smoothly from the crown dome and NEVER look like a solid plastic helmet.
 */
function addThinStackedCurtain(
  slot: THREE.Group,
  mat: THREE.Material,
  v: number,
  surfPt: (theta: number, y: number, rAdd?: number) => [number, number, number],
  cfg: {
    prefix: string;
    thetaMin: number;
    thetaMax: number;
    edgeY: (theta: number) => number;
    sweepAt?: (theta: number) => number; // rootTheta = tipTheta - sweepAt(tipTheta)
    baseCount: number;
    midCount: number;
    wispCount: number;
    wispDropMin?: number;
    wispDropMax?: number;
    rBoost?: number;
    rootYTop?: number;
    widthScale?: number;
  },
) {
  const {
    prefix,
    thetaMin,
    thetaMax,
    edgeY,
    sweepAt = () => 0,
    baseCount,
    midCount,
    wispCount,
    wispDropMin = 0.003,
    wispDropMax = 0.0075,
    rBoost = 0,
    rootYTop = 0.279,
    widthScale = 1.0,
  } = cfg;

  const span = thetaMax - thetaMin;

  const emitRibbon = (
    tipTheta: number,
    yDelta: number,
    rLayer: number,
    wS: number,
    wM: number,
    wE: number,
    thS: number,
    thM: number,
    thE: number,
    strands: number,
    depth: number,
    ridge: number,
    name: string,
  ) => {
    const yTip = edgeY(tipTheta) + yDelta;
    const sweep = sweepAt(tipTheta);
    const rootTheta = tipTheta - sweep;
    const yRoot = Math.min(rootYTop + 0.003, Math.max(yTip + 0.068, rootYTop - Math.abs(rootTheta) * 0.010));
    const th1 = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.30);
    const th2 = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.64);
    const th3 = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.87);
    const y1 = THREE.MathUtils.lerp(yRoot, yTip, 0.30) + 0.003;
    const y2 = THREE.MathUtils.lerp(yRoot, yTip, 0.64) + 0.002;
    const y3 = THREE.MathUtils.lerp(yRoot, yTip, 0.87) + 0.001;
    const midTheta = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.56);

    addLock(
      slot,
      {
        points: [
          surfPt(rootTheta, yRoot, -0.0036),
          surfPt(th1, y1, rLayer * 0.32 - 0.0016 + rBoost * 0.45),
          surfPt(th2, y2, rLayer - 0.0005 + rBoost),
          surfPt(th3, y3, rLayer - 0.0004 + rBoost * 0.85),
          surfPt(tipTheta, yTip, rLayer - 0.0016 + rBoost * 0.55),
        ],
        widthStart: wS * v * widthScale,
        widthMid: wM * v * widthScale,
        widthEnd: wE,
        thickStart: thS * v,
        thickMid: thM * v,
        thickEnd: thE,
        lengthSegments: 22,
        radialSegments: 14,
        strandCount: strands,
        strandDepth: depth,
        faceOutDir: new THREE.Vector3(Math.sin(midTheta), 0.12, Math.cos(midTheta)).normalize(),
        ridgeSharpness: ridge,
        rootBlend: true,
      },
      mat,
      name,
    );
  };

  // Layer 1: Inner thin foundation ribbons
  for (let i = 0; i < baseCount; i++) {
    const u = baseCount === 1 ? 0.5 : i / (baseCount - 1);
    const th = thetaMin + u * span;
    const yVar = i % 2 === 0 ? 0.0010 : -0.0012;
    emitRibbon(
      th,
      yVar,
      0.0002,
      0.0175,
      0.0195,
      0.0038 * v,
      0.0030,
      0.0033,
      0.0010,
      5,
      0.16,
      0.20,
      `${prefix}_Base_${i}`,
    );
  }

  // Layer 2: Mid staggered thin ribbons
  for (let i = 0; i < midCount; i++) {
    const u = (i + 0.5) / midCount;
    const th = thetaMin + u * span;
    const yVar = ((i % 3) - 1) * 0.0018 - 0.0010;
    emitRibbon(
      th,
      yVar,
      0.0017,
      0.0118,
      0.0132,
      0.0018,
      0.0024,
      0.0026,
      0.0008,
      5,
      0.18,
      0.24,
      `${prefix}_Mid_${i}`,
    );
  }

  // Layer 3: Outer delicate feathered wispy strand tips ("helai-helai")
  for (let i = 0; i < wispCount; i++) {
    const u = (i + 0.45) / wispCount;
    const th = thetaMin + u * span;
    const drop = i % 2 === 0 ? wispDropMin : wispDropMax;
    emitRibbon(
      th,
      -drop,
      0.0029,
      0.0050,
      0.0046,
      0.0007,
      0.0017,
      0.0018,
      0.0006,
      3,
      0.16,
      0.28,
      `${prefix}_Wisp_${i}`,
    );
  }
}

/**
 * Builds sleek contoured shaved-undercut fade panels hugging both temples (matches icons #05 & #18).
 */
function addUndercutTemplePanels(
  slot: THREE.Group,
  mat: THREE.Material,
  topYFn: (absTheta: number) => number,
) {
  ([-1, 1] as const).forEach((s) => {
    const colsSegs = 14;
    const rowsSegs = 10;
    const cols = colsSegs + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r <= rowsSegs; r++) {
      const rv = r / rowsSegs;
      for (let c = 0; c <= colsSegs; c++) {
        const cu = c / colsSegs;
        // Wrap cleanly from temple front (absTheta = 0.88) to just behind ear (absTheta = 1.98)
        const absT = THREE.MathUtils.lerp(0.88, 1.98, cu);
        const theta = s * absT;
        const yTop = topYFn(absT);
        // Clean curved sideburn point in front of ear -> arch cleanly over ear -> taper behind ear
        const earArch = Math.exp(-Math.pow((absT - 1.62) / 0.24, 2)) * 0.022;
        const yBot = THREE.MathUtils.lerp(0.112, 0.095, cu) + earArch;
        const y = THREE.MathUtils.lerp(yTop, yBot, rv);
        const sk = sampleSkullY(y);
        const edgeFade =
          THREE.MathUtils.smoothstep(cu, 0, 0.14) *
          THREE.MathUtils.smoothstep(1 - cu, 0, 0.14) *
          THREE.MathUtils.smoothstep(1 - rv, 0, 0.16);
        const clear = 0.0008 + edgeFade * 0.0022;
        positions.push(Math.sin(theta) * (sk.rx + clear), y, sk.oz + Math.cos(theta) * (sk.rz + clear));
        uvs.push(cu, 1 - rv);
      }
    }

    for (let r = 0; r < rowsSegs; r++) {
      for (let c = 0; c < colsSegs; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        if (s > 0) {
          indices.push(a, d, b, b, d, e);
        } else {
          indices.push(a, b, d, b, e, d);
        }
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = `RefUndercut_${s > 0 ? 'R' : 'L'}`;
    mesh.receiveShadow = true;
    slot.add(mesh);
  });
}

/**
 * Helper to compute outward skull normal at a given theta & y for curly strand clusters.
 */
function sampleOutNormal(theta: number, y: number): [number, number, number] {
  const yNorm = THREE.MathUtils.clamp((y - 0.165) / 0.13, -0.35, 0.98);
  const hScale = Math.sqrt(Math.max(0.05, 1 - yNorm * yNorm));
  return [Math.sin(theta) * hScale, yNorm, Math.cos(theta) * hScale];
}

/**
 * Returns optional hairline override adjustments for HairTopCap so special reference silhouettes
 * (like #21 Widow Peak M-hairline, #05/#18 undercut temples) have a 100% clean base dome!
 */
export function getRefTopCapHairlineAdjustment(frontStyle: HairFrontStyleId, absTheta: number): number {
  if (frontStyle === 'ref_21_widow_receding') {
    // Clean rounded M-shaped widow's peak hairline (Row 5 Col 1): dips gently at center, curves cleanly higher at corners
    if (absTheta < 1.25) {
      const centerDip = Math.exp(-Math.pow(absTheta / 0.28, 2)) * -0.010;
      const templeRecess = Math.exp(-Math.pow((absTheta - 0.58) / 0.28, 2)) * 0.018;
      return centerDip + templeRecess;
    }
  } else if (frontStyle === 'ref_05_peaked_undercut' || frontStyle === 'ref_18_curly_undercut') {
    // Raised clean temple undercut line so the cool-slate shaved undercut panels show cleanly on both sides
    if (absTheta > 0.72 && absTheta < 2.05) {
      return Math.exp(-Math.pow((absTheta - 1.35) / 0.42, 2)) * 0.042;
    }
    if (frontStyle === 'ref_05_peaked_undercut' && absTheta < 0.75) {
      // Subtle shallow V-point in center forehead
      return Math.exp(-Math.pow(absTheta / 0.34, 2)) * -0.010;
    }
  } else if (frontStyle === 'ref_19_classic_crew_square') {
    // Clean straighter slightly higher classic crew forehead line
    if (absTheta < 0.95) {
      return Math.exp(-Math.pow(absTheta / 0.72, 2)) * 0.004;
    }
  }
  return 0;
}

/**
 * Builds any of the 29 newly added reference hairstyles (#01–#26, #28–#30; #27 is sleek_diagonal_sweep).
 * Returns true if handled, false otherwise.
 */
export function buildRefCollectionFrontHair(
  slot: THREE.Group,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): boolean {
  const v = hair.volume;
  const style = hair.frontStyle;
  const surf = makeSurfaceSampler(v, false);
  const surfBuzz = makeSurfaceSampler(v, true);

  switch (style) {
    // =========================================================================
    // #01 — Buzz Cut + 3–4 Fine Center Forehead Wisps (Row 1 Col 1)
    // =========================================================================
    case 'ref_01_buzz_wisps': {
      const wisps = [
        { th0: -0.18, th1: -0.22, th2: -0.17, yEnd: 0.168, w: 0.0024 },
        { th0: -0.05, th1: -0.06, th2: -0.03, yEnd: 0.162, w: 0.0028 },
        { th0: 0.06, th1: 0.05, th2: 0.02, yEnd: 0.165, w: 0.0025 },
        { th0: 0.17, th1: 0.20, th2: 0.15, yEnd: 0.170, w: 0.0022 },
      ];
      wisps.forEach((ws, idx) => {
        addLock(
          slot,
          {
            points: [
              surfBuzz(ws.th0, 0.214, -0.0018),
              surfBuzz(ws.th1, 0.194, 0.0018),
              surfBuzz(ws.th2, ws.yEnd, 0.0010),
            ],
            widthStart: ws.w * v,
            widthMid: ws.w * 0.9 * v,
            widthEnd: 0.0005,
            thickStart: 0.0018 * v,
            thickMid: 0.0018 * v,
            thickEnd: 0.0005,
            lengthSegments: 16,
            radialSegments: 10,
            strandCount: 2,
            strandDepth: 0.10,
            faceOutDir: new THREE.Vector3(Math.sin(ws.th1), 0.10, Math.cos(ws.th1)).normalize(),
            ridgeSharpness: 0.24,
            rootBlend: true,
          },
          mats.hair,
          `Ref01_Wisp_${idx}`,
        );
      });
      return true;
    }

    // =========================================================================
    // #02 — Center-Parted Wide Fluffy Chin Bob (Row 1 Col 2)
    // =========================================================================
    case 'ref_02_center_fluffy_bob': {
      ([-1, 1] as const).forEach((s) => {
        // Thick multi-layered outward-flaring cheek curtains on left & right of center part
        const curtainSpecs = [
          { th0: 0.06, thM: 0.42, thE: 0.62, yEnd: 0.044, flare: 0.022, w: 0.022, th: 0.008, r: 0.001 },
          { th0: 0.16, thM: 0.72, thE: 0.96, yEnd: 0.036, flare: 0.032, w: 0.025, th: 0.009, r: 0.002 },
          { th0: 0.34, thM: 1.06, thE: 1.28, yEnd: 0.034, flare: 0.036, w: 0.025, th: 0.009, r: 0.002 },
          { th0: 0.58, thM: 1.38, thE: 1.56, yEnd: 0.040, flare: 0.032, w: 0.023, th: 0.008, r: 0.001 },
          // Outer feathered wispy flare tips at jawline
          { th0: 0.12, thM: 0.64, thE: 0.92, yEnd: 0.028, flare: 0.044, w: 0.011, th: 0.004, r: 0.004 },
          { th0: 0.38, thM: 1.08, thE: 1.34, yEnd: 0.032, flare: 0.048, w: 0.010, th: 0.004, r: 0.004 },
        ];
        curtainSpecs.forEach((cs, idx) => {
          const p0 = surf(s * cs.th0, 0.278, -0.003);
          const p1 = surf(s * (cs.th0 + (cs.thM - cs.th0) * 0.45), 0.228, cs.r);
          const p2 = surf(s * cs.thM, 0.145, cs.r + cs.flare * 0.42);
          const p3 = surf(s * (cs.thE * 0.95), 0.082, cs.r + cs.flare * 0.80);
          const p4: [number, number, number] = [
            Math.sin(s * cs.thE) * (0.118 + cs.flare),
            cs.yEnd,
            -0.012 + Math.cos(s * cs.thE) * (0.114 + cs.flare * 0.65),
          ];
          addLock(
            slot,
            {
              points: [p0, p1, p2, p3, p4],
              widthStart: cs.w * 0.85 * v,
              widthMid: cs.w * v,
              widthEnd: 0.0015,
              thickStart: cs.th * 0.7 * v,
              thickMid: cs.th * v,
              thickEnd: 0.0010,
              lengthSegments: 24,
              radialSegments: 14,
              strandCount: 5,
              strandDepth: 0.16,
              faceOutDir: new THREE.Vector3(Math.sin(s * cs.thM), 0.10, Math.cos(s * cs.thM)).normalize(),
              ridgeSharpness: 0.22,
              rootBlend: true,
            },
            mats.hair,
            `Ref02_Bob_${s > 0 ? 'R' : 'L'}_${idx}`,
          );
        });

        // Delicate slender inner face-framing strand curving gently across open center forehead
        addLock(
          slot,
          {
            points: [
              surf(s * 0.04, 0.268, -0.002),
              surf(s * 0.16, 0.214, 0.002),
              surf(s * 0.24, 0.156, 0.004),
              surf(s * 0.36, 0.098, 0.005),
            ],
            widthStart: 0.0042 * v,
            widthMid: 0.0038 * v,
            widthEnd: 0.0007,
            thickStart: 0.0022 * v,
            thickMid: 0.0022 * v,
            thickEnd: 0.0006,
            lengthSegments: 20,
            radialSegments: 12,
            strandCount: 3,
            strandDepth: 0.14,
            faceOutDir: new THREE.Vector3(s * 0.28, 0.10, 0.95).normalize(),
            ridgeSharpness: 0.26,
            rootBlend: true,
          },
          mats.hair,
          `Ref02_InnerWisp_${s > 0 ? 'R' : 'L'}`,
        );
      });
      return true;
    }

    // =========================================================================
    // #03 — Soft Short Anime Fringe (Row 1 Col 3)
    // =========================================================================
    case 'ref_03_soft_short_fringe': {
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref03',
        thetaMin: -1.48,
        thetaMax: 1.48,
        edgeY: (th) => {
          const a = Math.abs(th);
          // Soft rounded high brow fringe dipping neatly into sideburns by the ears
          if (a < 0.78) return 0.158 - Math.pow(a / 0.78, 2) * 0.010;
          const u = THREE.MathUtils.clamp((a - 0.78) / 0.70, 0, 1);
          return THREE.MathUtils.lerp(0.148, 0.108, u);
        },
        sweepAt: (th) => th * 0.18,
        baseCount: 11,
        midCount: 10,
        wispCount: 14,
        wispDropMin: 0.004,
        wispDropMax: 0.011,
      });
      return true;
    }

    // =========================================================================
    // #04 — Swept-Up Wild Left-Flaring Top + 5 Fine Center Forehead Wisps (Row 1 Col 4)
    // =========================================================================
    case 'ref_04_swept_up_wisps': {
      // Dynamic crown tufts built from layered fine sweeping strands (zero chunky thorns!)
      const upClusters: Array<{
        pts: [number, number, number][];
        spread: number;
        count: number;
        out: [number, number, number];
      }> = [
        { pts: [[-0.072, 0.218, 0.016], [-0.118, 0.252, 0.020], [-0.156, 0.286, 0.014], [-0.174, 0.304, 0.008]], spread: 0.016, count: 5, out: [-0.82, 0.35, 0.45] },
        { pts: [[-0.048, 0.244, 0.020], [-0.090, 0.284, 0.020], [-0.126, 0.318, 0.012], [-0.148, 0.334, 0.006]], spread: 0.019, count: 5, out: [-0.65, 0.55, 0.52] },
        { pts: [[-0.014, 0.262, 0.024], [-0.046, 0.300, 0.020], [-0.074, 0.328, 0.010], [-0.095, 0.342, 0.002]], spread: 0.020, count: 5, out: [-0.40, 0.75, 0.52] },
        { pts: [[0.022, 0.266, 0.022], [0.004, 0.304, 0.016], [-0.018, 0.326, 0.006], [-0.036, 0.336, -0.004]], spread: 0.018, count: 5, out: [-0.15, 0.85, 0.50] },
        { pts: [[0.058, 0.254, 0.020], [0.056, 0.288, 0.012], [0.046, 0.310, 0.000], [0.032, 0.320, -0.008]], spread: 0.017, count: 5, out: [0.35, 0.78, 0.50] },
        { pts: [[0.090, 0.220, 0.016], [0.108, 0.244, 0.014], [0.116, 0.264, 0.006], [0.114, 0.278, -0.002]], spread: 0.014, count: 4, out: [0.85, 0.35, 0.38] },
        // Fine feathery sideburn sweeps above ears
        { pts: [[-0.096, 0.205, 0.016], [-0.118, 0.178, 0.022], [-0.128, 0.150, 0.020], [-0.126, 0.124, 0.016]], spread: 0.012, count: 4, out: [-0.90, 0.10, 0.42] },
        { pts: [[0.096, 0.205, 0.016], [0.114, 0.176, 0.020], [0.122, 0.148, 0.018], [0.118, 0.122, 0.015]], spread: 0.011, count: 4, out: [0.90, 0.10, 0.42] },
      ];
      upClusters.forEach((sp, idx) => {
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: sp.pts,
          outDir: sp.out,
          spreadWidth: sp.spread * v,
          spreadDepth: sp.spread * 0.48 * v,
          strandCount: sp.count,
          strandWidth: 0.0044,
          strandThick: 0.0019,
          tipSplay: 0.0095,
          midGapFactor: 1.2,
          lengthJitter: 0.18,
          volume: v,
          seed: 40 + idx,
          namePrefix: `Ref04_UpTuft_${idx}`,
        });
      });

      // Signature 5 fine center forehead wisps curving gently down from the swept-up hairline
      const centerWisps = [
        { th: -0.24, drift: 0.05, yEnd: 0.172 },
        { th: -0.12, drift: 0.03, yEnd: 0.162 },
        { th: 0.0, drift: 0.0, yEnd: 0.158 },
        { th: 0.12, drift: -0.03, yEnd: 0.163 },
        { th: 0.24, drift: -0.05, yEnd: 0.173 },
      ];
      centerWisps.forEach((ws, idx) => {
        addLock(
          slot,
          {
            points: [
              surf(ws.th, 0.222, -0.002),
              surf(ws.th + ws.drift * 0.4, 0.196, 0.0018),
              surf(ws.th + ws.drift, ws.yEnd, 0.0010),
            ],
            widthStart: 0.0032 * v,
            widthMid: 0.0028 * v,
            widthEnd: 0.0005,
            thickStart: 0.0018 * v,
            thickMid: 0.0017 * v,
            thickEnd: 0.0005,
            lengthSegments: 16,
            radialSegments: 10,
            strandCount: 2,
            strandDepth: 0.10,
            faceOutDir: new THREE.Vector3(Math.sin(ws.th), 0.10, Math.cos(ws.th)).normalize(),
            ridgeSharpness: 0.25,
            rootBlend: true,
          },
          mats.hair,
          `Ref04_CenterWisp_${idx}`,
        );
      });
      return true;
    }

    // =========================================================================
    // #05 — Peaked Mohawk-Style Crown + Cool-Slate Shaved Undercut Sides (Row 1 Col 5)
    // =========================================================================
    case 'ref_05_peaked_undercut': {
      // Shaved undercut fade panels on both temples
      addUndercutTemplePanels(slot, mats.hairUndercut, (absT) => {
        return THREE.MathUtils.lerp(0.205, 0.180, THREE.MathUtils.clamp((absT - 0.88) / 1.1, 0, 1));
      });

      // Triangular peaked mohawk silhouette sculpted from layered fine upward-converging hair strand clusters
      // (zero swollen caterpillar lumps — visible fine hair strands & air gaps along mid-body and peak tips!)
      const peakClusters: Array<{
        pts: [number, number, number][];
        spread: number;
        depth: number;
        count: number;
        out: [number, number, number];
      }> = [
        // Front-to-apex central rising fine strands
        {
          pts: [
            [0, 0.206, 0.100],
            [0, 0.256, 0.088],
            [0, 0.306, 0.044],
            [0, 0.340, -0.004],
          ],
          spread: 0.024,
          depth: 0.011,
          count: 7,
          out: [0, 0.45, 0.90],
        },
        // Rear-to-apex central counter-sweeping strands completing the mohawk crest in 3/4 & side view
        {
          pts: [
            [0, 0.268, -0.092],
            [0, 0.304, -0.068],
            [0, 0.330, -0.034],
            [0, 0.342, -0.006],
          ],
          spread: 0.022,
          depth: 0.011,
          count: 6,
          out: [0, 0.72, -0.68],
        },
      ];
      ([-1, 1] as const).forEach((s) => {
        peakClusters.push(
          // Inner angled flanks converging cleanly up to the triangular peak
          {
            pts: [
              [s * 0.046, 0.208, 0.086],
              [s * 0.052, 0.254, 0.068],
              [s * 0.032, 0.298, 0.028],
              [s * 0.010, 0.332, -0.006],
            ],
            spread: 0.018,
            depth: 0.009,
            count: 5,
            out: [s * 0.46, 0.58, 0.66],
          },
          // Mid-crown converging flank strands (fills 3/4 & side profile with layered fine strands)
          {
            pts: [
              [s * 0.072, 0.214, 0.032],
              [s * 0.068, 0.256, 0.016],
              [s * 0.040, 0.296, -0.004],
              [s * 0.014, 0.326, -0.016],
            ],
            spread: 0.018,
            depth: 0.010,
            count: 5,
            out: [s * 0.72, 0.64, 0.25],
          },
          // Outer temple-edge upward brushed wisps meeting the undercut fade line cleanly
          {
            pts: [
              [s * 0.084, 0.202, 0.054],
              [s * 0.082, 0.240, 0.034],
              [s * 0.060, 0.276, 0.006],
              [s * 0.034, 0.304, -0.014],
            ],
            spread: 0.014,
            depth: 0.007,
            count: 4,
            out: [s * 0.78, 0.54, 0.32],
          },
          // Rear-side crest strands sweeping up toward back of peak
          {
            pts: [
              [s * 0.064, 0.236, -0.052],
              [s * 0.054, 0.278, -0.044],
              [s * 0.028, 0.312, -0.030],
              [s * 0.008, 0.328, -0.018],
            ],
            spread: 0.016,
            depth: 0.009,
            count: 4,
            out: [s * 0.62, 0.65, -0.44],
          },
        );
      });

      peakClusters.forEach((pk, idx) => {
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: pk.pts,
          outDir: pk.out,
          spreadWidth: pk.spread * v,
          spreadDepth: pk.depth * v,
          strandCount: pk.count,
          strandWidth: 0.0040,
          strandThick: 0.0018,
          tipSplay: 0.0085,
          midGapFactor: 1.15,
          lengthJitter: 0.16,
          volume: v,
          seed: 50 + idx,
          namePrefix: `Ref05_PeakStrands_${idx}`,
        });
      });
      return true;
    }

    // =========================================================================
    // #06 — Long Silky Diagonal Sweep to Viewer's Left (-X) (Row 2 Col 1)
    // =========================================================================
    case 'ref_06_long_left_sweep': {
      const partTheta = 0.56; // High right parting (+X)
      const edgeY = (theta: number): number => {
        if (theta > partTheta) {
          const uR = THREE.MathUtils.clamp((theta - partTheta) / (1.66 - partTheta), 0, 1);
          return THREE.MathUtils.lerp(0.184, 0.112, Math.pow(uR, 1.08));
        }
        // Main sweeping curtain descending toward viewer's left (-X) down past left cheek/ear
        const uL = THREE.MathUtils.clamp((partTheta - theta) / (partTheta - (-1.62)), 0, 1);
        return THREE.MathUtils.lerp(0.184, 0.102, Math.pow(uL, 0.85)) - Math.sin(uL * Math.PI) * 0.012;
      };
      // Main left-sweeping thin stacked curtain
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref06_Main',
        thetaMin: -1.62,
        thetaMax: partTheta - 0.04,
        edgeY,
        sweepAt: (th) => -THREE.MathUtils.lerp(0.18, 0.40, (partTheta - th) / (partTheta + 1.62)),
        baseCount: 11,
        midCount: 10,
        wispCount: 12,
        wispDropMin: 0.004,
        wispDropMax: 0.010,
      });
      // Right temple neat tuck
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref06_Right',
        thetaMin: partTheta + 0.04,
        thetaMax: 1.64,
        edgeY,
        sweepAt: (th) => THREE.MathUtils.lerp(0.14, 0.28, (th - partTheta) / (1.64 - partTheta)),
        baseCount: 5,
        midCount: 4,
        wispCount: 5,
        wispDropMin: 0.003,
        wispDropMax: 0.007,
      });
      // Subtle pointed lower-left sweeping tip peeking beside left ear (-X)
      addLock(
        slot,
        {
          points: [
            surf(-1.26, 0.178, 0.001),
            surf(-1.44, 0.132, 0.005),
            surf(-1.56, 0.094, 0.008),
          ],
          widthStart: 0.015 * v,
          widthMid: 0.013 * v,
          widthEnd: 0.0012,
          thickStart: 0.005 * v,
          thickMid: 0.005 * v,
          thickEnd: 0.001,
          lengthSegments: 16,
          radialSegments: 12,
          strandCount: 4,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(-0.92, 0.08, 0.38).normalize(),
          ridgeSharpness: 0.26,
          rootBlend: true,
        },
        mats.hair,
        'Ref06_LeftCheekTip',
      );
      return true;
    }

    // =========================================================================
    // #07 — Fuzzy Short Crew Cut (Row 2 Col 2)
    // =========================================================================
    case 'ref_07_fuzzy_crew': {
      // Delicate airy micro-strand tufts sweeping tightly along the rounded crown rim (zero bumps!)
      const crownAngles = [-1.42, -1.18, -0.94, -0.70, -0.46, -0.22, 0.0, 0.22, 0.46, 0.70, 0.94, 1.18, 1.42];
      crownAngles.forEach((th, idx) => {
        const yBase = 0.242 + Math.cos(th * 0.9) * 0.036;
        const p0 = surfBuzz(th, yBase - 0.018, -0.0025);
        const p1 = surfBuzz(th, yBase - 0.002, 0.0022);
        const p2 = surfBuzz(th, yBase + 0.011, 0.0052 + (idx % 2) * 0.0018);
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: [p0, p1, p2],
          outDir: [Math.sin(th), 0.45, Math.cos(th)],
          spreadWidth: 0.0085 * v,
          spreadDepth: 0.003 * v,
          strandCount: 3,
          strandWidth: 0.0028,
          strandThick: 0.0012,
          tipSplay: 0.0045,
          midGapFactor: 1.0,
          lengthJitter: 0.20,
          volume: v,
          lengthSegments: 10,
          radialSegments: 8,
          seed: 70 + idx,
          namePrefix: `Ref07_Fuzzy_${idx}`,
        });
      });
      return true;
    }

    // =========================================================================
    // #08 — Slick Side-Swept + Sharp Left Temple Flick (Row 2 Col 3)
    // =========================================================================
    case 'ref_08_slick_left_flick': {
      // Clean high-forehead combed side sweep curving left (-X)
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref08_Top',
        thetaMin: -1.48,
        thetaMax: 1.48,
        edgeY: (th) => {
          if (th < -0.68) {
            const u = THREE.MathUtils.clamp((-0.68 - th) / 0.80, 0, 1);
            return THREE.MathUtils.lerp(0.194, 0.142, u);
          }
          return 0.198 - Math.pow(Math.max(0, th) / 1.48, 1.5) * 0.056;
        },
        sweepAt: () => -0.26,
        baseCount: 10,
        midCount: 8,
        wispCount: 8,
        wispDropMin: 0.002,
        wispDropMax: 0.0045,
      });
      // Signature crisp pointed flick dipping neatly past viewer's left temple (-X)
      addLock(
        slot,
        {
          points: [
            surf(-0.78, 0.228, -0.002),
            surf(-1.02, 0.188, 0.003),
            surf(-1.24, 0.148, 0.008),
            surf(-1.32, 0.124, 0.011),
          ],
          widthStart: 0.018 * v,
          widthMid: 0.014 * v,
          widthEnd: 0.0012,
          thickStart: 0.006 * v,
          thickMid: 0.0055 * v,
          thickEnd: 0.001,
          lengthSegments: 18,
          radialSegments: 14,
          strandCount: 4,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(-0.88, 0.12, 0.46).normalize(),
          ridgeSharpness: 0.28,
          rootBlend: true,
        },
        mats.hair,
        'Ref08_LeftFlick',
      );
      return true;
    }

    // =========================================================================
    // #09 — Voluminous Asymmetric Left Swoop (Jambul Miring Kiri) (Row 2 Col 4)
    // =========================================================================
    case 'ref_09_pompadour_left_swoop': {
      // Sleek foundation curtain hugging the right & temple cleanly
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref09_Base',
        thetaMin: -1.46,
        thetaMax: 1.44,
        edgeY: (th) =>
          th < -0.15
            ? THREE.MathUtils.lerp(0.188, 0.128, THREE.MathUtils.clamp((-0.15 - th) / 1.31, 0, 1))
            : THREE.MathUtils.lerp(0.188, 0.140, THREE.MathUtils.clamp((th + 0.15) / 1.59, 0, 1)),
        sweepAt: () => -0.28,
        baseCount: 9,
        midCount: 8,
        wispCount: 10,
        wispDropMin: 0.0025,
        wispDropMax: 0.006,
      });
      // Elevated asymmetric left pompadour wave built from layered fine curved strand clusters (zero solid lump!)
      const waveThetas = [-1.24, -0.92, -0.58, -0.22, 0.14];
      waveThetas.forEach((th, idx) => {
        const lift = Math.exp(-Math.pow((th + 0.56) / 0.58, 2)) * 0.026;
        const yEnd = THREE.MathUtils.lerp(0.184, 0.122, THREE.MathUtils.clamp((0.14 - th) / 1.38, 0, 1));
        const rOut = 0.004 + lift * 0.78;
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: [
            surf(Math.min(0.88, th + 0.42), 0.278 + lift * 0.45, -0.003),
            surf(th + 0.22, 0.256 + lift, rOut * 0.72),
            surf(th + 0.06, 0.214 + lift * 0.48, rOut),
            surf(th, yEnd, rOut * 0.35),
          ],
          outDir: [Math.sin(th), 0.30, Math.cos(th)],
          spreadWidth: 0.017 * v,
          spreadDepth: 0.008 * v,
          strandCount: 5,
          strandWidth: 0.0044,
          strandThick: 0.0019,
          tipSplay: 0.0075,
          midGapFactor: 1.1,
          lengthJitter: 0.14,
          volume: v,
          seed: 90 + idx,
          namePrefix: `Ref09_Wave_${idx}`,
        });
      });
      return true;
    }

    // =========================================================================
    // #10 — Rounded Bowl Micro-Fringe (Mangkok Poni Halus) (Row 2 Col 5)
    // =========================================================================
    case 'ref_10_bowl_micro_fringe': {
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref10',
        thetaMin: -1.55,
        thetaMax: 1.55,
        edgeY: (th) => {
          const a = Math.abs(th);
          // Gently curved bowl fringe hugging forehead at ~0.160, dropping cleanly around temples
          if (a < 0.85) return 0.162 - Math.pow(a / 0.85, 2.2) * 0.012;
          return THREE.MathUtils.lerp(0.150, 0.114, (a - 0.85) / 0.70);
        },
        sweepAt: (th) => th * 0.14,
        baseCount: 11,
        midCount: 10,
        wispCount: 18, // Fine tightly-packed micro-feathered tips along the whole bowl rim!
        wispDropMin: 0.003,
        wispDropMax: 0.007,
        rBoost: 0.0015,
      });
      return true;
    }

    // =========================================================================
    // #11 — Wild Beast Spiky Mane + Sculpted Chin Beard (Row 3 Col 1)
    // =========================================================================
    case 'ref_11_wild_beast_mane': {
      // Fierce central peak + bristling wild mane sculpted from layered fine-strand clusters
      const maneClusters: Array<{
        pts: [number, number, number][];
        spread: number;
        count: number;
        out: [number, number, number];
      }> = [
        // Central apex peak (layered fine hair wisps rising from front & crown)
        { pts: [[0, 0.244, 0.036], [0, 0.286, 0.018], [0, 0.324, 0.000], [0, 0.354, -0.012]], spread: 0.022, count: 6, out: [0, 0.30, 0.95] },
        // Center widow-peak forehead point
        { pts: [[0, 0.236, 0.102], [0, 0.206, 0.116], [0, 0.172, 0.118]], spread: 0.010, count: 4, out: [0, 0.12, 1] },
      ];
      ([-1, 1] as const).forEach((s) => {
        maneClusters.push(
          { pts: [[s * 0.030, 0.248, 0.032], [s * 0.056, 0.288, 0.018], [s * 0.070, 0.320, 0.002], [s * 0.072, 0.338, -0.006]], spread: 0.018, count: 5, out: [s * 0.40, 0.55, 0.72] },
          { pts: [[s * 0.062, 0.236, 0.026], [s * 0.100, 0.266, 0.018], [s * 0.128, 0.290, 0.008], [s * 0.144, 0.304, 0.002]], spread: 0.017, count: 5, out: [s * 0.72, 0.45, 0.52] },
          { pts: [[s * 0.084, 0.214, 0.022], [s * 0.120, 0.228, 0.018], [s * 0.148, 0.238, 0.010], [s * 0.164, 0.244, 0.004]], spread: 0.015, count: 5, out: [s * 0.88, 0.25, 0.40] },
          { pts: [[s * 0.094, 0.186, 0.024], [s * 0.128, 0.188, 0.020], [s * 0.148, 0.188, 0.014], [s * 0.162, 0.186, 0.008]], spread: 0.014, count: 4, out: [s * 0.94, 0.12, 0.32] },
          { pts: [[s * 0.096, 0.156, 0.022], [s * 0.122, 0.144, 0.020], [s * 0.138, 0.130, 0.015], [s * 0.146, 0.116, 0.010]], spread: 0.012, count: 4, out: [s * 0.94, 0.05, 0.32] },
        );
      });
      maneClusters.forEach((sp, idx) => {
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: sp.pts,
          outDir: sp.out,
          spreadWidth: sp.spread * v,
          spreadDepth: sp.spread * 0.45 * v,
          strandCount: sp.count,
          strandWidth: 0.0042,
          strandThick: 0.0018,
          tipSplay: 0.009,
          midGapFactor: 1.2,
          lengthJitter: 0.18,
          volume: v,
          seed: 110 + idx,
          namePrefix: `Ref11_Mane_${idx}`,
        });
      });

      // Rugged jawline/chin-strap beard sculpted from fine layered whisker strands wrapping lower jaw
      const jawAngles = [-1.14, -0.84, -0.54, -0.26, 0.0, 0.26, 0.54, 0.84, 1.14];
      jawAngles.forEach((th, idx) => {
        const a = Math.abs(th);
        const yTop = THREE.MathUtils.lerp(0.036, 0.088, a / 1.14);
        const yBot = yTop - 0.020 - (1 - a / 1.14) * 0.006;
        const rJaw = THREE.MathUtils.lerp(0.072, 0.104, a / 1.14);
        const oz = THREE.MathUtils.lerp(0.016, -0.010, a / 1.14);
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: [
            [Math.sin(th) * (rJaw - 0.002), yTop + 0.004, oz + Math.cos(th) * (rJaw * 0.92)],
            [Math.sin(th) * (rJaw + 0.005), (yTop + yBot) * 0.5, oz + Math.cos(th) * (rJaw * 0.96 + 0.004)],
            [Math.sin(th) * (rJaw + 0.003), yBot, oz + Math.cos(th) * (rJaw * 0.92 + 0.002)],
          ],
          outDir: [Math.sin(th), -0.35, Math.cos(th)],
          spreadWidth: 0.009 * v,
          spreadDepth: 0.003 * v,
          strandCount: 3,
          strandWidth: 0.0028,
          strandThick: 0.0013,
          tipSplay: 0.004,
          midGapFactor: 1.0,
          lengthJitter: 0.16,
          volume: v,
          lengthSegments: 10,
          radialSegments: 8,
          rootBlend: false,
          seed: 115 + idx,
          namePrefix: `Ref11_Beard_${idx}`,
        });
      });
      return true;
    }

    // =========================================================================
    // #12 — Curly Crop + Iconic Forehead Spiral Ringlet Loop (Row 3 Col 2)
    // =========================================================================
    case 'ref_12_curly_forehead_loop': {
      // Airy layered curly crown & temple halo built from fine arching C-curl strands (zero sphere blobs!)
      const curlCols = 13;
      for (let i = 0; i < curlCols; i++) {
        const th = THREE.MathUtils.lerp(-1.58, 1.58, i / (curlCols - 1));
        const a = Math.abs(th);
        const yCrown = 0.274 - Math.pow(a / 1.58, 1.8) * 0.066 + (i % 2) * 0.005;
        addCurlyStrandCluster(slot, mats.hair, {
          center: surf(th, yCrown, 0.002),
          normal: sampleOutNormal(th, yCrown),
          radius: 0.022,
          strandCount: 4,
          strandWidth: 0.0040,
          strandThick: 0.0018,
          volume: v,
          seed: 120 + i,
          namePrefix: `Ref12_CrownCurl_${i}`,
        });
        const yLow = a < 0.72 ? 0.208 - a * 0.012 : THREE.MathUtils.lerp(0.194, 0.128, (a - 0.72) / 0.86);
        addCurlyStrandCluster(slot, mats.hair, {
          center: surf(th, yLow, 0.002),
          normal: sampleOutNormal(th, yLow),
          radius: 0.018,
          strandCount: 4,
          strandWidth: 0.0036,
          strandThick: 0.0016,
          volume: v,
          seed: 140 + i,
          namePrefix: `Ref12_RimCurl_${i}`,
        });
      }
      // Top apex curl strand clusters for full airy curly dome
      [
        { pos: [0, 0.286, -0.015] as [number, number, number], n: [0, 1, 0] as [number, number, number] },
        { pos: [-0.044, 0.282, -0.008] as [number, number, number], n: [-0.35, 0.94, 0] as [number, number, number] },
        { pos: [0.044, 0.282, -0.008] as [number, number, number], n: [0.35, 0.94, 0] as [number, number, number] },
        { pos: [0, 0.278, 0.036] as [number, number, number], n: [0, 0.90, 0.44] as [number, number, number] },
        { pos: [-0.048, 0.270, 0.030] as [number, number, number], n: [-0.38, 0.85, 0.36] as [number, number, number] },
        { pos: [0.048, 0.270, 0.030] as [number, number, number], n: [0.38, 0.85, 0.36] as [number, number, number] },
      ].forEach((pt, idx) => {
        addCurlyStrandCluster(slot, mats.hair, {
          center: pt.pos,
          normal: pt.n,
          radius: 0.025,
          strandCount: 5,
          strandWidth: 0.0042,
          strandThick: 0.0019,
          volume: v,
          seed: 160 + idx,
          namePrefix: `Ref12_TopCurl_${idx}`,
        });
      });

      // Iconic single forehead spiral ringlet curl ('O' loop) sculpted from 2 fine layered curling hair strands
      ([
        { radScale: 1.0, zOff: 0.0, w: 0.0036, name: 'Ref12_ForeheadSpiralMain' },
        { radScale: 0.88, zOff: 0.0022, w: 0.0024, name: 'Ref12_ForeheadSpiralWisp' },
      ]).forEach((sp) => {
        const loopPts: [number, number, number][] = [];
        const loopSteps = 18;
        for (let i = 0; i <= loopSteps; i++) {
          const t = i / loopSteps;
          if (t < 0.20) {
            const k = t / 0.20;
            loopPts.push([
              0.002 * Math.sin(k * Math.PI),
              THREE.MathUtils.lerp(0.208, 0.184, k),
              0.114 + k * 0.006 + sp.zOff * 0.4,
            ]);
          } else {
            const ang = ((t - 0.20) / 0.80) * Math.PI * 2.15;
            const rad = THREE.MathUtils.lerp(0.016, 0.012, (t - 0.20) / 0.80) * sp.radScale;
            const x = Math.sin(ang) * rad;
            const y = 0.169 + Math.cos(ang) * rad;
            const z = 0.120 + (t - 0.20) * 0.004 + sp.zOff;
            loopPts.push([x, y, z]);
          }
        }
        addLock(
          slot,
          {
            points: loopPts,
            widthStart: sp.w * v,
            widthMid: sp.w * 0.95 * v,
            widthEnd: 0.0007,
            thickStart: sp.w * 0.65 * v,
            thickMid: sp.w * 0.60 * v,
            thickEnd: 0.0006,
            lengthSegments: 30,
            radialSegments: 10,
            strandCount: 3,
            strandDepth: 0.14,
            faceOutDir: new THREE.Vector3(0, 0.12, 1),
            ridgeSharpness: 0.24,
            rootBlend: true,
          },
          mats.hair,
          sp.name,
        );
      });
      return true;
    }

    // =========================================================================
    // #13 — Shaggy Spiky Sweep (Acak Miring Kanan) (Row 3 Col 3)
    // =========================================================================
    case 'ref_13_shaggy_right_sweep': {
      // Softly ruffled top crown tufts built from fine feathered strand clusters
      const crownTufts: Array<{ pts: [number, number, number][]; spread: number; out: [number, number, number] }> = [
        { pts: [[-0.056, 0.256, 0.016], [-0.092, 0.272, 0.014], [-0.118, 0.280, 0.008], [-0.132, 0.284, 0.002]], spread: 0.014, out: [-0.75, 0.55, 0.35] },
        { pts: [[-0.010, 0.270, 0.018], [-0.022, 0.294, 0.014], [-0.036, 0.308, 0.004], [-0.050, 0.314, -0.006]], spread: 0.016, out: [-0.25, 0.88, 0.40] },
        { pts: [[0.024, 0.268, 0.016], [0.042, 0.292, 0.010], [0.058, 0.304, -0.002], [0.070, 0.308, -0.010]], spread: 0.015, out: [0.35, 0.85, 0.38] },
        { pts: [[0.074, 0.244, 0.016], [0.106, 0.254, 0.012], [0.126, 0.252, 0.006], [0.138, 0.246, 0.002]], spread: 0.013, out: [0.85, 0.38, 0.36] },
      ];
      crownTufts.forEach((sp, idx) => {
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: sp.pts,
          outDir: sp.out,
          spreadWidth: sp.spread * v,
          spreadDepth: sp.spread * 0.45 * v,
          strandCount: 5,
          strandWidth: 0.0040,
          strandThick: 0.0017,
          tipSplay: 0.0085,
          midGapFactor: 1.15,
          lengthJitter: 0.18,
          volume: v,
          seed: 130 + idx,
          namePrefix: `Ref13_CrownTuft_${idx}`,
        });
      });

      // Jagged shaggy asymmetric fringe (longer on viewer's left, open parting on viewer's right)
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref13_Main',
        thetaMin: -1.52,
        thetaMax: 0.45,
        edgeY: (th) => {
          const u = THREE.MathUtils.clamp((th + 1.52) / 1.97, 0, 1);
          return THREE.MathUtils.lerp(0.118, 0.184, Math.pow(u, 1.35));
        },
        sweepAt: () => -0.22,
        baseCount: 9,
        midCount: 8,
        wispCount: 12,
        wispDropMin: 0.006,
        wispDropMax: 0.016,
      });
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref13_Right',
        thetaMin: 0.50,
        thetaMax: 1.54,
        edgeY: (th) => THREE.MathUtils.lerp(0.182, 0.116, (th - 0.50) / 1.04),
        sweepAt: () => 0.18,
        baseCount: 5,
        midCount: 4,
        wispCount: 6,
        wispDropMin: 0.004,
        wispDropMax: 0.010,
      });
      return true;
    }

    // =========================================================================
    // #14 — Thick Soft Mushroom / K-Pop Rounded Sweep (Row 3 Col 4)
    // =========================================================================
    case 'ref_14_thick_mushroom_sweep': {
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref14',
        thetaMin: -1.52,
        thetaMax: 1.52,
        edgeY: (th) => {
          // Plump rounded mushroom sweep slightly lower on viewer's left (-X), curving gently up toward right (+X)
          const u = (th + 1.52) / 3.04;
          const diag = THREE.MathUtils.lerp(0.144, 0.162, THREE.MathUtils.smoothstep(u, 0.18, 0.82));
          const sideTuck = Math.pow(Math.max(0, Math.abs(th) - 0.95) / 0.57, 1.6) * 0.026;
          return diag - sideTuck;
        },
        sweepAt: () => -0.24,
        baseCount: 12,
        midCount: 10,
        wispCount: 14,
        wispDropMin: 0.0025,
        wispDropMax: 0.0055,
        rBoost: 0.0065, // Extra plump mushroom dome volume!
        rootYTop: 0.285,
      });
      return true;
    }

    // =========================================================================
    // #15 — High Center-Part + Long Wavy Asymmetric Left Drape (Row 3 Col 5)
    // =========================================================================
    case 'ref_15_asym_side_drape': {
      // Viewer's right side (+X): sleek curved side tucked neatly behind right ear
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref15_Right',
        thetaMin: 0.08,
        thetaMax: 1.62,
        edgeY: (th) => {
          const u = (th - 0.08) / 1.54;
          return THREE.MathUtils.lerp(0.204, 0.112, Math.pow(u, 0.92));
        },
        sweepAt: () => 0.16,
        baseCount: 7,
        midCount: 6,
        wispCount: 7,
        wispDropMin: 0.002,
        wispDropMax: 0.005,
      });

      // Viewer's left side (-X): lush thick sweeping S-wave curtain cascading past chin/shoulder!
      const leftDrape = [
        { th0: -0.05, th1: -0.45, th2: -0.82, xEnd: -0.104, yEnd: 0.018, zEnd: 0.058, w: 0.026, th: 0.010, r: 0.002 },
        { th0: -0.14, th1: -0.68, th2: -1.04, xEnd: -0.132, yEnd: 0.012, zEnd: 0.036, w: 0.028, th: 0.011, r: 0.003 },
        { th0: -0.30, th1: -0.96, th2: -1.28, xEnd: -0.146, yEnd: 0.018, zEnd: 0.008, w: 0.028, th: 0.011, r: 0.003 },
        { th0: -0.52, th1: -1.24, th2: -1.52, xEnd: -0.138, yEnd: 0.032, zEnd: -0.022, w: 0.025, th: 0.010, r: 0.002 },
        // Outer wavy wispy tips curling softly inward-then-out at the jaw
        { th0: -0.10, th1: -0.62, th2: -0.98, xEnd: -0.120, yEnd: 0.006, zEnd: 0.048, w: 0.011, th: 0.004, r: 0.005 },
        { th0: -0.26, th1: -0.88, th2: -1.22, xEnd: -0.152, yEnd: 0.016, zEnd: 0.016, w: 0.010, th: 0.004, r: 0.005 },
      ];
      leftDrape.forEach((ld, idx) => {
        addLock(
          slot,
          {
            points: [
              surf(ld.th0, 0.278, -0.003),
              surf(ld.th1, 0.214, ld.r),
              surf(ld.th2, 0.128, ld.r + 0.014),
              [ld.xEnd * 1.06, 0.058, ld.zEnd + 0.006],
              [ld.xEnd, ld.yEnd, ld.zEnd],
            ],
            widthStart: ld.w * 0.85 * v,
            widthMid: ld.w * v,
            widthEnd: 0.002,
            thickStart: ld.th * 0.7 * v,
            thickMid: ld.th * v,
            thickEnd: 0.0012,
            lengthSegments: 26,
            radialSegments: 14,
            strandCount: 5,
            strandDepth: 0.16,
            faceOutDir: new THREE.Vector3(Math.sin(ld.th2), 0.08, Math.cos(ld.th2)).normalize(),
            ridgeSharpness: 0.20,
            rootBlend: true,
          },
          mats.hair,
          `Ref15_LeftDrape_${idx}`,
        );
      });
      return true;
    }

    // =========================================================================
    // #16 — Fluffy Wild Shonen Bush (Meledak / Deku-style) (Row 4 Col 1)
    // =========================================================================
    case 'ref_16_fluffy_wild_shonen': {
      // Airy multi-strand shaggy clusters sweeping smoothly from upper crown roots outward into the wild shonen halo
      // (zero stubby bead-like durian thorns! Every tuft splits into fine airy hair strands with visible mid & tip gaps!)
      const haloSpecs = [
        { ang: -1.56, yRoot: 0.188, yMid: 0.146, len: 0.052, lift: -0.038 },
        { ang: -1.38, yRoot: 0.214, yMid: 0.180, len: 0.066, lift: -0.016 },
        { ang: -1.18, yRoot: 0.240, yMid: 0.218, len: 0.072, lift: 0.008 },
        { ang: -0.94, yRoot: 0.262, yMid: 0.252, len: 0.070, lift: 0.032 },
        { ang: -0.66, yRoot: 0.274, yMid: 0.278, len: 0.064, lift: 0.052 },
        { ang: -0.34, yRoot: 0.278, yMid: 0.292, len: 0.060, lift: 0.064 },
        { ang: 0.0, yRoot: 0.280, yMid: 0.296, len: 0.058, lift: 0.068 },
        { ang: 0.34, yRoot: 0.278, yMid: 0.292, len: 0.060, lift: 0.064 },
        { ang: 0.66, yRoot: 0.274, yMid: 0.278, len: 0.066, lift: 0.050 },
        { ang: 0.94, yRoot: 0.262, yMid: 0.252, len: 0.072, lift: 0.030 },
        { ang: 1.18, yRoot: 0.240, yMid: 0.218, len: 0.070, lift: 0.008 },
        { ang: 1.38, yRoot: 0.214, yMid: 0.180, len: 0.064, lift: -0.016 },
        { ang: 1.56, yRoot: 0.188, yMid: 0.146, len: 0.050, lift: -0.038 },
      ];
      haloSpecs.forEach((hs, idx) => {
        const rootTheta = hs.ang * 0.66;
        const midTheta = hs.ang * 0.88;
        const p0 = surf(rootTheta, hs.yRoot, -0.003);
        const p1 = surf(midTheta, hs.yMid, 0.006);
        const dirX = Math.sin(hs.ang);
        const dirZ = Math.cos(hs.ang) * 0.20;
        const p2: [number, number, number] = [
          p1[0] + dirX * hs.len * 0.56,
          p1[1] + hs.lift * 0.55,
          p1[2] + dirZ * hs.len * 0.45,
        ];
        const p3: [number, number, number] = [
          p1[0] + dirX * hs.len,
          p1[1] + hs.lift,
          p1[2] + dirZ * hs.len * 0.68,
        ];
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: [p0, p1, p2, p3],
          outDir: [dirX * 0.55, 0.35, 0.78],
          spreadWidth: 0.016 * v,
          spreadDepth: 0.008 * v,
          strandCount: 5,
          strandWidth: 0.0040,
          strandThick: 0.0017,
          tipSplay: 0.011,
          midGapFactor: 1.25,
          lengthJitter: 0.22,
          volume: v,
          seed: 160 + idx,
          namePrefix: `Ref16_FluffyTuft_${idx}`,
        });
      });
      // Dense jagged messy crisscrossing forehead bangs
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref16_Bangs',
        thetaMin: -1.45,
        thetaMax: 1.45,
        edgeY: (th) => 0.140 - Math.pow(Math.abs(th) / 1.45, 1.8) * 0.024,
        sweepAt: (th) => Math.sin(th * 3.5) * 0.14,
        baseCount: 11,
        midCount: 10,
        wispCount: 16,
        wispDropMin: 0.006,
        wispDropMax: 0.018,
        rBoost: 0.006,
      });
      return true;
    }

    // =========================================================================
    // #17 — Short Athletic Spiky Up (Spike Pendek Rapi) (Row 4 Col 2)
    // =========================================================================
    case 'ref_17_short_spiky_up': {
      // Swept-up athletic tufts composed of fine individual layered hair strands with crisp airy tips
      const spikes = [
        { th: -1.32, y0: 0.175, xAdd: -0.024, yAdd: 0.032 },
        { th: -1.04, y0: 0.210, xAdd: -0.028, yAdd: 0.042 },
        { th: -0.72, y0: 0.242, xAdd: -0.024, yAdd: 0.048 },
        { th: -0.38, y0: 0.262, xAdd: -0.014, yAdd: 0.046 },
        { th: 0.0, y0: 0.268, xAdd: 0.0, yAdd: 0.048 },
        { th: 0.38, y0: 0.262, xAdd: 0.014, yAdd: 0.046 },
        { th: 0.72, y0: 0.242, xAdd: 0.024, yAdd: 0.048 },
        { th: 1.04, y0: 0.210, xAdd: 0.028, yAdd: 0.042 },
        { th: 1.32, y0: 0.175, xAdd: 0.024, yAdd: 0.032 },
      ];
      spikes.forEach((sp, idx) => {
        const pRoot = surf(sp.th * 0.82, sp.y0 - 0.022, -0.003);
        const pBase = surf(sp.th, sp.y0, 0.002);
        const pMid: [number, number, number] = [pBase[0] + sp.xAdd * 0.55, pBase[1] + sp.yAdd * 0.55, pBase[2] + 0.003];
        const pTip: [number, number, number] = [pBase[0] + sp.xAdd, pBase[1] + sp.yAdd, pBase[2] - 0.003];
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: [pRoot, pBase, pMid, pTip],
          outDir: [Math.sin(sp.th) * 0.6, 0.55, Math.cos(sp.th) * 0.6 + 0.3],
          spreadWidth: 0.014 * v,
          spreadDepth: 0.006 * v,
          strandCount: 4,
          strandWidth: 0.0036,
          strandThick: 0.0016,
          tipSplay: 0.0075,
          midGapFactor: 1.15,
          lengthJitter: 0.18,
          volume: v,
          seed: 170 + idx,
          namePrefix: `Ref17_Spike_${idx}`,
        });
      });
      // Clean high slightly-jagged forehead hairline tips (forehead stays neatly open)
      [-0.78, -0.54, -0.32, -0.10, 0.10, 0.32, 0.54, 0.78].forEach((th, idx) => {
        const yEnd = 0.188 - Math.abs(th) * 0.012 - (idx % 2) * 0.006;
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: [surf(th * 0.9, 0.232, -0.002), surf(th, 0.204, 0.002), surf(th, yEnd, 0.001)],
          outDir: [Math.sin(th), 0.15, Math.cos(th)],
          spreadWidth: 0.007 * v,
          spreadDepth: 0.0025 * v,
          strandCount: 3,
          strandWidth: 0.0030,
          strandThick: 0.0013,
          tipSplay: 0.004,
          midGapFactor: 1.0,
          lengthJitter: 0.15,
          volume: v,
          lengthSegments: 12,
          radialSegments: 8,
          seed: 175 + idx,
          namePrefix: `Ref17_Edge_${idx}`,
        });
      });
      return true;
    }

    // =========================================================================
    // #18 — Curly/Wavy Rounded Top + Cool-Slate Shaved Undercut Sides (Row 4 Col 3)
    // =========================================================================
    case 'ref_18_curly_undercut': {
      addUndercutTemplePanels(slot, mats.hairUndercut, (absT) => {
        return THREE.MathUtils.lerp(0.202, 0.178, THREE.MathUtils.clamp((absT - 0.88) / 1.1, 0, 1));
      });
      // Airy layered curly wavy crown above the undercut built entirely from fine C-curl strands (zero blobs!)
      const curlyRow = [-0.90, -0.66, -0.44, -0.22, 0.0, 0.22, 0.44, 0.66, 0.90];
      curlyRow.forEach((th, idx) => {
        const yRim = 0.208 + Math.pow(Math.abs(th), 1.4) * 0.006 + (idx % 2) * 0.004;
        addCurlyStrandCluster(slot, mats.hair, {
          center: surf(th, yRim, 0.002),
          normal: sampleOutNormal(th, yRim),
          radius: 0.019,
          strandCount: 4,
          strandWidth: 0.0038,
          strandThick: 0.0017,
          volume: v,
          seed: 180 + idx,
          namePrefix: `Ref18_RimCurl_${idx}`,
        });
        const yHigh = 0.262 - Math.pow(Math.abs(th), 1.6) * 0.020;
        addCurlyStrandCluster(slot, mats.hair, {
          center: surf(th, yHigh, 0.003),
          normal: sampleOutNormal(th, yHigh),
          radius: 0.022,
          strandCount: 4,
          strandWidth: 0.0040,
          strandThick: 0.0018,
          volume: v,
          seed: 190 + idx,
          namePrefix: `Ref18_CrownCurl_${idx}`,
        });
      });
      [
        { pos: [0, 0.286, -0.010] as [number, number, number], n: [0, 1, 0] as [number, number, number] },
        { pos: [-0.042, 0.282, -0.008] as [number, number, number], n: [-0.35, 0.94, 0] as [number, number, number] },
        { pos: [0.042, 0.282, -0.008] as [number, number, number], n: [0.35, 0.94, 0] as [number, number, number] },
        { pos: [0, 0.278, 0.036] as [number, number, number], n: [0, 0.90, 0.44] as [number, number, number] },
        { pos: [0, 0.276, -0.056] as [number, number, number], n: [0, 0.88, -0.48] as [number, number, number] },
      ].forEach((pt, idx) => {
        addCurlyStrandCluster(slot, mats.hair, {
          center: pt.pos,
          normal: pt.n,
          radius: 0.025,
          strandCount: 5,
          strandWidth: 0.0042,
          strandThick: 0.0019,
          volume: v,
          seed: 200 + idx,
          namePrefix: `Ref18_ApexCurl_${idx}`,
        });
      });
      return true;
    }

    // =========================================================================
    // #19 — Classic Tidy Crew Cut (Cepak Kotak Rapi) (Row 4 Col 4)
    // =========================================================================
    case 'ref_19_classic_crew_square': {
      // Subtle clean slightly-squared crew top volume hugging the crown cleanly
      const crewCols = [-1.05, -0.78, -0.52, -0.26, 0.0, 0.26, 0.52, 0.78, 1.05];
      crewCols.forEach((th, idx) => {
        const cornerLift = Math.exp(-Math.pow((Math.abs(th) - 0.55) / 0.35, 2)) * 0.008;
        addLock(
          slot,
          {
            points: [
              surfBuzz(th * 0.72, 0.282 + cornerLift, -0.002),
              surfBuzz(th * 0.90, 0.246 + cornerLift, 0.0038),
              surfBuzz(th, 0.198, 0.0022),
            ],
            widthStart: 0.020 * v,
            widthMid: 0.021 * v,
            widthEnd: 0.008 * v,
            thickStart: 0.005 * v,
            thickMid: 0.0055 * v,
            thickEnd: 0.0025,
            lengthSegments: 16,
            radialSegments: 12,
            strandCount: 5,
            strandDepth: 0.10,
            faceOutDir: new THREE.Vector3(Math.sin(th), 0.35, Math.cos(th)).normalize(),
            ridgeSharpness: 0.16,
            rootBlend: true,
          },
          mats.hair,
          `Ref19_Crew_${idx}`,
        );
      });
      return true;
    }

    // =========================================================================
    // #20 — Short Buzz + Crisp Micro-Spiky Forehead Line (Row 4 Col 5)
    // =========================================================================
    case 'ref_20_spiky_buzz_fringe': {
      const count = 15;
      for (let i = 0; i < count; i++) {
        const th = THREE.MathUtils.lerp(-0.98, 0.98, i / (count - 1));
        const yTip = 0.181 - Math.pow(Math.abs(th), 1.8) * 0.012 - (i % 2) * 0.0045;
        addLock(
          slot,
          {
            points: [
              surfBuzz(th * 0.92, 0.214, -0.0018),
              surfBuzz(th, 0.197, 0.0022),
              surfBuzz(th, yTip, 0.0012),
            ],
            widthStart: 0.0075 * v,
            widthMid: 0.0062 * v,
            widthEnd: 0.0008,
            thickStart: 0.0028 * v,
            thickMid: 0.0026 * v,
            thickEnd: 0.0007,
            lengthSegments: 12,
            radialSegments: 10,
            strandCount: 3,
            strandDepth: 0.12,
            faceOutDir: new THREE.Vector3(Math.sin(th), 0.12, Math.cos(th)).normalize(),
            ridgeSharpness: 0.30,
            rootBlend: true,
          },
          mats.hair,
          `Ref20_MicroSpike_${i}`,
        );
      }
      return true;
    }

    // =========================================================================
    // #21 — Neat Close-Cropped Widow's Peak / Rounded M-Hairline (Row 5 Col 1)
    // =========================================================================
    case 'ref_21_widow_receding': {
      // HairTopCap already renders the razor-smooth M-shaped widow's peak hairline!
      // Add subtle sleek tapered sideburn wisps hugging the front of each ear cleanly.
      ([-1, 1] as const).forEach((s) => {
        addLock(
          slot,
          {
            points: [
              surfBuzz(s * 1.30, 0.156, -0.001),
              surfBuzz(s * 1.38, 0.132, 0.0018),
              surfBuzz(s * 1.42, 0.112, 0.0008),
            ],
            widthStart: 0.009 * v,
            widthMid: 0.0075 * v,
            widthEnd: 0.0015,
            thickStart: 0.0028 * v,
            thickMid: 0.0026 * v,
            thickEnd: 0.0008,
            lengthSegments: 12,
            radialSegments: 10,
            strandCount: 3,
            strandDepth: 0.10,
            faceOutDir: new THREE.Vector3(s * 0.96, 0.05, 0.25).normalize(),
            ridgeSharpness: 0.20,
            rootBlend: true,
          },
          mats.hair,
          `Ref21_Sideburn_${s > 0 ? 'R' : 'L'}`,
        );
      });
      return true;
    }

    // =========================================================================
    // #22 — Iconic Anime Hero Windswept Spikes (Big Spikes Blasting Right +X!) (Row 5 Col 2)
    // =========================================================================
    case 'ref_22_anime_hero_windswept': {
      // Every iconic windswept hero blade is composed of 5–6 fine slender layered strands with visible mid & tip gaps
      const heroSpikes: Array<{
        pts: [number, number, number][];
        spread: number;
        count: number;
        out: [number, number, number];
      }> = [
        // Massive iconic rightward-sweeping upper tufts (+X)
        { pts: [[-0.034, 0.258, 0.022], [0.024, 0.294, 0.018], [0.088, 0.318, 0.010], [0.148, 0.332, 0.002]], spread: 0.022, count: 6, out: [0.25, 0.65, 0.72] },
        { pts: [[0.016, 0.246, 0.022], [0.086, 0.272, 0.018], [0.152, 0.294, 0.010], [0.208, 0.308, 0.002]], spread: 0.024, count: 6, out: [0.45, 0.48, 0.75] },
        { pts: [[0.052, 0.220, 0.020], [0.114, 0.232, 0.016], [0.166, 0.242, 0.006], [0.204, 0.248, -0.004]], spread: 0.020, count: 5, out: [0.68, 0.28, 0.68] },
        { pts: [[0.076, 0.188, 0.020], [0.124, 0.186, 0.015], [0.158, 0.184, 0.006], [0.184, 0.182, -0.004]], spread: 0.016, count: 5, out: [0.85, 0.15, 0.50] },
        { pts: [[0.084, 0.156, 0.018], [0.118, 0.146, 0.014], [0.144, 0.138, 0.006], [0.164, 0.128, -0.002]], spread: 0.013, count: 4, out: [0.90, 0.08, 0.42] },
        // Balanced sharp counter-tufts on upper-left (-X)
        { pts: [[-0.048, 0.256, 0.020], [-0.086, 0.288, 0.016], [-0.108, 0.312, 0.010], [-0.120, 0.328, 0.004]], spread: 0.018, count: 5, out: [-0.48, 0.62, 0.62] },
        { pts: [[-0.074, 0.228, 0.022], [-0.112, 0.248, 0.018], [-0.138, 0.262, 0.012], [-0.156, 0.270, 0.006]], spread: 0.016, count: 5, out: [-0.75, 0.42, 0.50] },
        { pts: [[-0.090, 0.194, 0.022], [-0.124, 0.188, 0.018], [-0.142, 0.180, 0.012], [-0.154, 0.172, 0.006]], spread: 0.014, count: 4, out: [-0.90, 0.15, 0.40] },
        { pts: [[-0.096, 0.160, 0.020], [-0.120, 0.144, 0.018], [-0.134, 0.130, 0.014], [-0.142, 0.116, 0.008]], spread: 0.012, count: 4, out: [-0.92, 0.06, 0.38] },
      ];
      heroSpikes.forEach((sp, idx) => {
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: sp.pts,
          outDir: sp.out,
          spreadWidth: sp.spread * v,
          spreadDepth: sp.spread * 0.46 * v,
          strandCount: sp.count,
          strandWidth: 0.0044,
          strandThick: 0.0019,
          tipSplay: 0.012,
          midGapFactor: 1.25,
          lengthJitter: 0.20,
          volume: v,
          seed: 220 + idx,
          namePrefix: `Ref22_HeroTuft_${idx}`,
        });
      });

      // Sharp jagged zigzag shonen bangs built from fine 3-strand feathery clusters across forehead
      const zigBangs = [
        { th: -0.92, yEnd: 0.136, spread: 0.011 },
        { th: -0.60, yEnd: 0.142, spread: 0.012 },
        { th: -0.28, yEnd: 0.138, spread: 0.013 },
        { th: 0.04, yEnd: 0.146, spread: 0.013 },
        { th: 0.36, yEnd: 0.140, spread: 0.012 },
        { th: 0.68, yEnd: 0.148, spread: 0.011 },
        { th: 0.98, yEnd: 0.142, spread: 0.010 },
      ];
      zigBangs.forEach((zb, idx) => {
        addFeatheredStrandCluster(slot, mats.hair, {
          spine: [
            surf(zb.th * 0.72, 0.268, -0.003),
            surf(zb.th * 0.90, 0.218, 0.003),
            surf(zb.th, 0.175, 0.005),
            surf(zb.th + (idx % 2 === 0 ? -0.04 : 0.04), zb.yEnd, 0.002),
          ],
          outDir: [Math.sin(zb.th), 0.12, Math.cos(zb.th)],
          spreadWidth: zb.spread * v,
          spreadDepth: 0.004 * v,
          strandCount: 3,
          strandWidth: 0.0042,
          strandThick: 0.0017,
          tipSplay: 0.006,
          midGapFactor: 1.05,
          lengthJitter: 0.14,
          volume: v,
          seed: 235 + idx,
          namePrefix: `Ref22_ZigBang_${idx}`,
        });
      });
      return true;
    }

    // =========================================================================
    // #23 — Neat Schoolboy Soft Side-Sweep with Small Right-Center Notch (Row 5 Col 3)
    // =========================================================================
    case 'ref_23_neat_schoolboy_part': {
      // Smooth left-sweeping side bangs up to the small right-center notch (+0.28)
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref23_Main',
        thetaMin: -1.56,
        thetaMax: 0.26,
        edgeY: (th) => {
          const u = THREE.MathUtils.clamp((th + 1.56) / 1.82, 0, 1);
          return THREE.MathUtils.lerp(0.118, 0.168, Math.pow(u, 0.88));
        },
        sweepAt: () => -0.22,
        baseCount: 10,
        midCount: 8,
        wispCount: 10,
        wispDropMin: 0.0025,
        wispDropMax: 0.006,
      });
      // Right-of-notch neat tuck sweeping down to right ear
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref23_Right',
        thetaMin: 0.36,
        thetaMax: 1.58,
        edgeY: (th) => THREE.MathUtils.lerp(0.168, 0.116, (th - 0.36) / 1.22),
        sweepAt: () => 0.18,
        baseCount: 6,
        midCount: 5,
        wispCount: 6,
        wispDropMin: 0.0025,
        wispDropMax: 0.0055,
      });
      return true;
    }

    // =========================================================================
    // #24 — Long Straight Center Curtain (Panjang Belah Tengah) (Row 5 Col 4)
    // =========================================================================
    case 'ref_24_long_curtain_hime': {
      // Two thick straight vertical face-framing curtains parting cleanly around a rectangular open center face
      ([-1, 1] as const).forEach((s) => {
        // Forehead corner bridge (high horizontal top of open center rectangle)
        addLock(
          slot,
          {
            points: [
              surf(s * 0.04, 0.278, -0.003),
              surf(s * 0.22, 0.222, 0.001),
              surf(s * 0.42, 0.186, 0.002),
            ],
            widthStart: 0.018 * v,
            widthMid: 0.020 * v,
            widthEnd: 0.008 * v,
            thickStart: 0.004 * v,
            thickMid: 0.0045 * v,
            thickEnd: 0.002,
            lengthSegments: 16,
            radialSegments: 12,
            strandCount: 5,
            strandDepth: 0.14,
            faceOutDir: new THREE.Vector3(s * 0.28, 0.15, 0.95).normalize(),
            ridgeSharpness: 0.18,
            rootBlend: true,
          },
          mats.hair,
          `Ref24_Bridge_${s > 0 ? 'R' : 'L'}`,
        );

        // Straight long layered vertical curtains dropping past chin down to y = -0.020
        const strands = [
          { th: 0.46, xOff: 0.004, yEnd: -0.018, w: 0.022, thk: 0.008, r: 0.003 },
          { th: 0.74, xOff: 0.008, yEnd: -0.012, w: 0.025, thk: 0.009, r: 0.004 },
          { th: 1.06, xOff: 0.010, yEnd: -0.004, w: 0.026, thk: 0.009, r: 0.004 },
          { th: 1.40, xOff: 0.008, yEnd: 0.010, w: 0.024, thk: 0.009, r: 0.003 },
          // Feathered sharp bottom wispy tips
          { th: 0.56, xOff: 0.002, yEnd: -0.028, w: 0.009, thk: 0.004, r: 0.006 },
          { th: 0.88, xOff: 0.012, yEnd: -0.022, w: 0.009, thk: 0.004, r: 0.006 },
        ];
        strands.forEach((st, idx) => {
          const p0 = surf(s * (st.th * 0.48), 0.278, -0.003);
          const p1 = surf(s * (st.th * 0.84), 0.222, st.r);
          const p2 = surf(s * st.th, 0.142, st.r + 0.008);
          const xBase = p2[0] + s * st.xOff;
          const zBase = p2[2];
          addLock(
            slot,
            {
              points: [
                p0,
                p1,
                p2,
                [xBase, 0.062, zBase - 0.004],
                [xBase - s * 0.006, st.yEnd, zBase - 0.008],
              ],
              widthStart: st.w * 0.82 * v,
              widthMid: st.w * v,
              widthEnd: 0.0014,
              thickStart: st.thk * 0.65 * v,
              thickMid: st.thk * v,
              thickEnd: 0.0010,
              lengthSegments: 26,
              radialSegments: 14,
              strandCount: 5,
              strandDepth: 0.16,
              faceOutDir: new THREE.Vector3(Math.sin(s * st.th), 0.05, Math.cos(s * st.th)).normalize(),
              ridgeSharpness: 0.22,
              rootBlend: true,
            },
            mats.hair,
            `Ref24_Curtain_${s > 0 ? 'R' : 'L'}_${idx}`,
          );
        });
      });
      return true;
    }

    // =========================================================================
    // #25 — Messy Shaggy Anime + Twin Crossed Ahoge Antennas (Row 5 Col 5)
    // =========================================================================
    case 'ref_25_messy_ahoge_shaggy': {
      // Twin iconic crossed curved ahoge antennas (each made of 2 fine paired wisps)
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [0.0, 0.284, 0.004],
          [-0.018, 0.326, 0.010],
          [-0.052, 0.344, 0.014],
          [-0.082, 0.332, 0.016],
        ],
        outDir: [0, 0.2, 1],
        spreadWidth: 0.0045 * v,
        spreadDepth: 0.002 * v,
        strandCount: 3,
        strandWidth: 0.0030,
        strandThick: 0.0016,
        tipSplay: 0.006,
        midGapFactor: 0.85,
        lengthJitter: 0.16,
        volume: v,
        seed: 250,
        namePrefix: 'Ref25_Ahoge_L',
      });
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [0.004, 0.284, 0.002],
          [0.022, 0.328, 0.008],
          [0.054, 0.342, 0.012],
          [0.076, 0.326, 0.014],
        ],
        outDir: [0, 0.2, 1],
        spreadWidth: 0.0042 * v,
        spreadDepth: 0.002 * v,
        strandCount: 3,
        strandWidth: 0.0028,
        strandThick: 0.0015,
        tipSplay: 0.006,
        midGapFactor: 0.85,
        lengthJitter: 0.16,
        volume: v,
        seed: 251,
        namePrefix: 'Ref25_Ahoge_R',
      });

      // Flared messy horizontal shaggy side tufts sculpted from fine 4-strand wispy clusters
      ([-1, 1] as const).forEach((s) => {
        [
          { y0: 0.242, y1: 0.224, x2: 0.150, y2: 0.212, x3: 0.172, y3: 0.198, spread: 0.014 },
          { y0: 0.208, y1: 0.184, x2: 0.148, y2: 0.160, x3: 0.170, y3: 0.144, spread: 0.013 },
          { y0: 0.170, y1: 0.142, x2: 0.138, y2: 0.116, x3: 0.156, y3: 0.096, spread: 0.011 },
        ].forEach((tf, idx) => {
          addFeatheredStrandCluster(slot, mats.hair, {
            spine: [
              [s * 0.088, tf.y0, 0.010],
              [s * 0.114, tf.y1, 0.014],
              [s * tf.x2, tf.y2, 0.014],
              [s * tf.x3, tf.y3, 0.006],
            ],
            outDir: [s * 0.78, 0.15, 0.60],
            spreadWidth: tf.spread * v,
            spreadDepth: tf.spread * 0.45 * v,
            strandCount: 4,
            strandWidth: 0.0038,
            strandThick: 0.0016,
            tipSplay: 0.009,
            midGapFactor: 1.2,
            lengthJitter: 0.20,
            volume: v,
            seed: 255 + idx + (s > 0 ? 10 : 0),
            namePrefix: `Ref25_SideTuft_${s > 0 ? 'R' : 'L'}_${idx}`,
          });
        });
      });

      // Lively V-pointed shaggy layered bangs across the forehead
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref25_Bangs',
        thetaMin: -1.42,
        thetaMax: 1.42,
        edgeY: (th) => 0.144 - Math.exp(-Math.pow(th / 0.22, 2)) * 0.014 - Math.pow(Math.abs(th) / 1.42, 2) * 0.022,
        sweepAt: (th) => Math.sin(th * 3.0) * 0.12,
        baseCount: 10,
        midCount: 9,
        wispCount: 14,
        wispDropMin: 0.006,
        wispDropMax: 0.016,
        rBoost: 0.003,
      });
      return true;
    }

    // =========================================================================
    // #26 — Crisp Straight Blunt Bowl Fringe + Slender Ear-Framing Locks (Row 6 Col 1)
    // =========================================================================
    case 'ref_26_blunt_bowl_bob': {
      // Crisp straight horizontal fringe made of 3 thin stacked layers + ultra-fine wispy edge (zero helmet!)
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref26_Fringe',
        thetaMin: -1.32,
        thetaMax: 1.32,
        edgeY: (th) => 0.144 - Math.pow(Math.abs(th) / 1.32, 3.0) * 0.008,
        sweepAt: (th) => th * 0.12,
        baseCount: 11,
        midCount: 10,
        wispCount: 14,
        wispDropMin: 0.002,
        wispDropMax: 0.0045,
      });
      // Slender cheek-hugging framing strands curving neatly past both ears (exact Row 6 Col 1 detail!)
      ([-1, 1] as const).forEach((s) => {
        addLock(
          slot,
          {
            points: [
              surf(s * 1.15, 0.232, -0.002),
              surf(s * 1.24, 0.165, 0.004),
              [s * 0.124, 0.112, 0.016],
              [s * 0.114, 0.068, 0.012],
            ],
            widthStart: 0.013 * v,
            widthMid: 0.011 * v,
            widthEnd: 0.0018,
            thickStart: 0.0045 * v,
            thickMid: 0.0045 * v,
            thickEnd: 0.0012,
            lengthSegments: 18,
            radialSegments: 12,
            strandCount: 4,
            strandDepth: 0.14,
            faceOutDir: new THREE.Vector3(s * 0.90, 0.06, 0.42).normalize(),
            ridgeSharpness: 0.22,
            rootBlend: true,
          },
          mats.hair,
          `Ref26_SideFrame_${s > 0 ? 'R' : 'L'}`,
        );
      });
      return true;
    }

    // =========================================================================
    // #28 — Fluffy Cat-Ear Hair Tufts + Flared Cheek Fluff (Row 6 Col 3)
    // =========================================================================
    case 'ref_28_cat_ear_fluffy': {
      // Fluffy hair cat-ears sculpted from 3 layered fine-strand clusters per ear (14 slender strands each!)
      // Visible air gaps ("rongga helai") through the mid-ear and delicate split feathery tips — zero solid horns!
      ([-1, 1] as const).forEach((s) => {
        const earClusters: Array<{
          pts: [number, number, number][];
          spread: number;
          depth: number;
          count: number;
          out: [number, number, number];
        }> = [
          // Main central fluffy cat-ear peak bundle
          {
            pts: [
              [s * 0.054, 0.246, 0.012],
              [s * 0.074, 0.284, 0.010],
              [s * 0.096, 0.324, 0.006],
              [s * 0.112, 0.362, 0.001],
            ],
            spread: 0.020,
            depth: 0.010,
            count: 6,
            out: [s * 0.30, 0.25, 0.92],
          },
          // Inner rising strands curving cleanly from crown center into the ear tip
          {
            pts: [
              [s * 0.036, 0.262, 0.018],
              [s * 0.056, 0.296, 0.016],
              [s * 0.082, 0.328, 0.012],
              [s * 0.104, 0.354, 0.007],
            ],
            spread: 0.013,
            depth: 0.006,
            count: 4,
            out: [s * 0.18, 0.35, 0.92],
          },
          // Outer rear-flank strands framing the outer cat-ear curve with airy feathered wisps
          {
            pts: [
              [s * 0.076, 0.236, 0.000],
              [s * 0.098, 0.274, -0.002],
              [s * 0.112, 0.314, -0.005],
              [s * 0.116, 0.348, -0.007],
            ],
            spread: 0.014,
            depth: 0.007,
            count: 4,
            out: [s * 0.62, 0.30, -0.72],
          },
        ];
        earClusters.forEach((ec, idx) => {
          addFeatheredStrandCluster(slot, mats.hair, {
            spine: ec.pts,
            outDir: ec.out,
            spreadWidth: ec.spread * v,
            spreadDepth: ec.depth * v,
            strandCount: ec.count,
            strandWidth: 0.0040,
            strandThick: 0.0018,
            tipSplay: 0.009,
            midGapFactor: 1.2,
            lengthJitter: 0.18,
            volume: v,
            seed: 280 + idx + (s > 0 ? 10 : 0),
            namePrefix: `Ref28_CatEar_${s > 0 ? 'R' : 'L'}_${idx}`,
          });
        });

        // Fluffy flared cheek-side tufts built from fine 4-strand feathered clusters
        [
          { y0: 0.205, y1: 0.172, x2: 0.140, y2: 0.140, x3: 0.156, y3: 0.116, spread: 0.013 },
          { y0: 0.176, y1: 0.142, x2: 0.134, y2: 0.104, x3: 0.146, y3: 0.076, spread: 0.012 },
          { y0: 0.152, y1: 0.116, x2: 0.122, y2: 0.082, x3: 0.118, y3: 0.056, spread: 0.010 },
        ].forEach((cf, idx) => {
          addFeatheredStrandCluster(slot, mats.hair, {
            spine: [
              [s * 0.094, cf.y0, 0.014],
              [s * 0.116, cf.y1, 0.020],
              [s * cf.x2, cf.y2, 0.020],
              [s * cf.x3, cf.y3, 0.012],
            ],
            outDir: [s * 0.82, 0.10, 0.56],
            spreadWidth: cf.spread * v,
            spreadDepth: cf.spread * 0.45 * v,
            strandCount: 4,
            strandWidth: 0.0038,
            strandThick: 0.0016,
            tipSplay: 0.008,
            midGapFactor: 1.15,
            lengthJitter: 0.18,
            volume: v,
            seed: 295 + idx + (s > 0 ? 10 : 0),
            namePrefix: `Ref28_CheekFluff_${s > 0 ? 'R' : 'L'}_${idx}`,
          });
        });
      });

      // Soft jagged playful layered bangs framing forehead
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref28_Bangs',
        thetaMin: -1.28,
        thetaMax: 1.28,
        edgeY: (th) => 0.142 - Math.abs(Math.sin(th * 4.5)) * 0.008,
        sweepAt: (th) => th * 0.15,
        baseCount: 10,
        midCount: 9,
        wispCount: 12,
        wispDropMin: 0.005,
        wispDropMax: 0.014,
        rBoost: 0.0025,
      });
      return true;
    }

    // =========================================================================
    // #29 — Smooth A-Line Center-Parted Bob (Bob Belah A-Line) (Row 6 Col 4)
    // =========================================================================
    case 'ref_29_a_line_center_bob': {
      ([-1, 1] as const).forEach((s) => {
        // Crisp inverted-V parting (/\) sloping smoothly outward past cheeks and curling gently inward at jawline
        const bobLocks = [
          { th0: 0.03, th1: 0.26, th2: 0.62, xMid: 0.118, xEnd: 0.096, yEnd: 0.036, zEnd: 0.054, w: 0.022, th: 0.008, r: 0.001 },
          { th0: 0.10, th1: 0.48, th2: 0.88, xMid: 0.138, xEnd: 0.118, yEnd: 0.034, zEnd: 0.032, w: 0.025, th: 0.009, r: 0.002 },
          { th0: 0.24, th1: 0.78, th2: 1.18, xMid: 0.148, xEnd: 0.128, yEnd: 0.036, zEnd: 0.002, w: 0.026, th: 0.009, r: 0.002 },
          { th0: 0.48, th1: 1.12, th2: 1.48, xMid: 0.144, xEnd: 0.124, yEnd: 0.042, zEnd: -0.028, w: 0.024, th: 0.009, r: 0.001 },
          // Thin staggered outer overlay ribbons + feathered inward-curving chin tips
          { th0: 0.06, th1: 0.38, th2: 0.75, xMid: 0.132, xEnd: 0.106, yEnd: 0.032, zEnd: 0.044, w: 0.012, th: 0.004, r: 0.004 },
          { th0: 0.18, th1: 0.64, th2: 1.04, xMid: 0.146, xEnd: 0.122, yEnd: 0.034, zEnd: 0.016, w: 0.011, th: 0.004, r: 0.004 },
        ];
        bobLocks.forEach((bl, idx) => {
          addLock(
            slot,
            {
              points: [
                surf(s * bl.th0, 0.280, -0.003),
                surf(s * bl.th1, 0.224, bl.r),
                surf(s * bl.th2, 0.146, bl.r + 0.012),
                [s * bl.xMid, 0.078, bl.zEnd + 0.008],
                [s * bl.xEnd, bl.yEnd, bl.zEnd],
              ],
              widthStart: bl.w * 0.85 * v,
              widthMid: bl.w * v,
              widthEnd: 0.0032 * v,
              thickStart: bl.th * 0.65 * v,
              thickMid: bl.th * v,
              thickEnd: 0.0018,
              lengthSegments: 24,
              radialSegments: 14,
              strandCount: 5,
              strandDepth: 0.16,
              faceOutDir: new THREE.Vector3(Math.sin(s * bl.th2), 0.08, Math.cos(s * bl.th2)).normalize(),
              ridgeSharpness: 0.20,
              rootBlend: true,
            },
            mats.hair,
            `Ref29_Bob_${s > 0 ? 'R' : 'L'}_${idx}`,
          );
        });
      });
      return true;
    }

    // =========================================================================
    // #30 — Hime Blunt Bangs + Sleek Straight Cheek Locks (Row 6 Col 5)
    // =========================================================================
    case 'ref_30_hime_blunt_bob': {
      // Crisp high straight Hime fringe across center forehead (built from 3 thin stacked layers + micro-notched wisps!)
      addThinStackedCurtain(slot, mats.hair, v, surf, {
        prefix: 'Ref30_Fringe',
        thetaMin: -0.76,
        thetaMax: 0.76,
        edgeY: () => 0.156,
        sweepAt: (th) => th * 0.08,
        baseCount: 8,
        midCount: 7,
        wispCount: 10,
        wispDropMin: 0.002,
        wispDropMax: 0.005,
      });

      // Sleek thick straight chin-length Hime face-framing side curtains hugging both cheeks!
      ([-1, 1] as const).forEach((s) => {
        const himeSides = [
          { th: 0.86, yEnd: 0.032, w: 0.022, thk: 0.008, r: 0.003 },
          { th: 1.14, yEnd: 0.036, w: 0.024, thk: 0.009, r: 0.004 },
          { th: 1.44, yEnd: 0.044, w: 0.022, thk: 0.008, r: 0.003 },
          // Thin layered overlay & delicate tapered inner edge wisp
          { th: 0.98, yEnd: 0.028, w: 0.011, thk: 0.004, r: 0.006 },
          { th: 0.80, yEnd: 0.034, w: 0.007, thk: 0.003, r: 0.005 },
        ];
        himeSides.forEach((hs, idx) => {
          const p0 = surf(s * (hs.th * 0.65), 0.278, -0.003);
          const p1 = surf(s * (hs.th * 0.88), 0.220, hs.r);
          const p2 = surf(s * hs.th, 0.145, hs.r + 0.007);
          const xLock = p2[0];
          const zLock = p2[2];
          addLock(
            slot,
            {
              points: [
                p0,
                p1,
                p2,
                [xLock, 0.084, zLock - 0.002],
                [xLock - s * 0.008, hs.yEnd, zLock - 0.006],
              ],
              widthStart: hs.w * 0.85 * v,
              widthMid: hs.w * v,
              widthEnd: 0.003 * v,
              thickStart: hs.thk * 0.65 * v,
              thickMid: hs.thk * v,
              thickEnd: 0.0016,
              lengthSegments: 24,
              radialSegments: 14,
              strandCount: 5,
              strandDepth: 0.16,
              faceOutDir: new THREE.Vector3(Math.sin(s * hs.th), 0.06, Math.cos(s * hs.th)).normalize(),
              ridgeSharpness: 0.20,
              rootBlend: true,
            },
            mats.hair,
            `Ref30_HimeSide_${s > 0 ? 'R' : 'L'}_${idx}`,
          );
        });
      });
      return true;
    }

    case 'ref_31_asym_swept_spikes': {
      buildRef31AsymSweptSpikes(slot, hair, mats);
      return true;
    }

    default:
      return (
        buildRef32To39FrontHair(slot, hair, mats) ||
        buildRef40To52FrontHair(slot, hair, mats) ||
        buildRef53To73FrontHair(slot, hair, mats) ||
        buildRef74To94FrontHair(slot, hair, mats) ||
        buildRef95To115FrontHair(slot, hair, mats)
      );
  }
}
