function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function createMurkling(x = 1450, y = 520) {
  return { x, y, radius: 24, health: 100, attackTimer: 2.4, pulse: 0, alert: 0, retreat: 0 };
}

export function updateMurkling(enemy, player, dt, night, sheltered) {
  enemy.pulse += dt;
  enemy.attackTimer -= dt;
  enemy.retreat = Math.max(0, enemy.retreat - dt);
  if (enemy.retreat > 0) return null;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const distanceToPlayer = Math.hypot(dx, dy) || 1;
  enemy.alert = Math.max(0, Math.min(1, 1 - distanceToPlayer / 500));
  const speed = night ? 54 : 18;
  const shelterGap = sheltered ? 150 : 0;
  if (distanceToPlayer > 65 + shelterGap) {
    enemy.x += (dx / distanceToPlayer) * speed * dt;
    enemy.y += (dy / distanceToPlayer) * speed * dt;
  }
  if (distanceToPlayer < 72 && enemy.attackTimer <= 0 && !sheltered) {
    enemy.attackTimer = night ? 2.15 : 4;
    return { damage: night ? 13 : 7 };
  }
  return null;
}

export function repelMurkling(enemy, player) {
  const dx = enemy.x - player.x;
  const dy = enemy.y - player.y;
  const length = Math.hypot(dx, dy) || 1;
  enemy.x += (dx / length) * 190;
  enemy.y += (dy / length) * 190;
  enemy.retreat = 2.8;
  enemy.alert = 0;
}
