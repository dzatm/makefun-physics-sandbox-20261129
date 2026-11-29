// Pointer + keyboard input for the sandbox: tool selection, dragging with
// throw velocity, plank aiming, two-click linking, and one-shot actions
// (pause, boom, rain, reset) queued for the main loop.

import { containsPoint, wakeBody } from './physics.js';

export const ACTION_PAUSE = 1;
export const ACTION_BOOM = 2;
export const ACTION_RAIN = 4;
export const ACTION_RESET = 8;
export const ACTION_SLOW = 16;

export function createInput(canvas, view, callbacks) {
  let actions = 0;
  const pointer = {
    x: 0, y: 0, down: false,
    dragBody: null, dragDX: 0, dragDY: 0,
    history: [],
    aimStart: null,
    linkFirst: null,
  };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function topBodyAt(world, x, y) {
    const bodies = world.state.bodies;
    for (let i = bodies.length - 1; i >= 0; i -= 1) {
      const b = bodies[i];
      if (b.isStatic && b.kind === 'platform' && b.y > 640) continue;
      if (containsPoint(b, x, y)) return b;
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const pos = toField(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.down = true;
    pointer.history.length = 0;
    callbacks.onPointerDown(pos, topBodyAt(callbacks.getWorld(), pos.x, pos.y), pointer);
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = toField(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.history.push({ x: pos.x, y: pos.y, t: performance.now() });
    if (pointer.history.length > 8) pointer.history.shift();
    if (pointer.dragBody) {
      const body = pointer.dragBody;
      const targetX = pos.x + pointer.dragDX;
      const targetY = pos.y + pointer.dragDY;
      body.vx = (targetX - body.x) * 14;
      body.vy = (targetY - body.y) * 14;
      body.spin *= 0.85;
      wakeBody(body);
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const pos = toField(event);
    pointer.down = false;
    callbacks.onPointerUp(pos, pointer);
    if (pointer.dragBody) {
      const h = pointer.history;
      if (h.length >= 2) {
        const first = h[0];
        const last = h[h.length - 1];
        const dt = Math.max(16, last.t - first.t) / 1000;
        pointer.dragBody.vx = (last.x - first.x) / dt * 0.85;
        pointer.dragBody.vy = (last.y - first.y) / dt * 0.85;
      }
      pointer.dragBody = null;
    }
    pointer.aimStart = null;
  });

  canvas.addEventListener('pointercancel', () => {
    pointer.down = false;
    pointer.dragBody = null;
    pointer.aimStart = null;
  });

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (code === 'Space') {
      if (!event.repeat) actions |= ACTION_BOOM;
      event.preventDefault();
    } else if (code === 'KeyP' || code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESET;
    } else if (code === 'KeyB') {
      if (!event.repeat) actions |= ACTION_RAIN;
    } else if (code === 'KeyT') {
      if (!event.repeat) actions |= ACTION_SLOW;
    } else if (code === 'KeyG') {
      callbacks.onGravityCycle();
    } else if (code.startsWith('Digit') || code === 'KeyE') {
      callbacks.onToolKey(code === 'KeyE' ? 'E' : code.slice(5));
    } else if (code === 'KeyM') {
      callbacks.onMaterialCycle();
    } else if (code === 'KeyQ' || code === 'KeyW') {
      callbacks.onRotate(code === 'KeyQ' ? -0.15 : 0.15);
    }
  });

  return {
    pointer,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    topBodyAt,
    toField,
  };
}
