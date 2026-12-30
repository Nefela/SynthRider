import { BAL } from '../core/balance';
import { Rng } from '../core/rng';
import type { CarType, TrafficCar, TrafficEvents } from '../core/types';

const laneX = (lane: number): number => (lane - 1) * BAL.laneWidth;

export class Traffic {
  cars: TrafficCar[] = [];
  private nextId = 1;
  private waveAccum = 30;
  private rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  reset(): void {
    this.cars = [];
    this.waveAccum = 30;
  }

  update(dt: number, playerSpeed: number, playerX: number, density: number, gapMul = 1): TrafficEvents {
    const ev: TrafficEvents = { crashed: false, nearMisses: 0, overtakes: 0, drafting: false };
    const P = BAL.player;
    const T = BAL.traffic;

    for (const c of this.cars) {
      c.z -= (playerSpeed - c.speed) * dt;
      c.blink += dt;
      if (c.type === 'changer' && !c.changed && c.z < T.changerWindow[1] && c.z > T.changerWindow[0]) {
        const dir = this.rng.chance(0.5) ? -1 : 1;
        const target = c.lane + dir;
        if (target >= 0 && target < BAL.lanes && this.laneClear(target, c.z, 14, c.id)) {
          c.lane = target;
          c.targetX = laneX(target);
          c.changed = true;
        }
      }
      if (c.x !== c.targetX) {
        const d = c.targetX - c.x;
        const step = T.changerRate * dt;
        c.x = Math.abs(d) <= step ? c.targetX : c.x + Math.sign(d) * step;
      }
      if (!c.passed && c.z + c.l / 2 < -P.length / 2) {
        c.passed = true;
        const gap = Math.abs(c.x - playerX) - (c.w + P.width) / 2;
        if (gap < BAL.nearMiss.gap * gapMul) ev.nearMisses++;
        else ev.overtakes++;
      }
      if (
        Math.abs(c.z) < (c.l + P.length) / 2 &&
        Math.abs(c.x - playerX) < (c.w + P.width) / 2
      ) {
        ev.crashed = true;
      }
      if (
        c.z > BAL.nitro.draftRange[0] && c.z < BAL.nitro.draftRange[1] &&
        Math.abs(c.x - playerX) < BAL.nitro.draftDx
      ) {
        ev.drafting = true;
      }
    }

    this.cars = this.cars.filter((c) => c.z > T.removeZ);

    this.waveAccum -= playerSpeed * dt;
    if (this.waveAccum <= 0) {
      this.spawnWave(density);
      this.waveAccum = (T.waveGapBase + playerSpeed * T.waveGapSpeed) / density;
    }
    return ev;
  }

  private laneClear(lane: number, z: number, margin: number, excludeId = 0): boolean {
    return !this.cars.some(
      (c) => c.id !== excludeId && c.lane === lane && Math.abs(c.z - z) < margin + c.l / 2,
    );
  }

  private spawnWave(density: number): void {
    const T = BAL.traffic;
    const z = T.spawnZ + this.rng.range(0, 12);
    const freeLane = this.rng.int(BAL.lanes);
    const isWall = this.rng.chance(T.wallChance * density);
    const others = [0, 1, 2].filter((l) => l !== freeLane);
    const occupy = isWall ? others : this.rng.chance(0.35 * density) ? others : [this.rng.pick(others)];

    for (const lane of occupy) {
      if (!this.laneClear(lane, z, 26)) continue;
      const type: CarType = isWall
        ? 'brick'
        : this.rollType();
      this.cars.push(this.makeCar(type, lane, z + this.rng.range(-4, 4)));
    }
  }

  private rollType(): CarType {
    const r = this.rng.next();
    if (r < 0.58) return 'sedan';
    if (r < 0.74) return 'truck';
    if (r < 0.9) return 'changer';
    return 'emergency';
  }

  private makeCar(type: CarType, lane: number, z: number): TrafficCar {
    const T = BAL.traffic;
    const dims: Record<CarType, [number, number]> = {
      sedan: [1.9, 4.3],
      truck: [2.4, 9.5],
      changer: [1.9, 4.3],
      emergency: [2.0, 4.8],
      brick: [2.6, 4.6],
    };
    const speed =
      type === 'truck' ? this.rng.range(T.truckSpeed[0], T.truckSpeed[1])
      : type === 'emergency' ? this.rng.range(T.emergencySpeed[0], T.emergencySpeed[1])
      : type === 'brick' ? T.brickSpeed
      : this.rng.range(T.speeds[0], T.speeds[1]);
    const x = laneX(lane);
    return {
      id: this.nextId++,
      type, lane, x, z, speed,
      w: dims[type][0],
      l: dims[type][1],
      targetX: x,
      changed: false,
      blink: this.rng.range(0, 1),
      passed: false,
      hue: this.rng.pick([280, 320, 200, 260, 180, 340]),
    };
  }
}
