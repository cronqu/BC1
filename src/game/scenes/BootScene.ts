/** Draws every texture in code, then opens the title screen. No image or audio files. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { ensureCharacterTextures } from '../art/characters';
import { paintDefaultHeroTextures } from '../art/heroArt';
import { paintPropTextures } from '../art/propArt';
import { start } from '../flow';

const INK = 0x1d2433;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.drawBackground();
    paintDefaultHeroTextures(this);
    this.drawTerrain();
    this.drawObjects();
    paintPropTextures(this);
    ensureCharacterTextures(this);
    start(this);
  }

  private paint(key: string, width: number, height: number, draw: (g: Phaser.GameObjects.Graphics) => void): void {
    const g = this.add.graphics();
    draw(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }


  private drawBackground(): void {
    this.paint('sky', 16, CONFIG.view.height, (g) => {
      const bands = 90;
      const h = CONFIG.view.height / bands;
      const top = Phaser.Display.Color.ValueToColor(0x4db6ff);
      const bottom = Phaser.Display.Color.ValueToColor(0xd8f3ff);
      for (let i = 0; i < bands; i++) {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, bands, i);
        g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
        g.fillRect(0, i * h, 16, h + 1);
      }
    });
    // Hills repeat every 512 px: each wave fits a whole number of times.
    const hills = (key: string, colour: number, base: number, amp: number, waves: number): void =>
      this.paint(key, 512, 256, (g) => {
        const points: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(0, 256)];
        for (let x = 0; x <= 512; x += 4) {
          const t = (x / 512) * Math.PI * 2;
          const y = base - Math.sin(t * waves) * amp - Math.sin(t * (waves * 2 + 1)) * amp * 0.35;
          points.push(new Phaser.Math.Vector2(x, y));
        }
        points.push(new Phaser.Math.Vector2(512, 256));
        g.fillStyle(colour).fillPoints(points, true);
      });
    hills('hills-far', 0x9bd8b4, 110, 38, 2);
    hills('hills-near', 0x6cc47e, 150, 30, 3);
    this.paint('cloud', 120, 60, (g) => {
      g.fillStyle(0xffffff);
      g.fillCircle(34, 38, 20);
      g.fillCircle(62, 28, 26);
      g.fillCircle(90, 40, 18);
      g.fillRoundedRect(20, 38, 82, 20, 10);
    });
  }

  private drawTerrain(): void {
    this.paint('dirt', 64, 64, (g) => {
      g.fillStyle(0xa9713f).fillRect(0, 0, 64, 64);
      g.fillStyle(0x93602f).fillCircle(12, 14, 5).fillCircle(44, 36, 7).fillCircle(20, 50, 4);
      g.fillStyle(0xbd8550).fillCircle(50, 10, 4).fillCircle(8, 34, 3);
    });
    this.paint('grass', 64, 16, (g) => {
      g.fillStyle(0x45b649).fillRect(0, 0, 64, 12);
      g.fillStyle(0x45b649);
      for (let x = 8; x < 64; x += 16) g.fillCircle(x, 11, 5);
      g.fillStyle(0x86dd5f).fillRect(0, 2, 64, 3);
    });
    this.paint('stone', 64, 64, (g) => {
      g.fillStyle(0xb9c2d0).fillRect(0, 0, 64, 64);
      g.lineStyle(2, 0x8b95a8);
      g.strokeRect(0, 0, 32, 16).strokeRect(32, 0, 32, 16).strokeRect(16, 16, 32, 16).strokeRect(48, 16, 32, 16);
    });
    this.paint('wood', 32, 32, (g) => {
      g.fillStyle(0xd99a4e).fillRect(0, 0, 32, 32);
      g.fillStyle(0xf0b968).fillRect(0, 2, 32, 4);
      g.lineStyle(2, 0x9a6428).lineBetween(31, 0, 31, 32);
    });
  }

  private drawObjects(): void {
    this.paint('spikes', 24, 20, (g) => {
      g.fillStyle(0xe8edf5).fillTriangle(1, 19, 12, 1, 23, 19);
      g.lineStyle(2, INK).strokeTriangle(1, 19, 12, 1, 23, 19);
      g.fillStyle(0xe5484d).fillTriangle(9, 6, 12, 1, 15, 6);
    });
  }
}
