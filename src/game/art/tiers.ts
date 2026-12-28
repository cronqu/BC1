/**
 * The three depths of every picture, so that a child sees at a glance what is part of the game:
 *  - the backdrop: sky, hills and landmarks, faded towards the air of the world;
 *  - soft decor: plants and things beside the path that are only for show;
 *  - the play layer: all that can be stood on, touched, collected or used. It is never faded.
 * The budget of each tier is in CONFIG.clarity. Pictures are faded once, when they are made.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, css, gradient, sheet, type C } from './canvas';
import { mix, STYLE, type ThemeId } from './style';

export type Tier = keyof typeof CONFIG.clarity.tiers;

const GREY = [0.299, 0.587, 0.114] as const;
const parts = (colour: number): number[] => [(colour >> 16) & 0xff, (colour >> 8) & 0xff, colour & 0xff];

/**
 * Paints pixels ([r, g, b, alpha, ...]) again in place, between the two colours of the world. Alpha stays as it is.
 * `own` is how much of the first picture shows through: the tier's, unless another is given. `veil` is how much
 * thin air, in the middle colour of the world, lies in front.
 */
export function fadePixels(data: Uint8ClampedArray, tier: Tier, theme: ThemeId, own: number = CONFIG.clarity.tiers[tier].own, veil = 0): void {
  const { saturation } = CONFIG.clarity.tiers[tier];
  const deep = parts(CONFIG.clarity.worlds[theme].deep);
  const span = parts(CONFIG.clarity.worlds[theme].light).map((v, i) => v - deep[i]);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const grey = data[i] * GREY[0] + data[i + 1] * GREY[1] + data[i + 2] * GREY[2];
    for (let j = 0; j < 3; j++) {
      const first = data[i + j];
      const far = (deep[j] + (span[j] * grey) / 255 + (first - grey) * saturation) * (1 - own) + first * own;
      data[i + j] = far * (1 - veil) + (deep[j] + span[j] / 2) * veil;
    }
  }
}

/** One flat colour of a tier, for what is drawn with live shapes. */
export function fadeColour(colour: number, tier: Tier, theme: ThemeId): number {
  const one = new Uint8ClampedArray([(colour >> 16) & 0xff, (colour >> 8) & 0xff, colour & 0xff, 255]);
  fadePixels(one, tier, theme);
  return (one[0] << 16) | (one[1] << 8) | one[2];
}

/**
 * Fades everything painted on a canvas so far. The backdrop gets its veil here too: thin air in front of it, thicker
 * towards the foot. It is part of the picture, so it costs nothing while playing.
 */
export function fade(c: C, tier: Tier, theme: ThemeId): void {
  if (tier === 'backdrop') return fadeRows(c, theme, () => 0);
  const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  fadePixels(image.data, tier, theme);
  c.putImageData(image, 0, 0);
}

/** Fades a whole sky. Its top keeps more of its light, well above the path. */
export const fadeSky = (c: C, theme: ThemeId): void => fadeRows(c, theme, (down) => CONFIG.clarity.skyOwn * Math.max(0, 1 - down * 2));

/** Fades a backdrop row by row. `own` gets the way down the picture, 0 to 1. */
function fadeRows(c: C, theme: ThemeId, own: (down: number) => number): void {
  const { width: w, height: h } = c.canvas;
  const { veil } = CONFIG.clarity.worlds[theme];
  const { veilTop, veilFoot } = CONFIG.clarity;
  const image = c.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const down = y / h;
    fadePixels(image.data.subarray(y * w * 4, (y + 1) * w * 4), 'backdrop', theme, own(down), veil * (veilTop + (veilFoot - veilTop) * down));
  }
  c.putImageData(image, 0, 0);
}

/** The faded copy of a picture, made once. The menus and stories go on using the full picture. */
export function faded(scene: Phaser.Scene, key: string, tier: Tier, theme: ThemeId): string {
  const source = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  return canvasTexture(scene, `${key}~${tier}-${theme}`, source.width, source.height, (c) => {
    c.drawImage(source, 0, 0);
    fade(c, tier, theme);
  });
}

/** The colour of the light lip in each world: always near white, with a breath of the world in it. */
const LIP: Partial<Record<ThemeId, number>> = {
  ice: 0xffffff, meadow: 0xf6ffc4, countryside: 0xf6ffc8, sky: 0xfff6dc, desert: 0xfff2cc, town: 0xfff0e4, spooky: 0xeeffe0,
};
export const lipColour = (theme: ThemeId): number => LIP[theme] ?? 0xfff6e2;

const INK = 0x0e1038;

/**
 * "You can stand here": the same light lip on top of everything that holds the hero, with a dark line below it.
 * `top` is the collision top. At a free end the lip turns down the corner, so the edge of a drop shows too.
 */
export function standHere(c: C, theme: ThemeId, top: number, w: number, first: boolean, last: boolean, { h = 40, slim = false } = {}): void {
  const L = CONFIG.clarity.lip;
  const colour = lipColour(theme);
  const thick = slim ? L.thick - 1.5 : L.thick;
  const turn = Math.min(L.turn, h * 0.55);
  const x0 = first ? 0.5 : -8;
  const x1 = last ? w - 0.5 : w + 8;
  const shape = (deep: number, side: number): void => {
    const r = 4;
    c.beginPath();
    c.moveTo(x0, top + (first ? turn + deep : deep + thick));
    if (first) {
      c.lineTo(x0, top + r);
      c.quadraticCurveTo(x0, top, x0 + r, top);
    } else c.lineTo(x0, top);
    if (last) {
      c.lineTo(x1 - r, top);
      c.quadraticCurveTo(x1, top, x1, top + r);
      c.lineTo(x1, top + turn + deep);
      c.quadraticCurveTo(x1 - side, top + turn + deep, x1 - side, top + thick + deep + 3);
      c.quadraticCurveTo(x1 - side, top + thick + deep, x1 - side - 4, top + thick + deep);
    } else {
      c.lineTo(x1, top);
      c.lineTo(x1, top + thick + deep);
    }
    if (first) {
      c.lineTo(x0 + side + 4, top + thick + deep);
      c.quadraticCurveTo(x0 + side, top + thick + deep, x0 + side, top + thick + deep + 3);
      c.quadraticCurveTo(x0 + side, top + turn + deep, x0, top + turn + deep);
    } else c.lineTo(x0, top + thick + deep);
    c.closePath();
  };
  shape(L.line, thick + L.line - 0.5);
  c.fillStyle = css(INK, L.lineAlpha);
  c.fill();
  shape(0, thick - 0.5);
  c.fillStyle = gradient(c, 0, top, 0, top + thick, [[0, mix(colour, 0xffffff, 0.6)], [1, colour]]);
  c.fill();
}

/** The same lip in pieces, for floors that crack: they hold the hero, but not for long. */
export function brokenLip(c: C, theme: ThemeId, top: number, w: number): void {
  const { thick, line, lineAlpha } = CONFIG.clarity.lip;
  const n = Math.max(3, Math.round(w / 22));
  const step = (w - 4) / n;
  for (let i = 0; i < n; i++) {
    const [x, wide] = [2 + i * step + 1.5, step - 3];
    c.fillStyle = css(INK, lineAlpha);
    c.fillRect(x, top, wide, thick - 1 + line);
    c.fillStyle = css(lipColour(theme));
    c.fillRect(x, top, wide, thick - 1);
  }
}

/** The dark side of the same sign: the shadow of a ledge on the air below it. */
export function ledgeShadow(c: C, top: number, w: number, h: number, first: boolean, last: boolean): void {
  const L = CONFIG.clarity.lip;
  const [x0, x1] = [first ? 3 : -8, last ? w - 3 : w + 8];
  c.fillStyle = gradient(c, 0, top + h - 4, 0, top + h + L.shadow, [[0, INK, L.shadowAlpha], [0.35, INK, L.shadowAlpha * 0.6], [1, INK, 0]]);
  c.fillRect(x0, top + h - 4, x1 - x0, L.shadow + 4);
}

/** A thin light line round a figure, outside its own dark outline, so it shows on dark and on light. `upTo` leaves out what is lower. */
export function lightRim(c: C, colour: number, k = 1, upTo = Infinity, reach: number = CONFIG.clarity.rim.width): void {
  const { width: w, height: h } = c.canvas;
  const { alpha } = CONFIG.clarity.rim;
  const [shape, s] = sheet(w, h);
  s.drawImage(c.canvas, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = css(colour);
  s.fillRect(0, 0, w, h);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.beginPath();
  c.rect(0, 0, w, Math.min(h, upTo * k));
  c.clip();
  c.globalCompositeOperation = 'destination-over';
  c.globalAlpha = alpha;
  for (let a = 0; a < 12; a++) c.drawImage(shape, Math.cos((a * Math.PI) / 6) * reach * k, Math.sin((a * Math.PI) / 6) * reach * k);
  c.restore();
}

/** The white rim of everything that can be used, like the white bubble that says how. */
export const usableRim = (c: C): void => lightRim(c, STYLE.white, 1, Infinity, CONFIG.clarity.rim.usable);
