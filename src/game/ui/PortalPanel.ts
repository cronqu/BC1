/**
 * The time travel portal panel: pick a world, see the new order, then confirm; or open "Treats for Maya", the
 * shop beside it (shopView.ts). Nothing is charged before the confirm button or a buy button. A portal that
 * cannot swap (used, asleep, or with the thief's call waiting) opens straight at the shop. The HUD scene owns
 * the panel while the level is paused.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { NAMES } from '../../names';
import { isPortalAsleep, portalChoices, previewPortal, type WorldId } from '../../rules';
import { PORTAL_COLOURS } from '../art/portalArt';
import { STYLE } from '../art/style';
import { audio } from '../audio';
import { session } from '../session';
import { drawShop, thanks, type Goods } from './shopView';
import { BUTTON, bevel, makeButton, panel, text, type ButtonSpec, type Focusable } from './widgets';

const DEPTH = 25;
const COST = CONFIG.points.portalCost;
const name = (world: WorldId): string => NAMES.worlds[world];

type View = 'choices' | 'preview' | 'done' | 'shop';

/** Why the world swap is not to be had just now, in words for the child. Null when it is. */
function swapClosed(): string | null {
  if (session.state.progress.portal.used) return 'No more swaps: the portal works once in each world.';
  if (isPortalAsleep(session.state)) return 'The portal is asleep: there is no other world to choose.';
  // In the Mansion no thief arrives at the target.
  const mansion = session.state.worldOrder[session.state.worldIndex] === 'mansion';
  return session.reachedTarget() && !mansion ? 'No swapping now: the thief is waiting!' : null;
}

export class PortalPanel {
  private view: View = 'choices';
  /** Opened at the shop because there is no swap to be had: Back then closes the panel. */
  private readonly shopOnly: boolean;
  /** The word after buying something. */
  private bought = '';
  private chosen: WorldId | null = null;
  private objects: Phaser.GameObjects.GameObject[] = [];
  private items: (Focusable & { disabled?: boolean })[] = [];
  private words: string[] = [];
  private chips: { world: WorldId; tag: string; swapped: boolean }[] = [];
  private focusId = '';
  private ring: Phaser.GameObjects.Graphics | null = null;
  private keysUsed = false;
  private dirty = false;
  private closeTimer: Phaser.Time.TimerEvent | null = null;
  private closed = false;
  private stopListening: () => void;
  private onKey = (event: KeyboardEvent): void => this.key(event);

  constructor(
    private scene: Phaser.Scene,
    private close: () => void,
    private blocked: () => boolean,
  ) {
    window.addEventListener('keydown', this.onKey);
    this.shopOnly = swapClosed() !== null;
    if (this.shopOnly) this.view = 'shop';
    // If the target is reached while a swap is being chosen, the thief comes first: close, charging nothing.
    this.stopListening = session.onChange(() => {
      if ((this.view === 'choices' || this.view === 'preview') && session.reachedTarget()) this.leave();
    });
    this.build();
  }

  destroy(): void {
    this.closed = true;
    window.removeEventListener('keydown', this.onKey);
    this.stopListening();
    this.closeTimer?.remove();
    this.clear();
  }

  update(): void {
    if (this.dirty && !this.closed) this.build();
  }

  redraw(): void {
    this.dirty = true;
  }

  private leave(): void {
    if (this.closed) return;
    this.closed = true;
    this.close();
  }

  private show(view: View, focus = ''): void {
    this.view = view;
    this.focusId = focus;
    this.items = []; // the old buttons must not be pressed again
    this.dirty = true;
  }

  private back(): void {
    if (this.view === 'preview') this.show('choices', this.chosen ?? '');
    else if (this.view === 'shop' && !this.shopOnly && !swapClosed()) this.show('choices', 'shop');
    else this.leave();
  }

  private buy(goods: Goods): void {
    if (this.view !== 'shop') return;
    const done = goods === 'treat' ? session.buyTreat() : session.buyCheese();
    if (!done.ok) return;
    audio.sfx('coin');
    audio.sfx('bark');
    this.bought = thanks(session.state, goods);
    this.show('shop', `buy-${goods}`);
  }

  private confirm(): void {
    if (this.view !== 'preview' || !this.chosen) return;
    this.view = 'done'; // set first: the swap changes the game state while we listen
    if (!session.usePortal(this.chosen).ok) {
      this.view = 'preview';
      return;
    }
    audio.sfx('portalUse');
    this.show('done', 'done');
    this.closeTimer = this.scene.time.delayedCall(CONFIG.portal.successMs, () => this.leave());
  }

  // ----- Drawing -----

  private clear(): void {
    for (const object of this.objects) object.destroy();
    this.objects = [];
    this.ring?.destroy();
    this.ring = null;
    this.items = [];
    this.words = [];
    this.chips = [];
  }

  private build(): void {
    this.dirty = false;
    this.clear();
    const scene = this.scene;
    const { width, height } = scene.cameras.main; // the picture
    const cx = width / 2;
    const top = height / 2 - 250;
    const w = Math.min(width - 24, 760);
    const before = scene.children.length;

    scene.add.rectangle(0, 0, width, height, 0x0c1024, 0.7).setOrigin(0).setInteractive();
    panel(scene, cx, top + 250, w, 500);
    bevel(scene, cx - w / 2 + 12, top + 10, w - 24, 62, 16, PORTAL_COLOURS.deep, { line: PORTAL_COLOURS.teal });
    this.say(cx, top + 40, this.view === 'shop' ? 'Treats for Maya' : 'Time travel portal', 34, '#ffffff');
    const score = session.state.score;
    const short = Math.max(0, COST - score);

    if (this.view === 'shop') {
      this.say(cx, top + 92, `You have ${score} coins.`, 22);
      const closed = swapClosed();
      if (closed) this.say(cx, top + 116, closed, 17, '#5b34c9', w - 24);
      drawShop({ scene, say: (...a) => this.say(...a), button: (...a) => this.button(...a) }, session.state, cx, top, w, (goods) => this.buy(goods));
      if (this.bought) this.say(cx, top + 404, this.bought, 21, '#2f7d46');
      const label = this.shopOnly ? 'Keep playing' : 'Back';
      this.button({ id: 'back', label, x: cx, y: top + 454, w: 260, h: 70, colour: BUTTON.soft, onPress: () => this.back() });
    } else if (this.view === 'done') {
      this.say(cx, top + 190, 'Whoosh!', 48, '#5b34c9');
      this.say(cx, top + 265, `${name(this.chosen!)} comes next!`, 30);
      this.say(cx, top + 312, 'Finish this world first, then off you go.', 22);
      this.button({ id: 'done', label: 'Keep playing', x: cx, y: top + 420, w: 260, colour: BUTTON.go, onPress: () => this.leave() });
    } else {
      this.say(cx, top + 92, `A swap costs ${COST} points. You have ${score}.`, 22);
      if (short > 0) this.say(cx, top + 122, `You need ${short} more points.`, 22, '#8a2f9e');
      if (this.view === 'choices') this.buildChoices(cx, top);
      else this.buildPreview(cx, top, short);
    }

    this.objects = scene.children.list.slice(before);
    for (const object of this.objects) (object as unknown as Phaser.GameObjects.Components.Depth).setDepth(DEPTH);
    if (!this.items.some((i) => i.id === this.focusId && !i.disabled)) this.focusId = this.items.find((i) => !i.disabled)?.id ?? '';
    this.drawRing();
  }

  private say(x: number, y: number, value: string, size: number, color = '#1d2433', wrap?: number): void {
    if (!value) return;
    this.words.push(value);
    text(this.scene, x, y, value, size, { color, ...(wrap ? { wordWrap: { width: wrap } } : {}) });
  }

  private button(spec: ButtonSpec, disabled = false): void {
    const item = makeButton(this.scene, {
      ...spec,
      onPress: () => {
        if (this.closed || disabled || this.dirty || this.blocked()) return;
        audio.sfx('click');
        spec.onPress();
      },
    });
    this.items.push({ ...item, disabled });
  }

  private buildChoices(cx: number, top: number): void {
    this.say(cx, top + 164, 'Which world should come next?', 26);
    const choices = portalChoices(session.state);
    const w = 212;
    const gap = 14;
    choices.forEach((world, i) => {
      const row = Math.floor(i / 3);
      const inRow = Math.min(3, choices.length - row * 3);
      this.button({
        id: world,
        label: name(world),
        x: cx + ((i % 3) - (inRow - 1) / 2) * (w + gap),
        y: top + 236 + row * 86,
        w,
        size: 20,
        onPress: () => {
          this.chosen = world;
          this.show('preview', 'back');
        },
      });
    });
    this.button({ id: 'back', label: 'Back', x: cx - 150, y: top + 448, w: 220, colour: BUTTON.soft, onPress: () => this.back() });
    this.button({
      id: 'shop', label: 'Treats for Maya', x: cx + 130, y: top + 448, w: 300, h: 70, colour: BUTTON.warm,
      onPress: () => {
        this.bought = '';
        this.show('shop', 'buy-treat');
      },
    });
  }

  private buildPreview(cx: number, top: number, short: number): void {
    const state = session.state;
    const chosen = this.chosen!;
    const order = previewPortal(state, chosen);
    const due = state.worldOrder[state.worldIndex + 1];
    const w = 162;
    const gap = 8;
    order.forEach((world, i) => {
      const x = cx + ((i % 4) - 1.5) * (w + gap);
      const y = top + 190 + Math.floor(i / 4) * 100;
      const swapped = world === chosen || world === due;
      let tag = '';
      if (i < state.worldIndex) tag = '✓ Finished';
      else if (i === state.worldIndex) tag = '★ You are here';
      else if (world === chosen) tag = '⇄ Now next';
      else if (world === due) tag = '⇄ Moved here';
      const colour = world === chosen ? 0x6f45d8 : world === due ? 0x14877d : i === state.worldIndex ? 0xffffff : i < state.worldIndex ? 0xc4c9d6 : 0xe6e9f4;
      bevel(this.scene, x - w / 2, y - 45, w, 90, 14, colour, { line: swapped ? 0xffffff : i === state.worldIndex ? PORTAL_COLOURS.violet : undefined, lineWidth: swapped || i === state.worldIndex ? 4 : 2 });
      const ink = swapped ? '#ffffff' : '#1d2433';
      this.say(x, y - (tag ? 13 : 2), `${i + 1}. ${name(world)}`, 18, ink, w - 4);
      if (tag) this.say(x, y + 24, tag, 16, ink);
      this.chips.push({ world, tag, swapped });
    });
    this.say(cx, top + 374, `Finish ${name(state.worldOrder[state.worldIndex])}, then ${name(chosen)} comes next.`, 20);
    this.button({ id: 'back', label: 'Back', x: cx - 170, y: top + 448, w: 220, colour: BUTTON.soft, onPress: () => this.back() });
    this.button(
      { id: 'confirm', label: `Swap for ${COST} points`, x: cx + 130, y: top + 448, w: 320, colour: short > 0 ? 0xaab0c0 : BUTTON.go, onPress: () => this.confirm() },
      short > 0,
    );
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
    const step = ['ArrowLeft', 'ArrowUp'].includes(code) ? -1 : ['ArrowRight', 'ArrowDown'].includes(code) ? 1 : 0;
    const press = code === 'Enter' || code === 'NumpadEnter' || code === 'Space';
    if (!step && !press && code !== 'Tab' && code !== 'Escape') return;
    event.preventDefault();
    if (this.dirty) return;
    if (code === 'Escape') {
      if (!event.repeat) this.back();
      return;
    }
    if (!this.keysUsed) {
      this.keysUsed = true;
      this.drawRing();
    }
    const usable = this.items.filter((i) => !i.disabled);
    if (press) {
      if (!event.repeat) usable.find((i) => i.id === this.focusId)?.press();
      return;
    }
    const at = usable.findIndex((i) => i.id === this.focusId);
    const by = code === 'Tab' ? (event.shiftKey ? -1 : 1) : step;
    this.focusId = usable[(at + by + usable.length) % usable.length]?.id ?? '';
    this.drawRing();
  }

  /** For the development test hooks: what is showing, with button places in CSS pixels. */
  snapshot() {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / this.scene.scale.width;
    return {
      view: this.view,
      focus: this.focusId,
      words: this.words,
      chips: this.chips,
      buttons: this.items.map((i) => ({
        id: i.id, label: i.label, disabled: !!i.disabled, x: canvas.left + (this.scene.cameras.main.x + i.x) * k, y: canvas.top + i.y * k, w: i.w * k, h: i.h * k,
      })),
      screen: { w: canvas.width, h: canvas.height },
    };
  }
}
