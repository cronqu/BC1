/** Shown when the next part of the game is not built yet. */
import { session } from '../session';
import { SCENE } from '../flow';
import { NAMES } from '../../names';
import { currentWorld, isGameComplete } from '../../rules';
import { drawHeroPreview } from '../player/HeroView';
import { MenuScene } from '../ui/MenuScene';
import { ground, hills, sky } from '../ui/scenery';
import { BUTTON, panel, text } from '../ui/widgets';

/** What to tell the player: which world is next, and that their game is safe. */
function message(): string {
  const s = session.state;
  const saved = session.slot !== null && session.lastSavedAt !== null ? 'Your game is saved. ' : '';
  if (isGameComplete(s)) return `You finished every world!\n${saved}`.trim();
  const world = currentWorld(s);
  const next = s.openingRaceDone && world ? `Next is ${NAMES.worlds[world]}.` : 'The next part is coming.';
  return `${next} It is not built yet.\n${saved}Come back soon!`;
}

const clock = (ms: number): string => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export class ComingSoonScene extends MenuScene {
  constructor() {
    super(SCENE.comingSoon);
  }

  protected back(): void {
    session.leaveGame();
    this.goScene(SCENE.title);
  }

  protected build(): void {
    const { width } = this.scale;
    const s = session.state;
    sky(this, 'meadow');
    hills(this, 'meadow', 450, 0, width, [{ id: 'treeHouse', x: 90, scale: 0.95 }, { id: 'isle', x: width - 70, scale: 0.8, up: 130 }]);
    ground(this, 'meadow', 470);
    const w = Math.min(520, width - 200);
    const x = width / 2 + 70;
    panel(this, x, 236, w, 440);
    text(this, x, 56, 'To be continued!', 40);
    text(this, x, 118, message(), 21, {
      wordWrap: { width: w - 50 },
    });
    const rows: [string, string][] = [
      ['Time played', clock(s.stats.playTimeMs)],
      ['Coins collected', `${s.stats.coinsCollected}`],
      ['Lives lost', `${s.stats.livesLost}`],
      ['Score', `${s.score}`],
      ['Lives', `${s.lives}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 180 + i * 36;
      text(this, x - w / 2 + 50, y, label, 23).setOrigin(0, 0.5);
      text(this, x + w / 2 - 50, y, value, 25).setOrigin(1, 0.5);
    });
    drawHeroPreview(this, s.hero, x - w / 2 - 70, 470, 3);
    this.button({ id: 'title', label: 'Back to title', x, y: 408, w: 280, colour: BUTTON.go, onPress: () => this.back() });
  }
}
