/**
 * The hero standing large and leading a move: the same hero (heroArt.ts paints the legs, back hair, tunic and
 * head), with arms and eyes drawn afresh each frame from a pose (breakPoses.ts) and painted hands (handArt.ts).
 */
import Phaser from 'phaser';
import type { HeroLook } from '../../rules/types';
import { css } from './canvas';
import { DEFAULT_THEME, inkOf, lightFor, paintCharacter } from './characterPaint';
import type { Arm, ArmLayer, Hand, Pose } from './breakPoses';
import { HAND, handTexture, limbPath, tube } from './handArt';
import { HERO_UPPER, colourNumber, ensureHeroParts, ensureHeroTextures, setHeroLight } from './heroArt';
import { STYLE, lighten, shade } from './style';

const HIP_X = 6;
/** Feet-relative places in design pixels: the hips, the neck, the tunic's hem and the shoulders. */
const HIP_Y = -12;
const NECK_Y = -27;
const HEM_Y = -10;
const SHOULDER = { left: { x: -8, y: -23 }, right: { x: 9, y: -23 } };
const EYES = [{ x: 1.5, y: -36, r: 3.4 }, { x: 10, y: -36, r: 3 }];
const EYE_INK = 0x24163a;
const BOTTOM = -HERO_UPPER.lift;
/** The leg picture's height. */
const LEG_H = 14;
const KNEE = { left: -5, right: 4, line: 1.6 };
/** Hands are drawn a little larger than on the small hero, and a thumbs-up larger again: they are what to copy. */
const HAND_SIZE = 1.08;
const THUMB_SIZE = 1.5;
const BOTTLE = { w: 14, h: 24, x: 7, y: 15 } as const;

/** A water bottle, the drinking spout at the top; the hand holds it about (0, 0). */
function bottleTexture(scene: Phaser.Scene, k: number): string {
  return paintCharacter(scene, `break-bottle@${k}`, BOTTLE.w, BOTTLE.h, k, lightFor(DEFAULT_THEME), (b) => {
    const { c } = b;
    c.translate(BOTTLE.x, BOTTLE.y);
    b.box(-1.5, -13.4, 3, 4, 1, 0xf4f7ff, { line: 1.3, rim: 0 });
    b.box(-3.9, -9.4, 7.8, 16.4, 2.6, 0xc9ecff, {
      line: 1.6,
      detail: () => {
        c.fillStyle = css(0x2f9be8);
        c.fillRect(-4, -4.6, 8, 12);
        c.fillStyle = css(0x7cc8f8);
        c.fillRect(-4, -4.6, 8, 1);
        b.line('M2 -7 V4.6', 0xffffff, 1.1, 0.75);
      },
    });
    b.box(-3.2, -11, 6.4, 3, 1.1, 0xd62f3a, { line: 1.3, rim: 0.4 });
  });
}

/** One arm: its sleeve, drawn afresh, and its hand. */
interface Limb {
  box: Phaser.GameObjects.Container;
  sleeve: Phaser.GameObjects.Graphics;
  hand: Phaser.GameObjects.Image;
  held: Hand | null;
  layer: ArmLayer | null;
}

export class BreakHero {
  readonly root: Phaser.GameObjects.Container;
  private legL: Phaser.GameObjects.Image;
  private legR: Phaser.GameObjects.Image;
  private knees: Phaser.GameObjects.Graphics;
  private upper: Phaser.GameObjects.Container;
  private heads: Phaser.GameObjects.Container[];
  private torso: Phaser.GameObjects.Image;
  private eyes: Phaser.GameObjects.Graphics;
  private marks: Phaser.GameObjects.Graphics;
  private bottle: Phaser.GameObjects.Image;
  private armL: Limb;
  private armR: Limb;
  private readonly sleeve: number;
  private readonly trim: number;
  private readonly skin: number;
  private readonly legInk: number;

  constructor(private scene: Phaser.Scene, look: HeroLook, x: number, y: number, private k: number) {
    setHeroLight(DEFAULT_THEME);
    const textures = ensureHeroTextures(scene, look, k);
    const parts = ensureHeroParts(scene, look, k);
    this.sleeve = lighten(colourNumber(look.outfitColour), 0.08);
    this.trim = lighten(colourNumber(look.outfitColour), 0.55);
    this.skin = colourNumber(look.skinTone);
    this.legInk = inkOf(shade(colourNumber(look.outfitColour), 0.3));
    const image = (key: string, ix: number, iy: number) => scene.add.image(ix * k, iy * k, key).setOrigin(0.5, 1);
    this.legL = image(textures.leg, -HIP_X, 0);
    this.legR = image(textures.leg, HIP_X, 0);
    this.torso = image(parts.torso, 0, BOTTOM - HIP_Y);
    this.eyes = scene.add.graphics();
    this.knees = scene.add.graphics();
    this.marks = scene.add.graphics();
    this.bottle = scene.add.image(0, 0, bottleTexture(scene, k)).setOrigin(BOTTLE.x / BOTTLE.w, BOTTLE.y / BOTTLE.h);
    this.armL = this.limb();
    this.armR = this.limb();
    // The bottle is in the right hand, in front of the sleeve and behind the fingers.
    this.armR.box.addAt(this.bottle, 1);
    const head = (children: Phaser.GameObjects.GameObject[]) => scene.add.container(0, (NECK_Y - HIP_Y) * k, children);
    this.heads = [head([image(parts.back, 0, BOTTOM - NECK_Y)]), head([image(parts.head, 0, BOTTOM - NECK_Y), this.eyes])];
    this.upper = scene.add.container(0, HIP_Y * k, [this.heads[0], this.torso, this.armL.box, this.armR.box, this.heads[1], this.marks]);
    this.root = scene.add.container(x, y, [this.legL, this.legR, this.upper, this.knees]);
  }

  private limb(): Limb {
    const sleeve = this.scene.add.graphics();
    const hand = this.scene.add.image(0, 0, handTexture(this.scene, 'rest', this.skin, this.k)).setOrigin(HAND.x / HAND.w, HAND.y / HAND.h);
    return { box: this.scene.add.container(0, 0, [sleeve, hand]), sleeve, hand, held: null, layer: null };
  }

  /** A place on the hero (design pixels from the feet) on the screen, lean and all. */
  at(x: number, y: number): { x: number; y: number } {
    const a = this.upper.rotation;
    const dx = x * this.k;
    const dy = (y - HIP_Y) * this.k;
    return { x: this.root.x + dx * Math.cos(a) - dy * Math.sin(a), y: this.root.y + HIP_Y * this.k + dx * Math.sin(a) + dy * Math.cos(a) };
  }

  show(pose: Pose): void {
    const k = this.k;
    this.knees.clear();
    this.placeLeg(this.legL, pose.liftL);
    this.placeLeg(this.legR, pose.liftR);
    this.upper.setRotation(Phaser.Math.DegToRad(pose.lean));
    // The top of the tunic goes up and down with the shoulders.
    this.torso.setScale(pose.chest, 1 - pose.shoulderY * 0.028);
    for (const head of this.heads) head.setPosition(pose.headX * k, (NECK_Y - HIP_Y) * k).setRotation(Phaser.Math.DegToRad(pose.headTilt));
    this.drawEyes(pose);
    this.drawArm(this.armL, -1, pose.armL, pose.handL, null, pose.layerL, pose);
    this.drawArm(this.armR, 1, pose.armR, pose.handR, pose.turnR, pose.layerR, pose);
    this.bottle.setVisible(pose.bottle !== null);
    if (pose.bottle !== null) {
      // Tipped up to the mouth as `bottle` goes from 0 to 1.
      const { x, y } = this.armR.hand;
      this.bottle.setPosition(x, y).setRotation(-pose.bottle * 1.75);
      this.armR.hand.setRotation(-pose.bottle * 1.75);
    }
    this.marks.clear();
    if (pose.arrow) this.drawArrow(pose.arrow);
  }

  /** A lifted leg comes up in front of the tunic, knee first. */
  private placeLeg(leg: Phaser.GameObjects.Image, lift: number): void {
    const k = this.k;
    leg.y = -lift * k;
    const front = lift > 0.05;
    if (front !== this.root.getIndex(leg) > this.root.getIndex(this.upper)) {
      if (front) this.root.moveAbove<Phaser.GameObjects.GameObject>(leg, this.upper);
      else this.root.moveBelow<Phaser.GameObjects.GameObject>(leg, this.upper);
    }
    // It rises out from under the hem: the part still behind the tunic is left out.
    const top = -lift - LEG_H;
    const from = Phaser.Math.Clamp((HEM_Y - lift * 1.6 - top) / LEG_H, 0, 1);
    if (front && from > 0) {
      leg.setCrop(0, from * leg.frame.height, leg.frame.width, leg.frame.height);
      // The cut edge gets the leg's outline.
      const y = (top + from * LEG_H) * k;
      this.knees.lineStyle(KNEE.line * k, this.legInk).lineBetween(leg.x + KNEE.left * k, y, leg.x + KNEE.right * k, y);
    } else leg.setCrop();
  }

  private setLayer(limb: Limb, layer: ArmLayer): void {
    if (limb.layer === layer) return;
    limb.layer = layer;
    if (layer === 'behind') this.upper.moveBelow<Phaser.GameObjects.GameObject>(limb.box, this.torso);
    else this.upper.moveAbove<Phaser.GameObjects.GameObject>(limb.box, layer === 'middle' ? this.torso : this.heads[1]);
  }

  private drawArm(limb: Limb, side: 1 | -1, [ex, ey, hx, hy]: Arm, hand: Hand, turn: number | null, layer: ArmLayer, pose: Pose): void {
    const k = this.k;
    this.setLayer(limb, layer);
    const shoulder = side < 0 ? SHOULDER.left : SHOULDER.right;
    const on = (x: number, y: number) => ({ x: x * k, y: (y - HIP_Y) * k });
    // Lifted shoulders come out beside the chin, where they can be seen.
    const start = on(shoulder.x + pose.shoulderX + side * Math.max(0, -pose.shoulderY) * 0.5, shoulder.y + pose.shoulderY);
    const elbow = on(ex, ey);
    const wrist = on(hx, hy);
    const along = Math.atan2(wrist.y - elbow.y, wrist.x - elbow.x);
    // The sleeve stops at the wrist, with a trimmed cuff; the hand goes on from there.
    const back = (d: number) => ({ x: wrist.x - Math.cos(along) * d * k, y: wrist.y - Math.sin(along) * d * k });
    const g = limb.sleeve.clear();
    tube(g, limbPath(start, elbow, back(3.4)), 6.1 * k, 5.3 * k, 2.3 * k, this.sleeve);
    tube(g, [back(3.7), back(2.9)], 5.4 * k, 5.4 * k, 1.8 * k, this.trim);

    if (limb.held !== hand) limb.hand.setTexture(handTexture(this.scene, hand, this.skin, k));
    limb.held = hand;
    const size = hand === 'thumb' ? THUMB_SIZE : HAND_SIZE;
    // The pictures have the thumb on the left: inwards on the raised right hand, and turned over for the left.
    const down = hand === 'rest' || hand === 'fist' ? Math.sin(along) > 0 : false;
    limb.hand
      .setPosition(wrist.x, wrist.y)
      .setRotation(turn === null ? along + Math.PI / 2 : Phaser.Math.DegToRad(turn))
      .setScale(size * (side < 0 !== down ? -1 : 1), size);
  }

  /** A cartoon arrow beside a move whose way is hard to see: the shoulders' backward roll, or the chin going straight back. */
  private drawArrow(kind: 'roll' | 'back'): void {
    const k = this.k;
    const y = (at: number) => (at - HIP_Y) * k;
    if (kind === 'back') {
      const at = -35;
      this.arrow([{ x: -19 * k, y: y(at) }, { x: -27 * k, y: y(at) }]);
      return;
    }
    // Up, back (to the left: the hero faces right) and down, over each shoulder.
    for (const [cx, r] of [[-20, 5], [21, 5]]) {
      this.arrow(Array.from({ length: 11 }, (_, i) => {
        const a = (20 - i * 20) * (Math.PI / 180);
        return { x: (cx + Math.cos(a) * r) * k, y: y(-27 + Math.sin(a) * r) };
      }));
    }
  }

  private arrow(path: { x: number; y: number }[]): void {
    const k = this.k;
    const g = this.marks;
    const [before, end] = path.slice(-2);
    const a = Math.atan2(end.y - before.y, end.x - before.x);
    const tip = (grow: number) => [0, 2.45, -2.45].map((turn) => {
      const r = (turn ? 3.7 : 3) + grow;
      return new Phaser.Math.Vector2(end.x + Math.cos(a + turn) * r * k, end.y + Math.sin(a + turn) * r * k);
    });
    for (const [width, grow, colour] of [[3.6, 1.1, STYLE.ink], [1.8, 0, 0xfff3c4]] as const) {
      g.fillStyle(colour);
      path.forEach((p, i) => {
        g.fillCircle(p.x, p.y, (width / 2) * k);
        if (i) g.lineStyle(width * k, colour).lineBetween(path[i - 1].x, path[i - 1].y, p.x, p.y);
      });
      g.fillPoints(tip(grow), true);
    }
  }

  private drawEyes(pose: Pose): void {
    const k = this.k;
    const g = this.eyes;
    g.clear();
    for (const [i, eye] of EYES.entries()) {
      const x = eye.x * k;
      const y = (eye.y - NECK_Y) * k;
      const r = eye.r * k;
      if (pose.closed) {
        const stroke = (width: number, points: [number, number][]): void => {
          g.fillStyle(EYE_INK);
          points.forEach(([px, py], n) => {
            g.fillCircle(x + px * r, y + py * r, (width / 2) * k);
            if (n) g.lineStyle(width * k, EYE_INK).lineBetween(x + points[n - 1][0] * r, y + points[n - 1][1] * r, x + px * r, y + py * r);
          });
        };
        if (pose.squeeze) {
          // Squeezed shut: two small arrowheads towards the nose.
          const s = i ? -1 : 1;
          stroke(1.5, [[-0.62 * s, -0.5], [0.62 * s, 0.1], [-0.62 * s, 0.7]]);
        } else {
          stroke(1.5, Array.from({ length: 9 }, (_, n): [number, number] => {
            const a = Math.PI * (1.12 + n * 0.095);
            return [Math.cos(a) * 0.92, 0.62 + Math.sin(a) * 0.92];
          }));
        }
        continue;
      }
      g.fillStyle(EYE_INK).fillCircle(x, y, r + 0.75 * k);
      g.fillStyle(0xffffff).fillCircle(x, y, r);
      const px = x + r * (0.14 + pose.eyeX * 0.34);
      const py = y + r * (0.04 + pose.eyeY * 0.36);
      g.fillStyle(0x1a1030).fillCircle(px, py, r * 0.56);
      g.fillStyle(0xffffff).fillCircle(px + r * 0.18, py - r * 0.22, r * 0.2);
    }
  }
}
