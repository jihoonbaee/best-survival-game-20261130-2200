import assert from 'node:assert/strict';
import { DAY_LENGTH, STEP, WALL } from '../game/src/config.js';
import { createWolf, updateWolf } from '../game/src/enemies.js';
import { createInventory } from '../game/src/inventory.js';
import { createPlayer } from '../game/src/player.js';
import { stageShot } from '../game/src/shots.js';
import { createWorld } from '../game/src/world.js';

const idle = { x: 0, y: 0 };
const world = createWorld();
const { state } = world;
state.time = DAY_LENGTH * .8;
state.phase = 'NIGHT';
state.weatherTimer = 999;
const wall = { x: 1080, y: 750, health: WALL.maxHealth };
const wolf = createWolf(1080, 786);
state.walls = [wall];
state.wolves = [wolf];
state.inventory = createInventory({ wood: 3 });
for (let frame = 0; frame < 120; frame++) {
  world.update(STEP, idle);
  assert(wolf.y >= wall.y + WALL.halfHeight + wolf.radius, 'Wolf crossed the wall');
}
const damagedHealth = Number(wall.health.toFixed(2));
assert.equal(damagedHealth, 76);
assert.equal(state.player.health, 100, 'Wolf attacked through the wall');
assert.equal(state.actionHint, 'E  REPAIR WALL  ·  1 WOOD');
assert(world.tryGather(), 'E action failed to repair an adjacent wall');
assert.equal(wall.health, WALL.maxHealth);
assert.equal(state.inventory.count('wood'), 2);
assert.match(state.lastAction, /Repaired wall/);
assert(state.fx.some((fx) => fx.text.includes('WALL REPAIRED')));

// An intact wall, a distant wall, or an empty pack cannot consume repair wood.
world.tryGather();
assert.equal(state.inventory.count('wood'), 2);
wall.health = 40;
state.inventory.remove('wood', 2);
assert.equal(world.tryGather(), false);
assert.equal(wall.health, 40);
state.inventory.add('wood', 2);
state.player.x += 200;
world.tryGather();
assert.equal(wall.health, 40);
assert.equal(state.inventory.count('wood'), 2);
state.player.x -= 200;

// Repair wins over overlapping fire/chest interactions; those still work next.
state.campfire = { x: 1080, y: 665, radius: 178, fuel: 30, lit: true };
state.chest = { x: 1080, y: 665 };
world.tryGather();
assert.equal(wall.health, WALL.maxHealth);
assert.equal(state.inventory.count('wood'), 1);
assert.equal(state.campfire.fuel, 30);
assert.equal(state.stored.wood, 0);
world.tryGather();
assert.equal(state.campfire.fuel, 58);
assert.equal(state.inventory.count('wood'), 0);
state.campfire = null;
state.inventory.add('wood', 2);
world.tryGather();
assert.equal(state.stored.wood, 2);
assert.equal(state.inventory.count('wood'), 0);
state.chest = null;

wall.health = .1;
world.update(STEP, idle);
assert.equal(wall.health, 0);
assert.equal(state.walls.length, 0, 'Destroyed wall was not removed');
for (let frame = 0; frame < 120; frame++) world.update(STEP, idle);
assert(wolf.y < wall.y, 'Wolf could not advance after destroying the wall');

// Sweeps must work from every side and cannot tunnel with a large time step.
for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]]) {
  const barrier = { x: 1000, y: 700, health: 100 };
  const attacker = createWolf(1000 + dx * 200, 700 + dy * 200);
  const target = createPlayer(1000 - dx * 200, 700 - dy * 200);
  assert.equal(updateWolf(attacker, target, 6, true, false, null, [barrier]), null);
  assert(dx === 0 || (attacker.x - barrier.x) * dx > 0);
  assert(dy === 0 || (attacker.y - barrier.y) * dy > 0);
  assert(barrier.health < 100);
}
const nearest = { x: 1000, y: 700, health: 100 };
const farther = { x: 800, y: 700, health: 100 };
updateWolf(createWolf(1200, 700), createPlayer(600, 700), 6, true, false, null, [farther, nearest]);
assert(nearest.health < 100);
assert.equal(farther.health, 100);

const fireWall = { x: 1100, y: 700, health: 100 };
const fireWolf = createWolf(1000, 700);
const fire = { x: 880, y: 700, radius: 178, lit: true };
for (let frame = 0; frame < 120; frame++) {
  assert.equal(updateWolf(fireWolf, createPlayer(880, 700), STEP, true, false, fire, [fireWall]), null);
}
assert(fireWolf.x > 1000, 'Firelight stopped repelling wolves');
assert(fireWolf.x <= fireWall.x - WALL.halfWidth - fireWolf.radius, 'Firelight pushed a wolf through a wall');
assert.equal(fireWall.health, 100, 'Wolf attacked while retreating from firelight');

const crafted = createWorld();
crafted.state.inventory = createInventory({ wood: 3, stone: 1 });
assert(crafted.tryCraft('wall'));
assert.equal(crafted.state.walls[0].health, WALL.maxHealth);
assert.equal(crafted.state.inventory.count('wood'), 0);
assert.equal(crafted.state.inventory.count('stone'), 0);

const dawn = createWorld();
stageShot('day', dawn);
assert.equal(dawn.state.phase, 'DAWN');
assert.equal(dawn.state.weather, 'rain');
assert.equal(dawn.state.inventory.count('wood'), 4, 'Dawn staging did not pay the real repair cost');
assert.equal(dawn.state.walls[2].health, WALL.maxHealth);
assert.match(dawn.state.lastAction, /Repaired wall/);
assert(dawn.state.fx.some((fx) => fx.text.includes('WALL REPAIRED')));

console.log(JSON.stringify({
  wallRepair: 'PASS',
  nightDamage: { seconds: 2, before: 100, after: damagedHealth, wolfBlocked: true, playerHealth: 100 },
  repair: { before: damagedHealth, after: 100, woodSpent: 1 },
  destruction: 'PASS',
  noWoodAndRange: 'PASS',
  interactionPriority: 'PASS',
  sweptCollision: 'PASS (six directions, large time step, nearest wall)',
  firelight: 'PASS',
  wallCrafting: 'PASS',
  dawnRealRepair: 'PASS (52 -> 100 health, 5 -> 4 wood)',
}, null, 2));
