/**
 * Where the game picture sits on the canvas. On a touch screen the level and the HUD keep to the
 * middle and the controls get the panels beside it (rules/panels.ts). Scenes follow PICTURE_EVENT,
 * sent on every change of the window's size and when touch first switches on.
 */
import type Phaser from 'phaser';
import { pictureLayout, type Picture } from '../../rules/panels';

export const PICTURE_EVENT = 'coin:picture';

let touch = navigator.maxTouchPoints > 0;
export const touchOn = (): boolean => touch;

/** CSS pixels per game pixel. */
export const shownScale = (scale: Phaser.Scale.ScaleManager): number => (scale.displayScale.x > 0 ? 1 / scale.displayScale.x : 1);

export const picture = (scale: Phaser.Scale.ScaleManager): Picture => pictureLayout(scale.width, shownScale(scale), touch);

/** Keeps this scene's camera to the picture. */
export function framePicture(scene: Phaser.Scene): void {
  const p = picture(scene.scale);
  scene.cameras.main.setViewport(p.left, 0, p.width, scene.scale.height);
}

export function installPicture(game: Phaser.Game): void {
  game.scale.on('resize', () => game.events.emit(PICTURE_EVENT));
  window.addEventListener(
    'touchstart',
    () => {
      if (touch) return;
      touch = true;
      game.events.emit(PICTURE_EVENT);
    },
    { passive: true },
  );
}
