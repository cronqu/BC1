/** Eight waterslides with hidden values: pick one, ride it, then see what they all held. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { largeCoin } from '../art/propArt';
import { SLIDES, SLIDE_PAD, alcoveTexture, alongSlide, planSlide, slideLayers, slideTexture, type SlidePlan } from '../art/slideArt';
import { STYLE, edge } from '../art/style';
import { audio, type TrackId } from '../audio';
import { SCENE } from '../flow';
import { reducedMotion } from '../level/falling'; // the one reduced motion switch for now (TODO phase 7)
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { ground, hills, sky } from '../ui/scenery';
import { BUTTON, panel, text } from '../ui/widgets';

const S = CONFIG.slides;
/** Where the hero stands: the top of the wall the slides are built into. */
const ROOF = { pick: 232, reveal: 214 };
/** Words with nothing but scenery behind them. */
const OVER_SKY = { color: '#ffffff', stroke: '#1a1c4a', strokeThickness: 6 };
/** The hero's height at scale 1, to centre the rider in the tunnel. */
const HERO_HEIGHT = 50;

type Phase = 'pick' | 'ride' | 'reveal';

export class SlidesScene extends MenuScene {
  private phase: Phase = 'pick';
  private chosen = 0;
  private rideMs = 0;
  private hero: HeroPreview | null = null;
  private plan: SlidePlan | null = null;
  /** The part of the slide that hides the rider now and then. */
  private cover: Phaser.GameObjects.Image | null = null;
  private splash: Phaser.GameObjects.Graphics | null = null;

  constructor() {
    super(SCENE.slides);
  }

  protected setup(): void {
    const picked = session.state.slidePicked;
    this.phase = picked === null ? 'pick' : 'reveal';
    this.chosen = picked ?? 0;
    this.rideMs = 0;
  }

  protected music(): TrackId {
    return 'town';
  }

  protected debugInfo(): Record<string, unknown> {
    // Values are only reported once they are on screen.
    return {
      phase: this.phase,
      chosen: this.chosen,
      score: session.state.score,
      shown: this.phase === 'reveal' ? [...session.state.slides] : [],
      shapes: session.state.slides.map((_, i) => SLIDES[i % SLIDES.length].shape),
      rideMs: this.rideMs,
      rider: this.phase === 'ride' && this.hero ? { x: this.hero.container.x, y: this.hero.container.y, alpha: this.hero.container.alpha } : null,
    };
  }

  private columns(): { x: number[]; w: number } {
    const { width } = this.scale;
    const n = CONFIG.points.slideValues.length;
    const w = Math.min(S.columnMaxWidth, (width - 24) / n);
    return { w, x: Array.from({ length: n }, (_, i) => width / 2 + (i - (n - 1) / 2) * w) };
  }

  protected build(): void {
    this.hero = null;
    this.plan = null;
    this.cover = null;
    this.splash = null;
    const { width } = this.scale;
    sky(this, 'town');
    hills(this, 'town', this.phase === 'ride' ? 470 : 310, 0, width, [
      { id: 'clockTower', x: 90, scale: 0.8 }, { id: 'rooftops', x: width - 130, scale: 0.8 }, { id: 'balloon', x: width * 0.3, scale: 0.7, up: 190 },
    ]);
    if (this.phase === 'ride') this.buildRide();
    else this.buildRow();
  }

  private heading(value: string, y = 52): void {
    text(this, this.scale.width / 2, y, value, 40, { color: '#ffffff', stroke: '#1d2433', strokeThickness: 9 });
  }

  private buildRow(): void {
    const { width } = this.scale;
    const reveal = this.phase === 'reveal';
    const roof = reveal ? ROOF.reveal : ROOF.pick;
    const k = reveal ? S.revealScale : 1;
    const values = session.state.slides;
    ground(this, 'town', roof);
    const { x, w } = this.columns();

    if (reveal) {
      this.heading(`+${values[this.chosen]} points!`, 38);
      text(this, width / 2, 82, `Your score: ${session.state.score}. Here is what every slide held.`, 21, OVER_SKY);
    } else {
      this.heading('Pick a waterslide!');
      const how = navigator.maxTouchPoints > 0 ? 'Tap a slide.' : 'Click a slide, or use the arrow keys and Enter.';
      text(this, width / 2, 104, how, 22, OVER_SKY);
    }

    x.forEach((cx, i) => {
      const { colour } = SLIDES[i % SLIDES.length];
      const mine = reveal && i === this.chosen;
      const room = w - S.columnGap * 2;
      // Thinner chutes in narrow columns, so the shapes stay open.
      const track = S.trackWidth * Math.min(1, room / 100);
      const plan = planSlide(i, { w: room, h: S.trackHeight, track, pool: S.poolHeight });
      const top = roof + 8;
      const tall = (plan.h + plan.pool + 14) * k;
      this.add.image(cx, top - 4, alcoveTexture(this, w - S.columnGap, tall, colour)).setOrigin(0.5, 0);
      this.add.image(cx, top + (2 - SLIDE_PAD) * k, slideTexture(this, plan)).setOrigin(0.5, 0).setScale(k);
      // The number, and the question it keeps, are on the wall of the pool.
      const sign = top + (2 + plan.h + plan.pool * 0.58) * k;
      const badge = reveal ? cx : cx - w * 0.17;
      this.add.circle(badge, sign, 17 * k, STYLE.white).setStrokeStyle(STYLE.outline, edge(colour, 0.7));
      text(this, badge, sign, `${i + 1}`, 22 * k);
      if (reveal) {
        const y = mine ? 154 : 164;
        panel(this, cx, y, w - 8, mine ? 112 : 90, mine ? 0xffd9ea : STYLE.uiPanel);
        this.add.image(cx, y - (mine ? 30 : 20), largeCoin(this, 1.2));
        text(this, cx, y + (mine ? 7 : 16), `${values[i]}`, mine ? 36 : 30);
        if (mine) text(this, cx, y + 38, 'Yours!', 18, { color: '#b0245f' });
      } else {
        text(this, cx + w * 0.17, sign, '?', 34, { color: '#ffffff', stroke: '#1d2433', strokeThickness: 6 });
        this.addFocusable(this.slideZone(i, cx, w, top - 4 + tall / 2, tall));
      }
    });

    if (reveal) {
      this.button({
        id: 'continue', label: 'Continue', x: width / 2, y: 499, w: 240, colour: BUTTON.go,
        onPress: () => this.goNext(),
      });
    } else {
      this.hero = drawHeroPreview(this, session.state.hero, x[0], roof, 2);
    }
  }

  private slideZone(i: number, cx: number, w: number, y: number, h: number) {
    const item = { id: `slide-${i}`, label: `Slide ${i + 1}`, x: cx, y, w: w - S.columnGap, h, press: () => this.ride(i) };
    const zone = this.add.zone(item.x, item.y, w, item.h).setInteractive({ useHandCursor: true });
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => this.setFocus(item.id));
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.ride(i));
    return item;
  }

  protected focusChanged(): void {
    const item = this.items.find((i) => i.id === this.focusId);
    if (this.phase === 'pick' && item && this.hero) this.hero.container.x = item.x;
  }

  private ride(index: number): void {
    if (this.phase !== 'pick') return;
    audio.sfx('click');
    this.phase = 'ride';
    this.chosen = index;
    this.rideMs = 0;
    this.refresh();
  }

  private buildRide(): void {
    const { width } = this.scale;
    const R = S.ride;
    const plan = planSlide(this.chosen, { w: R.width[SLIDES[this.chosen % SLIDES.length].shape], h: R.trackHeight, track: R.trackWidth, pool: R.poolHeight });
    this.plan = plan;
    const layers = slideLayers(this, plan);
    const layer = (key: string, depth: number): Phaser.GameObjects.Image =>
      this.add.image((width - plan.w) / 2 - SLIDE_PAD, R.top - SLIDE_PAD, key).setOrigin(0).setDepth(depth);
    layer(layers.back, 1);
    if (layers.cover) this.cover = layer(layers.cover, 3);
    layer(layers.front, 6);
    this.splash = this.add.graphics().setDepth(7);
    this.heading(`Wheee! Slide ${this.chosen + 1}`);
    this.hero = drawHeroPreview(this, session.state.hero, 0, 0, R.heroScale);
    this.moveRider();
  }

  private rideLength(): number {
    return reducedMotion() ? S.ride.reducedMotionMs : CONFIG.menu.rideMs;
  }

  private moveRider(): void {
    const { plan, hero } = this;
    if (!plan || !hero) return;
    const R = S.ride;
    if (reducedMotion()) {
      // No travelling: the hero fades out at the top and in again at the pool.
      const t = Math.min(1, this.rideMs / this.rideLength());
      this.placeRider(plan, hero, t < 0.5 ? 0 : 1);
      hero.container.setAlpha(Phaser.Math.Clamp(Math.abs(t - 0.5) * 4 - 0.2, 0, 1));
      return;
    }
    const travel = CONFIG.menu.rideMs - R.splashMs;
    const t = Math.min(1, this.rideMs / travel);
    // Speeds up on the way down.
    this.placeRider(plan, hero, t * (0.4 + 0.6 * t));
    this.drawSplash(plan, (this.rideMs - travel) / R.splashMs);
  }

  /** Puts the rider on the slide, `u` from 0 at the top to 1 in the pool. */
  private placeRider(plan: SlidePlan, hero: HeroPreview, u: number): void {
    const R = S.ride;
    const at = alongSlide(plan, u);
    // Upright at the very top, and again on landing in the pool.
    const lean = Phaser.Math.Clamp(Math.min(u / 0.08, (1 - u) / 0.06), 0, 1);
    const way = plan.leans ? (plan.mirrored ? -1 : 1) : at.dx < -0.02 ? -1 : 1;
    const turn = plan.leans ? way * Math.atan2(at.dy, at.dx * way) : Phaser.Math.Clamp(at.dx * 0.4, -0.4, 0.4);
    // Feet a little below the middle of the water; in the tunnel the whole hero is centred.
    const down = plan.shape === 'tunnel' ? Phaser.Math.Linear(10, (HERO_HEIGHT * R.heroScale) / 2, lean) : 10;
    const angle = turn * lean;
    hero.container
      .setPosition((this.scale.width - plan.w) / 2 + at.x - Math.sin(angle) * down, R.top + at.y + Math.cos(angle) * down)
      .setScale(way, 1)
      .setRotation(angle)
      .setDepth(at.hidden && this.cover ? 2 : 4);
    // The spiral's pole only needs drawing again while the rider is behind it.
    if (plan.shape === 'spiral') this.cover?.setVisible(at.hidden);
  }

  /** Drops thrown up around the hero, `t` from 0 to 1. */
  private drawSplash(plan: SlidePlan, t: number): void {
    const g = this.splash?.clear();
    if (!g || t <= 0 || t >= 1) return;
    const end = alongSlide(plan, 1);
    const [x, y] = [(this.scale.width - plan.w) / 2 + end.x, S.ride.top + end.y];
    for (let i = 0; i < 12; i++) {
      const side = (i - 5.5) / 5.5;
      const px = x + side * (30 + 70 * t);
      const py = y - Math.sin(t * Math.PI) * (46 + 34 * ((i * 7) % 5) / 4) * (1.15 - Math.abs(side) * 0.6);
      const r = (4 + ((i * 5) % 4)) * (1 - t * 0.5);
      g.fillStyle(0x3f93c8).fillCircle(px, py, r + 1.5).fillStyle(0xe4f8ff).fillCircle(px, py, r);
    }
  }

  protected tick(delta: number): void {
    if (this.phase !== 'ride') return;
    this.rideMs += delta;
    this.moveRider();
    if (this.rideMs < this.rideLength()) return;
    session.pickSlide(this.chosen);
    this.phase = 'reveal';
    this.focusId = 'continue';
    this.refresh();
  }
}
