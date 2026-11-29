// A small impulse-based 2D rigid-body engine, written for this game.
// Bodies are circles or oriented boxes. Each step: apply gravity and forces,
// integrate, then resolve contacts (circle-circle, circle-box, box-box via SAT)
// with positional correction, restitution, Coulomb friction and angular impulses.
// Springs and ropes are distance constraints solved after integration.
// The engine knows nothing about screens, tools or drawing.

const SLOP = 0.05;
const CORRECT = 0.7;
const SLEEP_SPEED = 4;
const SLEEP_SPIN = 0.08;

export function makeBody(shape, x, y, opts = {}) {
  const body = {
    id: 0,
    shape,
    x, y,
    vx: 0, vy: 0,
    angle: opts.angle || 0,
    spin: 0,
    r: opts.r || 0,
    w: opts.w || 0,
    h: opts.h || 0,
    material: opts.material || 'wood',
    density: opts.density || 1,
    restitution: opts.restitution ?? 0.3,
    friction: opts.friction ?? 0.6,
    isStatic: !!opts.isStatic,
    pinned: !!opts.isStatic,
    kind: opts.kind || 'part',
    color: opts.color || null,
    asleep: false,
    sleepTimer: 0,
    thrust: 0,
    fuse: -1,
    born: 0,
  };
  const area = shape === 'circle' ? Math.PI * body.r * body.r : body.w * body.h;
  body.mass = body.isStatic ? Infinity : Math.max(0.05, (area / 900) * body.density);
  body.invMass = body.isStatic ? 0 : 1 / body.mass;
  if (shape === 'circle') {
    body.inertia = 0.5 * body.mass * body.r * body.r;
  } else {
    body.inertia = (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  }
  body.invInertia = body.isStatic ? 0 : 1 / Math.max(1, body.inertia);
  return body;
}

export function boxCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    { x: body.x + (-hw * c + hh * s), y: body.y + (-hw * s - hh * c) },
    { x: body.x + (hw * c + hh * s), y: body.y + (hw * s - hh * c) },
    { x: body.x + (hw * c - hh * s), y: body.y + (hw * s + hh * c) },
    { x: body.x + (-hw * c - hh * s), y: body.y + (-hw * s + hh * c) },
  ];
}

function axesOf(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectCorners(corners, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function deepestVertex(corners, axis) {
  let best = corners[0];
  let bestDot = best.x * axis.x + best.y * axis.y;
  for (let i = 1; i < corners.length; i += 1) {
    const d = corners[i].x * axis.x + corners[i].y * axis.y;
    if (d > bestDot) {
      bestDot = d;
      best = corners[i];
    }
  }
  return best;
}

export function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  return {
    nx, ny,
    depth: rr - d,
    px: a.x + nx * (a.r - (rr - d) / 2),
    py: a.y + ny * (a.r - (rr - d) / 2),
  };
}

export function collideCircleBox(circle, box) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const rx = circle.x - box.x;
  const ry = circle.y - box.y;
  const localX = rx * c + ry * s;
  const localY = -rx * s + ry * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const clampedX = Math.max(-hw, Math.min(hw, localX));
  const clampedY = Math.max(-hh, Math.min(hh, localY));
  const dx = localX - clampedX;
  const dy = localY - clampedY;
  const d2 = dx * dx + dy * dy;
  if (d2 > circle.r * circle.r) return null;
  let nx;
  let ny;
  let depth;
  let contactLocalX = clampedX;
  let contactLocalY = clampedY;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    const lnx = dx / d;
    const lny = dy / d;
    nx = lnx * c - lny * s;
    ny = lnx * s + lny * c;
    depth = circle.r - d;
  } else {
    const pushX = hw - Math.abs(localX);
    const pushY = hh - Math.abs(localY);
    let lnx = 0;
    let lny = 0;
    if (pushX < pushY) {
      lnx = localX >= 0 ? 1 : -1;
      depth = pushX + circle.r;
      contactLocalX = lnx * hw;
      contactLocalY = localY;
    } else {
      lny = localY >= 0 ? 1 : -1;
      depth = pushY + circle.r;
      contactLocalX = localX;
      contactLocalY = lny * hh;
    }
    nx = lnx * c - lny * s;
    ny = lnx * s + lny * c;
  }
  return {
    nx, ny, depth,
    px: box.x + contactLocalX * c - contactLocalY * s,
    py: box.y + contactLocalX * s + contactLocalY * c,
  };
}

export function collideBoxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [...axesOf(a), ...axesOf(b)];
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectCorners(cornersA, axis);
    const pb = projectCorners(cornersB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  const towardB = (b.x - a.x) * nx + (b.y - a.y) * ny;
  if (towardB < 0) {
    nx = -nx;
    ny = -ny;
  }
  const va = deepestVertex(cornersA, { x: nx, y: ny });
  const vb = deepestVertex(cornersB, { x: -nx, y: -ny });
  return { nx, ny, depth: bestDepth, px: (va.x + vb.x) / 2, py: (va.y + vb.y) / 2 };
}

export function collidePair(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = collideCircleBox(a, b);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, px: hit.px, py: hit.py, flipped: true };
  }
  if (a.shape === 'box' && b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.spin * ry, y: body.vy + body.spin * rx };
}

export function resolveContact(a, b, hit) {
  const invSum = a.invMass + b.invMass;
  if (invSum === 0) return 0;
  const push = Math.max(0, hit.depth - SLOP) * CORRECT / invSum;
  a.x -= hit.nx * push * a.invMass;
  a.y -= hit.ny * push * a.invMass;
  b.x += hit.nx * push * b.invMass;
  b.y += hit.ny * push * b.invMass;

  const va = pointVelocity(a, hit.px, hit.py);
  const vb = pointVelocity(b, hit.px, hit.py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const velAlongNormal = rvx * hit.nx + rvy * hit.ny;
  if (velAlongNormal > 0) return 0;

  const rax = hit.px - a.x;
  const ray = hit.py - a.y;
  const rbx = hit.px - b.x;
  const rby = hit.py - b.y;
  const raCrossN = rax * hit.ny - ray * hit.nx;
  const rbCrossN = rbx * hit.ny - rby * hit.nx;
  const restitution = Math.min(a.restitution, b.restitution);
  const bounce = velAlongNormal < -40 ? restitution : 0;
  const denomN = invSum + raCrossN * raCrossN * a.invInertia + rbCrossN * rbCrossN * b.invInertia;
  const jn = (-(1 + bounce) * velAlongNormal) / denomN;

  a.vx -= hit.nx * jn * a.invMass;
  a.vy -= hit.ny * jn * a.invMass;
  a.spin -= raCrossN * jn * a.invInertia;
  b.vx += hit.nx * jn * b.invMass;
  b.vy += hit.ny * jn * b.invMass;
  b.spin += rbCrossN * jn * b.invInertia;

  const tx = -hit.ny;
  const ty = hit.nx;
  const va2 = pointVelocity(a, hit.px, hit.py);
  const vb2 = pointVelocity(b, hit.px, hit.py);
  const velAlongTangent = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const raCrossT = rax * ty - ray * tx;
  const rbCrossT = rbx * ty - rby * tx;
  const denomT = invSum + raCrossT * raCrossT * a.invInertia + rbCrossT * rbCrossT * b.invInertia;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -velAlongTangent / denomT;
  const maxFriction = mu * jn;
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  a.vx -= tx * jt * a.invMass;
  a.vy -= ty * jt * a.invMass;
  a.spin -= raCrossT * jt * a.invInertia;
  b.vx += tx * jt * b.invMass;
  b.vy += ty * jt * b.invMass;
  b.spin += rbCrossT * jt * b.invInertia;

  return Math.abs(velAlongNormal);
}

export function applySpringForce(a, b, link, dt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const nx = dx / dist;
  const ny = dy / dist;
  const stretch = dist - link.rest;
  const relVel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  const force = link.stiffness * stretch + link.damping * relVel;
  const fx = nx * force;
  const fy = ny * force;
  a.vx += fx * a.invMass * dt;
  a.vy += fy * a.invMass * dt;
  b.vx -= fx * b.invMass * dt;
  b.vy -= fy * b.invMass * dt;
}

export function solveRope(a, b, link) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= link.rest || dist === 0) return;
  const invSum = a.invMass + b.invMass;
  if (invSum === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const error = (dist - link.rest) / invSum;
  a.x += nx * error * a.invMass;
  a.y += ny * error * a.invMass;
  b.x -= nx * error * b.invMass;
  b.y -= ny * error * b.invMass;
}

export function integrateBody(body, gravity, dt) {
  if (body.isStatic || body.pinned) return;
  body.vy += gravity * dt;
  if (body.thrust > 0) {
    body.vx += Math.cos(body.angle) * body.thrust * dt;
    body.vy += Math.sin(body.angle) * body.thrust * dt;
  }
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.spin * dt;
  body.vx *= 0.999;
  body.vy *= 0.999;
  body.spin *= 0.995;
  const speed = Math.hypot(body.vx, body.vy);
  if (speed < SLEEP_SPEED && Math.abs(body.spin) < SLEEP_SPIN) {
    body.sleepTimer += dt;
    if (body.sleepTimer > 0.6) body.asleep = true;
  } else {
    body.sleepTimer = 0;
    body.asleep = false;
  }
}

export function wakeBody(body) {
  body.asleep = false;
  body.sleepTimer = 0;
}

export function containsPoint(body, px, py) {
  if (body.shape === 'circle') {
    const dx = px - body.x;
    const dy = py - body.y;
    return dx * dx + dy * dy <= body.r * body.r;
  }
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const rx = px - body.x;
  const ry = py - body.y;
  const lx = rx * c + ry * s;
  const ly = -rx * s + ry * c;
  return Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2;
}
