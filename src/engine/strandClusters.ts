import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSculptedHairLock, HairLockOptions } from './geometryUtils';

function emitMergedHairCluster(
  parent: THREE.Group,
  geometries: THREE.BufferGeometry[],
  mat: THREE.Material,
  name: string,
): THREE.Mesh | null {
  if (geometries.length === 0) return null;
  const merged = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries, false);
  if (geometries.length > 1) {
    for (const g of geometries) g.dispose();
  }
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildLockGeometry(opts: HairLockOptions): THREE.BufferGeometry {
  return createSculptedHairLock(opts);
}

export interface FeatheredClusterOptions {
  /** Base spine curve from scalp root -> mid sweep -> apex/tip (3 or more control points) */
  spine: [number, number, number][];
  /** Reference outward direction for the primary face of the cluster */
  outDir: [number, number, number];
  /** Total lateral half-spread across the cluster base */
  spreadWidth: number;
  /** Depth/radial tier separation between inner and outer stacked strand layers */
  spreadDepth?: number;
  /** Target front-layer strand density hint (default 5) */
  strandCount?: number;
  /** Minimum half-width hint for individual stacked hair strands (default 0.0052) */
  strandWidth?: number;
  /** Minimum half-thickness hint for individual stacked hair strands (default 0.0022) */
  strandThick?: number;
  /** Subtle outer flank tip feathering scale (default 0.0085; kept tight so tips stay unified!) */
  tipSplay?: number;
  /** Mid-body sculptural fullness multiplier (default 1.0) */
  midGapFactor?: number;
  /** Subtle length staggering across stacked strands so the horn tip reads as layered hair (default 0.16) */
  lengthJitter?: number;
  /** Hair volume multiplier */
  volume?: number;
  /** Length segments per stacked strand (default 11) */
  lengthSegments?: number;
  /** Radial segments per stacked strand (default 7) */
  radialSegments?: number;
  /** Seamlessly embed root base into scalp cap (default true) */
  rootBlend?: boolean;
  /** Deterministic phase seed so neighboring clusters vary naturally */
  seed?: number;
  /** Name prefix for merged cluster mesh */
  namePrefix: string;
}

/**
 * Sculpts a bold, full-volume hair horn, spike, crest, or mound by tightly packing and stacking
 * multiple overlapping layers of hair strands pressed together ("tumpukan-tumpukan helai rambut
 * yang mepet jadi satu membentuk himpunan gundukan").
 *
 * Unlike sparse wispy twigs or smooth plastic cones, 3 tightly nested layers (Front, Core, Back)
 * plus optional outer shoulder tapers converge cleanly to a sharp horn apex with zero hollow
 * see-through gaps while preserving crisp strand ribs, seams, and layered hair tips.
 */
export function addFeatheredStrandCluster(
  parent: THREE.Group,
  mat: THREE.Material,
  opts: FeatheredClusterOptions,
): void {
  const {
    spine,
    outDir,
    spreadWidth,
    spreadDepth = spreadWidth * 0.48,
    strandCount = 5,
    strandWidth = 0.0052,
    strandThick = 0.0022,
    tipSplay = 0.0085,
    midGapFactor = 1.0,
    lengthJitter = 0.16,
    volume = 1.0,
    lengthSegments = 11,
    radialSegments = 7,
    rootBlend = true,
    seed = 0,
    namePrefix,
  } = opts;

  if (spine.length < 2) return;

  const vecs = spine.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const baseCurve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.5);
  const curveLen = Math.max(0.015, baseCurve.getLength());
  const outRef = new THREE.Vector3(outDir[0], outDir[1], outDir[2]);
  if (outRef.lengthSq() < 1e-6) outRef.set(0, 0.3, 1);
  outRef.normalize();

  const isMicro = spreadWidth < 0.011 * Math.max(0.85, volume);
  const segLen = isMicro ? Math.min(lengthSegments, 8) : Math.min(lengthSegments, 11);
  const segRad = isMicro ? Math.min(radialSegments, 6) : Math.min(radialSegments, 7);
  const sampleCount = Math.max(5, spine.length + 1);

  // Generous bold horn/mound base dimensions so silhouette stays dramatic and full ("tetep besar-besar")
  const baseHalfW = spreadWidth * 1.12;
  const baseHalfD = Math.max(spreadDepth * 1.12, spreadWidth * 0.48);

  const frontCount = isMicro
    ? Math.max(4, Math.min(5, strandCount + 1))
    : Math.max(5, Math.min(8, strandCount + 1));
  const coreCount = Math.max(3, frontCount - 1);
  const backCount = isMicro ? 0 : Math.max(3, frontCount - 2);

  // Auto-size strand cross-section so adjacent stacked strands press tightly together ("mepet")
  // with crisp carved hair-seam valleys and zero hollow gaps!
  const frontSpan = baseHalfW * 1.72;
  const laneSpacing = frontSpan / Math.max(1, frontCount - 1);
  const packedW = Math.max(strandWidth * 1.32 * volume, laneSpacing * 0.76);
  const packedT = Math.max(strandThick * 1.48 * volume, packedW * 0.54);

  // Gentle micro-feathering on outer flanking strands only (keeps tips united into a crisp horn!)
  const maxMicroPeel = Math.min(tipSplay * 0.26, 0.0032);
  const rootEmbed = rootBlend ? Math.min(0.0075, curveLen * 0.10) : 0;

  // Build stacked layer descriptors: Front sculpted layer, dense Core bulk layer, Back wrap layer
  interface StackLayer {
    id: number;
    count: number;
    widthScale: number;
    zOffset: number;
    wMul: number;
    tMul: number;
    lenBonus: number;
    staggerHalf: boolean;
  }

  const layers: StackLayer[] = [
    // Front primary stacked hair strands (highly visible carved ridges pressed tightly side-by-side)
    {
      id: 0,
      count: frontCount,
      widthScale: 0.86,
      zOffset: baseHalfD * 0.44,
      wMul: 1.0,
      tMul: 1.0,
      lenBonus: 0.0,
      staggerHalf: false,
    },
    // Inner core bulk strands nested directly behind the front seams (eliminates all hollow gaps!)
    {
      id: 1,
      count: coreCount,
      widthScale: 0.74,
      zOffset: 0.0,
      wMul: 1.14,
      tMul: 1.24,
      lenBonus: 0.035,
      staggerHalf: true,
    },
  ];

  if (backCount > 0) {
    // Rear stacked strands completing a full 3D rounded horn/mound from side & rear angles
    layers.push({
      id: 2,
      count: backCount,
      widthScale: 0.72,
      zOffset: -baseHalfD * 0.44,
      wMul: 1.04,
      tMul: 1.04,
      lenBonus: -0.02,
      staggerHalf: false,
    });
  }

  const geometries: THREE.BufferGeometry[] = [];
  const startTan = baseCurve.getTangent(0).normalize();
  const midTan = baseCurve.getTangent(0.5).normalize();
  const approxSide = new THREE.Vector3().crossVectors(outRef, midTan);
  if (approxSide.lengthSq() > 1e-5) approxSide.normalize();

  const emitStackedStrand = (
    lane: number,
    zBase: number,
    layerWidthScale: number,
    wMul: number,
    tMul: number,
    lenScale: number,
    ribStep: number,
    peelAmt: number,
    randA: number,
  ) => {
    const absL = Math.abs(lane);
    const clampedLen = THREE.MathUtils.clamp(lenScale, 0.56, 1.05);

    // Sculpted horn cross-section per strand: plump base & lower-mid tapering smoothly to a pointed tip
    const heroScale = 1.0 - absL * 0.14;
    const wStart = packedW * 1.16 * wMul * heroScale;
    const wMid = packedW * 1.04 * wMul * heroScale;
    const thStart = packedT * 1.12 * tMul * heroScale;
    const thMid = packedT * 1.02 * tMul * heroScale;

    const pts: [number, number, number][] = [];
    for (let s = 0; s < sampleCount; s++) {
      const u = s / (sampleCount - 1);
      const tSample = Math.min(1.0, u * clampedLen);
      const p = baseCurve.getPoint(tSample);
      const tan = baseCurve.getTangent(tSample).normalize();

      if (u * clampedLen > 1.0) {
        const extra = (u * clampedLen - 1.0) * curveLen;
        p.addScaledVector(tan, extra);
      }

      // Bury root slightly along -tangent so wide stacked bases merge seamlessly into the scalp cap
      if (s === 0 && rootEmbed > 0) {
        p.addScaledVector(startTan, -rootEmbed);
      }

      const side = new THREE.Vector3().crossVectors(outRef, tan);
      if (side.lengthSq() < 1e-5) side.set(1, 0, 0).cross(tan);
      side.normalize();
      const norm = new THREE.Vector3().crossVectors(tan, side).normalize();

      // Unified horn/mound envelope: full generous base & belly tapering tightly to the apex point!
      // Slight rounded belly around mid-lower section (controlled by midGapFactor) gives sculpted volume.
      const bellyBoost = Math.sin(u * Math.PI) * 0.10 * Math.min(1.3, midGapFactor);
      const taperLat = Math.pow(1 - u, 0.80) + bellyBoost * (1 - u * 0.7);
      const taperDepth = Math.pow(1 - u, 0.84) + bellyBoost * 0.55;

      // Cross-sectional dome crowning: outer lanes curve subtly backward to form a rounded 3D horn mound
      const domeArch = (1 - absL * absL * 0.42);
      const latOffset =
        lane * baseHalfW * layerWidthScale * (0.05 + 0.95 * taperLat) +
        Math.pow(u, 2.35) * lane * peelAmt +
        Math.sin(u * Math.PI) * (randA - 0.5) * packedW * 0.22;

      const normOffset =
        zBase * domeArch * (0.10 + 0.90 * taperDepth) +
        ribStep * (0.28 + Math.sin(u * Math.PI) * 0.72) -
        (s === 0 && rootEmbed > 0 ? packedT * 0.25 : 0);

      p.addScaledVector(side, latOffset).addScaledVector(norm, normOffset);
      pts.push([p.x, p.y, p.z]);
    }

    // Subtle fan in strand facing normal so each stacked lock catches distinct specular highlights
    const strandOut = outRef.clone();
    if (approxSide.lengthSq() > 1e-5) {
      strandOut.addScaledVector(approxSide, lane * 0.34).normalize();
    }

    geometries.push(
      buildLockGeometry({
        points: pts,
        widthStart: wStart,
        widthMid: wMid,
        widthEnd: 0.00055,
        thickStart: thStart,
        thickMid: thMid,
        thickEnd: 0.0005,
        lengthSegments: segLen,
        radialSegments: segRad,
        strandCount: 3,
        strandDepth: 0.17,
        faceOutDir: strandOut,
        ridgeSharpness: 0.34,
        rootBlend: false,
      }),
    );
  };

  // Emit the tightly stacked layers
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      let lane: number;
      if (layer.count === 1) {
        lane = 0;
      } else if (layer.staggerHalf) {
        // Place neatly in the valleys between the front-layer strands
        const raw = (i + 0.5) / layer.count;
        lane = (raw * 2 - 1) * 0.94;
      } else {
        lane = (i / (layer.count - 1)) * 2 - 1;
      }

      const absL = Math.abs(lane);
      const h1 = Math.sin(seed * 12.9898 + layer.id * 31.7 + i * 78.233) * 43758.5453;
      const randA = h1 - Math.floor(h1);
      const h2 = Math.sin(seed * 37.719 + layer.id * 19.3 + i * 41.123) * 19341.213;
      const randB = h2 - Math.floor(h2);

      // Center hero strands converge tightly at the full horn apex; flanking strands step down like shingled feathers
      const flankStep = absL * absL * (0.14 + lengthJitter * 0.42);
      const layerRipple = (i % 2 === 1 ? -0.038 : 0.015) * (0.6 + lengthJitter);
      const lenScale = 1.0 + layer.lenBonus - flankStep + layerRipple + (randA - 0.5) * 0.05;

      // Tiny alternating normal micro-step makes every tightly-packed strand clearly readable as an individual lock!
      const ribStep =
        (i % 2 === 0 ? 1 : -0.65) * packedT * 0.34 * (layer.id === 1 ? 0.5 : 1.0) +
        (randB - 0.5) * packedT * 0.16;

      // Outer strands peel just slightly along the horn edge; inner hero strands stay locked tight at the tip
      const peelAmt = absL > 0.55 ? maxMicroPeel * (0.55 + absL * 0.45) : maxMicroPeel * 0.18;

      emitStackedStrand(
        lane,
        layer.zOffset,
        layer.widthScale,
        layer.wMul * (0.94 + randA * 0.12),
        layer.tMul * (0.94 + randB * 0.12),
        lenScale,
        ribStep,
        peelAmt,
        randA,
      );
    }
  }

  // For bold horns/spikes, add 2 delicate shingled shoulder taper locks hugging the left & right flanks
  if (!isMicro && spreadWidth >= 0.013) {
    ([-1, 1] as const).forEach((s, idx) => {
      const h = Math.sin(seed * 51.3 + idx * 91.7) * 43758.5453;
      const rnd = h - Math.floor(h);
      emitStackedStrand(
        s * 0.98,
        baseHalfD * 0.12,
        0.96,
        0.84,
        0.86,
        0.66 + rnd * 0.12,
        packedT * 0.20,
        maxMicroPeel * 1.15,
        rnd,
      );
    });
  }

  emitMergedHairCluster(parent, geometries, mat, namePrefix);
}

export interface CurlyClusterOptions {
  /** Center position of the curl cluster on or just outside the scalp */
  center: [number, number, number];
  /** Outward surface normal from the head at this curl cluster */
  normal: [number, number, number];
  /** Tangent sweep direction along which the curls flow */
  flowDir?: [number, number, number];
  /** Overall radius/size of the curl cluster */
  radius: number;
  /** Density hint for outer curl strands in this mound (default 5) */
  strandCount?: number;
  /** Minimum individual strand width hint (default 0.0044) */
  strandWidth?: number;
  /** Minimum individual strand thickness hint (default 0.0020) */
  strandThick?: number;
  /** Hair volume multiplier */
  volume?: number;
  /** Seed for organic curl phase variety */
  seed?: number;
  /** Name prefix */
  namePrefix: string;
}

/**
 * Sculpts a dense, plump curly hair mound ("himpunan gundukan keriting") by tightly packing
 * two concentric overlapping rings of arching C-curl hair strands pressed together ("mepet jadi satu"),
 * giving lush rounded volume with visible stacked curling locks and zero hollow see-through gaps.
 */
export function addCurlyStrandCluster(
  parent: THREE.Group,
  mat: THREE.Material,
  opts: CurlyClusterOptions,
): void {
  const {
    center,
    normal,
    flowDir,
    radius,
    strandCount = 5,
    strandWidth = 0.0044,
    strandThick = 0.0020,
    volume = 1.0,
    seed = 0,
    namePrefix,
  } = opts;

  const cVec = new THREE.Vector3(center[0], center[1], center[2]);
  const nVec = new THREE.Vector3(normal[0], normal[1], normal[2]);
  if (nVec.lengthSq() < 1e-6) nVec.set(0, 1, 0);
  nVec.normalize();

  const refAxis = flowDir
    ? new THREE.Vector3(flowDir[0], flowDir[1], flowDir[2])
    : Math.abs(nVec.y) < 0.85
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(refAxis, nVec);
  if (t1.lengthSq() < 1e-5) t1.set(1, 0, 0).cross(nVec);
  t1.normalize();
  const t2 = new THREE.Vector3().crossVectors(nVec, t1).normalize();

  const geometries: THREE.BufferGeometry[] = [];
  const rBase = radius * volume;

  // Inner dense mound core (4-5 plump arching curl locks bridging tightly over the mound apex)
  // + Outer shingled curl ring (7-9 overlapping curl locks hugging the mound perimeter)
  const rings = [
    {
      ringId: 0,
      count: Math.max(4, Math.min(5, strandCount)),
      radialScale: 0.78,
      liftScale: 0.96,
      startDist: 0.36,
      w: Math.max(strandWidth * 1.65 * volume, rBase * 0.27),
      th: Math.max(strandThick * 1.55 * volume, rBase * 0.145),
      angleOffset: seed * 1.37,
    },
    {
      ringId: 1,
      count: Math.max(7, Math.min(9, strandCount + 3)),
      radialScale: 1.02,
      liftScale: 0.80,
      startDist: 0.56,
      w: Math.max(strandWidth * 1.48 * volume, rBase * 0.23),
      th: Math.max(strandThick * 1.45 * volume, rBase * 0.125),
      angleOffset: seed * 1.37 + 0.42,
    },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const baseAngle = (i / ring.count) * Math.PI * 2 + ring.angleOffset;
      const h = Math.sin(seed * 23.14 + ring.ringId * 41.3 + i * 57.73) * 43758.5453;
      const rnd = h - Math.floor(h);
      const curlDir = (i + ring.ringId) % 2 === 0 ? 1 : -1;

      const dirA = t1
        .clone()
        .multiplyScalar(Math.cos(baseAngle))
        .addScaledVector(t2, Math.sin(baseAngle));
      const dirB = t1
        .clone()
        .multiplyScalar(Math.cos(baseAngle + curlDir * 1.05))
        .addScaledVector(t2, Math.sin(baseAngle + curlDir * 1.05));

      const r = rBase * ring.radialScale * (0.90 + rnd * 0.20);
      const lift = r * ring.liftScale * (0.92 + (i % 2) * 0.14);

      // Tightly overlapping 5-point C-curl lock rooted inside the dome, arching boldly over the mound,
      // and tucking its curled tip closely against neighboring strands so the mound stays lush & dense!
      const p0 = cVec.clone().addScaledVector(nVec, -r * 0.34).addScaledVector(dirA, -r * ring.startDist);
      const p1 = cVec.clone().addScaledVector(nVec, lift * 0.58).addScaledVector(dirA, -r * 0.12);
      const p2 = cVec
        .clone()
        .addScaledVector(nVec, lift * 0.98)
        .addScaledVector(dirA, r * 0.28)
        .addScaledVector(dirB, r * 0.16);
      const p3 = cVec
        .clone()
        .addScaledVector(nVec, lift * 0.64)
        .addScaledVector(dirA, r * 0.56)
        .addScaledVector(dirB, r * 0.42);
      const p4 = cVec
        .clone()
        .addScaledVector(nVec, lift * 0.18)
        .addScaledVector(dirA, r * 0.48)
        .addScaledVector(dirB, r * 0.62);

      geometries.push(
        buildLockGeometry({
          points: [
            [p0.x, p0.y, p0.z],
            [p1.x, p1.y, p1.z],
            [p2.x, p2.y, p2.z],
            [p3.x, p3.y, p3.z],
            [p4.x, p4.y, p4.z],
          ],
          widthStart: ring.w * 1.08,
          widthMid: ring.w * (0.96 + rnd * 0.16),
          widthEnd: 0.0007,
          thickStart: ring.th * 1.04,
          thickMid: ring.th * (0.96 + rnd * 0.14),
          thickEnd: 0.0006,
          lengthSegments: 10,
          radialSegments: 7,
          strandCount: 3,
          strandDepth: 0.17,
          faceOutDir: nVec.clone().addScaledVector(dirB, 0.30).normalize(),
          ridgeSharpness: 0.30,
          rootBlend: false,
        }),
      );
    }
  }

  emitMergedHairCluster(parent, geometries, mat, namePrefix);
}
