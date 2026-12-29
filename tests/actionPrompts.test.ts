import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  PROMPTS, fadeAlpha, ladderAction, nearestItem, placeBubble, promptText,
  type PromptHero, type PromptItem, type Screen,
} from '../src/game/level/actionPromptPlan';
import type { Rect } from '../src/levels/types';

const A = CONFIG.actionPrompts;
const screen: Screen = { scrollX: 1000, scrollY: 0, width: 960, height: 540 };
const item = (extra: Partial<PromptItem> = {}): PromptItem => ({ id: 'a', kind: 'lever', x: 1400, top: 410, floorY: 460, halfWidth: 22, ...extra });
const size = { w: 260, h: 40 };
const hits = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const onScreen = (b: Rect): boolean => b.x >= A.margin && b.y >= A.margin && b.x + b.w <= screen.width - A.margin && b.y + b.h <= screen.height - A.margin;
const itemRect = (i: PromptItem): Rect => ({ x: i.x - screen.scrollX - i.halfWidth, y: i.top, w: i.halfWidth * 2, h: (i.bottom ?? i.floorY) - i.top });

describe('the words', () => {
  it('name the key on keys and the button on touch', () => {
    expect(promptText(item(), 'keys')).toBe('Press E to pull the lever');
    expect(promptText(item(), 'touch')).toBe('Tap the hand button to pull the lever');
    // A sleeping portal still sells treats, so its bubble says that.
    expect(promptText(item({ kind: 'portalAsleep' }), 'keys')).toBe('Press E to buy treats for Maya');
  });

  it('are short, and every row has both', () => {
    for (const row of Object.values(PROMPTS)) {
      for (const words of [row.keys, row.touch]) {
        expect(words.length).toBeGreaterThan(0);
        expect(words.length).toBeLessThanOrEqual(45);
      }
    }
  });

  it('name no key or button for what walking in does', () => {
    for (const kind of ['house', 'secretStart', 'secretDone', 'stepOff'] as const) {
      expect(PROMPTS[kind].keys).toBe(PROMPTS[kind].touch);
      expect(PROMPTS[kind].keys).not.toMatch(/press|tap|push/i);
    }
    expect(promptText(item({ kind: 'house' }), 'keys')).toBe("Walk in to visit the thief's house");
    expect(promptText(item({ kind: 'secretStart' }), 'touch')).toBe('Step here to start the secret');
    expect(promptText(item({ kind: 'secretDone', blocked: true }), 'keys')).toBe('This secret is done');
  });

  it('can be brought by the item itself', () => {
    const dog = item({ kind: 'dog', words: { keys: 'Touch the dog!', touch: 'Touch the dog!' } });
    expect(promptText(dog, 'touch')).toBe('Touch the dog!');
  });
});

describe('one bubble at a time', () => {
  const hero = { x: 1400, feetY: 460 };

  it('goes to the nearest', () => {
    expect(nearestItem(hero, [item({ id: 'far', x: 1440 }), item({ id: 'near', x: 1410 })])?.id).toBe('near');
    expect(nearestItem(hero, [])).toBeNull();
  });

  it('lets the waiting dog speak before a nearer ladder', () => {
    const ladder = item({ id: 'ladder', x: 1402 });
    expect(nearestItem(hero, [ladder, item({ id: 'maya', x: 1490, first: true })])?.id).toBe('maya');
  });

  it('lets a secret still to be played speak before a nearer one that is done', () => {
    const done = item({ id: 'done', kind: 'secretDone', x: 1401, blocked: true });
    expect(nearestItem(hero, [done, item({ id: 'new', kind: 'secretStart', x: 1490 })])?.id).toBe('new');
  });

  it('lets a thing that can be used speak before a nearer one that cannot', () => {
    const shut = item({ id: 'shut', x: 1401, blocked: true });
    expect(nearestItem(hero, [shut, item({ id: 'open', x: 1445 })])?.id).toBe('open');
    expect(nearestItem(hero, [shut])?.id).toBe('shut');
  });
});

describe('ladders and ropes', () => {
  const ladder = { x: 500, topY: 260, bottomY: 460 };
  const at = (extra: Partial<PromptHero>): PromptHero => ({ x: 500, feetY: 460, onGround: true, onLadder: false, ...extra });

  it('say Up at the foot and Down at the top', () => {
    expect(ladderAction(at({}), ladder, false)).toBe('climbUp');
    expect(ladderAction(at({ feetY: 260 }), ladder, false)).toBe('climbDown');
  });

  it('say nothing out of the grab reach, in the air or while climbing', () => {
    const reach = CONFIG.player.ladderGrabDistance;
    expect(ladderAction(at({ x: 500 + reach }), ladder, false)).toBe('climbUp');
    expect(ladderAction(at({ x: 501 + reach }), ladder, false)).toBeNull();
    expect(ladderAction(at({ onGround: false }), ladder, false)).toBeNull();
    expect(ladderAction(at({ onLadder: true }), ladder, false)).toBeNull();
    expect(ladderAction(at({ feetY: 600 }), ladder, false)).toBeNull();
  });

  it('take Down from further off where ladders are easy, and only there', () => {
    const hero = at({ x: 500 + CONFIG.ladders.downGrabPx, feetY: 260 });
    expect(ladderAction(hero, ladder, true)).toBe('climbDown');
    expect(ladderAction(hero, ladder, false)).toBeNull();
  });

  it('say why a rolled-up one cannot be climbed', () => {
    expect(ladderAction(at({}), { ...ladder, away: true }, false)).toBe('ladderAway');
    expect(ladderAction(at({ feetY: 260 }), { ...ladder, away: true }, false)).toBe('ladderAway');
  });
});

describe('where the bubble goes', () => {
  it('over the item, clear of it and of the hero, with room for the point', () => {
    const { box, side } = placeBubble(size, item(), screen, []);
    expect(side).toBe('above');
    expect(box.x + box.w / 2).toBe(400);
    expect(box.y + box.h).toBeLessThanOrEqual(460 - A.heroClearPx - A.tail - A.gap);
  });

  it('stays on the screen at either edge', () => {
    for (const x of [1005, 1955]) {
      const { box } = placeBubble(size, item({ x }), screen, []);
      expect(onScreen(box)).toBe(true);
      expect(hits(box, itemRect(item({ x })))).toBe(false);
    }
  });

  it('keeps off the HUD, the buttons and the arrow', () => {
    const arrow: Rect = { x: 370, y: 320, w: 60, h: 60 }; // right where it would sit
    const pad: Rect = { x: 18, y: 390, w: 132, h: 132 };
    const { box } = placeBubble(size, item(), screen, [arrow, pad]);
    expect(onScreen(box)).toBe(true);
    for (const r of [arrow, pad, itemRect(item())]) expect(hits(box, r)).toBe(false);
  });

  it('goes beside or under an item too near the top', () => {
    const high = item({ top: 20, floorY: 90 });
    const { box, side } = placeBubble(size, high, screen, []);
    expect(side).not.toBe('above');
    expect(onScreen(box)).toBe(true);
    expect(hits(box, itemRect(high))).toBe(false);
  });

  it('goes beside a tall item such as a ladder, not over its rungs', () => {
    const ladder = item({ beside: true, halfWidth: 36, top: 260, bottom: 460 });
    const { box, side } = placeBubble(size, ladder, screen, []);
    expect(side).toBe('right');
    expect(hits(box, itemRect(ladder))).toBe(false);
    const atEdge = placeBubble(size, { ...ladder, x: 1930 }, screen, []);
    expect(atEdge.side).toBe('left');
  });

  it('gives up a sign board before it gives up the HUD', () => {
    const everywhere: Rect = { x: 0, y: 0, w: 960, h: 540 };
    expect(placeBubble(size, item(), screen, [], [everywhere]).side).toBe('above');
  });
});

describe('the fade', () => {
  it('comes and goes in the set times', () => {
    expect(fadeAlpha(0, true, A.fadeInMs)).toBe(1);
    expect(fadeAlpha(0, true, A.fadeInMs / 2)).toBeCloseTo(0.5);
    expect(fadeAlpha(1, false, A.fadeOutMs)).toBe(0);
  });
});
