import { BAL } from '../core/balance';

export type UpgradeId = 'handling' | 'nitro' | 'shield' | 'slipstream' | 'contracts';

export const UPGRADES: { id: UpgradeId; name: string; desc: string }[] = [
  { id: 'handling', name: 'УПРАВЛЕНИЕ', desc: 'скорость и плавность смещения' },
  { id: 'nitro', name: 'НИТРО-БАК', desc: 'длительность буста' },
  { id: 'shield', name: 'ЩИТ', desc: 'шанс стартовать со щитом' },
  { id: 'slipstream', name: 'СЛИПСТРИМ', desc: 'быстрее копится нитро за хвостом' },
  { id: 'contracts', name: 'КОНТРАКТЫ', desc: 'множитель вольтов' },
];

export function upgradeCost(id: UpgradeId, level: number): number {
  const base = BAL.upgrades[id].base;
  return Math.round((base * Math.pow(level + 1, 1.6)) / 10) * 10;
}

export interface Mods {
  steerSpeed: number;
  dragLerp: number;
  nitroDuration: number;
  chargeMul: number;
  shieldChance: number;
  voltMul: number;
}

export function computeMods(up: Record<UpgradeId, number>): Mods {
  const U = BAL.upgrades;
  return {
    steerSpeed: BAL.steer.speed + U.handling.steerPerLvl * up.handling,
    dragLerp: BAL.steer.dragLerp + U.handling.dragPerLvl * up.handling,
    nitroDuration: BAL.nitro.duration + U.nitro.durPerLvl * up.nitro,
    chargeMul: 1 + U.slipstream.chargePerLvl * up.slipstream,
    shieldChance: U.shield.chancePerLvl * up.shield,
    voltMul: 1 + U.contracts.voltPerLvl * up.contracts,
  };
}

export const HUES = [185, 320, 280, 120, 45, 0];
export const TRAILS = ['нет', 'неон', 'двойной'];
