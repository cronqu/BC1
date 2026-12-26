/**
 * The victory scene as data: its steps in order, what is said, and how the final stats read.
 * No Phaser here, so tests can read it. VictoryScene draws it.
 */
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import type { Stats } from '../../rules/types';

export type VictoryStepId =
  | 'arrive' | 'sorry' | 'marnie' | 'fennick' | 'dot' | 'bashir' | 'wren' | 'bun' | 'cheer'
  | 'stats' | 'credits' | 'end';

export interface VictoryStep {
  id: VictoryStepId;
  /** A step with a length moves on by itself. The cards at the end wait for the player. */
  ms: number | null;
  /** What the caption says from each time on, in time order. */
  lines: [at: number, words: string][];
}

/** The townspeople in the order they get their coins back, matching NAMES.townspeople. */
export const FOLK_STEPS = ['marnie', 'fennick', 'dot', 'bashir', 'wren'] as const;

const short = (name: string): string => name.split(' the ')[0];

export function victorySteps(heroName: string): VictoryStep[] {
  const nib = NAMES.thief.split(' ')[0];
  const [marnie, fennick, dot, bashir, wren] = NAMES.townspeople.map(short);
  const ms = CONFIG.victory.stepMs;
  const story = (id: VictoryStepId, ...lines: VictoryStep['lines']): VictoryStep => ({ id, ms, lines });
  const card = (id: VictoryStepId): VictoryStep => ({ id, ms: null, lines: [] });
  return [
    story('arrive', [0, `Back in ${NAMES.town} with all the coins!`]),
    story('sorry', [0, `${nib}: "I am sorry I took them."`], [ms / 2, `${nib}: "May I help give them back?"`]),
    story('marnie', [0, `${marnie}: "My baking money! Buns for all!"`]),
    story('fennick', [0, `${fennick}: "Tick, tock! I can fix the clock."`]),
    story('dot', [0, `${dot}: "Seeds for spring! I will plant daisies."`]),
    story('bashir', [0, `${bashir}: "Ahoy! Free ferry rides today!"`]),
    story('wren', [0, `${wren}: "My piggy bank is full again!"`]),
    story('bun', [0, `${marnie}: "You helped, ${nib}. Have a warm bun."`], [ms / 2, `${nib}: "For me? Thank you!"`]),
    story('cheer', [0, `Three cheers for ${heroName}!`]),
    card('stats'),
    card('credits'),
    card('end'),
  ];
}

export function lineAt(step: VictoryStep, t: number): string {
  let words = '';
  for (const [at, line] of step.lines) if (at <= t) words = line;
  return words;
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Time played in words a child can read. */
export function playTimeLabel(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  if (minutes === 0) return plural(seconds, 'second');
  if (minutes < 60) return `${minutes} min ${seconds % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export type StatId = 'time' | 'coins' | 'lives';

/** The three final stats. Coins are every coin picked up, not the score. */
export function statRows(stats: Stats): { id: StatId; label: string; value: string }[] {
  return [
    { id: 'time', label: 'Time played', value: playTimeLabel(stats.playTimeMs) },
    { id: 'coins', label: 'Coins collected', value: `${stats.coinsCollected}` },
    { id: 'lives', label: 'Lives lost', value: `${stats.livesLost}` },
  ];
}
