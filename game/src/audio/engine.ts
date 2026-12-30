import { GENRES, hit, type GenreDef, type GenreId } from './genres';
import * as I from './instruments';
import { BAL } from '../core/balance';

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const KEY_SHIFTS = [0, 3, 5, 2];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private engineGain!: GainNode;
  private musicFilter!: BiquadFilterNode;
  private musicSum!: GainNode;
  private scGain!: GainNode;
  private arpBus!: GainNode;
  private leadBus!: GainNode;
  private analyser!: AnalyserNode;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  genre: GenreId = 'synthwave';
  retro = false;
  private pendingGenre: GenreId | null = null;
  private step = 0;
  private bar = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private targetIntensity = 0.12;
  intensity = 0.12;
  private crashAt = -100;
  private muffle = 0;
  private musicVol = 0.8;
  private sfxVol = 0.9;
  private engineVol = 0.7;
  stepCount = 0;

  get ready(): boolean {
    return this.ctx !== null;
  }

  get state(): string {
    return this.ctx?.state ?? 'none';
  }

  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.master.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.musicSum = ctx.createGain();
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 1200;
    this.musicFilter.Q.value = 0.8;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicVol;
    this.musicSum.connect(this.musicFilter);
    this.musicFilter.connect(this.musicGain);
    this.musicGain.connect(this.master);

    this.scGain = ctx.createGain();
    this.scGain.connect(this.musicSum);

    this.arpBus = ctx.createGain();
    this.arpBus.gain.value = 0.9;
    this.leadBus = ctx.createGain();
    this.leadBus.gain.value = 0.9;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.28;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const send = ctx.createGain();
    send.gain.value = 0.3;
    this.arpBus.connect(this.musicSum);
    this.leadBus.connect(this.musicSum);
    this.arpBus.connect(send);
    this.leadBus.connect(send);
    send.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(this.musicSum);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.sfxGain.connect(this.master);

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineGain.connect(this.master);

    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  setGenre(id: GenreId): void {
    if (!this.ctx) {
      this.genre = id;
      return;
    }
    this.pendingGenre = id;
  }

  setRetro(v: boolean): void {
    this.retro = v;
  }

  setIntensity(v: number): void {
    this.targetIntensity = clamp01(v);
  }

  setMuffle(v: number): void {
    this.muffle = clamp01(v);
  }

  setVolumes(music: number, sfx: number, engine: number): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.engineVol = engine;
    if (this.ctx) this.sfxGain.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
  }

  setPaused(p: boolean): void {
    if (!this.ctx) return;
    if (p) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private duckFactor(): number {
    if (!this.ctx) return 1;
    return Math.min(1, 0.12 + (this.ctx.currentTime - this.crashAt) / 2.2);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.intensity += (this.targetIntensity - this.intensity) * 0.08;
    let guard = 0;
    while (this.nextTime < ctx.currentTime + 0.12 && guard++ < 32) {
      if (this.step === 0 && this.pendingGenre) {
        this.genre = this.pendingGenre;
        this.pendingGenre = null;
      }
      const g = GENRES[this.genre];
      const sd = 60 / g.bpm / 4;
      const t = this.nextTime + (this.step % 2 === 1 ? g.swing * sd : 0);
      if (this.retro) this.retroStep(t, sd);
      else this.playStep(g, this.step, this.bar, t, sd);
      this.nextTime += sd;
      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar++;
      this.stepCount++;
    }
  }

  private retroStep(t: number, sd: number): void {
    const ctx = this.ctx!;
    const s = this.step;
    if (s % 4 === 0) I.pluck(ctx, this.musicSum, t, 45 + (this.bar % 4) * 3, sd * 1.5, 'square', 0.25, 1200);
    if (s % 8 === 4) I.blip(ctx, this.musicSum, t, 880, 0.12, 0.05);
    if (s === 14 && this.bar % 2 === 1) I.blip(ctx, this.musicSum, t, 1320, 0.1, 0.04);
  }

  private playStep(g: GenreDef, step: number, bar: number, t: number, sd: number): void {
    const ctx = this.ctx!;
    const inten = this.intensity;
    const sectionBars = BAL.music.sectionBars;
    const section = Math.floor(bar / sectionBars);
    const prog = g.progressions[Math.floor(bar / BAL.music.progressionBars) % g.progressions.length];
    const chord = prog[bar % prog.length];
    const shift = KEY_SHIFTS[Math.floor(bar / BAL.music.keyChangeBars) % KEY_SHIFTS.length];
    const duck = this.duckFactor();
    const vi = (arr: unknown[]): number => (section + Math.floor(bar / 4)) % arr.length;

    const cutoff =
      (g.cutoffBase + (g.cutoffOpen - g.cutoffBase) * inten) *
      (1 - this.muffle * 0.85) *
      (0.2 + 0.8 * duck);
    this.musicFilter.frequency.setTargetAtTime(Math.max(120, cutoff), t, 0.06);
    this.musicGain.gain.setTargetAtTime(this.musicVol * (0.15 + 0.85 * duck), t, 0.08);

    if (step === 0 && bar % sectionBars === 0 && bar > 0) {
      I.cymbal(ctx, this.musicSum, t, 0.18);
      I.riser(ctx, this.musicSum, t, sd * 4, 0.12);
    }

    const kick = g.kicks[vi(g.kicks)];
    if (hit(kick, step)) {
      I.kick(ctx, this.musicSum, t, 0.95);
      this.scGain.gain.cancelScheduledValues(t);
      this.scGain.gain.setValueAtTime(0.45, t);
      this.scGain.gain.linearRampToValueAtTime(1, t + sd * 1.8);
    }
    if (inten > 0.5 && bar % 4 === 3 && step === 14) I.kick(ctx, this.musicSum, t, 0.6);
    const snare = g.snares[vi(g.snares)];
    if (hit(snare, step)) I.snare(ctx, this.musicSum, t, 0.42);
    const fillBar = bar % sectionBars === sectionBars - 1;
    if (fillBar && (step === 14 || step === 15)) I.snare(ctx, this.musicSum, t, 0.3);

    if (inten > 0.12 && hit(g.hats[vi(g.hats)], step)) {
      I.hat(ctx, this.musicSum, t, false, (step % 4 === 2 ? 0.3 : 0.18) * (bar % 2 === 0 ? 1 : 0.85));
    }
    if (inten > 0.4 && hit(g.ohats[vi(g.ohats)], step)) I.hat(ctx, this.musicSum, t, true, 0.22);

    const bassPat = g.basses[vi(g.basses)];
    const b = bassPat[step];
    if (b !== null && b !== undefined) {
      I.bass(ctx, this.scGain, t, chord[0] - 24 + b + shift, g.bassDur * sd, g.bassKind, 0.5);
    }
    if (g.pad && inten > 0.18 && step === 0) {
      I.pad(ctx, this.scGain, t, chord.map((m) => m + shift), 16 * sd * 0.98, 0.1);
    }
    const arpGate = 0.3 - Math.min(0.12, section * 0.02);
    if (g.arps.length > 0 && inten > arpGate) {
      const a = g.arps[vi(g.arps)][step];
      if (a !== null && a !== undefined) {
        const oct = (Math.floor(bar / BAL.music.progressionBars) % 2) * 12;
        I.pluck(ctx, this.arpBus, t, chord[a % chord.length] + 12 + oct + shift, 0.13, 'square', 0.2);
      }
    }
    const leadGate = 0.62 - Math.min(0.2, section * 0.03);
    if (g.leads.length > 0 && inten > leadGate) {
      const l = g.leads[vi(g.leads)][step];
      if (l !== null && l !== undefined) {
        I.lead(ctx, this.leadBus, t, chord[l % chord.length] + 12 + shift, sd * 2.5, 0.24);
      }
    }
    if (g.cowbells.length > 0 && inten > 0.32) {
      const cb = g.cowbells[vi(g.cowbells)][step];
      if (cb !== null && cb !== undefined) {
        I.cowbell(ctx, this.musicSum, t, chord[0] + 12 + cb + shift, 0.24);
      }
    }
  }

  nearMiss(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    I.blip(ctx, this.sfxGain, t, 1568, 0.28, 0.07);
    I.blip(ctx, this.sfxGain, t + 0.03, 2093, 0.2, 0.09);
  }

  crash(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.crashAt = ctx.currentTime;
    I.boom(ctx, this.sfxGain, ctx.currentTime, 0.9);
    I.cymbal(ctx, this.sfxGain, ctx.currentTime, 0.22);
  }

  checkpoint(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    I.blip(ctx, this.sfxGain, t, 660, 0.3, 0.1);
    I.blip(ctx, this.sfxGain, t + 0.09, 880, 0.3, 0.1);
    I.blip(ctx, this.sfxGain, t + 0.18, 1320, 0.3, 0.16);
    I.cymbal(ctx, this.sfxGain, t + 0.18, 0.16);
  }

  nitro(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    I.riser(ctx, this.sfxGain, ctx.currentTime, 0.5, 0.26);
  }

  click(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    I.blip(ctx, this.sfxGain, ctx.currentTime, 880, 0.18, 0.05);
  }

  eventStinger(id: string): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (id === 'golden') {
      I.blip(ctx, this.sfxGain, t, 1046, 0.3, 0.2);
      I.blip(ctx, this.sfxGain, t + 0.1, 1568, 0.3, 0.25);
    } else if (id === 'tunnel') {
      I.boom(ctx, this.sfxGain, t, 0.4);
    } else {
      I.blip(ctx, this.sfxGain, t, 523, 0.25, 0.12);
      I.blip(ctx, this.sfxGain, t + 0.08, 784, 0.25, 0.14);
    }
  }

  sirenStart(): void {
    const ctx = this.ctx;
    if (!ctx || this.sirenOsc) return;
    this.sirenOsc = ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0.08;
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 2.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(this.sirenOsc.frequency);
    this.sirenOsc.frequency.value = 700;
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.sfxGain);
    this.sirenOsc.start();
    lfo.start();
    this.sirenOsc.onended = () => lfo.stop();
  }

  sirenStop(): void {
    if (!this.ctx || !this.sirenOsc || !this.sirenGain) return;
    const osc = this.sirenOsc;
    const g = this.sirenGain;
    this.sirenOsc = null;
    this.sirenGain = null;
    g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    osc.stop(this.ctx.currentTime + 0.4);
  }

  engineStart(): void {
    const ctx = this.ctx;
    if (!ctx || this.engineOsc) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 45;
    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'sine';
    this.engineSub.frequency.value = 22.5;
    this.engineOsc.connect(filter);
    this.engineSub.connect(filter);
    filter.connect(this.engineGain);
    this.engineOsc.start();
    this.engineSub.start();
    this.engineGain.gain.setTargetAtTime(0.05 * this.engineVol, ctx.currentTime, 0.15);
  }

  engineUpdate(norm: number, nitro: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.engineOsc || !this.engineSub) return;
    const f = 42 + norm * 95 + (nitro ? 25 : 0);
    this.engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.08);
    this.engineSub.frequency.setTargetAtTime(f / 2, ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime((0.035 + norm * 0.05 + (nitro ? 0.03 : 0)) * this.engineVol, ctx.currentTime, 0.1);
  }

  engineStop(): void {
    const ctx = this.ctx;
    if (!ctx || !this.engineOsc || !this.engineSub) return;
    const osc = this.engineOsc;
    const sub = this.engineSub;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    osc.stop(ctx.currentTime + 0.5);
    sub.stop(ctx.currentTime + 0.5);
  }

  getLevel(): number {
    if (!this.ctx) return 0;
    const data = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / data.length);
  }

  dispose(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
  }
}
