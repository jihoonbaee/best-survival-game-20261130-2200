import { DAY_LENGTH, phaseFor } from './config.js';
import { createInventory } from './inventory.js';
import { createAlpha, createWolf } from './enemies.js';
import { createPlayer } from './player.js';

function common(state) {
  state.over = false;
  state.victory = false;
  state.flash = null;
  state.fx = [];
  state.target = null;
  state.selectedRecipe = 'campfire';
  state.weatherTimer = 999;
  state.wolves = [];
  state.traps = [];
  state.alpha = null;
  state.alphaSpawned = false;
  state.shake = 0;
  state.campfireTier = 0;
}

function base(state, player, inventory, campfire, shelter, chest, walls, wolves) {
  state.player = player;
  state.dog = { x: player.x - 52, y: player.y + 34, barkCooldown: 2.6, warning: 0 };
  state.inventory = createInventory(inventory);
  state.campfire = campfire;
  state.shelter = shelter;
  state.chest = chest;
  state.walls = walls;
  state.torches = [];
  state.wolves = wolves;
  state.enemy = wolves[0] ?? null;
  state.campfireTier = campfire?.tier ?? 0;
  state.nodes.forEach((node) => { node.depleted = false; });
}

export function stageShot(name, world) {
  const { state } = world;
  common(state);
  if (name === 'cover') {
    state.time = DAY_LENGTH * .34;
    state.phase = phaseFor(state.time);
    state.day = 1; state.nights = 0; state.weather = 'clear'; state.panel = 'field';
    const player = createPlayer(805, 690); player.health = 94; player.hunger = 78; player.stamina = 88; player.warmth = 91;
    base(state, player, { wood: 6, stone: 4, fiber: 5, berries: 4, cooked: 1, torch: 1, tool: 1 },
      { x: 650, y: 720, radius: 238, lightRadius: 238, warmthRadius: 205, deterRadius: 270, tier: 1, tierName: 'hearth', fuel: 82, lit: true },
      { x: 515, y: 650, radius: 128 }, { x: 570, y: 790, stored: 9 },
      [{ x: 475, y: 830, health: 100 }, { x: 610, y: 840, health: 100 }],
      [createWolf(1510, 500, 0)]);
    state.traps = [{ type: 'spike', x: 515, y: 792, radius: 34, uses: 3 }, { type: 'snare', x: 735, y: 792, radius: 38, uses: 1 }];
    state.dog.warning = 0;
    state.focusNode = 0;
    state.actionHint = 'E  GATHER PINE TREE  ·  C CRAFT';
    state.message = 'DAYLIGHT GATHER  ·  trees, rocks, berries, and reeds feed the camp';
    state.messageTimer = 999;
    state.lastAction = 'Mid-gather · pine tree marked  ·  tool doubles each haul';
    state.fx = [{ text: 'PINE TREE  ·  E GATHER', x: 790, y: 550, color: '#ffd27d', timer: 999 }, { text: 'BASE CAMP', x: 650, y: 668, color: '#ffbd70', timer: 999 }];
    return { screen: 'play', best: 0 };
  }
  if (name === 'night') {
    state.time = DAY_LENGTH * .89;
    state.phase = phaseFor(state.time);
    state.day = 2; state.nights = 1; state.weather = 'clear'; state.panel = 'field';
    const player = createPlayer(1015, 700); player.health = 58; player.hunger = 44; player.stamina = 52; player.warmth = 39;
    base(state, player, { wood: 3, stone: 3, fiber: 3, berries: 2, cooked: 1, torch: 1, tool: 1 },
      { x: 900, y: 700, radius: 238, lightRadius: 238, warmthRadius: 205, deterRadius: 270, tier: 1, tierName: 'hearth', fuel: 64, lit: true },
      { x: 725, y: 575, radius: 128 }, { x: 760, y: 805, stored: 14 },
      [{ x: 710, y: 835, health: 100 }, { x: 870, y: 850, health: 100 }],
      [createWolf(1195, 590, 0), createWolf(1235, 805, 1), createWolf(1325, 690, 2)]);
    const alpha = createAlpha(1215, 735); alpha.health = 214;
    state.alpha = alpha; state.alphaSpawned = true; state.wolves.push(alpha); state.enemy = alpha;
    state.traps = [{ type: 'spike', x: 1090, y: 760, radius: 34, uses: 2 }, { type: 'snare', x: 1160, y: 792, radius: 38, uses: 1 }];
    state.dog.warning = 1.5;
    state.focusNode = null;
    state.actionHint = 'F  EAT MEAL  ·  E  ADD WOOD  ·  STAY IN FIRELIGHT';
    state.message = 'NIGHT 2  ·  SHADOW WOLVES CIRCLE THE FIRELIGHT';
    state.messageTimer = 999;
    state.lastAction = 'Health under pressure · firelight holds the wolf line';
    state.fx = [{ text: 'FIRELIGHT RADIUS', x: 900, y: 500, color: '#ffbd70', timer: 999 }, { text: 'SHADOW WOLVES', x: 1260, y: 520, color: '#8fe4e2', timer: 999 }, { text: 'WARMTH LOW', x: 1015, y: 760, color: '#ff9a78', timer: 999 }];
    return { screen: 'play', best: 0 };
  }
  if (name === 'craft') {
    state.time = DAY_LENGTH * .53;
    state.phase = phaseFor(state.time);
    state.day = 2; state.nights = 1; state.weather = 'clear'; state.panel = 'craft';
    const player = createPlayer(1030, 700); player.health = 86; player.hunger = 67; player.stamina = 78; player.warmth = 75;
    base(state, player, { wood: 12, stone: 10, fiber: 8, berries: 6, cooked: 2, torch: 1, tool: 1 },
      { x: 900, y: 700, radius: 238, lightRadius: 238, warmthRadius: 205, deterRadius: 270, tier: 1, tierName: 'hearth', fuel: 82, lit: true },
      { x: 690, y: 570, radius: 128 }, { x: 740, y: 810, stored: 10 },
      [{ x: 720, y: 850, health: 100 }, { x: 890, y: 850, health: 100 }],
      [createWolf(1510, 475, 0)]);
    state.selectedRecipe = 'hearth';
    state.traps = [{ type: 'spike', x: 760, y: 790, radius: 34, uses: 3 }, { type: 'snare', x: 1060, y: 780, radius: 38, uses: 1 }];
    state.dog.warning = 0;
    state.focusNode = null;
    state.actionHint = 'CRAFT MENU OPEN  ·  CLICK A RECIPE';
    state.message = 'CRAFTING WINDOW  ·  choose the trade-off that keeps night two survivable';
    state.messageTimer = 999;
    state.lastAction = 'Campfire + shelter already built · materials ready for the next choice';
    state.fx = [{ text: 'SHELTER BUILT', x: 690, y: 485, color: '#8de4aa', timer: 999 }, { text: 'CAMPFIRE LIT', x: 900, y: 655, color: '#ffbd70', timer: 999 }, { text: 'STORAGE CHEST', x: 740, y: 850, color: '#8dd69d', timer: 999 }];
    return { screen: 'play', best: 0 };
  }
  state.time = DAY_LENGTH * .105;
  state.phase = phaseFor(state.time);
  state.day = 3; state.nights = 2; state.weather = 'rain'; state.panel = 'field';
  const player = createPlayer(1000, 700); player.health = 82; player.hunger = 43; player.stamina = 71; player.warmth = 29;
  base(state, player, { wood: 5, stone: 4, fiber: 5, berries: 2, cooked: 2, torch: 1, tool: 1 },
    { x: 880, y: 700, radius: 238, lightRadius: 238, warmthRadius: 205, deterRadius: 270, tier: 1, tierName: 'hearth', fuel: 73, lit: true, cooking: true },
    { x: 690, y: 570, radius: 128 }, { x: 735, y: 810, stored: 18 },
    [{ x: 680, y: 845, health: 100 }, { x: 850, y: 850, health: 100 }, { x: 1000, y: 775, health: 52 }],
    [createWolf(1510, 500, 0), createWolf(1630, 810, 1)]);
  // Run the same adjacent-wall action as E in live play; retain its real feedback.
  world.tryGather();
  const repairFx = state.fx;
  state.traps = [{ type: 'spike', x: 1120, y: 748, radius: 34, uses: 3 }, { type: 'snare', x: 1180, y: 690, radius: 38, uses: 1 }];
  state.dog.warning = 0;
  state.focusNode = null;
  state.actionHint = 'F  EAT COOKED MEAL  ·  T  LIGHT TORCH';
  state.message = 'DAWN STORM  ·  eat hot food, repair the camp, and keep the ember alive';
  state.messageTimer = 999;
  state.fx = [{ text: 'COOKING  ·  MEAL READY', x: 880, y: 645, color: '#f0a2ca', timer: 999 }, { text: 'RAIN  ·  WARMTH DRAIN', x: 1070, y: 380, color: '#9fd9e5', timer: 999 }, ...repairFx];
  return { screen: 'play', best: 0 };
}
