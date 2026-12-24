/**
 * ============================================================================
 * FILME PRÉ-RENDERIZADO CONTROLADO PELO SCROLL (Blender Cycles, ray tracing)
 * ============================================================================
 * O carro foi renderizado offline no Blender como um filme curto
 * (assets/frames/film_0000.webp ...):
 *   0 → introEnd   o carro "acorda": LED diurno pisca, faróis acendem (toca sozinho no "Iniciar")
 *   introEnd → fim  câmera de cinema: farol, roda, lateral, traseira, plano final
 * Durante o poema, a posição do scroll escolhe o quadro (estilo páginas da Apple).
 * Qualidade de foto em qualquer celular, sem GPU pesada.
 * Tem a mesma interface do CarExperienceScene (main.js troca um pelo outro).
 */

export class FramePlayer {
  /** Confere se os quadros existem (senão main.js usa o 3D em tempo real). */
  static async isAvailable(cfg) {
    if (!cfg || cfg.enabled === false) return false;
    try {
      const res = await fetch(FramePlayer.urlFor(cfg, 0), { method: 'HEAD' });
      return res.ok;
    } catch {
      return false;
    }
  }

  static urlFor(cfg, i) {
    return `${cfg.path}${String(i).padStart(cfg.digits ?? 4, '0')}.${cfg.ext ?? 'webp'}`;
  }

  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;
    this.cfg = config.frames;
    this.count = this.cfg.count;
    this.introEnd = this.cfg.introEnd ?? 0;
    this.shots = this.cfg.shots || [];
    // alpha: true — o filme tem fundo transparente e o céu estrelado fica atrás do canvas
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.images = new Array(this.count).fill(null);

    this.isOrbitMode = false;
    this.isPartyMode = false;
    this.isRealGlbLoaded = true; // mesmo modelo (o crédito CC BY continua valendo)
    this.supportsHeadlights = false;
    this.supportsOrbit = false;
    this.introDone = false;
    this.state = { frame: 0 };
    this.scrollTarget = this.introEnd;
    this.elapsed = 0;
    this.hudLabelEl = null;
    this._lastLabel = '';

    this._resize = this._resize.bind(this);
    window.addEventListener('resize', this._resize);
    this._resize();
  }

  getTrackLabel() {
    return null; // no filme o selo do topo segue o plano atual (ver _updateLabel)
  }

  // ---------------------------------------------------------------- carregamento
  /** Prioridade: abertura inteira (faróis acendendo), depois a cada 16, 8, 4, 2 e 1 quadro. */
  loadVehicle(onProgress = () => {}) {
    const order = [];
    const seen = new Set();
    const push = (i) => {
      if (i < 0 || i >= this.count || seen.has(i)) return;
      seen.add(i);
      order.push(i);
    };
    // Abertura a cada 2 quadros (a mistura entre vizinhos cobre o meio), depois o resto
    for (let i = 0; i <= this.introEnd; i += 2) push(i);
    push(this.introEnd);
    const introCount = order.length;
    [32, 16, 8, 4, 2, 1].forEach((step) => {
      for (let i = this.introEnd; i < this.count; i += step) push(i);
    });
    for (let i = 1; i < this.introEnd; i += 2) push(i);
    push(this.count - 1);
    // Libera quando a abertura + 1/8 do filme chegaram; o resto carrega enquanto ela lê
    const readyAt = Math.min(order.length, introCount + Math.ceil((this.count - this.introEnd) / 8));
    let loaded = 0;

    return new Promise((resolve) => {
      let resolved = false;
      let next = 0;
      const startOne = () => {
        if (next >= order.length) return;
        const idx = order[next++];
        const img = new Image();
        img.decoding = 'async';
        img.onload = img.onerror = () => {
          if (img.naturalWidth) this.images[idx] = img;
          loaded++;
          if (!resolved) {
            onProgress(Math.round((Math.min(loaded, readyAt) / readyAt) * 100), 'Polindo a pintura…');
            if (loaded >= readyAt) {
              resolved = true;
              onProgress(100, 'Pronto');
              resolve();
            }
          }
          startOne();
        };
        img.src = FramePlayer.urlFor(this.cfg, idx);
      };
      for (let k = 0; k < 6; k++) startOne();
    });
  }

  /** Quadro carregado mais próximo (enquanto os intermediários ainda chegam). */
  _imageNear(i) {
    for (let d = 0; d < this.count; d++) {
      const a = this.images[i + d];
      if (a) return a;
      const b = this.images[i - d];
      if (b) return b;
    }
    return null;
  }

  // ---------------------------------------------------------------- controle
  /** "Iniciar": toca a abertura sozinho — o carro acende LED e faróis. */
  playEntranceReveal() {
    const done = () => {
      this.introDone = true;
    };
    if (typeof window.gsap === 'undefined') {
      this.state.frame = this.introEnd;
      done();
      return;
    }
    window.gsap.fromTo(
      this.state,
      { frame: 0 },
      { frame: this.introEnd, duration: this.cfg.introSeconds ?? 4.2, ease: 'power1.inOut', onComplete: done }
    );
  }

  /** Progresso do poema (0 → 1) vira posição no filme. */
  setScrollProgress(p) {
    const t = Math.min(Math.max(p, 0), 1);
    this.scrollTarget = this.introEnd + t * (this.count - 1 - this.introEnd);
  }

  transitionToTrack() {
    /* No filme a câmera segue o scroll contínuo (setScrollProgress) */
  }

  setHeadlights() {
    /* Faróis acendem dentro do próprio filme */
  }

  setOrbitMode() {
    /* Sem 360° no filme */
  }

  setPartyMode(enabled) {
    this.isPartyMode = enabled;
  }

  _updateLabel(frame) {
    if (!this.hudLabelEl || !this.shots.length) return;
    let label = this.shots[0][1];
    for (const [start, text] of this.shots) if (frame >= start) label = text;
    if (label !== this._lastLabel) {
      this._lastLabel = label;
      this.hudLabelEl.textContent = label;
    }
  }

  // ---------------------------------------------------------------- desenho
  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * dpr);
    this.canvas.height = Math.round(window.innerHeight * dpr);
  }

  /** Celular em pé: preenche a tela. Computador: imagem inteira na altura, laterais desfocadas. */
  _drawImage(img, alpha, zoom) {
    const { width: W, height: H } = this.canvas;
    const ir = img.naturalWidth / img.naturalHeight;
    const sr = W / H;
    let dw;
    let dh;
    if (sr <= ir * 1.35) {
      if (sr > ir) {
        dw = W;
        dh = W / ir;
      } else {
        dh = H;
        dw = H * ir;
      }
    } else {
      dh = H;
      dw = H * ir;
    }
    dw *= zoom;
    dh *= zoom;
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(img, (W - dw) / 2, (H - dh) * 0.4, dw, dh);
    this.ctx.globalAlpha = 1;
  }

  _render() {
    const ctx = this.ctx;
    const { width: W, height: H } = this.canvas;
    const f = Math.min(Math.max(this.state.frame, 0), this.count - 1);
    const i0 = Math.floor(f);
    const frac = f - i0;
    const a = this._imageNear(i0);
    if (!a) return;
    const b = i0 + 1 < this.count ? this._imageNear(i0 + 1) : null;
    this._updateLabel(f);

    // O filme tem fundo transparente: o céu estrelado do site aparece por trás
    ctx.clearRect(0, 0, W, H);
    // "Respiração" de câmera na mão: zoom mínimo e lento, o quadro nunca fica morto
    const zoom = 1.012 + Math.sin(this.elapsed * 0.4) * 0.008;
    // Mistura de verdade entre os dois quadros vizinhos: a·(1−f) + b·f ("lighter" soma),
    // então com fundo transparente o contorno não duplica nem pisca na troca
    const mix = b && b !== a ? frac : 0;
    this._drawImage(a, 1 - mix, zoom);
    if (mix > 0.004) {
      ctx.globalCompositeOperation = 'lighter';
      this._drawImage(b, mix, zoom);
      ctx.globalCompositeOperation = 'source-over';
    }

    if (this.isPartyMode) {
      const beat = 0.5 + 0.5 * Math.sin(this.elapsed * 7.8);
      const g = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, H * 0.55);
      g.addColorStop(0, `rgba(120, 165, 255, ${0.1 + beat * 0.22})`);
      g.addColorStop(1, 'rgba(120, 165, 255, 0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  startRenderLoop() {
    let last = performance.now();
    const tick = (now) => {
      requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      this.elapsed += dt;
      if (this.introDone) {
        // O alvo já vem suavizado pela timeline do poema; aqui só um amortecimento
        // curtinho (~40 ms) para o carro não ficar para trás do texto
        this.state.frame += (this.scrollTarget - this.state.frame) * (1 - Math.pow(1e-12, dt));
      }
      this._render();
    };
    requestAnimationFrame(tick);
  }
}
