import type { PresetId } from './core/balance';
import { Game } from './core/game';
import { Input } from './input/input';
import { Renderer } from './render/renderer';
import { Fx } from './render/fx';
import { UI } from './ui/ui';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game();
const fx = new Fx();
const renderer = new Renderer(canvas);
const ui = new UI();
const input = new Input(canvas, () => game.playerX, () => game.phase === 'running');

game.events = {
  nearMiss: () => {
    const p = renderer.playerScreen(game);
    fx.burst(p.x, p.y - 30, '#00f0ff', 12, 190);
    fx.shake(6);
    fx.doFlash('#00f0ff', 0.1);
  },
  crash: () => {
    const p = renderer.playerScreen(game);
    fx.burst(p.x, p.y - 20, '#ff2975', 60, 430);
    fx.burst(p.x, p.y - 20, '#ffd319', 40, 330);
    fx.shake(24);
    fx.doFlash('#ff2975', 0.55);
  },
  checkpoint: () => {
    fx.doFlash('#00f0ff', 0.22);
    ui.showCheckpoint(game);
  },
  nitroStart: () => fx.doFlash('#ffd319', 0.18),
  combo: () => ui.pulseCombo(),
};

const $ = (id: string): HTMLElement => document.getElementById(id)!;
let selectedPreset: PresetId = 'standard';

function enterMenu(): void {
  game.phase = 'menu';
  ui.menuBalance(game.save.garageVolts);
  ui.show('menu');
  ui.setHudVisible(false);
}

function startRun(p: PresetId): void {
  game.startRun(p);
  ui.show(null);
  ui.setHudVisible(true);
}

$('boot').addEventListener('pointerdown', () => enterMenu());
for (const btn of document.querySelectorAll<HTMLButtonElement>('.preset')) {
  btn.addEventListener('click', () => {
    selectedPreset = btn.dataset.preset as PresetId;
    for (const b of document.querySelectorAll('.preset')) b.classList.toggle('selected', b === btn);
  });
}
$('btn-start').addEventListener('click', () => startRun(selectedPreset));
$('btn-pause').addEventListener('click', () => {
  game.pause();
  ui.show('pause');
});
$('btn-resume').addEventListener('click', () => {
  game.resume();
  ui.show(null);
});
$('btn-quit').addEventListener('click', () => game.quit());
$('btn-bank').addEventListener('click', () => game.bankAndExit());
$('btn-continue').addEventListener('click', () => {
  game.continueRun();
  ui.show(null);
});
$('btn-retry').addEventListener('click', () => startRun(game.preset));
$('btn-menu').addEventListener('click', () => enterMenu());

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.phase === 'running') {
    game.pause();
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
    acc += dtReal;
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

  if (game.phase !== prevPhase) {
    if (game.phase === 'results') {
      ui.showResults(game);
      ui.setHudVisible(false);
    } else if (game.phase === 'menu') {
      enterMenu();
    } else if (game.phase === 'running' && (prevPhase === 'checkpoint' || prevPhase === 'paused')) {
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
  }
}
window.__game = {
  game,
  fx,
  start: startRun,
  forceCrash: () => game.crash(),
  forceCheckpoint: () => game.openCheckpoint(),
};
