// Scrap Rocket — shared tuning constants and layout geometry.
// One job: every number the physics, builder and renderer agree on lives here.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// World physics (arcade metres, kilograms, seconds — tuned for a 1,000 m goal).
export const GRAVITY = 9.8; // m/s^2
export const AIR_DENSITY_SEA = 1.225; // kg/m^3, falls off with altitude
export const SCALE_HEIGHT = 8500; // m, exponential atmosphere
export const PX_PER_M = 0.55; // screen pixels per metre while flying
export const GROUND_Y = 640; // screen y of the launchpad ground in build mode
export const ROCKET_CX = 640; // screen x of the rocket centre column
export const ROCKET_SCREEN_Y = 430; // screen y of the rocket while flying

// Build rules.
export const SCRAP_BUDGET = 100; // scrap pieces the player may spend
export const GRID_COLS = 3;
export const GRID_ROWS = 8;
export const CELL = 54; // pixels per grid cell
export const GRID_X0 = ROCKET_CX - (GRID_COLS * CELL) / 2;
export const GRID_Y0 = GROUND_Y - GRID_ROWS * CELL;

// Flight goals (metres).
export const TARGETS = [500, 1000, 2000];
export const GOAL_APOGEE = 1000;
export const CHUTE_DEPLOY_ALT = 350; // m, parachute opens below this on descent
export const SAFE_LAND_SPEED = 12; // m/s, faster than this on touchdown = crash
export const SAFE_LAND_TILT = 0.35; // rad, more tilt than this on touchdown = crash

// Toolbar / panels (screen layout, 1280x800 logical canvas).
export const TOOLBAR = { x: 16, y: 96, w: 224, h: 560 };
export const STATS_PANEL = { x: 1040, y: 96, w: 224, h: 330 };
export const LOG_PANEL = { x: 1040, y: 442, w: 224, h: 214 };
export const TOPBAR = { x: 0, y: 0, w: 1280, h: 72 };

// Sunset palette (warm amber dusk, readable at small size).
export const COLORS = {
  skyTop: '#2b1a4d',
  skyMid: '#b83a4b',
  skyLow: '#ff8c42',
  sun: '#ffd166',
  ground: '#3a2a1e',
  grass: '#7a5a2e',
  concrete: '#8d8578',
  steel: '#b8b0a4',
  amber: '#ffb703',
  cream: '#fff3d6',
  ink: '#1d1420',
  panel: 'rgba(20,12,24,0.82)',
  panelEdge: '#ffb703',
  danger: '#ff4d4d',
  ok: '#7ee081',
};
