/**
 * The Mansion's surprise: walk past the clock in the entrance hall and a tiny bird pops out to say
 * "Cuckoo!". It does nothing else, and it pops out again on every new visit.
 */
import { CUCKOO } from '../../levels/mansion';
import { canvasTexture, circle, css, ellipse, path, type C } from '../art/canvas';
import { audio } from '../audio';
import { reducedMotion } from '../motion';
import { FONT } from '../shared';
import type { LevelContext } from './context';

const NEAR_PX = 90;
/** The clock's little door, above the floor the clock stands on. */
const DOOR_UP = 126;
// Rose and teal: clear of coin gold.
const FEATHERS = 0xe0708c;
const WING = 0x3f9490;

function bird(c: C): void {
  ellipse(c, 15, 17, 11, 10, css(FEATHERS));
  ellipse(c, 11, 19, 6, 4.5, css(WING));
  circle(c, 19, 12, 3.6, css(0xffffff));
  circle(c, 20, 12.4, 2, css(0x1d2433));
  path(c, [[24, 14], [31, 17], [24, 20]]);
  c.fillStyle = css(0xf2914a);
  c.fill();
  path(c, [[11, 9], [14, 1], [17, 8]]);
  c.fillStyle = css(WING);
  c.fill();
}

export function addCuckoo(ctx: LevelContext, heroX: () => number): void {
  const { scene } = ctx;
  const home = { x: CUCKOO.x, y: CUCKOO.y - DOOR_UP };
  const image = scene.add.image(home.x, home.y, canvasTexture(scene, 'manor-cuckoo', 32, 30, bird)).setName('cuckoo').setDepth(-5).setVisible(false);
  const words = scene.add
    .text(home.x, home.y - 62, 'Cuckoo!', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#2a2f66', strokeThickness: 5 })
    .setOrigin(0.5)
    .setDepth(-3)
    .setVisible(false);
  let near = false;
  const watch = (): void => {
    const now = Math.abs(heroX() - home.x) < NEAR_PX;
    if (now === near) return;
    near = now;
    scene.tweens.killTweensOf(image);
    image.setVisible(now).setPosition(home.x, home.y).setScale(0.3);
    words.setVisible(now);
    if (!now) return;
    audio.sfx('chime2');
    if (reducedMotion()) {
      image.setPosition(home.x + 26, home.y - 14).setScale(1.3).setAngle(0);
      return;
    }
    scene.tweens.add({ targets: image, x: home.x + 26, y: home.y - 14, scale: 1.3, duration: 280, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: image, angle: { from: -10, to: 10 }, duration: 240, delay: 300, yoyo: true, repeat: -1 });
  };
  scene.events.on('postupdate', watch);
  scene.events.once('shutdown', () => scene.events.off('postupdate', watch));
}
