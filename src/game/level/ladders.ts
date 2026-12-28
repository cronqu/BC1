/**
 * Ladders that move: they slide along a rail, or roll away on a timer. They are not physics bodies. Each step
 * they move, then carry a hero who is on them or standing on their top, as the moving platforms do.
 * The player controller climbs them through the same list as the fixed ones. The rules are in ladderPlan.ts.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { RetractingLadderData, SlidingLadderData } from '../../levels/types';
import {
  drumTexture,
  LADDER_OVER,
  ladderTexture,
  ROLL_H,
  rollTexture,
  ropeTexture,
  slideRailTexture,
  trackTexture,
  trolleyTexture,
  waitTexture,
} from '../art/ladderFx';
import { audio } from '../audio';
import type { Climbable } from '../player/PlayerController';
import type { LevelContext, PlayerRef } from './context';
import { reducedMotion } from '../motion';
import { session } from '../session';
import {
  ledgeUnderFoot,
  rollStart,
  rollStep,
  rollTimes,
  slidePose,
  slideStops,
  type RollState,
  type WhenOccupied,
} from './ladderPlan';

/** Development only: the test hooks can change what an occupied ladder does. */
export const ladderTuning: { whenOccupied: WhenOccupied | null } = { whenOccupied: null };

interface Moving {
  climb: Climbable & { id: string };
  slide?: SlidingLadderData;
  roll?: RetractingLadderData;
  state: RollState; // rolling ladders only
  /** The ladder's picture, hung from its top so it can swing. */
  box: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image;
  extras: {
    trolley?: Phaser.GameObjects.Image;
    rope?: Phaser.GameObjects.Image;
    bundle?: Phaser.GameObjects.Image;
    wait?: Phaser.GameObjects.Image;
  };
  /** Where the pulley's rope starts. */
  hook: number;
}

/** How high above a ladder's top the rail or pulley is. */
const RAIL_UP = 52;

export class Ladders {
  private readonly list: Moving[] = [];
  /** The moving ladder whose top the hero is standing on. */
  private top: Moving | null = null;
  private timeMs = 0;

  constructor(private ctx: LevelContext) {
    for (const s of ctx.level.slidingLadders ?? []) this.addSliding(s);
    for (const r of ctx.level.retractingLadders ?? []) this.addRolling(r);
  }

  /** For the player controller: these objects are changed as the ladders move. */
  get climbables(): Climbable[] {
    return this.list.map((m) => m.climb);
  }

  /** True while the hero stands on the top of a moving ladder. */
  get onTop(): boolean {
    return this.top !== null;
  }

  private build(climb: Moving['climb'], extra: Pick<Moving, 'slide' | 'roll' | 'state'>): Moving {
    const { scene, level } = this.ctx;
    const key = ladderTexture(scene, level.theme, climb.bottomY - climb.topY);
    const image = scene.add.image(0, -LADDER_OVER, key).setOrigin(0.5, 0);
    const box = scene.add.container(climb.x, climb.topY, [image]).setDepth(5);
    const m: Moving = { climb, ...extra, box, image, extras: {}, hook: 0 };
    this.list.push(m);
    return m;
  }

  private addSliding(s: SlidingLadderData): void {
    const { scene, level } = this.ctx;
    const pose = slidePose(s, 0);
    const climb = { id: s.id, x: pose.x, topY: pose.topY, bottomY: pose.bottomY, solidTop: true };
    const m = this.build(climb, { slide: s, state: { phase: 'out', ms: 0 } });
    const [a, b] = slideStops(s);
    const top = Math.min(a.topY, b.topY);
    if (a.x !== b.x) {
      const [left, w] = [Math.min(a.x, b.x) - 30, Math.abs(b.x - a.x) + 60];
      scene.add.image(left, top - RAIL_UP - 13, slideRailTexture(scene, level.theme, w)).setOrigin(0).setDepth(3);
      m.extras.trolley = scene.add.image(climb.x, 0, trolleyTexture(scene, level.theme)).setOrigin(0.5, 0).setDepth(5.2);
    } else {
      const h = Math.max(a.bottomY, b.bottomY) - top + RAIL_UP;
      scene.add.image(climb.x, top - RAIL_UP - 12, trackTexture(scene, level.theme, h + 12)).setOrigin(0.5, 0).setDepth(-2);
    }
    m.hook = top - RAIL_UP;
    m.extras.rope = scene.add.image(climb.x, m.hook, ropeTexture(scene, level.theme)).setOrigin(0.5, 0).setDepth(4.9);
    this.redraw(m);
  }

  private addRolling(r: RetractingLadderData): void {
    const { scene, level } = this.ctx;
    const climb = { id: r.id, x: r.x, topY: r.topY, bottomY: r.bottomY, solidTop: true, away: false };
    const m = this.build(climb, { roll: r, state: rollStart(r) });
    climb.away = m.state.phase === 'away';
    scene.add.image(r.x, r.topY - LADDER_OVER, drumTexture(scene, level.theme)).setDepth(4.9);
    m.extras.bundle = scene.add.image(r.x, r.topY, rollTexture(scene, level.theme)).setDepth(5.3).setVisible(false);
    m.extras.wait = scene.add.image(r.x, r.topY - 84, waitTexture(scene, level.theme)).setDepth(17).setVisible(false);
    this.redraw(m);
  }

  release(): void {
    this.top = null;
  }

  private near(m: Moving, x: number, feetY: number, reach: number): boolean {
    return Math.abs(x - m.climb.x) < reach && feetY > m.climb.topY - reach && feetY < m.climb.bottomY + reach;
  }

  /** Call once per physics step, before the player controller. `carry` is false while the hero cannot ride. */
  update(dt: number, player: PlayerRef, carry: boolean): void {
    const ms = dt * 1000;
    this.timeMs += ms;
    const { body, controller } = player;
    const ledges = [...this.ctx.level.platforms, ...this.ctx.level.oneWay];
    const half = CONFIG.player.width / 2;
    let stillOn: Moving | null = null;
    for (const m of this.list) {
      const { climb } = m;
      const [oldX, oldTop] = [climb.x, climb.topY];
      if (m.slide) {
        const pose = slidePose(m.slide, this.timeMs);
        [climb.x, climb.topY, climb.bottomY] = [pose.x, pose.topY, pose.bottomY];
      } else if (m.roll) this.stepRoll(m, ms, player, carry);
      climb.holdFoot = !ledgeUnderFoot(ledges, climb.x, climb.bottomY);
      this.redraw(m);

      if (!carry) continue;
      const [dx, dy] = [climb.x - oldX, climb.topY - oldTop];
      if (controller.onLadder === climb) {
        body.position.x = climb.x - body.halfWidth;
        body.position.y += dy;
        body.updateCenter();
        continue;
      }
      // Standing on its top, as on a moving platform.
      if (controller.onLadder || climb.away || body.velocity.y < 0 || stillOn) continue;
      const riding = this.top === m;
      const x = controller.x + (riding ? dx : 0);
      if (Math.abs(x - climb.x) >= CONFIG.ladders.topWidth / 2 + half) continue;
      // A still ledge holds them up instead.
      if (ledgeUnderFoot(ledges, x, controller.feetY)) continue;
      const previousFeet = body.prev.y + body.height;
      const landing = previousFeet <= oldTop + 3 && controller.feetY >= Math.min(oldTop, climb.topY) - 1;
      if (!riding && !landing) continue;
      body.position.x += riding ? dx : 0;
      body.position.y = climb.topY - body.height;
      body.updateCenter();
      body.velocity.y = 0;
      body.blocked.down = true;
      stillOn = m;
    }
    this.top = stillOn;
  }

  /** True when the feet are on the ladder's top with no ledge under them: also in the step they get there. */
  private standsOnTop(m: Moving, { x, feetY, onLadder }: PlayerRef['controller']): boolean {
    const { platforms, oneWay } = this.ctx.level;
    return (
      !onLadder &&
      Math.abs(feetY - m.climb.topY) <= 1 &&
      Math.abs(x - m.climb.x) < (CONFIG.ladders.topWidth + CONFIG.player.width) / 2 &&
      !ledgeUnderFoot([...platforms, ...oneWay], x, feetY)
    );
  }

  private stepRoll(m: Moving, ms: number, { controller }: PlayerRef, carry: boolean): void {
    const data = m.roll!;
    const occupied = carry && (controller.onLadder === m.climb || this.top === m || this.standsOnTop(m, controller));
    const mode = ladderTuning.whenOccupied ?? data.whenOccupied ?? CONFIG.ladders.whenOccupied;
    const { state, event } = rollStep(m.state, ms, rollTimes(data, session.state.easyMode), occupied, mode);
    m.state = state;
    m.climb.away = state.phase === 'away';
    if (event === 'drop') {
      if (controller.onLadder === m.climb) controller.letGo();
      if (this.top === m) this.top = null;
    }
    if (!this.near(m, controller.x, controller.feetY, CONFIG.ladders.soundPx)) return;
    if (event === 'warn') audio.sfx('ladderWarn');
    else if (event === 'roll' || event === 'drop' || event === 'back') audio.sfx('ladderRoll');
  }

  /** How much of a rolling ladder hangs down, from 0 (all rolled up) to 1. */
  private hanging(m: Moving): number {
    if (m.state.phase !== 'away') return 1;
    const { rollMs } = CONFIG.ladders;
    const left = rollTimes(m.roll!, session.state.easyMode).away - m.state.ms;
    return Math.max(0, 1 - m.state.ms / rollMs, 1 - left / rollMs);
  }

  private redraw(m: Moving): void {
    const { climb, box, image, extras } = m;
    box.setPosition(climb.x, climb.topY);
    extras.trolley?.setPosition(climb.x, m.hook - 8);
    if (extras.rope) {
      extras.rope.setPosition(climb.x, extras.trolley ? m.hook + 14 : m.hook);
      extras.rope.setDisplaySize(5, Math.max(0, climb.topY - LADDER_OVER + 4 - extras.rope.y));
    }
    if (!m.roll) return;
    const { phase, ms } = m.state;
    const times = rollTimes(m.roll, session.state.easyMode);
    const length = climb.bottomY - climb.topY;
    // The warning: the foot curls up a little and the ladder wobbles.
    const curl = phase === 'warn' ? 6 + 16 * (ms / times.warn) : phase === 'waiting' ? 22 : 0;
    const shown = curl ? length - curl : length * this.hanging(m);
    image.setCrop(0, 0, image.width, LADDER_OVER + shown + (shown === length ? 4 : 0));
    const wobble = phase === 'warn' && !reducedMotion() ? Math.sin(this.timeMs / 55) : 0;
    box.setRotation((wobble * CONFIG.ladders.wobblePx) / Math.max(60, length));
    const rolled = phase === 'away' || curl > 0;
    const size = curl ? curl / ROLL_H : 1 - 0.35 * this.hanging(m);
    extras.bundle!
      .setVisible(rolled)
      .setPosition(climb.x + wobble * CONFIG.ladders.wobblePx, climb.topY + shown - (curl ? -curl / 3 : 4))
      .setScale(1, Math.max(0.45, Math.min(1, size)));
    extras.wait!.setVisible(phase === 'waiting').setY(climb.topY - 84 + (reducedMotion() ? 0 : Math.sin(this.timeMs / 320) * 3));
  }

  /** The first-meeting hint to show here, if any. */
  wantsHint(x: number, feetY: number): 'ladderSlide' | 'ladderRoll' | null {
    const reach = CONFIG.ladders.hintPx;
    const m = this.list.find((q) => this.near(q, x, feetY, reach));
    if (!m) return null;
    return m.slide ? 'ladderSlide' : 'ladderRoll';
  }

  /** For the development test hooks. */
  get states() {
    return this.list.map((m) => {
      const { climb } = m;
      const base = { id: climb.id, x: climb.x, topY: climb.topY, bottomY: climb.bottomY, away: climb.away === true, onTop: this.top === m };
      if (m.slide) {
        const pose = slidePose(m.slide, this.timeMs);
        return { ...base, kind: 'slide' as const, state: pose.moving ? 'moving' : 'resting', msToNext: pose.msToNext };
      }
      const times = rollTimes(m.roll!, session.state.easyMode);
      const { phase, ms } = m.state;
      return {
        ...base,
        kind: 'roll' as const,
        state: phase as string,
        msToNext: phase === 'waiting' ? -1 : times[phase] - ms,
        wobbling: m.box.rotation !== 0,
        sign: m.extras.wait!.visible,
      };
    });
  }
}
