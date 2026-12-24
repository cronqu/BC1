/**
 * Ground and platforms as material. The walkable top edge is drawn at y = PAD.top, which is placed
 * on the collision top. Tufts, drifts and drips reach a few pixels past it as decoration only.
 */
import type { PlatformStyle, SurfaceKind } from '../../levels/types';
import { circle, css, ellipse, gradient, path, random, roundRect, type C } from './canvas';
import { edge, mix, PALETTES, type ThemeId } from './style';

export const PAD = { top: 6, bottom: 10 } as const;

export interface PlatformLook {
  style: PlatformStyle;
  surface: SurfaceKind;
}

const WHITE = 0xffffff;
const DEEP = 0x151638;

/** An embedded stone with a lit top. */
function stone(c: C, x: number, y: number, rx: number, ry: number, colour: number): void {
  ellipse(c, x + 1, y + 2, rx, ry, css(DEEP, 0.3));
  ellipse(c, x, y, rx, ry, css(colour));
  ellipse(c, x - rx * 0.2, y - ry * 0.3, rx * 0.6, ry * 0.45, css(mix(colour, WHITE, 0.22)));
}

export function paintTerrain(
  c: C, theme: ThemeId, look: PlatformLook, w: number, h: number, first: boolean, last: boolean,
): void {
  const p = PALETTES[theme];
  const top = PAD.top;
  const x = first ? 1 : -24;
  const right = last ? w - 1 : w + 24;
  const width = right - x;
  const ground = look.style === 'ground';
  const fill = ground ? p.groundFill : look.style === 'slab' ? p.wood : look.style === 'block' ? p.block : p.stone;
  const r = Math.min(ground ? 10 : 7, h / 2);
  const rand = random(w * 7 + h * 13 + look.style.length);
  /** Keeps details clear of the edges, so chunks join without cut shapes. */
  const inside = (margin: number): number => margin + rand() * Math.max(1, w - margin * 2);

  c.save();
  roundRect(c, x, top, width, h - 1, r);
  c.fillStyle = gradient(c, 0, top, 0, top + Math.min(h, 130), [
    [0, mix(fill, WHITE, 0.08)], [0.45, fill], [1, mix(fill, DEEP, ground ? 0.5 : 0.3)],
  ]);
  c.fill();
  c.clip();

  if (ground) {
    // Strata.
    for (let y = top + 34, i = 0; y < top + h; y += 26, i++) {
      c.beginPath();
      c.moveTo(x, y);
      for (let px = x; px <= right + 8; px += 8) c.lineTo(px, y + Math.sin(((px / 128) + i * 0.7) * Math.PI * 2) * 4);
      c.strokeStyle = css(mix(fill, DEEP, 0.35), 0.55);
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = css(mix(fill, WHITE, 0.25), 0.22);
      c.lineWidth = 1.5;
      c.translate(0, 3);
      c.stroke();
      c.translate(0, -3);
    }
    if (theme === 'ice') {
      // Long shards of older ice caught in the bank.
      for (let i = 0; i < w / 90; i++) {
        const px = inside(34);
        const py = top + 32 + rand() * 70;
        const s = 12 + rand() * 14;
        path(c, [[px - s, py + s * 0.5], [px - s * 0.5, py - s * 0.1], [px + s, py - s * 0.6], [px + s * 0.4, py + s * 0.1]]);
        c.fillStyle = css(mix(fill, WHITE, 0.34), 0.4);
        c.fill();
      }
      for (let i = 0; i < w / 60; i++) circle(c, inside(8), top + 30 + rand() * 80, 1.4, css(0xdff4ff, 0.8));
    } else if (theme === 'town') {
      c.strokeStyle = css(mix(fill, DEEP, 0.35), 0.7);
      c.lineWidth = 2;
      for (let row = 0, y = top + 22; y < top + h; row++, y += 22) {
        for (let px = (row % 2) * 32 - 48; px < w + 64; px += 64) c.strokeRect(px - 30, y, 60, 20);
      }
    } else {
      for (let i = 0; i < w / 90; i++) {
        const px = inside(24);
        c.strokeStyle = css(mix(fill, DEEP, 0.4), 0.8);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(px, top + 12);
        c.quadraticCurveTo(px + 8, top + 26, px - 2 + rand() * 14, top + 34 + rand() * 18);
        c.stroke();
      }
    }
    for (let i = 0; i < w / (theme === 'meadow' ? 60 : 150); i++) {
      const s = 3.5 + rand() * 5;
      stone(c, inside(14), top + 30 + rand() * 78, s * 1.4, s, mix(fill, theme === 'ice' ? 0xa8d4f0 : 0xc9b7a8, 0.28));
    }
  } else if (look.style === 'slab') {
    c.fillStyle = css(mix(fill, DEEP, 0.4), 0.7);
    for (let px = 32; px < w; px += 32) c.fillRect(px - 1, top, 2, h);
    c.strokeStyle = css(mix(fill, WHITE, 0.2), 0.6);
    c.lineWidth = 1;
    for (let px = 0; px < w - 24; px += 32) {
      const y = top + 9 + rand() * Math.max(1, h - 16);
      c.beginPath();
      c.moveTo(px + 5, y);
      c.quadraticCurveTo(px + 16, y - 3, px + 27, y);
      c.stroke();
      circle(c, px + 6, top + h * 0.62, 1.5, css(mix(fill, DEEP, 0.6)));
    }
  } else {
    // Blocks of stone or packed ice, each lit from above.
    for (let row = 0, y = top; y < top + h; row++, y += 18) {
      for (let px = (row % 2) * 16 - 32; px < w + 32; px += 32) {
        c.fillStyle = css(WHITE, 0.14);
        c.fillRect(px + 2, y + 2, 27, 3);
        c.fillStyle = css(mix(fill, DEEP, 0.45), 0.55);
        c.fillRect(px + 30, y, 2, 18);
        c.fillRect(px, y + 16, 32, 2);
      }
    }
  }
  // The darker underside.
  c.fillStyle = css(mix(fill, DEEP, 0.55), 0.65);
  c.fillRect(x, top + h - (ground ? 8 : 6), width, 8);
  c.restore();

  roundRect(c, x, top, width, h - 1, r);
  c.strokeStyle = css(edge(fill));
  c.lineWidth = 2;
  c.stroke();

  drawCap(c, theme, look, w, h, x, right, r, inside, rand);
}

/** The lit surface you walk on, with whatever hangs over it. */
function drawCap(
  c: C, theme: ThemeId, look: PlatformLook, w: number, h: number, x: number, right: number, r: number,
  inside: (margin: number) => number, rand: () => number,
): void {
  const p = PALETTES[theme];
  const top = PAD.top;
  const ground = look.style === 'ground';
  const icy = look.surface === 'ice';
  const bottom = top + h - 1;

  if (icy) {
    // Flat glossy ice with slanting glints, clearly unlike snow or grass.
    const cap = p.block;
    const capH = ground ? 14 : 9;
    roundRect(c, x, top, right - x, capH, Math.min(r, 5));
    c.fillStyle = gradient(c, 0, top, 0, top + capH, [[0, 0xf4feff], [0.45, cap], [1, mix(cap, 0x2a6a9a, 0.35)]]);
    c.fill();
    c.strokeStyle = css(edge(cap, 0.55));
    c.lineWidth = 1.5;
    c.stroke();
    c.strokeStyle = css(WHITE, 0.95);
    c.lineWidth = 2.5;
    for (let px = 12; px < w - 16; px += 32) {
      c.beginPath();
      c.moveTo(px, top + capH - 3);
      c.lineTo(px + 7, top + 2);
      c.stroke();
    }
    for (let px = 14; px < w - 14; px += 64) {
      path(c, [[px, top + capH - 1], [px + 3, top + capH + 6], [px + 6, top + capH - 1]]);
      c.fillStyle = css(mix(cap, WHITE, 0.3));
      c.fill();
    }
    return;
  }

  if (ground) {
    const cap = p.groundTop;
    const capEdge = edge(cap, theme === 'ice' ? 0.42 : 0.55);
    const shadeTone = theme === 'ice' ? 0xa9cdee : mix(cap, DEEP, 0.3);
    /** The overhang: a wavy lower edge with drips. */
    const lip = (offset: number, colour: number): void => {
      c.beginPath();
      c.moveTo(x, top);
      c.lineTo(right, top);
      c.lineTo(right, top + 12 + offset);
      for (let px = right; px >= x; px -= 4) {
        const wave = Math.sin((px / 32) * Math.PI * 2) * 2.5 + Math.sin((px / 64) * Math.PI * 2) * 2;
        const drip = theme !== 'town' && ((px % 64) + 64) % 64 === 20 ? 7 : 0;
        c.lineTo(px, top + 13 + wave + drip + offset);
      }
      c.lineTo(x, top);
      c.closePath();
      c.fillStyle = css(colour);
      c.fill();
    };
    lip(4, mix(p.groundFill, DEEP, 0.55));
    lip(2, shadeTone);
    lip(-2, cap);
    c.fillStyle = css(mix(cap, WHITE, theme === 'ice' ? 0.6 : 0.3));
    c.fillRect(x, top + 1, right - x, 3);
    if (theme === 'town') {
      c.fillStyle = css(capEdge, 0.55);
      for (let px = 32; px < w; px += 32) c.fillRect(px - 1, top + 1, 2, 11);
    }
    c.fillStyle = css(capEdge);
    c.fillRect(x, top, right - x, 1.5);
    if (theme === 'meadow' || theme === 'town') {
      // Tufts that stand just above the walking line.
      const tufts = theme === 'meadow' ? w / 22 : w / 120;
      const green = theme === 'meadow' ? cap : p.foliage;
      for (let i = 0; i < tufts; i++) {
        const px = inside(6);
        const tall = 3 + rand() * 3;
        path(c, [[px - 4, top + 2], [px - 3, top - tall * 0.7], [px - 1, top + 1], [px + 1, top - tall], [px + 2.5, top + 1], [px + 4, top - tall * 0.6], [px + 5, top + 2]]);
        c.fillStyle = css(mix(green, i % 2 ? WHITE : DEEP, 0.14));
        c.fill();
      }
      if (theme === 'meadow') {
        for (let i = 0; i < w / 110; i++) circle(c, inside(8), top + 7 + rand() * 4, 2, css(i % 2 ? 0xfdf6e0 : 0xff8fc0));
      }
    } else {
      for (let i = 0; i < w / 40; i++) circle(c, inside(6), top + 4 + rand() * 6, 1, css(0xbfe0ff));
      for (let i = 0; i < w / 90; i++) {
        const px = inside(18);
        ellipse(c, px, top + 1, 9 + rand() * 8, 3, css(0xfafdff));
      }
    }
    return;
  }

  // Raised platforms: a bright lip along the top, so the landing edge reads at a glance.
  const fill = look.style === 'slab' ? p.wood : look.style === 'block' ? p.block : p.stone;
  const lit = mix(fill, theme === 'ice' ? 0xf4fbff : 0xfff2d6, 0.62);
  const capH = Math.min(7, h / 3);
  roundRect(c, x, top, right - x, capH, Math.min(r, 4));
  c.fillStyle = css(lit);
  c.fill();
  c.strokeStyle = css(edge(fill, 0.5));
  c.lineWidth = 1.5;
  c.stroke();
  if (look.style === 'stone' && theme !== 'ice') {
    // Moss hanging over the edge.
    for (let px = 14; px < w - 10; px += 22 + rand() * 40) {
      const len = 3 + rand() * 8;
      ellipse(c, px, top + capH + 1, 6 + rand() * 9, 2.5 + rand() * 2, css(mix(p.foliage, WHITE, rand() * 0.15)));
      path(c, [[px - 3, top + capH], [px, top + capH + len], [px + 3, top + capH]]);
      c.fillStyle = css(mix(p.foliage, DEEP, 0.15));
      c.fill();
    }
  }
  if (theme === 'ice' && look.style !== 'block') {
    for (let px = 22; px < w - 12; px += 64) {
      path(c, [[px - 3, bottom], [px, bottom + 8], [px + 3, bottom]]);
      c.fillStyle = css(0xbfe4f7);
      c.fill();
    }
  }
}
