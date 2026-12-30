import * as THREE from 'three';
import { HairConfig, HairFrontStyleId } from '../types/character';
import { CharacterMaterialSet } from './materials';
import { addSheet, clearFront, skullPt } from './ref31HairSheetBuilder';
import { addApexShortCanopy, crownApexPt } from './ref32To39HairSheetBuilders';

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Closed-pole sculpted hair dome with customizable front hairline (including optional
 * M-shaped widow's peak dip), temple height (allowing clean high-fade shaved sides),
 * and nape drop. Guarantees 100% solid hair over the top crown pole on male & female heads.
 */
function addP3BaseCap(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  opts: {
    frontLiftY?: number;
    widowDip?: number;
    templeY?: number;
    napeY?: number;
    radBoost?: number;
    sidePartAt?: number;
  } = {},
): void {
  const {
    frontLiftY = 0.204,
    widowDip = 0,
    templeY = 0.120,
    napeY = 0.080,
    radBoost = 0.0052,
  } = opts;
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
      const earArch = Math.exp(-Math.pow((a - 1.60) / 0.25, 2)) * 0.022;
      const frontT = 1 - THREE.MathUtils.smoothstep(a, 0.40, 1.25);
      const backT = THREE.MathUtils.smoothstep(a, 1.75, 2.75);
      const mDip =
        widowDip > 0
          ? -Math.exp(-Math.pow(a / 0.22, 2)) * widowDip +
            Math.exp(-Math.pow((a - 0.56) / 0.24, 2)) * widowDip * 0.72
          : 0;
      const yRim =
        THREE.MathUtils.lerp(templeY, frontLiftY, frontT) * (1 - backT) +
        napeY * backT +
        earArch * (1 - frontT * 0.85) +
        mDip;

      if (r === 0) {
        positions.push(0, apexY, apexZ);
      } else if (r === 1) {
        const pt = skullPt(th, 0.279, radBoost + 0.0014);
        positions.push(pt[0], apexY - 0.002, pt[2]);
      } else {
        const vv = (r - 1) / (latSegs - 1);
        const y = THREE.MathUtils.lerp(0.278, yRim, vv);
        const rad = radBoost + Math.sin(vv * Math.PI) * 0.004 * volume;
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
  mesh.name = `${prefix}_P3Cap`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  slot.add(mesh);
}

/** Clean high-precision sculpted hair blade helper */
function addLock(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  name: string,
  points: [number, number, number][],
  wBelly = 0.024,
  tBelly = 0.010,
  outDir: [number, number, number] = [0, 0.24, 0.96],
  wTip = 0.0014,
  edgePinch = 0.52,
  outerRidge = 0.20,
  innerFlatten = 0.58,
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
      tRoot: tBelly * 0.68,
      tBelly,
      tTip: Math.max(0.0008, wTip * 0.72),
      bellyPos: 0.38,
      tipExp: 1.28,
      outStart: outDir,
      edgePinch,
      outerRidge,
      innerFlatten,
      lengthSegments: 24,
      radialSegments: 14,
    },
    volume,
  );
}

/**
 * Full groomed sculpted male beard + trimmed mustache matching exact male jaw rings
 * in bodyBuilder.ts (reproduces Preview 3 R1C4 cleanly).
 */
function addGroomedFullBeard(slot: THREE.Group, mat: THREE.Material, volume: number, prefix: string): void {
  // Lower jaw & chin wrap hugging exact male jaw contour with clean clearance
  const jawSteps = [
    { th: -1.42, yTop: 0.132, yBot: 0.088, rx: 0.114, rz: 0.123, oz: -0.016 },
    { th: -1.08, yTop: 0.088, yBot: 0.048, rx: 0.104, rz: 0.112, oz: -0.006 },
    { th: -0.68, yTop: 0.056, yBot: 0.018, rx: 0.086, rz: 0.098, oz: 0.008 },
    { th: -0.34, yTop: 0.040, yBot: 0.008, rx: 0.064, rz: 0.078, oz: 0.018 },
    { th: 0.0, yTop: 0.036, yBot: 0.006, rx: 0.058, rz: 0.072, oz: 0.022 },
    { th: 0.34, yTop: 0.040, yBot: 0.008, rx: 0.064, rz: 0.078, oz: 0.018 },
    { th: 0.68, yTop: 0.056, yBot: 0.018, rx: 0.086, rz: 0.098, oz: 0.008 },
    { th: 1.08, yTop: 0.088, yBot: 0.048, rx: 0.104, rz: 0.112, oz: -0.006 },
    { th: 1.42, yTop: 0.132, yBot: 0.088, rx: 0.114, rz: 0.123, oz: -0.016 },
  ];
  jawSteps.forEach((j, idx) => {
    const sinT = Math.sin(j.th);
    const cosT = Math.cos(j.th);
    const rAdd = 0.0052;
    addLock(
      slot,
      mat,
      volume,
      `${prefix}_Beard_${idx}`,
      [
        [sinT * (j.rx + rAdd), j.yTop, j.oz + cosT * (j.rz + rAdd)],
        [sinT * (j.rx + rAdd + 0.002), (j.yTop + j.yBot) * 0.5, j.oz + cosT * (j.rz + rAdd + 0.003)],
        [sinT * (j.rx * 0.88 + rAdd), j.yBot, j.oz + cosT * (j.rz * 0.88 + rAdd)],
      ],
      0.024,
      0.008,
      [sinT, -0.18, cosT],
      0.012,
      0.28,
      0.08,
    );
  });

  // Trimmed connected mustache arch curving over the upper lip
  addLock(
    slot,
    mat,
    volume,
    `${prefix}_Mustache`,
    [
      [-0.044, 0.040, 0.088],
      [-0.022, 0.052, 0.101],
      [0.0, 0.054, 0.104],
      [0.022, 0.052, 0.101],
      [0.044, 0.040, 0.088],
    ],
    0.009,
    0.0055,
    [0, 0.15, 0.98],
    0.005,
    0.34,
    0.12,
  );
}

// =============================================================================
// ROW 1 (R1C1 – R1C7): #95 – #101
// =============================================================================

/** #95 (R1C1) — Winged Retro Side-Pomp */
function buildRef95WingedSidePomp(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref95', { frontLiftY: 0.212, templeY: 0.122, napeY: 0.086 });

  // Smooth plump side-parted pompadour sweeping across brow and winging sharply outward to viewer's left (-X)
  addLock(
    slot,
    mats.hair,
    v,
    'Ref95_MainWingPomp',
    [
      clearFront(skullPt(0.56, 0.214, 0.010), 0.008),
      clearFront(skullPt(0.18, 0.256, 0.024), 0.014),
      clearFront(skullPt(-0.34, 0.268, 0.032), 0.018),
      [-0.108, 0.276, 0.054],
      [-0.148, 0.268, 0.036],
    ],
    0.044,
    0.022,
    [-0.32, 0.62, 0.72],
    0.003,
    0.42,
    0.16,
  );
  // Sleek tapered back volume roll meeting the crown cleanly
  addLock(
    slot,
    mats.hair,
    v,
    'Ref95_UpperRoll',
    [
      clearFront(skullPt(0.52, 0.228, 0.012), 0.008),
      skullPt(0.12, 0.284, 0.018),
      [-0.032, 0.296, -0.024],
      [-0.068, 0.256, -0.098],
    ],
    0.042,
    0.020,
    [0.12, 0.88, 0.45],
    0.014,
    0.32,
    0.10,
  );
}

/** #96 (R1C2) — Textured Swept-Back Half-Up Shag */
function buildRef96TexturedHalfupShag(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref96', { frontLiftY: 0.214, templeY: 0.118, napeY: 0.058 });

  // Breezy layered waves swept boldly upward and back off forehead
  [-0.56, -0.28, 0.0, 0.28, 0.56].forEach((th, idx) => {
    const lift = Math.cos(th * 1.4) * 0.022;
    addLock(
      slot,
      mats.hair,
      v,
      `Ref96_Wave_${idx}`,
      [
        clearFront(skullPt(th, 0.214, 0.012), 0.009),
        clearFront(skullPt(th * 0.92, 0.268 + lift * 0.4, 0.022), 0.014),
        [Math.sin(th) * 0.088, 0.298 + lift, -0.006],
        [Math.sin(th) * 0.112, 0.246, -0.098],
        [Math.sin(th) * 0.098, 0.158, -0.152],
      ],
      0.026,
      0.012,
      [Math.sin(th) * 0.5, 0.78, 0.36],
      0.0018,
      0.58,
      0.28,
    );
  });

  // Loose windswept feathered layered strands framing neck & behind ears
  ([-1, 1] as const).forEach((s) => {
    for (let i = 0; i < 3; i++) {
      const yOff = i * 0.032;
      addLock(
        slot,
        mats.hair,
        v,
        `Ref96_ShagTail_${s > 0 ? 'R' : 'L'}_${i}`,
        [
          skullPt(s * (1.28 + i * 0.22), 0.208 - yOff * 0.4, 0.014),
          skullPt(s * (1.58 + i * 0.22), 0.132 - yOff * 0.5, 0.020),
          [s * (0.146 + i * 0.008), 0.034 - yOff * 0.4, -0.088 - i * 0.014],
        ],
        0.022,
        0.009,
        [s * 0.85, 0.14, -0.45],
        0.0014,
        0.64,
        0.24,
      );
    }
  });
}

/** #97 (R1C3) — Classic Executive Taper Quiff */
function buildRef97ExecutiveQuiff(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref97', { frontLiftY: 0.214, templeY: 0.128, napeY: 0.092 });

  // Clean squared high executive front quiff swept smoothly up & back
  [-0.50, -0.25, 0.0, 0.25, 0.50].forEach((th, idx) => {
    const lift = Math.cos(th * 1.4) * 0.018;
    addLock(
      slot,
      mats.hair,
      v,
      `Ref97_Quiff_${idx}`,
      [
        clearFront(skullPt(th, 0.214, 0.010), 0.009),
        clearFront(skullPt(th * 0.90, 0.264 + lift * 0.4, 0.022), 0.014),
        [Math.sin(th) * 0.072, 0.296 + lift, 0.002],
        [Math.sin(th) * 0.078, 0.272, -0.082],
      ],
      0.028,
      0.014,
      [Math.sin(th) * 0.35, 0.86, 0.36],
      0.010,
      0.38,
      0.18,
    );
  });
}

/** #98 (R1C4) — Classic Side-Part Short + Full Groomed Beard & Mustache */
function buildRef98SidePartBeard(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref98', { frontLiftY: 0.208, templeY: 0.130, napeY: 0.092 });

  // Neat brushed-over side-part top volume
  addLock(
    slot,
    mats.hair,
    v,
    'Ref98_SidePartTop',
    [
      clearFront(skullPt(0.56, 0.212, 0.008), 0.008),
      clearFront(skullPt(0.12, 0.236, 0.016), 0.012),
      clearFront(skullPt(-0.46, 0.238, 0.016), 0.012),
      skullPt(-0.84, 0.222, 0.010),
    ],
    0.036,
    0.016,
    [-0.25, 0.42, 0.87],
    0.012,
    0.34,
    0.14,
  );
  // Crisp right side-part neat flat sweep
  addLock(
    slot,
    mats.hair,
    v,
    'Ref98_RightPartSide',
    [
      clearFront(skullPt(0.60, 0.210, 0.008), 0.008),
      skullPt(1.06, 0.194, 0.009),
      skullPt(1.48, 0.172, 0.008),
    ],
    0.024,
    0.009,
    [0.88, 0.22, 0.42],
    0.008,
    0.36,
    0.12,
  );

  // Signature full groomed beard + trimmed mustache (Preview 3 R1C4!)
  addGroomedFullBeard(slot, mats.hair, v, 'Ref98');
}

/** #99 (R1C5) — Swept-Back Wave & Double Brow Tendrils */
function buildRef99SweptWaveTendrils(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref99', { frontLiftY: 0.214, templeY: 0.124, napeY: 0.088 });

  // Plush swept-back glossy crown wave curving smoothly backward from side part
  [-0.58, -0.24, 0.12, 0.48].forEach((th, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref99_CrownWave_${idx}`,
      [
        clearFront(skullPt(th, 0.216, 0.012), 0.009),
        clearFront(skullPt(th + 0.08, 0.264, 0.022), 0.014),
        [Math.sin(th + 0.12) * 0.078, 0.296, -0.006],
        [Math.sin(th + 0.10) * 0.082, 0.264, -0.092],
      ],
      0.032,
      0.015,
      [Math.sin(th) * 0.35, 0.85, 0.38],
      0.010,
      0.38,
      0.16,
    );
  });

  // Signature two delicate curved brow tendrils over viewer's left forehead (-X)
  [
    { th0: -0.26, th1: -0.62, y: 0.174 },
    { th0: -0.44, th1: -0.82, y: 0.166 },
  ].forEach((td, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref99_Tendril_${idx}`,
      [
        clearFront(skullPt(td.th0, 0.226, 0.014), 0.010),
        clearFront(skullPt((td.th0 + td.th1) * 0.5, 0.206, 0.020), 0.013),
        clearFront(skullPt(td.th1, td.y, 0.016), 0.010),
      ],
      0.0065,
      0.0032,
      [-0.56, 0.18, 0.80],
      0.0007,
      0.66,
    );
  });
}

/** #100 (R1C6) — Hero Widow's-Peak High Sculpted Pomp */
function buildRef100WidowPeakPomp(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref100', {
    frontLiftY: 0.214,
    widowDip: 0.024,
    templeY: 0.122,
    napeY: 0.088,
  });

  // Bold sweeping sculpted wave wings soaring outward from the M-shaped widow's peak
  ([-1, 1] as const).forEach((s) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref100_PompWing_${s > 0 ? 'R' : 'L'}`,
      [
        clearFront(skullPt(s * 0.08, 0.204, 0.012), 0.009),
        clearFront(skullPt(s * 0.44, 0.258, 0.026), 0.016),
        [s * 0.072, 0.308, 0.024],
        [s * 0.086, 0.326, -0.018],
        [s * 0.082, 0.278, -0.094],
      ],
      0.044,
      0.020,
      [s * 0.35, 0.68, 0.64],
      0.008,
      0.44,
      0.22,
    );
  });
  // Delicate signature stray side wisp dipping on viewer's left (-X)
  addLock(
    slot,
    mats.hair,
    v,
    'Ref100_StrayWisp',
    [
      clearFront(skullPt(-0.62, 0.228, 0.016), 0.012),
      clearFront(skullPt(-0.92, 0.194, 0.020), 0.014),
      [-0.114, 0.158, 0.046],
    ],
    0.007,
    0.0034,
    [-0.76, 0.16, 0.62],
    0.0007,
    0.66,
  );
}

/** #101 (R1C7) — Short Rounded Crest Taper */
function buildRef101ShortCrestTaper(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref101', {
    frontLiftY: 0.206,
    templeY: 0.122,
    napeY: 0.086,
    radBoost: 0.009,
  });

  // Soft sculpted front-center crest peak curving cleanly back
  addLock(
    slot,
    mats.hair,
    v,
    'Ref101_FrontCrest',
    [
      clearFront(skullPt(-0.32, 0.224, 0.012), 0.010),
      clearFront(skullPt(0.0, 0.264, 0.024), 0.015),
      [0.0, 0.304, 0.014],
      [0.0, 0.292, -0.056],
    ],
    0.054,
    0.022,
    [0, 0.62, 0.78],
    0.018,
    0.34,
    0.16,
  );
}

// =============================================================================
// ROW 2 (R2C1 – R2C7): #102 – #108
// =============================================================================

/** #102 (R2C1) — Asymmetric Textured Crop High-Fade (Bare Shaved Temples!) */
function buildRef102TexturedCropFade(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  // Crisp high shaved temples (leaves bare sides cleanly visible just like Preview 3 R2C1!)
  addP3BaseCap(slot, mats.hair, v, 'Ref102', {
    frontLiftY: 0.212,
    templeY: 0.194,
    napeY: 0.148,
    radBoost: 0.006,
  });

  // Sharp spiky jagged crop fringe cascading diagonally across upper brow (right -> left)
  const spikes = [
    { r: 0.42, t: -0.78, y: 0.156, w: 0.018 },
    { r: 0.34, t: -0.52, y: 0.140, w: 0.020 },
    { r: 0.22, t: -0.26, y: 0.132, w: 0.021 },
    { r: 0.08, t: -0.02, y: 0.144, w: 0.020 },
    { r: 0.22, t: 0.26, y: 0.152, w: 0.019 },
    { r: 0.36, t: 0.56, y: 0.168, w: 0.018 },
  ];
  spikes.forEach((b, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref102_CropSpike_${idx}`,
      [
        crownApexPt(b.r, 0.012, 0.006),
        clearFront(skullPt((b.r + b.t) * 0.5, 0.246, 0.018), 0.012),
        clearFront(skullPt(b.t, b.y + 0.044, 0.020), 0.013),
        clearFront(skullPt(b.t - 0.08, b.y, 0.014), 0.010),
      ],
      b.w,
      0.009,
      [Math.sin(b.t), 0.22, Math.cos(b.t)],
      0.0009,
      0.72,
      0.30,
    );
  });
}

/** #103 (R2C2) — Slicked-Back Ribbed Tight Waves */
function buildRef103SlickRibbedCornrow(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref103', { frontLiftY: 0.212, templeY: 0.130, napeY: 0.086 });

  // 11 razor-clean tight parallel swept-back sculpted ridges wrapping cleanly over head
  for (let i = 0; i < 11; i++) {
    const th = THREE.MathUtils.lerp(-0.98, 0.98, i / 10);
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    addLock(
      slot,
      mats.hair,
      v,
      `Ref103_Rib_${i}`,
      [
        clearFront(skullPt(th, 0.210, 0.008), 0.008),
        clearFront(skullPt(th * 0.94, 0.254, 0.011), 0.009),
        [sinT * 0.088, 0.278 - Math.abs(sinT) * 0.036, -0.016 + cosT * 0.018],
        [sinT * 0.094, 0.236 - Math.abs(sinT) * 0.038, -0.096],
        [sinT * 0.076, 0.146, -0.128],
      ],
      0.012,
      0.0068,
      [sinT * 0.6, 0.72, 0.34],
      0.006,
      0.46,
      0.32,
    );
  }
}

/** #104 (R2C3) — Fluffy Retro Winged Shag */
function buildRef104FluffyRetroShag(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref104', { frontLiftY: 0.198, templeY: 0.114, napeY: 0.068 });
  addApexShortCanopy(slot, mats.hair, v, 'Ref104_Back', {
    clearEars: false,
    sweepSign: 0,
    frontGapHalf: 0.80,
    napeDrop: -0.022,
    sideDrop: -0.016,
  });

  // Lush plump winged retro curtains curving softly inward at the cheeks
  ([-1, 1] as const).forEach((s) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref104_WingCurtain_${s > 0 ? 'R' : 'L'}`,
      [
        crownApexPt(s * 0.14, 0.012, 0.008),
        clearFront(skullPt(s * 0.56, 0.232, 0.024), 0.015),
        skullPt(s * 0.94, 0.168, 0.032),
        [s * 0.144, 0.116, 0.024],
        [s * 0.124, 0.068, 0.012],
      ],
      0.044,
      0.020,
      [s * 0.78, 0.18, 0.60],
      0.008,
      0.36,
      0.16,
    );
    // Feathered flicked nape tip peeking around lower jaw
    addLock(
      slot,
      mats.hair,
      v,
      `Ref104_NapeFlick_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 1.48, 0.132, 0.018),
        [s * 0.132, 0.068, -0.032],
        [s * 0.156, 0.042, -0.052],
      ],
      0.020,
      0.009,
      [s * 0.9, 0.1, -0.4],
      0.0014,
      0.62,
    );
  });
}

/** #105 (R2C4) — Multi-Blade Swept Quiff High-Fade (Bare Shaved Temples!) */
function buildRef105LayeredQuiffFade(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  // Crisp high shaved temples (exposes sides boldly just like Preview 3 R2C4!)
  addP3BaseCap(slot, mats.hair, v, 'Ref105', {
    frontLiftY: 0.214,
    templeY: 0.194,
    napeY: 0.144,
    radBoost: 0.005,
  });

  // 6 signature sculpted diagonal blade locks stacking cleanly up & back
  [-0.50, -0.30, -0.10, 0.10, 0.30, 0.50].forEach((th, idx) => {
    const lift = Math.cos(th * 1.5) * 0.034;
    addLock(
      slot,
      mats.hair,
      v,
      `Ref105_Blade_${idx}`,
      [
        clearFront(skullPt(th, 0.214, 0.012), 0.010),
        clearFront(skullPt(th * 0.85, 0.268 + lift * 0.55, 0.028), 0.016),
        [Math.sin(th) * 0.062, 0.312 + lift, 0.012],
        [Math.sin(th) * 0.072, 0.284 + lift * 0.5, -0.088],
      ],
      0.020,
      0.013,
      [Math.sin(th) * 0.35, 0.82, 0.45],
      0.0022,
      0.62,
      0.34,
    );
  });
}

/** #106 (R2C5) — Half-Back Wavy Mullet & Left Cheek Tendril */
function buildRef106HalfbackWavyMullet(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref106', { frontLiftY: 0.216, templeY: 0.118, napeY: 0.056 });

  // Smooth combed-back upper crown
  [-0.50, -0.24, 0.0, 0.24, 0.50].forEach((th, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref106_Top_${idx}`,
      [
        clearFront(skullPt(th, 0.216, 0.010), 0.008),
        clearFront(skullPt(th * 0.90, 0.264, 0.018), 0.012),
        [Math.sin(th) * 0.074, 0.292, -0.018],
        [Math.sin(th) * 0.078, 0.228, -0.112],
      ],
      0.028,
      0.012,
      [Math.sin(th) * 0.32, 0.88, 0.32],
      0.008,
      0.40,
      0.20,
    );
  });
  // Flared wavy mid-neck mullet tail draping behind both ears
  [-2.05, -2.35, -2.65, -2.95, 2.95, 2.65, 2.35, 2.05].forEach((th, idx) => {
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    addLock(
      slot,
      mats.hair,
      v,
      `Ref106_MulletTail_${idx}`,
      [
        skullPt(th, 0.186, 0.012),
        skullPt(th, 0.092, 0.018),
        [sinT * 0.144, -0.016 + Math.abs(sinT) * 0.018, -0.018 + cosT * 0.132],
      ],
      0.034,
      0.014,
      [sinT, 0.12, cosT],
      0.005,
      0.42,
      0.18,
    );
  });
  // Signature delicate long curved tendril over viewer's left cheek (-X)
  addLock(
    slot,
    mats.hair,
    v,
    'Ref106_LeftTendril',
    [
      clearFront(skullPt(-0.66, 0.218, 0.010), 0.008),
      clearFront(skullPt(-0.92, 0.168, 0.015), 0.011),
      [-0.106, 0.092, 0.068],
      [-0.114, 0.034, 0.058],
    ],
    0.0085,
    0.0042,
    [-0.68, 0.10, 0.72],
    0.0007,
    0.66,
  );
}

/** #107 (R2C6) — Spiky Brushed-Up Taper */
function buildRef107SpikySlickBrushup(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref107', { frontLiftY: 0.214, templeY: 0.128, napeY: 0.088 });

  // Clean spiky ribbed strands sweeping up & back across crown
  [-0.62, -0.40, -0.18, 0.04, 0.26, 0.48, 0.68].forEach((th, idx) => {
    const h = 0.022 + (idx % 2) * 0.016;
    addLock(
      slot,
      mats.hair,
      v,
      `Ref107_SpikeRidge_${idx}`,
      [
        clearFront(skullPt(th, 0.212, 0.010), 0.009),
        clearFront(skullPt(th * 0.92, 0.266 + h * 0.5, 0.022), 0.014),
        [Math.sin(th) * 0.066, 0.300 + h, -0.006],
        [Math.sin(th) * 0.072, 0.264, -0.098],
      ],
      0.018,
      0.011,
      [Math.sin(th) * 0.35, 0.85, 0.38],
      0.0022,
      0.58,
      0.32,
    );
  });
}

/** #108 (R2C7) — Chunky Asymmetric Boy Crop & Curved Single Ahoge */
function buildRef108ChunkySideAhoge(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref108', { frontLiftY: 0.196, templeY: 0.118, napeY: 0.078 });
  addApexShortCanopy(slot, mats.hair, v, 'Ref108_Back', {
    clearEars: true,
    sweepSign: 1,
    frontGapHalf: 0.90,
    napeDrop: -0.010,
    sideDrop: 0.0,
  });

  // Chunky curved asymmetric brow bangs
  [
    { r: -0.26, t: -0.78, y: 0.146, w: 0.026 },
    { r: -0.10, t: -0.44, y: 0.128, w: 0.030 },
    { r: 0.14, t: 0.04, y: 0.142, w: 0.032 },
    { r: 0.28, t: 0.48, y: 0.132, w: 0.030 },
    { r: 0.44, t: 0.84, y: 0.148, w: 0.024 },
  ].forEach((b, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref108_Bang_${idx}`,
      [
        crownApexPt(b.r, 0.012, 0.006),
        clearFront(skullPt((b.r + b.t) * 0.5, 0.236, 0.018), 0.012),
        clearFront(skullPt(b.t, b.y + 0.046, 0.020), 0.013),
        clearFront(skullPt(b.t + (idx < 2 ? -0.08 : 0.08), b.y, 0.011), 0.009),
      ],
      b.w,
      0.013,
      [Math.sin(b.t), 0.18, Math.cos(b.t)],
      0.0018,
      0.40,
      0.16,
    );
  });

  // Tall single curved ahoge springing off crown apex
  addLock(
    slot,
    mats.hair,
    v,
    'Ref108_Ahoge',
    [
      crownApexPt(0.06, 0.006, 0.004),
      [0.016, 0.332, 0.014],
      [0.042, 0.354, 0.022],
      [0.062, 0.326, 0.018],
    ],
    0.0075,
    0.0040,
    [0.12, 0.4, 0.9],
    0.0008,
    0.68,
  );
}

// =============================================================================
// ROW 3 (R3C1 – R3C7): #109 – #115
// =============================================================================

/** #109 (R3C1) — Plump Retro Wave Lob */
function buildRef109FluffyRetroPermLob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref109', { frontLiftY: 0.194, templeY: 0.106, napeY: 0.056 });

  // Plump rounded retro brow bangs curving toward viewer's right
  [
    { th0: -0.28, th1: -0.68, y: 0.148, w: 0.030 },
    { th0: -0.10, th1: -0.22, y: 0.140, w: 0.034 },
    { th0: 0.18, th1: 0.34, y: 0.146, w: 0.032 },
  ].forEach((b, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref109_Bang_${idx}`,
      [
        crownApexPt(b.th0, 0.012, 0.012),
        clearFront(skullPt((b.th0 + b.th1) * 0.5, 0.238, 0.028), 0.018),
        clearFront(skullPt(b.th1, b.y, 0.024), 0.015),
      ],
      b.w,
      0.018,
      [Math.sin(b.th1), 0.24, Math.cos(b.th1)],
      0.010,
      0.28,
      0.08,
    );
  });

  // Heavy plush rounded retro shoulder waves curving gently inward at the jaw
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    const th = wrapAngle(0.76 + u * (Math.PI * 2 - 1.52));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    addLock(
      slot,
      mats.hair,
      v,
      `Ref109_WaveLob_${i}`,
      [
        crownApexPt(th, 0.010, 0.014),
        skullPt(th, 0.214, 0.034),
        [sinT * 0.168, 0.106, -0.018 + cosT * 0.156],
        [sinT * 0.148, 0.016, -0.018 + cosT * 0.142],
      ],
      0.044,
      0.024,
      [sinT, 0.08, cosT],
      0.018,
      0.24,
      0.06,
    );
  }
}

/** #110 (R3C2) — Sleek Center-Part Straight Blunt Bob */
function buildRef110SleekBluntPartBob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref110', { frontLiftY: 0.200, templeY: 0.106, napeY: 0.056 });

  // Ultra-clean architectural flat-edged blunt bob walls parted cleanly down the dead center
  for (let i = 0; i < 20; i++) {
    const u = i / 19;
    const th = wrapAngle(0.56 + u * (Math.PI * 2 - 1.12));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const isFrontEdge = Math.abs(th) < 0.85;
    addLock(
      slot,
      mats.hair,
      v,
      `Ref110_Wall_${i}`,
      [
        crownApexPt(th * 0.72, 0.008, 0.006),
        skullPt(th, 0.222, 0.016),
        skullPt(th, 0.118, isFrontEdge ? 0.018 : 0.020),
        [sinT * 0.132, 0.004, -0.014 + cosT * (isFrontEdge ? 0.138 : 0.128)],
      ],
      0.036,
      0.014,
      [sinT, 0.06, cosT],
      0.026,
      0.22,
      0.04,
      0.72,
    );
  }
}

/** #111 (R3C3) — Dramatic High-Swoop Long Flowing ("Ariel Swoop") */
function buildRef111ArielSwoopLong(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref111', { frontLiftY: 0.206, templeY: 0.098, napeY: 0.050 });

  // Iconic massive plump sweeping wave crest flaring boldly high over viewer's left (-X) brow
  addLock(
    slot,
    mats.hair,
    v,
    'Ref111_HeroSwoop',
    [
      clearFront(skullPt(0.46, 0.236, 0.016), 0.012),
      clearFront(skullPt(-0.08, 0.282, 0.036), 0.020),
      [-0.106, 0.278, 0.068],
      [-0.168, 0.206, 0.058],
      [-0.184, 0.098, 0.034],
    ],
    0.056,
    0.028,
    [-0.45, 0.42, 0.78],
    0.016,
    0.28,
    0.08,
  );
  // Wide billowing glossy long flowing body cascading past shoulders
  for (let i = 0; i < 18; i++) {
    const u = i / 17;
    const th = wrapAngle(0.76 + u * (Math.PI * 2 - 1.52));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    addLock(
      slot,
      mats.hair,
      v,
      `Ref111_Flow_${i}`,
      [
        crownApexPt(th, 0.012, 0.008),
        skullPt(th, 0.214, 0.020),
        [sinT * 0.166, 0.088, -0.026 + cosT * 0.146],
        [sinT * 0.206, -0.068, -0.042 + cosT * 0.162],
      ],
      0.046,
      0.022,
      [sinT, 0.10, cosT],
      0.016,
      0.28,
      0.08,
    );
  }
}

/** #112 (R3C4) — Feathered Wispy Long Layered */
function buildRef112LayeredWispyLong(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref112', { frontLiftY: 0.194, templeY: 0.098, napeY: 0.052 });

  // Soft parted feathered wispy brow bangs
  [-0.58, -0.28, -0.02, 0.26, 0.56].forEach((th, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref112_Bang_${idx}`,
      [
        crownApexPt(th * 0.55, 0.010, 0.004),
        clearFront(skullPt(th * 0.85, 0.232, 0.014), 0.010),
        clearFront(skullPt(th, 0.132, 0.012), 0.009),
      ],
      0.020,
      0.0068,
      [Math.sin(th), 0.16, Math.cos(th)],
      0.0009,
      0.66,
      0.24,
    );
  });

  // Layered silky jagged tapered long locks draping past both shoulders
  for (let i = 0; i < 18; i++) {
    const u = i / 17;
    const th = wrapAngle(0.76 + u * (Math.PI * 2 - 1.52));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const drop = i % 2 === 0 ? -0.092 : -0.036;
    addLock(
      slot,
      mats.hair,
      v,
      `Ref112_Layer_${i}`,
      [
        crownApexPt(th, 0.010, 0.004),
        skullPt(th, 0.204, 0.014),
        [sinT * 0.138, 0.068, -0.022 + cosT * 0.128],
        [sinT * 0.156, drop, -0.030 + cosT * 0.128],
      ],
      0.030,
      0.010,
      [sinT, 0.10, cosT],
      0.0012,
      0.64,
      0.24,
    );
  }
}

/** #113 (R3C5) — Soft Rounded Shonen Fringe & Loop Ahoge */
function buildRef113SoftShonenBowlAhoge(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref113', { frontLiftY: 0.194, templeY: 0.118, napeY: 0.078 });
  addApexShortCanopy(slot, mats.hair, v, 'Ref113_Back', {
    clearEars: true,
    sweepSign: 0,
    frontGapHalf: 0.88,
    napeDrop: -0.010,
    sideDrop: -0.006,
  });

  // Neat rounded textured brow fringe
  [-0.68, -0.44, -0.20, 0.04, 0.28, 0.52, 0.72].forEach((th, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref113_Fringe_${idx}`,
      [
        crownApexPt(th * 0.5, 0.010, 0.005),
        clearFront(skullPt(th * 0.86, 0.236, 0.016), 0.011),
        clearFront(skullPt(th, 0.144 + (idx % 2) * 0.008, 0.013), 0.010),
      ],
      0.022,
      0.0085,
      [Math.sin(th), 0.18, Math.cos(th)],
      0.0012,
      0.56,
      0.20,
    );
  });

  // Cute curved ribbon ahoge loop arching right off center crown
  addLock(
    slot,
    mats.hair,
    v,
    'Ref113_AhogeLoop',
    [
      crownApexPt(-0.08, 0.006, 0.003),
      [-0.028, 0.328, 0.014],
      [0.016, 0.344, 0.024],
      [0.044, 0.314, 0.018],
    ],
    0.007,
    0.0034,
    [0, 0.45, 0.89],
    0.0007,
    0.68,
  );
}

/** #114 (R3C6) — Classic Squared Center-Part Short */
function buildRef114ClassicPartTaper(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref114', { frontLiftY: 0.212, templeY: 0.128, napeY: 0.090 });

  // Crisp squared masculine parted flaps framing upper forehead
  ([-1, 1] as const).forEach((s) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref114_PartFlap_${s > 0 ? 'R' : 'L'}`,
      [
        clearFront(skullPt(s * 0.08, 0.228, 0.012), 0.009),
        clearFront(skullPt(s * 0.42, 0.236, 0.018), 0.013),
        skullPt(s * 0.78, 0.218, 0.016),
        skullPt(s * 0.96, 0.194, 0.010),
      ],
      0.038,
      0.018,
      [s * 0.45, 0.36, 0.82],
      0.012,
      0.32,
      0.12,
    );
  });
}

/** #115 (R3C7) — Wild Spiky Anime Hero Shag */
function buildRef115WildSpikyAnimeHero(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addP3BaseCap(slot, mats.hair, v, 'Ref115', { frontLiftY: 0.194, templeY: 0.114, napeY: 0.068 });
  addApexShortCanopy(slot, mats.hair, v, 'Ref115_Back', {
    clearEars: false,
    sweepSign: 1,
    frontGapHalf: 0.88,
    napeDrop: -0.022,
    sideDrop: -0.012,
  });

  // Sharp parted anime hero brow bangs
  [-0.72, -0.40, -0.10, 0.16, 0.44, 0.74].forEach((th, idx) => {
    addLock(
      slot,
      mats.hair,
      v,
      `Ref115_HeroBang_${idx}`,
      [
        crownApexPt(th * 0.4, 0.012, 0.006),
        clearFront(skullPt(th * 0.78, 0.232, 0.018), 0.012),
        clearFront(skullPt(th, 0.126 + (idx % 2) * 0.012, 0.020), 0.011),
      ],
      0.022,
      0.009,
      [Math.sin(th), 0.18, Math.cos(th)],
      0.0009,
      0.74,
      0.30,
    );
  });
  // Dynamic horizontal flaring spiky tufts around temples, crown & nape
  for (let i = 0; i < 14; i++) {
    const th = wrapAngle((i / 14) * Math.PI * 2);
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const len = i % 2 === 0 ? 0.072 : 0.052;
    const yBase = 0.186 + (i % 3) * 0.020;
    const pBase = skullPt(th, yBase, 0.010);
    addLock(
      slot,
      mats.hair,
      v,
      `Ref115_Spike_${i}`,
      [
        crownApexPt(th, 0.012, 0.008),
        pBase,
        [pBase[0] + sinT * len * 0.6, yBase - 0.014, pBase[2] + cosT * len * 0.6],
        [pBase[0] + sinT * len, yBase - 0.032 + (i % 2) * 0.024, pBase[2] + cosT * len * 0.85],
      ],
      0.024,
      0.009,
      [sinT, 0.36, cosT],
      0.0009,
      0.76,
      0.30,
    );
  }
}

// =============================================================================
// DISPATCHER & SELF-CONTAINED CHECK
// =============================================================================

export function isRef95To115Hair(style: HairFrontStyleId): boolean {
  return (
    style.startsWith('ref_95_') ||
    style.startsWith('ref_96_') ||
    style.startsWith('ref_97_') ||
    style.startsWith('ref_98_') ||
    style.startsWith('ref_99_') ||
    style.startsWith('ref_10') ||
    style.startsWith('ref_11')
  );
}

export function buildRef95To115FrontHair(
  slot: THREE.Group,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): boolean {
  switch (hair.frontStyle) {
    case 'ref_95_p3_winged_side_pomp':
      buildRef95WingedSidePomp(slot, hair, mats);
      return true;
    case 'ref_96_p3_textured_halfup_shag':
      buildRef96TexturedHalfupShag(slot, hair, mats);
      return true;
    case 'ref_97_p3_executive_quiff':
      buildRef97ExecutiveQuiff(slot, hair, mats);
      return true;
    case 'ref_98_p3_side_part_beard':
      buildRef98SidePartBeard(slot, hair, mats);
      return true;
    case 'ref_99_p3_swept_wave_tendrils':
      buildRef99SweptWaveTendrils(slot, hair, mats);
      return true;
    case 'ref_100_p3_widow_peak_pomp':
      buildRef100WidowPeakPomp(slot, hair, mats);
      return true;
    case 'ref_101_p3_short_crest_taper':
      buildRef101ShortCrestTaper(slot, hair, mats);
      return true;
    case 'ref_102_p3_textured_crop_fade':
      buildRef102TexturedCropFade(slot, hair, mats);
      return true;
    case 'ref_103_p3_slick_ribbed_cornrow':
      buildRef103SlickRibbedCornrow(slot, hair, mats);
      return true;
    case 'ref_104_p3_fluffy_retro_shag':
      buildRef104FluffyRetroShag(slot, hair, mats);
      return true;
    case 'ref_105_p3_layered_quiff_fade':
      buildRef105LayeredQuiffFade(slot, hair, mats);
      return true;
    case 'ref_106_p3_halfback_wavy_mullet':
      buildRef106HalfbackWavyMullet(slot, hair, mats);
      return true;
    case 'ref_107_p3_spiky_slick_brushup':
      buildRef107SpikySlickBrushup(slot, hair, mats);
      return true;
    case 'ref_108_p3_chunky_side_ahoge':
      buildRef108ChunkySideAhoge(slot, hair, mats);
      return true;
    case 'ref_109_p3_fluffy_retro_perm_lob':
      buildRef109FluffyRetroPermLob(slot, hair, mats);
      return true;
    case 'ref_110_p3_sleek_blunt_part_bob':
      buildRef110SleekBluntPartBob(slot, hair, mats);
      return true;
    case 'ref_111_p3_ariel_swoop_long':
      buildRef111ArielSwoopLong(slot, hair, mats);
      return true;
    case 'ref_112_p3_layered_wispy_long':
      buildRef112LayeredWispyLong(slot, hair, mats);
      return true;
    case 'ref_113_p3_soft_shonen_bowl_ahoge':
      buildRef113SoftShonenBowlAhoge(slot, hair, mats);
      return true;
    case 'ref_114_p3_classic_part_taper':
      buildRef114ClassicPartTaper(slot, hair, mats);
      return true;
    case 'ref_115_p3_wild_spiky_anime_hero':
      buildRef115WildSpikyAnimeHero(slot, hair, mats);
      return true;
    default:
      return false;
  }
}
