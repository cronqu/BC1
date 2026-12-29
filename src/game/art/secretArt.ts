/**
 * Art for the secrets: chimes, hidden objects, star pads, the clue twinkle and bonus coins.
 * A world dresses them with a skin. To add one, add an entry to SKINS.
 * Colours stay clear of coin gold and the hazard colours (see style.ts).
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, glow, gradient, path, roundRect, type C } from './canvas';
import { edge, lighten, shade, STYLE } from './style';
import { calm } from '../motion';

export interface SecretSkin {
  bells: readonly [number, number, number, number]; // one colour for each chime, easy to tell apart
  wood: number; // what the chimes hang from
  trim: number; // snow (or moss, sand...) lying on the wood and bells
  pad: number; // star pad
  mark: number; // the marked stretch for falling coins
  object: 'globe' | 'gift'; // the hidden thing that starts a shower
}

export const SKINS: Record<string, SecretSkin> = {
  plain: {
    bells: [0xe8689a, 0x52bd7c, 0x8f74e0, 0x3f9fd8],
    wood: 0x8a5634,
    trim: 0x9fd873,
    pad: 0x6a58c8,
    mark: 0xf4efff,
    object: 'gift',
  },
  ice: {
    bells: [0xff86b4, 0x5fd6a8, 0xa98bff, 0x58a8f0],
    wood: 0x5d70a4,
    trim: 0xf2f9ff,
    pad: 0x4a62c0,
    mark: 0xbfe4ff,
    object: 'globe',
  },
  desert: {
    bells: [0xe8689a, 0x3fb0a4, 0x9a7ae0, 0x4a9ad8],
    wood: 0x8a5a44,
    trim: 0xf0d2a0,
    pad: 0x7c4f8c,
    mark: 0xffe6d0,
    object: 'gift',
  },
  farm: {
    bells: [0xe8689a, 0x3fae6a, 0x8f74e0, 0x3f9fd8],
    wood: 0x9a5c3a,
    trim: 0xf4ecd8,
    pad: 0x2f7f9c,
    mark: 0xf4efff,
    object: 'gift',
  },
  // The Falling world: driftwood with cloud lying on it.
  sky: {
    bells: [0xe07ab0, 0x3fb0a4, 0x9a7ae0, 0x4a9ad8],
    wood: 0x8a6474,
    trim: 0xfff0ea,
    pad: 0x5a6cc0,
    mark: 0xffe4ec,
    object: 'gift',
  },
  // The Cube world: painted wood with a felt edge.
  cube: {
    bells: [0xe0708c, 0x4fae80, 0x8a7ad8, 0x4a9ac8],
    wood: 0xb07a58,
    trim: 0xf6e6d4,
    pad: 0x5468c0,
    mark: 0xf4f0e4,
    object: 'gift',
  },
  // The Ladder world: painted timber with a teal edge.
  rung: {
    bells: [0xe0708c, 0x3fae84, 0x8f78d8, 0x4a94cc],
    wood: 0xb47c60,
    trim: 0x5cc0b4,
    pad: 0x2f7f98,
    mark: 0xf8ecd8,
    object: 'gift',
  },
  // The Scary world: old plum timber with moss on it. The bells are pale, so they read in the dark.
  spooky: {
    bells: [0xf08ab8, 0x64d8b0, 0xb094f4, 0x70b4f4],
    wood: 0x7a5c84,
    trim: 0x9cdc94,
    pad: 0x6a58c0,
    mark: 0xd8d4ff,
    object: 'gift',
  },
  // The Mansion: polished walnut with a cream edge.
  manor: {
    bells: [0xe0708c, 0x3fae8c, 0x9a80e0, 0x4a94d0],
    wood: 0x8a5448,
    trim: 0xf0dccc,
    pad: 0x6a4a9c,
    mark: 0xf8e8f0,
    object: 'gift',
  },

};

export const skinOf = (name: string | undefined): SecretSkin => SKINS[name ?? 'plain'] ?? SKINS.plain;

/** A four-pointed star with soft sides. */
function sparkle(c: C, x: number, y: number, r: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
}

function star(c: C, x: number, y: number, outer: number, inner: number): void {
  const points = Array.from({ length: 10 }, (_, i): [number, number] => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
  path(c, points);
}

/** The clue: a small white and gold star. */
export function twinkleTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'secret-twinkle', 30, 30, (c) => {
    glow(c, 15, 15, 14, 0xffe9a8, 0.85);
    sparkle(c, 15, 15, 14, css(0xffe38a));
    sparkle(c, 15, 15, 9, css(0xffffff));
  });
}

/** The sticker for a found secret. */
export function stickerTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'secret-sticker', 36, 36, (c) => {
    circle(c, 18, 18, 17, css(0xffffff));
    circle(c, 18, 18, 14.5, css(0x7a5cd0));
    star(c, 18, 19, 11.5, 5.2);
    c.fillStyle = css(0xffffff);
    c.fill();
  });
}

/** A hanging bell, drawn around the middle of the canvas. `lit` glows. */
export function chimeTexture(scene: Phaser.Scene, skinName: string | undefined, index: number, lit: boolean): string {
  const skin = skinOf(skinName);
  const colour = skin.bells[index % skin.bells.length];
  return canvasTexture(scene, `secret-bell-${skinName ?? 'plain'}-${index}-${lit ? 'lit' : 'off'}`, 64, 64, (c) => {
    c.translate(32, 32);
    const body = lit ? lighten(colour, 0.35) : colour;
    if (lit) glow(c, 0, 0, 31, lighten(colour, 0.5), 1);
    const bell = (): void => {
      c.beginPath();
      c.moveTo(-17, 12);
      c.quadraticCurveTo(-12, 8, -12, -3);
      c.bezierCurveTo(-12, -20, 12, -20, 12, -3);
      c.quadraticCurveTo(12, 8, 17, 12);
      c.closePath();
    };
    circle(c, 0, 15, 4.5, css(shade(body, 0.35)));
    bell();
    c.fillStyle = gradient(c, -10, -16, 10, 14, [[0, lighten(body, 0.45)], [0.45, body], [1, shade(body, 0.3)]]);
    c.fill();
    c.strokeStyle = css(edge(colour));
    c.lineWidth = STYLE.outline;
    c.stroke();
    ellipse(c, -5.5, -6, 2.6, 6, css(0xffffff, 0.7));
    ellipse(c, 0, -15.5, 7, 3.4, css(skin.trim));
    c.strokeStyle = css(edge(colour));
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, -18.5, 3.5, 0, Math.PI * 2);
    c.stroke();
  });
}

/** The bar the chimes hang from, `w` wide, with its trim on top. */
export function chimeBarTexture(scene: Phaser.Scene, skinName: string | undefined, w: number): string {
  const skin = skinOf(skinName);
  return canvasTexture(scene, `secret-bar-${skinName ?? 'plain'}-${w}`, w, 22, (c) => {
    roundRect(c, 2, 7, w - 4, 11, 5.5);
    c.fillStyle = gradient(c, 0, 7, 0, 18, [[0, lighten(skin.wood)], [1, shade(skin.wood, 0.3)]]);
    c.fill();
    c.strokeStyle = css(edge(skin.wood));
    c.lineWidth = 2;
    c.stroke();
    for (let x = 14; x < w - 8; x += 22) ellipse(c, x, 8, 13, 4.5, css(skin.trim));
  });
}

/** The hidden object that starts a shower of coins. Its foot is at the bottom of the canvas. */
export function hiddenObjectTexture(scene: Phaser.Scene, skinName: string | undefined): string {
  const skin = skinOf(skinName);
  return canvasTexture(scene, `secret-object-${skinName ?? 'plain'}`, 36, 38, (c) => {
    if (skin.object === 'globe') {
      // A little snow globe.
      circle(c, 18, 17, 14, gradient(c, 8, 5, 28, 30, [[0, 0xf2fbff], [0.6, 0x8fc0ee], [1, 0x5f7fc8]]));
      c.strokeStyle = css(edge(0x5f7fc8));
      c.lineWidth = 2;
      c.stroke();
      path(c, [[18, 11], [11, 24], [25, 24]]);
      c.fillStyle = css(0x2f8a7c);
      c.fill();
      for (const [x, y] of [[11, 14], [25, 12], [22, 20], [13, 22], [18, 7]]) circle(c, x, y, 1.3, css(0xffffff));
      ellipse(c, 12, 10, 2.5, 4.5, css(0xffffff, 0.75));
      roundRect(c, 7, 28, 22, 9, 3);
      c.fillStyle = css(0xb0527a);
      c.fill();
      c.strokeStyle = css(edge(0xb0527a));
      c.stroke();
    } else {
      roundRect(c, 6, 14, 24, 22, 4);
      c.fillStyle = gradient(c, 0, 14, 0, 36, [[0, 0x9a80e8], [1, 0x5b45b0]]);
      c.fill();
      c.strokeStyle = css(edge(0x5b45b0));
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = css(0xf4efff);
      c.fillRect(15.5, 15, 5, 20);
      ellipse(c, 13, 11, 6, 4, css(0xf4efff));
      ellipse(c, 23, 11, 6, 4, css(0xf4efff));
    }
  });
}

/** A star pad lying on the floor. */
export function padTexture(scene: Phaser.Scene, skinName: string | undefined): string {
  const skin = skinOf(skinName);
  return canvasTexture(scene, `secret-pad-${skinName ?? 'plain'}`, 52, 18, (c) => {
    ellipse(c, 26, 11, 24, 6.5, css(edge(skin.pad)));
    ellipse(c, 26, 9.5, 23, 6, css(skin.pad));
    c.save();
    c.translate(26, 9);
    c.scale(1.9, 0.6);
    star(c, 0, 0.5, 8.5, 3.8);
    c.fillStyle = css(0xffffff, 0.9);
    c.fill();
    c.restore();
  });
}

/** A small post that marks one end of the stretch where coins fall. */
export function markerTexture(scene: Phaser.Scene, skinName: string | undefined): string {
  const skin = skinOf(skinName);
  return canvasTexture(scene, `secret-marker-${skinName ?? 'plain'}`, 24, 40, (c) => {
    glow(c, 12, 12, 12, skin.mark, 0.8);
    roundRect(c, 10, 12, 4, 27, 2);
    c.fillStyle = css(edge(skin.pad));
    c.fill();
    sparkle(c, 12, 12, 10, css(0xffffff));
    circle(c, 12, 12, 3, css(skin.mark));
  });
}

/** A normal coin with a small extra sparkle. Move it with `moveTo`. */
export function bonusCoin(scene: Phaser.Scene, x: number, y: number) {
  const coin = scene.add.image(x, y, 'coin').setDepth(11);
  const glint = scene.add.image(x + 9, y - 9, twinkleTexture(scene)).setDepth(12).setScale(0.5);
  return {
    coin,
    moveTo(nx: number, ny: number, timeMs: number): void {
      coin.setPosition(nx, ny);
      glint.setPosition(nx + 9, ny - 9).setScale(0.38 + calm(0.16 * Math.sin(timeMs / 130 + nx)));
    },
    setAlpha(a: number): void {
      coin.setAlpha(a);
      glint.setAlpha(a);
    },
    destroy(): void {
      coin.destroy();
      glint.destroy();
    },
  };
}

export type BonusCoin = ReturnType<typeof bonusCoin>;
