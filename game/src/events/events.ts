import { BAL } from '../core/balance';
import type { Rng } from '../core/rng';
import type { Traffic } from '../traffic/traffic';

export type EventId =
  | 'chase' | 'rain' | 'fog' | 'tunnel' | 'roadworks' | 'convoy' | 'rival' | 'golden' | 'wall';

export interface ActiveEvent {
  id: EventId;
  t: number;
  dur: number;
}

export interface EventCtx {
  speed: number;
  baseSpeed: number;
  nitro: boolean;
  jammer: boolean;
  rng: Rng;
  traffic: Traffic;
  density: number;
}

export interface EventNotice {
  started?: EventId;
  ended?: EventId;
  caught?: boolean;
  escaped?: boolean;
  rivalPassed?: boolean;
}

const DUR: Record<EventId, number> = {
  chase: 20, rain: 15, fog: 12, tunnel: 10, roadworks: 12, convoy: 8, rival: 15, golden: 30, wall: 3,
};

const POOL: EventId[] = ['chase', 'rain', 'fog', 'tunnel', 'roadworks', 'convoy', 'rival', 'golden', 'wall'];

export class EventSystem {
  active: ActiveEvent | null = null;
  chaseZ = -45;
  private timer = BAL.events.firstDelay;

  reset(): void {
    this.active = null;
    this.timer = BAL.events.firstDelay;
    this.chaseZ = -45;
  }

  get raining(): boolean {
    return this.active?.id === 'rain';
  }

  get golden(): boolean {
    return this.active?.id === 'golden';
  }

  get muffle(): number {
    if (!this.active) return 0;
    if (this.active.id === 'tunnel') return 0.85;
    if (this.active.id === 'fog') return 0.35;
    if (this.active.id === 'rain') return 0.15;
    return 0;
  }

  update(dt: number, c: EventCtx): EventNotice {
    const n: EventNotice = {};
    if (!this.active) {
      this.timer -= dt * Math.max(0.5, c.density);
      if (this.timer <= 0) {
        const id = c.rng.pick(POOL);
        this.active = { id, t: 0, dur: DUR[id] };
        n.started = id;
        if (id === 'roadworks') c.traffic.spawnCones(c.rng.int(BAL.lanes));
        if (id === 'convoy') c.traffic.spawnConvoy(c.speed);
        if (id === 'rival') c.traffic.spawnRival(c.speed);
        if (id === 'wall') c.traffic.forceWall();
        if (id === 'chase') this.chaseZ = -45;
      }
      return n;
    }

    const a = this.active;
    a.t += dt;

    if (a.id === 'chase') {
      const fast = c.speed > c.baseSpeed * 1.12 || c.nitro;
      this.chaseZ += (fast ? -9 : 6) * dt;
      if (c.jammer) this.chaseZ -= 6 * dt;
      if (this.chaseZ >= -3) {
        n.caught = true;
        n.ended = 'chase';
        this.active = null;
        this.timer = c.rng.range(BAL.events.minGap, BAL.events.maxGap);
        return n;
      }
      if (this.chaseZ < -70) {
        n.escaped = true;
        n.ended = 'chase';
        this.active = null;
        this.timer = c.rng.range(BAL.events.minGap, BAL.events.maxGap);
        return n;
      }
    }

    if (a.id === 'rival') {
      const rival = c.traffic.cars.find((car) => car.type === 'rival');
      if (rival && rival.passed) {
        n.rivalPassed = true;
        n.ended = 'rival';
        this.active = null;
        this.timer = c.rng.range(BAL.events.minGap, BAL.events.maxGap);
        return n;
      }
    }

    if (a.t >= a.dur) {
      n.ended = a.id;
      if (a.id === 'chase') n.escaped = true;
      this.active = null;
      this.timer = c.rng.range(BAL.events.minGap, BAL.events.maxGap);
    }
    return n;
  }
}
