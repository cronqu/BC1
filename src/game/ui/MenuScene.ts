/**
 * Base class for the menu and story scenes: keyboard focus with a clear ring,
 * a confirm dialog, re-layout when the screen changes, and the portrait notice.
 * Subclasses draw themselves in build(), which may run many times.
 */
import Phaser from 'phaser';
import { STYLE } from '../art/style';
import { audio, type TrackId } from '../audio';
import { go, type Stop } from '../flow';
import { input } from '../input';
import type { HeroLook } from '../../rules/types';
import { drawContactSheet } from './contactSheet';
import { BUTTON, makeButton, panel, rotateNotice, text, type ButtonSpec, type Focusable } from './widgets';

interface Dialog {
  message: string;
  yes: string;
  no: string;
  onYes: () => void;
}

const textsIn = (list: Phaser.GameObjects.GameObject[]): string[] =>
  list.flatMap((child) => {
    if (child instanceof Phaser.GameObjects.Text) return [child.text];
    return child instanceof Phaser.GameObjects.Container ? textsIn(child.list) : [];
  });

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export abstract class MenuScene extends Phaser.Scene {
  protected items: Focusable[] = [];
  protected focusId = '';
  private ring: Phaser.GameObjects.Graphics | null = null;
  private keysUsed = false;
  private dialog: Dialog | null = null;
  private dirty = false;
  private leaving = false;
  private notice!: ReturnType<typeof rotateNotice>;

  protected abstract build(): void;
  /** Resets fields: Phaser reuses the same scene object every time it starts. */
  protected setup(_data: object): void {}
  protected back(): void {}
  /** The tune for this screen. */
  protected music(): TrackId {
    return 'title';
  }
  /** Return true to take over a key press. */
  protected handleKey(_event: KeyboardEvent): boolean {
    return false;
  }
  protected focusChanged(): void {}
  protected debugInfo(): Record<string, unknown> {
    return {};
  }

  create(data: object): void {
    this.dialog = null;
    this.dirty = false;
    this.leaving = false;
    this.keysUsed = false;
    this.focusId = '';
    this.notice = rotateNotice();
    this.setup(data ?? {});
    this.rebuild();
    audio.setPaused(false);
    audio.playMusic(this.music());

    const onKey = (event: KeyboardEvent): void => this.onKey(event);
    const onResize = (): void => this.resized();
    window.addEventListener('keydown', onKey);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    if (import.meta.env.DEV) {
      const hooks = window as unknown as Record<string, unknown>;
      hooks.__coinChaseMenus = () => this.snapshot();
      hooks.__coinChaseSheet = (looks: HeroLook[]) => drawContactSheet(this, looks);
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onKey);
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.notice.destroy();
      if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>).__coinChaseMenus;
      this.ring = null;
      this.items = [];
    });
  }

  update(_time: number, delta: number): void {
    if (this.dirty) this.rebuild();
    if (!this.notice.showing() && !this.dialog) this.tick(delta);
  }

  /** True while the "turn your phone" cover hides the screen. */
  protected get covered(): boolean {
    return this.notice.showing();
  }

  /** Per-frame animation. */
  protected tick(_delta: number): void {}

  protected resized(): void {
    this.refresh();
  }

  /** Redraws on the next frame, which is safe to ask for from inside a button press. */
  protected refresh(): void {
    this.dirty = true;
  }

  private rebuild(): void {
    this.dirty = false;
    this.tweens.killAll();
    // Destroyed, not only taken off the screen: a Text keeps a texture of its own, and a hero preview its
    // per-frame listener, until it is destroyed.
    for (const child of [...this.children.list]) child.destroy();
    this.items = [];
    this.ring = null;
    this.build();
    if (this.dialog) this.buildDialog(this.dialog);
    if (!this.items.some((i) => i.id === this.focusId)) this.focusId = this.items[0]?.id ?? '';
    this.drawRing();
    this.focusChanged();
  }

  protected button(spec: ButtonSpec): Focusable {
    return this.addFocusable(
      makeButton(this, {
        ...spec,
        onPress: () => {
          if (this.leaving) return;
          this.focusId = spec.id;
          this.drawRing();
          audio.sfx('click');
          spec.onPress();
        },
      }),
    );
  }

  protected addFocusable(item: Focusable): Focusable {
    this.items.push(item);
    return item;
  }

  protected setFocus(id: string): void {
    if (this.focusId === id) return;
    this.focusId = id;
    this.drawRing();
    this.focusChanged();
  }

  protected confirm(message: string, yes: string, no: string, onYes: () => void): void {
    this.dialog = { message, yes, no, onYes };
    this.focusId = 'confirm-no';
    this.refresh();
  }

  private closeDialog(): void {
    this.dialog = null;
    this.focusId = '';
    this.refresh();
  }

  private buildDialog(dialog: Dialog): void {
    const { width, height } = this.scale;
    this.items = []; // only the dialog can be used while it is open
    this.add.rectangle(0, 0, width, height, 0x0c1524, 0.65).setOrigin(0).setInteractive().setDepth(50);
    const w = Math.min(560, width - 40);
    panel(this, width / 2, height / 2, w, 250).setDepth(51);
    text(this, width / 2, height / 2 - 52, dialog.message, 24, { wordWrap: { width: w - 48 } }).setDepth(52);
    const before = this.children.length;
    const bw = (w - 72) / 2;
    this.button({
      id: 'confirm-no', label: dialog.no, x: width / 2 - bw / 2 - 12, y: height / 2 + 62, w: bw,
      colour: BUTTON.go, size: 23, onPress: () => this.closeDialog(),
    });
    this.button({
      id: 'confirm-yes', label: dialog.yes, x: width / 2 + bw / 2 + 12, y: height / 2 + 62, w: bw, size: 23,
      onPress: () => {
        this.closeDialog();
        dialog.onYes();
      },
    });
    for (const child of this.children.list.slice(before)) (child as unknown as Phaser.GameObjects.Components.Depth).setDepth(52);
  }

  private drawRing(): void {
    this.ring?.destroy();
    this.ring = null;
    const item = this.items.find((i) => i.id === this.focusId);
    // On touch screens the ring appears once a keyboard is used.
    if (!item || (navigator.maxTouchPoints > 0 && !this.keysUsed)) return;
    const g = this.add.graphics().setDepth(90);
    const around = (pad: number, line: number, colour: number): void => {
      g.lineStyle(line, colour).strokeRoundedRect(item.x - item.w / 2 - pad, item.y - item.h / 2 - pad, item.w + pad * 2, item.h + pad * 2, 16 + pad);
    };
    around(5, 9, STYLE.ink);
    around(5, 4, 0xff4fa3);
    this.ring = g;
  }

  private onKey(event: KeyboardEvent): void {
    if (event.target instanceof HTMLInputElement || this.notice.showing() || this.leaving) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!this.dialog && this.handleKey(event)) {
      event.preventDefault();
      return;
    }
    const arrow = ARROWS[event.code];
    const press = event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space';
    if (!arrow && !press && event.code !== 'Tab' && event.code !== 'Escape') return;
    event.preventDefault();
    if (event.code === 'Escape') {
      if (event.repeat) return;
      if (this.dialog) this.closeDialog();
      else this.back();
      return;
    }
    if (!this.keysUsed) {
      this.keysUsed = true;
      this.drawRing();
    }
    if (press) {
      if (!event.repeat) this.items.find((i) => i.id === this.focusId)?.press();
    } else if (arrow) this.moveFocus(arrow);
    else this.stepFocus(event.shiftKey ? -1 : 1);
  }

  protected stepFocus(step: number): void {
    const n = this.items.length;
    if (!n) return;
    const at = this.items.findIndex((i) => i.id === this.focusId);
    this.setFocus(this.items[(at + step + n) % n].id);
  }

  /** Moves to the nearest item in the arrow's direction. */
  protected moveFocus([dx, dy]: [number, number]): void {
    const from = this.items.find((i) => i.id === this.focusId);
    if (!from) return this.stepFocus(1);
    let best: Focusable | null = null;
    let bestScore = Infinity;
    for (const item of this.items) {
      const along = (item.x - from.x) * dx + (item.y - from.y) * dy;
      const across = Math.abs((item.x - from.x) * dy) + Math.abs((item.y - from.y) * dx);
      if (item === from || along < 8) continue;
      const score = along + across * 3;
      if (score < bestScore) [best, bestScore] = [item, score];
    }
    if (best) this.setFocus(best.id);
  }

  /** Leaves for the next part of the game, without carrying menu key presses into it. */
  protected goNext(stop?: Stop): void {
    if (this.leaving) return;
    this.leaving = true;
    input.clearEdges();
    go(this, stop);
  }

  protected goScene(scene: string, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start(scene, data);
  }

  /** Development only: positions in CSS pixels for the browser playtest. */
  private snapshot(): Record<string, unknown> {
    const canvas = this.game.canvas.getBoundingClientRect();
    const k = canvas.width / this.scale.width;
    return {
      scene: this.scene.key,
      focus: this.focusId,
      buttons: this.items.map((i) => ({
        id: i.id, label: i.label, x: canvas.left + i.x * k, y: canvas.top + i.y * k, w: i.w * k, h: i.h * k,
      })),
      words: textsIn(this.children.list),
      ...this.debugInfo(),
    };
  }
}
