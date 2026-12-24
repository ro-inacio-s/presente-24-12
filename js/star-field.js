/**
 * Céu estrelado em canvas 2D: estrelas finas (algumas azuladas) e uma parte delas
 * piscando devagar. Só anima enquanto estiver ativo, para não gastar bateria.
 */
export function createStarField(canvas, { density = 700 } = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let stars = [];
  let running = false;
  let raf = 0;

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const count = Math.round((w * h) / density);
    stars = Array.from({ length: count }, () => {
      const big = Math.random() < 0.06;
      return {
        x: Math.random() * w,
        y: Math.random() * h * 0.92,
        r: big ? 0.9 + Math.random() * 0.8 : 0.25 + Math.random() * 0.55,
        a: big ? 0.7 + Math.random() * 0.3 : 0.25 + Math.random() * 0.5,
        tw: Math.random() < 0.3 ? 0.6 + Math.random() * 1.6 : 0, // velocidade do piscar
        ph: Math.random() * Math.PI * 2,
        blue: Math.random() < 0.35,
      };
    });
    if (!running) draw(0);
  };

  function draw(time) {
    const t = time / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      const a = s.tw ? s.a * (0.55 + 0.45 * Math.sin(s.ph + t * s.tw)) : s.a;
      ctx.fillStyle = s.blue ? `rgba(190, 215, 255, ${a})` : `rgba(255, 252, 240, ${a})`;
      if (s.r > 0.9) {
        ctx.shadowColor = 'rgba(200, 225, 255, 0.9)';
        ctx.shadowBlur = 6;
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  const loop = (time) => {
    if (!running) return;
    draw(time);
    raf = requestAnimationFrame(loop);
  };

  resize();
  window.addEventListener('resize', resize);

  return {
    setActive(on) {
      if (reduced) return;
      if (on && !running) {
        running = true;
        raf = requestAnimationFrame(loop);
      } else if (!on && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    },
    resize,
  };
}
