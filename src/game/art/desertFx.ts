/**
 * Pictures for the Desert world's effects, drawn in code (see the style sheet in style.ts):
 * quicksand, the windsocks at each end of a storm and the streaks of dust.
 */
import type Phaser from 'phaser';
import type { QuicksandData } from '../../levels/types';
import { canvasTexture, circle, css, ellipse, gradient, grain, random, roundRect } from './canvas';
import { STYLE } from './style';
import { calm } from '../motion';

// Sand tones for these effects: browner and duller than coin gold, with no hazard colours.
const SAND = {
  crest: 0xf0d2a0,
  top: 0xcf9f6a,
  body: 0xa9744f,
  deep: 0x6d4638,
  line: 0x7a4f3a,
  dust: 0xf3dcb4,
  sock: 0x2f9fa6,
  sockPale: 0xf4ead6,
  pole: 0x7a5236,
};

const SURFACE_H = 18;
const RIPPLE = 64;

/** Soft, wavy bands that slide along the surface. */
function rippleTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'desertfx-ripple', RIPPLE, SURFACE_H, (c) => {
    c.lineCap = 'round';
    for (const [y, colour, alpha, shift] of [[4, SAND.crest, 0.9, 0], [9, SAND.line, 0.55, 0.45], [14, SAND.crest, 0.45, 0.2]] as const) {
      c.strokeStyle = css(colour, alpha);
      c.lineWidth = 2;
      c.beginPath();
      for (let x = 0; x <= RIPPLE; x += 4) {
        const wave = Math.sin((x / RIPPLE + shift) * Math.PI * 2) * 2;
        if (x === 0) c.moveTo(x, y + wave);
        else c.lineTo(x, y + wave);
      }
      c.stroke();
    }
  });
}

/** The pit itself: a sagging top, darker the deeper it goes, with slow swirls. */
function pitTexture(scene: Phaser.Scene, w: number, h: number): string {
  return canvasTexture(scene, `desertfx-pit-${w}x${h}`, w, h, (c) => {
    const rand = random(w * 31 + h);
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, SAND.top], [0.12, SAND.body], [0.75, SAND.deep], [1, SAND.deep]]);
    c.fillRect(0, 0, w, h);
    c.strokeStyle = css(SAND.crest, 0.35);
    c.lineWidth = 2;
    for (let x = 34; x < w - 20; x += 58) {
      const y = 26 + rand() * 18;
      for (const r of [15, 8]) {
        c.beginPath();
        c.ellipse(x + rand() * 8, y, r, r * 0.36, 0, rand(), Math.PI * 1.7);
        c.stroke();
      }
    }
    grain(c, w, h, 0.35);
  });
}

const bubbleTexture = (scene: Phaser.Scene): string =>
  canvasTexture(scene, 'desertfx-bubble', 16, 16, (c) => {
    circle(c, 8, 8, 6.5, css(SAND.line));
    circle(c, 8, 8, 5, css(SAND.top));
    circle(c, 6, 6, 2, css(SAND.crest));
  });

/** The quicksand from its surface to the bottom of the level. It sits in front of the player, hiding their feet. */
export function quicksandView(scene: Phaser.Scene, q: QuicksandData, levelHeight: number): { update(ms: number): void } {
  const h = levelHeight - q.y;
  scene.add.image(q.x, q.y, pitTexture(scene, q.w, h)).setOrigin(0).setDepth(21);
  const ripples = scene.add.tileSprite(q.x, q.y - 3, q.w, SURFACE_H, rippleTexture(scene)).setOrigin(0).setDepth(21.1);
  const key = bubbleTexture(scene);
  const bubbles = Array.from({ length: Math.max(2, Math.round(q.w / 60)) }, (_, i) =>
    scene.add.image(q.x, q.y, key).setDepth(21.2).setData('phase', i * 0.37),
  );
  return {
    update(ms: number): void {
      ripples.tilePositionX = ms / 90;
      bubbles.forEach((b, i) => {
        // Each bubble swells, pops and comes up somewhere else.
        const t = ms / 2300 + (b.getData('phase') as number);
        const k = t % 1;
        const spot = (Math.floor(t) * 0.618 + i * 0.29) % 1;
        b.setPosition(q.x + 10 + spot * (q.w - 20), q.y + 7 - k * 5)
          .setScale(0.3 + k)
          .setAlpha(k < 0.9 ? 1 : (1 - k) * 10);
      });
    },
  };
}

const POLE_H = 92;
const SOCK_W = 46;

function poleTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'desertfx-pole', 20, POLE_H, (c) => {
    ellipse(c, 10, POLE_H - 4, 9, 4, css(SAND.deep, 0.6));
    roundRect(c, 7.5, 5, 5, POLE_H - 8, 2.5);
    c.fillStyle = css(SAND.pole);
    c.fill();
    c.fillStyle = css(SAND.crest, 0.5);
    c.fillRect(8.5, 8, 1.5, POLE_H - 16);
    circle(c, 10, 6, 5, css(SAND.sock));
  });
}

/** A striped wind sock, mouth on the left. */
function sockTexture(scene: Phaser.Scene): string {
  return canvasTexture(scene, 'desertfx-sock', SOCK_W, 24, (c) => {
    const cone = (): void => {
      c.beginPath();
      c.moveTo(2, 2);
      c.lineTo(SOCK_W - 2, 8);
      c.lineTo(SOCK_W - 2, 16);
      c.lineTo(2, 22);
      c.closePath();
    };
    cone();
    c.save();
    c.clip();
    for (let i = 0; i < 4; i++) {
      c.fillStyle = css(i % 2 ? SAND.sockPale : SAND.sock);
      c.fillRect((i * SOCK_W) / 4, 0, SOCK_W / 4 + 1, 24);
    }
    c.restore();
    cone();
    c.strokeStyle = css(SAND.line);
    c.lineWidth = STYLE.thinOutline;
    c.stroke();
  });
}

/** A windsock on a pole: it hangs while calm, flaps in the warning and flies out in the storm. */
export function windsock(
  scene: Phaser.Scene, x: number, groundY: number, direction: 1 | -1,
): { update(phase: 'idle' | 'warn' | 'on', ms: number): void } {
  scene.add.image(x, groundY + 2, poleTexture(scene)).setOrigin(0.5, 1).setDepth(8);
  const sock = scene.add.image(x, groundY - POLE_H + 12, sockTexture(scene)).setOrigin(0, 0.5).setDepth(8.1);
  return {
    update(phase, ms): void {
      // With reduced motion on the sock does not flap; its three poses still tell the three phases apart.
      const droop =
        phase === 'idle' ? 72 + calm(Math.sin(ms / 700 + x) * 4)
          : phase === 'warn' ? 28 + calm(Math.sin(ms / 110 + x) * 26)
            : calm(Math.sin(ms / 60 + x) * 6);
      // Mirrored for wind to the left, so the sock always droops downwards.
      sock.setScale(direction, 1).setAngle(droop * direction);
    },
  };
}

export const dustStreakTexture = (scene: Phaser.Scene): string =>
  canvasTexture(scene, 'desertfx-streak', 70, 8, (c) => {
    c.fillStyle = gradient(c, 0, 0, 70, 0, [[0, SAND.dust, 0], [0.3, SAND.dust, 0.9], [0.75, SAND.crest, 1], [1, SAND.crest, 0]]);
    roundRect(c, 0, 2.5, 70, 3, 1.5);
    c.fill();
    circle(c, 52, 4, 2.2, css(SAND.body, 0.9));
  });
