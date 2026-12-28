import * as THREE from 'three';
import { AnimationId, ArticulatedJointId, JointPoseOverrides } from '../types/character';
import { BASE_METRICS, HumanoidRig } from './skeleton';

interface BoneTargetPose {
  hipsPosX: number;
  hipsPosY: number;
  hipsPosZ: number;
  hipsRot: [number, number, number];
  spineRot: [number, number, number];
  chestRot: [number, number, number];
  upperChestRot: [number, number, number];
  neckRot: [number, number, number];
  headRot: [number, number, number];
  lShoulderRot: [number, number, number];
  rShoulderRot: [number, number, number];
  lUpperArmRot: [number, number, number];
  rUpperArmRot: [number, number, number];
  lLowerArmRot: [number, number, number];
  rLowerArmRot: [number, number, number];
  lHandRot: [number, number, number];
  rHandRot: [number, number, number];
  lFingersRot: [number, number, number];
  rFingersRot: [number, number, number];
  lFingersMidRot: [number, number, number];
  rFingersMidRot: [number, number, number];
  lFingersDistalRot: [number, number, number];
  rFingersDistalRot: [number, number, number];
  lThumbRot: [number, number, number];
  rThumbRot: [number, number, number];
  lThumbMidRot: [number, number, number];
  rThumbMidRot: [number, number, number];
  lUpperLegRot: [number, number, number];
  rUpperLegRot: [number, number, number];
  lLowerLegRot: [number, number, number];
  rLowerLegRot: [number, number, number];
  lFootRot: [number, number, number];
  rFootRot: [number, number, number];
  lToeRot: [number, number, number];
  rToeRot: [number, number, number];
  hairBackRot: [number, number, number];
  hairSideLRot: [number, number, number];
  hairSideRRot: [number, number, number];
}

function makeNeutralPose(baseHipsY: number): BoneTargetPose {
  return {
    hipsPosX: 0,
    hipsPosY: baseHipsY,
    hipsPosZ: 0,
    hipsRot: [0, 0, 0],
    spineRot: [0, 0, 0],
    chestRot: [0, 0, 0],
    upperChestRot: [0, 0, 0],
    neckRot: [0, 0, 0],
    headRot: [0, 0, 0],
    lShoulderRot: [0, 0, 0],
    rShoulderRot: [0, 0, 0],
    lUpperArmRot: [0, 0, BASE_METRICS.aPoseArmAngle],
    rUpperArmRot: [0, 0, -BASE_METRICS.aPoseArmAngle],
    lLowerArmRot: [0, 0, 0],
    rLowerArmRot: [0, 0, 0],
    lHandRot: [0, 0, 0],
    rHandRot: [0, 0, 0],
    lFingersRot: [0, 0, 0],
    rFingersRot: [0, 0, 0],
    lFingersMidRot: [0, 0, 0],
    rFingersMidRot: [0, 0, 0],
    lFingersDistalRot: [0, 0, 0],
    rFingersDistalRot: [0, 0, 0],
    lThumbRot: [0, 0, 0],
    rThumbRot: [0, 0, 0],
    lThumbMidRot: [0, 0, 0],
    rThumbMidRot: [0, 0, 0],
    lUpperLegRot: [0, 0, 0],
    rUpperLegRot: [0, 0, 0],
    lLowerLegRot: [0, 0, 0],
    rLowerLegRot: [0, 0, 0],
    lFootRot: [0, 0, 0],
    rFootRot: [0, 0, 0],
    lToeRot: [0, 0, 0],
    rToeRot: [0, 0, 0],
    hairBackRot: [0, 0, 0],
    hairSideLRot: [0, 0, 0],
    hairSideRRot: [0, 0, 0],
  };
}

function addOverride(
  base: [number, number, number],
  overrides: JointPoseOverrides | undefined,
  id: ArticulatedJointId,
): [number, number, number] {
  const o = overrides?.[id];
  if (!o) return base;
  return [base[0] + o[0], base[1] + o[1], base[2] + o[2]];
}

function dampVec3(
  euler: THREE.Euler,
  target: [number, number, number],
  lambda: number,
  dt: number,
) {
  euler.x = THREE.MathUtils.damp(euler.x, target[0], lambda, dt);
  euler.y = THREE.MathUtils.damp(euler.y, target[1], lambda, dt);
  euler.z = THREE.MathUtils.damp(euler.z, target[2], lambda, dt);
}

export function getArticulatedBone(rig: HumanoidRig, id: ArticulatedJointId): THREE.Bone {
  switch (id) {
    case 'Hips': return rig.hips;
    case 'Spine': return rig.spine;
    case 'Chest': return rig.chest;
    case 'UpperChest': return rig.upperChest;
    case 'Neck': return rig.neck;
    case 'Head': return rig.head;
    case 'LeftShoulder': return rig.leftShoulder;
    case 'LeftUpperArm': return rig.leftUpperArm;
    case 'LeftLowerArm': return rig.leftLowerArm;
    case 'LeftHand': return rig.leftHand;
    case 'LeftFingers': return rig.leftFingers;
    case 'LeftFingersMid': return rig.leftFingersMid;
    case 'LeftFingersDistal': return rig.leftFingersDistal;
    case 'LeftThumb': return rig.leftThumb;
    case 'LeftThumbMid': return rig.leftThumbMid;
    case 'RightShoulder': return rig.rightShoulder;
    case 'RightUpperArm': return rig.rightUpperArm;
    case 'RightLowerArm': return rig.rightLowerArm;
    case 'RightHand': return rig.rightHand;
    case 'RightFingers': return rig.rightFingers;
    case 'RightFingersMid': return rig.rightFingersMid;
    case 'RightFingersDistal': return rig.rightFingersDistal;
    case 'RightThumb': return rig.rightThumb;
    case 'RightThumbMid': return rig.rightThumbMid;
    case 'LeftUpperLeg': return rig.leftUpperLeg;
    case 'LeftLowerLeg': return rig.leftLowerLeg;
    case 'LeftFoot': return rig.leftFoot;
    case 'LeftToe': return rig.leftToe;
    case 'RightUpperLeg': return rig.rightUpperLeg;
    case 'RightLowerLeg': return rig.rightLowerLeg;
    case 'RightFoot': return rig.rightFoot;
    case 'RightToe': return rig.rightToe;
  }
}

function getTargetRotForJoint(p: BoneTargetPose, id: ArticulatedJointId): [number, number, number] {
  switch (id) {
    case 'Hips': return p.hipsRot;
    case 'Spine': return p.spineRot;
    case 'Chest': return p.chestRot;
    case 'UpperChest': return p.upperChestRot;
    case 'Neck': return p.neckRot;
    case 'Head': return p.headRot;
    case 'LeftShoulder': return p.lShoulderRot;
    case 'LeftUpperArm': return p.lUpperArmRot;
    case 'LeftLowerArm': return p.lLowerArmRot;
    case 'LeftHand': return p.lHandRot;
    case 'LeftFingers': return p.lFingersRot;
    case 'LeftFingersMid': return p.lFingersMidRot;
    case 'LeftFingersDistal': return p.lFingersDistalRot;
    case 'LeftThumb': return p.lThumbRot;
    case 'LeftThumbMid': return p.lThumbMidRot;
    case 'RightShoulder': return p.rShoulderRot;
    case 'RightUpperArm': return p.rUpperArmRot;
    case 'RightLowerArm': return p.rLowerArmRot;
    case 'RightHand': return p.rHandRot;
    case 'RightFingers': return p.rFingersRot;
    case 'RightFingersMid': return p.rFingersMidRot;
    case 'RightFingersDistal': return p.rFingersDistalRot;
    case 'RightThumb': return p.rThumbRot;
    case 'RightThumbMid': return p.rThumbMidRot;
    case 'LeftUpperLeg': return p.lUpperLegRot;
    case 'LeftLowerLeg': return p.lLowerLegRot;
    case 'LeftFoot': return p.lFootRot;
    case 'LeftToe': return p.lToeRot;
    case 'RightUpperLeg': return p.rUpperLegRot;
    case 'RightLowerLeg': return p.rLowerLegRot;
    case 'RightFoot': return p.rFootRot;
    case 'RightToe': return p.rToeRot;
  }
}

export function getBaseJointRotation(
  rig: HumanoidRig,
  animId: AnimationId,
  time: number,
  jointId: ArticulatedJointId,
): [number, number, number] {
  const p = computePoseTargets(rig, animId, time);
  const r = getTargetRotForJoint(p, jointId);
  return [r[0], r[1], r[2]];
}

function computePoseTargets(
  rig: HumanoidRig,
  animId: AnimationId,
  time: number,
): BoneTargetPose {
  const p = makeNeutralPose(rig.baseHipsY);
  const s = Math.sin;
  const c = Math.cos;

  if (animId === 'idle') {
    const breath = s(time * 2.1);
    const sway = s(time * 1.05);
    p.hipsPosY = rig.baseHipsY + breath * 0.004;
    p.hipsRot = [0, sway * 0.03, sway * 0.012];
    p.chestRot = [breath * 0.025, 0, -sway * 0.015];
    p.headRot = [-breath * 0.015, sway * 0.04, s(time * 0.7) * 0.025];
    p.lUpperArmRot = [0.02, 0, BASE_METRICS.aPoseArmAngle + breath * 0.022];
    p.rUpperArmRot = [0.02, 0, -BASE_METRICS.aPoseArmAngle - breath * 0.022];
    p.lLowerArmRot = [-0.08, 0, 0];
    p.rLowerArmRot = [-0.08, 0, 0];
    p.hairBackRot = [0.03 + breath * 0.02, 0, -sway * 0.028];
    p.hairSideLRot = [0.015, 0, -sway * 0.025];
    p.hairSideRRot = [0.015, 0, -sway * 0.025];
  } else if (animId === 'pose_a') {
    // Crisp reference Front A-Pose
    const breath = s(time * 1.8) * 0.5;
    p.hipsPosY = rig.baseHipsY + breath * 0.002;
    p.chestRot = [breath * 0.012, 0, 0];
    p.lUpperArmRot = [0, 0, BASE_METRICS.aPoseArmAngle];
    p.rUpperArmRot = [0, 0, -BASE_METRICS.aPoseArmAngle];
    p.hairBackRot = [0.02 + breath * 0.01, 0, 0];
  } else if (animId === 'pose_side_neutral') {
    // Reference Side View Pose: arms relaxed straight down by sides, hands clearly visible
    const breath = s(time * 1.8) * 0.5;
    p.hipsPosY = rig.baseHipsY + breath * 0.002;
    p.chestRot = [breath * 0.012, 0, 0];
    p.lUpperArmRot = [0.02, 0, 0.095];
    p.rUpperArmRot = [0.02, 0, -0.095];
    p.lLowerArmRot = [-0.05, 0, 0];
    p.rLowerArmRot = [-0.05, 0, 0];
    p.hairBackRot = [0.02 + breath * 0.01, 0, 0];
  } else if (animId === 'pose_t') {
    // Clean horizontal rigging T-Pose
    p.lUpperArmRot = [0, 0, Math.PI * 0.5];
    p.rUpperArmRot = [0, 0, -Math.PI * 0.5];
    p.hairBackRot = [0.02, 0, 0];
  } else if (animId === 'action_standby') {
    // Grounded confident hand-on-hip pose with natural finger curls
    const breath = s(time * 2.0);
    p.hipsPosY = rig.baseHipsY - 0.004 + breath * 0.003;
    p.hipsRot = [0.02, 0.14, 0.05];
    p.spineRot = [0, -0.06, -0.03];
    p.chestRot = [0.02 + breath * 0.015, -0.08, -0.03];
    p.headRot = [0.02, -0.10, -0.07];

    // Right hand resting cleanly on hip
    p.rUpperArmRot = [-0.14, 0.12, -0.78];
    p.rLowerArmRot = [-0.34, 0.24, 1.50];
    p.rHandRot = [0.04, 0, -0.44];
    p.rFingersRot = [0, 0, 0.34];
    p.rFingersMidRot = [0, 0, 0.26];
    p.rFingersDistalRot = [0, 0, 0.18];

    // Left arm relaxed gently outward
    p.lUpperArmRot = [0.06, 0, 0.42 + breath * 0.018];
    p.lLowerArmRot = [-0.12, 0, -0.06];
    p.lHandRot = [0.04, 0, 0.12];
    p.lFingersRot = [0, 0, -0.18];
    p.lFingersMidRot = [0, 0, -0.14];

    // Weight grounded firmly on right leg, left leg stepped subtly out
    p.rUpperLegRot = [-0.03, 0.05, -0.04];
    p.rLowerLegRot = [0.05, 0, 0];
    p.rFootRot = [-0.02, 0, 0.04];
    p.lUpperLegRot = [-0.07, -0.08, 0.14];
    p.lLowerLegRot = [0.09, 0, -0.05];
    p.lFootRot = [-0.02, 0, -0.08];

    p.hairBackRot = [0.04 + breath * 0.016, 0.04, 0.05];
    p.hairSideLRot = [0.02, 0, 0.04];
    p.hairSideRRot = [0.02, 0, 0.05];
  } else if (animId === 'pose_cute_tilt') {
    // Sweet anime doll pose: gentle head tilt, hands softly clasped clear of torso
    const breath = s(time * 2.0) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.004 + breath * 0.003;
    p.hipsRot = [0.02, -0.06, -0.03];
    p.chestRot = [0.02 + breath * 0.014, 0.06, 0.04];
    p.headRot = [0.04, -0.06, 0.16];

    p.lUpperArmRot = [-0.36, 0.12, 0.24];
    p.rUpperArmRot = [-0.36, -0.12, -0.24];
    p.lLowerArmRot = [-0.72, 0, -0.34];
    p.rLowerArmRot = [-0.72, 0, 0.34];
    p.lHandRot = [0.06, 0.14, -0.18];
    p.rHandRot = [0.06, -0.14, 0.18];
    p.lFingersRot = [0, 0, -0.26];
    p.lFingersMidRot = [0, 0, -0.20];
    p.rFingersRot = [0, 0, 0.26];
    p.rFingersMidRot = [0, 0, 0.20];

    p.lUpperLegRot = [-0.04, -0.06, 0.04];
    p.rUpperLegRot = [-0.04, 0.06, -0.04];
    p.lLowerLegRot = [0.07, 0, 0];
    p.rLowerLegRot = [0.07, 0, 0];
    p.lFootRot = [-0.03, 0, -0.04];
    p.rFootRot = [-0.03, 0, 0.04];

    p.hairBackRot = [0.04 + breath * 0.014, 0, -0.10];
    p.hairSideLRot = [0.02, 0, -0.08];
    p.hairSideRRot = [0.02, 0, -0.08];
  } else if (animId === 'pose_hands_behind') {
    // Charming lean with forearms cleanly folded behind the lower back (zero hip clipping)
    const breath = s(time * 1.9) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.003 + breath * 0.002;
    p.hipsRot = [0.03, 0.05, 0.02];
    p.spineRot = [0.08, -0.04, 0];
    p.chestRot = [0.06 + breath * 0.014, -0.04, -0.02];
    p.headRot = [-0.11, 0.08, -0.10];

    p.lUpperArmRot = [0.44, -0.20, 0.34];
    p.rUpperArmRot = [0.44, 0.20, -0.34];
    p.lLowerArmRot = [0.10, 0, -0.94];
    p.rLowerArmRot = [0.10, 0, 0.94];
    p.lHandRot = [0.05, -0.12, -0.14];
    p.rHandRot = [0.05, 0.12, 0.14];
    p.lFingersRot = [0, 0, -0.28];
    p.rFingersRot = [0, 0, 0.28];

    p.lUpperLegRot = [-0.03, -0.04, 0.04];
    p.rUpperLegRot = [0.03, 0.05, -0.04];
    p.lLowerLegRot = [0.05, 0, 0];
    p.rLowerLegRot = [0.02, 0, 0];
    p.lFootRot = [-0.02, 0, -0.04];
    p.rFootRot = [-0.03, 0, 0.04];

    p.hairBackRot = [0.12 + breath * 0.015, 0, 0.06];
    p.hairSideLRot = [0.06, 0, 0.04];
    p.hairSideRRot = [0.06, 0, 0.04];
  } else if (animId === 'pose_model') {
    // Grounded editorial runway contrapposto pose highlighting hip S-curve
    const breath = s(time * 1.9) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.005 + breath * 0.003;
    p.hipsRot = [0.02, -0.22, -0.07];
    p.spineRot = [0, 0.10, 0.05];
    p.chestRot = [0.01 + breath * 0.014, 0.12, 0.04];
    p.headRot = [0.02, 0.14, -0.05];

    // Left hand resting confidently on hip
    p.lUpperArmRot = [-0.12, -0.10, 0.76];
    p.lLowerArmRot = [-0.32, -0.22, -1.48];
    p.lHandRot = [0.04, 0, 0.42];
    p.lFingersRot = [0, 0, -0.34];
    p.lFingersMidRot = [0, 0, -0.24];

    // Right arm gliding down gracefully
    p.rUpperArmRot = [0.08, 0, -0.24];
    p.rLowerArmRot = [-0.14, 0, 0.06];
    p.rHandRot = [0.06, 0, -0.10];
    p.rFingersRot = [0, 0, 0.20];
    p.rFingersMidRot = [0, 0, 0.16];

    // Contrapposto legs grounded flush on Y = 0
    p.lUpperLegRot = [0.02, -0.06, 0.05];
    p.lLowerLegRot = [0.04, 0, 0];
    p.lFootRot = [-0.04, 0, -0.04];
    p.rUpperLegRot = [-0.22, 0.14, -0.06];
    p.rLowerLegRot = [0.28, 0, 0];
    p.rFootRot = [-0.06, 0, 0.04];

    p.hairBackRot = [0.05 + breath * 0.014, -0.06, 0.04];
    p.hairSideLRot = [0.02, 0, 0.03];
    p.hairSideRRot = [0.02, 0, 0.03];
  } else if (animId === 'pose_cheerful') {
    // Cheerful grounded greeting pose with raised arm and playful leg lift
    const breath = s(time * 2.2) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.002 + breath * 0.003;
    p.hipsRot = [0.02, -0.10, 0.04];
    p.chestRot = [0.01 + breath * 0.015, 0.08, -0.05];
    p.headRot = [0.02, 0.06, 0.14];

    // Left arm raised cheerfully in a natural V-bend with open palm facing forward
    p.lUpperArmRot = [-0.20, 0.10, 1.18];
    p.lLowerArmRot = [-0.12, 0, 1.48];
    p.lHandRot = [0, 1.40, 0.06];

    p.rUpperArmRot = [0.06, 0, -0.46];
    p.rLowerArmRot = [-0.36, 0, 0.22];
    p.rFingersRot = [0, 0, 0.30];
    p.rFingersMidRot = [0, 0, 0.22];

    p.rUpperLegRot = [-0.02, 0.04, -0.03];
    p.rFootRot = [0.02, 0, 0.03];
    p.lUpperLegRot = [0.06, -0.06, 0.12];
    p.lLowerLegRot = [0.68, 0, 0];
    p.lFootRot = [0.26, 0, 0];

    p.hairBackRot = [0.08 + breath * 0.018, -0.05, -0.10];
    p.hairSideLRot = [0.03, 0, -0.08];
    p.hairSideRRot = [0.03, 0, -0.08];
  } else if (animId === 'pose_shy') {
    // Coy / shy grounded stance with hands lifted softly near chest
    const breath = s(time * 1.9) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.005 + breath * 0.003;
    p.hipsRot = [0.02, 0.08, -0.02];
    p.chestRot = [0.04 + breath * 0.014, -0.06, 0.02];
    p.headRot = [0.11, -0.10, 0.11];

    p.lShoulderRot = [0, 0.08, 0];
    p.rShoulderRot = [0, -0.08, 0];
    p.lUpperArmRot = [-0.30, 0, 0.22];
    p.rUpperArmRot = [-0.30, 0, -0.22];
    p.lLowerArmRot = [-1.14, 0, -0.24];
    p.rLowerArmRot = [-1.14, 0, 0.24];
    p.lHandRot = [0.22, 0, -0.14];
    p.rHandRot = [0.22, 0, 0.14];
    p.lFingersRot = [0, 0, -0.34];
    p.lFingersMidRot = [0, 0, -0.26];
    p.rFingersRot = [0, 0, 0.34];
    p.rFingersMidRot = [0, 0, 0.26];

    p.lUpperLegRot = [-0.04, -0.12, 0.03];
    p.rUpperLegRot = [-0.04, 0.12, -0.03];
    p.lLowerLegRot = [0.09, 0, 0];
    p.rLowerLegRot = [0.09, 0, 0];
    p.lFootRot = [-0.04, 0, -0.02];
    p.rFootRot = [-0.04, 0, 0.02];

    p.hairBackRot = [0.07 + breath * 0.014, 0, -0.07];
    p.hairSideLRot = [0.04, 0, -0.06];
    p.hairSideRRot = [0.04, 0, -0.06];
  } else if (animId === 'pose_curtsy') {
    // Graceful grounded curtsy pose (fixed 4cm floor sink)
    const breath = s(time * 1.8) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.032 + breath * 0.002;
    p.hipsRot = [0.06, 0.10, 0.02];
    p.spineRot = [0.08, -0.05, 0];
    p.chestRot = [0.08 + breath * 0.014, -0.05, -0.02];
    p.headRot = [-0.10, 0.06, -0.08];

    p.lUpperArmRot = [-0.14, 0, 0.56];
    p.rUpperArmRot = [-0.14, 0, -0.56];
    p.lLowerArmRot = [-0.46, 0, -0.18];
    p.rLowerArmRot = [-0.46, 0, 0.18];
    p.lHandRot = [0.08, 0, 0.22];
    p.rHandRot = [0.08, 0, -0.22];
    p.lFingersRot = [0, 0, -0.22];
    p.rFingersRot = [0, 0, 0.22];

    p.lUpperLegRot = [-0.34, 0.08, 0.06];
    p.lLowerLegRot = [0.56, 0, 0];
    p.lFootRot = [-0.20, 0, 0];

    p.rUpperLegRot = [0.20, -0.14, 0.10];
    p.rLowerLegRot = [0.46, 0, 0];
    p.rFootRot = [0.16, 0, 0];

    p.hairBackRot = [0.14 + breath * 0.015, 0.04, 0.05];
    p.hairSideLRot = [0.06, 0, 0.04];
    p.hairSideRRot = [0.06, 0, 0.04];
  } else if (animId === 'walking') {
    const w = time * 4.6;
    const sw = s(w);
    const bounce = Math.abs(c(w));
    p.hipsPosY = rig.baseHipsY - 0.028 + bounce * 0.028;
    p.hipsRot = [0.04, sw * 0.11, sw * 0.04];
    p.spineRot = [0.03, -sw * 0.08, -sw * 0.03];
    p.chestRot = [0.03, -sw * 0.08, 0];
    p.headRot = [-0.04, sw * 0.04, 0];

    // Arms swing opposite to legs
    p.lUpperArmRot = [-sw * 0.48, 0, 0.20];
    p.rUpperArmRot = [sw * 0.48, 0, -0.20];
    p.lLowerArmRot = [-0.22 - Math.max(0, sw) * 0.25, 0, 0];
    p.rLowerArmRot = [-0.22 - Math.max(0, -sw) * 0.25, 0, 0];

    // Natural leg stride + knee flex
    p.lUpperLegRot = [sw * 0.50, 0, 0.02];
    p.rUpperLegRot = [-sw * 0.50, 0, -0.02];
    p.lLowerLegRot = [Math.max(0, -c(w)) * 0.68 + 0.05, 0, 0];
    p.rLowerLegRot = [Math.max(0, c(w)) * 0.68 + 0.05, 0, 0];
    p.lFootRot = [-sw * 0.16, 0, 0];
    p.rFootRot = [sw * 0.16, 0, 0];

    p.hairBackRot = [0.16 + bounce * 0.09, -sw * 0.08, -sw * 0.08];
    p.hairSideLRot = [0.06 + bounce * 0.05, 0, -sw * 0.05];
    p.hairSideRRot = [0.06 + bounce * 0.05, 0, -sw * 0.05];
  } else if (animId === 'running') {
    const r = time * 8.2;
    const sw = s(r);
    const bounce = Math.abs(c(r));
    p.hipsPosY = rig.baseHipsY - 0.065 + bounce * 0.075;
    p.hipsRot = [0.18, sw * 0.16, sw * 0.05];
    p.spineRot = [0.12, -sw * 0.14, 0];
    p.chestRot = [0.10, -sw * 0.12, 0];
    p.headRot = [-0.22, sw * 0.06, 0];

    p.lUpperArmRot = [-sw * 0.85, 0, 0.24];
    p.rUpperArmRot = [sw * 0.85, 0, -0.24];
    p.lLowerArmRot = [-1.15, 0, 0];
    p.rLowerArmRot = [-1.15, 0, 0];

    p.lUpperLegRot = [sw * 0.88 - 0.12, 0, 0.02];
    p.rUpperLegRot = [-sw * 0.88 - 0.12, 0, -0.02];
    p.lLowerLegRot = [Math.max(0, -c(r) + 0.25) * 1.15, 0, 0];
    p.rLowerLegRot = [Math.max(0, c(r) + 0.25) * 1.15, 0, 0];
    p.lFootRot = [-0.22, 0, 0];
    p.rFootRot = [-0.22, 0, 0];

    p.hairBackRot = [0.42 + bounce * 0.18, -sw * 0.12, -sw * 0.10];
    p.hairSideLRot = [0.18 + bounce * 0.10, 0, -sw * 0.08];
    p.hairSideRRot = [0.18 + bounce * 0.10, 0, -sw * 0.08];
  } else if (animId === 'crouching' || animId === 'crouch_walking') {
    const isWalk = animId === 'crouch_walking';
    const breath = s(time * 2.0);
    const w = time * 4.4;
    const sw = isWalk ? s(w) : 0;
    const bob = isWalk ? Math.abs(c(w)) * 0.022 : breath * 0.004;

    p.hipsPosY = rig.baseHipsY - 0.328 + bob;
    p.hipsPosZ = isWalk ? 0.02 : 0;
    p.hipsRot = [0.06, sw * 0.08, sw * 0.03];
    p.spineRot = [0.22, -sw * 0.05, 0];
    p.chestRot = [0.16 + breath * 0.015, -sw * 0.05, 0];
    p.neckRot = [-0.14, 0, 0];
    p.headRot = [-0.22, sw * 0.04, 0];

    p.lUpperArmRot = [-0.42 - sw * 0.20, 0.12, 0.26];
    p.rUpperArmRot = [-0.42 + sw * 0.20, -0.12, -0.26];
    p.lLowerArmRot = [-0.72, 0, -0.18];
    p.rLowerArmRot = [-0.72, 0, 0.18];
    p.lFingersRot = [0, 0, -0.24];
    p.rFingersRot = [0, 0, 0.24];

    p.lUpperLegRot = [-1.20 + sw * 0.26, -0.16, 0.15];
    p.rUpperLegRot = [-1.20 - sw * 0.26, 0.16, -0.15];
    p.lLowerLegRot = [1.84 - Math.max(0, sw) * 0.24, 0, 0];
    p.rLowerLegRot = [1.84 - Math.max(0, -sw) * 0.24, 0, 0];
    p.lFootRot = [-0.52 + sw * 0.12, 0, -0.08];
    p.rFootRot = [-0.52 - sw * 0.12, 0, 0.08];
    p.lToeRot = [-0.10, 0, 0];
    p.rToeRot = [-0.10, 0, 0];

    p.hairBackRot = [0.14 + bob * 1.2, -sw * 0.06, -sw * 0.05];
    p.hairSideLRot = [0.06, 0, -sw * 0.04];
    p.hairSideRRot = [0.06, 0, -sw * 0.04];
  } else if (animId === 'sitting_floor') {
    const breath = s(time * 1.85);
    p.hipsPosY = rig.baseHipsY - 0.695 + breath * 0.002;
    p.hipsRot = [-0.08, 0, 0];
    p.spineRot = [0.08, 0, 0];
    p.chestRot = [0.05 + breath * 0.015, 0, 0];
    p.headRot = [0.02, s(time * 0.6) * 0.07, s(time * 0.45) * 0.03];

    p.lUpperArmRot = [-0.20, 0.08, 0.34];
    p.rUpperArmRot = [-0.20, -0.08, -0.34];
    p.lLowerArmRot = [-0.46, 0, -0.14];
    p.rLowerArmRot = [-0.46, 0, 0.14];
    p.lFingersRot = [0, 0, -0.18];
    p.rFingersRot = [0, 0, 0.18];

    p.lUpperLegRot = [-1.48, -0.22, 0.18];
    p.rUpperLegRot = [-1.48, 0.22, -0.18];
    p.lLowerLegRot = [0.34, 0, 0];
    p.rLowerLegRot = [0.34, 0, 0];
    p.lFootRot = [0.22, 0, -0.06];
    p.rFootRot = [0.22, 0, 0.06];

    p.hairBackRot = [0.06 + breath * 0.014, 0, 0];
    p.hairSideLRot = [0.02, 0, 0];
    p.hairSideRRot = [0.02, 0, 0];
  } else if (animId === 'jumping') {
    const cycle = (time * 1.35) % 1;
    if (cycle < 0.22) {
      // Crouch anticipation
      const k = Math.sin((cycle / 0.22) * Math.PI * 0.5);
      p.hipsPosY = rig.baseHipsY - k * 0.16;
      p.spineRot = [k * 0.22, 0, 0];
      p.lUpperArmRot = [k * 0.55, 0, 0.35];
      p.rUpperArmRot = [k * 0.55, 0, -0.35];
      p.lUpperLegRot = [-k * 0.65, 0, 0.04];
      p.rUpperLegRot = [-k * 0.65, 0, -0.04];
      p.lLowerLegRot = [k * 1.15, 0, 0];
      p.rLowerLegRot = [k * 1.15, 0, 0];
      p.lFootRot = [-k * 0.45, 0, 0];
      p.rFootRot = [-k * 0.45, 0, 0];
      p.hairBackRot = [0.12, 0, 0];
    } else if (cycle < 0.78) {
      // Airborne leap arc
      const airT = (cycle - 0.22) / 0.56;
      const height = Math.sin(airT * Math.PI);
      p.hipsPosY = rig.baseHipsY + height * 0.34;
      p.spineRot = [-height * 0.08, 0, 0];
      p.lUpperArmRot = [-height * 0.35, 0, 0.4 + height * 1.45];
      p.rUpperArmRot = [-height * 0.35, 0, -0.4 - height * 1.45];
      p.lLowerArmRot = [-height * 0.45, 0, 0];
      p.rLowerArmRot = [-height * 0.45, 0, 0];
      p.lUpperLegRot = [-height * 0.55, 0, 0.06];
      p.rUpperLegRot = [-height * 0.32, 0, -0.06];
      p.lLowerLegRot = [height * 0.95, 0, 0];
      p.rLowerLegRot = [height * 0.65, 0, 0];
      p.lFootRot = [height * 0.35, 0, 0];
      p.rFootRot = [height * 0.35, 0, 0];
      p.hairBackRot = [0.35 + (airT > 0.5 ? 0.35 : 0.05), 0, 0];
      p.hairSideLRot = [0.15, 0, 0.16 * height];
      p.hairSideRRot = [0.15, 0, -0.16 * height];
    } else {
      // Soft landing recovery
      const landT = (cycle - 0.78) / 0.22;
      const k = Math.sin(landT * Math.PI);
      p.hipsPosY = rig.baseHipsY - k * 0.10;
      p.lUpperLegRot = [-k * 0.42, 0, 0.03];
      p.rUpperLegRot = [-k * 0.42, 0, -0.03];
      p.lLowerLegRot = [k * 0.78, 0, 0];
      p.rLowerLegRot = [k * 0.78, 0, 0];
      p.hairBackRot = [0.22 * k, 0, 0];
    }
  } else if (animId === 'waving') {
    const w = s(time * 7.5);
    const breath = s(time * 2.2);
    p.hipsPosY = rig.baseHipsY + breath * 0.005;
    p.hipsRot = [0, -0.08, 0.02];
    p.chestRot = [0, 0.08, -0.04];
    p.headRot = [0.02, 0.06, 0.10 + w * 0.03];

    // Left arm raised in a natural V-shape (elbow down-out, forearm up, palm facing forward waving side-to-side)
    p.lUpperArmRot = [-0.20, 0.08, 1.06 + w * 0.04];
    p.lLowerArmRot = [-0.10, 0, 1.62 + w * 0.34];
    p.lHandRot = [w * 0.10, 1.42, 0.05];

    // Right arm resting softly
    p.rUpperArmRot = [0.06, 0, -0.32];
    p.rLowerArmRot = [-0.28, 0, 0.22];

    p.hairBackRot = [0.06, 0, -0.08 - w * 0.03];
    p.hairSideLRot = [0.02, 0, -0.06];
    p.hairSideRRot = [0.02, 0, -0.05];
  } else if (animId === 'dancing') {
    const b = time * 5.2;
    const groove = s(b);
    const doubleB = s(b * 2);
    p.hipsPosY = rig.baseHipsY - 0.03 + Math.abs(doubleB) * 0.032;
    p.hipsRot = [0.04, groove * 0.24, groove * 0.12];
    p.spineRot = [doubleB * 0.05, -groove * 0.16, -groove * 0.08];
    p.chestRot = [0.03, groove * 0.14, -groove * 0.06];
    p.headRot = [doubleB * 0.06, -groove * 0.12, groove * 0.12];

    p.lUpperArmRot = [-0.55 + groove * 0.45, 0.2, 1.05 + doubleB * 0.35];
    p.rUpperArmRot = [-0.55 - groove * 0.45, -0.2, -1.05 - doubleB * 0.35];
    p.lLowerArmRot = [-0.95 - groove * 0.35, 0, 0.25];
    p.rLowerArmRot = [-0.95 + groove * 0.35, 0, -0.25];

    p.lUpperLegRot = [-0.18 + Math.max(0, groove) * 0.28, 0, 0.12];
    p.rUpperLegRot = [-0.18 + Math.max(0, -groove) * 0.28, 0, -0.12];
    p.lLowerLegRot = [0.22 + Math.max(0, -groove) * 0.32, 0, 0];
    p.rLowerLegRot = [0.22 + Math.max(0, groove) * 0.32, 0, 0];

    p.hairBackRot = [0.18 + Math.abs(doubleB) * 0.14, -groove * 0.18, -groove * 0.22];
    p.hairSideLRot = [0.08, 0, -groove * 0.18];
    p.hairSideRRot = [0.08, 0, -groove * 0.18];
  } else if (animId === 'sitting') {
    const breath = s(time * 1.9);
    p.hipsPosY = rig.baseHipsY - 0.328;
    p.hipsPosZ = -0.05;
    p.hipsRot = [-0.08, 0, 0];
    p.spineRot = [0.06, 0, 0];
    p.chestRot = [0.04 + breath * 0.02, 0, 0];
    p.headRot = [0.02, s(time * 0.7) * 0.08, s(time * 0.5) * 0.03];

    // Hands resting gently on thighs
    p.lUpperArmRot = [-0.26, 0, 0.22];
    p.rUpperArmRot = [-0.26, 0, -0.22];
    p.lLowerArmRot = [-0.62, 0, -0.18];
    p.rLowerArmRot = [-0.62, 0, 0.18];

    // Bent seated legs
    p.lUpperLegRot = [-1.42, -0.06, 0.06];
    p.rUpperLegRot = [-1.42, 0.06, -0.06];
    p.lLowerLegRot = [1.46, 0, 0];
    p.rLowerLegRot = [1.46, 0, 0];
    p.lFootRot = [0.08, 0, 0];
    p.rFootRot = [0.08, 0, 0];

    p.hairBackRot = [0.08 + breath * 0.015, 0, 0];
    p.hairSideLRot = [0.02, 0, 0];
    p.hairSideRRot = [0.02, 0, 0];
  } else if (animId === 'kungfu_combo') {
    // 5-move Wushu Kung Fu routine (8.2s smooth looping choreography):
    // 1) Salute & Horse Stance -> 2) Rapid Alternating Punches -> 3) High Front Snap Kick -> 4) Crane Balance -> 5) Bow Stance Double Palm Strike
    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const cycle = (time / 8.2) % 1;

    if (cycle < 0.18) {
      // Move 1: Martial Salute (Baoquan) -> drop into low Horse Stance (Mabu) with chambered fists
      const u = cycle / 0.18;
      const drop = smoothstep(0.42, 0.92, u);
      const salute = 1 - drop;

      p.hipsPosY = rig.baseHipsY - 0.02 - drop * 0.17;
      p.hipsRot = [0.04 + drop * 0.06, 0, 0];
      p.spineRot = [0.03 + drop * 0.05, 0, 0];
      p.chestRot = [0.02 + drop * 0.04, 0, 0];
      p.headRot = [-0.04 - drop * 0.06, 0, 0];

      // Salute hands meet at chest, then snap back to waist chambers
      p.lUpperArmRot = [-0.62 * salute + 0.44 * drop, 0.12 * salute, 0.36 * salute + 0.24 * drop];
      p.rUpperArmRot = [-0.62 * salute + 0.44 * drop, -0.12 * salute, -0.36 * salute - 0.24 * drop];
      p.lLowerArmRot = [-1.42 * salute - 1.56 * drop, 0, -0.82 * salute - 0.18 * drop];
      p.rLowerArmRot = [-1.42 * salute - 1.56 * drop, 0, 0.82 * salute + 0.18 * drop];
      p.lHandRot = [0, 0.35 * salute, -0.25 * salute];
      p.rHandRot = [0, -0.35 * salute, 0.25 * salute];

      // Legs widen smoothly into grounded Horse Stance
      p.lUpperLegRot = [-0.10 - drop * 0.68, drop * 0.30, 0.06 + drop * 0.36];
      p.rUpperLegRot = [-0.10 - drop * 0.68, -drop * 0.30, -0.06 - drop * 0.36];
      p.lLowerLegRot = [0.16 + drop * 1.12, 0, 0];
      p.rLowerLegRot = [0.16 + drop * 1.12, 0, 0];
      p.lFootRot = [-0.06 - drop * 0.38, 0, -drop * 0.16];
      p.rFootRot = [-0.06 - drop * 0.38, 0, drop * 0.16];

      p.hairBackRot = [0.10 + drop * 0.16, 0, 0];
      p.hairSideLRot = [0.04 + drop * 0.06, 0, 0.05 * drop];
      p.hairSideRRot = [0.04 + drop * 0.06, 0, -0.05 * drop];
    } else if (cycle < 0.44) {
      // Move 2: 4 Rapid Alternating Straight Punches (Lianhuan Quan) from low Horse Stance
      const u = (cycle - 0.18) / 0.26;
      const strikeIdx = Math.floor(u * 4);
      const local = (u * 4) % 1;
      const isRightPunch = strikeIdx % 2 === 0;
      // Snappy extend & hold with slight recoil
      const punchAmt =
        local < 0.32
          ? smoothstep(0, 0.32, local)
          : local < 0.72
            ? 1.0
            : 1.0 - smoothstep(0.72, 1.0, local);
      const dir = isRightPunch ? 1 : -1; // +1 = right punch (twist hips +Y), -1 = left punch (twist hips -Y)

      p.hipsPosY = rig.baseHipsY - 0.19 + (1 - punchAmt) * 0.025;
      p.hipsPosZ = punchAmt * 0.03;
      p.hipsRot = [0.08, dir * punchAmt * 0.28, -dir * punchAmt * 0.04];
      p.spineRot = [0.06, dir * punchAmt * 0.18, 0];
      p.chestRot = [0.05, dir * punchAmt * 0.22, 0];
      p.headRot = [-0.08, -dir * punchAmt * 0.56, 0];

      const rExt = isRightPunch ? punchAmt : 0;
      const lExt = !isRightPunch ? punchAmt : 0;

      // Extended arm punches straight forward (-1.54 X); opposite arm chambers tight by ribs (+0.48 X)
      p.rUpperArmRot = [0.48 * (1 - rExt) - 1.54 * rExt, -0.14 * rExt, -0.24 * (1 - rExt) - 0.08 * rExt];
      p.rLowerArmRot = [-1.58 * (1 - rExt) - 0.08 * rExt, 0, 0.18 * (1 - rExt) + 0.06 * rExt];
      p.rHandRot = [0, -0.65 * rExt, 0];

      p.lUpperArmRot = [0.48 * (1 - lExt) - 1.54 * lExt, 0.14 * lExt, 0.24 * (1 - lExt) + 0.08 * lExt];
      p.lLowerArmRot = [-1.58 * (1 - lExt) - 0.08 * lExt, 0, -0.18 * (1 - lExt) - 0.06 * lExt];
      p.lHandRot = [0, 0.65 * lExt, 0];

      // Rooted wide Horse Stance legs absorb recoil
      p.lUpperLegRot = [-0.76, 0.30, 0.40];
      p.rUpperLegRot = [-0.76, -0.30, -0.40];
      p.lLowerLegRot = [1.26, 0, 0];
      p.rLowerLegRot = [1.26, 0, 0];
      p.lFootRot = [-0.42, 0, -0.16];
      p.rFootRot = [-0.42, 0, 0.16];

      p.hairBackRot = [0.22 + punchAmt * 0.10, -dir * punchAmt * 0.26, -dir * punchAmt * 0.14];
      p.hairSideLRot = [0.08, 0, -dir * punchAmt * 0.14];
      p.hairSideRRot = [0.08, 0, -dir * punchAmt * 0.14];
    } else if (cycle < 0.64) {
      // Move 3: Explosive High Front Snap Kick (Right Leg) with weight shifted onto Left Leg
      const u = (cycle - 0.44) / 0.20;
      const shift = smoothstep(0.0, 0.22, u) * (1 - smoothstep(0.84, 1.0, u));
      const chamber = smoothstep(0.10, 0.34, u) * (1 - smoothstep(0.76, 0.96, u));
      const snap = smoothstep(0.32, 0.48, u) * (1 - smoothstep(0.66, 0.82, u));

      p.hipsPosX = 0.058 * shift;
      p.hipsPosY = rig.baseHipsY - 0.05 * shift + snap * 0.03;
      p.hipsPosZ = snap * 0.04;
      p.hipsRot = [-0.14 * snap, 0.34 * shift, -0.10 * snap];
      p.spineRot = [-0.08 * snap, -0.10 * shift, 0.06 * snap];
      p.chestRot = [-0.06 * snap, -0.14 * shift, 0.04 * snap];
      p.headRot = [0.14 * snap, -0.12 * shift, 0];

      // Left arm guards high; right arm sweeps out-back for counter-balance
      p.lUpperArmRot = [-0.95 * shift, 0.18 * shift, 0.42 * shift + 0.20];
      p.lLowerArmRot = [-1.42 * shift, 0, -0.58 * shift];
      p.rUpperArmRot = [0.35 * snap - 0.45 * (shift - snap), -0.20 * shift, -0.85 * snap - 0.32];
      p.rLowerArmRot = [-0.55 * snap - 1.25 * (shift - snap), 0, 0.20 * shift];

      // Supporting left leg planted firmly
      p.lUpperLegRot = [-0.18 * shift, 0.12 * shift, 0.05 * shift];
      p.lLowerLegRot = [0.24 * shift, 0, 0];
      p.lFootRot = [-0.06 * shift, 0, 0];

      // Kicking right leg: high knee chamber -> full straight high kick -> re-chamber
      p.rUpperLegRot = [-1.32 * chamber - 0.56 * snap, -0.06 * shift, -0.12 * snap];
      p.rLowerLegRot = [1.48 * chamber * (1 - snap * 0.94), 0, 0];
      p.rFootRot = [0.58 * snap + 0.24 * chamber, 0, 0];

      p.hairBackRot = [0.32 * snap + 0.12, -0.22 * shift, 0.16 * snap];
      p.hairSideLRot = [0.12 * snap, 0, 0.12 * snap];
      p.hairSideRRot = [0.12 * snap, 0, 0.12 * snap];
    } else if (cycle < 0.82) {
      // Move 4: White Crane Spreads Wings (Bai He Liang Chi) — balanced one-leg Crane stance
      const u = (cycle - 0.64) / 0.18;
      const crane = smoothstep(0.0, 0.34, u) * (1 - smoothstep(0.80, 1.0, u));
      const floatBreath = s(u * Math.PI * 2) * 0.04 * crane;

      p.hipsPosX = -0.058 * crane;
      p.hipsPosY = rig.baseHipsY - 0.06 * crane + floatBreath * 0.25;
      p.hipsRot = [0.03 * crane, -0.26 * crane, 0.05 * crane];
      p.spineRot = [0.02, 0.14 * crane, -0.04 * crane];
      p.chestRot = [-0.04 * crane, 0.16 * crane, -0.04 * crane];
      p.headRot = [0.02, -0.04 * crane, 0.04 * crane];

      // Right wing sweeps gracefully high overhead; left wing guards low-forward
      p.rUpperArmRot = [-0.45 * crane, -0.15 * crane, -2.18 * crane - floatBreath];
      p.rLowerArmRot = [-0.62 * crane, 0, 0.72 * crane];
      p.rHandRot = [0.35 * crane, 0, -0.45 * crane];

      p.lUpperArmRot = [-0.68 * crane, 0.18 * crane, 0.72 * crane + floatBreath];
      p.lLowerArmRot = [-0.52 * crane, 0, -0.44 * crane];
      p.lHandRot = [-0.30 * crane, 0.40 * crane, 0.30 * crane];

      // Right leg rooted softly; left knee lifted high with toes gracefully pointed down
      p.rUpperLegRot = [-0.20 * crane, -0.08 * crane, -0.04 * crane];
      p.rLowerLegRot = [0.28 * crane, 0, 0];
      p.rFootRot = [-0.08 * crane, 0, 0];

      p.lUpperLegRot = [-1.42 * crane, 0.22 * crane, 0.24 * crane];
      p.lLowerLegRot = [1.58 * crane, 0, 0];
      p.lFootRot = [0.55 * crane, 0, 0];

      p.hairBackRot = [0.14 * crane, 0.14 * crane, -0.10 * crane];
      p.hairSideLRot = [0.06 * crane, 0, -0.08 * crane];
      p.hairSideRRot = [0.06 * crane, 0, -0.08 * crane];
    } else {
      // Move 5: Bow Stance Double Palm Strike (Gongbu Shuang Tui Zhang) -> return to ready
      const u = (cycle - 0.82) / 0.18;
      const stance = smoothstep(0.0, 0.30, u) * (1 - smoothstep(0.80, 1.0, u));
      const thrust = smoothstep(0.26, 0.50, u) * (1 - smoothstep(0.76, 0.96, u));

      p.hipsPosY = rig.baseHipsY - 0.17 * stance;
      p.hipsPosZ = 0.08 * thrust;
      p.hipsRot = [0.12 * stance + 0.08 * thrust, -0.22 * stance, 0];
      p.spineRot = [0.10 * thrust, 0.14 * stance, 0];
      p.chestRot = [0.08 * thrust, 0.14 * stance, 0];
      p.headRot = [-0.18 * thrust, -0.06 * stance, 0];

      // Chamber both palms at ribs -> explosive double palm push forward
      p.lUpperArmRot = [0.42 * stance * (1 - thrust) - 1.46 * thrust, 0.12 * thrust, 0.28 * stance - 0.06 * thrust];
      p.rUpperArmRot = [0.42 * stance * (1 - thrust) - 1.46 * thrust, -0.12 * thrust, -0.28 * stance + 0.06 * thrust];
      p.lLowerArmRot = [-1.52 * stance * (1 - thrust) - 0.12 * thrust, 0, -0.18 * stance];
      p.rLowerArmRot = [-1.52 * stance * (1 - thrust) - 0.12 * thrust, 0, 0.18 * stance];
      p.lHandRot = [-0.95 * thrust, 0.25 * thrust, 0];
      p.rHandRot = [-0.95 * thrust, -0.25 * thrust, 0];

      // Deep Forward Bow Stance: left leg lunged forward, right leg braced long behind
      p.lUpperLegRot = [-0.92 * stance, 0.14 * stance, 0.18 * stance];
      p.lLowerLegRot = [1.18 * stance, 0, 0];
      p.lFootRot = [-0.26 * stance, 0, 0];

      p.rUpperLegRot = [0.58 * stance, -0.22 * stance, -0.18 * stance];
      p.rLowerLegRot = [0.14 * stance, 0, 0];
      p.rFootRot = [-0.46 * stance, 0, 0];

      p.hairBackRot = [0.34 * thrust + 0.12 * stance, 0, 0];
      p.hairSideLRot = [0.14 * thrust, 0, 0];
      p.hairSideRRot = [0.14 * thrust, 0, 0];
    }
  } else if (animId === 'kungfu_punches') {
    // Rapid Shaolin / Wing Chun Chain Punches (Lianhuan Quan) in grounded martial stance
    const beat = time * 4.4;
    const raw = s(beat);
    // Sharpen sinusoidal punch wave so strikes snap forward and hold briefly
    const snapWave = Math.sign(raw) * Math.pow(Math.abs(raw), 0.55);
    const rExt = Math.max(0, snapWave);
    const lExt = Math.max(0, -snapWave);
    const impact = Math.max(rExt, lExt);

    p.hipsPosY = rig.baseHipsY - 0.17 + (1 - impact) * 0.022;
    p.hipsPosZ = impact * 0.032;
    p.hipsRot = [0.09, snapWave * 0.30, -snapWave * 0.04];
    p.spineRot = [0.06, snapWave * 0.20, 0];
    p.chestRot = [0.05, snapWave * 0.24, 0];
    p.headRot = [-0.09, -snapWave * 0.60, 0];

    p.rUpperArmRot = [0.48 * (1 - rExt) - 1.54 * rExt, -0.14 * rExt, -0.24 * (1 - rExt) - 0.08 * rExt];
    p.rLowerArmRot = [-1.58 * (1 - rExt) - 0.08 * rExt, 0, 0.20 * (1 - rExt) + 0.06 * rExt];
    p.rHandRot = [0, -0.70 * rExt, 0];

    p.lUpperArmRot = [0.48 * (1 - lExt) - 1.54 * lExt, 0.14 * lExt, 0.24 * (1 - lExt) + 0.08 * lExt];
    p.lLowerArmRot = [-1.58 * (1 - lExt) - 0.08 * lExt, 0, -0.20 * (1 - lExt) - 0.06 * lExt];
    p.lHandRot = [0, 0.70 * lExt, 0];

    // Low fighting Horse Stance with subtle weight shift
    p.lUpperLegRot = [-0.74, 0.28, 0.36];
    p.rUpperLegRot = [-0.74, -0.28, -0.36];
    p.lLowerLegRot = [1.22, 0, 0];
    p.rLowerLegRot = [1.22, 0, 0];
    p.lFootRot = [-0.40, 0, -0.14];
    p.rFootRot = [-0.40, 0, 0.14];

    p.hairBackRot = [0.22 + impact * 0.12, -snapWave * 0.28, -snapWave * 0.16];
    p.hairSideLRot = [0.10, 0, -snapWave * 0.16];
    p.hairSideRRot = [0.10, 0, -snapWave * 0.16];
  } else if (animId === 'kungfu_kick') {
    // Alternating High Snap Kick & Guard Bounce (switches right kick / left kick each cycle)
    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const totalCycle = time / 2.2;
    const isRightKick = Math.floor(totalCycle) % 2 === 0;
    const u = totalCycle % 1;
    const dir = isRightKick ? 1 : -1;

    // Combat guard bounce before kick
    const guardBounce = s(u * Math.PI * 6) * (1 - smoothstep(0.18, 0.32, u));
    const chamber = smoothstep(0.18, 0.40, u) * (1 - smoothstep(0.76, 0.94, u));
    const snap = smoothstep(0.38, 0.54, u) * (1 - smoothstep(0.68, 0.82, u));

    p.hipsPosX = dir * 0.06 * chamber;
    p.hipsPosY = rig.baseHipsY - 0.08 + guardBounce * 0.018 + snap * 0.04;
    p.hipsPosZ = snap * 0.045;
    p.hipsRot = [0.06 * (1 - snap) - 0.16 * snap, dir * (0.20 + 0.24 * chamber), -dir * 0.12 * snap];
    p.spineRot = [0.04 - 0.10 * snap, -dir * 0.12 * chamber, dir * 0.07 * snap];
    p.chestRot = [0.02 - 0.08 * snap, -dir * 0.16 * chamber, dir * 0.05 * snap];
    p.headRot = [0.14 * snap, -dir * 0.12, 0];

    // Guarding arm stays high by cheek; kicking-side arm sweeps down-back for counter-balance
    const guardArmU: [number, number, number] = [-0.95, dir * 0.18, dir * 0.42];
    const guardArmL: [number, number, number] = [-1.52, 0, -dir * 0.62];
    const balArmU: [number, number, number] = [-0.85 * (1 - snap) + 0.38 * snap, -dir * 0.18, -dir * (0.34 + 0.58 * snap)];
    const balArmL: [number, number, number] = [-1.42 * (1 - snap) - 0.45 * snap, 0, dir * (0.45 * (1 - snap) + 0.14 * snap)];

    if (isRightKick) {
      p.lUpperArmRot = guardArmU;
      p.lLowerArmRot = guardArmL;
      p.rUpperArmRot = balArmU;
      p.rLowerArmRot = balArmL;

      p.lUpperLegRot = [-0.30 + 0.10 * snap, 0.14, 0.08];
      p.lLowerLegRot = [0.46 - 0.20 * snap, 0, 0];
      p.lFootRot = [-0.14, 0, 0];

      p.rUpperLegRot = [-0.28 * (1 - chamber) - 1.32 * chamber - 0.56 * snap, -0.08, -0.14 * snap];
      p.rLowerLegRot = [0.42 * (1 - chamber) + 1.50 * chamber * (1 - snap * 0.94), 0, 0];
      p.rFootRot = [-0.12 * (1 - chamber) + 0.60 * snap + 0.22 * chamber, 0, 0];
    } else {
      p.rUpperArmRot = guardArmU;
      p.rLowerArmRot = guardArmL;
      p.lUpperArmRot = balArmU;
      p.lLowerArmRot = balArmL;

      p.rUpperLegRot = [-0.30 + 0.10 * snap, -0.14, -0.08];
      p.rLowerLegRot = [0.46 - 0.20 * snap, 0, 0];
      p.rFootRot = [-0.14, 0, 0];

      p.lUpperLegRot = [-0.28 * (1 - chamber) - 1.32 * chamber - 0.56 * snap, 0.08, 0.14 * snap];
      p.lLowerLegRot = [0.42 * (1 - chamber) + 1.50 * chamber * (1 - snap * 0.94), 0, 0];
      p.lFootRot = [-0.12 * (1 - chamber) + 0.60 * snap + 0.22 * chamber, 0, 0];
    }

    p.hairBackRot = [0.16 + 0.30 * snap, -dir * 0.24 * snap, dir * 0.16 * snap];
    p.hairSideLRot = [0.06 + 0.12 * snap, 0, dir * 0.12 * snap];
    p.hairSideRRot = [0.06 + 0.12 * snap, 0, dir * 0.12 * snap];
  } else if (animId === 'kungfu_crane') {
    // Flowing Crane & Tai Chi Form (Cloud Hands weight shift -> poised Crane Balance Stance)
    const smoothstep = (e0: number, e1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const u = (time / 5.4) % 1;
    const craneHold = smoothstep(0.42, 0.62, u) * (1 - smoothstep(0.84, 0.98, u));
    const flow = 1 - craneHold;
    const wave = s(time * 1.9);
    const waveC = c(time * 1.9);

    p.hipsPosX = wave * 0.055 * flow - 0.058 * craneHold;
    p.hipsPosY = rig.baseHipsY - 0.13 * flow - 0.055 * craneHold + waveC * 0.014;
    p.hipsRot = [0.04, wave * 0.28 * flow - 0.26 * craneHold, 0.05 * craneHold];
    p.spineRot = [0.03 * flow, wave * 0.16 * flow + 0.14 * craneHold, -0.04 * craneHold];
    p.chestRot = [-0.03 * craneHold, wave * 0.18 * flow + 0.16 * craneHold, -0.04 * craneHold];
    p.headRot = [0.02, -wave * 0.16 * flow - 0.04 * craneHold, 0.05 * craneHold];

    // Circular Tai Chi Cloud Hands blending seamlessly into high/low Crane Wings
    const rFlowU: [number, number, number] = [-0.82 - waveC * 0.38, -0.18, -0.52 - wave * 0.36];
    const rFlowL: [number, number, number] = [-0.88 + wave * 0.24, 0, 0.68 - waveC * 0.22];
    const lFlowU: [number, number, number] = [-0.82 + waveC * 0.38, 0.18, 0.52 - wave * 0.36];
    const lFlowL: [number, number, number] = [-0.88 - wave * 0.24, 0, -0.68 - waveC * 0.22];

    p.rUpperArmRot = [
      rFlowU[0] * flow + -0.44 * craneHold,
      rFlowU[1] * flow + -0.15 * craneHold,
      rFlowU[2] * flow + (-2.18 - waveC * 0.05) * craneHold,
    ];
    p.rLowerArmRot = [
      rFlowL[0] * flow + -0.60 * craneHold,
      0,
      rFlowL[2] * flow + 0.72 * craneHold,
    ];
    p.rHandRot = [0.32 * craneHold - 0.20 * flow, 0, -0.42 * craneHold];

    p.lUpperArmRot = [
      lFlowU[0] * flow + -0.68 * craneHold,
      lFlowU[1] * flow + 0.18 * craneHold,
      lFlowU[2] * flow + (0.74 + waveC * 0.05) * craneHold,
    ];
    p.lLowerArmRot = [
      lFlowL[0] * flow + -0.52 * craneHold,
      0,
      lFlowL[2] * flow + -0.46 * craneHold,
    ];
    p.lHandRot = [-0.30 * craneHold - 0.20 * flow, 0.35 * craneHold, 0.30 * craneHold];

    // Wide flowing Tai Chi stance -> poised single-leg Crane Lift
    p.rUpperLegRot = [(-0.56 + wave * 0.16) * flow - 0.20 * craneHold, -0.20 * flow - 0.08 * craneHold, -0.26 * flow - 0.04 * craneHold];
    p.rLowerLegRot = [(0.92 - wave * 0.26) * flow + 0.28 * craneHold, 0, 0];
    p.rFootRot = [-0.30 * flow - 0.08 * craneHold, 0, 0];

    p.lUpperLegRot = [(-0.56 - wave * 0.16) * flow - 1.44 * craneHold, 0.20 * flow + 0.22 * craneHold, 0.26 * flow + 0.24 * craneHold];
    p.lLowerLegRot = [(0.92 + wave * 0.26) * flow + 1.58 * craneHold, 0, 0];
    p.lFootRot = [-0.30 * flow + 0.56 * craneHold, 0, 0];

    p.hairBackRot = [0.12 + 0.06 * craneHold, -wave * 0.16 * flow + 0.14 * craneHold, -wave * 0.10 * flow - 0.10 * craneHold];
    p.hairSideLRot = [0.04 + 0.04 * craneHold, 0, -wave * 0.08 * flow - 0.08 * craneHold];
    p.hairSideRRot = [0.04 + 0.04 * craneHold, 0, -wave * 0.08 * flow - 0.08 * craneHold];
  } else if (animId === 'pose_superhero_landing') {
    // Classic Dummy 13 3-point Superhero Landing showcasing UpperChest twist, fist curl, deep crouch & toe hinge
    const breath = s(time * 1.8) * 0.4;
    p.hipsPosY = rig.baseHipsY - 0.36 + breath * 0.004;
    p.hipsPosZ = 0.04;
    p.hipsRot = [0.22, -0.18, 0.04];
    p.spineRot = [0.34, 0.14, 0.04];
    p.chestRot = [0.24 + breath * 0.015, 0.12, 0];
    p.upperChestRot = [0.16, 0.16, -0.06];
    p.neckRot = [-0.26, -0.10, 0];
    p.headRot = [-0.46, -0.12, 0.04];

    // Right arm driving fist downward toward ground
    p.rShoulderRot = [0.22, 0.18, -0.12];
    p.rUpperArmRot = [-0.62, 0.24, -0.22];
    p.rLowerArmRot = [-0.28, -0.12, 0.14];
    p.rHandRot = [-0.18, 0, -0.20];
    p.rFingersRot = [0, 0, 0.72];
    p.rFingersMidRot = [0, 0, 0.58];
    p.rFingersDistalRot = [0, 0, 0.36];
    p.rThumbRot = [0.30, -0.22, 0.45];
    p.rThumbMidRot = [0.14, 0, 0.36];

    // Left arm flared back aggressively for balance
    p.lShoulderRot = [-0.16, -0.18, 0.14];
    p.lUpperArmRot = [0.76, -0.36, 0.62];
    p.lLowerArmRot = [-0.68, 0, -0.24];
    p.lHandRot = [0.12, 0.2, 0.18];
    p.lFingersRot = [0, 0, -0.26];
    p.lFingersMidRot = [0, 0, -0.20];
    p.lFingersDistalRot = [0, 0, -0.14];

    // Deep bent right leg planted flat on Y = 0, left leg swept back on flexed toe hinge
    p.rUpperLegRot = [-1.52, -0.22, -0.14];
    p.rLowerLegRot = [1.56, 0, 0];
    p.rFootRot = [-0.04, 0, 0.06];
    p.rToeRot = [0.06, 0, 0];

    p.lUpperLegRot = [0.32, 0.18, 0.18];
    p.lLowerLegRot = [1.08, 0, 0];
    p.lFootRot = [0.46, 0, 0];
    p.lToeRot = [-0.72, 0, 0];

    p.hairBackRot = [0.38, 0.06, -0.06];
    p.hairSideLRot = [0.18, 0, -0.05];
    p.hairSideRRot = [0.18, 0, 0.05];
  } else if (animId === 'pose_sprint_start') {
    // Dynamic grounded sprinter ready lunge with flexed back toes and curled gripping hands
    p.hipsPosY = rig.baseHipsY - 0.214;
    p.hipsRot = [0.24, 0.16, 0];
    p.spineRot = [0.24, -0.12, 0];
    p.chestRot = [0.18, -0.10, 0];
    p.upperChestRot = [0.12, -0.14, 0];
    p.neckRot = [-0.22, 0.08, 0];
    p.headRot = [-0.26, 0.10, 0];

    p.lShoulderRot = [0.16, 0, 0.08];
    p.lUpperArmRot = [-0.88, 0.14, 0.24];
    p.lLowerArmRot = [-1.22, 0, 0];
    p.lFingersRot = [0, 0, -0.68];
    p.lFingersMidRot = [0, 0, -0.52];
    p.lFingersDistalRot = [0, 0, -0.32];
    p.lThumbRot = [0.24, 0.18, -0.38];
    p.lThumbMidRot = [0.12, 0, -0.30];

    p.rShoulderRot = [-0.14, 0, -0.08];
    p.rUpperArmRot = [0.84, -0.12, -0.24];
    p.rLowerArmRot = [-1.05, 0, 0];
    p.rFingersRot = [0, 0, 0.68];
    p.rFingersMidRot = [0, 0, 0.52];
    p.rFingersDistalRot = [0, 0, 0.32];
    p.rThumbRot = [0.24, -0.18, 0.38];
    p.rThumbMidRot = [0.12, 0, 0.30];

    p.lUpperLegRot = [-1.10, 0.06, 0.08];
    p.lLowerLegRot = [1.28, 0, 0];
    p.lFootRot = [-0.26, 0, 0];
    p.lToeRot = [0.18, 0, 0];

    p.rUpperLegRot = [0.56, -0.08, -0.08];
    p.rLowerLegRot = [0.46, 0, 0];
    p.rFootRot = [0.24, 0, 0];
    p.rToeRot = [-0.62, 0, 0];

    p.hairBackRot = [0.32, 0, 0];
  } else if (animId === 'pose_martial_guard') {
    // Grounded fighter guard with clenched fists and twisted upper torso
    const breath = s(time * 2.4) * 0.5;
    p.hipsPosY = rig.baseHipsY - 0.044 + breath * 0.005;
    p.hipsRot = [0.06, -0.34, 0];
    p.spineRot = [0.06, 0.16, 0];
    p.chestRot = [0.06 + breath * 0.02, 0.14, 0];
    p.upperChestRot = [0.08, 0.22, -0.04];
    p.neckRot = [-0.04, -0.10, 0];
    p.headRot = [0.02, -0.12, -0.04];

    p.lShoulderRot = [0.18, -0.14, 0.08];
    p.lUpperArmRot = [-0.94, 0.22, 0.34];
    p.lLowerArmRot = [-1.42, -0.28, -0.22];
    p.lHandRot = [0, 0.2, 0.12];
    p.lFingersRot = [0, 0, -0.78];
    p.lFingersMidRot = [0, 0, -0.64];
    p.lFingersDistalRot = [0, 0, -0.42];
    p.lThumbRot = [0.34, 0.24, -0.48];
    p.lThumbMidRot = [0.16, 0, -0.40];

    p.rShoulderRot = [0.22, 0.18, -0.08];
    p.rUpperArmRot = [-0.82, -0.18, -0.26];
    p.rLowerArmRot = [-1.58, 0.36, 0.28];
    p.rHandRot = [0, -0.2, -0.12];
    p.rFingersRot = [0, 0, 0.78];
    p.rFingersMidRot = [0, 0, 0.64];
    p.rFingersDistalRot = [0, 0, 0.42];
    p.rThumbRot = [0.34, -0.24, 0.48];
    p.rThumbMidRot = [0.16, 0, 0.40];

    p.lUpperLegRot = [-0.46, 0.18, 0.18];
    p.lLowerLegRot = [0.58, 0, 0];
    p.lFootRot = [-0.14, 0, -0.06];
    p.lToeRot = [-0.12, 0, 0];

    p.rUpperLegRot = [0.34, -0.22, -0.18];
    p.rLowerLegRot = [0.40, 0, 0];
    p.rFootRot = [-0.08, 0, 0.06];
    p.rToeRot = [-0.30, 0, 0];

    p.hairBackRot = [0.10, -0.08, 0.04];
  } else if (animId === 'pose_leap_strike') {
    // Mid-air Dummy 13 flying strike pose with full extension and toe point
    const hover = s(time * 2.2) * 0.015;
    p.hipsPosY = rig.baseHipsY + 0.14 + hover;
    p.hipsRot = [-0.14, -0.28, -0.12];
    p.spineRot = [0.10, 0.18, 0.08];
    p.chestRot = [0.12, 0.16, 0.04];
    p.upperChestRot = [0.08, 0.20, 0];
    p.headRot = [-0.10, -0.18, 0.08];

    p.lUpperArmRot = [-1.35, 0.22, 0.28];
    p.lLowerArmRot = [-0.26, 0, -0.12];
    p.lFingersRot = [0, 0, -0.75];
    p.lFingersMidRot = [0, 0, -0.60];
    p.lFingersDistalRot = [0, 0, -0.38];
    p.lThumbRot = [0.28, 0.22, -0.46];
    p.lThumbMidRot = [0.15, 0, -0.38];

    p.rUpperArmRot = [0.52, -0.24, -0.92];
    p.rLowerArmRot = [-1.25, 0, 0.18];
    p.rFingersRot = [0, 0, 0.75];
    p.rFingersMidRot = [0, 0, 0.60];
    p.rFingersDistalRot = [0, 0, 0.38];
    p.rThumbRot = [0.28, -0.22, 0.46];
    p.rThumbMidRot = [0.15, 0, 0.38];

    p.lUpperLegRot = [-1.18, 0.14, 0.14];
    p.lLowerLegRot = [1.52, 0, 0];
    p.lFootRot = [0.52, 0, 0];
    p.lToeRot = [0.38, 0, 0];

    p.rUpperLegRot = [0.48, -0.12, -0.14];
    p.rLowerLegRot = [0.44, 0, 0];
    p.rFootRot = [0.68, 0, 0];
    p.rToeRot = [0.42, 0, 0];

    p.hairBackRot = [0.42, -0.12, 0.10];
    p.hairSideLRot = [0.18, 0, -0.06];
    p.hairSideRRot = [0.18, 0, 0.06];
  } else if (animId === 'pose_relaxed_sit') {
    // Casual seated figure pose with soles resting flush on Y = 0
    p.hipsPosY = rig.baseHipsY - 0.328;
    p.hipsRot = [-0.14, 0, 0];
    p.spineRot = [0.16, 0.04, 0];
    p.chestRot = [0.12, 0.04, 0.03];
    p.upperChestRot = [0.08, -0.04, -0.02];
    p.neckRot = [-0.08, -0.04, 0];
    p.headRot = [-0.08, 0.08, 0.06];

    p.lUpperArmRot = [-0.42, 0.16, 0.24];
    p.lLowerArmRot = [-0.88, 0, -0.26];
    p.lHandRot = [0.18, 0, -0.14];
    p.lFingersRot = [0, 0, -0.20];
    p.lFingersMidRot = [0, 0, -0.16];
    p.lFingersDistalRot = [0, 0, -0.10];

    p.rUpperArmRot = [-0.36, -0.14, -0.30];
    p.rLowerArmRot = [-0.96, 0, 0.22];
    p.rHandRot = [0.16, 0, 0.12];
    p.rFingersRot = [0, 0, 0.20];
    p.rFingersMidRot = [0, 0, 0.16];
    p.rFingersDistalRot = [0, 0, 0.10];

    p.lUpperLegRot = [-1.42, -0.10, 0.14];
    p.lLowerLegRot = [1.48, 0, 0];
    p.lFootRot = [-0.04, 0, 0];
    p.lToeRot = [0.04, 0, 0];

    p.rUpperLegRot = [-1.36, 0.14, -0.12];
    p.rLowerLegRot = [1.22, 0, 0];
    p.rFootRot = [0.14, 0, 0];
    p.rToeRot = [0.10, 0, 0];

    p.hairBackRot = [0.16, 0, -0.04];
  } else if (animId === 'pose_peace_sign') {
    // Playful idol victory/peace pose: left hand raised near cheek, right hand on hip
    const breath = s(time * 2.1) * 0.5;
    p.hipsPosY = rig.baseHipsY - 0.005 + breath * 0.003;
    p.hipsRot = [0.02, -0.12, -0.06];
    p.spineRot = [0, 0.06, 0.04];
    p.chestRot = [0.01 + breath * 0.014, 0.08, 0.04];
    p.headRot = [0.02, 0.06, -0.14];

    p.lUpperArmRot = [-0.42, 0.14, 1.02];
    p.lLowerArmRot = [-0.52, 0, 1.62];
    p.lHandRot = [0.08, 1.25, 0.08];
    p.lFingersRot = [0, 0, -0.22];
    p.lFingersMidRot = [0, 0, -0.18];

    p.rUpperArmRot = [-0.14, 0.12, -0.76];
    p.rLowerArmRot = [-0.34, 0.24, 1.48];
    p.rHandRot = [0.04, 0, -0.44];
    p.rFingersRot = [0, 0, 0.34];
    p.rFingersMidRot = [0, 0, 0.26];

    p.lUpperLegRot = [-0.03, -0.05, 0.05];
    p.lLowerLegRot = [0.05, 0, 0];
    p.lFootRot = [-0.02, 0, -0.05];
    p.rUpperLegRot = [-0.08, 0.10, -0.14];
    p.rLowerLegRot = [0.16, 0, 0];
    p.rFootRot = [-0.06, 0, 0.08];

    p.hairBackRot = [0.06 + breath * 0.015, 0.04, 0.09];
    p.hairSideLRot = [0.03, 0, 0.06];
    p.hairSideRRot = [0.03, 0, 0.07];
  } else if (animId === 'pose_thinking') {
    // Thoughtful anime pose: right hand under chin, left forearm cradling right elbow
    const breath = s(time * 1.7) * 0.4;
    p.hipsPosY = rig.baseHipsY - 0.004 + breath * 0.002;
    p.hipsRot = [0.02, 0.08, 0.03];
    p.spineRot = [0.02, -0.04, -0.02];
    p.chestRot = [0.02 + breath * 0.012, -0.04, -0.02];
    p.headRot = [0.06, 0.10, -0.15];

    p.rUpperArmRot = [-0.72, 0.16, -0.26];
    p.rLowerArmRot = [-1.42, 0.18, 0.34];
    p.rHandRot = [-0.12, 0.18, -0.20];
    p.rFingersRot = [0, 0, 0.42];
    p.rFingersMidRot = [0, 0, 0.36];

    p.lUpperArmRot = [-0.46, 0, 0.28];
    p.lLowerArmRot = [-0.72, 0, -1.16];
    p.lHandRot = [0.06, 0.10, -0.14];
    p.lFingersRot = [0, 0, -0.24];

    p.lUpperLegRot = [-0.03, -0.04, 0.04];
    p.rUpperLegRot = [-0.05, 0.08, -0.08];
    p.lLowerLegRot = [0.04, 0, 0];
    p.rLowerLegRot = [0.09, 0, 0];
    p.lFootRot = [-0.02, 0, -0.04];
    p.rFootRot = [-0.04, 0, 0.06];

    p.hairBackRot = [0.05 + breath * 0.012, 0, 0.08];
    p.hairSideLRot = [0.03, 0, 0.06];
    p.hairSideRRot = [0.03, 0, 0.06];
  } else if (animId === 'pose_arms_crossed') {
    // Cool confident arms-crossed anime stance (zero chest clipping)
    const breath = s(time * 1.9) * 0.5;
    p.hipsPosY = rig.baseHipsY - 0.004 + breath * 0.002;
    p.hipsRot = [-0.02, -0.10, 0.02];
    p.spineRot = [-0.03, 0.05, 0];
    p.chestRot = [-0.04 + breath * 0.014, 0.06, -0.02];
    p.headRot = [-0.04, 0.06, -0.04];

    p.lUpperArmRot = [-0.62, 0.10, 0.26];
    p.rUpperArmRot = [-0.52, -0.10, -0.26];
    p.lLowerArmRot = [-0.62, 0, -1.32];
    p.rLowerArmRot = [-0.46, 0, 1.32];
    p.lHandRot = [0.08, 0.18, -0.10];
    p.rHandRot = [0.08, -0.18, 0.10];
    p.lFingersRot = [0, 0, -0.45];
    p.lFingersMidRot = [0, 0, -0.35];
    p.rFingersRot = [0, 0, 0.45];
    p.rFingersMidRot = [0, 0, 0.35];

    p.lUpperLegRot = [-0.03, 0.06, 0.09];
    p.rUpperLegRot = [-0.03, -0.06, -0.09];
    p.lLowerLegRot = [0.04, 0, 0];
    p.rLowerLegRot = [0.04, 0, 0];
    p.lFootRot = [-0.01, 0, -0.08];
    p.rFootRot = [-0.01, 0, 0.08];

    p.hairBackRot = [0.03 + breath * 0.012, 0, 0.03];
  } else if (animId === 'pose_bow') {
    // Polite grounded Japanese bow from hips & spine with neatly folded hands
    const breath = s(time * 1.6) * 0.3;
    p.hipsPosY = rig.baseHipsY - 0.008 + breath * 0.002;
    p.hipsRot = [0.22, 0, 0];
    p.spineRot = [0.24, 0, 0];
    p.chestRot = [0.18 + breath * 0.01, 0, 0];
    p.neckRot = [0.06, 0, 0];
    p.headRot = [0.06, 0, 0];

    p.lUpperArmRot = [-0.28, 0.08, 0.18];
    p.rUpperArmRot = [-0.28, -0.08, -0.18];
    p.lLowerArmRot = [-0.42, 0, -0.36];
    p.rLowerArmRot = [-0.42, 0, 0.36];
    p.lHandRot = [0.06, 0, -0.10];
    p.rHandRot = [0.06, 0, 0.10];
    p.lFingersRot = [0, 0, -0.18];
    p.rFingersRot = [0, 0, 0.18];

    p.lUpperLegRot = [-0.08, 0, 0.03];
    p.rUpperLegRot = [-0.08, 0, -0.03];
    p.lLowerLegRot = [0.16, 0, 0];
    p.rLowerLegRot = [0.16, 0, 0];
    p.lFootRot = [-0.08, 0, -0.03];
    p.rFootRot = [-0.08, 0, 0.03];

    p.hairBackRot = [0.28, 0, 0];
    p.hairSideLRot = [0.18, 0, 0];
    p.hairSideRRot = [0.18, 0, 0];
  } else if (animId === 'pose_salute') {
    // Crisp tall salute pose with right hand raised cleanly to temple/brow
    const breath = s(time * 1.9) * 0.4;
    p.hipsPosY = rig.baseHipsY - 0.002 + breath * 0.002;
    p.chestRot = [-0.03 + breath * 0.012, -0.05, 0];
    p.headRot = [-0.02, 0.04, 0.03];

    p.rUpperArmRot = [-0.46, 0.10, -1.28];
    p.rLowerArmRot = [-0.60, 0.24, 1.88];
    p.rHandRot = [-0.14, -0.45, -0.16];
    p.rFingersRot = [0, 0, 0.08];

    p.lUpperArmRot = [0.02, 0, 0.12];
    p.lLowerArmRot = [-0.08, 0, -0.04];
    p.lFingersRot = [0, 0, -0.34];
    p.lFingersMidRot = [0, 0, -0.26];

    p.lUpperLegRot = [0, 0.05, 0.03];
    p.rUpperLegRot = [0, -0.05, -0.03];
    p.lFootRot = [0, 0, -0.03];
    p.rFootRot = [0, 0, 0.03];

    p.hairBackRot = [0.03 + breath * 0.012, 0, 0];
  } else if (animId === 'pose_kneeling') {
    // Graceful grounded seiza / kneeling anime pose with knees resting cleanly near Y = 0
    const breath = s(time * 1.8) * 0.4;
    p.hipsPosY = rig.baseHipsY - 0.404 + breath * 0.002;
    p.hipsRot = [0.04, 0, 0];
    p.spineRot = [-0.02, 0, 0];
    p.chestRot = [breath * 0.012, 0, 0];
    p.headRot = [0.02, 0, 0.04];

    p.lUpperArmRot = [-0.16, 0, 0.24];
    p.rUpperArmRot = [-0.16, 0, -0.24];
    p.lLowerArmRot = [-0.46, 0, -0.22];
    p.rLowerArmRot = [-0.46, 0, 0.22];
    p.lHandRot = [0.18, 0, -0.10];
    p.rHandRot = [0.18, 0, 0.10];
    p.lFingersRot = [0, 0, -0.20];
    p.rFingersRot = [0, 0, 0.20];

    p.lUpperLegRot = [0.08, 0, 0.08];
    p.rUpperLegRot = [0.08, 0, -0.08];
    p.lLowerLegRot = [1.62, 0, 0];
    p.rLowerLegRot = [1.62, 0, 0];
    p.lFootRot = [0.95, 0, 0];
    p.rFootRot = [0.95, 0, 0];

    p.hairBackRot = [0.06 + breath * 0.012, 0, 0];
  } else if (animId === 'pose_fashion_lookback') {
    // Editorial 3/4 look-back over the shoulder with hip pop and graceful hand trail
    const breath = s(time * 1.8) * 0.5;
    p.hipsPosY = rig.baseHipsY - 0.004 + breath * 0.003;
    p.hipsRot = [0.02, -0.44, -0.06];
    p.spineRot = [0.02, 0.20, 0.04];
    p.chestRot = [0.02 + breath * 0.014, 0.26, 0.03];
    p.upperChestRot = [0, 0.12, 0];
    p.headRot = [0.02, 0.36, -0.08];

    p.lUpperArmRot = [-0.12, -0.10, 0.72];
    p.lLowerArmRot = [-0.30, -0.22, -1.44];
    p.lHandRot = [0.06, 0, 0.40];
    p.lFingersRot = [0, 0, -0.32];

    p.rUpperArmRot = [0.22, 0.10, -0.34];
    p.rLowerArmRot = [-0.26, 0, 0.14];
    p.rHandRot = [0.08, 0, -0.16];
    p.rFingersRot = [0, 0, 0.20];

    p.lUpperLegRot = [0.03, -0.06, 0.05];
    p.lLowerLegRot = [0.04, 0, 0];
    p.lFootRot = [-0.04, 0, -0.04];
    p.rUpperLegRot = [-0.18, 0.14, -0.07];
    p.rLowerLegRot = [0.24, 0, 0];
    p.rFootRot = [-0.06, 0, 0.05];

    p.hairBackRot = [0.08 + breath * 0.015, -0.14, 0.08];
    p.hairSideLRot = [0.04, 0, 0.06];
    p.hairSideRRot = [0.04, 0, 0.06];
  } else if (animId === 'pose_hero_ready') {
    // Confident heroic wide stance with clenched left fist and open commanding right hand
    const breath = s(time * 2.0) * 0.5;
    p.hipsPosY = rig.baseHipsY - 0.022 + breath * 0.004;
    p.hipsRot = [0.04, -0.18, 0];
    p.spineRot = [0.04, 0.10, 0];
    p.chestRot = [0.02 + breath * 0.016, 0.12, 0];
    p.upperChestRot = [0.02, 0.10, 0];
    p.headRot = [-0.04, -0.06, 0];

    p.lUpperArmRot = [0.18, 0.10, 0.34];
    p.lLowerArmRot = [-0.72, 0, -0.18];
    p.lFingersRot = [0, 0, -0.78];
    p.lFingersMidRot = [0, 0, -0.62];
    p.lFingersDistalRot = [0, 0, -0.40];
    p.lThumbRot = [0.30, 0.20, -0.42];

    p.rUpperArmRot = [-0.92, -0.18, -0.32];
    p.rLowerArmRot = [-0.42, -0.16, 0.14];
    p.rHandRot = [-0.24, -0.25, -0.10];
    p.rFingersRot = [0, 0, 0.10];

    p.lUpperLegRot = [-0.26, 0.14, 0.18];
    p.lLowerLegRot = [0.36, 0, 0];
    p.lFootRot = [-0.10, 0, -0.12];
    p.rUpperLegRot = [0.18, -0.16, -0.18];
    p.rLowerLegRot = [0.10, 0, 0];
    p.rFootRot = [-0.24, 0, 0.12];

    p.hairBackRot = [0.08 + breath * 0.015, -0.05, 0.04];
  } else if (animId === 'pose_custom_joint') {
    // Pure neutral base pose driven directly by the user's Dummy 13 manual joint controls
    p.lUpperArmRot = [0, 0, 0.26];
    p.rUpperArmRot = [0, 0, -0.26];
    p.hairBackRot = [0.02, 0, 0];
  }

  return p;
}

/**
 * Evaluates procedural skeletal animation for the shared HumanoidRig,
 * including Dummy 13 articulated joints (UpperChest, Fingers, Thumb, Toes),
 * optional manual joint angle overrides, optional vertical hips offset, and
 * natural secondary hair motion.
 */
export function updateRigAnimation(
  rig: HumanoidRig,
  animId: AnimationId,
  time: number,
  dt: number,
  blendSpeed = 10,
  jointOverrides?: JointPoseOverrides,
  hipsOffsetY = 0,
  skipJointId?: ArticulatedJointId | null,
  isCarrying = false,
): void {
  const p = computePoseTargets(rig, animId, time);

  if (isCarrying) {
    // Two-handed carry posture cradling an item cleanly in front of torso
    p.lShoulderRot = [0.06, 0.06, 0.02];
    p.rShoulderRot = [0.06, -0.06, -0.02];
    p.lUpperArmRot = [-0.62, 0.16, 0.24];
    p.rUpperArmRot = [-0.62, -0.16, -0.24];
    p.lLowerArmRot = [-0.92, 0, -0.32];
    p.rLowerArmRot = [-0.92, 0, 0.32];
    p.lHandRot = [0.08, 0.28, -0.16];
    p.rHandRot = [0.08, -0.28, 0.16];
    p.lFingersRot = [0, 0, -0.34];
    p.rFingersRot = [0, 0, 0.34];
    p.lFingersMidRot = [0, 0, -0.26];
    p.rFingersMidRot = [0, 0, 0.26];
  }

  // Smooth exponential damping onto every bone (snappier response for martial arts & manual posing!)
  const effBlend =
    animId === 'pose_custom_joint'
      ? Math.max(blendSpeed, 20)
      : animId.startsWith('kungfu_')
        ? blendSpeed * 1.5
        : blendSpeed;

  rig.hips.position.x = THREE.MathUtils.damp(rig.hips.position.x, p.hipsPosX, effBlend, dt);
  rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, p.hipsPosY + hipsOffsetY, effBlend, dt);
  rig.hips.position.z = THREE.MathUtils.damp(rig.hips.position.z, p.hipsPosZ, effBlend, dt);

  const applyJoint = (id: ArticulatedJointId, bone: THREE.Bone, base: [number, number, number]) => {
    if (skipJointId === id) return;
    dampVec3(bone.rotation, addOverride(base, jointOverrides, id), effBlend, dt);
  };

  applyJoint('Hips', rig.hips, p.hipsRot);
  applyJoint('Spine', rig.spine, p.spineRot);
  applyJoint('Chest', rig.chest, p.chestRot);
  applyJoint('UpperChest', rig.upperChest, p.upperChestRot);
  applyJoint('Neck', rig.neck, p.neckRot);
  applyJoint('Head', rig.head, p.headRot);

  applyJoint('LeftShoulder', rig.leftShoulder, p.lShoulderRot);
  applyJoint('RightShoulder', rig.rightShoulder, p.rShoulderRot);
  applyJoint('LeftUpperArm', rig.leftUpperArm, p.lUpperArmRot);
  applyJoint('RightUpperArm', rig.rightUpperArm, p.rUpperArmRot);
  applyJoint('LeftLowerArm', rig.leftLowerArm, p.lLowerArmRot);
  applyJoint('RightLowerArm', rig.rightLowerArm, p.rLowerArmRot);
  applyJoint('LeftHand', rig.leftHand, p.lHandRot);
  applyJoint('RightHand', rig.rightHand, p.rHandRot);
  applyJoint('LeftFingers', rig.leftFingers, p.lFingersRot);
  applyJoint('RightFingers', rig.rightFingers, p.rFingersRot);
  applyJoint('LeftFingersMid', rig.leftFingersMid, p.lFingersMidRot);
  applyJoint('RightFingersMid', rig.rightFingersMid, p.rFingersMidRot);
  applyJoint('LeftFingersDistal', rig.leftFingersDistal, p.lFingersDistalRot);
  applyJoint('RightFingersDistal', rig.rightFingersDistal, p.rFingersDistalRot);
  applyJoint('LeftThumb', rig.leftThumb, p.lThumbRot);
  applyJoint('RightThumb', rig.rightThumb, p.rThumbRot);
  applyJoint('LeftThumbMid', rig.leftThumbMid, p.lThumbMidRot);
  applyJoint('RightThumbMid', rig.rightThumbMid, p.rThumbMidRot);

  applyJoint('LeftUpperLeg', rig.leftUpperLeg, p.lUpperLegRot);
  applyJoint('RightUpperLeg', rig.rightUpperLeg, p.rUpperLegRot);
  applyJoint('LeftLowerLeg', rig.leftLowerLeg, p.lLowerLegRot);
  applyJoint('RightLowerLeg', rig.rightLowerLeg, p.rLowerLegRot);
  applyJoint('LeftFoot', rig.leftFoot, p.lFootRot);
  applyJoint('RightFoot', rig.rightFoot, p.rFootRot);
  applyJoint('LeftToe', rig.leftToe, p.lToeRot);
  applyJoint('RightToe', rig.rightToe, p.rToeRot);

  // Secondary hair spring follow (slightly softer damping for authentic lag)
  dampVec3(rig.hairBackRoot.rotation, p.hairBackRot, effBlend * 0.55, dt);
  dampVec3(rig.hairSideLeftRoot.rotation, p.hairSideLRot, effBlend * 0.65, dt);
  dampVec3(rig.hairSideRightRoot.rotation, p.hairSideRRot, effBlend * 0.65, dt);
}
