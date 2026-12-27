/**
 * Development fixtures for the pictures of round 3.
 *  test:dog-art: Maya in every pose (added by game/art/companionDemo.ts), then the sixteen things with a tiny "cinnamon" on them.
 *  test:dog-art-<theme>: one world's two of them, against that world's own backdrop.
 *  test:dog-art-dark: the Scary world's two in the dark.
 *  test:dog-art-cover-<theme>, and -dark: what Maya hides behind in that world, then Maya beside the hero.
 */
import type { DecorKind, LevelData } from './types';

const G = 420;
const FIRST = 2300; // those things start here; Maya's poses are before it
const STEP = 230;

export const CINNAMON_THINGS: Record<string, [first: DecorKind, second: DecorKind]> = {
  ice: ['cinnamonSled', 'cinnamonFlag'],
  desert: ['cinnamonJar', 'cinnamonCamel'],
  countryside: ['cinnamonMailbox', 'cinnamonBarrow'],
  sky: ['cinnamonKite', 'cinnamonAirship'],
  cube: ['cinnamonBlocks', 'cinnamonTrain'],
  rung: ['cinnamonWateringCan', 'cinnamonLunchBox'],
  spooky: ['cinnamonTreatBag', 'cinnamonBatHouse'],
  manorBallroom: ['cinnamonMusicBox', 'floorVase'],
  manorKitchen: ['flourSacks', 'cinnamonMug'],
};

function gallery(theme: LevelData['theme'], width: number, start: number, decor: [DecorKind, number][]): LevelData {
  const shop = width - 1500; // the coins, stash and portals every world needs, out of the picture
  return {
    name: 'Pictures',
    kind: 'world',
    theme,
    width,
    height: 540,
    spawn: { x: start, y: G },
    platforms: [{ x: 0, y: G, w: width, h: 200, style: 'ground' }],
    oneWay: [],
    coins: Array.from({ length: 104 }, (_, i) => ({ id: `d${i}`, x: shop + (i % 52) * 24, y: G - (i < 52 ? 24 : 60) })),
    stash: { x: width - 200, y: G },
    portalSpots: [160, 100, 50].map((back) => ({ x: width - back, y: G })),
    hazards: [],
    helpers: [],
    ladders: [],
    decor: decor.map(([kind, x]) => ({ kind, x, y: G })),
    levers: [],
    bridges: [],
    pits: [],
    hints: [],
  };
}

const things = Object.values(CINNAMON_THINGS).flat().filter((kind) => kind.startsWith('cinnamon'));

const COVER_THEMES = ['ice', 'desert', 'countryside', 'sky', 'cube', 'rung', 'spooky', 'manorAttic', 'manorOutside'] as const;
/** The cover stands on a ledge as wide as the narrowest one she waits on. */
const hidingPlace = (theme: LevelData['theme']): LevelData => {
  const level = gallery(theme, 3000, 690, []);
  return { ...level, platforms: [...level.platforms, { x: 460, y: G - 92, w: 100, h: 20, style: 'slab' }] };
};
const inTheDark = (level: LevelData): LevelData => ({
  ...level,
  dark: { lanterns: [{ id: 'lantern', x: 410, y: G }], lights: [{ x: 690, y: 370, radius: 110 }, { x: 2870, y: 370, radius: 200 }] },
});

export const testDogArtLevels: Record<string, LevelData> = {
  'test:dog-art': gallery('meadow', FIRST + things.length * STEP + 1900, 80, things.map((kind, i) => [kind, FIRST + i * STEP])),
  ...Object.fromEntries(Object.entries(CINNAMON_THINGS).map(([theme, [first, second]]) => [
    `test:dog-art-${theme}`, gallery(theme as LevelData['theme'], 3000, 690, [[first, 510], [second, 880]]),
  ])),
  // The Scary world as it is played: a lantern beside one of them, and the hero's own light for the other.
  'test:dog-art-dark': inTheDark(gallery('spooky', 3000, 690, [['cinnamonTreatBag', 510], ['cinnamonBatHouse', 880]])),
  ...Object.fromEntries(COVER_THEMES.map((theme) => [`test:dog-art-cover-${theme}`, hidingPlace(theme)])),
  'test:dog-art-cover-dark': inTheDark(hidingPlace('spooky')),
};
