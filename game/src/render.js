import { COLORS, DAY_LENGTH, WALL, WORLD, GOAL_NIGHTS } from './config.js';
import { RECIPES, canCraft, costText } from './crafting.js';

const TAU = Math.PI * 2;
const PANEL_W = 360;
const PANEL_GAP = 20;
const RECIPE_ORDER = ['campfire', 'torch', 'shelter', 'wall', 'cooked', 'tool', 'chest'];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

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

function drawBackground(ctx, camera, width, height, state) {
  const topColor = state.phase === 'NIGHT' ? '#09172c' : state.phase === 'DUSK' ? '#3a3044' : state.phase === 'DAWN' ? '#4b5360' : '#1e504c';
  const bottomColor = state.phase === 'NIGHT' ? '#101f34' : state.phase === 'DUSK' ? '#283943' : state.phase === 'DAWN' ? '#2c5756' : '#173b42';
  const gradient = ctx.createLinearGradient(0, camera.top, 0, camera.bottom);
  gradient.addColorStop(0, topColor); gradient.addColorStop(1, bottomColor);
  ctx.fillStyle = gradient; ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, camera.top, width, camera.bottom - camera.top); ctx.clip();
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
  const river = [point(camera, 160, 260), point(camera, 470, 360), point(camera, 720, 315), point(camera, 930, 420), point(camera, 1230, 395), point(camera, 1510, 520), point(camera, 1810, 445), point(camera, 2210, 560)];
  ctx.beginPath(); ctx.moveTo(river[0].x, river[0].y);
  for (let i = 1; i < river.length; i++) ctx.lineTo(river[i].x, river[i].y);
  ctx.lineWidth = 76 * camera.zoom; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(17,91,119,.72)'; ctx.stroke();
  ctx.lineWidth = 2 * camera.zoom; ctx.strokeStyle = 'rgba(109,225,215,.42)'; ctx.stroke();
  for (let i = 0; i < 22; i++) {
    const x = (i * 173 + 120) % WORLD.width;
    const y = (i * 97 + 150) % WORLD.height;
    const p = point(camera, x, y);
    ctx.strokeStyle = 'rgba(128,220,179,.24)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, (8 + i % 4) * camera.zoom, 0, Math.PI); ctx.stroke();
    if (i % 3 === 0) { ctx.fillStyle = 'rgba(5,26,31,.25)'; ctx.beginPath(); ctx.arc(p.x + 12, p.y + 7, 5 * camera.zoom, 0, TAU); ctx.fill(); }
  }
  const skyX = camera.x + width / camera.zoom * .2;
  const skyY = camera.y + 115;
  const sun = point(camera, skyX, skyY);
  if (state.phase === 'NIGHT') {
    ctx.fillStyle = '#d5edff'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 23 * camera.zoom, 0, TAU); ctx.fill();
    ctx.fillStyle = topColor; ctx.beginPath(); ctx.arc(sun.x + 9 * camera.zoom, sun.y - 5 * camera.zoom, 21 * camera.zoom, 0, TAU); ctx.fill();
    for (let i = 0; i < 32; i++) { const sx = (i * 137 + 27) % Math.max(1, width); const sy = camera.top + 24 + ((i * 71) % Math.max(1, camera.bottom - camera.top - 45)); ctx.fillStyle = i % 4 === 0 ? '#d7f4ee' : '#82aebe'; ctx.globalAlpha = .3 + (i % 4) * .12; ctx.fillRect(sx, sy, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2); }
    ctx.globalAlpha = 1;
  } else {
    const sunColor = state.phase === 'DAWN' ? '#ffb477' : state.phase === 'DUSK' ? '#ff946a' : '#ffe39b';
    const glow = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 80 * camera.zoom);
    glow.addColorStop(0, 'rgba(255,226,164,.42)'); glow.addColorStop(1, 'rgba(255,182,102,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sun.x, sun.y, 80 * camera.zoom, 0, TAU); ctx.fill();
    ctx.fillStyle = sunColor; ctx.beginPath(); ctx.arc(sun.x, sun.y, 22 * camera.zoom, 0, TAU); ctx.fill();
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

function drawCampfire(ctx, fire, camera, bright = true) {
  if (!fire) return;
  const p = point(camera, fire.x, fire.y); const s = camera.zoom;
  ctx.save(); ctx.translate(p.x, p.y);
  if (bright && fire.lit) {
    ctx.globalAlpha = .18; const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 60 * s); glow.addColorStop(0, '#ffcf79'); glow.addColorStop(1, 'rgba(255,137,67,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 60 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(5,17,20,.55)'; ctx.beginPath(); ctx.ellipse(0, 19 * s, 42 * s, 11 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8c9290'; for (const [x, y] of [[-25, 8], [-8, 14], [12, 13], [27, 6], [0, 5]]) { ctx.beginPath(); ctx.arc(x * s, y * s, 8 * s, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#9e5b37'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-23 * s, 8 * s); ctx.lineTo(22 * s, -8 * s); ctx.moveTo(-18 * s, -8 * s); ctx.lineTo(25 * s, 8 * s); ctx.stroke();
  if (fire.lit) { ctx.fillStyle = '#ff8f45'; ctx.beginPath(); ctx.moveTo(0, 11 * s); ctx.quadraticCurveTo(-20 * s, -8 * s, -5 * s, -30 * s); ctx.quadraticCurveTo(3 * s, -19 * s, 7 * s, -40 * s); ctx.quadraticCurveTo(24 * s, -13 * s, 7 * s, 10 * s); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.moveTo(3 * s, 8 * s); ctx.quadraticCurveTo(-8 * s, -8 * s, 4 * s, -24 * s); ctx.quadraticCurveTo(15 * s, -8 * s, 5 * s, 8 * s); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  if (fire.lit) {
    ctx.setLineDash([5 * s, 6 * s]); ctx.strokeStyle = 'rgba(255,190,112,.55)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(p.x, p.y, fire.radius * s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, `FIRELIGHT  ${Math.ceil(fire.fuel)}%`, p.x, p.y + 43 * s, 9 * s, '#ffcc7e', '700', 'center');
  } else text(ctx, 'FIRE OUT · E ADD WOOD', p.x, p.y + 43 * s, 9 * s, '#ff8790', '700', 'center');
}

function drawWolf(ctx, wolf, camera) {
  const p = point(camera, wolf.x, wolf.y); const s = camera.zoom; const pulse = 1 + Math.sin(wolf.pulse * 4) * .06;
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(pulse, pulse);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 54 * s); glow.addColorStop(0, 'rgba(107,190,210,.34)'); glow.addColorStop(1, 'rgba(45,103,146,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 54 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(5,9,23,.96)'; ctx.beginPath(); ctx.ellipse(0, 8 * s, 28 * s, 22 * s, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-20 * s, -3 * s); ctx.lineTo(-25 * s, -38 * s); ctx.lineTo(-5 * s, -23 * s); ctx.lineTo(5 * s, -24 * s); ctx.lineTo(26 * s, -38 * s); ctx.lineTo(20 * s, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#73d4d1'; ctx.beginPath(); ctx.ellipse(-10 * s, -13 * s, 4 * s, 7 * s, -.2, 0, TAU); ctx.ellipse(10 * s, -13 * s, 4 * s, 7 * s, .2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e9ffff'; ctx.beginPath(); ctx.arc(-10 * s, -13 * s, 1.7 * s, 0, TAU); ctx.arc(10 * s, -13 * s, 1.7 * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#477693'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(-12 * s, 3 * s); ctx.quadraticCurveTo(0, 15 * s, 12 * s, 3 * s); ctx.stroke();
  ctx.restore();
  if (wolf.alert > .18) { rounded(ctx, p.x - 35 * s, p.y - 57 * s, 70 * s, 5 * s, 3, 'rgba(7,14,25,.72)'); rounded(ctx, p.x - 35 * s, p.y - 57 * s, 70 * s * wolf.alert, 5 * s, 3, '#6fd4d5'); }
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

function drawRain(ctx, width, height, state) {
  if (state.weather !== 'rain') return;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 112, width, height - 216); ctx.clip();
  for (let i = 0; i < 110; i++) {
    const x = (i * 83 + state.time * 145) % width;
    const y = 120 + ((i * 57 + state.time * 340) % Math.max(1, height - 250));
    ctx.strokeStyle = i % 5 === 0 ? 'rgba(173,236,243,.62)' : 'rgba(126,205,222,.34)'; ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15); ctx.stroke();
  }
  ctx.restore();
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
    if (state.campfire?.lit) lights.push([state.campfire.x, state.campfire.y, state.campfire.radius, '#ffae61']);
    lights.push([state.player.x, state.player.y, 210, '#ffbd75']);
    for (const torch of state.torches) lights.push([torch.x, torch.y, torch.radius, '#ffb45f']);
    for (const [x, y, radius, color] of lights) { const p = point(camera, x, y); const light = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, radius * camera.zoom); light.addColorStop(0, color === '#ffae61' ? 'rgba(255,183,96,.46)' : 'rgba(255,190,112,.3)'); light.addColorStop(.34, 'rgba(111,188,175,.16)'); light.addColorStop(1, 'rgba(70,136,179,0)'); ctx.fillStyle = light; ctx.fillRect(p.x - radius * camera.zoom, p.y - radius * camera.zoom, radius * 2 * camera.zoom, radius * 2 * camera.zoom); }
    ctx.restore();
  }
  drawRain(ctx, width, height, state);
  if (state.campfire) drawCampfire(ctx, state.campfire, camera, true);
  for (const torch of state.torches) { const p = point(camera, torch.x, torch.y); ctx.fillStyle = '#ffd47b'; ctx.fillRect(p.x - 3, p.y - 19, 6, 23); ctx.fillStyle = '#ff8f45'; ctx.beginPath(); ctx.arc(p.x, p.y - 23, 9, 0, TAU); ctx.fill(); }
  for (const wolf of state.wolves) drawWolf(ctx, wolf, camera);
  drawPlayer(ctx, state.player, camera, state);
  for (const item of state.fx) { const p = point(camera, item.x, item.y); ctx.globalAlpha = Math.min(1, item.timer); text(ctx, item.text, p.x, p.y, 11, item.color, '700', 'center'); ctx.globalAlpha = 1; }
  if (state.actionHint && !state.over && !state.victory) {
    const p = point(camera, state.player.x, state.player.y);
    rounded(ctx, p.x - 100, p.y - 72, 200, 24, 12, 'rgba(4,15,21,.8)', 'rgba(255,214,142,.4)');
    text(ctx, state.actionHint, p.x, p.y - 60, 9, '#ffe2a3', '700', 'center');
  }
}

function bar(ctx, x, y, w, value, color) {
  rounded(ctx, x, y, w, 8, 4, 'rgba(1,10,17,.75)');
  rounded(ctx, x, y, w * clamp(value / 100, 0, 1), 8, 4, color);
}

function drawTop(ctx, state, width) {
  ctx.fillStyle = 'rgba(4,14,22,.98)'; ctx.fillRect(0, 0, width, 112);
  ctx.strokeStyle = 'rgba(129,220,193,.24)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 111.5); ctx.lineTo(width, 111.5); ctx.stroke();
  const compact = width < 1200;
  text(ctx, 'ASHLIGHT', 24, 24, 18, '#f4d59d', '700'); text(ctx, 'EMBERFALL', 24, 51, 25, COLORS.paper, '700');
  text(ctx, 'SURVIVAL RUN', 24, 83, 9, '#7dc8b5', '700');
  text(ctx, compact ? `GOAL  ·  ${GOAL_NIGHTS} NIGHTS  ·  ${state.nights}/${GOAL_NIGHTS}` : `GOAL  ·  SURVIVE ${GOAL_NIGHTS} NIGHTS  ·  ${state.nights}/${GOAL_NIGHTS}`, 205, 25, 12, '#f5d59c', '700');
  text(ctx, 'gather  →  craft  →  build  →  defend', 205, 49, 11, COLORS.muted, '400');
  const phaseColor = state.phase === 'NIGHT' ? '#bda0ff' : state.phase === 'DUSK' ? '#ffad6a' : state.phase === 'DAWN' ? '#ffbd83' : '#75d6bd';
  const phaseX = compact ? 360 : 390;
  const phaseW = compact ? 124 : 130;
  rounded(ctx, phaseX, 17, phaseW, 31, 16, 'rgba(255,255,255,.055)', phaseColor);
  text(ctx, state.phase === 'NIGHT' ? '☾  NIGHT' : state.phase === 'DAWN' ? '◒  DAWN' : state.phase === 'DUSK' ? '◒  DUSK' : '☀  DAYLIGHT', phaseX + phaseW / 2, 33, 11, phaseColor, '700', 'center');
  const minutes = Math.floor(((state.time / DAY_LENGTH) % 1) * 24 * 60);
  const clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  text(ctx, `DAY ${state.day}  ·  ${clock}`, compact ? 500 : 536, 31, 12, COLORS.paper, '700');
  text(ctx, state.weather === 'rain' ? 'RAIN  ·  warmth drains faster' : state.phase === 'NIGHT' ? 'shadow wolves are hunting' : 'clear weather  ·  gather while safe', phaseX, 76, 10, state.weather === 'rain' ? '#9fd9e5' : state.phase === 'NIGHT' ? '#e29ed2' : COLORS.muted, '400');
  const stats = [
    ['♥  HEALTH', state.player.health, '#eb6c72', '#ffd1c0'], ['◒  HUNGER', state.player.hunger, '#d6a85e', '#ffe2a3'],
    ['ϟ  STAMINA', state.player.stamina, '#67c6b7', '#b9f1df'], ['♨  WARMTH', state.player.warmth, '#f08a62', '#ffc79c'],
  ];
  const cardWidth = compact ? 116 : 138;
  const cardStep = compact ? 125 : 148;
  const start = compact ? width - (cardStep * 3 + cardWidth + 20) : Math.max(565, width - 600);
  stats.forEach(([label, value, color, numberColor], i) => { const x = start + i * cardStep; rounded(ctx, x, 14, cardWidth, 78, 9, 'rgba(255,255,255,.055)'); text(ctx, label, x + 12, 31, 10, color, '700'); text(ctx, `${Math.ceil(value)}`, x + cardWidth - 12, 31, 14, numberColor, '700', 'right'); bar(ctx, x + 12, 49, cardWidth - 24, value, color); text(ctx, value < 25 ? 'CRITICAL' : value < 55 ? 'PRESSURE' : 'STABLE', x + 12, 72, 8, value < 25 ? '#ff8992' : '#759a95', '700'); });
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

function drawCraftPanel(ctx, state, box) {
  const { x, y, w, h } = box;
  text(ctx, 'CRAFTING MENU', x + 18, y + 24, 15, COLORS.paper, '700'); text(ctx, 'spend supplies to make the next night easier', x + 18, y + 45, 10, COLORS.muted, '400');
  text(ctx, 'CLICK RECIPE  ·  C CRAFT SELECTED  ·  I CLOSE', x + w - 18, y + 24, 8, '#ffbd70', '700', 'right');
  const start = y + 64;
  RECIPE_ORDER.forEach((id, i) => {
    const recipe = RECIPES[id]; const yy = start + i * 55; const selected = state.selectedRecipe === id; const affordable = canCraft(state.inventory, recipe);
    rounded(ctx, x + 12, yy, w - 24, 49, 8, selected ? 'rgba(255,159,87,.16)' : 'rgba(255,255,255,.045)', selected ? 'rgba(255,190,112,.72)' : 'rgba(255,255,255,.1)');
    text(ctx, `${selected ? '◆' : '◇'}  ${recipe.name.toUpperCase()}`, x + 24, yy + 15, 10, selected ? '#ffd18b' : COLORS.paper, '700');
    text(ctx, recipe.short, x + 24, yy + 30, 9, COLORS.muted, '400');
    text(ctx, costText(recipe.costs).toUpperCase(), x + 24, yy + 42, 8, affordable ? '#8de4aa' : '#ad817d', '700');
  });
  rounded(ctx, x + 12, y + h - 49, w - 24, 36, 8, 'rgba(44,111,96,.2)', 'rgba(126,213,187,.24)');
  text(ctx, `PACK  ·  ${state.inventory.count('wood')} wood  ${state.inventory.count('stone')} stone  ${state.inventory.count('berries')} berries  ${state.inventory.count('fiber')} fiber`, x + 22, y + h - 31, 8, '#b7d8c8', '700');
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

function drawOverlay(ctx, state, width, height) {
  if (!state.over && !state.victory) return;
  ctx.fillStyle = 'rgba(3,8,15,.68)'; ctx.fillRect(0, 0, width, height);
  rounded(ctx, width / 2 - 250, height / 2 - 92, 500, 184, 18, 'rgba(8,22,29,.97)', state.victory ? 'rgba(141,228,170,.72)' : 'rgba(255,107,119,.72)');
  text(ctx, state.victory ? 'SEVEN NIGHTS SURVIVED' : 'THE EMBER WENT OUT', width / 2, height / 2 - 39, 23, state.victory ? '#a7efbd' : '#ff9b9e', '700', 'center');
  text(ctx, state.victory ? 'The shelter stands. The marsh has a new dawn.' : 'Health and warmth reached zero.', width / 2, height / 2 + 4, 13, COLORS.paper, '400', 'center');
  text(ctx, state.victory ? 'Press R to begin another run' : 'Press R to return to the marsh', width / 2, height / 2 + 37, 11, COLORS.muted, '400', 'center');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(800, rect.width); const height = Math.max(560, rect.height);
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) { canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const camera = worldCamera(state, width, height);
    drawWorld(ctx, state, camera, width, height);
    drawTop(ctx, state, width);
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
  const box = panelBox(null, width, height);
  if (x < box.x + 12 || x > box.x + box.w - 12 || y < box.y + 64 || y > box.y + 64 + RECIPE_ORDER.length * 55) return null;
  const index = Math.floor((y - box.y - 64) / 55);
  return RECIPE_ORDER[index] ?? null;
}
