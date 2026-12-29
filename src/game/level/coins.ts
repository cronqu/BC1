/**
 * Coins. In a world, collected coins are remembered by id, and come back (never in view)
 * when too few are left to reach the target. In a race they are remembered too, so losing
 * on purpose or reloading cannot earn the same coins twice.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { CoinData, Rect } from '../../levels/types';
import { magnetSparkleTexture } from '../art/powerUpArt';
import { audio } from '../audio';
import { session } from '../session';
import { manorCoinsElsewhere } from './manorLevels';
import { coinPrefix } from './mansionPlan';
import { overlaps, type LevelContext } from './context';
import { burst } from './effects';
import { calm } from '../motion';

interface Coin {
  data: CoinData;
  image: Phaser.GameObjects.Image;
  /** How far the magnet has pulled it from its place. The level's own data is never changed. */
  dx: number;
  dy: number;
  sparkle: Phaser.GameObjects.Image | null;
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
    if (ctx.level.mansion) this.prefix = coinPrefix(ctx.level.mansion); // the lobby and floors share one save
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
    const image = this.ctx.scene.add.image(data.x, data.y, 'coin').setDepth(10);
    this.present.push({ data, image, dx: 0, dy: 0, sparkle: null });
  }

  /** A coin's picture while it is still there, so a turning room can carry it round. */
  imageOf(id: string): Phaser.GameObjects.Image | undefined {
    return this.present.find((c) => c.data.id === id)?.image;
  }

  collectTouching(player: Rect): void {
    const r = CONFIG.effects.coinRadius;
    const hit = this.present.filter((c) =>
      overlaps(player, { x: c.data.x + c.dx - r, y: c.data.y + c.dy - r, w: r * 2, h: r * 2 }),
    );
    for (const coin of hit) this.collect(coin);
  }

  /** The coin magnet: close coins fly to the hero, and one left behind drifts back to its place. */
  pull(dt: number, player: Rect): void {
    if (!session.hasPowerUp('magnet')) return;
    const P = CONFIG.powerUps;
    const toX = player.x + player.w / 2;
    const toY = player.y + player.h / 2;
    const step = P.magnetSpeed * dt;
    for (const coin of this.present) {
      const x = coin.data.x + coin.dx;
      const y = coin.data.y + coin.dy;
      const near = Math.hypot(toX - x, toY - y) <= P.magnetRadius;
      if (!near && coin.dx === 0 && coin.dy === 0) continue;
      const gapX = (near ? toX : coin.data.x) - x;
      const gapY = (near ? toY : coin.data.y) - y;
      const gap = Math.hypot(gapX, gapY);
      const k = gap > step ? step / gap : 1;
      coin.dx = x + gapX * k - coin.data.x;
      coin.dy = y + gapY * k - coin.data.y;
      if (!near && gap <= step) coin.dx = coin.dy = 0; // home again
      coin.image.setPosition(coin.data.x + coin.dx, coin.data.y + coin.dy);
      if (near) {
        coin.sparkle ??= this.ctx.scene.add.image(0, 0, magnetSparkleTexture(this.ctx.scene)).setDepth(11);
        coin.sparkle.setPosition(coin.image.x + 10, coin.image.y - 10).setScale(1.4).setAngle(coin.sparkle.angle + calm(9));
      } else {
        coin.sparkle?.destroy();
        coin.sparkle = null;
      }
    }
  }

  /** Where each coin in the level is now, for the development test hooks. */
  get places(): { id: string; x: number; y: number; pulled: boolean }[] {
    return this.present.map((c) => ({
      id: c.data.id,
      x: c.data.x + c.dx,
      y: c.data.y + c.dy,
      pulled: c.sparkle !== null,
    }));
  }

  /** Also used by the development hooks. */
  collectById(id: string): boolean {
    const coin = this.present.find((c) => c.data.id === id);
    if (coin) this.collect(coin);
    return coin !== undefined;
  }

  private collect(coin: Coin): void {
    const { scene } = this.ctx;
    const { id } = coin.data;
    const x = coin.data.x + coin.dx;
    const y = coin.data.y + coin.dy;
    coin.sparkle?.destroy();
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
    // The Mansion is several levels: coins on the other floors still count.
    if (!session.respawnCoinsIfNeeded(value + manorCoinsElsewhere(this.ctx.level) * CONFIG.points.perCoin)) return;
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
