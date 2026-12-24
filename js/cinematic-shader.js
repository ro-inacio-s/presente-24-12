/**
 * Pós-processamento "de cinema" num ÚNICO passe (barato no celular):
 * nitidez, aberração cromática de lente, curva de contraste em S, saturação,
 * split-toning (sombras esverdeadas / luzes quentes), vinheta e grão de filme.
 * Roda depois do OutputPass, ou seja, já no espaço de cor da tela (sRGB).
 */
export const CinematicShader = {
  name: 'CinematicShader',
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: [1, 1] },
    time: { value: 0 },
    sharpen: { value: 0.35 },
    aberration: { value: 0.0018 },
    contrast: { value: 0.22 },
    saturation: { value: 1.12 },
    shadowTint: { value: [0.0, 0.045, 0.035] },
    highlightTint: { value: [0.018, 0.01, -0.01] },
    vignette: { value: 0.42 },
    grain: { value: 0.045 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float time, sharpen, aberration, contrast, saturation, vignette, grain;
    uniform vec3 shadowTint, highlightTint;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(443.897, 441.423));
      p += dot(p, p.yx + 19.19);
      return fract((p.x + p.y) * p.x);
    }

    void main() {
      vec2 px = 1.0 / resolution;
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);

      // Aberração cromática: cresce do centro para as bordas, como numa lente real
      vec2 off = c * smoothstep(0.08, 0.35, r2) * aberration * 12.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;

      // Nitidez (unsharp mask de 4 vizinhos): bordas e reflexos "crocantes" de foto
      vec3 blur = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb
                + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb
                + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb
                + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
      col += (col - blur * 0.25) * sharpen;
      col = max(col, 0.0);

      // Curva em S: pretos mais profundos e luzes que "estouram" de leve
      col = mix(col, col * col * (3.0 - 2.0 * col), contrast);

      // Saturação
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, saturation);

      // Split-toning: sombras puxam pro verde-esmeralda, luzes pro quente
      col += shadowTint * (1.0 - smoothstep(0.0, 0.45, luma));
      col += highlightTint * smoothstep(0.5, 1.0, luma);

      // Vinheta suave (centro intacto, cantos caem)
      col *= 1.0 - vignette * smoothstep(0.12, 0.62, r2 * 1.6);

      // Grão de filme animado (some nos claros, como película)
      float g = hash(vUv * resolution + fract(time) * 913.0) - 0.5;
      col += g * grain * (1.0 - luma * 0.6);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

/**
 * Presets de qualidade. "auto" começa em high e desce sozinho se o celular
 * não segurar ~50 fps (ver CarScene._adaptQuality).
 */
export const POSTFX_PRESETS = {
  ultra: { pixelRatio: 2.0, samples: 4, bloom: 0.55 },
  high: { pixelRatio: 2.0, samples: 4, bloom: 0.5 },
  medium: { pixelRatio: 1.5, samples: 2, bloom: 0.45 },
  low: { pixelRatio: 1.15, samples: 0, bloom: 0.4 },
};
