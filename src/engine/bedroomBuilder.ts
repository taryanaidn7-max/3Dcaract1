import * as THREE from 'three';
import {
  FURNITURE_CATALOG,
  FurnitureId,
  PaintingArtId,
  ROOM_BOUNDS,
} from '../types/game';
import windowDayUrl from '../assets/images/window_view_day_1798455933123.jpg';
import windowNightUrl from '../assets/images/window_view_night_1798455935686.jpg';
import paintingNatureUrl from '../assets/images/bedroom_painting_nature_1798455935600.jpg';
import paintingCatUrl from '../assets/images/bedroom_painting_cat_1798455935316.jpg';

export interface BedroomSceneAssets {
  roomGroup: THREE.Group;
  furnitureMap: Record<FurnitureId, THREE.Group>;
  pickableHitboxes: THREE.Mesh[];
  floorHitbox: THREE.Mesh;
  wallHitbox: THREE.Mesh;
  windowHitbox: THREE.Mesh;
  windowDayMesh: THREE.Mesh;
  windowNightMesh: THREE.Mesh;
  windowTintMesh: THREE.Mesh;
  sunShaftMesh: THREE.Mesh;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  pcScreenMat: THREE.MeshStandardMaterial;
  selectionRing: THREE.Mesh;
  plantFoliage: THREE.Group;
  updateClocks: (hoursFloat: number) => void;
  updateScreenGlow: (isNightFactor: number, isUsingPc: boolean, elapsed: number) => void;
  setPaintingArt: (art: PaintingArtId) => void;
  setLampState: (on: boolean) => void;
  setWindowX: (x: number) => void;
  getWindowX: () => number;
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  dispose: () => void;
}

function makeWoodTexture(baseHex: string, grainHex: string, maxAniso: number, plankCount = 8): THREE.CanvasTexture {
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
      const gy = y0 + (g / 18) * ph + (Math.sin(i * 11 + g * 3) * 2.5);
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

function makeWallTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grd = ctx.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#f4ece1');
  grd.addColorStop(0.68, '#efe3d4');
  grd.addColorStop(0.69, '#e5d6c3');
  grd.addColorStop(1, '#dfd0bc');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical striped wallpaper motif on upper wall
  ctx.fillStyle = 'rgba(184, 160, 132, 0.11)';
  for (let x = 0; x < 512; x += 28) {
    ctx.fillRect(x, 0, 12, 348);
  }

  // Soft plaster grain specks
  ctx.fillStyle = 'rgba(140, 118, 92, 0.04)';
  for (let i = 0; i < 650; i++) {
    const px = (i * 97) % 512;
    const py = (i * 53) % 512;
    ctx.fillRect(px, py, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeRugTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e8dfd1';
  ctx.fillRect(0, 0, 512, 256);

  // Cozy muted sage border & woven crosshatch
  ctx.strokeStyle = '#9aa896';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 472, 216);

  ctx.strokeStyle = '#c9a98d';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, 432, 176);

  ctx.strokeStyle = 'rgba(130,115,98,0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Soft diamond motifs
  ctx.strokeStyle = 'rgba(154,168,150,0.45)';
  ctx.lineWidth = 2.5;
  for (let dx = 116; dx <= 396; dx += 70) {
    ctx.beginPath();
    ctx.moveTo(dx, 102);
    ctx.lineTo(dx + 22, 128);
    ctx.lineTo(dx, 154);
    ctx.lineTo(dx - 22, 128);
    ctx.closePath();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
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

  // Cozy mountain silhouette on wallpaper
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

  // Taskbar
  ctx.fillStyle = night ? 'rgba(12, 16, 28, 0.85)' : 'rgba(248, 250, 255, 0.88)';
  ctx.fillRect(0, 290, 512, 30);

  if (isUsing) {
    // Open cozy notes / study window
    ctx.fillStyle = '#fcfaf6';
    ctx.fillRect(68, 42, 376, 218);
    ctx.fillStyle = '#475569';
    ctx.fillRect(68, 42, 376, 28);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Catatan Harian', 86, 61);

    // Animated typing bars
    const lines = 5;
    for (let i = 0; i < lines; i++) {
      const len = i === lines - 1 ? 110 + Math.sin(elapsed * 4) * 50 : 280 - (i % 2) * 45;
      ctx.fillStyle = i === 0 ? '#3b4f6e' : '#cbd5e1';
      ctx.fillRect(92, 92 + i * 28, len, i === 0 ? 12 : 8);
    }
  } else {
    // Clock widget on desktop
    const h = Math.floor(((hoursFloat % 24) + 24) % 24);
    const m = Math.floor((hoursFloat - Math.floor(hoursFloat)) * 60);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 54px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, 256, 136);
    ctx.textAlign = 'left';
  }
}

export function buildBedroomScene(maxAniso: number): BedroomSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'CozyBedroomStage';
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

  const dayTex = loadArt(windowDayUrl);
  const nightTex = loadArt(windowNightUrl);
  const artNatureTex = loadArt(paintingNatureUrl);
  const artCatTex = loadArt(paintingCatUrl);

  const floorTex = track(makeWoodTexture('#c79f77', '#8b623b', maxAniso, 10));
  floorTex.repeat.set(4, 2);
  const wallTex = track(makeWallTexture(maxAniso));
  const oakTex = track(makeWoodTexture('#c39467', '#7b532f', maxAniso, 6));
  const darkOakTex = track(makeWoodTexture('#8c6242', '#523620', maxAniso, 5));
  const rugTex = track(makeRugTexture(maxAniso));
  const clockDialTex = track(makeWallClockDialTexture(maxAniso));

  // Reusable shared materials with strong roughness contrast (>=0.25)
  const matWall = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92, metalness: 0.0 }));
  const matTrim = track(new THREE.MeshStandardMaterial({ color: '#f6f1e9', roughness: 0.58, metalness: 0.0 }));
  const matFloor = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.0 }));
  const matOak = track(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.54, metalness: 0.02 }));
  const matDarkOak = track(new THREE.MeshStandardMaterial({ map: darkOakTex, roughness: 0.58, metalness: 0.02 }));
  const matBrass = track(new THREE.MeshStandardMaterial({ color: '#d4af64', roughness: 0.24, metalness: 0.88 }));
  const matMetal = track(new THREE.MeshStandardMaterial({ color: '#3b414c', roughness: 0.34, metalness: 0.78 }));
  const matAluminum = track(new THREE.MeshStandardMaterial({ color: '#ced3db', roughness: 0.28, metalness: 0.85 }));
  const matFabricCream = track(new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.92, metalness: 0.0 }));
  const matDuvet = track(new THREE.MeshStandardMaterial({ color: '#8ba8a1', roughness: 0.94, metalness: 0.0 }));
  const matPillowAccent = track(new THREE.MeshStandardMaterial({ color: '#d9a48f', roughness: 0.92, metalness: 0.0 }));
  const matCurtain = track(new THREE.MeshStandardMaterial({ color: '#f7f1e7', roughness: 0.90, metalness: 0.0, side: THREE.DoubleSide }));
  const matPot = track(new THREE.MeshStandardMaterial({ color: '#c47452', roughness: 0.86, metalness: 0.0 }));
  const matSoil = track(new THREE.MeshStandardMaterial({ color: '#3e2d20', roughness: 0.98, metalness: 0.0 }));
  const matLeaf1 = track(new THREE.MeshStandardMaterial({ color: '#5c8d55', roughness: 0.65, metalness: 0.0, side: THREE.DoubleSide }));
  const matLeaf2 = track(new THREE.MeshStandardMaterial({ color: '#477643', roughness: 0.62, metalness: 0.0, side: THREE.DoubleSide }));

  /* =========================================================================
   * 1. ROOM ARCHITECTURE (Floor, Back Wall with Real Window Cutout, 2D View)
   * ======================================================================= */
  const roomW = 8.4;
  const wallZ = ROOM_BOUNDS.wallZ;
  const wallH = ROOM_BOUNDS.wallHeight;

  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, 3.6)), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.3);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // Subtle floor hitbox for click-to-walk
  const floorHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(roomW, 2.8)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  floorHitbox.rotation.x = -Math.PI / 2;
  floorHitbox.position.set(0, 0.004, -0.05);
  roomGroup.add(floorHitbox);

  // Invisible back wall drag plane for painting & wall clock
  const wallHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(roomW, wallH)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  wallHitbox.position.set(0, wallH / 2, wallZ + 0.04);
  roomGroup.add(wallHitbox);

  // Woven Area Rug in center of bedroom (offset Y = 0.008 to prevent Z-fighting)
  const rug = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.6, 0.012, 1.35)),
    track(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.96 })),
  );
  rug.position.set(-0.08, 0.006, 0.12);
  rug.receiveShadow = true;
  roomGroup.add(rug);

  // Back wall built via THREE.Shape with dynamic movable window hole cutout!
  const winW = 2.48;
  const winH = 1.36;
  let currentWinX = -0.05;
  const winBottomY = 1.06;

  const createBackWallGeo = (centerX: number) => {
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-roomW / 2, 0);
    wallShape.lineTo(roomW / 2, 0);
    wallShape.lineTo(roomW / 2, wallH);
    wallShape.lineTo(-roomW / 2, wallH);
    wallShape.closePath();

    const winHole = new THREE.Path();
    winHole.moveTo(centerX - winW / 2, winBottomY);
    winHole.lineTo(centerX + winW / 2, winBottomY);
    winHole.lineTo(centerX + winW / 2, winBottomY + winH);
    winHole.lineTo(centerX - winW / 2, winBottomY + winH);
    winHole.closePath();
    wallShape.holes.push(winHole);

    const geo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.14, bevelEnabled: false });
    const wPos = geo.attributes.position;
    const wUv = geo.attributes.uv;
    for (let i = 0; i < wPos.count; i++) {
      wUv.setXY(i, (wPos.getX(i) + roomW / 2) / roomW, wPos.getY(i) / wallH);
    }
    return geo;
  };

  let wallGeo = createBackWallGeo(currentWinX);
  const backWall = new THREE.Mesh(wallGeo, matWall);
  backWall.position.set(0, 0, wallZ - 0.14);
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  // Baseboard & crown molding
  const baseboard = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.14, 0.045)), matTrim);
  baseboard.position.set(0, 0.07, wallZ + 0.02);
  baseboard.receiveShadow = true;
  roomGroup.add(baseboard);

  const crown = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.09, 0.06)), matTrim);
  crown.position.set(0, wallH - 0.045, wallZ + 0.028);
  roomGroup.add(crown);

  // Left & right low bookend side walls (for clean diorama framing)
  const sideWallGeo = track(new THREE.BoxGeometry(0.14, wallH, 3.0));
  const leftWall = new THREE.Mesh(sideWallGeo, matWall);
  leftWall.position.set(-roomW / 2 + 0.07, wallH / 2, 0.16);
  leftWall.receiveShadow = true;
  roomGroup.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, matWall);
  rightWall.position.set(roomW / 2 - 0.07, wallH / 2, 0.16);
  rightWall.receiveShadow = true;
  roomGroup.add(rightWall);

  // Subtle floor front lip (diorama slab edge)
  const slabEdge = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.16, 3.6)), matDarkOak);
  slabEdge.position.set(0, -0.082, 0.3);
  roomGroup.add(slabEdge);

  // Window frame, sill, mullions & curtains
  const winGroup = new THREE.Group();
  winGroup.position.set(currentWinX, winBottomY + winH / 2, wallZ - 0.02);
  const fThick = 0.085;
  const fDepth = 0.18;

  const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.16, fThick, fDepth)), matTrim);
  topFrame.position.y = winH / 2 + fThick / 2 - 0.02;
  const botSill = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.28, 0.075, 0.26)), matTrim);
  botSill.position.set(0, -winH / 2 - 0.015, 0.055);
  botSill.castShadow = true;
  botSill.receiveShadow = true;
  const leftFrame = new THREE.Mesh(track(new THREE.BoxGeometry(fThick, winH + 0.08, fDepth)), matTrim);
  leftFrame.position.x = -winW / 2 - fThick / 2 + 0.02;
  const rightFrame = leftFrame.clone();
  rightFrame.position.x = winW / 2 + fThick / 2 - 0.02;

  const mullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, winH, 0.06)), matTrim);
  const mullionH = new THREE.Mesh(track(new THREE.BoxGeometry(winW, 0.036, 0.05)), matTrim);
  mullionH.position.y = 0.12;
  winGroup.add(topFrame, botSill, leftFrame, rightFrame, mullionV, mullionH);

  // Curtain rod & soft pleated linen curtains flanking the window
  const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, winW + 0.72, 12)), matBrass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, winH / 2 + 0.16, 0.12);
  winGroup.add(rod);

  const finialGeo = track(new THREE.SphereGeometry(0.032, 12, 10));
  const finL = new THREE.Mesh(finialGeo, matBrass);
  finL.position.set(-(winW / 2 + 0.37), winH / 2 + 0.16, 0.12);
  const finR = finL.clone();
  finR.position.x = winW / 2 + 0.37;
  winGroup.add(finL, finR);

  for (const side of [-1, 1]) {
    const curtainGrp = new THREE.Group();
    curtainGrp.position.set(side * (winW / 2 + 0.11), -0.05, 0.13);
    for (let f = 0; f < 4; f++) {
      const pleat = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.055, 0.072, winH + 0.42, 10, 1, true)),
        matCurtain,
      );
      pleat.position.set(side * (f * 0.075 - 0.08), 0, (f % 2) * 0.018);
      pleat.scale.set(0.85, 1, 0.52);
      pleat.castShadow = true;
      curtainGrp.add(pleat);
    }
    winGroup.add(curtainGrp);
  }
  roomGroup.add(winGroup);

  // 2D Illustrated Scenery Backdrop Planes behind window (Day & Night cross-fade!)
  const backdropGeo = track(new THREE.PlaneGeometry(5.6, 3.15));
  const windowDayMat = track(
    new THREE.MeshBasicMaterial({ map: dayTex, transparent: true, opacity: 1, depthWrite: false }),
  );
  const windowNightMat = track(
    new THREE.MeshBasicMaterial({ map: nightTex, transparent: true, opacity: 0, depthWrite: false }),
  );
  const windowTintMat = track(
    new THREE.MeshBasicMaterial({ color: '#ff9e5e', transparent: true, opacity: 0, depthWrite: false }),
  );

  const windowDayMesh = new THREE.Mesh(backdropGeo, windowDayMat);
  windowDayMesh.position.set(currentWinX, winBottomY + winH / 2 + 0.08, wallZ - 0.72);
  roomGroup.add(windowDayMesh);

  const windowNightMesh = new THREE.Mesh(backdropGeo, windowNightMat);
  windowNightMesh.position.set(currentWinX, winBottomY + winH / 2 + 0.08, wallZ - 0.74);
  roomGroup.add(windowNightMesh);

  const windowTintMesh = new THREE.Mesh(backdropGeo, windowTintMat);
  windowTintMesh.position.set(currentWinX, winBottomY + winH / 2 + 0.08, wallZ - 0.70);
  roomGroup.add(windowTintMesh);

  // Soft sunlight shaft pouring across bedroom floor during morning/day/sunset
  const shaftMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fff2cc',
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const sunShaftMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(2.3, 2.35)), shaftMat);
  sunShaftMesh.position.set(currentWinX + 0.28, 0.92, wallZ + 0.78);
  sunShaftMesh.rotation.set(-0.56, 0.08, 0);
  roomGroup.add(sunShaftMesh);

  /* =========================================================================
   * 2. FURNITURE BUILDERS (Composite 3-12 part PBR groups, bottom-center pivot)
   * ======================================================================= */
  const furnitureMap = {} as Record<FurnitureId, THREE.Group>;
  const pickableHitboxes: THREE.Mesh[] = [];

  // Invisible window hitbox so user can drag the window left/right in Arrange mode
  const windowHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(winW + 0.2, winH + 0.16, 0.28)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  windowHitbox.position.set(currentWinX, winBottomY + winH / 2, wallZ + 0.02);
  windowHitbox.userData.furnitureId = 'window';
  roomGroup.add(windowHitbox);
  pickableHitboxes.push(windowHitbox);

  const registerFurniture = (id: FurnitureId, group: THREE.Group, hitOffsetY = 0) => {
    const meta = FURNITURE_CATALOG[id];
    group.name = `Furniture_${id}`;
    group.userData.furnitureId = id;
    const hitGeo = track(new THREE.BoxGeometry(meta.halfW * 2, meta.height, meta.halfD * 2));
    const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = meta.surface === 'wall' ? 0 : meta.height / 2 + hitOffsetY;
    hit.userData.furnitureId = id;
    group.add(hit);
    pickableHitboxes.push(hit);
    furnitureMap[id] = group;
    roomGroup.add(group);
  };

  // --- BED (Tempat Tidur) ---
  const bed = new THREE.Group();
  const bedW = 2.02;
  const bedD = 1.12;
  const legGeo = track(new THREE.CylinderGeometry(0.036, 0.028, 0.26, 10));
  for (const lx of [-bedW / 2 + 0.1, bedW / 2 - 0.1]) {
    for (const lz of [-bedD / 2 + 0.1, bedD / 2 - 0.1]) {
      const leg = new THREE.Mesh(legGeo, matDarkOak);
      leg.position.set(lx, 0.13, lz);
      leg.castShadow = true;
      bed.add(leg);
    }
  }
  const bedRail = new THREE.Mesh(track(new THREE.BoxGeometry(bedW, 0.16, bedD)), matOak);
  bedRail.position.y = 0.22;
  bedRail.castShadow = true;
  bedRail.receiveShadow = true;
  bed.add(bedRail);

  const headboard = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.90, bedD + 0.04)), matDarkOak);
  headboard.position.set(-bedW / 2 + 0.04, 0.45, 0);
  headboard.castShadow = true;
  headboard.receiveShadow = true;
  bed.add(headboard);

  const headboardTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.055, bedD + 0.08)), matOak);
  headboardTop.position.set(-bedW / 2 + 0.04, 0.90, 0);
  bed.add(headboardTop);

  const footboard = new THREE.Mesh(track(new THREE.BoxGeometry(0.065, 0.48, bedD + 0.02)), matDarkOak);
  footboard.position.set(bedW / 2 - 0.032, 0.24, 0);
  footboard.castShadow = true;
  bed.add(footboard);

  // Mattress (top Y = 0.44m exact!)
  const mattress = new THREE.Mesh(track(new THREE.BoxGeometry(bedW - 0.14, 0.20, bedD - 0.08)), matFabricCream);
  mattress.position.set(0, 0.34, 0);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  bed.add(mattress);

  // Soft folded duvet blanket
  const duvet = new THREE.Mesh(track(new THREE.BoxGeometry(1.30, 0.09, bedD - 0.02)), matDuvet);
  duvet.position.set(0.30, 0.445, 0);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  bed.add(duvet);

  const duvetFold = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.105, bedD)), matFabricCream);
  duvetFold.position.set(-0.24, 0.45, 0);
  duvetFold.castShadow = true;
  bed.add(duvetFold);

  // Two cozy pillows at left headboard side (-X)
  const pillowGeo = track(new THREE.BoxGeometry(0.42, 0.13, 0.46));
  const pillow1 = new THREE.Mesh(pillowGeo, matFabricCream);
  pillow1.position.set(-0.68, 0.50, -0.24);
  pillow1.rotation.z = -0.14;
  pillow1.castShadow = true;
  const pillow2 = pillow1.clone();
  pillow2.position.set(-0.68, 0.50, 0.24);
  bed.add(pillow1, pillow2);

  const accentPillow = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.22, 0.28)), matPillowAccent);
  accentPillow.position.set(-0.46, 0.53, 0);
  accentPillow.rotation.z = -0.35;
  accentPillow.castShadow = true;
  bed.add(accentPillow);

  registerFurniture('bed', bed);

  // --- WARDROBE (Lemari) ---
  const wardrobe = new THREE.Group();
  const wdBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.10, 0.58)), matDarkOak);
  wdBase.position.y = 0.05;
  wdBase.castShadow = true;
  const wdBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 1.88, 0.54)), matOak);
  wdBody.position.y = 1.04;
  wdBody.castShadow = true;
  wdBody.receiveShadow = true;
  const wdCrown = new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.09, 0.62)), matDarkOak);
  wdCrown.position.y = 2.01;
  wdCrown.castShadow = true;
  wardrobe.add(wdBase, wdBody, wdCrown);

  // Shaker door panels + brass handles
  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.53, 1.72, 0.03)), matOak);
    door.position.set(side * 0.285, 1.04, 0.275);
    door.castShadow = true;
    const inset = new THREE.Mesh(track(new THREE.BoxGeometry(0.41, 1.50, 0.015)), matDarkOak);
    inset.position.set(side * 0.285, 1.04, 0.288);
    const handle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 10)), matBrass);
    handle.position.set(side * 0.075, 1.02, 0.312);
    wardrobe.add(door, inset, handle);
  }
  registerFurniture('wardrobe', wardrobe);

  // --- STUDY DESK (Meja Belajar) ---
  const desk = new THREE.Group();
  const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.048, 0.62)), matOak);
  deskTop.position.y = ROOM_BOUNDS.deskTopY - 0.024;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  desk.add(deskTop);

  // Left & right tapered legs + drawer pedestal on right side
  const dLegGeo = track(new THREE.CylinderGeometry(0.026, 0.019, 0.70, 10));
  for (const lz of [-0.24, 0.24]) {
    const legL = new THREE.Mesh(dLegGeo, matDarkOak);
    legL.position.set(-0.62, 0.35, lz);
    legL.castShadow = true;
    const legR = new THREE.Mesh(dLegGeo, matDarkOak);
    legR.position.set(0.62, 0.35, lz);
    legR.castShadow = true;
    desk.add(legL, legR);
  }
  const drawerUnit = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.44, 0.52)), matTrim);
  drawerUnit.position.set(0.46, 0.47, 0);
  drawerUnit.castShadow = true;
  desk.add(drawerUnit);

  for (let i = 0; i < 3; i++) {
    const face = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.12, 0.02)), matOak);
    face.position.set(0.46, 0.61 - i * 0.14, 0.265);
    const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.016, 10, 8)), matBrass);
    knob.position.set(0.46, 0.61 - i * 0.14, 0.285);
    desk.add(face, knob);
  }

  // Small stack of pastel books on left front of desk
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
  desk.add(book1, book2);
  registerFurniture('desk', desk);

  // --- STUDY CHAIR (Kursi Belajar) ---
  const chair = new THREE.Group();
  const baseHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 12)), matMetal);
  baseHub.position.y = 0.08;
  chair.add(baseHub);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.024, 0.032)), matMetal);
    arm.position.set(Math.cos(a) * 0.12, 0.055, Math.sin(a) * 0.12);
    arm.rotation.y = -a;
    const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 10)), matMetal);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(Math.cos(a) * 0.23, 0.024, Math.sin(a) * 0.23);
    chair.add(arm, wheel);
  }
  const piston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.025, 0.34, 10)), matAluminum);
  piston.position.y = 0.25;
  chair.add(piston);

  const seatMat = track(new THREE.MeshStandardMaterial({ color: '#6b7e8c', roughness: 0.88 }));
  const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.07, 0.44)), seatMat);
  seat.position.y = ROOM_BOUNDS.chairSeatTopY - 0.035;
  seat.castShadow = true;
  seat.receiveShadow = true;
  chair.add(seat);

  const backPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.44, 0.035)), matMetal);
  backPost.position.set(0, 0.60, -0.22);
  backPost.rotation.x = -0.10;
  const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.36, 0.065)), seatMat);
  backrest.position.set(0, 0.72, -0.21);
  backrest.rotation.x = -0.08;
  backrest.castShadow = true;
  chair.add(backPost, backrest);

  for (const side of [-1, 1]) {
    const arSupport = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.16, 0.025)), matMetal);
    arSupport.position.set(side * 0.22, 0.50, -0.02);
    const arTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.025, 0.26)), matDarkOak);
    arTop.position.set(side * 0.22, 0.585, 0.01);
    chair.add(arSupport, arTop);
  }
  registerFurniture('chair', chair);

  // --- POTTED PLANT (Pot Bunga) ---
  const plant = new THREE.Group();
  const saucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.175, 0.145, 0.03, 18)), matPot);
  saucer.position.y = 0.015;
  const potBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.125, 0.28, 18)), matPot);
  potBody.position.y = 0.16;
  potBody.castShadow = true;
  potBody.receiveShadow = true;
  const potRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.195, 0.185, 0.05, 18)), matPot);
  potRim.position.y = 0.29;
  const soil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.168, 0.168, 0.02, 16)), matSoil);
  soil.position.y = 0.295;
  plant.add(saucer, potBody, potRim, soil);

  const plantFoliage = new THREE.Group();
  plantFoliage.position.y = 0.30;
  const leafGeo = track(new THREE.SphereGeometry(0.12, 10, 8));
  leafGeo.scale(0.85, 0.12, 1.35);

  const stemHeights = [0.28, 0.38, 0.48, 0.34, 0.42, 0.52, 0.30, 0.44];
  for (let i = 0; i < stemHeights.length; i++) {
    const a = (i / stemHeights.length) * Math.PI * 2 + 0.3;
    const h = stemHeights[i];
    const spread = 0.08 + (i % 3) * 0.07;
    const stem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.008, 0.012, h, 6)),
      matLeaf2,
    );
    stem.position.set(Math.cos(a) * spread * 0.45, h / 2, Math.sin(a) * spread * 0.45);
    stem.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
    plantFoliage.add(stem);

    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? matLeaf1 : matLeaf2);
    leaf.position.set(Math.cos(a) * spread * 1.15, h * 0.92, Math.sin(a) * spread * 1.15);
    leaf.rotation.set(0.38 + (i % 2) * 0.2, -a + Math.PI / 2, 0);
    leaf.castShadow = true;
    plantFoliage.add(leaf);
  }
  plant.add(plantFoliage);
  registerFurniture('plant', plant);

  // --- STUDY LAMP (Lampu Belajar) ---
  const lamp = new THREE.Group();
  const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.095, 0.025, 16)), matMetal);
  lampBase.position.y = 0.0125;
  lampBase.castShadow = true;
  const arm1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8)), matBrass);
  arm1.position.set(-0.02, 0.12, 0);
  arm1.rotation.z = 0.24;
  const joint = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 8)), matMetal);
  joint.position.set(-0.045, 0.22, 0);
  const arm2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.20, 8)), matBrass);
  arm2.position.set(0.02, 0.295, 0);
  arm2.rotation.z = -0.68;

  const shadeMat = track(new THREE.MeshStandardMaterial({ color: '#e4ba6a', roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide }));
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
  lamp.add(lampBase, arm1, joint, arm2, shade, bulb, lampLight);
  registerFurniture('lamp', lamp);

  // --- LAPTOP / PC ---
  const pc = new THREE.Group();
  const laptopBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.018, 0.26)), matAluminum);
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
  const lidBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.25, 0.012)), matAluminum);
  lidBack.position.set(0, 0.125, -0.006);
  lidBack.castShadow = true;

  const pcCanvas = document.createElement('canvas');
  pcCanvas.width = 512;
  pcCanvas.height = 320;
  const pcCtx = pcCanvas.getContext('2d')!;
  drawPcScreen(pcCtx, 9, false, 0);
  const pcTex = track(new THREE.CanvasTexture(pcCanvas));
  pcTex.colorSpace = THREE.SRGBColorSpace;
  pcTex.anisotropy = maxAniso;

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
  pc.add(laptopBase, keyboard, trackpad, lidGrp);
  registerFurniture('pc', pc);

  // --- ALARM CLOCK (Jam Weker / Jam Meja) ---
  const alarm = new THREE.Group();
  const alBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.095, 0.075)), matDarkOak);
  alBody.position.y = 0.068;
  alBody.castShadow = true;
  const alFootL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.010, 0.028, 8)), matBrass);
  alFootL.position.set(-0.048, 0.014, 0);
  const alFootR = alFootL.clone();
  alFootR.position.x = 0.048;

  const bellGeo = track(new THREE.SphereGeometry(0.032, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const bellL = new THREE.Mesh(bellGeo, matBrass);
  bellL.position.set(-0.048, 0.128, 0);
  bellL.rotation.z = 0.35;
  const bellR = new THREE.Mesh(bellGeo, matBrass);
  bellR.position.set(0.048, 0.128, 0);
  bellR.rotation.z = -0.35;

  const hammer = new THREE.Mesh(track(new THREE.SphereGeometry(0.011, 8, 8)), matBrass);
  hammer.position.set(0, 0.145, 0);

  const alarmCanvas = document.createElement('canvas');
  alarmCanvas.width = 256;
  alarmCanvas.height = 128;
  const alarmCtx = alarmCanvas.getContext('2d')!;
  drawAlarmDisplay(alarmCtx, 9);
  const alarmTex = track(new THREE.CanvasTexture(alarmCanvas));
  alarmTex.colorSpace = THREE.SRGBColorSpace;
  alarmTex.anisotropy = maxAniso;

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
  alarm.add(alBody, alFootL, alFootR, bellL, bellR, hammer, alScreen);
  registerFurniture('alarm_clock', alarm);

  // --- WALL PAINTING (Lukisan Dinding) ---
  const painting = new THREE.Group();
  const pFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.90, 0.62, 0.04)), matDarkOak);
  pFrame.castShadow = true;
  const pMatBoard = new THREE.Mesh(track(new THREE.PlaneGeometry(0.80, 0.52)), matFabricCream);
  pMatBoard.position.z = 0.022;
  const pArtMat = track(
    new THREE.MeshStandardMaterial({ map: artNatureTex, roughness: 0.78 }),
  );
  const pArt = new THREE.Mesh(track(new THREE.PlaneGeometry(0.74, 0.46)), pArtMat);
  pArt.position.z = 0.025;
  painting.add(pFrame, pMatBoard, pArt);
  registerFurniture('painting', painting);

  // --- WALL CLOCK (Jam Dinding) ---
  const wallClock = new THREE.Group();
  const wcRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.21, 0.048, 28)), matDarkOak);
  wcRim.rotation.x = Math.PI / 2;
  wcRim.castShadow = true;
  const wcFace = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.185, 28)),
    track(new THREE.MeshStandardMaterial({ map: clockDialTex, roughness: 0.42 })),
  );
  wcFace.position.z = 0.026;

  const hourPivot = new THREE.Group();
  hourPivot.position.z = 0.032;
  const hourHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 0.095, 0.006)), matMetal);
  hourHand.position.y = 0.04;
  hourPivot.add(hourHand);

  const minPivot = new THREE.Group();
  minPivot.position.z = 0.036;
  const minHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.010, 0.138, 0.005)), matMetal);
  minHand.position.y = 0.06;
  minPivot.add(minHand);

  const capPin = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 10, 8)), matBrass);
  capPin.position.z = 0.04;
  wallClock.add(wcRim, wcFace, hourPivot, minPivot, capPin);
  registerFurniture('wall_clock', wallClock);

  // Selection highlight ring for Decorate mode
  const selectionRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.62, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.018;
  selectionRing.visible = false;
  roomGroup.add(selectionRing);

  // Helper updates
  let lastMinuteDrawn = -1;
  let lastPcDraw = -1;

  const updateClocks = (hoursFloat: number) => {
    const wrapped = ((hoursFloat % 24) + 24) % 24;
    const h = wrapped;
    const m = (wrapped - Math.floor(wrapped)) * 60;
    hourPivot.rotation.z = -((h % 12) / 12) * Math.PI * 2;
    minPivot.rotation.z = -(m / 60) * Math.PI * 2;

    const totalMin = Math.floor(wrapped * 60);
    if (totalMin !== lastMinuteDrawn) {
      lastMinuteDrawn = totalMin;
      drawAlarmDisplay(alarmCtx, wrapped);
      alarmTex.needsUpdate = true;
    }
  };

  const updateScreenGlow = (isNightFactor: number, isUsingPc: boolean, elapsed: number) => {
    const key = Math.floor(elapsed * (isUsingPc ? 3 : 0.35));
    if (key !== lastPcDraw) {
      lastPcDraw = key;
      drawPcScreen(pcCtx, lastMinuteDrawn >= 0 ? lastMinuteDrawn / 60 : 9, isUsingPc, elapsed);
      pcTex.needsUpdate = true;
    }
    pcScreenMat.emissiveIntensity = THREE.MathUtils.lerp(0.42, isUsingPc ? 1.15 : 0.78, isNightFactor);
  };

  const setPaintingArt = (art: PaintingArtId) => {
    pArtMat.map = art === 'nature' ? artNatureTex : artCatTex;
    pArtMat.needsUpdate = true;
  };

  const setLampState = (on: boolean) => {
    lampLight.visible = on;
    lampBulbMat.emissiveIntensity = on ? 2.4 : 0.0;
    lampBulbMat.color.set(on ? '#fff4d2' : '#d8d2c6');
  };

  const setWindowX = (x: number) => {
    const clamped = THREE.MathUtils.clamp(x, ROOM_BOUNDS.bedroomWindowMinX, ROOM_BOUNDS.bedroomWindowMaxX);
    if (Math.abs(clamped - currentWinX) < 0.002) return;
    currentWinX = clamped;
    const nextGeo = createBackWallGeo(currentWinX);
    wallGeo.dispose();
    wallGeo = nextGeo;
    backWall.geometry = nextGeo;
    winGroup.position.x = currentWinX;
    windowHitbox.position.x = currentWinX;
    sunShaftMesh.position.x = currentWinX + 0.28;
    windowDayMesh.position.x = currentWinX;
    windowNightMesh.position.x = currentWinX;
    windowTintMesh.position.x = currentWinX;
  };

  const getWindowX = () => currentWinX;

  const setWindowDayNight = (hoursFloat: number, camX: number) => {
    const h = ((hoursFloat % 24) + 24) % 24;
    // Night factor: 0 in full day (8..16), 1 in full night (20..5)
    let nightFactor = 0;
    if (h >= 16 && h < 20) {
      nightFactor = THREE.MathUtils.smoothstep(h, 16, 20);
    } else if (h >= 20 || h < 5) {
      nightFactor = 1;
    } else if (h >= 5 && h < 8) {
      nightFactor = 1 - THREE.MathUtils.smoothstep(h, 5, 8);
    }

    // Sunset/sunrise warm amber glow peak around 17:45 and 6:15
    const duskPeak = Math.max(
      Math.exp(-Math.pow((h - 17.8) / 1.35, 2)),
      Math.exp(-Math.pow((h - 6.3) / 1.15, 2)),
    );

    windowDayMat.opacity = 1 - nightFactor;
    windowNightMat.opacity = nightFactor;
    windowTintMat.opacity = duskPeak * 0.42;
    windowTintMat.color.set(h > 12 ? '#ff8b4f' : '#ffc178');

    // Subtle parallax shift on the 2D outside scenery!
    const px = currentWinX + camX * 0.14;
    windowDayMesh.position.x = px;
    windowNightMesh.position.x = px;
    windowTintMesh.position.x = px;

    // Volumetric sunbeam fades out smoothly at night
    shaftMat.opacity = (1 - nightFactor) * (0.055 + duskPeak * 0.045);
    shaftMat.color.set(duskPeak > 0.35 ? '#ffb57c' : '#fff3ce');
    sunShaftMesh.visible = shaftMat.opacity > 0.008;
  };

  return {
    roomGroup,
    furnitureMap,
    pickableHitboxes,
    floorHitbox,
    wallHitbox,
    windowHitbox,
    windowDayMesh,
    windowNightMesh,
    windowTintMesh,
    sunShaftMesh,
    lampBulbMat,
    lampLight,
    pcScreenMat,
    selectionRing,
    plantFoliage,
    updateClocks,
    updateScreenGlow,
    setPaintingArt,
    setLampState,
    setWindowX,
    getWindowX,
    setWindowDayNight,
    dispose: () => {
      wallGeo.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
