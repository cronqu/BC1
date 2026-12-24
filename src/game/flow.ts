/**
 * Decides which scene comes next from the saved game state, so loading a save
 * and playing straight through always take the same path.
 */
import type Phaser from 'phaser';
import { getLevel } from '../levels';
import { currentWorld, isGameComplete } from '../rules';
import { session } from './session';

export const SCENE = {
  boot: 'Boot',
  title: 'Title',
  slots: 'Slots',
  customize: 'Customize',
  intro: 'Intro',
  slides: 'Slides',
  level: 'Level',
  hud: 'Hud',
  comingSoon: 'ComingSoon',
} as const;

export const LEVEL_ID = {
  practice: 'practice',
  openingRace: 'openingRace',
  world: (world: string) => `world:${world}`,
  race: (world: string) => `race:${world}`,
} as const;

export interface Stop {
  scene: string;
  data?: { levelId: string };
}

const level = (levelId: string): Stop => ({ scene: SCENE.level, data: { levelId } });

/** Where the current game should be right now. Enters the world if it has not been entered yet. */
export function nextStop(): Stop {
  if (!session.hasGame) return { scene: SCENE.title };
  const s = session.state;
  if (!s.openingRaceDone) return getLevel(LEVEL_ID.openingRace) ? level(LEVEL_ID.openingRace) : { scene: SCENE.comingSoon };
  if (s.slidePicked === null) return { scene: SCENE.slides };
  if (isGameComplete(s)) return { scene: SCENE.comingSoon };

  const world = currentWorld(s);
  if (!world) return { scene: SCENE.comingSoon };
  const id = s.progress.raceActive ? LEVEL_ID.race(world) : LEVEL_ID.world(world);
  if (!getLevel(id)) return { scene: SCENE.comingSoon };
  session.enterWorld();
  return level(id);
}

/** Moves on from the calling scene. The HUD only runs beside a level. */
export function go(from: Phaser.Scene, stop: Stop = nextStop()): void {
  if (stop.scene !== SCENE.level) from.scene.stop(SCENE.hud);
  from.scene.start(stop.scene, stop.data);
}

/** Called once by BootScene when the textures are ready. */
export function start(from: Phaser.Scene): void {
  if (import.meta.env.DEV) {
    // Development shortcuts: ?level=practice, ?level=world:ice&score=64&lives=3, ?level=race:ice, ?scene=Slides
    const params = new URLSearchParams(window.location.search);
    const id = params.get('level');
    const sceneKey = params.get('scene');
    if (id || sceneKey) {
      session.startNewGame(null);
      const kind = id ? getLevel(id)?.kind : undefined;
      if (kind === 'world' || kind === 'thiefRace' || sceneKey === SCENE.slides) session.finishOpeningRace(false);
      if (kind === 'world' || kind === 'thiefRace') {
        session.pickSlide(0);
        session.override({ score: 0 });
        session.enterWorld();
        if (kind === 'thiefRace') session.startRace();
      }
      const score = params.get('score');
      const lives = params.get('lives');
      if (score !== null) session.override({ score: Number(score) });
      if (lives !== null) session.override({ lives: Number(lives) });
      go(from, id ? level(id) : { scene: sceneKey as string });
      return;
    }
  }
  go(from, { scene: SCENE.title });
}
