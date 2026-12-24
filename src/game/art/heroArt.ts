/**
 * The hero, drawn from a HeroLook. The design faces right on a 48 by 54 canvas,
 * with the legs as a separate texture so they can swing.
 */
import type Phaser from 'phaser';
import { defaultHero } from '../../rules/newGame';
import type { HeroLook } from '../../rules/types';
import { box, cheek, eye, lumps, oval, paintTexture, poly, smile, type G, type Pt } from './paint';
import { STYLE, lighten, shade } from './style';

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

function arcPoints(cx: number, cy: number, r: number, from: number, to: number, steps = 14): Pt[] {
  return Array.from({ length: steps + 1 }, (_, i): Pt => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

/** A neat cap of hair from the back of the head over to the forehead. */
function shortHair(g: G, colour: number): void {
  poly(g, [
    ...arcPoints(HX, HY, HR + 1.5, 150, 335),
    [HX + 8, HY - 6], [HX + 2, HY - 7.5], [HX - 3, HY - 4], [HX - 6, HY - 1], [HX - 8, HY + 5],
  ], colour);
  g.lineStyle(2, lighten(colour)).beginPath().arc(HX, HY, HR - 2, Math.PI * 1.2, Math.PI * 1.42).strokePath();
}

function backHair(g: G, style: string, colour: number): void {
  if (style === 'long') box(g, HX - 17, HY - 8, 24, 31, colour, 9);
  if (style === 'ponytail') {
    // A smooth swinging tail.
    poly(g, [
      [HX - 9, HY - 8], [HX - 14, HY - 9], [HX - 18, HY - 6], [HX - 21, HY - 1], [HX - 22, HY + 5], [HX - 21, HY + 10],
      [HX - 18, HY + 14], [HX - 13, HY + 17], [HX - 15, HY + 12], [HX - 15.5, HY + 7], [HX - 13, HY + 3], [HX - 9, HY],
    ], colour);
  }
  if (style === 'afro') {
    // A big round halo, higher than the head, with a gently bumpy edge.
    const cx = HX - 2;
    const cy = HY - 5;
    const around: [number, number, number][] = [[cx, cy, 16.5]];
    for (let a = 0; a < 360; a += 24) {
      const rad = (a * Math.PI) / 180;
      around.push([cx + Math.cos(rad) * 14, cy + Math.sin(rad) * 14, 4]);
    }
    lumps(g, around, colour);
    g.fillStyle(lighten(colour, 0.16)).fillEllipse(cx - 7, cy - 11, 9, 5);
  }
}

function frontHair(g: G, style: string, colour: number): void {
  if (style === 'short') shortHair(g, colour);
  if (style === 'ponytail') {
    shortHair(g, colour);
    box(g, HX - 16, HY - 9, 7, 6, 0xff7aa8, 2.5, STYLE.thinOutline); // hair tie
  }
  if (style === 'long') {
    poly(g, [
      ...arcPoints(HX, HY, HR + 1.5, 180, 335),
      [HX + 8, HY - 6], [HX + 1, HY - 7.5], [HX - 5, HY - 4], [HX - 6, HY + 3], [HX - 6, HY + 13],
      [HX - 10, HY + 17], [HX - 15, HY + 13],
    ], colour);
    g.lineStyle(2, lighten(colour)).beginPath().arc(HX, HY, HR - 2, Math.PI * 1.2, Math.PI * 1.42).strokePath();
  }
  if (style === 'curly') {
    lumps(g, [
      [HX - 12, HY + 6, 4.5], [HX - 13, HY - 1, 5], [HX - 11, HY - 8, 5.5], [HX - 5, HY - 13, 5.5],
      [HX + 2, HY - 14, 5.5], [HX + 9, HY - 10.5, 5], [HX - 6, HY - 7, 5], [HX + 2, HY - 9, 5],
    ], colour);
    g.fillStyle(lighten(colour)).fillCircle(HX - 7, HY - 14, 1.6).fillCircle(HX + 1, HY - 15, 1.6);
  }
  if (style === 'afro') {
    poly(g, [
      ...arcPoints(HX, HY, HR + 2.5, 170, 330),
      [HX + 8, HY - 7], [HX + 2, HY - 8], [HX - 4, HY - 6], [HX - 7, HY - 1], [HX - 12, HY + 3],
    ], colour, 0);
  }
}

function accessory(g: G, kind: string, hairStyle: string, outfit: number): void {
  if (kind === 'cap') {
    box(g, HX + 4, HY - 9, 17, 5, shade(outfit), 2.5, STYLE.thinOutline);
    poly(g, [...arcPoints(HX - 1, HY - 6, HR + 0.5, 180, 360), [HX + 12, HY - 5.5], [HX - 13.5, HY - 5.5]], lighten(outfit, 0.12));
    g.fillStyle(STYLE.ink).fillCircle(HX - 1, HY - 19, 2);
  } else if (kind === 'beanie') {
    const wool = 0x3fae9a;
    lumps(g, [[HX - 1, HY - 19, 3.5]], STYLE.white, STYLE.thinOutline);
    poly(g, [...arcPoints(HX - 1, HY - 7, HR + 0.5, 180, 360), [HX + 12, HY - 6], [HX - 13.5, HY - 6]], wool);
    box(g, HX - 14.5, HY - 9, 28, 5.5, shade(wool), 2.5, STYLE.thinOutline);
  } else if (kind === 'headband') {
    const band = 0x8fe04a;
    poly(g, [[HX - 13.5, HY - 7], [HX - 4, HY - 9.5], [HX + 11.5, HY - 7.5], [HX + 12.5, HY - 4], [HX - 4, HY - 5.5], [HX - 13.5, HY - 3]], band, STYLE.thinOutline);
    poly(g, [[HX - 13, HY - 6], [HX - 20, HY - 7], [HX - 18, HY - 3]], band, STYLE.thinOutline);
    poly(g, [[HX - 13, HY - 4], [HX - 19, HY + 1], [HX - 15, HY + 2]], shade(band), STYLE.thinOutline);
  } else if (kind === 'glasses') {
    const frame = 0x2f8f9d;
    g.lineStyle(1.6, frame).strokeCircle(HX + 1.2, HY + 1, 5.6).strokeCircle(HX + 11.4, HY + 1, 4.8);
    g.lineBetween(HX - 4.4, HY, HX - 10, HY - 1.5);
  } else if (kind === 'bow') {
    const pink = 0xff7aa8;
    const big = hairStyle === 'afro';
    const x = HX - (big ? 8 : 6);
    const y = HY - (big ? 17 : hairStyle === 'none' ? 12 : 14);
    poly(g, [[x, y], [x - 9, y - 5], [x - 9, y + 5]], pink, STYLE.thinOutline);
    poly(g, [[x, y], [x + 9, y - 5], [x + 9, y + 5]], pink, STYLE.thinOutline);
    oval(g, x, y, 6, 7, shade(pink, 0.1), STYLE.thinOutline);
  }
}

function drawUpper(g: G, look: HeroLook, blinking: boolean): void {
  const skin = colourNumber(look.skinTone);
  const hair = colourNumber(look.hairColour);
  const outfit = colourNumber(look.outfitColour);
  backHair(g, look.hairStyle, hair);
  // Body, collar and the near arm.
  box(g, HX - 12, 34, 24, 18, outfit, 8);
  poly(g, [[HX - 2, 35], [HX + 8, 35], [HX + 3, 40]], lighten(outfit, 0.55), STYLE.thinOutline);
  // Head.
  oval(g, HX, HY, HR * 2, HR * 2, skin);
  oval(g, HX - 9, HY + 3, 6, 7, skin, STYLE.thinOutline); // ear
  eye(g, HX + 1.5, HY + 1, 3.4, blinking);
  eye(g, HX + 10, HY + 1, 3, blinking);
  cheek(g, HX + 1, HY + 7, 2.6);
  smile(g, HX + 6.5, HY + 5, 3.6);
  frontHair(g, look.hairStyle, hair);
  if (look.hairStyle === 'none') g.fillStyle(lighten(skin, 0.45)).fillEllipse(HX - 3, HY - 8.5, 7, 3.5);
  accessory(g, look.accessory, look.hairStyle, outfit);
  box(g, HX - 10, 38, 7, 10, lighten(outfit, 0.1), 3.5, STYLE.thinOutline);
  oval(g, HX - 6, 48.5, 6.5, 6, skin, STYLE.thinOutline);
}

function drawLeg(g: G, outfit: number): void {
  box(g, 2, 0.5, 9, 11, shade(outfit, 0.38), 3, STYLE.thinOutline);
  box(g, 1.5, 8, 11.5, 5, 0x5b3b2c, 2.5, STYLE.thinOutline); // shoe, toe to the right
}

export interface HeroTextures {
  upper: string;
  blink: string;
  leg: string;
}

/** Creates (once) the textures for a look at `k` times the in-game size. */
export function ensureHeroTextures(scene: Phaser.Scene, look: HeroLook, k = 1): HeroTextures {
  const l = cleanLook(look);
  const id = `${LOOK_FIELDS.map((f) => l[f]).join('|')}@${k}`;
  return {
    upper: paintTexture(scene, `hero-upper:${id}`, HERO_UPPER.w, HERO_UPPER.h, k, (g) => drawUpper(g, l, false)),
    blink: paintTexture(scene, `hero-blink:${id}`, HERO_UPPER.w, HERO_UPPER.h, k, (g) => drawUpper(g, l, true)),
    leg: paintTexture(scene, `hero-leg:${l.outfitColour}@${k}`, HERO_LEG.w, HERO_LEG.h, k, (g) => drawLeg(g, colourNumber(l.outfitColour))),
  };
}

/** The plain default hero under the original texture keys. */
export function paintDefaultHeroTextures(scene: Phaser.Scene): void {
  const look = defaultHero();
  paintTexture(scene, 'hero-upper', HERO_UPPER.w, HERO_UPPER.h, 1, (g) => drawUpper(g, look, false));
  paintTexture(scene, 'hero-leg', HERO_LEG.w, HERO_LEG.h, 1, (g) => drawLeg(g, colourNumber(look.outfitColour)));
}
