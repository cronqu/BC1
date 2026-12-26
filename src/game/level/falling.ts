/**
 * The Falling world's drops. While the hero is in one, the view scrolls down it, and a soft band of cloud
 * along the top edge pushes down a hero who waits too long. The level applies what `update` reports.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { DropData, LevelData } from '../../levels/types';
import { cloudEdge, gliderView, gustPuff } from '../art/fallingFx';
import { audio } from '../audio';
import { session } from '../session';
import { dropEntered, dropHolding, endScroll, headRoom, nextScroll, scrollSpeed, startScroll, stillInView } from './fallingPlan';

/** Switches for the development hooks. */
export const fallTuning = {
  topEdgeCostsLife: CONFIG.falling.topEdgeCostsLife as boolean,
  forceReducedMotion: false,
};

/**
 * TODO(phase 7): return the reduced motion setting here once there is one.
 * Until then it is off, unless a test forces it.
 */
export function reducedMotion(): boolean {
  return fallTuning.forceReducedMotion;
}

interface Who {
  x: number;
  feetY: number;
  vy: number;
  onGround: boolean;
  gliding: boolean;
}

export class Falling {
  private active: DropData | null = null;
  private done = new Set<string>();
  private scroll = 0;
  private gliding = false;
  private glideSoundMs = 0;
  private warnSoundMs = 0;
  private fallingMs = 0;
  private clockMs = 0;
  private readonly glider: ReturnType<typeof gliderView> | null;
  private readonly edge: ReturnType<typeof cloudEdge> | null;

  constructor(
    private scene: Phaser.Scene,
    private level: LevelData,
  ) {
    this.glider = level.glide ? gliderView(scene) : null;
    this.edge = level.drops?.length ? cloudEdge(scene) : null;
  }

  /** The big leaf power-up slows the glide, and the view with it. */
  private get leafScale(): number {
    return session.hasPowerUp('bigLeaf') ? CONFIG.powerUps.bigLeafGlide : 1;
  }

  get drop(): DropData | null {
    return this.active;
  }

  /** The view's top while a drop is scrolling, or null when the normal camera is in charge. */
  get scrollY(): number | null {
    return this.active ? this.scroll : null;
  }

  private get viewH(): number {
    return this.scene.cameras.main.height;
  }

  private get end(): number {
    return this.active ? endScroll(this.active, this.viewH, this.level.height) : 0;
  }

  /** True while the view is still on its way down. */
  get scrolling(): boolean {
    return this.active !== null && this.scroll < this.end - 0.5;
  }

  /** Where the view's left side wants to be: framing the shaft, and never losing the hero off a side. */
  cameraX(heroX: number): number {
    const cam = this.scene.cameras.main;
    const drop = this.active!;
    const margin = CONFIG.falling.bottomMargin;
    const framed = Math.min(Math.max(drop.x + drop.w / 2 - cam.width / 2, heroX - (cam.width - margin)), heroX - margin);
    return Math.min(Math.max(framed, 0), Math.max(0, this.level.width - cam.width));
  }

  /** Once per physics step, after the hero has moved. `caught` means the top edge reached them. */
  update(dt: number, who: Who): { caught: boolean } {
    const F = CONFIG.falling;
    const ms = dt * 1000;
    this.glideSoundMs = Math.max(0, this.glideSoundMs - ms);
    this.warnSoundMs = Math.max(0, this.warnSoundMs - ms);
    if (who.gliding && !this.gliding && this.glideSoundMs <= 0) {
      audio.sfx('glide');
      this.glideSoundMs = F.glideSoundMs;
    }
    this.gliding = who.gliding;
    this.fallingMs = !who.onGround && who.vy > 0 ? this.fallingMs + ms : 0;

    const drops = this.level.drops ?? [];
    // Back above a drop, it can be fallen into afresh.
    for (const d of drops) if (who.feetY <= d.y) this.done.delete(d.id);
    // Standing on a landing ledge finishes the drop.
    if (who.onGround) {
      for (const d of drops) if (who.x >= d.x && who.x <= d.x + d.w && who.feetY >= d.y + d.h - 3 && who.feetY <= d.y + d.h + 3) this.done.add(d.id);
    }
    const a = this.active;
    if (a && who.onGround) {
      const out = who.x < a.x || who.x > a.x + a.w;
      if (this.done.has(a.id) || who.feetY <= a.y + 2 || out) this.active = null;
    }
    if (!this.active) {
      const entered = dropEntered(drops, who.x, who.feetY, this.done);
      if (!entered) return { caught: false };
      this.active = entered;
      this.scroll = startScroll(this.scene.cameras.main.scrollY, who.feetY, this.viewH, this.level.height);
    }
    this.scroll = nextScroll({
      scroll: this.scroll,
      dt,
      speed: scrollSpeed(this.active!, reducedMotion()) * this.leafScale,
      end: this.end,
      feetY: who.feetY,
      viewH: this.viewH,
      levelH: this.level.height,
    });
    if (!this.scrolling) return { caught: false };
    const room = headRoom(who.feetY, this.scroll);
    if (room < F.topEdgeWarnPx && this.warnSoundMs <= 0) {
      audio.sfx('edgeWarn');
      this.warnSoundMs = F.warnSoundMs;
    }
    return { caught: room <= 0 };
  }

  /** The puff of wind, to see and hear. */
  gust(x: number, feetY: number): void {
    audio.sfx('edgePush');
    gustPuff(this.scene, x, feetY - CONFIG.player.height);
  }

  /** Whether to teach gliding now: near the first drop's edge, or after falling for a moment. */
  wantsHint(x: number, feetY: number): boolean {
    if (!this.level.glide) return false;
    if (this.fallingMs >= CONFIG.falling.hintFallMs) return true;
    const near = CONFIG.falling.hintNearPx;
    return (this.level.drops ?? []).some((d) => x > d.x - near && x < d.x + d.w + near && Math.abs(feetY - d.y) < 40);
  }

  /** A spot inside a shaft is not saved: a loaded game starts from solid ledges only. */
  holds(x: number, y: number): boolean {
    return dropHolding(this.level.drops ?? [], x, y) !== null;
  }

  /**
   * Where to come back after a lost life. Inside a drop: the last safe ground while it is still in view,
   * otherwise the ledge at the top, with the drop starting again (`restarted`).
   */
  respawnAt(safe: { x: number; y: number }): { x: number; y: number; restarted: DropData | null } {
    this.gliding = false;
    const a = this.active;
    if (!a || stillInView(a, safe, this.scroll, this.viewH)) return { ...safe, restarted: null };
    this.cancel();
    return { ...a.restart, restarted: a };
  }

  /** Forgets the drop in progress (a restart, a teleport). */
  cancel(): void {
    this.active = null;
    this.done.clear();
    this.fallingMs = 0;
  }

  /** The glider and the cloud edge. `hero` is null while nothing should show above the hero. */
  animate(dt: number, hero: { x: number; feetY: number; vx: number; gliding: boolean } | null): void {
    this.clockMs += dt;
    const size = session.hasPowerUp('bigLeaf') ? CONFIG.powerUps.bigLeafSize : 1;
    this.glider?.update(hero?.gliding ?? false, hero?.x ?? 0, hero?.feetY ?? 0, hero?.vx ?? 0, dt, size);
    if (!this.edge) return;
    const cam = this.scene.cameras.main;
    const near = hero && this.scrolling ? 1 - headRoom(hero.feetY, this.scroll) / CONFIG.falling.topEdgeWarnPx : 0;
    this.edge.update(this.scrolling, Math.min(1, Math.max(0, near)), cam.width, this.clockMs, dt);
  }

  /** For the development test hooks. */
  get state() {
    return {
      drop: this.active?.id ?? null,
      scrolling: this.scrolling,
      scrollY: this.scroll,
      end: this.end,
      speed: this.active ? scrollSpeed(this.active, reducedMotion()) * this.leafScale : 0,
      topEdge: this.active ? this.scroll + CONFIG.falling.topEdgePx : null,
      done: [...this.done],
      costsLife: fallTuning.topEdgeCostsLife,
      reducedMotion: reducedMotion(),
      cloud: this.edge?.alpha ?? 0,
      glider: this.glider?.visible ?? false,
    };
  }
}
