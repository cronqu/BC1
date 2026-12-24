/**
 * Sky, sun, clouds and the four parallax layers of each theme. Used by levels and menu scenes.
 * Layers are LAYER_W wide and repeat: every shape is drawn three times so it wraps without a seam.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, circle, ellipse, glow, gradient, path, random, roundRect, css, type C } from './canvas';
import { mix, PALETTES, type Palette, type ThemeId } from './style';

export const LAYER_W = 1024;
export const LAYER_H = 256;
/** Keys from far to near, with the top of each layer measured up from the horizon (y of the ground). */
export const LAYERS = [
  { name: 'hills-far', above: 310 },
  { name: 'bg-ridge', above: 230 },
  { name: 'hills-near', above: 180 },
  { name: 'bg-close', above: 130 },
] as const;

const WHITE = 0xffffff;

/** Draws `shape` at x and at both wrapped copies. */
const wrap = (c: C, shape: (c: C) => void): void => {
  for (const dx of [-LAYER_W, 0, LAYER_W]) {
    c.save();
    c.translate(dx, 0);
    shape(c);
    c.restore();
  }
};

/** A rolling ridge line that meets itself at both ends. */
const ridgeY = (x: number, base: number, amp: number, waves: number, phase = 0): number => {
  const t = (x / LAYER_W) * Math.PI * 2;
  return base - Math.sin(t * waves + phase) * amp - Math.sin(t * (waves * 2 + 1) + phase * 2) * amp * 0.35;
};

/** Fills below a ridge, fading towards the haze at the foot, with a soft lit edge on the crest. */
function land(c: C, colour: number, haze: number, base: number, amp: number, waves: number, phase = 0): void {
  c.beginPath();
  c.moveTo(0, LAYER_H);
  for (let x = 0; x <= LAYER_W; x += 4) c.lineTo(x, ridgeY(x, base, amp, waves, phase));
  c.lineTo(LAYER_W, LAYER_H);
  c.closePath();
  c.fillStyle = gradient(c, 0, base - amp, 0, LAYER_H, [[0, colour], [0.75, mix(colour, haze, 0.22)]]);
  c.fill();
  c.strokeStyle = css(mix(colour, WHITE, 0.3), 0.7);
  c.lineWidth = 2;
  c.beginPath();
  for (let x = 0; x <= LAYER_W; x += 4) {
    const y = ridgeY(x, base, amp, waves, phase) + 1;
    if (x === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
}

/** A layered conifer with a lit left side. */
function pine(c: C, x: number, base: number, h: number, colour: number, snow?: number): void {
  const half = h * 0.3;
  for (let tier = 0; tier < 3; tier++) {
    const foot = base - tier * h * 0.24;
    const top = foot - h * 0.52;
    const w = half * (1 - tier * 0.2);
    path(c, [[x - w, foot], [x, top], [x + w, foot], [x, foot - h * 0.05]]);
    c.fillStyle = css(colour);
    c.fill();
    path(c, [[x - w, foot], [x, top], [x - w * 0.1, foot - h * 0.05]]);
    c.fillStyle = css(mix(colour, WHITE, 0.14));
    c.fill();
    if (snow !== undefined) {
      path(c, [[x - w * 0.42, top + h * 0.22], [x, top], [x + w * 0.42, top + h * 0.22], [x + w * 0.1, top + h * 0.17], [x - w * 0.12, top + h * 0.24]]);
      c.fillStyle = css(snow);
      c.fill();
    }
  }
}

/** A round leafy tree in three tones. */
function puff(c: C, x: number, base: number, r: number, colour: number): void {
  c.fillStyle = css(mix(colour, 0x151638, 0.3));
  c.fillRect(x - r * 0.12, base - r * 0.8, r * 0.24, r * 0.8);
  const cy = base - r * 1.2;
  const dark = css(mix(colour, 0x0a3550, 0.34));
  circle(c, x, cy, r, dark);
  circle(c, x - r * 0.55, cy + r * 0.35, r * 0.62, dark);
  circle(c, x + r * 0.6, cy + r * 0.3, r * 0.6, dark);
  circle(c, x - r * 0.12, cy - r * 0.12, r * 0.82, css(colour));
  circle(c, x - r * 0.32, cy - r * 0.34, r * 0.45, css(mix(colour, 0xe6f27a, 0.3)));
}

/** A small far-off house with a pitched roof and a lit window or two. */
function house(c: C, p: Palette, x: number, base: number, w: number, h: number, wall: number, roof: number, snow: boolean): void {
  c.fillStyle = css(wall);
  c.fillRect(x, base - h, w, h + 40);
  path(c, [[x - 4, base - h + 1], [x + w / 2, base - h - w * 0.45], [x + w + 4, base - h + 1]]);
  c.fillStyle = css(roof);
  c.fill();
  if (snow) {
    path(c, [[x - 4, base - h + 1], [x + w / 2, base - h - w * 0.45], [x + w + 4, base - h + 1], [x + w / 2, base - h - w * 0.3]]);
    c.fillStyle = css(0xf2f8ff);
    c.fill();
  }
  for (const at of w > 30 ? [0.22, 0.62] : [0.38]) {
    glow(c, x + w * at + 3, base - h * 0.55, 11, p.warm, 0.45);
    c.fillStyle = css(mix(p.warm, WHITE, 0.45));
    c.fillRect(x + w * at, base - h * 0.55 - 4, 6, 8);
  }
}

/** A haze band along the foot of a layer, so the next layer stands in front of it. */
function mist(c: C, haze: number, top: number, alpha: number): void {
  c.fillStyle = gradient(c, 0, top, 0, LAYER_H, [[0, haze, 0], [1, haze, alpha]]);
  c.globalCompositeOperation = 'source-atop';
  c.fillRect(0, top, LAYER_W, LAYER_H - top);
  c.globalCompositeOperation = 'source-over';
}

type Painter = (c: C, p: Palette) => void;

/** Peaks for the far layer: [x, top, half width]. */
function peaks(c: C, p: Palette, list: [number, number, number][], base: number, snowy: number): void {
  for (const [x, top, half] of list) {
    wrap(c, (c) => {
      const body: [number, number][] = [
        [x - half, base], [x - half * 0.55, base - (base - top) * 0.55], [x - half * 0.3, base - (base - top) * 0.6],
        [x, top], [x + half * 0.28, base - (base - top) * 0.7], [x + half * 0.5, base - (base - top) * 0.62], [x + half, base],
      ];
      path(c, body);
      c.fillStyle = gradient(c, 0, top, 0, base, [[0, p.hillFar], [1, mix(p.hillFar, p.haze, 0.7)]]);
      c.fill();
      path(c, [[x, top], [x + half * 0.28, base - (base - top) * 0.7], [x + half * 0.5, base - (base - top) * 0.62], [x + half, base], [x + half * 0.15, base]]);
      c.fillStyle = css(mix(p.hillFar, 0x2a3a86, 0.35), 0.35);
      c.fill();
      const h = (base - top) * snowy;
      const w = half * snowy * 0.62;
      path(c, [[x, top], [x + w, top + h * 0.85], [x + w * 0.45, top + h * 0.7], [x + w * 0.1, top + h * 1.15], [x - w * 0.35, top + h * 0.75], [x - w * 1.15, top + h]]);
      c.fillStyle = css(mix(0xf6fbff, p.haze, 0.15));
      c.fill();
    });
  }
}

const ICE: Painter[] = [
  (c, p) => {
    peaks(c, p, [[90, 74, 150], [300, 24, 190], [520, 96, 140], [700, 40, 180], [910, 82, 160]], 226, 0.3);
    land(c, mix(p.hillFar, p.haze, 0.5), p.haze, 214, 10, 3);
  },
  (c, p) => {
    const colour = p.ridge;
    const snow = mix(0xf2f8ff, p.haze, 0.35);
    for (let i = 0; i < 46; i++) {
      const x = i * 22.4 + 6;
      if ((x > 150 && x < 350) || (x > 690 && x < 830)) continue; // room for the village
      wrap(c, (c) => pine(c, x, ridgeY(x, 172, 22, 2) + 6, 40 + ((i * 29) % 34), mix(colour, p.haze, 0.2), snow));
    }
    const wall = mix(0x4a5f92, p.haze, 0.25);
    const roof = mix(0x364675, p.haze, 0.2);
    // A frozen village with a little clock spire.
    for (const [x, w, h] of [[165, 34, 30], [208, 26, 24], [280, 40, 34], [326, 26, 22], [705, 38, 30], [780, 30, 26]] as const) {
      wrap(c, (c) => house(c, p, x, ridgeY(x, 172, 22, 2) + 16, w, h, wall, roof, true));
    }
    wrap(c, (c) => {
      const base = ridgeY(250, 172, 22, 2) + 10;
      c.fillStyle = css(wall);
      c.fillRect(240, base - 74, 22, 100);
      path(c, [[236, base - 74], [251, base - 112], [266, base - 74]]);
      c.fillStyle = css(snow);
      c.fill();
      glow(c, 251, base - 60, 14, p.warm, 0.5);
      circle(c, 251, base - 60, 5, css(0xfff0d0));
    });
    land(c, mix(colour, p.haze, 0.3), p.haze, 184, 22, 2);
  },
  (c, p) => {
    for (let i = 0; i < 24; i++) {
      const x = i * 43 + 14 + ((i * 17) % 20);
      wrap(c, (c) => pine(c, x, ridgeY(x, 176, 16, 3, 1) + 12, 48 + ((i * 41) % 46), p.hillNear, mix(0xeaf5ff, p.haze, 0.15)));
    }
    land(c, mix(p.haze, p.hillNear, 0.35), p.haze, 176, 16, 3, 1);
    mist(c, p.haze, 190, 0.2);
  },
  (c, p) => {
    const r = random(91);
    for (const [start, count] of [[40, 4], [330, 2], [560, 3], [880, 2]] as const) {
      for (let i = 0; i < count; i++) {
        const x = start + i * 34 + r() * 14;
        const h = 58 + r() * 40;
        wrap(c, (c) => pine(c, x, ridgeY(x, 156, 12, 2, 2) + 10, h, p.close, mix(0xdcecff, p.close, 0.12)));
      }
    }
    land(c, mix(p.hillNear, p.haze, 0.35), p.haze, 156, 12, 2, 2);
    // Snow drifts catch the light.
    for (let x = 30; x < LAYER_W; x += 128) {
      wrap(c, (c) => ellipse(c, x, ridgeY(x, 156, 12, 2, 2) + 12, 46, 9, css(0xeaf6ff, 0.45)));
    }
    mist(c, p.haze, 205, 0.2);
  },
];

const TOWN: Painter[] = [
  (c, p) => {
    peaks(c, p, [[180, 120, 230], [560, 96, 260], [860, 134, 220]], 228, 0);
    land(c, mix(p.hillFar, p.haze, 0.25), p.haze, 196, 20, 2);
    for (let i = 0; i < 30; i++) {
      const x = i * 34 + 8;
      wrap(c, (c) => puff(c, x, ridgeY(x, 196, 20, 2) + 6, 9 + ((i * 7) % 6), mix(p.hillFar, p.haze, 0.1)));
    }
  },
  (c, p) => {
    const wall = mix(p.ridge, p.haze, 0.14);
    const roof = mix(0x6d4f80, p.haze, 0.3);
    for (let i = 0; i < 22; i++) {
      const x = i * 47 + 4;
      const h = 30 + ((i * 37) % 50);
      wrap(c, (c) => house(c, p, x, 188, 34 + ((i * 5) % 14), h, wall, roof, false));
    }
    // A clock tower, a dome and two tall chimneys.
    wrap(c, (c) => {
      c.fillStyle = css(wall);
      c.fillRect(300, 66, 40, 200);
      path(c, [[294, 68], [320, 16], [346, 68]]);
      c.fillStyle = css(roof);
      c.fill();
      glow(c, 320, 92, 24, p.warm, 0.55);
      circle(c, 320, 92, 11, css(0xfff0d6));
      c.strokeStyle = css(roof);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(320, 84);
      c.lineTo(320, 92);
      c.lineTo(326, 95);
      c.stroke();
      circle(c, 690, 132, 34, css(roof));
      c.fillStyle = css(wall);
      c.fillRect(656, 132, 68, 130);
      c.fillRect(686, 82, 8, 20);
      c.fillRect(880, 92, 16, 160);
      c.fillRect(912, 110, 12, 140);
    });
    mist(c, p.haze, 170, 0.34);
  },
  (c, p) => {
    for (let i = 0; i < 11; i++) {
      const x = i * 93 + 6;
      const h = 34 + ((i * 53) % 40);
      wrap(c, (c) => house(c, p, x, 182, 60 + ((i * 11) % 22), h, p.hillNear, mix(0x4d3a68, p.haze, 0.1), false));
      if (i % 3 === 1) wrap(c, (c) => puff(c, x + 82, 186, 17, mix(0x3f7d80, p.haze, 0.15)));
    }
    mist(c, p.haze, 190, 0.18);
  },
  (c, p) => {
    for (let i = 0; i < 9; i++) {
      const x = i * 114 + 30 + ((i * 31) % 40);
      wrap(c, (c) => puff(c, x, 172, 18 + ((i * 13) % 14), p.close));
    }
    c.fillStyle = gradient(c, 0, 150, 0, LAYER_H, [[0, mix(p.close, p.haze, 0.18)], [1, p.close]]);
    c.fillRect(0, 160, LAYER_W, LAYER_H - 160);
    c.fillStyle = css(mix(p.close, p.haze, 0.45));
    c.fillRect(0, 158, LAYER_W, 5);
    for (let x = 0; x < LAYER_W; x += 64) c.fillRect(x + 8, 152, 12, 8);
  },
];

const MEADOW: Painter[] = [
  (c, p) => {
    peaks(c, p, [[140, 92, 200], [430, 46, 210], [640, 120, 160], [870, 74, 220]], 226, 0.2);
    land(c, mix(p.hillFar, p.haze, 0.35), p.haze, 204, 14, 3);
  },
  (c, p) => {
    const colour = mix(p.ridge, p.haze, 0.12);
    for (let i = 0; i < 40; i++) {
      const x = i * 26 + 5;
      if (x % 340 > 200) continue;
      wrap(c, (c) => pine(c, x, ridgeY(x, 160, 24, 2, 0.6) + 5, 24 + ((i * 17) % 20), mix(colour, 0x151638, 0.12)));
    }
    land(c, colour, p.haze, 160, 24, 2, 0.6);
    // A windmill on the crest.
    wrap(c, (c) => {
      let x = 0;
      for (let at = 40; at < LAYER_W - 60; at += 8) if (at % 340 > 200 && ridgeY(at, 160, 24, 2, 0.6) < ridgeY(x, 160, 24, 2, 0.6)) x = at;
      const base = ridgeY(x, 160, 24, 2, 0.6) + 8;
      path(c, [[x - 17, base], [x - 10, base - 66], [x + 10, base - 66], [x + 17, base]]);
      c.fillStyle = css(mix(0xfff1dc, p.haze, 0.3));
      c.fill();
      path(c, [[x - 14, base - 64], [x, base - 84], [x + 14, base - 64]]);
      c.fillStyle = css(mix(0xb8605a, p.haze, 0.35));
      c.fill();
      c.save();
      c.translate(x, base - 68);
      c.rotate(0.4);
      c.fillStyle = css(mix(0x8a6a58, p.haze, 0.35));
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.fillRect(-2, 0, 4, 46);
        c.fillRect(2, 14, 9, 30);
      }
      c.restore();
      circle(c, x, base - 68, 4, css(mix(0x6a4a44, p.haze, 0.2)));
    });
    mist(c, p.haze, 195, 0.18);
  },
  (c, p) => {
    for (let i = 0; i < 30; i++) {
      const x = i * 34 + 10 + ((i * 23) % 16);
      if (x % 512 > 370) continue;
      wrap(c, (c) => puff(c, x, ridgeY(x, 152, 14, 3, 2) + 8, 17 + ((i * 29) % 17), mix(p.hillNear, p.haze, i % 2 ? 0.05 : 0)));
    }
    land(c, mix(p.hillNear, p.groundTop, 0.22), p.hillNear, 152, 14, 3, 2);
  },
  (c, p) => {
    for (const [x, r] of [[60, 30], [108, 22], [420, 24], [700, 34], [752, 21], [930, 18]] as const) {
      wrap(c, (c) => puff(c, x, ridgeY(x, 160, 10, 3) + 16, r, p.close));
    }
    land(c, mix(p.hillNear, p.close, 0.5), p.haze, 160, 10, 3);
    const r = random(17);
    for (let i = 0; i < 90; i++) {
      const x = r() * LAYER_W;
      const y = 170 + r() * 40;
      wrap(c, (c) => circle(c, x, y, 1.8, css(i % 3 ? 0xfdf6e0 : 0xffb3d0, 0.55)));
    }
    
  },
];

const PAINTERS: Record<ThemeId, Painter[]> = { ice: ICE, town: TOWN, meadow: MEADOW };

export const layerKey = (theme: ThemeId, index: number): string => `${LAYERS[index].name}-${theme}`;

/** A cloud with a lit top and a shaded belly. */
function cloudPicture(c: C, p: Palette, seed: number): void {
  const r = random(seed);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const x = 34 + i * 25;
    const size = 16 + Math.sin((i / 6) * Math.PI) * 20 + r() * 7;
    puffs.push([x, 66 - size * 0.45, size]);
  }
  for (const [x, y, s] of puffs) circle(c, x, y, s, css(p.cloudShade));
  roundRect(c, 14, 54, 182, 20, 10);
  c.fillStyle = css(p.cloudShade);
  c.fill();
  c.globalCompositeOperation = 'source-atop';
  for (const [x, y, s] of puffs) circle(c, x - 3, y - 7, s * 0.9, css(p.cloud));
  c.fillStyle = gradient(c, 0, 20, 0, 76, [[0, WHITE, 0.25], [0.6, WHITE, 0], [1, p.skyHorizon, 0.55]]);
  c.fillRect(0, 0, 220, 90);
  c.globalCompositeOperation = 'source-over';
}

/** Rows of a layer picture that matter: the first with anything in it, and the one from which all is solid. */
export function layerSpan(scene: Phaser.Scene, theme: ThemeId, index: number): Span {
  const key = layerKey(theme, index);
  const known = spans.get(key);
  if (known) return known;
  const source = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  const pixels = source.getContext('2d')!.getImageData(0, 0, LAYER_W, LAYER_H).data;
  const alpha = (x: number, y: number): number => pixels[(y * LAYER_W + x) * 4 + 3];
  const columns = Array.from({ length: LAYER_W }, (_, x) => x);
  let first = 0;
  while (first < LAYER_H - 1 && columns.every((x) => alpha(x, first) === 0)) first++;
  // Counted from the bottom up, so no gap lower down is ever uncovered.
  let solid = LAYER_H;
  while (solid > first && columns.every((x) => alpha(x, solid - 1) === 255)) solid--;
  const at = (LAYER_H - 1) * LAYER_W * 4;
  const span = { first, solid, foot: (pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2] };
  spans.set(key, span);
  return span;
}
const spans = new Map<string, Span>();

interface Span {
  first: number;
  solid: number;
  /** The colour along the bottom of the picture. */
  foot: number;
}

/** Creates the sky, sun, clouds and layers for a theme, once. */
export function ensureBackdropTextures(scene: Phaser.Scene, theme: ThemeId): void {
  const p = PALETTES[theme];
  const H = CONFIG.view.height;
  canvasTexture(scene, `sky-${theme}`, 16, H, (c) => {
    c.fillStyle = gradient(c, 0, 0, 0, H, [[0, p.skyTop], [0.34, p.skyMid], [0.6, p.skyBottom], [0.78, p.skyHorizon], [1, p.haze]]);
    c.fillRect(0, 0, 16, H);
  });
  canvasTexture(scene, `sun-${theme}`, 260, 260, (c) => {
    glow(c, 130, 130, 130, p.sunGlow, 0.75);
    glow(c, 130, 130, 62, p.sun, 0.8);
    circle(c, 130, 130, 30, css(p.sun));
    if (theme === 'ice') {
      // A soft moon.
      for (const [x, y, r] of [[120, 120, 6], [141, 134, 4.5], [124, 143, 3]] as const) circle(c, x, y, r, css(0xd9e6fb));
    }
  });
  canvasTexture(scene, `cloud-${theme}`, 210, 80, (c) => cloudPicture(c, p, 5));
  canvasTexture(scene, `cloud2-${theme}`, 210, 80, (c) => cloudPicture(c, p, 23));
  PAINTERS[theme].forEach((painter, i) => {
    canvasTexture(scene, layerKey(theme, i), LAYER_W, LAYER_H, (c) => painter(c, p));
  });
}

/** Colour used to fill below the nearest layer, so pits show scenery and not sky. */
export const floorColour = (theme: ThemeId): number => mix(PALETTES[theme].close, PALETTES[theme].haze, 0.12);

/** The middle of the scenery: the ridge and the near hills, moving as one picture. */
export const MID = { top: 208, parallax: 0.2 };

export function midTexture(scene: Phaser.Scene, theme: ThemeId, horizon: number): string {
  return canvasTexture(scene, `bg-mid-${theme}`, LAYER_W, LAYER_H, (c) => {
    for (const i of [1, 2]) {
      const source = scene.textures.get(layerKey(theme, i)).getSourceImage() as HTMLCanvasElement;
      c.drawImage(source, 0, horizon - LAYERS[i].above - MID.top);
    }
  });
}

/**
 * Everything that never moves, in one picture the width of the screen: sky, sun or moon,
 * the far ridges, slanting light and a gentle shade in the top corners.
 */
export function vistaTexture(scene: Phaser.Scene, theme: ThemeId, width: number, height: number, horizon: number): string {
  const p = PALETTES[theme];
  const image = (key: string): HTMLCanvasElement => scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  return canvasTexture(scene, `vista-${theme}-${width}x${height}`, width, height, (c) => {
    c.drawImage(image(`sky-${theme}`), 0, 0, width, CONFIG.view.height);
    c.drawImage(image(`sun-${theme}`), Math.round(width * 0.78) - 130, 108 - 130);
    const far = horizon - LAYERS[0].above;
    for (let x = 0; x < width; x += LAYER_W) c.drawImage(image(layerKey(theme, 0)), x, far);
    c.fillStyle = css(layerSpan(scene, theme, 0).foot);
    c.fillRect(0, far + LAYER_H - 1, width, Math.max(0, height - far - LAYER_H + 1));
    c.globalCompositeOperation = 'lighter';
    for (const [at, w, a] of [[260, 50, 0.022], [380, 24, 0.018], [450, 74, 0.016]]) {
      for (let soft = 0; soft < 5; soft++) {
        const spread = soft * 7;
        const x = width - 640 + at;
        path(c, [[x - spread, 0], [x + w + spread, 0], [x + w - 190 + spread * 2, 420], [x - 250 - spread * 2, 420]]);
        c.fillStyle = gradient(c, 0, 0, 0, 420, [[0, p.sunGlow, a], [1, p.sunGlow, 0]]);
        c.fill();
      }
    }
    c.globalCompositeOperation = 'source-over';
    for (const x of [0, width]) {
      const g = c.createRadialGradient(x, 0, 0, x, 0, width * 0.3);
      g.addColorStop(0, css(0x151638, 0.24));
      g.addColorStop(0.55, css(0x151638, 0.09));
      g.addColorStop(1, css(0x151638, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, width, height);
    }
  });
}

/** A few snowflakes on one small picture. */
export function flakeTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'snow-flakes', 96, 96, (c) => {
    for (const [x, y, r] of [[14, 20, 2.8], [70, 9, 1.8], [46, 61, 3.2], [85, 78, 2.1]] as const) {
      circle(c, x, y, r * 1.6, css(WHITE, 0.25));
      circle(c, x, y, r, css(WHITE, 0.95));
    }
  });
}
