import type { UpgradeId } from '../garage/garage';
import { defaultTuning, type Tuning } from '../core/balance';

export interface QuestState {
  tpl: string;
  target: number;
  progress: number;
  reward: number;
  done: boolean;
}

export interface GhostSample { d: number; x: number }
export interface GhostRun { preset: string; score: number; seed: number; samples: GhostSample[] }

export const EVENT_IDS = ['chase', 'rain', 'fog', 'tunnel', 'roadworks', 'convoy', 'rival', 'golden', 'wall', 'ice', 'wind'] as const;
export type EventId = typeof EVENT_IDS[number];

export function defaultEventsEnabled(): Record<string, boolean> {
  const r: Record<string, boolean> = {};
  for (const id of EVENT_IDS) r[id] = true;
  return r;
}

export interface SaveData {
  v: 2;
  garageVolts: number;
  best: Record<string, number>;
  totalRuns: number;
  settings: { music: number; sfx: number; engine: number; haptics: boolean; lang: 'ru' | 'en'; tuning: Tuning; retroLanes: number; controlMode: 'joystick' | 'taps'; eventsEnabled: Record<string, boolean>; musicGenre: string };
  upgrades: Record<UpgradeId, number>;
  cosmetics: { hue: number; underglow: boolean; trail: number; plate: string; retroSkin: boolean };
  quests: QuestState[];
  rerolls: { date: string; counts: number[] };
  daily: { date: string; best: number };
  stats: { nearMisses: number; distance: number; nitroTime: number; maxCombo: number; banked: number };
  ghost: GhostRun | null;
}

export interface SaveBackend {
  load(): SaveData;
  save(d: SaveData): void;
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function defaultSave(): SaveData {
  return {
    v: 2,
    garageVolts: 0,
    best: {},
    totalRuns: 0,
    settings: { music: 0.8, sfx: 0.9, engine: 0.7, haptics: true, lang: 'ru', tuning: defaultTuning(), retroLanes: 3, controlMode: 'joystick', eventsEnabled: defaultEventsEnabled(), musicGenre: 'synthwave' },
    upgrades: { handling: 0, nitro: 0, shield: 0, slipstream: 0, contracts: 0 },
    cosmetics: { hue: 185, underglow: true, trail: 1, plate: 'НЕОН', retroSkin: false },
    quests: [],
    rerolls: { date: today(), counts: [0, 0, 0] },
    daily: { date: today(), best: 0 },
    stats: { nearMisses: 0, distance: 0, nitroTime: 0, maxCombo: 0, banked: 0 },
    ghost: null,
  };
}

export class LocalSave implements SaveBackend {
  private key = 'synthrider.save.v1';
  load(): SaveData {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return defaultSave();
      const d = JSON.parse(raw) as Partial<Omit<SaveData, 'v'>> & { v?: number };
      const def = defaultSave();
      if (d.v !== 1 && d.v !== 2) return def;
      const merged: SaveData = {
        ...def,
        ...d,
        v: 2,
        upgrades: { ...def.upgrades, ...(d.upgrades ?? {}) },
        cosmetics: { ...def.cosmetics, ...(d.cosmetics ?? {}) },
        settings: { ...def.settings, ...(d.settings ?? {}), tuning: { ...def.settings.tuning, ...(d.settings?.tuning ?? {}) }, eventsEnabled: { ...def.settings.eventsEnabled, ...(d.settings?.eventsEnabled ?? {}) } },
        stats: { ...def.stats, ...(d.stats ?? {}) },
        quests: d.quests ?? [],
        rerolls: d.rerolls?.date === today() ? d.rerolls : def.rerolls,
        daily: d.daily?.date === today() ? d.daily : def.daily,
        ghost: d.ghost ?? null,
      };
      return merged;
    } catch {
      return defaultSave();
    }
  }
  save(d: SaveData): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(d));
    } catch {
      /* storage unavailable */
    }
  }
}
