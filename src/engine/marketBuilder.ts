import * as THREE from 'three';
import { ROOM_BOUNDS } from '../types/game';
import coastalWindowDayUrl from '../assets/images/bay_sideview_day_1798476898749.jpg';
import coastalWindowNightUrl from '../assets/images/bay_sideview_night_1798476898984.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  RoomItemManager,
} from './decorLibrary';

export interface MarketSceneAssets {
  roomGroup: THREE.Group;
  itemManager: RoomItemManager;
  floorHitbox: THREE.Mesh;
  wallHitbox: THREE.Mesh;
  selectionRing: THREE.Mesh;
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  setLightState: (on: boolean) => void;
  dispose: () => void;
}

function makeMarketCobbleFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c8a79';
  ctx.fillRect(0, 0, 512, 512);

  const w = 64;
  const h = 48;
  for (let row = 0; row < 11; row++) {
    const offset = (row % 2) * (w / 2);
    for (let col = -1; col < 9; col++) {
      const shade = ((row * 7 + col * 3) % 5) * 5 - 10;
      ctx.fillStyle = `rgb(${164 + shade}, ${142 + shade}, ${122 + shade})`;
      ctx.fillRect(col * w + offset + 2, row * h + 2, w - 4, h - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 2.2);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeMarketBannerTex(title: string, sub: string, bgHex: string, accentHex: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 128);
  ctx.fillStyle = '#f5efe2';
  ctx.font = 'bold 38px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = accentHex;
  ctx.font = '600 21px Plus Jakarta Sans, sans-serif';
  ctx.fillText(sub, 256, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildMarketScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): MarketSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'MarketHallStage';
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
      map: track(makeMarketCobbleFloorTexture(maxAniso)),
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const matWall = track(new THREE.MeshStandardMaterial({ color: '#c9b39a', roughness: 0.88 }));
  const matBrick = track(new THREE.MeshStandardMaterial({ color: '#9c624e', roughness: 0.88 }));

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

  // Back wall with twin clerestory market windows
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-roomW / 2, 0);
  wallShape.lineTo(roomW / 2, 0);
  wallShape.lineTo(roomW / 2, wallH);
  wallShape.lineTo(-roomW / 2, wallH);
  wallShape.closePath();

  for (const wx of [-1.85, 1.85]) {
    const hole = new THREE.Path();
    hole.moveTo(wx - 0.95, 1.85);
    hole.lineTo(wx + 0.95, 1.85);
    hole.lineTo(wx + 0.95, 2.75);
    hole.lineTo(wx - 0.95, 2.75);
    hole.closePath();
    wallShape.holes.push(hole);
  }

  const backWall = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(wallShape, { depth: 0.14, bevelEnabled: false })),
    matWall,
  );
  backWall.position.set(0, 0, wallZ - 0.14);
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  // Brick wainscoting along lower back wall
  const brickDado = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.92, 0.04)), matBrick);
  brickDado.position.set(0, 0.46, wallZ + 0.02);
  roomGroup.add(brickDado);

  // Sky view behind market windows
  const matSky = track(new THREE.MeshBasicMaterial({ map: dayTex, color: '#ffffff' }));
  const skyPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(7.2, 1.6)), matSky);
  skyPlane.position.set(0, 2.3, wallZ - 0.55);
  roomGroup.add(skyPlane);

  // Overhead timber roof trusses + warm hanging paper lanterns
  const beam = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.14, 0.18)), decorCtx.matDarkOak);
  beam.position.set(0, wallH - 0.12, wallZ + 0.25);
  roomGroup.add(beam);

  const lanternMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ebb46a',
      emissive: '#e6943a',
      emissiveIntensity: 0.55,
      roughness: 0.45,
    }),
  );
  for (let lx = -3.2; lx <= 3.2; lx += 1.05) {
    const cord = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.28, 6)), decorCtx.matDarkSteel);
    cord.position.set(lx, wallH - 0.3, -0.45);
    const lantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 10, 10)), lanternMat);
    lantern.scale.set(1, 1.25, 1);
    lantern.position.set(lx, wallH - 0.48, -0.45);
    roomGroup.add(cord, lantern);
  }

  // Market Sign Banner + Exit Sign
  const mktBannerTex = track(makeMarketBannerTex('PASAR RAYA NUSANTARA', 'BUAH · SAYUR · KULINER SEGAR', '#522c24', '#efc170', maxAniso));
  const mktBanner = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.8, 0.54, 0.08)),
    track(new THREE.MeshStandardMaterial({ map: mktBannerTex, roughness: 0.55 })),
  );
  mktBanner.position.set(0, 2.68, wallZ + 0.06);

  const exitTex = track(makeMarketBannerTex('KELUAR / EXIT', 'KEMBALI KE JALAN', '#2b1e24', '#f2b86d', maxAniso));
  const exitBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.32, 0.08)),
    track(new THREE.MeshStandardMaterial({ map: exitTex, emissive: '#e8aa5a', emissiveIntensity: 0.3, roughness: 0.4 })),
  );
  exitBoard.position.set(-3.62, 2.68, wallZ + 0.08);
  roomGroup.add(mktBanner, exitBoard);

  const marketLight = new THREE.PointLight('#ffdfaa', 0.85, 10, 1.6);
  marketLight.position.set(0, 2.8, -0.2);
  roomGroup.add(marketLight);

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
      marketLight.intensity = on ? 1.1 : 0.25;
      lanternMat.emissiveIntensity = on ? 0.8 : 0.15;
    },
    dispose: () => {
      itemManager.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
