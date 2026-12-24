/** Shared menu widgets: text, panels, buttons and the rotate-your-phone notice. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { STYLE, edge, lighten, shade } from '../art/style';
import { FONT } from '../shared';

export const INK_CSS = '#1d2433';

/** Something the keyboard can move to and press. x and y are the centre. */
export interface Focusable {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  press(): void;
}

export function text(
  scene: Phaser.Scene, x: number, y: number, value: string, size: number,
  opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {},
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: INK_CSS, align: 'center', ...opts })
    .setOrigin(0.5);
}

/** A rounded panel. x and y are the centre. */
export function panel(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number, colour: number = STYLE.uiPanel,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(0x151638, 0.14).fillRoundedRect(x - w / 2 + 2, y - h / 2 + 10, w + 2, h, 20);
  g.fillStyle(0x151638, 0.2).fillRoundedRect(x - w / 2 + 3, y - h / 2 + 5, w, h, 18);
  g.fillStyle(shade(colour, 0.14)).fillRoundedRect(x - w / 2, y - h / 2, w, h, 18);
  g.fillStyle(colour).fillRoundedRect(x - w / 2, y - h / 2, w, h - 6, 18);
  g.lineStyle(2, lighten(colour, 0.8)).strokeRoundedRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 10, 15);
  g.lineStyle(STYLE.outline, edge(colour, 0.72)).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 18);
  return g;
}

export interface ButtonSpec {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h?: number;
  colour?: number;
  size?: number;
  onPress: () => void;
}

export const BUTTON = { go: 0x2f9e55, plain: 0xf6f8fc, warm: 0xffa552, soft: 0xd8deea } as const;

const textColourOn = (colour: number): string => {
  const c = Phaser.Display.Color.IntegerToColor(colour);
  return c.red * 0.299 + c.green * 0.587 + c.blue * 0.114 > 140 ? INK_CSS : '#ffffff';
};

/** A chunky button that works with mouse and touch. The scene adds keyboard focus. */
export function makeButton(scene: Phaser.Scene, spec: ButtonSpec): Focusable {
  const { x, y, w, colour = BUTTON.plain } = spec;
  const h = spec.h ?? CONFIG.menu.buttonHeight;
  const g = scene.add.graphics();
  const label = text(scene, 0, 0, spec.label, spec.size ?? 26, { color: textColourOn(colour) });
  const view = scene.add.container(x, y, [g, label]);
  const draw = (hover: boolean): void => {
    const base = hover ? lighten(colour, 0.15) : colour;
    g.clear();
    g.fillStyle(shade(colour, 0.35)).fillRoundedRect(-w / 2, -h / 2, w, h, 16);
    g.fillStyle(base).fillRoundedRect(-w / 2, -h / 2, w, h - 6, 16);
    g.fillStyle(lighten(base, 0.22)).fillRoundedRect(-w / 2 + 6, -h / 2 + 5, w - 12, (h - 6) * 0.36, 11);
    g.lineStyle(STYLE.outline, edge(colour, 0.68)).strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
  };
  draw(false);
  label.y = -3;
  const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
  let down = false;
  const release = (): void => {
    down = false;
    view.setScale(1);
    draw(false);
  };
  zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => draw(true));
  zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, release);
  zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
    down = true;
    view.setScale(0.96);
  });
  zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
    const pressed = down;
    release();
    if (pressed) spec.onPress();
  });
  return { id: spec.id, label: spec.label, x, y, w, h, press: spec.onPress };
}

/** The "turn your phone sideways" cover, shown on touch devices held in portrait. */
export function rotateNotice(): { showing(): boolean; destroy(): void } {
  const div = document.createElement('div');
  div.id = 'menu-rotate-notice';
  div.style.cssText =
    'position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;' +
    `gap:18px;padding:32px;text-align:center;background:#1d3557;color:#fff;font-family:${FONT};z-index:30`;
  div.innerHTML =
    '<div style="width:56px;height:96px;border:6px solid #ffd23f;border-radius:12px;transform:rotate(90deg);margin:8px 0 20px"></div>' +
    '<div style="font-size:28px;font-weight:bold">Turn your phone sideways</div>' +
    '<div style="font-size:18px">The chase is waiting for you.</div>';
  document.body.appendChild(div);
  const check = (): void => {
    const portrait = navigator.maxTouchPoints > 0 && window.innerHeight > window.innerWidth;
    div.style.display = portrait ? 'flex' : 'none';
  };
  window.addEventListener('resize', check);
  check();
  return {
    showing: () => div.style.display !== 'none',
    destroy() {
      window.removeEventListener('resize', check);
      div.remove();
    },
  };
}
