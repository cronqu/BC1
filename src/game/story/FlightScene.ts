/**
 * The cheese's flight (rules/worldOrder.ts flyToNextWorld): Maya takes off with the hero, crosses the sky and
 * lands in the next world. The game has already moved on when this starts, so skipping or reloading loses
 * nothing: what follows is the next world's own start. Gentle movement only, and nothing flashes. With reduced
 * motion it is the same flight, as long and with the same words, told in still pictures that fade in.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import type { WorldId } from '../../rules/types';
import { MAYA, MayaView, riderSeat, type MayaAction } from '../art/companionArt';
import { cloudBank } from '../art/backdrop';
import { canvasTexture } from '../art/canvas';
import { cubeCloud } from '../art/cubeScenery';
import { MayaWings } from '../art/wingArt';
import { ensureHeroTextures } from '../art/heroArt';
import { PALETTES, type ThemeId } from '../art/style';
import { audio, type TrackId } from '../audio';
import { SCENE } from '../flow';
import { reducedMotion } from '../motion';
import { HeroView } from '../player/HeroView';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { ground, hills, sky } from '../ui/scenery';
import { BUTTON, CAPTION, panel, setCaption, text } from '../ui/widgets';
import { GROUND, STAGE_WIDTH, getStory } from './data';
import { PIECES } from './props';

export type FlightPhase = 'takeoff' | 'cruise' | 'landing';

const F = CONFIG.companion.flight;
const LENGTH = F.takeoffMs + F.cruiseMs + F.landMs;
/** One view fades into the next over this long. */
const FADE_MS = 500;
/** Maya and the hero are drawn this much larger than in a level. */
const SIZE = 1.7;
/** How high they fly across the sky: clear of the words above. */
const SKY_Y = 320;

/** The clouds they fly past: how wide each kind of picture is, and how tall. In blocks: how many in each row, the lowest first. */
const CLOUDS = [[300, 74], [220, 60], [380, 88]] as const;
const CUBE_CLOUDS = [[9, 6, 3], [7, 5, 2], [11, 7, 4]] as const;

const ease = (t: number): number => t * t * (3 - 2 * t);
const part = (ms: number, from: number, length: number): number => Math.max(0, Math.min(1, (ms - from) / length));

export class FlightScene extends MenuScene {
  private from: WorldId = 'ice';
  private to: WorldId = 'desert';
  private elapsed = 0;
  private views!: Record<FlightPhase, Phaser.GameObjects.Container>;
  private clouds: Phaser.GameObjects.Image[] = [];
  private riders!: Phaser.GameObjects.Container;
  private hero!: HeroView;
  private maya!: MayaView;
  private wings!: MayaWings;
  private words!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE.flight);
  }

  protected setup(data: { from?: WorldId; to?: WorldId }): void {
    this.from = data.from ?? 'ice';
    this.to = data.to ?? 'desert';
    this.elapsed = 0;
    audio.sfx('rideStart');
    // A tap anywhere skips, once the scene has had a moment to be seen.
    this.input.on(Phaser.Input.Events.POINTER_UP, this.lateSkip, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off(Phaser.Input.Events.POINTER_UP, this.lateSkip, this));
  }

  protected music(): TrackId {
    return 'storyHappy';
  }

  private skip(): void {
    this.goNext();
  }

  private lateSkip(): void {
    if (this.elapsed >= CONFIG.story.skipAfterMs) this.skip();
  }

  protected handleKey(event: KeyboardEvent): boolean {
    if (event.repeat) return true;
    const press = event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space';
    if (press && this.focusId === 'skip') this.skip();
    else this.lateSkip();
    return true;
  }

  private get phase(): FlightPhase {
    return this.elapsed < F.takeoffMs ? 'takeoff' : this.elapsed < F.takeoffMs + F.cruiseMs ? 'cruise' : 'landing';
  }

  private get caption(): string {
    if (this.phase === 'takeoff') return 'Up, up and away!';
    return this.phase === 'cruise' ? 'Look at all that sky!' : `Here we are: ${NAMES.worlds[this.to]}!`;
  }

  protected debugInfo(): Record<string, unknown> {
    return { from: this.from, to: this.to, elapsed: this.elapsed, length: LENGTH, phase: this.phase, caption: this.caption, captionWidth: this.words.displayWidth, captionSize: parseInt(String(this.words.style.fontSize), 10), wings: this.wings.visible,
      // What is drawn of the things that move, for the development test hooks.
      drawn: {
        riders: { x: this.riders.x, y: this.riders.y, alpha: this.riders.alpha },
        cloud: this.clouds[0]?.x ?? null,
        wing: (this.riders.list.find((o) => o.name === 'maya-wing-near') as Phaser.GameObjects.Image | undefined)?.angle ?? null,
      },
    };
  }

  /** A soft bank of cloud in the light of a world's sky. */
  private cloud(theme: ThemeId, kind: number): string {
    const [w, h] = CLOUDS[kind];
    return canvasTexture(this, `flight-cloud-${theme}-${kind}`, w + h * 2.4, h * 2.2, (c) => {
      const p = PALETTES[theme];
      // The Cube world's clouds are built of blocks.
      if (theme === 'cube') cubeCloud(c, w / 2 + h * 1.2, h * 1.9, h / 3, CUBE_CLOUDS[kind], p.cloudShade, p.cloud);
      else cloudBank(c, w / 2 + h * 1.2, h * 1.1, w, h, p, 31 + kind * 12, 1, true);
    });
  }

  /** The look of a world, as its story has it. */
  private theme(world: WorldId): ThemeId {
    return getStory(`world:${world}:start`)?.theme ?? 'ice';
  }

  private view(draw: () => void): Phaser.GameObjects.Container {
    const before = this.children.length;
    draw();
    return this.add.container(0, 0, this.children.list.slice(before) as Phaser.GameObjects.GameObject[]);
  }

  protected build(): void {
    const { width, height } = this.scale;
    const place = (world: WorldId): void => {
      const theme = this.theme(world);
      sky(this, theme, 0, width);
      // The same set pieces as in the world's own story, so that it is known at once, spread over the wider view.
      const side = (width - STAGE_WIDTH) / 2;
      const pieces = PIECES[theme].map((q) => ({ ...q, x: q.x + side + Math.sign(q.x - STAGE_WIDTH / 2) * side * 0.35 }));
      hills(this, theme, 400, 0, width, pieces);
      ground(this, theme, GROUND, 0, width);
    };
    // Back to front, so that each later view fades in over the one before.
    this.views = {
      takeoff: this.view(() => place(this.from)),
      cruise: this.view(() => {
        sky(this, this.theme(this.to), 0, width);
        this.clouds = Array.from({ length: 9 }, (_, i) =>
          this.add
            .image((i * 211) % width, 120 + ((i * 97) % 400), this.cloud(this.theme(this.to), i % CLOUDS.length))
            .setScale(0.7 + (i % 3) * 0.25)
            .setAlpha(0.9),
        );
      }),
      landing: this.view(() => place(this.to)),
    };

    const before = this.children.length;
    this.wings = new MayaWings(this);
    this.hero = new HeroView(this);
    this.maya = new MayaView(this, this.theme(this.from));
    this.pose(0, 'stand'); // makes the rider's leg too, so it goes into the group with the rest
    this.riders = this.add.container(0, 0, this.children.list.slice(before) as Phaser.GameObjects.GameObject[]).setScale(SIZE);

    const back = panel(this, width / 2, 72, 480, 60);
    this.words = text(this, width / 2, 72, '', CAPTION.size);
    back.setName('flight-caption');
    this.add.rectangle(0, 0, width, 20, 0x0c1524).setOrigin(0);
    this.add.rectangle(0, height - 20, width, 20, 0x0c1524).setOrigin(0);
    this.button({ id: 'skip', label: 'Skip', x: width - 76, y: 50, w: 124, h: 70, onPress: () => this.skip(), colour: BUTTON.plain });
    this.place(0);
  }

  /** Maya, the hero on her back and the wings, about the point between her paws. */
  private pose(deltaMs: number, action: MayaAction): void {
    const flying = action === 'jump';
    const leg = ensureHeroTextures(this, session.state.hero).leg;
    this.hero.update(deltaMs, { x: 0, feetY: -riderSeat(action), vx: 0, vy: 0, facing: 1, onGround: true, onLadder: false, seated: true });
    this.maya.show(deltaMs, { action, x: 0, y: 0, facing: 1, speed: 230, riderLeg: leg });
    this.wings.show(deltaMs, { x: MAYA.ahead, y: 0, facing: 1, flying });
  }

  /** Reduced motion: where they are pictured at this moment, and since when. They never travel between two. */
  private stillPicture(): { x: number; y: number; action: MayaAction; since: number } {
    const mid = this.scale.width / 2;
    const up = F.takeoffMs * 0.45;
    const landing = F.takeoffMs + F.cruiseMs;
    const down = landing + F.landMs * 0.65;
    const t = this.elapsed;
    if (t < up) return { x: mid - 180, y: GROUND, action: 'stand', since: 0 };
    if (t < F.takeoffMs) return { x: mid - 90, y: SKY_Y, action: 'jump', since: up };
    if (t < landing) return { x: mid, y: SKY_Y, action: 'jump', since: F.takeoffMs };
    if (t < down) return { x: mid + 90, y: SKY_Y, action: 'jump', since: landing };
    return { x: mid, y: GROUND, action: 'stand', since: down };
  }

  private place(deltaMs: number): void {
    const { width } = this.scale;
    const t = this.elapsed;
    const mid = width / 2;
    let x: number;
    let y: number;
    let action: MayaAction = 'jump';
    const still = reducedMotion() ? this.stillPicture() : null;
    // Each part starts where the one before ended, so they never jump across the screen.
    if (still) ({ x, y, action } = still);
    else if (this.phase === 'takeoff') {
      const run = part(t, 0, F.takeoffMs * 0.45);
      const up = ease(part(t, F.takeoffMs * 0.45, F.takeoffMs * 0.55));
      x = mid - 300 + run * 120 + up * 90;
      y = GROUND - up * (GROUND - SKY_Y);
      if (up === 0) action = 'run';
    } else if (this.phase === 'cruise') {
      const k = part(t, F.takeoffMs, F.cruiseMs);
      const bob = Math.sin((t / 1600) * Math.PI * 2) * 9 * Math.min(1, k * 4, (1 - k) * 4);
      x = mid - 90 + k * 180;
      y = SKY_Y + bob;
    } else {
      const down = ease(part(t, F.takeoffMs + F.cruiseMs, F.landMs * 0.65));
      x = mid + 90 - down * 90;
      y = SKY_Y + down * (GROUND - SKY_Y);
      if (down === 1) action = 'stand';
    }
    this.pose(still ? 0 : deltaMs, action); // a still picture: not a blink either
    this.riders.setPosition(x, y).sort('depth');
    this.riders.setAlpha(still ? part(t, still.since, CONFIG.calm.fadeMs) : 1);
    this.views.cruise.setAlpha(part(t, F.takeoffMs - FADE_MS / 2, FADE_MS));
    this.views.landing.setAlpha(part(t, F.takeoffMs + F.cruiseMs - FADE_MS / 2, FADE_MS));
    if (this.words.text !== this.caption) setCaption(this.words, this.caption);
  }

  protected tick(delta: number): void {
    const before = this.elapsed;
    this.elapsed += delta;
    if (before < F.takeoffMs * 0.45 && this.elapsed >= F.takeoffMs * 0.45) audio.sfx('jump');
    const landed = F.takeoffMs + F.cruiseMs + F.landMs * 0.65;
    if (before < landed && this.elapsed >= landed) audio.sfx('bark');
    for (const [i, cloud] of reducedMotion() ? [] : this.clouds.entries()) {
      cloud.x -= (delta / 1000) * (60 + (i % 3) * 35);
      if (cloud.x < -320) cloud.x = this.scale.width + 320;
    }
    if (this.elapsed >= LENGTH) return this.goNext();
    this.place(delta);
  }
}
