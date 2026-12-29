/**
 * Light and life around the play layer: scattered plants, soft glows, ground shadows,
 * coin sparkles and drifting particles.
 * Everything is a small picture that is moved about; nothing is redrawn each frame.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData, Platform } from '../../levels/types';
import { random } from '../art/canvas';
import { SCATTER, scatterTexture } from '../art/decorArt';
import { faded } from '../art/tiers';
import { ensureAirTextures, isOwn } from '../art/sceneRungSpooky';
import { isManor, isRoom } from '../art/manorKit';
import { ensureManorAir, MANOR_GLOW } from '../art/sceneManor';
import { STYLE } from '../art/style';
import type { LevelScene } from '../scenes/LevelScene';
import { reducedMotion } from '../motion';

interface Drifter {
  image: Phaser.GameObjects.Image;
  x: number; // screen position
  y: number;
  vx: number;
  vy: number;
  phase: number;
}

/** Drifters that only hang or glimmer: these stay, held still, when motion is reduced. */
const STILL_AIR = new Set(['cloud-shadow', 'wisp', 'hollow-mist', 'mote', 'sand-mote', 'firefly', 'manor-mote']);

export class Atmosphere {
  private shadows: Phaser.GameObjects.Image[] = [];
  private walkers: Phaser.GameObjects.Image[] | null = null;
  private glints: { image: Phaser.GameObjects.Image; age: number }[] = [];
  private drifters: Drifter[] = [];
  private clock = 0;
  private nextGlint = 0;
  /** One bird circling high over the desert. */
  private hawk: Phaser.GameObjects.Image | null = null;
  private rand = random(4242);
  private puffs: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    private level: LevelData,
  ) {
    const theme = level.theme;
    const E = CONFIG.effects;
    this.scatter();
    this.lights();
    for (let i = 0; i < E.sparkleCount; i++) {
      this.glints.push({ image: scene.add.image(0, 0, 'glint').setDepth(11).setVisible(false), age: 1 });
    }
    if (theme === 'meadow') this.addDrifters('leaf', E.leafCount, -16, 18, -8);
    if (theme === 'meadow') this.addDrifters('mote', E.moteCount, 6, -5, -8);
    if (theme === 'town') this.addDrifters('bird-up', E.birdCount, 34, 0, -24);
    if (theme === 'town') this.smoke();
    if (theme === 'desert') {
      this.addDrifters('sand-mote', E.sandMoteCount, 26, 2, -8);
      this.hawk = scene.add.image(0, 0, 'bird-up').setScrollFactor(0).setDepth(-24).setScale(1.25);
    }
    if (theme === 'countryside') {
      this.addDrifters('cloud-shadow', E.cloudShadowCount, 13, 0, -24.5);
      this.addDrifters('seed', E.seedCount, 12, 5, -8);
      this.addDrifters('bird-up', E.swallowCount, 30, 0, -24);
      this.addDrifters('butterfly', E.butterflyCount, -11, 0, -5.8);
    }
    const T = CONFIG.themes;
    if (theme === 'sky') {
      this.addDrifters('wisp', T.skyWisps, 11, 0, -19.5);
      this.addDrifters('petal', T.skyPetals, 20, 9, -8);
      this.addDrifters('bird-up', T.skyBirds, 30, 0, -24);
    }
    if (theme === 'cube') {
      this.addDrifters('felt-bit', T.cubeBits, 9, 4, -8);
      this.addDrifters('bird-up', T.cubeBirds, 26, 0, -24);
    }
    const W = CONFIG.newWorlds;
    if (isOwn(theme)) ensureAirTextures(scene, theme);
    if (theme === 'rung') {
      for (let i = 0; i < 3; i++) this.addDrifters(`breeze-bit-${i}`, Math.ceil((W.rungBits - i) / 3), 34, 4, -8);
      this.addDrifters('bird-up', W.rungBirds, 32, 0, -24);
    }
    if (theme === 'spooky') {
      this.addDrifters('hollow-mist', W.spookyMists, 9, 0, -19.5);
      this.addDrifters('firefly', W.spookyFireflies, 7, -4, -8);
      this.addDrifters('bat-up', W.spookyBats, 30, 0, -24);
    }
    if (isManor(theme)) {
      ensureManorAir(scene);
      this.addDrifters('manor-mote', CONFIG.manorArt.motes, 5, 3, -8);
      if (theme === 'manorOutside') this.addDrifters('bird-up', CONFIG.manorArt.birds, 28, 0, -24);
    }
  }

  /** In tall levels of the Falling world, drifting things slide up as the view goes down. */
  private get falls(): boolean {
    return this.level.theme === 'sky' && !this.level.race && this.level.height > CONFIG.view.height;
  }

  /** Plants and odds and ends behind the play layer, on solid ground only. */
  private scatter(): void {
    const { scene, level } = this;
    if (level.race) return;
    const busy = [
      ...level.hazards.map((h) => h.x + h.w / 2),
      ...level.levers.map((l) => l.x),
      ...(level.traps ?? []).map((t) => t.x),
      ...(level.decor ?? []).filter((d) => d.kind === 'sign' || d.kind === 'snowman').map((d) => d.x),
    ];
    const rand = random(level.width);
    const ground = level.platforms.filter((q) => q.style === 'ground' && (q.surface ?? 'normal') === 'normal');
    for (const g of ground) {
      for (let x = g.x + 40; x < g.x + g.w - 40; x += 90 + rand() * 120) {
        const variant = Math.floor(rand() * SCATTER);
        const size = 0.7 + rand() * 0.35;
        if (busy.some((at) => Math.abs(at - x) < 70)) continue;
        scene.add
          .image(x, g.y + 2, faded(scene, scatterTexture(scene, level.theme, variant), 'soft', level.theme))
          .setOrigin(0.5, 1)
          .setScale(size)
          .setFlipX(rand() > 0.5)
          .setDepth(-6.5);
      }
    }
  }

  private glowAt(x: number, y: number, size: number, colour: number, alpha: number, depth: number): Phaser.GameObjects.Image {
    return this.scene.add
      .image(x, y, 'soft-glow')
      .setDisplaySize(size, size)
      .setTint(colour)
      .setAlpha(alpha)
      .setDepth(depth);
  }

  /** A pool of light lying on the ground. */
  private pool(x: number, y: number, w: number, alpha: number, colour: number = STYLE.lamplight): void {
    this.scene.add.image(x, y + 5, 'soft-glow').setDisplaySize(w, w * 0.2).setTint(colour).setAlpha(alpha).setDepth(2);
  }

  private lights(): void {
    const { level } = this;
    const warm = STYLE.lamplight;
    // Lamps are pale by day, so the countryside needs only a hint of their light.
    const k = level.theme === 'countryside' ? 0.42 : level.theme === 'cube' ? 0.5 : level.theme === 'sky' ? 0.62 : level.theme === 'rung' ? 0.42 : isRoom(level.theme) ? 0.6 : 1;
    for (const d of level.decor ?? []) {
      const s = d.scale ?? 1;
      if (d.kind === 'lampPost') {
        this.glowAt(d.x, d.y - 105 * s, 190 * s, warm, 0.62 * k, -5.5);
        this.pool(d.x, d.y, 190 * s, 0.6 * k);
      } else if (d.kind === 'lanternLit') {
        const side = d.flip ? -24 : 24; // the lamp hangs beside its post
        this.glowAt(d.x + side * s, d.y - 90 * s, 200 * s, warm, 0.6, -5.5);
        this.pool(d.x + side * s, d.y, 200 * s, 0.6);
      } else if (d.kind === 'jackLantern') {
        this.pool(d.x, d.y, 150 * s, 0.5);
      } else if (d.kind === 'tower') {
        this.pool(d.x, d.y, 260, 0.6 * k);
      }
      const lamp = MANOR_GLOW[d.kind];
      if (lamp) {
        this.glowAt(d.x, d.y - lamp.up * s, lamp.size * s, warm, 0.5, -5.5);
        this.pool(d.x, d.y, lamp.size * s, 0.45);
      }
    }
    for (const house of level.houses ?? []) {
      this.glowAt(house.x + house.w * 0.22 + 22, house.y - house.h + 49, 170, warm, 0.45, -4.5);
      // Light spills out of both doorways.
      for (const x of [house.x - 14, house.x + house.w + 14]) {
        this.glowAt(x, house.y - 34, 150, warm, 0.42 * k, -4.6);
        this.pool(x, house.y, 200, 0.6 * k);
      }
      this.pool(house.x + house.w / 2, house.y, house.w, 0.5);
    }
    if (level.stash) this.pool(level.stash.x, level.stash.y, 130, 0.6, 0xffc070);
    if (level.flag) {
      this.glowAt(level.flag.x + 20, level.flag.y - 90, 210, 0xff9ab0, 0.5, -5.5);
      this.pool(level.flag.x + 10, level.flag.y, 180, 0.5, 0xffa88a);
    }
  }

  private addDrifters(key: string, count: number, vx: number, vy: number, depth: number): void {
    const { width } = this.scene.cameras.main;
    for (let i = 0; i < count; i++) {
      const bird = key === 'bird-up' || key === 'bat-up';
      const image = this.scene.add.image(0, 0, key).setScrollFactor(0).setDepth(depth);
      if (key === 'glint') image.setScale(0.45).setAlpha(0.8);
      this.drifters.push({
        image,
        x: this.rand() * width,
        y: key === 'hollow-mist' ? 300 + this.rand() * 90 : key === 'cloud-shadow' ? 336 + this.rand() * 50 : key === 'butterfly' ? 330 + this.rand() * 60 : bird ? 70 + this.rand() * 130 : 110 + this.rand() * 320,
        vx: vx * (0.6 + this.rand() * 0.8),
        vy: vy * (0.6 + this.rand() * 0.8),
        phase: this.rand() * Math.PI * 2,
      });
    }
  }

  /** Puffs rising from a few far chimneys. */
  private smoke(): void {
    const { width } = this.scene.cameras.main;
    for (let i = 0; i < CONFIG.effects.smokeCount; i++) {
      const x = width * (0.18 + 0.3 * (i % 3));
      const puff = this.scene.add.image(x, 280, 'smoke').setScrollFactor(0).setDepth(-25.5).setAlpha(0);
      this.puffs.push(puff);
      this.scene.tweens.add({
        targets: puff,
        y: { from: 282, to: 190 },
        x: { from: x, to: x + 40 },
        alpha: { from: 0.75, to: 0 },
        scale: { from: 0.35, to: 1.2 },
        duration: 4200,
        delay: (i % 3) * 500 + Math.floor(i / 3) * 1400,
        repeat: -1,
      });
    }
  }

  /** The highest walkable top at or just below these feet. */
  private floorUnder(x: number, feetY: number): number | null {
    const { level } = this;
    let best: number | null = null;
    const movers = (this.scene as LevelScene).movers?.states ?? [];
    const check = (p: { x: number; y: number; w: number }): void => {
      if (x >= p.x && x <= p.x + p.w && p.y >= feetY - 3 && (best === null || p.y < best)) best = p.y;
    };
    for (const list of [level.platforms, level.oneWay] as Platform[][]) for (const p of list) check(p);
    for (const p of level.crumbling ?? []) check(p);
    for (const p of movers) check(p);
    return best;
  }

  private placeShadows(): void {
    const scene = this.scene as LevelScene;
    this.walkers ??= scene.children.list.filter(
      (o): o is Phaser.GameObjects.Image => o.type === 'Image' && (o as Phaser.GameObjects.Image).texture.key.startsWith('char-'),
    );
    const feet: { x: number; y: number; w: number }[] = [];
    if (scene.controller) feet.push({ x: scene.controller.x, y: scene.controller.feetY, w: 36 });
    for (const h of scene.helpers?.states ?? []) feet.push({ x: h.x, y: h.y, w: 38 });
    for (const w of this.walkers) if (w.active && w.visible) feet.push({ x: w.x, y: w.y, w: 36 });
    feet.forEach((f, i) => {
      const shadow = (this.shadows[i] ??= this.scene.add.image(0, 0, 'ground-shadow').setDepth(5));
      const floor = this.floorUnder(f.x, f.y);
      const gap = floor === null ? Infinity : Math.max(0, floor - f.y);
      shadow.setVisible(gap < 140);
      if (floor === null || gap >= 140) return;
      const near = 1 - gap / 180;
      shadow.setPosition(f.x, floor + 2).setDisplaySize(f.w * near, 9 * near).setAlpha(near);
    });
    for (let i = feet.length; i < this.shadows.length; i++) this.shadows[i].setVisible(false);
  }

  private sparkle(dt: number): void {
    if (reducedMotion()) {
      for (const g of this.glints) g.image.setVisible(false); // reduced motion: no glints winking on the coins
      return;
    }
    const coins = (this.scene as LevelScene).coins?.left ?? [];
    const cam = this.scene.cameras.main;
    this.nextGlint -= dt;
    for (const g of this.glints) {
      g.age += dt / 0.55;
      if (g.age < 1) {
        const k = Math.sin(g.age * Math.PI);
        g.image.setScale(k).setAlpha(k).setAngle(g.age * 60);
        continue;
      }
      g.image.setVisible(false);
      if (this.nextGlint > 0) continue;
      const seen = coins.filter((c) => c.x > cam.scrollX && c.x < cam.scrollX + cam.width);
      if (seen.length === 0) continue;
      const coin = seen[Math.floor(this.rand() * seen.length)];
      this.nextGlint = 0.22;
      g.age = 0;
      g.image.setPosition(coin.x + (this.rand() - 0.5) * 18, coin.y + (this.rand() - 0.5) * 18).setScale(0).setVisible(true);
    }
  }

  update(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += dt;
    const cam = this.scene.cameras.main;
    // With reduced motion on, nothing crosses the view: what flies or falls is put away, and what
    // hangs in the air stays where it is (the motes go on twinkling).
    const still = reducedMotion();
    for (const puff of this.puffs) puff.setVisible(!still);
    for (const d of this.drifters) {
      const key = d.image.texture.key;
      const hangs = STILL_AIR.has(key);
      d.image.setVisible(!still || hangs);
      if (still && !hangs) continue;
      if (!still) {
        d.x += d.vx * dt;
        d.y += d.vy * dt + Math.sin(this.clock * 1.7 + d.phase) * 8 * dt;
      }
      const margin = key === 'cloud-shadow' || key === 'wisp' || key === 'hollow-mist' ? 300 : 30;
      const span = cam.width + margin * 2;
      const screenX = ((((d.x - (still ? 0 : cam.scrollX * 0.3)) % span) + span) % span) - margin;
      if (d.y > 440) d.y = 100;
      if (d.y < 60) d.y = 420;
      d.image.setPosition(screenX, d.y);
      if (this.falls && !still) {
        const tall = cam.height + 120;
        const y = d.y - cam.scrollY * CONFIG.themes.skyWispDrift;
        d.image.y = (((y % tall) + tall) % tall) - 60;
      }
      if (d.image.texture.key.startsWith('bird')) {
        d.image.setTexture(Math.sin(this.clock * 7 + d.phase) > 0 ? 'bird-up' : 'bird-down');
      } else if (key.startsWith('bat-')) {
        d.image.setTexture(Math.sin(this.clock * 9 + d.phase) > 0 ? 'bat-up' : 'bat-down');
      } else if (key === 'hollow-mist') {
        d.image.setAlpha(0.5);
      } else if (key.startsWith('breeze-bit')) {
        d.image.setAngle(Math.sin(this.clock * 1.6 + d.phase) * 70);
      } else if (key === 'cloud-shadow' || key === 'seed') {
        if (key === 'seed') d.image.setAngle(Math.sin(this.clock + d.phase) * 20);
      } else if (key === 'butterfly') {
        d.image.scaleX = 0.25 + Math.abs(Math.sin(this.clock * 9 + d.phase)) * 0.75;
        d.y += Math.cos(this.clock * 1.3 + d.phase) * 14 * dt;
      } else if (key === 'wisp') {
        d.image.setAlpha(0.62);
      } else if (key === 'petal' || key === 'felt-bit') {
        d.image.setAngle(Math.sin(this.clock * 1.4 + d.phase) * 60);
      } else if (key === 'leaf') {
        d.image.setAngle(Math.sin(this.clock * 2 + d.phase) * 45);
      } else {
        d.image.setAlpha(0.45 + 0.45 * Math.sin(this.clock * 2.2 + d.phase));
      }
    }
    this.hawk?.setVisible(!still);
    if (this.hawk && !still) {
      const turn = this.clock * 0.34;
      this.hawk
        .setPosition(cam.width * 0.44 + Math.cos(turn) * 150, 128 + Math.sin(turn) * 34)
        .setTexture(this.clock % 5 < 1.1 && Math.sin(this.clock * 8) < 0 ? 'bird-down' : 'bird-up')
        .setAngle(Math.sin(turn) * 12);
    }
    this.placeShadows();
    this.sparkle(dt);
  }
}
