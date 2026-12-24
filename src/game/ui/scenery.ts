/** Soft backgrounds for the menu and story scenes. No outlines, so the foreground stands out. */
import type Phaser from 'phaser';
import { PALETTES, shade, type ThemeId } from '../art/style';

export function sky(scene: Phaser.Scene, theme: ThemeId, from = 0, to = scene.scale.width): Phaser.GameObjects.Graphics {
  const p = PALETTES[theme];
  const height = scene.scale.height;
  const g = scene.add.graphics();
  g.fillGradientStyle(p.skyTop, p.skyTop, p.skyBottom, p.skyBottom).fillRect(from, 0, to - from, height);
  g.fillStyle(p.cloud, 0.85);
  for (let x = from + 70, i = 0; x < to; x += 310, i++) {
    const y = 70 + (i % 3) * 48;
    g.fillCircle(x, y, 20).fillCircle(x + 27, y - 10, 27).fillCircle(x + 56, y + 2, 18).fillRoundedRect(x - 16, y, 88, 22, 11);
  }
  return g;
}

export function hills(scene: Phaser.Scene, theme: ThemeId, baseY: number, from = 0, to = scene.scale.width): void {
  const p = PALETTES[theme];
  const g = scene.add.graphics();
  g.fillStyle(p.hillFar);
  for (let x = from; x < to + 200; x += 330) g.fillEllipse(x + 60, baseY, 420, 220);
  g.fillStyle(p.hillNear);
  for (let x = from; x < to + 200; x += 270) g.fillEllipse(x + 190, baseY + 30, 360, 150);
}

export function ground(scene: Phaser.Scene, theme: ThemeId, y: number, from = 0, to = scene.scale.width): void {
  const p = PALETTES[theme];
  const g = scene.add.graphics();
  g.fillStyle(p.groundFill).fillRect(from, y, to - from, scene.scale.height - y);
  g.fillStyle(p.groundSpot);
  for (let x = from + 25, i = 0; x < to; x += 67, i++) g.fillCircle(x, y + 40 + ((i * 29) % 60), 5 + (i % 3) * 2);
  g.fillStyle(p.groundTop).fillRect(from, y, to - from, 16);
  g.fillStyle(shade(p.groundTop)).fillRect(from, y + 14, to - from, 4);
}
