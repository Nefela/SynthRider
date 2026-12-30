import { Rng } from '../core/rng';

export type PerkId =
  | 'magnet' | 'phantom' | 'adrenaline' | 'ironNerves' | 'wideView'
  | 'nightRacer' | 'rainCoat' | 'jammer' | 'insurance' | 'overclock'
  | 'phoenix' | 'luckyDice' | 'vikhry' | 'pitstop' | 'turboTank';

export const PERKS: Record<PerkId, { name: string; desc: string }> = {
  magnet: { name: 'МАГНИТ', desc: 'обгоны дают ×3 очков и качают комбо как близкий проезд' },
  phantom: { name: 'ФАНТОМ', desc: '1 раз за отрезок — проезд сквозь машину' },
  adrenaline: { name: 'АДРЕНАЛИН', desc: '1 раз за заезд — слоу-мо и неуязвимость при ударе' },
  ironNerves: { name: 'ЖЕЛЕЗНЫЕ НЕРВЫ', desc: 'комбо не сбрасывается при потере щита' },
  wideView: { name: 'ШИРОКИЙ ОБЗОР', desc: 'радар: маркеры дальнего трафика по полосам' },
  nightRacer: { name: 'НОЧНОЙ ГОНЩИК', desc: '×2 очков ночью' },
  rainCoat: { name: 'ДОЖДЕВИК', desc: 'нет скольжения в дождь и гололёд' },
  jammer: { name: 'ГЛУШИЛКА', desc: 'полиция отстаёт быстрее' },
  insurance: { name: 'СТРАХОВКА', desc: 'при аварии сохраняется 50% вольтов заезда' },
  overclock: { name: 'РАЗГОН', desc: 'скорость +10%, очки +25%' },
  phoenix: { name: 'ФЕНИКС', desc: '1 воскрешение за заезд' },
  luckyDice: { name: 'КУБИК УДАЧИ', desc: 'каждый чекпоинт: случайный перк + ×2 вольты этого чекпоинта' },
  vikhry: { name: 'ВИХРЬ', desc: 'близкий проезд засчитывается с большего расстояния' },
  pitstop: { name: 'ПИТ-СТОП', desc: 'щит восстанавливается на каждом чекпоинте' },
  turboTank: { name: 'ТУРБО-БАК', desc: '+50% к длительности нитро в этом заезде' },
};

export const PERK_IDS = Object.keys(PERKS) as PerkId[];

export function rollChoices(owned: ReadonlySet<PerkId>, rng: Rng, count: number): PerkId[] {
  const fresh = PERK_IDS.filter((p) => !owned.has(p));
  const pool = fresh.length >= count ? fresh : PERK_IDS;
  const out: PerkId[] = [];
  const bag = [...pool];
  while (out.length < count && bag.length > 0) {
    out.push(bag.splice(rng.int(bag.length), 1)[0]);
  }
  return out;
}
