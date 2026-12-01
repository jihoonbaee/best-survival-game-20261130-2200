import { DAY_LENGTH, WORLD, phaseFor } from './config.js';
import { craftWard, buildShelter } from './crafting.js';
import { createInventory } from './inventory.js';
import { createMurkling, repelMurkling, updateMurkling } from './enemies.js';
import { createPlayer, updatePlayer } from './player.js';

const NODE_SEED = [
  ['wood', 885, 630, 'Fallen bough'], ['stone', 1240, 760, 'Blue flint'], ['fiber', 760, 770, 'Reed bundle'],
  ['berries', 930, 845, 'Bramble patch'], ['wood', 1450, 480, 'Saltwood'], ['stone', 1545, 770, 'Moonstone'],
  ['fiber', 610, 490, 'Tall reeds'], ['berries', 1310, 390, 'Night berries'], ['wood', 1780, 650, 'Driftwood'],
  ['wood', 1670, 940, 'Tidefall timber'], ['wood', 1950, 780, 'Storm-bent limb'],
  ['stone', 1460, 930, 'Silver flint'], ['stone', 1810, 1080, 'River glass'],
  ['fiber', 670, 1000, 'Long marsh reeds'], ['fiber', 1170, 940, 'Redgrass bundle'],
  ['berries', 1070, 900, 'Moonfruit bramble'],
];

function makeNodes() {
  return NODE_SEED.map(([type, x, y, label], index) => ({ id: index, type, x, y, label, depleted: false, sway: index * 0.7 }));
}

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function createWorld() {
  const state = {
    time: DAY_LENGTH * 0.42,
    day: 4,
    player: createPlayer(),
    inventory: createInventory({ wood: 1, stone: 0, fiber: 1, berries: 1, ember: 0 }),
    nodes: makeNodes(),
    enemy: createMurkling(),
    shelter: null,
    phase: 'DAYLIGHT',
    target: null,
    wardCharges: 0,
    panel: 'field',
    message: 'Find a bough and flint. The dusk bell is close.',
    messageTimer: 5,
    flash: null,
    fx: [],
    over: false,
    lastAction: 'No camp yet',
    weather: 'mist',
  };

  function reset() {
    state.time = DAY_LENGTH * 0.42;
    state.day = 4;
    state.player = createPlayer();
    state.inventory = createInventory({ wood: 1, stone: 0, fiber: 1, berries: 1, ember: 0 });
    state.nodes = makeNodes();
    state.enemy = createMurkling();
    state.shelter = null;
    state.phase = 'DAYLIGHT';
    state.target = null;
    state.wardCharges = 0;
    state.message = 'Find a bough and flint. The dusk bell is close.';
    state.messageTimer = 5;
    state.flash = null;
    state.fx = [];
    state.over = false;
    state.lastAction = 'No camp yet';
  }

  function say(message, color = '#f2e8cb') {
    state.message = message;
    state.messageTimer = 4.5;
    state.flash = { text: message, color, timer: 2.2 };
  }

  function addFx(text, x, y, color = '#ffd27d') {
    state.fx.push({ text, x, y, color, timer: 2.4 });
  }

  function tryGather() {
    let nearest = null;
    let nearestDistance = 96;
    for (const node of state.nodes) {
      if (node.depleted) continue;
      const d = distance(node, state.player);
      if (d < nearestDistance) { nearest = node; nearestDistance = d; }
    }
    if (!nearest) { say('Move closer to a glowing resource node.', '#9db1ad'); return false; }
    nearest.depleted = true;
    state.inventory.add(nearest.type, nearest.type === 'berries' ? 2 : 1);
    state.lastAction = `Gathered ${nearest.label.toLowerCase()}`;
    const amount = nearest.type === 'berries' ? '+2' : '+1';
    addFx(`${nearest.label} ${amount}`, nearest.x, nearest.y - 30, nearest.type === 'berries' ? '#f09ac1' : '#ffd27d');
    say(`${nearest.label} gathered. Your hands are full of a plan.`, '#ffd27d');
    return true;
  }

  function tryEat() {
    if (!state.inventory.remove('berries', 1)) { say('No berries left. The hunger line is getting loud.', '#ff9f57'); return false; }
    state.player.hunger = Math.min(100, state.player.hunger + 25);
    state.player.health = Math.min(100, state.player.health + 3);
    state.lastAction = 'Ate bramble berries';
    addFx('HUNGER +25', state.player.x, state.player.y - 42, '#f09ac1');
    say('Bramble berries: sharp, sweet, enough.', '#f09ac1');
    return true;
  }

  function moveTo(point) {
    state.target = { x: Math.max(80, Math.min(WORLD.width - 80, point.x)), y: Math.max(90, Math.min(WORLD.height - 80, point.y)) };
  }

  function tryCraft() {
    if (!craftWard(state.inventory)) { say('The ward needs 2 driftwood, 2 flint, and 1 reed fiber.', '#ff9f57'); return false; }
    state.wardCharges = Math.min(3, state.wardCharges + 3);
    state.lastAction = 'Forged an Ember Ward';
    addFx('EMBER WARD READY', state.player.x, state.player.y - 45, '#ffb168');
    say('Ember Ward forged. It turns one bite of dark into distance.', '#ffb168');
    return true;
  }

  function tryBuild() {
    if (state.shelter) { say('The kindle shelter is already standing. Stay within its glow.', '#6fbd87'); return false; }
    if (!buildShelter(state.inventory)) { say('Shelter needs 4 driftwood, 2 flint, and 3 reed fiber.', '#ff9f57'); return false; }
    state.shelter = { x: state.player.x - 92, y: state.player.y - 72, radius: 120 };
    state.lastAction = 'Built a kindle shelter';
    addFx('SHELTER RAISED', state.shelter.x, state.shelter.y - 45, '#6fbd87');
    say('Kindle shelter raised. Night can find you, but it cannot own you.', '#8de4aa');
    return true;
  }

  function update(dt, direction) {
    if (state.over) return;
    state.time += dt;
    if (state.time >= DAY_LENGTH) { state.time -= DAY_LENGTH; state.day += 1; say(`Dawn on day ${state.day}. The marsh remembers.`, '#ffd27d'); }
    state.phase = phaseFor(state.time);
    const sheltered = Boolean(state.shelter && distance(state.shelter, state.player) < state.shelter.radius);
    let movement = direction;
    if (movement.x === 0 && movement.y === 0 && state.target) {
      const dx = state.target.x - state.player.x;
      const dy = state.target.y - state.player.y;
      const distanceToTarget = Math.hypot(dx, dy);
      if (distanceToTarget < 40) {
        state.target = null;
        tryGather();
      } else movement = { x: dx / distanceToTarget, y: dy / distanceToTarget };
    } else if (movement.x !== 0 || movement.y !== 0) state.target = null;
    updatePlayer(state.player, movement, dt, sheltered);
    state.player.hunger = Math.max(0, state.player.hunger - dt * (state.phase === 'NIGHT' ? 0.075 : 0.045));
    if (state.player.hunger <= 0) state.player.health = Math.max(0, state.player.health - dt * 1.4);
    const attack = updateMurkling(state.enemy, state.player, dt, state.phase === 'NIGHT', sheltered);
    if (attack) {
      if (state.wardCharges > 0) {
        state.wardCharges -= 1;
        repelMurkling(state.enemy, state.player);
        addFx('WARD FLARE  −1', state.player.x, state.player.y - 58, '#ffbe70');
        say('The Ember Ward flares. One more night, bought with gathered things.', '#ffbe70');
      } else if (state.player.invulnerable <= 0) {
        state.player.health = Math.max(0, state.player.health - attack.damage);
        state.player.invulnerable = 1.1;
        addFx(`-${attack.damage} HEALTH`, state.player.x, state.player.y - 45, '#ff6b77');
        say('The Murkling got through. Build light, or keep moving.', '#ff8290');
      }
    }
    if (state.player.health <= 0) { state.over = true; say('The marsh goes quiet. Press R to rekindle the run.', '#ff6b77'); }
    state.messageTimer = Math.max(0, state.messageTimer - dt);
    if (state.flash) { state.flash.timer -= dt; if (state.flash.timer <= 0) state.flash = null; }
    state.fx = state.fx.filter((item) => { item.timer -= dt; item.y -= dt * 12; return item.timer > 0; });
  }

  return {
    state,
    reset,
    update,
    tryGather,
    tryEat,
    tryCraft,
    tryBuild,
    moveTo,
    isSheltered() { return Boolean(state.shelter && distance(state.shelter, state.player) < state.shelter.radius); },
  };
}
