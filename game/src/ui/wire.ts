import { BAL, defaultTuning } from '../core/balance';
import { defaultEventsEnabled } from '../save/save';
import type { Game } from '../core/game';
import type { UI } from './ui';
import type { AudioEngine } from '../audio/engine';
import type { Input } from '../input/input';
import { rerollQuest } from '../quests/quests';
import type { PerkId } from '../perks/perks';
import { setHapticsEnabled } from '../native/haptics';

const $ = (id: string): HTMLElement => document.getElementById(id)!;

export interface WireDeps {
  game: Game;
  ui: UI;
  audio: AudioEngine;
  input: Input;
}

export function wireMetaHandlers({ game, ui, audio, input }: WireDeps): void {
  $('btn-settings-reset').addEventListener('click', () => {
    const s = game.save.settings;
    s.tuning = defaultTuning();
    s.music = 0.8;
    s.sfx = 0.9;
    s.engine = 0.7;
    s.haptics = true;
    s.controlMode = 'joystick';
    s.retroLanes = 3;
    s.musicGenre = 'synthwave';
    s.eventsEnabled = defaultEventsEnabled();
    audio.setGenre('synthwave');
    game.applySettings();
    input.mode = s.controlMode;
    audio.setVolumes(s.music, s.sfx, s.engine);
    setHapticsEnabled(s.haptics);
    game.backend.save(game.save);
    ui.showSettings(game.save);
  });
  $('settings-list').addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const val = Number(t.value);
    if (t.dataset.tune) {
      (game.save.settings.tuning as unknown as Record<string, number>)[t.dataset.tune] = val;
      game.applySettings();
      const span = document.querySelector(`[data-val="${t.dataset.tune}"]`);
      if (span) span.textContent = String(val);
    } else if (t.dataset.vol) {
      (game.save.settings as unknown as Record<string, number>)[t.dataset.vol] = val;
      audio.setVolumes(game.save.settings.music, game.save.settings.sfx, game.save.settings.engine);
      const span = document.querySelector(`[data-val="${t.dataset.vol}"]`);
      if (span) span.textContent = String(val);
    }
    game.backend.save(game.save);
  });
  $('settings-list').addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const tipBtn = target.closest<HTMLButtonElement>('.tip-btn');
    if (tipBtn) {
      const key = tipBtn.dataset.tip;
      document.querySelectorAll('[data-tiptext]').forEach((el) => {
        if (el.getAttribute('data-tiptext') !== key) el.classList.add('hidden');
      });
      const box = document.querySelector(`[data-tiptext="${key}"]`);
      if (box) box.classList.toggle('hidden');
      return;
    }
    const evBtn = target.closest<HTMLButtonElement>('[data-event]');
    if (evBtn) {
      const id = evBtn.dataset.event as string;
      game.save.settings.eventsEnabled[id] = !(game.save.settings.eventsEnabled[id] !== false);
      game.backend.save(game.save);
      ui.showSettings(game.save);
      return;
    }
    const tg = target.closest<HTMLButtonElement>('[data-set]');
    if (!tg) return;
    const key = tg.dataset.set;
    if (key === 'haptics') {
      game.save.settings.haptics = !game.save.settings.haptics;
      setHapticsEnabled(game.save.settings.haptics);
    } else if (key === 'controlMode') {
      game.save.settings.controlMode = game.save.settings.controlMode === 'joystick' ? 'taps' : 'joystick';
      input.mode = game.save.settings.controlMode;
    } else if (key === 'retroLanes') {
      game.save.settings.retroLanes = (game.save.settings.retroLanes ?? 3) === 3 ? 2 : 3;
    }
    game.backend.save(game.save);
    ui.showSettings(game.save);
  });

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
  for (const btn of document.querySelectorAll<HTMLButtonElement>('#retro-lanes .preset')) {
    btn.addEventListener('click', () => {
      game.save.settings.retroLanes = Number(btn.dataset.lanes);
      game.backend.save(game.save);
      audio.click();
      ui.showRetro(game.save);
    });
  }
}
