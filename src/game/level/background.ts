/** Sky and layered scenery behind the level, chosen by theme, plus its light and weather. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { ensureBackdropTextures, flakeTexture, LAYER_H, LAYERS, layerSpan, MID, midTexture, vistaTexture } from '../art/backdrop';
import { random } from '../art/canvas';
import { Atmosphere } from './atmosphere';
import { SetPieces } from './setPieces';

const BLEED = 4;
const HORIZON = 420;
/** In flat levels the layers end just behind the ground line. Gaps in the ground have their own picture. */
const HEM = 14;
/** Where the scenery starts in its picture, so the village or tower shows early in the level. */
const MID_OFFSET = 211;

interface Flake {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  factor: number;
  speed: number;
}

export class Background {
  private vista: Phaser.GameObjects.Image;
  private mid: Phaser.GameObjects.TileSprite;
  private flakes: Flake[] = [];
  private fallen = 0;
  private width = 0;
  private vistaHeight: number;
  /** The part of the view the far scenery shows in, from the left. A race building hides the rest. */
  private shown = { x: -1, w: -1 };
  private atmosphere: Atmosphere;
  private setPieces: SetPieces;

  constructor(
    private scene: Phaser.Scene,
    private level: LevelData,
  ) {
    const V = CONFIG.view;
    const theme = level.theme;
    ensureBackdropTextures(scene, theme);
    midTexture(scene, theme, HORIZON);

    // The moving picture is only as tall as what shows of it.
    const bottom = level.height <= V.height ? HORIZON + HEM : V.height;
    const midSolid = HORIZON - LAYERS[2].above + layerSpan(scene, theme, 2).solid;
    const midFirst = Math.max(0, HORIZON - LAYERS[1].above - MID.top + layerSpan(scene, theme, 1).first);
    // Tall levels show the foot of the scenery beside the building, so the picture reaches all the way down.
    this.vistaHeight = level.race ? V.height : Math.min(bottom, midSolid + 1);

    this.vista = scene.add.image(-BLEED, 0, '__DEFAULT').setOrigin(0).setScrollFactor(0).setDepth(-30);
    const midEnd = Math.min(LAYER_H, bottom - MID.top);
    this.mid = scene.add
      .tileSprite(-BLEED, MID.top + midFirst, 16, midEnd - midFirst, `bg-mid-${theme}`)
      .setTilePosition(MID_OFFSET, midFirst)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-26);
    this.setPieces = new SetPieces(scene, level);

    if (theme === 'ice') {
      const key = flakeTexture(scene);
      const rand = random(2024);
      for (let i = 0; i < CONFIG.effects.snowflakes; i++) {
        const near = rand();
        // Behind the play layer, but in front of a race building.
        const image = scene.add.image(0, 0, key).setScrollFactor(0).setDepth(level.race ? -8.5 : -8).setScale(0.45 + near * 0.75).setAlpha(0.55 + near * 0.35);
        this.flakes.push({
          image,
          x: rand() * V.maxWidth,
          y: rand() * V.height,
          factor: 0.2 + near * 0.6,
          speed: CONFIG.effects.snowSpeed * (0.6 + near * 0.8),
        });
      }
    }
    this.atmosphere = new Atmosphere(scene, level);
    this.resize(scene.scale.width);
  }

  /** Only on the first frame and when the window changes shape. */
  private resize(width: number): void {
    this.width = width;
    this.vista.setTexture(vistaTexture(this.scene, this.level.theme, width + BLEED * 2, this.vistaHeight, HORIZON));
    this.shown = { x: -1, w: -1 };
  }

  /** Works out which strip of the far scenery can be seen, and draws only that. */
  private uncover(): void {
    const cam = this.scene.cameras.main;
    const full = cam.width + BLEED * 2;
    let x = 0;
    let w = full;
    const building = this.level.race?.building;
    if (building && cam.scrollY > building.y) {
      const left = Math.ceil(building.x - cam.scrollX) + BLEED;
      const right = Math.floor(building.x + building.w - cam.scrollX) + BLEED;
      // The view is narrower than the building, so at most one side shows.
      if (right < full) [x, w] = [Math.max(0, right - 1), full - Math.max(0, right - 1)];
      else w = Math.max(0, left + 1);
    }
    if (x === this.shown.x && w === this.shown.w) return;
    this.shown = { x, w };
    this.vista.setVisible(w > 0).setCrop(x, 0, w, this.vistaHeight);
    this.mid.setVisible(w > 0).setX(x - BLEED);
    this.mid.width = Math.max(1, w);
  }

  update(deltaMs: number): void {
    const cam = this.scene.cameras.main;
    this.fallen += deltaMs / 1000;
    if (cam.width !== this.width) this.resize(cam.width);
    this.uncover();
    this.mid.tilePositionX = MID_OFFSET + cam.scrollX * MID.parallax + this.shown.x;
    this.setPieces.update(this.shown.w < cam.width, deltaMs);
    const span = cam.width + 24;
    const fall = CONFIG.view.height + 24;
    for (const f of this.flakes) {
      const x = f.x - cam.scrollX * f.factor + Math.sin(this.fallen * 0.8 + f.y) * 14;
      f.image.setPosition((((x % span) + span) % span) - 12, ((f.y + this.fallen * f.speed) % fall) - 12);
    }
    this.atmosphere.update(deltaMs);
  }
}
