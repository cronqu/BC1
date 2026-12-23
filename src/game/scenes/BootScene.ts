/** Draws every texture in code, then starts the level. No image or audio files. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';

const INK = 0x1d2433;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.drawBackground();
    this.drawHero();
    this.drawTerrain();
    this.drawObjects();
    this.drawHudIcons();
    this.scene.start('Level');
    this.scene.launch('Hud');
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

  private drawHero(): void {
    this.paint('hero-leg', 12, 14, (g) => {
      g.fillStyle(0x3652a8).fillRoundedRect(1, 0, 10, 13, 4);
      g.lineStyle(2, INK).strokeRoundedRect(1, 0, 10, 13, 4);
    });
    this.paint('hero-upper', 36, 38, (g) => {
      // body
      g.fillStyle(0xff7a2f).fillRoundedRect(5, 20, 26, 17, 7);
      g.lineStyle(2, INK).strokeRoundedRect(5, 20, 26, 17, 7);
      // head
      g.fillStyle(0xc98a5a).fillCircle(18, 14, 12);
      g.lineStyle(2, INK).strokeCircle(18, 14, 12);
      // hair and headband
      g.fillStyle(0x3b2416).slice(18, 13, 12, Math.PI, 0, false).fillPath();
      g.fillStyle(0x17b3a3).fillRect(6, 10, 24, 4);
      // face, looking right
      g.fillStyle(INK).fillCircle(20, 17, 2).fillCircle(27, 17, 2);
      g.lineStyle(2, INK).beginPath().arc(23, 20, 3, 0.2, Math.PI - 0.2).strokePath();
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
    const r = CONFIG.effects.coinRadius;
    this.paint('coin', r * 2 + 4, r * 2 + 4, (g) => {
      const c = r + 2;
      g.fillStyle(0xffd23f).fillCircle(c, c, r);
      g.lineStyle(2, INK).strokeCircle(c, c, r);
      g.lineStyle(2, 0xc98a00).strokeCircle(c, c, r - 4);
      g.fillStyle(0xfff3b0).fillCircle(c - 3, c - 4, 2);
    });
    this.paint('spikes', 24, 20, (g) => {
      g.fillStyle(0xe8edf5).fillTriangle(1, 19, 12, 1, 23, 19);
      g.lineStyle(2, INK).strokeTriangle(1, 19, 12, 1, 23, 19);
      g.fillStyle(0xe5484d).fillTriangle(9, 6, 12, 1, 15, 6);
    });
    // Helper: a round purple blob with a tiny hat.
    const hw = CONFIG.helper.width;
    const hh = CONFIG.helper.height;
    this.paint('helper', hw + 4, hh + 14, (g) => {
      g.fillStyle(0x9b5de5).fillEllipse(hw / 2 + 2, 13 + hh / 2, hw, hh);
      g.lineStyle(2, INK).strokeEllipse(hw / 2 + 2, 13 + hh / 2, hw, hh);
      g.fillStyle(0xffffff).fillCircle(18, 25, 6).fillCircle(30, 25, 6);
      g.fillStyle(INK).fillCircle(20, 26, 3).fillCircle(32, 26, 3);
      g.lineStyle(2, INK).lineBetween(17, 37, 29, 37);
      g.fillStyle(0xe5484d).fillRect(14, 4, 12, 9);
      g.lineStyle(2, INK).strokeRect(14, 4, 12, 9).lineBetween(9, 13, 31, 13);
    });
    this.paint('dust', 12, 12, (g) => g.fillStyle(0xf4ead5).fillCircle(6, 6, 6));
    this.paint('spark', 10, 10, (g) => g.fillStyle(0xfff3b0).fillCircle(5, 5, 5));
  }

  private drawHudIcons(): void {
    this.paint('heart', 30, 28, (g) => {
      g.fillStyle(INK).fillCircle(9, 9, 9).fillCircle(21, 9, 9).fillTriangle(1, 13, 29, 13, 15, 28);
      g.fillStyle(0xff4d6d).fillCircle(9, 9, 6.5).fillCircle(21, 9, 6.5).fillTriangle(3, 12, 27, 12, 15, 25);
    });
  }
}
