/** The title screen: the hero chases the thief over a hill while coins bounce. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { defaultHero } from '../../rules/newGame';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { largeCoin } from '../art/propArt';
import { effectsLabel, muteLabel, musicLabel, useSoundControl, type SoundControlId } from '../audio/controls';
import { PALETTES, shade } from '../art/style';
import { SCENE } from '../flow';
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { MenuScene } from '../ui/MenuScene';
import { ground, hills, sky } from '../ui/scenery';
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
    hills(this, 'meadow', GROUND);
    const g = this.add.graphics();
    g.fillStyle(PALETTES.meadow.groundTop).fillEllipse(width / 2, GROUND + 40, width * 0.75, 210);
    g.fillStyle(shade(PALETTES.meadow.groundTop, 0.08)).fillEllipse(width / 2 + 40, GROUND + 70, width * 0.55, 160);
    ground(this, 'meadow', GROUND);

    text(this, width / 2, 100, NAMES.gameTitle, 92, {
      color: '#ffffff', stroke: '#1d2433', strokeThickness: 14,
    }).setShadow(0, 8, '#1d2433', 0, true, false);
    text(this, width / 2, 172, `Win back ${NAMES.town}'s coins!`, 27);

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
