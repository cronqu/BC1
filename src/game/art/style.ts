/**
 * The style sheet for all art drawn in code: "lamplight and deep shade".
 *  1. Light. Strong light against deep, saturated shadow. Shapes are lit from above and fall
 *     into a cool shade underneath. Lamps, windows, doors and treasure stand in warm pools of
 *     light, all baked into small pictures. Dark areas stay cosy, never frightening.
 *  2. Landmarks. Every stretch has a large set piece behind the play layer (see landmarks.ts):
 *     cabin rocks and crystals, a clock tower and domes, tree-houses and waterfalls,
 *     floating islands and rock spires, castles and trains of toy blocks, houses stacked on
 *     stilts up to the clouds, crooked houses and pumpkins under a sleepy moon.
 *  3. Colour. Ice is indigo and teal with amber lamps and an aurora; town is a coral, magenta
 *     and teal dusk; meadow is deep teal-green shade against golden sun; desert is glowing sand
 *     against plum and teal under a low sun; countryside is a clear blue midday over green fields
 *     and red roofs; sky (the Falling world) is late gold high up that turns to rose and violet
 *     on the way down; cube is felt and painted wood in sage, coral and lilac under a clear top
 *     light; rung (the Ladder world) is a breezy morning in aqua, cream, terracotta and teal, with
 *     honey-coloured timber kept for what can be climbed; spooky (the Scary world) is indigo and plum
 *     moonlight with peach windows and teal toadstools, in clear steps of value, because the level
 *     dims it and lets warm light back in; the Mansion gives each room its own two colours (blue and
 *     walnut, teal and brass, warm brown, cool green, cream and red, plum and rose) on the same kit of
 *     wall, ceiling line and floor. No milky pastels and no pure black.
 *  4. Surface. Terrain reads as material: a lit top that overhangs the body (grass, snow,
 *     moss), a textured body (strata, stones, facets, planks, bricks) and a dark underside.
 *     The walkable top edge stays exactly on the collision top.
 *  5. Outlines are a darker tone of the shape's own colour (see `edge`), never black ink.
 *     Play objects get a firmer outline than scenery.
 *  6. Volume. Base, shade and highlight, a rim light on characters and soft ground shadows.
 *  7. Faces are big and simple: round white eyes with dark pupils, a clear mouth. The thief
 *     and helpers look cheeky and funny, never frightening. The world is cheerful and cosy.
 *  8. Things that hurt use the hazard colours; things to collect use the coin gold; nothing
 *     else in a world uses those colours. Backgrounds stay lower in contrast than play, and
 *     the foreground frame keeps to the edges of the screen.
 *  9. Bake. Everything still is drawn once into a picture; live shapes are slow to redraw.
 * 10. Depth. Only the play layer is painted at full strength. The backdrop and what is only for show are faded
 *     to the budget of their tier (tiers.ts and CONFIG.clarity). Ledges share one light lip, things to use a white
 *     rim like the action bubble's, harmful things a warm ring, and everyone who moves a thin light one.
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
  warning: 0xff5a3c, // the warm ring round all that bumps or costs coins
  lamplight: 0xff9348, // pools of warm light around lamps, windows and doors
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

export type ThemeId = 'meadow' | 'town' | 'ice' | 'desert' | 'countryside' | 'sky' | 'cube' | 'rung' | 'spooky'
  | 'manorLobby' | 'manorClock' | 'manorAttic' | 'manorBasement' | 'manorKitchen' | 'manorBallroom' | 'manorOutside';

export const PALETTES: Record<ThemeId, Palette> = {
  // Practice yard, title and, later, the Normal world: deep teal shade against golden sunlight.
  meadow: {
    skyTop: 0x0d4a86, skyMid: 0x1b8fb0, skyBottom: 0x7ccfae, skyHorizon: 0xffe08c,
    sun: 0xfff4c4, sunGlow: 0xffd070, cloud: 0xfff3d6, cloudShade: 0x4f9fb4, haze: 0x5cb99a,
    hillFar: 0x3a8c9f, ridge: 0x1d7a72, hillNear: 0x125a4e, close: 0x0c4540,
    groundTop: 0x72c832, groundFill: 0x6f4638, groundSpot: 0x4a2f34,
    block: 0xb9703f, stone: 0x7f978b, wood: 0x9f6238,
    foliage: 0x1f8a4c, trunk: 0x65432f, warm: 0xffa650,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0xff5c8a,
  },
  // The town and the building climbed in the opening race: coral, magenta and teal dusk.
  town: {
    skyTop: 0x27256e, skyMid: 0x8b3b92, skyBottom: 0xf0607a, skyHorizon: 0xffab68,
    sun: 0xffeec8, sunGlow: 0xff9560, cloud: 0xffb9a4, cloudShade: 0x8d3f8c, haze: 0xd45f8c,
    hillFar: 0x9c4a8e, ridge: 0x6b3a80, hillNear: 0x442f6c, close: 0x23405f,
    groundTop: 0xe0bfb0, groundFill: 0x563f6e, groundSpot: 0x3a2a56,
    block: 0x2c938f, stone: 0xa87f96, wood: 0x9c5836,
    foliage: 0x1f8272, trunk: 0x5f3b38, warm: 0xffa552,
    hazard: 0xe9eef5, hazardLight: 0xff6b6b, accent: 0x2ea3b5,
  },
  // World 1: deep indigo and teal night, amber lamps, a pink and green aurora.
  ice: {
    skyTop: 0x0e1048, skyMid: 0x20348c, skyBottom: 0x2c7ba6, skyHorizon: 0x79c9c4,
    sun: 0xfff6e2, sunGlow: 0x9fc4ff, cloud: 0x8fa6e6, cloudShade: 0x2b3a86, haze: 0x3a86ac,
    hillFar: 0x31569e, ridge: 0x25488a, hillNear: 0x1b3873, close: 0x132a5c,
    groundTop: 0xeaf5ff, groundFill: 0x234f90, groundSpot: 0x16305f,
    block: 0x93daec, stone: 0x5d70a4, wood: 0xa4613a,
    foliage: 0x1d6a76, trunk: 0x523a42, warm: 0xffa24e,
    hazard: 0xd8f4ff, hazardLight: 0x5ad1ff, accent: 0xff7aa8,
  },
  // World 2: a low sun in a teal and rose sky, glowing sand, plum and teal shade, turquoise cloth.
  desert: {
    skyTop: 0x125a78, skyMid: 0x4a9aa2, skyBottom: 0xf2a48c, skyHorizon: 0xffc49a,
    sun: 0xfff0cc, sunGlow: 0xffb070, cloud: 0xffd2b4, cloudShade: 0xb8708e, haze: 0xd88a92,
    hillFar: 0xb8707f, ridge: 0x96568c, hillNear: 0x5c3a7a, close: 0x43306c,
    groundTop: 0xffdf9e, groundFill: 0xb5584a, groundSpot: 0x5e2c50,
    block: 0xd08058, stone: 0x9a7fa6, wood: 0x9a5638,
    foliage: 0x1f8274, trunk: 0x6a4038, warm: 0xffa24e,
    hazard: 0xf0f3fb, hazardLight: 0xff6b6b, accent: 0x1d9a98,
  },
  // World 3: high sun, tall white clouds, green fields, pale stone and red tiles.
  countryside: {
    skyTop: 0x1462c4, skyMid: 0x3c9cec, skyBottom: 0x9cdcf6, skyHorizon: 0xe2f6ee,
    sun: 0xfffbe0, sunGlow: 0xfff0b4, cloud: 0xffffff, cloudShade: 0x7fb0de, haze: 0xb8e4e0,
    hillFar: 0x6fb268, ridge: 0x57a04c, hillNear: 0x2c8042, close: 0x145040,
    groundTop: 0x9ade48, groundFill: 0xa86a48, groundSpot: 0x5a3440,
    block: 0xc8a888, stone: 0x8fa0b4, wood: 0xb0703f,
    foliage: 0x2c8a3e, trunk: 0x74503c, warm: 0xffb45c,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0xc04e3e,
  },
  // World 4, the Falling world: islands over a sea of cloud, late gold light turning to rose and violet.
  sky: {
    skyTop: 0x2f66b4, skyMid: 0x7f9fdc, skyBottom: 0xe8aec6, skyHorizon: 0xffcfa8,
    sun: 0xfff2d4, sunGlow: 0xffc690, cloud: 0xffeee2, cloudShade: 0xa98ac8, haze: 0xc890c4,
    hillFar: 0xa394cc, ridge: 0x8474b8, hillNear: 0x6a5ca4, close: 0x574a94,
    groundTop: 0x9fdc58, groundFill: 0x94709a, groundSpot: 0x4c3a74,
    block: 0xe4cbe6, stone: 0x8f80b4, wood: 0xa8704e,
    foliage: 0x33906a, trunk: 0x69485a, warm: 0xffac58,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0x2f8fb4,
  },
  // World 5, the Cube world: a play mat with felt and painted wooden blocks, lit clearly from above.
  cube: {
    skyTop: 0x4f8fc0, skyMid: 0x8fc4d4, skyBottom: 0xdcdcd0, skyHorizon: 0xf8dcc8,
    sun: 0xffe6d8, sunGlow: 0xffdcc0, cloud: 0xfdf4ea, cloudShade: 0x9db4d0, haze: 0xb4cfc4,
    hillFar: 0x8fa8cc, ridge: 0x74ae98, hillNear: 0x428c84, close: 0x2f6678,
    groundTop: 0xb4a8e8, groundFill: 0xc08a68, groundSpot: 0x6e4660,
    block: 0xe08c84, stone: 0x8f98cc, wood: 0xc4875a,
    foliage: 0x46a07a, trunk: 0x96644c, warm: 0xffb462,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0x5468c0,
  },
  // World 6, the Ladder world: a town built upward, on a bright and breezy morning. Its wood is pale honey, so
  // ladders stand clear of everything behind them.
  rung: {
    skyTop: 0x2b8fb0, skyMid: 0x69c4cc, skyBottom: 0xbfe6dc, skyHorizon: 0xffe6c8,
    sun: 0xfff6dc, sunGlow: 0xffe0a8, cloud: 0xffffff, cloudShade: 0x8fc0d0, haze: 0xa4d4d0,
    hillFar: 0x7db6c4, ridge: 0x5a9cb0, hillNear: 0x3f7f98, close: 0x2c5f7c,
    groundTop: 0xe0a878, groundFill: 0x8a5a4c, groundSpot: 0x4a3448,
    block: 0xc8684e, stone: 0x9aa8b0, wood: 0xdba06c,
    foliage: 0x3f9a62, trunk: 0x7a5244, warm: 0xffb864,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0x1f8f8c,
  },
  // World 7, the Scary world: a moonlit hollow, spooky and funny. Bright rims and warm windows hold up in the dark.
  spooky: {
    skyTop: 0x1a1f5c, skyMid: 0x3b3f94, skyBottom: 0x7d63b6, skyHorizon: 0xb884c0,
    sun: 0xe8ecff, sunGlow: 0xa8b4ff, cloud: 0xb9a8e0, cloudShade: 0x4a4690, haze: 0x7f6cb4,
    hillFar: 0x5a5aa0, ridge: 0x454e90, hillNear: 0x2c4a78, close: 0x223a64,
    groundTop: 0x7cc47a, groundFill: 0x6a4a72, groundSpot: 0x3a2a56,
    block: 0x7a6090, stone: 0x8488b8, wood: 0xc49a90,
    foliage: 0x3a7a6c, trunk: 0x5a3e5c, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0x9a5cc8,
  },
  // World 8, the Mansion: the hall, five kinds of floor, and the garden front at dusk. Indoors the sky colours are the
  // walls. Ladders are always the palest, warmest timber in the room, so they stand clear of the panelling.
  manorLobby: {
    skyTop: 0x27346c, skyMid: 0x44589c, skyBottom: 0x5a70ac, skyHorizon: 0x7a84b4,
    sun: 0xffe8d8, sunGlow: 0xffc8a8, cloud: 0xffd8d0, cloudShade: 0x8a74b0, haze: 0x5a6ca4,
    hillFar: 0x5a6494, ridge: 0x5c5478, hillNear: 0x5c4a68, close: 0x4a3c60,
    groundTop: 0xf0dccc, groundFill: 0x7a4a50, groundSpot: 0x4a3050,
    block: 0x3f64a4, stone: 0xc8a4a0, wood: 0xe0a070,
    foliage: 0x2f8a5c, trunk: 0x6a4650, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0xb84a60,
  },
  manorClock: {
    skyTop: 0x1c4456, skyMid: 0x2f7480, skyBottom: 0x4a9094, skyHorizon: 0x7ab0ac,
    sun: 0xffe8d8, sunGlow: 0xffc8a8, cloud: 0xffd8d0, cloudShade: 0x8a74b0, haze: 0x4f8a90,
    hillFar: 0x4f848c, ridge: 0x3f6c7c, hillNear: 0x35586c, close: 0x284a60,
    groundTop: 0xa8dcd4, groundFill: 0x3f7484, groundSpot: 0x1c3a54,
    block: 0xb87c5c, stone: 0x8ca8b4, wood: 0xe8a87c,
    foliage: 0x2f8a6c, trunk: 0x6a4650, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0xc85a64,
  },
  manorAttic: {
    skyTop: 0x3f2c40, skyMid: 0x6c4a4c, skyBottom: 0x86645c, skyHorizon: 0xa08078,
    sun: 0xffe8d8, sunGlow: 0xffc8a8, cloud: 0xffd8d0, cloudShade: 0x8a74b0, haze: 0x7c6470,
    hillFar: 0x7c6068, ridge: 0x6a4e5c, hillNear: 0x5a4254, close: 0x4a344c,
    groundTop: 0xe0aa80, groundFill: 0x9a6a58, groundSpot: 0x4a2c40,
    block: 0x5a74a8, stone: 0xb47460, wood: 0xecb07c,
    foliage: 0x5c8a4c, trunk: 0x6a4650, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0x5a80c8,
  },
  manorBasement: {
    skyTop: 0x233f48, skyMid: 0x47686a, skyBottom: 0x5c807c, skyHorizon: 0x80a094,
    sun: 0xffe8d8, sunGlow: 0xffc8a8, cloud: 0xffd8d0, cloudShade: 0x8a74b0, haze: 0x5c7e7c,
    hillFar: 0x5a7a78, ridge: 0x486468, hillNear: 0x3a5258, close: 0x2c424c,
    groundTop: 0xb4ccc0, groundFill: 0x7f9c98, groundSpot: 0x2c4850,
    block: 0xc8966c, stone: 0x8caaa2, wood: 0xe4a878,
    foliage: 0x3f8c5c, trunk: 0x6a4650, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0xb84c64,
  },
  manorKitchen: {
    skyTop: 0xd8b0a4, skyMid: 0xb87874, skyBottom: 0x9c545c, skyHorizon: 0xb87c78,
    sun: 0xffe8d8, sunGlow: 0xffc8a8, cloud: 0xffd8d0, cloudShade: 0x8a74b0, haze: 0xb07478,
    hillFar: 0xa8686c, ridge: 0x94545e, hillNear: 0x7c4454, close: 0x64364c,
    groundTop: 0xfff0e4, groundFill: 0xc04c5c, groundSpot: 0x7a3448,
    block: 0xe8b494, stone: 0x7ab4ac, wood: 0xf0b88c,
    foliage: 0x3f8a54, trunk: 0x6a4650, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0x3f9a94,
  },
  manorBallroom: {
    skyTop: 0x3f2a5c, skyMid: 0x68427c, skyBottom: 0x7c5090, skyHorizon: 0xa074a8,
    sun: 0xffe8d8, sunGlow: 0xffc8a8, cloud: 0xffd8d0, cloudShade: 0x8a74b0, haze: 0x7c5a94,
    hillFar: 0x745490, ridge: 0x624480, hillNear: 0x54386c, close: 0x442c5c,
    groundTop: 0xf4dcec, groundFill: 0x64386c, groundSpot: 0x3a2050,
    block: 0xb0447c, stone: 0xe8dcec, wood: 0xe8a898,
    foliage: 0x2f8a70, trunk: 0x6a4650, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0xc04c88,
  },
  manorOutside: {
    skyTop: 0x34408c, skyMid: 0x7462ac, skyBottom: 0xd08cb0, skyHorizon: 0xf4b8a4,
    sun: 0xffe8d8, sunGlow: 0xffb8a0, cloud: 0xffd8d0, cloudShade: 0x8a74b0, haze: 0xb488b0,
    hillFar: 0x8a74ac, ridge: 0x6a5c9c, hillNear: 0x4a6488, close: 0x40587c,
    groundTop: 0xb8b0d0, groundFill: 0x8a86b0, groundSpot: 0x3a3464,
    block: 0x5a6ca4, stone: 0x9a92b8, wood: 0xe0a07c,
    foliage: 0x3f8a70, trunk: 0x6a4650, warm: 0xffa868,
    hazard: 0xeef3fa, hazardLight: 0xff6b6b, accent: 0xc04c70,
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
