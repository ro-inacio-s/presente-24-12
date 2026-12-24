import * as THREE from 'three';

/**
 * ============================================================================
 * CENÁRIO "CARRO EXPOSTO NO SHOPPING"
 * ============================================================================
 * - Fundo: foto 360° de um átrio de galeria comercial (HDRI CC0 do Poly Haven)
 *   projetada no chão (GroundedSkybox): o carro fica APOIADO no piso do shopping.
 * - Uma plataforma baixa preto-laca com borda cromada deixa o carro levemente elevado,
 *   como em exposição de shopping.
 */

export const PODIUM_HEIGHT = 0.16;

export function createMallStage(scene, renderer, config) {
  const stage = config.stage || {};
  const group = new THREE.Group();
  group.name = 'MallStage';
  scene.add(group);

  // 1. Shopping ao fundo DESFOCADO (como foto de carro com profundidade de campo):
  //    esconde a baixa resolução da foto 360° e deixa o carro como protagonista.
  new THREE.TextureLoader().load(stage.backgroundPath, (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    scene.backgroundBlurriness = stage.blur ?? 0.22;
    scene.backgroundIntensity = stage.backgroundBrightness ?? 1.15;
    scene.backgroundRotation.set(0, stage.rotationY ?? 0, 0);
  });

  // 2. Piso de mármore polido claro (como o de shopping) que reflete o carro e
  //    se dissolve no fundo desfocado nas bordas.
  const fadeCanvas = document.createElement('canvas');
  fadeCanvas.width = fadeCanvas.height = 256;
  const fctx = fadeCanvas.getContext('2d');
  const fgrad = fctx.createRadialGradient(128, 128, 30, 128, 128, 128);
  fgrad.addColorStop(0, '#fff');
  fgrad.addColorStop(0.45, '#fff');
  fgrad.addColorStop(1, '#000');
  fctx.fillStyle = fgrad;
  fctx.fillRect(0, 0, 256, 256);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(26, 96),
    new THREE.MeshPhysicalMaterial({
      color: stage.floorColor || '#cfc7bb',
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.6,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.9,
      alphaMap: new THREE.CanvasTexture(fadeCanvas),
      transparent: true,
      depthWrite: false,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -1;
  group.add(floor);

  // 2. Plataforma baixa: preto laca com verniz + borda cromada
  const R = 3.25;
  const lacquer = new THREE.MeshPhysicalMaterial({
    // Acetinado: não vira espelho branco refletindo o estúdio (isso tinha cara de jogo)
    color: '#0b0c0d',
    metalness: 0.0,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.6,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: '#e8ecea',
    metalness: 1.0,
    roughness: 0.12,
    envMapIntensity: 1.4,
  });

  const podium = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.05, PODIUM_HEIGHT, 96), lacquer);
  podium.position.y = PODIUM_HEIGHT / 2;
  group.add(podium);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.005, 0.018, 10, 128), chrome);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = PODIUM_HEIGHT;
  group.add(rim);

  // 3. Sombra de contato da plataforma no piso (sem custo de sombra em tempo real)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 256;
  const sg = shadowCanvas.getContext('2d');
  const sgrad = sg.createRadialGradient(128, 128, 100, 128, 128, 128);
  sgrad.addColorStop(0, 'rgba(0,0,0,0.55)');
  sgrad.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = sgrad;
  sg.fillRect(0, 0, 256, 256);
  const podShadow = new THREE.Mesh(
    new THREE.PlaneGeometry((R + 0.45) * 2, (R + 0.45) * 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
  );
  podShadow.rotation.x = -Math.PI / 2;
  podShadow.position.y = 0.004;
  group.add(podShadow);

  return { group, update: () => {} };
}
