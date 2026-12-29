import Phaser from 'phaser';
import { CONFIG } from './config';
import { installAudio } from './game/audio';
import { installAutosave } from './game/autosave';
import { installDevHooks } from './game/devHooks';
import { BootScene } from './game/scenes/BootScene';
import { BreakScene } from './game/scenes/BreakScene';
import { ComingSoonScene } from './game/scenes/ComingSoonScene';
import { CustomizeScene } from './game/scenes/CustomizeScene';
import { HudScene } from './game/scenes/HudScene';
import { IntroScene } from './game/scenes/IntroScene';
import { LevelScene } from './game/scenes/LevelScene';
import { PadsScene } from './game/scenes/PadsScene';
import { SlidesScene } from './game/scenes/SlidesScene';
import { SlotsScene } from './game/scenes/SlotsScene';
import { TitleScene } from './game/scenes/TitleScene';
import { FlightScene } from './game/story/FlightScene';
import { StoryScene } from './game/story/StoryScene';
import { VictoryScene } from './game/story/VictoryScene';
import { installPicture } from './game/ui/picture';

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
  // All sound comes from game/audio, so Phaser needs no audio context of its own.
  audio: { noAudio: true },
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
  // The first scene starts by itself. Keys match SCENE in game/flow.ts.
  scene: [BootScene, TitleScene, SlotsScene, CustomizeScene, IntroScene, StoryScene, SlidesScene, ComingSoonScene, LevelScene, HudScene, PadsScene, VictoryScene, FlightScene, BreakScene],
});

function fit(): void {
  const width = viewWidth();
  if (width !== game.scale.width) game.scale.setGameSize(width, CONFIG.view.height);
  else game.scale.refresh();
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => window.setTimeout(fit, 200));

installPicture(game);
installAutosave();
installAudio();

if (import.meta.env.DEV) installDevHooks(game);
