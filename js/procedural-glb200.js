import * as THREE from 'three';

/**
 * ============================================================================
 * MODELO 3D PROCEDURAL DE RESERVA (FALLBACK): MERCEDES-BENZ GLB 200
 * ============================================================================
 * Por que este arquivo existe?
 * - Enquanto você ainda não coloca o arquivo `mercedes-glb200.glb` baixado
 *   em `assets/models/`, a experiência já roda 100% em 3D com um SUV estilizado
 *   nas proporções reais da GLB 200 (4.63m x 1.83m x 1.66m), teto reto SUV,
 *   grade frontal com estrela de 3 pontas, faróis LED High Performance,
 *   lanternas traseiras duplas e Ambient Lighting verde-esmeralda.
 * - Assim que você adicionar `assets/models/mercedes-glb200.glb`, o carregador
 *   usa automaticamente o seu arquivo .glb no lugar deste modelo!
 */

export function createProceduralGLB200() {
  const carGroup = new THREE.Group();
  carGroup.name = 'Procedural_Mercedes_GLB200';

  // Pintura Branco Polar com verniz (mesmo acabamento do .glb real; nome da variável mantido)
  const obsidianPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#050607'),
    metalness: 0.0,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
  });

  const matteTrim = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#121617'),
    metalness: 0.25,
    roughness: 0.72,
  });

  const darkChrome = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfd6d3'),
    metalness: 0.96,
    roughness: 0.14,
  });

  const tintedGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#08120f'),
    metalness: 0.15,
    roughness: 0.06,
    transmission: 0.35,
    transparent: true,
    opacity: 0.88,
    clearcoat: 1.0,
  });

  const tireRubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0e1011'),
    metalness: 0.05,
    roughness: 0.88,
  });

  const alloyRim = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b8c0bd'),
    metalness: 0.92,
    roughness: 0.2,
  });

  const brakeCaliper = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1b6d4e'), // Pinça verde-esmeralda sutil para conversar com a paleta!
    metalness: 0.7,
    roughness: 0.3,
  });

  // Materiais emissivos controláveis (Faróis LED, Lanternas e Ambient Lighting Esmeralda)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#eef7f4'),
    emissiveIntensity: 3.4,
    roughness: 0.1,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8c0d18'),
    emissive: new THREE.Color('#ff1c33'),
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });

  const ambientEmeraldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2fa377'),
    emissive: new THREE.Color('#27a876'),
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });

  // ==========================================================================
  // 1. CARROCERIA INFERIOR ATÉ A LINHA DE CINTURA (EXTRUSÃO LATERAL DA GLB 200)
  // Separar a base opaca (até y = 1.08) da cabine envidraçada garante que os
  // vidros laterais, para-brisa e o Ambient Lighting interno fiquem 100% visíveis!
  // Eixo Z = comprimento (-2.28 traseira até +2.29 dianteira)
  // ==========================================================================
  const lowerBodyShape = new THREE.Shape();
  lowerBodyShape.moveTo(-2.22, 0.36); // Para-choque traseiro baixo
  lowerBodyShape.lineTo(-2.28, 0.64); // Traseira vertical
  lowerBodyShape.lineTo(-2.18, 1.08); // Linha de cintura traseira
  lowerBodyShape.lineTo(0.95, 1.09);  // Base do para-brisa
  lowerBodyShape.lineTo(1.98, 1.02);  // Capô musculoso
  lowerBodyShape.lineTo(2.26, 0.84);  // Nariz frontal alto
  lowerBodyShape.lineTo(2.29, 0.44);  // Para-choque dianteiro
  lowerBodyShape.lineTo(2.14, 0.32);  // Base dianteira
  lowerBodyShape.lineTo(-2.12, 0.32); // Assoalho
  lowerBodyShape.closePath();

  const lowerBodyGeo = new THREE.ExtrudeGeometry(lowerBodyShape, {
    steps: 1,
    depth: 1.7,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 5,
  });
  lowerBodyGeo.translate(0, 0, -0.85);
  lowerBodyGeo.rotateY(-Math.PI / 2);

  const lowerBodyMesh = new THREE.Mesh(lowerBodyGeo, obsidianPaint);
  lowerBodyMesh.name = 'Body_Obsidian_Lower';
  carGroup.add(lowerBodyMesh);

  // Saia lateral inferior e protetores de caixa de roda (estilo SUV GLB)
  const lowerCladding = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 0.14, 4.44),
    matteTrim
  );
  lowerCladding.position.set(0, 0.34, 0.01);
  carGroup.add(lowerCladding);

  // ==========================================================================
  // 2. CABINE ENVIDRAÇADA + TETO RETO GLB + TETO PANORÂMICO + ROOF RAILS
  // ==========================================================================
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-2.06, 1.06);
  cabinShape.lineTo(-1.82, 1.56);
  cabinShape.lineTo(0.28, 1.56);
  cabinShape.lineTo(0.92, 1.06);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    steps: 1,
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.03,
    bevelSegments: 4,
  });
  cabinGeo.translate(0, 0, -0.77);
  cabinGeo.rotateY(-Math.PI / 2);

  const cabinGlass = new THREE.Mesh(cabinGeo, tintedGlass);
  cabinGlass.name = 'Cabin_Glass';
  carGroup.add(cabinGlass);

  // Teto metálico reto característico da Mercedes GLB (acima dos vidros)
  const roofCapShape = new THREE.Shape();
  roofCapShape.moveTo(-1.84, 1.54);
  roofCapShape.lineTo(-1.74, 1.63);
  roofCapShape.lineTo(0.24, 1.63);
  roofCapShape.lineTo(0.36, 1.54);
  roofCapShape.closePath();

  const roofCapGeo = new THREE.ExtrudeGeometry(roofCapShape, {
    steps: 1,
    depth: 1.52,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.03,
    bevelSegments: 4,
  });
  roofCapGeo.translate(0, 0, -0.76);
  roofCapGeo.rotateY(-Math.PI / 2);

  const roofCapMesh = new THREE.Mesh(roofCapGeo, obsidianPaint);
  roofCapMesh.name = 'Roof_Obsidian';
  carGroup.add(roofCapMesh);

  // Colunas B e D escuras dando estrutura SUV real
  [-0.79, 0.79].forEach((x) => {
    const pillarB = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.5, 0.14),
      obsidianPaint
    );
    pillarB.position.set(x, 1.32, -0.32);
    carGroup.add(pillarB);

    const pillarC = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.5, 0.2),
      obsidianPaint
    );
    pillarC.position.set(x, 1.32, -1.32);
    carGroup.add(pillarC);
  });

  // Teto panorâmico fumê integrado
  const panoRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.025, 1.55),
    tintedGlass
  );
  panoRoof.position.set(0, 1.655, -0.72);
  carGroup.add(panoRoof);

  // Barras longitudinais no teto (Roof Rails da GLB 200)
  [-0.64, 0.64].forEach((x) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.045, 2.02),
      darkChrome
    );
    rail.position.set(x, 1.685, -0.72);
    carGroup.add(rail);
  });

  // ==========================================================================
  // 3. DIANTEIRA MERCEDES: GRADE FRONTAL + ESTRELA DE 3 PONTAS + FARÓIS LED
  // ==========================================================================
  const grilleFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.36, 0.08),
    matteTrim
  );
  grilleFrame.position.set(0, 0.74, 2.31);
  carGroup.add(grilleFrame);

  // Barra horizontal cromada dupla da grade GLB 200
  [-0.06, 0.06].forEach((yOffset) => {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, 0.028, 0.095),
      darkChrome
    );
    slat.position.set(0, 0.74 + yOffset, 2.32);
    carGroup.add(slat);
  });

  // Emblema circular + Estrela de 3 pontas estilizada
  const emblemGroup = new THREE.Group();
  emblemGroup.position.set(0, 0.74, 2.375);

  const emblemRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.014, 12, 32),
    darkChrome
  );
  emblemGroup.add(emblemRing);

  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(
      new THREE.ConeGeometry(0.018, 0.11, 4),
      darkChrome
    );
    const angle = (i * Math.PI * 2) / 3;
    spoke.rotation.z = angle;
    spoke.position.set(-Math.sin(angle) * 0.052, Math.cos(angle) * 0.052, 0);
    emblemGroup.add(spoke);
  }
  carGroup.add(emblemGroup);

  // Faróis LED High Performance (esquerdo e direito) com DRL assinatura
  [-0.72, 0.72].forEach((x) => {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.17, 0.16),
      matteTrim
    );
    housing.position.set(x, 0.84, 2.22);
    housing.rotation.y = x > 0 ? -0.18 : 0.18;
    carGroup.add(housing);

    const drlTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.025, 0.04),
      headlightMat
    );
    drlTop.position.set(x, 0.89, 2.3);
    drlTop.rotation.y = x > 0 ? -0.18 : 0.18;
    carGroup.add(drlTop);

    const drlCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.06, 0.04),
      headlightMat
    );
    drlCore.position.set(x * 0.96, 0.83, 2.3);
    drlCore.rotation.y = x > 0 ? -0.18 : 0.18;
    carGroup.add(drlCore);
  });

  // ==========================================================================
  // 4. TRASEIRA: LANTERNAS DUPLAS LED + DIFUSOR ESPORTIVO + ESCAPAMENTOS
  // ==========================================================================
  [-0.64, 0.64].forEach((x) => {
    const tailLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.11, 0.06),
      taillightMat
    );
    tailLed.position.set(x, 0.97, -2.26);
    carGroup.add(tailLed);

    const exhaust = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.075, 0.06),
      darkChrome
    );
    exhaust.position.set(x * 0.88, 0.37, -2.27);
    carGroup.add(exhaust);
  });

  // ==========================================================================
  // 5. AMBIENT LIGHTING VERDE-ESMERALDA (DETALHE ASSINATURA DA EXPERIÊNCIA)
  // Faixa luminosa sutil visível pela cabine + contorno inferior discreto
  // ==========================================================================
  const cabinAmbient = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.022, 1.35),
    ambientEmeraldMat
  );
  cabinAmbient.position.set(0, 1.13, -0.15);
  carGroup.add(cabinAmbient);

  // Retrovisores externos
  [-0.96, 0.96].forEach((x) => {
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.1, 0.14),
      obsidianPaint
    );
    mirror.position.set(x, 1.15, 0.56);
    carGroup.add(mirror);
  });

  // ==========================================================================
  // 6. RODAS ESPORTIVAS AMG (4 RODAS COM 5 RAIOS DUPLOS + PINÇA VERDE)
  // ==========================================================================
  const wheels = [];
  const wheelPositions = [
    { x: 0.88, y: 0.38, z: 1.44 },  // Dianteira esquerda
    { x: -0.88, y: 0.38, z: 1.44 }, // Dianteira direita
    { x: 0.88, y: 0.38, z: -1.39 }, // Traseira esquerda
    { x: -0.88, y: 0.38, z: -1.39 },// Traseira direita
  ];

  const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.25, 36);
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.26, 28);
  rimGeo.rotateZ(Math.PI / 2);

  const hubGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.275, 16);
  hubGeo.rotateZ(Math.PI / 2);

  wheelPositions.forEach((pos) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(pos.x, pos.y, pos.z);

    const tire = new THREE.Mesh(tireGeo, tireRubber);
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(rimGeo, matteTrim);
    wheelGroup.add(rim);

    // 5 raios esportivos prateados
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.27, 0.036, 0.5),
        alloyRim
      );
      spoke.rotation.x = (i * Math.PI) / 5;
      wheelGroup.add(spoke);
    }

    const hub = new THREE.Mesh(hubGeo, darkChrome);
    wheelGroup.add(hub);

    // Pinça de freio verde-esmeralda discreta
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.1),
      brakeCaliper
    );
    caliper.position.set(pos.x > 0 ? -0.02 : 0.02, 0.04, -0.14);
    wheelGroup.add(caliper);

    carGroup.add(wheelGroup);
    wheels.push(wheelGroup);
  });

  return {
    root: carGroup,
    headlightMaterials: [headlightMat],
    taillightMaterials: [taillightMat],
    ambientMaterials: [ambientEmeraldMat],
    wheels,
  };
}
