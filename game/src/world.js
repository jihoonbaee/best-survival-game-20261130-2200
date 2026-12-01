import { DAY_LENGTH, GOAL_NIGHTS, WALL, WORLD, phaseFor } from './config.js';
import { RECIPES, costText, craftRecipe } from './crafting.js';
import { createInventory } from './inventory.js';
import { createAlpha, createWolf, repelWolf, updateWolf } from './enemies.js';
import { createPlayer, updatePlayer } from './player.js';

const NODE_SEED = [
  ['wood', 790, 600, 'Pine tree'], ['stone', 1180, 520, 'River stone'], ['fiber', 710, 790, 'Reed bed'],
  ['berries', 930, 825, 'Berry bush'], ['wood', 1390, 455, 'Cedar tree'], ['stone', 1535, 760, 'Slate rock'],
  ['fiber', 570, 470, 'Tall reeds'], ['berries', 1300, 385, 'Night berries'], ['wood', 1780, 640, 'Driftwood'],
  ['wood', 1660, 960, 'Storm pine'], ['wood', 1950, 780, 'Fallen tree'], ['stone', 1460, 930, 'Silver rock'],
  ['stone', 1810, 1080, 'River glass'], ['fiber', 650, 1030, 'Long reeds'], ['fiber', 1170, 950, 'Redgrass'],
  ['berries', 1060, 900, 'Moonfruit bush'], ['wood', 410, 820, 'Marsh pine'], ['stone', 420, 580, 'Mossy rock'],
  ['berries', 530, 900, 'Wild berry bush'],
];

export const CAMPFIRE_TIERS = [
  { tier: 0, name: 'campfire', light: 178, warmth: 150, deter: 210, upgrade: { wood: 6, stone: 4 } },
  { tier: 1, name: 'hearth', light: 238, warmth: 205, deter: 270, upgrade: { wood: 10, stone: 7 } },
  { tier: 2, name: 'lodge', light: 310, warmth: 270, deter: 340, upgrade: null },
];

function fireStats(tier) {
  const data = CAMPFIRE_TIERS[Math.max(0, Math.min(CAMPFIRE_TIERS.length - 1, tier))];
  return { tier: data.tier, tierName: data.name, radius: data.light, lightRadius: data.light, warmthRadius: data.warmth, deterRadius: data.deter };
}

function dogStart(player) {
  return { x: player.x - 52, y: player.y + 34, barkCooldown: 2.6, warning: 0 };
}

function makeNodes() {
  return NODE_SEED.map(([type, x, y, label], index) => ({ id: index, type, x, y, label, depleted: false, sway: index * .7 }));
}

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function createWorld() {
  const state = {
    time: DAY_LENGTH * .35,
    day: 1,
    nights: 0,
    goalNights: GOAL_NIGHTS,
    player: createPlayer(),
    inventory: createInventory({ wood: 2, stone: 1, fiber: 2, berries: 2, cooked: 0, torch: 0, tool: 0 }),
    nodes: makeNodes(),
    wolves: [createWolf(1450, 520, 0), createWolf(1630, 780, 1)],
    enemy: null,
    campfire: null,
    campfireTier: 0,
    shelter: null,
    chest: null,
    walls: [],
    torches: [],
    traps: [],
    dog: dogStart({ x: 1080, y: 665 }),
    alpha: null,
    alphaSpawned: false,
    stored: { wood: 0, stone: 0, berries: 0, fiber: 0 },
    phase: 'DAYLIGHT',
    target: null,
    panel: 'field',
    selectedRecipe: 'campfire',
    message: 'Gather wood, stone, berries, and fiber before the first night.',
    messageTimer: 6,
    flash: null,
    fx: [],
    shake: 0,
    focusNode: 0,
    actionHint: 'E  GATHER PINE TREE',
    over: false,
    victory: false,
    started: false,
    lastAction: 'No camp yet · gather materials',
    weather: 'clear',
    weatherTimer: 22,
  };
  state.enemy = state.wolves[0];

  function reset() {
    state.time = DAY_LENGTH * .35;
    state.day = 1;
    state.nights = 0;
    state.player = createPlayer();
    state.inventory = createInventory({ wood: 2, stone: 1, fiber: 2, berries: 2, cooked: 0, torch: 0, tool: 0 });
    state.nodes = makeNodes();
    state.wolves = [createWolf(1450, 520, 0), createWolf(1630, 780, 1)];
    state.enemy = state.wolves[0];
    state.campfire = null;
    state.campfireTier = 0;
    state.shelter = null;
    state.chest = null;
    state.walls = [];
    state.torches = [];
    state.traps = [];
    state.dog = dogStart(state.player);
    state.alpha = null;
    state.alphaSpawned = false;
    state.stored = { wood: 0, stone: 0, berries: 0, fiber: 0 };
    state.phase = phaseFor(state.time);
    state.target = null;
    state.panel = 'field';
    state.selectedRecipe = 'campfire';
    state.message = 'Gather wood, stone, berries, and fiber before the first night.';
    state.messageTimer = 6;
    state.flash = null;
    state.fx = [];
    state.shake = 0;
    state.focusNode = 0;
    state.actionHint = 'E  GATHER PINE TREE';
    state.over = false;
    state.victory = false;
    state.started = true;
    state.lastAction = 'No camp yet · gather materials';
    state.weather = 'clear';
    state.weatherTimer = 22;
  }

  function say(message, color = '#f2e8cb') {
    state.message = message;
    state.messageTimer = 4.5;
    state.flash = { text: message, color, timer: 2.2 };
  }

  function addFx(textValue, x, y, color = '#ffd27d') {
    state.fx.push({ text: textValue, x, y, color, timer: 2.4 });
  }

  function nearestNode(maximum = 120) {
    let nearest = null;
    let nearestDistance = maximum;
    for (const node of state.nodes) {
      if (node.depleted) continue;
      const d = distance(node, state.player);
      if (d < nearestDistance) { nearest = node; nearestDistance = d; }
    }
    return nearest;
  }

  function tryStore() {
    if (!state.chest || distance(state.chest, state.player) > 110) return false;
    let amount = 0;
    for (const name of ['wood', 'stone', 'berries', 'fiber']) {
      const count = state.inventory.count(name);
      if (count > 0) { state.inventory.remove(name, count); state.stored[name] += count; amount += count; }
    }
    if (!amount) { say('The chest is ready for gathered supplies.', '#9db1ad'); return true; }
    state.lastAction = `Stored ${amount} gathered materials in the chest`;
    addFx(`STORED +${amount}`, state.chest.x, state.chest.y - 32, '#8dd69d');
    say(`Chest stocked. Camp stores ${state.stored.wood + state.stored.stone + state.stored.berries + state.stored.fiber} materials.`, '#8dd69d');
    return true;
  }

  function nearestDamagedWall() {
    let nearest = null;
    let nearestDistance = WALL.repairRange;
    for (const wall of state.walls) {
      if (wall.health <= 0 || wall.health >= WALL.maxHealth) continue;
      const d = distance(wall, state.player);
      if (d < nearestDistance) { nearest = wall; nearestDistance = d; }
    }
    return nearest;
  }

  function tryGather() {
    const wall = nearestDamagedWall();
    if (wall) {
      if (!state.inventory.remove('wood', 1)) { say('Wall repair needs 1 wood. Gather supplies first.', '#ff9f57'); return false; }
      wall.health = WALL.maxHealth;
      state.lastAction = 'Repaired wall to 100 health · spent 1 wood';
      addFx('WALL REPAIRED 100/100 · -1 WOOD', wall.x, wall.y + 32, '#b9d4c6');
      say('Wall repaired. One wood restores the barrier to full health.', '#b9d4c6');
      updateHint();
      return true;
    }
    if (state.campfire && distance(state.campfire, state.player) < 112 && state.inventory.count('wood') > 0) {
      state.inventory.remove('wood', 1);
      state.campfire.fuel = Math.min(100, state.campfire.fuel + 28);
      state.campfire.lit = true;
      state.lastAction = 'Fed the campfire with gathered wood';
      addFx('FIRE FUEL +28', state.campfire.x, state.campfire.y - 38, '#ffbd67');
      say('The campfire catches. Its light keeps the shadow wolves outside.', '#ffbd67');
      return true;
    }
    if (tryStore()) return true;
    const nearest = nearestNode();
    if (!nearest) { say('Move closer to a tree, rock, reed bed, or berry bush.', '#9db1ad'); return false; }
    nearest.depleted = true;
    const multiplier = state.inventory.count('tool') > 0 ? 2 : 1;
    const amount = nearest.type === 'berries' ? 2 * multiplier : multiplier;
    state.inventory.add(nearest.type, amount);
    state.focusNode = null;
    state.lastAction = `Gathered ${nearest.label.toLowerCase()}  +${amount} ${nearest.type}`;
    addFx(`${nearest.label.toUpperCase()}  +${amount}`, nearest.x, nearest.y - 32, nearest.type === 'berries' ? '#f09ac1' : '#ffd27d');
    say(`${nearest.label} gathered. Choose what the next night costs.`, '#ffd27d');
    return true;
  }

  function tryEat() {
    if (state.inventory.remove('cooked', 1)) {
      state.player.hunger = Math.min(100, state.player.hunger + 38);
      state.player.health = Math.min(100, state.player.health + 6);
      state.player.warmth = Math.min(100, state.player.warmth + 20);
      state.lastAction = 'Ate a cooked field meal';
      addFx('MEAL  +38 HUNGER', state.player.x, state.player.y - 42, '#f09ac1');
      say('Hot cooked food restores hunger, warmth, and a little health.', '#f09ac1');
      return true;
    }
    if (!state.inventory.remove('berries', 1)) { say('No food left. Gather berries or cook a meal.', '#ff9f57'); return false; }
    state.player.hunger = Math.min(100, state.player.hunger + 22);
    state.player.health = Math.min(100, state.player.health + 2);
    state.lastAction = 'Ate wild berries';
    addFx('BERRIES  +22 HUNGER', state.player.x, state.player.y - 42, '#f09ac1');
    say('Berries buy time. Cook them at camp for a stronger meal.', '#f09ac1');
    return true;
  }

  function tryUseTorch() {
    if (!state.inventory.remove('torch', 1)) { say('Craft a torch first: 1 wood + 1 fiber.', '#ff9f57'); return false; }
    state.torches.push({ x: state.player.x + state.player.facing * 18, y: state.player.y + 6, life: 42, radius: 128 });
    state.lastAction = 'Lit a portable torch';
    say('Torch lit. Portable light lasts 42 seconds.', '#ffbd67');
    return true;
  }

  function applyFireTier(tier) {
    state.campfireTier = tier;
    state.campfire = { ...state.campfire, ...fireStats(tier) };
    return CAMPFIRE_TIERS[tier];
  }

  function tryUpgradeFire() {
    if (!state.campfire) { say('Build a campfire before upgrading it.', '#ff9f57'); return false; }
    if (state.campfireTier >= CAMPFIRE_TIERS.length - 1) { say('The lodge is the final campfire tier.', '#ffbd67'); return false; }
    const current = CAMPFIRE_TIERS[state.campfireTier];
    const cost = current.upgrade;
    if (!Object.entries(cost).every(([name, amount]) => state.inventory.count(name) >= amount)) {
      say(`Upgrade to ${CAMPFIRE_TIERS[state.campfireTier + 1].name} needs ${costText(cost)}.`, '#ff9f57');
      return false;
    }
    for (const [name, amount] of Object.entries(cost)) state.inventory.remove(name, amount);
    const next = applyFireTier(state.campfireTier + 1);
    state.lastAction = `Upgraded the campfire to a ${next.name}`;
    addFx(`${next.name.toUpperCase()} BUILT`, state.campfire.x, state.campfire.y - 44, '#ffbd67');
    say(`The fire grows into a ${next.name}: wider light, warmth, and wolf deterrence.`, '#ffbd67');
    return true;
  }

  function tryCraft(id = state.selectedRecipe) {
    const recipe = RECIPES[id];
    if (!recipe) return false;
    state.selectedRecipe = id;
    if (id === 'campfire' && state.campfire) { say('Campfire already built. Feed it wood with E.', '#ffbd67'); return false; }
    if (id === 'shelter' && state.shelter) { say('Shelter already standing. Its pocket heals you at night.', '#8de4aa'); return false; }
    if (id === 'chest' && state.chest) { say('Storage chest already placed beside camp.', '#8de4aa'); return false; }
    if (id === 'hearth' || id === 'lodge') {
      const target = id === 'hearth' ? 1 : 2;
      if (!state.campfire) { say('Build a campfire before upgrading it.', '#ff9f57'); return false; }
      if (state.campfireTier >= target) { say(`${recipe.name} is already standing.`, '#ffbd67'); return false; }
      if (state.campfireTier !== target - 1) { say('Upgrade the campfire in order: campfire, then hearth, then lodge.', '#ff9f57'); return false; }
      if (!craftRecipe(state.inventory, id)) { say(`${recipe.name} needs ${costText(recipe.costs)}.`, '#ff9f57'); return false; }
      const next = applyFireTier(target);
      state.lastAction = `Upgraded the campfire to a ${next.name}`;
      addFx(`${next.name.toUpperCase()} BUILT`, state.campfire.x, state.campfire.y - 44, '#ffbd67');
      say(`The fire grows into a ${next.name}: wider light, warmth, and wolf deterrence.`, '#ffbd67');
      return true;
    }
    if (!craftRecipe(state.inventory, id)) { say(`${recipe.name} needs ${costText(recipe.costs)}.`, '#ff9f57'); return false; }
    if (id === 'campfire') {
      state.campfireTier = 0;
      state.campfire = { x: state.player.x - 92, y: state.player.y + 8, ...fireStats(0), fuel: 100, lit: true };
      state.lastAction = 'Built and lit a campfire';
      addFx('CAMPFIRE LIT', state.campfire.x, state.campfire.y - 42, '#ffbd67');
      say('Campfire lit. Its radius warms you and turns wolves away.', '#ffbd67');
    } else if (id === 'shelter') {
      state.shelter = { x: state.player.x - 180, y: state.player.y - 86, radius: 128 };
      state.lastAction = 'Built a shelter beside the fire';
      addFx('SHELTER BUILT', state.shelter.x, state.shelter.y - 48, '#8de4aa');
      say('Shelter raised. Stay inside its radius to recover health.', '#8de4aa');
    } else if (id === 'wall') {
      state.walls.push({ x: state.player.x - 52, y: state.player.y + 44, health: WALL.maxHealth });
      state.lastAction = 'Built a wall segment around camp';
      addFx('WALL BUILT', state.player.x - 52, state.player.y + 12, '#b9d4c6');
      say('Wall segment placed. Build a ring while the daylight lasts.', '#b9d4c6');
    } else if (id === 'chest') {
      state.chest = { x: state.player.x - 42, y: state.player.y + 60, stored: 0 };
      state.lastAction = 'Placed a storage chest';
      addFx('STORAGE READY', state.chest.x, state.chest.y - 28, '#8dd69d');
      say('Storage chest placed. Press E beside it to stash materials.', '#8dd69d');
    } else if (id === 'torch') {
      state.lastAction = 'Crafted two portable torches';
      addFx('TORCH ×2', state.player.x, state.player.y - 44, '#ffbd67');
      say('Two torches crafted. T lights one when the path gets dark.', '#ffbd67');
    } else if (id === 'spike') {
      const trap = { type: 'spike', x: state.player.x + state.player.facing * 48, y: state.player.y + 14, radius: 34, uses: 3 };
      state.traps.push(trap);
      state.lastAction = 'Placed a spike trap on the wolf path';
      addFx('SPIKE TRAP SET', trap.x, trap.y - 34, '#ff9a78');
      say('Spike trap set. Wolves that cross it bleed and recoil.', '#ff9a78');
    } else if (id === 'snare') {
      const trap = { type: 'snare', x: state.player.x - state.player.facing * 44, y: state.player.y + 20, radius: 38, uses: 1 };
      state.traps.push(trap);
      state.lastAction = 'Placed a snare trap on the wolf path';
      addFx('SNARE TRAP SET', trap.x, trap.y - 34, '#9fd9e5');
      say('Snare trap set. One wolf will be held for three seconds.', '#9fd9e5');
    } else if (id === 'cooked') {
      state.lastAction = 'Cooked a berry field meal';
      addFx('COOKED MEAL +1', state.player.x, state.player.y - 44, '#f09ac1');
      say('Cooked food is worth more hunger and warmth than raw berries.', '#f09ac1');
    } else if (id === 'tool') {
      state.lastAction = 'Crafted a stone tool';
      addFx('STONE TOOL READY', state.player.x, state.player.y - 44, '#bfe4df');
      say('Stone tool ready. Gathered nodes now yield double materials.', '#bfe4df');
    }
    return true;
  }

  function moveTo(point) {
    state.target = { x: Math.max(80, Math.min(WORLD.width - 80, point.x)), y: Math.max(120, Math.min(WORLD.height - 80, point.y)) };
  }

  function updateHint() {
    state.focusNode = null;
    if (nearestDamagedWall()) { state.actionHint = 'E  REPAIR WALL  ·  1 WOOD'; return; }
    if (state.campfire && distance(state.campfire, state.player) < 112 && state.inventory.count('wood') > 0) { state.actionHint = 'E  ADD WOOD  ·  F  EAT'; return; }
    if (state.chest && distance(state.chest, state.player) <= 110) { state.actionHint = 'E  STORE GATHERED MATERIALS'; return; }
    const node = nearestNode(108);
    if (node) { state.focusNode = node.id; state.actionHint = `E  GATHER ${node.label.toUpperCase()}`; return; }
    state.actionHint = state.phase === 'NIGHT' ? 'F  EAT  ·  T  LIGHT TORCH  ·  FIND FIRE' : 'E  GATHER  ·  C  CRAFT  ·  I  OPEN KIT';
  }

  function updateDog(dt) {
    const dog = state.dog;
    if (!dog) return;
    const targetX = state.player.x - state.player.facing * 46;
    const targetY = state.player.y + 34;
    const lag = Math.min(1, dt * 2.4);
    dog.x += (targetX - dog.x) * lag;
    dog.y += (targetY - dog.y) * lag;
    dog.barkCooldown = Math.max(0, (dog.barkCooldown ?? 0) - dt);
    dog.warning = Math.max(0, (dog.warning ?? 0) - dt);
    if (dog.barkCooldown > 0) return;
    const threat = state.wolves.find((wolf) => distance(wolf, dog) < 260);
    if (!threat) return;
    dog.barkCooldown = 4;
    dog.warning = 1.5;
    addFx('!  WOOF  ·  WOLF NEAR', dog.x, dog.y - 34, '#ffe2a3');
    for (const wolf of state.wolves) {
      if (distance(wolf, dog) < 320) wolf.hesitate = Math.max(wolf.hesitate ?? 0, .5);
    }
    say('The dog barks a warning. The wolves hesitate for half a second.', '#ffe2a3');
  }

  function updateTraps() {
    if (!state.traps.length) return;
    for (const trap of state.traps) {
      for (const wolf of state.wolves) {
        if (wolf.health <= 0) continue;
        if ((wolf.trapTimer ?? 0) > 0) continue;
        if (distance(trap, wolf) > trap.radius + wolf.radius) continue;
        if (trap.type === 'spike') {
          const damage = wolf.isAlpha ? 50 : 40;
          wolf.health = Math.max(0, wolf.health - damage);
          wolf.trapTimer = 1.1;
          trap.uses = Math.max(0, trap.uses - 1);
          addFx(`SPIKE  -${damage}`, wolf.x, wolf.y - 42, '#ff9a78');
          if (wolf.health <= 0) addFx('WOLF DOWN', wolf.x, wolf.y - 58, '#8dd69d');
        } else if (trap.type === 'snare') {
          wolf.stun = Math.max(wolf.stun ?? 0, 3);
          wolf.trapTimer = 3;
          trap.uses = 0;
          addFx('SNARED  ·  3s', wolf.x, wolf.y - 42, '#9fd9e5');
        }
      }
    }
    state.traps = state.traps.filter((trap) => trap.uses > 0);
    const fallen = state.wolves.filter((wolf) => wolf.health <= 0);
    if (!fallen.length) return;
    state.wolves = state.wolves.filter((wolf) => wolf.health > 0);
    for (const wolf of fallen) {
      if (wolf === state.alpha) {
        state.alpha = null;
        addFx('ALPHA DEFEATED', wolf.x, wolf.y - 64, '#8de4aa');
        say('The alpha wolf falls. The marsh exhales.', '#8de4aa');
      }
    }
    if (!state.enemy || state.enemy.health <= 0) state.enemy = state.wolves[0] ?? null;
  }

  function spawnAlpha() {
    if (state.alphaSpawned) return;
    state.alphaSpawned = true;
    const x = Math.max(120, Math.min(WORLD.width - 120, state.player.x + 540));
    const y = Math.max(140, Math.min(WORLD.height - 120, state.player.y - 120));
    const alpha = createAlpha(x, y);
    state.wolves.push(alpha);
    state.alpha = alpha;
    state.enemy = alpha;
    addFx('ALPHA WOLF  ·  300 HP', x, y - 62, '#ff9a78');
    say('Night seven. A huge alpha wolf stalks out of the dark.', '#ff9a78');
  }

  function update(dt, direction) {
    if (state.over || state.victory) return;
    const oldPhase = state.phase;
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
    }
    state.phase = phaseFor(state.time);
    if (state.phase === 'NIGHT' && state.day >= state.goalNights) spawnAlpha();
    if (oldPhase === 'NIGHT' && state.phase === 'DAWN') {
      state.nights += 1;
      say(`Dawn after night ${state.nights}. ${Math.max(0, GOAL_NIGHTS - state.nights)} more to survive.`, '#ffd27d');
      if (state.nights >= state.goalNights) { state.victory = true; say('Seven nights survived. The ember holds.', '#8de4aa'); return; }
    }
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weather = state.weather === 'rain' ? 'clear' : 'rain';
      state.weatherTimer = state.weather === 'rain' ? 22 : 30;
      say(state.weather === 'rain' ? 'Rain rolls across the marsh. Warmth drains faster.' : 'The storm passes. Gather before the next dark.', state.weather === 'rain' ? '#9fd9e5' : '#ffd27d');
    }
    const sheltered = Boolean(state.shelter && distance(state.shelter, state.player) < state.shelter.radius);
    let movement = direction;
    if (movement.x === 0 && movement.y === 0 && state.target) {
      const dx = state.target.x - state.player.x;
      const dy = state.target.y - state.player.y;
      const distanceToTarget = Math.hypot(dx, dy);
      if (distanceToTarget < 40) { state.target = null; tryGather(); }
      else movement = { x: dx / distanceToTarget, y: dy / distanceToTarget };
    } else if (movement.x !== 0 || movement.y !== 0) state.target = null;
    updatePlayer(state.player, movement, dt, sheltered);
    updateDog(dt);
    state.player.hunger = Math.max(0, state.player.hunger - dt * (state.phase === 'NIGHT' ? .09 : .052));
    if (state.player.hunger <= 0) state.player.health = Math.max(0, state.player.health - dt * 1.5);
    const nearFire = Boolean(state.campfire?.lit && distance(state.campfire, state.player) < (state.campfire.warmthRadius ?? state.campfire.radius));
    const warmthDrain = state.weather === 'rain' ? .48 : state.phase === 'NIGHT' ? .16 : .035;
    state.player.warmth = Math.max(0, Math.min(100, state.player.warmth + (nearFire ? 1.7 : sheltered ? .38 : -warmthDrain) * dt));
    if (state.player.warmth <= 0) state.player.health = Math.max(0, state.player.health - dt * 1.1);
    if (state.campfire?.lit) {
      state.campfire.fuel -= dt * (state.phase === 'NIGHT' ? .22 : .06);
      if (state.campfire.fuel <= 0) { state.campfire.fuel = 0; state.campfire.lit = false; say('The campfire went dark. Feed it wood before the wolves close in.', '#ff6b77'); }
    }
    const attack = state.wolves.map((wolf) => updateWolf(wolf, state.player, dt, state.phase === 'NIGHT', sheltered, state.campfire, state.walls)).find(Boolean);
    state.walls = state.walls.filter((wall) => wall.health > 0);
    updateTraps();
    if (attack && state.player.invulnerable <= 0) {
      state.player.health = Math.max(0, state.player.health - attack.damage);
      state.player.invulnerable = 1.1;
      state.shake = Math.max(state.shake ?? 0, .5);
      addFx(`-${attack.damage} HEALTH`, state.player.x, state.player.y - 45, '#ff6b77');
      say('A shadow wolf got through. Firelight buys distance; keep it fed.', '#ff8290');
    }
    for (const torch of state.torches) torch.life -= dt;
    state.torches = state.torches.filter((torch) => torch.life > 0);
    if (state.player.health <= 0 || state.player.warmth <= 0) { state.over = true; say('The marsh goes quiet. Press R to rekindle the run.', '#ff6b77'); }
    state.messageTimer = Math.max(0, state.messageTimer - dt);
    state.shake = Math.max(0, (state.shake ?? 0) - dt);
    if (state.flash) { state.flash.timer -= dt; if (state.flash.timer <= 0) state.flash = null; }
    state.fx = state.fx.filter((item) => { item.timer -= dt; item.y -= dt * 12; return item.timer > 0; });
    updateHint();
  }

  return {
    state,
    reset,
    update,
    tryGather,
    tryEat,
    tryUseTorch,
    tryCraft,
    tryUpgradeFire,
    tryBuild() { return tryCraft('shelter'); },
    moveTo,
    updateHint,
    isSheltered() { return Boolean(state.shelter && distance(state.shelter, state.player) < state.shelter.radius); },
  };
}
