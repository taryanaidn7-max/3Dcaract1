import * as THREE from 'three';
import { ArticulatedJointId } from '../types/character';
import { HumanoidRig } from './skeleton';

export type JointCategory = 'core' | 'ball' | 'hinge' | 'extremity' | 'marker';

export interface ArticulatedJointMeta {
  id: ArticulatedJointId;
  label: string;
  group: 'Torso & Head' | 'Left Arm' | 'Right Arm' | 'Left Leg' | 'Right Leg';
  category: Exclude<JointCategory, 'marker'>;
  mirrorId?: ArticulatedJointId;
  maxDeg: [number, number, number];
}

export const ARTICULATED_JOINTS: ArticulatedJointMeta[] = [
  { id: 'Hips', label: 'Pelvis / Hips', group: 'Torso & Head', category: 'core', maxDeg: [60, 75, 45] },
  { id: 'Spine', label: 'Waist / Spine', group: 'Torso & Head', category: 'core', maxDeg: [55, 65, 40] },
  { id: 'Chest', label: 'Lower Chest', group: 'Torso & Head', category: 'core', maxDeg: [45, 60, 35] },
  { id: 'UpperChest', label: 'Upper Chest', group: 'Torso & Head', category: 'core', maxDeg: [45, 65, 35] },
  { id: 'Neck', label: 'Neck Base', group: 'Torso & Head', category: 'core', maxDeg: [45, 60, 35] },
  { id: 'Head', label: 'Head Pivot', group: 'Torso & Head', category: 'core', maxDeg: [55, 80, 45] },

  { id: 'LeftShoulder', label: 'L Clavicle', group: 'Left Arm', category: 'ball', mirrorId: 'RightShoulder', maxDeg: [35, 35, 35] },
  { id: 'LeftUpperArm', label: 'L Shoulder', group: 'Left Arm', category: 'ball', mirrorId: 'RightUpperArm', maxDeg: [150, 120, 145] },
  { id: 'LeftLowerArm', label: 'L Elbow', group: 'Left Arm', category: 'hinge', mirrorId: 'RightLowerArm', maxDeg: [145, 90, 145] },
  { id: 'LeftHand', label: 'L Wrist', group: 'Left Arm', category: 'extremity', mirrorId: 'RightHand', maxDeg: [85, 90, 75] },
  { id: 'LeftFingers', label: 'L Fingers Base (MCP)', group: 'Left Arm', category: 'extremity', mirrorId: 'RightFingers', maxDeg: [60, 30, 110] },
  { id: 'LeftFingersMid', label: 'L Fingers Mid (PIP)', group: 'Left Arm', category: 'hinge', mirrorId: 'RightFingersMid', maxDeg: [40, 20, 105] },
  { id: 'LeftFingersDistal', label: 'L Fingers Tip (DIP)', group: 'Left Arm', category: 'hinge', mirrorId: 'RightFingersDistal', maxDeg: [35, 15, 95] },
  { id: 'LeftThumb', label: 'L Thumb Base', group: 'Left Arm', category: 'extremity', mirrorId: 'RightThumb', maxDeg: [70, 60, 80] },
  { id: 'LeftThumbMid', label: 'L Thumb Mid (IP)', group: 'Left Arm', category: 'hinge', mirrorId: 'RightThumbMid', maxDeg: [55, 35, 85] },

  { id: 'RightShoulder', label: 'R Clavicle', group: 'Right Arm', category: 'ball', mirrorId: 'LeftShoulder', maxDeg: [35, 35, 35] },
  { id: 'RightUpperArm', label: 'R Shoulder', group: 'Right Arm', category: 'ball', mirrorId: 'LeftUpperArm', maxDeg: [150, 120, 145] },
  { id: 'RightLowerArm', label: 'R Elbow', group: 'Right Arm', category: 'hinge', mirrorId: 'LeftLowerArm', maxDeg: [145, 90, 145] },
  { id: 'RightHand', label: 'R Wrist', group: 'Right Arm', category: 'extremity', mirrorId: 'LeftHand', maxDeg: [85, 90, 75] },
  { id: 'RightFingers', label: 'R Fingers Base (MCP)', group: 'Right Arm', category: 'extremity', mirrorId: 'LeftFingers', maxDeg: [60, 30, 110] },
  { id: 'RightFingersMid', label: 'R Fingers Mid (PIP)', group: 'Right Arm', category: 'hinge', mirrorId: 'LeftFingersMid', maxDeg: [40, 20, 105] },
  { id: 'RightFingersDistal', label: 'R Fingers Tip (DIP)', group: 'Right Arm', category: 'hinge', mirrorId: 'LeftFingersDistal', maxDeg: [35, 15, 95] },
  { id: 'RightThumb', label: 'R Thumb Base', group: 'Right Arm', category: 'extremity', mirrorId: 'LeftThumb', maxDeg: [70, 60, 80] },
  { id: 'RightThumbMid', label: 'R Thumb Mid (IP)', group: 'Right Arm', category: 'hinge', mirrorId: 'LeftThumbMid', maxDeg: [55, 35, 85] },

  { id: 'LeftUpperLeg', label: 'L Hip Ball', group: 'Left Leg', category: 'ball', mirrorId: 'RightUpperLeg', maxDeg: [135, 75, 90] },
  { id: 'LeftLowerLeg', label: 'L Knee Hinge', group: 'Left Leg', category: 'hinge', mirrorId: 'RightLowerLeg', maxDeg: [150, 30, 25] },
  { id: 'LeftFoot', label: 'L Ankle', group: 'Left Leg', category: 'extremity', mirrorId: 'RightFoot', maxDeg: [75, 55, 45] },
  { id: 'LeftToe', label: 'L Toe Hinge', group: 'Left Leg', category: 'hinge', mirrorId: 'RightToe', maxDeg: [70, 20, 20] },

  { id: 'RightUpperLeg', label: 'R Hip Ball', group: 'Right Leg', category: 'ball', mirrorId: 'LeftUpperLeg', maxDeg: [135, 75, 90] },
  { id: 'RightLowerLeg', label: 'R Knee Hinge', group: 'Right Leg', category: 'hinge', mirrorId: 'LeftLowerLeg', maxDeg: [150, 30, 25] },
  { id: 'RightFoot', label: 'R Ankle', group: 'Right Leg', category: 'extremity', mirrorId: 'LeftFoot', maxDeg: [75, 55, 45] },
  { id: 'RightToe', label: 'R Toe Hinge', group: 'Right Leg', category: 'hinge', mirrorId: 'LeftToe', maxDeg: [70, 20, 20] },
];

export function getJointBone(rig: HumanoidRig, id: ArticulatedJointId): THREE.Bone {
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

export const JOINT_COLORS: Record<JointCategory, number> = {
  core: 0x38bdf8,      // Cyan: spine / torso / head chain
  ball: 0xf59e0b,      // Amber: shoulder / clavicle / hip ball sockets
  hinge: 0x34d399,     // Emerald: elbow / knee / toe hinges
  extremity: 0xe879f9, // Magenta-violet: wrist / knuckles / thumb / ankle
  marker: 0xf1f5f9,    // Crisp white: anatomical endpoints
};

const STICK_COLOR_MAIN = 0xf8fafc;
const STICK_COLOR_FRAME = 0x94a3b8;
const STICK_COLOR_EXTREMITY = 0xcbd5e1;

interface StickSegment {
  a: THREE.Object3D;
  b: THREE.Object3D;
  mesh: THREE.Mesh;
  radius: number;
}

interface DotNode {
  bone: THREE.Object3D;
  mesh: THREE.Mesh;
  outline: THREE.Mesh;
  jointId?: ArticulatedJointId;
  category: JointCategory;
  baseScale: number;
}

// Module-scope reusable math objects for zero GC inside render loop
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _headPos = new THREE.Vector3();
const _headTopPos = new THREE.Vector3();
const _headCenter = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();

export interface JointStickmanRig {
  group: THREE.Group;
  clickableDots: THREE.Mesh[];
  update: (selectedJoint: ArticulatedJointId | null, hoveredJoint: ArticulatedJointId | null) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

/**
 * Builds an articulated Dummy 13-style stickman skeleton overlay rendered cleanly in X-ray mode
 * (`depthTest: false`) with cylindrical bone sticks, skull halo, pelvis/ribcage frame lines,
 * foot base triangles, and color-coded clickable joint dot markers at every bend.
 */
export function createJointStickmanRig(rig: HumanoidRig): JointStickmanRig {
  const group = new THREE.Group();
  group.name = 'Dummy13StickmanJointOverlay';
  group.visible = false;

  const stickGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
  const dotGeo = new THREE.SphereGeometry(1, 16, 12);
  const ringGeo = new THREE.TorusGeometry(1, 0.14, 8, 28);
  const headHaloGeo = new THREE.TorusGeometry(0.118, 0.0065, 8, 40);

  const stickMatMain = new THREE.MeshBasicMaterial({
    color: STICK_COLOR_MAIN,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.94,
  });
  const stickMatFrame = new THREE.MeshBasicMaterial({
    color: STICK_COLOR_FRAME,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.72,
  });
  const stickMatExtremity = new THREE.MeshBasicMaterial({
    color: STICK_COLOR_EXTREMITY,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.88,
  });

  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.88,
  });

  const selRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 1.0,
  });
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.95,
  });

  const dotMaterials: Record<JointCategory, THREE.MeshBasicMaterial> = {
    core: new THREE.MeshBasicMaterial({ color: JOINT_COLORS.core, depthTest: false, depthWrite: false }),
    ball: new THREE.MeshBasicMaterial({ color: JOINT_COLORS.ball, depthTest: false, depthWrite: false }),
    hinge: new THREE.MeshBasicMaterial({ color: JOINT_COLORS.hinge, depthTest: false, depthWrite: false }),
    extremity: new THREE.MeshBasicMaterial({ color: JOINT_COLORS.extremity, depthTest: false, depthWrite: false }),
    marker: new THREE.MeshBasicMaterial({ color: JOINT_COLORS.marker, depthTest: false, depthWrite: false }),
  };

  const segments: StickSegment[] = [];
  const addStick = (
    a: THREE.Object3D,
    b: THREE.Object3D,
    radius: number,
    mat: THREE.Material = stickMatMain,
  ) => {
    const mesh = new THREE.Mesh(stickGeo, mat);
    mesh.renderOrder = 998;
    mesh.frustumCulled = false;
    group.add(mesh);
    segments.push({ a, b, mesh, radius });
  };

  // --- Stickman Spine & Torso Core ---
  addStick(rig.hips, rig.spine, 0.0082, stickMatMain);
  addStick(rig.spine, rig.chest, 0.0082, stickMatMain);
  addStick(rig.chest, rig.upperChest, 0.0082, stickMatMain);
  addStick(rig.upperChest, rig.neck, 0.0072, stickMatMain);
  addStick(rig.neck, rig.head, 0.0068, stickMatMain);
  addStick(rig.head, rig.headTop, 0.0046, stickMatFrame);

  // --- Dummy 13 Ribcage & Pelvis Frame Triangles (makes the stickman silhouette unmistakable) ---
  addStick(rig.upperChest, rig.leftShoulder, 0.0068, stickMatMain);
  addStick(rig.upperChest, rig.rightShoulder, 0.0068, stickMatMain);
  addStick(rig.leftShoulder, rig.chest, 0.0042, stickMatFrame);
  addStick(rig.rightShoulder, rig.chest, 0.0042, stickMatFrame);

  addStick(rig.hips, rig.leftUpperLeg, 0.0068, stickMatMain);
  addStick(rig.hips, rig.rightUpperLeg, 0.0068, stickMatMain);
  addStick(rig.leftUpperLeg, rig.spine, 0.0040, stickMatFrame);
  addStick(rig.rightUpperLeg, rig.spine, 0.0040, stickMatFrame);
  addStick(rig.leftUpperLeg, rig.rightUpperLeg, 0.0040, stickMatFrame);

  // --- Arms, Hands, Multi-Joint Fingers (MCP -> PIP -> DIP -> Tip) & 2-Joint Thumbs ---
  addStick(rig.leftShoulder, rig.leftUpperArm, 0.0064, stickMatMain);
  addStick(rig.leftUpperArm, rig.leftLowerArm, 0.0068, stickMatMain);
  addStick(rig.leftLowerArm, rig.leftHand, 0.0060, stickMatMain);
  addStick(rig.leftHand, rig.leftFingers, 0.0042, stickMatExtremity);
  addStick(rig.leftFingers, rig.leftFingersMid, 0.0034, stickMatExtremity);
  addStick(rig.leftFingersMid, rig.leftFingersDistal, 0.0029, stickMatExtremity);
  addStick(rig.leftFingersDistal, rig.leftFingerTip, 0.0024, stickMatExtremity);
  addStick(rig.leftHand, rig.leftThumb, 0.0036, stickMatExtremity);
  addStick(rig.leftThumb, rig.leftThumbMid, 0.0030, stickMatExtremity);
  addStick(rig.leftThumbMid, rig.leftThumbTip, 0.0024, stickMatExtremity);

  addStick(rig.rightShoulder, rig.rightUpperArm, 0.0064, stickMatMain);
  addStick(rig.rightUpperArm, rig.rightLowerArm, 0.0068, stickMatMain);
  addStick(rig.rightLowerArm, rig.rightHand, 0.0060, stickMatMain);
  addStick(rig.rightHand, rig.rightFingers, 0.0042, stickMatExtremity);
  addStick(rig.rightFingers, rig.rightFingersMid, 0.0034, stickMatExtremity);
  addStick(rig.rightFingersMid, rig.rightFingersDistal, 0.0029, stickMatExtremity);
  addStick(rig.rightFingersDistal, rig.rightFingerTip, 0.0024, stickMatExtremity);
  addStick(rig.rightHand, rig.rightThumb, 0.0036, stickMatExtremity);
  addStick(rig.rightThumb, rig.rightThumbMid, 0.0030, stickMatExtremity);
  addStick(rig.rightThumbMid, rig.rightThumbTip, 0.0024, stickMatExtremity);

  // --- Legs & Dummy 13 Foot Triangles (Ankle -> Heel -> Toe -> ToeTip) ---
  addStick(rig.leftUpperLeg, rig.leftLowerLeg, 0.0076, stickMatMain);
  addStick(rig.leftLowerLeg, rig.leftFoot, 0.0068, stickMatMain);
  addStick(rig.leftFoot, rig.leftToe, 0.0052, stickMatExtremity);
  addStick(rig.leftToe, rig.leftToeTip, 0.0038, stickMatExtremity);
  addStick(rig.leftFoot, rig.leftHeel, 0.0042, stickMatFrame);
  addStick(rig.leftHeel, rig.leftToe, 0.0036, stickMatFrame);

  addStick(rig.rightUpperLeg, rig.rightLowerLeg, 0.0076, stickMatMain);
  addStick(rig.rightLowerLeg, rig.rightFoot, 0.0068, stickMatMain);
  addStick(rig.rightFoot, rig.rightToe, 0.0052, stickMatExtremity);
  addStick(rig.rightToe, rig.rightToeTip, 0.0038, stickMatExtremity);
  addStick(rig.rightFoot, rig.rightHeel, 0.0042, stickMatFrame);
  addStick(rig.rightHeel, rig.rightToe, 0.0036, stickMatFrame);

  // --- Stickman Head Circle Halo ---
  const headHalo = new THREE.Mesh(headHaloGeo, stickMatMain);
  headHalo.renderOrder = 998;
  headHalo.frustumCulled = false;
  group.add(headHalo);

  // --- Color-Coded Clickable Joint Dots ---
  const dots: DotNode[] = [];
  const clickableDots: THREE.Mesh[] = [];

  const addDot = (
    bone: THREE.Object3D,
    category: JointCategory,
    radius: number,
    jointId?: ArticulatedJointId,
  ) => {
    const outline = new THREE.Mesh(dotGeo, outlineMat);
    outline.scale.setScalar(radius * 1.28);
    outline.renderOrder = 998;
    outline.frustumCulled = false;
    group.add(outline);

    const mesh = new THREE.Mesh(dotGeo, dotMaterials[category]);
    mesh.scale.setScalar(radius);
    mesh.renderOrder = 999;
    mesh.frustumCulled = false;
    if (jointId) {
      mesh.userData.jointId = jointId;
      clickableDots.push(mesh);
    }
    group.add(mesh);

    dots.push({ bone, mesh, outline, jointId, category, baseScale: radius });
  };

  // Core spine chain
  addDot(rig.hips, 'core', 0.019, 'Hips');
  addDot(rig.spine, 'core', 0.016, 'Spine');
  addDot(rig.chest, 'core', 0.016, 'Chest');
  addDot(rig.upperChest, 'core', 0.017, 'UpperChest');
  addDot(rig.neck, 'core', 0.014, 'Neck');
  addDot(rig.head, 'core', 0.015, 'Head');
  addDot(rig.headTop, 'marker', 0.009);

  // Left Arm (detailed Dummy 13 bends + 3-joint fingers + 2-joint thumb)
  addDot(rig.leftShoulder, 'ball', 0.014, 'LeftShoulder');
  addDot(rig.leftUpperArm, 'ball', 0.017, 'LeftUpperArm');
  addDot(rig.leftLowerArm, 'hinge', 0.015, 'LeftLowerArm');
  addDot(rig.leftHand, 'extremity', 0.013, 'LeftHand');
  addDot(rig.leftFingers, 'extremity', 0.0085, 'LeftFingers');
  addDot(rig.leftFingersMid, 'hinge', 0.0074, 'LeftFingersMid');
  addDot(rig.leftFingersDistal, 'hinge', 0.0066, 'LeftFingersDistal');
  addDot(rig.leftFingerTip, 'marker', 0.0048);
  addDot(rig.leftThumb, 'extremity', 0.0080, 'LeftThumb');
  addDot(rig.leftThumbMid, 'hinge', 0.0070, 'LeftThumbMid');
  addDot(rig.leftThumbTip, 'marker', 0.0048);

  // Right Arm
  addDot(rig.rightShoulder, 'ball', 0.014, 'RightShoulder');
  addDot(rig.rightUpperArm, 'ball', 0.017, 'RightUpperArm');
  addDot(rig.rightLowerArm, 'hinge', 0.015, 'RightLowerArm');
  addDot(rig.rightHand, 'extremity', 0.013, 'RightHand');
  addDot(rig.rightFingers, 'extremity', 0.0085, 'RightFingers');
  addDot(rig.rightFingersMid, 'hinge', 0.0074, 'RightFingersMid');
  addDot(rig.rightFingersDistal, 'hinge', 0.0066, 'RightFingersDistal');
  addDot(rig.rightFingerTip, 'marker', 0.0048);
  addDot(rig.rightThumb, 'extremity', 0.0080, 'RightThumb');
  addDot(rig.rightThumbMid, 'hinge', 0.0070, 'RightThumbMid');
  addDot(rig.rightThumbTip, 'marker', 0.0048);

  // Left Leg
  addDot(rig.leftUpperLeg, 'ball', 0.018, 'LeftUpperLeg');
  addDot(rig.leftLowerLeg, 'hinge', 0.016, 'LeftLowerLeg');
  addDot(rig.leftFoot, 'extremity', 0.014, 'LeftFoot');
  addDot(rig.leftToe, 'hinge', 0.011, 'LeftToe');
  addDot(rig.leftToeTip, 'marker', 0.007);
  addDot(rig.leftHeel, 'marker', 0.0075);

  // Right Leg
  addDot(rig.rightUpperLeg, 'ball', 0.018, 'RightUpperLeg');
  addDot(rig.rightLowerLeg, 'hinge', 0.016, 'RightLowerLeg');
  addDot(rig.rightFoot, 'extremity', 0.014, 'RightFoot');
  addDot(rig.rightToe, 'hinge', 0.011, 'RightToe');
  addDot(rig.rightToeTip, 'marker', 0.007);
  addDot(rig.rightHeel, 'marker', 0.0075);

  // Selection & hover halo rings (static crisp rings — zero distraction)
  const selectionRing = new THREE.Mesh(ringGeo, selRingMat);
  selectionRing.renderOrder = 1000;
  selectionRing.visible = false;
  selectionRing.frustumCulled = false;
  group.add(selectionRing);

  const hoverRing = new THREE.Mesh(ringGeo, hoverRingMat);
  hoverRing.renderOrder = 1000;
  hoverRing.visible = false;
  hoverRing.frustumCulled = false;
  group.add(hoverRing);

  const update = (
    selectedJoint: ArticulatedJointId | null,
    hoveredJoint: ArticulatedJointId | null,
  ) => {
    if (!group.visible) return;
    rig.root.updateMatrixWorld(true);

    // Align every cylindrical stick segment cleanly between its parent and child world positions
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      seg.a.getWorldPosition(_vA);
      seg.b.getWorldPosition(_vB);
      _dir.subVectors(_vB, _vA);
      const len = _dir.length();
      if (len < 0.0001) {
        seg.mesh.visible = false;
        continue;
      }
      seg.mesh.visible = true;
      _mid.addVectors(_vA, _vB).multiplyScalar(0.5);
      seg.mesh.position.copy(_mid);
      _dir.multiplyScalar(1 / len);
      _quat.setFromUnitVectors(_up, _dir);
      seg.mesh.quaternion.copy(_quat);
      seg.mesh.scale.set(seg.radius, len, seg.radius);
    }

    // Position stickman head ring around skull center facing forward with head rotation
    rig.head.getWorldPosition(_headPos);
    rig.headTop.getWorldPosition(_headTopPos);
    _headCenter.lerpVectors(_headPos, _headTopPos, 0.50);
    rig.head.getWorldQuaternion(_headQuat);
    headHalo.position.copy(_headCenter);
    headHalo.quaternion.copy(_headQuat);
    const headDist = _headPos.distanceTo(_headTopPos);
    headHalo.scale.setScalar(THREE.MathUtils.clamp(headDist / 0.268, 0.72, 1.38));

    // Position joint dots and highlight selected / hovered joints
    selectionRing.visible = false;
    hoverRing.visible = false;

    for (let i = 0; i < dots.length; i++) {
      const dot = dots[i];
      dot.bone.getWorldPosition(_vA);
      dot.mesh.position.copy(_vA);
      dot.outline.position.copy(_vA);

      const isSelected = dot.jointId !== undefined && dot.jointId === selectedJoint;
      const isHovered = dot.jointId !== undefined && dot.jointId === hoveredJoint;
      const mul = isSelected ? 1.36 : isHovered ? 1.20 : 1.0;

      dot.mesh.scale.setScalar(dot.baseScale * mul);
      dot.outline.scale.setScalar(dot.baseScale * mul * 1.28);

      if (isSelected) {
        selectionRing.visible = true;
        selectionRing.position.copy(_vA);
        selectionRing.scale.setScalar(dot.baseScale * 2.05);
        selectionRing.quaternion.copy(_headQuat);
      } else if (isHovered && !isSelected) {
        hoverRing.visible = true;
        hoverRing.position.copy(_vA);
        hoverRing.scale.setScalar(dot.baseScale * 1.80);
        hoverRing.quaternion.copy(_headQuat);
      }
    }
  };

  const setVisible = (visible: boolean) => {
    group.visible = visible;
  };

  const dispose = () => {
    stickGeo.dispose();
    dotGeo.dispose();
    ringGeo.dispose();
    headHaloGeo.dispose();
    stickMatMain.dispose();
    stickMatFrame.dispose();
    stickMatExtremity.dispose();
    outlineMat.dispose();
    selRingMat.dispose();
    hoverRingMat.dispose();
    Object.values(dotMaterials).forEach((m) => m.dispose());
    group.parent?.remove(group);
  };

  return { group, clickableDots, update, setVisible, dispose };
}
