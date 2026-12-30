import * as THREE from 'three';
import { HairConfig } from '../types/character';
import { CharacterMaterialSet } from './materials';
import {
  createSculptedHairLock,
  createSculptedLoft,
  disposeGroupGeometries,
  HairLockOptions,
} from './geometryUtils';
import { HumanoidRig } from './skeleton';
import {
  buildRefCollectionFrontHair,
  getRefTopCapHairlineAdjustment,
} from './refHairCollection';
import { addCurlyStrandCluster, addFeatheredStrandCluster } from './strandClusters';
import {
  addApexDrapeLeaf,
  addApexShortCanopy,
  addCrownPolePatch,
  addUpwardConvergingBunBase,
  isSelfContainedRefSheetHair,
} from './ref32To39HairSheetBuilders';
import { isRef53To73Hair } from './ref53To73HairBundleBuilder';
import { isRef74To94Hair } from './ref74To94MaleHairBundleBuilder';
import { isRef95To115Hair } from './ref95To115Preview3HairBuilder';

function addHairLock(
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

/**
 * Builds a crisp, interlocking 3D woven anime braid along a curved spine,
 * complete with fluted hair plaits, an accent tie, and a feathered multi-strand brush tail.
 */
function addWovenBraid(
  parent: THREE.Group,
  spinePoints: [number, number, number][],
  radiusStart: number,
  radiusEnd: number,
  plaitCount: number,
  mat: THREE.Material,
  tieMat: THREE.Material,
  namePrefix: string,
  outDir = new THREE.Vector3(0, 0.1, -1),
): void {
  const curve = new THREE.CatmullRomCurve3(
    spinePoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.5,
  );
  const outRef = outDir.clone().normalize();
  const upAxis = new THREE.Vector3(0, 1, 0);

  // Subtle central core strand so no daylight ever leaks between plaits
  addHairLock(
    parent,
    {
      points: spinePoints.slice(0, Math.max(2, spinePoints.length)),
      widthStart: radiusStart * 0.72,
      widthMid: (radiusStart + radiusEnd) * 0.42,
      widthEnd: radiusEnd * 0.55,
      thickStart: radiusStart * 0.62,
      thickMid: (radiusStart + radiusEnd) * 0.36,
      thickEnd: radiusEnd * 0.48,
      lengthSegments: 22,
      radialSegments: 12,
      strandCount: 3,
      strandDepth: 0.08,
      faceOutDir: outRef,
      rootBlend: true,
    },
    mat,
    `${namePrefix}_Core`,
  );

  // Reusable fluted plait lobe geometry
  const makePlaitGeom = (rx: number, ry: number, rz: number) => {
    const g = new THREE.SphereGeometry(1, 14, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i);
      let y = p.getY(i);
      let z = p.getZ(i);
      const ang = Math.atan2(x, z);
      const latFade = Math.max(0, 1 - y * y);
      const strandGroove = 1 + Math.sin(ang * 6) * 0.065 * latFade;
      // Slightly teardrop-tapered at top & bottom for interlocking V-weave
      const pinch = y > 0 ? 1 - y * 0.16 : 1 + y * 0.12;
      x *= rx * pinch * strandGroove;
      y *= ry;
      z *= rz * pinch * strandGroove;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  };

  for (let i = 0; i < plaitCount; i++) {
    const t = 0.04 + (i / Math.max(1, plaitCount - 1)) * 0.84;
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    let right = new THREE.Vector3().crossVectors(tangent, outRef);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();

    const rad = THREE.MathUtils.lerp(radiusStart, radiusEnd, t);
    const side = i % 2 === 0 ? 1 : -1;
    const lobeGeom = makePlaitGeom(rad * 0.72, rad * 1.18, rad * 0.58);
    const lobe = new THREE.Mesh(lobeGeom, mat);
    lobe.name = `${namePrefix}_Plait_${i}`;

    const pos = pt
      .clone()
      .addScaledVector(right, side * rad * 0.34)
      .addScaledVector(normal, (i % 2 === 0 ? 1 : -1) * rad * 0.04);
    lobe.position.copy(pos);

    // Orient lobe along tangent, then cant inward to form authentic woven chevron
    const qAlign = new THREE.Quaternion().setFromUnitVectors(upAxis, tangent);
    const qCant = new THREE.Quaternion().setFromAxisAngle(normal, side * 0.50);
    const qTwist = new THREE.Quaternion().setFromAxisAngle(tangent, side * 0.18);
    lobe.quaternion.copy(qCant).multiply(qTwist).multiply(qAlign);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    parent.add(lobe);
  }

  // Accent tie ring at the base of the woven section
  const tieT = 0.90;
  const tiePt = curve.getPoint(tieT);
  const tieTan = curve.getTangent(tieT).normalize();
  const tieRad = THREE.MathUtils.lerp(radiusStart, radiusEnd, tieT) * 0.78;
  const tie = new THREE.Mesh(
    new THREE.TorusGeometry(tieRad, Math.max(0.0045, tieRad * 0.34), 10, 20),
    tieMat,
  );
  tie.name = `${namePrefix}_Tie`;
  tie.position.copy(tiePt);
  const qTie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tieTan);
  tie.quaternion.copy(qTie);
  tie.castShadow = true;
  parent.add(tie);

  // Feathered wispy multi-strand brush tail flowing below the tie
  const endPt = curve.getPoint(1.0);
  const endTan = curve.getTangent(1.0).normalize();
  let endRight = new THREE.Vector3().crossVectors(endTan, outRef);
  if (endRight.lengthSq() < 1e-4) endRight.set(1, 0, 0);
  endRight.normalize();
  const endNormal = new THREE.Vector3().crossVectors(endRight, endTan).normalize();

  const tailLen = Math.max(0.065, radiusStart * 3.4);
  const tailOffsets = [
    { r: 0, n: 0.003, l: 1.0, w: 1.0 },
    { r: -0.007, n: -0.002, l: 0.88, w: 0.72 },
    { r: 0.007, n: -0.002, l: 0.88, w: 0.72 },
  ];
  tailOffsets.forEach((to, idx) => {
    const p0 = tiePt.clone();
    const p1 = endPt
      .clone()
      .addScaledVector(endRight, to.r * 0.6)
      .addScaledVector(endNormal, to.n);
    const p2 = endPt
      .clone()
      .addScaledVector(endTan, tailLen * 0.55 * to.l)
      .addScaledVector(endRight, to.r * 1.45)
      .addScaledVector(endNormal, to.n * 1.4);
    const p3 = endPt
      .clone()
      .addScaledVector(endTan, tailLen * to.l)
      .addScaledVector(endRight, to.r * 0.9)
      .addScaledVector(endNormal, to.n * 0.8);
    addHairLock(
      parent,
      {
        points: [
          [p0.x, p0.y, p0.z],
          [p1.x, p1.y, p1.z],
          [p2.x, p2.y, p2.z],
          [p3.x, p3.y, p3.z],
        ],
        widthStart: radiusEnd * 0.75 * to.w,
        widthMid: radiusEnd * 1.05 * to.w,
        widthEnd: 0.002,
        thickStart: radiusEnd * 0.55 * to.w,
        thickMid: radiusEnd * 0.72 * to.w,
        thickEnd: 0.0015,
        lengthSegments: 16,
        radialSegments: 12,
        strandCount: 5,
        strandDepth: 0.16,
        faceOutDir: outRef,
        rootBlend: false,
      },
      mat,
      `${namePrefix}_Tail_${idx}`,
    );
  });
}

/**
 * 1. TOP HAIR (Skull cap + crown silhouette hugging the oval anime doll head)
 */
export function buildHairTop(
  rig: HumanoidRig,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): void {
  const slot = rig.slots.hairTop;
  disposeGroupGeometries(slot);
  slot.clear();
  if (hair.topStyle === 'none' || isSelfContainedRefSheetHair(hair.frontStyle) || isRef53To73Hair(hair.frontStyle) || isRef74To94Hair(hair.frontStyle) || isRef95To115Hair(hair.frontStyle)) return;

  const v = hair.volume;
  const capV = Math.max(0.995, v);
  const isBuzz = hair.topStyle === 'male_buzz_cut';
  const isMaleCrop =
    hair.topStyle === 'male_short_crop' ||
    hair.topStyle === 'male_spiky_crown' ||
    hair.topStyle === 'parted_center_crown' ||
    hair.topStyle === 'side_part_crown' ||
    hair.topStyle === 'vegeta_flame_crown';
  const extraLift =
    hair.topStyle === 'afro_cloud' || hair.topStyle === 'flat_top_crown'
      ? 0.010
      : 0.0;

  // Full HeadCranium outer envelope (from nape up to crown apex) for zero scalp bleed-through
  const skullRings = [
    { y: 0.064, rx: 0.104, rz: 0.113, oz: -0.008 },
    { y: 0.103, rx: 0.113, rz: 0.122, oz: -0.019 },
    { y: 0.128, rx: 0.115, rz: 0.126, oz: -0.019 },
    { y: 0.156, rx: 0.116, rz: 0.129, oz: -0.019 },
    { y: 0.196, rx: 0.112, rz: 0.126, oz: -0.020 },
    { y: 0.236, rx: 0.095, rz: 0.107, oz: -0.018 },
    { y: 0.264, rx: 0.065, rz: 0.073, oz: -0.015 },
    { y: 0.280, rx: 0.025, rz: 0.028, oz: -0.012 },
  ];
  const sampleSkullAtY = (wy: number) => {
    if (wy <= skullRings[0].y) return skullRings[0];
    const last = skullRings[skullRings.length - 1];
    if (wy >= last.y) return last;
    for (let k = 0; k < skullRings.length - 1; k++) {
      const a = skullRings[k];
      const b = skullRings[k + 1];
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
  };

  // Tight inner anti-leak liner (never protrudes as an inflated smooth helmet!)
  const isSpecialVolumetric =
    hair.topStyle === 'afro_cloud' || hair.topStyle === 'flat_top_crown';
  const baseRadius = isBuzz
    ? 0.120
    : isSpecialVolumetric
      ? 0.1265
      : 0.1192;
  const yEllipScale = isBuzz ? 1.018 : isSpecialVolumetric ? 1.048 : 1.008;
  const capPosY = 0.160;
  const capPosZ = -0.017;
  const vEff = isBuzz ? Math.max(0.995, 0.99 + (v - 1) * 0.25) : capV;
  const capRxBase = baseRadius * (isBuzz ? 0.99 : isSpecialVolumetric ? 1.00 : 0.998) * vEff;
  const capRyBase = baseRadius * yEllipScale * (1 + (vEff - 1) * 0.45);
  const capRzBase = baseRadius * (isBuzz ? 1.062 : isSpecialVolumetric ? 1.090 : 1.088) * vEff;

  // Smooth C1 anatomical hairline height around the full 360° head (absTheta = 0 front center, PI back nape)
  const hairlineStops: Array<{ a: number; y: number }> = [
    { a: 0.0, y: isBuzz ? 0.198 : 0.204 }, // Center forehead (cleanly above eyebrows)
    { a: 0.48, y: isBuzz ? 0.194 : 0.199 }, // Outer forehead / parting zone (high & tidy behind bangs)
    { a: 0.94, y: isBuzz ? 0.170 : 0.174 }, // Upper temple rounded curve
    { a: 1.32, y: isBuzz ? 0.142 : 0.145 }, // Sideburn / front-of-ear transition
    { a: 1.66, y: isBuzz ? 0.135 : 0.137 }, // Clean arch neatly above ear top (y=0.118)
    { a: 2.06, y: isBuzz ? 0.102 : 0.098 }, // Sweep behind ear
    { a: 2.56, y: isBuzz ? 0.080 : 0.074 }, // Lower occiput
    { a: Math.PI, y: isBuzz ? 0.076 : 0.070 }, // Center nape
  ];
  const sampleHairlineY = (theta: number): number => {
    const absT = Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta)));
    let baseY = hairlineStops[hairlineStops.length - 1].y;
    for (let k = 0; k < hairlineStops.length - 1; k++) {
      const s0 = hairlineStops[k];
      const s1 = hairlineStops[k + 1];
      if (absT >= s0.a && absT <= s1.a) {
        const u = (absT - s0.a) / Math.max(1e-5, s1.a - s0.a);
        // Smooth cosine interpolation — C1 continuous with zero overshoot or kink
        const cEase = 0.5 - 0.5 * Math.cos(u * Math.PI);
        baseY = THREE.MathUtils.lerp(s0.y, s1.y, cEase);
        break;
      }
    }
    if (hair.topStyle === 'vegeta_flame_crown' && absT < 1.15) {
      const mRecess =
        Math.exp(-Math.pow((absT - 0.48) / 0.26, 2)) * 0.022 -
        Math.exp(-Math.pow(absT / 0.22, 2)) * 0.015;
      baseY += mRecess;
    }
    baseY += getRefTopCapHairlineAdjustment(hair.frontStyle, absT);
    return baseY;
  };

  const widthSegs = 72;
  const bodyRows = 36;
  const totalRows = bodyRows + 2; // +2 smooth beveled hairline lip & skull-tuck rows
  const capStride = widthSegs + 1;
  const capPositions: number[] = [];
  const capUvs: number[] = [];
  const capIndices: number[] = [];

  for (let r = 0; r <= totalRows; r++) {
    for (let c = 0; c <= widthSegs; c++) {
      const u = c / widthSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const targetHairlineY = sampleHairlineY(theta);
      const cosPhiMax = THREE.MathUtils.clamp(
        (targetHairlineY - capPosY - extraLift) / Math.max(1e-4, capRyBase),
        -0.92,
        0.82,
      );
      const phiMax = Math.acos(cosPhiMax);

      if (r <= bodyRows) {
        const vRow = r / bodyRows;
        const phi = vRow * phiMax;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);

        let x = sinP * sinT * capRxBase;
        let y = cosP * capRyBase;
        let z = sinP * cosT * capRzBase;

        // Fine longitudinal strand-by-strand micro-fluting radiating smoothly from the crown whorl
        const rHoriz = Math.hypot(x, z);
        const poleFade = THREE.MathUtils.smoothstep(rHoriz, 0.018, 0.085);
        const rimFluteFade = 1 - THREE.MathUtils.smoothstep(vRow, 0.86, 1.0);
        const fineFlute =
          (Math.sin(theta * 34) * 0.00075 + Math.sin(theta * 68 + 0.7) * 0.00032) *
          poleFade *
          rimFluteFade *
          (isBuzz ? 0.20 : 1.0);
        if (rHoriz > 1e-4) {
          x += (x / rHoriz) * fineFlute;
          z += (z / rHoriz) * fineFlute;
        }

        // Smooth front-to-back fullness modulation (fades cleanly to 0 at crown pole)
        const backCurveFactor = THREE.MathUtils.smoothstep(-z, -0.02, 0.08) * poleFade;
        z -= backCurveFactor * (isBuzz ? 0.004 : isMaleCrop ? 0.007 : 0.010) * vEff;
        const frontSlim = THREE.MathUtils.smoothstep(z, 0.0, 0.09) * (isBuzz ? 0.020 : 0.024) * poleFade;
        z *= 1 - frontSlim;

        // Crisp scalp parting grooves formed by lifting twin ridges above the upper crown
        if (hair.topStyle === 'parted_sleek' && y > 0.062) {
          const partDip = Math.exp(-Math.pow(x / 0.014, 2)) * 0.0028;
          const twinLift = Math.exp(-Math.pow((Math.abs(x) - 0.034) / 0.028, 2)) * 0.0065;
          y = y - partDip + twinLift;
        } else if (hair.topStyle === 'parted_center_crown' && y > 0.052) {
          const centerDip = Math.exp(-Math.pow(x / 0.012, 2)) * 0.0032;
          const twinLift = Math.exp(-Math.pow((Math.abs(x) - 0.038) / 0.026, 2)) * 0.011;
          y = y - centerDip + twinLift;
        } else if (hair.topStyle === 'side_part_crown' && y > 0.052) {
          const partX = -0.044;
          const partDip = Math.exp(-Math.pow((x - partX) / 0.012, 2)) * 0.0032;
          const sweepLift = Math.exp(-Math.pow((x - 0.014) / 0.045, 2)) * 0.012;
          const leftLift = Math.exp(-Math.pow((x + 0.072) / 0.022, 2)) * 0.0065;
          y = y - partDip + sweepLift + leftLift;
        }

        const wy = y + extraLift + capPosY;
        let wz = z + capPosZ;

        // Smooth taper near the hairline (last 18% of vRow) so the base hair hugs the skull neatly
        const rimT = THREE.MathUtils.smoothstep(vRow, 0.80, 1.0);
        if (rimT > 0.001) {
          const skRim = sampleSkullAtY(THREE.MathUtils.clamp(wy, 0.064, 0.280));
          const targetRx = skRim.rx + (isBuzz ? 0.0026 : 0.0040);
          const targetRz = skRim.rz + (isBuzz ? 0.0026 : 0.0042);
          const dx = x / Math.max(1e-4, targetRx);
          const dz = (wz - skRim.oz) / Math.max(1e-4, targetRz);
          const ellipR = Math.hypot(dx, dz);
          if (ellipR > 1.0) {
            const tuckedR = THREE.MathUtils.lerp(ellipR, 1.0, rimT * rimT * 0.88);
            const sFactor = tuckedR / ellipR;
            x *= sFactor;
            wz = skRim.oz + (wz - skRim.oz) * sFactor;
          }
        }

        // Gentle radial skull-clearance safety check on lower/mid sides
        if (wy > 0.068 && wy < 0.258) {
          const sk = sampleSkullAtY(wy);
          const minClear = 0.0018;
          const reqRx = sk.rx + minClear;
          const reqRz = sk.rz + minClear;
          const dx = x / reqRx;
          const dz = (wz - sk.oz) / reqRz;
          const ellipR = Math.hypot(dx, dz);
          if (ellipR > 1e-4 && ellipR < 1.0) {
            const push = 1.0 / ellipR;
            x *= push;
            wz = sk.oz + (wz - sk.oz) * push;
          }
        }

        capPositions.push(x, wy - capPosY, wz - capPosZ);
        capUvs.push(u, 1 - phi / (Math.PI * 0.78));
      } else if (r === bodyRows + 1) {
        // Soft rounded hairline lip sitting 1.6mm outside skull along the exact smooth hairline curve
        const wy = targetHairlineY - 0.0008;
        const sk = sampleSkullAtY(THREE.MathUtils.clamp(wy, 0.064, 0.280));
        const x = sinT * (sk.rx + 0.0018);
        const wz = sk.oz + cosT * (sk.rz + 0.0018);
        capPositions.push(x, wy - capPosY, wz - capPosZ);
        capUvs.push(u, 1 - (phiMax + 0.02) / (Math.PI * 0.78));
      } else {
        // Clean inner tuck 2.5mm inside the skull so the hairline meets skin cleanly with zero gap or jagged edge
        const wy = targetHairlineY + 0.0022;
        const sk = sampleSkullAtY(THREE.MathUtils.clamp(wy, 0.064, 0.280));
        const x = sinT * Math.max(0.01, sk.rx - 0.0026);
        const wz = sk.oz + cosT * Math.max(0.01, sk.rz - 0.0026);
        capPositions.push(x, wy - capPosY, wz - capPosZ);
        capUvs.push(u, 1 - (phiMax + 0.04) / (Math.PI * 0.78));
      }
    }
  }

  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < widthSegs; c++) {
      const a = r * capStride + c;
      const b = a + 1;
      const d = (r + 1) * capStride + c;
      const e = d + 1;
      capIndices.push(a, d, b, b, d, e);
    }
  }

  const capGeom = new THREE.BufferGeometry();
  capGeom.setAttribute('position', new THREE.Float32BufferAttribute(capPositions, 3));
  capGeom.setAttribute('uv', new THREE.Float32BufferAttribute(capUvs, 2));
  capGeom.setIndex(capIndices);
  capGeom.computeVertexNormals();

  // Smooth crown apex pole normals and weld wrap-seam normals so shading is 100% seamless
  const capNorm = capGeom.attributes.normal;
  for (let c = 0; c <= widthSegs; c++) {
    capNorm.setXYZ(c, 0, 1, 0);
  }
  for (let row = 1; row <= totalRows; row++) {
    const a = row * capStride;
    const b = a + widthSegs;
    const nx = capNorm.getX(a) + capNorm.getX(b);
    const ny = capNorm.getY(a) + capNorm.getY(b);
    const nz = capNorm.getZ(a) + capNorm.getZ(b);
    const lenN = Math.hypot(nx, ny, nz) || 1;
    capNorm.setXYZ(a, nx / lenN, ny / lenN, nz / lenN);
    capNorm.setXYZ(b, nx / lenN, ny / lenN, nz / lenN);
  }
  capNorm.needsUpdate = true;

  const capMesh = new THREE.Mesh(capGeom, mats.hair);
  capMesh.name = 'HairTopCap';
  capMesh.position.set(0, capPosY, capPosZ);
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  slot.add(capMesh);

  // Upper-crown safety under-shell strictly ABOVE the front hairline (y >= 0.212) and inside HairTopCap
  // (never extends onto the forehead or temples so zero dark patches can ever poke through!)
  const underCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.116, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.35),
    mats.hair,
  );
  underCap.name = 'HairScalpUnderCap';
  underCap.scale.set(0.97, 1.03, 1.07);
  underCap.position.set(0, 0.160, -0.017);
  underCap.castShadow = false;
  underCap.receiveShadow = true;
  slot.add(underCap);

  // Zero-helmet sculpted flat-wide leaf canopy covering ALL Male & Female hairstyles
  // (skipped only for intentionally close-cropped buzz, curly afro cloud, and geometric flat-top)
  const needsLeafCrown =
    !isBuzz &&
    hair.topStyle !== 'afro_cloud' &&
    hair.topStyle !== 'flat_top_crown' &&
    hair.frontStyle !== 'ref_01_buzz_wisps' &&
    hair.frontStyle !== 'ref_07_fuzzy_crew' &&
    hair.frontStyle !== 'ref_19_classic_crew_square' &&
    hair.frontStyle !== 'ref_20_spiky_buzz_fringe' &&
    hair.frontStyle !== 'ref_21_widow_receding';

  if (needsLeafCrown) {
    if (hair.topStyle === 'topknot_bun_crown' || hair.topStyle === 'odango_high_crown') {
      // Smooth 360° upward-swept leaf ribbons pulling straight into the high bun/odango base
      addUpwardConvergingBunBase(
        slot,
        mats.hair,
        v,
        `TopLeaf_${hair.topStyle}`,
        [0.0, 0.308, -0.025],
        false,
      );
    } else if (hair.topStyle === 'parted_center_crown' || hair.topStyle === 'parted_sleek') {
      // Center-parted (x = 0) overlapping flat leaf canopy fanning cleanly left & right
      addApexShortCanopy(slot, mats.hair, v, 'TopLeaf_Center', {
        clearEars: true,
        sweepSign: 0,
        frontGapHalf: 0.44,
        sideDrop: 0.008,
        napeDrop: 0.004,
      });
    } else if (hair.topStyle === 'side_part_crown') {
      // Asymmetric side-parted flat leaf canopy sweeping richly left→right
      addApexShortCanopy(slot, mats.hair, v, 'TopLeaf_SidePart', {
        clearEars: true,
        sweepSign: -1,
        frontGapHalf: 0.56,
        sideDrop: 0.006,
        napeDrop: 0.004,
      });
    } else {
      // Standard radiating multi-tier flat leaf crown (zero helmet!) covering all male & female styles
      const clearEars = !isMaleCrop || hair.topStyle === 'male_short_crop' || hair.topStyle === 'male_spiky_crown' || hair.topStyle === 'vegeta_flame_crown';
      const sweepSign =
        hair.topStyle === 'vegeta_flame_crown' || hair.topStyle === 'mohawk_ridge'
          ? 0
          : hair.topStyle === 'pompadour_crown'
            ? -1
            : 1;
      addApexShortCanopy(slot, mats.hair, v, 'TopLeaf_Crown', {
        clearEars,
        sweepSign,
        frontGapHalf: isMaleCrop ? 0.62 : 0.52,
        sideDrop: isMaleCrop ? 0.004 : -0.012,
        napeDrop: isMaleCrop ? 0.002 : -0.016,
      });
    }

    // Extra subtle upper crown fringe blending leaves for voluminous styles
    if (hair.topStyle === 'voluminous_crown') {
      for (let i = 0; i < 8; i++) {
        const th = -0.85 + (i / 7) * 1.70;
        addApexDrapeLeaf(slot, mats.hair, `TopLeaf_VolFront_${i}`, v, th * 0.72, th, 0.194, {
          apexRadius: 0.010,
          apexY: 0.004,
          radOffset: 0.0078,
          wRoot: 0.013,
          wBelly: 0.022,
          tBelly: 0.0025,
          midLift: 0.0052,
          tipFlare: 0.002,
          lengthSegments: 16,
          radialSegments: 12,
        });
      }
    }
  }

  // Subtle close-cropped temple fade edges for Buzz Cut
  if (isBuzz) {
    ([-1, 1] as const).forEach((s) => {
      addHairLock(slot, {
        points: [
          [s * 0.104, 0.175, 0.020],
          [s * 0.111, 0.145, 0.008],
          [s * 0.108, 0.112, -0.002],
        ],
        widthStart: 0.014,
        widthMid: 0.011,
        widthEnd: 0.003,
        thickStart: 0.006,
        thickMid: 0.005,
        thickEnd: 0.002,
        faceOutDir: new THREE.Vector3(s, 0, 0.25),
        ridgeSharpness: 0.12,
      }, mats.hair, `BuzzTemple_${s > 0 ? 'L' : 'R'}`);
    });
  }

  // Dynamic upward & swept shonen crown tufts built from fine layered hair strands
  if (hair.topStyle === 'male_spiky_crown') {
    const crownSpikes: Array<{
      pts: [number, number, number][];
      spread: number;
      out: [number, number, number];
    }> = [
      { pts: [[0.0, 0.258, -0.012], [0.004, 0.292, 0.004], [0.010, 0.322, 0.020], [0.014, 0.344, 0.036]], spread: 0.019, out: [0, 0.4, 0.9] },
      { pts: [[-0.032, 0.256, -0.005], [-0.054, 0.286, 0.008], [-0.078, 0.310, 0.020], [-0.098, 0.326, 0.032]], spread: 0.018, out: [-0.6, 0.5, 0.6] },
      { pts: [[0.032, 0.256, -0.005], [0.054, 0.286, 0.008], [0.078, 0.310, 0.020], [0.098, 0.326, 0.032]], spread: 0.018, out: [0.6, 0.5, 0.6] },
      { pts: [[-0.020, 0.260, -0.044], [-0.038, 0.292, -0.064], [-0.052, 0.316, -0.086], [-0.064, 0.332, -0.106]], spread: 0.019, out: [-0.4, 0.6, -0.7] },
      { pts: [[0.020, 0.260, -0.044], [0.038, 0.292, -0.064], [0.052, 0.316, -0.086], [0.064, 0.332, -0.106]], spread: 0.019, out: [0.4, 0.6, -0.7] },
      { pts: [[0.0, 0.256, -0.062], [0.0, 0.282, -0.094], [0.0, 0.300, -0.126], [0.0, 0.308, -0.156]], spread: 0.020, out: [0, 0.6, -0.8] },
      { pts: [[-0.062, 0.242, -0.028], [-0.094, 0.262, -0.042], [-0.122, 0.274, -0.054], [-0.146, 0.278, -0.062]], spread: 0.016, out: [-0.85, 0.45, -0.25] },
      { pts: [[0.062, 0.242, -0.028], [0.094, 0.262, -0.042], [0.122, 0.274, -0.054], [0.146, 0.278, -0.062]], spread: 0.016, out: [0.85, 0.45, -0.25] },
    ];
    crownSpikes.forEach((sp, i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: sp.pts,
        outDir: sp.out,
        spreadWidth: sp.spread * v,
        spreadDepth: sp.spread * 0.48 * v,
        strandCount: 5,
        strandWidth: 0.0044,
        strandThick: 0.0019,
        tipSplay: 0.010,
        midGapFactor: 1.2,
        lengthJitter: 0.18,
        volume: v,
        seed: 510 + i,
        namePrefix: `MaleCrownSpike_${i}`,
      });
    });
  } else if (hair.topStyle === 'super_spiky_crown' || hair.topStyle === 'widow_peak_crown') {
    // Tall dramatic battle-anime flame tufts sculpted from fine layered hair strands with visible mid & tip separation
    const isPeak = hair.topStyle === 'widow_peak_crown';
    const flameSpikes: Array<{ pts: [number, number, number][]; spread: number; out: [number, number, number] }> = [
      { pts: [[0.0, 0.252, -0.010], [0.0, 0.312, -0.014], [0.0, 0.366, -0.018], [0.0, isPeak ? 0.425 : 0.405, -0.022]], spread: 0.025, out: [0, 0.2, 1] },
      { pts: [[-0.036, 0.248, -0.008], [-0.060, 0.302, -0.010], [-0.084, 0.350, -0.014], [-0.104, isPeak ? 0.398 : 0.378, -0.016]], spread: 0.022, out: [-0.5, 0.3, 0.8] },
      { pts: [[0.036, 0.248, -0.008], [0.060, 0.302, -0.010], [0.084, 0.350, -0.014], [0.104, isPeak ? 0.398 : 0.378, -0.016]], spread: 0.022, out: [0.5, 0.3, 0.8] },
      { pts: [[-0.068, 0.230, -0.018], [-0.106, 0.274, -0.022], [-0.140, 0.312, -0.025], [-0.168, 0.342, -0.028]], spread: 0.020, out: [-0.85, 0.3, 0.4] },
      { pts: [[0.068, 0.230, -0.018], [0.106, 0.274, -0.022], [0.140, 0.312, -0.025], [0.168, 0.342, -0.028]], spread: 0.020, out: [0.85, 0.3, 0.4] },
      { pts: [[-0.032, 0.250, -0.052], [-0.054, 0.298, -0.082], [-0.072, 0.340, -0.108], [-0.088, 0.376, -0.132]], spread: 0.022, out: [-0.4, 0.4, -0.8] },
      { pts: [[0.032, 0.250, -0.052], [0.054, 0.298, -0.082], [0.072, 0.340, -0.108], [0.088, 0.376, -0.132]], spread: 0.022, out: [0.4, 0.4, -0.8] },
      { pts: [[0.0, 0.250, -0.068], [0.0, 0.292, -0.104], [0.0, 0.324, -0.140], [0.0, 0.348, -0.172]], spread: 0.023, out: [0, 0.4, -0.9] },
    ];
    flameSpikes.forEach((sp, i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: sp.pts,
        outDir: sp.out,
        spreadWidth: sp.spread * v,
        spreadDepth: sp.spread * 0.50 * v,
        strandCount: 6,
        strandWidth: 0.0046,
        strandThick: 0.0020,
        tipSplay: 0.012,
        midGapFactor: 1.25,
        lengthJitter: 0.20,
        volume: v,
        seed: 530 + i,
        namePrefix: `SuperCrownSpike_${i}`,
      });
    });
  } else if (hair.topStyle === 'mohawk_ridge') {
    // Punk anime central spiked mohawk crest sculpted from airy layered fine strands along the midline
    const zPos = [0.072, 0.036, -0.004, -0.046, -0.088, -0.122];
    zPos.forEach((zp, i) => {
      const h = 0.088 - Math.abs(i - 2) * 0.008;
      const baseY = 0.264 - Math.abs(zp + 0.02) * 0.34;
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [0, baseY - 0.018, zp - 0.006],
          [0, baseY + h * 0.36, zp + 0.002],
          [0, baseY + h * 0.72, zp + 0.012],
          [0, baseY + h, zp + 0.022],
        ],
        outDir: [1, 0.18, 0.12],
        spreadWidth: 0.017 * v,
        spreadDepth: 0.008 * v,
        strandCount: 5,
        strandWidth: 0.0042,
        strandThick: 0.0018,
        tipSplay: 0.010,
        midGapFactor: 1.2,
        lengthJitter: 0.18,
        volume: v,
        seed: 550 + i,
        namePrefix: `MohawkFin_${i}`,
      });
    });
  } else if (hair.topStyle === 'pompadour_crown') {
    // High anime pompadour wave roll sculpted from swept layered fine hair strands (zero solid blob!)
    const lanes = [-0.046, -0.024, 0.0, 0.024, 0.046];
    lanes.forEach((lx, i) => {
      const centerLift = Math.cos((lx / 0.055) * Math.PI * 0.45);
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [lx * 0.85, 0.236, 0.078],
          [lx, 0.298 + centerLift * 0.036, 0.092],
          [lx * 0.92, 0.336 + centerLift * 0.036, 0.022],
          [lx * 0.78, 0.308 + centerLift * 0.020, -0.068],
        ],
        outDir: [lx * 3.5, 0.88, 0.35],
        spreadWidth: 0.015 * v,
        spreadDepth: 0.009 * v,
        strandCount: 5,
        strandWidth: 0.0042,
        strandThick: 0.0019,
        tipSplay: 0.007,
        midGapFactor: 1.1,
        lengthJitter: 0.14,
        volume: v,
        seed: 570 + i,
        namePrefix: `PompadourWave_${i}`,
      });
    });
  } else if (hair.topStyle === 'afro_cloud') {
    // Voluminous fluffy anime cloud afro built from airy layered C-curl hair strand clusters (zero sphere balls!)
    const curlShell: Array<{ pos: [number, number, number]; n: [number, number, number]; r: number }> = [
      { pos: [0, 0.325, -0.015], n: [0, 1, 0], r: 0.056 },
      { pos: [-0.078, 0.300, 0.012], n: [-0.48, 0.86, 0.18], r: 0.054 },
      { pos: [0.078, 0.300, 0.012], n: [0.48, 0.86, 0.18], r: 0.054 },
      { pos: [0, 0.298, 0.064], n: [0, 0.78, 0.62], r: 0.052 },
      { pos: [-0.122, 0.232, 0.016], n: [-0.88, 0.44, 0.18], r: 0.054 },
      { pos: [0.122, 0.232, 0.016], n: [0.88, 0.44, 0.18], r: 0.054 },
      { pos: [-0.088, 0.278, -0.078], n: [-0.55, 0.66, -0.50], r: 0.054 },
      { pos: [0.088, 0.278, -0.078], n: [0.55, 0.66, -0.50], r: 0.054 },
      { pos: [0, 0.232, -0.118], n: [0, 0.42, -0.90], r: 0.056 },
      { pos: [-0.112, 0.172, -0.068], n: [-0.82, 0.12, -0.55], r: 0.048 },
      { pos: [0.112, 0.172, -0.068], n: [0.82, 0.12, -0.55], r: 0.048 },
      { pos: [-0.118, 0.178, 0.048], n: [-0.84, 0.14, 0.52], r: 0.046 },
      { pos: [0.118, 0.178, 0.048], n: [0.84, 0.14, 0.52], r: 0.046 },
    ];
    curlShell.forEach((cs, i) => {
      addCurlyStrandCluster(slot, mats.hair, {
        center: [cs.pos[0] * v, cs.pos[1], cs.pos[2] * v],
        normal: cs.n,
        radius: cs.r,
        strandCount: 6,
        strandWidth: 0.0052,
        strandThick: 0.0022,
        volume: v,
        seed: 600 + i,
        namePrefix: `AfroCurlCloud_${i}`,
      });
    });
  } else if (hair.topStyle === 'flat_top_crown') {
    // Crisp high architectural flat-top sculpted from upright layered fine hair strand bundles
    const ringCount = 12;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2;
      const sx = Math.sin(ang);
      const cz = Math.cos(ang);
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [sx * 0.098 * v, 0.224, -0.018 + cz * 0.102 * v],
          [sx * 0.108 * v, 0.268, -0.018 + cz * 0.112 * v],
          [sx * 0.110 * v, 0.314, -0.018 + cz * 0.114 * v],
          [sx * 0.104 * v, 0.326, -0.018 + cz * 0.108 * v],
        ],
        outDir: [sx, 0.18, cz],
        spreadWidth: 0.018 * v,
        spreadDepth: 0.008 * v,
        strandCount: 4,
        strandWidth: 0.0044,
        strandThick: 0.0018,
        tipSplay: 0.0045,
        midGapFactor: 1.0,
        lengthJitter: 0.08,
        volume: v,
        seed: 630 + i,
        namePrefix: `FlatTopRim_${i}`,
      });
    }
    // Inner upright crown fill strands forming the textured flat plateau
    [
      [0, -0.018],
      [-0.048, -0.018],
      [0.048, -0.018],
      [0, 0.032],
      [0, -0.068],
    ].forEach(([fx, fz], i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [fx * v, 0.258, fz * v],
          [fx * v, 0.294, fz * v],
          [fx * v, 0.324, fz * v],
        ],
        outDir: [0, 0.25, 1],
        spreadWidth: 0.022 * v,
        spreadDepth: 0.014 * v,
        strandCount: 5,
        strandWidth: 0.0044,
        strandThick: 0.0018,
        tipSplay: 0.005,
        midGapFactor: 1.0,
        lengthJitter: 0.08,
        volume: v,
        seed: 650 + i,
        namePrefix: `FlatTopCore_${i}`,
      });
    });
  } else if (hair.topStyle === 'cat_tufts_crown') {
    // Adorable twin anime hair cat-ear tufts built from layered fine hair strands (zero solid horns!)
    ([-1, 1] as const).forEach((s) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [s * 0.052, 0.252, 0.008],
          [s * 0.072, 0.288, 0.006],
          [s * 0.092, 0.324, 0.000],
          [s * 0.106, 0.356, -0.006],
        ],
        outDir: [s * 0.35, 0.25, 0.9],
        spreadWidth: 0.020 * v,
        spreadDepth: 0.010 * v,
        strandCount: 6,
        strandWidth: 0.0040,
        strandThick: 0.0018,
        tipSplay: 0.009,
        midGapFactor: 1.2,
        lengthJitter: 0.18,
        volume: v,
        seed: 670 + (s > 0 ? 5 : 0),
        namePrefix: `CatHairTuftMain_${s > 0 ? 'L' : 'R'}`,
      });
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [s * 0.070, 0.242, -0.006],
          [s * 0.092, 0.280, -0.008],
          [s * 0.104, 0.318, -0.010],
          [s * 0.108, 0.344, -0.012],
        ],
        outDir: [s * 0.60, 0.30, -0.74],
        spreadWidth: 0.014 * v,
        spreadDepth: 0.007 * v,
        strandCount: 4,
        strandWidth: 0.0038,
        strandThick: 0.0017,
        tipSplay: 0.008,
        midGapFactor: 1.15,
        lengthJitter: 0.18,
        volume: v,
        seed: 680 + (s > 0 ? 5 : 0),
        namePrefix: `CatHairTuftBack_${s > 0 ? 'L' : 'R'}`,
      });
    });
  } else if (hair.topStyle === 'ahoge_crown') {
    // Iconic springy curved anime ahoge antenna lock sprouting from top center
    addHairLock(slot, {
      points: [
        [0.0, 0.278, 0.002],
        [-0.012, 0.326, 0.012],
        [0.018, 0.362, 0.022],
        [0.052, 0.344, 0.028],
      ],
      widthStart: 0.014 * v,
      widthMid: 0.012 * v,
      thickStart: 0.010 * v,
      thickMid: 0.009 * v,
      lengthSegments: 18,
      faceOutDir: new THREE.Vector3(0, 0.2, 1),
      ridgeSharpness: 0.26,
    }, mats.hair, 'AnimeAhoge');
  } else if (hair.topStyle === 'topknot_bun_crown') {
    // High samurai / martial arts topknot bun seated on upper crown with accent band
    const knotGroup = new THREE.Group();
    knotGroup.position.set(0, 0.292, -0.048);
    knotGroup.rotation.x = -0.32;

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.030 * v, 0.008, 12, 22), mats.hairAccessory);
    band.rotation.x = Math.PI * 0.5;
    band.position.y = -0.004;

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.050 * v, 24, 20), mats.hair);
    bun.scale.set(0.95, 1.08, 1.0);
    bun.position.y = 0.032;
    bun.castShadow = true;
    bun.receiveShadow = true;

    knotGroup.add(band, bun);
    slot.add(knotGroup);

    // Swept trailing lock out of topknot
    addHairLock(slot, {
      points: [
        [0, 0.318, -0.056],
        [0, 0.322, -0.118],
        [0, 0.278, -0.175],
      ],
      widthStart: 0.026 * v,
      widthMid: 0.024 * v,
      thickStart: 0.018 * v,
      thickMid: 0.015 * v,
      lengthSegments: 16,
      faceOutDir: new THREE.Vector3(0, 0.5, -0.85),
    }, mats.hair, 'TopknotTail');
  } else if (hair.topStyle === 'odango_high_crown') {
    // High twin odango buns perched high on the crown
    ([-1, 1] as const).forEach((s) => {
      const g = new THREE.Group();
      g.position.set(s * 0.095, 0.282, -0.018);
      g.rotation.z = -s * 0.42;

      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.054 * v, 24, 20), mats.hair);
      bun.castShadow = true;
      bun.receiveShadow = true;

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.038 * v, 0.008, 10, 22), mats.hairAccessory);
      band.rotation.x = Math.PI * 0.5;
      band.position.y = -0.034;

      g.add(bun, band);
      slot.add(g);
    });
  } else if (hair.topStyle === 'vegeta_flame_crown') {
    // Tall flame-shaped swept-up Saiyan crown sculpted entirely from layered rising fine hair-strand clusters (zero solid cone!)
    const vegetaSpikes: Array<{ pts: [number, number, number][]; spread: number; count: number; out: [number, number, number] }> = [
      // Tallest central apex flame strands
      { pts: [[0, 0.255, 0.016], [0, 0.330, -0.008], [0, 0.402, -0.038], [0, 0.468, -0.064]], spread: 0.028, count: 7, out: [0, 0.25, 0.96] },
      // Inner left & right flame bundles curving upward toward apex
      { pts: [[-0.042, 0.254, 0.014], [-0.076, 0.318, -0.008], [-0.082, 0.380, -0.028], [-0.068, 0.434, -0.048]], spread: 0.023, count: 6, out: [-0.55, 0.3, 0.78] },
      { pts: [[0.042, 0.254, 0.014], [0.076, 0.318, -0.008], [0.082, 0.380, -0.028], [0.068, 0.434, -0.048]], spread: 0.023, count: 6, out: [0.55, 0.3, 0.78] },
      // Outer swept-up temple wing flames
      { pts: [[-0.080, 0.236, -0.004], [-0.126, 0.290, -0.022], [-0.140, 0.340, -0.038], [-0.130, 0.388, -0.052]], spread: 0.020, count: 5, out: [-0.88, 0.25, 0.38] },
      { pts: [[0.080, 0.236, -0.004], [0.126, 0.290, -0.022], [0.140, 0.340, -0.038], [0.130, 0.388, -0.052]], spread: 0.020, count: 5, out: [0.88, 0.25, 0.38] },
      // Rear-sweeping upper flame strands
      { pts: [[-0.040, 0.256, -0.064], [-0.072, 0.314, -0.094], [-0.080, 0.368, -0.116], [-0.070, 0.416, -0.132]], spread: 0.022, count: 5, out: [-0.45, 0.35, -0.82] },
      { pts: [[0.040, 0.256, -0.064], [0.072, 0.314, -0.094], [0.080, 0.368, -0.116], [0.070, 0.416, -0.132]], spread: 0.022, count: 5, out: [0.45, 0.35, -0.82] },
      { pts: [[0, 0.254, -0.078], [0, 0.308, -0.116], [0, 0.358, -0.146], [0, 0.402, -0.165]], spread: 0.024, count: 6, out: [0, 0.38, -0.92] },
    ];
    vegetaSpikes.forEach((sp, i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: sp.pts,
        outDir: sp.out,
        spreadWidth: sp.spread * v,
        spreadDepth: sp.spread * 0.50 * v,
        strandCount: sp.count,
        strandWidth: 0.0048,
        strandThick: 0.0021,
        tipSplay: 0.012,
        midGapFactor: 1.2,
        lengthJitter: 0.18,
        volume: v,
        seed: 750 + i,
        namePrefix: `VegetaFlameSpike_${i}`,
      });
    });
  } else if (hair.topStyle === 'parted_center_crown') {
    // Soft elevated twin crown-flow locks radiating cleanly out from the 50:50 center part
    ([-1, 1] as const).forEach((s) => {
      const zRows = [0.032, -0.012, -0.056];
      zRows.forEach((zr, idx) => {
        addHairLock(
          slot,
          {
            points: [
              [s * 0.006, 0.284 - idx * 0.005, zr],
              [s * 0.054, 0.292 - idx * 0.006, zr + 0.004],
              [s * 0.106, 0.244 - idx * 0.008, zr - 0.006],
              [s * 0.124, 0.175 - idx * 0.010, zr - 0.014],
            ],
            widthStart: 0.028 * v,
            widthMid: 0.032 * v,
            widthEnd: 0.010 * v,
            thickStart: 0.013 * v,
            thickMid: 0.016 * v,
            thickEnd: 0.005 * v,
            lengthSegments: 22,
            radialSegments: 14,
            strandCount: 5,
            strandDepth: 0.15,
            faceOutDir: new THREE.Vector3(s * 0.7, 0.7, 0.1),
            ridgeSharpness: 0.18,
          },
          mats.hair,
          `CenterPartFlow_${s > 0 ? 'L' : 'R'}_${idx}`,
        );
      });
    });
  } else if (hair.topStyle === 'side_part_crown') {
    // Asymmetric 7:3 side-part crown locks flowing sweepingly from x = -0.044 across crown to right side
    const zRows = [0.036, -0.006, -0.048];
    zRows.forEach((zr, idx) => {
      // Heavy right-sweeping crown wave
      addHairLock(
        slot,
        {
          points: [
            [-0.042, 0.278 - idx * 0.005, zr],
            [0.016, 0.298 - idx * 0.005, zr + 0.010],
            [0.088, 0.264 - idx * 0.006, zr + 0.004],
            [0.122, 0.192 - idx * 0.008, zr - 0.010],
          ],
          widthStart: 0.030 * v,
          widthMid: 0.036 * v,
          widthEnd: 0.010 * v,
          thickStart: 0.013 * v,
          thickMid: 0.017 * v,
          thickEnd: 0.005 * v,
          lengthSegments: 22,
          radialSegments: 14,
          strandCount: 5,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(0.45, 0.85, 0.22),
          ridgeSharpness: 0.18,
        },
        mats.hair,
        `SidePartSweepMain_${idx}`,
      );
      // Sleek left-side tuck lock
      addHairLock(
        slot,
        {
          points: [
            [-0.048, 0.274 - idx * 0.005, zr],
            [-0.096, 0.254 - idx * 0.006, zr],
            [-0.122, 0.186 - idx * 0.008, zr - 0.010],
          ],
          widthStart: 0.024 * v,
          widthMid: 0.026 * v,
          widthEnd: 0.008 * v,
          thickStart: 0.011 * v,
          thickMid: 0.013 * v,
          thickEnd: 0.004 * v,
          lengthSegments: 18,
          radialSegments: 14,
          strandCount: 5,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(-0.82, 0.52, 0.1),
          ridgeSharpness: 0.18,
        },
        mats.hair,
        `SidePartSweepMinor_${idx}`,
      );
    });
  }
}

/**
 * 2. FRONT HAIR / BANGS (Default 'reference_parted' closely matches Reference Images 1, 2, 4!)
 */
export function buildHairFront(
  rig: HumanoidRig,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): void {
  const slot = rig.slots.hairFront;
  disposeGroupGeometries(slot);
  slot.clear();
  if (hair.frontStyle === 'none') return;

  if (buildRefCollectionFrontHair(slot, hair, mats)) {
    if (isSelfContainedRefSheetHair(hair.frontStyle) || isRef53To73Hair(hair.frontStyle) || isRef74To94Hair(hair.frontStyle) || isRef95To115Hair(hair.frontStyle)) {
      addCrownPolePatch(slot, mats.hair, 'RefCrownSeal');
    }
    return;
  }

  const v = hair.volume;
  const frontOut = new THREE.Vector3(0, 0.15, 1);

  if (hair.frontStyle === 'reference_parted') {
    // Exact sculpted plump curved bangs with crown-tucked seamless roots:
    // 1) Prominent center-left curved lock (sweeping slightly right)
    addHairLock(slot, {
      points: [
        [-0.014, 0.275, 0.022],
        [-0.016, 0.238, 0.114],
        [-0.008, 0.184, 0.136],
        [0.009, 0.142, 0.129],
      ],
      widthStart: 0.034 * v,
      widthMid: 0.033 * v,
      thickStart: 0.018 * v,
      thickMid: 0.018 * v,
      faceOutDir: frontOut,
      ridgeSharpness: 0.22,
    }, mats.hair, 'Bang_CenterMain');

    // 2) Left inner lock curving gently left-center
    addHairLock(slot, {
      points: [
        [-0.042, 0.268, 0.020],
        [-0.056, 0.226, 0.105],
        [-0.058, 0.175, 0.122],
        [-0.052, 0.140, 0.117],
      ],
      widthStart: 0.029 * v,
      widthMid: 0.026 * v,
      thickStart: 0.016 * v,
      thickMid: 0.016 * v,
      faceOutDir: new THREE.Vector3(-0.35, 0.12, 0.92),
    }, mats.hair, 'Bang_LeftInner');

    // 3) Right inner curved lock (distinct gap from center main!)
    addHairLock(slot, {
      points: [
        [0.026, 0.272, 0.022],
        [0.044, 0.232, 0.108],
        [0.052, 0.180, 0.125],
        [0.064, 0.144, 0.117],
      ],
      widthStart: 0.030 * v,
      widthMid: 0.029 * v,
      thickStart: 0.017 * v,
      thickMid: 0.017 * v,
      faceOutDir: new THREE.Vector3(0.32, 0.12, 0.94),
    }, mats.hair, 'Bang_RightInner');

    // 4) Left temple outer framing lock (root embedded inside upper crown dome -> smooth flow over temple)
    addHairLock(slot, {
      points: [
        [-0.064, 0.264, 0.016],
        [-0.096, 0.224, 0.068],
        [-0.111, 0.168, 0.088],
        [-0.106, 0.110, 0.078],
      ],
      widthStart: 0.026 * v,
      widthMid: 0.022 * v,
      thickStart: 0.015 * v,
      thickMid: 0.014 * v,
      faceOutDir: new THREE.Vector3(-0.72, 0.08, 0.68),
    }, mats.hair, 'Bang_LeftTemple');

    // 5) Right temple outer framing lock
    addHairLock(slot, {
      points: [
        [0.064, 0.264, 0.016],
        [0.096, 0.224, 0.068],
        [0.111, 0.168, 0.088],
        [0.106, 0.110, 0.078],
      ],
      widthStart: 0.026 * v,
      widthMid: 0.022 * v,
      thickStart: 0.015 * v,
      thickMid: 0.014 * v,
      faceOutDir: new THREE.Vector3(0.72, 0.08, 0.68),
    }, mats.hair, 'Bang_RightTemple');

    // 5b) Smooth temple-bridge blending strands uniting front bangs cleanly into side locks (zero bare temple gap)
    ([-1, 1] as const).forEach((s) => {
      addHairLock(slot, {
        points: [
          [s * 0.074, 0.256, 0.004],
          [s * 0.112, 0.204, 0.042],
          [s * 0.117, 0.154, 0.056],
          [s * 0.112, 0.118, 0.054],
        ],
        widthStart: 0.022 * v,
        widthMid: 0.018 * v,
        widthEnd: 0.003,
        thickStart: 0.011 * v,
        thickMid: 0.010 * v,
        thickEnd: 0.002,
        faceOutDir: new THREE.Vector3(s * 0.86, 0.08, 0.50),
        ridgeSharpness: 0.18,
      }, mats.hair, `Bang_${s > 0 ? 'Right' : 'Left'}TempleBridge`);
    });

    // 6) Delicate wispy strand-by-strand micro-locks ("helai demi helai") blending seamlessly from crown
    const wispyRef: Array<{ pts: [number, number, number][]; w: number; out: [number, number, number] }> = [
      { pts: [[-0.028, 0.278, 0.018], [-0.036, 0.230, 0.116], [-0.030, 0.168, 0.135], [-0.022, 0.136, 0.131]], w: 0.010, out: [-0.18, 0.12, 0.96] },
      { pts: [[0.012, 0.278, 0.020], [0.022, 0.234, 0.120], [0.030, 0.174, 0.136], [0.038, 0.138, 0.129]], w: 0.010, out: [0.18, 0.12, 0.96] },
      { pts: [[-0.060, 0.266, 0.018], [-0.082, 0.218, 0.094], [-0.086, 0.160, 0.110], [-0.080, 0.124, 0.102]], w: 0.009, out: [-0.55, 0.10, 0.82] },
      { pts: [[0.058, 0.266, 0.018], [0.080, 0.218, 0.094], [0.086, 0.160, 0.110], [0.082, 0.124, 0.102]], w: 0.009, out: [0.55, 0.10, 0.82] },
    ];
    wispyRef.forEach((ws, idx) => {
      addHairLock(
        slot,
        {
          points: ws.pts,
          widthStart: ws.w * v,
          widthMid: ws.w * 0.88 * v,
          widthEnd: 0.002,
          thickStart: 0.007 * v,
          thickMid: 0.006 * v,
          thickEnd: 0.0015,
          strandCount: 3,
          strandDepth: 0.14,
          faceOutDir: new THREE.Vector3(ws.out[0], ws.out[1], ws.out[2]),
          ridgeSharpness: 0.24,
        },
        mats.hair,
        `Bang_RefWispy_${idx}`,
      );
    });
  } else if (hair.frontStyle === 'straight_blunt') {
    // Even straight bangs built from thin stacked overlapping hair layers + delicate feathered wispy tips
    // (preserves the crisp straight silhouette while eliminating any solid helmet look)
    const bluntSkull = [
      { y: 0.103, rx: 0.113, rz: 0.122, oz: -0.019 },
      { y: 0.128, rx: 0.115, rz: 0.126, oz: -0.019 },
      { y: 0.156, rx: 0.116, rz: 0.129, oz: -0.019 },
      { y: 0.196, rx: 0.112, rz: 0.126, oz: -0.020 },
      { y: 0.236, rx: 0.095, rz: 0.107, oz: -0.018 },
      { y: 0.264, rx: 0.065, rz: 0.073, oz: -0.015 },
      { y: 0.280, rx: 0.025, rz: 0.028, oz: -0.012 },
    ];
    const sampleBluntSkull = (wy: number) => {
      if (wy <= bluntSkull[0].y) return bluntSkull[0];
      const last = bluntSkull[bluntSkull.length - 1];
      if (wy >= last.y) return last;
      for (let k = 0; k < bluntSkull.length - 1; k++) {
        const a = bluntSkull[k];
        const b = bluntSkull[k + 1];
        if (wy >= a.y && wy <= b.y) {
          const t = (wy - a.y) / Math.max(1e-5, b.y - a.y);
          return {
            rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
            rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
            oz: THREE.MathUtils.lerp(a.oz, b.oz, t),
          };
        }
      }
      return last;
    };
    const vEff = Math.max(0.995, v);
    const capRx = 0.1285 * 1.005 * vEff;
    const capRy = 0.1285 * 1.052 * (1 + (vEff - 1) * 0.45);
    const capRz = 0.1285 * 1.098 * vEff;
    const bluntPt = (theta: number, y: number, rAdd = 0): [number, number, number] => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const sk = sampleBluntSkull(y);
      const dyCap = THREE.MathUtils.clamp((y - 0.163) / capRy, -0.96, 0.96);
      const cosLat = Math.sqrt(Math.max(0.04, 1 - dyCap * dyCap));
      const frontSlim = THREE.MathUtils.smoothstep(cosT * capRz * cosLat, 0.0, 0.09) * 0.024;
      const domeRx = capRx * cosLat;
      const domeRz = capRz * cosLat * (1 - frontSlim);
      const lowerT = THREE.MathUtils.smoothstep(0.23 - y, 0.0, 0.11);
      const rx = Math.max(sk.rx + 0.0085, THREE.MathUtils.lerp(domeRx, sk.rx + 0.011, lowerT * 0.65));
      const rz = Math.max(sk.rz + 0.0095, THREE.MathUtils.lerp(domeRz, sk.rz + 0.012, lowerT * 0.65));
      const oz = THREE.MathUtils.lerp(-0.017, sk.oz, lowerT * 0.6);
      return [sinT * (rx + rAdd), y, oz + cosT * (rz + rAdd)];
    };

    // Layer 1: Inner foundation thin overlapping ribbons (9 thin flat clusters flush with crown dome)
    const baseThetas = [-0.96, -0.72, -0.48, -0.24, 0.0, 0.24, 0.48, 0.72, 0.96];
    baseThetas.forEach((th, idx) => {
      const edgeDrop = Math.pow(Math.abs(th), 2.0) * 0.014;
      const yTip = 0.147 - edgeDrop + ((idx % 2 === 0 ? -1 : 1) * 0.0012);
      const th0 = th * 0.74;
      addHairLock(
        slot,
        {
          points: [
            bluntPt(th0, 0.278 - Math.abs(th) * 0.007, -0.0036),
            bluntPt(THREE.MathUtils.lerp(th0, th, 0.55), 0.232, -0.0018),
            bluntPt(th, 0.184, -0.0004),
            bluntPt(th, yTip, -0.0012),
          ],
          widthStart: 0.0180 * v,
          widthMid: 0.0205 * v,
          widthEnd: 0.0046 * v,
          thickStart: 0.0032 * v,
          thickMid: 0.0036 * v,
          thickEnd: 0.0012,
          lengthSegments: 22,
          radialSegments: 16,
          strandCount: 5,
          strandDepth: 0.16,
          faceOutDir: new THREE.Vector3(Math.sin(th), 0.10, Math.cos(th)).normalize(),
          ridgeSharpness: 0.22,
          rootBlend: true,
        },
        mats.hair,
        `Bang_BluntBase_${idx}`,
      );
    });

    // Layer 2: Mid stacked thin staggered ribbons (+1.5mm sleek shingle layer)
    const midThetas = [-0.84, -0.60, -0.36, -0.12, 0.12, 0.36, 0.60, 0.84];
    midThetas.forEach((th, idx) => {
      const edgeDrop = Math.pow(Math.abs(th), 2.0) * 0.015;
      const yTip = 0.145 - edgeDrop + ((idx % 3) - 1) * 0.0018;
      const th0 = th * 0.72;
      const tipDrift = (idx % 2 === 0 ? 1 : -1) * 0.018;
      addHairLock(
        slot,
        {
          points: [
            bluntPt(th0, 0.276 - Math.abs(th) * 0.007, -0.0034),
            bluntPt(THREE.MathUtils.lerp(th0, th, 0.55), 0.228, -0.0010),
            bluntPt(th, 0.180, 0.0012),
            bluntPt(th + tipDrift, yTip, 0.0002),
          ],
          widthStart: 0.0120 * v,
          widthMid: 0.0135 * v,
          widthEnd: 0.0018,
          thickStart: 0.0025 * v,
          thickMid: 0.0028 * v,
          thickEnd: 0.0009,
          lengthSegments: 22,
          radialSegments: 16,
          strandCount: 5,
          strandDepth: 0.18,
          faceOutDir: new THREE.Vector3(Math.sin(th), 0.10, Math.cos(th)).normalize(),
          ridgeSharpness: 0.24,
          rootBlend: true,
        },
        mats.hair,
        `Bang_BluntMid_${idx}`,
      );
    });

    // Layer 3: Outer delicate feathered wispy strand tips ("helai-helai kumpulan rambut")
    const wispSpecs = [
      { th: -0.90, ext: 0.005, drift: -0.028 },
      { th: -0.72, ext: 0.004, drift: -0.018 },
      { th: -0.54, ext: 0.006, drift: 0.022 },
      { th: -0.36, ext: 0.003, drift: -0.016 },
      { th: -0.19, ext: 0.006, drift: 0.024 },
      { th: -0.03, ext: 0.004, drift: -0.015 },
      { th: 0.11, ext: 0.007, drift: 0.020 },
      { th: 0.27, ext: 0.003, drift: -0.020 },
      { th: 0.44, ext: 0.006, drift: 0.018 },
      { th: 0.62, ext: 0.004, drift: -0.016 },
      { th: 0.78, ext: 0.006, drift: 0.024 },
      { th: 0.94, ext: 0.005, drift: 0.028 },
    ];
    wispSpecs.forEach((ws, idx) => {
      const edgeDrop = Math.pow(Math.abs(ws.th), 2.0) * 0.015;
      const yTip = 0.145 - edgeDrop - ws.ext;
      const th0 = ws.th * 0.76;
      addHairLock(
        slot,
        {
          points: [
            bluntPt(th0, 0.272 - Math.abs(ws.th) * 0.007, -0.0030),
            bluntPt(THREE.MathUtils.lerp(th0, ws.th, 0.58), 0.224, -0.0002),
            bluntPt(ws.th, 0.175, 0.0024),
            bluntPt(ws.th + ws.drift, yTip, 0.0012),
          ],
          widthStart: 0.0052 * v,
          widthMid: 0.0048 * v,
          widthEnd: 0.0007,
          thickStart: 0.0018 * v,
          thickMid: 0.0019 * v,
          thickEnd: 0.0007,
          lengthSegments: 22,
          radialSegments: 14,
          strandCount: 3,
          strandDepth: 0.16,
          faceOutDir: new THREE.Vector3(Math.sin(ws.th), 0.10, Math.cos(ws.th)).normalize(),
          ridgeSharpness: 0.28,
          rootBlend: true,
        },
        mats.hair,
        `Bang_BluntWisp_${idx}`,
      );
    });
  } else if (hair.frontStyle === 'wavy_wispy') {
    const offsets = [-0.068, -0.032, 0.004, 0.040, 0.072];
    offsets.forEach((x, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const zC = Math.sqrt(Math.max(0.01, 0.134 * 0.134 - x * x * 0.7));
      addHairLock(slot, {
        points: [
          [x * 0.7, 0.268, 0.032],
          [x + dir * 0.008, 0.222, zC * 0.95],
          [x - dir * 0.007, 0.172, zC + 0.005],
          [x + dir * 0.010, 0.132, zC * 0.96],
        ],
        widthStart: 0.022 * v,
        widthMid: 0.021 * v,
        thickStart: 0.014 * v,
        thickMid: 0.014 * v,
        faceOutDir: new THREE.Vector3(x * 4, 0.1, 1),
      }, mats.hair, `Bang_Wavy_${idx}`);
    });
  } else if (hair.frontStyle === 'side_swept') {
    const layers = [
      { x0: -0.045, x1: 0.012, x2: 0.078, yEnd: 0.132, w: 0.034 },
      { x0: -0.020, x1: 0.036, x2: 0.095, yEnd: 0.144, w: 0.029 },
      { x0: -0.074, x1: -0.092, x2: -0.104, yEnd: 0.125, w: 0.024 },
    ];
    layers.forEach((l, i) => {
      addHairLock(slot, {
        points: [
          [l.x0, 0.268, 0.038],
          [l.x1 * 0.6 + l.x0 * 0.4, 0.225, 0.122],
          [l.x1, 0.178, 0.132],
          [l.x2, l.yEnd, 0.096],
        ],
        widthStart: l.w * v,
        widthMid: l.w * 0.95 * v,
        thickStart: 0.016 * v,
        thickMid: 0.016 * v,
        faceOutDir: new THREE.Vector3(l.x1 * 4, 0.1, 1),
      }, mats.hair, `Bang_Swept_${i}`);
    });
  } else if (hair.frontStyle === 'center_curtain') {
    ([-1, 1] as const).forEach((s) => {
      addHairLock(slot, {
        points: [
          [s * 0.008, 0.272, 0.040],
          [s * 0.042, 0.228, 0.120],
          [s * 0.088, 0.165, 0.114],
          [s * 0.110, 0.092, 0.074],
        ],
        widthStart: 0.032 * v,
        widthMid: 0.031 * v,
        thickStart: 0.017 * v,
        thickMid: 0.016 * v,
        faceOutDir: new THREE.Vector3(s * 0.55, 0.1, 0.85),
      }, mats.hair, `Bang_Curtain_${s > 0 ? 'L' : 'R'}`);
    });
  } else if (hair.frontStyle === 'layered_feathered') {
    const xs = [-0.076, -0.045, -0.015, 0.016, 0.048, 0.078];
    const lens = [0.118, 0.145, 0.136, 0.148, 0.132, 0.115];
    xs.forEach((x, idx) => {
      const zC = Math.sqrt(Math.max(0.01, 0.133 * 0.133 - x * x * 0.72));
      addHairLock(slot, {
        points: [
          [x * 0.72, 0.268, 0.032],
          [x * 0.95, 0.220, zC * 0.95],
          [x * 1.03, 0.172, zC + 0.004],
          [x * 1.05, lens[idx], zC * 0.94],
        ],
        widthStart: 0.022 * v,
        widthMid: 0.019 * v,
        thickStart: 0.014 * v,
        thickMid: 0.013 * v,
        faceOutDir: new THREE.Vector3(x * 4.5, 0.1, 1),
      }, mats.hair, `Bang_Feather_${idx}`);
    });
  } else if (hair.frontStyle === 'male_spiky') {
    // Dynamic shonen anime spiky bangs with crisp angled pointed locks
    const spikes: Array<{
      pts: [number, number, number][];
      w: number;
      th: number;
      out: [number, number, number];
    }> = [
      { pts: [[-0.008, 0.270, 0.036], [-0.010, 0.232, 0.118], [-0.002, 0.184, 0.140], [0.018, 0.144, 0.132]], w: 0.028, th: 0.017, out: [0.1, 0.15, 0.98] },
      { pts: [[0.022, 0.268, 0.034], [0.044, 0.228, 0.114], [0.062, 0.182, 0.128], [0.084, 0.148, 0.112]], w: 0.025, th: 0.016, out: [0.42, 0.12, 0.90] },
      { pts: [[-0.036, 0.266, 0.030], [-0.056, 0.226, 0.110], [-0.072, 0.180, 0.124], [-0.088, 0.150, 0.106]], w: 0.025, th: 0.016, out: [-0.45, 0.12, 0.88] },
      { pts: [[0.054, 0.256, 0.024], [0.088, 0.218, 0.088], [0.116, 0.182, 0.098], [0.132, 0.156, 0.084]], w: 0.022, th: 0.014, out: [0.74, 0.15, 0.65] },
      { pts: [[-0.058, 0.256, 0.024], [-0.090, 0.218, 0.088], [-0.118, 0.182, 0.098], [-0.132, 0.154, 0.084]], w: 0.022, th: 0.014, out: [-0.74, 0.15, 0.65] },
      // Energetic upper-front lifted hero tufts
      { pts: [[0.008, 0.274, 0.032], [0.028, 0.266, 0.104], [0.054, 0.244, 0.144]], w: 0.022, th: 0.015, out: [0.28, 0.35, 0.89] },
      { pts: [[-0.026, 0.272, 0.030], [-0.050, 0.264, 0.098], [-0.078, 0.242, 0.136]], w: 0.021, th: 0.014, out: [-0.35, 0.35, 0.87] },
    ];
    spikes.forEach((sp, idx) => {
      addHairLock(slot, {
        points: sp.pts,
        widthStart: sp.w * v,
        widthMid: sp.w * 0.92 * v,
        thickStart: sp.th * v,
        thickMid: sp.th * 0.9 * v,
        lengthSegments: 20,
        faceOutDir: new THREE.Vector3(sp.out[0], sp.out[1], sp.out[2]),
        ridgeSharpness: 0.34,
      }, mats.hair, `MaleBang_Spiky_${idx}`);
    });
  } else if (hair.frontStyle === 'male_curtain') {
    // Stylish modern anime Two-Block / Comma Curtain bangs framing forehead cleanly
    ([-1, 1] as const).forEach((s) => {
      // Main curved comma curtain lock parting gently off-center
      addHairLock(slot, {
        points: [
          [s * 0.010, 0.272, 0.038],
          [s * 0.036, 0.234, 0.118],
          [s * 0.060, 0.182, 0.132],
          [s * 0.044, 0.142, 0.126],
        ],
        widthStart: 0.030 * v,
        widthMid: 0.029 * v,
        thickStart: 0.017 * v,
        thickMid: 0.017 * v,
        faceOutDir: new THREE.Vector3(s * 0.34, 0.12, 0.93),
        ridgeSharpness: 0.24,
      }, mats.hair, `MaleBang_CurtainMain_${s > 0 ? 'L' : 'R'}`);

      // Outer brow framing lock sweeping smoothly toward temple
      addHairLock(slot, {
        points: [
          [s * 0.044, 0.264, 0.032],
          [s * 0.076, 0.224, 0.100],
          [s * 0.098, 0.172, 0.104],
          [s * 0.104, 0.126, 0.086],
        ],
        widthStart: 0.026 * v,
        widthMid: 0.024 * v,
        thickStart: 0.015 * v,
        thickMid: 0.014 * v,
        faceOutDir: new THREE.Vector3(s * 0.65, 0.08, 0.75),
        ridgeSharpness: 0.24,
      }, mats.hair, `MaleBang_CurtainOuter_${s > 0 ? 'L' : 'R'}`);
    });
    // Subtle wispy center accent strand for natural anime depth
    addHairLock(slot, {
      points: [
        [-0.008, 0.268, 0.036],
        [-0.004, 0.228, 0.116],
        [0.006, 0.180, 0.130],
        [0.014, 0.152, 0.126],
      ],
      widthStart: 0.015 * v,
      widthMid: 0.013 * v,
      thickStart: 0.010 * v,
      thickMid: 0.010 * v,
      faceOutDir: frontOut,
      ridgeSharpness: 0.26,
    }, mats.hair, 'MaleBang_CurtainAccent');
  } else if (hair.frontStyle === 'male_slick_back') {
    // Cool swept-up & back slick-back / pompadour locks leaving forehead clean & expressive
    const lanes = [-0.068, -0.040, -0.012, 0.016, 0.044, 0.070];
    lanes.forEach((x, idx) => {
      const centerLift = 1 - Math.min(1, Math.abs(x) / 0.085);
      const zStart = Math.sqrt(Math.max(0.01, 0.114 * 0.114 - x * x * 0.85));
      addHairLock(slot, {
        points: [
          [x * 0.92, 0.194 + (1 - centerLift) * 0.010, zStart],
          [x * 0.94, 0.256 + centerLift * 0.024, zStart * 0.86],
          [x * 0.90, 0.288 + centerLift * 0.022, 0.012],
          [x * 0.86, 0.278 + centerLift * 0.010, -0.078],
          [x * 0.82, 0.236, -0.132],
        ],
        widthStart: 0.024 * v,
        widthMid: 0.028 * v,
        widthEnd: 0.012 * v,
        thickStart: 0.015 * v,
        thickMid: 0.020 * v,
        thickEnd: 0.008 * v,
        lengthSegments: 24,
        faceOutDir: new THREE.Vector3(x * 3.2, 0.85, 0.35),
        ridgeSharpness: 0.22,
      }, mats.hair, `MaleBang_Slick_${idx}`);
    });
  } else if (hair.frontStyle === 'male_messy_crop') {
    // Textured short choppy athletic crop fringe hugging the upper forehead above the brows
    const tufts = [
      { x0: -0.070, x1: -0.082, yEnd: 0.168, w: 0.021 },
      { x0: -0.046, x1: -0.052, yEnd: 0.162, w: 0.023 },
      { x0: -0.020, x1: -0.014, yEnd: 0.158, w: 0.024 },
      { x0: 0.008, x1: 0.016, yEnd: 0.164, w: 0.023 },
      { x0: 0.036, x1: 0.044, yEnd: 0.160, w: 0.023 },
      { x0: 0.066, x1: 0.078, yEnd: 0.168, w: 0.021 },
    ];
    tufts.forEach((tf, idx) => {
      const zMid = Math.sqrt(Math.max(0.01, 0.128 * 0.128 - tf.x1 * tf.x1 * 0.72));
      addHairLock(slot, {
        points: [
          [tf.x0 * 0.8, 0.264, 0.026],
          [tf.x0 * 0.96, 0.226, zMid * 0.92],
          [tf.x1, 0.190, zMid],
          [tf.x1 + (idx % 2 === 0 ? 0.006 : -0.005), tf.yEnd, zMid * 0.95],
        ],
        widthStart: tf.w * v,
        widthMid: tf.w * 0.90 * v,
        thickStart: 0.015 * v,
        thickMid: 0.014 * v,
        lengthSegments: 18,
        faceOutDir: new THREE.Vector3(tf.x1 * 4.2, 0.14, 1),
        ridgeSharpness: 0.30,
      }, mats.hair, `MaleBang_Crop_${idx}`);
    });
  } else if (hair.frontStyle === 'male_widow_peak') {
    // Classic Vegeta / martial warrior M-shaped center V hairline receding at the temples
    addHairLock(slot, {
      points: [
        [0, 0.272, 0.038],
        [0, 0.232, 0.116],
        [0, 0.184, 0.126],
        [0, 0.162, 0.118],
      ],
      widthStart: 0.038 * v,
      widthMid: 0.024 * v,
      thickStart: 0.016 * v,
      thickMid: 0.012 * v,
      faceOutDir: frontOut,
      ridgeSharpness: 0.32,
    }, mats.hair, 'MaleBang_WidowPeakCenter');
    ([-1, 1] as const).forEach((s) => {
      addHairLock(slot, {
        points: [
          [s * 0.046, 0.264, 0.024],
          [s * 0.088, 0.236, 0.072],
          [s * 0.108, 0.190, 0.076],
          [s * 0.112, 0.145, 0.064],
        ],
        widthStart: 0.026 * v,
        widthMid: 0.022 * v,
        thickStart: 0.015 * v,
        thickMid: 0.014 * v,
        faceOutDir: new THREE.Vector3(s * 0.72, 0.1, 0.68),
      }, mats.hair, `MaleBang_WidowSide_${s > 0 ? 'L' : 'R'}`);
    });
  } else if (hair.frontStyle === 'male_emo_sweep') {
    // Dramatic long asymmetrical emo / edgy sweep covering one eye
    const sweepLocks = [
      { x0: -0.055, x1: 0.010, x2: 0.068, yEnd: 0.095, w: 0.036 },
      { x0: -0.025, x1: 0.040, x2: 0.095, yEnd: 0.105, w: 0.032 },
      { x0: 0.010, x1: 0.068, x2: 0.108, yEnd: 0.125, w: 0.026 },
      { x0: -0.078, x1: -0.096, x2: -0.106, yEnd: 0.118, w: 0.024 },
    ];
    sweepLocks.forEach((lk, i) => {
      addHairLock(slot, {
        points: [
          [lk.x0, 0.270, 0.036],
          [(lk.x0 + lk.x1) * 0.5, 0.220, 0.122],
          [lk.x1, 0.160, 0.136],
          [lk.x2, lk.yEnd, 0.108],
        ],
        widthStart: lk.w * v,
        widthMid: lk.w * 0.94 * v,
        thickStart: 0.017 * v,
        thickMid: 0.016 * v,
        faceOutDir: new THREE.Vector3(lk.x1 * 3.5, 0.1, 1),
        ridgeSharpness: 0.28,
      }, mats.hair, `MaleBang_Emo_${i}`);
    });
  } else if (hair.frontStyle === 'male_jagged_shonen') {
    // Wild anime hero criss-cross spiky bangs (7 dense sharp strands)
    const jagged = [
      { x0: -0.075, xMid: -0.092, xTip: -0.078, yEnd: 0.126, w: 0.022 },
      { x0: -0.052, xMid: -0.062, xTip: -0.044, yEnd: 0.136, w: 0.024 },
      { x0: -0.026, xMid: -0.034, xTip: -0.010, yEnd: 0.128, w: 0.025 },
      { x0: 0.002, xMid: 0.008, xTip: -0.016, yEnd: 0.134, w: 0.024 },
      { x0: 0.026, xMid: 0.036, xTip: 0.052, yEnd: 0.126, w: 0.024 },
      { x0: 0.052, xMid: 0.068, xTip: 0.088, yEnd: 0.136, w: 0.023 },
      { x0: 0.074, xMid: 0.096, xTip: 0.106, yEnd: 0.128, w: 0.021 },
    ];
    jagged.forEach((jg, i) => {
      const zMid = Math.sqrt(Math.max(0.01, 0.134 * 0.134 - jg.xMid * jg.xMid * 0.72));
      addHairLock(slot, {
        points: [
          [jg.x0 * 0.75, 0.270, 0.034],
          [jg.xMid * 0.92, 0.222, zMid * 0.96],
          [jg.xMid, 0.174, zMid + 0.006],
          [jg.xTip, jg.yEnd, zMid * 0.94],
        ],
        widthStart: jg.w * v,
        widthMid: jg.w * 0.88 * v,
        thickStart: 0.015 * v,
        thickMid: 0.014 * v,
        faceOutDir: new THREE.Vector3(jg.xMid * 4, 0.1, 1),
        ridgeSharpness: 0.36,
      }, mats.hair, `MaleBang_Jagged_${i}`);
    });
  } else if (hair.frontStyle === 'male_pompadour_front') {
    // Bold forward-jutting rolled anime pompadour ducktail crest sculpted from layered fine strands
    [-0.028, 0.0, 0.028].forEach((px, i) => {
      const lift = i === 1 ? 0.012 : 0.0;
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [px * 0.8, 0.242, 0.024],
          [px, 0.282 + lift, 0.105],
          [px * 0.75, 0.292 + lift, 0.178],
          [px * 0.35, 0.258 + lift * 0.5, 0.212],
        ],
        outDir: [px * 4, 0.85, 0.52],
        spreadWidth: 0.018 * v,
        spreadDepth: 0.010 * v,
        strandCount: 5,
        strandWidth: 0.0044,
        strandThick: 0.0019,
        tipSplay: 0.008,
        midGapFactor: 1.15,
        lengthJitter: 0.14,
        volume: v,
        seed: 1500 + i,
        namePrefix: `MaleBang_PompadourCrest_${i}`,
      });
    });
  } else if (hair.frontStyle === 'male_single_strand') {
    // Clean open forehead with one iconic curled center shonen lock
    addHairLock(slot, {
      points: [
        [-0.006, 0.268, 0.038],
        [-0.014, 0.224, 0.118],
        [-0.006, 0.172, 0.132],
        [0.014, 0.138, 0.124],
      ],
      widthStart: 0.022 * v,
      widthMid: 0.018 * v,
      thickStart: 0.013 * v,
      thickMid: 0.012 * v,
      faceOutDir: frontOut,
      ridgeSharpness: 0.28,
    }, mats.hair, 'MaleBang_SingleStrand');
  } else if (hair.frontStyle === 'male_curly_fringe') {
    // Bouncy curly textured anime fringe sculpted from fine arching C-curl strands (zero sphere puffs!)
    const curls = [-0.072, -0.044, -0.016, 0.014, 0.044, 0.072];
    curls.forEach((cx, i) => {
      const zC = Math.sqrt(Math.max(0.01, 0.126 * 0.126 - cx * cx * 0.78));
      addCurlyStrandCluster(slot, mats.hair, {
        center: [cx, 0.204 + (i % 2) * 0.010, zC],
        normal: [cx * 4.5, 0.28, 0.92],
        radius: 0.024,
        strandCount: 4,
        strandWidth: 0.0040,
        strandThick: 0.0018,
        volume: v,
        seed: 1540 + i,
        namePrefix: `MaleCurlyFringe_${i}`,
      });
      addCurlyStrandCluster(slot, mats.hair, {
        center: [cx * 1.04, 0.172 + ((i + 1) % 2) * 0.008, zC * 0.98],
        normal: [cx * 4.8, 0.12, 0.96],
        radius: 0.019,
        strandCount: 4,
        strandWidth: 0.0036,
        strandThick: 0.0016,
        volume: v,
        seed: 1560 + i,
        namePrefix: `MaleCurlyFringeLow_${i}`,
      });
    });
  } else if (hair.frontStyle === 'female_hime_blunt') {
    // Glossy thick straight anime hime-cut blunt fringe across forehead
    const xs = [-0.084, -0.056, -0.028, 0.0, 0.028, 0.056, 0.084];
    xs.forEach((x, idx) => {
      const zCurve = Math.sqrt(Math.max(0.01, 0.134 * 0.134 - x * x * 0.72));
      addHairLock(slot, {
        points: [
          [x * 0.74, 0.270, 0.034],
          [x * 0.96, 0.222, zCurve * 0.96],
          [x, 0.172, zCurve + 0.002],
          [x, 0.148, zCurve * 0.99],
        ],
        widthStart: 0.022 * v,
        widthMid: 0.022 * v,
        widthEnd: 0.019 * v,
        thickStart: 0.017 * v,
        thickMid: 0.017 * v,
        thickEnd: 0.012 * v,
        faceOutDir: new THREE.Vector3(x * 4.5, 0.1, 1),
        ridgeSharpness: 0.14,
      }, mats.hair, `FemaleBang_Hime_${idx}`);
    });
  } else if (hair.frontStyle === 'female_zigzag_cute') {
    // Playful short choppy micro-zigzag cute anime bangs above eyebrows
    const xs = [-0.074, -0.050, -0.026, -0.002, 0.022, 0.048, 0.074];
    const yEnds = [0.168, 0.184, 0.166, 0.182, 0.164, 0.182, 0.168];
    xs.forEach((x, idx) => {
      const zC = Math.sqrt(Math.max(0.01, 0.130 * 0.130 - x * x * 0.72));
      addHairLock(slot, {
        points: [
          [x * 0.76, 0.268, 0.032],
          [x * 0.96, 0.224, zC * 0.94],
          [x, yEnds[idx], zC * 0.98],
        ],
        widthStart: 0.020 * v,
        widthMid: 0.018 * v,
        thickStart: 0.014 * v,
        thickMid: 0.013 * v,
        faceOutDir: new THREE.Vector3(x * 4.2, 0.12, 1),
        ridgeSharpness: 0.30,
      }, mats.hair, `FemaleBang_Zigzag_${idx}`);
    });
  } else if (hair.frontStyle === 'female_asym_long') {
    // Elegant asymmetrical sweeping long bang draping smoothly past one cheek
    const layers = [
      { x0: -0.052, x1: 0.012, x2: 0.072, x3: 0.098, yEnd: 0.078, w: 0.034 },
      { x0: -0.020, x1: 0.044, x2: 0.094, x3: 0.112, yEnd: 0.098, w: 0.028 },
      { x0: -0.078, x1: -0.098, x2: -0.108, x3: -0.102, yEnd: 0.088, w: 0.024 },
    ];
    layers.forEach((l, i) => {
      addHairLock(slot, {
        points: [
          [l.x0, 0.270, 0.038],
          [l.x1, 0.214, 0.124],
          [l.x2, 0.145, 0.118],
          [l.x3, l.yEnd, 0.082],
        ],
        widthStart: l.w * v,
        widthMid: l.w * 0.92 * v,
        thickStart: 0.016 * v,
        thickMid: 0.015 * v,
        faceOutDir: new THREE.Vector3(l.x1 * 3.8, 0.08, 1),
      }, mats.hair, `FemaleBang_Asym_${i}`);
    });
  } else if (hair.frontStyle === 'male_parted_center') {
    // Rambut Belah 2 (50:50 Center-Part Curtain with layered flow & fine wispy sub-strands)
    ([-1, 1] as const).forEach((s) => {
      // Main sweeping center-parted curtain arch lifting softly from x=0
      addHairLock(
        slot,
        {
          points: [
            [s * 0.005, 0.278, 0.030],
            [s * 0.036, 0.252, 0.114],
            [s * 0.072, 0.194, 0.126],
            [s * 0.084, 0.136, 0.110],
            [s * 0.068, 0.104, 0.096],
          ],
          widthStart: 0.028 * v,
          widthMid: 0.032 * v,
          widthEnd: 0.005 * v,
          thickStart: 0.014 * v,
          thickMid: 0.016 * v,
          thickEnd: 0.003 * v,
          strandCount: 5,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(s * 0.42, 0.14, 0.90),
          ridgeSharpness: 0.22,
        },
        mats.hair,
        `PartedCenter_Main_${s > 0 ? 'L' : 'R'}`,
      );

      // Secondary inner layered strand curving gracefully along the brow bone
      addHairLock(
        slot,
        {
          points: [
            [s * 0.008, 0.274, 0.034],
            [s * 0.026, 0.236, 0.122],
            [s * 0.048, 0.182, 0.134],
            [s * 0.042, 0.140, 0.126],
          ],
          widthStart: 0.018 * v,
          widthMid: 0.017 * v,
          widthEnd: 0.003 * v,
          thickStart: 0.010 * v,
          thickMid: 0.010 * v,
          thickEnd: 0.002 * v,
          strandCount: 4,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(s * 0.25, 0.14, 0.95),
          ridgeSharpness: 0.24,
        },
        mats.hair,
        `PartedCenter_Inner_${s > 0 ? 'L' : 'R'}`,
      );

      // Outer temple-framing sculpted curtain layer
      addHairLock(
        slot,
        {
          points: [
            [s * 0.034, 0.268, 0.022],
            [s * 0.074, 0.230, 0.094],
            [s * 0.104, 0.168, 0.098],
            [s * 0.102, 0.106, 0.078],
          ],
          widthStart: 0.024 * v,
          widthMid: 0.023 * v,
          widthEnd: 0.004 * v,
          thickStart: 0.013 * v,
          thickMid: 0.013 * v,
          thickEnd: 0.003 * v,
          strandCount: 5,
          strandDepth: 0.14,
          faceOutDir: new THREE.Vector3(s * 0.72, 0.08, 0.68),
          ridgeSharpness: 0.22,
        },
        mats.hair,
        `PartedCenter_Outer_${s > 0 ? 'L' : 'R'}`,
      );

      // Fine wispy stray micro-strand peeking softly across forehead ("helai demi helai")
      addHairLock(
        slot,
        {
          points: [
            [s * 0.004, 0.270, 0.036],
            [s * 0.016, 0.224, 0.124],
            [s * 0.024, 0.172, 0.135],
            [s * 0.012, 0.138, 0.129],
          ],
          widthStart: 0.0085 * v,
          widthMid: 0.0075 * v,
          widthEnd: 0.0018,
          thickStart: 0.006 * v,
          thickMid: 0.0055 * v,
          thickEnd: 0.0014,
          strandCount: 3,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(s * 0.15, 0.12, 0.98),
          ridgeSharpness: 0.26,
        },
        mats.hair,
        `PartedCenter_Wisp_${s > 0 ? 'L' : 'R'}`,
      );
    });
  } else if (hair.frontStyle === 'male_vegeta_front') {
    // Deep M-shaped widow's peak + upward flame front built from fine layered hair strands
    addFeatheredStrandCluster(slot, mats.hair, {
      spine: [
        [0, 0.286, 0.014],
        [0, 0.248, 0.098],
        [0, 0.202, 0.123],
        [0, 0.160, 0.119],
      ],
      outDir: [0, 0.15, 1],
      spreadWidth: 0.018 * v,
      spreadDepth: 0.007 * v,
      strandCount: 5,
      strandWidth: 0.0044,
      strandThick: 0.0019,
      tipSplay: 0.006,
      midGapFactor: 1.05,
      lengthJitter: 0.12,
      volume: v,
      seed: 1720,
      namePrefix: 'Vegeta_WidowPeakCenter',
    });
    // Flanking sharp M-valley upward flame sweeps built from layered fine strands
    ([-1, 1] as const).forEach((s) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [s * 0.020, 0.272, 0.028],
          [s * 0.044, 0.308, 0.054],
          [s * 0.068, 0.368, 0.032],
        ],
        outDir: [s * 0.35, 0.35, 0.86],
        spreadWidth: 0.016 * v,
        spreadDepth: 0.008 * v,
        strandCount: 5,
        strandWidth: 0.0042,
        strandThick: 0.0018,
        tipSplay: 0.009,
        midGapFactor: 1.2,
        lengthJitter: 0.16,
        volume: v,
        seed: 1730 + (s > 0 ? 5 : 0),
        namePrefix: `Vegeta_UpSweep_${s > 0 ? 'L' : 'R'}`,
      });
      // Clean high receding temple border descending smoothly to sideburn
      addHairLock(
        slot,
        {
          points: [
            [s * 0.072, 0.256, 0.012],
            [s * 0.098, 0.222, 0.054],
            [s * 0.112, 0.172, 0.056],
            [s * 0.110, 0.125, 0.042],
          ],
          widthStart: 0.022 * v,
          widthMid: 0.018 * v,
          widthEnd: 0.004 * v,
          thickStart: 0.012 * v,
          thickMid: 0.011 * v,
          thickEnd: 0.003 * v,
          strandCount: 4,
          strandDepth: 0.13,
          faceOutDir: new THREE.Vector3(s * 0.78, 0.08, 0.62),
          ridgeSharpness: 0.30,
        },
        mats.hair,
        `Vegeta_TempleEdge_${s > 0 ? 'L' : 'R'}`,
      );
    });
  } else if (hair.frontStyle === 'male_side_part') {
    // Rambut Belah Miring (7:3 diagonal layered side-part with rich strand-by-strand sweep)
    const rightSweepLocks: Array<{ pts: [number, number, number][]; w: number; th: number; out: [number, number, number] }> = [
      // Main sweeping foreground fringe arching diagonally across brow
      {
        pts: [
          [-0.042, 0.276, 0.032],
          [0.002, 0.242, 0.118],
          [0.048, 0.188, 0.130],
          [0.082, 0.144, 0.110],
        ],
        w: 0.030,
        th: 0.015,
        out: [0.22, 0.14, 0.96],
      },
      // Mid diagonal feathered strand
      {
        pts: [
          [-0.032, 0.278, 0.026],
          [0.028, 0.244, 0.112],
          [0.078, 0.184, 0.114],
          [0.104, 0.132, 0.086],
        ],
        w: 0.026,
        th: 0.014,
        out: [0.50, 0.12, 0.85],
      },
      // Upper volume lift strand over right temple
      {
        pts: [
          [-0.018, 0.278, 0.020],
          [0.056, 0.242, 0.094],
          [0.102, 0.178, 0.090],
          [0.112, 0.118, 0.068],
        ],
        w: 0.024,
        th: 0.013,
        out: [0.76, 0.10, 0.64],
      },
      // Delicate wispy sub-strands peeking across forehead ("helai demi helai")
      {
        pts: [
          [-0.038, 0.272, 0.036],
          [-0.010, 0.226, 0.124],
          [0.018, 0.174, 0.136],
          [0.036, 0.142, 0.128],
        ],
        w: 0.010,
        th: 0.007,
        out: [0.10, 0.12, 0.98],
      },
      {
        pts: [
          [-0.026, 0.274, 0.034],
          [0.018, 0.230, 0.122],
          [0.056, 0.172, 0.128],
          [0.074, 0.136, 0.116],
        ],
        w: 0.009,
        th: 0.006,
        out: [0.32, 0.12, 0.94],
      },
      // Shorter sleek minor side (left of 7:3 part)
      {
        pts: [
          [-0.048, 0.270, 0.030],
          [-0.078, 0.232, 0.096],
          [-0.102, 0.176, 0.098],
          [-0.104, 0.128, 0.080],
        ],
        w: 0.024,
        th: 0.013,
        out: [-0.68, 0.10, 0.72],
      },
      {
        pts: [
          [-0.050, 0.268, 0.034],
          [-0.064, 0.224, 0.110],
          [-0.074, 0.176, 0.116],
          [-0.068, 0.146, 0.108],
        ],
        w: 0.011,
        th: 0.007,
        out: [-0.45, 0.12, 0.88],
      },
    ];
    rightSweepLocks.forEach((lk, i) => {
      addHairLock(
        slot,
        {
          points: lk.pts,
          widthStart: lk.w * v,
          widthMid: lk.w * 0.92 * v,
          widthEnd: 0.0025,
          thickStart: lk.th * v,
          thickMid: lk.th * 0.92 * v,
          thickEnd: 0.002,
          strandCount: 5,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(lk.out[0], lk.out[1], lk.out[2]),
          ridgeSharpness: 0.24,
        },
        mats.hair,
        `SidePartBang_${i}`,
      );
    });
  } else if (hair.frontStyle === 'braid_bangs_soft') {
    // Airy wispy anime bangs with delicate forehead tendrils tailored for braided hairstyles
    const strands: Array<{ x0: number; x1: number; x2: number; yEnd: number; w: number }> = [
      { x0: -0.064, x1: -0.084, x2: -0.092, yEnd: 0.118, w: 0.020 },
      { x0: -0.038, x1: -0.048, x2: -0.042, yEnd: 0.142, w: 0.022 },
      { x0: -0.014, x1: -0.012, x2: -0.004, yEnd: 0.146, w: 0.018 },
      { x0: 0.012, x1: 0.016, x2: 0.024, yEnd: 0.144, w: 0.019 },
      { x0: 0.038, x1: 0.050, x2: 0.046, yEnd: 0.140, w: 0.022 },
      { x0: 0.064, x1: 0.084, x2: 0.092, yEnd: 0.118, w: 0.020 },
    ];
    strands.forEach((st, idx) => {
      const zC = Math.sqrt(Math.max(0.01, 0.134 * 0.134 - st.x1 * st.x1 * 0.72));
      addHairLock(
        slot,
        {
          points: [
            [st.x0 * 0.72, 0.274, 0.030],
            [st.x1 * 0.92, 0.226, zC * 0.95],
            [st.x1, 0.176, zC + 0.003],
            [st.x2, st.yEnd, zC * 0.95],
          ],
          widthStart: st.w * v,
          widthMid: st.w * 0.90 * v,
          widthEnd: 0.0025,
          thickStart: 0.012 * v,
          thickMid: 0.011 * v,
          thickEnd: 0.002,
          strandCount: 5,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(st.x1 * 4.2, 0.12, 1),
          ridgeSharpness: 0.22,
        },
        mats.hair,
        `BraidBangSoft_${idx}`,
      );
    });
  } else if (hair.frontStyle === 'sleek_diagonal_sweep') {
    // Sleek asymmetric diagonal side-swept bangs matching the reference silhouette, sculpted from
    // thin stacked overlapping hair-cluster ribbons + delicate feathered wispy tips ("tumpukan tipis & helai-helai")
    // so hair fibers flow naturally along the diagonal sweep with zero plastic helmet look or upper forehead seam.
    const skullRef = [
      { y: 0.064, rx: 0.104, rz: 0.113, oz: -0.008 },
      { y: 0.103, rx: 0.113, rz: 0.122, oz: -0.019 },
      { y: 0.128, rx: 0.115, rz: 0.126, oz: -0.019 },
      { y: 0.156, rx: 0.116, rz: 0.129, oz: -0.019 },
      { y: 0.196, rx: 0.112, rz: 0.126, oz: -0.020 },
      { y: 0.236, rx: 0.095, rz: 0.107, oz: -0.018 },
      { y: 0.264, rx: 0.065, rz: 0.073, oz: -0.015 },
      { y: 0.280, rx: 0.025, rz: 0.028, oz: -0.012 },
    ];
    const sampleSkullY = (wy: number) => {
      if (wy <= skullRef[0].y) return skullRef[0];
      const last = skullRef[skullRef.length - 1];
      if (wy >= last.y) return last;
      for (let k = 0; k < skullRef.length - 1; k++) {
        const a = skullRef[k];
        const b = skullRef[k + 1];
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
    };

    const vEff = Math.max(0.995, v);
    const capCenterY = 0.163;
    const capCenterZ = -0.017;
    const capRx = 0.1285 * 1.005 * vEff;
    const capRy = 0.1285 * 1.052 * (1 + (vEff - 1) * 0.45);
    const capRz = 0.1285 * 1.098 * vEff;

    // Places any spline control point cleanly along the smooth crown-dome -> forehead contour
    const surfPt = (theta: number, y: number, radialAdd = 0): [number, number, number] => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const sk = sampleSkullY(y);
      const dyCap = THREE.MathUtils.clamp((y - capCenterY) / capRy, -0.96, 0.96);
      const cosLat = Math.sqrt(Math.max(0.04, 1 - dyCap * dyCap));
      const frontSlim = THREE.MathUtils.smoothstep(cosT * capRz * cosLat, 0.0, 0.09) * 0.024;
      const domeRx = capRx * cosLat;
      const domeRz = capRz * cosLat * (1 - frontSlim);

      const lowerT = THREE.MathUtils.smoothstep(0.23 - y, 0.0, 0.11);
      const sleekRx = Math.max(sk.rx + 0.0085, THREE.MathUtils.lerp(domeRx, sk.rx + 0.0105, lowerT * 0.65));
      const sleekRz = Math.max(sk.rz + 0.0095, THREE.MathUtils.lerp(domeRz, sk.rz + 0.0115, lowerT * 0.65));
      const oz = THREE.MathUtils.lerp(capCenterZ, sk.oz, lowerT * 0.6);

      return [sinT * (sleekRx + radialAdd), y, oz + cosT * (sleekRz + radialAdd)];
    };

    const thetaMin = -1.66;
    const thetaMax = 1.68;
    const partTheta = -0.46;

    // Clean asymmetric diagonal target hairline (high left parting -> sweeping diagonally across forehead to right temple)
    const rawEdgeY = (theta: number): number => {
      if (theta < partTheta) {
        const uL = THREE.MathUtils.clamp((theta - thetaMin) / (partTheta - thetaMin), 0, 1);
        return THREE.MathUtils.lerp(0.112, 0.188, Math.pow(uL, 1.14)) + Math.sin(uL * Math.PI) * 0.004;
      }
      const uR = THREE.MathUtils.clamp((theta - partTheta) / (thetaMax - partTheta), 0, 1);
      return THREE.MathUtils.lerp(0.188, 0.104, Math.pow(uR, 0.88)) - Math.sin(uR * Math.PI) * 0.006;
    };
    const edgeY = (theta: number): number =>
      rawEdgeY(theta - 0.05) * 0.22 + rawEdgeY(theta) * 0.56 + rawEdgeY(theta + 0.05) * 0.22;

    // Builds one diagonal sweeping ribbon/strand lock with invisible crown-tucked root & natural diagonal fiber flow
    const addSweepStrand = (
      tipTheta: number,
      dirSign: 1 | -1,
      sweepSpan: number,
      yOffset: number,
      rLayer: number,
      wStart: number,
      wMid: number,
      wEnd: number,
      thStart: number,
      thMid: number,
      thEnd: number,
      strandCount: number,
      strandDepth: number,
      ridgeSharpness: number,
      name: string,
    ) => {
      const yTip = edgeY(tipTheta) + yOffset;
      const rootTheta =
        dirSign === 1
          ? Math.max(partTheta - 0.06, tipTheta - sweepSpan)
          : Math.min(partTheta - 0.02, tipTheta + sweepSpan);
      const yRoot = Math.min(0.281, Math.max(yTip + 0.076, 0.279 - Math.abs(rootTheta) * 0.010));

      const th1 = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.28);
      const th2 = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.62);
      const th3 = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.86);
      const y1 = THREE.MathUtils.lerp(yRoot, yTip, 0.28) + 0.003;
      const y2 = THREE.MathUtils.lerp(yRoot, yTip, 0.62) + 0.002;
      const y3 = THREE.MathUtils.lerp(yRoot, yTip, 0.86) + 0.001;

      const midTheta = THREE.MathUtils.lerp(rootTheta, tipTheta, 0.55);
      addHairLock(
        slot,
        {
          points: [
            surfPt(rootTheta, yRoot, -0.0038),
            surfPt(th1, y1, rLayer * 0.30 - 0.0018),
            surfPt(th2, y2, rLayer - 0.0006),
            surfPt(th3, y3, rLayer - 0.0004),
            surfPt(tipTheta, yTip, rLayer - 0.0016),
          ],
          widthStart: wStart * v,
          widthMid: wMid * v,
          widthEnd: wEnd,
          thickStart: thStart * v,
          thickMid: thMid * v,
          thickEnd: thEnd,
          lengthSegments: 24,
          radialSegments: 16,
          strandCount,
          strandDepth,
          faceOutDir: new THREE.Vector3(Math.sin(midTheta), 0.13, Math.cos(midTheta)).normalize(),
          ridgeSharpness,
          rootBlend: true,
        },
        mats.hair,
        name,
      );
    };

    // LAYER 1: Inner foundation thin overlapping flat ribbons (flush with crown dome, zero gaps)
    const mainBaseThetas = [-0.42, -0.24, -0.06, 0.12, 0.30, 0.49, 0.69, 0.89, 1.11, 1.35, 1.60];
    mainBaseThetas.forEach((th, idx) => {
      const span = THREE.MathUtils.lerp(0.18, 0.38, idx / (mainBaseThetas.length - 1));
      const yVar = idx % 2 === 0 ? 0.0010 : -0.0012;
      addSweepStrand(
        th,
        1,
        span,
        yVar,
        0.0002,
        0.0190,
        0.0215,
        0.0044 * v,
        0.0031,
        0.0034,
        0.0011,
        5,
        0.16,
        0.20,
        `SleekDiag_BaseMain_${idx}`,
      );
    });
    const leftBaseThetas = [-0.52, -0.72, -0.93, -1.15, -1.38, -1.61];
    leftBaseThetas.forEach((th, idx) => {
      const span = THREE.MathUtils.lerp(0.15, 0.30, idx / (leftBaseThetas.length - 1));
      addSweepStrand(
        th,
        -1,
        span,
        idx % 2 === 0 ? 0.001 : -0.0012,
        0.0002,
        0.0180,
        0.0200,
        0.0038 * v,
        0.0030,
        0.0033,
        0.0010,
        5,
        0.16,
        0.20,
        `SleekDiag_BaseLeft_${idx}`,
      );
    });

    // LAYER 2: Mid thin stacked staggered hair clusters (+1.6mm sleek shingle depth)
    const mainMidThetas = [-0.33, -0.14, 0.04, 0.22, 0.41, 0.61, 0.81, 1.03, 1.26, 1.50];
    mainMidThetas.forEach((th, idx) => {
      const span = THREE.MathUtils.lerp(0.22, 0.42, idx / (mainMidThetas.length - 1));
      const yVar = ((idx % 3) - 1) * 0.0020 - 0.0012;
      addSweepStrand(
        th,
        1,
        span,
        yVar,
        0.0018,
        0.0128,
        0.0145,
        0.0019,
        0.0025,
        0.0027,
        0.0008,
        5,
        0.18,
        0.24,
        `SleekDiag_MidMain_${idx}`,
      );
    });
    const leftMidThetas = [-0.62, -0.83, -1.04, -1.27, -1.50];
    leftMidThetas.forEach((th, idx) => {
      const span = THREE.MathUtils.lerp(0.18, 0.34, idx / (leftMidThetas.length - 1));
      addSweepStrand(
        th,
        -1,
        span,
        idx % 2 === 0 ? -0.0016 : 0.0008,
        0.0016,
        0.0120,
        0.0135,
        0.0017,
        0.0024,
        0.0026,
        0.0008,
        5,
        0.18,
        0.24,
        `SleekDiag_MidLeft_${idx}`,
      );
    });

    // LAYER 3: Outer delicate feathered wispy strand tips ("helai-helai kumpulan rambut")
    // Gently extend 3–8mm past the diagonal edge with crisp tapered leaf tips so the rim never looks hard or helmet-like
    const mainWisps = [
      { th: -0.34, span: 0.22, ext: -0.0032 },
      { th: -0.19, span: 0.26, ext: -0.0058 },
      { th: -0.04, span: 0.30, ext: -0.0038 },
      { th: 0.11, span: 0.33, ext: -0.0072 },
      { th: 0.26, span: 0.36, ext: -0.0042 },
      { th: 0.41, span: 0.38, ext: -0.0078 },
      { th: 0.56, span: 0.40, ext: -0.0045 },
      { th: 0.72, span: 0.42, ext: -0.0070 },
      { th: 0.88, span: 0.44, ext: -0.0040 },
      { th: 1.05, span: 0.45, ext: -0.0068 },
      { th: 1.23, span: 0.45, ext: -0.0044 },
      { th: 1.41, span: 0.45, ext: -0.0064 },
      { th: 1.59, span: 0.44, ext: -0.0042 },
    ];
    mainWisps.forEach((ws, idx) => {
      addSweepStrand(
        ws.th,
        1,
        ws.span,
        ws.ext,
        0.0030,
        0.0054,
        0.0050,
        0.0007,
        0.0018,
        0.0019,
        0.0006,
        3,
        0.16,
        0.28,
        `SleekDiag_WispMain_${idx}`,
      );
    });
    const leftWisps = [
      { th: -0.58, span: 0.18, ext: -0.0035 },
      { th: -0.80, span: 0.24, ext: -0.0058 },
      { th: -1.03, span: 0.28, ext: -0.0040 },
      { th: -1.27, span: 0.32, ext: -0.0060 },
      { th: -1.52, span: 0.34, ext: -0.0045 },
    ];
    leftWisps.forEach((ws, idx) => {
      addSweepStrand(
        ws.th,
        -1,
        ws.span,
        ws.ext,
        0.0028,
        0.0050,
        0.0046,
        0.0007,
        0.0017,
        0.0018,
        0.0006,
        3,
        0.16,
        0.28,
        `SleekDiag_WispLeft_${idx}`,
      );
    });

    // LAYER 4: Signature subtle layered flick peeking gently outward just beside viewer's right ear (+X side)
    const earScale = Math.max(0.96, v);
    addHairLock(
      slot,
      {
        points: [
          [0.106 * earScale, 0.132, -0.006],
          [0.123 * earScale, 0.115, -0.013],
          [0.136 * earScale, 0.115, -0.018],
          [0.140 * earScale, 0.126, -0.020],
        ],
        widthStart: 0.011 * v,
        widthMid: 0.009 * v,
        widthEnd: 0.0012,
        thickStart: 0.0052 * v,
        thickMid: 0.0048 * v,
        thickEnd: 0.0010,
        lengthSegments: 18,
        radialSegments: 14,
        strandCount: 3,
        strandDepth: 0.14,
        faceOutDir: new THREE.Vector3(0.88, 0.22, 0.42).normalize(),
        ridgeSharpness: 0.24,
      },
      mats.hair,
      'SleekDiag_RightEarFlick_Main',
    );
    addHairLock(
      slot,
      {
        points: [
          [0.108 * earScale, 0.128, -0.010],
          [0.125 * earScale, 0.112, -0.016],
          [0.139 * earScale, 0.114, -0.022],
          [0.145 * earScale, 0.124, -0.024],
        ],
        widthStart: 0.006 * v,
        widthMid: 0.005 * v,
        widthEnd: 0.0008,
        thickStart: 0.0028 * v,
        thickMid: 0.0026 * v,
        thickEnd: 0.0007,
        lengthSegments: 16,
        radialSegments: 12,
        strandCount: 3,
        strandDepth: 0.14,
        faceOutDir: new THREE.Vector3(0.88, 0.22, 0.42).normalize(),
        ridgeSharpness: 0.28,
      },
      mats.hair,
      'SleekDiag_RightEarFlick_Wisp',
    );
  }
}

/**
 * 3 & 4. LEFT & RIGHT SIDE HAIR (Mounted on hairSideLeftRoot / hairSideRightRoot so they sway!)
 */
export function buildHairSide(
  rig: HumanoidRig,
  side: 'left' | 'right',
  hair: HairConfig,
  mats: CharacterMaterialSet,
): void {
  const s = side === 'left' ? 1 : -1;
  const style = side === 'left' ? hair.leftSideStyle : hair.rightSideStyle;
  const slot = side === 'left' ? rig.slots.hairSideLeft : rig.slots.hairSideRight;
  disposeGroupGeometries(slot);
  slot.clear();
  if (style === 'none') return;

  const v = hair.volume;
  const len = hair.lengthScale;
  const outDir = new THREE.Vector3(s * 0.85, 0.05, 0.52);

  if (style === 'reference_stray') {
    // Lush cheek drape emerging seamlessly from inside the crown dome over the temple (zero floating gap!)
    addHairLock(slot, {
      points: [
        [-s * 0.007, 0.074, -0.032],
        [s * 0.025, 0.016, -0.002],
        [s * 0.026, -0.055, 0.026],
        [s * 0.022, -0.142, 0.034],
        [s * 0.010, -0.22 * len, 0.024],
      ],
      widthStart: 0.026 * v,
      widthMid: 0.024 * v,
      thickStart: 0.014 * v,
      thickMid: 0.015 * v,
      lengthSegments: 28,
      faceOutDir: outDir,
    }, mats.hair, `Side_${side}_CheekLock`);

    // Iconic asymmetrical outward-sweeping stray strand flowing organically from the upper temple crown
    addHairLock(slot, {
      points: [
        [-s * 0.003, 0.070, -0.040],
        [s * 0.029, 0.008, -0.012],
        [s * 0.048, -0.090, 0.014],
        [s * 0.088, -0.21 * len, 0.008],
        [s * 0.118, -0.33 * len, 0.018],
        [s * 0.092, -0.43 * len, 0.034],
      ],
      widthStart: 0.022 * v,
      widthMid: 0.019 * v,
      thickStart: 0.013 * v,
      thickMid: 0.013 * v,
      lengthSegments: 30,
      faceOutDir: new THREE.Vector3(s * 0.78, 0.04, 0.62),
    }, mats.hair, `Side_${side}_StrayCurve`);
  } else if (style === 'reference_drape') {
    addHairLock(slot, {
      points: [
        [-s * 0.007, 0.074, -0.032],
        [s * 0.025, 0.016, -0.002],
        [s * 0.026, -0.062, 0.026],
        [s * 0.026, -0.160, 0.032],
        [s * 0.014, -0.27 * len, 0.020],
      ],
      widthStart: 0.027 * v,
      widthMid: 0.025 * v,
      thickStart: 0.014 * v,
      thickMid: 0.015 * v,
      lengthSegments: 28,
      faceOutDir: outDir,
    }, mats.hair, `Side_${side}_Drape`);

    addHairLock(slot, {
      points: [
        [-s * 0.005, 0.066, -0.056],
        [s * 0.028, 0.002, -0.042],
        [s * 0.038, -0.105, -0.018],
        [s * 0.048, -0.25 * len, -0.018],
        [s * 0.038, -0.40 * len, -0.010],
      ],
      widthStart: 0.026 * v,
      widthMid: 0.024 * v,
      thickStart: 0.014 * v,
      thickMid: 0.014 * v,
      lengthSegments: 28,
      faceOutDir: new THREE.Vector3(s * 0.92, 0.04, 0.32),
    }, mats.hair, `Side_${side}_ShoulderDrape`);
  } else if (style === 'long_straight') {
    addHairLock(slot, {
      points: [
        [-s * 0.007, 0.074, -0.032],
        [s * 0.025, 0.014, -0.004],
        [s * 0.028, -0.12, 0.022],
        [s * 0.032, -0.32 * len, 0.016],
        [s * 0.024, -0.52 * len, 0.012],
      ],
      widthStart: 0.030 * v,
      widthMid: 0.028 * v,
      thickStart: 0.015 * v,
      thickMid: 0.016 * v,
      lengthSegments: 28,
      faceOutDir: outDir,
    }, mats.hair, `Side_${side}_LongStraight`);
  } else if (style === 'soft_wavy') {
    addHairLock(slot, {
      points: [
        [-s * 0.007, 0.074, -0.032],
        [s * 0.026, 0.014, -0.002],
        [s * 0.036, -0.10, 0.024],
        [s * 0.016, -0.22 * len, 0.030],
        [s * 0.048, -0.36 * len, 0.018],
        [s * 0.024, -0.48 * len, 0.026],
      ],
      widthStart: 0.028 * v,
      widthMid: 0.026 * v,
      thickStart: 0.015 * v,
      thickMid: 0.016 * v,
      lengthSegments: 30,
      faceOutDir: outDir,
    }, mats.hair, `Side_${side}_Wavy`);
  } else if (style === 'short_bob') {
    addHairLock(slot, {
      points: [
        [-s * 0.007, 0.074, -0.032],
        [s * 0.026, 0.016, -0.004],
        [s * 0.032, -0.055, 0.020],
        [s * 0.026, -0.13, 0.034],
        [s * -0.008, -0.185 * len, 0.046],
      ],
      widthStart: 0.030 * v,
      widthMid: 0.032 * v,
      thickStart: 0.015 * v,
      thickMid: 0.018 * v,
      lengthSegments: 26,
      faceOutDir: outDir,
    }, mats.hair, `Side_${side}_Bob`);
  } else if (style === 'layered_cheek') {
      addHairLock(slot, {
        points: [
          [-s * 0.007, 0.074, -0.032],
          [s * 0.025, 0.016, -0.002],
          [s * 0.026, -0.062, 0.026],
          [s * 0.016, -0.15, 0.036],
          [s * -0.006, -0.21 * len, 0.036],
        ],
        widthStart: 0.024 * v,
        widthMid: 0.022 * v,
        thickStart: 0.013 * v,
        thickMid: 0.013 * v,
        lengthSegments: 26,
        faceOutDir: outDir,
      }, mats.hair, `Side_${side}_Layered`);
    } else if (style === 'male_taper_short') {
      // Clean short tapered male temple & sideburn lock emerging seamlessly from the temple crown
      addHairLock(slot, {
        points: [
          [-s * 0.006, 0.068, -0.030],
          [s * 0.022, 0.014, -0.006],
          [s * 0.020, -0.028, 0.004],
          [s * 0.018, -0.068, 0.002],
          [s * 0.010, -0.104 * Math.min(1.08, len), -0.006],
        ],
        widthStart: 0.021 * v,
        widthMid: 0.018 * v,
        thickStart: 0.011 * v,
        thickMid: 0.010 * v,
        lengthSegments: 20,
        faceOutDir: new THREE.Vector3(s * 0.92, 0.05, 0.38),
        ridgeSharpness: 0.24,
      }, mats.hair, `Side_${side}_MaleTaper`);

      // Subtle behind-temple upper ear-top trim
      addHairLock(slot, {
        points: [
          [-s * 0.005, 0.064, -0.048],
          [s * 0.024, 0.010, -0.038],
          [s * 0.022, -0.026, -0.038],
          [s * 0.018, -0.064, -0.052],
        ],
        widthStart: 0.019 * v,
        widthMid: 0.016 * v,
        thickStart: 0.010 * v,
        thickMid: 0.010 * v,
        lengthSegments: 16,
        faceOutDir: new THREE.Vector3(s * 0.95, 0.05, -0.25),
        ridgeSharpness: 0.24,
      }, mats.hair, `Side_${side}_MaleEarTop`);
    } else if (style === 'male_textured_side') {
      // Layered dynamic anime male side tufts framing ear & upper jaw (great for Spiky & Wolf Cut!)
      addHairLock(slot, {
        points: [
          [-s * 0.006, 0.070, -0.030],
          [s * 0.025, 0.014, -0.004],
          [s * 0.028, -0.042, 0.012],
          [s * 0.024, -0.105, 0.014],
          [s * 0.008, -0.152 * len, 0.008],
        ],
        widthStart: 0.023 * v,
        widthMid: 0.020 * v,
        thickStart: 0.013 * v,
        thickMid: 0.012 * v,
        lengthSegments: 22,
        faceOutDir: outDir,
        ridgeSharpness: 0.30,
      }, mats.hair, `Side_${side}_MaleTexturedFront`);

      addHairLock(slot, {
        points: [
          [-s * 0.005, 0.062, -0.054],
          [s * 0.028, 0.004, -0.046],
          [s * 0.034, -0.052, -0.044],
          [s * 0.040, -0.115 * len, -0.056],
          [s * 0.024, -0.175 * len, -0.048],
        ],
        widthStart: 0.023 * v,
        widthMid: 0.021 * v,
        thickStart: 0.013 * v,
        thickMid: 0.012 * v,
        lengthSegments: 22,
        faceOutDir: new THREE.Vector3(s * 0.88, 0.04, -0.45),
        ridgeSharpness: 0.32,
      }, mats.hair, `Side_${side}_MaleTexturedBack`);
    } else if (style === 'female_hime_blocks') {
      // Iconic thick blunt-cut anime hime cheek blocks framing the jaw with crown-tucked root
      addHairLock(slot, {
        points: [
          [-s * 0.007, 0.074, -0.032],
          [s * 0.026, 0.016, -0.002],
          [s * 0.028, -0.058, 0.028],
          [s * 0.026, -0.145, 0.034],
          [s * 0.020, -0.215 * len, 0.032],
        ],
        widthStart: 0.032 * v,
        widthMid: 0.034 * v,
        widthEnd: 0.028 * v,
        thickStart: 0.016 * v,
        thickMid: 0.018 * v,
        thickEnd: 0.014 * v,
        lengthSegments: 26,
        faceOutDir: outDir,
        ridgeSharpness: 0.14,
      }, mats.hair, `Side_${side}_HimeBlock`);
    } else if (style === 'male_side_flares') {
      // Classic energetic shonen outward-flared side wing tufts
      addHairLock(slot, {
        points: [
          [-s * 0.006, 0.068, -0.032],
          [s * 0.026, 0.014, -0.006],
          [s * 0.042, -0.032, 0.008],
          [s * 0.072, -0.082 * len, 0.004],
          [s * 0.094, -0.116 * len, -0.008],
        ],
        widthStart: 0.024 * v,
        widthMid: 0.022 * v,
        thickStart: 0.013 * v,
        thickMid: 0.013 * v,
        lengthSegments: 22,
        faceOutDir: new THREE.Vector3(s * 0.85, 0.15, 0.5),
        ridgeSharpness: 0.34,
      }, mats.hair, `Side_${side}_FlareUpper`);

      addHairLock(slot, {
        points: [
          [-s * 0.005, 0.058, -0.050],
          [s * 0.028, 0.002, -0.040],
          [s * 0.044, -0.068, -0.032],
          [s * 0.078, -0.132 * len, -0.044],
        ],
        widthStart: 0.023 * v,
        widthMid: 0.020 * v,
        thickStart: 0.013 * v,
        thickMid: 0.012 * v,
        lengthSegments: 20,
        faceOutDir: new THREE.Vector3(s * 0.88, 0.05, -0.45),
        ridgeSharpness: 0.34,
      }, mats.hair, `Side_${side}_FlareLower`);
    } else if (style === 'curly_side_puffs') {
      // Soft bouncy curly side ringlets sculpted from fine C-curl hair strands (zero sphere blobs!)
      const pts: [number, number, number, number][] = [
        [s * 0.018, -0.015, 0.010, 0.026],
        [s * 0.028, -0.068, 0.016, 0.028],
        [s * 0.026, -0.125 * len, 0.012, 0.026],
        [s * 0.022, -0.050, -0.026, 0.026],
        [s * 0.030, -0.110 * len, -0.024, 0.024],
      ];
      pts.forEach(([px, py, pz, pr], i) => {
        addCurlyStrandCluster(slot, mats.hair, {
          center: [px, py, pz],
          normal: [s * 0.88, -0.10, pz > 0 ? 0.42 : -0.42],
          radius: pr,
          strandCount: 4,
          strandWidth: 0.0040,
          strandThick: 0.0018,
          volume: v,
          seed: 2560 + i + (s > 0 ? 10 : 0),
          namePrefix: `Side_${side}_CurlyStrand_${i}`,
        });
      });
    } else if (style === 'side_braid_strand') {
      // Soft wispy cheek framing lock + delicate woven mini side braid draping over collarbone
      addHairLock(
        slot,
        {
          points: [
            [-s * 0.007, 0.074, -0.032],
            [s * 0.024, 0.016, -0.002],
            [s * 0.022, -0.058, 0.026],
            [s * 0.018, -0.145, 0.032],
            [s * 0.008, -0.215 * len, 0.024],
          ],
          widthStart: 0.017 * v,
          widthMid: 0.015 * v,
          widthEnd: 0.0025,
          thickStart: 0.010 * v,
          thickMid: 0.009 * v,
          thickEnd: 0.002,
          strandCount: 4,
          strandDepth: 0.15,
          faceOutDir: outDir,
        },
        mats.hair,
        `Side_${side}_BraidCheekWisp`,
      );
      addWovenBraid(
        slot,
        [
          [-s * 0.004, 0.066, -0.044],
          [s * 0.026, 0.006, -0.026],
          [s * 0.036, -0.082, -0.002],
          [s * 0.048, -0.20 * len, 0.024],
          [s * 0.036, -0.35 * len, 0.048],
          [s * 0.022, -0.47 * len, 0.058],
        ],
        0.018 * v,
        0.012 * v,
        13,
        mats.hair,
        mats.hairAccessory,
        `Side_${side}_WovenBraid`,
        new THREE.Vector3(s * 0.65, 0.05, 0.76),
      );
    }
  }

/**
 * 5. BACK HAIR (All 10 styles; 'reference_long_layered' recreates Reference Images 1, 2 & 4!)
 * Coordinates are local to hairBackRoot (0, 0.21, -0.055) inside Head.
 */
export function buildHairBack(
  rig: HumanoidRig,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): void {
  const slot = rig.slots.hairBack;
  disposeGroupGeometries(slot);
  slot.clear();
  if (hair.backStyle === 'none') return;

  const v = hair.volume;
  const len = hair.lengthScale;
  const backOut = new THREE.Vector3(0, 0.12, -1);

  if (hair.backStyle === 'reference_long_layered') {
    // Recreating the thick, voluminous, glossy layered silhouette with smooth crown-to-occiput flow!
    // A) Inner deep voluminous hair curtain hugging the rear skull tangentially (zero blunt cutoff step!)
    const innerLocks: Array<{ x0: number; xOcc: number; xMid: number; xTip: number; yEnd: number; z0: number; zOcc: number; zMid: number; zEnd: number; w: number; th: number }> = [
      { x0: 0.0, xOcc: 0.0, xMid: 0.0, xTip: 0.0, yEnd: -0.96, z0: -0.034, zOcc: -0.088, zMid: -0.115, zEnd: -0.078, w: 0.095, th: 0.050 },
      { x0: -0.048, xOcc: -0.068, xMid: -0.135, xTip: -0.120, yEnd: -0.90, z0: -0.024, zOcc: -0.076, zMid: -0.095, zEnd: -0.055, w: 0.088, th: 0.046 },
      { x0: 0.048, xOcc: 0.068, xMid: 0.135, xTip: 0.120, yEnd: -0.90, z0: -0.024, zOcc: -0.076, zMid: -0.095, zEnd: -0.055, w: 0.088, th: 0.046 },
      { x0: -0.080, xOcc: -0.106, xMid: -0.220, xTip: -0.205, yEnd: -0.82, z0: -0.008, zOcc: -0.046, zMid: -0.055, zEnd: -0.025, w: 0.078, th: 0.042 },
      { x0: 0.080, xOcc: 0.106, xMid: 0.220, xTip: 0.205, yEnd: -0.82, z0: -0.008, zOcc: -0.046, zMid: -0.055, zEnd: -0.025, w: 0.078, th: 0.042 },
    ];

    innerLocks.forEach((lk, i) => {
      addHairLock(slot, {
        points: [
          [lk.x0, 0.046, lk.z0],
          [lk.xOcc, -0.038, lk.zOcc],
          [lk.xMid * 0.62, -0.26 * len, lk.zMid * 0.80],
          [lk.xMid, -0.58 * len, lk.zMid],
          [lk.xTip, lk.yEnd * len, lk.zEnd],
        ],
        widthStart: lk.w * 0.72 * v,
        widthMid: lk.w * v,
        thickStart: lk.th * 0.62 * v,
        thickMid: lk.th * v,
        lengthSegments: 32,
        radialSegments: 14,
        faceOutDir: new THREE.Vector3(lk.xMid * 2.2, 0.1, -1),
        ridgeSharpness: 0.24,
      }, mats.hair, `BackRef_Inner_${i}`);
    });

    // B) Outer overlapping sculpted S-curve layers gliding seamlessly out of the upper crown dome
    const outerLocks: Array<{ x0: number; xOcc: number; xMid: number; xTip: number; yEnd: number; z0: number; zOcc: number; zMid: number; zEnd: number; w: number; th: number }> = [
      { x0: -0.012, xOcc: -0.018, xMid: -0.025, xTip: 0.015, yEnd: -0.88, z0: -0.036, zOcc: -0.096, zMid: -0.158, zEnd: -0.115, w: 0.082, th: 0.042 },
      { x0: 0.030, xOcc: 0.044, xMid: 0.078, xTip: 0.068, yEnd: -0.85, z0: -0.032, zOcc: -0.090, zMid: -0.152, zEnd: -0.105, w: 0.076, th: 0.040 },
      { x0: -0.046, xOcc: -0.066, xMid: -0.118, xTip: -0.095, yEnd: -0.83, z0: -0.026, zOcc: -0.084, zMid: -0.146, zEnd: -0.095, w: 0.074, th: 0.040 },
      { x0: 0.066, xOcc: 0.090, xMid: 0.175, xTip: 0.188, yEnd: -0.76, z0: -0.018, zOcc: -0.068, zMid: -0.118, zEnd: -0.068, w: 0.066, th: 0.036 },
      { x0: -0.066, xOcc: -0.090, xMid: -0.175, xTip: -0.188, yEnd: -0.76, z0: -0.018, zOcc: -0.068, zMid: -0.118, zEnd: -0.068, w: 0.066, th: 0.036 },
    ];

    outerLocks.forEach((lk, i) => {
      addHairLock(slot, {
        points: [
          [lk.x0, 0.048, lk.z0],
          [lk.xOcc, -0.036, lk.zOcc],
          [lk.xMid * 0.62, -0.24 * len, lk.zMid * 0.82],
          [lk.xMid, -0.55 * len, lk.zMid],
          [lk.xTip, lk.yEnd * len, lk.zEnd],
        ],
        widthStart: lk.w * 0.68 * v,
        widthMid: lk.w * v,
        thickStart: lk.th * 0.58 * v,
        thickMid: lk.th * v,
        lengthSegments: 32,
        radialSegments: 14,
        faceOutDir: new THREE.Vector3(lk.xMid * 2.5, 0.12, -1),
        ridgeSharpness: 0.25,
      }, mats.hair, `BackRef_Outer_${i}`);
    });

    // C) Smooth post-ear side-back transition locks bridging behind the ears into the main back drape
    ([-1, 1] as const).forEach((s) => {
      addHairLock(slot, {
        points: [
          [s * 0.090, 0.028, 0.018],
          [s * 0.118, -0.052, -0.008],
          [s * 0.145, -0.22 * len, -0.024],
          [s * 0.170, -0.48 * len, -0.028],
          [s * 0.150, -0.68 * len, -0.015],
        ],
        widthStart: 0.034 * v,
        widthMid: 0.042 * v,
        thickStart: 0.018 * v,
        thickMid: 0.024 * v,
        lengthSegments: 28,
        radialSegments: 14,
        faceOutDir: new THREE.Vector3(s * 0.85, 0.06, -0.52),
        ridgeSharpness: 0.22,
      }, mats.hair, `BackRef_EarTransition_${s > 0 ? 'L' : 'R'}`);
    });
  } else if (hair.backStyle === 'long_straight') {
    const cols = [-0.11, -0.058, 0, 0.058, 0.11];
    cols.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.70, 0.046, -0.032 + Math.abs(x) * 0.24],
          [x * 0.96, -0.038, -0.086 + Math.abs(x) * 0.34],
          [x * 1.15, -0.28 * len, -0.105 + Math.abs(x) * 0.35],
          [x * 1.32, -0.62 * len, -0.112 + Math.abs(x) * 0.42],
          [x * 1.28, -0.94 * len, -0.098 + Math.abs(x) * 0.4],
        ],
        widthStart: 0.052 * v,
        widthMid: 0.064 * v,
        widthEnd: 0.024 * v,
        thickStart: 0.026 * v,
        thickMid: 0.034 * v,
        lengthSegments: 30,
        faceOutDir: new THREE.Vector3(x * 3, 0.05, -1),
      }, mats.hair, `BackStraight_${i}`);
    });
  } else if (hair.backStyle === 'long_wavy') {
    const cols = [-0.115, -0.058, 0, 0.058, 0.115];
    cols.forEach((x, i) => {
      const ph = i % 2 === 0 ? 1 : -1;
      addHairLock(slot, {
        points: [
          [x * 0.70, 0.046, -0.032 + Math.abs(x) * 0.24],
          [x * 0.98, -0.038, -0.088 + Math.abs(x) * 0.32],
          [x * 1.25 + ph * 0.022, -0.24 * len, -0.118 + Math.abs(x) * 0.3],
          [x * 1.55 - ph * 0.026, -0.52 * len, -0.148 + Math.abs(x) * 0.35],
          [x * 1.65 + ph * 0.024, -0.78 * len, -0.118 + Math.abs(x) * 0.35],
          [x * 1.35 - ph * 0.012, -0.96 * len, -0.095 + Math.abs(x) * 0.3],
        ],
        widthStart: 0.054 * v,
        widthMid: 0.072 * v,
        thickStart: 0.028 * v,
        thickMid: 0.042 * v,
        lengthSegments: 34,
        faceOutDir: new THREE.Vector3(x * 2.5, 0.08, -1),
      }, mats.hair, `BackWavy_${i}`);
    });
  } else if (hair.backStyle === 'short_bob') {
    const cols = [-0.095, -0.048, 0, 0.048, 0.095];
    cols.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.74, 0.044, -0.030 + Math.abs(x) * 0.24],
          [x * 1.04, -0.032, -0.086 + Math.abs(x) * 0.36],
          [x * 1.22, -0.10 * len, -0.105 + Math.abs(x) * 0.42],
          [x * 1.15, -0.21 * len, -0.092 + Math.abs(x) * 0.45],
          [x * 0.85, -0.285 * len, -0.040 + Math.abs(x) * 0.35],
        ],
        widthStart: 0.050 * v,
        widthMid: 0.062 * v,
        thickStart: 0.026 * v,
        thickMid: 0.038 * v,
        lengthSegments: 28,
        faceOutDir: new THREE.Vector3(x * 3, 0.1, -1),
      }, mats.hair, `BackBob_${i}`);
    });
  } else if (hair.backStyle === 'medium_hair') {
    const cols = [-0.105, -0.052, 0, 0.052, 0.105];
    cols.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.72, 0.046, -0.030 + Math.abs(x) * 0.24],
          [x * 1.00, -0.036, -0.088 + Math.abs(x) * 0.34],
          [x * 1.25, -0.18 * len, -0.112 + Math.abs(x) * 0.38],
          [x * 1.38, -0.36 * len, -0.115 + Math.abs(x) * 0.42],
          [x * 1.25, -0.52 * len, -0.075 + Math.abs(x) * 0.35],
        ],
        widthStart: 0.052 * v,
        widthMid: 0.068 * v,
        thickStart: 0.026 * v,
        thickMid: 0.038 * v,
        lengthSegments: 30,
        faceOutDir: new THREE.Vector3(x * 2.8, 0.08, -1),
      }, mats.hair, `BackMedium_${i}`);
    });
  } else if (hair.backStyle === 'layered_hair') {
    // Upper feathered shoulder layer + lower long pointed layer
    const upper = [-0.105, -0.05, 0, 0.05, 0.105];
    upper.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.72, 0.046, -0.032 + Math.abs(x) * 0.22],
          [x * 1.02, -0.036, -0.092 + Math.abs(x) * 0.34],
          [x * 1.35, -0.18 * len, -0.132 + Math.abs(x) * 0.35],
          [x * 1.52, -0.44 * len, -0.125 + Math.abs(x) * 0.38],
        ],
        widthStart: 0.048 * v,
        widthMid: 0.058 * v,
        thickStart: 0.024 * v,
        thickMid: 0.034 * v,
        lengthSegments: 28,
        faceOutDir: new THREE.Vector3(x * 3, 0.1, -1),
      }, mats.hair, `BackLayerTop_${i}`);
    });
    const lower = [-0.08, 0, 0.08];
    lower.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.68, 0.042, -0.028 + Math.abs(x) * 0.20],
          [x * 0.94, -0.045, -0.082 + Math.abs(x) * 0.25],
          [x * 1.25, -0.38 * len, -0.098],
          [x * 1.15, -0.82 * len, -0.082],
        ],
        widthStart: 0.058 * v,
        widthMid: 0.072 * v,
        thickStart: 0.028 * v,
        thickMid: 0.038 * v,
        lengthSegments: 28,
        faceOutDir: backOut,
      }, mats.hair, `BackLayerBottom_${i}`);
    });
  } else if (hair.backStyle === 'ponytail') {
    // High ponytail tie + lush flowing multi-strand tail
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.010, 12, 24), mats.hairAccessory);
    tie.position.set(0, 0.01, -0.085);
    tie.rotation.x = Math.PI * 0.38;
    slot.add(tie);

    const strands = [
      { dx: 0, dz: -0.015, yEnd: -0.78, w: 0.068, th: 0.044 },
      { dx: -0.042, dz: 0.005, yEnd: -0.70, w: 0.048, th: 0.032 },
      { dx: 0.042, dz: 0.005, yEnd: -0.70, w: 0.048, th: 0.032 },
      { dx: 0, dz: -0.035, yEnd: -0.62, w: 0.052, th: 0.034 },
    ];
    strands.forEach((st, i) => {
      addHairLock(slot, {
        points: [
          [0, 0.01, -0.082],
          [st.dx * 0.8, 0.02, -0.155 + st.dz],
          [st.dx * 1.5, -0.22 * len, -0.215 + st.dz],
          [st.dx * 1.7, -0.52 * len, -0.195 + st.dz],
          [st.dx * 1.1, st.yEnd * len, -0.140 + st.dz],
        ],
        widthStart: st.w * 0.52 * v,
        widthMid: st.w * v,
        thickStart: st.th * 0.55 * v,
        thickMid: st.th * v,
        lengthSegments: 28,
        faceOutDir: backOut,
      }, mats.hair, `Ponytail_${i}`);
    });
  } else if (hair.backStyle === 'side_ponytail') {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.010, 12, 24), mats.hairAccessory);
    tie.position.set(0.095, -0.01, -0.052);
    tie.rotation.set(0.3, -0.6, 0.4);
    slot.add(tie);

    const strands = [
      { dx: 0, dz: 0, yEnd: -0.72, w: 0.062 },
      { dx: 0.035, dz: 0.018, yEnd: -0.64, w: 0.044 },
      { dx: -0.025, dz: -0.022, yEnd: -0.60, w: 0.044 },
    ];
    strands.forEach((st, i) => {
      addHairLock(slot, {
        points: [
          [0.092, -0.01, -0.052],
          [0.165 + st.dx * 0.5, -0.04, -0.075 + st.dz],
          [0.215 + st.dx, -0.26 * len, -0.050 + st.dz],
          [0.205 + st.dx, -0.50 * len, 0.015 + st.dz],
          [0.168 + st.dx * 0.8, st.yEnd * len, 0.038 + st.dz],
        ],
        widthStart: st.w * 0.5 * v,
        widthMid: st.w * v,
        thickStart: 0.026 * v,
        thickMid: 0.036 * v,
        faceOutDir: new THREE.Vector3(0.8, 0.1, 0.55),
      }, mats.hair, `SidePonytail_${i}`);
    });
  } else if (hair.backStyle === 'twin_tail') {
    ([-1, 1] as const).forEach((s) => {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 12, 22), mats.hairAccessory);
      tie.position.set(s * 0.108, 0.015, -0.025);
      tie.rotation.y = s * 0.9;
      slot.add(tie);

      const sub = [
        { ox: 0, oz: 0, yEnd: -0.84, w: 0.060 },
        { ox: s * 0.032, oz: 0.022, yEnd: -0.72, w: 0.042 },
        { ox: -s * 0.015, oz: -0.028, yEnd: -0.76, w: 0.042 },
      ];
      sub.forEach((st, i) => {
        addHairLock(slot, {
          points: [
            [s * 0.105, 0.015, -0.025],
            [s * 0.195 + st.ox * 0.5, 0.005, -0.058 + st.oz],
            [s * 0.255 + st.ox, -0.26 * len, -0.088 + st.oz],
            [s * 0.275 + st.ox, -0.56 * len, -0.075 + st.oz],
            [s * 0.235 + st.ox * 0.7, st.yEnd * len, -0.052 + st.oz],
          ],
          widthStart: st.w * 0.48 * v,
          widthMid: st.w * v,
          thickStart: 0.025 * v,
          thickMid: 0.036 * v,
          lengthSegments: 28,
          faceOutDir: new THREE.Vector3(s * 0.75, 0.05, -0.65),
        }, mats.hair, `TwinTail_${s > 0 ? 'L' : 'R'}_${i}`);
      });
    });
  } else if (hair.backStyle === 'twin_bun') {
    ([-1, 1] as const).forEach((s) => {
      const bunGroup = new THREE.Group();
      bunGroup.position.set(s * 0.115, 0.045, -0.015);
      bunGroup.rotation.z = -s * 0.35;

      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.058 * v, 24, 20), mats.hair);
      bun.scale.set(1.0, 0.92, 0.95);
      bun.castShadow = true;
      bun.receiveShadow = true;

      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.042 * v, 0.016 * v, 12, 24), mats.hair);
      swirl.rotation.x = Math.PI * 0.5;
      swirl.position.y = -0.018;

      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.044 * v, 0.008, 10, 22), mats.hairAccessory);
      wrap.rotation.x = Math.PI * 0.5;
      wrap.position.y = -0.036;

      bunGroup.add(bun, swirl, wrap);
      slot.add(bunGroup);

      // Small dangling twin ribbons/locks under buns
      addHairLock(slot, {
        points: [
          [s * 0.108, 0.01, -0.02],
          [s * 0.145, -0.14 * len, -0.042],
          [s * 0.132, -0.32 * len, -0.035],
        ],
        widthStart: 0.024 * v,
        widthMid: 0.026 * v,
        thickStart: 0.015 * v,
        thickMid: 0.016 * v,
        faceOutDir: new THREE.Vector3(s * 0.8, 0, -0.6),
      }, mats.hair, `TwinBunTail_${s > 0 ? 'L' : 'R'}`);
    });
  } else if (hair.backStyle === 'male_short_taper') {
    // Clean athletic short tapered back / two-block undercut hugging the occiput down to the nape
    const cols = [-0.088, -0.046, 0, 0.046, 0.088];
    cols.forEach((x, i) => {
      const centerAmt = 1 - Math.abs(x) / 0.11;
      const yEnd = -(0.168 + centerAmt * 0.032) * Math.min(1.12, len);
      addHairLock(slot, {
        points: [
          [x * 0.78, 0.028, -0.024],
          [x * 1.05, -0.055, -0.090 + Math.abs(x) * 0.42],
          [x * 0.92, yEnd * 0.68, -0.068 + Math.abs(x) * 0.45],
          [x * 0.68, yEnd, -0.016 + Math.abs(x) * 0.30],
        ],
        widthStart: 0.046 * v,
        widthMid: 0.042 * v,
        thickStart: 0.024 * v,
        thickMid: 0.022 * v,
        lengthSegments: 18,
        faceOutDir: new THREE.Vector3(x * 3.2, 0.1, -1),
        ridgeSharpness: 0.24,
      }, mats.hair, `MaleBackTaper_${i}`);
    });
  } else if (hair.backStyle === 'male_spiky_back') {
    // Shonen anime layered spiky back tufts sculpted from fine separated hair strands
    const upper = [-0.092, -0.046, 0, 0.046, 0.092];
    upper.forEach((x, i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [x * 0.72, 0.036, -0.022],
          [x * 1.06, -0.020, -0.088 + Math.abs(x) * 0.30],
          [x * 1.28, -0.068 * len, -0.122 + Math.abs(x) * 0.36],
          [x * 1.44, -0.108 * len, -0.138 + Math.abs(x) * 0.40],
        ],
        outDir: [x * 3.6, 0.18, -1],
        spreadWidth: 0.022 * v,
        spreadDepth: 0.010 * v,
        strandCount: 5,
        strandWidth: 0.0046,
        strandThick: 0.0020,
        tipSplay: 0.011,
        midGapFactor: 1.2,
        lengthJitter: 0.18,
        volume: v,
        seed: 2980 + i,
        namePrefix: `MaleBackSpikeTop_${i}`,
      });
    });
    const lower = [-0.072, -0.026, 0.026, 0.072];
    lower.forEach((x, i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [x * 0.76, -0.010, -0.034],
          [x * 0.98, -0.082 * len, -0.076 + Math.abs(x) * 0.32],
          [x * 1.12, -0.148 * len, -0.086 + Math.abs(x) * 0.35],
          [x * 1.18, -0.205 * len, -0.088 + Math.abs(x) * 0.36],
        ],
        outDir: [x * 3.2, 0.05, -1],
        spreadWidth: 0.020 * v,
        spreadDepth: 0.009 * v,
        strandCount: 4,
        strandWidth: 0.0044,
        strandThick: 0.0019,
        tipSplay: 0.010,
        midGapFactor: 1.15,
        lengthJitter: 0.18,
        volume: v,
        seed: 3000 + i,
        namePrefix: `MaleBackSpikeLow_${i}`,
      });
    });
  } else if (hair.backStyle === 'male_wolf_cut') {
    // Trendy anime Wolf Cut: full sculpted occiput upper layer + feathered nape locks past collar
    const upper = [-0.095, -0.048, 0, 0.048, 0.095];
    upper.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.78, 0.032, -0.028],
          [x * 1.18, -0.068, -0.112 + Math.abs(x) * 0.36],
          [x * 1.24, -0.178 * len, -0.106 + Math.abs(x) * 0.38],
        ],
        widthStart: 0.044 * v,
        widthMid: 0.042 * v,
        thickStart: 0.024 * v,
        thickMid: 0.022 * v,
        lengthSegments: 18,
        faceOutDir: new THREE.Vector3(x * 3.2, 0.12, -1),
        ridgeSharpness: 0.30,
      }, mats.hair, `MaleWolfUpper_${i}`);
    });
    const nape = [-0.082, -0.042, 0, 0.042, 0.082];
    nape.forEach((x, i) => {
      const flare = Math.sign(x) * 0.022;
      addHairLock(slot, {
        points: [
          [x * 0.74, -0.030, -0.036],
          [x * 0.96, -0.150 * len, -0.072 + Math.abs(x) * 0.30],
          [x * 1.14 + flare, -0.265 * len, -0.088 + Math.abs(x) * 0.32],
          [x * 1.32 + flare, -0.340 * len, -0.108 + Math.abs(x) * 0.30],
        ],
        widthStart: 0.034 * v,
        widthMid: 0.032 * v,
        thickStart: 0.018 * v,
        thickMid: 0.017 * v,
        lengthSegments: 20,
        faceOutDir: new THREE.Vector3(x * 3.0, 0.06, -1),
        ridgeSharpness: 0.32,
      }, mats.hair, `MaleWolfNape_${i}`);
    });
  } else if (hair.backStyle === 'male_slick_undercut') {
    // Sleek swept-back upper volume tapering cleanly into a tight undercut nape
    const cols = [-0.080, -0.040, 0, 0.040, 0.080];
    cols.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.80, 0.038, -0.018],
          [x * 0.98, -0.025, -0.088 + Math.abs(x) * 0.38],
          [x * 0.86, -0.105 * Math.min(1.1, len), -0.064 + Math.abs(x) * 0.38],
          [x * 0.62, -0.165 * Math.min(1.1, len), -0.018 + Math.abs(x) * 0.25],
        ],
        widthStart: 0.044 * v,
        widthMid: 0.038 * v,
        thickStart: 0.023 * v,
        thickMid: 0.019 * v,
        lengthSegments: 18,
        faceOutDir: new THREE.Vector3(x * 3.0, 0.14, -1),
        ridgeSharpness: 0.20,
      }, mats.hair, `MaleSlickBack_${i}`);
    });
  } else if (hair.backStyle === 'male_wild_spikes') {
    // Dramatic anime starburst back silhouette built from layered fine wispy hair-strand clusters (zero thick cones!)
    const radialSpikes = [
      { x0: 0, x1: 0, y1: 0.04, z1: -0.22, spread: 0.024 },
      { x0: -0.05, x1: -0.16, y1: 0.02, z1: -0.19, spread: 0.022 },
      { x0: 0.05, x1: 0.16, y1: 0.02, z1: -0.19, spread: 0.022 },
      { x0: -0.08, x1: -0.22, y1: -0.08, z1: -0.12, spread: 0.020 },
      { x0: 0.08, x1: 0.22, y1: -0.08, z1: -0.12, spread: 0.020 },
      { x0: -0.05, x1: -0.15, y1: -0.19 * len, z1: -0.14, spread: 0.020 },
      { x0: 0.05, x1: 0.15, y1: -0.19 * len, z1: -0.14, spread: 0.020 },
      { x0: 0, x1: 0, y1: -0.22 * len, z1: -0.16, spread: 0.022 },
    ];
    radialSpikes.forEach((sp, i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: [
          [sp.x0, 0.008, -0.026],
          [sp.x1 * 0.42, sp.y1 * 0.38, sp.z1 * 0.48],
          [sp.x1 * 0.74, sp.y1 * 0.72, sp.z1 * 0.78],
          [sp.x1, sp.y1, sp.z1],
        ],
        outDir: [sp.x1 * 2, sp.y1 + 0.15, -1],
        spreadWidth: sp.spread * v,
        spreadDepth: sp.spread * 0.48 * v,
        strandCount: 5,
        strandWidth: 0.0046,
        strandThick: 0.0020,
        tipSplay: 0.013,
        midGapFactor: 1.25,
        lengthJitter: 0.20,
        volume: v,
        seed: 3080 + i,
        namePrefix: `MaleWildSpike_${i}`,
      });
    });
  } else if (hair.backStyle === 'male_samurai_tail') {
    // Tied mid-low samurai warrior ponytail + clean nape wrap
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 12, 22), mats.hairAccessory);
    tie.position.set(0, -0.085, -0.095);
    tie.rotation.x = Math.PI * 0.35;
    slot.add(tie);

    const strands = [
      { dx: 0, dz: -0.012, yEnd: -0.46, w: 0.048 },
      { dx: -0.028, dz: 0.004, yEnd: -0.40, w: 0.034 },
      { dx: 0.028, dz: 0.004, yEnd: -0.40, w: 0.034 },
    ];
    strands.forEach((st, i) => {
      addHairLock(slot, {
        points: [
          [0, -0.085, -0.092],
          [st.dx * 0.7, -0.105, -0.165 + st.dz],
          [st.dx * 1.2, -0.26 * len, -0.185 + st.dz],
          [st.dx * 0.9, st.yEnd * len, -0.145 + st.dz],
        ],
        widthStart: st.w * 0.5 * v,
        widthMid: st.w * v,
        thickStart: 0.022 * v,
        thickMid: 0.028 * v,
        lengthSegments: 22,
        faceOutDir: backOut,
        ridgeSharpness: 0.28,
      }, mats.hair, `SamuraiTail_${i}`);
    });
  } else if (hair.backStyle === 'male_curly_back') {
    // Full layered curly tousled back sculpted from fine C-curl hair strands (zero sphere puffs!)
    const puffs: [number, number, number, number][] = [
      [0, -0.02, -0.090, 0.044],
      [-0.064, -0.025, -0.078, 0.042],
      [0.064, -0.025, -0.078, 0.042],
      [-0.090, -0.085 * len, -0.050, 0.038],
      [0.090, -0.085 * len, -0.050, 0.038],
      [-0.046, -0.105 * len, -0.082, 0.040],
      [0.046, -0.105 * len, -0.082, 0.040],
      [0, -0.145 * len, -0.068, 0.038],
      [-0.062, -0.165 * len, -0.052, 0.034],
      [0.062, -0.165 * len, -0.052, 0.034],
    ];
    puffs.forEach(([px, py, pz, pr], i) => {
      addCurlyStrandCluster(slot, mats.hair, {
        center: [px, py, pz],
        normal: [px * 5.0, 0.08, -0.92],
        radius: pr,
        strandCount: 5,
        strandWidth: 0.0046,
        strandThick: 0.0020,
        volume: v,
        seed: 3130 + i,
        namePrefix: `MaleCurlyBack_${i}`,
      });
    });
  } else if (hair.backStyle === 'female_drill_twins') {
    // Iconic anime twin spiral corkscrew drill curls!
    ([-1, 1] as const).forEach((s) => {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.009, 12, 22), mats.hairAccessory);
      tie.position.set(s * 0.110, 0.010, -0.024);
      tie.rotation.y = s * 0.9;
      slot.add(tie);

      const pts: [number, number, number][] = [];
      const turns = 3.2;
      const steps = 22;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const angle = t * Math.PI * 2 * turns * s;
        const spiralR = (0.046 * (1 - t * 0.52) + 0.008) * v;
        const cx = s * (0.115 + t * 0.105);
        const cy = 0.005 - t * 0.56 * len;
        const cz = -0.028 - t * 0.028;
        pts.push([cx + Math.cos(angle) * spiralR, cy, cz + Math.sin(angle) * spiralR]);
      }
      addHairLock(slot, {
        points: pts,
        widthStart: 0.032 * v,
        widthMid: 0.042 * v,
        widthEnd: 0.006 * v,
        thickStart: 0.026 * v,
        thickMid: 0.034 * v,
        thickEnd: 0.005 * v,
        lengthSegments: 42,
        radialSegments: 12,
        faceOutDir: new THREE.Vector3(s * 0.7, 0.1, -0.7),
        ridgeSharpness: 0.18,
      }, mats.hair, `DrillTwin_${s > 0 ? 'L' : 'R'}`);
    });
  } else if (hair.backStyle === 'female_low_pigtails') {
    // Cute low twin pigtails hanging cleanly over shoulders
    ([-1, 1] as const).forEach((s) => {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.009, 12, 22), mats.hairAccessory);
      tie.position.set(s * 0.095, -0.145, -0.048);
      tie.rotation.y = s * 0.65;
      slot.add(tie);

      const sub = [
        { ox: 0, oz: 0, yEnd: -0.62, w: 0.050 },
        { ox: s * 0.026, oz: 0.020, yEnd: -0.54, w: 0.036 },
      ];
      sub.forEach((st, i) => {
        addHairLock(slot, {
          points: [
            [s * 0.092, -0.145, -0.046],
            [s * 0.135 + st.ox * 0.5, -0.24 * len, -0.022 + st.oz],
            [s * 0.155 + st.ox, -0.44 * len, 0.022 + st.oz],
            [s * 0.138 + st.ox * 0.7, st.yEnd * len, 0.038 + st.oz],
          ],
          widthStart: st.w * 0.52 * v,
          widthMid: st.w * v,
          thickStart: 0.024 * v,
          thickMid: 0.030 * v,
          lengthSegments: 24,
          faceOutDir: new THREE.Vector3(s * 0.65, 0.05, 0.75),
        }, mats.hair, `LowPigtail_${s > 0 ? 'L' : 'R'}_${i}`);
      });
    });
  } else if (hair.backStyle === 'female_fluffy_bob') {
    // Playful flared fluffy wave bob flipping softly outward at neck/shoulders
    const cols = [-0.105, -0.052, 0, 0.052, 0.105];
    cols.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.78, 0.030, -0.026],
          [x * 1.18, -0.10 * len, -0.108 + Math.abs(x) * 0.36],
          [x * 1.32, -0.20 * len, -0.102 + Math.abs(x) * 0.38],
          [x * 1.68, -0.29 * len, -0.132 + Math.abs(x) * 0.32],
        ],
        widthStart: 0.054 * v,
        widthMid: 0.066 * v,
        thickStart: 0.032 * v,
        thickMid: 0.038 * v,
        lengthSegments: 22,
        faceOutDir: new THREE.Vector3(x * 3, 0.1, -1),
        ridgeSharpness: 0.22,
      }, mats.hair, `FluffyBob_${i}`);
    });
  } else if (hair.backStyle === 'female_wolf_layered') {
    // Trendy anime female layered wolf cut: voluminous flared mid-layer + long wispy feathered tail
    const upper = [-0.112, -0.056, 0, 0.056, 0.112];
    upper.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.76, 0.032, -0.028],
          [x * 1.32, -0.14 * len, -0.128 + Math.abs(x) * 0.34],
          [x * 1.68, -0.29 * len, -0.148 + Math.abs(x) * 0.36],
        ],
        widthStart: 0.050 * v,
        widthMid: 0.056 * v,
        thickStart: 0.028 * v,
        thickMid: 0.032 * v,
        lengthSegments: 20,
        faceOutDir: new THREE.Vector3(x * 3.2, 0.12, -1),
        ridgeSharpness: 0.30,
      }, mats.hair, `FemaleWolfTop_${i}`);
    });
    const lower = [-0.095, -0.048, 0, 0.048, 0.095];
    lower.forEach((x, i) => {
      addHairLock(slot, {
        points: [
          [x * 0.74, -0.01, -0.025],
          [x * 1.15, -0.32 * len, -0.095 + Math.abs(x) * 0.3],
          [x * 1.38, -0.68 * len, -0.115 + Math.abs(x) * 0.32],
        ],
        widthStart: 0.048 * v,
        widthMid: 0.052 * v,
        thickStart: 0.026 * v,
        thickMid: 0.028 * v,
        lengthSegments: 24,
        faceOutDir: new THREE.Vector3(x * 2.8, 0.06, -1),
        ridgeSharpness: 0.32,
      }, mats.hair, `FemaleWolfTail_${i}`);
    });
  } else if (hair.backStyle === 'male_vegeta_back') {
    // Swept-upward Saiyan rear flame tufts sculpted from fine layered strands
    const rearFlames: Array<{ pts: [number, number, number][]; spread: number; out: [number, number, number] }> = [
      { pts: [[0, -0.14, -0.048], [0, -0.06, -0.108], [0, 0.02, -0.146], [0, 0.08, -0.168]], spread: 0.025, out: [0, 0.25, -0.96] },
      { pts: [[-0.048, -0.13, -0.042], [-0.086, -0.05, -0.100], [-0.106, 0.02, -0.132], [-0.112, 0.09, -0.148]], spread: 0.022, out: [-0.45, 0.25, -0.86] },
      { pts: [[0.048, -0.13, -0.042], [0.086, -0.05, -0.100], [0.106, 0.02, -0.132], [0.112, 0.09, -0.148]], spread: 0.022, out: [0.45, 0.25, -0.86] },
      { pts: [[-0.084, -0.10, -0.024], [-0.128, -0.03, -0.062], [-0.152, 0.03, -0.086], [-0.162, 0.08, -0.098]], spread: 0.019, out: [-0.78, 0.22, -0.58] },
      { pts: [[0.084, -0.10, -0.024], [0.128, -0.03, -0.062], [0.152, 0.03, -0.086], [0.162, 0.08, -0.098]], spread: 0.019, out: [0.78, 0.22, -0.58] },
      // Crisp lower nape wisps hugging the neck
      { pts: [[-0.036, -0.06, -0.056], [-0.050, -0.135 * Math.min(1.1, len), -0.076], [-0.048, -0.195 * Math.min(1.1, len), -0.066]], spread: 0.016, out: [-0.3, -0.1, -0.95] },
      { pts: [[0.036, -0.06, -0.056], [0.050, -0.135 * Math.min(1.1, len), -0.076], [0.048, -0.195 * Math.min(1.1, len), -0.066]], spread: 0.016, out: [0.3, -0.1, -0.95] },
      { pts: [[0, -0.06, -0.062], [0, -0.145 * Math.min(1.1, len), -0.082], [0, -0.212 * Math.min(1.1, len), -0.072]], spread: 0.018, out: [0, -0.1, -0.99] },
    ];
    rearFlames.forEach((sp, i) => {
      addFeatheredStrandCluster(slot, mats.hair, {
        spine: sp.pts,
        outDir: sp.out,
        spreadWidth: sp.spread * v,
        spreadDepth: sp.spread * 0.46 * v,
        strandCount: 5,
        strandWidth: 0.0046,
        strandThick: 0.0020,
        tipSplay: 0.011,
        midGapFactor: 1.2,
        lengthJitter: 0.18,
        volume: v,
        seed: 3270 + i,
        namePrefix: `VegetaBackFlame_${i}`,
      });
    });
  } else if (hair.backStyle === 'braid_single_back') {
    // Rambut Kepang Tunggal: smooth gathered occiput strands merging seamlessly into a long woven single braid
    ([-1, 1] as const).forEach((s) => {
      addHairLock(
        slot,
        {
          points: [
            [s * 0.095, 0.015, -0.010],
            [s * 0.076, -0.045, -0.072],
            [s * 0.024, -0.105, -0.102],
            [0, -0.135, -0.108],
          ],
          widthStart: 0.048 * v,
          widthMid: 0.042 * v,
          widthEnd: 0.018 * v,
          thickStart: 0.022 * v,
          thickMid: 0.020 * v,
          thickEnd: 0.012 * v,
          strandCount: 5,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(s * 0.55, 0.1, -0.82),
          ridgeSharpness: 0.16,
        },
        mats.hair,
        `SingleBraidGather_${s > 0 ? 'L' : 'R'}`,
      );
    });

    addWovenBraid(
      slot,
      [
        [0, -0.075, -0.098],
        [0, -0.22 * len, -0.122],
        [0, -0.44 * len, -0.118],
        [0, -0.66 * len, -0.105],
        [0, -0.84 * len, -0.095],
      ],
      0.044 * v,
      0.026 * v,
      18,
      mats.hair,
      mats.hairAccessory,
      'SingleBraidBack',
      backOut,
    );
  } else if (hair.backStyle === 'braid_twin_back') {
    // Rambut Kepang Dua: twin woven braids gathering smoothly from left/right nape & draping gracefully forward/down
    ([-1, 1] as const).forEach((s) => {
      addHairLock(
        slot,
        {
          points: [
            [s * 0.036, 0.022, -0.036],
            [s * 0.078, -0.048, -0.076],
            [s * 0.096, -0.125, -0.058],
          ],
          widthStart: 0.044 * v,
          widthMid: 0.038 * v,
          widthEnd: 0.020 * v,
          thickStart: 0.020 * v,
          thickMid: 0.018 * v,
          thickEnd: 0.012 * v,
          strandCount: 5,
          strandDepth: 0.15,
          faceOutDir: new THREE.Vector3(s * 0.52, 0.1, -0.85),
          ridgeSharpness: 0.16,
        },
        mats.hair,
        `TwinBraidGather_${s > 0 ? 'L' : 'R'}`,
      );

      addWovenBraid(
        slot,
        [
          [s * 0.094, -0.110, -0.056],
          [s * 0.132, -0.22 * len, -0.022],
          [s * 0.148, -0.40 * len, 0.024],
          [s * 0.138, -0.58 * len, 0.046],
          [s * 0.122, -0.74 * len, 0.054],
        ],
        0.032 * v,
        0.020 * v,
        16,
        mats.hair,
        mats.hairAccessory,
        `TwinBraid_${s > 0 ? 'L' : 'R'}`,
        new THREE.Vector3(s * 0.58, 0.05, 0.80),
      );
    });
  } else if (hair.backStyle === 'male_braid_tail') {
    // Kepang Pria: sleek tapered back + woven warrior/samurai braided ponytail
    const cols = [-0.084, -0.042, 0, 0.042, 0.084];
    cols.forEach((x, i) => {
      addHairLock(
        slot,
        {
          points: [
            [x * 0.78, 0.028, -0.024],
            [x * 0.96, -0.042, -0.086 + Math.abs(x) * 0.36],
            [x * 0.54, -0.115, -0.092 + Math.abs(x) * 0.25],
            [x * 0.18, -0.155, -0.072],
          ],
          widthStart: 0.042 * v,
          widthMid: 0.036 * v,
          widthEnd: 0.014 * v,
          thickStart: 0.020 * v,
          thickMid: 0.018 * v,
          thickEnd: 0.008 * v,
          strandCount: 5,
          strandDepth: 0.14,
          faceOutDir: new THREE.Vector3(x * 3.0, 0.12, -1),
          ridgeSharpness: 0.20,
        },
        mats.hair,
        `MaleBraidBase_${i}`,
      );
    });

    const topTie = new THREE.Mesh(new THREE.TorusGeometry(0.025 * v, 0.0075, 10, 20), mats.hairAccessory);
    topTie.position.set(0, -0.112, -0.098);
    topTie.rotation.x = Math.PI * 0.38;
    slot.add(topTie);

    addWovenBraid(
      slot,
      [
        [0, -0.112, -0.098],
        [0, -0.24 * len, -0.125],
        [0, -0.40 * len, -0.122],
        [0, -0.56 * len, -0.108],
      ],
      0.030 * v,
      0.019 * v,
      13,
      mats.hair,
      mats.hairAccessory,
      'MaleBraidTail',
      backOut,
    );
  }
}

/**
 * 6. HAIR ACCESSORIES (Default 'hair_bow' matches Reference Images 1, 2 & 4!)
 * Coordinates are local to hairAccessoryRoot (0, 0.255, 0.01) inside Head.
 */
export function buildHairAccessory(
  rig: HumanoidRig,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): void {
  const slot = rig.slots.hairAccessory;
  disposeGroupGeometries(slot);
  slot.clear();
  if (hair.accessoryStyle === 'none') return;

  const sc = hair.accessoryScale;
  const root = new THREE.Group();
  root.scale.setScalar(sc);

  const capV = Math.max(0.995, hair.volume);
  const addHeadbandBase = (tubeRadius = 0.0085) => {
    // Sleek headband seated flush ON TOP of HairTopCap and tapering cleanly into the hair behind the temples
    const hbR = 0.1315 * capV;
    const hbCenterY = -0.088; // aligns with HairTopCap center (0.167) inside hairAccessoryRoot (0.258)
    const hbPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const a = -Math.PI * 0.46 + u * Math.PI * 0.92;
      // Gently tuck lower tips inward at the ends so they vanish cleanly under side hair behind the temples
      const endFade = Math.pow(Math.abs(u - 0.5) * 2, 3.0);
      const r = hbR - endFade * 0.0065;
      const zCurve = -0.010 - endFade * 0.012;
      hbPts.push(new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r + hbCenterY, zCurve));
    }
    const hbCurve = new THREE.CatmullRomCurve3(hbPts);
    const hbGeom = new THREE.TubeGeometry(hbCurve, 36, tubeRadius, 12, false);
    const hbMesh = new THREE.Mesh(hbGeom, mats.hairAccessory);
    hbMesh.name = 'AccessoryHeadband';
    hbMesh.castShadow = true;
    hbMesh.receiveShadow = true;
    root.add(hbMesh);

    // Smooth rounded end caps so headband tips never show blunt open tube cuts
    [hbPts[0], hbPts[hbPts.length - 1]].forEach((endPt, idx) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(tubeRadius * 0.96, 10, 8), mats.hairAccessory);
      cap.name = `AccessoryHeadbandCap_${idx}`;
      cap.position.copy(endPt);
      root.add(cap);
    });
  };

  if (hair.accessoryStyle === 'hair_bow') {
    // EXACT SIGNATURE ACCESSORY FROM REFERENCE IMAGES 1, 2 & 4:
    // Sleek dark satin headband + central knot + two plump sculpted teardrop bunny-bow loops!
    addHeadbandBase(0.008);

    // Central knot seated cleanly on top of the headband apex
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 16), mats.hairAccessory);
    knot.scale.set(0.92, 0.85, 0.88);
    knot.position.set(0, 0.042, -0.008);
    knot.castShadow = true;
    root.add(knot);

    // Two symmetrical plump teardrop/bunny-ear bow loops
    ([-1, 1] as const).forEach((s) => {
      const loopGeom = createSculptedLoft(
        [
          { y: 0.0, rx: 0.015, rz: 0.014 },
          { y: 0.028, rx: 0.032, rz: 0.023 },
          { y: 0.068, rx: 0.047, rz: 0.031 },
          { y: 0.104, rx: 0.044, rz: 0.028 },
          { y: 0.126, rx: 0.026, rz: 0.018 },
          { y: 0.134, rx: 0.008, rz: 0.006 },
        ],
        28,
        true,
        true,
      );
      const loop = new THREE.Mesh(loopGeom, mats.hairAccessory);
      loop.name = s > 0 ? 'RefBowLoop_L' : 'RefBowLoop_R';
      loop.position.set(s * 0.014, 0.040, -0.009);
      loop.rotation.z = -s * 0.78; // ~45 deg symmetrical V-spread matching Reference Image 1!
      loop.rotation.x = -0.18;     // subtle backward tilt matching Reference Image 2 Side View!
      loop.castShadow = true;
      loop.receiveShadow = true;
      root.add(loop);
    });
  } else if (hair.accessoryStyle === 'bunny_ears') {
    addHeadbandBase(0.0085);
    ([-1, 1] as const).forEach((s) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(s * 0.042, 0.034, -0.010);
      earGroup.rotation.z = -s * 0.24;
      earGroup.rotation.x = -0.12;

      const outer = new THREE.Mesh(
        createSculptedLoft(
          [
            { y: 0.0, rx: 0.022, rz: 0.018 },
            { y: 0.065, rx: 0.034, rz: 0.020 },
            { y: 0.145, rx: 0.032, rz: 0.017 },
            { y: 0.205, rx: 0.016, rz: 0.010 },
            { y: 0.218, rx: 0.005, rz: 0.004 },
          ],
          24,
          true,
          true,
        ),
        mats.hairAccessory,
      );
      outer.castShadow = true;

      const inner = new THREE.Mesh(
        createSculptedLoft(
          [
            { y: 0.025, rx: 0.012, rz: 0.006 },
            { y: 0.105, rx: 0.020, rz: 0.007 },
            { y: 0.185, rx: 0.008, rz: 0.004 },
          ],
          16,
          true,
          true,
        ),
        mats.mouth,
      );
      inner.position.set(0, 0, 0.013);
      earGroup.add(outer, inner);
      root.add(earGroup);
    });
  } else if (hair.accessoryStyle === 'ribbon') {
    addHeadbandBase(0.0085);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.024), mats.hairAccessory);
    knot.position.set(0, 0.042, -0.010);
    root.add(knot);

    ([-1, 1] as const).forEach((s) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.056, 20, 16), mats.hairAccessory);
      wing.scale.set(1.35, 0.72, 0.42);
      wing.position.set(s * 0.068, 0.054, -0.012);
      wing.rotation.z = s * 0.18;
      wing.castShadow = true;
      root.add(wing);

      // Trailing ribbon tails
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.006), mats.hairAccessory);
      tail.position.set(s * 0.042, -0.018, -0.026);
      tail.rotation.z = s * 0.32;
      tail.rotation.x = 0.25;
      root.add(tail);
    });
  } else if (hair.accessoryStyle === 'cat_ears') {
    addHeadbandBase(0.0085);
    ([-1, 1] as const).forEach((s) => {
      const earGroup = new THREE.Group();
      earGroup.position.set(s * 0.078, 0.012, -0.010);
      earGroup.rotation.z = -s * 0.42;
      earGroup.rotation.y = s * 0.16;

      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.095, 20), mats.hairAccessory);
      outer.scale.set(1.0, 1.0, 0.56);
      outer.position.y = 0.045;
      outer.castShadow = true;

      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.062, 16), mats.mouth);
      inner.scale.set(1.0, 1.0, 0.35);
      inner.position.set(0, 0.038, 0.016);

      earGroup.add(outer, inner);
      root.add(earGroup);
    });
  } else if (hair.accessoryStyle === 'headband') {
    addHeadbandBase(0.014);
  } else if (hair.accessoryStyle === 'hair_clip') {
    // Twin glossy sculpted hair clips on side bangs
    const clipGroup = new THREE.Group();
    clipGroup.position.set(-0.088, -0.055, 0.092);
    clipGroup.rotation.set(0.18, -0.68, -0.32);

    const bar1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.036, 8, 12), mats.hairAccessory);
    bar1.rotation.z = Math.PI * 0.5;
    const bar2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.032, 8, 12), mats.topAccent);
    bar2.rotation.z = Math.PI * 0.5;
    bar2.position.set(0.002, -0.017, 0.002);
    bar2.rotation.y = 0.08;
    clipGroup.add(bar1, bar2);
    root.add(clipGroup);
  } else if (hair.accessoryStyle === 'hair_pin') {
    // Sculpted floral/star hairpin on right temple
    const pinGroup = new THREE.Group();
    pinGroup.position.set(0.092, -0.048, 0.088);
    pinGroup.rotation.set(0.15, 0.72, 0.25);

    const center = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 12), mats.topAccent);
    pinGroup.add(center);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), mats.hairAccessory);
      petal.scale.set(1.1, 0.75, 0.45);
      petal.position.set(Math.cos(ang) * 0.016, Math.sin(ang) * 0.016, 0);
      petal.rotation.z = ang;
      pinGroup.add(petal);
    }
    root.add(pinGroup);
  }

  slot.add(root);
}

export function populateAllHairModules(
  rig: HumanoidRig,
  hair: HairConfig,
  mats: CharacterMaterialSet,
): void {
  buildHairTop(rig, hair, mats);
  buildHairFront(rig, hair, mats);
  buildHairSide(rig, 'left', hair, mats);
  buildHairSide(rig, 'right', hair, mats);
  buildHairBack(rig, hair, mats);
  buildHairAccessory(rig, hair, mats);
}
