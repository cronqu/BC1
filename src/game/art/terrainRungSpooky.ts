/**
 * Ground and platforms of the Ladder world (timber, scaffold planks, roof tiles, stone and awnings) and of the
 * Scary world (mossy earth, old floorboards, wall tops and root bridges). See terrain.ts for the rules: the walking
 * line is at PAD.top, the top edge is always the brightest line, and details join from chunk to chunk.
 */
import { circle, css, ellipse, gradient, grain, path, roundRect, type C } from './canvas';
import { BREEZE, NAVY } from './rungScenery';
import { BARK, GLOWCAP, glowCap, MOSS, web } from './spookyScenery';
import { edge, mix } from './style';
import { along, PAD, type PlatformLook } from './terrain';

const WHITE = 0xffffff;
const DEEP = 0x0e1038;
const PERIOD = 512;
const HONEY = 0xd89a68;

interface Span { w: number; h: number; x0: number; x1: number; last: boolean }

/** A bright, even edge to land on. */
function lip(c: C, s: Span, colour: number, high: number, r = 3): void {
  roundRect(c, s.x0, PAD.top, s.x1 - s.x0, high, r);
  c.fillStyle = gradient(c, 0, PAD.top, 0, PAD.top + high, [[0, mix(colour, WHITE, 0.7)], [0.45, mix(colour, WHITE, 0.3)], [1, colour]]);
  c.fill();
  c.fillStyle = css(DEEP, 0.42);
  c.fillRect(s.x0 + 1, PAD.top + high, s.x1 - s.x0 - 2, 2.4);
}

function ends(c: C, s: Span, first: boolean, glow: number): void {
  if (first) {
    c.fillStyle = gradient(c, 0, 0, 20, 0, [[0, DEEP, 0.4], [1, DEEP, 0]]);
    c.fillRect(0, PAD.top, 20, s.h);
  }
  if (s.last) {
    c.fillStyle = gradient(c, s.w - 14, 0, s.w, 0, [[0, glow, 0], [1, glow, 0.32]]);
    c.fillRect(s.w - 14, PAD.top, 14, s.h);
  }
}

function rim(c: C, s: Span, colour: number, r: number): void {
  roundRect(c, s.x0, PAD.top, s.x1 - s.x0, s.h - 1, r);
  c.strokeStyle = css(edge(colour, 0.72));
  c.lineWidth = 2;
  c.stroke();
}

/** Courses of cut stone, cooler and deeper as they go down. */
function courses(c: C, s: Span, y0: number, y1: number, colour: number, deep: number): void {
  c.fillStyle = css(mix(colour, deep, 0.66));
  c.fillRect(s.x0, y0, s.x1 - s.x0, y1 - y0);
  for (let row = 0, y = y0; y < y1; row++, y += 25.6) {
    for (let px = (row % 2) * 25.6 - 51.2; px < s.w + 51.2; px += 51.2) {
      const tone = (Math.round((px + PERIOD) / 25.6) % 20) * 7 + row * 5;
      const body = mix(mix(colour, tone % 5 === 1 ? 0xc89a88 : tone % 5 === 2 ? 0x6f8fb0 : colour, 0.4), deep, Math.min(0.62, row * 0.13));
      roundRect(c, px + 1.2, y + 1.2, 48.8, 23.2, 4);
      c.fillStyle = gradient(c, 0, y, 0, y + 25, [[0, mix(body, WHITE, 0.24)], [0.3, body], [1, mix(body, deep, 0.42)]]);
      c.fill();
    }
  }
}

function rungGround(c: C, s: Span): void {
  const top = PAD.top;
  const foot = top + s.h;
  // Stone footing below the boardwalk.
  courses(c, s, top + 32, foot, 0x9aa8b4, 0x2c3458);
  if (s.h > 90) along(s.w, 5, 47, 16, s.last, (px, a, b) => {
    // Small ferns that found a crack.
    const y = top + 60 + a * Math.min(90, s.h - 80);
    for (let k = -3; k <= 3; k++) {
      c.strokeStyle = css(k % 2 ? 0x3f8a68 : 0x6cb070, 0.95);
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px, y);
      c.quadraticCurveTo(px + k * 3, y - 6 - b * 4, px + k * 5, y + Math.abs(k) * 1.6 - 3);
      c.stroke();
    }
  });
  // The dark under the deck, the beam along it, and the ends of the joists.
  c.fillStyle = css(0x3a2c48);
  c.fillRect(s.x0, top + 12, s.x1 - s.x0, 22);
  c.fillStyle = gradient(c, 0, top + 34, 0, top + 58, [[0, DEEP, 0.5], [1, DEEP, 0]]);
  c.fillRect(s.x0, top + 34, s.x1 - s.x0, 24);
  roundRect(c, s.x0, top + 24, s.x1 - s.x0, 10, 1);
  c.fillStyle = gradient(c, 0, top + 24, 0, top + 34, [[0, 0xb88468], [1, 0x6c4650]]);
  c.fill();
  for (let px = 16; px < s.w; px += 64) {
    if (s.last && px + 16 > s.w) continue;
    roundRect(c, px, top + 11, 16, 15, 2);
    c.fillStyle = gradient(c, px, 0, px + 16, 0, [[0, 0x7a5258], [1, 0xc48c6c]]);
    c.fill();
    c.strokeStyle = css(0x3a2840);
    c.lineWidth = 1.4;
    c.stroke();
    c.strokeStyle = css(0x5a3a48, 0.7);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(px + 8, top + 19, 4, 0, Math.PI * 2);
    c.moveTo(px + 9.6, top + 19);
    c.arc(px + 8, top + 19, 1.6, 0, Math.PI * 2);
    c.stroke();
    // An iron plate and two bolts where the beam is joined.
    if (Math.round((px - 16) / 64) % 4 !== 2) continue;
    roundRect(c, px - 9, top + 25, 34, 8, 2);
    c.fillStyle = css(0x2f6a80);
    c.fill();
    for (const bx of [px - 4, px + 20]) circle(c, bx, top + 29, 1.6, css(0xbfe0e0));
  }
  boards(c, s, top, 13, 32);
}

/** Boards seen from the front edge, each a little different. */
function boards(c: C, s: Span, y: number, high: number, step: number): void {
  for (let px = -step; px < s.w + step; px += step) {
    const k = Math.round((px + PERIOD) / step);
    const tone = [HONEY, 0xe4ac7c, 0xcc8c60, 0xe8b488, 0xd49468][(k * 3) % 5];
    c.fillStyle = gradient(c, 0, y, 0, y + high, [[0, mix(tone, WHITE, 0.62)], [0.28, mix(tone, WHITE, 0.16)], [0.6, tone], [1, mix(tone, 0x5a2c44, 0.5)]]);
    c.fillRect(px, y, step, high);
    c.fillStyle = css(0x4a2c40, 0.75);
    c.fillRect(px - 0.8, y + 2.4, 1.8, high - 2.4);
    circle(c, px + step * 0.2, y + high * 0.62, 1.3, css(0x4a2c40, 0.75));
    circle(c, px + step * 0.8, y + high * 0.62, 1.3, css(0x4a2c40, 0.75));
  }
  c.fillStyle = css(0xfff2dc);
  c.fillRect(s.x0, y, s.x1 - s.x0, 2.6);
}

/** A platform of scaffold planks: two long boards, painted ends, and rope lashings. */
function scaffold(c: C, s: Span, first: boolean): void {
  const top = PAD.top;
  c.save();
  roundRect(c, s.x0, top, s.x1 - s.x0, s.h - 1, 5);
  c.clip();
  const rows = Math.max(1, Math.round(s.h / 15));
  const high = s.h / rows;
  for (let row = 0; row < rows; row++) {
    const y = top + row * high;
    const tone = row % 2 ? 0xc4885e : HONEY;
    c.fillStyle = gradient(c, 0, y, 0, y + high, [[0, mix(tone, WHITE, row ? 0.24 : 0.4)], [0.4, tone], [1, mix(tone, 0x5a2c44, 0.45)]]);
    c.fillRect(s.x0, y, s.x1 - s.x0, high);
    // Long grain, and the joints between boards.
    along(s.w, 22, 31 + row * 7, 40, s.last, (px, a, b) => {
      c.strokeStyle = css(0x6a3c4c, 0.32);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(px - 16 - b * 20, y + high * (0.25 + a * 0.6));
      c.quadraticCurveTo(px, y + high * (0.2 + a * 0.6), px + 16 + b * 20, y + high * (0.26 + a * 0.6));
      c.stroke();
    });
    c.fillStyle = css(0x4a2c40, 0.7);
    for (let px = (row % 2) * 128 + 64; px < s.w; px += 256) if (!s.last || px < s.w - 20) c.fillRect(px - 1, y, 2, high);
    if (row) c.fillRect(s.x0, y - 0.8, s.x1 - s.x0, 1.8);
  }
  ends(c, s, first, 0xffe8c0);
  c.restore();
  lip(c, s, 0xf0c090, Math.min(5.5, s.h * 0.3));
  // Teal paint on the ends, as on real scaffold boards.
  const band = (x: number): void => {
    roundRect(c, x, top + 1, 11, s.h - 3, 2);
    c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0x6cd0c4], [0.4, 0x238a88], [1, 0x1a5468]]);
    c.fill();
  };
  if (first) band(3);
  if (s.last) band(s.w - 14);
  // Pale rope wound round the plank, knotted below it.
  for (let px = 128; px < s.w - 20; px += 128) {
    for (let k = 0; k < 4; k++) {
      roundRect(c, px - 9 + k * 4.6, top - 1, 4.4, s.h + 2, 2);
      c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, 0xfff2de], [0.5, 0xe0c0a4], [1, 0x8a6468]]);
      c.fill();
      c.strokeStyle = css(0x5a3a48, 0.8);
      c.lineWidth = 0.9;
      c.stroke();
    }
    c.strokeStyle = css(0xc8a48c);
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(px - 2, top + s.h);
    c.quadraticCurveTo(px - 7, top + s.h + 6, px - 5, top + s.h + 12);
    c.moveTo(px + 3, top + s.h);
    c.quadraticCurveTo(px + 6, top + s.h + 5, px + 3, top + s.h + 9);
    c.stroke();
  }
  rim(c, s, HONEY, 5);
}

/** A run of roof: round terracotta tiles in rows under a pale ridge that is flat to walk on. */
function roofTiles(c: C, s: Span, first: boolean): void {
  const top = PAD.top;
  c.save();
  roundRect(c, s.x0, top, s.x1 - s.x0, s.h - 1, 5);
  c.clip();
  c.fillStyle = css(0x6a3444);
  c.fillRect(s.x0, top, s.x1 - s.x0, s.h);
  const step = PERIOD / 20;
  const rows = Math.max(1, Math.round((s.h - 6) / 13));
  const high = (s.h - 6) / rows;
  // Lower rows first, so each row laps over the one below.
  for (let row = rows - 1; row >= 0; row--) {
    for (let k = -1; k * step < s.w + step; k++) {
      const px = k * step + (row % 2) * step * 0.5;
      const at = (Math.round((px + PERIOD) / (step / 2)) * 7 + row * 5) % 9;
      const tone = at === 2 ? 0xb8545a : at === 5 ? 0xdc8464 : at === 7 ? 0xb86a5c : 0xca6a50;
      const y = top + 5 + row * high;
      c.beginPath();
      c.moveTo(px + 0.7, y - 5);
      c.lineTo(px + step - 0.7, y - 5);
      c.lineTo(px + step - 0.7, y + high * 0.42);
      c.quadraticCurveTo(px + step - 1.4, y + high + 1.6, px + step / 2, y + high + 1.6);
      c.quadraticCurveTo(px + 1.4, y + high + 1.6, px + 0.7, y + high * 0.42);
      c.closePath();
      c.fillStyle = gradient(c, px, 0, px + step, 0, [[0, mix(tone, 0x5a2c50, 0.45)], [0.55, tone], [0.8, mix(tone, 0xffd8b8, 0.42)], [1, mix(tone, 0x5a2c50, 0.12)]]);
      c.fill();
      c.strokeStyle = css(0x5a2840, 0.8);
      c.lineWidth = 1.3;
      c.stroke();
    }
  }
  c.fillStyle = gradient(c, 0, top + s.h * 0.55, 0, top + s.h, [[0, DEEP, 0], [1, DEEP, 0.34]]);
  c.fillRect(s.x0, top, s.x1 - s.x0, s.h);
  ends(c, s, first, 0xffd8b0);
  c.restore();
  // Ridge tiles.
  lip(c, s, 0xf0a888, Math.min(8, s.h * 0.34));
  c.fillStyle = css(0x7a3a48, 0.75);
  for (let px = step * 2; px < s.w - 4; px += step * 2) c.fillRect(px - 0.8, top + 1.6, 1.6, Math.min(8, s.h * 0.34) - 1.6);
  rim(c, s, 0xca6a50, 5);
}

/** A striped shop awning: a firm pale pole to land on, and cloth with a scalloped hem. */
function shopAwning(c: C, s: Span, first: boolean): void {
  const top = PAD.top;
  const step = PERIOD / 16;
  const hem = top + s.h - 1;
  const n = Math.max(1, Math.round((s.x1 - s.x0) / step));
  const wide = first && s.last ? (s.x1 - s.x0) / n : step;
  const from = first ? s.x0 : 0;
  for (let k = first ? 0 : -1; from + k * wide < s.w - 2; k++) {
    const x = from + k * wide;
    const right = s.last ? Math.min(s.w - 1, x + wide) : x + wide;
    const colour = k % 2 ? 0xfaeedc : BREEZE[0];
    c.beginPath();
    c.moveTo(x, top + 3);
    c.lineTo(right, top + 3);
    c.lineTo(right, hem);
    c.quadraticCurveTo(right - 1, hem + 9, (x + right) / 2, hem + 9);
    c.quadraticCurveTo(x + 1, hem + 9, x, hem);
    c.closePath();
    c.fillStyle = gradient(c, 0, top, 0, hem + 9, [[0, mix(colour, NAVY, 0.34)], [0.35, colour], [0.72, mix(colour, WHITE, 0.16)], [0.8, mix(colour, NAVY, 0.22)], [1, mix(colour, NAVY, 0.08)]]);
    c.fill();
    c.strokeStyle = css(edge(colour, 0.6), 0.85);
    c.lineWidth = 1.4;
    c.stroke();
  }
  lip(c, s, 0xf0c090, 5.5, 2.7);
  roundRect(c, s.x0, top, s.x1 - s.x0, 5.5, 2.7);
  c.strokeStyle = css(0x5a3a48, 0.85);
  c.lineWidth = 1.5;
  c.stroke();
}

function rungStone(c: C, s: Span, first: boolean): void {
  c.save();
  roundRect(c, s.x0, PAD.top, s.x1 - s.x0, s.h - 1, 6);
  c.clip();
  courses(c, s, PAD.top + 6, PAD.top + s.h + 4, 0x9aa8b4, 0x35406a);
  c.fillStyle = gradient(c, 0, PAD.top + s.h * 0.55, 0, PAD.top + s.h, [[0, DEEP, 0], [1, DEEP, 0.38]]);
  c.fillRect(s.x0, PAD.top, s.x1 - s.x0, s.h);
  ends(c, s, first, 0xffe8c0);
  c.restore();
  lip(c, s, 0xd8dcd4, Math.min(8, s.h * 0.25));
  c.fillStyle = css(0x5a6480, 0.6);
  for (let px = 51.2; px < s.w - 4; px += 102.4) c.fillRect(px - 0.8, PAD.top + 1.6, 1.6, 6);
  rim(c, s, 0x8a98ac, 6);
}

// ----- The Scary world -----

const SOIL = 0x6a4a72;
const BLUESTONE = 0x8488bc;

/** Soft cushions of moss with a bright, flat top. deep is how far they hang down. */
function mossCap(c: C, s: Span, deep: number, count: number, seed: number): void {
  const top = PAD.top;
  c.fillStyle = gradient(c, 0, top + deep * 0.7, 0, top + deep * 2.4, [[0, DEEP, 0.55], [1, DEEP, 0]]);
  c.fillRect(s.x0, top + deep * 0.7, s.x1 - s.x0, deep * 1.7);
  c.fillStyle = css(MOSS[1]);
  c.fillRect(s.x0, top, s.x1 - s.x0, deep * 0.75);
  for (const [k, tone, drop, r] of [[0, MOSS[0], 0.96, 0.62], [1, MOSS[1], 0.72, 0.58], [2, 0x48946c, 0.44, 0.48], [3, MOSS[2], 0.24, 0.36]] as const) {
    c.fillStyle = css(tone);
    c.beginPath();
    along(s.w, count, seed + k * 6, deep, s.last, (px, a, b) => {
      const q = deep * r * (0.7 + a * 0.6);
      const y = top + deep * drop * (0.6 + b * 0.6);
      c.moveTo(px + q, y);
      c.ellipse(px, y, q * 1.25, q, 0, 0, Math.PI * 2);
    });
    c.save();
    const cut = new Path2D();
    cut.rect(s.x0, top, s.x1 - s.x0, deep * 3);
    c.clip(cut);
    c.fill();
    c.restore();
  }
  // Light caught on the cushions.
  along(s.w, Math.round(count * 1.6), seed + 31, 5, s.last, (px, a, b) => ellipse(c, px, top + 3.4 + a * deep * 0.5, 3.4 + b * 2.6, 1.5, css(0xa4dc90, 0.85)));
  c.fillStyle = gradient(c, 0, top, 0, top + 4.4, [[0, 0xf0ffd8], [0.5, 0xc0ec98], [1, 0x8ccc80]]);
  roundRect(c, s.x0, top, s.x1 - s.x0, 4, 2);
  c.fill();
}

function spookyGround(c: C, s: Span, first: boolean): void {
  const top = PAD.top;
  c.save();
  roundRect(c, s.x0, top, s.x1 - s.x0, s.h - 1, Math.min(10, s.h / 2));
  c.fillStyle = gradient(c, 0, top, 0, top + Math.max(60, Math.min(s.h, 150)), [[0, mix(SOIL, WHITE, 0.08)], [0.3, SOIL], [0.62, 0x43305c], [1, 0x231c48]]);
  c.fill();
  c.clip();
  const depth = Math.max(10, Math.min(s.h - 26, 150));
  // Bands of darker earth.
  along(s.w, 16, 83, 70, s.last, (px, a, b) => ellipse(c, px, top + 26 + a * depth, 40 + b * 30, 5 + b * 5, css(a > 0.5 ? 0x2c2250 : 0x54395f, 0.5)));
  // Rounded stones with moonlit tops.
  along(s.w, 14, 23, 24, s.last, (px, a, b, d) => {
    const [y, rx, ry] = [top + 34 + a * depth, 7 + b * 13, 5 + b * 8];
    const colour = mix(d > 0.5 ? BLUESTONE : 0x9a78a4, 0x2c2250, a * 0.55);
    ellipse(c, px, y + 2, rx + 2, ry + 2, css(DEEP, 0.4));
    ellipse(c, px, y, rx, ry, gradient(c, px - rx * 0.4, y + ry, px + rx * 0.4, y - ry, [[0, mix(colour, DEEP, 0.45)], [0.6, colour], [1, mix(colour, WHITE, 0.4)]]));
  });
  // Roots curling down from the moss.
  along(s.w, 9, 57, 46, s.last, (px, a, b, d) => {
    const [side, len] = [d > 0.5 ? 1 : -1, 34 + a * Math.min(70, depth * 0.7)];
    for (const [colour, wide, dx] of [[0x2a1e44, 7, 0], [BARK.light, 4, 0.6]] as const) {
      c.strokeStyle = css(colour, dx ? 0.95 : 0.8);
      c.lineWidth = wide * (0.7 + b * 0.5);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px + dx, top + 8);
      c.bezierCurveTo(px + dx + side * 12, top + 10 + len * 0.4, px + dx - side * 14, top + 10 + len * 0.62, px + dx + side * 10, top + 8 + len);
      c.stroke();
    }
    c.strokeStyle = css(BARK.light, 0.85);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(px + side * 15, top + 8 + len, 5, side > 0 ? Math.PI : 0, side > 0 ? Math.PI * 2.4 : Math.PI * -1.4, side < 0);
    c.stroke();
  });
  // Specks that glow in the dark.
  along(s.w, 12, 67, 6, s.last, (px, a, b) => {
    const y = top + 40 + a * depth;
    circle(c, px, y, 5, css(GLOWCAP[b > 0.6 ? 2 : 0], 0.22));
    circle(c, px, y, 1.6 + b, css(mix(GLOWCAP[b > 0.6 ? 2 : 0], WHITE, 0.35), 0.95));
  });
  c.fillStyle = gradient(c, 0, top + s.h * 0.55, 0, top + s.h, [[0, DEEP, 0], [1, DEEP, 0.35]]);
  c.fillRect(s.x0, top, s.x1 - s.x0, s.h);
  ends(c, s, first, 0xb8c4ff);
  c.restore();
  roundRect(c, s.x0, top, s.x1 - s.x0, s.h - 1, Math.min(10, s.h / 2));
  c.strokeStyle = css(edge(SOIL, 0.72));
  c.lineWidth = 2;
  c.stroke();
}

/** Old floorboards laid by somebody who was looking the other way. */
function floorboards(c: C, s: Span, first: boolean): void {
  const top = PAD.top;
  c.save();
  roundRect(c, s.x0, top, s.x1 - s.x0, s.h + 6, 5);
  c.clip();
  c.fillStyle = css(0x2a1e44);
  c.fillRect(s.x0, top + 2, s.x1 - s.x0, s.h - 4);
  // Boards of several widths; the run repeats every chunk.
  const widths = [38, 30, 46, 34, 42, 28, 40, 36, 48, 32, 44, 30, 64];
  let x = 0;
  for (let i = 0; x < s.w; i++) {
    const wide = widths[i % widths.length];
    const right = s.last ? Math.min(s.w - 1, x + wide) : x + wide;
    const tone = [0xb08a9c, 0x9a7c9c, 0xc09a9c, 0xa4829a][(i * 3) % 4];
    const dip = [0, 3, 1, 4, 2][(i * 2) % 5];
    path(c, [[x + 1, top], [right - 1, top], [right - 1.6 - dip * 0.2, top + s.h - 2 + dip], [x + 1.4, top + s.h - 3 + dip * 0.4]]);
    c.fillStyle = gradient(c, 0, top, 0, top + s.h, [[0, mix(tone, WHITE, 0.3)], [0.4, tone], [1, mix(tone, 0x2a1e54, 0.6)]]);
    c.fill();
    c.strokeStyle = css(0x2f2048, 0.95);
    c.lineWidth = 1.6;
    c.stroke();
    // Grain, a knot and a nail or two, never quite in line.
    c.strokeStyle = css(0x4a3258, 0.5);
    c.lineWidth = 1;
    c.beginPath();
    for (const k of [0.36, 0.7]) {
      c.moveTo(x + wide * k, top + 7);
      c.quadraticCurveTo(x + wide * k + 3, top + s.h * 0.5, x + wide * k - 1, top + s.h - 4);
    }
    c.stroke();
    if (s.h > 14) circle(c, x + wide * 0.22 + dip, top + Math.min(12, s.h * 0.5) + dip * 0.6, 1.7, css(0x2f2048));
    if (i % 5 === 3 && s.h > 20) {
      // A patch, sewn on with nails.
      const [px, py] = [x + wide * 0.5, top + s.h * 0.62];
      c.save();
      c.translate(px, py);
      c.rotate(-0.16);
      roundRect(c, -13, -5, 26, 10, 2);
      c.fillStyle = css(0x7ea0ac);
      c.fill();
      c.strokeStyle = css(0x2f2048);
      c.lineWidth = 1.3;
      c.stroke();
      for (const d of [-9, 9]) circle(c, d, 0, 1.3, css(0x2f2048));
      c.restore();
    }
    x += wide;
  }
  ends(c, s, first, 0xc8d0ff);
  c.restore();
  lip(c, s, 0xdcb8c4, Math.min(5.5, s.h * 0.3));
  // Threads of cobweb under it.
  along(s.w, 5, 73, 12, s.last, (px, a, b) => {
    if (px < 14) return;
    const y = top + s.h;
    c.strokeStyle = css(0xd4d8f8, 0.6);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(px - 12, y);
    c.quadraticCurveTo(px, y + 5 + a * 8, px + 12, y);
    c.moveTo(px, y);
    c.lineTo(px + (b - 0.5) * 4, y + 8 + a * 9);
    c.stroke();
  });
}

/** The top of an old wall: round uneven stones under a thin quilt of moss. */
function wallTop(c: C, s: Span, first: boolean): void {
  const top = PAD.top;
  c.save();
  roundRect(c, s.x0, top, s.x1 - s.x0, s.h - 1, 6);
  c.clip();
  c.fillStyle = css(0x37315e);
  c.fillRect(s.x0, top, s.x1 - s.x0, s.h);
  const rows = Math.max(1, Math.round(s.h / 17));
  const high = s.h / rows;
  const widths = [34, 24, 40, 28, 36, 30, 44, 26, 38, 22, 42, 32, 28, 36, 52];
  for (let row = 0; row < rows; row++) {
    for (let i = 0, x = -(row % 3) * 13; x < s.w + 40; i++) {
      const wide = widths[(i + row * 4) % widths.length];
      const colour = [BLUESTONE, 0x747cb0, 0x9a90c0, 0x7a92b8][(i * 3 + row) % 4];
      const y = top + row * high;
      roundRect(c, x + 1.2, y + 1.2, wide - 2.4, high - 2.2, Math.min(7, high * 0.4));
      c.fillStyle = gradient(c, x, y + high, x + wide * 0.4, y, [[0, mix(colour, 0x231c48, 0.5)], [0.6, colour], [1, mix(colour, WHITE, 0.36)]]);
      c.fill();
      x += wide;
    }
  }
  c.fillStyle = gradient(c, 0, top + s.h * 0.5, 0, top + s.h, [[0, DEEP, 0], [1, DEEP, 0.4]]);
  c.fillRect(s.x0, top, s.x1 - s.x0, s.h);
  ends(c, s, first, 0xc8d0ff);
  c.restore();
  rim(c, s, BLUESTONE, 6);
}

/** A bridge of living roots, twisted round each other and tufted with moss. */
function rootBridge(c: C, s: Span): void {
  const top = PAD.top;
  const mid = top + 4 + (s.h - 4) / 2;
  const amp = Math.max(3, (s.h - 14) / 2);
  c.save();
  c.beginPath();
  c.rect(s.x0 - 1, top, s.x1 - s.x0 + 2, s.h + PAD.bottom);
  c.clip();
  roundRect(c, s.x0 + 2, top + 3, s.x1 - s.x0 - 4, s.h - 5, 6);
  c.fillStyle = css(0x241a42);
  c.fill();
  const strand = (phase: number, waves: number, wide: number, dark: number, light: number, from: number, to: number): void => {
    // Only the part of the wave in front is drawn, so the roots seem to wind round each other.
    for (const [colour, w, dy] of [[0x1f1638, wide + 3, 0], [dark, wide, 0], [light, wide * 0.42, -wide * 0.2]] as const) {
      c.strokeStyle = css(colour);
      c.lineWidth = w;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      let on = false;
      for (let px = Math.max(-8, s.x0 + 5); px <= Math.min(s.w + 8, s.x1 - 5); px += 4) {
        const t = (px / PERIOD) * Math.PI * 2 * waves + phase;
        const front = Math.cos(t);
        if (front < from || front > to) {
          on = false;
          continue;
        }
        const y = mid + Math.sin(t) * amp + dy;
        if (on) c.lineTo(px, y);
        else c.moveTo(px, y);
        on = true;
      }
      c.stroke();
    }
  };
  const wide = Math.max(6, s.h * 0.34);
  strand(0, 6, wide, 0x4a3560, 0x7a6090, -1, 0.15);
  strand(Math.PI, 6, wide, 0x5a4068, 0x8c7098, -1, 0.15);
  strand(Math.PI / 2, 9, wide * 0.7, 0x4f3a66, 0x9078a0, -1, 1);
  strand(0, 6, wide, 0x6a4e78, 0xb498bc, -0.15, 1);
  strand(Math.PI, 6, wide, 0x745880, 0xc0a4c4, -0.15, 1);
  // Rootlets hanging in curls.
  along(s.w, 11, 73, 9, s.last, (px, a, b) => {
    if (px < 12) return;
    const y = top + s.h - 3;
    const len = 6 + a * 9;
    c.strokeStyle = css(0x7a6090);
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(px, y);
    c.quadraticCurveTo(px + (b - 0.5) * 6, y + len * 0.6, px + (b > 0.5 ? 3 : -3), y + len);
    c.stroke();
  });
  c.restore();
}

/** Paints a platform of either world. With an ice surface the caller lays the ice on top. */
export function paintRungSpookyTerrain(c: C, theme: 'rung' | 'spooky', look: PlatformLook, w: number, h: number, first: boolean, last: boolean): void {
  const s: Span = { w, h, last, x0: first ? 1 : -24, x1: last ? w - 1 : w + 24 };
  const { style } = look;
  const bare = look.surface !== 'ice';
  c.save();
  if (theme === 'rung') {
    if (style === 'ground') {
      c.save();
      roundRect(c, s.x0, PAD.top, s.x1 - s.x0, h - 1, Math.min(5, h / 2));
      c.clip();
      rungGround(c, s);
      c.fillStyle = gradient(c, 0, PAD.top + h * 0.6, 0, PAD.top + h, [[0, DEEP, 0], [1, DEEP, 0.4]]);
      c.fillRect(s.x0, PAD.top + 14, s.x1 - s.x0, h);
      ends(c, s, first, 0xffe8c0);
      c.restore();
      rim(c, s, 0xa87058, Math.min(5, h / 2));
    } else if (style === 'slab') scaffold(c, s, first);
    else if (style === 'block') roofTiles(c, s, first);
    else if (h >= 34) rungStone(c, s, first);
    else shopAwning(c, s, first);
  } else if (style === 'ground') {
    spookyGround(c, s, first);
    if (bare) mossCap(c, s, Math.min(15, h * 0.4), 64, 5);
    if (bare && h > 40) along(w, 5, 19, 14, last, (px, a, b) => {
      // Tiny toadstools growing out of the bank, never above the walking line.
      if (px > 12 && px < w - 12) glowCap(c, px, PAD.top + 34 + a * 6, 15 + b * 5, GLOWCAP[b > 0.7 ? 2 : b > 0.35 ? 0 : 1], (a - 0.5) * 0.3);
    });
  } else if (style === 'slab') floorboards(c, s, first);
  else if (style === 'block') {
    rootBridge(c, s);
    if (bare) mossCap(c, s, Math.min(8, h * 0.3), 44, 9);
  } else {
    wallTop(c, s, first);
    if (bare) mossCap(c, s, Math.min(10, h * 0.36), 50, 14);
  }
  c.restore();
  grain(c, w, h + PAD.top, style === 'ground' ? 0.1 : 0.07);
}

/** The crumbling pieces: a creaky plank patched once too often, or a rotten floorboard with cobwebs. */
export function paintRungSpookyCrumble(c: C, theme: 'rung' | 'spooky', w: number, h: number, cracked: boolean): void {
  const rung = theme === 'rung';
  const wood = rung ? 0xe4b48c : 0xc8a0b0;
  const dark = rung ? 0x5a3448 : 0x33204c;
  const n = Math.max(2, Math.round(w / 34));
  const step = (w - 4) / n;
  // Splinters below: round-ended crumbs, so they never look like spikes.
  for (let i = 0; i < n * 2; i++) {
    const [x, y] = [10 + ((i * 43) % Math.max(1, w - 20)), h + 1 + (i % 3) * 2.6];
    roundRect(c, x, y, 6 - (i % 3), 2.4, 1.2);
    c.fillStyle = css(mix(wood, dark, 0.3));
    c.fill();
  }
  // The frayed rope (or thread of cobweb) that holds it.
  c.strokeStyle = css(rung ? 0xf4dcc0 : 0xe4e8ff);
  c.lineWidth = rung ? 2.4 : 1.6;
  c.beginPath();
  c.moveTo(4, h * 0.55);
  for (let i = 1; i <= n; i++) c.quadraticCurveTo(2 + (i - 0.5) * step, h * (i % 2 ? 1.1 : 0.4), Math.min(w - 4, 2 + i * step), h * 0.55);
  c.stroke();
  for (let i = 0; i < n; i++) {
    const gap = cracked ? 2.6 : 1.2;
    const [x, wide] = [2 + i * step + gap, step - gap * 2];
    const drop = cracked ? ((i * 3) % 4) * 0.9 : 0;
    const tone = [wood, mix(wood, dark, 0.14), mix(wood, WHITE, 0.16)][i % 3];
    c.save();
    c.translate(x + wide / 2, 2 + drop + (h - 5) / 2);
    c.rotate(cracked ? (i % 2 ? 0.06 : -0.07) : (i % 2 ? 0.015 : -0.015));
    const half = wide / 2;
    const tall = (h - 5) / 2;
    // Ragged ends say that it will not last.
    const shape = (): void => path(c, [
      [-half + 1, -tall], [half - 1, -tall], [half, -tall * 0.4], [half - 3, 0], [half, tall * 0.5], [half - 2, tall], [-half + 3, tall], [-half, tall * 0.3], [-half + 3, -tall * 0.1], [-half, -tall * 0.6],
    ]);
    shape();
    c.fillStyle = gradient(c, 0, -tall, 0, tall, [[0, mix(tone, WHITE, 0.6)], [0.4, tone], [1, mix(tone, dark, 0.42)]]);
    c.fill();
    c.strokeStyle = css(dark);
    c.lineWidth = 2.4;
    c.lineJoin = 'round';
    c.stroke();
    c.fillStyle = css(WHITE, 0.75);
    c.fillRect(-half + 3, -tall + 1.4, wide - 6, 1.8);
    if (i % 2 === 0) {
      // A patch nailed on askew.
      c.save();
      c.rotate(i % 4 ? 0.2 : -0.18);
      roundRect(c, -8, -tall * 0.55, 16, tall * 1.3, 1.5);
      c.fillStyle = css(rung ? 0x5fb0a8 : 0x84a4b8);
      c.fill();
      c.lineWidth = 1.4;
      c.stroke();
      for (const [px, py] of [[-5, -0.3], [5, -0.3], [-5, 0.5], [5, 0.5]]) circle(c, px, py * tall, 1, css(dark));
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
  if (!rung) web(c, 3, 3, 15, 1, 1, 0.95);
}
