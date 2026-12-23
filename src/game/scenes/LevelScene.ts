/** Plays one level built entirely from data. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { practiceYard } from '../../levels/practiceYard';
import type { BridgeData, CoinData, LevelData, PatrolRoute, Platform, Rect } from '../../levels/types';
import { input } from '../input';
import { HeroView } from '../player/HeroView';
import { PlayerController } from '../player/PlayerController';
import { session } from '../session';
import { EVENTS, FONT, ui } from '../shared';

const INK = 0x1d2433;
const BLEED = 4;

interface Coin {
  data: CoinData;
  image: Phaser.GameObjects.Image;
}

interface Helper {
  route: PatrolRoute;
  image: Phaser.GameObjects.Image;
  x: number;
  dir: 1 | -1;
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class LevelScene extends Phaser.Scene {
  level: LevelData = practiceYard;
  controller!: PlayerController;
  playerBody!: Phaser.Physics.Arcade.Body;
  invulnerableMs = 0;

  private hero!: HeroView;
  private coins: Coin[] = [];
  private helpers: Helper[] = [];
  private bridges = new Map<string, { data: BridgeData; body: Phaser.Physics.Arcade.StaticBody; view: Phaser.GameObjects.Container; open: boolean }>();
  private levers = new Map<string, { handle: Phaser.GameObjects.Graphics }>();
  private safe = { x: 0, y: 0 };
  private sampleMs = 0;
  private hurtMs = 0;
  private overMs = 0;
  private atFlag = false;
  private background: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];
  private sky!: Phaser.GameObjects.Image;

  constructor() {
    super('Level');
  }

  create(): void {
    const level = this.level;
    this.coins = [];
    this.helpers = [];
    this.bridges.clear();
    this.levers.clear();
    this.background = [];
    this.invulnerableMs = 0;
    this.hurtMs = 0;
    this.overMs = 0;
    this.sampleMs = 0;
    this.atFlag = false;
    ui.outOfLives = false;
    ui.nearLadder = false;
    ui.canInteract = false;
    this.safe = { ...level.spawn };

    this.buildBackground();
    this.buildScenery();

    const solids = this.physics.add.staticGroup();
    for (const p of level.platforms) solids.add(this.buildPlatform(p));
    const oneWays = this.physics.add.staticGroup();
    for (const p of level.oneWay) oneWays.add(this.buildPlatform(p));
    this.buildLadders(oneWays);
    this.buildBridges(oneWays);
    this.buildObjects();

    const P = CONFIG.player;
    const zone = this.add.zone(level.spawn.x, level.spawn.y - P.height / 2, P.width, P.height);
    this.physics.add.existing(zone);
    const body = zone.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false); // the controller applies gravity
    body.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, -level.height, level.width, level.height * 3, true, true, false, false);
    this.playerBody = body;
    this.controller = new PlayerController(body, level.ladders);
    this.hero = new HeroView(this);

    this.physics.add.collider(zone, solids);
    // One-way platforms only catch a player who is falling onto them from above.
    this.physics.add.collider(zone, oneWays, undefined, (_player, other) => {
      const top = ((other as Phaser.Types.Physics.Arcade.GameObjectWithBody).body as Phaser.Physics.Arcade.StaticBody).top;
      return !this.controller.onLadder && body.velocity.y >= 0 && body.prev.y + body.height <= top + 2;
    });

    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.fixedUpdate, this);
    this.cameras.main.setBounds(0, 0, level.width, level.height);
    this.cameras.main.scrollX = 0;
    this.game.events.emit(EVENTS.levelStart);
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, CONFIG.physics.maxDeltaMs);
    this.physics.world.update(time, dt);
    this.updateCamera(dt);
    const c = this.controller;
    this.hero.update(dt, {
      x: c.x,
      feetY: c.feetY,
      vx: this.playerBody.velocity.x,
      vy: this.playerBody.velocity.y,
      facing: c.facing,
      onGround: c.onGround,
      onLadder: c.onLadder !== null,
    });
    const blinkOff = this.invulnerableMs > 0 && Math.floor(this.invulnerableMs / CONFIG.player.blinkMs) % 2 === 0;
    this.hero.setAlpha(blinkOff ? 0.25 : 1);
    ui.player = { x: c.x - this.cameras.main.scrollX, top: this.playerBody.top, bottom: c.feetY };
  }

  /** Game logic, once per physics step. */
  private fixedUpdate(dt: number): void {
    const ms = dt * 1000;
    this.moveHelpers(dt);

    if (ui.outOfLives) {
      this.overMs -= ms;
      if (this.overMs <= 0) {
        session.restartAfterGameOver();
        this.scene.restart();
      }
      return;
    }
    if (this.hurtMs > 0) {
      this.hurtMs -= ms;
      if (this.hurtMs <= 0) this.respawn();
      return;
    }
    this.invulnerableMs = Math.max(0, this.invulnerableMs - ms);

    const c = this.controller;
    const result = c.step(dt, input);
    if (result.landedSpeed >= CONFIG.player.landDustMinSpeed) {
      this.hero.land();
      this.puff(c.x, c.feetY);
    }

    this.collectCoins();
    this.handleInteraction();
    this.handleHints();
    this.handleFlag();
    this.sampleSafeGround(ms);

    if (c.feetY > this.level.height + CONFIG.player.fallOutMargin) this.hurt();
    else if (this.invulnerableMs <= 0 && this.touchingDanger()) this.hurt();
  }

  private get playerRect(): Rect {
    const b = this.playerBody;
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }

  private collectCoins(): void {
    const me = this.playerRect;
    const r = CONFIG.effects.coinRadius;
    this.coins = this.coins.filter((coin) => {
      const { x, y } = coin.data;
      if (!overlaps(me, { x: x - r, y: y - r, w: r * 2, h: r * 2 })) return true;
      this.tweens.add({
        targets: coin.image,
        y: y - 30,
        scale: 1.7,
        alpha: 0,
        duration: 260,
        onComplete: () => coin.image.destroy(),
      });
      this.burst('spark', x, y, 5, 24);
      session.collectCoins(1);
      return false;
    });
  }

  private handleInteraction(): void {
    const c = this.controller;
    const reach = CONFIG.player.interactReach;
    const lever = this.level.levers.find(
      (l) => !this.bridges.get(l.opens)?.open && Math.abs(c.x - l.x) <= reach && Math.abs(c.feetY - l.y) <= reach,
    );
    ui.canInteract = lever !== undefined;
    const pressed = input.interactPressed();
    if (!lever || !pressed) return;
    const bridge = this.bridges.get(lever.opens);
    if (!bridge) return;
    bridge.open = true;
    bridge.body.enable = true;
    bridge.view.setVisible(true);
    bridge.view.scaleX = 0;
    this.tweens.add({ targets: bridge.view, scaleX: 1, duration: 450, ease: 'Sine.easeOut' });
    const handle = this.levers.get(lever.id)?.handle;
    if (handle) this.tweens.add({ targets: handle, angle: 70, duration: 200 });
    ui.canInteract = false;
    this.game.events.emit(EVENTS.toast, 'A bridge slides out!');
  }

  private handleHints(): void {
    const c = this.controller;
    for (const zone of this.level.hints) if (c.x >= zone.x) this.game.events.emit(EVENTS.hint, zone.id);
    ui.nearLadder = c.onLadder !== null || c.nearestLadder(CONFIG.player.ladderNearDistance) !== null;
    if (ui.nearLadder) this.game.events.emit(EVENTS.hint, 'climb');
    if (ui.canInteract) this.game.events.emit(EVENTS.hint, 'interact');
  }

  private handleFlag(): void {
    const here = Math.abs(this.controller.x - this.level.flag.x) < 30;
    if (here && !this.atFlag) this.game.events.emit(EVENTS.toast, 'End of the practice yard. Thanks for testing!');
    this.atFlag = here;
  }

  /** Remember the last place it is fair to come back to. */
  private sampleSafeGround(ms: number): void {
    this.sampleMs += ms;
    const c = this.controller;
    const P = CONFIG.player;
    if (this.sampleMs < P.safeGroundSampleMs || !c.onGround) return;
    this.sampleMs = 0;
    const x = c.x;
    const y = c.feetY;
    // Bridges and ladder tops are not listed, so they never count as safe ground.
    const solid = [...this.level.platforms, ...this.level.oneWay].some(
      (p) => Math.abs(p.y - y) < 2 && x >= p.x + P.safeGroundEdgeMargin && x <= p.x + p.w - P.safeGroundEdgeMargin,
    );
    if (!solid) return;
    const nearHazard = this.level.hazards.some(
      (h) => x > h.x - P.safeGroundHazardMargin && x < h.x + h.w + P.safeGroundHazardMargin && Math.abs(h.y + h.h - y) < 80,
    );
    // Keep clear of a helper's whole route, not only where it is right now.
    const nearHelper = this.level.helpers.some(
      (h) => x > h.x1 - P.safeGroundHelperMargin && x < h.x2 + P.safeGroundHelperMargin && Math.abs(h.y - y) < 80,
    );
    if (!nearHazard && !nearHelper) this.safe = { x, y };
  }

  private touchingDanger(): boolean {
    const inset = CONFIG.effects.hazardInset;
    const me = this.playerRect;
    const hit = (r: Rect): boolean =>
      overlaps(me, { x: r.x + inset, y: r.y + inset, w: r.w - inset * 2, h: r.h - inset });
    const { width: w, height: h } = CONFIG.helper;
    return this.level.hazards.some(hit) || this.helpers.some((e) => hit({ x: e.x - w / 2, y: e.route.y - h, w, h }));
  }

  private hurt(): void {
    session.loseLife();
    this.cameras.main.flash(220, 255, 90, 90);
    this.hero.setTint(0xff8080);
    this.playerBody.setVelocity(0, 0);
    this.playerBody.moves = false;
    ui.nearLadder = false;
    ui.canInteract = false;
    if (session.isGameOver()) {
      ui.outOfLives = true;
      this.overMs = CONFIG.hud.outOfLivesMs;
      this.game.events.emit(EVENTS.outOfLives);
    } else {
      this.hurtMs = CONFIG.player.hurtPauseMs;
    }
  }

  private respawn(): void {
    this.hurtMs = 0;
    this.hero.setTint(null);
    this.playerBody.moves = true;
    this.controller.place(this.safe.x, this.safe.y);
    this.invulnerableMs = CONFIG.lives.respawnProtectionMs;
    input.clearEdges();
  }

  /** Used by the development test hooks. */
  teleport(x: number, feetY: number): void {
    this.playerBody.moves = true;
    this.hurtMs = 0;
    this.hero.setTint(null);
    this.controller.place(x, feetY);
  }

  isBridgeOpen(id: string): boolean {
    return this.bridges.get(id)?.open ?? false;
  }

  private moveHelpers(dt: number): void {
    for (const h of this.helpers) {
      h.x += h.dir * CONFIG.helper.speed * dt;
      if (h.x >= h.route.x2) h.dir = -1;
      else if (h.x <= h.route.x1) h.dir = 1;
      h.x = Phaser.Math.Clamp(h.x, h.route.x1, h.route.x2);
      h.image.setPosition(h.x, h.route.y - Math.abs(Math.sin(h.x / 9)) * 3).setFlipX(h.dir < 0);
    }
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const C = CONFIG.camera;
    const target = Phaser.Math.Clamp(
      this.controller.x + this.controller.facing * C.lookAhead - cam.width / 2,
      0,
      Math.max(0, this.level.width - cam.width),
    );
    cam.scrollX += (target - cam.scrollX) * (1 - Math.exp((-C.followPerSecond * dt) / 1000));
    this.sky.setDisplaySize(cam.width + BLEED * 2, CONFIG.view.height);
    for (const layer of this.background) {
      layer.sprite.width = cam.width + BLEED * 2;
      layer.sprite.tilePositionX = cam.scrollX * layer.factor;
    }
  }

  private buildBackground(): void {
    const V = CONFIG.view;
    const C = CONFIG.camera;
    // The background bleeds past the edges so no seam shows when the canvas is scaled.
    this.sky = this.add.image(-BLEED, 0, 'sky').setOrigin(0).setScrollFactor(0).setDepth(-30);
    const layer = (key: string, y: number, factor: number, depth: number): void => {
      const sprite = this.add.tileSprite(-BLEED, y, this.scale.width + BLEED * 2, 256, key).setOrigin(0).setScrollFactor(0).setDepth(depth);
      this.background.push({ sprite, factor });
    };
    for (let x = 80; x < this.level.width * C.cloudParallax + V.maxWidth; x += 270) {
      this.add.image(x, 80 + ((x * 7) % 90), 'cloud').setScrollFactor(C.cloudParallax, 1).setDepth(-25).setAlpha(0.95);
    }
    layer('hills-far', 200, C.hillsParallax[0], -22);
    layer('hills-near', 250, C.hillsParallax[1], -21);
    // Fill below the near hills so pits show greenery, not sky.
    this.add.rectangle(-BLEED, 505, V.maxWidth + BLEED * 2, V.height - 505, 0x6cc47e).setOrigin(0).setScrollFactor(0).setDepth(-21);
  }

  private buildScenery(): void {
    const g = this.add.graphics().setDepth(-5);
    // Supports under the raised stone structures.
    for (const p of this.level.oneWay.filter((q) => q.style === 'stone')) {
      const ground = this.level.spawn.y;
      for (const x of [p.x + 50, p.x + p.w - 30]) {
        g.fillStyle(0x97a1b5).fillRect(x - 9, p.y + p.h, 18, ground - p.y - p.h);
        g.lineStyle(2, INK, 0.6).strokeRect(x - 9, p.y + p.h, 18, ground - p.y - p.h);
      }
    }
    const { x, y } = this.level.flag;
    g.lineStyle(6, INK).lineBetween(x, y, x, y - 120);
    g.fillStyle(0xffd23f).fillCircle(x, y - 122, 7);
    g.fillStyle(0xe5484d).fillTriangle(x + 3, y - 116, x + 58, y - 98, x + 3, y - 80);
    g.lineStyle(2, INK).strokeTriangle(x + 3, y - 116, x + 58, y - 98, x + 3, y - 80);
    this.add
      .text(this.level.spawn.x + 40, 210, this.level.name, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1d2433',
        strokeThickness: 6,
      })
      .setDepth(-4);
  }

  /** Draws a platform and returns the object that gets its static body. */
  private buildPlatform(p: Platform): Phaser.GameObjects.Zone {
    const texture = p.style === 'slab' ? 'wood' : p.style === 'stone' || p.style === 'block' ? 'stone' : 'dirt';
    const height = Math.min(p.h, this.level.height - p.y + 8);
    this.add.tileSprite(p.x, p.y, p.w, height, texture).setOrigin(0).setDepth(p.style === 'ground' ? 0 : 1);
    if (p.style === 'ground') this.add.tileSprite(p.x, p.y, p.w, 16, 'grass').setOrigin(0).setDepth(2);
    this.add.graphics().setDepth(3).lineStyle(2, INK).strokeRect(p.x, p.y, p.w, height);
    const zone = this.add.zone(p.x + p.w / 2, p.y + p.h / 2, p.w, p.h);
    this.physics.add.existing(zone, true);
    return zone;
  }

  private buildLadders(oneWays: Phaser.Physics.Arcade.StaticGroup): void {
    const g = this.add.graphics().setDepth(5);
    for (const l of this.level.ladders) {
      const top = l.topY - 26; // rails stick up past the landing
      g.lineStyle(7, INK).lineBetween(l.x - 14, top, l.x - 14, l.bottomY).lineBetween(l.x + 14, top, l.x + 14, l.bottomY);
      g.lineStyle(4, 0xe0a458).lineBetween(l.x - 14, top, l.x - 14, l.bottomY).lineBetween(l.x + 14, top, l.x + 14, l.bottomY);
      for (let y = l.bottomY - 12; y > l.topY - 8; y -= 18) {
        g.lineStyle(6, INK).lineBetween(l.x - 14, y, l.x + 14, y);
        g.lineStyle(3, 0xf3c27b).lineBetween(l.x - 13, y, l.x + 13, y);
      }
      // The player can stand on the top of a ladder.
      const cap = this.add.zone(l.x, l.topY + 5, 36, 10);
      this.physics.add.existing(cap, true);
      oneWays.add(cap);
    }
  }

  private buildBridges(oneWays: Phaser.Physics.Arcade.StaticGroup): void {
    for (const data of this.level.bridges) {
      const planks = this.add.tileSprite(0, 0, data.w, data.h, 'wood').setOrigin(0);
      const outline = this.add.graphics().lineStyle(2, INK).strokeRect(0, 0, data.w, data.h);
      const view = this.add.container(data.x, data.y, [planks, outline]).setDepth(4).setVisible(false);
      const zone = this.add.zone(data.x + data.w / 2, data.y + data.h / 2, data.w, data.h);
      this.physics.add.existing(zone, true);
      oneWays.add(zone);
      const body = zone.body as Phaser.Physics.Arcade.StaticBody;
      body.enable = false;
      this.bridges.set(data.id, { data, body, view, open: false });
    }
  }

  private buildObjects(): void {
    for (const data of this.level.coins) {
      this.coins.push({ data, image: this.add.image(data.x, data.y, 'coin').setDepth(10) });
    }
    for (const h of this.level.hazards) {
      const count = Math.round(h.w / 24);
      for (let i = 0; i < count; i++) {
        this.add.image(h.x + i * (h.w / count), h.y + h.h, 'spikes').setOrigin(0, 1).setDepth(6);
      }
    }
    for (const route of this.level.helpers) {
      const image = this.add.image(route.x2, route.y, 'helper').setOrigin(0.5, 1).setDepth(15);
      this.helpers.push({ route, image, x: route.x2, dir: -1 });
    }
    for (const lever of this.level.levers) {
      const handle = this.add.graphics({ x: lever.x, y: lever.y - 10 }).setDepth(8);
      handle.lineStyle(6, INK).lineBetween(0, 0, 0, -26);
      handle.fillStyle(0xe5484d).fillCircle(0, -30, 8);
      handle.lineStyle(2, INK).strokeCircle(0, -30, 8);
      handle.setAngle(-35);
      this.levers.set(lever.id, { handle });
      const base = this.add.graphics().setDepth(9);
      base.fillStyle(0x8b95a8).fillRoundedRect(lever.x - 18, lever.y - 14, 36, 14, 5);
      base.lineStyle(2, INK).strokeRoundedRect(lever.x - 18, lever.y - 14, 36, 14, 5);
    }
  }

  private puff(x: number, y: number): void {
    this.burst('dust', x, y - 4, 6, 26, 0.15);
  }

  private burst(key: string, x: number, y: number, count: number, spread: number, vertical = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.3;
      const dot = this.add.image(x, y, key).setDepth(19);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * spread,
        y: y + Math.sin(angle) * spread * vertical - 4,
        alpha: 0,
        scale: 0.3,
        duration: 320,
        onComplete: () => dot.destroy(),
      });
    }
  }
}
