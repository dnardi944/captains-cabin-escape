import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/**
 * Deterministic value noise helper for rich procedural organic wood, metal, and leather textures.
 */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += smoothNoise(x * freq, y * freq) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB Normal Map using Sobel gradients.
 */
export function heightCanvasToNormalTexture(heightCanvas, strength = 2.4, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = makeCanvas(w, h);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Shared PBR texture library applied to Blender .glb materials so wood, brass, iron,
 * and leather show realistic grain, brushed patina, hammered pores, and roughness variation.
 */
let cachedPropPBR = null;
export function getPropPBRMaps() {
  if (cachedPropPBR) return cachedPropPBR;

  // 1. Fine Wood Grain (for Mahogany & Oak Blender meshes)
  const wSize = 512;
  const wColor = makeCanvas(wSize, wSize);
  const wHeight = makeCanvas(wSize, wSize);
  const wRough = makeCanvas(wSize, wSize);
  const wcc = wColor.getContext('2d');
  const whc = wHeight.getContext('2d');
  const wrc = wRough.getContext('2d');

  const wcImg = wcc.createImageData(wSize, wSize);
  const whImg = whc.createImageData(wSize, wSize);
  const wrImg = wrc.createImageData(wSize, wSize);

  for (let y = 0; y < wSize; y++) {
    for (let x = 0; x < wSize; x++) {
      const nx = x / wSize;
      const ny = y / wSize;
      const warp = fbm(nx * 5, ny * 14, 3) * 0.45;
      const ring = Math.sin((nx * 24 + warp * 8) * Math.PI) * 0.5 + 0.5;
      const fine = fbm(nx * 42, ny * 6, 3);
      const grain = ring * 0.55 + fine * 0.45;

      // Neutral-warm multiplicative albedo (tints cleanly with material base color!)
      const cVal = Math.round(165 + grain * 82);
      const hVal = Math.round(90 + grain * 135);
      const rVal = Math.round(145 + (1 - grain) * 75);

      const idx = (y * wSize + x) * 4;
      wcImg.data[idx] = Math.min(255, cVal + 8);
      wcImg.data[idx + 1] = cVal;
      wcImg.data[idx + 2] = Math.max(0, cVal - 12);
      wcImg.data[idx + 3] = 255;

      whImg.data[idx] = whImg.data[idx + 1] = whImg.data[idx + 2] = hVal;
      whImg.data[idx + 3] = 255;

      wrImg.data[idx] = wrImg.data[idx + 1] = wrImg.data[idx + 2] = rVal;
      wrImg.data[idx + 3] = 255;
    }
  }
  wcc.putImageData(wcImg, 0, 0);
  whc.putImageData(whImg, 0, 0);
  wrc.putImageData(wrImg, 0, 0);

  const woodMap = new THREE.CanvasTexture(wColor);
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.colorSpace = THREE.SRGBColorSpace;
  const woodNormal = heightCanvasToNormalTexture(wHeight, 1.8);
  const woodRough = new THREE.CanvasTexture(wRough);
  woodRough.wrapS = woodRough.wrapT = THREE.RepeatWrapping;

  // 2. Brushed & Tarnished Antique Brass
  const mSize = 512;
  const mHeight = makeCanvas(mSize, mSize);
  const mRough = makeCanvas(mSize, mSize);
  const mhc = mHeight.getContext('2d');
  const mrc = mRough.getContext('2d');
  const mhImg = mhc.createImageData(mSize, mSize);
  const mrImg = mrc.createImageData(mSize, mSize);

  for (let y = 0; y < mSize; y++) {
    for (let x = 0; x < mSize; x++) {
      const nx = x / mSize;
      const ny = y / mSize;
      const brush = fbm(nx * 4, ny * 60, 3);
      const patina = fbm(nx * 10, ny * 10, 4);
      const hVal = Math.round(115 + brush * 55 + patina * 40);
      const rVal = Math.round(62 + patina * 110 + (1 - brush) * 35);
      const idx = (y * mSize + x) * 4;
      mhImg.data[idx] = mhImg.data[idx + 1] = mhImg.data[idx + 2] = hVal;
      mhImg.data[idx + 3] = 255;
      mrImg.data[idx] = mrImg.data[idx + 1] = mrImg.data[idx + 2] = rVal;
      mrImg.data[idx + 3] = 255;
    }
  }
  mhc.putImageData(mhImg, 0, 0);
  mrc.putImageData(mrImg, 0, 0);

  const brassNormal = heightCanvasToNormalTexture(mHeight, 1.4);
  const brassRough = new THREE.CanvasTexture(mRough);
  brassRough.wrapS = brassRough.wrapT = THREE.RepeatWrapping;

  // 3. Hammered Wrought Iron
  const iSize = 256;
  const iHeight = makeCanvas(iSize, iSize);
  const iRough = makeCanvas(iSize, iSize);
  const ihc = iHeight.getContext('2d');
  const irc = iRough.getContext('2d');
  const ihImg = ihc.createImageData(iSize, iSize);
  const irImg = irc.createImageData(iSize, iSize);
  for (let y = 0; y < iSize; y++) {
    for (let x = 0; x < iSize; x++) {
      const n = fbm((x / iSize) * 18, (y / iSize) * 18, 4);
      const pit = fbm((x / iSize) * 48, (y / iSize) * 48, 2);
      const hVal = Math.round(70 + n * 120 + pit * 45);
      const rVal = Math.round(110 + (1 - n) * 95);
      const idx = (y * iSize + x) * 4;
      ihImg.data[idx] = ihImg.data[idx + 1] = ihImg.data[idx + 2] = hVal;
      ihImg.data[idx + 3] = 255;
      irImg.data[idx] = irImg.data[idx + 1] = irImg.data[idx + 2] = rVal;
      irImg.data[idx + 3] = 255;
    }
  }
  ihc.putImageData(ihImg, 0, 0);
  irc.putImageData(irImg, 0, 0);
  const ironNormal = heightCanvasToNormalTexture(iHeight, 2.8);
  const ironRough = new THREE.CanvasTexture(iRough);
  ironRough.wrapS = ironRough.wrapT = THREE.RepeatWrapping;

  // 4. Pebbled Victorian Leather (Desk Blotter, Armchair Cushion, Book Spines)
  const lSize = 256;
  const lHeight = makeCanvas(lSize, lSize);
  const lRough = makeCanvas(lSize, lSize);
  const lhc = lHeight.getContext('2d');
  const lrc = lRough.getContext('2d');
  const lhImg = lhc.createImageData(lSize, lSize);
  const lrImg = lrc.createImageData(lSize, lSize);
  for (let y = 0; y < lSize; y++) {
    for (let x = 0; x < lSize; x++) {
      const pebble = fbm((x / lSize) * 40, (y / lSize) * 40, 3);
      const crease = fbm((x / lSize) * 7, (y / lSize) * 7, 3);
      const hVal = Math.round(80 + pebble * 130);
      const rVal = Math.round(120 + crease * 80);
      const idx = (y * lSize + x) * 4;
      lhImg.data[idx] = lhImg.data[idx + 1] = lhImg.data[idx + 2] = hVal;
      lhImg.data[idx + 3] = 255;
      lrImg.data[idx] = lrImg.data[idx + 1] = lrImg.data[idx + 2] = rVal;
      lrImg.data[idx + 3] = 255;
    }
  }
  lhc.putImageData(lhImg, 0, 0);
  lrc.putImageData(lrImg, 0, 0);
  const leatherNormal = heightCanvasToNormalTexture(lHeight, 2.2);
  const leatherRough = new THREE.CanvasTexture(lRough);
  leatherRough.wrapS = leatherRough.wrapT = THREE.RepeatWrapping;

  cachedPropPBR = {
    wood: { map: woodMap, normalMap: woodNormal, roughnessMap: woodRough },
    brass: { normalMap: brassNormal, roughnessMap: brassRough },
    iron: { normalMap: ironNormal, roughnessMap: ironRough },
    leather: { normalMap: leatherNormal, roughnessMap: leatherRough }
  };
  return cachedPropPBR;
}

/**
 * 1024px Weathered 1800s ship deck oak planks (Albedo + True Normal + Roughness).
 */
export function createWoodPlankTextures(baseColor = '#4a2e1a', darkColor = '#180d06', plankCount = 8) {
  const size = 1024;
  const colorCanvas = makeCanvas(size, size);
  const ctx = colorCanvas.getContext('2d');
  const heightCanvas = makeCanvas(size, size);
  const hctx = heightCanvas.getContext('2d');
  const roughCanvas = makeCanvas(size, size);
  const rctx = roughCanvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#9a9a9a';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, size, size);

  const plankH = size / plankCount;

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    const shade = (hash2(i, 3.1) - 0.5) * 30;
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, y, size, plankH);
    ctx.fillStyle = shade > 0 ? `rgba(255,214,165,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
    ctx.fillRect(0, y, size, plankH);

    // Subtle sheen variation per plank
    const rShade = Math.round(140 + hash2(i, 9.4) * 55);
    rctx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
    rctx.fillRect(0, y, size, plankH);

    // Rich flowing oak grain fibers & occasional knots
    for (let g = 0; g < 64; g++) {
      const gy = y + hash2(i * 19, g * 3.7) * plankH;
      const isDark = hash2(g, i) > 0.38;
      ctx.strokeStyle = isDark ? 'rgba(18,8,3,0.22)' : 'rgba(195,142,84,0.12)';
      ctx.lineWidth = 1.2 + hash2(g * 2, i) * 2.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      const wave1 = (hash2(g, i + 1) - 0.5) * 12;
      const wave2 = (hash2(g + 7, i) - 0.5) * 12;
      ctx.bezierCurveTo(size * 0.33, gy + wave1, size * 0.66, gy + wave2, size, gy);
      ctx.stroke();

      hctx.strokeStyle = isDark ? 'rgba(70,70,70,0.45)' : 'rgba(185,185,185,0.35)';
      hctx.lineWidth = 1.5;
      hctx.beginPath();
      hctx.moveTo(0, gy);
      hctx.bezierCurveTo(size * 0.33, gy + wave1, size * 0.66, gy + wave2, size, gy);
      hctx.stroke();
    }

    // Occasional wood knot
    if (i % 2 === 0) {
      const kx = ((i * 289 + 190) % (size - 160)) + 80;
      const ky = y + plankH * (0.35 + (i % 3) * 0.15);
      const kGrad = ctx.createRadialGradient(kx, ky, 2, kx, ky, 18);
      kGrad.addColorStop(0, 'rgba(20,10,4,0.65)');
      kGrad.addColorStop(0.6, 'rgba(40,20,8,0.25)');
      kGrad.addColorStop(1, 'rgba(40,20,8,0)');
      ctx.fillStyle = kGrad;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 22, 9, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Deep pitch-caulked horizontal deck seam
    ctx.fillStyle = darkColor;
    ctx.fillRect(0, y, size, 6);
    hctx.fillStyle = '#0e0e0e';
    hctx.fillRect(0, y, size, 8);
    rctx.fillStyle = '#f2f2f2';
    rctx.fillRect(0, y, size, 8);

    // Bevel highlight right below seam
    ctx.fillStyle = 'rgba(210,152,92,0.12)';
    ctx.fillRect(0, y + 6, size, 3);
    hctx.fillStyle = '#d4d4d4';
    hctx.fillRect(0, y + 8, size, 3);

    // Staggered vertical plank butt joint + recessed treenail pegs
    const jointX = ((i * 347 + 180) % (size - 160)) + 80;
    ctx.fillStyle = darkColor;
    ctx.fillRect(jointX, y, 5, plankH);
    hctx.fillStyle = '#101010';
    hctx.fillRect(jointX, y, 6, plankH);

    [jointX - 18, jointX + 22].forEach((nx) => {
      [y + plankH * 0.28, y + plankH * 0.72].forEach((ny) => {
        ctx.fillStyle = '#1a0e06';
        ctx.beginPath();
        ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
        ctx.fill();
        hctx.fillStyle = '#202020';
        hctx.beginPath();
        hctx.arc(nx, ny, 5, 0, Math.PI * 2);
        hctx.fill();
      });
    });
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = heightCanvasToNormalTexture(heightCanvas, 3.0);
  normalMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, normalMap, roughnessMap };
}

/**
 * 1024px Rich 1800s Mahogany Wainscoted Wall Paneling (Albedo + Normal + Roughness).
 */
export function createWallPanelTextures() {
  const size = 1024;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const h = makeCanvas(size, size);
  const hctx = h.getContext('2d');
  const r = makeCanvas(size, size);
  const rctx = r.getContext('2d');

  // Deep warm mahogany base
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#30190e');
  bg.addColorStop(0.5, '#432414');
  bg.addColorStop(1, '#28140a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#868686';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#a8a8a8';
  rctx.fillRect(0, 0, size, size);

  // Vertical wood grain
  for (let i = 0; i < 380; i++) {
    const x = hash2(i, 1.3) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(18,7,3,0.18)' : 'rgba(180,108,58,0.09)';
    ctx.lineWidth = 1.5 + hash2(i, 4.7) * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (hash2(i, 8.2) - 0.5) * 10, size);
    ctx.stroke();

    hctx.strokeStyle = i % 2 === 0 ? 'rgba(110,110,110,0.28)' : 'rgba(155,155,155,0.22)';
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.lineTo(x, size);
    hctx.stroke();
  }

  // Carved horizontal chair rail molding
  ctx.fillStyle = '#221008';
  ctx.fillRect(0, 520, size, 36);
  ctx.fillStyle = '#6d4124';
  ctx.fillRect(0, 524, size, 8);
  ctx.fillStyle = '#160a05';
  ctx.fillRect(0, 550, size, 8);
  hctx.fillStyle = '#ececec';
  hctx.fillRect(0, 522, size, 30);
  rctx.fillStyle = '#707070';
  rctx.fillRect(0, 522, size, 30);

  // Crown & Base molding bands
  ctx.fillStyle = '#221008';
  ctx.fillRect(0, 0, size, 32);
  ctx.fillRect(0, size - 40, size, 40);
  hctx.fillStyle = '#dcdcdc';
  hctx.fillRect(0, 0, size, 28);
  hctx.fillRect(0, size - 36, size, 36);

  // Raised Victorian Wainscoting Panels with double mitered bevels
  const panels = [
    [52, 68, 412, 414],
    [560, 68, 412, 414],
    [52, 594, 412, 356],
    [560, 594, 412, 356]
  ];

  panels.forEach(([x, y, w, ph]) => {
    // Outer shadow groove
    ctx.strokeStyle = '#150904';
    ctx.lineWidth = 14;
    ctx.strokeRect(x, y, w, ph);
    hctx.strokeStyle = '#181818';
    hctx.lineWidth = 16;
    hctx.strokeRect(x, y, w, ph);

    // Raised molding ridge
    ctx.strokeStyle = '#6b3e22';
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 12, y + 12, w - 24, ph - 24);
    hctx.strokeStyle = '#e0e0e0';
    hctx.lineWidth = 10;
    hctx.strokeRect(x + 12, y + 12, w - 24, ph - 24);

    // Inner recessed bevel field
    const pGrad = ctx.createLinearGradient(x, y, x + w, y + ph);
    pGrad.addColorStop(0, 'rgba(255,190,130,0.06)');
    pGrad.addColorStop(1, 'rgba(10,4,1,0.22)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(x + 22, y + 22, w - 44, ph - 44);
    hctx.fillStyle = '#b4b4b4';
    hctx.fillRect(x + 24, y + 24, w - 48, ph - 48);
    rctx.fillStyle = '#808080';
    rctx.fillRect(x + 24, y + 24, w - 48, ph - 48);

    // Subtle brass pin-stripe trim inside upper panels
    if (y < 500) {
      ctx.strokeStyle = 'rgba(204, 156, 68, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 30, y + 30, w - 60, ph - 60);
    }
  });

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = heightCanvasToNormalTexture(h, 3.2);
  normalMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, normalMap, roughnessMap };
}

/**
 * Ornate 1847 Persian / Victorian ship cabin rug texture + subtle weave bump.
 */
export function createRugTexture() {
  const w = 1024;
  const h = 768;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Deep worn crimson field
  const grad = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 540);
  grad.addColorStop(0, '#722019');
  grad.addColorStop(1, '#44110e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Outer fringe + multi-layered gold & Prussian blue borders
  ctx.strokeStyle = '#c89b44';
  ctx.lineWidth = 24;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  ctx.strokeStyle = '#142336';
  ctx.lineWidth = 34;
  ctx.strokeRect(68, 68, w - 136, h - 136);

  // Geometric gold border motifs
  ctx.fillStyle = '#d8b062';
  for (let x = 86; x < w - 86; x += 42) {
    ctx.fillRect(x, 62, 16, 12);
    ctx.fillRect(x, h - 74, 16, 12);
  }
  for (let y = 86; y < h - 86; y += 42) {
    ctx.fillRect(62, y, 12, 16);
    ctx.fillRect(w - 74, y, 12, 16);
  }

  ctx.strokeStyle = '#e0bc70';
  ctx.lineWidth = 6;
  ctx.strokeRect(102, 102, w - 204, h - 204);

  // Corner floral triangles
  ctx.fillStyle = '#182b42';
  [
    [106, 106, 1, 1],
    [w - 106, 106, -1, 1],
    [106, h - 106, 1, -1],
    [w - 106, h - 106, -1, -1]
  ].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * 120, cy);
    ctx.lineTo(cx, cy + dy * 120);
    ctx.closePath();
    ctx.fill();
  });

  // Central octagonal medallion
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = '#16273d';
  ctx.beginPath();
  ctx.moveTo(0, -175);
  ctx.lineTo(245, 0);
  ctx.lineTo(0, 175);
  ctx.lineTo(-245, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#dfba6e';
  ctx.lineWidth = 9;
  ctx.stroke();

  ctx.fillStyle = '#7e251c';
  ctx.beginPath();
  ctx.moveTo(0, -98);
  ctx.lineTo(140, 0);
  ctx.lineTo(0, 98);
  ctx.lineTo(-140, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#dfba6e';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Woven carpet grain
  for (let i = 0; i < 12000; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,190,0.045)' : 'rgba(0,0,0,0.075)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * High-res Aged 1847 Nautical Sea Chart texture for the Chart Table.
 */
export function createSeaChartTexture() {
  const w = 1024;
  const h = 768;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 80, w * 0.5, h * 0.5, 620);
  grad.addColorStop(0, '#f0e0bc');
  grad.addColorStop(0.7, '#d5ba85');
  grad.addColorStop(1, '#aa8751');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment blotches
  for (let i = 0; i < 24; i++) {
    const px = hash2(i, 2.2) * w;
    const py = hash2(i, 5.7) * h;
    const pr = 40 + hash2(i, 9.1) * 90;
    const stain = ctx.createRadialGradient(px, py, 4, px, py, pr);
    stain.addColorStop(0, 'rgba(110,72,30,0.12)');
    stain.addColorStop(1, 'rgba(110,72,30,0)');
    ctx.fillStyle = stain;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rhumb lines & navigation grid
  ctx.strokeStyle = 'rgba(72, 47, 22, 0.24)';
  ctx.lineWidth = 1.5;
  for (let x = 64; x < w; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x, h - 32);
    ctx.stroke();
  }
  for (let y = 64; y < h; y += 96) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(w - 32, y);
    ctx.stroke();
  }

  // Double border with degree ticks
  ctx.strokeStyle = '#3c2310';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, w - 48, h - 48);
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, w - 76, h - 76);

  // Ornate 16-point Compass Rose
  const cx = 220;
  const cy = 540;
  ctx.strokeStyle = '#4e2e14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 72, 0, Math.PI * 2);
  ctx.stroke();
  for (let a = 0; a < 16; a++) {
    const ang = (a * Math.PI) / 8;
    const len = a % 2 === 0 ? 88 : 58;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Inked Four Isles & Crimson Voyage Route
  ctx.fillStyle = 'rgba(130, 96, 52, 0.45)';
  ctx.strokeStyle = '#3d220e';
  ctx.lineWidth = 3;
  const islands = [
    [250, 210, 68, 44],
    [495, 310, 82, 50],
    [710, 220, 74, 46],
    [780, 525, 86, 54]
  ];
  islands.forEach(([ix, iy, rx, ry], idx) => {
    ctx.beginPath();
    ctx.ellipse(ix, iy, rx, ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5c1c14';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText(['I', 'II', 'III', 'IV'][idx], ix - 10, iy + 10);
    ctx.fillStyle = 'rgba(130, 96, 52, 0.45)';
  });

  ctx.setLineDash([12, 9]);
  ctx.strokeStyle = '#7e2217';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(250, 210);
  ctx.quadraticCurveTo(380, 175, 495, 310);
  ctx.quadraticCurveTo(600, 340, 710, 220);
  ctx.quadraticCurveTo(815, 360, 780, 525);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Open Captain's Logbook page texture.
 */
export function createLogbookTexture() {
  const c = makeCanvas(512, 384);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ebd9b2';
  ctx.fillRect(0, 0, 512, 384);

  const gutter = ctx.createLinearGradient(232, 0, 280, 0);
  gutter.addColorStop(0, 'rgba(0,0,0,0)');
  gutter.addColorStop(0.5, 'rgba(55,32,12,0.52)');
  gutter.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(232, 0, 48, 384);

  // Crimson header line
  ctx.strokeStyle = 'rgba(128, 34, 22, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 46);
  ctx.lineTo(212, 46);
  ctx.moveTo(290, 46);
  ctx.lineTo(476, 46);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(52, 30, 14, 0.65)';
  ctx.lineWidth = 2.5;
  for (let side = 0; side < 2; side++) {
    const startX = side === 0 ? 34 : 292;
    for (let y = 72; y < 344; y += 22) {
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + 140 + hash2(y, side) * 44, y + (hash2(side, y) - 0.5) * 4);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Painterly 1800s oil painting of HMS Meridian under moonlit storm clouds.
 */
export function createShipPaintingTexture() {
  const c = makeCanvas(768, 512);
  const ctx = c.getContext('2d');

  const sky = ctx.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, '#0a1420');
  sky.addColorStop(0.55, '#1d3245');
  sky.addColorStop(1, '#4c5e61');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 768, 335);

  // Soft moon & halo
  const moonGlow = ctx.createRadialGradient(580, 112, 16, 580, 112, 170);
  moonGlow.addColorStop(0, 'rgba(255, 246, 215, 0.95)');
  moonGlow.addColorStop(0.25, 'rgba(220, 232, 245, 0.35)');
  moonGlow.addColorStop(1, 'rgba(20, 35, 55, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, 768, 335);

  // Billowing storm clouds
  for (let i = 0; i < 16; i++) {
    const cx = hash2(i, 3.3) * 768;
    const cy = 60 + hash2(i, 7.1) * 180;
    const r = 60 + hash2(i, 1.9) * 85;
    const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
    cg.addColorStop(0, 'rgba(18, 28, 40, 0.55)');
    cg.addColorStop(1, 'rgba(18, 28, 40, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling sea with moonlight shimmer
  const sea = ctx.createLinearGradient(0, 325, 0, 512);
  sea.addColorStop(0, '#182f40');
  sea.addColorStop(1, '#070f17');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 325, 768, 187);

  for (let y = 335; y < 500; y += 9) {
    const spread = (y - 325) * 0.65;
    ctx.fillStyle = 'rgba(235, 232, 200, 0.28)';
    ctx.fillRect(580 - spread * 0.5 + (hash2(y, 2) - 0.5) * 30, y, 22 + spread * 0.6, 3);
  }

  // Tall ship silhouette (HMS Meridian)
  ctx.fillStyle = '#100b08';
  ctx.beginPath();
  ctx.moveTo(220, 355);
  ctx.lineTo(490, 355);
  ctx.lineTo(458, 405);
  ctx.lineTo(250, 405);
  ctx.closePath();
  ctx.fill();

  // Warm stern cabin glow on the painted ship!
  ctx.fillStyle = '#ffbe5c';
  ctx.fillRect(452, 362, 18, 12);

  // Masts, rigging & billowing moonlit sails
  ctx.strokeStyle = '#140f0c';
  ctx.lineWidth = 6;
  [298, 364, 428].forEach((mx, i) => {
    const topY = i === 1 ? 102 : 142;
    ctx.beginPath();
    ctx.moveTo(mx, 360);
    ctx.lineTo(mx, topY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(225, 214, 186, 0.84)';
    [0, 68].forEach((offY, sIdx) => {
      const wSail = sIdx === 0 ? 28 : 38;
      ctx.beginPath();
      ctx.moveTo(mx - wSail, topY + 26 + offY);
      ctx.quadraticCurveTo(mx + wSail * 1.15, topY + 55 + offY, mx - wSail * 0.85, topY + 86 + offY);
      ctx.lineTo(mx + wSail * 0.9, topY + 86 + offY);
      ctx.quadraticCurveTo(mx + wSail * 1.4, topY + 55 + offY, mx + wSail, topY + 26 + offY);
      ctx.closePath();
      ctx.fill();
    });
  });

  // Vintage museum oil varnish crackle tint
  ctx.fillStyle = 'rgba(85, 52, 18, 0.16)';
  ctx.fillRect(0, 0, 768, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Vintage antique globe map texture.
 */
export function createGlobeTexture() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#c6ab78');
  grad.addColorStop(0.5, '#b6945d');
  grad.addColorStop(1, '#c6ab78');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Graticule grid & Equator
  ctx.strokeStyle = 'rgba(65, 42, 18, 0.34)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x < 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(135, 34, 20, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(1024, 256);
  ctx.stroke();

  // Vintage sepia continents with inked coastlines
  ctx.fillStyle = '#7b552b';
  ctx.strokeStyle = '#3b230d';
  ctx.lineWidth = 2.5;
  const blobs = [
    [220, 175, 96, 62],
    [300, 330, 58, 86],
    [530, 168, 122, 68],
    [590, 304, 68, 88],
    [790, 212, 114, 70],
    [840, 376, 56, 40]
  ];
  blobs.forEach(([x, y, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Soft warm radial glow sprite for oil lanterns, wall sconces, and lighthouse beacon.
 */
export function createGlowSpriteTexture(innerColor = '#fff2c2', midColor = '#ff9d38') {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.28, midColor);
  g.addColorStop(0.65, 'rgba(255, 130, 30, 0.16)');
  g.addColorStop(1, 'rgba(255, 100, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Moonlit Atlantic stormy sky dome texture visible beyond the stern gallery windows.
 */
export function createStormSkyTexture() {
  const w = 1024;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#040912');
  grad.addColorStop(0.45, '#0b192b');
  grad.addColorStop(0.72, '#162c42');
  grad.addColorStop(1, '#07111c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars high in gaps
  for (let i = 0; i < 140; i++) {
    const sx = hash2(i, 1.1) * w;
    const sy = hash2(i, 2.7) * (h * 0.45);
    const alpha = 0.2 + hash2(i, 4.9) * 0.65;
    ctx.fillStyle = `rgba(220,235,255,${alpha})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Rolling moonlit cloud banks
  for (let i = 0; i < 48; i++) {
    const cx = hash2(i, 5.2) * w;
    const cy = h * 0.2 + hash2(i, 8.3) * (h * 0.48);
    const rx = 80 + hash2(i, 3.1) * 160;
    const ry = 28 + hash2(i, 6.4) * 56;
    const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, rx);
    cg.addColorStop(0, i % 3 === 0 ? 'rgba(65, 96, 128, 0.28)' : 'rgba(10, 18, 28, 0.55)');
    cg.addColorStop(1, 'rgba(10, 18, 28, 0)');
    ctx.fillStyle = cg;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
