/** What a mini game is to the manager, and what the manager offers a mini game. */
import type Phaser from 'phaser';
import type { Rect } from '../../../levels/types';

export interface GamePlayer {
  rect: Rect;
  onGround: boolean;
}

export interface GameHost {
  readonly scene: Phaser.Scene;
  /** Bonus coins paid so far, and the most this secret pays. */
  paid(): number;
  readonly total: number;
  /** Pays bonus coins (never past the total) and shows them at (x, y). The last one finishes the secret. */
  pay(coins: number, x: number, y: number): void;
}

export interface MiniGame {
  /** The stretch the game plays in: walking far from it ends the game. */
  readonly span: { x1: number; x2: number };
  start(player: GamePlayer): void;
  /** Returns false when the game is over. */
  update(ms: number, player: GamePlayer): boolean;
  /** Puts everything back to rest. Coins already caught are kept. */
  stop(): void;
  /** For the development test hooks. */
  state(): Record<string, unknown>;
  /** True if touching the game's own things should start it, as touching the trigger does. */
  touched?(player: GamePlayer): boolean;
}
