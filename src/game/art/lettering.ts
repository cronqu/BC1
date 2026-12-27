/**
 * Painted lettering: "Maya" on the dog's neckerchief, her "Woof!", and the small word "cinnamon" hidden in every world.
 * Each letter is a few round brush strokes, so a word looks the same on every device and needs no font.
 * Only the letters of those three words are here.
 */
import { css, type C } from './canvas';

/** Strokes on a grid where a capital is 100 tall and the baseline is 0. The number is the width. */
const LETTERS: Record<string, [number, string]> = {
  M: [74, 'M0 0 V-100 L37 -38 L74 -100 V0'],
  W: [98, 'M0 -100 L24 0 L49 -68 L74 0 L98 -100'],
  a: [54, 'M54 -66 V0 M54 -33 C54 -53 43 -66 28 -66 C11 -66 0 -52 0 -33 C0 -14 11 0 28 0 C43 0 54 -13 54 -33'],
  c: [52, 'M52 -54 C46 -62 38 -66 28 -66 C11 -66 0 -52 0 -33 C0 -14 11 0 28 0 C38 0 46 -4 52 -12'],
  f: [36, 'M37 -96 C22 -103 13 -94 13 -76 V0 M0 -62 H33'],
  i: [0, 'M0 -66 V0 M0 -99 V-98.9'],
  m: [82, 'M0 -66 V0 M0 -38 C2 -55 10 -66 22 -66 C35 -66 41 -56 41 -40 V0 M41 -38 C43 -55 51 -66 63 -66 C76 -66 82 -56 82 -40 V0'],
  n: [50, 'M0 -66 V0 M0 -38 C2 -55 12 -66 26 -66 C42 -66 50 -56 50 -39 V0'],
  o: [58, 'M29 -66 C12 -66 0 -52 0 -33 C0 -14 12 0 29 0 C46 0 58 -14 58 -33 C58 -52 46 -66 29 -66 Z'],
  y: [52, 'M0 -66 L27 -4 M52 -66 L25 8 C19 22 11 29 -2 27'],
  '!': [0, 'M0 -100 V-36 M0 -1 V0'],
};

const NARROW = 0.9; // letters are a little narrower than they are drawn

export interface NameLook {
  colour: number;
  halo?: number; // a band of this colour round the letters, so they stand clear of what is behind
  weight?: number; // stroke width, compared with the height of a capital
  bow?: number; // how far the outer letters hang below the middle one, in pixels
  tight?: number; // space between letters, 1 is normal
}

const spacing = (weight: number, tight = 1): number => (weight * 100 + 13) * tight;

/** How wide a name is, from the outer edge of its first letter to that of its last. */
export function nameWidth(word: string, cap: number, weight = 0.2, tight = 1): number {
  const letters = [...word].reduce((sum, ch) => sum + LETTERS[ch][0], 0);
  return (letters + spacing(weight, tight) * (word.length - 1)) * (cap / 100) * NARROW + cap * weight;
}

/** Paints a name with its middle at `x` and its letters standing on `base`. `cap` is the height of a capital. */
export function paintName(c: C, word: string, x: number, base: number, cap: number, look: NameLook): void {
  const { colour, halo, weight = 0.2, bow = 0, tight = 1 } = look;
  const half = (cap * weight) / 2;
  const k = (cap - half * 2) / 100; // the strokes stay inside the height asked for
  const wide = (cap / 100) * NARROW;
  const total = nameWidth(word, cap, weight, tight);
  const all = new Path2D();
  let at = x - total / 2 + half;
  for (const ch of word) {
    const [w, d] = LETTERS[ch];
    const middle = (at + (w * wide) / 2 - x) / (total / 2);
    const turn = (bow * 2 * middle) / (total / 2);
    all.addPath(new Path2D(d), new DOMMatrix([wide, turn * wide, 0, k, at, base - half + bow * (middle * middle) - (turn * w * wide) / 2]));
    at += (w + spacing(weight, tight)) * wide;
  }
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (halo !== undefined) {
    c.strokeStyle = css(halo);
    c.lineWidth = half * 2 + Math.max(2, cap * 0.16);
    c.stroke(all);
  }
  c.strokeStyle = css(colour);
  c.lineWidth = half * 2;
  c.stroke(all);
  c.restore();
}
