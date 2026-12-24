import { EXPERIENCE_CONFIG } from './poem-data.js';
import { FramePlayer } from './frame-player.js';
import { DualAudioController } from './audio-controller.js';
import { createStarField } from './star-field.js';

/**
 * ============================================================================
 * ORQUESTRADOR PRINCIPAL DA EXPERIÊNCIA
 * ============================================================================
 * Conecta:
 * - Os textos/estrofes de `poem-data.js` ao HTML;
 * - O GSAP ScrollTrigger às 4 trilhas cinematográficas do `car-scene.js`;
 * - O áudio dual (`chill.mp3` -> `resenha-dos-amigos-pt2.mp3`) ao toque iOS;
 * - Os botões interativos (LED, 360°, Som e Surpresa Final).
 */

const dom = {
  introOverlay: document.getElementById('intro-overlay'),
  introTitle: document.getElementById('intro-title'),
  introSubtitle: document.getElementById('intro-subtitle'),
  loaderBarFill: document.getElementById('loader-bar-fill'),
  loaderText: document.getElementById('loader-text'),
  startBtn: document.getElementById('start-btn'),

  canvas: document.getElementById('car-canvas'),
  topHud: document.getElementById('top-hud'),
  btnLights: document.getElementById('btn-lights'),
  btnOrbit: document.getElementById('btn-orbit'),
  btnAudio: document.getElementById('btn-audio'),
  iconAudioOn: document.getElementById('icon-audio-on'),
  iconAudioOff: document.getElementById('icon-audio-off'),

  orbitBanner: document.getElementById('orbit-banner'),
  btnExitOrbit: document.getElementById('btn-exit-orbit'),
  scrollRailProgress: document.getElementById('scroll-rail-progress'),

  heroKicker: document.getElementById('hero-kicker'),
  heroHeading: document.getElementById('hero-heading'),
  heroLead: document.getElementById('hero-lead'),
  poemRunway: document.getElementById('poem-runway'),
  poemStage: document.getElementById('poem-stage'),

  finaleKicker: document.getElementById('finale-kicker'),
  finaleTitle: document.getElementById('finale-title'),
  finaleMessage: document.getElementById('finale-message'),
  btnResenha: document.getElementById('btn-resenha'),
  btnResenhaLabel: document.getElementById('btn-resenha-label'),
  resenhaReveal: document.getElementById('resenha-reveal'),
  resenhaJoke: document.getElementById('resenha-joke'),
  btnFinaleOrbit: document.getElementById('btn-finale-orbit'),
  btnReplayChill: document.getElementById('btn-replay-chill'),
  signatureText: document.getElementById('signature-text'),

  nowPlaying: document.getElementById('now-playing'),
  nowPlayingText: document.getElementById('now-playing-text'),
};

/** Céu estrelado da abertura (o mesmo céu volta no final, atrás do lírio). */
let introStars = null;
function setupIntroStars() {
  const canvas = document.getElementById('intro-stars');
  if (!canvas) return;
  introStars = createStarField(canvas);
  introStars.setActive(true);
}

function populatePoemAndTexts() {
  const { intro, hero, stanzas, finale } = EXPERIENCE_CONFIG;

  dom.introTitle.innerHTML = intro.titleHtml;
  // Nome na abertura ("Para Barbara," no título e no canto de cima)
  document.querySelectorAll('.dedication-name').forEach((el) => {
    el.textContent = intro.dedication;
  });
  setupIntroStars();
  dom.introSubtitle.textContent = intro.subtitle;
  dom.startBtn.querySelector('span').textContent = intro.buttonLabel;

  if (hero.kicker) dom.heroKicker.textContent = hero.kicker;
  else dom.heroKicker.remove(); // sem "Um poema para você"
  // Título letra a letra (para a entrada de cinema); a última palavra em itálico
  if (!hero.heading) dom.heroHeading.remove(); // poema sem título
  const heroWords = String(hero.heading || '').split(' ');
  dom.heroHeading.setAttribute('aria-label', hero.heading || '');
  dom.heroHeading.innerHTML = heroWords
    .map((word, i) => {
      const chars = [...word].map((c) => `<span class="ch">${escapeHtml(c)}</span>`).join('');
      const isLast = i === heroWords.length - 1 && heroWords.length > 1;
      return `<span class="hw${isLast ? ' hw--em' : ''}" aria-hidden="true">${chars}</span>`;
    })
    .join(' ');
  dom.heroLead.textContent = hero.lead;

  dom.finaleKicker.textContent = finale.kicker;
  // Título com palavras fortes e apagadas misturadas (estética editorial da abertura)
  if (finale.titleHtml) dom.finaleTitle.innerHTML = finale.titleHtml;
  else dom.finaleTitle.textContent = finale.title;
  dom.finaleMessage.textContent = finale.message;
  dom.btnResenhaLabel.textContent = finale.buttonLabel;
  if (finale.jokeMessage) dom.resenhaJoke.textContent = finale.jokeMessage;
  else dom.resenhaJoke.remove();
  dom.signatureText.textContent = finale.signature;

  // O poema mora num palco fixo no canto da tela: uma estrofe por vez, sem capítulos.
  // Cada palavra vira um <span> para se escrever conforme o scroll.
  // (Para destacar um verso de novo, ponha emphasis: [índice] na estrofe em poem-data.js.)
  const stanzasHtml = stanzas
    .map((stanza, index) => {
      const emphasis = new Set(stanza.emphasis || []);
      const linesHtml = stanza.lines
        .map((line, i) =>
          line.trim() === ''
            ? '<p class="poem-gap" aria-hidden="true"></p>' // linha vazia = respiro
            : `<p class="poem-line${emphasis.has(i) ? ' poem-line--em' : ''}">${splitWords(line)}</p>`
        )
        .join('');
      // closing pode ser um texto ou uma lista de linhas (ex.: ['Atenciosamente,', 'Ravi'])
      const closingHtml = stanza.closing
        ? `<p class="poem-closing">${[].concat(stanza.closing).map(escapeHtml).join('<br>')}</p>`
        : '';
      const noteHtml = stanza.note ? `<p class="poem-note">${escapeHtml(stanza.note)}</p>` : '';
      const isMusic = stanza.special === 'music';
      return `
        <div class="stanza${isMusic ? ' stanza--music' : ''}" data-index="${index}">
          <div class="poem-verses">${linesHtml}</div>
          ${closingHtml}
          ${noteHtml}
        </div>`;
    })
    .join('');
  const hasMusic = stanzas.some((s) => s.special === 'music');
  dom.poemStage.innerHTML =
    stanzasHtml + (hasMusic ? buildMusicCardHtml(EXPERIENCE_CONFIG.musicMoment) : '');
  // Sem a capa na pasta: fica a capa estilizada desenhada em CSS
  const img = dom.poemStage.querySelector('.album-cover-img');
  img?.addEventListener('error', () => img.remove());
}

/** Card "tocando agora" que sobe no verso da música (capa, faixa, equalizador, progresso). */
function buildMusicCardHtml(m = {}) {
  return `
    <div class="music-moment" aria-hidden="true">
      <div class="album-card">
        <div class="album-art">
          <div class="album-art-fallback"><span>${escapeHtml(m.artist || '')}</span></div>
          <img class="album-cover-img" src="${escapeHtml(m.coverPath || '')}" alt="" />
          <div class="album-vinyl"></div>
        </div>
        <div class="album-meta">
          <span class="album-kicker">Tocando agora</span>
          <strong class="album-track">${escapeHtml(m.track || '')}</strong>
          <span class="album-artist">${escapeHtml(m.artist || '')}${m.album ? ` · ${escapeHtml(m.album)}` : ''}</span>
          <div class="album-eq"><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div class="album-progress"><span></span></div>
        </div>
      </div>
    </div>`;
}

function splitWords(line) {
  return escapeHtml(line)
    .split(/(\s+)/)
    .map((t) => (!t || /^\s+$/.test(t) ? t : `<span class="w">${t}</span>`))
    .join('');
}

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Entrada do título letra a letra (se houver), logo depois do toque em Iniciar. */
function playHeroIntro() {
  const gsap = window.gsap;
  if (!gsap) return;
  const chars = document.querySelectorAll('.hero-heading .ch');
  const rest = document.querySelectorAll('.hero-kicker, .hero-lead, .scroll-cue');
  if (prefersReducedMotion()) return;
  gsap.fromTo(
    chars,
    { yPercent: 70, opacity: 0, filter: 'blur(10px)' },
    { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.4, ease: 'expo.out', stagger: 0.055, delay: 1.6 }
  );
  gsap.fromTo(rest, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out', stagger: 0.25, delay: chars.length ? 2.4 : 1.6 });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * O poema inteiro num só palco fixo (canto inferior da tela). Uma "pista" invisível de
 * scroll comanda uma timeline: cada estrofe se escreve palavra por palavra (saindo do
 * desfoque, inspirado no ScrollBlurTypography / OnScrollTextHighlight do Codrops), fica um
 * pouco na tela e se dissolve para a próxima entrar no mesmo lugar.
 * No verso da música, a leitura segura: o álbum aparece e a música troca para o BTS.
 */
function setupPoemRunway(audioCtrl, carScene, particles) {
  const gsap = window.gsap;
  const stage = dom.poemStage;
  const stanzaEls = [...stage.querySelectorAll('.stanza')];
  const album = stage.querySelector('.album-card');
  const reduced = prefersReducedMotion();
  const blur = (px) => (reduced ? 'blur(0px)' : `blur(${px}px)`);

  const LINE = 1; // unidades de scroll por verso
  const HOLD = 1.7; // estrofe completa parada na tela (tempo para respirar)
  const OUT = 1.4; // dissolve lento, como fade de cinema
  const MUSIC = 6; // verso do BTS segura por mais tempo
  const UNIT_SVH = 21; // 1 unidade = 21% da altura da tela de rolagem

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  const starts = [];
  let music = null;
  let t = 0.4;

  stanzaEls.forEach((el, i) => {
    const words = el.querySelectorAll('.w');
    const lines = el.querySelectorAll('.poem-line').length;
    const revealLen = lines * LINE;
    starts.push(t);

    tl.set(el, { autoAlpha: 1 }, t);
    const WORD = 1.1; // cada palavra leva mais tempo para "acordar": entrada mais macia
    const wordStagger = Math.max(revealLen - WORD, 0.1) / Math.max(words.length - 1, 1);

    // Cada palavra sai de um desfoque fundo (sempre na mesma cor, sem trocar de tom)
    tl.fromTo(
      words,
      { opacity: 0, y: 5, filter: blur(12) },
      {
        opacity: 1,
        y: 0,
        filter: blur(0),
        duration: WORD,
        ease: 'sine.out',
        stagger: wordStagger,
      },
      t
    );
    t += revealLen;

    // A assinatura ("Atenciosamente, Ravi") aparece como se fosse escrita, da esquerda para a direita
    const closing = el.querySelector('.poem-closing');
    const note = el.querySelector('.poem-note');
    if (closing) {
      tl.fromTo(
        closing,
        { opacity: 0, clipPath: 'inset(-20% 100% -20% 0)', filter: blur(4) },
        { opacity: 1, clipPath: 'inset(-20% 0% -20% 0)', filter: blur(0), duration: 2.4, ease: 'power1.inOut' },
        t + 0.3
      );
      t += 2.6;
    }
    if (note) {
      tl.fromTo(note, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.9 }, t);
      t += 0.9;
    }

    if (el.classList.contains('stanza--music') && album) {
      tl.fromTo(
        album,
        { autoAlpha: 0, y: -26, scale: 0.92 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.9, ease: 'power2.out' },
        t
      );
      tl.fromTo(album.querySelector('.album-progress span'), { scaleX: 0.04 }, { scaleX: 1, duration: MUSIC }, t);
      tl.to(album, { autoAlpha: 0, y: -18, scale: 0.96, duration: 0.8, ease: 'power2.in' }, t + MUSIC - 0.8);
      music = { in: t + 0.2, out: t + MUSIC - 0.3 };
      t += MUSIC;
    } else {
      t += HOLD;
    }

    if (i < stanzaEls.length - 1) {
      tl.to(el, { autoAlpha: 0, y: -14, filter: blur(9), duration: OUT, ease: 'sine.inOut' }, t);
      t += OUT * 0.8;
    }
  });
  t += 1.6; // a última estrofe fica um pouco antes do final chegar
  const total = t;
  // A timeline precisa durar exatamente `total` para o tempo bater com o scroll
  tl.to({}, { duration: Math.max(total - tl.duration(), 0.01) }, tl.duration());

  // HIPER SINCRONIZADO: o filme do carro anda preso a esta MESMA timeline (mesma
  // suavização do texto), então palavra e câmera se movem e param juntas.
  // Cada verso ganha um trecho igual do filme (a troca de verso = um movimento de
  // câmera) e, no verso do BTS, o carro congela enquanto a música toca.
  const musicLen = music ? music.out - music.in : 0;
  const moving = (time) => (music ? time - Math.min(Math.max(time - music.in, 0), musicLen) : time);
  const knots = starts.map((s, i) => [moving(s), i / starts.length]).concat([[moving(total), 1]]);
  const filmAt = (time) => {
    const m = moving(time);
    if (m <= knots[0][0]) return 0;
    for (let k = 1; k < knots.length; k++) {
      const [t1, p1] = knots[k];
      const [t0, p0] = knots[k - 1];
      if (m <= t1) return p0 + ((m - t0) / Math.max(t1 - t0, 1e-6)) * (p1 - p0);
    }
    return 1;
  };
  tl.eventCallback('onUpdate', () => carScene.setScrollProgress?.(filmAt(tl.time())));
  dom.poemRunway.style.height = `${Math.round(total * UNIT_SVH)}svh`;

  let inside = false;

  const setInside = async (next) => {
    if (next === inside) return;
    inside = next;
    document.body.classList.toggle('is-music-moment', next);
    const title = next ? await audioCtrl.enterMusicMoment() : await audioCtrl.exitMusicMoment();
    if (title) setNowPlaying(title);
  };

  // Só no 3D em tempo real: troca a trilha de câmera a cada estrofe
  const trackOrder = ['grandReveal', 'lowProwl', 'rearDrama', 'orbitalGlide'];
  let currentStanza = -1;

  const st = window.ScrollTrigger.create({
    trigger: dom.poemRunway,
    start: 'top 72%',
    end: 'bottom bottom',
    scrub: 0.7,
    animation: tl,
    onUpdate: (self) => {
      const time = self.progress * total;
      setInside(!!music && time >= music.in && time <= music.out);
      let idx = 0;
      while (idx + 1 < starts.length && starts[idx + 1] <= time) idx++;
      // Última estrofe ("Eu quero te fazer real…"): começam a cair luzinhas de Natal
      particles?.setSnow(idx === starts.length - 1 && time >= starts[idx]);
      if (idx !== currentStanza) {
        currentStanza = idx;
        if (carScene.transitionToTrack && !(carScene instanceof FramePlayer)) {
          activateTrack(carScene, trackOrder[idx % trackOrder.length]);
        }
      }
    },
    onLeave: () => particles?.setSnow(true), // segue nevando luzinhas no final
    onLeaveBack: () => {
      setInside(false);
      particles?.setSnow(false);
    },
  });

  return {
    // Trecho (em px de scroll) em que o filme do carro fica parado: o verso do BTS
    hold() {
      if (!music) return null;
      const len = st.end - st.start;
      return { start: st.start + (music.in / total) * len, len: ((music.out - music.in) / total) * len };
    },
  };
}

/** Atualiza o "tocando agora" e a tela de bloqueio / Central de Controle do iPhone. */
function setNowPlaying(title) {
  if (!title) return;
  dom.nowPlayingText.textContent = title;
  dom.nowPlaying.classList.remove('hidden');
  if ('mediaSession' in navigator && window.MediaMetadata) {
    const [artist, track] = String(title).includes(' · ') ? title.split(' · ') : ['', title];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.replace(/\s*🔊\s*$/, ''),
        artist,
        album: EXPERIENCE_CONFIG.hero.heading || 'Um poema para você',
      });
    } catch {
      /* navegador sem suporte completo: tudo bem */
    }
  }
}

/**
 * Se ela parar de rolar no meio do poema, depois de alguns segundos aparece
 * um convite discreto para continuar. Some no primeiro movimento.
 */
function setupIdleHint() {
  const hint = document.getElementById('idle-hint');
  if (!hint) return;
  let timer = 0;
  const arm = () => {
    hint.classList.remove('is-visible');
    clearTimeout(timer);
    timer = setTimeout(() => {
      const reading = document.body.classList.contains('is-reading');
      const nearEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 40;
      if (reading && !nearEnd) hint.classList.add('is-visible');
    }, 5500);
  };
  window.addEventListener('scroll', arm, { passive: true });
  arm();
}

/**
 * Final: o filme do carro se dissolve no mesmo céu estrelado da abertura e um lírio
 * branco 3D desabrocha. O módulo 3D só é baixado quando ela está chegando perto do fim.
 */
function setupNightFinale() {
  const night = document.getElementById('night-sky');
  const lilyCanvas = document.getElementById('lily-canvas');
  if (!night || !lilyCanvas) return;
  const stars = createStarField(document.getElementById('sky-stars'));
  let lily = null;
  let loading = null;
  const ensureLily = () =>
    (loading ??= import('./lily-frames.js')
      .then(({ LilyScene }) => {
        lily = new LilyScene(lilyCanvas);
        if (new URLSearchParams(location.search).has('debug')) window.__lily = lily;
        return lily;
      })
      .catch((err) => console.warn('[Lírio] não carregou:', err)));

  // Baixa o lírio com antecedência, enquanto ela ainda lê o fim do poema
  window.ScrollTrigger.create({ trigger: '#finale-section', start: 'top 300%', onEnter: () => ensureLily() });

  let wantOn = false;
  window.gsap.fromTo(
    night,
    { autoAlpha: 0 },
    {
      autoAlpha: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#finale-section',
        // começa só quando o poema já está saindo de cena, para o botão do lírio não cobrir o texto
        start: 'top 78%',
        end: 'top 32%',
        scrub: 0.6,
        onUpdate: (self) => {
          wantOn = self.progress > 0.01;
          stars.setActive(wantOn);
          if (wantOn) {
            ensureLily().then((l) => {
              if (!l) return;
              l.setActive(wantOn);
              if (self.progress > 0.55) l.bloom();
            });
          } else {
            lily?.setActive(false);
          }
        },
      },
    }
  );
}

function setupScrollChoreography(carScene, audioCtrl, particles) {
  if (typeof window.gsap === 'undefined' || typeof window.ScrollTrigger === 'undefined') {
    console.warn('[GSAP] GSAP/ScrollTrigger não carregado.');
    return;
  }

  window.gsap.registerPlugin(window.ScrollTrigger);

  // A pista do poema define a altura da página: precisa vir antes dos outros gatilhos
  const runway = setupPoemRunway(audioCtrl, carScene, particles);
  setupIdleHint();

  // Barra lateral de progresso do poema
  window.ScrollTrigger.create({
    trigger: '#story-scroll',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      dom.scrollRailProgress.style.height = `${Math.round(self.progress * 100)}%`;
      // O filme do carro anda junto com a timeline do poema (ver setupPoemRunway)
    },
  });

  // Escurece a parte de baixo da tela só enquanto há poema para ler
  window.ScrollTrigger.create({
    trigger: dom.poemRunway,
    start: 'top 80%',
    end: 'bottom 70%',
    toggleClass: { targets: document.body, className: 'is-reading' },
    onToggle: (self) => particles?.setDust(self.isActive), // poeira de luz só durante o poema
  });

  // Quando o final chega, o palco do poema se despede
  // (só opacidade: mover o palco tiraria o card do álbum do topo da tela)
  window.gsap.to(dom.poemStage, {
    autoAlpha: 0,
    ease: 'none',
    scrollTrigger: { trigger: '#finale-section', start: 'top 98%', end: 'top 62%', scrub: true },
  });

  setupNightFinale();

  // O título sai de cena devagar quando ela começa a descer
  window.gsap.to('.hero-block', {
    opacity: 0,
    y: -40,
    filter: 'blur(6px)',
    ease: 'none',
    scrollTrigger: { trigger: '.hero-section', start: 'top top', end: '+=55%', scrub: true },
  });

  // Para cada seção, sincroniza a entrada do texto + troca cinematográfica da câmera 3D
  const sections = document.querySelectorAll('.story-section');
  sections.forEach((section) => {
    const trackKey = section.dataset.track || 'grandReveal';
    const card = section.querySelector('.story-card');

    if (card) {
      window.gsap.fromTo(
        card,
        { opacity: 0, y: 34 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: section,
            start: 'top 76%',
            toggleActions: 'play none none reverse',
          },
        }
      );
    }

    window.ScrollTrigger.create({
      trigger: section,
      start: 'top 55%',
      end: 'bottom 45%',
      onEnter: () => activateTrack(carScene, trackKey),
      onEnterBack: () => activateTrack(carScene, trackKey),
    });
  });
}

function activateTrack(carScene, trackKey) {
  carScene.transitionToTrack(trackKey, 1.65, 'power2.inOut');
}

async function init() {
  // Trava o scroll até a pessoa tocar em "Iniciar Experiência"
  document.body.classList.add('is-locked');
  populatePoemAndTexts();
  // O título só aparece na entrada de cinema, depois do toque em "Iniciar"
  if (window.gsap && !prefersReducedMotion()) {
    window.gsap.set('.hero-heading .ch, .hero-kicker, .hero-lead, .scroll-cue', { opacity: 0 });
  }

  // Quadros pré-renderizados no Blender (qualidade de foto). Se não existirem, cai no
  // 3D em tempo real (Three.js), que só é baixado nesse caso.
  const params = new URLSearchParams(location.search);
  const useFrames = !params.has('realtime') && (await FramePlayer.isAvailable(EXPERIENCE_CONFIG.frames));
  let carScene;
  if (useFrames) {
    carScene = new FramePlayer(dom.canvas, EXPERIENCE_CONFIG);
    // Faróis acendem dentro do filme e não há 360°: esconde esses botões
    [dom.btnLights, dom.btnOrbit, dom.btnFinaleOrbit].forEach((el) => el?.classList.add('hidden'));
  } else {
    const { CarExperienceScene } = await import('./car-scene.js');
    carScene = new CarExperienceScene(dom.canvas, EXPERIENCE_CONFIG);
  }
  const audioCtrl = new DualAudioController(EXPERIENCE_CONFIG.audio);
  // Partículas (bolinhas de luz, poeira, confete) desligadas a pedido: ficava brega.
  // Para religar: import { Particles } from './fx-particles.js' e `new Particles()` aqui.
  const particles = null;

  carScene.startRenderLoop();
  // Só para depuração no navegador: abra a página com ?debug
  if (new URLSearchParams(location.search).has('debug')) {
    window.__carScene = carScene;
    window.__audio = audioCtrl;
    window.__particles = particles;
  }

  // Carrega modelo 3D (.glb ou fallback procedural) e checa áudios em paralelo
  await Promise.all([
    carScene.loadVehicle((pct, message) => {
      dom.loaderBarFill.style.width = `${pct}%`;
      dom.loaderText.textContent = message;
    }),
    audioCtrl.probeAudioFiles(),
  ]);

  // O crédito CC BY do modelo 3D não aparece mais na tela: fica em CREDITOS.md na raiz do projeto.

  // Libera o botão de entrada cinematográfica
  dom.startBtn.disabled = false;
  dom.loaderText.textContent = 'Tudo pronto para começar';

  // --------------------------------------------------------------------------
  // EVENTO 1: INICIAR EXPERIÊNCIA (Desbloqueia áudio no iPhone + Reveal GSAP)
  // --------------------------------------------------------------------------
  dom.startBtn.addEventListener('click', async () => {
    const trackTitle = await audioCtrl.playChill();
    setNowPlaying(trackTitle);

    // Wipe-down cinematográfico inspirado no threejs-3d-car-viewer
    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(dom.introOverlay, {
        yPercent: -100,
        opacity: 0,
        duration: 1.05,
        ease: 'power3.inOut',
        onComplete: () => {
          dom.introOverlay.classList.add('hidden');
          introStars?.setActive(false);
          // o mesmo céu continua atrás do carro
          const stageCanvas = document.getElementById('stage-stars');
          if (stageCanvas) createStarField(stageCanvas).setActive(true);
          document.body.classList.remove('is-locked');
          dom.topHud.classList.add('is-visible');
          setupScrollChoreography(carScene, audioCtrl, particles);
          if (window.ScrollTrigger) {
            window.ScrollTrigger.refresh();
          }
        },
      });
    } else {
      dom.introOverlay.classList.add('hidden');
      document.body.classList.remove('is-locked');
      dom.topHud.classList.add('is-visible');
    }

    carScene.playEntranceReveal();
    playHeroIntro();
  });

  // --------------------------------------------------------------------------
  // EVENTO 2: ALTERNAR FARÓIS LED & AMBIENT LIGHTING ESMERALDA
  // --------------------------------------------------------------------------
  let lightsEnabled = true;
  dom.btnLights.addEventListener('click', () => {
    lightsEnabled = !lightsEnabled;
    dom.btnLights.setAttribute('aria-pressed', String(lightsEnabled));
    carScene.setHeadlights(lightsEnabled);
  });

  // --------------------------------------------------------------------------
  // EVENTO 3: MODO MANUAL 360° (ORBITCONTROLS COM O DEDO)
  // --------------------------------------------------------------------------
  const toggleOrbit = (forceState) => {
    const next = typeof forceState === 'boolean' ? forceState : !carScene.isOrbitMode;
    carScene.setOrbitMode(next);
    document.body.classList.toggle('is-orbit-mode', next);
    dom.orbitBanner.classList.toggle('hidden', !next);
    dom.btnOrbit.setAttribute('aria-pressed', String(next));
  };

  dom.btnOrbit.addEventListener('click', () => toggleOrbit());
  dom.btnExitOrbit.addEventListener('click', () => toggleOrbit(false));
  dom.btnFinaleOrbit.addEventListener('click', () => toggleOrbit(true));

  // --------------------------------------------------------------------------
  // EVENTO 4: SILENCIAR / ATIVAR ÁUDIO
  // --------------------------------------------------------------------------
  dom.btnAudio.addEventListener('click', () => {
    const muted = audioCtrl.toggleMute();
    dom.btnAudio.setAttribute('aria-pressed', String(!muted));
    dom.iconAudioOn.classList.toggle('hidden', muted);
    dom.iconAudioOff.classList.toggle('hidden', !muted);
    dom.nowPlaying.classList.toggle('is-muted', muted);
  });

  // --------------------------------------------------------------------------
  // EVENTO 5: SURPRESA FINAL — "RESENHA DOS AMIGOS PT. 2" 🔊😂
  // --------------------------------------------------------------------------
  dom.btnResenha.addEventListener('click', async () => {
    const title = await audioCtrl.playResenha();
    setNowPlaying(title);
    dom.btnResenha.classList.add('is-party');
    dom.btnResenhaLabel.textContent = EXPERIENCE_CONFIG.finale.buttonActiveLabel;
    dom.resenhaReveal.classList.remove('hidden');
    carScene.setPartyMode(true);
  });

  const backToCalm = async () => {
    const title = await audioCtrl.playChill();
    setNowPlaying(title);
    dom.btnResenha.classList.remove('is-party');
    dom.btnResenhaLabel.textContent = EXPERIENCE_CONFIG.finale.buttonLabel;
    carScene.setPartyMode(false);
  };
  dom.btnReplayChill.addEventListener('click', backToCalm);

  // --------------------------------------------------------------------------
  // EVENTO 6: LER DE NOVO — escurece, volta ao começo num corte e reacende
  // --------------------------------------------------------------------------
  document.getElementById('btn-read-again')?.addEventListener('click', async () => {
    const veil = document.getElementById('veil');
    veil.classList.add('is-on');
    await new Promise((r) => setTimeout(r, 700));
    if (audioCtrl.currentMode === 'resenha') backToCalm();
    window.scrollTo(0, 0);
    window.ScrollTrigger?.update();
    await new Promise((r) => setTimeout(r, 250));
    veil.classList.remove('is-on');
  });

  // --------------------------------------------------------------------------
  // EVENTO 7: saiu do Safari / bloqueou a tela → a música pausa; voltou → continua
  // --------------------------------------------------------------------------
  document.addEventListener('visibilitychange', () => {
    audioCtrl.setPaused?.(document.hidden);
  });
}

window.addEventListener('DOMContentLoaded', init);
