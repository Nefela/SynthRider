export interface RetroEnemy {
  lane: number;
  row: number;
}

// Brick Game car sprite: 1 / 3 / 1 / 2-with-gap (4 rows x 3 cols)
const SPRITE: [number, number][] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [2, 1],
  [1, 2],
  [0, 3],
  [2, 3],
];
export const RETRO_SPRITE_H = 4;

export interface RetroTuning {
  scoreStep: number;
  speedGain: number;
  wallGain: number;
}

export class RetroGame {
  lanes: number;
  rows = 24;
  innerCols: number;
  playerLane: number;
  playerRow: number;
  enemies: RetroEnemy[] = [];
  score = 0;
  ticks = 0;
  wallOffset = 0;
  private tickAcc = 0;
  private spawnTick = 0;
  private tune: RetroTuning;
  private wallRowsPerSec = 2.2;

  constructor(lanes: number, tune: RetroTuning = { scoreStep: 100, speedGain: 0.05, wallGain: 0.02 }) {
    this.lanes = lanes === 2 ? 2 : 3;
    this.innerCols = this.lanes * 3;
    this.playerLane = Math.floor(this.lanes / 2);
    this.playerRow = this.rows - RETRO_SPRITE_H - 1;
    this.tune = tune;
  }

  private steps(): number {
    return Math.floor(this.score / Math.max(10, this.tune.scoreStep));
  }

  private tickMs(): number {
    return Math.max(90, 280 / (1 + this.steps() * this.tune.speedGain));
  }

  static cells(lane: number, row: number): [number, number][] {
    return SPRITE.map(([dc, dr]) => [lane * 3 + dc, row + dr]);
  }

  move(dir: number): void {
    this.playerLane = Math.max(0, Math.min(this.lanes - 1, this.playerLane + dir));
  }

  update(dt: number): { crashed: boolean; gained: number } {
    this.wallOffset += dt * this.wallRowsPerSec * (1 + this.steps() * this.tune.wallGain);
    this.tickAcc += dt * 1000;
    let gained = 0;
    let crashed = false;
    let guard = 0;
    const tickMs = this.tickMs();
    while (this.tickAcc >= tickMs && guard++ < 8) {
      this.tickAcc -= tickMs;
      this.ticks++;
      for (const e of this.enemies) e.row++;
      this.enemies = this.enemies.filter((e) => {
        if (e.row > this.rows) {
          gained += 10;
          return false;
        }
        return true;
      });
      this.spawnTick++;
      const every = (this.lanes === 2 ? 12 : 11) - Math.min(3, Math.floor(this.ticks / 60));
      if (this.spawnTick >= every) {
        this.spawnTick = 0;
        this.spawn();
      }
      const pc = RetroGame.cells(this.playerLane, this.playerRow);
      for (const e of this.enemies) {
        const ec = RetroGame.cells(e.lane, e.row);
        if (ec.some(([c, r]) => pc.some(([qc, qr]) => qc === c && qr === r))) {
          crashed = true;
          break;
        }
      }
      if (crashed) break;
    }
    this.score += gained;
    return { crashed, gained };
  }

  private spawn(): void {
    const occupiedTop = new Set(this.enemies.filter((e) => e.row < RETRO_SPRITE_H + 2).map((e) => e.lane));
    const free: number[] = [];
    for (let l = 0; l < this.lanes; l++) if (!occupiedTop.has(l)) free.push(l);
    if (free.length === 0) return;
    const lane = free[Math.floor(Math.random() * free.length)];
    this.enemies.push({ lane, row: -RETRO_SPRITE_H });
  }
}
