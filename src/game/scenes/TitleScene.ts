/** The title screen: the hero chases the thief over a hill while coins bounce. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { defaultHero } from '../../rules/newGame';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { largeCoin } from '../art/propArt';
import { SCENE } from '../flow';
import { calm, reducedMotion } from '../motion';
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { MenuScene } from '../ui/MenuScene';
import { SettingsPanel } from '../ui/SettingsPanel';
import { ground, hills, knoll, sky } from '../ui/scenery';
import { BUTTON, text } from '../ui/widgets';

const GROUND = 430;
const CHASE_PX_PER_MS = 0.15;
/** How far into the chase the screen opens, and what it shows with reduced motion. */
const CHASE_STILL_MS = 2600;

export class TitleScene extends MenuScene {
  private elapsed = 0;
  private thief!: Phaser.GameObjects.Image;
  private hero!: HeroPreview;
  private coins: Phaser.GameObjects.Image[] = [];
  private settings: SettingsPanel | null = null;

  constructor() {
    super(SCENE.title);
  }

  protected setup(): void {
    this.elapsed = CHASE_STILL_MS; // start with the chase already on screen
    this.settings = null;
    this.events.once('shutdown', () => this.settings?.destroy());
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
    this.place();

    this.button({
      id: 'play', label: 'Play', x: width / 2, y: 486, w: 260, h: 76, size: 38, colour: BUTTON.go,
      onPress: () => this.goScene(SCENE.slots),
    });
    this.button({ id: 'settings', label: 'Settings', x: 90, y: 486, w: 148, h: 82, onPress: () => this.openSettings() });
    text(this, width - 12, CONFIG.view.height - 14, 'Made with shapes and code', 15, { color: '#ffffff' }).setOrigin(1, 0.5);
    if (this.settings) {
      this.items = [];
      this.settings.redraw();
      this.settings.update();
    }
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

  private openSettings(): void {
    this.settings = new SettingsPanel(this, () => this.closeSettings(), () => this.covered);
    this.refresh(); // the title's own buttons stand down while the panel is open
  }

  private closeSettings(): void {
    this.settings?.destroy();
    this.settings = null;
    this.focusId = 'settings';
    this.refresh();
  }

  update(time: number, delta: number): void {
    super.update(time, delta);
    this.settings?.update();
  }

  /** While the settings are open the keys are theirs. */
  protected handleKey(): boolean {
    return this.settings !== null;
  }

  protected debugInfo(): Record<string, unknown> {
    if (!this.settings) return {};
    const { buttons, focus } = this.settings.snapshot();
    return { buttons, focus };
  }

  /** Feet height on the hill at x. */
  private hillY(x: number): number {
    const { width } = this.scale;
    const t = (x - width / 2) / (width * 0.375);
    const top = Math.abs(t) < 1 ? GROUND + 40 - 105 * Math.sqrt(1 - t * t) : GROUND;
    return Math.min(GROUND, top) + 4;
  }

  private place(): void {
    // Reduced motion: a still picture of the chase, with nobody hopping and no coin bouncing.
    const at = reducedMotion() ? CHASE_STILL_MS : this.elapsed;
    this.hero.running = !reducedMotion();
    const span = this.scale.width + 420;
    const lead = (at * CHASE_PX_PER_MS) % span;
    const hop = (offset: number): number => calm(Math.abs(Math.sin(at / 110 + offset)) * 7);
    const thiefX = lead - 40;
    const heroX = thiefX - 210;
    this.thief.setPosition(thiefX, this.hillY(thiefX) - hop(0));
    this.hero.container.setPosition(heroX, this.hillY(heroX) - hop(1.4));
    this.coins.forEach((coin, i) => {
      const x = thiefX - 62 - i * 42;
      coin.setPosition(x, this.hillY(x) - 24 - calm(Math.abs(Math.sin(at / 230 + i * 1.3)) * 52));
    });
  }

  protected tick(delta: number): void {
    this.elapsed += delta;
    this.place();
  }
}
