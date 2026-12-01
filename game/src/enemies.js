import { WALL } from './config.js';

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function createWolf(x = 1450, y = 520, variant = 0) {
  return { x, y, radius: 23, health: 100, maxHealth: 100, attackTimer: 1.8 + variant * .5, pulse: variant * .8, alert: 0, retreat: 0, hesitate: 0, stun: 0, trapTimer: 0, isAlpha: false, variant };
}

export function createAlpha(x = 1600, y = 520) {
  return { x, y, radius: 34, health: 300, maxHealth: 300, attackTimer: 1.6, pulse: 2.1, alert: 1, retreat: 0, hesitate: 0, stun: 0, trapTimer: 0, isAlpha: true, variant: 3 };
}

// Sweep the wolf's full radius against each segment, including large time steps.
function wallOnPath(from, to, walls, radius) {
  let nearest = null;
  for (const wall of walls) {
    if (wall.health <= 0) continue;
    let enter = -Infinity;
    let exit = Infinity;
    for (const [axis, halfSize] of [['x', WALL.halfWidth], ['y', WALL.halfHeight]]) {
      const delta = to[axis] - from[axis];
      const low = wall[axis] - halfSize - radius;
      const high = wall[axis] + halfSize + radius;
      if (delta === 0) {
        if (from[axis] < low || from[axis] > high) { exit = -Infinity; break; }
      } else {
        const a = (low - from[axis]) / delta;
        const b = (high - from[axis]) / delta;
        enter = Math.max(enter, Math.min(a, b));
        exit = Math.min(exit, Math.max(a, b));
      }
    }
    if (enter > exit || exit <= 0 || enter > 1) continue;
    const fraction = Math.max(0, enter);
    if (!nearest || fraction < nearest.fraction) nearest = { wall, fraction };
  }
  return nearest;
}

function moveWolf(wolf, target, walls) {
  const hit = wallOnPath(wolf, target, walls, wolf.radius);
  const fraction = hit ? Math.max(0, hit.fraction - .000001) : 1;
  wolf.x += (target.x - wolf.x) * fraction;
  wolf.y += (target.y - wolf.y) * fraction;
}

function pushAway(wolf, target, amount, walls) {
  const dx = wolf.x - target.x;
  const dy = wolf.y - target.y;
  const length = Math.hypot(dx, dy) || 1;
  moveWolf(wolf, { x: wolf.x + (dx / length) * amount, y: wolf.y + (dy / length) * amount }, walls);
}

export function updateWolf(wolf, player, dt, night, sheltered, campfire, walls = []) {
  wolf.pulse += dt;
  wolf.attackTimer -= dt;
  wolf.retreat = Math.max(0, wolf.retreat - dt);
  wolf.hesitate = Math.max(0, (wolf.hesitate ?? 0) - dt);
  wolf.stun = Math.max(0, (wolf.stun ?? 0) - dt);
  wolf.trapTimer = Math.max(0, (wolf.trapTimer ?? 0) - dt);
  if (wolf.retreat > 0) return null;
  if (wolf.stun > 0 || wolf.hesitate > 0) {
    wolf.alert = Math.max(wolf.alert, .35);
    return null;
  }
  const distanceToPlayer = distance(wolf, player) || 1;
  wolf.alert = Math.max(0, Math.min(1, 1 - distanceToPlayer / 560));
  const deterrence = campfire?.deterRadius ?? campfire?.radius;
  const inFirelight = Boolean(night && campfire?.lit && distance(wolf, campfire) < deterrence * .92);
  if (inFirelight) {
    pushAway(wolf, campfire, 66 * dt, walls);
    wolf.alert = Math.min(1, wolf.alert + .25);
    return null;
  }
  const speed = wolf.isAlpha ? (night ? 95 : 22) : night ? 55 + wolf.variant * 8 : 12;
  const shelterGap = sheltered ? 150 : 0;
  if (distanceToPlayer > 66 + shelterGap) {
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    moveWolf(wolf, { x: wolf.x + (dx / distanceToPlayer) * speed * dt, y: wolf.y + (dy / distanceToPlayer) * speed * dt }, walls);
  }
  const barrier = wallOnPath(wolf, player, walls, wolf.radius);
  if (barrier) {
    if (barrier.fraction * distance(wolf, player) < 2) {
      barrier.wall.health = Math.max(0, barrier.wall.health - WALL.damagePerSecond * dt);
    }
    return null;
  }
  if (distanceToPlayer < 76 && wolf.attackTimer <= 0 && !sheltered) {
    wolf.attackTimer = night ? 2.1 : 4;
    return { damage: wolf.isAlpha ? (night ? 22 : 12) : night ? 12 : 6 };
  }
  return null;
}

export function repelWolf(wolf, player, walls = []) {
  pushAway(wolf, player, 200, walls);
  wolf.retreat = 2.6;
  wolf.alert = 0;
}
