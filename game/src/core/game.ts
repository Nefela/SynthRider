import { BAL, applyTuning, type PresetId } from './balance';
import { Rng, dailySeed } from './rng';
import { Traffic } from '../traffic/traffic';
import { Economy } from '../economy/economy';
import { LocalSave, type SaveBackend, type SaveData } from '../save/save';
import { computeMods, type Mods } from '../garage/garage';
import { rollChoices, type PerkId } from '../perks/perks';
import { applyRun, fillQuests, refillDone } from '../quests/quests';
import { EventSystem } from '../events/events';
import { RetroGame } from '../retro/retro';
import { biomeOf, ghostXOf, voltRateOf } from './ghost';
import type { GameEvents, Phase, RunResult } from './types';

export interface RunStats {
  nearMisses: number;
  distance: number;
  nitroTime: number;
  maxCombo: number;
}

export type Atmosphere = 'sunset' | 'night' | 'day';

export class Game {
  phase: Phase = 'boot';
  save: SaveData;
  backend: SaveBackend;
  preset: PresetId = 'standard';
  rng = new Rng(1);
  traffic = new Traffic(this.rng);
  economy = new Economy();
  events: Partial<GameEvents> = {};
  world = new EventSystem();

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
  input = { axis: 0 };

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
  retro = false;
  retroState: RetroGame | null = null;
  ghost = false;
  ghostSamples: { d: number; x: number }[] | null = null;
  private recSamples: { d: number; x: number }[] = [];
  private recTimer = 0;
  atmosphere: Atmosphere = 'sunset';
  private atmoTimer = 40;
  private lastSteer = 0;
  runStats: RunStats = { nearMisses: 0, distance: 0, nitroTime: 0, maxCombo: 1 };
  questFlash: { completed: number; gained: number } | null = null;

  constructor(backend: SaveBackend = new LocalSave()) {
    this.backend = backend;
    this.save = backend.load();
    applyTuning(this.save.settings.tuning);
    fillQuests(this.save, new Rng((Date.now() % 0x7fffffff) | 0));
    this.economy.onCombo = (m) => this.events.combo?.(m);
  }

  applySettings(): void {
    applyTuning(this.save.settings.tuning);
  }

  startRun(preset: PresetId, daily = false, retro = false, ghost = false): void {
    this.preset = preset;
    this.isDaily = daily;
    this.retro = retro;
    this.ghost = ghost;
    this.ghostSamples = ghost && this.save.ghost ? this.save.ghost.samples : null;
    this.recSamples = [];
    this.recTimer = 0;
    this.retroState = retro ? new RetroGame(this.save.settings.retroLanes ?? 3) : null;
    this.rng = new Rng(daily ? dailySeed() : (Math.random() * 0x7fffffff) | 0);
    this.traffic = new Traffic(this.rng);
    this.traffic.prime();
    this.world.reset();
    this.economy.reset();
    this.mods = computeMods(this.save.upgrades);
    this.shield = !retro && this.rng.chance(this.mods.shieldChance);
    this.perks.clear();
    this.perkChoices = [];
    this.phantomCharges = 0;
    this.adrenalineUsed = false;
    this.phoenixUsed = false;
    this.invulnT = 0;
    this.slowmoT = 0;
    this.atmosphere = 'sunset';
    this.atmoTimer = 40;
    this.lastSteer = 0;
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
    if (this.phase === 'running') {
      if (this.retro) this.retroSim(dt);
      else this.sim(dt);
    } else if (this.phase === 'crashing') {
      this.crashT += dt;
      if (this.crashT >= BAL.crash.duration) this.phase = 'results';
    }
    if (this.invulnT > 0) this.invulnT -= dt;
    if (this.slowmoT > 0) this.slowmoT -= dt;
  }

  private retroSim(dt: number): void {
    const r = this.retroState!;
    const sign = this.input.axis > 0.3 ? 1 : this.input.axis < -0.3 ? -1 : 0;
    if (sign !== 0 && sign !== this.lastSteer) r.move(sign);
    this.lastSteer = sign;
    this.time += dt;
    this.speed = BAL.speed.base;
    this.distance += this.speed * dt;
    const res = r.update(dt);
    this.economy.score += res.gained;
    this.runStats.distance = this.distance;
    if (res.crashed) this.crash();
  }

  private density(): number {
    const P = BAL.presets[this.preset];
    const pc = BAL.pacing;
    const ramp = Math.min(1, this.time / pc.rampTime);
    const boost = Math.min(pc.maxBoost, this.checkpointIdx * pc.cpBoost);
    return P.density * pc.userDensity * (pc.startDensity + (1 - pc.startDensity) * ramp + boost);
  }

  private sim(dt: number): void {
    const P = BAL.presets[this.preset];
    this.time += dt;
    const base = Math.min(BAL.speed.base + P.ramp * BAL.pacing.userRamp * this.time, BAL.speed.max);
    this.speed = base * (this.nitroActive ? BAL.nitro.speedMul : 1) * (this.perks.has('overclock') ? 1.1 : 1);

    const limit = BAL.roadHalf - BAL.player.width / 2;
    const prevX = this.playerX;
    const steer = this.mods.steerSpeed * (this.world.raining && !this.perks.has('rainCoat') ? 0.7 : 1);
    this.playerX += this.input.axis * steer * dt;
    if (this.world.raining && !this.perks.has('rainCoat')) this.playerX += Math.sin(this.time * 3) * 0.4 * dt;
    this.playerX = Math.max(-limit, Math.min(limit, this.playerX));
    const v = (this.playerX - prevX) / dt;
    this.steerV += (v - this.steerV) * Math.min(1, 10 * dt);

    const gapMul = this.perks.has('vikhry') ? 1.5 : 1;
    const ev = this.traffic.update(dt, this.speed, this.playerX, this.density(), gapMul);

    if (!this.retro) {
      this.atmoTimer -= dt;
      if (this.atmoTimer <= 0) {
        const options: Atmosphere[] = ['sunset', 'night', 'day'];
        this.atmosphere = this.rng.pick(options.filter((a) => a !== this.atmosphere));
        this.atmoTimer = this.rng.range(35, 55);
      }
      const notice = this.world.update(dt, {
        speed: this.speed, baseSpeed: base, nitro: this.nitroActive,
        jammer: this.perks.has('jammer'), rng: this.rng, traffic: this.traffic, density: this.density(),
      });
      if (notice.started) this.events.eventStart?.(notice.started);
      if (notice.ended) this.events.eventEnd?.(notice.ended);
      if (notice.caught) {
        this.economy.sessionVolts = Math.floor(this.economy.sessionVolts * 0.8);
        this.events.chaseCaught?.();
      }
      if (notice.escaped) {
        this.economy.score += 500 * this.economy.comboMul;
        this.events.chaseEscaped?.();
      }
      if (notice.rivalPassed) {
        this.economy.score += 800 * this.economy.comboMul;
        this.events.rivalPassed?.();
      }
      if (notice.ended === 'convoy') {
        this.economy.score += 300 * this.economy.comboMul;
        this.events.rivalPassed?.();
      }
    }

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
    } else if (!this.retro) {
      if (ev.drafting) this.nitro = Math.min(1, this.nitro + BAL.nitro.chargeRate * this.mods.chargeMul * dt);
      if (this.nitroReq && this.nitro >= BAL.nitro.minManual) {
        this.nitroActive = true;
        this.nitroT = nitroDur * this.nitro;
        this.events.nitroStart?.();
      }
    }
    this.nitroReq = false;

    const night = this.atmosphere === 'night';
    const scoreMul =
      (this.perks.has('overclock') ? 1.25 : 1) *
      (night && this.perks.has('nightRacer') ? 2 : 1) *
      (this.world.golden ? 2 : 1);
    this.economy.addDistance(this.speed * dt * scoreMul, this.nitroActive);
    for (let i = 0; i < ev.nearMisses; i++) {
      if (!this.retro) this.economy.nearMiss();
      else this.economy.score += BAL.nearMiss.score;
      this.slowmoT = Math.max(this.slowmoT, BAL.nearMiss.slowmo);
      this.events.nearMiss?.(this.playerX);
    }
    for (let i = 0; i < ev.overtakes; i++) {
      if (this.retro) this.economy.score += BAL.overtake.score;
      else if (this.perks.has('magnet')) {
        this.economy.nearMiss();
        this.economy.score += BAL.nearMiss.score * 2 * this.economy.comboMul;
      } else this.economy.overtake();
      this.events.overtake?.();
    }
    this.runStats.nearMisses += ev.nearMisses + (this.perks.has('magnet') ? ev.overtakes : 0);
    this.economy.update(dt);
    this.distance += this.speed * dt;
    this.runStats.distance = this.distance;
    this.runStats.maxCombo = Math.max(this.runStats.maxCombo, this.economy.comboMul);
    this.recTimer += dt;
    if (this.recTimer >= 0.15) {
      this.recTimer = 0;
      this.recSamples.push({ d: this.distance, x: this.playerX });
    }

    if (ev.crashed && this.invulnT <= 0) {
      if (this.retro) {
        this.crash();
        return;
      }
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
        this.slowmoT = 0.35;
        this.invulnT = 0.6;
        this.events.adrenaline?.();
      } else {
        this.crash();
        return;
      }
    }
    if (!this.retro) {
      this.cpTimer += dt;
      if (this.cpTimer >= BAL.checkpoint.interval) this.openCheckpoint();
    }
  }

  openCheckpoint(): void {
    if (this.phase !== 'running') return;
    const dailyMul = this.isDaily ? BAL.daily.voltMul : 1;
    this.lastCpVolts = this.economy.convertCheckpoint(BAL.presets[this.preset].voltRate * this.mods.voltMul * dailyMul);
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
    const kept = !this.retro && this.perks.has('insurance') ? Math.floor(total / 2) : 0;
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
    const key = this.retro ? 'retro' : this.isDaily ? 'daily' : this.preset;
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
    if (!this.retro && !this.ghost && this.recSamples.length > 10 && score > (this.save.ghost?.score ?? -1)) {
      this.save.ghost = { preset: this.preset, score, samples: this.recSamples };
    }
    this.result = {
      score,
      distance: Math.floor(this.distance),
      checkpoints: this.checkpointIdx + (this.phase === 'checkpoint' || this.phase === 'perk' ? 1 : 0),
      banked,
      burned,
      isBest,
      preset: this.retro ? 'РЕТРО 1999' : this.isDaily ? 'ДЕЙЛИ' : BAL.presets[this.preset].label,
      won,
    };
    this.backend.save(this.save);
  }

  get speedKmh(): number {
    return Math.round(this.speed * 3.6);
  }

  get night(): boolean {
    return this.atmosphere === 'night';
  }

  get biome(): 'palms' | 'pines' | 'desert' {
    return biomeOf(this);
  }

  ghostX(): number | null {
    return ghostXOf(this);
  }

  voltRate(): number {
    return voltRateOf(this);
  }
}
