/**
 * A friendly surprise: a tiny ghost waves from the window of a little turret, and ducks out of sight when
 * the hero's lantern comes close. It does nothing else: it cannot bump, and nothing depends on it. It shows,
 * before the first real ghost, that ghosts are shy of light.
 */
import { SHY_WINDOW } from '../../levels/scary';
import { canvasTexture, circle, css, ellipse, gradient, roundRect, type C } from '../art/canvas';
import { GHOST_SIZE, ghostTexture } from '../art/scaryFx';
import { FONT } from '../shared';
import type { LevelContext } from './context';
import { ambientTween } from './stillness';

/** It hides when the hero is this close to the turret, and waves again when they are this far off. */
const SHY_PX = 150;
const WAVE_PX = 430;
const SIZE = { w: 112, h: 196 };
/** The window's sill, from the foot of the turret, and how big the peeking ghost is drawn. */
const SILL = 100;
const SCALE = 0.7;

/** What the development playtest can see. */
export const shyGhost = { up: false, hides: 0, waves: 0 };
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__coinChaseShyGhost = shyGhost;

const STONE = 0x6a66a8;
const DEEP = 0x2a2456;
const ROOF = 0x84467a;

function turret(c: C): void {
  const { w, h } = SIZE;
  ellipse(c, w / 2, h - 3, 46, 4, css(DEEP, 0.4));
  // A crooked stone turret.
  c.beginPath();
  c.moveTo(20, h - 3);
  c.lineTo(24, 62);
  c.lineTo(90, 58);
  c.lineTo(94, h - 3);
  c.closePath();
  c.fillStyle = gradient(c, 20, 0, 94, 0, [[0, DEEP], [0.55, STONE], [1, 0xa8a4d8]]);
  c.fill();
  c.strokeStyle = css(DEEP);
  c.lineWidth = 2;
  c.stroke();
  for (const [x, y] of [[34, 122], [62, 136], [40, 158], [70, 172], [30, 180], [72, 112]]) {
    roundRect(c, x, y, 17, 8, 3);
    c.fillStyle = css(0xffffff, 0.13);
    c.fill();
  }
  // A hat of a roof.
  c.beginPath();
  c.moveTo(8, 66);
  c.quadraticCurveTo(44, 46, 58, 8);
  c.quadraticCurveTo(64, 0, 82, 8);
  c.quadraticCurveTo(68, 14, 74, 30);
  c.quadraticCurveTo(84, 52, 106, 62);
  c.closePath();
  c.fillStyle = gradient(c, 8, 0, 106, 0, [[0, DEEP], [0.55, ROOF], [1, 0xc884ac]]);
  c.fill();
  c.stroke();
  // The window: dark inside, with a warm frame and a sill.
  const top = h - SILL - 58;
  roundRect(c, 30, top, 52, 60, 24);
  c.fillStyle = css(0x1d1b4a);
  c.fill();
  c.strokeStyle = css(0xe0a8c8);
  c.lineWidth = 4;
  c.stroke();
}

function sill(c: C): void {
  roundRect(c, 1, 1, 62, 9, 4);
  c.fillStyle = gradient(c, 0, 1, 0, 10, [[0, 0xe8c0dc], [1, 0x9a70a8]]);
  c.fill();
  c.strokeStyle = css(DEEP);
  c.lineWidth = 1.5;
  c.stroke();
}

function hand(c: C): void {
  circle(c, 9, 9, 7, css(0xf4f2ff));
  for (const [x, y] of [[4, 4], [9, 2], [14, 4]]) circle(c, x, y, 2.6, css(0xf4f2ff));
}

export function addShyGhost(ctx: LevelContext, heroX: () => number): void {
  const { scene } = ctx;
  const { x, y } = SHY_WINDOW;
  const sillY = y - SILL;
  scene.add.image(x, y + 2, canvasTexture(scene, 'shy-turret', SIZE.w, SIZE.h, turret)).setOrigin(0.5, 1).setDepth(-5.5);
  const ghost = scene.add.image(x, sillY, ghostTexture(scene, 1, 'float')).setOrigin(0.5, 0).setScale(SCALE).setDepth(-5.4);
  scene.add.image(x, sillY + 4, canvasTexture(scene, 'shy-sill', 64, 11, sill)).setDepth(-5.3);
  const paw = scene.add.image(x + 20, sillY - 12, canvasTexture(scene, 'shy-hand', 18, 18, hand)).setOrigin(0.3, 1).setDepth(-5.2);
  const words = scene.add
    .text(x, sillY - 108, '', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#2a2456', strokeThickness: 5 })
    .setOrigin(0.5)
    .setDepth(-5.1)
    .setAlpha(0);

  /** 0 is ducked right down, 1 is peeking out. */
  const peek = { up: 0 };
  const show = (): void => {
    const tall = GHOST_SIZE.h * SCALE * 0.82 * peek.up;
    ghost.setY(sillY - tall).setCrop(0, 0, GHOST_SIZE.w, tall / SCALE).setVisible(tall > 1);
    paw.setVisible(peek.up > 0.9);
  };
  const say = (text: string): void => {
    scene.tweens.killTweensOf(words);
    words.setText(text).setAlpha(1);
    scene.tweens.add({ targets: words, alpha: 0, delay: 900, duration: 400 });
  };
  const move = (up: boolean): void => {
    shyGhost.up = up;
    scene.tweens.killTweensOf(peek);
    scene.tweens.add({ targets: peek, up: up ? 1 : 0, duration: up ? 420 : 180, ease: up ? 'Back.easeOut' : 'Quad.easeIn', onUpdate: show });
  };
  shyGhost.up = false;
  shyGhost.hides = 0;
  shyGhost.waves = 0;
  show();
  const rest = paw.angle;
  ambientTween(scene, { targets: paw, angle: 38, duration: 240, yoyo: true, repeat: -1 }, () => void paw.setAngle(rest));

  let shy = false;
  const watch = (): void => {
    const away = Math.abs(heroX() - x);
    if (!shy && away < SHY_PX) {
      shy = true;
      if (shyGhost.up) {
        shyGhost.hides += 1;
        say('Eep!');
        move(false);
      }
    } else if (shy && away > SHY_PX + 60) shy = false;
    if (!shy && !shyGhost.up && away < WAVE_PX) {
      shyGhost.waves += 1;
      say('Hello!');
      ghost.setTexture(ghostTexture(scene, 1, 'float'));
      move(true);
    }
  };
  scene.events.on('postupdate', watch);
  scene.events.once('shutdown', () => scene.events.off('postupdate', watch));
}
