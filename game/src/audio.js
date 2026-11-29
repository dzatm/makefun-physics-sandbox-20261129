// Tiny WebAudio synth: thuds, boings and booms with no audio files.
// Sounds are triggered by the world (impacts, springs, explosions) and
// stay silent until the first user gesture unlocks the context.

export function createAudio() {
  let ctx = null;
  let master = null;
  let lastThud = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    thud(strength) {
      const now = performance.now();
      if (now - lastThud < 60) return;
      lastThud = now;
      const s = Math.min(1, strength / 500);
      if (s < 0.05) return;
      tone(90 + s * 60, 0.12, 'sine', 0.25 * s + 0.05, 45);
      noise(0.06, 0.12 * s, 600);
    },
    boing() { tone(180, 0.22, 'sine', 0.18, 420); },
    pop() { tone(520, 0.08, 'square', 0.08, 240); },
    click() { tone(800, 0.04, 'square', 0.05); },
    boom() {
      noise(0.5, 0.7, 400);
      tone(70, 0.45, 'sine', 0.5, 30);
    },
    fanfare() {
      tone(523, 0.14, 'triangle', 0.18);
      setTimeout(() => tone(659, 0.14, 'triangle', 0.18), 110);
      setTimeout(() => tone(784, 0.26, 'triangle', 0.22), 220);
    },
  };
}
