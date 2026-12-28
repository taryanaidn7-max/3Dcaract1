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
 * Builds a sleek, natural stylized anime hand with a slender flat-backed palm,
 * 3-segment articulated fingers (proximal -> mid -> distal) and 2-segment articulated thumb
 * with seamless rounded joint overlaps so extreme curls never show gaps.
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
  const wScale = isMale ? 1.16 : 1.0;

  // Slender anatomical wrist-to-palm loft (flat dorsal back, gently cupped inner palm)
  const palm = makeMesh(
    createSculptedLoft(
      [
        { y: 0.011, rx: 0.0168 * wScale, rz: 0.0192 * wScale, offsetZ: 0.001 },
        { y: -0.005, rx: 0.0145 * wScale, rz: 0.0225 * (isMale ? 1.14 : 1.0), offsetZ: 0.0018 },
        { y: -0.020, rx: 0.0124 * wScale, rz: 0.0285 * (isMale ? 1.11 : 1.0), offsetX: -sideSign * 0.0005, offsetZ: 0.0022 },
        { y: -0.036, rx: 0.0112 * wScale, rz: 0.0315 * (isMale ? 1.09 : 1.0), offsetX: -sideSign * 0.0014, offsetZ: 0.0018 },
        { y: -0.049, rx: 0.0094 * wScale, rz: 0.0298 * (isMale ? 1.09 : 1.0), offsetX: -sideSign * 0.0022, offsetZ: 0.0010 },
        { y: -0.056, rx: 0.0064 * wScale, rz: 0.0248 * (isMale ? 1.08 : 1.0), offsetX: -sideSign * 0.0028, offsetZ: 0.0004 },
      ],
      26,
      true,
      true,
    ),
    skinMat,
    'HandPalm',
  );
  hand.add(palm);

  // Subtle flush thenar muscle contour bridging inner palm smoothly to the thumb base (never puffy)
  const thumbWeb = makeMesh(
    createContouredTube(
      [
        { pos: [-0.0025 * sideSign, -0.008, 0.013], rx: 0.0075 * wScale, ry: 0.0092 * wScale },
        { pos: [-0.0046 * sideSign, -0.022, 0.022], rx: 0.0082 * wScale, ry: 0.0102 * wScale },
        { pos: [-0.0068 * sideSign, -0.033, 0.028], rx: 0.0062 * wScale, ry: 0.0074 * wScale },
      ],
      { lengthSegments: 10, radialSegments: 14, capStart: true, capEnd: true, refAxis: new THREE.Vector3(1, 0, 0) },
    ),
    skinMat,
    'ThumbWebPad',
  );
  hand.add(thumbWeb);

  // Local bone chain offsets (matching skeleton.ts exact bone coordinates)
  const fingerPivotX = -0.0020 * sideSign;
  const fingerPivotY = -0.049;
  const fingerPivotZ = 0.004;

  const midBoneX = -0.0065 * sideSign;
  const midBoneY = -0.0200;
  const midBoneZ = 0.0004;

  const distalBoneX = -0.0102 * sideSign;
  const distalBoneY = -0.0102;
  const distalBoneZ = 0.0003;

  const addArticulatedFinger = (
    name: string,
    rootPos: [number, number, number],
    len: number,
    baseR: number,
    tipR: number,
    curlDeg1: number,
    curlDeg2: number,
    curlDeg3: number,
    spreadZ: number,
  ): void => {
    const r0 = baseR * (isMale ? 1.12 : 1.0);
    const r1 = THREE.MathUtils.lerp(r0, tipR * (isMale ? 1.10 : 1.0), 0.36);
    const r2 = THREE.MathUtils.lerp(r0, tipR * (isMale ? 1.10 : 1.0), 0.72);
    const r3 = tipR * (isMale ? 1.08 : 1.0);

    const a1 = THREE.MathUtils.degToRad(curlDeg1);
    const a2 = a1 + THREE.MathUtils.degToRad(curlDeg2);
    const a3 = a2 + THREE.MathUtils.degToRad(curlDeg3);

    const l1 = len * 0.44;
    const l2 = len * 0.31;
    const l3 = len * 0.25;

    // Points expressed in `leftFingers` / `rightFingers` bone-local space
    const p0: [number, number, number] = [rootPos[0], rootPos[1] + 0.004, rootPos[2]];
    const p1: [number, number, number] = [
      rootPos[0] - sideSign * Math.sin(a1) * l1,
      rootPos[1] - Math.cos(a1) * l1,
      rootPos[2] + spreadZ * 0.45,
    ];
    const p2: [number, number, number] = [
      p1[0] - sideSign * Math.sin(a2) * l2,
      p1[1] - Math.cos(a2) * l2,
      p1[2] + spreadZ * 0.35,
    ];
    const p3: [number, number, number] = [
      p2[0] - sideSign * Math.sin(a3) * l3,
      p2[1] - Math.cos(a3) * l3,
      p2[2] + spreadZ * 0.20,
    ];

    const lerp3 = (
      a: [number, number, number],
      b: [number, number, number],
      t: number,
    ): [number, number, number] => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];

    const sub3 = (
      a: [number, number, number],
      ox: number,
      oy: number,
      oz: number,
    ): [number, number, number] => [a[0] - ox, a[1] - oy, a[2] - oz];

    // 1. Proximal phalanx (mounted on LeftFingers / RightFingers)
    const p1Over = lerp3(p0, p1, 1.07);
    const seg1Geom = createContouredTube(
      [
        { pos: p0, rx: r0 * 0.94, ry: r0 * 1.04 },
        { pos: lerp3(p0, p1, 0.52), rx: THREE.MathUtils.lerp(r0, r1, 0.5) * 0.93, ry: THREE.MathUtils.lerp(r0, r1, 0.5) * 1.02 },
        { pos: p1Over, rx: r1 * 0.92, ry: r1 * 1.00 },
      ],
      { lengthSegments: 8, radialSegments: 12, capStart: true, capEnd: true, refAxis: new THREE.Vector3(0, 0, 1) },
    );
    fingersGroup.add(makeMesh(seg1Geom, skinMat, `${name}_Proximal`));

    // 2. Middle phalanx (mounted on LeftFingersMid / RightFingersMid)
    const mStart = sub3(lerp3(p1, p2, -0.08), midBoneX, midBoneY, midBoneZ);
    const mMid = sub3(lerp3(p1, p2, 0.50), midBoneX, midBoneY, midBoneZ);
    const mEnd = sub3(lerp3(p1, p2, 1.08), midBoneX, midBoneY, midBoneZ);
    const seg2Geom = createContouredTube(
      [
        { pos: mStart, rx: r1 * 0.92, ry: r1 * 1.00 },
        { pos: mMid, rx: THREE.MathUtils.lerp(r1, r2, 0.5) * 0.91, ry: THREE.MathUtils.lerp(r1, r2, 0.5) * 0.99 },
        { pos: mEnd, rx: r2 * 0.90, ry: r2 * 0.98 },
      ],
      { lengthSegments: 8, radialSegments: 12, capStart: true, capEnd: true, refAxis: new THREE.Vector3(0, 0, 1) },
    );
    fingersMidGroup.add(makeMesh(seg2Geom, skinMat, `${name}_Mid`));

    // Flush PIP knuckle sphere bridge so deep bends stay rounded
    const pipBridge = makeMesh(new THREE.SphereGeometry(r1 * 0.95, 12, 10), skinMat, `${name}_PIPJoint`);
    const p1InMid = sub3(p1, midBoneX, midBoneY, midBoneZ);
    pipBridge.position.set(p1InMid[0], p1InMid[1], p1InMid[2]);
    pipBridge.scale.set(0.95, 0.95, 1.02);
    fingersMidGroup.add(pipBridge);

    // 3. Distal phalanx (mounted on LeftFingersDistal / RightFingersDistal)
    const totalDistX = midBoneX + distalBoneX;
    const totalDistY = midBoneY + distalBoneY;
    const totalDistZ = midBoneZ + distalBoneZ;
    const dStart = sub3(lerp3(p2, p3, -0.09), totalDistX, totalDistY, totalDistZ);
    const dMid = sub3(lerp3(p2, p3, 0.52), totalDistX, totalDistY, totalDistZ);
    const dEnd = sub3(p3, totalDistX, totalDistY, totalDistZ);
    const seg3Geom = createContouredTube(
      [
        { pos: dStart, rx: r2 * 0.90, ry: r2 * 0.98 },
        { pos: dMid, rx: THREE.MathUtils.lerp(r2, r3, 0.5) * 0.89, ry: THREE.MathUtils.lerp(r2, r3, 0.5) * 0.97 },
        { pos: dEnd, rx: r3 * 0.88, ry: r3 * 0.96 },
      ],
      { lengthSegments: 7, radialSegments: 12, capStart: true, capEnd: true, refAxis: new THREE.Vector3(0, 0, 1) },
    );
    fingersDistalGroup.add(makeMesh(seg3Geom, skinMat, `${name}_Distal`));

    // Flush DIP knuckle sphere bridge
    const dipBridge = makeMesh(new THREE.SphereGeometry(r2 * 0.93, 10, 8), skinMat, `${name}_DIPJoint`);
    const p2InDist = sub3(p2, totalDistX, totalDistY, totalDistZ);
    dipBridge.position.set(p2InDist[0], p2InDist[1], p2InDist[2]);
    dipBridge.scale.set(0.94, 0.94, 1.0);
    fingersDistalGroup.add(dipBridge);
  };

  // 4 slender cascading relaxed-grip fingers mounted across the 3-joint finger chain
  addArticulatedFinger('Finger_Index', [-0.0022 * sideSign - fingerPivotX, -0.049 - fingerPivotY, 0.0218 - fingerPivotZ], 0.046, 0.0056, 0.0041, 14, 24, 20, 0.0020);
  addArticulatedFinger('Finger_Middle', [-0.0022 * sideSign - fingerPivotX, -0.051 - fingerPivotY, 0.0074 - fingerPivotZ], 0.051, 0.0058, 0.0042, 18, 28, 24, 0.0005);
  addArticulatedFinger('Finger_Ring', [-0.0018 * sideSign - fingerPivotX, -0.049 - fingerPivotY, -0.0070 - fingerPivotZ], 0.046, 0.0055, 0.0040, 22, 32, 26, -0.0008);
  addArticulatedFinger('Finger_Pinky', [-0.0012 * sideSign - fingerPivotX, -0.046 - fingerPivotY, -0.0200 - fingerPivotZ], 0.037, 0.0049, 0.0036, 26, 36, 28, -0.0022);

  // 2-segment opposing thumb (Thumb base -> ThumbMid IP joint -> ThumbTip)
  const thumbMidX = -0.0095 * sideSign;
  const thumbMidY = -0.0210;
  const thumbMidZ = 0.0120;
  const thumbTipRelX = -0.0109 * sideSign;
  const thumbTipRelY = -0.0170;
  const thumbTipRelZ = 0.0000;

  const tBase = 0.0064 * (isMale ? 1.12 : 1.0);
  const tMid = 0.0054 * (isMale ? 1.10 : 1.0);
  const tTip = 0.0045 * (isMale ? 1.08 : 1.0);

  // Thumb proximal segment (in LeftThumb / RightThumb local space)
  const thumbProxGeom = createContouredTube(
    [
      { pos: [0, 0, 0], rx: tBase * 1.04, ry: tBase * 0.96 },
      { pos: [thumbMidX * 0.52, thumbMidY * 0.50, thumbMidZ * 0.58], rx: THREE.MathUtils.lerp(tBase, tMid, 0.5) * 1.02, ry: THREE.MathUtils.lerp(tBase, tMid, 0.5) * 0.95 },
      { pos: [thumbMidX * 1.06, thumbMidY * 1.06, thumbMidZ * 1.05], rx: tMid * 0.99, ry: tMid * 0.93 },
    ],
    { lengthSegments: 8, radialSegments: 12, capStart: true, capEnd: true, refAxis: new THREE.Vector3(1, 0, 0) },
  );
  thumbGroup.add(makeMesh(thumbProxGeom, skinMat, 'Finger_Thumb_Proximal'));

  // Thumb distal segment (in LeftThumbMid / RightThumbMid local space, pivoting right at [0,0,0])
  const thumbDistGeom = createContouredTube(
    [
      { pos: [-thumbTipRelX * 0.08, -thumbTipRelY * 0.08, 0.0006], rx: tMid * 0.98, ry: tMid * 0.92 },
      { pos: [thumbTipRelX * 0.46, thumbTipRelY * 0.45, 0.0018], rx: THREE.MathUtils.lerp(tMid, tTip, 0.5) * 0.95, ry: THREE.MathUtils.lerp(tMid, tTip, 0.5) * 0.90 },
      { pos: [thumbTipRelX, thumbTipRelY, thumbTipRelZ], rx: tTip * 0.86, ry: tTip * 0.82 },
    ],
    { lengthSegments: 8, radialSegments: 12, capStart: true, capEnd: true, refAxis: new THREE.Vector3(1, 0, 0) },
  );
  thumbMidGroup.add(makeMesh(thumbDistGeom, skinMat, 'Finger_Thumb_Distal'));

  const thumbIpBridge = makeMesh(new THREE.SphereGeometry(tMid * 0.96, 12, 10), skinMat, 'Finger_Thumb_IPJoint');
  thumbMidGroup.add(thumbIpBridge);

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
        // Crisp underside slope of the nose
        { y: 0.064, rx: 0.104, rz: 0.113, offsetZ: -0.007, cheekFull: 0.004, noseRidge: (isLarge ? 0.0056 : 0.0038) * pull, noseWidth: nw * 0.90 },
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
        // Crisp underside slope of the nose
        { y: 0.062, rx: 0.103, rz: 0.112, offsetZ: -0.007, cheekFull: 0.009, noseRidge: (isLarge ? 0.0050 : 0.0034) * pull, noseWidth: nw * 0.90 },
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
  const headMesh = makeMesh(createSculptedLoft(headRings, 64, true, true), mats.headSkin, 'HeadCranium');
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
              { y: -lArmLen - 0.008, rx: 0.0218, rz: 0.0242, offsetZ: 0.001 },
            ]
          : [
              { y: 0.012, rx: 0.026, rz: 0.026, offsetZ: -0.007 },
              { y: -lArmLen * 0.28, rx: 0.0265, rz: 0.026, offsetZ: -0.004 },
              { y: -lArmLen * 0.65, rx: 0.022, rz: 0.0225, offsetZ: -0.001 },
              { y: -lArmLen * 0.90, rx: 0.0185, rz: 0.0198, offsetZ: 0.0005 },
              { y: -lArmLen - 0.008, rx: 0.0175, rz: 0.0195, offsetZ: 0.001 },
            ],
        24,
        true,
        true,
      ),
      mats.skin,
      s > 0 ? 'LeftLowerArmMesh' : 'RightLowerArmMesh',
    );
    slot.add(lowerArm);

    // Smooth oval wrist joint cap and seamless wrist fillet bridging into the hand
    const wristJoint = makeMesh(new THREE.SphereGeometry(isMale ? 0.0228 : 0.0182, 18, 16), mats.skin, 'WristJoint');
    wristJoint.scale.set(0.96, 0.92, 1.08);
    wristJoint.position.set(0, -lArmLen, 0.001);
    slot.add(wristJoint);

    const wristFillet = makeMesh(new THREE.SphereGeometry(0.0192, 16, 14), mats.skin, 'WristFilletCap');
    wristFillet.scale.set(1.0, 0.85, 1.06);
    wristFillet.position.set(0, -lArmLen - 0.004, 0.001);
    slot.add(wristFillet);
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
