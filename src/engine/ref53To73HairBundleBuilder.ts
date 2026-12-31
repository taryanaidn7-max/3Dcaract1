import * as THREE from 'three';
import { HairConfig, HairFrontStyleId } from '../types/character';
import { CharacterMaterialSet } from './materials';
import {
  addSheet,
  clearFront,
  skullPt,
} from './ref31HairSheetBuilder';
import {
  addApexDrapeLeaf,
  addApexShortCanopy,
  addCrownPolePatch,
  addSculptedBun,
  addUpwardConvergingBunBase,
  crownApexPt,
} from './ref32To39HairSheetBuilders';
import { addCurlyStrandCluster } from './strandClusters';

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Adds a sleek snug inner dome under sculpted hair sheets so zero scalp gaps
 * peek through from steep top/back/side camera angles.
 */
function addPulledBackBaseCap(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  frontLiftY = 0.198,
  napeY = 0.088,
): void {
  const latSegs = 14;
  const lonSegs = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const apexY = 0.286;
  const apexZ = -0.013;

  for (let r = 0; r <= latSegs; r++) {
    const v = r / latSegs; // 0 = closed crown pole, 1 = hairline rim
    for (let c = 0; c <= lonSegs; c++) {
      const u = c / lonSegs;
      const th = u * Math.PI * 2 - Math.PI;
      const a = Math.abs(th);
      const earArch = Math.exp(-Math.pow((a - 1.60) / 0.28, 2)) * 0.022;
      const frontT = 1 - THREE.MathUtils.smoothstep(a, 0.35, 1.48);
      const backT = THREE.MathUtils.smoothstep(a, 1.65, 2.75);
      const yRim =
        THREE.MathUtils.lerp(0.118, frontLiftY, frontT) * (1 - backT) +
        napeY * backT +
        earArch * (1 - frontT * 0.85);

      if (r === 0) {
        // Exact closed top center pole — zero bald hole!
        positions.push(0, apexY, apexZ);
      } else if (r === 1) {
        // Smooth dome shoulder fanning cleanly over the male/female cranium top ring (r ≈ 0.026 at y=0.280)
        const pt = skullPt(th, 0.278, 0.0055);
        positions.push(pt[0], apexY - 0.0022, pt[2]);
      } else {
        const vv = (r - 1) / (latSegs - 1);
        const y = THREE.MathUtils.lerp(0.278, yRim, vv);
        const rad = 0.0046 + Math.sin(vv * Math.PI) * 0.0042 * volume;
        const pt = skullPt(th, Math.max(0.052, y), rad);
        const yLift = vv < 0.22 ? (1 - vv / 0.22) * 0.0055 : 0;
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
  mesh.name = `${prefix}_PulledBaseCap`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  slot.add(mesh);
}

/**
 * Adds a sleek sculpted 3D herringbone/plaited braid following any 3D CatmullRom curve.
 * Matches the crisp overlapping plump braids in the reference preview (rows 2 & 3).
 */
function addSculptedBraid(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  pts: [number, number, number][],
  cfg: {
    baseRadius?: number;
    tipRadius?: number;
    plaitCount?: number;
    bandAt?: number;
    tasselLen?: number;
  } = {},
): void {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const baseR = (cfg.baseRadius ?? 0.022) * THREE.MathUtils.lerp(0.88, 1.12, volume - 1 + 0.5 > 1 ? 1 : 0.5);
  const tipR = (cfg.tipRadius ?? 0.0085);
  const count = cfg.plaitCount ?? 13;
  const bandT = cfg.bandAt ?? 0.88;
  const tasselLen = cfg.tasselLen ?? 0.036;

  // Inner continuous spine core so zero gaps show between overlapping plait lobes
  const coreGeom = new THREE.TubeGeometry(curve, 24, baseR * 0.42, 8, false);
  const posAttr = coreGeom.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    const ringIdx = Math.floor(i / 9);
    const t = Math.min(1, ringIdx / 24);
    curve.getPoint(t, center);
    v.fromBufferAttribute(posAttr, i).sub(center);
    const scale = THREE.MathUtils.lerp(1.0, tipR / Math.max(1e-4, baseR), Math.pow(t, 1.15));
    v.multiplyScalar(scale).add(center);
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }
  coreGeom.computeVertexNormals();
  const coreMesh = new THREE.Mesh(coreGeom, mat);
  coreMesh.name = `${prefix}_BraidCore`;
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  slot.add(coreMesh);

  // Overlapping alternating sculpted diagonal tear-drop plait segments
  const upRef = new THREE.Vector3(0, 0, 1);
  const quat = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const lobeGeom = new THREE.SphereGeometry(1, 12, 10);
  lobeGeom.scale(0.82, 1.38, 0.72);

  for (let i = 0; i < count; i++) {
    const t = (i / Math.max(1, count - 1)) * (bandT - 0.02);
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    let side = new THREE.Vector3().crossVectors(tangent, upRef);
    if (side.lengthSq() < 0.02) {
      side.set(1, 0, 0);
    } else {
      side.normalize();
    }
    const front = new THREE.Vector3().crossVectors(side, tangent).normalize();
    const s = i % 2 === 0 ? 1 : -1;
    const rad = THREE.MathUtils.lerp(baseR, tipR * 1.15, Math.pow(t, 1.08));

    const mesh = new THREE.Mesh(lobeGeom, mat);
    mesh.name = `${prefix}_Plait_${i}`;
    mesh.position.copy(p).addScaledVector(side, s * rad * 0.42).addScaledVector(front, rad * 0.08);
    basis.makeBasis(side, tangent, front);
    quat.setFromRotationMatrix(basis);
    mesh.quaternion.copy(quat);
    mesh.rotateZ(s * 0.56);
    mesh.rotateX(0.14);
    mesh.scale.set(rad * 0.76, rad * 0.76, rad * 0.78);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    slot.add(mesh);
  }

  // Elastic tie band near the end of the braid
  const pBand = curve.getPoint(bandT);
  const tBand = curve.getTangent(bandT).normalize();
  const bandGeom = new THREE.TorusGeometry(tipR * 1.12, Math.max(0.0028, tipR * 0.28), 8, 18);
  const band = new THREE.Mesh(bandGeom, mat);
  band.name = `${prefix}_Band`;
  band.position.copy(pBand);
  band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tBand);
  band.castShadow = true;
  band.receiveShadow = true;
  slot.add(band);

  // Soft tapered wispy brush tip below the band
  const pEnd = curve.getPoint(1);
  const tEnd = curve.getTangent(1).normalize();
  const tasselTip = pEnd.clone().addScaledVector(tEnd, tasselLen);
  addSheet(
    slot,
    mat,
    `${prefix}_TipBrush`,
    {
      points: [
        [pBand.x, pBand.y, pBand.z],
        [pEnd.x, pEnd.y, pEnd.z],
        [tasselTip.x, tasselTip.y, tasselTip.z],
      ],
      wRoot: tipR * 0.95,
      wBelly: tipR * 1.28,
      wTip: 0.0005,
      tRoot: tipR * 0.55,
      tBelly: tipR * 0.65,
      tTip: 0.0004,
      bellyPos: 0.42,
      tipExp: 1.25,
      outStart: [0, 0.2, 1],
      edgePinch: 0.62,
      outerRidge: 0.24,
      innerFlatten: 0.45,
      lengthSegments: 14,
      radialSegments: 10,
    },
    volume,
  );
}



/**
 * Reusable dramatic tall/arched sculpted ponytail with layered wide leaf ribbons.
 */
function addSculptedPonytail(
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
  } = {},
): void {
  const tieR = cfg.tieRadius ?? 0.017;
  const bandGeom = new THREE.TorusGeometry(tieR, 0.0046, 8, 22);
  const band = new THREE.Mesh(bandGeom, mat);
  band.name = `${prefix}_TieBand`;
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

  const count = cfg.strandCount ?? 7;
  const mainW = cfg.mainWidth ?? 0.030;
  const mainT = cfg.mainThick ?? 0.0085;
  const spread = cfg.fanSpread ?? 0.020;
  const out = cfg.outDir ?? [0, 0.35, -0.92];

  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0 : i / (count - 1) - 0.5;
    const isCore = i === Math.floor(count / 2);
    const pts: [number, number, number][] = [origin];
    spine.forEach((p, idx) => {
      const f = (idx + 1) / spine.length;
      const sx = u * spread * (0.35 + f * 1.15);
      const sy = -Math.abs(u) * spread * 0.32 * f + (i % 2 === 0 ? 0.003 : -0.004) * f;
      const sz = -Math.abs(u) * spread * 0.42 * f;
      pts.push([p[0] + sx, p[1] + sy, p[2] + sz]);
    });
    addSheet(
      slot,
      mat,
      `${prefix}_Tail_${i}`,
      {
        points: pts,
        wRoot: mainW * 0.52,
        wBelly: mainW * (isCore ? 1.15 : 0.78 + (1 - Math.abs(u)) * 0.22),
        wTip: 0.0008,
        tRoot: mainT * 0.75,
        tBelly: mainT * (isCore ? 1.08 : 0.78),
        tTip: 0.0005,
        bellyPos: 0.34,
        tipExp: 1.28,
        outStart: out,
        outEnd: [out[0] * 0.8, out[1] - 0.28, out[2]],
        edgePinch: 0.52,
        outerRidge: 0.20,
        innerFlatten: 0.58,
        lengthSegments: 26,
        radialSegments: 14,
      },
      volume,
    );
  }
}

/**
 * Reusable long flowing sculpted wave curtain draped smoothly from the crown apex.
 */
function addLongWaveCanopy(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  prefix: string,
  cfg: {
    frontGapHalf: number;
    tipY: number;
    waveAmp?: number;
    waveFreq?: number;
    flareX?: number;
    flareZ?: number;
    sheetCount?: number;
    wMain?: number;
    tMain?: number;
    edgePinch?: number;
    outerRidge?: number;
  },
): void {
  const count = cfg.sheetCount ?? 18;
  const waveAmp = cfg.waveAmp ?? 0.018;
  const waveFreq = cfg.waveFreq ?? 1.4;
  const flareX = cfg.flareX ?? 0.036;
  const flareZ = cfg.flareZ ?? 0.022;
  const wMain = cfg.wMain ?? 0.031;
  const tMain = cfg.tMain ?? 0.0072;

  // Inner upper dome seal so no bald patch ever shows from top/front
  for (let i = 0; i < 16; i++) {
    const th = wrapAngle((i / 16) * Math.PI * 2);
    addApexDrapeLeaf(slot, mat, `${prefix}_Seal_${i}`, volume, th, th, 0.194, {
      apexRadius: 0.005,
      apexY: 0.0005,
      radOffset: 0.0032,
      wRoot: 0.016,
      wBelly: 0.028,
      tBelly: 0.0030,
      bellyPos: 0.45,
      midLift: 0.0028,
      lengthSegments: 16,
      radialSegments: 10,
    });
  }

  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const th = wrapAngle(cfg.frontGapHalf + u * (Math.PI * 2 - cfg.frontGapHalf * 2));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const phase = i * 0.55;
    const yEnd = cfg.tipY + (i % 2 === 0 ? -0.008 : 0.008) + Math.abs(sinT) * 0.012;
    const pMid1 = skullPt(th, 0.238, 0.008);
    const pMid2 = skullPt(th, 0.145, 0.014 + Math.sin(phase) * waveAmp * 0.28);
    const rLow = 0.020 + flareX * Math.abs(sinT) * 0.48 + flareZ * Math.max(0, -cosT) * 0.52;
    const pLow = skullPt(th, Math.max(0.055, yEnd + 0.095), rLow + Math.sin(phase + waveFreq) * waveAmp * 0.55);
    const pTipBase = skullPt(th, Math.max(0.043, yEnd), rLow + flareX * 0.65);
    const pTip: [number, number, number] = [
      pTipBase[0] + sinT * (flareX * 0.65 + Math.sin(phase + waveFreq * 1.8) * waveAmp),
      yEnd,
      pTipBase[2] + cosT * (flareZ * 0.55 + Math.cos(phase + waveFreq) * waveAmp * 0.45),
    ];

    addSheet(
      slot,
      mat,
      `${prefix}_Wave_${i}`,
      {
        points: [crownApexPt(th, 0.008, 0.001), pMid1, pMid2, pLow, pTip],
        wRoot: wMain * 0.55,
        wBelly: wMain,
        wTip: 0.0018,
        tRoot: tMain * 0.65,
        tBelly: tMain,
        tTip: 0.0014,
        bellyPos: 0.44,
        tipExp: 1.25,
        outStart: [sinT * 0.45, 0.85, cosT * 0.45],
        outEnd: [sinT * 0.96, 0.08, cosT * 0.96],
        edgePinch: cfg.edgePinch ?? 0.52,
        outerRidge: cfg.outerRidge ?? 0.16,
        innerFlatten: 0.62,
        lengthSegments: 26,
        radialSegments: 14,
      },
      volume,
    );
  }
}

/**
 * Adds a sleek sculpted thick wave strand framing either side of the face.
 */
function addFaceWaveLock(
  slot: THREE.Group,
  mat: THREE.Material,
  volume: number,
  name: string,
  points: [number, number, number][],
  wBelly = 0.022,
  tBelly = 0.009,
  outDir: [number, number, number] = [0, 0.12, 1],
  wTip = 0.0014,
  edgePinch = 0.46,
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
      tRoot: tBelly * 0.65,
      tBelly,
      tTip: Math.max(0.0008, wTip * 0.7),
      bellyPos: 0.42,
      tipExp: 1.32,
      outStart: outDir,
      edgePinch,
      outerRidge: 0.16,
      innerFlatten: 0.52,
      lengthSegments: 24,
      radialSegments: 14,
    },
    volume,
  );
}

// =============================================================================
// ROW 1 (R1C1 – R1C7): #53 – #59
// =============================================================================

/** #53 (R1C1) — Hime Cut Blunt Bangs + Flat Cheek Blocks + Outward-Flared Back */
function buildRef53HimeBluntFlare(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref53', 0.184, 0.068);
  addLongWaveCanopy(slot, mats.hair, v, 'Ref53_Back', {
    frontGapHalf: 0.88,
    tipY: -0.020,
    waveAmp: 0.004,
    flareX: 0.048,
    flareZ: 0.036,
    sheetCount: 18,
    wMain: 0.030,
    tMain: 0.0068,
    edgePinch: 0.58,
    outerRidge: 0.18,
  });

  // Crisp straight blunt brow bangs split cleanly into 6 sculptural strips
  const bangs = [-0.62, -0.37, -0.12, 0.12, 0.37, 0.62];
  bangs.forEach((th, idx) => {
    const p0 = crownApexPt(th * 0.45, 0.010, 0.001);
    const p1 = clearFront(skullPt(th * 0.85, 0.236, 0.008), 0.008);
    const p2 = clearFront(skullPt(th, 0.188, 0.010), 0.009);
    const p3 = clearFront(skullPt(th, 0.146, 0.008), 0.008);
    addSheet(
      slot,
      mats.hair,
      `Ref53_BluntBang_${idx}`,
      {
        points: [p0, p1, p2, p3],
        wRoot: 0.015,
        wBelly: 0.0175,
        wTip: 0.0115,
        tRoot: 0.0045,
        tBelly: 0.0060,
        tTip: 0.0038,
        bellyPos: 0.48,
        tipExp: 1.9,
        outStart: [Math.sin(th), 0.18, Math.cos(th)],
        edgePinch: 0.36,
        outerRidge: 0.08,
        innerFlatten: 0.70,
        lengthSegments: 18,
        radialSegments: 12,
      },
      v,
    );
  });

  // Signature flat rectangular jaw-length Hime cheek blocks + delicate flared side wisps
  ([-1, 1] as const).forEach((s) => {
    addSheet(
      slot,
      mats.hair,
      `Ref53_HimeBlock_${s > 0 ? 'R' : 'L'}`,
      {
        points: [
          crownApexPt(s * 0.55, 0.010, 0.001),
          skullPt(s * 0.84, 0.214, 0.010),
          skullPt(s * 0.88, 0.128, 0.015),
          [s * 0.118, 0.052, 0.042],
          [s * 0.116, -0.004, 0.044],
        ],
        wRoot: 0.018,
        wBelly: 0.022,
        wTip: 0.015,
        tRoot: 0.0055,
        tBelly: 0.0072,
        tTip: 0.0042,
        bellyPos: 0.50,
        tipExp: 1.85,
        outStart: [s * 0.82, 0.12, 0.55],
        edgePinch: 0.34,
        outerRidge: 0.12,
        innerFlatten: 0.65,
        lengthSegments: 22,
        radialSegments: 12,
      },
      v,
    );
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref53_SideFlare_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 1.15, 0.205, 0.009),
        skullPt(s * 1.24, 0.115, 0.014),
        [s * 0.136, 0.044, 0.002],
        [s * 0.172, 0.002, -0.014],
      ],
      0.015,
      0.006,
      [s * 0.92, 0.05, 0.36],
      0.0014,
    );
  });
}

/** #54 (R1C2) — Smooth Swept-Up High Vertical Topknot Bun */
function buildRef54HighTopknotBun(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const bunCenter: [number, number, number] = [0, 0.342, -0.044];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref54', 0.214, 0.078);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref54_Base', bunCenter, false);

  // Soft puffed forehead pompadour roll sweeping smoothly upward off the brow
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref54_FrontPuff',
    [
      clearFront([0, 0.214, 0.098], 0.007),
      clearFront([0, 0.258, 0.088], 0.011),
      [0, 0.296, 0.032],
      [0, 0.304, -0.028],
    ],
    0.068,
    0.022,
    [0, 0.65, 0.76],
    0.022,
    0.32,
  );

  // Tall slender vertical oval topknot bun
  addSculptedBun(slot, mats.hair, v, 'Ref54_Topknot', bunCenter, 0.038, 0.066, 0.040, false);
}

/** #55 (R1C3) — Wispy Side-Swept Bangs & Messy Mini Side-Bun */
function buildRef55MessySideBun(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const sideBun: [number, number, number] = [0.116, 0.214, -0.078];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref55', 0.194, 0.082);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref55_Up', sideBun, true);

  // Textured layered wispy swept bangs across forehead (right -> left)
  const bangSpecs = [
    { rTh: 0.42, tTh: -0.78, y: 0.140, w: 0.017 },
    { rTh: 0.32, tTh: -0.52, y: 0.132, w: 0.018 },
    { rTh: 0.18, tTh: -0.24, y: 0.128, w: 0.018 },
    { rTh: 0.04, tTh: 0.02, y: 0.132, w: 0.016 },
    { rTh: 0.12, tTh: 0.28, y: 0.138, w: 0.015 },
    { rTh: 0.32, tTh: 0.54, y: 0.144, w: 0.015 },
  ];
  bangSpecs.forEach((b, idx) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref55_Bang_${idx}`,
      [
        crownApexPt(b.rTh, 0.012, 0.002),
        clearFront(skullPt((b.rTh + b.tTh) * 0.45, 0.236, 0.012), 0.009),
        clearFront(skullPt(b.tTh, b.y + 0.036, 0.012), 0.009),
        clearFront(skullPt(b.tTh - 0.06, b.y, 0.008), 0.007),
      ],
      b.w,
      0.0055,
      [Math.sin(b.tTh), 0.12, Math.cos(b.tTh)],
      0.0010,
      0.66,
    );
  });

  // Delicate slim face-framing cheek locks
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref55_Cheek_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.88, 0.208, 0.009),
        skullPt(s * 0.94, 0.136, 0.011),
        skullPt(s * 0.86, 0.078, 0.009),
      ],
      0.012,
      0.005,
      [s * 0.82, 0.08, 0.56],
      0.0008,
    );
  });

  // Cute small messy spiky side-bun behind ear
  addSculptedBun(slot, mats.hair, v, 'Ref55_SideBun', sideBun, 0.034, 0.032, 0.034, true);
  // Extra playful fanned flicks bursting from the mini-bun
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref55_BunWisp_${i}`,
      [
        [sideBun[0], sideBun[1], sideBun[2]],
        [sideBun[0] + 0.038 + Math.cos(a) * 0.014, sideBun[1] + Math.sin(a) * 0.022, sideBun[2] - 0.014],
        [sideBun[0] + 0.068 + Math.cos(a) * 0.022, sideBun[1] + Math.sin(a) * 0.038 - 0.018, sideBun[2] - 0.024],
      ],
      0.0085,
      0.0032,
      [0.85, 0.35, -0.35],
      0.0006,
      0.72,
    );
  }
}

/** #56 (R1C4) — Retro Thick Side-Flip Swoop + Sleek Long Back */
function buildRef56RetroFlipLong(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref56', 0.200, 0.056);
  addLongWaveCanopy(slot, mats.hair, v, 'Ref56_Back', {
    frontGapHalf: 1.05,
    tipY: -0.024,
    waveAmp: 0.005,
    flareX: 0.018,
    flareZ: 0.018,
    sheetCount: 16,
    wMain: 0.034,
    tMain: 0.0085,
    edgePinch: 0.42,
    outerRidge: 0.10,
  });

  // Plump rounded retro side-flip swoop curving boldly to viewer's left (-X)
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref56_RetroSwoopMain',
    [
      clearFront(skullPt(0.45, 0.244, 0.009), 0.008),
      clearFront(skullPt(0.05, 0.228, 0.018), 0.013),
      clearFront(skullPt(-0.48, 0.206, 0.022), 0.015),
      clearFront(skullPt(-0.88, 0.184, 0.018), 0.011),
    ],
    0.042,
    0.019,
    [-0.35, 0.32, 0.88],
    0.009,
    0.34,
  );
  // Secondary tucked retro curl ridge beside main swoop
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref56_RetroSwoopTail',
    [
      clearFront(skullPt(-0.48, 0.206, 0.020), 0.012),
      skullPt(-0.96, 0.168, 0.018),
      skullPt(-1.18, 0.132, 0.014),
    ],
    0.022,
    0.010,
    [-0.86, 0.18, 0.46],
    0.0014,
    0.45,
  );
  // Smooth right temple sweep tucked cleanly behind right ear
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref56_RightTuck',
    [
      clearFront(skullPt(0.45, 0.244, 0.009), 0.008),
      skullPt(0.85, 0.206, 0.010),
      skullPt(1.22, 0.148, 0.010),
      skullPt(1.38, 0.095, 0.009),
    ],
    0.024,
    0.010,
    [0.85, 0.15, 0.50],
    0.004,
    0.42,
  );
}

/** #57 (R1C5) — Sporty Visor Headband, Tall Flame Topknot & Long Curvy Side Locks */
function buildRef57VisorFlameTopknot(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const bunPos: [number, number, number] = [0, 0.348, -0.022];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref57', 0.204, 0.088);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref57_Up', bunPos, false);

  // Sporty headband/visor ring wrapping head + sculpted curved front brim
  const bandGeom = new THREE.TorusGeometry(0.119, 0.016, 12, 34);
  bandGeom.scale(1.01, 1.0, 1.11);
  bandGeom.rotateX(Math.PI / 2 - 0.16);
  const band = new THREE.Mesh(bandGeom, mats.hair);
  band.name = 'Ref57_VisorBand';
  band.position.set(0, 0.214, -0.014);
  band.castShadow = true;
  band.receiveShadow = true;
  slot.add(band);

  // Curved projecting visor bill over brow
  const visorShape = new THREE.Shape();
  visorShape.moveTo(-0.112, 0);
  visorShape.quadraticCurveTo(0, 0.092, 0.112, 0);
  visorShape.quadraticCurveTo(0, 0.024, -0.112, 0);
  const visorGeom = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 20,
  });
  visorGeom.rotateX(Math.PI / 2 + 0.14);
  const visor = new THREE.Mesh(visorGeom, mats.hair);
  visor.name = 'Ref57_VisorBrim';
  visor.position.set(0, 0.206, 0.094);
  visor.castShadow = true;
  visor.receiveShadow = true;
  slot.add(visor);

  // Tall flame-tipped topknot bun + tie band
  addSculptedBun(slot, mats.hair, v, 'Ref57_Topknot', bunPos, 0.056, 0.068, 0.054, false);
  // Swept flame spire crowning the topknot
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref57_FlameTip',
    [
      [0, 0.376, -0.024],
      [0.008, 0.418, -0.032],
      [0.018, 0.452, -0.044],
    ],
    0.026,
    0.014,
    [0.12, 0.35, 0.92],
    0.0012,
    0.58,
  );

  // Two signature thick curvy shoulder-length S-locks draping over both cheeks
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref57_CurvySideLock_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.96, 0.205, 0.016),
        [s * 0.132, 0.118, 0.042],
        [s * 0.156, 0.022, 0.034],
        [s * 0.134, -0.048, 0.044],
        [s * 0.104, -0.098, 0.048],
      ],
      0.034,
      0.022,
      [s * 0.85, 0.05, 0.52],
      0.0020,
      0.34,
    );
  });
}

/** #58 (R1C6) — Voluminous Wavy Side-Part Long */
function buildRef58WavySidePartLong(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref58', 0.194, 0.060);
  addLongWaveCanopy(slot, mats.hair, v, 'Ref58_Back', {
    frontGapHalf: 0.72,
    tipY: -0.068,
    waveAmp: 0.022,
    waveFreq: 1.8,
    flareX: 0.046,
    flareZ: 0.028,
    sheetCount: 20,
    wMain: 0.034,
    tMain: 0.0076,
    edgePinch: 0.48,
    outerRidge: 0.16,
  });

  // Dramatic lifted side-part crest sweeping from viewer's right (+X) across toward left (-X)
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref58_PartLiftLeft',
    [
      clearFront(skullPt(0.32, 0.258, 0.012), 0.010),
      clearFront(skullPt(-0.18, 0.256, 0.020), 0.014),
      clearFront(skullPt(-0.68, 0.214, 0.022), 0.014),
      [-0.128, 0.118, 0.054],
      [-0.146, 0.022, 0.028],
      [-0.172, -0.046, 0.008],
    ],
    0.038,
    0.016,
    [-0.45, 0.25, 0.85],
    0.0018,
    0.42,
  );
  // Swept right curtain lock with delicate inward cheek hook
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref58_RightWave',
    [
      clearFront(skullPt(0.36, 0.258, 0.010), 0.009),
      clearFront(skullPt(0.76, 0.218, 0.016), 0.011),
      [0.126, 0.120, 0.048],
      [0.142, 0.022, 0.022],
      [0.162, -0.052, 0.002],
    ],
    0.034,
    0.015,
    [0.52, 0.20, 0.82],
    0.0016,
    0.44,
  );
  // Delicate face-framing cheek curl wisp on viewer's right
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref58_RightWisp',
    [
      skullPt(0.55, 0.208, 0.014),
      [0.104, 0.148, 0.072],
      [0.074, 0.110, 0.078],
    ],
    0.011,
    0.005,
    [0.45, 0.12, 0.88],
    0.0008,
    0.62,
  );
}

/** #59 (R1C7) — Lush Center-Parted Flowing Long Curtain Waves */
function buildRef59CenterDrapeWaves(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref59', 0.194, 0.052);
  addLongWaveCanopy(slot, mats.hair, v, 'Ref59_Back', {
    frontGapHalf: 0.62,
    tipY: -0.088,
    waveAmp: 0.026,
    waveFreq: 2.0,
    flareX: 0.056,
    flareZ: 0.032,
    sheetCount: 22,
    wMain: 0.036,
    tMain: 0.0095,
    edgePinch: 0.38,
    outerRidge: 0.12,
  });

  // Tall plump center-parted flowing S-waves draping smoothly over both sides of face
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref59_OuterDrape_${s > 0 ? 'R' : 'L'}`,
      [
        crownApexPt(s * 0.08, 0.014, 0.012),
        clearFront(skullPt(s * 0.48, 0.242, 0.022), 0.014),
        [s * 0.132, 0.144, 0.068],
        [s * 0.122, 0.052, 0.052],
        [s * 0.168, -0.026, 0.034],
        [s * 0.148, -0.092, 0.020],
      ],
      0.044,
      0.020,
      [s * 0.56, 0.18, 0.80],
      0.0022,
      0.32,
    );
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref59_InnerWave_${s > 0 ? 'R' : 'L'}`,
      [
        crownApexPt(s * 0.14, 0.016, 0.008),
        skullPt(s * 0.72, 0.194, 0.018),
        [s * 0.148, 0.082, 0.026],
        [s * 0.188, -0.016, -0.004],
        [s * 0.164, -0.086, -0.024],
      ],
      0.036,
      0.016,
      [s * 0.82, 0.12, 0.55],
      0.0018,
      0.36,
    );
  });
}

// =============================================================================
// ROW 2 (R2C1 – R2C7): #60 – #66
// =============================================================================

/** #60 (R2C1) — Soft Parted Bangs & Long Side Shoulder Braid */
function buildRef60SoftBangsSideBraid(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref60', 0.194, 0.068);
  addApexShortCanopy(slot, mats.hair, v, 'Ref60_Crown', {
    clearEars: true,
    sweepSign: 1,
    frontGapHalf: 0.78,
    napeDrop: -0.008,
    sideDrop: 0.0,
  });

  // Soft parted layered bangs swept delicately to both brows
  ([-1, 1] as const).forEach((s) => {
    const specs = [
      { th: 0.18, y: 0.144, w: 0.019 },
      { th: 0.48, y: 0.140, w: 0.020 },
      { th: 0.80, y: 0.132, w: 0.019 },
    ];
    specs.forEach((b, idx) => {
      addFaceWaveLock(
        slot,
        mats.hair,
        v,
        `Ref60_Bang_${s > 0 ? 'R' : 'L'}_${idx}`,
        [
          crownApexPt(s * 0.10, 0.010, 0.004),
          clearFront(skullPt(s * (b.th * 0.65), 0.232, 0.011), 0.008),
          clearFront(skullPt(s * b.th, b.y + 0.038, 0.013), 0.010),
          clearFront(skullPt(s * (b.th + 0.08), b.y, 0.009), 0.007),
        ],
        b.w,
        0.0068,
        [Math.sin(s * b.th), 0.16, Math.cos(s * b.th)],
        0.0010,
        0.56,
      );
    });
  });

  // Single long slender plaited braid draped gracefully behind viewer's right ear & shoulder
  addSculptedBraid(
    slot,
    mats.hair,
    v,
    'Ref60_SideBraid',
    [
      [0.068, 0.098, -0.072],
      [0.094, 0.012, -0.056],
      [0.104, -0.078, -0.030],
      [0.112, -0.168, -0.012],
      [0.118, -0.244, 0.002],
    ],
    { baseRadius: 0.020, tipRadius: 0.008, plaitCount: 15, tasselLen: 0.038 },
  );
}

/** #61 (R2C2) — Layered Short Bob with Thick Sculpted Petal/Leaf Bangs */
function buildRef61LeafPetalBob(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref61', 0.184, 0.064);
  addApexShortCanopy(slot, mats.hair, v, 'Ref61_Back', {
    clearEars: false,
    sweepSign: 0,
    frontGapHalf: 0.92,
    napeDrop: -0.024,
    sideDrop: -0.028,
  });

  // Signature thick sculpted leaf/petal bangs parting softly above brow
  const petals = [
    { th0: -0.12, th1: -0.46, y: 0.122, w: 0.024 },
    { th0: 0.0, th1: -0.06, y: 0.118, w: 0.025 },
    { th0: 0.12, th1: 0.44, y: 0.126, w: 0.024 },
  ];
  petals.forEach((p, idx) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref61_Petal_${idx}`,
      [
        crownApexPt(p.th0, 0.012, 0.004),
        clearFront(skullPt((p.th0 + p.th1) * 0.48, 0.228, 0.015), 0.010),
        clearFront(skullPt(p.th1, p.y + 0.046, 0.018), 0.012),
        clearFront(skullPt(p.th1 * 1.05, p.y, 0.011), 0.008),
      ],
      p.w,
      0.0105,
      [Math.sin(p.th1), 0.15, Math.cos(p.th1)],
      0.0012,
      0.56,
    );
  });

  // Plump chin-length straight tucked cheek curtains
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref61_SideBob_${s > 0 ? 'R' : 'L'}`,
      [
        crownApexPt(s * 0.35, 0.012, 0.002),
        skullPt(s * 0.94, 0.212, 0.014),
        skullPt(s * 1.04, 0.120, 0.018),
        [s * 0.106, 0.036, 0.016],
      ],
      0.036,
      0.014,
      [s * 0.88, 0.06, 0.46],
      0.0024,
      0.44,
    );
  });
}

/** #62 (R2C3) — High Swept Ponytail & Feathered Cheek Locks */
function buildRef62HighPonyFeathered(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const ponyOrigin: [number, number, number] = [0.022, 0.258, -0.108];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref62', 0.194, 0.088);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref62_Up', ponyOrigin, true);

  // Feathered diagonal side bangs sweeping across brow
  const bangs = [
    { r: 0.24, t: -0.62, y: 0.132, w: 0.020 },
    { r: 0.18, t: -0.34, y: 0.126, w: 0.021 },
    { r: 0.08, t: -0.06, y: 0.122, w: 0.019 },
    { r: 0.18, t: 0.36, y: 0.134, w: 0.019 },
    { r: 0.36, t: 0.68, y: 0.140, w: 0.018 },
  ];
  bangs.forEach((b, idx) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref62_Bang_${idx}`,
      [
        crownApexPt(b.r, 0.010, 0.003),
        clearFront(skullPt((b.r + b.t) * 0.5, 0.232, 0.013), 0.009),
        clearFront(skullPt(b.t, b.y + 0.038, 0.013), 0.009),
        clearFront(skullPt(b.t - 0.06, b.y, 0.008), 0.007),
      ],
      b.w,
      0.0065,
      [Math.sin(b.t), 0.14, Math.cos(b.t)],
      0.0010,
      0.64,
    );
  });

  // Slim pointed cheek locks framing both sides of the jaw
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref62_CheekLock_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.86, 0.214, 0.010),
        skullPt(s * 0.90, 0.134, 0.012),
        [s * 0.096, 0.064, 0.056],
      ],
      0.013,
      0.0055,
      [s * 0.78, 0.08, 0.62],
      0.0009,
      0.62,
    );
  });

  // Bouncy high arched ponytail flaring out and down behind upper crown
  addSculptedPonytail(slot, mats.hair, v, 'Ref62_HighPony', ponyOrigin, [
    [0.056, 0.296, -0.158],
    [0.094, 0.246, -0.204],
    [0.106, 0.162, -0.220],
    [0.092, 0.072, -0.206],
  ], {
    tieRadius: 0.016,
    strandCount: 7,
    mainWidth: 0.024,
    mainThick: 0.0072,
    fanSpread: 0.022,
    outDir: [0.45, 0.42, -0.78],
  });
}

/** #63 (R2C4) — Sleek Pulled-Back Center Part & Delicate Cheek Tendrils */
function buildRef63SlickCenterTendrils(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const gatherPos: [number, number, number] = [0, 0.166, -0.128];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref63', 0.216, 0.086);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref63_Pull', gatherPos, true);
  // Subtle neat low gathered knot at back nape
  addSculptedBun(slot, mats.hair, v, 'Ref63_NapeKnot', gatherPos, 0.032, 0.030, 0.028, false);

  // Two signature long delicate curved antenna tendrils framing both cheeks
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref63_Tendril_${s > 0 ? 'R' : 'L'}`,
      [
        clearFront(skullPt(s * 0.18, 0.226, 0.008), 0.007),
        clearFront(skullPt(s * 0.64, 0.194, 0.012), 0.010),
        [s * 0.108, 0.118, 0.068],
        [s * 0.104, 0.048, 0.062],
        [s * 0.086, -0.004, 0.058],
      ],
      0.011,
      0.0052,
      [s * 0.65, 0.10, 0.75],
      0.0007,
      0.60,
    );
  });
}

/** #64 (R2C5) — Ultra-Tall Waterfall Ponytail & Long Side Locks */
function buildRef64TallWaterfallPony(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const ponyOrigin: [number, number, number] = [0, 0.270, -0.098];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref64', 0.196, 0.086);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref64_Up', ponyOrigin, true);

  // Smooth plump rounded side-swept curtain bangs across forehead
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref64_MainSweepBang',
    [
      clearFront(skullPt(-0.46, 0.238, 0.012), 0.010),
      clearFront(skullPt(-0.08, 0.194, 0.019), 0.013),
      clearFront(skullPt(0.42, 0.158, 0.020), 0.012),
      clearFront(skullPt(0.76, 0.140, 0.014), 0.009),
    ],
    0.046,
    0.015,
    [0.24, 0.22, 0.94],
    0.008,
    0.36,
  );
  // Crisp long pointed cheek-framing locks past the jawline
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref64_SideLock_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.62, 0.228, 0.012),
        skullPt(s * 0.88, 0.146, 0.016),
        [s * 0.106, 0.056, 0.062],
        [s * 0.090, -0.032, 0.058],
      ],
      0.024,
      0.010,
      [s * 0.68, 0.08, 0.72],
      0.0009,
      0.56,
    );
  });

  // Ultra-tall sweeping waterfall ponytail arching high above crown down the back
  addSculptedPonytail(slot, mats.hair, v, 'Ref64_WaterfallPony', ponyOrigin, [
    [0, 0.352, -0.140],
    [0, 0.268, -0.196],
    [0, 0.132, -0.208],
    [0, -0.028, -0.194],
    [0, -0.152, -0.172],
  ], {
    tieRadius: 0.020,
    strandCount: 7,
    mainWidth: 0.038,
    mainThick: 0.016,
    fanSpread: 0.018,
    outDir: [0, 0.28, -0.96],
  });
}

/** #65 (R2C6) — Rounded Dome Bob with Cute Short Micro-Bangs */
function buildRef65DomeBobMicro(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref65', 0.192, 0.054);

  // Smooth rounded bell-shaped bob shell curving snugly inward at chin/jawline
  const count = 20;
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const th = wrapAngle(0.76 + u * (Math.PI * 2 - 1.52));
    const sinT = Math.sin(th);
    const cosT = Math.cos(th);
    const pTop = crownApexPt(th, 0.008, 0.002);
    const pShoulder = skullPt(th, 0.220, 0.018);
    const pBelly = skullPt(th, 0.118, 0.036);
    const pInward = skullPt(th, 0.044, 0.012);
    addSheet(
      slot,
      mats.hair,
      `Ref65_Dome_${i}`,
      {
        points: [pTop, pShoulder, pBelly, pInward],
        wRoot: 0.020,
        wBelly: 0.036,
        wTip: 0.014,
        tRoot: 0.007,
        tBelly: 0.014,
        tTip: 0.005,
        bellyPos: 0.56,
        tipExp: 1.5,
        outStart: [sinT * 0.45, 0.85, cosT * 0.45],
        outEnd: [sinT * 0.96, -0.10, cosT * 0.96],
        edgePinch: 0.30,
        outerRidge: 0.06,
        innerFlatten: 0.55,
        lengthSegments: 22,
        radialSegments: 14,
      },
      v,
    );
  }

  // Cute straight short micro-bangs exposing the eyebrows
  const bangThetas = [-0.56, -0.34, -0.12, 0.12, 0.34, 0.56];
  bangThetas.forEach((th, idx) => {
    addSheet(
      slot,
      mats.hair,
      `Ref65_MicroBang_${idx}`,
      {
        points: [
          crownApexPt(th * 0.5, 0.008, 0.002),
          clearFront(skullPt(th * 0.85, 0.232, 0.012), 0.009),
          clearFront(skullPt(th, 0.180, 0.011), 0.009),
        ],
        wRoot: 0.016,
        wBelly: 0.019,
        wTip: 0.014,
        tRoot: 0.005,
        tBelly: 0.007,
        tTip: 0.004,
        bellyPos: 0.52,
        tipExp: 1.9,
        outStart: [Math.sin(th), 0.22, Math.cos(th)],
        edgePinch: 0.30,
        outerRidge: 0.06,
        innerFlatten: 0.65,
        lengthSegments: 16,
        radialSegments: 10,
      },
      v,
    );
  });
}

/** #66 (R2C7) — Lush Billowing Layered Cloud-Wave Curls (stacked hair strands, zero spheres) */
function buildRef66SculptedCloudCurls(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref66', 0.200, 0.060);
  addCrownPolePatch(slot, mats.hair, 'Ref66_Crown');

  // Deep undulating billowing wave canopy around crown, cheeks, and back shoulders
  addLongWaveCanopy(slot, mats.hair, v, 'Ref66_Canopy', {
    frontGapHalf: 0.72,
    tipY: 0.014,
    waveAmp: 0.022,
    waveFreq: 1.75,
    flareX: 0.048,
    flareZ: 0.032,
    sheetCount: 20,
    wMain: 0.034,
    tMain: 0.0095,
    edgePinch: 0.48,
    outerRidge: 0.18,
  });

  // Dramatic billowing asymmetrical side-swept curly bangs arching across forehead toward -X cheek
  const browSweeps: Array<{ pts: [number, number, number][]; w: number; t: number; out: [number, number, number] }> = [
    {
      pts: [
        crownApexPt(0.32, 0.014, 0.012),
        clearFront(skullPt(0.06, 0.236, 0.026), 0.014),
        clearFront(skullPt(-0.42, 0.194, 0.034), 0.015),
        [-0.122, 0.132, 0.036],
        [-0.132, 0.062, 0.018],
      ],
      w: 0.034,
      t: 0.011,
      out: [-0.45, 0.28, 0.85],
    },
    {
      pts: [
        crownApexPt(0.10, 0.014, 0.014),
        clearFront(skullPt(-0.22, 0.244, 0.028), 0.014),
        clearFront(skullPt(-0.68, 0.198, 0.036), 0.015),
        [-0.138, 0.118, 0.014],
        [-0.106, 0.036, -0.012],
      ],
      w: 0.032,
      t: 0.010,
      out: [-0.72, 0.22, 0.66],
    },
    {
      pts: [
        crownApexPt(0.48, 0.014, 0.010),
        clearFront(skullPt(0.56, 0.228, 0.024), 0.013),
        [0.128, 0.172, 0.032],
        [0.136, 0.102, 0.004],
        [0.104, 0.044, -0.024],
      ],
      w: 0.032,
      t: 0.010,
      out: [0.80, 0.22, 0.56],
    },
  ];
  browSweeps.forEach((bs, idx) => {
    addFaceWaveLock(slot, mats.hair, v, `Ref66_WaveSweep_${idx}`, bs.pts, bs.w, bs.t, bs.out, 0.003, 0.44);
  });

  // Outer stacked layers of curly hair strand clusters forming voluminous billowing curls
  const curlClusters: Array<{ c: [number, number, number]; n: [number, number, number]; r: number }> = [
    { c: [-0.072, 0.252, 0.028], n: [-0.55, 0.65, 0.52], r: 0.046 },
    { c: [0.074, 0.256, 0.024], n: [0.55, 0.65, 0.52], r: 0.044 },
    { c: [-0.016, 0.264, 0.048], n: [-0.15, 0.72, 0.68], r: 0.044 },
    { c: [-0.122, 0.188, 0.026], n: [-0.88, 0.28, 0.38], r: 0.048 },
    { c: [-0.144, 0.118, 0.010], n: [-0.96, 0.10, 0.26], r: 0.048 },
    { c: [-0.116, 0.048, -0.008], n: [-0.92, -0.15, 0.36], r: 0.044 },
    { c: [0.122, 0.194, 0.012], n: [0.90, 0.28, 0.32], r: 0.044 },
    { c: [0.132, 0.124, -0.010], n: [0.94, 0.10, 0.22], r: 0.044 },
    { c: [0.108, 0.056, -0.028], n: [0.88, -0.15, -0.25], r: 0.040 },
    { c: [0.0, 0.214, -0.108], n: [0.0, 0.32, -0.94], r: 0.050 },
    { c: [-0.078, 0.142, -0.104], n: [-0.52, 0.12, -0.84], r: 0.046 },
    { c: [0.078, 0.142, -0.104], n: [0.52, 0.12, -0.84], r: 0.046 },
    { c: [0.0, 0.082, -0.106], n: [0.0, -0.05, -0.99], r: 0.048 },
  ];
  curlClusters.forEach((cl, idx) => {
    addCurlyStrandCluster(slot, mats.hair, {
      center: cl.c,
      normal: cl.n,
      flowDir: [0, -0.85, -0.35],
      radius: cl.r,
      strandCount: 5,
      strandWidth: 0.0052,
      strandThick: 0.0024,
      volume: v,
      seed: idx * 1.91 + 3.4,
      namePrefix: `Ref66_CurlStack_${idx}`,
    });
  });
}

// =============================================================================
// ROW 3 (R3C1 – R3C7): #67 – #73
// =============================================================================

/** #67 (R3C1) — Retro Parted Wavy Short Bob */
function buildRef67PartedWavyShort(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref67', 0.204, 0.060);
  addApexShortCanopy(slot, mats.hair, v, 'Ref67_Back', {
    clearEars: false,
    sweepSign: 0,
    frontGapHalf: 0.88,
    napeDrop: -0.026,
    sideDrop: -0.022,
  });

  // Sculpted retro wavy curtains sweeping off-center down both sides of the open brow
  ([-1, 1] as const).forEach((s) => {
    const ridges = [
      { th0: 0.18, th1: 0.72, yEnd: 0.064, w: 0.026, t: 0.011, r: 0.020 },
      { th0: 0.42, th1: 1.04, yEnd: 0.056, w: 0.028, t: 0.012, r: 0.022 },
      { th0: 0.68, th1: 1.38, yEnd: 0.054, w: 0.026, t: 0.011, r: 0.018 },
    ];
    ridges.forEach((rg, idx) => {
      addFaceWaveLock(
        slot,
        mats.hair,
        v,
        `Ref67_Wave_${s > 0 ? 'R' : 'L'}_${idx}`,
        [
          crownApexPt(s * rg.th0, 0.012, 0.008),
          clearFront(skullPt(s * (rg.th0 + 0.24), 0.224, rg.r), 0.012),
          skullPt(s * rg.th1, 0.148, rg.r + 0.010),
          skullPt(s * (rg.th1 + 0.06), 0.098, rg.r * 0.7),
          skullPt(s * (rg.th1 - 0.04), rg.yEnd, 0.009),
        ],
        rg.w,
        rg.t,
        [Math.sin(s * rg.th1), 0.14, Math.cos(s * rg.th1)],
        0.008,
        0.34,
      );
    });
  });
}

/** #68 (R3C2) — Tall Layered Beehive Chignon Updo */
function buildRef68TallBeehiveUpdo(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const bunBase: [number, number, number] = [0, 0.308, -0.026];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref68', 0.212, 0.082);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref68_Up', bunBase, false);

  // Stacked double-tier sculpted beehive chignon towering cleanly on crown
  addSculptedBun(slot, mats.hair, v, 'Ref68_LowerTier', [0, 0.312, -0.024], 0.064, 0.046, 0.058, false);
  addSculptedBun(slot, mats.hair, v, 'Ref68_UpperTier', [0, 0.366, -0.020], 0.050, 0.056, 0.048, false);
  // Swept horizontal wrap band around the waist of the tall beehive
  const wrapPts: [number, number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    wrapPts.push([Math.sin(a) * 0.060, 0.334 + Math.sin(a * 2) * 0.005, -0.022 + Math.cos(a) * 0.054]);
  }
  addFaceWaveLock(slot, mats.hair, v, 'Ref68_WaistWrap', wrapPts, 0.018, 0.008, [0, 0.4, 0.9], 0.010, 0.35);
}

/** #69 (R3C3) — Braided Crown Updo & Low Nape Chignon */
function buildRef69BraidedCrownChignon(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const chignonPos: [number, number, number] = [0, 0.128, -0.130];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref69', 0.200, 0.086);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref69_Pull', chignonPos, true);

  // Two lush diagonal twisted braid crowns draping gracefully across forehead & temples
  ([-1, 1] as const).forEach((s) => {
    addSculptedBraid(
      slot,
      mats.hair,
      v,
      `Ref69_CrownTwist_${s > 0 ? 'R' : 'L'}`,
      [
        clearFront(skullPt(s * 0.08, 0.236, 0.018), 0.014),
        clearFront(skullPt(s * 0.60, 0.214, 0.020), 0.015),
        skullPt(s * 1.18, 0.184, 0.020),
        skullPt(s * 1.88, 0.148, 0.016),
        [s * 0.042, 0.128, -0.124],
      ],
      { baseRadius: 0.028, tipRadius: 0.014, plaitCount: 9, bandAt: 0.94, tasselLen: 0.010 },
    );
    // Secondary softer upper twist wave adding richness along the crown
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref69_UpperRoll_${s > 0 ? 'R' : 'L'}`,
      [
        crownApexPt(s * 0.10, 0.012, 0.014),
        skullPt(s * 0.72, 0.242, 0.018),
        skullPt(s * 1.54, 0.194, 0.016),
        [s * 0.036, 0.136, -0.120],
      ],
      0.026,
      0.012,
      [s * 0.78, 0.35, 0.52],
      0.006,
      0.34,
    );
  });

  // Soft low tucked nape chignon bun
  addSculptedBun(slot, mats.hair, v, 'Ref69_LowChignon', chignonPos, 0.042, 0.044, 0.036, false);
}

/** #70 (R3C4) — Deep Side-Swept Rounded Bangs & Low Shoulder Braid */
function buildRef70SideSweptLowBraid(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref70', 0.198, 0.072);
  addApexShortCanopy(slot, mats.hair, v, 'Ref70_Crown', {
    clearEars: true,
    sweepSign: -1,
    frontGapHalf: 0.85,
    napeDrop: -0.008,
    sideDrop: 0.0,
  });

  // Plump rounded side-swept bangs draping smoothly from viewer's right -> left brow
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref70_SideSweepMain',
    [
      crownApexPt(0.32, 0.010, 0.010),
      clearFront(skullPt(0.08, 0.236, 0.018), 0.013),
      clearFront(skullPt(-0.46, 0.194, 0.022), 0.015),
      clearFront(skullPt(-0.92, 0.156, 0.016), 0.011),
      skullPt(-1.26, 0.126, 0.012),
    ],
    0.046,
    0.018,
    [-0.36, 0.28, 0.88],
    0.008,
    0.34,
  );
  // Subtle opposite right temple tuck
  addFaceWaveLock(
    slot,
    mats.hair,
    v,
    'Ref70_RightCurtain',
    [
      crownApexPt(0.32, 0.010, 0.008),
      clearFront(skullPt(0.76, 0.208, 0.014), 0.011),
      skullPt(1.24, 0.148, 0.012),
      skullPt(1.48, 0.098, 0.010),
    ],
    0.028,
    0.012,
    [0.82, 0.16, 0.54],
    0.004,
    0.38,
  );

  // Classic plump plaited braid draped forward over shoulder (+X)
  addSculptedBraid(
    slot,
    mats.hair,
    v,
    'Ref70_LowBraid',
    [
      [0.068, 0.104, -0.072],
      [0.096, 0.026, -0.046],
      [0.106, -0.044, -0.010],
      [0.114, -0.108, 0.024],
    ],
    { baseRadius: 0.024, tipRadius: 0.010, plaitCount: 11, tasselLen: 0.032 },
  );
}

/** #71 (R3C5) — Adorable Puff/Scallop Bangs & Twin Angled Braids */
function buildRef71PuffBangsTwinBraids(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref71', 0.194, 0.078);
  addApexShortCanopy(slot, mats.hair, v, 'Ref71_Crown', {
    clearEars: true,
    sweepSign: 0,
    frontGapHalf: 0.90,
    napeDrop: -0.006,
    sideDrop: -0.004,
  });

  // Signature rounded scalloped/puff bangs lining the whole brow
  const puffs = [-0.66, -0.44, -0.22, 0.0, 0.22, 0.44, 0.66];
  puffs.forEach((th, idx) => {
    const midLift = idx % 2 === 0 ? 0.016 : 0.019;
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref71_PuffBang_${idx}`,
      [
        crownApexPt(th * 0.52, 0.010, 0.006),
        clearFront(skullPt(th * 0.85, 0.236, midLift), 0.011),
        clearFront(skullPt(th, 0.180, midLift + 0.002), 0.012),
        clearFront(skullPt(th, 0.156, 0.008), 0.008),
      ],
      0.019,
      0.012,
      [Math.sin(th), 0.22, Math.cos(th)],
      0.009,
      0.28,
    );
  });

  // Two slender angled twin plaited braids flaring slightly outward past both shoulders
  ([-1, 1] as const).forEach((s) => {
    addSculptedBraid(
      slot,
      mats.hair,
      v,
      `Ref71_TwinBraid_${s > 0 ? 'R' : 'L'}`,
      [
        [s * 0.078, 0.104, -0.068],
        [s * 0.108, 0.028, -0.044],
        [s * 0.146, -0.036, -0.018],
        [s * 0.188, -0.098, 0.008],
      ],
      { baseRadius: 0.018, tipRadius: 0.008, plaitCount: 11, tasselLen: 0.030 },
    );
  });
}

/** #72 (R3C6) — Feathered Side-Part Bangs & Low Nape Braid */
function buildRef72FeatheredLowBraid(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  const gatherPos: [number, number, number] = [0, 0.098, -0.118];
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref72', 0.194, 0.084);
  addUpwardConvergingBunBase(slot, mats.hair, v, 'Ref72_Pull', gatherPos, true);

  // Delicate sweeping feathered bangs angled diagonally across forehead
  const bangs = [
    { r: 0.34, t: -0.68, y: 0.130, w: 0.018 },
    { r: 0.22, t: -0.34, y: 0.122, w: 0.019 },
    { r: 0.12, t: -0.02, y: 0.126, w: 0.018 },
    { r: 0.24, t: 0.36, y: 0.136, w: 0.017 },
    { r: 0.40, t: 0.72, y: 0.142, w: 0.017 },
  ];
  bangs.forEach((b, idx) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref72_Bang_${idx}`,
      [
        crownApexPt(b.r, 0.010, 0.004),
        clearFront(skullPt((b.r + b.t) * 0.5, 0.232, 0.011), 0.008),
        clearFront(skullPt(b.t, b.y + 0.042, 0.012), 0.009),
        clearFront(skullPt(b.t - 0.08, b.y, 0.007), 0.006),
      ],
      b.w,
      0.0055,
      [Math.sin(b.t), 0.12, Math.cos(b.t)],
      0.0008,
      0.66,
    );
  });

  // Delicate cheek-framing locks
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref72_Cheek_${s > 0 ? 'R' : 'L'}`,
      [
        skullPt(s * 0.88, 0.208, 0.010),
        skullPt(s * 0.94, 0.132, 0.011),
        [s * 0.094, 0.068, 0.056],
      ],
      0.012,
      0.0048,
      [s * 0.82, 0.08, 0.56],
      0.0007,
      0.62,
    );
  });

  // Neat low plaited nape braid falling down the center back
  addSculptedBraid(
    slot,
    mats.hair,
    v,
    'Ref72_NapeBraid',
    [
      gatherPos,
      [0, 0.022, -0.118],
      [0, -0.056, -0.112],
      [0, -0.128, -0.104],
    ],
    { baseRadius: 0.022, tipRadius: 0.009, plaitCount: 11, tasselLen: 0.032 },
  );
}

/** #73 (R3C7) — Sleek Center-Parted Long S-Wave Tendrils */
function buildRef73SleekPartedWaves(slot: THREE.Group, hair: HairConfig, mats: CharacterMaterialSet) {
  const v = hair.volume;
  addPulledBackBaseCap(slot, mats.hair, v, 'Ref73', 0.202, 0.052);
  addLongWaveCanopy(slot, mats.hair, v, 'Ref73_Back', {
    frontGapHalf: 0.72,
    tipY: -0.072,
    waveAmp: 0.022,
    waveFreq: 1.7,
    flareX: 0.054,
    flareZ: 0.030,
    sheetCount: 20,
    wMain: 0.034,
    tMain: 0.0080,
    edgePinch: 0.44,
    outerRidge: 0.14,
  });

  // Silky center-parted flowing S-wave ribbons gliding down past both shoulders
  ([-1, 1] as const).forEach((s) => {
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref73_InnerSWave_${s > 0 ? 'R' : 'L'}`,
      [
        crownApexPt(s * 0.08, 0.012, 0.006),
        clearFront(skullPt(s * 0.46, 0.214, 0.014), 0.010),
        [s * 0.108, 0.126, 0.068],
        [s * 0.112, 0.044, 0.064],
        [s * 0.148, -0.028, 0.052],
        [s * 0.172, -0.076, 0.036],
      ],
      0.026,
      0.012,
      [s * 0.62, 0.14, 0.78],
      0.0014,
      0.46,
    );
    addFaceWaveLock(
      slot,
      mats.hair,
      v,
      `Ref73_OuterCurtain_${s > 0 ? 'R' : 'L'}`,
      [
        crownApexPt(s * 0.16, 0.012, 0.004),
        skullPt(s * 0.80, 0.186, 0.014),
        [s * 0.132, 0.082, 0.036],
        [s * 0.178, -0.006, 0.008],
        [s * 0.198, -0.068, -0.016],
      ],
      0.034,
      0.014,
      [s * 0.84, 0.12, 0.52],
      0.0018,
      0.40,
    );
  });
}

// =============================================================================
// DISPATCHER & SELF-CONTAINED CHECK
// =============================================================================

export function isRef53To73Hair(style: HairFrontStyleId): boolean {
  return style.startsWith('ref_5') || style.startsWith('ref_6') || style.startsWith('ref_7')
    ? style !== 'ref_50_airy_low_twintails' &&
        style !== 'ref_51_windswept_blonde' &&
        style !== 'ref_52_petal_layered_bob'
    : false;
}

export function buildRef53To73FrontHair(
  slot: THREE.Group,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): boolean {
  switch (hair.frontStyle) {
    case 'ref_53_hime_blunt_flare':
      buildRef53HimeBluntFlare(slot, hair, mats);
      return true;
    case 'ref_54_high_topknot_bun':
      buildRef54HighTopknotBun(slot, hair, mats);
      return true;
    case 'ref_55_messy_side_bun':
      buildRef55MessySideBun(slot, hair, mats);
      return true;
    case 'ref_56_retro_flip_long':
      buildRef56RetroFlipLong(slot, hair, mats);
      return true;
    case 'ref_57_visor_flame_topknot':
      buildRef57VisorFlameTopknot(slot, hair, mats);
      return true;
    case 'ref_58_wavy_side_part_long':
      buildRef58WavySidePartLong(slot, hair, mats);
      return true;
    case 'ref_59_center_drape_waves':
      buildRef59CenterDrapeWaves(slot, hair, mats);
      return true;
    case 'ref_60_soft_bangs_side_braid':
      buildRef60SoftBangsSideBraid(slot, hair, mats);
      return true;
    case 'ref_61_leaf_petal_bob':
      buildRef61LeafPetalBob(slot, hair, mats);
      return true;
    case 'ref_62_high_pony_feathered':
      buildRef62HighPonyFeathered(slot, hair, mats);
      return true;
    case 'ref_63_slick_center_tendrils':
      buildRef63SlickCenterTendrils(slot, hair, mats);
      return true;
    case 'ref_64_tall_waterfall_pony':
      buildRef64TallWaterfallPony(slot, hair, mats);
      return true;
    case 'ref_65_dome_bob_micro':
      buildRef65DomeBobMicro(slot, hair, mats);
      return true;
    case 'ref_66_sculpted_cloud_curls':
      buildRef66SculptedCloudCurls(slot, hair, mats);
      return true;
    case 'ref_67_parted_wavy_short':
      buildRef67PartedWavyShort(slot, hair, mats);
      return true;
    case 'ref_68_tall_beehive_updo':
      buildRef68TallBeehiveUpdo(slot, hair, mats);
      return true;
    case 'ref_69_braided_crown_chignon':
      buildRef69BraidedCrownChignon(slot, hair, mats);
      return true;
    case 'ref_70_side_swept_low_braid':
      buildRef70SideSweptLowBraid(slot, hair, mats);
      return true;
    case 'ref_71_puff_bangs_twin_braids':
      buildRef71PuffBangsTwinBraids(slot, hair, mats);
      return true;
    case 'ref_72_feathered_low_braid':
      buildRef72FeatheredLowBraid(slot, hair, mats);
      return true;
    case 'ref_73_sleek_parted_waves':
      buildRef73SleekPartedWaves(slot, hair, mats);
      return true;
    default:
      return false;
  }
}
