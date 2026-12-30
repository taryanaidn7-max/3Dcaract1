import * as THREE from 'three';
import coastalWindowDayUrl from '../assets/images/bay_sideview_day_1798476898749.jpg';
import coastalWindowNightUrl from '../assets/images/bay_sideview_night_1798476898984.jpg';
import {
  createRoomItemManager,
  DecorLibraryContext,
  RoomItemManager,
} from './decorLibrary';

export interface BalconySceneAssets {
  roomGroup: THREE.Group;
  itemManager: RoomItemManager;
  floorHitbox: THREE.Mesh;
  wallHitbox: THREE.Mesh;
  selectionRing: THREE.Mesh;
  setWindowDayNight: (hoursFloat: number, camX: number) => void;
  setLightState: (on: boolean) => void;
  dispose: () => void;
}

function makeBalconyDeckTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9f754d';
  ctx.fillRect(0, 0, 512, 512);

  // Teak decking slats running left-right
  const slatH = 32;
  for (let row = 0; row < 16; row++) {
    const shade = ((row * 7) % 5) * 4 - 8;
    const r = Math.min(255, Math.max(0, 162 + shade));
    const g = Math.min(255, Math.max(0, 118 + shade));
    const b = Math.min(255, Math.max(0, 76 + shade));
    const y = row * slatH;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y + 2, 512, slatH - 4);
    ctx.fillStyle = 'rgba(54, 34, 18, 0.45)';
    ctx.fillRect(0, y + slatH - 2, 512, 2);
    ctx.fillStyle = 'rgba(84, 54, 28, 0.14)';
    ctx.fillRect((row * 97) % 440, y + 8, 60, 2);
    ctx.fillRect((row * 173 + 120) % 440, y + 18, 48, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2.5);
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildBalconyScene(
  maxAniso: number,
  decorCtx: DecorLibraryContext,
): BalconySceneAssets {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'UpperBalconyTerraceStage';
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
  dayTex.repeat.set(0.84, 0.84);
  dayTex.offset.set(0.08, 0.12);
  dayTex.anisotropy = maxAniso;

  const nightTex = track(texLoader.load(coastalWindowNightUrl));
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.wrapS = THREE.ClampToEdgeWrapping;
  nightTex.wrapT = THREE.ClampToEdgeWrapping;
  nightTex.repeat.set(0.88, 0.88);
  nightTex.offset.set(0.08, 0.10);
  nightTex.anisotropy = maxAniso;

  const deckTex = track(makeBalconyDeckTexture(maxAniso));
  const matDeck = track(new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.76, metalness: 0 }));
  const matConcrete = track(new THREE.MeshStandardMaterial({ color: '#aba69c', roughness: 0.88, metalness: 0.03 }));
  const matGlass = track(
    new THREE.MeshStandardMaterial({
      color: '#bed8e6',
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const roomW = 8.4;
  const railZ = -1.30;

  // Teak deck floor
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, 3.6)), matDeck);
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

  // Invisible wall-level plane along the rear railing (supports moving low items safely)
  const wallHitbox = new THREE.Mesh(
    track(new THREE.PlaneGeometry(roomW, 1.4)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  wallHitbox.position.set(0, 0.7, railZ + 0.08);
  roomGroup.add(wallHitbox);

  // Concrete balcony slab fascia & parapet curb
  const slabEdge = new THREE.Mesh(track(new THREE.BoxGeometry(roomW + 0.2, 0.22, 3.7)), matConcrete);
  slabEdge.position.set(0, -0.112, 0.3);
  roomGroup.add(slabEdge);

  const backCurb = new THREE.Mesh(track(new THREE.BoxGeometry(roomW + 0.16, 0.12, 0.16)), matConcrete);
  backCurb.position.set(0, 0.06, railZ);
  backCurb.castShadow = true;
  backCurb.receiveShadow = true;
  roomGroup.add(backCurb);

  // Safety railing (Pagar Pembatas): back balustrade + both sides
  const railH = 1.02;
  const postGeo = track(new THREE.BoxGeometry(0.055, railH, 0.055));
  const backPostXs = [-4.15, -2.76, -1.38, 0, 1.38, 2.76, 4.15];
  for (const px of backPostXs) {
    const post = new THREE.Mesh(postGeo, decorCtx.matDarkSteel);
    post.position.set(px, railH / 2 + 0.06, railZ);
    post.castShadow = true;
    roomGroup.add(post);
  }

  // Warm teak top handrail + lower steel bar + tempered glass balustrade panes
  const backTopRail = new THREE.Mesh(track(new THREE.BoxGeometry(8.36, 0.055, 0.095)), decorCtx.matOak);
  backTopRail.position.set(0, railH + 0.08, railZ);
  backTopRail.castShadow = true;
  const backMidBar = new THREE.Mesh(track(new THREE.BoxGeometry(8.32, 0.03, 0.03)), decorCtx.matDarkSteel);
  backMidBar.position.set(0, 0.92, railZ);
  const backGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(8.22, 0.78)), matGlass);
  backGlass.position.set(0, 0.52, railZ);
  roomGroup.add(backTopRail, backMidBar, backGlass);

  // Left & Right side guardrails
  for (const side of [-1, 1]) {
    const sx = side * 4.15;
    const curb = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.12, 2.9)), matConcrete);
    curb.position.set(sx, 0.06, 0.12);
    roomGroup.add(curb);

    for (const sz of [-0.35, 0.60, 1.48]) {
      const sp = new THREE.Mesh(postGeo, decorCtx.matDarkSteel);
      sp.position.set(sx, railH / 2 + 0.06, sz);
      sp.castShadow = true;
      roomGroup.add(sp);
    }

    const sideTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.055, 2.86)), decorCtx.matOak);
    sideTop.position.set(sx, railH + 0.08, 0.10);
    sideTop.castShadow = true;
    const sideGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(2.74, 0.78)), matGlass);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.position.set(sx, 0.52, 0.10);
    roomGroup.add(sideTop, sideGlass);
  }

  // Open-air panoramic coastal bay view directly outward across the railing!
  const backdropGeo = track(new THREE.PlaneGeometry(13.6, 7.65));
  const windowDayMat = track(
    new THREE.MeshBasicMaterial({ map: dayTex, color: '#e2e7ed', transparent: true, opacity: 1, depthWrite: false }),
  );
  const windowNightMat = track(
    new THREE.MeshBasicMaterial({ map: nightTex, color: '#dae0ec', transparent: true, opacity: 0, depthWrite: false }),
  );
  const windowTintMat = track(
    new THREE.MeshBasicMaterial({ color: '#ff9e5e', transparent: true, opacity: 0, depthWrite: false }),
  );

  const backdropY = 1.72;
  const windowDayMesh = new THREE.Mesh(backdropGeo, windowDayMat);
  windowDayMesh.position.set(0, backdropY, -3.95);
  const windowNightMesh = new THREE.Mesh(backdropGeo, windowNightMat);
  windowNightMesh.position.set(0, backdropY, -3.98);
  const windowTintMesh = new THREE.Mesh(backdropGeo, windowTintMat);
  windowTintMesh.position.set(0, backdropY, -3.92);
  roomGroup.add(windowDayMesh, windowNightMesh, windowTintMesh);

  // Warm outdoor corner bollard lanterns (Lampu Teras / Balkon)
  const bollardBulbMats: THREE.MeshStandardMaterial[] = [];
  const lanternLights: THREE.PointLight[] = [];
  for (const bx of [-3.82, 3.82]) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.46, 0.08)), decorCtx.matDarkSteel);
    post.position.set(bx, 0.23, -1.04);
    post.castShadow = true;
    const bulbMat = track(
      new THREE.MeshStandardMaterial({
        color: '#f2e5c4',
        emissive: '#e8aa56',
        emissiveIntensity: 1.05,
        roughness: 0.3,
      }),
    );
    bollardBulbMats.push(bulbMat);
    const lanternHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.14, 0.11)), bulbMat);
    lanternHead.position.set(bx, 0.50, -1.04);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.025, 0.13)), decorCtx.matDarkSteel);
    cap.position.set(bx, 0.58, -1.04);
    const pt = new THREE.PointLight('#f5c073', 0.95, 5.2, 1.5);
    pt.position.set(bx, 0.62, -0.95);
    lanternLights.push(pt);
    roomGroup.add(post, lanternHead, cap, pt);
  }

  const selectionRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.55, 0.62, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#34d399',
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

    const px = camX * 0.16;
    windowDayMesh.position.x = px;
    windowNightMesh.position.x = px;
    windowTintMesh.position.x = px;
  };

  const setLightState = (on: boolean) => {
    for (const l of lanternLights) l.visible = on;
    for (const m of bollardBulbMats) {
      m.emissiveIntensity = on ? 1.05 : 0;
      m.color.set(on ? '#f2e5c4' : '#bcc2c9');
    }
    itemManager.setLampStateAll(on);
  };

  return {
    roomGroup,
    itemManager,
    floorHitbox,
    wallHitbox,
    selectionRing,
    setWindowDayNight,
    setLightState,
    dispose: () => {
      itemManager.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
