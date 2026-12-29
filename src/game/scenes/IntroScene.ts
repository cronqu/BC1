/**
 * The opening story, told with almost no words: the thief scoops up the town's coins
 * and the hero gives chase. Everything is worked out from the time passed.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { largeCoin } from '../art/propArt';
import { cottage } from '../art/backdrop';
import { canvasTexture, grain, litWindow } from '../art/canvas';
import { decorTexture } from '../art/decorArt';
import { awning } from '../art/landmarks';
import { PALETTES, STYLE } from '../art/style';
import { audio, type TrackId } from '../audio';
import { SCENE, nextStop, withPeek } from '../flow';
import { calm } from '../motion';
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
    hills(this, 'town', 360, -EDGE, STAGE + EDGE, [
      { id: 'balloon', x: 210, scale: 0.8, up: 210 }, { id: 'clockTower', x: 470, scale: 0.8 }, { id: 'domeHall', x: 70, scale: 0.72 },
      { id: 'rooftops', x: -190, scale: 0.85 }, { id: 'rooftops', x: 900, scale: 0.9, flip: true }, { id: 'balloon', x: 830, scale: 0.6, up: 270 },
    ]);
    ground(this, 'town', BACK, -EDGE, STAGE + EDGE);
    this.drawTown();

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
    const house = (x: number, w: number, h: number, wall: number, roof: number): void => {
      const [pw, ph] = [w + 60, h + 110];
      const key = canvasTexture(this, `town-house-${x}`, pw, ph, (c) => {
        cottage(c, 30, ph, w, h, { wall, roof, warm: p.warm, rim: 0xffb08a, lit: 0.75 }, w + h);
        awning(c, 30 + w / 2 - 26, ph - 58, 52, 11, 0xa84068, 0xe0b0a0);
        litWindow(c, 30 + w / 2 - 13, ph - 42, 26, 50, p.warm, 0x3a2358);
        grain(c, pw, ph, 0.1);
      });
      this.add.image(x - 30, BACK + 4, key).setOrigin(0, 1);
    };
    house(-200, 120, 110, 0x7a4f86, 0x2a6a78);
    house(-30, 110, 130, 0x9a5a7a, 0x4a2f6e);
    house(150, 128, 100, 0x5f5a94, 0x8a3f5e);
    house(360, 116, 140, 0x8a5080, 0x2a6a78);
    house(860, 120, 110, 0x7a4f86, 0x8a3f5e);
    // The tall building the thief runs to.
    this.add.image(DOOR, BACK + 5, decorTexture(this, 'town', 'tower')).setOrigin(0.5, 1).setScale(0.94);
    for (const x of [95, 214, 418, DOOR]) this.add.image(x, BACK + 6, 'soft-glow').setDisplaySize(170, 34).setTint(STYLE.lamplight).setAlpha(0.6);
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
    if (t < TIPTOE[1]) y -= calm(Math.abs(Math.sin(t / 190)) * 13);
    else if (t < SCOOP[1]) y -= calm(Math.abs(Math.sin(t / 140)) * 5);
    else if (t < RUN[1]) {
      x = lerp(262, DOOR, span(t, RUN[0], RUN[1]));
      y = lerp(FRONT, BACK, span(t, RUN[1] - 500, RUN[1])) - calm(Math.abs(Math.sin(t / 90)) * 8);
    } else {
      x = DOOR - 14 + calm(Math.sin(t / 150) * 8);
      y = lerp(BACK, -40, span(t, CLIMB[0], CLIMB[1]));
    }
    this.thief.setPosition(x, y).setScale(t > SCOOP[0] && t < SCOOP[1] ? 1 + calm(Math.abs(Math.sin(t / 140)) * 0.08) : 1);

    // Each coin bobs over its owner, then flies to the sack.
    this.coins.forEach((coin, i) => {
      const fly = span(t, SCOOP[0] + i * 230, SCOOP[0] + i * 230 + 600);
      const homeY = BACK - 108 + calm(Math.sin(t / 250 + i) * 5);
      coin.setPosition(
        lerp(FOLK_X[i], x - 34, fly),
        lerp(homeY, y - 46, fly) - Math.sin(fly * Math.PI) * 70,
      );
      coin.setVisible(fly < 1);
      const upset = fly >= 1;
      this.alarms[i].setVisible(upset);
      this.folk[i].y = BACK + 6 - calm(upset ? Math.abs(Math.sin(t / 160 + i)) * 12 : Math.abs(Math.sin(t / 500 + i)) * 3);
    });

    // The hero sets off after the thief.
    const run = span(t, 9600, 12300);
    const up = span(t, 12300, 14200);
    this.hero.running = run > 0 && run < 1;
    this.hero.container.setPosition(
      up > 0 ? DOOR + 10 + calm(Math.sin(t / 150) * 8) : lerp(offstage, DOOR, run),
      up > 0 ? lerp(BACK, 120, up) : lerp(FRONT, BACK, span(run, 0.75, 1)) - (this.hero.running ? calm(Math.abs(Math.sin(t / 90)) * 8) : 0),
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
