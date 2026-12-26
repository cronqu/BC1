/**
 * Coins. In a world, collected coins are remembered by id, and come back (never in view)
 * when too few are left to reach the target. In a race they are remembered too, so losing
 * on purpose or reloading cannot earn the same coins twice.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { CoinData, Rect } from '../../levels/types';
import { audio } from '../audio';
import { session } from '../session';
import { overlaps, type LevelContext } from './context';
import { burst } from './effects';

interface Coin {
  data: CoinData;
  image: Phaser.GameObjects.Image;
}

export class Coins {
  private present: Coin[] = [];
  /** Coins waiting to come back until the camera is elsewhere. */
  private pending: CoinData[] = [];
  private remembers: boolean;
  private inWorld: boolean;
  /** Keeps race coin ids apart from world coin ids in the save. */
  private prefix: string;

  constructor(private ctx: LevelContext) {
    const { kind } = ctx.level;
    this.inWorld = kind === 'world';
    this.remembers = kind !== 'practice';
    this.prefix = kind === 'openingRace' || kind === 'thiefRace' ? `race:${kind}:` : '';
    for (const data of ctx.level.coins) {
      if (!this.remembers || !session.isCoinCollected(this.prefix + data.id)) this.add(data);
    }
  }

  get left(): CoinData[] {
    return this.present.map((c) => c.data);
  }

  get waiting(): CoinData[] {
    return this.pending;
  }

  private add(data: CoinData): void {
    this.present.push({ data, image: this.ctx.scene.add.image(data.x, data.y, 'coin').setDepth(10) });
  }

  /** A coin's picture while it is still there, so a turning room can carry it round. */
  imageOf(id: string): Phaser.GameObjects.Image | undefined {
    return this.present.find((c) => c.data.id === id)?.image;
  }

  collectTouching(player: Rect): void {
    const r = CONFIG.effects.coinRadius;
    const hit = this.present.filter((c) => overlaps(player, { x: c.data.x - r, y: c.data.y - r, w: r * 2, h: r * 2 }));
    for (const coin of hit) this.collect(coin);
  }

  /** Also used by the development hooks. */
  collectById(id: string): boolean {
    const coin = this.present.find((c) => c.data.id === id);
    if (coin) this.collect(coin);
    return coin !== undefined;
  }

  private collect(coin: Coin): void {
    const { scene } = this.ctx;
    const { x, y, id } = coin.data;
    this.present.splice(this.present.indexOf(coin), 1);
    audio.sfx('coin');
    scene.tweens.add({
      targets: coin.image,
      y: y - 30,
      scale: 1.7,
      alpha: 0,
      duration: 260,
      onComplete: () => coin.image.destroy(),
    });
    burst(scene, 'spark', x, y, 5, 24);
    if (this.remembers) {
      session.collectCoin(this.prefix + id);
      this.checkSupply();
    } else {
      session.collectCoins(1);
    }
  }

  /** Call after a coin is collected or a life is lost. */
  checkSupply(): void {
    if (!this.inWorld) return;
    const value = (this.present.length + this.pending.length) * CONFIG.points.perCoin;
    if (!session.respawnCoinsIfNeeded(value)) return;
    const here = new Set([...this.present.map((c) => c.data.id), ...this.pending.map((c) => c.id)]);
    this.pending.push(...this.ctx.level.coins.filter((c) => !here.has(c.id)));
    this.update();
  }

  /** Brings back waiting coins that are now out of sight. */
  update(): void {
    if (this.pending.length === 0) return;
    const view = this.ctx.scene.cameras.main;
    const margin = CONFIG.world.respawnViewMargin;
    this.pending = this.pending.filter((data) => {
      const seen = data.x > view.scrollX - margin && data.x < view.scrollX + view.width + margin;
      if (!seen) this.add(data);
      return seen;
    });
  }
}
