interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number; color: string;
}

export class Fx {
  particles: Particle[] = [];
  shakeT = 0;
  shakeMag = 0;
  flash = 0;
  flashColor = '#ffffff';
  tilt = 0;

  burst(x: number, y: number, color: string, n: number, power = 220): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = power * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.7,
        size: 2 + Math.random() * 4,
        color,
      });
    }
  }

  shake(mag: number): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = 0.35;
  }

  doFlash(color: string, strength = 0.5): void {
    this.flash = strength;
    this.flashColor = color;
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      p.vx *= 1 - 1.5 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      if (this.shakeT <= 0) this.shakeMag = 0;
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const p of this.particles) {
      const a = 1 - p.life / p.maxLife;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }

  shakeOffset(): [number, number] {
    if (this.shakeT <= 0) return [0, 0];
    const m = this.shakeMag * (this.shakeT / 0.35);
    return [(Math.random() - 0.5) * m, (Math.random() - 0.5) * m];
  }
}
