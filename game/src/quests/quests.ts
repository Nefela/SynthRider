import { BAL } from '../core/balance';
import { Rng } from '../core/rng';
import type { QuestState, SaveData } from '../save/save';

export type Metric =
  | 'nearMissRun' | 'distanceRun' | 'scoreRun' | 'comboRun' | 'nitroRun' | 'cpRun'
  | 'nearMissTotal' | 'distanceTotal' | 'nitroTotal' | 'bankedTotal' | 'runsTotal';

interface Template {
  id: string;
  mode: 'run' | 'total';
  metric: Metric;
  text: (n: number) => string;
  target: (rng: Rng, runs: number) => number;
  reward: (n: number) => number;
}

const TEMPLATES: Template[] = [
  {
    id: 'nmRun', mode: 'run', metric: 'nearMissRun',
    text: (n) => `${n} near-miss за один заезд`,
    target: (rng, runs) => 5 + rng.int(6) + Math.min(10, Math.floor(runs / 3)),
    reward: (n) => n * 12,
  },
  {
    id: 'distRun', mode: 'run', metric: 'distanceRun',
    text: (n) => `проехать ${n} м за заезд`,
    target: (rng, runs) => (800 + rng.int(8) * 100) * (1 + Math.min(1, runs / 20)),
    reward: (n) => Math.round(n / 20),
  },
  {
    id: 'scoreRun', mode: 'run', metric: 'scoreRun',
    text: (n) => `заработать ${n} очков за заезд`,
    target: (rng, runs) => (1500 + rng.int(10) * 250) * (1 + Math.min(1, runs / 20)),
    reward: (n) => Math.round(n / 30),
  },
  {
    id: 'comboRun', mode: 'run', metric: 'comboRun',
    text: (n) => `набрать комбо ×${n} за заезд`,
    target: (rng) => [2, 3, 5][rng.int(3)],
    reward: (n) => n * 40,
  },
  {
    id: 'nitroRun', mode: 'run', metric: 'nitroRun',
    text: (n) => `проехать ${n} сек на нитро за заезд`,
    target: (rng) => 3 + rng.int(5),
    reward: (n) => n * 15,
  },
  {
    id: 'cpRun', mode: 'run', metric: 'cpRun',
    text: (n) => `дойти до чекпоинта №${n} и забрать вольты`,
    target: (rng) => 1 + rng.int(3),
    reward: (n) => n * 60,
  },
  {
    id: 'nmTotal', mode: 'total', metric: 'nearMissTotal',
    text: (n) => `${n} near-miss суммарно`,
    target: (rng, runs) => 20 + rng.int(20) + runs * 2,
    reward: (n) => n * 6,
  },
  {
    id: 'distTotal', mode: 'total', metric: 'distanceTotal',
    text: (n) => `проехать ${n} м суммарно`,
    target: (rng, runs) => 3000 + rng.int(5) * 500 + runs * 200,
    reward: (n) => Math.round(n / 40),
  },
  {
    id: 'nitroTotal', mode: 'total', metric: 'nitroTotal',
    text: (n) => `${n} сек на нитро суммарно`,
    target: (rng) => 15 + rng.int(15),
    reward: (n) => n * 8,
  },
  {
    id: 'bankedTotal', mode: 'total', metric: 'bankedTotal',
    text: (n) => `зачислить ${n} ⚡ в гараж суммарно`,
    target: (rng, runs) => 100 + rng.int(100) + runs * 20,
    reward: (n) => Math.round(n / 4),
  },
  {
    id: 'runsTotal', mode: 'total', metric: 'runsTotal',
    text: (n) => `совершить ${n} заездов`,
    target: (rng) => 3 + rng.int(5),
    reward: (n) => n * 25,
  },
];

export function generateQuest(rng: Rng, runs: number, exclude: string[]): QuestState {
  const pool = TEMPLATES.filter((t) => !exclude.includes(t.id));
  const tpl = pool[rng.int(pool.length)] ?? TEMPLATES[0];
  const target = Math.round(tpl.target(rng, runs));
  return { tpl: tpl.id, target, progress: 0, reward: tpl.reward(target), done: false };
}

export function fillQuests(save: SaveData, rng: Rng): void {
  while (save.quests.length < BAL.quests.slots) {
    save.quests.push(generateQuest(rng, save.totalRuns, save.quests.map((q) => q.tpl)));
  }
}

export function rerollCost(count: number): number {
  return BAL.quests.rerollBase * Math.pow(2, count);
}

export function rerollQuest(save: SaveData, slot: number, rng: Rng): boolean {
  const cost = rerollCost(save.rerolls.counts[slot] ?? 0);
  if (save.garageVolts < cost) return false;
  save.garageVolts -= cost;
  save.rerolls.counts[slot] = (save.rerolls.counts[slot] ?? 0) + 1;
  save.quests[slot] = generateQuest(rng, save.totalRuns, save.quests.map((q) => q.tpl));
  return true;
}

export interface RunMetrics {
  nearMissRun: number; distanceRun: number; scoreRun: number; comboRun: number;
  nitroRun: number; cpRun: number; banked: number; won: boolean;
}

export function applyRun(save: SaveData, m: RunMetrics): { completed: QuestState[]; gained: number } {
  const totals: Record<Metric, number> = {
    nearMissRun: m.nearMissRun, distanceRun: m.distanceRun, scoreRun: m.scoreRun,
    comboRun: m.comboRun, nitroRun: m.nitroRun, cpRun: m.won ? m.cpRun : 0,
    nearMissTotal: m.nearMissRun, distanceTotal: m.distanceRun,
    nitroTotal: m.nitroRun, bankedTotal: m.banked, runsTotal: 1,
  };
  const completed: QuestState[] = [];
  let gained = 0;
  for (const q of save.quests) {
    if (q.done) continue;
    const tpl = TEMPLATES.find((t) => t.id === q.tpl);
    if (!tpl) continue;
    const v = totals[tpl.metric];
    q.progress = tpl.mode === 'run' ? Math.max(q.progress, v) : q.progress + v;
    if (q.progress >= q.target) {
      q.done = true;
      gained += q.reward;
      completed.push(q);
    }
  }
  save.garageVolts += gained;
  save.stats.banked += m.banked;
  return { completed, gained };
}

export function questText(q: QuestState): string {
  const tpl = TEMPLATES.find((t) => t.id === q.tpl);
  return tpl ? tpl.text(q.target) : q.tpl;
}

export function refillDone(save: SaveData, rng: Rng): void {
  for (let i = 0; i < save.quests.length; i++) {
    if (save.quests[i].done) {
      save.quests[i] = generateQuest(rng, save.totalRuns, save.quests.map((q) => q.tpl));
    }
  }
}
