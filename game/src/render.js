// Canvas renderer: sky, lab floor, every body with its material look,
// springs and ropes, particles, and the full HUD (toolbar, materials,
// presets, gravity meter, challenge banner). Drawing only — no physics here.

import { FIELD, FONT, MATERIALS, PALETTE, TOOLS, PRESETS, CHALLENGES } from './config.js';
import { boxCorners } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const TOOLBAR_Y = 648;
const TOOL_W = 92;
const TOOL_H = 56;

export function toolRect(index) {
  return { x: 16 + index * (TOOL_W + 6), y: TOOLBAR_Y + 8, w: TOOL_W, h: TOOL_H };
}

export function presetRect(index) {
  return { x: FIELD.width - 16 - (index + 1) * 108, y: 12, w: 100, h: 34 };
}

export function materialRect(index) {
  return { x: 16 + index * 86, y: 12, w: 78, h: 34 };
}

function hit(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function uiHit(x, y) {
  for (let i = 0; i < TOOLS.length; i += 1) {
    if (hit(toolRect(i), x, y)) return { type: 'tool', id: TOOLS[i].id };
  }
  for (let i = 0; i < PRESETS.length; i += 1) {
    if (hit(presetRect(i), x, y)) return { type: 'preset', id: PRESETS[i].id };
  }
  const mats = Object.keys(MATERIALS);
  for (let i = 0; i < mats.length; i += 1) {
    if (hit(materialRect(i), x, y)) return { type: 'material', id: mats[i] };
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = '600') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const stars = [[90, 60], [300, 40], [520, 80], [760, 50], [980, 70], [1180, 45], [200, 120], [880, 110]];
    for (const [sx, sy] of stars) {
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = 0; gx <= FIELD.width; gx += 80) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, FIELD.groundY);
    }
    for (let gy = 0; gy <= FIELD.groundY; gy += 80) {
      ctx.moveTo(0, gy);
      ctx.lineTo(FIELD.width, gy);
    }
    ctx.stroke();
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 6);
    if (state.challenge === 'bucket') {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(912, FIELD.groundY - 72, 136, 72);
      text('BUCKET', 980, FIELD.groundY - 82, 16, PALETTE.accent, 'center', '700');
    }
    if (state.challenge === 'bridge') {
      ctx.fillStyle = PALETTE.accent;
      ctx.fillRect(1066, FIELD.groundY - 150, 4, 60);
      ctx.beginPath();
      ctx.moveTo(1070, FIELD.groundY - 150);
      ctx.lineTo(1104, FIELD.groundY - 140);
      ctx.lineTo(1070, FIELD.groundY - 130);
      ctx.closePath();
      ctx.fill();
      text('GOAL', 1085, FIELD.groundY - 160, 15, PALETTE.accent, 'center', '700');
    }
  }

  function drawLinks(state, byId) {
    for (const link of state.links) {
      const a = byId.get(link.a);
      const b = byId.get(link.b);
      if (!a || !b) continue;
      if (link.type === 'rope') {
        ctx.strokeStyle = PALETTE.rope;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const nx = dx / dist;
        const ny = dy / dist;
        const px = -ny;
        const py = nx;
        const coils = 7;
        ctx.strokeStyle = PALETTE.spring;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        for (let i = 1; i < coils; i += 1) {
          const t = i / coils;
          const off = (i % 2 === 0 ? -1 : 1) * 7;
          ctx.lineTo(a.x + dx * t + px * off, a.y + dy * t + py * off);
        }
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  function drawBoxBody(body) {
    const mat = MATERIALS[body.material] || MATERIALS.wood;
    const corners = boxCorners(body);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.fillStyle = body.kind === 'platform' ? '#3d4a5c' : mat.fill;
    ctx.fill();
    ctx.strokeStyle = body.kind === 'platform' ? '#232e3d' : mat.edge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    ctx.strokeStyle = body.kind === 'platform' ? 'rgba(255,255,255,0.12)' : mat.grain;
    ctx.lineWidth = 1.5;
    if (body.kind === 'crate') {
      ctx.beginPath();
      ctx.moveTo(-body.w / 2, -body.h / 2);
      ctx.lineTo(body.w / 2, body.h / 2);
      ctx.moveTo(body.w / 2, -body.h / 2);
      ctx.lineTo(-body.w / 2, body.h / 2);
      ctx.stroke();
      ctx.strokeRect(-body.w / 2 + 5, -body.h / 2 + 5, body.w - 10, body.h - 10);
    } else if (body.kind === 'plank') {
      ctx.beginPath();
      ctx.moveTo(-body.w / 2 + 4, -body.h / 4);
      ctx.lineTo(body.w / 2 - 4, -body.h / 4);
      ctx.moveTo(-body.w / 2 + 4, body.h / 4);
      ctx.lineTo(body.w / 2 - 4, body.h / 4);
      ctx.stroke();
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.arc(-body.w / 2 + 10, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(body.w / 2 - 10, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'domino') {
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.arc(0, -body.h / 4, 3, 0, Math.PI * 2);
      ctx.arc(0, body.h / 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (body.pinned && !body.isStatic) {
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(body.x, body.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6d00';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawCircleBody(body, elapsed) {
    const mat = MATERIALS[body.material] || MATERIALS.wood;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.r, 0, Math.PI * 2);
    if (body.kind === 'bomb') {
      ctx.fillStyle = PALETTE.bomb;
      ctx.fill();
      ctx.strokeStyle = '#171b24';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = PALETTE.bombFuse;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(body.x + body.r * 0.4, body.y - body.r * 0.8);
      ctx.quadraticCurveTo(body.x + body.r * 0.9, body.y - body.r * 1.3, body.x + body.r * 1.1, body.y - body.r * 1.1);
      ctx.stroke();
      const spark = body.fuse > 0 ? (Math.sin(elapsed * 30) > 0 ? 5 : 2) : 3;
      ctx.fillStyle = PALETTE.accent2;
      ctx.beginPath();
      ctx.arc(body.x + body.r * 1.1, body.y - body.r * 1.1, spark, 0, Math.PI * 2);
      ctx.fill();
      text('!', body.x, body.y + 7, 20, '#f2f5f9', 'center', '800');
      return;
    }
    if (body.kind === 'star') {
      ctx.fillStyle = PALETTE.accent;
      ctx.fill();
      ctx.strokeStyle = '#b7950b';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(body.angle);
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? body.r * 0.72 : body.r * 0.32;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    ctx.strokeStyle = mat.grain;
    ctx.lineWidth = 2;
    if (body.kind === 'wheel') {
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const ang = (i / 4) * Math.PI * 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * body.r * 0.9, Math.sin(ang) * body.r * 0.9);
      }
      ctx.stroke();
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-body.r * 0.3, -body.r * 0.3, body.r * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-body.r * 0.8, body.r * 0.45);
      ctx.quadraticCurveTo(0, body.r * 0.75, body.r * 0.8, body.r * 0.45);
      ctx.stroke();
    }
    ctx.restore();
    if (body.thrust > 0) {
      const bx = body.x - Math.cos(body.angle) * body.r;
      const by = body.y - Math.sin(body.angle) * body.r;
      ctx.fillStyle = PALETTE.accent2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - Math.cos(body.angle) * 26 - Math.sin(body.angle) * 7, by - Math.sin(body.angle) * 26 + Math.cos(body.angle) * 7);
      ctx.lineTo(bx - Math.cos(body.angle) * 26 + Math.sin(body.angle) * 7, by - Math.sin(body.angle) * 26 - Math.cos(body.angle) * 7);
      ctx.closePath();
      ctx.fill();
    }
    if (body.pinned && !body.isStatic) {
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(body.x, body.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6d00';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawToolbar(ui) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, TOOLBAR_Y, FIELD.width, FIELD.height - TOOLBAR_Y);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOOLBAR_Y, FIELD.width, 2);
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const r = toolRect(i);
      const active = ui.tool === tool.id;
      roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fillStyle = active ? PALETTE.accent : 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.strokeStyle = active ? '#b7950b' : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();
      text(tool.label, r.x + r.w / 2, r.y + 26, 15, active ? '#1b2a4a' : PALETTE.text, 'center', '700');
      text(tool.key, r.x + r.w / 2, r.y + 46, 12, active ? '#5a4a00' : PALETTE.muted, 'center', '600');
    }
    const activeTool = TOOLS.find((t) => t.id === ui.tool);
    if (activeTool) text(activeTool.hint, FIELD.width - 16, TOOLBAR_Y + 26, 14, PALETTE.muted, 'right');
    text(`Parts: ${ui.bodyCount}   Gravity: ${ui.gravityLabel}   ${ui.timeScale < 1 ? 'SLOW-MO ' : ''}${ui.paused ? 'PAUSED' : ''}`,
      FIELD.width - 16, TOOLBAR_Y + 50, 14, PALETTE.text, 'right');
  }

  function drawTopBar(ui) {
    const mats = Object.keys(MATERIALS);
    for (let i = 0; i < mats.length; i += 1) {
      const r = materialRect(i);
      const mat = MATERIALS[mats[i]];
      const active = ui.material === mats[i];
      roundRect(r.x, r.y, r.w, r.h, 7);
      ctx.fillStyle = active ? mat.fill : 'rgba(13,18,32,0.75)';
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : mat.edge;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();
      text(mat.label, r.x + r.w / 2, r.y + 22, 13, active ? '#1b2a4a' : PALETTE.text, 'center', '700');
    }
    for (let i = 0; i < PRESETS.length; i += 1) {
      const r = presetRect(i);
      const active = ui.preset === PRESETS[i].id;
      roundRect(r.x, r.y, r.w, r.h, 7);
      ctx.fillStyle = active ? PALETTE.accent2 : 'rgba(13,18,32,0.75)';
      ctx.fill();
      ctx.strokeStyle = active ? '#9e3315' : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();
      text(PRESETS[i].label, r.x + r.w / 2, r.y + 22, 12, active ? '#ffffff' : PALETTE.text, 'center', '700');
    }
    const challenge = CHALLENGES.find((c) => c.id === ui.challenge);
    if (challenge) {
      const label = ui.challengeDone ? `DONE — ${ui.challengeNote}` : `${challenge.label}: ${challenge.goal}`;
      const w = Math.min(620, 30 + label.length * 7.2);
      roundRect((FIELD.width - w) / 2, 54, w, 34, 8);
      ctx.fillStyle = ui.challengeDone ? 'rgba(46, 213, 115, 0.9)' : PALETTE.panel;
      ctx.fill();
      ctx.strokeStyle = ui.challengeDone ? '#1a7a44' : PALETTE.accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(label, FIELD.width / 2, 77, 14, ui.challengeDone ? '#0d2818' : PALETTE.text, 'center', '700');
    }
  }

  function drawGhost(ui) {
    if (!ui.pointer || ui.pointer.x === undefined) return;
    const { x, y } = ui.pointer;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    if (ui.tool === 'ball' || ui.tool === 'wheel') {
      ctx.beginPath();
      ctx.arc(x, y, ui.tool === 'ball' ? 22 : 26, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ui.tool === 'crate') {
      ctx.strokeRect(x - 22, y - 22, 44, 44);
    } else if (ui.tool === 'plank') {
      const ang = ui.plankAngle || 0;
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeRect(-75, -8, 150, 16);
    } else if (ui.tool === 'bomb') {
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    if (ui.aimStart && ui.tool === 'plank') {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ui.aimStart.x, ui.aimStart.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    if (ui.linkFirst) {
      ctx.strokeStyle = PALETTE.accent2;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(ui.linkFirst.x, ui.linkFirst.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawTitle() {
    ctx.fillStyle = 'rgba(9, 13, 24, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 680;
    const h = 400;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2 - 30;
    roundRect(x, y, w, h, 16);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text('TUMBLE LAB', FIELD.width / 2, y + 78, 54, PALETTE.accent, 'center', '800');
    text('a physics sandbox', FIELD.width / 2, y + 112, 22, PALETTE.muted, 'center', '600');
    const lines = [
      'Stack it. Spring it. Blow it up.',
      'Pick a tool below, click to build, drag to fling.',
      'Springs, ropes, rockets and bombs combine —',
      'build a tower, a bridge, a buggy… then wreck it.',
      '',
      'Keys 1–0 tools · Space boom · B ball rain · P pause',
      'G gravity · T slow-mo · R reset · Q/W rotate plank',
    ];
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 158 + i * 30, 19, PALETTE.text, 'center', '500');
    });
    text('Click anywhere or press Space to play', FIELD.width / 2, y + h - 34, 20, PALETTE.accent2, 'center', '700');
  }

  function draw(state, ui, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let shakeX = 0;
    let shakeY = 0;
    if (state.shake > 0) {
      shakeX = (Math.random() - 0.5) * state.shake;
      shakeY = (Math.random() - 0.5) * state.shake;
    }
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, FIELD.height);
    ctx.clip();
    drawSky(state);
    const byId = new Map(state.bodies.map((b) => [b.id, b]));
    drawLinks(state, byId);
    for (const body of state.bodies) {
      if (body.shape === 'box') drawBoxBody(body);
      else drawCircleBody(body, state.elapsed);
    }
    drawParticles(state);
    if (screen === SCREEN_PLAY) drawGhost(ui);
    drawTopBar(ui);
    drawToolbar(ui);
    if (screen === SCREEN_TITLE) drawTitle();
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(9, 13, 24, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('PAUSED', FIELD.width / 2, FIELD.height / 2, 48, PALETTE.text, 'center', '800');
      text('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 44, 20, PALETTE.muted, 'center', '600');
    }
    ctx.restore();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
