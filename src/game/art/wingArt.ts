/**
 * Maya's wings, for the ride a wheel of cheese gives them: two feathered wings that follow her picture
 * (art/companionArt.ts, which they leave as it is). The far one stands up behind her back; the near one lies along
 * her side, so the rider and her red scarf stay in view.
 */
import type Phaser from 'phaser';
import { canvasTexture, css, gradient, type C } from './canvas';
import { shade, STYLE } from './style';

const W = 76;
const H = 62;
/** Where the wing joins her, in its picture. */
const ROOT = { x: 66, y: 50 };

/** A wing sweeping up and back (to the left) from its root: a long leading edge and rounded feather tips. */
function outline(c: C): void {
  c.beginPath();
  c.moveTo(ROOT.x, ROOT.y);
  c.bezierCurveTo(64, 24, 40, 4, 6, 5);
  c.bezierCurveTo(1, 9, 3, 16, 12, 18);
  c.bezierCurveTo(5, 23, 9, 31, 20, 30);
  c.bezierCurveTo(14, 37, 21, 44, 32, 41);
  c.bezierCurveTo(29, 50, 39, 56, 47, 50);
  c.bezierCurveTo(50, 59, 62, 59, ROOT.x, ROOT.y);
  c.closePath();
}

export function wingTexture(scene: Phaser.Scene, far: boolean): string {
  return canvasTexture(scene, `maya-wing-${far ? 'far' : 'near'}`, W, H, (c) => {
    const white = far ? 0xe4dcfa : 0xfffdf6;
    outline(c);
    c.lineJoin = 'round';
    c.strokeStyle = css(STYLE.ink);
    c.lineWidth = 3.4;
    c.stroke();
    c.fillStyle = gradient(c, 10, 6, 60, 54, [[0, white], [0.6, white], [1, shade(white, 0.14)]]);
    c.fill();
    c.strokeStyle = css(0x8d7cc4, 0.85);
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    c.beginPath();
    for (const [x0, y0, cx, cy, x1, y1] of [[54, 30, 34, 16, 14, 17], [56, 38, 40, 28, 22, 30], [58, 44, 46, 39, 34, 41]] as const) {
      c.moveTo(x0, y0);
      c.quadraticCurveTo(cx, cy, x1, y1);
    }
    c.stroke();
  });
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

  /** `still` holds them in one place, for reduced motion. */
  constructor(scene: Phaser.Scene, private still = false) {
    const wing = (far: boolean): Phaser.GameObjects.Image =>
      scene.add.image(0, 0, wingTexture(scene, far)).setName(far ? 'maya-wing-far' : 'maya-wing-near').setVisible(false);
    this.far = wing(true);
    this.near = wing(false);
  }

  get visible(): boolean {
    return this.near.visible;
  }

  show(deltaMs: number, p: WingPose): void {
    this.clock += deltaMs;
    // A slow, soft beat: never fast enough to flicker.
    const beat = this.still ? 0 : Math.sin((this.clock / (p.flying ? 620 : 1100)) * Math.PI * 2) * (p.flying ? 15 : 5);
    const { facing, depth = 20.2, alpha = 1 } = p;
    const place = (image: Phaser.GameObjects.Image, back: number, up: number, size: number, lean: number, at: number): void => {
      // Flipped for the other way, so the origin and the turn are mirrored too.
      image
        .setFlipX(facing < 0)
        .setOrigin(facing < 0 ? 1 - ROOT.x / W : ROOT.x / W, ROOT.y / H)
        .setPosition(p.x - back * facing, p.y - up)
        .setAngle((lean + beat) * facing)
        .setScale(size)
        .setDepth(at)
        .setAlpha(alpha)
        .setVisible(true);
    };
    // Behind the rider and behind her; and along her side, under the rider's leg.
    place(this.far, -2, 50, 1.12, 14, depth - 0.3);
    place(this.near, -4, 36, 0.82, -24, depth + 0.02);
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
