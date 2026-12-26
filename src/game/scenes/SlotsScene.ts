/** Three save slots. Nothing is ever erased or replaced without asking. */
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import type { SlotSummary } from '../../rules/save';
import { STYLE } from '../art/style';
import { SCENE } from '../flow';
import { drawHeroPreview } from '../player/HeroView';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { hills, sky } from '../ui/scenery';
import { BUTTON, panel, text } from '../ui/widgets';

const UNREADABLE = 'This save could not be read. Your other saves are safe.';
const BLOCKED = 'This browser is blocking saving, so progress will not be kept.';
const PRIVACY = 'Progress is saved on this device and in this browser only. Clearing your browser data deletes it.';

type Slot = { kind: 'used'; summary: SlotSummary } | { kind: 'empty' } | { kind: 'unreadable' };

export class SlotsScene extends MenuScene {
  private slots: Slot[] = [];
  private blocked = false;

  constructor() {
    super(SCENE.slots);
  }

  protected setup(): void {
    this.blocked = !session.storageAvailable();
    this.readSlots();
  }

  private readSlots(): void {
    this.slots = Array.from({ length: CONFIG.save.slots }, (_, i): Slot => {
      const summary = session.slotSummary(i);
      if (summary) return { kind: 'used', summary };
      // No summary can mean empty or unreadable. Loading a bad slot changes nothing and says which.
      const loaded = session.loadSlot(i);
      const bad = !loaded.ok && (loaded.reason === 'damaged' || loaded.reason === 'version');
      return { kind: bad ? 'unreadable' : 'empty' };
    });
  }

  protected back(): void {
    this.goScene(SCENE.title);
  }

  protected debugInfo(): Record<string, unknown> {
    return { slots: this.slots.map((s) => s.kind), blocked: this.blocked };
  }

  protected build(): void {
    const { width, height } = this.scale;
    sky(this, 'meadow');
    hills(this, 'meadow', 500, 0, width, [{ id: 'treeHouse', x: 40 }, { id: 'cliff', x: width - 60 }, { id: 'isle', x: width * 0.66, scale: 0.6, up: 260 }]);
    this.button({ id: 'back', label: 'Back', x: 70, y: 42, w: 116, onPress: () => this.back() });
    text(this, width / 2, 40, 'Choose a game', 38, { color: '#ffffff', stroke: '#1d2433', strokeThickness: 8 });

    let top = 86;
    if (this.blocked) {
      panel(this, width / 2, 98, Math.min(660, width - 24), 36, 0xffe27a);
      text(this, width / 2, 98, BLOCKED, 18);
      top = 122;
    }
    const gap = 14;
    const w = Math.min(290, (width - gap * 4) / 3);
    const bottom = height - 46;
    const h = bottom - top;
    this.slots.forEach((slot, i) => {
      const x = width / 2 + (i - 1) * (w + gap);
      panel(this, x, top + h / 2, w, h);
      const wrap = { wordWrap: { width: w - 20 } };
      const mainY = bottom - 112;
      const lowY = bottom - 40;
      if (slot.kind === 'used') {
        const s = slot.summary;
        const scale = this.blocked ? 2 : 2.5;
        drawHeroPreview(this, s.hero, x, top + 8 + 55 * scale, scale);
        const y = top + 22 + 55 * scale;
        const date = s.date ? new Date(s.date).toLocaleDateString('en-CA') : '';
        text(this, x, y, s.hero.name, 25);
        text(this, x, y + 28, s.world ? NAMES.worlds[s.world] : 'All worlds finished', 18, wrap);
        text(this, x, y + 52, `Score ${s.score}   Lives ${s.lives}`, 18);
        text(this, x, y + 74, date, 16, { color: '#55607a', fontStyle: 'normal' });
        this.button({
          id: `continue-${i}`, label: 'Continue', x, y: mainY, w: w - 24, colour: BUTTON.go,
          onPress: () => this.continueGame(i),
        });
        this.button({
          id: `erase-${i}`, label: 'Erase', x, y: lowY, w: Math.min(130, w - 24), colour: BUTTON.soft, size: 20,
          onPress: () => this.erase(i, s.hero.name),
        });
      } else if (slot.kind === 'empty') {
        text(this, x, top + 90, `Game ${i + 1}`, 28);
        text(this, x, top + 130, 'Empty', 20, { color: '#55607a' });
        const plusY = Math.min(top + 200, mainY - 78);
        this.add.circle(x, plusY, 34, 0xd8deea).setStrokeStyle(STYLE.outline, STYLE.ink);
        text(this, x, plusY - 2, '+', 46);
        this.button({
          id: `new-${i}`, label: 'New game', x, y: mainY, w: w - 24, colour: BUTTON.go,
          onPress: () => this.newGame(i),
        });
      } else {
        text(this, x, top + 46, `Game ${i + 1}`, 28);
        text(this, x, top + 140, UNREADABLE, 20, wrap);
        this.button({
          id: `replace-${i}`, label: 'Start a new game\nhere', x, y: mainY, w: w - 24, size: 20, colour: BUTTON.warm,
          onPress: () =>
            this.confirm(
              `Replace game ${i + 1}? The save that could not be read will be lost.`,
              'Replace it', 'Keep it', () => this.newGame(i),
            ),
        });
      }
    });
    text(this, width / 2, height - 23, PRIVACY, 16, {
      wordWrap: { width: width - 24 }, color: '#ffffff', stroke: '#0c2f38', strokeThickness: 5,
    });
  }

  private newGame(slot: number): void {
    this.goScene(SCENE.customize, { slot: this.blocked ? null : slot });
  }

  private continueGame(slot: number): void {
    if (session.loadSlot(slot).ok) return this.goNext();
    this.slots[slot] = { kind: 'unreadable' };
    this.refresh();
  }

  private erase(slot: number, name: string): void {
    this.confirm(`Erase ${name}'s game? This cannot be undone.`, 'Erase', 'Keep it', () => {
      session.eraseSlot(slot);
      this.readSlots();
      this.refresh();
    });
  }
}
