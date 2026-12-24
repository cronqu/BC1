/** Test hooks for the development server only. main.ts guards the call so builds drop this file. */
import type Phaser from 'phaser';
import { getLevel } from '../levels';
import { audio } from './audio';
import { raceTuning } from './level/race/RaceController';
import type { HudScene } from './scenes/HudScene';
import type { LevelScene } from './scenes/LevelScene';
import { session } from './session';
import { EVENTS, ui } from './shared';

export function installDevHooks(game: Phaser.Game): void {
  const level = (): LevelScene => game.scene.getScene('Level') as LevelScene;
  const hud = (): HudScene => game.scene.getScene('Hud') as HudScene;

  const counts = (): Record<string, number> => ({
    notices: document.querySelectorAll('#rotate-notice').length,
    ...Object.fromEntries(Object.values(EVENTS).map((e) => [e, game.events.listenerCount(e)])),
  });

  /** Starts any level by id, setting up a game for it first if needed. */
  function startLevel(id: string): void {
    if (!session.hasGame) session.startNewGame(null);
    const kind = getLevel(id)?.kind;
    if (kind === 'world' || kind === 'thiefRace') {
      if (!session.state.openingRaceDone) session.finishOpeningRace(false);
      if (session.state.slidePicked === null) session.pickSlide(0);
      session.enterWorld();
      if (kind === 'thiefRace') session.startRace();
    }
    for (const scene of game.scene.getScenes(false)) {
      const { key } = scene.scene;
      if (key !== 'Boot' && (scene.scene.isActive() || scene.scene.isPaused())) game.scene.stop(key);
    }
    game.scene.start('Level', { levelId: id });
  }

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
        levelId: l.levelId,
        kind: l.level.kind,
        surface: l.surface,
        riding: l.movers.riding?.id ?? null,
        coinsLeft: l.coins.left.length,
        coinsWaiting: l.coins.waiting.length,
        stashTaken: session.state.progress.stashTaken,
        collected: session.state.progress.collectedCoinIds.length,
        alerting: l.alerting,
        peeking: l.peek !== null,
        raceActive: session.state.progress.raceActive,
        safe: { ...l.safe },
      };
    },
    startLevel,
    /** Music and sound state, read only. */
    audio: { state: () => audio.state() },
    /** The fly-over before a level, or null. */
    peek: () => {
      const l = level();
      if (!l.peek) return null;
      return { ...l.peek.state, camera: { x: l.cameras.main.scrollX, y: l.cameras.main.scrollY } };
    },
    /** Race levels: state, and controls for the tests. */
    race: {
      state: () => level().race?.state ?? null,
      setSpeedMultiplier: (m: number) => {
        raceTuning.speedMultiplier = m;
      },
      skipCountdown: () => level().race?.skipCountdown(),
      hud: () => hud().raceBoxes,
    },
    listenerCounts: counts,
    /** Throws the current game away and starts a level in a new one. */
    newGame(id: string) {
      session.startNewGame(null);
      startLevel(id);
    },
    /** Level element states: crumbling ice, moving platforms, traps, helpers. */
    elements() {
      const l = level();
      return {
        crumbling: l.crumbling.states,
        movers: l.movers.states,
        traps: l.traps.states,
        helpers: l.helpers.states,
        coins: l.coins.left,
        waiting: l.coins.waiting,
        camera: { x: l.cameras.main.scrollX, width: l.cameras.main.width },
      };
    },
    collectCoin: (id: string) => level().coins.collectById(id),
    /** Saves into a slot from now on (dev starts are not saved). */
    useSlot: (slot: number) => {
      session.slot = slot;
    },
    session: () => ({ hasGame: session.hasGame, slot: session.slot, state: session.state }),
    messages: () => hud().messages,
    /** Where messages, the countdown, the progress bar and the player are, in game pixels. */
    layout: () =>
      game.scene.isActive('Hud') ? { boxes: hud().messageBoxes, race: hud().raceBoxes, player: ui.player } : null,
    menu: () => hud().menu,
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
