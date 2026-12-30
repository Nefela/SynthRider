import type { Game } from './game';
import type { TrafficCar } from './types';

export function resolveImpact(g: Game, car: TrafficCar | undefined): boolean {
  if (g.phantomCharges > 0) {
    g.phantomCharges--;
    if (car) car.z = -40;
    g.events.phantom?.();
    return true;
  }
  if (g.shield) {
    g.shield = false;
    if (car) car.z = -40;
    if (!g.perks.has('ironNerves')) g.economy.resetCombo();
    g.events.shieldBreak?.();
    return true;
  }
  if (g.perks.has('phoenix') && !g.phoenixUsed) {
    g.phoenixUsed = true;
    g.invulnT = 2;
    g.traffic.cars = g.traffic.cars.filter((c) => c.z > 30);
    g.events.phoenix?.();
    return true;
  }
  if (g.perks.has('adrenaline') && !g.adrenalineUsed) {
    g.adrenalineUsed = true;
    g.slowmoT = 0.35;
    g.invulnT = 0.6;
    g.events.adrenaline?.();
    return true;
  }
  return false;
}
