import { COLORS, DAY_LENGTH, WORLD, sunStrength } from './config.js';
import { RECIPES, canCraft, costText } from './crafting.js';

const TAU = Math.PI * 2;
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
  const top = 88;
  const bottom = height - 104;
  const zoom = clamp(width / 1220, 0.72, 1.04);
  const viewW = width / zoom;
  const viewH = (bottom - top) / zoom;
  return {
    top, bottom, zoom,
    x: clamp(state.player.x - viewW * 0.46, 0, WORLD.width - viewW),
    y: clamp(state.player.y - viewH * 0.54, 0, WORLD.height - viewH),
  };
}

function point(camera, x, y) { return { x: (x - camera.x) * camera.zoom, y: camera.top + (y - camera.y) * camera.zoom }; }

function drawBackground(ctx, camera, width, height, state) {
  const dark = state.phase === 'NIGHT' ? '#10233a' : state.phase === 'DUSK' ? '#263a3d' : '#24514b';
  ctx.fillStyle = dark;
  ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, camera.top, width, camera.bottom - camera.top); ctx.clip();
  const size = 54 * camera.zoom;
  const startX = -((camera.x * camera.zoom) % size) - size;
  const startY = camera.top - ((camera.y * camera.zoom) % size) - size;
  for (let y = startY, row = 0; y < camera.bottom + size; y += size, row++) {
    for (let x = startX, col = 0; x < width + size; x += size, col++) {
      const alt = (row * 17 + col * 31) % 7;
      ctx.fillStyle = alt === 0 ? 'rgba(126,196,137,.07)' : alt === 1 ? 'rgba(4,24,31,.06)' : 'rgba(255,255,255,.018)';
      ctx.fillRect(x, y, size - 1, size - 1);
    }
  }
  const river = [point(camera, 250, 280), point(camera, 520, 370), point(camera, 720, 340), point(camera, 920, 450), point(camera, 1240, 410), point(camera, 1510, 530), point(camera, 1810, 470), point(camera, 2200, 560)];
  ctx.beginPath(); ctx.moveTo(river[0].x, river[0].y);
  for (let i = 1; i < river.length; i++) ctx.lineTo(river[i].x, river[i].y);
  ctx.lineWidth = 68 * camera.zoom; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(20,91,112,.72)'; ctx.stroke();
  ctx.lineWidth = 2 * camera.zoom; ctx.strokeStyle = 'rgba(102,218,204,.32)'; ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const x = ((i * 193 + 120) % WORLD.width);
    const y = ((i * 97 + 160) % WORLD.height);
    const p = point(camera, x, y);
    ctx.strokeStyle = 'rgba(128,220,179,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, (8 + i % 4) * camera.zoom, 0, Math.PI); ctx.stroke();
  }
  ctx.restore();
}

function drawTree(ctx, p, scale = 1, tint = '#2c785d') {
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(5,20,24,.3)'; ctx.beginPath(); ctx.ellipse(0, 18 * scale, 25 * scale, 9 * scale, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#765945'; ctx.fillRect(-5 * scale, 3 * scale, 10 * scale, 25 * scale);
  ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(-12 * scale, -5 * scale, 18 * scale, 0, TAU); ctx.arc(10 * scale, -7 * scale, 19 * scale, 0, TAU); ctx.arc(0, -22 * scale, 18 * scale, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(142,232,155,.2)'; ctx.beginPath(); ctx.arc(-6 * scale, -27 * scale, 7 * scale, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawNode(ctx, node, camera) {
  if (node.depleted) return;
  const p = point(camera, node.x, node.y);
  const s = camera.zoom;
  ctx.save(); ctx.translate(p.x, p.y + Math.sin(node.sway) * 2);
  ctx.globalAlpha = 0.22; ctx.fillStyle = node.type === 'berries' ? '#f09ac1' : '#ffd27d'; ctx.beginPath(); ctx.arc(0, 0, 27 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  if (node.type === 'wood') { ctx.strokeStyle = '#d08b58'; ctx.lineWidth = 10 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-17 * s, 7 * s); ctx.lineTo(16 * s, -8 * s); ctx.stroke(); ctx.strokeStyle = '#efbb71'; ctx.lineWidth = 2 * s; ctx.stroke(); }
  if (node.type === 'stone') { ctx.fillStyle = '#9ec5c5'; ctx.beginPath(); ctx.moveTo(-17 * s, 8 * s); ctx.lineTo(-8 * s, -13 * s); ctx.lineTo(11 * s, -17 * s); ctx.lineTo(18 * s, 4 * s); ctx.lineTo(3 * s, 16 * s); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#d9f3da'; ctx.beginPath(); ctx.moveTo(-5 * s, -8 * s); ctx.lineTo(6 * s, -12 * s); ctx.lineTo(1 * s, -1 * s); ctx.closePath(); ctx.fill(); }
  if (node.type === 'fiber') { ctx.strokeStyle = '#8dd69d'; ctx.lineWidth = 4 * s; for (let i = -2; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * 5 * s, 15 * s); ctx.quadraticCurveTo(i * 9 * s, -4 * s, i * 4 * s, -18 * s); ctx.stroke(); } }
  if (node.type === 'berries') { ctx.strokeStyle = '#6fbf86'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(0, 13 * s); ctx.lineTo(0, -11 * s); ctx.stroke(); ctx.fillStyle = '#e89bc4'; for (const [x, y] of [[-9, -9], [9, -5], [-4, -17], [7, -16]]) { ctx.beginPath(); ctx.arc(x * s, y * s, 5 * s, 0, TAU); ctx.fill(); } }
  ctx.restore();
}

function drawShelter(ctx, shelter, camera) {
  if (!shelter) return;
  const p = point(camera, shelter.x, shelter.y);
  const s = camera.zoom;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.globalAlpha = .18; const glow = ctx.createRadialGradient(0, 4, 8, 0, 4, 110 * s); glow.addColorStop(0, '#ffbe70'); glow.addColorStop(1, 'rgba(255,190,112,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 4, 110 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(6,19,24,.5)'; ctx.beginPath(); ctx.ellipse(0, 27 * s, 75 * s, 15 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#9f633f'; ctx.beginPath(); ctx.moveTo(-65 * s, 24 * s); ctx.lineTo(0, -50 * s); ctx.lineTo(68 * s, 24 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d18c57'; ctx.beginPath(); ctx.moveTo(-51 * s, 18 * s); ctx.lineTo(0, -39 * s); ctx.lineTo(51 * s, 18 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#172b31'; ctx.beginPath(); ctx.moveTo(-22 * s, 21 * s); ctx.lineTo(0, -13 * s); ctx.lineTo(22 * s, 21 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#efb76e'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-60 * s, 25 * s); ctx.lineTo(0, -51 * s); ctx.lineTo(65 * s, 25 * s); ctx.stroke();
  ctx.fillStyle = '#ffb05e'; ctx.beginPath(); ctx.arc(0, 27 * s, 9 * s, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawMurkling(ctx, enemy, camera) {
  const p = point(camera, enemy.x, enemy.y); const s = camera.zoom; const pulse = 1 + Math.sin(enemy.pulse * 4) * .08;
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(pulse, pulse);
  const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 48 * s); glow.addColorStop(0, 'rgba(221,107,205,.42)'); glow.addColorStop(1, 'rgba(221,107,205,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 48 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(9,12,29,.95)'; ctx.beginPath(); ctx.ellipse(0, 6 * s, 27 * s, 30 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#241942'; ctx.beginPath(); ctx.moveTo(-22 * s, 2 * s); ctx.quadraticCurveTo(-42 * s, 24 * s, -31 * s, 42 * s); ctx.quadraticCurveTo(0, 27 * s, 31 * s, 42 * s); ctx.quadraticCurveTo(42 * s, 22 * s, 22 * s, 2 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7fc5'; ctx.beginPath(); ctx.ellipse(-9 * s, -4 * s, 5 * s, 8 * s, -.2, 0, TAU); ctx.ellipse(9 * s, -4 * s, 5 * s, 8 * s, .2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff0bd'; ctx.beginPath(); ctx.arc(-9 * s, -4 * s, 2 * s, 0, TAU); ctx.arc(9 * s, -4 * s, 2 * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b95daf'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-14 * s, 13 * s); ctx.quadraticCurveTo(0, 22 * s, 14 * s, 13 * s); ctx.stroke();
  ctx.restore();
  if (enemy.alert > .05) { rounded(ctx, p.x - 32 * s, p.y - 52 * s, 64 * s, 5 * s, 3, 'rgba(7,14,25,.7)'); rounded(ctx, p.x - 32 * s, p.y - 52 * s, 64 * s * enemy.alert, 5 * s, 3, '#e575b9'); }
}

function drawPlayer(ctx, player, camera, state) {
  const p = point(camera, player.x, player.y); const s = camera.zoom; const bob = Math.sin(player.bob) * 2 * s;
  ctx.save(); ctx.translate(p.x, p.y + bob); ctx.scale(player.facing, 1);
  const glow = ctx.createRadialGradient(26 * s, -2, 2, 26 * s, -2, 64 * s); glow.addColorStop(0, 'rgba(255,177,86,.4)'); glow.addColorStop(1, 'rgba(255,177,86,0)'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(26 * s, -2, 64 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(4,15,21,.45)'; ctx.beginPath(); ctx.ellipse(0, 24 * s, 24 * s, 9 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d55e42'; ctx.beginPath(); ctx.moveTo(-18 * s, 20 * s); ctx.lineTo(-11 * s, -8 * s); ctx.lineTo(12 * s, -8 * s); ctx.lineTo(21 * s, 22 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0bb78'; ctx.beginPath(); ctx.arc(0, -19 * s, 12 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e77a4f'; ctx.beginPath(); ctx.arc(0, -23 * s, 15 * s, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#16323a'; ctx.beginPath(); ctx.moveTo(-17 * s, -15 * s); ctx.lineTo(14 * s, -11 * s); ctx.lineTo(10 * s, -6 * s); ctx.lineTo(-15 * s, -9 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffcf7c'; ctx.beginPath(); ctx.arc(25 * s, 0, 7 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d08451'; ctx.lineWidth = 3 * s; ctx.stroke();
  if (state.wardCharges > 0) { ctx.strokeStyle = 'rgba(255,190,112,.65)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(0, 2 * s, 28 * s + Math.sin(player.bob) * 2, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

function drawWorld(ctx, state, camera, width, height) {
  drawBackground(ctx, camera, width, height, state);
  for (const [x, y, tint] of [[340, 300, '#316f5c'], [585, 550, '#39775c'], [685, 960, '#2e715c'], [1180, 230, '#3a795b'], [1510, 300, '#316650'], [1780, 350, '#3d7c5e'], [1900, 850, '#315e52'], [430, 900, '#36755c']]) drawTree(ctx, point(camera, x, y), 1.1 * camera.zoom, tint);
  for (const node of state.nodes) { if (node.type === 'wood' && !node.depleted) drawTree(ctx, point(camera, node.x, node.y - 20), .7 * camera.zoom, '#47815f'); drawNode(ctx, node, camera); }
  drawShelter(ctx, state.shelter, camera);
  if (state.phase === 'NIGHT' || state.phase === 'DUSK') {
    const alpha = state.phase === 'NIGHT' ? .52 : .25;
    ctx.fillStyle = `rgba(5,11,33,${alpha})`; ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);
    if (state.phase === 'NIGHT') {
      for (let i = 0; i < 26; i++) { const x = (i * 97 + 30) % width; const y = camera.top + 24 + ((i * 53) % Math.max(1, camera.bottom - camera.top - 36)); ctx.fillStyle = i % 3 === 0 ? '#c7e7e4' : '#86b0b2'; ctx.globalAlpha = .35 + (i % 4) * .12; ctx.fillRect(x, y, 2, 2); }
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const playerLight = point(camera, state.player.x, state.player.y);
    const torch = ctx.createRadialGradient(playerLight.x, playerLight.y, 3, playerLight.x, playerLight.y, 220 * camera.zoom);
    torch.addColorStop(0, 'rgba(255,183,103,.29)');
    torch.addColorStop(.38, 'rgba(111,188,175,.12)');
    torch.addColorStop(1, 'rgba(70,136,179,0)');
    ctx.fillStyle = torch;
    ctx.fillRect(0, camera.top, width, camera.bottom - camera.top);
    if (state.shelter) {
      const hearth = point(camera, state.shelter.x, state.shelter.y);
      const fire = ctx.createRadialGradient(hearth.x, hearth.y, 2, hearth.x, hearth.y, 125 * camera.zoom);
      fire.addColorStop(0, 'rgba(255,171,89,.27)');
      fire.addColorStop(1, 'rgba(255,171,89,0)');
      ctx.fillStyle = fire;
      ctx.fillRect(hearth.x - 130 * camera.zoom, hearth.y - 130 * camera.zoom, 260 * camera.zoom, 260 * camera.zoom);
    }
    ctx.restore();
  }
  drawMurkling(ctx, state.enemy, camera);
  drawPlayer(ctx, state.player, camera, state);
  for (const item of state.fx) { const p = point(camera, item.x, item.y); ctx.globalAlpha = Math.min(1, item.timer); text(ctx, item.text, p.x, p.y, 11, item.color, '700', 'center'); ctx.globalAlpha = 1; }
}

function bar(ctx, x, y, w, value, color, label) {
  text(ctx, label, x, y - 9, 10, COLORS.muted, '700');
  rounded(ctx, x, y, w, 8, 4, 'rgba(1,10,17,.62)');
  rounded(ctx, x, y, w * clamp(value / 100, 0, 1), 8, 4, color);
}

function drawTop(ctx, state, width) {
  ctx.fillStyle = 'rgba(5,16,23,.96)'; ctx.fillRect(0, 0, width, 88);
  ctx.strokeStyle = 'rgba(129,220,193,.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 87.5); ctx.lineTo(width, 87.5); ctx.stroke();
  text(ctx, 'ASHLIGHT', 24, 25, 19, '#f4d59d', '700'); text(ctx, 'EMBERFALL', 24, 51, 26, COLORS.paper, '700');
  text(ctx, 'survive the dark · keep the ember', 185, 40, 12, COLORS.muted, '400');
  const phaseColor = state.phase === 'NIGHT' ? '#a981e4' : state.phase === 'DUSK' ? '#ff9f57' : '#75d6bd';
  rounded(ctx, 410, 20, 120, 28, 14, 'rgba(255,255,255,.06)', phaseColor); text(ctx, state.phase, 470, 34, 11, phaseColor, '700', 'center');
  const minutes = Math.floor(((state.time / DAY_LENGTH) % 1) * 24 * 60);
  const clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  text(ctx, `DAY ${state.day}  /  ${clock}`, 548, 34, 12, COLORS.paper, '700');
  text(ctx, state.phase === 'NIGHT' ? 'Murkling activity is rising' : 'Dusk bell in the east', 410, 63, 11, state.phase === 'NIGHT' ? '#f09ac1' : COLORS.muted, '400');
  const right = width - 286;
  rounded(ctx, right, 13, 122, 60, 9, 'rgba(255,255,255,.055)');
  text(ctx, '♥  HEALTH', right + 13, 27, 10, '#ff8992', '700'); text(ctx, `${Math.ceil(state.player.health)}`, right + 108, 27, 14, '#ffd8c1', '700', 'right'); bar(ctx, right + 13, 43, 96, state.player.health, '#eb6c72', '');
  rounded(ctx, right + 132, 13, 130, 60, 9, 'rgba(255,255,255,.055)');
  text(ctx, '◒  HUNGER', right + 145, 27, 10, '#f5bd6a', '700'); text(ctx, `${Math.ceil(state.player.hunger)}`, right + 248, 27, 14, '#ffe2a3', '700', 'right'); bar(ctx, right + 145, 43, 103, state.player.hunger, '#d6a85e', '');
}

function drawInventory(ctx, state, width, height) {
  const y = height - 91;
  ctx.fillStyle = 'rgba(5,16,23,.97)'; ctx.fillRect(0, y, width, height - y);
  ctx.strokeStyle = 'rgba(129,220,193,.2)'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  text(ctx, 'PACK', 24, y + 21, 10, COLORS.muted, '700');
  state.inventory.order.forEach((name, index) => {
    const x = 22 + index * 72;
    rounded(ctx, x, y + 25, 58, 43, 8, index === 4 ? 'rgba(255,159,87,.16)' : 'rgba(255,255,255,.06)', index === 4 ? 'rgba(255,177,93,.7)' : 'rgba(255,255,255,.1)');
    text(ctx, state.inventory.symbol(name), x + 17, y + 46, 18, index === 3 ? '#e69bc3' : index === 4 ? '#ffc072' : '#9ad5c4', '700', 'center');
    text(ctx, String(state.inventory.count(name)), x + 46, y + 56, 12, COLORS.paper, '700', 'right');
    text(ctx, name === 'berries' ? 'berry' : name, x + 29, y + 76, 9, COLORS.muted, '400', 'center');
  });
  text(ctx, `CARRY  ${state.inventory.total()}`, 24, height - 10, 10, '#6f9894', '700');
  const action = state.lastAction.length > 54 ? `${state.lastAction.slice(0, 52)}…` : state.lastAction;
  text(ctx, action, 410, height - 26, 12, '#b7d8c8', '400');
  text(ctx, 'last field note', 410, height - 11, 9, '#628e8a', '400');
}

function drawPanel(ctx, state, width, height) {
  const x = width - 292; const y = 103; const w = 274; const h = height - 214;
  rounded(ctx, x, y, w, h, 12, 'rgba(7,23,29,.9)', 'rgba(126,213,187,.24)');
  text(ctx, 'FIELD KIT', x + 18, y + 25, 13, COLORS.paper, '700');
  text(ctx, 'the things that keep you breathing', x + 18, y + 46, 10, COLORS.muted, '400');
  ctx.strokeStyle = 'rgba(126,213,187,.16)'; ctx.beginPath(); ctx.moveTo(x + 16, y + 61); ctx.lineTo(x + w - 16, y + 61); ctx.stroke();
  const rows = [['WASD / ARROWS', 'move'], ['E  /  CLICK', 'gather'], ['F', 'eat berries'], ['C', 'craft ward'], ['B', 'build shelter']];
  rows.forEach(([key, label], i) => { const yy = y + 82 + i * 22; rounded(ctx, x + 18, yy - 8, 93, 18, 5, 'rgba(255,255,255,.07)'); text(ctx, key, x + 64, yy + 1, 9, '#b7dfd0', '700', 'center'); text(ctx, label, x + 124, yy + 1, 10, COLORS.muted, '400'); });
  ctx.strokeStyle = 'rgba(126,213,187,.16)'; ctx.beginPath(); ctx.moveTo(x + 16, y + 202); ctx.lineTo(x + w - 16, y + 202); ctx.stroke();
  text(ctx, 'CRAFTING', x + 18, y + 226, 12, '#f4d59d', '700');
  rounded(ctx, x + 16, y + 242, w - 32, 74, 8, state.panel === 'craft' ? 'rgba(255,159,87,.13)' : 'rgba(255,255,255,.045)', state.panel === 'craft' ? 'rgba(255,159,87,.58)' : 'rgba(255,255,255,.1)');
  text(ctx, '✹  EMBER WARD', x + 28, y + 262, 11, '#ffbe70', '700');
  text(ctx, 'repels one bite of the Murkling', x + 28, y + 280, 10, COLORS.muted, '400');
  text(ctx, costText(RECIPES.ward.costs), x + 28, y + 301, 9, canCraft(state.inventory, RECIPES.ward) ? '#8de4aa' : '#9b8580', '400');
  rounded(ctx, x + 16, y + 326, w - 32, 74, 8, state.shelter ? 'rgba(111,189,135,.13)' : 'rgba(255,255,255,.045)', state.shelter ? 'rgba(111,189,135,.52)' : 'rgba(255,255,255,.1)');
  text(ctx, '⌂  KINDLE SHELTER', x + 28, y + 346, 11, '#8de4aa', '700');
  text(ctx, state.shelter ? 'standing · night-safe pocket' : 'safe pocket when night arrives', x + 28, y + 364, 10, COLORS.muted, '400');
  text(ctx, state.shelter ? 'BUILT' : costText(RECIPES.shelter.costs), x + 28, y + 385, 9, state.shelter ? '#8de4aa' : canCraft(state.inventory, RECIPES.shelter) ? '#8de4aa' : '#9b8580', '400');
  const warning = state.phase === 'NIGHT' ? 'NIGHT: stay near the ember' : state.phase === 'DUSK' ? 'DUSK: make your choice' : 'DAY: gather while it is safe';
  text(ctx, warning, x + 18, y + h - 25, 10, state.phase === 'NIGHT' ? '#e999c8' : '#e2bb7d', '700');
}

function drawMessage(ctx, state, width, height) {
  if (state.messageTimer <= 0 && !state.over) return;
  const y = height - 125;
  rounded(ctx, width * .27, y, width * .46, 32, 16, 'rgba(4,15,21,.82)', 'rgba(255,190,112,.28)');
  text(ctx, state.message, width * .5, y + 16, 11, state.flash?.color ?? '#d5e4d5', '700', 'center');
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
    if (state.over) {
      ctx.fillStyle = 'rgba(3,8,15,.62)'; ctx.fillRect(0, 0, width, height);
      rounded(ctx, width / 2 - 220, height / 2 - 76, 440, 152, 16, 'rgba(8,22,29,.96)', 'rgba(255,107,119,.6)');
      text(ctx, 'THE EMBER WENT OUT', width / 2, height / 2 - 29, 24, '#ff9b9e', '700', 'center');
      text(ctx, 'Press R to return to the marsh', width / 2, height / 2 + 12, 13, COLORS.paper, '400', 'center');
      text(ctx, 'Gather · craft · shelter · survive', width / 2, height / 2 + 40, 11, COLORS.muted, '400', 'center');
    }
  }
  return { draw, worldCamera };
}

export function screenToWorld(x, y, state, width, height) {
  const camera = worldCamera(state, width, height);
  return { x: x / camera.zoom + camera.x, y: (y - camera.top) / camera.zoom + camera.y };
}
