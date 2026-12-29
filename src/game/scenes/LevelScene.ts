/** Plays one level built entirely from data. The parts of a level live in ../level/. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { getLevel } from '../../levels';
import { practiceYard } from '../../levels/practiceYard';
import type { LevelData, Rect, SurfaceKind } from '../../levels/types';
import { NAMES } from '../../names';
import { ensureLevelTextures } from '../art/levelArt';
import { audio, levelTrack } from '../audio';
import { go, LEVEL_ID, raceStartStop, SCENE } from '../flow';
import { currentWorld, flightDue } from '../../rules';
import { input } from '../input';
import { framePicture, PICTURE_EVENT } from '../ui/picture';
import { CAT_WINDOWS } from '../../levels/ladder';
import { showThiefAlert } from '../level/alert';
import { ActionPrompts } from '../level/actionPrompts';
import { Background } from '../level/background';
import { ballBackdrop, ballJump, ballSky } from '../level/ball';
import { dropCoins } from '../level/bump';
import { hopSpeedAway } from '../level/bumpPlan';
import { Climb } from '../level/climb';
import { buildClimbables, buildDecor, buildHouses, buildPlatforms, buildScenery, buildSpikes, climbables, Levers } from '../level/build';
import { Coins } from '../level/coins';
import { Companion } from '../level/companion';
import { overlaps, type LevelContext, type PlayerRef } from '../level/context';
import { CubeRooms } from '../level/cubeRooms';
import { Dark } from '../level/dark';
import { Crumbling } from '../level/crumbling';
import { burst } from '../level/effects';
import { Helpers } from '../level/enemies';
import { Ladders } from '../level/ladders';
import { Manor } from '../level/manor';
import { withSetPiece } from '../level/mansionPlan';
import { Ghosts } from '../level/ghosts';
import { Falling, fallTuning } from '../level/falling';
import { startSpot } from '../level/fallingPlan';
import { addHens } from '../level/hens';
import { addCuckoo } from '../level/cuckoo';
import { addCats } from '../level/cats';
import { MovingPlatforms } from '../level/movingPlatforms';
import { Portal } from '../level/portal';
import { PowerUpView } from '../level/powerUps';
import { Peek } from '../level/peek';
import { isSafeSpot } from '../level/safeGround';
import { Secrets } from '../level/secrets';
import { addLizard } from '../level/lizard';
import { addNoteBlocks } from '../level/noteBlocks';
import { addShyGhost } from '../level/shyGhost';
import { addSkyBirds } from '../level/skyBirds';
import { Quicksand } from '../level/quicksand';
import { Sandstorms } from '../level/sandstorm';
import { Stash } from '../level/stash';
import { surfaceAt, surfaceFeel } from '../level/surfaces';
import { Traps } from '../level/traps';
import { HeroView } from '../player/HeroView';
import { NORMAL_SURFACE, PlayerController, type Surface } from '../player/PlayerController';
import { buildRaceScenery } from '../art/raceArt';
import { RaceController } from '../level/race/RaceController';
import { reducedMotion } from '../motion';
import { session } from '../session';
import { EVENTS, ui } from '../shared';

export class LevelScene extends Phaser.Scene {
  levelId = 'practice';
  level: LevelData = practiceYard;
  controller!: PlayerController;
  playerBody!: Phaser.Physics.Arcade.Body;
  hero!: HeroView;
  invulnerableMs = 0;
  /** Where the player returns after losing a life. */
  safe = { x: 0, y: 0 };

  coins!: Coins;
  stash!: Stash;
  portal!: Portal;
  /** The Scary world's ghosts, and its dark (null in every other level). */
  ghosts!: Ghosts;
  dark: Dark | null = null;
  levers!: Levers;
  movers!: MovingPlatforms;
  crumbling!: Crumbling;
  traps!: Traps;
  quicksand!: Quicksand;
  storms!: Sandstorms;
  helpers!: Helpers;
  /** The hidden mini games of a world. */
  secrets!: Secrets;
  /** The bubble that says what to press near anything that can be used. */
  prompts!: ActionPrompts;
  /** Gliding and the scrolling drops of the Falling world. */
  falling!: Falling;
  /** The bubble shield and its pop (power-ups from secrets). */
  powers!: PowerUpView;

  /** Ladders that slide or roll up (the Ladder world). */
  ladders!: Ladders;

  /** Rails and the rescue bubble, in climbs. */
  climb!: Climb;
  /** Times a helper has bumped the hero here, for the test hooks. */
  bumps = 0;
  /** The first bump says what happened. */
  private toldBump = false;

  /** The turning rooms of the Cube world. */
  cubes!: CubeRooms;

  /** Maya mode: the shiba, the ride and its countdown. */
  companion!: Companion;

  /** The Mansion's elevators, thief and arrow (null in every other level). */
  manor: Manor | null = null;

  /** Set in race levels only. */
  race: RaceController | null = null;
  /** The fly-over before the level starts. While it runs, nothing in the game can happen. */
  peek: Peek | null = null;
  private wantsPeek = false;

  private background!: Background;
  private stepHooks: ((dt: number) => void)[] = [];
  private hurtHandler: (() => void) | null = null;
  private controlEnabled = true;
  private sampleMs = 0;
  private hurtMs = 0;
  private overMs = 0;
  private alertMs = 0;
  private levelMs = 0;
  private playMs = 0;
  private atFlag = false;
  private leaving = false;

  constructor() {
    super('Level');
  }

  init(data: { levelId?: string; peek?: boolean }): void {
    this.wantsPeek = data?.peek === true;
    this.levelId = data?.levelId && getLevel(data.levelId) ? data.levelId : 'practice';
    this.level = getLevel(this.levelId) ?? practiceYard;
    // The thief's house stands on the third mansion floor visited.
    if (this.level.mansion) this.level = withSetPiece(this.level, session.state);
  }

  // ----- Hooks for other stages (races) -----

  /** Runs once per physics step, before the player moves. Cleared when the level restarts. */
  addStepHook(hook: (dt: number) => void): void {
    this.stepHooks.push(hook);
  }

  /** Freeze or release the player, for countdowns and alerts. */
  setControlEnabled(enabled: boolean): void {
    if (!enabled) this.secrets.abort(); // an alert, a panel: the mini game ends, keeping what was caught
    this.controlEnabled = enabled;
    ui.frozen = !enabled;
    this.playerBody.moves = enabled;
    this.playerBody.setVelocity(0, 0);
    input.clearEdges();
    if (!enabled) {
      ui.nearLadder = false;
      ui.canInteract = false;
    }
  }

  /** Replace what happens on a fall or a hit (for example, a race that only costs time). */
  setHurtHandler(handler: (() => void) | null): void {
    this.hurtHandler = handler;
  }

  create(): void {
    // Before anything that measures the view. On a touch screen the level keeps to the middle.
    framePicture(this);
    this.game.events.on(PICTURE_EVENT, this.reframe, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(PICTURE_EVENT, this.reframe, this));
    if (!this.scene.isActive(SCENE.pads)) this.scene.launch(SCENE.pads);
    const level = this.level;
    this.stepHooks = [];
    this.hurtHandler = null;
    this.controlEnabled = true;
    this.invulnerableMs = 0;
    this.hurtMs = 0;
    this.overMs = 0;
    this.alertMs = 0;
    this.levelMs = 0;
    this.playMs = 0;
    this.sampleMs = 0;
    this.atFlag = false;
    this.leaving = false;
    this.bumps = 0;
    ui.outOfLives = false;
    ui.frozen = false;
    ui.paused = false;
    ui.nearLadder = false;
    ui.canInteract = false;
    ui.race = null;
    this.race = null;

    ensureLevelTextures(this, level.theme);
    this.background = new Background(this, level);

    const ctx: LevelContext = {
      scene: this,
      level,
      solids: this.physics.add.staticGroup(),
      oneWays: this.physics.add.staticGroup(),
    };
    if (level.race) buildRaceScenery(this, level);
    buildScenery(ctx);
    buildDecor(ctx);
    if (this.levelId === 'world:normal') addHens(ctx);
    addLizard(ctx);
    addNoteBlocks(ctx); // the Cube world's note blocks
    if (this.levelId === 'world:scary') addShyGhost(ctx, () => this.controller.x);
    if (this.levelId === 'world:falling') addSkyBirds(ctx, () => this.controller);
    if (this.levelId === 'world:ladder') addCats(ctx, CAT_WINDOWS, () => this.controller);
    if (this.levelId === 'world:mansion') addCuckoo(ctx, () => this.controller.x);
    buildHouses(ctx);
    buildPlatforms(ctx);
    buildClimbables(ctx);
    this.climb = new Climb(ctx);
    this.ladders = new Ladders(ctx);
    this.levers = new Levers(ctx);
    buildSpikes(ctx);
    this.crumbling = new Crumbling(ctx);
    this.movers = new MovingPlatforms(ctx);
    this.traps = new Traps(ctx);
    this.quicksand = new Quicksand(ctx);
    this.storms = new Sandstorms(ctx);
    this.helpers = new Helpers(ctx);
    this.stash = new Stash(ctx);
    this.portal = new Portal(ctx);
    this.ghosts = new Ghosts(ctx);
    this.manor = level.mansion ? new Manor(ctx, this) : null;

    // Loading a saved world returns the player to their last safe ground.
    const saved = level.kind === 'world' ? session.state.progress.safeGround : null;
    const start = saved && saved.x > 0 && saved.x < level.width ? startSpot(level, saved) : level.spawn;
    this.safe = { x: start.x, y: start.y };
    this.cubes = new CubeRooms(ctx, start.x);

    const P = CONFIG.player;
    const zone = this.add.zone(start.x, start.y - P.height / 2, P.width, P.height);
    this.physics.add.existing(zone);
    const body = zone.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false); // the controller applies gravity
    body.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, -level.height, level.width, level.height * 3, true, true, false, false);
    this.playerBody = body;
    this.controller = new PlayerController(body, [...climbables(level), ...this.ladders.climbables]);
    if (level.easyLadders) this.controller.ledges = [...level.platforms, ...level.oneWay];
    this.controller.canGlide = level.glide === true;
    this.hero = new HeroView(this);
    this.powers = new PowerUpView(this);
    this.falling = new Falling(this, level);
    this.companion = new Companion(this);

    this.physics.add.collider(zone, ctx.solids);
    // One-way platforms only catch a player who is falling onto them from above.
    this.physics.add.collider(zone, ctx.oneWays, undefined, (_player, other) => {
      const top = ((other as Phaser.Types.Physics.Arcade.GameObjectWithBody).body as Phaser.Physics.Arcade.StaticBody).top;
      if (this.controller.droppingThrough) return false; // pushed down by the Falling world's top edge
      return !this.controller.onLadder && body.velocity.y >= 0 && body.prev.y + body.height <= top + 2;
    });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, level.width, level.height);
    cam.scrollX = this.cameraTarget();
    cam.scrollY = this.cameraTargetY();
    this.coins = new Coins(this.cubes.coinContext(ctx));
    this.cubes.carry(this.coins);
    this.coins.checkSupply();
    this.secrets = new Secrets(this, level);
    this.prompts = new ActionPrompts(this, ctx);
    if (level.race) this.race = new RaceController(this);

    const step = (dt: number): void => this.fixedUpdate(dt);
    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, step);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.physics.world?.off(Phaser.Physics.Arcade.Events.WORLD_STEP, step));

    ui.levelKind = level.kind;
    audio.setPaused(false);
    this.peek = null;
    if (this.wantsPeek) this.startPeek();
    else this.beginPlay();
    this.dark = level.dark ? new Dark(this) : null; // after the fly-over has started, so it lifts for it
  }

  /** The window changed, or touch switched on: the view keeps its middle, even while the level is held. */
  private reframe(): void {
    const cam = this.cameras.main;
    const was = cam.width;
    framePicture(this);
    cam.scrollX += (was - cam.width) / 2;
    this.background.update(0);
    this.dark?.update(0, false);
  }

  /** The HUD, the level's music and the first greeting. */
  private beginPlay(): void {
    audio.playMusic(levelTrack(this.level));
    if (!this.scene.isActive(SCENE.hud) && !this.scene.isPaused(SCENE.hud)) this.scene.launch(SCENE.hud);
    ui.levelSerial += 1;
    ui.levelTitle = this.level.kind === 'world' ? this.worldName() : '';
    // On a mansion floor the arrival banner shows the number that was chosen.
    const floor = this.level.mansion?.floor;
    if (floor) ui.levelTitle = `Floor ${session.state.mansion.currentFloor ?? '?'}: ${NAMES.floorStyles[floor]}`;
    this.game.events.emit(EVENTS.levelStart);
  }

  private startPeek(): void {
    audio.playMusic('story');
    this.playerBody.moves = false;
    const home = { x: this.cameraTarget(), y: this.cameraTargetY() };
    const title = this.level.kind === 'openingRace' ? NAMES.town : this.worldName();
    this.peek = new Peek(this, this.level, title, home, () => this.endPeek());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.peek?.destroy();
      this.peek = null;
    });
  }

  private endPeek(): void {
    this.peek?.destroy();
    this.peek = null;
    this.playerBody.moves = this.controlEnabled;
    this.cameras.main.scrollX = this.cameraTarget();
    this.cameras.main.scrollY = this.cameraTargetY();
    input.clearEdges();
    this.beginPlay();
  }

  private worldName(): string {
    const id = this.level.mansion ? 'mansion' : this.levelId.split(':')[1];
    return (NAMES.worlds as Record<string, string>)[id] ?? this.level.name;
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, CONFIG.physics.maxDeltaMs);
    this.physics.world.update(time, dt);
    if (this.leaving) return;
    if (this.peek) this.peek.update(dt);
    else {
      this.updateCamera(dt);
      this.coins.update();
    }
    const c = this.controller;
    this.cubes.animate(dt, this.peek ? null : this.cubes.switchWithin(c.x, c.feetY, c.onGround));
    const turning = this.cubes.heroPose(); // carried round with a turning room
    const seat = this.companion.seat; // riding Maya, the hero is drawn higher
    this.hero.update(dt, {
      seated: seat > 0,
      x: turning?.x ?? c.x,
      feetY: (turning?.feetY ?? c.feetY) - seat,
      vx: this.playerBody.velocity.x,
      vy: this.playerBody.velocity.y,
      facing: c.facing,
      onGround: c.onGround || !this.controlEnabled || this.peek !== null, // standing still while held
      onLadder: c.onLadder !== null,
    });
    // Protected: the hero blinks; with reduced motion, steadily see-through instead.
    const blinkOff = this.invulnerableMs > 0 && Math.floor(this.invulnerableMs / CONFIG.player.blinkMs) % 2 === 0;
    const shown = this.invulnerableMs > 0 && reducedMotion() ? CONFIG.calm.seeThroughAlpha : blinkOff ? 0.25 : 1;
    this.hero.setAlpha(shown * this.cubes.alpha * this.climb.alpha);
    this.companion.animate(dt, {
      x: turning?.x ?? c.x,
      feetY: turning?.feetY ?? c.feetY,
      vx: this.playerBody.velocity.x,
      vy: this.playerBody.velocity.y,
      facing: c.facing,
      onGround: c.onGround || !this.controlEnabled || this.peek !== null,
      onLadder: c.onLadder !== null,
      alpha: this.cubes.alpha * this.climb.alpha,
    });
    this.powers.update(dt, turning?.x ?? c.x, (turning?.feetY ?? c.feetY) - seat);
    ballBackdrop(this);
    this.background.update(dt);
    this.quicksand.animate(dt / 1000);
    this.storms.animate(dt / 1000);
    this.portal.update(dt, this.peek ? null : c);
    const held = this.peek !== null || !this.controlEnabled || this.hurtMs > 0 || ui.outOfLives;
    this.falling.animate(dt, held ? null : { x: c.x, feetY: c.feetY - seat, vx: this.playerBody.velocity.x, gliding: c.gliding });
    const cam = this.cameras.main;
    ui.player = { x: c.x - cam.scrollX, top: this.playerBody.top - seat - cam.scrollY, bottom: c.feetY - cam.scrollY };
    this.ghosts.animate(dt, this.peek !== null);
    this.dark?.update(dt, !held);
    this.manor?.animate(dt, c, !this.peek && !ui.outOfLives);
    this.prompts.update(dt); // last: it keeps off the arrow and the HUD where they are now
  }

  private get player(): PlayerRef {
    return { controller: this.controller, body: this.playerBody };
  }

  /** The surface under the player right now. */
  get surface(): SurfaceKind {
    return this.movers.riding?.surface ?? surfaceAt(this.level, this.controller.x, this.controller.feetY);
  }

  /** The ground underfoot and the jump from it, with grip boots and spring shoes. */
  private underfoot(): Surface {
    // Maya does not slip.
    const grip = this.surface === 'ice' && (session.hasPowerUp('grip') || this.companion.riding);
    const feel = { ...this.quicksand.feel(grip ? NORMAL_SURFACE : surfaceFeel(this.surface)) };
    // Maya runs a little faster on the ground. In the air the speed eases back, so no jump gets shorter.
    if (this.companion.riding && this.controller.onGround) {
      feel.speedMultiplier = CONFIG.companion.speedMultiplier * (feel.speedMultiplier ?? 1);
    }
    if (!session.hasPowerUp('spring')) return feel;
    // Jump height goes with the square of the speed.
    return { ...feel, jumpMultiplier: (feel.jumpMultiplier ?? 1) * Math.sqrt(CONFIG.powerUps.springJumpHeight) };
  }

  get alerting(): boolean {
    return this.alertMs > 0;
  }

  /** Game logic, once per physics step. */
  private fixedUpdate(dt: number): void {
    if (this.leaving) return;
    if (this.portal.panelOpen || this.manor?.panelOpen) return; // everything waits while a panel is open
    if (this.peek) {
      // The world stays alive, but the player cannot be hurt and no time counts.
      this.ghosts.update(dt, [], false);
      this.helpers.update(dt);
      this.traps.update(dt);
      this.movers.update(dt, this.player, false);
      this.ladders.update(dt, this.player, false);
      this.crumbling.update(dt, this.player);
      return;
    }
    const ms = dt * 1000;
    this.levelMs += ms;
    this.countPlayTime(ms);

    if (this.alertMs > 0) {
      this.alertMs -= ms;
      if (this.alertMs <= 0) this.startRace();
      return;
    }

    // A turning room holds everything else still, and takes no input.
    if (this.cubes.turning) {
      input.clearEdges();
      this.safe = this.cubes.advance(ms, this.player) ?? this.safe;
      return;
    }
    this.cubes.cool(ms);

    // A save made just as the last life went comes back with none: finish the game over.
    if (this.level.kind === 'world' && !ui.outOfLives && session.isGameOver()) {
      this.playerBody.setVelocity(0, 0);
      this.playerBody.moves = false;
      if (this.levelMs >= CONFIG.world.alertGraceMs) this.beginGameOver();
      return;
    }

    this.ghosts.update(dt, this.dark?.litLanterns() ?? [], true);
    this.helpers.update(dt);
    this.traps.update(dt);
    const active = this.controlEnabled && this.hurtMs <= 0 && !ui.outOfLives;
    this.movers.update(dt, this.player, active && !this.controller.droppingThrough);
    this.ladders.update(dt, this.player, this.hurtMs <= 0 && !ui.outOfLives && !this.climb.active);
    this.crumbling.update(dt, this.player);
    this.manor?.update(dt, this.controller, active);
    for (const hook of this.stepHooks) hook(dt);

    if (ui.outOfLives) {
      this.overMs -= ms;
      if (this.overMs <= 0) this.restartAfterGameOver();
      return;
    }
    if (this.hurtMs > 0) {
      this.hurtMs -= ms;
      if (this.hurtMs <= 0) this.respawn();
      return;
    }
    if (this.climb.active) return this.floatBack(ms); // the race carries on meanwhile
    this.invulnerableMs = Math.max(0, this.invulnerableMs - ms);
    if (!this.controlEnabled) return;

    const c = this.controller;
    this.storms.advance(dt);
    this.quicksand.floats = this.companion.riding;
    this.quicksand.update(dt, this.player, input.moveX);
    const feel = ballJump(this, this.underfoot()); // the tennis ball: a ride's jump three times as high
    c.glideScale = session.hasPowerUp('bigLeaf') ? CONFIG.powerUps.bigLeafGlide : 1;
    const who = { x: c.x, feetY: c.feetY, onGround: c.onGround, onLadder: c.onLadder !== null };
    c.climbScale = session.hasPowerUp('quickClimb') ? CONFIG.powerUps.quickClimbSpeed : 1;
    // In quicksand the wind pushes less, so it can still be walked against.
    const drift = this.storms.pushOn(who, this.invulnerableMs > 0 || this.companion.protects || session.hasPowerUp('goggles')) * (feel.speedMultiplier ?? 1);
    const result = c.step(dt, input, { ...feel, drift });
    if (result.jumped) audio.sfx('jump');
    if (result.landedSpeed >= CONFIG.player.landDustMinSpeed) {
      this.hero.land();
      audio.sfx('land');
      burst(this, 'dust', c.x, c.feetY - 4, 6, 26, 0.15);
    }

    if (this.stepFalling(dt)) return;

    this.coins.pull(dt, this.playerRect);
    this.coins.collectTouching(this.playerRect);
    this.secrets.update(dt, { rect: this.playerRect, onGround: c.onGround });
    this.companion.update(dt); // Maya: hopping on, popping and the ride's clock
    if (this.flyIfDue()) return;
    this.sayRefund();
    this.handleInteraction();
    if (this.portal.panelOpen || this.manor?.panelOpen) return;
    if (this.cubes.turning) return;
    this.handleHints();
    this.handleFlag();
    if (this.cubes.justLanded(c.onGround)) this.sampleMs = CONFIG.player.safeGroundSampleMs; // remember it at once
    this.sampleSafeGround(ms);

    // The one check for harm from things: a blink after a cost, or Maya.
    const safe = this.invulnerableMs > 0 || this.companion.protects;
    if (c.feetY > this.level.height + CONFIG.player.fallOutMargin) this.hurt();
    else if (this.catchFall()) return;
    else if (!safe && (this.quicksand.swallowed || this.touchingDanger())) this.hurt();
    else if (!safe && this.touchingHelper()) this.bump(this.touchingHelper()!);
    else if (!safe && this.touchingGhost()) this.bump(this.touchingGhost()!); // coins, like a helper
    else this.checkTarget();
  }

  private countPlayTime(ms: number): void {
    this.playMs += ms;
    if (this.playMs >= 1000) {
      session.addPlayTime(this.playMs);
      this.playMs = 0;
    }
  }

  /** A ride with wings is over: Maya flies the hero to the next world, once a mini game and her coins are done. */
  private flyIfDue(): boolean {
    const from = currentWorld(session.state);
    if (!from || this.levelId !== LEVEL_ID.world(from) || !flightDue(session.state)) return false;
    if (this.secrets.holdsAlert || this.companion.collecting) return false;
    session.flyOn();
    this.leaving = true;
    go(this, { scene: SCENE.flight, data: { from, to: currentWorld(session.state)! } });
    return true;
  }

  /** In the Mansion, a cheese that came along has been turned back into coins: say so once, kindly. */
  private sayRefund(): void {
    if (!session.state.progress.cheeseRefunded || this.levelMs < CONFIG.world.alertGraceMs || !this.scene.isActive(SCENE.hud)) return;
    this.game.events.emit(EVENTS.toast, `No flying from the last world: your cheese is ${CONFIG.companion.cheese.cost} coins again!`);
    session.markRefundSaid();
  }

  private checkTarget(): void {
    if (this.secrets.holdsAlert || this.companion.holdsAlert) return; // a mini game, or Maya mode, finishes first
    if (this.level.kind !== 'world' || this.levelMs < CONFIG.world.alertGraceMs || !session.reachedTarget()) return;
    if (this.companion.awaited) return this.companion.sayWaiting(); // the thief waits until Maya has been reached
    // In the Mansion the race starts from the elevator, not when the target is reached.
    if (this.level.mansion) return;
    this.alertMs = CONFIG.world.alertMs;
    this.setControlEnabled(false);
    showThiefAlert(this);
  }

  private startRace(): void {
    session.startRace();
    this.leaving = true;
    go(this, raceStartStop());
  }

  private restartAfterGameOver(): void {
    session.restartAfterGameOver();
    this.leaving = true;
    // A real world or its race goes through the flow, back to the world. Practice and test levels just start again.
    // A mansion floor goes back to the lobby: the floors visited are forgotten with the game over.
    if (this.level.mansion || this.levelId.startsWith('world:') || this.levelId.startsWith('race:')) go(this);
    else this.scene.restart({ levelId: this.levelId });
  }

  get playerRect(): Rect {
    const b = this.playerBody;
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }

  private handleInteraction(): void {
    const c = this.controller;
    const lever = this.levers.within(c.x, c.feetY);
    const chest = this.stash.within(c.x, c.feetY);
    const gate = this.portal.answers && this.portal.within(c.x, c.feetY); // no lit button that does nothing
    const dial = this.cubes.switchWithin(c.x, c.feetY, c.onGround);
    const lift = this.manor?.within(c.x, c.feetY) ?? false;
    ui.canInteract = lever !== undefined || chest || gate || lift || dial !== null;
    const pressed = input.interactPressed();
    if (!pressed) return;
    // With two things in reach, do what the bubble says (the nearer one); otherwise this order.
    const can = { stash: chest, lever: lever !== undefined, turn: dial !== null, portal: gate, elevator: lift };
    const uses = Object.keys(can) as (keyof typeof can)[];
    const use = uses.find((k) => can[k] && k === this.prompts.kind) ?? uses.find((k) => can[k]);
    if (use === 'stash') {
      this.stash.open();
      this.prompts.mute('stash'); // the coins fly first; "empty" waits for the next visit
      audio.sfx('stash');
      ui.canInteract = false;
    } else if (use === 'lever' && this.levers.pull(lever!.id, lever!.opens)) {
      ui.canInteract = false;
      this.game.events.emit(EVENTS.toast, 'A bridge slides out!');
    } else if (use === 'turn') {
      this.cubes.turn(dial!, this.player);
      ui.canInteract = false;
    } else if (use === 'portal') {
      this.portal.use();
    } else if (use === 'elevator') {
      this.manor!.openPad();
    }
  }

  private handleHints(): void {
    const c = this.controller;
    const hint = (id: string): boolean => this.game.events.emit(EVENTS.hint, id);
    for (const zone of this.level.hints) if (c.x >= zone.x) hint(zone.id);
    ui.nearLadder = c.onLadder !== null || c.nearestLadder(CONFIG.player.ladderNearDistance) !== null;
    // Near something to use, its bubble says what to press (actionPrompts.ts), so no hint repeats it.
    // The climbing hint waits until the hero is on the ladder.
    if (c.onLadder !== null) hint('climb');
    if (c.onGround && this.surface === 'ice' && !session.hasPowerUp('grip')) hint(this.level.mansion ? 'mopped' : 'ice');
    if (this.crumbling.near(c.x, c.feetY)) hint('crumble');
    if (this.quicksand.inSand) hint('quicksand');
    if (this.falling.wantsHint(c.x, c.feetY)) hint('glide');
    const moving = this.ladders.wantsHint(c.x, c.feetY);
    if (moving) hint(moving);
  }

  /** The scrolling drops. True when the top edge cost a life, which ends this step. */
  private stepFalling(dt: number): boolean {
    const c = this.controller;
    const who = { x: c.x, feetY: c.feetY, vy: this.playerBody.velocity.y, onGround: c.onGround, gliding: c.gliding };
    if (!this.falling.update(dt, who).caught) return false;
    const F = CONFIG.falling;
    this.movers.release();
    this.ladders.release();
    c.push(F.pushSpeed, F.pushThroughMs, F.pushNoGlideMs);
    this.falling.gust(c.x, c.feetY);
    if (!fallTuning.topEdgeCostsLife || this.invulnerableMs > 0 || this.companion.protects) return false;
    this.hurt();
    return true;
  }

  private handleFlag(): void {
    const flag = this.level.flag;
    const here = !!flag && Math.abs(this.controller.x - flag.x) < 30;
    if (here && !this.atFlag && this.level.kind === 'practice') {
      this.game.events.emit(EVENTS.toast, 'End of the practice yard. Thanks for testing!');
    }
    this.atFlag = here;
  }

  /** Remember the last place it is fair to come back to. */
  private sampleSafeGround(ms: number): void {
    this.sampleMs += ms;
    const c = this.controller;
    if (this.sampleMs < CONFIG.player.safeGroundSampleMs || !c.onGround || this.movers.riding || this.ladders.onTop) return;
    this.sampleMs = 0;
    const x = c.x;
    const y = c.feetY;
    if (this.cubes.holds(x, y)) {
      // In a turning room only its own cubes count, and a saved game never starts inside one.
      this.safe = this.cubes.safeSpot(x, y) ?? this.safe;
      return;
    }
    if (!isSafeSpot(this.level, x, y) || (x === this.safe.x && y === this.safe.y)) return;
    this.safe = { x, y };
    // A spot inside a drop is good for a lost life, but not for a saved game.
    if (this.level.kind === 'world' && !this.falling.holds(x, y)) session.setSafeGround({ x, y });
  }

  /** Forgiving: the edges of a hazard or a helper do not count. */
  private touches(r: Rect): boolean {
    const inset = CONFIG.effects.hazardInset;
    return overlaps(this.playerRect, { x: r.x + inset, y: r.y + inset, w: r.w - inset * 2, h: r.h - inset });
  }

  /** Things that cost a life. Helpers are not among them. */
  private touchingDanger(): boolean {
    const hit = (r: Rect): boolean => this.touches(r);
    return this.level.hazards.some(hit) || this.traps.dangers().some(hit) || this.cubes.touching(this.playerRect);
  }

  private touchingHelper(): Rect | undefined {
    return this.helpers.dangers().find((r) => this.touches(r));
  }

  /** A solid ghost, unless the hero is safe in a lantern's light. */
  private touchingGhost(): Rect | undefined {
    if (this.dark?.sheltered(this.controller.x, this.controller.feetY - CONFIG.player.height / 2)) return undefined;
    return this.ghosts.dangers().find((r) => this.touches(r));
  }

  // ----- Kinder play: bumps and long falls -----

  /** A helper: a hop back, a blink and a few coins dropped. No life, and no trip back to safe ground. */
  private bump(helper: Rect): void {
    const c = this.controller;
    const lost = session.bump();
    this.bumps += 1;
    this.invulnerableMs = CONFIG.bump.protectionMs;
    this.movers.release();
    this.ladders.release();
    const vx = hopSpeedAway(this.level, c.x, c.feetY, helper.x + helper.w / 2);
    c.recoil(vx, CONFIG.bump.hopJumpSpeed, CONFIG.bump.holdMs);
    audio.sfx('bump');
    if (lost <= 0) return;
    dropCoins(this, c.x, c.feetY - CONFIG.player.height);
    if (!this.toldBump) this.game.events.emit(EVENTS.toast, 'Bumped! You dropped some coins.');
    this.toldBump = true;
    this.coins.checkSupply();
  }

  /** In a climb, a long fall is caught by a bubble. True when one has just started. */
  private catchFall(): boolean {
    const c = this.controller;
    const to = this.climb.watch({
      x: c.x,
      feetY: c.feetY,
      vy: this.playerBody.velocity.y,
      onGround: c.onGround,
      onLadder: c.onLadder !== null,
      riding: this.movers.riding !== null || this.ladders.onTop,
    });
    if (!to) return false;
    this.secrets.abort();
    this.movers.release();
    this.ladders.release();
    this.playerBody.setVelocity(0, 0);
    this.playerBody.moves = false;
    this.playerBody.checkCollision.none = true; // the bubble floats through ledges
    this.safe = { x: to.x, y: to.y };
    ui.nearLadder = false;
    ui.canInteract = false;
    this.climb.start({ x: c.x, y: c.feetY }, to);
    this.game.events.emit(EVENTS.toast, 'Saved! Floating back up.');
    return true;
  }

  private floatBack(ms: number): void {
    const at = this.climb.advance(ms);
    this.controller.place(at.x, at.y);
    if (!at.done) return;
    this.playerBody.checkCollision.none = false;
    this.playerBody.moves = this.controlEnabled;
    this.invulnerableMs = CONFIG.climb.protectionMs;
    this.quicksand.reset();
    input.clearEdges();
  }

  hurt(): void {
    this.secrets.abort();
    if (this.hurtHandler) {
      this.hurtHandler();
      return;
    }
    if (this.companion.protects) {
      this.carryBack(); // Maya: a pit costs nothing
      return;
    }
    const shielded = session.hasPowerUp('shield'); // then the bubble pops instead (see PowerUpView)
    session.loseLife();
    if (!shielded) {
      audio.sfx('hurt');
      if (!reducedMotion()) this.cameras.main.flash(220, 255, 90, 90); // the tint and the sound still say it
      this.hero.setTint(0xff8080);
    }
    this.movers.release();
    this.ladders.release();
    this.playerBody.setVelocity(0, 0);
    this.playerBody.moves = false;
    ui.nearLadder = false;
    ui.canInteract = false;
    if (session.isGameOver()) {
      this.beginGameOver();
    } else {
      this.hurtMs = CONFIG.player.hurtPauseMs;
      this.coins.checkSupply();
    }
  }

  /** No lives left: show the message, then start the world again. */
  beginGameOver(): void {
    ui.outOfLives = true;
    this.overMs = CONFIG.hud.outOfLivesMs;
    this.game.events.emit(EVENTS.outOfLives);
  }

  /** A fall that costs only time: a short tumble, then back to the last safe ledge. */
  stumble(): void {
    this.hurtMs = CONFIG.race.tumbleMs;
    audio.sfx('hurt');
    if (!reducedMotion()) this.cameras.main.flash(200, 255, 255, 255);
    this.hero.setTint(0xffd27a);
    this.movers.release();
    this.ladders.release();
    this.playerBody.setVelocity(0, 0);
    this.playerBody.moves = false;
    ui.nearLadder = false;
    this.game.events.emit(EVENTS.toast, 'Oof! Back to your last ledge.');
  }

  /** Stops this level's logic just before another scene (or a fresh copy) starts. */
  leaveLevel(): void {
    this.leaving = true;
  }

  /** Maya mode: a fall puts hero and dog straight back on the last safe ground, at no cost. */
  private carryBack(): void {
    this.playerBody.setVelocity(0, 0);
    this.backToSafeGround();
    burst(this, 'spark', this.controller.x, this.controller.feetY - 24, 12, 48);
    audio.sfx('rescue');
    this.game.events.emit(EVENTS.toast, 'Maya carried you back!');
  }

  private respawn(): void {
    this.hurtMs = 0;
    this.hero.setTint(null);
    this.playerBody.moves = true;
    this.invulnerableMs = CONFIG.lives.respawnProtectionMs;
    this.backToSafeGround();
  }

  private backToSafeGround(): void {
    this.movers.release();
    this.ladders.release();
    const spot = this.falling.respawnAt(this.safe);
    this.safe = { x: spot.x, y: spot.y };
    this.controller.place(this.safe.x, this.safe.y);
    this.quicksand.reset();
    input.clearEdges();
    if (spot.restarted) this.crumbling.reset(spot.restarted);
    // In a tall level the view jumps straight there, so nobody comes back above it.
    if ((this.level.drops && !this.falling.drop) || this.level.easyLadders) this.snapCamera();
  }

  private snapCamera(): void {
    this.cameras.main.scrollX = this.cameraTarget();
    this.cameras.main.scrollY = this.cameraTargetY();
  }

  /** Used by the development test hooks. */
  teleport(x: number, feetY: number): void {
    this.cubes.finish(this.player);
    this.playerBody.moves = true;
    this.hurtMs = 0;
    this.hero.setTint(null);
    this.movers.release();
    this.ladders.release();
    this.controller.place(x, feetY);
    this.quicksand.reset();
    this.falling.cancel();
    this.climb.reset(feetY);
    this.playerBody.checkCollision.none = false;
  }

  isBridgeOpen(id: string): boolean {
    return this.levers.bridges.get(id)?.open ?? false;
  }

  private cameraTarget(): number {
    const cam = this.cameras.main;
    return Phaser.Math.Clamp(
      this.controller.x + this.controller.facing * CONFIG.camera.lookAhead - cam.width / 2,
      0,
      Math.max(0, this.level.width - cam.width),
    );
  }

  /** Levels taller than the screen follow the player up and down too. */
  private cameraTargetY(): number {
    const cam = this.cameras.main;
    return Phaser.Math.Clamp(
      this.controller.feetY - cam.height * CONFIG.camera.feetAt,
      ballSky(this), // 0, but for Maya's high jump with the tennis ball
      Math.max(0, this.level.height - cam.height),
    );
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    if (this.cubes.holdCamera(cam, dt, this.controller.x, this.controller.feetY)) return; // a whole turning room
    const follow = 1 - Math.exp((-CONFIG.camera.followPerSecond * dt) / 1000);
    // The camera keeps whole pixels, rounding down, so a step under a pixel is lost and the view would stop
    // short of its place until a long frame nudged it on. Never step less than a pixel (or what is left).
    const toward = (at: number, to: number) => at + Math.sign(to - at) * Math.min(Math.abs(to - at), Math.max(1, Math.abs(to - at) * follow));
    const scrolled = this.falling.scrollY;
    if (scrolled !== null) {
      // In a drop: the shaft is framed, and the drop says how far down the view is.
      cam.scrollX = toward(cam.scrollX, this.falling.cameraX(this.controller.x));
      cam.scrollY = scrolled;
      return;
    }
    cam.scrollX = toward(cam.scrollX, this.cameraTarget());
    cam.scrollY = toward(cam.scrollY, this.cameraTargetY());
  }
}
