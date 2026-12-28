import * as THREE from 'three';
import { BodyProportions, BodyTypeId, ClothingConfig } from '../types/character';
import { CharacterMaterialSet } from './materials';
import { createContouredTube, createSculptedLoft, disposeGroupGeometries, LoftRing } from './geometryUtils';
import { BASE_METRICS, HumanoidRig } from './skeleton';

function makeMesh(geom: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh {
  const m = new THREE.Mesh(geom, mat);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const DEFAULT_PROPORTIONS: BodyProportions = {
  headSize: 1.0,
  headWidth: 1.0,
  neckLength: 1.0,
  shoulderWidth: 1.0,
  torsoHeight: 1.0,
  waistWidth: 1.0,
  hipWidth: 1.0,
  hipSize: 1.0,
  armLength: 1.0,
  armThickness: 1.0,
  handSize: 1.0,
  thighSize: 1.0,
  calfSize: 1.0,
  legLength: 1.0,
  footSize: 1.0,
};

interface HipSample {
  y: number;
  rx: number;
  rz: number;
  offsetZ: number;
  backBulge: number;
}

const MALE_HIP_PROFILE: HipSample[] = [
  { y: -0.088, rx: 0.084, rz: 0.058, offsetZ: -0.001, backBulge: 0.000 },
  { y: -0.072, rx: 0.112, rz: 0.068, offsetZ: -0.002, backBulge: 0.005 },
  { y: -0.046, rx: 0.118, rz: 0.073, offsetZ: -0.002, backBulge: 0.009 },
  { y: -0.012, rx: 0.118, rz: 0.075, offsetZ: -0.001, backBulge: 0.010 },
  { y: 0.030, rx: 0.114, rz: 0.075, offsetZ: 0.000, backBulge: 0.008 },
  { y: 0.072, rx: 0.109, rz: 0.074, offsetZ: 0.001, backBulge: 0.004 },
  { y: 0.108, rx: 0.105, rz: 0.073, offsetZ: 0.002, backBulge: 0.000 },
  { y: 0.141, rx: 0.098, rz: 0.073, offsetZ: 0.004, backBulge: 0.000 },
  { y: 0.203, rx: 0.101, rz: 0.075, offsetZ: 0.004, backBulge: 0.000 },
];

const FEMALE_HIP_PROFILE: HipSample[] = [
  { y: -0.088, rx: 0.078, rz: 0.056, offsetZ: -0.001, backBulge: 0.000 },
  { y: -0.072, rx: 0.116, rz: 0.070, offsetZ: -0.002, backBulge: 0.006 },
  { y: -0.046, rx: 0.126, rz: 0.076, offsetZ: -0.002, backBulge: 0.012 },
  { y: -0.012, rx: 0.128, rz: 0.079, offsetZ: -0.002, backBulge: 0.015 },
  { y: 0.030, rx: 0.123, rz: 0.077, offsetZ: 0.000, backBulge: 0.012 },
  { y: 0.072, rx: 0.111, rz: 0.074, offsetZ: 0.001, backBulge: 0.006 },
  { y: 0.108, rx: 0.097, rz: 0.070, offsetZ: 0.003, backBulge: 0.000 },
  { y: 0.141, rx: 0.086, rz: 0.065, offsetZ: 0.008, backBulge: 0.000 },
  { y: 0.203, rx: 0.081, rz: 0.064, offsetZ: 0.011, backBulge: 0.000 },
];

function sampleBaseHipProfile(hipsY: number, isMale: boolean): HipSample {
  const prof = isMale ? MALE_HIP_PROFILE : FEMALE_HIP_PROFILE;
  if (hipsY <= prof[0].y) return prof[0];
  const last = prof[prof.length - 1];
  if (hipsY >= last.y) return last;
  for (let i = 0; i < prof.length - 1; i++) {
    const a = prof[i];
    const b = prof[i + 1];
    if (hipsY >= a.y && hipsY <= b.y) {
      const t = (hipsY - a.y) / Math.max(1e-5, b.y - a.y);
      return {
        y: hipsY,
        rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
        rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
        offsetZ: THREE.MathUtils.lerp(a.offsetZ, b.offsetZ, t),
        backBulge: THREE.MathUtils.lerp(a.backBulge, b.backBulge, t),
      };
    }
  }
  return last;
}

interface WindSkirtRing {
  y: number;
  rx: number;
  rz: number;
  offsetZ?: number;
}

interface WindSkirtOptions {
  radSegs?: number;
  pleats?: number;
  pleatAmp?: number;
  windAmp?: number;
  windDriftX?: number;
  windDriftZ?: number;
  hemWaveY?: number;
  phase?: number;
  hipClearance?: { isMale: boolean; minPad?: number };
}

/**
 * Generates an organic wind-swept 3D skirt geometry with soft flowing cloth folds,
 * asymmetric breeze drift, undulating bottom hem wave, optional accordion pleats,
 * and strict pelvis/glute clearance so waist & upper hips never clip through the fabric.
 * Stores base vertex positions + per-vertex flow factor in `geometry.userData`
 * so the viewport loop can softly animate live wind flutter without rebuilding geometry!
 */
function createWindSkirtGeometry(
  rings: WindSkirtRing[],
  opts: WindSkirtOptions = {},
): THREE.BufferGeometry {
  const {
    radSegs = 88,
    pleats = 0,
    pleatAmp = 0.0,
    windAmp = 0.022,
    windDriftX = 0.008,
    windDriftZ = -0.004,
    hemWaveY = 0.016,
    phase = 0.55,
    hipClearance,
  } = opts;

  // Subdivide rings vertically so vertical wind curvature & folds look silky-smooth
  const subRings: Array<{ y: number; rx: number; rz: number; offsetZ: number; tFlow: number; pleatEnv: number }> = [];
  const totalLevels = Math.max(12, (rings.length - 1) * 4);
  for (let i = 0; i <= totalLevels; i++) {
    const u = i / totalLevels; // 0 = bottom hem, 1 = waist
    const fIdx = u * (rings.length - 1);
    const i0 = Math.min(rings.length - 2, Math.floor(fIdx));
    const frac = fIdx - i0;
    const a = rings[i0];
    const b = rings[i0 + 1];
    const y = THREE.MathUtils.lerp(a.y, b.y, frac);
    const rx = THREE.MathUtils.lerp(a.rx, b.rx, frac);
    const rz = THREE.MathUtils.lerp(a.rz, b.rz, frac);
    const offsetZ = THREE.MathUtils.lerp(a.offsetZ ?? 0, b.offsetZ ?? 0, frac);
    const tFlow = Math.pow(1 - u, 1.62); // 0 locked smoothly at waist -> 1 full wind ripples at hem
    // Pleats start at 0 right at the waistband seam (zero sawtooth!) and bloom smoothly below the yoke
    const pleatEnv = THREE.MathUtils.smoothstep(1 - u, 0.02, 0.24) * (0.28 + 0.72 * tFlow);
    subRings.push({ y, rx, rz, offsetZ, tFlow, pleatEnv });
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const windFlows: number[] = [];
  const windAngles: number[] = [];
  const cols = radSegs + 1;

  subRings.forEach((rg, rIdx) => {
    const v = rIdx / (subRings.length - 1);
    const f = rg.tFlow;
    for (let c = 0; c <= radSegs; c++) {
      const u = c / radSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Multi-harmonic organic wind-blown folds (sculptural peaks & valleys wrapping gracefully)
      const windWave =
        (Math.sin(theta * 5 + phase) * 0.55 +
          Math.sin(theta * 8 - phase * 1.4) * 0.30 +
          Math.cos(theta * 3 + phase * 0.8) * 0.35 +
          Math.sin(theta * 11 + phase * 2.1) * 0.14) *
        windAmp *
        f;

      // Crisp accordion pleats biased gently outward over the upper hip so valleys never sink into skin
      const breezeOpen = 1.0 + 0.16 * f * Math.sin(theta - 0.6);
      const pleatWave =
        pleats > 0
          ? (Math.sin(theta * pleats) + 0.42 * (1 - f)) * pleatAmp * rg.pleatEnv * breezeOpen
          : 0;

      // Subtle directional breeze billow (keeps skirt balanced & upright instead of leaning too far sideways)
      const trailingSide = Math.max(0, Math.sin(theta - 0.35));
      const windwardPush = Math.max(0, -Math.sin(theta - 0.35));
      const extraBillow = trailingSide * 0.0075 * f - windwardPush * 0.0022 * f * f;

      const radX = rg.rx + windWave + pleatWave + extraBillow;
      const radZ = rg.rz + windWave + pleatWave + extraBillow * 0.85;

      let x = sinT * radX + windDriftX * f * f;
      let z = cosT * radZ + rg.offsetZ + windDriftZ * f * f;

      // Strict elliptical pelvis + glute clearance clamp so waist & hips NEVER poke through the skirt
      if (hipClearance && rg.y >= -0.095 && rg.y <= 0.135) {
        const hip = sampleBaseHipProfile(rg.y, hipClearance.isMale);
        const minPad = hipClearance.minPad ?? 0.009;
        const minRx = hip.rx + minPad;
        let minRz = hip.rz + minPad;
        if (hip.backBulge > 0 && cosT < 0) {
          const backAmt = Math.pow(-cosT, 1.8);
          const twinGlute = 0.72 + 0.38 * Math.exp(-Math.pow((Math.abs(sinT) - 0.42) / 0.38, 2));
          minRz += backAmt * twinGlute * hip.backBulge;
        }
        const dx = x;
        const dz = z - hip.offsetZ;
        const normDist = Math.hypot(dx / minRx, dz / minRz);
        if (normDist < 1.0 && normDist > 1e-5) {
          const push = 1.0 / normDist;
          x = dx * push;
          z = hip.offsetZ + dz * push;
        }
      }

      // Undulating hem edge lift as breeze catches the folds
      const hemRipple =
        (Math.sin(theta * 5 + phase) * 0.55 +
          Math.cos(theta * 3 - 0.4) * 0.45 +
          Math.sin(theta * 8 - phase) * 0.25) *
        hemWaveY *
        f *
        f;
      const sideLift = trailingSide * hemWaveY * 0.28 * f * f;
      const y = rg.y + hemRipple + sideLift;

      positions.push(x, y, z);
      uvs.push(u, 1 - v);
      windFlows.push(f);
      windAngles.push(theta);
    }
  });

  for (let r = 0; r < subRings.length - 1; r++) {
    for (let c = 0; c < radSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.userData.windSkirtBase = new Float32Array(positions);
  geom.userData.windSkirtFlows = new Float32Array(windFlows);
  geom.userData.windSkirtAngles = new Float32Array(windAngles);
  return geom;
}

function addSleeveSet(
  rig: HumanoidRig,
  type: 'short' | 'long' | 'puffed' | 'wide_kimono',
  mainMat: THREE.Material,
  cuffMat: THREE.Material,
  scaleFactor: number,
  bodyType: BodyTypeId = 'female',
) {
  const isMale = bodyType === 'male';
  const uLen = BASE_METRICS.upperArmLength;
  const lLen = BASE_METRICS.lowerArmLength;
  const uExtra = isMale ? 0.014 : 0;
  const lExtra = isMale ? 0.010 : 0;

  ([-1, 1] as const).forEach((s) => {
    const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
    const uSlot = s > 0 ? rig.slots.clothLeftUpperArm : rig.slots.clothRightUpperArm;
    const lSlot = s > 0 ? rig.slots.clothLeftLowerArm : rig.slots.clothRightLowerArm;

    const rBoost = (type === 'puffed' ? 0.015 : type === 'wide_kimono' ? 0.022 : 0.011) * scaleFactor;
    const clothPad = (isMale ? 0.0115 : 0.010) * scaleFactor;
    const stopRatio = type === 'short' ? 0.52 : type === 'puffed' ? 0.58 : 1.0;
    const elbowR = 0.0355 + uExtra * 0.86 + rBoost * 0.66;
    const elbowZ = -0.007;
    const armOffX = BASE_METRICS.upperArmOffsetX * (isMale ? 1.18 : 1.0);
    const uSleeveTopR = (isMale ? 0.045 : 0.033) + clothPad;

    // Single continuous curved clavicle-to-deltoid fabric bridge (zero stacked shoulder balls!)
    const shBridgeGeom = createContouredTube(
      isMale
        ? [
            { pos: [-s * 0.056, 0.018, -0.005], rx: 0.044 + clothPad * 0.92, ry: 0.048 + clothPad * 0.92 },
            { pos: [-s * 0.020, 0.010, -0.006], rx: 0.047 + clothPad * 0.98, ry: 0.049 + clothPad * 0.98 },
            { pos: [s * 0.008, -0.003, -0.006], rx: 0.0465 + clothPad, ry: 0.0465 + clothPad },
            { pos: [s * armOffX, -0.012, -0.006], rx: uSleeveTopR, ry: uSleeveTopR },
          ]
        : [
            { pos: [-s * 0.048, 0.015, -0.006], rx: 0.035 + clothPad * 0.92, ry: 0.039 + clothPad * 0.92 },
            { pos: [-s * 0.016, 0.008, -0.006], rx: 0.0365 + clothPad * 0.98, ry: 0.038 + clothPad * 0.98 },
            { pos: [s * 0.008, -0.002, -0.006], rx: 0.035 + clothPad, ry: 0.035 + clothPad },
            { pos: [s * armOffX, -0.012, -0.006], rx: uSleeveTopR, ry: uSleeveTopR },
          ],
      {
        lengthSegments: 18,
        radialSegments: 26,
        capStart: true,
        capEnd: true,
        refAxis: new THREE.Vector3(0, 0, 1),
      },
    );
    shSlot.add(makeMesh(shBridgeGeom, mainMat, `ClothShoulderBridge_${s > 0 ? 'L' : 'R'}`));

    // Integrated smooth hemispherical top dome right inside UpperSleeve (rotates seamlessly with zero gap or ball lump!)
    const domeRings: LoftRing[] = [
      { y: uSleeveTopR * 0.92, rx: uSleeveTopR * 0.34, rz: uSleeveTopR * 0.34, offsetZ: -0.006 },
      { y: uSleeveTopR * 0.68, rx: uSleeveTopR * 0.72, rz: uSleeveTopR * 0.72, offsetZ: -0.006 },
      { y: uSleeveTopR * 0.32, rx: uSleeveTopR * 0.95, rz: uSleeveTopR * 0.95, offsetZ: -0.006 },
      { y: 0.0, rx: uSleeveTopR, rz: uSleeveTopR, offsetZ: -0.006 },
    ];

    const uSleeveRings: LoftRing[] =
      type === 'long' || type === 'wide_kimono'
        ? [
            ...domeRings,
            { y: -uLen * 0.24, rx: 0.041 + uExtra + rBoost * (type === 'wide_kimono' ? 1.15 : 0.84), rz: 0.041 + uExtra + rBoost * (type === 'wide_kimono' ? 1.25 : 0.84), offsetZ: -0.006 },
            { y: -uLen * 0.66, rx: 0.0375 + uExtra * 0.92 + rBoost * (type === 'wide_kimono' ? 1.35 : 0.74), rz: 0.0375 + uExtra * 0.92 + rBoost * (type === 'wide_kimono' ? 1.48 : 0.74), offsetZ: elbowZ },
            { y: -uLen * 0.96, rx: type === 'wide_kimono' ? elbowR * 1.34 : elbowR, rz: type === 'wide_kimono' ? elbowR * 1.44 : elbowR, offsetZ: elbowZ },
            { y: -uLen - elbowR * 0.36, rx: (type === 'wide_kimono' ? elbowR * 1.16 : elbowR) * 0.82, rz: (type === 'wide_kimono' ? elbowR * 1.24 : elbowR) * 0.82, offsetZ: elbowZ },
            { y: -uLen - elbowR * 0.62, rx: elbowR * 0.44, rz: elbowR * 0.44, offsetZ: elbowZ },
          ]
        : [
            ...domeRings,
            { y: -uLen * 0.22, rx: 0.041 + uExtra + rBoost * (type === 'puffed' ? 1.15 : 0.86), rz: 0.041 + uExtra + rBoost * (type === 'puffed' ? 1.15 : 0.86), offsetZ: -0.006 },
            { y: -uLen * stopRatio * 0.72, rx: 0.038 + uExtra + rBoost * (type === 'puffed' ? 1.24 : 0.82), rz: 0.038 + uExtra + rBoost * (type === 'puffed' ? 1.24 : 0.82), offsetZ: elbowZ },
            { y: -uLen * stopRatio, rx: 0.035 + uExtra * 0.9 + rBoost * 0.72, rz: 0.035 + uExtra * 0.9 + rBoost * 0.72, offsetZ: elbowZ },
          ];

    const uSleeveGeom = createSculptedLoft(
      subdivideLoftRings(uSleeveRings, 0.010),
      36,
      type === 'long' || type === 'wide_kimono',
      true,
    );
    applySleeveWrinkles(uSleeveGeom, type, 'upper', s);
    const uSleeve = makeMesh(uSleeveGeom, mainMat, `UpperSleeve_${s > 0 ? 'L' : 'R'}`);
    uSlot.add(uSleeve);

    if (type === 'short' || type === 'puffed') {
      const hem = makeMesh(
        new THREE.TorusGeometry(0.036 + uExtra * 0.9 + rBoost * 0.70, 0.0054, 12, 24),
        cuffMat,
        'SleeveHem',
      );
      hem.rotation.x = Math.PI * 0.5;
      hem.position.set(0, -uLen * stopRatio, elbowZ);
      uSlot.add(hem);
    }

    if (type === 'long') {
      // Seamless spherical elbow bridge centered on exact elbow rotation pivot (y = 0 in lowerArm space)
      // Keeps fabric 100% solid and smooth with zero gap or exposed skin at any bend angle (0° to 165°)!
      const elbowCap = makeMesh(
        new THREE.SphereGeometry(elbowR * 1.015, 24, 20),
        mainMat,
        `SleeveElbowCap_${s > 0 ? 'L' : 'R'}`,
      );
      elbowCap.scale.set(1.0, 1.04, 1.03);
      elbowCap.position.set(0, 0, elbowZ);
      lSlot.add(elbowCap);

      const lSleeveGeom = createSculptedLoft(
        subdivideLoftRings(
          [
            // Closed rounded upper dome overlapping cleanly inside the elbow cap
            { y: elbowR * 0.54, rx: elbowR * 0.50, rz: elbowR * 0.50, offsetZ: elbowZ },
            { y: elbowR * 0.24, rx: elbowR * 0.92, rz: elbowR * 0.92, offsetZ: elbowZ },
            { y: 0.0, rx: elbowR, rz: elbowR, offsetZ: elbowZ },
            { y: -lLen * 0.24, rx: THREE.MathUtils.lerp(elbowR, 0.032 + lExtra + rBoost * 0.45, 0.55), rz: THREE.MathUtils.lerp(elbowR, 0.031 + lExtra + rBoost * 0.45, 0.55), offsetZ: -0.005 },
            { y: -lLen * 0.52, rx: 0.031 + lExtra + rBoost * 0.44, rz: 0.030 + lExtra + rBoost * 0.44, offsetZ: -0.0025 },
            { y: -lLen * 0.86, rx: 0.027 + lExtra * 0.65 + rBoost * 0.4, rz: 0.027 + lExtra * 0.65 + rBoost * 0.4, offsetZ: 0.000 },
            { y: -lLen * 0.96, rx: 0.024 + lExtra * 0.55 + rBoost * 0.35, rz: 0.024 + lExtra * 0.55 + rBoost * 0.35, offsetZ: 0.001 },
          ],
          0.010,
        ),
        36,
        false,
        true,
      );
      applySleeveWrinkles(lSleeveGeom, type, 'lower', s);
      const lSleeve = makeMesh(lSleeveGeom, mainMat, `LowerSleeve_${s > 0 ? 'L' : 'R'}`);
      lSlot.add(lSleeve);

      const cuff = makeMesh(
        new THREE.CylinderGeometry(0.026 + lExtra * 0.58 + rBoost * 0.3, 0.025 + lExtra * 0.55 + rBoost * 0.3, 0.030, 24),
        cuffMat,
        'SleeveCuff',
      );
      cuff.position.set(0, -lLen * 0.90, 0.001);
      lSlot.add(cuff);

      const cuffRim = makeMesh(
        new THREE.TorusGeometry(0.026 + lExtra * 0.58 + rBoost * 0.3, 0.0042, 12, 28),
        cuffMat,
        'CuffRim',
      );
      cuffRim.rotation.x = Math.PI * 0.5;
      cuffRim.position.set(0, -lLen * 0.915, 0.001);
      lSlot.add(cuffRim);
    } else if (type === 'wide_kimono') {
      // Wide flowing traditional kimono / haori / miko sleeve with draped bell flare
      const elbowCap = makeMesh(
        new THREE.SphereGeometry(elbowR * 1.32, 22, 18),
        mainMat,
        `KimonoElbowCap_${s > 0 ? 'L' : 'R'}`,
      );
      elbowCap.scale.set(1.0, 1.06, 1.12);
      elbowCap.position.set(0, 0, elbowZ);
      lSlot.add(elbowCap);

      const kSleeveGeom = createSculptedLoft(
        subdivideLoftRings(
          [
            { y: elbowR * 0.50, rx: elbowR * 0.70, rz: elbowR * 0.78, offsetZ: elbowZ },
            { y: 0.0, rx: elbowR * 1.30, rz: elbowR * 1.42, offsetZ: elbowZ },
            { y: -lLen * 0.36, rx: elbowR * 1.38, rz: elbowR * 1.62, offsetZ: -0.012 },
            { y: -lLen * 0.76, rx: elbowR * 1.46, rz: elbowR * 1.82, offsetZ: -0.016 },
          ],
          0.011,
        ),
        36,
        false,
        true,
      );
      applySleeveWrinkles(kSleeveGeom, type, 'lower', s);
      const kSleeve = makeMesh(kSleeveGeom, mainMat, `KimonoLowerSleeve_${s > 0 ? 'L' : 'R'}`);
      lSlot.add(kSleeve);

      const kCuffRim = makeMesh(
        new THREE.TorusGeometry(elbowR * 1.46, 0.0052, 10, 28),
        cuffMat,
        `KimonoCuffRim_${s > 0 ? 'L' : 'R'}`,
      );
      kCuffRim.rotation.x = Math.PI * 0.5;
      kCuffRim.scale.set(1.0, 1.82 / 1.46, 1.0);
      kCuffRim.position.set(0, -lLen * 0.76, -0.016);
      lSlot.add(kCuffRim);
    }
  });
}

/**
 * Densifies loft rings linearly so 3D sculpted fabric creases shade silky-smooth with zero faceting.
 */
function subdivideLoftRings(rings: LoftRing[], maxStep = 0.009): LoftRing[] {
  if (rings.length < 2) return rings;
  const out: LoftRing[] = [{ ...rings[0] }];
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    const dist = Math.abs(b.y - a.y);
    if (dist > maxStep) {
      const steps = Math.ceil(dist / maxStep);
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        out.push({
          y: THREE.MathUtils.lerp(a.y, b.y, t),
          rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
          rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
          offsetX: THREE.MathUtils.lerp(a.offsetX ?? 0, b.offsetX ?? 0, t),
          offsetZ: THREE.MathUtils.lerp(a.offsetZ ?? 0, b.offsetZ ?? 0, t),
          backBulge: THREE.MathUtils.lerp(a.backBulge ?? 0, b.backBulge ?? 0, t),
          frontBulge: THREE.MathUtils.lerp(a.frontBulge ?? 0, b.frontBulge ?? 0, t),
          abTone: THREE.MathUtils.lerp(a.abTone ?? 0, b.abTone ?? 0, t),
          latFlare: THREE.MathUtils.lerp(a.latFlare ?? 0, b.latFlare ?? 0, t),
          pecBulge: THREE.MathUtils.lerp(a.pecBulge ?? 0, b.pecBulge ?? 0, t),
          bustBulge: THREE.MathUtils.lerp(a.bustBulge ?? 0, b.bustBulge ?? 0, t),
        });
      }
    }
    out.push({ ...b });
  }
  return out;
}

/**
 * Adds subtle outward-only sculpted 3D cloth folds to any shirt, top, jacket, or coat bodice:
 * Slanted partial-arc folds wrapping ~30–46% of torso circumference around waist, underarms, and back.
 * Never pushes vertices inward past skin so zero body clipping can occur.
 */
function applyShirtWrinkles(
  geom: THREE.BufferGeometry,
  bottomY: number,
  topY: number,
  ampScale = 1.0,
): void {
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const spanY = Math.max(0.1, topY - bottomY);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rHoriz = Math.hypot(x, z);
    if (rHoriz < 0.015) continue;

    const u = THREE.MathUtils.clamp((y - bottomY) / spanY, 0, 1);
    const edgeFade =
      THREE.MathUtils.smoothstep(u, 0.03, 0.14) *
      (1 - THREE.MathUtils.smoothstep(u, 0.80, 0.96));
    if (edgeFade <= 0.001) continue;

    const ang = Math.atan2(x, z);
    const mirAng = Math.atan2(Math.abs(x), z);

    // Waist & lower-hem slanted partial arcs (mirrored L/R + slight asymmetric cross-fold)
    const w1 = tiltedArcFold(u, ang, 0.19, 0.55, 0.36, 0.048, 0.042, 0.0024);
    const w2 = tiltedArcFold(u, ang, 0.28, -0.70, 0.38, -0.046, 0.042, 0.0022);
    const w3 = tiltedArcFold(u, ang, 0.15, -1.65, 0.32, 0.042, 0.040, 0.0019);

    // Underarm / side-chest diagonal tension pull folds
    const a1 = tiltedArcFold(u, mirAng, 0.56, 1.15, 0.30, -0.068, 0.044, 0.0022);
    const a2 = tiltedArcFold(u, mirAng, 0.67, 1.48, 0.28, -0.056, 0.040, 0.0018);

    // Relaxed lower/mid-back slanted drape arcs
    const b1 = tiltedArcFold(u, ang, 0.38, Math.PI - 0.32, 0.38, 0.045, 0.048, 0.0018);
    const b2 = tiltedArcFold(u, ang, 0.51, Math.PI + 0.45, 0.34, -0.042, 0.046, 0.0016);

    const sum = w1 + w2 + w3 + a1 + a2 + b1 + b2;
    const maxF = Math.max(w1, w2, w3, a1, a2, b1, b2);
    const delta = (maxF * 0.70 + sum * 0.30) * edgeFade * ampScale;

    if (delta > 0) {
      pos.setXYZ(i, x + (x / rHoriz) * delta, y, z + (z / rHoriz) * delta);
    }
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
}

/**
 * Adds outward-only tilted partial-arc fabric folds to short, long, puffed, and kimono sleeves.
 */
function applySleeveWrinkles(
  geom: THREE.BufferGeometry,
  type: 'short' | 'long' | 'puffed' | 'wide_kimono',
  zone: 'upper' | 'lower',
  sideSign: number,
): void {
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  if (!bb) return;
  const minY = bb.min.y;
  const spanY = Math.max(0.03, bb.max.y - minY);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const ampScale = type === 'wide_kimono' ? 1.15 : type === 'puffed' ? 0.90 : 0.85;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const t = THREE.MathUtils.clamp((bb.max.y - y) / spanY, 0, 1); // 0 = top -> 1 = bottom
    const env = THREE.MathUtils.smoothstep(t, 0.08, 0.22) * (1 - THREE.MathUtils.smoothstep(t, 0.82, 0.96));
    if (env <= 0.001) continue;
    const ang = Math.atan2(x * sideSign, z);

    let blend = 0;
    if (zone === 'upper') {
      const f1 = tiltedArcFold(t, ang, 0.36, -0.45, 0.38, 0.056, 0.050, 0.0018);
      const f2 = tiltedArcFold(t, ang, 0.62, 0.55, 0.42, -0.052, 0.048, 0.0019);
      const f3 = tiltedArcFold(t, ang, 0.79, Math.PI - 0.30, 0.36, 0.048, 0.046, 0.0016);
      blend = Math.max(f1, f2, f3) * 0.72 + (f1 + f2 + f3) * 0.28;
    } else {
      const f1 = tiltedArcFold(t, ang, 0.20, 0.25, 0.40, 0.058, 0.042, 0.0020);
      const f2 = tiltedArcFold(t, ang, 0.45, -0.60, 0.36, -0.052, 0.044, 0.0016);
      const f3 = tiltedArcFold(t, ang, 0.72, 0.15, 0.44, 0.050, 0.040, 0.0022);
      const f4 = tiltedArcFold(t, ang, 0.84, 1.90, 0.38, -0.046, 0.038, 0.0019);
      blend = Math.max(f1, f2, f3, f4) * 0.70 + (f1 + f2 + f3 + f4) * 0.30;
    }

    const fold = blend * env * ampScale;
    if (fold > 0) {
      pos.setXYZ(i, x + (x / r) * fold, y, z + (z / r) * fold);
    }
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
}

/**
 * Evaluates a single outward-only tilted partial-arc cloth crease wrapping
 * around a fraction (e.g. 30–50%) of the leg circumference.
 */
function tiltedArcFold(
  t: number,
  ang: number,
  centerT: number,
  centerAng: number,
  arcFraction: number,
  tiltPerRad: number,
  widthT: number,
  amp: number,
): number {
  const halfArc = arcFraction * Math.PI; // arcFraction=0.4 => 40% of 2π => halfArc=0.4π
  const dAng = Math.atan2(Math.sin(ang - centerAng), Math.cos(ang - centerAng));
  const u = Math.abs(dAng) / halfArc;
  if (u >= 1.0) return 0;

  // Smooth fade-out at both arc tips so creases emerge and dissolve naturally
  const arcEnv = Math.pow(Math.cos(u * Math.PI * 0.5), 1.35);

  // Slanted centerline across the arc
  const localT = t - (centerT + tiltPerRad * dAng);
  // Slightly sharper upper crest and softer gravity drape below
  const asymWidth = localT > 0 ? widthT * 1.18 : widthT * 0.86;
  const ridge = Math.exp(-Math.pow(localT / asymWidth, 2));

  return amp * arcEnv * ridge;
}

/**
 * Adds outward-only sculpted 3D fabric wrinkles to casual pants legs:
 * Each crease wraps ~30–50% of the leg circumference at a natural diagonal tilt
 * (no full 360° rings), fading smoothly into the fabric at both ends.
 */
function applyPantsWrinkles(
  geom: THREE.BufferGeometry,
  zone: 'upper' | 'lower',
  legLen: number,
  sideSign: number,
  ampScale = 1.0,
): void {
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    let delta = 0;
    let centerZ = 0;

    if (zone === 'upper') {
      // Normalized downward along thigh [0 = hip top, 1 = knee]
      const t = THREE.MathUtils.clamp((0.02 - y) / Math.max(0.08, legLen + 0.02), 0, 1);
      centerZ = THREE.MathUtils.lerp(-0.004, 0.002, t);
      const r = Math.hypot(x, z - centerZ);
      if (r < 0.012) continue;
      // Mirror angle left/right so crease directions look balanced & natural
      const ang = Math.atan2(x * sideSign, z - centerZ);

      // Hip / upper thigh slanted partial arcs (34%–44% circumference)
      const f1 = tiltedArcFold(t, ang, 0.18, -0.35, 0.38, 0.058, 0.032, 0.0034);
      const f2 = tiltedArcFold(t, ang, 0.31, 0.25, 0.42, 0.052, 0.034, 0.0031);
      const f3 = tiltedArcFold(t, ang, 0.44, -0.55, 0.34, 0.062, 0.032, 0.0024);

      // Back upper thigh subtle slanted crease (~36% circumference)
      const f4 = tiltedArcFold(t, ang, 0.29, Math.PI - 0.35, 0.36, -0.048, 0.036, 0.0021);

      // Mid-to-lower thigh slanted arcs leading toward the knee (36%–48% circumference)
      const f5 = tiltedArcFold(t, ang, 0.68, 0.42, 0.40, -0.055, 0.033, 0.0026);
      const f6 = tiltedArcFold(t, ang, 0.80, -0.18, 0.46, 0.050, 0.030, 0.0033);
      const f7 = tiltedArcFold(t, ang, 0.89, 0.55, 0.35, -0.046, 0.028, 0.0026);

      // Soft max/blend so overlapping slanted folds don't spike sharply
      const sum = f1 + f2 + f3 + f4 + f5 + f6 + f7;
      const maxF = Math.max(f1, f2, f3, f4, f5, f6, f7);
      const blend = maxF * 0.68 + sum * 0.32;
      delta = blend * ampScale * THREE.MathUtils.smoothstep(t, 0.03, 0.09) * (1 - THREE.MathUtils.smoothstep(t, 0.93, 1.0));
    } else {
      // Normalized downward along shin [0 = knee, 1 = ankle cuff]
      const t = THREE.MathUtils.clamp(-y / Math.max(0.08, legLen * 0.90), 0, 1);
      centerZ = THREE.MathUtils.lerp(0.001, -0.0115, t);
      const r = Math.hypot(x, z - centerZ);
      if (r < 0.012) continue;
      const ang = Math.atan2(x * sideSign, z - centerZ);

      // Behind-the-knee slanted partial arcs (36%–44% circumference)
      const f1 = tiltedArcFold(t, ang, 0.13, Math.PI + 0.30, 0.42, 0.054, 0.032, 0.0031);
      const f2 = tiltedArcFold(t, ang, 0.24, Math.PI - 0.55, 0.36, -0.050, 0.032, 0.0026);

      // Mid-calf relaxed slant (~34% circumference)
      const f3 = tiltedArcFold(t, ang, 0.48, 0.85, 0.34, 0.060, 0.036, 0.0021);

      // Stacked ankle bunching slanted partial arcs (38%–48% circumference)
      const f4 = tiltedArcFold(t, ang, 0.69, -0.25, 0.44, 0.056, 0.031, 0.0032);
      const f5 = tiltedArcFold(t, ang, 0.79, 1.95, 0.40, -0.052, 0.030, 0.0030);
      const f6 = tiltedArcFold(t, ang, 0.86, 0.15, 0.48, -0.048, 0.028, 0.0036);

      const sum = f1 + f2 + f3 + f4 + f5 + f6;
      const maxF = Math.max(f1, f2, f3, f4, f5, f6);
      const blend = maxF * 0.68 + sum * 0.32;
      delta = blend * ampScale * THREE.MathUtils.smoothstep(t, 0.03, 0.09) * (1 - THREE.MathUtils.smoothstep(t, 0.94, 1.0));
    }

    if (delta > 0) {
      const dz = z - centerZ;
      const r = Math.hypot(x, dz);
      if (r > 1e-4) {
        pos.setXYZ(i, x + (x / r) * delta, y, z + (dz / r) * delta);
      }
    }
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
}

function buildWrinkledPantLoft(
  rings: LoftRing[],
  zone: 'upper' | 'lower',
  legLen: number,
  sideSign: number,
  ampScale = 1.0,
  capTop = false,
  capBottom = true,
): THREE.BufferGeometry {
  const geom = createSculptedLoft(subdivideLoftRings(rings, 0.007), 48, capTop, capBottom);
  applyPantsWrinkles(geom, zone, legLen, sideSign, ampScale);
  return geom;
}

function buildWrinkledBodyLoft(
  rings: LoftRing[],
  bottomY: number,
  topY: number,
  ampScale = 1.0,
): THREE.BufferGeometry {
  const geom = createSculptedLoft(subdivideLoftRings(rings, 0.009), 52, true, true);
  applyShirtWrinkles(geom, bottomY, topY, ampScale);
  return geom;
}

/**
 * 1. TOP CLOTHING (All 10 requested tops; bottom hem diameter ALWAYS dynamically follows hip size!)
 */
export function buildTopClothing(
  rig: HumanoidRig,
  clothing: ClothingConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
  proportions: BodyProportions = DEFAULT_PROPORTIONS,
): void {
  const slots = [
    rig.slots.clothTorso,
    rig.slots.clothLeftShoulder,
    rig.slots.clothRightShoulder,
    rig.slots.clothLeftUpperArm,
    rig.slots.clothRightUpperArm,
    rig.slots.clothLeftLowerArm,
    rig.slots.clothRightLowerArm,
  ];
  slots.forEach((g) => {
    disposeGroupGeometries(g);
    g.clear();
  });

  const style = clothing.topStyle;
  // Modesty rule: selecting "none" (tanpa baju) always equips a fitted base tank top
  const isMandatoryBaseTank = style === 'none';
  const effectiveStyle = isMandatoryBaseTank ? 'tank_top' : style;

  const isMale = bodyType === 'male';
  const sc = isMandatoryBaseTank ? 1.0 : clothing.topScale;
  const bsc = clothing.bottomStyle === 'none' ? 1.0 : clothing.bottomScale;
  // Independent downward-only shirt length (0.75 = cropped, 1.0 = default, 1.65 = longline/tunic)
  const topLength = isMandatoryBaseTank ? 1.0 : THREE.MathUtils.clamp(clothing.topLength ?? 1.0, 0.72, 1.70);
  const lenExtra = (topLength - 1.0) * 0.28;
  const shiftBottom = (baseY: number) => Math.min(0.042, baseY - lenExtra);

  // Tops sit cleanly OUTSIDE pants/shorts/skirts while tapering slimly at the waist & lower hem
  const pad = (effectiveStyle === 'tank_top' ? 0.0052 : 0.0064) * sc;
  const tSlot = rig.slots.clothTorso;
  const collarY = isMale ? 0.281 : 0.277;
  const collarZ = isMale ? -0.010 : -0.010;
  const collarR = isMale ? 0.052 : 0.043;

  // Exact world-to-clothTorso conversion factors matching skeleton.ts applyBodyProportions
  const torsoHEff = proportions.torsoHeight * (isMale ? 1.04 : 1.0);
  const spinePosY = BASE_METRICS.spineLength * (0.4 + torsoHEff * 0.6);
  const torsoScaleX = Math.max(0.5, 0.5 * proportions.waistWidth + 0.5 * proportions.shoulderWidth);
  const torsoScaleZ = Math.max(0.5, 0.8 + proportions.waistWidth * 0.2);

  const hipSize = proportions.hipSize ?? 1.0;
  const thighSize = proportions.thighSize ?? 1.0;
  const hipScaleX = proportions.hipWidth * (0.65 + hipSize * 0.35);
  const hipScaleZ = (0.88 + proportions.hipWidth * 0.12) * hipSize;
  const hipShiftZ = -(hipSize - 1.0) * 0.016;
  const hipX = BASE_METRICS.hipOffsetX * (isMale ? 1.06 : 1.0) * (0.55 + hipScaleX * 0.45);

  // Extra radial thickness contributed by currently worn pants/shorts/skirt over the pelvis
  const isSkirtBottom =
    clothing.bottomStyle === 'skirt' ||
    clothing.bottomStyle === 'pleated_skirt' ||
    clothing.bottomStyle === 'long_skirt' ||
    clothing.bottomStyle === 'frilly_skirt' ||
    clothing.bottomStyle === 'kimono_skirt' ||
    clothing.bottomStyle === 'hakama';
  const bottomEase = (() => {
    const bs = clothing.bottomStyle;
    const basePad = 0.0040 * bsc;
    if (bs === 'none') return basePad + (isMale ? 0.0055 * bsc : 0.0022 * bsc);
    if (bs === 'hero_tights') return basePad + 0.0018 * bsc;
    if (bs === 'short_pants' || bs === 'denim_shorts') return basePad + (isMale ? 0.0055 * bsc : 0.0022 * bsc);
    if (bs === 'bermuda_shorts' || bs === 'basketball_shorts') return basePad + 0.0090 * bsc;
    if (bs === 'jeans' || bs === 'ripped_jeans' || bs === 'suit_trousers' || bs === 'chino_pants' || bs === 'biker_leather_pants') return basePad + 0.0050;
    if (bs === 'long_pants' || bs === 'shinobi_pants' || bs === 'ninja_hakama_pants') return basePad + 0.0072;
    if (bs === 'track_pants' || bs === 'martial_gi_pants') return basePad + 0.0095;
    if (bs === 'casual_pants' || bs === 'cargo_pants' || bs === 'cargo_jogger' || bs === 'tactical_pants' || bs === 'armor_greaves_pants') return basePad + 0.0115;
    if (bs === 'wide_trousers' || bs === 'hakama') return basePad + 0.0135;
    // Skirt contoured waistband sits ~8-10mm outside pelvis; grow cleanly if user scales bottomScale > 1
    return 0.0082 + Math.max(0, bsc - 1.0) * 0.115;
  })();

  // C1-smooth polynomial max (>= Math.max(a, b)) so two clearance envelopes blend with a gentle fillet instead of a hard corner
  const smoothMax = (a: number, b: number, k = 0.016) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + h * h * k * 0.25;
  };

  /**
   * Computes exact clothTorso-local (rx, rz, offsetZ, backBulge) at a given local `y` so the
   * resulting world-space garment diameter tracks the slim natural waist above the waistband
   * and smoothly clears the true scaled hip + glutes + skirt/pants below with zero clipping!
   */
  const computeHipMatchedRing = (localY: number, easeX: number, easeZ: number) => {
    const hipsY = spinePosY + localY * torsoHEff;
    const base = sampleBaseHipProfile(hipsY, isMale);

    const skirtBlend = THREE.MathUtils.smoothstep(0.06 - hipsY, 0.0, 0.14);
    const skirtFlare = isSkirtBottom ? skirtBlend * Math.max(0, 0.06 - hipsY) * 0.28 * bsc : 0;
    // Fade bottom garment thickness smoothly to 0 above the waistband (hipsY > 0.118) so the mid-waist stays slim!
    const easeRamp = THREE.MathUtils.smoothstep(0.125 - hipsY, 0.0, 0.060);
    const hipLayerEase = bottomEase * easeRamp * 0.92 + skirtFlare;

    // Blend gently from torsoScale above the waistband into hipScale over the pelvis
    const hipInfluence = THREE.MathUtils.smoothstep(0.145 - hipsY, 0.0, 0.070);
    const effScaleX = THREE.MathUtils.lerp(torsoScaleX, hipScaleX, hipInfluence);
    const effScaleZ = THREE.MathUtils.lerp(torsoScaleZ, hipScaleZ, hipInfluence);
    const effShiftZ = hipShiftZ * hipInfluence;

    let worldRx = (base.rx + hipLayerEase) * effScaleX + easeX;
    let worldRz = (base.rz + hipLayerEase) * effScaleZ + easeZ;
    let worldOffsetZ = base.offsetZ * effScaleZ + effShiftZ;
    let worldBackBulge = base.backBulge * effScaleZ;

    // Continuous smooth gravity-drape envelope below the hip/glute peak (hipsY = -0.012):
    // Zero discontinuity because at hipsY = -0.012 pelvis === peak and tBelowPeak starts with 0 slope!
    const peak = sampleBaseHipProfile(-0.012, isMale);
    const peakLayerEase = bottomEase * 0.86 + skirtFlare;
    const peakWorldRx = (peak.rx + peakLayerEase) * hipScaleX + easeX;
    const peakWorldRz = (peak.rz + peakLayerEase) * hipScaleZ + easeZ;
    const peakWorldOffsetZ = peak.offsetZ * hipScaleZ + hipShiftZ;
    const peakWorldBackBulge = peak.backBulge * hipScaleZ;

    const tBelowPeak = THREE.MathUtils.smoothstep(-hipsY, 0.004, 0.085);
    if (tBelowPeak > 0) {
      const drop = Math.max(0, -0.012 - hipsY);
      const drapeRx = peakWorldRx * (1.0 + Math.min(0.055, drop * 0.15));
      const drapeRz = peakWorldRz * (1.0 + Math.min(0.050, drop * 0.14));
      worldRx = THREE.MathUtils.lerp(worldRx, smoothMax(worldRx, drapeRx, 0.014), tBelowPeak);
      worldRz = THREE.MathUtils.lerp(worldRz, smoothMax(worldRz, drapeRz, 0.012), tBelowPeak);
      worldOffsetZ = THREE.MathUtils.lerp(worldOffsetZ, Math.min(worldOffsetZ, peakWorldOffsetZ), tBelowPeak);
      const targetBb = peakWorldBackBulge * Math.max(0.76, 1 - drop * 1.1);
      worldBackBulge = THREE.MathUtils.lerp(worldBackBulge, Math.max(worldBackBulge, targetBb), tBelowPeak);
    }

    // Gradual C2-smooth upper-thigh clearance envelope (starts gently above hip crest so chamfer stays long & gentle!)
    const tThigh = THREE.MathUtils.smoothstep(-hipsY, -0.035, 0.115);
    if (tThigh > 0) {
      const thighInwardTuck = 0.008 * (1 - tThigh);
      const thighBaseR = (isMale ? 0.060 : 0.058) + bottomEase * 0.92 + skirtFlare * 0.55;
      const thighWorldRx = Math.max(0.04, hipX - thighInwardTuck) + thighBaseR * thighSize + easeX;
      const thighWorldRz = (thighBaseR * 1.06 + (isMale ? 0.005 : 0.007)) * thighSize + easeZ;

      const reqThighRx = THREE.MathUtils.lerp(worldRx, thighWorldRx, tThigh);
      const reqThighRz = THREE.MathUtils.lerp(worldRz, thighWorldRz, tThigh);
      worldRx = smoothMax(worldRx, reqThighRx, 0.018);
      worldRz = smoothMax(worldRz, reqThighRz, 0.016);
    }

    return {
      rx: worldRx / torsoScaleX,
      rz: worldRz / torsoScaleZ,
      offsetZ: worldOffsetZ / torsoScaleZ,
      backBulge: worldBackBulge / torsoScaleZ,
    };
  };

  /**
   * Densifies lower-torso rings below `topLimitY` (~1.3cm spacing) and runs outward-clamped
   * distance-weighted Laplacian smoothing so any waist-to-hip flare flows along a long, graceful,
   * gently-sloped curve (chamfer landai) while strictly preserving >= min hip/thigh clearance!
   */
  const smoothGarmentLowerProfile = (inputRings: LoftRing[], topLimitY = 0.130): LoftRing[] => {
    if (inputRings.length < 3) return inputRings;

    // 1. Subdivide any vertical gap below topLimitY so the curve has silky-smooth slices
    const dense: LoftRing[] = [Object.assign({}, inputRings[0])];
    for (let i = 0; i < inputRings.length - 1; i++) {
      const a = inputRings[i];
      const b = inputRings[i + 1];
      const dy = b.y - a.y;
      if (a.y < topLimitY && dy > 0.015) {
        const sub = Math.ceil(dy / 0.013);
        for (let k = 1; k < sub; k++) {
          const t = k / sub;
          dense.push({
            y: THREE.MathUtils.lerp(a.y, b.y, t),
            rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
            rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
            offsetZ: THREE.MathUtils.lerp(a.offsetZ ?? 0, b.offsetZ ?? 0, t),
            backBulge: THREE.MathUtils.lerp(a.backBulge ?? 0, b.backBulge ?? 0, t),
            abTone: THREE.MathUtils.lerp(a.abTone ?? 0, b.abTone ?? 0, t),
            latFlare: THREE.MathUtils.lerp(a.latFlare ?? 0, b.latFlare ?? 0, t),
            pecBulge: THREE.MathUtils.lerp(a.pecBulge ?? 0, b.pecBulge ?? 0, t),
            bustBulge: THREE.MathUtils.lerp(a.bustBulge ?? 0, b.bustBulge ?? 0, t),
          });
        }
      }
      dense.push(Object.assign({}, b));
    }

    // 2. Record hard anti-clipping floors from original contour
    const minRx = dense.map((r) => r.rx);
    const minRz = dense.map((r) => r.rz);

    // 3. Gentle outward-only Laplacian relaxation restricted to the lower hip/hem zone
    //    Keeps the slim tailored waist crisp while smoothing any flare over hips/thighs!
    const passes = 5;
    for (let p = 0; p < passes; p++) {
      const nextRx = dense.map((r) => r.rx);
      const nextRz = dense.map((r) => r.rz);
      const nextOz = dense.map((r) => r.offsetZ ?? 0);
      const nextBb = dense.map((r) => r.backBulge ?? 0);

      for (let i = 1; i < dense.length - 1; i++) {
        if (dense[i].y >= topLimitY) break;
        const prev = dense[i - 1];
        const cur = dense[i];
        const next = dense[i + 1];
        const dyPrev = Math.max(0.002, cur.y - prev.y);
        const dyNext = Math.max(0.002, next.y - cur.y);
        const wPrev = 1 / dyPrev;
        const wNext = 1 / dyNext;
        const wSum = wPrev + wNext;

        // Fade smoothing weight gently to 0 as we approach the slim waist
        const fade = THREE.MathUtils.smoothstep(topLimitY - cur.y, 0.0, 0.040);
        const alpha = 0.34 * fade;

        const avgRx = (prev.rx * wPrev + next.rx * wNext) / wSum;
        const avgRz = (prev.rz * wPrev + next.rz * wNext) / wSum;
        const avgOz = ((prev.offsetZ ?? 0) * wPrev + (next.offsetZ ?? 0) * wNext) / wSum;
        const avgBb = ((prev.backBulge ?? 0) * wPrev + (next.backBulge ?? 0) * wNext) / wSum;

        nextRx[i] = Math.max(minRx[i], THREE.MathUtils.lerp(cur.rx, avgRx, alpha));
        nextRz[i] = Math.max(minRz[i], THREE.MathUtils.lerp(cur.rz, avgRz, alpha));
        nextOz[i] = THREE.MathUtils.lerp(cur.offsetZ ?? 0, avgOz, alpha * 0.8);
        nextBb[i] = THREE.MathUtils.lerp(cur.backBulge ?? 0, avgBb, alpha * 0.8);
      }

      for (let i = 1; i < dense.length - 1; i++) {
        if (dense[i].y >= topLimitY) break;
        dense[i].rx = nextRx[i];
        dense[i].rz = nextRz[i];
        dense[i].offsetZ = nextOz[i];
        dense[i].backBulge = nextBb[i];
      }
    }

    return dense;
  };

  const sampleLoftRingsAtY = (rings: LoftRing[], yVal: number) => {
    if (rings.length === 0) return { rx: 0.11, rz: 0.08, offsetZ: 0, backBulge: 0 };
    if (yVal <= rings[0].y) {
      return {
        rx: rings[0].rx,
        rz: rings[0].rz,
        offsetZ: rings[0].offsetZ ?? 0,
        backBulge: rings[0].backBulge ?? 0,
      };
    }
    const last = rings[rings.length - 1];
    if (yVal >= last.y) {
      return { rx: last.rx, rz: last.rz, offsetZ: last.offsetZ ?? 0, backBulge: last.backBulge ?? 0 };
    }
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i];
      const b = rings[i + 1];
      if (yVal >= a.y && yVal <= b.y) {
        const t = (yVal - a.y) / Math.max(1e-5, b.y - a.y);
        return {
          rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
          rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
          offsetZ: THREE.MathUtils.lerp(a.offsetZ ?? 0, b.offsetZ ?? 0, t),
          backBulge: THREE.MathUtils.lerp(a.backBulge ?? 0, b.backBulge ?? 0, t),
        };
      }
    }
    return { rx: last.rx, rz: last.rz, offsetZ: last.offsetZ ?? 0, backBulge: last.backBulge ?? 0 };
  };

  const computeBodiceBottomRadii = (bottomY: number, extraPad: number, overPantsFlare: boolean) => {
    const p = pad + extraPad;
    const lowerPad = pad * 0.86 + extraPad * 0.52;
    const easeX = lowerPad + (overPantsFlare ? 0.0016 * sc : 0.0008);
    const easeZ = lowerPad + (overPantsFlare ? 0.0014 * sc : 0.0008);
    const matched = computeHipMatchedRing(bottomY, easeX, easeZ);
    return {
      p,
      rx: matched.rx,
      rz: matched.rz,
      offsetZ: matched.offsetZ,
      backBulge: matched.backBulge,
    };
  };

  /**
   * Builds dense multi-ring hip-following slices from `bottomY` up to `waistY` so shirts
   * taper slimly into the waist while wrapping smoothly around the hip/waistband contour below!
   */
  const buildHipFollowingLowerRings = (
    bottomY: number,
    waistY: number,
    easeX: number,
    easeZ: number,
    waistRxBase: number,
    waistRzBase: number,
    waistOzBase: number,
  ): LoftRing[] => {
    const out: LoftRing[] = [];
    const span = waistY - bottomY;
    if (span <= 0.012) {
      const m = computeHipMatchedRing(bottomY, easeX, easeZ);
      out.push({
        y: bottomY,
        rx: Math.max(m.rx, waistRxBase * 0.96),
        rz: Math.max(m.rz, waistRzBase * 0.96),
        offsetZ: m.offsetZ,
        backBulge: m.backBulge,
      });
      return out;
    }

    const steps = Math.max(4, Math.ceil(span / 0.014));
    for (let i = 0; i < steps; i++) {
      const frac = i / steps;
      const y = bottomY + frac * span;
      const m = computeHipMatchedRing(y, easeX, easeZ);
      // Smooth gentle transition toward slim waist shape near top of lower section, NEVER pinching smaller than hip!
      const nearWaist = THREE.MathUtils.smoothstep(frac, 0.55, 1.0);
      const rx = Math.max(m.rx, THREE.MathUtils.lerp(m.rx, waistRxBase, nearWaist * 0.35));
      const rz = Math.max(m.rz, THREE.MathUtils.lerp(m.rz, waistRzBase, nearWaist * 0.35));
      const oz = THREE.MathUtils.lerp(m.offsetZ, waistOzBase, nearWaist * 0.45);
      const bb = m.backBulge * (1 - nearWaist * 0.55);
      out.push({ y, rx, rz, offsetZ: oz, backBulge: bb });
    }
    return out;
  };

  // Builds a sleek sculpted bodice with a slim tailored waist & lower hem that cleanly clears skirts/pants
  const buildFittedBodice = (
    bottomY: number,
    topY: number,
    extraPad: number,
    mat: THREE.Material,
    closedCollar = true,
    overPantsFlare = true,
    wrinkled = true,
  ) => {
    const p = pad + extraPad;
    const lowerPad = pad * 0.86 + extraPad * 0.52;
    const easeX = lowerPad + (overPantsFlare ? 0.0016 * sc : 0.0008);
    const easeZ = lowerPad + (overPantsFlare ? 0.0014 * sc : 0.0008);
    const waistY = isMale ? 0.020 : 0.016;
    const waistRxBase = (isMale ? 0.100 : 0.086) + (overPantsFlare ? 0.0014 : 0) + lowerPad;
    const waistRzBase = (isMale ? 0.075 : 0.065) + (overPantsFlare ? 0.0012 : 0) + lowerPad;
    const waistOzBase = isMale ? 0.004 : 0.008;

    const waistHip = computeHipMatchedRing(waistY, easeX * 0.88, easeZ * 0.88);
    const waistRx = Math.max(waistRxBase, waistHip.rx * 0.98);
    const waistRz = Math.max(waistRzBase, waistHip.rz * 0.98);
    const waistOffsetZ = THREE.MathUtils.lerp(waistOzBase, waistHip.offsetZ, 0.35);

    const lowerRings =
      bottomY < waistY - 0.008
        ? buildHipFollowingLowerRings(bottomY, waistY, easeX, easeZ, waistRx, waistRz, waistOffsetZ)
        : [];

    const rings: LoftRing[] = isMale
      ? [
          ...lowerRings,
          ...(bottomY <= waistY + 0.002
            ? [{ y: waistY, rx: waistRx, rz: waistRz, offsetZ: waistOffsetZ, abTone: 0.003 }]
            : [{ y: bottomY, rx: Math.max(waistRx, waistHip.rx), rz: Math.max(waistRz, waistHip.rz), offsetZ: waistOffsetZ, abTone: 0.003 }]),
          { y: 0.068, rx: 0.103 + (overPantsFlare ? 0.0015 : 0) + lowerPad, rz: 0.076 + (overPantsFlare ? 0.0012 : 0) + lowerPad, offsetZ: 0.004, abTone: 0.003 },
          { y: 0.120, rx: 0.121 + p, rz: 0.081 + p, offsetZ: 0.002, latFlare: 0.009 },
          { y: 0.154, rx: 0.134 + p, rz: 0.085 + p, offsetZ: 0.000, pecBulge: 0.008, latFlare: 0.011 },
          { y: 0.190, rx: 0.141 + p, rz: 0.086 + p, offsetZ: -0.001, pecBulge: 0.009, latFlare: 0.013 },
        ]
      : [
          ...lowerRings,
          ...(bottomY <= waistY + 0.002
            ? [{ y: waistY, rx: waistRx, rz: waistRz, offsetZ: waistOffsetZ }]
            : [{ y: bottomY, rx: Math.max(waistRx, waistHip.rx), rz: Math.max(waistRz, waistHip.rz), offsetZ: waistOffsetZ }]),
          { y: 0.066, rx: 0.0825 + (overPantsFlare ? 0.0012 : 0) + lowerPad, rz: 0.065 + (overPantsFlare ? 0.0010 : 0) + lowerPad, offsetZ: 0.011 },
          { y: 0.122, rx: 0.093 + p, rz: 0.071 + p, offsetZ: 0.005, bustBulge: 0.012 },
          { y: 0.174, rx: 0.106 + p, rz: 0.076 + p, offsetZ: -0.001, bustBulge: 0.031 },
        ];

    if (closedCollar) {
      if (isMale) {
        rings.push(
          { y: 0.228, rx: 0.143 + p, rz: 0.083 + p, offsetZ: -0.004, pecBulge: 0.006, latFlare: 0.009 },
          { y: 0.260, rx: 0.121 + p, rz: 0.069 + p, offsetZ: -0.008 },
          { y: 0.274, rx: 0.082 + p * 0.65, rz: 0.058 + p * 0.65, offsetZ: -0.010 },
          { y: 0.281, rx: 0.052 + p * 0.40, rz: 0.050 + p * 0.40, offsetZ: -0.010 },
          { y: 0.283, rx: 0.040, rz: 0.041, offsetZ: -0.010 },
        );
      } else {
        rings.push(
          { y: 0.220, rx: 0.118 + p, rz: 0.074 + p, offsetZ: -0.005, bustBulge: 0.015 },
          { y: 0.254, rx: 0.116 + p, rz: 0.068 + p, offsetZ: -0.009 },
          { y: 0.270, rx: 0.078 + p * 0.65, rz: 0.053 + p * 0.65, offsetZ: -0.010 },
          { y: 0.279, rx: 0.044 + p * 0.40, rz: 0.043 + p * 0.40, offsetZ: -0.010 },
          // Inner collar rim seated flush into slimmer female neck base
          { y: 0.281, rx: 0.031, rz: 0.032, offsetZ: -0.010 },
        );
      }
    } else {
      rings.push(
        isMale
          ? { y: topY, rx: 0.135 + p, rz: 0.083 + p, offsetZ: -0.004, pecBulge: 0.006, latFlare: 0.009 }
          : { y: topY, rx: 0.100 + p, rz: 0.068 + p, offsetZ: -0.005, bustBulge: 0.014 },
      );
    }

    const smoothedRings = smoothGarmentLowerProfile(rings, isMale ? 0.055 : 0.045);
    const ampScale = !closedCollar ? 0.68 : extraPad <= 0.0025 ? 0.55 : 1.0;
    const bodiceGeom = wrinkled
      ? buildWrinkledBodyLoft(smoothedRings, bottomY, topY, ampScale)
      : createSculptedLoft(smoothedRings, 44, true, true);

    return makeMesh(bodiceGeom, mat, 'TopBodice');
  };

  // Adds a crisp, flush stitched bottom fabric hem lip matching the exact hip-following bodice contour
  const addBottomHemEdge = (y: number, rx: number, rz: number, offsetZ: number, mat: THREE.Material, thickness = 0.0024) => {
    const hem = makeMesh(new THREE.TorusGeometry(rx, thickness, 10, 42), mat, 'TopBottomHem');
    hem.rotation.x = Math.PI * 0.5;
    hem.scale.set(1.0, rz / rx, 1.0);
    hem.position.set(0, y, offsetZ);
    tSlot.add(hem);
  };

  // Exact bodice front-surface contour sampler so chest accessories (collars, ties, straps, badges, aprons)
  // always hug the curved male/female chest with zero floating wedges or awkward clipping.
  const evalLoftRingFrontZ = (ring: LoftRing, xPos: number) => {
    const sinT = THREE.MathUtils.clamp(xPos / Math.max(0.018, ring.rx), -0.92, 0.92);
    const cosT = Math.sqrt(Math.max(0.01, 1 - sinT * sinT));
    let z = (ring.offsetZ ?? 0) + cosT * ring.rz;
    if (ring.bustBulge && cosT > 0.1) {
      const dualPeak = Math.exp(-Math.pow((Math.abs(sinT) - 0.44) / 0.34, 2));
      z += Math.pow(cosT, 1.5) * dualPeak * ring.bustBulge;
    }
    if (ring.pecBulge && cosT > 0.12) {
      const pecPlateau = Math.exp(-Math.pow(Math.abs(sinT) / 0.70, 4));
      const sternumDip = 1 - 0.18 * Math.exp(-Math.pow(sinT / 0.12, 2));
      const frontMask = Math.min(1, Math.pow(Math.max(0, (cosT - 0.12) / 0.88), 0.72));
      const centerFlatten = Math.pow(Math.max(0, cosT), 2.4) * Math.exp(-Math.pow(sinT / 0.55, 2));
      z -= centerFlatten * ring.pecBulge * 0.42;
      z += frontMask * pecPlateau * sternumDip * ring.pecBulge;
    }
    return z;
  };

  const getUpperBodiceProfile = (extraPad: number, overPantsFlare = true): LoftRing[] => {
    const p = pad + extraPad;
    const lowerPad = pad * 0.86 + extraPad * 0.52;
    const easeX = lowerPad + (overPantsFlare ? 0.0016 * sc : 0.0008);
    const easeZ = lowerPad + (overPantsFlare ? 0.0014 * sc : 0.0008);
    const waistY = isMale ? 0.020 : 0.016;
    const waistRxBase = (isMale ? 0.100 : 0.086) + (overPantsFlare ? 0.0014 : 0) + lowerPad;
    const waistRzBase = (isMale ? 0.075 : 0.065) + (overPantsFlare ? 0.0012 : 0) + lowerPad;
    const waistOzBase = isMale ? 0.004 : 0.008;
    const waistHip = computeHipMatchedRing(waistY, easeX * 0.88, easeZ * 0.88);
    const waistRx = Math.max(waistRxBase, waistHip.rx * 0.98);
    const waistRz = Math.max(waistRzBase, waistHip.rz * 0.98);
    const waistOffsetZ = THREE.MathUtils.lerp(waistOzBase, waistHip.offsetZ, 0.35);
    const lowHip = computeHipMatchedRing(-0.08, easeX, easeZ);

    return isMale
      ? [
          { y: -0.08, rx: lowHip.rx, rz: lowHip.rz, offsetZ: lowHip.offsetZ },
          { y: waistY, rx: waistRx, rz: waistRz, offsetZ: waistOffsetZ },
          { y: 0.068, rx: 0.103 + (overPantsFlare ? 0.0015 : 0) + lowerPad, rz: 0.076 + (overPantsFlare ? 0.0012 : 0) + lowerPad, offsetZ: 0.004 },
          { y: 0.120, rx: 0.121 + p, rz: 0.081 + p, offsetZ: 0.002 },
          { y: 0.154, rx: 0.134 + p, rz: 0.085 + p, offsetZ: 0.000, pecBulge: 0.008 },
          { y: 0.190, rx: 0.141 + p, rz: 0.086 + p, offsetZ: -0.001, pecBulge: 0.009 },
          { y: 0.228, rx: 0.143 + p, rz: 0.083 + p, offsetZ: -0.004, pecBulge: 0.006 },
          { y: 0.260, rx: 0.121 + p, rz: 0.069 + p, offsetZ: -0.008 },
          { y: 0.274, rx: 0.082 + p * 0.65, rz: 0.058 + p * 0.65, offsetZ: -0.010 },
          { y: 0.281, rx: 0.052 + p * 0.40, rz: 0.050 + p * 0.40, offsetZ: -0.010 },
        ]
      : [
          { y: -0.08, rx: lowHip.rx, rz: lowHip.rz, offsetZ: lowHip.offsetZ },
          { y: waistY, rx: waistRx, rz: waistRz, offsetZ: waistOffsetZ },
          { y: 0.066, rx: 0.0825 + (overPantsFlare ? 0.0012 : 0) + lowerPad, rz: 0.065 + (overPantsFlare ? 0.0010 : 0) + lowerPad, offsetZ: 0.011 },
          { y: 0.122, rx: 0.093 + p, rz: 0.071 + p, offsetZ: 0.005, bustBulge: 0.012 },
          { y: 0.174, rx: 0.106 + p, rz: 0.076 + p, offsetZ: -0.001, bustBulge: 0.031 },
          { y: 0.220, rx: 0.118 + p, rz: 0.074 + p, offsetZ: -0.005, bustBulge: 0.015 },
          { y: 0.254, rx: 0.116 + p, rz: 0.068 + p, offsetZ: -0.009 },
          { y: 0.270, rx: 0.078 + p * 0.65, rz: 0.053 + p * 0.65, offsetZ: -0.010 },
          { y: 0.279, rx: 0.044 + p * 0.40, rz: 0.043 + p * 0.40, offsetZ: -0.010 },
        ];
  };

  const sampleBodiceFrontZ = (y: number, x: number, extraPad: number, overPantsFlare = true): number => {
    const prof = getUpperBodiceProfile(extraPad, overPantsFlare);
    if (y <= prof[0].y) return evalLoftRingFrontZ(prof[0], x);
    for (let i = 0; i < prof.length - 1; i++) {
      const a = prof[i];
      const b = prof[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = (y - a.y) / Math.max(1e-5, b.y - a.y);
        return THREE.MathUtils.lerp(evalLoftRingFrontZ(a, x), evalLoftRingFrontZ(b, x), t);
      }
    }
    return evalLoftRingFrontZ(prof[prof.length - 1], x);
  };

  const sampleBodiceSurface = (y: number, x: number, extraPad: number, overPantsFlare = true) => {
    const z = sampleBodiceFrontZ(y, x, extraPad, overPantsFlare);
    const dy = 0.010;
    const dx = 0.010;
    const dzdy = (sampleBodiceFrontZ(y + dy, x, extraPad, overPantsFlare) - sampleBodiceFrontZ(y - dy, x, extraPad, overPantsFlare)) / (2 * dy);
    const dzdx = (sampleBodiceFrontZ(y, x + dx, extraPad, overPantsFlare) - sampleBodiceFrontZ(y, x - dx, extraPad, overPantsFlare)) / (2 * dx);
    // Align local +Z face of thin chest panels along outward surface normal (-dzdx, -dzdy, 1)
    const pitchX = THREE.MathUtils.clamp(Math.atan2(dzdy, 1), -0.58, 0.58);
    const yawY = THREE.MathUtils.clamp(Math.atan2(-dzdx, 1), -0.68, 0.68);
    return { z, pitchX, yawY };
  };

  // Builds a smooth contoured 3D fabric strip/panel hugging the exact bodice surface along any path
  const buildChestContourStrip = (
    ctrlPts: Array<{ x: number; y: number; w: number }>,
    extraPad: number,
    thickness: number,
    mat: THREE.Material,
    name: string,
    opts: { segsAlong?: number; segsAcross?: number; overPantsFlare?: boolean } = {},
  ): THREE.Mesh => {
    const segsAlong = opts.segsAlong ?? 14;
    const segsAcross = opts.segsAcross ?? 4;
    const overPantsFlare = opts.overPantsFlare ?? true;

    const sampleCtrl = (t: number) => {
      const f = THREE.MathUtils.clamp(t, 0, 1) * (ctrlPts.length - 1);
      const i0 = Math.min(ctrlPts.length - 2, Math.floor(f));
      const frac = f - i0;
      const a = ctrlPts[i0];
      const b = ctrlPts[i0 + 1];
      return {
        x: THREE.MathUtils.lerp(a.x, b.x, frac),
        y: THREE.MathUtils.lerp(a.y, b.y, frac),
        w: THREE.MathUtils.lerp(a.w, b.w, frac),
      };
    };

    const rows = segsAlong + 1;
    const cols = segsAcross + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const frontGrid: Array<[number, number, number]> = [];
    const backGrid: Array<[number, number, number]> = [];

    for (let r = 0; r < rows; r++) {
      const v = r / segsAlong;
      const cur = sampleCtrl(v);
      const prev = sampleCtrl(Math.max(0, v - 0.02));
      const next = sampleCtrl(Math.min(1, v + 0.02));
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const dx = tx / tLen;
      const dy = ty / tLen;
      // Ensure side x along always faces +Z
      let px = dy;
      let py = -dx;
      if (px * dy - py * dx < 0) {
        px = -px;
        py = -py;
      }

      for (let c = 0; c < cols; c++) {
        const u = c / segsAcross;
        const off = (u - 0.5) * cur.w;
        const vx = cur.x + px * off;
        const vy = cur.y + py * off;
        const baseZ = sampleBodiceFrontZ(vy, vx, extraPad, overPantsFlare);
        frontGrid.push([vx, vy, baseZ + thickness]);
        backGrid.push([vx, vy, baseZ - 0.0018]);
      }
    }

    // Front surface vertices (0 .. rows*cols - 1)
    for (let i = 0; i < frontGrid.length; i++) {
      const [x, y, z] = frontGrid[i];
      positions.push(x, y, z);
      const r = Math.floor(i / cols);
      const c = i % cols;
      uvs.push(c / segsAcross, r / segsAlong);
    }
    const backOffset = frontGrid.length;
    for (let i = 0; i < backGrid.length; i++) {
      const [x, y, z] = backGrid[i];
      positions.push(x, y, z);
      const r = Math.floor(i / cols);
      const c = i % cols;
      uvs.push(c / segsAcross, r / segsAlong);
    }

    // Front faces (+Z)
    for (let r = 0; r < segsAlong; r++) {
      for (let c = 0; c < segsAcross; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    // Perimeter thin edges so strip looks like real thick fabric/leather
    const addRimQuad = (f0: number, f1: number, b0: number, b1: number) => {
      indices.push(f0, b0, f1, f1, b0, b1);
    };
    for (let r = 0; r < segsAlong; r++) {
      // Left edge (c = 0)
      const fl0 = r * cols;
      const fl1 = (r + 1) * cols;
      addRimQuad(fl1, fl0, backOffset + fl1, backOffset + fl0);
      // Right edge (c = segsAcross)
      const fr0 = r * cols + segsAcross;
      const fr1 = (r + 1) * cols + segsAcross;
      addRimQuad(fr0, fr1, backOffset + fr0, backOffset + fr1);
    }
    for (let c = 0; c < segsAcross; c++) {
      // Bottom/start edge (r = 0)
      addRimQuad(c, c + 1, backOffset + c, backOffset + c + 1);
      // Top/end edge (r = segsAlong)
      const t0 = segsAlong * cols + c;
      addRimQuad(t0 + 1, t0, backOffset + t0 + 1, backOffset + t0);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return makeMesh(geom, mat, name);
  };

  if (effectiveStyle === 'tank_top') {
    const tankMainMat = isMandatoryBaseTank ? mats.modestyBase : mats.topMain;
    const tankAccentMat = isMandatoryBaseTank ? mats.modestyTrim : mats.topAccent;
    const tankBottomY = shiftBottom(isMale ? -0.046 : -0.044);
    const tankTopY = isMale ? 0.222 : 0.205;
    tSlot.add(buildFittedBodice(tankBottomY, tankTopY, isMale ? 0.002 : 0.0, tankMainMat, false, false));

    ([-1, 1] as const).forEach((s) => {
      const strapPts = isMale
        ? [
            new THREE.Vector3(s * 0.078, 0.206, 0.078),
            new THREE.Vector3(s * 0.090, 0.250, 0.034),
            new THREE.Vector3(s * 0.092, 0.269, -0.012),
            new THREE.Vector3(s * 0.086, 0.249, -0.056),
            new THREE.Vector3(s * 0.078, 0.206, -0.078),
          ]
        : [
            new THREE.Vector3(s * 0.066, 0.198, 0.066),
            new THREE.Vector3(s * 0.076, 0.246, 0.029),
            new THREE.Vector3(s * 0.078, 0.264, -0.012),
            new THREE.Vector3(s * 0.072, 0.244, -0.051),
            new THREE.Vector3(s * 0.064, 0.198, -0.070),
          ];
      const strapCurve = new THREE.CatmullRomCurve3(strapPts);
      const strap = makeMesh(
        new THREE.TubeGeometry(strapCurve, 22, (isMale ? 0.0175 : 0.013) * sc, 10, false),
        tankMainMat,
        'TankStrap',
      );
      strap.scale.set(isMale ? 1.28 : 1.2, 1, 0.68);
      tSlot.add(strap);
    });

    const b = computeBodiceBottomRadii(tankBottomY, isMale ? 0.002 : 0.0, false);
    const waistSeam = makeMesh(new THREE.TorusGeometry(b.rx, 0.0022, 8, 40), tankAccentMat, 'WaistSeam');
    waistSeam.rotation.x = Math.PI * 0.5;
    waistSeam.scale.set(1.0, b.rz / b.rx, 1.0);
    waistSeam.position.set(0, tankBottomY + 0.001, b.offsetZ);
    tSlot.add(waistSeam);
  } else if (style === 't_shirt') {
    const teeBottomY = shiftBottom(-0.062);
    tSlot.add(buildFittedBodice(teeBottomY, collarY, 0.004, mats.topMain, true, true, true));
    const b = computeBodiceBottomRadii(teeBottomY, 0.004, true);
    addBottomHemEdge(teeBottomY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.0024);
    const collar = makeMesh(new THREE.TorusGeometry(collarR, 0.0072, 12, 28), mats.topAccent, 'TShirtCollar');
    collar.rotation.x = Math.PI * 0.5;
    collar.scale.set(1.02, 0.96, 1.0);
    collar.position.set(0, collarY, collarZ);
    tSlot.add(collar);
    addSleeveSet(rig, 'short', mats.topMain, mats.topAccent, sc, bodyType);
  } else if (style === 'blouse') {
    const blouseBottomY = shiftBottom(-0.058);
    tSlot.add(buildFittedBodice(blouseBottomY, collarY, 0.0035, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(blouseBottomY, 0.0035, true);
    addBottomHemEdge(blouseBottomY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.0022);
    const neckTrim = makeMesh(new THREE.TorusGeometry(collarR - 0.001, 0.0064, 10, 28), mats.topAccent, 'BlouseNeckTrim');
    neckTrim.rotation.x = Math.PI * 0.5;
    neckTrim.position.set(0, collarY, collarZ);
    tSlot.add(neckTrim);
    ([-1, 1] as const).forEach((s) => {
      const flap = makeMesh(new THREE.SphereGeometry(isMale ? 0.044 : 0.039, 18, 14), mats.topAccent, 'BlouseCollar');
      flap.scale.set(1.12, 0.22, 0.92);
      flap.position.set(s * (isMale ? 0.042 : 0.034), isMale ? 0.274 : 0.266, isMale ? 0.036 : 0.028);
      flap.rotation.set(0.38, s * 0.28, -s * 0.22);
      tSlot.add(flap);
    });
    for (let i = 0; i < 4; i++) {
      const btn = makeMesh(new THREE.SphereGeometry(0.0054, 10, 8), mats.topAccent, `Button_${i}`);
      btn.position.set(0, 0.19 - i * 0.052, (isMale ? 0.099 : 0.090) + (i === 0 ? 0.004 : 0));
      tSlot.add(btn);
    }
    addSleeveSet(rig, 'puffed', mats.topMain, mats.topAccent, sc, bodyType);
  } else if (style === 'sweater') {
    const swBodyBottomY = shiftBottom(-0.054);
    tSlot.add(buildFittedBodice(swBodyBottomY, collarY, 0.008, mats.topMain, true, true));
    // Cozy turtleneck collar hugging the slimmer neck neatly
    const neckRib = makeMesh(
      new THREE.CylinderGeometry(isMale ? 0.049 : 0.040, isMale ? 0.058 : 0.048, 0.052, 26),
      mats.topAccent,
      'Turtleneck',
    );
    neckRib.position.set(0, isMale ? 0.292 : 0.286, collarZ);
    tSlot.add(neckRib);
    // Snug ribbed knit waist cuff dynamically tracking the exact hip circumference at any shirt length
    const swEaseX = (0.0145 + 0.004) * sc;
    const swEaseZ = (0.0135 + 0.0035) * sc;
    const swBotY = swBodyBottomY - 0.022;
    const swMidY = swBodyBottomY - 0.010;
    const swTopY = swBodyBottomY + 0.004;
    const swBot = computeHipMatchedRing(swBotY, swEaseX * 0.90, swEaseZ * 0.90);
    const swMid = computeHipMatchedRing(swMidY, swEaseX * 0.95, swEaseZ * 0.95);
    const swTop = computeHipMatchedRing(swTopY, swEaseX, swEaseZ);
    const hem = makeMesh(
      createSculptedLoft(
        [
          { y: swBotY, rx: swBot.rx, rz: swBot.rz, offsetZ: swBot.offsetZ, backBulge: swBot.backBulge },
          { y: swMidY, rx: swMid.rx, rz: swMid.rz, offsetZ: swMid.offsetZ, backBulge: swMid.backBulge },
          { y: swTopY, rx: swTop.rx, rz: swTop.rz, offsetZ: swTop.offsetZ, backBulge: swTop.backBulge },
        ],
        44,
        true,
        true,
      ),
      mats.topAccent,
      'SweaterHem',
    );
    tSlot.add(hem);
    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.06, bodyType);
  } else if (style === 'hoodie') {
    // Cozy hoodie silhouette whose lower body & ribbed waistband ALWAYS track actual hip/thigh diameter at any length
    const hEaseX = 0.0138 * sc;
    const hEaseZ = 0.0128 * sc;
    const hBodyBotY = shiftBottom(-0.060);
    const hHemBotY = hBodyBotY - 0.026;
    const hHemMidY = hBodyBotY - 0.013;
    const hHemTopY = hBodyBotY + 0.002;
    const hWaistY = isMale ? 0.052 : 0.048;

    const hBot = computeHipMatchedRing(hHemBotY, hEaseX * 0.88, hEaseZ * 0.88);
    const hHemMid = computeHipMatchedRing(hHemMidY, hEaseX * 0.94, hEaseZ * 0.94);
    const hHemTop = computeHipMatchedRing(hHemTopY, hEaseX, hEaseZ);
    const hWaistHip = computeHipMatchedRing(hWaistY, hEaseX * 1.05, hEaseZ * 1.05);
    const hWaistRx = Math.max((isMale ? 0.136 : 0.120) * sc, hWaistHip.rx);
    const hWaistRz = Math.max((isMale ? 0.100 : 0.092) * sc, hWaistHip.rz);
    const hWaistOz = THREE.MathUtils.lerp(isMale ? 0.002 : 0.003, hWaistHip.offsetZ, 0.35);

    const hoodieLowerRings = buildHipFollowingLowerRings(
      hBodyBotY,
      hWaistY,
      hEaseX * 1.04,
      hEaseZ * 1.04,
      hWaistRx,
      hWaistRz,
      hWaistOz,
    );

    const rawHoodieRings: LoftRing[] = isMale
      ? [
          ...hoodieLowerRings,
          { y: hWaistY, rx: hWaistRx, rz: hWaistRz, offsetZ: hWaistOz },
          { y: 0.148, rx: 0.152 * sc, rz: 0.104 * sc, offsetZ: -0.001, pecBulge: 0.007, latFlare: 0.010 },
          { y: 0.210, rx: 0.154 * sc, rz: 0.102 * sc, offsetZ: -0.003, pecBulge: 0.006, latFlare: 0.009 },
          { y: 0.256, rx: 0.144 * sc, rz: 0.088 * sc, offsetZ: -0.007 },
          { y: 0.274, rx: 0.090 * sc, rz: 0.068 * sc, offsetZ: -0.009 },
          { y: 0.283, rx: 0.056 * sc, rz: 0.054 * sc, offsetZ: -0.010 },
          { y: 0.285, rx: 0.041, rz: 0.042, offsetZ: -0.010 },
        ]
      : [
          ...hoodieLowerRings,
          { y: hWaistY, rx: hWaistRx, rz: hWaistRz, offsetZ: hWaistOz },
          { y: 0.122, rx: 0.123 * sc, rz: 0.094 * sc, offsetZ: 0.001, bustBulge: 0.014 },
          // Explicit bust-level ring with full draped clearance so bare chest never pokes through hoodie front
          { y: 0.174, rx: 0.126 * sc, rz: 0.098 * sc, offsetZ: -0.001, bustBulge: 0.026 },
          { y: 0.218, rx: 0.127 * sc, rz: 0.089 * sc, offsetZ: -0.004, bustBulge: 0.014 },
          { y: 0.252, rx: 0.125 * sc, rz: 0.082 * sc, offsetZ: -0.008 },
          { y: 0.272, rx: 0.082 * sc, rz: 0.061 * sc, offsetZ: -0.010 },
          { y: 0.280, rx: 0.047 * sc, rz: 0.046 * sc, offsetZ: -0.010 },
          { y: 0.282, rx: 0.032, rz: 0.033, offsetZ: -0.010 },
        ];
    const hoodieRings = smoothGarmentLowerProfile(rawHoodieRings, isMale ? 0.142 : 0.124);

    tSlot.add(
      makeMesh(
        buildWrinkledBodyLoft(hoodieRings, hoodieRings[0].y, hoodieRings[hoodieRings.length - 1].y, 1.05),
        mats.topMain,
        'HoodieBody',
      ),
    );
    // Flush, snug elastic ribbed waistband cuff hugging the exact hip diameter with zero gap
    const hoodieHem = makeMesh(
      createSculptedLoft(
        [
          { y: hHemBotY, rx: hBot.rx, rz: hBot.rz, offsetZ: hBot.offsetZ, backBulge: hBot.backBulge },
          { y: hHemMidY, rx: hHemMid.rx, rz: hHemMid.rz, offsetZ: hHemMid.offsetZ, backBulge: hHemMid.backBulge },
          { y: hHemTopY, rx: hHemTop.rx, rz: hHemTop.rz, offsetZ: hHemTop.offsetZ, backBulge: hHemTop.backBulge },
        ],
        44,
        true,
        true,
      ),
      mats.topAccent,
      'HoodieBottomHem',
    );
    tSlot.add(hoodieHem);

    // Collar ring bridging hood seamlessly into the slimmer neckline
    const neckRingR = (isMale ? 0.057 : 0.047) * sc;
    const neckRingY = isMale ? 0.285 : 0.279;
    const hoodNeck = makeMesh(new THREE.TorusGeometry(neckRingR, 0.011, 12, 28), mats.topMain, 'HoodieNeckRing');
    hoodNeck.rotation.x = Math.PI * 0.5;
    hoodNeck.position.set(0, neckRingY, collarZ);
    tSlot.add(hoodNeck);
    // Sculpted relaxed hood resting behind shoulders
    const hood = makeMesh(new THREE.SphereGeometry(isMale ? 0.088 : 0.082, 24, 18), mats.topMain, 'HoodieHood');
    hood.scale.set(1.18, 0.72, 0.92);
    hood.position.set(0, isMale ? 0.256 : 0.250, isMale ? -0.085 : -0.078);
    tSlot.add(hood);
    // Contoured kangaroo pocket dynamically hugging the front of the hip-adapted hoodie
    const pktBotY = Math.min(0.010, Math.max(hBodyBotY + 0.004, -0.056 - Math.max(-0.025, lenExtra * 0.42)));
    const pktMidY = pktBotY + 0.032;
    const pktTopY = pktBotY + 0.068;
    const pktRingBot = computeHipMatchedRing(pktBotY, hEaseX * 1.04, hEaseZ * 1.04);
    const pktRingMid = computeHipMatchedRing(pktMidY, hEaseX * 1.04, hEaseZ * 1.04);
    const pktRingTop = computeHipMatchedRing(pktTopY, hEaseX * 1.04, hEaseZ * 1.04);
    const pocket = makeMesh(
      createSculptedLoft(
        [
          { y: pktBotY, rx: Math.min(pktRingBot.rx * 0.62, (isMale ? 0.082 : 0.076) * sc), rz: 0.012 * sc, offsetZ: pktRingBot.rz + pktRingBot.offsetZ - 0.004 },
          { y: pktMidY, rx: Math.min(pktRingMid.rx * 0.60, (isMale ? 0.080 : 0.074) * sc), rz: 0.014 * sc, offsetZ: pktRingMid.rz + pktRingMid.offsetZ - 0.004 },
          { y: pktTopY, rx: Math.min(Math.max(pktRingTop.rx, hWaistRx) * 0.50, (isMale ? 0.064 : 0.058) * sc), rz: 0.011 * sc, offsetZ: Math.max(pktRingTop.rz + pktRingTop.offsetZ, hWaistRz + hWaistOz) - 0.005 },
        ],
        24,
        true,
        true,
      ),
      mats.topAccent,
      'HoodiePocket',
    );
    tSlot.add(pocket);

    // Exact surface-contour sampler matching createSculptedLoft so drawstrings hug the chest with zero gap or clipping
    const sampleRingFrontZ = (ring: LoftRing, xPos: number) => {
      const sinT = THREE.MathUtils.clamp(xPos / Math.max(0.015, ring.rx), -0.92, 0.92);
      const cosT = Math.sqrt(Math.max(0.01, 1 - sinT * sinT));
      let z = (ring.offsetZ ?? 0) + cosT * ring.rz;
      if (ring.bustBulge && cosT > 0.1) {
        const dualPeak = Math.exp(-Math.pow((Math.abs(sinT) - 0.44) / 0.34, 2));
        z += Math.pow(cosT, 1.5) * dualPeak * ring.bustBulge;
      }
      if (ring.pecBulge && cosT > 0.12) {
        const pecPlateau = Math.exp(-Math.pow(Math.abs(sinT) / 0.70, 4));
        const sternumDip = 1 - 0.18 * Math.exp(-Math.pow(sinT / 0.12, 2));
        const frontMask = Math.min(1, Math.pow(Math.max(0, (cosT - 0.12) / 0.88), 0.72));
        const centerFlatten = Math.pow(Math.max(0, cosT), 2.4) * Math.exp(-Math.pow(sinT / 0.55, 2));
        z -= centerFlatten * ring.pecBulge * 0.42;
        z += frontMask * pecPlateau * sternumDip * ring.pecBulge;
      }
      return z;
    };
    const sampleHoodieFrontZ = (yVal: number, xPos: number) => {
      for (let i = 0; i < hoodieRings.length - 1; i++) {
        const a = hoodieRings[i];
        const b = hoodieRings[i + 1];
        if (yVal >= a.y && yVal <= b.y) {
          const t = (yVal - a.y) / Math.max(1e-5, b.y - a.y);
          return THREE.MathUtils.lerp(sampleRingFrontZ(a, xPos), sampleRingFrontZ(b, xPos), t);
        }
      }
      return sampleRingFrontZ(hoodieRings[hoodieRings.length - 1], xPos);
    };

    // Drawstrings anchored physically into the hoodie collar rim and draping flush over the chest surface
    const cordR = 0.0032;
    const cordXBase = (isMale ? 0.020 : 0.017) * sc;
    const collarCenterZ = collarZ + Math.sqrt(Math.max(0.0004, neckRingR * neckRingR - cordXBase * cordXBase));
    ([-1, 1] as const).forEach((s) => {
      const cx0 = s * cordXBase * 0.88;
      const cxMid = s * cordXBase;
      const cxEnd = s * cordXBase * 1.04;
      const collarAttachZ = collarCenterZ + 0.007;

      // Small collar grommet eyelet where the drawstring emerges directly from the collar
      const eyelet = makeMesh(new THREE.TorusGeometry(cordR * 1.35, 0.0014, 8, 16), mats.topAccent, `HoodieEyelet_${s > 0 ? 'L' : 'R'}`);
      eyelet.position.set(cx0, neckRingY - 0.002, collarCenterZ + 0.009);
      eyelet.rotation.y = s * 0.32;
      tSlot.add(eyelet);

      const cordPts = [
        new THREE.Vector3(cx0, neckRingY - 0.001, collarAttachZ),
        new THREE.Vector3(cx0 * 1.05, neckRingY - 0.012, Math.max(collarAttachZ + 0.004, sampleHoodieFrontZ(neckRingY - 0.012, cx0) + cordR * 0.9)),
        new THREE.Vector3(cxMid, 0.252, sampleHoodieFrontZ(0.252, cxMid) + cordR * 0.85),
        new THREE.Vector3(cxMid, 0.218, sampleHoodieFrontZ(0.218, cxMid) + cordR * 0.85),
        new THREE.Vector3(cxEnd, 0.178, sampleHoodieFrontZ(0.178, cxEnd) + cordR * 0.85),
        new THREE.Vector3(cxEnd, 0.144, sampleHoodieFrontZ(0.144, cxEnd) + cordR * 0.85),
      ];
      const cordCurve = new THREE.CatmullRomCurve3(cordPts);
      const cord = makeMesh(
        new THREE.TubeGeometry(cordCurve, 24, cordR, 10, false),
        mats.topAccent,
        `HoodieCord_${s > 0 ? 'L' : 'R'}`,
      );
      tSlot.add(cord);

      const lastPt = cordPts[cordPts.length - 1];
      const aglet = makeMesh(
        new THREE.SphereGeometry(cordR * 1.15, 10, 8),
        mats.topAccent,
        `HoodieCordTip_${s > 0 ? 'L' : 'R'}`,
      );
      aglet.scale.set(1, 1.55, 1);
      aglet.position.copy(lastPt);
      tSlot.add(aglet);
    });
    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.08, bodyType);
  } else if (style === 'jacket') {
    const innerTeeBotY = shiftBottom(-0.056);
    const jBotY = shiftBottom(-0.072);
    // Inner crisp tee closed seamlessly at the collar & following hip diameter
    tSlot.add(buildFittedBodice(innerTeeBotY, collarY, 0.002, mats.topAccent, true, true));
    const innerCollar = makeMesh(new THREE.TorusGeometry(collarR - 0.001, 0.0058, 10, 26), mats.topAccent, 'JacketInnerCollar');
    innerCollar.rotation.x = Math.PI * 0.5;
    innerCollar.position.set(0, collarY, collarZ);
    tSlot.add(innerCollar);
    // Open structured jacket halves dynamically following hip & thigh silhouette at any length
    const jWaistY = 0.05;
    const jLowerSlices = buildHipFollowingLowerRings(
      jBotY,
      jWaistY,
      0.0165 * sc,
      0.0155 * sc,
      isMale ? 0.132 : 0.118,
      isMale ? 0.098 : 0.090,
      0.002,
    );
    const jBot = computeHipMatchedRing(jBotY, 0.0165 * sc, 0.0155 * sc);
    const maxLowerRx = jLowerSlices.reduce((acc, r) => Math.max(acc, r.rx), jBot.rx);
    const jPanelHalfRx = Math.max(isMale ? 0.072 : 0.064, maxLowerRx * 0.54);
    const jPanelOffsetX = Math.max(isMale ? 0.068 : 0.056, maxLowerRx - jPanelHalfRx + 0.004);
    ([-1, 1] as const).forEach((s) => {
      const lowerPanelRings: LoftRing[] = jLowerSlices.map((sl) => ({
        y: sl.y,
        rx: Math.max(isMale ? 0.070 : 0.062, sl.rx * 0.54),
        rz: sl.rz,
        offsetZ: sl.offsetZ,
        backBulge: sl.backBulge,
      }));
      const rawPanelRings: LoftRing[] = isMale
        ? [
            ...lowerPanelRings,
            { y: 0.05, rx: 0.076, rz: Math.max(0.096, jBot.rz * 0.94), offsetZ: THREE.MathUtils.lerp(0.003, jBot.offsetZ, 0.4) },
            { y: 0.18, rx: 0.088, rz: 0.109, offsetZ: -0.001 },
            { y: 0.258, rx: 0.082, rz: 0.084, offsetZ: -0.007 },
            { y: 0.282, rx: 0.044, rz: 0.054, offsetZ: -0.009 },
          ]
        : [
            ...lowerPanelRings,
            { y: 0.05, rx: 0.064, rz: Math.max(0.088, jBot.rz * 0.92), offsetZ: THREE.MathUtils.lerp(0.002, jBot.offsetZ, 0.4) },
            { y: 0.18, rx: 0.071, rz: 0.094, offsetZ: -0.003 },
            { y: 0.256, rx: 0.066, rz: 0.073, offsetZ: -0.008 },
            { y: 0.274, rx: 0.036, rz: 0.046, offsetZ: -0.010 },
          ];
      const panel = makeMesh(
        createSculptedLoft(smoothGarmentLowerProfile(rawPanelRings, 0.145), 24, true, true),
        mats.topMain,
        `JacketHalf_${s > 0 ? 'L' : 'R'}`,
      );
      panel.position.set(s * jPanelOffsetX, 0, -0.002);
      tSlot.add(panel);
    });
    // Back bridge dynamically lengthened to match jBotY & hip radius
    const backHeight = 0.260 - jBotY;
    const backBridge = makeMesh(
      new THREE.CylinderGeometry(isMale ? 0.144 : 0.116, Math.max(isMale ? 0.130 : 0.120, maxLowerRx), backHeight, 28, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      mats.topMain,
      'JacketBack',
    );
    backBridge.scale.set(1, 1, Math.max(0.82, jBot.rz / Math.max(0.12, maxLowerRx)));
    backBridge.position.set(0, (0.260 + jBotY) * 0.5, -0.011 + jBot.offsetZ * 0.5);
    tSlot.add(backBridge);
    const jCollar = makeMesh(new THREE.TorusGeometry(isMale ? 0.058 : 0.048, 0.010, 10, 26, Math.PI * 1.4), mats.topMain, 'JacketCollar');
    jCollar.rotation.x = Math.PI * 0.5;
    jCollar.rotation.z = Math.PI * 0.8;
    jCollar.position.set(0, collarY, collarZ - 0.001);
    tSlot.add(jCollar);
    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.08, bodyType);
  } else if (style === 'dress') {
    tSlot.add(buildFittedBodice(-0.020, collarY, 0.003, mats.topMain, true, false));
    const dressCollar = makeMesh(new THREE.TorusGeometry(collarR - 0.001, 0.0058, 10, 28), mats.topAccent, 'DressCollar');
    dressCollar.rotation.x = Math.PI * 0.5;
    dressCollar.position.set(0, collarY, collarZ);
    tSlot.add(dressCollar);
    // Flared A-line dress skirt whose hem scales cleanly with topLength while clearing full hip & thighs
    const dWaist = computeHipMatchedRing(0.012, 0.010 * sc, 0.009 * sc);
    const dHip = computeHipMatchedRing(-0.10, 0.026 * sc, 0.024 * sc);
    const waistRx = Math.max((isMale ? 0.114 : 0.104) * sc, dWaist.rx);
    const waistRz = Math.max((isMale ? 0.088 : 0.082) * sc, dWaist.rz);
    const hipRx = Math.max(0.145 * sc, dHip.rx);
    const hipRz = Math.max(0.116 * sc, dHip.rz);
    const skirtBottomY = THREE.MathUtils.clamp(-0.34 - lenExtra * 1.15, -0.58, -0.18);
    const skirtMidY = THREE.MathUtils.lerp(-0.10, skirtBottomY, 0.5);
    const skirtFlareRatio = Math.max(1.18, 1.54 + (-0.34 - skirtBottomY) * 0.65);
    mats.topMain.side = THREE.DoubleSide;
    const skirt = makeMesh(
      createWindSkirtGeometry(
        [
          { y: skirtBottomY, rx: hipRx * skirtFlareRatio, rz: hipRz * (skirtFlareRatio + 0.04), offsetZ: dHip.offsetZ },
          { y: skirtMidY, rx: hipRx * ((1 + skirtFlareRatio) * 0.5), rz: hipRz * ((1 + skirtFlareRatio) * 0.5 + 0.02), offsetZ: dHip.offsetZ },
          { y: -0.10, rx: hipRx, rz: hipRz, offsetZ: dHip.offsetZ },
          { y: 0.012, rx: waistRx, rz: waistRz, offsetZ: dWaist.offsetZ },
        ],
        {
          radSegs: 88,
          windAmp: 0.023 * sc,
          windDriftX: 0.009 * sc,
          windDriftZ: -0.005 * sc,
          hemWaveY: 0.017 * sc,
          phase: 0.45,
        },
      ),
      mats.topMain,
      'DressSkirt',
    );
    skirt.userData.isWindSkirt = true;
    tSlot.add(skirt);

    const sash = makeMesh(new THREE.TorusGeometry(waistRx, 0.0090, 10, 36), mats.topAccent, 'DressSash');
    sash.rotation.x = Math.PI * 0.5;
    sash.scale.set(1.0, waistRz / waistRx, 1.0);
    sash.position.set(0, 0.015, dWaist.offsetZ);
    tSlot.add(sash);
    addSleeveSet(rig, 'puffed', mats.topMain, mats.topAccent, sc, bodyType);
  } else if (style === 'school_uniform') {
    const suBottomY = shiftBottom(-0.056);
    tSlot.add(buildFittedBodice(suBottomY, collarY, 0.0042, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(suBottomY, 0.0042, true);
    addBottomHemEdge(suBottomY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.0022);
    const sailorNeck = makeMesh(new THREE.TorusGeometry(collarR + 0.001, 0.0068, 10, 26), mats.topAccent, 'SailorNeckRim');
    sailorNeck.rotation.x = Math.PI * 0.5;
    sailorNeck.position.set(0, collarY, collarZ);
    tSlot.add(sailorNeck);
    const backCollar = makeMesh(new THREE.BoxGeometry(isMale ? 0.214 : 0.178, 0.106, 0.014), mats.topAccent, 'SailorCollarBack');
    backCollar.position.set(0, isMale ? 0.226 : 0.220, isMale ? -0.090 : -0.082);
    backCollar.rotation.x = 0.14;
    tSlot.add(backCollar);

    // Smooth chest-hugging Sailor V-Collar lapels curving naturally over the collarbone & sternum
    ([-1, 1] as const).forEach((s) => {
      const collarWing = buildChestContourStrip(
        [
          { x: s * 0.006, y: 0.176, w: 0.018 },
          { x: s * (isMale ? 0.036 : 0.030), y: 0.220, w: isMale ? 0.044 : 0.036 },
          { x: s * (isMale ? 0.068 : 0.056), y: 0.264, w: isMale ? 0.054 : 0.044 },
        ],
        0.005,
        0.0045,
        mats.topAccent,
        `SailorCollarFront_${s > 0 ? 'L' : 'R'}`,
      );
      tSlot.add(collarWing);
    });

    // Crisp colored sailor ribbon knot & contoured hanging tails seated flush on the sternum
    const tieSurf = sampleBodiceSurface(0.172, 0, 0.005);
    const tieKnot = makeMesh(new THREE.SphereGeometry(0.013, 14, 12), mats.topAccent, 'SailorTieKnot');
    tieKnot.scale.set(1.15, 0.92, 0.65);
    tieKnot.position.set(0, 0.172, tieSurf.z + 0.007);
    tieKnot.rotation.x = tieSurf.pitchX;
    tSlot.add(tieKnot);

    ([-1, 1] as const).forEach((s) => {
      const tieTail = buildChestContourStrip(
        [
          { x: s * 0.006, y: 0.168, w: 0.012 },
          { x: s * 0.016, y: 0.132, w: 0.018 },
          { x: s * 0.024, y: 0.098, w: 0.022 },
        ],
        0.005,
        0.0045,
        mats.topAccent,
        `SailorTieTail_${s > 0 ? 'L' : 'R'}`,
      );
      tSlot.add(tieTail);
    });
    addSleeveSet(rig, 'short', mats.topMain, mats.topAccent, sc, bodyType);
  } else if (style === 'casual_outfit') {
    tSlot.add(buildFittedBodice(shiftBottom(-0.058), collarY, 0.0025, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(shiftBottom(0.008), collarY, 0.0085, mats.topMain, true, true));
    const cardiTrim = makeMesh(new THREE.TorusGeometry(collarR + 0.002, 0.0068, 10, 28), mats.topMain, 'CardiganCollar');
    cardiTrim.rotation.x = Math.PI * 0.5;
    cardiTrim.position.set(0, collarY, collarZ);
    tSlot.add(cardiTrim);
    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.05, bodyType);
  } else if (style === 'fantasy_outfit') {
    const fBotY = shiftBottom(-0.084);
    tSlot.add(buildFittedBodice(fBotY, collarY, 0.006, mats.topMain, true, true));
    const goldCollar = makeMesh(new THREE.TorusGeometry(collarR + 0.002, 0.0080, 10, 28), mats.topAccent, 'FantasyCollar');
    goldCollar.rotation.x = Math.PI * 0.5;
    goldCollar.position.set(0, collarY, collarZ);
    tSlot.add(goldCollar);
    // Gold ornate belt dynamically hugging the hip-matched tunic waist
    const beltY = Math.max(fBotY + 0.020, -0.025);
    const beltRing = computeHipMatchedRing(beltY, (pad + 0.009) * sc, (pad + 0.008) * sc);
    const belt = makeMesh(new THREE.TorusGeometry(beltRing.rx, 0.0095, 10, 36), mats.topAccent, 'FantasyBelt');
    belt.rotation.x = Math.PI * 0.5;
    belt.scale.set(1, beltRing.rz / beltRing.rx, 1);
    belt.position.set(0, beltY, beltRing.offsetZ);
    tSlot.add(belt);

    // Shoulder pauldrons seated flush on the contoured shoulder slope
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperArm : rig.slots.clothRightUpperArm;
      const pauldron = makeMesh(
        new THREE.SphereGeometry(isMale ? 0.064 : 0.052, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
        mats.topAccent,
        'FantasyPauldron',
      );
      pauldron.position.set(s * (isMale ? 0.008 : 0.006), 0.004, -0.006);
      pauldron.rotation.z = -s * 0.45;
      uSlot.add(pauldron);
    });

    const cape = makeMesh(
      createSculptedLoft(
        [
          { y: -0.18 - Math.max(0, lenExtra * 0.8), rx: isMale ? 0.188 : 0.165, rz: 0.045, offsetZ: isMale ? -0.104 : -0.095 },
          { y: 0.04, rx: isMale ? 0.168 : 0.145, rz: 0.042, offsetZ: isMale ? -0.096 : -0.088 },
          { y: 0.262, rx: isMale ? 0.136 : 0.112, rz: 0.036, offsetZ: isMale ? -0.064 : -0.058 },
        ],
        24,
        true,
        true,
      ),
      mats.topMain,
      'FantasyCapelet',
    );
    tSlot.add(cape);
    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc, bodyType);
  } else if (style === 'dress_shirt') {
    // Crisp tailored Kemeja (Button-Up Dress Shirt) with structured turn-down collar, center placket, pocket & cuffed long sleeves
    const dsBottomY = shiftBottom(-0.070);
    tSlot.add(buildFittedBodice(dsBottomY, collarY, 0.0045, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(dsBottomY, 0.0045, true);
    addBottomHemEdge(dsBottomY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.0022);

    // Structured collar stand wrapping neatly around the neck
    const collarStand = makeMesh(
      new THREE.CylinderGeometry(collarR + 0.002, collarR + 0.008, 0.026, 28, 1, true),
      mats.topMain,
      'ShirtCollarStand',
    );
    collarStand.position.set(0, collarY + 0.009, collarZ);
    tSlot.add(collarStand);

    // Folded pointed shirt collar flaps left & right
    ([-1, 1] as const).forEach((s) => {
      const collarFlap = makeMesh(new THREE.BoxGeometry(isMale ? 0.044 : 0.037, 0.028, 0.007), mats.topAccent, `ShirtCollarFlap_${s > 0 ? 'L' : 'R'}`);
      collarFlap.position.set(s * (isMale ? 0.036 : 0.030), collarY - 0.005, collarZ + (isMale ? 0.045 : 0.038));
      collarFlap.rotation.set(-0.34, s * 0.42, -s * 0.34);
      tSlot.add(collarFlap);
    });

    // Center front vertical button placket + dynamic buttons following lengthened hip-matched front contour
    const placketZ = isMale ? 0.095 : 0.092;
    const midLowPlacketY = THREE.MathUtils.lerp(0.060, dsBottomY + 0.006, 0.5);
    const midLowPlacketRing = computeBodiceBottomRadii(midLowPlacketY, 0.0045, true);
    const placketPts = [
      new THREE.Vector3(0, collarY - 0.012, collarZ + collarR + 0.006),
      new THREE.Vector3(0, 0.215, placketZ),
      new THREE.Vector3(0, 0.145, isMale ? 0.096 : 0.098),
      new THREE.Vector3(0, 0.060, isMale ? 0.092 : 0.088),
      new THREE.Vector3(0, midLowPlacketY, midLowPlacketRing.rz + midLowPlacketRing.offsetZ + 0.001),
      new THREE.Vector3(0, dsBottomY + 0.006, b.rz + b.offsetZ + 0.001),
    ];
    const placketCurve = new THREE.CatmullRomCurve3(placketPts);
    const placket = makeMesh(
      new THREE.TubeGeometry(placketCurve, 26, 0.0065, 8, false),
      mats.topAccent,
      'ShirtPlacket',
    );
    placket.scale.set(1.5, 1, 0.36);
    tSlot.add(placket);

    const btnCount = Math.max(5, Math.min(9, Math.round(6 + lenExtra * 14)));
    for (let i = 0; i < btnCount; i++) {
      const u = 0.07 + (i / Math.max(1, btnCount - 1)) * 0.85;
      const pt = placketCurve.getPointAt(u);
      const btn = makeMesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.003, 12), mats.topAccent, `ShirtBtn_${i}`);
      btn.rotation.x = Math.PI * 0.5;
      btn.position.set(pt.x, pt.y, pt.z + 0.003);
      tSlot.add(btn);
    }

    // Tailored left chest pocket contoured flush to the chest
    const pX = isMale ? 0.056 : 0.048;
    tSlot.add(
      buildChestContourStrip(
        [
          { x: pX, y: 0.160, w: 0.042 },
          { x: pX, y: 0.206, w: 0.042 },
        ],
        0.0045,
        0.0038,
        mats.topAccent,
        'ShirtChestPocket',
      ),
    );

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.02, bodyType);
  } else if (style === 'polo_shirt') {
    // Classic Kaos Polo with ribbed collar, 2-button placket & short cuffed sleeves
    const poloBottomY = shiftBottom(-0.064);
    tSlot.add(buildFittedBodice(poloBottomY, collarY, 0.004, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(poloBottomY, 0.004, true);
    addBottomHemEdge(poloBottomY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.0024);

    const poloCollarRing = makeMesh(new THREE.TorusGeometry(collarR + 0.004, 0.0085, 10, 28), mats.topAccent, 'PoloCollarRing');
    poloCollarRing.rotation.x = Math.PI * 0.5;
    poloCollarRing.position.set(0, collarY + 0.005, collarZ);
    tSlot.add(poloCollarRing);

    ([-1, 1] as const).forEach((s) => {
      const pFlap = buildChestContourStrip(
        [
          { x: s * (isMale ? 0.022 : 0.018), y: collarY - 0.024, w: isMale ? 0.026 : 0.022 },
          { x: s * (isMale ? 0.044 : 0.036), y: collarY - 0.004, w: isMale ? 0.032 : 0.028 },
        ],
        0.004,
        0.004,
        mats.topAccent,
        `PoloFlap_${s > 0 ? 'L' : 'R'}`,
      );
      tSlot.add(pFlap);
    });

    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: collarY - 0.082, w: 0.018 },
          { x: 0, y: collarY - 0.010, w: 0.018 },
        ],
        0.004,
        0.0038,
        mats.topAccent,
        'PoloPlacket',
      ),
    );

    for (let i = 0; i < 2; i++) {
      const by = collarY - 0.030 - i * 0.026;
      const bs = sampleBodiceSurface(by, 0, 0.004);
      const btn = makeMesh(new THREE.SphereGeometry(0.0038, 10, 8), mats.topMain, `PoloBtn_${i}`);
      btn.position.set(0, by, bs.z + 0.0045);
      tSlot.add(btn);
    }

    addSleeveSet(rig, 'short', mats.topMain, mats.topAccent, sc * 1.02, bodyType);
  } else if (style === 'biker_jacket') {
    // Heavy Armored Motorcycle Rider Jacket (Jaket Tebal Pengendara Motor)
    const bjInnerBotY = shiftBottom(-0.060);
    const bjBotY = shiftBottom(-0.074);
    tSlot.add(buildFittedBodice(bjInnerBotY, collarY, 0.002, mats.topAccent, true, true));

    // Thick protective padded biker jacket shell dynamically tracking hip & thigh circumference at any length
    const bjEase = 0.0158 * sc;
    const bjWaistY = 0.056;
    const bjWaistHip = computeHipMatchedRing(bjWaistY, bjEase, bjEase * 0.96);
    const bjWaistRx = Math.max((isMale ? 0.130 : 0.114) * sc, bjWaistHip.rx * 0.96);
    const bjWaistRz = Math.max((isMale ? 0.099 : 0.089) * sc, bjWaistHip.rz * 0.96);
    const bjLowerRings = buildHipFollowingLowerRings(
      bjBotY,
      bjWaistY,
      bjEase,
      bjEase * 0.96,
      bjWaistRx,
      bjWaistRz,
      isMale ? 0.002 : 0.003,
    );

    const rawBjRings: LoftRing[] = isMale
      ? [
          ...bjLowerRings,
          { y: bjWaistY, rx: bjWaistRx, rz: bjWaistRz, offsetZ: 0.002 },
          { y: 0.148, rx: 0.155 * sc, rz: 0.108 * sc, offsetZ: 0.000, pecBulge: 0.010, latFlare: 0.012 },
          { y: 0.214, rx: 0.160 * sc, rz: 0.106 * sc, offsetZ: -0.002, pecBulge: 0.008, latFlare: 0.010 },
          { y: 0.258, rx: 0.146 * sc, rz: 0.090 * sc, offsetZ: -0.007 },
          { y: 0.278, rx: 0.088 * sc, rz: 0.068 * sc, offsetZ: -0.009 },
          { y: 0.286, rx: 0.058 * sc, rz: 0.056 * sc, offsetZ: -0.010 },
        ]
      : [
          ...bjLowerRings,
          { y: bjWaistY, rx: bjWaistRx, rz: bjWaistRz, offsetZ: 0.003 },
          { y: 0.128, rx: 0.122 * sc, rz: 0.095 * sc, offsetZ: 0.002, bustBulge: 0.014 },
          { y: 0.178, rx: 0.128 * sc, rz: 0.100 * sc, offsetZ: -0.001, bustBulge: 0.026 },
          { y: 0.222, rx: 0.130 * sc, rz: 0.092 * sc, offsetZ: -0.004, bustBulge: 0.014 },
          { y: 0.256, rx: 0.126 * sc, rz: 0.084 * sc, offsetZ: -0.008 },
          { y: 0.276, rx: 0.078 * sc, rz: 0.060 * sc, offsetZ: -0.010 },
          { y: 0.283, rx: 0.049 * sc, rz: 0.048 * sc, offsetZ: -0.010 },
        ];
    const bjRings = smoothGarmentLowerProfile(rawBjRings, isMale ? 0.142 : 0.126);
    tSlot.add(
      makeMesh(
        buildWrinkledBodyLoft(bjRings, bjRings[0].y, bjRings[bjRings.length - 1].y, 0.90),
        mats.topMain,
        'BikerJacketBody',
      ),
    );

    // Raised armored Moto Stand-Collar + snap-tab strap
    const motoCollar = makeMesh(
      new THREE.CylinderGeometry(collarR + 0.009, collarR + 0.014, 0.036, 28, 1, false),
      mats.topMain,
      'BikerMotoCollar',
    );
    motoCollar.position.set(0, collarY + 0.014, collarZ);
    tSlot.add(motoCollar);

    const collarTab = makeMesh(new THREE.BoxGeometry(0.032, 0.014, 0.008), mats.topAccent, 'BikerCollarSnap');
    collarTab.position.set(0.008, collarY + 0.014, collarZ + collarR + 0.012);
    tSlot.add(collarTab);

    // Wide asymmetrical folded biker lapels + diagonal metallic main zip
    ([-1, 1] as const).forEach((s) => {
      const lapel = makeMesh(new THREE.BoxGeometry(isMale ? 0.052 : 0.042, 0.082, 0.010), mats.topMain, `BikerLapel_${s > 0 ? 'L' : 'R'}`);
      lapel.position.set(s * (isMale ? 0.048 : 0.039), 0.222, isMale ? 0.104 : 0.102);
      lapel.rotation.set(-0.18, s * 0.28, -s * 0.26);
      tSlot.add(lapel);

      // Metallic lapel studs
      const stud = makeMesh(new THREE.SphereGeometry(0.0046, 10, 8), mats.topAccent, `BikerStud_${s > 0 ? 'L' : 'R'}`);
      stud.position.set(s * (isMale ? 0.060 : 0.048), 0.242, isMale ? 0.105 : 0.102);
      tSlot.add(stud);
    });

    // Diagonal biker zipper rail tracking smoothed lengthened lower front seamlessly
    const bjZipY1 = THREE.MathUtils.lerp(0.064, bjBotY + 0.008, 0.35);
    const bjZipY2 = THREE.MathUtils.lerp(0.064, bjBotY + 0.008, 0.72);
    const bjZipR0 = sampleLoftRingsAtY(bjRings, 0.064);
    const bjZipR1 = sampleLoftRingsAtY(bjRings, bjZipY1);
    const bjZipR2 = sampleLoftRingsAtY(bjRings, bjZipY2);
    const bjZipBot = sampleLoftRingsAtY(bjRings, bjBotY + 0.008);
    const zipPts = [
      new THREE.Vector3(0.022, 0.254, isMale ? 0.100 : 0.095),
      new THREE.Vector3(0.016, 0.178, isMale ? 0.114 : 0.118),
      new THREE.Vector3(0.010, 0.064, bjZipR0.rz + bjZipR0.offsetZ + 0.002),
      new THREE.Vector3(0.009, bjZipY1, bjZipR1.rz + bjZipR1.offsetZ + 0.002),
      new THREE.Vector3(0.007, bjZipY2, bjZipR2.rz + bjZipR2.offsetZ + 0.002),
      new THREE.Vector3(0.006, bjBotY + 0.008, bjZipBot.rz + bjZipBot.offsetZ + 0.002),
    ];
    const mainZip = makeMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zipPts), 28, 0.0036, 8, false), mats.topAccent, 'BikerMainZip');
    tSlot.add(mainZip);

    // Angled chest zip pocket + twin lower hand-warmer zip pockets
    const chestZip = makeMesh(new THREE.BoxGeometry(0.046, 0.007, 0.006), mats.topAccent, 'BikerChestZip');
    chestZip.position.set(-0.064, 0.194, isMale ? 0.104 : 0.104);
    chestZip.rotation.set(0, -0.35, 0.18);
    tSlot.add(chestZip);

    ([-1, 1] as const).forEach((s) => {
      const hipZip = makeMesh(new THREE.BoxGeometry(0.008, 0.056, 0.008), mats.topAccent, `BikerHipZip_${s > 0 ? 'L' : 'R'}`);
      hipZip.position.set(s * (isMale ? 0.088 : 0.076), 0.015, isMale ? 0.084 : 0.078);
      hipZip.rotation.set(0, s * 0.56, -s * 0.18);
      tSlot.add(hipZip);
    });

    // Sleek biker waist belt with metallic buckle hugging the exact smoothed jacket contour
    const bikerBeltY = bjBotY + 0.014;
    const beltRing = sampleLoftRingsAtY(bjRings, bikerBeltY);
    const bikerBelt = makeMesh(new THREE.TorusGeometry(beltRing.rx + 0.001, 0.0072, 12, 44), mats.topMain, 'BikerBelt');
    bikerBelt.rotation.x = Math.PI * 0.5;
    bikerBelt.scale.set(1.0, (beltRing.rz + 0.001) / (beltRing.rx + 0.001), 1.0);
    bikerBelt.position.set(0, bikerBeltY, beltRing.offsetZ);
    tSlot.add(bikerBelt);

    const buckle = makeMesh(new THREE.BoxGeometry(0.030, 0.022, 0.009), mats.topAccent, 'BikerBeltBuckle');
    buckle.position.set(0, bikerBeltY, beltRing.rz + beltRing.offsetZ + 0.006);
    tSlot.add(buckle);

    // Thick armored long sleeves + quilted motorcycle shoulder/elbow armor pads
    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.16, bodyType);
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperArm : rig.slots.clothRightUpperArm;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerArm : rig.slots.clothRightLowerArm;
      const padBaseR = (isMale ? 0.059 : 0.047) * sc;
      // Quilted biker shoulder armor ribs
      for (let r = 0; r < 3; r++) {
        const rib = makeMesh(
          new THREE.TorusGeometry(padBaseR * (1.0 - r * 0.04), 0.0052, 8, 22, Math.PI * 0.85),
          mats.topAccent,
          `BikerShoulderRib_${r}`,
        );
        rib.position.set(s * 0.006, -0.010 - r * 0.018, -0.006);
        rib.rotation.x = Math.PI * 0.5;
        rib.rotation.z = s > 0 ? -Math.PI * 0.42 : Math.PI * 0.58;
        uSlot.add(rib);
      }
      // Elbow armor guard pad on outer elbow
      const elbowPad = makeMesh(new THREE.SphereGeometry(isMale ? 0.032 : 0.026, 14, 12), mats.topAccent, 'BikerElbowArmor');
      elbowPad.scale.set(0.62, 1.35, 0.85);
      elbowPad.position.set(s * (isMale ? 0.038 : 0.030), -0.012, -0.018);
      lSlot.add(elbowPad);
    });
  } else if (style === 'leather_vest') {
    // Inner crisp tee + tailored open sleeveless Vest (Rompi)
    const vInnerBotY = shiftBottom(-0.060);
    const vBotY = shiftBottom(-0.064);
    tSlot.add(buildFittedBodice(vInnerBotY, collarY, 0.002, mats.topAccent, true, true));
    addSleeveSet(rig, 'short', mats.topAccent, mats.topAccent, sc, bodyType);

    const vLowerSlices = buildHipFollowingLowerRings(
      vBotY,
      0.05,
      0.0125 * sc,
      0.0115 * sc,
      isMale ? 0.126 : 0.112,
      isMale ? 0.094 : 0.086,
      0.002,
    );
    const vBot = computeHipMatchedRing(vBotY, 0.0125 * sc, 0.0115 * sc);
    const vMaxLowerRx = vLowerSlices.reduce((acc, r) => Math.max(acc, r.rx), vBot.rx);
    const vPanelRx = Math.max(isMale ? 0.068 : 0.060, vMaxLowerRx * 0.52);
    const vOffsetX = Math.max(isMale ? 0.064 : 0.052, vMaxLowerRx - vPanelRx + 0.004);
    ([-1, 1] as const).forEach((s) => {
      const lowerVestRings: LoftRing[] = vLowerSlices.map((sl) => ({
        y: sl.y,
        rx: Math.max(isMale ? 0.066 : 0.058, sl.rx * 0.52),
        rz: sl.rz,
        offsetZ: sl.offsetZ,
        backBulge: sl.backBulge,
      }));
      const rawVestRings: LoftRing[] = [
        ...lowerVestRings,
        { y: 0.05, rx: isMale ? 0.072 : 0.060, rz: Math.max(0.092, vBot.rz * 0.94), offsetZ: THREE.MathUtils.lerp(0.003, vBot.offsetZ, 0.4) },
        { y: 0.18, rx: isMale ? 0.082 : 0.068, rz: isMale ? 0.104 : 0.092, offsetZ: -0.001 },
        { y: 0.256, rx: isMale ? 0.072 : 0.060, rz: isMale ? 0.078 : 0.070, offsetZ: -0.007 },
      ];
      const panel = makeMesh(
        createSculptedLoft(smoothGarmentLowerProfile(rawVestRings, 0.145), 24, true, true),
        mats.topMain,
        `VestHalf_${s > 0 ? 'L' : 'R'}`,
      );
      panel.position.set(s * vOffsetX, 0, -0.002);
      tSlot.add(panel);

      // Vest front pockets
      const vPocket = makeMesh(new THREE.BoxGeometry(0.036, 0.012, 0.007), mats.topAccent, `VestPocket_${s > 0 ? 'L' : 'R'}`);
      vPocket.position.set(s * (isMale ? 0.068 : 0.056), -0.005, isMale ? 0.090 : 0.084);
      vPocket.rotation.y = s * 0.35;
      tSlot.add(vPocket);
    });

    const vestBackH = 0.256 - vBotY;
    const vestBack = makeMesh(
      new THREE.CylinderGeometry(isMale ? 0.140 : 0.114, Math.max(isMale ? 0.126 : 0.116, vMaxLowerRx), vestBackH, 26, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      mats.topMain,
      'VestBack',
    );
    vestBack.scale.set(1, 1, Math.max(0.80, vBot.rz / Math.max(0.12, vMaxLowerRx)));
    vestBack.position.set(0, (0.256 + vBotY) * 0.5, -0.011 + vBot.offsetZ * 0.5);
    tSlot.add(vestBack);
  } else if (style === 'gakuran') {
    // Classic Japanese High-Collar Gakuran School Uniform with brass buttons & crisp stand collar
    const gBotY = shiftBottom(-0.088);
    tSlot.add(buildFittedBodice(gBotY, collarY, 0.0075, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(gBotY, 0.0075, true);
    addBottomHemEdge(gBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.003);

    // Tall structured stand-up mandarin gakuran collar + white inner collar pip
    const standCollar = makeMesh(
      new THREE.CylinderGeometry(collarR + 0.005, collarR + 0.010, 0.044, 28, 1, false),
      mats.topMain,
      'GakuranCollar',
    );
    standCollar.position.set(0, collarY + 0.018, collarZ);
    tSlot.add(standCollar);

    const innerPip = makeMesh(
      new THREE.TorusGeometry(collarR + 0.004, 0.0034, 8, 28),
      mats.topAccent,
      'GakuranCollarTrim',
    );
    innerPip.rotation.x = Math.PI * 0.5;
    innerPip.position.set(0, collarY + 0.039, collarZ);
    tSlot.add(innerPip);

    // 5 iconic brass/gold center buttons hugging the front contour
    for (let i = 0; i < 5; i++) {
      const y = 0.242 - i * 0.056;
      const bs = sampleBodiceSurface(y, 0, 0.0075);
      const btn = makeMesh(new THREE.CylinderGeometry(0.0054, 0.0054, 0.004, 14), mats.topAccent, `GakuranBtn_${i}`);
      btn.rotation.x = Math.PI * 0.5 + bs.pitchX;
      btn.position.set(0, y, bs.z + 0.0025);
      tSlot.add(btn);
    }

    // Chest pocket contoured flush
    const gPx = isMale ? 0.060 : 0.050;
    tSlot.add(
      buildChestContourStrip(
        [
          { x: gPx, y: 0.162, w: 0.040 },
          { x: gPx, y: 0.204, w: 0.040 },
        ],
        0.0075,
        0.004,
        mats.topMain,
        'GakuranPocket',
      ),
    );

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.04, bodyType);
  } else if (style === 'academy_blazer') {
    // Structured Anime Academy Blazer with notched lapels, crisp shirt & necktie
    const abBotY = shiftBottom(-0.086);
    tSlot.add(buildFittedBodice(shiftBottom(-0.064), collarY, 0.002, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(abBotY, 0.256, 0.0085, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(abBotY, 0.0085, true);
    addBottomHemEdge(abBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.003);

    // Contoured blazer lapels hugging the chest curve smoothly
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.012, y: 0.140, w: 0.022 },
            { x: s * (isMale ? 0.038 : 0.032), y: 0.204, w: isMale ? 0.036 : 0.030 },
            { x: s * (isMale ? 0.052 : 0.044), y: 0.262, w: isMale ? 0.034 : 0.028 },
          ],
          0.0085,
          0.0048,
          mats.topMain,
          `BlazerLapel_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    // Necktie knot & contoured blade seated cleanly along sternum
    const knotSurf = sampleBodiceSurface(collarY - 0.024, 0, 0.0085);
    const knot = makeMesh(new THREE.SphereGeometry(0.011, 12, 10), mats.topAccent, 'BlazerTieKnot');
    knot.scale.set(1.1, 0.9, 0.65);
    knot.position.set(0, collarY - 0.024, knotSurf.z + 0.006);
    tSlot.add(knot);
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: 0.105, w: 0.024 },
          { x: 0, y: 0.180, w: 0.020 },
          { x: 0, y: collarY - 0.028, w: 0.014 },
        ],
        0.0085,
        0.0042,
        mats.topAccent,
        'BlazerTieBlade',
      ),
    );

    // Academy crest badge flush on left chest
    const crX = isMale ? 0.062 : 0.050;
    const crS = sampleBodiceSurface(0.186, crX, 0.0085);
    const crest = makeMesh(new THREE.CylinderGeometry(0.014, 0.011, 0.004, 6), mats.topAccent, 'AcademyCrest');
    crest.rotation.set(Math.PI * 0.5 + crS.pitchX, 0, -crS.yawY);
    crest.position.set(crX, 0.186, crS.z + 0.0025);
    tSlot.add(crest);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.05, bodyType);
  } else if (style === 'sailor_magical') {
    // Magical Girl Sailor Bodice with layered ruffled shoulder caps, sailor flap & giant chest bow + brooch
    const smBotY = shiftBottom(-0.052);
    tSlot.add(buildFittedBodice(smBotY, collarY, 0.0055, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(smBotY, 0.0055, true);
    addBottomHemEdge(smBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0038);

    // Wide sailor collar flap behind shoulders
    const backFlap = makeMesh(new THREE.BoxGeometry(isMale ? 0.22 : 0.185, 0.108, 0.011), mats.topAccent, 'MagicSailorBack');
    backFlap.position.set(0, 0.222, -0.090);
    backFlap.rotation.x = 0.12;
    tSlot.add(backFlap);

    // Smooth contoured front sailor V-collar wings
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.006, y: 0.174, w: 0.018 },
            { x: s * (isMale ? 0.036 : 0.030), y: 0.220, w: isMale ? 0.042 : 0.036 },
            { x: s * (isMale ? 0.068 : 0.056), y: 0.264, w: isMale ? 0.050 : 0.042 },
          ],
          0.0055,
          0.0046,
          mats.topAccent,
          `MagicSailorV_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      // Dramatic layered shoulder ruffle roll
      const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
      for (let r = 0; r < 2; r++) {
        const ruffle = makeMesh(new THREE.TorusGeometry(0.048 + r * 0.008, 0.011, 10, 22), mats.topMain, `MagicShoulderRuffle_${r}`);
        ruffle.rotation.y = Math.PI * 0.5;
        ruffle.position.set(s * (0.042 + r * 0.012), -0.004 - r * 0.010, -0.006);
        shSlot.add(ruffle);
      }
    });

    // Heroic ribbon bow + star brooch seated flush against chest surface
    const brS = sampleBodiceSurface(0.172, 0, 0.0055);
    const brooch = makeMesh(new THREE.OctahedronGeometry(0.016, 0), mats.topMain, 'MagicBrooch');
    brooch.scale.set(1.0, 1.0, 0.48);
    brooch.position.set(0, 0.172, brS.z + 0.010);
    brooch.rotation.x = brS.pitchX;
    tSlot.add(brooch);
    ([-1, 1] as const).forEach((s) => {
      const lpS = sampleBodiceSurface(0.174, s * 0.036, 0.0055);
      const loop = makeMesh(new THREE.ConeGeometry(0.024, 0.058, 12), mats.topAccent, `MagicBowLoop_${s > 0 ? 'L' : 'R'}`);
      loop.rotation.set(lpS.pitchX, lpS.yawY, s * Math.PI * 0.46);
      loop.scale.set(0.62, 1.0, 0.40);
      loop.position.set(s * 0.036, 0.174, lpS.z + 0.007);
      tSlot.add(loop);

      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.008, y: 0.168, w: 0.014 },
            { x: s * 0.020, y: 0.125, w: 0.020 },
            { x: s * 0.030, y: 0.075, w: 0.024 },
          ],
          0.0055,
          0.0045,
          mats.topAccent,
          `MagicBowTail_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    addSleeveSet(rig, 'puffed', mats.topMain, mats.topAccent, sc * 1.02, bodyType);
  } else if (style === 'tuxedo_suit') {
    // Formal Tuxedo Tailcoat Suit with peaked lapels, crisp bow tie & formal coattails
    const txBotY = shiftBottom(-0.088);
    tSlot.add(buildFittedBodice(shiftBottom(-0.062), collarY, 0.002, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(txBotY, 0.258, 0.009, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(txBotY, 0.009, true);
    addBottomHemEdge(txBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.003);

    // Formal peaked satin lapels hugging chest curvature
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.012, y: 0.132, w: 0.024 },
            { x: s * (isMale ? 0.040 : 0.032), y: 0.200, w: isMale ? 0.040 : 0.032 },
            { x: s * (isMale ? 0.054 : 0.044), y: 0.264, w: isMale ? 0.036 : 0.030 },
          ],
          0.009,
          0.0048,
          mats.topAccent,
          `TuxLapel_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      // Tuxedo formal back tail panels
      const tail = makeMesh(new THREE.BoxGeometry(0.072, 0.21, 0.009), mats.topMain, `TuxTail_${s > 0 ? 'L' : 'R'}`);
      tail.position.set(s * 0.042, txBotY - 0.095, -b.rz + b.offsetZ - 0.006);
      tail.rotation.x = 0.09;
      tSlot.add(tail);
    });

    // Classic bow tie seated flush at collar
    const btS = sampleBodiceSurface(collarY - 0.020, 0, 0.009);
    const bowCenter = makeMesh(new THREE.BoxGeometry(0.014, 0.012, 0.008), mats.topAccent, 'TuxBowCenter');
    bowCenter.position.set(0, collarY - 0.020, btS.z + 0.005);
    bowCenter.rotation.x = btS.pitchX;
    tSlot.add(bowCenter);
    ([-1, 1] as const).forEach((s) => {
      const wing = makeMesh(new THREE.ConeGeometry(0.013, 0.028, 8), mats.topAccent, `TuxBowWing_${s > 0 ? 'L' : 'R'}`);
      wing.rotation.set(btS.pitchX, 0, s * Math.PI * 0.5);
      wing.scale.set(0.55, 1.0, 0.45);
      wing.position.set(s * 0.018, collarY - 0.020, btS.z + 0.005);
      tSlot.add(wing);
    });

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.05, bodyType);
  } else if (style === 'sweater_vest') {
    // Preppy Knit Sweater Vest layered over collared shirt & tie
    const svBotY = shiftBottom(-0.068);
    tSlot.add(buildFittedBodice(svBotY, collarY, 0.003, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(svBotY + 0.008, 0.246, 0.0075, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(svBotY + 0.008, 0.0075, true);
    addBottomHemEdge(svBotY + 0.009, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.004);

    // Contoured V-neck knit trim & shirt collar flaps hugging upper chest
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.016, y: collarY - 0.024, w: 0.024 },
            { x: s * 0.038, y: collarY - 0.004, w: 0.028 },
          ],
          0.0075,
          0.0042,
          mats.topAccent,
          `PreppyCollar_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.004, y: 0.184, w: 0.014 },
            { x: s * 0.026, y: 0.228, w: 0.014 },
            { x: s * 0.048, y: 0.264, w: 0.015 },
          ],
          0.0075,
          0.0045,
          mats.topAccent,
          `PreppyVTrim_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: 0.184, w: 0.018 },
          { x: 0, y: collarY - 0.018, w: 0.015 },
        ],
        0.0075,
        0.0042,
        mats.topAccent,
        'PreppyTie',
      ),
    );

    addSleeveSet(rig, 'long', mats.topAccent, mats.topMain, sc * 1.01, bodyType);
  } else if (style === 'maid_apron') {
    // Classic Anime Cafe / Maid Dress Bodice with crisp white ruffled bib apron & back bow
    const mBotY = shiftBottom(-0.062);
    tSlot.add(buildFittedBodice(mBotY, collarY, 0.0055, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(mBotY, 0.0055, true);
    addBottomHemEdge(mBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0045);

    // Crisp white Peter Pan collar
    const peterCollar = makeMesh(new THREE.TorusGeometry(collarR + 0.010, 0.011, 10, 28), mats.topAccent, 'MaidCollar');
    peterCollar.rotation.x = Math.PI * 0.5;
    peterCollar.scale.set(1.12, 1.0, 0.45);
    peterCollar.position.set(0, collarY - 0.004, collarZ + 0.004);
    tSlot.add(peterCollar);

    // Contoured white front apron bib & shoulder straps hugging the bodice curvature cleanly
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: 0.020, w: isMale ? 0.120 : 0.098 },
          { x: 0, y: 0.115, w: isMale ? 0.130 : 0.106 },
          { x: 0, y: 0.210, w: isMale ? 0.112 : 0.092 },
        ],
        0.0055,
        0.0048,
        mats.topAccent,
        'MaidApronBib',
        { segsAlong: 16, segsAcross: 8 },
      ),
    );

    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * (isMale ? 0.062 : 0.050), y: 0.115, w: 0.022 },
            { x: s * (isMale ? 0.066 : 0.054), y: 0.195, w: 0.024 },
            { x: s * (isMale ? 0.068 : 0.056), y: 0.264, w: 0.024 },
          ],
          0.0055,
          0.0056,
          mats.topAccent,
          `MaidFrillStrap_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    // Waist apron sash & big dramatic maid back bow
    const sashY = Math.max(0.005, mBotY + 0.036);
    const sr = computeBodiceBottomRadii(sashY, 0.006, true);
    const sash = makeMesh(new THREE.TorusGeometry(sr.rx + 0.004, 0.009, 10, 36), mats.topAccent, 'MaidSash');
    sash.rotation.x = Math.PI * 0.5;
    sash.scale.set(1, (sr.rz + 0.004) / (sr.rx + 0.004), 1);
    sash.position.set(0, sashY, sr.offsetZ);
    tSlot.add(sash);

    ([-1, 1] as const).forEach((s) => {
      const bWing = makeMesh(new THREE.ConeGeometry(0.030, 0.075, 12), mats.topAccent, `MaidBackBow_${s > 0 ? 'L' : 'R'}`);
      bWing.rotation.z = s * Math.PI * 0.45;
      bWing.scale.set(0.6, 1.0, 0.45);
      bWing.position.set(s * 0.044, sashY, -sr.rz + sr.offsetZ - 0.016);
      tSlot.add(bWing);
    });

    addSleeveSet(rig, 'puffed', mats.topMain, mats.topAccent, sc * 1.04, bodyType);
  } else if (style === 'lab_coat') {
    // Crisp Open Long Scientist / Doctor Lab Coat over inner dress shirt & tie
    const lcInnerY = shiftBottom(-0.064);
    const lcBotY = shiftBottom(-0.22);
    tSlot.add(buildFittedBodice(lcInnerY, collarY, 0.0025, mats.topAccent, true, true));

    // Open long coat sculpted shell hugging shoulders and draping smoothly below hips
    const lcEase = 0.0145 * sc;
    const lcWaistY = 0.056;
    const lcWaistHip = computeHipMatchedRing(lcWaistY, lcEase, lcEase * 0.95);
    const lcWaistRx = Math.max((isMale ? 0.128 : 0.112) * sc, lcWaistHip.rx * 0.98);
    const lcWaistRz = Math.max((isMale ? 0.096 : 0.088) * sc, lcWaistHip.rz * 0.98);
    const lcLower = buildHipFollowingLowerRings(lcBotY, lcWaistY, lcEase, lcEase * 0.95, lcWaistRx, lcWaistRz, 0.002);
    const rawLcRings: LoftRing[] = [
      ...lcLower,
      { y: lcWaistY, rx: lcWaistRx, rz: lcWaistRz, offsetZ: 0.002 },
      { y: 0.168, rx: (isMale ? 0.150 : 0.124) * sc, rz: (isMale ? 0.104 : 0.098) * sc, offsetZ: 0.000 },
      { y: 0.252, rx: (isMale ? 0.138 : 0.118) * sc, rz: (isMale ? 0.088 : 0.080) * sc, offsetZ: -0.008 },
      { y: 0.280, rx: (isMale ? 0.066 : 0.055) * sc, rz: (isMale ? 0.056 : 0.050) * sc, offsetZ: -0.010 },
    ];
    tSlot.add(
      makeMesh(
        buildWrinkledBodyLoft(smoothGarmentLowerProfile(rawLcRings, 0.135), lcBotY, 0.280, 1.05),
        mats.topMain,
        'LabCoatBody',
      ),
    );

    // Lab coat contoured lapels + tie + hip pockets
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.016, y: 0.138, w: 0.024 },
            { x: s * 0.038, y: 0.205, w: 0.034 },
            { x: s * 0.052, y: 0.264, w: 0.032 },
          ],
          0.014,
          0.005,
          mats.topMain,
          `LabLapel_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      const hipPocket = makeMesh(new THREE.BoxGeometry(0.054, 0.062, 0.008), mats.topAccent, `LabPocket_${s > 0 ? 'L' : 'R'}`);
      hipPocket.position.set(s * (isMale ? 0.088 : 0.078), -0.055, isMale ? 0.088 : 0.084);
      hipPocket.rotation.y = s * 0.42;
      tSlot.add(hipPocket);
    });
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: 0.112, w: 0.020 },
          { x: 0, y: 0.185, w: 0.018 },
          { x: 0, y: collarY - 0.024, w: 0.014 },
        ],
        0.014,
        0.0045,
        mats.topAccent,
        'LabCoatTie',
      ),
    );

    addSleeveSet(rig, 'long', mats.topMain, mats.topMain, sc * 1.07, bodyType);
  } else if (style === 'martial_gi') {
    // Shonen Martial Arts Gi with crossed V-wrap lapel, inner undershirt, knotted obi sash & chest crest
    const giBotY = shiftBottom(-0.095);
    tSlot.add(buildFittedBodice(shiftBottom(-0.065), collarY, 0.0025, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(giBotY, 0.256, 0.0095, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(giBotY, 0.0095, true);
    addBottomHemEdge(giBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.0036);

    // Crossed V-wrap gi lapels hugging chest cleanly
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: -s * 0.014, y: 0.065, w: 0.026 },
            { x: s * 0.014, y: 0.160, w: 0.028 },
            { x: s * 0.048, y: 0.260, w: 0.028 },
          ],
          0.0095,
          0.0052,
          mats.topMain,
          `GiLapel_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    // Circular dojo emblem crest flush on left chest
    const giCx = isMale ? 0.064 : 0.052;
    const giCs = sampleBodiceSurface(0.182, giCx, 0.0095);
    const crest = makeMesh(new THREE.CylinderGeometry(0.020, 0.020, 0.004, 20), mats.topAccent, 'GiChestCrest');
    crest.rotation.set(Math.PI * 0.5 + giCs.pitchX, 0, -giCs.yawY);
    crest.position.set(giCx, 0.182, giCs.z + 0.0025);
    tSlot.add(crest);

    // Thick knotted martial arts Obi belt + hanging belt tails
    const obiY = 0.022;
    const obiR = computeBodiceBottomRadii(obiY, 0.010, true);
    const obi = makeMesh(
      new THREE.CylinderGeometry(obiR.rx + 0.005, obiR.rx + 0.007, 0.044, 38),
      mats.topAccent,
      'GiObiBelt',
    );
    obi.scale.set(1.0, 1.0, (obiR.rz + 0.005) / (obiR.rx + 0.005));
    obi.position.set(0, obiY, obiR.offsetZ);
    tSlot.add(obi);

    const obiKnot = makeMesh(new THREE.SphereGeometry(0.018, 12, 10), mats.topAccent, 'GiObiKnot');
    obiKnot.scale.set(1.25, 0.9, 0.72);
    obiKnot.position.set(0, obiY, obiR.rz + obiR.offsetZ + 0.011);
    tSlot.add(obiKnot);
    ([-1, 1] as const).forEach((s) => {
      const tail = makeMesh(new THREE.BoxGeometry(0.022, 0.145, 0.008), mats.topAccent, `GiObiTail_${s > 0 ? 'L' : 'R'}`);
      tail.position.set(s * 0.022, obiY - 0.072, obiR.rz + obiR.offsetZ + 0.010);
      tail.rotation.z = s * 0.18;
      tSlot.add(tail);
    });

    addSleeveSet(rig, 'short', mats.topMain, mats.topAccent, sc * 1.12, bodyType);
  } else if (style === 'kimono_haori') {
    // Traditional Japanese Kimono Inner Robe + Draped Haori Coat + Wide Obi & Kimono Sleeves
    const khBotY = shiftBottom(-0.145);
    tSlot.add(buildFittedBodice(shiftBottom(-0.075), collarY, 0.004, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(khBotY, 0.264, 0.0115, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(khBotY, 0.0115, true);
    addBottomHemEdge(khBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.004);

    // Crossed kimono inner collar (left over right) + straight contoured haori front trim bands
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: -s * 0.012, y: 0.105, w: 0.020 },
            { x: s * 0.014, y: 0.184, w: 0.022 },
            { x: s * 0.044, y: 0.260, w: 0.022 },
          ],
          0.0115,
          0.0048,
          mats.topAccent,
          `KimonoEri_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.054, y: Math.max(-0.070, khBotY + 0.015), w: 0.024 },
            { x: s * 0.054, y: 0.120, w: 0.024 },
            { x: s * 0.054, y: 0.252, w: 0.024 },
          ],
          0.0115,
          0.0052,
          mats.topAccent,
          `HaoriBand_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    // Wide formal Obi sash
    const obiY = 0.018;
    const obiR = computeBodiceBottomRadii(obiY, 0.012, true);
    const obi = makeMesh(new THREE.CylinderGeometry(obiR.rx + 0.005, obiR.rx + 0.008, 0.068, 38), mats.topAccent, 'KimonoObi');
    obi.scale.set(1.0, 1.0, (obiR.rz + 0.005) / (obiR.rx + 0.005));
    obi.position.set(0, obiY, obiR.offsetZ);
    tSlot.add(obi);

    addSleeveSet(rig, 'wide_kimono', mats.topMain, mats.topAccent, sc * 1.06, bodyType);
  } else if (style === 'kungfu_tang') {
    // Traditional Chinese Kung Fu Tang Suit with Mandarin Collar & 4 Horizontal Frog-Button Clasps
    const kfBotY = shiftBottom(-0.090);
    tSlot.add(buildFittedBodice(kfBotY, collarY, 0.007, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(kfBotY, 0.007, true);
    addBottomHemEdge(kfBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0038);

    // Mandarin stand collar with accent piping
    const mCollar = makeMesh(new THREE.CylinderGeometry(collarR + 0.005, collarR + 0.009, 0.038, 28), mats.topMain, 'TangCollar');
    mCollar.position.set(0, collarY + 0.015, collarZ);
    tSlot.add(mCollar);

    const collarEdge = makeMesh(new THREE.TorusGeometry(collarR + 0.006, 0.0036, 8, 28), mats.topAccent, 'TangCollarPiping');
    collarEdge.rotation.x = Math.PI * 0.5;
    collarEdge.position.set(0, collarY + 0.034, collarZ);
    tSlot.add(collarEdge);

    // 4 horizontal knotted frog-button clasps seated flush along center front
    for (let i = 0; i < 4; i++) {
      const fy = 0.232 - i * 0.056;
      const fs = sampleBodiceSurface(fy, 0, 0.007);
      const fz = fs.z + 0.004;
      const bar = makeMesh(new THREE.CapsuleGeometry(0.0038, 0.042, 6, 8), mats.topAccent, `TangFrogBar_${i}`);
      bar.rotation.z = Math.PI * 0.5;
      bar.position.set(0, fy, fz);
      tSlot.add(bar);

      ([-1, 1] as const).forEach((s) => {
        const kz = sampleBodiceFrontZ(fy, s * 0.023, 0.007) + 0.0045;
        const knot = makeMesh(new THREE.SphereGeometry(0.0056, 10, 8), mats.topAccent, `TangFrogKnot_${i}_${s > 0 ? 'L' : 'R'}`);
        knot.position.set(s * 0.023, fy, kz);
        tSlot.add(knot);
      });
    }

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.05, bodyType);
  } else if (style === 'shinobi_vest') {
    // Anime Shinobi Ninja Flak Vest over fitted undersuit + wrapped ninja neck scarf + chest scroll pouches
    const shBotY = shiftBottom(-0.070);
    tSlot.add(buildFittedBodice(shBotY, collarY, 0.003, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(shBotY + 0.012, 0.258, 0.0105, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(shBotY + 0.012, 0.0105, true);
    addBottomHemEdge(shBotY + 0.013, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0036);

    // High padded flak collar + wrapped ninja scarf + flowing back scarf tail
    const scarf = makeMesh(new THREE.TorusGeometry(collarR + 0.018, 0.019, 12, 28), mats.topAccent, 'ShinobiScarf');
    scarf.rotation.x = Math.PI * 0.5;
    scarf.scale.set(1.12, 1.05, 0.95);
    scarf.position.set(0, collarY + 0.012, collarZ + 0.004);
    tSlot.add(scarf);

    const scarfTail = makeMesh(new THREE.BoxGeometry(0.048, 0.22, 0.009), mats.topAccent, 'ShinobiScarfTail');
    scarfTail.position.set(-0.032, 0.165, -0.105);
    scarfTail.rotation.set(0.18, 0.10, -0.14);
    tSlot.add(scarfTail);

    // Twin ninja chest scroll pouches seated flush to lower chest
    ([-1, 1] as const).forEach((s) => {
      const px = s * (isMale ? 0.058 : 0.046);
      const ps = sampleBodiceSurface(0.114, px, 0.0105);
      const pouch = makeMesh(new THREE.BoxGeometry(0.040, 0.062, 0.015), mats.topMain, `ShinobiPouch_${s > 0 ? 'L' : 'R'}`);
      pouch.position.set(px, 0.114, ps.z + 0.006);
      pouch.rotation.set(ps.pitchX, ps.yawY, 0);
      tSlot.add(pouch);

      const pfS = sampleBodiceSurface(0.140, px, 0.0105);
      const pouchFlap = makeMesh(new THREE.BoxGeometry(0.042, 0.016, 0.017), mats.topAccent, `ShinobiPouchFlap_${s > 0 ? 'L' : 'R'}`);
      pouchFlap.position.set(px, 0.140, pfS.z + 0.007);
      pouchFlap.rotation.set(pfS.pitchX, pfS.yawY, 0);
      tSlot.add(pouchFlap);
    });

    addSleeveSet(rig, 'short', mats.topAccent, mats.topMain, sc * 1.02, bodyType);
  } else if (style === 'samurai_armor') {
    // Traditional Samurai Do Chest Armor with lamellar plates, Sode shoulder plates & Kusazuri waist tassets
    const saBotY = shiftBottom(-0.066);
    tSlot.add(buildFittedBodice(saBotY, collarY, 0.004, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(saBotY + 0.008, 0.258, 0.013, mats.topMain, true, true));

    // Layered horizontal lamellar armor ribs across chest & abdomen
    for (let i = 0; i < 4; i++) {
      const ry = 0.048 + i * 0.046;
      const rRing = computeBodiceBottomRadii(ry, 0.014, true);
      const rib = makeMesh(new THREE.TorusGeometry(rRing.rx + 0.002, 0.0075, 8, 36), mats.topAccent, `SamuraiLamellar_${i}`);
      rib.rotation.x = Math.PI * 0.5;
      rib.scale.set(1.0, (rRing.rz + 0.002) / (rRing.rx + 0.002), 1.0);
      rib.position.set(0, ry, rRing.offsetZ);
      tSlot.add(rib);
    }

    // Segmented Kusazuri waist tasset armor plates hanging smoothly around hips
    const tassetY = saBotY - 0.036;
    const tRing = computeBodiceBottomRadii(saBotY, 0.016, true);
    const tassetAngles = [-0.55, 0, 0.55, Math.PI - 0.55, Math.PI, Math.PI + 0.55];
    tassetAngles.forEach((ang, idx) => {
      const plate = makeMesh(new THREE.BoxGeometry(0.082, 0.105, 0.012), idx % 2 === 0 ? mats.topMain : mats.topAccent, `Kusazuri_${idx}`);
      plate.position.set(
        Math.sin(ang) * (tRing.rx + 0.008),
        tassetY,
        Math.cos(ang) * (tRing.rz + 0.008) + tRing.offsetZ,
      );
      plate.rotation.y = ang;
      plate.rotation.x = -0.14;
      tSlot.add(plate);
    });

    // Iconic layered Sode rectangular shoulder armor plates
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperArm : rig.slots.clothRightUpperArm;
      for (let p = 0; p < 3; p++) {
        const sode = makeMesh(new THREE.BoxGeometry(0.016, 0.042, 0.095), p === 0 ? mats.topAccent : mats.topMain, `SamuraiSode_${p}`);
        sode.position.set(s * (0.056 + p * 0.004), 0.012 - p * 0.034, -0.005);
        sode.rotation.z = -s * 0.14;
        uSlot.add(sode);
      }
    });

    addSleeveSet(rig, 'long', mats.topAccent, mats.topMain, sc * 1.04, bodyType);
  } else if (style === 'miko_robe') {
    // Traditional Shrine Maiden (Miko) White Robe with crisp crimson eri collar & flowing wide sleeves
    const mkBotY = shiftBottom(-0.070);
    tSlot.add(buildFittedBodice(mkBotY, collarY, 0.006, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(mkBotY, 0.006, true);
    addBottomHemEdge(mkBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.004);

    // Traditional crossed crimson collar trim (eri) contoured flush over chest
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: -s * 0.010, y: 0.115, w: 0.020 },
            { x: s * 0.014, y: 0.188, w: 0.022 },
            { x: s * 0.044, y: 0.262, w: 0.022 },
          ],
          0.006,
          0.0046,
          mats.topAccent,
          `MikoEri_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    // Crisp shrine chest tie bow seated flush
    const mkS = sampleBodiceSurface(0.125, 0, 0.006);
    const mikoTie = makeMesh(new THREE.SphereGeometry(0.011, 10, 8), mats.topAccent, 'MikoTieKnot');
    mikoTie.scale.set(1.1, 0.9, 0.65);
    mikoTie.position.set(0, 0.125, mkS.z + 0.006);
    tSlot.add(mikoTie);

    addSleeveSet(rig, 'wide_kimono', mats.topMain, mats.topAccent, sc * 1.08, bodyType);
  } else if (style === 'superhero_suit') {
    // Iconic Superhero Bodysuit with chest shield crest, utility belt, shoulder clasps & flowing cape
    const shBotY = shiftBottom(-0.072);
    tSlot.add(buildFittedBodice(shBotY, collarY, 0.004, mats.topMain, true, true));

    // Bold pentagonal superhero chest shield emblem flush on sternum
    const emS = sampleBodiceSurface(0.176, 0, 0.004);
    const emblem = makeMesh(new THREE.CylinderGeometry(0.038, 0.032, 0.007, 5), mats.topAccent, 'HeroChestEmblem');
    emblem.rotation.set(Math.PI * 0.5 + emS.pitchX, Math.PI, 0);
    emblem.scale.set(1.12, 1.0, 0.96);
    emblem.position.set(0, 0.176, emS.z + 0.0045);
    tSlot.add(emblem);

    // Sculpted hero utility belt + center buckle
    const beltY = 0.004;
    const beltR = computeBodiceBottomRadii(beltY, 0.006, true);
    const belt = makeMesh(new THREE.TorusGeometry(beltR.rx + 0.004, 0.011, 10, 38), mats.topAccent, 'HeroBelt');
    belt.rotation.x = Math.PI * 0.5;
    belt.scale.set(1.0, (beltR.rz + 0.004) / (beltR.rx + 0.004), 1.0);
    belt.position.set(0, beltY, beltR.offsetZ);
    tSlot.add(belt);

    const buckle = makeMesh(new THREE.BoxGeometry(0.038, 0.028, 0.014), mats.topMain, 'HeroBuckle');
    buckle.position.set(0, beltY, beltR.rz + beltR.offsetZ + 0.009);
    tSlot.add(buckle);

    // Shoulder cape clasps + full flowing hero cape!
    ([-1, 1] as const).forEach((s) => {
      const cx = s * (isMale ? 0.088 : 0.072);
      const cs = sampleBodiceSurface(0.248, cx, 0.004);
      const clasp = makeMesh(new THREE.CylinderGeometry(0.013, 0.013, 0.007, 14), mats.topAccent, `HeroClasp_${s > 0 ? 'L' : 'R'}`);
      clasp.rotation.set(Math.PI * 0.5 + cs.pitchX, 0, -cs.yawY);
      clasp.position.set(cx, 0.248, cs.z + 0.004);
      tSlot.add(clasp);
    });
    const heroCape = makeMesh(
      createSculptedLoft(
        [
          { y: -0.58, rx: 0.255 * sc, rz: 0.018, offsetZ: -0.155 },
          { y: -0.26, rx: 0.215 * sc, rz: 0.016, offsetZ: -0.132 },
          { y: 0.04, rx: 0.178 * sc, rz: 0.014, offsetZ: -0.112 },
          { y: 0.256, rx: (isMale ? 0.148 : 0.124) * sc, rz: 0.012, offsetZ: -0.072 },
        ],
        24,
        true,
        true,
      ),
      mats.topAccent,
      'HeroFlowingCape',
    );
    tSlot.add(heroCape);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.0, bodyType);
  } else if (style === 'saiyan_armor') {
    // Iconic Anime Battle Armor with ribbed armored chestplate, pointed flared shoulder fins & waist tassets
    const saBotY = shiftBottom(-0.068);
    tSlot.add(buildFittedBodice(saBotY, collarY, 0.003, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(saBotY + 0.004, 0.262, 0.013, mats.topMain, true, true));

    // Contoured ribbed armored chest pectoral plates + abdominal armor bands hugging body curve
    ([-1, 1] as const).forEach((s) => {
      const px = s * (isMale ? 0.052 : 0.042);
      tSlot.add(
        buildChestContourStrip(
          [
            { x: px, y: 0.148, w: isMale ? 0.084 : 0.068 },
            { x: px, y: 0.218, w: isMale ? 0.084 : 0.068 },
          ],
          0.013,
          0.008,
          mats.topAccent,
          `BattlePec_${s > 0 ? 'L' : 'R'}`,
          { segsAlong: 8, segsAcross: 5 },
        ),
      );
    });
    for (let i = 0; i < 3; i++) {
      const ay = 0.115 - i * 0.036;
      tSlot.add(
        buildChestContourStrip(
          [
            { x: -(isMale ? 0.064 : 0.052), y: ay, w: 0.020 },
            { x: 0, y: ay, w: 0.020 },
            { x: isMale ? 0.064 : 0.052, y: ay, w: 0.020 },
          ],
          0.013,
          0.007,
          mats.topAccent,
          `BattleAbRib_${i}`,
          { segsAlong: 10, segsAcross: 3 },
        ),
      );
    }

    // Iconic wide flared upward-angled battle shoulder guard fins
    ([-1, 1] as const).forEach((s) => {
      const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
      const fin = makeMesh(new THREE.BoxGeometry(0.115, 0.022, 0.118), mats.topAccent, `BattleShoulderFin_${s > 0 ? 'L' : 'R'}`);
      fin.position.set(s * 0.048, 0.040, -0.005);
      fin.rotation.z = s * 0.22;
      shSlot.add(fin);

      const finTrim = makeMesh(new THREE.BoxGeometry(0.120, 0.012, 0.122), mats.topMain, `BattleShoulderTrim_${s > 0 ? 'L' : 'R'}`);
      finTrim.position.set(s * 0.050, 0.026, -0.005);
      finTrim.rotation.z = s * 0.22;
      shSlot.add(finTrim);
    });

    // Side & front hip battle armor tasset flaps
    const bR = computeBodiceBottomRadii(saBotY, 0.015, true);
    ([-1, 1] as const).forEach((s) => {
      const sideFlap = makeMesh(new THREE.BoxGeometry(0.018, 0.11, 0.11), mats.topMain, `BattleHipFlap_${s > 0 ? 'L' : 'R'}`);
      sideFlap.position.set(s * (bR.rx + 0.012), saBotY - 0.036, bR.offsetZ);
      sideFlap.rotation.z = -s * 0.16;
      tSlot.add(sideFlap);
    });
    const frontFlap = makeMesh(new THREE.BoxGeometry(0.105, 0.105, 0.014), mats.topMain, 'BattleFrontFlap');
    frontFlap.position.set(0, saBotY - 0.036, bR.rz + bR.offsetZ + 0.008);
    frontFlap.rotation.x = -0.10;
    tSlot.add(frontFlap);

    addSleeveSet(rig, 'short', mats.topAccent, mats.topAccent, sc * 0.98, bodyType);
  } else if (style === 'knight_plate') {
    // Medieval Knight Plate Cuirass with gorget collar, sculpted rounded pauldrons & heraldic tabard
    const kpBotY = shiftBottom(-0.074);
    tSlot.add(buildFittedBodice(kpBotY, collarY, 0.0135, mats.topMain, true, true));

    // Steel gorget neck collar
    const gorget = makeMesh(new THREE.CylinderGeometry(collarR + 0.012, collarR + 0.024, 0.038, 26), mats.topMain, 'KnightGorget');
    gorget.position.set(0, collarY + 0.010, collarZ);
    tSlot.add(gorget);

    // Contoured raised chest ridge + central heraldic tabard banner
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: 0.048, w: 0.015 },
          { x: 0, y: 0.155, w: 0.016 },
          { x: 0, y: 0.244, w: 0.014 },
        ],
        0.0135,
        0.0085,
        mats.topAccent,
        'KnightBreastRidge',
      ),
    );

    const bR = computeBodiceBottomRadii(kpBotY, 0.015, true);
    const tabard = makeMesh(new THREE.BoxGeometry(0.095, 0.24, 0.010), mats.topAccent, 'KnightTabard');
    tabard.position.set(0, kpBotY - 0.085, bR.rz + bR.offsetZ + 0.010);
    tabard.rotation.x = -0.06;
    tSlot.add(tabard);

    // Sculpted layered dome steel pauldrons + forearm vambraces
    ([-1, 1] as const).forEach((s) => {
      const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
      const pauldron = makeMesh(
        new THREE.SphereGeometry(0.068 * sc, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
        mats.topMain,
        `KnightPauldron_${s > 0 ? 'L' : 'R'}`,
      );
      pauldron.position.set(s * 0.034, 0.014, -0.005);
      pauldron.rotation.z = -s * 0.55;
      shSlot.add(pauldron);

      const pTrim = makeMesh(new THREE.TorusGeometry(0.066 * sc, 0.006, 8, 22), mats.topAccent, `KnightPauldronTrim_${s > 0 ? 'L' : 'R'}`);
      pTrim.rotation.x = Math.PI * 0.5;
      pTrim.rotation.y = s * 0.55;
      pTrim.position.set(s * 0.042, -0.004, -0.005);
      shSlot.add(pTrim);
    });

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.09, bodyType);
  } else if (style === 'cyber_plugsuit') {
    // Sleek Sci-Fi Cyber Mecha Plugsuit with tech collar, chest core ribs & angular shoulder pads
    const cpBotY = shiftBottom(-0.072);
    tSlot.add(buildFittedBodice(cpBotY, collarY, 0.005, mats.topMain, true, true));

    // Futuristic high tech collar ring
    const techCollar = makeMesh(new THREE.CylinderGeometry(collarR + 0.010, collarR + 0.016, 0.036, 26), mats.topAccent, 'CyberCollar');
    techCollar.position.set(0, collarY + 0.012, collarZ);
    tSlot.add(techCollar);

    // Chest reactor core & contoured harness ribs seated flush on chest
    const coreS = sampleBodiceSurface(0.176, 0, 0.005);
    const core = makeMesh(new THREE.OctahedronGeometry(0.020, 1), mats.topAccent, 'CyberCore');
    core.scale.set(1.1, 0.9, 0.40);
    core.position.set(0, 0.176, coreS.z + 0.007);
    core.rotation.x = coreS.pitchX;
    tSlot.add(core);

    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.056, y: Math.max(-0.068, cpBotY + 0.010), w: 0.012 },
            { x: s * 0.042, y: 0.070, w: 0.012 },
            { x: s * 0.054, y: 0.175, w: 0.013 },
            { x: s * 0.064, y: 0.252, w: 0.012 },
          ],
          0.005,
          0.0048,
          mats.topAccent,
          `CyberSeam_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
      const shCap = makeMesh(new THREE.BoxGeometry(0.056, 0.028, 0.072), mats.topAccent, `CyberShoulder_${s > 0 ? 'L' : 'R'}`);
      shCap.position.set(s * 0.036, 0.028, -0.006);
      shCap.rotation.z = -s * 0.26;
      shSlot.add(shCap);
    });

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.01, bodyType);
  } else if (style === 'pirate_captain') {
    // Dramatic High-Collar Pirate Captain Longcoat with gold trim, waist sash & chest medallion
    const pcBotY = shiftBottom(-0.185);
    tSlot.add(buildFittedBodice(shiftBottom(-0.064), collarY, 0.003, mats.topAccent, true, true));

    const pcEase = 0.0155 * sc;
    const pcWaistY = 0.056;
    const pcWaistHip = computeHipMatchedRing(pcWaistY, pcEase, pcEase * 0.96);
    const pcWaistRx = Math.max((isMale ? 0.128 : 0.114) * sc, pcWaistHip.rx * 0.98);
    const pcWaistRz = Math.max((isMale ? 0.098 : 0.090) * sc, pcWaistHip.rz * 0.98);
    const pcLower = buildHipFollowingLowerRings(pcBotY, pcWaistY, pcEase, pcEase * 0.96, pcWaistRx, pcWaistRz, 0.002);
    const rawPcRings: LoftRing[] = [
      ...pcLower,
      { y: pcWaistY, rx: pcWaistRx, rz: pcWaistRz, offsetZ: 0.002 },
      { y: 0.165, rx: (isMale ? 0.150 : 0.126) * sc, rz: (isMale ? 0.105 : 0.099) * sc, offsetZ: 0.000 },
      { y: 0.254, rx: (isMale ? 0.138 : 0.120) * sc, rz: (isMale ? 0.088 : 0.080) * sc, offsetZ: -0.008 },
      { y: 0.282, rx: (isMale ? 0.068 : 0.058) * sc, rz: (isMale ? 0.056 : 0.050) * sc, offsetZ: -0.010 },
    ];
    tSlot.add(
      makeMesh(
        buildWrinkledBodyLoft(smoothGarmentLowerProfile(rawPcRings, 0.135), pcBotY, 0.282, 1.05),
        mats.topMain,
        'PirateCoatBody',
      ),
    );

    // Dramatic high flared wing captain collar with gold rim
    ([-1, 1] as const).forEach((s) => {
      const wing = makeMesh(new THREE.BoxGeometry(0.095, 0.075, 0.012), mats.topMain, `PirateCollarWing_${s > 0 ? 'L' : 'R'}`);
      wing.position.set(s * 0.072, collarY + 0.028, collarZ - 0.004);
      wing.rotation.set(-0.20, s * 0.42, s * 0.46);
      tSlot.add(wing);

      const trim = makeMesh(new THREE.BoxGeometry(0.098, 0.012, 0.015), mats.topAccent, `PirateCollarTrim_${s > 0 ? 'L' : 'R'}`);
      trim.position.set(s * 0.082, collarY + 0.056, collarZ - 0.002);
      trim.rotation.set(-0.20, s * 0.42, s * 0.46);
      tSlot.add(trim);

      // Gold shoulder epaulettes
      const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
      const epaulette = makeMesh(new THREE.BoxGeometry(0.078, 0.014, 0.052), mats.topAccent, `PirateEpaulette_${s > 0 ? 'L' : 'R'}`);
      epaulette.position.set(s * 0.028, 0.036, -0.005);
      epaulette.rotation.z = -s * 0.14;
      shSlot.add(epaulette);
    });

    // Gold captain waist sash + chest medallion
    const sashY = 0.024;
    const sR = computeBodiceBottomRadii(sashY, 0.016, true);
    const sash = makeMesh(new THREE.CylinderGeometry(sR.rx + 0.004, sR.rx + 0.008, 0.052, 36), mats.topAccent, 'PirateSash');
    sash.scale.set(1.0, 1.0, (sR.rz + 0.004) / (sR.rx + 0.004));
    sash.position.set(0, sashY, sR.offsetZ);
    tSlot.add(sash);

    const medS = sampleBodiceSurface(0.195, 0, 0.0155);
    const medallion = makeMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.005, 16), mats.topAccent, 'PirateMedallion');
    medallion.rotation.x = Math.PI * 0.5 + medS.pitchX;
    medallion.position.set(0, 0.195, medS.z + 0.004);
    tSlot.add(medallion);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.10, bodyType);
  } else if (style === 'fur_collar_coat') {
    // Anime Clan / Street Battle Coat with lush multi-tuft plush fur collar mantle
    const fcBotY = shiftBottom(-0.125);
    tSlot.add(buildFittedBodice(fcBotY, collarY, 0.0105, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(fcBotY, 0.0105, true);
    addBottomHemEdge(fcBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.005);

    // Sculpted fluffy plush fur mantle ring around shoulders & collar
    const tuftCount = 16;
    for (let i = 0; i < tuftCount; i++) {
      const ang = (i / tuftCount) * Math.PI * 2;
      const rx = (isMale ? 0.132 : 0.114) * sc;
      const rz = (isMale ? 0.088 : 0.082) * sc;
      const tuft = makeMesh(new THREE.DodecahedronGeometry(0.032 * sc, 1), mats.topAccent, `FurCollarTuft_${i}`);
      tuft.scale.set(1.15, 0.92 + (i % 2) * 0.18, 1.05);
      tuft.position.set(Math.sin(ang) * rx, collarY - 0.004 + (i % 2) * 0.008, Math.cos(ang) * rz - 0.006);
      tSlot.add(tuft);
    }

    // Contoured center coat zip rail
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: Math.max(-0.075, fcBotY + 0.012), w: 0.011 },
          { x: 0, y: 0.110, w: 0.011 },
          { x: 0, y: 0.240, w: 0.011 },
        ],
        0.0105,
        0.0045,
        mats.topAccent,
        'FurCoatZip',
      ),
    );

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.08, bodyType);
  } else if (style === 'scout_cloak') {
    // Anime Expedition Scout Cropped Jacket + Draped Hooded Shoulder Cloak & Leather Harness Straps
    const scBotY = shiftBottom(-0.028);
    tSlot.add(buildFittedBodice(shiftBottom(-0.062), collarY, 0.0025, mats.topMain, true, true));
    tSlot.add(buildFittedBodice(scBotY, collarY, 0.0075, mats.topMain, true, true));

    // Flowing green/accent hooded shoulder cloak draped over upper chest and back
    const cloak = makeMesh(
      createSculptedLoft(
        [
          { y: -0.06, rx: (isMale ? 0.215 : 0.190) * sc, rz: (isMale ? 0.155 : 0.142) * sc, offsetZ: -0.025 },
          { y: 0.10, rx: (isMale ? 0.195 : 0.172) * sc, rz: (isMale ? 0.135 : 0.124) * sc, offsetZ: -0.018 },
          { y: 0.22, rx: (isMale ? 0.168 : 0.146) * sc, rz: (isMale ? 0.112 : 0.104) * sc, offsetZ: -0.012 },
          { y: 0.278, rx: (collarR + 0.026) * sc, rz: (collarR + 0.024) * sc, offsetZ: collarZ },
        ],
        34,
        false,
        true,
      ),
      mats.topAccent,
      'ScoutShoulderCloak',
    );
    tSlot.add(cloak);

    // Folded resting hood behind neck
    const hood = makeMesh(new THREE.SphereGeometry(0.068 * sc, 16, 12), mats.topAccent, 'ScoutHood');
    hood.scale.set(1.25, 0.65, 0.92);
    hood.position.set(0, collarY + 0.012, -0.072);
    tSlot.add(hood);

    // Front cloak clasp seated cleanly on the cloak collar
    const scS = sampleBodiceSurface(collarY - 0.020, 0, 0.015);
    const clasp = makeMesh(new THREE.BoxGeometry(0.032, 0.014, 0.010), mats.topMain, 'ScoutClasp');
    clasp.position.set(0, collarY - 0.020, scS.z + 0.006);
    clasp.rotation.x = scS.pitchX;
    tSlot.add(clasp);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.03, bodyType);
  } else if (style === 'basketball_jersey') {
    // Sleeveless Athletic Basketball Jersey with contrast V-neck & armhole rib trim + chest stripe band
    const bbBotY = shiftBottom(-0.078);
    tSlot.add(buildFittedBodice(bbBotY, collarY - 0.018, 0.006, mats.topMain, true, false));
    const b = computeBodiceBottomRadii(bbBotY, 0.006, true);
    addBottomHemEdge(bbBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.004);

    // Contoured V-neck collar trim hugging the upper chest
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.004, y: 0.194, w: 0.014 },
            { x: s * 0.026, y: 0.232, w: 0.014 },
            { x: s * 0.048, y: 0.264, w: 0.014 },
          ],
          0.006,
          0.0044,
          mats.topAccent,
          `BasketVRib_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      // Contrast armhole trim rings
      const armTrim = makeMesh(new THREE.TorusGeometry(isMale ? 0.056 : 0.046, 0.0055, 8, 22), mats.topAccent, `BasketArmTrim_${s > 0 ? 'L' : 'R'}`);
      armTrim.rotation.y = Math.PI * 0.5;
      armTrim.position.set(s * (isMale ? 0.136 : 0.114), 0.218, -0.004);
      tSlot.add(armTrim);
    });

    // Contoured front horizontal chest team band
    tSlot.add(
      buildChestContourStrip(
        [
          { x: -(isMale ? 0.105 : 0.088), y: 0.165, w: 0.040 },
          { x: 0, y: 0.165, w: 0.040 },
          { x: isMale ? 0.105 : 0.088, y: 0.165, w: 0.040 },
        ],
        0.006,
        0.0042,
        mats.topAccent,
        'BasketChestBand',
        { segsAlong: 14, segsAcross: 4 },
      ),
    );
  } else if (style === 'soccer_jersey') {
    // Athletic Short-Sleeve Soccer / Volley Jersey with sport V-collar, chest chevron stripes & crest
    const sjBotY = shiftBottom(-0.070);
    tSlot.add(buildFittedBodice(sjBotY, collarY, 0.005, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(sjBotY, 0.005, true);
    addBottomHemEdge(sjBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0036);

    // Sport ribbed collar + V-inset
    const sCollar = makeMesh(new THREE.TorusGeometry(collarR + 0.005, 0.008, 10, 28), mats.topAccent, 'SoccerCollar');
    sCollar.rotation.x = Math.PI * 0.5;
    sCollar.position.set(0, collarY + 0.004, collarZ);
    tSlot.add(sCollar);

    // Contoured chest athletic chevron stripes
    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: 0, y: 0.152, w: 0.020 },
            { x: s * 0.044, y: 0.166, w: 0.020 },
            { x: s * (isMale ? 0.092 : 0.076), y: 0.184, w: 0.018 },
          ],
          0.005,
          0.0042,
          mats.topAccent,
          `SoccerChevron_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    // Team crest patch flush on left chest
    const scX = isMale ? 0.062 : 0.050;
    tSlot.add(
      buildChestContourStrip(
        [
          { x: scX, y: 0.194, w: 0.024 },
          { x: scX, y: 0.220, w: 0.024 },
        ],
        0.005,
        0.0042,
        mats.topAccent,
        'SoccerCrest',
      ),
    );

    addSleeveSet(rig, 'short', mats.topMain, mats.topAccent, sc * 1.03, bodyType);
  } else if (style === 'track_jacket') {
    // Zippered High-Collar Athletic Track Jacket with contrast front zip & racing stripes
    const tjBotY = shiftBottom(-0.068);
    tSlot.add(buildFittedBodice(tjBotY, collarY, 0.0085, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(tjBotY, 0.0085, true);
    addBottomHemEdge(tjBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0052);

    // High zip-up sport funnel collar
    const funnel = makeMesh(new THREE.CylinderGeometry(collarR + 0.008, collarR + 0.013, 0.042, 28), mats.topAccent, 'TrackFunnelCollar');
    funnel.position.set(0, collarY + 0.016, collarZ);
    tSlot.add(funnel);

    // Full contoured center zip rail
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: Math.max(-0.064, tjBotY + 0.008), w: 0.011 },
          { x: 0, y: 0.110, w: 0.011 },
          { x: 0, y: 0.258, w: 0.011 },
        ],
        0.0085,
        0.0044,
        mats.topAccent,
        'TrackMainZip',
      ),
    );

    ([-1, 1] as const).forEach((s) => {
      const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
      const stripe = makeMesh(new THREE.BoxGeometry(0.088, 0.012, 0.022), mats.topAccent, `TrackShoulderStripe_${s > 0 ? 'L' : 'R'}`);
      stripe.position.set(s * 0.024, 0.036, -0.006);
      stripe.rotation.z = -s * 0.18;
      shSlot.add(stripe);
    });

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.06, bodyType);
  } else if (style === 'bomber_jacket') {
    // Cropped Puffy Streetwear Bomber / Parka Jacket with quilted baffle bands & ribbed hem
    const bmBotY = shiftBottom(-0.056);
    tSlot.add(buildFittedBodice(bmBotY, collarY, 0.0135, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(bmBotY, 0.0135, true);

    // Snug ribbed bomber waistband & ribbed knit stand collar
    const ribBand = makeMesh(new THREE.CylinderGeometry(b.rx + 0.002, b.rx - 0.004, 0.036, 36), mats.topAccent, 'BomberRibHem');
    ribBand.scale.set(1.0, 1.0, b.rz / b.rx);
    ribBand.position.set(0, bmBotY + 0.012, b.offsetZ);
    tSlot.add(ribBand);

    const ribCollar = makeMesh(new THREE.TorusGeometry(collarR + 0.012, 0.014, 12, 28), mats.topAccent, 'BomberRibCollar');
    ribCollar.rotation.x = Math.PI * 0.5;
    ribCollar.position.set(0, collarY + 0.012, collarZ);
    tSlot.add(ribCollar);

    // Quilted puffer baffle ribs wrapping the torso
    for (let i = 0; i < 3; i++) {
      const qy = 0.045 + i * 0.068;
      const qR = computeBodiceBottomRadii(qy, 0.014, true);
      const qRing = makeMesh(new THREE.TorusGeometry(qR.rx + 0.001, 0.0055, 8, 36), mats.topMain, `BomberQuilt_${i}`);
      qRing.rotation.x = Math.PI * 0.5;
      qRing.scale.set(1.0, (qR.rz + 0.001) / (qR.rx + 0.001), 1.0);
      qRing.position.set(0, qy, qR.offsetZ);
      tSlot.add(qRing);
    }

    // Contoured center metal zip + left sleeve utility zip pocket
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: Math.max(-0.042, bmBotY + 0.018), w: 0.012 },
          { x: 0, y: 0.120, w: 0.012 },
          { x: 0, y: 0.258, w: 0.012 },
        ],
        0.0135,
        0.0046,
        mats.topAccent,
        'BomberZip',
      ),
    );

    const armPocket = makeMesh(new THREE.BoxGeometry(0.016, 0.058, 0.044), mats.topAccent, 'BomberArmPocket');
    armPocket.position.set(0.056, -0.095, -0.005);
    rig.slots.clothLeftUpperArm.add(armPocket);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.15, bodyType);
  } else if (style === 'tactical_vest_shirt') {
    // Combat Shirt + Heavy Tactical Plate Carrier Vest with contoured MOLLE webbing, triple mag pouches & straps
    const tvBotY = shiftBottom(-0.072);
    tSlot.add(buildFittedBodice(tvBotY, collarY, 0.004, mats.topMain, true, true));
    tSlot.add(buildFittedBodice(shiftBottom(-0.045), 0.254, 0.0145, mats.topAccent, true, true));

    // Contoured tactical chest plate carrier panel & MOLLE horizontal webbing rails
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: 0.062, w: isMale ? 0.156 : 0.130 },
          { x: 0, y: 0.155, w: isMale ? 0.162 : 0.136 },
          { x: 0, y: 0.232, w: isMale ? 0.136 : 0.114 },
        ],
        0.0145,
        0.0095,
        mats.topAccent,
        'TacticalChestPlate',
        { segsAlong: 12, segsAcross: 8 },
      ),
    );

    for (let r = 0; r < 3; r++) {
      const my = 0.200 - r * 0.028;
      const halfW = isMale ? 0.072 : 0.058;
      tSlot.add(
        buildChestContourStrip(
          [
            { x: -halfW, y: my, w: 0.009 },
            { x: 0, y: my, w: 0.009 },
            { x: halfW, y: my, w: 0.009 },
          ],
          0.0235,
          0.004,
          mats.topMain,
          `MolleRow_${r}`,
          { segsAlong: 10, segsAcross: 2 },
        ),
      );
    }

    // Triple tactical magazine pouches seated flush along lower chest/abdomen
    ([-1, 0, 1] as const).forEach((pos, idx) => {
      const mx = pos * (isMale ? 0.050 : 0.044);
      const ms = sampleBodiceSurface(0.058, mx, 0.016);
      const mag = makeMesh(new THREE.BoxGeometry(0.038, 0.068, 0.020), mats.topMain, `TacticalMagPouch_${idx}`);
      mag.position.set(mx, 0.058, ms.z + 0.009);
      mag.rotation.set(ms.pitchX, ms.yawY, 0);
      tSlot.add(mag);
      const fs = sampleBodiceSurface(0.088, mx, 0.016);
      const flap = makeMesh(new THREE.BoxGeometry(0.040, 0.016, 0.022), mats.topAccent, `TacticalMagFlap_${idx}`);
      flap.position.set(mx, 0.088, fs.z + 0.010);
      flap.rotation.set(fs.pitchX, fs.yawY, 0);
      tSlot.add(flap);
    });

    // Padded shoulder straps + radio antenna on left shoulder
    ([-1, 1] as const).forEach((s) => {
      const strap = makeMesh(new THREE.BoxGeometry(0.036, 0.095, 0.024), mats.topAccent, `TacticalShStrap_${s > 0 ? 'L' : 'R'}`);
      strap.position.set(s * (isMale ? 0.074 : 0.062), 0.256, 0.012);
      strap.rotation.x = 0.35;
      tSlot.add(strap);
    });
    const antenna = makeMesh(new THREE.CylinderGeometry(0.0025, 0.0035, 0.125, 8), mats.topAccent, 'TacticalRadioAnt');
    antenna.position.set(-0.082, 0.305, -0.055);
    tSlot.add(antenna);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.04, bodyType);
  } else if (style === 'ninja_shinobi_gear') {
    // Full Stealth Ninja / Anbu Battle Suit with contoured chest armor, criss-cross straps, high cowl scarf & arm bracers
    const njBotY = shiftBottom(-0.088);
    tSlot.add(buildFittedBodice(njBotY, collarY, 0.0065, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(njBotY, 0.0065, true);
    addBottomHemEdge(njBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.004);

    // High stealth ninja cowl/scarf wrapping neck + trailing ninja sash behind
    const cowl = makeMesh(new THREE.CylinderGeometry(collarR + 0.015, collarR + 0.022, 0.058, 28), mats.topAccent, 'NinjaCowlCollar');
    cowl.position.set(0, collarY + 0.018, collarZ);
    tSlot.add(cowl);

    const ninjaTail = makeMesh(new THREE.BoxGeometry(0.052, 0.28, 0.009), mats.topAccent, 'NinjaScarfTail');
    ninjaTail.position.set(0.025, 0.145, -0.108);
    ninjaTail.rotation.set(0.22, -0.12, 0.18);
    tSlot.add(ninjaTail);

    // Contoured armored stealth breastplate + criss-cross X-harness straps hugging the chest
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: 0.112, w: isMale ? 0.148 : 0.122 },
          { x: 0, y: 0.168, w: isMale ? 0.160 : 0.132 },
          { x: 0, y: 0.220, w: isMale ? 0.140 : 0.116 },
        ],
        0.0065,
        0.008,
        mats.topAccent,
        'NinjaChestGuard',
        { segsAlong: 10, segsAcross: 8 },
      ),
    );

    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: -s * (isMale ? 0.072 : 0.058), y: 0.040, w: 0.020 },
            { x: 0, y: 0.145, w: 0.020 },
            { x: s * (isMale ? 0.074 : 0.060), y: 0.252, w: 0.020 },
          ],
          0.014,
          0.0046,
          mats.topAccent,
          `NinjaXStrap_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      // Sleek forearm shinobi metal bracers
      const lSlot = s > 0 ? rig.slots.clothLeftLowerArm : rig.slots.clothRightLowerArm;
      const bracer = makeMesh(new THREE.CylinderGeometry(0.036 * sc, 0.031 * sc, 0.11, 18), mats.topAccent, `NinjaBracer_${s > 0 ? 'L' : 'R'}`);
      bracer.position.set(0, -BASE_METRICS.lowerArmLength * 0.62, 0.001);
      lSlot.add(bracer);
    });

    // Ninja waist obi sash
    const obiY = 0.012;
    const obiR = computeBodiceBottomRadii(obiY, 0.008, true);
    const nObi = makeMesh(new THREE.CylinderGeometry(obiR.rx + 0.005, obiR.rx + 0.008, 0.052, 36), mats.topAccent, 'NinjaWaistSash');
    nObi.scale.set(1.0, 1.0, (obiR.rz + 0.005) / (obiR.rx + 0.005));
    nObi.position.set(0, obiY, obiR.offsetZ);
    tSlot.add(nObi);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.02, bodyType);
  } else if (style === 'flannel_shirt') {
    // Open Masculine Streetwear Flannel Shirt layered over crisp inner tee with folded collar & chest pockets
    const flInnerY = shiftBottom(-0.064);
    const flBotY = shiftBottom(-0.088);
    tSlot.add(buildFittedBodice(flInnerY, collarY, 0.0025, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(flBotY, 0.264, 0.0105, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(flBotY, 0.0105, true);
    addBottomHemEdge(flBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.003);

    // Contoured inner tee front panel + collar flaps + chest pockets
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: Math.max(-0.068, flBotY + 0.012), w: 0.050 },
          { x: 0, y: 0.120, w: 0.050 },
          { x: 0, y: 0.258, w: 0.044 },
        ],
        0.0105,
        0.0036,
        mats.topAccent,
        'FlannelInnerTee',
        { segsAlong: 16, segsAcross: 5 },
      ),
    );

    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.022, y: collarY - 0.026, w: 0.028 },
            { x: s * 0.046, y: collarY - 0.004, w: 0.032 },
          ],
          0.0105,
          0.0045,
          mats.topMain,
          `FlannelCollar_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      const fpX = s * (isMale ? 0.062 : 0.050);
      tSlot.add(
        buildChestContourStrip(
          [
            { x: fpX, y: 0.158, w: 0.040 },
            { x: fpX, y: 0.202, w: 0.040 },
          ],
          0.0105,
          0.0045,
          mats.topAccent,
          `FlannelPocket_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.06, bodyType);
  } else if (style === 'denim_jacket') {
    // Classic Trucker Denim Jacket over inner tee with collar, twin chest flap pockets & brass buttons
    const djBotY = shiftBottom(-0.064);
    tSlot.add(buildFittedBodice(shiftBottom(-0.062), collarY, 0.0025, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(djBotY, 0.264, 0.0115, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(djBotY, 0.0115, true);
    addBottomHemEdge(djBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.004);

    // Contoured inner tee front strip + collar & chest flap pockets
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: Math.max(-0.056, djBotY + 0.010), w: 0.044 },
          { x: 0, y: 0.125, w: 0.044 },
          { x: 0, y: 0.258, w: 0.040 },
        ],
        0.0115,
        0.0036,
        mats.topAccent,
        'DenimInnerTee',
        { segsAlong: 16, segsAcross: 5 },
      ),
    );

    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.024, y: collarY - 0.026, w: 0.030 },
            { x: s * 0.050, y: collarY - 0.004, w: 0.036 },
          ],
          0.0115,
          0.0048,
          mats.topMain,
          `DenimCollar_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      const dpX = s * (isMale ? 0.062 : 0.050);
      tSlot.add(
        buildChestContourStrip(
          [
            { x: dpX, y: 0.162, w: 0.042 },
            { x: dpX, y: 0.204, w: 0.042 },
          ],
          0.0115,
          0.0048,
          mats.topMain,
          `DenimPocket_${s > 0 ? 'L' : 'R'}`,
        ),
      );
      tSlot.add(
        buildChestContourStrip(
          [
            { x: dpX, y: 0.196, w: 0.044 },
            { x: dpX, y: 0.210, w: 0.044 },
          ],
          0.016,
          0.0038,
          mats.topAccent,
          `DenimPocketFlap_${s > 0 ? 'L' : 'R'}`,
        ),
      );
    });

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.09, bodyType);
  } else if (style === 'varsity_jacket') {
    // Classic Two-Tone Letterman Varsity Baseball Jacket (main body, contrast accent sleeves & striped rib trim)
    const vjBotY = shiftBottom(-0.058);
    tSlot.add(buildFittedBodice(vjBotY, collarY, 0.0115, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(vjBotY, 0.0115, true);

    // Striped varsity waistband & stand rib collar
    const vHem = makeMesh(new THREE.CylinderGeometry(b.rx + 0.002, b.rx - 0.003, 0.036, 36), mats.topAccent, 'VarsityRibHem');
    vHem.scale.set(1.0, 1.0, b.rz / b.rx);
    vHem.position.set(0, vjBotY + 0.012, b.offsetZ);
    tSlot.add(vHem);

    const vCollar = makeMesh(new THREE.TorusGeometry(collarR + 0.011, 0.012, 10, 28), mats.topAccent, 'VarsityCollar');
    vCollar.rotation.x = Math.PI * 0.5;
    vCollar.position.set(0, collarY + 0.010, collarZ);
    tSlot.add(vCollar);

    // Snap buttons & letter patch seated flush along chest curve
    for (let i = 0; i < 5; i++) {
      const y = 0.236 - i * 0.052;
      const vs = sampleBodiceSurface(y, 0, 0.0115);
      const snap = makeMesh(new THREE.CylinderGeometry(0.0050, 0.0050, 0.004, 12), mats.topAccent, `VarsitySnap_${i}`);
      snap.rotation.x = Math.PI * 0.5 + vs.pitchX;
      snap.position.set(0, y, vs.z + 0.0025);
      tSlot.add(snap);
    }
    const vpX = isMale ? 0.062 : 0.050;
    tSlot.add(
      buildChestContourStrip(
        [
          { x: vpX, y: 0.164, w: 0.034 },
          { x: vpX, y: 0.204, w: 0.034 },
        ],
        0.0115,
        0.0042,
        mats.topAccent,
        'VarsityLetterPatch',
      ),
    );

    // Contrast two-tone sleeves!
    addSleeveSet(rig, 'long', mats.topAccent, mats.topMain, sc * 1.11, bodyType);
  } else if (style === 'trench_coat') {
    // Long Masculine Belted Detective / Anime Trench Coat with wide storm lapels, double buttons & belt
    const tcBotY = shiftBottom(-0.24);
    tSlot.add(buildFittedBodice(shiftBottom(-0.064), collarY, 0.0025, mats.topAccent, true, true));

    const tcEase = 0.0155 * sc;
    const tcWaistY = 0.056;
    const tcWaistHip = computeHipMatchedRing(tcWaistY, tcEase, tcEase * 0.96);
    const tcWaistRx = Math.max((isMale ? 0.130 : 0.114) * sc, tcWaistHip.rx * 0.98);
    const tcWaistRz = Math.max((isMale ? 0.098 : 0.090) * sc, tcWaistHip.rz * 0.98);
    const tcLower = buildHipFollowingLowerRings(tcBotY, tcWaistY, tcEase, tcEase * 0.96, tcWaistRx, tcWaistRz, 0.002);
    const rawTcRings: LoftRing[] = [
      ...tcLower,
      { y: tcWaistY, rx: tcWaistRx, rz: tcWaistRz, offsetZ: 0.002 },
      { y: 0.168, rx: (isMale ? 0.152 : 0.126) * sc, rz: (isMale ? 0.106 : 0.099) * sc, offsetZ: 0.000 },
      { y: 0.254, rx: (isMale ? 0.140 : 0.120) * sc, rz: (isMale ? 0.090 : 0.082) * sc, offsetZ: -0.008 },
      { y: 0.282, rx: (isMale ? 0.068 : 0.058) * sc, rz: (isMale ? 0.058 : 0.050) * sc, offsetZ: -0.010 },
    ];
    tSlot.add(
      makeMesh(
        buildWrinkledBodyLoft(smoothGarmentLowerProfile(rawTcRings, 0.135), tcBotY, 0.282, 1.05),
        mats.topMain,
        'TrenchCoatBody',
      ),
    );

    // High turned-up coat collar + contoured double-breasted lapels + flush button columns
    const collarBack = makeMesh(new THREE.CylinderGeometry(collarR + 0.012, collarR + 0.018, 0.044, 24, 1, false, Math.PI * 0.45, Math.PI * 1.1), mats.topMain, 'TrenchCollar');
    collarBack.position.set(0, collarY + 0.016, collarZ);
    tSlot.add(collarBack);

    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.018, y: 0.135, w: 0.028 },
            { x: s * 0.044, y: 0.205, w: 0.044 },
            { x: s * 0.058, y: 0.264, w: 0.040 },
          ],
          0.0155,
          0.0052,
          mats.topMain,
          `TrenchLapel_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      for (let i = 0; i < 3; i++) {
        const by = 0.155 - i * 0.054;
        const bx = s * 0.032;
        const bs = sampleBodiceSurface(by, bx, 0.0155);
        const btn = makeMesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 12), mats.topAccent, `TrenchBtn_${s}_${i}`);
        btn.rotation.set(Math.PI * 0.5 + bs.pitchX, 0, -bs.yawY);
        btn.position.set(bx, by, bs.z + 0.003);
        tSlot.add(btn);
      }
    });

    // Classic belted trench waist strap + metallic buckle
    const beltY = 0.032;
    const bR = computeBodiceBottomRadii(beltY, 0.017, true);
    const belt = makeMesh(new THREE.CylinderGeometry(bR.rx + 0.004, bR.rx + 0.006, 0.036, 38), mats.topAccent, 'TrenchBelt');
    belt.scale.set(1.0, 1.0, (bR.rz + 0.004) / (bR.rx + 0.004));
    belt.position.set(0, beltY, bR.offsetZ);
    tSlot.add(belt);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.10, bodyType);
  } else if (style === 'techwear_parka') {
    // Urban Cyberpunk / Techwear Tactical Parka with high storm mask-collar, contoured chest harness & buckle
    const tpBotY = shiftBottom(-0.108);
    tSlot.add(buildFittedBodice(tpBotY, collarY, 0.0125, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(tpBotY, 0.0125, true);
    addBottomHemEdge(tpBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0045);

    // High techwear storm cowl collar
    const stormCollar = makeMesh(new THREE.CylinderGeometry(collarR + 0.018, collarR + 0.026, 0.062, 26), mats.topMain, 'TechStormCollar');
    stormCollar.position.set(0, collarY + 0.022, collarZ);
    tSlot.add(stormCollar);

    const collarStripe = makeMesh(new THREE.TorusGeometry(collarR + 0.020, 0.0042, 8, 26), mats.topAccent, 'TechCollarGlow');
    collarStripe.rotation.x = Math.PI * 0.5;
    collarStripe.position.set(0, collarY + 0.046, collarZ);
    tSlot.add(collarStripe);

    // Contoured diagonal tactical chest sling strap + flush Fidlock chest buckle
    tSlot.add(
      buildChestContourStrip(
        [
          { x: -(isMale ? 0.076 : 0.064), y: 0.032, w: 0.026 },
          { x: 0, y: 0.145, w: 0.026 },
          { x: isMale ? 0.076 : 0.064, y: 0.256, w: 0.026 },
        ],
        0.0125,
        0.0056,
        mats.topAccent,
        'TechSlingStrap',
      ),
    );

    const bkS = sampleBodiceSurface(0.160, 0.012, 0.018);
    const buckle = makeMesh(new THREE.BoxGeometry(0.036, 0.028, 0.012), mats.topMain, 'TechChestBuckle');
    buckle.position.set(0.012, 0.160, bkS.z + 0.006);
    buckle.rotation.set(bkS.pitchX, bkS.yawY, 0);
    tSlot.add(buckle);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.12, bodyType);
  } else if (style === 'zip_cardigan') {
    // Relaxed Masculine Open Knit Cardigan layered over crisp tee with contoured shawl collar & hip pockets
    const cdBotY = shiftBottom(-0.088);
    tSlot.add(buildFittedBodice(shiftBottom(-0.064), collarY, 0.0025, mats.topAccent, true, true));
    tSlot.add(buildFittedBodice(cdBotY, 0.258, 0.010, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(cdBotY, 0.010, true);
    addBottomHemEdge(cdBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.004);

    // Contoured center V-neck tee expose + soft knit shawl lapels hugging chest
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: Math.max(-0.068, cdBotY + 0.014), w: 0.056 },
          { x: 0, y: 0.125, w: 0.056 },
          { x: 0, y: 0.254, w: 0.048 },
        ],
        0.010,
        0.0034,
        mats.topAccent,
        'CardiganInnerTee',
        { segsAlong: 16, segsAcross: 5 },
      ),
    );

    ([-1, 1] as const).forEach((s) => {
      tSlot.add(
        buildChestContourStrip(
          [
            { x: s * 0.038, y: Math.max(-0.068, cdBotY + 0.014), w: 0.024 },
            { x: s * 0.038, y: 0.130, w: 0.024 },
            { x: s * 0.042, y: 0.256, w: 0.024 },
          ],
          0.010,
          0.0052,
          mats.topMain,
          `CardiganShawl_${s > 0 ? 'L' : 'R'}`,
        ),
      );

      const pkt = makeMesh(new THREE.BoxGeometry(0.048, 0.054, 0.009), mats.topAccent, `CardiganPocket_${s > 0 ? 'L' : 'R'}`);
      pkt.position.set(s * (isMale ? 0.082 : 0.070), -0.025, isMale ? 0.086 : 0.084);
      pkt.rotation.y = s * 0.44;
      tSlot.add(pkt);
    });

    addSleeveSet(rig, 'long', mats.topMain, mats.topMain, sc * 1.07, bodyType);
  } else if (style === 'muscle_compression') {
    // Athletic Fitted Gym / Compression Shirt with sculpted sporty contrast side panels & seam lines
    const mcBotY = shiftBottom(-0.066);
    tSlot.add(buildFittedBodice(mcBotY, collarY, 0.0032, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(mcBotY, 0.0032, true);
    addBottomHemEdge(mcBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.0032);

    const neckTrim = makeMesh(new THREE.TorusGeometry(collarR + 0.003, 0.0058, 10, 28), mats.topAccent, 'GymCollarTrim');
    neckTrim.rotation.x = Math.PI * 0.5;
    neckTrim.position.set(0, collarY + 0.002, collarZ);
    tSlot.add(neckTrim);

    // Athletic contour contrast stripes framing pecs & obliques
    ([-1, 1] as const).forEach((s) => {
      const sideSeam = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * (isMale ? 0.085 : 0.070), 0.248, 0.056),
        new THREE.Vector3(s * (isMale ? 0.105 : 0.086), 0.165, 0.064),
        new THREE.Vector3(s * (isMale ? 0.095 : 0.080), 0.055, 0.058),
        new THREE.Vector3(s * (isMale ? 0.102 : 0.088), mcBotY + 0.012, 0.052),
      ]);
      tSlot.add(makeMesh(new THREE.TubeGeometry(sideSeam, 20, 0.0062, 8, false), mats.topAccent, `GymContour_${s > 0 ? 'L' : 'R'}`));
    });

    addSleeveSet(rig, 'short', mats.topMain, mats.topAccent, sc * 0.96, bodyType);
  } else if (style === 'sleeveless_hoodie') {
    // Street / Fighter Sleeveless Hoodie with resting back hood, contoured drawstrings & kangaroo pocket
    const shBotY = shiftBottom(-0.072);
    tSlot.add(buildFittedBodice(shBotY, collarY, 0.0095, mats.topMain, true, false));
    const b = computeBodiceBottomRadii(shBotY, 0.0095, true);
    addBottomHemEdge(shBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.005);

    // Sculpted resting hoodie cowl behind neck + contoured drawstrings
    const hood = makeMesh(new THREE.SphereGeometry(0.082 * sc, 18, 14), mats.topMain, 'SleevelessHoodCowl');
    hood.scale.set(1.22, 0.72, 0.96);
    hood.position.set(0, collarY + 0.012, -0.074);
    tSlot.add(hood);

    const hoodRing = makeMesh(new THREE.TorusGeometry(collarR + 0.014, 0.014, 10, 26), mats.topMain, 'SleevelessHoodRim');
    hoodRing.rotation.x = Math.PI * 0.5;
    hoodRing.position.set(0, collarY + 0.008, collarZ + 0.002);
    tSlot.add(hoodRing);

    ([-1, 1] as const).forEach((s) => {
      const cx = s * 0.022;
      const cordPts = [0.260, 0.228, 0.194, 0.160].map((cy) => new THREE.Vector3(cx, cy, sampleBodiceFrontZ(cy, cx, 0.0095, false) + 0.0045));
      tSlot.add(makeMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 14, 0.0032, 8, false), mats.topAccent, `SLHoodCord_${s > 0 ? 'L' : 'R'}`));

      const armRib = makeMesh(new THREE.TorusGeometry(isMale ? 0.058 : 0.048, 0.006, 8, 22), mats.topAccent, `SLHoodArm_${s > 0 ? 'L' : 'R'}`);
      armRib.rotation.y = Math.PI * 0.5;
      armRib.position.set(s * (isMale ? 0.140 : 0.118), 0.218, -0.004);
      tSlot.add(armRib);
    });

    // Contoured front kangaroo pocket
    tSlot.add(
      buildChestContourStrip(
        [
          { x: 0, y: -0.032, w: isMale ? 0.148 : 0.124 },
          { x: 0, y: 0.038, w: isMale ? 0.122 : 0.102 },
        ],
        0.0095,
        0.008,
        mats.topAccent,
        'SLHoodPocket',
        { segsAlong: 8, segsAcross: 8, overPantsFlare: false },
      ),
    );
  } else if (style === 'street_oversized_tee') {
    // Boxy Dropped-Shoulder Oversized Streetwear Tee with thick collar rib & contoured chest graphic block
    const otBotY = shiftBottom(-0.112);
    tSlot.add(buildFittedBodice(otBotY, collarY, 0.013, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(otBotY, 0.013, true);
    addBottomHemEdge(otBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topMain, 0.004);

    const thickCollar = makeMesh(new THREE.TorusGeometry(collarR + 0.006, 0.010, 10, 28), mats.topMain, 'OversizeCrewCollar');
    thickCollar.rotation.x = Math.PI * 0.5;
    thickCollar.position.set(0, collarY + 0.003, collarZ);
    tSlot.add(thickCollar);

    // Contoured streetwear chest graphic stripe block
    tSlot.add(
      buildChestContourStrip(
        [
          { x: -(isMale ? 0.070 : 0.056), y: 0.174, w: 0.042 },
          { x: 0, y: 0.174, w: 0.042 },
          { x: isMale ? 0.070 : 0.056, y: 0.174, w: 0.042 },
        ],
        0.013,
        0.0042,
        mats.topAccent,
        'OversizeGraphic',
        { segsAlong: 10, segsAcross: 4 },
      ),
    );

    addSleeveSet(rig, 'short', mats.topMain, mats.topAccent, sc * 1.18, bodyType);
  } else if (style === 'military_commander') {
    // Sharp High-Collar Military Commander Uniform Coat with flush double-row gold buttons, epaulettes & contoured Sam Browne belt
    const mcBotY = shiftBottom(-0.105);
    tSlot.add(buildFittedBodice(mcBotY, collarY, 0.010, mats.topMain, true, true));
    const b = computeBodiceBottomRadii(mcBotY, 0.010, true);
    addBottomHemEdge(mcBotY + 0.001, b.rx, b.rz, b.offsetZ, mats.topAccent, 0.004);

    // High gold-rimmed officer collar
    const offCollar = makeMesh(new THREE.CylinderGeometry(collarR + 0.007, collarR + 0.012, 0.044, 28), mats.topMain, 'CommanderCollar');
    offCollar.position.set(0, collarY + 0.018, collarZ);
    tSlot.add(offCollar);

    const collarGold = makeMesh(new THREE.TorusGeometry(collarR + 0.008, 0.0042, 8, 28), mats.topAccent, 'CommanderCollarTrim');
    collarGold.rotation.x = Math.PI * 0.5;
    collarGold.position.set(0, collarY + 0.038, collarZ);
    tSlot.add(collarGold);

    // Double-breasted officer gold buttons seated flush + gold shoulder epaulettes
    ([-1, 1] as const).forEach((s) => {
      for (let i = 0; i < 4; i++) {
        const by = 0.228 - i * 0.052;
        const bx = s * 0.032;
        const bs = sampleBodiceSurface(by, bx, 0.010);
        const btn = makeMesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 12), mats.topAccent, `CommanderBtn_${s}_${i}`);
        btn.rotation.set(Math.PI * 0.5 + bs.pitchX, 0, -bs.yawY);
        btn.position.set(bx, by, bs.z + 0.003);
        tSlot.add(btn);
      }

      const shSlot = s > 0 ? rig.slots.clothLeftShoulder : rig.slots.clothRightShoulder;
      const ep = makeMesh(new THREE.BoxGeometry(0.076, 0.014, 0.046), mats.topAccent, `CommanderEpaulette_${s > 0 ? 'L' : 'R'}`);
      ep.position.set(s * 0.026, 0.035, -0.005);
      ep.rotation.z = -s * 0.14;
      shSlot.add(ep);
    });

    // Contoured diagonal Sam Browne officer chest sash + waist belt
    tSlot.add(
      buildChestContourStrip(
        [
          { x: isMale ? 0.074 : 0.062, y: 0.028, w: 0.022 },
          { x: 0, y: 0.145, w: 0.022 },
          { x: -(isMale ? 0.074 : 0.062), y: 0.258, w: 0.022 },
        ],
        0.010,
        0.0052,
        mats.topAccent,
        'CommanderCrossBelt',
      ),
    );

    const beltY = 0.016;
    const wR = computeBodiceBottomRadii(beltY, 0.012, true);
    const wBelt = makeMesh(new THREE.CylinderGeometry(wR.rx + 0.004, wR.rx + 0.006, 0.034, 38), mats.topAccent, 'CommanderWaistBelt');
    wBelt.scale.set(1.0, 1.0, (wR.rz + 0.004) / (wR.rx + 0.004));
    wBelt.position.set(0, beltY, wR.offsetZ);
    tSlot.add(wBelt);

    addSleeveSet(rig, 'long', mats.topMain, mats.topAccent, sc * 1.06, bodyType);
  }
}

/**
 * 2. BOTTOM CLOTHING / PANTS & SKIRTS (All 6 requested styles; 'short_pants' matches Reference Image 1 & 3!)
 */
export function buildBottomClothing(
  rig: HumanoidRig,
  clothing: ClothingConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  const slots = [
    rig.slots.clothHip,
    rig.slots.clothLeftUpperLeg,
    rig.slots.clothRightUpperLeg,
    rig.slots.clothLeftLowerLeg,
    rig.slots.clothRightLowerLeg,
  ];
  slots.forEach((g) => {
    disposeGroupGeometries(g);
    g.clear();
  });

  const style = clothing.bottomStyle;
  // Modesty rule: selecting "none" (tanpa celana) always equips fitted base short pants
  const isMandatoryBaseShorts = style === 'none';

  const isMale = bodyType === 'male';
  const sc = isMandatoryBaseShorts ? 1.0 : clothing.bottomScale;
  // Pants stay sleek & close to body so shirts/tops ALWAYS drape cleanly outside pants!
  const pad = 0.0040 * sc;
  const hSlot = rig.slots.clothHip;
  const uLegLen = BASE_METRICS.upperLegLength - 0.025;
  const lLegLen = BASE_METRICS.lowerLegLength;

  // Pelvis wrap shared by shorts & pants (snug waist tucked cleanly UNDER shirts + smooth hip-to-thigh silhouette!)
  const addPelvisWrap = (extraPad: number, customMat: THREE.Material = mats.bottomMain, meshName = 'BottomPelvisWrap') => {
    const p = pad + extraPad;
    const pelvis = makeMesh(
      createSculptedLoft(
        isMale
          ? [
              { y: -0.090, rx: 0.086 + p * 0.65, rz: 0.060 + p * 0.65, offsetZ: -0.001 },
              { y: -0.072, rx: 0.115 + p * 0.85, rz: 0.070 + p * 0.85, offsetZ: -0.002, backBulge: 0.005 },
              { y: -0.046, rx: 0.121 + p * 0.90, rz: 0.075 + p * 0.90, offsetZ: -0.002, backBulge: 0.009, backCleft: 0.004 },
              { y: -0.012, rx: 0.121 + p * 0.90, rz: 0.077 + p * 0.90, offsetZ: -0.001, backBulge: 0.010, backCleft: 0.005 },
              { y: 0.028, rx: 0.117 + p * 0.82, rz: 0.077 + p * 0.82, offsetZ: 0.000, backBulge: 0.008, backCleft: 0.004 },
              { y: 0.070, rx: 0.111 + p * 0.60, rz: 0.076 + p * 0.60, offsetZ: 0.001, backBulge: 0.004 },
              { y: 0.104, rx: 0.107 + p * 0.42, rz: 0.075 + p * 0.42, offsetZ: 0.002 },
            ]
          : [
              { y: -0.090, rx: 0.080 + p * 0.60, rz: 0.058 + p * 0.60, offsetZ: -0.001 },
              { y: -0.072, rx: 0.117 + p * 0.85, rz: 0.071 + p * 0.85, offsetZ: -0.002, backBulge: 0.006 },
              { y: -0.046, rx: 0.128 + p * 0.90, rz: 0.078 + p * 0.90, offsetZ: -0.002, backBulge: 0.012, backCleft: 0.003 },
              { y: -0.012, rx: 0.130 + p * 0.90, rz: 0.081 + p * 0.90, offsetZ: -0.002, backBulge: 0.015, backCleft: 0.004 },
              { y: 0.028, rx: 0.124 + p * 0.82, rz: 0.078 + p * 0.82, offsetZ: 0.000, backBulge: 0.012, backCleft: 0.003 },
              { y: 0.070, rx: 0.111 + p * 0.60, rz: 0.074 + p * 0.60, offsetZ: 0.001, backBulge: 0.005 },
              { y: 0.102, rx: 0.098 + p * 0.40, rz: 0.071 + p * 0.40, offsetZ: 0.003 },
            ],
        44,
        true,
        true,
      ),
      customMat,
      meshName,
    );
    hSlot.add(pelvis);
  };

  // Fitted inner safety short pants (spats) worn underneath every skirt so viewing from below never shows nudity
  // Stays tightly contoured (+2.5mm outside skin) so it NEVER pokes through outer skirt layers (+9mm outside skin)
  const addInnerSafetyShorts = (shortMat: THREE.Material) => {
    const sp = 0.0025;
    const pelvis = makeMesh(
      createSculptedLoft(
        isMale
          ? [
              { y: -0.090, rx: 0.086 + sp * 0.7, rz: 0.060 + sp * 0.7, offsetZ: -0.001 },
              { y: -0.072, rx: 0.114 + sp, rz: 0.070 + sp, offsetZ: -0.002, backBulge: 0.005 },
              { y: -0.046, rx: 0.120 + sp, rz: 0.075 + sp, offsetZ: -0.002, backBulge: 0.009, backCleft: 0.003 },
              { y: -0.012, rx: 0.120 + sp, rz: 0.077 + sp, offsetZ: -0.001, backBulge: 0.010, backCleft: 0.004 },
              { y: 0.028, rx: 0.116 + sp, rz: 0.077 + sp, offsetZ: 0.000, backBulge: 0.008 },
              { y: 0.070, rx: 0.111 + sp * 0.75, rz: 0.076 + sp * 0.75, offsetZ: 0.001, backBulge: 0.004 },
              { y: 0.098, rx: 0.107 + sp * 0.55, rz: 0.075 + sp * 0.55, offsetZ: 0.002 },
            ]
          : [
              { y: -0.090, rx: 0.080 + sp * 0.7, rz: 0.058 + sp * 0.7, offsetZ: -0.001 },
              { y: -0.072, rx: 0.117 + sp, rz: 0.071 + sp, offsetZ: -0.002, backBulge: 0.006 },
              { y: -0.046, rx: 0.127 + sp, rz: 0.078 + sp, offsetZ: -0.002, backBulge: 0.012, backCleft: 0.003 },
              { y: -0.012, rx: 0.129 + sp, rz: 0.081 + sp, offsetZ: -0.002, backBulge: 0.015, backCleft: 0.004 },
              { y: 0.028, rx: 0.124 + sp, rz: 0.078 + sp, offsetZ: 0.000, backBulge: 0.012, backCleft: 0.003 },
              { y: 0.070, rx: 0.112 + sp * 0.75, rz: 0.075 + sp * 0.75, offsetZ: 0.001, backBulge: 0.005 },
              { y: 0.096, rx: 0.099 + sp * 0.55, rz: 0.071 + sp * 0.55, offsetZ: 0.003 },
            ],
        40,
        true,
        true,
      ),
      shortMat,
      'InnerSafetyShortsPelvis',
    );
    hSlot.add(pelvis);

    const legBoost = isMale ? 0.004 : 0;
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const legShort = makeMesh(
        createSculptedLoft(
          [
            { y: 0.056, rx: 0.046 + legBoost + sp * 0.6, rz: 0.051 + legBoost + sp * 0.6, offsetX: -s * 0.016, offsetZ: -0.005 },
            { y: 0.024, rx: 0.056 + legBoost + sp * 0.85, rz: 0.059 + legBoost + sp * 0.85, offsetX: -s * 0.009, offsetZ: -0.005, backBulge: 0.005 },
            { y: -0.012, rx: 0.060 + legBoost + sp, rz: 0.062 + legBoost + sp, offsetX: -s * 0.004, offsetZ: -0.004, backBulge: 0.005 },
            { y: -0.052, rx: 0.060 + legBoost + sp, rz: 0.062 + legBoost + sp, offsetX: -s * 0.001, offsetZ: -0.001, frontBulge: 0.003, backBulge: 0.003 },
            { y: -0.094, rx: 0.058 + legBoost + sp, rz: 0.060 + legBoost + sp, offsetX: 0, offsetZ: 0.002, frontBulge: 0.003, backBulge: 0.002 },
          ],
          30,
          false,
          true,
        ),
        shortMat,
        `InnerSafetyShortsLeg_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(legShort);
    });
  };

  if (style === 'short_pants' || isMandatoryBaseShorts) {
    const shortsMainMat = isMandatoryBaseShorts ? mats.modestyBase : mats.bottomMain;
    const shortsAccentMat = isMandatoryBaseShorts ? mats.modestyTrim : mats.bottomAccent;
    if (isMale) {
      // Relaxed athletic mid-thigh white shorts matching Male Reference Sheet (01-04)
      const athleticEase = 0.008 * sc;
      addPelvisWrap(athleticEase, shortsMainMat);

      // Subtle elasticated athletic shorts waistband
      const band = makeMesh(
        createSculptedLoft(
          [
            { y: 0.088, rx: 0.112 + pad * 0.55, rz: 0.079 + pad * 0.55, offsetZ: 0.002 },
            { y: 0.106, rx: 0.111 + pad * 0.48, rz: 0.078 + pad * 0.48, offsetZ: 0.002 },
          ],
          40,
          true,
          true,
        ),
        shortsAccentMat,
        'AthleticShortsBand',
      );
      hSlot.add(band);

      ([-1, 1] as const).forEach((s) => {
        const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
        const p = pad + athleticEase;
        const maleShortRings: LoftRing[] = [
          { y: 0.056, rx: 0.050 + p * 0.55, rz: 0.053 + p * 0.55, offsetX: -s * 0.015, offsetZ: -0.004 },
          { y: 0.022, rx: 0.060 + p * 0.80, rz: 0.062 + p * 0.80, offsetX: -s * 0.008, offsetZ: -0.004, backBulge: 0.004 },
          { y: -0.018, rx: 0.065 + p * 0.92, rz: 0.067 + p * 0.90, offsetX: -s * 0.002, offsetZ: -0.002, frontBulge: 0.004, backBulge: 0.004 },
          { y: -0.078, rx: 0.066 + p * 1.05, rz: 0.068 + p * 1.02, offsetX: 0, offsetZ: 0.001, frontBulge: 0.006, backBulge: 0.004 },
          { y: -0.148, rx: 0.065 + p * 1.15, rz: 0.066 + p * 1.12, offsetX: 0, offsetZ: 0.003, frontBulge: 0.005, backBulge: 0.002 },
        ];
        const legShort = makeMesh(
          isMandatoryBaseShorts
            ? createSculptedLoft(maleShortRings, 32, false, true)
            : buildWrinkledPantLoft(maleShortRings, 'upper', 0.168, s, 0.78),
          shortsMainMat,
          `ShortLeg_${s > 0 ? 'L' : 'R'}`,
        );
        uSlot.add(legShort);

        // Crisp stitched shorts bottom hem edge
        const hem = makeMesh(
          new THREE.TorusGeometry(0.065 + p * 1.15, 0.0024, 8, 32),
          shortsAccentMat,
          `ShortHem_${s > 0 ? 'L' : 'R'}`,
        );
        hem.rotation.x = Math.PI * 0.5;
        hem.scale.set(1.0, (0.066 + p * 1.12) / (0.065 + p * 1.15), 1.0);
        hem.position.set(0, -0.148, 0.003);
        uSlot.add(hem);
      });
    } else {
      // EXACT FITTED WHITE SHORTS (Upper thigh tapers tangentially inside pelvis in both X and Z for zero seam!)
      addPelvisWrap(0.0, shortsMainMat);
      ([-1, 1] as const).forEach((s) => {
        const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
        const femaleShortRings: LoftRing[] = [
          { y: 0.056, rx: 0.046 + pad * 0.55, rz: 0.051 + pad * 0.55, offsetX: -s * 0.016, offsetZ: -0.005 },
          { y: 0.024, rx: 0.056 + pad * 0.78, rz: 0.059 + pad * 0.78, offsetX: -s * 0.009, offsetZ: -0.005, backBulge: 0.005 },
          { y: -0.012, rx: 0.060 + pad * 0.88, rz: 0.062 + pad * 0.86, offsetX: -s * 0.004, offsetZ: -0.004, backBulge: 0.005 },
          { y: -0.048, rx: 0.060 + pad, rz: 0.062 + pad, offsetX: -s * 0.001, offsetZ: -0.001, frontBulge: 0.003, backBulge: 0.003 },
          { y: -0.084, rx: 0.059 + pad, rz: 0.061 + pad, offsetX: 0, offsetZ: 0.002, frontBulge: 0.003, backBulge: 0.002 },
        ];
        const legShort = makeMesh(
          isMandatoryBaseShorts
            ? createSculptedLoft(femaleShortRings, 32, false, true)
            : buildWrinkledPantLoft(femaleShortRings, 'upper', 0.104, s, 0.65),
          shortsMainMat,
          `ShortLeg_${s > 0 ? 'L' : 'R'}`,
        );
        uSlot.add(legShort);
      });
    }
  } else if (style === 'long_pants' || style === 'jeans' || style === 'casual_pants') {
    const loose = style === 'casual_pants' ? 0.012 : style === 'jeans' ? 0.004 : 0.006;
    // Use FULL matching looseness on pelvis so pants flow seamlessly from waist -> hips -> upper thighs with zero step!
    addPelvisWrap(loose);

    // Subtle tucked waistband detail so it sits cleanly underneath snug tops
    const waistband = makeMesh(
      new THREE.TorusGeometry((isMale ? 0.107 : 0.099) + loose * 0.42, 0.0036, 10, 32),
      mats.bottomAccent,
      'Waistband',
    );
    waistband.rotation.x = Math.PI * 0.5;
    waistband.scale.set(1.0, isMale ? 0.72 : 0.75, 1.0);
    waistband.position.set(0, isMale ? 0.100 : 0.098, 0.002);
    hSlot.add(waistband);

    const legBoost = isMale ? 0.0062 : 0;
    const calfBoost = isMale ? 0.0050 : 0;

    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const p = pad + loose;
      const kneeRx = 0.0405 + calfBoost + p;
      const kneeRz = 0.0415 + calfBoost + p;

      const pantAmp = style === 'casual_pants' ? 1.0 : style === 'jeans' ? 0.88 : 0.94;
      const uPantRings = [
        { y: 0.056, rx: 0.046 + legBoost * 0.65 + p * 0.55, rz: 0.051 + legBoost * 0.45 + p * 0.55, offsetX: -s * (isMale ? 0.015 : 0.016), offsetZ: -0.005 },
        { y: 0.024, rx: 0.056 + legBoost * 0.75 + p * 0.78, rz: 0.059 + legBoost * 0.60 + p * 0.78, offsetX: -s * (isMale ? 0.008 : 0.009), offsetZ: -0.005, backBulge: 0.005 },
        { y: -0.012, rx: 0.060 + legBoost * 0.90 + p * 0.88, rz: 0.062 + legBoost * 0.80 + p * 0.84, offsetX: -s * (isMale ? 0.003 : 0.004), offsetZ: -0.004, backBulge: 0.005 },
        { y: -0.056, rx: 0.060 + legBoost + p * 0.96, rz: 0.062 + legBoost + p * 0.92, offsetX: -s * 0.001, offsetZ: 0.000, frontBulge: isMale ? 0.006 : 0.003, backBulge: 0.004 },
        { y: -uLegLen * 0.48, rx: 0.055 + legBoost + p, rz: 0.057 + legBoost + p, offsetX: 0, offsetZ: 0.004, frontBulge: isMale ? 0.006 : 0.0035 },
        { y: -uLegLen * 0.80, rx: 0.0455 + calfBoost + p, rz: 0.047 + calfBoost + p, offsetX: 0, offsetZ: 0.0025 },
        { y: -uLegLen * 0.94, rx: kneeRx + 0.001, rz: kneeRz + 0.001, offsetX: 0, offsetZ: 0.0013 },
        { y: -uLegLen, rx: kneeRx, rz: kneeRz, offsetX: 0, offsetZ: 0.001 },
        { y: -uLegLen - 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetX: 0, offsetZ: 0.001 },
      ];
      const uPantGeom = buildWrinkledPantLoft(uPantRings, 'upper', uLegLen, s, pantAmp);
      const uPant = makeMesh(uPantGeom, mats.bottomMain, `PantUpper_${s > 0 ? 'L' : 'R'}`);
      uSlot.add(uPant);

      // Seamless pant knee joint cap so straight & bent knees have zero step, seam, or gap
      const pantKnee = makeMesh(new THREE.SphereGeometry(kneeRx - 0.0002, 22, 18), mats.bottomMain, `PantKnee_${s > 0 ? 'L' : 'R'}`);
      pantKnee.scale.set(1.0, 1.04, kneeRz / kneeRx);
      pantKnee.position.set(0, -uLegLen, 0.001);
      uSlot.add(pantKnee);

      const lPantRings = [
        { y: 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
        { y: 0.000, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
        { y: -lLegLen * 0.10, rx: kneeRx - 0.0004, rz: kneeRz - 0.0004, offsetZ: 0.000 },
        { y: -lLegLen * 0.28, rx: 0.041 + calfBoost + p, rz: 0.043 + calfBoost + p, offsetZ: -0.0045, backBulge: isMale ? 0.009 : 0.007 },
        { y: -lLegLen * 0.56, rx: 0.0375 + calfBoost * 0.85 + p, rz: 0.0395 + calfBoost * 0.85 + p, offsetZ: -0.009, backBulge: isMale ? 0.005 : 0.004 },
        { y: -lLegLen * 0.90, rx: 0.034 + calfBoost * 0.70 + p * (style === 'casual_pants' ? 0.72 : 1.0), rz: 0.036 + calfBoost * 0.70 + p * (style === 'casual_pants' ? 0.72 : 1.0), offsetZ: -0.0115 },
      ];
      const lPantGeom = buildWrinkledPantLoft(lPantRings, 'lower', lLegLen, s, pantAmp);
      const lPant = makeMesh(lPantGeom, mats.bottomMain, `PantLower_${s > 0 ? 'L' : 'R'}`);
      lSlot.add(lPant);

      // Rolled cuff on jeans / jogger cuff on casual pants
      const cuff = makeMesh(
        new THREE.TorusGeometry(0.035 + calfBoost * 0.70 + p * 0.75, 0.0075, 10, 24),
        mats.bottomAccent,
        'PantCuff',
      );
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.set(0, -lLegLen * 0.89, -0.0115);
      lSlot.add(cuff);
    });
  } else if (style === 'skirt') {
    addInnerSafetyShorts(mats.modestyShorts);
    // Wind-blown flowing A-line skirt with full hip clearance & seamless contoured waistband
    const wTopRx = (isMale ? 0.113 : 0.104) * sc;
    const wTopRz = (isMale ? 0.082 : 0.079) * sc;
    const wMidRx = (isMale ? 0.122 : 0.121) * sc;
    const wMidRz = (isMale ? 0.089 : 0.091) * sc;
    mats.bottomMain.side = THREE.DoubleSide;
    const skirt = makeMesh(
      createWindSkirtGeometry(
        [
          { y: -0.23, rx: 0.214 * sc, rz: 0.182 * sc, offsetZ: -0.003 },
          { y: -0.11, rx: 0.176 * sc, rz: 0.146 * sc, offsetZ: -0.003 },
          { y: 0.010, rx: (isMale ? 0.142 : 0.146) * sc, rz: (isMale ? 0.108 : 0.114) * sc, offsetZ: -0.002 },
          { y: 0.072, rx: wMidRx, rz: wMidRz, offsetZ: 0.000 },
          { y: 0.112, rx: wTopRx, rz: wTopRz, offsetZ: 0.002 },
        ],
        {
          radSegs: 88,
          windAmp: 0.022 * sc,
          windDriftX: 0.008 * sc,
          windDriftZ: -0.004 * sc,
          hemWaveY: 0.016 * sc,
          phase: 0.55,
          hipClearance: { isMale, minPad: 0.009 },
        },
      ),
      mats.bottomMain,
      'ALineSkirt',
    );
    skirt.userData.isWindSkirt = true;
    hSlot.add(skirt);

    const band = makeMesh(
      createSculptedLoft(
        [
          { y: 0.072, rx: wMidRx + 0.0012, rz: wMidRz + 0.0012, offsetZ: 0.000, backBulge: 0.004 },
          { y: 0.094, rx: THREE.MathUtils.lerp(wMidRx, wTopRx, 0.52) + 0.0012, rz: THREE.MathUtils.lerp(wMidRz, wTopRz, 0.52) + 0.0012, offsetZ: 0.001, backBulge: 0.002 },
          { y: 0.115, rx: wTopRx + 0.0010, rz: wTopRz + 0.0010, offsetZ: 0.002 },
        ],
        44,
        true,
        true,
      ),
      mats.bottomAccent,
      'SkirtBand',
    );
    hSlot.add(band);
  } else if (style === 'pleated_skirt') {
    addInnerSafetyShorts(mats.modestyShorts);
    // Wind-swept 3D accordion-pleated anime skirt with generous hip/waist fit & zero waist clipping
    const wTopRx = (isMale ? 0.113 : 0.104) * sc;
    const wTopRz = (isMale ? 0.082 : 0.079) * sc;
    const wMidRx = (isMale ? 0.122 : 0.121) * sc;
    const wMidRz = (isMale ? 0.089 : 0.091) * sc;
    mats.bottomMain.side = THREE.DoubleSide;
    const pleated = makeMesh(
      createWindSkirtGeometry(
        [
          { y: -0.235, rx: 0.218 * sc, rz: 0.184 * sc, offsetZ: -0.003 },
          { y: -0.11, rx: 0.178 * sc, rz: 0.148 * sc, offsetZ: -0.003 },
          { y: 0.010, rx: (isMale ? 0.144 : 0.148) * sc, rz: (isMale ? 0.110 : 0.116) * sc, offsetZ: -0.002 },
          { y: 0.072, rx: wMidRx, rz: wMidRz, offsetZ: 0.000 },
          { y: 0.112, rx: wTopRx, rz: wTopRz, offsetZ: 0.002 },
        ],
        {
          radSegs: 96,
          pleats: 18,
          pleatAmp: 0.015 * sc,
          windAmp: 0.021 * sc,
          windDriftX: 0.009 * sc,
          windDriftZ: -0.0045 * sc,
          hemWaveY: 0.017 * sc,
          phase: 0.85,
          hipClearance: { isMale, minPad: 0.009 },
        },
      ),
      mats.bottomMain,
      'PleatedSkirtMesh',
    );
    pleated.userData.isWindSkirt = true;
    hSlot.add(pleated);

    const band = makeMesh(
      createSculptedLoft(
        [
          { y: 0.072, rx: wMidRx + 0.0014, rz: wMidRz + 0.0014, offsetZ: 0.000, backBulge: 0.004 },
          { y: 0.094, rx: THREE.MathUtils.lerp(wMidRx, wTopRx, 0.52) + 0.0014, rz: THREE.MathUtils.lerp(wMidRz, wTopRz, 0.52) + 0.0014, offsetZ: 0.001, backBulge: 0.002 },
          { y: 0.115, rx: wTopRx + 0.0010, rz: wTopRz + 0.0010, offsetZ: 0.002 },
        ],
        44,
        true,
        true,
      ),
      mats.bottomAccent,
      'PleatedBand',
    );
    hSlot.add(band);
  } else if (style === 'bermuda_shorts') {
    // Celana Pendek Tanggung Santai (Relaxed 3/4 knee-length casual shorts with drawstring & pocket trim)
    const ease = 0.011 * sc;
    addPelvisWrap(ease);

    const band = makeMesh(
      createSculptedLoft(
        [
          { y: 0.086, rx: (isMale ? 0.113 : 0.103) + ease * 0.55, rz: (isMale ? 0.080 : 0.076) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.106, rx: (isMale ? 0.111 : 0.100) + ease * 0.45, rz: (isMale ? 0.078 : 0.074) + ease * 0.45, offsetZ: 0.002 },
        ],
        40,
        true,
        true,
      ),
      mats.bottomAccent,
      'BermudaWaistband',
    );
    hSlot.add(band);

    // Casual waist drawstring ties
    ([-1, 1] as const).forEach((s) => {
      const tie = makeMesh(new THREE.CapsuleGeometry(0.0028, 0.044, 6, 8), mats.bottomAccent, `BermudaTie_${s > 0 ? 'L' : 'R'}`);
      tie.position.set(s * 0.013, 0.072, (isMale ? 0.085 : 0.080) + ease * 0.5);
      tie.rotation.z = s * 0.16;
      hSlot.add(tie);
    });

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;

    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeRx = 0.050 + calfBoost + p;
      const kneeRz = 0.051 + calfBoost + p;

      const uShort = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.048 + legBoost * 0.65 + p * 0.58, rz: 0.052 + legBoost * 0.45 + p * 0.58, offsetX: -s * (isMale ? 0.015 : 0.016), offsetZ: -0.005 },
            { y: 0.022, rx: 0.058 + legBoost * 0.78 + p * 0.80, rz: 0.061 + legBoost * 0.65 + p * 0.80, offsetX: -s * (isMale ? 0.008 : 0.009), offsetZ: -0.005, backBulge: 0.005 },
            { y: -0.020, rx: 0.063 + legBoost * 0.90 + p * 0.95, rz: 0.065 + legBoost * 0.82 + p * 0.92, offsetX: -s * 0.002, offsetZ: -0.002, backBulge: 0.004 },
            { y: -uLegLen * 0.48, rx: 0.060 + legBoost + p * 1.10, rz: 0.062 + legBoost + p * 1.08, offsetX: 0, offsetZ: 0.003 },
            { y: -uLegLen * 0.92, rx: kneeRx, rz: kneeRz, offsetX: 0, offsetZ: 0.0015 },
            { y: -uLegLen - 0.008, rx: kneeRx * 0.98, rz: kneeRz * 0.98, offsetX: 0, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          0.90,
        ),
        mats.bottomMain,
        `BermudaUpper_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uShort);

      // Seamless knee drape + relaxed 3/4 cuff just below the knee
      const kneeCap = makeMesh(new THREE.SphereGeometry(kneeRx * 0.97, 20, 16), mats.bottomMain, `BermudaKnee_${s > 0 ? 'L' : 'R'}`);
      kneeCap.position.set(0, -uLegLen, 0.001);
      uSlot.add(kneeCap);

      const lowerDrape = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.008, rx: kneeRx * 0.98, rz: kneeRz * 0.98, offsetZ: 0.001 },
            { y: -lLegLen * 0.16, rx: kneeRx * 1.01, rz: kneeRz * 1.01, offsetZ: -0.001 },
            { y: -lLegLen * 0.28, rx: kneeRx * 1.02, rz: kneeRz * 1.02, offsetZ: -0.002 },
          ],
          'lower',
          lLegLen,
          s,
          0.70,
        ),
        mats.bottomMain,
        `BermudaLower_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lowerDrape);

      const hem = makeMesh(new THREE.TorusGeometry(kneeRx * 1.02, 0.0036, 8, 30), mats.bottomAccent, `BermudaHem_${s > 0 ? 'L' : 'R'}`);
      hem.rotation.x = Math.PI * 0.5;
      hem.position.set(0, -lLegLen * 0.28, -0.002);
      lSlot.add(hem);
    });
  } else if (style === 'cargo_pants' || style === 'track_pants' || style === 'wide_trousers') {
    // Tactical Cargo Pants (banyak saku), Athletic Track Pants (stripes), & Loose Wide-Leg Trousers
    const loose = style === 'wide_trousers' ? 0.017 : style === 'cargo_pants' ? 0.013 : 0.010;
    addPelvisWrap(loose);

    const waistRx = (isMale ? 0.109 : 0.100) + loose * 0.45;
    const waistband = makeMesh(
      new THREE.TorusGeometry(waistRx, style === 'cargo_pants' ? 0.0052 : 0.0042, 10, 34),
      mats.bottomAccent,
      'SpecialtyWaistband',
    );
    waistband.rotation.x = Math.PI * 0.5;
    waistband.scale.set(1.0, isMale ? 0.72 : 0.75, 1.0);
    waistband.position.set(0, isMale ? 0.100 : 0.098, 0.002);
    hSlot.add(waistband);

    if (style === 'cargo_pants') {
      // Tactical belt loops around waistband + hip utility D-ring
      for (const ang of [-2.4, -1.1, 0, 1.1, 2.4]) {
        const loop = makeMesh(new THREE.BoxGeometry(0.007, 0.022, 0.007), mats.bottomAccent, 'CargoBeltLoop');
        loop.position.set(Math.sin(ang) * waistRx, 0.098, Math.cos(ang) * waistRx * (isMale ? 0.72 : 0.75) + 0.002);
        loop.rotation.y = ang;
        hSlot.add(loop);
      }
    } else if (style === 'track_pants') {
      // Athletic drawstring cords at front waist
      ([-1, 1] as const).forEach((s) => {
        const cord = makeMesh(new THREE.CapsuleGeometry(0.0026, 0.048, 6, 8), mats.bottomAccent, `TrackCord_${s > 0 ? 'L' : 'R'}`);
        cord.position.set(s * 0.012, 0.072, (isMale ? 0.084 : 0.080) + loose * 0.45);
        cord.rotation.z = s * 0.14;
        hSlot.add(cord);
      });
    }

    const legBoost = isMale ? 0.0062 : 0;
    const calfBoost = isMale ? 0.0050 : 0;
    const p = pad + loose;

    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeExtra = style === 'wide_trousers' ? 0.014 : style === 'cargo_pants' ? 0.006 : 0.002;
      const kneeRx = 0.042 + calfBoost + p + kneeExtra;
      const kneeRz = 0.043 + calfBoost + p + kneeExtra;

      const uPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.047 + legBoost * 0.65 + p * 0.56, rz: 0.051 + legBoost * 0.45 + p * 0.56, offsetX: -s * (isMale ? 0.015 : 0.016), offsetZ: -0.005 },
            { y: 0.024, rx: 0.057 + legBoost * 0.75 + p * 0.80, rz: 0.060 + legBoost * 0.60 + p * 0.80, offsetX: -s * (isMale ? 0.008 : 0.009), offsetZ: -0.005, backBulge: 0.005 },
            { y: -0.014, rx: 0.061 + legBoost * 0.90 + p * 0.90, rz: 0.063 + legBoost * 0.80 + p * 0.86, offsetX: -s * 0.003, offsetZ: -0.004, backBulge: 0.005 },
            { y: -0.062, rx: 0.061 + legBoost + p * 1.00, rz: 0.063 + legBoost + p * 0.96, offsetX: 0, offsetZ: 0.000, frontBulge: isMale ? 0.005 : 0.003 },
            { y: -uLegLen * 0.48, rx: 0.057 + legBoost + p + kneeExtra * 0.6, rz: 0.059 + legBoost + p + kneeExtra * 0.6, offsetX: 0, offsetZ: 0.003 },
            { y: -uLegLen * 0.82, rx: kneeRx + 0.002, rz: kneeRz + 0.002, offsetX: 0, offsetZ: 0.002 },
            { y: -uLegLen, rx: kneeRx, rz: kneeRz, offsetX: 0, offsetZ: 0.001 },
            { y: -uLegLen - 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetX: 0, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          style === 'wide_trousers' ? 1.05 : 1.0,
        ),
        mats.bottomMain,
        `SpecPantUpper_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uPant);

      const pantKnee = makeMesh(new THREE.SphereGeometry(kneeRx - 0.0002, 22, 18), mats.bottomMain, `SpecPantKnee_${s > 0 ? 'L' : 'R'}`);
      pantKnee.scale.set(1.0, 1.04, kneeRz / kneeRx);
      pantKnee.position.set(0, -uLegLen, 0.001);
      uSlot.add(pantKnee);

      const ankleScale = style === 'wide_trousers' ? 1.52 : style === 'track_pants' ? 0.66 : 0.86;
      const ankleRx = (0.034 + calfBoost * 0.70 + p * ankleScale) + (style === 'wide_trousers' ? 0.015 : 0);
      const ankleRz = (0.036 + calfBoost * 0.70 + p * ankleScale) + (style === 'wide_trousers' ? 0.015 : 0);

      const lPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
            { y: 0.000, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -lLegLen * 0.12, rx: kneeRx - 0.0005, rz: kneeRz - 0.0005, offsetZ: 0.000 },
            { y: -lLegLen * 0.34, rx: style === 'wide_trousers' ? kneeRx * 1.04 : 0.043 + calfBoost + p, rz: style === 'wide_trousers' ? kneeRz * 1.04 : 0.045 + calfBoost + p, offsetZ: -0.004, backBulge: style === 'wide_trousers' ? 0.003 : 0.007 },
            { y: -lLegLen * 0.64, rx: style === 'wide_trousers' ? kneeRx * 1.06 : 0.038 + calfBoost * 0.85 + p * 0.92, rz: style === 'wide_trousers' ? kneeRz * 1.06 : 0.040 + calfBoost * 0.85 + p * 0.92, offsetZ: -0.008 },
            { y: -lLegLen * 0.91, rx: ankleRx, rz: ankleRz, offsetZ: -0.011 },
          ],
          'lower',
          lLegLen,
          s,
          style === 'wide_trousers' ? 1.05 : 1.0,
        ),
        mats.bottomMain,
        `SpecPantLower_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lPant);

      if (style === 'cargo_pants') {
        // Multi-pocket 3D Cargo Details:
        // 1. Upper hip slash pocket trim
        const hipPocket = makeMesh(new THREE.BoxGeometry(0.012, 0.064, 0.042), mats.bottomAccent, `CargoHipPocket_${s > 0 ? 'L' : 'R'}`);
        hipPocket.position.set(s * (0.068 + legBoost + p * 0.72), -0.040, 0.018);
        hipPocket.rotation.y = s * 0.35;
        uSlot.add(hipPocket);

        // 2. Large 3D Bellowed Mid-Thigh Cargo Pocket + Overhang Flap + Twin Snap Buttons
        const thighPocketX = s * (0.064 + legBoost + p + 0.008);
        const thighPocket = makeMesh(new THREE.BoxGeometry(0.022, 0.096, 0.078), mats.bottomMain, `CargoThighPocket_${s > 0 ? 'L' : 'R'}`);
        thighPocket.position.set(thighPocketX, -uLegLen * 0.44, 0.002);
        uSlot.add(thighPocket);

        const pocketFlap = makeMesh(new THREE.BoxGeometry(0.026, 0.026, 0.082), mats.bottomAccent, `CargoThighFlap_${s > 0 ? 'L' : 'R'}`);
        pocketFlap.position.set(thighPocketX + s * 0.002, -uLegLen * 0.44 + 0.040, 0.002);
        uSlot.add(pocketFlap);

        ([-0.022, 0.022] as const).forEach((bz, bi) => {
          const snap = makeMesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.005, 10), mats.bottomMain, `CargoSnap_${bi}`);
          snap.rotation.z = Math.PI * 0.5;
          snap.position.set(thighPocketX + s * 0.015, -uLegLen * 0.44 + 0.036, 0.002 + bz);
          uSlot.add(snap);
        });

        // 3. Front-thigh secondary zip utility pocket
        const frontMiniPocket = makeMesh(new THREE.BoxGeometry(0.046, 0.056, 0.014), mats.bottomAccent, `CargoFrontPocket_${s > 0 ? 'L' : 'R'}`);
        frontMiniPocket.position.set(s * 0.012, -uLegLen * 0.25, 0.064 + legBoost + p * 0.85);
        uSlot.add(frontMiniPocket);

        // 4. Lower-shin tactical calf utility pocket + flap
        const calfPocketX = s * (0.045 + calfBoost + p + 0.006);
        const calfPocket = makeMesh(new THREE.BoxGeometry(0.018, 0.072, 0.058), mats.bottomMain, `CargoCalfPocket_${s > 0 ? 'L' : 'R'}`);
        calfPocket.position.set(calfPocketX, -lLegLen * 0.42, -0.005);
        lSlot.add(calfPocket);

        const calfFlap = makeMesh(new THREE.BoxGeometry(0.022, 0.018, 0.060), mats.bottomAccent, `CargoCalfFlap_${s > 0 ? 'L' : 'R'}`);
        calfFlap.position.set(calfPocketX + s * 0.002, -lLegLen * 0.42 + 0.030, -0.005);
        lSlot.add(calfFlap);

        // 5. Articulated knee pleat panel
        const kneePleat = makeMesh(new THREE.TorusGeometry(kneeRx + 0.002, 0.0036, 8, 22, Math.PI * 0.72), mats.bottomAccent, `CargoKneePleat_${s > 0 ? 'L' : 'R'}`);
        kneePleat.rotation.x = Math.PI * 0.5;
        kneePleat.rotation.z = Math.PI * 0.14;
        kneePleat.position.set(0, -uLegLen + 0.012, 0.005);
        uSlot.add(kneePleat);

        // Drawstring cargo ankle cuff
        const cCuff = makeMesh(new THREE.TorusGeometry(ankleRx, 0.006, 10, 26), mats.bottomAccent, 'CargoAnkleCuff');
        cCuff.rotation.x = Math.PI * 0.5;
        cCuff.position.set(0, -lLegLen * 0.90, -0.011);
        lSlot.add(cCuff);
      } else if (style === 'track_pants') {
        // Dual vertical athletic contrast side stripes running seamlessly down thigh + calf
        ([-0.011, 0.011] as const).forEach((zOff, idx) => {
          const uStripeCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * (0.062 + legBoost + p * 0.92), -0.012, -0.002 + zOff),
            new THREE.Vector3(s * (0.059 + legBoost + p), -uLegLen * 0.48, 0.002 + zOff),
            new THREE.Vector3(s * (kneeRx + 0.001), -uLegLen, 0.001 + zOff),
          ]);
          uSlot.add(makeMesh(new THREE.TubeGeometry(uStripeCurve, 16, 0.0044, 6, false), mats.bottomAccent, `TrackStripeU_${idx}`));

          const lStripeCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * (kneeRx + 0.001), 0, 0.001 + zOff),
            new THREE.Vector3(s * (0.044 + calfBoost + p), -lLegLen * 0.34, -0.004 + zOff),
            new THREE.Vector3(s * (ankleRx + 0.001), -lLegLen * 0.89, -0.011 + zOff),
          ]);
          lSlot.add(makeMesh(new THREE.TubeGeometry(lStripeCurve, 16, 0.0042, 6, false), mats.bottomAccent, `TrackStripeL_${idx}`));
        });

        // Snug ribbed elastic jogger ankle cuff
        const jogCuff = makeMesh(new THREE.CylinderGeometry(ankleRx * 1.02, ankleRx * 0.95, 0.036, 26), mats.bottomAccent, 'TrackAnkleCuff');
        jogCuff.position.set(0, -lLegLen * 0.89, -0.011);
        lSlot.add(jogCuff);
      } else {
        // Wide trousers crisp wide hem rim
        const wideHem = makeMesh(new THREE.TorusGeometry(ankleRx, 0.0042, 8, 30), mats.bottomAccent, 'WidePantHem');
        wideHem.rotation.x = Math.PI * 0.5;
        wideHem.scale.set(1, ankleRz / ankleRx, 1);
        wideHem.position.set(0, -lLegLen * 0.91, -0.011);
        lSlot.add(wideHem);
      }
    });
  } else if (style === 'hakama') {
    // Traditional Wide Pleated Japanese Hakama (Samurai / Shrine / Kimono wide split trousers)
    const ease = 0.0145 * sc;
    addPelvisWrap(ease);

    // High traditional Hakama obi waistband + front tie cords (himo)
    const obiBand = makeMesh(
      createSculptedLoft(
        [
          { y: 0.064, rx: (isMale ? 0.118 : 0.109) + ease * 0.65, rz: (isMale ? 0.086 : 0.082) + ease * 0.65, offsetZ: 0.002 },
          { y: 0.118, rx: (isMale ? 0.114 : 0.105) + ease * 0.55, rz: (isMale ? 0.082 : 0.078) + ease * 0.55, offsetZ: 0.002 },
        ],
        40,
        true,
        true,
      ),
      mats.bottomAccent,
      'HakamaObiBand',
    );
    hSlot.add(obiBand);

    const tieKnot = makeMesh(new THREE.BoxGeometry(0.036, 0.024, 0.014), mats.bottomAccent, 'HakamaTieKnot');
    tieKnot.position.set(0, 0.084, (isMale ? 0.089 : 0.084) + ease * 0.65);
    hSlot.add(tieKnot);

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeRx = 0.072 + calfBoost + p;
      const kneeRz = 0.084 + calfBoost + p;

      const uHak = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.054 + legBoost + p * 0.8, rz: 0.062 + legBoost + p * 0.8, offsetX: -s * 0.012, offsetZ: -0.004 },
            { y: -0.02, rx: 0.072 + legBoost + p, rz: 0.080 + legBoost + p, offsetX: -s * 0.004, offsetZ: -0.002 },
            { y: -uLegLen * 0.55, rx: 0.074 + legBoost + p, rz: 0.086 + legBoost + p, offsetZ: 0.001 },
            { y: -uLegLen - 0.008, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          0.78,
        ),
        mats.bottomMain,
        `HakamaUpper_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uHak);

      const hKnee = makeMesh(new THREE.SphereGeometry(kneeRx * 0.98, 20, 16), mats.bottomMain, `HakamaKnee_${s > 0 ? 'L' : 'R'}`);
      hKnee.scale.set(1.0, 1.0, kneeRz / kneeRx);
      hKnee.position.set(0, -uLegLen, 0.001);
      uSlot.add(hKnee);

      const lHak = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.010, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -lLegLen * 0.35, rx: kneeRx * 1.08, rz: kneeRz * 1.12, offsetZ: -0.004 },
            { y: -lLegLen * 0.88, rx: kneeRx * 1.16, rz: kneeRz * 1.22, offsetZ: -0.008 },
          ],
          'lower',
          lLegLen,
          s,
          0.78,
        ),
        mats.bottomMain,
        `HakamaLower_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lHak);

      // Vertical hakama front pleat crease ridges
      ([-0.022, 0.022] as const).forEach((px, pi) => {
        const pleat = makeMesh(new THREE.BoxGeometry(0.007, uLegLen * 0.92, 0.010), mats.bottomAccent, `HakamaPleatU_${pi}`);
        pleat.position.set(px, -uLegLen * 0.48, kneeRz + 0.002);
        uSlot.add(pleat);
        const pleatL = makeMesh(new THREE.BoxGeometry(0.007, lLegLen * 0.84, 0.010), mats.bottomAccent, `HakamaPleatL_${pi}`);
        pleatL.position.set(px, -lLegLen * 0.44, kneeRz * 1.10);
        lSlot.add(pleatL);
      });
    });
  } else if (style === 'martial_gi_pants' || style === 'shinobi_pants' || style === 'suit_trousers' || style === 'hero_tights' || style === 'armor_greaves_pants') {
    const isTights = style === 'hero_tights';
    const isSuit = style === 'suit_trousers';
    const isGi = style === 'martial_gi_pants';
    const isShinobi = style === 'shinobi_pants';
    const isArmor = style === 'armor_greaves_pants';

    const ease = isTights ? 0.0018 * sc : isSuit ? 0.0052 * sc : isShinobi ? 0.0075 * sc : isGi ? 0.011 * sc : 0.0085 * sc;
    addPelvisWrap(ease);

    // Waistband / Belt
    const wb = makeMesh(
      createSculptedLoft(
        [
          { y: 0.084, rx: (isMale ? 0.112 : 0.102) + ease * 0.55, rz: (isMale ? 0.079 : 0.075) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.106, rx: (isMale ? 0.110 : 0.099) + ease * 0.45, rz: (isMale ? 0.077 : 0.073) + ease * 0.45, offsetZ: 0.002 },
        ],
        38,
        true,
        true,
      ),
      mats.bottomAccent,
      'CustomPantWaistband',
    );
    hSlot.add(wb);

    if (isSuit || isTights || isArmor) {
      const buckle = makeMesh(new THREE.BoxGeometry(0.032, 0.022, 0.011), mats.bottomAccent, 'PantBeltBuckle');
      buckle.position.set(0, 0.094, (isMale ? 0.084 : 0.079) + ease * 0.55);
      hSlot.add(buckle);
    }

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;

    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeExtra = isGi ? 0.012 : isTights ? -0.002 : 0.004;
      const kneeRx = 0.041 + calfBoost + p + kneeExtra;
      const kneeRz = 0.042 + calfBoost + p + kneeExtra;
      const ankleRx = 0.033 + calfBoost * 0.7 + p * (isGi ? 0.65 : isTights ? 0.55 : 0.85);
      const ankleRz = 0.035 + calfBoost * 0.7 + p * (isGi ? 0.65 : isTights ? 0.55 : 0.85);

      const extAmp = isTights ? 0.55 : isGi ? 1.05 : 0.95;
      const uPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.047 + legBoost * 0.7 + p * 0.6, rz: 0.052 + legBoost * 0.5 + p * 0.6, offsetX: -s * 0.014, offsetZ: -0.005 },
            { y: 0.012, rx: 0.059 + legBoost * 0.85 + p * 0.9, rz: 0.061 + legBoost * 0.75 + p * 0.85, offsetX: -s * 0.005, offsetZ: -0.004 },
            { y: -uLegLen * 0.48, rx: 0.055 + legBoost + p + kneeExtra * 0.5, rz: 0.057 + legBoost + p + kneeExtra * 0.5, offsetZ: 0.003 },
            { y: -uLegLen, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -uLegLen - 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          extAmp,
        ),
        mats.bottomMain,
        `ExtPantUpper_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uPant);

      const kCap = makeMesh(new THREE.SphereGeometry(kneeRx - 0.0002, 20, 16), mats.bottomMain, `ExtPantKnee_${s > 0 ? 'L' : 'R'}`);
      kCap.scale.set(1.0, 1.04, kneeRz / kneeRx);
      kCap.position.set(0, -uLegLen, 0.001);
      uSlot.add(kCap);

      const lPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
            { y: 0.000, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -lLegLen * 0.34, rx: 0.041 + calfBoost + p + (isGi ? 0.009 : 0), rz: 0.043 + calfBoost + p + (isGi ? 0.009 : 0), offsetZ: -0.004, backBulge: 0.006 },
            { y: -lLegLen * 0.90, rx: ankleRx, rz: ankleRz, offsetZ: -0.011 },
          ],
          'lower',
          lLegLen,
          s,
          extAmp,
        ),
        mats.bottomMain,
        `ExtPantLower_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lPant);

      if (isGi) {
        // Snug wrapped dojo ankle cuffs
        const giCuff = makeMesh(new THREE.CylinderGeometry(ankleRx * 1.06, ankleRx * 0.96, 0.048, 24), mats.bottomAccent, 'GiAnkleWrap');
        giCuff.position.set(0, -lLegLen * 0.87, -0.011);
        lSlot.add(giCuff);
      } else if (isShinobi) {
        // Shinobi crisscrossed lower-leg bandage wraps (kyahan)
        for (let w = 0; w < 4; w++) {
          const wy = -lLegLen * (0.44 + w * 0.13);
          const wr = THREE.MathUtils.lerp(0.044 + calfBoost + p, ankleRx, w / 3) + 0.003;
          const wrap = makeMesh(new THREE.TorusGeometry(wr, 0.0065, 8, 24), mats.bottomAccent, `ShinobiWrap_${w}`);
          wrap.rotation.x = Math.PI * 0.5 + (w % 2 === 0 ? 0.12 : -0.12);
          wrap.position.set(0, wy, -0.008);
          lSlot.add(wrap);
        }
        // Right-thigh kunai holster strap & pouch
        if (s < 0) {
          const strap = makeMesh(new THREE.TorusGeometry(0.060 + legBoost + p, 0.006, 8, 24), mats.bottomAccent, 'KunaiThighStrap');
          strap.rotation.x = Math.PI * 0.5;
          strap.position.set(0, -uLegLen * 0.34, 0.002);
          uSlot.add(strap);

          const holster = makeMesh(new THREE.BoxGeometry(0.022, 0.072, 0.046), mats.bottomAccent, 'KunaiHolster');
          holster.position.set(s * (0.066 + legBoost + p), -uLegLen * 0.34, 0.002);
          uSlot.add(holster);
        }
      } else if (isTights) {
        // Sleek superhero/tech thigh accent band
        const band = makeMesh(new THREE.TorusGeometry(0.058 + legBoost + p, 0.0045, 8, 26), mats.bottomAccent, `HeroThighBand_${s > 0 ? 'L' : 'R'}`);
        band.rotation.x = Math.PI * 0.5;
        band.position.set(0, -uLegLen * 0.36, 0.002);
        uSlot.add(band);
      } else if (isArmor) {
        // Layered thigh armor cuisses plate + sculpted steel knee cop
        const cuisse = makeMesh(new THREE.BoxGeometry(0.022, 0.145, 0.088), mats.bottomAccent, `ArmorCuisse_${s > 0 ? 'L' : 'R'}`);
        cuisse.position.set(s * (0.060 + legBoost + p), -uLegLen * 0.42, 0.008);
        uSlot.add(cuisse);

        const kneeCop = makeMesh(new THREE.SphereGeometry(0.040 + calfBoost, 16, 12, 0, Math.PI, 0, Math.PI), mats.bottomAccent, `ArmorKneeCop_${s > 0 ? 'L' : 'R'}`);
        kneeCop.scale.set(1.05, 1.15, 0.72);
        kneeCop.position.set(0, -uLegLen + 0.006, kneeRz - 0.006);
        uSlot.add(kneeCop);
      }
    });
  } else if (style === 'basketball_shorts') {
    // Loose Knee-Length Athletic Basketball Mesh Shorts with contrast side racing stripes & hem trim
    const ease = 0.013 * sc;
    addPelvisWrap(ease);

    const band = makeMesh(
      createSculptedLoft(
        [
          { y: 0.086, rx: (isMale ? 0.114 : 0.104) + ease * 0.55, rz: (isMale ? 0.081 : 0.077) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.108, rx: (isMale ? 0.112 : 0.101) + ease * 0.45, rz: (isMale ? 0.079 : 0.075) + ease * 0.45, offsetZ: 0.002 },
        ],
        40,
        true,
        true,
      ),
      mats.bottomAccent,
      'BasketWaistband',
    );
    hSlot.add(band);

    const legBoost = isMale ? 0.006 : 0;
    const p = pad + ease;
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const endRx = 0.064 + legBoost + p;
      const endRz = 0.066 + legBoost + p;

      const uShort = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.050 + legBoost + p * 0.75, rz: 0.054 + legBoost + p * 0.75, offsetX: -s * 0.014, offsetZ: -0.004 },
            { y: -0.02, rx: 0.064 + legBoost + p, rz: 0.066 + legBoost + p, offsetX: -s * 0.004, offsetZ: -0.002 },
            { y: -uLegLen * 0.50, rx: 0.066 + legBoost + p, rz: 0.068 + legBoost + p, offsetZ: 0.002 },
            { y: -uLegLen * 0.94, rx: endRx, rz: endRz, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          0.95,
        ),
        mats.bottomMain,
        `BasketShort_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uShort);

      // Contrast athletic hem ring + side racing stripe
      const hem = makeMesh(new THREE.TorusGeometry(endRx, 0.0055, 8, 28), mats.bottomAccent, `BasketShortHem_${s > 0 ? 'L' : 'R'}`);
      hem.rotation.x = Math.PI * 0.5;
      hem.scale.set(1, endRz / endRx, 1);
      hem.position.set(0, -uLegLen * 0.93, 0.001);
      uSlot.add(hem);

      const stripe = makeMesh(new THREE.BoxGeometry(0.009, uLegLen * 0.88, 0.022), mats.bottomAccent, `BasketSideStripe_${s > 0 ? 'L' : 'R'}`);
      stripe.position.set(s * (endRx + 0.001), -uLegLen * 0.46, 0.001);
      uSlot.add(stripe);
    });
  } else if (style === 'long_skirt') {
    addInnerSafetyShorts(mats.modestyShorts);
    // Graceful Wind-Blown Long Flowing Skirt with full hip/waist clearance & contoured waistband
    const wTopRx = (isMale ? 0.113 : 0.104) * sc;
    const wTopRz = (isMale ? 0.082 : 0.079) * sc;
    const wMidRx = (isMale ? 0.122 : 0.121) * sc;
    const wMidRz = (isMale ? 0.089 : 0.091) * sc;
    mats.bottomMain.side = THREE.DoubleSide;
    const skirt = makeMesh(
      createWindSkirtGeometry(
        [
          { y: -0.66, rx: 0.278 * sc, rz: 0.244 * sc, offsetZ: -0.006 },
          { y: -0.42, rx: 0.226 * sc, rz: 0.198 * sc, offsetZ: -0.004 },
          { y: -0.18, rx: 0.182 * sc, rz: 0.154 * sc, offsetZ: -0.003 },
          { y: 0.010, rx: (isMale ? 0.144 : 0.148) * sc, rz: (isMale ? 0.110 : 0.116) * sc, offsetZ: -0.002 },
          { y: 0.072, rx: wMidRx, rz: wMidRz, offsetZ: 0.000 },
          { y: 0.112, rx: wTopRx, rz: wTopRz, offsetZ: 0.002 },
        ],
        {
          radSegs: 92,
          windAmp: 0.032 * sc,
          windDriftX: 0.014 * sc,
          windDriftZ: -0.007 * sc,
          hemWaveY: 0.022 * sc,
          phase: 0.40,
          hipClearance: { isMale, minPad: 0.009 },
        },
      ),
      mats.bottomMain,
      'LongSkirtMesh',
    );
    skirt.userData.isWindSkirt = true;
    hSlot.add(skirt);

    const band = makeMesh(
      createSculptedLoft(
        [
          { y: 0.072, rx: wMidRx + 0.0014, rz: wMidRz + 0.0014, offsetZ: 0.000, backBulge: 0.004 },
          { y: 0.094, rx: THREE.MathUtils.lerp(wMidRx, wTopRx, 0.52) + 0.0014, rz: THREE.MathUtils.lerp(wMidRz, wTopRz, 0.52) + 0.0014, offsetZ: 0.001, backBulge: 0.002 },
          { y: 0.115, rx: wTopRx + 0.0010, rz: wTopRz + 0.0010, offsetZ: 0.002 },
        ],
        44,
        true,
        true,
      ),
      mats.bottomAccent,
      'LongSkirtBand',
    );
    hSlot.add(band);
  } else if (style === 'frilly_skirt') {
    addInnerSafetyShorts(mats.modestyShorts);
    // Layered Two-Tier Wind-Swept Ruffled Anime Idol / Maid Mini Skirt
    const wTopRx = (isMale ? 0.113 : 0.104) * sc;
    const wTopRz = (isMale ? 0.082 : 0.079) * sc;
    const wMidRx = (isMale ? 0.122 : 0.121) * sc;
    const wMidRz = (isMale ? 0.089 : 0.091) * sc;
    mats.bottomMain.side = THREE.DoubleSide;
    mats.bottomAccent.side = THREE.DoubleSide;

    const underTier = makeMesh(
      createWindSkirtGeometry(
        [
          { y: -0.25, rx: 0.244 * sc, rz: 0.210 * sc, offsetZ: -0.003 },
          { y: -0.15, rx: 0.198 * sc, rz: 0.168 * sc, offsetZ: -0.003 },
          { y: -0.05, rx: 0.160 * sc, rz: 0.132 * sc, offsetZ: -0.002 },
        ],
        {
          radSegs: 96,
          pleats: 22,
          pleatAmp: 0.014 * sc,
          windAmp: 0.022 * sc,
          windDriftX: 0.010 * sc,
          windDriftZ: -0.005 * sc,
          hemWaveY: 0.017 * sc,
          phase: 0.65,
          hipClearance: { isMale, minPad: 0.009 },
        },
      ),
      mats.bottomAccent,
      'FrillyUnderTier',
    );
    underTier.userData.isWindSkirt = true;
    hSlot.add(underTier);

    const topTier = makeMesh(
      createWindSkirtGeometry(
        [
          { y: -0.198, rx: 0.234 * sc, rz: 0.200 * sc, offsetZ: -0.003 },
          { y: -0.06, rx: 0.180 * sc, rz: 0.150 * sc, offsetZ: -0.003 },
          { y: 0.015, rx: (isMale ? 0.144 : 0.148) * sc, rz: (isMale ? 0.110 : 0.116) * sc, offsetZ: -0.002 },
          { y: 0.072, rx: wMidRx, rz: wMidRz, offsetZ: 0.000 },
          { y: 0.112, rx: wTopRx, rz: wTopRz, offsetZ: 0.002 },
        ],
        {
          radSegs: 96,
          pleats: 18,
          pleatAmp: 0.016 * sc,
          windAmp: 0.020 * sc,
          windDriftX: 0.009 * sc,
          windDriftZ: -0.0045 * sc,
          hemWaveY: 0.016 * sc,
          phase: 0.95,
          hipClearance: { isMale, minPad: 0.009 },
        },
      ),
      mats.bottomMain,
      'FrillyTopTier',
    );
    topTier.userData.isWindSkirt = true;
    hSlot.add(topTier);

    const band = makeMesh(
      createSculptedLoft(
        [
          { y: 0.072, rx: wMidRx + 0.0014, rz: wMidRz + 0.0014, offsetZ: 0.000, backBulge: 0.004 },
          { y: 0.094, rx: THREE.MathUtils.lerp(wMidRx, wTopRx, 0.52) + 0.0014, rz: THREE.MathUtils.lerp(wMidRz, wTopRz, 0.52) + 0.0014, offsetZ: 0.001, backBulge: 0.002 },
          { y: 0.115, rx: wTopRx + 0.0010, rz: wTopRz + 0.0010, offsetZ: 0.002 },
        ],
        44,
        true,
        true,
      ),
      mats.bottomAccent,
      'FrillyWaistBand',
    );
    hSlot.add(band);
  } else if (style === 'kimono_skirt') {
    addInnerSafetyShorts(mats.modestyShorts);
    // Graceful Gently Wind-Stirred Wrap-Front Traditional Lower Kimono Robe
    const wTopRx = (isMale ? 0.115 : 0.106) * sc;
    const wTopRz = (isMale ? 0.084 : 0.081) * sc;
    const wMidRx = (isMale ? 0.125 : 0.124) * sc;
    const wMidRz = (isMale ? 0.092 : 0.094) * sc;
    mats.bottomMain.side = THREE.DoubleSide;
    const kSkirt = makeMesh(
      createWindSkirtGeometry(
        [
          { y: -0.68, rx: 0.180 * sc, rz: 0.156 * sc, offsetZ: -0.004 },
          { y: -0.36, rx: 0.164 * sc, rz: 0.140 * sc, offsetZ: -0.003 },
          { y: -0.06, rx: 0.148 * sc, rz: 0.120 * sc, offsetZ: -0.002 },
          { y: 0.015, rx: (isMale ? 0.140 : 0.144) * sc, rz: (isMale ? 0.108 : 0.114) * sc, offsetZ: -0.002 },
          { y: 0.072, rx: wMidRx, rz: wMidRz, offsetZ: 0.000 },
          { y: 0.112, rx: wTopRx, rz: wTopRz, offsetZ: 0.002 },
        ],
        {
          radSegs: 80,
          windAmp: 0.015 * sc,
          windDriftX: 0.007 * sc,
          windDriftZ: -0.0035 * sc,
          hemWaveY: 0.011 * sc,
          phase: 0.25,
          hipClearance: { isMale, minPad: 0.009 },
        },
      ),
      mats.bottomMain,
      'KimonoWrapSkirt',
    );
    kSkirt.userData.isWindSkirt = true;
    hSlot.add(kSkirt);

    // Front vertical kimono wrap fold accent & wide contoured obi band
    const wrapFold = makeMesh(new THREE.BoxGeometry(0.012, 0.72, 0.010), mats.bottomAccent, 'KimonoWrapSeam');
    wrapFold.position.set(0.036, -0.28, 0.138 * sc);
    wrapFold.rotation.z = -0.04;
    hSlot.add(wrapFold);

    const kObi = makeMesh(
      createSculptedLoft(
        [
          { y: 0.056, rx: wMidRx + 0.0055, rz: wMidRz + 0.0055, offsetZ: -0.001, backBulge: 0.005 },
          { y: 0.086, rx: THREE.MathUtils.lerp(wMidRx, wTopRx, 0.5) + 0.0035, rz: THREE.MathUtils.lerp(wMidRz, wTopRz, 0.5) + 0.0035, offsetZ: 0.001, backBulge: 0.002 },
          { y: 0.115, rx: wTopRx + 0.0020, rz: wTopRz + 0.0020, offsetZ: 0.002 },
        ],
        44,
        true,
        true,
      ),
      mats.bottomAccent,
      'KimonoSkirtObi',
    );
    hSlot.add(kObi);
  } else if (style === 'tactical_pants') {
    // Heavy-Duty Tactical Combat Pants with integrated 3D hard-shell knee pads, drop-leg holster rig & angled cargo pockets
    const ease = 0.0115 * sc;
    addPelvisWrap(ease);

    // Webbing tactical belt + Cobra quick-release metallic buckle
    const tBelt = makeMesh(
      createSculptedLoft(
        [
          { y: 0.082, rx: (isMale ? 0.115 : 0.105) + ease * 0.55, rz: (isMale ? 0.082 : 0.078) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.108, rx: (isMale ? 0.113 : 0.102) + ease * 0.45, rz: (isMale ? 0.080 : 0.076) + ease * 0.45, offsetZ: 0.002 },
        ],
        40,
        true,
        true,
      ),
      mats.bottomAccent,
      'TacticalBelt',
    );
    hSlot.add(tBelt);

    const cobraBuckle = makeMesh(new THREE.BoxGeometry(0.038, 0.026, 0.014), mats.bottomAccent, 'TacticalCobraBuckle');
    cobraBuckle.position.set(0, 0.095, (isMale ? 0.087 : 0.082) + ease * 0.55);
    hSlot.add(cobraBuckle);

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;

    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeRx = 0.046 + calfBoost + p;
      const kneeRz = 0.047 + calfBoost + p;
      const ankleRx = 0.036 + calfBoost * 0.7 + p * 0.78;
      const ankleRz = 0.038 + calfBoost * 0.7 + p * 0.78;

      const uPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.048 + legBoost * 0.7 + p * 0.65, rz: 0.053 + legBoost * 0.5 + p * 0.65, offsetX: -s * 0.014, offsetZ: -0.005 },
            { y: 0.010, rx: 0.061 + legBoost * 0.85 + p * 0.92, rz: 0.063 + legBoost * 0.75 + p * 0.88, offsetX: -s * 0.005, offsetZ: -0.004 },
            { y: -uLegLen * 0.48, rx: 0.058 + legBoost + p, rz: 0.060 + legBoost + p, offsetZ: 0.003 },
            { y: -uLegLen, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -uLegLen - 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          1.0,
        ),
        mats.bottomMain,
        `TacticalPantU_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uPant);

      const kCap = makeMesh(new THREE.SphereGeometry(kneeRx - 0.0002, 20, 16), mats.bottomMain, `TacticalKneeCap_${s > 0 ? 'L' : 'R'}`);
      kCap.scale.set(1.0, 1.04, kneeRz / kneeRx);
      kCap.position.set(0, -uLegLen, 0.001);
      uSlot.add(kCap);

      const lPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
            { y: 0.000, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -lLegLen * 0.34, rx: 0.044 + calfBoost + p, rz: 0.046 + calfBoost + p, offsetZ: -0.004, backBulge: 0.006 },
            { y: -lLegLen * 0.90, rx: ankleRx, rz: ankleRz, offsetZ: -0.011 },
          ],
          'lower',
          lLegLen,
          s,
          1.0,
        ),
        mats.bottomMain,
        `TacticalPantL_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lPant);

      // Integrated 3D hard-shell tactical knee pad + twin retention straps!
      const kneePadShell = makeMesh(new THREE.BoxGeometry(0.066, 0.078, 0.022), mats.bottomAccent, `TacticalKneePad_${s > 0 ? 'L' : 'R'}`);
      kneePadShell.position.set(0, -uLegLen + 0.006, kneeRz + 0.004);
      uSlot.add(kneePadShell);

      const kneeStrap = makeMesh(new THREE.TorusGeometry(kneeRx + 0.002, 0.0052, 8, 24), mats.bottomAccent, `TacticalKneeStrap_${s > 0 ? 'L' : 'R'}`);
      kneeStrap.rotation.x = Math.PI * 0.5;
      kneeStrap.position.set(0, -uLegLen + 0.012, 0.002);
      uSlot.add(kneeStrap);

      // Angled thigh cargo pocket on left leg; drop-leg tactical holster rig + dual straps on right leg!
      if (s < 0) {
        ([-0.26, -0.44] as const).forEach((ratio, ri) => {
          const dropStrap = makeMesh(new THREE.TorusGeometry(0.063 + legBoost + p, 0.0055, 8, 24), mats.bottomAccent, `DropLegStrap_${ri}`);
          dropStrap.rotation.x = Math.PI * 0.5;
          dropStrap.position.set(0, uLegLen * ratio, 0.002);
          uSlot.add(dropStrap);
        });
        const holster = makeMesh(new THREE.BoxGeometry(0.026, 0.115, 0.068), mats.bottomAccent, 'TacticalDropHolster');
        holster.position.set(s * (0.068 + legBoost + p), -uLegLen * 0.35, 0.004);
        uSlot.add(holster);
      } else {
        const tPocket = makeMesh(new THREE.BoxGeometry(0.022, 0.095, 0.074), mats.bottomMain, 'TacticalThighCargo');
        tPocket.position.set(s * (0.066 + legBoost + p), -uLegLen * 0.40, 0.004);
        tPocket.rotation.x = 0.14;
        uSlot.add(tPocket);
        const tFlap = makeMesh(new THREE.BoxGeometry(0.025, 0.022, 0.078), mats.bottomAccent, 'TacticalThighFlap');
        tFlap.position.set(s * (0.068 + legBoost + p), -uLegLen * 0.40 + 0.038, 0.006);
        tFlap.rotation.x = 0.14;
        uSlot.add(tFlap);
      }

      // Calf ankle tactical cinch strap
      const cinch = makeMesh(new THREE.CylinderGeometry(ankleRx * 1.04, ankleRx * 0.98, 0.032, 24), mats.bottomAccent, `TacticalAnkleStrap_${s > 0 ? 'L' : 'R'}`);
      cinch.position.set(0, -lLegLen * 0.88, -0.011);
      lSlot.add(cinch);
    });
  } else if (style === 'ripped_jeans') {
    // Distressed Streetwear Ripped-Knee Jeans (Celana Dengkul Sobek) with REAL open front knee cutouts & frayed cotton threads!
    const ease = 0.0055 * sc;
    addPelvisWrap(ease);

    const wb = makeMesh(
      createSculptedLoft(
        [
          { y: 0.086, rx: (isMale ? 0.112 : 0.102) + ease * 0.55, rz: (isMale ? 0.079 : 0.075) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.106, rx: (isMale ? 0.110 : 0.099) + ease * 0.45, rz: (isMale ? 0.077 : 0.073) + ease * 0.45, offsetZ: 0.002 },
        ],
        38,
        true,
        true,
      ),
      mats.bottomAccent,
      'RippedJeansBelt',
    );
    hSlot.add(wb);

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;
    mats.bottomMain.side = THREE.DoubleSide;

    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeRx = 0.0415 + calfBoost + p;
      const kneeRz = 0.0425 + calfBoost + p;
      const ankleRx = 0.034 + calfBoost * 0.7 + p * 0.85;
      const ankleRz = 0.036 + calfBoost * 0.7 + p * 0.85;

      // Upper jeans stopping neatly ABOVE the knee rip window (-uLegLen * 0.86)
      const uJean = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.046 + legBoost * 0.65 + p * 0.6, rz: 0.051 + legBoost * 0.45 + p * 0.6, offsetX: -s * 0.015, offsetZ: -0.005 },
            { y: 0.014, rx: 0.058 + legBoost * 0.85 + p * 0.88, rz: 0.060 + legBoost * 0.75 + p * 0.84, offsetX: -s * 0.005, offsetZ: -0.004 },
            { y: -uLegLen * 0.48, rx: 0.055 + legBoost + p, rz: 0.057 + legBoost + p, offsetZ: 0.004 },
            { y: -uLegLen * 0.84, rx: kneeRx + 0.003, rz: kneeRz + 0.003, offsetZ: 0.002 },
          ],
          'upper',
          uLegLen,
          s,
          0.90,
        ),
        mats.bottomMain,
        `RippedJeanUpper_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uJean);

      // Rear half-shell denim bridge wrapping the BACK & SIDES of the knee while leaving the FRONT knee open!
      const backBridge = makeMesh(
        new THREE.CylinderGeometry(kneeRx + 0.0025, kneeRx + 0.001, 0.088, 22, 1, true, Math.PI * 0.56, Math.PI * 0.88),
        mats.bottomMain,
        `RippedKneeBackBridge_${s > 0 ? 'L' : 'R'}`,
      );
      backBridge.position.set(0, -uLegLen * 0.96, 0.001);
      uSlot.add(backBridge);

      // Lower jeans starting neatly BELOW the knee rip window (-lLegLen * 0.14)
      const lJean = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: -lLegLen * 0.12, rx: kneeRx + 0.001, rz: kneeRz + 0.001, offsetZ: 0.000 },
            { y: -lLegLen * 0.34, rx: 0.041 + calfBoost + p, rz: 0.043 + calfBoost + p, offsetZ: -0.0045, backBulge: 0.007 },
            { y: -lLegLen * 0.62, rx: 0.037 + calfBoost * 0.85 + p, rz: 0.039 + calfBoost * 0.85 + p, offsetZ: -0.009 },
            { y: -lLegLen * 0.90, rx: ankleRx, rz: ankleRz, offsetZ: -0.0115 },
          ],
          'lower',
          lLegLen,
          s,
          0.90,
        ),
        mats.bottomMain,
        `RippedJeanLower_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lJean);

      // Frayed ragged upper & lower rip borders + 4 distressed horizontal cotton threads across the open knee skin!
      const upperFray = makeMesh(new THREE.TorusGeometry(kneeRx + 0.0028, 0.0042, 8, 22, Math.PI * 0.92), mats.bottomAccent, `RippedUpperFray_${s > 0 ? 'L' : 'R'}`);
      upperFray.rotation.x = Math.PI * 0.5;
      upperFray.rotation.z = -Math.PI * 0.46;
      upperFray.position.set(0, -uLegLen * 0.84, 0.003);
      uSlot.add(upperFray);

      const lowerFray = makeMesh(new THREE.TorusGeometry(kneeRx + 0.0015, 0.0042, 8, 22, Math.PI * 0.92), mats.bottomAccent, `RippedLowerFray_${s > 0 ? 'L' : 'R'}`);
      lowerFray.rotation.x = Math.PI * 0.5;
      lowerFray.rotation.z = -Math.PI * 0.46;
      lowerFray.position.set(0, -lLegLen * 0.12, 0.001);
      lSlot.add(lowerFray);

      // Horizontal frayed white/light denim threads spanning across the exposed knee
      for (let t = 0; t < 4; t++) {
        const ty = -uLegLen * 0.88 - t * 0.014;
        const threadCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-(kneeRx + 0.002), ty, 0.004),
          new THREE.Vector3(-(kneeRx * 0.5), ty + (t % 2 === 0 ? 0.002 : -0.002), kneeRz + 0.004),
          new THREE.Vector3(kneeRx * 0.5, ty + (t % 2 === 0 ? -0.002 : 0.002), kneeRz + 0.004),
          new THREE.Vector3(kneeRx + 0.002, ty, 0.004),
        ]);
        uSlot.add(makeMesh(new THREE.TubeGeometry(threadCurve, 14, 0.0020, 6, false), mats.bottomAccent, `RipThread_${s}_${t}`));
      }

      // Bonus small distressed rip slash on upper left thigh
      if (s > 0) {
        for (let dt = 0; dt < 2; dt++) {
          const slash = makeMesh(new THREE.BoxGeometry(0.056, 0.0055, 0.008), mats.bottomAccent, `ThighDistress_${dt}`);
          slash.position.set(0.008, -uLegLen * (0.36 + dt * 0.06), 0.057 + legBoost + p);
          slash.rotation.z = -0.10;
          uSlot.add(slash);
        }
      }

      // Rolled jeans ankle cuff
      const cuff = makeMesh(new THREE.TorusGeometry(ankleRx, 0.0068, 10, 24), mats.bottomAccent, `RippedJeanCuff_${s > 0 ? 'L' : 'R'}`);
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.set(0, -lLegLen * 0.89, -0.0115);
      lSlot.add(cuff);
    });
  } else if (style === 'cargo_jogger') {
    // Streetwear Tech Cargo Joggers with twin large thigh pockets, dangling tech straps & ribbed elastic jogger cuffs
    const ease = 0.012 * sc;
    addPelvisWrap(ease);

    const wb = makeMesh(
      createSculptedLoft(
        [
          { y: 0.086, rx: (isMale ? 0.114 : 0.104) + ease * 0.55, rz: (isMale ? 0.081 : 0.077) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.108, rx: (isMale ? 0.112 : 0.101) + ease * 0.45, rz: (isMale ? 0.079 : 0.075) + ease * 0.45, offsetZ: 0.002 },
        ],
        38,
        true,
        true,
      ),
      mats.bottomAccent,
      'CargoJoggerBand',
    );
    hSlot.add(wb);

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeRx = 0.048 + calfBoost + p;
      const kneeRz = 0.049 + calfBoost + p;
      const ankleRx = 0.032 + calfBoost * 0.65 + p * 0.52;
      const ankleRz = 0.034 + calfBoost * 0.65 + p * 0.52;

      const uPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.049 + legBoost * 0.7 + p * 0.7, rz: 0.054 + legBoost * 0.5 + p * 0.7, offsetX: -s * 0.014, offsetZ: -0.005 },
            { y: -0.02, rx: 0.062 + legBoost + p, rz: 0.064 + legBoost + p, offsetX: -s * 0.004, offsetZ: -0.002 },
            { y: -uLegLen * 0.50, rx: 0.059 + legBoost + p, rz: 0.061 + legBoost + p, offsetZ: 0.003 },
            { y: -uLegLen, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -uLegLen - 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          1.0,
        ),
        mats.bottomMain,
        `CargoJoggerU_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uPant);

      const kCap = makeMesh(new THREE.SphereGeometry(kneeRx - 0.0002, 20, 16), mats.bottomMain, `CargoJoggerKnee_${s > 0 ? 'L' : 'R'}`);
      kCap.scale.set(1.0, 1.04, kneeRz / kneeRx);
      kCap.position.set(0, -uLegLen, 0.001);
      uSlot.add(kCap);

      const lPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
            { y: 0.000, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -lLegLen * 0.34, rx: 0.044 + calfBoost + p * 0.85, rz: 0.046 + calfBoost + p * 0.85, offsetZ: -0.004, backBulge: 0.006 },
            { y: -lLegLen * 0.89, rx: ankleRx, rz: ankleRz, offsetZ: -0.011 },
          ],
          'lower',
          lLegLen,
          s,
          1.0,
        ),
        mats.bottomMain,
        `CargoJoggerL_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lPant);

      // Oversized bellowed cargo pocket + hanging techwear buckle strap
      const px = s * (0.068 + legBoost + p);
      const pocket = makeMesh(new THREE.BoxGeometry(0.026, 0.105, 0.078), mats.bottomMain, `JoggerCargoPkt_${s > 0 ? 'L' : 'R'}`);
      pocket.position.set(px, -uLegLen * 0.44, 0.002);
      uSlot.add(pocket);

      const flap = makeMesh(new THREE.BoxGeometry(0.028, 0.024, 0.082), mats.bottomAccent, `JoggerCargoFlap_${s > 0 ? 'L' : 'R'}`);
      flap.position.set(px + s * 0.002, -uLegLen * 0.44 + 0.042, 0.002);
      uSlot.add(flap);

      const dangleStrap = makeMesh(new THREE.BoxGeometry(0.008, 0.125, 0.018), mats.bottomAccent, `JoggerTechStrap_${s > 0 ? 'L' : 'R'}`);
      dangleStrap.position.set(px + s * 0.012, -uLegLen * 0.62, 0.014);
      dangleStrap.rotation.z = s * 0.08;
      uSlot.add(dangleStrap);

      // Snug ribbed jogger ankle cuff
      const jogCuff = makeMesh(new THREE.CylinderGeometry(ankleRx * 1.06, ankleRx * 0.96, 0.048, 24), mats.bottomAccent, `CargoJogCuff_${s > 0 ? 'L' : 'R'}`);
      jogCuff.position.set(0, -lLegLen * 0.87, -0.011);
      lSlot.add(jogCuff);
    });
  } else if (style === 'ninja_hakama_pants') {
    // Baggy Shinobi Ninja Trousers tapering sharply into tightly wrapped shin kyahan bandages & shin guards!
    const ease = 0.0135 * sc;
    addPelvisWrap(ease);

    const obi = makeMesh(
      createSculptedLoft(
        [
          { y: 0.074, rx: (isMale ? 0.116 : 0.106) + ease * 0.6, rz: (isMale ? 0.084 : 0.080) + ease * 0.6, offsetZ: 0.002 },
          { y: 0.114, rx: (isMale ? 0.113 : 0.103) + ease * 0.5, rz: (isMale ? 0.081 : 0.077) + ease * 0.5, offsetZ: 0.002 },
        ],
        38,
        true,
        true,
      ),
      mats.bottomAccent,
      'NinjaPantsObi',
    );
    hSlot.add(obi);

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeRx = 0.056 + calfBoost + p;
      const kneeRz = 0.060 + calfBoost + p;
      const tightAnkleRx = 0.032 + calfBoost * 0.7 + pad;
      const tightAnkleRz = 0.034 + calfBoost * 0.7 + pad;

      // Baggy billowing upper ninja trousers
      const uNinja = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.052 + legBoost + p * 0.8, rz: 0.058 + legBoost + p * 0.8, offsetX: -s * 0.013, offsetZ: -0.004 },
            { y: -0.02, rx: 0.068 + legBoost + p, rz: 0.072 + legBoost + p, offsetX: -s * 0.004, offsetZ: -0.002 },
            { y: -uLegLen * 0.54, rx: 0.070 + legBoost + p, rz: 0.074 + legBoost + p, offsetZ: 0.002 },
            { y: -uLegLen, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -uLegLen - 0.010, rx: kneeRx * 0.92, rz: kneeRz * 0.92, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          1.08,
        ),
        mats.bottomMain,
        `NinjaBaggyU_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uNinja);

      const kCap = makeMesh(new THREE.SphereGeometry(kneeRx * 0.96, 20, 16), mats.bottomMain, `NinjaKnee_${s > 0 ? 'L' : 'R'}`);
      kCap.scale.set(1.0, 1.0, kneeRz / kneeRx);
      kCap.position.set(0, -uLegLen, 0.001);
      uSlot.add(kCap);

      // Sharply tapered wrapped lower shin (kyahan)
      const lNinja = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.010, rx: kneeRx * 0.92, rz: kneeRz * 0.92, offsetZ: 0.001 },
            { y: -lLegLen * 0.16, rx: 0.044 + calfBoost + pad * 1.4, rz: 0.046 + calfBoost + pad * 1.4, offsetZ: -0.002 },
            { y: -lLegLen * 0.55, rx: 0.038 + calfBoost * 0.85 + pad * 1.2, rz: 0.040 + calfBoost * 0.85 + pad * 1.2, offsetZ: -0.008 },
            { y: -lLegLen * 0.90, rx: tightAnkleRx, rz: tightAnkleRz, offsetZ: -0.011 },
          ],
          'lower',
          lLegLen,
          s,
          0.85,
        ),
        mats.bottomMain,
        `NinjaWrappedL_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lNinja);

      // Crisscrossed white/accent shin bandage wraps + sleek front shin plate
      for (let w = 0; w < 5; w++) {
        const wy = -lLegLen * (0.20 + w * 0.15);
        const wr = THREE.MathUtils.lerp(0.045 + calfBoost, tightAnkleRx + 0.003, w / 4);
        const wrap = makeMesh(new THREE.TorusGeometry(wr, 0.0062, 8, 24), mats.bottomAccent, `NinjaKyahan_${w}`);
        wrap.rotation.x = Math.PI * 0.5 + (w % 2 === 0 ? 0.15 : -0.15);
        wrap.position.set(0, wy, -0.006 - w * 0.0012);
        lSlot.add(wrap);
      }

      // Dual thigh kunai wrap & pouch on right leg
      if (s < 0) {
        const kStrap = makeMesh(new THREE.TorusGeometry(0.070 + legBoost + p, 0.0065, 8, 24), mats.bottomAccent, 'NinjaThighBandage');
        kStrap.rotation.x = Math.PI * 0.5;
        kStrap.position.set(0, -uLegLen * 0.36, 0.002);
        uSlot.add(kStrap);
        const kunaiCase = makeMesh(new THREE.BoxGeometry(0.024, 0.084, 0.048), mats.bottomAccent, 'NinjaKunaiCase');
        kunaiCase.position.set(s * (0.076 + legBoost + p), -uLegLen * 0.36, 0.002);
        uSlot.add(kunaiCase);
      }
    });
  } else if (style === 'chino_pants' || style === 'biker_leather_pants') {
    const isBiker = style === 'biker_leather_pants';
    const ease = isBiker ? 0.005 * sc : 0.007 * sc;
    addPelvisWrap(ease);

    const wb = makeMesh(
      createSculptedLoft(
        [
          { y: 0.084, rx: (isMale ? 0.112 : 0.102) + ease * 0.55, rz: (isMale ? 0.079 : 0.075) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.106, rx: (isMale ? 0.110 : 0.099) + ease * 0.45, rz: (isMale ? 0.077 : 0.073) + ease * 0.45, offsetZ: 0.002 },
        ],
        38,
        true,
        true,
      ),
      mats.bottomAccent,
      isBiker ? 'BikerPantBelt' : 'ChinoBelt',
    );
    hSlot.add(wb);

    const legBoost = isMale ? 0.006 : 0;
    const calfBoost = isMale ? 0.005 : 0;
    const p = pad + ease;

    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const lSlot = s > 0 ? rig.slots.clothLeftLowerLeg : rig.slots.clothRightLowerLeg;
      const kneeRx = 0.042 + calfBoost + p;
      const kneeRz = 0.043 + calfBoost + p;
      const ankleRx = 0.034 + calfBoost * 0.7 + p * 0.85;
      const ankleRz = 0.036 + calfBoost * 0.7 + p * 0.85;

      const uPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.047 + legBoost * 0.7 + p * 0.6, rz: 0.052 + legBoost * 0.5 + p * 0.6, offsetX: -s * 0.014, offsetZ: -0.005 },
            { y: 0.012, rx: 0.059 + legBoost * 0.85 + p * 0.88, rz: 0.061 + legBoost * 0.75 + p * 0.85, offsetX: -s * 0.005, offsetZ: -0.004 },
            { y: -uLegLen * 0.48, rx: 0.055 + legBoost + p, rz: 0.057 + legBoost + p, offsetZ: 0.003 },
            { y: -uLegLen, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -uLegLen - 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
          ],
          'upper',
          uLegLen,
          s,
          isBiker ? 0.85 : 0.95,
        ),
        mats.bottomMain,
        `MensPantU_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uPant);

      const kCap = makeMesh(new THREE.SphereGeometry(kneeRx - 0.0002, 20, 16), mats.bottomMain, `MensPantKnee_${s > 0 ? 'L' : 'R'}`);
      kCap.scale.set(1.0, 1.04, kneeRz / kneeRx);
      kCap.position.set(0, -uLegLen, 0.001);
      uSlot.add(kCap);

      const lPant = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.010, rx: kneeRx - 0.0018, rz: kneeRz - 0.0018, offsetZ: 0.001 },
            { y: 0.000, rx: kneeRx, rz: kneeRz, offsetZ: 0.001 },
            { y: -lLegLen * 0.34, rx: 0.041 + calfBoost + p, rz: 0.043 + calfBoost + p, offsetZ: -0.004, backBulge: 0.006 },
            { y: -lLegLen * 0.90, rx: ankleRx, rz: ankleRz, offsetZ: -0.011 },
          ],
          'lower',
          lLegLen,
          s,
          isBiker ? 0.85 : 0.95,
        ),
        mats.bottomMain,
        `MensPantL_${s > 0 ? 'L' : 'R'}`,
      );
      lSlot.add(lPant);

      if (isBiker) {
        // Quilted moto knee accordion ribs + metallic hip zip
        for (let r = 0; r < 3; r++) {
          const rib = makeMesh(new THREE.TorusGeometry(kneeRx + 0.0025, 0.0042, 8, 20, Math.PI * 0.72), mats.bottomAccent, `MotoKneeRib_${r}`);
          rib.rotation.x = Math.PI * 0.5;
          rib.rotation.z = -Math.PI * 0.36;
          rib.position.set(0, -uLegLen + 0.022 - r * 0.016, 0.004);
          uSlot.add(rib);
        }
        const hipZip = makeMesh(new THREE.BoxGeometry(0.010, 0.068, 0.010), mats.bottomAccent, `BikerHipZip_${s > 0 ? 'L' : 'R'}`);
        hipZip.position.set(s * (0.060 + legBoost + p), -0.048, 0.036);
        uSlot.add(hipZip);
      } else {
        // Crisp turned-up chino ankle cuff
        const cuff = makeMesh(new THREE.TorusGeometry(ankleRx, 0.0062, 10, 24), mats.bottomAccent, `ChinoCuff_${s > 0 ? 'L' : 'R'}`);
        cuff.rotation.x = Math.PI * 0.5;
        cuff.position.set(0, -lLegLen * 0.89, -0.011);
        lSlot.add(cuff);
      }
    });
  } else if (style === 'denim_shorts') {
    // Casual Frayed-Hem Distressed Denim Shorts
    const ease = 0.008 * sc;
    addPelvisWrap(ease);

    const wb = makeMesh(
      createSculptedLoft(
        [
          { y: 0.086, rx: (isMale ? 0.113 : 0.103) + ease * 0.55, rz: (isMale ? 0.080 : 0.076) + ease * 0.55, offsetZ: 0.002 },
          { y: 0.106, rx: (isMale ? 0.111 : 0.100) + ease * 0.45, rz: (isMale ? 0.078 : 0.074) + ease * 0.45, offsetZ: 0.002 },
        ],
        38,
        true,
        true,
      ),
      mats.bottomAccent,
      'DenimShortBelt',
    );
    hSlot.add(wb);

    const legBoost = isMale ? 0.006 : 0;
    const p = pad + ease;
    ([-1, 1] as const).forEach((s) => {
      const uSlot = s > 0 ? rig.slots.clothLeftUpperLeg : rig.slots.clothRightUpperLeg;
      const endRx = 0.058 + legBoost + p;
      const endRz = 0.060 + legBoost + p;

      const uShort = makeMesh(
        buildWrinkledPantLoft(
          [
            { y: 0.056, rx: 0.049 + legBoost + p * 0.7, rz: 0.054 + legBoost + p * 0.7, offsetX: -s * 0.014, offsetZ: -0.004 },
            { y: -0.02, rx: 0.061 + legBoost + p, rz: 0.063 + legBoost + p, offsetX: -s * 0.004, offsetZ: -0.002 },
            { y: -uLegLen * 0.62, rx: endRx, rz: endRz, offsetZ: 0.002 },
          ],
          'upper',
          uLegLen * 0.65,
          s,
          0.78,
        ),
        mats.bottomMain,
        `DenimShort_${s > 0 ? 'L' : 'R'}`,
      );
      uSlot.add(uShort);

      // Frayed cuffed hem rim + distress slash
      const fray = makeMesh(new THREE.TorusGeometry(endRx, 0.0062, 10, 26), mats.bottomAccent, `DenimShortFray_${s > 0 ? 'L' : 'R'}`);
      fray.rotation.x = Math.PI * 0.5;
      fray.scale.set(1, endRz / endRx, 1);
      fray.position.set(0, -uLegLen * 0.61, 0.002);
      uSlot.add(fray);
    });
  }
}

/**
 * 3. SHOES / FOOTWEAR (All 5 styles + barefoot; 'doll_socks' matches both Female & Male References!)
 */
export function buildShoes(
  rig: HumanoidRig,
  clothing: ClothingConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  const slots = [
    rig.slots.shoeLeftFoot,
    rig.slots.shoeRightFoot,
    rig.slots.shoeLeftCalf,
    rig.slots.shoeRightCalf,
  ];
  slots.forEach((g) => {
    disposeGroupGeometries(g);
    g.clear();
  });

  const style = clothing.shoeStyle;
  if (style === 'barefoot') return;

  const isMale = bodyType === 'male';
  const sc = clothing.shoeScale;
  const fH = BASE_METRICS.footHeight;
  const lLegLen = BASE_METRICS.lowerLegLength;
  const fx = isMale ? 0.005 : 0;
  const fz = isMale ? 0.010 : 0;
  const foz = isMale ? 0.003 : 0;
  const cx = isMale ? 0.0036 : 0;
  const cz = isMale ? 0.0036 : 0;

  ([-1, 1] as const).forEach((s) => {
    const fSlot = s > 0 ? rig.slots.shoeLeftFoot : rig.slots.shoeRightFoot;
    const cSlot = s > 0 ? rig.slots.shoeLeftCalf : rig.slots.shoeRightCalf;

    if (style === 'doll_socks') {
      // EXACT WHITE MID-CALF SOCKS & SMOOTH FEET FROM BOTH FEMALE & MALE REFERENCES!
      const sockFoot = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.045 + fx) * sc, rz: (0.091 + fz) * sc, offsetZ: 0.039 + foz },
            { y: -fH + 0.016, rx: (0.048 + fx) * sc, rz: (0.097 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.034, rx: (0.044 + fx) * sc, rz: (0.082 + fz * 0.8) * sc, offsetZ: 0.030 + foz },
            { y: -fH + 0.052, rx: (0.0345 + cx) * sc, rz: (0.052 + cz * 1.1) * sc, offsetZ: 0.004 + foz * 0.4 },
            { y: 0.010, rx: (0.030 + cx) * sc, rz: (0.032 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          28,
          true,
          true,
        ),
        mats.shoeMain,
        `DollSockFoot_${s > 0 ? 'L' : 'R'}`,
      );
      fSlot.add(sockFoot);

      // Mid-calf sock shaft matching Side View ankle -> mid-calf straight top edge
      const topRatio = isMale ? 0.56 : 0.60;
      const sockShaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.030 + cx) * sc, rz: (0.032 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
            { y: -lLegLen * 0.78, rx: (0.0325 + cx) * sc, rz: (0.0345 + cz) * sc, offsetZ: isMale ? -0.0105 : -0.0115 },
            { y: -lLegLen * topRatio, rx: (0.0365 + cx * 1.1) * sc, rz: (0.0385 + cz * 1.1) * sc, offsetZ: isMale ? -0.0095 : -0.0105 },
          ],
          28,
          false,
          true,
        ),
        mats.shoeMain,
        `DollSockCalf_${s > 0 ? 'L' : 'R'}`,
      );
      cSlot.add(sockShaft);

      // Clean subtle top sock cuff lip
      const cuff = makeMesh(
        new THREE.TorusGeometry((0.0365 + cx * 1.1) * sc, isMale ? 0.0036 : 0.0030, 10, 28),
        mats.shoeAccent,
        'SockCuff',
      );
      cuff.rotation.x = Math.PI * 0.5;
      cuff.scale.set(1, 1.05, 1);
      cuff.position.set(0, -lLegLen * topRatio, isMale ? -0.0095 : -0.0105);
      cSlot.add(cuff);
    } else if (style === 'boots') {
      // Structured knee/mid-calf boots with thick sole & top cuff
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.003, rx: (0.049 + fx) * sc, rz: (0.097 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.018, rx: (0.050 + fx) * sc, rz: (0.099 + fz) * sc, offsetZ: 0.042 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'BootSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.016, rx: (0.048 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.044, rx: (0.044 + fx) * sc, rz: (0.072 + fz * 0.7) * sc, offsetZ: 0.020 + foz },
            { y: 0.010, rx: (0.039 + cx) * sc, rz: (0.041 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'BootUpper',
      );
      fSlot.add(sole, upper);

      const shaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.005, rx: (0.037 + cx) * sc, rz: (0.039 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
            { y: -lLegLen * 0.58, rx: (0.0425 + cx) * sc, rz: (0.045 + cz) * sc, offsetZ: -0.0095 },
            { y: -lLegLen * 0.28, rx: (0.048 + cx * 1.15) * sc, rz: (0.051 + cz * 1.15) * sc, offsetZ: -0.0045, backBulge: isMale ? 0.009 : 0.007 },
          ],
          28,
          false,
          true,
        ),
        mats.shoeMain,
        'BootShaft',
      );
      const cuff = makeMesh(new THREE.TorusGeometry((0.049 + cx * 1.15) * sc, 0.0068, 10, 28), mats.shoeAccent, 'BootCuff');
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.set(0, -lLegLen * 0.28, -0.005);
      cSlot.add(shaft, cuff);
    } else if (style === 'sneakers') {
      // Chunky stylized sneakers with contrast midsole, toe cap, and laces
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.003, rx: (0.052 + fx) * sc, rz: (0.100 + fz) * sc, offsetZ: 0.043 + foz },
            { y: -fH + 0.022, rx: (0.053 + fx) * sc, rz: (0.102 + fz) * sc, offsetZ: 0.043 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'SneakerSole',
      );
      const body = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.020, rx: (0.049 + fx) * sc, rz: (0.097 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.048, rx: (0.044 + fx) * sc, rz: (0.072 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: -0.002, rx: (0.038 + cx) * sc, rz: (0.041 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'SneakerBody',
      );
      // Laces bars
      for (let i = 0; i < 3; i++) {
        const lace = makeMesh(new THREE.CapsuleGeometry(0.004, 0.032 + fx, 6, 8), mats.shoeAccent, `Lace_${i}`);
        lace.rotation.z = Math.PI * 0.5;
        lace.position.set(0, -fH + 0.046 + i * 0.007, 0.068 + foz * 2 - i * 0.016);
        fSlot.add(lace);
      }
      fSlot.add(sole, body);
    } else if (style === 'school_shoes') {
      // Classic Mary-Jane loafer + crisp ankle socks
      const shoe = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.047 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.024, rx: (0.048 + fx) * sc, rz: (0.096 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.040, rx: (0.044 + fx) * sc, rz: (0.070 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeMain,
        'Loafer',
      );
      const strap = makeMesh(new THREE.TorusGeometry((0.038 + fx) * sc, 0.0055, 8, 22, Math.PI), mats.shoeMain, 'LoaferStrap');
      strap.position.set(0, -fH + 0.032, 0.036 + foz);
      fSlot.add(shoe, strap);

      const sock = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.032 + cx) * sc, rz: (0.034 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
            { y: -lLegLen * 0.65, rx: (0.039 + cx) * sc, rz: (0.041 + cz) * sc, offsetZ: isMale ? -0.010 : -0.011 },
          ],
          24,
          false,
          true,
        ),
        mats.shoeAccent,
        'SchoolSock',
      );
      cSlot.add(sock);
    } else if (style === 'sandals') {
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.048 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.014, rx: (0.048 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.041 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'SandalSole',
      );
      const frontStrap = makeMesh(new THREE.TorusGeometry((0.044 + fx) * sc, 0.006, 8, 20, Math.PI), mats.shoeAccent, 'SandalFrontStrap');
      frontStrap.position.set(0, -fH + 0.014, 0.070 + foz * 2);
      const ankleStrap = makeMesh(new THREE.TorusGeometry((0.034 + cx) * sc, 0.0055, 8, 22), mats.shoeAccent, 'SandalAnkleStrap');
      ankleStrap.rotation.x = Math.PI * 0.5;
      ankleStrap.position.set(0, -0.006, isMale ? -0.011 : -0.012);
      fSlot.add(sole, frontStrap, ankleStrap);
    } else if (style === 'sport_shoes') {
      // Sepatu Sport (Aerodynamic running shoe with thick sculpted foam midsole, side stripes & heel tab)
      const midsole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.003, rx: (0.053 + fx) * sc, rz: (0.104 + fz) * sc, offsetZ: 0.044 + foz },
            { y: -fH + 0.014, rx: (0.055 + fx) * sc, rz: (0.108 + fz) * sc, offsetZ: 0.043 + foz },
            { y: -fH + 0.026, rx: (0.051 + fx) * sc, rz: (0.102 + fz) * sc, offsetZ: 0.042 + foz },
          ],
          28,
          true,
          true,
        ),
        mats.shoeAccent,
        'SportMidsole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.023, rx: (0.049 + fx) * sc, rz: (0.099 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.044, rx: (0.044 + fx) * sc, rz: (0.076 + fz * 0.72) * sc, offsetZ: 0.025 + foz },
            { y: -fH + 0.058, rx: (0.039 + cx) * sc, rz: (0.054 + cz) * sc, offsetZ: 0.004 + foz * 0.4 },
            { y: 0.000, rx: (0.036 + cx) * sc, rz: (0.039 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          28,
          true,
          true,
        ),
        mats.shoeMain,
        'SportUpper',
      );
      const collar = makeMesh(new THREE.TorusGeometry((0.037 + cx) * sc, 0.0068, 10, 24), mats.shoeAccent, 'SportCollar');
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(0, -0.002, isMale ? -0.011 : -0.012);
      const heelTab = makeMesh(new THREE.BoxGeometry(0.018 * sc, 0.022 * sc, 0.008 * sc), mats.shoeAccent, 'SportHeelTab');
      heelTab.position.set(0, 0.006, -0.048);
      heelTab.rotation.x = -0.35;
      // Angled dynamic speed stripes on both sides of shoe
      ([-1, 1] as const).forEach((side) => {
        for (let k = 0; k < 2; k++) {
          const stripe = makeMesh(new THREE.BoxGeometry(0.005, 0.026 * sc, 0.010 * sc), mats.shoeAccent, `SportStripe_${k}`);
          stripe.position.set(side * (0.046 + fx) * sc, -fH + 0.034, 0.036 + foz - k * 0.018);
          stripe.rotation.x = 0.45;
          fSlot.add(stripe);
        }
      });
      for (let i = 0; i < 4; i++) {
        const lace = makeMesh(new THREE.CapsuleGeometry(0.0034, (0.028 + fx) * sc, 6, 8), mats.shoeAccent, `SportLace_${i}`);
        lace.rotation.z = Math.PI * 0.5;
        lace.position.set(0, -fH + 0.044 + i * 0.0055, 0.072 + foz * 2 - i * 0.014);
        fSlot.add(lace);
      }
      fSlot.add(midsole, upper, collar, heelTab);
    } else if (style === 'slip_on') {
      // Sepatu Slip-On (Sleek laceless canvas/leather shoe with clean white foxing rim & elastic side gores)
      const foxing = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.049 + fx) * sc, rz: (0.097 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.017, rx: (0.050 + fx) * sc, rz: (0.098 + fz) * sc, offsetZ: 0.041 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'SlipOnSole',
      );
      const vamp = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.015, rx: (0.047 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.039, rx: (0.043 + fx) * sc, rz: (0.076 + fz * 0.72) * sc, offsetZ: 0.024 + foz },
            { y: -fH + 0.053, rx: (0.037 + cx) * sc, rz: (0.050 + cz) * sc, offsetZ: 0.002 + foz * 0.3 },
          ],
          26,
          true,
          true,
        ),
        mats.shoeMain,
        'SlipOnUpper',
      );
      const rim = makeMesh(new THREE.TorusGeometry((0.036 + cx) * sc, 0.0044, 8, 24), mats.shoeAccent, 'SlipOnCollarRim');
      rim.rotation.x = Math.PI * 0.5;
      rim.scale.set(1.0, 1.32, 1.0);
      rim.position.set(0, -fH + 0.050, 0.004);
      ([-1, 1] as const).forEach((side) => {
        const gore = makeMesh(new THREE.BoxGeometry(0.005, 0.018 * sc, 0.016 * sc), mats.shoeAccent, `SlipOnGore_${side > 0 ? 'L' : 'R'}`);
        gore.position.set(side * (0.041 + fx) * sc, -fH + 0.043, 0.024 + foz);
        fSlot.add(gore);
      });
      fSlot.add(foxing, vamp, rim);
    } else if (style === 'safety_boots') {
      // Sepatu Safety (Heavy industrial work boot with lugged tread, steel-toe bumper cap & padded ankle collar)
      const lugSole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.004, rx: (0.055 + fx) * sc, rz: (0.105 + fz) * sc, offsetZ: 0.044 + foz },
            { y: -fH + 0.022, rx: (0.056 + fx) * sc, rz: (0.106 + fz) * sc, offsetZ: 0.044 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'SafetySole',
      );
      // Heavy rubber tread blocks along sole perimeter
      for (let t = -3; t <= 4; t++) {
        const lug = makeMesh(new THREE.BoxGeometry((0.112 + fx * 2) * sc, 0.009, 0.014), mats.shoeAccent, `SafetyLug_${t}`);
        lug.position.set(0, -fH + 0.002, 0.042 + foz + t * 0.024);
        fSlot.add(lug);
      }
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.020, rx: (0.051 + fx) * sc, rz: (0.100 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.052, rx: (0.047 + fx) * sc, rz: (0.078 + fz * 0.72) * sc, offsetZ: 0.024 + foz },
            { y: 0.014, rx: (0.042 + cx) * sc, rz: (0.045 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          26,
          true,
          true,
        ),
        mats.shoeMain,
        'SafetyBootUpper',
      );
      // Reinforced Steel-Toe Protective Bumper Cap
      const toeCap = makeMesh(
        new THREE.SphereGeometry((0.047 + fx) * sc, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        mats.shoeAccent,
        'SafetySteelToe',
      );
      toeCap.scale.set(1.04, 0.78, 1.10);
      toeCap.position.set(0, -fH + 0.022, (0.098 + fz * 0.7) * sc + foz);
      // Mid-ankle leather shaft + thick padded collar
      const ankleShaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.041 + cx) * sc, rz: (0.044 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
            { y: -lLegLen * 0.74, rx: (0.044 + cx) * sc, rz: (0.047 + cz) * sc, offsetZ: isMale ? -0.010 : -0.011 },
          ],
          24,
          false,
          true,
        ),
        mats.shoeMain,
        'SafetyShaft',
      );
      const paddedCollar = makeMesh(new THREE.TorusGeometry((0.044 + cx) * sc, 0.0105, 12, 26), mats.shoeAccent, 'SafetyCollar');
      paddedCollar.rotation.x = Math.PI * 0.5;
      paddedCollar.position.set(0, -lLegLen * 0.74, isMale ? -0.010 : -0.011);
      for (let i = 0; i < 4; i++) {
        const lace = makeMesh(new THREE.CapsuleGeometry(0.004, (0.032 + fx) * sc, 6, 8), mats.shoeAccent, `SafetyLace_${i}`);
        lace.rotation.z = Math.PI * 0.5;
        lace.position.set(0, -fH + 0.052 + i * 0.014, 0.064 + foz * 1.5 - i * 0.012);
        fSlot.add(lace);
      }
      fSlot.add(lugSole, upper, toeCap);
      cSlot.add(ankleShaft, paddedCollar);
    } else if (style === 'high_heels') {
      // Hak Tinggi Cewek (Elegant Stiletto Pump with arched sole, pointed vamp, stiletto heel & ankle strap)
      // Forefoot platform sole grounded cleanly at -fH
      const foreSole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.042 + fx * 0.5) * sc, rz: (0.062 + fz * 0.5) * sc, offsetZ: 0.068 + foz },
            { y: -fH + 0.010, rx: (0.043 + fx * 0.5) * sc, rz: (0.064 + fz * 0.5) * sc, offsetZ: 0.068 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'HeelForeSole',
      );
      // Sculpted pointed/almond pump upper hugging toe box & heel cup
      const pumpVamp = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.008, rx: (0.042 + fx * 0.5) * sc, rz: (0.068 + fz * 0.6) * sc, offsetZ: 0.068 + foz },
            { y: -fH + 0.028, rx: (0.041 + fx * 0.5) * sc, rz: (0.054 + fz * 0.5) * sc, offsetZ: 0.072 + foz },
            { y: -fH + 0.036, rx: (0.034 + fx * 0.4) * sc, rz: (0.036 + fz * 0.4) * sc, offsetZ: 0.076 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'HeelPumpVamp',
      );
      // Sculpted curved shank & heel cup
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -fH + 0.006, 0.088 + foz),
        new THREE.Vector3(0, -fH + 0.018, 0.042 + foz),
        new THREE.Vector3(0, -fH + 0.038, -0.008),
        new THREE.Vector3(0, -fH + 0.042, -0.036),
      ]);
      const archShank = makeMesh(new THREE.TubeGeometry(archCurve, 20, 0.014 * sc, 10, false), mats.shoeAccent, 'HeelArchShank');
      archShank.scale.set(2.4, 0.34, 1.0);
      const heelCup = makeMesh(
        new THREE.CylinderGeometry(0.034 * sc, 0.036 * sc, 0.034 * sc, 22, 1, false, Math.PI * 0.65, Math.PI * 0.70),
        mats.shoeMain,
        'HeelCup',
      );
      heelCup.position.set(0, -fH + 0.052, -0.012);
      // Slender stiletto heel spike grounded at -fH
      const stiletto = makeMesh(new THREE.CylinderGeometry(0.011 * sc, 0.0052 * sc, 0.048 * sc, 14), mats.shoeMain, 'StilettoPost');
      stiletto.position.set(0, -fH + 0.022, -0.034);
      const heelTip = makeMesh(new THREE.CylinderGeometry(0.0056 * sc, 0.0056 * sc, 0.005, 12), mats.shoeAccent, 'StilettoTip');
      heelTip.position.set(0, -fH + 0.001, -0.034);
      // Delicate feminine ankle strap + buckle
      const ankleStrap = makeMesh(new THREE.TorusGeometry((0.032 + cx) * sc, 0.0042, 8, 24), mats.shoeMain, 'HeelAnkleStrap');
      ankleStrap.rotation.x = Math.PI * 0.5;
      ankleStrap.position.set(0, -0.006, isMale ? -0.011 : -0.012);
      const strapBuckle = makeMesh(new THREE.BoxGeometry(0.006, 0.010, 0.010), mats.shoeAccent, 'HeelBuckle');
      strapBuckle.position.set(s * (0.034 + cx) * sc, -0.006, -0.012);
      fSlot.add(foreSole, pumpVamp, archShank, heelCup, stiletto, heelTip, ankleStrap, strapBuckle);
    } else if (style === 'wedges_heels') {
      // Wedges Cewek (Full contoured wedge platform heel + vamp + criss-cross ankle straps)
      const wedgeSole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.044 + fx * 0.6) * sc, rz: (0.094 + fz * 0.7) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.016, rx: (0.045 + fx * 0.6) * sc, rz: (0.095 + fz * 0.7) * sc, offsetZ: 0.038 + foz },
            { y: -fH + 0.036, rx: (0.039 + fx * 0.5) * sc, rz: (0.056 + fz * 0.5) * sc, offsetZ: 0.000 },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'WedgePlatform',
      );
      const vampBand = makeMesh(new THREE.TorusGeometry((0.043 + fx * 0.5) * sc, 0.012 * sc, 10, 22, Math.PI), mats.shoeMain, 'WedgeVampBand');
      vampBand.position.set(0, -fH + 0.018, 0.068 + foz);
      vampBand.scale.set(1.0, 0.78, 1.65);
      const ankleStrap = makeMesh(new THREE.TorusGeometry((0.033 + cx) * sc, 0.005, 8, 24), mats.shoeMain, 'WedgeAnkleStrap');
      ankleStrap.rotation.x = Math.PI * 0.5;
      ankleStrap.position.set(0, -0.005, isMale ? -0.011 : -0.012);
      fSlot.add(wedgeSole, vampBand, ankleStrap);
    } else if (style === 'flip_flops') {
      // Sandal Jepit / Casual Flip-Flops (Contoured ergonomic footbed + Y-strap thong)
      const footbed = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.047 + fx) * sc, rz: (0.096 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.012, rx: (0.048 + fx) * sc, rz: (0.097 + fz) * sc, offsetZ: 0.041 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeMain,
        'FlipFlopSole',
      );
      // Y-shaped thong straps anchored between toes and curving neatly to both sides of the midfoot
      const toeAnchorX = -s * 0.012 * sc;
      const toeAnchorZ = (0.106 + fz * 0.7) * sc + foz;
      ([-1, 1] as const).forEach((side) => {
        const yStrapCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(toeAnchorX, -fH + 0.010, toeAnchorZ),
          new THREE.Vector3(toeAnchorX, -fH + 0.032, toeAnchorZ - 0.008),
          new THREE.Vector3(side * (0.034 + fx * 0.6) * sc, -fH + 0.036, 0.056 + foz),
          new THREE.Vector3(side * (0.045 + fx) * sc, -fH + 0.012, 0.032 + foz),
        ]);
        const yStrap = makeMesh(new THREE.TubeGeometry(yStrapCurve, 18, 0.0052 * sc, 8, false), mats.shoeAccent, `FlipFlopStrap_${side > 0 ? 'L' : 'R'}`);
        yStrap.scale.set(1.0, 0.72, 1.0);
        fSlot.add(yStrap);
      });
      fSlot.add(footbed);
    } else if (style === 'geta_sandals') {
      // Traditional Japanese Wooden Geta Clogs with twin wooden teeth, white tabi sock & fabric V-thong
      const tabiFoot = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.022, rx: (0.043 + fx) * sc, rz: (0.090 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.044, rx: (0.041 + fx) * sc, rz: (0.072 + fz * 0.7) * sc, offsetZ: 0.026 + foz },
            { y: 0.006, rx: (0.033 + cx) * sc, rz: (0.035 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'GetaTabiSock',
      );
      // Wooden platform deck + twin wooden teeth grounded at -fH
      const deck = makeMesh(new THREE.BoxGeometry((0.088 + fx * 1.4) * sc, 0.014 * sc, (0.185 + fz * 1.6) * sc), mats.shoeMain, 'GetaDeck');
      deck.position.set(0, -fH + 0.022, 0.040 + foz);
      const frontTooth = makeMesh(new THREE.BoxGeometry((0.084 + fx * 1.2) * sc, 0.020 * sc, 0.018 * sc), mats.shoeMain, 'GetaToothFront');
      frontTooth.position.set(0, -fH + 0.008, 0.084 + foz);
      const rearTooth = makeMesh(new THREE.BoxGeometry((0.084 + fx * 1.2) * sc, 0.020 * sc, 0.018 * sc), mats.shoeMain, 'GetaToothRear');
      rearTooth.position.set(0, -fH + 0.008, -0.008 + foz);
      // Fabric hanao V-strap
      const toeX = -s * 0.010 * sc;
      ([-1, 1] as const).forEach((side) => {
        const strapCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(toeX, -fH + 0.026, (0.105 + fz * 0.6) * sc + foz),
          new THREE.Vector3(side * 0.032 * sc, -fH + 0.056, 0.060 + foz),
          new THREE.Vector3(side * 0.042 * sc, -fH + 0.026, 0.034 + foz),
        ]);
        fSlot.add(makeMesh(new THREE.TubeGeometry(strapCurve, 14, 0.0075 * sc, 8, false), mats.shoeAccent, `GetaHanao_${side > 0 ? 'L' : 'R'}`));
      });
      fSlot.add(tabiFoot, deck, frontTooth, rearTooth);
    } else if (style === 'ninja_tabi') {
      // Shinobi High-Top Ninja Tabi Cloth Boots with flat stealth sole & crisscrossed calf wraps
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.046 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.011, rx: (0.047 + fx) * sc, rz: (0.096 + fz) * sc, offsetZ: 0.041 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'TabiSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.010, rx: (0.045 + fx) * sc, rz: (0.093 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.038, rx: (0.041 + fx) * sc, rz: (0.068 + fz * 0.7) * sc, offsetZ: 0.020 + foz },
            { y: 0.008, rx: (0.035 + cx) * sc, rz: (0.037 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'TabiUpper',
      );
      fSlot.add(sole, upper);

      const shaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.035 + cx) * sc, rz: (0.037 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
            { y: -lLegLen * 0.48, rx: (0.044 + cx) * sc, rz: (0.046 + cz) * sc, offsetZ: -0.007 },
          ],
          26,
          false,
          true,
        ),
        mats.shoeMain,
        'TabiShaft',
      );
      cSlot.add(shaft);
      for (let i = 0; i < 3; i++) {
        const wy = -lLegLen * (0.56 + i * 0.14);
        const strap = makeMesh(new THREE.TorusGeometry((0.044 - i * 0.003 + cx) * sc, 0.0052, 8, 24), mats.shoeAccent, `TabiWrap_${i}`);
        strap.rotation.x = Math.PI * 0.5 + (i % 2 === 0 ? 0.14 : -0.14);
        strap.position.set(0, wy, -0.009);
        cSlot.add(strap);
      }
    } else if (style === 'martial_slippers') {
      // Sleek Dojo / Kung Fu Canvas Slippers with flexible flat sole & wrapped white ankle socks
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.046 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.010, rx: (0.047 + fx) * sc, rz: (0.096 + fz) * sc, offsetZ: 0.041 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'DojoSole',
      );
      const vamp = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.009, rx: (0.046 + fx) * sc, rz: (0.094 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.036, rx: (0.042 + fx) * sc, rz: (0.070 + fz * 0.65) * sc, offsetZ: 0.028 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'DojoSlipperUpper',
      );
      const instepBand = makeMesh(new THREE.TorusGeometry((0.039 + fx * 0.5) * sc, 0.006, 8, 22, Math.PI), mats.shoeAccent, 'DojoBand');
      instepBand.position.set(0, -fH + 0.024, 0.032 + foz);
      fSlot.add(sole, vamp, instepBand);

      const sock = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.033 + cx) * sc, rz: (0.035 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
            { y: -lLegLen * 0.68, rx: (0.038 + cx) * sc, rz: (0.040 + cz) * sc, offsetZ: -0.009 },
          ],
          24,
          false,
          true,
        ),
        mats.shoeAccent,
        'DojoSock',
      );
      cSlot.add(sock);
    } else if (style === 'armor_sabatons') {
      // Knight / Samurai Plated Armor Boots & Full Shin Greaves with sculpted ridge & knee cop
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.003, rx: (0.052 + fx) * sc, rz: (0.104 + fz) * sc, offsetZ: 0.043 + foz },
            { y: -fH + 0.018, rx: (0.053 + fx) * sc, rz: (0.105 + fz) * sc, offsetZ: 0.043 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'SabatonSole',
      );
      const sabaton = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.016, rx: (0.051 + fx) * sc, rz: (0.101 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.048, rx: (0.046 + fx) * sc, rz: (0.076 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: 0.012, rx: (0.042 + cx) * sc, rz: (0.045 + cz) * sc, offsetZ: isMale ? -0.010 : -0.011 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'SabatonUpper',
      );
      fSlot.add(sole, sabaton);

      // Full armored shin greave rising to knee + central ridge plate + knee guard
      const greave = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.006, rx: (0.041 + cx) * sc, rz: (0.044 + cz) * sc, offsetZ: -0.010 },
            { y: -lLegLen * 0.50, rx: (0.051 + cx) * sc, rz: (0.055 + cz) * sc, offsetZ: -0.006 },
            { y: -lLegLen * 0.06, rx: (0.054 + cx * 1.1) * sc, rz: (0.057 + cz * 1.1) * sc, offsetZ: 0.002 },
          ],
          26,
          false,
          true,
        ),
        mats.shoeMain,
        'ArmorGreaveShaft',
      );
      const shinRidge = makeMesh(new THREE.BoxGeometry(0.018 * sc, lLegLen * 0.88, 0.020 * sc), mats.shoeAccent, 'ArmorShinRidge');
      shinRidge.position.set(0, -lLegLen * 0.50, (0.048 + cz) * sc);
      const kneeGuard = makeMesh(new THREE.SphereGeometry((0.044 + cx) * sc, 16, 12, 0, Math.PI, 0, Math.PI), mats.shoeAccent, 'GreaveKneeGuard');
      kneeGuard.scale.set(1.06, 1.15, 0.75);
      kneeGuard.position.set(0, -0.004, (0.042 + cz) * sc);
      cSlot.add(greave, shinRidge, kneeGuard);
    } else if (style === 'hero_boots') {
      // Sleek Superhero Knee-High Boots with dramatic V-notched top cuff & sculpted shin crest
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.003, rx: (0.050 + fx) * sc, rz: (0.100 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.018, rx: (0.051 + fx) * sc, rz: (0.102 + fz) * sc, offsetZ: 0.042 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'HeroBootSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.016, rx: (0.049 + fx) * sc, rz: (0.096 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.044, rx: (0.044 + fx) * sc, rz: (0.072 + fz * 0.7) * sc, offsetZ: 0.020 + foz },
            { y: 0.010, rx: (0.039 + cx) * sc, rz: (0.041 + cz) * sc, offsetZ: isMale ? -0.011 : -0.012 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'HeroBootUpper',
      );
      fSlot.add(sole, upper);

      const shaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.005, rx: (0.038 + cx) * sc, rz: (0.040 + cz) * sc, offsetZ: -0.011 },
            { y: -lLegLen * 0.48, rx: (0.047 + cx) * sc, rz: (0.050 + cz) * sc, offsetZ: -0.007 },
            { y: -lLegLen * 0.08, rx: (0.050 + cx * 1.1) * sc, rz: (0.053 + cz * 1.1) * sc, offsetZ: 0.000 },
          ],
          28,
          false,
          true,
        ),
        mats.shoeMain,
        'HeroBootShaft',
      );
      const cuff = makeMesh(new THREE.TorusGeometry((0.051 + cx * 1.1) * sc, 0.0072, 10, 28), mats.shoeAccent, 'HeroBootCuff');
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.set(0, -lLegLen * 0.09, 0.000);
      const crest = makeMesh(new THREE.ConeGeometry(0.020 * sc, 0.058 * sc, 4), mats.shoeAccent, 'HeroBootCrest');
      crest.rotation.x = Math.PI;
      crest.scale.set(1.0, 1.0, 0.36);
      crest.position.set(0, -lLegLen * 0.14, (0.050 + cz) * sc);
      cSlot.add(shaft, cuff, crest);
    } else if (style === 'basketball_hightops') {
      // Chunky Padded Basketball High-Top Court Sneakers with high ankle collar & sculpted midsole
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.004, rx: (0.054 + fx) * sc, rz: (0.104 + fz) * sc, offsetZ: 0.044 + foz },
            { y: -fH + 0.026, rx: (0.055 + fx) * sc, rz: (0.106 + fz) * sc, offsetZ: 0.044 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'BasketMidsole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.024, rx: (0.051 + fx) * sc, rz: (0.098 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.056, rx: (0.047 + fx) * sc, rz: (0.074 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: 0.018, rx: (0.042 + cx) * sc, rz: (0.044 + cz) * sc, offsetZ: -0.008 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'BasketUpper',
      );
      const tongue = makeMesh(new THREE.BoxGeometry(0.042 * sc, 0.056 * sc, 0.014 * sc), mats.shoeAccent, 'BasketTongue');
      tongue.position.set(0, -fH + 0.072, 0.046 + foz);
      tongue.rotation.x = -0.35;
      fSlot.add(sole, upper, tongue);

      // Padded high-top ankle collar + strap
      const collar = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.042 + cx) * sc, rz: (0.044 + cz) * sc, offsetZ: -0.010 },
            { y: -lLegLen * 0.74, rx: (0.046 + cx) * sc, rz: (0.048 + cz) * sc, offsetZ: -0.009 },
          ],
          26,
          false,
          true,
        ),
        mats.shoeMain,
        'BasketHighCollar',
      );
      const ankleStrap = makeMesh(new THREE.TorusGeometry((0.047 + cx) * sc, 0.0072, 8, 26), mats.shoeAccent, 'BasketAnkleStrap');
      ankleStrap.rotation.x = Math.PI * 0.5;
      ankleStrap.position.set(0, -lLegLen * 0.78, -0.009);
      cSlot.add(collar, ankleStrap);
    } else if (style === 'dress_oxfords') {
      // Sleek Polished Formal Leather Oxford Dress Shoes with low stacked heel & lace bridge
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.045 + fx) * sc, rz: (0.098 + fz) * sc, offsetZ: 0.044 + foz },
            { y: -fH + 0.012, rx: (0.046 + fx) * sc, rz: (0.099 + fz) * sc, offsetZ: 0.044 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'OxfordSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.011, rx: (0.044 + fx) * sc, rz: (0.096 + fz) * sc, offsetZ: 0.044 + foz },
            { y: -fH + 0.036, rx: (0.040 + fx) * sc, rz: (0.070 + fz * 0.65) * sc, offsetZ: 0.026 + foz },
            { y: 0.004, rx: (0.036 + cx) * sc, rz: (0.038 + cz) * sc, offsetZ: -0.010 },
          ],
          26,
          true,
          true,
        ),
        mats.shoeMain,
        'OxfordUpper',
      );
      const laceBridge = makeMesh(new THREE.BoxGeometry(0.026 * sc, 0.012 * sc, 0.046 * sc), mats.shoeAccent, 'OxfordLaces');
      laceBridge.position.set(0, -fH + 0.044, 0.044 + foz);
      laceBridge.rotation.x = 0.25;
      fSlot.add(sole, upper, laceBridge);
    } else if (style === 'combat_boots') {
      // Rugged Mid-Calf Tactical Combat Boots with chunky lug sole & twin buckle straps
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.004, rx: (0.053 + fx) * sc, rz: (0.104 + fz) * sc, offsetZ: 0.043 + foz },
            { y: -fH + 0.024, rx: (0.054 + fx) * sc, rz: (0.105 + fz) * sc, offsetZ: 0.043 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'CombatLugSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.022, rx: (0.050 + fx) * sc, rz: (0.098 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.050, rx: (0.045 + fx) * sc, rz: (0.074 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: 0.012, rx: (0.040 + cx) * sc, rz: (0.042 + cz) * sc, offsetZ: -0.010 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'CombatUpper',
      );
      fSlot.add(sole, upper);

      const shaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.005, rx: (0.040 + cx) * sc, rz: (0.042 + cz) * sc, offsetZ: -0.010 },
            { y: -lLegLen * 0.42, rx: (0.049 + cx) * sc, rz: (0.052 + cz) * sc, offsetZ: -0.006 },
          ],
          26,
          false,
          true,
        ),
        mats.shoeMain,
        'CombatShaft',
      );
      cSlot.add(shaft);
      for (let b = 0; b < 2; b++) {
        const by = -lLegLen * (0.50 + b * 0.24);
        const br = (0.048 - b * 0.004 + cx) * sc;
        const bStrap = makeMesh(new THREE.TorusGeometry(br, 0.006, 8, 24), mats.shoeAccent, `CombatBuckleStrap_${b}`);
        bStrap.rotation.x = Math.PI * 0.5;
        bStrap.position.set(0, by, -0.008);
        cSlot.add(bStrap);
      }
    } else if (style === 'knee_high_boots') {
      // Stylized Tall Over-Calf / Knee-High Boots with sculpted folded collar & block heel
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.003, rx: (0.047 + fx) * sc, rz: (0.097 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.016, rx: (0.048 + fx) * sc, rz: (0.098 + fz) * sc, offsetZ: 0.042 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeAccent,
        'KneeBootSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.014, rx: (0.046 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.042, rx: (0.042 + fx) * sc, rz: (0.070 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: 0.010, rx: (0.037 + cx) * sc, rz: (0.039 + cz) * sc, offsetZ: -0.011 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'KneeBootUpper',
      );
      fSlot.add(sole, upper);

      const shaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.005, rx: (0.037 + cx) * sc, rz: (0.039 + cz) * sc, offsetZ: -0.011 },
            { y: -lLegLen * 0.45, rx: (0.046 + cx) * sc, rz: (0.049 + cz) * sc, offsetZ: -0.007 },
            { y: -lLegLen * 0.06, rx: (0.052 + cx * 1.1) * sc, rz: (0.055 + cz * 1.1) * sc, offsetZ: 0.000 },
          ],
          28,
          false,
          true,
        ),
        mats.shoeMain,
        'KneeBootShaft',
      );
      const foldCuff = makeMesh(new THREE.CylinderGeometry((0.056 + cx) * sc, (0.053 + cx) * sc, 0.048, 28), mats.shoeAccent, 'KneeBootFoldCuff');
      foldCuff.position.set(0, -lLegLen * 0.11, 0.000);
      cSlot.add(shaft, foldCuff);
    } else if (style === 'loafers_kneesocks') {
      // Classic Anime School Penny Loafers paired with Crisp Tall Knee-High Socks
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.046 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.041 + foz },
            { y: -fH + 0.013, rx: (0.047 + fx) * sc, rz: (0.096 + fz) * sc, offsetZ: 0.041 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'LoaferSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.012, rx: (0.046 + fx) * sc, rz: (0.094 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.038, rx: (0.042 + fx) * sc, rz: (0.068 + fz * 0.65) * sc, offsetZ: 0.025 + foz },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'LoaferUpper',
      );
      const saddle = makeMesh(new THREE.BoxGeometry((0.068 + fx) * sc, 0.012 * sc, 0.024 * sc), mats.shoeAccent, 'LoaferSaddle');
      saddle.position.set(0, -fH + 0.040, 0.048 + foz);
      fSlot.add(sole, upper, saddle);

      // Tall knee-high anime school socks with contrast top band
      const kneeSock = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.033 + cx) * sc, rz: (0.035 + cz) * sc, offsetZ: -0.011 },
            { y: -lLegLen * 0.50, rx: (0.042 + cx) * sc, rz: (0.044 + cz) * sc, offsetZ: -0.007 },
            { y: -lLegLen * 0.14, rx: (0.044 + cx) * sc, rz: (0.046 + cz) * sc, offsetZ: -0.002 },
          ],
          26,
          false,
          true,
        ),
        mats.shoeAccent,
        'KneeHighSock',
      );
      const sockBand = makeMesh(new THREE.TorusGeometry((0.044 + cx) * sc, 0.0048, 8, 26), mats.shoeMain, 'KneeSockBand');
      sockBand.rotation.x = Math.PI * 0.5;
      sockBand.position.set(0, -lLegLen * 0.17, -0.002);
      cSlot.add(kneeSock, sockBand);
    } else if (style === 'tactical_boots') {
      // Heavy-Duty Military Tactical Boots with reinforced lug outsole, protective toe cap & high padded collar
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.004, rx: (0.054 + fx) * sc, rz: (0.105 + fz) * sc, offsetZ: 0.044 + foz },
            { y: -fH + 0.024, rx: (0.055 + fx) * sc, rz: (0.106 + fz) * sc, offsetZ: 0.044 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'TacticalBootSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.022, rx: (0.051 + fx) * sc, rz: (0.100 + fz) * sc, offsetZ: 0.043 + foz },
            { y: -fH + 0.052, rx: (0.046 + fx) * sc, rz: (0.075 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: 0.014, rx: (0.041 + cx) * sc, rz: (0.043 + cz) * sc, offsetZ: -0.010 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'TacticalBootUpper',
      );
      const toeGuard = makeMesh(new THREE.SphereGeometry((0.045 + fx * 0.6) * sc, 16, 12), mats.shoeAccent, 'TacticalToeGuard');
      toeGuard.scale.set(1.02, 0.62, 0.92);
      toeGuard.position.set(0, -fH + 0.032, (0.102 + fz * 0.7) * sc + foz);
      fSlot.add(sole, upper, toeGuard);

      const shaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.005, rx: (0.041 + cx) * sc, rz: (0.043 + cz) * sc, offsetZ: -0.010 },
            { y: -lLegLen * 0.44, rx: (0.049 + cx) * sc, rz: (0.052 + cz) * sc, offsetZ: -0.006 },
          ],
          26,
          false,
          true,
        ),
        mats.shoeMain,
        'TacticalBootShaft',
      );
      const padCollar = makeMesh(new THREE.TorusGeometry((0.050 + cx) * sc, 0.0095, 10, 26), mats.shoeAccent, 'TacticalBootCollar');
      padCollar.rotation.x = Math.PI * 0.5;
      padCollar.position.set(0, -lLegLen * 0.45, -0.006);
      cSlot.add(shaft, padCollar);
    } else if (style === 'high_top_canvas') {
      // Classic Streetwear High-Top Canvas Sneakers with white rubber toe cap, flat vulcanized sole & ankle patch
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.002, rx: (0.049 + fx) * sc, rz: (0.100 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.020, rx: (0.050 + fx) * sc, rz: (0.101 + fz) * sc, offsetZ: 0.042 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'CanvasVulcSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.019, rx: (0.047 + fx) * sc, rz: (0.095 + fz) * sc, offsetZ: 0.040 + foz },
            { y: -fH + 0.046, rx: (0.043 + fx) * sc, rz: (0.070 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: 0.012, rx: (0.038 + cx) * sc, rz: (0.040 + cz) * sc, offsetZ: -0.010 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'CanvasUpper',
      );
      const rubberToe = makeMesh(new THREE.SphereGeometry((0.043 + fx * 0.6) * sc, 16, 12), mats.shoeAccent, 'CanvasToeCap');
      rubberToe.scale.set(1.0, 0.56, 0.85);
      rubberToe.position.set(0, -fH + 0.028, (0.099 + fz * 0.7) * sc + foz);
      fSlot.add(sole, upper, rubberToe);

      const ankleShaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.004, rx: (0.038 + cx) * sc, rz: (0.040 + cz) * sc, offsetZ: -0.010 },
            { y: -lLegLen * 0.70, rx: (0.042 + cx) * sc, rz: (0.044 + cz) * sc, offsetZ: -0.009 },
          ],
          24,
          false,
          true,
        ),
        mats.shoeMain,
        'CanvasHighAnkle',
      );
      const patch = makeMesh(new THREE.CylinderGeometry(0.012 * sc, 0.012 * sc, 0.004, 14), mats.shoeAccent, 'CanvasAnklePatch');
      patch.rotation.z = Math.PI * 0.5;
      patch.position.set(-s * (0.041 + cx) * sc, -lLegLen * 0.80, -0.009);
      cSlot.add(ankleShaft, patch);
    } else if (style === 'work_leather_boots') {
      // Classic Rugged Masculine Leather Work Boots (Timberland/Chelsea vibe) with chunky lug heel & padded collar
      const sole = makeMesh(
        createSculptedLoft(
          [
            { y: -fH - 0.004, rx: (0.052 + fx) * sc, rz: (0.102 + fz) * sc, offsetZ: 0.043 + foz },
            { y: -fH + 0.022, rx: (0.053 + fx) * sc, rz: (0.103 + fz) * sc, offsetZ: 0.043 + foz },
          ],
          26,
          true,
          true,
        ),
        mats.shoeAccent,
        'WorkBootSole',
      );
      const upper = makeMesh(
        createSculptedLoft(
          [
            { y: -fH + 0.020, rx: (0.050 + fx) * sc, rz: (0.097 + fz) * sc, offsetZ: 0.042 + foz },
            { y: -fH + 0.050, rx: (0.045 + fx) * sc, rz: (0.072 + fz * 0.7) * sc, offsetZ: 0.022 + foz },
            { y: 0.014, rx: (0.040 + cx) * sc, rz: (0.042 + cz) * sc, offsetZ: -0.010 },
          ],
          24,
          true,
          true,
        ),
        mats.shoeMain,
        'WorkBootUpper',
      );
      fSlot.add(sole, upper);

      const shaft = makeMesh(
        createSculptedLoft(
          [
            { y: -lLegLen - 0.005, rx: (0.040 + cx) * sc, rz: (0.042 + cz) * sc, offsetZ: -0.010 },
            { y: -lLegLen * 0.64, rx: (0.045 + cx) * sc, rz: (0.047 + cz) * sc, offsetZ: -0.008 },
          ],
          26,
          false,
          true,
        ),
        mats.shoeMain,
        'WorkBootShaft',
      );
      const cuff = makeMesh(new THREE.TorusGeometry((0.046 + cx) * sc, 0.010, 10, 26), mats.shoeAccent, 'WorkBootPaddedCuff');
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.set(0, -lLegLen * 0.64, -0.008);
      cSlot.add(shaft, cuff);
    }
  });
}

/**
 * Gently animates living breeze flutter on any wind-swept skirt mesh (`userData.isWindSkirt`)
 * while keeping the waist 100% locked to the hips (`flow === 0`).
 */
export function updateWindSkirts(rig: HumanoidRig, elapsed: number): void {
  const slots = [rig.slots.clothHip, rig.slots.clothTorso];
  for (const slot of slots) {
    for (const child of slot.children) {
      if (!(child instanceof THREE.Mesh) || !child.userData.isWindSkirt) continue;
      const geom = child.geometry as THREE.BufferGeometry;
      const base = geom.userData.windSkirtBase as Float32Array | undefined;
      const flows = geom.userData.windSkirtFlows as Float32Array | undefined;
      const angles = geom.userData.windSkirtAngles as Float32Array | undefined;
      if (!base || !flows || !angles) continue;

      const posAttr = geom.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const count = flows.length;
      const t = elapsed * 2.2;
      const gust = Math.sin(elapsed * 0.85) * 0.45 + 0.55; // gentle ebb & flow breeze intensity

      for (let i = 0; i < count; i++) {
        const f = flows[i];
        const i3 = i * 3;
        if (f < 0.001) {
          arr[i3] = base[i3];
          arr[i3 + 1] = base[i3 + 1];
          arr[i3 + 2] = base[i3 + 2];
          continue;
        }
        const th = angles[i];
        const f2 = f * f;
        const ripple =
          (Math.sin(th * 4 - t) * 0.0055 + Math.cos(th * 7 + t * 1.35) * 0.0028) * f2 * gust;
        const swayX = Math.sin(t * 0.65) * 0.0045 * f2;
        const swayZ = Math.cos(t * 0.52) * 0.0028 * f2;

        arr[i3] = base[i3] + Math.sin(th) * ripple + swayX;
        arr[i3 + 1] = base[i3 + 1] + ripple * 0.55 * f;
        arr[i3 + 2] = base[i3 + 2] + Math.cos(th) * ripple + swayZ;
      }
      posAttr.needsUpdate = true;
      geom.computeVertexNormals();
    }
  }
}

export function populateAllClothingModules(
  rig: HumanoidRig,
  clothing: ClothingConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  buildTopClothing(rig, clothing, mats, bodyType);
  buildBottomClothing(rig, clothing, mats, bodyType);
  buildShoes(rig, clothing, mats, bodyType);
}
