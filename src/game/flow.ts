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
  story: 'Story',
} as const;

export const LEVEL_ID = {
  practice: 'practice',
  openingRace: 'openingRace',
  world: (world: string) => `world:${world}`,
  race: (world: string) => `race:${world}`,
} as const;

export interface Stop {
  scene: string;
  /** For a level: its id, and whether to fly over it first. For a story: its id and what follows. */
  data?: { levelId: string; peek?: boolean } | { storyId: string; after?: Stop };
}

const level = (levelId: string): Stop => ({ scene: SCENE.level, data: { levelId } });

/** A story, then `after`. Without `after`, the game works out the next stop when the story ends. */
export const story = (storyId: string, after?: Stop): Stop => ({ scene: SCENE.story, data: { storyId, after } });

/** The same stop, with a fly-over of the level first. */
export const withPeek = (stop: Stop): Stop =>
  stop.data && 'levelId' in stop.data ? { ...stop, data: { ...stop.data, peek: true } } : stop;

export const withoutPeek = (stop: Stop): Stop =>
  stop.data && 'levelId' in stop.data ? { ...stop, data: { levelId: stop.data.levelId } } : stop;

/** The thief has just called the race: the story, the fly-over, then the race. */
export function raceStartStop(): Stop {
  const stop = nextStop();
  const world = currentWorld(session.state);
  return world && stop.scene === SCENE.level ? story(`race:${world}:start`, withPeek(stop)) : stop;
}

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
  // Read before entering: the world's story and fly-over play on the first visit only.
  const firstVisit = !s.progress.entered && !s.progress.raceActive;
  session.enterWorld();
  return firstVisit ? story(`world:${world}:start`, withPeek(level(id))) : level(id);
}

/** Moves on from the calling scene. The HUD only runs beside a level. */
export function go(from: Phaser.Scene, stop: Stop = nextStop()): void {
  if (stop.scene !== SCENE.level) from.scene.stop(SCENE.hud);
  from.scene.start(stop.scene, stop.data);
}

/**
 * Development shortcuts only: makes the level's world the current one, so the worlds before it
 * count as finished. A position moves it there in the order first.
 */
function makeCurrentWorld(levelId: string, position: string | null): void {
  const name = /^(?:world|race):(\w+)$/.exec(levelId)?.[1];
  const order = [...session.state.worldOrder];
  const world = order.find((w) => w === name);
  if (!world) return;
  const to = Number(position);
  if (position !== null && Number.isInteger(to) && to >= 0 && to < order.length) {
    order.splice(order.indexOf(world), 1);
    order.splice(to, 0, world);
  }
  session.override({ worldOrder: order, worldIndex: order.indexOf(world) });
}

/** Called once by BootScene when the textures are ready. */
export function start(from: Phaser.Scene): void {
  if (import.meta.env.DEV) {
    // Development shortcuts: ?level=practice, ?level=world:ice&score=64&lives=3, ?level=race:ice&peek=1,
    // ?scene=Slides, ?scene=Story&story=world:ice:start, ?level=race:ice&position=2 (0 is the first world played)
    const params = new URLSearchParams(window.location.search);
    const id = params.get('level');
    const sceneKey = params.get('scene');
    if (sceneKey === SCENE.story) {
      session.startNewGame(null);
      go(from, story(params.get('story') ?? '', { scene: SCENE.title }));
      return;
    }
    if (id || sceneKey) {
      session.startNewGame(null);
      const kind = id ? getLevel(id)?.kind : undefined;
      if (kind === 'world' || kind === 'thiefRace' || sceneKey === SCENE.slides) session.finishOpeningRace(false);
      if (kind === 'world' || kind === 'thiefRace') {
        session.pickSlide(0);
        makeCurrentWorld(id!, params.get('position'));
        session.override({ score: 0 });
        session.enterWorld();
        if (kind === 'thiefRace') session.startRace();
      }
      if (params.has('portalSpot')) session.forcePortalSpot(Number(params.get('portalSpot')));
      const score = params.get('score');
      const lives = params.get('lives');
      if (score !== null) session.override({ score: Number(score) });
      if (lives !== null) session.override({ lives: Number(lives) });
      const stop = id ? level(id) : { scene: sceneKey as string };
      go(from, params.get('peek') === '1' ? withPeek(stop) : stop);
      return;
    }
  }
  go(from, { scene: SCENE.title });
}
