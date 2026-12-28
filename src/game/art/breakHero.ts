/**
 * The hero standing large and leading a move: the same hero (heroArt.ts paints the legs, back hair, tunic and
 * head), with arms and eyes drawn afresh each frame from a pose (breakPoses.ts).
 */
import Phaser from 'phaser';
import type { HeroLook } from '../../rules/types';
import { DEFAULT_THEME, inkOf } from './characterPaint';
import type { Arm, Pose } from './breakPoses';
import { HERO_UPPER, colourNumber, ensureHeroParts, ensureHeroTextures, setHeroLight } from './heroArt';
import { STYLE, lighten } from './style';

const HIP_X = 6;
/** Feet-relative places in design pixels: the hips, the neck and the shoulders. */
const HIP_Y = -12;
const NECK_Y = -27;
const SHOULDER = { left: { x: -8, y: -23 }, right: { x: 9, y: -23 } };
const EYES = [{ x: 1.5, y: -36, r: 3.4 }, { x: 10, y: -36, r: 3 }];
const EYE_INK = 0x24163a;
const BOTTOM = -HERO_UPPER.lift;

export class BreakHero {
  readonly root: Phaser.GameObjects.Container;
  private legL: Phaser.GameObjects.Image;
  private legR: Phaser.GameObjects.Image;
  private upper: Phaser.GameObjects.Container;
  private heads: Phaser.GameObjects.Container[];
  private torso: Phaser.GameObjects.Image;
  private eyes: Phaser.GameObjects.Graphics;
  private behind: Phaser.GameObjects.Graphics;
  private front: Phaser.GameObjects.Graphics;
  private readonly sleeve: number;
  private readonly skin: number;

  constructor(scene: Phaser.Scene, look: HeroLook, x: number, y: number, private k: number) {
    setHeroLight(DEFAULT_THEME);
    const textures = ensureHeroTextures(scene, look, k);
    const parts = ensureHeroParts(scene, look, k);
    this.sleeve = lighten(colourNumber(look.outfitColour), 0.08);
    this.skin = colourNumber(look.skinTone);
    const image = (key: string, ix: number, iy: number) => scene.add.image(ix * k, iy * k, key).setOrigin(0.5, 1);
    this.legL = image(textures.leg, -HIP_X, 0);
    this.legR = image(textures.leg, HIP_X, 0);
    this.torso = image(parts.torso, 0, BOTTOM - HIP_Y);
    this.eyes = scene.add.graphics();
    this.behind = scene.add.graphics();
    this.front = scene.add.graphics();
    const head = (children: Phaser.GameObjects.GameObject[]) => scene.add.container(0, (NECK_Y - HIP_Y) * k, children);
    this.heads = [head([image(parts.back, 0, BOTTOM - NECK_Y)]), head([image(parts.head, 0, BOTTOM - NECK_Y), this.eyes])];
    this.upper = scene.add.container(0, HIP_Y * k, [this.heads[0], this.behind, this.torso, this.heads[1], this.front]);
    this.root = scene.add.container(x, y, [this.legL, this.legR, this.upper]);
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
    this.legL.y = -pose.liftL * k;
    this.legR.y = -pose.liftR * k;
    this.upper.setRotation(Phaser.Math.DegToRad(pose.lean));
    this.torso.setScale(pose.chest, 1);
    for (const head of this.heads) head.setPosition(pose.headX * k, (NECK_Y - HIP_Y) * k).setRotation(Phaser.Math.DegToRad(pose.headTilt));
    this.drawEyes(pose);
    this.behind.clear();
    this.front.clear();
    const g = pose.armsBehind ? this.behind : this.front;
    this.drawArm(g, SHOULDER.left, pose.armL, pose);
    this.drawArm(g, SHOULDER.right, pose.armR, pose);
    if (pose.bottle !== null) this.drawBottle(pose.armR, pose.bottle);
    if (pose.thumbUp) this.drawThumb(pose.armR);
  }

  private drawArm(g: Phaser.GameObjects.Graphics, shoulder: { x: number; y: number }, [ex, ey, hx, hy]: Arm, pose: Pose): void {
    const k = this.k;
    const px = (x: number) => x * k;
    const py = (y: number) => (y - HIP_Y) * k;
    const sx = shoulder.x + pose.shoulderX;
    const sy = shoulder.y + pose.shoulderY;
    const points: [number, number][] = [[sx, sy], [ex, ey], [hx, hy]];
    for (const [width, colour] of [[7.6, inkOf(this.sleeve)], [5.4, this.sleeve]] as const) {
      g.lineStyle(width * k, colour);
      g.fillStyle(colour);
      for (let i = 0; i < 2; i++) g.lineBetween(px(points[i][0]), py(points[i][1]), px(points[i + 1][0]), py(points[i + 1][1]));
      for (const [x, y] of points) g.fillCircle(px(x), py(y), (width / 2) * k);
    }
    const r = 3.5;
    g.fillStyle(this.skin).fillCircle(px(hx), py(hy), r * k);
    g.lineStyle(1.3 * k, inkOf(this.skin)).strokeCircle(px(hx), py(hy), r * k);
  }

  /** A water bottle in the right hand, tipped up to the mouth as `tip` goes from 0 to 1. */
  private drawBottle([, , hx, hy]: Arm, tip: number): void {
    const k = this.k;
    const g = this.front;
    g.save();
    g.translateCanvas(hx * k, (hy - HIP_Y) * k);
    g.rotateCanvas(-tip * 1.75);
    g.fillStyle(0xd8f1ff).fillRoundedRect(-3.5 * k, -11 * k, 7 * k, 14 * k, 2 * k);
    g.fillStyle(0x2f9be8).fillRect(-3.5 * k, -5 * k, 7 * k, 7 * k);
    g.lineStyle(1.2 * k, STYLE.ink).strokeRoundedRect(-3.5 * k, -11 * k, 7 * k, 14 * k, 2 * k);
    g.fillStyle(0xd62f3a).fillRect(-2 * k, -14 * k, 4 * k, 3 * k);
    g.restore();
  }

  private drawThumb([, , hx, hy]: Arm): void {
    const k = this.k;
    const x = hx * k;
    const y = (hy - HIP_Y) * k;
    this.front.fillStyle(this.skin).fillRoundedRect(x - 1.5 * k, y - 8 * k, 3.2 * k, 7 * k, 1.5 * k);
    this.front.lineStyle(k, inkOf(this.skin)).strokeRoundedRect(x - 1.5 * k, y - 8 * k, 3.2 * k, 7 * k, 1.5 * k);
  }

  private drawEyes(pose: Pose): void {
    const k = this.k;
    const g = this.eyes;
    g.clear();
    for (const eye of EYES) {
      const x = eye.x * k;
      const y = (eye.y - NECK_Y) * k;
      const r = eye.r * k;
      if (pose.closed) {
        g.lineStyle(1.5 * k, EYE_INK).beginPath().arc(x, y + r * 0.5, r * 0.9, Math.PI * 1.15, Math.PI * 1.85).strokePath();
        if (pose.squeeze) {
          g.lineStyle(0.7 * k, EYE_INK);
          for (const dx of [-0.8, 0, 0.8]) g.lineBetween(x + r * dx, y + r * 0.6, x + r * dx * 1.35, y + r * 1.15);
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
