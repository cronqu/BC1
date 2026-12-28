import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { controlSizes, controlSpots, panelNeed, pictureLayout, type Spot } from '../src/rules/panels';

/** The canvas and its scale for a window of this size, as main.ts makes them. */
const screen = (w: number, h: number) => {
  const { height, minWidth, maxWidth } = CONFIG.view;
  const width = Math.min(maxWidth, Math.max(minWidth, Math.round((height * w) / h)));
  return { width, shown: Math.min(w / width, h / height) };
};

const touchArea = (s: Spot, slack: number) => ({ left: s.x - s.r - slack, right: s.x + s.r + slack, top: s.y - s.r - slack, bottom: s.y + s.r + slack });

describe('the picture between the side panels', () => {
  it('is the whole canvas without touch controls', () => {
    for (const [w, h] of [[844, 390], [667, 375], [1280, 720]]) {
      const { width, shown } = screen(w, h);
      expect(pictureLayout(width, shown, false)).toEqual({ panel: 0, left: 0, width, full: false });
    }
  });

  it('gives a wide phone two full panels', () => {
    const { width, shown } = screen(844, 390);
    const p = pictureLayout(width, shown, true);
    expect(width).toBe(1169);
    expect(p).toEqual({ panel: 211, left: 211, width: 747, full: true });
    expect(p.panel).toBe(panelNeed(shown));
  });

  it('takes only the spare width on a 16:9 phone', () => {
    const { width, shown } = screen(667, 375);
    expect(pictureLayout(width, shown, true)).toEqual({ panel: 120, left: 120, width: 720, full: false });
  });

  it('has no panels where the canvas is already at its narrowest', () => {
    const { width, shown } = screen(1024, 768);
    expect(pictureLayout(width, shown, true)).toEqual({ panel: 0, left: 0, width: 720, full: false });
  });

  it('never narrows the picture below the narrowest canvas, and keeps it centred', () => {
    for (let width = CONFIG.view.minWidth; width <= CONFIG.view.maxWidth; width++) {
      for (const shown of [0.55, 0.7, 1, 1.5]) {
        const p = pictureLayout(width, shown, true);
        expect(p.width).toBeGreaterThanOrEqual(CONFIG.view.minWidth);
        expect(p.panel).toBeGreaterThanOrEqual(0);
        expect(p.left * 2 + p.width).toBe(width);
      }
    }
  });
});

describe('the controls', () => {
  it('lie inside full panels, the pair and the pad at one height', () => {
    const { width, shown } = screen(844, 390);
    const { panel } = pictureLayout(width, shown, true);
    const c = controlSpots(width, 540, shown, true);
    const { slack } = controlSizes(shown);
    const pad = touchArea(c.pad, slack);
    expect(pad.left).toBeGreaterThanOrEqual(0);
    expect(pad.right).toBeLessThanOrEqual(panel);
    for (const b of [c.jump, c.action, c.pause]) {
      const a = touchArea(b, slack);
      expect(a.left).toBeGreaterThanOrEqual(width - panel);
      expect(a.right).toBeLessThanOrEqual(width);
      expect(a.top).toBeGreaterThanOrEqual(0);
      expect(a.bottom).toBeLessThanOrEqual(540);
    }
    expect(c.pad.x).toBe(panel / 2);
    // Low in the panel: at the set height, or as low as fits when the pad is drawn large.
    expect(c.pad.y).toBeLessThanOrEqual(540 * CONFIG.touch.panels.thumbAt + 0.001);
    expect(c.pad.y).toBeGreaterThan(540 * 0.72);
    expect((c.jump.y + c.action.y) / 2).toBeCloseTo(c.pad.y);
    expect(c.pause.y).toBeLessThan(c.action.y - c.action.r - c.pause.r);
    expect(c.action.x).toBeLessThan(c.jump.x);
    expect(c.action.y).toBeLessThan(c.jump.y);
  });

  it('stay against the outer edges when the panels are narrow, the pause button on the picture', () => {
    const { width, shown } = screen(667, 375);
    const T = CONFIG.touch;
    const p = pictureLayout(width, shown, true);
    const c = controlSpots(width, 540, shown, true);
    expect(c.pad.x - c.pad.r).toBe(T.margin);
    expect(c.jump.x + c.jump.r).toBe(width - T.margin);
    expect(c.pause.x + c.pause.r).toBe(p.left + p.width - T.margin);
  });

  it('keep the race bar rule where there is no panel', () => {
    // A small 4:3 window: the jump button is too tall to sit under the bar.
    const { width, shown } = screen(480, 360);
    const c = controlSpots(width, 540, shown, true);
    expect(c.jump.x + c.jump.r).toBe(width - CONFIG.touch.rightInset);
  });

  it('are never smaller than without panels, and a mouse keeps the small pause button', () => {
    const { width, shown } = screen(844, 390);
    const c = controlSpots(width, 540, shown, true);
    const s = controlSizes(shown);
    expect([c.pad.r, c.jump.r, c.action.r, c.pause.r]).toEqual([s.padR, s.jumpR, s.useR, s.pauseR]);
    const mouse = controlSpots(960, 540, 1.33, false);
    expect(mouse.pause).toEqual({ x: 960 - 14 - 20, y: 34, r: 20 });
  });
});
