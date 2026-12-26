/**
 * The rooms of the Mansion behind the play layer: the far wall with its ceiling, the moving layers in front of it, and
 * the big pieces that stand between them and the player. Six rooms and the garden front share one kit of shapes, and
 * each has its own palette, wall and furniture, so a floor is known at a glance.
 *
 * Everything here is paler than the play layer and has no outline. Lamps are orange cream and brass is brown, so coins
 * are the only gold thing on the screen.
 */
import { circle, css, ellipse, foliage, glow, gradient, lampString, litWindow, path, random, roundRect, softly, strand, type C } from './canvas';
import {
  barrel, bigPot, bookcase, BRASS, cake, chandelier, column, COPPER, crate, CREAM, curtain, dial, EMBER, far, flame, gargoyle, gear, IRON, JAM, jar, LEAF, moonWindow, OAK, pan,
  Pen, pendulum, pipe, PLUM, portrait, POTS, ROSE, sconce, sheeted, SLATE, stove, tallWindow, TEAL, teapot, trunk, valve, WALNUT, type ManorRoom, type ManorTheme, type Sitter,
} from './manorKit';
import { bunting, DEEP, LAYER_H, LAYER_W, mist, put, WHITE, type Landmark, type Painter } from './sceneryKit';
import { mix } from './style';

/** The colour of the air in each room: far things fade towards it. */
export const MANOR_AIR: Record<ManorTheme, number> = {
  manorLobby: 0x4a5c94, manorClock: 0x3f7a84, manorAttic: 0x6c5a70, manorBasement: 0x4c7270, manorKitchen: 0xa86a70, manorBallroom: 0x745088, manorOutside: 0x7a6aa4,
};
/** How strongly the tint lies over the landmarks. Busy rooms get a little more air. */
export const MANOR_VEIL: Record<ManorTheme, number> = {
  manorLobby: 0.14, manorClock: 0.16, manorAttic: 0.12, manorBasement: 0.12, manorKitchen: 0.16, manorBallroom: 0.16, manorOutside: 0.06,
};

const pens: Record<ManorTheme, { back: Pen; mid: Pen; near: Pen; mark: Pen }> = Object.fromEntries(
  Object.entries(MANOR_AIR).map(([theme, air]) => [theme, { back: far(air, 0.72), mid: far(air, 0.5), near: far(mix(air, DEEP, 0.3), 0.5), mark: far(air, 0.16) }]),
) as never;

// ----- The far wall: a still picture as wide as the screen -----

interface Wall { top: number; mid: number; low: number; ceiling: number; trim: number }
export const WALLPAPER: Record<ManorRoom, Wall> = {
  manorLobby: { top: 0x27346c, mid: 0x44589c, low: 0x5a70ac, ceiling: 0x6a4a50, trim: 0x9a7468 },
  manorClock: { top: 0x1c4456, mid: 0x2f7480, low: 0x4a9094, ceiling: 0x24485c, trim: 0x8a7464 },
  manorAttic: { top: 0x3f2c40, mid: 0x6c4a4c, low: 0x86645c, ceiling: 0x442e40, trim: 0x7c5850 },
  manorBasement: { top: 0x233f48, mid: 0x47686a, low: 0x5c807c, ceiling: 0x2c4850, trim: 0x74908c },
  manorKitchen: { top: 0xd8b0a4, mid: 0xb87874, low: 0x9c545c, ceiling: 0x8a4a54, trim: 0xe4c4b4 },
  manorBallroom: { top: 0x3f2a5c, mid: 0x68427c, low: 0x7c5090, ceiling: 0x5a3c6c, trim: 0xc09878 },
};

/** The ceiling line all rooms share: beams end on, a cornice of small blocks, and the shade under it. */
function ceiling(c: C, w: number, look: Wall, high = 34): void {
  c.fillStyle = gradient(c, 0, 0, 0, high, [[0, mix(look.ceiling, DEEP, 0.4)], [1, look.ceiling]]);
  c.fillRect(0, 0, w, high);
  for (let x = 10; x < w; x += 64) {
    roundRect(c, x, high - 15, 26, 13, 2);
    c.fillStyle = gradient(c, x, 0, x + 26, 0, [[0, mix(look.trim, DEEP, 0.44)], [1, mix(look.trim, WHITE, 0.06)]]);
    c.fill();
  }
  c.fillStyle = gradient(c, 0, high, 0, high + 9, [[0, mix(look.trim, WHITE, 0.26)], [1, mix(look.trim, DEEP, 0.3)]]);
  c.fillRect(0, high - 1, w, 9);
  c.fillStyle = gradient(c, 0, high + 8, 0, high + 60, [[0, DEEP, 0.4], [1, DEEP, 0]]);
  c.fillRect(0, high + 8, w, 52);
}

/** Pale shafts of light that fall into the room from the upper right. */
function shafts(c: C, w: number, h: number, colour: number, strength: number, at = 0.75): void {
  softly(c, w, h, 5, (s) => {
    s.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = w * at - 330 + i * 120;
      const wide = 30 + ((i * 37) % 40);
      path(s, [[x + 210, 30], [x + 210 + wide, 30], [x + wide * 2, h], [x - wide, h]]);
      s.fillStyle = gradient(s, 0, 30, 0, h, [[0, colour, strength], [0.6, colour, strength * 0.6], [1, colour, 0]]);
      s.fill();
    }
  });
}

/** One little figure of damask wallpaper. */
function damask(c: C, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y - s);
  c.quadraticCurveTo(x + s * 0.7, y - s * 0.3, x, y + s);
  c.quadraticCurveTo(x - s * 0.7, y - s * 0.3, x, y - s);
  for (const d of [-1, 1]) {
    c.moveTo(x + d * s * 0.24, y + s * 0.4);
    c.quadraticCurveTo(x + d * s, y + s * 0.2, x + d * s * 0.74, y - s * 0.5);
    c.quadraticCurveTo(x + d * s * 0.5, y + s * 0.1, x + d * s * 0.24, y + s * 0.4);
  }
  c.fill();
}

/** Square tiles with pale joints. */
function tiles(c: C, x0: number, y0: number, w: number, h: number, size: number, colours: readonly number[], joint: number): void {
  c.fillStyle = css(joint);
  c.fillRect(x0, y0, w, h);
  for (let y = y0, r = 0; y < y0 + h; y += size, r++) for (let x = x0, k = 0; x < x0 + w; x += size, k++) {
    const tone = colours[(k * 7 + r * 5) % colours.length];
    c.fillStyle = gradient(c, x, y + size, x + size, y, [[0, mix(tone, DEEP, 0.1)], [1, mix(tone, WHITE, 0.14)]]);
    c.fillRect(x + 1, y + 1, size - 2, Math.min(size - 2, y0 + h - y));
  }
}

/** Fine stones of a vaulted wall. */
function stones(c: C, x0: number, y0: number, w: number, h: number, colour: number, seed: number, wide = 46, high = 22, strength = 0.12): void {
  const rand = random(seed);
  for (let y = y0, r = 0; y < y0 + h; y += high, r++) for (let x = x0 - (r % 2) * wide * 0.5; x < x0 + w; x += wide) {
    roundRect(c, x + 1, y + 1, wide - 2, high - 2, 4);
    c.fillStyle = css(rand() > 0.5 ? mix(colour, WHITE, 0.4) : mix(colour, DEEP, 0.6), strength * (0.4 + rand()));
    c.fill();
  }
}

/** Paints the far wall of a room. It takes the place of the sky. */
export function paintRoom(c: C, theme: ManorRoom, w: number, h: number): void {
  const look = WALLPAPER[theme];
  const { back, mid } = pens[theme];
  c.fillStyle = gradient(c, 0, 0, 0, 440, [[0, look.top], [0.5, look.mid], [1, look.low]]);
  c.fillRect(0, 0, w, h);
  const every = (step: number, from: number, draw: (x: number, i: number) => void): void => {
    for (let x = from, i = 0; x < w + step; x += step, i++) draw(x, i);
  };
  if (theme === 'manorLobby') {
    // Striped paper with a woven figure, and tall windows with the evening behind them.
    every(64, 0, (x) => {
      c.fillStyle = css(WHITE, 0.045);
      c.fillRect(x, 40, 32, h);
    });
    c.fillStyle = css(0xb8c4f0, 0.13);
    every(64, 16, (x, i) => {
      for (let y = 78 + (i % 2) * 34; y < 430; y += 68) damask(c, x, y, 15);
    });
    every(412, 210, (x) => {
      tallWindow(c, back, x - 42, 92, 84, 190, CREAM, [0x5a74b4, 0xd8a0ac]);
      for (const s of [-1, 1] as const) curtain(c, back, x + s * 66, 82, 54, 214, 0xa84a60, s);
      back.box(c, x - 74, 74, 148, 9, BRASS, 4);
      c.globalCompositeOperation = 'screen';
      glow(c, x, 200, 170, 0xe89a80, 0.22);
      c.globalCompositeOperation = 'source-over';
    });
    ceiling(c, w, look);
    shafts(c, w, h, 0xffc8a0, 0.1);
  } else if (theme === 'manorClock') {
    // Riveted panels, and the backs of wheels that turn who knows what.
    every(128, 0, (x, i) => {
      c.fillStyle = css(i % 2 ? WHITE : DEEP, 0.05);
      c.fillRect(x, 0, 128, h);
      c.fillStyle = css(DEEP, 0.2);
      c.fillRect(x, 0, 2, h);
      for (let y = 60; y < 430; y += 26) circle(c, x + 9, y, 2, css(0xb8dcd8, 0.26));
    });
    for (const [x, y, r, n, t] of [[0.09, 300, 120, 20, 0.1], [0.3, 170, 76, 14, 0.3], [0.44, 300, 104, 18, 0], [0.9, 336, 132, 22, 0.2], [0.985, 150, 70, 13, 0.1], [0.56, 92, 46, 10, 0.4]] as const) gear(c, far(look.mid, 0.72), x * w, y, r, n, 0x8ab0ac, t, 6);
    // The great dial, seen from behind, with the evening shining through it.
    const [dx, dy, r] = [w * 0.7, 196, 128];
    glow(c, dx, dy, r * 2.4, 0xffb890, 0.36);
    circle(c, dx, dy, r + 13, css(mix(look.mid, 0x8a6a60, 0.55)));
    circle(c, dx, dy, r, gradient(c, 0, dy - r, 0, dy + r, [[0, 0xb8dcd8], [0.6, 0xe8d4cc], [1, 0xf0b8a4]]));
    dial(c, far(0xd0d0cc, 0.42), dx, dy, r * 0.99, [10, 9], 0x9ababa, 0xe8dcd4);
    ceiling(c, w, look, 30);
    shafts(c, w, h, 0xbfe8e0, 0.09, 0.72);
  } else if (theme === 'manorAttic') {
    // Boards that follow the slope of the roof, with rafters leaning in from both sides.
    c.save();
    c.strokeStyle = css(DEEP, 0.2);
    c.lineWidth = 2;
    c.beginPath();
    for (let y = -40; y < 440; y += 26) {
      c.moveTo(0, y + 120);
      c.lineTo(w / 2, y - 40);
      c.lineTo(w, y + 120);
    }
    c.stroke();
    c.restore();
    const beam = (x0: number, y0: number, x1: number, y1: number, wide: number, tone: number): void => {
      const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
      const [ox, oy] = [Math.cos(a) * wide * 0.5, Math.sin(a) * wide * 0.5];
      path(c, [[x0 - ox, y0 - oy], [x1 - ox, y1 - oy], [x1 + ox, y1 + oy], [x0 + ox, y0 + oy]]);
      c.fillStyle = gradient(c, x0 - ox, y0 - oy, x0 + ox, y0 + oy, [[0, mix(tone, WHITE, 0.14)], [0.3, tone], [1, mix(tone, DEEP, 0.4)]]);
      c.fill();
    };
    moonWindow(c, far(look.mid, 0.3), w * 0.68, 176, 66, OAK, [0x40589c, 0x8aa8dc]);
    c.globalCompositeOperation = 'screen';
    glow(c, w * 0.68, 176, 250, 0x8aa8ec, 0.4);
    c.globalCompositeOperation = 'source-over';
    every(214, 60, (x) => {
      const lean = (x - w / 2) * 0.3;
      beam(x + lean * 0.4, 440, x - lean * 0.5, -10, 20, 0x74504e);
    });
    beam(-10, 126, w * 0.5, -34, 30, 0x7a5450);
    beam(w * 0.5, -34, w + 10, 126, 30, 0x7a5450);
    beam(-10, 84, w + 10, 84, 22, 0x84605a);
    softly(c, w, h, 4, (s) => {
      // Moonlight lying across the dust.
      s.globalCompositeOperation = 'lighter';
      path(s, [[w * 0.64, 140], [w * 0.72, 214], [w * 0.5, 440], [w * 0.26, 440]]);
      s.fillStyle = gradient(s, w * 0.68, 176, w * 0.4, 440, [[0, 0x9ab4f0, 0.34], [1, 0x9ab4f0, 0.04]]);
      s.fill();
    });
    const rand = random(41);
    for (let i = 0; i < 60; i++) circle(c, w * (0.3 + rand() * 0.44), 130 + rand() * 300, 0.7 + rand(), css(0xdce6ff, 0.16 + rand() * 0.3));
  } else if (theme === 'manorBasement') {
    stones(c, 0, 0, w, h, look.mid, 7);
    // Vaults, one behind the other, each with a darker bay inside.
    every(300, 40, (x, i) => {
      c.beginPath();
      c.moveTo(x - 104, 440);
      c.lineTo(x - 104, 214);
      c.arc(x, 214, 104, Math.PI, 0);
      c.lineTo(x + 104, 440);
      c.closePath();
      c.fillStyle = gradient(c, 0, 110, 0, 430, [[0, 0x1d3a44], [0.6, 0x2f5258], [1, 0x446a68]]);
      c.fill();
      c.save();
      c.clip();
      stones(c, x - 104, 110, 208, 330, 0x2f5258, 11 + i, 36, 18, 0.1);
      glow(c, x + (i % 2 ? 30 : -34), 300, 120, 0xff9a5a, 0.24);
      const pen = far(0x2f5258, 0.7);
      if (i % 3 === 0) for (const [bx, by] of [[-40, 430], [24, 430], [-8, 372]]) {
        pen.oval(c, x + bx, by - 30, 32, 30, OAK);
        pen.oval(c, x + bx, by - 30, 24, 22, mix(OAK, DEEP, 0.2));
      } else if (i % 3 === 1) bookcase(c, pen, x, 430, 120, 170, WALNUT, 4, 5);
      c.restore();
      // The ring of stones round the arch.
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI + (k / 12) * Math.PI;
        c.save();
        c.translate(x + Math.cos(a) * 112, 214 + Math.sin(a) * 112);
        c.rotate(a);
        roundRect(c, -12, -13, 24, 26, 4);
        c.fillStyle = css(mix(look.trim, k % 2 ? DEEP : WHITE, k % 2 ? 0.16 : 0.06));
        c.fill();
        c.restore();
      }
      for (const s of [-1, 1]) for (let y = 230; y < 440; y += 28) {
        roundRect(c, x + s * 112 - 12, y, 24, 26, 4);
        c.fillStyle = css(mix(look.trim, (y / 28) % 2 < 1 ? DEEP : WHITE, 0.1));
        c.fill();
      }
    });
    // Pipes under the ceiling, above everything the player does.
    for (const [y, t, colour] of [[52, 13, COPPER], [74, 9, 0x5f9a8c]] as const) {
      pipe(c, far(look.mid, 0.44), [[-20, y], [w + 20, y]], t, colour);
      every(190, 70 + y, (x) => far(look.mid, 0.34).box(c, x, y - t * 0.8, 9, t * 1.6, colour, 2));
    }
    c.fillStyle = gradient(c, 0, 0, 0, 130, [[0, DEEP, 0.5], [1, DEEP, 0]]);
    c.fillRect(0, 0, w, 130);
  } else if (theme === 'manorKitchen') {
    // Cream tiles above, brick red below: the play layer stands in front of the red.
    tiles(c, 0, 30, w, 176, 32, [0xdcb8aa, 0xd8b0a4, 0xe0beb0, 0xd4aaa0], 0xc89a92);
    tiles(c, 0, 206, w, h - 206, 32, [0xa4606a, 0x9c5862, 0xac6870, 0xa05c68], 0x884a56);
    c.fillStyle = gradient(c, 0, 30, 0, 206, [[0, 0x8a4a54, 0.34], [1, 0x8a4a54, 0.06]]);
    c.fillRect(0, 30, w, 176);
    // A band of red and cream checks between them.
    for (let x = 0, i = 0; x < w; x += 16, i++) {
      c.fillStyle = css(i % 2 ? 0xe4c8b8 : 0xb05460);
      c.fillRect(x, 198, 16, 8);
      c.fillStyle = css(i % 2 ? 0xb05460 : 0xe4c8b8);
      c.fillRect(x, 206, 16, 8);
    }
    every(430, 236, (x) => {
      tallWindow(c, far(0xd8b0a4, 0.4), x - 54, 66, 108, 122, 0xf4e4d4, [0x7a80b8, 0xf4bca4], false);
      foliage(c, [[x - 34, 184, 10], [x - 12, 182, 12], [x + 14, 184, 11], [x + 36, 183, 10]], [0x5a7a68, 0x7a9a74, 0xa4b88a, 0xd0d8b0], 5, 3);
      for (const s of [-1, 1] as const) curtain(c, far(0xd8b0a4, 0.34), x + s * 74, 58, 60, 128, 0xc85a68, s, CREAM);
      far(0xd8b0a4, 0.2).box(c, x - 84, 52, 168, 7, 0xb4705c, 3);
      far(0xc89a92, 0.2).box(c, x - 74, 190, 148, 9, 0xf0dccc, 3);
    });
    ceiling(c, w, look, 28);
    shafts(c, w, h, 0xffe0c0, 0.09);
  } else {
    // Panels of plum silk between tall windows, with the blue evening outside.
    c.fillStyle = css(0xd8b4e4, 0.09);
    every(52, 12, (x, i) => {
      for (let y = 74 + (i % 2) * 30; y < 430; y += 60) damask(c, x, y, 13);
    });
    every(270, 90, (x, i) => {
      const p = far(look.mid, 0.4);
      tallWindow(c, p, x - 50, 72, 100, 300, 0xd8c4d8, [0x3a4a94, 0x9a86c8]);
      const rand = random(i + 5);
      for (let k = 0; k < 12; k++) circle(c, x - 44 + rand() * 88, 104 + rand() * 120, 0.8 + rand() * 0.8, css(0xe8e4ff, 0.7));
      for (const s of [-1, 1] as const) curtain(c, p, x + s * 80, 62, 62, 330, 0xb04a80, s, 0xb89090);
      p.box(c, x - 92, 54, 184, 10, 0xa88088, 5);
      // The scalloped pelmet.
      for (let k = 0; k < 6; k++) {
        c.beginPath();
        c.arc(x - 70 + k * 28, 62, 14, 0, Math.PI);
        p.flat(c, k % 2 ? 0x9a4474 : 0xb85488);
      }
    });
    every(270, 225, (x) => column(c, far(look.mid, 0.5), x, 46, 440, 30, 0xe0d0e0, 0xb89498));
    ceiling(c, w, look, 32);
    c.globalCompositeOperation = 'screen';
    for (const at of [0.22, 0.62, 0.95]) glow(c, w * at, 150, 230, 0xd880a0, 0.2);
    c.globalCompositeOperation = 'source-over';
    void mid;
  }
}

// ----- The moving layers -----

/** Panelling along the foot of a layer: a rail, panels and a shade towards the floor. */
function panelling(c: C, top: number, rail: number, face: number, step: number, inset = 0.72): void {
  c.fillStyle = gradient(c, 0, top, 0, LAYER_H, [[0, face], [1, mix(face, DEEP, 0.24)]]);
  c.fillRect(0, top, LAYER_W, LAYER_H - top);
  for (let x = 0; x < LAYER_W; x += step) {
    const w = step * inset;
    roundRect(c, x + (step - w) / 2, top + 16, w, LAYER_H, 3);
    c.fillStyle = css(DEEP, 0.12);
    c.fill();
    roundRect(c, x + (step - w) / 2 + 3, top + 19, w - 3, LAYER_H, 3);
    c.fillStyle = css(mix(face, WHITE, 0.1));
    c.fill();
  }
  c.fillStyle = gradient(c, 0, top, 0, top + 9, [[0, mix(rail, WHITE, 0.3)], [1, mix(rail, DEEP, 0.24)]]);
  c.fillRect(0, top, LAYER_W, 9);
}

/** The floor of the room, running back towards the wall. */
function floorBand(c: C, top: number, near: number, away: number): void {
  c.fillStyle = gradient(c, 0, top, 0, LAYER_H, [[0, away], [0.3, near], [1, mix(near, DEEP, 0.3)]]);
  c.fillRect(0, top, LAYER_W, LAYER_H - top);
  c.fillStyle = css(WHITE, 0.16);
  c.fillRect(0, top, LAYER_W, 2);
}

const spread = (n: number, from: number, draw: (x: number, i: number) => void): void => {
  for (let i = 0; i < n; i++) draw(from + (i * LAYER_W) / n, i);
};

const SITTERS: readonly Sitter[] = ['cat', 'pumpkin', 'snowman', 'cactus', 'owl', 'hen', 'cube', 'balloon', 'bat', 'ladder'];

type Pens = (typeof pens)[ManorTheme];
/** Each room gives its four layers: far panelling, things on the wall, furniture along the skirting, and the floor. */
function room(theme: ManorRoom, wall: (c: C, q: Pens) => void, low: (c: C, q: Pens) => void, face: number, rail: number, step: number): Painter[] {
  const q = pens[theme];
  const air = MANOR_AIR[theme];
  return [
    (c) => {
      panelling(c, 196, mix(rail, air, 0.6), mix(face, air, 0.62), step * 0.75);
      mist(c, air, 200, 0.3);
    },
    (c) => {
      wall(c, q);
      panelling(c, 176, mix(rail, air, 0.44), mix(face, air, 0.46), step);
      mist(c, air, 190, 0.24);
    },
    (c) => {
      low(c, q);
      floorBand(c, 170, mix(face, air, 0.4), mix(air, WHITE, 0.1));
      mist(c, air, 130, 0.34);
    },
    (c, p) => {
      floorBand(c, 124, p.close, mix(p.close, air, 0.5));
    },
  ];
}

const LOBBY = room('manorLobby', (c, q) => {
  // A long row of ancestors, between pilasters with lamps.
  spread(4, 128, (x) => put(c, x, 60, (c) => column(c, q.mid, 0, 0, 190, 26, 0x9a6a5c, 0xb48878)));
  spread(8, 40, (x, i) => put(c, x, 60, (c) => {
    const [w, h] = i % 2 ? [54, 66] : [64, 78];
    portrait(c, far(MANOR_AIR.manorLobby, 0.4), SITTERS[(i * 3) % SITTERS.length], -w / 2, 60 + (i % 2) * 16, w, h, i % 3 ? 0xa87860 : 0x8a5c74, [0x3f6a84, 0x6a4a80, 0x4a7a6c][i % 3]);
  }));
  spread(4, 128, (x) => put(c, x, 70, (c) => sconce(c, far(MANOR_AIR.manorLobby, 0.2), 4, 64, 13)));
}, (c, q) => {
  spread(3, 60, (x, i) => put(c, x, 150, (c) => {
    // Velvet benches and big vases.
    q.near.box(c, -60, 128, 120, 20, 0xb04a60, 8);
    q.near.box(c, -60, 98, 120, 34, 0xa04258, 10);
    for (const s of [-48, 42]) q.near.box(c, s, 146, 7, 28, WALNUT, 2);
    bigPot(c, q.near, 116, 176, 38, 40, POTS.plain);
    foliage(c, [[106, 124, 15], [128, 118, 17], [116, 104, 14]], LEAF.map((t) => q.near.tone(t)), i + 4, 3.4);
  }));
}, 0x7a5054, 0xa87c70, 128);

const CLOCK = room('manorClock', (c, q) => {
  spread(4, 60, (x, i) => put(c, x, 130, (c) => {
    // Trains of wheels on an iron post, with a pendulum below.
    q.mid.box(c, -7, 0, 14, 190, 0x4a6478, 1);
    gear(c, q.mid, i % 2 ? 26 : -20, 74, 48, 13, BRASS, 0.1 * i, 5);
    gear(c, q.mid, i % 2 ? -36 : 44, 118, 30, 9, 0x5fb0a8, 0.24, 4);
    gear(c, q.mid, i % 2 ? 72 : -66, 122, 22, 8, COPPER, 0.1, 4);
  }));
  spread(2, 190, (x, i) => put(c, x, 60, (c) => dial(c, far(MANOR_AIR.manorClock, 0.4), 0, 86, 40, [i ? 4 : 7, 20], 0x9c7460, 0xf0e4d8, true)));
}, (c, q) => {
  spread(4, 20, (x, i) => put(c, x, 120, (c) => {
    // Boxes of springs, and a small stair for the clock keeper.
    q.near.box(c, -40, 120, 80, 56, 0x3f6474, 4);
    for (let k = 0; k < 4; k++) q.near.oval(c, -26 + k * 17, 118, 7, 9, i % 2 ? COPPER : 0x5fb0a8);
    gear(c, q.near, 92, 148, 28, 9, i % 2 ? BRASS : 0x5fb0a8, 0.2, 5);
  }));
}, 0x35606c, 0x9a7a68, 96);

const ATTIC = room('manorAttic', (c, q) => {
  spread(4, 100, (x, i) => put(c, x, 110, (c) => {
    // Posts with a brace, and things hung on nails.
    q.mid.box(c, -9, 0, 18, 190, 0x9a6c58, 2);
    q.mid.poly(c, [[9, 74], [9, 56], [70, 0], [88, 0]], 0x9a6c58);
    if (i % 2) portrait(c, far(MANOR_AIR.manorAttic, 0.42), SITTERS[(i * 2 + 3) % 10], 42, 74, 56, 66, 0x8a6860, 0x5a5c80);
    else {
      // An old kite, and a straw hat.
      q.mid.poly(c, [[70, 60], [98, 96], [70, 146], [44, 96]], 0x6a86b0);
      q.mid.poly(c, [[70, 60], [98, 96], [70, 96]], 0xc07a80);
      q.mid.poly(c, [[44, 96], [70, 96], [70, 146]], 0xc07a80);
    }
  }));
}, (c, q) => {
  spread(2, 40, (x, i) => {
    put(c, x, 130, (c) => sheeted(c, q.near, 0, 176, 120, 78, i ? 'sofa' : 'chair', 0xd4c8dc));
    put(c, x + 170, 120, (c) => {
      trunk(c, q.near, 0, 176, 88, 54, i ? 0x8a5c50 : 0x5c6c94);
      crate(c, q.near, 74, 176, 44, 40);
      crate(c, q.near, 70, 136, 34, 28, 0xc09074);
    });
    put(c, x + 330, 100, (c) => sheeted(c, q.near, 0, 176, 62, 118, 'lamp', 0xccc0d8));
  });
}, 0x7a5450, 0x9a7060, 72);

const BASEMENT = room('manorBasement', (c, q) => {
  spread(4, 60, (x, i) => put(c, x, 130, (c) => {
    // Pipes that come down, turn and go up again, and shelves of jam.
    pipe(c, q.mid, [[-30, 0], [-30, 92], [i % 2 ? 10 : -56, 92], [i % 2 ? 10 : -56, 190]], 12, i % 2 ? 0x5fa08c : COPPER);
    if (i % 2) valve(c, q.mid, -30, 52, 16, 0xb86a60);
    for (const y of [92, 138]) {
      q.mid.box(c, 36, y, 88, 6, OAK, 2);
      for (let k = 0; k < 4; k++) jar(c, q.mid, 50 + k * 20, y, 14, 24 + ((k + i) % 2) * 5, [JAM, 0x7a4a9a, 0xb8744a, 0x4a9a6a][(k + i) % 4]);
    }
  }));
  spread(4, 190, (x) => put(c, x, 70, (c) => sconce(c, far(MANOR_AIR.manorBasement, 0.2), 0, 74, 12, IRON)));
}, (c, q) => {
  spread(3, 60, (x, i) => put(c, x, 160, (c) => {
    barrel(c, q.near, -46, 176, 66, 78, 0xa87860);
    barrel(c, q.near, 26, 176, 58, 66, 0x9a6c58);
    crate(c, q.near, 100, 176, 60, 44, i % 2 ? 0x9c7c60 : 0xb08464);
    foliage(c, [[86, 130, 9], [102, 127, 10], [116, 131, 9]], i % 2 ? [0x5a3044, 0x9a4054, 0xc8606c, 0xf0a0a0].map((t) => q.near.tone(t)) : LEAF.map((t) => q.near.tone(t)), 3 + i, 4);
  }));
}, 0x4a6464, 0x7a9490, 84);

const KITCHEN = room('manorKitchen', (c, q) => {
  spread(4, 40, (x, i) => put(c, x, 130, (c) => {
    if (i % 2) {
      // A shelf of plates and cups.
      for (const y of [84, 136]) {
        q.mid.box(c, -56, y, 124, 7, 0xb4705c, 2);
        for (let k = 0; k < 4; k++) {
          if (y < 100) {
            q.mid.oval(c, -38 + k * 30, y - 15, 13, 14, k % 2 ? 0xf4e4d8 : 0xc4646c);
            q.mid.oval(c, -38 + k * 30, y - 15, 7, 8, k % 2 ? 0xc4646c : 0xf4e4d8);
          } else q.mid.box(c, -46 + k * 30, y - 15, 15, 15, k % 2 ? 0x6aa09c : 0xf4e4d8, 4);
        }
      }
      return;
    }
    // A rail of copper pans.
    q.mid.box(c, -70, 40, 150, 6, 0x6a4a5c, 3);
    for (let k = 0; k < 5; k++) pan(c, q.mid, -56 + k * 30, 44, 24 + ((k * 7) % 3) * 5);
  }));
}, (c, q) => {
  spread(2, 60, (x, i) => {
    put(c, x, 180, (c) => {
      // Cupboards with a teapot and a cake on top.
      q.near.box(c, -130, 104, 260, 76, 0xe8d0c4, 4);
      q.near.box(c, -138, 96, 276, 11, 0xb4705c, 3);
      for (let k = 0; k < 4; k++) {
        q.near.box(c, -122 + k * 62, 114, 54, 56, 0xdcc0b4, 3);
        q.near.dot(c, -122 + k * 62 + 46, 142, 3, 3, 0x8a4a54);
      }
      teapot(c, q.near, -78, 97, 46, i ? 0x6aa09c : 0xc4646c);
      cake(c, q.near, 40, 97, 60, 2 + i);
    });
    put(c, x + 250, 100, (c) => {
      q.near.oval(c, -20, 148, 30, 32, 0xe8dccc);
      q.near.oval(c, 32, 154, 25, 26, 0xe0d0c0);
      q.near.box(c, -32, 112, 24, 9, 0xc4646c, 3);
    });
  });
}, 0x9c5862, 0xe0c0b0, 96);

const BALLROOM = room('manorBallroom', (c, q) => {
  spread(4, 70, (x, i) => put(c, x, 120, (c) => {
    // Tall mirrors that hold a little of the light, with a lamp on each side.
    c.beginPath();
    c.ellipse(0, 86, 42, 66, 0, 0, Math.PI * 2);
    q.mid.fill(c, 0xb08c94, -42, 84);
    c.beginPath();
    c.ellipse(0, 86, 35, 58, 0, 0, Math.PI * 2);
    c.fillStyle = gradient(c, -30, 140, 30, 30, [[0, q.mid.tone(0x5a4a90)], [0.6, q.mid.tone(0x9a90cc)], [1, q.mid.tone(0xd8d0f0)]]);
    c.fill();
    for (const s of [-1, 1]) sconce(c, far(MANOR_AIR.manorBallroom, 0.24), s * 66 + 6, 70, 11, 0xa88088);
    q.mid.oval(c, 0, 18, 14, 9, 0xb08c94);
    if (i % 2) for (const s of [-1, 1]) q.mid.oval(c, s * 40, 34, 7, 7, 0xb08c94);
  }));
}, (c, q) => {
  spread(3, 30, (x, i) => put(c, x, 170, (c) => {
    // Little chairs with heart backs, and tables under long cloths.
    for (const s of [-1, 1]) {
      q.near.oval(c, s * 78 - 8, 116, 13, 14, 0xb04a80);
      q.near.oval(c, s * 78 + 8, 116, 13, 14, 0xb04a80);
      q.near.box(c, s * 78 - 22, 138, 44, 9, 0xc05c90, 4);
      for (const d of [-18, 14]) q.near.box(c, s * 78 + d, 146, 4, 30, 0xa88088, 1);
    }
    q.near.poly(c, [[-34, 126], [34, 126], [42, 178], [-42, 178]], 0xe0cce4);
    q.near.oval(c, 0, 126, 35, 6, 0xf0e4f4);
    foliage(c, [[-8, 110, 9], [8, 108, 10], [0, 100, 8]], [0x5a3468, 0x9a5088, 0xd080ac, 0xf8ccdc].map((t) => q.near.tone(t)), 6 + i, 3.2);
  }));
}, 0x6a4478, 0xa88490, 118);

/** The garden front at dusk: hills and a village far below, clipped hedges, and the lamps of the drive. */
const OUTSIDE: Painter[] = [
  (c, p) => {
    for (const [k, base, amp, tone] of [[2, 150, 26, 0.7], [3, 184, 18, 0.45]] as const) {
      c.beginPath();
      c.moveTo(0, LAYER_H);
      for (let x = 0; x <= LAYER_W; x += 8) c.lineTo(x, base - Math.sin((x / LAYER_W) * Math.PI * 2 * k + k) * amp - Math.sin((x / LAYER_W) * Math.PI * 2 * (k * 2 + 1)) * amp * 0.3);
      c.lineTo(LAYER_W, LAYER_H);
      c.fillStyle = gradient(c, 0, base - amp, 0, LAYER_H, [[0, mix(p.hillFar, p.haze, tone)], [1, mix(p.hillFar, p.haze, tone * 0.6)]]);
      c.fill();
    }
    mist(c, p.haze, 170, 0.4);
  },
  (c, p) => {
    c.beginPath();
    c.moveTo(0, LAYER_H);
    for (let x = 0; x <= LAYER_W; x += 8) c.lineTo(x, 146 - Math.sin((x / LAYER_W) * Math.PI * 4 + 1) * 12);
    c.lineTo(LAYER_W, LAYER_H);
    c.fillStyle = gradient(c, 0, 130, 0, LAYER_H, [[0, p.ridge], [1, mix(p.ridge, DEEP, 0.2)]]);
    c.fill();
    // The village the hero came through, with its lights on.
    const rand = random(12);
    for (let i = 0; i < 26; i++) {
      const [x, y, s] = [rand() * LAYER_W, 150 + rand() * 40, 11 + rand() * 10];
      put(c, x, 30, (c) => {
        c.fillStyle = css(mix(0x7a628c, p.haze, 0.2));
        c.fillRect(-s * 0.6, y - s * 0.7, s * 1.2, s * 0.9);
        path(c, [[-s * 0.8, y - s * 0.7], [0, y - s * 1.5], [s * 0.8, y - s * 0.7]]);
        c.fillStyle = css(mix(i % 2 ? 0x5a4a80 : 0x8a5074, p.haze, 0.14));
        c.fill();
        if (i % 3) litWindow(c, -s * 0.16, y - s * 0.5, s * 0.32, s * 0.36, EMBER, 0x4a3868, false, 0.5);
      });
    }
    mist(c, p.haze, 176, 0.4);
  },
  (c, p) => {
    // Hedges cut into balls, cones and one patient cat.
    const tones = [mix(p.hillNear, DEEP, 0.3), p.hillNear, mix(p.hillNear, 0x8ac0a0, 0.3), mix(p.hillNear, 0xf0c8b0, 0.4)];
    spread(5, 40, (x, i) => put(c, x, 90, (c) => {
      if (i % 3 === 0) foliage(c, [[0, 104, 26], [0, 140, 34], [0, 72, 16]], tones, 4 + i, 4);
      else if (i % 3 === 1) foliage(c, [[0, 78, 9], [0, 94, 15], [0, 114, 21], [0, 138, 28]], tones, 9 + i, 4);
      else {
        foliage(c, [[0, 144, 32], [6, 104, 20], [40, 136, 9], [46, 118, 8], [44, 100, 7]], tones, 7, 4);
        for (const s of [-1, 1]) {
          path(c, [[6 + s * 6, 90], [6 + s * 15, 72], [6 + s * 19, 94]]);
          c.fillStyle = css(tones[1]);
          c.fill();
        }
      }
    }));
    const hedge: [number, number, number][] = [];
    for (let i = 0; i <= 40; i++) hedge.push([i * (LAYER_W / 40), 160, 19]);
    foliage(c, hedge, tones, 31, 4.2);
    c.fillStyle = css(tones[0]);
    c.fillRect(0, 164, LAYER_W, LAYER_H);
    mist(c, p.haze, 130, 0.3);
  },
  (c, p) => {
    // A low balustrade with urns.
    c.fillStyle = css(p.close);
    c.fillRect(0, 128, LAYER_W, LAYER_H);
    const stone = mix(p.close, 0x9a8cb8, 0.5);
    for (let x = 8; x < LAYER_W; x += 32) {
      ellipse(c, x + 8, 112, 7, 13, css(stone));
      c.fillStyle = css(stone);
      c.fillRect(x + 4, 94, 8, 32);
    }
    c.fillStyle = css(mix(stone, WHITE, 0.24));
    c.fillRect(0, 88, LAYER_W, 8);
    c.fillStyle = css(stone);
    c.fillRect(0, 122, LAYER_W, 8);
    spread(4, 100, (x, i) => put(c, x, 40, (c) => {
      c.fillStyle = css(stone);
      c.fillRect(-15, 82, 30, 48);
      c.fillStyle = css(mix(stone, WHITE, 0.24));
      c.fillRect(-18, 78, 36, 6);
      foliage(c, [[-9, 62, 10], [8, 60, 11], [0, 52, 10]], [mix(p.close, DEEP, 0.2), 0x2f5a64, 0x5a8a7c, 0xa8c49c], 3 + i, 3.2);
    }));
  },
];

export const MANOR_LAYERS: Record<ManorTheme, Painter[]> = {
  manorLobby: LOBBY, manorClock: CLOCK, manorAttic: ATTIC, manorBasement: BASEMENT, manorKitchen: KITCHEN, manorBallroom: BALLROOM, manorOutside: OUTSIDE,
};

// ----- The big pieces between the wall and the player -----

/** A hanging piece: tall enough that its chain always reaches past the top of the view. */
const hung = (w: number, draw: (c: C, pen: Pen, foot: number) => void, theme: ManorTheme): Landmark => ({ w, h: 460, draw: (c) => draw(c, pens[theme].mark, 460) });
const piece = (theme: ManorTheme, w: number, h: number, draw: (c: C, pen: Pen, w: number, h: number) => void): Landmark => ({ w, h, draw: (c) => draw(c, pens[theme].mark, w, h) });

export const MANOR_LANDMARKS = {
  // The entrance hall.
  manorStairs: piece('manorLobby', 430, 350, (c, pen, w, h) => {
    // A sweep of steps to a landing, with a red runner and turned banisters.
    const steps = 11;
    const [x0, x1, y1] = [70, 330, 130];
    pen.box(c, x1 - 6, y1, w - x1 + 6, h - y1, 0x8a5c58, 2);
    archway(c, pen, 384, h, 58, 150);
    for (let i = steps - 1; i >= 0; i--) {
      const [x, y] = [x0 + ((x1 - x0) * i) / steps, h - ((h - y1) * (i + 1)) / steps];
      pen.box(c, x, y, x1 - x, (h - y1) / steps + 2, i % 2 ? 0xb07c68 : 0xa87464, 1);
      pen.bar(c, x + 4, y - 1, 70, (h - y1) / steps + 2, 0xb44458);
      pen.bar(c, x + 4, y - 1, 70, 4, 0xe08088);
      pen.bar(c, x - 3, y - 1, x1 - x + 3, 3, 0xe4bca0);
    }
    pen.box(c, x1 - 10, y1 - 6, w - x1 + 10, 12, 0xc89880, 3);
    for (let i = 0; i <= steps; i++) {
      const [x, y] = [x0 + 82 + ((x1 - x0 - 76) * i) / steps, h - ((h - y1) * (i + 0.6)) / steps];
      pen.box(c, x - 3, y - 48, 6, 52, 0xe0c4b4, 3);
    }
    pen.wire(c, [[x0 + 74, h - 56], [x1 + 2, y1 - 46]], 0x9a5c50, 9);
    for (let x = x1 + 14; x < w; x += 20) pen.box(c, x - 3, y1 - 44, 6, 40, 0xe0c4b4, 3);
    pen.wire(c, [[x1 + 4, y1 - 46], [w + 10, y1 - 46]], 0x9a5c50, 9);
    pen.box(c, x0 + 58, h - 84, 18, 84, 0x9a5c50, 3);
    pen.oval(c, x0 + 67, h - 92, 13, 13, 0xb8705c);
    pen.box(c, x1 - 6, y1 - 62, 14, 66, 0x9a5c50, 3);
    pen.oval(c, x1 + 1, y1 - 68, 10, 10, 0xb8705c);
    portrait(c, pen, 'cat', 356, 4, 62, 76, 0xa87860, 0x3f6a84);
  }),
  manorGallery: piece('manorLobby', 330, 350, (c, pen, _w, h) => {
    portrait(c, pen, 'pumpkin', 18, 50, 92, 112, 0xa87860, 0x5a4a88);
    portrait(c, pen, 'snowman', 122, 14, 104, 126, 0x9a6470, 0x3f6a9c);
    portrait(c, pen, 'owl', 240, 62, 76, 92, 0xa87860, 0x3f7a74);
    portrait(c, pen, 'cube', 136, 154, 74, 74, 0x8a6a74, 0x7a5078);
    portrait(c, pen, 'hen', 46, 174, 72, 70, 0x9a6470, 0x4a7a5c);
    portrait(c, pen, 'cactus', 228, 168, 74, 78, 0x9a6a58, 0x8a5a6c);
    pen.box(c, 40, h - 66, 250, 36, 0xb04a60, 12);
    pen.box(c, 30, h - 36, 270, 20, 0xc25a6c, 8);
    for (const x of [42, 160, 278]) pen.box(c, x, h - 18, 10, 18, WALNUT, 2);
  }),
  manorFireplace: piece('manorLobby', 300, 350, (c, pen, w, h) => {
    pen.box(c, 40, 0, w - 80, h, 0x9a6460, 2);
    portrait(c, pen, 'balloon', 100, 34, 100, 112, 0xa87860, 0x4a6aa0);
    pen.box(c, 18, 176, w - 36, 18, 0xd0a48c, 4);
    for (const x of [32, w - 74]) pen.box(c, x, 194, 42, h - 194, 0xc09484, 2);
    pen.box(c, 70, 194, w - 140, 26, 0xb48878, 2);
    c.fillStyle = gradient(c, 0, 220, 0, h, [[0, 0x3a2c50], [1, 0x6a3c50]]);
    c.fillRect(74, 220, w - 148, h - 220);
    glow(c, w / 2, h - 30, 90, 0xff8a48, 0.75);
    for (const [dx, s] of [[-26, 13], [0, 20], [24, 14]] as const) flame(c, w / 2 + dx, h - 16, s);
    pen.box(c, w / 2 - 46, h - 14, 92, 12, 0x7a4a48, 5);
    dial(c, pen, w / 2, 158, 19, [3, 0], 0x9a7060);
    for (const s of [-1, 1]) {
      pen.box(c, w / 2 + s * 88 - 5, 146, 10, 30, CREAM, 2);
      flame(c, w / 2 + s * 88, 142, 6);
    }
  }),
  manorLibrary: piece('manorLobby', 290, 330, (c, pen, w, h) => {
    bookcase(c, pen, 82, h, 150, 280, WALNUT, 6, 8);
    bookcase(c, pen, 222, h, 122, 230, 0x9a5c50, 5, 14);
    bigPot(c, pen, 222, h - 230, 44, 44, POTS.manorLobby);
    foliage(c, [[206, 52, 17], [228, 38, 19], [242, 54, 16]], LEAF.map((t) => pen.tone(t)), 5, 3.6);
    pen.box(c, 20, 40, 124, 9, 0xb47c64, 3);
    dial(c, pen, 82, 22, 20, [5, 0], 0xa87860);
    void w;
  }),
  manorHallLamp: hung(220, (c, pen) => chandelier(c, pen, 110, 420, 190, 0, 0xa87c68), 'manorLobby'),

  // The clock tower.
  manorBigClock: piece('manorClock', 360, 390, (c, pen, w, h) => {
    for (const s of [-1, 1]) {
      pen.box(c, w / 2 + s * 128 - 13, 150, 26, h - 150, 0x4f7484, 2);
      pen.wire(c, [[w / 2 + s * 128, h - 70], [w / 2, h - 4]], 0x4f7484, 13);
    }
    pen.box(c, 30, h - 84, w - 60, 20, 0x5a8494, 3);
    glow(c, w / 2, 172, 210, 0xffc0a0, 0.4);
    dial(c, pen, w / 2, 172, 164, [10, 10], 0xa87458, 0xf0e4dc);
    gear(c, pen, w / 2, 172, 40, 11, 0x5fb0a8, 0.2, 5);
    circle(c, w / 2, 172, 12, css(pen.tone(0xa87458)));
  }),
  manorGearWall: piece('manorClock', 340, 340, (c, pen, _w, h) => {
    for (const x of [60, 176, 290]) pen.box(c, x - 9, 30, 18, h - 30, 0x4a6c7c, 2);
    gear(c, pen, 112, 118, 100, 20, 0xb07c5c, 0.05, 6);
    gear(c, pen, 242, 178, 70, 15, 0x4f9c98, 0.1, 5);
    gear(c, pen, 252, 60, 48, 11, 0xc08468, 0.2, 5);
    gear(c, pen, 132, 268, 62, 13, 0x8a9cb0, 0.12, 5);
    gear(c, pen, 250, 288, 44, 10, 0xb07c5c, 0.3, 4);
    gear(c, pen, 40, 232, 36, 9, 0x4f9c98, 0.1, 4);
    pen.box(c, 14, h - 14, 312, 14, 0x5a7c8c, 2);
  }),
  manorBellFrame: piece('manorClock', 280, 350, (c, pen, w, h) => {
    for (const s of [-1, 1]) pen.poly(c, [[w / 2 + s * 104, 30], [w / 2 + s * 82, 30], [w / 2 + s * 108, h], [w / 2 + s * 134, h]], 0x7c6464);
    pen.box(c, 16, 18, w - 32, 22, 0x8c7070, 3);
    pen.box(c, 22, 226, w - 44, 14, 0x7c6464, 3);
    pen.box(c, w / 2 - 10, 38, 20, 24, IRON, 3);
    c.beginPath();
    c.moveTo(w / 2 - 24, 62);
    c.bezierCurveTo(w / 2 - 52, 84, w / 2 - 46, 140, w / 2 - 82, 172);
    c.lineTo(w / 2 + 82, 172);
    c.bezierCurveTo(w / 2 + 46, 140, w / 2 + 52, 84, w / 2 + 24, 62);
    c.closePath();
    pen.fill(c, 0xb07c5c, w / 2 - 82, 164);
    pen.box(c, w / 2 - 88, 168, 176, 14, 0xc49078, 6);
    pen.oval(c, w / 2, 190, 15, 15, 0x8a6058);
    // Steps for the bell ringer.
    for (let k = 0; k < 5; k++) pen.box(c, 70 + k * 28, h - 22 * (k + 1), 28, 22 * (k + 1), k % 2 ? 0x5a8494 : 0x4f7484, 1);
  }),
  manorTallClock: piece('manorClock', 220, 360, (c, pen, w, h) => {
    // Three case clocks who have never once agreed.
    for (const [x, high, wide, t, tone] of [[52, 270, 76, 2, 0x7a5058], [160, 230, 66, 8, 0x3f7078], [108, 334, 88, 11, 0x8a5c54]] as const) {
      pen.box(c, x - wide / 2, h - high, wide, high, tone, 5);
      pen.poly(c, [[x - wide * 0.6, h - high + 6], [x, h - high - 24], [x + wide * 0.6, h - high + 6]], mix(tone, WHITE, 0.14));
      dial(c, pen, x, h - high + wide * 0.52, wide * 0.38, [t, 0], 0xa87c68, CREAM, true);
      roundRect(c, x - wide * 0.24, h - high + wide * 1.02, wide * 0.48, high * 0.44, 6);
      c.fillStyle = css(pen.tone(mix(tone, DEEP, 0.56)));
      c.fill();
      pendulum(c, pen, x, h - high + wide * 1.04, high * 0.3, wide * 0.13);
    }
    void w;
  }),
  manorWeights: hung(190, (c, pen, foot) => {
    for (const [x, y, s] of [[34, 300, 1], [94, 392, 1.3], [156, 336, 1.1]] as const) {
      for (let k = 0; k < y - 20; k += 15) pen.oval(c, x, k, 3, 6, 0x9ab0ac);
      if (x === 94) pendulum(c, pen, x, y - 60, 60, 30 * s, 0xb07c5c);
      else pen.box(c, x - 12 * s, y - 20, 24 * s, 64 * s, x < 50 ? 0xb07c5c : 0x5f9c98, 10);
    }
    void foot;
  }, 'manorClock'),

  // The attic.
  manorRoundWindow: piece('manorAttic', 350, 390, (c, pen, w, h) => {
    // The gable end, with the moon looking in.
    path(c, [[0, h], [0, 170], [w / 2, 0], [w, 170], [w, h]]);
    pen.fill(c, 0x8a6058, 0, w);
    c.fillStyle = css(DEEP, 0.12);
    for (let x = 12; x < w; x += 25) c.fillRect(x, 0, 2, h);
    pen.poly(c, [[0, 186], [0, 160], [w / 2, -10], [w, 160], [w, 186], [w / 2, 22]], 0xa87864);
    glow(c, w / 2, 166, 170, 0x9ab4f4, 0.5);
    moonWindow(c, far(0x7a88b8, 0.06), w / 2, 166, 84, 0xc09474, [0x34489a, 0x86a4dc]);
    // A window seat with cushions and a sleeping cat.
    pen.box(c, 70, h - 92, w - 140, 92, 0x9a6c5c, 4);
    for (const [x, tone] of [[92, 0x5a7cb4], [150, 0xb85a70], [206, 0x5a9a84]] as const) pen.box(c, x, h - 122, 54, 34, tone, 12);
    pen.oval(c, 176, h - 128, 34, 14, 0xd89470);
    pen.oval(c, 204, h - 136, 13, 11, 0xe0a07c);
    for (const s of [-1, 1]) pen.poly(c, [[204 + s * 3, h - 144], [204 + s * 9, h - 154], [204 + s * 12, h - 141]], 0xe0a07c);
  }),
  manorDustPile: piece('manorAttic', 350, 270, (c, pen, _w, h) => {
    sheeted(c, pen, 230, h - 46, 128, 170, 'chair', 0xccc0d8);
    crate(c, pen, 230, h, 170, 48, 0xa87c64);
    sheeted(c, pen, 92, h, 172, 118, 'sofa', 0xe0d8ea);
    sheeted(c, pen, 40, h - 88, 62, 126, 'lamp', 0xd4cae0);
    trunk(c, pen, 300, h, 88, 58, 0x5c6c98);
  }),
  manorWardrobe: piece('manorAttic', 280, 340, (c, pen, _w, h) => {
    pen.box(c, 40, 66, 160, h - 74, 0x9a6450, 4);
    pen.box(c, 30, 52, 180, 18, 0xb47c60, 4);
    for (const x of [50, 124]) {
      pen.box(c, x, 84, 66, h - 120, 0x8a5848, 4);
      roundRect(c, x + 9, 96, 48, 92, 20);
      c.fillStyle = gradient(c, x, 190, x + 60, 90, [[0, pen.tone(0x5a6aa0)], [1, pen.tone(0xc8d4f0)]]);
      c.fill();
    }
    pen.oval(c, 112, 214, 4, 4, CREAM);
    pen.oval(c, 128, 214, 4, 4, CREAM);
    // Hat boxes and a globe on top.
    for (const [x, y, w, t] of [[52, 52, 66, 0x6a86b4], [60, 24, 50, 0xb86a78]] as const) {
      pen.box(c, x, y - 28, w, 28, t, 3);
      pen.box(c, x - 3, y - 30, w + 6, 9, mix(t, WHITE, 0.24), 3);
    }
    pen.oval(c, 168, 26, 24, 24, 0x5a8cb0);
    pen.dot(c, 162, 20, 10, 7, 0x7ab088);
    pen.dot(c, 178, 34, 7, 5, 0x7ab088);
    crate(c, pen, 236, h, 66, 60, 0xb08468);
    bookcase(c, pen, 238, h - 60, 60, 74, 0x8a5848, 2, 5);
  }),
  manorAtticLamp: hung(180, (c, pen) => {
    // A model aeroplane on a string, and a lamp.
    pen.wire(c, [[52, 0], [52, 330]], 0xa88874, 2);
    pen.box(c, 12, 330, 88, 9, 0x6a86b4, 4);
    pen.box(c, 18, 350, 76, 8, 0x6a86b4, 4);
    pen.oval(c, 58, 346, 40, 13, 0xc06a70);
    pen.poly(c, [[14, 346], [2, 326], [20, 338]], 0xc06a70);
    pen.oval(c, 98, 346, 4, 22, CREAM);
    pen.wire(c, [[136, 0], [136, 392]], 0xa88874, 2);
    pen.glow(c, 136, 420, 70, 0.5);
    pen.poly(c, [[124, 392], [148, 392], [168, 424], [104, 424]], 0x5c6c98);
    pen.oval(c, 136, 427, 12, 9, 0xffd0a8);
  }, 'manorAttic'),

  // The basement.
  manorVault: piece('manorBasement', 370, 350, (c, pen, w, h) => {
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(0, 0);
    c.lineTo(w, 0);
    c.lineTo(w, h);
    c.lineTo(w - 58, h);
    c.lineTo(w - 58, 178);
    c.arc(w / 2, 178, w / 2 - 58, 0, Math.PI, true);
    c.lineTo(58, h);
    c.closePath();
    pen.fill(c, 0x6f8c88, 0, w);
    c.save();
    c.clip();
    stones(c, 0, 0, w, h, 0x6f8c88, 19, 48, 26, 0.3);
    c.restore();
    // A ledge along the top, so it stands as a gateway of its own.
    pen.box(c, 0, 0, w, 12, 0x9ab0a8, 3);
    pen.box(c, 7, 12, w - 14, 7, 0x5c7874, 1);
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI + (k / 10) * Math.PI;
      c.save();
      c.translate(w / 2 + Math.cos(a) * 138, 178 + Math.sin(a) * 138);
      c.rotate(a);
      pen.box(c, -15, -20, 30, 40, k % 2 ? 0x86a09a : 0x7a948e, 4);
      c.restore();
    }
    for (const [x, y] of [[118, 0], [186, 0], [254, 0], [152, -56], [220, -56]] as const) {
      pen.oval(c, x, h - 34 + y, 33, 32, 0xa87860);
      pen.oval(c, x, h - 34 + y, 26, 25, 0x8a5c50);
      pen.box(c, x - 4, h - 26 + y, 8, 14, CREAM, 2);
    }
    pen.glow(c, w / 2, 130, 90, 0.5);
    pen.wire(c, [[w / 2, 44], [w / 2, 118]], IRON, 3);
    pen.box(c, w / 2 - 12, 116, 24, 32, 0xffc898, 6);
    foliage(c, [[20, 8, 20], [54, 4, 18], [88, 6, 14], [14, 40, 14], [336, 6, 20], [360, 34, 14]], LEAF.map((t) => pen.tone(t)), 9, 4);
    for (const [x, l] of [[34, 70], [66, 44], [342, 60]] as const) strand(c, x, 10, l, pen.tone(LEAF[0]), x, pen.tone(LEAF[1]));
  }),
  manorBoiler: piece('manorBasement', 330, 350, (c, pen, _w, h) => {
    // The boiler hums to itself. It has a rather contented face.
    pipe(c, pen, [[120, 100], [120, 0]], 26, COPPER);
    pipe(c, pen, [[190, 170], [262, 170], [262, 0]], 18, 0x5f9c8c);
    pipe(c, pen, [[60, 250], [18, 250], [18, 0]], 15, 0x9aa8b0);
    valve(c, pen, 262, 104, 25, 0xb86a60);
    pen.oval(c, 124, 214, 98, 112, 0xb8745a);
    for (const y of [150, 278]) {
      c.strokeStyle = css(pen.tone(0x8a5450));
      c.lineWidth = 6;
      c.beginPath();
      c.ellipse(124, y, 82, 12, 0, 0.1, Math.PI - 0.1);
      c.stroke();
    }
    for (const s of [-1, 1]) {
      pen.oval(c, 124 + s * 34, 184, 19, 19, 0xe8dccc);
      pen.dot(c, 124 + s * 34 + 3, 187, 7, 8, 0x3a3450);
      pen.dot(c, 124 + s * 60, 214, 11, 7, 0xe89a88, 0.8);
      pen.box(c, 124 + s * 56 - 10, h - 34, 20, 34, IRON, 3);
    }
    roundRect(c, 86, 222, 76, 46, 20);
    c.fillStyle = gradient(c, 0, 222, 0, 268, [[0, 0xffb478], [1, 0xd8604c]]);
    c.fill();
    pen.glow(c, 124, 246, 80, 0.5);
    for (let x = 98; x < 160; x += 13) pen.bar(c, x, 222, 4, 46, 0x5a4a58);
    crate(c, pen, 278, h, 80, 62, 0xa07c64);
  }),
  manorJamWall: piece('manorBasement', 290, 310, (c, pen, w, h) => {
    for (const x of [6, w - 18]) pen.box(c, x, 0, 12, h, 0x9a6c58, 2);
    for (let r = 0; r < 5; r++) {
      const y = 58 + r * 62;
      pen.box(c, 0, y, w, 9, 0xb08468, 2);
      for (let k = 0; k < 7; k++) {
        if ((k * 3 + r) % 8 === 5) continue;
        jar(c, pen, 36 + k * 37, y, 26, 34 + ((k * 5 + r) % 3) * 7, [JAM, 0x7a4a9a, 0xb8744a, 0x4a9a6a, 0xc06a80][(k * 2 + r) % 5], (k + r) % 2 ? CREAM : 0xd89a98);
      }
    }
  }),
  manorCellarLamp: hung(150, (c, pen) => {
    pen.wire(c, [[75, 0], [75, 380]], IRON, 3);
    pen.glow(c, 75, 414, 80, 0.6);
    pen.poly(c, [[60, 380], [90, 380], [104, 396], [46, 396]], IRON);
    pen.box(c, 54, 396, 42, 40, 0xffc898, 8);
    for (const x of [54, 73, 92]) pen.bar(c, x, 396, 4, 40, IRON);
    pen.box(c, 48, 434, 54, 8, IRON, 3);
  }, 'manorBasement'),

  // The kitchen.
  manorGiantStove: piece('manorKitchen', 360, 390, (c, pen, w, h) => {
    pen.box(c, 248, 0, 46, 200, 0x7a7488, 3);
    for (const y of [60, 130]) pen.box(c, 242, y, 58, 11, 0x9a94a4, 3);
    stove(c, pen, w / 2 - 10, h, 300, 250, 0xb04656);
    // Pots on the boil, with a lid that will not sit still.
    pen.box(c, 40, h - 312, 96, 66, COPPER, 10);
    pen.box(c, 32, h - 318, 112, 12, 0xd89070, 5);
    pen.oval(c, 88, h - 326, 11, 8, 0x7a4a48);
    teapot(c, pen, 206, h - 244, 82, 0x5f9c98, CREAM, true);
    for (const [x, y, r] of [[70, 34, 12], [92, 14, 9], [110, 38, 7]]) circle(c, x, y, r, css(WHITE, 0.32));
  }),
  manorDresser: piece('manorKitchen', 300, 340, (c, pen, w, h) => {
    pen.box(c, 20, 20, w - 40, h - 20, 0xd8b8a8, 4);
    pen.box(c, 8, 8, w - 16, 16, 0xf0dccc, 5);
    for (let r = 0; r < 3; r++) {
      const y = 86 + r * 56;
      pen.bar(c, 32, y - 48, w - 64, 48, 0x8a4854);
      for (let k = 0; k < 5; k++) {
        const x = 58 + k * 46;
        if (r === 2) {
          pen.box(c, x - 13, y - 26, 26, 26, k % 2 ? 0x6aa09c : 0xf4e4d8, 7);
          pen.dot(c, x, y - 13, 5, 5, k % 2 ? CREAM : 0xc4646c);
        } else {
          pen.oval(c, x, y - 22, 20, 21, (k + r) % 2 ? 0xf4e8dc : 0xc85c6c);
          pen.oval(c, x, y - 22, 11, 12, (k + r) % 2 ? 0x8ab0ac : 0xf4e8dc);
        }
      }
      pen.box(c, 26, y, w - 52, 8, 0xf0dccc, 2);
    }
    pen.box(c, 8, 214, w - 16, 16, 0xf0dccc, 5);
    for (const x of [30, 112, 194]) {
      pen.box(c, x, 242, 74, 84, 0xc89a90, 4);
      pen.oval(c, x + 37, 256, 5, 5, 0x8a4854);
    }
  }),
  manorCakeTable: piece('manorKitchen', 350, 290, (c, pen, w, h) => {
    pen.box(c, 10, h - 112, w - 20, 16, 0xc4846c, 4);
    for (const x of [28, w - 46]) pen.box(c, x, h - 98, 18, 98, 0xa86458, 3);
    c.beginPath();
    c.moveTo(18, h - 110);
    c.lineTo(w - 18, h - 110);
    for (let k = 9; k >= 0; k--) c.arc(18 + (k + 0.5) * ((w - 36) / 10), h - 70, (w - 36) / 20, 0, Math.PI);
    c.closePath();
    pen.fill(c, 0xf4e4d8, 0, w, 0.2);
    cake(c, pen, 176, h - 112, 128, 4, 0xc08070, 0xf8e8e4, 0xc85068);
    cake(c, pen, 66, h - 112, 80, 2, 0x8a5858, 0xe8b0b0, CREAM);
    teapot(c, pen, 286, h - 112, 74, 0xc4606c);
  }),
  manorPotRack: hung(230, (c, pen) => {
    for (const x of [30, 200]) pen.wire(c, [[x, 0], [x, 316]], 0x6a4a5c, 3);
    pen.box(c, 10, 314, 210, 12, 0x7a5058, 5);
    for (const [k, s] of [44, 58, 40, 52].entries()) pan(c, pen, 40 + k * 50, 324, s);
  }, 'manorKitchen'),

  // The ballroom.
  manorBallWindow: piece('manorBallroom', 330, 400, (c, pen, w, h) => {
    tallWindow(c, pen, 82, 30, 166, h - 60, 0xdcc8dc, [0x35468e, 0xa890cc]);
    circle(c, 196, 108, 21, css(0xf0eeff));
    glow(c, 196, 108, 70, 0xc8c8ff, 0.5);
    for (const [x, y] of [[112, 90], [136, 150], [220, 170], [104, 200], [180, 230], [150, 70]]) circle(c, x, y, 1.8, css(0xf0eeff, 0.9));
    curtain(c, pen, 8, 16, 118, h - 16, 0xa84078, -1, 0xb89090);
    curtain(c, pen, w - 8, 16, 118, h - 16, 0xa84078, 1, 0xb89090);
    pen.box(c, 0, 4, w, 16, 0xc49c7a, 7);
    for (let k = 0; k < 7; k++) {
      c.beginPath();
      c.arc(24 + k * 47, 18, 23, 0, Math.PI);
      pen.fill(c, k % 2 ? 0x8c3a6c : 0xb84c84, k * 47, 47);
    }
  }),
  manorOrgan: piece('manorBallroom', 340, 390, (c, pen, w, h) => {
    // The pipe organ: it knows one song and loves it.
    pen.box(c, 20, 200, w - 40, h - 200, 0x7a4a70, 5);
    for (let k = 0; k < 9; k++) {
      const x = 44 + k * 31.5;
      const tall = 100 + (4 - Math.abs(k - 4)) * 26;
      pen.box(c, x - 11, 212 - tall, 22, tall, 0xb8a4c0, 9);
      pen.bar(c, x - 5, 188, 10, 9, 0x4a3058);
    }
    pen.box(c, 12, 206, w - 24, 16, 0xa88090, 5);
    pen.box(c, 62, 272, w - 124, 16, 0xf0e4ec, 3);
    for (let x = 74; x < w - 70; x += 12) if ((x / 12) % 7 > 1) pen.bar(c, x, 272, 5, 9, 0x4a3058);
    pen.box(c, 52, 288, w - 104, 12, 0x9a6484, 3);
    pen.box(c, 126, h - 46, 88, 13, 0xb04a80, 6);
    for (const x of [134, 200]) pen.box(c, x, h - 34, 7, 34, 0x9a6484, 1);
    for (const s of [-1, 1]) {
      pen.box(c, w / 2 + s * 122 - 5, 178, 10, 28, CREAM, 2);
      flame(c, w / 2 + s * 122, 174, 6);
    }
  }),
  manorAlcove: piece('manorBallroom', 280, 380, (c, pen, w, h) => {
    column(c, pen, 40, 24, h, 44, 0xe0d0e0, 0xc49c7a);
    column(c, pen, w - 40, 24, h, 44, 0xe0d0e0, 0xc49c7a);
    pen.box(c, 0, 6, w, 22, 0xcaa684, 4);
    c.beginPath();
    c.ellipse(w / 2, 150, 58, 96, 0, 0, Math.PI * 2);
    pen.fill(c, 0xa88090, 82, 116);
    c.beginPath();
    c.ellipse(w / 2, 150, 48, 85, 0, 0, Math.PI * 2);
    c.fillStyle = gradient(c, 90, 230, 190, 70, [[0, 0x5a4490], [0.6, 0xa090cc], [1, 0xe0d4f4]]);
    c.fill();
    pen.box(c, w / 2 - 42, h - 76, 84, 76, 0x9a6a90, 3);
    bigPot(c, pen, w / 2, h - 76, 58, 54, POTS.manorBallroom);
    foliage(c, [[w / 2 - 20, h - 138, 19], [w / 2 + 20, h - 140, 20], [w / 2, h - 158, 21]], [0x5a3468, 0xa85490, 0xe090b4, 0xfcd4e0].map((t) => pen.tone(t)), 8, 4);
  }),
  manorChandelier: hung(290, (c, pen) => chandelier(c, pen, 145, 410, 270, 0, 0xa8808c, 0xe4d4f8), 'manorBallroom'),

  // The garden front.
  manorWing: piece('manorOutside', 400, 390, (c, pen, w, h) => {
    const stone = 0x9484b4;
    const tower = (x: number, wide: number, top: number): void => {
      pen.box(c, x - wide / 2, top, wide, h - top, stone, 1);
      pen.box(c, x - wide / 2 - 6, top - 4, wide + 12, 10, mix(stone, WHITE, 0.24), 2);
      pen.poly(c, [[x - wide / 2 - 10, top - 3], [x, top - wide * 1.2], [x + wide / 2 + 10, top - 3]], 0x5a5490);
      pen.wire(c, [[x, top - wide * 1.2], [x, top - wide * 1.2 - 20]], 0x4a4478, 2.4);
    };
    pen.box(c, 40, 200, w - 80, h - 200, mix(stone, 0x7a6aa0, 0.4), 1);
    pen.poly(c, [[30, 202], [70, 140], [w - 70, 140], [w - 30, 202]], 0x5a5490);
    tower(64, 76, 150);
    tower(w - 64, 84, 118);
    for (const x of [120, 170, 230, 280]) for (const y of [224, 296]) litWindow(c, x - 10, y, 20, 36, EMBER, 0x4a3c6c, false, (x + y) % 3 ? 0.5 : 0.8);
    for (const [x, y] of [[54, 184], [w - 74, 158], [w - 74, 226], [54, 262]]) litWindow(c, x, y, 20, 32, EMBER, 0x4a3c6c, false, 0.7);
    archway(c, pen, w / 2, h, 52, 78);
    gargoyle(c, pen, 150, 142, 26, 0xa49cc0);
    gargoyle(c, pen, 252, 142, 26, 0xa49cc0, 1);
    foliage(c, [[34, h - 30, 22], [48, h - 68, 16], [36, h - 100, 13], [w - 40, h - 24, 24], [w - 50, h - 62, 16]], [0x2f4a64, 0x3f7074, 0x6a9c80, 0xc4c8a4], 6, 4);
  }),
  manorGlasshouse: piece('manorOutside', 340, 260, (c, pen, w, h) => {
    const shape = (): void => {
      c.beginPath();
      c.moveTo(30, h);
      c.lineTo(30, 130);
      c.quadraticCurveTo(50, 60, w / 2, 40);
      c.quadraticCurveTo(w - 50, 60, w - 30, 130);
      c.lineTo(w - 30, h);
      c.closePath();
    };
    shape();
    c.fillStyle = gradient(c, 30, h, w - 30, 40, [[0, 0x4f7a94], [0.6, 0x9ab8c0], [1, 0xf0d4c4]]);
    c.fill();
    c.save();
    c.clip();
    foliage(c, [[70, 210, 34], [126, 188, 40], [188, 200, 38], [252, 186, 42], [290, 224, 30]], [0x2f5a5c, 0x3f7c68, 0x74a878, 0xd0d8a0], 5, 5);
    glow(c, w / 2, 170, 130, 0xffa868, 0.45);
    c.restore();
    c.strokeStyle = css(0xe4d8e8);
    c.lineWidth = 4;
    shape();
    c.stroke();
    c.lineWidth = 2.6;
    c.beginPath();
    for (let x = 65; x < w - 40; x += 35) {
      c.moveTo(x, h);
      c.lineTo(x, 130);
      c.quadraticCurveTo(x + (w / 2 - x) * 0.3, 80, w / 2, 40);
    }
    c.moveTo(30, 130);
    c.lineTo(w - 30, 130);
    c.moveTo(30, 194);
    c.lineTo(w - 30, 194);
    c.stroke();
    pen.oval(c, w / 2, 32, 8, 12, 0xe4d8e8);
  }),
  manorGate: piece('manorOutside', 320, 270, (c, pen, w, h) => {
    for (const s of [-1, 1]) {
      const x = w / 2 + s * 112;
      pen.box(c, x - 24, 70, 48, h - 70, 0x9484b4, 2);
      pen.box(c, x - 31, 58, 62, 16, 0xb8a8cc, 3);
      gargoyle(c, pen, x, 60, 46, 0xb0a4c8, s < 0 ? 0 : 1);
      // The gates stand open.
      for (let k = 0; k < 4; k++) pen.wire(c, [[x - s * (32 + k * 11), 118 + k * 5], [x - s * (32 + k * 11), h]], 0x4a4474, 3.4);
      pen.wire(c, [[x - s * 26, 128], [x - s * 70, 146]], 0x4a4474, 4);
      pen.wire(c, [[x - s * 26, h - 26], [x - s * 70, h - 26]], 0x4a4474, 4);
    }
    lampString(c, w / 2 - 88, 74, w / 2 + 88, 74, 16, EMBER, 0x4a4474, 24, 4);
  }),
  manorTopiary: piece('manorOutside', 300, 270, (c, _pen, w, h) => {
    const tones = [0x24405c, 0x33686c, 0x5a9480, 0xc0c8a0];
    foliage(c, [[70, h - 40, 44], [70, h - 100, 32], [70, h - 144, 22], [70, h - 176, 13]], tones, 4, 4.6);
    // A hedge cut into an elephant, more or less.
    foliage(c, [[190, h - 94, 52], [230, h - 96, 44], [150, h - 34, 20], [186, h - 34, 20], [246, h - 34, 20], [150, h - 128, 32], [118, h - 118, 13], [108, h - 98, 11], [104, h - 78, 10], [110, h - 62, 9]], tones, 8, 4.6);
    foliage(c, [[168, h - 124, 20]], [tones[0], tones[0], tones[1], tones[2]], 3, 4.6);
    circle(c, 140, h - 138, 4, css(0x1d2c4c));
    void w;
  }),
} satisfies Record<string, Landmark>;

/** A dark arched doorway with a lamp in its keystone. */
function archway(c: C, pen: Pen, x: number, base: number, w: number, h: number): void {
  c.beginPath();
  c.moveTo(x - w / 2, base);
  c.lineTo(x - w / 2, base - h + w / 2);
  c.arc(x, base - h + w / 2, w / 2, Math.PI, 0);
  c.lineTo(x + w / 2, base);
  c.closePath();
  c.fillStyle = gradient(c, 0, base - h, 0, base, [[0, pen.tone(0x3a2c50)], [1, pen.tone(0x8a5458)]]);
  c.fill();
  c.strokeStyle = css(pen.tone(0xd0a898));
  c.lineWidth = 6;
  c.stroke();
}

export const MANOR_STANDING: Record<ManorTheme, readonly (keyof typeof MANOR_LANDMARKS)[]> = {
  manorLobby: ['manorStairs', 'manorGallery', 'manorFireplace', 'manorLibrary'],
  manorClock: ['manorBigClock', 'manorGearWall', 'manorTallClock', 'manorBellFrame'],
  manorAttic: ['manorRoundWindow', 'manorDustPile', 'manorWardrobe'],
  manorBasement: ['manorVault', 'manorBoiler', 'manorJamWall'],
  manorKitchen: ['manorGiantStove', 'manorCakeTable', 'manorDresser'],
  manorBallroom: ['manorBallWindow', 'manorOrgan', 'manorAlcove'],
  manorOutside: ['manorWing', 'manorGate', 'manorGlasshouse', 'manorTopiary'],
};
export const MANOR_FLOATING: Record<ManorTheme, readonly (keyof typeof MANOR_LANDMARKS)[]> = {
  manorLobby: ['manorHallLamp'], manorClock: ['manorWeights'], manorAttic: ['manorAtticLamp'], manorBasement: ['manorCellarLamp'], manorKitchen: ['manorPotRack'], manorBallroom: ['manorChandelier'], manorOutside: [],
};

/** Down a gap in the floor of a room: joists, then the dim storey below with a lamp or two. */
export function paintManorDepths(c: C, theme: ManorTheme, w: number, h: number, back: number, air: number): void {
  if (theme === 'manorOutside') {
    stones(c, 0, 26, w, h, back, 5, 44, 24, 0.24);
    foliage(c, Array.from({ length: Math.ceil(w / 26) }, (_, i): [number, number, number] => [i * 26, h - 6, 17]), [0x1f3450, 0x2f5a64, 0x4f8474, 0x94b08c], 7, 4);
    return;
  }
  const pen = far(back, 0.7);
  c.fillStyle = css(mix(back, DEEP, 0.3), 0.8);
  for (let x = 18; x < w; x += 58) c.fillRect(x, 34, 16, 14);
  c.fillStyle = css(mix(back, air, 0.5));
  c.fillRect(0, 48, w, 5);
  for (let x = 46, i = 0; x < w; x += 110, i++) {
    glow(c, x, 88, 44, 0xff9a5a, 0.4);
    pen.wire(c, [[x, 52], [x, 78]], IRON, 2);
    pen.box(c, x - 6, 78, 12, 15, 0xffc898, 4);
    if (i % 2) crate(c, pen, x + 50, h, 46, 34);
    else barrel(c, pen, x + 50, h, 36, 42);
  }
  c.fillStyle = gradient(c, 0, h * 0.5, 0, h, [[0, air, 0], [1, air, 0.4]]);
  c.fillRect(0, 0, w, h);
}

/** The dark, soft shapes in the corners of the view. Low ones are 330 by 62, high ones 360 by 92. */
export function paintManorFrame(c: C, theme: ManorTheme, where: 'low' | 'high', variant: number, w: number, h: number): void {
  const dark = mix(MANOR_AIR[theme], DEEP, 0.7);
  const pen = far(dark, 0.62);
  if (where === 'low') {
    if (theme === 'manorOutside' || theme === 'manorLobby') {
      // A long planter in the shade.
      const clumps: [number, number, number][] = [];
      for (let i = 0; i < 10; i++) clumps.push([42 + i * 27, h - 24 - ((i * 7) % 5) * 2, 15 + ((i * 5) % 3) * 2]);
      foliage(c, clumps, LEAF.map((t) => pen.tone(t)), 7 + variant, 5.4);
      pen.box(c, 22, h - 18, w - 44, 24, theme === 'manorLobby' ? BRASS : SLATE, 4);
    } else if (theme === 'manorClock') {
      gear(c, pen, w * 0.32, h + 34, 86, 16, BRASS, 0.1, 6);
      gear(c, pen, w * 0.7, h + 22, 62, 13, TEAL, 0.2, 5);
    } else if (theme === 'manorAttic') {
      trunk(c, pen, w * 0.34, h + 8, 130, 62, 0x7a5068);
      pen.oval(c, w * 0.72, h + 6, 62, 40, 0xb8a8c8);
      pen.oval(c, w * 0.62, h + 8, 40, 30, 0xb8a8c8);
    } else if (theme === 'manorBasement') {
      for (const [x, r] of [[0.24, 40], [0.5, 46], [0.76, 38]] as const) {
        pen.oval(c, w * x, h + 8, r * 1.2, r, OAK);
        pen.oval(c, w * x, h + 8, r * 0.94, r * 0.78, WALNUT);
      }
    } else if (theme === 'manorKitchen') {
      teapot(c, pen, w * (variant ? 0.7 : 0.28), h + 10, 82, ROSE);
      pen.oval(c, w * (variant ? 0.34 : 0.66), h + 10, 56, 38, CREAM);
      pen.box(c, 20, h - 8, w - 40, 14, WALNUT, 4);
    } else {
      const clumps: [number, number, number][] = [];
      for (let i = 0; i < 9; i++) clumps.push([48 + i * 29, h - 12 - Math.sin((i / 8) * Math.PI) * 14, 18]);
      foliage(c, clumps, [0x3a2050, 0x7a3a6c, 0xb0608c, 0xe0a0b8].map((t) => pen.tone(t)), 5 + variant, 5.4);
    }
    return;
  }
  if (theme === 'manorBasement') {
    pipe(c, pen, [[w * 0.1, -12], [w * 0.1, 30], [w * 0.44, 30], [w * 0.44, 58], [w * 0.86, 58], [w * 0.86, -8]], 22, COPPER);
    if (variant) valve(c, pen, w * 0.68, 58, 22);
  } else if (theme === 'manorAttic') {
    // Two braces that meet at a peg, with an old lantern on it.
    pen.poly(c, [[10, -14], [58, -14], [w * 0.52, 34], [w * 0.52, 56]], WALNUT);
    pen.poly(c, [[w - 10, -14], [w - 58, -14], [w * 0.48, 34], [w * 0.48, 56]], mix(WALNUT, WHITE, 0.08));
    pen.oval(c, w / 2, 44, 9, 9, IRON);
    pen.box(c, w / 2 - 9, 60, 18, 22, variant ? COPPER : IRON, 5);
    pen.wire(c, [[w / 2, 44], [w / 2, 62]], IRON, 3);
  } else if (theme === 'manorClock') {
    gear(c, pen, w * 0.36, -30, 96, 17, BRASS, 0.12, 6);
    gear(c, pen, w * 0.72, -22, 66, 13, TEAL, 0.24, 5);
  } else if (theme === 'manorKitchen') {
    pen.box(c, 0, -4, w, 14, WALNUT, 4);
    for (const [k, s] of [30, 40, 26, 36, 30].entries()) pan(c, pen, 44 + k * 68, 6, s, k % 2 ? COPPER : IRON);
  } else if (theme === 'manorOutside') {
    const clumps: [number, number, number][] = [];
    for (let i = 0; i < 11; i++) clumps.push([28 + i * 30, 2 + ((i * 7) % 4), 11 + Math.sin(((i + 0.6) / 11.2) * Math.PI) * 20]);
    for (let i = 0; i < 12; i++) strand(c, 24 + i * 27, 14, 26 + ((i * 29) % 38), pen.tone(LEAF[0]), i + 3, pen.tone(LEAF[1]));
    foliage(c, clumps, LEAF.map((t) => pen.tone(t)), 6 + variant, 5.6);
  } else {
    // A valance: swags of cloth looped from hook to hook, with tails between them.
    const colour = theme === 'manorBallroom' ? PLUM : 0x8a3a54;
    const n = 3;
    const wide = (w - 40) / n;
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [20 + i * wide, 20 + (i + 1) * wide];
      // Folds, the longest at the back, each a little lighter.
      for (let k = 0; k < 4; k++) {
        const sag = 74 - k * 17 + ((i + variant) % 2) * 6;
        c.beginPath();
        c.moveTo(x0, -6);
        c.quadraticCurveTo((x0 + x1) / 2, sag * 1.75, x1, -6);
        c.closePath();
        pen.fill(c, mix(colour, k % 2 ? DEEP : WHITE, k % 2 ? 0.1 : 0.06 + k * 0.05), x0, wide);
      }
    }
    for (let i = 0; i <= n; i++) {
      const x = 20 + i * wide;
      pen.poly(c, [[x - 15, -6], [x + 15, -6], [x + 11, 44], [x, 58], [x - 11, 44]], mix(colour, WHITE, 0.16));
      pen.bar(c, x - 3, -6, 6, 52, mix(colour, DEEP, 0.3), 0.6);
      pen.oval(c, x, 3, 8, 8, BRASS);
    }
  }
}

export const MANOR_FLAGS = [0x2f8c8c, CREAM, ROSE, 0x4f78b8, 0x8a62ac] as const;
export const manorBunting = (c: C, x0: number, y0: number, x1: number, y1: number, sag: number, size: number): void => bunting(c, x0, y0, x1, y1, sag, MANOR_FLAGS, size);
