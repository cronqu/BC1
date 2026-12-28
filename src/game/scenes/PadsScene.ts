/**
 * The side panels, and the layer the touch controls live on. It covers the whole canvas, above the
 * level and the HUD, and runs for as long as a level does, so the picture never jumps in size.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, css, gradient } from '../art/canvas';
import { SCENE } from '../flow';
import { picture, PICTURE_EVENT } from '../ui/picture';

/** A plain dark shell with a thin lighter rim on its right, the picture's side. */
function shellTexture(scene: Phaser.Scene, w: number, h: number): string {
  const P = CONFIG.touch.panels;
  return canvasTexture(scene, `panel-${w}x${h}`, w, h, (c) => {
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, P.shellTop, 1], [1, P.shellFoot, 1]]);
    c.fillRect(0, 0, w, h);
    // A little shade towards the outer edge.
    c.fillStyle = gradient(c, 0, 0, w, 0, [[0, 0x000000, 0.22], [0.5, 0x000000, 0]]);
    c.fillRect(0, 0, w, h);
    c.fillStyle = css(P.rim);
    c.fillRect(w - P.rimWidth, 0, P.rimWidth, h);
  });
}

export class PadsScene extends Phaser.Scene {
  private shells: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('Pads');
  }

  create(): void {
    this.shells = [];
    this.game.events.on(PICTURE_EVENT, this.draw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(PICTURE_EVENT, this.draw, this));
    this.draw();
  }

  update(): void {
    if (!this.scene.isActive(SCENE.level) && !this.scene.isPaused(SCENE.level)) this.scene.stop();
  }

  private draw(): void {
    for (const shell of this.shells) shell.destroy();
    this.shells = [];
    const { panel } = picture(this.scale);
    if (panel <= 0) return;
    const { width, height } = this.scale;
    const key = shellTexture(this, panel, height);
    this.shells = [
      this.add.image(0, 0, key).setOrigin(0),
      this.add.image(width - panel, 0, key).setOrigin(0).setFlipX(true),
    ];
  }
}
