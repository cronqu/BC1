/** Plays one level built entirely from data. The parts of a level live in ../level/. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { getLevel } from '../../levels';
import { practiceYard } from '../../levels/practiceYard';
import type { LevelData, Rect, SurfaceKind } from '../../levels/types';
import { NAMES } from '../../names';
import { ensureLevelTextures } from '../art/levelArt';
import { audio, levelTrack } from '../audio';
import { go, raceStartStop, SCENE } from '../flow';
import { input } from '../input';
import { showThiefAlert } from '../level/alert';
import { Background } from '../level/background';
import { buildClimbables, buildDecor, buildHouses, buildPlatforms, buildScenery, buildSpikes, climbables, Levers } from '../level/build';
import { Coins } from '../level/coins';
import { overlaps, type LevelContext, type PlayerRef } from '../level/context';
import { Crumbling } from '../level/crumbling';
import { burst } from '../level/effects';
import { Helpers } from '../level/enemies';
import { addHens } from '../level/hens';
import { MovingPlatforms } from '../level/movingPlatforms';
import { Portal } from '../level/portal';
import { Peek } from '../level/peek';
import { isSafeSpot } from '../level/safeGround';
import { Secrets } from '../level/secrets';
import { addLizard } from '../level/lizard';
import { Quicksand } from '../level/quicksand';
import { Sandstorms } from '../level/sandstorm';
import { Stash } from '../level/stash';
import { surfaceAt, surfaceFeel } from '../level/surfaces';
import { Traps } from '../level/traps';
import { HeroView } from '../player/HeroView';
import { PlayerController } from '../player/PlayerController';
import { buildRaceScenery } from '../art/raceArt';
import { RaceController } from '../level/race/RaceController';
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
  levers!: Levers;
  movers!: MovingPlatforms;
  crumbling!: Crumbling;
  traps!: Traps;
  quicksand!: Quicksand;
  storms!: Sandstorms;
  helpers!: Helpers;
  /** The hidden mini games of a world. */
  secrets!: Secrets;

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
    const level = this.level;
    const easy = session.state.easyMode;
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
    buildHouses(ctx);
    buildPlatforms(ctx);
    buildClimbables(ctx);
    this.levers = new Levers(ctx);
    buildSpikes(ctx);
    this.crumbling = new Crumbling(ctx);
    this.movers = new MovingPlatforms(ctx);
    this.traps = new Traps(ctx, easy);
    this.quicksand = new Quicksand(ctx);
    this.storms = new Sandstorms(ctx, easy);
    this.helpers = new Helpers(ctx, easy);
    this.stash = new Stash(ctx);
    this.portal = new Portal(ctx);

    // Loading a saved world returns the player to their last safe ground.
    const saved = level.kind === 'world' ? session.state.progress.safeGround : null;
    const start = saved && saved.x > 0 && saved.x < level.width ? saved : level.spawn;
    this.safe = { x: start.x, y: start.y };

    const P = CONFIG.player;
    const zone = this.add.zone(start.x, start.y - P.height / 2, P.width, P.height);
    this.physics.add.existing(zone);
    const body = zone.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false); // the controller applies gravity
    body.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, -level.height, level.width, level.height * 3, true, true, false, false);
    this.playerBody = body;
    this.controller = new PlayerController(body, climbables(level));
    this.hero = new HeroView(this);

    this.physics.add.collider(zone, ctx.solids);
    // One-way platforms only catch a player who is falling onto them from above.
    this.physics.add.collider(zone, ctx.oneWays, undefined, (_player, other) => {
      const top = ((other as Phaser.Types.Physics.Arcade.GameObjectWithBody).body as Phaser.Physics.Arcade.StaticBody).top;
      return !this.controller.onLadder && body.velocity.y >= 0 && body.prev.y + body.height <= top + 2;
    });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, level.width, level.height);
    cam.scrollX = this.cameraTarget();
    cam.scrollY = this.cameraTargetY();
    this.coins = new Coins(ctx);
    this.coins.checkSupply();
    this.secrets = new Secrets(this, level);
    if (level.race) this.race = new RaceController(this);

    const step = (dt: number): void => this.fixedUpdate(dt);
    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, step);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.physics.world?.off(Phaser.Physics.Arcade.Events.WORLD_STEP, step));

    ui.levelKind = level.kind;
    audio.setPaused(false);
    this.peek = null;
    if (this.wantsPeek) this.startPeek();
    else this.beginPlay();
  }

  /** The HUD, the level's music and the first greeting. */
  private beginPlay(): void {
    audio.playMusic(levelTrack(this.level));
    if (!this.scene.isActive(SCENE.hud) && !this.scene.isPaused(SCENE.hud)) this.scene.launch(SCENE.hud);
    ui.levelSerial += 1;
    ui.levelTitle = this.level.kind === 'world' ? this.worldName() : '';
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
    const id = this.levelId.split(':')[1];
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
    this.hero.update(dt, {
      x: c.x,
      feetY: c.feetY,
      vx: this.playerBody.velocity.x,
      vy: this.playerBody.velocity.y,
      facing: c.facing,
      onGround: c.onGround || !this.controlEnabled || this.peek !== null, // standing still while held
      onLadder: c.onLadder !== null,
    });
    const blinkOff = this.invulnerableMs > 0 && Math.floor(this.invulnerableMs / CONFIG.player.blinkMs) % 2 === 0;
    this.hero.setAlpha(blinkOff ? 0.25 : 1);
    this.background.update(dt);
    this.quicksand.animate(dt / 1000);
    this.storms.animate(dt / 1000);
    this.portal.update(dt, this.peek ? null : c);
    const cam = this.cameras.main;
    ui.player = { x: c.x - cam.scrollX, top: this.playerBody.top - cam.scrollY, bottom: c.feetY - cam.scrollY };
  }

  private get player(): PlayerRef {
    return { controller: this.controller, body: this.playerBody };
  }

  /** The surface under the player right now. */
  get surface(): SurfaceKind {
    return this.movers.riding?.surface ?? surfaceAt(this.level, this.controller.x, this.controller.feetY);
  }

  get alerting(): boolean {
    return this.alertMs > 0;
  }

  /** Game logic, once per physics step. */
  private fixedUpdate(dt: number): void {
    if (this.leaving) return;
    if (this.portal.panelOpen) return; // everything waits while the portal panel is open
    if (this.peek) {
      // The world stays alive, but the player cannot be hurt and no time counts.
      this.helpers.update(dt);
      this.traps.update(dt);
      this.movers.update(dt, this.player, false);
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

    // A save made just as the last life went comes back with none: finish the game over.
    if (this.level.kind === 'world' && !ui.outOfLives && session.isGameOver()) {
      this.playerBody.setVelocity(0, 0);
      this.playerBody.moves = false;
      if (this.levelMs >= CONFIG.world.alertGraceMs) this.beginGameOver();
      return;
    }

    this.helpers.update(dt);
    this.traps.update(dt);
    const active = this.controlEnabled && this.hurtMs <= 0 && !ui.outOfLives;
    this.movers.update(dt, this.player, active);
    this.crumbling.update(dt, this.player);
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
    this.invulnerableMs = Math.max(0, this.invulnerableMs - ms);
    if (!this.controlEnabled) return;

    const c = this.controller;
    this.storms.advance(dt);
    this.quicksand.update(dt, this.player, input.moveX);
    const feel = this.quicksand.feel(surfaceFeel(this.surface));
    const who = { x: c.x, feetY: c.feetY, onGround: c.onGround, onLadder: c.onLadder !== null };
    // In quicksand the wind pushes less, so it can still be walked against.
    const drift = this.storms.pushOn(who, this.invulnerableMs > 0) * (feel.speedMultiplier ?? 1);
    const result = c.step(dt, input, { ...feel, drift });
    if (result.jumped) audio.sfx('jump');
    if (result.landedSpeed >= CONFIG.player.landDustMinSpeed) {
      this.hero.land();
      audio.sfx('land');
      burst(this, 'dust', c.x, c.feetY - 4, 6, 26, 0.15);
    }

    this.coins.collectTouching(this.playerRect);
    this.secrets.update(dt, { rect: this.playerRect, onGround: c.onGround });
    this.handleInteraction();
    if (this.portal.panelOpen) return;
    this.handleHints();
    this.handleFlag();
    this.sampleSafeGround(ms);

    if (c.feetY > this.level.height + CONFIG.player.fallOutMargin) this.hurt();
    else if (this.invulnerableMs <= 0 && (this.quicksand.swallowed || this.touchingDanger())) this.hurt();
    else this.checkTarget();
  }

  private countPlayTime(ms: number): void {
    this.playMs += ms;
    if (this.playMs >= 1000) {
      session.addPlayTime(this.playMs);
      this.playMs = 0;
    }
  }

  private checkTarget(): void {
    if (this.secrets.holdsAlert) return; // a mini game finishes its reward first
    if (this.level.kind !== 'world' || this.levelMs < CONFIG.world.alertGraceMs || !session.reachedTarget()) return;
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
    if (this.levelId.startsWith('world:') || this.levelId.startsWith('race:')) go(this);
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
    const gate = this.portal.within(c.x, c.feetY);
    ui.canInteract = lever !== undefined || chest || gate;
    const pressed = input.interactPressed();
    if (!pressed) return;
    if (chest) {
      this.stash.open();
      audio.sfx('coin');
      ui.canInteract = false;
    } else if (lever && this.levers.pull(lever.id, lever.opens)) {
      ui.canInteract = false;
      this.game.events.emit(EVENTS.toast, 'A bridge slides out!');
    } else if (gate) {
      this.portal.use();
    }
  }

  private handleHints(): void {
    const c = this.controller;
    const hint = (id: string): boolean => this.game.events.emit(EVENTS.hint, id);
    for (const zone of this.level.hints) if (c.x >= zone.x) hint(zone.id);
    ui.nearLadder = c.onLadder !== null || c.nearestLadder(CONFIG.player.ladderNearDistance) !== null;
    if (ui.nearLadder) hint('climb');
    if (this.portal.within(c.x, c.feetY)) hint('portal');
    else if (this.stash.within(c.x, c.feetY)) hint('stash');
    else if (ui.canInteract) hint('interact');
    if (c.onGround && this.surface === 'ice') hint('ice');
    if (this.crumbling.near(c.x, c.feetY)) hint('crumble');
    if (this.quicksand.inSand) hint('quicksand');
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
    if (this.sampleMs < CONFIG.player.safeGroundSampleMs || !c.onGround || this.movers.riding) return;
    this.sampleMs = 0;
    const x = c.x;
    const y = c.feetY;
    if (!isSafeSpot(this.level, x, y) || (x === this.safe.x && y === this.safe.y)) return;
    this.safe = { x, y };
    if (this.level.kind === 'world') session.setSafeGround({ x, y });
  }

  private touchingDanger(): boolean {
    const inset = CONFIG.effects.hazardInset;
    const me = this.playerRect;
    const hit = (r: Rect): boolean =>
      overlaps(me, { x: r.x + inset, y: r.y + inset, w: r.w - inset * 2, h: r.h - inset });
    return this.level.hazards.some(hit) || this.helpers.dangers().some(hit) || this.traps.dangers().some(hit);
  }

  hurt(): void {
    this.secrets.abort();
    if (this.hurtHandler) {
      this.hurtHandler();
      return;
    }
    session.loseLife();
    audio.sfx('hurt');
    this.cameras.main.flash(220, 255, 90, 90);
    this.hero.setTint(0xff8080);
    this.movers.release();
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
    this.cameras.main.flash(200, 255, 255, 255);
    this.hero.setTint(0xffd27a);
    this.movers.release();
    this.playerBody.setVelocity(0, 0);
    this.playerBody.moves = false;
    ui.nearLadder = false;
    this.game.events.emit(EVENTS.toast, 'Oof! Back to your last ledge.');
  }

  /** Stops this level's logic just before another scene (or a fresh copy) starts. */
  leaveLevel(): void {
    this.leaving = true;
  }

  private respawn(): void {
    this.hurtMs = 0;
    this.hero.setTint(null);
    this.playerBody.moves = true;
    this.movers.release();
    this.controller.place(this.safe.x, this.safe.y);
    this.quicksand.reset();
    this.invulnerableMs = CONFIG.lives.respawnProtectionMs;
    input.clearEdges();
  }

  /** Used by the development test hooks. */
  teleport(x: number, feetY: number): void {
    this.playerBody.moves = true;
    this.hurtMs = 0;
    this.hero.setTint(null);
    this.movers.release();
    this.controller.place(x, feetY);
    this.quicksand.reset();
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
      0,
      Math.max(0, this.level.height - cam.height),
    );
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const follow = 1 - Math.exp((-CONFIG.camera.followPerSecond * dt) / 1000);
    cam.scrollX += (this.cameraTarget() - cam.scrollX) * follow;
    cam.scrollY += (this.cameraTargetY() - cam.scrollY) * follow;
  }
}
