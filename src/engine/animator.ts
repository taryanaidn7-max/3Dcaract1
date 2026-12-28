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

/**
 * Evaluates procedural skeletal animation for the shared HumanoidRig,
 * including Dummy 13 articulated joints (UpperChest, Fingers, Thumb, Toes),
 * optional manual joint angle overrides, and natural secondary hair motion.
 */
export function updateRigAnimation(
  rig: HumanoidRig,
  animId: AnimationId,
  time: number,
  dt: number,
  blendSpeed = 10,
  jointOverrides?: JointPoseOverrides,
): void {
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
    // Recreates "04. ACTION / STANDBY" confident hand-on-hip pose from Reference Image 3 & 4!
    const breath = s(time * 2.0);
    p.hipsPosY = rig.baseHipsY - 0.016 + breath * 0.004;
    p.hipsRot = [0.02, 0.14, 0.06];
    p.spineRot = [0, -0.06, -0.04];
    p.chestRot = [0.02 + breath * 0.018, -0.08, -0.03];
    p.headRot = [0.03, -0.10, -0.08];

    // Right hand (viewer left) resting on hip!
    p.rUpperArmRot = [-0.14, 0.12, -0.78];
    p.rLowerArmRot = [-0.35, 0.25, 1.52];
    p.rHandRot = [0, 0, -0.45];

    // Left arm relaxed gently outward
    p.lUpperArmRot = [0.06, 0, 0.44 + breath * 0.02];
    p.lLowerArmRot = [-0.12, 0, -0.06];
    p.lHandRot = [0.05, 0, 0.14];

    // Weight shifted onto right leg, left leg stepped subtly out
    p.rUpperLegRot = [-0.04, 0.05, -0.04];
    p.rLowerLegRot = [0.06, 0, 0];
    p.lUpperLegRot = [-0.08, -0.08, 0.16];
    p.lLowerLegRot = [0.10, 0, -0.08];
    p.lFootRot = [-0.02, 0, -0.08];

    p.hairBackRot = [0.05 + breath * 0.018, 0.04, 0.06];
    p.hairSideLRot = [0.02, 0, 0.04];
    p.hairSideRRot = [0.02, 0, 0.05];
  } else if (animId === 'pose_cute_tilt') {
    // Sweet anime doll pose: gentle head tilt, hands softly clasped in front
    const breath = s(time * 2.0) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.012 + breath * 0.003;
    p.hipsRot = [0.02, -0.06, -0.03];
    p.chestRot = [0.02 + breath * 0.015, 0.06, 0.04];
    p.headRot = [0.04, -0.06, 0.16];

    p.lUpperArmRot = [-0.24, 0.10, 0.24];
    p.rUpperArmRot = [-0.24, -0.10, -0.24];
    p.lLowerArmRot = [-0.68, 0, -0.40];
    p.rLowerArmRot = [-0.68, 0, 0.40];
    p.lHandRot = [0.08, 0, -0.18];
    p.rHandRot = [0.08, 0, 0.18];

    p.lUpperLegRot = [-0.04, -0.06, 0.04];
    p.rUpperLegRot = [-0.05, 0.06, -0.04];
    p.lLowerLegRot = [0.08, 0, 0];
    p.rLowerLegRot = [0.08, 0, 0];

    p.hairBackRot = [0.04 + breath * 0.015, 0, -0.10];
    p.hairSideLRot = [0.02, 0, -0.08];
    p.hairSideRRot = [0.02, 0, -0.08];
  } else if (animId === 'pose_hands_behind') {
    // Charming anime lean with hands tucked neatly behind waist
    const breath = s(time * 1.9) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.010 + breath * 0.003;
    p.hipsRot = [0.03, 0.06, 0.02];
    p.spineRot = [0.07, -0.04, 0];
    p.chestRot = [0.06 + breath * 0.015, -0.05, -0.02];
    p.headRot = [-0.11, 0.08, -0.11];

    p.lUpperArmRot = [0.34, -0.16, 0.22];
    p.rUpperArmRot = [0.34, 0.16, -0.22];
    p.lLowerArmRot = [-0.62, 0, -0.54];
    p.rLowerArmRot = [-0.62, 0, 0.54];

    p.lUpperLegRot = [-0.04, -0.04, 0.05];
    p.rUpperLegRot = [0.04, 0.05, -0.04];
    p.lLowerLegRot = [0.06, 0, 0];

    p.hairBackRot = [0.12 + breath * 0.015, 0, 0.06];
    p.hairSideLRot = [0.06, 0, 0.04];
    p.hairSideRRot = [0.06, 0, 0.04];
  } else if (animId === 'pose_model') {
    // Editorial runway contrapposto pose highlighting hip S-curve
    const breath = s(time * 1.9) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.020 + breath * 0.003;
    p.hipsRot = [0.02, -0.22, -0.08];
    p.spineRot = [0, 0.10, 0.06];
    p.chestRot = [0.01 + breath * 0.015, 0.12, 0.04];
    p.headRot = [0.02, 0.14, -0.05];

    // Left hand resting confidently on hip
    p.lUpperArmRot = [-0.12, -0.10, 0.76];
    p.lLowerArmRot = [-0.32, -0.22, -1.48];
    p.lHandRot = [0, 0, 0.42];

    // Right arm gliding down gracefully
    p.rUpperArmRot = [0.08, 0, -0.24];
    p.rLowerArmRot = [-0.14, 0, 0.06];
    p.rHandRot = [0.06, 0, -0.10];

    // Contrapposto legs: left leg straight weight-bearing, right leg slightly forward & bent
    p.lUpperLegRot = [0.04, -0.06, 0.05];
    p.lLowerLegRot = [0.04, 0, 0];
    p.rUpperLegRot = [-0.22, 0.14, -0.06];
    p.rLowerLegRot = [0.28, 0, 0];
    p.rFootRot = [-0.06, 0, 0];

    p.hairBackRot = [0.05 + breath * 0.015, -0.06, 0.04];
    p.hairSideLRot = [0.02, 0, 0.03];
    p.hairSideRRot = [0.02, 0, 0.03];
  } else if (animId === 'pose_cheerful') {
    // Cheerful greeting pose with raised arm and playful leg lift
    const breath = s(time * 2.2) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.010 + breath * 0.004;
    p.hipsRot = [0.02, -0.10, 0.05];
    p.chestRot = [0.01 + breath * 0.016, 0.08, -0.06];
    p.headRot = [0.02, 0.06, 0.14];

    // Left arm raised cheerfully in a natural V-bend with palm facing forward
    p.lUpperArmRot = [-0.20, 0.10, 1.18];
    p.lLowerArmRot = [-0.12, 0, 1.48];
    p.lHandRot = [0, 1.40, 0.06];

    p.rUpperArmRot = [0.06, 0, -0.48];
    p.rLowerArmRot = [-0.36, 0, 0.22];

    p.rUpperLegRot = [-0.03, 0.04, -0.03];
    p.lUpperLegRot = [0.06, -0.06, 0.12];
    p.lLowerLegRot = [0.68, 0, 0];
    p.lFootRot = [0.26, 0, 0];

    p.hairBackRot = [0.08 + breath * 0.02, -0.05, -0.10];
    p.hairSideLRot = [0.03, 0, -0.08];
    p.hairSideRRot = [0.03, 0, -0.08];
  } else if (animId === 'pose_shy') {
    // Coy / shy anime doll stance with hands lifted softly near chest
    const breath = s(time * 1.9) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.014 + breath * 0.003;
    p.hipsRot = [0.02, 0.08, -0.02];
    p.chestRot = [0.04 + breath * 0.015, -0.06, 0.02];
    p.headRot = [0.11, -0.10, 0.11];

    p.lShoulderRot = [0, 0.08, 0];
    p.rShoulderRot = [0, -0.08, 0];
    p.lUpperArmRot = [-0.28, 0, 0.22];
    p.rUpperArmRot = [-0.28, 0, -0.22];
    p.lLowerArmRot = [-1.14, 0, -0.26];
    p.rLowerArmRot = [-1.14, 0, 0.26];
    p.lHandRot = [0.22, 0, -0.14];
    p.rHandRot = [0.22, 0, 0.14];

    p.lUpperLegRot = [-0.05, -0.09, 0.04];
    p.rUpperLegRot = [-0.05, 0.09, -0.04];
    p.lLowerLegRot = [0.10, 0, 0];
    p.rLowerLegRot = [0.10, 0, 0];

    p.hairBackRot = [0.07 + breath * 0.015, 0, -0.07];
    p.hairSideLRot = [0.04, 0, -0.06];
    p.hairSideRRot = [0.04, 0, -0.06];
  } else if (animId === 'pose_curtsy') {
    // Graceful anime greeting / curtsy pose
    const breath = s(time * 1.8) * 0.6;
    p.hipsPosY = rig.baseHipsY - 0.072 + breath * 0.003;
    p.hipsRot = [0.06, 0.10, 0.02];
    p.spineRot = [0.08, -0.05, 0];
    p.chestRot = [0.08 + breath * 0.015, -0.05, -0.02];
    p.headRot = [-0.10, 0.06, -0.08];

    p.lUpperArmRot = [-0.14, 0, 0.56];
    p.rUpperArmRot = [-0.14, 0, -0.56];
    p.lLowerArmRot = [-0.46, 0, -0.18];
    p.rLowerArmRot = [-0.46, 0, 0.18];
    p.lHandRot = [0.08, 0, 0.22];
    p.rHandRot = [0.08, 0, -0.22];

    p.lUpperLegRot = [-0.34, 0.08, 0.06];
    p.lLowerLegRot = [0.56, 0, 0];
    p.lFootRot = [-0.20, 0, 0];

    p.rUpperLegRot = [0.20, -0.14, 0.10];
    p.rLowerLegRot = [0.52, 0, 0];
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
    p.hipsPosY = rig.baseHipsY - 0.34;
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

    // Deep bent right leg planted flat, left leg swept back on flexed toe hinge
    p.rUpperLegRot = [-1.52, -0.22, -0.14];
    p.rLowerLegRot = [1.56, 0, 0];
    p.rFootRot = [-0.24, 0, 0.06];
    p.rToeRot = [0.10, 0, 0];

    p.lUpperLegRot = [0.32, 0.18, 0.18];
    p.lLowerLegRot = [1.08, 0, 0];
    p.lFootRot = [0.46, 0, 0];
    p.lToeRot = [-0.72, 0, 0];

    p.hairBackRot = [0.38, 0.06, -0.06];
    p.hairSideLRot = [0.18, 0, -0.05];
    p.hairSideRRot = [0.18, 0, 0.05];
  } else if (animId === 'pose_sprint_start') {
    // Dynamic Dummy 13 sprinter ready lunge with flexed toes and curled gripping hands
    p.hipsPosY = rig.baseHipsY - 0.16;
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
    // Articulated Dummy 13 fighter guard with clenched fists and twisted upper torso
    const breath = s(time * 2.4) * 0.5;
    p.hipsPosY = rig.baseHipsY - 0.09 + breath * 0.008;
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
    // Casual seated Dummy 13 figure pose using Spine/Chest/UpperChest slouch and toe tilt
    p.hipsPosY = rig.baseHipsY - 0.38;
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
    p.lFootRot = [0.18, 0, 0];
    p.lToeRot = [-0.18, 0, 0];

    p.rUpperLegRot = [-1.36, 0.14, -0.12];
    p.rLowerLegRot = [1.18, 0, 0];
    p.rFootRot = [0.24, 0, 0];
    p.rToeRot = [0.14, 0, 0];

    p.hairBackRot = [0.16, 0, -0.04];
  } else if (animId === 'pose_custom_joint') {
    // Pure neutral base pose driven directly by the user's Dummy 13 manual joint sliders
    p.lUpperArmRot = [0, 0, 0.26];
    p.rUpperArmRot = [0, 0, -0.26];
    p.hairBackRot = [0.02, 0, 0];
  }

  // Smooth exponential damping onto every bone (snappier response for martial arts & manual posing!)
  const effBlend =
    animId === 'pose_custom_joint'
      ? Math.max(blendSpeed, 18)
      : animId.startsWith('kungfu_')
        ? blendSpeed * 1.5
        : blendSpeed;

  rig.hips.position.x = THREE.MathUtils.damp(rig.hips.position.x, p.hipsPosX, effBlend, dt);
  rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, p.hipsPosY, effBlend, dt);
  rig.hips.position.z = THREE.MathUtils.damp(rig.hips.position.z, p.hipsPosZ, effBlend, dt);

  dampVec3(rig.hips.rotation, addOverride(p.hipsRot, jointOverrides, 'Hips'), effBlend, dt);
  dampVec3(rig.spine.rotation, addOverride(p.spineRot, jointOverrides, 'Spine'), effBlend, dt);
  dampVec3(rig.chest.rotation, addOverride(p.chestRot, jointOverrides, 'Chest'), effBlend, dt);
  dampVec3(rig.upperChest.rotation, addOverride(p.upperChestRot, jointOverrides, 'UpperChest'), effBlend, dt);
  dampVec3(rig.neck.rotation, addOverride(p.neckRot, jointOverrides, 'Neck'), effBlend, dt);
  dampVec3(rig.head.rotation, addOverride(p.headRot, jointOverrides, 'Head'), effBlend, dt);

  dampVec3(rig.leftShoulder.rotation, addOverride(p.lShoulderRot, jointOverrides, 'LeftShoulder'), effBlend, dt);
  dampVec3(rig.rightShoulder.rotation, addOverride(p.rShoulderRot, jointOverrides, 'RightShoulder'), effBlend, dt);
  dampVec3(rig.leftUpperArm.rotation, addOverride(p.lUpperArmRot, jointOverrides, 'LeftUpperArm'), effBlend, dt);
  dampVec3(rig.rightUpperArm.rotation, addOverride(p.rUpperArmRot, jointOverrides, 'RightUpperArm'), effBlend, dt);
  dampVec3(rig.leftLowerArm.rotation, addOverride(p.lLowerArmRot, jointOverrides, 'LeftLowerArm'), effBlend, dt);
  dampVec3(rig.rightLowerArm.rotation, addOverride(p.rLowerArmRot, jointOverrides, 'RightLowerArm'), effBlend, dt);
  dampVec3(rig.leftHand.rotation, addOverride(p.lHandRot, jointOverrides, 'LeftHand'), effBlend, dt);
  dampVec3(rig.rightHand.rotation, addOverride(p.rHandRot, jointOverrides, 'RightHand'), effBlend, dt);
  dampVec3(rig.leftFingers.rotation, addOverride(p.lFingersRot, jointOverrides, 'LeftFingers'), effBlend, dt);
  dampVec3(rig.rightFingers.rotation, addOverride(p.rFingersRot, jointOverrides, 'RightFingers'), effBlend, dt);
  dampVec3(rig.leftFingersMid.rotation, addOverride(p.lFingersMidRot, jointOverrides, 'LeftFingersMid'), effBlend, dt);
  dampVec3(rig.rightFingersMid.rotation, addOverride(p.rFingersMidRot, jointOverrides, 'RightFingersMid'), effBlend, dt);
  dampVec3(rig.leftFingersDistal.rotation, addOverride(p.lFingersDistalRot, jointOverrides, 'LeftFingersDistal'), effBlend, dt);
  dampVec3(rig.rightFingersDistal.rotation, addOverride(p.rFingersDistalRot, jointOverrides, 'RightFingersDistal'), effBlend, dt);
  dampVec3(rig.leftThumb.rotation, addOverride(p.lThumbRot, jointOverrides, 'LeftThumb'), effBlend, dt);
  dampVec3(rig.rightThumb.rotation, addOverride(p.rThumbRot, jointOverrides, 'RightThumb'), effBlend, dt);
  dampVec3(rig.leftThumbMid.rotation, addOverride(p.lThumbMidRot, jointOverrides, 'LeftThumbMid'), effBlend, dt);
  dampVec3(rig.rightThumbMid.rotation, addOverride(p.rThumbMidRot, jointOverrides, 'RightThumbMid'), effBlend, dt);

  dampVec3(rig.leftUpperLeg.rotation, addOverride(p.lUpperLegRot, jointOverrides, 'LeftUpperLeg'), effBlend, dt);
  dampVec3(rig.rightUpperLeg.rotation, addOverride(p.rUpperLegRot, jointOverrides, 'RightUpperLeg'), effBlend, dt);
  dampVec3(rig.leftLowerLeg.rotation, addOverride(p.lLowerLegRot, jointOverrides, 'LeftLowerLeg'), effBlend, dt);
  dampVec3(rig.rightLowerLeg.rotation, addOverride(p.rLowerLegRot, jointOverrides, 'RightLowerLeg'), effBlend, dt);
  dampVec3(rig.leftFoot.rotation, addOverride(p.lFootRot, jointOverrides, 'LeftFoot'), effBlend, dt);
  dampVec3(rig.rightFoot.rotation, addOverride(p.rFootRot, jointOverrides, 'RightFoot'), effBlend, dt);
  dampVec3(rig.leftToe.rotation, addOverride(p.lToeRot, jointOverrides, 'LeftToe'), effBlend, dt);
  dampVec3(rig.rightToe.rotation, addOverride(p.rToeRot, jointOverrides, 'RightToe'), effBlend, dt);

  // Secondary hair spring follow (slightly softer damping for authentic lag)
  dampVec3(rig.hairBackRoot.rotation, p.hairBackRot, effBlend * 0.55, dt);
  dampVec3(rig.hairSideLeftRoot.rotation, p.hairSideLRot, effBlend * 0.65, dt);
  dampVec3(rig.hairSideRightRoot.rotation, p.hairSideRRot, effBlend * 0.65, dt);
}
