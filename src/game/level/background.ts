/** Sky and layered scenery behind the level, chosen by theme, plus its light and weather. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { ensureBackdropTextures, flakeTexture, LAYERS, layerSpan, MID, midTexture, vistaTexture } from '../art/backdrop';
import { random } from '../art/canvas';
import { Atmosphere } from './atmosphere';

const BLEED = 4;
const HORIZON = 420;

interface Flake {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  factor: number;
  speed: number;
}

export class Background {
  private vista: Phaser.GameObjects.Image;
  private layers: { sprite: Phaser.GameObjects.TileSprite; factor: number; offset: number }[] = [];
  private flakes: Flake[] = [];
  private fallen = 0;
  private width = 0;
  private vistaHeight: number;
  private atmosphere: Atmosphere;

  constructor(
    private scene: Phaser.Scene,
    private level: LevelData,
  ) {
    const V = CONFIG.view;
    const C = CONFIG.camera;
    const theme = level.theme;
    ensureBackdropTextures(scene, theme);
    midTexture(scene, theme, HORIZON);

    // Each moving picture is only as tall as what shows of it.
    const close = LAYERS.length - 1;
    const closeTop = HORIZON - LAYERS[close].above;
    const closeSpan = layerSpan(scene, theme, close);
    const midSolid = HORIZON - LAYERS[2].above + layerSpan(scene, theme, 2).solid;
    const midFirst = HORIZON - LAYERS[1].above - MID.top + layerSpan(scene, theme, 1).first;
    this.vistaHeight = Math.min(V.height, midSolid + 1);

    this.vista = scene.add.image(-BLEED, 0, '__DEFAULT').setOrigin(0).setScrollFactor(0).setDepth(-30);
    for (let x = 60, i = 0; x < level.width * C.cloudParallax + V.maxWidth; x += 250, i++) {
      scene.add
        .image(x, 46 + ((x * 7) % 70), `${i % 2 ? 'cloud2' : 'cloud'}-${theme}`)
        .setScale(0.5 + ((i * 3) % 5) * 0.09)
        .setScrollFactor(C.cloudParallax, 1)
        .setDepth(-28)
        .setAlpha(0.82);
    }
    const layer = (key: string, y: number, from: number, to: number, factor: number, depth: number, offset: number): void => {
      const sprite = scene.add
        .tileSprite(-BLEED, y, 16, to - from, key)
        .setTilePosition(offset, from)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(depth);
      this.layers.push({ sprite, factor, offset });
    };
    const midEnd = Math.min(256, closeTop + closeSpan.solid + 1 - MID.top);
    layer(`bg-mid-${theme}`, MID.top + midFirst, midFirst, midEnd, MID.parallax, -26, 211);
    layer(`bg-close-${theme}`, closeTop + closeSpan.first, closeSpan.first, V.height - closeTop, C.layerParallax[close], -24, 633);

    if (theme === 'ice') {
      const key = flakeTexture(scene);
      const rand = random(2024);
      for (let i = 0; i < CONFIG.effects.snowClusters; i++) {
        const near = i % 2 === 0;
        const image = scene.add
          .image(0, 0, key)
          .setScrollFactor(0)
          .setDepth(-12)
          .setAlpha(near ? 0.9 : 0.65)
          .setScale(near ? 1 : 0.65)
          .setAngle(90 * Math.floor(rand() * 4))
          .setFlipX(rand() > 0.5);
        this.flakes.push({
          image,
          x: rand() * V.maxWidth,
          y: rand() * V.height,
          factor: near ? 0.5 : 0.25,
          speed: CONFIG.effects.snowSpeed * (near ? 1 : 0.6),
        });
      }
    }
    this.atmosphere = new Atmosphere(scene, level);
    this.resize(scene.scale.width);
  }

  /** Only on the first frame and when the window changes shape. */
  private resize(width: number): void {
    this.width = width;
    const full = width + BLEED * 2;
    this.vista.setTexture(vistaTexture(this.scene, this.level.theme, full, this.vistaHeight, HORIZON));
    for (const layer of this.layers) layer.sprite.width = full;
  }

  update(deltaMs: number): void {
    const cam = this.scene.cameras.main;
    this.fallen += deltaMs / 1000;
    if (cam.width !== this.width) this.resize(cam.width);
    for (const layer of this.layers) layer.sprite.tilePositionX = layer.offset + cam.scrollX * layer.factor;
    const span = cam.width + 96;
    const fall = CONFIG.view.height + 96;
    for (const f of this.flakes) {
      const x = f.x - cam.scrollX * f.factor + Math.sin(this.fallen * 0.8 + f.y) * 14;
      f.image.setPosition((((x % span) + span) % span) - 48, ((f.y + this.fallen * f.speed) % fall) - 48);
    }
    this.atmosphere.update(deltaMs);
  }
}
