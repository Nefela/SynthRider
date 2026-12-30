import { BAL } from '../core/balance';
import type { Game } from '../core/game';

type ProjFn = (x: number, z: number) => { sx: number; sy: number; scale: number };

export function drawProps(
  ctx: CanvasRenderingContext2D,
  project: ProjFn,
  g: Game,
  horizon: number,
  travel: number,
  viewH: number,
): void {
  const biome = g.biome;
  for (let k = 0; k < 8; k++) {
    const z = k * 40 - (travel % 40) + 6;
    if (z < 2) continue;
    for (const side of [-1, 1]) {
      const p = project(side * (BAL.roadHalf + 3.0), z);
      const s = p.scale * viewH;
      if (s < 4) continue;
      const x = p.sx;
      const y = p.sy;
      if (biome === 'palms') {
        ctx.strokeStyle = '#4a3a7a';
        ctx.lineWidth = Math.max(1.5, s * 0.05);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + side * s * 0.05, y - s * 0.5, x + side * s * 0.1, y - s * 0.85);
        ctx.stroke();
        const tx = x + side * s * 0.1;
        const ty = y - s * 0.85;
        ctx.strokeStyle = '#ff2a6d';
        ctx.lineWidth = Math.max(1, s * 0.035);
        for (let f = 0; f < 5; f++) {
          const a = -Math.PI * 0.15 - (f * Math.PI * 0.7) / 4;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo(tx + Math.cos(a) * s * 0.22, ty + Math.sin(a) * s * 0.18 - s * 0.06, tx + Math.cos(a) * s * 0.34, ty + Math.sin(a) * s * 0.3);
          ctx.stroke();
        }
      } else if (biome === 'pines') {
        ctx.fillStyle = '#1d4a30';
        ctx.strokeStyle = '#05ffa1';
        ctx.lineWidth = Math.max(1, s * 0.03);
        for (let t = 0; t < 3; t++) {
          const wdt = s * (0.34 - t * 0.09);
          const yy = y - s * (0.25 + t * 0.26);
          ctx.beginPath();
          ctx.moveTo(x, yy - s * 0.3);
          ctx.lineTo(x - wdt, yy);
          ctx.lineTo(x + wdt, yy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = '#3f8a4f';
        ctx.lineWidth = Math.max(2, s * 0.09);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - s * 0.7);
        ctx.moveTo(x - s * 0.2, y - s * 0.35);
        ctx.lineTo(x - s * 0.2, y - s * 0.55);
        ctx.lineTo(x, y - s * 0.45);
        ctx.moveTo(x + s * 0.2, y - s * 0.3);
        ctx.lineTo(x + s * 0.2, y - s * 0.5);
        ctx.lineTo(x, y - s * 0.4);
        ctx.stroke();
        ctx.strokeStyle = '#ffd319';
        ctx.lineWidth = Math.max(1, s * 0.02);
        ctx.stroke();
        if (k % 3 === 0) {
          const tw = x + side * s * 0.5;
          const ty = y - s * 0.12;
          ctx.strokeStyle = '#b08a4f';
          ctx.lineWidth = Math.max(1, s * 0.025);
          ctx.beginPath();
          ctx.arc(tw, ty, s * 0.12, 0, Math.PI * 2);
          ctx.moveTo(tw - s * 0.1, ty);
          ctx.lineTo(tw + s * 0.1, ty);
          ctx.moveTo(tw, ty - s * 0.1);
          ctx.lineTo(tw, ty + s * 0.1);
          ctx.stroke();
        }
      }
    }
  }
  void horizon;
}
