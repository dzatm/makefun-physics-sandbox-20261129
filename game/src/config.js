// TUMBLE LAB — world constants: field size, fixed step, materials and palette.
// Everything here is plain data; the engine in physics.js reads it, nothing here moves.

export const FIELD = { width: 1280, height: 720, groundY: 648 };
export const STEP = 1 / 60;
export const MAX_BODIES = 220;

export const MATERIALS = {
  wood:   { label: 'Wood',   density: 1.0, restitution: 0.25, friction: 0.65, fill: '#c98a4b', edge: '#8a5a2b', grain: '#a86f36' },
  metal:  { label: 'Metal',  density: 2.6, restitution: 0.12, friction: 0.35, fill: '#9fb4c4', edge: '#5d7488', grain: '#c7d8e4' },
  rubber: { label: 'Rubber', density: 0.7, restitution: 0.88, friction: 0.85, fill: '#e4572e', edge: '#9e3315', grain: '#f08a63' },
  ice:    { label: 'Ice',    density: 0.9, restitution: 0.35, friction: 0.06, fill: '#a8d8ea', edge: '#5e9db8', grain: '#d4eef8' },
  stone:  { label: 'Stone',  density: 1.8, restitution: 0.08, friction: 0.75, fill: '#8d8d94', edge: '#55555c', grain: '#b5b5bc' },
};

export const PALETTE = {
  backdrop: '#0d1220',
  skyTop: '#1b2a4a',
  skyBottom: '#3a5a80',
  ground: '#2e4a2f',
  groundTop: '#4a7a4e',
  panel: 'rgba(13, 18, 32, 0.88)',
  panelEdge: '#5b7fa6',
  text: '#f2f5f9',
  muted: '#a9bcd4',
  accent: '#ffd23f',
  accent2: '#ff6b35',
  danger: '#ff4757',
  ok: '#2ed573',
  grid: 'rgba(255,255,255,0.05)',
  rope: '#e8d5a3',
  spring: '#ffd23f',
  bomb: '#2f3542',
  bombFuse: '#ffa502',
  rocket: '#eccc68',
  ghost: 'rgba(255, 210, 63, 0.45)',
};

export const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const TOOLS = [
  { id: 'drag',   label: 'Grab',    key: '1', hint: 'Drag bodies, fling them' },
  { id: 'ball',   label: 'Ball',    key: '2', hint: 'Click to drop a ball' },
  { id: 'crate',  label: 'Crate',   key: '3', hint: 'Click to drop a crate' },
  { id: 'plank',  label: 'Plank',   key: '4', hint: 'Click-drag to aim, release to place' },
  { id: 'wheel',  label: 'Wheel',   key: '5', hint: 'Click to drop a wheel' },
  { id: 'spring', label: 'Spring',  key: '6', hint: 'Click two bodies to link' },
  { id: 'rope',   label: 'Rope',    key: '7', hint: 'Click two bodies to tie' },
  { id: 'pin',    label: 'Pin',     key: '8', hint: 'Click a body to freeze it' },
  { id: 'bomb',   label: 'Bomb',    key: '9', hint: 'Click to place, Space to boom' },
  { id: 'rocket', label: 'Rocket',  key: '0', hint: 'Click a body to bolt on thrust' },
  { id: 'erase',  label: 'Erase',   key: 'E', hint: 'Click a body to remove it' },
];

export const PRESETS = [
  { id: 'tower',    label: 'Tower' },
  { id: 'bridge',   label: 'Bridge' },
  { id: 'catapult', label: 'Catapult' },
  { id: 'buggy',    label: 'Buggy' },
  { id: 'domino',   label: 'Domino Run' },
  { id: 'empty',    label: 'Empty Lab' },
];

export const CHALLENGES = [
  { id: 'free',    label: 'Free Play',    goal: 'Build anything. Break everything.' },
  { id: 'topple',  label: 'Topple!',      goal: 'Knock the golden star off its tower.' },
  { id: 'bucket',  label: 'Bucket Ball',  goal: 'Land any ball inside the glowing bucket.' },
  { id: 'bridge',  label: 'Bridge Gap',   goal: 'Roll the heavy ball across to the flag.' },
];
