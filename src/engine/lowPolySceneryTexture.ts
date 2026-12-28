import * as THREE from 'three';

type Vec3 = [number, number, number];
type RGB = [number, number, number];

export type SceneryTimeMode = 'day' | 'night';
export type SceneryRoomVariant = 'bedroom' | 'kitchen';

interface LightingParams {
  skyTop: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  fogColor: RGB;
  sunDir: Vec3;
  sunColor: RGB;
  hemiSky: RGB;
  hemiGround: RGB;
  sunStrength: number;
  hemiStrength: number;
  rockLight: RGB;
  rockMid: RGB;
  rockDark: RGB;
  grassBase: RGB;
  grassHighlight: RGB;
  pineLight: RGB;
  pineMid: RGB;
  pineDark: RGB;
  trunkColor: RGB;
  bushColor: RGB;
  shadowColor: string;
  shadowAlpha: number;
  cloudTop: RGB;
  cloudSide: RGB;
  mistAlpha: number;
}

const DAY_LIGHTING: LightingParams = {
  skyTop: [173, 198, 214],
  skyMid: [212, 224, 228],
  skyHorizon: [232, 228, 214],
  fogColor: [214, 216, 210],
  sunDir: normalize([-0.68, 0.56, 0.47]),
  sunColor: [255, 240, 206],
  hemiSky: [198, 214, 226],
  hemiGround: [132, 112, 92],
  sunStrength: 0.92,
  hemiStrength: 0.56,
  rockLight: [222, 188, 134],
  rockMid: [184, 144, 100],
  rockDark: [98, 74, 56],
  grassBase: [118, 142, 74],
  grassHighlight: [148, 168, 92],
  pineLight: [86, 118, 70],
  pineMid: [60, 88, 52],
  pineDark: [36, 54, 34],
  trunkColor: [74, 56, 42],
  bushColor: [76, 98, 48],
  shadowColor: 'rgb(34, 42, 32)',
  shadowAlpha: 0.28,
  cloudTop: [248, 248, 244],
  cloudSide: [204, 214, 222],
  mistAlpha: 0.52,
};

const NIGHT_LIGHTING: LightingParams = {
  skyTop: [16, 26, 48],
  skyMid: [28, 44, 74],
  skyHorizon: [58, 78, 108],
  fogColor: [44, 60, 86],
  sunDir: normalize([0.62, 0.58, 0.52]),
  sunColor: [186, 212, 248],
  hemiSky: [76, 102, 146],
  hemiGround: [34, 38, 54],
  sunStrength: 0.68,
  hemiStrength: 0.5,
  rockLight: [110, 118, 136],
  rockMid: [76, 82, 102],
  rockDark: [38, 40, 56],
  grassBase: [46, 72, 66],
  grassHighlight: [66, 96, 82],
  pineLight: [42, 72, 72],
  pineMid: [28, 50, 54],
  pineDark: [16, 30, 36],
  trunkColor: [34, 32, 42],
  bushColor: [32, 54, 52],
  shadowColor: 'rgb(12, 18, 30)',
  shadowAlpha: 0.42,
  cloudTop: [78, 96, 126],
  cloudSide: [44, 58, 84],
  mistAlpha: 0.46,
};

// Deterministic PRNG so scenery stays identical across reloads and matches day <-> night perfectly
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp01(t);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function rgbStr(c: RGB, alpha = 1): string {
  const r = Math.max(0, Math.min(255, Math.round(c[0])));
  const g = Math.max(0, Math.min(255, Math.round(c[1])));
  const b = Math.max(0, Math.min(255, Math.round(c[2])));
  return alpha >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
}

/**
 * Compute Three.js-style flat-shaded color for a single triangle facet:
 * Hemisphere ambient + directional diffuse + subtle distance fog.
 */
function shadeFacet(
  baseColor: RGB,
  normal: Vec3,
  light: LightingParams,
  fogFactor: number,
  tintJitter = 0,
  exposure = 1,
): RGB {
  const n = normalize(normal);
  const ndl = clamp01(dot(n, light.sunDir));
  // Soften wrap slightly so shadowed rock faces retain rich hue like Three.js HemisphereLight
  const wrap = clamp01(dot(n, light.sunDir) * 0.5 + 0.5);
  const hemiT = clamp01(n[1] * 0.5 + 0.5);

  const ambR = lerp(light.hemiGround[0], light.hemiSky[0], hemiT) / 255;
  const ambG = lerp(light.hemiGround[1], light.hemiSky[1], hemiT) / 255;
  const ambB = lerp(light.hemiGround[2], light.hemiSky[2], hemiT) / 255;

  const diffR = (light.sunColor[0] / 255) * (ndl * 0.85 + wrap * 0.15) * light.sunStrength;
  const diffG = (light.sunColor[1] / 255) * (ndl * 0.85 + wrap * 0.15) * light.sunStrength;
  const diffB = (light.sunColor[2] / 255) * (ndl * 0.85 + wrap * 0.15) * light.sunStrength;

  const j = 1 + tintJitter;
  const lit: RGB = [
    baseColor[0] * j * (ambR * light.hemiStrength + diffR) * exposure,
    baseColor[1] * j * (ambG * light.hemiStrength + diffG) * exposure,
    baseColor[2] * j * (ambB * light.hemiStrength + diffB) * exposure,
  ];

  // Crisp subtle specular ridge boost on very directly lit facets
  if (ndl > 0.72) {
    const boost = (ndl - 0.72) * 0.28;
    lit[0] = lerp(lit[0], light.sunColor[0], boost);
    lit[1] = lerp(lit[1], light.sunColor[1], boost);
    lit[2] = lerp(lit[2], light.sunColor[2], boost);
  }

  return lerpRgb(lit, light.fogColor, fogFactor);
}

function drawTri(
  ctx: CanvasRenderingContext2D,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  color: RGB,
  alpha = 1,
) {
  const fill = rgbStr(color, alpha);
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.lineTo(p1[0], p1[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  // Hairline stroke in same color prevents AA cracks between adjacent facets
  ctx.strokeStyle = fill;
  ctx.lineWidth = 0.65;
  ctx.stroke();
}

/**
 * Generates a 3D-sculpted vertical canyon cliff mesh and draws it flat-shaded.
 * The top edge follows `topProfile` and the bottom edge drops to `bottomY`.
 */
function drawFacetedCliffWall(
  ctx: CanvasRenderingContext2D,
  light: LightingParams,
  rng: () => number,
  topProfile: Array<[number, number]>, // [x, y] in canvas pixels
  bottomY: number,
  rows: number,
  depthBase: number,
  depthAmp: number,
  fogFactor: number,
  options?: {
    hasGrassCap?: boolean;
    grassDepthPx?: number;
    rockTone?: 'light' | 'mid' | 'dark';
    slopeRight?: number;
    exposure?: number;
    verticalBias?: number;
    flipDiagSeed?: number;
  },
) {
  const cols = topProfile.length;
  const hasGrassCap = options?.hasGrassCap ?? false;
  const grassDepthPx = options?.grassDepthPx ?? 24;
  const exposure = options?.exposure ?? 1.05;
  const baseRock =
    options?.rockTone === 'light'
      ? light.rockLight
      : options?.rockTone === 'dark'
        ? light.rockDark
        : light.rockMid;

  // Build vertex grid [row][col] with 3D z displacement for crisp rock facets
  const grid: Vec3[][] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const rowPts: Vec3[] = [];
    for (let c = 0; c < cols; c++) {
      const [tx, ty] = topProfile[c];
      const baseY = lerp(ty, bottomY, Math.pow(t, 0.92));
      const edgeFade = c === 0 || c === cols - 1 ? 0.35 : 1;
      const topFade = r === 0 ? 0.2 : 1;
      const jx = (c === 0 || c === cols - 1 ? 0 : (rng() - 0.5) * 26) * topFade;
      const jy = r === 0 || r === rows ? 0 : (rng() - 0.5) * ((bottomY - ty) / rows) * 0.48;
      // Ridge bulge & angular cliff fracture
      const ridge = Math.sin(c * 1.45 + r * 0.7) * depthAmp * 0.55;
      const crag = (rng() - 0.5) * depthAmp * 1.15;
      const z = depthBase + (ridge + crag) * edgeFade + (options?.slopeRight ?? 0) * c * 4 - t * 20;
      rowPts.push([tx + jx, baseY + jy, z]);
    }
    grid.push(rowPts);
  }

  const drawFacetPair = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, r: number, colIdx: number) => {
    const flip = ((r + colIdx + (options?.flipDiagSeed ?? 0)) & 1) === 0;
    const tris: [Vec3, Vec3, Vec3][] = flip
      ? [
          [a, b, d],
          [b, c, d],
        ]
      : [
          [a, b, c],
          [a, c, d],
        ];

    for (const [v0, v1, v2] of tris) {
      // Compute true 3D surface normal (invert Y because canvas Y points downward)
      const e1: Vec3 = [v1[0] - v0[0], -(v1[1] - v0[1]), v1[2] - v0[2]];
      const e2: Vec3 = [v2[0] - v0[0], -(v2[1] - v0[1]), v2[2] - v0[2]];
      let n = cross(e1, e2);
      // Ensure normal faces outward toward camera (+Z)
      if (n[2] < 0) n = [-n[0], -n[1], -n[2]];

      // Slight vertical crevice darkening near bottom of cliff
      const heightShade = 1 - (r / rows) * 0.14;
      const jitter = (rng() - 0.5) * 0.11;
      const strata = Math.sin(r * 1.9 + colIdx * 0.4) * 0.04;
      const isGrassSlope = hasGrassCap && r === 0 && n[1] > 0.36;

      let facetBase: RGB;
      if (isGrassSlope) {
        facetBase = lerpRgb(light.grassBase, light.grassHighlight, clamp01(n[1] * 0.7));
      } else {
        // Darken deep cracks facing away from sun
        const sunTest = dot(normalize(n), light.sunDir);
        const warmShift = clamp01(sunTest * 0.7 + 0.3);
        facetBase = lerpRgb(light.rockDark, baseRock, 0.35 + warmShift * 0.65);
        facetBase = [
          facetBase[0] * (heightShade + strata),
          facetBase[1] * (heightShade + strata * 0.8),
          facetBase[2] * (heightShade + strata * 0.5),
        ];
      }

      const shaded = shadeFacet(facetBase, n, light, fogFactor, jitter, exposure);
      drawTri(ctx, v0, v1, v2, shaded);
    }
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      drawFacetPair(grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c], r, c);
    }
  }

  // Optional crisp faceted olive-moss grass lip crowning the plateau cliff
  if (hasGrassCap) {
    for (let c = 0; c < cols - 1; c++) {
      const pL = grid[0][c];
      const pR = grid[0][c + 1];
      const midX = (pL[0] + pR[0]) * 0.5 + (rng() - 0.5) * 14;
      const midY = (pL[1] + pR[1]) * 0.5 + grassDepthPx * (0.48 + rng() * 0.58);
      const lipLeft: Vec3 = [pL[0], pL[1] + grassDepthPx * (0.28 + rng() * 0.35), pL[2] + 10];
      const lipRight: Vec3 = [pR[0], pR[1] + grassDepthPx * (0.28 + rng() * 0.35), pR[2] + 10];
      const lipMid: Vec3 = [midX, midY, (pL[2] + pR[2]) * 0.5 + 16];

      const colTop = shadeFacet(
        light.grassHighlight,
        [-0.2 + (rng() - 0.5) * 0.2, 0.92, 0.34],
        light,
        fogFactor,
        (rng() - 0.5) * 0.08,
        exposure,
      );
      const colLeft = shadeFacet(
        light.grassBase,
        [-0.38, 0.65, 0.65],
        light,
        fogFactor,
        (rng() - 0.5) * 0.09,
        exposure,
      );
      const colRight = shadeFacet(
        light.grassBase,
        [0.42, 0.52, 0.72],
        light,
        fogFactor,
        (rng() - 0.5) * 0.09,
        exposure * 0.94,
      );

      drawTri(ctx, pL, pR, lipMid, colTop);
      drawTri(ctx, pL, lipMid, lipLeft, colLeft);
      drawTri(ctx, pR, lipRight, lipMid, colRight);
    }
  }
}

/**
 * Draws a faceted grassy plateau surface receding slightly behind a cliff edge.
 */
function drawGrassPlateauSurface(
  ctx: CanvasRenderingContext2D,
  light: LightingParams,
  rng: () => number,
  frontPts: Array<[number, number]>,
  backPts: Array<[number, number]>,
  fogFactor: number,
  exposure = 1.08,
) {
  const n = Math.min(frontPts.length, backPts.length);
  for (let i = 0; i < n - 1; i++) {
    const f0: Vec3 = [frontPts[i][0], frontPts[i][1], 0];
    const f1: Vec3 = [frontPts[i + 1][0], frontPts[i + 1][1], 0];
    const b0: Vec3 = [backPts[i][0], backPts[i][1], -40];
    const b1: Vec3 = [backPts[i + 1][0], backPts[i + 1][1], -40];

    const cA = shadeFacet(
      lerpRgb(light.grassBase, light.grassHighlight, 0.62 + rng() * 0.25),
      [-0.18 + (rng() - 0.5) * 0.16, 0.94, 0.26],
      light,
      fogFactor,
      (rng() - 0.5) * 0.08,
      exposure,
    );
    const cB = shadeFacet(
      lerpRgb(light.grassBase, light.grassHighlight, 0.4 + rng() * 0.25),
      [0.14 + (rng() - 0.5) * 0.16, 0.9, 0.34],
      light,
      fogFactor,
      (rng() - 0.5) * 0.08,
      exposure,
    );
    drawTri(ctx, f0, f1, b1, cA);
    drawTri(ctx, f0, b1, b0, cB);
  }
}

/**
 * Draws a composite Three.js-style low-poly evergreen pine tree (trunk + 4–5 faceted cone tiers)
 * with optional cast shadow falling away from the sun.
 */
function drawLowPolyPine(
  ctx: CanvasRenderingContext2D,
  light: LightingParams,
  rng: () => number,
  baseX: number,
  baseY: number,
  height: number,
  fogFactor: number,
  castShadow = true,
  shadowDirX = 1,
) {
  const w = height * (0.31 + rng() * 0.07);
  const trunkW = Math.max(3, height * 0.068);
  const trunkH = height * 0.24;

  // Cast shadow on the mossy plateau grass
  if (castShadow) {
    ctx.save();
    ctx.fillStyle = light.shadowColor;
    ctx.globalAlpha = light.shadowAlpha * (1 - fogFactor * 0.72);
    ctx.beginPath();
    ctx.ellipse(
      baseX + shadowDirX * height * 0.28,
      baseY + 2,
      height * 0.34,
      Math.max(4, height * 0.075),
      shadowDirX * 0.08,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }

  // Faceted cylindrical-look trunk (lit left half + shadowed right half)
  const trunkL = shadeFacet(light.trunkColor, [-0.65, 0.1, 0.75], light, fogFactor, 0, 1.0);
  const trunkR = shadeFacet(light.trunkColor, [0.75, -0.05, 0.65], light, fogFactor, 0, 0.88);
  drawTri(
    ctx,
    [baseX - trunkW, baseY + 2, 0],
    [baseX + 0.5, baseY + 2, 4],
    [baseX - trunkW * 0.65, baseY - trunkH, 0],
    trunkL,
  );
  drawTri(
    ctx,
    [baseX + 0.5, baseY + 2, 4],
    [baseX - trunkW * 0.65, baseY - trunkH, 0],
    [baseX + 0.5, baseY - trunkH, 4],
    trunkR,
  );
  drawTri(
    ctx,
    [baseX + 0.5, baseY + 2, 4],
    [baseX + trunkW, baseY + 2, 0],
    [baseX + 0.5, baseY - trunkH, 4],
    trunkR,
  );
  drawTri(
    ctx,
    [baseX + trunkW, baseY + 2, 0],
    [baseX + 0.5, baseY - trunkH, 4],
    [baseX + trunkW * 0.65, baseY - trunkH, 0],
    trunkR,
  );

  // Overlapping faceted pine cone tiers (bottom to top)
  const tiers = height > 95 ? 5 : 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const tierBaseY = baseY - trunkH * 0.72 - t * (height * 0.58);
    const tierH = height * lerp(0.32, 0.25, t);
    const halfW = w * lerp(1.0, 0.42, t) * (0.94 + rng() * 0.12);
    const apexX = baseX + (rng() - 0.5) * 3.5;
    const apexY = tierBaseY - tierH;
    const skirtSag = tierH * 0.16;

    const pApex: Vec3 = [apexX, apexY, 0];
    const pFarL: Vec3 = [baseX - halfW, tierBaseY - skirtSag * 0.35, -10];
    const pMidL: Vec3 = [baseX - halfW * 0.4, tierBaseY + skirtSag * 0.85, 8];
    const pMidR: Vec3 = [baseX + halfW * 0.36, tierBaseY + skirtSag * 0.92, 9];
    const pFarR: Vec3 = [baseX + halfW, tierBaseY - skirtSag * 0.3, -10];

    const colFarL = shadeFacet(light.pineLight, [-0.82, 0.35, 0.45], light, fogFactor, (rng() - 0.5) * 0.08, 1.06);
    const colMidL = shadeFacet(light.pineMid, [-0.36, 0.42, 0.83], light, fogFactor, (rng() - 0.5) * 0.08, 1.05);
    const colMidR = shadeFacet(light.pineMid, [0.42, 0.35, 0.83], light, fogFactor, (rng() - 0.5) * 0.08, 0.95);
    const colFarR = shadeFacet(light.pineDark, [0.85, 0.25, 0.45], light, fogFactor, (rng() - 0.5) * 0.08, 0.86);

    // Subtle dark underside peek between tiers for strong 3D layering
    if (i < tiers - 1) {
      const under = lerpRgb(light.pineDark, light.fogColor, fogFactor * 0.85);
      drawTri(
        ctx,
        [baseX - halfW * 0.72, tierBaseY + skirtSag * 0.3, -4],
        [baseX + halfW * 0.72, tierBaseY + skirtSag * 0.3, -4],
        [baseX, tierBaseY + skirtSag * 1.15, -2],
        under,
        0.72,
      );
    }

    drawTri(ctx, pApex, pFarL, pMidL, colFarL);
    drawTri(ctx, pApex, pMidL, pMidR, colMidL);
    drawTri(ctx, pApex, pMidR, pFarR, colFarR);
    // Tiny shadow edge accent on inner-right ridge
    drawTri(
      ctx,
      pApex,
      [baseX + halfW * 0.14, tierBaseY + skirtSag * 0.96, 11],
      pMidR,
      colMidR,
      0.5,
    );
  }
}

/**
 * Draws faceted low-poly bush / shrub clusters.
 */
function drawLowPolyBush(
  ctx: CanvasRenderingContext2D,
  light: LightingParams,
  rng: () => number,
  cx: number,
  cy: number,
  radius: number,
  fogFactor: number,
) {
  const puffs = 3 + Math.floor(rng() * 3);
  for (let p = 0; p < puffs; p++) {
    const ox = (rng() - 0.5) * radius * 1.6;
    const oy = (rng() - 0.65) * radius * 0.55;
    const r = radius * (0.48 + rng() * 0.44);
    const center: Vec3 = [cx + ox, cy + oy, 6];
    const verts: Vec3[] = [];
    const sides = 6;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + rng() * 0.25;
      verts.push([cx + ox + Math.cos(a) * r, cy + oy + Math.sin(a) * r * 0.76, 0]);
    }
    for (let s = 0; s < sides; s++) {
      const v1 = verts[s];
      const v2 = verts[(s + 1) % sides];
      const mx = (v1[0] + v2[0]) * 0.5 - (cx + ox);
      const my = -((v1[1] + v2[1]) * 0.5 - (cy + oy));
      const base = lerpRgb(light.bushColor, light.grassHighlight, my > 0 ? 0.36 : 0.0);
      const col = shadeFacet(base, [mx / r, my / r, 0.72], light, fogFactor, (rng() - 0.5) * 0.14, 1.0);
      drawTri(ctx, center, v1, v2, col);
    }
  }
}

/**
 * Draws a crisp faceted low-poly boulder (for canyon rim / foreground grounding).
 */
function drawLowPolyBoulder(
  ctx: CanvasRenderingContext2D,
  light: LightingParams,
  rng: () => number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fogFactor: number,
) {
  const apex: Vec3 = [cx - rx * 0.12, cy - ry * 0.62, 18];
  const rim: Vec3[] = [
    [cx - rx, cy + ry * 0.25, 0],
    [cx - rx * 0.62, cy - ry * 0.36, 6],
    [cx + rx * 0.15, cy - ry * 0.45, 10],
    [cx + rx * 0.78, cy - ry * 0.16, 4],
    [cx + rx, cy + ry * 0.38, -2],
    [cx + rx * 0.2, cy + ry * 0.55, 8],
    [cx - rx * 0.58, cy + ry * 0.5, 4],
  ];
  const baseTone = lerpRgb(light.rockMid, light.rockLight, 0.55);
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i];
    const b = rim[(i + 1) % rim.length];
    const e1: Vec3 = [a[0] - apex[0], -(a[1] - apex[1]), a[2] - apex[2]];
    const e2: Vec3 = [b[0] - apex[0], -(b[1] - apex[1]), b[2] - apex[2]];
    let n = cross(e1, e2);
    if (n[2] < 0) n = [-n[0], -n[1], -n[2]];
    const col = shadeFacet(baseTone, n, light, fogFactor, (rng() - 0.5) * 0.08, 1.05);
    drawTri(ctx, apex, a, b, col);
  }
}

/**
 * Draws faceted low-poly clouds floating smoothly across the sky.
 */
function drawLowPolyCloud(
  ctx: CanvasRenderingContext2D,
  light: LightingParams,
  cx: number,
  cy: number,
  scale: number,
  alpha: number,
) {
  const w = 88 * scale;
  const h = 28 * scale;
  const pts: Record<string, Vec3> = {
    bl: [cx - w, cy + h * 0.35, 0],
    bm: [cx - w * 0.2, cy + h * 0.42, 6],
    br: [cx + w * 0.96, cy + h * 0.34, 0],
    ml: [cx - w * 0.62, cy - h * 0.38, 0],
    top: [cx - w * 0.08, cy - h * 0.92, 8],
    mr: [cx + w * 0.52, cy - h * 0.34, 0],
    mid: [cx + w * 0.05, cy - h * 0.08, 10],
  };

  drawTri(ctx, pts.bl, pts.ml, pts.mid, lerpRgb(light.cloudTop, light.cloudSide, 0.22), alpha);
  drawTri(ctx, pts.ml, pts.top, pts.mid, light.cloudTop, alpha);
  drawTri(ctx, pts.top, pts.mr, pts.mid, lerpRgb(light.cloudTop, light.cloudSide, 0.14), alpha);
  drawTri(ctx, pts.mr, pts.br, pts.mid, lerpRgb(light.cloudTop, light.cloudSide, 0.32), alpha);
  drawTri(ctx, pts.bl, pts.mid, pts.bm, lerpRgb(light.cloudSide, light.skyHorizon, 0.18), alpha);
  drawTri(ctx, pts.bm, pts.mid, pts.br, light.cloudSide, alpha);
}

/**
 * Renders a layered atmospheric fog mist gradient band across the canyon gorge.
 */
function drawMistBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  topY: number,
  bottomY: number,
  color: RGB,
  peakAlpha: number,
  peakStop = 0.58,
) {
  const grad = ctx.createLinearGradient(0, topY, 0, bottomY);
  grad.addColorStop(0, rgbStr(color, 0));
  grad.addColorStop(peakStop, rgbStr(color, peakAlpha));
  grad.addColorStop(1, rgbStr(color, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, topY, w, bottomY - topY);
}

/**
 * Generates a high-resolution procedural 2D CanvasTexture styled like a crisp
 * Three.js flat-shaded low-poly canyon & pine-forest landscape.
 */
export function createLowPolyCanyonTexture(
  mode: SceneryTimeMode,
  variant: SceneryRoomVariant,
  maxAniso = 4,
): THREE.CanvasTexture {
  const W = 1280;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const light = mode === 'day' ? DAY_LIGHTING : NIGHT_LIGHTING;
  const seed = variant === 'bedroom' ? 4219 : 8837;
  const rng = mulberry32(seed);

  // Subtle horizontal offset/mirror feel between bedroom and kitchen windows
  const mirror = variant === 'kitchen';
  ctx.save();
  if (mirror) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }

  // 1. Sky gradient (warm horizon haze in day / deep misty slate-indigo at night)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  skyGrad.addColorStop(0, rgbStr(light.skyTop));
  skyGrad.addColorStop(0.54, rgbStr(light.skyMid));
  skyGrad.addColorStop(1, rgbStr(light.skyHorizon));
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  if (mode === 'night') {
    // Subtle starfield + glowing faceted moon
    const starRng = mulberry32(seed + 101);
    for (let i = 0; i < 65; i++) {
      const sx = starRng() * W;
      const sy = starRng() * H * 0.42;
      const sr = 0.8 + starRng() * 1.9;
      ctx.fillStyle = `rgba(232, 240, 255, ${(0.35 + starRng() * 0.6).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    const mx = variant === 'bedroom' ? W * 0.62 : W * 0.44;
    const my = H * 0.22;
    const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 128);
    moonGlow.addColorStop(0, 'rgba(205, 226, 255, 0.55)');
    moonGlow.addColorStop(0.42, 'rgba(130, 168, 220, 0.16)');
    moonGlow.addColorStop(1, 'rgba(60, 88, 130, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, my, 128, 0, Math.PI * 2);
    ctx.fill();

    // Faceted low-poly moon disc
    const mr = 30;
    const center: Vec3 = [mx - 5, my - 4, 8];
    const mVerts: Vec3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      mVerts.push([mx + Math.cos(a) * mr, my + Math.sin(a) * mr, 0]);
    }
    for (let i = 0; i < 8; i++) {
      const shade = 0.88 + Math.sin(i * 1.7) * 0.1;
      drawTri(
        ctx,
        center,
        mVerts[i],
        mVerts[(i + 1) % 8],
        [232 * shade, 240 * shade, 255 * shade],
      );
    }

    drawLowPolyCloud(ctx, light, W * 0.34, H * 0.23, 0.88, 0.35);
    drawLowPolyCloud(ctx, light, W * 0.72, H * 0.28, 0.72, 0.28);
  } else {
    // Soft sun atmospheric glow & faceted low-poly clouds
    const sunX = W * 0.24;
    const sunY = H * 0.16;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 260);
    sunGlow.addColorStop(0, 'rgba(255, 248, 226, 0.62)');
    sunGlow.addColorStop(0.45, 'rgba(255, 236, 198, 0.2)');
    sunGlow.addColorStop(1, 'rgba(255, 236, 198, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 260, 0, Math.PI * 2);
    ctx.fill();

    drawLowPolyCloud(ctx, light, W * 0.48, H * 0.21, 1.05, 0.78);
    drawLowPolyCloud(ctx, light, W * 0.69, H * 0.27, 0.78, 0.62);
    drawLowPolyCloud(ctx, light, W * 0.86, H * 0.19, 0.68, 0.56);
  }

  // 2. Far misty canyon rim + pine treeline across horizon
  const farTop: Array<[number, number]> = [
    [0, H * 0.26],
    [W * 0.12, H * 0.24],
    [W * 0.24, H * 0.28],
    [W * 0.38, H * 0.27],
    [W * 0.52, H * 0.25],
    [W * 0.66, H * 0.29],
    [W * 0.8, H * 0.27],
    [W * 0.92, H * 0.25],
    [W, H * 0.28],
  ];
  // Distant hazy pine trees along horizon ridge
  for (let i = 0; i < 18; i++) {
    const px = W * (0.46 + i * 0.032) + (rng() - 0.5) * 14;
    const py = H * (0.26 + Math.sin(i * 0.6) * 0.015);
    drawLowPolyPine(ctx, light, rng, px, py + 12, 42 + rng() * 24, 0.74, false);
  }
  drawFacetedCliffWall(ctx, light, rng, farTop, H * 0.86, 4, 0, 26, 0.66, {
    rockTone: 'light',
    exposure: 1.0,
    flipDiagSeed: 1,
  });

  // 3. Upper mid-far canyon massif (cool taupe-sandstone behind center plateau)
  const midBackTop: Array<[number, number]> = [
    [W * 0.14, H * 0.14],
    [W * 0.28, H * 0.18],
    [W * 0.4, H * 0.12],
    [W * 0.5, H * 0.22],
    [W * 0.61, H * 0.3],
    [W * 0.73, H * 0.36],
    [W * 0.85, H * 0.33],
    [W, H * 0.38],
  ];
  drawFacetedCliffWall(ctx, light, rng, midBackTop, H * 0.96, 5, 25, 34, 0.48, {
    rockTone: 'light',
    exposure: 1.02,
    flipDiagSeed: 2,
  });

  // Misty canyon depth fog separating far gorge from midground plateau
  drawMistBand(ctx, W, H * 0.32, H * 0.88, light.fogColor, light.mistAlpha, 0.66);

  // 4. Midground Hero Mossy Plateau + Canyon Cliff Drop-off (Center focal point!)
  const platFront: Array<[number, number]> = [
    [W * 0.28, H * 0.59],
    [W * 0.38, H * 0.57],
    [W * 0.49, H * 0.56],
    [W * 0.59, H * 0.53],
    [W * 0.68, H * 0.52],
    [W * 0.76, H * 0.56],
    [W * 0.83, H * 0.62],
  ];
  const platBack: Array<[number, number]> = [
    [W * 0.28, H * 0.48],
    [W * 0.39, H * 0.46],
    [W * 0.5, H * 0.44],
    [W * 0.6, H * 0.42],
    [W * 0.69, H * 0.43],
    [W * 0.77, H * 0.48],
    [W * 0.84, H * 0.56],
  ];

  // Sheer sunlit sandstone cliff wall underneath the midground green plateau
  drawFacetedCliffWall(ctx, light, rng, platFront, H * 1.04, 5, 45, 38, 0.18, {
    hasGrassCap: true,
    grassDepthPx: 22,
    rockTone: 'light',
    exposure: 1.08,
    flipDiagSeed: 3,
  });
  // Lush olive-green faceted meadow top on the plateau
  drawGrassPlateauSurface(ctx, light, rng, platFront, platBack, 0.16, 1.1);

  // Iconic row of tiered low-poly evergreen pines casting soft shadows on the plateau
  const midPines: Array<[number, number, number]> = [
    [W * 0.37, H * 0.54, 118],
    [W * 0.44, H * 0.53, 134],
    [W * 0.52, H * 0.51, 144],
    [W * 0.57, H * 0.49, 122],
    [W * 0.62, H * 0.47, 132],
    [W * 0.67, H * 0.46, 108],
    [W * 0.72, H * 0.49, 92],
  ];
  for (const [px, py, ph] of midPines) {
    drawLowPolyPine(ctx, light, rng, px, py, ph, 0.16, true, mode === 'day' ? 1 : -1);
  }
  drawLowPolyBush(ctx, light, rng, W * 0.42, H * 0.56, 16, 0.16);
  drawLowPolyBush(ctx, light, rng, W * 0.69, H * 0.49, 14, 0.18);

  // Gentle depth mist licking the gorge floor right between midground and foreground cliffs
  drawMistBand(ctx, W, H * 0.52, H * 0.98, light.fogColor, light.mistAlpha * 0.58, 0.74);

  // 5. Left Monumental Foreground Sandstone Canyon Cliff (Warm golden-tan facets!)
  const leftCliffTop: Array<[number, number]> = [
    [-20, H * 0.08],
    [W * 0.1, H * 0.12],
    [W * 0.18, H * 0.2],
    [W * 0.26, H * 0.18],
    [W * 0.32, H * 0.28],
    [W * 0.36, H * 0.46],
    [W * 0.4, H * 0.66],
    [W * 0.45, H * 0.85],
    [W * 0.48, H * 1.02],
  ];
  drawFacetedCliffWall(ctx, light, rng, leftCliffTop, H * 1.06, 6, 85, 48, 0.04, {
    hasGrassCap: true,
    grassDepthPx: 18,
    rockTone: 'light',
    slopeRight: -1.4,
    exposure: 1.12,
    flipDiagSeed: 4,
  });

  // Dramatic upper-left shoulder ledge cap with small pine & bush accent
  const leftShoulder: Array<[number, number]> = [
    [W * 0.14, H * 0.19],
    [W * 0.22, H * 0.17],
    [W * 0.29, H * 0.23],
  ];
  drawGrassPlateauSurface(
    ctx,
    light,
    rng,
    leftShoulder,
    [
      [W * 0.14, H * 0.14],
      [W * 0.22, H * 0.12],
      [W * 0.29, H * 0.17],
    ],
    0.05,
    1.12,
  );
  drawLowPolyPine(ctx, light, rng, W * 0.22, H * 0.19, 86, 0.06, true, mode === 'day' ? 1 : -1);
  drawLowPolyBush(ctx, light, rng, W * 0.19, H * 0.2, 16, 0.06);

  // 6. Right Foreground Cliff Promontory + Lush Evergreen Pines & Shrubs
  const rightCliffFront: Array<[number, number]> = [
    [W * 0.72, H * 0.54],
    [W * 0.79, H * 0.48],
    [W * 0.87, H * 0.46],
    [W * 0.95, H * 0.44],
    [W + 20, H * 0.42],
  ];
  const rightCliffBack: Array<[number, number]> = [
    [W * 0.74, H * 0.45],
    [W * 0.81, H * 0.39],
    [W * 0.88, H * 0.38],
    [W * 0.96, H * 0.36],
    [W + 20, H * 0.35],
  ];
  drawFacetedCliffWall(ctx, light, rng, rightCliffFront, H * 1.06, 5, 92, 42, 0.02, {
    hasGrassCap: true,
    grassDepthPx: 26,
    rockTone: 'mid',
    exposure: 0.96,
    flipDiagSeed: 5,
  });
  drawGrassPlateauSurface(ctx, light, rng, rightCliffFront, rightCliffBack, 0.03, 1.06);

  // Hero foreground right pines & bushes
  drawLowPolyPine(ctx, light, rng, W * 0.81, H * 0.44, 152, 0.02, true, mode === 'day' ? 1 : -1);
  drawLowPolyPine(ctx, light, rng, W * 0.88, H * 0.42, 182, 0.02, true, mode === 'day' ? 1 : -1);
  drawLowPolyPine(ctx, light, rng, W * 0.95, H * 0.41, 162, 0.02, true, mode === 'day' ? 1 : -1);
  drawLowPolyBush(ctx, light, rng, W * 0.84, H * 0.46, 26, 0.02);
  drawLowPolyBush(ctx, light, rng, W * 0.91, H * 0.44, 30, 0.02);

  // 7. Foreground Low-Poly Grounded Boulders framing bottom edges
  drawLowPolyBoulder(ctx, light, rng, W * 0.19, H * 0.9, 92, 54, 0.03);
  drawLowPolyBoulder(ctx, light, rng, W * 0.31, H * 0.94, 58, 36, 0.04);

  // Subtle vignette along extreme outer top/bottom so lighting inside the window pops
  const edgeVig = ctx.createLinearGradient(0, 0, 0, H);
  edgeVig.addColorStop(0, mode === 'day' ? 'rgba(255,252,244,0.06)' : 'rgba(8,14,28,0.18)');
  edgeVig.addColorStop(0.5, 'rgba(0,0,0,0)');
  edgeVig.addColorStop(1, mode === 'day' ? 'rgba(42,30,18,0.18)' : 'rgba(8,12,24,0.32)');
  ctx.fillStyle = edgeVig;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
