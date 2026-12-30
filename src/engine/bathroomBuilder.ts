import * as THREE from 'three';
import { ROOM_BOUNDS } from '../types/game';
import coastalWindowDayUrl from '../assets/images/bay_sideview_day_1798476898749.jpg';
import coastalWindowNightUrl from '../assets/images/bay_sideview_night_1798476898984.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  RoomItemManager,
} from './decorLibrary';

export interface BathroomSceneAssets {
  roomGroup: THREE.Group;
  itemManager: RoomItemManager;
  floorHitbox: THREE.Mesh;
  wallHitbox: THREE.Mesh;
  windowHitbox: THREE.Mesh;
  selectionRing: THREE.Mesh;
  setWindowX: (x: number) => void;
  getWindowX: () => number;
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  setLightState: (on: boolean) => void;
  dispose: () => void;
}

function makeBathroomFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cells = 6;
  const sz = 512 / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const alt = (x + y) % 2 === 0;
      ctx.fillStyle = alt ? '#ccd7dd' : '#bfccd4';
      ctx.fillRect(x * sz, y * sz, sz, sz);
      ctx.fillStyle = alt ? 'rgba(255,255,255,0.12)' : 'rgba(110,132,148,0.06)';
      ctx.fillRect(x * sz + 3, y * sz + 3, sz - 6, sz - 6);
      ctx.strokeStyle = '#aebdc6';
      ctx.lineWidth = 3;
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

function makeBathroomWallTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grd = ctx.createLinearGradient(0, 0, 0, 175);
  grd.addColorStop(0, '#cfdbe0');
  grd.addColorStop(1, '#c3d1d8');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 175);

  // Calm misty stone-ceramic lower bathroom wall tiles
  ctx.fillStyle = '#c1cfd6';
  ctx.fillRect(0, 175, 512, 337);
  const tileW = 64;
  const tileH = 34;
  ctx.strokeStyle = '#aabac4';
  ctx.lineWidth = 2;
  for (let row = 0; row < 10; row++) {
    const y0 = 175 + row * tileH;
    const offset = row % 2 === 0 ? 0 : tileW / 2;
    for (let x = -tileW; x < 512 + tileW; x += tileW) {
      ctx.fillStyle = (row + Math.floor(x / tileW)) % 2 === 0 ? '#cddae0' : '#c0cfd7';
      ctx.fillRect(x + offset + 2, y0 + 2, tileW - 4, tileH - 4);
      ctx.strokeRect(x + offset, y0, tileW, tileH);
    }
  }

  // Tile border trim rail
  ctx.fillStyle = '#7ca3b3';
  ctx.fillRect(0, 169, 512, 9);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildBathroomScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): BathroomSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'CleanBathroomStage';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const texLoader = new THREE.TextureLoader();
  const dayTex = track(texLoader.load(coastalWindowDayUrl));
  dayTex.colorSpace = THREE.SRGBColorSpace;
  dayTex.wrapS = THREE.ClampToEdgeWrapping;
  dayTex.wrapT = THREE.ClampToEdgeWrapping;
  dayTex.repeat.set(0.58, 0.58);
  dayTex.offset.set(0.16, 0.28);
  dayTex.anisotropy = maxAniso;

  const nightTex = track(texLoader.load(coastalWindowNightUrl));
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.wrapS = THREE.ClampToEdgeWrapping;
  nightTex.wrapT = THREE.ClampToEdgeWrapping;
  nightTex.repeat.set(0.77, 0.77);
  nightTex.offset.set(0.22, 0.15);
  nightTex.anisotropy = maxAniso;

  const floorTex = track(makeBathroomFloorTexture(maxAniso));
  const wallTex = track(makeBathroomWallTexture(maxAniso));

  const matWall = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.45, metalness: 0.03 }));
  const matFloor = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.38, metalness: 0.03 }));
  const matFrostedGlass = track(
    new THREE.MeshStandardMaterial({
      color: '#cfe2eb',
      roughness: 0.45,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );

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

  const wallHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(roomW, wallH)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  wallHitbox.position.set(0, wallH / 2, wallZ + 0.04);
  roomGroup.add(wallHitbox);

  // High horizontal frosted/clear bathroom window (movable)
  const winW = 1.65;
  const winH = 0.78;
  const winBottomY = 1.88;
  let currentWinX = 0.65;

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

  const baseboard = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.10, 0.04)), decorCtx.matTrim);
  baseboard.position.set(0, 0.05, wallZ + 0.02);
  roomGroup.add(baseboard);

  const crown = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.08, 0.055)), decorCtx.matTrim);
  crown.position.set(0, wallH - 0.04, wallZ + 0.025);
  roomGroup.add(crown);

  const sideWallGeo = track(new THREE.BoxGeometry(0.14, wallH, 3.0));
  const leftWall = new THREE.Mesh(sideWallGeo, matWall);
  leftWall.position.set(-roomW / 2 + 0.07, wallH / 2, 0.16);
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(sideWallGeo, matWall);
  rightWall.position.set(roomW / 2 - 0.07, wallH / 2, 0.16);
  rightWall.receiveShadow = true;
  roomGroup.add(leftWall, rightWall);

  const slabEdge = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.16, 3.6)), decorCtx.matDarkSteel);
  slabEdge.position.set(0, -0.082, 0.3);
  roomGroup.add(slabEdge);

  // Bathroom Window Frame + Frosted Lower Strip + Louvers
  const winGroup = new THREE.Group();
  winGroup.position.set(currentWinX, winBottomY + winH / 2, wallZ - 0.02);
  const fThick = 0.07;
  const fDepth = 0.17;

  const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.14, fThick, fDepth)), decorCtx.matTrim);
  topFrame.position.y = winH / 2 + fThick / 2 - 0.02;
  const botSill = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.18, 0.065, 0.22)), decorCtx.matTrim);
  botSill.position.set(0, -winH / 2 - 0.012, 0.04);
  const leftFrame = new THREE.Mesh(track(new THREE.BoxGeometry(fThick, winH + 0.08, fDepth)), decorCtx.matTrim);
  leftFrame.position.x = -winW / 2 - fThick / 2 + 0.02;
  const rightFrame = leftFrame.clone();
  rightFrame.position.x = winW / 2 + fThick / 2 - 0.02;
  const mullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, winH, 0.05)), decorCtx.matTrim);
  const glassPane = new THREE.Mesh(track(new THREE.PlaneGeometry(winW, winH)), matFrostedGlass);
  glassPane.position.z = 0.01;
  winGroup.add(topFrame, botSill, leftFrame, rightFrame, mullionV, glassPane);
  roomGroup.add(winGroup);

  // Coastal Bay Day & Night Backdrop behind bathroom window
  const backdropGeo = track(new THREE.PlaneGeometry(4.2, 2.36));
  const windowDayMat = track(
    new THREE.MeshBasicMaterial({ map: dayTex, color: '#e4e8ee', transparent: true, opacity: 1, depthWrite: false }),
  );
  const windowNightMat = track(
    new THREE.MeshBasicMaterial({ map: nightTex, color: '#dce2ee', transparent: true, opacity: 0, depthWrite: false }),
  );
  const windowTintMat = track(
    new THREE.MeshBasicMaterial({ color: '#ff9e5e', transparent: true, opacity: 0, depthWrite: false }),
  );

  const backdropY = winBottomY + winH / 2 - 0.12;
  const windowDayMesh = new THREE.Mesh(backdropGeo, windowDayMat);
  windowDayMesh.position.set(currentWinX, backdropY, wallZ - 0.72);
  const windowNightMesh = new THREE.Mesh(backdropGeo, windowNightMat);
  windowNightMesh.position.set(currentWinX, backdropY, wallZ - 0.74);
  const windowTintMesh = new THREE.Mesh(backdropGeo, windowTintMat);
  windowTintMesh.position.set(currentWinX, backdropY, wallZ - 0.70);
  roomGroup.add(windowDayMesh, windowNightMesh, windowTintMesh);

  // Soft flush ceiling light
  const ceilingFixture = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 20)),
    decorCtx.matBrass,
  );
  ceilingFixture.position.set(0, 3.04, -0.15);
  const ceilingLensMat = track(
    new THREE.MeshStandardMaterial({ color: '#e3edf4', emissive: '#cde2ef', emissiveIntensity: 0.85, roughness: 0.28 }),
  );
  const ceilingLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 20)), ceilingLensMat);
  ceilingLens.position.set(0, 3.01, -0.15);
  const bathLight = new THREE.PointLight('#dce9f2', 1.2, 7.2, 1.5);
  bathLight.position.set(0, 2.75, -0.15);
  roomGroup.add(ceilingFixture, ceilingLens, bathLight);

  const windowHitbox = new THREE.Mesh(
    track(new THREE.BoxGeometry(winW + 0.2, winH + 0.16, 0.28)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  windowHitbox.position.set(currentWinX, winBottomY + winH / 2, wallZ + 0.02);
  windowHitbox.userData.furnitureId = 'window';
  windowHitbox.userData.itemUid = 'window';
  roomGroup.add(windowHitbox);

  const selectionRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.62, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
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

  const itemManager = createRoomItemManager(roomGroup, decorCtx);

  const setWindowX = (x: number) => {
    const clamped = THREE.MathUtils.clamp(x, ROOM_BOUNDS.bathroomWindowMinX, ROOM_BOUNDS.bathroomWindowMaxX);
    if (Math.abs(clamped - currentWinX) < 0.002) return;
    currentWinX = clamped;
    const nextGeo = createBackWallGeo(currentWinX);
    wallGeo.dispose();
    wallGeo = nextGeo;
    backWall.geometry = nextGeo;
    winGroup.position.x = currentWinX;
    windowHitbox.position.x = currentWinX;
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
    windowTintMat.opacity = duskPeak * 0.34;
    windowTintMat.color.set(h > 12 ? '#ff8b4f' : '#ffc178');

    const px = currentWinX + camX * 0.14;
    windowDayMesh.position.x = px;
    windowNightMesh.position.x = px;
    windowTintMesh.position.x = px;
  };

  const setLightState = (on: boolean) => {
    bathLight.visible = on;
    ceilingLensMat.emissiveIntensity = on ? 0.85 : 0;
    ceilingLensMat.color.set(on ? '#e3edf4' : '#b7c4cc');
    itemManager.setLampStateAll(on);
  };

  return {
    roomGroup,
    itemManager,
    floorHitbox,
    wallHitbox,
    windowHitbox,
    selectionRing,
    setWindowX,
    getWindowX,
    setWindowDayNight,
    setLightState,
    dispose: () => {
      itemManager.dispose();
      wallGeo.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
