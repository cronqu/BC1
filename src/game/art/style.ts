/**
 * The style sheet for all art drawn in code: "lush and layered".
 *  1. Depth. Sky plus four or more parallax layers per theme. Far layers are pale and tinted
 *     towards the sky (haze); nearer layers are darker and richer. Each theme has its own
 *     silhouettes: ice has peaks, pines and a frozen village; town has rooftops and towers;
 *     meadow has rolling hills, tree lines and a windmill.
 *  2. Sky. Multi-stop gradients, a sun or moon with a soft glow, clouds with a lit side and a
 *     shaded side. Gradients are welcome everywhere.
 *  3. Colour. One cool family and one warm light source per theme. No washed-out pastels and
 *     no pure black.
 *  4. Terrain reads as material: a lit top that overhangs the body (grass, snow drips, moss),
 *     a textured body (strata, stones, facets, planks) and a darker underside. The walkable
 *     top edge stays exactly on the collision top.
 *  5. Outlines are a darker tone of the shape's own colour (see `edge`), never black ink.
 *     Play objects get a firmer outline than scenery.
 *  6. Volume. Base, shade and highlight, a rim light from above on characters, soft ground
 *     shadows, and soft glows from lanterns, windows and treasure.
 *  7. Faces are big and simple: round white eyes with dark pupils, a clear mouth. The thief
 *     and helpers look cheeky and funny, never frightening. The world is cheerful and cosy.
 *  8. Things that hurt use the hazard colours; things to collect use the coin gold; nothing
 *     else in a world uses those colours. Backgrounds stay lower in contrast than play.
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
  skyMid: number;
  skyHorizon: number; // warm band low in the sky
  sun: number;
  sunGlow: number;
  cloudShade: number;
  haze: number; // far things fade towards this
  ridge: number; // the second background layer
  close: number; // the nearest background layer
  warm: number; // lantern and window light
}

export type ThemeId = 'meadow' | 'town' | 'ice';

export const PALETTES: Record<ThemeId, Palette> = {
  // Practice yard and, later, the Normal world: teal shade and golden sunlight.
  meadow: {
    skyTop: 0x2c7fc4, skyMid: 0x66bfdc, skyBottom: 0xbfe8d4, skyHorizon: 0xffe39a,
    sun: 0xfff6cf, sunGlow: 0xffd98a, cloud: 0xfffdf0, cloudShade: 0xa9d3d8, haze: 0xc4e6d8,
    hillFar: 0x86bcc2, ridge: 0x4fa873, hillNear: 0x268a58, close: 0x176446,
    groundTop: 0x74c43a, groundFill: 0x93603c, groundSpot: 0x6f4532,
    block: 0xc8854c, stone: 0x93a89f, wood: 0xab6c3c,
    foliage: 0x2f955a, trunk: 0x744a32, warm: 0xffb066,
    hazard: 0xe9eef5, hazardLight: 0xff6b6b, accent: 0xff5c8a,
  },
  // The town and the building climbed in the opening race: a pink and coral sunset with teal shade.
  town: {
    skyTop: 0x5b5aa8, skyMid: 0xb76fa6, skyBottom: 0xf59585, skyHorizon: 0xffbe7e,
    sun: 0xfff0d2, sunGlow: 0xff9f7a, cloud: 0xffd9cc, cloudShade: 0xc27ba3, haze: 0xee9693,
    hillFar: 0xc58aa8, ridge: 0x93698f, hillNear: 0x65537f, close: 0x3f526c,
    groundTop: 0xd8c3c4, groundFill: 0x6a5578, groundSpot: 0x523f64,
    block: 0x3f9c98, stone: 0xd8c3ae, wood: 0xa7633f,
    foliage: 0x2f8a7a, trunk: 0x6f4638, warm: 0xffb570,
    hazard: 0xe9eef5, hazardLight: 0xff6b6b, accent: 0x2ea3b5,
  },
  // World 1: deep blues and teal, warm lantern light and a pink accent.
  ice: {
    skyTop: 0x2b468f, skyMid: 0x4f7fc4, skyBottom: 0x9fd2e2, skyHorizon: 0xf2cfe0,
    sun: 0xfff8ec, sunGlow: 0xc9e4ff, cloud: 0xf4f6ff, cloudShade: 0x93a9da, haze: 0xadd0e6,
    hillFar: 0x84a6d4, ridge: 0x5a82b4, hillNear: 0x3b6a9c, close: 0x27557e,
    groundTop: 0xfafdff, groundFill: 0x346c9e, groundSpot: 0x27547f,
    block: 0x9fdcec, stone: 0x6f82ad, wood: 0xa8683f,
    foliage: 0x22707a, trunk: 0x62443c, warm: 0xffab62,
    hazard: 0xd8f4ff, hazardLight: 0x5ad1ff, accent: 0xff7aa8,
  },
};

const channel = (colour: number, shift: number): number => (colour >> shift) & 0xff;
export const mix = (colour: number, target: number, amount: number): number => {
  const part = (shift: number): number =>
    Math.round(channel(colour, shift) + (channel(target, shift) - channel(colour, shift)) * amount) << shift;
  return part(16) | part(8) | part(0);
};

/** The darker second tone of a colour. */
export const shade = (colour: number, amount: number = STYLE.shade): number => mix(colour, 0x101830, amount);
/** The highlight tone of a colour. */
export const lighten = (colour: number, amount: number = STYLE.light): number => mix(colour, 0xffffff, amount);
/** The outline tone of a shape: a deep version of its own colour. */
export const edge = (colour: number, amount = 0.6): number => mix(colour, 0x151638, amount);
