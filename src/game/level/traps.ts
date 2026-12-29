/** Traps on a cycle: rest, a visible warning, then on. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { Rect, TrapData } from '../../levels/types';
import { burstTexture, burstVentTexture, icicleTexture } from '../art/levelArt';
import { edge, PALETTES, STYLE } from '../art/style';
import { FONT } from '../shared';
import type { LevelContext } from './context';
import { eased } from '../../rules/easyMode';
import { session } from '../session';
import { reducedMotion } from '../motion';

export type TrapPhase = 'idle' | 'warn' | 'on';

interface Trap {
  data: TrapData;
  timeMs: number;
  idle: number;
  active: number;
  phase: TrapPhase;
  image: Phaser.GameObjects.Image;
  alarm: Phaser.GameObjects.Text;
}

export class Traps {
  private list: Trap[] = [];
  private warnMs: number;

  constructor(ctx: LevelContext) {
    const T = CONFIG.trap;
    const { scene, level } = ctx;
    this.warnMs = eased(T.warnMs, T.easyWarnMultiplier, session.state.easyMode);
    for (const data of level.traps ?? []) {
      let image: Phaser.GameObjects.Image;
      let alarmY: number;
      if (data.kind === 'icicle') {
        // A snowy ledge for the icicle to hang from.
        const p = PALETTES[level.theme];
        const ledge = scene.add.graphics().setDepth(7);
        ledge.fillStyle(p.stone).fillRoundedRect(data.x - 30, data.y - 18, 60, 20, 8);
        ledge.fillStyle(0xffffff).fillRoundedRect(data.x - 30, data.y - 18, 60, 8, 4);
        ledge.fillStyle(0x8fb8ea).fillRoundedRect(data.x - 30, data.y - 12, 60, 4, 2);
        ledge.lineStyle(STYLE.outline, edge(p.stone, 0.8)).strokeRoundedRect(data.x - 30, data.y - 18, 60, 20, 8);
        image = scene.add.image(data.x, data.y, icicleTexture(scene, level.theme)).setOrigin(0.5, 0).setDepth(6);
        alarmY = data.y - 34;
      } else {
        scene.add.image(data.x, data.y + 2, burstVentTexture(scene, level.theme)).setOrigin(0.5, 1).setDepth(9);
        image = scene.add.image(data.x, data.y - 8, burstTexture(scene, level.theme)).setOrigin(0.5, 1).setDepth(8);
        image.setVisible(false);
        alarmY = data.y - 40;
      }
      const alarm = scene.add
        .text(data.x, alarmY, '!', {
          fontFamily: FONT,
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#e5484d',
          strokeThickness: 7,
        })
        .setOrigin(0.5)
        .setDepth(16)
        .setVisible(false);
      this.list.push({
        data,
        timeMs: data.offsetMs ?? 0,
        idle: data.idleMs ?? T.idleMs,
        active: data.activeMs ?? T.activeMs,
        phase: 'idle',
        image,
        alarm,
      });
    }
  }

  get states(): { id: string; phase: TrapPhase; x: number; y: number }[] {
    return this.list.map((t) => ({ id: t.data.id, phase: t.phase, x: t.data.x, y: t.data.y }));
  }

  update(dt: number): void {
    const T = CONFIG.trap;
    this.followEasyMode();
    for (const t of this.list) {
      t.timeMs += dt * 1000;
      const at = t.timeMs % (t.idle + this.warnMs + t.active);
      t.phase = at < t.idle ? 'idle' : at < t.idle + this.warnMs ? 'warn' : 'on';
      const flash = Math.floor(t.timeMs / 130) % 2 === 0;
      // Reduced motion: the warning is steady, not flashing or shaking: the "!" stays lit and an icicle hangs tilted.
      const still = reducedMotion();
      t.alarm.setVisible(t.phase === 'warn').setAlpha(flash || still ? 1 : 0.35);
      const { x, y } = t.data;
      if (t.data.kind === 'icicle') {
        const floor = t.data.floorY ?? y;
        if (t.phase === 'idle') {
          // It grows back during the start of the rest.
          t.image.setPosition(x, y).setAngle(0).setAlpha(1).setScale(Math.min(1, 0.3 + at / 500));
        } else if (t.phase === 'warn') {
          t.image.setScale(1).setAngle(still ? T.wobbleDegrees : Math.sin(t.timeMs / 35) * T.wobbleDegrees);
        } else {
          const since = at - t.idle - this.warnMs;
          const k = Math.min(1, since / T.icicleFallMs);
          t.image.setPosition(x, y + (floor - T.icicleHeight - y) * k * k).setAngle(0);
          t.image.setAlpha(k < 1 ? 1 : Math.max(0, 1 - (since - T.icicleFallMs) / 300));
        }
      } else {
        const rise = t.phase === 'on' ? Math.min(1, (at - t.idle - this.warnMs) / 120) : 0.18;
        t.image.setVisible(t.phase === 'on' || (t.phase === 'warn' && (flash || still)));
        t.image.setScale(t.phase === 'on' ? 1 : 0.6, rise);
      }
    }
  }

  /**
   * Easy mode can be switched at any time. A trap that was warning or working then goes back to rest, so
   * that what comes next is a whole warning of the new length.
   */
  private followEasyMode(): void {
    const warnMs = eased(CONFIG.trap.warnMs, CONFIG.trap.easyWarnMultiplier, session.state.easyMode);
    if (warnMs === this.warnMs) return;
    for (const t of this.list) {
      const at = t.timeMs % (t.idle + this.warnMs + t.active);
      t.timeMs = at < t.idle ? at : 0;
    }
    this.warnMs = warnMs;
  }

  /** The areas that hurt right now. */
  dangers(): Rect[] {
    const T = CONFIG.trap;
    const out: Rect[] = [];
    for (const t of this.list) {
      if (t.phase !== 'on') continue;
      if (t.data.kind === 'icicle') {
        // Only while it is falling or just landed.
        if (t.image.alpha > 0.6) out.push({ x: t.image.x - T.icicleWidth / 2, y: t.image.y, w: T.icicleWidth, h: T.icicleHeight });
      } else {
        const h = T.burstHeight * t.image.scaleY;
        out.push({ x: t.data.x - T.burstWidth / 2, y: t.data.y - 8 - h, w: T.burstWidth, h: h + 8 });
      }
    }
    return out;
  }
}
