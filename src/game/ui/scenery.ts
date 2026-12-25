/** Layered backgrounds for the menu and story scenes, matching the levels. */
import type Phaser from 'phaser';
import { ensureBackdropTextures, floorColour, LAYER_H, layerKey, layerSpan, LAYERS, paintSky } from '../art/backdrop';
import { canvasTexture, css, gradient, random } from '../art/canvas';
import { landmarkTexture, type LandmarkId } from '../art/landmarks';
import { mix, PALETTES, type ThemeId } from '../art/style';
import { PAD, paintTerrain } from '../art/terrain';

/** A big set piece in a menu or story: which one, where its centre stands, and its size. */
export interface Piece {
  id: LandmarkId;
  x: number;
  scale?: number;
  /** Raised above the ground by this much, for things that float. */
  up?: number;
  flip?: boolean;
}

/** Fills the stage with sky, a sun or moon, clouds and light. */
export function sky(scene: Phaser.Scene, theme: ThemeId, from = 0, to = scene.scale.width): Phaser.GameObjects.Image {
  ensureBackdropTextures(scene, theme);
  const [w, h] = [Math.ceil(to - from), scene.scale.height];
  return scene.add.image(from, 0, canvasTexture(scene, `menu-sky-${theme}-${w}x${h}`, w, h, (c) => paintSky(c, theme, w, h))).setOrigin(0);
}

/** The layered scenery, with its horizon at baseY and any set pieces standing in it. */
export function hills(scene: Phaser.Scene, theme: ThemeId, baseY: number, from = 0, to = scene.scale.width, pieces: readonly Piece[] = []): void {
  ensureBackdropTextures(scene, theme);
  LAYERS.forEach((layer, i) => {
    if (i + 1 === LAYERS.length) {
      for (const { id, x, scale = 1, up = 0, flip = false } of pieces) {
        scene.add.image(x, baseY + 14 - up, landmarkTexture(scene, theme, id)).setOrigin(0.5, 1).setScale(scale).setFlipX(flip);
      }
    }
    scene.add
      .tileSprite(from, baseY - layer.above, to - from, LAYER_H, layerKey(theme, i))
      .setOrigin(0)
      .setTilePosition(i * 211, 0);
    // Where this layer ends before the next one turns solid, back the gap with its own foot colour.
    if (i + 1 === LAYERS.length) return;
    const end = baseY - layer.above + LAYER_H;
    const solidAt = baseY - LAYERS[i + 1].above + layerSpan(scene, theme, i + 1).solid;
    if (solidAt > end) scene.add.rectangle(from, end - 1, to - from, solidAt - end + 2, layerSpan(scene, theme, i).foot).setOrigin(0);
  });
  const bottom = baseY - LAYERS[LAYERS.length - 1].above + LAYER_H;
  if (bottom < scene.scale.height) {
    scene.add.rectangle(from, bottom - 1, to - from, scene.scale.height - bottom + 1, floorColour(theme)).setOrigin(0);
  }
}

/** A strip of ground with its top at y. A `roof` is laid in stone, with snow or moss on it to suit the theme. */
export function ground(scene: Phaser.Scene, theme: ThemeId, y: number, from = 0, to = scene.scale.width, roof = false): void {
  const height = 512;
  const key = canvasTexture(scene, `menu-ground-${theme}-${roof ? 'roof' : 'soil'}`, 512, height, (c) =>
    paintTerrain(c, theme, { style: roof ? 'stone' : 'ground', surface: 'normal' }, 512, height + 20, false, false),
  );
  scene.add.tileSprite(from, y - PAD.top, to - from, Math.min(height, scene.scale.height - y + PAD.top), key).setOrigin(0);
}

/** A round green hill whose top edge is half an ellipse, with grass hanging over it. */
export function knoll(scene: Phaser.Scene, cx: number, cy: number, w: number, h: number): void {
  const p = PALETTES.meadow;
  const pad = 14;
  const key = canvasTexture(scene, `knoll-${Math.round(w)}x${h}`, w + pad * 2, h / 2 + pad, (c) => {
    const [mx, my] = [w / 2 + pad, h / 2 + pad];
    c.beginPath();
    c.ellipse(mx, my, w / 2, h / 2, 0, Math.PI, 0);
    c.closePath();
    c.fillStyle = gradient(c, 0, pad, 0, my, [[0, 0x5fb236], [0.3, 0x2f8a3c], [1, mix(p.close, 0x14584a, 0.4)]]);
    c.fill();
    const rand = random(8);
    // Rows of blades following the curve, each row darker than the one in front of it.
    const rows: [number, number, number][] = [[0.62, 0x226f3c, 15], [0.76, 0x2f8a3c, 14], [0.88, 0x4aa43a, 13], [0.965, 0x7cc83c, 11], [1, 0xb4e650, 8]];
    for (const [k, colour, len] of rows) {
      c.fillStyle = css(colour);
      c.beginPath();
      for (let i = 0; i < w / 3; i++) {
        const a = Math.PI + rand() * Math.PI;
        const x = mx + (Math.cos(a) * w * k) / 2;
        const y = my + (Math.sin(a) * h * k) / 2;
        const lean = (rand() - 0.5) * 8;
        c.moveTo(x - 2.2, y - 1);
        c.quadraticCurveTo(x + lean * 0.3, y + len * 0.5, x + lean, y + len * (0.5 + rand() * 0.6));
        c.lineTo(x + 2.2, y - 1);
      }
      c.fill();
    }
  });
  scene.add.image(cx, cy, key).setOrigin(0.5, 1);
}
