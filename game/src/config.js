// Curling game constants: one logical canvas of 1280x800, sheet thrown left to right.
export const VIEW = { width: 1280, height: 800 };
export const SHEET = { left: 40, right: 920, top: 240, bottom: 560, centerY: 400 };
export const HACK_X = 120;
export const HOG_X = 300;
export const TEE_X = 780;
export const TEE_Y = 400;
export const BACK_X = 880;
export const RINGS = [
  { r: 140, color: '#2f6fb2' },
  { r: 95, color: '#f4f6f8' },
  { r: 50, color: '#d23c2e' },
  { r: 16, color: '#f4f6f8' },
];
export const STONE_R = 15;
export const ENDS = 6;
export const STONES_PER_END = 8;
export const STEP = 1 / 60;
export const FRICTION = 80;
export const SWEEP_FRICTION = 40;
export const MAX_SPEED = 560;
export const MIN_SPEED = 80;
export const CURL_K = 26;
export const STOP_SPEED = 5;
export const RESTITUTION = 0.92;
export const AIM_LIMIT = 0.35;
export const BEST_KEY = 'curling-best';
export const TEAM_RED = 'red';
export const TEAM_YELLOW = 'yellow';
export const TEAM_COLOR = { red: '#d23c2e', yellow: '#f2b705' };
export const TEAM_NAME = { red: '红队 · 你', yellow: '黄队 · 电脑' };

export function otherTeam(team) {
  return team === TEAM_RED ? TEAM_YELLOW : TEAM_RED;
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
