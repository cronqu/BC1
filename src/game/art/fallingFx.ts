/**
 * Pictures for the Falling world, drawn in code (see the style sheet in style.ts):
 * the hero's leaf glider and its air streaks, the soft cloud along the top edge and the puff of wind.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, circle, css, ellipse, gradient, grain, random } from './canvas';
import { edge, STYLE } from './style';
import { calm } from '../motion';

// Fresh leaf greens and pale sky air: no coin gold and no hazard colours.
const LEAF = { lit: 0xa8e06a, mid: 0x55b556, deep: 0x23784e, vein: 0xd9f5a8, vine: 0x3f7a46 };
const AIR = { white: 0xffffff, shade: 0xbfd6f2, line: 0x8fb0dc };

const GLIDER = { w: 84, h: 64 };
/** The bottom of the glider's strings, this far above the feet: the hero's hands. */
const HANDS = 18;

/** One broad leaf held overhead like a sail, with a vine down each side to the hands, clear of the face. */
function leafTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'fallingfx-leaf', GLIDER.w, GLIDER.h, (c) => {
    const { w, h } = GLIDER;
    const mid = w / 2;
    c.lineCap = 'round';
    c.strokeStyle = css(LEAF.vine);
    c.lineWidth = 2;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(mid + side * 30, 23);
      c.quadraticCurveTo(mid + side * 27, h - 22, mid + side * 12, h - 2);
      c.stroke();
    }
    const shape = (): void => {
      c.beginPath();
      c.moveTo(3, 26);
      c.quadraticCurveTo(14, 2, mid, 3);
      c.quadraticCurveTo(w - 14, 2, w - 3, 26);
      // A scalloped underside.
      c.quadraticCurveTo(w - 15, 17, w - 24, 25);
      c.quadraticCurveTo(mid + 9, 15, mid, 24);
      c.quadraticCurveTo(mid - 9, 15, 24, 25);
      c.quadraticCurveTo(15, 17, 3, 26);
      c.closePath();
    };
    shape();
    c.fillStyle = gradient(c, 0, 3, 0, 27, [[0, LEAF.lit], [0.55, LEAF.mid], [1, LEAF.deep]]);
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = css(LEAF.vein, 0.85);
    c.lineWidth = 1.6;
    c.beginPath();
    for (const [x, y] of [[9, 23], [23, 24], [w - 23, 24], [w - 9, 23]]) {
      c.moveTo(mid, 4);
      c.quadraticCurveTo((x + mid) / 2, 6, x, y);
    }
    c.moveTo(mid, 4);
    c.lineTo(mid, 24);
    c.stroke();
    ellipse(c, mid - 17, 9, 14, 4, css(STYLE.white, 0.28));
    grain(c, w, h, 0.18);
    c.restore();
    shape();
    c.strokeStyle = css(edge(LEAF.mid, 0.6));
    c.lineWidth = STYLE.outline;
    c.stroke();
  });
}

const streakTexture = (scene: Phaser.Scene): string =>
  canvasTexture(scene, 'fallingfx-streak', 4, 34, (c) => {
    c.fillStyle = gradient(c, 0, 0, 0, 34, [[0, AIR.white, 0], [0.55, AIR.white, 0.9], [1, AIR.white, 0]]);
    c.fillRect(1, 0, 2, 34);
  });

/** The glider above the hero's head, with air streaks rising past while it is open. */
export function gliderView(scene: Phaser.Scene): {
  readonly visible: boolean;
  update(on: boolean, x: number, feetY: number, vx: number, ms: number, size?: number): void;
} {
  const leaf = scene.add.image(0, 0, leafTexture(scene)).setOrigin(0.5, 1).setDepth(20.5).setVisible(false);
  const key = streakTexture(scene);
  const streaks = Array.from({ length: 6 }, () => scene.add.image(0, 0, key).setDepth(19.5).setVisible(false));
  const OPEN_MS = 130;
  let open = 0;
  let clock = 0;
  return {
    get visible() {
      return leaf.visible;
    },
    update(on, x, feetY, vx, ms, size = 1): void {
      clock += ms;
      open = on ? Math.min(1, open + ms / OPEN_MS) : 0;
      const tilt = Math.max(-1, Math.min(1, vx / CONFIG.player.runSpeed)) * 9 + calm(Math.sin(clock / 260) * 3);
      leaf
        .setVisible(on)
        .setPosition(x, feetY - HANDS)
        .setScale((0.4 + open * 0.6) * size, (0.6 + open * 0.4) * size)
        .setAngle(tilt);
      streaks.forEach((s, i) => {
        const k = (clock / 520 + i * 0.37) % 1;
        const side = i % 2 ? 1 : -1;
        s.setVisible(on && calm(1) > 0) // reduced motion: no streaks rushing past
          .setPosition(x + side * (24 + ((i * 13) % 26)), feetY + 18 - k * 96)
          .setAlpha(Math.sin(k * Math.PI) * 0.85);
      });
    },
  };
}

const CLOUD = { w: 256, h: 76 };

/** A strip of round soft puffs, solid at the top, that repeats from side to side. */
function cloudTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'fallingfx-cloud', CLOUD.w, CLOUD.h, (c) => {
    const rand = random(91);
    const puffs = Array.from({ length: 9 }, (_, i) => ({ x: (i * CLOUD.w) / 9 + rand() * 12, r: 19 + rand() * 13, y: 16 + rand() * 12 }));
    for (const [colour, grow, drop] of [[AIR.line, 2.5, 3], [AIR.shade, 0, 0], [AIR.white, -4, -5]] as const) {
      c.fillStyle = css(colour, 0.95);
      c.fillRect(0, 0, CLOUD.w, 18 + drop);
      for (const p of puffs) for (const shift of [-CLOUD.w, 0, CLOUD.w]) circle(c, p.x + shift, p.y + drop, p.r + grow, css(colour, 0.95));
    }
  });
}

/** The soft cloud band that marks the top edge. It comes down a little and brightens as the hero nears it. */
export function cloudEdge(scene: Phaser.Scene): {
  readonly alpha: number;
  update(on: boolean, near: number, width: number, clockMs: number, ms: number): void;
} {
  const band = scene.add.tileSprite(0, 0, 16, CLOUD.h, cloudTexture(scene)).setOrigin(0).setScrollFactor(0).setDepth(23).setAlpha(0);
  return {
    get alpha() {
      return band.alpha;
    },
    update(on, near, width, clockMs, ms): void {
      const target = on ? 0.55 + near * 0.45 : 0;
      const step = ms / 300;
      band.alpha += Math.max(-step, Math.min(step, target - band.alpha));
      if (band.width !== width) band.width = width;
      band.tilePositionX = calm(clockMs / 45); // with reduced motion on it does not drift or bob
      // Mostly out of sight until the hero is close.
      band.setVisible(band.alpha > 0.01).setY(-30 + near * 24 + calm(Math.sin(clockMs / 420) * 2));
    },
  };
}

/** A quick downward swirl of air around the hero's head. */
export function gustPuff(scene: Phaser.Scene, x: number, y: number): void {
  const streak = streakTexture(scene);
  for (let i = 0; i < 9; i++) {
    const s = scene.add.image(x + (i - 4) * 9, y - 26 - (i % 3) * 8, streak).setDepth(22);
    scene.tweens.add({ targets: s, y: s.y + 74, alpha: 0, duration: 380, delay: (i % 3) * 30, onComplete: () => s.destroy() });
  }
  const cloud = cloudTexture(scene);
  const puff = scene.add.image(x, y - 14, cloud).setScale(0.36, 0.5).setFlipY(true).setDepth(22).setAlpha(0.9);
  scene.tweens.add({ targets: puff, y: y + 18, scaleX: 0.52, alpha: 0, duration: 420, onComplete: () => puff.destroy() });
}
