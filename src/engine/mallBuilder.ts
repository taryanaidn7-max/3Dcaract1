import * as THREE from 'three';
import { ROOM_BOUNDS } from '../types/game';
import coastalWindowDayUrl from '../assets/images/bay_sideview_day_1798476898749.jpg';
import coastalWindowNightUrl from '../assets/images/bay_sideview_night_1798476898984.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  RoomItemManager,
} from './decorLibrary';

export interface MallSceneAssets {
  roomGroup: THREE.Group;
  itemManager: RoomItemManager;
  floorHitbox: THREE.Mesh;
  wallHitbox: THREE.Mesh;
  selectionRing: THREE.Mesh;
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  setLightState: (on: boolean) => void;
  dispose: () => void;
}

function makeMallTileFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cfcac0';
  ctx.fillRect(0, 0, 512, 512);

  const tile = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const shade = ((r + col) % 2) * 8 - 4;
      ctx.fillStyle = `rgb(${208 + shade}, ${202 + shade}, ${192 + shade})`;
      ctx.fillRect(col * tile + 2, r * tile + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(130, 124, 114, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * tile + 2, r * tile + 2, tile - 4, tile - 4);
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

function makeMarqueeSignTex(
  title: string,
  sub: string,
  bgHex: string,
  fgHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 128);
  ctx.fillStyle = '#f2ede2';
  ctx.font = 'bold 38px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = fgHex;
  ctx.font = '600 20px Plus Jakarta Sans, sans-serif';
  ctx.fillText(sub, 256, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildMallScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): MallSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'ShoppingMallConcourseStage';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const texLoader = new THREE.TextureLoader();
  const dayTex = track(texLoader.load(coastalWindowDayUrl));
  dayTex.colorSpace = THREE.SRGBColorSpace;
  dayTex.anisotropy = maxAniso;
  const nightTex = track(texLoader.load(coastalWindowNightUrl));
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.anisotropy = maxAniso;

  const matFloor = track(
    new THREE.MeshStandardMaterial({
      map: track(makeMallTileFloorTexture(maxAniso)),
      roughness: 0.34,
      metalness: 0.06,
    }),
  );
  const matWall = track(new THREE.MeshStandardMaterial({ color: '#cbc4b8', roughness: 0.78 }));
  const matStoreBackdrop = track(new THREE.MeshStandardMaterial({ color: '#39414f', roughness: 0.75 }));
  const matGlassFront = track(
    new THREE.MeshStandardMaterial({
      color: '#a8cbe0',
      roughness: 0.14,
      metalness: 0.28,
      transparent: true,
      opacity: 0.26,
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

  // Back wall with center atrium skylight cutout
  const winW = 2.0;
  const winH = 1.65;
  const winBottomY = 1.15;
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-roomW / 2, 0);
  wallShape.lineTo(roomW / 2, 0);
  wallShape.lineTo(roomW / 2, wallH);
  wallShape.lineTo(-roomW / 2, wallH);
  wallShape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-winW / 2, winBottomY);
  hole.lineTo(winW / 2, winBottomY);
  hole.lineTo(winW / 2, winBottomY + winH);
  hole.lineTo(-winW / 2, winBottomY + winH);
  hole.closePath();
  wallShape.holes.push(hole);

  const backWall = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(wallShape, { depth: 0.14, bevelEnabled: false })),
    matWall,
  );
  backWall.position.set(0, 0, wallZ - 0.14);
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  // Sky view behind atrium window
  const matSky = track(new THREE.MeshBasicMaterial({ map: dayTex, color: '#ffffff' }));
  const skyPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 2.2)), matSky);
  skyPlane.position.set(0, winBottomY + winH / 2, wallZ - 0.55);
  roomGroup.add(skyPlane);

  // Brass atrium frame
  const atriumFrame = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.14, 0.08, 0.18)), decorCtx.matBrass);
  atriumFrame.position.set(0, winBottomY + winH, wallZ);
  const atriumSill = new THREE.Mesh(track(new THREE.BoxGeometry(winW + 0.14, 0.08, 0.2)), decorCtx.matBrass);
  atriumSill.position.set(0, winBottomY, wallZ);
  roomGroup.add(atriumFrame, atriumSill);

  // Architectural columns
  for (const cx of [-4.05, -1.22, 1.22, 4.05]) {
    const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, wallH, 0.24)), decorCtx.matMarble);
    col.position.set(cx, wallH / 2, wallZ + 0.08);
    col.castShadow = true;
    roomGroup.add(col);
  }

  // Left & Right Boutique Storefronts embedded on the back concourse wall
  const buildStorefront = (cx: number, title: string, sub: string, bg: string, fg: string) => {
    const sg = new THREE.Group();
    sg.position.set(cx, 0, wallZ + 0.02);
    const backing = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 1.95, 0.06)), matStoreBackdrop);
    backing.position.y = 1.02;
    const glass = new THREE.Mesh(track(new THREE.BoxGeometry(2.18, 1.75, 0.03)), matGlassFront);
    glass.position.set(0, 1.0, 0.05);
    const signTex = track(makeMarqueeSignTex(title, sub, bg, fg, maxAniso));
    const sign = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.15, 0.44, 0.08)),
      track(new THREE.MeshStandardMaterial({ map: signTex, emissive: fg, emissiveMap: signTex, emissiveIntensity: 0.28, roughness: 0.35 })),
    );
    sign.position.set(0, 2.28, 0.04);
    sg.add(backing, glass, sign);
    roomGroup.add(sg);
  };
  buildStorefront(-2.62, 'ATELIER MODE', 'FASHION & AKSESORIS', '#1c2432', '#e4b86d');
  buildStorefront(2.62, 'CAFE & TECH', 'KOPI · GADGET · BUKU', '#1f2b2a', '#7ec7a6');

  // Illuminated Exit Portal Sign on Left Edge
  const exitTex = track(makeMarqueeSignTex('KELUAR / EXIT', 'KEMBALI KE JALAN', '#2b1e24', '#f2b86d', maxAniso));
  const exitBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.32, 0.08)),
    track(new THREE.MeshStandardMaterial({ map: exitTex, emissive: '#e8aa5a', emissiveIntensity: 0.35, roughness: 0.4 })),
  );
  exitBoard.position.set(-3.62, 2.68, wallZ + 0.08);
  roomGroup.add(exitBoard);

  // Overhead warm ceiling lights + Mall Point Light
  const mallLight = new THREE.PointLight('#fff0d6', 0.9, 10, 1.6);
  mallLight.position.set(0, 2.85, -0.2);
  roomGroup.add(mallLight);

  const globeMat = track(
    new THREE.MeshStandardMaterial({
      color: '#f2e8d4',
      emissive: '#f5cc86',
      emissiveIntensity: 0.55,
      roughness: 0.3,
    }),
  );
  for (const lx of [-2.6, 0, 2.6]) {
    const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 8)), decorCtx.matBrass);
    cord.position.set(lx, wallH - 0.17, -0.5);
    const globe = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 14, 12)), globeMat);
    globe.position.set(lx, wallH - 0.36, -0.5);
    roomGroup.add(cord, globe);
  }

  // Baseboard & crown molding
  const baseboard = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.14, 0.04)), decorCtx.matDarkSteel);
  baseboard.position.set(0, 0.07, wallZ + 0.02);
  const crown = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.10, 0.06)), decorCtx.matTrim);
  crown.position.set(0, wallH - 0.05, wallZ + 0.03);
  roomGroup.add(baseboard, crown);

  const selectionRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.66, 32)),
    track(new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.88, side: THREE.DoubleSide })),
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.visible = false;
  roomGroup.add(selectionRing);

  const itemManager = createRoomItemManager(roomGroup, decorCtx);

  return {
    roomGroup,
    itemManager,
    floorHitbox,
    wallHitbox,
    selectionRing,
    setWindowDayNight: (hoursFloat: number, camX: number) => {
      const h = ((hoursFloat % 24) + 24) % 24;
      const isNight = h >= 18.5 || h < 6;
      const tex = isNight ? nightTex : dayTex;
      if (matSky.map !== tex) {
        matSky.map = tex;
        matSky.needsUpdate = true;
      }
      skyPlane.position.x = -camX * 0.12;
    },
    setLightState: (on: boolean) => {
      mallLight.intensity = on ? 1.15 : 0.25;
      globeMat.emissiveIntensity = on ? 0.75 : 0.1;
    },
    dispose: () => {
      itemManager.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
