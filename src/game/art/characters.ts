/**
 * Textures for every character except the hero: thief, rival racers, townspeople and helpers.
 * Each texture is CHARACTER_SIZE wide and tall, drawn facing right, with the feet on the bottom edge.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { friendRim, Brush, DEFAULT_THEME, inkOf, lightFor, paintCharacter, tones, type FormOptions } from './characterPaint';
import { STYLE, lighten, shade, type ThemeId } from './style';

export const CHARACTER_SIZE = { w: 48, h: 56 } as const;

export const CHARACTER_KEYS = {
  thief: 'char-thief',
  rivals: ['char-rival-0', 'char-rival-1', 'char-rival-2'],
  townspeople: ['char-town-0', 'char-town-1', 'char-town-2', 'char-town-3', 'char-town-4'],
} as const;

const BOOT = 0x7a4a32;
const THIN = STYLE.thinOutline;
const STEEL = 0xaeb9cc;

/** A pair of polished boots or shoes with darker soles, toes to the right. */
function feet(b: Brush, colour: number, x1 = 14, x2 = 26, w = 12, top = 49, h = 6): void {
  for (const x of [x1, x2]) {
    const y = top + h;
    b.shape(`M${x + 0.8} ${top} H${x + w * 0.52} Q${x + w} ${top + h * 0.12} ${x + w} ${top + h * 0.62} Q${x + w} ${y} ${x + w - 1.6} ${y} H${x + 1} Q${x} ${y} ${x} ${y - 1.4} Q${x} ${top + 1} ${x + 0.8} ${top}Z`,
      [x, top, w, h], colour, {
        line: 1.8,
        detail: () => {
          b.line(`M${x} ${y - 0.8} H${x + w}`, inkOf(colour), h * 0.24, 0.7);
          b.gloss(x + w * 0.72, top + h * 0.32, w * 0.13, h * 0.13, 0.75, 0.4);
        },
      });
  }
}

function legs(b: Brush, colour: number, x1 = 17, x2 = 28, top = 43): void {
  for (const x of [x1, x2]) {
    b.box(x, top, 7, 51 - top, 2, colour, { line: THIN, detail: () => b.cast(x + 3.5, top, 6, 4.4, 0.6) });
  }
}

/** Coat, dress or jumper: `folds` fall from the belly, and the head shades the shoulders. */
const cloth = (b: Brush, colour: number, neckX: number, neckY: number, o: { folds?: string; hem?: string; extra?: () => void } = {}): FormOptions => ({
  detail: () => {
    o.extra?.();
    if (o.folds) {
      b.line(o.folds, inkOf(colour), 1, 0.34);
      b.c.save();
      b.c.translate(0.9, 0);
      b.line(o.folds, tones(colour, b.light).lit, 0.7, 0.55);
      b.c.restore();
    }
    if (o.hem) b.stitches(o.hem, lighten(colour, 0.62), 0.8);
    b.cast(neckX, neckY, 14, 6.5, 0.75);
  },
});

const hand = (b: Brush, x: number, y: number, skin: number, r = 3.6): void => {
  b.ball(x, y, r, skin, { line: 1.8, rim: 0.6, bounce: 0.3, detail: () => b.line(`M${x + 0.8} ${y - 1} Q${x + 2} ${y} ${x + 1.2} ${y + 1.6}`, inkOf(skin), 0.7, 0.5) });
};

/** A round head. `brim` is where a hat or fringe throws its shadow. */
function head(b: Brush, x: number, y: number, r: number, skin: number, brim: number): void {
  b.ball(x, y, r, skin, {
    rim: 0.8,
    bounce: 0.35,
    detail: () => {
      b.cast(x - 1, brim - 1, r * 1.25, 6.2, 0.62);
      b.gloss(x + r * 0.72, y + r * 0.5, 2.4, 1.8, 0.2);
    },
  });
}

const nose = (b: Brush, x: number, y: number, w: number, h: number, colour: number): void =>
  b.oval(x, y, w, h, colour, { line: 1.6, rim: 0, shine: 0.5 });

/** A cheeky rascal: striped scarf, big grin and a bulging coin sack. Funny, never menacing. */
function thief(b: Brush): void {
  const coat = 0x8457b8;
  const teal = 0x2fb8ac;
  const sack = 0xc9a06a;
  const skin = 0xeab58c;
  const wool = (d: string) => (): void => {
    b.knit([7, 3, 37, 18], teal, 2.4);
    b.line(d, tones(teal, b.light).low, 3.4, 0.5);
    b.line(d, 0xfbf6ee, 2.6);
  };
  // Sack over the back, with a coin peeping out.
  b.ball(11, 31, 9.5, sack, {
    detail: () => {
      b.line('M8 23 Q4.6 28 5 35 M11.6 23 Q11 25 11.4 26.4 M14.6 24 Q17.4 28 17 33', inkOf(sack), 0.9, 0.45);
      for (let i = 0; i < 7; i++) b.line(`M${1 + i * 2.6} 41 L${4 + i * 2.6} 21`, tones(sack, b.light).lit, 0.4, 0.4);
      b.c.save();
      b.c.setLineDash([1.4, 1.2]);
      b.line('M5.4 35.8 H9.4', inkOf(sack), 0.8, 0.7);
      b.c.restore();
    },
  });
  b.poly([[8, 23], [6, 17], [11, 20], [15, 17], [15, 23]], sack, { line: THIN, detail: () => b.line('M9.4 18.4 L10 23 M12.8 19 L12.6 23', inkOf(sack), 0.7, 0.5) });
  b.line('M7.6 22.8 Q11.4 24.4 15.2 22.8', 0x7a3f4a, 1.7);
  b.ball(9, 32, 3.6, STYLE.coinGold, { line: 1.7, rim: 0, shine: 0.8 });
  legs(b, 0x4b4368);
  feet(b, BOOT, 14, 28, 13);
  b.box(15, 29, 22, 18, 8, coat, cloth(b, coat, 27, 31, {
    folds: 'M21 39 Q20.4 43 21.4 46 M33 38 Q34.4 42 33 46', hem: 'M16 44.4 Q26 46.4 36 44.4',
    extra: () => {
      b.line('M28.6 36 V47', inkOf(coat), 0.8, 0.5);
      for (const y of [39, 43]) b.ball(30.6, y, 1.1, 0xf3d9ec, { line: 0.8, rim: 0 });
    },
  }));
  head(b, 28, 19, 13, skin, 13);
  // Striped head scarf with a knot.
  b.shape('M15 17.4 Q14.6 11 17.6 7.4 Q21.4 3.2 28 3.2 Q35.6 3.4 39 8.6 Q41 11.4 41.2 14.4 Q34.6 11.6 28 12.4 Q21 13.2 15 17.4Z', [15, 3, 26, 14], teal, {
    detail: wool('M22.4 4 Q20.4 9 20.8 14.6 M29.4 3 Q28.6 8 29 13 M35.8 4.6 Q35.8 9 36.4 13.6'),
  });
  b.poly([[17, 14], [8, 9.6], [9.4, 13], [12, 17]], teal, { line: THIN, rim: 0.6, detail: wool('M11 9 L10.4 17') });
  b.poly([[17, 16], [10, 19.6], [12.6, 20], [16, 21.4]], shade(teal), { line: THIN, rim: 0.4 });
  b.ball(16.6, 15.4, 2, teal, { line: 1.4, rim: 0 });
  b.eyes(28, 18, 3.5);
  b.line('M25 14 Q28 12 31.4 13.6 M35 14.4 Q37.6 13.6 40 15.8', 0x4a2430, 1.7);
  b.blush(24, 24, 3, skin);
  b.grin(33, 23.5, 6);
  b.c.fillStyle = '#fffaf0';
  b.c.fillRect(31, 24, 3, 2.6);
  // Striped scarf and the hand holding the sack.
  b.poly([[19, 35], [12, 44], [14.6, 45.6], [18, 45], [23, 37]], teal, { line: THIN, rim: 0.6, detail: () => b.line('M15.4 38.4 L20.4 42 M12 43 L16.6 46.4', 0xf6f1ea, 1.8) });
  b.box(18, 30, 20, 6.4, 3, 0xf6f1ea, {
    line: THIN,
    detail: () => {
      b.knit([17, 30, 22, 7], 0xd9d5dc, 2.3);
      b.line('M24.5 29.6 L24 37 M32.5 29.6 L32.2 37', teal, 3);
      b.cast(28, 29.4, 13, 3.4, 0.5);
    },
  });
  hand(b, 19, 37, skin);
}

/** Tansy Quickstep: tall and slim, visor and a high swinging ponytail. */
function tansy(b: Brush): void {
  const top = 0x35b56a;
  const hair = 0xc4502c;
  const skin = 0xa9713f;
  b.shape('M19 8 Q13 4.6 9 8.6 Q5.2 13 4.8 20 Q4.8 26 8 29.4 Q10 29.6 11.6 28.2 Q11 25 12.6 22 Q14 18.6 18.4 15.4Z', [4.8, 6, 14, 23], hair, {
    detail: () => b.strands(['M17 9 Q8 9.4 6.8 20 Q6.6 25 8.6 28.6', 'M17.6 11 Q10.6 12 9 20 Q8.6 25 10 28.4', 'M17.6 13 Q12.6 14 10.8 21'], hair, 1),
  });
  legs(b, skin, 19, 28, 39);
  feet(b, 0xf4f2fb, 17, 28, 11);
  b.box(18, 27, 17, 17, 7, top, cloth(b, top, 26, 27.6, {
    folds: 'M21.4 37 Q20.8 40 21.6 43', hem: 'M19 42 Q26 43.6 34 42', extra: () => b.line('M25.5 28 V43.4', 0xf6fbf4, 3),
  }));
  head(b, 27, 16, 11.5, skin, 12);
  b.shape('M15.6 14.6 Q15.6 8 19 5.4 Q23 2.4 28 2.8 Q34.4 3.4 37 7 L38.4 11 L27 9 Q19.6 10 15.6 14.6Z', [15.6, 2.8, 23, 12], hair, {
    detail: () => {
      b.strands(['M30 3 Q20 4 16.6 13', 'M32 3.4 Q24 4.6 19.6 11', 'M34 4.4 Q28.6 5.4 24.6 9.6', 'M35.6 6 Q32 6.4 30 9'], hair);
      b.gloss(27, 5, 5, 1.2, 0.35, -0.1);
    },
  });
  b.box(16.5, 8, 22, 4.6, 2, lighten(top, 0.15), { line: THIN, detail: () => b.stitches('M17 10.8 H38', 0xf6fbf4, 0.7) });
  b.box(34, 9, 12, 3.7, 1.7, top, { line: THIN, rim: 0, shine: 0.5 });
  b.eyes(28, 17, 3.2);
  b.blush(24.4, 21.4, 2.4, skin);
  b.smile(32, 21, 3.8, skin);
  hand(b, 30, 36, skin, 3.2);
}

/** Orrin Mudboots: short and wide, hard hat and enormous boots. */
function orrin(b: Brush): void {
  const shirt = 0xf07a3c;
  const denim = 0x4f6490;
  const skin = 0xf3c9a5;
  const hat = 0xf5f0e0;
  feet(b, 0x7d5238, 8, 25, 17.6, 44, 11);
  for (const x of [8, 25]) b.line(`M${x + 1.6} 46.6 H${x + 9}`, 0xd9a878, 1.4, 0.8);
  b.box(9, 27, 32, 20, 10, shirt, cloth(b, shirt, 26, 30, {
    folds: 'M12.6 36 Q11.8 40 13.4 44 M37 36 Q38.6 40 37 44',
    extra: () => {
      // Checks on the shirt.
      for (const x of [12, 17, 34, 39]) b.line(`M${x} 27 V47`, inkOf(shirt), 1, 0.2);
      for (const y of [33, 38, 43]) b.line(`M9 ${y} H41`, inkOf(shirt), 1, 0.2);
    },
  }));
  b.box(15, 34, 20, 13, 4, denim, {
    line: THIN,
    detail: () => {
      b.stitches('M16.4 35.8 H33.6 M20.6 40 V44.4 H29.4 V40Z', 0xc9d6f4, 0.75);
      b.cast(26, 33, 13, 3.4, 0.6);
    },
  });
  for (const x of [17.6, 32]) b.ball(x, 36, 1.3, 0xdfe5f2, { line: 0.9, rim: 0 });
  head(b, 26, 21, 12.5, skin, 19);
  b.shape('M12.8 17.6 Q12.6 10.6 17 7.4 Q21 4.6 26 4.6 Q31.4 4.6 35.2 7.6 Q39.4 11 39.2 17.6Z', [13, 4.6, 26, 13], hat, {
    shine: 0.9,
    detail: () => b.line('M18.4 8.8 Q16.4 11.6 16.4 17 M34 8.4 Q35.8 11.6 35.8 17', inkOf(hat), 0.8, 0.35),
  });
  b.box(10, 15, 33, 5, 2.5, 0xddd5c2, { line: THIN, rim: 0.7 });
  b.box(23, 4.2, 6, 11.4, 3, shirt, { line: THIN, rim: 0, shine: 0.7 });
  b.eyes(26, 25, 3);
  b.blush(21, 29, 3, skin);
  nose(b, 37, 28, 6, 5, 0xeaa888);
  b.smile(29, 28, 4.5, skin);
  hand(b, 13, 37, skin, 4);
}

/** Juniper Hopkettle: round, with a kettle for a helmet. */
function juniper(b: Brush): void {
  const dress = 0x3b9ed6;
  const skin = 0x6b3f24;
  legs(b, 0x2f5f8a, 17, 27, 44);
  feet(b, 0xd94f70, 14, 27);
  b.oval(24, 37, 28, 21, dress, cloth(b, dress, 26, 32.6, {
    folds: 'M17 40 Q16 43.6 18 46.6 M24 42 Q23.6 45 24.4 47 M31.6 40 Q33 43.6 31 46.4', hem: 'M13 42.6 Q24 49.4 35.6 42.4',
    extra: () => {
      for (const [x, y] of [[20, 38.4], [27.6, 39], [34.4, 37.4], [23.6, 34.6], [31, 34]]) {
        b.c.fillStyle = 'rgba(225,246,255,0.75)';
        b.c.beginPath();
        b.c.arc(x, y, 0.95, 0, Math.PI * 2);
        b.c.fill();
      }
    },
  }));
  head(b, 26, 23, 12, skin, 19.6);
  // Kettle: handle, body, spout and lid knob.
  const handle = 'M15 11 A9 9 0 0 1 33 11';
  b.line(handle, inkOf(STEEL), 5);
  b.line(handle, STEEL, 2.8);
  b.line('M22 2.4 A9 9 0 0 1 30.4 4.6', STYLE.white, 1.1, 0.9);
  b.poly([[34, 10], [44.6, 3.6], [46.4, 7.6], [37, 17]], STEEL, { line: THIN, rim: 0.3, detail: () => b.line('M37 10.4 L44.6 5.8', STYLE.white, 1.1, 0.8) });
  b.shape('M12 18 Q11.8 11.4 16 8.2 Q20 5.4 25.4 5.4 Q31.4 5.4 35.4 8.6 Q39.2 12 39 18Z', [12, 5.4, 27, 12.6], STEEL, {
    detail: () => {
      b.line('M14 14.6 Q26 11.4 37.6 14.6', inkOf(STEEL), 0.8, 0.45);
      b.cast(16, 17, 8, 7, 0.4);
      b.gloss(30.6, 9.4, 4.6, 1.7, 1, 0.35);
      b.gloss(18.6, 9.6, 1.6, 0.9, 0.7, -0.6);
    },
  });
  b.box(11, 15.5, 30, 5, 2.5, shade(STEEL), {
    line: THIN, detail: () => [15, 21, 27, 33, 38].forEach((x) => b.gloss(x, 17.8, 0.9, 0.9, 0.9)),
  });
  b.eyes(26, 26, 3.3);
  b.blush(22, 30.4, 2.6, skin);
  b.grin(31, 30, 3.8, true);
  hand(b, 17, 39, skin, 3.8);
}

/** Marnie the baker: puffy hat, apron and rosy cheeks. */
function marnie(b: Brush): void {
  const dress = 0xe07a5f;
  const skin = 0xc98a5a;
  legs(b, 0x6b5a78);
  feet(b, BOOT, 14, 27);
  b.box(12, 29, 26, 20, 9, dress, cloth(b, dress, 26, 32, { folds: 'M16.6 40 Q15.8 44 17 47.6', hem: 'M13 46.6 Q25 48.6 37 46.6' }));
  b.box(22, 33, 15, 15, 4, 0xfbf6f0, {
    line: THIN,
    detail: () => {
      b.line('M26 42 Q25.6 45 26 48 M32.6 42 Q33.2 45 32.6 48', 0x8c7fa8, 0.8, 0.5);
      b.stitches('M24.6 39.6 H34 V43 Q29.4 45 24.6 43Z', 0xc4586a, 0.8);
      b.cast(27, 32.6, 12, 3.6, 0.5);
    },
  });
  head(b, 26, 23, 12, skin, 15);
  b.puffs([[17, 25, 4.5], [15, 19, 4]], 0x1f1a1c, { line: THIN, curl: 1 });
  b.puffs([[18, 8, 6], [34, 8, 6], [26, 6, 7]], 0xfbf6f0);
  b.box(17, 9, 19, 6, 2, 0xfbf6f0, { line: THIN, detail: () => { for (let x = 19.5; x < 36; x += 3) b.line(`M${x} 10 V14.4`, 0x8c7fa8, 0.7, 0.45); } });
  b.eyes(26, 22, 3.2);
  b.blush(22, 28, 3.4, skin);
  b.smile(31, 27, 4, skin);
  hand(b, 16, 39, skin);
}

/** Old Fennick the clockmender: white tufts, moustache and round glasses. */
function fennick(b: Brush): void {
  const coat = 0x6f8f5a;
  const tuft = 0xe4e8f0;
  const skin = 0xf3c9a5;
  legs(b, 0x55607a);
  feet(b, BOOT, 14, 27);
  b.box(14, 29, 23, 19, 8, coat, cloth(b, coat, 26, 31, { folds: 'M20.6 42 Q20 45 21 47.4 M33.6 39 Q34.8 43 33.4 46.6', hem: 'M15 45.6 Q25 47.6 36 45.6', extra: () => b.line('M27 33 V48', inkOf(coat), 0.8, 0.5) }));
  for (const y of [36, 42]) b.ball(29.4, y, 1.6, 0xd8dde6, { line: 1, rim: 0 });
  head(b, 26, 21, 12, skin, 8);
  b.puffs([[15, 24, 4], [15, 18, 4.5], [18, 12, 3]], tuft, { line: THIN, curl: 0.8 });
  b.eyes(27, 19, 3);
  const { c } = b;
  for (const [x, r] of [[27, 4.8], [35, 4.3]]) {
    c.strokeStyle = 'rgb(74,48,72)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, 19, r, 0, Math.PI * 2);
    c.stroke();
    b.line(`M${x + 1} ${19 - r + 0.2} Q${x + r - 0.6} ${19 - r + 1.4} ${x + r - 0.1} 18.4`, STYLE.white, 0.7, 0.85);
  }
  b.line('M22 19 L16 18', 0x4a3048, 1.5);
  b.puffs([[27, 28, 3.5], [37, 28, 3], [32, 27, 3.5]], tuft, { line: THIN });
  nose(b, 34, 24, 6, 5, 0xeaa888);
  // A pocket watch on a chain.
  b.line('M17 34 Q20 37 20 42', 0x3a3350, 1.6);
  b.line('M17 34 Q20 37 20 42', STEEL, 0.7);
  b.ball(20, 42, 4, STEEL, { line: 1.6, detail: () => { c.fillStyle = '#fbfaf4'; c.beginPath(); c.arc(20, 42, 2.1, 0, Math.PI * 2); c.fill(); b.line('M20 40.8 V42 H21', 0x2a1238, 0.6); } });
}

/** Dot the gardener: wide straw hat with a flower. */
function dot(b: Brush): void {
  const straw = 0xe0b878;
  const dress = 0x8fc9a8;
  const green = 0x3f8f7c;
  const skin = 0xe0ac7e;
  legs(b, 0x7a5234);
  feet(b, green, 14, 27);
  b.box(14, 29, 23, 19, 8, dress, cloth(b, dress, 26, 32, { folds: 'M17 40 Q16.4 44 17.4 47' }));
  b.box(19, 34, 15, 14, 4, green, { line: THIN, detail: () => { b.stitches('M22 39 H31 V44 H22Z', 0xd8f4e4, 0.8); b.cast(26, 33.4, 12, 3.4, 0.5); } });
  head(b, 26, 23, 12, skin, 18);
  b.puffs([[16, 24, 4.5], [15, 30, 3.5]], 0x96603a, { line: THIN, curl: 0.8 });
  b.eyes(26, 22, 3.2);
  b.blush(22, 28, 3, skin);
  b.smile(31, 27, 4, skin);
  const weave = (d: string) => (): void => b.line(d, inkOf(straw), 0.7, 0.35);
  b.oval(25, 14, 42, 8, straw, { detail: weave('M5 13 Q25 18.6 45 13 M6 15 Q25 20 44 15 M10 11.4 Q25 15 40 11.4') });
  b.poly([[16, 13], [18, 6], [25, 4], [32, 6], [35, 13]], straw, { detail: weave('M17 8 Q25 10 33.4 8 M18.6 5.6 Q25 7.4 31.6 5.6 M21 4 L19 13 M29 4.6 L31 13') }, 3);
  b.box(17, 9.5, 17, 4, 1, green, { line: THIN, rim: 0 });
  b.puffs([[34, 8, 3], [38, 10, 3], [35, 12, 3], [32, 11, 3]], 0xff9ec0, { line: THIN, rim: 0 });
  b.ball(35, 10.4, 1.7, 0xfdf6f0, { line: 0.8, rim: 0 });
  hand(b, 16, 39, skin);
}

/** Bashir the ferry keeper: sailor cap, striped jumper and a bushy beard. */
function bashir(b: Brush): void {
  const navy = 0x3a4a72;
  const skin = 0x8a5530;
  legs(b, navy);
  feet(b, BOOT, 14, 27);
  b.box(13, 29, 26, 19, 8, 0xf6f3f4, cloth(b, 0xc9c4d8, 26, 33, {
    extra: () => {
      b.knit([13, 30, 27, 18], 0xdcd9e4, 2.4);
      b.line('M12 36.4 Q26 38.6 40 36.4 M12 42.4 Q26 44.6 40 42.4', 0x3d6fb5, 3);
    },
  }));
  head(b, 26, 21, 12, skin, 14);
  b.puffs([[20, 28, 5], [37, 26, 3.5], [33, 30, 5], [26, 32, 6]], 0x2a2226, { curl: 0.9 });
  b.eyes(26, 19, 3.2);
  nose(b, 35, 24, 6, 5, 0x9d6640);
  b.line('M28.4 28 Q31 31 33.6 28', 0xfbf3ee, 1.6);
  b.shape('M15 13 Q14.6 8.4 17 6 Q21 3 26 3 Q32.4 3 35.4 5.8 Q37.6 8.4 37 13Z', [15, 3, 22, 10], navy, { shine: 0.35 });
  b.box(15, 10.5, 24, 4.5, 2, 0xf6f3f4, { line: THIN, rim: 0.4 });
  b.box(32, 13, 10, 3, 1.5, navy, { line: 1.6, rim: 0, shine: 0.6 });
  hand(b, 16, 39, skin);
}

/** Little Wren: a small child with two bunches. */
function wren(b: Brush): void {
  const dress = 0x8ecae6;
  const hair = 0x5a3620;
  const skin = 0xfbe0c8;
  legs(b, 0x7d8fc4, 18, 27, 46);
  feet(b, 0xd94f70, 16, 27, 11);
  b.poly([[20, 37], [32, 37], [37, 49], [15, 49]], dress, cloth(b, dress, 26, 39, { folds: 'M21 43 L19.4 48.6 M26 44 V48.6 M31 43 L32.8 48.6', hem: 'M16 47.4 H36' }));
  b.puffs([[13, 24, 5.5], [39, 24, 4.5]], hair, { curl: 0.8 });
  head(b, 26, 29, 11.5, skin, 22);
  b.shape('M14.4 28.6 Q14.2 22.4 17 19.4 Q21 16 27 16.2 Q34.4 17 37.8 24.4 Q33.6 23.4 30 21.6 Q27.4 24.2 24 24 Q21.6 24.6 19 23 Q17.4 26.4 14.4 28.6Z', [14.4, 16, 23.4, 12.6], hair, {
    detail: () => {
      b.strands(['M26 16.4 Q17.6 18.6 16 27', 'M27 16.4 Q21 19 20 23.4', 'M27.6 16.4 Q24.4 19.4 24.4 23.6', 'M28 16.4 Q28.4 19.6 30 21.6', 'M29 16.6 Q33 18.6 36.4 23.6'], hair);
      b.gloss(29, 18.8, 5, 1.2, 0.36, 0.1);
    },
  });
  b.ball(15, 21, 2.6, 0xff7aa8, { line: 1.4, rim: 0, shine: 0.6 });
  b.ball(37, 21, 2.4, 0xff7aa8, { line: 1.4, rim: 0, shine: 0.6 });
  b.eyes(26, 29, 3.3);
  b.blush(22, 34.5, 2.9, skin);
  b.smile(31, 33.5, 3.5, skin);
}

/** A Snibbet: a small, funny purple creature in a tiny hat. Fuzzy all over, with a pale tummy. */
function snibbet(b: Brush): void {
  const { width: w, height: h } = CONFIG.helper;
  const purple = 0x9b6be0;
  const teal = 0x2fb8ac;
  const cx = w / 2 + 2;
  const cy = 13 + h / 2;
  for (const x of [cx - 9, cx + 9]) {
    b.oval(x, cy + h / 2 - 2.4, 13, 7, shade(purple), {
      line: 1.8, rim: 0.7,
      detail: () => b.line(`M${x + 2} ${cy + h / 2 - 1} v3 M${x + 4.4} ${cy + h / 2 - 1.4} v3`, inkOf(purple), 0.9, 0.6),
    });
  }
  // The coat of fur: an uneven edge, tufts, and light on the brow.
  const edgePoints: string[] = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const mid = a - Math.PI / n;
    const [rx, ry] = [w / 2 - 0.9, (h - 3) / 2 - 0.9];
    const tip = `${cx + Math.cos(a) * rx} ${cy - 1 + Math.sin(a) * ry}`;
    edgePoints.push(i ? `Q${cx + Math.cos(mid) * (rx + 1.7)} ${cy - 1 + Math.sin(mid) * (ry + 1.7)} ${tip}` : `M${tip}`);
  }
  b.shape(`${edgePoints.join(' ')}Z`, [cx - w / 2, cy - h / 2 + 0.5, w, h - 3], purple, {
    rim: 1.1,
    detail: () => {
      const t = tones(purple, b.light);
      b.gloss(cx + 4, cy + 11, 9, 5, 0.32, 0);
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4;
        const r = Math.sqrt((i + 0.5) / 46);
        const x = cx + Math.cos(a) * r * 16.5;
        const y = cy - 1 + Math.sin(a) * r * 13;
        b.line(`M${x} ${y} q${-0.5 + Math.cos(a) * 0.5} 1.3 ${Math.cos(a) * 1.2 - 0.4} 2.4`, i % 2 ? t.low : t.lit, 0.75, i % 2 ? 0.5 : 0.8);
      }
      b.cast(cx, cy - 15, 15, 5.4, 0.6);
    },
  });
  b.eye(cx - 3, cy - 5, 6);
  b.eye(cx + 10, cy - 5, 5);
  b.blush(cx - 8, cy + 3.4, 3.2, purple);
  // A wide silly mouth with two buck teeth.
  b.line(`M${cx - 3.4} ${cy + 4.4} Q${cx + 4} ${cy + 11.4} ${cx + 11.2} ${cy + 4.4}`, 0x2f0d2c, 1.8);
  for (const x of [cx + 0.5, cx + 4.5]) b.box(x, cy + 7.4, 3.7, 4.8, 1.1, 0xfffaf0, { line: 1.3, rim: 0 });
  // Tiny hat, tipped to one side.
  b.poly([[13, 13], [14, 3], [25, 4], [25, 13]], teal, { line: THIN, detail: () => { b.line('M12 9.6 H27', inkOf(teal), 2.2, 0.75); b.gloss(22, 6.4, 2, 1, 0.5); } });
  b.box(8, 11, 22, 4.2, 2, teal, { line: THIN, rim: 0.7 });
  b.puffs([[20, 3.4, 2.6], [18.4, 3.8, 1.6], [21.8, 3.6, 1.6]], 0xfbf6f0, { line: 1.4 });
}

const HELPER = { key: 'helper', w: CONFIG.helper.width + 4, h: CONFIG.helper.height + 14 };

/** The helper creature under the texture key the levels use. */
export function paintHelper(scene: Phaser.Scene, theme: ThemeId = DEFAULT_THEME, again = false): void {
  paintCharacter(scene, HELPER.key, HELPER.w, HELPER.h, 1, lightFor(theme), snibbet, again, { colour: STYLE.warning });
}

const DRAW: Record<string, (b: Brush) => void> = {
  [CHARACTER_KEYS.thief]: thief,
  [CHARACTER_KEYS.rivals[0]]: tansy,
  [CHARACTER_KEYS.rivals[1]]: orrin,
  [CHARACTER_KEYS.rivals[2]]: juniper,
  [CHARACTER_KEYS.townspeople[0]]: marnie,
  [CHARACTER_KEYS.townspeople[1]]: fennick,
  [CHARACTER_KEYS.townspeople[2]]: dot,
  [CHARACTER_KEYS.townspeople[3]]: bashir,
  [CHARACTER_KEYS.townspeople[4]]: wren,
};

/** Creates the textures once. Safe to call from any scene, any number of times. */
export function ensureCharacterTextures(scene: Phaser.Scene): void {
  paintAll(scene, DEFAULT_THEME, false);
}

function paintAll(scene: Phaser.Scene, theme: ThemeId, again: boolean): void {
  const town: readonly string[] = CHARACTER_KEYS.townspeople;
  for (const [key, draw] of Object.entries(DRAW)) {
    if (again && town.includes(key)) continue;
    paintCharacter(scene, key, CHARACTER_SIZE.w, CHARACTER_SIZE.h, 1, lightFor(theme), draw, again, friendRim(lightFor(theme)));
  }
}

let lit: ThemeId = DEFAULT_THEME;

/**
 * Repaints the game-size thief, rivals and helper in the light of a world, once each time the world changes.
 * The townspeople only appear in the opening scene, so they keep the default light.
 */
export function lightCharacters(scene: Phaser.Scene, theme: ThemeId): void {
  if (theme === lit) return;
  lit = theme;
  paintAll(scene, theme, true);
  paintHelper(scene, theme, true);
}

/** A sharper copy for close-up scenes, `k` times the normal size. Returns its texture key. */
export function largeCharacter(scene: Phaser.Scene, key: string, k: number, theme: ThemeId = DEFAULT_THEME): string {
  return paintCharacter(scene, `${key}@${k}:${theme}`, CHARACTER_SIZE.w, CHARACTER_SIZE.h, k, lightFor(theme), DRAW[key]);
}
