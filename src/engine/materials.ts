import * as THREE from 'three';
import {
  CharacterConfig,
  MaterialSurfaceSettings,
  TexturePatternId,
} from '../types/character';
import { createDrawnEyeTexture } from './eyeArtRenderer';
import { createDrawnEyebrowTexture } from './eyebrowArtRenderer';
import { createDrawnMouthTexture } from './mouthArtRenderer';
import { createDrawnNoseTexture } from './noseArtRenderer';

export interface CharacterMaterialSet {
  skin: THREE.MeshPhysicalMaterial;
  headSkin: THREE.MeshPhysicalMaterial;
  hair: THREE.MeshPhysicalMaterial;
  hairUndercut: THREE.MeshStandardMaterial;
  hairAccessory: THREE.MeshPhysicalMaterial;
  eyebrow: THREE.MeshStandardMaterial;
  eyebrowDecal: THREE.MeshStandardMaterial;
  eyebrowDecalLeft: THREE.MeshStandardMaterial;
  lash: THREE.MeshStandardMaterial;
  sclera: THREE.MeshPhysicalMaterial;
  iris: THREE.MeshStandardMaterial;
  irisWink: THREE.MeshStandardMaterial;
  noseDecal: THREE.MeshStandardMaterial;
  mouth: THREE.MeshStandardMaterial;
  mouthInterior: THREE.MeshStandardMaterial;
  mouthDecal: THREE.MeshStandardMaterial;
  topMain: THREE.MeshPhysicalMaterial;
  topAccent: THREE.MeshPhysicalMaterial;
  bottomMain: THREE.MeshPhysicalMaterial;
  bottomAccent: THREE.MeshPhysicalMaterial;
  shoeMain: THREE.MeshPhysicalMaterial;
  shoeAccent: THREE.MeshPhysicalMaterial;
  modestyBase: THREE.MeshPhysicalMaterial;
  modestyTrim: THREE.MeshPhysicalMaterial;
  modestyShorts: THREE.MeshPhysicalMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function makeBumpPattern(pattern: TexturePatternId, anisotropy: number): THREE.CanvasTexture | null {
  if (pattern === 'smooth') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'matte_porcelain') {
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const v = 122 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (pattern === 'hair_strands') {
    // Fine multi-frequency individual hair fiber ridges ("helai demi helai")
    for (let x = 0; x < size; x++) {
      const coarse = Math.sin(x * 0.24) * 20;
      const mid = Math.sin(x * 0.72 + 1.3) * 18;
      const fine = Math.sin(x * 1.9 + 0.5) * 14 + (Math.random() - 0.5) * 14;
      const v = Math.max(32, Math.min(228, Math.floor(128 + coarse + mid + fine)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, size);
    }
  } else if (pattern === 'fabric_weave') {
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const checker = ((x / 4 + y / 4) % 2) === 0;
        const v = checker ? 142 : 114;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 3, 3);
      }
    }
  } else if (pattern === 'denim') {
    ctx.strokeStyle = 'rgba(168,168,168,0.55)';
    ctx.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(92,92,92,0.35)';
    for (let i = 0; i < size; i += 5) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else if (pattern === 'silk_rib') {
    for (let y = 0; y < size; y += 3) {
      const v = y % 6 === 0 ? 155 : 105;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(pattern === 'hair_strands' ? 3 : 4, pattern === 'hair_strands' ? 1 : 4);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeHairAlbedoTexture(
  baseHex: string,
  gradHex: string,
  highlightHex: string,
  gradientStrength: number,
  highlightIntensity: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const base = new THREE.Color(baseHex);
  const grad = new THREE.Color(gradHex);
  const hi = new THREE.Color(highlightHex);

  const rootShade = base.clone().multiplyScalar(0.84);
  const mixedBottom = base.clone().lerp(grad, Math.min(1, Math.max(0, gradientStrength)));

  // Soft root AO -> base -> smooth tip gradient so lock roots blend smoothly into the scalp
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, `#${rootShade.getHexString()}`);
  vGrad.addColorStop(0.14, `#${base.getHexString()}`);
  vGrad.addColorStop(0.58, `#${base.clone().lerp(mixedBottom, 0.38).getHexString()}`);
  vGrad.addColorStop(1, `#${mixedBottom.getHexString()}`);
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Fine layered strand-by-strand longitudinal hair fibers ("helai demi helai")
  for (let x = 0; x < w; x += 2) {
    const macro = Math.sin(x * 0.085) * 0.5 + 0.5;
    const micro = Math.sin(x * 0.42 + 0.7) * 0.5 + 0.5;
    const fiber = Math.sin(x * 1.15 + 1.9);
    if (fiber > 0.15) {
      const a = 0.03 + macro * 0.05 + micro * 0.04;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.fillRect(x, 0, 1.5, h);
    } else {
      const a = 0.04 + (1 - macro) * 0.065 + (1 - micro) * 0.045;
      ctx.fillStyle = `rgba(8,6,14,${a.toFixed(3)})`;
      ctx.fillRect(x, 0, 1.5, h);
    }
  }

  // Silky segmented anime angel-ring specular highlight band following individual strands
  if (highlightIntensity > 0.02) {
    const r = Math.round(hi.r * 255);
    const g = Math.round(hi.g * 255);
    const b = Math.round(hi.b * 255);
    const peak = Math.min(0.46, highlightIntensity * 0.44);
    for (let x = 0; x < w; x += 4) {
      const jitterY = Math.sin(x * 0.18) * 14 + Math.cos(x * 0.45) * 6;
      const bandY = h * 0.27 + jitterY;
      const bandGrad = ctx.createLinearGradient(0, bandY - 46, 0, bandY + 50);
      bandGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
      bandGrad.addColorStop(0.42, `rgba(${r},${g},${b},${peak})`);
      bandGrad.addColorStop(0.58, `rgba(${r},${g},${b},${peak * 0.48})`);
      bandGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = bandGrad;
      ctx.fillRect(x, bandY - 46, 3.2, 96);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeHeadBlushTexture(
  skinHex: string,
  blushHex: string,
  strength: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);

  // UV layout for our sculpted lathe/lofted head: u=0.5 is front (+Z), v=0.5 is mid-face
  const blush = new THREE.Color(blushHex);
  const r = Math.round(blush.r * 255);
  const g = Math.round(blush.g * 255);
  const b = Math.round(blush.b * 255);
  const alpha = Math.min(0.55, 0.18 + strength * 0.36);

  const drawCheek = (cx: number, cy: number, rx: number) => {
    const grd = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    grd.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
    grd.addColorStop(0.6, `rgba(${r},${g},${b},${alpha * 0.4})`);
    grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
  };

  // Left & right soft porcelain doll cheeks + warm nose/ear/chin subsurface glow
  drawCheek(w * 0.415, h * 0.64, 48);
  drawCheek(w * 0.585, h * 0.64, 48);
  drawCheek(w * 0.5, h * 0.62, 26);
  // Subtle rosy warmth around lower jaw & rear occiput shadow zone
  drawCheek(w * 0.25, h * 0.60, 42);
  drawCheek(w * 0.75, h * 0.60, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}


function applySurface(
  mat: THREE.MeshPhysicalMaterial,
  surface: MaterialSurfaceSettings,
  bumpTex: THREE.CanvasTexture | null,
  bumpStrength = 0.008,
) {
  mat.roughness = THREE.MathUtils.clamp(surface.roughness, 0.05, 1.0);
  mat.metalness = THREE.MathUtils.clamp(surface.metallic, 0.0, 1.0);
  mat.clearcoat = THREE.MathUtils.clamp(surface.glossiness, 0.0, 1.0);
  mat.clearcoatRoughness = THREE.MathUtils.clamp(0.55 - surface.glossiness * 0.42, 0.08, 0.75);
  mat.envMapIntensity = 0.42 + surface.highlightIntensity * 0.75;
  mat.bumpMap = bumpTex;
  mat.bumpScale = bumpTex ? bumpStrength : 0;
  mat.needsUpdate = true;
}

export function createCharacterMaterials(
  config: CharacterConfig,
  maxAnisotropy = 4,
): CharacterMaterialSet {
  const textures: THREE.Texture[] = [];

  const skinBump = makeBumpPattern(config.materials.skinSurface.texture, maxAnisotropy);
  const hairBump = makeBumpPattern(config.materials.hairSurface.texture, maxAnisotropy);
  const clothBump = makeBumpPattern(config.materials.clothingSurface.texture, maxAnisotropy);
  const shoeBump = makeBumpPattern(config.materials.shoeSurface.texture, maxAnisotropy);

  const headMap = makeHeadBlushTexture(
    config.materials.skinColor,
    config.materials.skinBlushColor,
    config.materials.skinSurface.gradientStrength,
    maxAnisotropy,
  );
  const hairMap = makeHairAlbedoTexture(
    config.materials.hairColor,
    config.materials.hairGradientColor,
    config.materials.hairHighlightColor,
    config.materials.hairSurface.gradientStrength,
    config.materials.hairSurface.highlightIntensity,
    maxAnisotropy,
  );
  const irisMap = createDrawnEyeTexture(
    config.face.eyeColor,
    config.face.eyeIrisMode,
    config.face.eyeStyle,
    maxAnisotropy,
    false,
  );
  const irisWinkMap =
    config.face.eyeStyle === 'wink'
      ? createDrawnEyeTexture(
          config.face.eyeColor,
          config.face.eyeIrisMode,
          config.face.eyeStyle,
          maxAnisotropy,
          true,
        )
      : null;

  const mouthDecalMap = createDrawnMouthTexture(
    config.face.mouthColor,
    config.face.mouthStyle,
    maxAnisotropy,
  );

  const noseDecalMap = createDrawnNoseTexture(
    config.face.noseLineStyle ?? 'angle_left',
    config.face.noseLineThickness ?? 1.0,
    config.face.noseLineColor ?? '#6d4a44',
    maxAnisotropy,
  );

  const eyebrowDecalMap = createDrawnEyebrowTexture(
    config.face.eyebrowColor,
    config.face.eyebrowStyle,
    maxAnisotropy,
    false,
  );
  const eyebrowDecalLeftMap =
    config.face.eyebrowStyle === 'smug_asym'
      ? createDrawnEyebrowTexture(
          config.face.eyebrowColor,
          config.face.eyebrowStyle,
          maxAnisotropy,
          true,
        )
      : null;

  [
    skinBump,
    hairBump,
    clothBump,
    shoeBump,
    headMap,
    hairMap,
    irisMap,
    irisWinkMap,
    noseDecalMap,
    mouthDecalMap,
    eyebrowDecalMap,
    eyebrowDecalLeftMap,
  ].forEach((t) => {
    if (t) textures.push(t);
  });

  // Gentle warm rosy subsurface tint in deepest shadows without washing out 3D body contours
  const sssEmissive = new THREE.Color(config.materials.skinBlushColor).multiplyScalar(0.18);

  const skin = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.materials.skinColor),
    emissive: sssEmissive,
    emissiveIntensity: 0.10,
    sheen: 0.24,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#f2bfb6'),
  });
  applySurface(skin, config.materials.skinSurface, skinBump, 0.0015);
  skin.envMapIntensity = 0.16 + config.materials.skinSurface.highlightIntensity * 0.22;

  const headSkin = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: headMap,
    emissive: sssEmissive,
    emissiveIntensity: 0.10,
    sheen: 0.26,
    sheenRoughness: 0.70,
    sheenColor: new THREE.Color('#f2bfb6'),
  });
  applySurface(headSkin, config.materials.skinSurface, skinBump, 0.0015);
  headSkin.envMapIntensity = 0.16 + config.materials.skinSurface.highlightIntensity * 0.22;

  const hair = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: hairMap,
    sheen: 0.45,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color(config.materials.hairHighlightColor),
  });
  applySurface(hair, config.materials.hairSurface, hairBump, 0.006);

  const hairAccessory = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.hair.accessoryColor),
    roughness: 0.32,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
    sheen: 0.35,
    sheenColor: new THREE.Color('#7f8ca8'),
  });

  const eyebrow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.face.eyebrowColor),
    roughness: 0.58,
    metalness: 0.0,
  });

  const makePaintedEyebrowMaterial = (tex: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: tex,
      transparent: true,
      alphaTest: 0.02,
      roughness: 0.48,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

  const eyebrowDecal = makePaintedEyebrowMaterial(eyebrowDecalMap);
  const eyebrowDecalLeft = eyebrowDecalLeftMap ? makePaintedEyebrowMaterial(eyebrowDecalLeftMap) : eyebrowDecal;

  const lash = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b282b'),
    roughness: 0.48,
    metalness: 0.0,
  });

  const sclera = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ede7e4'),
    roughness: 0.34,
    clearcoat: 0.18,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.18,
  });

  const makePaintedEyeMaterial = (tex: THREE.CanvasTexture) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: tex,
      transparent: true,
      alphaTest: 0.02,
      roughness: 0.36,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

  const iris = makePaintedEyeMaterial(irisMap);
  const irisWink = irisWinkMap ? makePaintedEyeMaterial(irisWinkMap) : iris;

  const noseDecal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: noseDecalMap,
    transparent: true,
    alphaTest: 0.02,
    roughness: 0.52,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const mouth = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.face.mouthColor),
    roughness: 0.55,
    metalness: 0.0,
  });

  const mouthInterior = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7a3b42'),
    roughness: 0.7,
    metalness: 0.0,
  });

  const mouthDecal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: mouthDecalMap,
    transparent: true,
    alphaTest: 0.02,
    roughness: 0.42,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const topMain = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.clothing.topColor),
    sheen: 0.12,
    sheenRoughness: 0.9,
    side: THREE.DoubleSide,
  });
  applySurface(topMain, config.materials.clothingSurface, clothBump, 0.003);
  topMain.envMapIntensity = 0.16;

  const topAccent = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.clothing.topAccentColor),
    sheen: 0.14,
    sheenRoughness: 0.85,
  });
  applySurface(topAccent, config.materials.clothingSurface, clothBump, 0.003);
  topAccent.envMapIntensity = 0.16;

  const bottomMain = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.clothing.bottomColor),
    sheen: 0.12,
    sheenRoughness: 0.9,
    side: THREE.DoubleSide,
  });
  applySurface(bottomMain, config.materials.clothingSurface, clothBump, 0.003);
  bottomMain.envMapIntensity = 0.16;

  const bottomAccent = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.clothing.bottomAccentColor),
    sheen: 0.14,
    sheenRoughness: 0.85,
  });
  applySurface(bottomAccent, config.materials.clothingSurface, clothBump, 0.003);
  bottomAccent.envMapIntensity = 0.16;

  const shoeMain = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.clothing.shoeColor),
    sheen: 0.10,
    sheenRoughness: 0.88,
  });
  applySurface(shoeMain, config.materials.shoeSurface, shoeBump, 0.0025);
  shoeMain.envMapIntensity = 0.16;

  const shoeAccent = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(config.clothing.shoeAccentColor),
  });
  applySurface(shoeAccent, config.materials.shoeSurface, shoeBump, 0.003);
  shoeAccent.envMapIntensity = 0.16;

  // Dedicated modest base undergarment materials (mandatory tank top / short pants & under-skirt safety shorts)
  const modestyBase = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f0ece9'),
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.14,
    sheenRoughness: 0.88,
    side: THREE.DoubleSide,
    bumpMap: clothBump,
    bumpScale: clothBump ? 0.0022 : 0,
    envMapIntensity: 0.14,
  });

  const modestyTrim = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dad3cf'),
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.12,
    sheenRoughness: 0.88,
    envMapIntensity: 0.14,
  });

  const modestyShorts = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2d303c'),
    roughness: 0.82,
    metalness: 0.0,
    sheen: 0.10,
    sheenRoughness: 0.90,
    side: THREE.DoubleSide,
    bumpMap: clothBump,
    bumpScale: clothBump ? 0.0020 : 0,
    envMapIntensity: 0.12,
  });

  const hairUndercut = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6b95a0'),
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.16,
  });

  const allMaterials = [
    skin,
    headSkin,
    hair,
    hairUndercut,
    hairAccessory,
    eyebrow,
    eyebrowDecal,
    ...(eyebrowDecalLeft !== eyebrowDecal ? [eyebrowDecalLeft] : []),
    lash,
    sclera,
    iris,
    ...(irisWink !== iris ? [irisWink] : []),
    noseDecal,
    mouth,
    mouthInterior,
    mouthDecal,
    topMain,
    topAccent,
    bottomMain,
    bottomAccent,
    shoeMain,
    shoeAccent,
    modestyBase,
    modestyTrim,
    modestyShorts,
  ];

  return {
    skin,
    headSkin,
    hair,
    hairUndercut,
    hairAccessory,
    eyebrow,
    eyebrowDecal,
    eyebrowDecalLeft,
    lash,
    sclera,
    iris,
    irisWink,
    noseDecal,
    mouth,
    mouthInterior,
    mouthDecal,
    topMain,
    topAccent,
    bottomMain,
    bottomAccent,
    shoeMain,
    shoeAccent,
    modestyBase,
    modestyTrim,
    modestyShorts,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
