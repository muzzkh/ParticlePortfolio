import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { POST_BASE, postSettings } from './registry.js';

// The last pass of a styled frame. It stands in for the default grade pass (post.js),
// so a styled frame costs the same number of full-screen passes as a plain one, and it
// does three things the grade does not:
//
//   - redraws the colour: flat bands of light, a gradient map, halftone or hatching;
//   - draws ink lines, found from the scene's depth alone. The camera is orthographic,
//     so depth runs straight across any flat surface: where its second difference is
//     not zero there is a fold or an outline, and nothing else. That needs no second
//     render of the scene (no normal pass), which matters on a phone;
//   - keeps the storm dust, vignette, grain and start-up fade of the default grade.
//
// Lines are measured in canvas pixels and never thinner than one, so they hold at low
// pixel ratios; they fade into the haze with the fog, like everything else out there.

// settings given in CSS px, turned into canvas pixels for the shader
const IN_PIXELS = new Set(['inkWidth', 'cell', 'misreg', 'hatchGap', 'wobble', 'pixel', 'fringe', 'ditherCell']);
// and these land on whole pixels, or their patterns would shimmer
const WHOLE = new Set(['inkWidth', 'pixel', 'ditherCell']);
const isColour = (v) => typeof v === 'string';
const uniformName = (key) => `s${key[0].toUpperCase()}${key.slice(1)}`;

// '#rrggbb' as the numbers the screen shows (no conversion to linear light: this pass
// works on the finished, display-ready picture)
function screenColour(hex, out = new THREE.Vector3()) {
  const n = parseInt(hex.slice(1), 16);
  return out.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

// 0 by day, 1 after dark, eased across dawn and dusk
export function nightAmount(hour) {
  const ease = (a, b) => {
    const k = Math.min(1, Math.max(0, (hour - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  return hour < 12 ? 1 - ease(5.0, 6.6) : ease(18.3, 19.9);
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform float uTime;
  uniform vec2 uBuf; // the size of the picture in canvas pixels (whole numbers)
  uniform float uHeat;
  uniform float uStorm;
  uniform vec3 uStormColor;
  uniform vec2 uWindDir;
  uniform float uFade;
  uniform vec3 uFadeColor;
  uniform float uShake;
  uniform vec3 uDepth; // far - near, world units per canvas pixel, near
  uniform vec2 uFog; // near, far
  uniform float uPx; // canvas pixels per CSS pixel

  uniform float sHeat, sVignette, sGrain;
  uniform float sSat, sContrast, sGain;
  uniform vec3 sTint;
  uniform float sBands, sBandMix;
  uniform vec3 sShadowTint, sLightTint, sHazeTint;
  uniform float sShadowAmt, sLightAmt, sHazeAmt;
  uniform float sMap, sMapMidAt, sMapPeakAmt, sAccent, sAccentAt;
  uniform vec3 sMapLo, sMapMid, sMapHi, sMapPeak;
  uniform float sRiso, sCell, sMisreg;
  uniform vec3 sInkA, sInkB, sPaper;
  uniform float sHatch, sHatchGap, sHatchDots;
  uniform float sPixel, sFringe, sDither, sDitherCell, sRain;
  uniform vec3 sRainColor;
  uniform vec3 sHatchColor;
  uniform float sPaperGrain, sPaperGrid;
  uniform vec3 sGridColor;
  uniform float sInk, sInkWidth, sInkAdd, sInkGlow, sInkEdge, sWobble;
  uniform vec3 sInkColor;
  varying vec2 vUv;

  float h21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.07; a *= 0.5; }
    return s;
  }
  float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

  // Depth in world units from the near plane (the camera is orthographic: it is linear).
  float depthAt(vec2 uv) { return texture2D(tDepth, uv).x * uDepth.x; }

  // How much of a line belongs at this pixel, from four pairs of depth taps w pixels out.
  // Each pair gives the second difference of depth along one direction: zero on any flat
  // surface however steeply it is seen, and not zero at a fold or where one thing ends
  // in front of another. nearest returns the depth of the nearest thing the taps touched.
  float edgeAt(vec2 uv, float w, float d0, out float nearest) {
    vec2 px = w / uBuf;
    float e = 0.0;
    nearest = d0;
    for (int i = 0; i < 4; i++) {
      vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(0.0, 1.0) : i == 2 ? vec2(1.0, 1.0) : vec2(1.0, -1.0);
      float len = length(o) * w * uDepth.y;
      float a = depthAt(uv + o * px) - d0;
      float b = depthAt(uv - o * px) - d0;
      nearest = min(nearest, d0 + min(a, b));
      // Steep surfaces magnify every small bump: weigh the bend against the slope of the
      // surface the pixel is on (the smaller of the two one-sided slopes).
      float slope = min(abs(a), abs(b)) / len;
      float bend = (a + b) / len / (1.0 + 1.5 * slope) * sInkEdge;
      float fold = smoothstep(0.3, 0.7, abs(bend));
      // An outline is drawn once, by the pixel just behind the nearer thing. The pixel on
      // the nearer thing sees the same step the other way; without this the line doubles.
      if (bend > 0.0) fold *= 1.0 - smoothstep(2.0, 4.0, bend);
      e = max(e, fold);
    }
    return e;
  }

  // Round halftone dots on a turned grid; v is how much of the cell they cover (0 to 1).
  float dots(vec2 p, float cell, float angle, float v) {
    float c = cos(angle), s = sin(angle);
    vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y) / cell;
    float d = length(fract(q) - 0.5);
    float r = sqrt(clamp(v, 0.0, 1.0)) * 0.72;
    float aa = 0.75 / cell;
    return (1.0 - smoothstep(r - aa, r + aa, d)) * step(0.004, v);
  }

  // Ordered-dither thresholds (a 4x4 Bayer matrix), 0 to 1, for the cell at a.
  float bayer2(vec2 a) {
    a = floor(a);
    return fract(a.x / 2.0 + a.y * a.y * 0.75);
  }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

  // Parallel pen strokes that thicken as v goes from 0 to 1.
  float strokes(vec2 p, float gap, float angle, float v) {
    float s = dot(p, vec2(cos(angle), sin(angle))) / gap;
    float d = abs(fract(s) - 0.5) * gap;
    float half_ = clamp(v, 0.0, 1.0) * gap * 0.3;
    return (1.0 - smoothstep(half_ - 0.6, half_ + 0.6, d)) * step(0.004, v);
  }

  void main() {
    vec2 uv = vUv;
    vec2 fc = vUv * uBuf;
    float aspect = uBuf.x / uBuf.y;

    // heat shimmer, as in the default grade (most styles turn it off: it bends lines)
    if (sHeat > 0.0) {
      float hs = uHeat * sHeat * (0.25 + 0.75 * smoothstep(0.1, 1.0, uv.y));
      vec2 hp = vec2(uv.x * aspect * 38.0, uv.y * 24.0 - uTime * 1.6);
      uv += vec2(vn(hp) - 0.5, vn(hp + 17.3) - 0.5) * 0.0022 * hs;
    }
    // big square pixels: the picture, and the depth the lines are found from, are read
    // at the middle of each block
    // (the middle pixel of the block, never the seam between two, whatever its size)
    if (sPixel > 1.5) uv = (floor(uv * uBuf / sPixel) * sPixel + floor(sPixel * 0.5) + 0.5) / uBuf;
    vec3 col = texture2D(tDiffuse, uv).rgb;
    // plates printed a little apart: red to one side, blue to the other
    if (sFringe > 0.0) {
      vec2 f = vec2(sFringe, 0.0) / uBuf;
      col.r = texture2D(tDiffuse, uv + f).r;
      col.b = texture2D(tDiffuse, uv - f).b;
    }
    // colour fringe while the ground shakes
    if (uShake > 0.001) {
      vec2 dir = (uv - 0.5) * uShake * 0.004;
      col.r = texture2D(tDiffuse, uv + dir).r;
      col.b = texture2D(tDiffuse, uv - dir).b;
    }

    // storm: layered, wind-driven dust sheets, laid under the redrawing so the dust is
    // drawn in the style's own colours and the lines stay on top of it
    if (uStorm > 0.001) {
      vec2 sp = vec2(uv.x * aspect, uv.y) * 3.0;
      vec2 flow = uWindDir * uTime;
      float d1 = fbm(sp * 1.1 - flow * 0.9);
      float d2 = fbm(sp * 2.7 - flow * 2.1 + 5.0);
      float d3 = fbm(sp * 6.0 - flow * 4.5 + 11.0);
      float dust = smoothstep(0.25, 0.95, d1 * 0.55 + d2 * 0.3 + d3 * 0.15);
      float amt = uStorm * (0.1 + 0.36 * dust);
      col = mix(col, uStormColor * (0.8 + 0.3 * d2), amt);
      vec2 wd = normalize(uWindDir * vec2(aspect, 1.0));
      vec2 sq = vec2(uv.x * aspect, uv.y);
      float along = dot(sq, wd);
      float across = dot(sq, vec2(-wd.y, wd.x));
      float st = smoothstep(0.8, 1.0, vn(vec2(along * 6.0 - uTime * 7.0, across * 140.0)))
               * smoothstep(0.35, 0.8, vn(vec2(along * 2.0 - uTime * 3.0, across * 9.0)));
      col += uStormColor * st * uStorm * 0.12;
    }

    // ---- colour ----
    float l = luma(col);
    col = mix(vec3(l), col, sSat);
    col = max((col - 0.5) * sContrast + 0.5, 0.0) * sGain * sTint;
    l = luma(col);


    // flat steps of light: the shading is pulled onto a few even bands, with an edge
    // between bands about a pixel soft so it never crawls
    float lq = l;
    if (sBands > 0.5) {
      float x = l * sBands - 0.5;
      float w = clamp(fwidth(x) * 0.9, 0.03, 0.5);
      lq = (floor(x) + smoothstep(0.5 - w, 0.5 + w, fract(x)) + 0.5) / sBands;
      lq = mix(l, lq, sBandMix);
      col *= lq / max(l, 0.001);
    }
    // one colour for the shade and one for the light, as a colourist would lay them
    col = mix(col, sShadowTint, sShadowAmt * (1.0 - smoothstep(0.2, 0.7, lq)));
    col = mix(col, sLightTint, sLightAmt * smoothstep(0.62, 1.0, lq));
    // distance as a clean wash of one colour, in place of the default's dusty haze
    // (a storm brings the dust back)
    if (sHazeAmt > 0.0) {
      float haze = smoothstep(uFog.x, uFog.y, uDepth.z + depthAt(uv));
      col = mix(col, sHazeTint, haze * sHazeAmt * (1.0 - uStorm));
    }


    // gradient map: dark to light in three colours. Strongly coloured light (the glow of
    // the stones, the lines in the sand) may keep its own colour through it.
    if (sMap > 0.0) {
      float t = clamp(lq, 0.0, 1.0);
      vec3 g = t < sMapMidAt ? mix(sMapLo, sMapMid, t / sMapMidAt) : mix(sMapMid, sMapHi, (t - sMapMidAt) / (1.0 - sMapMidAt));
      g = mix(g, sMapPeak, sMapPeakAmt * smoothstep(0.8, 0.96, t));
      float chroma = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
      float keep = sAccent * smoothstep(sAccentAt, sAccentAt + 0.35, chroma);

      col = mix(col, mix(g, col, keep), sMap);
    }

    // two inks overprinted on paper. The bright ink covers all but the highlights, the
    // dark ink the shade; each is a halftone screen at its own angle, and the bright
    // plate reads the picture a little to one side, as a press out of register does.
    if (sRiso > 0.0) {
      float lb = luma(texture2D(tDiffuse, uv + vec2(sMisreg, -sMisreg * 0.6) / uBuf).rgb) * sGain;
      float mottle = 0.86 + 0.14 * vn(fc / uPx * 0.9);
      float covB = dots(fc, sCell, 0.262, smoothstep(0.92, 0.34, lb)) * mottle;
      float covA = dots(fc, sCell, 1.309, smoothstep(0.56, 0.1, l)) * mottle;
      vec3 print = sPaper * mix(vec3(1.0), sInkB, covB) * mix(vec3(1.0), sInkA, covA);
      col = mix(col, print, sRiso);
    }

    // one bit: every pixel is the light colour or the dark one, the tones between them
    // made by an ordered dither
    if (sDither > 0.0) {
      float t = bayer4(fc / sDitherCell) * 0.9 + 0.05;
      col = mix(col, lq > t ? sMapHi : sMapLo, sDither);
    }

    // the shade hatched in: strokes that thicken as it darkens, crossed in the deepest
    // (or, for a comic, a screen of dots)
    if (sHatch > 0.0) {
      float h;
      if (sHatchDots > 0.5) {
        h = dots(fc, sHatchGap, 0.5, smoothstep(0.62, 0.12, l) * 0.55);
      } else {
        h = strokes(fc, sHatchGap, 0.785, smoothstep(0.58, 0.2, l));
        h = max(h, strokes(fc, sHatchGap, -0.785, smoothstep(0.3, 0.05, l)));
      }
      col = mix(col, sHatchColor, h * sHatch);
    }

    // ruled drafting paper: fine squares, every fifth line heavier
    if (sPaperGrid > 0.0) {
      vec2 g = fc / (uPx * 16.0);
      vec2 fine = abs(fract(g) - 0.5) * uPx * 16.0;
      vec2 bold = abs(fract(g / 5.0) - 0.5) * uPx * 80.0;
      float ruled = (1.0 - smoothstep(0.0, uPx, min(fine.x, fine.y))) * 0.45
                  + (1.0 - smoothstep(0.0, uPx * 1.2, min(bold.x, bold.y))) * 0.55;
      col = mix(col, sGridColor, min(ruled, 1.0) * sPaperGrid);
    }

    // ---- lines ----
    if (sInk > 0.0) {
      // a slow waver, fixed to the page, for lines drawn by hand
      vec2 duv = uv + (vec2(vn(fc / uPx * 0.045), vn(fc / uPx * 0.045 + 31.7)) - 0.5) * 2.0 * sWobble / uBuf;
      float d0 = depthAt(duv);
      float nearest;
      float e = edgeAt(duv, sInkWidth, d0, nearest);
      // lines sink into the haze with whatever they outline
      float clear = 1.0 - smoothstep(uFog.x, uFog.y, uDepth.z + nearest);
      float line = e * sInk * clear;
      col = mix(col, sInkColor, line * (1.0 - sInkAdd));
      col += sInkColor * line * sInkAdd;
      if (sInkGlow > 0.0) {
        float n2;
        col += sInkColor * edgeAt(duv, sInkWidth * 3.0, d0, n2) * sInkGlow * clear;
      }
    }

    // falling columns of glyphs: each column has its own speed, a bright head and a
    // tail that fades above it; the glyphs are small random patterns that keep changing
    if (sRain > 0.0) {
      vec2 cell = vec2(9.0, 14.0) * uPx;
      vec2 g = floor(fc / cell);
      float seed = h21(vec2(g.x, 7.0));
      float span = 14.0 + 18.0 * h21(vec2(g.x, 3.0));
      float s = fract(g.y / span + uTime * (0.25 + seed * 0.5) * 12.0 / span + seed * 7.0);
      vec2 sub = floor(fract(fc / cell) * vec2(5.0, 7.0));
      float glyph = floor(uTime * (1.5 + 5.0 * h21(g)) + h21(g + 13.1) * 100.0);
      float bit = step(0.5, h21(sub + glyph * 17.0 + g * 3.7)) * step(sub.x, 3.5) * step(sub.y, 5.5);
      bit *= step(seed, 0.72); // some columns stay empty
      col += sRainColor * bit * pow(1.0 - s, 3.0) * sRain;
      col += vec3(0.8) * bit * step(s, 1.0 / span) * sRain;
    }

    // the grain of the sheet

    if (sPaperGrain > 0.0) {
      vec2 pp = fc / uPx;
      col *= 1.0 - sPaperGrain * (0.07 * fbm(pp * 0.5) + 0.035 * h21(floor(pp * 1.5)));
    }

    // vignette, film grain and the start-up fade, as in the default grade
    vec2 q = vUv - 0.5;
    q.x *= aspect * 0.8;
    float vig = smoothstep(0.95, 0.25, length(q));
    col *= mix(1.0, vig, sVignette * 0.55);
    float gr = h21(vUv * uBuf + fract(uTime * 13.7) * 100.0) - 0.5;
    col += gr * 0.028 * sGrain;
    col = mix(col, uFadeColor, uFade);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class StylePass extends Pass {
  // shared: the default grade pass's uniforms. main.js keeps those up to date every
  // frame (time, storm, wind, fade…); using the same objects here means this pass sees
  // the same values without main.js knowing it exists.
  constructor({ shared, camera, scene, atmos, renderer }) {
    super();
    this.camera = camera;
    this.scene = scene;
    this.atmos = atmos;
    this.renderer = renderer;
    this.enabled = false;
    this.sceneTarget = null; // where the scene itself was last drawn: its depth is read here
    this.day = null;
    this.night = null;

    const uniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uDepth: { value: new THREE.Vector3(1, 1, 0) },
      uFog: { value: new THREE.Vector2(1, 2) },
      uPx: { value: 1 },
      uBuf: { value: new THREE.Vector2(1, 1) },
    };
    for (const name of ['uTime', 'uHeat', 'uStorm', 'uStormColor', 'uWindDir', 'uFade', 'uFadeColor', 'uShake']) uniforms[name] = shared[name];
    for (const [key, value] of Object.entries(POST_BASE)) {
      uniforms[uniformName(key)] = { value: isColour(value) ? screenColour(value) : value };
    }
    this.uniforms = uniforms;
    this.material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.material);
  }

  // Take a style's settings: the day set and the night set, colours ready to blend.
  setStyle(style) {
    const parse = (set) => Object.fromEntries(Object.entries(set).map(([k, v]) => [k, isColour(v) ? screenColour(v) : v]));
    const { day, night } = postSettings(style);
    this.day = parse(day);
    this.night = parse(night);
  }

  render(renderer, writeBuffer, readBuffer) {
    const u = this.uniforms;
    const cam = this.camera;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = this.sceneTarget ? this.sceneTarget.depthTexture : null;
    const px = renderer.getPixelRatio();
    u.uPx.value = px;
    // The buffers' sizes can carry a fraction (width times pixel ratio); the pixels
    // themselves cannot. Everything here that counts pixels uses the whole numbers.
    u.uBuf.value.set(Math.floor(readBuffer.width), Math.floor(readBuffer.height));
    u.uDepth.value.set(cam.far - cam.near, (cam.top - cam.bottom) / u.uBuf.value.y, cam.near);
    const fog = this.scene.fog;
    u.uFog.value.set(fog.near, fog.far);

    // ease every setting between its day and night value
    const n = nightAmount(this.atmos.time);
    for (const key of Object.keys(POST_BASE)) {
      const target = u[uniformName(key)];
      const a = this.day[key];
      const b = this.night[key];
      if (a.isVector3) target.value.copy(a).lerp(b, n);
      else {
        const v = a + (b - a) * n;
        target.value = !IN_PIXELS.has(key) ? v : WHOLE.has(key) ? Math.max(1, Math.round(v * px)) : v * px;

      }
    }

    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}
