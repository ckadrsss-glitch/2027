'use strict';
/* Снег, золотая пыль и конфетти на одном canvas */
class FX {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.fl = []; this.du = []; this.cf = []; this.on = true; this.last = 0; this.sprites = [1, 3, 7].map(b => this.flake(b)); this.dot = this.glow(); requestAnimationFrame(t => this.loop(t)); }
  flake(blur) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 15), k = 1 - blur / 9; r.addColorStop(0, 'rgba(255,252,242,.95)'); r.addColorStop(.25 + k * .4, 'rgba(255,250,238,.7)'); r.addColorStop(1, 'rgba(255,250,238,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; }
  glow() { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(.18, 'rgba(250,205,110,.9)'); r.addColorStop(.5, 'rgba(217,150,50,.22)'); r.addColorStop(1, 'rgba(217,150,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; }
  size() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return false;
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h; const k = this.k = Math.min(1.5, devicePixelRatio || 1); this.cv.width = w * k; this.cv.height = h * k; this.g.setTransform(k, 0, 0, k, 0, 0);
      const n = clamp(Math.round(w * h / 9000), 40, 170), u = Math.sqrt(w * h) / 1000;
      this.fl = Array.from({ length: n }, () => { const z = Math.random(); return { x: Math.random() * w, y: Math.random() * h, z, r: (1.6 + z * z * 9) * (u + .25), v: (18 + z * 52) * (u + .2), p: Math.random() * 6.3, s: z > .86 ? 2 : z > .5 ? 1 : 0, a: z > .86 ? .38 : .35 + z * .5 }; });
      this.du = Array.from({ length: Math.round(n * .32) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (2 + Math.random() * 5) * (u + .3), p: Math.random() * 6.3, v: 4 + Math.random() * 9 }));
    }
    return true;
  }
  confetti(n = 220) {
    if (!this.size()) return; const cols = ['#f6dfa0', '#d9a441', '#b67a22', '#fff3cf', '#e9bd5a', '#8f1a2c'];
    for (let i = 0; i < n; i++) { const L = i % 2, u = this.h / 600; this.cf.push({ x: L ? -10 : this.w + 10, y: this.h * (.55 + Math.random() * .3), vx: (L ? 1 : -1) * (180 + Math.random() * 560) * u, vy: -(320 + Math.random() * 520) * u, w: (5 + Math.random() * 7) * u, h: (8 + Math.random() * 10) * u, a: Math.random() * 6, va: -6 + Math.random() * 12, f: Math.random() * 6, vf: 4 + Math.random() * 9, c: cols[Math.random() * cols.length | 0], t: 0 }); }
  }
  loop(t) {
    requestAnimationFrame(q => this.loop(q)); if (document.hidden) return;
    const dt = Math.min(.05, (t - this.last) / 1000 || .016); this.last = t; if (!this.size()) return;
    const g = this.g, w = this.w, h = this.h; g.clearRect(0, 0, w, h);
    if (this.on) {
      for (const d of this.du) { d.p += dt * 1.3; d.y -= d.v * dt; d.x += Math.sin(d.p * .6) * 6 * dt; if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; } g.globalAlpha = .12 + .6 * Math.pow(.5 + .5 * Math.sin(d.p * 2), 3); g.drawImage(this.dot, d.x - d.r, d.y - d.r, d.r * 2, d.r * 2); }
      for (const f of this.fl) { f.p += dt; f.y += f.v * dt; f.x += Math.sin(f.p * .9 + f.z * 9) * 12 * dt * (1 + f.z); if (f.y > h + f.r) { f.y = -f.r; f.x = Math.random() * w; } g.globalAlpha = f.a; g.drawImage(this.sprites[f.s], f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
    }
    g.globalAlpha = 1;
    this.cf = this.cf.filter(c => c.y < h + 30 && c.t < 12);
    this.cv.classList.toggle('front', this.cf.length > 0);
    for (const c of this.cf) {
      c.t += dt; c.vx *= 1 - 1.1 * dt; c.vy += 520 * (h / 600) * dt; c.vy = Math.min(c.vy, 130 * h / 600); c.x += (c.vx + Math.sin(c.f) * 30) * dt; c.y += c.vy * dt; c.a += c.va * dt; c.f += c.vf * dt;
      g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.scale(1, Math.cos(c.f)); g.fillStyle = c.c; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); g.restore();
    }
  }
}
