// The looks the desert can be drawn in. Each one is a plain object, and adding another
// is one more object in STYLES: nothing else needs to know about it.
//
//   id, name   what it is called in the URL (?style=id) and in the controls
//   after      the film, game, show, brand or cartoon a look nods to, if any (shown
//              with the name; the look borrows a palette and a way of drawing, nothing more)
//   swatch     [ground, far ground, line]: the chip in the Style picker
//   post       how the finished frame is redrawn (see POST_BASE for every setting);
//              null leaves the frame exactly as the desert has always drawn it
//   night      settings that differ after dark, eased in over dusk and out over dawn
//   scene      changes in the world itself: bloom, the sharpness of shadows, the sand
//   hud        CSS variables set on <body>, so the interface matches the picture
//
// Colours here are the colours seen on screen (sRGB hex).

export const DEFAULT_STYLE = 'dune';

// Every post setting and its neutral value. A style lists only what it changes.
export const POST_BASE = {
  // carried over from the default look, scaled
  heat: 0, // heat shimmer (it would make drawn lines wobble)
  vignette: 0.5,
  grain: 0, // film grain
  // colour
  sat: 1,
  contrast: 1,
  gain: 1,
  tint: '#ffffff', // a colour filter over the whole picture
  bands: 0, // flat steps of light (0: smooth shading)
  bandMix: 1, // how far the shading is pulled onto those steps
  shadowTint: '#000000', // the one colour the shaded side leans to
  shadowAmt: 0,
  lightTint: '#ffffff', // and the one the lit side leans to
  lightAmt: 0,
  hazeTint: '#ffffff', // the colour distance fades to, in place of the dusty haze
  hazeAmt: 0,

  // gradient map: the picture redrawn from dark to light in three colours
  map: 0,
  mapLo: '#000000',
  mapMid: '#808080',
  mapHi: '#ffffff',
  mapMidAt: 0.5,
  mapPeak: '#ffffff', // what the very brightest things (glows, drawn lines) become
  mapPeakAmt: 0,
  accent: 0, // how much strongly coloured light (glowing things) keeps its own colour
  accentAt: 0.3, // how strongly coloured it must be to start keeping it
  // two-ink halftone print
  riso: 0,
  inkA: '#000000', // the dark ink, for the shade
  inkB: '#000000', // the bright ink, for everything but the highlights
  paper: '#ffffff',
  cell: 5, // halftone dot spacing, CSS px
  misreg: 0, // how far the second plate prints out of register, CSS px
  // hatching in the shade
  hatch: 0,
  hatchColor: '#000000',
  hatchGap: 6, // CSS px between hatch lines
  hatchDots: 0, // 1: a screen of dots in place of pen strokes
  // one bit: only mapLo and mapHi, the tones between made by an ordered dither
  dither: 0,
  ditherCell: 2, // CSS px
  // big square pixels (CSS px to a side; 0: none)
  pixel: 0,
  // red and blue printed this many CSS px apart
  fringe: 0,
  // falling columns of glyphs
  rain: 0,
  rainColor: '#ffffff',
  // the sheet it is drawn on
  paperGrain: 0,
  paperGrid: 0, // ruled squares, as on drafting paper
  gridColor: '#ffffff',
  // drawn lines, found from the depth of the scene
  ink: 0, // 0: no lines
  inkColor: '#000000',
  inkWidth: 1.25, // CSS px; never thinner than one pixel of the canvas
  inkAdd: 0, // 0: ink laid over the picture, 1: light added to it
  inkGlow: 0, // a soft halo round each line
  inkEdge: 1, // sensitivity: higher draws fainter folds
  wobble: 0, // px of hand-drawn waver
};

// The interface colours for a look, from a handful of choices: the text colour, the
// colour of the glass panels (as "r, g, b"), the accent, and optionally the hairline,
// the warning and second accent colours and the panel shadow.
function hud({ ink, glass, accent, line, blood = '#ff6a5a', blue = accent, shadow = '0 10px 40px rgba(0, 0, 0, 0.35)' }) {
  const n = parseInt(ink.slice(1), 16);
  const text = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  return {
    '--ink': ink,
    '--ink-dim': `rgba(${text}, 0.72)`,
    '--ink-faint': `rgba(${text}, 0.4)`,
    '--glass': `rgba(${glass}, 0.62)`,
    '--glass-strong': `rgba(${glass}, 0.8)`,
    '--sheet': `rgba(${glass}, 0.74)`, // the reading card
    '--sheet-solid': `rgba(${glass}, 0.92)`, // panels on a phone
    '--line': line || `rgba(${text}, 0.45)`,
    '--spice': accent,
    '--blood': blood,
    '--blue': blue,
    '--shadow': shadow,
  };
}

export const STYLES = [
  {
    id: 'dune',
    name: 'Deep desert',
    swatch: ['#dba678', '#8f86a8', '#3a2414'],
    post: null,
    scene: {},
    hud: {},
    theme: '#1a0f08',
  },
  {
    // Ligne claire, after Hergé and Moebius: flat bright colour, one cool tone for the
    // shade, and a thin even ink line round everything.
    id: 'ligne',
    name: 'Ligne claire',
    swatch: ['#ffc660', '#7fd0e0', '#221a3a'],
    post: {
      vignette: 0.12,
      sat: 1.4,
      contrast: 1.15,
      gain: 0.95,
      bands: 4,
      bandMix: 0.88,
      shadowTint: '#7a4fd0',
      shadowAmt: 0.4,
      lightTint: '#ffd45e',
      lightAmt: 0.3,
      hazeTint: '#8fdcec',
      hazeAmt: 0.9,
      ink: 0.92,
      inkColor: '#221a3a',
      inkWidth: 1.3,
    },
    night: {
      sat: 1.2,
      gain: 1.3,
      tint: '#a4b6ff', // moonlight: the whole night leans blue
      shadowTint: '#3a3aa8',
      shadowAmt: 0.4,
      lightTint: '#bcd8ff',
      lightAmt: 0.2,
      hazeTint: '#2a3a8c',
      inkColor: '#0d0b24',
    },

    scene: {
      bloom: { strength: 0.22, radius: 0.4 },
      shadowRadius: 1,
      terrain: { uDetail: 0.12, uSandLight: '#ffe0a0', uSandMid: '#f6b566', uSandDeep: '#dd7f58', uSpice: '#e2553c' },
    },
    hud: {
      '--ink': '#fff8e6',
      '--ink-dim': 'rgba(255, 248, 230, 0.74)',
      '--ink-faint': 'rgba(255, 248, 230, 0.42)',
      '--glass': 'rgba(38, 30, 84, 0.62)',
      '--glass-strong': 'rgba(34, 26, 76, 0.78)',
      '--line': 'rgba(255, 246, 222, 0.6)',
      '--spice': '#ffc94a',
      '--blood': '#ff5d5d',
      '--blue': '#7fe0f0',
      '--shadow': '4px 4px 0 rgba(22, 16, 54, 0.5)',
      '--sheet': 'rgba(34, 26, 76, 0.72)', // the reading card
      '--sheet-solid': 'rgba(34, 26, 76, 0.92)', // panels on a phone
    },
    theme: '#2a2060',
  },
  {
    // A surveyor's sheet: one colour of line on blue drafting paper, the dunes drawn as
    // contours and the shade hatched in.
    id: 'blueprint',
    name: 'Blueprint',
    swatch: ['#1f4f9e', '#143a7c', '#eaf4ff'],
    post: {
      vignette: 0.3,
      sat: 0,
      contrast: 1.1,
      map: 1,
      mapLo: '#0c2a66',
      mapMid: '#1c4c9c',
      mapHi: '#3f78c8',
      mapMidAt: 0.55,
      accent: 0,
      hatch: 0.6,
      hatchColor: '#bcd8ff',
      hatchGap: 6,
      paperGrain: 0.5,
      paperGrid: 0.16,
      gridColor: '#cfe2ff',
      ink: 0.95,
      inkColor: '#f2f8ff',
      inkWidth: 1.2,
      inkEdge: 1.25,
    },
    night: {
      mapLo: '#071a44',
      mapMid: '#10336f',
      mapHi: '#2a5aa6',
      hatch: 0.45,
    },
    scene: {
      bloom: { strength: 0.12 },
      shadowRadius: 1,
      terrain: { uDetail: 0, uContour: 1, uLineColor: '#ffffff' },
    },
    hud: {
      '--ink': '#eef5ff',
      '--ink-dim': 'rgba(226, 238, 255, 0.72)',
      '--ink-faint': 'rgba(226, 238, 255, 0.4)',
      '--glass': 'rgba(10, 34, 86, 0.6)',
      '--glass-strong': 'rgba(8, 28, 74, 0.8)',
      '--line': 'rgba(206, 226, 255, 0.5)',
      '--spice': '#a8d4ff',
      '--blood': '#ff8f7a',
      '--blue': '#bfe0ff',
      '--shadow': '0 0 0 1px rgba(206, 226, 255, 0.12), 0 10px 30px rgba(2, 10, 34, 0.45)',
      '--sheet': 'rgba(8, 28, 74, 0.72)', // the reading card
      '--sheet-solid': 'rgba(8, 28, 74, 0.92)', // panels on a phone
    },
    theme: '#0c2a66',
  },
  {
    // A two-colour risograph poster: coral and blue inks overprinted on warm paper, in
    // halftone dots, the second plate a hair out of register.
    id: 'riso',
    name: 'Riso print',
    swatch: ['#ff7a5c', '#f6ead4', '#2b3a9c'],
    post: {
      vignette: 0,
      sat: 1.1,
      contrast: 1.15,
      gain: 1.02,
      riso: 1,
      inkA: '#2b3a9c',
      inkB: '#ff6f52',
      paper: '#f6ead4',
      cell: 5,
      misreg: 1.6,
      paperGrain: 0.9,
      ink: 0.85,
      inkColor: '#232f86',
      inkWidth: 1.4,
      wobble: 0.6,
    },
    night: {
      inkA: '#1c2470',
      inkB: '#3f6fd0',
      paper: '#dfe6f2',
      inkColor: '#151b5c',
      gain: 1.55, // the night is dark: lift it, or both inks print solid

    },
    scene: {
      bloom: { strength: 0.16 },
      shadowRadius: 1,
      terrain: { uDetail: 0.2 },
    },
    hud: {
      '--ink': '#fff4e2',
      '--ink-dim': 'rgba(255, 244, 226, 0.72)',
      '--ink-faint': 'rgba(255, 244, 226, 0.4)',
      '--glass': 'rgba(32, 42, 122, 0.66)',
      '--glass-strong': 'rgba(28, 36, 108, 0.84)',
      '--line': 'rgba(255, 236, 214, 0.42)',
      '--spice': '#ff7a5c',
      '--blood': '#ff5a4a',
      '--blue': '#ffd9a0',
      '--shadow': '5px 5px 0 rgba(255, 111, 82, 0.55)',
      '--sheet': 'rgba(28, 36, 108, 0.76)', // the reading card
      '--sheet-solid': 'rgba(28, 36, 108, 0.93)', // panels on a phone
    },
    theme: '#2b3a9c',
  },
  {
    // Synthwave: the erg after dark whatever the hour, in violet and hot pink, every
    // edge a line of light and a glowing grid laid over the sand.
    id: 'neon',
    name: 'Neon dusk',
    swatch: ['#3a1470', '#ff4fb0', '#6ff2ff'],
    post: {
      vignette: 0.75,
      sat: 1.2,
      contrast: 1.12,
      gain: 0.85,
      map: 0.94,

      mapLo: '#0d0628',
      mapMid: '#4a1688',
      mapHi: '#ff5aa8',
      mapMidAt: 0.6,
      accent: 0.85,
      ink: 0.95,
      inkColor: '#6ff2ff',
      inkWidth: 1.3,
      inkAdd: 1,
      inkGlow: 0.4,
      grain: 0.4,
    },
    night: {
      mapLo: '#070318',
      mapMid: '#2c1272',
      mapHi: '#d83fa8',
      inkColor: '#58e0ff',
    },
    scene: {
      bloom: { strength: 0.7, radius: 0.75, threshold: 1.05 },
      // grey-violet sand: with no colour of its own it takes the map's, and only the
      // lights keep theirs
      terrain: { uDetail: 0.15, uGrid: 1, uLineColor: '#ff3fb4', uSandLight: '#b9b2d6', uSandMid: '#8f86b8', uSandDeep: '#5f5890', uSpice: '#b05a9a' },
    },
    hud: {
      '--ink': '#fdeaff',
      '--ink-dim': 'rgba(246, 222, 255, 0.72)',
      '--ink-faint': 'rgba(246, 222, 255, 0.4)',
      '--glass': 'rgba(22, 8, 52, 0.6)',
      '--glass-strong': 'rgba(18, 6, 44, 0.8)',
      '--line': 'rgba(111, 242, 255, 0.45)',
      '--spice': '#ff4fb0',
      '--blood': '#ff5470',
      '--blue': '#6ff2ff',
      '--shadow': '0 0 22px rgba(255, 79, 176, 0.28), 0 10px 40px rgba(6, 0, 24, 0.5)',
      '--sheet': 'rgba(18, 6, 44, 0.72)', // the reading card
      '--sheet-solid': 'rgba(18, 6, 44, 0.92)', // panels on a phone
    },
    theme: '#0d0628',
  },

  // ---- looks that nod to something: a film, a game, a show, a brand, a cartoon ----
  {
    // Green phosphor on black, with code falling down the screen.
    id: 'rain',
    name: 'Digital rain',
    after: 'The Matrix',
    swatch: ['#0a4a1c', '#020a04', '#5dff8a'],
    post: {
      vignette: 0.9,
      sat: 0,
      contrast: 1.15,
      gain: 0.85,
      map: 1,
      mapLo: '#010803',
      mapMid: '#0b5a22',
      mapHi: '#58e07c',
      mapMidAt: 0.6,
      mapPeak: '#e4ffe8',
      mapPeakAmt: 0.85,
      ink: 0.9,
      inkColor: '#3dff72',
      inkAdd: 1,
      inkGlow: 0.3,
      rain: 0.5,
      rainColor: '#35f06a',
      grain: 0.8,
    },
    night: { gain: 1.25 },
    scene: {
      bloom: { strength: 0.55, radius: 0.7 },
      terrain: { uDetail: 0.3 },
    },
    hud: hud({ ink: '#d8ffe0', glass: '2, 16, 6', accent: '#3dff72', line: 'rgba(61, 255, 114, 0.4)', shadow: '0 0 20px rgba(61, 255, 114, 0.18), 0 10px 40px rgba(0, 0, 0, 0.5)' }),
    theme: '#010803',
  },
  {
    // Hard black and white, and only the lights (and the spice) in colour.
    id: 'noir',
    name: 'Noir',
    after: 'Sin City',
    swatch: ['#bdbdbd', '#161616', '#e02626'],
    post: {
      vignette: 1.1,
      contrast: 1.55,
      gain: 0.95,
      bands: 3,
      bandMix: 0.8,
      map: 1,
      mapLo: '#030303',
      mapMid: '#6c6c6c',
      mapHi: '#fafafa',
      mapMidAt: 0.5,
      accent: 1,
      accentAt: 0.5, // the lights and the spice, not the warmth of a low sun
      ink: 1,
      inkColor: '#000000',
      inkWidth: 1.4,
      grain: 1.4,
    },
    night: { gain: 1.5, contrast: 1.35, accentAt: 0.62 }, // nor the blue of moonlight
    scene: {
      bloom: { strength: 0.4 },
      shadowRadius: 1,
      // grey sand, so nothing but the lights and the red spice has a colour to keep
      terrain: { uDetail: 0.35, uSandLight: '#cfcfcf', uSandMid: '#a3a3a3', uSandDeep: '#6e6e6e', uSpice: '#c81e1e' },
    },
    hud: hud({ ink: '#f4f4f4', glass: '10, 10, 10', accent: '#e02626', blood: '#ff4a4a' }),
    theme: '#0a0a0a',
  },
  {
    // Four shades of pea-green in big square pixels, as on a handheld of 1989.
    id: 'pocket',
    name: 'Pocket green',
    after: 'the Game Boy',
    swatch: ['#8bac0f', '#306230', '#0f380f'],
    post: {
      vignette: 0,
      sat: 0,
      contrast: 1.25,
      bands: 4,
      map: 1,
      mapLo: '#0f380f',
      mapMid: '#5c8a20',
      mapHi: '#a6c810',
      mapMidAt: 0.5,
      pixel: 3,
      ink: 1,
      inkColor: '#0f380f',
      inkWidth: 3,
    },
    night: { gain: 1.35 },
    scene: {
      bloom: { strength: 0.1 },

      shadowRadius: 1,
      terrain: { uDetail: 0 },
    },
    hud: hud({ ink: '#e6f5b0', glass: '15, 56, 15', accent: '#c4e03a', line: 'rgba(196, 224, 58, 0.5)', shadow: '4px 4px 0 rgba(15, 56, 15, 0.7)' }),
    theme: '#0f380f',
  },
  {
    // One bit: every pixel light or dark, on an early Macintosh's two colours.
    id: 'onebit',
    name: 'One bit',
    after: 'Return of the Obra Dinn',
    swatch: ['#e5ffff', '#333319', '#333319'],
    post: {
      vignette: 0,
      sat: 0,
      contrast: 1.35,
      gain: 0.66, // the day sits in the middle of the dither, not washed out to white
      dither: 1,
      ditherCell: 2,
      mapLo: '#333319',
      mapHi: '#e5ffff',
      ink: 1,
      inkColor: '#333319',
      inkWidth: 2,
    },
    night: { gain: 1.5 },
    scene: {
      bloom: { strength: 0.2 },

      shadowRadius: 1,
      terrain: { uDetail: 0.25 },
    },
    hud: hud({ ink: '#e5ffff', glass: '40, 40, 20', accent: '#e5ffff', blood: '#ffb4a0', line: 'rgba(229, 255, 255, 0.6)', shadow: '4px 4px 0 rgba(20, 20, 8, 0.7)' }),
    theme: '#333319',
  },
  {
    // A cold, ashen dark with a red glow along every edge.
    id: 'upside',
    name: 'Upside down',
    after: 'Stranger Things',
    swatch: ['#22303e', '#05080d', '#ff2e2e'],
    post: {
      vignette: 1.3,
      sat: 0.5,
      contrast: 1.2,
      gain: 0.8,
      map: 0.96,
      mapLo: '#03060a',
      mapMid: '#1a2836',
      mapHi: '#8098aa',
      mapMidAt: 0.55,
      accent: 0.5,
      ink: 0.8,
      inkColor: '#ff2a2a',
      inkAdd: 1,
      inkGlow: 0.45,
      grain: 1.6,
    },
    night: { gain: 1.2 },
    scene: {
      bloom: { strength: 0.6, radius: 0.8 },
      terrain: { uDetail: 0.4, uSandLight: '#b4bcc6', uSandMid: '#8e98a4', uSandDeep: '#5d6772', uSpice: '#8a2a2a' },
    },
    hud: hud({ ink: '#e8eef4', glass: '6, 10, 16', accent: '#ff3a3a', blue: '#9db8cc', line: 'rgba(255, 58, 58, 0.4)', shadow: '0 0 22px rgba(255, 42, 42, 0.2), 0 10px 40px rgba(0, 0, 0, 0.55)' }),
    theme: '#03060a',
  },
  {
    // A furniture catalogue's blue and yellow, printed in two inks.
    id: 'flatpack',
    name: 'Flat-pack',
    after: 'IKEA',
    swatch: ['#ffda1a', '#fbf7ea', '#0058a3'],
    post: {
      vignette: 0,
      contrast: 1.15,
      riso: 1,
      inkA: '#0058a3',
      inkB: '#ffda1a',
      paper: '#fbf7ea',
      cell: 5,
      paperGrain: 0.5,
      ink: 0.9,
      inkColor: '#004a8a',
      inkWidth: 1.4,
    },
    night: { gain: 1.6, paper: '#dfe8f2', inkColor: '#003a70' },
    scene: {
      bloom: { strength: 0.16 },
      shadowRadius: 1,
      terrain: { uDetail: 0.2 },
    },
    hud: hud({ ink: '#ffffff', glass: '0, 74, 138', accent: '#ffda1a', line: 'rgba(255, 218, 26, 0.55)', shadow: '5px 5px 0 rgba(255, 218, 26, 0.6)' }),
    theme: '#0058a3',
  },
  {
    // A comic book in motion: heavy ink, dots in the shade, plates a little out of true.
    id: 'comic',
    name: 'Comic print',
    after: 'Into the Spider-Verse',
    swatch: ['#ffcf3a', '#e0218a', '#12101e'],
    post: {
      vignette: 0.2,
      sat: 1.6,
      contrast: 1.2,
      gain: 0.98,
      bands: 3,
      bandMix: 0.95,
      shadowTint: '#c2187a',
      shadowAmt: 0.42,
      lightTint: '#ffe45a',
      lightAmt: 0.25,
      hazeTint: '#28c8f0',
      hazeAmt: 1,
      hatch: 0.55,
      hatchDots: 1,
      hatchColor: '#2a1470',
      hatchGap: 5,
      fringe: 1.6,
      paperGrain: 0.5,
      ink: 1,
      inkColor: '#12101e',
      inkWidth: 2,
    },
    night: { gain: 1.3, tint: '#aab4ff', shadowTint: '#3c2ab0', lightTint: '#8fe0ff', hazeTint: '#2a2a90' },
    scene: {
      bloom: { strength: 0.25 },
      shadowRadius: 1,
      terrain: { uDetail: 0.1, uSandLight: '#ffe08a', uSandMid: '#ffb24a', uSandDeep: '#f0703a', uSpice: '#e0218a' },
    },
    hud: hud({ ink: '#fff6e0', glass: '24, 16, 48', accent: '#ffcf3a', blood: '#ff3f6a', blue: '#28c8f0', line: 'rgba(255, 246, 224, 0.7)', shadow: '5px 5px 0 rgba(224, 33, 138, 0.7)' }),
    theme: '#181030',
  },
];


export function styleById(id) {
  return STYLES.find((s) => s.id === id) || null;
}

// The style after (or, with dir -1, before) the given one, going round.
export function nextStyleId(id, dir = 1) {
  const i = Math.max(0, STYLES.findIndex((s) => s.id === id));
  return STYLES[(i + dir + STYLES.length) % STYLES.length].id;
}

// Which style to open with: one named in the URL wins over the one remembered from
// last time; anything unknown falls back to the default.
export function pickStyleId(fromUrl, remembered) {
  if (fromUrl && styleById(fromUrl)) return fromUrl;
  if (remembered && styleById(remembered)) return remembered;
  return DEFAULT_STYLE;
}

// A style's post settings in full, by day and after dark: the neutral values, then what
// the style changes, then (for the night set) what it changes again after dark.
export function postSettings(style) {
  const day = { ...POST_BASE, ...style.post };
  return { day, night: { ...day, ...style.night } };
}
