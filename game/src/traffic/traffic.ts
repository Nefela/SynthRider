import { BAL } from '../core/balance';
import { Rng } from '../core/rng';
import type { CarType, TrafficCar, TrafficEvents } from '../core/types';

const laneX = (lane: number): number => (lane - 1) * BAL.laneWidth;

export class Traffic {
  cars: TrafficCar[] = [];
  private nextId = 1;
  private waveAccum = 20;
  private rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  reset(): void {
    this.cars = [];
    this.waveAccum = 20;
  }

  prime(): void {
    const lanes = [0, 1, 2].sort(() => this.rng.next() - 0.5);
    BAL.pacing.primeZ.forEach((z, i) => {
      this.cars.push(this.makeCar('sedan', lanes[i % 3], z));
    });
  }

  update(dt: number, playerSpeed: number, playerX: number, density: number, gapMul = 1, fog = false): TrafficEvents {
    const ev: TrafficEvents = { crashed: false, nearMisses: 0, overtakes: 0, drafting: false };
    const P = BAL.player;
    const T = BAL.traffic;
    const lf = BAL.collision.lengthFactor;
    const wf = BAL.collision.widthFactor;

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
      if (!c.passed && c.z + (c.l * lf) / 2 < -(P.length * lf) / 2) {
        c.passed = true;
        const gap = Math.abs(c.x - playerX) - (c.w + P.width) / 2;
        if (gap < BAL.nearMiss.gap * gapMul) ev.nearMisses++;
        else ev.overtakes++;
      }
      if (
        Math.abs(c.z) < (c.l * lf + P.length * lf) / 2 &&
        Math.abs(c.x - playerX) < (c.w * wf + P.width * wf) / 2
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
    this.follow();

    this.waveAccum -= playerSpeed * dt;
    if (this.waveAccum <= 0) {
      this.spawnWave(density, fog);
      this.waveAccum = (T.waveGapBase + playerSpeed * T.waveGapSpeed) / Math.max(0.3, density);
    }
    return ev;
  }

  private follow(): void {
    for (let lane = 0; lane < BAL.lanes; lane++) {
      const cs = this.cars.filter((c) => c.lane === lane).sort((a, b) => b.z - a.z);
      for (let i = 1; i < cs.length; i++) {
        const lead = cs[i - 1];
        const fol = cs[i];
        const minZ = lead.z - (lead.l + fol.l) / 2 - 2;
        if (fol.z > minZ) {
          fol.z = minZ;
          fol.speed = Math.min(fol.speed, lead.speed);
        }
      }
    }
  }

  private laneClear(lane: number, z: number, margin: number, excludeId = 0): boolean {
    return !this.cars.some(
      (c) => c.id !== excludeId && c.lane === lane && Math.abs(c.z - z) < margin + c.l / 2,
    );
  }

  private spawnWave(density: number, fog = false): void {
    const T = BAL.traffic;
    const z = (fog ? T.fogSpawnZ : T.spawnZ) + this.rng.range(0, 12);
    const clearLanes = [0, 1, 2].filter((l) => this.laneClear(l, z, 20));
    if (clearLanes.length === 0) return;
    const freeLane = this.rng.pick(clearLanes);
    const isWall = this.rng.chance(T.wallChance * density);
    const others = [0, 1, 2].filter((l) => l !== freeLane);
    const twoProb = Math.min(0.75, 0.35 * density);
    const occupy = isWall ? others : this.rng.chance(twoProb) ? others : [this.rng.pick(others)];

    for (const lane of occupy) {
      if (!this.laneClear(lane, z, 26)) continue;
      const type: CarType = isWall ? 'brick' : this.rollType();
      this.cars.push(this.makeCar(type, lane, z + this.rng.range(-4, 4)));
    }
  }

  forceWall(): void {
    const z = BAL.traffic.spawnZ;
    const free = this.rng.int(BAL.lanes);
    for (const lane of [0, 1, 2]) {
      if (lane === free || !this.laneClear(lane, z, 26)) continue;
      this.cars.push(this.makeCar('brick', lane, z));
    }
  }

  spawnCones(lane: number): void {
    const z = BAL.traffic.spawnZ;
    for (let i = 0; i < 5; i++) {
      this.cars.push(this.makeCar('cone', lane, z + i * 6));
    }
  }

  spawnRival(playerSpeed: number): void {
    const c = this.makeCar('rival', this.rng.int(BAL.lanes), 60);
    c.speed = playerSpeed + 1.5;
    this.cars.push(c);
  }

  spawnConvoy(playerSpeed: number): void {
    const lane = this.rng.int(BAL.lanes);
    const z = BAL.traffic.spawnZ;
    for (let i = 0; i < 3; i++) {
      const c = this.makeCar('emergency', lane, z + i * 14);
      c.speed = playerSpeed * 0.6;
      this.cars.push(c);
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
      cone: [1.0, 1.2],
      rival: [1.9, 4.3],
    };
    const speed =
      type === 'truck' ? this.rng.range(T.truckSpeed[0], T.truckSpeed[1])
      : type === 'emergency' ? this.rng.range(T.emergencySpeed[0], T.emergencySpeed[1])
      : type === 'brick' ? T.brickSpeed
      : type === 'cone' ? 0
      : type === 'rival' ? 24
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
      hue: type === 'rival' ? 55 : this.rng.pick([280, 320, 200, 260, 180, 340]),
    };
  }
}
