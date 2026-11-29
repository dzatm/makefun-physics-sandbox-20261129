// Factories for every spawnable part. Each factory returns a physics body
// (from physics.js makeBody) dressed with the chosen material's numbers, so
// the toolbar and the presets build parts the same way.

import { MATERIALS } from './config.js';
import { makeBody } from './physics.js';

function withMaterial(shape, x, y, materialName, opts) {
  const mat = MATERIALS[materialName] || MATERIALS.wood;
  return makeBody(shape, x, y, {
    ...opts,
    material: materialName,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
  });
}

export function spawnBall(x, y, materialName = 'rubber', radius = 22) {
  return withMaterial('circle', x, y, materialName, { r: radius, kind: 'ball' });
}

export function spawnCrate(x, y, materialName = 'wood', size = 44) {
  return withMaterial('box', x, y, materialName, { w: size, h: size, kind: 'crate' });
}

export function spawnPlank(x, y, materialName = 'wood', length = 150, angle = 0) {
  return withMaterial('box', x, y, materialName, { w: length, h: 16, angle, kind: 'plank' });
}

export function spawnWheel(x, y, materialName = 'rubber', radius = 26) {
  const wheel = withMaterial('circle', x, y, materialName, { r: radius, kind: 'wheel' });
  wheel.friction = 0.95;
  return wheel;
}

export function spawnBomb(x, y) {
  const bomb = makeBody('circle', x, y, {
    r: 20, kind: 'bomb', material: 'stone', density: 1.4, restitution: 0.2, friction: 0.6,
  });
  bomb.fuse = 0;
  return bomb;
}

export function spawnStar(x, y) {
  const star = makeBody('circle', x, y, {
    r: 18, kind: 'star', material: 'metal', density: 0.6, restitution: 0.45, friction: 0.4,
  });
  return star;
}

export function spawnStaticPlatform(x, y, w, h, angle = 0) {
  return makeBody('box', x, y, {
    w, h, angle, kind: 'platform', isStatic: true, material: 'stone',
    density: 1, restitution: 0.1, friction: 0.8,
  });
}

export function spawnDomino(x, y) {
  return withMaterial('box', x, y, 'wood', { w: 14, h: 64, kind: 'domino' });
}

export function bodyLabel(body) {
  if (body.kind === 'ball') return 'Ball';
  if (body.kind === 'crate') return 'Crate';
  if (body.kind === 'plank') return 'Plank';
  if (body.kind === 'wheel') return 'Wheel';
  if (body.kind === 'bomb') return 'Bomb';
  if (body.kind === 'star') return 'Star';
  if (body.kind === 'domino') return 'Domino';
  if (body.kind === 'platform') return 'Platform';
  return 'Part';
}
