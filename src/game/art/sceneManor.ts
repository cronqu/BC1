/**
 * Pieces of the Mansion that are neither decor nor terrain: walk-in houses for every room, the thief's hideout of
 * books and quilts, the elevator with its number plate, the far view of the Mansion for the stories, and dust in the
 * lamplight.
 */
import type Phaser from 'phaser';
import type { LandmarkId } from './landmarks';
import { canvasTexture, circle, css, foliage, glow, gradient, lampString, litWindow, path, random, roundRect, type C } from './canvas';
import {
  BRASS, COPPER, CREAM, dial, EMBER, far, FINE, FRONT, gargoyle, gear, JAM, jar, moonWindow, OAK, pipe, portrait, ROSE, TEAL, trunk, type ManorTheme,
} from './manorKit';
import { DEEP, WHITE } from './sceneryKit';
import { edge, mix } from './style';

// ----- Walk-in houses -----

interface Skin { wall: number; inside: number; trim: number; roof: number }
const SKINS: Record<ManorTheme | 'thief', Skin> = {
  thief: { wall: 0x6a4aa0, inside: 0x54407c, trim: 0xe0c4d8, roof: 0x7a5cb8 },
  manorLobby: { wall: 0x9a5c50, inside: 0x6a4450, trim: 0xd8a088, roof: 0x3f64a4 },
  manorClock: { wall: 0x3f8c94, inside: 0x2c5060, trim: 0xd09c78, roof: 0xa86c58 },
  manorAttic: { wall: 0x4f6ca4, inside: 0x5a4060, trim: 0xe0b490, roof: 0x4f6ca4 },
  manorBasement: { wall: OAK, inside: 0x5a4048, trim: 0x6a7c90, roof: OAK },
  manorKitchen: { wall: 0xc84c5c, inside: 0x8a4c58, trim: CREAM, roof: 0xd89868 },
  manorBallroom: { wall: 0x9a4488, inside: 0x5a3470, trim: 0xe8c8e0, roof: 0xe0c0e4 },
  manorOutside: { wall: 0x9a92b8, inside: 0x4a4474, trim: 0xd0c8e0, roof: 0x5a6ca4 },
};
const skinOf = (theme: ManorTheme, thief: boolean): Skin => SKINS[thief ? 'thief' : theme];

/** Stacked books, spines out, for the thief's walls. */
function books(c: C, x: number, y: number, w: number, h: number, seed: number): void {
  const rand = random(seed);
  const tones = [0x6a4ab8, 0xc04c64, 0x2f8c8c, 0x4f78c0, 0xd08a74, 0x5a9a5c];
  for (let py = y, i = seed; py < y + h - 1; i++) {
    const high = Math.min(8 + Math.floor(rand() * 5), y + h - py);
    const inset = rand() * 2.4;
    FINE.box(c, x + inset, py, w - inset * 1.6, high, tones[i % tones.length], 2);
    FINE.bar(c, x + inset + 3, py + 1.6, 1.8, high - 3, CREAM, 0.9);
    FINE.bar(c, x + w - 5, py + 1.6, 1.8, high - 3, CREAM, 0.9);
    py += high;
  }
}

/** The wall pieces beside the doorways, w wide and h high, drawn at (1, 1). */
export function paintManorHouseWall(c: C, theme: ManorTheme, thief: boolean, w: number, h: number): void {
  if (thief) return books(c, 1, 1, w, h, 4);
  const s = skinOf(theme, false);
  FRONT.box(c, 1, 1, w, h, s.wall, 3);
  if (theme === 'manorBasement') for (let y = 14; y < h; y += 34) FINE.box(c, 0.5, y, w + 1, 7, s.trim, 1);
  else if (theme === 'manorAttic') for (let y = 10; y < h; y += 30) FINE.box(c, 1, y, w, 6, s.trim, 1);
  else if (theme === 'manorClock') for (let y = 16; y < h - 6; y += 28) gear(c, FINE, 1 + w / 2, y, 6.4, 7, BRASS, 0.1, 3);
  else if (theme === 'manorKitchen') for (let y = 12, i = 0; y < h - 4; y += 16, i++) FINE.dot(c, 1 + w * (i % 2 ? 0.68 : 0.34), y, 3, 3, CREAM);
  else if (theme === 'manorBallroom') for (let y = 14; y < h - 6; y += 22) {
    path(c, [[1 + w / 2, y - 6], [w - 2, y], [1 + w / 2, y + 6], [4, y]]);
    FINE.flat(c, s.trim);
  } else for (let y = 18; y < h; y += 18) FINE.bar(c, 2, y, w - 2, 2, edge(s.wall, 0.4), 0.7);
}

/** The back wall of a house, with a lit window and what its family keeps there. */
export function paintManorHouseBack(c: C, theme: ManorTheme, thief: boolean, w: number, h: number): void {
  const s = skinOf(theme, thief);
  c.fillStyle = gradient(c, 0, 0, 0, h, [[0, mix(s.inside, DEEP, 0.36)], [0.45, s.inside], [1, mix(s.inside, DEEP, 0.12)]]);
  c.fillRect(0, 0, w, h);
  c.fillStyle = css(mix(s.inside, DEEP, 0.5), 0.4);
  if (theme === 'manorBasement' && !thief) {
    // The inside of a barrel: bent staves.
    c.strokeStyle = css(mix(s.inside, DEEP, 0.5), 0.6);
    c.lineWidth = 2;
    for (let x = 18; x < w; x += 22) {
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + ((x - w / 2) / w) * 18, h / 2, x, h);
      c.stroke();
    }
    c.fillStyle = css(0x8a9cac, 0.5);
    for (const y of [22, h - 30]) c.fillRect(0, y, w, 6);
  } else if (theme === 'manorKitchen' && !thief) {
    for (let y = 0, r = 0; y < h; y += 16, r++) for (let x = (r % 2) * 16; x < w; x += 32) c.fillRect(x, y, 16, 16);
  } else for (let x = 24; x < w; x += 24) c.fillRect(x, 0, 2, h);
  // Pieces on the wall are softened a little: the hero and the coins stand in front of them.
  const soft = far(s.inside, 0.3);
  const wx = w * 0.22;
  glow(c, wx + 22, 49, 66, 0xff9048, 0.5);
  if (thief) {
    // A round lookout window, a map of the Mansion and a hammock of stolen pillows.
    moonWindow(c, soft, wx + 22, 48, 19, 0x9a86c8, [0x3a4f92, 0x8aa8dc]);
    soft.box(c, w * 0.52, 24, 62, 44, CREAM, 2);
    c.strokeStyle = css(0x9a5c78);
    c.lineWidth = 1.6;
    c.setLineDash([4, 3]);
    c.beginPath();
    c.moveTo(w * 0.52 + 8, 58);
    c.lineTo(w * 0.52 + 24, 38);
    c.lineTo(w * 0.52 + 38, 52);
    c.lineTo(w * 0.52 + 52, 34);
    c.stroke();
    c.setLineDash([]);
    soft.oval(c, w * 0.52 + 52, 34, 4, 4, ROSE);
    lampString(c, 8, 12, w - 8, 12, 9, EMBER, 0x3a2c5c, 20, 3);
  } else {
    roundRect(c, wx, 30, 44, 38, theme === 'manorBasement' || theme === 'manorBallroom' ? 18 : 6);
    c.fillStyle = gradient(c, 0, 30, 0, 68, [[0, 0xffeedd], [1, EMBER]]);
    c.fill();
    c.strokeStyle = css(edge(s.trim, 0.5));
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = css(edge(s.trim, 0.5));
    c.fillRect(wx + 21, 30, 2, 38);
    c.fillRect(wx, 48, 44, 2);
    const x = w * 0.56;
    if (theme === 'manorClock') {
      dial(c, soft, x + 32, 50, 21, [8, 10], BRASS, CREAM, true);
      gear(c, soft, x + 62, 66, 12, 8, TEAL, 0.1, 4);
    } else if (theme === 'manorLobby') {
      portrait(c, soft, 'ladder', x + 2, 24, 30, 38, BRASS, 0x3f6a84);
      portrait(c, soft, 'bat', x + 38, 28, 28, 32, 0x8a5c74, 0x5a5090);
    } else {
      soft.box(c, x, 62, 66, 6, s.trim, 2);
      if (theme === 'manorAttic') {
        trunk(c, soft, x + 18, 62, 30, 20, 0xa85850);
        soft.oval(c, x + 48, 60, 14, 3, 0x7a6498);
        soft.box(c, x + 40, 46, 16, 13, 0x7a6498, 3);
      } else if (theme === 'manorBallroom') {
        for (const [dx, t] of [[10, 0xc05c90], [32, 0x8a7cd0], [54, 0xc05c90]] as const) foliage(c, [[x + dx, 50, 7], [x + dx + 4, 45, 5]], [0x3a2050, t, mix(t, WHITE, 0.3), mix(t, WHITE, 0.6)].map((q) => soft.tone(q)), dx, 2.4);
      } else for (const [k, t] of [JAM, 0x7a4ab0, 0x4a9a6a].entries()) jar(c, soft, x + 12 + k * 21, 62, 15, 21, t);
    }
  }
  c.strokeStyle = css(edge(s.wall, 0.6));
  c.lineWidth = 3;
  c.strokeRect(1.5, 1.5, w - 3, h - 3);
}

/** What stands on the roof, in a picture of 28 by 36. */
export function paintManorChimney(c: C, theme: ManorTheme, thief: boolean): void {
  if (thief) {
    // Three books and a teacup.
    books(c, 3, 12, 22, 24, 9);
    FINE.box(c, 8, 3, 12, 10, CREAM, 4);
    return;
  }
  if (theme === 'manorKitchen') {
    FRONT.box(c, 6, 12, 16, 24, 0x5fa8a4, 3);
    FRONT.box(c, 3, 6, 22, 9, CREAM, 4);
  } else if (theme === 'manorBasement' || theme === 'manorClock') {
    pipe(c, FRONT, [[14, 36], [14, 9]], 9, COPPER);
  } else if (theme === 'manorBallroom') {
    FRONT.wire(c, [[14, 34], [14, 12]], BRASS, 4);
    FRONT.oval(c, 14, 9, 7, 7, 0xf4a8c4);
  } else {
    FRONT.box(c, 4, 6, 20, 30, skinOf(theme, false).wall, 2);
    FRONT.box(c, 1.5, 3, 25, 8, skinOf(theme, false).trim, 3);
  }
}

/** The roof, w by h with room for a fringe below. Its walking line is the bright strip on top. */
export function paintManorHouseRoof(c: C, theme: ManorTheme, thief: boolean, w: number, h: number): void {
  const s = skinOf(theme, thief);
  const cap = (tone: number): void => {
    roundRect(c, 2, 2, w, 8, 4);
    c.fillStyle = gradient(c, 0, 2, 0, 10, [[0, mix(tone, WHITE, 0.86)], [1, mix(tone, WHITE, 0.4)]]);
    c.fill();
    c.strokeStyle = css(edge(tone, 0.6), 0.9);
    c.lineWidth = 1.6;
    c.stroke();
  };
  if (thief) {
    // A patchwork quilt thrown over everything.
    const n = Math.round(w / 22);
    const step = w / n;
    const tones = [0x7a5cb8, 0xe8a0b4, 0x3f9490, CREAM, 0xc04c64, 0x5a80c8];
    for (let i = 0; i < n; i++) {
      const drop = i % 2 ? 9 : 5;
      roundRect(c, 2 + i * step, 4, step, h + drop - 2, 5);
      FRONT.fill(c, tones[(i * 5) % 6], 2 + i * step, step);
      FINE.box(c, 3.4 + i * step, 8, step - 2.8, h / 2 - 3, tones[(i * 5 + 3) % 6], 1);
      c.strokeStyle = css(WHITE, 0.75);
      c.lineWidth = 1.2;
      c.setLineDash([3, 2.4]);
      c.strokeRect(5 + i * step, 8 + h / 2, step - 6, h / 2 - 7 + drop - 3);
      c.setLineDash([]);
    }
    return cap(0xb8a0dc);
  }
  if (theme === 'manorAttic' || theme === 'manorBasement') {
    // The lid of a trunk, or the side of a barrel, laid across.
    FRONT.box(c, 2, 2, w, h, s.roof, 10);
    for (const y of [h * 0.44, h * 0.72]) FINE.bar(c, 4, y, w - 4, 1.8, edge(s.roof, 0.5), 0.7);
    const bands = Math.max(3, Math.round(w / 70));
    for (let i = 0; i < bands; i++) FINE.box(c, 10 + (i * (w - 28)) / (bands - 1), 2, 10, h + (theme === 'manorAttic' ? 5 : 0), s.trim, 2);
    return cap(s.roof);
  }
  if (theme === 'manorKitchen') {
    // A crusty loaf with icing that ran over the edge.
    FRONT.box(c, 2, 2, w, h, s.roof, 10);
    const n = Math.round(w / 18);
    c.beginPath();
    c.moveTo(3, 4);
    for (let i = 0; i < n; i++) {
      const [a, b] = [3 + ((w - 2) * i) / n, 3 + ((w - 2) * (i + 1)) / n];
      const deep = 14 + ((i * 7) % 5) * 3;
      c.lineTo(a, 10);
      c.quadraticCurveTo(a + 1, deep, (a + b) / 2, deep);
      c.quadraticCurveTo(b - 1, deep, b, 10);
    }
    c.lineTo(w + 1, 4);
    c.closePath();
    FRONT.fill(c, 0xfff0ec, 2, w, 0.16);
    for (let x = 14, i = 0; x < w - 6; x += 17, i++) FINE.dot(c, x, 12 + (i % 2) * 3, 2.4, 2, [ROSE, TEAL, 0x8a62b0][i % 3]);
    return cap(0xffe4e4);
  }
  if (theme === 'manorBallroom') {
    // Mother of pearl, with a scalloped edge.
    const n = Math.round(w / 24);
    for (let i = 0; i < n; i++) {
      c.beginPath();
      c.arc(2 + ((i + 0.5) * w) / n, h - 1, w / n / 2, 0, Math.PI);
      c.closePath();
      FRONT.fill(c, i % 2 ? 0xd880ac : 0xa0508c, 2 + (i * w) / n, w / n);
    }
    FRONT.box(c, 2, 2, w, h - 2, 0xe0c0e4, 6);
    for (let i = 0; i < n; i++) FINE.dot(c, 2 + ((i + 0.5) * w) / n, h * 0.6, 4, 4, i % 2 ? 0xa0508c : 0x8a9ce0);
    return cap(0xf0dcf4);
  }
  if (theme === 'manorClock') {
    FRONT.box(c, 2, 2, w, h, s.roof, 6);
    for (let x = 18, i = 0; x < w - 8; x += 30, i++) gear(c, FINE, x, h * 0.62, 8.4, 8, i % 2 ? 0x7cc8c0 : BRASS, 0.2, 3);
    return cap(0xe0b090);
  }
  // Slates outdoors, a cloth with a fringe in the hall.
  const n = Math.round(w / 20);
  const step = w / n;
  if (theme === 'manorOutside') {
    FRONT.box(c, 2, 2, w, h - 2, mix(s.roof, DEEP, 0.4), 4);
    for (let r = 1; r >= 0; r--) for (let i = 0; i < n; i++) {
      const x = 2 + i * step + (r ? step / 2 : 0);
      if (x + step > w + 4) continue;
      FINE.box(c, x + 0.6, 3 + r * 11, step - 1.2, 15, [0x5a6ca4, 0x6a7cb4, 0x64709c][(i + r) % 3], 6);
    }
  } else {
    FRONT.box(c, 2, 2, w, h - 1, s.roof, 6);
    for (let i = 0; i < n; i++) {
      FINE.box(c, 2 + i * step + step / 2 - 2, h - 1, 4, 11, CREAM, 2);
      const x = 2 + (i + 0.5) * step;
      path(c, [[x, h * 0.4], [x + 6, h * 0.62], [x, h * 0.84], [x - 6, h * 0.62]]);
      FINE.flat(c, 0xa8c4ec);
    }
  }
  cap(mix(s.roof, WHITE, 0.2));
}

/** The thin tone of footprints in the stories. */
export const MANOR_PRINT = 0x4a3a68;

/** The Mansion far away in a story or on a hill, 230 by 202, with its door at about y = 120. */
export function paintManorHome(c: C, w: number, h: number): void {
  const pen = far(0x8a7cb4, 0.12);
  c.beginPath();
  c.moveTo(0, h);
  c.bezierCurveTo(54, h - 10, 48, 118, 115, 116);
  c.bezierCurveTo(182, 118, 176, h - 10, w, h);
  c.closePath();
  c.fillStyle = gradient(c, 30, 0, 200, 0, [[0, 0x2f4a70], [0.55, 0x4f8078], [1, 0xa0b890]]);
  c.fill();
  // A path that winds up the hill.
  c.strokeStyle = css(0xd8c4c0, 0.85);
  c.lineCap = 'round';
  for (const [x0, y0, x1, y1, x2, y2, lw] of [[115, 120, 142, 134, 108, 148, 6], [108, 148, 74, 164, 120, 182, 8], [120, 182, 140, 192, 128, 202, 10]] as const) {
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(x1, y1, x2, y2);
    c.stroke();
  }
  const stone = 0x9a8ebc;
  const turret = (x: number, wide: number, top: number, rise: number): void => {
    pen.box(c, x - wide / 2, top, wide, 122 - top, stone, 1);
    pen.poly(c, [[x - wide / 2 - 5, top + 2], [x, top - rise], [x + wide / 2 + 5, top + 2]], 0x5a5c98);
    c.strokeStyle = css(0x4a4478);
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x, top - rise);
    c.lineTo(x, top - rise - 8);
    c.stroke();
  };
  pen.box(c, 66, 72, 98, 50, mix(stone, 0x7a6aa8, 0.2), 1);
  pen.poly(c, [[60, 74], [78, 48], [152, 48], [170, 74]], 0x5a5c98);
  turret(64, 24, 58, 30);
  turret(166, 26, 50, 32);
  turret(115, 32, 38, 30);
  dial(c, pen, 115, 52, 9, [10, 10], BRASS, CREAM);
  for (const [x, y] of [[59, 68], [161, 62], [161, 86], [59, 92], [82, 82], [98, 82], [126, 82], [142, 82]] as const) litWindow(c, x, y, 9, 13, EMBER, 0x4a3c6c, false, 0.5);
  roundRect(c, 107, 98, 16, 24, 8);
  c.fillStyle = css(0xa84a64);
  c.fill();
  c.fillStyle = css(0xc05070);
  path(c, [[115, 1], [132, 5], [115, 10]]);
  c.fill();
  gargoyle(c, pen, 88, 50, 13, 0xb0a4c8);
  foliage(c, [[46, 150, 9], [60, 158, 8], [176, 146, 10], [188, 160, 9], [80, 122, 5], [150, 122, 5]], [0x1f4450, 0x2f7060, 0x62a474, 0xc0dc9c], 6, 2.6);
}

/** Dust that turns in the lamplight, and one slow moth. */
export function ensureManorAir(scene: Phaser.Scene): void {
  canvasTexture(scene, 'manor-mote', 12, 12, (c) => {
    glow(c, 6, 6, 6, 0xffe4d8, 0.7);
    circle(c, 6, 6, 1.4, css(0xfff4f0));
  });
}

// ----- The elevator -----

/** The doorway is 72 by 96; the surround adds 12 at each side and 40 above: the same as FRAME in elevatorArt.ts. */
export const LIFT = { doorW: 72, doorH: 96, side: 12, top: 40, plateX: 48, plateY: 18 } as const;

/** Brass surround, lit car and an empty number plate. Stand its middle bottom on the floor. */
export function paintLiftFrame(c: C): void {
  const [w, h] = [LIFT.doorW + LIFT.side * 2, LIFT.doorH + LIFT.top];
  const pen = FRONT;
  pen.box(c, 1, 30, w - 2, h - 31, BRASS, 6);
  for (const s of [3, w - 10]) {
    pen.box(c, s, 40, 7, h - 42, mix(BRASS, WHITE, 0.2), 2);
    for (const y of [48, 88, 128]) FINE.dot(c, s + 3.5, y, 1.7, 1.7, CREAM);
  }
  const [x, y] = [LIFT.side, LIFT.top];
  // The car: rose panels, a rail and a lamp.
  c.fillStyle = gradient(c, 0, y, 0, h, [[0, 0xf0b498], [1, 0x8a4c60]]);
  c.fillRect(x, y, LIFT.doorW, LIFT.doorH);
  for (let k = 0; k < 4; k++) {
    roundRect(c, x + 4 + k * 17, y + 14, 13, 44, 3);
    c.fillStyle = css(0x9a5468, 0.6);
    c.fill();
  }
  FINE.box(c, x, y + 64, LIFT.doorW, 4, BRASS, 1);
  glow(c, w / 2, y + 7, 34, 0xffd8b0, 0.8);
  c.strokeStyle = css(edge(BRASS, 0.6));
  c.lineWidth = 3;
  c.strokeRect(x, y, LIFT.doorW, LIFT.doorH);
  // The plate sits in a round-topped crest between two curls.
  for (const s of [-1, 1]) {
    pen.wire(c, [[w / 2 + s * 24, 30], [w / 2 + s * 44, 28], [w / 2 + s * 36, 16]], mix(BRASS, WHITE, 0.1), 4, true);
    pen.oval(c, w / 2 + s * 36, 16, 3.4, 3.4, CREAM);
  }
  c.beginPath();
  c.moveTo(w / 2 - 25, 36);
  c.lineTo(w / 2 - 25, 18);
  c.quadraticCurveTo(w / 2 - 22, 3, w / 2, 2);
  c.quadraticCurveTo(w / 2 + 22, 3, w / 2 + 25, 18);
  c.lineTo(w / 2 + 25, 36);
  c.closePath();
  pen.fill(c, 0x2f7480, w / 2 - 25, 50);
  FINE.box(c, w / 2 - 19, 8, 38, 21, CREAM, 7);
}

/** One sliding leaf, half the doorway wide: teal enamel with a brass sunburst that both leaves share. The middle edge is on the right. */
export function paintLiftDoor(c: C): void {
  const [w, h] = [LIFT.doorW / 2, LIFT.doorH];
  FRONT.box(c, 0.5, 0.5, w - 1, h - 1, 0x2f8088, 1);
  c.save();
  c.beginPath();
  c.rect(2, 2, w - 3, h - 4);
  c.clip();
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (0.54 + k * 0.155);
    FINE.wire(c, [[w + Math.cos(a) * 15, h * 0.46 + Math.sin(a) * 15], [w + Math.cos(a) * 64, h * 0.46 + Math.sin(a) * 64]], BRASS, 2.2);
  }
  FRONT.oval(c, w, h * 0.46, 14, 14, BRASS);
  c.restore();
  FINE.box(c, 5, h - 15, w - 9, 8, BRASS, 2);
  FINE.bar(c, w - 3, 3, 2, h - 6, WHITE, 0.4);
}

/** The two pictures as textures: a drop-in for elevatorFrameTexture and elevatorDoorTexture in elevatorArt.ts. */
export const manorLiftFrame = (scene: Phaser.Scene): string =>
  canvasTexture(scene, 'manor-elevator-frame', LIFT.doorW + LIFT.side * 2, LIFT.doorH + LIFT.top, paintLiftFrame);
export const manorLiftDoor = (scene: Phaser.Scene): string => canvasTexture(scene, 'manor-elevator-door', LIFT.doorW / 2, LIFT.doorH, paintLiftDoor);

/** The whole elevator as one still picture, for the demos and as a prop. `open` is how far the leaves have slid, 0 to 1. */
export function paintLift(c: C, open: number, label: string): void {
  paintLiftFrame(c);
  const half = LIFT.doorW / 2;
  for (const s of [1, -1]) {
    c.save();
    c.translate(s === 1 ? LIFT.side : LIFT.side + LIFT.doorW, LIFT.top);
    c.scale(s * (1 - open * 0.84), 1);
    paintLiftDoor(c);
    c.restore();
  }
  c.fillStyle = css(0x3a2c4c);
  c.font = `bold ${half / 2}px Fredoka, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, LIFT.plateX, LIFT.plateY + 1);
}

/** Writes a floor number (or a letter, such as L) on the plate of an elevator that stands at (x, y). `font` is the game's font. */
export function writeFloorNumber(scene: Phaser.Scene, x: number, y: number, words: string, font: string): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y - (LIFT.doorH + LIFT.top) + LIFT.plateY, words, { fontFamily: font, fontSize: '18px', fontStyle: 'bold', color: '#3a2c4c' })
    .setOrigin(0.5);
}

/** Lamps that throw light on the floor: how high the flame is and how wide the light. */
export const MANOR_GLOW: Partial<Record<string, { up: number; size: number }>> = {
  wallLamp: { up: 100, size: 150 }, candelabra: { up: 116, size: 190 }, gardenLamp: { up: 118, size: 190 },
};

/** What stands on the horizon in a story: the Mansion in its garden, or the big furniture of a room. */
type Standing = { id: LandmarkId; x: number; scale?: number; up?: number };
const GARDEN: Standing[] = [
  { id: 'manorGlasshouse', x: 76, scale: 0.7 }, { id: 'manorWing', x: 404, scale: 1.02 }, { id: 'manorTopiary', x: 850, scale: 0.8 },
  { id: 'manorTopiary', x: -230, scale: 0.8 }, { id: 'manorGate', x: 1130, scale: 0.9 },
];
const room = (...ids: LandmarkId[]): Standing[] => ids.map((id, i) => ({ id, x: [30, 380, 720, -270, 1050][i % 5], scale: 0.86 }));
export const MANOR_PIECES: Record<ManorTheme, Standing[]> = {
  manorLobby: room('manorGallery', 'manorStairs', 'manorFireplace', 'manorLibrary', 'manorLibrary'),
  manorClock: room('manorTallClock', 'manorBigClock', 'manorGearWall', 'manorBellFrame', 'manorTallClock'),
  manorAttic: room('manorWardrobe', 'manorRoundWindow', 'manorDustPile', 'manorDustPile', 'manorWardrobe'),
  manorBasement: room('manorVault', 'manorJamWall', 'manorBoiler', 'manorBoiler', 'manorVault'),
  manorKitchen: room('manorDresser', 'manorGiantStove', 'manorCakeTable', 'manorCakeTable', 'manorDresser'),
  manorBallroom: room('manorAlcove', 'manorBallWindow', 'manorOrgan', 'manorBallWindow', 'manorAlcove'),
  manorOutside: GARDEN,
};
