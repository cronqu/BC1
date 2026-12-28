/**
 * The hero's pose loops for the get-ready break, as numbers. No Phaser here, so tests can read it;
 * breakHero.ts draws them. Positions are in the hero's design pixels from between the feet: x to the right
 * (the way the hero faces), y upwards being negative. Every loop is slow and small.
 */

/** Elbow x, elbow y, hand x, hand y. */
export type Arm = readonly [number, number, number, number];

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
  /** Hands go behind the body. */
  armsBehind: boolean;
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
  thumbUp: boolean;
}

const DOWN_L: Arm = [-13, -17, -12, -10];
const DOWN_R: Arm = [14, -17, 13, -10];

export const restPose = (): Pose => ({
  armL: DOWN_L, armR: DOWN_R, armsBehind: false, shoulderX: 0, shoulderY: 0, headTilt: 0, headX: 0, lean: 0, chest: 1,
  eyeX: 0, eyeY: 0, closed: false, squeeze: false, liftL: 0, liftR: 0, hands: null, bottle: null, thumbUp: false,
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
const moved = (a: Arm, x: number, y: number): Arm => [a[0] + x, a[1] + y, a[2] + x, a[3] + y];

const hands = (over: Partial<HandsPose>): HandsPose => ({ spread: 1, spin: 0, tap: -1, shake: 0, ...over });
/** Arms held out a little in front, for the hand moves. */
const AHEAD_L: Arm = [-16, -19, -19, -27];
const AHEAD_R: Arm = [17, -19, 20, -27];

type PoseAt = (t: number, lengthMs: number) => Partial<Pose>;

const POSES: Record<string, PoseAt> = {
  farLook: (t) => ({
    armR: [21, -31, 13, -44], // a hand shading the eyes
    eyeX: 0.9, eyeY: -0.35, headX: Math.sin(loop(t, 6000) * TURN) * 0.4,
  }),
  // Close, squeeze gently, open: four slow rounds.
  squeezeBlinks: (t, length) => {
    const p = loop(t, length / 4);
    return { closed: p > 0.3 && p < 0.8, squeeze: p > 0.45 && p < 0.7 };
  },
  nearFar: (t) => {
    const far = hold(loop(t, 5000), 0.4, 0.5, 0.9, 1);
    return { armR: [20, -26, 25, -36], thumbUp: true, eyeX: 1 - far * 1.1, eyeY: 0.15 - far * 0.75 };
  },
  shoulderRolls: (t) => {
    const a = loop(t, 3600) * TURN;
    const x = -Math.sin(a) * 2.6; // up, back, down, forward: a backward roll
    const y = -Math.cos(a) * 2.6;
    return { shoulderX: x, shoulderY: y, armL: moved(DOWN_L, x, y), armR: moved(DOWN_R, x, y) };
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
  turtle: (t, length) => ({ headX: -4.5 * hold(loop(Math.min(t, length - 1), length / 2), 0.02, 0.13, 0.9, 0.99) }),
  wristCircles: (t, length) => {
    const way = t < length / 2 ? 1 : -1;
    const a = (t / 2200) * TURN * way;
    return {
      armL: [AHEAD_L[0], AHEAD_L[1], AHEAD_L[2] + Math.cos(a) * 2, AHEAD_L[3] + Math.sin(a) * 2],
      armR: [AHEAD_R[0], AHEAD_R[1], AHEAD_R[2] + Math.cos(a) * 2, AHEAD_R[3] + Math.sin(a) * 2],
      hands: hands({ spin: a }),
    };
  },
  starHands: (t) => ({ armL: AHEAD_L, armR: AHEAD_R, hands: hands({ spread: hold(loop(t, 3200), 0.1, 0.3, 0.7, 0.9) }) }),
  thumbTaps: (t) => ({ armL: AHEAD_L, armR: AHEAD_R, hands: hands({ tap: Math.floor(t / 850) % 4 }) }),
  shakeOut: (t) => {
    const s = Math.sin((t / 420) * TURN);
    return { armL: moved(AHEAD_L, 0, 5 + s), armR: moved(AHEAD_R, 0, 5 - s), hands: hands({ spread: 0.7, shake: s }) };
  },
  reachSky: (t) => {
    const k = hold(loop(t, 6400), 0.05, 0.35, 0.65, 0.95);
    // The arms go out and up round the sides of the head.
    const out = Math.sin(k * Math.PI);
    const l = mix(DOWN_L, [-18, -41, -15, -63], k);
    const r = mix(DOWN_R, [19, -41, 16, -63], k);
    return { armL: moved(l, -7 * out, 0), armR: moved(r, 7 * out, 0), eyeY: -0.3 * k };
  },
  // One hold of about eight seconds: shoulders gently back and down, the chest left as it is.
  openWings: (t, length) => {
    const k = hold(Math.min(1, t / length), 0.09, 0.19, 0.79, 0.89);
    return { armsBehind: true, armL: [-18 - 3 * k, -23 + 1.5 * k, -7, -15], armR: [19 + 3 * k, -23 + 1.5 * k, 8, -15], shoulderY: 1.5 * k };
  },
  march: (t) => {
    const s = Math.sin((t / 1800) * TURN);
    return {
      liftL: Math.max(0, s) * 7, liftR: Math.max(0, -s) * 7,
      armL: [-14 + s * 2, -18, -13 + s * 6, -13 - Math.max(0, -s) * 7],
      armR: [15 - s * 2, -18, 14 - s * 6, -13 - Math.max(0, s) * 7],
    };
  },
  sideBend: (t) => {
    const p = loop(t, 8000);
    const left = hold(p, 0.02, 0.2, 0.34, 0.48);
    const right = hold(p, 0.52, 0.7, 0.84, 0.98);
    return {
      lean: (right - left) * 13,
      armL: mix(DOWN_L, [-17, -48, 0, -61], right), // the left arm goes over while leaning right
      armR: mix(DOWN_R, [18, -48, 1, -61], left),
    };
  },

  // What to do away from the screen.
  drink: (t) => {
    const k = hold(loop(t, 3600), 0.1, 0.3, 0.75, 0.92);
    return { armR: mix([17, -19, 19, -24], [20, -25, 16, -30], k), bottle: k, closed: k > 0.9 };
  },
  wave: (t) => {
    const s = Math.sin((t / 900) * TURN);
    return { armR: [21, -33, 22 + s * 5, -50] };
  },
  wash: (t) => {
    const s = Math.sin((t / 700) * TURN) * 2.2;
    return { armL: [-12, -17, 2 + s, -19], armR: [17, -18, 8 - s, -19], eyeY: 0.8 };
  },
  breathe: (t, length) => {
    const k = breathAt(t, length);
    return { chest: 1 + 0.12 * k, shoulderY: -2.4 * k, armL: moved(DOWN_L, -2 * k, -k), armR: moved(DOWN_R, 2 * k, -k), eyeX: 0.8, eyeY: -0.3 };
  },
  // The break's own moments, not moves.
  cheer: () => ({ armL: [-18, -41, -15, -63], armR: [19, -41, 16, -63] }),
  ball: (t) => ({ armR: [22, -28, 23, -40 - Math.sin((t / 1600) * TURN) * 1.5] }),
};

/** How full the breath is, 0 to 1; `length` is one breath in and out. */
export const breathAt = (t: number, length: number): number => (1 - Math.cos((t / length) * TURN)) / 2;

export const hasPose = (name: string): boolean => name in POSES;

/** The pose at `t` ms. `lengthMs` is how long the move lasts (for those with two halves), or one breath. */
export function poseAt(name: string, t: number, lengthMs: number): Pose {
  return { ...restPose(), ...POSES[name]?.(Math.max(0, t), lengthMs) };
}
