import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import JSZip from 'jszip';
import {
  BoneAttachTarget,
  CharacterConfig,
  ModularSlotCategory,
} from '../types/character';
import { HumanoidRig } from './skeleton';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function sanitizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'anime_doll';
}

/**
 * Exports any THREE.Object3D as a valid binary GLB ArrayBuffer via Three.js GLTFExporter.
 */
export function exportObjectToGLBBuffer(object: THREE.Object3D): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          const json = JSON.stringify(result);
          resolve(new TextEncoder().encode(json).buffer);
        }
      },
      (err) => reject(err),
      {
        binary: true,
        onlyVisible: true,
        includeCustomExtensions: false,
      },
    );
  });
}

/**
 * Exports the entire rigged character hierarchy as a single valid .glb file.
 */
export async function exportCharacterGLB(rig: HumanoidRig, characterName: string): Promise<void> {
  rig.root.updateMatrixWorld(true);
  const buffer = await exportObjectToGLBBuffer(rig.root);
  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  triggerDownload(blob, `${sanitizeName(characterName)}.glb`);
}

/**
 * Exports each modular character layer as its own standalone .glb file inside a structured ZIP
 * following the modular assets/ directory convention, accompanied by manifest.json & character.json.
 */
export async function exportModularGLBPack(
  rig: HumanoidRig,
  config: CharacterConfig,
): Promise<void> {
  rig.root.updateMatrixWorld(true);
  const zip = new JSZip();

  const modulesToExport: Array<{ path: string; name: string; objects: THREE.Object3D[] }> = [
    {
      path: 'assets/body/body_base.glb',
      name: 'Base Body Parts',
      objects: [
        rig.slots.neck,
        rig.slots.torso,
        rig.slots.leftShoulder,
        rig.slots.rightShoulder,
        rig.slots.leftUpperArm,
        rig.slots.rightUpperArm,
        rig.slots.leftLowerArm,
        rig.slots.rightLowerArm,
        rig.slots.leftHand,
        rig.slots.rightHand,
        rig.slots.hip,
        rig.slots.leftUpperLeg,
        rig.slots.rightUpperLeg,
        rig.slots.leftLowerLeg,
        rig.slots.rightLowerLeg,
        rig.slots.leftFoot,
        rig.slots.rightFoot,
      ],
    },
    { path: 'assets/head/head.glb', name: 'Head', objects: [rig.slots.head] },
    { path: 'assets/eyes/eyes.glb', name: 'Eyes', objects: [rig.slots.faceEyes] },
    { path: 'assets/eyebrows/eyebrows.glb', name: 'Eyebrows', objects: [rig.slots.faceEyebrows] },
    { path: 'assets/nose/nose.glb', name: 'Nose', objects: [rig.slots.faceNose] },
    { path: 'assets/mouth/mouth.glb', name: 'Mouth', objects: [rig.slots.faceMouth] },
    { path: 'assets/hair/front/front_hair.glb', name: 'Front Hair', objects: [rig.slots.hairFront, rig.slots.hairTop] },
    { path: 'assets/hair/side/side_hair.glb', name: 'Side Hair', objects: [rig.slots.hairSideLeft, rig.slots.hairSideRight] },
    { path: 'assets/hair/back/back_hair.glb', name: 'Back Hair', objects: [rig.slots.hairBack] },
    { path: 'assets/hair/accessories/hair_accessory.glb', name: 'Hair Accessory', objects: [rig.slots.hairAccessory] },
    {
      path: 'assets/clothes/top_clothing.glb',
      name: 'Top Clothing',
      objects: [
        rig.slots.clothTorso,
        rig.slots.clothLeftShoulder,
        rig.slots.clothRightShoulder,
        rig.slots.clothLeftUpperArm,
        rig.slots.clothRightUpperArm,
        rig.slots.clothLeftLowerArm,
        rig.slots.clothRightLowerArm,
      ],
    },
    {
      path: 'assets/pants/bottom_clothing.glb',
      name: 'Bottom Clothing',
      objects: [
        rig.slots.clothHip,
        rig.slots.clothLeftUpperLeg,
        rig.slots.clothRightUpperLeg,
        rig.slots.clothLeftLowerLeg,
        rig.slots.clothRightLowerLeg,
      ],
    },
    {
      path: 'assets/shoes/footwear.glb',
      name: 'Footwear',
      objects: [
        rig.slots.shoeLeftFoot,
        rig.slots.shoeRightFoot,
        rig.slots.shoeLeftCalf,
        rig.slots.shoeRightCalf,
      ],
    },
  ];

  const manifestModules: Array<{ name: string; path: string; meshCount: number }> = [];

  for (const mod of modulesToExport) {
    const tempContainer = new THREE.Group();
    tempContainer.name = mod.name;
    let meshCount = 0;

    for (const srcObj of mod.objects) {
      if (!srcObj.visible) continue;
      srcObj.updateWorldMatrix(true, true);
      srcObj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && child.visible) {
          const srcMesh = child as THREE.Mesh;
          const cloned = new THREE.Mesh(srcMesh.geometry, srcMesh.material);
          cloned.name = srcMesh.name;
          cloned.applyMatrix4(srcMesh.matrixWorld);
          tempContainer.add(cloned);
          meshCount++;
        }
      });
    }

    if (meshCount > 0) {
      const glbBuf = await exportObjectToGLBBuffer(tempContainer);
      zip.file(mod.path, glbBuf);
      manifestModules.push({ name: mod.name, path: mod.path, meshCount });
    }
  }

  // Also include complete assembled rigged GLB at package root
  const fullGlb = await exportObjectToGLBBuffer(rig.root);
  zip.file(`${sanitizeName(config.name)}_assembled.glb`, fullGlb);

  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        schemaVersion: '1.0.0',
        characterName: config.name,
        exportedAt: new Date().toISOString(),
        coordinateSystem: 'Y-up right-handed meters',
        skeletonType: 'StandardHumanoid',
        modules: manifestModules,
      },
      null,
      2,
    ),
  );
  zip.file('character_config.json', JSON.stringify(config, null, 2));

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `${sanitizeName(config.name)}_modular_glb_pack.zip`);
}

export function exportCharacterJSON(config: CharacterConfig): void {
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${sanitizeName(config.name)}.json`);
}

export function downloadDataUrlPNG(dataUrl: string, characterName: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${sanitizeName(characterName)}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export interface LoadGLBOptions {
  category?: ModularSlotCategory;
  boneTarget?: BoneAttachTarget;
}

export function getDefaultGLBOffset(
  category: ModularSlotCategory,
  boneTarget: BoneAttachTarget,
): { offsetX: number; offsetY: number; offsetZ: number } {
  if (category === 'hair/accessories') {
    return { offsetX: 0, offsetY: 0.275, offsetZ: -0.012 };
  }
  if (category.startsWith('hair/') || (boneTarget === 'Head' && category !== 'head')) {
    // Align hair crown top neatly with skull top (0.280m + ~0.016m hair cap thickness) & skull center Z (-0.016m)
    return { offsetX: 0, offsetY: 0.296, offsetZ: -0.016 };
  }
  if (boneTarget === 'Head') {
    return { offsetX: 0, offsetY: 0.165, offsetZ: -0.016 };
  }
  return { offsetX: 0, offsetY: 0.05, offsetZ: 0 };
}

/**
 * Loads a user-provided .glb or .gltf File via Three.js GLTFLoader and normalizes
 * its pivot and scale for accurate bone mounting and immediate head/hair fit.
 */
export async function loadGLBFromFile(
  file: File,
  options?: LoadGLBOptions,
): Promise<THREE.Group> {
  const buffer = await file.arrayBuffer();
  const loader = new GLTFLoader();
  const category = options?.category ?? 'hair/front';
  const boneTarget = options?.boneTarget ?? 'Head';
  const isHairAccessory = category === 'hair/accessories';
  const isHeadHair =
    !isHairAccessory &&
    (category.startsWith('hair/') || (boneTarget === 'Head' && category !== 'head'));

  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (gltf) => {
        const wrapper = new THREE.Group();
        wrapper.name = `ImportedGLB_${file.name}`;
        const model = gltf.scene;

        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        wrapper.add(model);
        wrapper.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        rawBox.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z);

        if (maxDim > 0.0001) {
          let normScale = 0.24 / maxDim;

          if (isHairAccessory) {
            normScale = 0.18 / maxDim;
          } else if (isHeadHair) {
            // Fit skull-spanning hair width/depth to doll head (~0.236m x 0.258m skull)
            // without shrinking long hair or twintails
            let refHoriz: number;
            if (size.z < size.x * 0.55 && size.y < size.x * 1.2) {
              // Flat front bangs
              refHoriz = size.x;
              normScale = 0.255 / Math.max(refHoriz, 0.0001);
            } else if (size.x > size.z * 1.45 && size.y >= size.z) {
              // Wide twintails / flared hair
              refHoriz = size.z;
              normScale = 0.285 / Math.max(refHoriz, 0.0001);
            } else if (size.z > size.x * 1.45) {
              // Long rear ponytail
              refHoriz = size.x;
              normScale = 0.265 / Math.max(refHoriz, 0.0001);
            } else {
              // Full wig / short-to-long hair
              refHoriz = Math.min(size.x, size.z) * 0.35 + ((size.x + size.z) * 0.5) * 0.65;
              normScale = 0.282 / Math.max(refHoriz, 0.0001);
            }
          }

          // Scale first, then recompute world bounds before translating so centering is exact
          model.scale.multiplyScalar(normScale);
          wrapper.updateMatrixWorld(true);

          const fittedBox = new THREE.Box3().setFromObject(model);
          const fittedCenter = new THREE.Vector3();
          fittedBox.getCenter(fittedCenter);

          if (isHeadHair) {
            // Center X & Z on skull, and anchor hair top crown (max.y) at local Y = 0
            model.position.x -= fittedCenter.x;
            model.position.z -= fittedCenter.z;
            model.position.y -= fittedBox.max.y;
          } else if (isHairAccessory) {
            // Anchor accessory bottom (min.y) at local Y = 0 so it sits neatly on top of crown
            model.position.x -= fittedCenter.x;
            model.position.z -= fittedCenter.z;
            model.position.y -= fittedBox.min.y;
          } else {
            model.position.sub(fittedCenter);
          }
          wrapper.updateMatrixWorld(true);
        }

        resolve(wrapper);
      },
      (error) => reject(error),
    );
  });
}
