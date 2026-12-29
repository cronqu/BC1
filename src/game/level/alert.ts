/** "The thief has spotted you": a short banner before the race. */
import type Phaser from 'phaser';
import { NAMES } from '../../names';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { STYLE } from '../art/style';
import { FONT } from '../shared';
import { bevel } from '../ui/widgets';
import { audio } from '../audio';
import { reducedMotion } from '../motion';

export function showThiefAlert(scene: Phaser.Scene): void {
  const { width, height } = scene.cameras.main; // the picture
  const w = Math.min(width - 40, 640);
  const panel = bevel(scene, -w / 2, -80, w, 180, 24, STYLE.uiPanel, { line: STYLE.ink, lineWidth: 4 });
  const thief = scene.add.image(0, -26, largeCharacter(scene, CHARACTER_KEYS.thief, 1.6));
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
  const box = scene.add.container(width / 2, height / 2 - 30, [panel, thief, mark, text]).setScrollFactor(0).setDepth(50);
  audio.sfx('alert');
  if (reducedMotion()) return; // the banner is simply there
  box.setScale(0.6);
  scene.tweens.add({ targets: box, scale: 1, duration: 260, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: mark, alpha: 0.15, duration: 180, yoyo: true, repeat: -1 });
}
