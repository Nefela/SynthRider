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
  private tickMs = 280;
  private spawnTick = 0;

  constructor(lanes: number) {
    this.lanes = lanes === 2 ? 2 : 3;
    this.innerCols = this.lanes * 3;
    this.playerLane = Math.floor(this.lanes / 2);
    this.playerRow = this.rows - RETRO_SPRITE_H - 1;
  }

  static cells(lane: number, row: number): [number, number][] {
    return SPRITE.map(([dc, dr]) => [lane * 3 + dc, row + dr]);
  }

  move(dir: number): void {
    this.playerLane = Math.max(0, Math.min(this.lanes - 1, this.playerLane + dir));
  }

  update(dt: number): { crashed: boolean; gained: number } {
    this.tickAcc += dt * 1000;
    let gained = 0;
    let crashed = false;
    let guard = 0;
    while (this.tickAcc >= this.tickMs && guard++ < 8) {
      this.tickAcc -= this.tickMs;
      this.ticks++;
      this.wallOffset += 0.6;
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
      this.tickMs = Math.max(150, 280 - this.ticks * 0.15);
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
