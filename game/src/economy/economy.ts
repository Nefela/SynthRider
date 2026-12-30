import { BAL } from '../core/balance';

export class Economy {
  score = 0;
  comboCount = 0;
  comboMul = 1;
  sessionVolts = 0;
  private lastCpScore = 0;
  private decayTimer = 0;
  onCombo: ((mul: number) => void) | null = null;

  reset(): void {
    this.score = 0;
    this.comboCount = 0;
    this.comboMul = 1;
    this.sessionVolts = 0;
    this.lastCpScore = 0;
    this.decayTimer = 0;
  }

  private recomputeMul(): void {
    const { tiers, muls } = BAL.combo;
    let m = 1;
    for (let i = 0; i < tiers.length; i++) {
      if (this.comboCount >= tiers[i]) m = muls[i];
    }
    if (m !== this.comboMul) {
      this.comboMul = m;
      this.onCombo?.(m);
    }
  }

  addDistance(meters: number, nitro: boolean): void {
    this.score += meters * (nitro ? BAL.nitro.scoreMul : 1);
  }

  nearMiss(): number {
    this.comboCount++;
    this.decayTimer = 0;
    this.recomputeMul();
    const pts = BAL.nearMiss.score * this.comboMul;
    this.score += pts;
    return pts;
  }

  overtake(): number {
    this.comboCount++;
    this.decayTimer = 0;
    this.recomputeMul();
    const pts = BAL.overtake.score * this.comboMul;
    this.score += pts;
    return pts;
  }

  update(dt: number): void {
    if (this.comboCount === 0) return;
    this.decayTimer += dt;
    if (this.decayTimer >= BAL.combo.decayTime) {
      this.decayTimer = 0;
      this.comboCount = Math.max(0, this.comboCount - BAL.combo.decayStep);
      this.recomputeMul();
    }
  }

  resetCombo(): void {
    this.comboCount = 0;
    this.decayTimer = 0;
    this.recomputeMul();
  }

  convertCheckpoint(voltRate: number): number {
    const delta = this.score - this.lastCpScore;
    const volts = Math.floor((delta / BAL.checkpoint.scorePerVolt) * voltRate);
    this.lastCpScore = this.score;
    this.sessionVolts += volts;
    return volts;
  }

  pendingVolts(voltRate: number): number {
    const delta = this.score - this.lastCpScore;
    return this.sessionVolts + Math.floor((delta / BAL.checkpoint.scorePerVolt) * voltRate);
  }

  bank(): number {
    const v = this.sessionVolts;
    this.sessionVolts = 0;
    return v;
  }

  burn(): number {
    const v = this.sessionVolts;
    this.sessionVolts = 0;
    return v;
  }
}
