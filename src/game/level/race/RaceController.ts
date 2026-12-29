/** Runs a race level: countdown, computer racers, finish order and what follows. */
import type Phaser from 'phaser';
import { CONFIG } from '../../../config';
import type { RaceData, RacerKey } from '../../../levels/types';
import { NAMES } from '../../../names';
import { CHARACTER_KEYS, ensureCharacterTextures } from '../../art/characters';
import { addPlatformImages } from '../../art/levelArt';
import { STYLE } from '../../art/style';
import { audio } from '../../audio';
import { go, story } from '../../flow';
import type { LevelScene } from '../../scenes/LevelScene';
import { session } from '../../session';
import { EVENTS, FONT, ui, type RaceBanner, type RaceHud } from '../../shared';
import { overlaps } from '../context';
import { burst } from '../effects';
import { heightProgress, Runner, thiefSpeed, type RunnerWorld } from './runner';
import { calm, reducedMotion } from '../../motion';
import { eased } from '../../../rules/easyMode';

/** Development only: set through the test hooks to make racers very slow or very fast. */
export const raceTuning = { speedMultiplier: 1 };

export type RacePhase = 'countdown' | 'running' | 'beat' | 'over';

const LOOKS: Record<RacerKey, { texture: string; name: string; colour: number }> = {
  thief: { texture: CHARACTER_KEYS.thief, name: NAMES.thief, colour: 0x8457b8 },
  rival0: { texture: CHARACTER_KEYS.rivals[0], name: NAMES.rivals[0], colour: 0x35b56a },
  rival1: { texture: CHARACTER_KEYS.rivals[1], name: NAMES.rivals[1], colour: 0xf2853f },
  rival2: { texture: CHARACTER_KEYS.rivals[2], name: NAMES.rivals[2], colour: 0x3b9ed6 },
};

const PLACES = ['1st', '2nd', '3rd', '4th'];
const PLAYER = 'player';
const shortName = (name: string): string => name.split(' ')[0];

interface Racer {
  key: RacerKey;
  runner: Runner;
  image: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Text;
  oops: Phaser.GameObjects.Text;
  stride: number;
  /** Its speed without Easy mode. */
  baseSpeed: number;
}

/** The thief's own cloud (RaceData.ferries). */
const FERRY_THICKNESS = 22;
const FERRY_FADE_MS = 400;

export class RaceController {
  phase: RacePhase = 'countdown';
  /** Who has reached the finish, first first. */
  readonly order: string[] = [];
  private countMs: number = CONFIG.race.countdownStepMs * 3;
  private goMs = 0;
  private graceMs = 0;
  private waitMs = 0;
  private racers: Racer[];
  private hud: RaceHud;
  private kind: 'openingRace' | 'thiefRace';
  private race: RaceData;
  private startY: number;
  private finishY: number;
  private left = false;
  private counted = false;
  private ferries = new Map<string, Phaser.GameObjects.Container>();

  constructor(private scene: LevelScene) {
    const level = scene.level;
    this.race = level.race!;
    this.kind = level.kind === 'openingRace' ? 'openingRace' : 'thiefRace';
    this.startY = level.spawn.y;
    this.finishY = this.race.finish.y + this.race.finish.h;
    ensureCharacterTextures(scene);
    this.racers = this.race.racers.map((data) => this.makeRacer(data.character, data.path));
    this.hud = { phase: 'countdown', count: '3', markers: [], banner: null, proceed: null };
    ui.race = this.hud;
    scene.setControlEnabled(false);
    scene.addStepHook((dt) => this.step(dt * 1000));
    if (this.kind === 'openingRace') scene.setHurtHandler(() => scene.stumble());
    this.draw(0);
    this.publish();
    // A save made with no lives left goes straight to the game-over flow.
    if (this.kind === 'thiefRace' && session.isGameOver()) {
      this.phase = 'over';
      scene.beginGameOver();
    }
  }

  private makeRacer(key: RacerKey, path: RaceData['racers'][number]['path']): Racer {
    const R = CONFIG.race;
    const s = session.state;
    const thief = key === 'thief';
    let speed: number = thief ? thiefSpeed(this.race, s.worldIndex) : R.openingBaseSpeed;
    const baseSpeed = speed;
    speed = eased(speed, R.easySpeedMultiplier, s.easyMode);
    const profile = thief ? R.thief : R.rivals[Number(key.slice(-1))];
    const look = LOOKS[key];
    const style = { fontFamily: FONT, fontStyle: 'bold', stroke: '#1d2433' };
    return {
      key,
      runner: new Runner(path, speed, profile),
      baseSpeed,
      image: this.scene.add.image(path[0].x, path[0].y, look.texture).setOrigin(0.5, 1).setScale(R.racerScale).setDepth(14),
      tag: this.scene.add
        .text(path[0].x, path[0].y, shortName(look.name), { ...style, fontSize: '14px', color: '#ffffff', strokeThickness: 4 })
        .setOrigin(0.5, 1)
        .setDepth(17),
      oops: this.scene.add
        .text(0, 0, 'oops!', { ...style, fontSize: '18px', color: '#ffe27a', strokeThickness: 5 })
        .setOrigin(0.5, 1)
        .setDepth(17)
        .setVisible(false),
      stride: 0,
    };
  }

  /** For the development test hooks. */
  get state() {
    return {
      phase: this.phase,
      countdown: this.phase === 'countdown' ? this.hud.count : '',
      racers: this.racers.map((r) => {
        const pose = r.runner.pose();
        return {
          character: r.key,
          progress: heightProgress(pose.y, this.startY, this.finishY),
          path: r.runner.distance / r.runner.length,
          finished: r.runner.finished,
          slipping: r.runner.slipMs > 0,
          x: pose.x,
          y: pose.y,
          leaping: pose.leaping,
          riding: pose.riding,
          waiting: pose.waiting,
        };
      }),
      ferries: this.ferryState(),
      player: this.playerProgress(),
      order: [...this.order],
      banner: this.hud.banner ? { ...this.hud.banner } : null,
    };
  }

  skipCountdown(): void {
    if (this.phase === 'countdown') this.countMs = 0;
  }

  private playerProgress(): number {
    return heightProgress(this.scene.controller.feetY, this.startY, this.finishY);
  }

  private step(ms: number): void {
    if (this.left) return;
    if (this.phase === 'countdown') {
      if (!this.counted) audio.sfx('countdown');
      this.counted = true;
      const second = Math.ceil(this.countMs / CONFIG.race.countdownStepMs);
      this.countMs -= ms;
      if (this.countMs > 0) {
        this.hud.count = `${Math.ceil(this.countMs / CONFIG.race.countdownStepMs)}`;
        if (Math.ceil(this.countMs / CONFIG.race.countdownStepMs) < second) audio.sfx('countdown');
      } else {
        audio.sfx('go');
        this.phase = 'running';
        this.hud.count = 'Go!';
        this.goMs = CONFIG.race.goShowMs;
        this.scene.setControlEnabled(true);
      }
    } else if (this.phase === 'running' && !ui.outOfLives) {
      this.run(ms);
    } else if (this.phase === 'beat') {
      this.waitMs -= ms;
      if (this.waitMs <= 0) this.afterLoss();
    } else if (this.phase === 'over' && this.hud.banner) {
      this.waitMs -= ms;
      if (this.waitMs <= 0) this.leave();
    }
    if (this.goMs > 0) {
      this.goMs -= ms;
      if (this.goMs <= 0) this.hud.count = '';
    }
    this.draw(ms);
    this.publish();
  }

  /** What a racer needs to know about the level: the platforms' clock and any broken planks. */
  private world(): RunnerWorld {
    const pieces = this.scene.crumbling.states.filter((p) => p.state === 'broken');
    return {
      clockMs: this.scene.movers.clockMs,
      broken: (x, y) => pieces.some((p) => Math.abs(p.y - y) < 2 && x > p.x && x < p.x + p.w),
    };
  }

  private run(ms: number): void {
    // The player is checked first, so a dead heat goes their way.
    if (!this.scene.climb.active && overlaps(this.scene.playerRect, this.race.finish)) {
      this.order.push(PLAYER);
      this.finishForPlayer();
      return;
    }
    const world = this.world();
    for (const r of this.racers) {
      if (r.runner.finished) continue;
      r.runner.baseSpeed = eased(r.baseSpeed, CONFIG.race.easySpeedMultiplier, session.state.easyMode);
      r.runner.update(ms, raceTuning.speedMultiplier, world);
      if (!r.runner.finished) continue;
      this.order.push(r.key);
      if (this.kind === 'thiefRace') {
        this.thiefWins();
        return;
      }
      this.scene.game.events.emit(EVENTS.toast, `${shortName(LOOKS[r.key].name)} reached the top!`);
    }
    if (this.kind === 'openingRace' && this.racers.every((r) => r.runner.finished)) {
      this.graceMs += ms * raceTuning.speedMultiplier;
      if (this.graceMs >= CONFIG.race.graceMs) this.showOpeningResult(this.racers.length + 1);
    }
  }

  private finishForPlayer(): void {
    if (this.kind === 'openingRace') {
      this.showOpeningResult(this.order.length);
      return;
    }
    // Recorded at once, so quitting or reloading during the banner keeps the win.
    session.completeWorld();
    this.showResult({
      title: this.race.win?.title ?? `You beat ${NAMES.thief}!`,
      subtitle: this.race.win?.subtitle ?? 'World complete!',
      good: true,
      button: 'Continue',
    });
  }

  private showOpeningResult(place: number): void {
    const won = place === 1;
    session.finishOpeningRace(won);
    const placing = `You came ${PLACES[place - 1]}.`;
    this.showResult({
      title: won ? `You won! +${CONFIG.points.openingRaceWin} points` : 'So close! The chase goes on.',
      subtitle: won ? 'First to the top!' : placing,
      good: won,
      button: 'Continue',
    });
  }

  private showResult(banner: RaceBanner): void {
    this.phase = 'over';
    this.hud.count = '';
    this.goMs = 0;
    this.waitMs = CONFIG.race.autoContinueMs;
    this.scene.setControlEnabled(false);
    this.hud.banner = banner;
    audio.jingle(banner.good ? 'win' : 'lose');
    this.hud.proceed = () => {
      if (CONFIG.race.autoContinueMs - this.waitMs >= CONFIG.race.continueGuardMs) this.leave();
    };
  }

  private thiefWins(): void {
    this.phase = 'beat';
    this.hud.count = '';
    this.waitMs = CONFIG.race.loseBeatMs;
    this.scene.setControlEnabled(false);
    // Charged at once, so reloading during the message cannot skip it.
    session.loseRace();
    audio.jingle('lose');
    this.hud.banner = {
      title: 'The thief got there first',
      subtitle: session.isGameOver() ? 'That was your last life.' : 'One life and 10 points lost. Race again!',
      good: false,
      button: null,
    };
  }

  private afterLoss(): void {
    if (session.isGameOver()) {
      this.phase = 'over';
      this.hud.banner = null;
      this.scene.beginGameOver();
      return;
    }
    this.leave();
  }

  /** On to the next scene, or the same race again. */
  private leave(): void {
    if (this.left) return;
    this.left = true;
    this.hud.proceed = null;
    this.scene.leaveLevel();
    const won = this.order[0] === PLAYER;
    // The story that ends a race. A lost thief race just starts again.
    if (this.kind === 'openingRace') go(this.scene, story(`openingRace:${won ? 'won' : 'lost'}`));
    // The Mansion's test race plays the Mansion's ending.
    else if (won) go(this.scene, story(`world:${this.scene.levelId === 'test:manor-race' ? 'mansion' : this.scene.levelId.split(':')[1]}:end`));
    else go(this.scene);
  }

  private draw(ms: number): void {
    const R = CONFIG.race;
    const now = this.scene.time.now;
    for (const [i, r] of this.racers.entries()) {
      const pose = r.runner.pose();
      const moving = this.phase === 'running' && !r.runner.finished && r.runner.slipMs <= 0;
      if (moving) r.stride += ((ms / 1000) * R.hopPaceSpeed * Math.PI) / R.hopStridePx;
      let x = pose.x;
      let hop = 0;
      let angle = 0;
      if (r.runner.slipMs > 0) angle = reducedMotion() ? 16 : Math.sin(now / 70) * 16; // dizzy: reduced motion holds the tilt
      else if (moving && pose.climbing) {
        angle = calm(Math.sin(r.stride) * 9);
        x += calm(Math.sin(r.stride) * 3);
      } else if (moving && !pose.leaping && !pose.riding && !pose.waiting) hop = calm(Math.abs(Math.sin(r.stride)) * R.hopPx);
      r.image
        .setPosition(x, pose.y - hop)
        .setFlipX(pose.facing < 0)
        .setAngle(angle);
      // Tags step up in turn so racers side by side stay readable.
      r.tag.setPosition(x, pose.y - 54 - (i % 3) * 13);
      r.oops.setVisible(r.runner.slipMs > 0).setPosition(x + 26, pose.y - 30);
    }
    this.drawFerries(ms);
  }

  /** A racer's own cloud puffs in when they reach it, and fades once they have hopped off.
   * With reduced motion on it simply appears and goes: no puff, no fade. */
  private drawFerries(ms: number): void {
    const inUse = new Set<string>();
    for (const r of this.racers) {
      const ferry = r.runner.ferry;
      if (!ferry) continue;
      const { id, w } = ferry.data;
      inUse.add(id);
      let view = this.ferries.get(id);
      if (!view) {
        const images = addPlatformImages(this.scene, this.scene.level.theme, { style: 'stone', surface: 'normal' }, 0, 0, w, FERRY_THICKNESS);
        view = this.scene.add.container(0, 0, images).setDepth(4);
        this.ferries.set(id, view);
        if (!reducedMotion()) burst(this.scene, 'dust', ferry.x + w / 2, ferry.y + 8, 10, w / 2, 0.3);
      }
      view.setPosition(ferry.x, ferry.y).setAlpha(reducedMotion() ? 1 : ferry.alpha).setVisible(true);
    }
    for (const [id, view] of this.ferries) {
      if (inUse.has(id) || !view.visible) continue;
      view.setAlpha(reducedMotion() ? 0 : Math.max(0, view.alpha - ms / FERRY_FADE_MS));
      if (view.alpha === 0) view.setVisible(false);
    }
  }

  /** For the development test hooks: the racers' own clouds now in view. */
  private ferryState(): { id: string; x: number; y: number; w: number }[] {
    return this.racers.flatMap((r) => {
      const f = r.runner.ferry;
      return f ? [{ id: f.data.id, x: f.x, y: f.y, w: f.data.w }] : [];
    });
  }

  private publish(): void {
    this.hud.phase = this.phase;
    this.hud.markers = this.racers.map((r) => ({
      key: r.key,
      texture: LOOKS[r.key].texture,
      colour: LOOKS[r.key].colour,
      progress: heightProgress(r.runner.pose().y, this.startY, this.finishY),
    }));
    this.hud.markers.push({ key: PLAYER, texture: null, colour: STYLE.coinGold, progress: this.playerProgress() });
  }
}
