/** A short shower: bonus coins fall one after another over a marked stretch of ground. */
import { CONFIG } from '../../../config';
import type { CatchSecret } from '../../../levels/types';
import { bonusCoin, markerTexture, skinOf, type BonusCoin } from '../../art/secretArt';
import { FONT } from '../../shared';
import { overlaps } from '../context';
import { burst } from '../effects';
import type { GameHost, GamePlayer, MiniGame } from './base';

interface Falling {
  view: BonusCoin;
  x: number;
  y: number;
}

// Where along the stretch each coin falls, so neighbours are never far apart.
const SPOTS = [0.5, 0.2, 0.55, 0.85, 0.5];

export class CatchGame implements MiniGame {
  readonly span: { x1: number; x2: number };
  private marks: Phaser.GameObjects.GameObject[] = [];
  private label: Phaser.GameObjects.Text | null = null;
  private falling: Falling[] = [];
  private toDrop = 0;
  private dropped = 0;
  private gapMs = 0;
  private nextMs = 0;
  private timeMs = 0;
  private doneMs = 0;

  constructor(private host: GameHost, private data: CatchSecret) {
    this.span = { x1: data.area.x, x2: data.area.x + data.area.w };
  }

  start(): void {
    const S = CONFIG.secrets;
    const { scene } = this.host;
    const { x, w, floorY } = this.data.area;
    this.toDrop = this.host.total - this.host.paid();
    this.dropped = 0;
    this.timeMs = 0;
    this.doneMs = 0;
    this.nextMs = S.catchFirstMs;
    // Spread the coins so the last one still lands in time.
    const fallMs = (S.catchDropHeight / S.catchFallSpeed) * 1000;
    this.gapMs = Math.min(S.catchMaxGapMs, (S.catchMs - S.catchFirstMs - fallMs) / Math.max(1, this.toDrop - 1));

    const skin = skinOf(this.data.skin);
    const line = scene.add.graphics().setDepth(9);
    line.fillStyle(skin.mark, 0.35).fillRoundedRect(x, floorY - 5, w, 8, 4);
    line.fillStyle(0xffffff, 0.9);
    for (let at = x + 8; at < x + w - 8; at += 24) line.fillRect(at, floorY - 2, 12, 2);
    const posts = [x, x + w].map((px) => scene.add.image(px, floorY, markerTexture(scene, this.data.skin)).setOrigin(0.5, 1).setDepth(9));
    this.label = scene.add
      .text(x + w / 2, floorY - S.catchDropHeight - 26, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#2a2f66', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(16);
    this.marks = [line, ...posts, this.label];
    this.count();
  }

  private count(): void {
    this.label?.setText(`${this.host.paid()} / ${this.host.total}`);
  }

  update(ms: number, player: GamePlayer): boolean {
    const S = CONFIG.secrets;
    const { x, w, floorY } = this.data.area;
    this.timeMs += ms;
    if (this.dropped < this.toDrop && this.timeMs >= this.nextMs) {
      const at = x + 16 + (w - 32) * SPOTS[this.dropped % SPOTS.length];
      const y = floorY - S.catchDropHeight;
      this.falling.push({ view: bonusCoin(this.host.scene, at, y), x: at, y });
      this.dropped += 1;
      this.nextMs += this.gapMs;
    }
    const r = S.catchRadius;
    for (const coin of [...this.falling]) {
      coin.y += (S.catchFallSpeed * ms) / 1000;
      coin.view.moveTo(coin.x, coin.y, this.timeMs);
      const caught = overlaps(player.rect, { x: coin.x - r, y: coin.y - r, w: r * 2, h: r * 2 });
      if (!caught && coin.y < floorY - 8) continue;
      this.falling.splice(this.falling.indexOf(coin), 1);
      coin.view.destroy();
      if (caught) this.host.pay(1, coin.x, coin.y);
      else burst(this.host.scene, 'dust', coin.x, floorY - 4, 5, 18, 0.3);
      this.count();
    }
    if (this.dropped === this.toDrop && this.falling.length === 0) this.doneMs += ms;
    return this.timeMs < S.catchMs && this.doneMs < S.cheerMs;
  }

  stop(): void {
    for (const coin of this.falling) coin.view.destroy();
    for (const mark of this.marks) mark.destroy();
    this.falling = [];
    this.marks = [];
    this.label = null;
  }

  state(): Record<string, unknown> {
    return {
      msLeft: Math.max(0, CONFIG.secrets.catchMs - this.timeMs),
      dropped: this.dropped,
      coins: this.falling.map(({ x, y }) => ({ x, y })),
      area: this.data.area,
      label: this.label?.text ?? '',
    };
  }
}
