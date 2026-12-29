/**
 * The "peek view": before a level starts, the camera flies over the real level.
 * This draws the film bars, the world name, the captions and Skip, and moves the camera.
 * The level itself stays on hold until onDone is called.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { STYLE } from '../art/style';
import { reducedMotion } from '../motion';
import { PICTURE_EVENT } from '../ui/picture';
import { BUTTON, makeButton, panel, rotateNotice, text, type Focusable } from '../ui/widgets';
import { planPeek, type PeekPlan, type Scroll } from './peekPlan';

export class Peek {
  private plan: PeekPlan;
  private elapsed = 0;
  private done = false;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private words!: Phaser.GameObjects.Text;
  private captionBox!: Phaser.GameObjects.Container;
  private veil!: Phaser.GameObjects.Rectangle;
  private skipButton!: Focusable;
  private notice = rotateNotice();

  constructor(
    private scene: Phaser.Scene,
    level: LevelData,
    private title: string,
    home: Scroll,
    private onDone: () => void,
  ) {
    const cam = scene.cameras.main;
    this.plan = planPeek(level, home, { width: cam.width, height: cam.height });
    this.draw();
    window.addEventListener('keydown', this.onKey);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.lateSkip, this);
    scene.game.events.on(PICTURE_EVENT, this.draw, this);
    this.apply();
  }

  private onKey = (event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || this.notice.showing()) return;
    event.preventDefault();
    // Skip is the only button, so Enter and Space work at once. Other keys wait a moment.
    if (['Enter', 'NumpadEnter', 'Space'].includes(event.code)) this.finish();
    else this.lateSkip();
  };

  private lateSkip(): void {
    if (this.elapsed >= CONFIG.story.skipAfterMs) this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.onDone();
  }

  private draw(): void {
    for (const part of this.parts) part.destroy();
    const { scene } = this;
    const { width, height } = scene.cameras.main; // the picture
    const bar = CONFIG.story.peek.barHeight;
    const before = scene.children.length;
    this.veil = scene.add.rectangle(0, 0, width, height, 0x0c1524).setOrigin(0).setAlpha(0);
    scene.add.rectangle(0, 0, width, bar, 0x0c1524).setOrigin(0);
    scene.add.rectangle(0, height - bar, width, bar, 0x0c1524).setOrigin(0);
    text(scene, width / 2, bar / 2, this.title, 26, { color: '#ffffff' });
    const back = panel(scene, 0, 0, 460, 56);
    this.words = text(scene, 0, 0, '', 26);
    this.captionBox = scene.add.container(width / 2, height - bar - 44, [back, this.words]);
    this.skipButton = makeButton(scene, {
      id: 'skip', label: 'Skip', x: width - 76, y: 50, w: 124, colour: BUTTON.plain, onPress: () => this.finish(),
    });
    // The same ring as the menus, so it is clear that Enter presses Skip.
    if (navigator.maxTouchPoints === 0) {
      const { x, y, w, h } = this.skipButton;
      const ring = scene.add.graphics();
      ring.lineStyle(9, STYLE.ink).strokeRoundedRect(x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10, 21);
      ring.lineStyle(4, 0xff4fa3).strokeRoundedRect(x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10, 21);
    }
    // Above the level, and fixed to the screen while the camera moves.
    this.parts = scene.children.list.slice(before) as Phaser.GameObjects.GameObject[];
    for (const part of this.parts) {
      const fixed = part as unknown as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth;
      fixed.setScrollFactor(0);
      fixed.setDepth(60);
    }
    this.veil.setDepth(59); // under the bars, the words and Skip
    this.apply();
  }

  private apply(): void {
    // Reduced motion: still views that fade, with no flying between them.
    const frame = reducedMotion() ? this.plan.stillAt(this.elapsed, CONFIG.calm.fadeMs) : { ...this.plan.at(this.elapsed), veil: 0 };
    const cam = this.scene.cameras.main;
    cam.scrollX = frame.x;
    cam.scrollY = frame.y;
    if (!this.words) return;
    this.veil.setAlpha(frame.veil);
    if (this.words.text !== frame.caption) this.words.setText(frame.caption);
    this.captionBox.setVisible(frame.caption !== '');
  }

  update(delta: number): void {
    if (this.done || this.notice.showing()) return;
    this.elapsed += delta;
    if (this.elapsed >= this.plan.totalMs) return this.finish();
    this.apply();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.lateSkip, this);
    this.scene.game.events.off(PICTURE_EVENT, this.draw, this);
    this.notice.destroy();
    for (const part of this.parts) part.destroy();
    this.parts = [];
  }

  /** For the development test hooks. */
  get state() {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / this.scene.scale.width;
    const { x, y, w, h } = this.skipButton;
    return {
      elapsed: this.elapsed,
      totalMs: this.plan.totalMs,
      stops: this.plan.stops,
      title: this.title,
      caption: this.words.text,
      veil: this.veil.alpha,
      skip: { x: canvas.left + (this.scene.cameras.main.x + x) * k, y: canvas.top + y * k, w: w * k, h: h * k },
    };
  }
}
