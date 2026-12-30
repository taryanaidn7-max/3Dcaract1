import * as THREE from 'three';
import { ROOM_BOUNDS } from '../types/game';
import coastalWindowDayUrl from '../assets/images/bay_sideview_day_1798476898749.jpg';
import coastalWindowNightUrl from '../assets/images/bay_sideview_night_1798476898984.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  RoomItemManager,
} from './decorLibrary';

export interface KitchenSceneAssets {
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
      ctx.fillStyle = warm ? '#d8cbb8' : '#c0ad97';
      ctx.fillRect(x * sz, y * sz, sz, sz);
      ctx.fillStyle = warm ? 'rgba(255,252,246,0.08)' : 'rgba(92,68,48,0.05)';
      ctx.fillRect(x * sz + 4, y * sz + 4, sz - 8, sz - 8);
      ctx.strokeStyle = '#a89886';
      ctx.lineWidth = 3.5;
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

  const grd = ctx.createLinearGradient(0, 0, 0, 340);
  grd.addColorStop(0, '#dfd5c5');
  grd.addColorStop(1, '#d4c8b6');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 340);

  ctx.fillStyle = 'rgba(130, 112, 88, 0.04)';
  for (let i = 0; i < 480; i++) {
    ctx.fillRect((i * 83) % 512, (i * 47) % 340, 2, 2);
  }

  ctx.fillStyle = '#c8d0ca';
  ctx.fillRect(0, 340, 512, 172);
  const tileH = 28;
  const tileW = 64;
  ctx.strokeStyle = '#a6b2aa';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y0 = 340 + row * tileH;
    const offset = row % 2 === 0 ? 0 : tileW / 2;
    for (let x = -tileW; x < 512 + tileW; x += tileW) {
      ctx.fillStyle = (row + Math.floor(x / tileW)) % 2 === 0 ? '#cdd5cf' : '#c1ccc4';
      ctx.fillRect(x + offset + 2, y0 + 2, tileW - 4, tileH - 4);
      ctx.strokeRect(x + offset, y0, tileW, tileH);
    }
  }

  ctx.fillStyle = '#ddd5c7';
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
  ctx.fillStyle = '#d3c8b8';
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

export function buildKitchenScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): KitchenSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'CozyKitchenStage';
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
  const floorTex = track(makeKitchenFloorTexture(maxAniso));
  const wallTex = track(makeKitchenWallTexture(maxAniso));
  const runnerTex = track(makeRunnerTexture(maxAniso));

  const matWall = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, metalness: 0.0 }));
  const matFloor = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.44, metalness: 0.0 }));
  const matCurtain = track(
    new THREE.MeshStandardMaterial({ color: '#d5cbb9', roughness: 0.94, side: THREE.DoubleSide }),
  );

  // Room Stage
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

  // Wall hitbox so paintings and wall clocks can also be mounted & dragged on the kitchen wall!
  const wallHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(roomW, wallH)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  wallHitbox.position.set(0, wallH / 2, wallZ + 0.04);
  roomGroup.add(wallHitbox);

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

  const baseboard = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.12, 0.045)), decorCtx.matTrim);
  baseboard.position.set(0, 0.06, wallZ + 0.02);
  roomGroup.add(baseboard);

  const crown = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.09, 0.06)), decorCtx.matTrim);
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

  const slabEdge = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.16, 3.6)), decorCtx.matDarkOak);
  slabEdge.position.set(0, -0.082, 0.3);
  roomGroup.add(slabEdge);

  // Kitchen Window Frame + Cafe Valance Curtain
  const winGroup = new THREE.Group();
  winGroup.position.set(currentWinX, winBottomY + winH / 2, wallZ - 0.02);
  const fThick = 0.08;
  const fDepth = 0.18;

  const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.15, fThick, fDepth)), decorCtx.matTrim);
  topFrame.position.y = winH / 2 + fThick / 2 - 0.02;
  const botSill = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.24, 0.07, 0.24)), decorCtx.matTrim);
  botSill.position.set(0, -winH / 2 - 0.015, 0.05);
  botSill.castShadow = true;
  const leftFrame = new THREE.Mesh(track(new THREE.BoxGeometry(fThick, winH + 0.08, fDepth)), decorCtx.matTrim);
  leftFrame.position.x = -winW / 2 - fThick / 2 + 0.02;
  const rightFrame = leftFrame.clone();
  rightFrame.position.x = winW / 2 + fThick / 2 - 0.02;
  const mullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, winH, 0.06)), decorCtx.matTrim);
  const mullionH = new THREE.Mesh(track(new THREE.BoxGeometry(winW, 0.036, 0.05)), decorCtx.matTrim);
  mullionH.position.y = 0.08;
  winGroup.add(topFrame, botSill, leftFrame, rightFrame, mullionV, mullionH);

  const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, winW + 0.52, 12)), decorCtx.matBrass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, winH / 2 + 0.14, 0.11);
  winGroup.add(rod);

  const valanceCount = 12;
  for (let i = 0; i < valanceCount; i++) {
    const px = ((i / (valanceCount - 1)) - 0.5) * (winW + 0.2);
    const pleat = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.065, 0.082, 0.28, 10, 1, true)),
      matCurtain,
    );
    pleat.position.set(px, winH / 2 - 0.01, 0.11 + (i % 2) * 0.012);
    pleat.scale.set(1.25, 1, 0.45);
    winGroup.add(pleat);
  }

  const sillPot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.042, 0.08, 12)),
    track(new THREE.MeshStandardMaterial({ color: '#c47452', roughness: 0.85 })),
  );
  sillPot.position.set(winW / 2 - 0.22, -winH / 2 + 0.055, 0.09);
  const sillLeaf = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.068, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: '#5c8d55', roughness: 0.7 })),
  );
  sillLeaf.position.set(winW / 2 - 0.22, -winH / 2 + 0.125, 0.09);
  sillLeaf.scale.set(1.1, 0.75, 0.9);
  winGroup.add(sillPot, sillLeaf);

  roomGroup.add(winGroup);

  // Detailed Coastal Bay & Highway Backdrop behind window
  const backdropGeo = track(new THREE.PlaneGeometry(4.8, 2.7));
  const windowDayMat = track(
    new THREE.MeshBasicMaterial({ map: dayTex, color: '#e4e8ee', transparent: true, opacity: 1, depthWrite: false }),
  );
  const windowNightMat = track(
    new THREE.MeshBasicMaterial({ map: nightTex, color: '#dce2ee', transparent: true, opacity: 0, depthWrite: false }),
  );
  const windowTintMat = track(
    new THREE.MeshBasicMaterial({ color: '#ff9e5e', transparent: true, opacity: 0, depthWrite: false }),
  );

  const backdropY = winBottomY + winH / 2 - 0.14;
  const windowDayMesh = new THREE.Mesh(backdropGeo, windowDayMat);
  windowDayMesh.position.set(currentWinX, backdropY, wallZ - 0.72);
  const windowNightMesh = new THREE.Mesh(backdropGeo, windowNightMat);
  windowNightMesh.position.set(currentWinX, backdropY, wallZ - 0.74);
  const windowTintMesh = new THREE.Mesh(backdropGeo, windowTintMat);
  windowTintMesh.position.set(currentWinX, backdropY, wallZ - 0.70);
  roomGroup.add(windowDayMesh, windowNightMesh, windowTintMesh);

  const shaftMat = track(
    new THREE.MeshBasicMaterial({
      color: '#f5e8c4',
      transparent: true,
      opacity: 0.04,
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
  const pendantCord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.72, 8)), decorCtx.matDarkSteel);
  pendantCord.position.set(2.08, 2.74, 0.14);
  const pendantShade = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.24, 0.16, 20, 1, true)),
    track(new THREE.MeshStandardMaterial({ color: '#d4ab68', roughness: 0.48, metalness: 0.18, side: THREE.DoubleSide })),
  );
  pendantShade.position.set(2.08, 2.34, 0.14);
  const pendantBulbMat = track(
    new THREE.MeshStandardMaterial({ color: '#f3e5c5', emissive: '#eebb68', emissiveIntensity: 1.15, roughness: 0.25 }),
  );
  const pendantBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 12, 10)), pendantBulbMat);
  pendantBulb.position.set(2.08, 2.27, 0.14);
  const pendantLight = new THREE.PointLight('#f5c98a', 1.35, 6.2, 1.6);
  pendantLight.position.set(2.08, 2.15, 0.14);
  roomGroup.add(pendantCord, pendantShade, pendantBulb, pendantLight);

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

  const itemManager = createRoomItemManager(roomGroup, decorCtx);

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
    windowTintMat.opacity = duskPeak * 0.34;
    windowTintMat.color.set(h > 12 ? '#ff8b4f' : '#ffc178');

    const px = currentWinX + camX * 0.14;
    windowDayMesh.position.x = px;
    windowNightMesh.position.x = px;
    windowTintMesh.position.x = px;

    shaftMat.opacity = (1 - nightFactor) * (0.03 + duskPeak * 0.028);
    shaftMat.color.set(duskPeak > 0.35 ? '#f5ad78' : '#f2e6c6');
    sunShaftMesh.visible = shaftMat.opacity > 0.008;
  };

  const setLightState = (on: boolean) => {
    pendantLight.visible = on;
    pendantBulbMat.emissiveIntensity = on ? 1.15 : 0.0;
    pendantBulbMat.color.set(on ? '#f3e5c5' : '#cbc4b8');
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
