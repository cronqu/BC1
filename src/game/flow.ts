/**
 * Decides which scene comes next from the saved game state, so loading a save
 * and playing straight through always take the same path.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../config';
import { getLevel } from '../levels';
import { currentWorld, isGameComplete, type FloorStyle, type FloorVisit, type GameState, type WorldId } from '../rules';
import { mansionLevelId, mansionRaceId, type ManorSet } from './level/mansionPlan';
import { devBreak } from './devBreak';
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
  pads: 'Pads',
  comingSoon: 'ComingSoon',
  flight: 'Flight',
  story: 'Story',
  victory: 'VictoryScene',
  break: 'Break',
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
  data?: { levelId: string; peek?: boolean } | { storyId: string; after?: Stop } | { from: WorldId; to: WorldId };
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

// ----- World 8, the Mansion: the lobby, the floor the hero is on, or the roof race -----

/** Development only: ?manor=test plays the small test mansion instead, also after a reload. */
const manorSet = (): ManorSet =>
  import.meta.env.DEV && new URLSearchParams(window.location.search).get('manor') === 'test' ? 'test' : 'real';

const manorLevelNow = (s: GameState): string =>
  s.progress.raceActive ? mansionRaceId(manorSet()) : mansionLevelId(s.mansion.currentStyle, manorSet());

/** Where the current game should be right now. Enters the world if it has not been entered yet. */
export function nextStop(): Stop {
  if (!session.hasGame) return { scene: SCENE.title };
  const s = session.state;
  if (!s.openingRaceDone) return getLevel(LEVEL_ID.openingRace) ? level(LEVEL_ID.openingRace) : { scene: SCENE.comingSoon };
  if (s.slidePicked === null) return { scene: SCENE.slides };
  // A finished game: the ending, also when its slot is continued or the page was reloaded during it.
  if (isGameComplete(s)) return { scene: SCENE.victory };

  const world = currentWorld(s);
  if (!world) return { scene: SCENE.comingSoon };
  // The get-ready break comes before the race, also after a reload or "Continue" from the title.
  if (s.progress.breakOwed && !devBreak().off) return { scene: SCENE.break };
  const id = world === 'mansion' ? manorLevelNow(s) : s.progress.raceActive ? LEVEL_ID.race(world) : LEVEL_ID.world(world);
  if (!getLevel(id)) return { scene: SCENE.comingSoon };
  // Read before entering: the world's story and fly-over play on the first visit only.
  const firstVisit = !s.progress.entered && !s.progress.raceActive;
  session.enterWorld();
  return firstVisit ? story(`world:${world}:start`, withPeek(level(id))) : level(id);
}

/** Moves on from the calling scene. The HUD only runs beside a level. */
export function go(from: Phaser.Scene, stop: Stop = nextStop()): void {
  if (stop.scene !== SCENE.level) {
    from.scene.stop(SCENE.hud);
    from.scene.stop(SCENE.pads);
  }
  from.scene.start(stop.scene, stop.data);
}

/**
 * Development shortcuts only: makes the level's world the current one, so the worlds before it
 * count as finished. A position moves it there in the order first.
 */
function makeCurrentWorld(levelId: string, position: string | null): void {
  const manor = !!getLevel(levelId)?.mansion || levelId === 'test:manor-race'; // floors and fixtures are World 8 too
  const name = manor ? 'mansion' : /^(?:world|race):(\w+)$/.exec(levelId)?.[1];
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

/**
 * Development shortcuts only: the mansion as on arriving in the lobby (style null) or on a floor,
 * with this many other floors chased before.
 */
export function devManorArrive(style: FloorStyle | null, floor = 1, chased = 0): void {
  const { mansion, progress } = session.state;
  const others = mansion.styleOrder.filter((s) => s !== style).slice(0, Math.max(0, chased));
  const visits: FloorVisit[] = others.map((s, i) => ({ floor: 101 + i, style: s, chased: true }));
  if (style) visits.push({ floor, style, chased: chased >= mansion.styleOrder.length });
  session.override({
    mansion: { ...mansion, visits, currentFloor: style ? floor : null, currentStyle: style },
    progress: { ...progress, safeGround: null },
  });
}

/** Called once by BootScene when the textures are ready. */
export function start(from: Phaser.Scene): void {
  if (import.meta.env.DEV) {
    // Development shortcuts: ?level=practice, ?level=world:ice&score=64&lives=3, ?level=race:ice&peek=1,
    // ?scene=Slides, ?scene=Story&story=world:ice:start, ?level=race:ice&position=2 (0 is the first world played),
    // ?level=world:ice&score=120&wait=1 (keep the thief's wait for Maya), ?maya=2 (her hiding place, levels/hidingPlaces.ts)
    const params = new URLSearchParams(window.location.search);
    const id = params.get('level');
    const sceneKey = params.get('scene');
    if (sceneKey === SCENE.story) {
      session.startNewGame(null);
      go(from, story(params.get('story') ?? '', { scene: SCENE.title }));
      return;
    }
    // ?scene=VictoryScene: a finished game with sample stats.
    if (sceneKey === SCENE.victory) {
      session.startNewGame(null);
      session.finishOpeningRace(false);
      session.pickSlide(0);
      const { worldOrder, stats } = session.state;
      session.override({ worldIndex: worldOrder.length, stats: { ...stats, playTimeMs: 5_432_000, coinsCollected: 912, livesLost: 4 } });
      go(from, { scene: SCENE.victory });
      return;
    }
    // ?maya=<n> fixes where she hides for this whole page. The browser playtests set window.__mayaPlace before the
    // page loads, for the same thing.
    const pin = params.get('maya') ?? (window as { __mayaPlace?: number }).__mayaPlace;
    if (pin !== undefined && pin !== null) session.setMayaPin(Number(pin));
    if (id || sceneKey) {
      session.startNewGame(null);
      const kind = id ? getLevel(id)?.kind : undefined;
      if (kind === 'world' || kind === 'thiefRace' || sceneKey === SCENE.slides) session.finishOpeningRace(false);
      if (kind === 'world' || kind === 'thiefRace') {
        session.pickSlide(0);
        makeCurrentWorld(id!, params.get('position'));
        session.override({ score: 0 });
        session.enterWorld();
        // ?level=floor:attic&floor=42&chased=2 (chased: other floors already done)
        const manor = getLevel(id!)?.mansion;
        if (manor) devManorArrive(manor.floor ?? null, Number(params.get('floor') ?? 1), Number(params.get('chased') ?? 0));
        if (kind === 'thiefRace') session.startRace(false); // a shortcut owes no break
      }
      if (params.has('portalSpot')) session.forcePortalSpot(Number(params.get('portalSpot')));
      // ?ride=1 starts on Maya with the whole ride; ?ride=8 with 8 seconds left (world levels).
      const ride = params.get('ride');
      if (ride !== null) {
        const companionMs = Number(ride) > 1 ? Number(ride) * 1000 : CONFIG.companion.rideMs;
        session.override({ progress: { ...session.state.progress, companionMs, companionTotalMs: companionMs } });
      }
      const score = params.get('score');
      const lives = params.get('lives');
      // A score set by hand also ends the thief's wait for Maya, so ?score=100 still calls the race at once.
      // Add &wait=1 to keep her to be reached first.
      if (score !== null) {
        session.override({ score: Number(score) });
        if (params.get('wait') !== '1') session.passCompanion();
      }
      if (lives !== null) session.override({ lives: Number(lives) });
      const stop = id ? level(id) : { scene: sceneKey as string };
      go(from, params.get('peek') === '1' ? withPeek(stop) : stop);
      return;
    }
  }
  go(from, { scene: SCENE.title });
}
