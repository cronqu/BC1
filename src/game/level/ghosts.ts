/**
 * The Scary world's ghosts: silly sheets that drift a short way, fade out, then shimmer and giggle before
 * turning solid. Only a solid ghost can bump, which costs coins like any bump. In a lit lantern's light a
 * ghost stays faded and looks sheepish. The round itself is worked out in ghostPlan.ts.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { GhostData, Rect } from '../../levels/types';
import { GHOST_SIZE, ghostTexture, shimmerTexture, type GhostPose } from '../art/scaryFx';
import { audio } from '../audio';
import { overlaps, type LevelContext } from './context';
import { calm, DARK_DEPTH } from './dark';
import type { Light } from './darkPlan';
import { ghostBox, lanternHolds, pathPoint, startClock, stepClock, type GhostClock, type GhostPhase } from './ghostPlan';
import { eased } from '../../rules/easyMode';
import { session } from '../session';

interface Ghost {
  data: GhostData;
  variant: number;
  clock: GhostClock;
  travelled: number;
  image: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  twinkles: Phaser.GameObjects.Image[];
}

const TWINKLES = 4;

export class Ghosts {
  private list: Ghost[];
  private readonly scene: Phaser.Scene;
  private clockMs = 0;

  constructor(ctx: LevelContext) {
    const { scene, level } = ctx;
    this.scene = scene;
    const depth = level.dark ? DARK_DEPTH + 0.5 : 16; // a ghost glows: the dark does not dim it
    this.list = (level.ghosts ?? []).map((data, i) => {
      const variant = data.variant ?? i % 3;
      const halo = scene.add
        .image(data.x, data.y, 'soft-glow')
        .setDisplaySize(100, 108)
        .setTint(0x8fe8e0)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(depth - 0.05)
        .setVisible(false);
      const image = scene.add.image(data.x, data.y, ghostTexture(scene, variant, 'float')).setOrigin(0.5, 1).setDepth(depth);
      const twinkles = Array.from({ length: TWINKLES }, () =>
        scene.add.image(data.x, data.y, shimmerTexture(scene)).setDepth(depth + 0.05).setVisible(false),
      );
      return { data, variant, clock: startClock(data), travelled: 0, image, halo, twinkles };
    });
    this.animate(0, false);
  }

  private at(g: Ghost): { x: number; y: number; facing: 1 | -1 } {
    return pathPoint(g.data, g.travelled);
  }

  private inView(x: number): boolean {
    const cam = this.scene.cameras.main;
    const margin = CONFIG.ghosts.soundMarginPx;
    return x > cam.scrollX - margin && x < cam.scrollX + cam.width + margin;
  }

  /**
   * One physics step. `live` is false during the fly-over: the ghosts drift about, but their rounds wait,
   * so every tell is one the player can use.
   */
  update(dt: number, lanterns: readonly Light[], live: boolean): void {
    for (const g of this.list) {
      // It holds still while it shimmers, so it is clear where it will be.
      if (g.clock.phase !== 'tell') g.travelled += CONFIG.ghosts.speed * dt;
      if (!live) continue;
      const at = this.at(g);
      const before = g.clock.phase;
      g.clock = stepClock(g.clock, dt * 1000, g.data, lanternHolds(at.x, at.y, lanterns), this.tellMs);
      if (g.clock.phase === 'tell' && before !== 'tell' && this.inView(at.x)) audio.sfx('ghostTell');
    }
  }

  /** Maya mode: takes away every ghost touching `area`, faded ones too, for this visit. Returns where each was. */
  pop(area: Rect): { x: number; y: number }[] {
    const gone: { x: number; y: number }[] = [];
    this.list = this.list.filter((g) => {
      const at = this.at(g);
      const box = ghostBox(at.x, at.y);
      if (!overlaps(area, box)) return true;
      gone.push({ x: at.x, y: box.y + box.h / 2 });
      for (const part of [g.image, g.halo, ...g.twinkles]) part.destroy();
      return false;
    });
    return gone;
  }

  /** Where a ghost can bump now: the solid ones only. */
  dangers(): Rect[] {
    return this.list
      .filter((g) => g.clock.phase === 'solid')
      .map((g) => {
        const at = this.at(g);
        return ghostBox(at.x, at.y);
      });
  }

  /** The warning before a ghost turns solid: longer in Easy mode. */
  private get tellMs(): number {
    return eased(CONFIG.ghosts.tellMs, CONFIG.ghosts.easyTellMultiplier, session.state.easyMode);
  }

  /** How much of its time in a phase is over, 0 to 1. */
  private progress(g: Ghost): number {
    const G = CONFIG.ghosts;
    const total = g.clock.phase === 'tell' ? this.tellMs : g.clock.phase === 'fading' ? G.fadeMs : 0;
    return total ? Phaser.Math.Clamp(1 - g.clock.leftMs / total, 0, 1) : 0;
  }

  /** Once a frame: the look of each ghost. `showing` is true in the fly-over, where they are easy to see. */
  animate(ms: number, showing: boolean): void {
    const G = CONFIG.ghosts;
    this.clockMs += ms;
    this.list.forEach((g, i) => {
      const at = this.at(g);
      const phase = g.clock.phase;
      const t = this.clockMs + i * 700;
      const k = this.progress(g);
      const pose: GhostPose = phase === 'solid' ? 'tongue' : phase === 'held' ? 'shy' : 'float';
      let alpha: number = G.fadedAlpha;
      if (phase === 'solid') alpha = 1;
      else if (phase === 'held') alpha = G.fadedAlpha + 0.36; // clear enough to see its sheepish face
      else if (phase === 'fading') alpha = 1 - (1 - G.fadedAlpha) * k;
      else if (phase === 'tell') alpha = 0.35 + 0.4 * k + calm(0.18 * Math.sin(t / 70));
      if (showing) alpha = Math.max(alpha, 0.75);
      const bob = calm(Math.sin((t / G.bobMs) * Math.PI * 2) * G.bobPx);
      const sway = calm(Math.sin((t / G.bobMs) * Math.PI) * G.swayDeg);
      // A sheepish ghost droops.
      const squash = phase === 'held' ? 0.92 : phase === 'solid' ? 1.05 : 1;
      const feet = at.y - G.lift + 2 + bob;
      g.image
        .setTexture(ghostTexture(this.scene, g.variant, pose))
        .setPosition(at.x, feet)
        .setFlipX(at.facing > 0)
        .setAngle(sway)
        .setScale(1, squash)
        .setAlpha(alpha);
      const glow = phase === 'solid' ? 0.34 : phase === 'tell' ? 0.24 * k : phase === 'fading' ? 0.3 * (1 - k) : 0;
      const middle = feet - GHOST_SIZE.h * 0.45;
      g.halo.setPosition(at.x, middle).setAlpha(glow).setVisible(glow > 0);
      g.twinkles.forEach((s, n) => {
        s.setVisible(phase === 'tell');
        if (phase !== 'tell') return;
        const turn = (n / TWINKLES) * Math.PI * 2 + calm(t / 420);
        const reach = 38 - 10 * k; // closing in as the ghost arrives
        s.setPosition(at.x + Math.cos(turn) * reach, middle + Math.sin(turn) * reach)
          .setScale(0.6 + 0.4 * k)
          .setAlpha(0.75 + calm(0.25 * Math.sin(t / 90 + n * 2)));
      });
    });
  }

  /** The ghosts that light the dark around them, and how strongly. */
  get glows(): { x: number; y: number; strength: number }[] {
    const G = CONFIG.ghosts;
    return this.list.flatMap((g) => {
      const phase = g.clock.phase;
      const k = this.progress(g);
      const strength = phase === 'solid' ? 0.95 : phase === 'tell' ? 0.35 + 0.5 * k : phase === 'fading' ? 0.9 * (1 - k) : 0;
      const at = this.at(g);
      return strength > 0 ? [{ x: at.x, y: at.y - G.lift - G.height / 2, strength }] : [];
    });
  }

  /** For the development test hooks. */
  get states(): { id: string; x: number; y: number; phase: GhostPhase; msLeft: number; held: boolean }[] {
    return this.list.map((g) => {
      const at = this.at(g);
      return { id: g.data.id, x: at.x, y: at.y, phase: g.clock.phase, msLeft: g.clock.leftMs, held: g.clock.phase === 'held' };
    });
  }
}
