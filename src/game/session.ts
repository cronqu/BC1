/**
 * The only place the game touches the rules modules.
 * Holds the current GameState, saves it, and tells listeners when it changes.
 */
import { CONFIG } from '../config';
import { getLevel } from '../levels';
import { hidingPlaces } from '../levels/hidingPlaces';
import * as R from '../rules';
import type { GameState, HeroLook, LoadResult, Point, PowerUpId, Preferences, SlotSummary, WorldId } from '../rules';
import { audio } from './audio';
import { preferences, storePreferences } from './preferences';

/** "event" saves show a "Progress saved" note. "auto" saves stay silent. */
export type SaveKind = 'manual' | 'event' | 'auto';
export interface SavedInfo {
  ok: boolean;
  kind: SaveKind;
  at: number;
}

/** How many places Maya can hide in a world. In the Mansion they are all in the attic. */
function mayaPlacesIn(world: WorldId | null): number {
  const level = world && getLevel(world === 'mansion' ? 'floor:attic' : `world:${world}`);
  return level ? hidingPlaces(level).length : 1;
}

type Listener = (state: GameState) => void;
type SavedListener = (info: SavedInfo) => void;

class Session {
  private current: GameState = R.createNewGame();
  private listeners = new Set<Listener>();
  private savedListeners = new Set<SavedListener>();
  private store = R.createSaveStore(() => window.localStorage);
  /** Settings changed with no game open (on the title screen): they win over those of the next game loaded. */
  private chosen: Partial<Preferences> = {};

  /** True once a game was started or loaded. */
  hasGame = false;
  /** Save slot in use (0 based). Null means this game is not being saved. */
  slot: number | null = null;
  /** Time of the last successful save, or null. */
  lastSavedAt: number | null = null;
  /** Development only (?maya=<n>): every visit uses this hiding place, instead of one at random. */
  private mayaPin: number | null = null;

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

  // ----- Settings (rules/settings.ts) -----

  /** The settings in force: the open game's Easy mode, or this device's choice on the title screen. */
  get settings(): Readonly<Preferences> {
    const device = preferences();
    return this.hasGame ? { ...device, easyMode: this.current.easyMode } : device;
  }

  /** Every change goes through here: it applies at once, is remembered by the device and saved with the game. */
  changeSettings(patch: Partial<Preferences>): void {
    storePreferences(patch);
    audio.refresh();
    if (!this.hasGame) {
      this.chosen = { ...this.chosen, ...patch };
      return;
    }
    const next = patch.easyMode === undefined ? this.current : R.setEasyMode(this.current, patch.easyMode);
    this.set({ ...next, settings: R.gameSettings(preferences()) });
    this.save('auto');
  }

  /** Starts a new game. Pass slot null to play without saving. Does not erase anything until the first save. */
  startNewGame(slot: number | null, hero?: HeroLook, opts: { easyMode?: boolean } = {}): void {
    const device = preferences();
    const fresh = R.createNewGame({ easyMode: opts.easyMode ?? device.easyMode, settings: R.gameSettings(device) });
    this.chosen = {};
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
      const { state } = result;
      const applied = R.settingsOnLoad(state.settings, state.easyMode, preferences(), this.chosen);
      storePreferences(applied);
      audio.refresh();
      const changed = Object.keys(this.chosen).length > 0;
      this.chosen = {};
      this.set({ ...R.setEasyMode(state, applied.easyMode), settings: R.gameSettings(applied) });
      if (changed) this.save('auto');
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
    this.chosen = {};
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
    this.set(R.enterWorld(this.current, Math.random, mayaPlacesIn(R.currentWorld(this.current))));
    if (!wasEntered) {
      this.applyMayaPin(); // a visit under way keeps the place it has
      this.save('event');
    }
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

  // ----- "Treats for Maya" (rules/shop.ts) -----

  private buy(purchase: R.Purchase): R.Purchase {
    if (purchase.ok) {
      this.set(purchase.state);
      this.save('event');
    }
    return purchase;
  }

  /** A dog treat from the shop at the portal. Nothing changes when refused. */
  buyTreat(): R.Purchase {
    return this.buy(R.buyTreat(this.current));
  }

  buyCheese(): R.Purchase {
    return this.buy(R.buyCheese(this.current));
  }

  /** The word about a cheese turned back into coins has been said. */
  markRefundSaid(): void {
    this.set(R.markRefundSaid(this.current));
    this.save('auto');
  }

  /** The cheese's flight: the world is finished and the next one is due. */
  flyOn(): void {
    this.set(R.flyToNextWorld(this.current));
    this.save('event');
  }

  /** Development only: where Maya hides in this visit and every later one. Null goes back to chance. */
  setMayaPin(place: number | null): void {
    this.mayaPin = place !== null && Number.isInteger(place) && place >= 0 ? place : null;
    this.applyMayaPin();
  }

  private applyMayaPin(): void {
    const world = R.currentWorld(this.current);
    if (this.mayaPin === null || !world) return;
    this.set({ ...this.current, mayaPlaces: { ...this.current.mayaPlaces, [world]: this.mayaPin } });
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

  /** Marks a secret finished. Its power-up, if it has one, starts at once and is saved with it. */
  finishSecret(id: string, powerUp?: PowerUpId): void {
    if (this.isSecretFinished(id)) return;
    const done = R.finishSecret(this.current, id);
    this.set(powerUp ? R.grantPowerUp(done, powerUp) : done);
    this.save('event');
  }

  // ----- Power-ups -----

  hasPowerUp(id: PowerUpId): boolean {
    return R.hasPowerUp(this.current, id);
  }

  isPowerUpSpent(id: PowerUpId): boolean {
    return this.current.progress.spentPowerUps.includes(id);
  }

  activePowerUps(): PowerUpId[] {
    return R.activePowerUps(this.current);
  }

  /** For a save from before power-ups, and the development hooks. Gaining one twice does nothing. */
  grantPowerUp(id: PowerUpId): void {
    if (this.current.progress.powerUps.includes(id)) return;
    this.set(R.grantPowerUp(this.current, id));
  }

  setSafeGround(point: Point): void {
    // Quiet update: no listeners, it changes many times a minute.
    this.current = R.setSafeGround(this.current, point);
  }

  addPlayTime(ms: number): void {
    this.current = R.addPlayTime(this.current, ms);
  }

  /** A pit, a hazard or a trap. */
  loseLife(): void {
    this.set(R.chargeHazard(this.current).state);
    this.save('event');
  }

  /** A helper bumped the hero: coins, never a life. Returns how many points were dropped. */
  bump(): number {
    const before = this.current.score;
    this.set(R.chargeBump(this.current).state);
    this.save('auto');
    return before - this.current.score;
  }

  isGameOver(): boolean {
    return R.isGameOver(this.current);
  }

  restartAfterGameOver(): void {
    // A portal swap never moves the world being played, so it is still this one's places she picks from.
    this.set(R.restartWorldAfterGameOver(this.current, Math.random, mayaPlacesIn(R.currentWorld(this.current))));
    this.applyMayaPin();
    this.save('event');
  }

  reachedTarget(): boolean {
    return R.hasReachedTarget(this.current);
  }

  // ----- The Mansion (World 8) -----

  /** The elevator has moved: a new floor or the lobby. Safe ground belonged to the floor left behind. */
  moveInMansion(next: GameState): void {
    this.set({ ...next, progress: { ...next.progress, safeGround: null } });
    this.save('event');
  }

  /** The thief has fled the floor the hero is on. */
  chaseFloor(): void {
    this.set(R.markFloorChased(this.current));
    this.save('event');
  }

  // ----- Maya mode (rules/companion.ts) -----

  get ridePhase(): R.RidePhase {
    return R.ridePhase(this.current);
  }

  get rideMsLeft(): number {
    return R.rideMsLeft(this.current);
  }

  startRide(ms?: number): void {
    if (this.ridePhase !== 'waiting') return;
    this.set(R.useBallForRide(R.startRide(this.current, ms))); // a held tennis ball goes on this ride
    this.save('auto');
  }

  /** Walked past her: the thief's call no longer waits. Development shortcuts use it too. */
  passCompanion(): void {
    const next = R.passCompanion(this.current);
    if (next.progress.companionPassed === this.current.progress.companionPassed) return;
    this.set(next);
    this.save('auto');
  }

  /** The hint about the wait has been said in this visit. */
  markWaitHinted(): void {
    this.set(R.markWaitHinted(this.current));
    this.save('auto');
  }

  /** Quiet update, like play time: it changes every step. */
  advanceRide(ms: number): void {
    this.current = R.advanceRide(this.current, ms);
    if (this.ridePhase === 'done') this.save('auto');
  }

  /** An enemy popped: its coins, at once, so nothing is lost if the level ends while they fly. */
  popEnemy(): void {
    this.set(R.popEnemy(this.current));
    this.save('auto');
  }

  /** Development hooks only. */
  setRideTime(ms: number): void {
    this.current = R.setRideTime(this.current, ms);
  }

  // ----- Thief race -----

  /** A race the thief has called owes the get-ready break. Only the development shortcuts pass false. */
  startRace(owesBreak = true): void {
    const next = R.endRide(R.startRace(this.current)); // a ride ends when the race starts
    this.set(owesBreak ? R.oweBreak(next) : next);
    this.save('auto');
  }

  /** A break's moves have been led (kept even if the grown-up then says "Not yet"). */
  rememberBreakMoves(history: R.BreakHistory): void {
    this.set(R.rememberMoves(this.current, history));
    this.save('auto');
  }

  /** The get-ready break is done: its moves are remembered and the tennis ball is Maya's. */
  finishBreak(history: R.BreakHistory): void {
    this.set(R.finishBreak(this.current, history));
    this.save('event');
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
