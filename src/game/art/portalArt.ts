/**
 * The time travel portal: a small standing ring of violet stone with a teal swirl inside,
 * drawn in code. Violet and teal only, so it is never mistaken for a coin or a hazard.
 */
import type Phaser from 'phaser';
import { canvasTexture, circle, css, ellipse, glow, gradient, roundRect } from './canvas';
import { STYLE, edge, lighten, shade } from './style';

export const PORTAL_COLOURS = { violet: 0x9b6bff, teal: 0x2fd6c6, deep: 0x2a1760, stone: 0x6d55b8 } as const;

/** Picture sizes. The frame stands on its bottom edge; the opening is centred `centre` above it. */
export const PORTAL_SIZE = { w: 72, h: 92, centre: 50, holeW: 40, holeH: 58, swirl: 58 } as const;

const { violet, teal, deep, stone } = PORTAL_COLOURS;

export interface PortalKeys {
  frame: string;
  pool: string;
  swirl: string;
  shut: string;
  motes: [string, string];
}

export function ensurePortalTextures(scene: Phaser.Scene): PortalKeys {
  const { w, h, centre, holeW, holeH, swirl } = PORTAL_SIZE;
  const cx = w / 2;
  const cy = h - centre;

  const frame = canvasTexture(scene, 'portal-frame', w, h, (c) => {
    // Two flat steps to stand on.
    for (const [sw, sy, sh] of [[66, h - 9, 9], [52, h - 15, 8]]) {
      roundRect(c, cx - sw / 2, sy, sw, sh, 3);
      c.fillStyle = gradient(c, 0, sy, 0, sy + sh, [[0, lighten(stone, 0.25)], [1, shade(stone, 0.3)]]);
      c.fill();
      c.lineWidth = STYLE.thinOutline;
      c.strokeStyle = css(edge(stone, 0.75));
      c.stroke();
    }
    // The ring itself, with the middle left open.
    c.beginPath();
    c.ellipse(cx, cy, holeW / 2 + 11, holeH / 2 + 11, 0, 0, Math.PI * 2);
    c.ellipse(cx, cy, holeW / 2, holeH / 2, 0, 0, Math.PI * 2, true);
    c.fillStyle = gradient(c, 0, cy - 40, 0, cy + 40, [[0, lighten(stone, 0.35)], [0.45, stone], [1, shade(stone, 0.35)]]);
    c.fill('evenodd');
    c.strokeStyle = css(edge(stone, 0.75));
    c.lineWidth = STYLE.outline;
    for (const grow of [11, 0]) {
      c.beginPath();
      c.ellipse(cx, cy, holeW / 2 + grow, holeH / 2 + grow, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Little teal lights set in the stone, like the hours of a clock.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * (holeW / 2 + 5.5);
      const y = cy + Math.sin(a) * (holeH / 2 + 5.5);
      glow(c, x, y, 6, teal, 0.8);
      circle(c, x, y, 2.2, css(lighten(teal, 0.5)));
    }
  });

  const pool = canvasTexture(scene, 'portal-pool', holeW, holeH, (c) => {
    const g = c.createRadialGradient(holeW / 2, holeH / 2, 2, holeW / 2, holeH / 2, holeH / 2);
    g.addColorStop(0, css(lighten(teal, 0.4)));
    g.addColorStop(0.45, css(violet));
    g.addColorStop(1, css(deep));
    ellipse(c, holeW / 2, holeH / 2, holeW / 2, holeH / 2, g);
  });

  const spiral = canvasTexture(scene, 'portal-swirl', swirl, swirl, (c) => {
    c.translate(swirl / 2, swirl / 2);
    c.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      const colour = arm === 0 ? lighten(violet, 0.6) : lighten(teal, 0.45);
      for (let i = 0; i < 22; i++) {
        const t = i / 22;
        const a = (arm / 3) * Math.PI * 2 + t * 4.2;
        circle(c, Math.cos(a) * t * (swirl / 2 - 4), Math.sin(a) * t * (swirl / 2 - 4), 3.2 * (1 - t) + 1, css(colour, 0.95 - t * 0.6));
      }
    }
  });

  // A closed door for a portal that has been used: a plain dim disc with a crossed seam.
  const shut = canvasTexture(scene, 'portal-shut', holeW, holeH, (c) => {
    ellipse(c, holeW / 2, holeH / 2, holeW / 2, holeH / 2, gradient(c, 0, 0, 0, holeH, [[0, 0x55497e], [1, 0x241c46]]));
    c.strokeStyle = css(0x8d80bd, 0.8);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(holeW / 2, 5);
    c.lineTo(holeW / 2, holeH - 5);
    c.moveTo(6, holeH / 2);
    c.lineTo(holeW - 6, holeH / 2);
    c.stroke();
  });

  const mote = (key: string, colour: number): string =>
    canvasTexture(scene, key, 16, 16, (c) => {
      glow(c, 8, 8, 8, colour, 0.95);
      circle(c, 8, 8, 3, css(colour));
      circle(c, 7, 7, 1.2, css(lighten(colour, 0.6)));
    });

  return { frame, pool, swirl: spiral, shut, motes: [mote('portal-mote-violet', violet), mote('portal-mote-teal', teal)] };
}
