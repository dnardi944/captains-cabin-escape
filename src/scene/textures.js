import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/**
 * Weathered 1800s ship deck oak planks (color + bump).
 */
export function createWoodPlankTextures(baseColor = '#4c301c', darkColor = '#2a180c', plankCount = 8) {
  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = makeCanvas(size, size);
  const bctx = bumpCanvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const plankH = size / plankCount;

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    // Slight hue/brightness variance per plank
    const shade = (Math.random() - 0.5) * 18;
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, y, size, plankH);
    ctx.fillStyle = shade > 0 ? `rgba(255,220,170,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
    ctx.fillRect(0, y, size, plankH);

    // Fine wood grain fibers
    for (let g = 0; g < 26; g++) {
      const gy = y + Math.random() * plankH;
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(20,10,4,0.16)' : 'rgba(180,128,74,0.09)';
      ctx.lineWidth = 1 + Math.random() * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        size * 0.33,
        gy + (Math.random() - 0.5) * 6,
        size * 0.66,
        gy + (Math.random() - 0.5) * 6,
        size,
        gy
      );
      ctx.stroke();

      bctx.strokeStyle = 'rgba(110,110,110,0.35)';
      bctx.beginPath();
      bctx.moveTo(0, gy);
      bctx.lineTo(size, gy);
      bctx.stroke();
    }

    // Horizontal caulking seam
    ctx.fillStyle = darkColor;
    ctx.fillRect(0, y, size, 3);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y, size, 4);

    // Vertical plank butt joint + iron/brass treenail pegs
    const jointX = ((i * 173 + 90) % (size - 80)) + 40;
    ctx.fillStyle = darkColor;
    ctx.fillRect(jointX, y, 3, plankH);
    bctx.fillStyle = '#181818';
    bctx.fillRect(jointX, y, 3, plankH);

    [jointX - 10, jointX + 13].forEach((nx) => {
      [y + plankH * 0.28, y + plankH * 0.72].forEach((ny) => {
        ctx.fillStyle = '#1a1009';
        ctx.beginPath();
        ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Mahogany wainscoted wall paneling for an 1800s officer's cabin.
 */
export function createWallPanelTextures() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const b = makeCanvas(size, size);
  const bctx = b.getContext('2d');

  // Rich dark mahogany base
  ctx.fillStyle = '#3b2113';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, size, size);

  // Subtle vertical wood grain
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(18,8,3,0.18)' : 'rgba(160,96,52,0.08)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 6, size);
    ctx.stroke();
  }

  // Two recessed vertical wainscoting panels
  const panels = [
    [24, 24, 212, 224],
    [276, 24, 212, 224],
    [24, 286, 212, 198],
    [276, 286, 212, 198]
  ];

  // Chair rail molding
  ctx.fillStyle = '#25130a';
  ctx.fillRect(0, 260, size, 16);
  ctx.fillStyle = '#5c3720';
  ctx.fillRect(0, 262, size, 4);
  bctx.fillStyle = '#d0d0d0';
  bctx.fillRect(0, 260, size, 16);

  panels.forEach(([x, y, w, h]) => {
    ctx.strokeStyle = '#1b0d06';
    ctx.lineWidth = 6;
    ctx.strokeRect(x, y, w, h);

    ctx.strokeStyle = '#623a22';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);

    ctx.fillStyle = 'rgba(20, 10, 5, 0.22)';
    ctx.fillRect(x + 8, y + 8, w - 16, h - 16);

    bctx.strokeStyle = '#222222';
    bctx.lineWidth = 7;
    bctx.strokeRect(x, y, w, h);
    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 3;
    bctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  });

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * 1847 Persian / Victorian ship cabin rug texture.
 */
export function createRugTexture() {
  const w = 512;
  const h = 384;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Deep crimson field
  ctx.fillStyle = '#5e1a16';
  ctx.fillRect(0, 0, w, h);

  // Outer gold & navy borders
  ctx.strokeStyle = '#c59642';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.strokeStyle = '#162436';
  ctx.lineWidth = 16;
  ctx.strokeRect(38, 38, w - 76, h - 76);

  ctx.strokeStyle = '#d8b062';
  ctx.lineWidth = 4;
  ctx.strokeRect(54, 54, w - 108, h - 108);

  // Central diamond medallion
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = '#1a2b40';
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.lineTo(118, 0);
  ctx.lineTo(0, 82);
  ctx.lineTo(-118, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d8b062';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#7c251d';
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.lineTo(66, 0);
  ctx.lineTo(0, 45);
  ctx.lineTo(-66, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Subtle woven noise
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,235,190,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Aged 1847 Nautical Sea Chart texture for the Chart Table.
 */
export function createSeaChartTexture() {
  const w = 512;
  const h = 384;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Parchment gradient
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, 320);
  grad.addColorStop(0, '#ecdcba');
  grad.addColorStop(1, '#c6a772');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Rhumb lines & grid
  ctx.strokeStyle = 'rgba(72, 47, 22, 0.25)';
  ctx.lineWidth = 1;
  for (let x = 32; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, h - 16);
    ctx.stroke();
  }
  for (let y = 32; y < h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(w - 16, y);
    ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = '#3d2410';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Compass rose
  const cx = 120;
  const cy = 270;
  ctx.strokeStyle = '#4e2e14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.stroke();
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * 42, cy + Math.sin(ang) * 42);
    ctx.stroke();
  }

  // Inked islands & dotted voyage path
  ctx.fillStyle = 'rgba(130, 96, 52, 0.45)';
  ctx.strokeStyle = '#452912';
  ctx.lineWidth = 2;
  const islands = [
    [130, 105, 34, 22],
    [250, 155, 42, 26],
    [355, 110, 38, 24],
    [390, 265, 44, 28]
  ];
  islands.forEach(([ix, iy, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(ix, iy, rx, ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = '#7c2419';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(130, 105);
  ctx.quadraticCurveTo(200, 90, 250, 155);
  ctx.quadraticCurveTo(300, 170, 355, 110);
  ctx.quadraticCurveTo(405, 180, 390, 265);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Open Captain's Logbook page texture.
 */
export function createLogbookTexture() {
  const c = makeCanvas(256, 192);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ead8b2';
  ctx.fillRect(0, 0, 256, 192);

  // Center gutter shadow
  const gutter = ctx.createLinearGradient(116, 0, 140, 0);
  gutter.addColorStop(0, 'rgba(0,0,0,0)');
  gutter.addColorStop(0.5, 'rgba(55,32,12,0.45)');
  gutter.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(116, 0, 24, 192);

  // Faux handwritten lines
  ctx.strokeStyle = 'rgba(58, 34, 16, 0.6)';
  ctx.lineWidth = 2;
  for (let side = 0; side < 2; side++) {
    const startX = side === 0 ? 16 : 142;
    for (let y = 26; y < 172; y += 13) {
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + 76 + Math.random() * 20, y + (Math.random() - 0.5) * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1800s framed oil painting of a tall ship on moonlit waters.
 */
export function createShipPaintingTexture() {
  const c = makeCanvas(384, 256);
  const ctx = c.getContext('2d');

  // Stormy night sky
  const sky = ctx.createLinearGradient(0, 0, 0, 160);
  sky.addColorStop(0, '#101b29');
  sky.addColorStop(0.65, '#293e52');
  sky.addColorStop(1, '#4c595c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 384, 165);

  // Moon glow
  ctx.fillStyle = 'rgba(246, 236, 200, 0.9)';
  ctx.beginPath();
  ctx.arc(290, 56, 22, 0, Math.PI * 2);
  ctx.fill();

  // Dark sea
  const sea = ctx.createLinearGradient(0, 160, 0, 256);
  sea.addColorStop(0, '#182b38');
  sea.addColorStop(1, '#091119');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 160, 384, 96);

  // Tall ship silhouette
  ctx.fillStyle = '#120d0a';
  ctx.beginPath();
  ctx.moveTo(118, 178);
  ctx.lineTo(242, 178);
  ctx.lineTo(226, 202);
  ctx.lineTo(132, 202);
  ctx.closePath();
  ctx.fill();

  // Masts & pale sails
  ctx.strokeStyle = '#140f0c';
  ctx.lineWidth = 4;
  [152, 184, 214].forEach((mx, i) => {
    const topY = i === 1 ? 58 : 78;
    ctx.beginPath();
    ctx.moveTo(mx, 180);
    ctx.lineTo(mx, topY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(218, 206, 180, 0.78)';
    ctx.beginPath();
    ctx.moveTo(mx - 14, topY + 18);
    ctx.quadraticCurveTo(mx + 14, topY + 42, mx - 12, topY + 72);
    ctx.lineTo(mx + 12, topY + 72);
    ctx.quadraticCurveTo(mx + 22, topY + 42, mx + 12, topY + 18);
    ctx.closePath();
    ctx.fill();
  });

  // Vintage oil varnish tint
  ctx.fillStyle = 'rgba(90, 58, 20, 0.18)';
  ctx.fillRect(0, 0, 384, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Antique brass globe texture.
 */
export function createGlobeTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b99c6b';
  ctx.fillRect(0, 0, 512, 256);

  // Graticule lines
  ctx.strokeStyle = 'rgba(65, 42, 18, 0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Stylized vintage landmasses
  ctx.fillStyle = '#75532c';
  const blobs = [
    [110, 90, 48, 32],
    [150, 165, 30, 42],
    [265, 86, 60, 34],
    [295, 152, 34, 44],
    [395, 108, 56, 36],
    [420, 188, 28, 20]
  ];
  blobs.forEach(([x, y, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
