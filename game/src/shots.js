// Screenshot scenes behind ?shot=collapse|flight|build|boom.
// Each scene builds a real sandbox moment with the world's own presets and
// spawns, then steps the actual physics forward so the frame shows genuine
// motion: a tower mid-collapse, a rocket buggy mid-flight, a bridge build
// with the toolbar up, and a bomb blast scattering parts.

import { STEP } from './config.js';
import { spawnBall, spawnCrate, spawnPlank, spawnWheel, spawnBomb } from './bodies.js';
import { SCREEN_PLAY } from './render.js';

function run(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

function sceneCollapse(world) {
  world.setChallenge('topple');
  world.loadPreset('tower');
  const wrecking = world.add(spawnBall(520, 210, 'metal', 34));
  wrecking.vx = 560;
  wrecking.vy = 30;
  const bomb = world.add(spawnBomb(720, 560));
  bomb.fuse = 1.5;
  run(world, 0.78);
  return { screen: SCREEN_PLAY, tool: 'bomb', material: 'metal' };
}

function sceneFlight(world) {
  world.setChallenge('free');
  world.loadPreset('buggy');
  const deck = world.state.bodies.find((b) => b.kind === 'plank' && b.material === 'metal');
  if (deck) {
    deck.thrust = 1100;
    deck.angle = -0.4;
    deck.x = 560;
    deck.y = 380;
    deck.vx = 460;
    deck.vy = -320;
    deck.spin = -0.55;
  }
  const cab = world.state.bodies.find((b) => b.kind === 'crate');
  if (cab) {
    cab.x = 560;
    cab.y = 330;
    cab.vx = 430;
    cab.vy = -290;
  }
  const wheels = world.state.bodies.filter((b) => b.kind === 'wheel');
  wheels.forEach((wheel, i) => {
    wheel.x = i === 0 ? 500 : 625;
    wheel.y = 425;
    wheel.vx = 445;
    wheel.vy = -300;
    wheel.spin = 7;
  });
  world.add(spawnBall(300, 120, 'rubber', 22));
  run(world, 0.55);
  return { screen: SCREEN_PLAY, tool: 'rocket', material: 'metal' };
}

function sceneBuild(world) {
  world.setChallenge('bridge');
  world.loadPreset('bridge');
  const plank = world.add(spawnPlank(640, 330, 'wood', 220, -0.18));
  plank.vy = 30;
  world.add(spawnBall(520, 200, 'rubber', 24));
  world.add(spawnCrate(760, 220, 'wood', 44));
  world.add(spawnWheel(880, 180, 'rubber', 26));
  run(world, 0.45);
  return { screen: SCREEN_PLAY, tool: 'plank', material: 'wood' };
}

function sceneBoom(world) {
  world.setChallenge('free');
  world.loadPreset('domino');
  const bomb = world.add(spawnBomb(560, 560));
  bomb.fuse = 0.85;
  world.add(spawnBall(300, 140, 'rubber', 26));
  world.add(spawnCrate(820, 160, 'wood', 44));
  run(world, 1.05);
  return { screen: SCREEN_PLAY, tool: 'drag', material: 'rubber' };
}

export function stageShot(name, world) {
  world.state.paused = false;
  world.state.timeScale = 1;
  if (name === 'flight') return sceneFlight(world);
  if (name === 'build') return sceneBuild(world);
  if (name === 'boom') return sceneBoom(world);
  return sceneCollapse(world);
}
