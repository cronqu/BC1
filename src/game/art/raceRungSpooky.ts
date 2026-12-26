/**
 * The buildings climbed in the races of the Ladder and Scary worlds: a stack of painted houses in scaffolding, and
 * a crooked, friendly haunted tower. They stand behind the course, so everything here is muted, with warm light only
 * in some windows.
 */
import { circle, css, ellipse, foliage, gradient, grain, path, random, roundRect, strand, type C } from './canvas';
import { beam, BREEZE, CLAY, deck, lit, NAVY, PAINTS, potTree, TILES, tileRoof, townHouse, washing, waterTank, weatherVane } from './rungScenery';
import { awning, bunting, DEEP, lantern, WHITE } from './sceneryKit';
import { bat, crookedHouse, GLOWCAP, glowCap, HATS, hatRoof, MOONLIT, MOSS, NIGHT, owl, pumpkin, WALLS, web, webBunting } from './spookyScenery';
import { mix } from './style';

type Own = 'rung' | 'spooky';

/** Painted weatherboards, each coat faded a different amount, held between timber posts. Repeats both ways. */
function boardWall(c: C, size: number): void {
  const coats = [0x587c94, 0x64898f, 0x6d7f9c, 0x5f7490] as const;
  const rand = random(17);
  const rows = 32;
  const high = size / rows;
  for (let bay = 0; bay < 4; bay++) for (let row = 0; row < rows; row++) {
    const coat = coats[(bay + (row >= 16 ? 2 : 0)) % 4];
    const tone = mix(coat, rand() > 0.5 ? 0xa8b8b4 : NAVY, rand() * 0.14);
    const [x, y, w] = [bay * (size / 4), row * high, size / 4];
    c.fillStyle = gradient(c, 0, y, 0, y + high, [[0, mix(tone, WHITE, 0.16)], [0.2, tone], [0.86, mix(tone, NAVY, 0.12)], [1, mix(tone, NAVY, 0.5)]]);
    c.fillRect(x, y, w, high + 0.5);
    // Paint that has flaked off, and the end of a board.
    if (rand() > 0.72) {
      c.fillStyle = css(0xb89a94, 0.2);
      c.fillRect(x + 10 + rand() * (w - 50), y + 3, 14 + rand() * 24, high - 6);
    }
    if (rand() > 0.7) {
      c.fillStyle = css(NAVY, 0.34);
      c.fillRect(x + 12 + rand() * (w - 24), y, 1.4, high);
    }
  }
  for (let bay = 0; bay < 4; bay++) {
    const x = bay * (size / 4);
    c.fillStyle = gradient(c, x - 7, 0, x + 7, 0, [[0, 0x5a4a5c], [0.6, 0x98787a], [1, 0xc0a096]]);
    c.fillRect(x, 0, 7, size);
    c.fillRect(x + size / 4 - 7, 0, 7, size);
    c.fillStyle = css(NAVY, 0.28);
    c.fillRect(x + 7, 0, 5, size);
  }
  grain(c, size, size, 0.1);
}

/** Old upright boards that lean this way and that, with a few patches. Repeats both ways. */
function crookedWall(c: C, size: number): void {
  const rand = random(23);
  const n = 16;
  const wide = size / n;
  c.fillStyle = css(0x2c2656);
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
    // Each board is cut in two at its own height; the cut wraps round the picture.
    const cut = (0.12 + rand() * 0.34) * size;
    const y0 = k * (size / 2) + cut;
    const tone = mix([0x54488a, 0x4a4c8c, 0x5c4884, 0x4a427c][Math.floor(rand() * 4)], 0x8a88c0, rand() * 0.16);
    for (const dy of [0, -size]) {
      const sway = (i % 3) - 1;
      path(c, [[i * wide + 0.8, y0 + dy + 1], [(i + 1) * wide - 0.8, y0 + dy + 1 + sway * 2], [(i + 1) * wide - 0.8, y0 + dy + size / 2 + 60], [i * wide + 0.8, y0 + dy + size / 2 + 60]]);
      c.fillStyle = gradient(c, i * wide, 0, (i + 1) * wide, 0, [[0, mix(tone, NIGHT, 0.34)], [0.4, tone], [1, mix(tone, MOONLIT, 0.14)]]);
      c.fill();
      c.strokeStyle = css(0x2a2250, 0.7);
      c.lineWidth = 1.4;
      c.stroke();
      circle(c, (i + 0.3) * wide, y0 + dy + 9, 1.7, css(0x221c48));
      circle(c, (i + 0.7) * wide, y0 + dy + 10, 1.7, css(0x221c48));
    }
  }
  for (let i = 0; i < 6; i++) {
    const [x, y] = [60 + rand() * (size - 120), 40 + rand() * (size - 80)];
    c.save();
    c.translate(x, y);
    c.rotate((rand() - 0.5) * 0.5);
    roundRect(c, -24, -8, 48, 16, 3);
    c.fillStyle = css(0x5c70a4, 0.8);
    c.fill();
    c.strokeStyle = css(0x2a2250, 0.8);
    c.lineWidth = 1.4;
    c.stroke();
    for (const [px, py] of [[-19, -4], [19, -4], [-19, 4], [19, 4]]) circle(c, px, py, 1.5, css(0x221c48));
    c.restore();
  }
  grain(c, size, size, 0.1);
}

export function paintRungSpookyWall(c: C, theme: Own, size: number): void {
  if (theme === 'rung') boardWall(c, size);
  else crookedWall(c, size);
}

/** A shuttered window over a flower box, or a round one with a thick frame. 72 by 94. */
export function paintRungSpookyWindow(c: C, theme: Own, on: boolean, warm: number): void {
  if (theme === 'spooky') {
    const [x, y, r] = [36, 42, 31];
    circle(c, x + 2, y - 2, r + 3, css(0x9088c4));
    circle(c, x, y, r + 2, css(0x382c66));
    circle(c, x, y, r - 5, on ? gradient(c, 0, y - r, 0, y + r, [[0, 0xffdcc4], [0.5, 0xffa676], [1, 0xd86a60]]) : gradient(c, 0, y - r, 0, y + r, [[0, 0x2c3a7c], [1, 0x5a70b0]]));
    c.save();
    c.beginPath();
    c.arc(x, y, r - 5, 0, Math.PI * 2);
    c.clip();
    if (on) {
      // Somebody small and sleepy is at home.
      c.globalAlpha = 0.62;
      owl(c, x + 8, y + 27, 24, 0x7a4c70, true);
      c.globalAlpha = 1;
    } else {
      path(c, [[x - 26, y + 14], [x + 2, y - 28], [x + 12, y - 28], [x - 26, y + 28]]);
      c.fillStyle = css(MOONLIT, 0.2);
      c.fill();
    }
    c.fillStyle = css(0x382c66);
    c.fillRect(x - 2, y - r, 4, r * 2);
    c.fillRect(x - r, y - 1, r * 2, 4);
    c.restore();
    c.fillStyle = css(DEEP, 0.36);
    c.fillRect(6, 88, 60, 5);
    path(c, [[3, 77], [69, 80], [68, 90], [4, 88]]);
    c.fillStyle = lit(c, 3, 66, 0x7a689c, 0.5);
    c.fill();
    if (on) foliage(c, [[14, 76, 5], [24, 77, 6], [56, 79, 6]], MOSS, 5, 2.4);
    else web(c, 12, 16, 20, 1, 1, 0.7);
    return;
  }
  for (const s of [0, 1]) {
    // Shutters thrown open.
    const sx = s ? 57 : 1;
    roundRect(c, sx, 6, 14, 66, 2);
    c.fillStyle = lit(c, sx, 14, s ? 0x2f8a88 : 0x27707a, 0.3);
    c.fill();
    c.fillStyle = css(NAVY, 0.3);
    for (let y = 13; y < 68; y += 7) c.fillRect(sx + 2.4, y, 9.2, 2);
  }
  roundRect(c, 14, 3, 44, 72, 3);
  c.fillStyle = css(0xd8c8bc);
  c.fill();
  c.fillStyle = gradient(c, 18, 7, 54, 71, on ? [[0, 0xffe8cc], [0.5, mix(warm, 0xffb080, 0.35)], [1, 0xe48a6c]] : [[0, 0x2f5a80], [0.6, 0x5a94ac], [1, 0xa8d0d0]]);
  c.fillRect(18, 7, 36, 64);
  if (on) {
    c.fillStyle = css(0xb8646c, 0.6);
    for (const [x0, x1] of [[18, 28], [54, 44]]) {
      c.beginPath();
      c.moveTo(x0, 7);
      c.lineTo(x1, 7);
      c.quadraticCurveTo(x0 + (x1 - x0) * 0.6, 34, x0, 46);
      c.fill();
    }
  }
  c.fillStyle = css(0xd8c8bc);
  c.fillRect(34.4, 7, 3.4, 64);
  c.fillRect(18, 36, 36, 3.4);
  c.fillStyle = css(DEEP, 0.34);
  c.fillRect(6, 89, 60, 5);
  roundRect(c, 4, 75, 64, 15, 3);
  c.fillStyle = lit(c, 4, 64, mix(CLAY, NAVY, 0.12));
  c.fill();
  foliage(c, [[13, 74, 7], [24, 72, 8], [36, 74, 7], [48, 72, 8], [59, 74, 7]], [0x1d4a54, 0x2c7460, 0x62a068, 0xb0d090], on ? 3 : 8, 2.5);
  for (let i = 0; i < 9; i++) ellipse(c, 11 + i * 6.2, 68 + ((i * 7) % 7), 2.6, 2.4, css([0xd88aa4, 0xeee4ec][(i + (on ? 0 : 1)) % 2]));
}

/** What hangs on the wall between windows. 220 by 130; a lantern is already drawn at x = 158. */
export function paintRungSpookyDressing(c: C, theme: Own, seed: number): void {
  const variant = seed % 3;
  if (theme === 'rung') {
    if (variant === 0) washing(c, 16, 30, 132, 26, 8, 30, 2);
    else if (variant === 1) {
      awning(c, 24, 26, 104, 26, 0x2a7480, 0xcac4bc);
      deck(c, 18, 134, 104, 0, 8);
      potTree(c, 44, 104, 40, 5);
      potTree(c, 104, 104, 46, 8, [0x4a4470, 0x8a5c84, 0xc08098, 0xe8b8bc]);
    } else {
      // Hanging baskets on an iron bar.
      c.fillStyle = css(0x3a4f6c);
      c.fillRect(24, 18, 108, 4);
      for (const [x, y] of [[46, 58], [104, 70]] as const) {
        c.strokeStyle = css(0xb8a8a4, 0.9);
        c.lineWidth = 1.4;
        c.beginPath();
        for (const d of [-15, 0, 15]) {
          c.moveTo(x, 21);
          c.lineTo(x + d, y);
        }
        c.stroke();
        for (let i = -2; i <= 2; i++) strand(c, x + i * 7, y + 4, 20 + ((i * i * 7) % 15), 0x2c6460, i + 5, i % 2 ? 0x3f8a68 : 0x6aac74);
        foliage(c, [[x - 10, y - 2, 9], [x + 2, y - 6, 10], [x + 12, y - 1, 8]], [0x1d4a54, 0x2c7460, 0x62a068, 0xb0d090], 4 + x, 2.6);
      }
    }
    return;
  }
  if (variant === 0) {
    webBunting(c, 14, 20, 134, 24, 14, 18);
    bat(c, 78, 74, 15, 0x7a6cb4, 0.45);
  } else if (variant === 1) {
    // A perch with two sleepy owls.
    c.fillStyle = css(0x3a2c5c);
    c.fillRect(20, 84, 116, 7);
    c.fillStyle = css(0x9a86b8);
    c.fillRect(20, 84, 116, 2);
    for (const x of [30, 122]) c.fillRect(x, 91, 5, 12);
    owl(c, 52, 84, 32, 0x7a6ca8);
    owl(c, 92, 84, 26, 0x94748c);
  } else {
    // A shelf of pumpkins and toadstools under a web.
    web(c, 22, 18, 44, 1, 1, 0.55);
    c.fillStyle = css(0x3a2c5c);
    c.fillRect(20, 92, 116, 8);
    c.fillStyle = css(0x9a86b8);
    c.fillRect(20, 92, 116, 2);
    pumpkin(c, 50, 93, 38, 1);
    glowCap(c, 88, 93, 28, GLOWCAP[0]);
    pumpkin(c, 116, 93, 28, 0);
  }
}

/** The top of the stack of houses: a deck with a small house, a water tank, trees in tubs and flags. */
function townRoof(c: C, w: number, top: number): void {
  const cx = w * 0.5;
  for (const x of [w * 0.12, w * 0.88]) beam(c, x, top - 112, x, top, 5, 0xa08078);
  bunting(c, w * 0.12, top - 108, cx - 64, top - 74, 12, BREEZE, 10);
  bunting(c, cx + 64, top - 74, w * 0.88, top - 108, 12, BREEZE, 10);
  waterTank(c, w * 0.24, top - 24, 62, 48, 0x2a7480);
  for (const dx of [-24, 24]) beam(c, w * 0.24 + dx, top - 24, w * 0.24 + dx, top, 5, 0x8a6a68);
  townHouse(c, cx, top, 118, 62, { wall: mix(PAINTS[2], NAVY, 0.12), roof: TILES[0], paint: 0x2a7480, boxes: true, door: true }, 9);
  weatherVane(c, cx, top - 100, 18);
  potTree(c, w * 0.72, top, 64, 6);
  potTree(c, w * 0.79, top, 48, 3, [0x4a4470, 0x8a5c84, 0xc08098, 0xf0c4c4]);
  potTree(c, w * 0.35, top, 44, 8);
  // The rail and the edge of the roof.
  c.strokeStyle = css(0xb89488);
  c.lineWidth = 3;
  c.beginPath();
  for (let x = 14; x < w - 6; x += 32) {
    c.moveTo(x, top);
    c.lineTo(x, top - 22);
  }
  c.moveTo(8, top - 22);
  c.lineTo(w - 8, top - 22);
  c.stroke();
  tileRoof(c, cx, top + 26, w * 0.5 - 2, 26, 0xa85c50, 0.985);
  c.fillStyle = gradient(c, 0, top - 8, 0, top + 2, [[0, 0xf0d4b4], [1, 0xa87864]]);
  c.fillRect(0, top - 8, w, 10);
  c.fillStyle = css(NAVY, 0.3);
  for (let x = 20; x < w; x += 26) c.fillRect(x, top - 6, 1.2, 8);
  for (const x of [w * 0.4, w * 0.62]) lantern(c, x, top - 30, 0xffb070, 6);
}

/** The top of the crooked tower: bent hats, one of them with a room in it, owls, and bats overhead. */
function hatRoofs(c: C, w: number, top: number): void {
  const cx = w * 0.5;
  crookedHouse(c, w * 0.2, top, 78, 40, { wall: mix(WALLS[1], NIGHT, 0.16), roof: HATS[1], lean: -0.12, bend: -0.55 }, 4);
  crookedHouse(c, w * 0.8, top, 74, 44, { wall: mix(WALLS[2], NIGHT, 0.16), roof: HATS[2], lean: 0.14, bend: 0.55 }, 8);
  crookedHouse(c, cx, top, 110, 44, { wall: mix(WALLS[0], NIGHT, 0.12), roof: HATS[0], lean: 0.05, bend: 0.5 }, 12);
  webBunting(c, w * 0.26, top - 34, cx - 58, top - 40, 10, 14);
  webBunting(c, cx + 60, top - 40, w * 0.74, top - 36, 10, 14);
  bat(c, w * 0.36, top - 96, 15, 0x7a6cb4, 0.45);
  bat(c, w * 0.66, top - 108, 12, 0x6a60a8, 0.25);
  owl(c, w * 0.34, top - 4, 30, 0x7a6ca8);
  owl(c, w * 0.67, top - 4, 26, 0x94748c, true);
  pumpkin(c, w * 0.09, top - 2, 40, 1, true);
  pumpkin(c, w * 0.91, top - 2, 36, 2, true);
  // Eaves of shingle with a beam and moss along the top.
  c.save();
  c.beginPath();
  c.rect(4, top - 4, w - 8, 30);
  c.clip();
  hatRoof(c, cx, top + 20, w * 0.62, 90, 0x443a84, 0);
  c.restore();
  c.fillStyle = gradient(c, 0, top - 8, 0, top + 3, [[0, 0xb8a4d0], [1, 0x5a4880]]);
  c.fillRect(0, top - 8, w, 11);
  const clumps: [number, number, number][] = [];
  for (let x = 10; x < w - 4; x += 15) if (Math.sin(x * 0.03) > -0.1) clumps.push([x, top - 5, 5 + ((x * 7) % 4)]);
  foliage(c, clumps, MOSS, 7, 2.6);
  c.fillStyle = css(DEEP, 0.4);
  c.fillRect(6, top + 26, w - 12, 5);
}

/** The roof, drawn on a canvas as wide as the building and its eaves. top is the roof line. */
export function paintRungSpookyRoof(c: C, theme: Own, w: number, top: number): void {
  if (theme === 'rung') townRoof(c, w, top);
  else hatRoofs(c, w, top);
}
