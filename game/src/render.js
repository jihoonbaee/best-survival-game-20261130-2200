import { COLORS, DAY_LENGTH, WALL, WORLD, GOAL_NIGHTS } from './config.js';
import { RECIPES, canCraft, costText } from './crafting.js';

const TAU = Math.PI * 2;
const PANEL_W = 360;
const PANEL_GAP = 20;
const RECIPE_ORDER = ['campfire', 'hearth', 'lodge', 'torch', 'shelter', 'wall', 'spike', 'snare', 'chest', 'cooked', 'tool'];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const lerp = (a, b, t) => a + (b - a) * t;

function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function flicker(time, speed, seed, amp = 0.07) {
  return 1 + amp * Math.sin(time * speed + seed) + amp * .6 * Math.sin(time * speed * 2.3 + seed * 1.7);
}

function rounded(ctx, x, y, w, h, radius, fill, stroke = null) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function text(ctx, value, x, y, size, color = COLORS.paper, weight = '400', align = 'left') {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function worldCamera(state, width, height) {
  const top = 112;
  const bottom = height - 104;
  const zoom = clamp(width / 1220, .72, 1.02);
  const viewW = width / zoom;
  const viewH = (bottom - top) / zoom;
  return {
    top, bottom, zoom,
    x: clamp(state.player.x - viewW * .43, 0, WORLD.width - viewW),
    y: clamp(state.player.y - viewH * .54, 0, WORLD.height - viewH),
  };
}

function point(camera, x, y) { return { x: (x - camera.x) * camera.zoom, y: camera.top + (y - camera.y) * camera.zoom }; }

function pointAtPolyline(pts, t) {
  let total = 0;
  const seg = [];
  for (let i = 0; i < pts.length - 1; i++) { const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); total += d; seg.push(d); }
  if (total <= 0) return pts[0];
  let target = t * total;
  for (let i = 0; i < seg.length; i++) {
    if (target <= seg[i]) {
      const f = seg[i] === 0 ? 0 : target / seg[i];
      return { x: lerp(pts[i].x, pts[i + 1].x, f), y: lerp(pts[i].y, pts[i + 1].y, f) };
    }
    target -= seg[i];
  }
  return pts[pts.length - 1];
}

function skyGrade(sun) {
  const keys = [
    [0.00, [9, 23, 44]],
    [0.10, [40, 26, 48]],
    [0.18, [66, 52, 42]],
    [0.35, [20, 58, 62]],
    [0.58, [34, 56, 60]],
    [0.66, [68, 46, 44]],
    [0.78, [16, 26, 46]],
    [1.00, [9, 23, 44]],
  ];
  let i = 0;
  while (i < keys.length - 2 && sun > keys[i + 1][0]) i++;
  const [ta, ca] = keys[i];
  const [tb, cb] = keys[i + 1];
  const f = clamp((sun - ta) / Math.max(1e-6, tb - ta), 0, 1);
  return ca.map((v, k) => Math.round(lerp(v, cb[k], f)));
}

function drawBackground(ctx, camera, width, height, state) {
  const sun = (state.time / DAY_LENGTH) % 1;
  const topColor = state.phase === 'NIGHT' ? '#09172c' : state.phase === 'DUSK' ? '#3a3044' : state.phase === 'DAWN' ? '#4b5360' : '#1e504c';
  const bottomColor = state.phase === 'NIGHT' ? '#101f34' : state.phase === 'DUSK' ? '#283943' : state.phase === 'DAWN' ? '#2c5756' : '#173b42';
  const gradient = ctx.createLinearGradient(0, camera.top, 0, camera.bottom);
  gradient.addColorStop(0, topColor); gradient.addColorStop(1, bottomColor);
  ctx.fillStyle = gradient; ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, camera.top, width, camera.bottom - camera.top); ctx.clip();

  const grade = skyGrade(sun);
  ctx.fillStyle = `rgba(${grade[0]},${grade[1]},${grade[2]},.5)`;
  ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);

  const size = 62 * camera.zoom;
  const startX = -((camera.x * camera.zoom) % size) - size;
  const startY = camera.top - ((camera.y * camera.zoom) % size) - size;
  for (let row = 0, y = startY; y < camera.bottom + size; y += size, row++) {
    for (let col = 0, x = startX; x < width + size; x += size, col++) {
      const alt = (row * 17 + col * 31) % 9;
      ctx.fillStyle = alt === 0 ? 'rgba(126,196,137,.08)' : alt === 1 ? 'rgba(4,24,31,.1)' : 'rgba(255,255,255,.018)';
      ctx.fillRect(x, y, size - 1, size - 1);
    }
  }

  const riverWorld = [[160, 260], [470, 360], [720, 315], [930, 420], [1230, 395], [1510, 520], [1810, 445], [2210, 560]].map(([x, y]) => ({ x, y }));
  const river = riverWorld.map((p) => point(camera, p.x, p.y));
  ctx.beginPath(); ctx.moveTo(river[0].x, river[0].y);
  for (let i = 1; i < river.length; i++) ctx.lineTo(river[i].x, river[i].y);
  ctx.lineWidth = 76 * camera.zoom; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(17,91,119,.72)'; ctx.stroke();
  ctx.lineWidth = 2 * camera.zoom; ctx.strokeStyle = 'rgba(109,225,215,.42)'; ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const f = ((state.time * .045) + i / 14) % 1;
    const w = pointAtPolyline(riverWorld, f);
    const p = point(camera, w.x, w.y + Math.sin(state.time * 2 + i * 1.3) * 2.4);
    const pulse = .5 + .5 * Math.sin(state.time * 3 + i * 2.1);
    const shift = hash01(i * 9 + 41);
    ctx.strokeStyle = `rgba(198,247,224,${.05 + pulse * .3})`; ctx.lineWidth = 2.4 * camera.zoom;
    ctx.beginPath(); ctx.moveTo(p.x - 6 * camera.zoom, p.y + 2 * camera.zoom); ctx.lineTo(p.x + 6 * camera.zoom, p.y + 3 * camera.zoom); ctx.stroke();
    ctx.fillStyle = `rgba(214,255,236,${.12 + pulse * .34})`;
    ctx.beginPath(); ctx.ellipse(p.x + shift * 30 - 15, p.y - 2 * camera.zoom, 3 * camera.zoom, 1.4 * camera.zoom, 0, 0, TAU); ctx.fill();
  }

  for (let i = 0; i < 22; i++) {
    const x = (i * 173 + 120) % WORLD.width;
    const y = (i * 97 + 150) % WORLD.height;
    const p = point(camera, x, y);
    ctx.strokeStyle = 'rgba(128,220,179,.24)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, (8 + i % 4) * camera.zoom, 0, Math.PI); ctx.stroke();
    if (i % 3 === 0) { ctx.fillStyle = 'rgba(5,26,31,.25)'; ctx.beginPath(); ctx.arc(p.x + 12, p.y + 7, 5 * camera.zoom, 0, TAU); ctx.fill(); }
  }

  const viewW = width / camera.zoom;
  const viewH = (camera.bottom - camera.top) / camera.zoom;
  const horizonY = camera.y + viewH * .82;
  const sunProgress = clamp((sun - .06) / .66, 0, 1);
  if (state.phase === 'NIGHT') {
    const moonProgress = clamp((sun - .78) / .22, 0, 1);
    const mx = camera.x + lerp(viewW * .22, viewW * .8, moonProgress);
    const my = horizonY - Math.sin(moonProgress * Math.PI) * viewH * .46;
    const mp = point(camera, mx, my);
    ctx.fillStyle = '#d5edff'; ctx.beginPath(); ctx.arc(mp.x, mp.y, 23 * camera.zoom, 0, TAU); ctx.fill();
    ctx.fillStyle = topColor; ctx.beginPath(); ctx.arc(mp.x + 9 * camera.zoom, mp.y - 5 * camera.zoom, 21 * camera.zoom, 0, TAU); ctx.fill();
    for (let i = 0; i < 44; i++) {
      const sx = (hash01(i * 3 + 7) * width);
      const sy = camera.top + 24 + hash01(i * 5 + 9) * (camera.bottom - camera.top - 45);
      ctx.fillStyle = i % 4 === 0 ? '#d7f4ee' : '#82aebe';
      ctx.globalAlpha = .25 + hash01(i * 7 + 11) * .45 + .12 * Math.sin(state.time * 1.4 + i);
      const tw = i % 5 === 0 ? 2.4 : 1.4;
      ctx.fillRect(sx, sy, tw, tw);
    }
    ctx.globalAlpha = 1;
  } else {
    const sx = camera.x + lerp(viewW * .08, viewW * .92, sunProgress);
    const sy = horizonY - Math.sin(sunProgress * Math.PI) * viewH * .5;
    const sunColor = state.phase === 'DAWN' ? '#ffb477' : state.phase === 'DUSK' ? '#ff946a' : '#ffe39b';
    const sp = point(camera, sx, sy);
    const glow = ctx.createRadialGradient(sp.x, sp.y, 8, sp.x, sp.y, 90 * camera.zoom);
    glow.addColorStop(0, 'rgba(255,226,164,.5)'); glow.addColorStop(1, 'rgba(255,182,102,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sp.x, sp.y, 90 * camera.zoom, 0, TAU); ctx.fill();
    ctx.fillStyle = sunColor; ctx.beginPath(); ctx.arc(sp.x, sp.y, 22 * camera.zoom, 0, TAU); ctx.fill();
    const halo = ctx.createRadialGradient(sp.x, sp.y, 24 * camera.zoom, sp.x, sp.y, 60 * camera.zoom);
    halo.addColorStop(0, 'rgba(255,215,150,.22)'); halo.addColorStop(1, 'rgba(255,215,150,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sp.x, sp.y, 60 * camera.zoom, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawTree(ctx, p, scale = 1, tint = '#2c785d') {
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(5,20,24,.38)'; ctx.beginPath(); ctx.ellipse(0, 20 * scale, 29 * scale, 10 * scale, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#70513d'; ctx.fillRect(-6 * scale, 1 * scale, 12 * scale, 29 * scale);
  ctx.fillStyle = '#a36a46'; ctx.fillRect(1 * scale, 4 * scale, 3 * scale, 24 * scale);
  ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(-14 * scale, -7 * scale, 21 * scale, 0, TAU); ctx.arc(12 * scale, -8 * scale, 22 * scale, 0, TAU); ctx.arc(0, -29 * scale, 23 * scale, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(164,240,170,.22)'; ctx.beginPath(); ctx.arc(-7 * scale, -34 * scale, 8 * scale, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawNode(ctx, node, camera, focused = false) {
  if (node.depleted) return;
  const p = point(camera, node.x, node.y); const s = camera.zoom;
  ctx.save(); ctx.translate(p.x, p.y + Math.sin(node.sway) * 2);
  ctx.globalAlpha = .2; ctx.fillStyle = node.type === 'berries' ? '#f09ac1' : node.type === 'stone' ? '#b7d9d9' : '#ffd27d'; ctx.beginPath(); ctx.arc(0, 0, 31 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (node.type === 'wood') { ctx.fillStyle = '#8c5c3d'; ctx.fillRect(-18 * s, 7 * s, 36 * s, 9 * s); ctx.strokeStyle = '#e1a168'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-15 * s, 11 * s); ctx.lineTo(15 * s, 3 * s); ctx.stroke(); }
  if (node.type === 'stone') { ctx.fillStyle = '#9fc8c8'; ctx.beginPath(); ctx.moveTo(-20 * s, 9 * s); ctx.lineTo(-10 * s, -14 * s); ctx.lineTo(11 * s, -20 * s); ctx.lineTo(21 * s, 3 * s); ctx.lineTo(5 * s, 18 * s); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e2faf0'; ctx.beginPath(); ctx.moveTo(-6 * s, -9 * s); ctx.lineTo(8 * s, -14 * s); ctx.lineTo(1 * s, -2 * s); ctx.closePath(); ctx.fill(); }
  if (node.type === 'fiber') { ctx.strokeStyle = '#8dd69d'; ctx.lineWidth = 4 * s; for (let i = -2; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * 6 * s, 17 * s); ctx.quadraticCurveTo(i * 10 * s, -5 * s, i * 4 * s, -22 * s); ctx.stroke(); } }
  if (node.type === 'berries') { ctx.strokeStyle = '#6fbf86'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(0, 16 * s); ctx.lineTo(0, -12 * s); ctx.stroke(); ctx.fillStyle = '#e89bc4'; for (const [x, y] of [[-11, -9], [10, -5], [-4, -18], [8, -17], [-2, -3]]) { ctx.beginPath(); ctx.arc(x * s, y * s, 5 * s, 0, TAU); ctx.fill(); } }
  ctx.restore();
  if (focused) {
    const label = `${node.label.toUpperCase()}  ·  E GATHER`;
    rounded(ctx, p.x - 72 * s, p.y - 48 * s, 144 * s, 20 * s, 10 * s, 'rgba(5,17,23,.86)', 'rgba(255,210,125,.68)');
    text(ctx, label, p.x, p.y - 38 * s, 8 * s, '#ffe2a3', '700', 'center');
  }
}

function drawShelter(ctx, shelter, camera) {
  if (!shelter) return;
  const p = point(camera, shelter.x, shelter.y); const s = camera.zoom;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.globalAlpha = .15; const glow = ctx.createRadialGradient(0, 4, 8, 0, 4, 125 * s); glow.addColorStop(0, '#ffbe70'); glow.addColorStop(1, 'rgba(255,190,112,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 4, 125 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(6,19,24,.58)'; ctx.beginPath(); ctx.ellipse(0, 29 * s, 82 * s, 16 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9f633f'; ctx.beginPath(); ctx.moveTo(-70 * s, 25 * s); ctx.lineTo(0, -56 * s); ctx.lineTo(73 * s, 25 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d18c57'; ctx.beginPath(); ctx.moveTo(-56 * s, 19 * s); ctx.lineTo(0, -43 * s); ctx.lineTo(56 * s, 19 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#172b31'; ctx.beginPath(); ctx.moveTo(-25 * s, 22 * s); ctx.lineTo(0, -15 * s); ctx.lineTo(25 * s, 22 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#efb76e'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-64 * s, 26 * s); ctx.lineTo(0, -57 * s); ctx.lineTo(69 * s, 26 * s); ctx.stroke();
  text(ctx, 'SHELTER', 0, 42 * s, 9 * s, '#a9e5b2', '700', 'center');
  ctx.restore();
}

function drawChest(ctx, chest, camera) {
  if (!chest) return;
  const p = point(camera, chest.x, chest.y); const s = camera.zoom;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(4,14,20,.45)'; ctx.beginPath(); ctx.ellipse(0, 15 * s, 36 * s, 9 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#785039'; ctx.fillRect(-30 * s, -5 * s, 60 * s, 25 * s); ctx.fillStyle = '#a87149'; ctx.fillRect(-30 * s, -5 * s, 60 * s, 9 * s); ctx.strokeStyle = '#d9a164'; ctx.lineWidth = 2 * s; ctx.strokeRect(-30 * s, -5 * s, 60 * s, 25 * s);
  ctx.fillStyle = '#f3c874'; ctx.fillRect(-4 * s, 3 * s, 8 * s, 10 * s); ctx.restore();
  text(ctx, 'STORAGE', p.x, p.y + 33 * s, 8 * s, '#a9e5b2', '700', 'center');
}

function drawWall(ctx, wall, camera) {
  const p = point(camera, wall.x, wall.y); const s = camera.zoom;
  ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = '#6e5542'; ctx.fillRect(-46 * s, -12 * s, 92 * s, 25 * s); ctx.strokeStyle = '#d0a26d'; ctx.lineWidth = 3 * s; for (let x = -35; x <= 35; x += 18) { ctx.beginPath(); ctx.moveTo(x * s, -12 * s); ctx.lineTo(x * s, 13 * s); ctx.stroke(); } ctx.restore();
  if (wall.health < WALL.maxHealth) {
    rounded(ctx, p.x - 36 * s, p.y - 24 * s, 72 * s, 5 * s, 2, '#162b30');
    rounded(ctx, p.x - 36 * s, p.y - 24 * s, 72 * s * clamp(wall.health / WALL.maxHealth, 0, 1), 5 * s, 2, '#e6b577');
    text(ctx, `WALL ${Math.ceil(wall.health)}/${WALL.maxHealth}`, p.x, p.y + 28 * s, 8 * s, '#d5c3a1', '700', 'center');
  }
}

function drawCampfire(ctx, fire, camera, bright = true, time = 0) {
  if (!fire) return;
  const p = point(camera, fire.x, fire.y); const s = camera.zoom;
  const tier = clamp(fire.tier ?? 0, 0, 2);
  const fl = flicker(time, 9, 3, .13 + tier * .02);
  const ring = 1 + tier * .17;
  const label = (fire.tierName ?? ['campfire', 'hearth', 'lodge'][tier]).toUpperCase();
  ctx.save(); ctx.translate(p.x, p.y);
  if (bright && fire.lit) {
    const glowR = (74 + tier * 26) * s * fl;
    ctx.globalAlpha = .18 + tier * .035; const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, glowR); glow.addColorStop(0, '#ffcf79'); glow.addColorStop(1, 'rgba(255,137,67,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, glowR, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(5,17,20,.55)'; ctx.beginPath(); ctx.ellipse(0, 20 * s, 46 * ring * s, 12 * ring * s, 0, 0, TAU); ctx.fill();
  if (tier >= 1) {
    ctx.strokeStyle = 'rgba(255,189,112,.24)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.arc(0, 4 * s, (38 + tier * 10) * s, 0, TAU); ctx.stroke();
  }
  if (tier === 2) {
    for (const [x, y, h] of [[-38, 8, 26], [37, 8, 26], [-30, -8, 20], [31, -8, 20]]) {
      ctx.fillStyle = '#704a33'; ctx.fillRect((x - 5) * s, (y - h) * s, 10 * s, h * s);
      ctx.fillStyle = '#ffb45f'; ctx.beginPath(); ctx.arc(x * s, (y - h - 4) * s, 4 * s * fl, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = '#8c9290'; for (let i = 0; i < 5 + tier * 3; i++) { const angle = (i / (5 + tier * 3)) * TAU; const rr = 27 * ring; ctx.beginPath(); ctx.arc(Math.cos(angle) * rr * s, (Math.sin(angle) * rr * .48 + 8) * s, (7 + (i % 2)) * s, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#9e5b37'; ctx.lineWidth = (7 + tier) * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-23 * ring * s, 8 * s); ctx.lineTo(22 * ring * s, -8 * s); ctx.moveTo(-18 * ring * s, -8 * s); ctx.lineTo(25 * ring * s, 8 * s); ctx.stroke();
  if (tier >= 1) {
    ctx.strokeStyle = '#6f452f'; ctx.lineWidth = 6 * s;
    for (let i = 0; i < 3 + tier; i++) {
      const startX = (-20 + i * 9) * s;
      ctx.beginPath(); ctx.moveTo(startX, 12 * s); ctx.lineTo((18 - i * 8) * s, -22 * s); ctx.stroke();
    }
  }
  if (fire.lit) {
    const h = (8 + fl * 6 + tier * 7) * s;
    ctx.fillStyle = '#ff8f45'; ctx.beginPath(); ctx.moveTo(0, 11 * s); ctx.quadraticCurveTo(-24 * s, -8 * s, -5 * s, -30 * s - h); ctx.quadraticCurveTo(3 * s, -19 * s, 7 * s, -40 * s - h); ctx.quadraticCurveTo(28 * s, -13 * s, 7 * s, 10 * s); ctx.closePath(); ctx.fill();
    if (tier >= 1) { ctx.fillStyle = '#ff9d4c'; ctx.beginPath(); ctx.moveTo(-12 * s, 8 * s); ctx.quadraticCurveTo(-28 * s, -15 * s, -14 * s, -38 * s - h * .5); ctx.quadraticCurveTo(-2 * s, -18 * s, 1 * s, 7 * s); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.moveTo(3 * s, 8 * s); ctx.quadraticCurveTo(-8 * s, -8 * s, 4 * s, -24 * s - h * .7); ctx.quadraticCurveTo(15 * s, -8 * s, 5 * s, 8 * s); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (fire.lit) {
    ctx.setLineDash([5 * s, 6 * s]); ctx.strokeStyle = `rgba(255,190,112,${.4 + .18 * Math.sin(time * 7)})`; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(p.x, p.y, fire.radius * s * fl, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, `${label}  ${Math.ceil(fire.fuel)}%`, p.x, p.y + 43 * s, 9 * s, '#ffcc7e', '700', 'center');
  } else text(ctx, `${label} OUT · E ADD WOOD`, p.x, p.y + 43 * s, 9 * s, '#ff8790', '700', 'center');
}


function drawEmbers(ctx, fire, camera, time) {
  if (!fire?.lit) return;
  const p = point(camera, fire.x, fire.y); const s = camera.zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const t = (time * .9 + i / 16) % 1;
    const drift = (hash01(i * 3 + 5) - .5) * 60 * t;
    const ex = p.x + drift * s;
    const ey = p.y - t * 86 * s - 12 * s;
    const life = Math.pow(1 - t, 1.4);
    const r = (1.4 + hash01(i * 7 + 2) * 2.2) * s;
    ctx.globalAlpha = life;
    ctx.fillStyle = i % 3 === 0 ? '#ffe9a8' : '#ff9a52';
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, camera) {
  const p = point(camera, wolf.x, wolf.y); const s = camera.zoom;
  const alpha = Boolean(wolf.isAlpha);
  const scale = (alpha ? 1.5 : 1) * (1 + Math.sin(wolf.pulse * 4) * .06);
  const aura = alpha ? '#ff8d6d' : '#6bbed2';
  const inner = alpha ? 'rgba(255,120,92,.34)' : 'rgba(107,190,210,.34)';
  const outer = alpha ? 'rgba(171,55,58,0)' : 'rgba(45,103,146,0)';
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, (alpha ? 78 : 54) * s); glow.addColorStop(0, inner); glow.addColorStop(1, outer); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, (alpha ? 78 : 54) * s, 0, TAU); ctx.fill();
  if (alpha) {
    ctx.strokeStyle = `rgba(255,123,96,${.28 + .14 * Math.sin(wolf.pulse * 3)})`; ctx.lineWidth = 3 * s; ctx.setLineDash([7 * s, 8 * s]);
    ctx.beginPath(); ctx.arc(0, 4 * s, 42 * s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.fillStyle = alpha ? 'rgba(37,8,19,.97)' : 'rgba(5,9,23,.96)'; ctx.beginPath(); ctx.ellipse(0, 8 * s, 28 * s, 22 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20 * s, -3 * s); ctx.lineTo(-25 * s, -38 * s); ctx.lineTo(-5 * s, -23 * s); ctx.lineTo(5 * s, -24 * s); ctx.lineTo(26 * s, -38 * s); ctx.lineTo(20 * s, 0); ctx.closePath(); ctx.fill();
  if (alpha) { ctx.fillStyle = '#ffb268'; ctx.beginPath(); ctx.moveTo(-19 * s, -25 * s); ctx.lineTo(-25 * s, -40 * s); ctx.lineTo(-11 * s, -29 * s); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(19 * s, -25 * s); ctx.lineTo(26 * s, -40 * s); ctx.lineTo(11 * s, -29 * s); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = alpha ? '#ffb37b' : '#73d4d1'; ctx.beginPath(); ctx.ellipse(-10 * s, -13 * s, 4 * s, 7 * s, -.2, 0, TAU); ctx.ellipse(10 * s, -13 * s, 4 * s, 7 * s, .2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff4e8'; ctx.beginPath(); ctx.arc(-10 * s, -13 * s, 1.7 * s, 0, TAU); ctx.arc(10 * s, -13 * s, 1.7 * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = alpha ? '#b75750' : '#477693'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(-12 * s, 3 * s); ctx.quadraticCurveTo(0, 15 * s, 12 * s, 3 * s); ctx.stroke();
  ctx.restore();
  if (alpha) {
    const bw = 116 * s; const bx = p.x - bw / 2; const by = p.y - 82 * s;
    rounded(ctx, bx - 5 * s, by - 16 * s, bw + 10 * s, 25 * s, 6 * s, 'rgba(14,5,12,.9)', 'rgba(255,145,108,.55)');
    text(ctx, 'ALPHA WOLF', bx, by - 6 * s, 8 * s, '#ffbe94', '700');
    text(ctx, `${Math.ceil(wolf.health)} / ${wolf.maxHealth}`, bx + bw, by - 6 * s, 8 * s, '#ffe4d1', '700', 'right');
    rounded(ctx, bx, by + 2 * s, bw, 5 * s, 3, 'rgba(255,255,255,.1)');
    rounded(ctx, bx, by + 2 * s, Math.max(2 * s, bw * clamp(wolf.health / wolf.maxHealth, 0, 1)), 5 * s, 3, '#ff6b62');
  } else {
    if (wolf.health < wolf.maxHealth) {
      const bw = 58 * s;
      rounded(ctx, p.x - bw / 2, p.y - 64 * s, bw, 4 * s, 2, 'rgba(7,14,25,.72)');
      rounded(ctx, p.x - bw / 2, p.y - 64 * s, Math.max(2, bw * clamp(wolf.health / wolf.maxHealth, 0, 1)), 4 * s, 2, '#a86d75');
    }
    if (wolf.alert > .18) { rounded(ctx, p.x - 35 * s, p.y - 57 * s, 70 * s, 5 * s, 3, 'rgba(7,14,25,.72)'); rounded(ctx, p.x - 35 * s, p.y - 57 * s, 70 * s * wolf.alert, 5 * s, 3, '#6fd4d5'); }
  }
}

function drawDog(ctx, dog, camera, time) {
  if (!dog) return;
  const p = point(camera, dog.x, dog.y); const s = camera.zoom;
  const wag = Math.sin(time * 9) * .4;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(4,14,20,.45)'; ctx.beginPath(); ctx.ellipse(0, 17 * s, 22 * s, 6 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c98b52'; ctx.beginPath(); ctx.ellipse(0, 4 * s, 16 * s, 11 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e2aa6c'; ctx.beginPath(); ctx.ellipse(-4 * s, 1 * s, 10 * s, 7 * s, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c98b52'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14 * s, 2 * s); ctx.quadraticCurveTo(-24 * s, -6 * s + wag * 6 * s, -27 * s, -12 * s + wag * 9 * s); ctx.stroke();
  ctx.fillStyle = '#d99a5d'; ctx.beginPath(); ctx.ellipse(11 * s, -6 * s, 9 * s, 8 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8f5736'; ctx.beginPath(); ctx.moveTo(5 * s, -11 * s); ctx.lineTo(3 * s, -22 * s); ctx.lineTo(11 * s, -14 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(15 * s, -12 * s); ctx.lineTo(20 * s, -21 * s); ctx.lineTo(20 * s, -9 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a1712'; ctx.beginPath(); ctx.arc(15 * s, -7 * s, 1.6 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a1712'; ctx.beginPath(); ctx.arc(20 * s, -5 * s, 2 * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#a9653d'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-8 * s, 13 * s); ctx.lineTo(-9 * s, 19 * s); ctx.moveTo(7 * s, 13 * s); ctx.lineTo(7 * s, 19 * s); ctx.stroke();
  ctx.restore();
  if (dog.warning > 0) {
    const bob = Math.sin(time * 12) * 2 * s;
    ctx.save(); ctx.globalAlpha = clamp(dog.warning, 0, 1);
    rounded(ctx, p.x - 26 * s, p.y - 58 * s + bob, 52 * s, 18 * s, 9 * s, 'rgba(255,236,190,.94)', 'rgba(186,98,52,.9)');
    ctx.fillStyle = '#7a3a1f'; ctx.beginPath(); ctx.moveTo(p.x - 5 * s, p.y - 40 * s + bob); ctx.lineTo(p.x + 5 * s, p.y - 40 * s + bob); ctx.lineTo(p.x, p.y - 33 * s + bob); ctx.closePath(); ctx.fill();
    text(ctx, '!  WOOF', p.x, p.y - 49 * s + bob, 10 * s, '#7a3a1f', '700', 'center');
    ctx.restore();
  }
}

function drawTrap(ctx, trap, camera, time) {
  const p = point(camera, trap.x, trap.y); const s = camera.zoom;
  const spike = trap.type === 'spike';
  const faded = trap.uses <= 0;
  ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = faded ? .35 : 1;
  ctx.fillStyle = 'rgba(5,15,19,.55)'; ctx.beginPath(); ctx.ellipse(0, 9 * s, 27 * s, 9 * s, 0, 0, TAU); ctx.fill();
  if (spike) {
    ctx.fillStyle = '#513c31'; ctx.beginPath(); ctx.ellipse(0, 4 * s, 24 * s, 10 * s, 0, 0, TAU); ctx.fill();
    for (let i = -2; i <= 2; i++) {
      const lift = 15 + (i % 2 === 0 ? 6 : 0);
      ctx.fillStyle = i % 2 === 0 ? '#e9d9bd' : '#c8b08c';
      ctx.beginPath(); ctx.moveTo(i * 9 * s - 4 * s, 3 * s); ctx.lineTo(i * 9 * s, -lift * s); ctx.lineTo(i * 9 * s + 4 * s, 3 * s); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#b37252'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(0, 3 * s, 24 * s, .1, Math.PI - .1); ctx.stroke();
    text(ctx, `SPIKE ${trap.uses}`, 0, 21 * s, 7 * s, '#ffc09a', '700', 'center');
  } else {
    ctx.strokeStyle = '#c7b083'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.ellipse(0, 5 * s, 22 * s, 8 * s, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(159,217,229,${.7 + .2 * Math.sin(time * 4)})`; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.ellipse(0, 2 * s, 13 * s, 6 * s, .3, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#8ea978'; ctx.beginPath(); ctx.arc(-20 * s, 0, 3 * s, 0, TAU); ctx.arc(20 * s, 0, 3 * s, 0, TAU); ctx.fill();
    text(ctx, 'SNARE', 0, 21 * s, 7 * s, '#9fd9e5', '700', 'center');
  }
  ctx.restore();
}

function drawPlayer(ctx, player, camera, state) {
  const p = point(camera, player.x, player.y); const s = camera.zoom; const bob = Math.sin(player.bob) * 2 * s;
  ctx.save(); ctx.translate(p.x, p.y + bob); ctx.scale(player.facing, 1);
  const glow = ctx.createRadialGradient(26 * s, -2, 2, 26 * s, -2, 68 * s); glow.addColorStop(0, 'rgba(255,177,86,.42)'); glow.addColorStop(1, 'rgba(255,177,86,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(26 * s, -2, 68 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(4,15,21,.5)'; ctx.beginPath(); ctx.ellipse(0, 25 * s, 25 * s, 9 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d55e42'; ctx.beginPath(); ctx.moveTo(-18 * s, 20 * s); ctx.lineTo(-11 * s, -8 * s); ctx.lineTo(12 * s, -8 * s); ctx.lineTo(21 * s, 22 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#eaa768'; ctx.fillRect(-19 * s, 2 * s, 6 * s, 15 * s);
  ctx.fillStyle = '#f0bb78'; ctx.beginPath(); ctx.arc(0, -19 * s, 12 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e77a4f'; ctx.beginPath(); ctx.arc(0, -23 * s, 15 * s, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#16323a'; ctx.beginPath(); ctx.moveTo(-17 * s, -15 * s); ctx.lineTo(14 * s, -11 * s); ctx.lineTo(10 * s, -6 * s); ctx.lineTo(-15 * s, -9 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffcf7c'; ctx.beginPath(); ctx.arc(25 * s, 0, 7 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d08451'; ctx.lineWidth = 3 * s; ctx.stroke();
  if (state.inventory.count('tool') > 0) { ctx.strokeStyle = '#bfe4df'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-23 * s, 16 * s); ctx.lineTo(-32 * s, -3 * s); ctx.stroke(); ctx.fillStyle = '#d4f2e3'; ctx.fillRect(-37 * s, -7 * s, 10 * s, 5 * s); }
  ctx.restore();
  const status = `${Math.ceil(player.health)}  HP  ·  ${Math.ceil(player.warmth)}°`;
  text(ctx, status, p.x, p.y + 39 * s, 8 * s, '#f8d9b3', '700', 'center');
}

function drawRain(ctx, state, camera, width, height) {
  if (state.weather !== 'rain') return;
  ctx.save(); ctx.beginPath(); ctx.rect(0, camera.top, width, camera.bottom - camera.top); ctx.clip();
  const rainW = width + 60;
  const rainH = (camera.bottom - camera.top) + 60;
  for (let i = 0; i < 110; i++) {
    const x = (i * 83 + state.time * 145) % rainW - 30;
    const y = camera.top - 20 + ((i * 57 + state.time * 340) % Math.max(1, rainH));
    ctx.strokeStyle = i % 5 === 0 ? 'rgba(173,236,243,.62)' : 'rgba(126,205,222,.34)'; ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15); ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const phase = (state.time * .8 + i * .11) % 1;
    const sx = (hash01(i * 3 + 17) * width);
    const sy = camera.bottom - 8 - hash01(i * 5 + 23) * 46;
    const r = (1 + phase * 6) * camera.zoom;
    ctx.globalAlpha = (1 - phase) * .55;
    ctx.strokeStyle = 'rgba(190,240,246,.9)'; ctx.lineWidth = 1.4 * camera.zoom;
    ctx.beginPath(); ctx.ellipse(sx, sy, r * 2, r, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(190,240,246,.55)'; ctx.beginPath(); ctx.ellipse(sx - r * .7, sy + r * .5, r * 1.2, r * .5, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

function drawLeaves(ctx, state, camera, width, height) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, camera.top, width, camera.bottom - camera.top); ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 12; i++) {
    const t = (state.time * .045 + i * .083) % 1;
    const lx = camera.x + ((hash01(i * 7 + 31) * 1.35 + t) % 1) * (width / camera.zoom);
    const ly = camera.y + ((hash01(i * 11 + 37) + t * .55) % 1) * ((camera.bottom - camera.top) / camera.zoom);
    const p = point(camera, lx, ly);
    const sway = Math.sin(t * Math.PI * 5 + i * 1.7) * 7;
    const size = (2.6 + hash01(i * 13 + 41) * 2.6) * camera.zoom;
    ctx.globalAlpha = .16 + .2 * Math.sin(t * Math.PI);
    ctx.fillStyle = i % 3 === 0 ? '#c9f2d2' : '#8fd6a8';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + size * 1.4 + sway, p.y - size, p.x + size * 2 + sway, p.y - size * .2);
    ctx.quadraticCurveTo(p.x + size, p.y + size * .4, p.x, p.y);
    ctx.fill();
  }
  ctx.restore();
}

function drawVignette(ctx, camera, width, height, state) {
  const strength = state.phase === 'NIGHT' ? .58 : state.phase === 'DUSK' ? .34 : state.phase === 'DAWN' ? .22 : .14;
  const vg = ctx.createRadialGradient(width / 2, (camera.top + camera.bottom) / 2, Math.min(width, camera.bottom - camera.top) * .42, width / 2, (camera.top + camera.bottom) / 2, Math.max(width, camera.bottom - camera.top) * .72);
  vg.addColorStop(0, 'rgba(2,6,14,0)');
  vg.addColorStop(1, `rgba(2,6,14,${strength})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);
}

function drawWorld(ctx, state, camera, width, height) {
  drawBackground(ctx, camera, width, height, state);
  for (const [x, y, tint, scale] of [[325, 300, '#347761', 1.14], [585, 550, '#3e8062', 1.02], [685, 960, '#2f725c', 1.18], [1180, 230, '#3b805f', 1.08], [1510, 300, '#316b55', 1.2], [1780, 350, '#3f8462', 1.08], [1900, 850, '#356958', 1.18], [430, 900, '#387b61', 1.12]]) drawTree(ctx, point(camera, x, y), scale * camera.zoom, tint);
  for (const node of state.nodes) { if (node.type === 'wood' && !node.depleted) drawTree(ctx, point(camera, node.x, node.y - 26), .74 * camera.zoom, '#4c8a65'); drawNode(ctx, node, camera, node.id === state.focusNode); }
  for (const wall of state.walls) drawWall(ctx, wall, camera);
  drawShelter(ctx, state.shelter, camera); drawChest(ctx, state.chest, camera);
  if (state.phase === 'NIGHT' || state.phase === 'DUSK') {
    const alpha = state.phase === 'NIGHT' ? .66 : .31;
    ctx.fillStyle = `rgba(4,10,29,${alpha})`; ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const lights = [];
    if (state.campfire?.lit) lights.push([state.campfire.x, state.campfire.y, state.campfire.radius * flicker(state.time, 9, 3, .14), '#ffae61']);
    lights.push([state.player.x, state.player.y, 210 * flicker(state.time, 5, 7, .05), '#ffbd75']);
    for (const torch of state.torches) lights.push([torch.x, torch.y, torch.radius * flicker(state.time, 8, 11, .1), '#ffb45f']);
    for (const [x, y, radius, color] of lights) { const p = point(camera, x, y); const light = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, radius * camera.zoom); light.addColorStop(0, color === '#ffae61' ? 'rgba(255,183,96,.46)' : 'rgba(255,190,112,.3)'); light.addColorStop(.34, 'rgba(111,188,175,.16)'); light.addColorStop(1, 'rgba(70,136,179,0)'); ctx.fillStyle = light; ctx.fillRect(p.x - radius * camera.zoom, p.y - radius * camera.zoom, radius * 2 * camera.zoom, radius * 2 * camera.zoom); }
    ctx.restore();
  }
  drawVignette(ctx, camera, width, height, state);
  drawRain(ctx, state, camera, width, height);
  drawLeaves(ctx, state, camera, width, height);
  if (state.campfire) drawCampfire(ctx, state.campfire, camera, true, state.time);
  drawEmbers(ctx, state.campfire, camera, state.time);
  for (const torch of state.torches) { const p = point(camera, torch.x, torch.y); const fl = flicker(state.time, 8, 11, .18); ctx.fillStyle = '#ffd47b'; ctx.fillRect(p.x - 3, p.y - 19, 6, 23); ctx.fillStyle = '#ff8f45'; ctx.beginPath(); ctx.arc(p.x, p.y - 23, 9 * fl, 0, TAU); ctx.fill(); }
  for (const trap of state.traps ?? []) drawTrap(ctx, trap, camera, state.time);
  for (const wolf of state.wolves) drawWolf(ctx, wolf, camera);
  drawPlayer(ctx, state.player, camera, state);
  drawDog(ctx, state.dog, camera, state.time);
  for (const item of state.fx) { const p = point(camera, item.x, item.y); ctx.globalAlpha = Math.min(1, item.timer); text(ctx, item.text, p.x, p.y, 11, item.color, '700', 'center'); ctx.globalAlpha = 1; }
  if (state.actionHint && !state.over && !state.victory) {
    const p = point(camera, state.player.x, state.player.y);
    rounded(ctx, p.x - 100, p.y - 72, 200, 24, 12, 'rgba(4,15,21,.8)', 'rgba(255,214,142,.4)');
    text(ctx, state.actionHint, p.x, p.y - 60, 9, '#ffe2a3', '700', 'center');
  }
}

function bar(ctx, x, y, w, value, color, time = 0) {
  rounded(ctx, x, y, w, 8, 4, 'rgba(1,10,17,.75)');
  const fill = w * clamp(value / 100, 0, 1);
  if (fill <= 0) return;
  rounded(ctx, x, y, Math.max(3, fill), 8, 4, color);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(3, fill), 8, 4); ctx.clip();
  const shine = ((time * .35) % 1) * (fill + 24) - 12;
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.fillRect(x + shine, y, 7, 8);
  ctx.restore();
}

function statIcon(ctx, x, y, glyph, color) {
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
  text(ctx, glyph, x, y + .5, 13, color, '700', 'center');
}

function drawPhaseDial(ctx, state, x, y, time) {
  const phaseColor = state.phase === 'NIGHT' ? '#bda0ff' : state.phase === 'DUSK' ? '#ffad6a' : state.phase === 'DAWN' ? '#ffbd83' : '#75d6bd';
  const sun = (state.time / DAY_LENGTH) % 1;
  rounded(ctx, x, y, 162, 32, 16, 'rgba(255,255,255,.055)', phaseColor);
  ctx.save();
  ctx.translate(x + 18, y + 16);
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.stroke();
  ctx.strokeStyle = phaseColor; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 9, -Math.PI / 2, -Math.PI / 2 + TAU * sun); ctx.stroke();
  const icon = state.phase === 'NIGHT' ? '☾' : '☀';
  text(ctx, icon, 0, .5, 10, phaseColor, '700', 'center');
  ctx.restore();
  text(ctx, state.phase, x + 36, y + 16, 10, phaseColor, '700');
  const minutes = Math.floor(sun * 24 * 60);
  const clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  text(ctx, `DAY ${state.day} · ${clock}`, x + 152, y + 16, 10, COLORS.paper, '700', 'right');
  const trackX = x; const trackY = y + 42; const trackW = 162;
  rounded(ctx, trackX, trackY, trackW, 4, 2, 'rgba(255,255,255,.09)');
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (const f of [.15, .58, .75]) ctx.fillRect(trackX + trackW * f, trackY - 1, 1, 6);
  const marker = clamp(sun, 0, 1);
  ctx.fillStyle = phaseColor;
  ctx.beginPath(); ctx.arc(trackX + trackW * marker, trackY + 2, 3.4, 0, TAU); ctx.fill();
}

function drawTop(ctx, state, width, smooth) {
  ctx.fillStyle = 'rgba(4,14,22,.98)'; ctx.fillRect(0, 0, width, 112);
  ctx.strokeStyle = 'rgba(129,220,193,.24)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 111.5); ctx.lineTo(width, 111.5); ctx.stroke();
  const compact = width < 1200;
  text(ctx, 'ASHLIGHT', 24, 22, 17, '#f4d59d', '700'); text(ctx, 'EMBERFALL', 24, 48, 25, COLORS.paper, '700');
  text(ctx, 'SURVIVAL RUN', 24, 80, 9, '#7dc8b5', '700');
  text(ctx, compact ? `SURVIVE ${GOAL_NIGHTS} NIGHTS · ${state.nights}/${GOAL_NIGHTS}` : `GOAL · SURVIVE ${GOAL_NIGHTS} NIGHTS · ${state.nights}/${GOAL_NIGHTS}`, 205, 23, 12, '#f5d59c', '700');
  text(ctx, 'gather  →  craft  →  build  →  defend', 205, 46, 11, COLORS.muted, '400');
  const phaseX = compact ? 360 : 390;
  drawPhaseDial(ctx, state, phaseX, 15, state.time);
  text(ctx, state.weather === 'rain' ? 'RAIN · warmth drains faster' : state.weather === 'frost' ? 'FROST · lake freezes over' : state.phase === 'NIGHT' ? 'shadow wolves are hunting' : 'clear weather · gather while safe', phaseX, 82, 10, state.weather === 'rain' ? '#9fd9e5' : state.weather === 'frost' ? '#bfe8ff' : state.phase === 'NIGHT' ? '#e29ed2' : COLORS.muted, '400');
  const stats = [
    ['♥', 'HEALTH', state.player.health, '#eb6c72', '#ffd1c0'], ['◒', 'HUNGER', state.player.hunger, '#d6a85e', '#ffe2a3'],
    ['ϟ', 'STAMINA', state.player.stamina, '#67c6b7', '#b9f1df'], ['♨', 'WARMTH', state.player.warmth, '#f08a62', '#ffc79c'],
  ];
  const cardWidth = compact ? 118 : 138;
  const cardStep = compact ? 126 : 148;
  const start = compact ? width - (cardStep * 3 + cardWidth + 16) : Math.max(565, width - 600);
  stats.forEach(([icon, label, value, color, numberColor], i) => {
    const x = start + i * cardStep;
    const shown = smooth ? smooth[label.toLowerCase()] ?? value : value;
    rounded(ctx, x, 14, cardWidth, 80, 9, 'rgba(255,255,255,.055)');
    statIcon(ctx, x + 18, 30, icon, color);
    text(ctx, label, x + 34, 30, 9, color, '700');
    text(ctx, `${Math.ceil(shown)}`, x + cardWidth - 12, 30, 14, numberColor, '700', 'right');
    bar(ctx, x + 12, 47, cardWidth - 24, shown, color, state.time);
    const stateWord = shown < 25 ? 'CRITICAL' : shown < 55 ? 'PRESSURE' : 'STABLE';
    text(ctx, stateWord, x + 12, 72, 8, shown < 25 ? '#ff8992' : '#759a95', '700');
    const pips = Math.round(clamp(shown / 100, 0, 1) * 5);
    for (let p = 0; p < 5; p++) { ctx.fillStyle = p < pips ? color : 'rgba(255,255,255,.12)'; ctx.fillRect(x + cardWidth - 12 - (p + 1) * 7, 68, 4, 4); }
  });
}

function drawTitle(ctx, state, width, height, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#071826'); grad.addColorStop(.55, '#0c2430'); grad.addColorStop(1, '#1a1510');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, width, height);
  const fireGlow = ctx.createRadialGradient(width * .5, height * .72, 20, width * .5, height * .72, Math.max(width, height) * .6);
  fireGlow.addColorStop(0, 'rgba(255,150,70,.24)'); fireGlow.addColorStop(1, 'rgba(255,120,50,0)');
  ctx.fillStyle = fireGlow; ctx.fillRect(0, 0, width, height);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const t = (time * (.06 + hash01(i * 3 + 1) * .08) + i / 46) % 1;
    const ex = ((hash01(i * 7 + 13) * .92 + .04) * width) + Math.sin(time * .7 + i) * 14;
    const ey = height * (.94 - t * .86);
    ctx.globalAlpha = Math.pow(1 - t, 1.5) * (.5 + hash01(i * 5 + 3) * .5);
    ctx.fillStyle = i % 4 === 0 ? '#ffe9a8' : '#ff9a52';
    const r = (1.2 + hash01(i * 11 + 7) * 2.2) * (0.8 + t);
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
  const cx = width / 2;
  const titleY = height * .3;
  text(ctx, 'A S H L I G H T', cx, titleY, Math.min(22, width * .022), '#f4d59d', '700', 'center');
  text(ctx, 'EMBERFALL', cx, titleY + Math.min(62, width * .058), Math.min(76, width * .082), COLORS.paper, '700', 'center');
  ctx.strokeStyle = 'rgba(255,190,112,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 130, titleY + Math.min(98, width * .092)); ctx.lineTo(cx + 130, titleY + Math.min(98, width * .092)); ctx.stroke();
  text(ctx, 'SURVIVE 7 NIGHTS', cx, titleY + Math.min(126, width * .118), Math.min(20, width * .02), '#ffbd70', '700', 'center');
  const list = [['WASD / ARROWS', 'move'], ['E', 'gather & feed fire'], ['C', 'craft'], ['B', 'build'], ['F', 'eat'], ['T', 'light torch'], ['I', 'open craft kit'], ['R', 'restart after death']];
  const listY = height * .55;
  const colW = Math.min(230, width * .26);
  const left = cx - colW;
  list.forEach(([key, action], i) => {
    const xx = left + (i % 2) * colW; const yy = listY + Math.floor(i / 2) * 27;
    text(ctx, key, xx + colW - 16, yy, 11, '#ffd18b', '700', 'right');
    text(ctx, action, xx + 8, yy, 11, '#b7d8c8', '400', 'left');
  });
  const pulse = .55 + .45 * Math.sin(time * 2.6);
  ctx.globalAlpha = pulse;
  text(ctx, 'CLICK OR PRESS ENTER TO BEGIN', cx, height * .8, Math.min(16, width * .016), '#ffe2a3', '700', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'keep the ember alive · seven nights · one run', cx, height * .86, 10, COLORS.muted, '400', 'center');
}

function drawInventory(ctx, state, width, height) {
  const y = height - 104;
  ctx.fillStyle = 'rgba(4,14,22,.98)'; ctx.fillRect(0, y, width, height - y);
  ctx.strokeStyle = 'rgba(129,220,193,.24)'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  text(ctx, 'INVENTORY  ·  GATHERED MATERIALS', 24, y + 16, 9, '#8eb8ad', '700');
  const short = { wood: 'WOOD', stone: 'STONE', berries: 'BERRIES', fiber: 'FIBER', cooked: 'MEAL', torch: 'TORCH', tool: 'TOOL' };
  state.inventory.order.forEach((name, index) => {
    const x = 22 + index * 76; const active = name === 'cooked' || name === 'torch';
    rounded(ctx, x, y + 27, 66, 52, 8, active ? 'rgba(255,159,87,.12)' : 'rgba(255,255,255,.06)', active ? 'rgba(255,177,93,.58)' : 'rgba(255,255,255,.12)');
    const color = name === 'berries' || name === 'cooked' ? '#f0a2ca' : name === 'torch' ? '#ffc072' : name === 'tool' ? '#bfe4df' : '#9ad5c4';
    text(ctx, state.inventory.symbol(name), x + 19, y + 52, 19, color, '700', 'center');
    text(ctx, String(state.inventory.count(name)), x + 56, y + 47, 14, COLORS.paper, '700', 'right');
    text(ctx, short[name], x + 33, y + 72, 8, COLORS.muted, '700', 'center');
  });
  text(ctx, `CARRY  ${state.inventory.total()}`, 24, height - 9, 9, '#6f9894', '700');
  const action = state.lastAction.length > 62 ? `${state.lastAction.slice(0, 60)}…` : state.lastAction;
  text(ctx, action, 590, height - 27, 11, '#b7d8c8', '400', 'center');
  text(ctx, 'last field note', 590, height - 10, 8, '#628e8a', '400', 'center');
}

function panelBox(ctx, width, height) {
  return { x: width - PANEL_W - PANEL_GAP, y: 126, w: PANEL_W, h: height - 244 };
}

function drawFieldPanel(ctx, state, box) {
  const { x, y, w, h } = box;
  text(ctx, 'FIELD KIT', x + 18, y + 24, 15, COLORS.paper, '700'); text(ctx, 'your next decision changes the night', x + 18, y + 45, 10, COLORS.muted, '400');
  ctx.strokeStyle = 'rgba(126,213,187,.16)'; ctx.beginPath(); ctx.moveTo(x + 16, y + 62); ctx.lineTo(x + w - 16, y + 62); ctx.stroke();
  text(ctx, 'THE LOOP', x + 18, y + 84, 10, '#f4d59d', '700');
  const loop = [['1', 'GATHER', 'trees · rocks · bushes'], ['2', 'CRAFT', 'tools · food · light'], ['3', 'BUILD', 'camp · shelter · storage'], ['4', 'DEFEND', 'firelight vs wolves']];
  loop.forEach(([n, title, desc], i) => { const yy = y + 111 + i * 31; rounded(ctx, x + 18, yy - 11, 22, 22, 6, 'rgba(255,177,93,.14)'); text(ctx, n, x + 29, yy, 10, '#ffbd70', '700', 'center'); text(ctx, title, x + 52, yy - 4, 10, '#dff2dc', '700'); text(ctx, desc, x + 52, yy + 10, 9, COLORS.muted, '400'); });
  ctx.strokeStyle = 'rgba(126,213,187,.16)'; ctx.beginPath(); ctx.moveTo(x + 16, y + 253); ctx.lineTo(x + w - 16, y + 253); ctx.stroke();
  text(ctx, 'CAMP STATUS', x + 18, y + 277, 10, '#f4d59d', '700');
  const buildings = [
    ['CAMPFIRE', state.campfire ? (state.campfire.lit ? `LIT  ${Math.ceil(state.campfire.fuel)}%` : 'OUT') : 'CRAFT FROM KIT', state.campfire?.lit ? '#ffbd70' : '#9b8580'],
    ['SHELTER', state.shelter ? 'BUILT · HEALS' : 'NOT BUILT', state.shelter ? '#8de4aa' : '#9b8580'],
    ['STORAGE', state.chest ? 'READY · PRESS E' : 'NOT BUILT', state.chest ? '#8dd69d' : '#9b8580'],
    ['WEATHER', state.weather === 'rain' ? 'RAIN · COLD' : 'CLEAR · GATHER', state.weather === 'rain' ? '#9fd9e5' : '#75d6bd'],
  ];
  buildings.forEach(([name, value, color], i) => { const yy = y + 306 + i * 31; text(ctx, name, x + 20, yy, 9, COLORS.muted, '700'); text(ctx, value, x + w - 18, yy, 10, color, '700', 'right'); });
  rounded(ctx, x + 16, y + h - 62, w - 32, 42, 8, 'rgba(255,159,87,.09)', 'rgba(255,190,112,.25)');
  text(ctx, `NIGHT PROGRESS  ${state.nights} / ${GOAL_NIGHTS}`, x + 28, y + h - 45, 10, '#ffcd86', '700');
  text(ctx, state.phase === 'NIGHT' ? 'stay inside firelight' : 'make a plan before dusk', x + 28, y + h - 28, 9, COLORS.muted, '400');
}

function craftRowHeight(box) { return Math.max(22, Math.min(55, (box.h - 122) / RECIPE_ORDER.length)); }

function drawCraftPanel(ctx, state, box) {
  const { x, y, w, h } = box;
  const rowH = craftRowHeight(box);
  const compact = rowH < 38;
  const start = y + 64;
  text(ctx, 'CRAFTING MENU', x + 18, y + 24, 15, COLORS.paper, '700');
  text(ctx, 'tiers · traps · gear · the next night', x + 18, y + 45, 10, COLORS.muted, '400');
  text(ctx, 'CLICK RECIPE  ·  C CRAFT  ·  I CLOSE', x + w - 18, y + 24, 8, '#ffbd70', '700', 'right');
  RECIPE_ORDER.forEach((id, i) => {
    const recipe = RECIPES[id]; const yy = start + i * rowH; const selected = state.selectedRecipe === id; const affordable = canCraft(state.inventory, recipe);
    rounded(ctx, x + 12, yy + 1, w - 24, rowH - 3, compact ? 6 : 8, selected ? 'rgba(255,159,87,.16)' : 'rgba(255,255,255,.045)', selected ? 'rgba(255,190,112,.72)' : 'rgba(255,255,255,.1)');
    text(ctx, `${selected ? '◆' : '◇'}  ${recipe.name.toUpperCase()}`, x + 24, yy + (compact ? 9 : 13), compact ? 8 : 10, selected ? '#ffd18b' : COLORS.paper, '700');
    if (!compact) text(ctx, recipe.short, x + 24, yy + 28, 9, COLORS.muted, '400');
    text(ctx, costText(recipe.costs).toUpperCase(), x + w - 24, yy + rowH - (compact ? 8 : 10), compact ? 7 : 8, affordable ? '#8de4aa' : '#ad817d', '700', 'right');
  });
  rounded(ctx, x + 12, y + h - 49, w - 24, 36, 8, 'rgba(44,111,96,.2)', 'rgba(126,213,187,.24)');
  text(ctx, `PACK  ·  ${state.inventory.count('wood')} wood  ${state.inventory.count('stone')} stone  ${state.inventory.count('berries')} berries  ${state.inventory.count('fiber')} fiber`, x + 22, y + h - 31, 8, '#b7d8c8', '700');
}

function recipeMetrics(width, height) {
  const box = panelBox(null, width, height);
  return { box, start: box.y + 64, rowH: craftRowHeight(box) };
}

function drawPanel(ctx, state, width, height) {
  const box = panelBox(ctx, width, height);
  rounded(ctx, box.x, box.y, box.w, box.h, 13, 'rgba(6,22,29,.94)', 'rgba(126,213,187,.32)');
  if (state.panel === 'craft') drawCraftPanel(ctx, state, box); else drawFieldPanel(ctx, state, box);
}

function drawMessage(ctx, state, width, height) {
  if (state.messageTimer <= 0 && !state.over && !state.victory) return;
  const y = height - 145;
  rounded(ctx, width * .22, y, width * .56, 34, 17, 'rgba(4,15,21,.88)', 'rgba(255,190,112,.36)');
  text(ctx, state.message, width * .5, y + 17, 11, state.flash?.color ?? '#d5e4d5', '700', 'center');
}

function finalScore(state) {
  const tier = state.campfireTier ?? state.campfire?.tier ?? 0;
  return Math.round((state.nights ?? 0) * 1500 + (state.day ?? 1) * 120 + state.inventory.total() * 15 + tier * 400 + (state.shelter ? 450 : 0) + (state.walls?.length ?? 0) * 80 + (state.alphaSpawned && !state.alpha ? 800 : 0));
}

function drawOverlay(ctx, state, width, height) {
  if (!state.over && !state.victory) return;
  const cx = width / 2; const cy = height / 2;
  const w = Math.min(540, width - 80); const h = 330;
  const top = cy - h / 2;
  const accent = state.victory ? '#8de4aa' : '#ff6b77';
  const tier = state.campfireTier ?? state.campfire?.tier ?? 0;
  const tierName = state.campfire?.tierName ?? ['none', 'campfire', 'hearth', 'lodge'][state.campfire ? tier + 1 : 0];
  ctx.fillStyle = 'rgba(3,8,15,.74)'; ctx.fillRect(0, 0, width, height);
  rounded(ctx, cx - w / 2, top, w, h, 18, 'rgba(8,22,29,.98)', state.victory ? 'rgba(141,228,170,.72)' : 'rgba(255,107,119,.72)');
  text(ctx, state.victory ? 'SEVEN NIGHTS SURVIVED' : 'THE EMBER WENT OUT', cx, top + 42, 24, state.victory ? '#a7efbd' : '#ff9b9e', '700', 'center');
  text(ctx, state.victory ? 'You survived night 7. The marsh has a new dawn.' : 'Health and warmth reached zero. The marsh goes quiet.', cx, top + 72, 12, COLORS.paper, '400', 'center');
  ctx.strokeStyle = 'rgba(126,213,187,.22)'; ctx.beginPath(); ctx.moveTo(cx - w / 2 + 24, top + 94); ctx.lineTo(cx + w / 2 - 24, top + 94); ctx.stroke();
  const left = cx - w / 2 + 34; const right = cx + 18;
  const rows = [
    ['NIGHTS SURVIVED', `${state.nights ?? 0} / ${GOAL_NIGHTS}`, state.victory ? '#a7efbd' : '#ffcd86'],
    ['DAY REACHED', `Day ${state.day ?? 1}`, COLORS.paper],
    ['FINAL FIRE', tierName.toUpperCase(), '#ffbd70'],
    ['SUPPLIES CARRIED', `${state.inventory.total()}`, '#9ad5c4'],
    ['SHELTER', state.shelter ? 'STANDING' : 'NONE', state.shelter ? '#8de4aa' : '#9b8580'],
    ['WALLS STANDING', `${state.walls?.length ?? 0}`, '#b9d4c6'],
  ];
  rows.forEach(([label, value, color], i) => {
    const xx = i % 2 === 0 ? left : right;
    const yy = top + 124 + Math.floor(i / 2) * 28;
    text(ctx, label, xx, yy, 9, COLORS.muted, '700');
    text(ctx, value, xx + (w / 2 - 52), yy, 11, color, '700', 'right');
  });
  rounded(ctx, cx - 118, top + 218, 236, 56, 10, 'rgba(255,159,87,.1)', 'rgba(255,190,112,.34)');
  text(ctx, 'FINAL SCORE', cx, top + 233, 9, '#ffcd86', '700', 'center');
  text(ctx, String(finalScore(state)), cx, top + 258, 25, '#ffe2a3', '700', 'center');
  const pulse = .72 + .28 * Math.sin(performance.now() / 300);
  ctx.globalAlpha = pulse;
  text(ctx, state.victory ? 'PRESS R OR CLICK TO BEGIN A NEW RUN' : 'PRESS R OR CLICK TO REKINDLE THE RUN', cx, top + h - 20, 10, COLORS.muted, '700', 'center');
  ctx.globalAlpha = 1;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const smooth = { health: 100, hunger: 82, stamina: 100, warmth: 86 };
  let last = 0;
  function draw(state) {
    const now = performance.now() / 1000;
    const dt = last ? clamp(now - last, 0, .1) : 1 / 60;
    last = now;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(800, rect.width); const height = Math.max(560, rect.height);
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) { canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!state.started) { drawTitle(ctx, state, width, height, now); return; }
    const camera = worldCamera(state, width, height);
    const shake = state.shake ?? 0;
    if (shake > 0) {
      const amp = Math.min(12, shake * 24);
      ctx.save();
      ctx.translate(Math.sin(now * 93) * amp, Math.cos(now * 77) * amp * .7);
      drawWorld(ctx, state, camera, width, height);
      ctx.restore();
    } else drawWorld(ctx, state, camera, width, height);
    const ease = Math.min(1, dt * 7.5);
    for (const key of ['health', 'hunger', 'stamina', 'warmth']) smooth[key] += (state.player[key] - smooth[key]) * ease;
    drawTop(ctx, state, width, smooth);
    drawPanel(ctx, state, width, height);
    drawInventory(ctx, state, width, height);
    drawMessage(ctx, state, width, height);
    drawOverlay(ctx, state, width, height);
  }
  return { draw, worldCamera };
}

export function screenToWorld(x, y, state, width, height) {
  const camera = worldCamera(state, width, height);
  return { x: x / camera.zoom + camera.x, y: (y - camera.top) / camera.zoom + camera.y };
}

export function panelRecipeAt(x, y, width, height) {
  const { box, start, rowH } = recipeMetrics(width, height);
  if (x < box.x + 12 || x > box.x + box.w - 12 || y < start || y >= start + rowH * RECIPE_ORDER.length) return null;
  const index = Math.floor((y - start) / rowH);
  return RECIPE_ORDER[index] ?? null;
}
