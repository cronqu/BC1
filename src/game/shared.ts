/** Small facts the level and the HUD share, plus the names of the game events. */
export const ui = {
  nearLadder: false,
  canInteract: false,
  paused: false,
  outOfLives: false,
  /** The player's box on screen, so messages can fade when they would cover it. */
  player: { x: 0, top: 0, bottom: 0 },
};

export const EVENTS = {
  hint: 'coin:hint',
  toast: 'coin:toast',
  outOfLives: 'coin:out-of-lives',
  levelStart: 'coin:level-start',
} as const;

export type HintId = 'move' | 'jump' | 'climb' | 'interact';

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
