/**
 * The turning rooms' art: soft toy building blocks with rounded bevels, lit from above, in pastel
 * colours; prickly blocks in the hazard colour; switch dials with a curved arrow; the room's panel,
 * frame and stand. Every picture is drawn upright, so placing them afresh after a turn keeps the
 * light on top. Everything is baked once.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, glow, gradient, path, roundRect, type C } from './canvas';
import { edge, lighten, PALETTES, shade, STYLE, type ThemeId } from './style';
import { lightRim, lipColour, standHere } from './tiers';

/** Block colours: four for the blocks inside a room, two deeper ones for its walls. */
const INNER = [0x86d3ae, 0x8fc2f0, 0xb9a5ea, 0xd9b08c];
const WALL = [0x6c84c8, 0x4f9ca8];
const DIAL = 0x3d8f9e;
const EXIT = 0x2f9e4f; // the way-out sign: clear of coin gold and the hazard red
const PANEL = 0x241c48;
const FRAME = 0xa58fd8;

/** Which colour a block has, from its place in the layout as written, so it keeps it through turns. */
export function blockTone(r: number, c: number, n: number): { wall: boolean; index: number } {
  const wall = r === 0 || c === 0 || r === n - 1 || c === n - 1;
  return wall ? { wall, index: (r + c) % WALL.length } : { wall, index: (r + c * 3) % INNER.length };
}

/** A small shape pressed into the face of a block. Each colour has its own. */
function stamp(c: C, kind: number, x: number, y: number, r: number): void {
  c.beginPath();
  if (kind === 0) c.arc(x, y, r, 0, Math.PI * 2);
  else if (kind === 1) path(c, [[x, y - r * 1.15], [x + r * 1.1, y + r * 0.8], [x - r * 1.1, y + r * 0.8]]);
  else if (kind === 2) roundRect(c, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.4);
  else path(c, [[x, y - r * 1.2], [x + r * 1.2, y], [x, y + r * 1.2], [x - r * 1.2, y]]);
}

function drawBlock(c: C, s: number, colour: number, mark: number, plain: boolean): void {
  // The body: bright on top, falling into shade, with a firm rounded outline.
  roundRect(c, 0.75, 0.75, s - 1.5, s - 1.5, s * 0.2);
  c.fillStyle = gradient(c, 0, 0, 0, s, [[0, lighten(colour, 0.42)], [0.22, colour], [0.8, shade(colour, 0.14)], [1, shade(colour, 0.34)]]);
  c.fill();
  c.strokeStyle = css(edge(colour, 0.5));
  c.lineWidth = 1.5;
  c.stroke();
  // The lit top lip that every place to stand on has.
  roundRect(c, s * 0.07, 1.8, s * 0.86, Math.max(4, s * 0.1), s * 0.05);
  c.fillStyle = css(lipColour('cube'), 0.94);
  c.fill();
  // The raised face.
  const inset = s * 0.16;
  roundRect(c, inset, inset, s - inset * 2, s - inset * 2, s * 0.13);
  c.fillStyle = gradient(c, 0, inset, 0, s - inset, [[0, lighten(colour, 0.22)], [1, shade(colour, 0.08)]]);
  c.fill();
  c.strokeStyle = css(shade(colour, 0.2), 0.7);
  c.lineWidth = 1.2;
  c.stroke();
  if (plain) return;
  stamp(c, mark, s / 2, s / 2 + 1.2, s * 0.12);
  c.fillStyle = css(lighten(colour, 0.5), 0.9);
  c.fill();
  stamp(c, mark, s / 2, s / 2, s * 0.12);
  c.fillStyle = css(shade(colour, 0.2));
  c.fill();
}

export function blockTexture(scene: Phaser.Scene, size: number, tone: { wall: boolean; index: number }): string {
  const colour = (tone.wall ? WALL : INNER)[tone.index];
  return canvasTexture(scene, `cubefx-block-${size}-${tone.wall ? 'wall' : 'inner'}-${tone.index}`, size, size, (c) =>
    drawBlock(c, size, colour, tone.index, tone.wall),
  );
}

/** A block in the hazard colour with blunt white prickles on every side. */
export function prickleTexture(scene: Phaser.Scene, theme: ThemeId, size: number): string {
  const { hazard, hazardLight } = PALETTES[theme];
  return canvasTexture(scene, `cubefx-prickle-${theme}-${size}`, size, size, (c) => {
    const s = size;
    const body = s * 0.17;
    c.lineJoin = 'round';
    for (let side = 0; side < 4; side++) {
      for (const at of [0.34, 0.66]) {
        const along = s * at;
        const half = s * 0.11;
        const tip = 1.5;
        const base = body + 2;
        const points: [number, number][] =
          side === 0 ? [[along - half, base], [along, tip], [along + half, base]]
          : side === 1 ? [[s - base, along - half], [s - tip, along], [s - base, along + half]]
          : side === 2 ? [[along + half, s - base], [along, s - tip], [along - half, s - base]]
          : [[base, along + half], [tip, along], [base, along - half]];
        path(c, points);
        // Lit from above: the top prickles are bright, the bottom ones shaded.
        c.fillStyle = css(side === 2 ? shade(hazard, 0.25) : side === 0 ? STYLE.white : hazard);
        c.fill();
        c.strokeStyle = css(edge(hazardLight, 0.55));
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
    roundRect(c, body, body, s - body * 2, s - body * 2, s * 0.16);
    c.fillStyle = gradient(c, 0, body, 0, s - body, [[0, lighten(hazardLight, 0.4)], [0.35, hazardLight], [1, shade(hazardLight, 0.36)]]);
    c.fill();
    c.strokeStyle = css(edge(hazardLight, 0.55));
    c.lineWidth = STYLE.thinOutline;
    c.stroke();
    roundRect(c, body + 4, body + 3, s - body * 2 - 8, s * 0.07, s * 0.035);
    c.fillStyle = css(STYLE.white, 0.6);
    c.fill();
    lightRim(c, STYLE.warning);
  });
}

/** A round dial on a little plate. The arrow shows which way the room will go. */
export function dialTexture(scene: Phaser.Scene, turn: 1 | -1, size: number): string {
  return canvasTexture(scene, `cubefx-dial-${turn}-${size}`, size, size, (c) => {
    const m = size / 2;
    const r = size * 0.4;
    circle(c, m, m + 3, r + 2, css(0x0e1038, 0.35));
    circle(c, m, m, r + 4, css(STYLE.white)); // the white rim of things to use
    circle(c, m, m, r + 2, css(edge(DIAL, 0.55)));
    circle(c, m, m, r, gradient(c, 0, m - r, 0, m + r, [[0, lighten(DIAL, 0.5)], [0.45, DIAL], [1, shade(DIAL, 0.32)]]));
    circle(c, m, m - r * 0.05, r * 0.76, css(shade(DIAL, 0.12)));
    // Three quarters of a circle with an arrowhead. Mirrored for the other way.
    c.save();
    c.translate(m, m);
    c.scale(turn, 1);
    const ring = r * 0.48;
    const end = Math.PI * 0.05;
    c.strokeStyle = css(STYLE.white);
    c.lineWidth = r * 0.2;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, ring, Math.PI * 0.55, end + Math.PI * 2);
    c.stroke();
    const head = r * 0.32;
    c.translate(Math.cos(end) * ring, Math.sin(end) * ring);
    c.rotate(end);
    path(c, [[-head, -head * 0.1], [head, -head * 0.1], [0, head]]);
    c.fillStyle = css(STYLE.white);
    c.fill();
    c.restore();
  });
}

/** Which way out of the room a doorway leads. */
export type DoorWay = 'left' | 'right' | 'up' | 'down';

/** The way-out sign in a doorway: a green tile with a bold white arrow pointing out of the room. */
export function exitTexture(scene: Phaser.Scene, way: DoorWay, size: number): string {
  return canvasTexture(scene, `cubefx-exit-${way}-${size}`, size, size, (c) => {
    const m = size / 2;
    const half = size * 0.36;
    glow(c, m, m, m, 0xd8ffe0, 0.85);
    roundRect(c, m - half, m - half, half * 2, half * 2, size * 0.16);
    c.fillStyle = gradient(c, 0, m - half, 0, m + half, [[0, lighten(EXIT, 0.35)], [0.4, EXIT], [1, shade(EXIT, 0.3)]]);
    c.fill();
    c.strokeStyle = css(edge(EXIT, 0.6));
    c.lineWidth = 2;
    c.stroke();
    c.save();
    c.translate(m, m);
    c.rotate({ right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[way]);
    const a = size * 0.24;
    path(c, [[-a, -a * 0.34], [a * 0.05, -a * 0.34], [a * 0.05, -a * 0.9], [a, 0], [a * 0.05, a * 0.9], [a * 0.05, a * 0.34], [-a, a * 0.34]]);
    c.fillStyle = css(STYLE.white);
    c.fill();
    c.restore();
  });
}

/** A warm light for a doorway, or behind a dial that can be used. */
export function lightTexture(scene: Phaser.Scene, size: number, colour: number, alpha: number): string {
  return canvasTexture(scene, `cubefx-light-${size}-${colour}-${alpha}`, size, size, (c) =>
    glow(c, size / 2, size / 2, size / 2, colour, alpha),
  );
}

/** Space round the panel for the frame. */
export const FRAME_PAD = 8;

/**
 * The room's dim panel and its frame. It looks the same from every side, so it can turn with the
 * room and needs no redrawing afterwards.
 */
export function panelTexture(scene: Phaser.Scene, side: number, cell: number): string {
  const size = side + FRAME_PAD * 2;
  return canvasTexture(scene, `cubefx-panel-${side}-${cell}`, size, size, (c) => {
    roundRect(c, 3, 3, size - 6, size - 6, 18);
    c.fillStyle = css(PANEL, 0.62);
    c.fill();
    c.strokeStyle = css(edge(FRAME, 0.55));
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = css(FRAME);
    c.lineWidth = 3;
    c.stroke();
    // Little pegs where cubes can sit.
    for (let x = cell; x < side; x += cell) {
      for (let y = cell; y < side; y += cell) circle(c, FRAME_PAD + x, FRAME_PAD + y, 2.2, css(lighten(FRAME, 0.4), 0.32));
    }
    for (const x of [8, size - 8]) for (const y of [8, size - 8]) circle(c, x, y, 3.5, css(lighten(FRAME, 0.55)));
  });
}

/** A plank over a gap in a room's floor, part of its stand. */
export function sillTexture(scene: Phaser.Scene, theme: ThemeId, w: number, h: number): string {
  const wood = PALETTES[theme].wood;
  return canvasTexture(scene, `cubefx-sill-${theme}-${w}x${h}`, w, h, (c) => {
    roundRect(c, 1, 0, w - 2, h - 1, 4);
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, lighten(wood, 0.45)], [0.3, wood], [1, shade(wood, 0.34)]]);
    c.fill();
    c.strokeStyle = css(edge(wood));
    c.lineWidth = 1.5;
    c.stroke();
    for (const x of [7, w - 7]) circle(c, x, h / 2 + 2, 2, css(edge(wood), 0.85));
    standHere(c, theme, 0, w, true, true, { h });
  });
}

/** The wooden stand a room rests on. */
export function standTexture(scene: Phaser.Scene, theme: ThemeId, w: number, h: number): string {
  const wood = PALETTES[theme].wood;
  return canvasTexture(scene, `cubefx-stand-${theme}-${w}x${h}`, w, h, (c) => {
    const board = (x: number, y: number, bw: number, bh: number, colour: number): void => {
      roundRect(c, x, y, bw, bh, 6);
      c.fillStyle = gradient(c, 0, y, 0, y + bh, [[0, lighten(colour, 0.3)], [0.3, colour], [1, shade(colour, 0.34)]]);
      c.fill();
      c.strokeStyle = css(edge(colour));
      c.lineWidth = 2;
      c.stroke();
    };
    // Shade under the room, two sturdy legs and a top board.
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, 0x140f30, 0.85], [1, 0x140f30, 0.55]]);
    c.fillRect(6, 0, w - 12, h);
    for (const x of [16, w - 56]) board(x, 8, 40, h, shade(wood, 0.1));
    board(1, 1, w - 2, 16, wood);
    for (let x = 30; x < w - 20; x += 52) circle(c, x, 9, 2.5, css(edge(wood), 0.8));
  });
}
