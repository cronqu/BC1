/**
 * Light and life around the play layer: scattered plants, soft glows, ground shadows,
 * coin sparkles, drifting particles, a dim foreground fringe and a gentle vignette.
 * Everything is a small picture that is moved about; nothing is redrawn each frame.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData, Platform } from '../../levels/types';
import { canvasTexture, css, ellipse, random } from '../art/canvas';
import { SCATTER, scatterTexture } from '../art/decorArt';
import { mix, PALETTES, type ThemeId } from '../art/style';
import type { LevelScene } from '../scenes/LevelScene';

const FRINGE_H = 36;

interface Drifter {
  image: Phaser.GameObjects.Image;
  x: number; // screen position
  y: number;
  vx: number;
  vy: number;
  phase: number;
}

function fringeTexture(scene: Phaser.Scene, theme: ThemeId): string {
  const p = PALETTES[theme];
  const dark = mix(p.close, 0x151638, 0.35);
  return canvasTexture(scene, `fringe-${theme}`, 1024, FRINGE_H, (c) => {
    const rand = random(theme.length * 77);
    for (const at of [50, 340, 610, 900]) {
      if (theme === 'ice') {
        // Soft snow drifts in blue shadow.
        ellipse(c, at, FRINGE_H + 8, 58 + rand() * 30, 26, css(mix(0x8fb8e0, dark, 0.45)));
        ellipse(c, at + 44, FRINGE_H + 8, 34, 20, css(mix(0x8fb8e0, dark, 0.6)));
        ellipse(c, at - 10, FRINGE_H - 13, 26, 3, css(0xd4ebff, 0.6));
      } else {
        // Rounded leaves, never anything pointed that could look like a spike.
        for (let i = 0; i < 13; i++) {
          const x = at - 48 + i * 8;
          const tall = 8 + rand() * 14 + Math.sin((i / 12) * Math.PI) * 8;
          c.save();
          c.translate(x, FRINGE_H);
          c.rotate((i - 6) * 0.11);
          ellipse(c, 0, -tall * 0.55, 6, tall * 0.6, css(mix(dark, p.foliage, i % 3 ? 0.1 : 0.3)));
          c.restore();
        }
      }
    }
  });
}

export class Atmosphere {
  private shadows: Phaser.GameObjects.Image[] = [];
  private walkers: Phaser.GameObjects.Image[] | null = null;
  private glints: { image: Phaser.GameObjects.Image; age: number }[] = [];
  private drifters: Drifter[] = [];
  private fringe: Phaser.GameObjects.TileSprite | null = null;
  private clock = 0;
  private nextGlint = 0;
  private rand = random(4242);

  constructor(
    private scene: Phaser.Scene,
    private level: LevelData,
  ) {
    const theme = level.theme;
    const E = CONFIG.effects;
    this.scatter();
    this.lights();
    // A dim fringe along the very bottom. Tall levels would have it pass over ledges, so only flat ones.
    if (level.height <= CONFIG.view.height) {
      this.fringe = scene.add
        .tileSprite(-4, CONFIG.view.height - FRINGE_H, scene.scale.width + 8, FRINGE_H, fringeTexture(scene, theme))
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(22)
        .setAlpha(0.92);
    }
    for (let i = 0; i < E.sparkleCount; i++) {
      this.glints.push({ image: scene.add.image(0, 0, 'glint').setDepth(11).setVisible(false), age: 1 });
    }
    if (theme === 'meadow') this.addDrifters('leaf', E.leafCount, -16, 18, -8);
    if (theme === 'meadow') this.addDrifters('mote', E.moteCount, 6, -5, -8);
    if (theme === 'town') this.addDrifters('bird-up', E.birdCount, 34, 0, -24);
    if (theme === 'town') this.smoke();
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
          .image(x, g.y + 2, scatterTexture(scene, level.theme, variant))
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

  private lights(): void {
    const { level } = this;
    const warm = PALETTES[level.theme].warm;
    for (const d of level.decor ?? []) {
      const s = d.scale ?? 1;
      if (d.kind === 'lampPost') {
        this.glowAt(d.x, d.y - 105 * s, 110 * s, warm, 0.45, -5.5);
        this.scene.add.image(d.x, d.y, 'soft-glow').setDisplaySize(90 * s, 18).setTint(warm).setAlpha(0.45).setDepth(2);
      }
    }
    for (const house of level.houses ?? []) {
      this.glowAt(house.x + house.w * 0.22 + 22, house.y - house.h + 49, 130, warm, 0.35, -4.5);
    }
    if (level.flag) this.glowAt(level.flag.x + 20, level.flag.y - 98, 110, 0xffc0dc, 0.3, -5.5);
  }

  private addDrifters(key: string, count: number, vx: number, vy: number, depth: number): void {
    const { width } = this.scene.scale;
    for (let i = 0; i < count; i++) {
      const bird = key === 'bird-up';
      const image = this.scene.add.image(0, 0, key).setScrollFactor(0).setDepth(depth);
      if (key === 'glint') image.setScale(0.45).setAlpha(0.8);
      this.drifters.push({
        image,
        x: this.rand() * width,
        y: bird ? 70 + this.rand() * 130 : 110 + this.rand() * 320,
        vx: vx * (0.6 + this.rand() * 0.8),
        vy: vy * (0.6 + this.rand() * 0.8),
        phase: this.rand() * Math.PI * 2,
      });
    }
  }

  /** Puffs rising from a few far chimneys. */
  private smoke(): void {
    const { width } = this.scene.scale;
    for (let i = 0; i < CONFIG.effects.smokeCount; i++) {
      const x = width * (0.18 + 0.3 * (i % 3));
      const puff = this.scene.add.image(x, 280, 'smoke').setScrollFactor(0).setDepth(-25.5).setAlpha(0);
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
    if (this.fringe) {
      if (this.fringe.width !== cam.width + 8) this.fringe.width = cam.width + 8;
      this.fringe.tilePositionX = cam.scrollX * CONFIG.camera.fringeParallax;
    }
    for (const d of this.drifters) {
      d.x += d.vx * dt;
      d.y += d.vy * dt + Math.sin(this.clock * 1.7 + d.phase) * 8 * dt;
      const span = cam.width + 60;
      const screenX = ((((d.x - cam.scrollX * 0.3) % span) + span) % span) - 30;
      if (d.y > 440) d.y = 100;
      if (d.y < 60) d.y = 420;
      d.image.setPosition(screenX, d.y);
      if (d.image.texture.key.startsWith('bird')) {
        d.image.setTexture(Math.sin(this.clock * 7 + d.phase) > 0 ? 'bird-up' : 'bird-down');
      } else if (d.image.texture.key === 'leaf') {
        d.image.setAngle(Math.sin(this.clock * 2 + d.phase) * 45);
      } else {
        d.image.setAlpha(0.45 + 0.45 * Math.sin(this.clock * 2.2 + d.phase));
      }
    }
    this.placeShadows();
    this.sparkle(dt);
  }
}
