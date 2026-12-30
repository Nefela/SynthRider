import { BAL, VERSION } from '../core/balance';
import type { Game } from '../core/game';
import { STR } from '../i18n/strings';
import { HUES, TRAILS, UPGRADES, upgradeCost } from '../garage/garage';
import { PERKS } from '../perks/perks';
import { questText, rerollCost } from '../quests/quests';
import { today, type SaveData } from '../save/save';

const $ = (id: string): HTMLElement => document.getElementById(id)!;

const TUNE_ROWS: { key: string; label: string; min: number; max: number; step: number }[] = [
  { key: 'baseSpeed', label: 'Базовая скорость', min: 10, max: 40, step: 1 },
  { key: 'maxSpeed', label: 'Макс. скорость', min: 30, max: 70, step: 1 },
  { key: 'rampMul', label: 'Нарастание сложности ×', min: 0.3, max: 2.5, step: 0.1 },
  { key: 'densityMul', label: 'Плотность трафика ×', min: 0.3, max: 2.5, step: 0.1 },
  { key: 'nearMissGap', label: 'Порог near-miss (м)', min: 0.4, max: 2, step: 0.05 },
  { key: 'checkpointInterval', label: 'Чекпоинт каждые (с)', min: 20, max: 120, step: 5 },
  { key: 'scorePerVolt', label: 'Очков за 1 вольт', min: 30, max: 300, step: 10 },
  { key: 'nitroCharge', label: 'Скорость набора нитро', min: 0.05, max: 0.5, step: 0.01 },
  { key: 'nitroDuration', label: 'Длительность нитро (с)', min: 1, max: 8, step: 0.5 },
  { key: 'comboDecay', label: 'Затухание комбо (с)', min: 2, max: 15, step: 1 },
];

const EVENT_NAMES: Record<string, string> = {
  chase: '🚓 ПОГОНЯ — газуй!', rain: '🌧 ЛИВЕНЬ', fog: '🌫 ТУМАН', tunnel: '🚇 ТОННЕЛЬ',
  roadworks: '🚧 РЕМОНТ ДОРОГИ', convoy: '🚑 КОРТЕЖ — уступи', rival: '🏁 СОПЕРНИК — обгони!',
  golden: '✨ ЗОЛОТОЙ ЧАС ×2', wall: '🧱 КИРПИЧНАЯ СТЕНА',
};

export class UI {
  str = STR.ru;
  private screens = ['boot', 'menu', 'checkpoint', 'perk', 'results', 'pause', 'garage', 'quests', 'settings', 'daily', 'retro', 'help'];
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
    $('hud-speed').style.display = g.retro ? 'none' : '';
    $('hud-dist').style.display = g.retro ? 'none' : '';
    $('cpbar').style.display = g.retro ? 'none' : '';
    $('nitro-fill').style.width = `${Math.round(g.nitro * 100)}%`;
    $('btn-nitro').style.display = g.retro ? 'none' : '';
    $('btn-nitro').classList.toggle('active', g.nitroActive);
    $('btn-nitro').classList.toggle('ready', !g.nitroActive && g.nitro >= BAL.nitro.minManual && !g.retro);
    $('cpfill').style.width = `${Math.min(100, (g.cpTimer / BAL.checkpoint.interval) * 100)}%`;
    const ev = $('hud-event');
    const active = g.world.active;
    if (active && !g.retro) {
      ev.classList.remove('hidden');
      ev.textContent = EVENT_NAMES[active.id] ?? active.id;
    } else {
      ev.classList.add('hidden');
    }
  }

  setVersion(): void {
    $('boot-version').textContent = `v${VERSION}`;
    $('menu-version').textContent = `v${VERSION}`;
  }

  showSettings(save: SaveData): void {
    const t = save.settings.tuning;
    const rows = TUNE_ROWS.map((r) => {
      const val = (t as unknown as Record<string, number>)[r.key];
      return `<div class="set-row"><label>${r.label}</label>` +
        `<input type="range" data-tune="${r.key}" min="${r.min}" max="${r.max}" step="${r.step}" value="${val}">` +
        `<span class="set-val" data-val="${r.key}">${val}</span></div>`;
    }).join('');
    const vols =
      `<div class="set-row"><label>Музыка</label><input type="range" data-vol="music" min="0" max="1" step="0.05" value="${save.settings.music}"><span class="set-val" data-val="music">${save.settings.music}</span></div>` +
      `<div class="set-row"><label>Эффекты</label><input type="range" data-vol="sfx" min="0" max="1" step="0.05" value="${save.settings.sfx}"><span class="set-val" data-val="sfx">${save.settings.sfx}</span></div>` +
      `<div class="set-row"><label>Вибрация</label><button class="toggle${save.settings.haptics ? ' on' : ''}" data-set="haptics">${save.settings.haptics ? 'ВКЛ' : 'ВЫКЛ'}</button></div>`;
    $('settings-list').innerHTML = rows + vols;
    this.show('settings');
  }

  showRetro(save: SaveData): void {
    for (const b of document.querySelectorAll<HTMLButtonElement>('#retro-lanes .preset')) {
      b.classList.toggle('selected', Number(b.dataset.lanes) === (save.settings.retroLanes ?? 3));
    }
    this.show('retro');
  }

  showHelp(): void {
    const rows: [string, string][] = [
      ['🎮 Управление', 'Удерживай левый/правый край — плавное смещение. Свайп — вести машину. Кнопка NITRO — буст (копится за езду впритирку за машиной).'],
      ['⚡ Вольты и чекпоинт', 'Каждые ~60 сек чекпоинт: «Забрать и выйти» — вольты в гараж; «Ехать дальше» — перк, но все незачисленные вольты под риском. Авария — они сгорают.'],
      ['🚓 Погоня', 'Полиция сзади. Газуй (скорость выше базовой или нитро), чтобы оторваться: побег = бонус. Медленно едешь — догонит и оштрафует (−20% вольтов заезда).'],
      ['🚑 Кортеж — уступи', 'Колонна скорых в ОДНОЙ полосе. Перестройтесь в свободную полосу и пропустите их мимо себя без столкновения — бонус за уступ.'],
      ['🏁 Соперник', 'Золотая машина чуть быстрее вас. Обгоните её — крупный бонус.'],
      ['🌧 Ливень', 'Скользкая дорога: смещение вязнет, машину ведёт. Перк «Дождевик» отменяет скольжение.'],
      ['🌫 Туман', 'Видимость резко падает — смотрите на радар/полосы заранее.'],
      ['🚇 Тоннель', 'Темнота и глухой звук; свет фар. На выходе музыка снова открытая.'],
      ['🚧 Ремонт', 'Конусы перекрывают полосу — объезжайте по свободной.'],
      ['✨ Золотой час', '30 секунд двойных очков — жмите нитро и собирайте near-miss.'],
      ['🧱 Кирпичная стена', 'Ряд машин с одним просветом (оммаж Brick Game) — успейте в просвет.'],
      ['🕹 Ретро 1999', 'Отдельный режим: сетка квадратиков, 2 или 3 полосы, рывковое движение вниз на клетку. ДТП = квадратик врага попал на квадратик игрока. За стены выехать нельзя.'],
    ];
    $('help-list').innerHTML = rows
      .map(([t, d]) => `<div class="help-row"><b>${t}</b><small>${d}</small></div>`)
      .join('');
    this.show('help');
  }

  showDaily(save: SaveData): void {
    $('daily-info').innerHTML =
      `<div class="daily-card">` +
      `<p>📅 ${today()}</p>` +
      `<p>Одинаковый трафик и события у всех игроков дня (сид от даты).</p>` +
      `<p>Пресет: СТАНДАРТ · вольты <b class="good">×2</b></p>` +
      `<p>Рекорд дня: <b class="best">${save.daily.best}</b></p>` +
      `</div>`;
    this.show('daily');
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
