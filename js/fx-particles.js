/**
 * Partículas leves em um <canvas> 2D por cima do carro (abaixo do texto):
 * - setSnow(true): luzinhas de Natal caindo devagar, desfocadas, em marfim e verde;
 * - burst(): explosão de confete (botão da Resenha).
 * O loop só roda enquanto há partícula na tela, para não gastar bateria à toa.
 */
const LIGHT_COLORS = ['255, 246, 228', '255, 236, 200', '200, 222, 255', '255, 246, 228'];
const CONFETTI_COLORS = ['#e3ebf4', '#aebdcc', '#f4f1ea', '#e8c872', '#f29bb2', '#7fc8f8'];

export class Particles {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fx-particles';
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.items = [];
    this.snowOn = false;
    this.raf = 0;
    this.last = 0;
    this.spawnAcc = 0;
    this._tick = this._tick.bind(this);
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  setSnow(on) {
    if (on === this.snowOn) return;
    this.snowOn = on;
    if (on) this._kick();
  }

  /** Poeira de luz: pouquíssimos pontinhos quentes flutuando devagar, como num feixe de cinema. */
  setDust(on) {
    if (on === this.dustOn) return;
    this.dustOn = on;
    if (on) this._kick();
  }

  _spawnMote() {
    this.items.push({
      kind: 'mote',
      x: Math.random() * this.w,
      y: this.h * (0.15 + Math.random() * 0.8),
      r: 0.7 + Math.random() * 1.3,
      vx: (Math.random() - 0.5) * 7,
      vy: -(3 + Math.random() * 7),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.35,
      life: 0,
      maxLife: 9 + Math.random() * 7,
    });
  }

  burst(count = 150) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      this.items.push({
        kind: 'confetti',
        x: fromLeft ? -10 : this.w + 10,
        y: this.h * (0.55 + Math.random() * 0.25),
        vx: (fromLeft ? 1 : -1) * (180 + Math.random() * 420),
        vy: -(520 + Math.random() * 640),
        w: 5 + Math.random() * 5,
        h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 14,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 0,
        maxLife: 3.2 + Math.random() * 1.4,
      });
    }
    this._kick();
  }

  _spawnLight() {
    const near = Math.random() < 0.18; // algumas mais perto da câmera: maiores e mais desfocadas
    this.items.push({
      kind: 'light',
      x: Math.random() * this.w,
      y: -20,
      r: near ? 4.5 + Math.random() * 3.5 : 1.6 + Math.random() * 2.2,
      vy: near ? 46 + Math.random() * 30 : 16 + Math.random() * 24,
      sway: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      alpha: near ? 0.35 + Math.random() * 0.2 : 0.6 + Math.random() * 0.4,
      color: LIGHT_COLORS[Math.floor(Math.random() * LIGHT_COLORS.length)],
      life: 0,
    });
  }

  _kick() {
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this._tick);
    }
  }

  _tick(now) {
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;

    if (this.snowOn) {
      this.spawnAcc += dt * 16; // ~16 luzinhas por segundo
      while (this.spawnAcc >= 1 && this.items.length < 140) {
        this._spawnLight();
        this.spawnAcc -= 1;
      }
    }

    if (this.dustOn) {
      this.moteAcc = (this.moteAcc || 0) + dt * 2.2; // ~2 por segundo, no máximo ~28 na tela
      const motes = this.items.reduce((n, p) => n + (p.kind === 'mote'), 0);
      if (this.moteAcc >= 1) {
        if (motes < 28) this._spawnMote();
        this.moteAcc -= 1;
      }
    }

    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    this.items = this.items.filter((p) => {
      p.life += dt;
      if (p.kind === 'mote') {
        p.x += (p.vx + Math.sin(p.phase + p.life * 0.6) * 4) * dt;
        p.y += p.vy * dt;
        // entra e sai devagar, com um brilho que pulsa de leve
        const inOut = Math.min(p.life / 2.5, 1, (p.maxLife - p.life) / 2.5);
        const twinkle = 0.65 + 0.35 * Math.sin(p.phase * 3 + p.life * 1.7);
        const a = Math.max(0, p.alpha * inOut * twinkle * (this.dustOn ? 1 : 0.5));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
        g.addColorStop(0, `rgba(255, 238, 214, ${a})`);
        g.addColorStop(0.3, `rgba(255, 228, 196, ${a * 0.35})`);
        g.addColorStop(1, 'rgba(255, 228, 196, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 5, 0, Math.PI * 2);
        ctx.fill();
        return p.life < p.maxLife && (this.dustOn || p.life < p.maxLife);
      }
      if (p.kind === 'light') {
        p.y += p.vy * dt;
        const x = p.x + Math.sin(p.phase + p.life * 0.9) * p.sway;
        // halo macio + núcleo: parece uma luz de Natal fora de foco
        const fade = Math.min(p.life / 1.2, 1) * (this.snowOn ? 1 : Math.max(0, 1 - (p.fadeOut = (p.fadeOut || 0) + dt) / 1.5));
        const g = ctx.createRadialGradient(x, p.y, 0, x, p.y, p.r * 4);
        g.addColorStop(0, `rgba(${p.color}, ${p.alpha * fade})`);
        g.addColorStop(0.22, `rgba(${p.color}, ${p.alpha * 0.75 * fade})`);
        g.addColorStop(0.45, `rgba(${p.color}, ${p.alpha * 0.22 * fade})`);
        g.addColorStop(1, `rgba(${p.color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, p.y, p.r * 4, 0, Math.PI * 2);
        ctx.fill();
        return p.y < this.h + 30 && fade > 0.01;
      }
      // confete
      p.vy += 1500 * dt;
      p.vx *= 1 - 1.4 * dt;
      p.vy = Math.min(p.vy, 380);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const a = Math.max(0, 1 - Math.max(0, p.life - (p.maxLife - 0.8)) / 0.8);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.rot * 1.7)); // gira "de lado", como papel
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
      return p.life < p.maxLife && p.y < this.h + 40;
    });

    if (this.items.length || this.snowOn || this.dustOn) {
      this.raf = requestAnimationFrame(this._tick);
    } else {
      this.raf = 0;
      ctx.clearRect(0, 0, this.w, this.h);
    }
  }
}
