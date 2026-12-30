import { BAL, type PresetId } from './core/balance';
import { Game } from './core/game';
import { Input } from './input/input';
import { Renderer } from './render/renderer';
import { Fx } from './render/fx';
import { UI } from './ui/ui';
import { AudioEngine } from './audio/engine';
import type { GenreId } from './audio/genres';
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { haptic, setHapticsEnabled } from './native/haptics';
import { rerollQuest } from './quests/quests';
import type { PerkId } from './perks/perks';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game();
const fx = new Fx();
const renderer = new Renderer(canvas);
const ui = new UI();
const audio = new AudioEngine();
const input = new Input(canvas, () => game.playerX, () => game.phase === 'running');

game.events = {
  nearMiss: () => {
    const p = renderer.playerScreen(game);
    fx.burst(p.x, p.y - 30, '#00f0ff', 12, 190);
    fx.shake(6);
    fx.doFlash('#00f0ff', 0.1);
    audio.nearMiss();
    haptic('nearMiss');
  },
  crash: () => {
    const p = renderer.playerScreen(game);
    fx.burst(p.x, p.y - 20, '#ff2975', 60, 430);
    fx.burst(p.x, p.y - 20, '#ffd319', 40, 330);
    fx.shake(24);
    fx.doFlash('#ff2975', 0.55);
    audio.crash();
    haptic('crash');
  },
  checkpoint: () => {
    fx.doFlash('#00f0ff', 0.22);
    ui.showCheckpoint(game);
    audio.checkpoint();
    haptic('checkpoint');
  },
  nitroStart: () => {
    fx.doFlash('#ffd319', 0.18);
    audio.nitro();
    haptic('nitro');
  },
  combo: () => ui.pulseCombo(),
  shieldBreak: () => {
    fx.doFlash('#00f0ff', 0.35);
    fx.shake(12);
    haptic('nitro');
  },
  phantom: () => fx.doFlash('#b967ff', 0.3),
  phoenix: () => {
    fx.doFlash('#ffd319', 0.5);
    fx.shake(16);
    haptic('crash');
  },
  adrenaline: () => {
    fx.doFlash('#ffffff', 0.4);
    fx.shake(10);
  },
};

const $ = (id: string): HTMLElement => document.getElementById(id)!;
let selectedPreset: PresetId = 'standard';

function enterMenu(): void {
  game.phase = 'menu';
  audio.engineStop();
  audio.setPaused(false);
  ui.menuBalance(game.save.garageVolts);
  ui.show('menu');
  ui.setHudVisible(false);
}

function startRun(p: PresetId, daily = false): void {
  game.startRun(p, daily);
  audio.engineStart();
  ui.show(null);
  ui.setHudVisible(true);
}

$('boot').addEventListener('pointerdown', () => {
  audio.unlock();
  audio.setVolumes(game.save.settings.music, game.save.settings.sfx);
  setHapticsEnabled(game.save.settings.haptics);
  if (Capacitor.isNativePlatform()) void StatusBar.hide();
  enterMenu();
});
for (const btn of document.querySelectorAll<HTMLButtonElement>('.preset')) {
  btn.addEventListener('click', () => {
    selectedPreset = btn.dataset.preset as PresetId;
    audio.click();
    for (const b of document.querySelectorAll('.preset')) b.classList.toggle('selected', b === btn);
  });
}
for (const btn of document.querySelectorAll<HTMLButtonElement>('.genre')) {
  btn.addEventListener('click', () => {
    audio.setGenre(btn.dataset.genre as GenreId);
    audio.click();
    for (const b of document.querySelectorAll('.genre')) {
      b.classList.toggle('selected', (b as HTMLElement).dataset.genre === btn.dataset.genre);
    }
  });
}
$('btn-start').addEventListener('click', () => startRun(selectedPreset));
$('btn-pause').addEventListener('click', () => {
  game.pause();
  audio.setPaused(true);
  ui.show('pause');
});
$('btn-resume').addEventListener('click', () => {
  game.resume();
  audio.setPaused(false);
  ui.show(null);
});
$('btn-quit').addEventListener('click', () => game.quit());
$('btn-bank').addEventListener('click', () => game.bankAndExit());
$('btn-continue').addEventListener('click', () => {
  game.continueRun();
  ui.show(null);
});
$('btn-retry').addEventListener('click', () => startRun(game.preset, game.isDaily));
$('btn-menu').addEventListener('click', () => enterMenu());
$('btn-garage').addEventListener('click', () => ui.showGarage(game.save));
$('btn-quests').addEventListener('click', () => ui.showQuests(game.save));
$('btn-daily').addEventListener('click', () => startRun('standard', true));
$('btn-garage-back').addEventListener('click', () => enterMenu());
$('btn-quests-back').addEventListener('click', () => enterMenu());

$('garage-upgrades').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.buy');
  if (!btn) return;
  const id = btn.dataset.up as keyof typeof game.save.upgrades;
  const cost = Number(btn.dataset.cost);
  if (game.save.garageVolts >= cost && game.save.upgrades[id] < BAL.upgrades.maxLevel) {
    game.save.garageVolts -= cost;
    game.save.upgrades[id]++;
    game.backend.save(game.save);
    audio.click();
    ui.showGarage(game.save);
  }
});
$('garage-cosmetics').addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const sw = t.closest<HTMLButtonElement>('.swatch');
  if (sw) {
    game.save.cosmetics.hue = Number(sw.dataset.hue);
    game.backend.save(game.save);
    ui.showGarage(game.save);
    return;
  }
  const tg = t.closest<HTMLButtonElement>('.toggle');
  if (tg) {
    const key = tg.dataset.cos as 'underglow' | 'trail' | 'retroSkin';
    if (key === 'trail') game.save.cosmetics.trail = (game.save.cosmetics.trail + 1) % 3;
    else game.save.cosmetics[key] = !game.save.cosmetics[key];
    game.backend.save(game.save);
    ui.showGarage(game.save);
  }
});
$('garage-cosmetics').addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'plate-input') {
    game.save.cosmetics.plate = t.value.toUpperCase().slice(0, 8);
    game.backend.save(game.save);
  }
});
$('quests-list').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.reroll');
  if (!btn) return;
  const slot = Number(btn.dataset.slot);
  if (rerollQuest(game.save, slot, game.rng)) {
    game.backend.save(game.save);
    audio.click();
  }
  ui.showQuests(game.save);
});
$('perk-cards').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.perk-card');
  if (!btn) return;
  game.pickPerk(btn.dataset.perk as PerkId);
  audio.click();
  ui.show(null);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'running') {
    game.pause();
    audio.setPaused(true);
    ui.show('pause');
  }
});
window.addEventListener('resize', () => renderer.resize());

const STEP = 1 / 120;
let acc = 0;
let last = performance.now();
let prevPhase = game.phase;
let hudTimer = 0;

function frame(now: number): void {
  const dtReal = Math.min(0.1, (now - last) / 1000);
  last = now;

  game.input.steer = input.state.steer;
  game.input.dragTarget = input.state.dragTarget;
  if (input.consumeNitro()) game.requestNitro();

  if (game.phase === 'running') {
    acc += dtReal * (game.slowmoT > 0 ? 0.35 : 1);
    let n = 0;
    while (acc >= STEP && n < 10 && game.phase === 'running') {
      game.update(STEP);
      acc -= STEP;
      n++;
    }
  } else {
    acc = 0;
    game.update(dtReal);
  }

  const speedNorm = Math.max(0, Math.min(1,
    (game.speed - BAL.speed.base) / (BAL.speed.max * BAL.nitro.speedMul - BAL.speed.base)));
  let inten = 0.12;
  if (game.phase === 'running') {
    inten = 0.15 + speedNorm * 0.5 + ((game.economy.comboMul - 1) / 7) * 0.35 + (game.nitroActive ? 0.25 : 0);
    audio.engineUpdate(speedNorm, game.nitroActive);
  } else if (game.phase === 'checkpoint' || game.phase === 'paused') {
    inten = 0.22;
  } else if (game.phase === 'crashing') {
    inten = 0.05;
  }
  audio.setIntensity(Math.min(1, inten));

  if (game.phase !== prevPhase) {
    if (game.phase === 'results') {
      audio.engineStop();
      ui.showResults(game);
      ui.setHudVisible(false);
    } else if (game.phase === 'menu') {
      enterMenu();
    } else if (game.phase === 'perk') {
      ui.showPerk(game);
    } else if (game.phase === 'running' && (prevPhase === 'checkpoint' || prevPhase === 'paused' || prevPhase === 'perk')) {
      ui.show(null);
      ui.setHudVisible(true);
    }
    prevPhase = game.phase;
  }

  const tiltTarget = Math.max(-0.035, Math.min(0.035, -game.steerV * 0.004));
  fx.tilt += (tiltTarget - fx.tilt) * Math.min(1, 8 * dtReal);
  fx.update(dtReal);
  renderer.render(game, fx);

  hudTimer += dtReal;
  if (hudTimer > 0.08 && (game.phase === 'running' || game.phase === 'checkpoint' || game.phase === 'crashing')) {
    hudTimer = 0;
    ui.updateHUD(game);
  }
  requestAnimationFrame(frame);
}

ui.show('boot');
requestAnimationFrame(frame);

declare global {
  interface Window {
    __game: {
      game: Game;
      fx: Fx;
      start: (p: PresetId) => void;
      forceCrash: () => void;
      forceCheckpoint: () => void;
    };
    __audio: AudioEngine;
  }
}
window.__game = {
  game,
  fx,
  start: startRun,
  forceCrash: () => game.crash(),
  forceCheckpoint: () => game.openCheckpoint(),
};
window.__audio = audio;
