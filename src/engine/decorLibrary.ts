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
  ctx.fillStyle = '#e0dcd4';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = 'rgba(130, 122, 112, 0.24)';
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
  ctx.fillStyle = '#e7e1d6';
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

function makeLivingRugTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d7cec0';
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = '#7e9386';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 472, 280);

  ctx.strokeStyle = '#cfa085';
  ctx.lineWidth = 4;
  ctx.strokeRect(38, 38, 436, 244);

  ctx.strokeStyle = 'rgba(130, 118, 102, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 320);
    ctx.stroke();
  }
  for (let y = 0; y < 320; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(143, 163, 150, 0.45)';
  ctx.lineWidth = 3;
  for (let dx = 106; dx <= 406; dx += 75) {
    ctx.beginPath();
    ctx.moveTo(dx, 132);
    ctx.lineTo(dx + 24, 160);
    ctx.lineTo(dx, 188);
    ctx.lineTo(dx - 24, 160);
    ctx.closePath();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function drawTvScreen(
  ctx: CanvasRenderingContext2D,
  tvOn: boolean,
  elapsed: number,
) {
  if (!tvOn) {
    const offGrd = ctx.createLinearGradient(0, 0, 512, 288);
    offGrd.addColorStop(0, '#121620');
    offGrd.addColorStop(1, '#1d2230');
    ctx.fillStyle = offGrd;
    ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(220, 0);
    ctx.lineTo(90, 288);
    ctx.lineTo(0, 288);
    ctx.closePath();
    ctx.fill();
    return;
  }

  const sky = ctx.createLinearGradient(0, 0, 0, 200);
  sky.addColorStop(0, '#4a8fd9');
  sky.addColorStop(0.6, '#8bd1f2');
  sky.addColorStop(1, '#ffe4b5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 200);

  // Moving clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const cx1 = ((elapsed * 18) % 620) - 80;
  ctx.beginPath();
  ctx.ellipse(cx1, 64, 48, 18, 0, 0, Math.PI * 2);
  ctx.ellipse(cx1 + 26, 56, 30, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  const cx2 = ((elapsed * 11 + 260) % 620) - 80;
  ctx.beginPath();
  ctx.ellipse(cx2, 92, 40, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sun
  ctx.fillStyle = '#fff5b8';
  ctx.beginPath();
  ctx.arc(392, 72, 24, 0, Math.PI * 2);
  ctx.fill();

  // Distant coastal hills
  ctx.fillStyle = '#538a7c';
  ctx.beginPath();
  ctx.moveTo(0, 200);
  ctx.lineTo(95, 142);
  ctx.lineTo(220, 182);
  ctx.lineTo(355, 134);
  ctx.lineTo(512, 178);
  ctx.lineTo(512, 200);
  ctx.closePath();
  ctx.fill();

  // Ocean waves
  const sea = ctx.createLinearGradient(0, 195, 0, 288);
  sea.addColorStop(0, '#2a85b8');
  sea.addColorStop(1, '#1d5f8c');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 195, 512, 93);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const wy = 212 + i * 20;
    const shift = Math.sin(elapsed * 2.2 + i) * 16;
    ctx.beginPath();
    ctx.moveTo(30 + shift, wy);
    ctx.quadraticCurveTo(140 + shift, wy - 6, 250 + shift, wy);
    ctx.quadraticCurveTo(360 + shift, wy + 6, 470 + shift, wy);
    ctx.stroke();
  }

  // Channel badge
  ctx.fillStyle = 'rgba(18, 22, 34, 0.65)';
  ctx.fillRect(16, 16, 118, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Plus Jakarta Sans, sans-serif';
  ctx.fillText('CH 01 · COASTAL', 24, 33);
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

  const matTrim = track(new THREE.MeshStandardMaterial({ color: '#ddd4c6', roughness: 0.68, metalness: 0.0 }));
  const matOak = track(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.56, metalness: 0.02 }));
  const matDarkOak = track(new THREE.MeshStandardMaterial({ map: darkOakTex, roughness: 0.6, metalness: 0.02 }));
  const matBrass = track(new THREE.MeshStandardMaterial({ color: '#c49f58', roughness: 0.28, metalness: 0.84 }));
  const matMetal = track(new THREE.MeshStandardMaterial({ color: '#3b414c', roughness: 0.36, metalness: 0.74 }));
  const matDarkSteel = track(new THREE.MeshStandardMaterial({ color: '#313742', roughness: 0.38, metalness: 0.72 }));
  const matSteel = track(new THREE.MeshStandardMaterial({ color: '#b7bec8', roughness: 0.28, metalness: 0.82 }));
  const matAluminum = track(new THREE.MeshStandardMaterial({ color: '#b4bcc6', roughness: 0.32, metalness: 0.80 }));
  const matFabricCream = track(new THREE.MeshStandardMaterial({ color: '#ddd4c5', roughness: 0.94, metalness: 0.0 }));
  const matDuvet = track(new THREE.MeshStandardMaterial({ color: '#829a8a', roughness: 0.92, metalness: 0.0 }));
  const matPillowAccent = track(new THREE.MeshStandardMaterial({ color: '#cc9b80', roughness: 0.9, metalness: 0.0 }));
  const matPot = track(new THREE.MeshStandardMaterial({ color: '#ba6c4c', roughness: 0.86 }));
  const matSoil = track(new THREE.MeshStandardMaterial({ color: '#3e2d20', roughness: 0.98 }));
  const matLeaf1 = track(new THREE.MeshStandardMaterial({ color: '#588652', roughness: 0.68, side: THREE.DoubleSide }));
  const matLeaf2 = track(new THREE.MeshStandardMaterial({ color: '#457141', roughness: 0.65, side: THREE.DoubleSide }));
  const matCabinetSage = track(new THREE.MeshStandardMaterial({ color: '#82988a', roughness: 0.66, metalness: 0.02 }));
  const matCabinetTrim = track(new THREE.MeshStandardMaterial({ color: '#708778', roughness: 0.68, metalness: 0.02 }));
  const matMarble = track(new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.34, metalness: 0.03 }));
  const matCeramic = track(new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.34, metalness: 0.02 }));
  const matCushion = track(new THREE.MeshStandardMaterial({ color: '#758e9b', roughness: 0.90 }));
  const matFridge = track(new THREE.MeshStandardMaterial({ color: '#c8d1cc', roughness: 0.38, metalness: 0.14 }));
  const matFridgeTrim = track(new THREE.MeshStandardMaterial({ color: '#b4c0b9', roughness: 0.40, metalness: 0.16 }));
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

export interface DecorEffectFlags {
  isCooking: boolean;
  isWashing: boolean;
  lightOn: boolean;
  tvOn?: boolean;
  washingActive?: boolean;
  isWashingHands?: boolean;
  isTakingBath?: boolean;
  isTakingShower?: boolean;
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
    flags: DecorEffectFlags,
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
        track(new THREE.MeshStandardMaterial({ color: '#dad2c4', roughness: 0.95 })),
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

    case 'sofa': {
      const sofaW = 2.04;
      const sofaD = 0.84;
      const legGeo = track(new THREE.CylinderGeometry(0.032, 0.022, 0.16, 10));
      for (const lx of [-sofaW / 2 + 0.12, sofaW / 2 - 0.12]) {
        for (const lz of [-sofaD / 2 + 0.10, sofaD / 2 - 0.10]) {
          const leg = new THREE.Mesh(legGeo, ctx.matDarkOak);
          leg.position.set(lx, 0.08, lz);
          leg.castShadow = true;
          group.add(leg);
        }
      }
      const baseDeck = new THREE.Mesh(track(new THREE.BoxGeometry(sofaW, 0.12, sofaD)), ctx.matOak);
      baseDeck.position.y = 0.20;
      baseDeck.castShadow = true;
      baseDeck.receiveShadow = true;
      group.add(baseDeck);

      const matSofa = track(new THREE.MeshStandardMaterial({ color: '#83988f', roughness: 0.90, metalness: 0.0 }));
      const matSofaTrim = track(new THREE.MeshStandardMaterial({ color: '#72867d', roughness: 0.92, metalness: 0.0 }));

      // Seat cushions (3 plush segments)
      for (let i = -1; i <= 1; i++) {
        const seatPad = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.17, 0.68)), matSofa);
        seatPad.position.set(i * 0.58, 0.345, 0.04);
        seatPad.castShadow = true;
        seatPad.receiveShadow = true;
        group.add(seatPad);
      }

      // Backrest frame + 3 back cushions
      const backFrame = new THREE.Mesh(track(new THREE.BoxGeometry(sofaW - 0.06, 0.58, 0.14)), matSofaTrim);
      backFrame.position.set(0, 0.54, -sofaD / 2 + 0.08);
      backFrame.castShadow = true;
      group.add(backFrame);

      for (let i = -1; i <= 1; i++) {
        const backCushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.38, 0.13)), matSofa);
        backCushion.position.set(i * 0.58, 0.59, -0.23);
        backCushion.rotation.x = -0.10;
        backCushion.castShadow = true;
        group.add(backCushion);
      }

      // Left & Right Armrests + Small Throw Pillows on BOTH sides!
      const pillowGeo = track(new THREE.BoxGeometry(0.14, 0.30, 0.30));
      const pillowMatSide = track(new THREE.MeshStandardMaterial({ color: '#e6b87d', roughness: 0.88 }));
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.42, sofaD - 0.04)), matSofaTrim);
        arm.position.set(side * (sofaW / 2 - 0.08), 0.46, 0.01);
        arm.castShadow = true;
        arm.receiveShadow = true;
        group.add(arm);

        const throwPillow = new THREE.Mesh(pillowGeo, side === -1 ? ctx.matPillowAccent : pillowMatSide);
        throwPillow.position.set(side * 0.76, 0.55, -0.04);
        throwPillow.rotation.set(-0.12, side * 0.25, -side * 0.34);
        throwPillow.castShadow = true;
        group.add(throwPillow);
      }
      break;
    }

    case 'coffee_table': {
      const ctW = 1.18;
      const ctD = 0.64;
      const ctH = ROOM_BOUNDS.coffeeTableTopY;
      const ctTop = new THREE.Mesh(track(new THREE.BoxGeometry(ctW, 0.045, ctD)), ctx.matOak);
      ctTop.position.y = ctH - 0.0225;
      ctTop.castShadow = true;
      ctTop.receiveShadow = true;
      const lowerShelf = new THREE.Mesh(track(new THREE.BoxGeometry(ctW - 0.16, 0.028, ctD - 0.14)), ctx.matDarkOak);
      lowerShelf.position.y = 0.15;
      lowerShelf.castShadow = true;
      lowerShelf.receiveShadow = true;
      group.add(ctTop, lowerShelf);

      const ctLegGeo = track(new THREE.CylinderGeometry(0.028, 0.020, ctH - 0.04, 10));
      for (const lx of [-ctW / 2 + 0.09, ctW / 2 - 0.09]) {
        for (const lz of [-ctD / 2 + 0.08, ctD / 2 - 0.08]) {
          const leg = new THREE.Mesh(ctLegGeo, ctx.matDarkOak);
          leg.position.set(lx, (ctH - 0.04) / 2, lz);
          leg.castShadow = true;
          group.add(leg);
        }
      }

      const mag1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.24, 0.018, 0.18)),
        track(new THREE.MeshStandardMaterial({ color: '#d7e2ea', roughness: 0.7 })),
      );
      mag1.position.set(-0.22, 0.173, 0.02);
      mag1.rotation.y = 0.16;
      const mag2 = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.22, 0.016, 0.17)),
        track(new THREE.MeshStandardMaterial({ color: '#e6c8b5', roughness: 0.72 })),
      );
      mag2.position.set(-0.20, 0.19, 0.01);
      mag2.rotation.y = -0.1;
      group.add(mag1, mag2);
      break;
    }

    case 'tv_cabinet': {
      const cabW = 1.66;
      const cabD = 0.48;
      const cabH = ROOM_BOUNDS.tvCabinetTopY;
      const legGeo = track(new THREE.CylinderGeometry(0.026, 0.018, 0.14, 10));
      for (const lx of [-cabW / 2 + 0.10, cabW / 2 - 0.10]) {
        for (const lz of [-cabD / 2 + 0.08, cabD / 2 - 0.08]) {
          const leg = new THREE.Mesh(legGeo, ctx.matDarkOak);
          leg.position.set(lx, 0.07, lz);
          leg.castShadow = true;
          group.add(leg);
        }
      }

      const body = new THREE.Mesh(track(new THREE.BoxGeometry(cabW, cabH - 0.18, cabD)), ctx.matDarkOak);
      body.position.y = 0.14 + (cabH - 0.18) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      const topBoard = new THREE.Mesh(track(new THREE.BoxGeometry(cabW + 0.04, 0.04, cabD + 0.03)), ctx.matOak);
      topBoard.position.y = cabH - 0.02;
      topBoard.castShadow = true;
      topBoard.receiveShadow = true;
      group.add(body, topBoard);

      for (const side of [-1, 1]) {
        const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.50, 0.32, 0.026)), ctx.matOak);
        door.position.set(side * 0.54, 0.33, cabD / 2 + 0.012);
        door.castShadow = true;
        const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.015, 10, 8)), ctx.matBrass);
        knob.position.set(side * 0.35, 0.33, cabD / 2 + 0.034);
        group.add(door, knob);
      }

      const niche = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.48, 0.28, 0.03)),
        track(new THREE.MeshStandardMaterial({ color: '#242934', roughness: 0.65 })),
      );
      niche.position.set(0, 0.33, cabD / 2 - 0.005);
      const mediaBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.30, 0.045, 0.18)), ctx.matDarkSteel);
      mediaBox.position.set(0, 0.24, cabD / 2 - 0.02);
      const mediaLed = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.04, 0.01, 0.01)),
        track(new THREE.MeshStandardMaterial({ color: '#6ec89c', emissive: '#6ec89c', emissiveIntensity: 1.2 })),
      );
      mediaLed.position.set(0.09, 0.24, cabD / 2 + 0.072);
      group.add(niche, mediaBox, mediaLed);
      break;
    }

    case 'tv': {
      const standBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.024, 0.20)), ctx.matDarkSteel);
      standBase.position.y = 0.012;
      standBase.castShadow = true;
      const neck = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.14, 0.04)), ctx.matDarkSteel);
      neck.position.set(0, 0.08, -0.02);
      const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.66, 0.036)), ctx.matDarkSteel);
      bezel.position.set(0, 0.42, 0);
      bezel.castShadow = true;

      const tvCanvas = document.createElement('canvas');
      tvCanvas.width = 512;
      tvCanvas.height = 288;
      const tvCtx = tvCanvas.getContext('2d')!;
      drawTvScreen(tvCtx, true, 0);
      const tvTex = track(new THREE.CanvasTexture(tvCanvas));
      tvTex.colorSpace = THREE.SRGBColorSpace;
      tvTex.anisotropy = ctx.maxAniso;

      const tvScreenMat = track(
        new THREE.MeshStandardMaterial({
          map: tvTex,
          emissiveMap: tvTex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.72,
          roughness: 0.16,
        }),
      );
      const tvScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(1.12, 0.60)), tvScreenMat);
      tvScreen.position.set(0, 0.42, 0.02);

      const ledDotMat = track(
        new THREE.MeshStandardMaterial({ color: '#6ec89c', emissive: '#6ec89c', emissiveIntensity: 1.3 }),
      );
      const ledDot = new THREE.Mesh(track(new THREE.SphereGeometry(0.008, 8, 8)), ledDotMat);
      ledDot.position.set(0.50, 0.105, 0.02);
      group.add(standBase, neck, bezel, tvScreen, ledDot);

      let lastTvDraw = -1;
      let prevTvState = true;
      instance.updateEffects = (_dt, elapsed, flags) => {
        const tvIsOn = flags.tvOn ?? true;
        const key = tvIsOn ? Math.floor(elapsed * 4) : -99;
        if (key !== lastTvDraw || tvIsOn !== prevTvState) {
          lastTvDraw = key;
          prevTvState = tvIsOn;
          drawTvScreen(tvCtx, tvIsOn, elapsed);
          tvTex.needsUpdate = true;
        }
        tvScreenMat.emissiveIntensity = tvIsOn ? 0.75 : 0.04;
        ledDotMat.color.set(tvIsOn ? '#6ec89c' : '#e05b5b');
        ledDotMat.emissive.set(tvIsOn ? '#6ec89c' : '#e05b5b');
      };
      break;
    }

    case 'flower_pot_table': {
      const vaseBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.048, 0.13, 16)), ctx.matCeramic);
      vaseBody.position.y = 0.065;
      vaseBody.castShadow = true;
      const vaseNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.062, 0.04, 16)), ctx.matCeramic);
      vaseNeck.position.y = 0.14;
      const moss = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 10, 8)), ctx.matLeaf2);
      moss.scale.y = 0.45;
      moss.position.y = 0.15;
      group.add(vaseBody, vaseNeck, moss);

      const leafGeo = track(new THREE.SphereGeometry(0.048, 8, 6));
      leafGeo.scale(0.65, 0.14, 1.35);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? ctx.matLeaf1 : ctx.matLeaf2);
        leaf.position.set(Math.cos(a) * 0.055, 0.19, Math.sin(a) * 0.055);
        leaf.rotation.set(0.45, -a + Math.PI / 2, 0);
        leaf.castShadow = true;
        group.add(leaf);
      }

      const bloomColors = ['#f09080', '#f7cf70', '#d8a6e8', '#f5b09a'];
      const bloomCoords: Array<[number, number, number]> = [
        [0, 0.255, 0],
        [-0.045, 0.232, 0.032],
        [0.045, 0.232, 0.024],
        [0.01, 0.228, -0.045],
      ];
      bloomCoords.forEach(([bx, by, bz], idx) => {
        const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.006, 0.09, 6)), ctx.matLeaf2);
        stem.position.set(bx * 0.5, 0.19, bz * 0.5);
        const bloom = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.028, 10, 8)),
          track(new THREE.MeshStandardMaterial({ color: bloomColors[idx], roughness: 0.72 })),
        );
        bloom.position.set(bx, by, bz);
        bloom.castShadow = true;
        group.add(stem, bloom);
      });
      break;
    }

    case 'rug': {
      const rugTex = track(makeLivingRugTexture(ctx.maxAniso));
      const rugBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.42, 0.012, 1.38)),
        track(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.96 })),
      );
      rugBody.position.y = 0.006;
      rugBody.receiveShadow = true;
      group.add(rugBody);
      break;
    }

    case 'toilet': {
      const ped = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.17, 0.34, 16)), ctx.matCeramic);
      ped.position.set(0, 0.17, 0.05);
      ped.castShadow = true;
      const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.195, 0.145, 0.14, 18)), ctx.matCeramic);
      bowl.scale.set(0.95, 1, 1.18);
      bowl.position.set(0, 0.36, 0.06);
      bowl.castShadow = true;
      const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.165, 0.028, 10, 20)), ctx.matCeramic);
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(0.95, 1.18, 1);
      rim.position.set(0, 0.435, 0.06);
      const seat = new THREE.Mesh(track(new THREE.TorusGeometry(0.155, 0.022, 10, 20)), ctx.matTrim);
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(0.95, 1.18, 1);
      seat.position.set(0, 0.452, 0.06);
      const bowlWater = new THREE.Mesh(track(new THREE.CircleGeometry(0.125, 16)), ctx.matWater);
      bowlWater.rotation.x = -Math.PI / 2;
      bowlWater.position.set(0, 0.39, 0.06);

      const tank = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.40, 0.18)), ctx.matCeramic);
      tank.position.set(0, 0.58, -0.20);
      tank.castShadow = true;
      const tankLid = new THREE.Mesh(track(new THREE.BoxGeometry(0.41, 0.032, 0.21)), ctx.matCeramic);
      tankLid.position.set(0, 0.79, -0.20);
      const flushBtn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12)), ctx.matSteel);
      flushBtn.position.set(0, 0.81, -0.20);
      group.add(ped, bowl, rim, seat, bowlWater, tank, tankLid, flushBtn);
      break;
    }

    case 'bathroom_sink': {
      const vanW = 0.78;
      const vanD = 0.48;
      const cab = new THREE.Mesh(track(new THREE.BoxGeometry(vanW, 0.44, vanD)), ctx.matCabinetSage);
      cab.position.set(0, 0.56, 0);
      cab.castShadow = true;
      cab.receiveShadow = true;
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.018, 0.34, 8)), ctx.matDarkOak);
        leg.position.set(side * (vanW / 2 - 0.08), 0.17, vanD / 2 - 0.07);
        const legBack = leg.clone();
        legBack.position.z = -vanD / 2 + 0.07;
        const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.38, 0.024)), ctx.matCabinetTrim);
        door.position.set(side * 0.185, 0.56, vanD / 2 + 0.008);
        const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.015, 8, 8)), ctx.matBrass);
        knob.position.set(side * 0.06, 0.56, vanD / 2 + 0.028);
        group.add(leg, legBack, door, knob);
      }

      const counterTop = new THREE.Mesh(track(new THREE.BoxGeometry(vanW + 0.04, 0.044, vanD + 0.04)), ctx.matMarble);
      counterTop.position.set(0, 0.80, 0.01);
      counterTop.castShadow = true;
      counterTop.receiveShadow = true;

      const basin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.16, 0.13, 20)), ctx.matCeramic);
      basin.scale.set(1.22, 1, 0.92);
      basin.position.set(0, 0.87, 0.04);
      basin.castShadow = true;
      const drain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.015, 10)), ctx.matSteel);
      drain.position.set(0, 0.89, 0.04);

      // Chrome Faucet (Keran Air)
      const faucetBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.022, 0.14, 12)), ctx.matSteel);
      faucetBase.position.set(0, 0.89, -0.15);
      const faucetArc = new THREE.Mesh(track(new THREE.TorusGeometry(0.068, 0.013, 10, 16, Math.PI)), ctx.matSteel);
      faucetArc.rotation.y = Math.PI / 2;
      faucetArc.position.set(0, 0.96, -0.082);
      const tapLever = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.012, 0.018)), ctx.matBrass);
      tapLever.position.set(0.036, 0.92, -0.15);

      const soapPump = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.03, 0.11, 10)), ctx.matCeramic);
      soapPump.position.set(-0.28, 0.875, -0.11);
      const cup = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.028, 0.024, 0.09, 10)),
        track(new THREE.MeshStandardMaterial({ color: '#7ea290', roughness: 0.35 })),
      );
      cup.position.set(0.28, 0.865, -0.11);

      // Vanity Mirror
      const mirrorFrame = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 28)), ctx.matBrass);
      mirrorFrame.rotation.x = Math.PI / 2;
      mirrorFrame.scale.set(1.0, 1.0, 1.18);
      mirrorFrame.position.set(0, 1.38, -0.22);
      const mirrorGlass = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.295, 28)),
        track(new THREE.MeshStandardMaterial({ color: '#dce9f2', roughness: 0.08, metalness: 0.88 })),
      );
      mirrorGlass.position.set(0, 1.38, -0.203);

      const sinkStreamMat = track(
        new THREE.MeshBasicMaterial({ color: '#9bd8ff', transparent: true, opacity: 0.78, depthWrite: false }),
      );
      const sinkStream = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, 0.12, 8)), sinkStreamMat);
      sinkStream.position.set(0, 0.92, -0.016);
      sinkStream.visible = false;

      group.add(cab, counterTop, basin, drain, faucetBase, faucetArc, tapLever, soapPump, cup, mirrorFrame, mirrorGlass, sinkStream);
      instance.updateEffects = (_dt, elapsed, flags) => {
        const running = Boolean(flags.isWashingHands);
        sinkStream.visible = running;
        if (running) {
          sinkStream.scale.x = 0.85 + Math.sin(elapsed * 20) * 0.18;
          sinkStream.scale.z = 0.85 + Math.cos(elapsed * 20) * 0.18;
        }
      };
      break;
    }

    case 'bathtub': {
      const tubW = 1.66;
      const tubD = 0.82;
      const outer = new THREE.Mesh(track(new THREE.BoxGeometry(tubW, 0.54, tubD)), ctx.matCeramic);
      outer.position.y = 0.27;
      outer.castShadow = true;
      outer.receiveShadow = true;
      const rim = new THREE.Mesh(track(new THREE.BoxGeometry(tubW + 0.06, 0.055, tubD + 0.06)), ctx.matCeramic);
      rim.position.y = 0.54;
      rim.castShadow = true;
      const waterSurface = new THREE.Mesh(track(new THREE.PlaneGeometry(tubW - 0.18, tubD - 0.18)), ctx.matWater);
      waterSurface.rotation.x = -Math.PI / 2;
      waterSurface.position.y = 0.505;
      const pillow = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.08, 0.34)), ctx.matFabricCream);
      pillow.position.set(-tubW / 2 + 0.12, 0.57, 0);
      pillow.rotation.z = -0.3;

      // Chrome Tub Faucet (Keran Air Bak Berendam)
      const fillerStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.020, 0.024, 0.22, 12)), ctx.matSteel);
      fillerStem.position.set(tubW / 2 - 0.06, 0.65, 0);
      const fillerSpout = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.024, 0.048)), ctx.matSteel);
      fillerSpout.position.set(tubW / 2 - 0.12, 0.74, 0);
      const mixerKnob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12)), ctx.matBrass);
      mixerKnob.position.set(tubW / 2 - 0.06, 0.68, 0.10);

      const bathStreamMat = track(
        new THREE.MeshBasicMaterial({ color: '#9bd8ff', transparent: true, opacity: 0.74, depthWrite: false }),
      );
      const bathStream = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.020, 0.22, 10)), bathStreamMat);
      bathStream.position.set(tubW / 2 - 0.18, 0.62, 0);
      bathStream.visible = false;

      const bathSteam: THREE.Sprite[] = [
        makeSoftCircleSprite('rgba(255,255,255,0.62)'),
        makeSoftCircleSprite('rgba(235,248,255,0.55)'),
        makeSoftCircleSprite('rgba(255,255,255,0.48)'),
      ];
      bathSteam.forEach((sp) => {
        sp.visible = false;
        track(sp.material);
        if (sp.material.map) track(sp.material.map);
        group.add(sp);
      });

      group.add(outer, rim, waterSurface, pillow, fillerStem, fillerSpout, mixerKnob, bathStream);
      instance.updateEffects = (_dt, elapsed, flags) => {
        const active = Boolean(flags.isTakingBath);
        bathStream.visible = active;
        if (active) {
          bathStream.scale.x = 0.88 + Math.sin(elapsed * 16) * 0.15;
          bathStream.scale.z = 0.88 + Math.cos(elapsed * 16) * 0.15;
        }
        waterSurface.position.y = active ? 0.515 + Math.sin(elapsed * 3.2) * 0.008 : 0.49;
        bathSteam.forEach((sp, idx) => {
          sp.visible = active;
          if (active) {
            const ph = (elapsed * 0.52 + idx * 0.33) % 1;
            sp.position.set(-0.3 + idx * 0.32 + Math.sin(ph * 6) * 0.06, 0.58 + ph * 0.42, Math.cos(ph * 5) * 0.06);
            const sc = 0.18 + ph * 0.22;
            sp.scale.set(sc, sc, 1);
            sp.material.opacity = Math.sin(ph * Math.PI) * 0.65;
          }
        });
      };
      break;
    }

    case 'shower_unit': {
      const shW = 1.06;
      const shD = 0.96;
      const tray = new THREE.Mesh(track(new THREE.BoxGeometry(shW, 0.065, shD)), ctx.matCeramic);
      tray.position.y = 0.0325;
      tray.receiveShadow = true;
      tray.castShadow = true;
      const duckboard = new THREE.Mesh(track(new THREE.BoxGeometry(shW - 0.16, 0.022, shD - 0.16)), ctx.matOak);
      duckboard.position.y = 0.072;
      duckboard.receiveShadow = true;
      const drainPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.01, 14)), ctx.matSteel);
      drainPlate.position.set(0, 0.082, -0.18);

      // Shower Mixer (Keran Air) + Riser Pipe + Rain Shower Head
      const mixerPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.08, 0.04)), ctx.matSteel);
      mixerPlate.position.set(0, 1.04, -shD / 2 + 0.05);
      const mixerValve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 12)), ctx.matBrass);
      mixerValve.rotation.x = Math.PI / 2;
      mixerValve.position.set(0.05, 1.04, -shD / 2 + 0.08);
      const riserPipe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 1.18, 10)), ctx.matSteel);
      riserPipe.position.set(0, 1.58, -shD / 2 + 0.05);
      const topArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 10)), ctx.matSteel);
      topArm.rotation.x = Math.PI / 2;
      topArm.position.set(0, 2.16, -shD / 2 + 0.24);
      const rainHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.022, 0.24)), ctx.matSteel);
      rainHead.position.set(0, 2.13, -0.06);
      rainHead.castShadow = true;

      // Shower Curtain Rod + Pleated Tirai Mandi (partially drawn to the left for clear character visibility)
      const curtainRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, shW + 0.04, 10)), ctx.matSteel);
      curtainRod.rotation.z = Math.PI / 2;
      curtainRod.position.set(0, 2.08, shD / 2 - 0.04);

      const curtainMat = track(
        new THREE.MeshStandardMaterial({
          color: '#cfdcd7',
          roughness: 0.78,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
        }),
      );
      for (let i = 0; i < 6; i++) {
        const pleat = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.038, 0.044, 1.92, 10, 1, true)),
          curtainMat,
        );
        pleat.position.set(-shW / 2 + 0.06 + i * 0.065, 1.10, shD / 2 - 0.04 + (i % 2) * 0.016);
        pleat.scale.set(0.85, 1, 0.55);
        pleat.castShadow = true;
        group.add(pleat);
      }

      // Falling water spray strands
      const sprayMat = track(
        new THREE.MeshBasicMaterial({ color: '#a8e0ff', transparent: true, opacity: 0.65, depthWrite: false }),
      );
      const sprayStrands: THREE.Mesh[] = [];
      for (let s = 0; s < 5; s++) {
        const st = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.009, 1.92, 6)), sprayMat);
        st.position.set(((s % 3) - 1) * 0.075, 1.14, -0.06 + (s >= 3 ? 0.06 : -0.05));
        st.visible = false;
        sprayStrands.push(st);
        group.add(st);
      }

      group.add(tray, duckboard, drainPlate, mixerPlate, mixerValve, riserPipe, topArm, rainHead, curtainRod);
      instance.updateEffects = (_dt, elapsed, flags) => {
        const active = Boolean(flags.isTakingShower);
        sprayStrands.forEach((st, idx) => {
          st.visible = active;
          if (active) {
            st.scale.y = 0.92 + Math.sin(elapsed * 22 + idx * 1.4) * 0.08;
            st.position.y = 1.12 + Math.cos(elapsed * 18 + idx) * 0.04;
          }
        });
      };
      break;
    }

    case 'bath_rack': {
      const rW = 0.44;
      const rD = 0.32;
      const postGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 1.12, 8));
      for (const px of [-rW / 2 + 0.03, rW / 2 - 0.03]) {
        for (const pz of [-rD / 2 + 0.03, rD / 2 - 0.03]) {
          const post = new THREE.Mesh(postGeo, ctx.matOak);
          post.position.set(px, 0.56, pz);
          post.castShadow = true;
          group.add(post);
        }
      }
      for (const sy of [0.14, 0.56, 0.96]) {
        const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(rW, 0.024, rD)), ctx.matOak);
        shelf.position.y = sy;
        shelf.castShadow = true;
        shelf.receiveShadow = true;
        group.add(shelf);
      }

      // Top tier: Soap dispenser, shampoo, conditioner, bar soap
      const soapPump = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.034, 0.12, 12)), ctx.matCeramic);
      soapPump.position.set(-0.12, 1.03, 0.02);
      const pumpNozzle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.035, 8)), ctx.matBrass);
      pumpNozzle.position.set(-0.12, 1.105, 0.02);
      const shampoo = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 12)),
        track(new THREE.MeshStandardMaterial({ color: '#c48358', roughness: 0.35 })),
      );
      shampoo.position.set(-0.02, 1.05, -0.02);
      const cond = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 12)),
        track(new THREE.MeshStandardMaterial({ color: '#7ea290', roughness: 0.35 })),
      );
      cond.position.set(0.07, 1.04, 0.02);
      const soapBar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.072, 0.026, 0.052)),
        track(new THREE.MeshStandardMaterial({ color: '#f3c5c0', roughness: 0.5 })),
      );
      soapBar.position.set(0.14, 0.985, 0.06);

      // Middle tier: Rolled towels
      for (let t = 0; t < 2; t++) {
        const towel = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 14)),
          t === 0 ? ctx.matFabricCream : ctx.matDuvet,
        );
        towel.rotation.x = Math.PI / 2;
        towel.position.set(-0.08 + t * 0.14, 0.625, 0);
        towel.castShadow = true;
        group.add(towel);
      }

      // Bottom tier: Woven toiletries basket
      const basket = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.24)), ctx.matDarkOak);
      basket.position.set(0, 0.23, 0);
      basket.castShadow = true;
      group.add(soapPump, pumpNozzle, shampoo, cond, soapBar, basket);
      break;
    }

    case 'washing_machine': {
      const wmBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.84, 0.58)), ctx.matCeramic);
      wmBody.position.y = 0.43;
      wmBody.castShadow = true;
      wmBody.receiveShadow = true;
      const wmTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.63, 0.025, 0.59)), ctx.matTrim);
      wmTop.position.y = 0.86;
      const drawer = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.09, 0.025)), ctx.matFridgeTrim);
      drawer.position.set(-0.18, 0.76, 0.292);
      const dial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 14)), ctx.matSteel);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0, 0.76, 0.296);
      const ledMat = track(
        new THREE.MeshStandardMaterial({ color: '#45d490', emissive: '#45d490', emissiveIntensity: 0.9 }),
      );
      const panelLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.045, 0.015)), ledMat);
      panelLed.position.set(0.17, 0.76, 0.292);

      // Front glass porthole drum
      const doorRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.185, 0.028, 12, 24)), ctx.matSteel);
      doorRim.position.set(0, 0.41, 0.295);
      const drumSpinPivot = new THREE.Group();
      drumSpinPivot.position.set(0, 0.41, 0.27);
      const drumWater = new THREE.Mesh(track(new THREE.CircleGeometry(0.165, 22)), ctx.matWater);
      drumSpinPivot.add(drumWater);
      for (let b = 0; b < 3; b++) {
        const a = (b / 3) * Math.PI * 2;
        const cloth = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.09, 0.06, 0.02)),
          b === 0 ? ctx.matPillowAccent : ctx.matDuvet,
        );
        cloth.position.set(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.012);
        cloth.rotation.z = a;
        drumSpinPivot.add(cloth);
      }
      const doorGlass = new THREE.Mesh(track(new THREE.CircleGeometry(0.172, 22)), ctx.matGlass);
      doorGlass.position.set(0, 0.41, 0.302);

      group.add(wmBody, wmTop, drawer, dial, panelLed, doorRim, drumSpinPivot, doorGlass);
      instance.updateEffects = (dt, _elapsed, flags) => {
        const spinning = Boolean(flags.washingActive);
        ledMat.emissiveIntensity = spinning ? 1.5 : 0.2;
        if (spinning) {
          drumSpinPivot.rotation.z -= dt * 5.2;
        }
      };
      break;
    }

    case 'lounge_chair': {
      const lcW = 0.78;
      const lcD = 1.12;
      const legGeo = track(new THREE.BoxGeometry(0.055, 0.30, 0.055));
      for (const lx of [-lcW / 2 + 0.06, lcW / 2 - 0.06]) {
        for (const lz of [-lcD / 2 + 0.10, lcD / 2 - 0.10]) {
          const leg = new THREE.Mesh(legGeo, ctx.matDarkOak);
          leg.position.set(lx, 0.15, lz);
          leg.castShadow = true;
          group.add(leg);
        }
      }
      const seatFrame = new THREE.Mesh(track(new THREE.BoxGeometry(lcW, 0.06, lcD)), ctx.matOak);
      seatFrame.position.y = 0.28;
      seatFrame.castShadow = true;
      seatFrame.receiveShadow = true;
      const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(lcW - 0.10, 0.10, 0.74)), ctx.matFabricCream);
      cushion.position.set(0, 0.35, 0.14);
      cushion.castShadow = true;

      const backGrp = new THREE.Group();
      backGrp.position.set(0, 0.32, -0.22);
      backGrp.rotation.x = -0.48;
      const backWood = new THREE.Mesh(track(new THREE.BoxGeometry(lcW - 0.04, 0.56, 0.05)), ctx.matOak);
      backWood.position.y = 0.28;
      backWood.castShadow = true;
      const backPad = new THREE.Mesh(track(new THREE.BoxGeometry(lcW - 0.10, 0.52, 0.085)), ctx.matFabricCream);
      backPad.position.set(0, 0.28, 0.065);
      backPad.castShadow = true;
      const headPillow = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.14, 0.08)), ctx.matDuvet);
      headPillow.position.set(0, 0.46, 0.125);
      backGrp.add(backWood, backPad, headPillow);

      for (const side of [-1, 1]) {
        const armPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.26, 0.05)), ctx.matDarkOak);
        armPost.position.set(side * (lcW / 2 - 0.03), 0.41, 0.26);
        const armRest = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.04, 0.68)), ctx.matOak);
        armRest.position.set(side * (lcW / 2 - 0.03), 0.54, 0.02);
        armRest.castShadow = true;
        group.add(armPost, armRest);
      }
      group.add(seatFrame, cushion, backGrp);
      break;
    }

    case 'patio_table': {
      const ptH = ROOM_BOUNDS.patioTableTopY;
      const ptTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 0.042, 24)), ctx.matOak);
      ptTop.position.y = ptH - 0.021;
      ptTop.castShadow = true;
      ptTop.receiveShadow = true;
      const ptRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.43, 0.43, 0.034, 24)), ctx.matDarkSteel);
      ptRing.position.y = ptH - 0.024;
      const baseFoot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 0.03, 20)), ctx.matDarkSteel);
      baseFoot.position.y = 0.015;
      const centerCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.045, ptH - 0.05, 14)), ctx.matDarkSteel);
      centerCol.position.y = (ptH - 0.04) / 2;
      centerCol.castShadow = true;

      const coaster = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.055, 0.008, 12)), ctx.matPot);
      coaster.position.set(0.18, ptH + 0.004, 0.10);
      group.add(ptRing, ptTop, baseFoot, centerCol, coaster);
      break;
    }

    case 'balcony_planter': {
      const bpW = 0.92;
      const bpD = 0.34;
      const planterBox = new THREE.Mesh(track(new THREE.BoxGeometry(bpW, 0.30, bpD)), ctx.matDarkOak);
      planterBox.position.y = 0.16;
      planterBox.castShadow = true;
      planterBox.receiveShadow = true;
      const rim = new THREE.Mesh(track(new THREE.BoxGeometry(bpW + 0.04, 0.035, bpD + 0.04)), ctx.matOak);
      rim.position.y = 0.31;
      const soil = new THREE.Mesh(track(new THREE.BoxGeometry(bpW - 0.06, 0.02, bpD - 0.06)), ctx.matSoil);
      soil.position.y = 0.315;
      group.add(planterBox, rim, soil);

      const foliage = new THREE.Group();
      foliage.position.y = 0.32;
      const leafGeo = track(new THREE.SphereGeometry(0.10, 8, 6));
      leafGeo.scale(0.55, 0.12, 1.55);
      for (let i = 0; i < 12; i++) {
        const px = -0.34 + (i / 11) * 0.68;
        const pz = ((i % 2) - 0.5) * 0.10;
        const h = 0.22 + (i % 3) * 0.09;
        const blade = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.042, h, 0.012)),
          i % 2 === 0 ? ctx.matLeaf1 : ctx.matLeaf2,
        );
        blade.position.set(px, h / 2, pz);
        blade.rotation.set(((i % 3) - 1) * 0.16, (i % 4) * 0.35, ((i % 2) - 0.5) * 0.15);
        blade.castShadow = true;
        foliage.add(blade);

        if (i % 3 === 0) {
          const leaf = new THREE.Mesh(leafGeo, ctx.matLeaf1);
          leaf.position.set(px, 0.14, pz + 0.06);
          leaf.rotation.x = 0.45;
          foliage.add(leaf);
        }
      }
      const flColors = ['#f28c7d', '#f6d16e', '#ffffff'];
      for (let f = 0; f < 3; f++) {
        const flower = new THREE.Mesh(
          track(new THREE.SphereGeometry(0.035, 8, 8)),
          track(new THREE.MeshStandardMaterial({ color: flColors[f], roughness: 0.7 })),
        );
        flower.position.set(-0.24 + f * 0.24, 0.28, 0.05);
        foliage.add(flower);
      }
      group.add(foliage);
      instance.updateEffects = (_dt, elapsed) => {
        foliage.rotation.z = Math.sin(elapsed * 1.4 + uid.length) * 0.025;
      };
      break;
    }

    case 'shop_display': {
      const sdW = 1.38;
      const sdD = 0.48;
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(sdW, 0.36, sdD)), ctx.matTrim);
      base.position.y = 0.18;
      base.castShadow = true;
      base.receiveShadow = true;

      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(sdW - 0.06, 0.05, sdD - 0.04)), ctx.matDarkSteel);
      plinth.position.y = 0.025;

      const framePosts: THREE.Mesh[] = [];
      for (const px of [-sdW / 2 + 0.04, sdW / 2 - 0.04]) {
        for (const pz of [-sdD / 2 + 0.04, sdD / 2 - 0.04]) {
          const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 1.06, 10)), ctx.matBrass);
          post.position.set(px, 0.89, pz);
          post.castShadow = true;
          framePosts.push(post);
        }
      }
      const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(sdW, 0.05, sdD)), ctx.matOak);
      canopy.position.y = 1.44;
      canopy.castShadow = true;

      const shelfMid = new THREE.Mesh(track(new THREE.BoxGeometry(sdW - 0.08, 0.025, sdD - 0.08)), ctx.matGlass);
      shelfMid.position.y = 0.86;
      const hangBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, sdW - 0.14, 10)), ctx.matSteel);
      hangBar.rotation.z = Math.PI / 2;
      hangBar.position.set(0, 1.32, 0);

      // Folded clothes stacks & gift boxes on glass shelf + hanging garments
      const palette = ['#c9877a', '#7c99b4', '#86a488', '#d4b47a', '#b694b4'];
      for (let i = 0; i < 4; i++) {
        const garment = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.16, 0.34, 0.06)),
          track(new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.88 })),
        );
        garment.position.set(-0.42 + i * 0.26, 1.12, 0);
        garment.castShadow = true;
        group.add(garment);
      }
      for (let b = 0; b < 3; b++) {
        const box = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.24, 0.12, 0.22)),
          track(new THREE.MeshStandardMaterial({ color: palette[(b + 2) % palette.length], roughness: 0.65 })),
        );
        box.position.set(-0.36 + b * 0.36, 0.43, 0.02);
        box.castShadow = true;
        group.add(box);
      }
      const bag = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.18, 0.20, 0.12)),
        track(new THREE.MeshStandardMaterial({ color: '#c49668', roughness: 0.72 })),
      );
      bag.position.set(0.32, 0.97, 0);
      bag.castShadow = true;

      group.add(plinth, base, ...framePosts, canopy, shelfMid, hangBar, bag);
      break;
    }

    case 'market_stall': {
      const msW = 1.66;
      const msD = 0.76;
      const counter = new THREE.Mesh(track(new THREE.BoxGeometry(msW, 0.78, msD)), ctx.matDarkOak);
      counter.position.y = 0.39;
      counter.castShadow = true;
      counter.receiveShadow = true;

      const counterTop = new THREE.Mesh(track(new THREE.BoxGeometry(msW + 0.06, 0.05, msD + 0.06)), ctx.matOak);
      counterTop.position.y = 0.805;
      counterTop.castShadow = true;
      counterTop.receiveShadow = true;

      for (const px of [-msW / 2 + 0.05, msW / 2 - 0.05]) {
        const postB = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.15, 0.06)), ctx.matDarkOak);
        postB.position.set(px, 1.38, -msD / 2 + 0.05);
        postB.castShadow = true;
        const postF = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 1.02, 0.05)), ctx.matDarkOak);
        postF.position.set(px, 1.32, msD / 2 - 0.05);
        postF.castShadow = true;
        group.add(postB, postF);
      }

      // Striped colorful market awning
      const awningGroup = new THREE.Group();
      awningGroup.position.set(0, 1.92, 0.06);
      awningGroup.rotation.x = 0.24;
      const stripeW = (msW + 0.14) / 7;
      for (let s = 0; s < 7; s++) {
        const stripeMat = track(
          new THREE.MeshStandardMaterial({
            color: s % 2 === 0 ? '#c8624b' : '#e6dac5',
            roughness: 0.88,
          }),
        );
        const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(stripeW - 0.004, 0.045, msD + 0.32)), stripeMat);
        stripe.position.x = -(msW + 0.14) / 2 + stripeW * (s + 0.5);
        stripe.castShadow = true;
        awningGroup.add(stripe);
      }
      group.add(awningGroup);

      // Produce crates with colorful fruits & veggies
      const produceColors = ['#d97b48', '#83a858', '#d9b44a', '#b85a62'];
      for (let c = 0; c < 4; c++) {
        const cx = -0.54 + c * 0.36;
        const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.11, 0.32)), ctx.matOak);
        crate.position.set(cx, 0.88, 0.06);
        crate.castShadow = true;
        group.add(crate);

        const pMat = track(new THREE.MeshStandardMaterial({ color: produceColors[c], roughness: 0.65 }));
        for (let f = 0; f < 4; f++) {
          const item = new THREE.Mesh(track(new THREE.SphereGeometry(0.05, 8, 8)), pMat);
          item.position.set(cx + ((f % 2) - 0.5) * 0.10, 0.96, 0.06 + (Math.floor(f / 2) - 0.5) * 0.11);
          group.add(item);
        }
      }

      // Small hanging warm lantern under awning
      const lantern = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.065, 10, 10)),
        track(new THREE.MeshStandardMaterial({ color: '#e8a85a', emissive: '#e08b36', emissiveIntensity: 0.35, roughness: 0.5 })),
      );
      lantern.position.set(0, 1.66, 0.28);
      group.add(counter, counterTop, lantern);
      break;
    }

    case 'mall_bench': {
      const mbW = 1.48;
      const mbD = 0.50;
      for (const lx of [-mbW / 2 + 0.14, mbW / 2 - 0.14]) {
        const legFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.41, mbD - 0.06)), ctx.matDarkSteel);
        legFrame.position.set(lx, 0.205, 0);
        legFrame.castShadow = true;
        const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.14, mbD - 0.04)), ctx.matDarkSteel);
        arm.position.set(lx, 0.48, 0);
        group.add(legFrame, arm);
      }
      for (let s = 0; s < 4; s++) {
        const slat = new THREE.Mesh(track(new THREE.BoxGeometry(mbW, 0.036, 0.095)), ctx.matOak);
        slat.position.set(0, 0.425, -0.165 + s * 0.11);
        slat.castShadow = true;
        slat.receiveShadow = true;
        group.add(slat);
      }
      const centerBrace = new THREE.Mesh(track(new THREE.BoxGeometry(mbW - 0.28, 0.04, 0.08)), ctx.matDarkSteel);
      centerBrace.position.set(0, 0.32, 0);
      group.add(centerBrace);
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
  getHitboxes: (windowHitbox?: THREE.Mesh) => THREE.Mesh[];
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
    flags: DecorEffectFlags,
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
    getHitboxes: (windowHitbox?: THREE.Mesh) => {
      const list: THREE.Mesh[] = windowHitbox ? [windowHitbox] : [];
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
