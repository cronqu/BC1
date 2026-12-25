/**
 * The on-screen controls, laid out like a handheld console: a four-way pad under the left thumb,
 * jump and "use" on a diagonal under the right thumb, and pause at the top right.
 * Every finger is read each frame, and the result is fed to the touch input source.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, circle, css, gradient, path, roundRect } from '../art/canvas';
import { touchSource } from '../input';
import type { Button } from '../input/InputState';
import { ui } from '../shared';

const INK = 0x1d2433;

type Direction = 'left' | 'right' | 'up' | 'down';
/** Clockwise from the right, matching screen angles. */
const DIRECTIONS: Direction[] = ['right', 'down', 'left', 'up'];

/** One thing to press. For a direction, x and y are the middle of that arm of the pad. */
export interface TouchButton {
  name: Button;
  x: number;
  y: number;
  r: number;
  visible: boolean;
  /** False while the use button is dim. */
  enabled: boolean;
}

export interface Pad {
  x: number;
  y: number;
  r: number;
  visible: boolean;
}

/** A round glassy button with its sign. */
function touchTexture(scene: Phaser.Scene, name: Button, r: number): string {
  const m = r + 6;
  return canvasTexture(scene, `touch-${name}-${Math.round(r)}`, m * 2, m * 2, (c) => {
    c.translate(m, m);
    const s = r * 0.45;
    circle(c, 0, 3, r + 2, css(0x0e1038, 0.22));
    circle(c, 0, 0, r, glass(c, r));
    c.strokeStyle = css(INK, 0.85);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
    const fill = css(INK, 0.9);
    const shape = (points: [number, number][]): void => {
      path(c, points);
      c.fillStyle = fill;
      c.fill();
    };
    c.fillStyle = fill;
    if (name === 'jump') {
      shape([[0, -s * 1.1], [-s, 0], [s, 0]]);
      c.fillRect(-s * 0.35, 0, s * 0.7, s * 0.6);
      c.fillRect(-s, s * 0.85, s * 2, s * 0.25);
    } else if (name === 'action') {
      // a simple hand
      const block = (x: number, y: number, w: number, h: number, k: number): void => {
        roundRect(c, x, y, w, h, k);
        c.fill();
      };
      block(-s * 0.7, -s * 0.2, s * 1.4, s * 1.2, s * 0.4);
      for (let i = 0; i < 4; i++) block(-s * 0.7 + i * s * 0.36, -s, s * 0.3, s, s * 0.14);
    } else {
      c.fillRect(-s * 0.7, -s * 0.8, s * 0.45, s * 1.6);
      c.fillRect(s * 0.25, -s * 0.8, s * 0.45, s * 1.6);
    }
  });
}

const glass = (c: CanvasRenderingContext2D, r: number): CanvasGradient =>
  gradient(c, 0, -r, 0, r, [[0, 0xffffff, 0.78], [0.55, 0xe4e0f8, CONFIG.touch.opacity], [1, 0xc4bdf0, CONFIG.touch.opacity]]);

/** The outline of the cross: four arms of half width `a`, reaching `r` from the middle. */
function cross(c: CanvasRenderingContext2D, r: number, a: number): void {
  const k = a * 0.45;
  c.beginPath();
  c.moveTo(-a, -a);
  c.arcTo(-a, -r, a, -r, k);
  c.arcTo(a, -r, a, -a, k);
  c.lineTo(a, -a);
  c.arcTo(r, -a, r, a, k);
  c.arcTo(r, a, a, a, k);
  c.lineTo(a, a);
  c.arcTo(a, r, -a, r, k);
  c.arcTo(-a, r, -a, a, k);
  c.lineTo(-a, a);
  c.arcTo(-r, a, -r, -a, k);
  c.arcTo(-r, -a, -a, -a, k);
  c.closePath();
}

const arrow = (c: CanvasRenderingContext2D, r: number, fill: string): void => {
  // Points right. The caller turns the canvas for the other arms.
  path(c, [[r * 0.86, 0], [r * 0.56, -r * 0.21], [r * 0.56, r * 0.21]]);
  c.fillStyle = fill;
  c.fill();
};

function padTexture(scene: Phaser.Scene, r: number): string {
  const m = r + 8;
  return canvasTexture(scene, `touch-pad-${Math.round(r)}`, m * 2, m * 2, (c) => {
    c.translate(m, m);
    const a = r * 0.36;
    // A faint round well shows where the thumb may roam.
    circle(c, 0, 0, r + 6, css(0x0e1038, 0.16));
    c.translate(0, 3);
    cross(c, r + 2, a + 2);
    c.fillStyle = css(0x0e1038, 0.22);
    c.fill();
    c.translate(0, -3);
    cross(c, r, a);
    c.fillStyle = glass(c, r);
    c.fill();
    c.strokeStyle = css(INK, 0.85);
    c.lineWidth = 3;
    c.stroke();
    circle(c, 0, 0, a * 0.55, css(INK, 0.16));
    for (let i = 0; i < 4; i++) {
      arrow(c, r, css(INK, 0.9));
      c.rotate(Math.PI / 2);
    }
  });
}

/** The lit, pushed-in look of one arm (the right one; turned for the others). */
function armTexture(scene: Phaser.Scene, r: number): string {
  const m = r + 8;
  return canvasTexture(scene, `touch-pad-arm-${Math.round(r)}`, m * 2, m * 2, (c) => {
    c.translate(m, m);
    const a = r * 0.36;
    roundRect(c, a * 0.5, -a + 3, r - a * 0.5 - 3, a * 2 - 6, a * 0.4);
    c.fillStyle = gradient(c, a, 0, r, 0, [[0, 0xffd070, 0.55], [1, 0xff9348, 0.95]]);
    c.fill();
    c.strokeStyle = css(0x9a4a12, 0.9);
    c.lineWidth = 3;
    c.stroke();
    arrow(c, r, css(0xfdfdfd));
  });
}

/** A warm ring behind the use button while there is something to use. */
function haloTexture(scene: Phaser.Scene, r: number): string {
  const m = r * 1.4;
  return canvasTexture(scene, `touch-halo-${Math.round(r)}`, m * 2, m * 2, (c) => {
    const g = c.createRadialGradient(m, m, r * 0.8, m, m, m);
    g.addColorStop(0, css(0xffa650, 0.9));
    g.addColorStop(1, css(0xffa650, 0));
    circle(c, m, m, m, g);
  });
}

export interface TouchState {
  /** True on a touch screen. */
  touch: boolean;
  /** False while a menu or panel is open. */
  open: boolean;
  /** True while the player is held still: the game controls go away. */
  held: boolean;
  canPause: boolean;
}

export class TouchControls {
  readonly buttons: TouchButton[];
  readonly pad: Pad = { x: 0, y: 0, r: 0, visible: false };

  private views = new Map<Button, { view: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image }>();
  private padView: Phaser.GameObjects.Container;
  private padFace: Phaser.GameObjects.Image;
  private arms: Record<Direction, Phaser.GameObjects.Image>;
  private halo: Phaser.GameObjects.Image;
  /** Which right-hand or pause button each finger is holding. */
  private fingers = new Map<number, Button>();
  /** Fingers that pressed "use" while it was bright. */
  private armed = new Set<number>();
  private slack = 0;

  constructor(private scene: Phaser.Scene) {
    const names: Button[] = ['left', 'right', 'jump', 'up', 'down', 'action', 'pause'];
    this.buttons = names.map((name) => ({ name, x: 0, y: 0, r: 0, visible: false, enabled: true }));

    this.padFace = scene.add.image(0, 0, '__DEFAULT');
    const arms = DIRECTIONS.map((_, i) => scene.add.image(0, 0, '__DEFAULT').setAngle(i * 90).setVisible(false));
    this.arms = { right: arms[0], down: arms[1], left: arms[2], up: arms[3] };
    this.padView = scene.add.container(0, 0, [this.padFace, ...arms]).setVisible(false).setDepth(10);

    this.halo = scene.add.image(0, 0, '__DEFAULT').setVisible(false).setDepth(9);
    for (const name of ['jump', 'action', 'pause'] as const) {
      const face = scene.add.image(0, 0, '__DEFAULT');
      this.views.set(name, { face, view: scene.add.container(0, 0, [face]).setVisible(false).setDepth(10) });
    }
  }

  button(name: Button): TouchButton {
    return this.buttons.find((b) => b.name === name)!;
  }

  /** Places everything for the screen size. `shown` is CSS pixels per game pixel. */
  layout(width: number, height: number, shown: number, touch: boolean): void {
    const T = CONFIG.touch;
    const radius = (design: number, minCss: number): number => Math.ceil(Math.max(design, minCss / shown) / 2);
    this.slack = T.gap / 2;

    const padR = radius(T.padSize, T.padMinCssPx);
    Object.assign(this.pad, { x: T.margin + padR, y: height - T.margin - padR, r: padR });
    this.padView.setPosition(this.pad.x, this.pad.y);
    this.padFace.setTexture(padTexture(this.scene, padR));
    for (const arm of Object.values(this.arms)) arm.setTexture(armTexture(this.scene, padR));

    // The middle of each arm, with a circle that stays inside that direction's slice.
    const at = padR * T.padArmAt;
    const fit = at * Math.sin(Phaser.Math.DegToRad(T.padCardinalDeg / 2));
    DIRECTIONS.forEach((name, i) => {
      const angle = (i * Math.PI) / 2;
      Object.assign(this.button(name), {
        x: this.pad.x + Math.round(Math.cos(angle)) * at,
        y: this.pad.y + Math.round(Math.sin(angle)) * at,
        r: fit,
      });
    });

    const jumpR = radius(T.jumpSize, T.jumpMinCssPx);
    const useR = radius(T.useSize, T.useMinCssPx);
    const inset = height - T.margin - jumpR * 2 >= T.raceBarBottom ? T.margin : T.rightInset;
    const jump = { x: width - inset - jumpR, y: height - T.margin - jumpR, r: jumpR };
    const apart = jumpR + useR + this.slack * 2 + T.betweenCssPx / shown;
    const tilt = Phaser.Math.DegToRad(T.useAngleDeg);
    Object.assign(this.button('jump'), jump);
    Object.assign(this.button('action'), { x: jump.x - Math.cos(tilt) * apart, y: jump.y - Math.sin(tilt) * apart, r: useR });

    // Mouse players get a small pause button.
    const pauseR = touch ? radius(T.buttonSize, T.minCssPx) : CONFIG.hud.desktopPauseSize / 2;
    const edge = touch ? T.margin : 14;
    Object.assign(this.button('pause'), { x: width - edge - pauseR, y: edge + pauseR, r: pauseR });

    for (const [name, { view, face }] of this.views) {
      const b = this.button(name);
      view.setPosition(b.x, b.y);
      face.setTexture(touchTexture(this.scene, name, b.r));
    }
    const use = this.button('action');
    this.halo.setTexture(haloTexture(this.scene, useR)).setPosition(use.x, use.y);
  }

  /** A finger has just touched the screen: act at once, so a very quick tap is not lost. */
  down(p: Phaser.Input.Pointer): void {
    this.fingers.delete(p.id);
    this.armed.delete(p.id);
    if (this.onPad(p)) {
      for (const name of this.directions(p)) touchSource.press(name);
      return;
    }
    const b = this.buttonAt(p.x, p.y);
    if (!b) return;
    this.fingers.set(p.id, b.name);
    if (b.name === 'action') {
      if (!ui.canInteract) return;
      this.armed.add(p.id);
    }
    touchSource.press(b.name);
  }

  update(state: TouchState): void {
    const playing = state.touch && state.open && !state.held;
    this.pad.visible = playing;
    const { x, y, r } = this.pad;
    const half = CONFIG.player.width / 2;
    const hero = ui.player;
    const behind = hero.x + half > x - r && hero.x - half < x + r && hero.bottom > y - r && hero.top < y + r;
    this.padView.setVisible(playing).setAlpha(behind ? CONFIG.touch.padCoveringAlpha : 1);
    for (const b of this.buttons) {
      b.visible = b.name === 'pause' ? state.open && state.canPause : playing;
      this.views.get(b.name)?.view.setVisible(b.visible);
    }

    // Poll every finger.
    const held = new Set<Button>();
    for (const p of this.scene.input.manager.pointers) {
      if (!p.isDown || !p.wasTouch) {
        this.fingers.delete(p.id);
        this.armed.delete(p.id);
        continue;
      }
      // A finger that went down on the pad only ever steers.
      if (this.onPad(p)) {
        if (playing) for (const name of this.directions(p)) held.add(name);
        continue;
      }
      const b = this.buttonFor(p);
      if (!b) {
        this.fingers.delete(p.id);
        continue;
      }
      this.fingers.set(p.id, b.name);
      if (b.name !== 'action' || this.armed.has(p.id)) held.add(b.name);
    }

    for (const b of this.buttons) {
      if (held.has(b.name)) touchSource.press(b.name);
      else touchSource.release(b.name);
    }
    for (const name of DIRECTIONS) this.arms[name].setVisible(held.has(name));
    for (const [name, { view }] of this.views) view.setScale(held.has(name) ? 0.9 : 1);
    this.views.get('jump')!.face.setTint(held.has('jump') ? 0xffd9a0 : 0xffffff);
    this.showUse(held.has('action'));
  }

  /** The use button stays in its place: dim with nothing to use, bright and pulsing otherwise. */
  private showUse(pressed: boolean): void {
    const use = this.button('action');
    use.enabled = ui.canInteract;
    const { view } = this.views.get('action')!;
    const beat = Math.sin((this.scene.time.now / CONFIG.touch.usePulseMs) * Math.PI * 2);
    view.setAlpha(use.enabled ? 1 : CONFIG.touch.useDimAlpha);
    if (use.enabled && !pressed) view.setScale(1 + 0.05 * beat);
    this.halo.setVisible(use.visible && use.enabled).setAlpha(0.65 + 0.3 * beat);
  }

  /** Whether this finger went down on the pad or in the corner beside it. */
  private onPad(p: Phaser.Input.Pointer): boolean {
    const { x, y, r } = this.pad;
    if (r === 0 || !this.pad.visible) return false;
    const reach = r * CONFIG.touch.padReach;
    return Math.hypot(p.downX - x, p.downY - y) <= reach && p.downX <= x + r * 1.5 && p.downY >= y - r * 1.4;
  }

  /** The one or two directions under a pad finger, from its angle to the middle of the pad. */
  private directions(p: Phaser.Input.Pointer): Direction[] {
    const T = CONFIG.touch;
    const dx = p.x - this.pad.x;
    const dy = p.y - this.pad.y;
    const far = Math.hypot(dx, dy);
    if (far < this.pad.r * T.padDeadZone || far > this.pad.r * T.padReach) return [];
    const angle = Phaser.Math.RadToDeg(Math.atan2(dy, dx));
    // A straight direction owns a wider slice than the diagonal beside it.
    const half = 90 - T.padCardinalDeg / 2;
    return DIRECTIONS.filter((_, i) => Math.abs(Phaser.Math.Angle.WrapDegrees(angle - i * 90)) < half);
  }

  private buttonAt(x: number, y: number): TouchButton | undefined {
    return this.buttons.find(
      (b) => this.views.has(b.name) && b.visible && Phaser.Math.Distance.Between(x, y, b.x, b.y) <= b.r + this.slack,
    );
  }

  /** The button under a finger. A finger that slides a little off keeps the one it had. */
  private buttonFor(p: Phaser.Input.Pointer): TouchButton | undefined {
    const under = this.buttonAt(p.x, p.y);
    if (under) return under;
    const name = this.fingers.get(p.id);
    if (!name) return undefined;
    const b = this.button(name);
    return b.visible && Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) <= b.r * CONFIG.touch.keepHold ? b : undefined;
  }
}
