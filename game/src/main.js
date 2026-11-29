// Boot and main loop for TUMBLE LAB: fixed-step physics, tool handling,
// challenge/preset wiring, and the ?shot= screenshot mode used by shots.json.

import { FIELD, MATERIALS, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_PAUSE, ACTION_BOOM, ACTION_RAIN, ACTION_RESET, ACTION_SLOW } from './input.js';
import { createRenderer, uiHit, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED } from './render.js';
import { stageShot } from './shots.js';
import { wakeBody } from './physics.js';

const MAX_FRAME = 0.25;
const GRAVITIES = [
  { label: 'Moon', value: 260 },
  { label: 'Earth', value: 1400 },
  { label: 'Heavy', value: 2600 },
  { label: 'Zero-G', value: 0 },
];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed), audio);
const renderer = createRenderer(canvas);

const ui = {
  tool: 'drag',
  material: 'wood',
  preset: 'tower',
  challenge: 'free',
  plankAngle: 0,
  gravityIndex: 1,
  pointer: { x: FIELD.width / 2, y: 300 },
  aimStart: null,
  linkFirst: null,
};

function announce(message) {
  status.textContent = message;
}

function gravityLabel() {
  return GRAVITIES[ui.gravityIndex].label;
}

function applyGravity() {
  world.state.gravity = GRAVITIES[ui.gravityIndex].value;
  for (const body of world.state.bodies) wakeBody(body);
}

function setTool(id) {
  ui.tool = id;
  ui.linkFirst = null;
  audio.click();
}

function setMaterial(id) {
  ui.material = id;
  audio.click();
}

function loadPreset(id) {
  ui.preset = id;
  world.loadPreset(id);
  audio.pop();
  announce(`Preset ${id} loaded.`);
}

function onPointerDown(pos, body, pointer) {
  audio.unlock();
  ui.pointer = pos;
  const hit = uiHit(pos.x, pos.y);
  if (hit) {
    if (hit.type === 'tool') setTool(hit.id);
    else if (hit.type === 'material') setMaterial(hit.id);
    else if (hit.type === 'preset') loadPreset(hit.id);
    return;
  }
  if (screen === SCREEN_TITLE) {
    startPlay();
    return;
  }
  if (screen !== SCREEN_PLAY) return;

  if (ui.tool === 'drag') {
    if (body && !body.isStatic) {
      pointer.dragBody = body;
      pointer.dragDX = body.x - pos.x;
      pointer.dragDY = body.y - pos.y;
      wakeBody(body);
    }
    return;
  }
  if (ui.tool === 'plank') {
    pointer.aimStart = { x: pos.x, y: pos.y };
    ui.aimStart = pointer.aimStart;
    return;
  }
  if (ui.tool === 'spring' || ui.tool === 'rope') {
    if (!body) return;
    if (!ui.linkFirst) {
      ui.linkFirst = body;
      audio.click();
    } else if (ui.linkFirst !== body) {
      world.addLink(ui.linkFirst, body, ui.tool);
      if (ui.tool === 'spring') audio.boing();
      else audio.pop();
      ui.linkFirst = null;
    }
    return;
  }
  if (ui.tool === 'pin') {
    if (body && !body.isStatic) {
      body.pinned = !body.pinned;
      body.vx = 0;
      body.vy = 0;
      body.spin = 0;
      audio.click();
    }
    return;
  }
  if (ui.tool === 'rocket') {
    if (body && !body.isStatic) {
      body.thrust = body.thrust > 0 ? 0 : 850;
      wakeBody(body);
      audio.boing();
    }
    return;
  }
  if (ui.tool === 'erase') {
    if (body && !body.isStatic) {
      world.burst(body.x, body.y, 10, '#dfe6ee', 120, 0.4);
      world.removeBody(body);
      audio.pop();
    }
    return;
  }
  if (ui.tool === 'ball' || ui.tool === 'crate' || ui.tool === 'wheel' || ui.tool === 'bomb') {
    world.spawnAt(ui.tool, pos.x, pos.y, ui.material, 0);
    audio.pop();
  }
}

function onPointerUp(pos, pointer) {
  ui.pointer = pos;
  if (ui.tool === 'plank' && pointer.aimStart) {
    const dx = pos.x - pointer.aimStart.x;
    const dy = pos.y - pointer.aimStart.y;
    const length = Math.hypot(dx, dy);
    const angle = length > 12 ? Math.atan2(dy, dx) : ui.plankAngle;
    const cx = (pointer.aimStart.x + pos.x) / 2;
    const cy = (pointer.aimStart.y + pos.y) / 2;
    world.spawnAt('plank', length > 12 ? cx : pos.x, length > 12 ? cy : pos.y, ui.material, angle);
    audio.pop();
  }
  ui.aimStart = null;
}

let screen = SCREEN_TITLE;

function startPlay() {
  screen = SCREEN_PLAY;
  announce('Playing Tumble Lab. Pick a tool and click to build.');
}

const input = createInput(canvas, renderer.view, {
  getWorld: () => world,
  onPointerDown,
  onPointerUp,
  onToolKey(key) {
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) setTool(tool.id);
  },
  onMaterialCycle() {
    const mats = Object.keys(MATERIALS);
    const next = (mats.indexOf(ui.material) + 1) % mats.length;
    setMaterial(mats[next]);
  },
  onGravityCycle() {
    ui.gravityIndex = (ui.gravityIndex + 1) % GRAVITIES.length;
    applyGravity();
    announce(`Gravity ${gravityLabel()}.`);
  },
  onRotate(delta) {
    ui.plankAngle += delta;
  },
});

function handleActions() {
  const actions = input.takeActions();
  if (!actions) return;
  if (actions & ACTION_BOOM) {
    if (screen === SCREEN_TITLE) startPlay();
    else {
      const n = world.detonateAll();
      if (n === 0) announce('No bombs placed. Pick the Bomb tool first.');
    }
  }
  if (actions & ACTION_PAUSE) {
    if (screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.paused = true;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.state.paused = false;
      announce('Playing.');
    }
  }
  if (actions & ACTION_RAIN && screen === SCREEN_PLAY) {
    world.rainBalls(14, ui.material === 'wood' ? 'rubber' : ui.material);
    audio.pop();
  }
  if (actions & ACTION_RESET && screen !== SCREEN_TITLE) {
    loadPreset(ui.preset);
    world.state.challengeDone = false;
  }
  if (actions & ACTION_SLOW && screen === SCREEN_PLAY) {
    world.state.timeScale = world.state.timeScale < 1 ? 1 : 0.3;
    announce(world.state.timeScale < 1 ? 'Slow motion on.' : 'Normal speed.');
  }
}

function currentUi() {
  return {
    tool: ui.tool,
    material: ui.material,
    preset: ui.preset,
    challenge: world.state.challenge,
    challengeDone: world.state.challengeDone,
    challengeNote: world.state.challengeNote,
    plankAngle: ui.plankAngle,
    gravityLabel: gravityLabel(),
    timeScale: world.state.timeScale,
    paused: world.state.paused,
    bodyCount: world.state.bodies.length,
    pointer: { x: input.pointer.x, y: input.pointer.y },
    aimStart: ui.aimStart,
    linkFirst: ui.linkFirst,
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  ui.tool = scene.tool;
  ui.material = scene.material;
  ui.preset = world.state.preset;
  ui.challenge = world.state.challenge;
  screen = SCREEN_PLAY;
  let painted = 0;
  // Keep repainting the staged frame: a late window resize resets the canvas
  // bitmap, and a screenshot tool may capture after our first paints.
  function paint() {
    requestAnimationFrame(paint);
    renderer.draw(world.state, currentUi(), screen);
    painted += 1;
    if (painted === 2) window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        world.step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    ui.pointer = { x: input.pointer.x, y: input.pointer.y };
    renderer.draw(world.state, currentUi(), screen);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.paused = true;
      announce('Paused.');
    }
  });
  announce('Tumble Lab. Click to play.');
  requestAnimationFrame(frame);
}

applyGravity();
if (shot) runShot(shot);
else runGame();
