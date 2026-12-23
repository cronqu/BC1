/**
 * The only place the game touches the rules modules.
 * Holds the current GameState and tells listeners when it changes.
 */
import {
  collectCoins,
  createNewGame,
  hasReachedTarget,
  isGameOver,
  loseLife,
  restartWorldAfterGameOver,
  type GameState,
} from '../rules';

type Listener = (state: GameState) => void;

class Session {
  private current: GameState = createNewGame();
  private listeners = new Set<Listener>();

  get state(): GameState {
    return this.current;
  }

  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  collectCoins(count = 1): void {
    this.set(collectCoins(this.current, count));
  }

  loseLife(): void {
    this.set(loseLife(this.current));
  }

  restartAfterGameOver(): void {
    this.set(restartWorldAfterGameOver(this.current));
  }

  isGameOver(): boolean {
    return isGameOver(this.current);
  }

  reachedTarget(): boolean {
    return hasReachedTarget(this.current);
  }

  /** Development shortcuts only (used by the test hooks). */
  override(values: { score?: number; lives?: number }): void {
    this.set({ ...this.current, ...values });
  }

  private set(next: GameState): void {
    this.current = next;
    for (const listener of this.listeners) listener(next);
  }
}

export const session = new Session();
