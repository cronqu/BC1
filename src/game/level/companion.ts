/**
 * Maya mode in a level: Maya the shiba hides behind one of the level's covers (levels/hidingPlaces.ts; each
 * visit picks one) and barks; touching that cover finds her and starts a ride (CONFIG.companion.rideMs, longer
 * for dog treats). The ride pops enemies for coins, and afterwards she barks and trots away, or, with wings
 * from a cheese, flies the hero on (LevelScene). The rules (once a visit, the clock, the coins, what a bark
 * sounds like from afar) are in rules/companion.ts. What the ride lets off is asked here: `riding` and `protects`.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { hidingPlaces } from '../../levels/hidingPlaces';
import type { Rect } from '../../levels/types';
import { alertAwaitsMaya, barkGapMs, barkHeard, holdsThiefAlert, insideHouse, isPastCompanion, mayaPlace, rideTotalMs, waitHintDue, type Bark, type HidingSpot } from '../../rules/companion';
import { coinBurst, MAYA, MayaView, rideAction, riderSeat, starPoof, type MayaAction } from '../art/companionArt';
import { MAYA_COVER } from '../art/companionCovers';
import { MayaWings } from '../art/wingArt';
import { ensureHeroTextures } from '../art/heroArt';
import { audio } from '../audio';
import type { LevelScene } from '../scenes/LevelScene';
import { session } from '../session';
import { EVENTS, FONT, ui } from '../shared';
import { registerPrompt } from './actionPrompts';
import { makeCover, type Cover } from './companionCover';
import type { PromptItem } from './actionPromptPlan';
import { burst } from './effects';
import { reducedMotion } from './falling';
import { manorSetOf } from './manorLevels';

const K = CONFIG.companion;

/** The bubble at her cover: it does not say who until the hero is right there. No key: the ride starts on touch. */
const WORDS = K.hidden ? 'Woof! Who is hiding here? Walk in to find Maya!' : 'Touch Maya to start Maya mode!';

/** TODO(phase 7): the hop goes through here, so reduced motion can still it (her wags are in companionArt.ts). */
function wiggle(amount: number): number {
  return reducedMotion() ? 0 : amount;
}

interface Hero {
  x: number;
  feetY: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  onLadder: boolean;
  alpha: number;
}

/** Maya after the ride: a wag and "Arf!", then away. */
interface Leaving {
  ms: number;
  x: number; // where she was when the ride ended,
  land: number; // and where she hops to
  y: number;
  dir: 1 | -1;
  /** How far she can trot without leaving her ledge. */
  left: number;
  right: number;
  words: Phaser.GameObjects.Text;
}

export class Companion {
  /** Only world levels have Maya. */
  private readonly active: boolean;
  /** Every place she can hide in this level, and the one of them she is in on this visit (or null). */
  private readonly places: readonly HidingSpot[];
  private readonly spot: HidingSpot | null;
  /** She hides somewhere in this world: in this level, or (the Mansion) on one of its floors. */
  private readonly hasMaya: boolean;
  private view: MayaView | null = null;
  private wings: MayaWings | null = null;
  /** Where her picture stands now, for the test hooks. */
  private at: { x: number; y: number } | null = null;
  /** Popped coins still on their way to the hero. */
  private flying = 0;
  /** The hero's middle and waist, where the popped coins fly to. */
  private heroAt = { x: 0, y: 0 };
  private leaving: Leaving | null = null;
  private graceMs = 0;
  private mounted = false;
  private held = false;
  /** The ride is over and the hero has not stood on anything since. */
  private settling = false;
  private near = false;
  private popped = 0;
  /**
   * A cover at every hiding place, all alike; only the one she is behind ever barks or shakes. They stay as
   * scenery once she has left.
   */
  private readonly cover: Cover | null = null;
  private readonly coverCount: number = 0;
  private barkMs: number = K.bark.firstMs;
  private lastBark: Bark | null = null;
  /** Just found: the time left in her leap from the cover to under the hero. */
  private emergeMs = 0;

  constructor(private level: LevelScene) {
    this.active = level.level.kind === 'world';
    this.places = hidingPlaces(level.level);
    this.spot = this.places[mayaPlace(session.state, this.places.length)] ?? null;
    // The test Mansion's floors have no Maya; the real one has her in the attic.
    this.hasMaya = this.active && (!!this.spot || (!!level.level.mansion && manorSetOf(level.level) === 'real'));
    // A ride carried in (a loaded game, the Mansion's elevator) goes on without a fresh fanfare.
    this.mounted = this.riding;
    ui.ride = null;
    this.publish();
    // Her pictures are painted a few at a time from the first frame on (animate), not all as the level loads.
    if (this.waiting || this.riding) this.maya();
    if (this.active && this.spot && K.hidden) {
      const covers = this.places.map((p) => makeCover(level, level.level.theme, p.x, p.y, !!level.level.dark));
      this.cover = covers[this.places.indexOf(this.spot)];
      this.coverCount = covers.length;
    }
    registerPrompt(level, (hero) => this.prompt(hero.x, hero.feetY));
  }

  /** The bubble at her hiding place, from her nook or from just below it. None once the ride has been used. */
  private prompt(x: number, feetY: number): PromptItem | null {
    const spot = this.waiting;
    if (!spot || Math.abs(x - spot.x) > K.promptPx || feetY - spot.y > K.promptBelowPx || spot.y - feetY > K.touchReach) return null;
    // At her cover the bubble goes over the "Woof!", not on it.
    const top = spot.y - (this.cover ? MAYA_COVER.markY + MAYA_COVER.markRise : MAYA.tallSitting);
    const halfWidth = this.cover ? MAYA_COVER.half : MAYA.half;
    return { id: 'maya', kind: 'dog', first: true, words: { keys: WORDS, touch: WORDS }, x: spot.x, top, floorY: spot.y, halfWidth };
  }

  private maya(): MayaView {
    return (this.view ??= new MayaView(this.level, this.level.level.theme));
  }

  /** True while the hero is on Maya: invincible, and popping. */
  get riding(): boolean {
    return this.active && session.ridePhase === 'riding';
  }

  /** True while nothing can cost anything: the ride, and a short grace after it. */
  get protects(): boolean {
    return this.riding || this.graceMs > 0;
  }

  /** How much higher the hero is drawn. */
  get seat(): number {
    return this.riding && this.emergeMs <= 0 ? riderSeat(this.level.controller.onLadder ? 'climb' : 'stand') : 0;
  }

  /** The thief's call waits for the ride, its coins and a landing (rules/companion.ts). */
  get holdsAlert(): boolean {
    return this.active && holdsThiefAlert(session.state, { coinsFlying: this.flying, settling: this.settling });
  }

  /** The thief's call is waiting until she has been reached (rules/companion.ts). */
  get awaited(): boolean {
    return alertAwaitsMaya(session.state, this.hasMaya);
  }

  /** The score is at the target while the call waits: a kind word about where she is, once in each visit. */
  sayWaiting(): void {
    if (!waitHintDue(session.state, this.hasMaya)) return;
    session.markWaitHinted();
    this.level.game.events.emit(EVENTS.hint, this.level.level.mansion ? 'mayaManor' : 'maya');
  }

  /** True while popped coins are still on their way to the hero. */
  get collecting(): boolean {
    return this.flying > 0;
  }

  /** Where Maya is waiting, or null once she has been found (or where there is none). */
  get waiting(): HidingSpot | null {
    return this.active && session.ridePhase === 'waiting' ? this.spot : null;
  }

  /**
   * One physics step, only while the level is being played: the pause menu, the panels, a turning room, the
   * rescue bubble and every other hold stop before this, so the ride's clock waits with them.
   */
  update(dt: number): void {
    if (!this.active) return;
    const ms = dt * 1000;
    this.graceMs = Math.max(0, this.graceMs - ms);
    const c = this.level.controller;
    this.near = false;
    const spot = this.waiting;
    if (spot) {
      this.near = Math.hypot(c.x - spot.x, c.feetY - spot.y) <= K.hintPx;
      if (Math.abs(c.x - spot.x) <= K.touchHalfWidth && Math.abs(c.feetY - spot.y) <= K.touchReach) this.hopOn();
      else if (this.cover) this.bark(ms, spot);
      if (isPastCompanion(spot, c.x, c.feetY)) session.passCompanion(); // nothing to do once she is found
    }
    if (this.riding && !this.mounted) this.mount();
    if (this.riding) {
      this.pop();
      // The thief's house: the clock holds while the hero is indoors.
      this.held = insideHouse(this.level.level.houses ?? [], c.x, c.feetY);
      if (!this.held) session.advanceRide(ms);
    }
    if (!this.riding && this.mounted) this.finish();
    if (this.settling && (c.onGround || c.onLadder !== null)) this.settling = false;
  }

  /** While she hides: a bark now and then, louder from nearer and from her side, and a "Woof!" at the cover. */
  private bark(ms: number, spot: { x: number; y: number }): void {
    this.barkMs -= ms;
    if (this.barkMs > 0) return;
    const c = this.level.controller;
    const heard = barkHeard(session.state, spot.x - c.x, spot.y - c.feetY);
    this.barkMs = barkGapMs(heard !== null, Math.random());
    if (!heard) return;
    this.lastBark = heard;
    audio.sfx('bark', heard.volume, heard.pan);
    this.cover!.woof();
  }

  private hopOn(): void {
    if (this.cover) {
      this.cover.open();
      this.emergeMs = K.emergeMs;
    }
    session.startRide();
  }

  private mount(): void {
    this.mounted = true;
    this.clearLeaving();
    const c = this.level.controller;
    audio.sfx('rideStart');
    audio.sfx('bark');
    burst(this.level, 'spark', c.x, c.feetY - 24, 14, 56);
    this.level.game.events.emit(EVENTS.ride);
    if (session.state.progress.companionWinged) this.level.game.events.emit(EVENTS.toast, 'Maya has wings! She will fly you on after the ride.');
  }

  /** The ride is over: a moment's grace, and Maya hops out from under the hero and leaves. */
  private finish(): void {
    this.mounted = false;
    this.held = false;
    if (session.state.progress.companionWinged) return; // she stays under the hero: the level is about to fly off
    this.settling = true;
    this.graceMs = K.graceMs;
    this.level.invulnerableMs = Math.max(this.level.invulnerableMs, K.graceMs);
    const c = this.level.controller;
    const x = c.x;
    const ledges = [...this.level.level.platforms, ...this.level.level.oneWay].filter(
      (p) => x >= p.x && x <= p.x + p.w && p.y >= c.feetY - 2,
    );
    // She lands on the ledge below; over a pit she stays where she is and fades.
    const ledge = ledges.sort((a, b) => a.y - b.y)[0];
    const words = this.level.add
      .text(x, 0, 'Arf!', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#1d2433', strokeThickness: 5 })
      .setOrigin(0.5, 1)
      .setDepth(20.4);
    this.clearLeaving();
    const half = MAYA.half;
    const left = ledge ? Math.min(x, ledge.x + half) : x;
    const right = ledge ? Math.max(x, ledge.x + ledge.w - half) : x;
    // She goes off behind the hero; with no room there, the other way.
    let dir: 1 | -1 = c.facing === 1 ? -1 : 1;
    const room = (d: 1 | -1): number => (d === 1 ? right - x : x - left);
    if (room(dir) < K.hopAsidePx && room(dir === 1 ? -1 : 1) > room(dir)) dir = dir === 1 ? -1 : 1;
    const land = Math.min(right, Math.max(left, x + dir * K.hopAsidePx));
    this.leaving = { ms: 0, x, land, y: ledge ? ledge.y : c.feetY, dir, left, right, words };
    audio.sfx('bark');
  }

  private clearLeaving(): void {
    this.leaving?.words.destroy();
    this.leaving = null;
  }

  /** Every enemy the hero or Maya touches goes pop. */
  private pop(): void {
    const r = this.level.playerRect;
    const right = this.level.controller.facing === 1;
    const area: Rect = {
      x: r.x - (right ? K.popBackPx : K.popFrontPx),
      y: r.y - this.seat,
      w: r.w + K.popBackPx + K.popFrontPx,
      h: r.h + this.seat,
    };
    for (const at of [...this.level.helpers.pop(area), ...this.level.ghosts.pop(area)]) this.release(at);
  }

  /** A soft poof, a puff of stars and the coins. */
  private release(at: { x: number; y: number }): void {
    this.popped += 1;
    session.popEnemy(); // counted now; the flying coins are for looks
    audio.sfx('poof');
    audio.sfx('bark');
    starPoof(this.level, at.x, at.y);
    this.flying += K.coinsPerEnemy;
    coinBurst(this.level, at.x, at.y, K.coinsPerEnemy, () => this.heroAt, (i) => {
      this.flying -= 1;
      if (i % 3 === 0) audio.sfx('coin');
    });
  }

  /** Once a frame: the pictures, and the countdown for the HUD. */
  animate(ms: number, hero: Hero): void {
    if (!this.active) return;
    this.view?.warm();
    this.emergeMs = Math.max(0, this.emergeMs - ms);
    this.cover?.update(ms);
    this.heroAt = { x: hero.x, y: hero.feetY - CONFIG.player.height / 2 - this.seat };
    this.draw(ms, hero);
    this.publish();
  }

  private publish(): void {
    ui.ride = this.riding ? { msLeft: session.rideMsLeft, totalMs: rideTotalMs(session.state) } : null;
  }

  private show(ms: number, action: MayaAction, x: number, y: number, facing: 1 | -1, more: { speed?: number; depth?: number; alpha?: number; riderLeg?: string } = {}): void {
    this.at = { x, y };
    this.maya().show(ms, { action, x, y, facing, ...more });
  }

  private hide(): void {
    this.at = null;
    this.view?.hide();
    this.wings?.hide();
  }

  /** The cheese's wings, following her while she carries the hero. */
  private showWings(ms: number, action: MayaAction, hero: Hero): void {
    if (!session.state.progress.companionWinged) {
      this.wings?.hide();
      return;
    }
    this.wings ??= new MayaWings(this.level, reducedMotion());
    const ahead = action === 'climb' ? MAYA.climbAhead : MAYA.ahead;
    const flying = action === 'jump' || action === 'fall';
    this.wings.show(ms, { x: hero.x + ahead * hero.facing, y: hero.feetY, facing: hero.facing, flying, alpha: hero.alpha });
  }

  private draw(ms: number, hero: Hero): void {
    const found = this.spot;
    if (!this.riding) this.wings?.hide();
    if (this.riding && this.emergeMs > 0 && found) {
      // She leaps out from her cover to the hero.
      const k = 1 - this.emergeMs / K.emergeMs;
      const y = found.y + (hero.feetY - found.y) * k - wiggle(Math.sin(k * Math.PI) * K.emergeHopPx);
      this.show(ms, 'jump', found.x + (hero.x - found.x) * k, y, hero.facing);
      return;
    }
    if (this.riding) {
      const action = rideAction(hero);
      const speed = action === 'climb' ? hero.vy : hero.vx;
      const riderLeg = ensureHeroTextures(this.level, session.state.hero).leg;
      this.show(ms, action, hero.x, hero.feetY, hero.facing, { speed, alpha: hero.alpha, riderLeg });
      this.showWings(ms, action, hero);
      return;
    }
    const spot = this.waiting;
    if (spot && this.cover) {
      // Behind the cover, out of sight; on a bark the tips of her ears may show.
      const towards = this.level.controller.x < spot.x ? -1 : 1;
      this.show(ms, this.cover.barking ? 'bark' : 'wait', spot.x + MAYA_COVER.dogX, spot.y + MAYA_COVER.dogY, towards, { depth: 14.5 });
      return;
    }
    if (spot) {
      const towards = this.level.controller.x < spot.x ? -1 : 1;
      this.show(ms, this.near ? 'greet' : 'wait', spot.x, spot.y, towards, { depth: 14.5 });
      return;
    }
    const gone = this.leaving;
    if (!gone) {
      this.hide();
      return;
    }
    gone.ms += ms;
    const barked = K.wagMs + K.arfMs;
    const trot = gone.ms - barked;
    if (trot >= K.trotMs) {
      this.clearLeaving();
      this.hide();
      return;
    }
    const back = gone.dir === 1 ? -1 : 1; // she turns to the hero to say goodbye
    gone.words.setVisible(trot < 0 && gone.ms >= K.wagMs);
    if (trot < 0) {
      const k = Math.min(1, gone.ms / K.hopMs);
      const hop = wiggle(Math.sin(k * Math.PI) * K.hopPx);
      this.show(ms, gone.ms < K.wagMs ? 'greet' : 'bark', gone.x + (gone.land - gone.x) * k, gone.y - hop, back, { depth: 15 });
      gone.words.setPosition(gone.land, gone.y - MAYA.tallSitting - 4);
      return;
    }
    const x = Math.min(gone.right, Math.max(gone.left, gone.land + (gone.dir * K.trotSpeed * trot) / 1000));
    this.show(ms, 'trot', x, gone.y, gone.dir, { speed: K.trotSpeed, depth: 15, alpha: Math.min(1, (K.trotMs - trot) / 500) });
  }

  /** For the development test hooks. */
  get state() {
    return {
      phase: session.ridePhase,
      msLeft: session.rideMsLeft,
      riding: this.riding,
      protects: this.protects,
      graceMs: this.graceMs,
      clockHeld: this.held,
      spot: this.waiting ? { ...this.waiting } : null,
      /** Every hiding place here, which one this visit uses, the covers drawn and whether she has wings on. */
      places: this.places.map((p) => ({ ...p })),
      place: this.spot ? this.places.indexOf(this.spot) : null,
      covers: this.coverCount,
      wings: this.wings?.visible ?? false,
      dog: this.at ? { ...this.at } : null,
      frame: this.view?.visible ? this.view.frame : null,
      painted: this.view?.ready ?? false,
      /** The last bark heard and the "Woof!"s shown; the cover's box in the level. */
      bark: this.lastBark ? { ...this.lastBark } : null,
      woofs: this.cover?.woofs ?? 0,
      cover: this.cover ? { ...this.cover.rect, markDepth: this.cover.markDepth, darkDepth: this.cover.darkDepth } : null,
      emerging: this.emergeMs > 0,
      leaving: this.leaving !== null,
      popped: this.popped,
      coinsFlying: this.flying,
      holdsAlert: this.holdsAlert,
      awaited: this.awaited,
      passed: session.state.progress.companionPassed,
      hinted: session.state.progress.companionHinted,
      seat: this.seat,
    };
  }
}
