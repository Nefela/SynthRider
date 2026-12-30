import { BAL } from '../core/balance';
import type { Game } from '../core/game';
import type { Fx } from './fx';
import { drawCar } from './cars';

interface Proj { sx: number; sy: number; scale: number }

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  w = 0;
  h = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private project(x: number, z: number, horizon: number): Proj {
    const dz = Math.max(0.6, z + BAL.camera.behind);
    const scale = BAL.camera.depth / dz;
    return {
      sx: this.w / 2 + scale * x * (this.w / 2),
      sy: horizon + scale * BAL.camera.height * (this.h / 2),
      scale,
    };
  }

  playerScreen(g: Game): { x: number; y: number } {
    const p = this.project(g.playerX, 0, this.h * BAL.camera.horizon);
    return { x: p.sx, y: p.sy };
  }

  render(g: Game, fx: Fx): void {
    const { ctx, w, h } = this;
    const horizon = h * BAL.camera.horizon;
    const travel = g.distance;
    ctx.save();
    const [ox, oy] = fx.shakeOffset();
    ctx.translate(ox, oy);
    ctx.translate(w / 2, h);
    ctx.rotate(fx.tilt);
    ctx.translate(-w / 2, -h);

    this.drawSky(horizon);
    this.drawGround(horizon, travel);
    this.drawRoad(horizon, travel);
    this.drawPalms(horizon, travel);

    const cars = [...g.traffic.cars].sort((a, b) => b.z - a.z);
    for (const c of cars) {
      if (c.z < -4) continue;
      const p = this.project(c.x, c.z, horizon);
      drawCar(ctx, p.sx, p.sy, p.scale * c.w * (w / 2), c.type, c.hue, false, c.blink, c.l / c.w);
    }
    const cos = g.save.cosmetics;
    const pp = this.project(g.playerX, 0, horizon);
    const ppw = pp.scale * BAL.player.width * (w / 2);
    if (cos.trail > 0 && g.phase === 'running') {
      const tl = g.distance % 12;
      ctx.strokeStyle = `hsla(${cos.hue},100%,60%,0.5)`;
      ctx.lineWidth = Math.max(1.5, ppw * 0.06);
      ctx.shadowColor = `hsl(${cos.hue},100%,60%)`;
      ctx.shadowBlur = 8;
      const offsets = cos.trail === 2 ? [-0.36, -0.2, 0.2, 0.36] : [-0.3, 0.3];
      for (const o of offsets) {
        ctx.beginPath();
        ctx.moveTo(pp.sx + ppw * o, pp.sy);
        ctx.lineTo(pp.sx + ppw * o * 1.25, pp.sy + 50 + tl);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
    drawCar(ctx, pp.sx, pp.sy, ppw, 'sedan', cos.hue, true, g.time, BAL.player.length / BAL.player.width, cos.underglow);

    if (g.perks.has('wideView')) {
      for (const c of g.traffic.cars) {
        if (c.z < 140) continue;
        const mx = w / 2 + (c.x / BAL.roadHalf) * w * 0.28;
        ctx.fillStyle = `hsla(${c.hue},100%,65%,0.8)`;
        ctx.beginPath();
        ctx.moveTo(mx - 5, horizon - 26);
        ctx.lineTo(mx + 5, horizon - 26);
        ctx.lineTo(mx, horizon - 18);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (g.nitroActive) this.drawSpeedlines();
    fx.draw(ctx, w, h);
    ctx.restore();
  }

  private drawSky(horizon: number): void {
    const { ctx, w } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#0d0620');
    sky.addColorStop(0.5, '#341058');
    sky.addColorStop(0.85, '#a12470');
    sky.addColorStop(1, '#ff7a3c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon + 1);

    const r = Math.min(w, this.h) * 0.16;
    const cx = w / 2;
    const cy = horizon - r * 0.15;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const sun = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    sun.addColorStop(0, '#ffd319');
    sun.addColorStop(0.55, '#ff901f');
    sun.addColorStop(1, '#ff2975');
    ctx.fillStyle = sun;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(20,8,40,0.85)';
    for (let i = 0; i < 7; i++) {
      const yy = cy + r * 0.05 + i * r * 0.14;
      ctx.fillRect(cx - r, yy, r * 2, r * 0.045 + i * r * 0.012);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(0,240,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  private drawGround(horizon: number, travel: number): void {
    const { ctx, w, h } = this;
    ctx.fillStyle = '#0d0620';
    ctx.fillRect(0, horizon, w, h - horizon);

    ctx.strokeStyle = 'rgba(255,42,109,0.28)';
    ctx.lineWidth = 1;
    for (let k = -14; k <= 14; k++) {
      if (Math.abs(k) < 2) continue;
      const x = k * 4;
      const a = this.project(x, -4, horizon);
      const b = this.project(x, BAL.camera.drawDist, horizon);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    for (let k = 0; k < 42; k++) {
      const z = k * 8 - (travel % 8);
      if (z < 1) continue;
      const p = this.project(0, z, horizon);
      const alpha = Math.max(0.04, 0.3 - z / 900);
      ctx.strokeStyle = `rgba(255,42,109,${alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, p.sy);
      ctx.lineTo(w, p.sy);
      ctx.stroke();
    }
  }

  private drawRoad(horizon: number, travel: number): void {
    const { ctx, w } = this;
    const N = 90;
    const zNear = -4.2;
    const zFar = BAL.camera.drawDist;
    const zs: number[] = [];
    for (let i = 0; i <= N; i++) zs.push(zNear + (zFar - zNear) * Math.pow(i / N, 2.2));

    for (let i = 0; i < N; i++) {
      const z1 = zs[i];
      const z2 = zs[i + 1];
      const aL = this.project(-BAL.roadHalf, z1, horizon);
      const aR = this.project(BAL.roadHalf, z1, horizon);
      const bL = this.project(-BAL.roadHalf, z2, horizon);
      const bR = this.project(BAL.roadHalf, z2, horizon);
      const band = Math.floor((travel + z1) / 6) % 2 === 0;
      ctx.fillStyle = band ? '#1c1133' : '#170d2b';
      ctx.beginPath();
      ctx.moveTo(aL.sx, aL.sy);
      ctx.lineTo(aR.sx, aR.sy);
      ctx.lineTo(bR.sx, bR.sy);
      ctx.lineTo(bL.sx, bL.sy);
      ctx.closePath();
      ctx.fill();

      if (band) {
        ctx.fillStyle = 'rgba(240,240,255,0.5)';
        for (const lx of [-BAL.laneWidth / 2, BAL.laneWidth / 2]) {
          const d1 = this.project(lx, z1, horizon);
          const d2 = this.project(lx, z2, horizon);
          const dw1 = Math.max(0.6, d1.scale * 0.14 * (w / 2));
          const dw2 = Math.max(0.4, d2.scale * 0.14 * (w / 2));
          ctx.beginPath();
          ctx.moveTo(d1.sx - dw1, d1.sy);
          ctx.lineTo(d1.sx + dw1, d1.sy);
          ctx.lineTo(d2.sx + dw2, d2.sy);
          ctx.lineTo(d2.sx - dw2, d2.sy);
          ctx.closePath();
          ctx.fill();
        }
      }

      const ew1 = Math.max(1, aL.scale * 0.16 * (w / 2));
      const ew2 = Math.max(0.5, bL.scale * 0.16 * (w / 2));
      ctx.fillStyle = '#ff2a6d';
      ctx.beginPath();
      ctx.moveTo(aL.sx - ew1, aL.sy);
      ctx.lineTo(aL.sx + ew1, aL.sy);
      ctx.lineTo(bL.sx + ew2, bL.sy);
      ctx.lineTo(bL.sx - ew2, bL.sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.moveTo(aR.sx - ew1, aR.sy);
      ctx.lineTo(aR.sx + ew1, aR.sy);
      ctx.lineTo(bR.sx + ew2, bR.sy);
      ctx.lineTo(bR.sx - ew2, bR.sy);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawPalms(horizon: number, travel: number): void {
    const { ctx } = this;
    for (let k = 0; k < 7; k++) {
      const z = k * 45 - (travel % 45) + 8;
      if (z < 2) continue;
      for (const side of [-1, 1]) {
        const p = this.project(side * (BAL.roadHalf + 3.2), z, horizon);
        const s = p.scale * this.h;
        if (s < 3) continue;
        ctx.strokeStyle = '#0a0518';
        ctx.lineWidth = Math.max(1, s * 0.045);
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.quadraticCurveTo(p.sx + side * s * 0.05, p.sy - s * 0.5, p.sx + side * s * 0.1, p.sy - s * 0.85);
        ctx.stroke();
        const tx = p.sx + side * s * 0.1;
        const ty = p.sy - s * 0.85;
        ctx.lineWidth = Math.max(1, s * 0.03);
        for (let f = 0; f < 5; f++) {
          const a = -Math.PI * 0.15 - (f * Math.PI * 0.7) / 4;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo(
            tx + Math.cos(a) * s * 0.22, ty + Math.sin(a) * s * 0.18 - s * 0.06,
            tx + Math.cos(a) * s * 0.34, ty + Math.sin(a) * s * 0.3,
          );
          ctx.stroke();
        }
      }
    }
  }

  private drawSpeedlines(): void {
    const { ctx, w, h } = this;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = Math.min(w, h) * (0.35 + Math.random() * 0.2);
      const r1 = r0 + 60 + Math.random() * 120;
      const cx = w / 2;
      const cy = h * 0.45;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
}
