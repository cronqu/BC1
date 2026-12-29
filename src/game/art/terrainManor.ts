/**
 * Floors and platforms of the Mansion. One kit (tiles, boards, plates, stones, cushions) in the materials of each
 * room. See terrain.ts for the rules: the walking line is at PAD.top, the top edge is always the brightest line, and
 * details join from chunk to chunk. These are the things to stand on, so they are the strongest shapes on the screen:
 * full colour, a pale lip and a dark outline.
 */
import { circle, css, foliage, gradient, grain, path, roundRect, type C } from './canvas';
import { COPPER, CREAM, PLUM, ROSE, TEAL, type ManorTheme } from './manorKit';
import { DEEP, WHITE } from './sceneryKit';
import { edge, mix } from './style';
import { along, PAD, type PlatformLook } from './terrain';

const PERIOD = 512;

interface Span { w: number; h: number; x0: number; x1: number; first: boolean; last: boolean }
const wide = (s: Span): number => s.x1 - s.x0;

function lip(c: C, s: Span, colour: number, high: number, r = 3): void {
  roundRect(c, s.x0, PAD.top, wide(s), high, r);
  c.fillStyle = gradient(c, 0, PAD.top, 0, PAD.top + high, [[0, mix(colour, WHITE, 0.78)], [0.45, mix(colour, WHITE, 0.36)], [1, colour]]);
  c.fill();
  c.fillStyle = css(DEEP, 0.42);
  c.fillRect(s.x0 + 1, PAD.top + high, wide(s) - 2, 2.4);
}

function ends(c: C, s: Span, light = 0xffe4c8): void {
  if (s.first) {
    c.fillStyle = gradient(c, 0, 0, 20, 0, [[0, DEEP, 0.4], [1, DEEP, 0]]);
    c.fillRect(0, PAD.top, 20, s.h);
  }
  if (s.last) {
    c.fillStyle = gradient(c, s.w - 14, 0, s.w, 0, [[0, light, 0], [1, light, 0.32]]);
    c.fillRect(s.w - 14, PAD.top, 14, s.h);
  }
}

/** Clips to the platform, draws inside, and closes it with shade and an outline. */
function body(c: C, s: Span, colour: number, r: number, draw: () => void): void {
  c.save();
  roundRect(c, s.x0, PAD.top, wide(s), s.h - 1, r);
  c.clip();
  draw();
  c.fillStyle = gradient(c, 0, PAD.top + s.h * 0.55, 0, PAD.top + s.h, [[0, DEEP, 0], [1, DEEP, 0.36]]);
  c.fillRect(s.x0, PAD.top, wide(s), s.h);
  ends(c, s);
  c.restore();
  roundRect(c, s.x0, PAD.top, wide(s), s.h - 1, r);
  c.strokeStyle = css(edge(colour, 0.78));
  c.lineWidth = 2.4;
  c.stroke();
}

/** Rows of square tiles from two or three colours in turn. */
function tiled(c: C, s: Span, y0: number, y1: number, across: number, colours: readonly number[], joint: number, gloss = 0.3): void {
  c.fillStyle = css(joint);
  c.fillRect(s.x0, y0, wide(s), y1 - y0);
  const step = PERIOD / across;
  for (let y = y0, r = 0; y < y1 - 1; y += step, r++) for (let k = -1; k * step < s.w + step; k++) {
    const tone = colours[(((k + r) % colours.length) + colours.length) % colours.length];
    const high = Math.min(step, y1 - y);
    roundRect(c, k * step + 1, y + 1, step - 2, high - 2, 2);
    c.fillStyle = gradient(c, k * step, y + step, k * step + step * 0.6, y, [[0, mix(tone, DEEP, 0.24)], [0.6, tone], [1, mix(tone, WHITE, gloss)]]);
    c.fill();
  }
}

/** Boards along the walking line, each a little different. */
function boards(c: C, s: Span, y: number, high: number, count: number, tones: readonly number[], nail = 0x3f2840): void {
  const step = PERIOD / count;
  for (let k = -1; k * step < s.w + step; k++) {
    const tone = tones[(((k * 3) % tones.length) + tones.length) % tones.length];
    c.fillStyle = gradient(c, 0, y, 0, y + high, [[0, mix(tone, WHITE, 0.5)], [0.3, mix(tone, WHITE, 0.1)], [0.6, tone], [1, mix(tone, DEEP, 0.4)]]);
    c.fillRect(k * step, y, step + 0.5, high);
    c.fillStyle = css(nail, 0.8);
    c.fillRect(k * step - 0.8, y + 2.4, 1.8, high - 2.4);
    if (high > 12) for (const t of [0.2, 0.8]) circle(c, k * step + step * t, y + high * 0.55, 1.3, css(nail, 0.8));
  }
}

function coursed(c: C, s: Span, y0: number, y1: number, colours: readonly number[], deep: number, across = 10, high = 24): void {
  c.fillStyle = css(mix(colours[0], deep, 0.72));
  c.fillRect(s.x0, y0, wide(s), y1 - y0);
  const step = PERIOD / across;
  for (let y = y0, r = 0; y < y1; y += high, r++) for (let k = -1; k * step < s.w + step; k++) {
    const x = k * step + (r % 2) * step * 0.5;
    const pick = ((k * 7 + r * 5) % colours.length + colours.length) % colours.length;
    const tone = mix(colours[pick], deep, Math.min(0.6, r * 0.12));
    roundRect(c, x + 1.3, y + 1.3, step - 2.6, high - 2.6, 5);
    c.fillStyle = gradient(c, x, y + high, x + step * 0.4, y, [[0, mix(tone, deep, 0.42)], [0.6, tone], [1, mix(tone, WHITE, 0.32)]]);
    c.fill();
  }
}

/** Joists and dark air under a wooden floor. */
function joists(c: C, s: Span, y: number, beam: number, dark: number): void {
  c.fillStyle = css(dark);
  c.fillRect(s.x0, y, wide(s), 20);
  for (let x = 16; x < s.w; x += 64) {
    if (s.last && x + 18 > s.w) continue;
    roundRect(c, x, y - 1, 18, 17, 2);
    c.fillStyle = gradient(c, x, 0, x + 18, 0, [[0, mix(beam, DEEP, 0.4)], [1, mix(beam, WHITE, 0.24)]]);
    c.fill();
    c.strokeStyle = css(edge(beam, 0.75));
    c.lineWidth = 1.4;
    c.stroke();
  }
}

/** Panelling below a floor, as on the side of a stage. */
function panels(c: C, s: Span, y0: number, y1: number, face: number, across: number, inset: number): void {
  c.fillStyle = gradient(c, 0, y0, 0, y1, [[0, face], [1, mix(face, DEEP, 0.5)]]);
  c.fillRect(s.x0, y0, wide(s), y1 - y0);
  const step = PERIOD / across;
  if (y1 - y0 < 34) return;
  for (let k = -1; k * step < s.w + step; k++) {
    const x = k * step + 8;
    const h = Math.min(96, y1 - y0 - 18);
    roundRect(c, x, y0 + 9, step - 16, h, 4);
    c.fillStyle = css(mix(inset, DEEP, 0.4));
    c.fill();
    roundRect(c, x + 2.5, y0 + 12, step - 19, h - 3, 3);
    c.fillStyle = gradient(c, 0, y0 + 12, 0, y0 + h, [[0, mix(inset, WHITE, 0.16)], [1, mix(inset, DEEP, 0.2)]]);
    c.fill();
  }
}

function rivets(c: C, s: Span, y: number, step: number, colour: number, r = 2.2): void {
  for (let x = step / 2; x < s.w - 4; x += step) {
    circle(c, x + 0.6, y + 1, r + 0.6, css(DEEP, 0.4));
    circle(c, x, y, r, css(colour));
    circle(c, x + r * 0.3, y - r * 0.35, r * 0.4, css(WHITE, 0.8));
  }
}

/** A scalloped hem below a thin platform: cloth, lace or icing. */
function hem(c: C, s: Span, count: number, deep: number, colours: readonly number[]): void {
  const y = PAD.top + s.h - 3;
  const n = Math.max(1, Math.round(wide(s) / (PERIOD / count)));
  const step = s.first && s.last ? wide(s) / n : PERIOD / count;
  const from = s.first ? s.x0 : 0;
  for (let k = s.first ? 0 : -1; from + k * step < s.w - 2; k++) {
    const x = from + k * step;
    const right = s.last ? Math.min(s.w - 1, x + step) : x + step;
    const colour = colours[((k % colours.length) + colours.length) % colours.length];
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(right, y);
    c.quadraticCurveTo(right - 1, y + deep, (x + right) / 2, y + deep);
    c.quadraticCurveTo(x + 1, y + deep, x, y);
    c.closePath();
    c.fillStyle = gradient(c, 0, y, 0, y + deep, [[0, mix(colour, DEEP, 0.36)], [0.5, colour], [1, mix(colour, WHITE, 0.14)]]);
    c.fill();
    c.strokeStyle = css(edge(colour, 0.66), 0.9);
    c.lineWidth = 1.4;
    c.stroke();
  }
}

function ground(c: C, theme: ManorTheme, s: Span): void {
  const top = PAD.top;
  const foot = top + s.h;
  if (theme === 'manorLobby') {
    body(c, s, 0x6a4058, 4, () => {
      // Chequered tiles seen at a slant, then walnut panels.
      panels(c, s, top + 32, foot, 0x7a4a50, 4, 0x8c5858);
      const step = PERIOD / 16;
      c.fillStyle = css(0x3a4474);
      c.fillRect(s.x0, top, wide(s), 24);
      for (let r = 0; r < 2; r++) for (let k = -2; k * step < s.w + step; k++) {
        if ((k + r) % 2) continue;
        const [y, high] = [top + (r ? 10 : 0), r ? 14 : 10];
        const lean = r ? 7 : 5;
        const x = k * step - (r ? 5 : 0);
        path(c, [[x, y], [x + step, y], [x + step - lean, y + high], [x - lean, y + high]]);
        c.fillStyle = gradient(c, 0, y, 0, y + high, [[0, 0xfff8ee], [1, r ? 0xd8c4c4 : 0xf0e0d4]]);
        c.fill();
      }
      c.fillStyle = gradient(c, 0, top + 24, 0, top + 33, [[0, 0xd89a80], [1, 0x7a4450]]);
      c.fillRect(s.x0, top + 24, wide(s), 9);
      c.fillStyle = gradient(c, 0, top + 33, 0, top + 52, [[0, DEEP, 0.5], [1, DEEP, 0]]);
      c.fillRect(s.x0, top + 33, wide(s), 19);
    });
    lip(c, s, 0xf0dccc, 5);
  } else if (theme === 'manorClock') {
    body(c, s, 0x24485c, 4, () => {
      coursed(c, s, top + 34, foot, [0x3f7484, 0x4a8090, 0x376a7c], 0x182c4c, 8, 32);
      c.fillStyle = gradient(c, 0, top, 0, top + 34, [[0, 0x7ac0bc], [0.4, 0x3f8c90], [1, 0x245a6c]]);
      c.fillRect(s.x0, top, wide(s), 34);
      // A toothed rail along the edge of the floor.
      const step = PERIOD / 32;
      for (let k = -1; k * step < s.w + step; k++) {
        path(c, [[k * step + 1.5, top + 30], [k * step + 3.5, top + 41], [k * step + step - 3.5, top + 41], [k * step + step - 1.5, top + 30]]);
        c.fillStyle = gradient(c, 0, top + 30, 0, top + 41, [[0, 0xc08c68], [1, 0x7a4c50]]);
        c.fill();
      }
      c.fillStyle = gradient(c, 0, top + 24, 0, top + 33, [[0, 0xe0b48c], [1, 0x9a6450]]);
      c.fillRect(s.x0, top + 24, wide(s), 9);
      c.fillStyle = css(DEEP, 0.34);
      for (let x = 0; x < s.w; x += 128) c.fillRect(x - 1, top + 4, 2, 20);
      rivets(c, s, top + 16, 32, 0xb8e4dc);
    });
    lip(c, s, 0xa8dcd4, 5.5);
  } else if (theme === 'manorAttic') {
    body(c, s, 0x6a4444, 4, () => {
      // Floorboards on joists, with lath and old wool between.
      coursed(c, s, top + 40, foot, [0x9a6a58, 0xa87660, 0x8c5e54], 0x3a2440, 16, 13);
      joists(c, s, top + 19, 0xa87458, 0x3a2438);
      c.fillStyle = gradient(c, 0, top + 34, 0, top + 41, [[0, 0xc89070], [1, 0x7a4c4c]]);
      c.fillRect(s.x0, top + 34, wide(s), 7);
      boards(c, s, top, 19, 12, [0xd49c74, 0xc88c68, 0xe0aa80, 0xbc8064, 0xd8a078]);
    });
    lip(c, s, 0xf0c49c, 4.6);
  } else if (theme === 'manorBasement') {
    body(c, s, 0x3f5c60, 7, () => {
      coursed(c, s, top + 18, foot, [0x7f9c98, 0x8caaa2, 0x748f90, 0x92a898], 0x20343f, 10, 27);
      // Broad flagstones on top.
      const step = PERIOD / 6;
      for (let k = -1; k * step < s.w + step; k++) {
        const tone = [0xb4ccc0, 0xa4beb4, 0xc0d2c4][(k + 3) % 3];
        roundRect(c, k * step + 1, top, step - 2, 20, 4);
        c.fillStyle = gradient(c, 0, top, 0, top + 20, [[0, mix(tone, WHITE, 0.34)], [0.4, tone], [1, mix(tone, 0x2c4850, 0.5)]]);
        c.fill();
      }
      along(s.w, 9, 47, 18, s.last, (x, a, b) => foliage(c, [[x, top + 22 + a * 5, 5 + b * 3], [x + 8, top + 24, 4]], [0x1f5048, 0x357c58, 0x6cb468, 0xc4e494], Math.round(a * 90) + 2, 2.4));
      // A copper pipe that runs along inside the wall.
      if (s.h > 90) {
        c.fillStyle = gradient(c, 0, top + 62, 0, top + 74, [[0, 0xf0b08c], [0.4, COPPER], [1, 0x6a3c4c]]);
        c.fillRect(s.x0, top + 62, wide(s), 12);
        for (let x = 64; x < s.w; x += 128) {
          roundRect(c, x - 6, top + 59, 12, 18, 2);
          c.fillStyle = gradient(c, 0, top + 59, 0, top + 77, [[0, 0xf4c4a4], [1, 0x8a5058]]);
          c.fill();
        }
      }
    });
    lip(c, s, 0xcfe0d0, 5);
  } else if (theme === 'manorKitchen') {
    body(c, s, 0x7a3448, 4, () => {
      tiled(c, s, top + 26, foot, 16, [0xf4e6d8, 0xc04c5c], 0x9a5060, 0.36);
      c.fillStyle = css(DEEP, 0.1);
      c.fillRect(s.x0, top + 26, wide(s), s.h);
      c.fillStyle = gradient(c, 0, top, 0, top + 26, [[0, 0xfff6ec], [0.5, 0xf0dccc], [1, 0xc49c94]]);
      c.fillRect(s.x0, top, wide(s), 26);
      c.fillStyle = css(0xa86c70, 0.7);
      for (let x = 0; x < s.w; x += 64) c.fillRect(x - 0.8, top + 5, 1.8, 17);
      c.fillStyle = gradient(c, 0, top + 20, 0, top + 28, [[0, 0xd86a74], [1, 0x8a3448]]);
      c.fillRect(s.x0, top + 20, wide(s), 8);
      c.fillStyle = gradient(c, 0, top + 28, 0, top + 46, [[0, DEEP, 0.4], [1, DEEP, 0]]);
      c.fillRect(s.x0, top + 28, wide(s), 18);
    });
    lip(c, s, 0xffeede, 5);
  } else if (theme === 'manorBallroom') {
    body(c, s, 0x4a2858, 4, () => {
      panels(c, s, top + 36, foot, 0x64386c, 4, 0x7c4880);
      // Parquet polished like glass: pale and plum blocks, and the light lying in it.
      c.fillStyle = css(0x5a3468);
      c.fillRect(s.x0, top, wide(s), 28);
      const step = PERIOD / 16;
      for (let k = -2; k * step < s.w + step; k++) {
        const pale = k % 2 === 0;
        const tone = pale ? 0xf4dcec : 0xa0649c;
        path(c, [[k * step, top], [k * step + step, top], [k * step + step - 9, top + 28], [k * step - 9, top + 28]]);
        c.fillStyle = gradient(c, 0, top, 0, top + 28, [[0, mix(tone, WHITE, 0.4)], [0.4, tone], [1, mix(tone, 0x4a2860, 0.4)]]);
        c.fill();
      }
      along(s.w, 6, 21, 20, s.last, (x, a) => {
        c.fillStyle = gradient(c, 0, top + 4, 0, top + 27, [[0, WHITE, 0.5], [1, WHITE, 0]]);
        path(c, [[x, top + 4], [x + 12 + a * 10, top + 4], [x + 4 + a * 10, top + 27], [x - 8, top + 27]]);
        c.fill();
      });
      c.fillStyle = gradient(c, 0, top + 28, 0, top + 37, [[0, 0xd8a8b0], [1, 0x7a4868]]);
      c.fillRect(s.x0, top + 28, wide(s), 9);
      c.fillStyle = gradient(c, 0, top + 37, 0, top + 54, [[0, DEEP, 0.44], [1, DEEP, 0]]);
      c.fillRect(s.x0, top + 37, wide(s), 17);
    });
    lip(c, s, 0xfce8f4, 5);
  } else {
    // The terrace round the house: cobbles under a stone kerb.
    body(c, s, 0x4c4878, 6, () => {
      coursed(c, s, top + 20, foot, [0x8a86b0, 0x9a92b8, 0x7c7ca8, 0x9890a4], 0x28264c, 12, 25);
      const step = PERIOD / 8;
      for (let k = -1; k * step < s.w + step; k++) {
        roundRect(c, k * step + 1, top, step - 2, 21, 4);
        const tone = (k + 1) % 2 ? 0xc8c0d8 : 0xb8b0d0;
        c.fillStyle = gradient(c, 0, top, 0, top + 21, [[0, mix(tone, WHITE, 0.34)], [0.4, tone], [1, mix(tone, 0x3a3464, 0.5)]]);
        c.fill();
      }
      along(s.w, 7, 47, 26, s.last, (x, a, b) => foliage(c, [[x, top + 24, 7 + b * 3], [x + 10, top + 30 + a * 8, 6], [x + 3, top + 40 + a * 14, 5]], [0x1f4450, 0x2f7060, 0x62a474, 0xc0dc9c], Math.round(a * 90) + 2, 2.8));
    });
    lip(c, s, 0xdcd4e8, 5);
  }
}

/** Thin ledges: a plank, a brass-bound girder, a shelf, a stage edge or a stone balcony. */
function slab(c: C, theme: ManorTheme, s: Span): void {
  const top = PAD.top;
  const thin = Math.min(5.5, s.h * 0.3);
  const plank = (tones: readonly number[], line: number): void => {
    body(c, s, line, 4, () => {
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, mix(tones[0], WHITE, 0.3)], [0.4, tones[0]], [1, mix(tones[0], DEEP, 0.44)]]);
      c.fillRect(s.x0, top, wide(s), s.h);
      along(s.w, 18, 31, 40, s.last, (x, a, b) => {
        c.strokeStyle = css(mix(tones[0], DEEP, 0.6), 0.36);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x - 16 - b * 20, top + s.h * (0.35 + a * 0.5));
        c.quadraticCurveTo(x, top + s.h * (0.3 + a * 0.5), x + 16 + b * 20, top + s.h * (0.36 + a * 0.5));
        c.stroke();
      });
    });
  };
  if (theme === 'manorClock') {
    // An iron girder with brass rivets.
    body(c, s, 0x24485c, 3, () => {
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0x9ad8d0], [0.35, 0x3f9490], [0.5, 0x2a6c74], [1, 0x1f4c60]]);
      c.fillRect(s.x0, top, wide(s), s.h);
      rivets(c, s, top + s.h * 0.58, 32, 0xe8bc98, 2.6);
      c.fillStyle = css(0xc08c68);
      c.fillRect(s.x0, top + s.h - 5, wide(s), 5);
    });
    lip(c, s, 0xb8e8dc, thin);
  } else if (theme === 'manorAttic') {
    plank([0xd09870], 0x8a5448);
    lip(c, s, 0xf4cca4, thin);
    // Bound with old rope so it does not rattle.
    for (let x = 96; x < s.w - 20; x += 128) for (let k = 0; k < 4; k++) {
      roundRect(c, x - 9 + k * 4.6, top - 1, 4.4, s.h + 2, 2);
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xdce4f8], [0.5, 0x98a8d0], [1, 0x54608c]]);
      c.fill();
      c.strokeStyle = css(0x3a3458, 0.8);
      c.lineWidth = 0.9;
      c.stroke();
    }
  } else if (theme === 'manorBasement') {
    plank([0xb4886c], 0x74505c);
    lip(c, s, 0xecc8a4, thin);
    const band = (x: number): void => {
      roundRect(c, x, top - 1, 9, s.h + 1, 2);
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xc8d8d8], [0.4, 0x6a8088], [1, 0x384858]]);
      c.fill();
      circle(c, x + 4.5, top + s.h * 0.55, 1.8, css(0xe4f0ec));
    };
    for (let x = 60; x < s.w - 16; x += 128) band(x);
  } else if (theme === 'manorKitchen') {
    // A shelf with a paper lace edge.
    hem(c, s, 24, 11, [0xfff4e8, 0xf0a8a4]);
    plank([0xc85c64], 0x8a3448);
    lip(c, s, 0xffe4d4, thin);
  } else if (theme === 'manorBallroom') {
    // The edge of a stage, with a velvet valance.
    hem(c, s, 16, 12, [0xb83c78, 0x8a3270]);
    plank([0xe8d0e4], 0x6a3a6c);
    lip(c, s, 0xfff0fa, thin);
    c.fillStyle = css(0xa86c84);
    c.fillRect(s.x0 + 1, top + s.h - 5, wide(s) - 2, 3.4);
  } else if (theme === 'manorLobby') {
    // Walnut with a red carpet laid over it.
    hem(c, s, 32, 8, [0xe8b49c, 0xd89c8c]);
    body(c, s, 0x7a2c48, 4, () => {
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xec7884], [0.4, 0xbc3f58], [1, 0x7a2c48]]);
      c.fillRect(s.x0, top, wide(s), s.h);
      c.fillStyle = css(0xf4c4b0, 0.8);
      for (let x = 16; x < s.w; x += 32) {
        path(c, [[x, top + s.h * 0.44], [x + 6, top + s.h * 0.66], [x, top + s.h * 0.88], [x - 6, top + s.h * 0.66]]);
        c.fill();
      }
    });
    lip(c, s, 0xffc4bc, thin);
  } else {
    // A stone balcony on small brackets.
    c.fillStyle = css(0x6c6898);
    for (let x = 40; x < s.w - 10; x += 64) {
      path(c, [[x - 10, top + s.h - 3], [x + 10, top + s.h - 3], [x + 5, top + s.h + 9], [x - 5, top + s.h + 9]]);
      c.fill();
    }
    body(c, s, 0x5a5488, 4, () => {
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xe8e0f0], [0.4, 0xb4aace], [1, 0x6a6498]]);
      c.fillRect(s.x0, top, wide(s), s.h);
      c.fillStyle = css(0x4a4478, 0.6);
      for (let x = 64; x < s.w; x += 128) c.fillRect(x - 1, top + 4, 2, s.h);
    });
    lip(c, s, 0xe8e0f4, thin);
  }
}

/** Chunky pieces of furniture and stores, the main steps of each room. */
function block(c: C, theme: ManorTheme, s: Span): void {
  const top = PAD.top;
  const r = 5;
  if (theme === 'manorLobby') {
    // Books laid flat, with their pages showing.
    body(c, s, 0x3a4474, r, () => {
      const rows = Math.max(1, Math.round(s.h / 20));
      const high = s.h / rows;
      for (let k = 0; k < rows; k++) {
        const y = top + k * high;
        const tone = [0x3f64a8, 0xb04658, 0x2f8480][k % 3];
        c.fillStyle = gradient(c, 0, y, 0, y + high, [[0, mix(tone, WHITE, 0.3)], [0.4, tone], [1, mix(tone, DEEP, 0.4)]]);
        c.fillRect(s.x0, y, wide(s), high);
        for (let x = 0; x < s.w; x += 128) {
          c.fillStyle = css(0xf4e4d4);
          c.fillRect(x + 86, y + high * 0.26, 38, high * 0.5);
          c.fillStyle = css(0xb89a94);
          for (let q = 0; q < 3; q++) c.fillRect(x + 86, y + high * (0.36 + q * 0.13), 38, 0.9);
          c.fillStyle = css(0xe8c4a8, 0.9);
          c.fillRect(x + 10, y + 1, 4, high);
          c.fillRect(x + 66, y + 1, 4, high);
          c.fillStyle = css(DEEP, 0.4);
          c.fillRect(x + 126, y, 2, high);
        }
      }
    });
    lip(c, s, 0xc4d4f4, Math.min(5.5, s.h * 0.3));
  } else if (theme === 'manorClock') {
    // A tray of wheels with a glass front.
    body(c, s, 0x7a4c48, r, () => {
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xe0a880], [0.4, 0xb87c5c], [1, 0x7a4c50]]);
      c.fillRect(s.x0, top, wide(s), s.h);
      const mid = top + s.h * 0.58;
      const q = Math.min(11, s.h * 0.28);
      for (let x = 16; x < s.w - 6; x += 32) {
        circle(c, x, mid, q + 1.4, css(0x4f3044));
        for (let k = 0; k < 8; k++) circle(c, x + Math.cos(k * 0.785) * q * 0.86, mid + Math.sin(k * 0.785) * q * 0.86, q * 0.22, css((x / 32) % 2 < 1 ? 0x7cd0c4 : 0xf0c4a0));
        circle(c, x, mid, q * 0.72, css((x / 32) % 2 < 1 ? 0x4aa49c : 0xd8a07c));
        circle(c, x, mid, q * 0.26, css(0x4f3044));
      }
    });
    lip(c, s, 0xf4d0b0, Math.min(5.5, s.h * 0.3));
  } else if (theme === 'manorAttic') {
    // Trunks and suitcases side by side.
    body(c, s, 0x3f3a5c, r, () => {
      for (let x = 0; x < s.w; x += 64) {
        const tone = [0x5a74a8, 0xa85c54, 0x5a8a78, 0x8a6494][(x / 64) % 4];
        c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, mix(tone, WHITE, 0.34)], [0.4, tone], [1, mix(tone, DEEP, 0.46)]]);
        c.fillRect(x, top, 64, s.h);
        c.fillStyle = css(0xf0c8a4, 0.95);
        c.fillRect(x + 12, top + 3, 5, s.h);
        c.fillRect(x + 47, top + 3, 5, s.h);
        roundRect(c, x + 26, top + s.h * 0.42, 12, Math.min(9, s.h * 0.4), 2);
        c.fillStyle = css(0xf8e0c4);
        c.fill();
        c.fillStyle = css(DEEP, 0.5);
        c.fillRect(x - 1, top, 2.4, s.h);
      }
    });
    lip(c, s, 0xe4e8fc, Math.min(5.5, s.h * 0.3));
  } else if (theme === 'manorBasement') {
    // Crates of slats with apples peeping out.
    body(c, s, 0x6a4450, r, () => {
      c.fillStyle = css(0x4a2c3c);
      c.fillRect(s.x0, top, wide(s), s.h);
      for (let x = 8; x < s.w; x += 16) circle(c, x, top + s.h * 0.5, 7, css([0xb8485c, 0x6aa85c, 0xc8606c][(x / 8) % 3 | 0]));
      const rows = Math.max(2, Math.round(s.h / 11));
      for (let k = 0; k < rows; k++) {
        const y = top + (k * s.h) / rows;
        const tone = k % 2 ? 0xc8966c : 0xd8a67c;
        c.fillStyle = gradient(c, 0, y, 0, y + s.h / rows, [[0, mix(tone, WHITE, 0.3)], [0.4, tone], [1, mix(tone, DEEP, 0.36)]]);
        c.fillRect(s.x0, y, wide(s), s.h / rows - 3);
      }
      for (let x = 0; x < s.w; x += 64) {
        c.fillStyle = css(0xb07c5c);
        c.fillRect(x - 6, top, 12, s.h);
        c.fillStyle = css(0x4a2c3c, 0.8);
        c.fillRect(x - 0.8, top, 1.8, s.h);
        for (const d of [-3.4, 3.4]) circle(c, x + d, top + s.h * 0.4, 1.3, css(0x4a2c3c));
      }
    });
    lip(c, s, 0xf4d4ac, Math.min(5.5, s.h * 0.3));
  } else if (theme === 'manorKitchen') {
    // A long sponge cake with icing that drips.
    body(c, s, 0x9a4c58, 7, () => {
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xe8b494], [1, 0xa86860]]);
      c.fillRect(s.x0, top, wide(s), s.h);
      for (const t of [0.55, 0.8]) {
        c.fillStyle = css(0xc84860);
        c.fillRect(s.x0, top + s.h * t, wide(s), Math.max(2.4, s.h * 0.08));
        c.fillStyle = css(0xffeee4);
        c.fillRect(s.x0, top + s.h * t - 2, wide(s), 2);
      }
      const step = PERIOD / 20;
      for (let k = -1; k * step < s.w + step; k++) {
        const deep = s.h * [0.3, 0.52, 0.36, 0.6, 0.42][(((k * 2) % 5) + 5) % 5];
        roundRect(c, k * step, top - 4, step + 0.6, deep + 4, step * 0.46);
        c.fillStyle = gradient(c, 0, top, 0, top + deep, [[0, 0xffffff], [0.6, 0xffe4e4], [1, 0xf0b4bc]]);
        c.fill();
      }
      c.fillStyle = css(0xffeaea);
      c.fillRect(s.x0, top, wide(s), s.h * 0.2);
      for (let x = 13, k = 0; x < s.w - 6; x += 25.6, k++) {
        c.save();
        c.translate(x, top + s.h * 0.24);
        c.rotate(k * 1.3);
        c.fillStyle = css([0xd04866, 0x4aa49c, 0x8a62b8][k % 3]);
        c.fillRect(-3, -1.1, 6, 2.2);
        c.restore();
      }
    });
    lip(c, s, 0xffe8ec, Math.min(4.6, s.h * 0.24));
  } else if (theme === 'manorBallroom') {
    // A buttoned velvet seat on a carved frame.
    body(c, s, 0x5a2458, 8, () => {
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xe87cac], [0.35, 0xb0447c], [1, 0x6a2c60]]);
      c.fillRect(s.x0, top, wide(s), s.h);
      c.strokeStyle = css(0x5a2050, 0.5);
      c.lineWidth = 1.6;
      const step = PERIOD / 16;
      c.beginPath();
      for (let k = -2; k * step < s.w + step; k++) {
        c.moveTo(k * step, top + 5);
        c.quadraticCurveTo(k * step + step * 0.6, top + s.h * 0.3, k * step + step * 0.5, top + s.h * 0.5);
        c.quadraticCurveTo(k * step + step * 0.4, top + s.h * 0.7, k * step + step, top + s.h - 6);
      }
      c.stroke();
      for (let k = 0; (k + 0.5) * step < s.w; k++) {
        circle(c, (k + 0.5) * step, top + s.h * 0.5, 2.8, css(0x7a2c64));
        circle(c, (k + 0.5) * step + 0.7, top + s.h * 0.5 - 0.9, 1.4, css(0xffc4dc));
      }
      c.fillStyle = gradient(c, 0, top + s.h - 7, 0, top + s.h, [[0, 0xe8c4c8], [1, 0x94607c]]);
      c.fillRect(s.x0, top + s.h - 7, wide(s), 7);
    });
    lip(c, s, 0xffc0dc, Math.min(5.5, s.h * 0.3));
  } else {
    // Slates in rows under a lead ridge.
    body(c, s, 0x3a4470, r, () => {
      c.fillStyle = css(0x2c305c);
      c.fillRect(s.x0, top, wide(s), s.h);
      const step = PERIOD / 20;
      const rows = Math.max(1, Math.round((s.h - 5) / 13));
      const high = (s.h - 5) / rows;
      for (let row = rows - 1; row >= 0; row--) for (let k = -1; k * step < s.w + step; k++) {
        const x = k * step + (row % 2) * step * 0.5;
        const tone = [0x6a7cb4, 0x5a6ca4, 0x7a84bc, 0x6474a0][(((k * 3 + row * 5) % 4) + 4) % 4];
        const y = top + 4 + row * high;
        c.beginPath();
        c.moveTo(x + 0.7, y - 5);
        c.lineTo(x + step - 0.7, y - 5);
        c.lineTo(x + step - 0.7, y + high * 0.5);
        c.quadraticCurveTo(x + step * 0.5, y + high * 1.4, x + 0.7, y + high * 0.5);
        c.closePath();
        c.fillStyle = gradient(c, x, y, x + step, y, [[0, mix(tone, DEEP, 0.3)], [0.7, tone], [1, mix(tone, WHITE, 0.3)]]);
        c.fill();
        c.strokeStyle = css(0x262a54, 0.8);
        c.lineWidth = 1.3;
        c.stroke();
      }
    });
    lip(c, s, 0xccd4f0, Math.min(6, s.h * 0.3));
  }
}

const STONE: Record<ManorTheme, { tones: readonly number[]; deep: number; top: number; line: number }> = {
  manorLobby: { tones: [0xc8a4a0, 0xb8949c, 0xd0b0a8], deep: 0x4a3050, top: 0xf8e4d8, line: 0x7a5468 },
  manorClock: { tones: [0x8ca8b4, 0x7c9cac, 0x9ab4b8], deep: 0x243c58, top: 0xdcf0ec, line: 0x44667c },
  manorAttic: { tones: [0xb47460, 0xa86858, 0xc08468], deep: 0x44283c, top: 0xf4d0b4, line: 0x7a4448 },
  manorBasement: { tones: [0x8caaa2, 0x7f9c98, 0x9cb4a4], deep: 0x24404a, top: 0xd8ecd8, line: 0x4a6a6c },
  manorKitchen: { tones: [0x7ab4ac, 0x8cc0b4, 0x6aa8a4], deep: 0x2c5a68, top: 0xfff4e8, line: 0x44808a },
  manorBallroom: { tones: [0xe8dcec, 0xdcccE4, 0xf0e4f0], deep: 0x6a4a7c, top: 0xffffff, line: 0x8a6a94 },
  manorOutside: { tones: [0x9a92b8, 0x8a86b0, 0xa89cb4], deep: 0x302c58, top: 0xe4dcf0, line: 0x5a5488 },
};

export function paintManorTerrain(c: C, theme: ManorTheme, look: PlatformLook, w: number, h: number, first: boolean, last: boolean): void {
  const s: Span = { w, h, first, last, x0: first ? 1 : -24, x1: last ? w - 1 : w + 24 };
  c.save();
  if (look.style === 'ground') ground(c, theme, s);
  else if (look.style === 'slab') slab(c, theme, s);
  else if (look.style === 'block') block(c, theme, s);
  else {
    const q = STONE[theme];
    body(c, s, q.line, 6, () => {
      if (theme === 'manorBallroom') {
        // Marble with soft veins.
        c.fillStyle = gradient(c, 0, PAD.top, 0, PAD.top + s.h, [[0, 0xffffff], [0.5, 0xe4d8ec], [1, 0xa890b8]]);
        c.fillRect(s.x0, PAD.top, wide(s), s.h);
        along(s.w, 9, 61, 40, s.last, (x, a, b) => {
          c.strokeStyle = css(b > 0.5 ? 0xb090c0 : 0xd0a8bc, 0.55);
          c.lineWidth = 1 + b * 1.4;
          c.beginPath();
          c.moveTo(x - 26, PAD.top + a * s.h);
          c.bezierCurveTo(x - 6, PAD.top + a * s.h + 12, x + 4, PAD.top + a * s.h - 12, x + 30, PAD.top + a * s.h + 8);
          c.stroke();
        });
        c.fillStyle = css(0x8a6a9c, 0.6);
        for (let x = 0; x < s.w; x += 128) c.fillRect(x - 0.8, PAD.top, 1.8, s.h);
      } else coursed(c, s, PAD.top + 4, PAD.top + s.h + 4, q.tones, q.deep, 10, Math.max(12, Math.min(24, s.h / Math.max(1, Math.round(s.h / 20)))));
    });
    lip(c, s, q.top, Math.min(7, s.h * 0.28));
  }
  c.restore();
  grain(c, w, h + PAD.top, look.style === 'ground' ? 0.09 : 0.06);
}

const CRUMB: Record<ManorTheme, { wood: number; dark: number; patch: number; tie: number }> = {
  manorLobby: { wood: 0xd8947c, dark: 0x4a2840, patch: 0x5a80c0, tie: CREAM },
  manorClock: { wood: 0xe0a884, dark: 0x3a3050, patch: TEAL, tie: 0xb8e4dc },
  manorAttic: { wood: 0xdca884, dark: 0x4a2c40, patch: 0x7a90c4, tie: 0xdce4f8 },
  manorBasement: { wood: 0xd4a480, dark: 0x3f2c44, patch: 0x6aa48c, tie: 0xe4d4b8 },
  manorKitchen: { wood: 0xe8b890, dark: 0x6a3048, patch: 0xfff0e8, tie: ROSE },
  manorBallroom: { wood: 0xe4bcd4, dark: 0x4a2458, patch: PLUM, tie: 0xffe4f0 },
  manorOutside: { wood: 0xb0a8d0, dark: 0x302c58, patch: 0x5a9484, tie: 0xe4dcf0 },
};

/** The crumbling pieces: ginger biscuits in the kitchen, loose old boards everywhere else. */
export function paintManorCrumble(c: C, theme: ManorTheme, w: number, h: number, cracked: boolean): void {
  const { wood, dark, patch, tie } = CRUMB[theme];
  const biscuit = theme === 'manorKitchen';
  const n = Math.max(2, Math.round(w / 34));
  const step = (w - 4) / n;
  for (let i = 0; i < n * 2; i++) circle(c, 10 + ((i * 43) % Math.max(1, w - 20)), h + 2 + (i % 3) * 2.4, 1.5 + (i % 2) * 0.8, css(mix(wood, dark, 0.3)));
  c.strokeStyle = css(tie);
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(4, h * 0.55);
  for (let i = 1; i <= n; i++) c.quadraticCurveTo(2 + (i - 0.5) * step, h * (i % 2 ? 1.1 : 0.4), Math.min(w - 4, 2 + i * step), h * 0.55);
  c.stroke();
  for (let i = 0; i < n; i++) {
    const gap = cracked ? 2.6 : 1.2;
    const half = (step - gap * 2) / 2;
    const tall = (h - 5) / 2;
    const tone = [wood, mix(wood, dark, 0.12), mix(wood, WHITE, 0.16)][i % 3];
    c.save();
    c.translate(2 + i * step + gap + half, 2 + (cracked ? ((i * 3) % 4) * 0.9 : 0) + tall);
    c.rotate((cracked ? 0.065 : 0.015) * (i % 2 ? 1 : -1));
    if (biscuit) roundRect(c, -half, -tall, half * 2, tall * 2, 6);
    else path(c, [[-half + 1, -tall], [half - 1, -tall], [half, -tall * 0.4], [half - 3, 0], [half, tall * 0.5], [half - 2, tall], [-half + 3, tall], [-half, tall * 0.3], [-half + 3, -tall * 0.1], [-half, -tall * 0.6]]);
    c.fillStyle = gradient(c, 0, -tall, 0, tall, [[0, mix(tone, WHITE, 0.6)], [0.4, tone], [1, mix(tone, dark, 0.42)]]);
    c.fill();
    c.strokeStyle = css(dark);
    c.lineWidth = 2.4;
    c.lineJoin = 'round';
    c.stroke();
    c.fillStyle = css(WHITE, 0.75);
    c.fillRect(-half + 4, -tall + 1.4, half * 2 - 8, 1.8);
    if (biscuit) for (const [dx, dy] of [[-0.5, 0.1], [0, -0.2], [0.5, 0.1], [-0.2, 0.5], [0.3, 0.55]]) circle(c, dx * half, dy * tall, 1.4, css(mix(wood, dark, 0.6)));
    else if (i % 2 === 0) {
      c.save();
      c.rotate(i % 4 ? 0.2 : -0.18);
      roundRect(c, -8, -tall * 0.55, 16, tall * 1.3, 1.5);
      c.fillStyle = css(patch);
      c.fill();
      c.lineWidth = 1.4;
      c.stroke();
      c.restore();
    }
    c.lineWidth = cracked ? 2.3 : 1.3;
    c.strokeStyle = css(dark, cracked ? 1 : 0.7);
    c.beginPath();
    const at = i % 2 ? half * 0.2 : -half * 0.62;
    c.moveTo(at, -tall);
    c.lineTo(at + 3, -tall * 0.3);
    c.lineTo(at - 1.4, tall * 0.1);
    c.lineTo(at + 2.6, cracked ? tall : tall * 0.5);
    c.stroke();
    c.restore();
  }
}
