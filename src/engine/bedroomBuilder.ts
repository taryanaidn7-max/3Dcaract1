import * as THREE from 'three';
import { ROOM_BOUNDS } from '../types/game';
import coastalWindowDayUrl from '../assets/images/bay_sideview_day_1798476898749.jpg';
import coastalWindowNightUrl from '../assets/images/bay_sideview_night_1798476898984.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  makeWoodTexture,
  RoomItemManager,
} from './decorLibrary';

export interface BedroomSceneAssets {
  roomGroup: THREE.Group;
  itemManager: RoomItemManager;
  floorHitbox: THREE.Mesh;
  wallHitbox: THREE.Mesh;
  windowHitbox: THREE.Mesh;
  selectionRing: THREE.Mesh;
  setWindowX: (x: number) => void;
  getWindowX: () => number;
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  dispose: () => void;
}

function makeWallTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grd = ctx.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#dfd4c4');
  grd.addColorStop(0.68, '#d7c9b6');
  grd.addColorStop(0.69, '#ccbca7');
  grd.addColorStop(1, '#c3b29b');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(164, 142, 116, 0.11)';
  for (let x = 0; x < 512; x += 28) {
    ctx.fillRect(x, 0, 12, 348);
  }

  ctx.fillStyle = 'rgba(128, 108, 84, 0.04)';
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
  ctx.fillStyle = '#d4cab8';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#899885';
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

export function buildBedroomScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): BedroomSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'CozyBedroomStage';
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

  const floorTex = track(makeWoodTexture('#c79f77', '#8b623b', maxAniso, 10));
  floorTex.repeat.set(4, 2);
  const wallTex = track(makeWallTexture(maxAniso));
  const rugTex = track(makeRugTexture(maxAniso));

  const matWall = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92, metalness: 0.0 }));
  const matFloor = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.0 }));
  const matCurtain = track(
    new THREE.MeshStandardMaterial({ color: '#d4cab9', roughness: 0.94, metalness: 0.0, side: THREE.DoubleSide }),
  );

  // Room Stage Shell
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

  const rug = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.6, 0.012, 1.35)),
    track(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.96 })),
  );
  rug.position.set(-0.08, 0.006, 0.12);
  rug.receiveShadow = true;
  roomGroup.add(rug);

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

  const baseboard = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.14, 0.045)), decorCtx.matTrim);
  baseboard.position.set(0, 0.07, wallZ + 0.02);
  baseboard.receiveShadow = true;
  roomGroup.add(baseboard);

  const crown = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.09, 0.06)), decorCtx.matTrim);
  crown.position.set(0, wallH - 0.045, wallZ + 0.028);
  roomGroup.add(crown);

  const sideWallGeo = track(new THREE.BoxGeometry(0.14, wallH, 3.0));
  const leftWall = new THREE.Mesh(sideWallGeo, matWall);
  leftWall.position.set(-roomW / 2 + 0.07, wallH / 2, 0.16);
  leftWall.receiveShadow = true;
  roomGroup.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, matWall);
  rightWall.position.set(roomW / 2 - 0.07, wallH / 2, 0.16);
  rightWall.receiveShadow = true;
  roomGroup.add(rightWall);

  const slabEdge = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.16, 3.6)), decorCtx.matDarkOak);
  slabEdge.position.set(0, -0.082, 0.3);
  roomGroup.add(slabEdge);

  // Window frame, sill, mullions & curtains
  const winGroup = new THREE.Group();
  winGroup.position.set(currentWinX, winBottomY + winH / 2, wallZ - 0.02);
  const fThick = 0.085;
  const fDepth = 0.18;

  const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.16, fThick, fDepth)), decorCtx.matTrim);
  topFrame.position.y = winH / 2 + fThick / 2 - 0.02;
  const botSill = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.28, 0.075, 0.26)), decorCtx.matTrim);
  botSill.position.set(0, -winH / 2 - 0.015, 0.055);
  botSill.castShadow = true;
  botSill.receiveShadow = true;
  const leftFrame = new THREE.Mesh(track(new THREE.BoxGeometry(fThick, winH + 0.08, fDepth)), decorCtx.matTrim);
  leftFrame.position.x = -winW / 2 - fThick / 2 + 0.02;
  const rightFrame = leftFrame.clone();
  rightFrame.position.x = winW / 2 + fThick / 2 - 0.02;

  const mullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, winH, 0.06)), decorCtx.matTrim);
  const mullionH = new THREE.Mesh(track(new THREE.BoxGeometry(winW, 0.036, 0.05)), decorCtx.matTrim);
  mullionH.position.y = 0.12;
  winGroup.add(topFrame, botSill, leftFrame, rightFrame, mullionV, mullionH);

  const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, winW + 0.72, 12)), decorCtx.matBrass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, winH / 2 + 0.16, 0.12);
  winGroup.add(rod);

  const finialGeo = track(new THREE.SphereGeometry(0.032, 12, 10));
  const finL = new THREE.Mesh(finialGeo, decorCtx.matBrass);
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

  // Detailed Coastal Bay & Highway Backdrop Planes behind window (Day & Night cross-fade)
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
  roomGroup.add(windowDayMesh);

  const windowNightMesh = new THREE.Mesh(backdropGeo, windowNightMat);
  windowNightMesh.position.set(currentWinX, backdropY, wallZ - 0.74);
  roomGroup.add(windowNightMesh);

  const windowTintMesh = new THREE.Mesh(backdropGeo, windowTintMat);
  windowTintMesh.position.set(currentWinX, backdropY, wallZ - 0.70);
  roomGroup.add(windowTintMesh);

  const shaftMat = track(
    new THREE.MeshBasicMaterial({
      color: '#f5e8c4',
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const sunShaftMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(2.3, 2.35)), shaftMat);
  sunShaftMesh.position.set(currentWinX + 0.28, 0.92, wallZ + 0.78);
  sunShaftMesh.rotation.set(-0.56, 0.08, 0);
  roomGroup.add(sunShaftMesh);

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
    let nightFactor = 0;
    if (h >= 16 && h < 20) {
      nightFactor = THREE.MathUtils.smoothstep(h, 16, 20);
    } else if (h >= 20 || h < 5) {
      nightFactor = 1;
    } else if (h >= 5 && h < 8) {
      nightFactor = 1 - THREE.MathUtils.smoothstep(h, 5, 8);
    }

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

    shaftMat.opacity = (1 - nightFactor) * (0.035 + duskPeak * 0.032);
    shaftMat.color.set(duskPeak > 0.35 ? '#f5ad78' : '#f2e6c6');
    sunShaftMesh.visible = shaftMat.opacity > 0.008;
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
    dispose: () => {
      itemManager.dispose();
      wallGeo.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
