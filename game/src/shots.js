import { DAY_LENGTH, phaseFor } from './config.js';
import { createInventory } from './inventory.js';
import { createMurkling } from './enemies.js';
import { createPlayer } from './player.js';

function common(state) {
  state.over = false;
  state.flash = null;
  state.fx = [];
  state.day = 4;
  state.panel = 'field';
  state.target = null;
}

export function stageShot(name, world) {
  const { state } = world;
  common(state);
  if (name === 'day') {
    state.time = DAY_LENGTH * 0.43;
    state.phase = phaseFor(state.time);
    state.player = createPlayer(860, 650);
    state.player.health = 96; state.player.hunger = 78;
    state.inventory = createInventory({ wood: 1, stone: 0, fiber: 2, berries: 2, ember: 0 });
    state.shelter = null; state.wardCharges = 0;
    state.enemy = createMurkling(1240, 500);
    state.nodes.forEach((node) => { node.depleted = false; });
    state.message = 'Daylight run  ·  walk to a node and press E or click';
    state.messageTimer = 999;
    state.lastAction = 'Gather a bough before dusk';
    state.fx = [{ text: 'GLOWING RESOURCE', x: 885, y: 580, color: '#ffd27d', timer: 999 }];
    return { screen: 'play', best: 0 };
  }
  if (name === 'night') {
    state.time = DAY_LENGTH * 0.89;
    state.phase = phaseFor(state.time);
    state.player = createPlayer(1040, 670);
    state.player.health = 62; state.player.hunger = 54;
    state.inventory = createInventory({ wood: 2, stone: 2, fiber: 2, berries: 1, ember: 1 });
    state.shelter = { x: 875, y: 550, radius: 120 }; state.wardCharges = 1;
    state.enemy = createMurkling(1415, 600);
    state.message = 'NIGHT WATCH  ·  the Murkling is inside the lantern line';
    state.messageTimer = 999;
    state.lastAction = 'Murkling trail spotted';
    state.fx = [{ text: 'WARD CHARGES 01', x: 1010, y: 575, color: '#ffbe70', timer: 999 }];
    return { screen: 'play', best: 0 };
  }
  if (name === 'craft') {
    state.time = DAY_LENGTH * 0.71;
    state.phase = phaseFor(state.time);
    state.player = createPlayer(1060, 650);
    state.player.health = 88; state.player.hunger = 69;
    state.inventory = createInventory({ wood: 7, stone: 5, fiber: 5, berries: 3, ember: 1 });
    state.shelter = { x: 890, y: 540, radius: 120 }; state.wardCharges = 3;
    state.enemy = createMurkling(1430, 460);
    state.message = 'CRAFTING WINDOW  ·  spend gathered material before the sky turns';
    state.messageTimer = 999;
    state.lastAction = 'Ember Ward forged · kindle shelter standing';
    state.panel = 'craft';
    state.fx = [{ text: 'SHELTER RAISED', x: 890, y: 485, color: '#8de4aa', timer: 999 }, { text: 'EMBER WARD READY', x: 1060, y: 575, color: '#ffbe70', timer: 999 }];
    return { screen: 'play', best: 0 };
  }
  state.time = DAY_LENGTH * 0.75;
  state.phase = phaseFor(state.time);
  state.player = createPlayer(1040, 680);
  state.player.health = 82; state.player.hunger = 67;
  state.inventory = createInventory({ wood: 5, stone: 4, fiber: 4, berries: 2, ember: 1 });
  state.shelter = { x: 855, y: 535, radius: 120 }; state.wardCharges = 3;
  state.enemy = createMurkling(1390, 585);
  state.nodes.forEach((node) => { node.depleted = node.type === 'berries' && node.x < 1000; });
  state.message = 'CAMP READY  ·  shelter raised  ·  Ember Ward charged  ·  something watches';
  state.messageTimer = 999;
  state.lastAction = 'Gathered bramble berries  ·  built a kindle shelter';
  state.fx = [
    { text: 'BRAMBLE BERRIES +2', x: 900, y: 820, color: '#f09ac1', timer: 999 },
    { text: 'SHELTER RAISED', x: 855, y: 475, color: '#8de4aa', timer: 999 },
    { text: 'WARD CHARGES 03', x: 1040, y: 610, color: '#ffbe70', timer: 999 },
  ];
  return { screen: 'play', best: 0 };
}
