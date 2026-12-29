/**
 * The hero, drawn from a HeroLook. The design faces right on a 48 by 54 canvas,
 * with the legs as a separate texture so they can swing.
 */
import type Phaser from 'phaser';
import { defaultHero } from '../../rules/newGame';
import type { HeroLook } from '../../rules/types';
import {
  friendRim, type Light, type Rim,
  Brush, DEFAULT_THEME, boxPath, inkOf, lightFor, paintCharacter, paintContactShadow, tones, type Bounds,
} from './characterPaint';
import { paintHelper } from './characters';
import { css } from './canvas';
import { STYLE, lighten, mix, shade, type ThemeId } from './style';

export interface Option {
  value: string;
  label: string;
}

const options = (list: [string, string][]): Option[] => list.map(([value, label]) => ({ value, label }));

export const HERO_OPTIONS = {
  skinTone: options([
    ['#fbe0c8', 'Tone 1'], ['#f3c9a5', 'Tone 2'], ['#e0ac7e', 'Tone 3'], ['#c98a5a', 'Tone 4'],
    ['#a9713f', 'Tone 5'], ['#8a5530', 'Tone 6'], ['#6b3f24', 'Tone 7'], ['#4f2f1f', 'Tone 8'],
  ]),
  hairStyle: options([
    ['short', 'Short'], ['long', 'Long'], ['curly', 'Curly'], ['afro', 'Afro'], ['ponytail', 'Ponytail'], ['none', 'Bald'],
  ]),
  hairColour: options([
    ['#1f1a1c', 'Black'], ['#5a3620', 'Brown'], ['#96603a', 'Chestnut'], ['#c4502c', 'Ginger'],
    ['#ecd089', 'Blonde'], ['#c9ced8', 'Silver'], ['#4a78d0', 'Blue'], ['#b65bb5', 'Plum'],
  ]),
  outfitColour: options([
    ['#2f7de1', 'Blue'], ['#17a398', 'Teal'], ['#4caf50', 'Green'], ['#f2782f', 'Orange'],
    ['#d94f70', 'Berry'], ['#f48fb1', 'Pink'], ['#8a5cd1', 'Purple'], ['#465a7a', 'Slate'],
  ]),
  accessory: options([
    ['none', 'None'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['headband', 'Headband'], ['glasses', 'Glasses'], ['bow', 'Bow'],
  ]),
};

export type LookField = keyof typeof HERO_OPTIONS;
export const LOOK_FIELDS = Object.keys(HERO_OPTIONS) as LookField[];

/** Replaces values this version does not know with the defaults, so old or edited saves still draw. */
export function cleanLook(look: HeroLook): HeroLook {
  const fallback = defaultHero();
  const clean = { ...look };
  for (const field of LOOK_FIELDS) {
    if (!HERO_OPTIONS[field].some((o) => o.value === clean[field])) clean[field] = fallback[field];
  }
  return clean;
}

export const colourNumber = (hex: string): number => Number.parseInt(hex.slice(1), 16);

export const HERO_UPPER = { w: 48, h: 54, lift: 8 } as const; // lift: canvas bottom above the feet
export const HERO_LEG = { w: 14, h: 14 } as const;

const HX = 24; // head centre
const HY = 25;
const HR = 12.5;

const THIN = STYLE.thinOutline;
const PINK = 0xff7aa8;

// Hair falls from the crown at the back, over the forehead and in front of the ear.
const CROP = 'M11.9 32 A14 14 0 1 1 36.7 19.1 Q34.4 20 31.6 18.7 Q29.6 20.2 26.4 18.6 Q24 21.2 21.4 20.4 Q20.6 23.6 18.4 24.6 Q18.2 28 16.4 30.8 Q14.6 33.2 11.9 32Z';
const LONG_FRONT = 'M10 25 A14 14 0 0 1 36.7 19.1 Q34.4 20 31.6 18.7 Q29 20 25.6 18.4 Q21.4 19.8 19.4 24 Q17.6 31 18.6 38.6 Q17 42.4 13.6 42.8 Q9.4 41.8 9 38 Q9.4 31 10 25Z';
const LONG_BACK = 'M9 21 Q12 16.6 20 17 L30 20 L31 40 Q31 46.6 26 47.6 Q22 46.6 20 48 Q16 46.8 13 47.8 Q7.4 47 7 40 Q6.8 28 9 21Z';
const TAIL = 'M15.4 16.6 Q9.6 14.8 5.8 18.8 Q2.2 23.6 2 30 Q2.2 36.4 5.4 39.6 Q8.4 42 11.4 42.2 Q8.8 38 8.6 33 Q9.4 28.4 15.6 25.4Z';
const CROWN: Bounds = [10, 11, 27, 21];

/** Locks sweeping over the head from the parting, shared by every cropped style. */
const CROP_STRANDS = [
  'M24 11.6 Q14.6 14.6 13.2 29.6', 'M26 11.8 Q17 15 15.4 27.4', 'M27.4 12 Q20 14.6 17.8 23.6',
  'M28.6 12.4 Q23.4 14.6 21.6 19.6', 'M29.8 12.8 Q26.4 14.8 26.6 18', 'M31 13.6 Q30.2 16 32.4 18', 'M32.6 14.8 Q33 17 35 18.4',
];

function backHair(b: Brush, style: string, colour: number): void {
  if (style === 'long') {
    b.shape(LONG_BACK, [7, 16, 24, 32], colour, {
      detail: () => {
        b.strands(['M10.4 24 Q8.6 36 10.6 46', 'M13 26 Q11.6 38 14 47', 'M20 40 Q19.6 44 20 47', 'M24 40 Q24.6 44 23.4 47', 'M28 38 Q29 43 27 47'], colour);
        b.cast(24, 30, 13, 8, 0.6);
      },
    });
  }
  if (style === 'ponytail') {
    b.shape(TAIL, [2, 15, 14, 27], colour, {
      detail: () => b.strands(['M12 18.4 Q4.8 21 4.4 31 Q4.8 37 8 40.4', 'M13.4 20 Q7 23 6.4 31 Q6.6 37 9.6 41', 'M14 22 Q8.6 25 7.8 31'], colour, 1),
    });
  }
  if (style === 'afro') {
    // A big round halo, higher than the head, with a gently bumpy edge.
    const cx = HX - 2;
    const cy = HY - 5;
    const around: [number, number, number][] = [[cx, cy, 16.5]];
    for (let a = 0; a < 360; a += 24) {
      const rad = (a * Math.PI) / 180;
      around.push([cx + Math.cos(rad) * 14, cy + Math.sin(rad) * 14, 4.2]);
    }
    b.puffs(around, colour, { detail: () => b.curls([4, 2, 36, 36], colour, 130) });
  }
}

function frontHair(b: Brush, style: string, colour: number): void {
  const sheen = (): void => {
    b.gloss(25, 14.6, 8, 1.7, colour === 0xecd089 || colour === 0xc9ced8 ? 0.55 : 0.22, -0.1);
  };
  if (style === 'short' || style === 'ponytail') {
    b.shape(CROP, CROWN, colour, {
      rim: 0.55,
      detail: () => {
        b.strands(CROP_STRANDS, colour);
        sheen();
      },
    });
  }
  if (style === 'ponytail') {
    b.box(HX - 16, HY - 9, 6.5, 7, 2.6, PINK, { line: 1.5, detail: () => b.line('M10.2 16.6 L10 22.6 M12.4 16.4 L12.2 22.8', inkOf(PINK), 0.6, 0.5) });
  }
  if (style === 'long') {
    b.shape(LONG_FRONT, [9, 11, 28, 32], colour, {
      rim: 0.6,
      detail: () => {
        b.strands([...CROP_STRANDS.slice(3), 'M24 11.6 Q12.6 15 11.6 30 Q11 37 12 42', 'M26 11.8 Q15.4 15.4 14 30 Q13.4 37 14.4 42', 'M27.4 12 Q19 14.6 16.4 28 Q15.6 35 16.8 40.6'], colour);
        sheen();
      },
    });
  }
  if (style === 'curly') {
    b.puffs([
      [HX - 12, HY + 6, 4.5], [HX - 13, HY - 1, 5], [HX - 11, HY - 8, 5.5], [HX - 5, HY - 13, 5.5],
      [HX + 9, HY - 10.5, 5], [HX + 2, HY - 14, 5.5], [HX - 6, HY - 7, 5], [HX + 2, HY - 9, 5],
    ], colour, { curl: 1 });
  }
  if (style === 'afro') {
    b.shape('M9.6 27.6 A15 15 0 0 1 37 17.6 L32 18.6 Q29.4 19.6 26 17.6 Q23.6 20 20.6 19.2 Q19.4 22.6 17.4 23.6 Q16.6 26.4 13.4 27.8Z', [2, 2, 38, 38], colour, {
      line: 0, rim: 0, detail: () => b.curls([10, 9, 27, 17], colour, 52),
    });
    b.line('M37 17.6 L32 18.6 Q29.4 19.6 26 17.6 Q23.6 20 20.6 19.2 Q19.4 22.6 17.4 23.6 Q16.6 26.4 13.4 27.8', inkOf(colour), 1.6);
  }
}

function accessory(b: Brush, kind: string, hairStyle: string, outfit: number): void {
  const dome = `M${HX - 13.5} ${HY - 5.4} L${HX - 14} ${HY - 8} A13 13 0 0 1 ${HX + 12} ${HY - 8} L${HX + 12} ${HY - 5.4}Z`;
  const domeBounds: Bounds = [HX - 14, HY - 20, 26, 15];
  if (kind === 'cap') {
    const cloth = lighten(outfit, 0.12);
    b.shape(dome, domeBounds, cloth, {
      detail: () => {
        const seam = inkOf(cloth);
        b.line('M23 5.6 Q17 9 16 19.6 M23 5.6 Q28 9 29 19.6', seam, 0.7, 0.55);
        b.stitches('M22 6 Q16 9.4 14.9 19.6 M24 6 Q29.4 9.4 30.2 19.6', lighten(cloth, 0.7), 0.6);
        b.gloss(28, 9.4, 4.4, 2, 0.4, 0.5);
      },
    });
    b.box(HX + 3, HY - 9, 18, 5, 2.5, shade(outfit), {
      line: THIN, detail: () => b.stitches('M29 18.8 L43 18.8', lighten(outfit, 0.6), 0.6),
    });
    b.ball(HX - 1, HY - 19.6, 1.7, outfit, { line: 1.2, rim: 0 });
  } else if (kind === 'beanie') {
    const wool = 0x3fae9a;
    b.shape(dome, domeBounds, wool, { detail: () => b.knit([9, 4, 28, 15], wool, 2.4) });
    b.puffs([[HX - 3.4, HY - 20.6, 2], [HX + 1.4, HY - 20.6, 2], [HX - 1, HY - 21.4, 2.9]], 0xfbf6f0, { line: 1.6 });
    b.box(HX - 14.5, HY - 9.4, 28, 6, 2.6, shade(wool), {
      line: THIN,
      detail: () => {
        const t = tones(shade(wool), b.light);
        for (let x = 11; x < 37; x += 2.2) {
          b.line(`M${x} 16 L${x} 21.4`, t.low, 0.8, 0.8);
          b.line(`M${x + 0.9} 16.4 L${x + 0.9} 21`, t.lit, 0.6, 0.55);
        }
      },
    });
  } else if (kind === 'headband') {
    const band = 0x8fe04a;
    b.poly([[HX - 13, HY - 4], [HX - 19, HY + 1], [HX - 15, HY + 2]], shade(band), { line: THIN, rim: 0.5 });
    b.poly([[HX - 13, HY - 6], [HX - 20, HY - 7], [HX - 18, HY - 3]], band, { line: THIN, rim: 0.5 });
    b.shape('M10.3 18.2 Q20 14.4 35.6 17.4 L36.6 21 Q22 18 10.4 22.2Z', [10, 15, 27, 7], band, {
      line: THIN, detail: () => b.stitches('M11 20.4 Q22 16.2 36 19.2', inkOf(band), 0.5),
    });
  } else if (kind === 'glasses') {
    const frame = 0x2f8f9d;
    const { c } = b;
    for (const [x, y, r] of [[HX + 1.2, HY + 1, 5.6], [HX + 11.4, HY + 1, 4.8]]) {
      c.fillStyle = css(0xd8f6ff, 0.16);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      for (const [colour, width] of [[inkOf(frame), 2.1], [frame, 1.3]]) {
        c.strokeStyle = css(colour);
        c.lineWidth = width;
        c.stroke();
      }
      b.line(`M${x + r * 0.25} ${y - r * 0.92} Q${x + r * 0.8} ${y - r * 0.7} ${x + r * 0.95} ${y - r * 0.1}`, 0xc8fbff, 0.7, 0.9);
      b.line(`M${x - r * 0.62} ${y + r * 0.2} L${x - r * 0.1} ${y - r * 0.68}`, STYLE.white, 1, 0.5);
    }
    b.line(`M${HX - 4.4} ${HY} L${HX - 10} ${HY - 1.5}`, inkOf(frame), 2);
    b.line(`M${HX - 4.4} ${HY} L${HX - 10} ${HY - 1.5}`, frame, 1.1);
  } else if (kind === 'bow') {
    const big = hairStyle === 'afro';
    const x = HX - (big ? 8 : 6);
    const y = HY - (big ? 17 : hairStyle === 'none' ? 12 : 14);
    for (const s of [-1, 1]) {
      const loop = `M${x} ${y} Q${x + s * 5} ${y - 7} ${x + s * 9} ${y - 5.2} Q${x + s * 10.4} ${y} ${x + s * 9} ${y + 5.2} Q${x + s * 5} ${y + 5.6} ${x} ${y}Z`;
      b.shape(loop, [s > 0 ? x : x - 10, y - 6, 10, 12], PINK, {
        line: THIN, shine: 0.45,
        detail: () => b.line(`M${x + s * 2} ${y - 0.6} Q${x + s * 5} ${y - 2.6} ${x + s * 7} ${y - 2.4} M${x + s * 2} ${y + 0.8} Q${x + s * 5} ${y + 1.4} ${x + s * 7} ${y + 2.4}`, inkOf(PINK), 0.8, 0.5),
      });
    }
    b.oval(x, y, 5.4, 6.4, shade(PINK, 0.1), { line: 1.6, shine: 0.4 });
  }
}

/** `part` paints one piece of the hero alone, for poses that move them (the get-ready break). No eyes then. */
export type HeroPart = 'back' | 'torso' | 'head';

function drawUpper(b: Brush, look: HeroLook, blinking: boolean, part?: HeroPart): void {
  const skin = colourNumber(look.skinTone);
  const hair = colourNumber(look.hairColour);
  const outfit = colourNumber(look.outfitColour);
  const bald = look.hairStyle === 'none';
  const seam = inkOf(outfit);
  const trim = lighten(outfit, 0.55);
  if (!part || part === 'back') backHair(b, look.hairStyle, hair);
  if (part === 'back') return;
  if (part !== 'head') {
    // Tunic: a soft collar, folds, a stitched hem and the shadow of the head.
    b.box(HX - 12, 34, 24, 18, 8, outfit, {
      detail: () => {
        b.line('M31.6 41 Q33 44.4 31.6 48 M28 43.6 Q28.8 46 28 48 M22.6 44.6 Q22 46.6 22.4 48', seam, 1, 0.34);
        b.line('M33 40.4 Q34.6 44 33.2 47.6 M29.2 43.4 Q30 46 29.2 48', trim, 0.8, 0.4);
        b.line('M12 49 Q24 51 36 49', seam, 0.8, 0.6);
        b.stitches('M13 50.3 Q24 52 35 50.3', trim, 0.75);
        b.cast(24, 34, 14, 7, 0.75);
      },
    });
    b.poly([[HX - 3, 35], [HX + 9, 35], [HX + 3.4, 40.6]], trim, { line: 1.4, rim: 0 });
  }
  if (part === 'torso') return;
  // Head, shaded under the hair or hat.
  b.oval(HX, HY, HR * 2, HR * 2, skin, {
    rim: 0.8,
    bounce: 0.35,
    detail: () => {
      if (!bald || look.accessory === 'cap' || look.accessory === 'beanie') {
        b.c.save();
        b.c.translate(-0.6, 2.6);
        b.c.fillStyle = css(tones(skin, b.light).low, 0.5);
        const hat = look.accessory === 'cap' || look.accessory === 'beanie';
        const over = hat ? 'M8 8 H40 V18 Q24 19.6 8 20Z' : look.hairStyle === 'long' ? LONG_FRONT : CROP;
        b.c.fill(new Path2D(over));
        b.c.restore();
      }
      if (bald) b.gloss(29.4, 16.6, 5, 2.4, 0.5, 0.25);
      b.gloss(33.6, 31.4, 2.6, 2, 0.2);
      b.blush(HX + 1.2, HY + 7.2, 2.7, skin);
      b.blush(HX + 11, HY + 6.6, 1.6, skin);
    },
  });
  if (!part) {
    b.eye(HX + 1.5, HY + 1, 3.4, blinking);
    b.eye(HX + 10, HY + 1, 3, blinking);
  }
  b.smile(HX + 6.5, HY + 5, 3.6, skin);
  frontHair(b, look.hairStyle, hair);
  // The near ear sits in front of cropped hair.
  if (look.hairStyle !== 'long') {
    b.oval(HX - 8.6, HY + 3.4, 5.4, 6.6, skin, {
      line: 1.5, rim: 0.6, detail: () => b.line('M16.8 26.8 Q14.2 26.8 14.8 29.4', inkOf(skin), 0.8, 0.55),
    });
  }
  accessory(b, look.accessory, look.hairStyle, outfit);
  if (part === 'head') return;
  // The near arm throws a little shade on the tunic.
  b.c.save();
  b.c.clip(boxPath(HX - 11, 35, 22, 16, 7));
  b.cast(19, 44.4, 5.6, 7, 0.5);
  b.c.restore();
  b.box(HX - 10, 38, 7, 10, 3.5, lighten(outfit, 0.08), {
    line: THIN,
    detail: () => {
      b.line('M15.4 42 Q17 42.8 18.6 41.8', seam, 0.7, 0.45);
      b.line('M14 45.8 Q17.4 47 21 45.8', trim, 1.3, 0.85);
    },
  });
  b.oval(HX - 6, 48.7, 6.4, 5.6, skin, { line: 1.7, rim: 0.6, bounce: 0.3, detail: () => b.line('M18.6 47.8 Q19.8 48.6 19.2 50', inkOf(skin), 0.7, 0.55) });
}

function drawLeg(b: Brush, outfit: number): void {
  const cloth = mix(shade(outfit, 0.3), 0x2a1a5c, 0.12);
  b.box(2, 0.5, 9, 11, 3, cloth, {
    line: THIN,
    detail: () => {
      b.line('M7.6 3.6 Q8.4 5.4 7.6 7.4', inkOf(cloth), 0.8, 0.5);
      b.cast(6.5, 0.6, 7, 3.4, 0.6);
    },
  });
  // Boot, toe to the right, with a sole, a cuff and a polished toe.
  const boot = 0x7a4a32;
  b.shape('M2.2 7.8 H8.4 Q12.8 8.4 13 11 Q13 13 11.4 13 H2.6 Q1.4 12.8 1.4 11.4 Q1.4 9 2.2 7.8Z', [1.4, 7.8, 11.6, 5.2], boot, {
    line: 1.8,
    detail: () => {
      b.line('M1.6 12.4 H13', 0x3a1f2a, 1.4, 0.75);
      b.line('M2.6 8.9 H8', 0xd9a06a, 0.9, 0.7);
      b.gloss(10.4, 9.8, 1.7, 0.9, 0.7, 0.4);
    },
  });
}

export interface HeroTextures {
  upper: string;
  blink: string;
  leg: string;
}

let theme: ThemeId = DEFAULT_THEME;

/** The world the hero stands in from now on. Menus use the default light. */
export function setHeroLight(next: ThemeId): void {
  theme = next;
}

/** The light line round the body stops above the legs, which join on there. Close-ups have none. */
const upperRim = (light: Light, k: number): Rim | undefined => (k < 1.5 ? { ...friendRim(light), upTo: HERO_UPPER.h - HERO_UPPER.lift - 5 } : undefined);

/** Creates (once) the textures for a look at `k` times the in-game size. */
export function ensureHeroTextures(scene: Phaser.Scene, look: HeroLook, k = 1): HeroTextures {
  const l = cleanLook(look);
  const light = lightFor(theme);
  const size = theme === DEFAULT_THEME ? `${k}` : `${k}:${theme}`;
  const id = `${LOOK_FIELDS.map((f) => l[f]).join('|')}@${size}`;
  const upper = (key: string, blinking: boolean): string =>
    paintCharacter(scene, `${key}:${id}`, HERO_UPPER.w, HERO_UPPER.h, k, light, (b) => drawUpper(b, l, blinking), false, upperRim(light, k));
  return {
    upper: upper('hero-upper', false),
    blink: upper('hero-blink', true),
    leg: paintCharacter(scene, `hero-leg:${l.outfitColour}@${size}`, HERO_LEG.w, HERO_LEG.h, k, light, (b) => drawLeg(b, colourNumber(l.outfitColour)), false, k < 1.5 ? friendRim(light) : undefined),
  };
}

/**
 * The plain default hero under the original texture keys. It runs first when the game starts,
 * so the helper and the contact shadow are painted here in the characters' style as well.
 */
export function paintDefaultHeroTextures(scene: Phaser.Scene): void {
  const look = defaultHero();
  const light = lightFor(DEFAULT_THEME);
  paintCharacter(scene, 'hero-upper', HERO_UPPER.w, HERO_UPPER.h, 1, light, (b) => drawUpper(b, look, false), false, upperRim(light, 1));
  paintCharacter(scene, 'hero-leg', HERO_LEG.w, HERO_LEG.h, 1, light, (b) => drawLeg(b, colourNumber(look.outfitColour)), false, friendRim(light));
  paintHelper(scene);
  paintContactShadow(scene);
}

/** The hero in pieces, at `k` times the in-game size, each on the same canvas as the whole upper body. */
export function ensureHeroParts(scene: Phaser.Scene, look: HeroLook, k: number): Record<HeroPart, string> {
  const l = cleanLook(look);
  const light = lightFor(theme);
  const id = `${LOOK_FIELDS.map((f) => l[f]).join('|')}@${k}:${theme}`;
  const paint = (part: HeroPart): string =>
    paintCharacter(scene, `hero-part-${part}:${id}`, HERO_UPPER.w, HERO_UPPER.h, k, light, (b) => drawUpper(b, l, false, part));
  return { back: paint('back'), torso: paint('torso'), head: paint('head') };
}
