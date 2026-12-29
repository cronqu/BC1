/** Things that move in the Mansion's rooms: pendulums, wheels and flames. */
import type Phaser from 'phaser';
import { canvasTexture } from '../art/canvas';
import { MOVING } from '../art/decorManor';
import type { ThemeId } from '../art/style';
import { faded } from '../art/tiers';
import { CONFIG } from '../../config';
import { ambientTween } from './stillness';

/**
 * Adds the moving parts of a decor piece. Every part is one still picture that a tween turns or fades, so nothing is
 * drawn again while the game runs.
 * With reduced motion on the parts hang still: straight down, upright and fully lit.
 */
export function moveManorDecor(scene: Phaser.Scene, piece: Phaser.GameObjects.Image, kind: string, theme: ThemeId): void {
  const parts = MOVING[kind as keyof typeof MOVING] ?? [];
  const { pendulumDeg, flickerAlpha } = CONFIG.manorArt;
  parts.forEach((part, i) => {
    const key = canvasTexture(scene, `manor-part-${kind}-${i}`, part.w, part.h, part.paint);
    const side = piece.flipX ? -1 : 1;
    const x = piece.x + side * (part.x - piece.width / 2) * piece.scale;
    const y = piece.y - (piece.height - part.y) * piece.scale;
    const image = scene.add.image(x, y, faded(scene, key, 'soft', theme)).setOrigin(part.ox, part.oy).setScale(piece.scale).setDepth(piece.depth + 0.01 * (i + 1));
    const ms = Math.abs(part.ms);
    const rest = (): void => void image.setAngle(0).setAlpha(1);
    if (part.how === 'spin') ambientTween(scene, { targets: image, angle: part.ms < 0 ? -360 : 360, duration: ms, repeat: -1 }, rest);
    else if (part.how === 'swing') ambientTween(scene, { targets: image, angle: { from: -pendulumDeg, to: pendulumDeg }, duration: ms, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }, rest);
    else ambientTween(scene, { targets: image, alpha: { from: 1, to: flickerAlpha }, duration: ms, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }, rest);
  });
}
