/** Layered backgrounds for the menu and story scenes, matching the levels. */
import type Phaser from 'phaser';
import { ensureBackdropTextures, floorColour, LAYER_H, layerKey, layerSpan, LAYERS } from '../art/backdrop';
import { canvasTexture } from '../art/canvas';
import { PALETTES, type ThemeId } from '../art/style';
import { PAD, paintTerrain } from '../art/terrain';

/** Fills the stage with sky, a sun or moon and clouds. Returns the sky fill. */
export function sky(scene: Phaser.Scene, theme: ThemeId, from = 0, to = scene.scale.width): Phaser.GameObjects.Graphics {
  ensureBackdropTextures(scene, theme);
  const p = PALETTES[theme];
  const height = scene.scale.height;
  const g = scene.add.graphics();
  const stops: [number, number][] = [[0, p.skyTop], [0.34, p.skyMid], [0.6, p.skyBottom], [0.78, p.skyHorizon], [1, p.haze]];
  for (let i = 1; i < stops.length; i++) {
    const [a, top] = stops[i - 1];
    const [b, bottom] = stops[i];
    // Each band reaches a pixel into the next, so no seam shows between them.
    g.fillGradientStyle(top, top, bottom, bottom).fillRect(from, a * height, to - from, (b - a) * height + 1);
  }
  scene.add.image(from + (to - from) * 0.84, 84, `sun-${theme}`);
  for (let x = from + 90, i = 0; x < to; x += 300, i++) {
    scene.add
      .image(x, 66 + (i % 3) * 46, `${i % 2 ? 'cloud2' : 'cloud'}-${theme}`)
      .setScale(0.75 + (i % 3) * 0.18)
      .setAlpha(0.92);
  }
  return g;
}

/** The layered scenery, with its horizon at baseY. */
export function hills(scene: Phaser.Scene, theme: ThemeId, baseY: number, from = 0, to = scene.scale.width): void {
  ensureBackdropTextures(scene, theme);
  LAYERS.forEach((layer, i) => {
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

export function ground(scene: Phaser.Scene, theme: ThemeId, y: number, from = 0, to = scene.scale.width): void {
  const height = 256;
  const key = canvasTexture(scene, `menu-ground-${theme}`, 512, height, (c) =>
    paintTerrain(c, theme, { style: 'ground', surface: 'normal' }, 512, height, false, false),
  );
  scene.add.tileSprite(from, y - PAD.top, to - from, Math.min(height, scene.scale.height - y + PAD.top), key).setOrigin(0);
}
