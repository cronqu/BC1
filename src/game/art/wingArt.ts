/**
 * Maya's wings, for the ride a wheel of cheese gives them: two feathered wings that follow her picture
 * (art/companionArt.ts, which they leave as it is). Both rise from her shoulders behind the rider and behind her,
 * so the rider, her tail and her red scarf with its name stay in view whichever way she faces.
 */
import type Phaser from 'phaser';
import { reducedMotion } from '../motion';
import { Brush, DEFAULT_THEME, friendRim, inkOf, lightFor, paintCharacter, tones, type Pt } from './characterPaint';
import { mix, shade } from './style';

const W = 118;
const H = 104;
/** Painted at this many times the size it has in a level, so the flight scene can show it larger. */
const FINE = 2;
/** Where the wing joins her, in its picture. */
const ROOT = { x: 102, y: 88 };
const WHITE = 0xfffaf0;
/** Shade and outline lean to lilac, as on the white puffs she leaves (popPuffTexture). */
const LILAC = 0x8d7cc4;

/** The wing's arm: up from the root and back to the wrist, `t` from 0 to 1. */
const bone = (t: number): Pt => {
  const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
  return [ROOT.x * a + 104 * b + 66 * c, ROOT.y * a + 42 * b + 30 * c];
};

/** One feather from `from`, `long` and `wide`, pointing at `degrees` (180 is straight back, less is upward). */
function feather(b: Brush, [x, y]: Pt, degrees: number, long: number, wide: number, colour: number): void {
  const a = (degrees * Math.PI) / 180;
  const at = (along: number, across: number): string =>
    `${(x + Math.cos(a) * along + Math.sin(a) * across).toFixed(2)} ${(y - Math.sin(a) * along - Math.cos(a) * across).toFixed(2)}`;
  const h = wide / 2;
  const xs = [x, x + Math.cos(a) * long];
  const ys = [y, y - Math.sin(a) * long];
  b.shape(
    `M${at(-2, -h * 0.7)} C${at(long * 0.4, -h * 1.1)} ${at(long * 0.75, -h * 1.2)} ${at(long * 0.95, -h * 0.55)} Q${at(long * 1.04, 0)} ${at(long * 0.93, h * 0.6)} C${at(long * 0.75, h * 1.2)} ${at(long * 0.4, h * 1.1)} ${at(-2, h * 0.7)}Z`,
    [Math.min(...xs) - h, Math.min(...ys) - h, Math.abs(xs[1] - xs[0]) + wide, Math.abs(ys[1] - ys[0]) + wide],
    colour,
    { line: 2, rim: 0, bounce: 0, detail: () => b.line(`M${at(long * 0.3, 0)} L${at(long * 0.86, 0)}`, mix(colour, LILAC, 0.6), 0.9, 0.7) },
  );
}

/** A wing sweeping up and back (to the left) from its root: long feathers, a row of short ones, then its rounded arm. */
export function wingTexture(scene: Phaser.Scene, far: boolean): string {
  const light = lightFor(DEFAULT_THEME);
  return paintCharacter(scene, `maya-wing-${far ? 'far' : 'near'}`, W, H, FINE, light, (b) => {
    const white = far ? mix(WHITE, LILAC, 0.26) : WHITE;
    const { c } = b;
    // The longest are at the wrist and point up and back; the ones by her side are short and hang down a little.
    const row = (n: number, from: number, to: number, long0: number, long1: number, wide: number, colour: number): void => {
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        feather(b, bone(from + (to - from) * t), 214 - t * 58, long0 + (long1 - long0) * t, wide, colour);
      }
    };
    row(6, 0.14, 1, 26, 46, 16, white);
    row(5, 0.16, 0.96, 15, 24, 14.5, far ? shade(white, 0.02) : mix(white, 0xffffff, 0.5));
    const spine = Array.from({ length: 13 }, (_, i) => bone(i / 12)).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
    b.line(`M${spine}`, inkOf(white), 10.4);
    b.line(`M${spine}`, tones(white, light).base, 8.2);
    c.save();
    c.translate(1.2, -1.2);
    b.line(`M${spine}`, 0xffffff, 3, far ? 0.45 : 0.9);
    c.restore();
  }, false, friendRim(light));
}

export interface WingPose {
  /** Maya's middle and the ground under her paws, as her own picture is placed. */
  x: number;
  y: number;
  facing: 1 | -1;
  /** In the air: the wings beat further and faster. */
  flying: boolean;
  depth?: number;
  alpha?: number;
}

export class MayaWings {
  private far: Phaser.GameObjects.Image;
  private near: Phaser.GameObjects.Image;
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    const wing = (far: boolean): Phaser.GameObjects.Image =>
      scene.add.image(0, 0, wingTexture(scene, far)).setName(far ? 'maya-wing-far' : 'maya-wing-near').setVisible(false);
    this.far = wing(true);
    this.near = wing(false);
  }

  get visible(): boolean {
    return this.near.visible;
  }

  /** How the near wing is turned, for the development test hooks. */
  get angle(): number {
    return this.near.angle;
  }

  show(deltaMs: number, p: WingPose): void {
    this.clock += deltaMs;
    // A slow, soft beat: never fast enough to flicker. Held still with reduced motion.
    const beat = reducedMotion() ? 0 : Math.sin((this.clock / (p.flying ? 620 : 1100)) * Math.PI * 2) * (p.flying ? 15 : 5);
    const { facing, depth = 20.2, alpha = 1 } = p;
    const place = (image: Phaser.GameObjects.Image, back: number, up: number, size: number, lean: number, at: number): void => {
      // Flipped for the other way, so the origin and the turn are mirrored too.
      image
        .setFlipX(facing < 0)
        .setOrigin(facing < 0 ? 1 - ROOT.x / W : ROOT.x / W, ROOT.y / H)
        .setPosition(p.x - back * facing, p.y - up)
        .setAngle(lean * facing)
        .setScale(size / FINE)
        .setDepth(at)
        .setAlpha(alpha)
        .setVisible(true);
    };
    // Both behind the rider and behind her; the far one stands a little higher and further forward.
    place(this.far, -4, 46, 0.8, 9 + beat * 0.7, depth - 0.32);
    place(this.near, 5, 43, 0.9, -16 + beat * 0.9, depth - 0.3);
  }

  hide(): void {
    this.far.setVisible(false);
    this.near.setVisible(false);
  }

  destroy(): void {
    this.far.destroy();
    this.near.destroy();
  }
}
