/** The title screen: the hero chases the thief over a hill while coins bounce. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { defaultHero } from '../../rules/newGame';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { largeCoin } from '../art/propArt';
import { effectsLabel, muteLabel, musicLabel, useSoundControl, type SoundControlId } from '../audio/controls';
import { SCENE } from '../flow';
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { MenuScene } from '../ui/MenuScene';
import { ground, hills, knoll, sky } from '../ui/scenery';
import { BUTTON, panel, text } from '../ui/widgets';

const GROUND = 430;
const CHASE_PX_PER_MS = 0.15;

export class TitleScene extends MenuScene {
  private elapsed = 0;
  private thief!: Phaser.GameObjects.Image;
  private hero!: HeroPreview;
  private coins: Phaser.GameObjects.Image[] = [];
  private soundOpen = false;

  constructor() {
    super(SCENE.title);
  }

  protected setup(): void {
    this.elapsed = 2600; // start with the chase already on screen
    this.soundOpen = false;
  }

  protected back(): void {
    if (this.soundOpen) this.showSound(false);
  }

  protected build(): void {
    const { width } = this.scale;
    sky(this, 'meadow');
    hills(this, 'meadow', GROUND, 0, width, [
      { id: 'isle', x: width - 150, scale: 0.72, up: 165 },
      { id: 'treeHouse', x: 120, scale: 0.92 },
      { id: 'cliff', x: width - 110, scale: 0.66 },
    ]);
    knoll(this, width / 2, GROUND + 40, width * 0.75, 210);
    ground(this, 'meadow', GROUND);

    this.logo(width / 2, 100);
    text(this, width / 2, 176, `Win back ${NAMES.town}'s coins!`, 27, { color: '#ffffff', stroke: '#1a1c4a', strokeThickness: 7 });

    const coinKey = largeCoin(this, 1.5);
    this.coins = [0, 1, 2].map(() => this.add.image(0, 0, coinKey));
    this.thief = this.add.image(0, 0, largeCharacter(this, CHARACTER_KEYS.thief, 2)).setOrigin(0.5, 1);
    this.hero = drawHeroPreview(this, defaultHero(), 0, 0, 2);
    this.hero.running = true;
    this.place();

    this.button({
      id: 'play', label: 'Play', x: width / 2, y: 486, w: 260, h: 76, size: 38, colour: BUTTON.go,
      onPress: () => this.goScene(SCENE.slots),
    });
    this.button({ id: 'sound', label: 'Sound', x: 90, y: 486, w: 148, onPress: () => this.showSound(true) });
    text(this, width - 12, CONFIG.view.height - 14, 'Made with shapes and code', 15, { color: '#ffffff' }).setOrigin(1, 0.5);
    if (this.soundOpen) this.buildSound();
  }

  /** The game's name in warm, shining letters with a soft light behind them. */
  private logo(x: number, y: number): void {
    this.add.image(x, y + 4, 'soft-glow').setDisplaySize(760, 250).setTint(0xffd080).setAlpha(0.7);
    const title = text(this, x, y, NAMES.gameTitle, 92, { color: '#ffffff', stroke: '#2a1a5e', strokeThickness: 16 });
    const h = title.height;
    const fill = title.context.createLinearGradient(0, h * 0.2, 0, h * 0.82);
    // A bright upper half with a crisp turn in the middle, like polished enamel.
    for (const [at, colour] of [[0, '#ffffff'], [0.42, '#ffeaa8'], [0.52, '#ffb04a'], [0.8, '#ff7a4a'], [1, '#ffb27a']] as const) fill.addColorStop(at, colour);
    title.setFill(fill as unknown as string).setShadow(0, 8, '#150f3a', 6, true, false);
  }

  private showSound(open: boolean): void {
    this.soundOpen = open;
    this.focusId = open ? 'music-up' : 'sound';
    this.refresh();
  }

  /** The sound row, on a panel over the title. */
  private buildSound(): void {
    const { width, height } = this.scale;
    this.items = []; // only the panel can be used while it is open
    this.add.rectangle(0, 0, width, height, 0x0c1524, 0.65).setOrigin(0).setInteractive();
    panel(this, width / 2, height / 2, 460, 440);
    text(this, width / 2, 90, 'Sound', 38);
    const use = (id: SoundControlId): void => {
      useSoundControl(id);
      this.refresh();
    };
    const row = (y: number, id: 'music' | 'effects', label: string): void => {
      text(this, width / 2, y, label, 27);
      this.button({ id: `${id}-down`, label: '-', x: width / 2 - 150, y, w: 84, size: 36, colour: BUTTON.warm, onPress: () => use(`${id}-down`) });
      this.button({ id: `${id}-up`, label: '+', x: width / 2 + 150, y, w: 84, size: 36, colour: BUTTON.warm, onPress: () => use(`${id}-up`) });
    };
    row(176, 'music', musicLabel());
    row(262, 'effects', effectsLabel());
    this.button({ id: 'mute', label: muteLabel(), x: width / 2, y: 348, w: 240, onPress: () => use('mute') });
    this.button({ id: 'sound-done', label: 'Done', x: width / 2, y: 434, w: 240, colour: BUTTON.go, onPress: () => this.showSound(false) });
  }

  /** Feet height on the hill at x. */
  private hillY(x: number): number {
    const { width } = this.scale;
    const t = (x - width / 2) / (width * 0.375);
    const top = Math.abs(t) < 1 ? GROUND + 40 - 105 * Math.sqrt(1 - t * t) : GROUND;
    return Math.min(GROUND, top) + 4;
  }

  private place(): void {
    const span = this.scale.width + 420;
    const lead = (this.elapsed * CHASE_PX_PER_MS) % span;
    const hop = (offset: number): number => Math.abs(Math.sin(this.elapsed / 110 + offset)) * 7;
    const thiefX = lead - 40;
    const heroX = thiefX - 210;
    this.thief.setPosition(thiefX, this.hillY(thiefX) - hop(0));
    this.hero.container.setPosition(heroX, this.hillY(heroX) - hop(1.4));
    this.coins.forEach((coin, i) => {
      const x = thiefX - 62 - i * 42;
      coin.setPosition(x, this.hillY(x) - 24 - Math.abs(Math.sin(this.elapsed / 230 + i * 1.3)) * 52);
    });
  }

  protected tick(delta: number): void {
    this.elapsed += delta;
    this.place();
  }
}
