/**
 * The action bubbles' decisions: what each one says, which item speaks, where the bubble goes and how it
 * fades. No Phaser here, so the tests can read it. actionPrompts.ts draws what this decides.
 */
import { CONFIG } from '../../config';
import type { LadderData, Rect } from '../../levels/types';

/** Which words to use: the ones for whatever was last used to play. */
export type InputMode = 'keys' | 'touch';

const same = (words: string): Record<InputMode, string> => ({ keys: words, touch: words });
const hand = (does: string): Record<InputMode, string> => ({ keys: `Press E to ${does}`, touch: `Tap the hand button to ${does}` });

/** Every bubble's words, in one place. A young child reads these, so they are short. */
export const PROMPTS = {
  lever: hand('pull the lever'),
  stash: hand('open the stash'),
  stashTaken: same('The stash is empty now'),
  portal: hand('use the portal or shop'),
  // A portal that cannot swap still sells treats for Maya.
  portalAsleep: hand('buy treats for Maya'),
  portalUsed: hand('buy treats for Maya'),
  turn: hand('turn the room'),
  elevator: hand('use the elevator'),
  climbUp: { keys: 'Press Up to climb', touch: 'Push up on the pad to climb' },
  climbDown: { keys: 'Press Down to climb down', touch: 'Push down on the pad to climb down' },
  ladderAway: same('The ladder is rolled up. Wait!'),
  bells: { keys: 'Press Space to ring a bell', touch: 'Tap the jump button to ring a bell' },
  bellsTurn: { keys: 'Your turn! Press Space to jump', touch: 'Your turn! Tap the jump button' },
  stepOff: same('Step off, then step on again'),
  // Walking in does these, so no key or button is named.
  house: same("Walk in to visit the thief's house"),
  secretStart: same('Step here to start the secret'),
  secretDone: same('This secret is done'),
} satisfies Record<string, Record<InputMode, string>>;

export type PromptKind = keyof typeof PROMPTS;

/** One thing the hero is within reach of now. Places are in the level's pixels. */
export interface PromptItem {
  id: string;
  /** A row of PROMPTS, or a new name that brings its own `words`. */
  kind: PromptKind | (string & {});
  words?: Record<InputMode, string>;
  x: number; // the item's middle
  top: number; // its highest point
  bottom?: number; // its lowest, default floorY
  floorY: number; // the ground the hero stands on to use it
  halfWidth: number;
  /** A tall item: the bubble goes beside it rather than on top. */
  beside?: boolean;
  /** It cannot be used now: the words say why, and any item that can be used speaks first. */
  blocked?: boolean;
  /** Speaks before nearer things that can be used too: the waiting dog, beside the ladder that leads to her. */
  first?: boolean;
}

export interface PromptHero {
  x: number;
  feetY: number;
  onGround: boolean;
  onLadder: boolean;
}

export const promptText = (item: Pick<PromptItem, 'kind' | 'words'>, mode: InputMode): string =>
  item.words?.[mode] ?? (PROMPTS as Record<string, Record<InputMode, string>>)[item.kind]?.[mode] ?? '';

/** One bubble at a time: the nearest item that can be used (a `first` one before the rest), or else the nearest that says why not. */
export function nearestItem(hero: { x: number; feetY: number }, items: readonly PromptItem[]): PromptItem | null {
  const far = (i: PromptItem): number => Math.hypot(hero.x - i.x, hero.feetY - i.floorY);
  return [...items].sort((a, b) => Number(!!a.blocked) - Number(!!b.blocked) || Number(!!b.first) - Number(!!a.first) || far(a) - far(b))[0] ?? null;
}

export interface Climbing extends LadderData {
  solidTop?: boolean;
  away?: boolean; // rolled up
}

/**
 * What Up or Down would do with this ladder or rope from here, matching PlayerController.tryAttach.
 * `easy` levels also take a ladder below from a little further off.
 */
export function ladderAction(hero: PromptHero, ladder: Climbing, easy: boolean): 'climbUp' | 'climbDown' | 'ladderAway' | null {
  if (hero.onLadder || !hero.onGround) return null;
  const { x, feetY } = hero;
  const off = Math.abs(x - ladder.x);
  const atTop = Math.abs(feetY - ladder.topY) <= 2;
  const reach = CONFIG.player.ladderGrabDistance;
  const beside = off <= reach && feetY >= ladder.topY - 2 && feetY <= ladder.bottomY + 2;
  if (ladder.away) return off <= reach && (atTop || beside) ? 'ladderAway' : null;
  if (atTop && off <= (easy ? CONFIG.ladders.downGrabPx : reach) && feetY < ladder.bottomY - 1) return 'climbDown';
  if (!beside) return null;
  // Up does nothing from the very top of a ladder that can be stood on.
  if (feetY <= ladder.topY + 1 && ladder.solidTop !== false) return null;
  return 'climbUp';
}

export type Side = 'above' | 'right' | 'left' | 'below';

export interface Placement {
  /** The bubble's body, in screen pixels. */
  box: Rect;
  side: Side; // of the item: the tail points back at it
}

export interface Screen {
  scrollX: number;
  scrollY: number;
  width: number;
  height: number;
}

const hits = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * Where the bubble goes, in screen pixels: on the screen, off the item, and off everything in `keepOff`
 * (the HUD, the buttons, the arrow, the hero). `rather` holds things it avoids when it can, such as signs.
 * `prefer` is the side it is on now, so it does not hop about.
 */
export function placeBubble(
  size: { w: number; h: number },
  item: PromptItem,
  screen: Screen,
  keepOff: readonly Rect[],
  rather: readonly Rect[] = [],
  prefer?: Side,
): Placement {
  const A = CONFIG.actionPrompts;
  const { w, h } = size;
  const x = item.x - screen.scrollX;
  const top = item.top - screen.scrollY;
  const floor = item.floorY - screen.scrollY;
  const bottom = (item.bottom ?? item.floorY) - screen.scrollY;
  const itemRect: Rect = { x: x - item.halfWidth, y: top, w: item.halfWidth * 2, h: Math.max(1, bottom - top) };
  const stem = A.tail + A.gap;
  const clear = floor - A.heroClearPx; // over the hero's head
  const spots: Record<Side, { cx: number; y: number }> = {
    above: { cx: x, y: Math.min(top, clear) - stem - h },
    right: { cx: x + item.halfWidth + stem + w / 2, y: clear - h / 2 },
    left: { cx: x - item.halfWidth - stem - w / 2, y: clear - h / 2 },
    below: { cx: x, y: Math.max(bottom, floor) + stem },
  };
  const usual: Side[] = item.beside ? ['right', 'left', 'above', 'below'] : ['above', 'right', 'left', 'below'];
  const order = prefer && prefer !== usual[0] ? [usual[0], prefer, ...usual.slice(1).filter((s) => s !== prefer)] : usual;
  const within = (v: number, low: number, high: number): number => Math.min(Math.max(v, low), Math.max(low, high));
  const boxAt = (cx: number, y: number): Rect => ({ x: within(cx - w / 2, A.margin, screen.width - A.margin - w), y, w, h });

  const tries = (blockers: readonly Rect[]): Placement | null => {
    for (const side of order) {
      const { cx, y } = spots[side];
      // Above and below may also slide along to get past something in the way.
      const slides =
        side === 'above' || side === 'below'
          ? [cx, ...blockers.flatMap((b) => [b.x - A.gap - w / 2, b.x + b.w + A.gap + w / 2]).filter((s) => Math.abs(s - x) <= w / 2)]
          : [cx];
      for (const at of slides) {
        const box = boxAt(at, y);
        const onScreen = box.y >= A.margin && box.y + h <= screen.height - A.margin;
        if (onScreen && !blockers.some((b) => hits(box, b))) return { box, side };
      }
    }
    return null;
  };

  // Signs are given up first, then the item itself; the HUD and the buttons never.
  return (
    tries([...keepOff, ...rather, itemRect]) ??
    tries([...keepOff, itemRect]) ??
    tries(keepOff) ?? { box: boxAt(x, within(spots.above.y, A.margin, screen.height - A.margin - h)), side: 'above' }
  );
}

/** The bubble's fade, one frame on. `instant` (reduced motion) shows and hides it at once. */
export function fadeAlpha(alpha: number, show: boolean, ms: number, instant = false): number {
  if (instant) return show ? 1 : 0;
  const A = CONFIG.actionPrompts;
  return show ? Math.min(1, alpha + ms / A.fadeInMs) : Math.max(0, alpha - ms / A.fadeOutMs);
}
