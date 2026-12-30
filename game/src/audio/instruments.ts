export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

let noiseBuf: AudioBuffer | null = null;
function noiseSrc(ctx: AudioContext): AudioBufferSourceNode {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  return src;
}

function amp(ctx: AudioContext, t: number, peak: number, a: number, d: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  return g;
}

function cleanup(src: AudioScheduledSourceNode, ...nodes: AudioNode[]): void {
  src.onended = () => nodes.forEach((n) => n.disconnect());
}

export function kick(ctx: AudioContext, out: AudioNode, t: number, gain = 1, decay = 0.28): void {
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(160, t);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.09);
  const g = amp(ctx, t, gain, 0.003, decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + decay + 0.06);
  cleanup(o, g);
}

export function snare(ctx: AudioContext, out: AudioNode, t: number, gain = 0.5): void {
  const n = noiseSrc(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1900;
  bp.Q.value = 0.9;
  const g = amp(ctx, t, gain, 0.002, 0.14);
  n.connect(bp).connect(g).connect(out);
  n.start(t);
  n.stop(t + 0.2);
  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.value = 185;
  const bg = amp(ctx, t, gain * 0.5, 0.002, 0.07);
  body.connect(bg).connect(out);
  body.start(t);
  body.stop(t + 0.1);
  cleanup(n, bp, g);
  cleanup(body, bg);
}

export function hat(ctx: AudioContext, out: AudioNode, t: number, open = false, gain = 0.28): void {
  const n = noiseSrc(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7500;
  const g = amp(ctx, t, gain, 0.001, open ? 0.24 : 0.045);
  n.connect(hp).connect(g).connect(out);
  n.start(t);
  n.stop(t + (open ? 0.3 : 0.08));
  cleanup(n, hp, g);
}

export function cymbal(ctx: AudioContext, out: AudioNode, t: number, gain = 0.3): void {
  const n = noiseSrc(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6000;
  const g = amp(ctx, t, gain, 0.002, 1.1);
  n.connect(hp).connect(g).connect(out);
  n.start(t);
  n.stop(t + 1.2);
  cleanup(n, hp, g);
}

export function bass(
  ctx: AudioContext, out: AudioNode, t: number, midi: number, dur: number,
  kind: 'saw' | 'square' | '808' | 'reese', gain = 0.5,
): void {
  const f = mtof(midi);
  const g = amp(ctx, t, gain, 0.006, dur);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.7;
  if (kind === '808') {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 2.2, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    lp.frequency.value = 900;
    o.connect(lp).connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.1);
    cleanup(o, lp, g);
    return;
  }
  if (kind === 'reese') {
    lp.frequency.value = 750;
    for (const det of [-14, 14]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.1);
      cleanup(o);
    }
    lp.connect(g).connect(out);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.setValueAtTime(gain, t + dur - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    setTimeout(() => lp.disconnect(), (dur + 0.2) * 1000);
    return;
  }
  const o = ctx.createOscillator();
  o.type = kind === 'saw' ? 'sawtooth' : 'square';
  o.frequency.value = f;
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.exponentialRampToValueAtTime(320, t + Math.min(0.2, dur));
  o.connect(lp).connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.1);
  cleanup(o, lp, g);
}

export function pluck(
  ctx: AudioContext, out: AudioNode, t: number, midi: number, dur = 0.14,
  type: OscillatorType = 'square', gain = 0.3, cutoff = 2600,
): void {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = mtof(midi);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(cutoff, t);
  lp.frequency.exponentialRampToValueAtTime(600, t + dur);
  const g = amp(ctx, t, gain, 0.003, dur);
  o.connect(lp).connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
  cleanup(o, lp, g);
}

export function lead(ctx: AudioContext, out: AudioNode, t: number, midi: number, dur = 0.3, gain = 0.26): void {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3000, t);
  lp.frequency.exponentialRampToValueAtTime(900, t + dur);
  const g = amp(ctx, t, gain, 0.01, dur);
  for (const det of [-6, 6]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mtof(midi);
    o.detune.value = det;
    o.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.05);
    cleanup(o);
  }
  lp.connect(g).connect(out);
  setTimeout(() => { lp.disconnect(); g.disconnect(); }, (dur + 0.3) * 1000);
}

export function pad(ctx: AudioContext, out: AudioNode, t: number, midis: number[], dur: number, gain = 0.12): void {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1100;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.35);
  g.gain.setValueAtTime(gain, t + dur - 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const m of midis) {
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
      cleanup(o);
    }
  }
  lp.connect(g).connect(out);
  setTimeout(() => { lp.disconnect(); g.disconnect(); }, (dur + 0.3) * 1000);
}

export function cowbell(ctx: AudioContext, out: AudioNode, t: number, midi: number, gain = 0.3): void {
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 850;
  bp.Q.value = 2;
  const g = amp(ctx, t, gain, 0.002, 0.22);
  const base = mtof(midi);
  for (const ratio of [1, 1.48]) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = base * ratio;
    o.connect(bp);
    o.start(t);
    o.stop(t + 0.3);
    cleanup(o);
  }
  bp.connect(g).connect(out);
  setTimeout(() => { bp.disconnect(); g.disconnect(); }, 500);
}

export function riser(ctx: AudioContext, out: AudioNode, t: number, dur = 0.6, gain = 0.3): void {
  const n = noiseSrc(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(300, t);
  bp.frequency.exponentialRampToValueAtTime(5500, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  n.connect(bp).connect(g).connect(out);
  n.start(t);
  n.stop(t + dur + 0.1);
  cleanup(n, bp, g);
}

export function boom(ctx: AudioContext, out: AudioNode, t: number, gain = 0.9): void {
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(70, t);
  o.frequency.exponentialRampToValueAtTime(28, t + 0.5);
  const g = amp(ctx, t, gain, 0.004, 0.7);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.8);
  const n = noiseSrc(ctx);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const ng = amp(ctx, t, gain * 0.6, 0.002, 0.45);
  n.connect(lp).connect(ng).connect(out);
  n.start(t);
  n.stop(t + 0.5);
  cleanup(o, g);
  cleanup(n, lp, ng);
}

export function blip(ctx: AudioContext, out: AudioNode, t: number, freq: number, gain = 0.35, dur = 0.09): void {
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.value = freq;
  const g = amp(ctx, t, gain, 0.002, dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.03);
  cleanup(o, g);
}
