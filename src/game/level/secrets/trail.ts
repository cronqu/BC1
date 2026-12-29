/** A star pad makes a trail of bonus coins appear for a few seconds, with a soft ticking. */
import { CONFIG } from '../../../config';
import type { TrailSecret } from '../../../levels/types';
import { bonusCoin, type BonusCoin } from '../../art/secretArt';
import { audio } from '../../audio';
import { FONT } from '../../shared';
import { overlaps } from '../context';
import { burst } from '../effects';
import type { GameHost, GamePlayer, MiniGame } from './base';
import { calm, reducedMotion } from '../../motion';

interface Waiting {
  view: BonusCoin;
  x: number;
  y: number;
}

export class TrailGame implements MiniGame {
  readonly span: { x1: number; x2: number };
  private coins: Waiting[] = [];
  private label: Phaser.GameObjects.Text | null = null;
  private timeMs = 0;
  private tickMs = 0;
  private doneMs = 0;

  constructor(private host: GameHost, private data: TrailSecret) {
    const xs = [data.x, ...data.path.map((p) => p.x)];
    this.span = { x1: Math.min(...xs), x2: Math.max(...xs) };
  }

  start(): void {
    const { scene } = this.host;
    this.timeMs = 0;
    this.tickMs = 0;
    this.doneMs = 0;
    // Coins caught on an earlier try do not come back.
    this.coins = this.data.path.slice(this.host.paid()).map(({ x, y }) => ({ view: bonusCoin(scene, x, y), x, y }));
    this.label = scene.add
      .text(this.data.x, this.data.y - 78, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#2a2f66', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(16);
    this.count();
  }

  private count(): void {
    this.label?.setText(`${this.host.paid()} / ${this.host.total}`);
  }

  update(ms: number, player: GamePlayer): boolean {
    const S = CONFIG.secrets;
    this.timeMs += ms;
    const left = S.trailMs - this.timeMs;
    this.tickMs -= ms;
    if (this.coins.length && this.tickMs <= 0) {
      audio.sfx('tick');
      this.tickMs += left < S.lastMs ? S.fastTickMs : S.tickMs;
    }
    const r = S.trailRadius;
    for (const coin of [...this.coins]) {
      coin.view.moveTo(coin.x, coin.y + calm(Math.sin(this.timeMs / 220 + coin.x / 30) * 3), this.timeMs);
      // In the last seconds they blink, to say they are about to fade (with reduced motion, go see-through).
      const faded = reducedMotion() ? CONFIG.calm.seeThroughAlpha : Math.floor(this.timeMs / 160) % 2 ? 0.35 : 1;
      coin.view.setAlpha(left < S.lastMs ? faded : 1);
      if (!overlaps(player.rect, { x: coin.x - r, y: coin.y - r, w: r * 2, h: r * 2 })) continue;
      this.coins.splice(this.coins.indexOf(coin), 1);
      coin.view.destroy();
      this.host.pay(1, coin.x, coin.y);
      burst(this.host.scene, 'spark', coin.x, coin.y, 5, 24);
      this.count();
    }
    if (this.coins.length === 0) this.doneMs += ms;
    return left > 0 && this.doneMs < S.cheerMs;
  }

  stop(): void {
    for (const coin of this.coins) coin.view.destroy();
    this.coins = [];
    this.label?.destroy();
    this.label = null;
  }

  state(): Record<string, unknown> {
    return {
      msLeft: Math.max(0, CONFIG.secrets.trailMs - this.timeMs),
      coins: this.coins.map(({ x, y }) => ({ x, y })),
    };
  }
}
