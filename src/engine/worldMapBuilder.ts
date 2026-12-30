import * as THREE from 'three';
import { WORLD_GATES } from '../types/game';
import worldBgWestUrl from '../assets/images/world_bg_west_1798539783302.jpg';
import worldBgCenterUrl from '../assets/images/world_bg_center_1798539782927.jpg';
import worldBgEastUrl from '../assets/images/world_bg_east_1798539784604.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  RoomItemManager,
} from './decorLibrary';

export interface WorldMapSceneAssets {
  roomGroup: THREE.Group;
  itemManager: RoomItemManager;
  floorHitbox: THREE.Mesh;
  wallHitbox: THREE.Mesh;
  selectionRing: THREE.Mesh;
  gateHitboxes: THREE.Mesh[];
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  setLightState: (on: boolean) => void;
  dispose: () => void;
}

function makeAsphaltRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Soft sunlit warm-gray asphalt (low contrast, never crushing dark)
  ctx.fillStyle = '#737985';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 512;
    const y = (i * 41) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,65,75,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Light curb shoulder bands
  ctx.fillStyle = '#9aa0aa';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillRect(0, 494, 512, 18);

  // Subtle soft lane border lines
  ctx.fillStyle = '#d4d6d8';
  ctx.fillRect(0, 26, 512, 6);
  ctx.fillRect(0, 480, 512, 6);

  // Dashed soft cream-yellow center lane divider for the wide 2-lane avenue
  ctx.fillStyle = '#dfd1a4';
  for (let x = 20; x < 512; x += 86) {
    ctx.fillRect(x, 250, 46, 12);
  }

  // Subtle secondary pedestrian dashed guides inside wide lanes
  ctx.fillStyle = 'rgba(232, 234, 236, 0.35)';
  for (let x = 44; x < 512; x += 128) {
    ctx.fillRect(x, 134, 34, 5);
    ctx.fillRect(x, 372, 34, 5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(16, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeSidewalkTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c4c0b6';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = 'rgba(110,104,95,0.22)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(110,104,95,0.18)';
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(512, 64);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(24, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeShoulderGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#89ab79';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = (i * 53) % 256;
    const y = (i * 29) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(225,238,200,0.22)' : 'rgba(92,126,76,0.14)';
    ctx.fillRect(x, y, 4, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#f6f3ec';
  ctx.font = 'bold 42px Plus Jakarta Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 62);

  ctx.fillStyle = accentHex;
  ctx.font = '600 22px Plus Jakarta Sans, sans-serif';
  ctx.fillText(subtitle, 256, 114);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeSkyExtensionTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grd = ctx.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#9fc7e8');
  grd.addColorStop(0.55, '#bddcf0');
  grd.addColorStop(1, '#d5e7f2');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildWorldMapScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): WorldMapSceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'LongWorldSideScrollMap';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Load 3 stitched 4:1 painterly 2D panoramic background illustrations
  const texLoader = new THREE.TextureLoader();
  const loadBgTex = (url: string) => {
    const tex = texLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return track(tex);
  };
  const bgWestTex = loadBgTex(worldBgWestUrl);
  const bgCenterTex = loadBgTex(worldBgCenterUrl);
  const bgEastTex = loadBgTex(worldBgEastUrl);

  // Soft balanced daylight materials (low contrast, bright airy feel)
  const matRoad = track(
    new THREE.MeshStandardMaterial({
      map: track(makeAsphaltRoadTexture(maxAniso)),
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const matSidewalk = track(
    new THREE.MeshStandardMaterial({
      map: track(makeSidewalkTexture(maxAniso)),
      roughness: 0.82,
      metalness: 0.01,
    }),
  );
  const matShoulder = track(
    new THREE.MeshStandardMaterial({
      map: track(makeShoulderGrassTexture(maxAniso)),
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const matCrosswalk = track(
    new THREE.MeshStandardMaterial({
      color: '#e6e4de',
      roughness: 0.86,
      metalness: 0.0,
    }),
  );
  const matBark = track(new THREE.MeshStandardMaterial({ color: '#7a5c44', roughness: 0.9 }));
  const matLeafFoliage = track(new THREE.MeshStandardMaterial({ color: '#6b9a5c', roughness: 0.84 }));
  const matStreetLampGlow = track(
    new THREE.MeshStandardMaterial({
      color: '#f5ebd2',
      emissive: '#f5c77c',
      emissiveIntensity: 0.35,
      roughness: 0.35,
    }),
  );

  // Invisible navigation hitboxes spanning full 92m wide avenue
  const floorHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(92, 6.2)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  floorHitbox.rotation.x = -Math.PI / 2;
  floorHitbox.position.set(0, 0.006, 0.68);
  roomGroup.add(floorHitbox);

  const wallHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(92, 8)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  wallHitbox.position.set(0, 4, -2.95);
  roomGroup.add(wallHitbox);

  // ==================== LONG 2D PANORAMIC BACKGROUND (3x 4:1 seamless strips = 96m!) ====================
  const matSkyExt = track(
    new THREE.MeshBasicMaterial({
      map: track(makeSkyExtensionTexture(maxAniso)),
      color: '#ffffff',
      fog: false,
    }),
  );
  const skyExt = new THREE.Mesh(track(new THREE.PlaneGeometry(148, 22)), matSkyExt);
  skyExt.position.set(0, 12.2, -3.55);
  roomGroup.add(skyExt);

  const bgDayMats: THREE.MeshBasicMaterial[] = [];
  const bgPanels: Array<{ x: number; w: number; tex: THREE.Texture }> = [
    { x: -32, w: 32.06, tex: bgWestTex },
    { x: 1, w: 34.06, tex: bgCenterTex },
    { x: 33, w: 30.06, tex: bgEastTex },
  ];
  bgPanels.forEach((p) => {
    const mat = track(
      new THREE.MeshBasicMaterial({
        map: p.tex,
        color: '#ffffff',
        fog: false,
      }),
    );
    bgDayMats.push(mat);
    const panel = new THREE.Mesh(track(new THREE.PlaneGeometry(p.w, 8.08)), mat);
    panel.position.set(p.x, 3.96, -3.12);
    roomGroup.add(panel);
  });

  // ==================== WIDE WALKABLE 2-LANE AVENUE (4.2m road + 1.6m sidewalk) ====================
  const road = new THREE.Mesh(track(new THREE.BoxGeometry(96, 0.14, 4.2)), matRoad);
  road.position.set(0, -0.07, 0.72);
  road.receiveShadow = true;
  roomGroup.add(road);

  // Pedestrian sidewalk flush between the road and the 2D panoramic background
  const sidewalk = new THREE.Mesh(track(new THREE.BoxGeometry(96, 0.18, 1.65)), matSidewalk);
  sidewalk.position.set(0, -0.05, -2.20);
  sidewalk.receiveShadow = true;
  roomGroup.add(sidewalk);

  // Subtle curb lip along road front edge + wide foreground apron (never exposes dark void)
  const frontCurb = new THREE.Mesh(track(new THREE.BoxGeometry(96, 0.16, 0.38)), matSidewalk);
  frontCurb.position.set(0, -0.05, 3.01);
  frontCurb.receiveShadow = true;
  const frontShoulder = new THREE.Mesh(track(new THREE.BoxGeometry(96, 0.12, 5.8)), matShoulder);
  frontShoulder.position.set(0, -0.08, 6.08);
  frontShoulder.receiveShadow = true;
  roomGroup.add(frontCurb, frontShoulder);

  // Clean zebra crosswalks in front of each main entrance gate across the wide road
  const crosswalkGeo = track(new THREE.BoxGeometry(0.42, 0.014, 3.45));
  WORLD_GATES.forEach((gate) => {
    if (gate.targetRoom === 'mall' || gate.targetRoom === 'market' || gate.targetRoom === 'kitchen') {
      for (const sx of [-0.75, 0, 0.75]) {
        const stripe = new THREE.Mesh(crosswalkGeo, matCrosswalk);
        stripe.position.set(gate.x + sx, 0.008, 0.72);
        stripe.receiveShadow = true;
        roomGroup.add(stripe);
      }
    }
  });

  // Soft decorative side trees at the 2D panoramic seams (-16, +18) & ends (-44, +44)
  // so transitions between the 3 illustrated worlds blend naturally in 3D parallax
  const seamTreeXs = [-44.2, -16.0, 18.0, 44.2];
  const dummy = new THREE.Object3D();
  const instSeamTrunk = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.11, 0.16, 1.55, 8)),
    matBark,
    seamTreeXs.length,
  );
  const instSeamCrown = new THREE.InstancedMesh(
    track(new THREE.DodecahedronGeometry(0.88, 1)),
    matLeafFoliage,
    seamTreeXs.length,
  );
  seamTreeXs.forEach((tx, idx) => {
    dummy.position.set(tx, 0.78, -2.68);
    dummy.scale.set(1, 1.08, 1);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.updateMatrix();
    instSeamTrunk.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 2.05, -2.68);
    dummy.scale.set(1.18, 0.98, 0.9);
    dummy.updateMatrix();
    instSeamCrown.setMatrixAt(idx, dummy.matrix);
  });
  instSeamTrunk.castShadow = true;
  instSeamCrown.castShadow = true;
  instSeamTrunk.computeBoundingSphere();
  instSeamCrown.computeBoundingSphere();
  roomGroup.add(instSeamTrunk, instSeamCrown);

  // Sleek thin instanced streetlamps along the sidewalk edge (minimal clutter over 2D art)
  const lampXs: number[] = [];
  for (let lx = -40; lx <= 40; lx += 10.0) {
    if (Math.abs(lx - -16) < 2.2 || Math.abs(lx - 16) < 2.2) continue;
    lampXs.push(lx);
  }
  const instLampPole = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.036, 0.052, 2.85, 8)),
    decorCtx.matDarkSteel,
    lampXs.length,
  );
  const instLampGlobe = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.13, 10, 8)),
    matStreetLampGlow,
    lampXs.length,
  );
  lampXs.forEach((lx, idx) => {
    dummy.position.set(lx, 1.42, -2.58);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    instLampPole.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, 2.9, -2.58);
    dummy.updateMatrix();
    instLampGlobe.setMatrixAt(idx, dummy.matrix);
  });
  instLampPole.computeBoundingSphere();
  instLampGlobe.computeBoundingSphere();
  roomGroup.add(instLampPole, instLampGlobe);

  // ==================== INTERACTIVE ENTRANCE GATES (SLEEK OPEN PORTALS) ====================
  const gateHitboxes: THREE.Mesh[] = [];
  const gateGlowRings: THREE.Mesh[] = [];

  WORLD_GATES.forEach((gate) => {
    const gg = new THREE.Group();
    gg.position.set(gate.x, 0, -1.52);

    const accentMat = track(
      new THREE.MeshStandardMaterial({
        color: gate.accentHex,
        emissive: gate.accentHex,
        emissiveIntensity: 0.42,
        roughness: 0.35,
      }),
    );

    // Slender side pillars framing the 2D art cleanly behind each portal
    for (const px of [-0.96, 0.96]) {
      const pillar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.18, 2.18, 0.18)),
        decorCtx.matDarkSteel,
      );
      pillar.position.set(px, 1.09, 0);
      pillar.castShadow = true;
      const capLamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 8)), accentMat);
      capLamp.position.set(px, 2.24, 0);
      gg.add(pillar, capLamp);
    }

    const shortTitle =
      gate.targetRoom === 'mall'
        ? 'MALL PLAZA'
        : gate.targetRoom === 'market'
          ? 'PASAR RAYA'
          : gate.targetRoom === 'livingroom'
            ? 'PERUMAHAN'
            : gate.targetRoom === 'bedroom'
              ? 'PONDOKAN'
              : gate.targetRoom === 'kitchen'
                ? 'APARTEMEN'
                : 'BALKON PANTAI';

    const bannerTex = track(
      makeSignTexture(shortTitle, 'MASUK / ENTER [E]', '#263040', gate.accentHex, maxAniso),
    );
    const banner = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.12, 0.56, 0.12)),
      track(
        new THREE.MeshStandardMaterial({
          map: bannerTex,
          emissive: gate.accentHex,
          emissiveIntensity: 0.12,
          roughness: 0.45,
        }),
      ),
    );
    banner.position.set(0, 2.34, 0);
    gg.add(banner);

    // Glowing floor portal pad at the front of the gate along the wide road edge
    const padRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.46, 0.66, 28)),
      track(
        new THREE.MeshBasicMaterial({
          color: gate.accentHex,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
        }),
      ),
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(0, 0.032, 0.62);
    gateGlowRings.push(padRing);
    gg.add(padRing);

    const hitbox = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.3, 2.8, 1.8)),
      track(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitbox.position.set(0, 1.4, 0.3);
    hitbox.userData.gateId = gate.id;
    gateHitboxes.push(hitbox);
    gg.add(hitbox);

    roomGroup.add(gg);
  });

  // Selection ring (Arrange mode)
  const selectionRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.66, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
    ),
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.visible = false;
  roomGroup.add(selectionRing);

  const itemManager = createRoomItemManager(roomGroup, decorCtx);

  // Soft low-contrast tint colors for Day / Dusk / Night so artwork stays pleasant & never murky dark
  const dayTint = new THREE.Color('#ffffff');
  const duskTint = new THREE.Color('#f0c8b0');
  const nightTint = new THREE.Color('#5a6d94');

  return {
    roomGroup,
    itemManager,
    floorHitbox,
    wallHitbox,
    selectionRing,
    gateHitboxes,
    setWindowDayNight: (hoursFloat: number, camX: number) => {
      const t = performance.now() * 0.001;
      const h = ((hoursFloat % 24) + 24) % 24;
      let nightFactor = 0;
      if (h >= 16 && h < 20) nightFactor = THREE.MathUtils.smoothstep(h, 16, 20);
      else if (h >= 20 || h < 5) nightFactor = 1;
      else if (h >= 5 && h < 8) nightFactor = 1 - THREE.MathUtils.smoothstep(h, 5, 8);
      const dusk = Math.max(
        Math.exp(-Math.pow((h - 17.8) / 1.35, 2)),
        Math.exp(-Math.pow((h - 6.3) / 1.15, 2)),
      );

      // Keep sky extension centered above camera horizontally
      skyExt.position.x = camX;
      matSkyExt.color.copy(dayTint).lerp(duskTint, dusk * 0.65).lerp(nightTint, nightFactor);

      bgDayMats.forEach((m) => {
        m.color.copy(dayTint).lerp(duskTint, dusk * 0.42).lerp(nightTint, nightFactor * 0.85);
      });

      matStreetLampGlow.emissiveIntensity = THREE.MathUtils.lerp(0.28, 1.35, nightFactor);

      gateGlowRings.forEach((r, idx) => {
        const s = 0.94 + Math.sin(t * 2.6 + idx * 0.9) * 0.08;
        r.scale.set(s, s, 1);
      });
    },
    setLightState: () => {},
    dispose: () => {
      itemManager.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
