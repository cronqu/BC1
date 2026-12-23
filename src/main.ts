import Phaser from 'phaser';
import { CONFIG } from './config';
import { installDevHooks } from './game/devHooks';
import { BootScene } from './game/scenes/BootScene';
import { HudScene } from './game/scenes/HudScene';
import { LevelScene } from './game/scenes/LevelScene';

/** The height is fixed; the width follows the shape of the window. */
function viewWidth(): number {
  const { height, minWidth, maxWidth } = CONFIG.view;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return Phaser.Math.Clamp(Math.round(height * aspect), minWidth, maxWidth);
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#14202e',
  antialias: true,
  pixelArt: false,
  roundPixels: true,
  // Real frame times: smoothing would slow the game below 60 fps just after loading. LevelScene caps long frames.
  fps: { smoothStep: false },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: viewWidth(),
    height: CONFIG.view.height,
  },
  physics: {
    default: 'arcade',
    // customUpdate: LevelScene steps the world itself so it can cap long frames.
    arcade: { fps: CONFIG.physics.stepsPerSecond, fixedStep: true, customUpdate: true },
  },
  scene: [BootScene, LevelScene, HudScene],
});

function fit(): void {
  const width = viewWidth();
  if (width !== game.scale.width) game.scale.setGameSize(width, CONFIG.view.height);
  else game.scale.refresh();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => window.setTimeout(fit, 200));

if (import.meta.env.DEV) installDevHooks(game);
