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
    // Level design limits for every world with a house, so the stash is what usually reaches the target.
    mainCoinsBeforeHouseMax: 30, // main-path coins left of the house
    coinsBeforeHouseMax: 40, // all coins left of the house, optional ones included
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

  // Ground feel: multipliers on ground acceleration and braking.
  surfaces: {
    ice: { accelMultiplier: 0.35, decelMultiplier: 0.15 }, // stops in about 80 px from full speed
  },

  crumble: {
    crackMs: 750, // from first step to breaking
    brokenMs: 2600, // how long it stays broken
    returnMargin: 70, // the player must be this far away before it comes back
    height: 18,
    shakePx: 2.5,
    fallPx: 220,
    nearHintPx: 130,
  },

  trap: {
    warnMs: 900, // warning before a trap turns on
    easyWarnMultiplier: 1.5,
    idleMs: 1800, // default rest between activations
    activeMs: 900, // default time a trap stays on
    icicleFallMs: 420,
    icicleWidth: 22,
    icicleHeight: 44,
    burstWidth: 40,
    burstHeight: 76,
    wobbleDegrees: 9,
  },

  // The opening race and the thief race. Speeds are pixels per second along a racer's path.
  race: {
    countdownStepMs: 1000, // each of "3", "2", "1"
    goShowMs: 800,
    openingBaseSpeed: 126, // rivals finish in about 84, 88 and 109 seconds; a clean climb takes about 70
    thiefBaseSpeed: 114, // the thief takes about 107 seconds on the Ice course; a clean climb takes about 83
    thiefStepPerPosition: 0.03, // thief speed up per world position
    easySpeedMultiplier: 0.85, // thief and rivals in Easy mode
    variation: 0.08, // random speed change either way
    variationEveryMs: [1500, 3000] as readonly [number, number],
    // One profile per rival, in the order of NAMES.rivals.
    // factor: of the base speed. startFactor and rampMs: speed at the start and how long it takes to reach factor.
    rivals: [
      // Quick but clumsy.
      { factor: 1.22, startFactor: 1.22, rampMs: 0, mistakeEveryMs: [6000, 11000], mistakeMs: [1400, 2600] },
      // Steady.
      { factor: 0.98, startFactor: 0.98, rampMs: 0, mistakeEveryMs: [18000, 30000], mistakeMs: [800, 1400] },
      // Slow starter who speeds up.
      { factor: 0.9, startFactor: 0.5, rampMs: 45000, mistakeEveryMs: [14000, 24000], mistakeMs: [900, 1600] },
    ],
    thief: { factor: 1, startFactor: 1, rampMs: 0, mistakeEveryMs: [16000, 26000], mistakeMs: [600, 1100] },
    graceMs: 20000, // time left to finish after the last rival has
    autoContinueMs: 9000, // the result moves on by itself after this long
    continueGuardMs: 700, // the Continue button ignores presses this soon
    loseBeatMs: 2400, // "the thief got there first"
    tumbleMs: 700, // a fall in the opening race, before returning to the last ledge
    racerScale: 0.95,
    hopPx: 5, // bob while running
    hopStridePx: 34,
    jumpArcPx: 70, // height of a racer's leap across a gap
    startNearPx: 160, // a racer path must start this close to the player's start
  },

  // Rules of a world level.
  world: {
    alertMs: 2500, // "the thief has spotted you" before the race
    alertGraceMs: 800, // never alert in the first moment of a level
    minCoinValue: 150, // coins plus stash a world level must hold
    respawnViewMargin: 80, // returning coins appear at least this far outside the view
  },

  // The friendly snowman.
  snowman: {
    greetPx: 110, // how close before he says hello
    hatLiftPx: 16,
    hatTipDegrees: 22,
  },

  house: {
    wallWidth: 16,
    doorHeight: 70,
    roofHeight: 26,
    roofOverhang: 18,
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
    regrabMs: 260, // after jumping off a rope or ladder, before it can be grabbed again
  },

  helper: {
    speed: 60,
    easySpeedMultiplier: 0.7,
    width: 36,
    height: 32,
  },

  // Title, menus and cutscenes. Times are milliseconds, sizes logical pixels.
  menu: {
    buttonHeight: 68, // stays at least 48 CSS px on an 844 by 390 phone
    nameMaxLength: 12,
    introMs: 14_500, // the opening scene stays under 20 seconds
    introSkipAfterMs: 1000, // any key or tap skips after this
    rideMs: 2600,
    blinkEveryMs: 3200,
    blinkForMs: 130,
    bobMs: 1400,
  },

  // Music and sound effects, all made in code. Levels are 0 to 1.
  audio: {
    musicVolume: 0.6,
    effectsVolume: 0.8,
    volumeStep: 0.2,
    storageKey: 'coin-chase-settings', // separate from the save slots
    fadeMs: 700, // cross-fade between tracks
    lookAheadMs: 200, // notes are queued this far ahead on the audio clock
    schedulerMs: 25,
    lowPassHz: 5200, // takes the edge off every sound
    pausedLevel: 0.3, // music while the game is paused
    jingleDuckLevel: 0.12, // music under a win or loss jingle
    leadLevel: 0.14,
    bassLevel: 0.17,
    drumLevel: 0.05,
  },

  // Short story scenes. Their beats and lengths are data in game/story/data.ts.
  story: {
    skipAfterMs: 1000, // any key or tap skips after this
    // The fly-over of a level before it starts. Stops are in the level data.
    peek: {
      world: { minMs: 6000, maxMs: 9000, holdMs: 800 },
      race: { minMs: 3000, maxMs: 4000, holdMs: 500 },
      pxPerSecond: 2600, // camera speed between stops
      minLegMs: 500,
      maxLegMs: 1300,
      barHeight: 44,
    },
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
    noteMs: 2400, // "Progress saved" and similar small notes
    bannerMs: 2400, // world name on entering
    bannerY: 86, // top slot, clear of hazard warnings; hints wait until it has gone
    desktopPauseSize: 40,
  },

  physics: {
    stepsPerSecond: 60, // fixed step, so movement is the same at any frame rate
    maxDeltaMs: 100, // longest frame simulated, so a tab switch cannot cause tunnelling
  },

  camera: {
    followPerSecond: 8,
    lookAhead: 70,
    feetAt: 0.62, // in tall levels the player's feet sit this far down the screen
    landmarkParallax: 0.7, // big set pieces behind the play layer
    floatParallax: 0.5, // islets and balloons
    fringeParallax: 1.18, // dark leaves and boughs framing the view
  },

  effects: {
    hazardInset: 6, // forgiving hit boxes for spikes and helpers
    coinRadius: 11,
    snowSpeed: 26, // drifting snowflakes, pixels per second
    stashCoinCount: 24,
    squashMs: 140,
    squashAmount: 0.22,
    stretchAmount: 0.12,
    legSwingPixels: 6,
    stridePixels: 46,
    sparkleCount: 4, // glints on coins, at most this many at once
    leafCount: 8,
    moteCount: 10,
    birdCount: 5,
    smokeCount: 9,
    snowflakes: 20, // single soft flakes
  },
} as const;

export type Config = typeof CONFIG;
