// ============================================================
//  textures.js — texturas procedurales (papel, arte botánico,
//  cera, listón, cordón, etiqueta y carta). Todo en canvas 2D.
// ============================================================
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function toTex(c, { srgb = true, wrap = false, aniso = 8, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true;
  return t;
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function roundRect(x, px, py, w, h, r) {
  x.beginPath();
  x.moveTo(px + r, py);
  x.lineTo(px + w - r, py); x.quadraticCurveTo(px + w, py, px + w, py + r);
  x.lineTo(px + w, py + h - r); x.quadraticCurveTo(px + w, py + h, px + w - r, py + h);
  x.lineTo(px + r, py + h); x.quadraticCurveTo(px, py + h, px, py + h - r);
  x.lineTo(px, py + r); x.quadraticCurveTo(px, py, px + r, py);
  x.closePath();
}

// ---------- papel envejecido ----------
function paperBase(x, w, h, R, o = {}) {
  const light = o.light || '#f5e8ce', mid = o.mid || '#e8d1ab', dark = o.dark || '#c8a373';
  x.fillStyle = mid; x.fillRect(0, 0, w, h);
  let g = x.createRadialGradient(w * 0.46, h * 0.42, Math.min(w, h) * 0.04, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  g.addColorStop(0, hexA(light, 0.9));
  g.addColorStop(0.55, hexA(light, 0.28));
  g.addColorStop(0.85, hexA(dark, 0.35));
  g.addColorStop(1, hexA(dark, 0.8));
  x.fillStyle = g; x.fillRect(0, 0, w, h);

  // manchas (moteado)
  const n = Math.round((w * h) / 7000);
  for (let i = 0; i < n; i++) {
    const cx = R() * w, cy = R() * h, r = (0.03 + R() * 0.11) * Math.max(w, h);
    const brown = R() < 0.68;
    const col = brown ? '112,70,34' : '255,248,228';
    const a = brown ? 0.025 + R() * 0.065 : 0.04 + R() * 0.06;
    const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, `rgba(${col},${a})`); rg.addColorStop(1, `rgba(${col},0)`);
    x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  // fibras
  const nf = Math.round((w * h) / 1200);
  for (let i = 0; i < nf; i++) {
    const fx = R() * w, fy = R() * h, len = 4 + R() * 24, a = R() * Math.PI;
    x.strokeStyle = R() < 0.5 ? `rgba(118,82,48,${0.04 + R() * 0.06})` : `rgba(255,250,238,${0.05 + R() * 0.08})`;
    x.lineWidth = 0.6 + R() * 0.8;
    x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + Math.cos(a) * len, fy + Math.sin(a) * len); x.stroke();
  }
  // motas
  for (let i = 0; i < n * 0.7; i++) {
    x.fillStyle = `rgba(92,56,30,${0.08 + R() * 0.16})`;
    x.beginPath(); x.arc(R() * w, R() * h, 0.5 + R() * 1.7, 0, 6.3); x.fill();
  }
  // bordes gastados
  const ew = Math.min(w, h) * 0.1;
  let eg = x.createLinearGradient(0, 0, ew, 0); eg.addColorStop(0, 'rgba(96,58,28,.42)'); eg.addColorStop(1, 'rgba(96,58,28,0)');
  x.fillStyle = eg; x.fillRect(0, 0, ew, h);
  eg = x.createLinearGradient(w, 0, w - ew, 0); eg.addColorStop(0, 'rgba(96,58,28,.42)'); eg.addColorStop(1, 'rgba(96,58,28,0)');
  x.fillStyle = eg; x.fillRect(w - ew, 0, ew, h);
  eg = x.createLinearGradient(0, 0, 0, ew); eg.addColorStop(0, 'rgba(96,58,28,.38)'); eg.addColorStop(1, 'rgba(96,58,28,0)');
  x.fillStyle = eg; x.fillRect(0, 0, w, ew);
  eg = x.createLinearGradient(0, h, 0, h - ew); eg.addColorStop(0, 'rgba(96,58,28,.42)'); eg.addColorStop(1, 'rgba(96,58,28,0)');
  x.fillStyle = eg; x.fillRect(0, h - ew, w, ew);
  [[0, 0], [w, 0], [0, h], [w, h]].forEach(([cx, cy]) => {
    const r = Math.min(w, h) * 0.3;
    const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, 'rgba(90,54,26,.38)'); rg.addColorStop(1, 'rgba(90,54,26,0)');
    x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  });
  // desgaste irregular del borde (pequeñas muescas)
  const bite = Math.max(1, Math.round(Math.min(w, h) / 90));
  for (let i = 0; i < bite; i++) {
    const side = (R() * 4) | 0, t = R();
    const px = side < 2 ? t * w : (side === 2 ? 0 : w);
    const py = side < 2 ? (side === 0 ? 0 : h) : t * h;
    const r = 6 + R() * 26;
    const rg = x.createRadialGradient(px, py, 0, px, py, r);
    rg.addColorStop(0, 'rgba(70,40,18,.5)'); rg.addColorStop(1, 'rgba(70,40,18,0)');
    x.fillStyle = rg; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

// ---------- ilustración botánica ----------
function drawLeaf(x, px, py, ang, len, col, fill, lw = 2.2) {
  x.save(); x.translate(px, py); x.rotate(ang);
  const w = len * 0.34;
  x.beginPath(); x.moveTo(0, 0);
  x.bezierCurveTo(len * 0.28, -w, len * 0.74, -w * 0.95, len, 0);
  x.bezierCurveTo(len * 0.74, w * 0.95, len * 0.28, w, 0, 0);
  if (fill) { x.fillStyle = fill; x.fill(); }
  x.strokeStyle = col; x.lineWidth = lw; x.stroke();
  x.beginPath(); x.moveTo(len * 0.06, 0); x.lineTo(len * 0.88, 0); x.stroke();
  x.lineWidth = lw * 0.6;
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    x.beginPath();
    x.moveTo(len * t, 0); x.lineTo(len * (t + 0.15), -w * 0.58 * (1 - t * 0.55));
    x.moveTo(len * t, 0); x.lineTo(len * (t + 0.15), w * 0.58 * (1 - t * 0.55));
    x.stroke();
  }
  x.restore();
}

function drawSprig(x, x0, y0, x1, y1, bow, col, fill, R, leaves = 7, lw = 2.2, leafLen = 54) {
  const cx = (x0 + x1) / 2 + bow, cy = (y0 + y1) / 2 - Math.abs(bow) * 0.4;
  const P = t => ({
    x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
    y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1
  });
  x.strokeStyle = col; x.lineWidth = lw * 1.15; x.lineCap = 'round';
  x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(cx, cy, x1, y1); x.stroke();
  const ang = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i < leaves; i++) {
    const t = 0.16 + 0.8 * (i / (leaves - 1));
    const p = P(t), side = i % 2 ? 1 : -1;
    const spread = 0.72 + R() * 0.3;
    const len = leafLen * (1 - t * 0.45) * (0.82 + R() * 0.3);
    drawLeaf(x, p.x, p.y, ang + side * spread, len, col, fill, lw);
  }
  // brote final
  const e = P(1);
  drawLeaf(x, e.x, e.y, ang, leafLen * 0.7, col, fill, lw);
}

function drawFlourish(x, px, py, s, rot, col, lw = 2.4, dir = 1) {
  x.save(); x.translate(px, py); x.rotate(rot); x.scale(dir, 1);
  x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round';
  x.beginPath();
  for (let i = 0; i <= 46; i++) {
    const t = i / 46, a = t * Math.PI * 2.6, r = s * (0.08 + 0.92 * (1 - t * 0.82));
    const px2 = Math.cos(a) * r, py2 = Math.sin(a) * r * 0.72;
    i ? x.lineTo(px2, py2) : x.moveTo(px2, py2);
  }
  x.stroke();
  x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(-s * 0.7, s * 0.25, -s * 1.5, s * 0.08); x.stroke();
  x.restore();
}

export function drawRose(x, cx, cy, R, col, fill, lw = 2.2) {
  x.save(); x.translate(cx, cy);
  const rings = [
    { n: 8, r: 0.78, w: 0.62, h: 0.56, off: 0.0 },
    { n: 6, r: 0.56, w: 0.5, h: 0.46, off: 0.45 },
    { n: 5, r: 0.34, w: 0.42, h: 0.38, off: 0.2 }
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + ring.off;
      x.save(); x.rotate(a); x.translate(0, -R * ring.r);
      const w = R * ring.w, h = R * ring.h;
      x.beginPath();
      x.moveTo(-w * 0.5, h * 0.42);
      x.bezierCurveTo(-w * 0.68, -h * 0.5, -w * 0.3, -h * 0.86, 0, -h * 0.84);
      x.bezierCurveTo(w * 0.3, -h * 0.86, w * 0.68, -h * 0.5, w * 0.5, h * 0.42);
      x.closePath();
      x.fillStyle = fill; x.fill();
      x.strokeStyle = col; x.lineWidth = lw; x.stroke();
      x.restore();
    }
  }
  // espiral central
  x.beginPath();
  for (let i = 0; i <= 44; i++) {
    const t = i / 44, a = t * Math.PI * 3.4, rr = R * 0.24 * (1 - t * 0.74);
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    i ? x.lineTo(px, py) : x.moveTo(px, py);
  }
  x.strokeStyle = col; x.lineWidth = lw * 1.25; x.stroke();
  x.restore();
}

// ---------- sobre: cara trasera ilustrada ----------
export function makeEnvelopeArt(aniso) {
  const W = 1360, H = 920, [c, x] = canvas(W, H), R = rng(20260214);
  paperBase(x, W, H, R, { light: '#f7e9cf', mid: '#ecd6b0', dark: '#c9a270' });
  const sep = 'rgba(120,60,44,.62)', sep2 = 'rgba(150,86,66,.45)', gold = 'rgba(172,132,66,.6)';
  const roseFill = 'rgba(196,142,132,.5)', roseFill2 = 'rgba(176,116,110,.42)';
  const leafFill = 'rgba(150,110,84,.22)';

  // marcos
  x.strokeStyle = 'rgba(120,60,44,.5)'; x.lineWidth = 3; roundRect(x, 26, 26, W - 52, H - 52, 10); x.stroke();
  x.strokeStyle = 'rgba(120,60,44,.26)'; x.lineWidth = 1.4; roundRect(x, 40, 40, W - 80, H - 80, 6); x.stroke();
  x.strokeStyle = gold; x.lineWidth = 1.2; roundRect(x, 48, 48, W - 96, H - 96, 4); x.stroke();

  // racimo de rosas abajo a la derecha
  drawSprig(x, 1345, 880, 1020, 520, -70, sep, leafFill, R, 9, 2.4, 70);
  drawSprig(x, 1300, 880, 1170, 430, 40, sep2, leafFill, R, 8, 2.2, 58);
  drawRose(x, 1168, 706, 96, sep, roseFill, 2.6);
  drawRose(x, 1236, 556, 56, sep, roseFill2, 2.2);
  // capullos
  drawLeaf(x, 1094, 632, -1.25, 82, sep, roseFill2, 2.2);
  drawLeaf(x, 1082, 606, -1.75, 60, sep2, roseFill2, 2.0);
  drawLeaf(x, 1210, 800, 0.55, 92, sep, leafFill, 2.2);

  // esquina inferior izquierda
  drawSprig(x, 22, 892, 330, 690, 46, sep, leafFill, R, 8, 2.4, 68);
  drawSprig(x, 120, 898, 420, 806, -26, sep2, leafFill, R, 6, 2.0, 52);
  drawFlourish(x, 60, 868, 62, 0.2, sep, 2.4);
  drawFlourish(x, 350, 662, 44, -0.4, sep2, 2.0, -1);

  // ramita lateral izquierda
  drawSprig(x, 20, 560, 268, 452, 30, sep2, leafFill, R, 6, 2.2, 58);

  // ornamento inferior central
  drawFlourish(x, 680, 896, 64, -1.57, sep, 2.4);
  drawFlourish(x, 680, 896, 64, -1.57, sep, 2.4, -1);
  x.fillStyle = gold; x.beginPath(); x.arc(680, 872, 5, 0, 6.3); x.fill();
  drawLeaf(x, 624, 900, -2.5, 38, sep2, null, 1.8);
  drawLeaf(x, 736, 900, -0.64, 38, sep2, null, 1.8);

  // motas doradas discretas
  for (let i = 0; i < 26; i++) {
    const px = 60 + R() * (W - 120), py = 500 + R() * (H - 560);
    x.fillStyle = `rgba(176,138,72,${0.18 + R() * 0.28})`;
    x.beginPath(); x.arc(px, py, 1.2 + R() * 1.8, 0, 6.3); x.fill();
  }
  // sombra de pliegues cerca del borde inferior
  const g = x.createLinearGradient(0, H - 70, 0, H);
  g.addColorStop(0, 'rgba(90,52,24,0)'); g.addColorStop(1, 'rgba(90,52,24,.24)');
  x.fillStyle = g; x.fillRect(0, H - 70, W, 70);

  return toTex(c, { srgb: true, aniso });
}

// ---------- sobre: solapa superior ----------
export function makeFlapArt(aniso) {
  const W = 1024, H = 384, [c, x] = canvas(W, H), R = rng(777);
  paperBase(x, W, H, R, { light: '#f9edd6', mid: '#eed9b5', dark: '#cda877' });
  const sep = 'rgba(120,60,44,.6)', sep2 = 'rgba(150,86,66,.42)', gold = 'rgba(172,132,66,.55)';
  const leafFill = 'rgba(150,110,84,.2)';
  // líneas que siguen las dos diagonales de la solapa (ápice abajo en el centro)
  const drawEdge = (off, col, lw) => {
    x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(off, 4 + off * 0.72);
    x.lineTo(512, 384 - off * 1.42);
    x.lineTo(W - off, 4 + off * 0.72);
    x.stroke();
  };
  drawEdge(22, 'rgba(120,60,44,.42)', 2.6);
  drawEdge(34, gold, 1.3);
  // ornamento cerca del ápice
  drawFlourish(x, 512, 330, 54, 1.57, sep, 2.4, 1);
  drawFlourish(x, 512, 330, 54, 1.57, sep, 2.4, -1);
  x.fillStyle = 'rgba(172,132,66,.7)'; x.beginPath(); x.arc(512, 300, 4.5, 0, 6.3); x.fill();
  // ramitas que suben por las diagonales
  drawSprig(x, 470, 250, 250, 96, 26, sep2, leafFill, R, 6, 2.0, 44);
  drawSprig(x, 554, 250, 774, 96, -26, sep2, leafFill, R, 6, 2.0, 44);
  drawSprig(x, 430, 300, 120, 70, 22, sep, leafFill, R, 7, 2.1, 46);
  drawSprig(x, 594, 300, 904, 70, -22, sep, leafFill, R, 7, 2.1, 46);
  // pequeños roleos en las esquinas superiores
  drawFlourish(x, 88, 26, 40, 0.4, sep, 2.0, 1);
  drawFlourish(x, 936, 26, 40, 0.4, sep, 2.0, -1);
  // sombra junto a los bordes de la solapa
  const shade = (x0, y0, x1, y1) => {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(90,52,24,.3)'); g.addColorStop(1, 'rgba(90,52,24,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  };
  shade(0, 0, 34, 14); shade(W, 0, W - 34, 14); shade(0, H, 22, H - 30);
  return toTex(c, { srgb: true, aniso });
}

// ---------- cera del sello: color + relieve ----------
function roseRelief(bump, col, cx, cy, R) {
  // pétalos en relieve: cada uno es una forma redondeada con brillo y surco
  const rings = [
    { n: 6, r: 0.72, w: 0.86, h: 0.66, off: 0.15 },
    { n: 5, r: 0.5, w: 0.8, h: 0.62, off: 0.68 },
    { n: 4, r: 0.3, w: 0.74, h: 0.58, off: 0.25 }
  ];
  const petalPath = (ctx, w, h) => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, h * 0.45);
    ctx.bezierCurveTo(-w * 0.68, -h * 0.45, -w * 0.3, -h * 0.9, 0, -h * 0.88);
    ctx.bezierCurveTo(w * 0.3, -h * 0.9, w * 0.68, -h * 0.45, w * 0.5, h * 0.45);
    ctx.closePath();
  };
  // surco oscuro general detrás de los pétalos
  let rg = bump.createRadialGradient(cx, cy, 0, cx, cy, R * 1.2);
  rg.addColorStop(0, 'rgba(40,40,40,.9)'); rg.addColorStop(1, 'rgba(90,90,90,0)');
  bump.fillStyle = rg; bump.beginPath(); bump.arc(cx, cy, R * 1.2, 0, 6.3); bump.fill();

  const drawPetal = (ctx, px, py, a, w, h, mode) => {
    ctx.save(); ctx.translate(px, py); ctx.rotate(a);
    // sombra proyectada (solo en el mapa de color)
    if (mode === 'col') {
      ctx.save(); ctx.translate(R * 0.035, R * 0.045); petalPath(ctx, w * 1.04, h * 1.04);
      ctx.fillStyle = 'rgba(26,2,6,.55)'; ctx.fill(); ctx.restore();
    }
    petalPath(ctx, w, h);
    const g = ctx.createRadialGradient(-w * 0.22, -h * 0.3, h * 0.04, 0, 0, h * 1.15);
    if (mode === 'bump') { g.addColorStop(0, '#f2f2f2'); g.addColorStop(0.55, '#b4b4b4'); g.addColorStop(0.88, '#7c7c7c'); g.addColorStop(1, '#3a3a3a'); }
    else { g.addColorStop(0, '#d25a64'); g.addColorStop(0.45, '#a82a38'); g.addColorStop(0.85, '#7a1220'); g.addColorStop(1, '#4a0711'); }
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = mode === 'bump' ? 'rgba(28,28,28,.95)' : 'rgba(30,3,8,.9)';
    ctx.lineWidth = R * 0.035; ctx.stroke();
    ctx.restore();
  };

  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const a = ring.off + (i / ring.n) * Math.PI * 2;
      const px = cx + Math.sin(a) * ring.r * R, py = cy - Math.cos(a) * ring.r * R;
      const w = R * ring.w, h = R * ring.h;
      drawPetal(bump, px, py, a, w, h, 'bump');
      drawPetal(col, px, py, a, w, h, 'col');
    }
  }
  // espiral central
  const spiral = (ctx, style, lw, dx, dy) => {
    ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, a = t * Math.PI * 3.1, rr = R * 0.2 * (1 - t * 0.72);
      const px = cx + dx + Math.cos(a) * rr, py = cy + dy + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  };
  spiral(bump, 'rgba(30,30,30,.95)', R * 0.13, 0, 0);
  spiral(bump, 'rgba(240,240,240,.95)', R * 0.075, -R * 0.02, -R * 0.025);
  spiral(col, 'rgba(32,3,8,.9)', R * 0.13, 0, 0);
  spiral(col, 'rgba(210,86,96,.92)', R * 0.07, -R * 0.02, -R * 0.025);
  // brillo y sombra generales del borde superior izquierdo
  rg = col.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  rg.addColorStop(0, 'rgba(255,190,180,.12)'); rg.addColorStop(0.5, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,.22)');
  col.fillStyle = rg; col.beginPath(); col.arc(cx, cy, R * 1.18, 0, 6.3); col.fill();
}

export function makeWaxMaps(aniso) {
  const S = 512, R = rng(90210);
  const [cc, col] = canvas(S, S), [bc, bump] = canvas(S, S);
  // color base: cera rojo oscuro
  let g = col.createRadialGradient(S * 0.42, S * 0.4, S * 0.04, S * 0.5, S * 0.5, S * 0.55);
  g.addColorStop(0, '#8f1622'); g.addColorStop(0.6, '#6e0d19'); g.addColorStop(1, '#43060e');
  col.fillStyle = g; col.fillRect(0, 0, S, S);
  bump.fillStyle = '#6a6a6a'; bump.fillRect(0, 0, S, S);
  // borde levantado del sello
  col.strokeStyle = 'rgba(160,40,48,.5)'; col.lineWidth = 14; col.beginPath(); col.arc(S / 2, S / 2, S * 0.43, 0, 6.3); col.stroke();
  bump.strokeStyle = 'rgba(190,190,190,.8)'; bump.lineWidth = 14; bump.beginPath(); bump.arc(S / 2, S / 2, S * 0.43, 0, 6.3); bump.stroke();
  // textura de cera
  for (let i = 0; i < 260; i++) {
    const px = R() * S, py = R() * S, r = 4 + R() * 26;
    const rg = col.createRadialGradient(px, py, 0, px, py, r);
    const light = R() < 0.5;
    rg.addColorStop(0, light ? 'rgba(190,60,66,.09)' : 'rgba(24,0,4,.12)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    col.fillStyle = rg; col.fillRect(px - r, py - r, r * 2, r * 2);
    const rb = bump.createRadialGradient(px, py, 0, px, py, r);
    const up = R() < 0.5;
    rb.addColorStop(0, up ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)'); rb.addColorStop(1, 'rgba(0,0,0,0)');
    bump.fillStyle = rb; bump.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // la rosa en relieve
  roseRelief(bump, col, S / 2, S / 2, S * 0.30);
  return {
    color: toTex(cc, { srgb: true, aniso }),
    bump: toTex(bc, { srgb: false, aniso })
  };
}

// ---------- listón de satén ----------
export function makeRibbonTexture(aniso) {
  const W = 256, H = 128, [c, x] = canvas(W, H), R = rng(31);
  // degradado a lo ancho (v): bordes oscuros, brillo satinado
  let g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3c0711'); g.addColorStop(0.12, '#651021'); g.addColorStop(0.32, '#8c2131');
  g.addColorStop(0.44, '#b8465a'); g.addColorStop(0.52, '#8f2434'); g.addColorStop(0.74, '#5e0f1e');
  g.addColorStop(0.9, '#741427'); g.addColorStop(1, '#36060f');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // tejido fino
  x.globalAlpha = 0.075;
  for (let i = 0; i < H; i += 2) {
    x.fillStyle = i % 4 ? '#ffffff' : '#000000';
    x.fillRect(0, i, W, 1);
  }
  for (let i = 0; i < W; i += 3) {
    x.fillStyle = i % 6 ? '#000000' : '#ffffff';
    x.fillRect(i, 0, 1, H);
  }
  x.globalAlpha = 1;
  for (let i = 0; i < 60; i++) {
    x.fillStyle = `rgba(255,220,225,${0.02 + R() * 0.04})`;
    x.fillRect(0, R() * H, W, 1 + R() * 2);
  }
  // orillas (v) más oscuras y definidas
  g = x.createLinearGradient(0, 0, 0, 10); g.addColorStop(0, 'rgba(20,0,4,.55)'); g.addColorStop(1, 'rgba(20,0,4,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, 10);
  g = x.createLinearGradient(0, H, 0, H - 10); g.addColorStop(0, 'rgba(20,0,4,.55)'); g.addColorStop(1, 'rgba(20,0,4,0)');
  x.fillStyle = g; x.fillRect(0, H - 10, W, 10);
  const t = toTex(c, { srgb: true, aniso, wrap: true });
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ---------- cordón de fibra natural ----------
export function makeTwineMaps(aniso) {
  const W = 128, H = 64, [c, x] = canvas(W, H), [bc, b] = canvas(W, H);
  x.fillStyle = '#b89466'; x.fillRect(0, 0, W, H);
  b.fillStyle = '#7a7a7a'; b.fillRect(0, 0, W, H);
  // trenzado diagonal
  for (let k = -H; k < W + H; k += 10) {
    x.strokeStyle = 'rgba(74,52,28,.6)'; x.lineWidth = 2.2;
    x.beginPath(); x.moveTo(k, 0); x.lineTo(k + H, H); x.stroke();
    x.strokeStyle = 'rgba(236,214,176,.5)'; x.lineWidth = 3.2;
    x.beginPath(); x.moveTo(k + 3, 0); x.lineTo(k + 3 + H, H); x.stroke();
    b.strokeStyle = 'rgba(255,255,255,.85)'; b.lineWidth = 3.4;
    b.beginPath(); b.moveTo(k + 3, 0); b.lineTo(k + 3 + H, H); b.stroke();
    b.strokeStyle = 'rgba(0,0,0,.8)'; b.lineWidth = 2.6;
    b.beginPath(); b.moveTo(k, 0); b.lineTo(k + H, H); b.stroke();
  }
  // fibras sueltas
  const R = rng(55);
  for (let i = 0; i < 50; i++) {
    x.strokeStyle = `rgba(${R() < 0.5 ? '240,220,180' : '80,56,30'},${0.12 + R() * 0.2})`;
    x.lineWidth = 0.8;
    const px = R() * W, py = R() * H;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + 6 + R() * 10, py + (R() - 0.5) * 4); x.stroke();
  }
  return {
    color: toTex(c, { srgb: true, aniso, wrap: true }),
    bump: toTex(bc, { srgb: false, aniso, wrap: true })
  };
}

// ---------- etiqueta con corazón ----------
export function makeTagTexture(aniso) {
  const W = 256, H = 384, [c, x] = canvas(W, H), R = rng(88);
  paperBase(x, W, H, R, { light: '#fbf1dc', mid: '#f1e1c4', dark: '#d3b68a' });
  x.strokeStyle = 'rgba(140,78,58,.62)'; x.lineWidth = 4; roundRect(x, 14, 14, W - 28, H - 28, 14); x.stroke();
  x.strokeStyle = 'rgba(172,132,66,.65)'; x.lineWidth = 1.6; roundRect(x, 24, 24, W - 48, H - 48, 9); x.stroke();
  // corazón en sepia rojizo
  const hx = 128, hy = 208, s = 3.05;
  x.strokeStyle = 'rgba(140,52,48,.85)'; x.lineWidth = 9; x.lineJoin = 'round'; x.lineCap = 'round';
  x.beginPath();
  x.moveTo(hx, hy + 50 * 1.15);
  x.bezierCurveTo(hx - 70 * 1.15, hy + 4, hx - 58 * 1.15, hy - 62, hx, hy - 22);
  x.bezierCurveTo(hx + 58 * 1.15, hy - 62, hx + 70 * 1.15, hy + 4, hx, hy + 50 * 1.15);
  x.stroke();
  x.fillStyle = 'rgba(178,86,80,.28)'; x.fill();
  // orificio
  x.fillStyle = '#3a2214'; x.beginPath(); x.arc(128, 56, 13, 0, 6.3); x.fill();
  x.strokeStyle = 'rgba(120,70,44,.7)'; x.lineWidth = 3; x.beginPath(); x.arc(128, 56, 15, 0, 6.3); x.stroke();
  // pequeñas hojas decorativas
  drawLeaf(x, 46, 330, -0.5, 32, 'rgba(140,78,58,.6)', null, 2);
  drawLeaf(x, 210, 330, -2.6, 32, 'rgba(140,78,58,.6)', null, 2);
  return toTex(c, { srgb: true, aniso });
}

// ---------- carta: fondo y texto ----------
const FONT_TITLE = "'Great Vibes','Snell Roundhand','Apple Chancery',cursive";
const FONT_BODY = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
const FONT_SIGN = "'Great Vibes','Snell Roundhand','Apple Chancery',cursive";

export function drawLetter(cv, cfg) {
  const W = cv.width, H = cv.height, x = cv.getContext('2d'), R = rng(77);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  paperBase(x, W, H, R, { light: '#fcf3df', mid: '#f2e2c4', dark: '#d8bb90' });
  x.strokeStyle = 'rgba(140,88,62,.4)'; x.lineWidth = 2.4; roundRect(x, 30, 30, W - 60, H - 60, 4); x.stroke();
  x.strokeStyle = 'rgba(172,132,66,.5)'; x.lineWidth = 1.2; roundRect(x, 40, 40, W - 80, H - 80, 3); x.stroke();

  // ramita discreta abajo a la izquierda
  drawSprig(x, 58, H - 62, 192, H - 132, -18, 'rgba(140,78,58,.5)', 'rgba(150,110,84,.16)', R, 5, 1.8, 26);
  drawFlourish(x, W - 70, 74, 22, 1.2, 'rgba(140,78,58,.45)', 1.6, -1);

  const m = 78;
  const title = cfg.para ? 'Para ' + cfg.para + ',' : '';
  const body = String(cfg.carta || '');
  const sign = String(cfg.firma || '');
  x.textBaseline = 'alphabetic';
  x.textAlign = 'left';

  // título
  x.shadowColor = 'rgba(0,0,0,0.2)'; x.shadowBlur = 2; x.shadowOffsetX = 0.5; x.shadowOffsetY = 0.5;
  x.fillStyle = '#1a0806';
  let tSize = 104;
  x.font = `400 ${tSize}px ${FONT_TITLE}`;
  while (title && x.measureText(title).width > W - 2 * m && tSize > 46) { tSize -= 4; x.font = `400 ${tSize}px ${FONT_TITLE}`; }
  x.fillText(title, m, 176);

  // cuerpo: busca el tamaño que quepa
  const bodyTop = 290, bodyBottom = H - 160;
  let size = 56, lines = [], lh = 0;
  for (; size >= 30; size -= 2) {
    lh = size * 1.5;
    x.font = `500 ${size}px ${FONT_BODY}`;
    lines = [];
    for (const para of body.split(/\r?\n/)) {
      if (!para.trim()) { lines.push(''); continue; }
      let cur = '';
      for (const word of para.trim().split(/\s+/)) {
        const test = cur ? cur + ' ' + word : word;
        if (cur && x.measureText(test).width > W - 2 * m) { lines.push(cur); cur = word; } else cur = test;
      }
      if (cur) lines.push(cur);
    }
    if (lines.length * lh <= bodyBottom - bodyTop) break;
  }
  x.fillStyle = '#0a0402';
  x.font = `600 ${size}px ${FONT_BODY}`;
  x.shadowColor = 'rgba(0,0,0,0.18)';
  x.shadowBlur = 1.5;
  x.shadowOffsetX = 0.5;
  x.shadowOffsetY = 0.5;
  let y = bodyTop + size;
  for (const ln of lines) { if (ln) x.fillText(ln, m, y); y += lh; }

  // firma
  if (sign) {
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetX = 0; x.shadowOffsetY = 0;
    x.textAlign = 'right'; x.fillStyle = '#4a1f1a';
    x.font = `400 96px ${FONT_SIGN}`;
    let sSize = 96;
    while (x.measureText(sign).width > W * 0.6 && sSize > 44) { sSize -= 4; x.font = `400 ${sSize}px ${FONT_SIGN}`; }
    x.fillText(sign, W - m, H - 92);
  }

  // pliegue central
  const cy = H / 2;
  const g = x.createLinearGradient(0, cy - 16, 0, cy + 16);
  g.addColorStop(0, 'rgba(90,55,30,0)'); g.addColorStop(0.42, 'rgba(90,55,30,.26)');
  g.addColorStop(0.55, 'rgba(255,250,235,.45)'); g.addColorStop(1, 'rgba(255,250,235,0)');
  x.fillStyle = g; x.fillRect(0, cy - 16, W, 32);
}

export function makeLetterBack(aniso) {
  const W = 512, H = 512, [c, x] = canvas(W, H), R = rng(19);
  paperBase(x, W, H, R, { light: '#f6ead2', mid: '#e9d5b3', dark: '#ccae82' });
  return toTex(c, { srgb: true, aniso });
}

// ---------- grano de papel (mapa de relieve) ----------
export function makePaperBump(aniso) {
  const S = 512, [c, x] = canvas(S, S), R = rng(404);
  const im = x.createImageData(S, S);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = 112 + R() * 32;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  x.globalAlpha = 0.5;
  for (let i = 0; i < 900; i++) {
    x.strokeStyle = R() < 0.5 ? 'rgba(210,210,210,.4)' : 'rgba(40,40,40,.4)';
    x.lineWidth = 1;
    const px = R() * S, py = R() * S, a = R() * Math.PI, l = 6 + R() * 30;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  const t = toTex(c, { srgb: false, aniso, wrap: true });
  return t;
}

// ---------- interior del sobre ----------
export function makeInteriorTexture(aniso) {
  const W = 256, H = 180, [c, x] = canvas(W, H);
  const g = x.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H / 2, W * 0.6);
  g.addColorStop(0, '#4a2d1c'); g.addColorStop(0.6, '#2e1a10'); g.addColorStop(1, '#180c07');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  return toTex(c, { srgb: true, aniso });
}

// ---------- resplandor oscuro detrás del sobre ----------
export function makeBackdropTexture() {
  const S = 512, [c, x] = canvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(20,6,10,.985)');
  g.addColorStop(0.5, 'rgba(17,5,9,.96)');
  g.addColorStop(0.78, 'rgba(12,4,8,.72)');
  g.addColorStop(1, 'rgba(10,2,6,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- hoja y pétalo de rosa ----------
export function makeLeafTexture(aniso) {
  const W = 128, H = 256, [c, x] = canvas(W, H), R = rng(21);
  const g = x.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0, '#17381d'); g.addColorStop(0.45, '#2c5c30'); g.addColorStop(1, '#4d8a45');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(12,30,14,.55)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(64, H); x.lineTo(64, 0); x.stroke();
  x.lineWidth = 1.6;
  for (let i = 0; i < 10; i++) {
    const y = 20 + i * 22;
    x.beginPath(); x.moveTo(64, y + 16); x.lineTo(10, y); x.moveTo(64, y + 16); x.lineTo(118, y); x.stroke();
  }
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = R() < 0.5 ? 'rgba(160,200,140,.1)' : 'rgba(8,22,10,.14)';
    x.lineWidth = 0.8;
    const px = R() * W, py = R() * H;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 10, py + 10 + R() * 18); x.stroke();
  }
  const t = toTex(c, { srgb: true, aniso });
  return t;
}
