import { BAL } from '../core/balance';
import type { Game } from '../core/game';
import { STR } from '../i18n/strings';
import { HUES, TRAILS, UPGRADES, upgradeCost } from '../garage/garage';
import { PERKS } from '../perks/perks';
import { questText, rerollCost } from '../quests/quests';
import type { SaveData } from '../save/save';

const $ = (id: string): HTMLElement => document.getElementById(id)!;

export class UI {
  str = STR.ru;
  private screens = ['boot', 'menu', 'checkpoint', 'perk', 'results', 'pause', 'garage', 'quests'];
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

  showPerk(g: Game): void {
    $('perk-cards').innerHTML = g.perkChoices
      .map(
        (id) =>
          `<button class="perk-card" data-perk="${id}"><b>${PERKS[id].name}</b><small>${PERKS[id].desc}</small></button>`,
      )
      .join('');
    this.show('perk');
  }

  showGarage(save: SaveData): void {
    $('garage-balance').textContent = `⚡ ${save.garageVolts}`;
    const max = BAL.upgrades.maxLevel;
    $('garage-upgrades').innerHTML = UPGRADES.map((u) => {
      const lvl = save.upgrades[u.id];
      const pips = '●'.repeat(lvl) + '○'.repeat(max - lvl);
      const buy =
        lvl >= max
          ? '<span class="maxed">MAX</span>'
          : `<button class="buy" data-up="${u.id}" data-cost="${upgradeCost(u.id, lvl)}">${upgradeCost(u.id, lvl)} ⚡</button>`;
      return `<div class="up-row"><div class="up-info"><b>${u.name}</b> <span class="pips">${pips}</span><small>${u.desc}</small></div>${buy}</div>`;
    }).join('');
    const c = save.cosmetics;
    $('garage-cosmetics').innerHTML =
      `<div class="cos-row"><span>ЦВЕТ КУЗОВА</span><div class="swatches">${HUES.map(
        (h) => `<button class="swatch${h === c.hue ? ' selected' : ''}" data-hue="${h}" style="background:hsl(${h},100%,55%)"></button>`,
      ).join('')}</div></div>` +
      `<div class="cos-row"><span>ПОДСВЕТКА ДНИЩА</span><button class="toggle${c.underglow ? ' on' : ''}" data-cos="underglow">${c.underglow ? 'ВКЛ' : 'ВЫКЛ'}</button></div>` +
      `<div class="cos-row"><span>СЛЕДЫ КОЛЁС</span><button class="toggle" data-cos="trail">${TRAILS[c.trail]}</button></div>` +
      `<div class="cos-row"><span>НОМЕРНОЙ ЗНАК</span><input id="plate-input" maxlength="8" value="${c.plate}"></div>` +
      `<div class="cos-row"><span>РЕТРО-СКИН</span><button class="toggle${c.retroSkin ? ' on' : ''}" data-cos="retroSkin">${c.retroSkin ? 'ВКЛ' : 'ВЫКЛ'}</button></div>`;
    this.show('garage');
  }

  showQuests(save: SaveData): void {
    $('quests-list').innerHTML = save.quests
      .map((q, i) => {
        const pct = Math.min(100, (q.progress / q.target) * 100);
        const cost = rerollCost(save.rerolls.counts[i] ?? 0);
        return (
          `<div class="quest${q.done ? ' done' : ''}"><div class="q-text">${questText(q)}</div>` +
          `<div class="q-bar"><div style="width:${pct}%"></div></div>` +
          `<div class="q-foot"><span>${Math.min(q.progress, q.target)}/${q.target} · награда ${q.reward} ⚡</span>` +
          `<button class="reroll" data-slot="${i}">↻ ${cost} ⚡</button></div></div>`
        );
      })
      .join('');
    this.show('quests');
  }

  showResults(g: Game): void {
    const r = g.result!;
    $('res-title').textContent = r.won ? this.str.bankedTitle : this.str.crashed;
    $('res-title').className = r.won ? 'good' : 'bad';
    const lines = [
      this.str.runStats(r.score, r.distance, r.checkpoints),
      r.won ? this.str.banked(r.banked) : this.str.burned(r.burned),
      r.banked > 0 && !r.won ? this.str.banked(r.banked) : '',
      this.str.balance(g.save.garageVolts),
      g.questFlash ? `задания выполнено: ${g.questFlash.completed} · <b class="good">+${g.questFlash.gained} ⚡</b>` : '',
      r.isBest ? `<b class="best">${this.str.best}</b>` : '',
    ];
    $('res-stats').innerHTML = lines.filter(Boolean).join('<br>');
    this.show('results');
  }
}
