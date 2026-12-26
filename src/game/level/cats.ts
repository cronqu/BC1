/**
 * A friendly surprise in the Ladder world: cats asleep in little windows of the terrace walls. As the hero
 * comes by, a cat gets up, has a long stretch, says "Mrrp!" and settles down again. It does nothing else.
 */
import { canvasTexture, circle, css, ellipse, roundRect, type C } from '../art/canvas';
import { FONT } from '../shared';
import type { LevelContext } from './context';
import { reducedMotion } from './falling';

const W = 64;
const H = 62;
/** How near the hero has to be to wake a cat, across and up or down (from its sill). */
const NEAR_X = 130;
const NEAR_Y = 190;

const FUR = 0x8f97ab;
const DARK = 0x3a3f55;
const PALE = 0xf2f4fa;

/** The window: a dim room behind, a pale frame and a sill. Nothing gold or orange, which is for coins. */
function paintWindow(c: C): void {
  roundRect(c, 6, 2, 52, 52, 14);
  c.fillStyle = css(0x39465f);
  c.fill();
  c.strokeStyle = css(0xd9e4ea);
  c.lineWidth = 4;
  c.stroke();
  roundRect(c, 2, 51, 60, 9, 3);
  c.fillStyle = css(0xd9e4ea);
  c.fill();
  c.strokeStyle = css(0x2b3348);
  c.lineWidth = 2;
  c.stroke();
}

function ears(c: C, x: number, y: number): void {
  c.fillStyle = css(FUR);
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + side * 9, y - 3);
    c.lineTo(x + side * 7, y - 13);
    c.lineTo(x + side * 2, y - 7);
    c.fill();
  }
}

/** Curled up, eyes shut. */
function paintAsleep(c: C): void {
  paintWindow(c);
  ellipse(c, 34, 42, 19, 10, css(FUR));
  ellipse(c, 38, 48, 15, 4, css(DARK)); // the tail, wrapped round
  circle(c, 22, 40, 10, css(FUR));
  ears(c, 22, 40);
  c.strokeStyle = css(DARK);
  c.lineWidth = 1.8;
  for (const x of [18, 26]) {
    c.beginPath();
    c.arc(x, 39, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
  }
  circle(c, 22, 44, 1.5, css(0xd8708a));
}

/** Up on its paws: rump in the air, tail tall, eyes open. */
function paintStretching(c: C): void {
  paintWindow(c);
  c.strokeStyle = css(DARK);
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(48, 27);
  c.quadraticCurveTo(58, 16, 49, 9); // the tail
  c.stroke();
  ellipse(c, 40, 32, 13, 11, css(FUR));
  ellipse(c, 30, 39, 13, 7, css(FUR));
  for (const x of [44, 36]) {
    roundRect(c, x, 36, 6, 16, 3);
    c.fillStyle = css(FUR);
    c.fill();
  }
  ellipse(c, 16, 50, 9, 3.5, css(PALE)); // front paws, reaching
  circle(c, 21, 39, 10, css(FUR));
  ears(c, 21, 39);
  for (const x of [17, 25]) {
    circle(c, x, 38, 2.6, css(PALE));
    circle(c, x, 38, 1.4, css(DARK));
  }
  ellipse(c, 21, 44, 3, 2.4, css(0x8a3a58)); // a yawn
}

export interface Passer {
  x: number;
  feetY: number;
}

export function addCats(ctx: LevelContext, windows: readonly { x: number; y: number }[], hero: () => Passer): void {
  const { scene } = ctx;
  const asleep = canvasTexture(scene, 'cat-asleep', W, H, paintAsleep);
  const awake = canvasTexture(scene, 'cat-stretch', W, H, paintStretching);
  const word = (x: number, y: number, text: string, size: number) =>
    scene.add
      .text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: '#ffffff', stroke: '#1f2a5c', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(2.2);
  const cats = windows.map(({ x, y }) => ({
    x,
    y,
    awake: false,
    view: scene.add.image(x, y + 8, asleep).setOrigin(0.5, 1).setDepth(2),
    snore: word(x + 30, y - 52, 'z z', 14),
    call: word(x, y - 68, 'Mrrp!', 17).setVisible(false),
  }));
  const watch = (): void => {
    const who = hero();
    for (const cat of cats) {
      const near = Math.abs(who.x - cat.x) < NEAR_X && Math.abs(who.feetY - cat.y) < NEAR_Y;
      if (near === cat.awake) continue;
      cat.awake = near;
      cat.view.setTexture(near ? awake : asleep);
      cat.snore.setVisible(!near);
      cat.call.setVisible(near);
      if (near && !reducedMotion()) scene.tweens.add({ targets: cat.view, scaleY: 1.08, duration: 260, yoyo: true, ease: 'Sine.easeInOut' }); // TODO phase 7: reduced motion
    }
  };
  scene.events.on('update', watch);
  scene.events.once('shutdown', () => scene.events.off('update', watch));
}
