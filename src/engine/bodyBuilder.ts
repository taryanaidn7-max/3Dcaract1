import * as THREE from 'three';
import { BodyTypeId, FaceConfig } from '../types/character';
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

/**
 * Builds a mathematically C¹ smooth tapered capsule (exact cone frustum tangent to two
 * terminal hemispheres centered strictly at `pStart` with radius `rStart` and `pEnd` with
 * radius `rEnd`). Eliminates all seam rings, collar bumps, and poking caps at every joint.
 */
function createTaperedCapsule(
  pStart: THREE.Vector3,
  pEnd: THREE.Vector3,
  rStart: number,
  rEnd: number,
  radialSegments = 20,
  bodyRings = 6,
  capRings = 6,
): THREE.BufferGeometry {
  const axis = new THREE.Vector3().subVectors(pEnd, pStart);
  const len = Math.max(1e-5, axis.length());
  axis.divideScalar(len);

  // Build stable orthonormal frame (side, normal, axis)
  const ref = Math.abs(axis.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const side = new THREE.Vector3().crossVectors(ref, axis).normalize();
  const normal = new THREE.Vector3().crossVectors(axis, side).normalize();

  const sinAlpha = THREE.MathUtils.clamp((rStart - rEnd) / len, -0.88, 0.88);
  const alpha = Math.asin(sinAlpha);

  interface CapRing {
    center: THREE.Vector3;
    radius: number;
    v: number;
  }
  const rings: CapRing[] = [];

  // Start hemisphere from south pole (-PI/2) up to tangent angle (alpha)
  for (let i = 0; i <= capRings; i++) {
    const phi = THREE.MathUtils.lerp(-Math.PI * 0.495, alpha, i / capRings);
    rings.push({
      center: pStart.clone().addScaledVector(axis, Math.sin(phi) * rStart),
      radius: Math.max(0.00018, Math.cos(phi) * rStart),
      v: (i / capRings) * 0.25,
    });
  }

  // Smooth tapered shaft between tangent circles on start and end spheres
  const cosAlpha = Math.cos(alpha);
  const startTan = pStart.clone().addScaledVector(axis, sinAlpha * rStart);
  const endTan = pEnd.clone().addScaledVector(axis, sinAlpha * rEnd);
  const startTanR = cosAlpha * rStart;
  const endTanR = cosAlpha * rEnd;
  for (let i = 1; i < bodyRings; i++) {
    const t = i / bodyRings;
    rings.push({
      center: new THREE.Vector3().lerpVectors(startTan, endTan, t),
      radius: THREE.MathUtils.lerp(startTanR, endTanR, t),
      v: 0.25 + t * 0.5,
    });
  }

  // End hemisphere from tangent angle (alpha) up to north pole (+PI/2)
  for (let i = 0; i <= capRings; i++) {
    const phi = THREE.MathUtils.lerp(alpha, Math.PI * 0.495, i / capRings);
    rings.push({
      center: pEnd.clone().addScaledVector(axis, Math.sin(phi) * rEnd),
      radius: Math.max(0.00018, Math.cos(phi) * rEnd),
      v: 0.75 + (i / capRings) * 0.25,
    });
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = radialSegments + 1;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let c = 0; c <= radialSegments; c++) {
      const u = c / radialSegments;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta) * ring.radius;
      const st = Math.sin(theta) * ring.radius;
      positions.push(
        ring.center.x + side.x * ct + normal.x * st,
        ring.center.y + side.y * ct + normal.y * st,
        ring.center.z + side.z * ct + normal.z * st,
      );
      uvs.push(u, ring.v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  // Seal south and north poles cleanly (outward CCW winding)
  const sPole = pStart.clone().addScaledVector(axis, -rStart);
  const sPoleIdx = positions.length / 3;
  positions.push(sPole.x, sPole.y, sPole.z);
  uvs.push(0.5, 0);
  for (let c = 0; c < radialSegments; c++) {
    indices.push(sPoleIdx, c + 1, c);
  }

  const nPole = pEnd.clone().addScaledVector(axis, rEnd);
  const nPoleIdx = positions.length / 3;
  positions.push(nPole.x, nPole.y, nPole.z);
  uvs.push(0.5, 1);
  const lastRing = (rings.length - 1) * cols;
  for (let c = 0; c < radialSegments; c++) {
    indices.push(lastRing + c, lastRing + c + 1, nPoleIdx);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Generates an anatomical wrist-to-palm mesh that transitions seamlessly from an exact
 * oval wrist cross-section matching the lower arm cuff (`wristRx`, `wristRz`) into a
 * soft rounded-rectangle (super-ellipse) palm rim whose thickness stays EVEN across
 * all four finger bases (Pinky -> Ring -> Middle -> Index) with a subtle knuckle arch.
 */
function createSeamlessPalmGeometry(
  sideSign: 1 | -1,
  wristRx: number,
  wristRz: number,
  fingerThickScale: number,
): THREE.BufferGeometry {
  interface PalmRingSpec {
    y: number;
    rx: number;
    rz: number;
    offsetX: number;
    offsetZ: number;
    /** 2 = pure oval (matches wrist), higher = rounded rectangle / squircle across knuckles */
    sqPower: number;
    /** Optional bottom arch lift on Pinky/Index sides so knuckles follow anatomical curve */
    archLift: number;
  }

  const palmRxAtKnuckle = 0.0075 * fingerThickScale;
  const palmRzAtKnuckle = 0.0306 * (fingerThickScale > 1.05 ? 1.06 : 1.0);

  // Smooth anatomical profile matching side-view hand reference:
  // - Dorsal edge (back of hand) flows smoothly downward from forearm -> wrist -> knuckles without pinching
  // - Palmar edge stays gently full across the wrist & fleshy heel of the palm, then tapers continuously
  //   until its thickness matches the slightly plumper finger bases right at the knuckle line
  const buildRing = (
    y: number,
    dorsalFromCenter: number,
    palmarFromCenter: number,
    rz: number,
    offsetZ: number,
    sqPower: number,
    archLift: number,
  ): PalmRingSpec => ({
    y,
    rx: (dorsalFromCenter - palmarFromCenter) * 0.5,
    rz,
    offsetX: sideSign * (dorsalFromCenter + palmarFromCenter) * 0.5,
    offsetZ,
    sqPower,
    archLift,
  });

  const kEnd = palmRxAtKnuckle;
  const kCenter = -0.0020; // exact match to skeleton.ts finger pivot offset

  const rings: PalmRingSpec[] = [
    buildRing( 0.002,  wristRx * 0.995, -wristRx * 0.995, wristRz * 0.995, 0.0010, 2.00, 0),
    buildRing(-0.008,  THREE.MathUtils.lerp(wristRx, kEnd + kCenter, 0.14), THREE.MathUtils.lerp(-wristRx, -kEnd + kCenter, 0.08), THREE.MathUtils.lerp(wristRz, palmRzAtKnuckle * 0.78, 0.32), 0.0014, 2.18, 0),
    buildRing(-0.019,  THREE.MathUtils.lerp(wristRx, kEnd + kCenter, 0.36), THREE.MathUtils.lerp(-wristRx, -kEnd + kCenter, 0.22), THREE.MathUtils.lerp(wristRz, palmRzAtKnuckle * 0.92, 0.65), 0.0020, 2.60, 0),
    buildRing(-0.030,  THREE.MathUtils.lerp(wristRx, kEnd + kCenter, 0.60), THREE.MathUtils.lerp(-wristRx, -kEnd + kCenter, 0.48), palmRzAtKnuckle * 0.99, 0.0023, 3.20, 0),
    buildRing(-0.040,  THREE.MathUtils.lerp(wristRx, kEnd + kCenter, 0.84), THREE.MathUtils.lerp(-wristRx, -kEnd + kCenter, 0.80), palmRzAtKnuckle * 1.01, 0.0020, 3.80, 0.0009),
    buildRing(-0.0475, kEnd + kCenter, -kEnd + kCenter, palmRzAtKnuckle * 0.985, 0.0017, 4.20, 0.0022),
    // Soft rounded bevel wrapping smoothly into the MCP knuckle centers (zero flat paddle shelf)
    buildRing(-0.0508, kEnd * 0.80 + kCenter, -kEnd * 0.80 + kCenter, palmRzAtKnuckle * 0.93, 0.0014, 4.10, 0.0025),
    buildRing(-0.0532, kEnd * 0.42 + kCenter, -kEnd * 0.42 + kCenter, palmRzAtKnuckle * 0.81, 0.0012, 3.80, 0.0026),
  ];

  const radialSegments = 40;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, rings.length - 1);
    const invP = 2 / ring.sqPower;

    for (let c = 0; c <= radialSegments; c++) {
      const u = c / radialSegments;
      const theta = u * Math.PI * 2 - Math.PI;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Super-ellipse cross-section keeps X thickness even from Pinky to Index
      const sx = Math.sign(sinT) * Math.pow(Math.abs(sinT), invP);
      const cz = Math.sign(cosT) * Math.pow(Math.abs(cosT), invP);

      const x = sx * ring.rx + ring.offsetX;
      const z = cz * ring.rz + ring.offsetZ;

      // Subtle anatomical knuckle arch: Pinky (-Z) rises slightly higher, Middle (+0.007) sits lowest
      let y = ring.y;
      if (ring.archLift > 0) {
        const nz = cz;
        const arch = nz < 0 ? Math.pow(-nz, 1.8) * 1.15 : Math.pow(Math.max(0, nz - 0.35) / 0.65, 1.7) * 0.55;
        y += arch * ring.archLift;
      }

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  // Seal top (+Y wrist cap tucked cleanly inside forearm)
  const topR = rings[0];
  const topCenter = positions.length / 3;
  positions.push(topR.offsetX, topR.y, topR.offsetZ);
  uvs.push(0.5, 0);
  for (let c = 0; c < radialSegments; c++) {
    indices.push(topCenter, c, c + 1);
  }

  // Seal bottom (-Y rounded knuckle end)
  const botR = rings[rings.length - 1];
  const botStart = (rings.length - 1) * cols;
  const botCenter = positions.length / 3;
  positions.push(botR.offsetX, botR.y, botR.offsetZ);
  uvs.push(0.5, 1);
  for (let c = 0; c < radialSegments; c++) {
    indices.push(botCenter, botStart + c + 1, botStart + c);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a sleek, seamless stylized anime hand with:
 * - Zero wrist step (exact match to lower-arm oval wrist radii)
 * - Even-thickness rounded-rectangle palm across all 4 knuckles
 * - Continuous C¹ spherical-matched finger joints (MCP -> PIP -> DIP -> Tip) with zero
 *   overlapping spheres, zero ring creases, and zero protruding root sticks in any pose
 */
function buildDollHand(
  sideSign: 1 | -1,
  skinMat: THREE.Material,
  isMale = false,
): {
  palm: THREE.Group;
  fingers: THREE.Group;
  fingersMid: THREE.Group;
  fingersDistal: THREE.Group;
  thumb: THREE.Group;
  thumbMid: THREE.Group;
} {
  const hand = new THREE.Group();
  hand.name = sideSign > 0 ? 'LeftHandMeshGroup' : 'RightHandMeshGroup';
  const fingersGroup = new THREE.Group();
  fingersGroup.name = sideSign > 0 ? 'LeftFingersMeshGroup' : 'RightFingersMeshGroup';
  const fingersMidGroup = new THREE.Group();
  fingersMidGroup.name = sideSign > 0 ? 'LeftFingersMidMeshGroup' : 'RightFingersMidMeshGroup';
  const fingersDistalGroup = new THREE.Group();
  fingersDistalGroup.name = sideSign > 0 ? 'LeftFingersDistalMeshGroup' : 'RightFingersDistalMeshGroup';
  const thumbGroup = new THREE.Group();
  thumbGroup.name = sideSign > 0 ? 'LeftThumbMeshGroup' : 'RightThumbMeshGroup';
  const thumbMidGroup = new THREE.Group();
  thumbMidGroup.name = sideSign > 0 ? 'LeftThumbMidMeshGroup' : 'RightThumbMidMeshGroup';

  // Exact same wrist radii as LowerArm so wrist -> palm seam is 0.00mm flush on both genders
  const wristRx = isMale ? 0.0218 : 0.0175;
  const wristRz = isMale ? 0.0242 : 0.0195;
  const fScale = isMale ? 1.12 : 1.0;

  // Seamless wrist-to-palm rounded-rectangle loft matching finger roots evenly across entire width
  const palm = makeMesh(
    createSeamlessPalmGeometry(sideSign, wristRx, wristRz, fScale),
    skinMat,
    'HandPalm',
  );
  hand.add(palm);

  // Smooth fleshy thenar pad blending the fuller heel of the palm directly into the thumb CMC pivot
  const tBase = 0.0080 * fScale;
  const thumbWeb = makeMesh(
    createTaperedCapsule(
      new THREE.Vector3(-0.0038 * sideSign, -0.011, 0.0125),
      new THREE.Vector3(-0.0058 * sideSign, -0.026, 0.0245),
      0.0102 * fScale,
      tBase * 1.02,
      20,
      5,
      5,
    ),
    skinMat,
    'ThumbWebPad',
  );
  hand.add(thumbWeb);

  // Exact bone pivot offsets (matching skeleton.ts)
  const fingerPivotX = -0.0020 * sideSign;
  const fingerPivotY = -0.049;
  const fingerPivotZ = 0.004;

  const midBone = new THREE.Vector3(-0.0065 * sideSign, -0.0200, 0.0004);
  const distalBone = new THREE.Vector3(-0.0102 * sideSign, -0.0102, 0.0003);
  const distalTotal = midBone.clone().add(distalBone);

  const addArticulatedFinger = (
    name: string,
    handSpaceRoot: [number, number, number],
    len: number,
    baseR: number,
    tipR: number,
    curlDeg1: number,
    curlDeg2: number,
    curlDeg3: number,
    spreadZ: number,
  ): void => {
    const r0 = baseR * fScale;
    const r3 = tipR * (isMale ? 1.06 : 1.0);
    const r1 = THREE.MathUtils.lerp(r0, r3, 0.42);
    const r2 = THREE.MathUtils.lerp(r0, r3, 0.76);

    const a1 = THREE.MathUtils.degToRad(curlDeg1);
    const a2 = a1 + THREE.MathUtils.degToRad(curlDeg2);
    const a3 = a2 + THREE.MathUtils.degToRad(curlDeg3);

    const l1 = len * 0.44;
    const l2 = len * 0.31;
    const l3 = len * 0.25;

    // Start directly inside the MCP knuckle pivot (no tail poking upward through the back of the palm!)
    const p0 = new THREE.Vector3(
      handSpaceRoot[0] - fingerPivotX,
      handSpaceRoot[1] - fingerPivotY,
      handSpaceRoot[2] - fingerPivotZ,
    );
    const p1 = new THREE.Vector3(
      p0.x - sideSign * Math.sin(a1) * l1,
      p0.y - Math.cos(a1) * l1,
      p0.z + spreadZ * 0.45,
    );
    const p2 = new THREE.Vector3(
      p1.x - sideSign * Math.sin(a2) * l2,
      p1.y - Math.cos(a2) * l2,
      p1.z + spreadZ * 0.35,
    );
    const p3 = new THREE.Vector3(
      p2.x - sideSign * Math.sin(a3) * l3,
      p2.y - Math.cos(a3) * l3,
      p2.z + spreadZ * 0.20,
    );

    // 1. Proximal phalanx: true C¹ tapered capsule from MCP (r0) to PIP (r1)
    fingersGroup.add(
      makeMesh(createTaperedCapsule(p0, p1, r0, r1, 20, 6, 6), skinMat, `${name}_Proximal`),
    );

    // 2. Middle phalanx: exact matching radius r1 at PIP -> r2 at DIP
    const mStart = p1.clone().sub(midBone);
    const mEnd = p2.clone().sub(midBone);
    fingersMidGroup.add(
      makeMesh(createTaperedCapsule(mStart, mEnd, r1, r2, 18, 5, 5), skinMat, `${name}_Mid`),
    );

    // 3. Distal phalanx: exact matching radius r2 at DIP -> slender rounded fingertip r3
    const dStart = p2.clone().sub(distalTotal);
    const dEnd = p3.clone().sub(distalTotal);
    fingersDistalGroup.add(
      makeMesh(createTaperedCapsule(dStart, dEnd, r2, r3, 18, 5, 6), skinMat, `${name}_Distal`),
    );
  };

  // All 4 fingers seated cleanly along the exact palm centerline X = -0.0020 * sideSign
  // with noticeably fuller roots matching the tapered palm thickness and flowing to slender tips
  addArticulatedFinger('Finger_Index',  [-0.0020 * sideSign, -0.0472,  0.0218], 0.046, 0.0072, 0.0040, 14, 24, 20,  0.0018);
  addArticulatedFinger('Finger_Middle', [-0.0020 * sideSign, -0.0485,  0.0074], 0.051, 0.0076, 0.0042, 18, 28, 24,  0.0004);
  addArticulatedFinger('Finger_Ring',   [-0.0020 * sideSign, -0.0478, -0.0070], 0.046, 0.0072, 0.0040, 22, 32, 26, -0.0008);
  addArticulatedFinger('Finger_Pinky',  [-0.0020 * sideSign, -0.0456, -0.0200], 0.037, 0.0064, 0.0036, 26, 36, 28, -0.0020);

  // 2-segment opposing thumb built with exact C¹ matching tapered capsules (zero seam rings!)
  const thumbMidPos = new THREE.Vector3(-0.0095 * sideSign, -0.0210, 0.0120);
  const thumbTipRel = new THREE.Vector3(-0.0109 * sideSign, -0.0170, 0.0000);
  const tMid = 0.0061 * (isMale ? 1.10 : 1.0);
  const tTip = 0.0044 * (isMale ? 1.08 : 1.0);

  thumbGroup.add(
    makeMesh(
      createTaperedCapsule(new THREE.Vector3(0, 0, 0), thumbMidPos, tBase, tMid, 20, 6, 6),
      skinMat,
      'Finger_Thumb_Proximal',
    ),
  );
  thumbMidGroup.add(
    makeMesh(
      createTaperedCapsule(new THREE.Vector3(0, 0, 0), thumbTipRel, tMid, tTip, 18, 5, 6),
      skinMat,
      'Finger_Thumb_Distal',
    ),
  );

  return {
    palm: hand,
    fingers: fingersGroup,
    fingersMid: fingersMidGroup,
    fingersDistal: fingersDistalGroup,
    thumb: thumbGroup,
    thumbMid: thumbMidGroup,
  };
}

/**
 * Builds the modular HeadCranium + Ears while preserving the exact original skull/jaw silhouette
 * and dynamically pulling the seamless pointed nose tip forward (+Z) according to `small` | `large`
 * template and the single `noseSize` slider.
 */
export function buildHeadMesh(
  rig: HumanoidRig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
  face?: Partial<Pick<FaceConfig, 'noseStyle' | 'noseSize'>>,
): void {
  const isMale = bodyType === 'male';
  disposeGroupGeometries(rig.slots.head);
  rig.slots.head.clear();

  const isLarge = face?.noseStyle === 'large';
  const sz = THREE.MathUtils.clamp(face?.noseSize ?? 1.0, 0.35, 2.2);
  // Pulling the pointed center apex forward (+Z) scales both protrusion and organic nose volume
  const pull = (isLarge ? 1.55 : 0.92) * sz;
  const nw = (isLarge ? 0.185 : 0.138) * (0.86 + sz * 0.15);

  const headRings: LoftRing[] = isMale
    ? [
        // Original structured masculine jawline & chin (unchanged head shape)
        { y: 0.004, rx: 0.036, rz: 0.045, offsetZ: 0.024, jawTaper: 0.008 },
        { y: 0.022, rx: 0.068, rz: 0.080, offsetZ: 0.013, jawTaper: 0.008 },
        // Mouth level — zero noseRidge so enlarged noses never bulge over the upper lip/teeth
        { y: 0.044, rx: 0.091, rz: 0.103, offsetZ: -0.001, jawTaper: 0.003, cheekFull: 0.003 },
        // Clean philtrum / sub-nasale base above the upper lip
        { y: 0.056, rx: 0.099, rz: 0.109, offsetZ: -0.0045, cheekFull: 0.004 },
        // Crisp underside slope of the nose (smoothed so no dark mustache crease forms)
        { y: 0.064, rx: 0.104, rz: 0.113, offsetZ: -0.007, cheekFull: 0.004, noseRidge: (isLarge ? 0.0082 : 0.0058) * pull, noseWidth: nw * 0.90 },
        // Pointed seamless integrated anime nose apex pulled forward (+Z)
        { y: 0.073, rx: 0.107, rz: 0.116, offsetZ: -0.009, cheekFull: 0.004, noseRidge: (isLarge ? 0.0180 : 0.0140) * pull, noseWidth: nw },
        { y: 0.087, rx: 0.110, rz: 0.119, offsetZ: -0.014, cheekFull: 0.002, noseRidge: (isLarge ? 0.0098 : 0.0062) * pull, noseWidth: nw * 0.86 },
        { y: 0.105, rx: 0.112, rz: 0.122, offsetZ: -0.019, noseRidge: (isLarge ? 0.0030 : 0.0012) * pull, noseWidth: nw * 0.78 },
        { y: 0.130, rx: 0.114, rz: 0.126, offsetZ: -0.019, frontBulge: 0.004 },
        { y: 0.158, rx: 0.114, rz: 0.128, offsetZ: -0.019, frontBulge: 0.006 },
        { y: 0.198, rx: 0.110, rz: 0.124, offsetZ: -0.020, frontBulge: 0.004 },
        { y: 0.236, rx: 0.094, rz: 0.106, offsetZ: -0.018 },
        { y: 0.264, rx: 0.064, rz: 0.072, offsetZ: -0.015 },
        { y: 0.280, rx: 0.024, rz: 0.027, offsetZ: -0.012 },
      ]
    : [
        // Original petite rounded anime doll chin (unchanged head shape)
        { y: 0.004, rx: 0.026, rz: 0.038, offsetZ: 0.026, jawTaper: 0.006 },
        { y: 0.020, rx: 0.058, rz: 0.074, offsetZ: 0.014, jawTaper: 0.006 },
        // Mouth & lower cheek level — zero noseRidge so enlarged noses never clip the mouth
        { y: 0.043, rx: 0.087, rz: 0.102, offsetZ: -0.001, cheekFull: 0.007 },
        // Clean philtrum / sub-nasale base right above the upper lip
        { y: 0.055, rx: 0.098, rz: 0.108, offsetZ: -0.0045, cheekFull: 0.009 },
        // Crisp underside slope of the nose (smoothed so no dark mustache crease forms)
        { y: 0.062, rx: 0.103, rz: 0.112, offsetZ: -0.007, cheekFull: 0.009, noseRidge: (isLarge ? 0.0074 : 0.0052) * pull, noseWidth: nw * 0.90 },
        // Pointed seamless integrated anime nose apex pulled forward (+Z)
        { y: 0.071, rx: 0.107, rz: 0.116, offsetZ: -0.009, cheekFull: 0.008, noseRidge: (isLarge ? 0.0172 : 0.0132) * pull, noseWidth: nw },
        // Upper nose bridge sloping smoothly out from the eye-bridge dip
        { y: 0.085, rx: 0.111, rz: 0.119, offsetZ: -0.014, cheekFull: 0.005, noseRidge: (isLarge ? 0.0088 : 0.0055) * pull, noseWidth: nw * 0.84 },
        // Eye-bridge dip between eyes (inward curve under brow so eyes sit 100% flush!)
        { y: 0.103, rx: 0.113, rz: 0.122, offsetZ: -0.019, cheekFull: 0.002, noseRidge: (isLarge ? 0.0024 : 0.0008) * pull, noseWidth: nw * 0.76 },
        // Upper eye socket curving smoothly up into brow ridge
        { y: 0.128, rx: 0.115, rz: 0.126, offsetZ: -0.019, frontBulge: 0.002 },
        // Lower forehead / brow ridge & full rounded posterior occiput
        { y: 0.156, rx: 0.116, rz: 0.129, offsetZ: -0.019, frontBulge: 0.005 },
        { y: 0.196, rx: 0.112, rz: 0.126, offsetZ: -0.020, frontBulge: 0.005 },
        { y: 0.234, rx: 0.095, rz: 0.107, offsetZ: -0.018 },
        { y: 0.262, rx: 0.064, rz: 0.072, offsetZ: -0.015 },
        { y: 0.278, rx: 0.024, rz: 0.027, offsetZ: -0.012 },
      ];
  const headGeom = createSculptedLoft(headRings, 64, true, true);
  // Smooth downward-facing vertex normals right underneath the nose tip so overhead lighting
  // never creates a soft gray/brown "mustache" shadow band across the philtrum while keeping
  // the 3D pointed nose silhouette intact from side/3-4 views.
  {
    const pos = headGeom.attributes.position as THREE.BufferAttribute;
    const norm = headGeom.attributes.normal as THREE.BufferAttribute;
    const subY = isMale ? 0.062 : 0.060;
    const nVec = new THREE.Vector3();
    const targetN = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (z < 0.055) continue;
      const dy = (y - subY) / 0.017;
      const dx = x / 0.036;
      const w = Math.exp(-(dy * dy + dx * dx));
      if (w < 0.02) continue;
      nVec.fromBufferAttribute(norm, i);
      targetN.set(x * 4.5, 0.08, 1.0).normalize();
      nVec.lerp(targetN, w * 0.92).normalize();
      norm.setXYZ(i, nVec.x, nVec.y, nVec.z);
    }
    norm.needsUpdate = true;
  }
  const headMesh = makeMesh(headGeom, mats.headSkin, 'HeadCranium');
  // Prevent the sharp protruding nose tip from casting a dark mustache shadow onto the upper lip
  headMesh.receiveShadow = false;
  rig.slots.head.add(headMesh);

  // Cute sculpted C-shaped anime doll ears attached flush on the side of the head behind the eyes
  ([-1, 1] as const).forEach((s) => {
    const earGroup = new THREE.Group();
    earGroup.name = s > 0 ? 'LeftEarGroup' : 'RightEarGroup';
    earGroup.position.set(s * 0.108, 0.094, -0.026);
    earGroup.rotation.y = -s * 0.20;
    earGroup.rotation.z = -s * 0.06;
    earGroup.rotation.x = 0.08;

    const earBase = makeMesh(new THREE.SphereGeometry(0.023, 20, 16), mats.skin, s > 0 ? 'LeftEar' : 'RightEar');
    earBase.scale.set(0.38, 1.12, 0.82);
    earBase.position.set(-s * 0.002, 0, 0);
    earGroup.add(earBase);

    const helixRim = makeMesh(
      new THREE.TorusGeometry(0.0165, 0.0060, 12, 24, Math.PI * 1.45),
      mats.skin,
      'EarHelixRim',
    );
    helixRim.rotation.y = Math.PI * 0.5;
    helixRim.rotation.z = -Math.PI * 0.725;
    helixRim.scale.set(0.84, 1.15, 0.72);
    helixRim.position.set(s * 0.0032, 0.001, -0.001);
    earGroup.add(helixRim);

    const lobe = makeMesh(new THREE.SphereGeometry(0.0105, 14, 12), mats.skin, 'EarLobe');
    lobe.scale.set(0.68, 0.95, 0.85);
    lobe.position.set(s * 0.002, -0.016, 0.002);
    earGroup.add(lobe);

    const concha = makeMesh(new THREE.SphereGeometry(0.0125, 14, 12), mats.mouth, 'InnerEarConcha');
    concha.scale.set(0.18, 0.86, 0.56);
    concha.position.set(s * 0.0055, -0.001, -0.001);
    earGroup.add(concha);

    rig.slots.head.add(earGroup);
  });
}

/**
 * Builds all 11 independent modular 3D body parts calibrated closely to BOTH the Front
 * and Side View references:
 * - Sculpted anime doll skull with deeper rounded occiput, delicate jaw/chin, and rear-set ears
 * - Graceful side-view S-curve: soft bust, flat slender tummy, inward lumbar waist arch, rounded glutes
 * - Natural leg S-curve: gentle quad curve, tapered knee, sculpted rear calf swell, slender ankle,
 *   distinct heel, sloped instep, and proportional forward foot flat on Y = 0
 */
export function populateModularBody(
  rig: HumanoidRig,
  mats: CharacterMaterialSet,
  bodyType: BodyTypeId = 'female',
  face?: Partial<Pick<FaceConfig, 'noseStyle' | 'noseSize'>>,
): void {
  const isMale = bodyType === 'male';
  const clearSlot = (g: THREE.Group) => {
    disposeGroupGeometries(g);
    g.clear();
  };

  // 1. HEAD (Female porcelain doll head vs Male structured masculine jawline & athletic brow)
  buildHeadMesh(rig, mats, bodyType, face);

  // 2. NECK (Slimmer anatomical neck with gentle trapezius base & silky seamless flare into skull/jaw base)
  clearSlot(rig.slots.neck);
  const neckMesh = makeMesh(
    createSculptedLoft(
      isMale
        ? [
            { y: -0.036, rx: 0.070, rz: 0.052, offsetZ: -0.009 }, // Smooth trapezius/clavicle flare into shoulders
            { y: -0.014, rx: 0.045, rz: 0.042, offsetZ: -0.010 },
            { y: 0.008, rx: 0.0365, rz: 0.0375, offsetZ: -0.010 }, // Slim clean male neck shaft
            { y: 0.030, rx: 0.0355, rz: 0.0365, offsetZ: -0.009 },
            { y: 0.052, rx: 0.037, rz: 0.0385, offsetZ: -0.006 },  // Curves smoothly into underside of jaw
            { y: 0.072, rx: 0.046, rz: 0.048, offsetZ: -0.001 },   // Seated flush inside unchanged head
            { y: 0.084, rx: 0.052, rz: 0.054, offsetZ: 0.002 },
          ]
        : [
            { y: -0.034, rx: 0.050, rz: 0.043, offsetZ: -0.009 }, // Soft feminine collarbone blend
            { y: -0.012, rx: 0.034, rz: 0.034, offsetZ: -0.010 },
            { y: 0.008, rx: 0.029, rz: 0.030, offsetZ: -0.010 },  // Delicate slim anime doll neck
            { y: 0.030, rx: 0.028, rz: 0.029, offsetZ: -0.009 },
            { y: 0.052, rx: 0.0295, rz: 0.031, offsetZ: -0.006 }, // Curves smoothly into underside of jaw
            { y: 0.072, rx: 0.038, rz: 0.040, offsetZ: -0.001 },  // Seated seamlessly inside unchanged head
            { y: 0.082, rx: 0.044, rz: 0.046, offsetZ: 0.002 },
          ],
      36,
      true,
      true,
    ),
    mats.skin,
    'NeckMesh',
  );
  rig.slots.neck.add(neckMesh);

  // 3. TORSO (Female graceful S-curve vs Male athletic V-taper with broad flat-fronted pecs, sculpted abs, and lats)
  clearSlot(rig.slots.torso);
  const torsoMesh = makeMesh(
    createSculptedLoft(
      isMale
        ? [
            { y: -0.058, rx: 0.105, rz: 0.074, offsetZ: 0.001, abTone: 0.003, backCleft: 0.004 },
            { y: -0.004, rx: 0.098, rz: 0.073, offsetZ: 0.004, abTone: 0.005, backCleft: 0.006 }, // Lean athletic waist
            { y: 0.058, rx: 0.101, rz: 0.075, offsetZ: 0.004, abTone: 0.006, backCleft: 0.007 },  // Upper abs & obliques
            { y: 0.118, rx: 0.118, rz: 0.078, offsetZ: 0.002, abTone: 0.003, latFlare: 0.009, backCleft: 0.008 },
            { y: 0.152, rx: 0.131, rz: 0.081, offsetZ: 0.000, pecBulge: 0.008, latFlare: 0.011, backCleft: 0.008 }, // Lower broad flat pec shelf
            { y: 0.190, rx: 0.138, rz: 0.082, offsetZ: -0.001, pecBulge: 0.009, latFlare: 0.013, backCleft: 0.008 }, // Mid flat muscular pec plane
            { y: 0.228, rx: 0.140, rz: 0.079, offsetZ: -0.004, pecBulge: 0.006, latFlare: 0.009 }, // Upper pec / clavicle
            { y: 0.260, rx: 0.118, rz: 0.065, offsetZ: -0.008 },                                   // Smooth sloping trapezius
            { y: 0.280, rx: 0.064, rz: 0.051, offsetZ: -0.010 },                                   // Blend cleanly into slimmer male neck
          ]
        : [
            { y: -0.058, rx: 0.097, rz: 0.072, offsetZ: 0.002, backBulge: 0.006 },
            { y: -0.004, rx: 0.086, rz: 0.065, offsetZ: 0.008, backCleft: 0.004 }, // Lower waist
            { y: 0.058, rx: 0.081, rz: 0.064, offsetZ: 0.011, backCleft: 0.005 },  // Lumbar arch inward (+Z)
            { y: 0.118, rx: 0.090, rz: 0.069, offsetZ: 0.005, bustBulge: 0.010, backCleft: 0.004 },
            { y: 0.172, rx: 0.104, rz: 0.074, offsetZ: -0.001, bustBulge: 0.030, backCleft: 0.004 }, // Clean anime bust apex
            { y: 0.218, rx: 0.111, rz: 0.070, offsetZ: -0.006, bustBulge: 0.014 }, // Upper chest slope
            { y: 0.254, rx: 0.108, rz: 0.059, offsetZ: -0.009 },                   // Clavicle/shoulder line
            { y: 0.278, rx: 0.054, rz: 0.044, offsetZ: -0.010 },                   // Blend cleanly into slimmer female neck
          ],
      44,
      true,
      true,
    ),
    mats.skin,
    'TorsoMesh',
  );
  rig.slots.torso.add(torsoMesh);

  // Subtle sculpted athletic 6-pack abdominal pads on male torso (matches Front & Side male reference!)
  if (isMale) {
    const abRows = [
      { y: 0.092, z: 0.0755, rx: 0.019, ry: 0.017, xOff: 0.022 },
      { y: 0.054, z: 0.0765, rx: 0.0185, ry: 0.0165, xOff: 0.021 },
      { y: 0.016, z: 0.0745, rx: 0.0175, ry: 0.0165, xOff: 0.019 },
    ];
    abRows.forEach((row, idx) => {
      ([-1, 1] as const).forEach((s) => {
        const pad = makeMesh(new THREE.SphereGeometry(row.rx, 14, 12), mats.skin, `MaleAbPad_${idx}_${s > 0 ? 'L' : 'R'}`);
        pad.scale.set(1.05, row.ry / row.rx, 0.36);
        pad.position.set(s * row.xOff, row.y, row.z);
        rig.slots.torso.add(pad);
      });
    });
  }

  // 4. SHOULDERS (Single continuous clavicle-to-deltoid curved bridge — zero stacked sphere balls!)
  clearSlot(rig.slots.leftShoulder);
  clearSlot(rig.slots.rightShoulder);
  const armOffX = BASE_METRICS.upperArmOffsetX * (isMale ? 1.18 : 1.0);
  const uArmTopR = isMale ? 0.045 : 0.033;
  ([-1, 1] as const).forEach((s) => {
    const slot = s > 0 ? rig.slots.leftShoulder : rig.slots.rightShoulder;
    const bridgeGeom = createContouredTube(
      isMale
        ? [
            { pos: [-s * 0.056, 0.018, -0.005], rx: 0.044, ry: 0.048 },
            { pos: [-s * 0.020, 0.010, -0.006], rx: 0.047, ry: 0.049 },
            { pos: [s * 0.008, -0.003, -0.006], rx: 0.0465, ry: 0.0465 },
            { pos: [s * armOffX, -0.012, -0.006], rx: uArmTopR, ry: uArmTopR },
          ]
        : [
            { pos: [-s * 0.048, 0.015, -0.006], rx: 0.035, ry: 0.039 },
            { pos: [-s * 0.016, 0.008, -0.006], rx: 0.0365, ry: 0.038 },
            { pos: [s * 0.008, -0.002, -0.006], rx: 0.035, ry: 0.035 },
            { pos: [s * armOffX, -0.012, -0.006], rx: uArmTopR, ry: uArmTopR },
          ],
      {
        lengthSegments: 18,
        radialSegments: 26,
        capStart: true,
        capEnd: true,
        refAxis: new THREE.Vector3(0, 0, 1),
      },
    );
    slot.add(makeMesh(bridgeGeom, mats.skin, s > 0 ? 'LeftShoulderBridge' : 'RightShoulderBridge'));
  });

  // 5. UPPER ARMS (Integrated smooth spherical top dome at y=0 pivot + sculpted arm shaft)
  clearSlot(rig.slots.leftUpperArm);
  clearSlot(rig.slots.rightUpperArm);
  const uArmLen = BASE_METRICS.upperArmLength;
  ([-1, 1] as const).forEach((s) => {
    const slot = s > 0 ? rig.slots.leftUpperArm : rig.slots.rightUpperArm;
    const upperArm = makeMesh(
      createSculptedLoft(
        isMale
          ? [
              { y: uArmTopR * 0.92, rx: uArmTopR * 0.34, rz: uArmTopR * 0.34, offsetZ: -0.006 },
              { y: uArmTopR * 0.68, rx: uArmTopR * 0.72, rz: uArmTopR * 0.72, offsetZ: -0.006 },
              { y: uArmTopR * 0.32, rx: uArmTopR * 0.95, rz: uArmTopR * 0.95, offsetZ: -0.006 },
              { y: 0.0, rx: uArmTopR, rz: uArmTopR, offsetZ: -0.006 },
              { y: -uArmLen * 0.22, rx: 0.0465, rz: 0.0465, offsetZ: -0.005, frontBulge: 0.004, backBulge: 0.005 },
              { y: -uArmLen * 0.56, rx: 0.0445, rz: 0.0455, offsetZ: -0.005, frontBulge: 0.007, backBulge: 0.005 },
              { y: -uArmLen * 0.88, rx: 0.037, rz: 0.037, offsetZ: -0.007 },
              { y: -uArmLen - 0.01, rx: 0.035, rz: 0.035, offsetZ: -0.007 },
            ]
          : [
              { y: uArmTopR * 0.92, rx: uArmTopR * 0.34, rz: uArmTopR * 0.34, offsetZ: -0.006 },
              { y: uArmTopR * 0.68, rx: uArmTopR * 0.72, rz: uArmTopR * 0.72, offsetZ: -0.006 },
              { y: uArmTopR * 0.32, rx: uArmTopR * 0.95, rz: uArmTopR * 0.95, offsetZ: -0.006 },
              { y: 0.0, rx: uArmTopR, rz: uArmTopR, offsetZ: -0.006 },
              { y: -uArmLen * 0.22, rx: 0.0332, rz: 0.0332, offsetZ: -0.006 },
              { y: -uArmLen * 0.60, rx: 0.0298, rz: 0.0298, offsetZ: -0.007 },
              { y: -uArmLen * 0.92, rx: 0.026, rz: 0.026, offsetZ: -0.007 },
              { y: -uArmLen - 0.01, rx: 0.025, rz: 0.025, offsetZ: -0.007 },
            ],
        28,
        true,
        true,
      ),
      mats.skin,
      s > 0 ? 'LeftUpperArmMesh' : 'RightUpperArmMesh',
    );
    slot.add(upperArm);

    const elbowJoint = makeMesh(new THREE.SphereGeometry(isMale ? 0.035 : 0.026, 18, 16), mats.skin, 'ElbowJoint');
    elbowJoint.position.set(0, -uArmLen, -0.007);
    slot.add(elbowJoint);
  });

  // 6. LOWER ARMS (Slender forearm vs toned athletic male brachioradialis tapering to sturdy wrist)
  clearSlot(rig.slots.leftLowerArm);
  clearSlot(rig.slots.rightLowerArm);
  const lArmLen = BASE_METRICS.lowerArmLength;
  ([-1, 1] as const).forEach((s) => {
    const slot = s > 0 ? rig.slots.leftLowerArm : rig.slots.rightLowerArm;
    const lowerArm = makeMesh(
      createSculptedLoft(
        isMale
          ? [
              { y: 0.012, rx: 0.035, rz: 0.035, offsetZ: -0.007 },
              { y: -lArmLen * 0.26, rx: 0.038, rz: 0.037, offsetZ: -0.004, frontBulge: 0.004 }, // Athletic forearm swell
              { y: -lArmLen * 0.62, rx: 0.030, rz: 0.031, offsetZ: -0.001 },
              { y: -lArmLen * 0.88, rx: 0.0235, rz: 0.0255, offsetZ: 0.0005 },
              { y: -lArmLen - 0.001, rx: 0.0218, rz: 0.0242, offsetZ: 0.001 },
            ]
          : [
              { y: 0.012, rx: 0.026, rz: 0.026, offsetZ: -0.007 },
              { y: -lArmLen * 0.28, rx: 0.0265, rz: 0.026, offsetZ: -0.004 },
              { y: -lArmLen * 0.65, rx: 0.022, rz: 0.0225, offsetZ: -0.001 },
              { y: -lArmLen * 0.90, rx: 0.0185, rz: 0.0198, offsetZ: 0.0005 },
              { y: -lArmLen - 0.001, rx: 0.0175, rz: 0.0195, offsetZ: 0.001 },
            ],
        24,
        false,
        true,
      ),
      mats.skin,
      s > 0 ? 'LeftLowerArmMesh' : 'RightLowerArmMesh',
    );
    slot.add(lowerArm);

    // Single flush recessed oval wrist joint matching exact HandPalm & LowerArm wrist radii
    // so bending never opens a gap while rest pose shows zero protruding crescent ridge
    const wristRx = isMale ? 0.0218 : 0.0175;
    const wristRz = isMale ? 0.0242 : 0.0195;
    const wristJoint = makeMesh(new THREE.SphereGeometry(1.0, 24, 18), mats.skin, 'WristJoint');
    wristJoint.scale.set(wristRx * 0.985, wristRx * 0.92, wristRz * 0.985);
    wristJoint.position.set(0, -lArmLen, 0.001);
    slot.add(wristJoint);
  });

  // 7. HANDS (Palm inward, thumb forward +Z, 3-joint articulated fingers & 2-joint thumb)
  clearSlot(rig.slots.leftHand);
  clearSlot(rig.slots.leftFingers);
  clearSlot(rig.slots.leftFingersMid);
  clearSlot(rig.slots.leftFingersDistal);
  clearSlot(rig.slots.leftThumb);
  clearSlot(rig.slots.leftThumbMid);
  clearSlot(rig.slots.rightHand);
  clearSlot(rig.slots.rightFingers);
  clearSlot(rig.slots.rightFingersMid);
  clearSlot(rig.slots.rightFingersDistal);
  clearSlot(rig.slots.rightThumb);
  clearSlot(rig.slots.rightThumbMid);
  const leftHandParts = buildDollHand(1, mats.skin, isMale);
  rig.slots.leftHand.add(leftHandParts.palm);
  rig.slots.leftFingers.add(leftHandParts.fingers);
  rig.slots.leftFingersMid.add(leftHandParts.fingersMid);
  rig.slots.leftFingersDistal.add(leftHandParts.fingersDistal);
  rig.slots.leftThumb.add(leftHandParts.thumb);
  rig.slots.leftThumbMid.add(leftHandParts.thumbMid);
  const rightHandParts = buildDollHand(-1, mats.skin, isMale);
  rig.slots.rightHand.add(rightHandParts.palm);
  rig.slots.rightFingers.add(rightHandParts.fingers);
  rig.slots.rightFingersMid.add(rightHandParts.fingersMid);
  rig.slots.rightFingersDistal.add(rightHandParts.fingersDistal);
  rig.slots.rightThumb.add(rightHandParts.thumb);
  rig.slots.rightThumbMid.add(rightHandParts.thumbMid);

  // 8. HIP / PELVIS (Female soft curved hips vs Male straighter compact athletic pelvis)
  clearSlot(rig.slots.hip);
  const hipMesh = makeMesh(
    createSculptedLoft(
      isMale
        ? [
            { y: -0.088, rx: 0.084, rz: 0.058, offsetZ: -0.001 },
            { y: -0.072, rx: 0.112, rz: 0.068, offsetZ: -0.002, backBulge: 0.005 },
            { y: -0.046, rx: 0.118, rz: 0.073, offsetZ: -0.002, backBulge: 0.009, backCleft: 0.004 },
            { y: -0.012, rx: 0.118, rz: 0.075, offsetZ: -0.001, backBulge: 0.010, backCleft: 0.005 },
            { y: 0.030, rx: 0.114, rz: 0.075, offsetZ: 0.000, backBulge: 0.008, backCleft: 0.004 },
            { y: 0.072, rx: 0.109, rz: 0.074, offsetZ: 0.001, backBulge: 0.004 },
            { y: 0.108, rx: 0.105, rz: 0.073, offsetZ: 0.002 },
          ]
        : [
            { y: -0.088, rx: 0.078, rz: 0.056, offsetZ: -0.001 },
            { y: -0.072, rx: 0.116, rz: 0.070, offsetZ: -0.002, backBulge: 0.006 },
            { y: -0.046, rx: 0.126, rz: 0.076, offsetZ: -0.002, backBulge: 0.012, backCleft: 0.003 },
            { y: -0.012, rx: 0.128, rz: 0.079, offsetZ: -0.002, backBulge: 0.015, backCleft: 0.004 },
            { y: 0.030, rx: 0.123, rz: 0.077, offsetZ: 0.000, backBulge: 0.012, backCleft: 0.003 },
            { y: 0.072, rx: 0.111, rz: 0.074, offsetZ: 0.001, backBulge: 0.006 },
            { y: 0.108, rx: 0.097, rz: 0.070, offsetZ: 0.003 },
          ],
      44,
      true,
      true,
    ),
    mats.skin,
    'HipPelvisMesh',
  );
  rig.slots.hip.add(hipMesh);

  // 9. UPPER LEGS (Female smooth thighs vs Male athletic muscular quadriceps & straight stance)
  clearSlot(rig.slots.leftUpperLeg);
  clearSlot(rig.slots.rightUpperLeg);
  const uLegLen = BASE_METRICS.upperLegLength - 0.025;
  ([-1, 1] as const).forEach((s) => {
    const slot = s > 0 ? rig.slots.leftUpperLeg : rig.slots.rightUpperLeg;
    const thigh = makeMesh(
      createSculptedLoft(
        isMale
          ? [
              { y: 0.056, rx: 0.048, rz: 0.051, offsetX: -s * 0.015, offsetZ: -0.004 },
              { y: 0.024, rx: 0.058, rz: 0.059, offsetX: -s * 0.008, offsetZ: -0.004, backBulge: 0.004 },
              { y: -0.012, rx: 0.063, rz: 0.064, offsetX: -s * 0.003, offsetZ: -0.002, frontBulge: 0.004, backBulge: 0.005 },
              { y: -0.048, rx: 0.064, rz: 0.065, offsetX: 0, offsetZ: 0.000, frontBulge: 0.006, backBulge: 0.005 },
              { y: -uLegLen * 0.28, rx: 0.062, rz: 0.064, offsetX: 0, offsetZ: 0.003, frontBulge: 0.008, backBulge: 0.004 }, // Quad sweep
              { y: -uLegLen * 0.58, rx: 0.056, rz: 0.058, offsetX: 0, offsetZ: 0.0045, frontBulge: 0.005 },
              { y: -uLegLen * 0.78, rx: 0.0485, rz: 0.0495, offsetX: 0, offsetZ: 0.003, frontBulge: 0.002 },
              { y: -uLegLen * 0.92, rx: 0.0445, rz: 0.0455, offsetX: 0, offsetZ: 0.0015 },
              { y: -uLegLen, rx: 0.0435, rz: 0.0445, offsetX: 0, offsetZ: 0.001 }, // Exact tangent-smooth knee pivot match
              { y: -uLegLen - 0.010, rx: 0.0415, rz: 0.0425, offsetX: 0, offsetZ: 0.001 },
            ]
          : [
              { y: 0.056, rx: 0.044, rz: 0.049, offsetX: -s * 0.016, offsetZ: -0.005 },
              { y: 0.024, rx: 0.054, rz: 0.057, offsetX: -s * 0.009, offsetZ: -0.005, backBulge: 0.005 },
              { y: -0.012, rx: 0.058, rz: 0.060, offsetX: -s * 0.004, offsetZ: -0.004, backBulge: 0.005 },
              { y: -0.048, rx: 0.058, rz: 0.060, offsetX: -s * 0.001, offsetZ: -0.001, frontBulge: 0.003, backBulge: 0.003 },
              { y: -uLegLen * 0.24, rx: 0.056, rz: 0.058, offsetX: 0, offsetZ: 0.002, frontBulge: 0.004, backBulge: 0.002 },
              { y: -uLegLen * 0.52, rx: 0.0515, rz: 0.054, offsetX: 0, offsetZ: 0.0045, frontBulge: 0.0035 },
              { y: -uLegLen * 0.78, rx: 0.0435, rz: 0.045, offsetX: 0, offsetZ: 0.003, frontBulge: 0.0015 },
              { y: -uLegLen * 0.92, rx: 0.0395, rz: 0.0405, offsetX: 0, offsetZ: 0.0015 },
              { y: -uLegLen, rx: 0.0385, rz: 0.0395, offsetX: 0, offsetZ: 0.001 }, // Exact tangent-smooth knee pivot match
              { y: -uLegLen - 0.010, rx: 0.0365, rz: 0.0375, offsetX: 0, offsetZ: 0.001 },
            ],
        32,
        true,
        true,
      ),
      mats.skin,
      s > 0 ? 'LeftUpperLegMesh' : 'RightUpperLegMesh',
    );
    slot.add(thigh);

    // Seamless ellipsoidal knee joint cap seated flush with UpperLeg & LowerLeg pivot so bending never gaps or ridges
    const kneeJoint = makeMesh(new THREE.SphereGeometry(isMale ? 0.0434 : 0.0384, 24, 20), mats.skin, 'KneeJoint');
    kneeJoint.scale.set(1.0, 1.05, 1.023);
    kneeJoint.position.set(0, -uLegLen, 0.001);
    slot.add(kneeJoint);
  });

  // 10. LOWER LEGS (Slightly slimmer sculpted calves than thighs + seamless tangent-matched knee transition)
  clearSlot(rig.slots.leftLowerLeg);
  clearSlot(rig.slots.rightLowerLeg);
  const lLegLen = BASE_METRICS.lowerLegLength;
  ([-1, 1] as const).forEach((s) => {
    const slot = s > 0 ? rig.slots.leftLowerLeg : rig.slots.rightLowerLeg;
    const calf = makeMesh(
      createSculptedLoft(
        isMale
          ? [
              { y: 0.010, rx: 0.0415, rz: 0.0425, offsetZ: 0.001 },
              { y: 0.000, rx: 0.0435, rz: 0.0445, offsetZ: 0.001 }, // Exact match to UpperLeg knee pivot
              { y: -lLegLen * 0.09, rx: 0.0432, rz: 0.0442, offsetZ: 0.000, backBulge: 0.002 },
              { y: -lLegLen * 0.25, rx: 0.0445, rz: 0.0455, offsetZ: -0.004, backBulge: 0.009 }, // Toned calf slimmer than thigh
              { y: -lLegLen * 0.50, rx: 0.0395, rz: 0.0415, offsetZ: -0.008, backBulge: 0.007 },
              { y: -lLegLen * 0.78, rx: 0.0330, rz: 0.0350, offsetZ: -0.010, backBulge: 0.002 },
              { y: -lLegLen - 0.006, rx: 0.0310, rz: 0.0330, offsetZ: -0.011 }, // Clean masculine ankle
            ]
          : [
              { y: 0.010, rx: 0.0365, rz: 0.0375, offsetZ: 0.001 },
              { y: 0.000, rx: 0.0385, rz: 0.0395, offsetZ: 0.001 }, // Exact match to UpperLeg knee pivot
              { y: -lLegLen * 0.09, rx: 0.0382, rz: 0.0392, offsetZ: 0.000, backBulge: 0.002 },
              { y: -lLegLen * 0.25, rx: 0.0390, rz: 0.0405, offsetZ: -0.005, backBulge: 0.008 }, // Graceful slim calf
              { y: -lLegLen * 0.50, rx: 0.0350, rz: 0.0375, offsetZ: -0.009, backBulge: 0.006 },
              { y: -lLegLen * 0.78, rx: 0.0295, rz: 0.0315, offsetZ: -0.011, backBulge: 0.002 },
              { y: -lLegLen - 0.006, rx: 0.0275, rz: 0.0295, offsetZ: -0.012 }, // Slender ankle
            ],
        32,
        true,
        true,
      ),
      mats.skin,
      s > 0 ? 'LeftLowerLegMesh' : 'RightLowerLegMesh',
    );
    slot.add(calf);
  });

  // 11. FEET (Flat grounded sole at Y = -footHeight; athletic masculine proportions when male)
  clearSlot(rig.slots.leftFoot);
  clearSlot(rig.slots.rightFoot);
  const fH = BASE_METRICS.footHeight;
  ([-1, 1] as const).forEach((s) => {
    const slot = s > 0 ? rig.slots.leftFoot : rig.slots.rightFoot;
    const footGeom = createSculptedLoft(
      isMale
        ? [
            { y: -fH, rx: 0.047, rz: 0.098, offsetZ: 0.042 },
            { y: -fH + 0.016, rx: 0.050, rz: 0.104, offsetZ: 0.045 },
            { y: -fH + 0.034, rx: 0.045, rz: 0.088, offsetZ: 0.032 },
            { y: -fH + 0.052, rx: 0.036, rz: 0.056, offsetZ: 0.005 },
            { y: 0.008, rx: 0.0310, rz: 0.0330, offsetZ: -0.011 },
          ]
        : [
            { y: -fH, rx: 0.042, rz: 0.088, offsetZ: 0.038 },         // Flat sole
            { y: -fH + 0.015, rx: 0.045, rz: 0.094, offsetZ: 0.041 }, // Rounded toe & heel profile
            { y: -fH + 0.032, rx: 0.041, rz: 0.080, offsetZ: 0.030 }, // Smooth sloped instep
            { y: -fH + 0.050, rx: 0.032, rz: 0.050, offsetZ: 0.004 }, // Ankle curve
            { y: 0.008, rx: 0.0275, rz: 0.0295, offsetZ: -0.012 },    // Meets slender ankle seamlessly
          ],
      28,
      true,
      true,
    );
    slot.add(makeMesh(footGeom, mats.skin, s > 0 ? 'LeftFootMesh' : 'RightFootMesh'));
  });
}
