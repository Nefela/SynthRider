import { BAL, type PresetId } from './core/balance';
import { Game } from './core/game';
import { Input } from './input/input';
import { Renderer } from './render/renderer';
import { Fx } from './render/fx';
import { UI } from './ui/ui';
import { wireMetaHandlers } from './ui/wire';
import { AudioEngine } from './audio/engine';
import type { GenreId } from './audio/genres';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { haptic, setHapticsEnabled } from './native/haptics';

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
  eventStart: (id) => {
    audio.eventStinger(id);
    if (id === 'chase') audio.sirenStart();
    fx.doFlash(id === 'golden' ? '#ffd319' : '#b967ff', 0.2);
    haptic('nitro');
  },
  eventEnd: (id) => {
    if (id === 'chase') audio.sirenStop();
  },
  chaseCaught: () => {
    fx.doFlash('#ff2975', 0.4);
    fx.shake(14);
    audio.crash();
    haptic('crash');
  },
  chaseEscaped: () => {
    fx.doFlash('#05ffa1', 0.3);
    audio.checkpoint();
  },
  rivalPassed: () => {
    fx.doFlash('#ffd319', 0.35);
    audio.checkpoint();
  },
};

const $ = (id: string): HTMLElement => document.getElementById(id)!;
let selectedPreset: PresetId = 'standard';

function enterMenu(): void {
  game.phase = 'menu';
  audio.engineStop();
  audio.sirenStop();
  audio.setRetro(false);
  audio.setPaused(false);
  input.mode = game.save.settings.controlMode;
  $('retro-hint').classList.add('hidden');
  syncGenre();
  ui.menuBalance(game.save.garageVolts);
  ui.show('menu');
  ui.setHudVisible(false);
}

function startRun(p: PresetId, daily = false, retro = false, ghost = false): void {
  game.startRun(p, daily, retro, ghost);
  audio.setRetro(retro);
  audio.engineStart();
  input.mode = retro ? 'taps' : game.save.settings.controlMode;
  const hint = $('retro-hint');
  if (retro) {
    hint.classList.remove('hidden');
    window.setTimeout(() => hint.classList.add('hidden'), 4000);
  } else {
    hint.classList.add('hidden');
  }
  ui.show(null);
  ui.setHudVisible(true);
}

function backgroundPause(): void {
  audio.setPaused(true);
  audio.sirenStop();
  if (game.phase === 'running') {
    game.pause();
    ui.show('pause');
  }
}

$('boot').addEventListener('pointerdown', () => {
  audio.unlock();
  audio.setVolumes(game.save.settings.music, game.save.settings.sfx, game.save.settings.engine);
  audio.setGenre(game.save.settings.musicGenre as GenreId);
  syncGenre();
  input.mode = game.save.settings.controlMode;
  setHapticsEnabled(game.save.settings.haptics);
  if (Capacitor.isNativePlatform()) void StatusBar.hide();
  enterMenu();
});

if (Capacitor.isNativePlatform()) {
  void App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) backgroundPause();
    else if (game.phase !== 'paused') audio.setPaused(false);
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) backgroundPause();
  else if (game.phase !== 'paused') audio.setPaused(false);
});

for (const btn of document.querySelectorAll<HTMLButtonElement>('.preset')) {
  btn.addEventListener('click', () => {
    selectedPreset = btn.dataset.preset as PresetId;
    audio.click();
    for (const b of document.querySelectorAll('.preset')) b.classList.toggle('selected', b === btn);
  });
}
const genreSelects = [
  document.getElementById('genre-select') as HTMLSelectElement,
  document.getElementById('genre-select-pause') as HTMLSelectElement,
];
function syncGenre(): void {
  for (const s of genreSelects) s.value = audio.genre;
}
for (const sel of genreSelects) {
  sel.addEventListener('change', () => {
    const id = sel.value as GenreId;
    audio.setGenre(id);
    game.save.settings.musicGenre = id;
    game.backend.save(game.save);
    audio.click();
    syncGenre();
  });
}
$('btn-start').addEventListener('click', () => startRun(selectedPreset));
$('btn-nitro').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  game.requestNitro();
});
const brakeOn = (e: Event): void => {
  e.stopPropagation();
  input.state.brake = true;
};
const brakeOff = (): void => {
  input.state.brake = false;
};
$('btn-brake').addEventListener('pointerdown', brakeOn);
$('btn-brake').addEventListener('pointerup', brakeOff);
$('btn-brake').addEventListener('pointercancel', brakeOff);
$('btn-brake').addEventListener('pointerleave', brakeOff);
$('btn-pause').addEventListener('click', () => {
  game.pause();
  audio.setPaused(true);
  syncGenre();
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
$('btn-retry').addEventListener('click', () => startRun(game.preset, game.isDaily, game.retro));
$('btn-menu').addEventListener('click', () => enterMenu());
$('btn-garage').addEventListener('click', () => ui.showGarage(game.save));
$('btn-quests').addEventListener('click', () => ui.showQuests(game.save));
$('btn-daily').addEventListener('click', () => ui.showDaily(game.save));
$('btn-daily-start').addEventListener('click', () => startRun('standard', true));
$('btn-daily-back').addEventListener('click', () => enterMenu());
$('btn-retro').addEventListener('click', () => ui.showRetro(game.save));
$('btn-ghost').addEventListener('click', () => {
  if (game.save.ghost) startRun(game.save.ghost.preset as PresetId, false, false, true);
  else startRun(selectedPreset);
});
$('btn-retro-start').addEventListener('click', () => startRun('standard', false, true));
$('btn-retro-back').addEventListener('click', () => enterMenu());
$('btn-help').addEventListener('click', () => ui.showHelp());
$('btn-help-back').addEventListener('click', () => enterMenu());
$('btn-settings').addEventListener('click', () => ui.showSettings(game.save));
$('btn-settings-back').addEventListener('click', () => enterMenu());
$('btn-garage-back').addEventListener('click', () => enterMenu());
$('btn-quests-back').addEventListener('click', () => enterMenu());

wireMetaHandlers({ game, ui, audio, input });

window.addEventListener('resize', () => renderer.resize());

const STEP = 1 / 120;
let acc = 0;
let last = performance.now();
let prevPhase = game.phase;
let hudTimer = 0;

function frame(now: number): void {
  const dtReal = Math.min(0.1, (now - last) / 1000);
  last = now;

  game.input.axis = input.state.axis;
  game.braking = input.state.brake && !game.retro;
  if (game.retro && input.state.axis !== 0) $('retro-hint').classList.add('hidden');
  if (input.consumeNitro()) game.requestNitro();
  const joy = $('joystick');
  if (input.state.joyActive) {
    const R = input.radius;
    joy.classList.remove('hidden');
    joy.style.left = `${input.state.anchorX - R}px`;
    joy.style.top = `${input.state.anchorY - R}px`;
    joy.style.width = `${R * 2}px`;
    joy.style.height = `${R * 2}px`;
    const dot = $('joystick-dot');
    dot.style.left = `${R + (input.state.curX - input.state.anchorX) - 14}px`;
    dot.style.top = `${R + (input.state.curY - input.state.anchorY) - 14}px`;
  } else {
    joy.classList.add('hidden');
  }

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

  audio.setMuffle(game.world.muffle);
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
      audio.sirenStop();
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

ui.setVersion();
ui.show('boot');
requestAnimationFrame(frame);

declare global {
  interface Window {
    __game: {
      game: Game;
      fx: Fx;
      input: Input;
      start: (p: PresetId, daily?: boolean, retro?: boolean, ghost?: boolean) => void;
      forceCrash: () => void;
      forceCheckpoint: () => void;
    };
    __audio: AudioEngine;
  }
}
window.__game = {
  game,
  fx,
  input,
  start: startRun,
  forceCrash: () => game.crash(),
  forceCheckpoint: () => game.openCheckpoint(),
};
window.__audio = audio;
