import * as THREE from 'three';
import { BodyProportions, BodyTypeId, BoneAttachTarget } from '../types/character';

export interface HumanoidRig {
  root: THREE.Group;
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  upperChest: THREE.Bone;
  neck: THREE.Bone;
  head: THREE.Bone;
  headTop: THREE.Bone;

  leftShoulder: THREE.Bone;
  leftUpperArm: THREE.Bone;
  leftLowerArm: THREE.Bone;
  leftHand: THREE.Bone;
  leftFingers: THREE.Bone;
  leftFingersMid: THREE.Bone;
  leftFingersDistal: THREE.Bone;
  leftFingerTip: THREE.Bone;
  leftThumb: THREE.Bone;
  leftThumbMid: THREE.Bone;
  leftThumbTip: THREE.Bone;

  rightShoulder: THREE.Bone;
  rightUpperArm: THREE.Bone;
  rightLowerArm: THREE.Bone;
  rightHand: THREE.Bone;
  rightFingers: THREE.Bone;
  rightFingersMid: THREE.Bone;
  rightFingersDistal: THREE.Bone;
  rightFingerTip: THREE.Bone;
  rightThumb: THREE.Bone;
  rightThumbMid: THREE.Bone;
  rightThumbTip: THREE.Bone;

  leftUpperLeg: THREE.Bone;
  leftLowerLeg: THREE.Bone;
  leftFoot: THREE.Bone;
  leftToe: THREE.Bone;
  leftToeTip: THREE.Bone;
  leftHeel: THREE.Bone;

  rightUpperLeg: THREE.Bone;
  rightLowerLeg: THREE.Bone;
  rightFoot: THREE.Bone;
  rightToe: THREE.Bone;
  rightToeTip: THREE.Bone;
  rightHeel: THREE.Bone;

  // Secondary dynamic hair bones
  hairBackRoot: THREE.Bone;
  hairSideLeftRoot: THREE.Bone;
  hairSideRightRoot: THREE.Bone;
  hairAccessoryRoot: THREE.Bone;

  // Modular slot groups attached to bones
  slots: {
    head: THREE.Group;
    faceEyes: THREE.Group;
    faceEyebrows: THREE.Group;
    faceNose: THREE.Group;
    faceMouth: THREE.Group;
    hairTop: THREE.Group;
    hairFront: THREE.Group;
    hairSideLeft: THREE.Group;
    hairSideRight: THREE.Group;
    hairBack: THREE.Group;
    hairAccessory: THREE.Group;

    neck: THREE.Group;
    torso: THREE.Group;
    leftShoulder: THREE.Group;
    rightShoulder: THREE.Group;
    leftUpperArm: THREE.Group;
    rightUpperArm: THREE.Group;
    leftLowerArm: THREE.Group;
    rightLowerArm: THREE.Group;
    leftHand: THREE.Group;
    leftFingers: THREE.Group;
    leftFingersMid: THREE.Group;
    leftFingersDistal: THREE.Group;
    leftThumb: THREE.Group;
    leftThumbMid: THREE.Group;
    rightHand: THREE.Group;
    rightFingers: THREE.Group;
    rightFingersMid: THREE.Group;
    rightFingersDistal: THREE.Group;
    rightThumb: THREE.Group;
    rightThumbMid: THREE.Group;
    hip: THREE.Group;
    leftUpperLeg: THREE.Group;
    rightUpperLeg: THREE.Group;
    leftLowerLeg: THREE.Group;
    rightLowerLeg: THREE.Group;
    leftFoot: THREE.Group;
    rightFoot: THREE.Group;

    // Clothing & footwear slots mounted directly on bones so animations never break
    clothTorso: THREE.Group;
    clothLeftShoulder: THREE.Group;
    clothRightShoulder: THREE.Group;
    clothLeftUpperArm: THREE.Group;
    clothRightUpperArm: THREE.Group;
    clothLeftLowerArm: THREE.Group;
    clothRightLowerArm: THREE.Group;
    clothHip: THREE.Group;
    clothLeftUpperLeg: THREE.Group;
    clothRightUpperLeg: THREE.Group;
    clothLeftLowerLeg: THREE.Group;
    clothRightLowerLeg: THREE.Group;
    shoeLeftFoot: THREE.Group;
    shoeRightFoot: THREE.Group;
    shoeLeftCalf: THREE.Group;
    shoeRightCalf: THREE.Group;
  };

  bonesByName: Record<BoneAttachTarget, THREE.Bone>;
  allBones: THREE.Bone[];
  baseHipsY: number;
}

/**
 * Exact non-chibi Stylized Anime Doll base bone metrics (meters), matching Reference Image 3.
 * Total standing height ≈ 1.60 m (feet grounded at Y = 0.000, crown at Y ≈ 1.595).
 * Head height ≈ 0.275 m -> ~5.8 head proportion (graceful anime doll, NOT chibi).
 */
export const BASE_METRICS = {
  footHeight: 0.068,
  lowerLegLength: 0.377,
  upperLegLength: 0.385,
  hipOffsetX: 0.068,
  hipsY: 0.830, // 0.068 + 0.377 + 0.385 = 0.830
  spineLength: 0.145,
  chestLength: 0.255,
  neckLength: 0.054,
  headCenterY: 0.142,
  shoulderX: 0.118,
  shoulderY: 0.228,
  upperArmOffsetX: 0.024,
  upperArmLength: 0.228,
  lowerArmLength: 0.205,
  aPoseArmAngle: 0.56, // ~32 degrees A-pose from vertical, matching Reference Image 1 & 3
};

export function createHumanoidRig(): HumanoidRig {
  const root = new THREE.Group();
  root.name = 'AnimeDollCharacterRoot';

  const makeBone = (name: string, x: number, y: number, z: number): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    return b;
  };

  const makeGroup = (name: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    return g;
  };

  const hips = makeBone('Hips', 0, BASE_METRICS.hipsY, 0);
  const spine = makeBone('Spine', 0, BASE_METRICS.spineLength, 0);
  const chest = makeBone('Chest', 0, BASE_METRICS.chestLength * 0.45, 0);
  // Dummy 13 upper torso articulation: keeps total world height to Neck & Shoulders identical
  const upperChest = makeBone('UpperChest', 0, BASE_METRICS.chestLength * 0.28, 0);
  const neck = makeBone('Neck', 0, BASE_METRICS.chestLength * 0.27 + 0.004, 0);
  const head = makeBone('Head', 0, BASE_METRICS.neckLength, 0);
  const headTop = makeBone('HeadTop', 0, 0.268, -0.012);

  // Arms (+X is character's left, -X is character's right)
  const shLocalY = BASE_METRICS.shoulderY - BASE_METRICS.chestLength * 0.73;
  const leftShoulder = makeBone('LeftShoulder', BASE_METRICS.shoulderX, shLocalY, 0);
  const leftUpperArm = makeBone('LeftUpperArm', BASE_METRICS.upperArmOffsetX, -0.012, 0);
  const leftLowerArm = makeBone('LeftLowerArm', 0, -BASE_METRICS.upperArmLength, 0);
  const leftHand = makeBone('LeftHand', 0, -BASE_METRICS.lowerArmLength, 0);
  const leftFingers = makeBone('LeftFingers', -0.0020, -0.049, 0.004);
  const leftFingersMid = makeBone('LeftFingersMid', -0.0065, -0.0200, 0.0004);
  const leftFingersDistal = makeBone('LeftFingersDistal', -0.0102, -0.0102, 0.0003);
  const leftFingerTip = makeBone('LeftFingerTip', -0.0105, -0.0045, 0.0002);
  const leftThumb = makeBone('LeftThumb', -0.0058, -0.026, 0.0245);
  const leftThumbMid = makeBone('LeftThumbMid', -0.0095, -0.0210, 0.0120);
  const leftThumbTip = makeBone('LeftThumbTip', -0.0109, -0.0170, 0.0000);

  const rightShoulder = makeBone('RightShoulder', -BASE_METRICS.shoulderX, shLocalY, 0);
  const rightUpperArm = makeBone('RightUpperArm', -BASE_METRICS.upperArmOffsetX, -0.012, 0);
  const rightLowerArm = makeBone('RightLowerArm', 0, -BASE_METRICS.upperArmLength, 0);
  const rightHand = makeBone('RightHand', 0, -BASE_METRICS.lowerArmLength, 0);
  const rightFingers = makeBone('RightFingers', 0.0020, -0.049, 0.004);
  const rightFingersMid = makeBone('RightFingersMid', 0.0065, -0.0200, 0.0004);
  const rightFingersDistal = makeBone('RightFingersDistal', 0.0102, -0.0102, 0.0003);
  const rightFingerTip = makeBone('RightFingerTip', 0.0105, -0.0045, 0.0002);
  const rightThumb = makeBone('RightThumb', 0.0058, -0.026, 0.0245);
  const rightThumbMid = makeBone('RightThumbMid', 0.0095, -0.0210, 0.0120);
  const rightThumbTip = makeBone('RightThumbTip', 0.0109, -0.0170, 0.0000);

  // Legs + Dummy 13 articulated forefoot/toe hinge & heel anchor
  const leftUpperLeg = makeBone('LeftUpperLeg', BASE_METRICS.hipOffsetX, -0.025, 0);
  const leftLowerLeg = makeBone('LeftLowerLeg', 0, -(BASE_METRICS.upperLegLength - 0.025), 0);
  const leftFoot = makeBone('LeftFoot', 0, -BASE_METRICS.lowerLegLength, 0);
  const leftToe = makeBone('LeftToe', 0, -BASE_METRICS.footHeight + 0.016, 0.068);
  const leftToeTip = makeBone('LeftToeTip', 0, -0.008, 0.056);
  const leftHeel = makeBone('LeftHeel', 0, -BASE_METRICS.footHeight + 0.010, -0.042);

  const rightUpperLeg = makeBone('RightUpperLeg', -BASE_METRICS.hipOffsetX, -0.025, 0);
  const rightLowerLeg = makeBone('RightLowerLeg', 0, -(BASE_METRICS.upperLegLength - 0.025), 0);
  const rightFoot = makeBone('RightFoot', 0, -BASE_METRICS.lowerLegLength, 0);
  const rightToe = makeBone('RightToe', 0, -BASE_METRICS.footHeight + 0.016, 0.068);
  const rightToeTip = makeBone('RightToeTip', 0, -0.008, 0.056);
  const rightHeel = makeBone('RightHeel', 0, -BASE_METRICS.footHeight + 0.010, -0.042);

  // Secondary dynamic hair bones (pivoting from Head)
  const hairBackRoot = makeBone('HairBackRoot', 0, 0.21, -0.068);
  const hairSideLeftRoot = makeBone('HairSideLeftRoot', 0.095, 0.17, 0.022);
  const hairSideRightRoot = makeBone('HairSideRightRoot', -0.095, 0.17, 0.022);
  const hairAccessoryRoot = makeBone('HairAccessoryRoot', 0, 0.258, -0.004);

  // Assemble bone hierarchy
  root.add(hips);
  hips.add(spine);
  spine.add(chest);
  chest.add(upperChest);
  upperChest.add(neck);
  neck.add(head);
  head.add(headTop);

  head.add(hairBackRoot);
  head.add(hairSideLeftRoot);
  head.add(hairSideRightRoot);
  head.add(hairAccessoryRoot);

  upperChest.add(leftShoulder);
  leftShoulder.add(leftUpperArm);
  leftUpperArm.add(leftLowerArm);
  leftLowerArm.add(leftHand);
  leftHand.add(leftFingers);
  leftFingers.add(leftFingersMid);
  leftFingersMid.add(leftFingersDistal);
  leftFingersDistal.add(leftFingerTip);
  leftHand.add(leftThumb);
  leftThumb.add(leftThumbMid);
  leftThumbMid.add(leftThumbTip);

  upperChest.add(rightShoulder);
  rightShoulder.add(rightUpperArm);
  rightUpperArm.add(rightLowerArm);
  rightLowerArm.add(rightHand);
  rightHand.add(rightFingers);
  rightFingers.add(rightFingersMid);
  rightFingersMid.add(rightFingersDistal);
  rightFingersDistal.add(rightFingerTip);
  rightHand.add(rightThumb);
  rightThumb.add(rightThumbMid);
  rightThumbMid.add(rightThumbTip);

  hips.add(leftUpperLeg);
  leftUpperLeg.add(leftLowerLeg);
  leftLowerLeg.add(leftFoot);
  leftFoot.add(leftToe);
  leftToe.add(leftToeTip);
  leftFoot.add(leftHeel);

  hips.add(rightUpperLeg);
  rightUpperLeg.add(rightLowerLeg);
  rightLowerLeg.add(rightFoot);
  rightFoot.add(rightToe);
  rightToe.add(rightToeTip);
  rightFoot.add(rightHeel);

  // Default A-pose matching Reference Images 1 & 3
  leftUpperArm.rotation.z = BASE_METRICS.aPoseArmAngle;
  rightUpperArm.rotation.z = -BASE_METRICS.aPoseArmAngle;

  // Create modular slot groups attached to their respective bones
  const slots = {
    head: makeGroup('Module_Head'),
    faceEyes: makeGroup('Module_Face_Eyes'),
    faceEyebrows: makeGroup('Module_Face_Eyebrows'),
    faceNose: makeGroup('Module_Face_Nose'),
    faceMouth: makeGroup('Module_Face_Mouth'),
    hairTop: makeGroup('Module_Hair_Top'),
    hairFront: makeGroup('Module_Hair_Front'),
    hairSideLeft: makeGroup('Module_Hair_Side_Left'),
    hairSideRight: makeGroup('Module_Hair_Side_Right'),
    hairBack: makeGroup('Module_Hair_Back'),
    hairAccessory: makeGroup('Module_Hair_Accessory'),

    neck: makeGroup('Module_Neck'),
    torso: makeGroup('Module_Torso'),
    leftShoulder: makeGroup('Module_LeftShoulder'),
    rightShoulder: makeGroup('Module_RightShoulder'),
    leftUpperArm: makeGroup('Module_LeftUpperArm'),
    rightUpperArm: makeGroup('Module_RightUpperArm'),
    leftLowerArm: makeGroup('Module_LeftLowerArm'),
    rightLowerArm: makeGroup('Module_RightLowerArm'),
    leftHand: makeGroup('Module_LeftHand'),
    leftFingers: makeGroup('Module_LeftFingers'),
    leftFingersMid: makeGroup('Module_LeftFingersMid'),
    leftFingersDistal: makeGroup('Module_LeftFingersDistal'),
    leftThumb: makeGroup('Module_LeftThumb'),
    leftThumbMid: makeGroup('Module_LeftThumbMid'),
    rightHand: makeGroup('Module_RightHand'),
    rightFingers: makeGroup('Module_RightFingers'),
    rightFingersMid: makeGroup('Module_RightFingersMid'),
    rightFingersDistal: makeGroup('Module_RightFingersDistal'),
    rightThumb: makeGroup('Module_RightThumb'),
    rightThumbMid: makeGroup('Module_RightThumbMid'),
    hip: makeGroup('Module_Hip'),
    leftUpperLeg: makeGroup('Module_LeftUpperLeg'),
    rightUpperLeg: makeGroup('Module_RightUpperLeg'),
    leftLowerLeg: makeGroup('Module_LeftLowerLeg'),
    rightLowerLeg: makeGroup('Module_RightLowerLeg'),
    leftFoot: makeGroup('Module_LeftFoot'),
    rightFoot: makeGroup('Module_RightFoot'),

    clothTorso: makeGroup('Module_Clothing_Torso'),
    clothLeftShoulder: makeGroup('Module_Clothing_LeftShoulder'),
    clothRightShoulder: makeGroup('Module_Clothing_RightShoulder'),
    clothLeftUpperArm: makeGroup('Module_Clothing_LeftUpperArm'),
    clothRightUpperArm: makeGroup('Module_Clothing_RightUpperArm'),
    clothLeftLowerArm: makeGroup('Module_Clothing_LeftLowerArm'),
    clothRightLowerArm: makeGroup('Module_Clothing_RightLowerArm'),
    clothHip: makeGroup('Module_Clothing_Hip'),
    clothLeftUpperLeg: makeGroup('Module_Clothing_LeftUpperLeg'),
    clothRightUpperLeg: makeGroup('Module_Clothing_RightUpperLeg'),
    clothLeftLowerLeg: makeGroup('Module_Clothing_LeftLowerLeg'),
    clothRightLowerLeg: makeGroup('Module_Clothing_RightLowerLeg'),
    shoeLeftFoot: makeGroup('Module_Shoe_LeftFoot'),
    shoeRightFoot: makeGroup('Module_Shoe_RightFoot'),
    shoeLeftCalf: makeGroup('Module_Shoe_LeftCalf'),
    shoeRightCalf: makeGroup('Module_Shoe_RightCalf'),
  };

  // Mount all modular groups onto the shared humanoid skeleton
  head.add(slots.head);
  head.add(slots.faceEyes);
  head.add(slots.faceEyebrows);
  head.add(slots.faceNose);
  head.add(slots.faceMouth);
  head.add(slots.hairTop);
  head.add(slots.hairFront);
  hairSideLeftRoot.add(slots.hairSideLeft);
  hairSideRightRoot.add(slots.hairSideRight);
  hairBackRoot.add(slots.hairBack);
  hairAccessoryRoot.add(slots.hairAccessory);

  neck.add(slots.neck);
  spine.add(slots.torso);
  spine.add(slots.clothTorso);

  leftShoulder.add(slots.leftShoulder);
  leftShoulder.add(slots.clothLeftShoulder);
  rightShoulder.add(slots.rightShoulder);
  rightShoulder.add(slots.clothRightShoulder);
  leftUpperArm.add(slots.leftUpperArm);
  leftUpperArm.add(slots.clothLeftUpperArm);
  rightUpperArm.add(slots.rightUpperArm);
  rightUpperArm.add(slots.clothRightUpperArm);
  leftLowerArm.add(slots.leftLowerArm);
  leftLowerArm.add(slots.clothLeftLowerArm);
  rightLowerArm.add(slots.rightLowerArm);
  rightLowerArm.add(slots.clothRightLowerArm);
  leftHand.add(slots.leftHand);
  leftFingers.add(slots.leftFingers);
  leftFingersMid.add(slots.leftFingersMid);
  leftFingersDistal.add(slots.leftFingersDistal);
  leftThumb.add(slots.leftThumb);
  leftThumbMid.add(slots.leftThumbMid);
  rightHand.add(slots.rightHand);
  rightFingers.add(slots.rightFingers);
  rightFingersMid.add(slots.rightFingersMid);
  rightFingersDistal.add(slots.rightFingersDistal);
  rightThumb.add(slots.rightThumb);
  rightThumbMid.add(slots.rightThumbMid);

  hips.add(slots.hip);
  hips.add(slots.clothHip);

  leftUpperLeg.add(slots.leftUpperLeg);
  leftUpperLeg.add(slots.clothLeftUpperLeg);
  rightUpperLeg.add(slots.rightUpperLeg);
  rightUpperLeg.add(slots.clothRightUpperLeg);

  leftLowerLeg.add(slots.leftLowerLeg);
  leftLowerLeg.add(slots.clothLeftLowerLeg);
  leftLowerLeg.add(slots.shoeLeftCalf);
  rightLowerLeg.add(slots.rightLowerLeg);
  rightLowerLeg.add(slots.clothRightLowerLeg);
  rightLowerLeg.add(slots.shoeRightCalf);

  leftFoot.add(slots.leftFoot);
  leftFoot.add(slots.shoeLeftFoot);
  rightFoot.add(slots.rightFoot);
  rightFoot.add(slots.shoeRightFoot);

  const bonesByName: Record<BoneAttachTarget, THREE.Bone> = {
    Head: head,
    Neck: neck,
    UpperChest: upperChest,
    Chest: chest,
    Spine: spine,
    Hips: hips,
    LeftUpperArm: leftUpperArm,
    RightUpperArm: rightUpperArm,
    LeftHand: leftHand,
    RightHand: rightHand,
    LeftFoot: leftFoot,
    RightFoot: rightFoot,
  };

  const allBones = [
    hips,
    spine,
    chest,
    upperChest,
    neck,
    head,
    headTop,
    leftShoulder,
    leftUpperArm,
    leftLowerArm,
    leftHand,
    leftFingers,
    leftFingersMid,
    leftFingersDistal,
    leftFingerTip,
    leftThumb,
    leftThumbMid,
    leftThumbTip,
    rightShoulder,
    rightUpperArm,
    rightLowerArm,
    rightHand,
    rightFingers,
    rightFingersMid,
    rightFingersDistal,
    rightFingerTip,
    rightThumb,
    rightThumbMid,
    rightThumbTip,
    leftUpperLeg,
    leftLowerLeg,
    leftFoot,
    leftToe,
    leftToeTip,
    leftHeel,
    rightUpperLeg,
    rightLowerLeg,
    rightFoot,
    rightToe,
    rightToeTip,
    rightHeel,
    hairBackRoot,
    hairSideLeftRoot,
    hairSideRightRoot,
    hairAccessoryRoot,
  ];

  return {
    root,
    hips,
    spine,
    chest,
    upperChest,
    neck,
    head,
    headTop,
    leftShoulder,
    leftUpperArm,
    leftLowerArm,
    leftHand,
    leftFingers,
    leftFingersMid,
    leftFingersDistal,
    leftFingerTip,
    leftThumb,
    leftThumbMid,
    leftThumbTip,
    rightShoulder,
    rightUpperArm,
    rightLowerArm,
    rightHand,
    rightFingers,
    rightFingersMid,
    rightFingersDistal,
    rightFingerTip,
    rightThumb,
    rightThumbMid,
    rightThumbTip,
    leftUpperLeg,
    leftLowerLeg,
    leftFoot,
    leftToe,
    leftToeTip,
    leftHeel,
    rightUpperLeg,
    rightLowerLeg,
    rightFoot,
    rightToe,
    rightToeTip,
    rightHeel,
    hairBackRoot,
    hairSideLeftRoot,
    hairSideRightRoot,
    hairAccessoryRoot,
    slots,
    bonesByName,
    allBones,
    baseHipsY: BASE_METRICS.hipsY,
  };
}

/**
 * Applies all 15 body proportion sliders live onto the humanoid skeleton and modular groups,
 * adapting seamlessly between Female Doll and Athletic Male body types while keeping feet flat at Y = 0.000.
 */
export function applyBodyProportions(
  rig: HumanoidRig,
  p: BodyProportions,
  bodyType: BodyTypeId = 'female',
): void {
  const isMale = bodyType === 'male';
  const legFactor = isMale ? 1.03 : 1.0;
  const torsoFactor = isMale ? 1.04 : 1.0;
  const headBaseScale = isMale ? 0.94 : 1.0;
  const footBaseScale = isMale ? 1.04 : 1.0;

  const legLenEff = p.legLength * legFactor;
  const torsoHEff = p.torsoHeight * torsoFactor;
  const footSizeEff = p.footSize * footBaseScale;

  const upperLegLen = (BASE_METRICS.upperLegLength - 0.025) * legLenEff;
  const lowerLegLen = BASE_METRICS.lowerLegLength * legLenEff;
  const footH = BASE_METRICS.footHeight * footSizeEff;

  // Grounded hip height
  const groundedHipsY = 0.025 + upperLegLen + lowerLegLen + footH;
  rig.baseHipsY = groundedHipsY;
  rig.hips.position.y = groundedHipsY;

  // Hip & Pelvis (hipWidth widens X; hipSize scales overall hip & glute fullness/depth naturally)
  const hipSize = p.hipSize ?? 1.0;
  const hipScaleX = p.hipWidth * (0.65 + hipSize * 0.35);
  const hipScaleZ = (0.88 + p.hipWidth * 0.12) * hipSize;
  const hipShiftZ = -(hipSize - 1.0) * 0.016;
  rig.slots.hip.scale.set(hipScaleX, 1, hipScaleZ);
  rig.slots.clothHip.scale.set(hipScaleX, 1, hipScaleZ);
  rig.slots.hip.position.z = hipShiftZ;
  rig.slots.clothHip.position.z = hipShiftZ;

  // Legs track hip width & athletic male stance cleanly
  const hipX = BASE_METRICS.hipOffsetX * (isMale ? 1.06 : 1.0) * (0.55 + hipScaleX * 0.45);
  rig.leftUpperLeg.position.set(hipX, -0.025, 0);
  rig.rightUpperLeg.position.set(-hipX, -0.025, 0);

  rig.leftLowerLeg.position.set(0, -upperLegLen, 0);
  rig.rightLowerLeg.position.set(0, -upperLegLen, 0);

  rig.leftFoot.position.set(0, -lowerLegLen, 0);
  rig.rightFoot.position.set(0, -lowerLegLen, 0);

  rig.slots.leftUpperLeg.scale.set(p.thighSize, legLenEff, p.thighSize);
  rig.slots.rightUpperLeg.scale.set(p.thighSize, legLenEff, p.thighSize);
  rig.slots.clothLeftUpperLeg.scale.set(p.thighSize, legLenEff, p.thighSize);
  rig.slots.clothRightUpperLeg.scale.set(p.thighSize, legLenEff, p.thighSize);

  rig.slots.leftLowerLeg.scale.set(p.calfSize, legLenEff, p.calfSize);
  rig.slots.rightLowerLeg.scale.set(p.calfSize, legLenEff, p.calfSize);
  rig.slots.clothLeftLowerLeg.scale.set(p.calfSize, legLenEff, p.calfSize);
  rig.slots.clothRightLowerLeg.scale.set(p.calfSize, legLenEff, p.calfSize);
  rig.slots.shoeLeftCalf.scale.set(p.calfSize, legLenEff, p.calfSize);
  rig.slots.shoeRightCalf.scale.set(p.calfSize, legLenEff, p.calfSize);

  rig.slots.leftFoot.scale.set(footSizeEff, footSizeEff, footSizeEff);
  rig.slots.rightFoot.scale.set(footSizeEff, footSizeEff, footSizeEff);
  rig.slots.shoeLeftFoot.scale.set(footSizeEff, footSizeEff, footSizeEff);
  rig.slots.shoeRightFoot.scale.set(footSizeEff, footSizeEff, footSizeEff);
  rig.leftToe.position.set(0, (-BASE_METRICS.footHeight + 0.016) * footSizeEff, 0.068 * footSizeEff);
  rig.rightToe.position.set(0, (-BASE_METRICS.footHeight + 0.016) * footSizeEff, 0.068 * footSizeEff);
  rig.leftToeTip.position.set(0, -0.008 * footSizeEff, 0.056 * footSizeEff);
  rig.rightToeTip.position.set(0, -0.008 * footSizeEff, 0.056 * footSizeEff);
  rig.leftHeel.position.set(0, (-BASE_METRICS.footHeight + 0.010) * footSizeEff, -0.042 * footSizeEff);
  rig.rightHeel.position.set(0, (-BASE_METRICS.footHeight + 0.010) * footSizeEff, -0.042 * footSizeEff);

  // Spine, Chest, UpperChest & Torso
  rig.spine.position.y = BASE_METRICS.spineLength * (0.4 + torsoHEff * 0.6);
  const chestDeltaY = BASE_METRICS.chestLength * 0.45 * torsoHEff;
  rig.chest.position.y = chestDeltaY;
  rig.upperChest.position.y = BASE_METRICS.chestLength * 0.28 * torsoHEff;
  rig.neck.position.y = (BASE_METRICS.chestLength * 0.27 + 0.004) * torsoHEff;

  const torsoWidthScale = 0.5 * p.waistWidth + 0.5 * p.shoulderWidth;
  rig.slots.torso.scale.set(torsoWidthScale, torsoHEff, 0.8 + p.waistWidth * 0.2);
  rig.slots.clothTorso.scale.set(torsoWidthScale, torsoHEff, 0.8 + p.waistWidth * 0.2);

  // Neck & Head (compact athletic male neck & balanced natural female neck)
  const neckBaseFactor = isMale ? 0.80 : 0.92;
  const neckLenEff = p.neckLength * neckBaseFactor;
  rig.slots.neck.scale.set(1, neckLenEff, 1);
  rig.head.position.y = BASE_METRICS.neckLength * neckLenEff;

  // Head scales cleanly without breaking hair or face attachment
  const hS = p.headSize * headBaseScale;
  rig.head.scale.set(hS * p.headWidth, hS, hS * (0.95 + p.headWidth * 0.05));

  // Shoulders & Arms (Male broad athletic deltoids attach wider outside the muscular chest)
  const shX = BASE_METRICS.shoulderX * (isMale ? 1.24 : 1.0) * p.shoulderWidth;
  const shY = (BASE_METRICS.shoulderY - BASE_METRICS.chestLength * 0.73) * torsoHEff;
  rig.leftShoulder.position.set(shX, shY, 0);
  rig.rightShoulder.position.set(-shX, shY, 0);

  const armLenEff = p.armLength * (isMale ? 1.04 : 1.0);
  rig.leftUpperArm.position.set(BASE_METRICS.upperArmOffsetX * (isMale ? 1.18 : 1.0) * p.shoulderWidth, -0.012, 0);
  rig.rightUpperArm.position.set(-BASE_METRICS.upperArmOffsetX * (isMale ? 1.18 : 1.0) * p.shoulderWidth, -0.012, 0);

  rig.leftLowerArm.position.set(0, -BASE_METRICS.upperArmLength * armLenEff, 0);
  rig.rightLowerArm.position.set(0, -BASE_METRICS.upperArmLength * armLenEff, 0);

  rig.leftHand.position.set(0, -BASE_METRICS.lowerArmLength * armLenEff, 0);
  rig.rightHand.position.set(0, -BASE_METRICS.lowerArmLength * armLenEff, 0);

  rig.slots.leftShoulder.scale.set(p.armThickness, p.armThickness, p.armThickness);
  rig.slots.rightShoulder.scale.set(p.armThickness, p.armThickness, p.armThickness);
  rig.slots.clothLeftShoulder.scale.set(p.armThickness, p.armThickness, p.armThickness);
  rig.slots.clothRightShoulder.scale.set(p.armThickness, p.armThickness, p.armThickness);

  rig.slots.leftUpperArm.scale.set(p.armThickness, armLenEff, p.armThickness);
  rig.slots.rightUpperArm.scale.set(p.armThickness, armLenEff, p.armThickness);
  rig.slots.clothLeftUpperArm.scale.set(p.armThickness, armLenEff, p.armThickness);
  rig.slots.clothRightUpperArm.scale.set(p.armThickness, armLenEff, p.armThickness);

  rig.slots.leftLowerArm.scale.set(p.armThickness, armLenEff, p.armThickness);
  rig.slots.rightLowerArm.scale.set(p.armThickness, armLenEff, p.armThickness);
  rig.slots.clothLeftLowerArm.scale.set(p.armThickness, armLenEff, p.armThickness);
  rig.slots.clothRightLowerArm.scale.set(p.armThickness, armLenEff, p.armThickness);

  const handEff = p.handSize * (isMale ? 1.08 : 1.0);
  rig.slots.leftHand.scale.set(handEff, handEff, handEff);
  rig.slots.rightHand.scale.set(handEff, handEff, handEff);
  rig.leftFingers.position.set(-0.0020 * handEff, -0.049 * handEff, 0.004 * handEff);
  rig.leftFingersMid.position.set(-0.0065 * handEff, -0.0200 * handEff, 0.0004 * handEff);
  rig.leftFingersDistal.position.set(-0.0102 * handEff, -0.0102 * handEff, 0.0003 * handEff);
  rig.leftFingerTip.position.set(-0.0105 * handEff, -0.0045 * handEff, 0.0002 * handEff);
  rig.rightFingers.position.set(0.0020 * handEff, -0.049 * handEff, 0.004 * handEff);
  rig.rightFingersMid.position.set(0.0065 * handEff, -0.0200 * handEff, 0.0004 * handEff);
  rig.rightFingersDistal.position.set(0.0102 * handEff, -0.0102 * handEff, 0.0003 * handEff);
  rig.rightFingerTip.position.set(0.0105 * handEff, -0.0045 * handEff, 0.0002 * handEff);
  rig.leftThumb.position.set(-0.0058 * handEff, -0.026 * handEff, 0.0245 * handEff);
  rig.leftThumbMid.position.set(-0.0095 * handEff, -0.0210 * handEff, 0.0120 * handEff);
  rig.leftThumbTip.position.set(-0.0109 * handEff, -0.0170 * handEff, 0.0000);
  rig.rightThumb.position.set(0.0058 * handEff, -0.026 * handEff, 0.0245 * handEff);
  rig.rightThumbMid.position.set(0.0095 * handEff, -0.0210 * handEff, 0.0120 * handEff);
  rig.rightThumbTip.position.set(0.0109 * handEff, -0.0170 * handEff, 0.0000);
  rig.slots.leftFingers.scale.set(handEff, handEff, handEff);
  rig.slots.leftFingersMid.scale.set(handEff, handEff, handEff);
  rig.slots.leftFingersDistal.scale.set(handEff, handEff, handEff);
  rig.slots.rightFingers.scale.set(handEff, handEff, handEff);
  rig.slots.rightFingersMid.scale.set(handEff, handEff, handEff);
  rig.slots.rightFingersDistal.scale.set(handEff, handEff, handEff);
  rig.slots.leftThumb.scale.set(handEff, handEff, handEff);
  rig.slots.leftThumbMid.scale.set(handEff, handEff, handEff);
  rig.slots.rightThumb.scale.set(handEff, handEff, handEff);
  rig.slots.rightThumbMid.scale.set(handEff, handEff, handEff);
}
