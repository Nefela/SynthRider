export const VERSION = '0.3.0';

export const BAL = {
  lanes: 3,
  laneWidth: 3.2,
  roadHalf: 4.8,
  player: { width: 1.9, length: 4.2 },
  speed: { base: 22, max: 48, accel: 9, decel: 16, brakeMul: 0.45 },
  steer: { speed: 7.5, dragLerp: 14, worldPerScreen: 13 },
  nitro: {
    chargeRate: 0.16,
    draftRange: [5, 22],
    draftDx: 1.35,
    duration: 3,
    speedMul: 1.45,
    scoreMul: 3,
    minManual: 0.25,
  },
  nearMiss: { gap: 0.95, score: 100, slowmo: 0.12 },
  overtake: { score: 15 },
  combo: { tiers: [0, 3, 6, 10, 15], muls: [1, 2, 3, 5, 8], decayTime: 6, decayStep: 3 },
  checkpoint: { interval: 60, scorePerVolt: 100 },
  presets: {
    chill: { ramp: 0.03, voltRate: 0.7, density: 0.55, label: 'ЧИЛЛ' },
    standard: { ramp: 0.06, voltRate: 1.0, density: 1.0, label: 'СТАНДАРТ' },
    hardcore: { ramp: 0.16, voltRate: 1.5, density: 1.8, label: 'ХАРДКОР' },
  },
  traffic: {
    spawnZ: 130,
    fogSpawnZ: 70,
    removeZ: -25,
    speeds: [12, 19],
    truckSpeed: [12, 14],
    emergencySpeed: [24, 26],
    brickSpeed: 10,
    waveGapBase: 34,
    waveGapSpeed: 0.25,
    wallChance: 0.05,
    changerWindow: [45, 95],
    changerRate: 2.6,
  },
  collision: { lengthFactor: 0.62, widthFactor: 0.9 },
  pacing: {
    primeZ: [35, 70, 110],
    startDensity: 0.45,
    rampTime: 60,
    cpBoost: 0.15,
    maxBoost: 0.6,
    cpSpeedStep: 1.2,
    userRamp: 1,
    userDensity: 1,
  },
  camera: { height: 4.5, depth: 0.84, behind: 7, drawDist: 260, horizon: 0.4 },
  crash: { slowmo: 0.3, duration: 1.4 },
  upgrades: {
    maxLevel: 5,
    handling: { base: 120, steerPerLvl: 0.9, dragPerLvl: 2 },
    nitro: { base: 150, durPerLvl: 0.5 },
    shield: { base: 200, chancePerLvl: 0.12 },
    slipstream: { base: 130, chargePerLvl: 0.2 },
    contracts: { base: 180, voltPerLvl: 0.12 },
  },
  perks: { choiceCount: 3 },
  quests: { slots: 3, rerollBase: 50 },
  music: { sectionBars: 8, progressionBars: 16, keyChangeBars: 32 },
  daily: { voltMul: 2, difficultyMul: 1.35 },
  events: { firstDelay: 25, minGap: 22, maxGap: 40 },
};

export type PresetId = keyof typeof BAL.presets;

export interface Tuning {
  baseSpeed: number;
  maxSpeed: number;
  rampMul: number;
  densityMul: number;
  nearMissGap: number;
  checkpointInterval: number;
  scorePerVolt: number;
  nitroCharge: number;
  nitroDuration: number;
  comboDecay: number;
  eventRateMul: number;
  eventStrengthMul: number;
  retroScoreStep: number;
  retroSpeedGain: number;
  retroWallGain: number;
}

export function defaultTuning(): Tuning {
  return {
    baseSpeed: 22,
    maxSpeed: 48,
    rampMul: 1,
    densityMul: 1,
    nearMissGap: 0.95,
    checkpointInterval: 60,
    scorePerVolt: 100,
    nitroCharge: 0.16,
    nitroDuration: 3,
    comboDecay: 6,
    eventRateMul: 1,
    eventStrengthMul: 1,
    retroScoreStep: 100,
    retroSpeedGain: 0.05,
    retroWallGain: 0.02,
  };
}

export function applyTuning(t: Tuning): void {
  BAL.speed.base = t.baseSpeed;
  BAL.speed.max = t.maxSpeed;
  BAL.nearMiss.gap = t.nearMissGap;
  BAL.checkpoint.interval = t.checkpointInterval;
  BAL.checkpoint.scorePerVolt = t.scorePerVolt;
  BAL.nitro.chargeRate = t.nitroCharge;
  BAL.nitro.duration = t.nitroDuration;
  BAL.combo.decayTime = t.comboDecay;
  BAL.pacing.userRamp = t.rampMul;
  BAL.pacing.userDensity = t.densityMul;
}
