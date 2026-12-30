import { BAL } from '../core/balance';
import type { Game } from '../core/game';
import type { Fx } from './fx';
import { drawCar } from './cars';

interface Proj { sx: number; sy: number; scale: number }

interface Palette {
  sky: [string, string, string, string];
  ground: string;
  grid: string;
  road: [string, string];
  edge: [string, string];
  sun: boolean;
  stars: boolean;
}

const PALETTES: Record<string, Palette> = {
  sunset: {
    sky: ['#0d0620', '#341058', '#a12470', '#ff7a3c'],
    ground: '#0d0620', grid: '255,42,109',
    road: ['#1c1133', '#170d2b'], edge: ['#ff2a6d', '#00f0ff'],
    sun: true, stars: false,
  },
  night: {
    sky: ['#020108', '#0a0620', '#1a0f3a', '#2a1550'],
    ground: '#05030f', grid: '0,240,255',
    road: ['#120a24', '#0e071c'], edge: ['#00f0ff', '#b967ff'],
    sun: false, stars: true,
  },
  day: {
    sky: ['#1e5aa8', '#4a90d0', '#98c8ee', '#e0f0ff'],
    ground: '#16222e', grid: '255,255,255',
    road: ['#3a3a4a', '#32323f'], edge: ['#ffd319', '#00f0ff'],
    sun: true, stars: false,
  },
};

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
    if (g.retro) {
      this.renderRetro(g);
      fx.draw(ctx, w, h);
      return;
    }
    const horizon = h * BAL.camera.horizon;
    const travel = g.distance;
    const pal = PALETTES[g.atmosphere];
    const foggy = g.world.active?.id === 'fog';
    const drawDist = foggy ? 90 : BAL.camera.drawDist;

    ctx.save();
    const [ox, oy] = fx.shakeOffset();
    ctx.translate(ox, oy);
    ctx.translate(w / 2, h);
    ctx.rotate(fx.tilt);
    ctx.translate(-w / 2, -h);

    this.drawSky(horizon, pal);
    this.drawGround(horizon, travel, pal, drawDist);
    this.drawRoad(horizon, travel, pal, drawDist);
    this.drawPalms(horizon, travel);

    const cars = [...g.traffic.cars].sort((a, b) => b.z - a.z);
    for (const c of cars) {
      if (c.z < -4 || c.z > drawDist) continue;
      const p = this.project(c.x, c.z, horizon);
      drawCar(ctx, p.sx, p.sy, p.scale * c.w * (w / 2), c.type, c.hue, false, c.blink, c.l / c.w);
    }

    if (g.world.active?.id === 'chase') {
      const prox = Math.max(0, Math.min(1, (g.world.chaseZ + 45) / 42));
      const pz = -5 + prox * 4.2;
      const pp2 = this.project(g.playerX * 0.3, pz, horizon);
      drawCar(ctx, pp2.sx, pp2.sy, pp2.scale * 2.0 * (w / 2), 'emergency', 220, false, g.time * 2, 4.8 / 2.0);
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
    drawCar(ctx, pp.sx, pp.sy, ppw, 'sedan', cos.hue, true, g.time, BAL.player.length / BAL.player.width, cos.underglow, cos.plate);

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
    this.drawWeather(g, horizon);
    fx.draw(ctx, w, h);
    ctx.restore();
  }

  private drawWeather(g: Game, horizon: number): void {
    const { ctx, w, h } = this;
    const id = g.world.active?.id;
    if (id === 'rain') {
      ctx.fillStyle = 'rgba(10,15,35,0.25)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(160,190,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 50; i++) {
        const x = (i * 73.3 + g.time * 400) % w;
        const y = (i * 131.7 + g.time * 900) % h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 16);
        ctx.stroke();
      }
    } else if (id === 'fog') {
      const fog = ctx.createLinearGradient(0, horizon - 40, 0, h);
      fog.addColorStop(0, 'rgba(180,180,200,0.75)');
      fog.addColorStop(0.5, 'rgba(150,150,175,0.35)');
      fog.addColorStop(1, 'rgba(120,120,150,0.1)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, horizon - 40, w, h - horizon + 40);
    } else if (id === 'tunnel') {
      ctx.fillStyle = 'rgba(2,2,8,0.82)';
      ctx.fillRect(0, 0, w, h);
      const pp = this.project(g.playerX, 0, horizon);
      const cone = ctx.createRadialGradient(pp.sx, pp.sy - 60, 20, pp.sx, pp.sy - 120, h * 0.5);
      cone.addColorStop(0, 'rgba(255,240,200,0.35)');
      cone.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,200,80,0.5)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const z = 20 + i * 30 - (g.distance % 30);
        const pL = this.project(-BAL.roadHalf, z, horizon);
        const pR = this.project(BAL.roadHalf, z, horizon);
        ctx.beginPath();
        ctx.moveTo(pL.sx, pL.sy);
        ctx.lineTo(pR.sx, pR.sy);
        ctx.stroke();
      }
    } else if (id === 'golden') {
      ctx.fillStyle = 'rgba(255,190,60,0.14)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawSky(horizon: number, pal: Palette): void {
    const { ctx, w } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, pal.sky[0]);
    sky.addColorStop(0.5, pal.sky[1]);
    sky.addColorStop(0.85, pal.sky[2]);
    sky.addColorStop(1, pal.sky[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon + 1);

    if (pal.stars) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 60; i++) {
        const x = (i * 137.5) % w;
        const y = (i * 89.3) % (horizon * 0.8);
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    if (pal.sun) {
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
        const yy = cy - r * 0.1 + i * r * 0.16;
        ctx.fillRect(cx - r, yy, r * 2, r * 0.05 + i * r * 0.014);
      }
      ctx.restore();
    }

    ctx.strokeStyle = `rgba(${pal.grid},0.7)`;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = `rgb(${pal.grid})`;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  private drawGround(horizon: number, travel: number, pal: Palette, drawDist: number): void {
    const { ctx, w, h } = this;
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, horizon, w, h - horizon);

    ctx.strokeStyle = `rgba(${pal.grid},0.28)`;
    ctx.lineWidth = 1;
    for (let k = -14; k <= 14; k++) {
      if (Math.abs(k) < 2) continue;
      const x = k * 4;
      const a = this.project(x, -4, horizon);
      const b = this.project(x, drawDist, horizon);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    for (let k = 0; k < 42; k++) {
      const z = k * 8 - (travel % 8);
      if (z < 1 || z > drawDist) continue;
      const p = this.project(0, z, horizon);
      const alpha = Math.max(0.04, 0.3 - z / 900);
      ctx.strokeStyle = `rgba(${pal.grid},${alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, p.sy);
      ctx.lineTo(w, p.sy);
      ctx.stroke();
    }
  }

  private drawRoad(horizon: number, travel: number, pal: Palette, drawDist: number): void {
    const { ctx, w } = this;
    const N = 90;
    const zNear = -4.2;
    const zs: number[] = [];
    for (let i = 0; i <= N; i++) zs.push(zNear + (drawDist - zNear) * Math.pow(i / N, 2.2));

    for (let i = 0; i < N; i++) {
      const z1 = zs[i];
      const z2 = zs[i + 1];
      const aL = this.project(-BAL.roadHalf, z1, horizon);
      const aR = this.project(BAL.roadHalf, z1, horizon);
      const bL = this.project(-BAL.roadHalf, z2, horizon);
      const bR = this.project(BAL.roadHalf, z2, horizon);
      const band = Math.floor((travel + z1) / 6) % 2 === 0;
      ctx.fillStyle = band ? pal.road[0] : pal.road[1];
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
      ctx.fillStyle = pal.edge[0];
      ctx.beginPath();
      ctx.moveTo(aL.sx - ew1, aL.sy);
      ctx.lineTo(aL.sx + ew1, aL.sy);
      ctx.lineTo(bL.sx + ew2, bL.sy);
      ctx.lineTo(bL.sx - ew2, bL.sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.edge[1];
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
        if (s < 4) continue;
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

  private renderRetro(g: Game): void {
    const { ctx, w, h } = this;
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(0, 0, w, h);
    const horizon = h * 0.3;
    const travel = g.distance;
    ctx.fillStyle = '#8bac0f';
    ctx.fillRect(0, horizon, w, h - horizon);
    const roadL = w * 0.2;
    const roadR = w * 0.8;
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(roadL, horizon, roadR - roadL, h - horizon);
    ctx.fillStyle = '#0f380f';
    for (let i = 0; i < 12; i++) {
      const y = horizon + ((i * 60 + travel * 2) % (h - horizon));
      const t = (y - horizon) / (h - horizon);
      ctx.fillRect(w / 2 - 3 - (w / 2 - roadL) * t * 0.3, y, 6, 20 * t + 4);
    }
    for (const lane of [0, 1, 2]) {
      const x = w / 2 + (lane - 1) * (roadR - roadL) / 3;
      ctx.fillRect(x - 2, horizon, 4, h - horizon);
    }
    const cars = [...g.traffic.cars].sort((a, b) => b.z - a.z);
    for (const c of cars) {
      if (c.z < -4 || c.z > 200) continue;
      const t = Math.max(0.05, 1 - c.z / 200);
      const y = horizon + t * (h - horizon) * 0.9;
      const x = w / 2 + (c.x / BAL.roadHalf) * (roadR - roadL) / 2 * t;
      const cw = 30 * t + 8;
      ctx.fillStyle = '#0f380f';
      ctx.fillRect(x - cw / 2, y - cw, cw, cw * 1.4);
      ctx.fillStyle = '#9bbc0f';
      ctx.fillRect(x - cw / 2 + 3, y - cw + 3, cw - 6, cw * 0.4);
    }
    const px = w / 2 + (g.playerX / BAL.roadHalf) * (roadR - roadL) / 2;
    const py = h * 0.85;
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(px - 22, py - 60, 44, 60);
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(px - 16, py - 54, 32, 18);
    ctx.fillRect(px - 18, py - 12, 10, 8);
    ctx.fillRect(px + 8, py - 12, 10, 8);
  }
}
