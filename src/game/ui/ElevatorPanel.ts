/**
 * The Mansion's elevator: a big number pad. Type a floor and press Go, tap a floor already known,
 * ride back to the entrance hall, or start the roof race. The HUD owns it while the level is paused.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { audio } from '../audio';
import { STYLE } from '../art/style';
import type { ElevatorChoice } from '../level/manor';
import { PAD_NOTES, chooseFloor, raceGate, typeDigit } from '../level/mansionPlan';
import { session } from '../session';
import { BUTTON, bevel, makeButton, panel, text, type ButtonSpec, type Focusable } from './widgets';

const DEPTH = 25;
const M = CONFIG.manor;
const thief = NAMES.thief.split(' ')[0];

export class ElevatorPanel {
  private typed = '';
  private note = '';
  private objects: Phaser.GameObjects.GameObject[] = [];
  private items: (Focusable & { disabled?: boolean })[] = [];
  private words: string[] = [];
  private display: Phaser.GameObjects.Text | null = null;
  private noteText: Phaser.GameObjects.Text | null = null;
  private ring: Phaser.GameObjects.Graphics | null = null;
  private focusId = 'go';
  /** True once Tab or an arrow key has chosen a button: Enter and Space then press it, not Go. */
  private moved = false;
  private dirty = false;
  private closed = false;
  private onKey = (event: KeyboardEvent): void => this.key(event);

  constructor(
    private scene: Phaser.Scene,
    private done: (choice: ElevatorChoice | null) => void,
    private blocked: () => boolean,
  ) {
    window.addEventListener('keydown', this.onKey);
    this.build();
  }

  destroy(): void {
    this.closed = true;
    window.removeEventListener('keydown', this.onKey);
    this.clear();
  }

  update(): void {
    if (this.dirty && !this.closed) this.build();
  }

  redraw(): void {
    this.dirty = true;
  }

  private leave(choice: ElevatorChoice | null): void {
    if (this.closed) return;
    this.closed = true;
    this.done(choice);
  }

  // ----- Choosing -----

  private digit(d: string): void {
    this.typed = typeDigit(this.typed, d);
    this.say('');
  }

  private erase(): void {
    this.typed = this.typed.slice(0, -1);
    this.say('');
  }

  private go(): void {
    if (this.typed === '') return this.say(PAD_NOTES.empty);
    const floor = Number(this.typed);
    const choice = chooseFloor(session.state, floor);
    if (choice.kind === 'floor') return this.leave({ kind: 'floor', floor });
    this.typed = '';
    this.say(PAD_NOTES[choice.kind]);
  }

  private say(note: string): void {
    this.note = note;
    this.display?.setText(this.typed === '' ? 'Floor ?' : `Floor ${this.typed}`);
    this.noteText?.setText(note);
  }

  // ----- Drawing -----

  private clear(): void {
    for (const object of this.objects) object.destroy();
    this.objects = [];
    this.ring?.destroy();
    this.ring = null;
    this.items = [];
    this.words = [];
    this.display = this.noteText = null;
  }

  private label(x: number, y: number, value: string, size: number, color = '#1d2433', wrap?: number): Phaser.GameObjects.Text {
    this.words.push(value);
    return text(this.scene, x, y, value, size, { color, ...(wrap ? { wordWrap: { width: wrap } } : {}) });
  }

  private button(spec: ButtonSpec, disabled = false): void {
    const item = makeButton(this.scene, {
      h: M.keyH,
      ...spec,
      onPress: () => {
        if (this.closed || disabled || this.dirty || this.blocked()) return;
        audio.sfx('click');
        spec.onPress();
      },
    });
    this.items.push({ ...item, disabled });
  }

  private build(): void {
    this.dirty = false;
    this.clear();
    const scene = this.scene;
    const { width, height } = scene.cameras.main; // the picture
    const state = session.state;
    const { currentFloor, visits } = state.mansion;
    const before = scene.children.length;

    const w = Math.min(width - 16, 704);
    const tall = 530;
    const left = width / 2 - w / 2;
    const top = height / 2 - tall / 2;
    scene.add.rectangle(0, 0, width, height, 0x0c1024, 0.7).setOrigin(0).setInteractive();
    panel(scene, width / 2, height / 2, w, tall);
    bevel(scene, left + 12, top + 8, w - 24, 52, 16, 0x14636c, { line: 0x8fe0d8 });
    const where = currentFloor === null ? 'You are in the entrance hall' : `You are on floor ${currentFloor}`;
    this.label(width / 2, top + 23, 'Elevator', 24, '#ffffff');
    this.label(width / 2, top + 44, where, 15, '#ffffff');

    // The keypad on the left.
    const keysWide = M.keyW * 3 + M.keyGap * 2;
    const kx = left + 16 + keysWide / 2;
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'go'];
    keys.forEach((id, i) => {
      this.button({
        id,
        label: id === 'back' ? '⌫' : id === 'go' ? 'Go' : id,
        x: kx + ((i % 3) - 1) * (M.keyW + M.keyGap),
        y: top + 112 + Math.floor(i / 3) * (M.keyH + M.keyGap),
        w: M.keyW,
        size: 32,
        colour: id === 'go' ? BUTTON.go : id === 'back' ? BUTTON.soft : BUTTON.plain,
        onPress: () => (id === 'back' ? this.erase() : id === 'go' ? this.go() : this.digit(id)),
      });
    });
    this.label(kx, top + 468, `Any number from ${CONFIG.mansion.minFloor} to ${CONFIG.mansion.maxFloor}`, 18);

    // Everything else on the right.
    const rw = w - keysWide - 48;
    const rx = left + w - 16 - rw / 2;
    bevel(scene, rx - rw / 2, top + 68, rw, 56, 12, 0xffffff, { line: STYLE.ink });
    this.display = this.label(rx, top + 95, this.typed === '' ? 'Floor ?' : `Floor ${this.typed}`, 32);
    this.noteText = this.label(rx, top + 150, this.note, 17, '#7a2f9e', rw - 4);

    const cell = (rw - M.keyGap * 2) / 3;
    const spot = (i: number) => ({
      x: rx - rw / 2 + cell / 2 + (i % 3) * (cell + M.keyGap),
      y: top + 218 + Math.floor(i / 3) * (M.keyH + M.keyGap),
      w: cell,
    });
    visits.forEach((visit, i) => {
      const here = visit.floor === currentFloor;
      this.button(
        {
          id: `known-${visit.floor}`,
          label: here ? `${visit.floor}\nhere` : `${visit.floor}${visit.chased ? ' ✓' : ''}`,
          ...spot(i),
          size: here ? 22 : 28,
          colour: here ? 0xaab0c0 : visit.chased ? 0xcfeee6 : BUTTON.warm,
          onPress: () => this.leave({ kind: 'floor', floor: visit.floor }),
        },
        here,
      );
    });
    if (currentFloor !== null) {
      this.button({ id: 'lobby', label: 'Hall', ...spot(visits.length), size: 26, colour: BUTTON.soft, onPress: () => this.leave({ kind: 'lobby' }) });
    } else if (visits.length === 0) {
      this.label(rx, top + 260, 'Floors you visit will show up here.', 19, '#4a5068', rw - 30);
    }

    const gate = raceGate(state, thief);
    if (gate.ready) {
      this.button({ id: 'race', label: 'Race to the roof!', x: rx, y: top + 396, w: rw, size: 28, colour: BUTTON.go, onPress: () => this.leave({ kind: 'race' }) });
    } else this.label(rx, top + 396, gate.words, 18, '#1d2433', rw - 8);
    this.button({ id: 'cancel', label: 'Cancel', x: rx, y: top + 484, w: rw, size: 26, colour: BUTTON.soft, onPress: () => this.leave(null) });

    this.objects = scene.children.list.slice(before);
    for (const object of this.objects) (object as unknown as Phaser.GameObjects.Components.Depth).setDepth(DEPTH);
    this.drawRing();
  }

  // ----- Keyboard -----

  private drawRing(): void {
    this.ring?.destroy();
    this.ring = null;
    const item = this.items.find((i) => i.id === this.focusId);
    if (!item || !this.moved) return;
    const g = this.scene.add.graphics().setDepth(DEPTH + 1);
    const around = (pad: number, line: number, colour: number): void => {
      g.lineStyle(line, colour).strokeRoundedRect(item.x - item.w / 2 - pad, item.y - item.h / 2 - pad, item.w + pad * 2, item.h + pad * 2, 16 + pad);
    };
    around(3, 9, STYLE.ink);
    around(3, 4, 0xff4fa3);
    this.ring = g;
  }

  /** Back to typing: Enter means Go again. */
  private typing(): void {
    this.moved = false;
    this.focusId = 'go';
    this.drawRing();
  }

  private key(event: KeyboardEvent): void {
    if (this.closed || this.blocked() || event.ctrlKey || event.metaKey || event.altKey) return;
    const code = event.code;
    const digit = /^\d$/.test(event.key) ? event.key : null;
    const step = ['ArrowLeft', 'ArrowUp'].includes(code) ? -1 : ['ArrowRight', 'ArrowDown'].includes(code) ? 1 : 0;
    const enter = code === 'Enter' || code === 'NumpadEnter' || code === 'Space';
    if (digit === null && !step && !enter && !['Tab', 'Escape', 'Backspace', 'Delete'].includes(code)) return;
    event.preventDefault();
    if (this.dirty) return;
    if (digit !== null) {
      this.digit(digit);
      this.typing();
    } else if (code === 'Backspace' || code === 'Delete') {
      this.erase();
      this.typing();
    } else if (code === 'Escape') {
      if (!event.repeat) this.leave(null);
    } else if (enter) {
      if (event.repeat) return;
      if (this.moved) this.items.find((i) => i.id === this.focusId && !i.disabled)?.press();
      else this.go();
    } else {
      const usable = this.items.filter((i) => !i.disabled);
      const at = usable.findIndex((i) => i.id === this.focusId);
      const by = code === 'Tab' ? (event.shiftKey ? -1 : 1) : step;
      this.moved = true;
      this.focusId = usable[(at + by + usable.length) % usable.length]?.id ?? 'go';
      this.drawRing();
    }
  }

  /** For the development test hooks: what is showing, with button places in CSS pixels. */
  snapshot() {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / this.scene.scale.width;
    return {
      typed: this.typed,
      note: this.note,
      focus: this.focusId,
      words: this.words,
      buttons: this.items.map((i) => ({
        id: i.id, label: i.label, disabled: !!i.disabled, x: canvas.left + (this.scene.cameras.main.x + i.x) * k, y: canvas.top + i.y * k, w: i.w * k, h: i.h * k,
      })),
      screen: { w: canvas.width, h: canvas.height },
    };
  }
}
