export type CarType = 'sedan' | 'truck' | 'changer' | 'emergency' | 'brick' | 'cone' | 'rival';

export interface TrafficCar {
  id: number;
  type: CarType;
  lane: number;
  x: number;
  z: number;
  speed: number;
  w: number;
  l: number;
  targetX: number;
  changed: boolean;
  blink: number;
  passed: boolean;
  hue: number;
}

export type Phase = 'boot' | 'menu' | 'running' | 'checkpoint' | 'perk' | 'crashing' | 'results' | 'paused';

export interface RunResult {
  score: number;
  distance: number;
  checkpoints: number;
  banked: number;
  burned: number;
  isBest: boolean;
  preset: string;
  won: boolean;
}

export interface GameEvents {
  nearMiss: (screenHint: number) => void;
  overtake: () => void;
  crash: () => void;
  checkpoint: () => void;
  nitroStart: () => void;
  nitroEnd: () => void;
  combo: (mul: number) => void;
  shieldBreak: () => void;
  phantom: () => void;
  phoenix: () => void;
  adrenaline: () => void;
  eventStart: (id: string) => void;
  eventEnd: (id: string) => void;
  chaseCaught: () => void;
  chaseEscaped: () => void;
  rivalPassed: () => void;
}

export interface TrafficEvents {
  crashed: boolean;
  nearMisses: number;
  overtakes: number;
  drafting: boolean;
}
