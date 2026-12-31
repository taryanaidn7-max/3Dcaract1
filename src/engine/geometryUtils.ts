import * as THREE from 'three';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  offsetX?: number;
  offsetZ?: number;
  /** Subtle anatomical sculpting modifiers */
  frontBulge?: number; // extra +Z bulge around front center
  bustBulge?: number;  // soft dual chest contour on +Z
  pecBulge?: number;   // broad flat-topped muscular male pectoral contour on +Z
  abTone?: number;     // subtle sculpted athletic core / rectus abdominis relief on +Z
  latFlare?: number;   // athletic V-taper latissimus side-back contour
  backBulge?: number;  // extra -Z glute/back contour
  backCleft?: number;  // subtle spinal/gluteal cleft on -Z
  jawTaper?: number;   // subtle front-chin forward taper
  cheekFull?: number;  // soft side-front cheek volume
  noseRidge?: number;  // narrow seamless center-front anime nose bridge/tip contour
  noseWidth?: number;  // angular width of sculpted nose bridge/tip (default 0.155)
}

/**
 * Generates a high-smoothness watertight sculpted loft BufferGeometry from anatomical rings.
 * UV u = 0.5 corresponds directly to +Z (front face) for clean facial blush/texture mapping.
 */
export function createSculptedLoft(
  inputRings: LoftRing[],
  radialSegments = 36,
  capBottom = true,
  capTop = true,
): THREE.BufferGeometry {
  // Normalize ring order so Y strictly ascends (guarantees consistent outward normals)
  const rings =
    inputRings.length > 1 && inputRings[inputRings.length - 1].y < inputRings[0].y
      ? [...inputRings].reverse()
      : inputRings;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringCount = rings.length;
  const cols = radialSegments + 1;

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, ringCount - 1);
    const ox = ring.offsetX ?? 0;
    const oz = ring.offsetZ ?? 0;

    for (let c = 0; c <= radialSegments; c++) {
      const u = c / radialSegments;
      // Start at -Z (u=0), pass +X (u=0.25), +Z (u=0.5), -X (u=0.75), back to -Z (u=1)
      const theta = u * Math.PI * 2 - Math.PI;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = sinT * ring.rx;
      let z = cosT * ring.rz;

      // Front center bulge (+Z is cosT > 0)
      if (ring.frontBulge && cosT > 0) {
        z += Math.pow(cosT, 2.2) * ring.frontBulge;
      }

      // Soft dual bust contour on +Z
      if (ring.bustBulge && cosT > 0.1) {
        const dualPeak = Math.exp(-Math.pow((Math.abs(sinT) - 0.44) / 0.34, 2));
        z += Math.pow(cosT, 1.5) * dualPeak * ring.bustBulge;
      }

      // Broad, flat-fronted muscular male pectoral shelf (not pointy) with subtle center sternum groove
      if (ring.pecBulge && cosT > 0.12) {
        // Super-Gaussian plateau stays broad and flat across the entire front chest (|sinT| <= 0.65)
        const pecPlateau = Math.exp(-Math.pow(Math.abs(sinT) / 0.70, 4));
        const sternumDip = 1 - 0.18 * Math.exp(-Math.pow(sinT / 0.12, 2));
        const frontMask = Math.min(1, Math.pow(Math.max(0, (cosT - 0.12) / 0.88), 0.72));
        // Slightly flatten elliptical apex so the front chest reads as a broad flat muscular plane
        const centerFlatten = Math.pow(Math.max(0, cosT), 2.4) * Math.exp(-Math.pow(sinT / 0.55, 2));
        z -= centerFlatten * ring.pecBulge * 0.42;
        z += frontMask * pecPlateau * sternumDip * ring.pecBulge;
      }

      // Subtle athletic abdominal wall definition (dual rectus columns + center linea alba)
      if (ring.abTone && cosT > 0.25) {
        const absWall = Math.exp(-Math.pow((Math.abs(sinT) - 0.22) / 0.22, 2));
        const centerGroove = 1 - 0.55 * Math.exp(-Math.pow(sinT / 0.08, 2));
        z += Math.pow(cosT, 1.8) * absWall * centerGroove * ring.abTone;
      }

      // Athletic V-taper latissimus side-back flare
      if (ring.latFlare && cosT < 0.35) {
        const sideBand = Math.exp(-Math.pow((Math.abs(sinT) - 0.78) / 0.26, 2));
        const backMask = Math.max(0, (0.35 - cosT) / 1.35);
        x += Math.sign(sinT) * sideBand * backMask * ring.latFlare;
        z -= sideBand * backMask * ring.latFlare * 0.45;
      }

      // Rounded back/glute contour (-Z is cosT < 0)
      if (ring.backBulge && cosT < 0) {
        const backAmt = Math.pow(-cosT, 1.8);
        const twinGlute = 0.72 + 0.38 * Math.exp(-Math.pow((Math.abs(sinT) - 0.42) / 0.38, 2));
        z -= backAmt * twinGlute * ring.backBulge;
      }

      if (ring.backCleft && cosT < -0.5) {
        const centerFactor = Math.exp(-Math.pow(sinT / 0.16, 2));
        z += Math.pow(-cosT, 2) * centerFactor * ring.backCleft;
      }

      // Chin / jaw contour
      if (ring.jawTaper && cosT > 0) {
        const chinCurve = Math.pow(cosT, 2.6);
        z += chinCurve * ring.jawTaper;
        x *= 1 - chinCurve * 0.08;
      }

      // Soft anime doll cheeks
      if (ring.cheekFull && cosT > -0.1) {
        const cheekPeak = Math.exp(-Math.pow((Math.abs(sinT) - 0.62) / 0.32, 2));
        const frontMask = Math.max(0, (cosT + 0.1) / 1.1);
        x += Math.sign(sinT) * cheekPeak * frontMask * ring.cheekFull;
        z += cheekPeak * frontMask * ring.cheekFull * 0.55;
      }

      // Crisp pointed seamless center-front anime nose bridge/tip pulled forward (+Z)
      if (ring.noseRidge && cosT > 0.35) {
        const w = ring.noseWidth ?? 0.155;
        const noseProfile = Math.exp(-Math.pow(Math.abs(sinT) / w, 1.55)) * Math.pow(cosT, 2.8);
        z += noseProfile * ring.noseRidge;
      }

      positions.push(x + ox, ring.y, z + oz);
      uvs.push(u, v);
    }
  }

  // Side quads (outward-facing CCW winding)
  for (let r = 0; r < ringCount - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  // Bottom cap (-Y outward normal)
  if (capBottom && ringCount > 0) {
    const first = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(first.offsetX ?? 0, first.y, first.offsetZ ?? 0);
    uvs.push(0.5, 0);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(centerIdx, c + 1, c);
    }
  }

  // Top cap (+Y outward normal)
  if (capTop && ringCount > 0) {
    const last = rings[ringCount - 1];
    const baseRingStart = (ringCount - 1) * cols;
    const centerIdx = positions.length / 3;
    positions.push(last.offsetX ?? 0, last.y, last.offsetZ ?? 0);
    uvs.push(0.5, 1);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(centerIdx, baseRingStart + c, baseRingStart + c + 1);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export interface HairLockOptions {
  /** Curve control points in local Head space */
  points: [number, number, number][];
  /** Width of lock at [start, mid, end] */
  widthStart: number;
  widthMid: number;
  widthEnd?: number;
  /** Thickness (depth) of lock at [start, mid, end] */
  thickStart: number;
  thickMid: number;
  thickEnd?: number;
  /** Segments along the hair curve */
  lengthSegments?: number;
  /** Radial segments around cross-section (16-20 for crisp sculpted strand detail) */
  radialSegments?: number;
  /** Optional twist along the lock in radians */
  twist?: number;
  /** Reference outward normal direction to orient the flat face of the strand */
  faceOutDir?: THREE.Vector3;
  /** Pinched almond ridge vs rounded pillowy cross section (0 = oval, 0.35 = sculpted anime lock) */
  ridgeSharpness?: number;
  /** Number of fine longitudinal hair-strand micro-grooves along the lock (0 to disable) */
  strandCount?: number;
  /** Depth of longitudinal strand grooves as a fraction of thickness (default 0.13) */
  strandDepth?: number;
  /** Smoothly taper and tuck the root into the scalp dome so no blunt cutoff edge shows (default true) */
  rootBlend?: boolean;
}

/**
 * Generates a fine, sculpted 3D anime hair strand along a 3D Catmull-Rom spline,
 * smoothly blending from the scalp root with strand-by-strand micro-grooves and
 * tapering to a crisp feathered leaf-like tip.
 */
export function createSculptedHairLock(opts: HairLockOptions): THREE.BufferGeometry {
  const {
    points,
    widthStart,
    widthMid,
    widthEnd = 0.0007,
    thickStart,
    thickMid,
    thickEnd = 0.0007,
    lengthSegments = 26,
    radialSegments = 18,
    twist = 0,
    faceOutDir,
    ridgeSharpness = 0.28,
    strandCount = 4,
    strandDepth = 0.13,
    rootBlend = true,
  } = opts;

  const vecPoints = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecPoints, false, 'centripetal', 0.5);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = radialSegments + 1;

  const fallbackOut = faceOutDir ? faceOutDir.clone().normalize() : new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const center = new THREE.Vector3();

  for (let i = 0; i <= lengthSegments; i++) {
    const t = i / lengthSegments;
    curve.getPointAt(t, center);
    curve.getTangentAt(t, tangent).normalize();

    // Right-handed frame (side, normal, tangent)
    side.crossVectors(fallbackOut, tangent);
    if (side.lengthSq() < 1e-5) {
      side.set(1, 0, 0).cross(tangent);
    }
    side.normalize();
    normal.crossVectors(tangent, side).normalize();

    let w: number;
    let th: number;
    if (t < 0.42) {
      const k = t / 0.42;
      const smooth = k * k * (3 - 2 * k);
      w = THREE.MathUtils.lerp(widthStart, widthMid, smooth);
      th = THREE.MathUtils.lerp(thickStart, thickMid, smooth);
    } else {
      const k = (t - 0.42) / 0.58;
      const taper = 1 - Math.pow(k, 1.48);
      w = Math.max(widthEnd, widthMid * taper);
      th = Math.max(thickEnd, thickMid * taper);
    }

    // Smooth scalp-entry taper & gentle inward tuck so roots dissolve seamlessly into the crown cap
    let inwardTuck = 0;
    if (rootBlend && t < 0.24) {
      const rk = t / 0.24;
      const rSmooth = rk * rk * (3 - 2 * rk);
      w *= THREE.MathUtils.lerp(0.24, 1.0, rSmooth);
      th *= THREE.MathUtils.lerp(0.16, 1.0, rSmooth);
      inwardTuck = (1 - rSmooth) * thickStart * 0.30;
    }

    // Slightly fuller sculpted strand thickness so strands don't read paper-thin,
    // while keeping crisp leaf/lens edges and cupped underside (never puffy banana tubes)
    th *= 1.24;
    if (w > 0.0055) {
      th = Math.min(th, w * 0.30);
    } else {
      th = Math.min(th, w * 0.46);
    }

    // Fade strand grooves near root and tip so caps stay watertight and silky
    const grooveEnv =
      Math.min(1, t / 0.18) * Math.min(1, (1 - t) / 0.20) * (strandCount > 0 ? strandDepth : 0);

    const angleTwist = twist * t;
    const cosTw = Math.cos(angleTwist);
    const sinTw = Math.sin(angleTwist);

    const leafPinch = w > 0.0055 ? Math.max(0.60, ridgeSharpness) : Math.max(0.42, ridgeSharpness);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const phi = u * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);

      const edgePinch = 1 - leafPinch * Math.pow(Math.abs(cp), 1.85);
      // Multi-strand longitudinal micro-fluting ("helai demi helai") across outer hair face
      const strandWave =
        grooveEnv > 0
          ? Math.sin(phi * strandCount + Math.PI * 0.5) * grooveEnv * (0.45 + 0.55 * Math.max(0, sp))
          : 0;

      const localX = cp * w * (1 + strandWave * 0.16);
      const localY =
        (sp >= 0
          ? sp * th * edgePinch * (1 + strandWave * 0.65) + Math.pow(sp, 2.0) * th * 0.22
          : sp * th * edgePinch * 0.44) -
        inwardTuck;

      const rx = localX * cosTw - localY * sinTw;
      const ry = localX * sinTw + localY * cosTw;

      const px = center.x + side.x * rx + normal.x * ry;
      const py = center.y + side.y * rx + normal.y * ry;
      const pz = center.z + side.z * rx + normal.z * ry;

      positions.push(px, py, pz);
      uvs.push(u, 1 - t);
    }
  }

  // Outward-facing CCW winding for right-handed (side, normal, tangent) frame
  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const d = (i + 1) * cols + j;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  // Tip apex vertex (outward along +tangent)
  const tipPos = curve.getPointAt(1);
  const tipIdx = positions.length / 3;
  positions.push(tipPos.x, tipPos.y, tipPos.z);
  uvs.push(0.5, 0);
  const lastRing = lengthSegments * cols;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(lastRing + j, lastRing + j + 1, tipIdx);
  }

  // Root cap (tucked inside scalp along -normal)
  const rootPos = curve.getPointAt(0);
  const rootTan = curve.getTangentAt(0).normalize();
  const rootSide = new THREE.Vector3().crossVectors(fallbackOut, rootTan);
  if (rootSide.lengthSq() < 1e-5) rootSide.set(1, 0, 0).cross(rootTan);
  rootSide.normalize();
  const rootNorm = new THREE.Vector3().crossVectors(rootTan, rootSide).normalize();
  const rootTuck = rootBlend ? thickStart * 0.30 : 0;
  const rootIdx = positions.length / 3;
  positions.push(
    rootPos.x - rootNorm.x * rootTuck,
    rootPos.y - rootNorm.y * rootTuck,
    rootPos.z - rootNorm.z * rootTuck,
  );
  uvs.push(0.5, 1);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(rootIdx, j + 1, j);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  // Weld longitudinal wrap-seam normals (j=0 and j=radialSegments) so zero specular crease appears along strands
  const nAttr = geom.attributes.normal;
  for (let i = 0; i <= lengthSegments; i++) {
    const a = i * cols;
    const b = a + radialSegments;
    const nx = nAttr.getX(a) + nAttr.getX(b);
    const ny = nAttr.getY(a) + nAttr.getY(b);
    const nz = nAttr.getZ(a) + nAttr.getZ(b);
    const lenN = Math.hypot(nx, ny, nz) || 1;
    nAttr.setXYZ(a, nx / lenN, ny / lenN, nz / lenN);
    nAttr.setXYZ(b, nx / lenN, ny / lenN, nz / lenN);
  }
  nAttr.needsUpdate = true;

  return geom;
}

export interface ContouredTubeNode {
  pos: [number, number, number];
  /** Radius along local axis A (perpendicular to curve tangent and refAxis) */
  rx: number;
  /** Radius along local axis B (aligned with refAxis projected perpendicular to tangent) */
  ry: number;
}

/**
 * Generates a single watertight smooth organic curved tube with elliptical cross-sections
 * and rounded hemispherical end domes — ideal for single-piece curved fingers & unified
 * shoulder/sleeve bridges with zero sphere-to-sphere creases.
 */
export function createContouredTube(
  nodes: ContouredTubeNode[],
  opts?: {
    lengthSegments?: number;
    radialSegments?: number;
    capStart?: boolean;
    capEnd?: boolean;
    refAxis?: THREE.Vector3;
  },
): THREE.BufferGeometry {
  const lengthSegments = opts?.lengthSegments ?? Math.max(12, (nodes.length - 1) * 5);
  const radialSegments = opts?.radialSegments ?? 18;
  const capStart = opts?.capStart ?? true;
  const capEnd = opts?.capEnd ?? true;
  const refAxis = (opts?.refAxis ?? new THREE.Vector3(0, 0, 1)).clone().normalize();

  const curvePts = nodes.map((n) => new THREE.Vector3(n.pos[0], n.pos[1], n.pos[2]));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.5);

  // Sample smoothed radii along parameter t
  const sampleRadii = (t: number): [number, number] => {
    const f = THREE.MathUtils.clamp(t, 0, 1) * (nodes.length - 1);
    const i0 = Math.min(nodes.length - 1, Math.floor(f));
    const i1 = Math.min(nodes.length - 1, i0 + 1);
    const local = f - i0;
    const s = local * local * (3 - 2 * local);
    return [
      THREE.MathUtils.lerp(nodes[i0].rx, nodes[i1].rx, s),
      THREE.MathUtils.lerp(nodes[i0].ry, nodes[i1].ry, s),
    ];
  };

  interface RingSample {
    center: THREE.Vector3;
    side: THREE.Vector3;
    normal: THREE.Vector3;
    rx: number;
    ry: number;
    v: number;
  }

  const samples: RingSample[] = [];
  const makeFrame = (t: number) => {
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(refAxis, tangent);
    if (side.lengthSq() < 1e-5) {
      const alt = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      side.crossVectors(alt, tangent);
    }
    side.normalize();
    const normal = new THREE.Vector3().crossVectors(tangent, side).normalize();
    return { center, tangent, side, normal };
  };

  // Start hemisphere dome
  const startFrame = makeFrame(0);
  const [srx, sry] = sampleRadii(0);
  const sDomeLen = (srx + sry) * 0.45;
  if (capStart) {
    for (const a of [0.95, 0.72, 0.38]) {
      const cosA = Math.cos(a * Math.PI * 0.5);
      const sinA = Math.sin(a * Math.PI * 0.5);
      samples.push({
        center: startFrame.center.clone().addScaledVector(startFrame.tangent, -sinA * sDomeLen),
        side: startFrame.side,
        normal: startFrame.normal,
        rx: Math.max(0.0005, srx * cosA),
        ry: Math.max(0.0005, sry * cosA),
        v: 0,
      });
    }
  }

  // Main body rings
  for (let i = 0; i <= lengthSegments; i++) {
    const t = i / lengthSegments;
    const f = makeFrame(t);
    const [rx, ry] = sampleRadii(t);
    samples.push({
      center: f.center,
      side: f.side,
      normal: f.normal,
      rx,
      ry,
      v: t,
    });
  }

  // End hemisphere dome
  const endFrame = makeFrame(1);
  const [erx, ery] = sampleRadii(1);
  const eDomeLen = (erx + ery) * 0.48;
  if (capEnd) {
    for (const a of [0.38, 0.72, 0.95]) {
      const cosA = Math.cos(a * Math.PI * 0.5);
      const sinA = Math.sin(a * Math.PI * 0.5);
      samples.push({
        center: endFrame.center.clone().addScaledVector(endFrame.tangent, sinA * eDomeLen),
        side: endFrame.side,
        normal: endFrame.normal,
        rx: Math.max(0.0005, erx * cosA),
        ry: Math.max(0.0005, ery * cosA),
        v: 1,
      });
    }
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = radialSegments + 1;

  for (let r = 0; r < samples.length; r++) {
    const sm = samples[r];
    for (let c = 0; c <= radialSegments; c++) {
      const u = c / radialSegments;
      const phi = u * Math.PI * 2;
      const cp = Math.cos(phi) * sm.rx;
      const sp = Math.sin(phi) * sm.ry;
      positions.push(
        sm.center.x + sm.side.x * cp + sm.normal.x * sp,
        sm.center.y + sm.side.y * cp + sm.normal.y * sp,
        sm.center.z + sm.side.z * cp + sm.normal.z * sp,
      );
      uvs.push(u, sm.v);
    }
  }

  for (let r = 0; r < samples.length - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  // Seal poles cleanly
  if (capStart) {
    const pole = startFrame.center.clone().addScaledVector(startFrame.tangent, -sDomeLen);
    const poleIdx = positions.length / 3;
    positions.push(pole.x, pole.y, pole.z);
    uvs.push(0.5, 0);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(poleIdx, c + 1, c);
    }
  }
  if (capEnd) {
    const pole = endFrame.center.clone().addScaledVector(endFrame.tangent, eDomeLen);
    const poleIdx = positions.length / 3;
    positions.push(pole.x, pole.y, pole.z);
    uvs.push(0.5, 1);
    const lastRing = (samples.length - 1) * cols;
    for (let c = 0; c < radialSegments; c++) {
      indices.push(lastRing + c, lastRing + c + 1, poleIdx);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Recursively disposes geometries inside a THREE.Object3D (excluding shared materials).
 */
export function disposeGroupGeometries(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
    }
  });
}
