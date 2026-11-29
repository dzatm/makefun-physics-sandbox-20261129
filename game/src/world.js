// The sandbox world: bodies, links (springs/ropes), particles, presets and
// challenge goals. step() advances the physics in fixed slices; the renderer
// only reads state, and input only calls the spawn/drag helpers.

import { FIELD, MAX_BODIES } from './config.js';
import { collidePair, integrateBody, resolveContact, applySpringForce, solveRope, wakeBody } from './physics.js';
import { spawnBall, spawnCrate, spawnPlank, spawnWheel, spawnBomb, spawnStar, spawnStaticPlatform, spawnDomino } from './bodies.js';
import { range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_BOOM = 1;
export const EVENT_WIN = 2;

export function createWorld(random, audio) {
  let nextId = 1;
  const state = {
    bodies: [],
    links: [],
    particles: [],
    gravity: 1400,
    timeScale: 1,
    paused: false,
    elapsed: 0,
    challenge: 'free',
    challengeDone: false,
    challengeNote: '',
    shake: 0,
    lastImpact: 0,
    preset: 'tower',
  };

  function add(body) {
    if (state.bodies.length >= MAX_BODIES) return null;
    body.id = nextId;
    nextId += 1;
    body.born = state.elapsed;
    state.bodies.push(body);
    return body;
  }

  function addLink(a, b, type) {
    const rest = Math.hypot(b.x - a.x, b.y - a.y);
    const link = {
      a: a.id, b: b.id, type,
      rest: Math.max(24, rest),
      stiffness: type === 'spring' ? 260 : 0,
      damping: type === 'spring' ? 9 : 0,
    };
    state.links.push(link);
    return link;
  }

  function bodyById(id) {
    return state.bodies.find((b) => b.id === id) || null;
  }

  function burst(x, y, count, color, speed, life) {
    for (let i = 0; i < count; i += 1) {
      const ang = random() * Math.PI * 2;
      const sp = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 60,
        life: life * (0.5 + random() * 0.7),
        maxLife: life,
        color,
        size: 2 + random() * 4,
      });
    }
    if (state.particles.length > 500) state.particles.splice(0, state.particles.length - 500);
  }

  function explode(bomb) {
    const RADIUS = 260;
    const POWER = 950;
    for (const body of state.bodies) {
      if (body === bomb || body.isStatic) continue;
      const dx = body.x - bomb.x;
      const dy = body.y - bomb.y;
      const dist = Math.max(24, Math.hypot(dx, dy));
      if (dist > RADIUS) continue;
      const falloff = 1 - dist / RADIUS;
      const impulse = POWER * falloff * (60 / Math.max(8, body.mass * 14));
      body.vx += (dx / dist) * impulse;
      body.vy += (dy / dist) * impulse - 140 * falloff;
      body.spin += (random() - 0.5) * 9 * falloff;
      wakeBody(body);
    }
    burst(bomb.x, bomb.y, 46, '#ffa502', 420, 0.7);
    burst(bomb.x, bomb.y, 26, '#ff6b35', 300, 0.55);
    burst(bomb.x, bomb.y, 18, '#f2f5f9', 200, 0.9);
    state.shake = Math.min(16, state.shake + 11);
    if (audio) audio.boom();
    removeBody(bomb);
  }

  function removeBody(body) {
    const i = state.bodies.indexOf(body);
    if (i >= 0) state.bodies.splice(i, 1);
    state.links = state.links.filter((l) => l.a !== body.id && l.b !== body.id);
  }

  function ground() {
    return add(spawnStaticPlatform(FIELD.width / 2, FIELD.groundY + 30, FIELD.width + 400, 60, 0));
  }

  function walls() {
    add(spawnStaticPlatform(-30, FIELD.height / 2, 60, FIELD.height * 2, 0));
    add(spawnStaticPlatform(FIELD.width + 30, FIELD.height / 2, 60, FIELD.height * 2, 0));
    add(spawnStaticPlatform(FIELD.width / 2, -30, FIELD.width + 400, 60, 0));
  }

  function clearAll() {
    state.bodies.length = 0;
    state.links.length = 0;
    state.particles.length = 0;
    state.challengeDone = false;
    state.challengeNote = '';
    ground();
    walls();
  }

  function buildTower() {
    clearAll();
    const cx = 880;
    const baseY = FIELD.groundY;
    for (let row = 0; row < 5; row += 1) {
      const y = baseY - 22 - row * 45;
      const mat = row % 2 === 0 ? 'wood' : 'stone';
      add(spawnCrate(cx - 46, y, mat));
      add(spawnCrate(cx + 46, y, mat));
      if (row < 4) add(spawnPlank(cx, y - 30, 'wood', 170, 0));
    }
    add(spawnStar(cx, baseY - 22 - 5 * 45 - 6));
    add(spawnBall(300, 160, 'metal', 30));
    add(spawnPlank(300, 470, 'wood', 220, -0.32));
    add(spawnCrate(180, baseY - 22, 'wood'));
    add(spawnCrate(180, baseY - 67, 'wood'));
    add(spawnWheel(560, baseY - 26, 'rubber'));
    add(spawnBall(640, 120, 'rubber', 22));
  }

  function buildBridge() {
    clearAll();
    const gy = FIELD.groundY;
    add(spawnStaticPlatform(240, gy - 70, 360, 26, 0));
    add(spawnStaticPlatform(1040, gy - 70, 360, 26, 0));
    const deck = [];
    for (let i = 0; i < 6; i += 1) {
      deck.push(add(spawnPlank(450 + i * 62, gy - 92, 'wood', 68, 0)));
    }
    deck[0].pinned = true;
    deck[deck.length - 1].pinned = true;
    for (let i = 0; i < deck.length - 1; i += 1) {
      addLink(deck[i], deck[i + 1], 'spring');
    }
    addLink(deck[0], deck[deck.length - 1], 'rope');
    add(spawnBall(180, gy - 150, 'metal', 28));
    add(spawnCrate(1120, gy - 110, 'wood'));
    add(spawnBall(640, 140, 'rubber', 20));
  }

  function buildCatapult() {
    clearAll();
    const gy = FIELD.groundY;
    add(spawnCrate(300, gy - 22, 'stone'));
    add(spawnCrate(300, gy - 67, 'stone'));
    const arm = add(spawnPlank(300, gy - 96, 'wood', 300, -0.5));
    arm.pinned = true;
    const cup = add(spawnBall(196, gy - 150, 'rubber', 20));
    addLink(arm, cup, 'rope');
    add(spawnCrate(880, gy - 22, 'wood'));
    add(spawnCrate(880, gy - 67, 'wood'));
    add(spawnCrate(880, gy - 112, 'wood'));
    add(spawnStar(880, gy - 152));
    add(spawnBall(640, 120, 'ice', 24));
    add(spawnWheel(520, gy - 26, 'rubber'));
  }

  function buildBuggy() {
    clearAll();
    const gy = FIELD.groundY;
    const deck = add(spawnPlank(420, gy - 90, 'metal', 240, 0));
    const w1 = add(spawnWheel(350, gy - 40, 'rubber', 30));
    const w2 = add(spawnWheel(490, gy - 40, 'rubber', 30));
    addLink(deck, w1, 'spring');
    addLink(deck, w2, 'spring');
    addLink(w1, w2, 'rope');
    const cab = add(spawnCrate(420, gy - 134, 'wood', 52));
    addLink(deck, cab, 'spring');
    deck.thrust = 0;
    add(spawnStaticPlatform(920, gy - 46, 340, 22, -0.22));
    add(spawnCrate(1120, gy - 22, 'wood'));
    add(spawnCrate(1120, gy - 67, 'wood'));
    add(spawnBall(760, 150, 'rubber', 22));
    return { deck };
  }

  function buildDomino() {
    clearAll();
    const gy = FIELD.groundY;
    for (let i = 0; i < 12; i += 1) {
      add(spawnDomino(200 + i * 58, gy - 32));
    }
    add(spawnBall(150, gy - 120, 'metal', 20));
    add(spawnPlank(920, gy - 60, 'wood', 200, -0.18));
    add(spawnStar(1080, gy - 90));
    add(spawnCrate(1080, gy - 22, 'wood'));
  }

  function buildEmpty() {
    clearAll();
    add(spawnBall(640, 140, 'rubber', 24));
    add(spawnCrate(500, FIELD.groundY - 22, 'wood'));
  }

  const builders = {
    tower: buildTower,
    bridge: buildBridge,
    catapult: buildCatapult,
    buggy: buildBuggy,
    domino: buildDomino,
    empty: buildEmpty,
  };

  function loadPreset(id) {
    state.preset = id;
    const build = builders[id] || buildTower;
    build();
    if (state.challenge === 'topple' && id !== 'tower') buildTower();
    if (state.challenge === 'bridge' && id !== 'bridge') buildBridge();
  }

  function setChallenge(id) {
    state.challenge = id;
    state.challengeDone = false;
    state.challengeNote = '';
    if (id === 'topple') loadPreset('tower');
    else if (id === 'bridge') loadPreset('bridge');
    else if (id === 'bucket') {
      loadPreset('empty');
      add(spawnStaticPlatform(980, FIELD.groundY - 8, 150, 16, 0));
      add(spawnStaticPlatform(912, FIELD.groundY - 40, 14, 64, 0));
      add(spawnStaticPlatform(1048, FIELD.groundY - 40, 14, 64, 0));
      add(spawnBall(300, 120, 'rubber', 22));
    }
  }

  function checkChallenge() {
    if (state.challengeDone || state.challenge === 'free') return false;
    if (state.challenge === 'topple') {
      const star = state.bodies.find((b) => b.kind === 'star');
      if (star && star.y > FIELD.groundY - 60) {
        state.challengeDone = true;
        state.challengeNote = 'Star down! Tower toppled.';
        return true;
      }
    } else if (state.challenge === 'bucket') {
      for (const b of state.bodies) {
        if (b.kind === 'ball' && b.x > 920 && b.x < 1040 && b.y > FIELD.groundY - 90 && b.y < FIELD.groundY) {
          state.challengeDone = true;
          state.challengeNote = 'Bucket! Ball landed in.';
          return true;
        }
      }
    } else if (state.challenge === 'bridge') {
      for (const b of state.bodies) {
        if (b.kind === 'ball' && b.material === 'metal' && b.x > 900 && b.y < FIELD.groundY - 40) {
          state.challengeDone = true;
          state.challengeNote = 'Across! Heavy ball reached the far side.';
          return true;
        }
      }
    }
    return false;
  }

  function step(dt) {
    let events = EVENT_NONE;
    if (state.paused) return events;
    const scaled = dt * state.timeScale;
    state.elapsed += scaled;

    for (const link of state.links) {
      if (link.type !== 'spring') continue;
      const a = bodyById(link.a);
      const b = bodyById(link.b);
      if (a && b) applySpringForce(a, b, link, scaled);
    }

    for (const body of state.bodies) {
      if (body.kind === 'bomb' && body.fuse > 0) {
        body.fuse -= scaled;
        if (body.fuse <= 0) {
          explode(body);
          events |= EVENT_BOOM;
          continue;
        }
      }
      integrateBody(body, state.gravity, scaled);
      // Containment: fast parts must never tunnel out of the lab.
      const MAX_SPEED = 1500;
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > MAX_SPEED) {
        body.vx = (body.vx / speed) * MAX_SPEED;
        body.vy = (body.vy / speed) * MAX_SPEED;
      }
      if (!body.isStatic) {
        body.x = Math.max(-80, Math.min(FIELD.width + 80, body.x));
        body.y = Math.max(-120, Math.min(FIELD.groundY + 40, body.y));
      }
    }

    for (const link of state.links) {
      if (link.type !== 'rope') continue;
      const a = bodyById(link.a);
      const b = bodyById(link.b);
      if (a && b) solveRope(a, b, link);
    }

    const bodies = state.bodies;
    for (let iter = 0; iter < 3; iter += 1) {
      for (let i = 0; i < bodies.length; i += 1) {
        for (let j = i + 1; j < bodies.length; j += 1) {
          const a = bodies[i];
          const b = bodies[j];
          if (a.isStatic && b.isStatic) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const reach = (a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2)
            + (b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2);
          if (dx * dx + dy * dy > reach * reach) continue;
          const hit = collidePair(a, b);
          if (!hit) continue;
          const impact = resolveContact(a, b, hit);
          if (iter === 0 && impact > 60) {
            state.lastImpact = Math.max(state.lastImpact, impact);
            if (audio && impact > 120) audio.thud(impact);
            if (impact > 220) burst(hit.px, hit.py, 4, '#dfe6ee', 90, 0.35);
          }
          if (impact > 30) {
            wakeBody(a);
            wakeBody(b);
          }
        }
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= scaled;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.vy += state.gravity * 0.45 * scaled;
      p.x += p.vx * scaled;
      p.y += p.vy * scaled;
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - scaled * 26);
    if (checkChallenge()) {
      events |= EVENT_WIN;
      if (audio) audio.fanfare();
    }
    return events;
  }

  function spawnAt(tool, x, y, material, angle) {
    let body = null;
    if (tool === 'ball') body = add(spawnBall(x, y, material, 22));
    else if (tool === 'crate') body = add(spawnCrate(x, y, material, 44));
    else if (tool === 'plank') body = add(spawnPlank(x, y, material, 150, angle || 0));
    else if (tool === 'wheel') body = add(spawnWheel(x, y, material, 26));
    else if (tool === 'bomb') body = add(spawnBomb(x, y));
    if (body) burst(x, y, 6, '#ffd23f', 70, 0.3);
    return body;
  }

  function detonateAll() {
    const bombs = state.bodies.filter((b) => b.kind === 'bomb');
    for (const bomb of bombs) bomb.fuse = 0.05 + random() * 0.2;
    return bombs.length;
  }

  function rainBalls(count, material) {
    for (let i = 0; i < count; i += 1) {
      add(spawnBall(range(random, 120, FIELD.width - 120), range(random, 40, 220), material, range(random, 14, 28)));
    }
  }

  loadPreset('tower');

  return {
    state, add, addLink, bodyById, removeBody, burst, explode,
    loadPreset, setChallenge, step, spawnAt, detonateAll, rainBalls, clearAll,
  };
}
