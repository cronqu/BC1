/**
 * The settings: sound, Easy mode, reduced motion and the grown-up check of the get-ready break. One panel,
 * opened from the title screen and from the pause menu. Every change applies at once. Whoever opens it stops
 * listening to keys until it closes.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { Preferences } from '../../rules';
import { STYLE } from '../art/style';
import { audio } from '../audio';
import { percent, soundPatch, type SoundControlId } from '../audio/controls';
import { reducedMotion } from '../motion';
import { session } from '../session';
import { BUTTON, makeButton, panel, text, type ButtonSpec, type Focusable } from './widgets';

const DEPTH = 40;
/** 82 logical pixels stay at least 56 CSS pixels on an 844 by 390 phone. */
const BUTTON_H = 82;
const COLUMN = 170; // from the middle of the screen to the middle of each column
/**
 * The grown-up check is held to change, as long as the check itself, so a child's tap or press leaves it be.
 */
const HELD_ID = 'grownup-check';

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

/**
 * The button to move to in an arrow's direction. The buttons differ a lot in width, so only one that lies
 * wholly beyond this one counts, and one in the same row or column comes before any off to the side:
 * right from "Sound on" reaches the other column, not the "+" above it.
 */
function toward(items: readonly Focusable[], from: Focusable, [dx, dy]: readonly [number, number]): Focusable | null {
  let best: Focusable | null = null;
  let bestScore = Infinity;
  for (const item of items) {
    const along = (item.x - from.x) * dx + (item.y - from.y) * dy;
    const beyond = along - (dx ? item.w + from.w : item.h + from.h) / 2;
    const apart = dx ? Math.abs(item.y - from.y) - (item.h + from.h) / 2 : Math.abs(item.x - from.x) - (item.w + from.w) / 2;
    if (item === from || beyond < 0) continue;
    const score = along + (apart >= 0 ? 1000 + apart * 3 : 0);
    if (score < bestScore) [best, bestScore] = [item, score];
  }
  return best;
}

export class SettingsPanel {
  private objects: Phaser.GameObjects.GameObject[] = [];
  private items: Focusable[] = [];
  private words: string[] = [];
  private focusId = 'music-up';
  private ring: Phaser.GameObjects.Graphics | null = null;
  private keysUsed = false;
  private dirty = false;
  private closed = false;
  /** The press now held on the grown-up row: how long, and by which finger or key. */
  private hold: { ms: number; pointer: Phaser.Input.Pointer | null; key: string | null } | null = null;
  private holdBar: Phaser.GameObjects.Graphics | null = null;
  private onKey = (event: KeyboardEvent): void => this.key(event);
  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === this.hold?.key) this.dropHold();
  };
  private onBlur = (): void => this.dropHold();
  private onDown = (pointer: Phaser.Input.Pointer): void => {
    const row = this.items.find((i) => i.id === HELD_ID);
    if (this.closed || this.dirty || this.blocked() || !row || !this.over(row, pointer)) return;
    this.dropHold();
    this.hold = { ms: 0, pointer, key: null };
  };
  private onUp = (pointer: Phaser.Input.Pointer): void => {
    if (pointer === this.hold?.pointer) this.dropHold();
  };

  constructor(
    private scene: Phaser.Scene,
    private close: () => void,
    private blocked: () => boolean,
  ) {
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onUp);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp);
    this.build();
  }

  destroy(): void {
    this.closed = true;
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onUp);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp);
    this.clear();
  }

  update(): void {
    if (this.dirty && !this.closed) this.build();
    if (!this.closed) this.runHold();
  }

  /** Draws again on the next update: after a change, or when the screen changes size. */
  redraw(): void {
    this.dirty = true;
  }

  private leave(): void {
    if (this.closed) return;
    this.closed = true;
    this.close();
  }

  private change(patch: Partial<Preferences>): void {
    session.changeSettings(patch);
    this.redraw();
  }

  // ----- Drawing -----

  private clear(): void {
    this.dropHold();
    for (const object of this.objects) object.destroy();
    this.objects = [];
    this.ring?.destroy();
    this.ring = null;
    this.items = [];
    this.words = [];
  }

  private build(): void {
    this.dirty = false;
    this.clear();
    const scene = this.scene;
    const { width, height } = scene.cameras.main; // the picture
    const [cx, cy] = [width / 2, height / 2];
    const before = scene.children.length;

    scene.add.rectangle(0, 0, width, height, 0x0c1524, 0.7).setOrigin(0).setInteractive();
    panel(scene, cx, cy, Math.min(width - 16, 700), 520);
    this.say(cx, cy - 222, 'Settings', 38);

    const now = session.settings;
    const calmer = reducedMotion();
    const [left, right] = [cx - COLUMN, cx + COLUMN];
    const rows = [cy - 138, cy - 40, cy + 58];
    const sound = (id: SoundControlId): void => this.change(soundPatch(id, now));
    const volume = (y: number, id: 'music' | 'effects', label: string, value: number): void => {
      this.say(left, y, `${label} ${percent(value)}`, 22);
      this.button({ id: `${id}-down`, label: '-', x: left - 118, y, w: 84, h: BUTTON_H, size: 38, colour: BUTTON.warm, onPress: () => sound(`${id}-down`) });
      this.button({ id: `${id}-up`, label: '+', x: left + 118, y, w: 84, h: BUTTON_H, size: 38, colour: BUTTON.warm, onPress: () => sound(`${id}-up`) });
    };
    const toggle = (id: string, x: number, y: number, label: string, on: boolean, onPress: () => void): void =>
      this.button({ id, label, x, y, w: 320, h: BUTTON_H, size: 22, colour: on ? BUTTON.go : BUTTON.plain, onPress });

    volume(rows[0], 'music', 'Music', now.musicVolume);
    volume(rows[1], 'effects', 'Effects', now.effectsVolume);
    toggle('mute', left, rows[2], now.muted ? 'Muted' : 'Sound on', false, () => sound('mute'));
    toggle('easy', right, rows[0], `Easy mode: ${now.easyMode ? 'on' : 'off'}\nMore hearts and more time`, now.easyMode,
      () => this.change({ easyMode: !now.easyMode }));
    toggle('motion', right, rows[1], `Reduced motion: ${calmer ? 'on' : 'off'}\nA calmer, stiller screen`, calmer,
      () => this.change({ reducedMotion: !calmer }));
    if (CONFIG.breaks.grownUp.enabled) {
      // Its press does nothing by itself: the change comes from holding it (runHold).
      toggle(HELD_ID, right, rows[2], `Grown-up check: ${now.grownUpCheck ? 'on' : 'off'}\nHold to change`, now.grownUpCheck, () => {});
    }
    this.button({ id: 'settings-done', label: 'Done', x: cx, y: cy + 192, w: 280, h: BUTTON_H, size: 32, colour: BUTTON.go, onPress: () => this.leave() });

    this.objects = scene.children.list.slice(before);
    for (const object of this.objects) (object as unknown as Phaser.GameObjects.Components.Depth).setDepth(DEPTH);
    this.drawRing();
  }

  private say(x: number, y: number, value: string, size: number): void {
    this.words.push(value);
    text(this.scene, x, y, value, size);
  }

  private button(spec: ButtonSpec): void {
    this.words.push(spec.label);
    this.items.push(makeButton(this.scene, {
      ...spec,
      onPress: () => {
        if (this.closed || this.dirty || this.blocked()) return;
        this.focusId = spec.id;
        this.drawRing();
        audio.sfx('click');
        spec.onPress();
      },
    }));
  }

  // ----- The held press -----

  private over(item: Focusable, pointer: Phaser.Input.Pointer): boolean {
    const view = this.scene.cameras.main; // the panel sits in the picture, which may start right of the screen's edge
    return Math.abs(pointer.x - view.x - item.x) <= item.w / 2 && Math.abs(pointer.y - view.y - item.y) <= item.h / 2;
  }

  private dropHold(): void {
    this.hold = null;
    this.holdBar?.destroy();
    this.holdBar = null;
  }

  /** Fills a bar along the row while it is held; full, the check is switched over. */
  private runHold(): void {
    const hold = this.hold;
    if (!hold) return;
    const row = this.items.find((i) => i.id === HELD_ID);
    const held = !!row && !this.blocked() &&
      (hold.pointer ? hold.pointer.isDown && this.over(row, hold.pointer) : this.focusId === HELD_ID);
    if (!held) return this.dropHold();
    hold.ms += Math.min(this.scene.game.loop.delta, 100);
    const share = Math.min(1, hold.ms / CONFIG.breaks.grownUp.holdMs);
    if (share >= 1) {
      this.dropHold();
      this.focusId = HELD_ID;
      audio.sfx('click');
      this.change({ grownUpCheck: !session.settings.grownUpCheck });
      return;
    }
    const [x, y, w] = [row.x - row.w / 2 + 14, row.y + row.h / 2 - 16, row.w - 28];
    this.holdBar ??= this.scene.add.graphics().setDepth(DEPTH + 2);
    this.holdBar.clear().fillStyle(0xffffff).fillRoundedRect(x, y, w, 10, 5);
    this.holdBar.fillStyle(STYLE.ink).fillRoundedRect(x, y, Math.max(10, w * share), 10, 5);
  }

  // ----- Keyboard -----

  private drawRing(): void {
    this.ring?.destroy();
    this.ring = null;
    const item = this.items.find((i) => i.id === this.focusId);
    // On touch screens the ring appears once a keyboard is used.
    if (!item || (navigator.maxTouchPoints > 0 && !this.keysUsed)) return;
    const g = this.scene.add.graphics().setDepth(DEPTH + 1);
    const around = (pad: number, line: number, colour: number): void => {
      g.lineStyle(line, colour).strokeRoundedRect(item.x - item.w / 2 - pad, item.y - item.h / 2 - pad, item.w + pad * 2, item.h + pad * 2, 16 + pad);
    };
    around(5, 9, STYLE.ink);
    around(5, 4, 0xff4fa3);
    this.ring = g;
  }

  private key(event: KeyboardEvent): void {
    if (this.closed || this.blocked() || event.ctrlKey || event.metaKey || event.altKey) return;
    const code = event.code;
    const arrow = ARROWS[code];
    const press = code === 'Enter' || code === 'NumpadEnter' || code === 'Space';
    if (!arrow && !press && code !== 'Tab' && code !== 'Escape') return;
    event.preventDefault();
    if (this.dirty) return;
    if (code === 'Escape') {
      if (!event.repeat) this.leave();
      return;
    }
    if (!this.keysUsed) {
      this.keysUsed = true;
      this.drawRing();
    }
    const at = this.items.findIndex((i) => i.id === this.focusId);
    if (press) {
      if (event.repeat) return;
      if (this.items[at]?.id === HELD_ID) this.hold = { ms: 0, pointer: null, key: code };
      else this.items[at]?.press();
      return;
    }
    const step = event.shiftKey ? -1 : 1;
    const next = arrow ? toward(this.items, this.items[at], arrow) : this.items[(at + step + this.items.length) % this.items.length];
    if (!next) return;
    this.focusId = next.id;
    this.drawRing();
  }

  /** For the development test hooks: what is showing, with button places in CSS pixels. */
  snapshot() {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / this.scene.scale.width;
    return {
      focus: this.focusId,
      words: this.words,
      heldMs: this.hold?.ms ?? 0,
      buttons: this.items.map((i) => ({
        id: i.id, label: i.label, x: canvas.left + (this.scene.cameras.main.x + i.x) * k, y: canvas.top + i.y * k, w: i.w * k, h: i.h * k,
      })),
      screen: { w: canvas.width, h: canvas.height },
    };
  }
}
