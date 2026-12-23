/**
 * Every tunable number in the game lives here.
 * This file must not import Phaser: the rules modules and their tests read it directly.
 * Values marked ASSUMPTION are defaults the game's owner has not confirmed.
 */
export const CONFIG = {
  saveVersion: 1,

  points: {
    perCoin: 1,
    worldTarget: 100,
    stashCoins: 50,
    openingRaceWin: 20,
    slideValues: [5, 10, 15, 20, 25, 30, 35, 40],
    portalCost: 59,
  },

  lives: {
    start: 8,
    easyStart: 12, // ASSUMPTION
    easyBonus: 4, // added once per world attempt when Easy mode is switched on
    lifeLostPointCost: 10,
    respawnProtectionMs: 2000,
  },

  worlds: {
    // Default order. The Mansion always stays last (ASSUMPTION).
    defaultOrder: ['ice', 'desert', 'normal', 'falling', 'cube', 'ladder', 'scary', 'mansion'],
    portalSpotsPerWorld: 3, // ASSUMPTION
    portalUsesPerWorld: 1, // ASSUMPTION
  },

  mansion: {
    minFloor: 1,
    maxFloor: 1000,
    floorStyles: ['clockTower', 'attic', 'basement', 'kitchen', 'ballroom'],
    stashFloorVisit: 3, // the thief's house is on the third floor visited
  },

  save: {
    slots: 3,
    autosaveMs: 30_000,
    reminderMs: 300_000,
    storageKeyPrefix: 'coin-chase-slot-',
  },

  // Screen: the logical height is fixed and the width follows the device shape.
  view: {
    height: 540,
    minWidth: 720,
    maxWidth: 1280,
  },

  // Player feel. Speeds are pixels per second, accelerations pixels per second squared.
  player: {
    width: 28,
    height: 44,
    runSpeed: 230,
    groundAccel: 1800,
    groundDecel: 2200,
    airAccel: 1200,
    airDecel: 500,
    gravity: 1500,
    maxFallSpeed: 760,
    jumpSpeed: 590,
    jumpCutMultiplier: 0.45, // upward speed kept when jump is released early
    coyoteMs: 110, // jump allowed this long after leaving a ledge
    jumpBufferMs: 130, // jump remembered this long before landing
    climbSpeed: 150,
    safeGroundSampleMs: 150,
    fallOutMargin: 120, // pixels below the level bottom before a fall counts
    ladderGrabDistance: 20, // how close (centre to centre) Up or Down grabs a ladder
    ladderNearDistance: 40, // how close the climb buttons and hint appear
    interactReach: 50,
    safeGroundEdgeMargin: 24,
    safeGroundHazardMargin: 70,
    safeGroundHelperMargin: 80,
    hurtPauseMs: 420, // short freeze and flash before returning to safe ground
    blinkMs: 100,
    landDustMinSpeed: 260,
  },

  helper: {
    speed: 60,
    easySpeedMultiplier: 0.7,
    width: 36,
    height: 32,
  },

  touch: {
    buttonSize: 68, // at least 48
    margin: 18,
    opacity: 0.55,
    gap: 16,
    minCssPx: 50, // buttons grow on small screens so they never shrink below this
    pointers: 3, // extra pointers for multi-touch
  },

  hud: {
    toastMs: 2200,
    hintMs: 4500,
    hintMinMs: 1500, // a hint stays at least this long when another is waiting
    hintY: 92, // below the score, above where the player goes
    toastY: 134,
    coveringAlpha: 0.25, // message opacity while it would hide the player
    outOfLivesMs: 2200,
  },

  physics: {
    stepsPerSecond: 60, // fixed step, so movement is the same at any frame rate
    maxDeltaMs: 100, // longest frame simulated, so a tab switch cannot cause tunnelling
  },

  camera: {
    followPerSecond: 8,
    lookAhead: 70,
    hillsParallax: [0.15, 0.3],
    cloudParallax: 0.06,
  },

  effects: {
    hazardInset: 6, // forgiving hit boxes for spikes and helpers
    coinRadius: 11,
    squashMs: 140,
    squashAmount: 0.22,
    stretchAmount: 0.12,
    legSwingPixels: 6,
    stridePixels: 46,
  },
} as const;

export type Config = typeof CONFIG;
