import assert from 'node:assert/strict';
import { DAY_LENGTH, STEP } from '../game/src/config.js';
import { createWolf } from '../game/src/enemies.js';
import { createInventory } from '../game/src/inventory.js';
import { createWorld } from '../game/src/world.js';

const idle = { x: 0, y: 0 };

// Campfire tiers upgrade in order and widen light, warmth, and deterrence.
const camp = createWorld();
camp.state.inventory = createInventory({ wood: 30, stone: 30, fiber: 10 });
assert(camp.tryCraft('campfire'));
assert.equal(camp.state.campfireTier, 0);
assert.equal(camp.state.campfire.tierName, 'campfire');
const baseDeter = camp.state.campfire.deterRadius;
assert(camp.tryCraft('hearth'));
assert.equal(camp.state.campfireTier, 1);
assert.equal(camp.state.campfire.tierName, 'hearth');
assert(camp.state.campfire.deterRadius > baseDeter, 'Hearth did not widen deterrence');
assert(camp.tryCraft('lodge'));
assert.equal(camp.state.campfireTier, 2);
assert.equal(camp.state.campfire.tierName, 'lodge');
assert(camp.state.campfire.radius > 238, 'Lodge light radius did not grow');
assert.equal(camp.tryCraft('lodge'), false, 'Lodge could be built twice');

// The dog barks a warning when a wolf enters its watch radius.
const dogWorld = createWorld();
const dog = dogWorld.state.dog;
dog.barkCooldown = 0;
dogWorld.state.wolves = [createWolf(dog.x + 80, dog.y)];
dogWorld.update(STEP, idle);
assert(dogWorld.state.dog.warning > 1, 'Dog did not raise a bark warning');
assert(dogWorld.state.fx.some((fx) => /WOOF/.test(fx.text)), 'Bark feedback was not emitted');

// Spike traps damage wolves and lose a use; snares stun them.
const spikeWorld = createWorld();
const spikeWolf = createWolf(1300, 700);
spikeWorld.state.player = { ...spikeWorld.state.player, x: 1200, y: 700 };
spikeWorld.state.wolves = [spikeWolf];
spikeWorld.state.traps = [{ type: 'spike', x: 1300, y: 700, radius: 34, uses: 3 }];
spikeWorld.update(STEP, idle);
assert.equal(spikeWolf.health, 60, 'Spike trap did not deal 40 damage');
assert.equal(spikeWorld.state.traps[0].uses, 2, 'Spike trap did not spend a use');

const snareWorld = createWorld();
const snareWolf = createWolf(1300, 700);
snareWorld.state.player = { ...snareWorld.state.player, x: 1400, y: 700 };
snareWorld.state.wolves = [snareWolf];
snareWorld.state.traps = [{ type: 'snare', x: 1300, y: 700, radius: 38, uses: 1 }];
snareWorld.update(STEP, idle);
assert(snareWolf.stun > 2.9, 'Snare trap did not stun the wolf for three seconds');
assert.equal(snareWorld.state.traps.length, 0, 'Spent snare trap was not removed');

// Night seven spawns the alpha wolf.
const alphaWorld = createWorld();
alphaWorld.state.day = 7;
alphaWorld.state.time = DAY_LENGTH * .8;
alphaWorld.state.phase = 'NIGHT';
alphaWorld.update(STEP, idle);
assert(alphaWorld.state.alpha, 'Alpha did not spawn on night seven');
assert.equal(alphaWorld.state.alpha.health, 300);
assert.equal(alphaWorld.state.alpha.isAlpha, true);

// Crossing the seventh dawn wins the run.
const winWorld = createWorld();
winWorld.state.nights = 6;
winWorld.state.day = 7;
winWorld.state.time = DAY_LENGTH - .001;
winWorld.state.phase = 'NIGHT';
winWorld.update(STEP, idle);
assert.equal(winWorld.state.phase, 'DAWN');
assert.equal(winWorld.state.nights, 7);
assert.equal(winWorld.state.victory, true, 'Crossing the seventh dawn did not win');

console.log(JSON.stringify({
  campfireTiers: 'PASS (campfire -> hearth -> lodge, wider deterrence)',
  dogWarning: 'PASS',
  spikeTrap: 'PASS (40 damage, use spent)',
  snareTrap: 'PASS (3 second stun, trap removed)',
  alphaSpawn: 'PASS (300 HP on night 7)',
  victory: 'PASS (seventh dawn)',
}, null, 2));
