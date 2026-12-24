/**
 * ============================================================================
 * ARQUIVO DE PERSONALIZAÇÃO CENTRAL — EDITE SEU POEMA AQUI!
 * ============================================================================
 * Assim que você terminar de escrever o poema, basta substituir os versos
 * dentro de `stanzas` (ou me mandar no chat que eu coloco e ajusto o ritmo
 * de câmera para cada verso!).
 *
 * Trilhas de câmera disponíveis (inspiradas no threejs-3d-car-viewer):
 * - 'grandReveal'  : 3/4 dianteiro imponente (abertura)
 * - 'lowProwl'     : câmera baixa rente ao chão, destacando lateral e rodas
 * - 'rearDrama'    : ângulo dramático traseiro com lanternas LED e luz esmeralda
 * - 'orbitalGlide' : panorâmica elevada contornando toda a Mercedes GLB 200
 */

export const EXPERIENCE_CONFIG = {
  // Configurações do modelo 3D (.glb)
  model: {
    // Coloque o arquivo .glb da Mercedes GLB 200 neste caminho:
    path: './assets/models/mercedes-glb200.glb',
    // Pintura de fábrica aplicada na lataria (qualquer cor que o .glb tenha vindo).
    // Branco Polar sólido com verniz: troque `color` para mudar a cor do carro.
    paint: {
      // Preto metálico (tipo Obsidian Black): a base metálica acetinada dá profundidade e o
      // verniz espelhado por cima dá o reflexo nítido. Sólido + liso = cara de plástico.
      color: '#0c0e10',
      metalness: 0.62,
      roughness: 0.34,
      clearcoatRoughness: 0.0,
      envMapIntensity: 1.5,
    },
    // Comprimento padrão normalizado em metros (Mercedes GLB 200 real = 4.63m)
    targetLengthMeters: 4.63,
    // Crédito exigido pela licença CC Attribution do modelo do Sketchfab
    // (aparece pequeno no rodapé do final apenas quando o .glb real carregar)
    credit: 'Modelo 3D "Mercedes GLB AMG" por RADMATTER12 (Sketchfab) · CC BY 4.0',
  },

  // Reflexos realistas: HDRI de estúdio fotográfico (Poly Haven, CC0 — sem crédito obrigatório)
  environment: {
    // Reflexos da pintura vêm de um estúdio NEUTRO (softboxes brancas); o shopping fica só
    // no fundo. O teto azul do shopping refletido no preto parecia mancha de textura.
    hdriPath: './assets/env/studio_small_09_1k.hdr',
    intensity: 1.0,
    rotationY: 0.6,
  },

  // Cenário: carro exposto em cima de uma plataforma no átrio de um shopping
  // (foto 360° CC0 do Poly Haven). Para voltar ao palco noturno: type: 'night'.
  stage: {
    type: 'mall',
    backgroundPath: './assets/env/royal_esplanade_2k.jpg',
    cameraHeight: 1.7,
    radius: 48,
    rotationY: 0,
    backgroundBrightness: 1.0,
  },

  // Filme do carro pré-renderizado no Blender (Cycles), controlado pelo scroll.
  // Para usar o 3D em tempo real: enabled: false (ou abra o site com ?realtime).
  frames: {
    enabled: true,
    path: './assets/frames/film_',
    ext: 'webp',
    digits: 4,
    // 612 quadros (48 por segundo de filme), fundo transparente: o céu estrelado do
    // site aparece atrás do carro. O filme antigo com o shopping está em assets/frames_v2.
    count: 612,
    introEnd: 120,     // quadros 0–120: carro acorda (toca sozinho ao tocar em "Começar")
    introSeconds: 4.2,
    // [quadro inicial, texto do selo no topo]
    shots: [
      [0, 'GLB 200 · DESPERTAR'],
      [160, 'GLB 200 · FARÓIS LED'],
      [256, 'GLB 200 · PINÇA ESMERALDA'],
      [350, 'GLB 200 · PERFIL'],
      [444, 'GLB 200 · TRASEIRA'],
      [524, 'GLB 200 · GRAND FINALE'],
    ],
  },

  // Pós-processamento cinematográfico (só no modo 3D em tempo real). quality: 'auto' (desce sozinho se o celular
  // engasgar) | 'high' | 'medium' | 'low'. Para desligar tudo: postFX: false
  postFX: {
    quality: 'auto',
    bloom: 0.14,         // brilho em volta das luzes (alto demais = cara de game)
    bloomThreshold: 0.95,
    contrast: 0.25,      // curva em S (pretos profundos)
    saturation: 1.08,
    sharpen: 0.3,        // nitidez de foto
    aberration: 0.0015,  // franja colorida de lente só nos cantos da tela
    vignette: 0.45,      // escurece os cantos
    grain: 0.03,         // grão de filme
  },

  // Configurações das duas músicas (coloque os arquivos .mp3 em assets/audio/)
  audio: {
    // Música do poema: salve a música que você escolher como assets/audio/chill.mp3
    // e troque o título abaixo pelo nome dela (aparece no indicador "tocando agora").
    chillPath: './assets/audio/chill.mp3',
    chillTitle: 'Arcade Fire & Owen Pallett · Song on the Beach',
    synthFallback: false, // true = toca um pad sintético enquanto não houver .mp3
    // Verso V: a música do poema dá lugar ao BTS em crossfade e depois volta.
    // Salve a música como assets/audio/bts.mp3. btsStartAt = segundo em que ela começa
    // (ex.: 45 para entrar direto no refrão).
    btsPath: './assets/audio/bts.mp3',
    btsTitle: 'BTS · Dynamite',
    btsStartAt: 65, // refrão ("'Cause I, I, I'm in the stars tonight") começa em 1:05.8 neste mp3
    resenhaPath: './assets/audio/resenha-dos-amigos-pt2.mp3',
    resenhaTitle: 'Resenha dos Amigos 2.0 🔊',
    // Volumes (0–1). A música do poema baixinha de fundo (o Arcade Fire é gravado ~12 dB mais
    // baixo que o The Smiths, por isso o número maior), o BTS só um pouco acima dela.
    // A Resenha fica mais alta de propósito (é a piada).
    chillVolume: 0.42,
    btsVolume: 0.1,
    resenhaVolume: 0.38,
  },

  // Tela inicial (antes de começar)
  intro: {
    // Nome que aparece na abertura (título "Para Barbara" e no canto de cima)
    dedication: 'Barbara',
    titleHtml: 'Para <span class="dedication-name"></span>',
    subtitle: 'Coloque um fone (ou aumente um pouco o volume) e deslize sem pressa.',
    buttonLabel: 'Começar',
  },

  // Primeira tela após o reveal cinematográfico
  hero: {
    kicker: '', // vazio = sem rótulo acima do texto
    heading: '', // sem título: o poema abre direto (para voltar, escreva o título aqui)
    lead: 'Deslize devagar. A câmera e as palavras acompanham o seu dedo.',
  },

  // ==========================================================================
  // ESTROFES DO SEU POEMA (SUBSTITUA AQUI PELO SEU TEXTO REAL)
  // Você pode adicionar quantas estrofes quiser!
  // ==========================================================================
  // O poema — texto exatamente como o autor escreveu.
  // special: 'music' = a página para nesse verso, sobe o card do álbum e a música troca.
  // closing = linha final em destaque (assinatura).
  // '' (linha vazia) = respiro entre dois blocos dentro do mesmo verso.
  stanzas: [
    {
      kicker: 'Abertura',
      lines: [
        'Tudo começou com um match no Tinder',
        'e uma promessa',
        'feita com a confiança de quem acha',
        'que nunca vai precisar cumprir.',
        'Fui stalkear o insta, claro,',
        'mas na minha cabeça o dia já tava resolvido:',
        'eu ia comer uma pizza, rir um pouco',
        'e voltar pra casa.',
      ],
    },
    {
      kicker: 'Verso 1',
      lines: [
        'Só que tu mandou um áudio.',
        'E é meio ridículo admitir isso, mas kkkkk',
        'até o jeito que tu terminava as palavras',
        'me dava vontade de apertar o play de novo.',
        'Eu tinha uma resposta pronta.',
        'Ou tinha antes de te ouvir.',
      ],
    },
    {
      kicker: 'Verso 2',
      lines: [
        'No nosso primeiro date,',
        'o ar do carro tava tão forte',
        'que eu podia muito bem botar a culpa nele',
        'pela minha mão gelada.',
        'Pelo resto, não.',
        'Até o GPS se perdeu,',
        'e mesmo assim a gente se acertou.',
      ],
    },
    {
      kicker: 'Verso 3',
      lines: [
        'A pizza nem entrou na história.',
        'A gente foi de japonês',
        'e sentou pra julgar cada peça',
        'como se o Anton Ego tivesse aberto uma filial.',
        'Os hashis se bateram,',
        'a gente terminou os drinks',
        'e, mesmo com o tanque quase cheio,',
        'foi atrás do bendito gelato do Beefbar.',
      ],
    },
    {
      kicker: 'Verso 4',
      lines: [
        'Hoje, se alguém fala Bachir,',
        'eu escuto primeiro a tua carta de repúdio',
        'e só depois lembro que é sorvete kkkkkkkkk',
      ],
    },
    {
      kicker: 'Verso 5',
      lines: [
        'Te deixei em casa',
        'e fui pensando no caminho:',
        'eu tinha saído só pra me divertir,',
        'mas eu gostei de sair contigo.',
        'Gostei de ti.',
        '',
        'Eu tinha acabado de te deixar na tua porta',
        'e já tava arrumando assunto',
        'pra te ver de novo.',
      ],
    },
    {
      kicker: 'Verso 6',
      lines: [
        'Passou um tempo.',
        'Vieram os bons-dias.',
        'O celular acendia, eu lia,',
        'e a distância continuava do mesmo tamanho.',
        '',
        'Até que um dia a gente andou de braço dado',
        'e todos os meus problemas desapareceram naquele instante.',
      ],
    },
    {
      kicker: 'Verso 7',
      special: 'music',
      lines: [
        'E eu, cada dia mais viciado',
        'em descobrir qualquer coisa sobre quem tu era:',
        'os russos que tu lia,',
        'teu passado obscuro no LoL,',
        'teu gosto questionável por BTS',
        'e teu péssimo gosto que não permite nem um sambinha kkkkkkk',
        '',
        'Eu descobria uma coisa de ti',
        'e ficava contente por saber.',
        'Nem precisava ser uma coisa importante.',
      ],
    },
    {
      kicker: 'Verso 8',
      lines: [
        'A gente continuou.',
        'E olha a gente agora:',
        'com os números da Mega-Sena',
        'e a nossa querida Mercedes.',
        'Faltam sete dias pra vc tirar ela de lá',
        'e me buscar aqui em Atibaia.',
      ],
    },
    {
      kicker: 'Verso 9',
      lines: [
        'Talvez tu não lembre daquela promessa',
        'que eu fiz lá no começo, no Tinder.',
        'Aquela que não ia dar em nada.',
        'Eu falei aquilo achando que nunca ia precisar cumprir.',
        'Agora eu quero cumprir.',
        '',
        'Obrigado por todos os dias contigo.',
        'Sou muito feliz de te conhecer, Bah.',
      ],
      closing: ['Atenciosamente,', 'Ravi'],
      note: 'Continue descendo — deixei uma última surpresa no final.',
    },
  ],
  // Momento BTS no Verso 7 (o do 'gosto questionável por BTS'): card do álbum + troca suave de música.
  // Coloque a capa em assets/img/bts-album.jpg (se não houver, aparece uma capa estilizada).
  musicMoment: {
    coverPath: './assets/img/bts-album.jpg',
    track: 'Dynamite',
    artist: 'BTS',
    album: 'BE',
  },

  // Ato Final + Surpresa Engraçada ("Resenha dos Amigos Pt. 2")
  finale: {
    kicker: 'Um último presentinho',
    title: 'Tó, para tu',
    titleHtml: 'Tó, para tu',
    message:
      'Eu sei que moro muito longe, infelizmente. Não vou conseguir te dar um lírio hoje, ' +
      'mas com muito carinho eu fiz isso para você.',
    buttonLabel: 'Clique aqui para escutar a última música kkkk',
    buttonActiveLabel: 'Resenha dos Amigos 2.0 ativada! 🔊',
    jokeMessage: '', // vazio = nenhuma frase aparece depois do botão
    signature: 'Com todo o carinho do mundo, pra você ♡',
  },
};
