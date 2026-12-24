/** Eight waterslides with hidden values: pick one, ride it, then see what they all held. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { largeCoin } from '../art/propArt';
import { PALETTES, STYLE, lighten, shade } from '../art/style';
import { audio, type TrackId } from '../audio';
import { SCENE } from '../flow';
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { sky } from '../ui/scenery';
import { BUTTON, panel, text } from '../ui/widgets';

const COLOURS = [0x3d9bd9, 0x2fb8ac, 0x8a6fd6, 0xf27ea9, 0x5cb85c, 0x4f7ee0, 0xf2853f, 0x9bbf3b];
const ROOF = 252;
const WATER = 0x6fd3f2;

type Phase = 'pick' | 'ride' | 'reveal';

export class SlidesScene extends MenuScene {
  private phase: Phase = 'pick';
  private chosen = 0;
  private rideMs = 0;
  private hero: HeroPreview | null = null;
  private curve: Phaser.Curves.Spline | null = null;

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
    };
  }

  private columns(): { x: number[]; w: number } {
    const { width } = this.scale;
    const n = CONFIG.points.slideValues.length;
    const w = Math.min(112, (width - 16) / n);
    return { w, x: Array.from({ length: n }, (_, i) => width / 2 + (i - (n - 1) / 2) * w) };
  }

  protected build(): void {
    this.hero = null;
    this.curve = null;
    sky(this, 'town');
    if (this.phase === 'ride') this.buildRide();
    else this.buildRow();
  }

  private heading(value: string): void {
    text(this, this.scale.width / 2, 52, value, 40, { color: '#ffffff', stroke: '#1d2433', strokeThickness: 9 });
  }

  private buildRow(): void {
    const { width, height } = this.scale;
    const p = PALETTES.town;
    const g = this.add.graphics();
    g.fillStyle(p.stone).fillRect(0, ROOF, width, height - ROOF);
    g.fillStyle(p.block).fillRect(0, ROOF, width, 18);
    g.lineStyle(STYLE.outline, STYLE.ink).lineBetween(0, ROOF, width, ROOF);
    const reveal = this.phase === 'reveal';
    const values = session.state.slides;
    const { x, w } = this.columns();

    if (reveal) {
      this.heading(`+${values[this.chosen]} points!`);
      text(this, width / 2, 104, `Your score: ${session.state.score}. Here is what every slide held.`, 21);
    } else {
      this.heading('Pick a waterslide!');
      const how = navigator.maxTouchPoints > 0 ? 'Tap a slide.' : 'Click a slide, or use the arrow keys and Enter.';
      text(this, width / 2, 104, how, 22);
    }

    x.forEach((cx, i) => {
      const colour = COLOURS[i % COLOURS.length];
      const tube = w - 12;
      const mine = reveal && i === this.chosen;
      // The chute and the water running down it.
      g.fillStyle(colour).fillRoundedRect(cx - tube / 2, ROOF + 10, tube, 190, 18);
      g.fillStyle(shade(colour)).fillRoundedRect(cx + tube / 2 - 14, ROOF + 24, 10, 164, 5);
      g.fillStyle(WATER).fillRoundedRect(cx - tube / 4, ROOF + 26, tube / 2, 162, 12);
      g.lineStyle(3, lighten(WATER, 0.6)).lineBetween(cx - 6, ROOF + 48, cx - 6, ROOF + 92).lineBetween(cx + 6, ROOF + 108, cx + 6, ROOF + 166);
      g.lineStyle(STYLE.outline, STYLE.ink).strokeRoundedRect(cx - tube / 2, ROOF + 10, tube, 190, 18);
      this.add.circle(cx, ROOF + 40, 22, STYLE.white).setStrokeStyle(STYLE.outline, STYLE.ink);
      text(this, cx, ROOF + 40, `${i + 1}`, 26);
      if (reveal) {
        const y = mine ? 188 : 200;
        panel(this, cx, y, w - 8, mine ? 116 : 92, mine ? 0xffd9ea : STYLE.uiPanel);
        this.add.image(cx, y - (mine ? 30 : 20), largeCoin(this, 1.2));
        text(this, cx, y + (mine ? 8 : 16), `${values[i]}`, mine ? 36 : 30);
        if (mine) text(this, cx, y + 40, 'Yours!', 18, { color: '#b0245f' });
      } else {
        text(this, cx, ROOF + 130, '?', 46, { color: '#ffffff', stroke: '#1d2433', strokeThickness: 7 });
        this.addFocusable(this.slideZone(i, cx, w));
      }
    });

    if (reveal) {
      this.button({
        id: 'continue', label: 'Continue', x: width / 2, y: 494, w: 240, colour: BUTTON.go,
        onPress: () => this.goNext(),
      });
    } else {
      this.hero = drawHeroPreview(this, session.state.hero, x[0], ROOF, 2);
    }
  }

  private slideZone(i: number, cx: number, w: number) {
    const item = { id: `slide-${i}`, label: `Slide ${i + 1}`, x: cx, y: ROOF + 105, w: w - 8, h: 196, press: () => this.ride(i) };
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
    const colour = COLOURS[this.chosen % COLOURS.length];
    const cx = width / 2;
    const swing = Math.min(250, width * 0.3);
    const bends: [number, number][] = [[0, 130], [-0.9, 190], [0.9, 265], [-1, 345], [0.7, 410], [0, 462]];
    this.curve = new Phaser.Curves.Spline(bends.map(([dx, y]) => new Phaser.Math.Vector2(cx + dx * swing, y)));
    const points = this.curve.getSpacedPoints(90);
    const g = this.add.graphics();
    g.fillStyle(PALETTES.town.stone).fillRect(cx - 60, 130, 120, 410);
    const pipe = (thickness: number, paint: number, offset: number): void => {
      g.fillStyle(paint);
      for (const point of this.curve!.getSpacedPoints(260)) g.fillCircle(point.x, point.y + offset, thickness / 2);
    };
    pipe(70, STYLE.ink, 0);
    pipe(64, colour, 0);
    pipe(30, WATER, -4);
    g.lineStyle(4, lighten(WATER, 0.6));
    for (let i = 4; i < points.length - 4; i += 12) g.lineBetween(points[i].x, points[i].y - 4, points[i + 3].x, points[i + 3].y - 4);
    g.fillStyle(WATER).fillEllipse(cx, 492, 300, 70);
    g.lineStyle(STYLE.outline, STYLE.ink).strokeEllipse(cx, 492, 300, 70);
    this.heading(`Wheee! Slide ${this.chosen + 1}`);
    this.hero = drawHeroPreview(this, session.state.hero, points[0].x, points[0].y, 2);
    this.moveRider();
  }

  private moveRider(): void {
    if (!this.curve || !this.hero) return;
    // Speeds up on the way down.
    const t = Math.min(1, this.rideMs / CONFIG.menu.rideMs);
    const u = t * (0.4 + 0.6 * t);
    const at = this.curve.getPointAt(u);
    const slope = this.curve.getTangentAt(u);
    this.hero.container.setPosition(at.x, at.y + 10);
    this.hero.container.setScale(slope.x < 0 ? -1 : 1, 1).setRotation(Phaser.Math.Clamp(slope.x * 0.45, -0.45, 0.45));
  }

  protected tick(delta: number): void {
    if (this.phase !== 'ride') return;
    this.rideMs += delta;
    this.moveRider();
    if (this.rideMs < CONFIG.menu.rideMs) return;
    session.pickSlide(this.chosen);
    this.phase = 'reveal';
    this.focusId = 'continue';
    this.refresh();
  }
}
