import { EVENT_IDS, type SaveData } from '../save/save';

export const TUNE_ROWS: { key: string; label: string; min: number; max: number; step: number }[] = [
  { key: 'baseSpeed', label: 'Базовая скорость', min: 10, max: 40, step: 1 },
  { key: 'maxSpeed', label: 'Макс. скорость', min: 30, max: 70, step: 1 },
  { key: 'rampMul', label: 'Нарастание сложности ×', min: 0.3, max: 2.5, step: 0.1 },
  { key: 'densityMul', label: 'Плотность трафика ×', min: 0.3, max: 2.5, step: 0.1 },
  { key: 'nearMissGap', label: 'Близкий проезд (м)', min: 0.4, max: 2, step: 0.05 },
  { key: 'checkpointInterval', label: 'Чекпоинт каждые (с)', min: 20, max: 120, step: 5 },
  { key: 'scorePerVolt', label: 'Очков за 1 вольт', min: 30, max: 300, step: 10 },
  { key: 'nitroCharge', label: 'Скорость набора нитро', min: 0.05, max: 0.5, step: 0.01 },
  { key: 'nitroDuration', label: 'Длительность нитро (с)', min: 1, max: 8, step: 0.5 },
  { key: 'comboDecay', label: 'Затухание комбо (с)', min: 2, max: 15, step: 1 },
];

export const RETRO_ROWS: { key: string; label: string; min: number; max: number; step: number }[] = [
  { key: 'retroScoreStep', label: 'Шаг очков для ускорения', min: 20, max: 500, step: 10 },
  { key: 'retroSpeedGain', label: 'Прирост скорости машин / шаг', min: 0, max: 0.2, step: 0.01 },
  { key: 'retroWallGain', label: 'Прирост скорости ограждения / шаг', min: 0, max: 0.2, step: 0.01 },
];

export const EVENT_NAMES: Record<string, string> = {
  chase: '🚓 ПОГОНЯ — газуй!', rain: '🌧 ЛИВЕНЬ', fog: '🌫 ТУМАН', tunnel: '🚇 ТОННЕЛЬ',
  roadworks: '🚧 РЕМОНТ ДОРОГИ', convoy: '🚑 КОРТЕЖ — уступи', rival: '🏁 СОПЕРНИК — обгони!',
  golden: '✨ ЗОЛОТОЙ ЧАС ×2', wall: '🧱 КИРПИЧНАЯ СТЕНА', ice: '🧊 ГОЛОЛЁД', wind: '💨 БОКОВОЙ ВЕТЕР',
};

const EVENT_LABEL: Record<string, string> = {
  chase: 'Погоня', rain: 'Ливень', fog: 'Туман', tunnel: 'Тоннель', roadworks: 'Ремонт дороги',
  convoy: 'Кортеж', rival: 'Соперник', golden: 'Золотой час', wall: 'Кирпичная стена', ice: 'Гололёд', wind: 'Боковой ветер',
};

export function buildSettingsHTML(save: SaveData, tips: Record<string, string>): string {
  const t = save.settings.tuning;
  const tip = (key: string): string => `<button class="tip-btn" data-tip="${key}" aria-label="подсказка">?</button>`;
  const tipRow = (key: string): string => `<div class="tip-text hidden" data-tiptext="${key}">${tips[key] ?? ''}</div>`;
  const rows = TUNE_ROWS.map((r) => {
    const val = (t as unknown as Record<string, number>)[r.key];
    return `<div class="set-row"><label>${r.label} ${tip(r.key)}</label>` +
      `<input type="range" data-tune="${r.key}" min="${r.min}" max="${r.max}" step="${r.step}" value="${val}">` +
      `<span class="set-val" data-val="${r.key}">${val}</span></div>` + tipRow(r.key);
  }).join('');
  const s = save.settings;
  const extra =
    `<div class="set-row"><label>Музыка ${tip('music')}</label><input type="range" data-vol="music" min="0" max="1" step="0.05" value="${s.music}"><span class="set-val" data-val="music">${s.music}</span></div>` + tipRow('music') +
    `<div class="set-row"><label>Эффекты ${tip('sfx')}</label><input type="range" data-vol="sfx" min="0" max="1" step="0.05" value="${s.sfx}"><span class="set-val" data-val="sfx">${s.sfx}</span></div>` + tipRow('sfx') +
    `<div class="set-row"><label>Двигатель ${tip('engine')}</label><input type="range" data-vol="engine" min="0" max="1" step="0.05" value="${s.engine}"><span class="set-val" data-val="engine">${s.engine}</span></div>` + tipRow('engine') +
    `<div class="set-row"><label>Управление ${tip('controlMode')}</label><button class="toggle" data-set="controlMode">${s.controlMode === 'joystick' ? 'ДЖОЙСТИК' : 'ТАПЫ'}</button></div>` + tipRow('controlMode') +
    `<div class="set-row"><label>Вибрация ${tip('haptics')}</label><button class="toggle${s.haptics ? ' on' : ''}" data-set="haptics">${s.haptics ? 'ВКЛ' : 'ВЫКЛ'}</button></div>` + tipRow('haptics');
  const slider = (key: 'eventRateMul' | 'eventStrengthMul', label: string): string =>
    `<div class="set-row"><label>${label}</label>` +
    `<input type="range" data-tune="${key}" min="0.3" max="2.5" step="0.1" value="${t[key]}">` +
    `<span class="set-val" data-val="${key}">${t[key]}</span></div>`;
  const toggles = EVENT_IDS.map((id) =>
    `<div class="cos-row"><span>${EVENT_LABEL[id] ?? id}</span>` +
    `<button class="toggle${s.eventsEnabled[id] !== false ? ' on' : ''}" data-event="${id}">${s.eventsEnabled[id] !== false ? 'ВКЛ' : 'ВЫКЛ'}</button></div>`,
  ).join('');
  const retroRows = RETRO_ROWS.map((r) => {
    const val = (t as unknown as Record<string, number>)[r.key];
    return `<div class="set-row"><label>${r.label} ${tip(r.key)}</label>` +
      `<input type="range" data-tune="${r.key}" min="${r.min}" max="${r.max}" step="${r.step}" value="${val}">` +
      `<span class="set-val" data-val="${r.key}">${val}</span></div>` + tipRow(r.key);
  }).join('');
  const retroLanes =
    `<div class="set-row"><label>Полосы ${tip('retroLanes')}</label>` +
    `<button class="toggle" data-set="retroLanes">${s.retroLanes ?? 3}</button></div>` + tipRow('retroLanes');
  return rows + extra + `<h3 class="screen-sub">СОБЫТИЯ</h3>` +
    slider('eventRateMul', 'Частота событий ×') + slider('eventStrengthMul', 'Сила влияния ×') + toggles +
    `<h3 class="screen-sub">РЕТРО 1999</h3>` + retroRows + retroLanes;
}
