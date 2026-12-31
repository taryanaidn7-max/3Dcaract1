import * as THREE from 'three';
import { HairConfig, HairFrontStyleId } from '../types/character';
import { CharacterMaterialSet } from './materials';
import { addSheet, clearFront, skullPt } from './ref31HairSheetBuilder';
import {
  addApexShortCanopy,
  addCrownPolePatch,
  addSculptedBun,
  addUpwardConvergingBunBase,
  crownApexPt,
} from './ref32To39HairSheetBuilders';
import { addCurlyStrandCluster } from './strandClusters';

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Closed-pole snug base dome with crisp squared masculine temple hairline options.
 * Guarantees 100% solid hair coverage on top of BOTH male (y=0.280) and female (y=0.278) heads.
 */
function addClosedFadeCap(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  frontLiftY = 0.198,
  templeY = 0.132,
  napeY = 0.088,
  radBoost = 0.005,
): void {
  const latSegs = 14;
  const lonSegs = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const apexY = 0.2865;
  const apexZ = -0.013;

  for (let r = 0; r <= latSegs; r++) {
    const v = r / latSegs;
    for (let c = 0; c <= lonSegs; c++) {
      const u = c / lonSegs;
      const th = u * Math.PI * 2 - Math.PI;
      const a = Math.abs(th);
      const earArch = Math.exp(-Math.pow((a - 1.60) / 0.26, 2)) * 0.022;
      const frontT = 1 - THREE.MathUtils.smoothstep(a, 0.42, 1.32);
      const backT = THREE.MathUtils.smoothstep(a, 1.72, 2.75);
      const yRim =
        THREE.MathUtils.lerp(templeY, frontLiftY, frontT) * (1 - backT) +
        napeY * backT +
        earArch * (1 - frontT * 0.8);

      if (r === 0) {
        positions.push(0, apexY, apexZ);
      } else if (r === 1) {
        const pt = skullPt(th, 0.279, radBoost + 0.0012);
        positions.push(pt[0], apexY - 0.002, pt[2]);
      } else {
        const vv = (r - 1) / (latSegs - 1);
        const y = THREE.MathUtils.lerp(0.278, yRim, vv);
        const rad = radBoost + Math.sin(vv * Math.PI) * 0.0038 * volume;
        const pt = skullPt(th, Math.max(0.052, y), rad);
        const yLift = vv < 0.20 ? (1 - vv / 0.20) * 0.005 : 0;
        positions.push(pt[0], pt[1] + yLift, pt[2]);
      }
      uvs.push(u, 1 - v);
    }
  }

  const cols = lonSegs + 1;
  for (let r = 0; r < latSegs; r++) {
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
  mesh.name = `${prefix}_FadeCap`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  slot.add(mesh);
}

/** Smooth sculpted hair lock helper tailored for crisp stylized male/unisex blades */
function addHairLock(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  name: string,
  points: [number, number, number][],
  wBelly = 0.022,
  tBelly = 0.009,
  outDir: [number, number, number] = [0, 0.25, 0.96],
  wTip = 0.0014,
  edgePinch = 0.56,
  outerRidge = 0.20,
): void {
  addSheet(
    slot,
    mat,
    name,
    {
      points,
      wRoot: wBelly * 0.62,
      wBelly,
      wTip,
      tRoot: tBelly * 0.66,
      tBelly,
      tTip: Math.max(0.0008, wTip * 0.72),
      bellyPos: 0.38,
      tipExp: 1.28,
      outStart: outDir,
      edgePinch,
      outerRidge,
      innerFlatten: 0.58,
      lengthSegments: 22,
      radialSegments: 14,
    },
    volume,
  );
}

/** Sculpted spiral coil/ringlet tube (for R4C7 tight ringlet male crop) */
function addCoilRinglet(
  slot: THREE.Group,
  mat: THREE.Material,
  name: string,
  origin: [number, number, number],
  dir: [number, number, number],
  coilRadius: number,
  tubeRadius: number,
  turns: number,
  length: number,
): void {
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  const upRef = Math.abs(d.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const sideA = new THREE.Vector3().crossVectors(d, upRef).normalize();
  const sideB = new THREE.Vector3().crossVectors(sideA, d).normalize();
  const pts: THREE.Vector3[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * Math.PI * 2;
    const r = coilRadius * (0.72 + Math.sin(t * Math.PI) * 0.35);
    const p = new THREE.Vector3(origin[0], origin[1], origin[2])
      .addScaledVector(d, t * length)
      .addScaledVector(sideA, Math.cos(ang) * r)
      .addScaledVector(sideB, Math.sin(ang) * r);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geom = new THREE.TubeGeometry(curve, 22, tubeRadius, 8, false);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  slot.add(mesh);
}

/** Sculpted matte-clay spherical bubble curls cluster (for R4C3 bubble afro male) */
function addBoxBlockCrown(
  slot: THREE.Group,
  mat: THREE.Material,
  name: string,
  width: number,
  height: number,
  depth: number,
  yCenter: number,
  zCenter: number,
  wavyTopAmp = 0.008,
  seed = 1,
): void {
  const geom = new THREE.BoxGeometry(width, height, depth, 14, 10, 14);
  const attr = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < attr.count; i++) {
    let x = attr.getX(i);
    let y = attr.getY(i);
    let z = attr.getZ(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const nz = z / (depth * 0.5);
    // Softly round corners so block looks sculpted clay-smooth rather than rigid cube
    const corner = Math.sqrt(Math.max(0.0, nx * nx * 0.35 + ny * ny * 0.30 + nz * nz * 0.35));
    const roundPull = corner > 0.65 ? 1 - (corner - 0.65) * 0.28 : 1.0;
    x *= roundPull;
    z *= roundPull;
    if (y > 0) {
      y +=
        (Math.sin(nx * 5.6 + seed) * Math.cos(nz * 5.2 - seed * 0.7) * 0.65 +
          Math.sin((nx + nz) * 6.8 + seed * 1.4) * 0.35) *
        wavyTopAmp;
    }
    attr.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = name;
  mesh.position.set(0, yCenter, zCenter);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  slot.add(mesh);
}

// =============================================================================
// 15 NEW MALE HAIRSTYLES (#74 – #88)
// =============================================================================

/** #74 (R1C2) — Male Soft Layered Shonen Crop + Thin Arching Ahoge */
function buildRef74MaleShonenMessyCrop(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref74', 0.194, 0.120, 0.080);
  addApexShortCanopy(slot, mats.hair, v, 'Ref74_Back', {
    clearEars: true,
    sweepSign: 1,
    frontGapHalf: 0.90,
    napeDrop: -0.012,
    sideDrop: -0.008,
  });

  // Layered soft tapered anime boy fringe across forehead
  const bangs = [
    { r: -0.25, t: -0.82, y: 0.146, w: 0.022 },
    { r: -0.14, t: -0.50, y: 0.132, w: 0.024 },
    { r: 0.0, t: -0.16, y: 0.122, w: 0.025 },
    { r: 0.14, t: 0.18, y: 0.126, w: 0.024 },
    { r: 0.28, t: 0.52, y: 0.136, w: 0.023 },
    { r: 0.42, t: 0.84, y: 0.148, w: 0.021 },
  ];
  bangs.forEach((b, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref74_Bang_${idx}`,
      [
        crownApexPt(b.r, 0.012, 0.004),
        clearFront(skullPt((b.r + b.t) * 0.48, 0.236, 0.016), 0.011),
        clearFront(skullPt(b.t, b.y + 0.044, 0.017), 0.012),
        clearFront(skullPt(b.t, b.y, 0.010), 0.008),
      ],
      b.w,
      0.0085,
      [Math.sin(b.t), 0.18, Math.cos(b.t)],
      0.0012,
      0.58,
    );
  });

  // Neat tapered sideburn locks framing both temples
  ([-1, 1] as const).forEach((s) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref74_Side_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.94, 0.214, 0.010),
        skullPt(s * 1.06, 0.148, 0.012),
        skullPt(s * 1.02, 0.098, 0.008),
      ],
      0.016,
      0.006,
      [s * 0.88, 0.08, 0.46],
      0.0010,
    );
  });

  // Cute thin arching ahoge sprout on top crown
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref74_Ahoge',
    [
      crownApexPt(0.05, 0.006, 0.002),
      [0.014, 0.318, 0.016],
      [0.046, 0.332, 0.024],
      [0.068, 0.304, 0.022],
    ],
    0.0065,
    0.0032,
    [0.12, 0.4, 0.9],
    0.0007,
    0.72,
  );
}

/** #75 (R1C5) — Male Wild Spiky Layered Shonen Hero */
function buildRef75MaleWildSpikyShaggy(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref75', 0.194, 0.118, 0.068);
  addApexShortCanopy(slot, mats.hair, v, 'Ref75_Back', {
    clearEars: false,
    sweepSign: 1,
    frontGapHalf: 0.88,
    napeDrop: -0.024,
    sideDrop: -0.014,
  });

  // Dynamic jagged forehead spikes
  const frontSpikes = [
    { r: -0.18, t: -0.78, y: 0.124, w: 0.022 },
    { r: -0.12, t: -0.44, y: 0.114, w: 0.023 },
    { r: 0.02, t: -0.08, y: 0.120, w: 0.022 },
    { r: 0.10, t: 0.28, y: 0.116, w: 0.023 },
    { r: 0.24, t: 0.68, y: 0.128, w: 0.022 },
  ];
  frontSpikes.forEach((b, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref75_FrontSpike_${idx}`,
      [
        crownApexPt(b.r, 0.012, 0.006),
        clearFront(skullPt((b.r + b.t) * 0.45, 0.236, 0.018), 0.012),
        clearFront(skullPt(b.t, b.y + 0.044, 0.020), 0.013),
        clearFront(skullPt(b.t + (idx % 2 === 0 ? -0.08 : 0.08), b.y, 0.018), 0.010),
      ],
      b.w,
      0.009,
      [Math.sin(b.t), 0.16, Math.cos(b.t)],
      0.0010,
      0.72,
      0.28,
    );
  });

  // Bursting radial shonen side & crown flare spikes
  for (let i = 0; i < 12; i++) {
    const th = wrapAngle((i / 12) * Math.PI * 2);
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const lift = i % 2 === 0 ? 0.048 : 0.024;
    const outR = i % 2 === 0 ? 0.068 : 0.052;
    const pBase = skullPt(th, 0.214 + (i % 3) * 0.016, 0.008);
    const pMid = skullPt(th, 0.198 + lift * 0.7, 0.036);
    const pTip: [number, number, number] = [
      pBase[0] + sinT * outR,
      0.166 + lift * 1.15 - Math.abs(cosT) * 0.014,
      pBase[2] + cosT * outR * 0.85,
    ];
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref75_Flare_${i}`,
      [crownApexPt(th, 0.012, 0.008), pBase, pMid, pTip],
      0.024,
      0.009,
      [sinT, 0.42, cosT],
      0.0010,
      0.74,
      0.28,
    );
  }
}

/** #76 (R1C7) — Male Chunky Sculpted Two-Block Side Bangs */
function buildRef76MaleChunkySideBangs(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref76', 0.200, 0.126, 0.088);
  addApexShortCanopy(slot, mats.hair, v, 'Ref76_Back', {
    clearEars: true,
    sweepSign: -1,
    frontGapHalf: 0.88,
    napeDrop: -0.004,
    sideDrop: 0.008,
  });

  // Chunky stylized sculpted side-part locks
  const chunks = [
    { r: -0.35, t: -0.82, y: 0.156, w: 0.026, thk: 0.012 },
    { r: -0.18, t: -0.46, y: 0.136, w: 0.030, thk: 0.014 },
    { r: 0.16, t: 0.06, y: 0.146, w: 0.032, thk: 0.015 },
    { r: 0.28, t: 0.50, y: 0.140, w: 0.030, thk: 0.014 },
    { r: 0.46, t: 0.86, y: 0.156, w: 0.024, thk: 0.012 },
  ];
  chunks.forEach((b, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref76_Chunk_${idx}`,
      [
        crownApexPt(b.r, 0.012, 0.010),
        clearFront(skullPt((b.r + b.t) * 0.5, 0.238, 0.018), 0.012),
        clearFront(skullPt(b.t, b.y + 0.044, 0.020), 0.014),
        clearFront(skullPt(b.t + (idx < 2 ? -0.08 : 0.08), b.y, 0.011), 0.009),
      ],
      b.w,
      b.thk,
      [Math.sin(b.t), 0.18, Math.cos(b.t)],
      0.0018,
      0.40,
      0.16,
    );
  });
  // Playful little crown ahoge notch
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref76_CrownTuft',
    [
      crownApexPt(0.0, 0.008, 0.008),
      [-0.008, 0.308, 0.008],
      [-0.016, 0.318, -0.004],
    ],
    0.009,
    0.005,
    [0, 0.35, 0.94],
    0.0010,
    0.58,
  );
}

/** #77 (R1C8) — Male Textured Slicked-Back Pomp */
function buildRef77MaleSlickBackTextured(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref77', 0.214, 0.126, 0.086, 0.006);

  // Swept-back sculpted ribbed volume cresting smoothly from front hairline across crown
  const lanes = [-0.66, -0.44, -0.22, 0.0, 0.22, 0.44, 0.66];
  lanes.forEach((th, idx) => {
    const centerLift = Math.cos(th * 1.4) * 0.022;
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref77_Ridge_${idx}`,
      [
        clearFront(skullPt(th, 0.212, 0.008), 0.008),
        clearFront(skullPt(th * 0.92, 0.256 + centerLift * 0.35, 0.016), 0.012),
        [Math.sin(th) * 0.068, 0.292 + centerLift, -0.008],
        [Math.sin(th) * 0.078, 0.268 + centerLift * 0.5, -0.086],
        [Math.sin(th) * 0.066, 0.194, -0.132],
      ],
      0.022,
      0.012,
      [Math.sin(th) * 0.4, 0.85, 0.32],
      0.006,
      0.42,
      0.28,
    );
  });

  // Slick tapered combed-back temple sweeps
  ([-1, 1] as const).forEach((s) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref77_SideSweep_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.88, 0.200, 0.007),
        skullPt(s * 1.38, 0.194, 0.009),
        skullPt(s * 2.02, 0.168, 0.008),
        skullPt(s * 2.65, 0.128, 0.006),
      ],
      0.028,
      0.008,
      [s * 0.94, 0.20, 0.26],
      0.004,
      0.45,
      0.24,
    );
  });
}

/** #78 (R1C9) — Male Half-Back Swept Mullet & Single Tendril */
function buildRef78MaleHalfbackMullet(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref78', 0.214, 0.120, 0.062, 0.006);

  // Swept-back upper half-crown ridges
  [-0.52, -0.26, 0.0, 0.26, 0.52].forEach((th, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref78_BackSweep_${idx}`,
      [
        clearFront(skullPt(th, 0.214, 0.009), 0.008),
        clearFront(skullPt(th * 0.88, 0.264, 0.016), 0.012),
        [Math.sin(th) * 0.072, 0.294, -0.018],
        [Math.sin(th) * 0.076, 0.236, -0.106],
      ],
      0.028,
      0.012,
      [Math.sin(th) * 0.35, 0.88, 0.30],
      0.008,
      0.42,
      0.20,
    );
  });

  // Flowing flared mid-neck mullet tail draping behind both ears
  const tailAngles = [-2.05, -2.35, -2.65, -2.95, 2.95, 2.65, 2.35, 2.05];
  tailAngles.forEach((th, idx) => {
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const pTop = skullPt(th, 0.188, 0.012);
    const pMid = skullPt(th, 0.098, 0.018);
    const pTip: [number, number, number] = [
      sinT * 0.138,
      0.008 + Math.abs(sinT) * 0.018,
      -0.018 + cosT * 0.128,
    ];
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref78_Mullet_${idx}`,
      [pTop, pMid, pTip],
      0.032,
      0.014,
      [sinT, 0.10, cosT],
      0.006,
      0.38,
      0.16,
    );
  });

  // Signature single delicate temple tendril over viewer's left brow (-X)
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref78_Tendril',
    [
      clearFront(skullPt(-0.62, 0.218, 0.010), 0.008),
      clearFront(skullPt(-0.88, 0.172, 0.014), 0.010),
      [-0.104, 0.112, 0.068],
    ],
    0.008,
    0.004,
    [-0.62, 0.12, 0.78],
    0.0007,
    0.66,
  );
}

/** #79 (R1C10) — Male Sharp Swept Quiff Undercut Fade */
function buildRef79MaleSharpQuiffFade(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hairUndercut, v, 'Ref79_Fade', 0.216, 0.130, 0.092, 0.003);
  // Dark solid crown seal right under quiff ridges
  addCrownPolePatch(slot, mats.hair, 'Ref79_Crown');

  // Crisp sharply combed-up quiff wave ridges sweeping backward
  [-0.48, -0.24, 0.0, 0.24, 0.48].forEach((th, idx) => {
    const crest = Math.cos(th * 1.6) * 0.028;
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref79_Quiff_${idx}`,
      [
        clearFront(skullPt(th, 0.212, 0.012), 0.010),
        clearFront(skullPt(th * 0.85, 0.268 + crest * 0.55, 0.028), 0.016),
        [Math.sin(th) * 0.056, 0.312 + crest, 0.018],
        [Math.sin(th) * 0.062, 0.292 + crest * 0.6, -0.068],
        [Math.sin(th) * 0.058, 0.246, -0.112],
      ],
      0.022,
      0.014,
      [Math.sin(th) * 0.3, 0.88, 0.38],
      0.006,
      0.56,
      0.34,
    );
  });
}

/** #80 (R2C10) — Male Classic Center-Part Feathered Curtain */
function buildRef80MaleMiddlePartFeathered(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref80', 0.200, 0.116, 0.072);
  addApexShortCanopy(slot, mats.hair, v, 'Ref80_Back', {
    clearEars: true,
    sweepSign: 0,
    frontGapHalf: 0.72,
    napeDrop: -0.010,
    sideDrop: -0.008,
  });

  // Balanced plush K-pop / anime middle-part curtain locks framing both brows
  ([-1, 1] as const).forEach((s) => {
    const specs = [
      { th0: 0.06, th1: 0.38, yEnd: 0.146, w: 0.026, thk: 0.012 },
      { th0: 0.14, th1: 0.68, yEnd: 0.128, w: 0.028, thk: 0.013 },
      { th0: 0.28, th1: 0.96, yEnd: 0.116, w: 0.024, thk: 0.011 },
    ];
    specs.forEach((b, idx) => {
      addHairLock(
        slot,
        mats.hair,
        v,
        `Ref80_Curtain_${s > 0 ? 'R' : 'L'}_${idx}`,
        [
          crownApexPt(s * b.th0, 0.012, 0.006),
          clearFront(skullPt(s * ((b.th0 + b.th1) * 0.52), 0.238, 0.018), 0.012),
          clearFront(skullPt(s * b.th1, b.yEnd + 0.046, 0.019), 0.013),
          skullPt(s * (b.th1 + 0.08), b.yEnd, 0.012),
        ],
        b.w,
        b.thk,
        [Math.sin(s * b.th1), 0.18, Math.cos(s * b.th1)],
        0.0018,
        0.48,
        0.20,
      );
    });
  });
}

/** #81 (R4C2) — Male Windswept Asymmetric Flame Crop */
function buildRef81MaleWindsweptFlameCrop(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref81', 0.200, 0.122, 0.078);
  addApexShortCanopy(slot, mats.hair, v, 'Ref81_Back', {
    clearEars: true,
    sweepSign: 1,
    frontGapHalf: 0.85,
    napeDrop: -0.012,
    sideDrop: -0.006,
  });

  // Dramatic swept flame crest curving upward and diagonally right (+X)
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref81_FlameCrestMain',
    [
      clearFront(skullPt(-0.34, 0.224, 0.012), 0.010),
      clearFront(skullPt(-0.18, 0.278, 0.026), 0.016),
      [0.016, 0.336, 0.030],
      [0.068, 0.352, 0.008],
      [0.098, 0.326, -0.018],
    ],
    0.036,
    0.018,
    [0.12, 0.55, 0.82],
    0.0018,
    0.58,
    0.26,
  );
  // Thick curved side bangs sweeping across brow to left (-X)
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref81_SweepBang',
    [
      clearFront(skullPt(0.32, 0.236, 0.014), 0.010),
      clearFront(skullPt(-0.08, 0.194, 0.022), 0.014),
      clearFront(skullPt(-0.56, 0.158, 0.020), 0.012),
      skullPt(-0.96, 0.128, 0.014),
    ],
    0.038,
    0.016,
    [-0.32, 0.22, 0.92],
    0.0020,
    0.44,
    0.18,
  );
}

/** #82 (R4C3) — Male Layered Curly Crown Crop (stacked hair strands, zero spheres) */
function buildRef82MaleBubbleAfroPuff(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hairUndercut, v, 'Ref82_Fade', 0.210, 0.130, 0.094, 0.003);
  addCrownPolePatch(slot, mats.hair, 'Ref82_Crown');

  // Foundation ring of overlapping upward-curled crown strands sealing the fade-to-crown transition
  const baseLocks = 14;
  for (let i = 0; i < baseLocks; i++) {
    const th = wrapAngle((i / baseLocks) * Math.PI * 2);
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const yEdge = Math.abs(th) < 1.0 ? 0.204 : 0.194;
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref82_BaseLock_${i}`,
      [
        skullPt(th, yEdge, 0.006),
        skullPt(th + 0.06, yEdge + 0.046, 0.022),
        [sinT * 0.068, 0.292, -0.014 + cosT * 0.072],
        crownApexPt(th + 0.14, 0.018, 0.010),
      ],
      0.024,
      0.010,
      [sinT, 0.45, cosT],
      0.003,
      0.50,
      0.20,
    );
  }

  // Multi-tier stacked layers of curly hair strand clusters covering the afro crown
  const clusters: Array<{ c: [number, number, number]; n: [number, number, number]; r: number }> = [
    // Lower brow & temple fringe curl layer
    { c: [0.0, 0.216, 0.088], n: [0.0, 0.35, 0.94], r: 0.036 },
    { c: [-0.052, 0.222, 0.076], n: [-0.46, 0.38, 0.80], r: 0.036 },
    { c: [0.052, 0.222, 0.076], n: [0.46, 0.38, 0.80], r: 0.036 },
    { c: [-0.092, 0.214, 0.034], n: [-0.84, 0.35, 0.42], r: 0.036 },
    { c: [0.092, 0.214, 0.034], n: [0.84, 0.35, 0.42], r: 0.036 },
    { c: [-0.096, 0.202, -0.030], n: [-0.90, 0.32, -0.28], r: 0.036 },
    { c: [0.096, 0.202, -0.030], n: [0.90, 0.32, -0.28], r: 0.036 },
    { c: [-0.068, 0.212, -0.082], n: [-0.55, 0.36, -0.75], r: 0.038 },
    { c: [0.068, 0.212, -0.082], n: [0.55, 0.36, -0.75], r: 0.038 },
    { c: [0.0, 0.218, -0.098], n: [0.0, 0.38, -0.92], r: 0.040 },
    // Mid crown stacked curl tier
    { c: [-0.026, 0.264, 0.064], n: [-0.24, 0.64, 0.72], r: 0.042 },
    { c: [0.028, 0.264, 0.064], n: [0.24, 0.64, 0.72], r: 0.042 },
    { c: [-0.072, 0.258, 0.034], n: [-0.66, 0.62, 0.42], r: 0.040 },
    { c: [0.072, 0.258, 0.034], n: [0.66, 0.62, 0.42], r: 0.040 },
    { c: [-0.082, 0.252, -0.028], n: [-0.74, 0.62, -0.26], r: 0.040 },
    { c: [0.082, 0.252, -0.028], n: [0.74, 0.62, -0.26], r: 0.040 },
    { c: [-0.052, 0.258, -0.072], n: [-0.46, 0.62, -0.64], r: 0.040 },
    { c: [0.052, 0.258, -0.072], n: [0.46, 0.62, -0.64], r: 0.040 },
    { c: [0.0, 0.262, -0.086], n: [0.0, 0.62, -0.78], r: 0.042 },
    // Top apex curly crown layer
    { c: [0.0, 0.292, 0.014], n: [0.0, 0.96, 0.28], r: 0.044 },
    { c: [-0.044, 0.286, 0.008], n: [-0.40, 0.90, 0.16], r: 0.040 },
    { c: [0.044, 0.286, 0.008], n: [0.40, 0.90, 0.16], r: 0.040 },
    { c: [0.0, 0.288, -0.042], n: [0.0, 0.92, -0.38], r: 0.044 },
  ];

  clusters.forEach((cl, idx) => {
    addCurlyStrandCluster(slot, mats.hair, {
      center: cl.c,
      normal: cl.n,
      flowDir: [0, 0.2, 1],
      radius: cl.r,
      strandCount: 5,
      strandWidth: 0.0046,
      strandThick: 0.0022,
      volume: v,
      seed: idx * 1.73 + 2.1,
      namePrefix: `Ref82_CurlLayer_${idx}`,
    });
  });
}

/** #83 (R4C4) — Male Retro Boy Crop & Curved Sideburn Curls */
function buildRef83MaleRetroCowlickCrop(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref83', 0.196, 0.118, 0.076, 0.012);

  // Smooth rounded bowl cap brow crest
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref83_BrowRoll',
    [
      skullPt(-1.12, 0.172, 0.016),
      clearFront(skullPt(-0.56, 0.196, 0.022), 0.014),
      clearFront(skullPt(0.0, 0.204, 0.024), 0.015),
      clearFront(skullPt(0.56, 0.196, 0.022), 0.014),
      skullPt(1.12, 0.172, 0.016),
    ],
    0.034,
    0.018,
    [0, 0.25, 0.96],
    0.016,
    0.26,
    0.08,
  );
  // Cute vintage cowlick tuft on top
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref83_Cowlick',
    [
      [0.0, 0.284, 0.008],
      [-0.014, 0.308, 0.022],
      [-0.028, 0.312, 0.036],
    ],
    0.014,
    0.008,
    [0, 0.45, 0.89],
    0.0020,
    0.45,
  );
  // Tiny notched curved sideburn flicks near both ears
  ([-1, 1] as const).forEach((s) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref83_SideCurl_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 1.18, 0.168, 0.016),
        skullPt(s * 1.24, 0.132, 0.018),
        [s * 0.118, 0.114, 0.044],
      ],
      0.012,
      0.006,
      [s * 0.9, 0.08, 0.42],
      0.0014,
      0.52,
    );
  });
}

/** #84 (R4C5) — Male Spiky Side-Fade Crest */
function buildRef84MaleSpikyFadeCrest(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hairUndercut, v, 'Ref84_Fade', 0.208, 0.132, 0.094, 0.003);
  addCrownPolePatch(slot, mats.hair, 'Ref84_Crown');

  // Sculpted tall athletic box-crest top
  addBoxBlockCrown(slot, mats.hair, 'Ref84_TopBlock', 0.172, 0.072, 0.188, 0.258, -0.004, 0.012, 3);

  // Sharp spiky upward & outward flare tips crowning the front & temples
  const spikes: Array<[[number, number, number], [number, number, number], [number, number, number]]> = [
    [[-0.072, 0.238, 0.056], [-0.094, 0.288, 0.068], [-0.106, 0.326, 0.076]],
    [[-0.028, 0.244, 0.072], [-0.036, 0.296, 0.084], [-0.042, 0.332, 0.086]],
    [[0.026, 0.248, 0.068], [0.038, 0.298, 0.074], [0.048, 0.330, 0.070]],
    [[0.072, 0.240, 0.048], [0.094, 0.284, 0.050], [0.108, 0.312, 0.044]],
  ];
  spikes.forEach((pts, idx) => {
    addHairLock(slot, mats.hair, v, `Ref84_Spike_${idx}`, pts, 0.020, 0.011, [0, 0.38, 0.92], 0.0014, 0.66, 0.30);
  });
}

/** #85 (R4C6) — Male Clean Box Pompadour / Flat-Top */
function buildRef85MaleCleanPompadourBox(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hairUndercut, v, 'Ref85_Fade', 0.204, 0.132, 0.096, 0.003);
  addCrownPolePatch(slot, mats.hair, 'Ref85_Crown');

  // Crisp classic barbershop flat-top box silhouette
  addBoxBlockCrown(slot, mats.hair, 'Ref85_FlatTop', 0.178, 0.076, 0.202, 0.258, -0.002, 0.003, 7);
  // Subtle rounded forehead pomp lip
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref85_FrontLip',
    [
      clearFront(skullPt(-0.62, 0.222, 0.014), 0.012),
      clearFront(skullPt(0.0, 0.236, 0.024), 0.016),
      clearFront(skullPt(0.62, 0.222, 0.014), 0.012),
    ],
    0.032,
    0.016,
    [0, 0.35, 0.94],
    0.018,
    0.26,
    0.10,
  );
}

/** #86 (R4C7) — Male Tight Ringlet Coil-Curl Top Crop */
function buildRef86MaleRingletCurlTop(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hairUndercut, v, 'Ref86_Fade', 0.204, 0.132, 0.094, 0.003);
  addCrownPolePatch(slot, mats.hair, 'Ref86_Crown');

  // Dense crown of genuine tight helical ringlet coils tumbling forward across brow
  const coils: Array<{ o: [number, number, number]; d: [number, number, number]; l: number }> = [
    { o: [-0.068, 0.264, 0.032], d: [-0.4, 0.2, 0.9], l: 0.064 },
    { o: [-0.030, 0.278, 0.044], d: [-0.15, 0.15, 0.98], l: 0.070 },
    { o: [0.016, 0.280, 0.046], d: [0.1, 0.15, 0.98], l: 0.072 },
    { o: [0.062, 0.266, 0.034], d: [0.35, 0.2, 0.92], l: 0.064 },
    { o: [-0.084, 0.252, -0.018], d: [-0.85, 0.4, 0.3], l: 0.056 },
    { o: [0.084, 0.252, -0.018], d: [0.85, 0.4, 0.3], l: 0.056 },
    { o: [-0.044, 0.284, -0.014], d: [-0.3, 0.9, 0.3], l: 0.054 },
    { o: [0.004, 0.286, -0.012], d: [0.0, 0.92, 0.38], l: 0.058 },
    { o: [0.048, 0.284, -0.014], d: [0.3, 0.9, 0.3], l: 0.054 },
    { o: [-0.052, 0.274, -0.058], d: [-0.35, 0.65, -0.65], l: 0.058 },
    { o: [0.0, 0.278, -0.064], d: [0.0, 0.65, -0.75], l: 0.058 },
    { o: [0.052, 0.274, -0.058], d: [0.35, 0.65, -0.65], l: 0.058 },
    { o: [-0.068, 0.242, -0.078], d: [-0.45, 0.35, -0.82], l: 0.050 },
    { o: [0.068, 0.242, -0.078], d: [0.45, 0.35, -0.82], l: 0.050 },
  ];
  coils.forEach((c, idx) => {
    addCoilRinglet(slot, mats.hair, `Ref86_Coil_${idx}`, c.o, c.d, 0.014, 0.0068 * (0.9 + v * 0.1), 1.85, c.l);
  });
}

/** #87 (R4C8) — Male Textured Curly Box Fade (stacked layers of hair strands, zero spheres) */
function buildRef87MaleCurlyBoxFade(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hairUndercut, v, 'Ref87_Fade', 0.202, 0.132, 0.094, 0.003);
  addCrownPolePatch(slot, mats.hair, 'Ref87_Crown');

  // Outer perimeter wall of upright layered hair strands forming the flat-top box contour
  const wallLocks = 16;
  for (let i = 0; i < wallLocks; i++) {
    const th = wrapAngle((i / wallLocks) * Math.PI * 2);
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const yBase = Math.abs(th) < 1.0 ? 0.202 : 0.192;
    const xTop = THREE.MathUtils.clamp(sinT * 0.088, -0.076, 0.076);
    const zTop = THREE.MathUtils.clamp(cosT * 0.092 - 0.006, -0.084, 0.076);
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref87_BoxStrand_${i}`,
      [
        skullPt(th, yBase, 0.006),
        [sinT * 0.096, yBase + 0.044, -0.010 + cosT * 0.100],
        [xTop * 1.04, 0.284, zTop * 1.04],
        [xTop * 0.45, 0.294, zTop * 0.45 - 0.004],
      ],
      0.022,
      0.010,
      [sinT, 0.35, cosT],
      0.004,
      0.48,
      0.20,
    );
  }

  // Stacked front & top plateau layers of curly hair strand clusters
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const u = col / 4 - 0.5;
      const w = row / 2 - 0.5;
      const cx = u * 0.132;
      const cz = w * 0.132 - 0.004;
      const cy = 0.292 + (row === 1 ? 0.008 : 0.0);
      addCurlyStrandCluster(slot, mats.hair, {
        center: [cx, cy, cz],
        normal: [u * 0.35, 0.94, w * 0.35],
        flowDir: [0, 0.25, 1],
        radius: 0.036,
        strandCount: 5,
        strandWidth: 0.0046,
        strandThick: 0.0022,
        volume: v,
        seed: (row * 5 + col) * 2.13 + 0.9,
        namePrefix: `Ref87_TopCurl_${row}_${col}`,
      });
    }
  }

  // Front brow & side temple layered curly fringe clusters framing the squared hairline
  const rimClusters: Array<{ c: [number, number, number]; n: [number, number, number] }> = [
    { c: [-0.062, 0.244, 0.066], n: [-0.45, 0.35, 0.82] },
    { c: [-0.022, 0.246, 0.080], n: [-0.15, 0.35, 0.92] },
    { c: [0.022, 0.246, 0.080], n: [0.15, 0.35, 0.92] },
    { c: [0.062, 0.244, 0.066], n: [0.45, 0.35, 0.82] },
    { c: [-0.084, 0.246, 0.006], n: [-0.90, 0.38, 0.18] },
    { c: [0.084, 0.246, 0.006], n: [0.90, 0.38, 0.18] },
  ];
  rimClusters.forEach((rc, idx) => {
    addCurlyStrandCluster(slot, mats.hair, {
      center: rc.c,
      normal: rc.n,
      flowDir: [0, 0.3, 1],
      radius: 0.033,
      strandCount: 4,
      strandWidth: 0.0044,
      strandThick: 0.0021,
      volume: v,
      seed: idx * 3.17 + 4.2,
      namePrefix: `Ref87_RimCurl_${idx}`,
    });
  });
}

/** #88 (R5C2) — Male Messy Textured Spiky Short */
function buildRef88MaleMessySpikyTuft(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref88', 0.200, 0.120, 0.082);
  addApexShortCanopy(slot, mats.hair, v, 'Ref88_Back', {
    clearEars: true,
    sweepSign: 1,
    frontGapHalf: 0.88,
    napeDrop: -0.008,
    sideDrop: -0.004,
  });

  // Layered spiky forward-swept textured fringe tufts
  const spikes = [-0.68, -0.44, -0.20, 0.04, 0.28, 0.52, 0.74];
  spikes.forEach((th, idx) => {
    const h = 0.156 + (idx % 2) * 0.014;
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref88_Spike_${idx}`,
      [
        crownApexPt(th * 0.6, 0.010, 0.006),
        clearFront(skullPt(th * 0.85, 0.254, 0.018), 0.012),
        clearFront(skullPt(th, h + 0.046, 0.026), 0.016),
        clearFront(skullPt(th + 0.05, h, 0.022), 0.013),
      ],
      0.018,
      0.008,
      [Math.sin(th), 0.26, Math.cos(th)],
      0.0010,
      0.70,
      0.30,
    );
  });
}

// =============================================================================
// 6 BONUS DISTINCT STYLES (#89 – #94)
// =============================================================================

/** #89 (R2C3) — Scallop Bangs Wavy Lob */
function buildRef89SoftScallopWavyLob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref89', 0.194, 0.098, 0.052);

  // Scalloped rounded vertical-ridge bangs across brow
  [-0.64, -0.40, -0.14, 0.14, 0.40, 0.64].forEach((th, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref89_Bang_${idx}`,
      [
        crownApexPt(th * 0.5, 0.010, 0.006),
        clearFront(skullPt(th * 0.86, 0.232, 0.016), 0.012),
        clearFront(skullPt(th, 0.158, 0.018), 0.012),
      ],
      0.022,
      0.012,
      [Math.sin(th), 0.22, Math.cos(th)],
      0.006,
      0.34,
      0.16,
    );
  });

  // Bouncy outward-flared wavy shoulder-length lob
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    const th = wrapAngle(0.76 + u * (Math.PI * 2 - 1.52));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref89_Lob_${i}`,
      [
        crownApexPt(th, 0.010, 0.004),
        skullPt(th, 0.214, 0.016),
        skullPt(th, 0.112, 0.028),
        [sinT * 0.172, 0.014, -0.018 + cosT * 0.156],
      ],
      0.036,
      0.018,
      [sinT, 0.10, cosT],
      0.010,
      0.32,
      0.12,
    );
  }
}

/** #90 (R3C2) — Retro Thick Side-Flip Lob */
function buildRef90RetroFlipLob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref90', 0.200, 0.098, 0.052);
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref90_SideFlip',
    [
      crownApexPt(0.18, 0.012, 0.012),
      clearFront(skullPt(-0.18, 0.236, 0.026), 0.016),
      clearFront(skullPt(-0.74, 0.184, 0.028), 0.018),
      [-0.146, 0.088, 0.044],
      [-0.132, 0.012, 0.026],
    ],
    0.052,
    0.024,
    [-0.45, 0.22, 0.86],
    0.018,
    0.28,
    0.08,
  );
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    const th = wrapAngle(0.76 + u * (Math.PI * 2 - 1.52));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref90_Body_${i}`,
      [
        crownApexPt(th, 0.010, 0.008),
        skullPt(th, 0.204, 0.020),
        skullPt(th, 0.104, 0.026),
        [sinT * 0.134, 0.006, -0.018 + cosT * 0.132],
      ],
      0.042,
      0.020,
      [sinT, 0.10, cosT],
      0.016,
      0.26,
      0.06,
    );
  }
}

/** #91 (R3C3) — Fluffy Bell Bob & Puff Fringe */
function buildRef91FluffyBellBob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref91', 0.194, 0.098, 0.056);
  addHairLock(
    slot,
    mats.hair,
    v,
    'Ref91_PuffFringe',
    [
      clearFront(skullPt(-0.62, 0.208, 0.016), 0.012),
      clearFront(skullPt(0.0, 0.214, 0.026), 0.016),
      clearFront(skullPt(0.62, 0.208, 0.016), 0.012),
    ],
    0.042,
    0.020,
    [0, 0.26, 0.96],
    0.020,
    0.26,
    0.08,
  );
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    const th = wrapAngle(0.76 + u * (Math.PI * 2 - 1.52));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref91_Bell_${i}`,
      [
        crownApexPt(th, 0.010, 0.006),
        skullPt(th, 0.200, 0.018),
        [sinT * 0.146, 0.096, -0.016 + cosT * 0.138],
        [sinT * 0.168, 0.020, -0.016 + cosT * 0.152],
      ],
      0.040,
      0.019,
      [sinT, 0.08, cosT],
      0.018,
      0.24,
      0.06,
    );
  }
}

/** #92 (R3C6) — Layered Wolf Shag Short Bob */
function buildRef92LayeredWolfShag(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref92', 0.194, 0.106, 0.056);
  addApexShortCanopy(slot, mats.hair, v, 'Ref92_Back', {
    clearEars: false,
    sweepSign: 1,
    frontGapHalf: 0.78,
    napeDrop: -0.028,
    sideDrop: -0.020,
  });
  [-0.56, -0.28, 0.0, 0.28, 0.56, 0.82].forEach((th, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref92_Feather_${idx}`,
      [
        crownApexPt(th * 0.55, 0.010, 0.004),
        clearFront(skullPt(th * 0.85, 0.214, 0.014), 0.010),
        skullPt(th + 0.10, 0.126, 0.018),
        [Math.sin(th + 0.12) * 0.118, 0.048, -0.012 + Math.cos(th + 0.12) * 0.108],
      ],
      0.024,
      0.008,
      [Math.sin(th), 0.12, Math.cos(th)],
      0.0010,
      0.66,
      0.24,
    );
  });
}

/** #93 (R3C8) — Voluminous Layered High Ponytail */
function buildRef93HighPonyLayeredBangs(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const ponyOrigin: [number, number, number] = [0.0, 0.264, -0.106];
  addClosedFadeCap(slot, mats.hair, v, 'Ref93', 0.196, 0.110, 0.082);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref93_Up', ponyOrigin, true);

  // Full layered feathered bangs
  [-0.64, -0.36, -0.08, 0.20, 0.50].forEach((th, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref93_Bang_${idx}`,
      [
        crownApexPt(th * 0.5, 0.010, 0.004),
        clearFront(skullPt(th * 0.85, 0.228, 0.014), 0.010),
        clearFront(skullPt(th, 0.136, 0.014), 0.010),
      ],
      0.022,
      0.007,
      [Math.sin(th), 0.16, Math.cos(th)],
      0.0012,
      0.62,
      0.22,
    );
  });
  // Lush layered billowing ponytail behind crown
  [-0.028, -0.014, 0.0, 0.014, 0.028].forEach((ox, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref93_PonyStrand_${idx}`,
      [
        ponyOrigin,
        [ox * 1.4, 0.308, -0.158],
        [ox * 2.1, 0.214, -0.208],
        [ox * 2.4, 0.086, -0.204],
        [ox * 1.8, -0.044, -0.184],
      ],
      0.036,
      0.018,
      [ox * 8, 0.26, -0.96],
      0.0018,
      0.48,
      0.20,
    );
  });
}

/** #94 (R4C9) — Double Space Buns & Blunt Fringe */
function buildRef94DoubleSpaceBunsBlunt(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addClosedFadeCap(slot, mats.hair, v, 'Ref94', 0.194, 0.114, 0.072);

  // Cute straight rounded blunt fringe across forehead
  [-0.56, -0.34, -0.12, 0.12, 0.34, 0.56].forEach((th, idx) => {
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref94_Blunt_${idx}`,
      [
        crownApexPt(th * 0.5, 0.008, 0.004),
        clearFront(skullPt(th * 0.85, 0.232, 0.013), 0.010),
        clearFront(skullPt(th, 0.160, 0.011), 0.009),
      ],
      0.020,
      0.008,
      [Math.sin(th), 0.20, Math.cos(th)],
      0.012,
      0.34,
      0.10,
    );
  });

  // Two plump symmetrical sculpted odango space buns on upper crown sides
  ([-1, 1] as const).forEach((s) => {
    addSculptedBun(slot, mats.hair, v, `Ref94_SpaceBun_${s > 0 ? 'R' : 'L'}`, [s * 0.108, 0.262, -0.024], 0.056, 0.058, 0.054, false);
    addHairLock(
      slot,
      mats.hair,
      v,
      `Ref94_Cheek_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.90, 0.204, 0.010),
        skullPt(s * 0.96, 0.130, 0.012),
        [s * 0.098, 0.068, 0.052],
      ],
      0.014,
      0.006,
      [s * 0.82, 0.08, 0.56],
      0.0010,
    );
  });
}

// =============================================================================
// DISPATCHER & SELF-CONTAINED CHECK
// =============================================================================

export function isRef74To94Hair(style: HairFrontStyleId): boolean {
  return (
    style.startsWith('ref_74_') ||
    style.startsWith('ref_75_') ||
    style.startsWith('ref_76_') ||
    style.startsWith('ref_77_') ||
    style.startsWith('ref_78_') ||
    style.startsWith('ref_79_') ||
    style.startsWith('ref_8') ||
    style.startsWith('ref_9')
  );
}

export function buildRef74To94FrontHair(
  slot: THREE.Group,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): boolean {
  switch (hair.frontStyle) {
    case 'ref_74_male_shonen_messy_crop':
      buildRef74MaleShonenMessyCrop(slot, hair, mats);
      return true;
    case 'ref_75_male_wild_spiky_shaggy':
      buildRef75MaleWildSpikyShaggy(slot, hair, mats);
      return true;
    case 'ref_76_male_chunky_side_bangs':
      buildRef76MaleChunkySideBangs(slot, hair, mats);
      return true;
    case 'ref_77_male_slick_back_textured':
      buildRef77MaleSlickBackTextured(slot, hair, mats);
      return true;
    case 'ref_78_male_halfback_mullet':
      buildRef78MaleHalfbackMullet(slot, hair, mats);
      return true;
    case 'ref_79_male_sharp_quiff_fade':
      buildRef79MaleSharpQuiffFade(slot, hair, mats);
      return true;
    case 'ref_80_male_middle_part_feathered':
      buildRef80MaleMiddlePartFeathered(slot, hair, mats);
      return true;
    case 'ref_81_male_windswept_flame_crop':
      buildRef81MaleWindsweptFlameCrop(slot, hair, mats);
      return true;
    case 'ref_82_male_bubble_afro_puff':
      buildRef82MaleBubbleAfroPuff(slot, hair, mats);
      return true;
    case 'ref_83_male_retro_cowlick_crop':
      buildRef83MaleRetroCowlickCrop(slot, hair, mats);
      return true;
    case 'ref_84_male_spiky_fade_crest':
      buildRef84MaleSpikyFadeCrest(slot, hair, mats);
      return true;
    case 'ref_85_male_clean_pompadour_box':
      buildRef85MaleCleanPompadourBox(slot, hair, mats);
      return true;
    case 'ref_86_male_ringlet_curl_top':
      buildRef86MaleRingletCurlTop(slot, hair, mats);
      return true;
    case 'ref_87_male_curly_box_fade':
      buildRef87MaleCurlyBoxFade(slot, hair, mats);
      return true;
    case 'ref_88_male_messy_spiky_tuft':
      buildRef88MaleMessySpikyTuft(slot, hair, mats);
      return true;
    case 'ref_89_soft_scallop_wavy_lob':
      buildRef89SoftScallopWavyLob(slot, hair, mats);
      return true;
    case 'ref_90_retro_flip_lob':
      buildRef90RetroFlipLob(slot, hair, mats);
      return true;
    case 'ref_91_fluffy_bell_bob':
      buildRef91FluffyBellBob(slot, hair, mats);
      return true;
    case 'ref_92_layered_wolf_shag':
      buildRef92LayeredWolfShag(slot, hair, mats);
      return true;
    case 'ref_93_high_pony_layered_bangs':
      buildRef93HighPonyLayeredBangs(slot, hair, mats);
      return true;
    case 'ref_94_double_space_buns_blunt':
      buildRef94DoubleSpaceBunsBlunt(slot, hair, mats);
      return true;
    default:
      return false;
  }
}
