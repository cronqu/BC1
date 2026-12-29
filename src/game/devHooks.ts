/** Test hooks for the development server only. main.ts guards the call so builds drop this file. */
import type Phaser from 'phaser';
import { CONFIG } from '../config';
import { showMayaArt } from './art/companionDemo';
import { getLevel } from '../levels';
import type { FloorStyle, PowerUpId, Preferences, ShopItems, WorldId } from '../rules';
import { registerPrompt } from './level/actionPrompts';
import { mansionLevelId } from './level/mansionPlan';
import { audio } from './audio';
import { SCENE, devManorArrive, nextStop } from './flow';
import { darkTuning } from './level/dark';
import { fallTuning } from './level/falling';
import { motion, reducedMotion } from './motion';
import { ladderTuning } from './level/ladders';
import type { WhenOccupied } from './level/ladderPlan';
import { raceTuning } from './level/race/RaceController';
import type { HudScene } from './scenes/HudScene';
import type { LevelScene } from './scenes/LevelScene';
import { session } from './session';
import { EVENTS, ui } from './shared';

export function installDevHooks(game: Phaser.Game): void {
  const level = (): LevelScene => game.scene.getScene('Level') as LevelScene;
  const hud = (): HudScene => game.scene.getScene('Hud') as HudScene;
  /** The rectangle of the canvas the level shows in. */
  const picture = () => {
    const { x, y, width, height } = level().cameras.main;
    return { x, y, width, height };
  };
  /** The rectangle of the canvas the HUD is laid out on. */
  const hudView = () => {
    const { x, y, width, height } = hud().cameras.main;
    return { x, y, width, height };
  };
  /** The race HUD's places, with the button to tap on the canvas like the other buttons. */
  const raceBoxes = () => {
    const boxes = hud().raceBoxes;
    return { ...boxes, button: boxes.button && { ...boxes.button, x: boxes.button.x + hud().pictureLeft } };
  };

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
      // The Mansion's levels need the Mansion to be the current world.
      const manor = getLevel(id)?.mansion;
      if (manor || id === 'race:mansion' || id === 'test:manor-race') {
        session.override({ worldIndex: session.state.worldOrder.indexOf('mansion') });
      }
      session.enterWorld();
      if (manor?.floor && session.state.mansion.currentStyle !== manor.floor) devManorArrive(manor.floor);
      if (manor && !manor.floor) {
        session.override({ mansion: { ...session.state.mansion, currentFloor: null, currentStyle: null } });
      }
      if (kind === 'thiefRace') session.startRace(false); // a shortcut owes no break
    }
    for (const scene of game.scene.getScenes(false)) {
      const { key } = scene.scene;
      if (key !== 'Boot' && (scene.scene.isActive() || scene.scene.isPaused())) game.scene.stop(key);
    }
    // Pictures of Maya in every pose, and of what she hides behind (art/companionDemo.ts).
    if (id.startsWith('test:dog-art')) level().events.once('create', () => showMayaArt(level(), id, level().level.theme));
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
        bumps: l.bumps, // times a helper has bumped the hero in this level
        climb: l.climb.state,
        gliding: c.gliding,
        ladder: c.onLadder ? (c.onLadder.id ?? 'fixed') : null, // which ladder the hero is on
        ladderX: c.onLadder?.x ?? null,
        onLadderTop: l.ladders.onTop, // standing on the top of a moving ladder
        climbScale: c.climbScale,
      };
    },
    /** The moving ladders: where each is, what it is doing and how long until that changes. */
    ladders: () => level().ladders.states,
    /** What an occupied rolling ladder does, for every ladder; null goes back to the level data. */
    setLadderWhenOccupied: (mode: WhenOccupied | null) => {
      ladderTuning.whenOccupied = mode;
    },
    /** The Falling world: the drop being scrolled, the view and its top edge. */
    falling() {
      const l = level();
      return { ...l.falling.state, camera: { x: l.cameras.main.scrollX, y: l.cameras.main.scrollY } };
    },
    setTopEdgeCostsLife: (on: boolean) => {
      fallTuning.topEdgeCostsLife = on;
    },
    forceReducedMotion: (on: boolean) => {
      motion.forced = on;
    },
    /** The settings in force, whether motion is calmed right now, and the panel if the pause menu has it open. */
    settings: () => ({
      ...session.settings,
      calm: reducedMotion(),
      panel: game.scene.isActive('Hud') ? hud().settingsView : null,
    }),
    changeSettings: (patch: Partial<Preferences>) => session.changeSettings(patch),
    /** The Cube world's turning rooms: orientation, cells as they stand, switches and coins left. */
    cube: () => level().cubes.states,
    startLevel,
    /** Maya mode: the ride, the waiting dog and the countdown. Null outside a level. */
    companion() {
      if (!game.scene.isActive('Level') && !game.scene.isPaused('Level')) return null;
      return { ...level().companion.state, hud: game.scene.isActive('Hud') ? hud().rideView : null };
    },
    /** The tennis ball on screen. */
    ball: () => (game.scene.isActive('Hud') ? hud().ballView : null),
    /** Puts the hero on Maya now, even if this visit's ride is over. */
    startRide: (ms: number = CONFIG.companion.rideMs) =>
      session.override({ progress: { ...session.state.progress, companionMs: ms, companionTotalMs: ms } }),
    /** Where Maya hides from the next level start on (levels/hidingPlaces.ts). Null goes back to chance. */
    setMayaPlace: (place: number | null) => session.setMayaPin(place),
    /** The treat shop: what is held for Maya, and its icons on the HUD. */
    shop: () => ({ ...session.state.shop, hud: game.scene.isActive('Hud') ? hud().heldView : null }),
    setShop: (shop: Partial<ShopItems>) => session.override({ shop: { ...session.state.shop, ...shop } }),
    /** The time left in the ride under way. */
    setRideTime: (ms: number) => session.setRideTime(ms),
    /** The Mansion: its saved state, and in a mansion level the thief, the arrow, the race gate and the pad. */
    mansion() {
      const l = level();
      const inside = game.scene.isActive('Level') || game.scene.isPaused('Level') ? l.manor : null;
      const hudUp = game.scene.isActive('Hud');
      return {
        state: session.state.mansion,
        ...(inside?.snapshot() ?? {}),
        panel: hudUp ? hud().elevatorView : null,
        floorPill: hudUp ? hud().floorWords : '',
      };
    },
    /** Rides straight to the floor of this style (null: the lobby), with that many others already chased. */
    gotoFloor(style: FloorStyle | null, floor = 1, chased = 0, set: 'real' | 'test' = 'real') {
      if (!session.hasGame) session.startNewGame(null);
      devManorArrive(style, floor, chased);
      startLevel(mansionLevelId(style, set));
    },
    /** Marks this many floors chased, in the order this game plays them. */
    markFloorsChased(count: number) {
      const { mansion } = session.state;
      const visits = [...mansion.visits];
      for (const style of mansion.styleOrder) {
        if (visits.length >= count) break;
        if (!visits.some((v) => v.style === style)) visits.push({ floor: 101 + visits.length, style, chased: false });
      }
      session.override({ mansion: { ...mansion, visits: visits.map((v, i) => ({ ...v, chased: i < count })) } });
    },
    /** World 8's surprise: is the little bird out of its clock? */
    cuckoo: () => !!(level().children.getByName('cuckoo') as { visible?: boolean } | null)?.visible,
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
      hud: raceBoxes,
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
    scenery: () => (level() as unknown as { background: { snapshot: unknown } }).background.snapshot,
    /** The Scary world's dark: on or off, the hero's circle of light, every light and the lanterns. */
    dark: () => ({
      ...(level().dark?.state ?? { on: false }),
      layers: level().children.list.filter((o) => o.name === 'dark').length, // dark pictures in the level
    }),
    /** Takes the dark away or puts it back, to measure what it costs. */
    setDark: (on: boolean) => {
      darkTuning.enabled = on;
    },
    /** Each ghost: where it is, its phase, the time to the next change and whether a lantern holds it. */
    ghosts: () => level().ghosts.states,
    /**
     * Times this many frames: the gap between frames, and the work in each one (with the graphics card
     * made to finish, so drawing is counted). Milliseconds.
     */
    frameCost: (count: number) =>
      new Promise((resolve) => {
        const gl = (game.renderer as unknown as { gl?: WebGLRenderingContext }).gl;
        const work: number[] = [];
        const gaps: number[] = [];
        let start = 0;
        let last = 0;
        const before = (): void => {
          start = performance.now();
          if (last) gaps.push(start - last);
          last = start;
        };
        const after = (): void => {
          gl?.finish();
          work.push(performance.now() - start);
          if (work.length < count) return;
          game.events.off('prestep', before);
          game.events.off('postrender', after);
          const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
          const sorted = [...work].sort((a, b) => a - b);
          resolve({ work: mean(work), p95: sorted[Math.floor(sorted.length * 0.95)], gap: mean(gaps), webgl: !!gl });
        };
        game.events.on('prestep', before);
        game.events.on('postrender', after);
      }),
    /** What is alive: game objects, per-frame listeners and textures, to catch things that pile up. */
    objects() {
      const scenes: Record<string, { objects: number; shown: number; graphics: number; texts: number; tweens: number; updaters: number; commands: number }> = {};
      for (const scene of game.scene.getScenes(true)) {
        const n = { objects: 0, shown: 0, graphics: 0, texts: 0, tweens: scene.tweens.getTweens().length, updaters: scene.events.listenerCount('update'), commands: 0 };
        const walk = (list: Phaser.GameObjects.GameObject[], shown: boolean): void => {
          for (const o of list) {
            const seen = shown && (o as unknown as { visible?: boolean }).visible !== false;
            n.objects++;
            if (seen) n.shown++;
            if (o.type === 'Graphics') {
              n.graphics++;
              if (seen) n.commands += (o as Phaser.GameObjects.Graphics).commandBuffer.length;
            }
            if (o.type === 'Text') n.texts++;
            const inside = (o as unknown as { list?: Phaser.GameObjects.GameObject[] }).list;
            if (Array.isArray(inside)) walk(inside, seen);
          }
        };
        walk(scene.children.list, true);
        scenes[scene.scene.key] = n;
      }
      return { scenes, textures: game.textures.getTextureKeys().length, keys: game.textures.getTextureKeys() };
    },
    /** The hidden mini games, and the pause menu's count of them. */
    secrets: () => level().secrets.states,
    /** Marks a secret done, to check what it says afterwards. */
    finishSecret: (id: string) => session.finishSecret(id),
    /** The bubble saying what to press: its item, words and place on screen, or null. */
    actionPrompt: () => level().prompts?.state ?? null,
    /** A stand-in thing to act on, to test `registerPrompt` and two things close together. */
    addPrompt: (x: number, y: number, words: string) =>
      void registerPrompt(level(), (hero) =>
        Math.abs(hero.x - x) <= 60 && Math.abs(hero.feetY - y) <= 50
          ? { id: `dev-${x}`, kind: 'dev', words: { keys: words, touch: words }, x, top: y - 40, floorY: y, halfWidth: 24 }
          : null,
      ),
    /** Loads a slot, as the slots screen does (used to check what a save keeps). */
    loadSlot: (slot: number) => session.loadSlot(slot).ok,
    secretsLine: () => (game.scene.isActive('Hud') ? hud().secretsLine : null),
    /** The time travel portal in this level, and the panel if it is open. */
    portal: () => ({ ...level().portal.snapshot(), panel: hud()?.portalView ?? null }),
    /** Jumps to a place in the world order, to test the sleeping portal. */
    setWorldIndex: (worldIndex: number) => session.override({ worldIndex }),
    /** Loads a saved slot and goes where the game would. */
    resumeSlot(slot: number) {
      if (!session.loadSlot(slot).ok) return false;
      const stop = nextStop();
      for (const scene of game.scene.getScenes(false)) {
        const { key } = scene.scene;
        if (key !== 'Boot' && (scene.scene.isActive() || scene.scene.isPaused())) game.scene.stop(key);
      }
      game.scene.start(stop.scene, stop.data);
      return true;
    },
    /** Saves into a slot from now on (dev starts are not saved). */
    useSlot: (slot: number) => {
      session.slot = slot;
    },
    session: () => ({ hasGame: session.hasGame, slot: session.slot, state: session.state }),
    messages: () => hud().messages,
    /**
     * Where messages, the countdown, the progress bar and the player are, in game pixels from the picture's
     * corner. The buttons, the pad and the race's Continue button are on the canvas, where a finger taps.
     */
    layout: () =>
      game.scene.isActive('Hud')
        ? { picture: picture(), hudView: hudView(), boxes: hud().messageBoxes, race: raceBoxes(), player: ui.player, buttons: hud().buttons, pad: hud().pad }
        : null,
    menu: () => hud().menu,
    pauseLine: () => hud().pauseLine,
    teleport: (x: number, y: number) => level().teleport(x, y),
    /** Hurts the hero where they are, as a hazard would. */
    hurt: () => (level() as unknown as { hurt(): void }).hurt(),
    /** Power-ups from secrets: what is working, the badges, the bubble shield and where the coins are. */
    powerUps: () => ({
      active: session.activePowerUps(),
      spent: [...session.state.progress.spentPowerUps],
      badges: game.scene.isActive('Hud') ? hud().badges : [],
      bubble: level().powers.state,
      coins: level().coins.places,
    }),
    /** Gives one without winning its secret, to test what it does. */
    grantPowerUp: (id: PowerUpId) => session.grantPowerUp(id),
    /**
     * Sets the score. It also ends the thief's wait for Maya (rules/companion.ts), so a score of 100 calls the
     * race at once, as it did before there was a wait. `keepWait` leaves her to be reached first.
     */
    setScore: (score: number, opts: { keepWait?: boolean } = {}) => {
      session.override({ score });
      if (!opts.keepWait) session.passCompanion();
    },
    setLives: (lives: number) => session.override({ lives }),
    /** Quicksand and sandstorms in this level. */
    desert() {
      const l = level();
      return {
        quicksand: l.quicksand.state,
        clockMs: l.quicksand.clockMs,
        storms: l.storms.states,
        push: l.storms.push,
        sheltered: l.storms.sheltered,
        streaks: l.children.list.filter((o) => {
          const image = o as Phaser.GameObjects.Image;
          return image.texture?.key === 'desertfx-streak' && image.visible;
        }).length,
      };
    },
    /** Where the game is in the world order, and how fast the thief is running because of it. */
    world() {
      const s = session.state;
      const race = game.scene.isActive('Level') ? level().race : null;
      const racers = (race as unknown as { racers: { key: string; runner: { baseSpeed: number } }[] } | null)?.racers;
      const thief = racers?.find((r) => r.key === 'thief');
      const pace = (game.scene.isActive('Level') ? level().level.race?.thiefPace : undefined) ?? 1;
      const standard = CONFIG.race.thiefBaseSpeed * pace * (s.easyMode ? CONFIG.race.easySpeedMultiplier : 1);
      return {
        worldIndex: s.worldIndex,
        worldOrder: [...s.worldOrder],
        thiefSpeedMultiplier: thief ? thief.runner.baseSpeed / standard : null,
        /** Every computer racer's running speed as it is now, Easy mode included. */
        racerSpeeds: (racers ?? []).map((r) => ({ key: r.key, speed: r.runner.baseSpeed })),
      };
    },
    /** Shows the cheese's flight between two worlds, whatever the game's order is (it moves nothing on). */
    showFlight(from: WorldId, to: WorldId) {
      for (const scene of game.scene.getScenes(false)) {
        const { key } = scene.scene;
        if (key !== 'Boot' && (scene.scene.isActive() || scene.scene.isPaused())) game.scene.stop(key);
      }
      game.scene.start(SCENE.flight, { from, to });
    },
    setWorldOrder: (worldOrder: WorldId[]) => session.override({ worldOrder }),
    levelInfo() {
      const l = level();
      return {
        ...l.level,
        view: { width: game.scale.width, height: game.scale.height, picture: picture() },
        bridgesOpen: l.level.bridges.filter((b) => l.isBridgeOpen(b.id)).map((b) => b.id),
        buttons: [
          ...(hud().buttons ?? []),
          // The pad as a whole: its middle and size.
          ...(hud().pad ? [{ name: 'pad', enabled: true, ...hud().pad! }] : []),
        ].map((b) => ({ name: b.name, x: b.x, y: b.y, size: b.r * 2, visible: b.visible, enabled: b.enabled })),
      };
    },
  };
}
