/**
 * A tiny Mansion for the playtest, under "test:manor-": a lobby, five floors (two layouts) and a short
 * roof race. Play it with ?level=test:manor-lobby&manor=test. The themes are borrowed from other worlds.
 */
import type { ThemeId } from '../game/art/style';
import type { FloorStyle } from '../rules/types';
import { NAMES } from '../names';
import type { CoinData, LevelData, Platform, SecretData } from './types';

const G = 420;

const ground = (w: number): Platform => ({ x: 0, y: G, w, h: 200, style: 'ground' });
const row = (prefix: string, x0: number, y: number, count: number, step = 34): CoinData[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${prefix}${i}`, x: x0 + i * step, y: y - 24 }));

const empty = { hazards: [], helpers: [], ladders: [], levers: [], bridges: [], pits: [], hints: [], oneWay: [] };

export const testManorLobby: LevelData = {
  ...empty,
  name: 'Test entrance hall',
  kind: 'world',
  theme: 'town',
  width: 1400,
  height: 540,
  spawn: { x: 230, y: G },
  platforms: [ground(1400)],
  coins: row('l', 520, G, 6),
  decor: [{ kind: 'sign', x: 120, y: G, text: 'Take the elevator!' }],
  portalSpots: [{ x: 1150, y: G }],
  peek: [{ x: 300, y: G - 90, caption: 'Ride the elevator' }],
  mansion: { elevators: [{ x: 300, y: G }] },
};

/** A trail secret: the two test secrets sit on two different floors. */
const trail = (id: string, x: number, powerUp: SecretData['powerUp']): SecretData => ({
  id, kind: 'trail', name: 'Dusty trail', powerUp, x, y: G, path: [30, 60, 90].map((dx) => ({ x: x + dx, y: G - 24 })),
});

/** "far": the thief's door is across the floor and the set piece in the middle. "ledge" adds a shelf to hop on. */
function floor(style: FloorStyle, theme: ThemeId, ledge: boolean, secrets: SecretData[] = []): LevelData {
  return {
    ...empty,
    name: `Test floor: ${style}`,
    kind: 'world',
    theme,
    width: 2400,
    height: 540,
    spawn: { x: 150, y: G },
    platforms: [ground(2400)],
    oneWay: ledge ? [{ x: 520, y: 320, w: 200, h: 20, style: 'slab' }] : [],
    coins: [...row('a', 330, G, 5), ...row('b', 560, ledge ? 320 : G, 5), ...row('c', 1420, G, 5)],
    secrets,
    mansion: {
      floor: style,
      elevators: [{ x: 90, y: G }, { x: 2150, y: G }],
      thief: { x: 1800, y: G },
      setPiece: {
        house: { x: 940, y: G, w: 260, h: 132 },
        stash: { x: 1100, y: G },
        forest: { x: 820, w: 500 },
      },
    },
  };
}

export const testManorFloors: Record<FloorStyle, LevelData> = {
  clockTower: floor('clockTower', 'cube', true),
  attic: floor('attic', 'rung', false, [trail('manor-test-a', 620, 'spring')]),
  basement: floor('basement', 'spooky', true, [trail('manor-test-b', 620, 'magnet')]),
  kitchen: floor('kitchen', 'countryside', false),
  ballroom: floor('ballroom', 'desert', true),
};

const RACE_G = 940;
const steps = [1, 2, 3, 4, 5].map((i): Platform => ({ x: i % 2 ? 340 : 480, y: RACE_G - i * 100, w: 180, h: 20, style: 'slab' }));

export const testManorRace: LevelData = {
  ...empty,
  name: 'Test roof race',
  kind: 'thiefRace',
  theme: 'town',
  width: 1500,
  height: 1100,
  spawn: { x: 200, y: RACE_G },
  platforms: [{ x: 0, y: RACE_G, w: 1500, h: 200, style: 'ground' }],
  oneWay: steps,
  coins: [],
  race: {
    building: { x: 70, y: 380, w: 1360, h: 560 },
    finish: { x: 340, y: 390, w: 180, h: 50 },
    racers: [
      {
        character: 'thief',
        path: [
          { x: 240, y: RACE_G },
          // Up the steps: along each one, then a short hop up to the next.
          { x: 330, y: RACE_G },
          { x: 400, y: steps[0].y, jump: true },
          ...steps.slice(1).flatMap((step, i) => {
            const [from, to] = i % 2 === 0 ? [510, 550] : [490, 450];
            return [{ x: from, y: steps[i].y }, { x: to, y: step.y, jump: true }];
          }),
        ],
      },
    ],
  },
  peek: [{ x: 430, y: 420, caption: `${NAMES.thief.split(' ')[0]} is on the roof!` }],
};
