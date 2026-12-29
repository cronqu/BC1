/** The Mansion's elevator doors and the arrow that points the way. Drawn in code, the same on every floor. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, circle, css, glow, gradient, path, roundRect, type C } from './canvas';
import { edge, lighten, shade, STYLE } from './style';

const M = CONFIG.manor;
const WOOD = 0x7a4a46;
const BRASS = 0xb8a07c; // a quiet brass: coin gold is kept for coins
const DOOR = 0x3d8c96;
export const ARROW_COLOURS = { thief: 0x7a4fc0, elevator: 0x14877d } as const;

/** Room round the doorway for the surround and the floor dial above it. */
export const FRAME = { side: 12, top: 40 } as const;

function shape(c: C, colour: number, x: number, y: number, w: number, h: number, r: number, line = 2): void {
  roundRect(c, x, y, w, h, r);
  c.fillStyle = gradient(c, x, y, x, y + h, [[0, lighten(colour, 0.25)], [0.4, colour], [1, shade(colour, 0.25)]]);
  c.fill();
  c.strokeStyle = css(edge(colour, 0.7));
  c.lineWidth = line;
  c.stroke();
}

/** The surround with the lit lift car inside. Stand it with its middle bottom on the floor. */
export function elevatorFrameTexture(scene: Phaser.Scene): string {
  const w = M.doorW + FRAME.side * 2;
  const h = M.doorH + FRAME.top;
  return canvasTexture(scene, 'manor-lift-frame', w, h, (c) => {
    shape(c, WOOD, 1, 22, w - 2, h - 22, 10);
    // The car: warm light on panelled walls.
    const [x, y] = [FRAME.side, FRAME.top];
    c.fillStyle = gradient(c, 0, y, 0, y + M.doorH, [[0, 0xffdca0], [1, 0x8a5a58]]);
    c.fillRect(x, y, M.doorW, M.doorH);
    c.fillStyle = css(0x5a3848, 0.35);
    for (let px = x + 12; px < x + M.doorW; px += 18) c.fillRect(px, y + 8, 2, M.doorH - 8);
    glow(c, w / 2, y + 8, 34, 0xfff2c8, 0.7);
    c.strokeStyle = css(edge(BRASS, 0.6));
    c.lineWidth = 3;
    c.strokeRect(x, y, M.doorW, M.doorH);
    // The floor dial: a half moon with a needle.
    c.beginPath();
    c.arc(w / 2, 30, 22, Math.PI, Math.PI * 2);
    c.closePath();
    c.fillStyle = css(0xfff6e6);
    c.fill();
    c.strokeStyle = css(edge(BRASS, 0.55));
    c.lineWidth = 3;
    c.stroke();
    for (let i = 0; i <= 4; i++) {
      const a = Math.PI + (i * Math.PI) / 4;
      circle(c, w / 2 + Math.cos(a) * 16, 30 + Math.sin(a) * 16, 1.8, css(WOOD));
    }
    c.beginPath();
    c.moveTo(w / 2, 29);
    c.lineTo(w / 2 + 9, 16);
    c.strokeStyle = css(edge(DOOR, 0.6));
    c.lineWidth = 3;
    c.stroke();
    shape(c, BRASS, w / 2 - 28, 28, 56, 8, 3, 1.5);
  });
}

/** One sliding door, half the doorway wide. */
export function elevatorDoorTexture(scene: Phaser.Scene): string {
  const w = M.doorW / 2;
  const h = M.doorH;
  return canvasTexture(scene, 'manor-lift-door', w, h, (c) => {
    shape(c, DOOR, 0.5, 0.5, w - 1, h - 1, 2, 1.5);
    shape(c, lighten(DOOR, 0.16), 6, 8, w - 12, h * 0.38, 4, 1.2);
    shape(c, lighten(DOOR, 0.16), 6, h * 0.52, w - 12, h * 0.4, 4, 1.2);
    c.fillStyle = css(BRASS);
    c.fillRect(w - 4, h * 0.44, 2.5, 10);
  });
}

/** The round badge at the screen's edge: it holds the thief's face or a pair of doors. */
export function badgeTextureFor(scene: Phaser.Scene, target: keyof typeof ARROW_COLOURS): string {
  return canvasTexture(scene, `manor-badge-${target}`, 56, 56, (c) => {
    const colour = ARROW_COLOURS[target];
    circle(c, 28, 28, 27, css(STYLE.ink));
    circle(c, 28, 28, 24.5, css(0xffffff));
    circle(c, 28, 28, 21, gradient(c, 0, 6, 0, 50, [[0, lighten(colour, 0.3)], [1, colour]]));
    if (target !== 'elevator') return;
    shape(c, 0xfff6e6, 15, 15, 26, 27, 3, 1.5);
    c.fillStyle = css(colour);
    c.fillRect(27, 17, 2, 23);
    path(c, [[20, 27], [23.5, 21], [27, 27]]);
    c.fill();
    path(c, [[29, 30], [32.5, 36], [36, 30]]);
    c.fill();
  });
}

/** A chunky pointer, pointing right; turn it towards the target. */
export function pointerTexture(scene: Phaser.Scene, target: keyof typeof ARROW_COLOURS): string {
  return canvasTexture(scene, `manor-pointer-${target}`, 30, 34, (c) => {
    path(c, [[4, 3], [28, 17], [4, 31], [9, 17]]);
    c.lineJoin = 'round';
    c.strokeStyle = css(STYLE.ink);
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = css(0xffffff);
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = css(ARROW_COLOURS[target]);
    c.fill();
  });
}
