import * as THREE from 'three';
import {
  KITCHEN_FURNITURE_CATALOG,
  KitchenFurnitureId,
  KitchenLayoutOrder,
  PlateContentId,
  ROOM_BOUNDS,
} from '../types/game';
import windowDayUrl from '../assets/images/window_view_day_1798455933123.jpg';
import windowNightUrl from '../assets/images/window_view_night_1798455935686.jpg';

export interface KitchenSceneAssets {
  roomGroup: THREE.Group;
  furnitureMap: Record<KitchenFurnitureId, THREE.Group>;
  pickableHitboxes: THREE.Mesh[];
  floorHitbox: THREE.Mesh;
  windowHitbox: THREE.Mesh;
  selectionRing: THREE.Mesh;
  stoveModule: THREE.Group;
  sinkModule: THREE.Group;
  setWindowX: (x: number) => void;
  getWindowX: () => number;
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  setLightState: (on: boolean) => void;
  setKitchenLayout: (layout: KitchenLayoutOrder) => void;
  setPlateContent: (content: PlateContentId) => void;
  updateEffects: (dt: number, elapsed: number, isCooking: boolean, isWashing: boolean) => void;
  dispose: () => void;
}

function makeWoodTexture(baseHex: string, grainHex: string, maxAniso: number, plankCount = 6): THREE.CanvasTexture {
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
    for (let g = 0; g < 16; g++) {
      ctx.beginPath();
      const gy = y0 + (g / 16) * ph + Math.sin(i * 11 + g * 3) * 2.2;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + Math.sin(g) * 4, 340, gy - Math.cos(g) * 4, 512, gy);
      ctx.lineWidth = 1 + (g % 3) * 0.4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(55,34,18,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(512, y0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeKitchenFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cells = 4;
  const sz = 512 / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const warm = (x + y) % 2 === 0;
      ctx.fillStyle = warm ? '#ece2d3' : '#cfbba5';
      ctx.fillRect(x * sz, y * sz, sz, sz);
      ctx.fillStyle = warm ? 'rgba(255,252,246,0.14)' : 'rgba(92,68,48,0.06)';
      ctx.fillRect(x * sz + 4, y * sz + 4, sz - 8, sz - 8);
      ctx.strokeStyle = '#b4a390';
      ctx.lineWidth = 4;
      ctx.strokeRect(x * sz, y * sz, sz, sz);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2.2);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeKitchenWallTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Warm cream plaster upper wall
  const grd = ctx.createLinearGradient(0, 0, 0, 340);
  grd.addColorStop(0, '#f5efe6');
  grd.addColorStop(1, '#ede2d4');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 340);

  // Soft plaster grain specks
  ctx.fillStyle = 'rgba(140, 120, 96, 0.04)';
  for (let i = 0; i < 480; i++) {
    ctx.fillRect((i * 83) % 512, (i * 47) % 340, 2, 2);
  }

  // Pale sage ceramic subway tile lower wall / backsplash band
  ctx.fillStyle = '#dde4de';
  ctx.fillRect(0, 340, 512, 172);
  const tileH = 28;
  const tileW = 64;
  ctx.strokeStyle = '#b8c3bb';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y0 = 340 + row * tileH;
    const offset = row % 2 === 0 ? 0 : tileW / 2;
    for (let x = -tileW; x < 512 + tileW; x += tileW) {
      ctx.fillStyle = (row + Math.floor(x / tileW)) % 2 === 0 ? '#e3e9e4' : '#d5dfd7';
      ctx.fillRect(x + offset + 2, y0 + 2, tileW - 4, tileH - 4);
      ctx.strokeRect(x + offset, y0, tileW, tileH);
    }
  }

  // Thin molding rail between plaster & subway tile
  ctx.fillStyle = '#f8f3eb';
  ctx.fillRect(0, 332, 512, 10);
  ctx.fillStyle = 'rgba(80,68,54,0.16)';
  ctx.fillRect(0, 342, 512, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeRunnerTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5dcd0';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#c28c74';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 164);
  ctx.strokeStyle = '#7f998a';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, 452, 132);
  for (let x = 56; x < 460; x += 28) {
    ctx.fillStyle = 'rgba(127, 153, 138, 0.25)';
    ctx.fillRect(x, 42, 10, 108);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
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

export function buildKitchenScene(maxAniso: number): KitchenSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'CozyKitchenStage';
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
  const floorTex = track(makeKitchenFloorTexture(maxAniso));
  const wallTex = track(makeKitchenWallTexture(maxAniso));
  const oakTex = track(makeWoodTexture('#c79769', '#825630', maxAniso, 6));
  const darkOakTex = track(makeWoodTexture('#8a5e3c', '#4d321d', maxAniso, 5));
  const marbleTex = track(makeMarbleCounterTexture(maxAniso));
  const runnerTex = track(makeRunnerTexture(maxAniso));

  const matWall = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, metalness: 0.0 }));
  const matFloor = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.44, metalness: 0.0 }));
  const matTrim = track(new THREE.MeshStandardMaterial({ color: '#f7f3ec', roughness: 0.56, metalness: 0.0 }));
  const matCabinetSage = track(new THREE.MeshStandardMaterial({ color: '#8ca394', roughness: 0.62, metalness: 0.02 }));
  const matCabinetTrim = track(new THREE.MeshStandardMaterial({ color: '#799182', roughness: 0.65, metalness: 0.02 }));
  const matMarble = track(new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.28, metalness: 0.04 }));
  const matOak = track(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.52, metalness: 0.02 }));
  const matDarkOak = track(new THREE.MeshStandardMaterial({ map: darkOakTex, roughness: 0.58, metalness: 0.02 }));
  const matSteel = track(new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.24, metalness: 0.88 }));
  const matDarkSteel = track(new THREE.MeshStandardMaterial({ color: '#2f3540', roughness: 0.34, metalness: 0.72 }));
  const matBrass = track(new THREE.MeshStandardMaterial({ color: '#d4af64', roughness: 0.24, metalness: 0.88 }));
  const matCeramic = track(new THREE.MeshStandardMaterial({ color: '#f6f3ed', roughness: 0.26, metalness: 0.02 }));
  const matCurtain = track(new THREE.MeshStandardMaterial({ color: '#faf4ea', roughness: 0.9, side: THREE.DoubleSide }));
  const matCushion = track(new THREE.MeshStandardMaterial({ color: '#8ca394', roughness: 0.92 }));

  /* =========================================================================
   * 1. ARCHITECTURE (Floor, Dynamic Movable Cutout Window, 2D Day/Night View)
   * ======================================================================= */
  const roomW = 8.4;
  const wallZ = ROOM_BOUNDS.wallZ;
  const wallH = ROOM_BOUNDS.wallHeight;

  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, 3.6)), matFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.3);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  const floorHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(roomW, 2.8)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  floorHitbox.rotation.x = -Math.PI / 2;
  floorHitbox.position.set(0, 0.004, -0.05);
  roomGroup.add(floorHitbox);

  // Cozy runner mat in front of kitchen counter
  const runner = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.8, 0.01, 0.62)),
    track(new THREE.MeshStandardMaterial({ map: runnerTex, roughness: 0.96 })),
  );
  runner.position.set(-1.58, 0.005, -0.18);
  runner.receiveShadow = true;
  roomGroup.add(runner);

  // Back wall with movable cutout window above the backsplash
  const winW = 2.18;
  const winH = 1.18;
  const winBottomY = 1.16;
  let currentWinX = -1.55;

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

  const baseboard = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.12, 0.045)), matTrim);
  baseboard.position.set(0, 0.06, wallZ + 0.02);
  roomGroup.add(baseboard);

  const crown = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.09, 0.06)), matTrim);
  crown.position.set(0, wallH - 0.045, wallZ + 0.028);
  roomGroup.add(crown);

  const sideWallGeo = track(new THREE.BoxGeometry(0.14, wallH, 3.0));
  const leftWall = new THREE.Mesh(sideWallGeo, matWall);
  leftWall.position.set(-roomW / 2 + 0.07, wallH / 2, 0.16);
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(sideWallGeo, matWall);
  rightWall.position.set(roomW / 2 - 0.07, wallH / 2, 0.16);
  rightWall.receiveShadow = true;
  roomGroup.add(leftWall, rightWall);

  const slabEdge = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.16, 3.6)), matDarkOak);
  slabEdge.position.set(0, -0.082, 0.3);
  roomGroup.add(slabEdge);

  // Kitchen Window Frame + Cafe Valance Curtain
  const winGroup = new THREE.Group();
  winGroup.position.set(currentWinX, winBottomY + winH / 2, wallZ - 0.02);
  const fThick = 0.08;
  const fDepth = 0.18;

  const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.15, fThick, fDepth)), matTrim);
  topFrame.position.y = winH / 2 + fThick / 2 - 0.02;
  const botSill = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.24, 0.07, 0.24)), matTrim);
  botSill.position.set(0, -winH / 2 - 0.015, 0.05);
  botSill.castShadow = true;
  const leftFrame = new THREE.Mesh(track(new THREE.BoxGeometry(fThick, winH + 0.08, fDepth)), matTrim);
  leftFrame.position.x = -winW / 2 - fThick / 2 + 0.02;
  const rightFrame = leftFrame.clone();
  rightFrame.position.x = winW / 2 + fThick / 2 - 0.02;
  const mullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, winH, 0.06)), matTrim);
  const mullionH = new THREE.Mesh(track(new THREE.BoxGeometry(winW, 0.036, 0.05)), matTrim);
  mullionH.position.y = 0.08;
  winGroup.add(topFrame, botSill, leftFrame, rightFrame, mullionV, mullionH);

  // Brass rod + soft pleated cafe valance at top of window
  const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, winW + 0.52, 12)), matBrass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, winH / 2 + 0.14, 0.11);
  winGroup.add(rod);

  const valanceCount = 12;
  for (let i = 0; i < valanceCount; i++) {
    const px = -winW / 2 + (i + 0.5) * (winW / valanceCount);
    const pleat = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.068, 0.082, 0.28, 8, 1, true)),
      matCurtain,
    );
    pleat.position.set(px, winH / 2 - 0.01, 0.11 + (i % 2) * 0.012);
    pleat.scale.set(1.25, 1, 0.45);
    winGroup.add(pleat);
  }
  // Tiny herb pot on window sill
  const sillPot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.042, 0.08, 12)), track(new THREE.MeshStandardMaterial({ color: '#c47452', roughness: 0.85 })));
  sillPot.position.set(winW / 2 - 0.22, -winH / 2 + 0.055, 0.09);
  const sillLeaf = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 10, 8)), track(new THREE.MeshStandardMaterial({ color: '#5c8d55', roughness: 0.7 })));
  sillLeaf.position.set(winW / 2 - 0.22, -winH / 2 + 0.125, 0.09);
  sillLeaf.scale.set(1.1, 0.75, 0.9);
  winGroup.add(sillPot, sillLeaf);

  roomGroup.add(winGroup);

  // 2D Exterior Backdrop behind window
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
  const windowNightMesh = new THREE.Mesh(backdropGeo, windowNightMat);
  windowNightMesh.position.set(currentWinX, winBottomY + winH / 2 + 0.08, wallZ - 0.74);
  const windowTintMesh = new THREE.Mesh(backdropGeo, windowTintMat);
  windowTintMesh.position.set(currentWinX, winBottomY + winH / 2 + 0.08, wallZ - 0.70);
  roomGroup.add(windowDayMesh, windowNightMesh, windowTintMesh);

  const shaftMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fff2cc',
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const sunShaftMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(2.1, 2.2)), shaftMat);
  sunShaftMesh.position.set(currentWinX + 0.22, 0.96, wallZ + 0.78);
  sunShaftMesh.rotation.set(-0.56, 0.08, 0);
  roomGroup.add(sunShaftMesh);

  // Cozy warm ceiling pendant light over dining area
  const pendantCord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.72, 8)), matDarkSteel);
  pendantCord.position.set(2.08, 2.74, 0.14);
  const pendantShade = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.24, 0.16, 20, 1, true)),
    track(new THREE.MeshStandardMaterial({ color: '#e5b970', roughness: 0.42, metalness: 0.2, side: THREE.DoubleSide })),
  );
  pendantShade.position.set(2.08, 2.34, 0.14);
  const pendantBulbMat = track(
    new THREE.MeshStandardMaterial({ color: '#fff4d4', emissive: '#ffc46a', emissiveIntensity: 1.8, roughness: 0.2 }),
  );
  const pendantBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 12, 10)), pendantBulbMat);
  pendantBulb.position.set(2.08, 2.27, 0.14);
  const pendantLight = new THREE.PointLight('#ffd28e', 2.4, 6.2, 1.6);
  pendantLight.position.set(2.08, 2.15, 0.14);
  roomGroup.add(pendantCord, pendantShade, pendantBulb, pendantLight);

  /* =========================================================================
   * 2. KITCHEN FURNITURE (Half-Room Kitchen Set w/ Swappable Stove & Sink + Dining)
   * ======================================================================= */
  const furnitureMap = {} as Record<KitchenFurnitureId, THREE.Group>;
  const pickableHitboxes: THREE.Mesh[] = [];

  const windowHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(winW + 0.2, winH + 0.16, 0.28)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  windowHitbox.position.set(currentWinX, winBottomY + winH / 2, wallZ + 0.02);
  windowHitbox.userData.furnitureId = 'window';
  roomGroup.add(windowHitbox);
  pickableHitboxes.push(windowHitbox);

  const registerFurniture = (id: KitchenFurnitureId, group: THREE.Group) => {
    const meta = KITCHEN_FURNITURE_CATALOG[id];
    group.name = `Kitchen_${id}`;
    group.userData.furnitureId = id;
    const hitGeo = track(new THREE.BoxGeometry(meta.halfW * 2, meta.height, meta.halfD * 2));
    const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = meta.height / 2;
    hit.userData.furnitureId = id;
    group.add(hit);
    pickableHitboxes.push(hit);
    furnitureMap[id] = group;
    roomGroup.add(group);
  };

  // --- KITCHEN SET (~half the room width = 4.08m, 3 modular bays!) ---
  const kitchenSet = new THREE.Group();
  const bayW = 1.32;
  const counterH = ROOM_BOUNDS.kitchenCounterTopY;
  const baseD = 0.64;

  // Toe kick plinth spanning entire kitchen set
  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(4.02, 0.10, baseD - 0.06)), matDarkOak);
  plinth.position.set(0, 0.05, -0.02);
  kitchenSet.add(plinth);

  // Side end panels
  for (const sx of [-2.01, 2.01]) {
    const panel = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, counterH - 0.04, baseD)), matCabinetTrim);
    panel.position.set(sx, (counterH - 0.04) / 2 + 0.02, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    kitchenSet.add(panel);
  }

  // CENTER BAY (Prep counter + Shaker cabinet + wooden cutting board + jars)
  const centerBay = new THREE.Group();
  const cBody = new THREE.Mesh(track(new THREE.BoxGeometry(bayW, counterH - 0.14, baseD - 0.02)), matCabinetSage);
  cBody.position.set(0, 0.10 + (counterH - 0.14) / 2, 0);
  cBody.castShadow = true;
  cBody.receiveShadow = true;
  centerBay.add(cBody);

  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.56, 0.028)), matCabinetSage);
    door.position.set(side * 0.31, 0.42, baseD / 2 + 0.005);
    const inset = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.44, 0.015)), matCabinetTrim);
    inset.position.set(side * 0.31, 0.42, baseD / 2 + 0.016);
    const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 8)), matBrass);
    knob.position.set(side * 0.09, 0.58, baseD / 2 + 0.036);
    centerBay.add(door, inset, knob);
  }
  const cTop = new THREE.Mesh(track(new THREE.BoxGeometry(bayW + 0.04, 0.048, baseD + 0.05)), matMarble);
  cTop.position.set(0, counterH - 0.024, 0.01);
  cTop.castShadow = true;
  cTop.receiveShadow = true;
  centerBay.add(cTop);

  // Prep details: cutting board, ceramic jar crock, fruit bowl
  const board = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.026, 0.30)), matOak);
  board.position.set(-0.22, counterH + 0.013, 0.06);
  board.rotation.y = 0.08;
  const crock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.055, 0.14, 14)), matCeramic);
  crock.position.set(0.32, counterH + 0.07, -0.14);
  for (let s = -1; s <= 1; s++) {
    const spoon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.008, 0.22, 6)), matDarkOak);
    spoon.position.set(0.32 + s * 0.022, counterH + 0.17, -0.14);
    spoon.rotation.z = s * 0.22;
    centerBay.add(spoon);
  }
  const spice1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10)), track(new THREE.MeshStandardMaterial({ color: '#d89b72', roughness: 0.45 })));
  spice1.position.set(0.14, counterH + 0.045, -0.16);
  const spice2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10)), track(new THREE.MeshStandardMaterial({ color: '#7ea290', roughness: 0.45 })));
  spice2.position.set(0.05, counterH + 0.055, -0.17);
  centerBay.add(board, crock, spice1, spice2);
  kitchenSet.add(centerBay);

  // High floating shelf cleanly above window top (y = 2.48m) so window slides freely!
  const upperShelf = new THREE.Mesh(track(new THREE.BoxGeometry(3.75, 0.048, 0.24)), matOak);
  upperShelf.position.set(0, 2.52, -0.20);
  upperShelf.castShadow = true;
  kitchenSet.add(upperShelf);
  for (const bx of [-1.45, 0, 1.45]) {
    const brk = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.12, 0.18)), matBrass);
    brk.position.set(bx, 2.44, -0.22);
    kitchenSet.add(brk);
  }

  // --- SWAPPABLE MODULE 1: STOVE (Kompor + Oven + Range Hood + Pot + Steam) ---
  const stoveModule = new THREE.Group();
  stoveModule.name = 'KitchenStoveModule';
  const sBody = new THREE.Mesh(track(new THREE.BoxGeometry(bayW, counterH - 0.14, baseD - 0.02)), matSteel);
  sBody.position.set(0, 0.10 + (counterH - 0.14) / 2, 0);
  sBody.castShadow = true;
  sBody.receiveShadow = true;
  stoveModule.add(sBody);

  // Built-in oven front window + handle + knobs
  const ovenGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.42, 0.025)),
    track(new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.14, metalness: 0.4 })),
  );
  ovenGlass.position.set(0, 0.37, baseD / 2 + 0.008);
  const ovenHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.86, 10)), matBrass);
  ovenHandle.rotation.z = Math.PI / 2;
  ovenHandle.position.set(0, 0.62, baseD / 2 + 0.042);
  stoveModule.add(ovenGlass, ovenHandle);

  for (let k = 0; k < 4; k++) {
    const knob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 12)), matDarkSteel);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-0.34 + k * 0.225, 0.74, baseD / 2 + 0.02);
    stoveModule.add(knob);
  }

  // Stove top + 4 burners + grates
  const sTop = new THREE.Mesh(track(new THREE.BoxGeometry(bayW + 0.04, 0.048, baseD + 0.05)), matDarkSteel);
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
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.095, 0.016, 8, 18)), matDarkSteel);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, counterH + 0.012, bz);
    const flame = new THREE.Mesh(track(new THREE.RingGeometry(0.052, 0.088, 16)), burnerGlowMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(bx, counterH + 0.008, bz);
    stoveModule.add(ring, flame);
  }

  // Cozy cooking pot + skillet pan
  const potBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.135, 0.15, 18)), matSteel);
  potBody.position.set(-0.30, counterH + 0.085, 0.14);
  potBody.castShadow = true;
  const potLid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.145, 0.025, 18)), matBrass);
  potLid.position.set(-0.30, counterH + 0.165, 0.14);
  const pan = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.115, 0.045, 18)), matDarkSteel);
  pan.position.set(0.30, counterH + 0.032, 0.14);
  const panHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8)), matDarkOak);
  panHandle.rotation.z = Math.PI / 2;
  panHandle.position.set(0.49, counterH + 0.045, 0.14);
  stoveModule.add(potBody, potLid, pan, panHandle);

  // Sleek stainless range hood above the stove (moves smoothly with stove swap!)
  const hoodFlue = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.92, 0.24)), matSteel);
  hoodFlue.position.set(0, 2.55, -0.18);
  const hoodCanopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.56, 0.22, 4)), matSteel);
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

  // Steam sprites over cooking pot
  const steamSprites: THREE.Sprite[] = [
    makeSoftCircleSprite('rgba(255,255,255,0.68)'),
    makeSoftCircleSprite('rgba(255,255,255,0.58)'),
    makeSoftCircleSprite('rgba(255,255,255,0.5)'),
  ];
  steamSprites.forEach((sp) => {
    sp.visible = false;
    stoveModule.add(sp);
  });

  // --- SWAPPABLE MODULE 2: SINK (Tempat Cuci Piring + Keran + Rak Piring + Air) ---
  const sinkModule = new THREE.Group();
  sinkModule.name = 'KitchenSinkModule';
  const skBody = new THREE.Mesh(track(new THREE.BoxGeometry(bayW, counterH - 0.14, baseD - 0.02)), matCabinetSage);
  skBody.position.set(0, 0.10 + (counterH - 0.14) / 2, 0);
  skBody.castShadow = true;
  skBody.receiveShadow = true;
  sinkModule.add(skBody);

  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.56, 0.028)), matCabinetSage);
    door.position.set(side * 0.31, 0.42, baseD / 2 + 0.005);
    const inset = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.44, 0.015)), matCabinetTrim);
    inset.position.set(side * 0.31, 0.42, baseD / 2 + 0.016);
    const knob = new THREE.Mesh(track(new THREE.SphereGeometry(0.018, 10, 8)), matBrass);
    knob.position.set(side * 0.09, 0.58, baseD / 2 + 0.036);
    sinkModule.add(door, inset, knob);
  }

  // Marble counter surrounding recessed basin
  const skTop = new THREE.Mesh(track(new THREE.BoxGeometry(bayW + 0.04, 0.048, baseD + 0.05)), matMarble);
  skTop.position.set(0, counterH - 0.024, 0.01);
  skTop.castShadow = true;
  skTop.receiveShadow = true;
  sinkModule.add(skTop);

  // Stainless recessed basin illusion (raised rim + inner dark cavity + drain)
  const sinkRim = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.028, 0.44)), matSteel);
  sinkRim.position.set(-0.14, counterH + 0.006, 0.02);
  const sinkBasin = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.66, 0.018, 0.34)),
    track(new THREE.MeshStandardMaterial({ color: '#8f98a2', roughness: 0.25, metalness: 0.8 })),
  );
  sinkBasin.position.set(-0.14, counterH + 0.014, 0.02);
  const sinkDrain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12)), matDarkSteel);
  sinkDrain.position.set(-0.14, counterH + 0.018, 0.02);
  sinkModule.add(sinkRim, sinkBasin, sinkDrain);

  // Curved gooseneck faucet + lever handle
  const faucetStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.022, 0.22, 12)), matBrass);
  faucetStem.position.set(-0.14, counterH + 0.11, -0.17);
  const faucetArc = new THREE.Mesh(track(new THREE.TorusGeometry(0.088, 0.015, 10, 18, Math.PI)), matBrass);
  faucetArc.rotation.y = Math.PI / 2;
  faucetArc.position.set(-0.14, counterH + 0.22, -0.082);
  const lever = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.085, 8)), matBrass);
  lever.rotation.z = -0.8;
  lever.position.set(-0.04, counterH + 0.08, -0.17);
  sinkModule.add(faucetStem, faucetArc, lever);

  // Dish drying rack with ceramic plates on side of sink
  const rackBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.022, 0.30)), matDarkSteel);
  rackBase.position.set(0.42, counterH + 0.012, 0.02);
  sinkModule.add(rackBase);
  for (let p = 0; p < 3; p++) {
    const plate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.105, 0.016, 18)), matCeramic);
    plate.rotation.z = Math.PI / 2 - 0.16;
    plate.position.set(0.34 + p * 0.068, counterH + 0.115, 0.02);
    sinkModule.add(plate);
  }
  const soapBottle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.030, 0.13, 12)), track(new THREE.MeshStandardMaterial({ color: '#c48f6e', roughness: 0.3 })));
  soapBottle.position.set(-0.56, counterH + 0.065, -0.14);
  sinkModule.add(soapBottle);

  // Water stream & bubbles visible when washing dishes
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
    sinkModule.add(b);
  });

  // Initial left/right positions
  let targetStoveX = -ROOM_BOUNDS.kitchenModuleOffsetX;
  let targetSinkX = ROOM_BOUNDS.kitchenModuleOffsetX;
  stoveModule.position.x = targetStoveX;
  sinkModule.position.x = targetSinkX;

  kitchenSet.add(stoveModule, sinkModule);
  registerFurniture('kitchen_set', kitchenSet);

  // --- DINING TABLE (Meja Makan) ---
  const diningTable = new THREE.Group();
  const dtW = 1.56;
  const dtD = 0.88;
  const dtH = ROOM_BOUNDS.diningTableTopY;
  const dtTop = new THREE.Mesh(track(new THREE.BoxGeometry(dtW, 0.052, dtD)), matOak);
  dtTop.position.y = dtH - 0.026;
  dtTop.castShadow = true;
  dtTop.receiveShadow = true;
  diningTable.add(dtTop);

  const apron = new THREE.Mesh(track(new THREE.BoxGeometry(dtW - 0.18, 0.085, dtD - 0.18)), matDarkOak);
  apron.position.y = dtH - 0.088;
  diningTable.add(apron);

  const dtLegGeo = track(new THREE.CylinderGeometry(0.036, 0.024, dtH - 0.05, 10));
  for (const lx of [-dtW / 2 + 0.12, dtW / 2 - 0.12]) {
    for (const lz of [-dtD / 2 + 0.12, dtD / 2 - 0.12]) {
      const leg = new THREE.Mesh(dtLegGeo, matDarkOak);
      leg.position.set(lx, (dtH - 0.05) / 2, lz);
      leg.castShadow = true;
      diningTable.add(leg);
    }
  }

  // Table runner & small centerpiece flower vase (plates/glass/pitcher are movable separate items!)
  const tableRunner = new THREE.Mesh(track(new THREE.BoxGeometry(dtW - 0.12, 0.006, 0.28)), track(new THREE.MeshStandardMaterial({ color: '#f3ede2', roughness: 0.94 })));
  tableRunner.position.y = dtH + 0.003;
  diningTable.add(tableRunner);

  const vase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.034, 0.12, 14)), matCeramic);
  vase.position.set(0.0, dtH + 0.06, -0.22);
  const bloom1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 10, 8)), track(new THREE.MeshStandardMaterial({ color: '#e59a86', roughness: 0.8 })));
  bloom1.position.set(-0.025, dtH + 0.145, -0.21);
  const bloom2 = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 10, 8)), track(new THREE.MeshStandardMaterial({ color: '#f3cf7a', roughness: 0.8 })));
  bloom2.position.set(0.028, dtH + 0.135, -0.23);
  diningTable.add(vase, bloom1, bloom2);
  registerFurniture('dining_table', diningTable);

  // --- DINING CHAIRS (2 Kursi Makan) ---
  const buildDiningChair = () => {
    const ch = new THREE.Group();
    const legGeo = track(new THREE.CylinderGeometry(0.022, 0.018, ROOM_BOUNDS.diningChairSeatTopY, 8));
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.18, 0.18]) {
        const l = new THREE.Mesh(legGeo, matDarkOak);
        l.position.set(lx, ROOM_BOUNDS.diningChairSeatTopY / 2, lz);
        l.castShadow = true;
        ch.add(l);
      }
    }
    const seatFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.04, 0.42)), matOak);
    seatFrame.position.y = ROOM_BOUNDS.diningChairSeatTopY - 0.02;
    const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.035, 0.38)), matCushion);
    cushion.position.y = ROOM_BOUNDS.diningChairSeatTopY + 0.01;
    ch.add(seatFrame, cushion);

    for (const sx of [-0.18, 0.18]) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.020, 0.020, 0.46, 8)), matDarkOak);
      post.position.set(sx, ROOM_BOUNDS.diningChairSeatTopY + 0.22, -0.18);
      ch.add(post);
    }
    for (let r = 0; r < 2; r++) {
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.06, 0.022)), matOak);
      slat.position.set(0, ROOM_BOUNDS.diningChairSeatTopY + 0.24 + r * 0.14, -0.18);
      ch.add(slat);
    }
    return ch;
  };

  registerFurniture('dining_chair_l', buildDiningChair());
  registerFurniture('dining_chair_r', buildDiningChair());

  // --- FRIDGE (Kulkas 2 Pintu Retro Cozy) ---
  const fridge = new THREE.Group();
  const matFridge = track(new THREE.MeshStandardMaterial({ color: '#dce4df', roughness: 0.30, metalness: 0.18 }));
  const matFridgeTrim = track(new THREE.MeshStandardMaterial({ color: '#c8d3cc', roughness: 0.34, metalness: 0.2 }));
  const fridgeBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.88, 0.62)), matFridge);
  fridgeBody.position.y = 0.96;
  fridgeBody.castShadow = true;
  fridgeBody.receiveShadow = true;
  fridge.add(fridgeBody);
  for (const fx of [-0.28, 0.28]) {
    for (const fz of [-0.22, 0.22]) {
      const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.03, 0.05, 10)), matDarkSteel);
      foot.position.set(fx, 0.025, fz);
      fridge.add(foot);
    }
  }
  // Upper fridge door & lower freezer door
  const upperDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 1.12, 0.04)), matFridge);
  upperDoor.position.set(0, 1.30, 0.32);
  upperDoor.castShadow = true;
  const lowerDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.66, 0.04)), matFridgeTrim);
  lowerDoor.position.set(0, 0.37, 0.32);
  lowerDoor.castShadow = true;
  const doorSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.018, 0.02)), matDarkSteel);
  doorSeam.position.set(0, 0.72, 0.325);
  const handleUp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 10)), matBrass);
  handleUp.position.set(0.26, 1.18, 0.365);
  const handleLo = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 10)), matBrass);
  handleLo.position.set(0.26, 0.48, 0.365);
  // Subtle chilled water/ice slot accent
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
  fridge.add(upperDoor, lowerDoor, doorSeam, handleUp, handleLo, iceSlot, iceGlow);
  registerFurniture('fridge', fridge);

  // --- WATER DISPENSER (Dispenser Air + Galon Biru Transparan) ---
  const dispenser = new THREE.Group();
  const dispBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.90, 0.36)), matTrim);
  dispBody.position.y = 0.45;
  dispBody.castShadow = true;
  dispBody.receiveShadow = true;
  const dispRecess = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.22, 0.06)), matDarkSteel);
  dispRecess.position.set(0, 0.68, 0.165);
  const dispTray = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.032, 0.12)), matSteel);
  dispTray.position.set(0, 0.56, 0.20);
  const tapHot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8)), track(new THREE.MeshStandardMaterial({ color: '#df6c5c', roughness: 0.35 })));
  tapHot.rotation.x = Math.PI / 2;
  tapHot.position.set(-0.065, 0.74, 0.195);
  const tapCold = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8)), track(new THREE.MeshStandardMaterial({ color: '#5c9de0', roughness: 0.35 })));
  tapCold.rotation.x = Math.PI / 2;
  tapCold.position.set(0.065, 0.74, 0.195);
  const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.155, 0.055, 16)), matSteel);
  collar.position.y = 0.925;
  // Translucent blue water gallon jug
  const matGallon = track(
    new THREE.MeshStandardMaterial({
      color: '#73b8f0',
      transparent: true,
      opacity: 0.66,
      roughness: 0.14,
      metalness: 0.08,
    }),
  );
  const gallonBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.135, 0.32, 18)), matGallon);
  gallonBase.position.y = 1.11;
  const gallonTop = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)), matGallon);
  gallonTop.position.y = 1.26;
  const gallonRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.136, 0.009, 6, 18)), matGallon);
  gallonRing.rotation.x = Math.PI / 2;
  gallonRing.position.y = 1.12;
  dispenser.add(dispBody, dispRecess, dispTray, tapHot, tapCold, collar, gallonBase, gallonTop, gallonRing);
  registerFurniture('water_dispenser', dispenser);

  // --- KITCHEN POTTED PLANT (Pot Bunga Dapur) ---
  const kitchenPlant = new THREE.Group();
  const matPot = track(new THREE.MeshStandardMaterial({ color: '#c47452', roughness: 0.86 }));
  const matSoil = track(new THREE.MeshStandardMaterial({ color: '#3e2d20', roughness: 0.98 }));
  const matLeaf1 = track(new THREE.MeshStandardMaterial({ color: '#5c8d55', roughness: 0.65, side: THREE.DoubleSide }));
  const matLeaf2 = track(new THREE.MeshStandardMaterial({ color: '#477643', roughness: 0.62, side: THREE.DoubleSide }));
  const kpSaucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.175, 0.145, 0.03, 18)), matPot);
  kpSaucer.position.y = 0.015;
  const kpBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.125, 0.28, 18)), matPot);
  kpBody.position.y = 0.16;
  kpBody.castShadow = true;
  const kpRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.195, 0.185, 0.05, 18)), matPot);
  kpRim.position.y = 0.29;
  const kpSoil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.168, 0.168, 0.02, 16)), matSoil);
  kpSoil.position.y = 0.295;
  kitchenPlant.add(kpSaucer, kpBody, kpRim, kpSoil);

  const kitchenPlantFoliage = new THREE.Group();
  kitchenPlantFoliage.position.y = 0.30;
  const kpLeafGeo = track(new THREE.SphereGeometry(0.12, 10, 8));
  kpLeafGeo.scale(0.85, 0.12, 1.35);
  const kpHeights = [0.28, 0.38, 0.48, 0.34, 0.42, 0.50, 0.30];
  for (let i = 0; i < kpHeights.length; i++) {
    const a = (i / kpHeights.length) * Math.PI * 2 + 0.2;
    const h = kpHeights[i];
    const spread = 0.08 + (i % 3) * 0.065;
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, h, 6)), matLeaf2);
    stem.position.set(Math.cos(a) * spread * 0.45, h / 2, Math.sin(a) * spread * 0.45);
    stem.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
    const leaf = new THREE.Mesh(kpLeafGeo, i % 2 === 0 ? matLeaf1 : matLeaf2);
    leaf.position.set(Math.cos(a) * spread * 1.12, h * 0.92, Math.sin(a) * spread * 1.12);
    leaf.rotation.set(0.38 + (i % 2) * 0.2, -a + Math.PI / 2, 0);
    leaf.castShadow = true;
    kitchenPlantFoliage.add(stem, leaf);
  }
  kitchenPlant.add(kitchenPlantFoliage);
  registerFurniture('kitchen_plant', kitchenPlant);

  // --- PLATE (Piring — bisa Kosong, diisi Makanan, atau Buah-buahan!) ---
  const plate = new THREE.Group();
  const plateRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.105, 0.022, 22)), matCeramic);
  plateRim.position.y = 0.011;
  plateRim.castShadow = true;
  const plateWell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.105, 0.095, 0.008, 20)),
    track(new THREE.MeshStandardMaterial({ color: '#e9e4da', roughness: 0.28 })),
  );
  plateWell.position.y = 0.021;
  plate.add(plateRim, plateWell);

  // Group: Makanan (Rice dome, glazed chicken/steak, sunny-side egg, broccoli)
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
  plate.add(plateFoodGroup);

  // Group: Buah-buahan (Apple, Orange, Banana, Grapes)
  const plateFruitGroup = new THREE.Group();
  const apple = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.042, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: '#d93f3b', roughness: 0.36 })),
  );
  apple.position.set(-0.042, 0.062, -0.015);
  const appleStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 6)), matDarkOak);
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
  plate.add(plateFruitGroup);

  registerFurniture('plate', plate);

  // --- GLASS (Gelas Minum Transparan + Air) ---
  const glass = new THREE.Group();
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
  const gWall = new THREE.Mesh(track(new THREE.CylinderGeometry(0.040, 0.032, 0.115, 16, 1, true)), matGlass);
  gWall.position.y = 0.058;
  const gBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.033, 0.033, 0.012, 16)), matGlass);
  gBase.position.y = 0.006;
  const gWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.030, 0.072, 14)), matWater);
  gWater.position.y = 0.042;
  glass.add(gBase, gWall, gWater);
  registerFurniture('glass', glass);

  // --- WATER PITCHER (Tempat Air Minum / Teko) ---
  const pitcher = new THREE.Group();
  const pBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.082, 0.19, 18, 1, true)), matGlass);
  pBody.position.y = 0.105;
  const pBottom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.078, 0.014, 18)), matGlass);
  pBottom.position.y = 0.007;
  const pWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.066, 0.076, 0.13, 16)), matWater);
  pWater.position.y = 0.075;
  const pLid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.066, 0.022, 18)), matTrim);
  pLid.position.y = 0.205;
  const pKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 10, 8)), matBrass);
  pKnob.position.y = 0.225;
  const pHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.048, 0.010, 8, 16, Math.PI)), matGlass);
  pHandle.rotation.z = -Math.PI / 2;
  pHandle.position.set(0.078, 0.115, 0);
  const pSpout = new THREE.Mesh(track(new THREE.ConeGeometry(0.022, 0.045, 8)), matGlass);
  pSpout.rotation.z = Math.PI / 2.2;
  pSpout.position.set(-0.078, 0.175, 0);
  pitcher.add(pBottom, pBody, pWater, pLid, pKnob, pHandle, pSpout);
  registerFurniture('pitcher', pitcher);

  // --- FRIDGE (Kulkas 2 Pintu Retro Cozy) ---
  const fridge = new THREE.Group();
  const matFridge = track(new THREE.MeshStandardMaterial({ color: '#dce4df', roughness: 0.30, metalness: 0.18 }));
  const matFridgeTrim = track(new THREE.MeshStandardMaterial({ color: '#c8d3cc', roughness: 0.34, metalness: 0.2 }));
  const fridgeBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 1.88, 0.62)), matFridge);
  fridgeBody.position.y = 0.96;
  fridgeBody.castShadow = true;
  fridgeBody.receiveShadow = true;
  fridge.add(fridgeBody);
  for (const fx of [-0.28, 0.28]) {
    for (const fz of [-0.22, 0.22]) {
      const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.03, 0.05, 10)), matDarkSteel);
      foot.position.set(fx, 0.025, fz);
      fridge.add(foot);
    }
  }
  // Upper fridge door & lower freezer door
  const upperDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 1.12, 0.04)), matFridge);
  upperDoor.position.set(0, 1.30, 0.32);
  upperDoor.castShadow = true;
  const lowerDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.66, 0.04)), matFridgeTrim);
  lowerDoor.position.set(0, 0.37, 0.32);
  lowerDoor.castShadow = true;
  const doorSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.018, 0.02)), matDarkSteel);
  doorSeam.position.set(0, 0.72, 0.325);
  const handleUp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 10)), matBrass);
  handleUp.position.set(0.26, 1.18, 0.365);
  const handleLo = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 10)), matBrass);
  handleLo.position.set(0.26, 0.48, 0.365);
  // Subtle chilled water/ice slot accent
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
  fridge.add(upperDoor, lowerDoor, doorSeam, handleUp, handleLo, iceSlot, iceGlow);
  registerFurniture('fridge', fridge);

  // --- WATER DISPENSER (Dispenser Air + Galon Biru Transparan) ---
  const dispenser = new THREE.Group();
  const dispBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.90, 0.36)), matTrim);
  dispBody.position.y = 0.45;
  dispBody.castShadow = true;
  dispBody.receiveShadow = true;
  const dispRecess = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.22, 0.06)), matDarkSteel);
  dispRecess.position.set(0, 0.68, 0.165);
  const dispTray = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.032, 0.12)), matSteel);
  dispTray.position.set(0, 0.56, 0.20);
  const tapHot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8)), track(new THREE.MeshStandardMaterial({ color: '#df6c5c', roughness: 0.35 })));
  tapHot.rotation.x = Math.PI / 2;
  tapHot.position.set(-0.065, 0.74, 0.195);
  const tapCold = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8)), track(new THREE.MeshStandardMaterial({ color: '#5c9de0', roughness: 0.35 })));
  tapCold.rotation.x = Math.PI / 2;
  tapCold.position.set(0.065, 0.74, 0.195);
  const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.155, 0.055, 16)), matSteel);
  collar.position.y = 0.925;
  // Translucent blue water gallon jug
  const matGallon = track(
    new THREE.MeshStandardMaterial({
      color: '#73b8f0',
      transparent: true,
      opacity: 0.66,
      roughness: 0.14,
      metalness: 0.08,
    }),
  );
  const gallonBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.135, 0.32, 18)), matGallon);
  gallonBase.position.y = 1.11;
  const gallonTop = new THREE.Mesh(track(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)), matGallon);
  gallonTop.position.y = 1.26;
  const gallonRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.136, 0.009, 6, 18)), matGallon);
  gallonRing.rotation.x = Math.PI / 2;
  gallonRing.position.y = 1.12;
  dispenser.add(dispBody, dispRecess, dispTray, tapHot, tapCold, collar, gallonBase, gallonTop, gallonRing);
  registerFurniture('water_dispenser', dispenser);

  // --- KITCHEN POTTED PLANT (Pot Bunga Dapur) ---
  const kitchenPlant = new THREE.Group();
  const matPot = track(new THREE.MeshStandardMaterial({ color: '#c47452', roughness: 0.86 }));
  const matSoil = track(new THREE.MeshStandardMaterial({ color: '#3e2d20', roughness: 0.98 }));
  const matLeaf1 = track(new THREE.MeshStandardMaterial({ color: '#5c8d55', roughness: 0.65, side: THREE.DoubleSide }));
  const matLeaf2 = track(new THREE.MeshStandardMaterial({ color: '#477643', roughness: 0.62, side: THREE.DoubleSide }));
  const kpSaucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.175, 0.145, 0.03, 18)), matPot);
  kpSaucer.position.y = 0.015;
  const kpBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.125, 0.28, 18)), matPot);
  kpBody.position.y = 0.16;
  kpBody.castShadow = true;
  const kpRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.195, 0.185, 0.05, 18)), matPot);
  kpRim.position.y = 0.29;
  const kpSoil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.168, 0.168, 0.02, 16)), matSoil);
  kpSoil.position.y = 0.295;
  kitchenPlant.add(kpSaucer, kpBody, kpRim, kpSoil);

  const kitchenPlantFoliage = new THREE.Group();
  kitchenPlantFoliage.position.y = 0.30;
  const kpLeafGeo = track(new THREE.SphereGeometry(0.12, 10, 8));
  kpLeafGeo.scale(0.85, 0.12, 1.35);
  const kpHeights = [0.28, 0.38, 0.48, 0.34, 0.42, 0.50, 0.30];
  for (let i = 0; i < kpHeights.length; i++) {
    const a = (i / kpHeights.length) * Math.PI * 2 + 0.2;
    const h = kpHeights[i];
    const spread = 0.08 + (i % 3) * 0.065;
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, h, 6)), matLeaf2);
    stem.position.set(Math.cos(a) * spread * 0.45, h / 2, Math.sin(a) * spread * 0.45);
    stem.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
    const leaf = new THREE.Mesh(kpLeafGeo, i % 2 === 0 ? matLeaf1 : matLeaf2);
    leaf.position.set(Math.cos(a) * spread * 1.12, h * 0.92, Math.sin(a) * spread * 1.12);
    leaf.rotation.set(0.38 + (i % 2) * 0.2, -a + Math.PI / 2, 0);
    leaf.castShadow = true;
    kitchenPlantFoliage.add(stem, leaf);
  }
  kitchenPlant.add(kitchenPlantFoliage);
  registerFurniture('kitchen_plant', kitchenPlant);

  // --- PLATE (Piring — bisa Kosong, diisi Makanan, atau Buah-buahan!) ---
  const plate = new THREE.Group();
  const plateRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.105, 0.022, 22)), matCeramic);
  plateRim.position.y = 0.011;
  plateRim.castShadow = true;
  const plateWell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.105, 0.095, 0.008, 20)),
    track(new THREE.MeshStandardMaterial({ color: '#e9e4da', roughness: 0.28 })),
  );
  plateWell.position.y = 0.021;
  plate.add(plateRim, plateWell);

  // Group: Makanan (Rice dome, glazed chicken/steak, sunny-side egg, broccoli)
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
  plate.add(plateFoodGroup);

  // Group: Buah-buahan (Apple, Orange, Banana, Grapes)
  const plateFruitGroup = new THREE.Group();
  const apple = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.042, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: '#d93f3b', roughness: 0.36 })),
  );
  apple.position.set(-0.042, 0.062, -0.015);
  const appleStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 6)), matDarkOak);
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
  plate.add(plateFruitGroup);

  registerFurniture('plate', plate);

  // --- GLASS (Gelas Minum Transparan + Air) ---
  const glass = new THREE.Group();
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
  const gWall = new THREE.Mesh(track(new THREE.CylinderGeometry(0.040, 0.032, 0.115, 16, 1, true)), matGlass);
  gWall.position.y = 0.058;
  const gBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.033, 0.033, 0.012, 16)), matGlass);
  gBase.position.y = 0.006;
  const gWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.030, 0.072, 14)), matWater);
  gWater.position.y = 0.042;
  glass.add(gBase, gWall, gWater);
  registerFurniture('glass', glass);

  // --- WATER PITCHER (Tempat Air Minum / Teko) ---
  const pitcher = new THREE.Group();
  const pBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.082, 0.19, 18, 1, true)), matGlass);
  pBody.position.y = 0.105;
  const pBottom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.078, 0.014, 18)), matGlass);
  pBottom.position.y = 0.007;
  const pWater = new THREE.Mesh(track(new THREE.CylinderGeometry(0.066, 0.076, 0.13, 16)), matWater);
  pWater.position.y = 0.075;
  const pLid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.066, 0.022, 18)), matTrim);
  pLid.position.y = 0.205;
  const pKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 10, 8)), matBrass);
  pKnob.position.y = 0.225;
  const pHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.048, 0.010, 8, 16, Math.PI)), matGlass);
  pHandle.rotation.z = -Math.PI / 2;
  pHandle.position.set(0.078, 0.115, 0);
  const pSpout = new THREE.Mesh(track(new THREE.ConeGeometry(0.022, 0.045, 8)), matGlass);
  pSpout.rotation.z = Math.PI / 2.2;
  pSpout.position.set(-0.078, 0.175, 0);
  pitcher.add(pBottom, pBody, pWater, pLid, pKnob, pHandle, pSpout);
  registerFurniture('pitcher', pitcher);

  // Selection ring for Arrange mode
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

  const setWindowX = (x: number) => {
    const clamped = THREE.MathUtils.clamp(x, ROOM_BOUNDS.kitchenWindowMinX, ROOM_BOUNDS.kitchenWindowMaxX);
    if (Math.abs(clamped - currentWinX) < 0.002) return;
    currentWinX = clamped;
    const nextGeo = createBackWallGeo(currentWinX);
    wallGeo.dispose();
    wallGeo = nextGeo;
    backWall.geometry = nextGeo;
    winGroup.position.x = currentWinX;
    windowHitbox.position.x = currentWinX;
    sunShaftMesh.position.x = currentWinX + 0.22;
    windowDayMesh.position.x = currentWinX;
    windowNightMesh.position.x = currentWinX;
    windowTintMesh.position.x = currentWinX;
  };

  const getWindowX = () => currentWinX;

  const setWindowDayNight = (hoursFloat: number, camX: number) => {
    const h = ((hoursFloat % 24) + 24) % 24;
    let nightFactor = 0;
    if (h >= 16 && h < 20) nightFactor = THREE.MathUtils.smoothstep(h, 16, 20);
    else if (h >= 20 || h < 5) nightFactor = 1;
    else if (h >= 5 && h < 8) nightFactor = 1 - THREE.MathUtils.smoothstep(h, 5, 8);

    const duskPeak = Math.max(
      Math.exp(-Math.pow((h - 17.8) / 1.35, 2)),
      Math.exp(-Math.pow((h - 6.3) / 1.15, 2)),
    );

    windowDayMat.opacity = 1 - nightFactor;
    windowNightMat.opacity = nightFactor;
    windowTintMat.opacity = duskPeak * 0.42;
    windowTintMat.color.set(h > 12 ? '#ff8b4f' : '#ffc178');

    const px = currentWinX + camX * 0.14;
    windowDayMesh.position.x = px;
    windowNightMesh.position.x = px;
    windowTintMesh.position.x = px;

    shaftMat.opacity = (1 - nightFactor) * (0.048 + duskPeak * 0.04);
    shaftMat.color.set(duskPeak > 0.35 ? '#ffb57c' : '#fff3ce');
    sunShaftMesh.visible = shaftMat.opacity > 0.008;
  };

  const setLightState = (on: boolean) => {
    pendantLight.visible = on;
    pendantBulbMat.emissiveIntensity = on ? 1.9 : 0.0;
    pendantBulbMat.color.set(on ? '#fff4d4' : '#d8d2c6');
    hoodLampMat.emissiveIntensity = on ? 1.2 : 0.15;
  };

  const setKitchenLayout = (layout: KitchenLayoutOrder) => {
    targetStoveX = layout === 'stove_left' ? -ROOM_BOUNDS.kitchenModuleOffsetX : ROOM_BOUNDS.kitchenModuleOffsetX;
    targetSinkX = layout === 'stove_left' ? ROOM_BOUNDS.kitchenModuleOffsetX : -ROOM_BOUNDS.kitchenModuleOffsetX;
  };

  const setPlateContent = (content: PlateContentId) => {
    plateFoodGroup.visible = content === 'food';
    plateFruitGroup.visible = content === 'fruit';
  };

  const updateEffects = (dt: number, elapsed: number, isCooking: boolean, isWashing: boolean) => {
    // Smooth sliding swap animation between stove and sink modules!
    stoveModule.position.x = THREE.MathUtils.damp(stoveModule.position.x, targetStoveX, 8, dt);
    sinkModule.position.x = THREE.MathUtils.damp(sinkModule.position.x, targetSinkX, 8, dt);
    kitchenPlantFoliage.rotation.z = Math.sin(elapsed * 1.25) * 0.024;

    burnerGlowMat.emissiveIntensity = isCooking ? 1.65 + Math.sin(elapsed * 9) * 0.25 : 0.0;
    steamSprites.forEach((sp, idx) => {
      sp.visible = isCooking;
      if (isCooking) {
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

    waterStream.visible = isWashing;
    if (isWashing) {
      waterStream.scale.x = 0.85 + Math.sin(elapsed * 18) * 0.18;
      waterStream.scale.z = 0.85 + Math.cos(elapsed * 18) * 0.18;
    }
    bubbleSprites.forEach((b, idx) => {
      b.visible = isWashing;
      if (isWashing) {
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

  return {
    roomGroup,
    furnitureMap,
    pickableHitboxes,
    floorHitbox,
    windowHitbox,
    selectionRing,
    stoveModule,
    sinkModule,
    setWindowX,
    getWindowX,
    setWindowDayNight,
    setLightState,
    setKitchenLayout,
    setPlateContent,
    updateEffects,
    dispose: () => {
      wallGeo.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
