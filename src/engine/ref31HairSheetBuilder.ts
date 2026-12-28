import * as THREE from 'three';
import { HairConfig } from '../types/character';
import { CharacterMaterialSet } from './materials';

interface SkullRing {
  y: number;
  rx: number;
  rz: number;
  oz: number;
  bulge: number;
}

const HEAD_SKULL_RINGS: SkullRing[] = [
  { y: 0.043, rx: 0.087, rz: 0.102, oz: -0.001, bulge: 0 },
  { y: 0.062, rx: 0.103, rz: 0.112, oz: -0.007, bulge: 0 },
  { y: 0.085, rx: 0.111, rz: 0.119, oz: -0.014, bulge: 0 },
  { y: 0.103, rx: 0.113, rz: 0.122, oz: -0.019, bulge: 0 },
  { y: 0.128, rx: 0.115, rz: 0.126, oz: -0.019, bulge: 0.002 },
  { y: 0.156, rx: 0.116, rz: 0.129, oz: -0.019, bulge: 0.005 },
  { y: 0.196, rx: 0.112, rz: 0.126, oz: -0.020, bulge: 0.005 },
  { y: 0.234, rx: 0.095, rz: 0.107, oz: -0.018, bulge: 0 },
  { y: 0.262, rx: 0.064, rz: 0.072, oz: -0.015, bulge: 0 },
  { y: 0.278, rx: 0.024, rz: 0.027, oz: -0.012, bulge: 0 },
];

function sampleSkullRing(y: number): SkullRing {
  if (y <= HEAD_SKULL_RINGS[0].y) return HEAD_SKULL_RINGS[0];
  const last = HEAD_SKULL_RINGS[HEAD_SKULL_RINGS.length - 1];
  if (y >= last.y) return last;
  for (let i = 0; i < HEAD_SKULL_RINGS.length - 1; i++) {
    const a = HEAD_SKULL_RINGS[i];
    const b = HEAD_SKULL_RINGS[i + 1];
    if (y >= a.y && y <= b.y) {
      const t = (y - a.y) / Math.max(1e-5, b.y - a.y);
      return {
        y,
        rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
        rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
        oz: THREE.MathUtils.lerp(a.oz, b.oz, t),
        bulge: THREE.MathUtils.lerp(a.bulge, b.bulge, t),
      };
    }
  }
  return last;
}

/**
 * Returns a point sitting cleanly on (or offset radially outward from) the actual skull ellipse
 * for a given angle `theta` (0 = +Z front, -PI/2 = -X viewer's left, +PI/2 = +X viewer's right, PI = -Z back)
 * and height `y`. Guarantees zero forehead clipping and crisp sheet separation!
 */
function skullPt(theta: number, y: number, offset = 0): [number, number, number] {
  const r = sampleSkullRing(THREE.MathUtils.clamp(y, 0.043, 0.278));
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  let x = sinT * r.rx;
  let z = cosT * r.rz + r.oz;
  if (r.bulge > 0 && cosT > 0) {
    z += Math.pow(cosT, 2.2) * r.bulge;
  }
  // Outward radial offset
  const dx = x;
  const dz = z - r.oz;
  const len = Math.hypot(dx, dz) || 1;
  x += (dx / len) * offset;
  z += (dz / len) * offset;
  return [x, y, z];
}

/**
 * Computes front surface Z on HeadCranium at exact (x, y) for forehead/bang clearance checks.
 */
function skullFrontZ(x: number, y: number): number {
  const r = sampleSkullRing(THREE.MathUtils.clamp(y, 0.043, 0.278));
  const sinT = THREE.MathUtils.clamp(x / Math.max(1e-4, r.rx), -0.98, 0.98);
  const cosT = Math.sqrt(Math.max(0.01, 1 - sinT * sinT));
  let z = cosT * r.rz + r.oz;
  if (r.bulge > 0 && cosT > 0) {
    z += Math.pow(cosT, 2.2) * r.bulge;
  }
  return z;
}

/**
 * Ensures a front point never dips closer than `minClear` in front of the bare forehead/brow surface.
 */
function clearFront([x, y, z]: [number, number, number], minClear = 0.0055): [number, number, number] {
  const r = sampleSkullRing(THREE.MathUtils.clamp(y, 0.043, 0.278));
  if (z > r.oz && Math.abs(x) < r.rx * 0.96) {
    const fz = skullFrontZ(x, y);
    if (z < fz + minClear) {
      return [x, y, fz + minClear];
    }
  }
  return [x, y, z];
}

interface SheetBladeOptions {
  /** Spine control points in Head local space (root -> mid arch -> sharp tip) */
  points: [number, number, number][];
  /** Half-width at root, widest belly, and tip */
  wRoot: number;
  wBelly: number;
  wTip?: number;
  /** Half-thickness at root, belly, and tip */
  tRoot: number;
  tBelly: number;
  tTip?: number;
  /** Normalized position [0..1] along length where the sheet reaches widest belly (default 0.36) */
  bellyPos?: number;
  /** Taper exponent toward the tip (higher = fuller blade longer, sharper sudden tip; lower = sleek needle) */
  tipExp?: number;
  /** Reference outward direction at root & tip so wide sweeping blades never twist or flip */
  outStart: [number, number, number];
  outEnd?: [number, number, number];
  /** Knife-edge sharpness on left/right edges (0.25 = soft ribbon, 0.65 = razor sculpted anime sheet) */
  edgePinch?: number;
  /** Optional subtle center ridge height on outer face (0 = smooth satin dome, 0.28 = crisp anime ridge) */
  outerRidge?: number;
  /** Flatten/cup factor on the inner face facing the skull (0 = symmetric, 0.55 = sleek flat/concave underside) */
  innerFlatten?: number;
  /** Subtle twist in radians from root to tip */
  twist?: number;
  /** Optional smooth inward tuck at root so sheets emerge seamlessly from the head */
  rootTuck?: boolean;
  /** Curve resolution */
  lengthSegments?: number;
  radialSegments?: number;
}

/**
 * Generates a single crisp, smooth, sculpted 3D anime hair sheet/blade ("lembar rambut"):
 * - Smooth satin outer face with optional soft central crest (no bumpy spaghetti flutes)
 * - Gently flattened/beveled inner face so sheets nest neatly over the head & cast clean shadows
 * - Pinched lateral edges tapering smoothly to a razor-crisp curved point
 */
function createHairSheetBlade(opts: SheetBladeOptions): THREE.BufferGeometry {
  const {
    points,
    wRoot,
    wBelly,
    wTip = 0.00045,
    tRoot,
    tBelly,
    tTip = 0.0004,
    bellyPos = 0.34,
    tipExp = 1.38,
    outStart,
    outEnd = outStart,
    edgePinch = 0.48,
    outerRidge = 0.16,
    innerFlatten = 0.42,
    twist = 0,
    rootTuck = true,
    lengthSegments = 28,
    radialSegments = 20,
  } = opts;

  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
    0.5,
  );

  const outA = new THREE.Vector3(outStart[0], outStart[1], outStart[2]).normalize();
  const outB = new THREE.Vector3(outEnd[0], outEnd[1], outEnd[2]).normalize();
  const refOut = new THREE.Vector3();
  const center = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = radialSegments + 1;

  for (let i = 0; i <= lengthSegments; i++) {
    const t = i / lengthSegments;
    curve.getPointAt(t, center);
    curve.getTangentAt(t, tangent).normalize();

    // Smoothly blend outward orientation vector along curve
    refOut.copy(outA).lerp(outB, t).normalize();
    side.crossVectors(refOut, tangent);
    if (side.lengthSq() < 1e-5) {
      const alt = Math.abs(tangent.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      side.crossVectors(alt, tangent);
    }
    side.normalize();
    normal.crossVectors(tangent, side).normalize();

    // Smooth width & thickness envelope
    let w: number;
    let th: number;
    if (t <= bellyPos) {
      const k = t / Math.max(1e-4, bellyPos);
      const s = k * k * (3 - 2 * k);
      w = THREE.MathUtils.lerp(wRoot, wBelly, s);
      th = THREE.MathUtils.lerp(tRoot, tBelly, s);
    } else {
      const k = (t - bellyPos) / Math.max(1e-4, 1 - bellyPos);
      const taper = 1 - Math.pow(k, tipExp);
      w = Math.max(wTip, wBelly * taper);
      th = Math.max(tTip, tBelly * (0.94 * taper + 0.06 * Math.max(0, 1 - k)));
    }

    // Subtle root fade-in so roots tuck cleanly inside the cropped hair cap
    let tuckOffset = 0;
    if (rootTuck && t < 0.16) {
      const rk = t / 0.16;
      const rs = rk * rk * (3 - 2 * rk);
      w *= THREE.MathUtils.lerp(0.58, 1.0, rs);
      th *= THREE.MathUtils.lerp(0.45, 1.0, rs);
      tuckOffset = (1 - rs) * tRoot * 0.45;
    }

    const angTw = twist * t;
    const cosTw = Math.cos(angTw);
    const sinTw = Math.sin(angTw);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const phi = u * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);

      // Sharp clean sculpted blade edges
      const edgeScale = 1 - edgePinch * Math.pow(Math.abs(cp), 1.85);
      // Smooth crowned outer face with subtle center anime ridge
      let ry: number;
      if (sp >= 0) {
        const ridge = Math.pow(sp, 2.2) * outerRidge * th * (1 - t * 0.45);
        ry = sp * th * edgeScale + ridge;
      } else {
        // Gently flattened/cupped inner face so underside casts clean sharp shadow
        const flatInner = 1 - innerFlatten * (1 - Math.abs(cp) * 0.35);
        ry = sp * th * edgeScale * flatInner;
      }
      ry -= tuckOffset;

      const rx = cp * w;
      const lx = rx * cosTw - ry * sinTw;
      const ly = rx * sinTw + ry * cosTw;

      positions.push(
        center.x + side.x * lx + normal.x * ly,
        center.y + side.y * lx + normal.y * ly,
        center.z + side.z * lx + normal.z * ly,
      );
      uvs.push(u, 1 - t);
    }
  }

  // CCW outward faces
  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const d = (i + 1) * cols + j;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  // Sharp tip cap
  const tipPos = curve.getPointAt(1);
  const tipIdx = positions.length / 3;
  positions.push(tipPos.x, tipPos.y, tipPos.z);
  uvs.push(0.5, 0);
  const lastRing = lengthSegments * cols;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(lastRing + j, lastRing + j + 1, tipIdx);
  }

  // Root cap
  const rootPos = curve.getPointAt(0);
  const rootTan = curve.getTangentAt(0).normalize();
  const rSide = new THREE.Vector3().crossVectors(outA, rootTan);
  if (rSide.lengthSq() < 1e-5) rSide.set(1, 0, 0).cross(rootTan);
  rSide.normalize();
  const rNorm = new THREE.Vector3().crossVectors(rootTan, rSide).normalize();
  const rTuck = rootTuck ? tRoot * 0.45 : 0;
  const rootIdx = positions.length / 3;
  positions.push(
    rootPos.x - rNorm.x * rTuck,
    rootPos.y - rNorm.y * rTuck,
    rootPos.z - rNorm.z * rTuck,
  );
  uvs.push(0.5, 1);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(rootIdx, j + 1, j);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  // Weld longitudinal wrap seam normals so satin light wraps cleanly with zero seam line
  const normAttr = geom.attributes.normal;
  for (let i = 0; i <= lengthSegments; i++) {
    const a = i * cols;
    const b = a + radialSegments;
    const nx = normAttr.getX(a) + normAttr.getX(b);
    const ny = normAttr.getY(a) + normAttr.getY(b);
    const nz = normAttr.getZ(a) + normAttr.getZ(b);
    const lenN = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(a, nx / lenN, ny / lenN, nz / lenN);
    normAttr.setXYZ(b, nx / lenN, ny / lenN, nz / lenN);
  }
  normAttr.needsUpdate = true;
  return geom;
}

function addSheet(
  parent: THREE.Group,
  mat: THREE.Material,
  name: string,
  opts: SheetBladeOptions,
  volume = 1.0,
): THREE.Mesh {
  const scaled: SheetBladeOptions = {
    ...opts,
    wRoot: opts.wRoot * volume,
    wBelly: opts.wBelly * volume,
    tRoot: opts.tRoot * volume,
    tBelly: opts.tBelly * volume,
  };
  const mesh = new THREE.Mesh(createHairSheetBlade(scaled), mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Tight close-cropped undercut skull cap tailored specifically for #31 Asym Swept Crest.
 * Matches the clean high forehead hairline, tapered temples right above both ears, and
 * snug rounded occiput so every sculpted hair sheet stands out crisply with cast shadows.
 */
function buildCroppedUndercutBaseCap(
  parent: THREE.Group,
  mat: THREE.Material,
  volume: number,
): void {
  const vEff = THREE.MathUtils.lerp(1.0, volume, 0.35);
  const capPosY = 0.160;
  const capPosZ = -0.018;
  const capRxBase = 0.1195 * vEff;
  const capRyBase = 0.1235 * (1 + (vEff - 1) * 0.4);
  const capRzBase = 0.132 * vEff;

  // Hairline stops (absTheta = 0 front center, PI back nape)
  const hairlineStops: Array<{ a: number; y: number }> = [
    { a: 0.0, y: 0.197 },    // Clean bare forehead band visible underneath hero bang
    { a: 0.44, y: 0.195 },   // Slight flat rounded arch across upper forehead
    { a: 0.80, y: 0.178 },   // Upper temple curve
    { a: 1.06, y: 0.148 },   // Crisp tapered temple edge
    { a: 1.28, y: 0.116 },   // Tapered sideburn corner neatly in front of ear
    { a: 1.56, y: 0.126 },   // Arches cleanly above ear top (y ~ 0.118)
    { a: 1.98, y: 0.094 },   // Sweeps neatly behind ear
    { a: 2.52, y: 0.070 },   // Lower occiput
    { a: Math.PI, y: 0.066 }, // Short clean nape
  ];

  const sampleHairlineY = (theta: number): number => {
    const absT = Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta)));
    for (let k = 0; k < hairlineStops.length - 1; k++) {
      const s0 = hairlineStops[k];
      const s1 = hairlineStops[k + 1];
      if (absT >= s0.a && absT <= s1.a) {
        const u = (absT - s0.a) / Math.max(1e-5, s1.a - s0.a);
        const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
        return THREE.MathUtils.lerp(s0.y, s1.y, ease);
      }
    }
    return hairlineStops[hairlineStops.length - 1].y;
  };

  const widthSegs = 68;
  const bodyRows = 30;
  const totalRows = bodyRows + 2;
  const stride = widthSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= totalRows; r++) {
    for (let c = 0; c <= widthSegs; c++) {
      const u = c / widthSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const targetY = sampleHairlineY(theta);

      const cosPhiMax = THREE.MathUtils.clamp((targetY - capPosY) / capRyBase, -0.92, 0.85);
      const phiMax = Math.acos(cosPhiMax);

      if (r <= bodyRows) {
        const vRow = r / bodyRows;
        const phi = vRow * phiMax;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);

        let x = sinP * sinT * capRxBase;
        let wy = cosP * capRyBase + capPosY;
        let wz = sinP * cosT * capRzBase + capPosZ;

        // Smooth hug toward actual skull contour so the cropped undercut feels sleek & tight
        const sk = sampleSkullRing(THREE.MathUtils.clamp(wy, 0.043, 0.278));
        const hugT = THREE.MathUtils.smoothstep(vRow, 0.58, 1.0);
        const minClear = THREE.MathUtils.lerp(0.0046, 0.0024, hugT);
        const targetRx = sk.rx + minClear;
        const targetRz = sk.rz + minClear + (cosT > 0 ? sk.bulge * Math.pow(cosT, 2.2) : 0);

        const dx = x / Math.max(1e-4, targetRx);
        const dz = (wz - sk.oz) / Math.max(1e-4, targetRz);
        const er = Math.hypot(dx, dz);
        if (er > 1e-4) {
          const desiredR = er < 1.0 ? 1.0 : THREE.MathUtils.lerp(er, 1.0, hugT * hugT * 0.92);
          const s = desiredR / er;
          x *= s;
          wz = sk.oz + (wz - sk.oz) * s;
        }

        // Prevent sharp top dome overhang
        if (wy > 0.278 + 0.006) {
          wy = THREE.MathUtils.lerp(wy, 0.278 + 0.006, 0.55);
        }

        positions.push(x, wy - capPosY, wz - capPosZ);
        uvs.push(u, 1 - vRow);
      } else if (r === bodyRows + 1) {
        // Beveled hairline rim sitting 1.6mm outside skin
        const wy = targetY - 0.0008;
        const sk = sampleSkullRing(THREE.MathUtils.clamp(wy, 0.043, 0.278));
        const bulge = cosT > 0 ? sk.bulge * Math.pow(cosT, 2.2) : 0;
        const x = sinT * (sk.rx + 0.0017);
        const wz = sk.oz + cosT * (sk.rz + bulge + 0.0017);
        positions.push(x, wy - capPosY, wz - capPosZ);
        uvs.push(u, 0.02);
      } else {
        // Clean inner tuck 2.4mm inside skull
        const wy = targetY + 0.0020;
        const sk = sampleSkullRing(THREE.MathUtils.clamp(wy, 0.043, 0.278));
        const bulge = cosT > 0 ? sk.bulge * Math.pow(cosT, 2.2) : 0;
        const x = sinT * Math.max(0.01, sk.rx - 0.0025);
        const wz = sk.oz + cosT * Math.max(0.01, sk.rz + bulge - 0.0025);
        positions.push(x, wy - capPosY, wz - capPosZ);
        uvs.push(u, 0);
      }
    }
  }

  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < widthSegs; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  // Smooth crown pole & weld seam normals
  const nAttr = geom.attributes.normal;
  for (let c = 0; c <= widthSegs; c++) {
    nAttr.setXYZ(c, 0, 1, 0);
  }
  for (let row = 1; row <= totalRows; row++) {
    const a = row * stride;
    const b = a + widthSegs;
    const nx = nAttr.getX(a) + nAttr.getX(b);
    const ny = nAttr.getY(a) + nAttr.getY(b);
    const nz = nAttr.getZ(a) + nAttr.getZ(b);
    const lenN = Math.hypot(nx, ny, nz) || 1;
    nAttr.setXYZ(a, nx / lenN, ny / lenN, nz / lenN);
    nAttr.setXYZ(b, nx / lenN, ny / lenN, nz / lenN);
  }
  nAttr.needsUpdate = true;

  const cap = new THREE.Mesh(geom, mat);
  cap.name = 'Ref31_UndercutBaseCap';
  cap.position.set(0, capPosY, capPosZ);
  cap.castShadow = true;
  cap.receiveShadow = true;
  parent.add(cap);
}

/**
 * Builds Hair #31 ("Asym Swept Crest Undercut") sheet-by-sheet from individually sculpted
 * tapered 3D hair blades arranged exactly like the user's reference image:
 *  - Clean tight cropped undercut base cap exposing the smooth forehead band & ears
 *  - Group A: Signature sweeping Hero Bang arching left-downward over the bare forehead to outer right-eye corner
 *  - Group B: Layered sweeping left-side crest fan (6 distinct curved shark-fin blades + crown peak tip)
 *  - Group C: Viewer's-right counter-directional rosette fan (7 distinct stacked leaf/feather blades fanning up-left)
 *  - Group D: Tapered tight side temple wisps framing above both ears
 *  - Group E: Full 360° crown & occiput layered sheets so side, 3/4, top, and back views stay sculptural
 */
export function buildRef31AsymSweptSpikes(
  slot: THREE.Group,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): void {
  const v = hair.volume;
  const len = THREE.MathUtils.clamp(hair.lengthScale ?? 1.0, 0.78, 1.25);
  const mat = mats.hair;

  // 0. Tight cropped undercut base hugging skull cleanly
  buildCroppedUndercutBaseCap(slot, mat, v);

  // Helper to apply subtle vertical stretch for hero tips with lengthScale slider
  const scaleDrop = (yBase: number, yRef: number) => yRef + (yBase - yRef) * len;

  // =========================================================================
  // GROUP A: SIGNATURE FOREGROUND HERO BANG
  // Thick smooth sculpted ribbon arching from upper-right crown over the bare
  // forehead and plunging gracefully downward to stop just beside the outer
  // corner of the viewer's left eye (character's right eye, -X).
  // =========================================================================
  addSheet(
    slot,
    mat,
    'Ref31_HeroBang_Main',
    {
      points: [
        clearFront([0.046, 0.246, 0.056], 0.008),
        clearFront([0.006, 0.248, 0.096], 0.014),
        clearFront([-0.044, 0.232, 0.112], 0.016),
        clearFront([-0.079, 0.192, 0.104], 0.015),
        clearFront([-0.090, scaleDrop(0.146, 0.220), 0.088], 0.013),
        clearFront([-0.080, scaleDrop(0.108, 0.220), 0.080], 0.011),
      ],
      wRoot: 0.0155,
      wBelly: 0.0185,
      wTip: 0.00045,
      tRoot: 0.0072,
      tBelly: 0.0094,
      tTip: 0.0004,
      bellyPos: 0.34,
      tipExp: 1.54,
      outStart: [0.16, 0.56, 0.81],
      outEnd: [-0.46, 0.10, 0.88],
      edgePinch: 0.48,
      outerRidge: 0.18,
      innerFlatten: 0.50,
      lengthSegments: 34,
      radialSegments: 22,
    },
    v,
  );

  // =========================================================================
  // GROUP B: MAIN SWEEPING LEFT CREST (6 distinct curved shark-fin blades)
  // Ordered bottom-outer -> top-apex crown peak on viewer's left (-X).
  // =========================================================================
  const leftCrestSheets: Array<{ name: string } & SheetBladeOptions> = [
    // B1: Lowest sweeping wing curving sharply out-left down near left ear top
    {
      name: 'Ref31_Crest_01_LowOuter',
      points: [
        clearFront([0.016, 0.242, 0.046], 0.008),
        clearFront([-0.056, 0.240, 0.068], 0.014),
        [-0.114, 0.208, 0.054],
        [-0.144, scaleDrop(0.172, 0.220), 0.036],
        [-0.156, scaleDrop(0.146, 0.220), 0.020],
      ],
      wRoot: 0.0145,
      wBelly: 0.0175,
      tRoot: 0.0068,
      tBelly: 0.0085,
      bellyPos: 0.36,
      tipExp: 1.44,
      outStart: [-0.15, 0.52, 0.84],
      outEnd: [-0.78, 0.16, 0.60],
      edgePinch: 0.54,
      outerRidge: 0.20,
      innerFlatten: 0.48,
    },
    // B2: Prominent dramatic wide blade flaring furthest left on silhouette
    {
      name: 'Ref31_Crest_02_MidOuter',
      points: [
        clearFront([0.024, 0.256, 0.034], 0.008),
        clearFront([-0.052, 0.254, 0.054], 0.014),
        [-0.118, 0.226, 0.038],
        [-0.154, 0.194, 0.018],
        [-0.166, 0.168, 0.000],
      ],
      wRoot: 0.0155,
      wBelly: 0.0188,
      tRoot: 0.0072,
      tBelly: 0.009,
      bellyPos: 0.34,
      tipExp: 1.42,
      outStart: [-0.08, 0.66, 0.74],
      outEnd: [-0.84, 0.24, 0.48],
      edgePinch: 0.56,
      outerRidge: 0.20,
      innerFlatten: 0.46,
    },
    // B3: Upper-mid sweeping blade layered neatly above B2
    {
      name: 'Ref31_Crest_03_MidUpper',
      points: [
        [0.028, 0.264, 0.020],
        [-0.044, 0.268, 0.036],
        [-0.108, 0.246, 0.022],
        [-0.144, 0.218, 0.004],
        [-0.154, 0.196, -0.012],
      ],
      wRoot: 0.0155,
      wBelly: 0.0185,
      tRoot: 0.0072,
      tBelly: 0.0088,
      bellyPos: 0.34,
      tipExp: 1.40,
      outStart: [0.0, 0.78, 0.62],
      outEnd: [-0.82, 0.34, 0.46],
      edgePinch: 0.56,
      outerRidge: 0.20,
      innerFlatten: 0.44,
    },
    // B4: Broad curved upper crown wing shaping the rounded dome left-side silhouette
    {
      name: 'Ref31_Crest_04_UpperSweep',
      points: [
        [0.030, 0.268, 0.002],
        [-0.034, 0.278, 0.016],
        [-0.094, 0.264, 0.004],
        [-0.128, 0.242, -0.012],
        [-0.140, 0.224, -0.024],
      ],
      wRoot: 0.015,
      wBelly: 0.018,
      tRoot: 0.007,
      tBelly: 0.0085,
      bellyPos: 0.34,
      tipExp: 1.38,
      outStart: [0.05, 0.88, 0.46],
      outEnd: [-0.76, 0.52, 0.38],
      edgePinch: 0.54,
      outerRidge: 0.18,
      innerFlatten: 0.42,
    },
    // B5: Rear upper crest sheet peeking cleanly along top-left profile
    {
      name: 'Ref31_Crest_05_CrownRear',
      points: [
        [0.022, 0.268, -0.020],
        [-0.032, 0.284, -0.008],
        [-0.084, 0.272, -0.018],
        [-0.114, 0.256, -0.032],
      ],
      wRoot: 0.0145,
      wBelly: 0.017,
      tRoot: 0.0068,
      tBelly: 0.0082,
      bellyPos: 0.36,
      tipExp: 1.35,
      outStart: [0.0, 0.94, 0.28],
      outEnd: [-0.70, 0.66, 0.22],
      edgePinch: 0.54,
      outerRidge: 0.18,
      innerFlatten: 0.42,
    },
    // B6: Subtle tucked under-blade right behind Hero Bang to fill upper-left forehead rim cleanly
    {
      name: 'Ref31_Crest_06_UnderArch',
      points: [
        clearFront([0.026, 0.246, 0.062], 0.007),
        clearFront([-0.032, 0.244, 0.088], 0.012),
        clearFront([-0.086, 0.214, 0.082], 0.012),
        clearFront([-0.120, 0.172, 0.062], 0.010),
      ],
      wRoot: 0.0128,
      wBelly: 0.0152,
      tRoot: 0.0058,
      tBelly: 0.0072,
      bellyPos: 0.36,
      tipExp: 1.40,
      outStart: [0.0, 0.45, 0.88],
      outEnd: [-0.72, 0.18, 0.66],
      edgePinch: 0.52,
      outerRidge: 0.16,
      innerFlatten: 0.46,
    },
    // B7: Signature crisp top-center-left peak tip sticking up at ~11:15 on silhouette!
    {
      name: 'Ref31_Crest_07_ApexPeak',
      points: [
        [0.024, 0.264, -0.006],
        [0.006, 0.290, 0.002],
        [-0.014, 0.312, -0.002],
        [-0.032, 0.326, -0.010],
      ],
      wRoot: 0.0125,
      wBelly: 0.0128,
      tRoot: 0.0062,
      tBelly: 0.0066,
      bellyPos: 0.28,
      tipExp: 1.24,
      outStart: [0.15, 0.72, 0.68],
      outEnd: [-0.30, 0.58, 0.76],
      edgePinch: 0.62,
      outerRidge: 0.24,
      innerFlatten: 0.40,
    },
  ];
  leftCrestSheets.forEach(({ name, ...opts }) => addSheet(slot, mat, name, opts, v));

  // =========================================================================
  // GROUP C: VIEWER'S RIGHT COUNTER-DIRECTIONAL ROSETTE FAN (7 leaf blades)
  // Emerging from the right-temple hub (+X) and fanning dynamically up-left
  // right across the upper-right forehead and crown, crossing in front of the
  // Hero Bang's root arch — casting crisp layered shadows just like the image!
  // =========================================================================
  const rightFanSheets: Array<{ name: string } & SheetBladeOptions> = [
    // C1: Delicate razor-sharp lower forehead sliver pointing inward-left above right brow
    {
      name: 'Ref31_RightFan_01_WispBottom',
      points: [
        skullPt(0.98, 0.197, 0.003),
        clearFront([0.072, 0.195, 0.080], 0.007),
        clearFront([0.044, 0.192, 0.098], 0.008),
        clearFront([0.022, 0.188, 0.106], 0.007),
      ],
      wRoot: 0.0065,
      wBelly: 0.0068,
      tRoot: 0.0032,
      tBelly: 0.0036,
      bellyPos: 0.32,
      tipExp: 1.28,
      outStart: [0.68, 0.14, 0.72],
      outEnd: [0.22, 0.08, 0.97],
      edgePinch: 0.64,
      outerRidge: 0.22,
      innerFlatten: 0.50,
    },
    // C2: Lower sculpted leaf blade sweeping horizontally left across upper right forehead
    {
      name: 'Ref31_RightFan_02_BladeLower',
      points: [
        skullPt(0.95, 0.210, 0.005),
        clearFront([0.074, 0.212, 0.080], 0.011),
        clearFront([0.040, 0.210, 0.104], 0.014),
        clearFront([0.008, 0.206, 0.114], 0.012),
      ],
      wRoot: 0.011,
      wBelly: 0.0128,
      tRoot: 0.0052,
      tBelly: 0.0062,
      bellyPos: 0.36,
      tipExp: 1.32,
      outStart: [0.68, 0.24, 0.69],
      outEnd: [0.10, 0.18, 0.97],
      edgePinch: 0.60,
      outerRidge: 0.24,
      innerFlatten: 0.50,
    },
    // C3: Hero right-side blade angling diagonally up-left (~10 o'clock), overlapping Hero Bang!
    {
      name: 'Ref31_RightFan_03_BladeMid',
      points: [
        skullPt(0.94, 0.219, 0.007),
        clearFront([0.068, 0.228, 0.086], 0.017),
        clearFront([0.030, 0.236, 0.110], 0.022),
        clearFront([-0.006, 0.240, 0.118], 0.021),
      ],
      wRoot: 0.0124,
      wBelly: 0.0145,
      tRoot: 0.0058,
      tBelly: 0.0068,
      bellyPos: 0.36,
      tipExp: 1.34,
      outStart: [0.66, 0.36, 0.66],
      outEnd: [0.02, 0.34, 0.94],
      edgePinch: 0.58,
      outerRidge: 0.24,
      innerFlatten: 0.48,
    },
    // C4: Longer diagonal upper blade pointing steeply up-left (~11 o'clock)
    {
      name: 'Ref31_RightFan_04_BladeUpper',
      points: [
        skullPt(0.92, 0.229, 0.008),
        clearFront([0.066, 0.248, 0.072], 0.016),
        clearFront([0.034, 0.266, 0.088], 0.020),
        clearFront([0.002, 0.280, 0.094], 0.018),
      ],
      wRoot: 0.0128,
      wBelly: 0.0148,
      tRoot: 0.006,
      tBelly: 0.007,
      bellyPos: 0.34,
      tipExp: 1.34,
      outStart: [0.64, 0.48, 0.60],
      outEnd: [0.08, 0.50, 0.86],
      edgePinch: 0.58,
      outerRidge: 0.24,
      innerFlatten: 0.46,
    },
    // C5: Upper crown-right leaf blade pointing up-left (~11:25)
    {
      name: 'Ref31_RightFan_05_BladeCrown',
      points: [
        skullPt(0.98, 0.236, 0.007),
        [0.068, 0.266, 0.044],
        [0.044, 0.288, 0.056],
        [0.018, 0.302, 0.058],
      ],
      wRoot: 0.0132,
      wBelly: 0.0152,
      tRoot: 0.0062,
      tBelly: 0.0072,
      bellyPos: 0.34,
      tipExp: 1.36,
      outStart: [0.70, 0.54, 0.46],
      outEnd: [0.22, 0.60, 0.77],
      edgePinch: 0.56,
      outerRidge: 0.22,
      innerFlatten: 0.44,
    },
    // C6: Outer-right stacked feather framing the right-upper silhouette
    {
      name: 'Ref31_RightFan_06_OuterMid',
      points: [
        skullPt(1.08, 0.222, 0.006),
        [0.092, 0.252, 0.028],
        [0.074, 0.276, 0.036],
        [0.050, 0.292, 0.036],
      ],
      wRoot: 0.0128,
      wBelly: 0.0148,
      tRoot: 0.0058,
      tBelly: 0.0068,
      bellyPos: 0.36,
      tipExp: 1.36,
      outStart: [0.80, 0.46, 0.38],
      outEnd: [0.46, 0.64, 0.62],
      edgePinch: 0.56,
      outerRidge: 0.20,
      innerFlatten: 0.44,
    },
    // C7: Far-right curling silhouette blade giving the rounded feather kick above right temple
    {
      name: 'Ref31_RightFan_07_OuterRim',
      points: [
        skullPt(1.22, 0.204, 0.005),
        [0.112, 0.232, 0.016],
        [0.112, 0.258, 0.018],
        [0.096, 0.276, 0.014],
      ],
      wRoot: 0.0122,
      wBelly: 0.0142,
      tRoot: 0.0056,
      tBelly: 0.0066,
      bellyPos: 0.38,
      tipExp: 1.38,
      outStart: [0.92, 0.32, 0.22],
      outEnd: [0.76, 0.56, 0.32],
      edgePinch: 0.54,
      outerRidge: 0.20,
      innerFlatten: 0.42,
    },
    // C8: Tiny tucked upper-right brow corner accent tick right below C1
    {
      name: 'Ref31_RightFan_08_CornerTick',
      points: [
        skullPt(1.06, 0.186, 0.002),
        skullPt(0.86, 0.182, 0.005),
        skullPt(0.68, 0.178, 0.004),
      ],
      wRoot: 0.006,
      wBelly: 0.0058,
      tRoot: 0.0035,
      tBelly: 0.0038,
      bellyPos: 0.30,
      tipExp: 1.25,
      outStart: [0.80, 0.08, 0.60],
      outEnd: [0.58, 0.08, 0.81],
      edgePinch: 0.58,
      outerRidge: 0.20,
      innerFlatten: 0.46,
    },
  ];
  rightFanSheets.forEach(({ name, ...opts }) => addSheet(slot, mat, name, opts, v));

  // =========================================================================
  // GROUP D: CLOSE-CROPPED LAYERED TEMPLE & SIDEBURN SHEETS
  // Tightly tapered wisps hugging both temples cleanly in front of each ear.
  // =========================================================================
  // Viewer's Right (+X) sleek tapered temple ticks blending down from fan hub
  const rightTemples: Array<{ name: string; pts: [number, number, number][]; w: number; th: number }> = [
    {
      name: 'Ref31_RightTemple_Upper',
      pts: [
        skullPt(1.18, 0.206, 0.004),
        skullPt(1.22, 0.178, 0.007),
        skullPt(1.20, 0.150, 0.005),
      ],
      w: 0.011,
      th: 0.006,
    },
    {
      name: 'Ref31_RightTemple_Sideburn',
      pts: [
        skullPt(1.24, 0.186, 0.003),
        skullPt(1.28, 0.152, 0.006),
        skullPt(1.26, 0.118, 0.004),
      ],
      w: 0.0095,
      th: 0.005,
    },
    {
      name: 'Ref31_RightTemple_BackEar',
      pts: [
        skullPt(1.42, 0.194, 0.004),
        skullPt(1.48, 0.160, 0.007),
        skullPt(1.54, 0.130, 0.005),
      ],
      w: 0.0115,
      th: 0.006,
    },
  ];
  rightTemples.forEach((rt) => {
    addSheet(
      slot,
      mat,
      rt.name,
      {
        points: rt.pts,
        wRoot: rt.w,
        wBelly: rt.w * 1.05,
        tRoot: rt.th,
        tBelly: rt.th * 1.05,
        bellyPos: 0.34,
        tipExp: 1.38,
        outStart: [0.94, 0.12, 0.32],
        outEnd: [0.92, 0.02, 0.38],
        edgePinch: 0.50,
        outerRidge: 0.16,
        innerFlatten: 0.44,
        lengthSegments: 16,
        radialSegments: 14,
      },
      v,
    );
  });

  // Viewer's Left (-X) sleek tapered temple sheets tucked cleanly underneath the big crest
  const leftTemples: Array<{ name: string; pts: [number, number, number][]; w: number; th: number }> = [
    {
      name: 'Ref31_LeftTemple_Upper',
      pts: [
        skullPt(-1.14, 0.208, 0.004),
        skullPt(-1.20, 0.176, 0.007),
        skullPt(-1.22, 0.144, 0.005),
      ],
      w: 0.0115,
      th: 0.0062,
    },
    {
      name: 'Ref31_LeftTemple_Sideburn',
      pts: [
        skullPt(-1.20, 0.184, 0.003),
        skullPt(-1.26, 0.148, 0.006),
        skullPt(-1.26, 0.114, 0.004),
      ],
      w: 0.010,
      th: 0.0055,
    },
    {
      name: 'Ref31_LeftTemple_BackEar',
      pts: [
        skullPt(-1.42, 0.196, 0.004),
        skullPt(-1.50, 0.162, 0.007),
        skullPt(-1.56, 0.132, 0.005),
      ],
      w: 0.012,
      th: 0.0062,
    },
  ];
  leftTemples.forEach((lt) => {
    addSheet(
      slot,
      mat,
      lt.name,
      {
        points: lt.pts,
        wRoot: lt.w,
        wBelly: lt.w * 1.05,
        tRoot: lt.th,
        tBelly: lt.th * 1.05,
        bellyPos: 0.34,
        tipExp: 1.38,
        outStart: [-0.94, 0.12, 0.32],
        outEnd: [-0.92, 0.02, 0.38],
        edgePinch: 0.50,
        outerRidge: 0.16,
        innerFlatten: 0.44,
        lengthSegments: 16,
        radialSegments: 14,
      },
      v,
    );
  });

  // =========================================================================
  // GROUP E: 360° LAYERED CROWN & OCCIPUT SHEETS
  // Continuing the same sculpted blade language across the top-back & nape
  // so rotating around the head shows a complete cohesive studio sculpture.
  // =========================================================================
  const backCrownLayers: Array<{
    name: string;
    th0: number;
    th1: number;
    th2: number;
    y0: number;
    y1: number;
    y2: number;
    off: number;
    w: number;
    t: number;
  }> = [
    // Upper crown sweeping diagonally back-left
    { name: 'Ref31_BackCrown_0', th0: 1.45, th1: 2.05, th2: 2.58, y0: 0.244, y1: 0.228, y2: 0.194, off: 0.012, w: 0.019, t: 0.010 },
    { name: 'Ref31_BackCrown_1', th0: 1.88, th1: 2.48, th2: 3.04, y0: 0.248, y1: 0.232, y2: 0.196, off: 0.013, w: 0.020, t: 0.0105 },
    { name: 'Ref31_BackCrown_2', th0: 2.42, th1: 3.00, th2: -2.68, y0: 0.246, y1: 0.228, y2: 0.190, off: 0.013, w: 0.020, t: 0.0105 },
    { name: 'Ref31_BackCrown_3', th0: 2.98, th1: -2.58, th2: -2.02, y0: 0.244, y1: 0.224, y2: 0.184, off: 0.012, w: 0.019, t: 0.010 },
    // Mid-occiput layered tapered blades sweeping downward into neat nape
    { name: 'Ref31_BackMid_0', th0: 1.65, th1: 1.86, th2: 1.98, y0: 0.198, y1: 0.146, y2: 0.098, off: 0.009, w: 0.017, t: 0.0085 },
    { name: 'Ref31_BackMid_1', th0: 2.18, th1: 2.34, th2: 2.44, y0: 0.198, y1: 0.138, y2: 0.084, off: 0.010, w: 0.0185, t: 0.009 },
    { name: 'Ref31_BackMid_2', th0: 2.74, th1: 2.86, th2: 2.92, y0: 0.200, y1: 0.134, y2: 0.072, off: 0.011, w: 0.0195, t: 0.0095 },
    { name: 'Ref31_BackMid_3', th0: -2.94, th1: -2.84, th2: -2.76, y0: 0.200, y1: 0.134, y2: 0.072, off: 0.011, w: 0.0195, t: 0.0095 },
    { name: 'Ref31_BackMid_4', th0: -2.36, th1: -2.24, th2: -2.14, y0: 0.198, y1: 0.138, y2: 0.084, off: 0.010, w: 0.0185, t: 0.009 },
    { name: 'Ref31_BackMid_5', th0: -1.78, th1: -1.86, th2: -1.96, y0: 0.198, y1: 0.146, y2: 0.098, off: 0.009, w: 0.017, t: 0.0085 },
    // Short crisp upper-back layered wing tips peeking slightly in side view
    { name: 'Ref31_BackTop_Left', th0: -2.15, th1: -1.98, th2: -1.78, y0: 0.258, y1: 0.244, y2: 0.214, off: 0.014, w: 0.017, t: 0.009 },
    { name: 'Ref31_BackTop_Center', th0: 2.92, th1: 3.12, th2: -2.96, y0: 0.260, y1: 0.250, y2: 0.218, off: 0.014, w: 0.0175, t: 0.0092 },
  ];

  backCrownLayers.forEach((bl) => {
    const midTh = bl.th1;
    addSheet(
      slot,
      mat,
      bl.name,
      {
        points: [
          skullPt(bl.th0, bl.y0, bl.off * 0.45),
          skullPt(bl.th1, bl.y1, bl.off),
          skullPt(bl.th2, bl.y2, bl.off * 0.72),
        ],
        wRoot: bl.w * 0.85,
        wBelly: bl.w,
        tRoot: bl.t * 0.82,
        tBelly: bl.t,
        bellyPos: 0.36,
        tipExp: 1.38,
        outStart: [Math.sin(bl.th0), 0.36, Math.cos(bl.th0)],
        outEnd: [Math.sin(midTh), 0.10, Math.cos(midTh)],
        edgePinch: 0.50,
        outerRidge: 0.18,
        innerFlatten: 0.42,
        lengthSegments: 18,
        radialSegments: 14,
      },
      v,
    );
  });

  // Top-center subtle seam bridge sheets covering the vertex between left crest & right fan
  addSheet(
    slot,
    mat,
    'Ref31_CrownBridge_Front',
    {
      points: [
        [0.054, 0.246, 0.036],
        [0.014, 0.268, 0.044],
        [-0.036, 0.272, 0.038],
        [-0.076, 0.258, 0.022],
      ],
      wRoot: 0.015,
      wBelly: 0.0175,
      tRoot: 0.0085,
      tBelly: 0.0098,
      bellyPos: 0.38,
      tipExp: 1.36,
      outStart: [0.35, 0.78, 0.52],
      outEnd: [-0.45, 0.76, 0.46],
      edgePinch: 0.48,
      outerRidge: 0.16,
      innerFlatten: 0.42,
      lengthSegments: 20,
      radialSegments: 16,
    },
    v,
  );
  addSheet(
    slot,
    mat,
    'Ref31_CrownBridge_Back',
    {
      points: [
        [0.048, 0.250, -0.018],
        [0.008, 0.274, -0.022],
        [-0.042, 0.272, -0.032],
        [-0.084, 0.256, -0.044],
      ],
      wRoot: 0.016,
      wBelly: 0.018,
      tRoot: 0.0085,
      tBelly: 0.0098,
      bellyPos: 0.38,
      tipExp: 1.36,
      outStart: [0.28, 0.90, -0.32],
      outEnd: [-0.48, 0.80, -0.36],
      edgePinch: 0.48,
      outerRidge: 0.16,
      innerFlatten: 0.42,
      lengthSegments: 20,
      radialSegments: 16,
    },
    v,
  );
}
