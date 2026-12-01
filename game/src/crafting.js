export const RECIPES = {
  ward: { name: 'Ember Ward', short: 'glows back at the dark', costs: { wood: 2, stone: 2, fiber: 1 } },
  shelter: { name: 'Kindle shelter', short: 'makes a safe pocket at night', costs: { wood: 4, stone: 2, fiber: 3 } },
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

export function craftWard(inventory) {
  if (!canPay(inventory, RECIPES.ward.costs)) return false;
  pay(inventory, RECIPES.ward.costs);
  inventory.add('ember', 1);
  return true;
}

export function buildShelter(inventory) {
  if (!canPay(inventory, RECIPES.shelter.costs)) return false;
  pay(inventory, RECIPES.shelter.costs);
  return true;
}

export function canCraft(inventory, recipe) { return canPay(inventory, recipe.costs); }
