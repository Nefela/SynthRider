import { BAL } from '../core/balance';
import type { Game } from '../core/game';
import { STR } from '../i18n/strings';

const $ = (id: string): HTMLElement => document.getElementById(id)!;

export class UI {
  str = STR.ru;
  private screens = ['boot', 'menu', 'checkpoint', 'results', 'pause'];
  private hud = $('hud');

  show(id: string | null): void {
    for (const s of this.screens) $(s).classList.toggle('hidden', s !== id);
  }

  setHudVisible(v: boolean): void {
    this.hud.classList.toggle('hidden', !v);
  }

  updateHUD(g: Game): void {
    $('hud-score').textContent = String(Math.floor(g.economy.score));
    const combo = $('hud-combo');
    if (g.economy.comboMul > 1) {
      combo.classList.remove('hidden');
      combo.textContent = `×${g.economy.comboMul}`;
    } else {
      combo.classList.add('hidden');
    }
    const volts = $('hud-volts');
    volts.textContent = `⚡ ${g.economy.sessionVolts}`;
    volts.classList.toggle('risk', g.economy.sessionVolts > 0);
    $('hud-speed').textContent = this.str.kmh(g.speedKmh);
    $('hud-dist').textContent = this.str.meters(Math.floor(g.distance));
    $('nitro-fill').style.width = `${Math.round(g.nitro * 100)}%`;
    $('nitro-wrap').classList.toggle('active', g.nitroActive);
    $('cpfill').style.width = `${Math.min(100, (g.cpTimer / BAL.checkpoint.interval) * 100)}%`;
  }

  pulseCombo(): void {
    const el = $('hud-combo');
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  menuBalance(v: number): void {
    $('menu-balance').textContent = `⚡ ${v}`;
  }

  showCheckpoint(g: Game): void {
    $('cp-title').textContent = this.str.cpTitle(g.checkpointIdx + 1);
    $('cp-delta').textContent = this.str.cpDelta(g.lastCpVolts);
    $('cp-bank').textContent = this.str.cpBank(g.economy.sessionVolts);
    this.show('checkpoint');
  }

  showResults(g: Game): void {
    const r = g.result!;
    $('res-title').textContent = r.won ? this.str.bankedTitle : this.str.crashed;
    $('res-title').className = r.won ? 'good' : 'bad';
    const lines = [
      this.str.runStats(r.score, r.distance, r.checkpoints),
      r.won ? this.str.banked(r.banked) : this.str.burned(r.burned),
      this.str.balance(g.save.garageVolts),
      r.isBest ? `<b class="best">${this.str.best}</b>` : '',
    ];
    $('res-stats').innerHTML = lines.filter(Boolean).join('<br>');
    this.show('results');
  }
}
