/** Score, lives, pause, messages, touch buttons and the portrait notice. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { input, touchSource } from '../input';
import type { Button } from '../input/InputState';
import { session } from '../session';
import { EVENTS, FONT, ui, type HintId } from '../shared';

const INK = 0x1d2433;

const HINTS: Record<HintId, { keys: string; touch: string }> = {
  move: { keys: 'Arrow keys or A and D to move', touch: 'Hold the arrow buttons to move' },
  jump: { keys: 'Space to jump. Hold for a higher jump', touch: 'Tap the jump button. Hold for higher' },
  climb: { keys: 'Up and Down (or W and S) to climb', touch: 'Use the up and down buttons to climb' },
  interact: { keys: 'Press E to use the lever', touch: 'Tap the hand button to use the lever' },
};

interface TouchButton {
  name: Button;
  view: Phaser.GameObjects.Container;
  face: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  r: number;
}

interface Message {
  box: Phaser.GameObjects.Container;
  msLeft: number;
  id?: HintId;
}

export class HudScene extends Phaser.Scene {
  buttons: TouchButton[] = [];
  isTouch = false;

  private score!: Phaser.GameObjects.Text;
  private lives!: Phaser.GameObjects.Text;
  private hint: Message | null = null;
  private toast: Message | null = null;
  private hintQueue: HintId[] = [];
  private seenHints = new Set<HintId>();
  private overlay: Phaser.GameObjects.Container | null = null;
  private targetShown = false;
  private notice!: HTMLDivElement;
  private portrait = false;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.isTouch = navigator.maxTouchPoints > 0;
    window.addEventListener('touchstart', () => this.enableTouch(), { once: true, passive: true });
    this.input.addPointer(CONFIG.touch.pointers);

    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.92).fillRoundedRect(14, 12, 286, 46, 23);
    panel.lineStyle(3, INK).strokeRoundedRect(14, 12, 286, 46, 23);
    this.add.image(40, 35, 'coin').setScale(1.25);
    this.add.image(218, 36, 'heart');
    const style = { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#1d2433' };
    this.score = this.add.text(62, 35, '', style).setOrigin(0, 0.5);
    this.lives = this.add.text(240, 35, '', style).setOrigin(0, 0.5);
    this.refresh();
    const stop = session.onChange(() => this.refresh());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);

    this.buildButtons();
    this.buildNotice();

    const events = this.game.events;
    events.on(EVENTS.hint, this.queueHint, this);
    events.on(EVENTS.toast, this.showToast, this);
    events.on(EVENTS.outOfLives, this.showOutOfLives, this);
    events.on(EVENTS.levelStart, this.onLevelStart, this);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch || ui.paused) return;
      const b = this.buttonAt(p.x, p.y);
      if (b) touchSource.press(b.name);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !ui.paused && !this.portrait) this.setPaused(true);
    });
    this.layout();
  }

  update(_time: number, delta: number): void {
    if (input.pausePressed() && !this.portrait && !ui.outOfLives) this.setPaused(!ui.paused);
    this.updateButtons();
    if (ui.paused || this.portrait) return;

    for (const message of [this.hint, this.toast]) if (message) message.msLeft -= delta;
    // The lever hint goes away as soon as there is nothing left to use.
    if (this.hint?.id === 'interact' && !ui.canInteract) this.hint.msLeft = 0;
    for (const message of [this.hint, this.toast]) if (message) this.fadeOverPlayer(message.box);
    if (this.hint && this.hint.msLeft <= 0) {
      this.hint.box.destroy();
      this.hint = null;
    }
    if (this.toast && this.toast.msLeft <= 0) {
      this.toast.box.destroy();
      this.toast = null;
    }
    const next = !this.hint ? this.hintQueue.shift() : undefined;
    if (next) {
      const text = HINTS[next][this.isTouch ? 'touch' : 'keys'];
      this.hint = { box: this.pill(text, CONFIG.hud.hintY, 0xffffff), msLeft: CONFIG.hud.hintMs, id: next };
    }
  }

  private fadeOverPlayer(box: Phaser.GameObjects.Container): void {
    const pill = box.getBounds();
    const half = CONFIG.player.width / 2;
    const { x, top, bottom } = ui.player;
    const covering = x + half > pill.left && x - half < pill.right && bottom > pill.top && top < pill.bottom;
    box.setAlpha(covering ? CONFIG.hud.coveringAlpha : 1);
  }

  private refresh(): void {
    const s = session.state;
    this.score.setText(`${s.score} / ${CONFIG.points.worldTarget}`);
    this.lives.setText(`${s.lives}`);
    if (!this.targetShown && session.reachedTarget()) {
      this.targetShown = true;
      this.showToast(`${CONFIG.points.worldTarget} points! Target reached.`);
    }
  }

  private queueHint(id: HintId): void {
    if (this.seenHints.has(id)) return;
    this.seenHints.add(id);
    // A hint about something within reach right now jumps the queue and replaces the old one.
    if (id === 'climb' || id === 'interact') {
      this.hintQueue.unshift(id);
      if (this.hint) this.hint.msLeft = 0;
    } else {
      this.hintQueue.push(id);
      // Do not leave the next hint waiting while the player walks past what it is about.
      if (this.hint) this.hint.msLeft = Math.min(this.hint.msLeft, CONFIG.hud.hintMinMs);
    }
  }

  private showToast(text: string): void {
    this.toast?.box.destroy();
    this.toast = { box: this.pill(text, CONFIG.hud.toastY, 0xffe27a), msLeft: CONFIG.hud.toastMs };
  }

  private pill(text: string, y: number, colour: number): Phaser.GameObjects.Container {
    const label = this.add
      .text(0, 0, text, { fontFamily: FONT, fontSize: '21px', fontStyle: 'bold', color: '#1d2433' })
      .setOrigin(0.5);
    const w = label.width + 34;
    const h = label.height + 12;
    const back = this.add.graphics();
    back.fillStyle(colour, 0.94).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    back.lineStyle(3, INK).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    return this.add.container(this.scale.width / 2, y, [back, label]).setDepth(5);
  }

  private onLevelStart(): void {
    this.overlay?.destroy();
    this.overlay = null;
    touchSource.clearEdges();
  }

  private showOutOfLives(): void {
    this.overlay?.destroy();
    this.overlay = this.makeOverlay('Out of lives', 'Starting the yard again...');
  }

  private makeOverlay(title: string, subtitle: string): Phaser.GameObjects.Container {
    const { width, height } = this.scale;
    const shade = this.add.rectangle(0, 0, width, height, 0x0c1524, 0.72).setOrigin(0).setInteractive();
    const head = this.add
      .text(width / 2, height / 2 - 70, title, { fontFamily: FONT, fontSize: '54px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    const sub = this.add
      .text(width / 2, height / 2 - 14, subtitle, { fontFamily: FONT, fontSize: '22px', color: '#d8e2f2' })
      .setOrigin(0.5);
    return this.add.container(0, 0, [shade, head, sub]).setDepth(30);
  }

  setPaused(paused: boolean): void {
    if (ui.paused === paused) return;
    ui.paused = paused;
    this.overlay?.destroy();
    this.overlay = null;
    if (paused) {
      this.scene.pause('Level');
      this.overlay = this.makePauseMenu();
    } else {
      if (!this.portrait) this.scene.resume('Level');
      input.clearEdges();
      this.hint?.box.setVisible(true);
      this.toast?.box.setVisible(true);
    }
  }

  private makePauseMenu(): Phaser.GameObjects.Container {
    const menu = this.makeOverlay('Paused', 'Take a breather.');
    const { width, height } = this.scale;
    const button = this.add.graphics();
    button.fillStyle(0x45b649).fillRoundedRect(width / 2 - 120, height / 2 + 24, 240, 68, 18);
    button.lineStyle(3, 0xffffff).strokeRoundedRect(width / 2 - 120, height / 2 + 24, 240, 68, 18);
    const label = this.add
      .text(width / 2, height / 2 + 58, 'Resume', { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    const hit = this.add.zone(width / 2, height / 2 + 58, 240, 68).setInteractive({ useHandCursor: true });
    hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.setPaused(false));
    button.fillStyle(0x3b465c).fillRoundedRect(width / 2 - 170, height / 2 + 108, 340, 44, 14);
    const later = this.add
      .text(width / 2, height / 2 + 130, 'Save now, coming in phase 2', { fontFamily: FONT, fontSize: '19px', color: '#c3ccdc' })
      .setOrigin(0.5);
    menu.add([button, label, hit, later]);
    this.hint?.box.setVisible(false);
    this.toast?.box.setVisible(false);
    return menu;
  }

  private enableTouch(): void {
    if (this.isTouch) return;
    this.isTouch = true;
    this.layout();
  }

  private buildButtons(): void {
    const names: Button[] = ['left', 'right', 'jump', 'up', 'down', 'action', 'pause'];
    this.buttons = names.map((name) => {
      const face = this.add.graphics();
      const view = this.add.container(0, 0, [face]).setVisible(false).setDepth(10);
      return { name, view, face, x: 0, y: 0, r: 0 };
    });
  }

  private drawButton(b: TouchButton): void {
    const g = b.face;
    const r = b.r;
    const s = r * 0.45;
    g.clear();
    g.fillStyle(0xffffff, CONFIG.touch.opacity).fillCircle(0, 0, r);
    g.lineStyle(3, INK, 0.85).strokeCircle(0, 0, r);
    g.fillStyle(INK, 0.9);
    if (b.name === 'left') g.fillTriangle(-s, 0, s * 0.7, -s, s * 0.7, s);
    else if (b.name === 'right') g.fillTriangle(s, 0, -s * 0.7, -s, -s * 0.7, s);
    else if (b.name === 'up') g.fillTriangle(0, -s, -s, s * 0.7, s, s * 0.7);
    else if (b.name === 'down') g.fillTriangle(0, s, -s, -s * 0.7, s, -s * 0.7);
    else if (b.name === 'jump') {
      g.fillTriangle(0, -s * 1.1, -s, 0, s, 0);
      g.fillRect(-s * 0.35, 0, s * 0.7, s * 0.6);
      g.fillRect(-s, s * 0.85, s * 2, s * 0.25);
    } else if (b.name === 'action') {
      // a simple hand
      g.fillRoundedRect(-s * 0.7, -s * 0.2, s * 1.4, s * 1.2, s * 0.4);
      for (let i = 0; i < 4; i++) g.fillRoundedRect(-s * 0.7 + i * s * 0.36, -s, s * 0.3, s, s * 0.14);
    } else {
      g.fillRect(-s * 0.7, -s * 0.8, s * 0.45, s * 1.6);
      g.fillRect(s * 0.25, -s * 0.8, s * 0.45, s * 1.6);
    }
  }

  /** Place everything that depends on the screen size. */
  private layout(): void {
    const { width, height } = this.scale;
    const T = CONFIG.touch;
    // Grow the buttons if the screen scales them below a comfortable size.
    const shown = this.scale.displayScale.x > 0 ? 1 / this.scale.displayScale.x : 1;
    const size = Math.max(T.buttonSize, Math.ceil(T.minCssPx / shown));
    const r = size / 2;
    const step = size + T.gap;
    const bottom = height - T.margin - r;
    const right = width - T.margin - r;
    const spots: Record<Button, [number, number]> = {
      left: [T.margin + r, bottom],
      right: [T.margin + r + step, bottom],
      jump: [right, bottom],
      up: [right - step, bottom],
      down: [right - step * 2, bottom],
      action: [right - step, bottom],
      pause: [right, T.margin + r],
    };
    for (const b of this.buttons) {
      [b.x, b.y] = spots[b.name];
      b.r = r;
      b.view.setPosition(b.x, b.y);
      this.drawButton(b);
    }
    for (const message of [this.hint, this.toast]) message?.box.setX(width / 2);
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = ui.paused ? this.makePauseMenu() : null;
    }
    this.checkOrientation();
  }

  private buttonAt(x: number, y: number): TouchButton | undefined {
    const slack = CONFIG.touch.gap / 2;
    return this.buttons.find((b) => b.view.visible && Phaser.Math.Distance.Between(x, y, b.x, b.y) <= b.r + slack);
  }

  private updateButtons(): void {
    for (const b of this.buttons) {
      let visible = this.isTouch && !ui.paused && !ui.outOfLives;
      if (b.name === 'up' || b.name === 'down') visible &&= ui.nearLadder;
      if (b.name === 'action') visible &&= ui.canInteract;
      b.view.setVisible(visible);
    }
    const action = this.buttons.find((b) => b.name === 'action')!;
    const up = this.buttons.find((b) => b.name === 'up')!;
    const down = this.buttons.find((b) => b.name === 'down')!;
    action.x = up.view.visible ? down.x - (up.x - down.x) : up.x;
    action.view.x = action.x;

    // Poll every finger, so sliding from one button to another switches cleanly.
    const held = new Set<Button>();
    for (const p of this.input.manager.pointers) {
      if (!p.isDown || !p.wasTouch) continue;
      const b = this.buttonAt(p.x, p.y);
      if (b) held.add(b.name);
    }
    for (const b of this.buttons) {
      if (held.has(b.name)) touchSource.press(b.name);
      else touchSource.release(b.name);
      b.view.setScale(held.has(b.name) ? 0.92 : 1);
    }
  }

  private buildNotice(): void {
    const div = document.createElement('div');
    div.id = 'rotate-notice';
    div.style.cssText =
      'position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;' +
      `gap:18px;padding:32px;text-align:center;background:#1d3557;color:#fff;font-family:${FONT};z-index:10`;
    div.innerHTML =
      '<div style="width:56px;height:96px;border:6px solid #ffd23f;border-radius:12px;transform:rotate(90deg);margin:8px 0 20px"></div>' +
      '<div style="font-size:28px;font-weight:bold">Turn your phone sideways</div>' +
      '<div style="font-size:18px">The yard is waiting for you.</div>';
    document.body.appendChild(div);
    this.notice = div;
    window.addEventListener('resize', () => this.checkOrientation());
  }

  private checkOrientation(): void {
    const portrait = this.isTouch && window.innerHeight > window.innerWidth;
    this.notice.style.display = portrait ? 'flex' : 'none';
    if (portrait === this.portrait) return;
    this.portrait = portrait;
    if (portrait) {
      touchSource.clear();
      this.scene.pause('Level');
    } else if (!ui.paused) {
      this.scene.resume('Level');
      input.clearEdges();
    }
  }
}
