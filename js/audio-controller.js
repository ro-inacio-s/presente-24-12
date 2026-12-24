/**
 * ============================================================================
 * CONTROLADOR DE ÁUDIO DUAL (OTIMIZADO PARA IPHONE / iOS SAFARI)
 * ============================================================================
 * Por que este módulo foi projetado assim?
 * 1. O iOS Safari exige um toque real do usuário para desbloquear áudio.
 * 2. No iOS, `audioElement.volume` é somente-leitura (o sistema ignora);
 *    por isso usamos Web Audio API (`GainNode`) para criar fade-in / crossfade
 *    profissionais que funcionam de verdade no iPhone 15/16/17!
 * 3. Suporta seus arquivos reais:
 *    - `./assets/audio/chill.mp3` (durante o poema)
 *    - `./assets/audio/resenha-dos-amigos-pt2.mp3` (surpresa engraçada no final)
 * 4. Enquanto você ainda não coloca os .mp3 na pasta, ele usa um pad chill
 *    sintético super agradável como fallback para você já testar tudo hoje.
 */

export class DualAudioController {
  constructor(audioConfig) {
    this.config = audioConfig;
    this.ctx = null;
    this.masterGain = null;

    this.isMuted = false;
    this.currentMode = 'none'; // 'chill' | 'resenha'

    this.chillAudio = null;
    this.resenhaAudio = null;
    this.chillGain = null;
    this.resenhaGain = null;

    this.hasChillFile = false;
    this.hasResenhaFile = false;
    this.synthNodes = null;
  }

  /**
   * Verifica via HEAD request se os arquivos .mp3 já foram adicionados na pasta.
   */
  async probeAudioFiles() {
    this.hasChillFile = await this._fileExists(this.config.chillPath);
    this.hasResenhaFile = await this._fileExists(this.config.resenhaPath);
    this.hasBtsFile = this.config.btsPath ? await this._fileExists(this.config.btsPath) : false;

    if (!this.hasChillFile) {
      console.info(
        `[Áudio] ${this.config.chillPath} ainda não adicionado. Usando ambiente chill procedural de reserva.`
      );
    }
    if (!this.hasResenhaFile) {
      console.info(
        `[Áudio] ${this.config.resenhaPath} ainda não adicionado. Coloque o MP3 na pasta assets/audio/ para tocar a música original.`
      );
    }
  }

  async _fileExists(url) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * Deve ser chamado DENTRO do evento de clique/toque do usuário (ex: Iniciar Experiência).
   */
  _ensureAudioContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    // iPhone com a chave de silencioso ligada corta o Web Audio por padrão.
    // 'playback' faz a música tocar como um player de mídia (iOS 16.4+).
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {
      // navegador sem suporte: segue normalmente
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.9, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    // Prepara elemento de áudio Chill se o arquivo MP3 existir
    if (this.hasChillFile) {
      this.chillAudio = new Audio(this.config.chillPath);
      this.chillAudio.loop = true;
      this.chillAudio.preload = 'auto';
      this.chillAudio.playsInline = true;
      this.chillAudio.crossOrigin = 'anonymous';

      const src = this.ctx.createMediaElementSource(this.chillAudio);
      this.chillGain = this.ctx.createGain();
      this.chillGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      src.connect(this.chillGain);
      this.chillGain.connect(this.masterGain);
    }

    // Faixa do BTS (verso da música)
    if (this.hasBtsFile) {
      this.btsAudio = new Audio(this.config.btsPath);
      this.btsAudio.loop = true;
      this.btsAudio.preload = 'auto';
      this.btsAudio.playsInline = true;
      this.btsAudio.crossOrigin = 'anonymous';
      const src = this.ctx.createMediaElementSource(this.btsAudio);
      this.btsGain = this.ctx.createGain();
      this.btsGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      src.connect(this.btsGain);
      this.btsGain.connect(this.masterGain);
    }

    // Prepara elemento de áudio Resenha dos Amigos Pt. 2 se o arquivo MP3 existir
    if (this.hasResenhaFile) {
      this.resenhaAudio = new Audio(this.config.resenhaPath);
      this.resenhaAudio.loop = true;
      this.resenhaAudio.preload = 'auto';
      this.resenhaAudio.playsInline = true;
      this.resenhaAudio.crossOrigin = 'anonymous';

      const src = this.ctx.createMediaElementSource(this.resenhaAudio);
      this.resenhaGain = this.ctx.createGain();
      this.resenhaGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      src.connect(this.resenhaGain);
      this.resenhaGain.connect(this.masterGain);
    }
  }

  /**
   * Inicia a trilha CHILL com fade-in suave.
   */
  async playChill() {
    this._ensureAudioContext();
    this._primeBts();
    this.currentMode = 'chill';
    const now = this.ctx.currentTime;

    // Para a música Resenha com fade-out se estiver tocando
    if (this.resenhaAudio && !this.resenhaAudio.paused) {
      this.resenhaGain.gain.cancelScheduledValues(now);
      this.resenhaGain.gain.setTargetAtTime(0.0001, now, 0.35);
      setTimeout(() => {
        if (this.currentMode !== 'resenha') this.resenhaAudio.pause();
      }, 1200);
    }
    this._stopSynth();

    if (this.hasChillFile && this.chillAudio) {
      try {
        await this.chillAudio.play();
        this.chillGain.gain.cancelScheduledValues(now);
        this.chillGain.gain.setValueAtTime(0.0001, now);
        this.chillGain.gain.exponentialRampToValueAtTime(this.config.chillVolume ?? 0.85, now + 2.2);
      } catch (e) {
        console.warn('[Áudio] Não foi possível reproduzir chill.mp3:', e);
      }
      return this.config.chillTitle;
    }

    // Sem o .mp3: silêncio (o pad sintético só toca se synthFallback: true no config)
    if (!this.config.synthFallback) return null;
    this._startAmbientChillSynth();
    return `${this.config.chillTitle} (Ambiente)`;
  }

  /**
   * No iPhone, um <audio> só pode tocar sozinho depois (no scroll) se já tiver
   * tocado uma vez dentro de um toque. Toca mudo por um instante e pausa.
   */
  _primeBts() {
    if (!this.btsAudio || this._btsPrimed) return;
    this._btsPrimed = true;
    const p = this.btsAudio.play();
    if (p && p.then) {
      p.then(() => {
        if (this.currentMode !== 'bts') this.btsAudio.pause();
      }).catch(() => {});
    }
  }

  /** Leva um ganho até `target` numa curva suave de constante `tau` (crossfade de DJ). */
  _glide(gain, target, tau, delay = 0) {
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.setTargetAtTime(Math.max(target, 0.0001), now + delay, tau);
  }

  /**
   * Verso da música: a música do poema vai saindo enquanto o BTS entra,
   * as duas se cruzando por ~3 s.
   */
  async enterMusicMoment() {
    if (!this.ctx || !this.btsAudio || this.currentMode === 'resenha') return null;
    if (this.currentMode === 'bts') return this.config.btsTitle;
    this.currentMode = 'bts';
    clearTimeout(this._btsPauseT);
    if (this.btsAudio.paused) {
      // Sempre entra direto no refrão
      this.btsAudio.currentTime = this.config.btsStartAt || 0;
      try {
        await this.btsAudio.play();
      } catch (e) {
        console.warn('[Áudio] Não foi possível tocar bts.mp3:', e);
        this.currentMode = 'chill';
        return null;
      }
    }
    this._glide(this.btsGain, this.config.btsVolume ?? 0.9, 0.7, 0.15);
    if (this.chillGain) {
      this._glide(this.chillGain, 0.0001, 0.9);
      clearTimeout(this._chillPauseT);
      this._chillPauseT = setTimeout(() => {
        if (this.currentMode === 'bts' && this.chillAudio) this.chillAudio.pause();
      }, 6000);
    }
    this._stopSynth();
    return this.config.btsTitle;
  }

  /** Saindo do verso: o BTS some em degradê e a música do poema volta de onde parou. */
  async exitMusicMoment() {
    if (this.currentMode !== 'bts') return null;
    this.currentMode = 'chill';
    this._glide(this.btsGain, 0.0001, 1.3);
    clearTimeout(this._btsPauseT);
    this._btsPauseT = setTimeout(() => {
      if (this.currentMode !== 'bts') this.btsAudio.pause();
    }, 7000);
    if (this.chillAudio) {
      clearTimeout(this._chillPauseT);
      try {
        if (this.chillAudio.paused) await this.chillAudio.play();
      } catch {
        /* segue sem a música do poema */
      }
      this._glide(this.chillGain, this.config.chillVolume ?? 0.85, 1.4, 0.9);
      return this.config.chillTitle;
    }
    return null;
  }

  /**
   * Faz a transição surpresa para "Resenha dos Amigos Pt. 2"!
   */
  async playResenha() {
    this._ensureAudioContext();
    this.currentMode = 'resenha';
    const now = this.ctx.currentTime;
    if (this.btsAudio && !this.btsAudio.paused) {
      this._glide(this.btsGain, 0.0001, 0.2);
      setTimeout(() => this.btsAudio.pause(), 900);
    }

    // Fade-out rápido na música chill para dar o efeito cômico da virada
    if (this.chillAudio && !this.chillAudio.paused) {
      this.chillGain.gain.cancelScheduledValues(now);
      this.chillGain.gain.setTargetAtTime(0.0001, now, 0.2);
      setTimeout(() => {
        if (this.currentMode !== 'chill') this.chillAudio.pause();
      }, 800);
    }
    this._stopSynth();

    if (this.hasResenhaFile && this.resenhaAudio) {
      try {
        this.resenhaAudio.currentTime = 0;
        await this.resenhaAudio.play();
        this.resenhaGain.gain.cancelScheduledValues(now);
        this.resenhaGain.gain.setValueAtTime(0.0001, now);
        this.resenhaGain.gain.exponentialRampToValueAtTime(this.config.resenhaVolume ?? 1, now + 0.65);
      } catch (e) {
        console.warn('[Áudio] Não foi possível reproduzir resenha-dos-amigos-pt2.mp3:', e);
      }
      return this.config.resenhaTitle;
    }

    // Fallback curto caso o MP3 ainda não tenha sido colocado na pasta
    this._playPartyChimeFallback();
    return 'Adicione resenha-dos-amigos-pt2.mp3 em assets/audio/';
  }

  /**
   * Página escondida (outro app, tela bloqueada): pausa o que estiver tocando.
   * Voltou: retoma do mesmo ponto. Se o iPhone exigir um toque, retoma no próximo toque.
   */
  setPaused(hidden) {
    if (!this.ctx) return;
    const els = [this.chillAudio, this.btsAudio, this.resenhaAudio].filter(Boolean);
    if (hidden) {
      this._resumeList = els.filter((a) => !a.paused);
      this._resumeList.forEach((a) => a.pause());
      return;
    }
    const list = this._resumeList || [];
    this._resumeList = null;
    const resume = () => {
      this.ctx.resume?.();
      return Promise.all(list.map((a) => a.play()));
    };
    resume().catch(() => {
      const retry = () => {
        resume().catch(() => {});
        window.removeEventListener('touchend', retry);
        window.removeEventListener('click', retry);
      };
      window.addEventListener('touchend', retry, { once: true });
      window.addEventListener('click', retry, { once: true });
    });
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0.0001 : 0.9, now, 0.12);
    }
    return this.isMuted;
  }

  /**
   * Sintetizador ambiente chill de reserva (som de piano elétrico / pad lo-fi suave)
   */
  _startAmbientChillSynth() {
    if (!this.ctx) return;
    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    padGain.gain.exponentialRampToValueAtTime(0.14, this.ctx.currentTime + 2.4);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, this.ctx.currentTime);
    filter.Q.setValueAtTime(1.2, this.ctx.currentTime);

    padGain.connect(filter);
    filter.connect(this.masterGain);

    // Acorde suave Em9 (E3, B3, D4, F#4) — combina com estética noturna esmeralda
    const freqs = [164.81, 246.94, 293.66, 369.99];
    const oscs = freqs.map((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, this.ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 4, this.ctx.currentTime);
      osc.connect(padGain);
      osc.start();
      return osc;
    });

    // LFO sutil abrindo e fechando o filtro como respiração lenta
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(0.14, this.ctx.currentTime);
    lfoGain.gain.setValueAtTime(180, this.ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.synthNodes = { oscs: [...oscs, lfo], gain: padGain };
  }

  _playPartyChimeFallback() {
    if (!this.ctx) return;
    const notes = [261.63, 329.63, 392.0, 523.25];
    const now = this.ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      g.gain.setValueAtTime(0.001, now + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.18, now + i * 0.11 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.5);
    });
  }

  _stopSynth() {
    if (!this.synthNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.synthNodes.gain.gain.cancelScheduledValues(now);
      this.synthNodes.gain.gain.setTargetAtTime(0.0001, now, 0.2);
      const oldOscs = this.synthNodes.oscs;
      setTimeout(() => {
        oldOscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch {
            // já parado
          }
        });
      }, 700);
    } catch {
      // ignora estado já encerrado
    }
    this.synthNodes = null;
  }
}
