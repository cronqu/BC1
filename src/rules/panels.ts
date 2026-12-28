/**
 * The side panels of the touch layout: how much of the canvas the picture keeps, and where the
 * controls go. All in game pixels; `shown` is CSS pixels per game pixel.
 */
import { CONFIG } from '../config';

export interface Spot {
  x: number;
  y: number;
  r: number;
}

export interface Picture {
  /** The width of each side panel. 0: the picture is the whole canvas. */
  panel: number;
  left: number;
  width: number;
  /** The panels are wide enough to hold the controls. */
  full: boolean;
}

export interface ControlSpots {
  pad: Spot;
  jump: Spot;
  action: Spot;
  pause: Spot;
}

/** The radius of a control of this size, which grows if the screen shows it below `minCss`. */
const radius = (design: number, minCss: number, shown: number): number => Math.ceil(Math.max(design, minCss / shown) / 2);

export function controlSizes(shown: number) {
  const T = CONFIG.touch;
  const padR = radius(T.padSize, T.padMinCssPx, shown);
  const jumpR = radius(T.jumpSize, T.jumpMinCssPx, shown);
  const useR = radius(T.useSize, T.useMinCssPx, shown);
  const slack = T.gap / 2; // how far a touch area reaches past the drawn button
  const apart = jumpR + useR + slack * 2 + T.betweenCssPx / shown;
  const tilt = (T.useAngleDeg * Math.PI) / 180;
  return {
    padR,
    jumpR,
    useR,
    pauseR: radius(T.buttonSize, T.minCssPx, shown),
    slack,
    // The hand button sits this far left of and above the jump button.
    dx: Math.cos(tilt) * apart,
    dy: Math.sin(tilt) * apart,
  };
}

/** The panel width that holds the pad, or the jump and hand pair, with a margin on each side. */
export function panelNeed(shown: number): number {
  const s = controlSizes(shown);
  const pair = s.jumpR + s.useR + s.slack * 2 + s.dx;
  return Math.ceil(Math.max(s.padR * 2, pair) + CONFIG.touch.panels.margin * 2);
}

export function pictureLayout(canvasWidth: number, shown: number, touch: boolean): Picture {
  const whole = { panel: 0, left: 0, width: canvasWidth, full: false };
  if (!touch || !CONFIG.touch.panels.enabled) return whole;
  const need = panelNeed(shown);
  // Both panels are the same, and the picture never gets narrower than the narrowest screen.
  const spare = Math.floor((canvasWidth - CONFIG.view.minWidth) / 2);
  const panel = Math.max(0, Math.min(need, spare));
  return { panel, left: panel, width: canvasWidth - panel * 2, full: panel >= need };
}

export function controlSpots(canvasWidth: number, height: number, shown: number, touch: boolean): ControlSpots {
  const T = CONFIG.touch;
  const { margin, thumbAt } = T.panels;
  const picture = pictureLayout(canvasWidth, shown, touch);
  const s = controlSizes(shown);
  const spots = (pad: { x: number; y: number }, jump: { x: number; y: number }, pause: Spot): ControlSpots => ({
    pad: { ...pad, r: s.padR },
    jump: { ...jump, r: s.jumpR },
    action: { x: jump.x - s.dx, y: jump.y - s.dy, r: s.useR },
    pause,
  });

  if (picture.full) {
    const half = picture.panel / 2;
    const edge = margin + s.slack;
    const pause = { x: canvasWidth - half, y: edge + s.pauseR, r: s.pauseR };
    // One height for the pad's middle and the middle of the pair, moved only to keep all inside.
    const under = pause.y + s.pauseR + s.slack;
    const low = Math.max(edge + s.padR, under + s.useR + s.slack + s.dy / 2);
    const high = height - edge - Math.max(s.padR, s.jumpR + s.dy / 2);
    const y = Math.max(low, Math.min(high, height * thumbAt));
    const jump = { x: canvasWidth - half + (s.dx + s.useR - s.jumpR) / 2, y: y + s.dy / 2 };
    return spots({ x: half, y }, jump, pause);
  }

  // Narrow or no panels: the controls stay against the outer edges. Mouse players get a small pause button.
  const pauseR = touch ? s.pauseR : CONFIG.hud.desktopPauseSize / 2;
  const edge = touch ? T.margin : 14;
  const pause = { x: picture.left + picture.width - edge - pauseR, y: edge + pauseR, r: pauseR };
  // With no panel at all, a jump button too tall to sit under the race bar moves in beside it.
  const clear = picture.panel > 0 || height - T.margin - s.jumpR * 2 >= T.raceBarBottom;
  const jump = { x: canvasWidth - (clear ? T.margin : T.rightInset) - s.jumpR, y: height - T.margin - s.jumpR };
  return spots({ x: T.margin + s.padR, y: height - T.margin - s.padR }, jump, pause);
}
