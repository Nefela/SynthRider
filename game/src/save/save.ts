export interface SaveData {
  v: 1;
  garageVolts: number;
  best: Record<string, number>;
  totalRuns: number;
  settings: { music: number; sfx: number; haptics: boolean; lang: 'ru' | 'en' };
}

export interface SaveBackend {
  load(): SaveData;
  save(d: SaveData): void;
}

export function defaultSave(): SaveData {
  return {
    v: 1,
    garageVolts: 0,
    best: {},
    totalRuns: 0,
    settings: { music: 0.8, sfx: 0.9, haptics: true, lang: 'ru' },
  };
}

export class LocalSave implements SaveBackend {
  private key = 'synthrider.save.v1';
  load(): SaveData {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return defaultSave();
      const d = JSON.parse(raw) as SaveData;
      if (d.v !== 1) return defaultSave();
      return { ...defaultSave(), ...d };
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
