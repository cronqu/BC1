/** Small facts the level and the HUD share, plus the names of the game events. */
import type { LevelKind } from '../levels/types';

export const ui = {
  nearLadder: false,
  canInteract: false,
  paused: false,
  outOfLives: false,
  /** True while the player is held still (alert, countdown). */
  frozen: false,
  /** Goes up each time a level is built, so the HUD can greet it even if it starts late. */
  levelSerial: 0,
  levelKind: 'practice' as LevelKind,
  /** World name to show on entering. Empty for none. */
  levelTitle: '',
  /** The player's box on screen, so messages can fade when they would cover it. */
  player: { x: 0, top: 0, bottom: 0 },
  /** Maya mode's countdown, for the HUD. Null when there is no ride. */
  ride: null as { msLeft: number; totalMs: number } | null,
  /** The race in progress, for the HUD. Null in other levels. */
  race: null as RaceHud | null,
};

export interface RaceMarker {
  key: string;
  texture: string | null; // null for the player
  colour: number;
  progress: number; // 0 at the start height, 1 at the finish
}

export interface RaceBanner {
  title: string;
  subtitle: string;
  good: boolean;
  button: string | null;
}

export interface RaceHud {
  phase: 'countdown' | 'running' | 'beat' | 'over';
  count: string; // "3", "2", "1", "Go!" or empty
  markers: RaceMarker[];
  banner: RaceBanner | null;
  /** Presses the Continue button. Null when there is none. */
  proceed: (() => void) | null;
}

export const EVENTS = {
  hint: 'coin:hint',
  toast: 'coin:toast',
  outOfLives: 'coin:out-of-lives',
  levelStart: 'coin:level-start',
  powerUp: 'coin:power-up',
  ride: 'coin:ride', // Maya mode has started
} as const;

export type HintId = 'ladderSlide' | 'ladderRoll' | 'dark' | 'lantern' | 'ghost' | 'move' | 'jump' | 'climb' | 'ice' | 'crumble' | 'quicksand' | 'storm' | 'glide' | 'mopped' | 'maya' | 'mayaManor';

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
