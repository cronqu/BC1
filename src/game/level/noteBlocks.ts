/** A friendly surprise: a row of note blocks on the play mat. Each rings and bounces when stepped on. */
import { NOTE_BLOCKS, cubeWorld } from '../../levels/cube';
import { canvasTexture, css, gradient, roundRect, type C } from '../art/canvas';
import { edge, lighten, shade, STYLE } from '../art/style';
import { audio } from '../audio';
import { FONT, ui } from '../shared';
import type { LevelContext } from './context';

const W = 42;
const H = 14;
// Toy pastels, one for each of the four notes: clear of coin gold and the hazard colour.
const COLOURS = [0x5fb8e8, 0x9a86e0, 0x55c4a0, 0xe08ac0];

function paintPad(c: C, colour: number): void {
  roundRect(c, 1, 1, W - 2, H - 2, 6);
  c.fillStyle = gradient(c, 0, 0, 0, H, [[0, lighten(colour, 0.5)], [0.3, colour], [1, shade(colour, 0.34)]]);
  c.fill();
  c.strokeStyle = css(edge(colour));
  c.lineWidth = 1.5;
  c.stroke();
  roundRect(c, 7, 3, W - 14, 3, 1.5);
  c.fillStyle = css(STYLE.white, 0.7);
  c.fill();
}

export function addNoteBlocks(ctx: LevelContext): void {
  if (ctx.level !== cubeWorld) return;
  const { scene } = ctx;
  const pads = NOTE_BLOCKS.map(({ x, y, note }) => ({
    x,
    y,
    note,
    on: false,
    // Set into the floor, just behind the hero's feet.
    image: scene.add.image(x, y + 1, canvasTexture(scene, `note-pad-${note}`, W, H, (c) => paintPad(c, COLOURS[note]))).setOrigin(0.5, 1).setDepth(2),
  }));
  const ring = (pad: (typeof pads)[number]): void => {
    audio.sfx((['chime0', 'chime1', 'chime2', 'chime3'] as const)[pad.note]);
    scene.tweens.killTweensOf(pad.image);
    pad.image.setY(pad.y + 1);
    scene.tweens.add({ targets: pad.image, y: pad.y + 6, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
    const sign = scene.add
      .text(pad.x, pad.y - 56, '♪', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff', stroke: '#2a2f66', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(14);
    scene.tweens.add({ targets: sign, y: pad.y - 100, alpha: 0, duration: 800, onComplete: () => sign.destroy() });
  };
  const watch = (): void => {
    const cam = scene.cameras.main;
    const x = ui.player.x + cam.scrollX;
    const feet = ui.player.bottom + cam.scrollY;
    for (const pad of pads) {
      const on = Math.abs(x - pad.x) < W / 2 + 1 && Math.abs(feet - pad.y) < 3;
      if (on && !pad.on) ring(pad);
      pad.on = on;
    }
  };
  scene.events.on('postupdate', watch);
  scene.events.once('shutdown', () => scene.events.off('postupdate', watch));
}
