import { BAL } from './balance';
import type { Game } from './game';

export function biomeOf(g: Game): 'palms' | 'pines' | 'desert' {
  if (g.atmosphere === 'night') return 'pines';
  if (g.atmosphere === 'day') return 'desert';
  return 'palms';
}

export function ghostXOf(g: Game): number | null {
  const s = g.ghostSamples;
  if (!s || s.length === 0) return null;
  const d = g.distance;
  if (d <= s[0].d) return s[0].x;
  for (let i = 1; i < s.length; i++) {
    if (s[i].d >= d) {
      const a = s[i - 1];
      const b = s[i];
      const t = (d - a.d) / Math.max(0.001, b.d - a.d);
      return a.x + (b.x - a.x) * t;
    }
  }
  return null;
}

export function voltRateOf(g: Game): number {
  const dailyMul = g.isDaily ? BAL.daily.voltMul : 1;
  return BAL.presets[g.preset].voltRate * g.mods.voltMul * dailyMul;
}
