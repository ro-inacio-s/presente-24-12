import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CinematicShader, POSTFX_PRESETS } from './cinematic-shader.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';
import { createProceduralGLB200 } from './procedural-glb200.js';
import { createMallStage, PODIUM_HEIGHT } from './mall-stage.js';

/**
 * ============================================================================
 * MOTOR 3D THREE.JS + GSAP (REFERÊNCIA: Omid2831/threejs-3d-car-viewer)
 * ============================================================================
 * Recursos implementados:
 * 1. Carregador GLB com suporte a compressão Draco + fallback automático.
 * 2. Auto-normalização de escala (4.63m) e posicionamento no chão (Y = 0).
 * 3. Pintura automática Preto Obsidian Metálico com Clearcoat na lataria.
 * 4. 4 Trilhas Cinematográficas (Grand Reveal, Low Prowl, Rear Drama, Orbital Glide)
 *    calibradas matematicamente tanto para tela vertical de iPhone 15+ quanto desktop.
 * 5. Modo manual 360° (OrbitControls), faróis LED interativos e Modo Festa Esmeralda.
 */

export const CAMERA_TRACKS = {
  grandReveal: {
    label: 'GLB 200 · GRAND REVEAL',
    position: { x: 3.7, y: 1.45, z: 4.35 },
    target: { x: 0, y: 0.72, z: 0.15 },
    driftAmp: { x: 0.22, y: 0.05 },
  },
  lowProwl: {
    label: 'GLB 200 · LOW PROWL',
    position: { x: 4.55, y: 0.88, z: 0.95 },
    target: { x: 0, y: 0.68, z: 0.2 },
    driftAmp: { x: 0.16, y: 0.04 },
    fitBoost: 1.12, // vista lateral: o carro aparece no comprimento total
  },
  rearDrama: {
    label: 'GLB 200 · REAR DRAMA',
    position: { x: -3.55, y: 1.38, z: -4.25 },
    target: { x: 0, y: 0.76, z: -0.25 },
    driftAmp: { x: 0.2, y: 0.05 },
  },
  orbitalGlide: {
    label: 'GLB 200 · ORBITAL GLIDE',
    position: { x: -3.9, y: 2.35, z: 3.75 },
    target: { x: 0, y: 0.62, z: 0 },
    driftAmp: { x: 0.28, y: 0.06 },
  },
};

export class CarExperienceScene {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;

    this.isOrbitMode = false;
    this.isPartyMode = false;
    this.lightsOn = true;
    this.currentTrackKey = 'grandReveal';
    this.isRealGlbLoaded = false;

    this.clock = new THREE.Clock();
    this.elapsedTime = 0;

    // Estado interpolado pelo GSAP (evita briga entre GSAP e o loop de animação)
    this.cameraRig = {
      posX: 5.8,
      posY: 2.3,
      posZ: 6.4,
      targetX: 0,
      targetY: 0.7,
      targetZ: 0,
    };

    // Referências para efeitos de iluminação e materiais do carro
    this.headlightMaterials = [];
    this.taillightMaterials = [];
    this.ambientMaterials = [];
    this.carRoot = null;

    // Cenário: 'mall' (exposição no shopping, carro sobre plataforma) ou 'night' (palco noturno)
    this.isMall = (config.stage?.type || 'night') === 'mall';
    this.stageLift = this.isMall ? PODIUM_HEIGHT : 0;
    // No shopping claro as luzes de chão viram manchas no piso: ficam desligadas
    this.floorGlowScale = this.isMall ? 0 : 1;

    this._initRenderer();
    this._initSceneAndLighting();
    this._initStageFloor();
    this._initControls();
    this._initPostFX();
    this._bindResize();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });

    // OTIMIZAÇÃO IPHONE 15/16/17:
    // Telas Super Retina têm devicePixelRatio = 3; limitar a 2 mantém nitidez
    // absoluta e reduz em ~55% o custo de GPU e aquecimento no iOS Safari.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    // Khronos PBR Neutral: feito para render de produto (cores e pretos fiéis, sem o
    // contraste "de game" do ACES)
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initSceneAndLighting() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#030605'); // coberto pela cúpula de céu (_initBackdrop)
    // Névoa só no palco noturno (no shopping o fundo é a foto 360°, sem névoa)
    this.scene.fog = this.isMall ? null : new THREE.FogExp2('#040806', 0.034);
    if (this.isMall) this.renderer.toneMappingExposure = 1.0;

    this.camera = new THREE.PerspectiveCamera(
      this._computeResponsiveFov(),
      window.innerWidth / window.innerHeight,
      0.1,
      80
    );
    this.camera.position.set(this.cameraRig.posX, this.cameraRig.posY, this.cameraRig.posZ);

    // Ambiente PBR procedural (RoomEnvironment) — gera reflexos de estúdio realistas
    // na lataria Preto Obsidian sem precisar baixar arquivos HDR de 15MB no 4G/5G!
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Reflexos de estúdio fotográfico REAL (HDRI CC0 do Poly Haven, 1,5 MB):
    // as faixas de softbox refletidas no verniz são o que faz a pintura parecer de fábrica.
    // Enquanto carrega (ou se falhar), o RoomEnvironment acima segura o visual.
    this._loadStudioHdri();

    // 1. Luz principal suave (champanhe frio) — revela os vincos do capô preto
    this.keyLight = new THREE.DirectionalLight('#f4f2eb', 2.4);
    this.keyLight.position.set(4.5, 6.5, 4.0);
    this.scene.add(this.keyLight);

    // 2. Luz de recorte (Rim Light) VERDE-ESMERALDA — separa o carro preto do fundo!
    this.emeraldRimLight = new THREE.SpotLight('#27a876', 28, 22, Math.PI / 3.4, 0.75, 1.4);
    this.emeraldRimLight.position.set(-4.8, 3.6, -4.4);
    this.emeraldRimLight.target.position.set(0, 0.7, 0);
    this.scene.add(this.emeraldRimLight);
    this.scene.add(this.emeraldRimLight.target);

    // 3. Preenchimento lateral sálvia discreto
    this.fillLight = new THREE.PointLight('#6ec2a1', 7.5, 14, 1.8);
    this.fillLight.position.set(4.2, 1.8, -2.5);
    this.scene.add(this.fillLight);

    // 4. Luz de chão frontal (simula reflexo dos faróis LED no asfalto escuro)
    this.headlightFloorGlow = new THREE.PointLight('#e9f7f2', 5.2, 8.5, 2.0);
    this.headlightFloorGlow.position.set(0, 0.75, 2.95);
    this.scene.add(this.headlightFloorGlow);

    // 5. Luz de chão traseira (reflexo suave vermelho das lanternas LED)
    this.taillightFloorGlow = new THREE.PointLight('#ff223a', 3.2, 6.5, 2.0);
    this.taillightFloorGlow.position.set(0, 0.8, -2.85);
    this.scene.add(this.taillightFloorGlow);

    // 6. Under-glow / Ambient Light esmeralda suave sob a Mercedes
    this.underGlowLight = new THREE.PointLight('#1f8d63', 4.8, 7.5, 1.8);
    this.underGlowLight.position.set(0, 0.35, 0);
    this.scene.add(this.underGlowLight);

    if (this.isMall) {
      // Shopping: luz vem do ambiente 360°; mantém só a principal e um recorte esmeralda suave
      [this.headlightFloorGlow, this.taillightFloorGlow, this.underGlowLight, this.fillLight].forEach(
        (l) => (l.intensity = 0)
      );
      // No shopping a luz verde fazia uma mancha falsa no capô: só aparece na "Resenha"
      this.emeraldRimLight.intensity = 0;
      this.keyLight.intensity = 1.6;
    }
  }

  _loadStudioHdri() {
    const path = this.config.environment?.hdriPath;
    if (!path) return;
    new RGBELoader().load(
      path,
      (hdr) => {
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const rt = pmrem.fromEquirectangular(hdr);
        hdr.dispose();
        pmrem.dispose();
        if (this.envRT) this.envRT.dispose();
        this.envRT = rt;
        this.scene.environment = rt.texture;
        this.scene.environmentIntensity = this.config.environment.intensity ?? 1;
        // Gira o estúdio para as softboxes caírem no capô e na lateral nas trilhas de câmera
        this.scene.environmentRotation.set(0, this.config.environment.rotationY ?? 0, 0);
      },
      undefined,
      () => console.info('[Ambiente] HDRI não carregou; usando RoomEnvironment.')
    );
  }

  /**
   * Fundo do palco: cúpula de céu em degradê (preto no alto → esmeralda no horizonte),
   * estrelas discretas e um feixe de luz de showroom caindo sobre o carro.
   * Tudo procedural: zero downloads e custo de GPU mínimo no iPhone.
   */
  _initBackdrop() {
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#010302') },
        midColor: { value: new THREE.Color('#06140f') },
        horizonColor: { value: new THREE.Color('#14493a') },
        glowColor: { value: new THREE.Color('#2a8a66') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 glowColor;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          // Degradê vertical: horizonte esmeralda profundo subindo para preto ônix
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.22, h));
          col = mix(col, topColor, smoothstep(0.22, 0.75, h));
          // Faixa de brilho fina no horizonte (como luz de cidade distante)
          col += glowColor * 0.35 * exp(-abs(h - 0.015) * 38.0);
          // Abaixo do horizonte escurece para o piso se fundir
          col = mix(col, topColor, smoothstep(0.0, -0.25, h));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), skyMat);
    sky.renderOrder = -1;
    this.scene.add(sky);

    // Estrelas discretas só na parte alta do céu
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const y = 0.12 + Math.random() * 0.88;
      const r = Math.sqrt(1 - y * y);
      starPos[i * 3] = Math.cos(theta) * r * 36;
      starPos[i * 3 + 1] = y * 36;
      starPos[i * 3 + 2] = Math.sin(theta) * r * 36;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: '#dfeee6',
        size: 1.6,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      })
    );
    this.scene.add(this.stars);

    // Feixe de luz de showroom (cone aditivo que some nas bordas e no chão)
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        color: { value: new THREE.Color('#8fd9b8') },
        intensity: { value: 0.16 },
      },
      vertexShader: /* glsl */ `
        varying float vY;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vY = uv.y;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalV = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float intensity;
        varying float vY;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          // Mais forte no centro do cone (de frente para a câmera), some nas bordas
          float facing = abs(dot(normalize(vNormalV), normalize(vViewPos)));
          float edge = pow(facing, 2.2);
          // Some perto da lâmpada (topo) e perto do chão (base)
          float fade = smoothstep(0.0, 0.35, vY) * smoothstep(1.0, 0.7, vY);
          gl_FragColor = vec4(color * intensity * edge * fade, 1.0);
        }
      `,
    });
    this.beamMaterial = beamMat;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 3.4, 7.2, 48, 1, true),
      beamMat
    );
    beam.position.set(0, 3.6, 0);
    this.scene.add(beam);
  }

  _initStageFloor() {
    if (this.isMall) {
      this.mallStage = createMallStage(this.scene, this.renderer, this.config);
      // Sombra de contato do carro sobre a plataforma
      const sc = document.createElement('canvas');
      sc.width = 256;
      sc.height = 512;
      const sctx = sc.getContext('2d');
      const sgr = sctx.createRadialGradient(128, 256, 20, 128, 256, 122);
      sgr.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      sgr.addColorStop(0.65, 'rgba(0, 0, 0, 0.45)');
      sgr.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = sgr;
      sctx.fillRect(0, 0, 256, 512);
      const carShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 5.3),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
      );
      carShadow.rotation.x = -Math.PI / 2;
      carShadow.position.y = this.stageLift + 0.004;
      this.scene.add(carShadow);
      this.fakeCarShadow = carShadow; // substituída pela sombra real quando o carro carrega
      return;
    }

    this._initBackdrop();

    // Chão de showroom com textura radial esmeralda/obsidiana criada via Canvas2D
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 1024;
    floorCanvas.height = 1024;
    const ctx = floorCanvas.getContext('2d');
    const c = 512;

    const grad = ctx.createRadialGradient(c, c, 20, c, c, 510);
    grad.addColorStop(0, 'rgba(40, 150, 108, 0.42)');
    grad.addColorStop(0.16, 'rgba(22, 84, 61, 0.3)');
    grad.addColorStop(0.45, 'rgba(9, 30, 22, 0.14)');
    grad.addColorStop(1, 'rgba(4, 8, 6, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Anéis concêntricos finos (palco giratório de showroom), cada vez mais fracos
    [118, 150, 230, 330, 450].forEach((r, i) => {
      ctx.strokeStyle = `rgba(164, 201, 184, ${0.2 - i * 0.035})`;
      ctx.lineWidth = i === 0 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Raios radiais sutis que somem com a distância
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const lg = ctx.createLinearGradient(c, c, c + Math.cos(a) * 500, c + Math.sin(a) * 500);
      lg.addColorStop(0, 'rgba(164, 201, 184, 0)');
      lg.addColorStop(0.3, 'rgba(164, 201, 184, 0.07)');
      lg.addColorStop(1, 'rgba(164, 201, 184, 0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 150, c + Math.sin(a) * 150);
      ctx.lineTo(c + Math.cos(a) * 500, c + Math.sin(a) * 500);
      ctx.stroke();
    }

    const floorTexture = new THREE.CanvasTexture(floorCanvas);
    floorTexture.colorSpace = THREE.SRGBColorSpace;
    floorTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    const floorGeo = new THREE.CircleGeometry(22, 96);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#09110e'),
      map: floorTexture,
      metalness: 0.65,
      roughness: 0.38,
    });

    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = 0;
    this.scene.add(this.floorMesh);

    // Sombra de contato leve (contact shadow) embaixo do carro — zero peso de GPU!
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 512;
    const sCtx = shadowCanvas.getContext('2d');
    const sGrad = sCtx.createRadialGradient(128, 256, 20, 128, 256, 122);
    sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
    sGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.55)');
    sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 256, 512);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.65, 5.4),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.008;
    this.scene.add(shadowPlane);

    // Partículas flutuantes sutis em verde-sálvia / champanhe (atmosfera poética)
    this._initFloatingDust();
  }

  _initFloatingDust() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const radius = 2.6 + Math.random() * 6.5;
      const angle = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.35 + Math.random() * 3.4;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Sprite redondo com borda suave = bokeh de lente em vez de pontos quadrados
    const dotCanvas = document.createElement('canvas');
    dotCanvas.width = dotCanvas.height = 64;
    const dctx = dotCanvas.getContext('2d');
    const dg = dctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    dg.addColorStop(0, 'rgba(255,255,255,1)');
    dg.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    dg.addColorStop(1, 'rgba(255,255,255,0)');
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 64, 64);

    const mat = new THREE.PointsMaterial({
      color: '#b9dccb',
      map: new THREE.CanvasTexture(dotCanvas),
      size: 0.09,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  /**
   * Pós-processamento "de foto": render em ponto flutuante com antisserrilhado 4x (MSAA),
   * bloom sutil só nos pontos mais fortes (faróis, reflexos do verniz) e saída com
   * tone mapping Neutral. Desligável em poem-data.js (postFX: false) se pesar no celular.
   */
  _initPostFX() {
    const fx = this.config.postFX;
    if (fx === false || fx?.enabled === false) return;
    const opts = typeof fx === 'object' ? fx : {};
    const levels = ['ultra', 'high', 'medium', 'low'];
    this.qualityLevel = levels.includes(opts.quality) ? opts.quality : 'high';
    this.qualityAuto = opts.quality === undefined || opts.quality === 'auto';
    const preset = POSTFX_PRESETS[this.qualityLevel];

    const w = window.innerWidth;
    const h = window.innerHeight;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: preset.samples });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Bloom (calculado em resolução reduzida internamente): faróis, reflexos e frisos cromados "acendem"
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      opts.bloom ?? preset.bloom,
      opts.bloomRadius ?? 0.55,
      opts.bloomThreshold ?? 0.82
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    // Gradação de cor de cinema + lente + grão, num passe só
    this.cinematicPass = new ShaderPass(CinematicShader);
    const u = this.cinematicPass.uniforms;
    ['sharpen', 'aberration', 'contrast', 'saturation', 'vignette', 'grain'].forEach((k) => {
      if (typeof opts[k] === 'number') u[k].value = opts[k];
    });
    this.composer.addPass(this.cinematicPass);
    this._applyQuality();
  }

  /** Aplica a resolução do nível de qualidade atual ao renderer e aos passes. */
  _applyQuality() {
    if (!this.composer) return;
    const preset = POSTFX_PRESETS[this.qualityLevel];
    const pr = Math.min(window.devicePixelRatio || 1, preset.pixelRatio);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer.renderTarget1.samples = this.composer.renderTarget2.samples = preset.samples;
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.cinematicPass.uniforms.resolution.value = [w * pr, h * pr];
  }

  /**
   * Qualidade automática: mede o tempo médio de quadro e desce um nível
   * (high → medium → low) se o celular não segurar ~48 fps. Nunca sobe de volta
   * (evita ficar oscilando).
   */
  _adaptQuality(dt) {
    if (!this.qualityAuto || !this.composer || this.qualityLevel === 'low') return;
    if (document.hidden) return;
    this._fpsAcc = (this._fpsAcc || 0) + dt;
    this._fpsFrames = (this._fpsFrames || 0) + 1;
    if (this._fpsAcc < 2.5) return;
    const avg = this._fpsAcc / this._fpsFrames;
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    if (this._fpsWarmup !== true) {
      this._fpsWarmup = true; // primeira janela inclui o carregamento: descarta
      return;
    }
    if (avg > 1 / 48) {
      const order = ['ultra', 'high', 'medium', 'low'];
      this.qualityLevel = order[Math.min(order.indexOf(this.qualityLevel) + 1, order.length - 1)];
      this._applyQuality();
      console.info(`[GLB 200] Qualidade ajustada para "${this.qualityLevel}" (${Math.round(1 / avg)} fps)`);
    }
  }

  /**
   * Sombra de contato REAL: fotografa a silhueta do carro de baixo para cima (profundidade),
   * desfoca e projeta no piso. Feita uma vez só (o carro fica parado) = custo zero por frame.
   * É o que "assenta" o carro no chão e tira o aspecto de jogo.
   */
  _bakeContactShadow() {
    if (!this.carRoot) return;
    if (this.fakeCarShadow) this.fakeCarShadow.visible = false;
    const W = 3.4;
    const H = 6.4;
    const CAM_H = 1.2;
    const size = 512;
    const rt = new THREE.WebGLRenderTarget(size, size);
    const rtBlur = new THREE.WebGLRenderTarget(size, size);
    rt.texture.generateMipmaps = rtBlur.texture.generateMipmaps = false;

    const group = new THREE.Group();
    group.position.y = this.stageLift + 0.012; // acima do topo da plataforma (senão some atrás dele)
    const planeGeo = new THREE.PlaneGeometry(W, H).rotateX(Math.PI / 2);
    const plane = new THREE.Mesh(
      planeGeo,
      new THREE.MeshBasicMaterial({ map: rt.texture, transparent: true, depthWrite: false, opacity: 0.92 })
    );
    plane.renderOrder = 1;
    plane.scale.y = -1;
    group.add(plane);
    const blurPlane = new THREE.Mesh(planeGeo);
    blurPlane.visible = false;
    group.add(blurPlane);
    const cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0, CAM_H);
    cam.rotation.x = Math.PI / 2;
    group.add(cam);
    this.scene.add(group);
    group.updateMatrixWorld(true);

    const depthMat = new THREE.MeshDepthMaterial();
    depthMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * 1.6 );'
      );
    };
    depthMat.depthTest = false;
    depthMat.depthWrite = false;
    const hBlur = new THREE.ShaderMaterial(HorizontalBlurShader);
    const vBlur = new THREE.ShaderMaterial(VerticalBlurShader);
    hBlur.depthTest = vBlur.depthTest = false;

    // Só o carro aparece na "foto" de baixo
    const hidden = this.scene.children.filter((o) => o !== this.carRoot && o.visible);
    hidden.forEach((o) => (o.visible = false));
    const bg = this.scene.background;
    this.scene.background = null;
    const prevClear = this.renderer.getClearColor(new THREE.Color());
    const prevAlpha = this.renderer.getClearAlpha();
    const prevTM = this.renderer.toneMapping;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setClearColor(0x000000, 0);

    this.scene.overrideMaterial = depthMat;
    this.renderer.setRenderTarget(rt);
    this.renderer.clear();
    this.renderer.render(this.scene, cam);
    this.scene.overrideMaterial = null;

    const blur = (amount) => {
      blurPlane.visible = true;
      blurPlane.material = hBlur;
      hBlur.uniforms.tDiffuse.value = rt.texture;
      hBlur.uniforms.h.value = amount / 256;
      this.renderer.setRenderTarget(rtBlur);
      this.renderer.render(blurPlane, cam);
      blurPlane.material = vBlur;
      vBlur.uniforms.tDiffuse.value = rtBlur.texture;
      vBlur.uniforms.v.value = amount / 256;
      this.renderer.setRenderTarget(rt);
      this.renderer.render(blurPlane, cam);
      blurPlane.visible = false;
    };
    blur(2.2);
    blur(0.9);
    this._shadowRT = rt;

    this.renderer.setRenderTarget(null);
    this.renderer.setClearColor(prevClear, prevAlpha);
    this.renderer.toneMapping = prevTM;
    this.scene.background = bg;
    hidden.forEach((o) => (o.visible = true));
    rtBlur.dispose();
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.enabled = false; // Só ativa quando o usuário entra no Modo 360°
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 9.5;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04; // Impede atravessar o chão
    this.controls.minPolarAngle = 0.25;
  }

  /**
   * Carrega o arquivo .glb real da Mercedes GLB 200 se existir em assets/models/.
   * Caso não exista ainda, instancia o modelo procedural estilizado automaticamente.
   */
  async loadVehicle(onProgress) {
    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(dracoLoader);

    try {
      const gltf = await new Promise((resolve, reject) => {
        loader.load(
          this.config.model.path,
          resolve,
          (xhr) => {
            if (xhr.total > 0 && onProgress) {
              const pct = Math.min(95, Math.round((xhr.loaded / xhr.total) * 100));
              onProgress(pct, 'Carregando Mercedes GLB 200...');
            }
          },
          reject
        );
      });

      this._setupLoadedGlb(gltf.scene);
      this.isRealGlbLoaded = true;
      this._bakeContactShadow();
      // Acende os materiais headlight_LED / taillight_LED do .glb no estado atual do botão LED
      this.setHeadlights(this.lightsOn);
      console.info('[GLB 200] Modelo .glb real carregado com sucesso!');
      if (onProgress) onProgress(100, 'Mercedes GLB 200 pronta');
    } catch (err) {
      // Fallback silencioso e elegante: garante que o site já funcione perfeitamente hoje
      console.info(
        '[GLB 200] Arquivo ./assets/models/mercedes-glb200.glb ainda não encontrado. Usando modelo 3D procedural de reserva.'
      );
      const procedural = createProceduralGLB200();
      this.carRoot = procedural.root;
      this.headlightMaterials = procedural.headlightMaterials;
      this.taillightMaterials = procedural.taillightMaterials;
      this.ambientMaterials = procedural.ambientMaterials;
      this.carRoot.position.y += this.stageLift;
      this.scene.add(this.carRoot);

      if (onProgress) onProgress(100, 'Cena 3D pronta');
    } finally {
      dracoLoader.dispose();
    }
  }

  _setupLoadedGlb(model) {
    // 1. Mede o bounding box do .glb para normalizar escala e altura automaticamente
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Alinha o eixo mais longo (comprimento do carro) com o eixo Z se o .glb vier girado em X
    if (size.x > size.z * 1.15) {
      model.rotation.y = Math.PI / 2;
      model.updateMatrixWorld(true);
      box.setFromObject(model);
      box.getSize(size);
      box.getCenter(center);
    }

    const maxHorizontal = Math.max(size.x, size.z, 0.001);
    const scaleFactor = (this.config.model.targetLengthMeters || 4.63) / maxHorizontal;
    model.scale.setScalar(scaleFactor);

    // Recalcula caixa após escala e pousa os pneus exatamente em Y = 0
    model.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    model.position.x -= scaledCenter.x;
    model.position.z -= scaledCenter.z;
    model.position.y -= scaledBox.min.y;

    // 2. Auto-pintura Obsidian Black Metallic na lataria (se ativado no config)
    const paintRegex = /(paint|body|carpaint|exterior|chassis|karosserie|coat|lacquer|shell)/i;
    const skipRegex = /(glass|window|windshield|tire|tyre|rubber|wheel|rim|chrome|grill|light|lamp|led|headlight|taillight|brake|interior|seat|logo|badge|emblem|plate|mirror)/i;

    const paintMaterialsToSwap = [];
    model.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];

      materials.forEach((mat) => {
        const matName = `${mat.name || ''} ${child.name || ''}`;

        // Detecta faróis/lanternas no .glb para controle de brilho
        if (/(headlight|drl|front.*light|beam)/i.test(matName) && 'emissiveIntensity' in mat) {
          this.headlightMaterials.push(mat);
        } else if (/(taillight|rear.*light|brake.*light)/i.test(matName) && 'emissiveIntensity' in mat) {
          this.taillightMaterials.push(mat);
        }

        // Lataria: troca pelo material de pintura de fábrica configurado em poem-data.js
        if (this.config.model.paint && paintRegex.test(matName) && !skipRegex.test(matName)) {
          paintMaterialsToSwap.push(child);
        }

        // Vidros com reflexo do estúdio (o verniz do para-brisa também "pega" as softboxes)
        // Vidro automotivo de verdade: transmissão física (refrata o interior) + reflexo de
        // Fresnel nítido nas bordas. Com "opacity" o reflexo some junto e o vidro parece plástico.
        if (/glass/i.test(matName) && !/(headlight|taillight|mirror)/i.test(matName)) {
          const dark = /dark/i.test(matName);
          child.material = new THREE.MeshPhysicalMaterial({
            name: dark ? 'auto_glass_tinted' : 'auto_glass',
            color: new THREE.Color(dark ? '#161c1d' : '#4f5f5a'), // tom verde-fumê de vidro automotivo
            metalness: 0,
            roughness: 0.0,
            transmission: 1,
            thickness: 0.004,
            ior: 1.52,
            specularIntensity: 1,
            envMapIntensity: 1.8,
            side: THREE.FrontSide,
          });
          return;
        }
        if (/chrome|mirror|rim/i.test(matName)) mat.envMapIntensity = 1.6;
        // Borracha, plásticos e interior: foscos de verdade (brilho uniforme = cara de brinquedo)
        if (/tire|rubber/i.test(matName)) {
          mat.color?.set('#121314');
          mat.metalness = 0;
          mat.roughness = 0.88;
          mat.envMapIntensity = 0.35;
        } else if (/trim_black/i.test(matName)) {
          mat.metalness = 0;
          mat.roughness = 0.5;
          mat.envMapIntensity = 0.7;
        } else if (/interior/i.test(matName)) {
          mat.roughness = 0.75;
          mat.envMapIntensity = 0.5;
        }
      });
    });

    this._upgradeLamps(model);

    if (paintMaterialsToSwap.length) {
      const p = this.config.model.paint;
      // Pintura sólida de fábrica = base levemente acetinada + verniz (clearcoat) quase espelhado.
      // O verniz é a camada que reflete as softboxes do HDRI com nitidez, como carro de concessionária.
      const paint = new THREE.MeshPhysicalMaterial({
        name: 'factory_paint',
        color: new THREE.Color(p.color),
        metalness: p.metalness,
        roughness: p.roughness,
        clearcoat: 1.0,
        clearcoatRoughness: p.clearcoatRoughness,
        envMapIntensity: p.envMapIntensity,
      });
      paintMaterialsToSwap.forEach((mesh) => {
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(() => paint) : paint;
      });
    }

    this.carRoot = model;
    this.carRoot.position.y += this.stageLift; // em cima da plataforma do shopping
    this.scene.add(this.carRoot);
  }

  /**
   * Faróis/lanternas realistas: lente de vidro polida que reflete o estúdio (em vez de
   * uma superfície branca chapada) + halo de LED aditivo em cada farol.
   */
  _upgradeLamps(model) {
    model.updateMatrixWorld(true);
    const headMeshes = [];
    const tailMeshes = [];
    model.traverse((o) => {
      if (!o.isMesh) return;
      const n = `${o.material?.name || ''} ${o.name}`;
      if (/headlight/i.test(n)) headMeshes.push(o);
      else if (/taillight/i.test(n)) tailMeshes.push(o);
    });

    // Lente de policarbonato transparente: deixa ver os refletores cromados internos do
    // modelo e reflete as softboxes do estúdio. Emissão leve só "acende" o vidro.
    const headLens = new THREE.MeshPhysicalMaterial({
      name: 'headlight_lens',
      color: new THREE.Color('#ffffff'),
      metalness: 0.0,
      roughness: 0.0,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.0,
      envMapIntensity: 3.0,
      specularIntensity: 1.0,
      emissive: new THREE.Color('#dff1ff'),
      emissiveIntensity: 0.35,
    });
    const tailLens = new THREE.MeshPhysicalMaterial({
      name: 'taillight_lens',
      color: new THREE.Color('#5a0610'),
      metalness: 0.1,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.0,
      envMapIntensity: 1.8,
      emissive: new THREE.Color('#ff1530'),
      emissiveIntensity: 1.6,
    });
    headMeshes.forEach((m) => (m.material = headLens));
    tailMeshes.forEach((m) => (m.material = tailLens));
    this.headlightMaterials = headMeshes.length ? [headLens] : this.headlightMaterials;
    this.taillightMaterials = tailMeshes.length ? [tailLens] : this.taillightMaterials;

  }

  /**
   * Calcula o FOV e o multiplicador de distância para que no iPhone (tela vertical)
   * a Mercedes GLB 200 nunca fique cortada nas pontas e fique posicionada acima do poema.
   */
  _computeResponsiveFov() {
    const aspect = window.innerWidth / window.innerHeight;
    return aspect < 0.75 ? 50 : 36;
  }

  getTrackLabel(trackKey) {
    return (CAMERA_TRACKS[trackKey] || CAMERA_TRACKS.grandReveal).label;
  }

  _getAdaptedTrackPose(trackKey) {
    const track = CAMERA_TRACKS[trackKey] || CAMERA_TRACKS.grandReveal;
    const aspect = window.innerWidth / window.innerHeight;
    const isPortrait = aspect < 0.8;

    // Enquadramento pela LARGURA da tela: no iPhone em pé o campo de visão
    // horizontal é estreito (~25°), então calculamos a distância mínima para
    // que o carro inteiro (~5m vistos de 3/4) caiba sem cortar as pontas.
    const vFov = THREE.MathUtils.degToRad(this._computeResponsiveFov());
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const fitWidth = (isPortrait ? 5.3 : 5.0) * (track.fitBoost || 1);
    const neededDist = fitWidth / (2 * Math.tan(hFov / 2));

    const dx = track.position.x - track.target.x;
    const dy = track.position.y - track.target.y;
    const dz = track.position.z - track.target.z;
    const baseDist = Math.hypot(dx, dy, dz);
    const distanceScale = Math.max(1, neededDist / baseDist);

    // Em retrato, sobe o carro na tela (abaixando o alvo) para ele ficar
    // acima do cartão do poema, proporcional à altura visível na distância final.
    const finalDist = baseDist * distanceScale;
    const visibleHeight = 2 * finalDist * Math.tan(vFov / 2);
    const targetYOffset = isPortrait ? -visibleHeight * 0.17 : 0;

    return {
      label: track.label,
      posX: track.target.x + dx * distanceScale,
      posY: track.target.y + dy * distanceScale + this.stageLift,
      posZ: track.target.z + dz * distanceScale,
      targetX: track.target.x,
      targetY: track.target.y + targetYOffset + this.stageLift,
      targetZ: track.target.z,
      driftAmp: track.driftAmp,
    };
  }

  /**
   * Transição cinematográfica suave com GSAP entre trilhas de câmera.
   */
  transitionToTrack(trackKey, duration = 1.7, ease = 'power2.inOut') {
    this.currentTrackKey = trackKey;
    if (this.isOrbitMode || typeof window.gsap === 'undefined') return;

    const pose = this._getAdaptedTrackPose(trackKey);
    window.gsap.killTweensOf(this.cameraRig);
    window.gsap.to(this.cameraRig, {
      posX: pose.posX,
      posY: pose.posY,
      posZ: pose.posZ,
      targetX: pose.targetX,
      targetY: pose.targetY,
      targetZ: pose.targetZ,
      duration,
      ease,
      overwrite: 'auto',
    });
  }

  /**
   * Sequência de entrada cinematográfica após o clique em "Iniciar Experiência".
   */
  playEntranceReveal() {
    this.transitionToTrack('grandReveal', 2.4, 'power3.out');
    this.pulseWelcomeLights();
  }

  pulseWelcomeLights() {
    if (typeof window.gsap === 'undefined') return;
    window.gsap.fromTo(
      this.headlightFloorGlow,
      { intensity: 0 },
      { intensity: (this.lightsOn ? 5.2 : 0) * this.floorGlowScale, duration: 1.6, ease: 'power2.out' }
    );
  }

  setHeadlights(enabled) {
    this.lightsOn = enabled;
    // No .glb real a lente é polida: emissão contida deixa o reflexo do estúdio aparecer
    // (emissão alta demais "chapa" a lente e ela parece fosca).
    const real = this.isRealGlbLoaded;
    const targetHead = enabled ? (real ? 0.35 : 3.4) : 0.0;
    const targetTail = enabled ? (real ? 1.6 : 2.6) : 0.1;
    const targetAmbient = enabled ? 2.8 : 0.25;

    this.headlightMaterials.forEach((m) => (m.emissiveIntensity = targetHead));
    this.taillightMaterials.forEach((m) => (m.emissiveIntensity = targetTail));
    this.ambientMaterials.forEach((m) => (m.emissiveIntensity = targetAmbient));

    const k = this.floorGlowScale;
    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(this.headlightFloorGlow, { intensity: (enabled ? 5.2 : 0.4) * k, duration: 0.6 });
      window.gsap.to(this.taillightFloorGlow, { intensity: (enabled ? 3.2 : 0.3) * k, duration: 0.6 });
      window.gsap.to(this.underGlowLight, { intensity: (enabled ? 4.8 : 1.0) * k, duration: 0.6 });
    }
  }

  setOrbitMode(enabled) {
    this.isOrbitMode = enabled;
    this.controls.enabled = enabled;

    if (enabled) {
      if (typeof window.gsap !== 'undefined') window.gsap.killTweensOf(this.cameraRig);
      // Em tela vertical o carro só cabe inteiro de mais longe
      const portrait = window.innerWidth / window.innerHeight < 0.8;
      this.controls.maxDistance = portrait ? 15 : 9.5;
      this.controls.target.set(0, 0.72 + this.stageLift, 0);
      this.controls.update();
    } else {
      // Ao sair do 360°, sincroniza a posição atual e devolve suavemente para a trilha
      this.cameraRig.posX = this.camera.position.x;
      this.cameraRig.posY = this.camera.position.y;
      this.cameraRig.posZ = this.camera.position.z;
      this.cameraRig.targetX = this.controls.target.x;
      this.cameraRig.targetY = this.controls.target.y;
      this.cameraRig.targetZ = this.controls.target.z;
      this.transitionToTrack(this.currentTrackKey, 1.3, 'power2.out');
    }
  }

  /**
   * Ativa/desativa o clima "Resenha dos Amigos Pt. 2":
   * iluminação esmeralda pulsante no palco + giro sutil de comemoração!
   */
  setPartyMode(enabled) {
    this.isPartyMode = enabled;
    if (enabled) {
      this.setHeadlights(true);
      this.transitionToTrack('orbitalGlide', 1.4, 'power2.inOut');
    } else {
      this.emeraldRimLight.intensity = this.isMall ? 0 : 28;
      this.setHeadlights(this.lightsOn);
    }
  }

  _bindResize() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.fov = this._computeResponsiveFov();
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.composer) {
        this._applyQuality();
      } else {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(w, h, false);
      }

      if (!this.isOrbitMode) {
        this.transitionToTrack(this.currentTrackKey, 0.6, 'power2.out');
      }
    });
  }

  startRenderLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsedTime += dt;

      // Movimento sutil das partículas de luz
      if (this.dustPoints) {
        this.dustPoints.rotation.y = this.elapsedTime * 0.028;
        this.dustPoints.material.opacity = 0.42 + Math.sin(this.elapsedTime * 0.9) * 0.1;
      }
      if (this.stars) {
        this.stars.rotation.y = this.elapsedTime * 0.004;
      }
      if (this.beamMaterial) {
        // Feixe "respira" devagar; na Resenha pulsa junto com a batida
        const base = this.isPartyMode
          ? 0.16 + 0.12 * (0.5 + 0.5 * Math.sin(this.elapsedTime * 7.8))
          : 0.15 + Math.sin(this.elapsedTime * 0.6) * 0.025;
        this.beamMaterial.uniforms.intensity.value = this.lightsOn || this.isPartyMode ? base : base * 0.35;
      }

      // Efeito pulsante esmeralda quando toca "Resenha dos Amigos Pt. 2"
      if (this.isPartyMode) {
        const beat = 0.5 + 0.5 * Math.sin(this.elapsedTime * 7.8);
        const k = this.floorGlowScale;
        this.emeraldRimLight.intensity = (this.isMall ? 6 : 24) + beat * (this.isMall ? 14 : 24);
        this.underGlowLight.intensity = (4.5 + beat * 6.5) * k;
        this.headlightFloorGlow.intensity = (4.2 + beat * 3.8) * k;
        this.ambientMaterials.forEach((m) => {
          m.emissiveIntensity = 2.4 + beat * 2.6;
        });
      }

      if (this.isOrbitMode) {
        this.controls.update();
      } else {
        const track = CAMERA_TRACKS[this.currentTrackKey] || CAMERA_TRACKS.grandReveal;
        // Drift cinematográfico orgânico (mesma técnica do threejs-3d-car-viewer)
        const driftSpeed = this.isPartyMode ? 1.15 : 0.42;
        const driftMult = this.isPartyMode ? 2.4 : 1.0;
        const dx = Math.sin(this.elapsedTime * driftSpeed) * track.driftAmp.x * driftMult;
        const dy = Math.cos(this.elapsedTime * driftSpeed * 0.7) * track.driftAmp.y;

        this.camera.position.set(
          this.cameraRig.posX + dx,
          this.cameraRig.posY + dy,
          this.cameraRig.posZ
        );
        this.camera.lookAt(
          this.cameraRig.targetX,
          this.cameraRig.targetY,
          this.cameraRig.targetZ
        );
      }

      if (this.composer) {
        this.cinematicPass.uniforms.time.value = this.elapsedTime;
        this.composer.render(dt);
        this._adaptQuality(dt);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    };

    tick();
  }
}
