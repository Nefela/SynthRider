export type ControlMode = 'joystick' | 'taps';

export interface InputState {
  axis: number;
  brake: boolean;
  nitroReq: boolean;
  joyActive: boolean;
  anchorX: number;
  anchorY: number;
  curX: number;
  curY: number;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export class Input {
  state: InputState = { axis: 0, brake: false, nitroReq: false, joyActive: false, anchorX: 0, anchorY: 0, curX: 0, curY: 0 };
  mode: ControlMode = 'joystick';
  readonly radius = 70;
  private el: HTMLElement;
  private active: () => boolean;
  private steerPointer: number | null = null;
  private anchor = { x: 0, y: 0 };
  private keys = new Set<string>();

  constructor(el: HTMLElement, _getPlayerX: () => number, active: () => boolean) {
    this.el = el;
    this.active = active;
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerup', (e) => this.up(e));
    el.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
  }

  private inZone(y: number): boolean {
    return y > window.innerHeight * (2 / 3);
  }

  private down(e: PointerEvent): void {
    if (!this.active() || this.steerPointer !== null) return;
    if (!this.inZone(e.clientY)) return;
    this.steerPointer = e.pointerId;
    const m = this.radius + 16;
    const topLimit = window.innerHeight * (2 / 3) + 24;
    this.anchor = {
      x: clamp(e.clientX, m, window.innerWidth - m),
      y: clamp(e.clientY, topLimit, window.innerHeight - m),
    };
    this.state.joyActive = this.mode === 'joystick';
    this.state.anchorX = this.anchor.x;
    this.state.anchorY = this.anchor.y;
    this.apply(e.clientX);
    this.el.setPointerCapture(e.pointerId);
  }

  private move(e: PointerEvent): void {
    if (e.pointerId !== this.steerPointer || !this.active()) return;
    this.apply(e.clientX);
  }

  private apply(clientX: number): void {
    if (this.mode === 'joystick') {
      const dx = clientX - this.anchor.x;
      this.state.axis = clamp(dx / this.radius, -1, 1);
      this.state.curX = this.anchor.x + clamp(dx, -this.radius, this.radius);
      this.state.curY = this.anchor.y;
    } else {
      this.state.axis = clientX < window.innerWidth / 2 ? -1 : 1;
    }
  }

  private up(e: PointerEvent): void {
    if (e.pointerId === this.steerPointer) {
      this.steerPointer = null;
      this.state.axis = 0;
      this.state.joyActive = false;
    }
  }

  private key(e: KeyboardEvent, down: boolean): void {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) e.preventDefault();
    if (down) this.keys.add(k);
    else this.keys.delete(k);
    if (this.steerPointer !== null) return;
    const left = this.keys.has('arrowleft') || this.keys.has('a');
    const right = this.keys.has('arrowright') || this.keys.has('d');
    this.state.axis = left && !right ? -1 : right && !left ? 1 : 0;
  }

  consumeNitro(): boolean {
    const r = this.state.nitroReq;
    this.state.nitroReq = false;
    return r;
  }
}
