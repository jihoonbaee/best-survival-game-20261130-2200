export const WORLD = { width: 2200, height: 1300 };
export const STEP = 1 / 60;
export const DAY_LENGTH = 105;
export const PLAYER_SPEED = 178;
export const GOAL_NIGHTS = 7;
export const WALL = { halfWidth: 46, halfHeight: 13, maxHealth: 100, damagePerSecond: 12, repairRange: 96 };
export const COLORS = {
  ink: '#07141d',
  paper: '#f2e8cb',
  muted: '#9db1ad',
  teal: '#58c7b3',
  ember: '#ff9f57',
  emberBright: '#ffd27d',
  berry: '#d877ad',
  danger: '#ff6b77',
  moss: '#6fbd87',
};

export function phaseFor(clock) {
  const sun = (clock / DAY_LENGTH) % 1;
  if (sun < 0.15) return 'DAWN';
  if (sun < 0.58) return 'DAYLIGHT';
  if (sun < 0.75) return 'DUSK';
  return 'NIGHT';
}

export function sunStrength(clock) {
  const sun = (clock / DAY_LENGTH) % 1;
  return Math.max(0, Math.sin((sun - 0.12) * Math.PI * 1.25));
}
