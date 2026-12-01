import { PLAYER_SPEED, WORLD } from './config.js';

export function createPlayer(x = 1080, y = 665) {
  return { x, y, radius: 19, health: 100, hunger: 82, stamina: 100, warmth: 86, energy: 100, facing: 1, bob: 0, invulnerable: 0 };
}

export function updatePlayer(player, direction, dt, sheltered = false) {
  const moving = direction.x !== 0 || direction.y !== 0;
  const pace = PLAYER_SPEED * (player.hunger < 20 ? 0.78 : player.stamina < 12 ? 0.72 : 1);
  if (moving) player.stamina = Math.max(0, player.stamina - dt * 8.5);
  else player.stamina = Math.min(100, player.stamina + dt * 15);
  player.x = Math.max(80, Math.min(WORLD.width - 80, player.x + direction.x * pace * dt));
  player.y = Math.max(90, Math.min(WORLD.height - 80, player.y + direction.y * pace * dt));
  if (direction.x !== 0) player.facing = direction.x > 0 ? 1 : -1;
  player.bob += moving ? dt * 10 : dt * 2;
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  if (sheltered) player.health = Math.min(100, player.health + dt * 1.2);
}
