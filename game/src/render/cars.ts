import type { CarType } from '../core/types';

export function drawCar(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  pxw: number,
  type: CarType,
  hue: number,
  isPlayer: boolean,
  blink: number,
  ratio: number,
  underglow = true,
  plate?: string,
  brakeLights = false,
): void {
  if (pxw < 2) return;
  const pxh = pxw * ratio * 0.62;
  const x = sx - pxw / 2;
  const y = sy - pxh;
  const r = Math.min(pxw * 0.18, 6);

  if (type === 'cone') {
    ctx.fillStyle = '#ff7a1f';
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(x + pxw, sy);
    ctx.lineTo(x, sy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + pxw * 0.2, y + pxh * 0.5, pxw * 0.6, Math.max(1, pxh * 0.15));
    return;
  }

  if (type === 'brick') {
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(x, y, pxw, pxh);
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(x + pxw * 0.12, y + pxh * 0.12, pxw * 0.76, pxh * 0.3);
    ctx.fillRect(x + pxw * 0.08, y + pxh * 0.78, pxw * 0.2, pxh * 0.14);
    ctx.fillRect(x + pxw * 0.72, y + pxh * 0.78, pxw * 0.2, pxh * 0.14);
    return;
  }

  const glow = isPlayer ? `hsl(${hue},100%,65%)` : `hsl(${hue},100%,65%)`;
  ctx.save();
  if (underglow) {
    ctx.fillStyle = `hsla(${hue},100%,60%,${isPlayer ? 0.3 : 0.22})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy + pxh * 0.04, pxw * 0.62, pxh * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const body = ctx.createLinearGradient(x, y, x, y + pxh);
  if (isPlayer) {
    body.addColorStop(0, '#0e2f3a');
    body.addColorStop(1, '#071720');
  } else {
    body.addColorStop(0, `hsl(${hue},45%,16%)`);
    body.addColorStop(1, `hsl(${hue},50%,8%)`);
  }
  ctx.fillStyle = body;
  ctx.strokeStyle = glow;
  ctx.lineWidth = Math.max(1, pxw * 0.035);
  ctx.shadowColor = glow;
  ctx.shadowBlur = pxw * 0.28;
  roundRect(ctx, x, y, pxw, pxh, r);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(10,6,24,0.9)';
  roundRect(ctx, x + pxw * 0.14, y + pxh * 0.16, pxw * 0.72, pxh * 0.34, r * 0.6);
  ctx.fill();

  if (type === 'truck') {
    ctx.strokeStyle = `hsla(${hue},80%,60%,0.5)`;
    ctx.lineWidth = Math.max(1, pxw * 0.02);
    for (let i = 1; i <= 3; i++) {
      const ly = y + (pxh * i) / 4;
      ctx.beginPath();
      ctx.moveTo(x + pxw * 0.08, ly);
      ctx.lineTo(x + pxw * 0.92, ly);
      ctx.stroke();
    }
  }

  const tlY = y + pxh * 0.86;
  const tlW = pxw * 0.2;
  const tlH = Math.max(1.5, pxh * (brakeLights ? 0.11 : 0.07));
  ctx.shadowColor = brakeLights ? '#ff4455' : '#ff2244';
  ctx.shadowBlur = pxw * (brakeLights ? 0.5 : 0.2);
  ctx.fillStyle = brakeLights ? '#ff6677' : '#ff3355';
  ctx.fillRect(x + pxw * 0.08, tlY, tlW, tlH);
  ctx.fillRect(x + pxw * 0.72, tlY, tlW, tlH);
  if (brakeLights) {
    ctx.fillRect(x + pxw * 0.34, tlY, pxw * 0.32, tlH * 0.7);
  }

  if (type === 'emergency') {
    const phase = Math.floor(blink * 6) % 2 === 0;
    ctx.shadowColor = phase ? '#ff2244' : '#2266ff';
    ctx.fillStyle = phase ? '#ff4466' : '#4488ff';
    ctx.fillRect(x + pxw * 0.3, y + pxh * 0.06, pxw * 0.4, Math.max(1.5, pxh * 0.06));
  }
  if (type === 'changer' && !isPlayer) {
    const on = Math.floor(blink * 4) % 2 === 0;
    if (on) {
      ctx.shadowColor = '#ffaa00';
      ctx.fillStyle = '#ffcc33';
      ctx.fillRect(x + pxw * 0.02, y + pxh * 0.5, pxw * 0.08, tlH);
      ctx.fillRect(x + pxw * 0.9, y + pxh * 0.5, pxw * 0.08, tlH);
    }
  }
  if (plate && isPlayer && pxw > 30) {
    const pw = pxw * 0.4;
    const ph = Math.max(6, pxh * 0.12);
    const px = sx - pw / 2;
    const py = y + pxh * 0.66;
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8e6ff';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#140c28';
    ctx.font = `bold ${Math.max(5, ph * 0.7)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plate.slice(0, 8), sx, py + ph / 2);
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
