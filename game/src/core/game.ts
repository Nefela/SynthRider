import { BAL, type PresetId } from './balance';
import { Rng, dailySeed } from './rng';
import { Traffic } from '../traffic/traffic';
import { Economy } from '../economy/economy';
import { LocalSave, type SaveBackend, type SaveData } from '../save/save';
import { computeMods, type Mods } from '../garage/garage';
import { rollChoices, type PerkId } from '../perks/perks';
import { applyRun, fillQuests, refillDone } from '../quests/quests';
import type { GameEvents, Phase, RunResult } from './types';

export interface RunStats {
  nearMisses: number;
  distance: number;
  nitroTime: number;
  maxCombo: number;
}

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

  mods: Mods = computeMods({ handling: 0, nitro: 0, shield: 0, slipstream: 0, contracts: 0 });
  shield = false;
  perks = new Set<PerkId>();
  perkChoices: PerkId[] = [];
  private phantomCharges = 0;
  private adrenalineUsed = false;
  private phoenixUsed = false;
  invulnT = 0;
  slowmoT = 0;
  isDaily = false;
  night = false;
  runStats: RunStats = { nearMisses: 0, distance: 0, nitroTime: 0, maxCombo: 1 };
  questFlash: { completed: number; gained: number } | null = null;

  constructor(backend: SaveBackend = new LocalSave()) {
    this.backend = backend;
    this.save = backend.load();
    fillQuests(this.save, new Rng((Date.now() % 0x7fffffff) | 0));
    this.economy.onCombo = (m) => this.events.combo?.(m);
  }

  startRun(preset: PresetId, daily = false): void {
    this.preset = preset;
    this.isDaily = daily;
    this.rng = new Rng(daily ? dailySeed() : (Math.random() * 0x7fffffff) | 0);
    this.traffic = new Traffic(this.rng);
    this.economy.reset();
    this.mods = computeMods(this.save.upgrades);
    this.shield = this.rng.chance(this.mods.shieldChance);
    this.perks.clear();
    this.perkChoices = [];
    this.phantomCharges = 0;
    this.adrenalineUsed = false;
    this.phoenixUsed = false;
    this.invulnT = 0;
    this.slowmoT = 0;
    this.night = false;
    this.runStats = { nearMisses: 0, distance: 0, nitroTime: 0, maxCombo: 1 };
    this.questFlash = null;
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
    if (this.invulnT > 0) this.invulnT -= dt;
    if (this.slowmoT > 0) this.slowmoT -= dt;
  }

  private sim(dt: number): void {
    const P = BAL.presets[this.preset];
    this.time += dt;
    const base = Math.min(BAL.speed.base + P.ramp * this.time, BAL.speed.max);
    this.speed = base * (this.nitroActive ? BAL.nitro.speedMul : 1) * (this.perks.has('overclock') ? 1.1 : 1);

    const limit = BAL.roadHalf - BAL.player.width / 2;
    const prevX = this.playerX;
    if (this.input.dragTarget !== null) {
      this.playerX += (this.input.dragTarget - this.playerX) * Math.min(1, this.mods.dragLerp * dt);
    } else {
      this.playerX += this.input.steer * this.mods.steerSpeed * dt;
    }
    this.playerX = Math.max(-limit, Math.min(limit, this.playerX));
    const v = (this.playerX - prevX) / dt;
    this.steerV += (v - this.steerV) * Math.min(1, 10 * dt);

    const gapMul = this.perks.has('vikhry') ? 1.5 : 1;
    const ev = this.traffic.update(dt, this.speed, this.playerX, P.density, gapMul);

    const nitroDur = this.mods.nitroDuration * (this.perks.has('turboTank') ? 1.5 : 1);
    if (this.nitroActive) {
      this.nitroT -= dt;
      this.nitro = Math.max(0, this.nitroT / nitroDur);
      this.runStats.nitroTime += dt;
      if (this.nitroT <= 0) {
        this.nitroActive = false;
        this.nitro = 0;
        this.events.nitroEnd?.();
      }
    } else {
      if (ev.drafting) this.nitro = Math.min(1, this.nitro + BAL.nitro.chargeRate * this.mods.chargeMul * dt);
      const want = this.nitroReq || this.nitro >= 1;
      if (want && this.nitro >= BAL.nitro.minManual) {
        this.nitroActive = true;
        this.nitroT = nitroDur * this.nitro;
        this.events.nitroStart?.();
      }
    }
    this.nitroReq = false;

    const scoreMul = (this.perks.has('overclock') ? 1.25 : 1) * (this.night && this.perks.has('nightRacer') ? 2 : 1);
    this.economy.addDistance(this.speed * dt * scoreMul, this.nitroActive);
    for (let i = 0; i < ev.nearMisses; i++) {
      this.economy.nearMiss();
      this.events.nearMiss?.(this.playerX);
    }
    for (let i = 0; i < ev.overtakes; i++) {
      if (this.perks.has('magnet')) {
        this.economy.nearMiss();
        this.economy.score += BAL.nearMiss.score * 2 * this.economy.comboMul;
      } else {
        this.economy.overtake();
      }
      this.events.overtake?.();
    }
    this.runStats.nearMisses += ev.nearMisses + (this.perks.has('magnet') ? ev.overtakes : 0);
    this.economy.update(dt);
    this.distance += this.speed * dt;
    this.runStats.distance = this.distance;
    this.runStats.maxCombo = Math.max(this.runStats.maxCombo, this.economy.comboMul);

    if (ev.crashed && this.invulnT <= 0) {
      const car = this.traffic.cars.find(
        (c) => Math.abs(c.z) < (c.l + BAL.player.length) / 2 && Math.abs(c.x - this.playerX) < (c.w + BAL.player.width) / 2,
      );
      if (this.phantomCharges > 0) {
        this.phantomCharges--;
        if (car) car.z = -40;
        this.events.phantom?.();
      } else if (this.shield) {
        this.shield = false;
        if (car) car.z = -40;
        if (!this.perks.has('ironNerves')) this.economy.resetCombo();
        this.events.shieldBreak?.();
      } else if (this.perks.has('phoenix') && !this.phoenixUsed) {
        this.phoenixUsed = true;
        this.invulnT = 2;
        this.traffic.cars = this.traffic.cars.filter((c) => c.z > 30);
        this.events.phoenix?.();
      } else if (this.perks.has('adrenaline') && !this.adrenalineUsed) {
        this.adrenalineUsed = true;
        this.slowmoT = 1;
        this.invulnT = 1.2;
        this.events.adrenaline?.();
      } else {
        this.crash();
        return;
      }
    }
    this.cpTimer += dt;
    if (this.cpTimer >= BAL.checkpoint.interval) this.openCheckpoint();
  }

  openCheckpoint(): void {
    if (this.phase !== 'running') return;
    this.lastCpVolts = this.economy.convertCheckpoint(BAL.presets[this.preset].voltRate * this.mods.voltMul);
    if (this.perks.has('pitstop')) this.shield = true;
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
    if (this.perks.has('luckyDice')) {
      const pool = rollChoices(this.perks, this.rng, 1);
      if (pool.length > 0) this.grantPerk(pool[0]);
      this.phase = 'running';
      return;
    }
    this.perkChoices = rollChoices(this.perks, this.rng, BAL.perks.choiceCount);
    this.phase = 'perk';
  }

  grantPerk(id: PerkId): void {
    this.perks.add(id);
    if (id === 'phantom') this.phantomCharges = 1;
  }

  pickPerk(id: PerkId): void {
    if (this.phase !== 'perk') return;
    this.grantPerk(id);
    if (id === 'phantom') this.phantomCharges = 1;
    this.phase = 'running';
  }

  crash(): void {
    if (this.phase !== 'running') return;
    const total = this.economy.sessionVolts;
    const kept = this.perks.has('insurance') ? Math.floor(total / 2) : 0;
    const burned = total - kept;
    this.economy.burn();
    if (kept > 0) this.save.garageVolts += kept;
    this.economy.resetCombo();
    this.finalize(kept, burned, false);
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
    const key = this.isDaily ? 'daily' : this.preset;
    const prev = this.save.best[key] ?? 0;
    const isBest = score > prev;
    if (isBest) this.save.best[key] = score;
    if (this.isDaily) this.save.daily.best = Math.max(this.save.daily.best, score);
    this.save.totalRuns++;
    this.save.stats.nearMisses += this.runStats.nearMisses;
    this.save.stats.distance += Math.floor(this.distance);
    this.save.stats.nitroTime += this.runStats.nitroTime;
    this.save.stats.maxCombo = Math.max(this.save.stats.maxCombo, this.runStats.maxCombo);
    const q = applyRun(this.save, {
      nearMissRun: this.runStats.nearMisses,
      distanceRun: Math.floor(this.distance),
      scoreRun: score,
      comboRun: this.runStats.maxCombo,
      nitroRun: Math.floor(this.runStats.nitroTime),
      cpRun: this.checkpointIdx + (won ? 1 : 0),
      banked,
      won,
    });
    this.questFlash = q.completed.length > 0 ? { completed: q.completed.length, gained: q.gained } : null;
    refillDone(this.save, this.rng);
    this.result = {
      score,
      distance: Math.floor(this.distance),
      checkpoints: this.checkpointIdx + (this.phase === 'checkpoint' || this.phase === 'perk' ? 1 : 0),
      banked,
      burned,
      isBest,
      preset: this.isDaily ? 'ДЕЙЛИ' : BAL.presets[this.preset].label,
      won,
    };
    this.backend.save(this.save);
  }

  get speedKmh(): number {
    return Math.round(this.speed * 3.6);
  }
}
