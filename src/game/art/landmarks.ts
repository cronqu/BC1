/**
 * Large set pieces for the near background: something to look at in every stretch of a level.
 * Each is one baked picture with its foot at the bottom edge, in deep shade with a warm or glowing heart.
 * They stand behind the play layer, so they keep to the darker, quieter half of the palette.
 */
import type Phaser from 'phaser';
import {
  canvasTexture, css, fir, foliage, glow, gradient, grain, lampString, limb, litWindow, path, random, rock, roundRect, strand,
  tintDown, type C,
} from './canvas';
import { COUNTRY_AIR, COUNTRY_LANDMARKS, MILL_TURNING, paintSails } from './countryScenery';
import { CUBE_AIR, CUBE_LANDMARKS } from './cubeScenery';
import { DESERT_AIR, DESERT_LANDMARKS } from './desertScenery';
import { isManor } from './manorKit';
import { MANOR_AIR, MANOR_FLOATING, MANOR_LANDMARKS, MANOR_STANDING, MANOR_VEIL } from './manorScenery';
import { archDoor, awning, bunting, cottage, DEEP, falls, lantern, type Draw, type Landmark } from './sceneryKit';
import { RUNG_AIR, RUNG_LANDMARKS } from './rungScenery';
import { SKY_AIR, SKY_LANDMARKS } from './skyScenery';
import { SPOOKY_AIR, SPOOKY_LANDMARKS } from './spookyScenery';
import { PALETTES, mix, type ThemeId } from './style';

export { awning, bunting } from './sceneryKit';

/** Snow lying on a ledge, lit from the right. */
function snowLedge(c: C, x0: number, x1: number, y: number, seed: number, thick = 7): void {
  const rand = random(seed);
  const draw = (dy: number, colour: number, over: number): void => {
    c.beginPath();
    c.moveTo(x0 - over, y + 2 + dy);
    c.quadraticCurveTo((x0 + x1) / 2, y - thick * 1.5 + dy, x1 + over, y + 2 + dy);
    for (let x = x1; x > x0; x -= 7) c.quadraticCurveTo(x - 2, y + thick * (0.6 + rand() * 0.9) + dy, x - 7, y + 3 + dy);
    c.closePath();
    c.fillStyle = css(colour);
    c.fill();
  };
  draw(2.5, 0x4a72b4, 3);
  draw(0, 0xa8c8ee, 2);
  c.strokeStyle = css(0xe4f2ff, 0.8);
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo((x0 + x1) / 2, y - thick * 0.65);
  c.quadraticCurveTo(x1 - (x1 - x0) * 0.2, y - thick * 0.5, x1, y + 1);
  c.stroke();
}

/** Slim, rounded drips of ice under an edge. Pale and small, so they never look like the traps. */
function drips(c: C, x0: number, x1: number, y: number, seed: number, longest: number): void {
  const rand = random(seed);
  for (let x = x0; x < x1; x += 5 + rand() * 9) {
    const len = longest * (0.25 + rand() * 0.75);
    c.strokeStyle = gradient(c, 0, y, 0, y + len, [[0, 0x7fa8dc, 0.85], [1, 0x7fa8dc, 0.1]]);
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y + len);
    c.stroke();
  }
}

/** Crystal spires with a soft light deep inside. */
const crystals: Draw = (c, _p, w, h) => {
  const heart: [number, number, number] = [w * 0.5, h * 0.72, 0x58d8b8];
  glow(c, heart[0], heart[1], w * 0.52, 0x8a6cf0, 0.42);
  const prism = (x: number, tall: number, wide: number, lean: number, tone: number): void => {
    const y0 = h + 8;
    const top = h - tall;
    const at = (u: number, t: number): [number, number] => [x + u * wide * 0.5 * (1 - t * 0.12) + lean * t, y0 - (y0 - top - wide * 0.9) * t];
    const tip: [number, number] = [x + lean * 1.12 + wide * 0.08, top];
    const faces: [number, number, number, number][] = [[-1, -0.35, 0x232a74, 0.9], [-0.35, 0.45, tone, 1], [0.45, 1, mix(tone, 0xc6c0ff, 0.45), 1]];
    for (const [a, b, colour] of faces) {
      path(c, [at(a, 0), at(a, 1), tip, at(b, 1), at(b, 0)]);
      c.fillStyle = gradient(c, 0, top, 0, y0, [[0, mix(colour, 0xd8d0ff, 0.3)], [0.4, colour], [0.75, mix(colour, heart[2], 0.35)], [1, mix(colour, DEEP, 0.45)]]);
      c.fill();
    }
    // Inner planes and trapped light.
    c.strokeStyle = css(0xd9d4ff, 0.55);
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(...at(0.45, 0.1));
    c.lineTo(...at(0.45, 1));
    c.lineTo(...tip);
    c.moveTo(...at(-0.35, 1));
    c.lineTo(...at(0.45, 1));
    c.stroke();
    path(c, [at(-0.2, 0.3), at(0.3, 0.42), at(0.24, 0.8), at(-0.26, 0.66)]);
    c.fillStyle = css(0xe2dcff, 0.13);
    c.fill();
  };
  prism(w * 0.28, h * 0.62, 44, -22, 0x3d49a6);
  prism(w * 0.76, h * 0.7, 48, 26, 0x4450ae);
  prism(w * 0.5, h * 0.97, 66, 4, 0x4f58ba);
  prism(w * 0.38, h * 0.76, 46, -10, 0x424cab);
  prism(w * 0.64, h * 0.52, 40, 12, 0x5560c4);
  prism(w * 0.16, h * 0.34, 34, -18, 0x38429a);
  prism(w * 0.88, h * 0.38, 34, 16, 0x3f4aa4);
  glow(c, heart[0], heart[1], 78, heart[2], 0.5);
  glow(c, heart[0] + 4, heart[1] - 40, 50, 0xf0b0ff, 0.28);
  snowLedge(c, 6, w * 0.46, h - 16, 4, 10);
  snowLedge(c, w * 0.4, w - 8, h - 11, 9, 9);
};

/** A towering old tree, frosted over, hung with lamps, with a lit hollow in its trunk. */
const frostTree: Draw = (c, p, w, h) => {
  const dark = 0x1e2558;
  const bark = 0x5a5f9a;
  const cx = w * 0.5;
  glow(c, cx, h - 74, 130, p.warm, 0.28);
  for (const [dx, bend] of [[-66, 6], [-34, 4], [42, -4], [76, -8]] as const) limb(c, cx + dx, h + 4, 14, cx + dx * 0.1, h - 74, 34, bend, dark, bark);
  limb(c, cx, h + 6, 74, cx - 8, h * 0.4, 38, 10, dark, bark);
  for (const [y, x1, y1, w0] of [[0.52, 0.1, 0.36, 22], [0.47, 0.9, 0.3, 24], [0.42, 0.28, 0.16, 20], [0.42, 0.68, 0.13, 20], [0.62, 0.82, 0.5, 14], [0.6, 0.2, 0.53, 13]] as const) {
    limb(c, cx - 4, h * y, w0, w * x1, h * y1, 6, (x1 - 0.5) * -26, dark, bark);
  }
  const tones = [0x1c3a78, 0x2c5ca0, 0x5c93cf, 0xbcdaf6];
  foliage(c, [[w * 0.5, 74, 62], [w * 0.28, 96, 50], [w * 0.74, 92, 52], [w * 0.12, 142, 36], [w * 0.89, 136, 36], [w * 0.38, 130, 40], [w * 0.64, 128, 42], [w * 0.18, h * 0.53, 24], [w * 0.84, h * 0.49, 26]], tones, 41, 4.2);
  const rand = random(6);
  for (let i = 0; i < 22; i++) strand(c, w * (0.06 + rand() * 0.88), 132 + rand() * 46, 24 + rand() * 60, 0x6f9cd4, i + 3, 0xa9cdf0);
  lampString(c, w * 0.12, h * 0.46, cx - 20, h * 0.56, 22, p.warm, dark);
  lampString(c, cx + 14, h * 0.55, w * 0.88, h * 0.44, 26, p.warm, dark);
  lantern(c, w * 0.8, h * 0.6, p.warm, 6);
  lantern(c, w * 0.22, h * 0.63, p.warm, 5);
  // The hollow: a tall arched door with a step.
  archDoor(c, cx, h - 28, 34, 66, p.warm, 0x3a2748);
  archDoor(c, cx - 5, h - 134, 16, 30, p.warm, 0x3a2748, true);
  snowLedge(c, cx - 26, cx + 28, h - 28, 3, 5);
  snowLedge(c, 14, w - 14, h - 10, 12, 9);
};

/** A stack of snowy rock with little cabins on its ledges and a tall arched door at the foot. */
const cabinRock: Draw = (c, p, w, h) => {
  const dark = 0x1c2a63;
  const light = 0x5a78b8;
  const look = { wall: 0x5c4468, roof: 0x39306a, warm: p.warm, rim: 0x9ac4ee, snow: 0xb4d0f0, lit: 1 };
  rock(c, [[w * 0.5, h + 6], [w * 0.55, h * 0.62], [w * 0.62, h * 0.5], [w * 0.98, h * 0.5], [w * 0.95, h * 0.58], [w * 0.86, h * 0.68], [w * 0.88, h + 6]], dark, light, 5);
  rock(c, [[w * 0.06, h + 6], [w * 0.1, h * 0.8], [w * 0.17, h * 0.66], [w * 0.14, h * 0.5], [w * 0.05, h * 0.37], [w * 0.07, h * 0.33], [w * 0.62, h * 0.33], [w * 0.63, h * 0.38], [w * 0.55, h * 0.48], [w * 0.58, h * 0.64], [w * 0.66, h * 0.8], [w * 0.7, h + 6]], dark, light, 8);
  cottage(c, w * 0.15, h * 0.33, 78, 44, look, 4);
  cottage(c, w * 0.43, h * 0.33, 46, 30, look, 9);
  cottage(c, w * 0.7, h * 0.5, 58, 38, look, 14);
  snowLedge(c, w * 0.04, w * 0.63, h * 0.335, 4, 9);
  drips(c, w * 0.08, w * 0.6, h * 0.36, 2, 20);
  snowLedge(c, w * 0.6, w * 0.99, h * 0.505, 6, 8);
  drips(c, w * 0.64, w * 0.95, h * 0.53, 7, 16);
  fir(c, w * 0.09, h * 0.335, 62, 0x1a3f66, 0x3f86a4, 3, 0xa8c8ee);
  fir(c, w * 0.94, h * 0.505, 54, 0x1a3f66, 0x3f86a4, 6, 0xa8c8ee);
  // A rope ladder, a lit cave door and lamps strung between the two rocks.
  c.strokeStyle = css(0x8d7a9c, 0.9);
  c.lineWidth = 1.6;
  c.beginPath();
  for (const x of [w * 0.53, w * 0.53 + 13]) {
    c.moveTo(x, h * 0.34);
    c.lineTo(x + 2, h * 0.7);
  }
  for (let y = h * 0.37; y < h * 0.69; y += 9) {
    c.moveTo(w * 0.53, y);
    c.lineTo(w * 0.53 + 14, y);
  }
  c.stroke();
  lampString(c, w * 0.6, h * 0.36, w * 0.97, h * 0.42, 14, p.warm, dark);
  lampString(c, w * 0.12, h * 0.6, w * 0.6, h * 0.62, 18, p.warm, dark);
  glow(c, w * 0.36, h - 42, 100, p.warm, 0.4);
  archDoor(c, w * 0.36, h - 13, 44, 82, p.warm, 0x3a2748);
  archDoor(c, w * 0.79, h * 0.77, 17, 36, p.warm, 0x3a2748, true);
  lantern(c, w * 0.36 + 38, h - 58, p.warm, 5);
  snowLedge(c, 10, w * 0.94, h - 11, 21, 10);
};

/** A natural arch of ice and rock with lamps strung beneath it. */
const iceArch: Draw = (c, p, w, h) => {
  const dark = 0x1f3272;
  const light = 0x5f86c6;
  const outline: [number, number][] = [
    [w * 0.02, h + 6], [w * 0.06, h * 0.6], [w * 0.14, h * 0.3], [w * 0.3, h * 0.13], [w * 0.52, h * 0.09], [w * 0.74, h * 0.15], [w * 0.9, h * 0.34],
    [w * 0.96, h * 0.62], [w * 0.99, h + 6], [w * 0.74, h + 6], [w * 0.75, h * 0.7], [w * 0.68, h * 0.48], [w * 0.55, h * 0.36], [w * 0.42, h * 0.37],
    [w * 0.31, h * 0.5], [w * 0.26, h * 0.72], [w * 0.28, h + 6],
  ];
  glow(c, w * 0.5, h * 0.7, w * 0.3, 0x6f8cf0, 0.3);
  rock(c, outline, dark, light, 31);
  drips(c, w * 0.32, w * 0.68, h * 0.42, 5, 26);
  for (const [a, b, y] of [[0.17, 0.44, 0.16], [0.4, 0.76, 0.1], [0.68, 0.9, 0.24]] as const) snowLedge(c, w * a, w * b, h * y, Math.round(a * 90), 9);
  fir(c, w * 0.33, h * 0.15, 48, 0x1a3f66, 0x3f86a4, 8, 0xa8c8ee);
  fir(c, w * 0.62, h * 0.12, 38, 0x1a3f66, 0x3f86a4, 11, 0xa8c8ee);
  lampString(c, w * 0.28, h * 0.62, w * 0.74, h * 0.6, 22, p.warm, dark, 24, 3.6);
  archDoor(c, w * 0.15, h - 14, 26, 58, p.warm, 0x3a2748);
  archDoor(c, w * 0.86, h * 0.67, 13, 28, p.warm, 0x3a2748, true);
  snowLedge(c, w * 0.03, w * 0.3, h - 10, 17, 9);
  snowLedge(c, w * 0.72, w * 0.98, h - 10, 19, 9);
};

const FLAGS = [0x2fa39a, 0xd8557c, 0x8a5fc0, 0xe58a72] as const;

/** A tall clock tower with a lantern room and pennants. */
const clockTower: Draw = (c, p, w, h) => {
  const wall = 0x4c3270;
  const rim = 0xf0807e;
  const cx = w / 2;
  const body = (half: number, y0: number, y1: number): void => {
    c.fillStyle = gradient(c, cx - half, 0, cx + half, 0, [[0, mix(wall, DEEP, 0.45)], [0.7, wall], [1, mix(wall, rim, 0.45)]]);
    c.fillRect(cx - half, y0, half * 2, y1 - y0);
    c.save();
    c.beginPath();
    c.rect(cx - half, y0, half * 2, y1 - y0);
    c.clip();
    for (let y = y0, row = 0; y < y1; y += 9, row++) {
      for (let x = cx - half - (row % 2) * 9; x < cx + half; x += 18) {
        c.fillStyle = css((x * 7 + row * 5) % 4 < 1 ? 0x8a5a92 : DEEP, 0.16);
        c.fillRect(x + 1, y + 1, 16, 7);
      }
    }
    c.restore();
  };
  const band = (half: number, y: number): void => {
    c.fillStyle = gradient(c, cx - half, 0, cx + half, 0, [[0, 0x6a4684], [1, 0xf09a8c]]);
    c.fillRect(cx - half, y, half * 2, 7);
    c.fillStyle = css(DEEP, 0.4);
    c.fillRect(cx - half + 2, y + 7, half * 2 - 4, 4);
  };
  body(48, h * 0.36, h + 8);
  body(40, h * 0.2, h * 0.37);
  path(c, [[cx - 54, h * 0.21], [cx - 14, h * 0.09], [cx, 4], [cx + 14, h * 0.09], [cx + 54, h * 0.21]]);
  c.fillStyle = gradient(c, cx - 54, 0, cx + 54, 0, [[0, 0x1d3a5c], [0.6, 0x2c7a80], [1, 0x7fc0a8]]);
  c.fill();
  c.strokeStyle = css(0x12304c, 0.6);
  c.lineWidth = 1.2;
  for (let y = h * 0.1; y < h * 0.2; y += 6) {
    c.beginPath();
    c.moveTo(cx - 54, y + 5);
    c.quadraticCurveTo(cx, y - 3, cx + 54, y + 5);
    c.stroke();
  }
  band(48, h * 0.2);
  band(56, h * 0.36);
  band(54, h * 0.62);
  litWindow(c, cx - 25, h * 0.235, 50, 50, p.warm, 0x2a1b48, true, 1.1);
  c.strokeStyle = css(0x4a2c58);
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(cx, h * 0.235 + 9);
  c.lineTo(cx, h * 0.235 + 25);
  c.lineTo(cx + 13, h * 0.235 + 32);
  c.stroke();
  for (const y of [0.42, 0.52]) for (const dx of [-26, 10]) litWindow(c, cx + dx, h * y, 16, 26, p.warm, 0x2a1b48);
  for (const dx of [-28, 12]) litWindow(c, cx + dx, h * 0.68, 17, 28, p.warm, 0x2a1b48);
  awning(c, cx - 50, h * 0.79, 100, 15, 0x9a3a68, 0xc88a90);
  litWindow(c, cx - 15, h * 0.85, 30, 60, p.warm, 0x2a1b48);
  bunting(c, cx - 56, h * 0.38, 4, h * 0.66, 12, FLAGS);
  bunting(c, cx + 56, h * 0.38, w - 4, h * 0.6, 12, FLAGS);
};

/** Houses piled up a hillside, with awnings, washing and strings of lamps. */
const rooftops: Draw = (c, p, w, h) => {
  const base = { warm: p.warm, rim: 0xf58a84, lit: 0.72 };
  const walls = [0x4a3474, 0x603a78, 0x37447a, 0x6e3d70];
  const roofs = [0x7c3258, 0x24596e, 0x57295e, 0x2b6a72];
  const list: [number, number, number, number][] = [
    [0.3, 0.52, 78, 110], [0.56, 0.6, 72, 130], [0.08, 0.7, 84, 120], [0.76, 0.78, 76, 128],
    [0.24, 0.84, 92, 96], [0.5, 0.92, 88, 118], [0, 1.02, 86, 92], [0.72, 1.02, 100, 88], [0.3, 1.04, 84, 66],
  ];
  list.forEach(([x, y, hw, hh], i) => cottage(c, w * x + 8, h * y, hw, hh, { ...base, wall: walls[i % 4], roof: roofs[(i * 3) % 4] }, i + 70));
  awning(c, w * 0.03 + 4, h * 0.88, 74, 13, 0x2a7f80, 0xd8a8a0);
  awning(c, w * 0.75, h * 0.88, 82, 13, 0xa83a66, 0xd8a8a0);
  lampString(c, w * 0.12, h * 0.48, w * 0.6, h * 0.42, 24, p.warm, 0x2a1b48);
  lampString(c, w * 0.36, h * 0.74, w * 0.9, h * 0.7, 26, p.warm, 0x2a1b48);
  bunting(c, w * 0.62, h * 0.38, w * 0.98, h * 0.6, 16, FLAGS, 10);
};

/** A music hall with a ribbed dome. */
const domeHall: Draw = (c, p, w, h) => {
  const cx = w / 2;
  const wall = 0x523472;
  const dome = (x: number, y: number, rx: number, ry: number): void => {
    c.save();
    c.beginPath();
    c.moveTo(x - rx, y);
    c.bezierCurveTo(x - rx * 1.25, y - ry * 0.8, x - rx * 0.35, y - ry, x, y - ry * 1.35);
    c.bezierCurveTo(x + rx * 0.35, y - ry, x + rx * 1.25, y - ry * 0.8, x + rx, y);
    c.closePath();
    c.fillStyle = gradient(c, x - rx, 0, x + rx, 0, [[0, 0x1b2f5c], [0.55, 0x2b7280], [0.85, 0x6cc0ae], [1, 0xe0a48c]]);
    c.fill();
    c.clip();
    c.strokeStyle = css(0x142a4e, 0.45);
    c.lineWidth = 1.6;
    for (const k of [0.25, 0.6, 0.88]) {
      c.beginPath();
      c.ellipse(x, y, rx * k, ry * 1.1, 0, Math.PI, 0);
      c.stroke();
    }
    c.restore();
    c.fillStyle = css(0x9a6a7c);
    c.fillRect(x - 1.5, y - ry * 1.35 - 20, 3, 26);
    path(c, [[x + 1, y - ry * 1.35 - 20], [x + 20, y - ry * 1.35 - 14], [x + 1, y - ry * 1.35 - 8]]);
    c.fillStyle = css(0xd8557c);
    c.fill();
  };
  dome(cx, h * 0.46, w * 0.27, h * 0.24);
  dome(w * 0.14, h * 0.62, w * 0.11, h * 0.12);
  dome(w * 0.86, h * 0.62, w * 0.11, h * 0.12);
  for (const [x, y, half] of [[0.14, 0.62, 0.1], [0.86, 0.62, 0.1], [0.5, 0.46, 0.26]] as const) {
    c.fillStyle = gradient(c, w * (x - half), 0, w * (x + half), 0, [[0, mix(wall, DEEP, 0.4)], [0.7, wall], [1, 0xb05a80]]);
    c.fillRect(w * (x - half), h * y, w * half * 2, h);
    c.fillStyle = gradient(c, w * (x - half), 0, w * (x + half), 0, [[0, 0x6a4684], [1, 0xf09a8c]]);
    c.fillRect(w * (x - half) - 5, h * y - 3, w * half * 2 + 10, 8);
    c.fillStyle = css(DEEP, 0.35);
    c.fillRect(w * (x - half), h * y + 5, w * half * 2, 4);
  }
  c.fillStyle = css(0x6a4684);
  c.fillRect(0, h * 0.8, w, 6);
  c.fillStyle = gradient(c, 0, 0, w, 0, [[0, 0x35245c], [1, 0x744074]]);
  c.fillRect(0, h * 0.8 + 6, w, h);
  for (let i = -2; i <= 2; i++) litWindow(c, cx + i * 28 - 8, h * 0.52, 16, 38, p.warm, 0x2a1b48);
  for (let i = -2; i <= 2; i++) litWindow(c, cx + i * 28 - 7, h * 0.69, 14, 22, p.warm, 0x2a1b48);
  for (const x of [0.1, 0.18, 0.82, 0.9]) litWindow(c, w * x - 5, h * 0.67, 10, 22, p.warm, 0x2a1b48);
  for (let x = 16; x < w - 20; x += 36) litWindow(c, x, h * 0.86, 18, 40, p.warm, 0x2a1b48, false, 0.8);
  lampString(c, 4, h * 0.6, cx - w * 0.26, h * 0.56, 16, p.warm, 0x2a1b48);
  lampString(c, cx + w * 0.26, h * 0.56, w - 4, h * 0.6, 16, p.warm, 0x2a1b48);
};

/** A patchwork balloon with a basket and a little burner light. */
const balloon: Draw = (c, p, w, h) => {
  const cx = w / 2;
  const r = w * 0.44;
  const cy = r + 4;
  const colours = [0xc2486e, 0xe08a78, 0x2a8a8c, 0x7a4fa8, 0xc2486e, 0x2a8a8c];
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, Math.PI * 0.86, Math.PI * 0.14);
  c.quadraticCurveTo(cx + r * 0.6, cy + r * 1.0, cx + 11, cy + r * 1.32);
  c.lineTo(cx - 11, cy + r * 1.32);
  c.quadraticCurveTo(cx - r * 0.6, cy + r * 1.0, cx - r * 0.905, cy + r * 0.42);
  c.closePath();
  c.fillStyle = css(colours[0]);
  c.fill();
  c.clip();
  [1.05, 0.72, 0.36].forEach((k, i) => {
    c.beginPath();
    c.ellipse(cx, cy + r * 0.1, r * k, r * 1.5, 0, 0, Math.PI * 2);
    c.fillStyle = css(colours[i + 1]);
    c.fill();
  });
  c.fillStyle = css(0xf0b0a0, 0.5);
  c.fillRect(0, cy - 6, w, 9);
  c.fillStyle = gradient(c, cx - r, 0, cx + r, 0, [[0, 0x2a1850, 0.6], [0.5, 0x2a1850, 0.05], [0.8, 0xffd0a0, 0.2], [1, 0xffc088, 0.55]]);
  c.fillRect(0, 0, w, h);
  glow(c, cx, cy + r * 1.3, r * 0.8, p.warm, 0.6);
  c.restore();
  c.strokeStyle = css(0x4a2f50);
  c.lineWidth = 1.2;
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(cx + s * 10, cy + r * 1.32);
    c.lineTo(cx + s * 9, h - 22);
  }
  c.stroke();
  roundRect(c, cx - 12, h - 24, 24, 19, 5);
  c.fillStyle = gradient(c, cx - 12, 0, cx + 12, 0, [[0, 0x4f2f3c], [1, 0xb87458]]);
  c.fill();
  c.fillStyle = css(DEEP, 0.3);
  for (let y = h - 20; y < h - 7; y += 5) c.fillRect(cx - 12, y, 24, 1.5);
};

/** A giant mossy tree with a lamp-lit house among its branches. */
const treeHouse: Draw = (c, p, w, h) => {
  const dark = 0x23312f;
  const bark = 0x6f6a45;
  const cx = w * 0.46;
  const rand = random(19);
  glow(c, cx + 40, h * 0.6, 170, p.warm, 0.2);
  for (const [dx, bend] of [[-104, 10], [-58, 8], [50, -8], [98, -12]] as const) limb(c, cx + dx, h + 6, 18, cx + dx * 0.12, h - 92, 46, bend, dark, bark);
  limb(c, cx, h + 8, 104, cx + 6, h * 0.24, 62, 14, dark, bark);
  for (const [y, x1, y1, w0] of [[0.44, 0.06, 0.24, 30], [0.42, 0.94, 0.2, 32], [0.34, 0.26, 0.1, 26], [0.34, 0.74, 0.08, 26]] as const) {
    limb(c, cx, h * y, w0, w * x1, h * y1, 10, (x1 - 0.5) * -34, dark, bark);
  }
  // Moss creeping up the shady side and over the roots.
  const moss = [0x123f3a, 0x1c5e44, 0x3f8a42, 0x9cc24e];
  foliage(c, [[cx - 40, h - 60, 17], [cx - 34, h - 100, 13], [cx - 40, h - 140, 11], [cx + 40, h - 34, 15], [cx - 64, h - 14, 17], [cx + 76, h - 12, 18], [cx - 24, h * 0.42, 12], [cx + 26, h * 0.36, 11]], moss, 7, 2.8);
  // The house on its deck.
  const deck = h * 0.62;
  const hx = cx + 18;
  limb(c, cx + 20, deck + 58, 10, hx + 96, deck + 4, 7, 0, dark, bark);
  cottage(c, hx + 8, deck, 82, 54, { wall: 0x7a5038, roof: 0x7c3f3c, warm: p.warm, rim: 0xffd890, lit: 1 }, 23);
  c.fillStyle = gradient(c, 0, deck, 0, deck + 9, [[0, 0xb98a50], [1, 0x4f3a30]]);
  c.fillRect(hx - 14, deck, 128, 8);
  c.strokeStyle = css(0x8a6a44);
  c.lineWidth = 2.4;
  c.beginPath();
  for (let x = hx - 10; x <= hx + 112; x += 17) {
    c.moveTo(x, deck);
    c.lineTo(x, deck - 17);
  }
  c.moveTo(hx - 12, deck - 16);
  c.lineTo(hx + 114, deck - 16);
  c.stroke();
  lantern(c, hx + 112, deck + 22, p.warm, 6);
  lantern(c, hx - 8, deck + 24, p.warm, 5);
  c.strokeStyle = css(0x8a6a44, 0.9);
  c.lineWidth = 1.8;
  c.beginPath();
  for (const x of [hx + 66, hx + 82]) {
    c.moveTo(x, deck + 6);
    c.lineTo(x + 2, h);
  }
  for (let y = deck + 16; y < h; y += 12) {
    c.moveTo(hx + 66, y);
    c.lineTo(hx + 84, y);
  }
  c.stroke();
  litWindow(c, cx - 18, h - 70, 32, 46, p.warm, 0x3a2a28, true, 1.2);
  // The crown.
  const tones = [0x0b3a38, 0x135a45, 0x2a8844, 0x86bd46];
  foliage(c, [[w * 0.5, 72, 60], [w * 0.29, 84, 54], [w * 0.72, 82, 54], [w * 0.13, 122, 42], [w * 0.87, 118, 42], [w * 0.4, 112, 44], [w * 0.62, 112, 46], [w * 0.2, 128, 34], [w * 0.8, 130, 34]], tones, 29, 4.6);
  for (let i = 0; i < 26; i++) strand(c, w * (0.04 + rand() * 0.92), 124 + rand() * 40, 28 + rand() * 88, 0x1d5a3c, i + 50, i % 3 ? 0x2f7d40 : 0x74ab44);
  lampString(c, w * 0.06, h * 0.36, cx - 30, h * 0.46, 26, p.warm, dark);
};

/** An islet drifting in the air: grass on top, roots and a thread of water below. */
const isle: Draw = (c, p, w, h) => {
  const top = h * 0.42;
  const outline: [number, number][] = [
    [w * 0.06, top], [w * 0.94, top], [w * 0.88, top + 26], [w * 0.74, top + 42], [w * 0.68, top + 74], [w * 0.56, top + 88], [w * 0.5, top + 124], [w * 0.42, top + 92], [w * 0.3, top + 72], [w * 0.24, top + 42], [w * 0.1, top + 24],
  ];
  for (let i = 0; i < 9; i++) strand(c, w * (0.2 + i * 0.075), top + 40, 44 + ((i * 37) % 60), 0x5a4a44, i + 4);
  rock(c, outline, 0x2c3f4a, 0x8a7a5c, 3);
  falls(c, w * 0.83, top + 8, 12, h - top - 14, 0xc8f0e4, 5);
  const grass = [0x14594a, 0x2a8a48, 0x62b440, 0xc4dc5c];
  const edge: [number, number, number][] = [];
  for (let x = w * 0.08; x <= w * 0.93; x += 12) edge.push([x, top + 1 + Math.sin(x) * 2, 9]);
  foliage(c, edge, grass, 13, 2.8);
  for (let i = 0; i < 9; i++) strand(c, w * (0.1 + i * 0.095), top + 6, 14 + ((i * 23) % 30), 0x1d6a42, i + 30, 0x3f9444);
  cottage(c, w * 0.32, top - 2, 50, 30, { wall: 0x8a6248, roof: 0x8a4644, warm: p.warm, rim: 0xffd890, lit: 1 }, 5);
  c.fillStyle = css(0x4a382f);
  c.fillRect(w * 0.7 - 3, top - 40, 7, 42);
  foliage(c, [[w * 0.7, top - 58, 25], [w * 0.62, top - 42, 17], [w * 0.79, top - 44, 18]], grass, 17, 3.2);
};

/** A mossy cliff with a waterfall and a mossy hut beside it. */
const cliff: Draw = (c, p, w, h) => {
  // Room at the sides for the moss that hangs over the edges.
  c.translate(w * 0.06, 0);
  c.scale(0.88, 1);
  const dark = 0x1d3b44;
  const light = 0x77876a;
  rock(c, [[0, h + 6], [w * 0.04, h * 0.5], [w * 0.1, h * 0.26], [w * 0.2, h * 0.14], [w * 0.46, h * 0.13], [w * 0.5, h * 0.3], [w * 0.5, h + 6]], dark, light, 12);
  rock(c, [[w * 0.62, h + 6], [w * 0.62, h * 0.34], [w * 0.66, h * 0.22], [w * 0.86, h * 0.2], [w * 0.95, h * 0.4], [w, h * 0.66], [w, h + 6]], dark, light, 15);
  c.fillStyle = css(mix(dark, DEEP, 0.4));
  c.fillRect(w * 0.44, h * 0.2, w * 0.22, h);
  falls(c, w * 0.55, h * 0.18, w * 0.17, h * 0.78, 0xb8e8dc, 6);
  glow(c, w * 0.55, h - 16, 76, 0xd8fbe8, 0.55);
  rock(c, [[w * 0.36, h + 6], [w * 0.4, h * 0.93], [w * 0.5, h * 0.91], [w * 0.62, h * 0.94], [w * 0.7, h + 6]], dark, light, 18);
  const moss = [0x0f4a40, 0x1f7348, 0x4f9c42, 0xb6d254];
  const drape = (x0: number, x1: number, y: number, r: number, seed: number): void => {
    const list: [number, number, number][] = [];
    for (let x = x0; x <= x1; x += r * 1.1) list.push([x, y + Math.sin(x * 0.7) * 3, r * (0.8 + ((x * 7) % 5) * 0.09)]);
    foliage(c, list, moss, seed, 3.2);
    for (let x = x0; x <= x1; x += 9) strand(c, x, y + r * 0.6, 12 + ((x * 13) % 40), 0x1b5c40, Math.round(x) + seed, 0x3c8a42);
  };
  drape(w * 0.16, w * 0.48, h * 0.14, 14, 3);
  drape(w * 0.64, w * 0.88, h * 0.21, 13, 5);
  drape(w * 0.05, w * 0.34, h * 0.52, 12, 8);
  drape(w * 0.78, w * 0.99, h * 0.62, 12, 11);
  cottage(c, w * 0.1, h * 0.5, 60, 38, { wall: 0x7a5a48, roof: 0x7c4038, warm: p.warm, rim: 0xffd890, lit: 1 }, 31);
  litWindow(c, w * 0.76, h * 0.72, 22, 30, p.warm, 0x33302c, true, 1.4);
  litWindow(c, w * 0.18, h * 0.76, 26, 38, p.warm, 0x33302c, true, 1.3);
  foliage(c, [[w * 0.27, h * 0.06 + 16, 24], [w * 0.36, h * 0.06 + 22, 18], [w * 0.75, h * 0.12, 20]], moss, 22, 3.4);
};

/** An old stone arch, grown over with moss and hung with lamps. */
const mossArch: Draw = (c, p, w, h) => {
  rock(c, [
    [w * 0.06, h + 6], [w * 0.09, h * 0.6], [w * 0.16, h * 0.34], [w * 0.32, h * 0.2], [w * 0.52, h * 0.17], [w * 0.72, h * 0.22], [w * 0.87, h * 0.38],
    [w * 0.92, h * 0.64], [w * 0.95, h + 6], [w * 0.72, h + 6], [w * 0.73, h * 0.72], [w * 0.66, h * 0.52], [w * 0.55, h * 0.42], [w * 0.42, h * 0.42],
    [w * 0.31, h * 0.54], [w * 0.27, h * 0.74], [w * 0.28, h + 6],
  ], 0x1d3b44, 0x77876a, 23);
  const moss = [0x0f4a40, 0x1f7348, 0x4f9c42, 0xa4c850];
  for (let i = 0; i < 15; i++) strand(c, w * (0.3 + i * 0.03), h * 0.42, 26 + ((i * 31) % 64), 0x1b5c40, i + 9, i % 3 ? 0x3c8a42 : 0x74ab44);
  foliage(c, [
    [w * 0.14, h * 0.36, 15], [w * 0.22, h * 0.26, 18], [w * 0.32, h * 0.18, 20], [w * 0.43, h * 0.15, 21], [w * 0.55, h * 0.15, 22], [w * 0.67, h * 0.19, 20], [w * 0.78, h * 0.27, 18], [w * 0.87, h * 0.38, 15],
    [w * 0.1, h * 0.94, 20], [w * 0.2, h * 0.98, 18], [w * 0.8, h * 0.97, 20], [w * 0.9, h * 0.93, 18],
  ], moss, 51, 3.4);
  // A slim tree growing from the crown.
  limb(c, w * 0.6, h * 0.17, 9, w * 0.63, h * 0.02 + 14, 5, 4, 0x23312f, 0x6f6a45);
  foliage(c, [[w * 0.63, 22, 20], [w * 0.57, 32, 14], [w * 0.69, 33, 14]], moss, 14, 3.2);
  lampString(c, w * 0.29, h * 0.64, w * 0.72, h * 0.62, 24, p.warm, 0x23312f, 24, 3.6);
  litWindow(c, w * 0.12, h * 0.68, 20, 28, p.warm, 0x33302c, true, 1.4);
  litWindow(c, w * 0.8, h * 0.58, 15, 18, p.warm, 0x33302c, true, 1.4);
};

const LANDMARKS = {
  crystals: { w: 300, h: 330, draw: crystals },
  frostTree: { w: 360, h: 410, draw: frostTree },
  cabinRock: { w: 340, h: 400, draw: cabinRock },
  iceArch: { w: 380, h: 270, draw: iceArch },
  clockTower: { w: 230, h: 430, draw: clockTower },
  rooftops: { w: 400, h: 330, draw: rooftops },
  domeHall: { w: 320, h: 350, draw: domeHall },
  balloon: { w: 120, h: 168, draw: balloon },
  treeHouse: { w: 420, h: 440, draw: treeHouse },
  isle: { w: 250, h: 270, draw: isle },
  cliff: { w: 330, h: 380, draw: cliff },
  mossArch: { w: 380, h: 280, draw: mossArch },
  ...DESERT_LANDMARKS,
  ...COUNTRY_LANDMARKS,
  ...SKY_LANDMARKS,
  ...CUBE_LANDMARKS,
  ...RUNG_LANDMARKS,
  ...SPOOKY_LANDMARKS,
  ...MANOR_LANDMARKS,
} satisfies Record<string, Landmark>;

export type LandmarkId = keyof typeof LANDMARKS;

/** What stands on the ground, and what floats, in each theme. */
export const STANDING: Record<ThemeId, readonly LandmarkId[]> = {
  ice: ['cabinRock', 'crystals', 'frostTree', 'iceArch'],
  town: ['clockTower', 'rooftops', 'domeHall'],
  meadow: ['treeHouse', 'cliff', 'mossArch'],
  desert: ['mesaTown', 'cactusHouse', 'sandArch', 'oasisHall', 'caravan'],
  countryside: ['windmill', 'redVillage', 'greatOak', 'barn', 'stoneBridge'],
  sky: ['spireHome', 'fallsIsle', 'skyArch', 'isleVillage', 'balloonDock'],
  cube: ['cubeCastle', 'toyTrain', 'cubeOak', 'cubeRainbow', 'cubeTown'],
  rung: ['stiltStack', 'treeDecks', 'tankTower', 'roofTerrace', 'scaffoldTower'],
  spooky: ['crookedManor', 'owlTree', 'pumpkinHouse', 'hatTower', 'rootArch'],
  ...MANOR_STANDING,
};
export const FLOATING: Record<ThemeId, readonly LandmarkId[]> = { ice: [], town: ['balloon'], meadow: ['isle'], desert: [], countryside: ['kite'], sky: ['roseBalloon', 'skyIslet', 'violetBalloon'], cube: ['cubeBalloon', 'cubeCloudlet'], rung: ['cableCabin', 'patchKite'], spooky: ['batFlock', 'paperLanterns'], ...MANOR_FLOATING };
/** The colour of the air in front of the landmarks of each later world. */
const OWN_AIR: Partial<Record<ThemeId, number>> = { desert: DESERT_AIR, countryside: COUNTRY_AIR, sky: SKY_AIR, cube: CUBE_AIR, rung: RUNG_AIR, spooky: SPOOKY_AIR, ...MANOR_AIR };

/** One landmark as a texture. Its foot sinks into a glowing mist, which keeps the play layer clear in front of it. */
export function landmarkTexture(scene: Phaser.Scene, theme: ThemeId, id: LandmarkId, turning = false): string {
  const { w, h } = LANDMARKS[id];
  const draw = turning ? MILL_TURNING.draw : LANDMARKS[id].draw;
  const p = PALETTES[theme];
  return canvasTexture(scene, `landmark-${id}${turning ? '-turning' : ''}`, w, h, (c) => {
    draw(c, p, w, h);
    c.setTransform(1, 0, 0, 1, 0, 0);
    grain(c, w, h, 0.09);
    const own = OWN_AIR[theme];
    if (own !== undefined) {
      // The foot sinks into the light of the day, so coins and characters stand clear in front.
      // Islands and block towns are full of detail, so they get a little more air.
      const veil = theme === 'sky' || theme === 'cube' ? 0.1 : theme === 'rung' ? 0.12 : isManor(theme) ? MANOR_VEIL[theme] : 0;
      tintDown(c, w, h, FLOATING[theme].includes(id) ? [[0, own, 0.12 + veil], [1, own, 0.2 + veil]] : [[0, own, 0.12 + veil], [0.45, own, 0.2 + veil], [1, own, 0.5 + veil]]);
      return;
    }
    const air = theme === 'ice' ? 0x2f78a0 : theme === 'town' ? 0x9a4a86 : 0x3f9a78;
    tintDown(c, w, h, FLOATING[theme].includes(id) ? [[0, air, 0.16], [1, air, 0.3]] : [[0, air, theme === 'meadow' ? 0.2 : 0.08], [0.45, air, theme === 'meadow' ? 0.26 : 0.16], [1, air, 0.5]]);
  });
}


/** The sails of the windmill landmark as their own picture, and where their hub stands in it. */
export function millSails(scene: Phaser.Scene): { key: string; hubX: number; hubY: number } {
  const { sails, hub } = MILL_TURNING;
  const key = canvasTexture(scene, 'landmark-windmill-sails', sails, sails, (c) => {
    paintSails(c, sails);
    tintDown(c, sails, sails, [[0, COUNTRY_AIR, 0.14], [1, COUNTRY_AIR, 0.2]]);
  });
  return { key, hubX: hub.x * LANDMARKS.windmill.w, hubY: hub.y * LANDMARKS.windmill.h };
}
