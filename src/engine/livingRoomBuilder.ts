import * as THREE from 'three';
import { ROOM_BOUNDS } from '../types/game';
import coastalWindowDayUrl from '../assets/images/bay_sideview_day_1798476898749.jpg';
import coastalWindowNightUrl from '../assets/images/bay_sideview_night_1798476898984.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  RoomItemManager,
} from './decorLibrary';

export interface LivingRoomSceneAssets {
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

function makeLivingFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cfa77e';
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 128;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const shade = ((row * 3 + col * 5) % 4) * 5 - 8;
      const r = Math.min(255, Math.max(0, 204 + shade));
      const g = Math.min(255, Math.max(0, 164 + shade));
      const b = Math.min(255, Math.max(0, 122 + shade));
      const x = col * plankW;
      const y = (row * plankH + (col % 2) * (plankH / 2)) % 512;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);
      ctx.fillStyle = 'rgba(110, 74, 44, 0.08)';
      ctx.fillRect(x + 8, y + 10, 2, plankH - 20);
      ctx.fillRect(x + 32, y + 18, 2, plankH - 36);
    }
  }

  ctx.strokeStyle = 'rgba(92, 62, 36, 0.25)';
  ctx.lineWidth = 2;
  for (let col = 0; col <= 8; col++) {
    ctx.beginPath();
    ctx.moveTo(col * plankW, 0);
    ctx.lineTo(col * plankW, 512);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 2.2);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeLivingWallTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grd = ctx.createLinearGradient(0, 0, 0, 355);
  grd.addColorStop(0, '#ded7c9');
  grd.addColorStop(1, '#d2cab8');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 512, 355);

  // Subtle decorative sage wainscoting lower section
  ctx.fillStyle = '#bcc7bd';
  ctx.fillRect(0, 355, 512, 157);
  ctx.fillStyle = '#dfd9cc';
  ctx.fillRect(0, 348, 512, 10);
  ctx.fillStyle = 'rgba(65, 80, 68, 0.14)';
  ctx.fillRect(0, 358, 512, 3);

  for (let x = 22; x < 490; x += 128) {
    ctx.strokeStyle = '#aab6ac';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, 376, 86, 106);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildLivingRoomScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): LivingRoomSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'CozyLivingRoomStage';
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

  const floorTex = track(makeLivingFloorTexture(maxAniso));
  const wallTex = track(makeLivingWallTexture(maxAniso));

  const matWall = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9, metalness: 0 }));
  const matFloor = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0 }));
  const matCurtain = track(
    new THREE.MeshStandardMaterial({ color: '#ccc2b2', roughness: 0.94, side: THREE.DoubleSide }),
  );
  const matCurtainSheer = track(
    new THREE.MeshStandardMaterial({
      color: '#ded8cc',
      roughness: 0.95,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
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

  // Back wall with movable sliding window cutout
  const winW = 2.68;
  const winH = 1.48;
  const winBottomY = 0.92;
  let currentWinX = -0.15;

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

  // Living Room Window Frame + Full-Length Curtains (Tirai)
  const winGroup = new THREE.Group();
  winGroup.position.set(currentWinX, winBottomY + winH / 2, wallZ - 0.02);
  const fThick = 0.085;
  const fDepth = 0.18;

  const topFrame = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.16, fThick, fDepth)), decorCtx.matTrim);
  topFrame.position.y = winH / 2 + fThick / 2 - 0.02;
  const botSill = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.28, 0.075, 0.26)), decorCtx.matTrim);
  botSill.position.set(0, -winH / 2 - 0.015, 0.055);
  botSill.castShadow = true;
  const leftFrame = new THREE.Mesh(track(new THREE.BoxGeometry(fThick, winH + 0.08, fDepth)), decorCtx.matTrim);
  leftFrame.position.x = -winW / 2 - fThick / 2 + 0.02;
  const rightFrame = leftFrame.clone();
  rightFrame.position.x = winW / 2 + fThick / 2 - 0.02;
  const mullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, winH, 0.06)), decorCtx.matTrim);
  const mullionH = new THREE.Mesh(track(new THREE.BoxGeometry(winW, 0.036, 0.05)), decorCtx.matTrim);
  mullionH.position.y = 0.14;
  winGroup.add(topFrame, botSill, leftFrame, rightFrame, mullionV, mullionH);

  // Curtain rod & brass finials
  const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, winW + 0.86, 12)), decorCtx.matBrass);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, winH / 2 + 0.18, 0.13);
  winGroup.add(rod);

  const finialGeo = track(new THREE.SphereGeometry(0.034, 12, 10));
  const finL = new THREE.Mesh(finialGeo, decorCtx.matBrass);
  finL.position.set(-(winW / 2 + 0.44), winH / 2 + 0.18, 0.13);
  const finR = finL.clone();
  finR.position.x = winW / 2 + 0.44;
  winGroup.add(finL, finR);

  // Floor-to-rod pleated drapes on both sides + subtle sheer center drape edge
  for (const side of [-1, 1]) {
    const curtainGrp = new THREE.Group();
    curtainGrp.position.set(side * (winW / 2 + 0.13), -0.18, 0.14);
    for (let f = 0; f < 5; f++) {
      const pleat = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.058, 0.075, winH + 0.72, 10, 1, true)),
        matCurtain,
      );
      pleat.position.set(side * (f * 0.07 - 0.12), 0, (f % 2) * 0.018);
      pleat.scale.set(0.85, 1, 0.54);
      pleat.castShadow = true;
      curtainGrp.add(pleat);
    }
    const sheerEdge = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.28, winH + 0.64)),
      matCurtainSheer,
    );
    sheerEdge.position.set(-side * 0.24, 0, -0.02);
    curtainGrp.add(sheerEdge);
    winGroup.add(curtainGrp);
  }
  roomGroup.add(winGroup);

  // Coastal Bay Day & Night Backdrop behind living room window
  const backdropGeo = track(new THREE.PlaneGeometry(5.2, 2.92));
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
      opacity: 0.045,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const sunShaftMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(2.5, 2.35)), shaftMat);
  sunShaftMesh.position.set(currentWinX + 0.28, 0.92, wallZ + 0.78);
  sunShaftMesh.rotation.set(-0.56, 0.08, 0);
  roomGroup.add(sunShaftMesh);

  // Warm living room ceiling pendant light
  const pendantCord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 8)), decorCtx.matBrass);
  pendantCord.position.set(0.0, 2.80, 0.05);
  const pendantRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.28, 0.34, 0.18, 24, 1, true)),
    track(new THREE.MeshStandardMaterial({ color: '#ddd3c2', roughness: 0.88, side: THREE.DoubleSide })),
  );
  pendantRing.position.set(0.0, 2.44, 0.05);
  const pendantBulbMat = track(
    new THREE.MeshStandardMaterial({ color: '#f4e7cb', emissive: '#eebb68', emissiveIntensity: 1.15, roughness: 0.25 }),
  );
  const pendantBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.06, 12, 10)), pendantBulbMat);
  pendantBulb.position.set(0.0, 2.40, 0.05);
  const livingLight = new THREE.PointLight('#f5cb8d', 1.35, 7.2, 1.5);
  livingLight.position.set(0.0, 2.26, 0.05);
  roomGroup.add(pendantCord, pendantRing, pendantBulb, livingLight);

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
    const clamped = THREE.MathUtils.clamp(x, ROOM_BOUNDS.livingWindowMinX, ROOM_BOUNDS.livingWindowMaxX);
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

    shaftMat.opacity = (1 - nightFactor) * (0.032 + duskPeak * 0.03);
    shaftMat.color.set(duskPeak > 0.35 ? '#f5ad78' : '#f2e6c6');
    sunShaftMesh.visible = shaftMat.opacity > 0.008;
  };

  const setLightState = (on: boolean) => {
    livingLight.visible = on;
    pendantBulbMat.emissiveIntensity = on ? 1.15 : 0;
    pendantBulbMat.color.set(on ? '#f4e7cb' : '#cbc4b8');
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
