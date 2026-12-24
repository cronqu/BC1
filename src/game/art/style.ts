/**
 * The style sheet for all art drawn in code. Every texture follows these rules,
 * so the whole game reads as one flat-cartoon world:
 *  1. One dark ink outline of the same width around every shape that matters in play.
 *  2. Rounded corners; no sharp boxes except cubes and bricks.
 *  3. Two tones per shape: a base colour and one darker shade on the lower or right side,
 *     plus a small light highlight on the upper left. No gradients on objects.
 *  4. Faces are big and simple: round white eyes with dark pupils, a clear mouth.
 *     The thief and helpers look cheeky and funny, never frightening.
 *  5. Things that hurt use the hazard colours; things to collect use the coin gold;
 *     nothing else in a world uses those colours.
 *  6. Backgrounds are paler and have no outlines, so play objects stand out.
 * This file must not import Phaser.
 */
export const STYLE = {
  ink: 0x1d2433,
  outline: 3, // outline width in pixels for play objects
  thinOutline: 2, // for small details
  radius: 8, // default corner radius
  shade: 0.22, // how much darker the second tone is
  light: 0.28, // how much lighter the highlight is
  coinGold: 0xffc93c,
  coinShade: 0xe89a17,
  coinLight: 0xfff3b0,
  heart: 0xff4d6d,
  white: 0xfdfdfd,
  uiPanel: 0xf6f8fc,
} as const;

export interface Palette {
  skyTop: number;
  skyBottom: number;
  cloud: number;
  hillFar: number;
  hillNear: number;
  groundTop: number; // the strip on top of the ground: grass, snow, pavement
  groundFill: number;
  groundSpot: number;
  block: number; // floating platforms
  stone: number;
  wood: number; // ladders, bridges, the thief's house
  foliage: number; // the forest
  trunk: number;
  hazard: number;
  hazardLight: number;
  accent: number; // flags, signs, small surprises
}

export type ThemeId = 'meadow' | 'town' | 'ice';

export const PALETTES: Record<ThemeId, Palette> = {
  // Practice yard and, later, the Normal world.
  meadow: {
    skyTop: 0x4fb4ff, skyBottom: 0xbfe6ff, cloud: 0xffffff,
    hillFar: 0x9bdcb4, hillNear: 0x69c586,
    groundTop: 0x4fc04a, groundFill: 0xa86b3c, groundSpot: 0x8f5730,
    block: 0xe8a35a, stone: 0xb9c2d0, wood: 0xc98a4b,
    foliage: 0x3fa860, trunk: 0x7a5234,
    hazard: 0xe9eef5, hazardLight: 0xff6b6b, accent: 0xff5c8a,
  },
  // The town and the building climbed in the opening race. Warm late-afternoon colours.
  town: {
    skyTop: 0xffb86b, skyBottom: 0xffe7b8, cloud: 0xfff6e6,
    hillFar: 0xf2b48a, hillNear: 0xd98f6c,
    groundTop: 0xc9ccd6, groundFill: 0x8d7a8c, groundSpot: 0x7a6879,
    block: 0xe07a5f, stone: 0xf2e3c6, wood: 0xb5764a,
    foliage: 0x5fae6b, trunk: 0x7a5234,
    hazard: 0xe9eef5, hazardLight: 0xff6b6b, accent: 0x3d9bd9,
  },
  // World 1. Cold blues and white, with warm wood and a pink accent so it is not all one colour.
  ice: {
    skyTop: 0x5b7fd6, skyBottom: 0xd4ecff, cloud: 0xffffff,
    hillFar: 0xb9d4f2, hillNear: 0x8fb6e6,
    groundTop: 0xffffff, groundFill: 0x7fb2dd, groundSpot: 0x6a9ccb,
    block: 0xa8e4f5, stone: 0x9aa8c7, wood: 0xb5764a,
    foliage: 0x3f8f7c, trunk: 0x6b4a3a,
    hazard: 0xd8f4ff, hazardLight: 0x5ad1ff, accent: 0xff7aa8,
  },
};

const channel = (colour: number, shift: number): number => (colour >> shift) & 0xff;
const mix = (colour: number, target: number, amount: number): number => {
  const part = (shift: number): number =>
    Math.round(channel(colour, shift) + (channel(target, shift) - channel(colour, shift)) * amount) << shift;
  return part(16) | part(8) | part(0);
};

/** The darker second tone of a colour. */
export const shade = (colour: number, amount: number = STYLE.shade): number => mix(colour, 0x101830, amount);
/** The highlight tone of a colour. */
export const lighten = (colour: number, amount: number = STYLE.light): number => mix(colour, 0xffffff, amount);
