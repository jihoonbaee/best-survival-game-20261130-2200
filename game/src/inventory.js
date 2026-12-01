const ORDER = ['wood', 'stone', 'berries', 'fiber', 'cooked', 'torch', 'tool'];
const LABELS = {
  wood: 'Wood', stone: 'Stone', berries: 'Berries', fiber: 'Fiber', cooked: 'Cooked food', torch: 'Torch', tool: 'Stone tool',
};
const SYMBOLS = { wood: '▰', stone: '◆', berries: '✦', fiber: '〽', cooked: '●', torch: '♨', tool: '⛏' };

export function createInventory(seed = {}) {
  const items = Object.fromEntries(ORDER.map((name) => [name, Math.max(0, seed[name] ?? 0)]));
  return {
    order: ORDER,
    items,
    add(name, amount = 1) { items[name] = (items[name] ?? 0) + amount; return items[name]; },
    remove(name, amount = 1) {
      if ((items[name] ?? 0) < amount) return false;
      items[name] -= amount;
      return true;
    },
    count(name) { return items[name] ?? 0; },
    total() { return ORDER.reduce((sum, name) => sum + items[name], 0); },
    label(name) { return LABELS[name] ?? name; },
    symbol(name) { return SYMBOLS[name] ?? '?'; },
    snapshot() { return Object.fromEntries(ORDER.map((name) => [name, items[name]])); },
  };
}
