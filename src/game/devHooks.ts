/** Test hooks for the development server only. main.ts guards the call so builds drop this file. */
import type Phaser from 'phaser';
import type { HudScene } from './scenes/HudScene';
import type { LevelScene } from './scenes/LevelScene';
import { session } from './session';
import { ui } from './shared';

export function installDevHooks(game: Phaser.Game): void {
  const level = (): LevelScene => game.scene.getScene('Level') as LevelScene;
  const hud = (): HudScene => game.scene.getScene('Hud') as HudScene;

  (window as unknown as Record<string, unknown>).__coinChase = {
    getState() {
      const l = level();
      const c = l.controller;
      if (!c) return null;
      return {
        x: c.x,
        y: c.feetY, // feet, not the centre
        vx: l.playerBody.velocity.x,
        vy: l.playerBody.velocity.y,
        onGround: c.onGround,
        onLadder: c.onLadder !== null,
        score: session.state.score,
        lives: session.state.lives,
        invulnerable: l.invulnerableMs > 0,
        paused: ui.paused,
      };
    },
    teleport: (x: number, y: number) => level().teleport(x, y),
    setScore: (score: number) => session.override({ score }),
    setLives: (lives: number) => session.override({ lives }),
    levelInfo() {
      const l = level();
      return {
        ...l.level,
        view: { width: game.scale.width, height: game.scale.height },
        bridgesOpen: l.level.bridges.filter((b) => l.isBridgeOpen(b.id)).map((b) => b.id),
        buttons: (hud().buttons ?? []).map((b) => ({
          name: b.name,
          x: b.x,
          y: b.y,
          size: b.r * 2,
          visible: b.view.visible,
        })),
      };
    },
  };
}
