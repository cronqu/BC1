/**
 * The only place the game touches the rules modules.
 * Holds the current GameState, saves it, and tells listeners when it changes.
 */
import { CONFIG } from '../config';
import * as R from '../rules';
import type { GameState, HeroLook, LoadResult, Point, SlotSummary, WorldId } from '../rules';

/** "event" saves show a "Progress saved" note. "auto" saves stay silent. */
export type SaveKind = 'manual' | 'event' | 'auto';
export interface SavedInfo {
  ok: boolean;
  kind: SaveKind;
  at: number;
}

type Listener = (state: GameState) => void;
type SavedListener = (info: SavedInfo) => void;

class Session {
  private current: GameState = R.createNewGame();
  private listeners = new Set<Listener>();
  private savedListeners = new Set<SavedListener>();
  private store = R.createSaveStore(() => window.localStorage);

  /** True once a game was started or loaded. */
  hasGame = false;
  /** Save slot in use (0 based). Null means this game is not being saved. */
  slot: number | null = null;
  /** Time of the last successful save, or null. */
  lastSavedAt: number | null = null;

  get state(): GameState {
    return this.current;
  }

  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onSaved(listener: SavedListener): () => void {
    this.savedListeners.add(listener);
    return () => this.savedListeners.delete(listener);
  }

  // ----- Starting, loading and saving -----

  storageAvailable(): boolean {
    return this.store.isAvailable();
  }

  slotSummary(slot: number): SlotSummary | null {
    return this.store.slotSummary(slot);
  }

  /** Starts a new game. Pass slot null to play without saving. Does not erase anything until the first save. */
  startNewGame(slot: number | null, hero?: HeroLook, opts: { easyMode?: boolean } = {}): void {
    const fresh = R.createNewGame(opts);
    this.slot = slot;
    this.hasGame = true;
    this.lastSavedAt = null;
    this.set(hero ? { ...fresh, hero } : fresh);
    this.save('auto');
  }

  /** Loads a slot. On failure nothing changes and the slot is left untouched. */
  loadSlot(slot: number): LoadResult | { ok: false; reason: 'unavailable' } {
    const result = this.store.loadSlot(slot);
    if (result.ok) {
      this.slot = slot;
      this.hasGame = true;
      this.lastSavedAt = result.savedAt;
      this.set(result.state);
    }
    return result;
  }

  /** Only call after the player has confirmed. */
  eraseSlot(slot: number): boolean {
    return this.store.eraseSlot(slot).ok;
  }

  /** Leaves the current game (back to the title). Saves first. */
  leaveGame(): void {
    this.save('auto');
    this.hasGame = false;
    this.slot = null;
  }

  save(kind: SaveKind): boolean {
    if (!this.hasGame || this.slot === null) return false;
    const ok = this.store.saveSlot(this.slot, this.current).ok;
    const at = Date.now();
    if (ok) this.lastSavedAt = at;
    for (const listener of this.savedListeners) listener({ ok, kind, at });
    return ok;
  }

  // ----- Opening -----

  setHero(hero: HeroLook): void {
    this.set({ ...this.current, hero });
  }

  finishOpeningRace(won: boolean): void {
    const next = R.finishOpeningRace(this.current, won);
    // The race is over, so the coins it remembered are no longer needed.
    const collectedCoinIds = next.progress.collectedCoinIds.filter((id) => !id.startsWith('race:openingRace:'));
    this.set({ ...next, progress: { ...next.progress, collectedCoinIds } });
    this.save('event');
  }

  pickSlide(index: number): void {
    this.set(R.pickSlide(this.current, index));
    this.save('event');
  }

  // ----- Worlds -----

  /** Safe to call again after loading: a repeat call changes nothing. */
  enterWorld(): void {
    const wasEntered = this.current.progress.entered;
    this.set(R.enterWorld(this.current));
    if (!wasEntered) this.save('event');
  }

  /** A world coin with an id. Collected ids are remembered and saved. */
  collectCoin(id: string): void {
    this.set(R.collectCoin(this.current, id));
  }

  /** Coins without ids (practice level, opening race). */
  collectCoins(count = 1): void {
    this.set(R.collectCoins(this.current, count));
  }

  isCoinCollected(id: string): boolean {
    return this.current.progress.collectedCoinIds.includes(id);
  }

  /**
   * Call after a coin is collected or points are lost, with the value of the coins still in the level.
   * Returns true when the collected coins were brought back (the caller then re-creates them out of view).
   */
  respawnCoinsIfNeeded(remainingCoinValue: number): boolean {
    const s = this.current;
    if (!R.coinsNeededToRespawn(remainingCoinValue, !s.progress.stashTaken, s.score)) return false;
    if (s.progress.collectedCoinIds.length === 0) return false;
    this.set(R.respawnCoins(s));
    return true;
  }

  takeStash(): void {
    if (this.current.progress.stashTaken) return;
    this.set(R.takeStash(this.current));
    this.save('event');
  }

  // ----- Time travel portal -----

  /** Swaps the chosen world with the one due next, for points. Nothing changes when refused. */
  usePortal(chosen: WorldId): ReturnType<typeof R.usePortal> {
    const result = R.usePortal(this.current, chosen);
    if (result.ok) {
      this.set(result.state);
      this.save('event');
    }
    return result;
  }

  /** Development shortcut: hides the portal at a chosen spot. */
  forcePortalSpot(spot: number): void {
    const { progress } = this.current;
    if (!Number.isInteger(spot) || spot < 0 || spot >= CONFIG.worlds.portalSpotsPerWorld) return;
    this.set({ ...this.current, progress: { ...progress, portal: { ...progress.portal, spot } } });
  }

  // ----- Secrets -----

  secretPaid(id: string): number {
    return R.secretPaid(this.current, id);
  }

  isSecretFinished(id: string): boolean {
    return R.isSecretFinished(this.current, id);
  }

  /** Pays bonus coins for a secret, never past its limit. Returns how many were paid. */
  paySecret(id: string, coins: number, max: number): number {
    const before = R.secretPaid(this.current, id);
    this.set(R.paySecret(this.current, id, coins, max));
    return R.secretPaid(this.current, id) - before;
  }

  finishSecret(id: string): void {
    if (this.isSecretFinished(id)) return;
    this.set(R.finishSecret(this.current, id));
    this.save('event');
  }

  setSafeGround(point: Point): void {
    // Quiet update: no listeners, it changes many times a minute.
    this.current = R.setSafeGround(this.current, point);
  }

  addPlayTime(ms: number): void {
    this.current = R.addPlayTime(this.current, ms);
  }

  loseLife(): void {
    this.set(R.loseLife(this.current));
    this.save('event');
  }

  isGameOver(): boolean {
    return R.isGameOver(this.current);
  }

  restartAfterGameOver(): void {
    this.set(R.restartWorldAfterGameOver(this.current));
    this.save('event');
  }

  reachedTarget(): boolean {
    return R.hasReachedTarget(this.current);
  }

  // ----- Thief race -----

  startRace(): void {
    this.set(R.startRace(this.current));
    this.save('auto');
  }

  /** Losing the race costs a life and 10 points. The race stays active so it starts again right away. */
  loseRace(): void {
    this.set(R.loseRace(this.current));
    this.save('event');
  }

  /** Winning the race finishes the world. */
  completeWorld(): void {
    this.set(R.completeWorld(R.endRace(this.current)));
    this.save('event');
  }

  /** Development shortcuts only (used by the test hooks). */
  override(values: Partial<GameState>): void {
    this.set({ ...this.current, ...values });
  }

  private set(next: GameState): void {
    this.current = next;
    for (const listener of this.listeners) listener(next);
  }
}

export const session = new Session();
