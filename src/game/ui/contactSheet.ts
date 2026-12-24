/** Development only: lays out many heroes and every character, to check the art by eye. */
import type Phaser from 'phaser';
import type { HeroLook } from '../../rules/types';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { drawHeroPreview } from '../player/HeroView';

export function drawContactSheet(scene: Phaser.Scene, looks: HeroLook[]): void {
  const { width, height } = scene.scale;
  scene.add.rectangle(0, 0, width, height, 0xbfe6ff).setOrigin(0).setDepth(100);
  if (looks.length) {
    const columns = 9;
    const rows = Math.ceil(looks.length / columns);
    looks.forEach((look, i) => {
      const x = ((i % columns) + 0.5) * (width / columns);
      const y = (Math.floor(i / columns) + 1) * (height / rows) - 4;
      drawHeroPreview(scene, look, x, y, 2.1).container.setDepth(101);
    });
    return;
  }
  const keys = [CHARACTER_KEYS.thief, ...CHARACTER_KEYS.rivals, ...CHARACTER_KEYS.townspeople];
  keys.forEach((key, i) => {
    const x = ((i % 5) + 0.5) * (width / 5);
    const y = 195 + Math.floor(i / 5) * 190;
    scene.add.image(x, y, largeCharacter(scene, key, 3)).setOrigin(0.5, 1).setDepth(101);
  });
  const small = [...keys, 'helper', 'coin', 'heart'];
  small.forEach((key, i) => scene.add.image(40 + i * 52, 490, key).setOrigin(0.5, 1).setDepth(101));
  ['helper', 'coin', 'heart'].forEach((key, i) => scene.add.image(width - 300 + i * 120, 510, key).setScale(3).setOrigin(0.5, 1).setDepth(101));
}
