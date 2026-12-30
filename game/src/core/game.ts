import { BAL, type PresetId } from './balance';
import { Rng } from './rng';
import { Traffic } from '../traffic/traffic';
import { Economy } from '../economy/economy';
import { LocalSave, type SaveBackend, type SaveData } from '../save/save';
import type { GameEvents, Phase, RunResult } from './types';

export class Game {
  phase: Phase = 'boot';
  save: SaveData;
  backend: SaveBackend;
  preset: PresetId = 'standard';
  rng = new Rng(1);
  traffic = new Traffic(this.rng);
  economy = new Economy();
  events: Partial<GameEvents> = {};

  time = 0;
  distance = 0;
  speed = 0;
  playerX = 0;
  steerV = 0;
  nitro = 0;
  nitroActive = false;
  private nitroT = 0;
  private nitroReq = false;
  cpTimer = 0;
  checkpointIdx = 0;
  lastCpVolts = 0;
  crashT = 0;
  result: RunResult | null = null;
  input = { steer: 0 as -1 | 0 | 1, dragTarget: null as number | null };

  constructor(backend: SaveBackend = new LocalSave()) {
    this.backend = backend;
    this.save = backend.load();
    this.economy.onCombo = (m) => this.events.combo?.(m);
  }

  startRun(preset: PresetId): void {
    this.preset = preset;
    this.rng = new Rng((Math.random() * 0x7fffffff) | 0);
    this.traffic = new Traffic(this.rng);
    this.economy.reset();
    this.time = 0;
    this.distance = 0;
    this.speed = BAL.speed.base;
    this.playerX = 0;
    this.steerV = 0;
    this.nitro = 0;
    this.nitroActive = false;
    this.nitroT = 0;
    this.nitroReq = false;
    this.cpTimer = 0;
    this.checkpointIdx = 0;
    this.lastCpVolts = 0;
    this.crashT = 0;
    this.result = null;
    this.phase = 'running';
  }

  requestNitro(): void {
    this.nitroReq = true;
  }

  update(dt: number): void {
    if (this.phase === 'running') this.sim(dt);
    else if (this.phase === 'crashing') {
      this.crashT += dt;
      if (this.crashT >= BAL.crash.duration) this.phase = 'results';
    }
  }

  private sim(dt: number): void {
    const P = BAL.presets[this.preset];
    this.time += dt;
    const base = Math.min(BAL.speed.base + P.ramp * this.time, BAL.speed.max);
    this.speed = base * (this.nitroActive ? BAL.nitro.speedMul : 1);

    const limit = BAL.roadHalf - BAL.player.width / 2;
    const prevX = this.playerX;
    if (this.input.dragTarget !== null) {
      this.playerX += (this.input.dragTarget - this.playerX) * Math.min(1, BAL.steer.dragLerp * dt);
    } else {
      this.playerX += this.input.steer * BAL.steer.speed * dt;
    }
    this.playerX = Math.max(-limit, Math.min(limit, this.playerX));
    const v = (this.playerX - prevX) / dt;
    this.steerV += (v - this.steerV) * Math.min(1, 10 * dt);

    const ev = this.traffic.update(dt, this.speed, this.playerX, P.density);

    if (this.nitroActive) {
      this.nitroT -= dt;
      this.nitro = Math.max(0, this.nitroT / BAL.nitro.duration);
      if (this.nitroT <= 0) {
        this.nitroActive = false;
        this.nitro = 0;
        this.events.nitroEnd?.();
      }
    } else {
      if (ev.drafting) this.nitro = Math.min(1, this.nitro + BAL.nitro.chargeRate * dt);
      const want = this.nitroReq || this.nitro >= 1;
      if (want && this.nitro >= BAL.nitro.minManual) {
        this.nitroActive = true;
        this.nitroT = BAL.nitro.duration * this.nitro;
        this.events.nitroStart?.();
      }
    }
    this.nitroReq = false;

    this.economy.addDistance(this.speed * dt, this.nitroActive);
    for (let i = 0; i < ev.nearMisses; i++) {
      this.economy.nearMiss();
      this.events.nearMiss?.(this.playerX);
    }
    for (let i = 0; i < ev.overtakes; i++) {
      this.economy.overtake();
      this.events.overtake?.();
    }
    this.economy.update(dt);
    this.distance += this.speed * dt;

    if (ev.crashed) {
      this.crash();
      return;
    }
    this.cpTimer += dt;
    if (this.cpTimer >= BAL.checkpoint.interval) this.openCheckpoint();
  }

  openCheckpoint(): void {
    if (this.phase !== 'running') return;
    this.lastCpVolts = this.economy.convertCheckpoint(BAL.presets[this.preset].voltRate);
    this.phase = 'checkpoint';
    this.events.checkpoint?.();
  }

  bankAndExit(): void {
    const banked = this.economy.bank();
    this.save.garageVolts += banked;
    this.finalize(banked, 0, true);
    this.phase = 'results';
  }

  continueRun(): void {
    this.checkpointIdx++;
    this.cpTimer = 0;
    this.phase = 'running';
  }

  crash(): void {
    if (this.phase !== 'running') return;
    const burned = this.economy.burn();
    this.economy.resetCombo();
    this.finalize(0, burned, false);
    this.crashT = 0;
    this.phase = 'crashing';
    this.events.crash?.();
  }

  pause(): void {
    if (this.phase === 'running') this.phase = 'paused';
  }

  resume(): void {
    if (this.phase === 'paused') this.phase = 'running';
  }

  quit(): void {
    this.economy.burn();
    this.phase = 'menu';
  }

  private finalize(banked: number, burned: number, won: boolean): void {
    const score = Math.floor(this.economy.score);
    const prev = this.save.best[this.preset] ?? 0;
    const isBest = score > prev;
    if (isBest) this.save.best[this.preset] = score;
    this.save.totalRuns++;
    this.result = {
      score,
      distance: Math.floor(this.distance),
      checkpoints: this.checkpointIdx + (this.phase === 'checkpoint' ? 1 : 0),
      banked,
      burned,
      isBest,
      preset: BAL.presets[this.preset].label,
      won,
    };
    this.backend.save(this.save);
  }

  get speedKmh(): number {
    return Math.round(this.speed * 3.6);
  }
}
