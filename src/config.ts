/**
 * Every tunable number in the game lives here.
 * This file must not import Phaser: the rules modules and their tests read it directly.
 * Values marked ASSUMPTION are defaults the game's owner has not confirmed.
 */
export const CONFIG = {
  // Reduced motion (game/motion.ts): where something would travel, a still picture and this quick fade.
  calm: {
    fadeMs: 320,
    seeThroughAlpha: 0.6, // where something would blink (a protected hero, coins about to fade), it is steadily see-through
  },
  saveVersion: 6, // 2 secrets, 3 power-ups, 4 Maya mode, 5 the settings and the wait for Maya, 6 treats, hiding places and the get-ready break; older saves are upgraded on load (rules/save.ts)

  points: {
    perCoin: 1,
    worldTarget: 100,
    stashCoins: 50,
    // Level design limits for every world with a house, so the stash is what usually reaches the target.
    mainCoinsBeforeHouseMax: 30, // main-path coins left of the house
    coinsBeforeHouseMax: 40, // all coins left of the house, optional ones included
    // Every world with a Maya: from nothing, the most a player can hold on reaching her hiding place (all coins
    // before it, both secrets and the stash), so that she is met before the 100 points that call the thief.
    beforeCompanionMax: 89,
    openingRaceWin: 20,
    slideValues: [5, 10, 15, 20, 25, 30, 35, 40],
    portalCost: 59,
  },

  // Two small hidden mini games in every world. Times are milliseconds, sizes pixels.
  secrets: {
    perWorld: 2,
    maxCoinsPerSecret: 5, // bonus coins one secret can ever pay in a world attempt
    triggerHalfWidth: 34, // how close to the trigger (sideways) counts as touching it
    triggerReach: 30, // and how far above or below
    leavePx: 320, // walking this far outside the play area ends the game
    twinkleEveryMs: 2800, // the clue
    twinkleMs: 800,
    cheerMs: 900, // a short moment after finishing
    chimeNotes: 3,
    chimeRadius: 18,
    chimeShowDelayMs: 500,
    chimeStepMs: 650, // each note of the order
    chimeReplayDelayMs: 800, // after a wrong note
    chimeAnswerMs: 12000, // for each note of the answer
    catchMs: 10000,
    catchFirstMs: 400,
    catchMaxGapMs: 2500, // between falling coins
    catchFallSpeed: 115, // pixels per second
    catchDropHeight: 250, // above the floor
    catchRadius: 20,
    trailMs: 9000,
    trailRadius: 14,
    tickMs: 600,
    fastTickMs: 280,
    lastMs: 3000, // the ticking speeds up for this long at the end
  },

  // Power-ups: finishing a secret gives one for the rest of that world, its thief race included.
  powerUps: {
    sandShoesSink: 0.5, // sand shoes: sinking speed in quicksand, compared with usual
    springJumpHeight: 1.15, // spring shoes: jump height, compared with usual
    magnetRadius: 110, // coin magnet: coins this close to the hero's middle fly over
    magnetSpeed: 620, // how fast they fly, pixels per second
    bigLeafGlide: 0.67, // big leaf: glide fall speed (and how fast a drop scrolls), compared with usual
    bigLeafSize: 1.35, // how much bigger the leaf is drawn
    cloudBootsHold: 2, // cloud boots: crumbling pieces take this many times as long to break
    quickClimbSpeed: 1.4, // quick gloves: climbing speed on ladders and ropes, compared with usual
    bannerMs: 3400, // "Grip boots! ..." stays this long
    bannerY: 208, // under the "Secret found!" message
    bigLanternLight: 1.5, // big lantern: the circle of light in the dark, compared with usual
    badgeSize: 44, // the badges beside the score
    badgeGap: 6,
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

  // World 8: the elevator, the thief on each floor and the arrow. Sizes are game pixels, times milliseconds.
  manor: {
    elevatorReachPx: 44, // this close to an elevator door, sideways, the action button calls it
    spawnNearPx: 90, // the hero arrives no further than this from the first elevator
    doorW: 72,
    doorH: 96,
    rideMs: 320, // the fade out, and again in, between floors
    noticePx: 190, // the thief notices the hero this close (a level can give its own)
    thiefMinFromStartPx: 500, // no floor may put the thief closer than this to where the hero arrives
    startleMs: 1000, // the shout, before running
    thiefRunSpeed: 260, // pixels per second
    boardMs: 600, // stepping into the elevator
    shoutMs: 1800, // the speech bubble stays this long
    padDigits: 4,
    forestEveryPx: 130, // about one giant potted tree every this far
    forestScale: 1.8,
    keyW: 96, // number pad keys; 80 tall is 58 CSS px on an 844 by 390 phone
    keyH: 80,
    keyGap: 8,
    // The arrow to the thief: how far it stays from the screen's edges, clear of the score and touch buttons.
    // clearPx and markerPx are half the room the arrow takes (at the edge, and over a target in view); it moves
    // above (or below) a sign board rather than cover it.
    arrow: { side: 46, top: 112, bottom: 232, lift: 22, bobPx: 6, bobMs: 900, clearPx: 56, markerPx: 22, signGapPx: 6 },
  },

  // ----- Maya mode: a ride on Maya the shiba (rules/companion.ts, game/level/companion.ts). ms and game pixels. -----
  companion: {
    rideMs: 20_000, // the ride
    // "Treats for Maya", the shop at the time travel portal (rules/shop.ts). Coins are the score.
    treat: { cost: 20, addMs: 5000 }, // a dog treat: the next ride lasts this much longer, for each one
    maxTreats: 4, // the most that can be held
    cheese: { cost: 100 }, // a wheel of cheese: wings for one ride, which ends with a flight to the next world
    // The flight scene (game/story/FlightScene.ts): taking off, crossing the sky and landing.
    flight: { takeoffMs: 2200, cruiseMs: 3200, landMs: 2400 },
    holdThiefAlert: true, // the 100 point alert waits for the ride to end, so it keeps its full time
    // The thief's call also waits until Maya has been reached: found and ridden, or walked past (rules/companion.ts).
    alertWaitsForMaya: true,
    passPx: 260, // walked past her: this far beyond her hiding place, along the route,
    passSlackPx: 260, // and, where the route climbs or drops, no further than this behind her height
    waitHint: {
      world: 'Woof! Maya is hiding up ahead. Follow her barks!',
      mansion: 'Woof! Maya is hiding in the attic. Listen for her barks!',
      ms: 6000,
    },
    paintEveryFrames: 2, // one of her pictures is painted every this many frames, until all are ready
    coinsPerEnemy: 10, // coins released by each enemy popped
    speedMultiplier: 1.15, // ASSUMPTION: ground speed only; a running jump carries a few pixels further, never shorter
    graceMs: 2000, // after the ride, nothing costs for this long (pit falls too)
    warnMs: 5000, // the countdown blinks for this long at the end
    blinkMs: 250,
    touchHalfWidth: 74, // this close (sideways) to her spot, so touching her cover, finds her
    touchReach: 36, // and this far above or below
    standHalfWidth: 62, // the ground her cover needs each side
    standHeight: 120, // and the room above it (her cover's height)
    hidden: true, // she waits behind a cover and is found by following her barking; false: in plain sight
    // Her barking while she waits. It is louder the nearer the hero is and comes from her side (stereo).
    bark: {
      firstMs: 700, // after arriving
      everyMs: 3000,
      jitterMs: 700, // each gap is this much longer or shorter, at random
      listenMs: 400, // out of earshot: how soon to see whether the hero has come into range
      rangePx: 1800, // silent beyond this
      nearPx: 140, // as loud as it gets from here in
      panPx: 420, // this far to one side, the bark is all in that ear
      minVolume: 0.2, // at the edge of earshot (a share of the effects volume)
      maxVolume: 1,
    },
    emergeMs: 380, // found: she leaps out from the cover to under the hero,
    emergeHopPx: 46, // this high
    hintPx: 170, // in plain sight only: the dog wags
    promptPx: 100, // the bubble at her cover shows this close (sideways),
    promptBelowPx: 100, // and from this far below, so a nook one jump up says so from the ground
    popFrontPx: 40, // she is longer than the hero: how far past the hero she pops, ahead
    popBackPx: 22, // and behind
    hopMs: 280, // after the ride: a hop out from under the hero,
    hopPx: 22, // this high,
    hopAsidePx: 72, // to land beside the hero, where her name shows
    wagMs: 500, // a wag,
    arfMs: 900, // "Arf!",
    trotMs: 1600, // then the dog trots away and fades
    trotSpeed: 150,
    // The tennis ball from the get-ready break: the ride's jump is this many times as high (rules/breaks.ts).
    ball: {
      jumpHeightTimes: 3,
      // With the ball the view may rise this far above the level's top, only as far as keeps Maya in sight.
      skyPx: 320,
      // Maya's ears and the rider stand this far above her paws. Inside a drop, where the view cannot rise,
      // the jump stops this far under its top.
      riderPx: 110,
      // The view rises a little further than that, so the HUD does not cover her at the top of a jump.
      clearHudPx: 55,
    },
  },

  // ----- The get-ready break before each thief race (rules/breaks.ts, game/scenes/BreakScene.ts). Times in ms. -----
  breaks: {
    safetyMs: 3_000, // ASSUMPTION: "Go slowly..." before the first move of every session
    moveMs: 13_000, // ASSUMPTION: how long a move is led, unless its own record says (data/breakMoves.ts)
    awayMs: { water: 30_000, bathroom: 45_000, air: 45_000 }, // ASSUMPTION: the shortest time away
    showMs: { water: 10_000, bathroom: 14_000, air: 25_000 }, // ASSUMPTION: the how-to pictures, then "See you soon!"
    breathMs: 5_000, // ASSUMPTION: one slow breath, in and out; five fit in showMs.air, then a count of 20 to look far
    guardMs: 600, // presses this soon after a new screen are ignored, so mashing keys chooses nothing
    // Hands off: while a session is timed, the clock runs only while the device is left alone (rules/handsOff.ts).
    handsOff: {
      enabled: true, // ASSUMPTION
      resumeAfterMs: 1500, // ASSUMPTION: the quiet needed after the last touch, press or movement
      mouseMovePx: 12, // ASSUMPTION: the mouse may stir this far without counting
    },
    // The grown-up check, the last step before the tennis ball.
    grownUp: {
      // [ASSUMPTION] The master switch. True: the Settings panel has a row "Grown-up check: on / off", on by
      // default and held to change. False: no row, and the break ends at the plain Done step.
      enabled: true,
      holdMs: 2000, // ASSUMPTION: how long "Yes", and that row, must be held
    },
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
    crackMs: 975, // from first step to breaking (30% longer than the first build's 750)
    brokenMs: 2600, // how long it stays broken
    easyCrackMultiplier: 1.5, // on crackMs in Easy mode: longer to get off a cracking piece
    returnMargin: 70, // the player must be this far away before it comes back
    height: 18,
    shakePx: 2.5,
    fallPx: 220,
    nearHintPx: 130,
  },

  trap: {
    warnMs: 1170, // warning before a trap turns on (30% longer than the first build's 900)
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
    openingBaseSpeed: 89, // rivals finish in about 117, 118 and 138 seconds (never under 105); a clean climb takes about 70
    // Each course may slow the thief further (RaceData.thiefPace): at their fastest they need half as long
    // again as a clean run (RaceData.cleanSeconds, about 28 to 40 seconds up the four-floor towers).
    // Easy mode (easySpeedMultiplier) slows the thief and rivals further; README.md lists both speeds' times.
    thiefBaseSpeed: 103,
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
    hopPaceSpeed: 126, // the bob's rhythm, whatever speed the racer runs at
    // A racer's jump is the hero's: same gravity, apex between a tap and a full held jump, never faster
    // across the ground than the hero runs (game/level/race/jumpArc.ts).
    jump: {
      paceX: 170, // how fast across a jump likes to go: shorter gaps get lower hops, longer ones a full leap
      clearPx: 20, // the apex is at least this far above the higher end
      slackPx: 4, // a landing may be this far above a full jump
      feetHalfWidth: 8, // for checking a racer's path: ground this close either side counts as under them
    },
    // Riding a moving platform, a swing or the thief's own cloud.
    ride: {
      insetPx: 16, // a rider stays this far in from the platform's ends
      reachPx: 72, // hop on or off when the landing is this close sideways
      levelPx: 14, // and no further than this above or below
      appearMs: 500, // the thief's own cloud puffs in
      setOffMs: 250, // and waits this long once they are aboard
    },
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

  // Touching a helper: some coins are dropped, never a life.
  bump: {
    coinCost: 10, // points taken, never below 0
    protectionMs: 2000, // no second bump (or hit) for this long
    hopSpeed: 150, // back away from the helper, pixels per second
    hopJumpSpeed: 260, // and a little way up
    holdMs: 260, // the pad is ignored while the hop plays out
    coinsShown: 6, // coins that pop out and fade (only a picture)
    coinFlyPx: 56,
    coinFadeMs: 650,
  },

  // Safe climbs: a long fall is caught and the hero floats back to the highest safe ledge reached.
  climb: {
    rescueFallPx: 255, // one and a half storeys below that ledge
    floatMs: 1000, // control pauses while the bubble floats up
    fadeMs: 400, // with reduced motion: half fading out, half fading in
    protectionMs: 1500,
    ledgeInset: 60, // comes back this far in from a ledge's ends where there is room
    floatArcPx: 40, // the bubble's path bows up by this much
    bubbleRadius: 34,
    railHeight: 44, // rails on a tower's outer edges; a jump (116 px) clears them
    railWidth: 12,
  },

  helper: {
    speed: 51, // 15% slower than the first build's 60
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

  // The waterslides after the opening race. Sizes are logical pixels. The ride lasts menu.rideMs.
  slides: {
    columnMaxWidth: 128, // each slide's share of the row; narrower on small windows
    columnGap: 8,
    trackHeight: 205, // from the top of a slide to its pool, on the choice screen
    trackWidth: 22, // how wide the chutes are there
    poolHeight: 54, // the pool, with room for the number and the question mark
    revealScale: 0.86, // the row shrinks a little to make room for the values and Continue
    ride: {
      // Wide enough to look big, narrow enough to be the same shape as on the choice screen.
      width: { chute: 300, spiral: 280, wave: 280, loop: 320, zigzag: 320, drop: 320, humps: 320, tunnel: 360 },
      trackHeight: 296,
      trackWidth: 56,
      poolHeight: 84,
      top: 156, // room for the rider's head under the heading
      heroScale: 1.5,
      splashMs: 380, // the end of the ride, bobbing in the pool
      reducedMotionMs: 1500, // the whole ride with reduced motion on: a fade from top to pool
    },
  },

  // Music and sound effects, all made in code. Levels are 0 to 1.
  audio: {
    musicVolume: 0.6,
    effectsVolume: 0.8,
    volumeStep: 0.2,
    storageKey: 'coin-chase-settings', // the device's settings (sound, motion, Easy mode), separate from the save slots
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

  // ----- The victory scene (phase 6). Its steps are data in game/story/victory.ts. -----
  victory: {
    stepMs: 4600, // each story step moves on by itself after this
    pressAfterMs: 450, // a key or tap moves on only after this, so one press never skips two steps
    buttonsAfterMs: 900, // the last two buttons wait this long, so mashing keys does not leave by accident
    coinFlightMs: 600, // coins flying from the thief to their owner
  },

  // The time travel portal in a world level.
  portal: {
    clueDistancePx: 300, // the hum starts this far from the portal
    humEveryMs: 1100,
    humQuietest: 0.15, // strength of the hum at the far edge, 1 is right beside it
    moteEveryMs: 2000, // a puff of violet and teal motes this often
    motesPerPuff: 9,
    moteGapMs: 110, // between motes of one puff
    moteMax: 20,
    moteLifeMs: 2800,
    moteRisePx: 130,
    moteSwayPx: 14,
    moteScale: 1.35, // big enough to notice from the path
    swirlDegPerSec: 80,
    asleepSwirlDegPerSec: 8,
    revealFarPx: 170, // the portal starts to show through the scenery
    revealNearPx: 70, // and is fully in view from here
    frontAlpha: 0.92,
    frontDepth: 8.6,
    successMs: 2600, // the happy message closes by itself
  },

  touch: {
    buttonSize: 68, // the pause button, at least 48
    margin: 18,
    opacity: 0.55,
    gap: 16,
    minCssPx: 50, // buttons grow on small screens so they never shrink below this
    pointers: 3, // extra pointers for multi-touch
    // Sizes are across, in game pixels, and never less than the CSS pixels beside them.
    padSize: 130, // the four-way pad under the left thumb
    padMinCssPx: 132,
    padReach: 1.8, // a finger that went down on the pad steers this far out, in pad radii
    padDeadZone: 0.22, // no direction this close to the middle, in pad radii
    padCardinalDeg: 54, // width of the slice for one straight direction; diagonals get the rest
    padCoveringAlpha: 0.45, // the pad fades while the hero is behind it
    padArmAt: 0.82, // where the middle of an arm's touch spot is, in pad radii
    jumpSize: 86, // the large lower right button
    jumpMinCssPx: 72,
    useSize: 72, // the hand button, above and left of jump
    useMinCssPx: 56,
    useAngleDeg: 48, // how steeply the two sit on their diagonal
    betweenCssPx: 12, // gap between the touch areas of those two
    // The race progress bar runs down the right edge to here. If the jump button has grown too tall
    // to sit under it (small screens), the right-hand buttons move in by rightInset instead.
    raceBarBottom: 434,
    rightInset: 96,
    keepHold: 1.6, // a finger may slide this far off a button, in radii, and still hold it
    useDimAlpha: 0.4, // the hand button with nothing to use
    usePulseMs: 900,
    // Side panels, like a handheld console: the picture sits in the middle and the controls beside it.
    panels: {
      enabled: true,
      margin: 12, // clear space around the controls inside a panel
      thumbAt: 0.8, // how far down the screen the pad and the pair sit: low, clear of a phone's notch or camera island at mid-height
      shellTop: 0x1b2940,
      shellFoot: 0x0f1826,
      rim: 0x46597a, // the thin line along the picture's edge
      rimWidth: 2,
    },
  },

  // The bubble that says what to press near anything that can be used (game/level/actionPrompts.ts).
  actionPrompts: {
    fontSize: 20,
    padX: 13,
    padY: 7,
    tail: 9, // the little point towards the item
    gap: 5, // between that point and the item
    margin: 10, // never closer to the screen's edges than this
    heroClearPx: 62, // over an item, the bubble stays this far above the ground so the hero shows
    riderHalfPx: 76, // riding Maya, the pair is this wide to each side
    depth: 40, // over the level and the dark, under the Mansion's arrow
    fadeInMs: 140,
    fadeOutMs: 110,
    bellReachPx: 90, // how far to the side of a set of bells their bubble shows
    walkInPx: 100, // how far to the side of a walk-in starter or a house door its bubble shows
    walkInBelowPx: 100, // and from this far below a starter up on a ledge
    doorPx: 96, // the top of a house's doorway, which its bubble stays above
  },

  hud: {
    toastMs: 2200,
    hintMs: 4500,
    hintMinMs: 1500, // a hint stays at least this long when another is waiting
    hintY: 92, // below the score, above where the player goes
    toastY: 152, // clear of a hint or the world name, shadows included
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

  // How the characters are painted (see game/art/characterPaint.ts). Alphas are 0 to 1, sizes design pixels.
  characters: {
    rimAlpha: 0.9, // light along the back edge
    rimWidth: 0.6,
    smallRimScale: 1.7, // a wider rim at game size, where a hairline would vanish
    bounceAlpha: 0.2, // light thrown up from the ground
    ambientAlpha: 0.16, // cool air over the feet
    outlineScale: 0.5, // outlines, compared with the style sheet's widths
    smallOutlineScale: 0.66, // the same at game size
    smallOversample: 3, // game-size pictures are painted this much larger, then reduced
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
    // Desert and countryside air (about 20 moving pictures at most in each).
    sandMoteCount: 14, // dust drifting in the evening light
    seedCount: 8, // dandelion seeds
    swallowCount: 4,
    butterflyCount: 3,
    cloudShadowCount: 2, // soft shadows sliding over the far fields
    sailSpin: 0.32, // windmill sails, radians per second
  },

  // Scenery of the Falling (sky) and Cube worlds: moving pictures and how the light changes.
  themes: {
    skyBirds: 5,
    skyWisps: 4, // thin clouds sliding past
    skyPetals: 9,
    skyDeepTop: 0xd88cc0, // in tall levels the view is tinted towards these on the way down
    skyDeepFoot: 0xa878d0,
    skyDeepPiece: 0xc49ad8, // the same for the islands behind the play layer
    skyIsleGap: 330, // tall levels: about this far between two islands, going down
    skyPieceDrift: 0.42, // tall levels: how much of the view's fall the islands behind show
    skyWispDrift: 0.7,
    balloonBobPx: 7,
    kiteSwayDeg: 4,
    waterPxPerSecond: 90,
    cubeBits: 7, // felt fluff in the air
    cubeBirds: 3,
  },

  // Scenery of the Ladder (rung) and Scary (spooky) worlds.
  newWorlds: {
    rungBirds: 5,
    rungBits: 7, // scraps of cloth on the breeze
    rungDrift: 0.42, // tall levels: how much of the view's climb the stacks of houses behind show
    rungStackGap: 420, // tall levels: about this far between two stacks
    rungLowest: 0.4, // how high a stack reaches, as a share of the climb
    rungHighest: 0.95,
    rungSink: 0.2, // tall levels: the near streets sink by this share of the climb, and roofs show behind them
    rungSinkMax: 170,
    rungPostMax: 300, // a ledge higher than this above the next one is held by braces, not posts
    spookyBats: 5,
    spookyFireflies: 12,
    spookyMists: 4, // slow banks of mist
  },

  /** The look of the Mansion's rooms (World 8). */
  manorArt: {
    pendulumDeg: 9,
    flickerAlpha: 0.74, // how far a flame fades between flickers
    motes: 9, // dust in the lamplight
    birds: 4,
  },

  // World 3, the Normal world.
  normal: {
    hens: {
      flocks: [{ x: 540, y: 420 }, { x: 2720, y: 420 }, { x: 10520, y: 420 }],
      scarePx: 110, // how close before they scatter
      calmPx: 260, // how far before they wander back
      scurryPx: 60,
    },
  },

  // World 4, the Falling world: gliding and scrolling drops. Speeds are pixels per second.
  falling: {
    glideSpeed: 110, // the fastest a gliding hero falls
    scrollSpeed: 70, // how fast the view goes down a drop when the hero does not fall faster
    reducedMotionSpeedFactor: 0.65, // of scrollSpeed, with reduced motion on
    easySpeedFactor: 0.8, // of scrollSpeed, in Easy mode: longer at the top edge (both factors can apply)
    followFeetAt: 0.55, // in a drop, the view catches up once the feet are this far down it
    bottomMargin: 80, // the feet never come closer than this to the bottom of the view
    minDropHeight: 360,
    enterPx: 8, // this far below the top of a drop, the scrolling starts
    rearmPx: 150, // a jump on the landing ledge never starts it again (more than a jump's height)
    topEdgePx: 30, // the top edge catches a head this close to the top of the view
    topEdgeWarnPx: 120, // the warning starts this far below that
    topEdgeCostsLife: false,
    pushSpeed: 320, // the puff of wind
    pushThroughMs: 200, // one-way platforms let the pushed hero through for this long
    pushNoGlideMs: 450,
    respawnHeadroomPx: 60, // "still in view": the head is this far below the top edge's reach
    glideSoundMs: 500, // the opening sound plays no more often than this
    warnSoundMs: 1600,
    hintNearPx: 150, // the glide hint shows this close to the first drop
    hintFallMs: 250, // or after falling this long in a level that allows gliding
  },

  // World 5, the Cube world: turning rooms. Times are milliseconds, sizes pixels.
  cube: {
    cell: 52, // one cube; a room 9 cubes across is 468 px, inside the 540 px view
    minHeadroom: 6, // a cell is at least this much taller than the hero
    turnMs: 700, // the spin
    fadeMs: 360, // with reduced motion: half fading out, half fading in
    cooldownMs: 500, // before a switch works again after a turn
    switchReachX: 40, // hero's middle to the switch's middle
    switchReachY: 60, // hero's feet to the bottom of the switch's cell
    spinShrink: 0.28, // the room draws this much smaller half way round, so its corners stay in view
    spinCrossFade: 0.6, // the part of the turn over which the light moves back to the top
    cameraPerSecond: 6, // how quickly the view settles on a room
    focusMargin: 6, // this far inside the walls counts as in the room (and this far out, as gone)
    prickleReach: 2, // prickles touch from this far away
    lidPx: 400, // nothing gets out through the top of a room
    sillPx: 12, // thickness of the cover over a gap in a room's floor
  },

  // World 7, the Scary world: the dark. Sizes are pixels, times milliseconds, alphas 0 to 1.
  dark: {
    darkness: 0.72, // how much the world is dimmed; the HUD never is
    maxDarkness: 0.8, // no level may go darker: dim, never black
    colour: 0x1c1660, // blue-violet, not grey
    resolution: 4, // the dark is painted this many times smaller than the view, then stretched (cheap and soft)
    core: 0.55, // of a light's radius: fully clear inside this, fading to dark at the edge
    readableDarkness: 0.4, // dimmed less than this is "clearly visible" (used to check warning distances)
    minNoticeS: 0.6, // at full run speed, the hero's light must show what is ahead at least this long before it
    heroRadius: 190, // the circle of light around the hero
    followPerSecond: 18, // how quickly the circle follows
    leadPx: 26, // the circle sits this far ahead of the hero, the way they face
    snapPx: 240, // a jump further than this (a new start, a respawn) moves the light at once
    radiusPerSecond: 6, // how quickly the circle grows with the big lantern
    lightRadius: 140, // a fixed light without its own radius
    warmth: 0.6, // of a fixed light without its own: 0 plain, 1 orange lamplight
    lanternRadius: 165, // a lit lantern's light: ghosts stay faded inside it
    lanternHeight: 58, // the flame, above the ground the post stands on
    lanternReachX: 60, // walking this close lights a lantern
    lanternReachY: 110,
    lanternGrowMs: 700,
    unlitRadius: 52, // a faint glimmer, so an unlit lantern can be found
    coinRadius: 34, // coins show the way
    coinGlowAlpha: 0.34,
    stashRadius: 100,
    doorRadius: 90,
    signRadius: 100,
    portalRadius: 100,
    secretRadius: 76,
    hazardRadius: 52, // spikes are always visible
    edgeRadius: 46, // so are the two sides of every gap
    trapRadius: 46, // a resting trap
    trapWarnRadius: 100, // a warning or working trap shows wherever it is
    helperRadius: 64,
    pieceRadius: 56, // levers, moving, swinging and cracking platforms, ladder tops
    racerRadius: 100, // the thief and the rivals carry lanterns
    glowAlpha: 0.24, // the warm colour laid over lamplight
    peekDarkness: 0.4, // the fly-over lifts the dark
    peekRadius: 400, // and lights what the camera looks at
    fadePerSecond: 2.5, // how quickly the dark comes back after the fly-over
    flickerPx: 4, // lantern flames waver this much
    flickerAlpha: 0.035,
    hintGapMs: 3200, // between two hints about the dark
    hintNearPx: 170, // how close before the lantern hint
  },

  // World 7: ghosts. Only a solid, glowing ghost can bump, and that costs coins (CONFIG.bump), never a life.
  ghosts: {
    tellMs: 1400, // shimmer and silly sound before a ghost turns solid; never under 1200
    minTellMs: 1200,
    easyTellMultiplier: 1.5, // on tellMs in Easy mode
    hiddenMs: 2200, // faded and harmless, before the tell (default)
    visibleMs: 2400, // solid (default)
    fadeMs: 600, // fading out, already harmless
    releaseMs: 600, // after leaving a lantern's light: this long faded, then a whole tell
    speed: 32, // px per second, slower than the helpers
    maxPatrolPx: 240, // a ghost's path is short
    width: 34, // hit box of a solid ghost
    height: 40,
    lift: 6, // the box floats this far above the ground
    reachMargin: 10, // validation keeps paths this much further from a respawn point
    fadedAlpha: 0.22,
    bobPx: 4,
    bobMs: 2600,
    swayDeg: 4,
    lightRadius: 66, // a solid ghost glows this far
    hintNearPx: 260,
    soundMarginPx: 60, // the tell is heard when the ghost is this close to the view
  },

  // World 6, the Ladder world: moving ladders and easy ladders. Sizes are pixels, times milliseconds.
  ladders: {
    // Sliding ladders.
    travelMs: 2800, // one way, unless the ladder says
    pauseMs: 2200, // rest at each stop
    minPauseMs: 1500, // no level may give less time to get on or off
    stopReachPx: 32, // the ledge at a stop starts at most this far to the side of the ladder
    // Rolling ladders.
    outMs: 5500, // ready to climb
    warnMs: 1800, // wobbling, its foot curling up, before it goes
    minWarnMs: 1200, // no level may warn for less
    awayMs: 2600, // rolled up
    rollMs: 450, // the rolling and unrolling itself, part of awayMs
    whenOccupied: 'wait' as 'wait' | 'drop', // with the hero on it: wait for them, or roll up and drop them
    wobblePx: 3,
    soundPx: 600, // the warning and the rattle are heard this close
    easyWarnMultiplier: 1.5, // on every rolling ladder's warning in Easy mode
    hintPx: 190, // how close before the first-meeting hint
    topWidth: 36, // the top of a moving ladder can be stood on, this wide
    // Easy ladders (only in levels with easyLadders).
    stepOffHoldMs: 220, // sideways must be held this long to let go where there is no ledge (a jump hops meanwhile)
    stepSnapPx: 22, // a ledge this near the feet, up or down, can be stepped on to straight from a ladder
    stepReachPx: 30, // and starting at most this far to the side
    downGrabPx: 34, // pressing Down on a ledge takes a ladder below from this far (usually 20)
    airGrabPx: 28, // grabbing in mid-air (usually 20)
    hopGrabPx: 30, // after jumping off a ladder, the next one is caught from this far
    hopOverPx: 48, // and from this far above its top, since a hop rises high
  },

  // World 2, the Desert: quicksand and sandstorms. Speeds are pixels per second.
  desert: {
    quicksand: {
      speedMultiplier: 0.45, // walking in the sand (about 100 px/s)
      jumpMultiplier: 0.65, // jump speed from the sand: about 49 px high instead of 116
      sinkMs: 3700, // standing still, from the surface to the bottom
      easySinkMultiplier: 1.5, // on sinkMs in Easy mode: slower sinking
      depth: 40, // default depth; the player is 44 tall
      climbPxPerSecond: 90, // rising while pushing against the pit's edge
      edgeReachPx: 6, // how close to the edge counts as pushing against it
      minJumpClearPx: 6, // a jump from the bottom must rise at least this far above the surface
    },
    storm: {
      groundPush: 140, // holding against it still gains 90 px/s
      airPush: 195, // holding against it in the air still gains 35 px/s
      maxStrength: 1.15, // keeps airPush below the run speed
      shelterPx: 70, // how close behind a block counts as hiding
      idleMs: 3500,
      warnMs: 1800,
      warnMultiplier: 1.3, // on every storm's warning, its level's own number included
      minWarnMs: 1500,
      easyWarnMultiplier: 1.4,
      // With reduced motion on: every how many streaks is shown, how fast they drift and how strong they are.
      calmDust: { everyWarn: 6, everyOn: 3, speedWarn: 60, speedOn: 200, alpha: 0.7 },
      activeMs: 3000,
      rampMs: 300, // the push builds up over this long
      gustEveryMs: 1100, // the wind sound repeats while it blows
      streaks: 18, // dust sprites, shared by all storms
    },
  },

  /**
   * What can be told apart at a glance: far away, only for show, and part of the game (game/art/tiers.ts).
   * What is not part of the game is painted again between two colours of its world: `deep` for black and `light`
   * for white. `light` is a middle tone in every world, so the light lip of a ledge shows in front of it.
   * The play layer has no budget: it is the strongest thing in the picture.
   */
  clarity: {
    /** `saturation`: how much of its own colour a tier keeps. `own`: how much of the first picture shows through. */
    tiers: {
      backdrop: { saturation: 0.74, own: 0 }, // sky, hills, landmarks
      wall: { saturation: 0.5, own: 0 }, // the building behind a race
      soft: { saturation: 0.75, own: 0.25 }, // plants and things in the play plane that are only for show
      hidden: { saturation: 0.7, own: 0.7 }, // things to search for: they step back with what is round them
    },
    skyOwn: 0.85, // the top of the sky keeps this much of its first picture, so there is still a sun
    /** For each world: its two colours, and the veil in front of its backdrop (0 to 1). */
    worlds: {
      meadow: { deep: 0x26484b, light: 0x749787, veil: 0.12 },
      town: { deep: 0x372b52, light: 0xac7b92, veil: 0.12 },
      ice: { deep: 0x191f3f, light: 0x7790b1, veil: 0.1 },
      desert: { deep: 0x45354d, light: 0xa38477, veil: 0.1 },
      countryside: { deep: 0x355068, light: 0x7993ab, veil: 0.1 },
      sky: { deep: 0x4e4269, light: 0xa98589, veil: 0.1 },
      cube: { deep: 0x414e6c, light: 0x7e90a1, veil: 0.12 },
      rung: { deep: 0x305060, light: 0x6c949c, veil: 0.14 },
      spooky: { deep: 0x211e3d, light: 0x7e75a2, veil: 0.08 },
      manorLobby: { deep: 0x222740, light: 0x7c85a9, veil: 0.1 },
      manorClock: { deep: 0x1e3239, light: 0x6e9096, veil: 0.1 },
      manorAttic: { deep: 0x32272d, light: 0x998277, veil: 0.1 },
      manorBasement: { deep: 0x1e2c2e, light: 0x6f8c80, veil: 0.1 },
      manorKitchen: { deep: 0x45333e, light: 0xa48880, veil: 0.1 },
      manorBallroom: { deep: 0x2e213e, light: 0x99799c, veil: 0.1 },
      manorOutside: { deep: 0x242545, light: 0x787fa6, veil: 0.1 },
    },
    veilTop: 0.7, // times the veil at the top of a backdrop picture,
    veilFoot: 1.6, // and at its foot
    /** The one sign of "you can stand here": a light lip on the top edge, a dark line and a shadow below. Pixels. */
    lip: { thick: 5, line: 2, lineAlpha: 0.62, turn: 13, shadow: 13, shadowAlpha: 0.5 },
    rim: { width: 1.6, usable: 2, alpha: 0.92 }, // the light line round everyone who moves, and round what can be used
    gapShade: 0x9c9cb4, // the drop inside a gap is this much darker (white is not at all)
    /** The leaves and drifts in front, at the corners of the view: darker, and lower so they cover less ground. */
    fringe: { shade: 0x8c90a8, sink: 14 },
  },
} as const;

export type Config = typeof CONFIG;
