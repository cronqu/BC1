/**
 * The hero's pose loops for the get-ready break, as numbers. No Phaser here, so tests can read it;
 * breakHero.ts draws them. Positions are in the hero's design pixels from between the feet: x to the right
 * (the way the hero faces), y upwards being negative. Every loop is slow and small.
 */

/** Elbow x, elbow y, hand x, hand y. */
export type Arm = readonly [number, number, number, number];

/** How a hand is held: the pictures in handArt.ts. */
export type Hand = 'rest' | 'open' | 'fist' | 'thumb' | 'flat' | 'grip';

/** Where the arms are drawn: behind the body, over the tunic but behind the head, or in front of the face. */
export type ArmLayer = 'behind' | 'middle' | 'front';

/** The big picture of two hands beside the hero, for moves too small to see on them. */
export interface HandsPose {
  /** 0 a fist, 1 fingers spread wide. */
  spread: number;
  /** Turn of both wrists, in radians. */
  spin: number;
  /** The finger the thumb touches (0 first to 3 little), or -1. */
  tap: number;
  /** Sideways shake, -1 to 1. */
  shake: number;
}

export interface Pose {
  armL: Arm;
  armR: Arm;
  handL: Hand;
  handR: Hand;
  /** The right hand's own turn in degrees, 0 with its fingers up; null follows the forearm. */
  turnR: number | null;
  layerL: ArmLayer;
  layerR: ArmLayer;
  /** Both shoulders moved this far. */
  shoulderX: number;
  shoulderY: number;
  /** Head turned about the neck (degrees, positive to the right) and slid (negative: chin back). */
  headTilt: number;
  headX: number;
  /** The whole upper body leaning, degrees. */
  lean: number;
  /** Width of the chest, 1 as usual. */
  chest: number;
  /** Where the eyes look, -1 to 1 each way. */
  eyeX: number;
  eyeY: number;
  closed: boolean;
  /** Closed eyes gently squeezed, with little creases. */
  squeeze: boolean;
  /** How far each foot is lifted. */
  liftL: number;
  liftR: number;
  hands: HandsPose | null;
  /** 0 to 1: how far the bottle is at the mouth; null without one. */
  bottle: number | null;
  /** The way the body is going, for a cartoon arrow beside a move too small to see: a roll of the shoulders or the chin going back. */
  arrow: 'roll' | 'back' | null;
}

const DOWN_L: Arm = [-13, -17, -12, -10];
const DOWN_R: Arm = [14, -17, 13, -10];

export const restPose = (): Pose => ({
  armL: DOWN_L, armR: DOWN_R, handL: 'rest', handR: 'rest', turnR: null, layerL: 'middle', layerR: 'middle', shoulderX: 0, shoulderY: 0, headTilt: 0, headX: 0, lean: 0, chest: 1,
  eyeX: 0, eyeY: 0, closed: false, squeeze: false, liftL: 0, liftR: 0, hands: null, bottle: null, arrow: null,
});

const TURN = Math.PI * 2;
const smooth = (k: number): number => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};
/** 0 rising to 1 from `a` to `b`, holding, falling back from `c` to `d`; `p` is the place in the loop, 0 to 1. */
const hold = (p: number, a: number, b: number, c: number, d: number): number => smooth((p - a) / (b - a)) * (1 - smooth((p - c) / (d - c)));
const loop = (t: number, ms: number): number => (t % ms) / ms;
const mix = (a: Arm, b: Arm, k: number): Arm => [0, 1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * k) as unknown as Arm;
/** From `a` to `b` by way of `m` at half way, on a curve: an arm swings out to the side rather than folding through itself. */
const swing = (a: Arm, m: Arm, b: Arm, k: number): Arm =>
  [0, 1, 2, 3].map((i) => (1 - k) * (1 - 2 * k) * a[i] + 4 * k * (1 - k) * m[i] + k * (2 * k - 1) * b[i]) as unknown as Arm;
const moved = (a: Arm, x: number, y: number): Arm => [a[0] + x, a[1] + y, a[2] + x, a[3] + y];

const hands = (over: Partial<HandsPose>): HandsPose => ({ spread: 1, spin: 0, tap: -1, shake: 0, ...over });
/** Arms held out a little in front, for the hand moves. */
const AHEAD_L: Arm = [-16, -19, -19, -27];
const AHEAD_R: Arm = [17, -19, 20, -27];

type PoseAt = (t: number, lengthMs: number) => Partial<Pose>;

const POSES: Record<string, PoseAt> = {
  farLook: (t) => ({
    armR: [23, -30, 16.5, -42.5], handR: 'flat', turnR: -82, layerR: 'front', // a flat hand over the eyes, like a cap's peak
    eyeX: 0.9, eyeY: -0.35, headX: Math.sin(loop(t, 6000) * TURN) * 0.4,
  }),
  // Close, squeeze gently, open: four slow rounds.
  squeezeBlinks: (t, length) => {
    const p = loop(t, length / 4);
    return { closed: p > 0.3 && p < 0.8, squeeze: p > 0.45 && p < 0.7 };
  },
  nearFar: (t) => {
    const far = hold(loop(t, 5000), 0.4, 0.5, 0.9, 1);
    // A thumbs-up at the height of the eyes, clear of the face so that both eyes show.
    return { armR: [16.5, -18.5, 25, -29.5], handR: 'thumb', turnR: 0, layerR: 'front', eyeX: 1 - far * 1.1, eyeY: 0.15 - far * 0.75 };
  },
  shoulderRolls: (t) => {
    const a = loop(t, 3600) * TURN;
    const x = -Math.sin(a) * 2.6; // up, back, down, forward: a backward roll
    const y = -Math.cos(a) * 2.6;
    return { shoulderX: x, shoulderY: y, armL: moved(DOWN_L, x, y), armR: moved(DOWN_R, x, y), arrow: 'roll' };
  },
  // Exactly two shrugs, each held about four of the move's thirteen seconds, then let go.
  shrugDrop: (t, length) => {
    const up = hold(loop(Math.min(t, length - 1), length / 2), 0.08, 0.2, 0.82, 0.9) * -5.5;
    return { shoulderY: up, armL: moved(DOWN_L, 0, up), armR: moved(DOWN_R, 0, up) };
  },
  earShoulder: (t) => {
    const p = loop(t, 7000);
    return { headTilt: 15 * (hold(p, 0.02, 0.18, 0.34, 0.48) - hold(p, 0.52, 0.68, 0.84, 0.98)) };
  },
  // The chin straight back (the head slides, never tips), held about five seconds, twice.
  turtle: (t, length) => {
    const back = hold(loop(Math.min(t, length - 1), length / 2), 0.02, 0.13, 0.9, 0.99);
    return { headX: -4.5 * back, arrow: back > 0.05 ? 'back' : null };
  },
  wristCircles: (t, length) => {
    const way = t < length / 2 ? 1 : -1;
    const a = (t / 2200) * TURN * way;
    return {
      armL: [AHEAD_L[0], AHEAD_L[1], AHEAD_L[2] + Math.cos(a) * 2, AHEAD_L[3] + Math.sin(a) * 2],
      armR: [AHEAD_R[0], AHEAD_R[1], AHEAD_R[2] + Math.cos(a) * 2, AHEAD_R[3] + Math.sin(a) * 2],
      handL: 'open', handR: 'open', hands: hands({ spin: a }),
    };
  },
  starHands: (t) => {
    const spread = hold(loop(t, 3200), 0.1, 0.3, 0.7, 0.9);
    const hand: Hand = spread > 0.5 ? 'open' : 'fist';
    return { armL: AHEAD_L, armR: AHEAD_R, handL: hand, handR: hand, hands: hands({ spread }) };
  },
  thumbTaps: (t) => ({ armL: AHEAD_L, armR: AHEAD_R, handL: 'open', handR: 'open', hands: hands({ tap: Math.floor(t / 850) % 4 }) }),
  shakeOut: (t) => {
    const s = Math.sin((t / 420) * TURN);
    return { armL: moved(AHEAD_L, 0, 5 + s), armR: moved(AHEAD_R, 0, 5 - s), handL: 'open', handR: 'open', hands: hands({ spread: 0.7, shake: s }) };
  },
  reachSky: (t) => {
    const k = hold(loop(t, 6400), 0.05, 0.35, 0.65, 0.95);
    // The arms go out and up round the sides of the head.
    const hand: Hand = k > 0.3 ? 'open' : 'rest';
    return {
      armL: swing(DOWN_L, [-20, -26, -27, -33], [-18, -38, -15.5, -56.5], k),
      armR: swing(DOWN_R, [21, -26, 28, -33], [19, -38, 16.5, -56.5], k),
      handL: hand, handR: hand, eyeY: -0.3 * k,
    };
  },
  // One hold of about eight seconds: shoulders gently back and down, the chest left as it is.
  openWings: (t, length) => {
    const k = hold(Math.min(1, t / length), 0.09, 0.19, 0.79, 0.89);
    return { layerL: 'behind', layerR: 'behind', armL: [-17.5 - 3 * k, -17.5 + k, -6, -15], armR: [18.5 + 3 * k, -17.5 + k, 7, -15], shoulderY: 1.5 * k };
  },
  march: (t) => {
    const s = Math.sin((t / 1800) * TURN);
    return {
      liftL: Math.max(0, s) * 7, liftR: Math.max(0, -s) * 7,
      armL: [-14 + s * 2, -18, -13 + s * 6, -13 - Math.max(0, -s) * 7],
      armR: [15 - s * 2, -18, 14 - s * 6, -13 - Math.max(0, s) * 7],
      handL: 'fist', handR: 'fist',
    };
  },
  sideBend: (t) => {
    const p = loop(t, 8000);
    const left = hold(p, 0.02, 0.2, 0.34, 0.48);
    const right = hold(p, 0.52, 0.7, 0.84, 0.98);
    return {
      lean: (right - left) * 13,
      armL: swing(DOWN_L, [-20, -28, -25, -38], [-17, -48, 0, -61], right), // the left arm goes over while leaning right
      armR: swing(DOWN_R, [21, -28, 26, -38], [18, -48, 1, -61], left),
      handL: right > 0.3 ? 'open' : 'rest', handR: left > 0.3 ? 'open' : 'rest',
    };
  },

  // What to do away from the screen.
  drink: (t) => {
    const k = hold(loop(t, 3600), 0.1, 0.3, 0.75, 0.92);
    return { armR: mix([17, -19, 19, -24], [21, -23, 17.5, -31], k), handR: 'grip', layerR: 'front', bottle: k, closed: k > 0.9 };
  },
  wave: (t) => {
    const s = Math.sin((t / 900) * TURN);
    return { armR: [21, -33, 22 + s * 5, -48], handR: 'open' };
  },
  wash: (t) => {
    const s = Math.sin((t / 700) * TURN) * 2.2;
    return { armL: [-12, -17, 2 + s, -19], armR: [17, -18, 8 - s, -19], layerL: 'front', layerR: 'front', eyeY: 0.8 };
  },
  breathe: (t, length) => {
    const k = breathAt(t, length);
    return { chest: 1 + 0.12 * k, shoulderY: -2.4 * k, armL: moved(DOWN_L, -2 * k, -k), armR: moved(DOWN_R, 2 * k, -k), eyeX: 0.8, eyeY: -0.3 };
  },
  // The break's own moments, not moves.
  cheer: () => ({ armL: [-18, -39, -15, -58], armR: [19, -39, 16, -58], handL: 'open', handR: 'open' }),
  ball: (t) => ({ armR: [22, -28, 25, -39 - Math.sin((t / 1600) * TURN) * 1.5], handR: 'open', eyeX: 0.8, eyeY: -0.4 }),
  /** The still picture on the Move button: arms up and one knee lifted. */
  moveIcon: () => ({ armL: [-20, -30, -19, -45], armR: [21, -30, 20, -45], handL: 'open', handR: 'open', liftR: 7 }),
};

/** How full the breath is, 0 to 1; `length` is one breath in and out. */
export const breathAt = (t: number, length: number): number => (1 - Math.cos((t / length) * TURN)) / 2;

export const hasPose = (name: string): boolean => name in POSES;

/** The pose at `t` ms. `lengthMs` is how long the move lasts (for those with two halves), or one breath. */
export function poseAt(name: string, t: number, lengthMs: number): Pose {
  return { ...restPose(), ...POSES[name]?.(Math.max(0, t), lengthMs) };
}

/**
 * Reduced motion: no travel between positions. Each loop is shown only at the ends of its movements, changing
 * by a cut, at about the times the moving hero reaches them, so every move can still be followed. These give
 * the moment of the loop to draw for the moment `t`. A loop not listed rests at its start; one that only
 * changes by cuts anyway (the blinks, the thumb taps) is listed as it is.
 */
const between = (p: number, from: number, to: number): boolean => p > from && p < to;
/** Takes turns every `ms`: 0, 1, 0... */
const turn = (t: number, ms: number): number => Math.floor(t / ms) % 2;
/** A loop of `ms` that goes out and comes back once: its far end at `far`, its start at 0. */
const outAndBack = (t: number, ms: number, from: number, to: number): number => (between(loop(t, ms), from, to) ? ms / 2 : 0);
/** Two sides in one loop of `ms`: the first side, the middle and the second side. */
const bothSides = (t: number, ms: number, first: number, second: number): number => {
  const p = loop(t, ms);
  return between(p, 0.1, 0.41) ? first * ms : between(p, 0.6, 0.91) ? second * ms : 0;
};

const STILL: Record<string, (t: number, lengthMs: number) => number> = {
  squeezeBlinks: (t) => t,
  thumbTaps: (t) => t,
  nearFar: (t) => (between(loop(t, 5000), 0.45, 0.95) ? 3500 : 1000),
  shoulderRolls: (t) => Math.floor(t / 900) * 900,
  shrugDrop: (t, length) => outAndBack(Math.min(t, length - 1), length / 2, 0.14, 0.86),
  turtle: (t, length) => outAndBack(Math.min(t, length - 1), length / 2, 0.075, 0.945),
  earShoulder: (t) => bothSides(t, 7000, 0.26, 0.76),
  wristCircles: (t) => Math.floor(t / 550) * 550,
  starHands: (t) => outAndBack(t, 3200, 0.2, 0.8),
  shakeOut: (t) => (turn(t, 800) ? 315 : 105),
  reachSky: (t) => outAndBack(t, 6400, 0.2, 0.8),
  openWings: (t, length) => (between(t / length, 0.14, 0.84) ? length / 2 : 0),
  march: (t) => (turn(t, 900) ? 1350 : 450),
  sideBend: (t) => bothSides(t, 8000, 0.27, 0.77),
  drink: (t) => outAndBack(t, 3600, 0.2, 0.84),
  wave: () => 225,
};

/** The pose to draw at `t` ms with reduced motion on. */
export function stillPoseAt(name: string, t: number, lengthMs: number): Pose {
  return poseAt(name, STILL[name]?.(Math.max(0, t), lengthMs) ?? 0, lengthMs);
}
