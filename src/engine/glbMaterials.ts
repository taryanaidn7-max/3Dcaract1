import * as THREE from 'three';
import {
  CustomGLBMaterialConfig,
  GLBNormalPatternId,
} from '../types/character';

export function createDefaultCustomGLBMaterial(
  baseColor = '#241e2e',
  gradientColor = '#14101c',
  highlightColor = '#6d5e8e',
): CustomGLBMaterialConfig {
  return {
    mode: 'original',
    baseColor,
    gradientColor,
    gradientStrength: 0.45,
    highlightColor,
    useOriginalTexture: true,
    normalPattern: 'smooth',
    normalStrength: 1.0,
    roughness: 0.34,
    glossiness: 0.52,
    metallic: 0.05,
    sheen: 0.35,
    iridescence: 0.0,
    emissiveColor: '#7c5cff',
    emissiveIntensity: 0.0,
    opacity: 1.0,
    doubleSide: true,
  };
}

// Cache generated tangent-space normal maps per pattern so sliders stay 60fps
const normalMapCache = new Map<GLBNormalPatternId, THREE.DataTexture>();

function samplePatternHeight(pattern: GLBNormalPatternId, u: number, v: number): number {
  const twoPi = Math.PI * 2;
  if (pattern === 'hair_strands') {
    const f1 = Math.sin(u * twoPi * 26 + Math.sin(v * twoPi * 2) * 1.1);
    const f2 = Math.sin(u * twoPi * 52 + 0.7) * 0.45;
    return (f1 + f2) * 0.55;
  }
  if (pattern === 'silk_rib') {
    return Math.sin(v * twoPi * 36) * 0.65 + Math.sin(u * twoPi * 8) * 0.12;
  }
  if (pattern === 'fabric_weave') {
    const warp = Math.sin(u * twoPi * 24) * Math.cos(v * twoPi * 24);
    const weft = Math.cos(u * twoPi * 24) * Math.sin(v * twoPi * 24);
    return (warp + weft) * 0.5;
  }
  if (pattern === 'denim') {
    const diag = Math.sin((u * 28 + v * 28) * twoPi);
    const cross = Math.sin(v * twoPi * 28) * 0.35;
    return diag * 0.7 + cross;
  }
  if (pattern === 'matte_porcelain') {
    // Deterministic pseudo-noise for smooth organic micro-surface
    const x = Math.sin(u * 127.1 + v * 311.7) * 43758.5453;
    const n1 = x - Math.floor(x);
    const y = Math.sin(u * 269.5 + v * 183.3) * 24634.6345;
    const n2 = y - Math.floor(y);
    return (n1 * 0.6 + n2 * 0.4 - 0.5) * 0.65;
  }
  if (pattern === 'wave_ripples') {
    return (
      Math.sin(u * twoPi * 10 + Math.sin(v * twoPi * 5) * 1.4) * 0.6 +
      Math.cos(v * twoPi * 12) * 0.4
    );
  }
  return 0;
}

export function getProceduralNormalMap(pattern: GLBNormalPatternId): THREE.DataTexture | null {
  if (pattern === 'smooth') return null;
  const cached = normalMapCache.get(pattern);
  if (cached) return cached;

  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      heights[y * size + x] = samplePatternHeight(pattern, u, v);
    }
  }

  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dX = heights[y * size + xp] - heights[y * size + xm];
      const dY = heights[yp * size + x] - heights[ym * size + x];

      const nx = -dX * strength;
      const ny = -dY * strength;
      const nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(pattern === 'hair_strands' ? 3 : 4, pattern === 'hair_strands' ? 1 : 4);
  tex.needsUpdate = true;
  normalMapCache.set(pattern, tex);
  return tex;
}

function ensureGeometryUVs(geom: THREE.BufferGeometry, minY: number, spanY: number): void {
  if (geom.getAttribute('uv')) return;
  const pos = geom.getAttribute('position');
  if (!pos) return;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    const v = THREE.MathUtils.clamp((y - minY) / Math.max(0.001, spanY), 0, 1);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Prepares a newly mounted GLB group by caching original materials, vertex colors,
 * and local Y bounds so non-destructive recoloring, gradients, and shaders work seamlessly.
 */
export function prepareImportedGLBForMaterials(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const invRoot = group.matrixWorld.clone().invert();
  const minVec = box.min.clone().applyMatrix4(invRoot);
  const maxVec = box.max.clone().applyMatrix4(invRoot);
  const minY = Math.min(minVec.y, maxVec.y);
  const maxY = Math.max(minVec.y, maxVec.y);

  group.userData.__glbBoundsY = { minY, maxY };

  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    if (mesh.userData.__glbPrepared) return;
    mesh.userData.__glbPrepared = true;
    mesh.userData.__origMaterial = mesh.material;
    mesh.userData.__origColorAttr = mesh.geometry.getAttribute('color') || null;
    ensureGeometryUVs(mesh.geometry, minY, maxY - minY);
  });
}

/**
 * Applies color, vertical spatial gradient, tangent normal map, glossiness (clearcoat),
 * metallic, sheen, iridescence, emissive glow, opacity, and double-sided rendering onto
 * an imported GLB group in place without recreating Renderer/Scene.
 */
export function applyCustomGLBMaterial(
  group: THREE.Group,
  matCfg?: CustomGLBMaterialConfig,
): void {
  if (!group.userData.__glbBoundsY) {
    prepareImportedGLBForMaterials(group);
  }
  const bounds: { minY: number; maxY: number } = group.userData.__glbBoundsY || {
    minY: -0.3,
    maxY: 0,
  };

  group.updateMatrixWorld(true);
  const invGroup = group.matrixWorld.clone().invert();
  const tempMat = new THREE.Matrix4();
  const tempPos = new THREE.Vector3();

  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const origMatRaw = mesh.userData.__origMaterial;
    const origMat = Array.isArray(origMatRaw) ? origMatRaw[0] : origMatRaw;

    if (!matCfg || matCfg.mode === 'original') {
      if (origMatRaw && mesh.material !== origMatRaw) {
        mesh.material = origMatRaw;
      }
      const origColor = mesh.userData.__origColorAttr as THREE.BufferAttribute | null;
      if (origColor) {
        mesh.geometry.setAttribute('color', origColor);
      } else if (mesh.geometry.getAttribute('color')) {
        mesh.geometry.deleteAttribute('color');
      }
      mesh.userData.__lastGradKey = '';
      return;
    }

    // Lazily create a reusable MeshPhysicalMaterial per mesh so sliders run smoothly at 60fps
    let customMat = mesh.userData.__customPhysMat as THREE.MeshPhysicalMaterial | undefined;
    if (!customMat) {
      customMat = new THREE.MeshPhysicalMaterial();
      mesh.userData.__customPhysMat = customMat;
    }

    const stdOrig = origMat as THREE.MeshStandardMaterial | undefined;
    const origMap = matCfg.useOriginalTexture && stdOrig?.map ? stdOrig.map : null;
    const origAlphaMap = matCfg.useOriginalTexture && stdOrig?.alphaMap ? stdOrig.alphaMap : null;
    const origNormalMap = matCfg.useOriginalTexture && stdOrig?.normalMap ? stdOrig.normalMap : null;

    const procNormalMap = getProceduralNormalMap(matCfg.normalPattern);
    const activeNormalMap = procNormalMap || origNormalMap;

    // Vertical Y-axis gradient (works on ANY GLB mesh regardless of UV layout!)
    const gradStrength = THREE.MathUtils.clamp(matCfg.gradientStrength, 0, 1);
    if (gradStrength > 0.005) {
      const gradKey = `${matCfg.baseColor}|${matCfg.gradientColor}|${gradStrength.toFixed(3)}`;
      if (mesh.userData.__lastGradKey !== gradKey) {
        mesh.userData.__lastGradKey = gradKey;
        const geom = mesh.geometry;
        const pos = geom.getAttribute('position');
        if (pos) {
          const topCol = new THREE.Color(matCfg.baseColor);
          const tipCol = new THREE.Color(matCfg.gradientColor);
          const mixedTip = topCol.clone().lerp(tipCol, gradStrength);
          const cTemp = new THREE.Color();

          let colorAttr = geom.getAttribute('color') as THREE.BufferAttribute | undefined;
          const needsNewAttr = !colorAttr || colorAttr === mesh.userData.__origColorAttr || colorAttr.count !== pos.count;
          const colors = needsNewAttr
            ? new Float32Array(pos.count * 3)
            : (colorAttr!.array as Float32Array);

          tempMat.multiplyMatrices(invGroup, mesh.matrixWorld);
          const spanY = Math.max(0.001, bounds.maxY - bounds.minY);

          for (let i = 0; i < pos.count; i++) {
            tempPos.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(tempMat);
            const t = THREE.MathUtils.clamp((bounds.maxY - tempPos.y) / spanY, 0, 1);
            cTemp.copy(topCol).lerp(mixedTip, t);
            colors[i * 3] = cTemp.r;
            colors[i * 3 + 1] = cTemp.g;
            colors[i * 3 + 2] = cTemp.b;
          }

          if (needsNewAttr) {
            colorAttr = new THREE.BufferAttribute(colors, 3);
            geom.setAttribute('color', colorAttr);
          } else {
            colorAttr!.needsUpdate = true;
          }
        }
      }
      customMat.vertexColors = true;
      customMat.color.set('#ffffff');
    } else {
      const origColor = mesh.userData.__origColorAttr as THREE.BufferAttribute | null;
      if (origColor && matCfg.useOriginalTexture) {
        mesh.geometry.setAttribute('color', origColor);
        customMat.vertexColors = true;
      } else {
        if (mesh.geometry.getAttribute('color')) {
          mesh.geometry.deleteAttribute('color');
        }
        customMat.vertexColors = false;
      }
      mesh.userData.__lastGradKey = '';
      customMat.color.set(matCfg.baseColor);
    }

    customMat.map = origMap;
    customMat.alphaMap = origAlphaMap;
    customMat.alphaTest = origAlphaMap || (stdOrig?.alphaTest ?? 0) > 0 ? Math.max(0.05, stdOrig?.alphaTest ?? 0.1) : 0;

    customMat.normalMap = activeNormalMap;
    customMat.normalScale.set(matCfg.normalStrength, matCfg.normalStrength);

    customMat.roughness = THREE.MathUtils.clamp(matCfg.roughness, 0.04, 1.0);
    customMat.metalness = THREE.MathUtils.clamp(matCfg.metallic, 0.0, 1.0);
    customMat.clearcoat = THREE.MathUtils.clamp(matCfg.glossiness, 0.0, 1.0);
    customMat.clearcoatRoughness = THREE.MathUtils.clamp(0.46 - matCfg.glossiness * 0.38, 0.04, 0.75);
    customMat.sheen = THREE.MathUtils.clamp(matCfg.sheen, 0.0, 1.0);
    customMat.sheenRoughness = 0.42;
    customMat.sheenColor.set(matCfg.highlightColor);
    customMat.iridescence = THREE.MathUtils.clamp(matCfg.iridescence, 0.0, 1.0);
    customMat.iridescenceIOR = 1.45;
    customMat.emissive.set(matCfg.emissiveColor);
    customMat.emissiveIntensity = THREE.MathUtils.clamp(matCfg.emissiveIntensity, 0.0, 2.5);
    customMat.opacity = THREE.MathUtils.clamp(matCfg.opacity, 0.1, 1.0);
    customMat.transparent =
      customMat.opacity < 0.99 || Boolean(origAlphaMap) || Boolean(stdOrig?.transparent);
    customMat.side = matCfg.doubleSide ? THREE.DoubleSide : THREE.FrontSide;
    customMat.envMapIntensity =
      0.45 + matCfg.glossiness * 0.65 + matCfg.metallic * 0.45 + matCfg.iridescence * 0.3;
    customMat.needsUpdate = true;

    mesh.material = customMat;
  });
}

export function disposeCustomGLBMaterials(group: THREE.Group): void {
  group.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const customMat = mesh.userData.__customPhysMat as THREE.MeshPhysicalMaterial | undefined;
    if (customMat) {
      customMat.dispose();
      delete mesh.userData.__customPhysMat;
    }
  });
}
