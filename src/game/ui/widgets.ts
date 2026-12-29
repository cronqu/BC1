/** Shared menu widgets: text, panels, buttons and the rotate-your-phone notice. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { canvasTexture, css, gradient, roundRect } from '../art/canvas';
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

/** A story caption: its size, and the widest it may be on its 480 px panel so that both ends stay clear. */
export const CAPTION = { size: 27, maxWidth: 420 } as const;

/** Sets a caption's words at the usual size, or a little smaller when they would all but fill the panel. */
export function setCaption(words: Phaser.GameObjects.Text, value: string): void {
  words.setFontSize(CAPTION.size).setText(value);
  if (words.width > CAPTION.maxWidth) words.setFontSize(Math.floor((CAPTION.size * CAPTION.maxWidth) / words.width));
}

const DEEP = 0x0e1038;
/** Room around a face for its shadow. */
const SHADOW = 10;

interface FaceLook {
  alpha?: number;
  line?: number;
  lineWidth?: number;
  gloss?: boolean; // a bright band along the top, for things to press
}

/** The baked picture of a raised face. Baking keeps its curves smooth and costs nothing to draw again. */
export function faceTexture(scene: Phaser.Scene, w: number, h: number, radius: number, colour: number, look: FaceLook = {}): string {
  const { alpha = 1, line = edge(colour, 0.75), lineWidth = STYLE.outline, gloss = false } = look;
  const key = `face-${Math.round(w)}x${Math.round(h)}-${radius}-${colour}-${alpha}-${line}-${lineWidth}-${gloss ? 1 : 0}`;
  return canvasTexture(scene, key, w + SHADOW * 2, h + SHADOW * 2, (c) => {
    const [x, y] = [SHADOW, SHADOW];
    for (let i = 4; i > 0; i--) {
      roundRect(c, x - i + 1, y - i + 5, w + i * 2 - 2, h + i * 2 - 1, radius + i);
      c.fillStyle = css(DEEP, 0.1);
      c.fill();
    }
    const face = h - Math.min(6, h * 0.1);
    c.save();
    c.globalAlpha = alpha;
    roundRect(c, x, y, w, h, radius);
    c.fillStyle = css(shade(colour, 0.34));
    c.fill();
    roundRect(c, x, y, w, face, radius);
    c.fillStyle = gradient(c, 0, y, 0, y + face, [[0, lighten(colour, 0.3)], [0.35, colour], [1, shade(colour, 0.12)]]);
    c.fill();
    if (gloss) {
      roundRect(c, x + 7, y + 5, w - 14, (h - 6) * 0.36, 10);
      c.fillStyle = gradient(c, 0, y, 0, y + h * 0.4, [[0, 0xffffff, 0.42], [1, 0xffffff, 0.1]]);
      c.fill();
    }
    c.restore();
    roundRect(c, x + 3, y + 3, w - 6, face - 5, Math.max(2, radius - 3));
    c.strokeStyle = css(lighten(colour, 0.75), 0.9);
    c.lineWidth = 2;
    c.stroke();
    roundRect(c, x, y, w, h, radius);
    c.strokeStyle = css(line);
    c.lineWidth = lineWidth;
    c.stroke();
  });
}

/** Adds a raised face with its top left corner at (x, y). */
export function bevel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, radius: number, colour: number, look?: FaceLook): Phaser.GameObjects.Image {
  return scene.add.image(x - SHADOW, y - SHADOW, faceTexture(scene, w, h, radius, colour, look)).setOrigin(0);
}

/** A rounded panel. x and y are the centre. */
export function panel(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number, colour: number = STYLE.uiPanel,
): Phaser.GameObjects.Image {
  return bevel(scene, x - w / 2, y - h / 2, w, h, 18, colour);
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
  const looks = [colour, lighten(colour, 0.15)].map((base) => faceTexture(scene, w, h, 16, base, { line: edge(colour, 0.72), gloss: true }));
  const face = scene.add.image(0, 0, looks[0]);
  const label = text(scene, 0, 0, spec.label, spec.size ?? 26, { color: textColourOn(colour) });
  const view = scene.add.container(x, y, [face, label]);
  const draw = (hover: boolean): void => {
    face.setTexture(looks[hover ? 1 : 0]);
  };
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
