/** Make your hero: name, looks and a large live preview. */
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { defaultHero } from '../../rules/newGame';
import type { HeroLook } from '../../rules/types';
import { HERO_OPTIONS, LOOK_FIELDS, colourNumber, type LookField } from '../art/heroArt';
import { STYLE } from '../art/style';
import { SCENE } from '../flow';
import { drawHeroPreview } from '../player/HeroView';
import { session } from '../session';
import { FONT } from '../shared';
import { MenuScene } from '../ui/MenuScene';
import { hills, sky } from '../ui/scenery';
import { BUTTON, panel, text } from '../ui/widgets';

const TITLES: Record<LookField, string> = {
  skinTone: 'Skin', hairStyle: 'Hair', hairColour: 'Hair colour', outfitColour: 'Outfit', accessory: 'Extra',
};
const COLOUR_FIELDS: LookField[] = ['skinTone', 'hairColour', 'outfitColour'];

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

export class CustomizeScene extends MenuScene {
  private slot: number | null = null;
  private look: HeroLook = defaultHero();
  private field: HTMLInputElement | null = null;
  /** Where the name box sits, in game pixels. */
  private fieldRect = { x: 0, y: 0, w: 0, h: 0 };

  constructor() {
    super(SCENE.customize);
  }

  protected setup(data: { slot?: number | null }): void {
    this.slot = data.slot ?? null;
    this.look = { ...defaultHero(), name: '' };
    this.field = this.makeField();
    this.events.once('shutdown', () => {
      this.field?.remove();
      this.field = null;
    });
  }

  private makeField(): HTMLInputElement {
    const field = document.createElement('input');
    field.id = 'hero-name';
    field.type = 'text';
    field.maxLength = CONFIG.menu.nameMaxLength;
    field.placeholder = NAMES.defaultHero;
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.enterKeyHint = 'done';
    field.setAttribute('aria-label', 'Hero name');
    field.style.cssText =
      'position:fixed;box-sizing:border-box;margin:0;padding:0 8px;text-align:center;border:3px solid #1d2433;' +
      `border-radius:10px;background:#fff;color:#1d2433;font-weight:bold;font-family:${FONT};z-index:5`;
    field.addEventListener('input', () => (this.look.name = field.value));
    field.addEventListener('focus', () => this.setFocus('name'));
    // Keys typed here must not reach the game's controls, which would swallow letters and spaces.
    field.addEventListener('keyup', (e) => e.stopPropagation());
    field.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (!['Enter', 'Escape', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      field.blur();
      if (e.key === 'Tab') this.stepFocus(e.shiftKey ? -1 : 1);
      else if (e.key === 'ArrowDown') this.stepFocus(1);
      else if (e.key === 'ArrowUp') this.stepFocus(-1);
    });
    document.body.appendChild(field);
    return field;
  }

  private placeField(): void {
    if (!this.field) return;
    const canvas = this.game.canvas.getBoundingClientRect();
    const k = canvas.width / this.scale.width;
    const r = this.fieldRect;
    Object.assign(this.field.style, {
      left: `${canvas.left + (r.x - r.w / 2) * k}px`,
      top: `${canvas.top + (r.y - r.h / 2) * k}px`,
      width: `${r.w * k}px`,
      height: `${r.h * k}px`,
      fontSize: `${Math.max(16, 26 * k)}px`,
    });
  }

  update(time: number, delta: number): void {
    super.update(time, delta);
    this.placeField();
  }

  protected back(): void {
    this.goScene(SCENE.slots);
  }

  protected debugInfo(): Record<string, unknown> {
    return { look: { ...this.look }, slot: this.slot };
  }

  protected build(): void {
    const { width } = this.scale;
    sky(this, 'meadow');
    hills(this, 'meadow', 520, 0, width, [{ id: 'treeHouse', x: 30, scale: 1.05 }, { id: 'cliff', x: width - 40 }]);

    const left = Math.min(340, width * 0.41);
    const row = Math.min(440, width - left - 32);
    const start = (width - (left + 16 + row)) / 2;
    const leftX = start + left / 2;
    const rowX = start + left + 16 + row / 2;

    panel(this, leftX, 176, left, 328);
    text(this, leftX, 34, 'Make your hero', 28);
    this.add.ellipse(leftX, 318, 150, 26, 0x1d2433, 0.15);
    drawHeroPreview(this, this.look, leftX, 318, 5);

    // Name row. The HTML box sits on top of this strip.
    const rows = [46, 126, 206, 286, 366, 446];
    panel(this, rowX, rows[0], row, 76);
    text(this, rowX - row / 2 + 46, rows[0], 'Name', 20);
    this.fieldRect = { x: rowX + 38, y: rows[0], w: row - 100, h: 68 };
    this.placeField();
    this.addFocusable({ id: 'name', label: 'Name', ...this.fieldRect, press: () => this.field?.focus() });

    LOOK_FIELDS.forEach((field, i) => {
      const y = rows[i + 1];
      const options = HERO_OPTIONS[field];
      const at = Math.max(0, options.findIndex((o) => o.value === this.look[field]));
      const change = (step: number): void => {
        this.look[field] = options[(at + step + options.length) % options.length].value;
        this.refresh();
      };
      panel(this, rowX, y, row - 148, 68);
      const arrow = (id: string, label: string, x: number, step: number): void => {
        this.button({ id: `${field}-${id}`, label, x, y, w: 68, size: 32, colour: BUTTON.warm, onPress: () => change(step) });
      };
      arrow('prev', '<', rowX - row / 2 + 34, -1);
      arrow('next', '>', rowX + row / 2 - 34, 1);
      const colour = COLOUR_FIELDS.includes(field);
      const textX = colour ? rowX + 18 : rowX;
      text(this, textX, y - 14, TITLES[field], 15, { color: '#55607a' });
      text(this, textX, y + 10, options[at].label, 22);
      if (colour) {
        this.add.circle(rowX - (row - 148) / 2 + 26, y, 17, colourNumber(options[at].value))
          .setStrokeStyle(STYLE.outline, STYLE.ink);
      }
    });

    this.button({
      id: 'surprise', label: 'Surprise me', x: leftX, y: 382, w: left, colour: BUTTON.warm,
      onPress: () => this.surprise(),
    });
    const half = (left - 12) / 2;
    this.button({ id: 'back', label: 'Back', x: leftX - half / 2 - 6, y: 464, w: half, onPress: () => this.back() });
    this.button({
      id: 'start', label: 'Start', x: leftX + half / 2 + 6, y: 464, w: half, colour: BUTTON.go,
      onPress: () => this.begin(),
    });
  }

  private surprise(): void {
    for (const field of LOOK_FIELDS) this.look[field] = pick(HERO_OPTIONS[field]).value;
    this.look.name = pick(NAMES.heroNameIdeas.filter((n) => n !== this.look.name));
    if (this.field) this.field.value = this.look.name;
    this.refresh();
  }

  private begin(): void {
    const name = this.look.name.trim().slice(0, CONFIG.menu.nameMaxLength).trim() || NAMES.defaultHero;
    session.startNewGame(this.slot, { ...this.look, name });
    this.goScene(SCENE.intro);
  }
}
