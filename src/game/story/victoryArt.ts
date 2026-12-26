/**
 * Everything the victory scene draws that no other scene has: the town square on a feast day,
 * the coin sack, what each townsperson gets back, and the confetti. All drawn in code, in stage
 * coordinates. Each thing has its own function, so it can be repainted on its own.
 */
import type Phaser from 'phaser';
import { cottage } from '../art/backdrop';
import { canvasTexture, css, ellipse, gradient, grain, litWindow, path, roundRect, type C } from '../art/canvas';
import { awning, bunting } from '../art/landmarks';
import { largeCoin } from '../art/propArt';
import { PALETTES, STYLE, lighten, shade } from '../art/style';
import { reducedMotion } from '../level/falling'; // the one reduced motion switch for now (TODO phase 7)
import { ground, hills, sky } from '../ui/scenery';

/** Where the townspeople stand, and where the hero and the thief stand in front of them. */
export const BACK = 400;
export const FRONT = 502;
const STAGE = 720;
/** Scenery carries on this far past the stage, for wide screens. */
const EDGE = 280;

/** TODO(phase 7): hops, sways, spins and confetti all pass through here, so reduced motion can still them. */
export const calm = (amount: number): number => (reducedMotion() ? 0 : amount);

/** The town square: sky, roofs, cottages and flags for the celebration. */
export function drawSquare(scene: Phaser.Scene): void {
  sky(scene, 'town', -EDGE, STAGE + EDGE);
  hills(scene, 'town', 368, -EDGE, STAGE + EDGE, [
    { id: 'balloon', x: 210, scale: 0.8, up: 215 }, { id: 'clockTower', x: 40, scale: 0.85 }, { id: 'domeHall', x: 660, scale: 0.8 },
    { id: 'rooftops', x: -200, scale: 0.85 }, { id: 'rooftops', x: 940, scale: 0.9, flip: true }, { id: 'balloon', x: 560, scale: 0.6, up: 265 },
  ]);
  ground(scene, 'town', BACK - 8, -EDGE, STAGE + EDGE);
  drawCottages(scene);
  drawFlags(scene);
}

function drawCottages(scene: Phaser.Scene): void {
  const p = PALETTES.town;
  const house = (x: number, w: number, h: number, wall: number, roof: number): void => {
    const [pw, ph] = [w + 60, h + 110];
    const key = canvasTexture(scene, `victory-house-${x}`, pw, ph, (c) => {
      cottage(c, 30, ph, w, h, { wall, roof, warm: p.warm, rim: 0xffb08a, lit: 0.85 }, w + h);
      awning(c, 30 + w / 2 - 26, ph - 58, 52, 11, 0xa84068, 0xe0b0a0);
      litWindow(c, 30 + w / 2 - 13, ph - 42, 26, 50, p.warm, 0x3a2358);
      grain(c, pw, ph, 0.1);
    });
    scene.add.image(x - 30, BACK - 5, key).setOrigin(0, 1);
  };
  house(-200, 120, 110, 0x7a4f86, 0x2a6a78);
  house(-40, 110, 130, 0x9a5a7a, 0x4a2f6e);
  house(200, 126, 92, 0x5f5a94, 0x8a3f5e);
  house(430, 116, 100, 0x8a5080, 0x2a6a78);
  house(690, 112, 128, 0x9a5a7a, 0x4a2f6e);
  house(860, 120, 110, 0x7a4f86, 0x8a3f5e);
  for (const x of [20, 300, 520, 700]) {
    scene.add.image(x, BACK - 2, 'soft-glow').setDisplaySize(180, 34).setTint(STYLE.lamplight).setAlpha(0.55);
  }
}

/** Strings of little flags across the square. */
function drawFlags(scene: Phaser.Scene): void {
  const [w, h] = [STAGE + EDGE * 2, 130];
  const key = canvasTexture(scene, 'victory-flags', w, h, (c) => {
    const colours = [0xff7aa8, 0x6fd3f2, 0xb4e650, 0xc99aff, 0xffa552];
    for (let x = 0; x < w; x += 320) bunting(c, x, 6, x + 320, 6, 17, colours, 11);
  });
  scene.add.image(-EDGE, 134, key).setOrigin(0).setAlpha(0.95);
}

// ----- Props -----

/** A small drawing baked at twice its size, held in a container so it can be moved and scaled freely. */
function prop(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: C) => void): Phaser.GameObjects.Container {
  const baked = canvasTexture(scene, `victory-${key}`, w * 2, h * 2, (c) => {
    c.scale(2, 2);
    draw(c);
  });
  return scene.add.container(0, 0, [scene.add.image(0, 0, baked).setScale(0.5).setOrigin(0.5, 1)]);
}

const line = (c: C, colour: number, width = 2): void => {
  c.strokeStyle = css(colour);
  c.lineWidth = width;
  c.stroke();
};

/** The big sack of coins the hero carried home. */
export function sack(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const cloth = 0xc9a06a;
  const box = prop(scene, 'sack', 84, 80, (c) => {
    ellipse(c, 42, 74, 36, 5, css(0x1a1038, 0.3));
    c.beginPath();
    c.moveTo(30, 24);
    c.bezierCurveTo(4, 36, -2, 72, 22, 74);
    c.lineTo(62, 74);
    c.bezierCurveTo(86, 72, 80, 36, 54, 24);
    c.closePath();
    c.fillStyle = gradient(c, 10, 30, 70, 74, [[0, lighten(cloth, 0.3)], [0.5, cloth], [1, shade(cloth, 0.3)]]);
    c.fill();
    line(c, shade(cloth, 0.55), 2.5);
    path(c, [[30, 24], [22, 8], [36, 14], [44, 6], [52, 14], [64, 9], [54, 24]]);
    c.fillStyle = css(lighten(cloth, 0.15));
    c.fill();
    line(c, shade(cloth, 0.55), 2);
    roundRect(c, 27, 21, 30, 7, 3);
    c.fillStyle = css(0xa84068);
    c.fill();
  });
  const coin = largeCoin(scene, 2);
  // Coins heaped at the mouth and on the ground beside it.
  for (const [x, y, k] of [[-10, -72, 0.45], [9, -75, 0.45], [0, -68, 0.5], [44, -10, 0.45], [56, -8, 0.4]]) {
    box.add(scene.add.image(x, y, coin).setScale(k));
  }
  return box;
}

/** The little pile of coins someone has got back, at their feet. */
export function coinPile(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const coin = largeCoin(scene, 2);
  const spots: [number, number][] = [[-12, -8], [2, -8], [16, -8], [-5, -18], [9, -18], [2, -28]];
  return scene.add.container(0, 0, spots.map(([x, y]) => scene.add.image(x, y, coin).setScale(0.42)));
}

/** A cinnamon bun, warm from the oven. */
export function bun(scene: Phaser.Scene): Phaser.GameObjects.Container {
  return prop(scene, 'bun', 44, 36, (c) => {
    ellipse(c, 22, 24, 20, 11, css(0x9a5a2c));
    ellipse(c, 22, 20, 18, 12, gradient(c, 8, 8, 34, 30, [[0, 0xf6c888], [1, 0xc07a3c]]));
    c.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.3) {
      const r = 1 + a * 0.95;
      c.lineTo(22 + Math.cos(a) * r, 20 + Math.sin(a) * r * 0.62);
    }
    line(c, 0x8a4a24, 2.2);
    c.beginPath();
    c.moveTo(10, 16);
    c.quadraticCurveTo(18, 25, 24, 14);
    c.quadraticCurveTo(29, 22, 35, 17);
    line(c, 0xfdf4e8, 2.6);
  });
}

/** The town clock, ticking again. Its two hands are the second and third children. */
export function clock(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const box = prop(scene, 'clock', 52, 52, (c) => {
    ellipse(c, 26, 26, 24, 24, css(0x4a2f6e));
    ellipse(c, 26, 26, 21, 21, gradient(c, 8, 8, 44, 44, [[0, 0xbfe4ea], [1, 0x6fa8c0]]));
    ellipse(c, 26, 26, 17, 17, css(0xfbfaf4));
    c.fillStyle = css(0x4a3048);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.fillRect(26 + Math.cos(a) * 14 - 1, 26 + Math.sin(a) * 14 - 1, 2, 2);
    }
  });
  const hand = (length: number, width: number): Phaser.GameObjects.Rectangle =>
    scene.add.rectangle(0, -26, width, length, 0x3a2358).setOrigin(0.5, 1);
  box.add([hand(14, 3), hand(9, 4), scene.add.circle(0, -26, 3, 0x3a2358)]);
  return box;
}

/** A daisy, for Dot's spring planting. */
export function daisy(scene: Phaser.Scene, petals: number): Phaser.GameObjects.Container {
  return prop(scene, `daisy-${petals}`, 26, 40, (c) => {
    c.beginPath();
    c.moveTo(13, 40);
    c.quadraticCurveTo(10, 28, 13, 14);
    line(c, 0x3f8f4c, 2.4);
    ellipse(c, 7, 30, 6, 3, css(0x4aa43a));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ellipse(c, 13 + Math.cos(a) * 7, 13 + Math.sin(a) * 7, 4.4, 4.4, css(petals));
    }
    ellipse(c, 13, 13, 5, 5, css(0x8a5ab0));
  });
}

/** A paper boat on a little wave, for the free ferry rides. */
export function boat(scene: Phaser.Scene): Phaser.GameObjects.Container {
  return prop(scene, 'boat', 70, 52, (c) => {
    path(c, [[34, 4], [34, 32], [56, 32]]);
    c.fillStyle = css(0xfdf6f0);
    c.fill();
    line(c, 0x4a5a8a, 1.8);
    path(c, [[31, 10], [31, 32], [16, 32]]);
    c.fillStyle = css(0xff9ec0);
    c.fill();
    line(c, 0x4a5a8a, 1.8);
    path(c, [[6, 33], [64, 33], [52, 45], [18, 45]]);
    c.fillStyle = gradient(c, 0, 33, 0, 45, [[0, 0x6fa8e0], [1, 0x3a5a9a]]);
    c.fill();
    line(c, 0x2a3a6a, 2);
    c.beginPath();
    for (let x = 2; x <= 68; x += 6) c.lineTo(x, 47 + Math.sin(x / 5) * 2.5);
    line(c, 0x9ae4f6, 3);
  });
}

/** Little Wren's piggy bank. */
export function piggy(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const pink = 0xf49ac0;
  const box = prop(scene, 'piggy', 58, 46, (c) => {
    for (const x of [14, 34]) {
      roundRect(c, x, 34, 8, 10, 3);
      c.fillStyle = css(shade(pink, 0.3));
      c.fill();
    }
    path(c, [[34, 14], [37, 2], [46, 13]]);
    c.fillStyle = css(shade(pink, 0.15));
    c.fill();
    ellipse(c, 27, 25, 22, 16, gradient(c, 10, 10, 44, 40, [[0, lighten(pink, 0.45)], [0.5, pink], [1, shade(pink, 0.25)]]));
    ellipse(c, 48, 26, 7, 8, css(shade(pink, 0.12)));
    for (const x of [46, 50]) ellipse(c, x, 26, 1.3, 2.2, css(0x8a3a62));
    ellipse(c, 39, 20, 2.3, 2.6, css(0x2a1238));
    roundRect(c, 18, 10, 14, 3, 1.5);
    c.fillStyle = css(0x8a3a62);
    c.fill();
    c.beginPath();
    c.arc(5, 22, 3.6, 0.4, Math.PI * 1.9);
    line(c, shade(pink, 0.25), 2);
  });
  box.add(scene.add.image(-4, -40, largeCoin(scene, 2)).setScale(0.4));
  return box;
}

/** A happy heart. */
export function heart(scene: Phaser.Scene): Phaser.GameObjects.Container {
  return prop(scene, 'heart', 28, 26, (c) => {
    c.beginPath();
    c.moveTo(14, 24);
    c.bezierCurveTo(-6, 10, 4, -3, 14, 7);
    c.bezierCurveTo(24, -3, 34, 10, 14, 24);
    c.closePath();
    c.fillStyle = gradient(c, 0, 2, 0, 24, [[0, 0xffa8cc], [1, 0xd6489a]]);
    c.fill();
    line(c, 0x8a2a6a, 1.8);
    ellipse(c, 8, 8, 2.6, 2, css(0xffffff, 0.8));
  });
}

/** The pictures beside the final stats. */
export function statIcon(scene: Phaser.Scene, id: 'time' | 'coins' | 'lives'): Phaser.GameObjects.Container {
  if (id === 'time') return clock(scene);
  if (id === 'lives') {
    const box = heart(scene);
    box.setScale(1.7);
    return box;
  }
  return scene.add.container(0, 0, [scene.add.image(0, -24, largeCoin(scene, 2)).setScale(0.95)]);
}

/** Paper confetti drifting down, redrawn each frame from the time passed. */
export function confetti(g: Phaser.GameObjects.Graphics, t: number, width: number): void {
  g.clear();
  if (calm(1) === 0) return;
  const colours = [0xff7aa8, 0x6fd3f2, 0xb4e650, 0xc99aff, 0xffffff];
  const left = (STAGE - width) / 2;
  for (let i = 0; i < 60; i++) {
    const x = left + ((i * 137 + Math.sin(t / 500 + i) * 26 + width) % width);
    const y = (i * 61 + t * (0.05 + (i % 5) * 0.012)) % 540;
    const flip = Math.abs(Math.sin(t / 220 + i * 1.7));
    g.fillStyle(colours[i % colours.length], 0.95).fillRect(x, y, 8, 3 + flip * 6);
  }
}
