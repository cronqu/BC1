/**
 * The moves the hero leads in the get-ready break. Every move works sitting or standing, and all are slow and
 * gentle: nothing fast with the head, nothing on the floor, nothing needing room or equipment. No line claims
 * that a move does anything for the body: the break is how to get ready for the race.
 *
 * `lines` are what the child reads: one or two, eight words each at most. `pose` names the hero's loop in
 * game/art/breakPoses.ts, and `ms` is how long the move is led. A move is changed, added or taken out here
 * alone (a new loop goes in breakPoses.ts); nothing else names a move.
 */
import { CONFIG } from '../config';
import type { MoveGroup } from '../rules/breaks';

export interface BreakMove {
  id: string;
  group: MoveGroup;
  name: string;
  lines: readonly string[];
  pose: string;
  ms: number;
}

const move = (
  id: string, group: MoveGroup, name: string, pose: string, lines: readonly string[], ms: number = CONFIG.breaks.moveMs,
): BreakMove => ({ id, group, name, pose, lines, ms });

export const BREAK_MOVES: readonly BreakMove[] = [
  // Eyes
  move('farLook', 'eyes', 'Far Look', 'farLook', ['Look far away, across the room', 'or out a window. Count to 20.'], 20_000),
  move('squeezeBlinks', 'eyes', 'Squeeze Blinks', 'squeezeBlinks', ['Close your eyes. Squeeze gently. Open.', 'Go slowly.']),
  move('nearFar', 'eyes', 'Near and Far', 'nearFar', ['A little game: look at your thumb,', 'then far away. Slowly, a few times.']),
  // Neck and shoulders
  move('shoulderRolls', 'neck', 'Shoulder Rolls', 'shoulderRolls', ['Sit or stand tall.', 'Roll your shoulders slowly backward.']),
  move('shrugDrop', 'neck', 'Shrug and Drop', 'shrugDrop', ['Lift your shoulders up. Hold.', 'Then let go. Do it twice.']),
  move('earShoulder', 'neck', 'Ear to Shoulder', 'earShoulder', ['Tip gently, only as far as feels nice.', 'Come back. Now the other side.']),
  move('turtle', 'neck', 'Turtle', 'turtle', ['Pull your chin straight back. Hold.', 'Keep your eyes level. Relax. Twice.']),
  // Hands and wrists
  move('wristCircles', 'hands', 'Wrist Circles', 'wristCircles', ['Make slow, gentle circles with your wrists.', 'Go one way, then the other.']),
  move('starHands', 'hands', 'Star Hands', 'starHands', ['Make a soft fist, thumbs outside.', 'Then gently open your fingers wide.']),
  move('thumbTaps', 'hands', 'Thumb Taps', 'thumbTaps', ['Gently tap your thumb to each fingertip.', 'Use both hands.']),
  move('shakeOut', 'hands', 'Shake It Out', 'shakeOut', ['Shake your hands gently.']),
  // Whole body
  move('reachSky', 'body', 'Reach for the Sky', 'reachSky', ['Sit or stand.', 'Arms up tall, then slowly down.']),
  move('openWings', 'body', 'Open Wings', 'openWings', ['Sit or stand. Hands behind you.', 'Shoulders gently back and down. Hold.']),
  move('march', 'body', 'March', 'march', ['Stand up and march if you can.', 'Or sit and lift your knees.']),
  move('sideBend', 'body', 'Side Bend', 'sideBend', ['Sit or stand. One arm over.', 'Lean slowly. Then the other side.']),
];

export const breakMove = (id: string): BreakMove => BREAK_MOVES.find((m) => m.id === id) ?? BREAK_MOVES[0];
