/**
 * A friendly surprise: glide for a moment and little birds swoop in to fly along.
 * They leave again when the glide ends. They do nothing else, and they are drawn behind
 * the hero, the coins and the ledges, so they never hide anything.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, type C } from '../art/canvas';
import { FONT } from '../shared';
import type { LevelContext } from './context';
import { calm, reducedMotion } from '../motion';

/** How long a glide lasts before the birds notice. */
const JOIN_MS = 500;
/** Where each bird likes to fly, from the hero's feet. */
const PLACES = [
  { x: -74, y: -52, colour: 0x4f9fe0 },
  { x: 66, y: -70, colour: 0xe0719c },
  { x: -52, y: 6, colour: 0x8f6fd6 },
];

/** What the development playtest can see. */
export const skyBirds = { visible: 0, visits: 0 };

function bird(c: C, colour: number): void {
  ellipse(c, 17, 15, 11, 8, css(colour));
  circle(c, 26, 11, 6, css(colour));
  ellipse(c, 18, 18, 7, 4, css(0xf4f1ff));
  c.fillStyle = css(colour);
  c.beginPath();
  c.moveTo(8, 13);
  c.lineTo(0, 8);
  c.lineTo(2, 19);
  c.fill();
  c.fillStyle = css(0x6a4a6e);
  c.beginPath();
  c.moveTo(31, 10);
  c.lineTo(36, 12.5);
  c.lineTo(31, 14);
  c.fill();
  circle(c, 28, 10, 1.8, css(0x1d2433));
}

function wing(c: C, colour: number): void {
  ellipse(c, 9, 9, 6, 9, css(colour));
  ellipse(c, 9, 10, 3, 6, css(0xf4f1ff, 0.7));
}

export interface Glider {
  x: number;
  feetY: number;
  gliding: boolean;
}

export function addSkyBirds(ctx: LevelContext, hero: () => Glider): void {
  const { scene } = ctx;
  const flock = PLACES.map((place, i) => {
    const body = scene.add.image(0, 0, canvasTexture(scene, `sky-bird-${i}`, 38, 26, (c) => bird(c, place.colour)));
    const flap = scene.add.image(-2, 0, canvasTexture(scene, `sky-wing-${i}`, 18, 19, (c) => wing(c, place.colour))).setOrigin(0.5, 1);
    const box = scene.add.container(0, 0, [body, flap]).setDepth(-1).setVisible(false).setAlpha(0);
    return { box, flap, place };
  });
  const tweet = scene.add
    .text(0, 0, 'Tweet!', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#1f2a5c', strokeThickness: 5 })
    .setOrigin(0.5)
    .setDepth(-1)
    .setVisible(false);
  let glidingMs = 0;
  let time = 0;
  let here = false;

  const step = (_now: number, delta: number): void => {
    if (scene.physics.world.isPaused) return;
    time += delta;
    const who = hero();
    glidingMs = who.gliding ? glidingMs + delta : 0;
    const join = glidingMs >= JOIN_MS;
    if (join && !here) {
      // Fly in from above and behind.
      skyBirds.visits += 1;
      flock.forEach(({ box, place }, i) => {
        if (!box.visible) box.setPosition(who.x + place.x - 220 - i * 40, who.feetY + place.y - 150).setVisible(true);
      });
    }
    here = join;
    const ease = 1 - Math.exp(-delta / 190);
    let shown = 0;
    flock.forEach(({ box, flap, place }, i) => {
      if (!box.visible) return;
      const bob = calm(Math.sin(time / 260 + i * 2.1) * 7);
      // Away they go, up and ahead, once the glide ends.
      const tx = join ? who.x + place.x : box.x + 90;
      const ty = join ? who.feetY + place.y + bob : box.y - 70;
      // Reduced motion: no flying in or away. They fade in beside the glider and fade out where they are.
      const follow = reducedMotion() ? (join ? 1 : 0) : ease;
      box.x += (tx - box.x) * follow;
      box.y += (ty - box.y) * follow;
      box.alpha = Math.max(0, Math.min(1, box.alpha + (join ? delta : -delta) / 450));
      flap.scaleY = calm(Math.sin(time / 55 + i) * 0.9) + 0.1;
      if (!join && box.alpha === 0) box.setVisible(false);
      else shown += 1;
    });
    skyBirds.visible = shown;
    const chirp = join && glidingMs < JOIN_MS + 900;
    tweet.setVisible(chirp);
    if (chirp) tweet.setPosition(flock[1].box.x + 8, flock[1].box.y - 26);
  };
  const events: Phaser.Events.EventEmitter = scene.events;
  events.on('update', step);
  events.once('shutdown', () => {
    events.off('update', step);
    skyBirds.visible = 0;
  });
}
