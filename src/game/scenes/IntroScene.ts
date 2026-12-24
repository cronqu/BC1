/**
 * The opening story, told with almost no words: the thief scoops up the town's coins
 * and the hero gives chase. Everything is worked out from the time passed.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { largeCoin } from '../art/propArt';
import { PALETTES, STYLE, shade } from '../art/style';
import { audio, type TrackId } from '../audio';
import { SCENE, nextStop, withPeek } from '../flow';
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { ground, hills, sky } from '../ui/scenery';
import { BUTTON, panel, text } from '../ui/widgets';

const STAGE = 720; // the action stays inside this width, centred on wider screens
const EDGE = 280; // the background carries on this far past the stage
const BACK = 392; // where the townspeople stand
const FRONT = 462; // where the chase runs
const DOOR = 628;
const THIEF_AT = 2600; // the thief steps out, and the music changes

const FOLK_X = [96, 178, 260, 342, 424];
const clamp01 = (v: number): number => Phaser.Math.Clamp(v, 0, 1);
/** How far through the span from a to b the time t is, from 0 to 1. */
const span = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
const lerp = Phaser.Math.Linear;

export class IntroScene extends MenuScene {
  private elapsed = 0;
  private stage!: Phaser.GameObjects.Container;
  private folk: Phaser.GameObjects.Image[] = [];
  private coins: Phaser.GameObjects.Image[] = [];
  private alarms: Phaser.GameObjects.Text[] = [];
  private thief!: Phaser.GameObjects.Image;
  private hero!: HeroPreview;
  private caption!: Phaser.GameObjects.Container;
  private words!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE.intro);
  }

  protected setup(): void {
    this.elapsed = 0;
    // A tap anywhere skips, once the scene has had a moment to be seen.
    this.input.on(Phaser.Input.Events.POINTER_UP, this.lateSkip, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off(Phaser.Input.Events.POINTER_UP, this.lateSkip, this));
  }

  protected music(): TrackId {
    return this.elapsed < THIEF_AT ? 'story' : 'storyTense';
  }

  private lateSkip(): void {
    if (this.elapsed >= CONFIG.menu.introSkipAfterMs) this.goNext();
  }

  protected handleKey(event: KeyboardEvent): boolean {
    if (event.repeat) return true;
    // Choosing the Skip button is deliberate, so it works at once. Other keys wait a moment.
    const press = event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space';
    if (press && this.focusId === 'skip') this.goNext();
    else this.lateSkip();
    return true;
  }

  protected debugInfo(): Record<string, unknown> {
    return { elapsed: this.elapsed };
  }

  protected build(): void {
    const before = this.children.length;
    sky(this, 'town', -EDGE, STAGE + EDGE);
    hills(this, 'town', 360, -EDGE, STAGE + EDGE);
    this.drawTown();
    ground(this, 'town', BACK, -EDGE, STAGE + EDGE);

    this.folk = CHARACTER_KEYS.townspeople.map((key, i) =>
      this.add.image(FOLK_X[i], BACK + 6, largeCharacter(this, key, 1.6)).setOrigin(0.5, 1),
    );
    const coinKey = largeCoin(this, 1.3);
    this.coins = FOLK_X.map((x) => this.add.image(x, 0, coinKey));
    this.alarms = FOLK_X.map((x) =>
      text(this, x, BACK - 108, '!', 44, { color: '#ffffff', stroke: '#1d2433', strokeThickness: 8 }).setVisible(false),
    );
    this.thief = this.add.image(-EDGE - 90, FRONT, largeCharacter(this, CHARACTER_KEYS.thief, 1.9)).setOrigin(0.5, 1);
    this.hero = drawHeroPreview(this, session.state.hero, -EDGE - 90, FRONT, 2);

    const back = panel(this, 0, 0, 440, 58);
    this.words = text(this, 0, 0, '', 28);
    this.caption = this.add.container(STAGE / 2, 112, [back, this.words]);

    this.stage = this.add.container(0, 0, this.children.list.slice(before) as Phaser.GameObjects.GameObject[]);
    this.stage.x = (this.scale.width - STAGE) / 2;
    this.button({
      id: 'skip', label: 'Skip', x: this.scale.width - 76, y: 46, w: 124, onPress: () => this.goNext(),
      colour: BUTTON.plain,
    });
    this.place();
  }

  private drawTown(): void {
    const p = PALETTES.town;
    const g = this.add.graphics();
    const house = (x: number, w: number, h: number, wall: number): void => {
      g.fillStyle(wall).fillRect(x, BACK - h, w, h);
      g.fillStyle(shade(p.block, 0.1)).fillTriangle(x - 14, BACK - h, x + w + 14, BACK - h, x + w / 2, BACK - h - 46);
      g.fillStyle(shade(wall)).fillRect(x + w / 2 - 14, BACK - 46, 28, 46);
      g.fillStyle(0xfff6e6).fillRect(x + 14, BACK - h + 18, 22, 22).fillRect(x + w - 36, BACK - h + 18, 22, 22);
    };
    house(-200, 120, 110, 0xf2e3c6);
    house(-30, 110, 130, 0xf6d3b0);
    house(150, 128, 100, 0xdfe6c8);
    house(360, 116, 140, 0xf2e3c6);
    house(860, 120, 110, 0xf6d3b0);
    // The tall building the thief runs to.
    g.fillStyle(p.stone).fillRect(562, 30, 140, BACK - 30);
    g.fillStyle(shade(p.stone)).fillRect(676, 30, 26, BACK - 30);
    g.lineStyle(STYLE.outline, shade(p.stone, 0.45)).strokeRect(562, 30, 140, BACK - 30);
    g.fillStyle(p.block).fillRoundedRect(548, 16, 168, 26, 8);
    g.fillStyle(p.accent);
    for (let y = 66; y < BACK - 90; y += 56) for (let x = 578; x < 680; x += 36) g.fillRoundedRect(x, y, 20, 30, 8);
    g.fillStyle(shade(p.wood)).fillRoundedRect(DOOR - 24, BACK - 66, 48, 66, { tl: 22, tr: 22, bl: 0, br: 0 });
  }

  private place(): void {
    const t = this.elapsed;
    const TIPTOE = [THIEF_AT, 6400];
    const SCOOP = [6400, 8200];
    const RUN = [8600, 10600];
    const CLIMB = [10600, 12400];
    const offstage = -(this.scale.width - STAGE) / 2 - 90; // just past the left edge of any screen

    // The thief tiptoes in, scoops the coins, runs to the building and climbs it.
    let x = lerp(offstage, 262, span(t, TIPTOE[0], TIPTOE[1]));
    let y = FRONT;
    if (t < TIPTOE[1]) y -= Math.abs(Math.sin(t / 190)) * 13;
    else if (t < SCOOP[1]) y -= Math.abs(Math.sin(t / 140)) * 5;
    else if (t < RUN[1]) {
      x = lerp(262, DOOR, span(t, RUN[0], RUN[1]));
      y = lerp(FRONT, BACK, span(t, RUN[1] - 500, RUN[1])) - Math.abs(Math.sin(t / 90)) * 8;
    } else {
      x = DOOR - 14 + Math.sin(t / 150) * 8;
      y = lerp(BACK, -40, span(t, CLIMB[0], CLIMB[1]));
    }
    this.thief.setPosition(x, y).setScale(t > SCOOP[0] && t < SCOOP[1] ? 1 + Math.abs(Math.sin(t / 140)) * 0.08 : 1);

    // Each coin bobs over its owner, then flies to the sack.
    this.coins.forEach((coin, i) => {
      const fly = span(t, SCOOP[0] + i * 230, SCOOP[0] + i * 230 + 600);
      const homeY = BACK - 108 + Math.sin(t / 250 + i) * 5;
      coin.setPosition(
        lerp(FOLK_X[i], x - 34, fly),
        lerp(homeY, y - 46, fly) - Math.sin(fly * Math.PI) * 70,
      );
      coin.setVisible(fly < 1);
      const upset = fly >= 1;
      this.alarms[i].setVisible(upset);
      this.folk[i].y = BACK + 6 - (upset ? Math.abs(Math.sin(t / 160 + i)) * 12 : Math.abs(Math.sin(t / 500 + i)) * 3);
    });

    // The hero sets off after the thief.
    const run = span(t, 9600, 12300);
    const up = span(t, 12300, 14200);
    this.hero.running = run > 0 && run < 1;
    this.hero.container.setPosition(
      up > 0 ? DOOR + 10 + Math.sin(t / 150) * 8 : lerp(offstage, DOOR, run),
      up > 0 ? lerp(BACK, 120, up) : lerp(FRONT, BACK, span(run, 0.75, 1)) - (this.hero.running ? Math.abs(Math.sin(t / 90)) * 8 : 0),
    );

    const line =
      t < TIPTOE[0] ? `Payday in ${NAMES.town}!`
      : t < SCOOP[0] ? 'Tiptoe... tiptoe...'
      : t < 10_000 ? 'Hey! Our coins!'
      : 'After that rascal!';
    if (this.words.text !== line) this.words.setText(line);
    this.caption.setVisible(true);
  }

  protected resized(): void {
    this.refresh();
  }

  protected tick(delta: number): void {
    this.elapsed += delta;
    // Watched to the end: fly over the race course too. Skip goes straight to the race.
    if (this.elapsed >= CONFIG.menu.introMs) return this.goNext(withPeek(nextStop()));
    audio.playMusic(this.music());
    this.place();
  }
}
