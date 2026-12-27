/**
 * The hiding place in front of Maya while she waits: the cover itself, the rustle it gives and the little
 * "Woof!" that rises from it with each bark (so the hunt works with the sound off too). This is the one
 * adapter between the level and the cover's art (art/companionCovers.ts).
 */
import type Phaser from 'phaser';
import { MAYA_COVER, mayaCoverRustle, mayaCoverTexture, woofMarkRise, woofMarkTexture } from '../art/companionCovers';
import type { ThemeId } from '../art/style';
import { DARK_DEPTH } from './dark';

const C = MAYA_COVER;

export interface Cover {
  /** A bark: the cover shakes and a "Woof!" rises from it. */
  woof(): void;
  /** She has been found: it shakes as she leaps out. */
  open(): void;
  /** Once a frame. */
  update(ms: number): void;
  /** True for the first moment of a bark, while she is heard behind the cover. */
  readonly barking: boolean;
  /** For the test hooks. */
  readonly rect: { x: number; y: number; w: number; h: number };
  readonly woofs: number;
  /** How far up the picture stack the "Woof!" is drawn, and the dark over the level if it has one. */
  readonly markDepth: number;
  readonly darkDepth: number | null;
}

const BARKING_MS = 400;

/** The snow wall sits closest round her: a full rustle there would show her. */
const RUSTLE: Partial<Record<ThemeId, number>> = { ice: 0.4 };

export function makeCover(scene: Phaser.Scene, theme: ThemeId, x: number, y: number, dark: boolean): Cover {
  const still = RUSTLE[theme] ?? 1;
  const box = scene.add.image(x, y, mayaCoverTexture(scene, theme)).setOrigin(C.originX, C.originY).setDepth(14.6).setName('maya-cover');
  // Above the dark, so the hunt works there with the sound off too. Never flipped: it is a word.
  const mark = scene.add.image(x, y - C.markY, woofMarkTexture(scene)).setDepth(dark ? DARK_DEPTH + 0.2 : 20.4).setName('maya-woof').setVisible(false);
  let woofs = 0;
  let shaking = Number.POSITIVE_INFINITY; // ms since the last shake began,
  let calling = Number.POSITIVE_INFINITY; // and since the last bark
  return {
    rect: { x: x - C.half, y: y - C.tall, w: C.half * 2, h: C.tall },
    get woofs() {
      return woofs;
    },
    markDepth: mark.depth,
    darkDepth: dark ? DARK_DEPTH : null,
    get barking() {
      return calling < BARKING_MS;
    },
    woof() {
      woofs += 1;
      shaking = 0;
      calling = 0;
    },
    open() {
      shaking = 0;
      calling = Number.POSITIVE_INFINITY;
      mark.setVisible(false);
    },
    update(ms: number) {
      shaking += ms;
      calling += ms;
      const r = mayaCoverRustle(shaking);
      box.setPosition(x + r.x * still, y).setAngle(r.angle * still).setScale(1 + (r.scaleX - 1) * still, 1 + (r.scaleY - 1) * still);
      const m = woofMarkRise(calling);
      mark.setPosition(x, y - C.markY + m.y).setScale(m.scale).setAlpha(m.alpha).setVisible(m.alpha > 0);
    },
  };
}
