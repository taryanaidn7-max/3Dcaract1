import * as THREE from 'three';
import { BodyTypeId, FaceConfig } from '../types/character';
import { CharacterMaterialSet } from './materials';
import { disposeGroupGeometries } from './geometryUtils';
import { HumanoidRig } from './skeleton';

interface HeadFrontSurfaceRing {
  y: number;
  rx: number;
  rz: number;
  offsetZ: number;
  jawTaper: number;
  cheekFull: number;
  frontBulge: number;
  noseRidgeSmall: number;
  noseRidgeLarge: number;
  noseWidthMult: number;
}

// Exact front HeadCranium ring profiles (matches bodyBuilder.ts ring-for-ring) so painted 2D eyes, eyebrows, nose & mouth hug both female & male faces to the millimeter
const HEAD_FRONT_SURFACE_RINGS_FEMALE: HeadFrontSurfaceRing[] = [
  { y: 0.004, rx: 0.026, rz: 0.038, offsetZ: 0.026, jawTaper: 0.006, cheekFull: 0, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.020, rx: 0.058, rz: 0.074, offsetZ: 0.014, jawTaper: 0.006, cheekFull: 0, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.043, rx: 0.087, rz: 0.102, offsetZ: -0.001, jawTaper: 0, cheekFull: 0.007, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.055, rx: 0.098, rz: 0.108, offsetZ: -0.0045, jawTaper: 0, cheekFull: 0.009, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.062, rx: 0.103, rz: 0.112, offsetZ: -0.007, jawTaper: 0, cheekFull: 0.009, frontBulge: 0, noseRidgeSmall: 0.0052, noseRidgeLarge: 0.0074, noseWidthMult: 0.90 },
  { y: 0.071, rx: 0.107, rz: 0.116, offsetZ: -0.009, jawTaper: 0, cheekFull: 0.008, frontBulge: 0, noseRidgeSmall: 0.0132, noseRidgeLarge: 0.0172, noseWidthMult: 1.0 },
  { y: 0.085, rx: 0.111, rz: 0.119, offsetZ: -0.014, jawTaper: 0, cheekFull: 0.005, frontBulge: 0, noseRidgeSmall: 0.0055, noseRidgeLarge: 0.0088, noseWidthMult: 0.84 },
  { y: 0.103, rx: 0.113, rz: 0.122, offsetZ: -0.019, jawTaper: 0, cheekFull: 0.002, frontBulge: 0, noseRidgeSmall: 0.0008, noseRidgeLarge: 0.0024, noseWidthMult: 0.76 },
  { y: 0.128, rx: 0.115, rz: 0.126, offsetZ: -0.019, jawTaper: 0, cheekFull: 0, frontBulge: 0.002, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.156, rx: 0.116, rz: 0.129, offsetZ: -0.019, jawTaper: 0, cheekFull: 0, frontBulge: 0.005, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
];

const HEAD_FRONT_SURFACE_RINGS_MALE: HeadFrontSurfaceRing[] = [
  { y: 0.004, rx: 0.036, rz: 0.045, offsetZ: 0.024, jawTaper: 0.008, cheekFull: 0, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.022, rx: 0.068, rz: 0.080, offsetZ: 0.013, jawTaper: 0.008, cheekFull: 0, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.044, rx: 0.091, rz: 0.103, offsetZ: -0.001, jawTaper: 0.003, cheekFull: 0.003, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.056, rx: 0.099, rz: 0.109, offsetZ: -0.0045, jawTaper: 0, cheekFull: 0.004, frontBulge: 0, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.064, rx: 0.104, rz: 0.113, offsetZ: -0.007, jawTaper: 0, cheekFull: 0.004, frontBulge: 0, noseRidgeSmall: 0.0058, noseRidgeLarge: 0.0082, noseWidthMult: 0.90 },
  { y: 0.073, rx: 0.107, rz: 0.116, offsetZ: -0.009, jawTaper: 0, cheekFull: 0.004, frontBulge: 0, noseRidgeSmall: 0.0140, noseRidgeLarge: 0.0180, noseWidthMult: 1.0 },
  { y: 0.087, rx: 0.110, rz: 0.119, offsetZ: -0.014, jawTaper: 0, cheekFull: 0.002, frontBulge: 0, noseRidgeSmall: 0.0062, noseRidgeLarge: 0.0098, noseWidthMult: 0.86 },
  { y: 0.105, rx: 0.112, rz: 0.122, offsetZ: -0.019, jawTaper: 0, cheekFull: 0, frontBulge: 0, noseRidgeSmall: 0.0012, noseRidgeLarge: 0.0030, noseWidthMult: 0.78 },
  { y: 0.130, rx: 0.114, rz: 0.126, offsetZ: -0.019, jawTaper: 0, cheekFull: 0, frontBulge: 0.004, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
  { y: 0.158, rx: 0.114, rz: 0.128, offsetZ: -0.019, jawTaper: 0, cheekFull: 0, frontBulge: 0.006, noseRidgeSmall: 0, noseRidgeLarge: 0, noseWidthMult: 1 },
];

function sampleHeadFrontZ(
  x: number,
  y: number,
  bodyType: BodyTypeId = 'female',
  noseStyle?: FaceConfig['noseStyle'],
  noseSize?: number,
): number {
  const isMale = bodyType === 'male';
  const rings = isMale ? HEAD_FRONT_SURFACE_RINGS_MALE : HEAD_FRONT_SURFACE_RINGS_FEMALE;
  let r0 = rings[0];
  let r1 = rings[rings.length - 1];
  let t = 0;

  if (y <= rings[0].y) {
    r0 = rings[0];
    r1 = rings[0];
  } else if (y >= rings[rings.length - 1].y) {
    r0 = rings[rings.length - 1];
    r1 = rings[rings.length - 1];
  } else {
    for (let i = 0; i < rings.length - 1; i++) {
      if (y >= rings[i].y && y <= rings[i + 1].y) {
        r0 = rings[i];
        r1 = rings[i + 1];
        t = (y - r0.y) / (r1.y - r0.y);
        break;
      }
    }
  }

  const rx = THREE.MathUtils.lerp(r0.rx, r1.rx, t);
  const rz = THREE.MathUtils.lerp(r0.rz, r1.rz, t);
  const offsetZ = THREE.MathUtils.lerp(r0.offsetZ, r1.offsetZ, t);
  const jawTaper = THREE.MathUtils.lerp(r0.jawTaper, r1.jawTaper, t);
  const cheekFull = THREE.MathUtils.lerp(r0.cheekFull, r1.cheekFull, t);
  const frontBulge = THREE.MathUtils.lerp(r0.frontBulge, r1.frontBulge, t);

  // Match exact per-ring dynamic nose protrusion from bodyBuilder.ts
  const isLarge = noseStyle === 'large';
  const sz = THREE.MathUtils.clamp(noseSize ?? 1.0, 0.35, 2.2);
  const pull = (isLarge ? 1.55 : 0.92) * sz;
  const nwBase = (isLarge ? 0.185 : 0.138) * (0.86 + sz * 0.15);

  const sinT = THREE.MathUtils.clamp(x / rx, -0.95, 0.95);
  const cosT = Math.sqrt(Math.max(0.01, 1 - sinT * sinT));

  let z = cosT * rz + offsetZ;
  if (frontBulge > 0 && cosT > 0) {
    z += Math.pow(cosT, 2.2) * frontBulge;
  }
  if (jawTaper > 0 && cosT > 0) {
    z += Math.pow(cosT, 2.6) * jawTaper;
  }
  if (cheekFull > 0 && cosT > -0.1) {
    const cheekPeak = Math.exp(-Math.pow((Math.abs(sinT) - 0.62) / 0.32, 2));
    const frontMask = Math.max(0, (cosT + 0.1) / 1.1);
    z += cheekPeak * frontMask * cheekFull * 0.55;
  }
  if (cosT > 0.35) {
    // Interpolate nose displacement linearly between rings just like the lofted mesh triangles!
    const nr0 = (isLarge ? r0.noseRidgeLarge : r0.noseRidgeSmall) * pull;
    const nr1 = (isLarge ? r1.noseRidgeLarge : r1.noseRidgeSmall) * pull;
    const nw0 = nwBase * r0.noseWidthMult;
    const nw1 = nwBase * r1.noseWidthMult;
    const dz0 = nr0 > 0 ? Math.exp(-Math.pow(Math.abs(sinT) / nw0, 1.55)) * Math.pow(cosT, 2.8) * nr0 : 0;
    const dz1 = nr1 > 0 ? Math.exp(-Math.pow(Math.abs(sinT) / nw1, 1.55)) * Math.pow(cosT, 2.8) * nr1 : 0;
    z += THREE.MathUtils.lerp(dz0, dz1, t);
  }
  return z;
}

/**
 * Rebuilds ONLY the modular Eyes slot as pure 2D hand-drawn anime eye decals conformed
 * seamlessly to the exact curved head surface.
 * Each eye mesh pivots cleanly at its OWN vertical center (centerY) so blink animations
 * compress the eye vertically into a squint until fully shut without shifting downward!
 */
export function buildFaceEyes(
  rig: HumanoidRig,
  face: FaceConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  const slot = rig.slots.faceEyes;
  disposeGroupGeometries(slot);
  slot.clear();

  const centerX = 0.045 * face.eyeSpacing;
  const centerY = (bodyType === 'male' ? 0.106 : 0.104) + face.eyeHeight;
  const patchW = 0.073 * face.eyeSize;
  const patchH = 0.071 * face.eyeSize;
  const segX = 20;
  const segY = 16;

  ([-1, 1] as const).forEach((side) => {
    // side = -1 is character's right eye (viewer's left); side = +1 is character's left eye (viewer's right)
    const geom = new THREE.PlaneGeometry(patchW, patchH, segX, segY);
    const pos = geom.attributes.position;
    const uv = geom.attributes.uv;

    const tilt = side * face.eyeRotation;
    const cosR = Math.cos(tilt);
    const sinR = Math.sin(tilt);

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);

      // Apply user eye tilt around eye center
      const rx = lx * cosR - ly * sinR;
      const ry = lx * sinR + ly * cosR;

      // Map onto exact HeadCranium front surface + 1.5mm clean decal offset,
      // storing Y relative to centerY so mesh.scale.y squints symmetrically around the eye's own center!
      const wx = side * centerX + rx;
      const wy = centerY + ry;
      const wz = sampleHeadFrontZ(wx, wy, bodyType, face.noseStyle, face.noseSize) + 0.0016;

      pos.setXYZ(i, wx, ry, wz);

      // Mirror UV horizontally on left eye (+1) so outer eyeliner wings sweep symmetrically to both temples!
      if (side > 0) {
        uv.setX(i, 1 - uv.getX(i));
      }
    }

    geom.computeVertexNormals();

    const mat = face.eyeStyle === 'wink' && side > 0 ? mats.irisWink : mats.iris;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = side > 0 ? 'LeftDrawnEye' : 'RightDrawnEye';
    mesh.position.set(0, centerY, 0);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 2;

    slot.add(mesh);
  });
}

/**
 * Rebuilds ONLY the modular Eyebrows slot as pure 2D hand-drawn anime eyebrow decals
 * conformed seamlessly to the exact curved forehead surface (zero 3D tubes!).
 * Supports 24 expressive anime & doll eyebrow shapes.
 */
export function buildFaceEyebrows(
  rig: HumanoidRig,
  face: FaceConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  const slot = rig.slots.faceEyebrows;
  disposeGroupGeometries(slot);
  slot.clear();

  const centerX = 0.046 * face.eyebrowSpacing;
  const centerY = (bodyType === 'male' ? 0.145 : 0.146) + face.eyebrowHeight;
  const patchW = 0.062 * face.eyebrowSize;
  const patchH = 0.044 * face.eyebrowSize;
  const segX = 18;
  const segY = 12;

  ([-1, 1] as const).forEach((side) => {
    // side = -1 is character's right eyebrow (viewer's left); side = +1 is character's left eyebrow (viewer's right)
    const geom = new THREE.PlaneGeometry(patchW, patchH, segX, segY);
    const pos = geom.attributes.position;
    const uv = geom.attributes.uv;

    const tilt = side * face.eyebrowRotation;
    const cosR = Math.cos(tilt);
    const sinR = Math.sin(tilt);

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);

      const rx = lx * cosR - ly * sinR;
      const ry = lx * sinR + ly * cosR;

      const wx = side * centerX + rx;
      const wy = centerY + ry;
      // Sit 1.7mm off HeadCranium front surface (just above eyes to prevent z-fighting when lowered)
      const wz = sampleHeadFrontZ(wx, wy, bodyType) + 0.0017;

      pos.setXYZ(i, wx, wy, wz);

      // Mirror UV horizontally on left eyebrow (+1) so outer temple taper stays symmetrical!
      if (side > 0) {
        uv.setX(i, 1 - uv.getX(i));
      }
    }

    geom.computeVertexNormals();

    const mat = face.eyebrowStyle === 'smug_asym' && side > 0 ? mats.eyebrowDecalLeft : mats.eyebrowDecal;
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = side > 0 ? 'LeftDrawnEyebrow' : 'RightDrawnEyebrow';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 3;

    slot.add(mesh);
  });
}

/**
 * Rebuilds the modular drawn 2D anime nose line decal (`<`, `>`, bridge + `<`, etc.)
 * conformed cleanly over the sculpted nose surface in HeadCranium.
 */
export function buildFaceNose(
  rig: HumanoidRig,
  face: FaceConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  const slot = rig.slots.faceNose;
  disposeGroupGeometries(slot);
  slot.clear();

  const lineStyle = face.noseLineStyle ?? 'angle_left';
  if (lineStyle === 'none') return;

  const centerY = (bodyType === 'male' ? 0.074 : 0.071) + (face.noseHeight ?? 0);
  const scaleFactor = 0.78 + THREE.MathUtils.clamp(face.noseSize ?? 1.0, 0.35, 2.2) * 0.24;
  const patchW = 0.025 * scaleFactor;
  const patchH = 0.032 * scaleFactor;
  const segX = 14;
  const segY = 14;

  const geom = new THREE.PlaneGeometry(patchW, patchH, segX, segY);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i);
    const wy = centerY + pos.getY(i);
    // Project cleanly over the exact sculpted nose tip (+1.6mm offset so it never clips)
    const wz = sampleHeadFrontZ(wx, wy, bodyType, face.noseStyle, face.noseSize) + 0.0016;
    pos.setXYZ(i, wx, wy, wz);
  }

  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, mats.noseDecal);
  mesh.name = 'DrawnNoseLine';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 3;
  slot.add(mesh);
}

/**
 * Rebuilds ONLY the modular Mouth slot as a pure 2D hand-drawn anime mouth decal conformed
 * seamlessly to the exact curved lower-face surface (zero 3D tubes, blocks, or spheres!).
 */
export function buildFaceMouth(
  rig: HumanoidRig,
  face: FaceConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  const slot = rig.slots.faceMouth;
  disposeGroupGeometries(slot);
  slot.clear();

  const centerY = (bodyType === 'male' ? 0.044 : 0.043) + face.mouthHeight;
  const patchW = 0.062 * face.mouthSize;
  const patchH = 0.052 * face.mouthSize;
  const segX = 24;
  const segY = 20;

  const geom = new THREE.PlaneGeometry(patchW, patchH, segX, segY);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i);
    const wy = centerY + pos.getY(i);
    // Project cleanly onto exact HeadCranium front profile (accounting for active noseStyle & noseSize) + 2.0mm flush decal offset
    const wz = sampleHeadFrontZ(wx, wy, bodyType, face.noseStyle, face.noseSize) + 0.0020;
    pos.setXYZ(i, wx, wy, wz);
  }

  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, mats.mouthDecal);
  mesh.name = 'DrawnMouth';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;

  slot.add(mesh);
}

export function populateAllFaceModules(
  rig: HumanoidRig,
  face: FaceConfig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
): void {
  buildFaceEyes(rig, face, mats, bodyType);
  buildFaceEyebrows(rig, face, mats, bodyType);
  buildFaceNose(rig, face, mats, bodyType);
  buildFaceMouth(rig, face, mats, bodyType);
}
