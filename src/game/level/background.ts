/** Sky and layered scenery behind the level, chosen by theme. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { floorColour } from '../art/levelArt';

const BLEED = 4;

export class Background {
  private sky: Phaser.GameObjects.Image;
  private layers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];
  private snow: { sprite: Phaser.GameObjects.TileSprite; factor: number; speed: number }[] = [];
  private fallen = 0;

  constructor(
    private scene: Phaser.Scene,
    level: LevelData,
  ) {
    const V = CONFIG.view;
    const C = CONFIG.camera;
    const theme = level.theme;
    const width = scene.scale.width + BLEED * 2;
    // The background bleeds past the edges so no seam shows when the canvas is scaled.
    this.sky = scene.add.image(-BLEED, 0, `sky-${theme}`).setOrigin(0).setScrollFactor(0).setDepth(-30);
    for (let x = 80; x < level.width * C.cloudParallax + V.maxWidth; x += 270) {
      scene.add
        .image(x, 70 + ((x * 7) % 90), `cloud-${theme}`)
        .setScrollFactor(C.cloudParallax, 1)
        .setDepth(-25)
        .setAlpha(theme === 'ice' ? 0.75 : 0.95);
    }
    const layer = (key: string, y: number, factor: number, depth: number): void => {
      const sprite = scene.add.tileSprite(-BLEED, y, width, 256, key).setOrigin(0).setScrollFactor(0).setDepth(depth);
      this.layers.push({ sprite, factor });
    };
    layer(`hills-far-${theme}`, 200, C.hillsParallax[0], -22);
    layer(`hills-near-${theme}`, 250, C.hillsParallax[1], -21);
    scene.add
      .rectangle(-BLEED, 505, V.maxWidth + BLEED * 2, V.height - 505, floorColour(theme))
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-21);
    if (theme === 'ice') {
      const flakes = (factor: number, speed: number, scale: number, alpha: number): void => {
        const sprite = scene.add
          .tileSprite(-BLEED, 0, width, V.height, 'snow-fall')
          .setOrigin(0)
          .setScrollFactor(0)
          .setDepth(-12)
          .setAlpha(alpha)
          .setTileScale(scale);
        this.snow.push({ sprite, factor, speed });
      };
      flakes(0.25, CONFIG.effects.snowSpeed * 0.6, 0.7, 0.7);
      flakes(0.5, CONFIG.effects.snowSpeed, 1, 0.9);
    }
  }

  update(deltaMs: number): void {
    const cam = this.scene.cameras.main;
    this.fallen += deltaMs / 1000;
    this.sky.setDisplaySize(cam.width + BLEED * 2, CONFIG.view.height);
    for (const layer of this.layers) {
      layer.sprite.width = cam.width + BLEED * 2;
      layer.sprite.tilePositionX = cam.scrollX * layer.factor;
    }
    for (const s of this.snow) {
      s.sprite.width = cam.width + BLEED * 2;
      const scale = s.sprite.tileScaleX;
      s.sprite.tilePositionX = (cam.scrollX * s.factor + Math.sin(this.fallen * 0.8) * 14) / scale;
      s.sprite.tilePositionY = (-this.fallen * s.speed) / scale;
    }
  }
}
