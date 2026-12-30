import { BAL } from '../core/balance';

export interface InputState {
  steer: -1 | 0 | 1;
  dragTarget: number | null;
  nitroReq: boolean;
}

export class Input {
  state: InputState = { steer: 0, dragTarget: null, nitroReq: false };
  private el: HTMLElement;
  private getPlayerX: () => number;
  private active: () => boolean;
  private pointer: { id: number; x0: number; y0: number; px0: number; dragging: boolean } | null = null;
  private lastTap = 0;
  private keys = new Set<string>();

  constructor(el: HTMLElement, getPlayerX: () => number, active: () => boolean) {
    this.el = el;
    this.getPlayerX = getPlayerX;
    this.active = active;

    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerup', (e) => this.up(e));
    el.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
  }

  private down(e: PointerEvent): void {
    if (!this.active()) return;
    const now = performance.now();
    if (now - this.lastTap < 300 && this.pointer === null) {
      this.state.nitroReq = true;
    }
    this.lastTap = now;
    this.pointer = { id: e.pointerId, x0: e.clientX, y0: e.clientY, px0: this.getPlayerX(), dragging: false };
    this.state.steer = e.clientX < window.innerWidth / 2 ? -1 : 1;
    this.el.setPointerCapture(e.pointerId);
  }

  private move(e: PointerEvent): void {
    const p = this.pointer;
    if (!p || e.pointerId !== p.id || !this.active()) return;
    const dx = e.clientX - p.x0;
    if (!p.dragging && Math.hypot(dx, e.clientY - p.y0) > 14) {
      p.dragging = true;
      this.state.steer = 0;
    }
    if (p.dragging) {
      const worldPerPx = BAL.steer.worldPerScreen / window.innerWidth;
      const limit = BAL.roadHalf - BAL.player.width / 2;
      this.state.dragTarget = Math.max(-limit, Math.min(limit, p.px0 + dx * worldPerPx));
    }
  }

  private up(e: PointerEvent): void {
    if (this.pointer && e.pointerId === this.pointer.id) {
      this.pointer = null;
      this.state.steer = 0;
      this.state.dragTarget = null;
    }
  }

  private key(e: KeyboardEvent, down: boolean): void {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'a', 'd', ' '].includes(k)) e.preventDefault();
    if (down && k === ' ' && this.active()) this.state.nitroReq = true;
    if (down) this.keys.add(k);
    else this.keys.delete(k);
    const left = this.keys.has('arrowleft') || this.keys.has('a');
    const right = this.keys.has('arrowright') || this.keys.has('d');
    if (!this.pointer) {
      this.state.steer = left && !right ? -1 : right && !left ? 1 : 0;
    }
  }

  consumeNitro(): boolean {
    const r = this.state.nitroReq;
    this.state.nitroReq = false;
    return r;
  }
}
