import type { WorldProgress } from './types';

export function freshProgress(): WorldProgress {
  return {
    entered: false,
    collectedCoinIds: [],
    stashTaken: false,
    raceActive: false,
    safeGround: null,
    portal: { spot: null, used: false, swap: null },
    finishedSecretIds: [],
    secretCoins: {},
    powerUps: [],
    spentPowerUps: [],
    companionMs: null,
    companionPassed: false,
    companionHinted: false,
    companionTotalMs: null,
    companionWinged: false,
    cheeseRefunded: false,
    breakOwed: false,
    ballRide: false,
  };
}
