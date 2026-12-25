/**
 * The countryside world: a bright midday with a big blue sky over fields, orchards and red roofs.
 * The sun is high and to the right. Lit sides are clear and warm; shade is blue-green, never grey.
 * Pale wheat stays far away, and the hedges behind the play layer are deep green, so gold coins stand out.
 */
import { circle, css, foliage, glow, gradient, limb, path, random, rock, roundRect, strand, type C } from './canvas';
import { archDoor, awning, bunting, DEEP, LAYER_H, LAYER_W, mist, put, ridgeY, roomy, WHITE, type Draw, type Landmark, type Painter } from './sceneryKit';
import { mix } from './style';

const SHADE = 0x1c3a6a;
const SUNLIT = 0xfff2c0;
export const LEAVES = [0x1b5a40, 0x2c8a3e, 0x66b838, 0xc4e65a] as const;
export const APPLE = 0xb8324a;
export const CLOTHS = [0x2f86c8, 0xc84a52, 0xf4ecd8, 0x4aa06a] as const;

export interface HomeLook {
  wall: number;
  roof: number;
  timber: number;
  /** Shutters and door. */
  paint: number;
}

const HOMES: HomeLook[] = [
  { wall: 0xf0dfc0, roof: 0xc04e3e, timber: 0x7a4c38, paint: 0x2f7f9c },
  { wall: 0xd8c4b4, roof: 0xa84040, timber: 0x6a4438, paint: 0x3f8a5a },
  { wall: 0xbcd0d4, roof: 0xc85a40, timber: 0x6f4a3c, paint: 0xa8484e },
  { wall: 0xe8c8a0, roof: 0x9c3e44, timber: 0x74483a, paint: 0x3a6fa8 },
];

/** A window by day: cool glass with a slanting shine, a pale frame, and shutters with a flower box when there is room. */
export function dayWindow(c: C, x: number, y: number, w: number, h: number, paint: number, box = true): void {
  if (box) {
    for (const [sx, tone] of [[x - w * 0.52, mix(paint, SHADE, 0.3)], [x + w * 1.06, mix(paint, WHITE, 0.14)]] as const) {
      c.fillStyle = css(tone);
      c.fillRect(sx, y - 1, w * 0.46, h + 2);
      c.fillStyle = css(DEEP, 0.2);
      for (let k = y + 1; k < y + h; k += 3) c.fillRect(sx + 0.8, k, w * 0.46 - 1.6, 0.9);
    }
  }
  c.fillStyle = css(0xfbf2de);
  c.fillRect(x - 1.4, y - 1.6, w + 2.8, h + 3);
  c.fillStyle = gradient(c, x, y, x + w, y + h, [[0, 0x2f5f94], [0.55, 0x5fa6cc], [1, 0xbfe6ee]]);
  c.fillRect(x, y, w, h);
  c.fillStyle = css(0xfbf2de);
  c.fillRect(x + w / 2 - 0.7, y, 1.4, h);
  c.fillRect(x, y + h * 0.45, w, 1.3);
  if (!box) return;
  c.fillStyle = css(mix(paint, SHADE, 0.35));
  c.fillRect(x - 2, y + h + 2, w + 4, 3.4);
  for (let i = 0; i < w / 2.6; i++) circle(c, x - 1 + i * 2.8, y + h + 1 - (i % 2) * 1.6, 2, css([0xe8688a, 0x3f9a48, 0xfaf0f4][i % 3]));
}

/** A tiled gable roof seen from the front, lit on its right slope. */
function gable(c: C, x: number, top: number, w: number, rise: number, roof: number, eave: number): void {
  path(c, [[x - eave, top + 4], [x + w / 2, top - rise], [x + w + eave, top + 4]]);
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(roof, SHADE, 0.4)], [0.5, roof], [1, mix(roof, 0xffd0a0, 0.3)]]);
  c.fill();
  c.save();
  c.clip();
  const s = Math.max(4, w * 0.07);
  for (let y = top - rise + s, row = 0; y < top + s; y += s * 0.8, row++) {
    c.strokeStyle = css(mix(roof, SHADE, 0.62), 0.5);
    c.lineWidth = 1;
    c.beginPath();
    for (let px = x - eave - (row % 2) * (s / 2); px < x + w + eave; px += s) {
      c.moveTo(px, y);
      c.arc(px + s / 2, y, s / 2, Math.PI, 0, true);
    }
    c.stroke();
  }
  c.restore();
  c.strokeStyle = css(mix(roof, SUNLIT, 0.62), 0.9);
  c.lineWidth = Math.max(1.2, w * 0.018);
  c.beginPath();
  c.moveTo(x + w / 2, top - rise);
  c.lineTo(x + w + eave, top + 4);
  c.stroke();
}

/** A timbered house with a red roof, shutters and flower boxes. x is the left side. */
export function homestead(c: C, x: number, base: number, w: number, h: number, look: HomeLook, seed: number, below = 0, door = false): void {
  const rand = random(seed);
  const { wall, roof, timber, paint } = look;
  const top = base - h;
  const rise = w * (0.46 + rand() * 0.2);
  const cx = x + w * (rand() > 0.5 ? 0.2 : 0.7);
  c.fillStyle = gradient(c, cx, 0, cx + w * 0.13, 0, [[0, mix(roof, SHADE, 0.5)], [1, mix(roof, 0xe8b090, 0.4)]]);
  c.fillRect(cx, top - rise * 0.95, w * 0.13, rise * 0.8);
  c.fillStyle = css(0xf0dcc0);
  c.fillRect(cx - 1, top - rise * 0.95 - 2, w * 0.13 + 2, 2.6);
  // The gable wall behind the roof line, then the body.
  c.fillStyle = gradient(c, x, 0, x + w, 0, [[0, mix(wall, SHADE, 0.36)], [0.5, mix(wall, SHADE, 0.08)], [1, mix(wall, WHITE, 0.3)]]);
  c.fillRect(x, top, w, h + below);
  const small = w < 44;
  if (!small) {
    // Oak frame.
    c.strokeStyle = css(timber);
    c.lineWidth = Math.max(2, w * 0.035);
    c.beginPath();
    for (const u of [0.02, 0.34, 0.66, 0.98]) {
      c.moveTo(x + w * u, top);
      c.lineTo(x + w * u, base);
    }
    for (let y = top + h * 0.06; y < base; y += Math.max(26, h * 0.34)) {
      c.moveTo(x, y);
      c.lineTo(x + w, y);
    }
    c.moveTo(x + w * 0.02, top + h * 0.38);
    c.lineTo(x + w * 0.3, top + h * 0.06);
    c.moveTo(x + w * 0.98, top + h * 0.38);
    c.lineTo(x + w * 0.7, top + h * 0.06);
    c.stroke();
  }
  gable(c, x, top, w, rise, roof, w * 0.1 + 2);
  c.fillStyle = css(SHADE, 0.34);
  c.fillRect(x, top + 4, w, Math.max(3, h * 0.07));
  const ww = Math.max(4, Math.min(14, w * 0.17));
  const wh = ww * 1.35;
  const across = Math.max(1, Math.floor(w / (ww * 3.2)));
  for (let y = top + (small ? 8 : h * 0.16); y + wh < base - (door ? wh * 1.4 : 5); y += wh * 2.1) {
    for (let i = 0; i < across; i++) dayWindow(c, x + (w * (i + 0.5)) / across - ww / 2, y, ww, wh, paint, !small);
  }
  if (!small) dayWindow(c, x + w / 2 - ww * 0.4, top - rise * 0.44, ww * 0.8, ww, paint, false);
  if (door) archDoor(c, x + w * 0.5, base, Math.max(12, w * 0.2), Math.max(22, w * 0.38), 0xffb060, mix(paint, SHADE, 0.5));
}

/** Sails for a windmill, drawn around the middle of a square picture so they can turn. */
export function paintSails(c: C, size: number): void {
  c.save();
  c.translate(size / 2, size / 2);
  c.rotate(0.35);
  const r = size / 2 - 3;
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    c.fillStyle = css(0x6a4438);
    c.fillRect(-r * 0.022, 0, r * 0.044, r);
    c.fillStyle = gradient(c, 0, r * 0.2, 0, r, [[0, 0xd8c8ac], [1, 0xfdf4dc]]);
    c.fillRect(r * 0.03, r * 0.2, r * 0.19, r * 0.78);
    c.strokeStyle = css(0x8a5c48);
    c.lineWidth = Math.max(1, r * 0.014);
    c.beginPath();
    for (let y = 0.2; y <= 0.99; y += 0.13) {
      c.moveTo(0, r * y);
      c.lineTo(r * 0.22, r * y);
    }
    c.moveTo(r * 0.125, r * 0.2);
    c.lineTo(r * 0.125, r * 0.98);
    c.moveTo(r * 0.22, r * 0.2);
    c.lineTo(r * 0.22, r * 0.98);
    c.stroke();
    c.fillStyle = css(0xc84a52);
    c.fillRect(r * 0.03, r * 0.85, r * 0.19, r * 0.13);
  }
  circle(c, 0, 0, r * 0.075, css(0x5a3a38));
  circle(c, r * 0.02, -r * 0.02, r * 0.035, css(0xc89a80));
  c.restore();
}

/** A leafy tree with a short trunk; apples if a colour is given. x is the middle. */
export function roundTree(c: C, x: number, base: number, h: number, tones: readonly number[], seed: number, apples?: number, leaf = 3.2): void {
  const r = h * 0.3;
  const cy = base - h + r;
  limb(c, x, base + 2, h * 0.11, x + h * 0.02, cy, h * 0.07, h * 0.015, 0x4a3440, 0xa87a58);
  limb(c, x, base - h * 0.32, h * 0.05, x + h * 0.2, cy + r * 0.4, h * 0.03, 2, 0x4a3440, 0xa87a58);
  limb(c, x, base - h * 0.36, h * 0.05, x - h * 0.19, cy + r * 0.45, h * 0.03, -2, 0x4a3440, 0xa87a58);
  const clumps: [number, number, number][] = [[x - r * 0.75, cy + r * 0.5, r * 0.66], [x + r * 0.8, cy + r * 0.46, r * 0.66], [x, cy + r * 0.55, r * 0.7], [x - r * 0.38, cy - r * 0.05, r * 0.72], [x + r * 0.42, cy - r * 0.1, r * 0.74]];
  foliage(c, clumps, tones, seed, leaf);
  if (apples === undefined) return;
  const rand = random(seed + 4);
  for (let i = 0; i < 13; i++) {
    const [px, py, pr] = clumps[i % clumps.length];
    const [ax, ay] = [px + (rand() - 0.5) * pr * 1.5, py + (rand() - 0.3) * pr * 1.1];
    const s = Math.max(1.4, h * 0.022);
    circle(c, ax, ay + s * 0.4, s * 1.15, css(DEEP, 0.3));
    circle(c, ax, ay, s, css(apples));
    circle(c, ax + s * 0.3, ay - s * 0.35, s * 0.35, css(0xffc8c8));
  }
}

/** A round haystack with layered straw, in shade on the left. The straw is pale and dusty, not coin gold. */
export function haystack(c: C, x: number, base: number, w: number, h: number, seed = 1): void {
  c.beginPath();
  c.moveTo(x - w / 2, base);
  c.bezierCurveTo(x - w * 0.56, base - h * 0.55, x - w * 0.24, base - h * 0.96, x, base - h);
  c.bezierCurveTo(x + w * 0.24, base - h * 0.96, x + w * 0.56, base - h * 0.55, x + w / 2, base);
  c.closePath();
  c.save();
  c.fillStyle = gradient(c, x - w / 2, 0, x + w / 2, 0, [[0, 0x8a6a50], [0.45, 0xcfae78], [1, 0xf4e2ae]]);
  c.fill();
  c.clip();
  const rand = random(seed);
  c.lineWidth = 1.2;
  for (let i = 0; i < (w * h) / 26; i++) {
    const [px, py] = [x + (rand() - 0.5) * w, base - rand() * h];
    const u = (px - x) / w;
    c.strokeStyle = css(rand() > 0.5 ? 0xfff2cc : 0x7a5640, 0.4);
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px + u * 12 + (rand() - 0.5) * 4, py + 6 + rand() * 5);
    c.stroke();
  }
  for (const t of [0.34, 0.68]) {
    c.strokeStyle = css(0x9a4a48, 0.75);
    c.lineWidth = Math.max(1.4, h * 0.035);
    c.beginPath();
    c.ellipse(x, base - h * t, w * 0.56, h * 0.09, 0, 0, Math.PI);
    c.stroke();
  }
  c.fillStyle = gradient(c, 0, base - h * 0.3, 0, base, [[0, SHADE, 0], [1, SHADE, 0.36]]);
  c.fillRect(x - w, base - h, w * 2, h);
  c.restore();
}

interface Patch {
  at: number; // where it starts along the crest
  colour: number;
  rows: number; // colour of the furrows
}

/** Farmland below a ridge line: patches with furrows that run towards us, and hedges between them. */
function farmland(c: C, base: number, amp: number, waves: number, phase: number, lean: number, patches: Patch[], hedge: number, seed: number): void {
  const crest = (x: number): number => ridgeY(x, base, amp, waves, phase);
  c.save();
  c.beginPath();
  c.moveTo(0, LAYER_H);
  for (let x = 0; x <= LAYER_W; x += 4) c.lineTo(x, crest(x));
  c.lineTo(LAYER_W, LAYER_H);
  c.closePath();
  c.clip();
  const deep = LAYER_H + 6;
  const foot = (x: number): number => x + lean + Math.sin((x / LAYER_W) * Math.PI * 2) * 40;
  patches.forEach((q, i) => {
    const end = patches[i + 1]?.at ?? patches[0].at + LAYER_W;
    for (const dx of [-LAYER_W, 0, LAYER_W]) {
      const [a, b] = [q.at + dx, end + dx];
      if (Math.max(b, foot(b)) < -90 || Math.min(a, foot(a)) > LAYER_W + 90) continue;
      const top = Math.min(crest(a), crest(b), crest((a + b) / 2)) - 8;
      const edgeAt = (x: number, t: number): [number, number] => [x + (foot(x) - x) * t ** 1.4, crest(x) - 6 + (deep - crest(x)) * t];
      c.beginPath();
      for (let k = 0; k <= 12; k++) c.lineTo(a + ((b - a) * k) / 12, top);
      for (let k = 0; k <= 8; k++) c.lineTo(...edgeAt(b, k / 8));
      for (let k = 8; k >= 0; k--) c.lineTo(...edgeAt(a, k / 8));
      c.closePath();
      c.fillStyle = gradient(c, 0, top, 0, deep, [[0, mix(q.colour, SUNLIT, 0.3)], [0.3, q.colour], [1, mix(q.colour, SHADE, 0.3)]]);
      c.fill();
      const n = Math.max(4, Math.round((b - a) / 11));
      c.strokeStyle = css(q.rows, 0.5);
      c.lineWidth = 1.5;
      c.beginPath();
      for (let r = 1; r < n; r++) {
        const x = a + ((b - a) * r) / n;
        for (let k = 0; k <= 8; k++) (k ? c.lineTo : c.moveTo).call(c, ...edgeAt(x, k / 8));
      }
      c.stroke();
    }
  });
  // Hedges along the seams, growing as they come nearer.
  const rand = random(seed);
  for (const q of patches) {
    for (const dx of [-LAYER_W, 0, LAYER_W]) {
      const a = q.at + dx;
      if (Math.max(a, foot(a)) < -30 || Math.min(a, foot(a)) > LAYER_W + 30) continue;
      const clumps: [number, number, number][] = [];
      for (let t = 0.02; t < 1; t += 0.055) clumps.push([a + (foot(a) - a) * t ** 1.4, crest(a) - 6 + (deep - crest(a)) * t, 3 + t * 6 + rand() * 2]);
      foliage(c, clumps, [mix(hedge, SHADE, 0.45), hedge, mix(hedge, 0xa0d860, 0.35), mix(hedge, 0xe0f0a0, 0.55)], seed + Math.round(q.at), 2.4);
    }
  }
  c.restore();
  // Sunlight along the crest.
  c.strokeStyle = css(SUNLIT, 0.5);
  c.lineWidth = 1.6;
  c.beginPath();
  for (let x = 0; x <= LAYER_W; x += 4) c.lineTo(x, crest(x) + 0.8);
  c.stroke();
}

export const COUNTRY_LAYERS: Painter[] = [
  (c) => {
    // Blue hills first, then the quilt of far fields with pale wheat in it.
    for (const [base, amp, waves, phase, top, low] of [[134, 26, 2, 0.4, 0x7fb4dc, 0xa8d4e4], [160, 20, 3, 2.1, 0x5f9ec4, 0x94ccc8]] as const) {
      c.beginPath();
      c.moveTo(0, LAYER_H);
      for (let x = 0; x <= LAYER_W; x += 4) c.lineTo(x, ridgeY(x, base, amp, waves, phase));
      c.lineTo(LAYER_W, LAYER_H);
      c.closePath();
      c.fillStyle = gradient(c, 0, base - amp, 0, 230, [[0, top], [1, low]]);
      c.fill();
    }
    for (let i = 0; i < 46; i++) {
      const x = i * 22.3 + ((i * 13) % 9);
      if (i % 9 > 5) continue;
      put(c, x, 16, (c) => foliage(c, [[0, ridgeY(x, 160, 20, 3, 2.1) - 2, 6 + (i % 4)]], [0x3f7f9c, 0x5298a0, 0x7fbca0, 0xa8d8a8], i + 5, 2.2));
    }
    farmland(c, 186, 13, 2, 1.2, -60, [
      { at: 20, colour: 0x8cc46a, rows: 0x6aa658 }, { at: 128, colour: 0xe2cd8a, rows: 0xc8a868 }, { at: 232, colour: 0x6fb268, rows: 0x559858 },
      { at: 316, colour: 0xb6d47a, rows: 0x94ba62 }, { at: 430, colour: 0xdcc484, rows: 0xc0a064 }, { at: 540, colour: 0x7cbc68, rows: 0x5ca058 },
      { at: 640, colour: 0xa09cc4, rows: 0x7f78ae }, { at: 716, colour: 0x92ca70, rows: 0x72ae5c }, { at: 820, colour: 0xe4d090, rows: 0xc8aa6c }, { at: 930, colour: 0x72b46c, rows: 0x569a5a },
    ], 0x4a9468, 9);
    // The stream, winding down to the river.
    put(c, 380, 60, (c) => {
      const mid = (t: number): number => Math.sin(t * 7.4) * (6 + t * 20);
      const wide = (t: number): number => 0.8 + t * t * 13;
      c.beginPath();
      for (let k = 0; k <= 40; k++) c.lineTo(mid(k / 40) - wide(k / 40), 178 + (k / 40) * 80);
      for (let k = 40; k >= 0; k--) c.lineTo(mid(k / 40) + wide(k / 40) * 1.6, 178 + (k / 40) * 80);
      c.closePath();
      c.fillStyle = gradient(c, 0, 178, 0, 256, [[0, 0xcfeef2], [1, 0x6fc0dc]]);
      c.fill();
    });
    mist(c, 0xcdeee4, 150, 0.34);
  },
  (c) => {
    farmland(c, 176, 17, 2, 0.6, 70, [
      { at: 40, colour: 0x67ae4c, rows: 0x4c9044 }, { at: 190, colour: 0x8cc452, rows: 0x6ea648 }, { at: 330, colour: 0x57a04c, rows: 0x3f8444 },
      { at: 470, colour: 0xa4c868, rows: 0x84ac54 }, { at: 600, colour: 0x5aa650, rows: 0x428a46 }, { at: 760, colour: 0x7eba50, rows: 0x609c46 }, { at: 900, colour: 0x52994c, rows: 0x3c7e44 },
    ], 0x2f7f4c, 21);
    // The village: red roofs around a white bell tower.
    const at = (x: number): number => ridgeY(x, 176, 17, 2, 0.6) + 10;
    for (const [x, r] of [[196, 15], [352, 17], [230, 12], [390, 13]] as const) put(c, x, 50, (c) => foliage(c, [[0, at(x) - r * 0.8, r], [r * 0.8, at(x) - r * 0.3, r * 0.7]], [0x1f6a4c, 0x2f8a48, 0x62b048, 0xb4dc68], x, 2.8));
    put(c, 292, 40, (c) => {
      const y = at(292);
      c.fillStyle = gradient(c, -10, 0, 10, 0, [[0, 0xa8b4c8], [0.6, 0xf6ead2], [1, WHITE]]);
      c.fillRect(-10, y - 78, 20, 90);
      path(c, [[-14, y - 76], [0, y - 116], [14, y - 76]]);
      c.fillStyle = gradient(c, -14, 0, 14, 0, [[0, 0x8a3a48], [1, 0xe07a58]]);
      c.fill();
      c.fillStyle = css(0x3f5f8a);
      roundRect(c, -4, y - 68, 8, 15, 4);
      c.fill();
      c.fillRect(-3, y - 40, 6, 11);
    });
    ([[204, 32, 24], [238, 26, 34], [262, 24, 22], [306, 34, 28], [342, 26, 36], [366, 30, 22], [772, 34, 26], [820, 28, 20]] as const).forEach(([x, w, h], i) =>
      put(c, x, 60, (c) => homestead(c, 0, at(x) + 2, w, h, HOMES[i % 4], i + 3, 14)));
    // A far windmill on its own rise.
    put(c, 660, 70, (c) => {
      const y = at(660);
      path(c, [[-14, y], [-8, y - 54], [8, y - 54], [14, y]]);
      c.fillStyle = gradient(c, -14, 0, 14, 0, [[0, 0xa0acc0], [0.6, 0xf4e8d0], [1, WHITE]]);
      c.fill();
      path(c, [[-11, y - 52], [0, y - 70], [11, y - 52]]);
      c.fillStyle = css(0xb84a44);
      c.fill();
      c.translate(-38, y - 56 - 38);
      paintSails(c, 76);
    });
    mist(c, 0xb4e4b0, 185, 0.34);
  },
  (c) => {
    // Orchard rows on the near rise.
    const y = (x: number): number => ridgeY(x, 168, 12, 3, 1);
    farmland(c, 168, 12, 3, 1, -40, [
      { at: 60, colour: 0x4f9e42, rows: 0x3a823c }, { at: 330, colour: 0x5fae46, rows: 0x489240 }, { at: 600, colour: 0x489640, rows: 0x357a3a }, { at: 840, colour: 0x58a644, rows: 0x408a3e },
    ], 0x22704a, 33);
    for (let i = 0; i < 19; i++) {
      const x = 14 + i * 54 + ((i * 23) % 17);
      const h = 58 + ((i * 31) % 34);
      put(c, x, 50, (c) => roundTree(c, 0, y(x) + 14, h, [0x17573f, 0x237a44, 0x4a9e3e, 0x9ccc52], i + 6, i % 3 ? 0xa83a4c : undefined, 3));
    }
    mist(c, 0x58a868, 190, 0.3);
  },
  (c) => {
    // A deep hedgerow with a rail fence and wild flowers.
    const rand = random(17);
    const y = (x: number): number => ridgeY(x, 164, 6, 2, 0.8);
    const tones = [0x0f4238, 0x17603f, 0x2c8042, 0x74b04a];
    for (let i = 0; i < 26; i++) {
      const x = i * 39.4 + rand() * 12;
      const r = 14 + rand() * 13;
      put(c, x, 60, (c) => foliage(c, [[0, y(x) - r * 0.35, r], [-r * 0.9, y(x) + r * 0.2, r * 0.8], [r * 0.9, y(x) + r * 0.2, r * 0.75]], tones, i + 40, 3.4));
    }
    c.fillStyle = gradient(c, 0, 160, 0, LAYER_H, [[0, 0x2f8a42], [0.4, 0x1f6c40], [1, 0x145040]]);
    c.beginPath();
    c.moveTo(0, LAYER_H);
    for (let x = 0; x <= LAYER_W; x += 4) c.lineTo(x, y(x) + 6);
    c.lineTo(LAYER_W, LAYER_H);
    c.closePath();
    c.fill();
    for (let i = 0; i < 90; i++) {
      const x = rand() * LAYER_W;
      const fy = y(x) - 8 + rand() * 60;
      put(c, x, 4, (c) => circle(c, 0, fy, 1.5 + rand() * 0.8, css([0xf6f0ff, 0xe88aa8, 0x9ab4f4][i % 3], 0.75)));
    }
  },
];

/** Grass and flowers around the foot of a landmark. */
function lawn(c: C, x0: number, x1: number, y: number, seed: number, r = 12): void {
  const rand = random(seed);
  const clumps: [number, number, number][] = [];
  for (let x = x0 + r; x < x1 - r; x += r * 1.15) clumps.push([x, y + rand() * 4, r * (0.8 + rand() * 0.4)]);
  foliage(c, clumps, LEAVES, seed, 3);
  for (let i = 0; i < (x1 - x0) / 13; i++) circle(c, x0 + rand() * (x1 - x0), y - r * 0.6 + rand() * r, 1.7, css([0xf6f0ff, 0xe87a9c, 0x8aa8f0][i % 3]));
}

/** A white windmill on a stone foot. Its sails turn in the level, so they can be left out here. */
const MILL = { hub: { x: 0.5, y: 0.31 }, sails: 250 };
const windmill = (sails: boolean): Draw => (c, _p, w, h) => {
  const cx = w * MILL.hub.x;
  const y = (t: number): number => h * t;
  homestead(c, w * 0.02 + 8, h - 10, 74, 48, HOMES[3], 5);
  path(c, [[cx - 62, h + 4], [cx - 38, y(0.36)], [cx + 38, y(0.36)], [cx + 62, h + 4]]);
  c.save();
  c.fillStyle = gradient(c, cx - 62, 0, cx + 62, 0, [[0, 0x7f92b8], [0.4, 0xd8d4cc], [0.72, 0xfdf3dc], [1, WHITE]]);
  c.fill();
  c.clip();
  const rand = random(8);
  for (let i = 0; i < 46; i++) {
    // Bricks showing through the plaster.
    const [bx, by] = [cx + (rand() - 0.5) * 120, y(0.4) + rand() * h * 0.6];
    c.fillStyle = css(i % 3 ? 0xb8a090 : 0xb87866, 0.4);
    c.fillRect(bx, by, 11, 5);
  }
  for (let row = 0; row < 4; row++) for (let px = cx - 66 - (row % 2) * 10; px < cx + 66; px += 20) {
    roundRect(c, px, h - 14 - row * 12, 18.6, 11, 3);
    c.fillStyle = gradient(c, cx - 62, 0, cx + 62, 0, [[0, 0x54688e], [0.6, 0xa8a8a4], [1, 0xe4d8c0]]);
    c.fill();
  }
  c.fillStyle = gradient(c, 0, y(0.36), 0, y(0.46), [[0, SHADE, 0.45], [1, SHADE, 0]]);
  c.fillRect(0, y(0.36), w, h * 0.1);
  c.restore();
  // The cap.
  c.beginPath();
  c.moveTo(cx - 48, y(0.37));
  c.bezierCurveTo(cx - 44, y(0.26), cx - 18, y(0.2), cx, y(0.185));
  c.bezierCurveTo(cx + 18, y(0.2), cx + 44, y(0.26), cx + 48, y(0.37));
  c.closePath();
  c.fillStyle = gradient(c, cx - 48, 0, cx + 48, 0, [[0, 0x7c3048], [0.5, 0xc04e3e], [1, 0xf09468]]);
  c.fill();
  c.strokeStyle = css(0x6a2a40, 0.4);
  c.lineWidth = 1.2;
  for (let t = 0.22; t < 0.37; t += 0.024) {
    c.beginPath();
    c.moveTo(cx - 48, y(t + 0.02));
    c.quadraticCurveTo(cx, y(t), cx + 48, y(t + 0.02));
    c.stroke();
  }
  // A gallery around the waist.
  const deck = y(0.66);
  c.fillStyle = gradient(c, cx - 72, 0, cx + 72, 0, [[0, 0x6a4438], [1, 0xd8a070]]);
  c.fillRect(cx - 72, deck, 144, 7);
  c.fillStyle = css(SHADE, 0.36);
  c.fillRect(cx - 54, deck + 7, 108, 7);
  c.strokeStyle = css(0x9a6a4c);
  c.lineWidth = 2.2;
  c.beginPath();
  for (let px = cx - 70; px <= cx + 71; px += 14) {
    c.moveTo(px, deck);
    c.lineTo(px, deck - 17);
  }
  c.moveTo(cx - 71, deck - 17);
  c.lineTo(cx + 71, deck - 17);
  for (const s of [-1, 1]) {
    c.moveTo(cx + s * 66, deck + 6);
    c.lineTo(cx + s * 50, deck + 30);
  }
  c.stroke();
  dayWindow(c, cx - 8, y(0.44), 16, 22, 0x2f7f9c);
  dayWindow(c, cx - 34, y(0.55), 14, 19, 0x2f7f9c);
  dayWindow(c, cx + 20, y(0.55), 14, 19, 0x2f7f9c);
  archDoor(c, cx + 4, h - 10, 36, 66, 0xffb060, 0x2a4a68);
  haystack(c, w * 0.86, h - 8, 58, 44, 3);
  bunting(c, cx - 66, deck - 14, w * 0.05, h * 0.8, 10, [...CLOTHS], 9);
  lawn(c, 2, w - 2, h - 5, 3);
  if (!sails) return;
  c.translate(cx - MILL.sails / 2, h * MILL.hub.y - MILL.sails / 2);
  paintSails(c, MILL.sails);
};

/** A market street climbing a hill, red roofs up to a bell tower. */
const redVillage: Draw = (c, _p, w, h) => {
  foliage(c, [[w * 0.1, h * 0.52, 34], [w * 0.92, h * 0.5, 36], [w * 0.84, h * 0.42, 26], [w * 0.2, h * 0.44, 24]], LEAVES, 8, 4);
  // The green hill the streets climb.
  c.beginPath();
  c.moveTo(0, h + 4);
  c.bezierCurveTo(w * 0.04, h * 0.62, w * 0.2, h * 0.44, w * 0.5, h * 0.43);
  c.bezierCurveTo(w * 0.8, h * 0.44, w * 0.96, h * 0.6, w, h + 4);
  c.closePath();
  c.fillStyle = gradient(c, 0, h * 0.43, 0, h, [[0, 0x8cc850], [0.4, 0x4f9e48], [1, 0x2c7a4c]]);
  c.fill();
  for (const [x, y, r] of [[0.38, 0.6, 13], [0.62, 0.62, 13], [0.3, 0.72, 12], [0.7, 0.75, 12], [0.12, 0.78, 13], [0.9, 0.78, 13], [0.5, 0.78, 11]] as const) foliage(c, [[w * x, h * y, r], [w * x + r, h * y + 4, r * 0.8]], LEAVES, Math.round(x * 90), 3);
  // The bell tower with its clock.
  const tx = w * 0.52;
  c.fillStyle = gradient(c, tx - 27, 0, tx + 27, 0, [[0, 0x8094b8], [0.5, 0xe4dccc], [1, WHITE]]);
  c.fillRect(tx - 27, h * 0.2, 54, h * 0.5);
  c.fillStyle = css(SHADE, 0.12);
  for (let y = h * 0.22, r = 0; y < h * 0.66; y += 9, r++) for (let x = tx - 25 + (r % 2) * 8; x < tx + 20; x += 16) c.fillRect(x, y, 14, 7);
  c.fillStyle = gradient(c, tx - 32, 0, tx + 32, 0, [[0, 0x8a7a84], [1, 0xfbead0]]);
  c.fillRect(tx - 32, h * 0.2, 64, 6);
  c.fillRect(tx - 31, h * 0.37, 62, 5);
  gable(c, tx - 27, h * 0.2, 54, 62, 0xc04e3e, 8);
  c.fillStyle = css(0x2c4a78);
  for (const dx of [-12, 12]) {
    roundRect(c, tx + dx - 7, h * 0.235, 14, 32, 7);
    c.fill();
  }
  // The bell shows in the right-hand opening.
  path(c, [[tx + 7, h * 0.235 + 26], [tx + 9, h * 0.235 + 14], [tx + 15, h * 0.235 + 14], [tx + 17, h * 0.235 + 26]]);
  c.fillStyle = css(0xb0785c);
  c.fill();
  circle(c, tx, h * 0.45, 19, css(0x7a4c38));
  circle(c, tx, h * 0.45, 16.5, css(0xf6efe0));
  c.strokeStyle = css(0x3a4a70);
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(tx, h * 0.45 - 11);
  c.lineTo(tx, h * 0.45);
  c.lineTo(tx + 8, h * 0.45 + 4);
  c.stroke();
  const list: [number, number, number, number, number][] = [
    [0.18, 0.56, 72, 58, 0], [0.66, 0.55, 74, 62, 2], [0.02, 0.76, 78, 76, 1], [0.36, 0.72, 82, 62, 3], [0.74, 0.77, 84, 80, 0], [0.2, 0.92, 84, 74, 2], [0.52, 0.94, 86, 82, 1],
  ];
  list.forEach(([x, y, hw, hh, k], i) => homestead(c, w * x, h * y, hw, hh, HOMES[k], i + 12, 26));
  homestead(c, w * 0.01, h - 8, 80, 60, HOMES[0], 31, 0, true);
  homestead(c, w * 0.77, h - 8, 82, 62, HOMES[3], 44, 0, true);
  // Stalls along the street.
  for (const [x, a, sw] of [[0.29, 0x2f86c8, 66], [0.56, 0xb8484e, 70]] as const) {
    c.fillStyle = css(0x6a4438);
    for (const dx of [2, sw - 5]) c.fillRect(w * x + dx, h - 50, 3, 44);
    c.fillStyle = css(SHADE, 0.45);
    c.fillRect(w * x + 5, h - 46, sw - 10, 22);
    c.fillStyle = gradient(c, 0, h - 26, 0, h - 6, [[0, 0xb87e54], [1, 0x6a4438]]);
    c.fillRect(w * x, h - 26, sw, 20);
    for (let i = 0; i < 8; i++) circle(c, w * x + 6 + i * ((sw - 12) / 7), h - 28, 4, css([0xa83a4c, 0x5a9e42, 0x7a5aa0][i % 3]));
    awning(c, w * x - 4, h - 60, sw + 8, 14, a, 0xf4ecd8);
  }
  bunting(c, w * 0.12, h * 0.62, tx - 26, h * 0.42, 16, [...CLOTHS], 10);
  bunting(c, tx + 26, h * 0.42, w * 0.9, h * 0.62, 16, [...CLOTHS], 10);
  lawn(c, 0, w * 0.28, h - 3, 14, 8);
  lawn(c, w * 0.76, w, h - 3, 19, 8);
};

/** A very old oak with a swing, a ladder and a little door in its trunk. */
const greatOak: Draw = (c, _p, w, h) => {
  const [dark, bark] = [0x43303e, 0xb08a62];
  const cx = w * 0.48;
  for (const [dx, bend] of [[-96, 9], [-50, 7], [48, -8], [92, -10]] as const) limb(c, cx + dx, h + 6, 18, cx + dx * 0.14, h - 86, 44, bend, dark, bark);
  limb(c, cx, h + 8, 98, cx + 4, h * 0.3, 56, 10, dark, bark);
  for (const [y, x1, y1, w0] of [[0.5, 0.08, 0.34, 28], [0.47, 0.93, 0.3, 30], [0.38, 0.26, 0.16, 24], [0.38, 0.74, 0.14, 24]] as const) limb(c, cx, h * y, w0, w * x1, h * y1, 11, (x1 - 0.5) * -30, dark, bark);
  // Bark furrows.
  const rand = random(12);
  c.strokeStyle = css(DEEP, 0.24);
  c.lineWidth = 1.6;
  for (let i = 0; i < 20; i++) {
    const [x, y] = [cx - 36 + rand() * 72, h * 0.42 + rand() * h * 0.46];
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (rand() - 0.5) * 9, y + 13, x + (rand() - 0.5) * 6, y + 20 + rand() * 18);
    c.stroke();
  }
  // Swing on the long right-hand bough.
  c.strokeStyle = css(0xd8b088);
  c.lineWidth = 1.8;
  c.beginPath();
  for (const x of [w * 0.79, w * 0.79 + 28]) {
    c.moveTo(x, h * 0.36);
    c.lineTo(x + 2, h - 52);
  }
  c.stroke();
  roundRect(c, w * 0.79 - 4, h - 54, 38, 6, 2);
  c.fillStyle = css(0xc84a52);
  c.fill();
  archDoor(c, cx + 2, h - 12, 36, 70, 0xffb060, 0x3a2a3c);
  dayWindow(c, cx - 14, h * 0.6, 17, 21, 0x2f7f9c);
  // A platform for looking out.
  c.fillStyle = gradient(c, w * 0.12, 0, w * 0.36, 0, [[0, 0x6a4438], [1, 0xd0986c]]);
  c.fillRect(w * 0.1, h * 0.47, w * 0.28, 7);
  c.strokeStyle = css(0xa87450);
  c.lineWidth = 2.2;
  c.beginPath();
  for (let x = w * 0.105; x < w * 0.36; x += 14) {
    c.moveTo(x, h * 0.47);
    c.lineTo(x, h * 0.47 - 18);
  }
  c.moveTo(w * 0.1, h * 0.47 - 18);
  c.lineTo(w * 0.36, h * 0.47 - 18);
  for (const x of [w * 0.2, w * 0.2 + 15]) {
    c.moveTo(x, h * 0.48);
    c.lineTo(x, h - 6);
  }
  for (let y = h * 0.52; y < h - 8; y += 12) {
    c.moveTo(w * 0.2, y);
    c.lineTo(w * 0.2 + 15, y);
  }
  c.stroke();
  foliage(c, [[w * 0.5, 74, 64], [w * 0.29, 88, 56], [w * 0.72, 86, 56], [w * 0.13, 126, 44], [w * 0.87, 122, 44], [w * 0.4, 118, 44], [w * 0.62, 116, 46], [w * 0.2, 142, 32], [w * 0.8, 140, 34]], LEAVES, 29, 4.6);
  // Sunlight falling through the crown.
  for (let i = 0; i < 9; i++) glow(c, w * (0.16 + rand() * 0.68), 96 + rand() * 60, 10 + rand() * 10, 0xf6ffb0, 0.35);
  bunting(c, cx - 30, h * 0.5, w * 0.1, h * 0.44, 12, [...CLOTHS], 8);
  lawn(c, 0, w, h - 4, 31, 11);
};

/** A red barn with an open hayloft, a round grain tower and haystacks. */
const barn: Draw = (c, _p, w, h) => {
  // The grain tower.
  const sx = w * 0.84;
  c.fillStyle = gradient(c, sx - 32, 0, sx + 32, 0, [[0, 0x6a80a8], [0.5, 0xc8cccc], [0.85, WHITE], [1, 0xd8e0e0]]);
  c.fillRect(sx - 32, h * 0.26, 64, h);
  c.fillStyle = css(SHADE, 0.22);
  for (let y = h * 0.3; y < h; y += 17) c.fillRect(sx - 32, y, 64, 2);
  c.beginPath();
  c.ellipse(sx, h * 0.27, 35, 40, 0, Math.PI, 0);
  c.closePath();
  c.fillStyle = gradient(c, sx - 35, 0, sx + 35, 0, [[0, 0x2a5a80], [0.6, 0x4a9ab0], [1, 0xc4ecec]]);
  c.fill();
  // The barn: a broad roof with a bent slope.
  const [x0, x1] = [w * 0.04, w * 0.7];
  const mid = (x0 + x1) / 2;
  const eave = h * 0.5;
  const wall: [number, number][] = [[x0 + 8, h], [x0 + 8, eave], [mid - (mid - x0) * 0.62, h * 0.27], [mid, h * 0.12], [mid + (mid - x0) * 0.62, h * 0.27], [x1 - 8, eave], [x1 - 8, h]];
  path(c, wall);
  c.save();
  c.fillStyle = gradient(c, x0, 0, x1, 0, [[0, 0x6a2a44], [0.5, 0xa8403e], [1, 0xd0644e]]);
  c.fill();
  c.clip();
  c.fillStyle = css(DEEP, 0.2);
  for (let x = x0; x < x1; x += 11) c.fillRect(x, 0, 1.6, h);
  c.fillStyle = gradient(c, 0, h * 0.12, 0, h * 0.4, [[0, SHADE, 0.4], [1, SHADE, 0]]);
  c.fillRect(0, 0, w, h * 0.4);
  c.restore();
  c.strokeStyle = css(0xd8c8b8);
  c.lineWidth = 11;
  c.lineJoin = 'round';
  c.beginPath();
  wall.slice(1, 6).forEach(([x, y], i) => c.lineTo(x + (i < 2 ? -6 : i > 2 ? 6 : 0), y - 5));
  c.stroke();
  c.strokeStyle = gradient(c, x0, 0, x1, 0, [[0, 0x5a4a68], [0.5, 0x8a6a70], [1, 0xc8987c]]);
  c.lineWidth = 8;
  c.beginPath();
  wall.slice(1, 6).forEach(([x, y], i) => c.lineTo(x + (i < 2 ? -6 : i > 2 ? 6 : 0), y - 8));
  c.stroke();
  const cream = 0xf0e2cc;
  // Hayloft with bales and warm air inside.
  c.fillStyle = css(cream);
  c.fillRect(mid - 29, h * 0.3, 58, 50);
  c.fillStyle = gradient(c, 0, h * 0.3, 0, h * 0.3 + 48, [[0, 0x5a2e4a], [1, 0xc07850]]);
  c.fillRect(mid - 25, h * 0.3 + 4, 50, 42);
  haystack(c, mid + 4, h * 0.3 + 46, 42, 26, 6);
  // Great doors, one half open.
  const [dw, dh] = [92, 116];
  c.fillStyle = css(cream);
  c.fillRect(mid - dw / 2 - 4, h - dh - 4, dw + 8, dh + 8);
  c.fillStyle = gradient(c, 0, h - dh, 0, h, [[0, 0x4a2844], [1, 0xc8804e]]);
  c.fillRect(mid - dw / 2, h - dh, dw, dh);
  haystack(c, mid + 20, h - 6, 40, 40, 9);
  c.fillStyle = gradient(c, mid - dw / 2, 0, mid, 0, [[0, 0x7c2f40], [1, 0xb84a42]]);
  c.fillRect(mid - dw / 2, h - dh, dw / 2, dh);
  c.strokeStyle = css(cream);
  c.lineWidth = 4;
  c.strokeRect(mid - dw / 2 + 3, h - dh + 3, dw / 2 - 6, dh - 6);
  c.beginPath();
  c.moveTo(mid - dw / 2 + 3, h - dh + 3);
  c.lineTo(mid - 3, h - 6);
  c.stroke();
  dayWindow(c, x0 + 26, h * 0.6, 20, 26, 0xf0e2cc);
  dayWindow(c, x1 - 48, h * 0.6, 20, 26, 0xf0e2cc);
  haystack(c, w * 0.76, h - 6, 68, 56, 2);
  haystack(c, w * 0.93, h - 5, 48, 38, 4);
  lawn(c, 0, w, h - 1, 23, 8);
};

/** A stone bridge over the stream, with a water mill at its end. */
const stoneBridge: Draw = (c, _p, w, h) => {
  // Banks and water.
  c.fillStyle = gradient(c, 0, h * 0.6, 0, h, [[0, 0x2a7aa8], [0.5, 0x58b4cc], [1, 0xb8e8e4]]);
  c.fillRect(w * 0.02, h * 0.7, w * 0.96, h * 0.3 + 6);
  c.fillStyle = css(WHITE, 0.6);
  for (let i = 0; i < 20; i++) c.fillRect(w * 0.08 + ((i * 53) % (w * 0.8)), h * 0.76 + ((i * 17) % (h * 0.2)), 14 + (i % 4) * 7, 1.6);
  homestead(c, w * 0.7, h * 0.72, 92, 86, HOMES[2], 17, 34);
  const road = (x: number): number => h * 0.42 - Math.sin((x / (w * 0.74)) * Math.PI) * h * 0.16;
  c.save();
  c.beginPath();
  c.moveTo(0, h + 6);
  for (let x = 0; x <= w * 0.74; x += 6) c.lineTo(x, road(x));
  c.lineTo(w * 0.74, h + 6);
  // Two arches cut out of the body.
  for (const [ax, r, foot] of [[0.23, 0.115, 0.02], [0.5, 0.115, 0.02]] as const) {
    c.moveTo(w * (ax - r), h + 6);
    c.lineTo(w * (ax - r), h * (0.72 - foot));
    c.arc(w * ax, h * (0.72 - foot), w * r, Math.PI, 0);
    c.lineTo(w * (ax + r), h + 6);
    c.closePath();
  }
  c.fillStyle = gradient(c, 0, 0, w * 0.74, 0, [[0, 0x6078a0], [0.6, 0xb0aca4], [1, 0xecdcc0]]);
  c.fill('evenodd');
  c.clip('evenodd');
  const rand = random(5);
  for (let y = h * 0.24, row = 0; y < h; y += 15, row++) {
    for (let x = (row % 2) * 13 - 13; x < w * 0.76; x += 26) {
      roundRect(c, x + 1, y + 1, 24, 13, 4);
      const v = rand();
      c.fillStyle = css(v > 0.66 ? 0xfff0d0 : v > 0.33 ? SHADE : 0x8a7f98, 0.2);
      c.fill();
      c.strokeStyle = css(SHADE, 0.24);
      c.lineWidth = 1.2;
      c.stroke();
    }
  }
  c.fillStyle = gradient(c, 0, h * 0.5, 0, h, [[0, SHADE, 0], [1, SHADE, 0.5]]);
  c.fillRect(0, 0, w, h);
  c.restore();
  c.strokeStyle = css(0xf6ead0);
  c.lineWidth = 6;
  c.beginPath();
  for (let x = 0; x <= w * 0.74; x += 6) c.lineTo(x, road(x) - 1);
  c.stroke();
  for (const ax of [0.23, 0.5]) {
    c.strokeStyle = css(0xe0d0b8, 0.9);
    c.lineWidth = 7;
    c.setLineDash([11, 2]);
    c.beginPath();
    c.arc(w * ax, h * 0.7, w * 0.115 + 4, Math.PI, 0);
    c.stroke();
    c.setLineDash([]);
  }
  // The mill wheel.
  const [mx, my, r] = [w * 0.7, h * 0.76, 42];
  c.strokeStyle = css(0x5a3a38);
  c.lineWidth = 6;
  c.beginPath();
  c.arc(mx, my, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = css(0xb07c58);
  c.lineWidth = 3;
  c.beginPath();
  c.arc(mx, my, r - 1, 0, Math.PI * 2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    c.moveTo(mx, my);
    c.lineTo(mx + Math.cos(a) * r, my + Math.sin(a) * r);
  }
  c.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    c.save();
    c.translate(mx + Math.cos(a) * (r + 3), my + Math.sin(a) * (r + 3));
    c.rotate(a);
    c.fillStyle = css(0x8a5c48);
    c.fillRect(-4, -9, 8, 18);
    c.restore();
  }
  roundTree(c, w * 0.07, road(w * 0.07) + 6, 104, LEAVES, 6, undefined, 3.6);
  // Willow strands over the water, and a lawn on each bank.
  const willow = w * 0.93;
  limb(c, willow, h - 4, 20, willow - 8, h * 0.3, 12, 6, 0x43303e, 0xa88460);
  foliage(c, [[willow - 6, h * 0.24, 32], [willow - 30, h * 0.32, 22], [willow + 14, h * 0.33, 20]], LEAVES, 41, 3.6);
  for (let i = 0; i < 12; i++) strand(c, willow - 46 + i * 7, h * 0.34, 50 + ((i * 29) % 44), 0x2c7a3e, i + 4, i % 2 ? 0x5cae40 : 0xa0d050);
  bunting(c, w * 0.12, road(w * 0.12) - 34, w * 0.66, road(w * 0.66) - 30, 10, [...CLOTHS], 9);
  c.fillStyle = css(0x6a4438);
  for (const x of [0.12, 0.39, 0.66]) c.fillRect(w * x - 1.5, road(w * x) - 40, 3, 42);
  rock(c, [[w * 0.33, h + 6], [w * 0.345, h * 0.94], [w * 0.38, h * 0.92], [w * 0.41, h + 6]], 0x54688e, 0xc8c4b4, 6);
  lawn(c, w * 0.62, w, h - 2, 9, 10);
  // A bushy bank where the road runs out on the left, and another beyond the mill.
  const bank: [number, number, number][] = [];
  for (let row = 0; row < 6; row++) {
    const reach = 10 + row * 9;
    for (let x = -14; x <= reach; x += 15) bank.push([x + (row % 2) * 6, h * (0.52 + row * 0.09) + Math.max(0, x) * 0.3, 17 + ((row + x) % 3)]);
  }
  foliage(c, bank, LEAVES, 26, 3.4);
  foliage(c, [[w * 0.985, h * 0.76, 15], [w * 0.99, h * 0.86, 17], [w * 0.975, h * 0.95, 18]], LEAVES, 27, 3.4);
  lawn(c, -24, w * 0.12, h - 2, 12, 10);
};

/** A bright kite with a tail of bows. */
const kite: Draw = (c, _p, w, h) => {
  const [cx, top, half] = [w * 0.56, 4, w * 0.36];
  const wide = top + half * 0.95;
  const foot = top + half * 2.7;
  const faces: [[number, number][], number][] = [
    [[[cx, top], [cx, wide], [cx - half, wide]], 0xc84a52], [[[cx, top], [cx + half, wide], [cx, wide]], 0x2f86c8],
    [[[cx - half, wide], [cx, wide], [cx, foot]], 0x2a6aa8], [[[cx, wide], [cx + half, wide], [cx, foot]], 0xe06a5a],
  ];
  for (const [shape, colour] of faces) {
    path(c, shape);
    c.fillStyle = gradient(c, cx - half, 0, cx + half, 0, [[0, mix(colour, SHADE, 0.24)], [1, mix(colour, WHITE, 0.22)]]);
    c.fill();
  }
  c.strokeStyle = css(0xfbf2de);
  c.lineWidth = 2;
  path(c, [[cx, top], [cx + half, wide], [cx, foot], [cx - half, wide]]);
  c.stroke();
  c.beginPath();
  c.moveTo(cx, top);
  c.lineTo(cx, foot);
  c.moveTo(cx - half, wide);
  c.lineTo(cx + half, wide);
  c.stroke();
  const at = (t: number): [number, number] => [cx - Math.sin(t * 6) * w * 0.16 - t * w * 0.18, foot + t * (h - foot - 8)];
  c.strokeStyle = css(0x4a5a80, 0.8);
  c.lineWidth = 1.4;
  c.beginPath();
  for (let i = 0; i <= 24; i++) c.lineTo(...at(i / 24));
  c.stroke();
  for (let i = 1; i <= 5; i++) {
    const [x, y] = at(i / 5.2);
    path(c, [[x - 7, y - 4], [x, y], [x - 7, y + 4]]);
    c.fillStyle = css(CLOTHS[i % 4]);
    c.fill();
    path(c, [[x + 7, y - 4], [x, y], [x + 7, y + 4]]);
    c.fill();
  }
};

export const COUNTRY_LANDMARKS = {
  windmill: { w: 280, h: 400, draw: windmill(true) },
  redVillage: { w: 420, h: 390, draw: redVillage },
  greatOak: { w: 420, h: 420, draw: greatOak },
  barn: { w: 390, h: 330, draw: barn },
  stoneBridge: roomy(440, 290, 34, 46, stoneBridge),
  kite: { w: 80, h: 170, draw: kite },
} satisfies Record<string, Landmark>;

/** The windmill without its sails, and where they go, for levels that turn them. */
export const MILL_TURNING = { draw: windmill(false), hub: MILL.hub, sails: MILL.sails };

export const COUNTRY_AIR = 0x6fb0c8;

