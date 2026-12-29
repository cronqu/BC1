/**
 * The end of the game: the hero brings the coins home, the townspeople get theirs back with the
 * thief's help, then the final stats, the credits and the last two buttons. The steps are data in
 * victory.ts; the drawing is in victoryArt.ts. Everything on stage is worked out from the step and
 * the time spent in it, so a change of screen size redraws it where it was.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { largeCoin } from '../art/propArt';
import { audio, type TrackId } from '../audio';
import { SCENE } from '../flow';
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { BUTTON, panel, text } from '../ui/widgets';
import { FOLK_STEPS, lineAt, statRows, victorySteps, type VictoryStep } from './victory';
import {
  BACK, FRONT, boat, bun, calm, clock, coinPile, confetti, daisy, drawSquare, heart, piggy, sack, statIcon,
} from './victoryArt';

const V = CONFIG.victory;
const STAGE = 720;
const FOLK_X = [292, 386, 480, 574, 668];
const HERO_X = 62;
const SACK_X = 138;
const NIB_HOME = 220;
/** When things happen within a hand-back step, in milliseconds. */
const WALK = [250, 1200] as const;
const GIVE = [1200, 1200 + V.coinFlightMs] as const;
const HOME = [3100, 4100] as const;

const span = (t: number, a: number, b: number): number => Phaser.Math.Clamp((t - a) / (b - a), 0, 1);
const lerp = Phaser.Math.Linear;
/** A hop: up and down again, `n` times a second or so. */
const hop = (t: number, rate: number, height: number): number => -Math.abs(Math.sin(t / rate)) * calm(height);

export class VictoryScene extends MenuScene {
  private steps: VictoryStep[] = [];
  private index = 0;
  private elapsed = 0;
  /** Time since the scene began, for things that never stop moving. */
  private clockMs = 0;

  private folk: Phaser.GameObjects.Image[] = [];
  private piles: Phaser.GameObjects.Container[] = [];
  private coins: Phaser.GameObjects.Image[] = [];
  private thief!: Phaser.GameObjects.Image;
  private hero!: HeroPreview;
  private bag!: Phaser.GameObjects.Container;
  /** What each townsperson's reaction is made of. */
  private buns: Phaser.GameObjects.Container[] = [];
  private townClock!: Phaser.GameObjects.Container;
  private daisies: Phaser.GameObjects.Container[] = [];
  private ferry!: Phaser.GameObjects.Container;
  private piggyBank!: Phaser.GameObjects.Container;
  private hearts: Phaser.GameObjects.Container[] = [];
  private icons: Phaser.GameObjects.Container[] = [];
  private paper!: Phaser.GameObjects.Graphics;
  private words: Phaser.GameObjects.Text | null = null;
  private captionBox: Phaser.GameObjects.Container | null = null;

  constructor() {
    super(SCENE.victory);
  }

  protected setup(): void {
    this.steps = victorySteps(session.state.hero.name);
    this.index = 0;
    this.elapsed = 0;
    this.clockMs = 0;
    this.scene.stop(SCENE.hud);
    this.scene.stop(SCENE.pads);
    session.save('auto'); // the finished game is kept in its slot from here on
    // A tap anywhere moves on one step. The last step has buttons instead.
    this.input.on(Phaser.Input.Events.POINTER_UP, this.advance, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off(Phaser.Input.Events.POINTER_UP, this.advance, this));
  }

  protected music(): TrackId {
    return 'victory';
  }

  private get step(): VictoryStep {
    return this.steps[this.index];
  }

  private advance(): void {
    if (this.step.id === 'end' || this.elapsed < V.pressAfterMs) return;
    this.index += 1;
    this.elapsed = 0;
    if (this.step.id === 'cheer') audio.jingle('win');
    this.refresh();
  }

  /** Back to the title. The finished game stays in its slot. */
  private leave(): void {
    if (this.elapsed < V.buttonsAfterMs) return;
    session.leaveGame();
    this.goScene(SCENE.title);
  }

  protected handleKey(event: KeyboardEvent): boolean {
    const press = event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space';
    if (!press) return false;
    // On the last step the keys press the buttons, once mashing from earlier steps has died down.
    if (this.step.id === 'end') return event.repeat || this.elapsed < V.buttonsAfterMs;
    if (!event.repeat) this.advance();
    return true;
  }

  protected debugInfo(): Record<string, unknown> {
    return {
      step: this.step.id,
      index: this.index,
      count: this.steps.length,
      elapsed: this.elapsed,
      caption: lineAt(this.step, this.elapsed),
      stats: statRows(session.state.stats).map((r) => [r.label, r.value]),
      given: FOLK_STEPS.filter((_, i) => this.hasCoins(i)).length,
    };
  }

  // ----- Drawing -----

  protected build(): void {
    const { width, height } = this.scale;
    const before = this.children.length;
    drawSquare(this);
    this.drawFolk();
    this.drawReactions();
    this.bag = sack(this);
    this.thief = this.add.image(0, 0, largeCharacter(this, CHARACTER_KEYS.thief, 1.9)).setOrigin(0.5, 1);
    this.hero = drawHeroPreview(this, session.state.hero, 0, 0, 2, 'town');
    const coinKey = largeCoin(this, 1.2);
    this.coins = [0, 1, 2].map(() => this.add.image(0, 0, coinKey));
    this.hearts = [0, 1, 2, 3, 4].map(() => heart(this));
    this.paper = this.add.graphics();
    this.words = null;
    this.captionBox = null;
    this.icons = [];

    if (this.step.id === 'stats') this.statsCard();
    else if (this.step.id === 'credits') this.creditsCard();
    else if (this.step.id === 'end') this.endCard();
    else this.caption();

    const stage = this.add.container(0, 0, this.children.list.slice(before) as Phaser.GameObjects.GameObject[]);
    stage.x = (width - STAGE) / 2;

    // The same slim bars as the other stories.
    this.add.rectangle(0, 0, width, 20, 0x0c1524).setOrigin(0);
    this.add.rectangle(0, height - 20, width, 20, 0x0c1524).setOrigin(0);
    this.stageButtons();
    this.place();
  }

  private drawFolk(): void {
    this.folk = CHARACTER_KEYS.townspeople.map((key, i) =>
      this.add.image(FOLK_X[i], BACK, largeCharacter(this, key, 1.9)).setOrigin(0.5, 1),
    );
    this.piles = FOLK_X.map((x) => coinPile(this).setPosition(x + 30, BACK + 10));
  }

  private drawReactions(): void {
    this.buns = [bun(this), bun(this)];
    this.townClock = clock(this);
    this.daisies = [0xfdf6f0, 0xff9ec0, 0xc99aff, 0xfdf6f0].map((petals) => daisy(this, petals));
    this.ferry = boat(this);
    this.piggyBank = piggy(this);
  }

  /** Buttons sit on the screen itself, above the stage. */
  private stageButtons(): void {
    const { width } = this.scale;
    const id = this.step.id;
    const next = (x: number, y: number, w: number, colour: number): void => {
      this.button({ id: 'next', label: 'Next', x, y, w, colour, onPress: () => this.advance() });
    };
    if (id === 'stats' || id === 'credits') next(width / 2, 392, 220, BUTTON.go);
    else if (id === 'end') {
      this.button({ id: 'again', label: 'Play again', x: width / 2 - 122, y: 188, w: 224, colour: BUTTON.go, onPress: () => this.leave() });
      this.button({ id: 'title', label: 'Back to title', x: width / 2 + 122, y: 188, w: 224, onPress: () => this.leave() });
    } else next(width - 76, 50, 124, BUTTON.plain);
  }

  private caption(): void {
    const back = panel(this, 0, 0, 600, 72);
    this.words = text(this, 0, -2, '', 26, { wordWrap: { width: 570 } });
    this.captionBox = this.add.container(STAGE / 2, 124, [back, this.words]);
  }

  private statsCard(): void {
    panel(this, STAGE / 2, 238, 470, 396);
    text(this, STAGE / 2, 78, 'Your adventure', 40);
    statRows(session.state.stats).forEach(({ id, label, value }, i) => {
      const y = 146 + i * 72;
      const icon = statIcon(this, id).setPosition(STAGE / 2 - 150, y + 26);
      this.icons.push(icon);
      text(this, STAGE / 2 - 96, y - 17, label, 21, { color: '#55607a' }).setOrigin(0, 0.5);
      text(this, STAGE / 2 - 96, y + 14, value, 37).setOrigin(0, 0.5);
    });
  }

  private creditsCard(): void {
    panel(this, STAGE / 2, 238, 470, 396);
    const middle = STAGE / 2;
    text(this, middle, 108, NAMES.gameTitle, 62, { color: '#ffffff', stroke: '#2a1a5e', strokeThickness: 12 });
    text(this, middle, 184, 'Made with Phaser', 26, { color: '#55607a' });
    text(this, middle, 250, 'Thank you for playing!', 34);
    text(this, middle, 310, `All of ${NAMES.town} is cheering for you.`, 21, { wordWrap: { width: 430 } });
  }

  private endCard(): void {
    panel(this, STAGE / 2, 148, 520, 200);
    text(this, STAGE / 2, 100, 'The End', 46);
  }

  /** The step in which townsperson i gets their coins back. */
  private folkStep(i: number): number {
    return this.steps.findIndex((s) => s.id === FOLK_STEPS[i]);
  }

  /** How long townsperson i has had their coins, in ms. Null while they are still waiting. */
  private since(i: number): number | null {
    const at = this.folkStep(i);
    if (this.index < at) return null;
    if (this.index > at) return this.clockMs;
    return this.elapsed >= GIVE[1] ? this.elapsed - GIVE[1] : null;
  }

  private hasCoins(i: number): boolean {
    return this.since(i) !== null;
  }

  private place(): void {
    this.placeFolk();
    this.placeHeroAndThief();
    this.placeCoins();
    this.placeExtras();
    if (this.words && this.captionBox) {
      const line = lineAt(this.step, this.elapsed);
      if (this.words.text !== line) this.words.setText(line);
      this.captionBox.setVisible(line !== '');
    }
  }

  /** Each townsperson is happy in their own way. */
  private placeFolk(): void {
    const t = this.clockMs;
    const party = this.index >= this.steps.findIndex((s) => s.id === 'cheer');
    this.folk.forEach((person, i) => {
      const had = this.since(i);
      const busy = this.index === this.folkStep(i) && had !== null;
      let y = BACK;
      let angle = 0;
      let [sx, sy] = [1, 1];
      if (had === null) y += Math.sin(t / 520 + i * 1.7) * calm(2); // waiting, hopefully
      else if (i === 0) y += hop(had, 190, busy ? 20 : 4); // Marnie bounces
      else if (i === 1) angle = Math.sin(had / 260) * calm(busy ? 9 : 2); // Old Fennick rocks side to side
      else if (i === 2) sy = 1 - Math.max(0, Math.sin(had / 300)) * calm(busy ? 0.1 : 0.02); // Dot curtsies
      else if (i === 3) {
        angle = busy ? -calm(8) + Math.sin(had / 130) * calm(5) : 0; // Bashir leans back and waves
        y += hop(had, 420, 3);
      } else {
        y += hop(had, 230, busy ? 36 : 7); // Little Wren jumps highest
        if (busy && had < 900 && calm(1) > 0) sx = Math.cos((had / 900) * Math.PI * 2); // and spins
      }
      if (party) y += hop(t + i * 260, 210, 12);
      person.setPosition(FOLK_X[i], y).setAngle(angle).setScale(sx, sy);
      this.piles[i].setVisible(had !== null);
    });
  }

  private placeHeroAndThief(): void {
    const id = this.step.id;
    const t = this.elapsed;
    const card = id === 'stats' || id === 'credits' || id === 'end';
    const folk = FOLK_STEPS.indexOf(id as (typeof FOLK_STEPS)[number]);
    const off = -(this.scale.width - STAGE) / 2 - 80; // just past the left edge

    let heroX = card ? 36 : HERO_X;
    let heroY = FRONT;
    let bagX = SACK_X;
    let thiefX = card ? 690 : NIB_HOME;
    let thiefY = FRONT;
    let facing = 1;
    let droop = 0;
    this.hero.running = false;

    if (id === 'arrive') {
      const walk = span(t, 0, 1900);
      heroX = lerp(off, HERO_X, walk);
      bagX = lerp(off + 76, SACK_X, walk);
      this.hero.running = walk < 1;
      if (this.hero.running) heroY += hop(t, 100, 7);
      const shuffle = span(t, 500, 2600);
      thiefX = lerp(off, NIB_HOME, shuffle);
      if (shuffle < 1) thiefY += hop(t, 170, 4);
    } else if (id === 'sorry') {
      // Nib hangs their head, then cheers up.
      droop = 1 - span(t, V.stepMs / 2, V.stepMs / 2 + 300);
      if (t > V.stepMs / 2) thiefY += hop(t - V.stepMs / 2, 190, 14);
    } else if (folk >= 0) {
      const x = FOLK_X[folk] - 24;
      thiefX = t < HOME[0] ? lerp(NIB_HOME, x, span(t, ...WALK)) : lerp(x, NIB_HOME, span(t, ...HOME));
      const walking = (t > WALK[0] && t < WALK[1]) || (t > HOME[0] && t < HOME[1]);
      if (walking) thiefY += hop(t, 95, 9);
      if (t > HOME[0] && t < HOME[1]) facing = -1;
      if (t < 500) heroY += hop(t, 160, 12);
    } else if (id === 'bun') {
      thiefX = NIB_HOME + 40;
      if (t > V.stepMs / 2) thiefY += hop(t, 180, 16);
    } else if (id === 'cheer' || card) {
      heroY += hop(this.clockMs, 230, 16);
      thiefY += hop(this.clockMs + 350, 230, 14);
      if (card) facing = -1;
    }

    this.hero.container.setPosition(heroX, heroY);
    this.bag.setPosition(bagX, FRONT + 2).setVisible(!card && id !== 'cheer' && id !== 'bun');
    this.thief
      .setPosition(thiefX, thiefY)
      .setFlipX(facing < 0)
      .setAngle(droop * 7)
      .setScale(1, 1 - droop * 0.08);
  }

  /** Three coins travel from the sack to the thief, then up to their owner. */
  private placeCoins(): void {
    const folk = FOLK_STEPS.indexOf(this.step.id as (typeof FOLK_STEPS)[number]);
    const t = this.elapsed;
    this.coins.forEach((coin, i) => {
      coin.setVisible(false);
      if (folk < 0 || t >= GIVE[1]) return;
      const carried = { x: this.thief.x + (i - 1) * 17, y: this.thief.y - 112 - (i === 1 ? 10 : 0) };
      const take = span(t, i * 60, i * 60 + 260);
      const give = span(t, GIVE[0] + i * 70, GIVE[1]);
      if (give > 0) {
        coin.setPosition(
          lerp(carried.x, FOLK_X[folk] + 30 + (i - 1) * 10, give),
          lerp(carried.y, BACK - 8, give) - Math.sin(give * Math.PI) * 90,
        );
      } else {
        coin.setPosition(lerp(SACK_X, carried.x, take), lerp(FRONT - 70, carried.y, take) - Math.sin(take * Math.PI) * 30);
      }
      coin.setVisible(true);
    });
  }

  /** The buns, clock, daisies, boat, piggy bank, hearts and confetti. */
  private placeExtras(): void {
    const t = this.clockMs;
    const id = this.step.id;
    const at = (name: string): number => this.steps.findIndex((s) => s.id === name);
    const [marnie, fennick, dot, bashir, wren] = [0, 1, 2, 3, 4].map((i) => this.since(i));
    /** Pops in over a third of a second. */
    const pop = (box: Phaser.GameObjects.Container, had: number | null, delay = 0, size = 1): void => {
      const k = had === null ? 0 : span(had, delay, delay + 320);
      box.setVisible(k > 0).setScale(Phaser.Math.Easing.Back.Out(k) * size);
    };

    pop(this.buns[0], marnie);
    this.buns[0].setPosition(FOLK_X[0] - 40, BACK - 82 + Math.sin(t / 300) * calm(3));
    // Nib's own bun: it flies over from Marnie and stays with Nib.
    const bunAt = at('bun');
    const fly = this.index > bunAt ? 1 : this.index === bunAt ? span(this.elapsed, 500, 1500) : 0;
    this.buns[1]
      .setVisible(this.index >= bunAt && id !== 'stats' && id !== 'credits')
      .setPosition(
        lerp(FOLK_X[0] - 40, this.thief.x + 46, fly),
        lerp(BACK - 82, this.thief.y - 26, fly) - Math.sin(fly * Math.PI) * 60,
      );

    pop(this.townClock, fennick);
    this.townClock.setPosition(FOLK_X[1], BACK - 108);
    (this.townClock.list[1] as Phaser.GameObjects.Rectangle).rotation = t / 320;
    (this.townClock.list[2] as Phaser.GameObjects.Rectangle).rotation = t / 3800;

    this.daisies.forEach((flower, i) => {
      pop(flower, dot, i * 260);
      flower.setPosition(FOLK_X[2] + [-40, -20, 14, 44][i], BACK + [14, 22, 24, 12][i]).setAngle(Math.sin(t / 380 + i) * calm(6));
    });

    pop(this.ferry, bashir);
    this.ferry.setPosition(FOLK_X[3] + Math.sin(t / 600) * calm(10), BACK - 108 + Math.sin(t / 260) * calm(4)).setAngle(Math.sin(t / 320) * calm(7));

    pop(this.piggyBank, wren);
    this.piggyBank.setPosition(FOLK_X[4] - 46, BACK + 2 + (id === 'wren' && wren !== null ? hop(wren, 170, 12) : 0));

    // Hearts float up: from whoever has just been given something, and from everyone at the party.
    const folk = FOLK_STEPS.indexOf(id as (typeof FOLK_STEPS)[number]);
    this.hearts.forEach((h, i) => {
      let from: [number, number] | null = null;
      let age = 0;
      if (folk >= 0 && i < 2 && this.since(folk) !== null) {
        from = [FOLK_X[folk] + (i ? 40 : -44), BACK - 70];
        age = this.since(folk)! - i * 350;
      } else if (id === 'bun' && i === 0 && this.elapsed > 1500) {
        from = [this.thief.x, this.thief.y - 118];
        age = this.elapsed - 1500;
      } else if (id === 'cheer') {
        from = [FOLK_X[i] + 20, BACK - 112];
        age = this.elapsed + i * 330;
      }
      const k = (age % 1400) / 1400;
      h.setVisible(from !== null && age >= 0);
      if (from) h.setPosition(from[0] + Math.sin(k * 6 + i) * calm(6), from[1] - k * calm(46)).setAlpha(1 - k * k);
    });

    const party = id === 'cheer' || id === 'stats' || id === 'end';
    this.paper.setVisible(party);
    if (party) confetti(this.paper, t, this.scale.width);

    for (const icon of this.icons) {
      if (icon.list.length < 3) continue; // only the clock has hands
      (icon.list[1] as Phaser.GameObjects.Rectangle).rotation = t / 600;
      (icon.list[2] as Phaser.GameObjects.Rectangle).rotation = t / 7200;
    }
  }

  protected tick(delta: number): void {
    const before = this.elapsed;
    this.elapsed += delta;
    this.clockMs += delta;
    const crossed = (at: number): boolean => before < at && this.elapsed >= at;
    if (FOLK_STEPS.some((id) => id === this.step.id) && crossed(GIVE[1])) audio.sfx('coin');
    if (this.step.ms !== null && this.elapsed >= this.step.ms) return this.advance();
    this.place();
  }
}
