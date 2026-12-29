/** Chimes light up in a short order; the player jumps into them in the same order. */
import { CONFIG } from '../../../config';
import type { ChimeSecret, Rect } from '../../../levels/types';
import { chimeBarTexture, chimeTexture } from '../../art/secretArt';
import { audio, type SfxId } from '../../audio';
import { FONT } from '../../shared';
import { overlaps } from '../context';
import { burst } from '../effects';
import type { GameHost, GamePlayer, MiniGame } from './base';
import { calm } from '../../motion';

type Stage = 'rest' | 'show' | 'answer' | 'cheer';

export class ChimeGame implements MiniGame {
  readonly span: { x1: number; x2: number };
  private bells: Phaser.GameObjects.Image[];
  private dots: Phaser.GameObjects.Text;
  private stage: Stage = 'rest';
  private order: number[] = [];
  private step = 0;
  private timeMs = 0;
  private lit: number | null = null;
  private litMs = 0;
  private misses = 0;
  /** One bump for each jump. */
  private bumped = false;

  constructor(private host: GameHost, private data: ChimeSecret) {
    const { scene } = host;
    const xs = data.chimes.map((c) => c.x);
    this.span = { x1: Math.min(...xs, data.x), x2: Math.max(...xs, data.x) };
    const top = Math.min(...data.chimes.map((c) => c.y)) - 46;
    const w = Math.round(Math.max(...xs) - Math.min(...xs)) + 64;
    const middle = (Math.max(...xs) + Math.min(...xs)) / 2;
    scene.add.image(middle, top, chimeBarTexture(scene, data.skin, w)).setDepth(7);
    const cords = scene.add.graphics().setDepth(6);
    cords.lineStyle(2, 0xe8f0ff, 0.8);
    for (const c of data.chimes) cords.lineBetween(c.x, top + 4, c.x, c.y - 18);
    this.bells = data.chimes.map((c, i) => scene.add.image(c.x, c.y, chimeTexture(scene, data.skin, i, false)).setDepth(8));
    this.dots = scene.add
      .text(middle, top - 20, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#2a2f66', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(16);
  }

  private touching(rect: Rect): number {
    const r = CONFIG.secrets.chimeRadius;
    return this.data.chimes.findIndex((c) => overlaps(rect, { x: c.x - r, y: c.y - r, w: r * 2, h: r * 2 }));
  }

  touched(player: GamePlayer): boolean {
    return !player.onGround && this.touching(player.rect) >= 0;
  }

  start(player: GamePlayer): void {
    const left = this.data.chimes.map((_, i) => i);
    this.order = Array.from({ length: CONFIG.secrets.chimeNotes }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
    this.misses = 0;
    this.bumped = !player.onGround;
    this.show(CONFIG.secrets.chimeShowDelayMs);
  }

  private show(delayMs: number): void {
    this.stage = 'show';
    this.step = 0;
    this.timeMs = -delayMs;
    this.dots.setText('Listen...');
  }

  private ring(i: number): void {
    audio.sfx(`chime${i}` as SfxId);
    this.light(i);
  }

  private light(i: number | null): void {
    if (this.lit !== null) {
      this.bells[this.lit].setTexture(chimeTexture(this.host.scene, this.data.skin, this.lit, false)).setAngle(0).setScale(1);
    }
    this.lit = i;
    this.litMs = CONFIG.secrets.chimeStepMs * 0.75;
    if (i !== null) this.bells[i].setTexture(chimeTexture(this.host.scene, this.data.skin, i, true)).setScale(1.15);
  }

  private progress(): string {
    return this.order.map((_, i) => (i < this.step ? '●' : '○')).join(' ');
  }

  update(ms: number, player: GamePlayer): boolean {
    const S = CONFIG.secrets;
    if (this.lit !== null) {
      this.litMs -= ms;
      this.bells[this.lit].setAngle(calm(Math.sin(this.litMs / 45) * 9)); // its lit picture still shows which rang
      if (this.litMs <= 0) this.light(null);
    }
    if (player.onGround) this.bumped = false;
    this.timeMs += ms;

    if (this.stage === 'show') {
      // One note of the order every step, then it is the player's turn.
      const due = Math.floor(this.timeMs / S.chimeStepMs);
      if (this.timeMs >= 0 && due >= this.step) {
        if (this.step < this.order.length) this.ring(this.order[this.step++]);
        else {
          this.stage = 'answer';
          this.step = 0;
          this.timeMs = 0;
          this.dots.setText(this.progress());
        }
      }
    } else if (this.stage === 'answer') {
      const hit = player.onGround || this.bumped ? -1 : this.touching(player.rect);
      if (hit >= 0) {
        this.bumped = true;
        this.ring(hit);
        if (hit !== this.order[this.step]) {
          this.misses += 1;
          audio.sfx('tryAgain');
          this.show(S.chimeReplayDelayMs);
          this.dots.setText('Try again');
        } else {
          this.step += 1;
          this.timeMs = 0; // each right note earns the full time again: small children are slow to line up a jump
          this.dots.setText(this.progress());
          if (this.step === this.order.length) {
            this.stage = 'cheer';
            this.timeMs = 0;
            const c = this.data.chimes[hit];
            this.host.pay(this.host.total - this.host.paid(), c.x, c.y);
            for (const bell of this.data.chimes) burst(this.host.scene, 'spark', bell.x, bell.y, 8, 38);
          }
        }
      } else if (this.timeMs >= S.chimeAnswerMs) return false;
    } else if (this.timeMs >= S.cheerMs) return false;
    return true;
  }

  stop(): void {
    this.stage = 'rest';
    this.light(null);
    this.dots.setText('');
  }

  state(): Record<string, unknown> {
    return {
      stage: this.stage,
      order: [...this.order],
      step: this.step,
      lit: this.lit,
      misses: this.misses,
      chimes: this.data.chimes,
    };
  }
}
