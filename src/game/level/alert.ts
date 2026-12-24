/** "The thief has spotted you": a short banner before the race. */
import type Phaser from 'phaser';
import { NAMES } from '../../names';
import { CHARACTER_KEYS, ensureCharacterTextures } from '../art/characters';
import { STYLE } from '../art/style';
import { FONT } from '../shared';

export function showThiefAlert(scene: Phaser.Scene): void {
  ensureCharacterTextures(scene);
  const { width, height } = scene.scale;
  const panel = scene.add.graphics();
  const w = Math.min(width - 40, 640);
  panel.fillStyle(STYLE.uiPanel).fillRoundedRect(-w / 2, -80, w, 180, 24);
  panel.lineStyle(5, STYLE.ink).strokeRoundedRect(-w / 2, -80, w, 180, 24);
  const thief = scene.add.image(0, -26, CHARACTER_KEYS.thief).setScale(1.6);
  const mark = scene.add
    .text(58, -44, '!', {
      fontFamily: FONT,
      fontSize: '62px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#e5484d',
      strokeThickness: 12,
    })
    .setOrigin(0.5);
  const text = scene.add
    .text(0, 52, `Uh-oh! ${NAMES.thief} has spotted you!`, {
      fontFamily: FONT,
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#1d2433',
      align: 'center',
      wordWrap: { width: w - 40 },
    })
    .setOrigin(0.5);
  const box = scene.add.container(width / 2, height / 2 - 60, [panel, thief, mark, text]).setScrollFactor(0).setDepth(50);
  box.setScale(0.6);
  scene.tweens.add({ targets: box, scale: 1, duration: 260, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: mark, alpha: 0.15, duration: 180, yoyo: true, repeat: -1 });
}
