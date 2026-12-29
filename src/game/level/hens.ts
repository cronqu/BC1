/** A friendly surprise: hens that peck about, then flap and scurry off with a cluck as the player arrives. */
import { CONFIG } from '../../config';
import { canvasTexture, circle, css, ellipse, type C } from '../art/canvas';
import { audio } from '../audio';
import { FONT, ui } from '../shared';
import type { LevelContext } from './context';
import { calm, reducedMotion } from '../motion';

const W = 38;
const H = 32;

/** One hen, facing right, feet on the bottom edge. */
function paintHen(c: C, body: number, shade: number): void {
  c.strokeStyle = css(0x8a4a2a);
  c.lineWidth = 2;
  for (const x of [15, 22]) {
    c.beginPath();
    c.moveTo(x, 25);
    c.lineTo(x, 31);
    c.lineTo(x + 3, 31);
    c.stroke();
  }
  ellipse(c, 8, 14, 6, 8, css(shade)); // tail
  ellipse(c, 18, 20, 13, 9, css(shade));
  ellipse(c, 18, 19, 12, 8, css(body));
  circle(c, 27, 11, 7, css(body));
  ellipse(c, 16, 20, 7, 4, css(shade, 0.7)); // wing
  circle(c, 25, 4, 2.4, css(0xd8485a));
  circle(c, 29, 4, 2.4, css(0xd8485a));
  circle(c, 29, 10, 1.6, css(0x2a2440));
  c.fillStyle = css(0xc87838);
  c.beginPath();
  c.moveTo(33, 9);
  c.lineTo(37, 12);
  c.lineTo(33, 14);
  c.fill();
}

export function addHens(ctx: LevelContext): void {
  const { scene } = ctx;
  const HENS = CONFIG.normal.hens;
  const looks = [
    canvasTexture(scene, 'hen-white', W, H, (c) => paintHen(c, 0xfaf6ee, 0xc8bcd0)),
    canvasTexture(scene, 'hen-brown', W, H, (c) => paintHen(c, 0xb0683e, 0x7a402c)),
  ];
  const flocks = HENS.flocks.map(({ x, y }) => {
    const birds = [-26, 4, 30].map((dx, i) =>
      scene.add.image(x + dx, y + 1, looks[i % looks.length]).setOrigin(0.5, 1).setDepth(-2).setFlipX(i === 1),
    );
    const cluck = scene.add
      .text(x, y - 56, 'Cluck!', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', stroke: '#1f2a5c', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(-1)
      .setVisible(false);
    return { x, y, birds, cluck, scared: false, home: birds.map((b) => b.x) };
  });
  let clock = 0;
  const watch = (_time: number, delta: number): void => {
    clock += delta;
    const player = ui.player.x + scene.cameras.main.scrollX;
    for (const flock of flocks) {
      const near = Math.abs(player - flock.x) < (flock.scared ? HENS.calmPx : HENS.scarePx);
      if (near !== flock.scared) {
        flock.scared = near;
        flock.cluck.setVisible(near);
        if (near) audio.sfx('land');
        const away = player < flock.x ? 1 : -1;
        flock.birds.forEach((bird, i) => {
          scene.tweens.killTweensOf(bird);
          const x = flock.home[i] + (near ? away * (HENS.scurryPx + i * 14) : 0);
          bird.setFlipX(x < bird.x).setAngle(0);
          // Reduced motion: they are simply over there, with no flutter.
          scene.tweens.add({ targets: bird, x, duration: reducedMotion() ? 1 : near ? 520 : 1400, ease: 'Sine.easeOut' });
          if (near && !reducedMotion()) scene.tweens.add({ targets: bird, y: flock.y - 22 - i * 6, angle: away * 14, duration: 200, yoyo: true, ease: 'Quad.easeOut' });
          else if (!near) bird.y = flock.y + 1;
        });
      }
      // Calm hens peck now and then.
      if (!flock.scared) flock.birds.forEach((bird, i) => bird.setAngle(calm(Math.sin(clock / 180 + i * 2) > 0.7 ? (bird.flipX ? -18 : 18) : 0)));
    }
  };
  scene.events.on('update', watch);
  scene.events.once('shutdown', () => scene.events.off('update', watch));
}
