/** A friendly surprise: a lizard hides in one of the clay pots and pops up to wave. It does nothing else. */
import { desertWorld, LIZARD_POTS } from '../../levels/desert';
import { canvasTexture, circle, css, ellipse, gradient, roundRect, type C } from '../art/canvas';
import { FONT, ui } from '../shared';
import type { LevelContext } from './context';
import { reducedMotion } from '../motion';

const GREET_PX = 110;
// Greens and clay, clear of coin gold and the hazard colours.
const SKIN = 0x4fb58a;
const DARK = 0x1f5c56;
const CLAY = [0xb8605a, 0x3a8c90, 0x8a5a92];

function pot(c: C, colour: number): void {
  ellipse(c, 24, 45, 20, 4, css(0x3a2440, 0.35));
  ellipse(c, 24, 29, 20, 17, gradient(c, 4, 0, 44, 0, [[0, 0x3a2440], [0.55, colour], [1, 0xf0c8b0]]));
  roundRect(c, 11, 7, 26, 9, 3);
  c.fillStyle = gradient(c, 11, 0, 37, 0, [[0, 0x3a2440], [0.6, colour], [1, 0xf0c8b0]]);
  c.fill();
  ellipse(c, 24, 8, 11, 3, css(0x3a2440));
  c.fillStyle = css(0xf6e6d0, 0.7);
  c.fillRect(6, 27, 36, 3);
}

function lizard(c: C): void {
  ellipse(c, 17, 36, 9, 16, css(SKIN));
  ellipse(c, 17, 16, 14, 12, css(SKIN));
  for (const x of [9, 25]) {
    circle(c, x, 8, 6, css(SKIN));
    circle(c, x, 8, 4, css(0xfdfdfd));
    circle(c, x + 0.6, 8.6, 2.2, css(0x1d2433));
  }
  c.strokeStyle = css(DARK);
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(17, 16, 7, 0.35, Math.PI - 0.35);
  c.stroke();
  ellipse(c, 17, 38, 5, 11, css(0xd8efb8));
}

function arm(c: C): void {
  c.strokeStyle = css(SKIN);
  c.lineCap = 'round';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(4, 22);
  c.lineTo(12, 8);
  c.stroke();
  for (const [x, y] of [[9, 3], [13, 2], [17, 5]]) circle(c, x, y, 2.6, css(SKIN));
}

export function addLizard(ctx: LevelContext): void {
  if (ctx.level !== desertWorld) return;
  const { scene } = ctx;
  LIZARD_POTS.forEach(({ x, y }, i) => {
    scene.add.image(x, y + 2, canvasTexture(scene, `lizard-pot-${i}`, 48, 50, (c) => pot(c, CLAY[i]))).setOrigin(0.5, 1).setDepth(-4);
  });
  // Behind the pots, so it rises out of one.
  const body = scene.add.image(0, 0, canvasTexture(scene, 'lizard-body', 34, 52, lizard)).setOrigin(0.5, 1);
  const hand = scene.add.image(0, 0, canvasTexture(scene, 'lizard-arm', 22, 26, arm)).setOrigin(0.15, 0.85);
  const hello = scene.add
    .text(0, 0, 'Hi there!', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#1f2a5c', strokeThickness: 5 })
    .setOrigin(0.5);
  const lizardParts = [body, hand, hello];
  for (const part of lizardParts) part.setDepth(-5).setVisible(false);
  hello.setDepth(-3);
  let near = false;
  let visits = 0;
  const middle = LIZARD_POTS[1].x;
  const watch = (): void => {
    const now = Math.abs(ui.player.x + scene.cameras.main.scrollX - middle) < GREET_PX;
    if (now === near) return;
    near = now;
    scene.tweens.killTweensOf(lizardParts);
    for (const part of lizardParts) part.setVisible(now);
    if (!now) return;
    // A different pot each visit: the middle one first.
    const spot = LIZARD_POTS[(1 + visits++) % LIZARD_POTS.length];
    body.setPosition(spot.x, spot.y - 6);
    hand.setPosition(spot.x + 11, spot.y - 36).setAngle(0);
    hello.setPosition(spot.x, spot.y - 90);
    // Reduced motion: it is simply up, its hand held still.
    const rise = reducedMotion() ? 1 : 320;
    scene.tweens.add({ targets: body, y: spot.y - 34, duration: rise, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: hand, y: spot.y - 64, duration: rise, ease: 'Back.easeOut' });
    if (!reducedMotion()) scene.tweens.add({ targets: hand, angle: 40, duration: 220, delay: 330, yoyo: true, repeat: -1 });
  };
  scene.events.on('postupdate', watch);
  scene.events.once('shutdown', () => scene.events.off('postupdate', watch));
}
