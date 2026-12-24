/**
 * ============================================================================
 * LÍRIO BRANCO — giro 360° pré-renderizado no Blender (Cycles), como o carro
 * ----------------------------------------------------------------------------
 * 360 quadros com fundo transparente (assets/lily/lily_0000.webp … lily_0359.webp),
 * um por grau, e a cada quadro de tela (60 fps) um se dissolve no próximo: o giro
 * fica contínuo, sem "pulos". Gira sozinho bem devagar e dá para girar arrastando o
 * dedo (com inércia). A cena do Blender fica em assets/models/fonte/lirio-cena.blend
 * (lírio escaneado de verdade, CC0 — ver CREDITOS.md).
 * ============================================================================
 */
const FRAMES = 360;
const DEG_PER_FRAME = 360 / FRAMES;
const src = (i) => `assets/lily/lily_${String(i).padStart(4, '0')}.webp`;

export class LilyScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.angle = 0; // graus
    this.vel = 0; // graus/s
    this.idle = this.reduced ? 0 : 11; // giro sozinho: uma volta a cada ~33 s
    this.active = false;
    this.bloomed = false;
    this.lastDrawn = -1;

    // Carrega do grosso para o fino: um a cada 8 (já dá para girar), depois 4, 2 e 1
    this.images = new Array(FRAMES);
    const order = [];
    const seen = new Set();
    [8, 4, 2, 1].forEach((step) => {
      for (let i = 0; i < FRAMES; i += step) if (!seen.has(i)) seen.add(i) && order.push(i);
    });
    order.forEach((i) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        img.ready = true;
        this.lastDrawn = -1;
      };
      img.src = src(i);
      this.images[i] = img;
    });

    this._resize = this._resize.bind(this);
    new ResizeObserver(this._resize).observe(canvas);
    this._resize();
    this._bindPointer();
    this._tick = this._tick.bind(this);
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (!w || !h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.lastDrawn = -1;
  }

  _bindPointer() {
    let lastX = 0;
    let lastT = 0;
    this.dragging = false;
    // não selecionar texto da página ao arrastar com o mouse
    this.canvas.addEventListener('mousedown', (e) => e.preventDefault());
    document.addEventListener('selectstart', (e) => {
      if (this.dragging) e.preventDefault();
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      lastX = e.clientX;
      lastT = performance.now();
      this.vel = 0;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dt = Math.max((now - lastT) / 1000, 1 / 120);
      lastX = e.clientX;
      lastT = now;
      const d = dx * 0.9; // ~0.9° por pixel arrastado
      this.angle += d;
      this.vel = d / dt;
    });
    const end = () => {
      this.dragging = false;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  /**
   * Os dois quadros já carregados que "cercam" o ângulo pedido e quanto do segundo
   * misturar (0–1). Enquanto só parte dos quadros chegou, mistura entre os vizinhos
   * que existirem, então o giro já sai suave mesmo carregando.
   */
  _bracket(angle) {
    const pos = (((angle / DEG_PER_FRAME) % FRAMES) + FRAMES) % FRAMES;
    const base = Math.floor(pos);
    const wrap = (i) => ((i % FRAMES) + FRAMES) % FRAMES;
    const ready = (i) => this.images[wrap(i)]?.ready;
    let dLo = 0;
    while (dLo < FRAMES && !ready(base - dLo)) dLo++;
    if (dLo >= FRAMES) return null; // nada carregou ainda
    let dHi = 1;
    while (dHi < FRAMES && !ready(base + dHi)) dHi++;
    const lo = wrap(base - dLo);
    const hi = wrap(base + dHi);
    const span = dLo + dHi;
    return { lo, hi, frac: span > 0 ? (pos - base + dLo) / span : 0 };
  }

  _draw() {
    const br = this._bracket(this.angle);
    if (!br) return;
    const key = `${br.lo}:${br.hi}:${Math.round(br.frac * 64)}`;
    if (key === this.lastDrawn) return;
    this.lastDrawn = key;
    const { ctx, canvas } = this;
    const a = this.images[br.lo];
    const s = Math.min(canvas.width / a.naturalWidth, canvas.height / a.naturalHeight);
    const w = a.naturalWidth * s;
    const h = a.naturalHeight * s;
    const x = (canvas.width - w) / 2;
    const y = (canvas.height - h) / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Mistura de verdade entre os dois quadros: a·(1−f) + b·f (o modo "lighter" soma,
    // então o contorno não fica duplicado nem pisca na troca)
    const f = br.hi !== br.lo ? br.frac : 0;
    ctx.globalAlpha = 1 - f;
    ctx.drawImage(a, x, y, w, h);
    if (f > 0.004) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = f;
      ctx.drawImage(this.images[br.hi], x, y, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  /** Aparece com um fade suave (a primeira vez que ela chega ao final) */
  bloom() {
    if (this.bloomed) return;
    this.bloomed = true;
    if (this.reduced || !window.gsap) return;
    window.gsap.fromTo(
      this.canvas,
      { opacity: 0, scale: 0.94, filter: 'blur(8px)' },
      { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 2.4, ease: 'power2.out' }
    );
  }

  setActive(on) {
    if (on === this.active) return;
    this.active = on;
    if (on) {
      this.prev = performance.now();
      requestAnimationFrame(this._tick);
    }
  }

  _tick(now) {
    if (!this.active) return;
    const dt = Math.min((now - this.prev) / 1000, 0.05);
    this.prev = now;
    if (!this.dragging) {
      // a inércia do dedo vai se acalmando até voltar ao giro lento
      this.vel += (this.idle - this.vel) * (1 - Math.exp(-dt * 1.6));
      this.angle += this.vel * dt;
    }
    this._draw();
    requestAnimationFrame(this._tick);
  }
}
