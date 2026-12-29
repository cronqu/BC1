/**
 * Sky, sun, clouds and the four parallax layers of each theme. Used by levels and menu scenes.
 * Layers are LAYER_W wide and repeat: shapes near an edge are drawn again on the other side, so there is no seam.
 * Light rule: a bright sky and a glowing mist low down, with deep, saturated shapes standing in front of it.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import {
  canvasTexture, circle, css, ellipse, fir, foliage, glow, gradient, grain, litWindow, path, random, sheet, softly,
  type C,
} from './canvas';
import { COUNTRY_LAYERS } from './countryScenery';
import { CUBE_LAYERS, cubeCloud, cubeSun } from './cubeScenery';
import { DESERT_LAYERS } from './desertScenery';
import { cottage, DEEP, falls, LAYER_H, LAYER_W, land, mist, mountain, put, ridgeY, WHITE, type HouseLook, type Painter } from './sceneryKit';
import { paintRoofscape, RUNG_LAYERS } from './rungScenery';
import { cloudHeap, SKY_LAYERS } from './skyScenery';
import { paintMoon, SPOOKY_LAYERS } from './spookyScenery';
import { isManor, isRoom } from './manorKit';
import { MANOR_LAYERS, paintRoom } from './manorScenery';
import { mix, PALETTES, type Palette, type ThemeId } from './style';
import { fade, fadeSky } from './tiers';

export { cottage, falls, LAYER_H, LAYER_W } from './sceneryKit';

/** Keys from far to near, with the top of each layer measured up from the horizon (y of the ground). */
export const LAYERS = [
  { name: 'hills-far', above: 310 },
  { name: 'bg-ridge', above: 230 },
  { name: 'hills-near', above: 180 },
  { name: 'bg-close', above: 130 },
] as const;

const ICE: Painter[] = [
  (c, p) => {
    const dark = p.hillFar;
    const light = mix(p.hillFar, 0x8fd0f0, 0.42);
    const snow = 0xa9c8f0;
    [[60, 96, 150], [250, 60, 170], [430, 104, 130], [610, 78, 170], [820, 52, 180], [965, 112, 130]].forEach(([x, top, half], i) =>
      mountain(c, x, top, half, 238, mix(dark, p.haze, 0.5), mix(light, p.haze, 0.45), 40 + i, mix(snow, p.haze, 0.45)));
    [[150, 66, 180], [520, 34, 210], [900, 76, 190]].forEach(([x, top, half], i) =>
      mountain(c, x, top, half, 246, dark, light, 9 + i * 7, snow));
    land(c, mix(p.hillFar, p.haze, 0.55), p.haze, 226, 8, 3);
    mist(c, 0x6fc3cf, 150, 0.55);
  },
  (c, p) => {
    const dark = mix(p.ridge, p.haze, 0.12);
    const light = mix(p.ridge, 0x6fc0d8, 0.3);
    const snow = 0x8fb6de;
    for (let i = 0; i < 52; i++) {
      const x = i * 19.7 + ((i * 31) % 11);
      if ((x > 150 && x < 345) || (x > 690 && x < 835)) continue; // room for the village
      put(c, x, 30, (c) => fir(c, 0, ridgeY(x, 172, 20, 2) + 8, 42 + ((i * 29) % 46), dark, light, i + 3, snow));
    }
    const look: HouseLook = { wall: 0x2f4584, roof: 0x24356e, warm: p.warm, rim: 0x86c6e6, snow: 0xb9d4f2, lit: 0.8 };
    // A frozen village with a clock spire.
    ([[165, 34, 30], [206, 28, 40], [284, 40, 34], [326, 24, 24], [700, 38, 32], [745, 30, 44], [790, 32, 28]] as const).forEach(([x, w, h], i) =>
      put(c, x, 70, (c) => cottage(c, 0, ridgeY(x, 172, 20, 2) + 16, w, h, look, i + 2, 60)));
    put(c, 258, 50, (c) => {
      const base = ridgeY(258, 172, 20, 2) + 12;
      c.fillStyle = gradient(c, -11, 0, 11, 0, [[0, mix(look.wall, DEEP, 0.3)], [1, mix(look.wall, look.rim, 0.25)]]);
      c.fillRect(-11, base - 82, 22, 110);
      path(c, [[-16, base - 80], [0, base - 126], [16, base - 80]]);
      c.fillStyle = gradient(c, -16, 0, 16, 0, [[0, 0x6d8fc6], [1, 0xd0e4f8]]);
      c.fill();
      litWindow(c, -6, base - 72, 12, 12, p.warm, 0x1c2a5c, true);
      litWindow(c, -3.5, base - 46, 7, 12, p.warm, 0x1c2a5c);
    });
    land(c, 0x5f93c4, mix(p.ridge, p.haze, 0.2), 184, 20, 2);
    mist(c, 0x4fa6bf, 160, 0.42);
  },
  (c, p) => {
    for (let i = 0; i < 30; i++) {
      const x = i * 34 + 8 + ((i * 17) % 20);
      put(c, x, 40, (c) => fir(c, 0, ridgeY(x, 176, 16, 3, 1) + 12, 54 + ((i * 41) % 66), mix(p.hillNear, 0x1a5a70, 0.25), mix(p.hillNear, 0x3f9fb4, 0.35), i * 5 + 2, 0x7ea4d4));
    }
    land(c, 0x5484bd, mix(p.hillNear, p.haze, 0.18), 178, 16, 3, 1);
    mist(c, 0x3b8eac, 165, 0.34);
  },
  (c, p) => {
    const rand = random(91);
    for (const [start, count] of [[20, 4], [300, 3], [560, 3], [840, 4]] as const) {
      for (let i = 0; i < count; i++) {
        const x = start + i * 36 + rand() * 18;
        const h = 72 + rand() * 62;
        put(c, x, 46, (c) => fir(c, 0, ridgeY(x, 160, 10, 2, 2) + 10, h, mix(p.close, 0x0f3a50, 0.35), mix(p.close, 0x2f8496, 0.35), Math.round(x) + 5, 0x6d92c8));
      }
    }
    // Snow banks under blue shadow, with the moon along their backs.
    land(c, 0x6b96d0, mix(p.close, 0x2a5a90, 0.4), 160, 10, 2, 2);
    for (let i = 0; i < 26; i++) {
      const x = rand() * LAYER_W;
      const y = ridgeY(x, 160, 10, 2, 2) + 12 + rand() * 50;
      const w = 20 + rand() * 40;
      put(c, x, w, (c) => ellipse(c, 0, y, w, 2 + rand() * 3, css(0x7fb0e0, 0.16)));
    }
  },
];

const TOWN: Painter[] = [
  (c, p) => {
    const dark = p.hillFar;
    [[120, 128, 200], [420, 108, 240], [760, 122, 230], [980, 140, 170]].forEach(([x, top, half], i) =>
      mountain(c, x, top, half, 236, mix(dark, p.haze, 0.3), mix(0xff9a86, p.haze, 0.35), 21 + i * 3));
    // A far-off skyline standing against the glow.
    const rand = random(64);
    for (let i = 0; i < 44; i++) {
      const x = i * 23.3;
      const h = 20 + rand() * 46 + (i % 11 === 4 ? 46 : 0);
      const w = 14 + rand() * 14;
      put(c, x, 30, (c) => {
        c.fillStyle = gradient(c, 0, 214 - h, 0, 256, [[0, mix(dark, 0xc45a8c, 0.3)], [1, p.haze]]);
        c.fillRect(0, 214 - h, w, h + 60);
        if (i % 3 === 0) path(c, [[-2, 215 - h], [w / 2, 215 - h - w * 0.9], [w + 2, 215 - h]]);
        else path(c, [[w * 0.3, 215 - h], [w * 0.3, 209 - h], [w * 0.7, 209 - h], [w * 0.7, 215 - h]]);
        c.fill();
      });
    }
    mist(c, 0xffa37c, 160, 0.5);
  },
  (c, p) => {
    const look: HouseLook = { wall: mix(p.ridge, p.haze, 0.1), roof: 0x53306e, warm: p.warm, rim: 0xff9f8a, lit: 0.5 };
    const rand = random(15);
    for (let i = 0; i < 25; i++) {
      const x = i * 41 + rand() * 12;
      const h = 34 + rand() * 56;
      put(c, x, 70, (c) => cottage(c, 0, 194, 32 + ((i * 5) % 14), h, look, i + 40, 60));
    }
    put(c, 330, 60, (c) => {
      // A clock tower.
      c.fillStyle = gradient(c, -20, 0, 20, 0, [[0, mix(look.wall, DEEP, 0.3)], [0.8, look.wall], [1, 0xd8748a]]);
      c.fillRect(-20, 66, 40, 200);
      c.fillRect(-25, 104, 50, 5);
      path(c, [[-27, 68], [0, 6], [27, 68]]);
      c.fillStyle = gradient(c, -27, 0, 27, 0, [[0, look.roof], [1, 0xb0587c]]);
      c.fill();
      litWindow(c, -10, 78, 20, 20, p.warm, 0x3a2358, true, 1.3);
      for (const y of [118, 146]) litWindow(c, -5, y, 10, 15, p.warm, 0x3a2358);
    });
    put(c, 720, 60, (c) => {
      // A round hall with a dome.
      c.fillStyle = gradient(c, -36, 0, 36, 0, [[0, 0x4c2c68], [1, 0xb8587e]]);
      c.beginPath();
      c.ellipse(0, 128, 36, 42, 0, Math.PI, 0);
      c.fill();
      c.fillRect(-1.5, 66, 3, 22);
      c.fillStyle = gradient(c, -36, 0, 36, 0, [[0, mix(look.wall, DEEP, 0.3)], [1, 0xc0688a]]);
      c.fillRect(-34, 126, 68, 130);
      for (let i = -2; i <= 2; i++) litWindow(c, i * 13 - 4, 138, 8, 18, p.warm, 0x3a2358);
    });
    mist(c, 0xe8708a, 165, 0.42);
  },
  (c, p) => {
    const rand = random(82);
    const roofs = [0x34245e, 0x2b3a66, 0x4a2560];
    for (let i = 0; i < 13; i++) {
      const x = i * 78 + rand() * 14;
      const h = 44 + rand() * 48;
      put(c, x, 120, (c) => cottage(c, 0, 186, 54 + rand() * 22, h, { wall: mix(p.hillNear, i % 2 ? 0x6a3a72 : 0x35406e, 0.35), roof: roofs[i % 3], warm: p.warm, rim: 0xf0788a, lit: 0.6 }, i + 9, 60));
    }
    mist(c, 0xb0508a, 165, 0.3);
  },
  (c, p) => {
    const rand = random(31);
    const tones = [mix(p.close, DEEP, 0.4), mix(p.close, 0x1f5f68, 0.4), 0x2c7272, 0x6a7a7c];
    for (let i = 0; i < 12; i++) {
      const x = i * 86 + 20 + rand() * 40;
      const r = 17 + rand() * 13;
      put(c, x, 60, (c) => foliage(c, [[0, 140 - r * 0.4, r], [-r * 0.8, 150, r * 0.8], [r * 0.85, 151, r * 0.75]], tones, i + 4, 3.2, 0.7, -0.6));
    }
    c.fillStyle = gradient(c, 0, 158, 0, LAYER_H, [[0, mix(p.close, 0x7a4a78, 0.35)], [0.3, p.close], [1, mix(p.close, DEEP, 0.35)]]);
    c.fillRect(0, 158, LAYER_W, LAYER_H - 158);
    c.fillStyle = css(0xb0688a);
    c.fillRect(0, 157, LAYER_W, 3);
    c.fillStyle = css(DEEP, 0.25);
    for (let row = 0, y = 164; y < LAYER_H; y += 12, row++) for (let x = (row % 2) * 16; x < LAYER_W; x += 32) c.fillRect(x, y, 30, 1.5);
    grain(c, LAYER_W, LAYER_H, 0.05);
  },
];

const MEADOW: Painter[] = [
  (c, p) => {
    const dark = p.hillFar;
    const light = mix(p.hillFar, 0xffe6a0, 0.42);
    [[40, 110, 170], [330, 84, 190], [560, 116, 150], [790, 92, 190]].forEach(([x, top, half], i) =>
      mountain(c, x, top, half, 240, mix(dark, 0x8fd6b0, 0.4), mix(light, 0xa8e0b0, 0.4), 61 + i));
    [[180, 62, 200], [650, 40, 220], [960, 84, 180]].forEach(([x, top, half], i) =>
      mountain(c, x, top, half, 246, dark, light, 77 + i * 5, 0xf6f0d2));
    put(c, 268, 40, (c) => falls(c, 0, 142, 9, 70, 0xd8f6ea, 3));
    put(c, 742, 40, (c) => falls(c, 0, 126, 12, 88, 0xd8f6ea, 8));
    for (let i = 0; i < 40; i++) {
      const x = i * 26;
      const r = 9 + ((i * 7) % 8);
      put(c, x, 30, (c) => foliage(c, [[0, 216, r], [r, 220, r * 0.8]], [0x3b9a8c, 0x4fac92, 0x74c090, 0xc2d88a], i + 2, 2.6));
    }
    c.fillStyle = css(0x5cb492);
    c.fillRect(0, 220, LAYER_W, 40);
    mist(c, 0xe4e79c, 150, 0.42);
  },
  (c, p) => {
    const rand = random(12);
    const tones = [mix(p.ridge, DEEP, 0.18), p.ridge, mix(p.ridge, 0x5fc07a, 0.5), 0xb9d870];
    put(c, 300, 80, (c) => {
      // The windmill on the crest.
      const base = ridgeY(300, 158, 22, 2, 0.6) + 12;
      path(c, [[-19, base], [-11, base - 70], [11, base - 70], [19, base]]);
      c.fillStyle = gradient(c, -19, 0, 19, 0, [[0, 0x8f9a86], [0.7, 0xf0dcb0], [1, 0xfff0c4]]);
      c.fill();
      path(c, [[-15, base - 68], [0, base - 92], [15, base - 68]]);
      c.fillStyle = gradient(c, -15, 0, 15, 0, [[0, 0x8a3f4a], [1, 0xd97a5c]]);
      c.fill();
      litWindow(c, -4, base - 48, 8, 11, p.warm, 0x5a4a40);
      litWindow(c, -5, base - 18, 10, 16, p.warm, 0x5a4a40);
      c.translate(0, base - 72);
      c.rotate(0.4);
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        c.fillStyle = css(0x6f5140);
        c.fillRect(-1.5, 0, 3, 50);
        c.fillStyle = css(0xe6d2a0, 0.85);
        c.fillRect(2, 12, 10, 36);
        c.fillStyle = css(0x6f5140, 0.7);
        for (let y = 14; y < 48; y += 7) c.fillRect(2, y, 10, 1.2);
      }
      circle(c, 0, 0, 4, css(0x5a4038));
    });
    for (let i = 0; i < 46; i++) {
      const x = i * 22.4 + rand() * 8;
      if (x > 262 && x < 338) continue;
      const r = 11 + rand() * 11;
      put(c, x, 34, (c) => foliage(c, [[0, ridgeY(x, 158, 22, 2, 0.6) + 2, r], [r * 0.8, ridgeY(x, 158, 22, 2, 0.6) + 8, r * 0.75]], tones, i + 90, 2.8));
    }
    land(c, 0x5cae6c, p.ridge, 168, 22, 2, 0.6);
    mist(c, 0x9fd68c, 165, 0.34);
  },
  (c, p) => {
    const rand = random(44);
    const tones = [mix(p.hillNear, DEEP, 0.25), p.hillNear, 0x1f8052, 0x74b84a];
    for (let i = 0; i < 24; i++) {
      const x = i * 43 + rand() * 16;
      const r = 19 + rand() * 18;
      const y = ridgeY(x, 156, 12, 3, 2) - r * 0.5;
      put(c, x, 80, (c) => {
        c.fillStyle = css(mix(p.trunk, DEEP, 0.45));
        c.fillRect(-3, y, 6, r * 2);
        foliage(c, [[0, y, r], [-r * 0.75, y + r * 0.45, r * 0.7], [r * 0.8, y + r * 0.4, r * 0.7]], tones, i + 7, 3.4);
      });
    }
    land(c, 0x4c9a48, mix(p.hillNear, 0x1c7050, 0.4), 162, 12, 3, 2);
    mist(c, 0x4fae7c, 170, 0.32);
  },
  (c, p) => {
    const rand = random(23);
    const tones = [mix(p.close, DEEP, 0.3), p.close, 0x135c48, 0x3a8a4a];
    for (let i = 0; i < 15; i++) {
      const x = i * 68 + rand() * 30;
      const r = 16 + rand() * 17;
      const y = ridgeY(x, 162, 8, 3) + 2 - r * 0.4;
      put(c, x, 60, (c) => foliage(c, [[0, y, r], [-r * 0.9, y + r * 0.4, r * 0.75], [r * 0.9, y + r * 0.4, r * 0.7]], tones, i + 60, 3.8));
    }
    land(c, 0x2f7d42, mix(p.close, 0x14584a, 0.4), 164, 8, 3);
    for (let i = 0; i < 80; i++) {
      const x = rand() * LAYER_W;
      const y = 176 + rand() * 40;
      put(c, x, 4, (c) => circle(c, 0, y, 1.6, css(i % 3 ? 0xfdf0c8 : 0xffa8cc, 0.5)));
    }
  },
];

const PAINTERS: Record<ThemeId, Painter[]> = { ice: ICE, town: TOWN, meadow: MEADOW, desert: DESERT_LAYERS, countryside: COUNTRY_LAYERS, sky: SKY_LAYERS, cube: CUBE_LAYERS, rung: RUNG_LAYERS, spooky: SPOOKY_LAYERS, ...MANOR_LAYERS };

export const layerKey = (theme: ThemeId, index: number): string => `${LAYERS[index].name}-${theme}`;

/** A soft bank of cloud, built from many puffs: shaded belly, warm upper side and a bright rim. */
export function cloudBank(c: C, cx: number, cy: number, w: number, h: number, p: Palette, seed: number, alpha = 1, solid = false): void {
  const pad = h * 1.1 + 10;
  const [canvas, s] = sheet(w + pad * 2, h * 2.2);
  const rand = random(seed);
  const floor = h * 1.7;
  const puffs: [number, number, number][] = [];
  // Two or three rising heads, each a heap of uneven puffs, over a long low body.
  const heads = Math.max(2, Math.round(w / (h * 1.5)));
  for (let k = 0; k < heads; k++) {
    const hx = pad + w * ((k + 0.5 + (rand() - 0.5) * 0.5) / heads);
    const tall = h * (0.5 + rand() * 0.6);
    const wide = (w / heads) * 0.55;
    // A firm core, so a tall cloud has no holes in it.
    if (solid) for (let i = 0; i < 9; i++) puffs.push([hx + (((i * 5) % 9) / 8 - 0.5) * wide * 1.3 * (1 - i / 12), floor - h * 0.2 - (i / 8) * tall * 0.6, h * (0.3 - i * 0.012)]);
    for (let i = 0; i < 13; i++) {
      const u = rand() * 2 - 1;
      const v = rand() * (1 - Math.abs(u) * 0.8);
      const r = h * (0.13 + rand() * 0.2) * (1.15 - v * 0.35);
      puffs.push([hx + u * wide, floor - r * 0.7 - v * tall * 0.85, r]);
    }
  }
  for (let i = 0; i < w / (h * 0.3); i++) {
    const t = rand();
    const r = h * (0.08 + 0.2 * Math.sin(t * Math.PI)) * (0.7 + rand() * 0.5);
    puffs.push([pad + t * w, floor - r * 0.45, r]);
  }
  puffs.sort((a, b) => a[1] - b[1]);
  // The body, then broader and brighter masses towards the light, each with a melting edge.
  for (const [x, y, r] of puffs) circle(s, x, y, r, css(p.cloudShade));
  const [mask, m] = sheet(canvas.width, canvas.height);
  m.drawImage(canvas, 0, 0);
  s.globalCompositeOperation = 'source-atop';
  const lit: [number, number, number][] = [[0.94, 0.1, 0.3], [0.84, 0.24, 0.55], [0.7, 0.38, 0.8], [0.5, 0.52, 1]];
  for (const [size, lift, amount] of lit) {
    softly(s, canvas.width, canvas.height, Math.max(1.5, h / 16), (t) => {
      t.fillStyle = css(mix(p.cloudShade, p.cloud, amount), 0.85);
      t.beginPath();
      for (const [x, y, r] of puffs) {
        t.moveTo(x + r * lift * 0.5 + r * size, y - r * lift);
        t.arc(x + r * lift * 0.5, y - r * lift, r * size, 0, Math.PI * 2);
      }
      t.fill();
    });
  }
  // A bright rim along the edge that faces the light.
  const [rim, e] = sheet(canvas.width, canvas.height);
  e.drawImage(mask, 0, 0);
  e.globalCompositeOperation = 'destination-out';
  e.drawImage(mask, -1.2, 2);
  e.globalCompositeOperation = 'source-in';
  e.fillStyle = css(mix(p.cloud, 0xffffff, 0.5));
  e.fillRect(0, 0, canvas.width, canvas.height);
  s.globalAlpha = 0.75;
  s.drawImage(rim, 0, 0);
  s.globalAlpha = 1;
  s.globalCompositeOperation = 'destination-out';
  s.fillStyle = gradient(s, 0, floor - h * 0.55, 0, floor + h * 0.25, [[0, 0, 0], [1, 0, 1]]);
  s.fillRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.globalAlpha = alpha;
  c.drawImage(canvas, cx - canvas.width / 2, cy - h * 1.2);
  c.restore();
}

/** Curtains of green and pink light. */
function aurora(c: C, w: number): void {
  softly(c, w, 330, 3, (s) => {
    s.globalCompositeOperation = 'lighter';
    ([[70, 34, 0.9, 150, 0x3fe0a4, 0x7a5cf0, 0.5], [128, 40, 1.35, 130, 0xe36ad0, 0x5a4ae0, 0.36], [168, 26, 1.8, 96, 0x35d6c0, 0xd860c8, 0.34]] as const).forEach(
      ([y, amp, waves, tall, low, high, alpha], k) => {
        for (let x = -6; x < w + 6; x += 3) {
          const t = (x / 960) * Math.PI * 2 * waves + k * 1.7;
          const foot = y + Math.sin(t) * amp + Math.sin(t * 2.3 + 1) * amp * 0.4 + 40;
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.9 + k)) * (0.6 + 0.4 * Math.sin(x * 0.11 + Math.sin(x * 0.043) * 3));
          s.fillStyle = gradient(s, 0, foot - tall, 0, foot + 10, [[0, high, 0], [0.55, high, alpha * 0.4 * pulse], [0.9, low, alpha * pulse], [1, low, 0]]);
          s.fillRect(x, foot - tall, 3.4, tall + 10);
        }
      },
    );
  });
}

/** Where the sun or moon stands, from the left as a share of the width, and its height. */
export const SUN: Record<ThemeId, { at: number; y: number }> = { ice: { at: 0.78, y: 104 }, town: { at: 0.7, y: 268 }, meadow: { at: 0.78, y: 92 }, desert: { at: 0.66, y: 158 }, countryside: { at: 0.86, y: 62 }, sky: { at: 0.72, y: 132 }, cube: { at: 0.82, y: 84 }, rung: { at: 0.84, y: 74 }, spooky: { at: 0.7, y: 118 },
  // Indoors the light still comes from the upper right.
  manorLobby: { at: 0.75, y: 120 }, manorClock: { at: 0.7, y: 190 }, manorAttic: { at: 0.68, y: 176 }, manorBasement: { at: 0.75, y: 120 }, manorKitchen: { at: 0.75, y: 120 }, manorBallroom: { at: 0.75, y: 120 }, manorOutside: { at: 0.72, y: 214 } };

/** The whole sky with its light, clouds and rays, as wide as the picture. */
export function paintSky(c: C, theme: ThemeId, w: number, h: number): void {
  if (isRoom(theme)) return paintRoom(c, theme, w, h); // the rooms of the Mansion have a wall and a ceiling
  const p = PALETTES[theme];
  const H = CONFIG.view.height;
  const rand = random(theme.length * 31 + 7);
  c.fillStyle = gradient(c, 0, 0, 0, H, [[0, p.skyTop], [0.3, p.skyMid], [0.56, p.skyBottom], [0.74, p.skyHorizon], [1, p.haze]]);
  c.fillRect(0, 0, w, h);
  const sun = { x: w * SUN[theme].at, y: SUN[theme].y };
  // Broad dry-brush strokes keep the sky from looking like a plain fill.
  softly(c, w, h, 6, (s) => {
    for (let i = 0; i < 90; i++) {
      const y = rand() * h;
      const near = y / H;
      const tone = i % 2 ? mix(p.skyMid, p.skyBottom, near) : mix(p.skyTop, p.skyMid, near);
      ellipse(s, rand() * w, y, 60 + rand() * 170, 5 + rand() * 20, css(i % 5 === 0 ? mix(tone, p.cloud, 0.35) : tone, 0.2));
    }
  });
  if (theme === 'ice') {
    for (let i = 0; i < 190; i++) {
      const y = rand() ** 1.6 * 300;
      const r = 0.5 + rand() ** 3 * 1.5;
      const x = rand() * w;
      if (r > 1.4) glow(c, x, y, r * 5, 0xbfe0ff, 0.5);
      circle(c, x, y, r, css(i % 6 ? 0xeaf2ff : 0xffe2c4, 0.45 + rand() * 0.5));
    }
    aurora(c, w);
  }
  glow(c, sun.x, sun.y, theme === 'town' ? 360 : 300, p.sunGlow, theme === 'ice' ? 0.42 : 0.72);
  if (theme === 'town') glow(c, sun.x, sun.y + 60, 520, 0xffb070, 0.4);
  if (theme === 'desert') glow(c, sun.x, sun.y + 40, 460, 0xffb080, 0.45);
  if (theme === 'sky') glow(c, sun.x, sun.y + 30, 420, 0xffc8a0, 0.4);
  if (theme === 'spooky') {
    for (let i = 0; i < 150; i++) {
      const [x, y, q] = [rand() * w, rand() ** 1.5 * 280, 0.5 + rand() ** 3 * 1.5];
      if (q > 1.5) glow(c, x, y, q * 5, 0xc8d0ff, 0.5);
      circle(c, x, y, q, css(i % 5 ? 0xe4e8ff : 0xffd0e8, 0.4 + rand() * 0.5));
    }
  }
  // The sun, or a soft moon.
  const r = theme === 'town' ? 46 : theme === 'desert' ? 70 : theme === 'sky' ? 44 : 30;
  if (theme === 'cube') cubeSun(c, sun.x, sun.y, 66);
  else if (theme === 'spooky') paintMoon(c, sun.x, sun.y, 64);
  else {
    glow(c, sun.x, sun.y, r * 2.4, p.sun, 0.75);
    circle(c, sun.x, sun.y, r, gradient(c, sun.x, sun.y - r, sun.x, sun.y + r, [[0, WHITE], [1, p.sun]]));
  }
  if (theme === 'ice') for (const [x, y, q] of [[-9, -9, 6], [11, 5, 4.5], [-6, 12, 3], [8, -14, 2.5]] as const) circle(c, sun.x + x, sun.y + y, q, css(0xc9d8f2, 0.8));
  const n = Math.ceil(w / 320);
  if (theme === 'ice') {
    for (let i = 0; i < n; i++) cloudBank(c, 150 + i * 330, 226 + (i % 2) * 24, 250, 38, p, 11 + i, 0.6);
  } else if (theme === 'town') {
    // Long streaks high up, then banks piled along the horizon.
    for (let i = 0; i < n + 1; i++) cloudBank(c, 60 + i * 290, 66 + ((i * 47) % 70), 300, 26, p, 3 + i, 0.75);
    for (let i = 0; i < n + 1; i++) cloudBank(c, 120 + i * 300, 210 + ((i * 53) % 60), 330, 88, p, 20 + i * 3, 0.95);
  } else if (theme === 'desert') {
    // Long rose streaks drawn out by the wind, and one low bank along the mesas.
    softly(c, w, h, 2.5, (s) => {
      for (let i = 0; i < 26; i++) {
        const y = 40 + rand() * 210;
        const x = rand() * w;
        const wide = 90 + rand() * 230;
        const low = y / 250;
        ellipse(s, x, y + 4, wide, 4 + rand() * 6, css(mix(0x7a6aa0, 0xd87a88, low), 0.3));
        ellipse(s, x + 14, y, wide * 0.86, 2.5 + rand() * 4, css(mix(0xf0b0a8, 0xffd6a4, low), 0.5));
      }
    });
    for (let i = 0; i < n + 1; i++) cloudBank(c, 60 + i * 340, 128 + ((i * 59) % 66), 270, 34, p, 71 + i, 0.8);
  } else if (theme === 'countryside') {
    // Wisps high up, then towers of white cloud.
    softly(c, w, h, 3, (s) => {
      for (let i = 0; i < 12; i++) ellipse(s, rand() * w, 24 + rand() * 90, 70 + rand() * 120, 2 + rand() * 4, css(WHITE, 0.4));
    });
    for (let i = 0; i < n + 1; i++) cloudBank(c, 210 + i * 330, 214, 290, 60, p, 90 + i, 0.75, true);
    for (let i = 0; i < n + 1; i++) cloudBank(c, 70 + i * 372, 134 + ((i * 71) % 50), 250 + (i % 3) * 40, 104 - (i % 2) * 22, p, 60 + i * 3, 0.97, true);
  } else if (theme === 'sky') {
    // Combed streaks high up, then slow towers of cloud with the sun on their right side.
    softly(c, w, h, 2.5, (s) => {
      for (let i = 0; i < 18; i++) {
        const y = 20 + rand() * 150;
        ellipse(s, rand() * w, y, 80 + rand() * 170, 2 + rand() * 5, css(mix(0xdcd8f4, 0xffd8c8, y / 170), 0.36));
      }
    });
    for (let i = 0; i < n + 1; i++) cloudBank(c, 40 + i * 350, 104 + ((i * 67) % 58), 240 + (i % 2) * 60, 74, p, 131 + i * 3, 0.85, true);
    for (let i = 0; i < n + 1; i++) cloudBank(c, 200 + i * 320, 232, 330, 70, p, 160 + i, 0.8, true);
  } else if (theme === 'rung') {
    // Combed streaks and brisk white clouds, small and high.
    softly(c, w, h, 3, (s) => {
      for (let i = 0; i < 14; i++) ellipse(s, rand() * w, 20 + rand() * 120, 70 + rand() * 140, 2 + rand() * 4, css(WHITE, 0.42));
    });
    for (let i = 0; i < n + 1; i++) cloudBank(c, 60 + i * 330, 92 + ((i * 61) % 56), 170 + (i % 2) * 60, 56, p, 211 + i * 3, 0.95, true);
    for (let i = 0; i < n + 1; i++) cloudBank(c, 220 + i * 300, 196, 260, 46, p, 240 + i, 0.8, true);
  } else if (theme === 'spooky') {
    // Thin violet clouds drawn across the moonlight, and a low bank over the hills.
    softly(c, w, h, 2.5, (s) => {
      for (let i = 0; i < 20; i++) {
        const [x, y, wide] = [rand() * w, 40 + rand() * 190, 80 + rand() * 180];
        ellipse(s, x, y + 3, wide, 3 + rand() * 6, css(0x3a3484, 0.3));
        ellipse(s, x + 12, y, wide * 0.84, 2 + rand() * 3.4, css(mix(0x8f86d8, 0xd8a4d0, y / 230), 0.42));
      }
    });
    for (let i = 0; i < n + 1; i++) cloudBank(c, 30 + i * 340, 206 + (i % 2) * 18, 270, 40, p, 171 + i, 0.62);
  } else if (theme === 'cube') {
    // Big felt panels for a sky, and clouds of soft white blocks.
    for (let y = 0, row = 0; y < h; y += 90, row++) {
      for (let x = (row % 2) * 60 - 60, i = 0; x < w; x += 120, i++) {
        c.fillStyle = css((i + row) % 2 ? WHITE : p.skyTop, 0.045);
        c.fillRect(x, y, 120, 90);
      }
    }
    const shapes = [[5, 4, 2], [6, 5, 3], [4, 2], [5, 3, 2]] as const;
    for (let i = 0; i < n * 2 + 1; i++) {
      const s = 17 + ((i * 7) % 4) * 3.4;
      cubeCloud(c, 60 + i * 215 + ((i * 53) % 60), 96 + ((i * 79) % 92), s, shapes[i % 4], mix(p.cloudShade, p.skyBottom, 0.3), p.cloud, 0.75);
    }
  } else {
    for (let i = 0; i < n + 1; i++) cloudBank(c, 90 + i * 300, 70 + ((i * 71) % 84), 230 + (i % 3) * 50, 58 + (i % 2) * 18, p, 30 + i * 3, 0.95);
    for (let i = 0; i < n + 1; i++) cloudBank(c, 240 + i * 310, 226, 260, 40, p, 50 + i, 0.7);
  }
  // Slanting shafts of light.
  softly(c, w, h, 4, (s) => {
    s.globalCompositeOperation = 'lighter';
    const strength = theme === 'meadow' ? 0.17 : theme === 'town' ? 0.1 : theme === 'ice' ? 0.06 : theme === 'desert' || theme === 'sky' ? 0.12 : theme === 'cube' ? 0.04 : theme === 'rung' ? 0.1 : 0.07;
    for (let i = 0; i < 9; i++) {
      const x = sun.x - 520 + i * 104 + rand() * 40;
      const wide = 16 + rand() * 46;
      path(s, [[x + 210, -20], [x + 210 + wide, -20], [x + wide * 1.9, h], [x - wide * 0.9, h]]);
      s.fillStyle = gradient(s, 0, 0, 0, h, [[0, p.sunGlow, strength], [0.6, p.sunGlow, strength * 0.6], [1, p.sunGlow, 0]]);
      s.fill();
    }
  });
}

/** Two clouds on their own, for scenes that place them by hand. */
function cloudPicture(c: C, p: Palette, seed: number): void {
  cloudBank(c, 105, 48, 150, 46, p, seed);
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
    c.fillStyle = gradient(c, 0, 0, 0, H, [[0, p.skyTop], [0.3, p.skyMid], [0.56, p.skyBottom], [0.74, p.skyHorizon], [1, p.haze]]);
    c.fillRect(0, 0, 16, H);
  });
  canvasTexture(scene, `sun-${theme}`, 260, 260, (c) => {
    glow(c, 130, 130, 130, p.sunGlow, 0.75);
    glow(c, 130, 130, 62, p.sun, 0.8);
    if (theme === 'cube') cubeSun(c, 130, 130, 60);
    else if (theme === 'spooky') paintMoon(c, 130, 130, 44);
    else circle(c, 130, 130, 30, css(p.sun));
  });
  canvasTexture(scene, `cloud-${theme}`, 210, 80, (c) => cloudPicture(c, p, 5));
  canvasTexture(scene, `cloud2-${theme}`, 210, 80, (c) => cloudPicture(c, p, 23));
  PAINTERS[theme].forEach((painter, i) => {
    canvasTexture(scene, layerKey(theme, i), LAYER_W, LAYER_H, (c) => {
      painter(c, p);
      grain(c, LAYER_W, LAYER_H, 0.045);
    });
  });
}

/** Colour used to fill below the nearest layer, so pits show scenery and not sky. */
export const floorColour = (theme: ThemeId): number => mix(PALETTES[theme].close, DEEP, 0.2);

/** The middle of the scenery: the ridge, the near hills and the closest trees, moving as one picture. */
export const MID = { top: 190, parallax: 0.26 };

export function midTexture(scene: Phaser.Scene, theme: ThemeId, horizon: number): string {
  return canvasTexture(scene, `bg-mid-${theme}`, LAYER_W, LAYER_H, (c) => {
    for (const i of [1, 2, 3]) {
      const source = scene.textures.get(layerKey(theme, i)).getSourceImage() as HTMLCanvasElement;
      c.drawImage(source, 0, horizon - LAYERS[i].above - MID.top);
    }
    // The foot melts into the ground colour below it. Only tall levels show this part.
    if (theme === 'rung') {
      // In the Ladder world it melts away, so that the roofs further down show through.
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = gradient(c, 0, LAYER_H - 40, 0, LAYER_H - 4, [[0, 0x000000, 0], [1, 0x000000]]);
      c.fillRect(0, LAYER_H - 40, LAYER_W, 40);
      fade(c, 'backdrop', theme);
      return;
    }
    const floor = floorColour(theme);
    c.fillStyle = gradient(c, 0, LAYER_H - 24, 0, LAYER_H - 2, [[0, floor, 0], [1, floor]]);
    c.fillRect(0, LAYER_H - 24, LAYER_W, 24);
    fade(c, 'backdrop', theme);
  });
}

/** Everything that never moves, in one picture the width of the screen: the sky and the far ridges. */
export function vistaTexture(scene: Phaser.Scene, theme: ThemeId, width: number, height: number, horizon: number): string {
  return canvasTexture(scene, `vista-${theme}-${width}x${height}`, width, height, (c) => {
    paintSky(c, theme, width, height);
    const far = horizon - LAYERS[0].above;
    const ridge = scene.textures.get(layerKey(theme, 0)).getSourceImage() as HTMLCanvasElement;
    for (let x = -180; x < width; x += LAYER_W) c.drawImage(ridge, x, far);
    c.fillStyle = css(layerSpan(scene, theme, 0).foot);
    c.fillRect(0, far + LAYER_H - 1, width, Math.max(0, height - far - LAYER_H + 1));
    // The sun or moon also lights the air in front of the ridges.
    const sun = { x: width * SUN[theme].at, y: SUN[theme].y };
    glow(c, sun.x, sun.y + (theme === 'town' ? 0 : 60), 300, PALETTES[theme].sunGlow, theme === 'ice' || isManor(theme) ? 0.12 : theme === 'countryside' || theme === 'spooky' ? 0.16 : theme === 'cube' || theme === 'rung' ? 0.1 : 0.3);
    // The corner away from the light is deepest.
    const corners = theme === 'countryside' ? ([[0, 0.24], [width, 0]] as const) : theme === 'sky' || theme === 'cube' || theme === 'rung' || isManor(theme) ? ([[0, 0.2], [width, 0.04]] as const) : ([[0, 0.46], [width, 0.2]] as const);
    for (const [x, dark] of corners) {
      const reach = width * (x ? 0.2 : 0.46);
      const g = c.createRadialGradient(x, 0, 0, x, 0, reach);
      g.addColorStop(0, css(DEEP, dark));
      g.addColorStop(0.5, css(DEEP, dark * 0.4));
      g.addColorStop(1, css(DEEP, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, width, height);
    }
    // In tall levels the view goes on below the moving picture: the ground there falls away into shade.
    const end = MID.top + LAYER_H - 1;
    if (height > end) {
      const floor = floorColour(theme);
      c.fillStyle = gradient(c, 0, end, 0, height, [[0, floor], [1, mix(floor, DEEP, 0.4)]]);
      c.fillRect(0, end, width, height - end);
      // Between the towers of the Ladder world the town goes on, roof behind roof.
      if (theme === 'rung') paintRoofscape(c, width, far + LAYER_H - 6, height);
      // Under the islands there is only more cloud, row behind row.
      if (theme === 'sky') {
        c.fillStyle = css(PALETTES[theme].close);
        c.fillRect(0, end, width, height - end);
        for (let row = 0; row < 3; row++) {
          for (let x = (row % 2) * 70 - 40, i = 0; x < width + 120; x += 128, i++) {
            cloudHeap(c, x, end + 62 + row * 30, 210, 44 + ((i * 7 + row) % 4) * 5, mix(0x574a94, 0x3f3478, row / 2), mix(0x7c66ae, 0x8a68b0, row / 2), i * 5 + row + 200, true);
          }
        }
      }
    }
    fadeSky(c, theme);
  });
}

/** A few snowflakes of different softness, one to a picture. */
export function flakeTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'snow-flakes', 12, 12, (c) => {
    glow(c, 6, 6, 6, WHITE, 0.75);
    circle(c, 6, 6, 2.4, css(WHITE, 0.95));
  });
}
