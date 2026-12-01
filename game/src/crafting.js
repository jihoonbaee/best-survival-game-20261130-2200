export const RECIPES = {
  campfire: { name: 'Campfire', short: 'light radius + warmth', costs: { wood: 4, stone: 3, fiber: 1 } },
  torch: { name: 'Torch ×2', short: 'portable light for a risky run', costs: { wood: 1, fiber: 1 } },
  shelter: { name: 'Shelter', short: 'heals inside; blocks attacks', costs: { wood: 6, stone: 2, fiber: 4 } },
  wall: { name: 'Wall segment', short: 'a barrier that buys time', costs: { wood: 3, stone: 1 } },
  cooked: { name: 'Cooked food', short: 'big hunger + warmth recovery', costs: { berries: 1, wood: 1 } },
  tool: { name: 'Stone tool', short: 'gather two resources at once', costs: { wood: 2, stone: 3, fiber: 1 } },
  chest: { name: 'Storage chest', short: 'stash gathered supplies at camp', costs: { wood: 5, stone: 2 } },
  hearth: { name: 'Hearth upgrade', short: 'bigger light, warmth, and wolf deterrence', costs: { wood: 6, stone: 4 } },
  lodge: { name: 'Lodge upgrade', short: 'the largest firelight and warmth ring', costs: { wood: 10, stone: 7 } },
  spike: { name: 'Spike trap', short: 'damages wolves that step across it', costs: { wood: 2, stone: 2 } },
  snare: { name: 'Snare trap', short: 'stuns a wolf for three seconds', costs: { wood: 2, fiber: 3 } },
};

function canPay(inventory, costs) {
  return Object.entries(costs).every(([name, amount]) => inventory.count(name) >= amount);
}

function pay(inventory, costs) {
  for (const [name, amount] of Object.entries(costs)) inventory.remove(name, amount);
}

export function costText(costs) {
  return Object.entries(costs).map(([name, amount]) => `${amount} ${name}`).join('  ·  ');
}

export function craftRecipe(inventory, id) {
  const recipe = RECIPES[id];
  if (!recipe || !canPay(inventory, recipe.costs)) return false;
  pay(inventory, recipe.costs);
  if (id === 'torch') inventory.add('torch', 2);
  if (id === 'cooked') inventory.add('cooked', 1);
  if (id === 'tool') inventory.add('tool', 1);
  return true;
}

export function buildShelter(inventory) { return craftRecipe(inventory, 'shelter'); }

export function canCraft(inventory, recipe) { return canPay(inventory, recipe.costs); }
