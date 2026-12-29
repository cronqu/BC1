/**
 * Sandstorms: rest, a clear warning, then a steady sideways push.
 * The cycle only runs in live play, so every push comes after a whole warning the player could see.
 * Standing close behind a block on the windy side keeps the player still.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData, StormData } from '../../levels/types';
import { dustStreakTexture, windsock } from '../art/desertFx';
import { audio } from '../audio';
import { reducedMotion } from '../motion';
import { EVENTS } from '../shared';
import type { LevelContext } from './context';
import { eased } from '../../rules/easyMode';
import { session } from '../session';

export type StormPhase = 'idle' | 'warn' | 'on';

interface Storm {
  data: StormData;
  top: number;
  height: number;
  idle: number;
  /** The warning without Easy mode, and as it is now. */
  baseWarn: number;
  warn: number;
  active: number;
  timeMs: number; // below zero during the extra first rest
  phase: StormPhase;
  gustMs: number;
  flags: ReturnType<typeof windsock>[];
}

interface Who {
  x: number;
  feetY: number;
  onGround: boolean;
  onLadder: boolean;
}

/** The ground a flag stands on: the lowest platform top under it, or else the bottom of the level. */
function groundAt(level: LevelData, x: number): number {
  const tops = level.platforms.filter((p) => x >= p.x && x <= p.x + p.w).map((p) => p.y);
  return tops.length ? Math.max(...tops) : level.height - 120;
}

export class Sandstorms {
  private list: Storm[];
  private streaks: Phaser.GameObjects.Image[] = [];
  private level: LevelData;
  private scene: Phaser.Scene;
  private animMs = 0;
  /** For the test hooks: the push and the shelter at the last step. */
  push = 0;
  sheltered = false;

  constructor(ctx: LevelContext) {
    const S = CONFIG.desert.storm;
    const { scene, level } = ctx;
    this.scene = scene;
    this.level = level;
    this.list = (level.storms ?? []).map((data) => {
      const top = data.y ?? 0;
      const height = data.h ?? level.height - top;
      const flags = [data.x, data.x + data.w].map((x) =>
        windsock(scene, x, data.h === undefined ? groundAt(level, x) : top + height, data.direction),
      );
      return {
        data,
        top,
        height,
        idle: data.idleMs ?? S.idleMs,
        baseWarn: (data.warnMs ?? S.warnMs) * S.warnMultiplier,
        warn: eased((data.warnMs ?? S.warnMs) * S.warnMultiplier, S.easyWarnMultiplier, session.state.easyMode),
        active: data.activeMs ?? S.activeMs,
        timeMs: -(data.offsetMs ?? 0),
        phase: 'idle',
        gustMs: 0,
        flags,
      };
    });
    if (!this.list.length) return;
    const key = dustStreakTexture(scene);
    for (let i = 0; i < S.streaks; i++) {
      this.streaks.push(scene.add.image(0, 0, key).setDepth(-4.5).setVisible(false));
    }
  }

  get states(): { id: string; phase: StormPhase; msLeft: number; x: number; w: number; direction: number }[] {
    return this.list.map((s) => {
      const at = this.at(s);
      const end = at < s.idle ? s.idle : at < s.idle + s.warn ? s.idle + s.warn : s.idle + s.warn + s.active;
      return { id: s.data.id, phase: s.phase, msLeft: end - at, x: s.data.x, w: s.data.w, direction: s.data.direction };
    });
  }

  private at(s: Storm): number {
    return s.timeMs < 0 ? s.timeMs : s.timeMs % (s.idle + s.warn + s.active);
  }

  private inView(s: Storm): boolean {
    const view = this.scene.cameras.main;
    return (
      s.data.x < view.scrollX + view.width && s.data.x + s.data.w > view.scrollX &&
      s.top < view.scrollY + view.height && s.top + s.height > view.scrollY
    );
  }

  /** Moves the cycles on. Call only while the player can act: the warning must be time they can use. */
  advance(dt: number): void {
    const S = CONFIG.desert.storm;
    for (const s of this.list) {
      this.followEasyMode(s);
      const before = s.phase;
      s.timeMs += dt * 1000;
      const at = this.at(s);
      s.phase = at < s.idle ? 'idle' : at < s.idle + s.warn ? 'warn' : 'on';
      if (!this.inView(s)) continue;
      if (s.phase !== 'idle') this.scene.game.events.emit(EVENTS.hint, 'storm'); // the HUD shows it once
      if (s.phase === 'warn' && before !== 'warn') audio.sfx('stormWarn');
      s.gustMs -= dt * 1000;
      if (s.phase === 'on' && (before !== 'on' || s.gustMs <= 0)) {
        s.gustMs = S.gustEveryMs;
        audio.sfx('stormBlow');
      }
    }
  }

  /** As for the traps: after a switch, a storm that was warning or blowing rests and then warns afresh. */
  private followEasyMode(s: Storm): void {
    const warn = eased(s.baseWarn, CONFIG.desert.storm.easyWarnMultiplier, session.state.easyMode);
    if (warn === s.warn) return;
    const at = this.at(s);
    if (at >= 0) s.timeMs = at < s.idle ? at : 0;
    s.warn = warn;
    s.phase = 'idle';
  }

  /** Flags and dust. Keeps going while the player is held still. */
  animate(dt: number): void {
    this.animMs += dt * 1000;
    for (const s of this.list) for (const flag of s.flags) flag.update(s.phase, this.animMs);

    const view = this.scene.cameras.main;
    const blowing = this.list.filter((s) => s.phase !== 'idle' && this.inView(s));
    // With reduced motion on there is less dust and it drifts gently. The push itself is the same.
    const gentle = reducedMotion() ? CONFIG.desert.storm.calmDust : null;
    this.streaks.forEach((streak, i) => {
      const s = blowing[i % Math.max(1, blowing.length)];
      // A warning sends only a few thin streaks drifting; the storm sends them all, fast.
      const on = s?.phase === 'on';
      const every = gentle ? (on ? gentle.everyOn : gentle.everyWarn) : on ? 1 : 3;
      if (!s || i % every !== 0) {
        streak.setVisible(false);
        return;
      }
      const left = Math.max(s.data.x, view.scrollX);
      const right = Math.min(s.data.x + s.data.w, view.scrollX + view.width);
      const bottom = Math.min(s.top + s.height, view.scrollY + view.height, this.floorOf(s));
      // The dust hugs the ground, where the player is.
      const top = Math.max(s.top, view.scrollY, bottom - 260);
      const span = Math.max(1, right - left);
      const pace = gentle ? (on ? gentle.speedOn : gentle.speedWarn) : on ? 520 : 130;
      const travelled = (this.animMs / 1000) * pace * (0.75 + (i % 5) * 0.12) + i * 137;
      const along = travelled % span;
      streak
        .setPosition(s.data.direction > 0 ? left + along : right - along, top + ((i * 0.618) % 1) * (bottom - top - 12))
        .setScale((on ? 1.2 : 0.8) * (0.7 + (i % 4) * 0.2), on ? 1.6 : 1)
        .setAlpha((on ? 1 : 0.85) * (gentle?.alpha ?? 1) * Math.min(1, along / 40, (span - along) / 40))
        .setVisible(true);
    });
  }

  private floorOf(s: Storm): number {
    return s.data.h === undefined ? groundAt(this.level, s.data.x) : s.top + s.height;
  }

  /** A solid block close by on the windy side, at least as tall as the player. */
  private isSheltered(who: Who, direction: number): boolean {
    const half = CONFIG.player.width / 2;
    const reach = CONFIG.desert.storm.shelterPx;
    return this.level.platforms.some((p) => {
      const gap = direction > 0 ? who.x - half - (p.x + p.w) : p.x - (who.x + half);
      return gap >= -2 && gap <= reach && p.y <= who.feetY - CONFIG.player.height + 2 && p.y + p.h >= who.feetY - 4;
    });
  }

  /** The sideways push on the player now, in pixels per second. `safe` covers protection and freezes. */
  pushOn(who: Who, safe: boolean): number {
    const S = CONFIG.desert.storm;
    this.push = 0;
    this.sheltered = false;
    for (const s of this.list) {
      const { x, w, direction, strength = 1 } = s.data;
      if (who.x < x || who.x > x + w || who.feetY <= s.top || who.feetY > s.top + s.height + 1) continue;
      if (this.isSheltered(who, direction)) {
        this.sheltered = true;
        continue;
      }
      if (s.phase !== 'on' || safe || who.onLadder) continue;
      const ramp = Math.min(1, (this.at(s) - s.idle - s.warn) / S.rampMs);
      this.push += direction * (who.onGround ? S.groundPush : S.airPush) * strength * ramp;
    }
    return this.push;
  }
}
