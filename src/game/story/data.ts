/**
 * The story scenes, as data: who is on stage and a list of timed beats. No Phaser here,
 * so tests can read it. StoryScene draws it.
 *
 * To give a later world its own story, add an entry to STORIES keyed "world:<id>:start",
 * "race:<id>:start" or "world:<id>:end". Worlds without one get the generic story.
 * The stage is 720 wide and 540 high; feet stand on y = GROUND.
 */
import { NAMES } from '../../names';
import type { SfxId } from '../audio/engine';
import type { TrackId } from '../audio/tracks';
import type { ThemeId } from '../art/style';

export const STAGE_WIDTH = 720;
export const GROUND = 440;

/** A place across the stage; "offLeft" and "offRight" are just past the screen edges. */
export type StageX = number | 'offLeft' | 'offRight';

export interface Actor {
  id: string;
  kind: 'hero' | 'thief' | 'coin' | 'prints' | 'house'; // the thief's sack is part of their art
  x: StageX;
  y: number;
  facing?: 1 | -1;
  hidden?: boolean;
}

export type Beat =
  | { at: number; caption: string }
  | { at: number; music: TrackId }
  | { at: number; sfx: SfxId }
  | { at: number; who: string; do: 'move'; ms: number; x: StageX; y: number; arc?: number; spin?: boolean; dash?: boolean }
  | { at: number; who: string; do: 'hop' | 'shake' | 'alarm' | 'vanish'; ms: number }
  | { at: number; who: string; do: 'look'; facing: 1 | -1 }
  | { at: number; who: string; do: 'show' | 'hide' };

export type SetId = 'rooftop' | 'snow' | 'towerFoot' | 'summit' | 'meadow' | 'desert' | 'desertTower' | 'countryside' | 'countrysideTower'
  | 'sky' | 'skyTower' | 'cube' | 'cubeTower' | 'rung' | 'rungTower' | 'spooky' | 'spookyTower'
  // World 8, the Mansion: the drive up to it and the foot of its wall, both in the garden.
  | 'manor' | 'manorTower';

export interface Story {
  set: SetId;
  theme: ThemeId;
  music: TrackId;
  ms: number;
  actors: Actor[];
  /** In time order. */
  beats: Beat[];
}

const hero = (x: StageX, extra: Partial<Actor> = {}): Actor => ({ id: 'hero', kind: 'hero', x, y: GROUND, ...extra });
const thief = (x: StageX, extra: Partial<Actor> = {}): Actor => ({ id: 'thief', kind: 'thief', x, y: GROUND, ...extra });
const coin = (id: string, x: number, y: number, hidden = true): Actor => ({ id, kind: 'coin', x, y, hidden });

/** Where the slide mouth sits on the rooftop. */
export const SLIDE = { x: 590, y: GROUND };

const openingEnd = (won: boolean): Story => ({
  set: 'rooftop',
  theme: 'town',
  music: won ? 'storyHappy' : 'story',
  ms: 11_000,
  actors: [hero('offLeft'), thief(won ? 430 : 480, { facing: won ? 1 : -1 })],
  beats: [
    { at: 0, caption: won ? 'You reached the top first!' : 'Phew! What a climb!' },
    { at: 200, who: 'hero', do: 'move', ms: 1800, x: 190, y: GROUND },
    { at: 2100, who: 'thief', do: 'look', facing: -1 },
    { at: 2100, who: 'thief', do: 'alarm', ms: 900 },
    { at: 2200, who: 'hero', do: won ? 'hop' : 'shake', ms: 1200 },
    { at: 3600, music: 'storyTense' },
    { at: 3600, caption: won ? 'Nice climb! Catch me if you can!' : 'Too slow! Toodle-oo!' },
    { at: 3600, who: 'thief', do: 'hop', ms: 1200 },
    { at: 5300, who: 'thief', do: 'look', facing: 1 },
    { at: 5500, sfx: 'jump' },
    { at: 5500, who: 'thief', do: 'move', ms: 900, x: SLIDE.x, y: SLIDE.y - 14, arc: 120 },
    { at: 6400, who: 'thief', do: 'vanish', ms: 500 },
    { at: 6900, caption: `Wheee! There goes ${NAMES.thief.split(' ')[0]}!` },
    { at: 7100, who: 'hero', do: 'alarm', ms: 900 },
    { at: 8000, who: 'hero', do: 'move', ms: 900, x: 440, y: GROUND },
    { at: 8600, caption: 'Follow that sack!' },
    { at: 9100, sfx: 'jump' },
    { at: 9100, who: 'hero', do: 'move', ms: 900, x: SLIDE.x, y: SLIDE.y - 14, arc: 130 },
    { at: 10_000, who: 'hero', do: 'vanish', ms: 500 },
  ],
});

const nibName = NAMES.thief.split(' ')[0];

const STORIES: Record<string, Story> = {
  'openingRace:won': openingEnd(true),
  'openingRace:lost': openingEnd(false),

  'world:ice:start': {
    set: 'snow',
    theme: 'ice',
    music: 'story',
    ms: 10_500,
    actors: [
      hero(80, { y: 210, hidden: true }),
      { id: 'house', kind: 'house', x: 640, y: 356, hidden: true },
      { id: 'prints', kind: 'prints', x: 290, y: GROUND - 3, hidden: true },
      coin('c1', 330, 390), coin('c2', 400, 366), coin('c3', 470, 390),
    ],
    beats: [
      { at: 700, sfx: 'jump' },
      { at: 700, who: 'hero', do: 'show' },
      { at: 700, who: 'hero', do: 'move', ms: 1100, x: 200, y: GROUND, arc: 70, spin: true },
      { at: 1800, sfx: 'land' },
      { at: 1900, who: 'hero', do: 'shake', ms: 1100 },
      { at: 2000, caption: `Brrr! ${NAMES.worlds.ice}!` },
      { at: 3400, who: 'c1', do: 'show' },
      { at: 3500, who: 'c1', do: 'hop', ms: 2000 },
      { at: 3700, who: 'c2', do: 'show' },
      { at: 3800, who: 'c2', do: 'hop', ms: 2000 },
      { at: 4000, who: 'c3', do: 'show' },
      { at: 4100, who: 'c3', do: 'hop', ms: 2000 },
      { at: 4200, who: 'hero', do: 'alarm', ms: 900 },
      { at: 5000, who: 'prints', do: 'show' },
      { at: 5200, who: 'house', do: 'show' },
      { at: 5200, caption: `Footprints! ${NAMES.thief.split(' ')[0]} went that way.` },
      { at: 5600, who: 'hero', do: 'move', ms: 1700, x: 300, y: GROUND },
      { at: 6000, who: 'c1', do: 'hide' },
      { at: 6000, sfx: 'coin' },
      { at: 7600, who: 'hero', do: 'hop', ms: 1200 },
      { at: 7800, caption: `Collect 100 coins to find ${NAMES.thief.split(' ')[0]}!` },
    ],
  },

  'race:ice:start': {
    set: 'towerFoot',
    theme: 'ice',
    music: 'storyTense',
    ms: 8500,
    actors: [hero('offLeft'), thief(360, { facing: 1 })],
    beats: [
      { at: 0, caption: 'A hundred coins! Who is that?' },
      { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
      { at: 2000, who: 'thief', do: 'look', facing: -1 },
      { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
      { at: 2100, who: 'thief', do: 'hop', ms: 600 },
      { at: 2200, caption: 'Eek! You found me!' },
      { at: 3800, who: 'thief', do: 'look', facing: 1 },
      { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
      { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
      { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
      { at: 5600, caption: 'Race to the top!' },
      { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
      { at: 7600, sfx: 'jump' },
      { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
    ],
  },

  'world:ice:end': {
    set: 'summit',
    theme: 'ice',
    music: 'storyHappy',
    ms: 11_000,
    actors: [
      hero('offLeft'), thief(330),
      coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
    ],
    beats: [
      { at: 0, caption: 'You won the race!' },
      { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
      { at: 1400, who: 'thief', do: 'shake', ms: 900 },
      { at: 2300, sfx: 'hurt' },
      { at: 2300, who: 'thief', do: 'move', ms: 600, x: 420, y: GROUND, arc: 60, spin: true },
      { at: 2400, who: 'c1', do: 'show' }, { at: 2400, who: 'c2', do: 'show' },
      { at: 2400, who: 'c3', do: 'show' }, { at: 2400, who: 'c4', do: 'show' },
      { at: 2400, who: 'c1', do: 'move', ms: 900, x: 215, y: GROUND - 12, arc: 150 },
      { at: 2400, who: 'c2', do: 'move', ms: 1000, x: 255, y: GROUND - 12, arc: 190 },
      { at: 2400, who: 'c3', do: 'move', ms: 800, x: 295, y: GROUND - 12, arc: 120 },
      { at: 2400, who: 'c4', do: 'move', ms: 1100, x: 335, y: GROUND - 12, arc: 210 },
      { at: 3000, caption: 'Oops! My coins!' },
      { at: 3600, sfx: 'coin' },
      { at: 4200, who: 'hero', do: 'hop', ms: 1800 },
      { at: 4300, caption: 'Hooray! The coins are back!' },
      { at: 6200, music: 'storyTense' },
      { at: 6200, who: 'thief', do: 'look', facing: -1 },
      { at: 6300, caption: 'Keep them! I have more. Bye!' },
      { at: 6500, who: 'thief', do: 'hop', ms: 900 },
      { at: 7600, who: 'thief', do: 'look', facing: 1 },
      { at: 7700, sfx: 'jump' },
      { at: 7700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110, spin: true },
      { at: 8500, who: 'thief', do: 'vanish', ms: 500 },
      { at: 8800, caption: 'Come back here!' },
      { at: 8900, who: 'hero', do: 'move', ms: 1000, x: 470, y: GROUND },
      { at: 9900, sfx: 'jump' },
      { at: 9900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
      { at: 10_500, who: 'hero', do: 'vanish', ms: 400 },
    ],
  },
};

Object.assign(STORIES, {
  'world:desert:start': {
    set: 'desert',
    theme: 'desert',
    music: 'story',
    ms: 10_500,
    actors: [
      hero(80, { y: 210, hidden: true }),
      { id: 'house', kind: 'house', x: 640, y: 356, hidden: true },
      { id: 'prints', kind: 'prints', x: 290, y: GROUND - 3, hidden: true },
      coin('c1', 330, 390), coin('c2', 400, 366), coin('c3', 470, 390),
    ],
    beats: [
      { at: 700, sfx: 'jump' },
      { at: 700, who: 'hero', do: 'show' },
      { at: 700, who: 'hero', do: 'move', ms: 1100, x: 200, y: GROUND, arc: 70, spin: true },
      { at: 1800, sfx: 'land' },
      { at: 2000, caption: `Phew, warm! ${NAMES.worlds.desert}!` },
      { at: 2200, who: 'hero', do: 'hop', ms: 900 },
      { at: 3400, who: 'c1', do: 'show' },
      { at: 3500, who: 'c1', do: 'hop', ms: 2000 },
      { at: 3700, who: 'c2', do: 'show' },
      { at: 3800, who: 'c2', do: 'hop', ms: 2000 },
      { at: 4000, who: 'c3', do: 'show' },
      { at: 4100, who: 'c3', do: 'hop', ms: 2000 },
      { at: 4200, who: 'hero', do: 'alarm', ms: 900 },
      { at: 5000, who: 'prints', do: 'show' },
      { at: 5200, who: 'house', do: 'show' },
      { at: 5200, caption: `Footprints! ${nibName} went this way.` },
      { at: 5600, who: 'hero', do: 'move', ms: 1700, x: 300, y: GROUND },
      { at: 6000, who: 'c1', do: 'hide' },
      { at: 6000, sfx: 'coin' },
      { at: 7600, who: 'hero', do: 'hop', ms: 1200 },
      { at: 7800, caption: `Collect 100 coins to find ${nibName}!` },
    ],
  },

  'race:desert:start': {
    set: 'desertTower',
    theme: 'desert',
    music: 'storyTense',
    ms: 8500,
    actors: [hero('offLeft'), thief(360, { facing: 1 })],
    beats: [
      { at: 0, caption: 'A hundred coins jingle...' },
      { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
      { at: 2000, who: 'thief', do: 'look', facing: -1 },
      { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
      { at: 2100, who: 'thief', do: 'hop', ms: 600 },
      { at: 2200, caption: 'Oh! You again!' },
      { at: 3800, who: 'thief', do: 'look', facing: 1 },
      { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
      { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
      { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
      { at: 5600, caption: 'Race up the sandstone tower!' },
      { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
      { at: 7600, sfx: 'jump' },
      { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
    ],
  },

  'world:desert:end': {
    set: 'summit',
    theme: 'desert',
    music: 'storyHappy',
    ms: 11_000,
    actors: [
      hero('offLeft'), thief(330),
      coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
    ],
    beats: [
      { at: 0, caption: 'First to the top!' },
      { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
      { at: 1400, who: 'thief', do: 'shake', ms: 900 },
      { at: 2300, sfx: 'hurt' },
      { at: 2300, who: 'thief', do: 'move', ms: 600, x: 420, y: GROUND, arc: 60, spin: true },
      { at: 2400, who: 'c1', do: 'show' }, { at: 2400, who: 'c2', do: 'show' },
      { at: 2400, who: 'c3', do: 'show' }, { at: 2400, who: 'c4', do: 'show' },
      { at: 2400, who: 'c1', do: 'move', ms: 900, x: 215, y: GROUND - 12, arc: 150 },
      { at: 2400, who: 'c2', do: 'move', ms: 1000, x: 255, y: GROUND - 12, arc: 190 },
      { at: 2400, who: 'c3', do: 'move', ms: 800, x: 295, y: GROUND - 12, arc: 120 },
      { at: 2400, who: 'c4', do: 'move', ms: 1100, x: 335, y: GROUND - 12, arc: 210 },
      { at: 3000, caption: 'Whoops! My sack!' },
      { at: 3600, sfx: 'coin' },
      { at: 4200, who: 'hero', do: 'hop', ms: 1800 },
      { at: 4300, caption: 'The desert coins are back!' },
      { at: 6200, music: 'storyTense' },
      { at: 6200, who: 'thief', do: 'look', facing: -1 },
      { at: 6300, caption: 'Too much sand in my shoes. Bye!' },
      { at: 6500, who: 'thief', do: 'hop', ms: 900 },
      { at: 7600, who: 'thief', do: 'look', facing: 1 },
      { at: 7700, sfx: 'jump' },
      { at: 7700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110, spin: true },
      { at: 8500, who: 'thief', do: 'vanish', ms: 500 },
      { at: 8800, caption: 'Wait for me!' },
      { at: 8900, who: 'hero', do: 'move', ms: 1000, x: 470, y: GROUND },
      { at: 9900, sfx: 'jump' },
      { at: 9900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
      { at: 10_500, who: 'hero', do: 'vanish', ms: 400 },
    ],
  },
} satisfies Record<string, Story>);

// World 3, the Normal world. The thief's first name comes from NAMES, as in the Ice stories.
STORIES['world:normal:start'] = {
  set: 'countryside',
  theme: 'countryside',
  music: 'story',
  ms: 10_000,
  actors: [
    hero(80, { y: 210, hidden: true }),
    { id: 'house', kind: 'house', x: 640, y: 356, hidden: true },
    { id: 'prints', kind: 'prints', x: 290, y: GROUND - 3, hidden: true },
    coin('c1', 330, 390), coin('c2', 400, 366), coin('c3', 470, 390),
  ],
  beats: [
    { at: 500, sfx: 'jump' },
    { at: 500, who: 'hero', do: 'show' },
    { at: 500, who: 'hero', do: 'move', ms: 1100, x: 200, y: GROUND, arc: 70, spin: true },
    { at: 1600, sfx: 'land' },
    { at: 1700, who: 'hero', do: 'hop', ms: 900 },
    { at: 1700, caption: `Sunny ${NAMES.worlds.normal}!` },
    { at: 3000, who: 'c1', do: 'show' }, { at: 3200, who: 'c2', do: 'show' }, { at: 3400, who: 'c3', do: 'show' },
    { at: 3500, who: 'c1', do: 'hop', ms: 1800 }, { at: 3700, who: 'c2', do: 'hop', ms: 1800 }, { at: 3900, who: 'c3', do: 'hop', ms: 1800 },
    { at: 3900, who: 'hero', do: 'alarm', ms: 900 },
    { at: 4700, who: 'prints', do: 'show' },
    { at: 4900, who: 'house', do: 'show' },
    { at: 4900, caption: `Footprints! ${NAMES.thief.split(' ')[0]} went that way.` },
    { at: 5300, who: 'hero', do: 'move', ms: 1700, x: 300, y: GROUND },
    { at: 5700, who: 'c1', do: 'hide' },
    { at: 5700, sfx: 'coin' },
    { at: 7200, who: 'hero', do: 'hop', ms: 1200 },
    { at: 7300, caption: `Collect 100 coins to find ${NAMES.thief.split(' ')[0]}!` },
  ],
};

STORIES['race:normal:start'] = {
  set: 'countrysideTower',
  theme: 'countryside',
  music: 'storyTense',
  ms: 8500,
  actors: [hero('offLeft'), thief(360, { facing: 1 })],
  beats: [
    { at: 0, caption: 'Tick, tock... who is that?' },
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
    { at: 2000, who: 'thief', do: 'look', facing: -1 },
    { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
    { at: 2100, who: 'thief', do: 'hop', ms: 600 },
    { at: 2200, caption: 'Eek! You found me!' },
    { at: 3800, who: 'thief', do: 'look', facing: 1 },
    { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
    { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
    { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5600, caption: 'Race up the clock tower!' },
    { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
    { at: 7600, sfx: 'jump' },
    { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
  ],
};

STORIES['world:normal:end'] = {
  set: 'summit',
  theme: 'countryside',
  music: 'storyHappy',
  ms: 11_000,
  actors: [
    hero('offLeft'), thief(330),
    coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
  ],
  beats: [
    { at: 0, caption: 'Ding dong! You won the race!' },
    { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
    { at: 1400, who: 'thief', do: 'shake', ms: 900 },
    { at: 2300, sfx: 'hurt' },
    { at: 2300, who: 'thief', do: 'move', ms: 600, x: 420, y: GROUND, arc: 60, spin: true },
    { at: 2400, who: 'c1', do: 'show' }, { at: 2400, who: 'c2', do: 'show' },
    { at: 2400, who: 'c3', do: 'show' }, { at: 2400, who: 'c4', do: 'show' },
    { at: 2400, who: 'c1', do: 'move', ms: 900, x: 215, y: GROUND - 12, arc: 150 },
    { at: 2400, who: 'c2', do: 'move', ms: 1000, x: 255, y: GROUND - 12, arc: 190 },
    { at: 2400, who: 'c3', do: 'move', ms: 800, x: 295, y: GROUND - 12, arc: 120 },
    { at: 2400, who: 'c4', do: 'move', ms: 1100, x: 335, y: GROUND - 12, arc: 210 },
    { at: 3000, caption: 'Oh, butterfingers!' },
    { at: 3600, sfx: 'coin' },
    { at: 4200, who: 'hero', do: 'hop', ms: 1800 },
    { at: 4300, caption: 'The market has its coins back!' },
    { at: 6200, music: 'storyTense' },
    { at: 6200, who: 'thief', do: 'look', facing: -1 },
    { at: 6300, caption: 'I still have one sack. Bye!' },
    { at: 6500, who: 'thief', do: 'hop', ms: 900 },
    { at: 7600, who: 'thief', do: 'look', facing: 1 },
    { at: 7700, sfx: 'jump' },
    { at: 7700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110, spin: true },
    { at: 8500, who: 'thief', do: 'vanish', ms: 500 },
    { at: 8800, caption: 'After that rascal!' },
    { at: 8900, who: 'hero', do: 'move', ms: 1000, x: 470, y: GROUND },
    { at: 9900, sfx: 'jump' },
    { at: 9900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
    { at: 10_500, who: 'hero', do: 'vanish', ms: 400 },
  ],
};

// World 4, the Falling world.
STORIES['world:falling:start'] = {
  set: 'sky',
  theme: 'sky',
  music: 'story',
  ms: 9800,
  actors: [
    hero(150, { y: 70, hidden: true }),
    thief(560, { hidden: true, facing: -1 }),
    coin('c1', 300, 396), coin('c2', 370, 372), coin('c3', 440, 396),
  ],
  beats: [
    { at: 300, who: 'hero', do: 'show' },
    { at: 300, sfx: 'jump' },
    // A long, slow float down: this is a glide.
    { at: 300, who: 'hero', do: 'move', ms: 2400, x: 210, y: GROUND, arc: 40 },
    { at: 800, caption: `${NAMES.worlds.falling}! Hold on to your hat!` },
    { at: 2700, sfx: 'land' },
    { at: 3300, who: 'c1', do: 'show' }, { at: 3450, who: 'c2', do: 'show' }, { at: 3600, who: 'c3', do: 'show' },
    { at: 3700, who: 'thief', do: 'show' },
    { at: 3800, who: 'thief', do: 'hop', ms: 900 },
    { at: 3800, caption: `${NAMES.thief.split(' ')[0]}: Bet you cannot float!` },
    { at: 4000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5400, who: 'thief', do: 'look', facing: 1 },
    { at: 5500, who: 'thief', do: 'move', ms: 1200, x: 'offRight', y: 300, arc: 80 },
    { at: 6100, caption: 'Hold jump to glide like a leaf.' },
    { at: 6200, who: 'hero', do: 'move', ms: 1200, x: 320, y: GROUND, arc: 90 },
    { at: 6700, who: 'c1', do: 'hide' },
    { at: 6700, sfx: 'coin' },
    { at: 7800, who: 'hero', do: 'hop', ms: 1200 },
    { at: 7900, caption: `Collect 100 coins to find ${NAMES.thief.split(' ')[0]}!` },
  ],
};

STORIES['race:falling:start'] = {
  set: 'skyTower',
  theme: 'sky',
  music: 'storyTense',
  ms: 8500,
  actors: [hero('offLeft'), thief(360, { facing: 1 })],
  beats: [
    { at: 0, caption: 'A hundred coins jingle...' },
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
    { at: 2000, who: 'thief', do: 'look', facing: -1 },
    { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
    { at: 2100, who: 'thief', do: 'hop', ms: 600 },
    { at: 2200, caption: 'You floated all the way here?' },
    { at: 3800, who: 'thief', do: 'look', facing: 1 },
    { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
    { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
    { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5600, caption: 'Race up the wind tower!' },
    { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
    { at: 7600, sfx: 'jump' },
    { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
  ],
};

STORIES['world:falling:end'] = {
  set: 'summit',
  theme: 'sky',
  music: 'storyHappy',
  ms: 11_000,
  actors: [
    hero('offLeft'), thief(330),
    coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
  ],
  beats: [
    { at: 0, caption: 'Top of the wind tower!' },
    { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
    { at: 1400, who: 'thief', do: 'shake', ms: 900 },
    { at: 2300, sfx: 'hurt' },
    { at: 2300, who: 'thief', do: 'move', ms: 600, x: 420, y: GROUND, arc: 60, spin: true },
    { at: 2400, who: 'c1', do: 'show' }, { at: 2400, who: 'c2', do: 'show' },
    { at: 2400, who: 'c3', do: 'show' }, { at: 2400, who: 'c4', do: 'show' },
    { at: 2400, who: 'c1', do: 'move', ms: 900, x: 215, y: GROUND - 12, arc: 150 },
    { at: 2400, who: 'c2', do: 'move', ms: 1000, x: 255, y: GROUND - 12, arc: 190 },
    { at: 2400, who: 'c3', do: 'move', ms: 800, x: 295, y: GROUND - 12, arc: 120 },
    { at: 2400, who: 'c4', do: 'move', ms: 1100, x: 335, y: GROUND - 12, arc: 210 },
    { at: 3000, caption: 'A gust! My sack!' },
    { at: 3600, sfx: 'coin' },
    { at: 4200, who: 'hero', do: 'hop', ms: 1800 },
    { at: 4300, caption: 'The sky coins are back!' },
    { at: 6200, music: 'storyTense' },
    { at: 6200, who: 'thief', do: 'look', facing: -1 },
    { at: 6300, caption: 'Too windy for me. Toodle-oo!' },
    { at: 6500, who: 'thief', do: 'hop', ms: 900 },
    { at: 7600, who: 'thief', do: 'look', facing: 1 },
    { at: 7700, sfx: 'jump' },
    { at: 7700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110, spin: true },
    { at: 8500, who: 'thief', do: 'vanish', ms: 500 },
    { at: 8800, caption: 'Wait for me!' },
    { at: 8900, who: 'hero', do: 'move', ms: 1000, x: 470, y: GROUND },
    { at: 9900, sfx: 'jump' },
    { at: 9900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
    { at: 10_500, who: 'hero', do: 'vanish', ms: 400 },
  ],
};

// World 5, the Cube world.
STORIES['world:cube:start'] = {
  set: 'cube',
  theme: 'cube',
  music: 'story',
  ms: 10_000,
  actors: [
    hero(80, { y: 210, hidden: true }),
    { id: 'house', kind: 'house', x: 640, y: 356, hidden: true },
    { id: 'prints', kind: 'prints', x: 290, y: GROUND - 3, hidden: true },
    coin('c1', 330, 390), coin('c2', 400, 366), coin('c3', 470, 390),
  ],
  beats: [
    { at: 500, sfx: 'jump' },
    { at: 500, who: 'hero', do: 'show' },
    // Head over heels: everything here turns.
    { at: 500, who: 'hero', do: 'move', ms: 1200, x: 200, y: GROUND, arc: 70, spin: true },
    { at: 1700, sfx: 'land' },
    { at: 1800, who: 'hero', do: 'shake', ms: 900 },
    { at: 1800, caption: `${NAMES.worlds.cube}! All blocks!` },
    { at: 3100, who: 'c1', do: 'show' }, { at: 3300, who: 'c2', do: 'show' }, { at: 3500, who: 'c3', do: 'show' },
    { at: 3600, who: 'c1', do: 'hop', ms: 1800 }, { at: 3800, who: 'c2', do: 'hop', ms: 1800 }, { at: 4000, who: 'c3', do: 'hop', ms: 1800 },
    { at: 4000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 4700, who: 'prints', do: 'show' },
    { at: 4900, who: 'house', do: 'show' },
    { at: 4900, caption: `Footprints! ${nibName} went that way.` },
    { at: 5300, who: 'hero', do: 'move', ms: 1700, x: 300, y: GROUND },
    { at: 5700, who: 'c1', do: 'hide' },
    { at: 5700, sfx: 'coin' },
    { at: 7200, who: 'hero', do: 'hop', ms: 1200 },
    { at: 7300, caption: `Collect 100 coins to find ${nibName}!` },
  ],
};

STORIES['race:cube:start'] = {
  set: 'cubeTower',
  theme: 'cube',
  music: 'storyTense',
  ms: 8500,
  actors: [hero('offLeft'), thief(360, { facing: 1 })],
  beats: [
    { at: 0, caption: 'Clink, clink! A hundred coins.' },
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
    { at: 2000, who: 'thief', do: 'look', facing: -1 },
    { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
    { at: 2100, who: 'thief', do: 'hop', ms: 600 },
    { at: 2200, caption: 'You solved all my rooms?' },
    { at: 3800, who: 'thief', do: 'look', facing: 1 },
    { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
    { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
    { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5600, caption: 'Race up the block tower!' },
    { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
    { at: 7600, sfx: 'jump' },
    { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
  ],
};

STORIES['world:cube:end'] = {
  set: 'summit',
  theme: 'cube',
  music: 'storyHappy',
  ms: 11_000,
  actors: [
    hero('offLeft'), thief(330),
    coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
  ],
  beats: [
    { at: 0, caption: 'Top of the block tower!' },
    { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
    { at: 1400, who: 'thief', do: 'shake', ms: 900 },
    { at: 2300, sfx: 'hurt' },
    { at: 2300, who: 'thief', do: 'move', ms: 600, x: 420, y: GROUND, arc: 60, spin: true },
    { at: 2400, who: 'c1', do: 'show' }, { at: 2400, who: 'c2', do: 'show' },
    { at: 2400, who: 'c3', do: 'show' }, { at: 2400, who: 'c4', do: 'show' },
    { at: 2400, who: 'c1', do: 'move', ms: 900, x: 215, y: GROUND - 12, arc: 150 },
    { at: 2400, who: 'c2', do: 'move', ms: 1000, x: 255, y: GROUND - 12, arc: 190 },
    { at: 2400, who: 'c3', do: 'move', ms: 800, x: 295, y: GROUND - 12, arc: 120 },
    { at: 2400, who: 'c4', do: 'move', ms: 1100, x: 335, y: GROUND - 12, arc: 210 },
    { at: 3000, caption: 'My sack turned upside down!' },
    { at: 3600, sfx: 'coin' },
    { at: 4200, who: 'hero', do: 'hop', ms: 1800 },
    { at: 4300, caption: 'The block coins are back!' },
    { at: 6200, music: 'storyTense' },
    { at: 6200, who: 'thief', do: 'look', facing: -1 },
    { at: 6300, caption: 'I feel all dizzy. Bye!' },
    { at: 6500, who: 'thief', do: 'hop', ms: 900 },
    { at: 7600, who: 'thief', do: 'look', facing: 1 },
    { at: 7700, sfx: 'jump' },
    { at: 7700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110, spin: true },
    { at: 8500, who: 'thief', do: 'vanish', ms: 500 },
    { at: 8800, caption: 'Wait for me!' },
    { at: 8900, who: 'hero', do: 'move', ms: 1000, x: 470, y: GROUND },
    { at: 9900, sfx: 'jump' },
    { at: 9900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
    { at: 10_500, who: 'hero', do: 'vanish', ms: 400 },
  ],
};

// World 6, the Ladder world.
STORIES['world:ladder:start'] = {
  set: 'rung',
  theme: 'rung',
  music: 'story',
  ms: 10_000,
  actors: [
    hero('offLeft'),
    { id: 'house', kind: 'house', x: 640, y: 356, hidden: true },
    { id: 'prints', kind: 'prints', x: 290, y: GROUND - 3, hidden: true },
    coin('c1', 330, 390), coin('c2', 400, 330), coin('c3', 470, 270),
  ],
  beats: [
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 200, y: GROUND },
    { at: 300, caption: `${NAMES.worlds.ladder}! Everything goes up.` },
    { at: 2100, who: 'hero', do: 'look', facing: -1 },
    { at: 2600, who: 'hero', do: 'look', facing: 1 },
    { at: 2800, who: 'c1', do: 'show' }, { at: 3000, who: 'c2', do: 'show' }, { at: 3200, who: 'c3', do: 'show' },
    { at: 3200, caption: 'Ladders here, ladders there!' },
    { at: 3400, who: 'hero', do: 'alarm', ms: 900 },
    { at: 4700, who: 'prints', do: 'show' },
    { at: 4900, who: 'house', do: 'show' },
    { at: 5000, caption: `Footprints! ${nibName} climbed this way.` },
    { at: 5400, who: 'hero', do: 'move', ms: 1700, x: 300, y: GROUND },
    { at: 5800, who: 'c1', do: 'hide' },
    { at: 5800, sfx: 'coin' },
    { at: 7300, who: 'hero', do: 'hop', ms: 1200 },
    { at: 7400, caption: `Collect 100 coins to find ${nibName}!` },
  ],
};

STORIES['race:ladder:start'] = {
  set: 'rungTower',
  theme: 'rung',
  music: 'storyTense',
  ms: 8500,
  actors: [hero('offLeft'), thief(360, { facing: 1 })],
  beats: [
    { at: 0, caption: 'Clink! A hundred coins.' },
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
    { at: 2000, who: 'thief', do: 'look', facing: -1 },
    { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
    { at: 2100, who: 'thief', do: 'hop', ms: 600 },
    { at: 2200, caption: 'You climbed all the way up here?' },
    { at: 3800, who: 'thief', do: 'look', facing: 1 },
    { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
    { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
    { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5600, caption: 'Race up the ladder tower!' },
    { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
    { at: 7600, sfx: 'jump' },
    { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
  ],
};

STORIES['world:ladder:end'] = {
  set: 'summit',
  theme: 'rung',
  music: 'storyHappy',
  ms: 11_000,
  actors: [
    hero('offLeft'), thief(330),
    coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
  ],
  beats: [
    { at: 0, caption: 'Top of the ladder tower!' },
    { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
    { at: 1400, who: 'thief', do: 'shake', ms: 900 },
    { at: 2300, sfx: 'hurt' },
    { at: 2300, who: 'thief', do: 'move', ms: 600, x: 420, y: GROUND, arc: 60, spin: true },
    { at: 2400, who: 'c1', do: 'show' }, { at: 2400, who: 'c2', do: 'show' },
    { at: 2400, who: 'c3', do: 'show' }, { at: 2400, who: 'c4', do: 'show' },
    { at: 2400, who: 'c1', do: 'move', ms: 900, x: 215, y: GROUND - 12, arc: 150 },
    { at: 2400, who: 'c2', do: 'move', ms: 1000, x: 255, y: GROUND - 12, arc: 190 },
    { at: 2400, who: 'c3', do: 'move', ms: 800, x: 295, y: GROUND - 12, arc: 120 },
    { at: 2400, who: 'c4', do: 'move', ms: 1100, x: 335, y: GROUND - 12, arc: 210 },
    { at: 3000, caption: 'Oops! I let go of my sack!' },
    { at: 3600, sfx: 'coin' },
    { at: 4200, who: 'hero', do: 'hop', ms: 1800 },
    { at: 4300, caption: "The town's coins are home again." },
    { at: 6200, music: 'storyTense' },
    { at: 6200, who: 'thief', do: 'look', facing: -1 },
    { at: 6300, caption: 'Too many ladders! Toodle-oo!' },
    { at: 6500, who: 'thief', do: 'hop', ms: 900 },
    { at: 7600, who: 'thief', do: 'look', facing: 1 },
    { at: 7700, sfx: 'jump' },
    { at: 7700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110, spin: true },
    { at: 8500, who: 'thief', do: 'vanish', ms: 500 },
    { at: 8800, caption: 'Wait for me!' },
    { at: 8900, who: 'hero', do: 'move', ms: 1000, x: 470, y: GROUND },
    { at: 9900, sfx: 'jump' },
    { at: 9900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
    { at: 10_500, who: 'hero', do: 'vanish', ms: 400 },
  ],
};

// World 7, the Scary world.
STORIES['world:scary:start'] = {
  set: 'spooky',
  theme: 'spooky',
  music: 'story',
  ms: 10_000,
  actors: [
    hero('offLeft'),
    { id: 'house', kind: 'house', x: 640, y: 356, hidden: true },
    { id: 'prints', kind: 'prints', x: 290, y: GROUND - 3, hidden: true },
    coin('c1', 330, 390), coin('c2', 400, 366), coin('c3', 470, 390),
  ],
  beats: [
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 200, y: GROUND },
    { at: 300, caption: `${NAMES.worlds.scary}! It is night-time.` },
    { at: 2100, who: 'hero', do: 'look', facing: -1 },
    { at: 2600, who: 'hero', do: 'look', facing: 1 },
    { at: 2800, who: 'c1', do: 'show' }, { at: 3000, who: 'c2', do: 'show' }, { at: 3200, who: 'c3', do: 'show' },
    { at: 3200, caption: 'The lanterns glow. The owls blink.' },
    { at: 3400, who: 'hero', do: 'alarm', ms: 900 },
    { at: 4700, who: 'prints', do: 'show' },
    { at: 4900, who: 'house', do: 'show' },
    { at: 5000, caption: `Footprints! ${nibName} tiptoed this way.` },
    { at: 5400, who: 'hero', do: 'move', ms: 1700, x: 300, y: GROUND },
    { at: 5800, who: 'c1', do: 'hide' },
    { at: 5800, sfx: 'coin' },
    { at: 7300, who: 'hero', do: 'hop', ms: 1200 },
    { at: 7400, caption: `Collect 100 coins to find ${nibName}!` },
  ],
};

STORIES['race:scary:start'] = {
  set: 'spookyTower',
  theme: 'spooky',
  music: 'storyTense',
  ms: 8500,
  actors: [hero('offLeft'), thief(360, { facing: 1 })],
  beats: [
    { at: 0, caption: 'Jingle! A hundred coins.' },
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
    { at: 2000, who: 'thief', do: 'look', facing: -1 },
    { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
    { at: 2100, who: 'thief', do: 'hop', ms: 600 },
    { at: 2200, caption: 'You found me in the dark?' },
    { at: 3800, who: 'thief', do: 'look', facing: 1 },
    { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
    { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
    { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5600, caption: 'Race up the crooked tower!' },
    { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
    { at: 7600, sfx: 'jump' },
    { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
  ],
};

STORIES['world:scary:end'] = {
  set: 'summit',
  theme: 'spooky',
  music: 'storyHappy',
  ms: 11_000,
  actors: [
    hero('offLeft'), thief(330),
    coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
  ],
  beats: [
    { at: 0, caption: 'Top of the crooked tower!' },
    { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
    { at: 1400, who: 'thief', do: 'shake', ms: 900 },
    { at: 2300, sfx: 'hurt' },
    { at: 2300, who: 'thief', do: 'move', ms: 600, x: 420, y: GROUND, arc: 60, spin: true },
    { at: 2400, who: 'c1', do: 'show' }, { at: 2400, who: 'c2', do: 'show' },
    { at: 2400, who: 'c3', do: 'show' }, { at: 2400, who: 'c4', do: 'show' },
    { at: 2400, who: 'c1', do: 'move', ms: 900, x: 215, y: GROUND - 12, arc: 150 },
    { at: 2400, who: 'c2', do: 'move', ms: 1000, x: 255, y: GROUND - 12, arc: 190 },
    { at: 2400, who: 'c3', do: 'move', ms: 800, x: 295, y: GROUND - 12, arc: 120 },
    { at: 2400, who: 'c4', do: 'move', ms: 1100, x: 335, y: GROUND - 12, arc: 210 },
    { at: 3000, caption: 'Ah-choo! I dropped my sack!' },
    { at: 3600, sfx: 'coin' },
    { at: 4200, who: 'hero', do: 'hop', ms: 1800 },
    { at: 4300, caption: 'The night coins are safe again.' },
    { at: 6200, music: 'storyTense' },
    { at: 6200, who: 'thief', do: 'look', facing: -1 },
    { at: 6300, caption: 'Too sleepy to stay. Toodle-oo!' },
    { at: 6500, who: 'thief', do: 'hop', ms: 900 },
    { at: 7600, who: 'thief', do: 'look', facing: 1 },
    { at: 7700, sfx: 'jump' },
    { at: 7700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110, spin: true },
    { at: 8500, who: 'thief', do: 'vanish', ms: 500 },
    { at: 8800, caption: 'Wait for me!' },
    { at: 8900, who: 'hero', do: 'move', ms: 1000, x: 470, y: GROUND },
    { at: 9900, sfx: 'jump' },
    { at: 9900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
    { at: 10_500, who: 'hero', do: 'vanish', ms: 400 },
  ],
};

// World 8, the Mansion.
STORIES['world:mansion:start'] = {
  set: 'manor',
  theme: 'manorOutside',
  music: 'story',
  ms: 10_500,
  actors: [
    hero('offLeft'),
    { id: 'prints', kind: 'prints', x: 290, y: GROUND - 3, hidden: true },
    thief(600, { hidden: true }),
  ],
  beats: [
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 200, y: GROUND },
    { at: 300, caption: `${NAMES.worlds.mansion}! It is huge.` },
    { at: 2200, who: 'hero', do: 'hop', ms: 700 },
    { at: 3000, who: 'thief', do: 'show' },
    { at: 3000, who: 'thief', do: 'look', facing: -1 },
    { at: 3100, who: 'thief', do: 'hop', ms: 900 },
    { at: 3200, caption: 'So many rooms to hide in!' },
    { at: 4900, who: 'thief', do: 'look', facing: 1 },
    { at: 5000, who: 'thief', do: 'move', ms: 1100, x: 'offRight', y: GROUND, dash: true },
    { at: 5100, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5400, who: 'prints', do: 'show' },
    { at: 6100, caption: 'Tea is on. The lamps are lit.' },
    { at: 6300, who: 'hero', do: 'move', ms: 1500, x: 300, y: GROUND },
    { at: 8000, who: 'hero', do: 'hop', ms: 1200 },
    { at: 8100, caption: `Ride the elevator and find ${nibName}!` },
  ],
};

STORIES['race:mansion:start'] = {
  set: 'manorTower',
  theme: 'manorOutside',
  music: 'storyTense',
  ms: 8500,
  actors: [hero('offLeft'), thief(360, { facing: 1 })],
  beats: [
    { at: 0, caption: 'Every floor, and 100 coins!' },
    { at: 200, who: 'hero', do: 'move', ms: 1700, x: 150, y: GROUND },
    { at: 2000, who: 'thief', do: 'look', facing: -1 },
    { at: 2000, who: 'thief', do: 'alarm', ms: 1000 },
    { at: 2100, who: 'thief', do: 'hop', ms: 600 },
    { at: 2200, caption: 'You looked in every room?' },
    { at: 3800, who: 'thief', do: 'look', facing: 1 },
    { at: 3900, who: 'thief', do: 'move', ms: 1000, x: 540, y: GROUND, dash: true },
    { at: 4900, who: 'thief', do: 'move', ms: 1900, x: 540, y: -60, dash: true },
    { at: 5000, who: 'hero', do: 'alarm', ms: 900 },
    { at: 5600, caption: 'One last race, up to the roof!' },
    { at: 6300, who: 'hero', do: 'move', ms: 1300, x: 520, y: GROUND },
    { at: 7600, sfx: 'jump' },
    { at: 7600, who: 'hero', do: 'move', ms: 900, x: 520, y: 250 },
  ],
};

// The last ending of a world: nobody runs away. The victory scene picks up in the town.
STORIES['world:mansion:end'] = {
  set: 'summit',
  theme: 'manorOutside',
  music: 'storyHappy',
  ms: 11_500,
  actors: [
    hero('offLeft'), thief(330),
    coin('c1', 300, 396), coin('c2', 300, 396), coin('c3', 300, 396), coin('c4', 300, 396),
  ],
  beats: [
    { at: 0, caption: 'The very top of the manor!' },
    { at: 200, who: 'hero', do: 'move', ms: 1500, x: 150, y: GROUND },
    { at: 1700, who: 'thief', do: 'look', facing: -1 },
    { at: 1800, who: 'thief', do: 'shake', ms: 900 },
    { at: 2300, caption: 'Puff, puff. I give up. You win!' },
    { at: 3400, who: 'c1', do: 'show' }, { at: 3400, who: 'c2', do: 'show' },
    { at: 3400, who: 'c3', do: 'show' }, { at: 3400, who: 'c4', do: 'show' },
    { at: 3400, who: 'c1', do: 'move', ms: 900, x: 205, y: GROUND - 12, arc: 110 },
    { at: 3400, who: 'c2', do: 'move', ms: 1000, x: 230, y: GROUND - 12, arc: 140 },
    { at: 3400, who: 'c3', do: 'move', ms: 800, x: 255, y: GROUND - 12, arc: 90 },
    { at: 3400, who: 'c4', do: 'move', ms: 1100, x: 280, y: GROUND - 12, arc: 160 },
    { at: 4500, sfx: 'coin' },
    { at: 4700, caption: 'Here is every last coin.' },
    { at: 5000, who: 'hero', do: 'hop', ms: 1400 },
    { at: 6900, caption: "Let's take them home together!" },
    { at: 7100, who: 'c1', do: 'hide' }, { at: 7100, who: 'c2', do: 'hide' },
    { at: 7100, who: 'c3', do: 'hide' }, { at: 7100, who: 'c4', do: 'hide' },
    { at: 7200, who: 'thief', do: 'hop', ms: 900 },
    { at: 8300, who: 'thief', do: 'look', facing: 1 },
    { at: 8400, who: 'thief', do: 'move', ms: 900, x: 490, y: GROUND },
    { at: 8400, who: 'hero', do: 'move', ms: 1400, x: 430, y: GROUND },
    { at: 9400, sfx: 'jump' },
    { at: 9400, who: 'thief', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
    { at: 10_000, who: 'thief', do: 'vanish', ms: 400 },
    { at: 10_200, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
    { at: 10_800, who: 'hero', do: 'vanish', ms: 400 },
  ],
};

const worldName = (id: string): string => (NAMES.worlds as Record<string, string>)[id] ?? 'somewhere new';
const nib = NAMES.thief.split(' ')[0];

/** Stories for worlds that have none of their own yet. */
const GENERIC: Record<string, (world: string) => Story> = {
  'world:start': (world) => ({
    set: 'meadow', theme: 'meadow', music: 'story', ms: 9000,
    actors: [hero('offLeft'), coin('c1', 420, 390), coin('c2', 490, 366), coin('c3', 560, 390)],
    beats: [
      { at: 200, who: 'hero', do: 'move', ms: 2000, x: 220, y: GROUND },
      { at: 300, caption: `Welcome to ${worldName(world)}!` },
      { at: 3000, who: 'c1', do: 'show' }, { at: 3200, who: 'c2', do: 'show' }, { at: 3400, who: 'c3', do: 'show' },
      { at: 3500, who: 'hero', do: 'alarm', ms: 900 },
      { at: 4200, caption: `${nib} is hiding here somewhere.` },
      { at: 6300, who: 'hero', do: 'hop', ms: 1400 },
      { at: 6400, caption: `Collect 100 coins to find ${nib}!` },
    ],
  }),
  'race:start': () => ({
    set: 'towerFoot', theme: 'meadow', music: 'storyTense', ms: 8000,
    actors: [hero('offLeft'), thief(360)],
    beats: [
      { at: 200, who: 'hero', do: 'move', ms: 1600, x: 150, y: GROUND },
      { at: 1900, who: 'thief', do: 'look', facing: -1 },
      { at: 1900, who: 'thief', do: 'alarm', ms: 900 },
      { at: 2000, caption: 'Eek! You found me!' },
      { at: 3500, who: 'thief', do: 'look', facing: 1 },
      { at: 3600, who: 'thief', do: 'move', ms: 900, x: 540, y: GROUND, dash: true },
      { at: 4500, who: 'thief', do: 'move', ms: 1700, x: 540, y: -60, dash: true },
      { at: 5000, caption: 'Race to the top!' },
      { at: 5800, who: 'hero', do: 'move', ms: 1200, x: 520, y: GROUND },
      { at: 7000, who: 'hero', do: 'move', ms: 1000, x: 520, y: 250 },
    ],
  }),
  'world:end': (world) => ({
    set: 'summit', theme: 'meadow', music: 'storyHappy', ms: 9000,
    actors: [hero('offLeft'), thief(400)],
    beats: [
      { at: 200, who: 'hero', do: 'move', ms: 1500, x: 200, y: GROUND },
      { at: 300, caption: `You won ${worldName(world)}!` },
      { at: 2000, who: 'hero', do: 'hop', ms: 1600 },
      { at: 3900, music: 'storyTense' },
      { at: 3900, who: 'thief', do: 'look', facing: -1 },
      { at: 4000, caption: 'Catch me next time! Bye!' },
      { at: 5600, who: 'thief', do: 'look', facing: 1 },
      { at: 5700, who: 'thief', do: 'move', ms: 800, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
      { at: 6500, who: 'thief', do: 'vanish', ms: 500 },
      { at: 7000, caption: 'After that rascal!' },
      { at: 7100, who: 'hero', do: 'move', ms: 800, x: 470, y: GROUND },
      { at: 7900, who: 'hero', do: 'move', ms: 600, x: SLIDE.x, y: SLIDE.y - 14, arc: 110 },
      { at: 8500, who: 'hero', do: 'vanish', ms: 400 },
    ],
  }),
};

export const storyIds = (): string[] => Object.keys(STORIES);

/** The story with this id, the generic one for a world that has none, or null. */
export function getStory(id: string): Story | null {
  if (STORIES[id]) return STORIES[id];
  const match = /^(world|race):([a-zA-Z]+):(start|end)$/.exec(id);
  if (!match) return null;
  return GENERIC[`${match[1]}:${match[3]}`]?.(match[2]) ?? null;
}

export interface ActorState {
  x: number;
  y: number;
  facing: 1 | -1;
  visible: boolean;
  /** 1 is full size. Below 1 while slipping out of sight. */
  size: number;
  rotation: number;
  moving: boolean;
  dashing: boolean;
  alarm: boolean;
}

/**
 * Where everyone is at time t. `margin` is the screen to each side of the stage. `lively` is 0 with reduced
 * motion: nobody hops, shakes, spins or bounces along, and they still get where the story takes them.
 */
export function stateAt(story: Story, t: number, margin = 0, lively = 1): Record<string, ActorState> {
  const px = (x: StageX): number => (x === 'offLeft' ? -margin - 90 : x === 'offRight' ? STAGE_WIDTH + margin + 90 : x);
  const out: Record<string, ActorState> = {};
  for (const actor of story.actors) {
    let x = px(actor.x);
    let y = actor.y;
    let facing = actor.facing ?? 1;
    let visible = !actor.hidden;
    let size = 1;
    let rotation = 0;
    let moving = false;
    let dashing = false;
    let alarm = false;
    let dx = 0;
    let dy = 0;
    for (const beat of story.beats) {
      if (!('who' in beat) || beat.who !== actor.id || beat.at > t) continue;
      const since = t - beat.at;
      switch (beat.do) {
        case 'show':
          visible = true;
          break;
        case 'hide':
          visible = false;
          break;
        case 'look':
          facing = beat.facing;
          break;
        case 'move': {
          const p = Math.min(1, since / beat.ms);
          const tx = px(beat.x);
          if (tx !== x && p < 1) facing = tx > x ? 1 : -1;
          moving = p < 1 && !beat.arc;
          dashing = p < 1 && !!beat.dash;
          rotation = beat.spin && p < 1 && lively ? p * Math.PI * 2 * facing : 0;
          x += (tx - x) * p;
          y += (beat.y - y) * p;
          if (beat.arc) y -= Math.sin(p * Math.PI) * beat.arc;
          break;
        }
        case 'hop':
          if (since < beat.ms) dy -= Math.abs(Math.sin((since / 260) * Math.PI)) * 18 * lively;
          break;
        case 'shake':
          if (since < beat.ms) dx += Math.sin(since / 28) * 4 * lively;
          break;
        case 'alarm':
          alarm = since < beat.ms;
          break;
        case 'vanish':
          size = Math.max(0, 1 - since / beat.ms);
          if (size === 0) visible = false;
          break;
      }
    }
    if (moving) dy -= Math.abs(Math.sin(t / 90)) * 7 * lively;
    out[actor.id] = { x: x + dx, y: y + dy, facing, visible, size, rotation, moving, dashing, alarm };
  }
  return out;
}

/** The caption showing at time t. */
export function captionAt(story: Story, t: number): string {
  let caption = '';
  for (const beat of story.beats) if ('caption' in beat && beat.at <= t) caption = beat.caption;
  return caption;
}

/** The music at time t. */
export function musicAt(story: Story, t: number): TrackId {
  let music = story.music;
  for (const beat of story.beats) if ('music' in beat && beat.at <= t) music = beat.music;
  return music;
}
