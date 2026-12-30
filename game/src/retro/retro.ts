export interface RetroEnemy {
  lane: number;
  row: number;
}

const PLUS: [number, number][] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [2, 1],
  [1, 2],
];

export class RetroGame {
  lanes: number;
  rows = 22;
  innerCols: number;
  playerLane: number;
  playerRow: number;
  enemies: RetroEnemy[] = [];
  score = 0;
  ticks = 0;
  private tickAcc = 0;
  private tickMs = 220;
  private spawnTick = 0;

  constructor(lanes: number) {
    this.lanes = lanes === 2 ? 2 : 3;
    this.innerCols = this.lanes * 3;
    this.playerLane = Math.floor(this.lanes / 2);
    this.playerRow = this.rows - 4;
  }

  static cells(lane: number, row: number): [number, number][] {
    return PLUS.map(([dc, dr]) => [lane * 3 + dc, row + dr]);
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
      for (const e of this.enemies) e.row++;
      this.enemies = this.enemies.filter((e) => {
        if (e.row > this.rows) {
          gained += 10;
          return false;
        }
        return true;
      });
      this.spawnTick++;
      const every = this.lanes === 2 ? 6 : 5;
      if (this.spawnTick >= every) {
        this.spawnTick = 0;
        this.spawn();
      }
      this.tickMs = Math.max(90, 220 - this.ticks * 0.5);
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
    const occupiedTop = new Set(this.enemies.filter((e) => e.row < 4).map((e) => e.lane));
    const free: number[] = [];
    for (let l = 0; l < this.lanes; l++) if (!occupiedTop.has(l)) free.push(l);
    if (free.length === 0) return;
    const lane = free[Math.floor(Math.random() * free.length)];
    this.enemies.push({ lane, row: -3 });
    if (this.lanes === 3 && Math.random() < 0.3) {
      const rest = free.filter((l) => l !== lane);
      if (rest.length > 0) this.enemies.push({ lane: rest[0], row: -3 });
    }
  }
}
