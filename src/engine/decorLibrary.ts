import * as THREE from 'three';
import {
  DECOR_LIBRARY,
  DecorItemId,
  KitchenLayoutOrder,
  PaintingArtId,
  PlacedDecorItem,
  PlateContentId,
  ROOM_BOUNDS,
} from '../types/game';
import paintingNatureUrl from '../assets/images/bedroom_painting_nature_1798455935600.jpg';
import paintingCatUrl from '../assets/images/bedroom_painting_cat_1798455935316.jpg';

export function makeWoodTexture(
  baseHex: string,
  grainHex: string,
  maxAniso: number,
  plankCount = 8,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  const ph = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y0 = i * ph;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,230,0.06)' : 'rgba(60,38,20,0.06)';
    ctx.fillRect(0, y0, 512, ph);

    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.22;
    for (let g = 0; g < 18; g++) {
      ctx.beginPath();
      const gy = y0 + (g / 18) * ph + Math.sin(i * 11 + g * 3) * 2.5;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + Math.sin(g) * 4, 340, gy - Math.cos(g) * 4, 512, gy);
      ctx.lineWidth = 1 + (g % 3) * 0.4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = 'rgba(55,34,18,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(512, y0);
    ctx.stroke();

    const seamX = ((i * 173 + 90) % 440) + 36;
    ctx.beginPath();
    ctx.moveTo(seamX, y0);
    ctx.lineTo(seamX, y0 + ph);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeMarbleCounterTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5f2ec';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(145, 138, 128, 0.22)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    const x0 = (i * 49) % 512;
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 40, 85, x0 - 30, 165, x0 + 60, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeWallClockDialTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#faf7f1';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = isHour ? 92 : 104;
    const r1 = 114;
    ctx.strokeStyle = isHour ? '#3a342e' : '#9c9286';
    ctx.lineWidth = isHour ? 4.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    ctx.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
    ctx.stroke();
  }

  ctx.fillStyle = '#332d27';
  ctx.font = 'bold 22px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const nums = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(String(nums[i]), 128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function drawAlarmDisplay(ctx: CanvasRenderingContext2D, hoursFloat: number) {
  const h = Math.floor(((hoursFloat % 24) + 24) % 24);
  const m = Math.floor((hoursFloat - Math.floor(hoursFloat)) * 60);
  const text = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  ctx.fillStyle = '#1b2029';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#f8c66b';
  ctx.font = 'bold 74px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);
}

function drawPcScreen(
  ctx: CanvasRenderingContext2D,
  hoursFloat: number,
  isUsing: boolean,
  elapsed: number,
) {
  const night = hoursFloat >= 19 || hoursFloat < 6;
  const grd = ctx.createLinearGradient(0, 0, 512, 320);
  if (night) {
    grd.addColorStop(0, '#1d2745');
    grd.addColorStop(1, '#2b3e68');
  } else {
    grd.addColorStop(0, '#8cc5eb');
    grd.addColorStop(1, '#dbeeff');
  }
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 320);

  ctx.fillStyle = night ? 'rgba(18, 25, 45, 0.55)' : 'rgba(105, 160, 145, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 320);
  ctx.lineTo(0, 235);
  ctx.lineTo(130, 180);
  ctx.lineTo(260, 235);
  ctx.lineTo(395, 165);
  ctx.lineTo(512, 225);
  ctx.lineTo(512, 320);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = night ? 'rgba(12, 16, 28, 0.85)' : 'rgba(248, 250, 255, 0.88)';
  ctx.fillRect(0, 290, 512, 30);

  if (isUsing) {
    ctx.fillStyle = '#fcfaf6';
    ctx.fillRect(68, 42, 376, 218);
    ctx.fillStyle = '#475569';
    ctx.fillRect(68, 42, 376, 28);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Catatan Harian', 86, 61);

    const lines = 5;
    for (let i = 0; i < lines; i++) {
      const len = i === lines - 1 ? 110 + Math.sin(elapsed * 4) * 50 : 280 - (i % 2) * 45;
      ctx.fillStyle = i === 0 ? '#3b4f6e' : '#cbd5e1';
      ctx.fillRect(92, 92 + i * 28, len, i === 0 ? 12 : 8);
    }
  } else {
    const h = Math.floor(((hoursFloat % 24) + 24) % 24);
    const m = Math.floor((hoursFloat - Math.floor(hoursFloat)) * 60);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 54px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, 256, 136);
    ctx.textAlign = 'left';
  }
}

function makeSoftCircleSprite(fill: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, fill);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.7 });
  return new THREE.Sprite(mat);
}

export interface DecorLibraryContext {
  maxAniso: number;
  artNatureTex: THREE.Texture;
  artCatTex: THREE.Texture;
  matTrim: THREE.MeshStandardMaterial;
  matOak: THREE.MeshStandardMaterial;
  matDarkOak: THREE.MeshStandardMaterial;
  matBrass: THREE.MeshStandardMaterial;
  matMetal: THREE.MeshStandardMaterial;
  matDarkSteel: THREE.MeshStandardMaterial;
  matSteel: THREE.MeshStandardMaterial;
  matAluminum: THREE.MeshStandardMaterial;
  matFabricCream: THREE.MeshStandardMaterial;
  matDuvet: THREE.MeshStandardMaterial;
  matPillowAccent: THREE.MeshStandardMaterial;
  matPot: THREE.MeshStandardMaterial;
  matSoil: THREE.MeshStandardMaterial;
  matLeaf1: THREE.MeshStandardMaterial;
  matLeaf2: THREE.MeshStandardMaterial;
  matCabinetSage: THREE.MeshStandardMaterial;
  matCabinetTrim: THREE.MeshStandardMaterial;
  matMarble: THREE.MeshStandardMaterial;
  matCeramic: THREE.MeshStandardMaterial;
  matCushion: THREE.MeshStandardMaterial;
  matFridge: THREE.MeshStandardMaterial;
  matFridgeTrim: THREE.MeshStandardMaterial;
  matGallon: THREE.MeshStandardMaterial;
  matGlass: THREE.MeshStandardMaterial;
  matWater: THREE.MeshStandardMaterial;
  clockDialTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createDecorLibraryContext(maxAniso: number): DecorLibraryContext {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const texLoader = new THREE.TextureLoader();
  const loadArt = (url: string) => {
    const tex = texLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return track(tex);
  };

  const artNatureTex = loadArt(paintingNatureUrl);
  const artCatTex = loadArt(paintingCatUrl);
  const oakTex = track(makeWoodTexture('#c39467', '#7b532f', maxAniso, 6));
  const darkOakTex = track(makeWoodTexture('#8c6242', '#523620', maxAniso, 5));
  const marbleTex = track(makeMarbleCounterTexture(maxAniso));
  const clockDialTex = track(makeWallClockDialTexture(maxAniso));

  const matTrim = track(new THREE.MeshStandardMaterial({ color: '#f6f1e9', roughness: 0.58, metalness: 0.0 }));
  const matOak = track(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.54, metalness: 0.02 }));
  const matDarkOak = track(new THREE.MeshStandardMaterial({ map: darkOakTex, roughness: 0.58, metalness: 0.02 }));
  const matBrass = track(new THREE.MeshStandardMaterial({ color: '#d4af64', roughness: 0.24, metalness: 0.88 }));
  const matMetal = track(new THREE.MeshStandardMaterial({ color: '#3b414c', roughness: 0.34, metalness: 0.78 }));
  const matDarkSteel = track(new THREE.MeshStandardMaterial({ color: '#313742', roughness: 0.36, metalness: 0.75 }));
  const matSteel = track(new THREE.MeshStandardMaterial({ color: '#cfd4dc', roughness: 0.24, metalness: 0.88 }));
  const matAluminum = track(new THREE.MeshStandardMaterial({ color: '#ced3db', roughness: 0.28, metalness: 0.85 }));
  const matFabricCream = track(new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.92, metalness: 0.0 }));
  const matDuvet = track(new THREE.MeshStandardMaterial({ color: '#8ba393', roughness: 0.9, metalness: 0.0 }));
  const matPillowAccent = track(new THREE.MeshStandardMaterial({ color: '#d6a488', roughness: 0.9, metalness: 0.0 }));
  const matPot = track(new THREE.MeshStandardMaterial({ color: '#c47452', roughness: 0.86 }));
  const matSoil = track(new THREE.MeshStandardMaterial({ color: '#3e2d20', roughness: 0.98 }));
  const matLeaf1 = track(new THREE.MeshStandardMaterial({ color: '#5c8d55', roughness: 0.65, side: THREE.DoubleSide }));
  const matLeaf2 = track(new THREE.MeshStandardMaterial({ color: '#477643', roughness: 0.62, side: THREE.DoubleSide }));
  const matCabinetSage = track(new THREE.MeshStandardMaterial({ color: '#8ca394', roughness: 0.62, metalness: 0.02 }));
  const matCabinetTrim = track(new THREE.MeshStandardMaterial({ color: '#799182', roughness: 0.65, metalness: 0.02 }));
  const matMarble = track(new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.26, metalness: 0.04 }));
  const matCeramic = track(new THREE.MeshStandardMaterial({ color: '#faf7f2', roughness: 0.24, metalness: 0.02 }));
  const matCushion = track(new THREE.MeshStandardMaterial({ color: '#7c96a4', roughness: 0.88 }));
  const matFridge = track(new THREE.MeshStandardMaterial({ color: '#dce4df', roughness: 0.30, metalness: 0.18 }));
  const matFridgeTrim = track(new THREE.MeshStandardMaterial({ color: '#c8d3cc', roughness: 0.34, metalness: 0.2 }));
  const matGallon = track(
    new THREE.MeshStandardMaterial({
      color: '#73b8f0',
      transparent: true,
      opacity: 0.66,
      roughness: 0.14,
      metalness: 0.08,
    }),
  );
  const matGlass = track(
    new THREE.MeshStandardMaterial({
      color: '#dceeff',
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  const matWater = track(
    new THREE.MeshStandardMaterial({
      color: '#7cc6f7',
      transparent: true,
      opacity: 0.65,
      roughness: 0.1,
    }),
  );

  return {
    maxAniso,
    artNatureTex,
    artCatTex,
    matTrim,
    matOak,
    matDarkOak,
    matBrass,
    matMetal,
    matDarkSteel,
    matSteel,
    matAluminum,
    matFabricCream,
    matDuvet,
    matPillowAccent,
    matPot,
    matSoil,
    matLeaf1,
    matLeaf2,
    matCabinetSage,
    matCabinetTrim,
    matMarble,
    matCeramic,
    matCushion,
    matFridge,
    matFridgeTrim,
    matGallon,
    matGlass,
    matWater,
    clockDialTex,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface DecorItemInstance {
  uid: string;
  id: DecorItemId;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  updateClock?: (hoursFloat: number) => void;
  updateScreen?: (isNightFactor: number, isUsingPc: boolean, elapsed: number) => void;
  setPaintingArt?: (art: PaintingArtId) => void;
  setLampState?: (on: boolean) => void;
  setKitchenLayout?: (layout: KitchenLayoutOrder) => void;
  setPlateContent?: (content: PlateContentId) => void;
  updateEffects?: (
    dt: number,
    elapsed: number,
    flags: { isCooking: boolean; isWashing: boolean; lightOn: boolean },
  ) => void;
  dispose: () => void;
}

export function spawnDecorItem(
  ctx: DecorLibraryContext,
  id: DecorItemId,
  uid: string,
): DecorItemInstance {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  group.name = `Decor_${id}_${uid}`;
  group.userData.itemUid = uid;
  group.userData.itemId = id;

  const meta = DECOR_LIBRARY[id];
  const hitGeo = track(new THREE.BoxGeometry(meta.halfW * 2, meta.height, meta.halfD * 2));
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitbox = new THREE.Mesh(hitGeo, hitMat);
  hitbox.position.y = meta.surface === 'wall' ? 0 : meta.height / 2;
  hitbox.userData.furnitureId = id;
  hitbox.userData.itemUid = uid;
  hitbox.userData.itemId = id;
  group.add(hitbox);

  const instance: DecorItemInstance = {
    uid,
    id,
    group,
    hitbox,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };

  switch (id) {
    case 'bed': {
      const bedW = 2.02;
      const bedD = 1.12;
      const legGeo = track(new THREE.CylinderGeometry(0.036, 0.028, 0.26, 10));
      for (const lx of [-bedW / 2 + 0.1, bedW / 2 - 0.1]) {
        for (const lz of [-bedD / 2 + 0.1, bedD / 2 - 0.1]) {
          const leg = new THREE.Mesh(legGeo, ctx.matDarkOak);
          leg.position.set(lx, 0.13, lz);
          leg.castShadow = true;
          group.add(leg);
        }
      }
      const bedRail = new THREE.Mesh(track(new THREE.BoxGeometry(bedW, 0.16, bedD)), ctx.matOak);
      bedRail.position.y = 0.22;
      bedRail.castShadow = true;
      bedRail.receiveShadow = true;
      group.add(bedRail);

      const headboard = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.90, bedD + 0.04)), ctx.matDarkOak);
      headboard.position.set(-bedW / 2 + 0.04, 0.45, 0);
      headboard.castShadow = true;
      headboard.receiveShadow = true;
      group.add(headboard);

      const headboardTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.055, bedD + 0.08)), ctx.matOak);
      headboardTop.position.set(-bedW / 2 + 0.04, 0.90, 0);
      group.add(headboardTop);

      const footboard = new THREE.Mesh(track(new THREE.BoxGeometry(0.065, 0.48, bedD + 0.02)), ctx.matDarkOak);
      footboard.position.set(bedW / 2 - 0.032, 0.24, 0);
      footboard.castShadow = true;
      group.add(footboard);

      const mattress = new THREE.Mesh(track(new THREE.BoxGeometry(bedW - 0.14, 0.20, bedD - 0.08)), ctx.matFabricCream);
      mattress.position.set(0, 0.34, 0);
      mattress.castShadow = true;
      mattress.receiveShadow = true;
      group.add(mattress);

      const duvet = new THREE.Mesh(track(new THREE.BoxGeometry(1.30, 0.09, bedD - 0.02)), ctx.matDuvet);
      duvet.position.set(0.30, 0.445, 0);
      duvet.castShadow = true;
      duvet.receiveShadow = true;
      group.add(duvet);

      const duvetFold = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.105, bedD)), ctx.matFabricCream);
      duvetFold.position.set(-0.24, 0.45, 0);
      duvetFold.castShadow = true;
      group.add(duvetFold);

      const pillowGeo = track(new THREE.BoxGeometry(0.42, 0.13, 0.46));
      const pillow1 = new THREE.Mesh(pillowGeo, ctx.matFabricCream);
      pillow1.position.set(-0.68, 0.50, -0.24);
      pillow1.rotation.z = -0.14;
      pillow1.castShadow = true;
      const pillow2 = pillow1.clone();
      pillow2.position.set(-0.68, 0.50, 0.24);
      group.add(pillow1, pillow2);

      const accentPillow = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.22, 0.28)), ctx.matPillowAccent);
      accentPillow.position.set(-0.46, 0.53, 0);
      accentPillow.rotation.z = -0.35;
      accentPillow.castShadow = true;
      group.add(accentPillow);
      break;
    }

    case 'wardrobe': {
      const wdBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.10, 0.58)), ctx.matDarkOak);
      wdBase.position.y = 0.05;
      wdBase.castShadow = true;
      const wdBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 1.88, 0.54)), ctx.matOak);
      wdBody.position.y = 1.04;
      wdBody.castShadow = true;
      wdBody.receiveShadow = true;
      const wdCrown = new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.09, 0.62)), ctx.matDarkOak);
      wdCrown.position.y = 2.01;
      wdCrown.castShadow = true;
      group.add(wdBase, wdBody, wdCrown);

      for (const side of [-1, 1]) {
        const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.53, 1.72, 0.03)), ctx.matOak);
        door.position.set(side * 0.285, 1.04, 0.275);
        door.castShadow = true;
        const inset = new THREE.Mesh(track(new THREE.BoxGeometry(0.41, 1.50, 0.015)), ctx.matDarkOak);
        inset.position.set(side * 0.285, 1.04, 0.288);
        const handle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 10)), ctx.matBrass);
        handle.position.set(side * 0.075, 1.02, 0.312);
        group.add(door, inset, handle);
      }
      break;
    }

    case 'desk': {
      const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.048, 0.62)), ctx.matOak);
      deskTop.position.y = ROOM_BOUNDS.deskTopY - 0.024;
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      group.add(deskTop);

      const dLegGeo = track(new THREE.CylinderGeometry(0.026, 0.019, 0.70, 10));
      for (const lz of [-0.24, 0.24]) {
        const legL = new THREE.Mesh(dLegGeo, ctx.matDarkOak);
        legL.position.set(-0.62, 0.35, lz);
        legL.castShadow = true;
        const legR = new THREE.Mesh(dLegGeo, ctx.matDarkOak);
        legR.position.set(0.62, 0.35, lz);
        legR.castShadow = true;
        group.add(legL, legR);
      }
      const drawerUnit = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.44, 0.52)), ctx.matTrim);
      drawerUnit.position.set(0.46, 0.47, 0);
      drawerUnit.castShadow = true;
      group.add(drawerUnit);

      for (let i = 0; i < 3; i++) {
        const face = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.12, 0.02)), ctx.matOak);
        face.position.set(0.46, 0.61 - i * 0.14, 0.265);
        const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.016, 10, 8)), ctx.matBrass);
        knob.position.set(0.46, 0.61 - i * 0.14, 0.285);
        group.add(face, knob);
      }

      const book1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.18, 0.028, 0.24)),
        track(new THREE.MeshStandardMaterial({ color: '#7896a8', roughness: 0.78 })),
      );
      book1.position.set(-0.56, ROOM_BOUNDS.deskTopY + 0.014, 0.12);
      book1.rotation.y = 0.22;
      const book2 = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.16, 0.024, 0.21)),
        track(new THREE.MeshStandardMaterial({ color: '#d89b86', roughness: 0.8 })),
      );
      book2.position.set(-0.55, ROOM_BOUNDS.deskTopY + 0.04, 0.11);
      book2.rotation.y = -0.1;
      group.add(book1, book2);
      break;
    }

    case 'chair': {
      const baseHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 12)), ctx.matMetal);
      baseHub.position.y = 0.08;
      group.add(baseHub);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.024, 0.032)), ctx.matMetal);
        arm.position.set(Math.cos(a) * 0.12, 0.055, Math.sin(a) * 0.12);
        arm.rotation.y = -a;
        const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 10)), ctx.matMetal);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(Math.cos(a) * 0.23, 0.024, Math.sin(a) * 0.23);
        group.add(arm, wheel);
      }
      const piston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.025, 0.34, 10)), ctx.matAluminum);
      piston.position.y = 0.25;
      group.add(piston);

      const seatMat = track(new THREE.MeshStandardMaterial({ color: '#6b7e8c', roughness: 0.88 }));
      const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.07, 0.44)), seatMat);
      seat.position.y = ROOM_BOUNDS.chairSeatTopY - 0.035;
      seat.castShadow = true;
      seat.receiveShadow = true;
      group.add(seat);

      const backPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.44, 0.035)), ctx.matMetal);
      backPost.position.set(0, 0.60, -0.22);
      backPost.rotation.x = -0.10;
      const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.36, 0.065)), seatMat);
      backrest.position.set(0, 0.72, -0.21);
      backrest.rotation.x = -0.08;
      backrest.castShadow = true;
      group.add(backPost, backrest);

      for (const side of [-1, 1]) {
        const arSupport = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.16, 0.025)), ctx.matMetal);
        arSupport.position.set(side * 0.22, 0.50, -0.02);
        const arTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.025, 0.26)), ctx.matDarkOak);
        arTop.position.set(side * 0.22, 0.585, 0.01);
        group.add(arSupport, arTop);
      }
      break;
    }

    case 'plant':
    case 'kitchen_plant': {
      const saucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.175, 0.145, 0.03, 18)), ctx.matPot);
      saucer.position.y = 0.015;
      const potBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.125, 0.28, 18)), ctx.matPot);
      potBody.position.y = 0.16;
      potBody.castShadow = true;
      potBody.receiveShadow = true;
      const potRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.195, 0.185, 0.05, 18)), ctx.matPot);
      potRim.position.y = 0.29;
      const soil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.168, 0.168, 0.02, 16)), ctx.matSoil);
      soil.position.y = 0.295;
      group.add(saucer, potBody, potRim, soil);

      const foliage = new THREE.Group();
      foliage.position.y = 0.30;
      const leafGeo = track(new THREE.SphereGeometry(0.12, 10, 8));
      leafGeo.scale(0.85, 0.12, 1.35);

      const stemHeights =
        id === 'plant'
          ? [0.28, 0.38, 0.48, 0.34, 0.42, 0.52, 0.30, 0.44]
          : [0.26, 0.36, 0.46, 0.32, 0.40, 0.48, 0.28];
      for (let i = 0; i < stemHeights.length; i++) {
        const a = (i / stemHeights.length) * Math.PI * 2 + (id === 'plant' ? 0.3 : 0.15);
        const h = stemHeights[i];
        const spread = 0.08 + (i % 3) * 0.068;
        const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, h, 6)), ctx.matLeaf2);
        stem.position.set(Math.cos(a) * spread * 0.45, h / 2, Math.sin(a) * spread * 0.45);
        stem.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
        foliage.add(stem);

        const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? ctx.matLeaf1 : ctx.matLeaf2);
        leaf.position.set(Math.cos(a) * spread * 1.15, h * 0.92, Math.sin(a) * spread * 1.15);
        leaf.rotation.set(0.38 + (i % 2) * 0.2, -a + Math.PI / 2, 0);
        leaf.castShadow = true;
        foliage.add(leaf);
      }
      group.add(foliage);
      instance.updateEffects = (_dt, elapsed) => {
        foliage.rotation.z = Math.sin(elapsed * 1.28 + uid.length) * 0.025;
      };
      break;
    }

    case 'lamp': {
      const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.095, 0.025, 16)), ctx.matMetal);
      lampBase.position.y = 0.0125;
      lampBase.castShadow = true;
      const arm1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8)), ctx.matBrass);
      arm1.position.set(-0.02, 0.12, 0);
      arm1.rotation.z = 0.24;
      const joint = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 8)), ctx.matMetal);
      joint.position.set(-0.045, 0.22, 0);
      const arm2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.20, 8)), ctx.matBrass);
      arm2.position.set(0.02, 0.295, 0);
      arm2.rotation.z = -0.68;

      const shadeMat = track(
        new THREE.MeshStandardMaterial({ color: '#e4ba6a', roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide }),
      );
      const shade = new THREE.Mesh(track(new THREE.ConeGeometry(0.092, 0.13, 18, 1, true)), shadeMat);
      shade.position.set(0.11, 0.31, 0);
      shade.rotation.z = 0.42;
      shade.castShadow = true;

      const lampBulbMat = track(
        new THREE.MeshStandardMaterial({
          color: '#fff4d2',
          emissive: '#ffbe66',
          emissiveIntensity: 2.2,
          roughness: 0.2,
        }),
      );
      const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 12, 10)), lampBulbMat);
      bulb.position.set(0.12, 0.275, 0);

      const lampLight = new THREE.PointLight('#ffd28a', 2.4, 4.2, 1.8);
      lampLight.position.set(0.14, 0.24, 0.08);
      group.add(lampBase, arm1, joint, arm2, shade, bulb, lampLight);

      instance.setLampState = (on: boolean) => {
        lampLight.visible = on;
        lampBulbMat.emissiveIntensity = on ? 2.4 : 0.0;
        lampBulbMat.color.set(on ? '#fff4d2' : '#d8d2c6');
      };
      break;
    }

    case 'pc': {
      const laptopBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.018, 0.26)), ctx.matAluminum);
      laptopBase.position.y = 0.009;
      laptopBase.castShadow = true;
      laptopBase.receiveShadow = true;
      const keyboard = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.33, 0.005, 0.13)),
        track(new THREE.MeshStandardMaterial({ color: '#2b303a', roughness: 0.55 })),
      );
      keyboard.position.set(0, 0.019, -0.025);
      const trackpad = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.11, 0.004, 0.065)),
        track(new THREE.MeshStandardMaterial({ color: '#aeb4be', roughness: 0.35, metalness: 0.4 })),
      );
      trackpad.position.set(0, 0.0185, 0.082);

      const lidGrp = new THREE.Group();
      lidGrp.position.set(0, 0.016, -0.125);
      lidGrp.rotation.x = -0.24;
      const lidBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.25, 0.012)), ctx.matAluminum);
      lidBack.position.set(0, 0.125, -0.006);
      lidBack.castShadow = true;

      const pcCanvas = document.createElement('canvas');
      pcCanvas.width = 512;
      pcCanvas.height = 320;
      const pcCtx = pcCanvas.getContext('2d')!;
      drawPcScreen(pcCtx, 9, false, 0);
      const pcTex = track(new THREE.CanvasTexture(pcCanvas));
      pcTex.colorSpace = THREE.SRGBColorSpace;
      pcTex.anisotropy = ctx.maxAniso;

      const pcScreenMat = track(
        new THREE.MeshStandardMaterial({
          map: pcTex,
          emissiveMap: pcTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.55,
          roughness: 0.18,
        }),
      );
      const screenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.35, 0.22)), pcScreenMat);
      screenMesh.position.set(0, 0.128, 0.002);
      lidGrp.add(lidBack, screenMesh);
      group.add(laptopBase, keyboard, trackpad, lidGrp);

      let lastPcDraw = -1;
      let latestHours = 9;
      instance.updateClock = (hoursFloat: number) => {
        latestHours = hoursFloat;
      };
      instance.updateScreen = (isNightFactor: number, isUsingPc: boolean, elapsed: number) => {
        const key = Math.floor(elapsed * (isUsingPc ? 3 : 0.35));
        if (key !== lastPcDraw) {
          lastPcDraw = key;
          drawPcScreen(pcCtx, latestHours, isUsingPc, elapsed);
          pcTex.needsUpdate = true;
        }
        pcScreenMat.emissiveIntensity = THREE.MathUtils.lerp(0.42, isUsingPc ? 1.15 : 0.78, isNightFactor);
      };
      break;
    }

    case 'alarm_clock': {
      const alBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.095, 0.075)), ctx.matDarkOak);
      alBody.position.y = 0.068;
      alBody.castShadow = true;
      const alFootL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.010, 0.028, 8)), ctx.matBrass);
      alFootL.position.set(-0.048, 0.014, 0);
      const alFootR = alFootL.clone();
      alFootR.position.x = 0.048;

      const bellGeo = track(new THREE.SphereGeometry(0.032, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
      const bellL = new THREE.Mesh(bellGeo, ctx.matBrass);
      bellL.position.set(-0.048, 0.128, 0);
      bellL.rotation.z = 0.35;
      const bellR = new THREE.Mesh(bellGeo, ctx.matBrass);
      bellR.position.set(0.048, 0.128, 0);
      bellR.rotation.z = -0.35;

      const hammer = new THREE.Mesh(track(new THREE.SphereGeometry(0.011, 8, 8)), ctx.matBrass);
      hammer.position.set(0, 0.145, 0);

      const alarmCanvas = document.createElement('canvas');
      alarmCanvas.width = 256;
      alarmCanvas.height = 128;
      const alarmCtx = alarmCanvas.getContext('2d')!;
      drawAlarmDisplay(alarmCtx, 9);
      const alarmTex = track(new THREE.CanvasTexture(alarmCanvas));
      alarmTex.colorSpace = THREE.SRGBColorSpace;
      alarmTex.anisotropy = ctx.maxAniso;

      const alScreen = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.128, 0.068)),
        track(
          new THREE.MeshStandardMaterial({
            map: alarmTex,
            emissiveMap: alarmTex,
            emissive: '#ffd58a',
            emissiveIntensity: 0.75,
            roughness: 0.25,
          }),
        ),
      );
      alScreen.position.set(0, 0.068, 0.039);
      group.add(alBody, alFootL, alFootR, bellL, bellR, hammer, alScreen);

      let lastMin = -1;
      instance.updateClock = (hoursFloat: number) => {
        const wrapped = ((hoursFloat % 24) + 24) % 24;
        const totalMin = Math.floor(wrapped * 60);
        if (totalMin !== lastMin) {
          lastMin = totalMin;
          drawAlarmDisplay(alarmCtx, wrapped);
          alarmTex.needsUpdate = true;
        }
      };
      break;
    }

    case 'painting': {
      const pFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.90, 0.62, 0.04)), ctx.matDarkOak);
      pFrame.castShadow = true;
      const pMatBoard = new THREE.Mesh(track(new THREE.PlaneGeometry(0.80, 0.52)), ctx.matFabricCream);
      pMatBoard.position.z = 0.022;
      const pArtMat = track(
        new THREE.MeshStandardMaterial({ map: ctx.artNatureTex, roughness: 0.78 }),
      );
      const pArt = new THREE.Mesh(track(new THREE.PlaneGeometry(0.74, 0.46)), pArtMat);
      pArt.position.z = 0.025;
      group.add(pFrame, pMatBoard, pArt);

      instance.setPaintingArt = (art: PaintingArtId) => {
        pArtMat.map = art === 'nature' ? ctx.artNatureTex : ctx.artCatTex;
        pArtMat.needsUpdate = true;
      };
      break;
    }

    case 'wall_clock': {
      const wcRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.21, 0.048, 28)), ctx.matDarkOak);
      wcRim.rotation.x = Math.PI / 2;
      wcRim.castShadow = true;
      const wcFace = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.185, 28)),
        track(new THREE.MeshStandardMaterial({ map: ctx.clockDialTex, roughness: 0.42 })),
      );
      wcFace.position.z = 0.026;

      const hourPivot = new THREE.Group();
      hourPivot.position.z = 0.032;
      const hourHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 0.095, 0.006)), ctx.matMetal);
      hourHand.position.y = 0.04;
      hourPivot.add(hourHand);

      const minPivot = new THREE.Group();
      minPivot.position.z = 0.036;
      const minHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.138, 0.005)), ctx.matMetal);
      minHand.position.y = 0.06;
      minPivot.add(minHand);

      const capPin = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 10, 8)), ctx.matBrass);
      capPin.position.z = 0.04;
      group.add(wcRim, wcFace, hourPivot, minPivot, capPin);

      instance.updateClock = (hoursFloat: number) => {
        const wrapped = ((hoursFloat % 24) + 24) % 24;
        const m = (wrapped - Math.floor(wrapped)) * 60;
        hourPivot.rotation.z = -((wrapped % 12) / 12) * Math.PI * 2;
        minPivot.rotation.z = -(m / 60) * Math.PI * 2;
      };
      break;
    }

    case 'kitchen_set': {
      const bayW = 1.32;
      const counterH = ROOM_BOUNDS.kitchenCounterTopY;
      const baseD = 0.64;

      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(4.02, 0.10, baseD - 0.06)), ctx.matDarkOak);
      plinth.position.set(0, 0.05, -0.02);
      group.add(plinth);

      for (const sx of [-2.01, 2.01]) {
        const panel = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, counterH - 0.04, baseD)), ctx.matCabinetTrim);
        panel.position.set(sx, (counterH - 0.04) / 2 + 0.02, 0);
        panel.castShadow = true;
        panel.receiveShadow = true;
        group.add(panel);
      }

      const centerBay = new THREE.Group();
      const cBody = new THREE.Mesh(track(new THREE.BoxGeometry(bayW, counterH - 0.14, baseD - 0.02)), ctx.matCabinetSage);
      cBody.position.set(0, 0.10 + (counterH - 0.14) / 2, 0);
      cBody.castShadow = true;
      cBody.receiveShadow = true;
      centerBay.add(cBody);

      for (const side of [-1, 1]) {
        const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.56, 0.028)), ctx.matCabinetSage);
        door.position.set(side * 0.31, 0.42, baseD / 2 + 0.005);
        const inset = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.44, 0.015)), ctx.matCabinetTrim);
        inset.position.set(side * 0.31, 0.42, baseD / 2 + 0.016);
        const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 8)), ctx.matBrass);
        knob.position.set(side * 0.09, 0.58, baseD / 2 + 0.036);
        centerBay.add(door, inset, knob);
      }
      const cTop = new THREE.Mesh(track(new THREE.BoxGeometry(bayW + 0.04, 0.048, baseD + 0.05)), ctx.matMarble);
      cTop.position.set(0, counterH - 0.024, 0.01);
      cTop.castShadow = true;
      cTop.receiveShadow = true;
      centerBay.add(cTop);

      const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.026, 0.30)), ctx.matOak);
      board.position.set(-0.22, counterH + 0.013, 0.06);
      board.rotation.y = 0.08;
      const crock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.055, 0.14, 14)), ctx.matCeramic);
      crock.position.set(0.32, counterH + 0.07, -0.14);
      for (let s = -1; s <= 1; s++) {
        const spoon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.008, 0.22, 6)), ctx.matDarkOak);
        spoon.position.set(0.32 + s * 0.022, counterH + 0.17, -0.14);
        spoon.rotation.z = s * 0.22;
        centerBay.add(spoon);
      }
      const spice1 = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10)),
        track(new THREE.MeshStandardMaterial({ color: '#d89b72', roughness: 0.45 })),
      );
      spice1.position.set(0.14, counterH + 0.045, -0.16);
      const spice2 = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10)),
        track(new THREE.MeshStandardMaterial({ color: '#7ea290', roughness: 0.45 })),
      );
      spice2.position.set(0.05, counterH + 0.055, -0.17);
      centerBay.add(board, crock, spice1, spice2);
      group.add(centerBay);

      const upperShelf = new THREE.Mesh(track(new THREE.BoxGeometry(3.75, 0.048, 0.24)), ctx.matOak);
      upperShelf.position.set(0, 2.52, -0.20);
      upperShelf.castShadow = true;
      group.add(upperShelf);
      for (const bx of [-1.45, 0, 1.45]) {
        const brk = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.12, 0.18)), ctx.matBrass);
        brk.position.set(bx, 2.44, -0.22);
        group.add(brk);
      }

      // Swappable Stove Module
      const stoveModule = new THREE.Group();
      const sBody = new THREE.Mesh(track(new THREE.BoxGeometry(bayW, counterH - 0.14, baseD - 0.02)), ctx.matSteel);
      sBody.position.set(0, 0.10 + (counterH - 0.14) / 2, 0);
      sBody.castShadow = true;
      sBody.receiveShadow = true;
      stoveModule.add(sBody);

      const ovenGlass = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.92, 0.42, 0.025)),
        track(new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.14, metalness: 0.4 })),
      );
      ovenGlass.position.set(0, 0.37, baseD / 2 + 0.008);
      const ovenHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.86, 10)), ctx.matBrass);
      ovenHandle.rotation.z = Math.PI / 2;
      ovenHandle.position.set(0, 0.62, baseD / 2 + 0.042);
      stoveModule.add(ovenGlass, ovenHandle);

      for (let k = 0; k < 4; k++) {
        const knob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 12)), ctx.matDarkSteel);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(-0.34 + k * 0.225, 0.74, baseD / 2 + 0.02);
        stoveModule.add(knob);
      }

      const sTop = new THREE.Mesh(track(new THREE.BoxGeometry(bayW + 0.04, 0.048, baseD + 0.05)), ctx.matDarkSteel);
      sTop.position.set(0, counterH - 0.024, 0.01);
      sTop.castShadow = true;
      sTop.receiveShadow = true;
      stoveModule.add(sTop);

      const burnerGlowMat = track(
        new THREE.MeshStandardMaterial({
          color: '#2c3038',
          emissive: '#ff6a2b',
          emissiveIntensity: 0.0,
          roughness: 0.4,
        }),
      );
      const burnerCoords: Array<[number, number]> = [
        [-0.30, -0.10],
        [0.30, -0.10],
        [-0.30, 0.14],
        [0.30, 0.14],
      ];
      for (const [bx, bz] of burnerCoords) {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.095, 0.016, 8, 18)), ctx.matDarkSteel);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(bx, counterH + 0.012, bz);
        const flame = new THREE.Mesh(track(new THREE.RingGeometry(0.052, 0.088, 16)), burnerGlowMat);
        flame.rotation.x = -Math.PI / 2;
        flame.position.set(bx, counterH + 0.008, bz);
        stoveModule.add(ring, flame);
      }

      const potBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.135, 0.15, 18)), ctx.matSteel);
      potBody.position.set(-0.30, counterH + 0.085, 0.14);
      potBody.castShadow = true;
      const potLid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.145, 0.025, 18)), ctx.matBrass);
      potLid.position.set(-0.30, counterH + 0.165, 0.14);
      const pan = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.115, 0.045, 18)), ctx.matDarkSteel);
      pan.position.set(0.30, counterH + 0.032, 0.14);
      const panHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8)), ctx.matDarkOak);
      panHandle.rotation.z = Math.PI / 2;
      panHandle.position.set(0.49, counterH + 0.045, 0.14);
      stoveModule.add(potBody, potLid, pan, panHandle);

      const hoodFlue = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.92, 0.24)), ctx.matSteel);
      hoodFlue.position.set(0, 2.55, -0.18);
      const hoodCanopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.56, 0.22, 4)), ctx.matSteel);
      hoodCanopy.rotation.y = Math.PI / 4;
      hoodCanopy.scale.set(1.38, 1, 0.72);
      hoodCanopy.position.set(0, 2.02, -0.02);
      hoodCanopy.castShadow = true;
      const hoodLampMat = track(
        new THREE.MeshStandardMaterial({ color: '#fff3ce', emissive: '#ffd27a', emissiveIntensity: 1.1, roughness: 0.2 }),
      );
      const hoodLightBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.018, 0.08)), hoodLampMat);
      hoodLightBar.position.set(0, 1.91, -0.04);
      stoveModule.add(hoodFlue, hoodCanopy, hoodLightBar);

      const steamSprites: THREE.Sprite[] = [
        makeSoftCircleSprite('rgba(255,255,255,0.68)'),
        makeSoftCircleSprite('rgba(255,255,255,0.58)'),
        makeSoftCircleSprite('rgba(255,255,255,0.5)'),
      ];
      steamSprites.forEach((sp) => {
        sp.visible = false;
        track(sp.material);
        if (sp.material.map) track(sp.material.map);
        stoveModule.add(sp);
      });

      // Swappable Sink Module
      const sinkModule = new THREE.Group();
      const skBody = new THREE.Mesh(track(new THREE.BoxGeometry(bayW, counterH - 0.14, baseD - 0.02)), ctx.matCabinetSage);
      skBody.position.set(0, 0.10 + (counterH - 0.14) / 2, 0);
      skBody.castShadow = true;
      skBody.receiveShadow = true;
      sinkModule.add(skBody);

      for (const side of [-1, 1]) {
        const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.56, 0.028)), ctx.matCabinetSage);
        door.position.set(side * 0.31, 0.42, baseD / 2 + 0.005);
        const inset = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.44, 0.015)), ctx.matCabinetTrim);
        inset.position.set(side * 0.31, 0.42, baseD / 2 + 0.016);
        const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 8)), ctx.matBrass);
        knob.position.set(side * 0.09, 0.58, baseD / 2 + 0.036);
        sinkModule.add(door, inset, knob);
      }

      const skTop = new THREE.Mesh(track(new THREE.BoxGeometry(bayW + 0.04, 0.048, baseD + 0.05)), ctx.matMarble);
      skTop.position.set(0, counterH - 0.024, 0.01);
      skTop.castShadow = true;
      skTop.receiveShadow = true;
      sinkModule.add(skTop);

      const sinkRim = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.028, 0.44)), ctx.matSteel);
      sinkRim.position.set(-0.14, counterH + 0.006, 0.02);
      const sinkBasin = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.66, 0.018, 0.34)),
        track(new THREE.MeshStandardMaterial({ color: '#8f98a2', roughness: 0.25, metalness: 0.8 })),
      );
      sinkBasin.position.set(-0.14, counterH + 0.014, 0.02);
      const sinkDrain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12)), ctx.matDarkSteel);
      sinkDrain.position.set(-0.14, counterH + 0.018, 0.02);
      sinkModule.add(sinkRim, sinkBasin, sinkDrain);

      const faucetStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.022, 0.22, 12)), ctx.matBrass);
      faucetStem.position.set(-0.14, counterH + 0.11, -0.17);
      const faucetArc = new THREE.Mesh(track(new THREE.TorusGeometry(0.088, 0.015, 10, 18, Math.PI)), ctx.matBrass);
      faucetArc.rotation.y = Math.PI / 2;
      faucetArc.position.set(-0.14, counterH + 0.22, -0.082);
      const lever = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.085, 8)), ctx.matBrass);
      lever.rotation.z = -0.8;
      lever.position.set(-0.04, counterH + 0.08, -0.17);
      sinkModule.add(faucetStem, faucetArc, lever);

      const rackBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.022, 0.30)), ctx.matDarkSteel);
      rackBase.position.set(0.42, counterH + 0.012, 0.02);
      sinkModule.add(rackBase);
      for (let p = 0; p < 3; p++) {
        const drPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.105, 0.016, 18)), ctx.matCeramic);
        drPlate.rotation.z = Math.PI / 2 - 0.16;
        drPlate.position.set(0.34 + p * 0.068, counterH + 0.115, 0.02);
        sinkModule.add(drPlate);
      }
      const soapBottle = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.028, 0.030, 0.13, 12)),
        track(new THREE.MeshStandardMaterial({ color: '#c48f6e', roughness: 0.3 })),
      );
      soapBottle.position.set(-0.56, counterH + 0.065, -0.14);
      sinkModule.add(soapBottle);

      const waterStreamMat = track(
        new THREE.MeshBasicMaterial({ color: '#9bd8ff', transparent: true, opacity: 0.72, depthWrite: false }),
      );
      const waterStream = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.014, 0.21, 8)), waterStreamMat);
      waterStream.position.set(-0.14, counterH + 0.115, 0.006);
      waterStream.visible = false;
      sinkModule.add(waterStream);

      const bubbleSprites: THREE.Sprite[] = [
        makeSoftCircleSprite('rgba(195,235,255,0.88)'),
        makeSoftCircleSprite('rgba(235,250,255,0.88)'),
        makeSoftCircleSprite('rgba(180,225,255,0.82)'),
      ];
      bubbleSprites.forEach((b) => {
        b.visible = false;
        track(b.material);
        if (b.material.map) track(b.material.map);
        sinkModule.add(b);
      });

      let targetStoveX = -ROOM_BOUNDS.kitchenModuleOffsetX;
      let targetSinkX = ROOM_BOUNDS.kitchenModuleOffsetX;
      stoveModule.position.x = targetStoveX;
      sinkModule.position.x = targetSinkX;
      group.add(stoveModule, sinkModule);

      instance.setKitchenLayout = (layout: KitchenLayoutOrder) => {
        targetStoveX = layout === 'stove_left' ? -ROOM_BOUNDS.kitchenModuleOffsetX : ROOM_BOUNDS.kitchenModuleOffsetX;
        targetSinkX = layout === 'stove_left' ? ROOM_BOUNDS.kitchenModuleOffsetX : -ROOM_BOUNDS.kitchenModuleOffsetX;
      };
      instance.updateEffects = (dt, elapsed, flags) => {
        stoveModule.position.x = THREE.MathUtils.damp(stoveModule.position.x, targetStoveX, 8, dt);
        sinkModule.position.x = THREE.MathUtils.damp(sinkModule.position.x, targetSinkX, 8, dt);
        hoodLampMat.emissiveIntensity = flags.lightOn ? 1.2 : 0.15;

        burnerGlowMat.emissiveIntensity = flags.isCooking ? 1.65 + Math.sin(elapsed * 9) * 0.25 : 0.0;
        steamSprites.forEach((sp, idx) => {
          sp.visible = flags.isCooking;
          if (flags.isCooking) {
            const ph = (elapsed * 0.72 + idx * 0.33) % 1;
            sp.position.set(
              -0.30 + Math.sin(ph * Math.PI * 2 + idx) * 0.05,
              counterH + 0.22 + ph * 0.42,
              0.14,
            );
            const sc = 0.12 + ph * 0.20;
            sp.scale.set(sc, sc, 1);
            sp.material.opacity = Math.sin(ph * Math.PI) * 0.75;
          }
        });

        waterStream.visible = flags.isWashing;
        if (flags.isWashing) {
          waterStream.scale.x = 0.85 + Math.sin(elapsed * 18) * 0.18;
          waterStream.scale.z = 0.85 + Math.cos(elapsed * 18) * 0.18;
        }
        bubbleSprites.forEach((b, idx) => {
          b.visible = flags.isWashing;
          if (flags.isWashing) {
            const ph = (elapsed * 0.95 + idx * 0.33) % 1;
            b.position.set(
              -0.14 + Math.sin(elapsed * 3 + idx * 2) * 0.12,
              counterH + 0.04 + ph * 0.18,
              0.02 + Math.cos(elapsed * 2.5 + idx) * 0.06,
            );
            const sc = 0.05 + ph * 0.05;
            b.scale.set(sc, sc, 1);
            b.material.opacity = Math.sin(ph * Math.PI) * 0.85;
          }
        });
      };
      break;
    }

    case 'dining_table': {
      const dtW = 1.56;
      const dtD = 0.88;
      const dtH = ROOM_BOUNDS.diningTableTopY;
      const dtTop = new THREE.Mesh(track(new THREE.BoxGeometry(dtW, 0.052, dtD)), ctx.matOak);
      dtTop.position.y = dtH - 0.026;
      dtTop.castShadow = true;
      dtTop.receiveShadow = true;
      group.add(dtTop);

      const apron = new THREE.Mesh(track(new THREE.BoxGeometry(dtW - 0.18, 0.085, dtD - 0.18)), ctx.matDarkOak);
      apron.position.y = dtH - 0.088;
      group.add(apron);

      const dtLegGeo = track(new THREE.CylinderGeometry(0.036, 0.024, dtH - 0.05, 10));
      for (const lx of [-dtW / 2 + 0.12, dtW / 2 - 0.12]) {
        for (const lz of [-dtD / 2 + 0.12, dtD / 2 - 0.12]) {
          const leg = new THREE.Mesh(dtLegGeo, ctx.matDarkOak);
          leg.position.set(lx, (dtH - 0.05) / 2, lz);
          leg.castShadow = true;
          group.add(leg);
        }
      }

      const tableRunner = new THREE.Mesh(
        track(new THREE.BoxGeometry(dtW - 0.12, 0.006, 0.28)),
        track(new THREE.MeshStandardMaterial({ color: '#f3ede2', roughness: 0.94 })),
      );
      tableRunner.position.y = dtH + 0.003;
      group.add(tableRunner);

      const vase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.034, 0.12, 14)), ctx.matCeramic);
      vase.position.set(0.0, dtH + 0.06, -0.22);
      const bloom1 = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.048, 10, 8)),
        track(new THREE.MeshStandardMaterial({ color: '#e59a86', roughness: 0.8 })),
      );
      bloom1.position.set(-0.025, dtH + 0.145, -0.21);
      const bloom2 = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.042, 10, 8)),
        track(new THREE.MeshStandardMaterial({ color: '#f3cf7a', roughness: 0.8 })),
      );
      bloom2.position.set(0.028, dtH + 0.135, -0.23);
      group.add(vase, bloom1, bloom2);
      break;
    }

    case 'dining_chair': {
      const legGeo = track(new THREE.CylinderGeometry(0.022, 0.018, ROOM_BOUNDS.diningChairSeatTopY, 8));
      for (const lx of [-0.18, 0.18]) {
        for (const lz of [-0.18, 0.18]) {
          const l = new THREE.Mesh(legGeo, ctx.matDarkOak);
          l.position.set(lx, ROOM_BOUNDS.diningChairSeatTopY / 2, lz);
          l.castShadow = true;
          group.add(l);
        }
      }
      const seatFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.04, 0.42)), ctx.matOak);
      seatFrame.position.y = ROOM_BOUNDS.diningChairSeatTopY - 0.02;
      const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.035, 0.38)), ctx.matCushion);
      cushion.position.y = ROOM_BOUNDS.diningChairSeatTopY + 0.01;
      group.add(seatFrame, cushion);

      for (const sx of [-0.18, 0.18]) {
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.020, 0.020, 0.46, 8)), ctx.matDarkOak);
        post.position.set(sx, ROOM_BOUNDS.diningChairSeatTopY + 0.22, -0.18);
        group.add(post);
      }
      for (let r = 0; r < 2; r++) {
        const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.06, 0.022)), ctx.matOak);
        slat.position.set(0, ROOM_BOUNDS.diningChairSeatTopY + 0.24 + r * 0.14, -0.18);
        group.add(slat);
      }
      break;
    }

    case 'fridge': {
      const fridgeBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.88, 0.62)), ctx.matFridge);
      fridgeBody.position.y = 0.96;
      fridgeBody.castShadow = true;
      fridgeBody.receiveShadow = true;
      group.add(fridgeBody);
      for (const fx of [-0.28, 0.28]) {
        for (const fz of [-0.22, 0.22]) {
          const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.03, 0.05, 10)), ctx.matDarkSteel);
          foot.position.set(fx, 0.025, fz);
          group.add(foot);
        }
      }
      const upperDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 1.12, 0.04)), ctx.matFridge);
      upperDoor.position.set(0, 1.30, 0.32);
      upperDoor.castShadow = true;
      const lowerDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.66, 0.04)), ctx.matFridgeTrim);
      lowerDoor.position.set(0, 0.37, 0.32);
      lowerDoor.castShadow = true;
      const doorSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.018, 0.02)), ctx.matDarkSteel);
      doorSeam.position.set(0, 0.72, 0.325);
      const handleUp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 10)), ctx.matBrass);
      handleUp.position.set(0.26, 1.18, 0.365);
      const handleLo = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 10)), ctx.matBrass);
      handleLo.position.set(0.26, 0.48, 0.365);
      const iceSlot = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.18, 0.24, 0.018)),
        track(new THREE.MeshStandardMaterial({ color: '#2b323d', roughness: 0.22, metalness: 0.5 })),
      );
      iceSlot.position.set(-0.14, 1.24, 0.336);
      const iceGlow = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.10, 0.014, 0.01)),
        track(new THREE.MeshStandardMaterial({ color: '#a8e6ff', emissive: '#6ad1ff', emissiveIntensity: 0.8 })),
      );
      iceGlow.position.set(-0.14, 1.33, 0.344);
      group.add(upperDoor, lowerDoor, doorSeam, handleUp, handleLo, iceSlot, iceGlow);
      break;
    }

    case 'water_dispenser': {
      const dispBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.90, 0.36)), ctx.matTrim);
      dispBody.position.y = 0.45;
      dispBody.castShadow = true;
      dispBody.receiveShadow = true;
      const dispRecess = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.22, 0.06)), ctx.matDarkSteel);
      dispRecess.position.set(0, 0.68, 0.165);
      const dispTray = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.032, 0.12)), ctx.matSteel);
      dispTray.position.set(0, 0.56, 0.20);
      const tapHot = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8)),
        track(new THREE.MeshStandardMaterial({ color: '#df6c5c', roughness: 0.35 })),
      );
      tapHot.rotation.x = Math.PI / 2;
      tapHot.position.set(-0.065, 0.74, 0.195);
      const tapCold = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8)),
        track(new THREE.MeshStandardMaterial({ color: '#5c9de0', roughness: 0.35 })),
      );
      tapCold.rotation.x = Math.PI / 2;
      tapCold.position.set(0.065, 0.74, 0.195);
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.155, 0.055, 16)), ctx.matSteel);
      collar.position.y = 0.925;
      const gallonBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.135, 0.32, 18)), ctx.matGallon);
      gallonBase.position.y = 1.11;
      const gallonTop = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
        ctx.matGallon,
      );
      gallonTop.position.y = 1.26;
      const gallonRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.136, 0.009, 6, 18)), ctx.matGallon);
      gallonRing.rotation.x = Math.PI / 2;
      gallonRing.position.y = 1.12;
      group.add(dispBody, dispRecess, dispTray, tapHot, tapCold, collar, gallonBase, gallonTop, gallonRing);
      break;
    }

    case 'plate': {
      const plateRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.105, 0.022, 22)), ctx.matCeramic);
      plateRim.position.y = 0.011;
      plateRim.castShadow = true;
      const plateWell = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.105, 0.095, 0.008, 20)),
        track(new THREE.MeshStandardMaterial({ color: '#e9e4da', roughness: 0.28 })),
      );
      plateWell.position.y = 0.021;
      group.add(plateRim, plateWell);

      const plateFoodGroup = new THREE.Group();
      const rice = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.056, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
        track(new THREE.MeshStandardMaterial({ color: '#fbf9f4', roughness: 0.85 })),
      );
      rice.position.set(-0.042, 0.024, -0.012);
      const steak = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.088, 0.024, 0.064)),
        track(new THREE.MeshStandardMaterial({ color: '#8f4d2e', roughness: 0.55 })),
      );
      steak.position.set(0.04, 0.036, 0.015);
      steak.rotation.y = 0.25;
      const eggWhite = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.036, 0.038, 0.008, 12)),
        track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })),
      );
      eggWhite.position.set(0.018, 0.027, -0.052);
      const eggYolk = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.016, 10, 8)),
        track(new THREE.MeshStandardMaterial({ color: '#f5b324', roughness: 0.28 })),
      );
      eggYolk.position.set(0.018, 0.033, -0.052);
      eggYolk.scale.y = 0.65;
      const brocMat = track(new THREE.MeshStandardMaterial({ color: '#4c8540', roughness: 0.85 }));
      const broc1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 8, 8)), brocMat);
      broc1.position.set(-0.048, 0.042, 0.05);
      const broc2 = new THREE.Mesh(track(new THREE.SphereGeometry(0.020, 8, 8)), brocMat);
      broc2.position.set(-0.02, 0.040, 0.062);
      plateFoodGroup.add(rice, steak, eggWhite, eggYolk, broc1, broc2);
      group.add(plateFoodGroup);

      const plateFruitGroup = new THREE.Group();
      const apple = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.042, 12, 10)),
        track(new THREE.MeshStandardMaterial({ color: '#d93f3b', roughness: 0.36 })),
      );
      apple.position.set(-0.042, 0.062, -0.015);
      const appleStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 6)), ctx.matDarkOak);
      appleStem.position.set(-0.042, 0.106, -0.015);
      const orange = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.039, 12, 10)),
        track(new THREE.MeshStandardMaterial({ color: '#f08a24', roughness: 0.62 })),
      );
      orange.position.set(0.044, 0.059, -0.018);
      const banana = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.062, 0.014, 8, 16, Math.PI * 0.72)),
        track(new THREE.MeshStandardMaterial({ color: '#f2d04e', roughness: 0.65 })),
      );
      banana.rotation.set(Math.PI / 2, 0, -0.6);
      banana.position.set(0.0, 0.038, 0.038);
      const grapeMat = track(new THREE.MeshStandardMaterial({ color: '#6e428f', roughness: 0.32 }));
      for (let g = 0; g < 4; g++) {
        const gr = new THREE.Mesh(track(new THREE.SphereGeometry(0.015, 8, 8)), grapeMat);
        gr.position.set(-0.008 + (g % 2) * 0.022, 0.042 + Math.floor(g / 2) * 0.016, 0.038 + (g % 2) * 0.014);
        plateFruitGroup.add(gr);
      }
      plateFruitGroup.add(apple, appleStem, orange, banana);
      plateFruitGroup.visible = false;
      group.add(plateFruitGroup);

      instance.setPlateContent = (content: PlateContentId) => {
        plateFoodGroup.visible = content === 'food';
        plateFruitGroup.visible = content === 'fruit';
      };
      break;
    }

    case 'glass': {
      const gWall = new THREE.Mesh(track(new THREE.CylinderGeometry(0.040, 0.032, 0.115, 16, 1, true)), ctx.matGlass);
      gWall.position.y = 0.058;
      const gBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.033, 0.033, 0.012, 16)), ctx.matGlass);
      gBase.position.y = 0.006;
      const gWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.030, 0.072, 14)), ctx.matWater);
      gWater.position.y = 0.042;
      group.add(gBase, gWall, gWater);
      break;
    }

    case 'pitcher': {
      const pBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.082, 0.19, 18, 1, true)), ctx.matGlass);
      pBody.position.y = 0.105;
      const pBottom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.078, 0.014, 18)), ctx.matGlass);
      pBottom.position.y = 0.007;
      const pWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.066, 0.076, 0.13, 16)), ctx.matWater);
      pWater.position.y = 0.075;
      const pLid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.066, 0.022, 18)), ctx.matTrim);
      pLid.position.y = 0.205;
      const pKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 10, 8)), ctx.matBrass);
      pKnob.position.y = 0.225;
      const pHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.048, 0.010, 8, 16, Math.PI)), ctx.matGlass);
      pHandle.rotation.z = -Math.PI / 2;
      pHandle.position.set(0.078, 0.115, 0);
      const pSpout = new THREE.Mesh(track(new THREE.ConeGeometry(0.022, 0.045, 8)), ctx.matGlass);
      pSpout.rotation.z = Math.PI / 2.2;
      pSpout.position.set(-0.078, 0.175, 0);
      group.add(pBottom, pBody, pWater, pLid, pKnob, pHandle, pSpout);
      break;
    }
  }

  return instance;
}

export interface RoomItemManager {
  instances: Map<string, DecorItemInstance>;
  sync: (
    placedItems: PlacedDecorItem[],
    carriedUid: string | null,
    state: {
      lampOn: boolean;
      paintingArt: PaintingArtId;
      kitchenLayout: KitchenLayoutOrder;
      plateContent: PlateContentId;
      timeHours: number;
    },
  ) => void;
  getHitboxes: (windowHitbox: THREE.Mesh) => THREE.Mesh[];
  getGroup: (uid: string) => THREE.Group | undefined;
  setLampStateAll: (on: boolean) => void;
  setPaintingArtAll: (art: PaintingArtId) => void;
  setKitchenLayoutAll: (layout: KitchenLayoutOrder) => void;
  setPlateContentAll: (content: PlateContentId) => void;
  updateClocksAll: (hoursFloat: number) => void;
  updateScreensAll: (nightFactor: number, isUsingPc: boolean, elapsed: number) => void;
  updateEffectsAll: (
    dt: number,
    elapsed: number,
    flags: { isCooking: boolean; isWashing: boolean; lightOn: boolean },
  ) => void;
  dispose: () => void;
}

export function createRoomItemManager(
  roomGroup: THREE.Group,
  ctx: DecorLibraryContext,
): RoomItemManager {
  const instances = new Map<string, DecorItemInstance>();

  const sync: RoomItemManager['sync'] = (placedItems, carriedUid, state) => {
    const activeUids = new Set(placedItems.map((it) => it.uid));

    for (const [uid, inst] of instances.entries()) {
      if (!activeUids.has(uid)) {
        roomGroup.remove(inst.group);
        inst.dispose();
        instances.delete(uid);
      }
    }

    for (const item of placedItems) {
      let inst = instances.get(item.uid);
      if (!inst || inst.id !== item.id) {
        if (inst) {
          roomGroup.remove(inst.group);
          inst.dispose();
        }
        inst = spawnDecorItem(ctx, item.id, item.uid);
        inst.setLampState?.(state.lampOn);
        inst.setPaintingArt?.(state.paintingArt);
        inst.setKitchenLayout?.(state.kitchenLayout);
        inst.setPlateContent?.(state.plateContent);
        inst.updateClock?.(state.timeHours);
        instances.set(item.uid, inst);
        roomGroup.add(inst.group);
      }
      if (carriedUid !== item.uid) {
        inst.group.position.set(item.x, item.y, item.z);
        inst.group.rotation.set(0, item.rotY, 0);
      }
    }
  };

  return {
    instances,
    sync,
    getHitboxes: (windowHitbox: THREE.Mesh) => {
      const list: THREE.Mesh[] = [windowHitbox];
      for (const inst of instances.values()) list.push(inst.hitbox);
      return list;
    },
    getGroup: (uid: string) => instances.get(uid)?.group,
    setLampStateAll: (on) => {
      for (const inst of instances.values()) inst.setLampState?.(on);
    },
    setPaintingArtAll: (art) => {
      for (const inst of instances.values()) inst.setPaintingArt?.(art);
    },
    setKitchenLayoutAll: (layout) => {
      for (const inst of instances.values()) inst.setKitchenLayout?.(layout);
    },
    setPlateContentAll: (content) => {
      for (const inst of instances.values()) inst.setPlateContent?.(content);
    },
    updateClocksAll: (hoursFloat) => {
      for (const inst of instances.values()) inst.updateClock?.(hoursFloat);
    },
    updateScreensAll: (nightFactor, isUsingPc, elapsed) => {
      for (const inst of instances.values()) inst.updateScreen?.(nightFactor, isUsingPc, elapsed);
    },
    updateEffectsAll: (dt, elapsed, flags) => {
      for (const inst of instances.values()) inst.updateEffects?.(dt, elapsed, flags);
    },
    dispose: () => {
      for (const inst of instances.values()) {
        roomGroup.remove(inst.group);
        inst.dispose();
      }
      instances.clear();
    },
  };
}
