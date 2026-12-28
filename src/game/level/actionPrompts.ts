/**
 * The bubble that says what to press, every time the hero is within reach of something to use. This finds
 * what is in reach and draws one bubble; actionPromptPlan.ts decides the words, the winner and the place.
 *
 * Something new to act on (made outside this file) joins with `registerPrompt`.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData, Rect } from '../../levels/types';
import { cellSize } from '../../levels/cubeRoom';
import { FRAME } from '../art/elevatorArt';
import { PORTAL_SIZE } from '../art/portalArt';
import { STYLE } from '../art/style';
import { SCENE } from '../flow';
import type { HudScene } from '../scenes/HudScene';
import type { LevelScene } from '../scenes/LevelScene';
import { FONT, ui } from '../shared';
import {
  fadeAlpha, ladderAction, nearestItem, placeBubble, promptText,
  type Climbing, type InputMode, type Placement, type PromptHero, type PromptItem, type Side,
} from './actionPromptPlan';
import { climbables } from './build';
import type { LevelContext } from './context';
import { reducedMotion } from '../motion';

const A = CONFIG.actionPrompts;
const M = CONFIG.manor;
const INK = 0x1d2433;

/** The words follow whatever was last used to play. */
let mode: InputMode = navigator.maxTouchPoints > 0 ? 'touch' : 'keys';
window.addEventListener('keydown', () => (mode = 'keys'));
window.addEventListener('touchstart', () => (mode = 'touch'), { passive: true });

/** Says what of its own is within the hero's reach now, if anything. */
export type PromptSource = (hero: PromptHero) => PromptItem | PromptItem[] | null;

const registered = new WeakMap<Phaser.Scene, Set<PromptSource>>();

/**
 * Adds something to act on to this level's bubbles. `source` is asked once a frame; it returns a
 * PromptItem while the hero is in reach and null otherwise. Give the item `words` (or a kind from PROMPTS).
 * It lasts until the level is left or restarted, or until the returned function is called.
 */
export function registerPrompt(scene: Phaser.Scene, source: PromptSource): () => void {
  let set = registered.get(scene);
  if (!set) {
    registered.set(scene, (set = new Set()));
    scene.events.once('shutdown', () => registered.delete(scene));
  }
  set.add(source);
  return () => set.delete(source);
}

export class ActionPrompts {
  private box: Phaser.GameObjects.Container;
  private back: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private alpha = 0;
  private shown: { item: PromptItem; text: string; place: Placement } | null = null;
  /** An item that has just been used: quiet until the hero leaves it. */
  private muted: string | null = null;
  private drawn = '';
  private readonly ladders: Climbing[];
  /** The level's sign boards, which the bubble keeps off where it can. */
  private readonly signs: readonly Rect[];

  constructor(private level: LevelScene, ctx: LevelContext) {
    this.signs = ctx.boards ?? [];
    this.back = level.add.graphics();
    this.label = level.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: `${A.fontSize}px`, fontStyle: 'bold', color: '#1d2433' })
      .setOrigin(0.5);
    this.box = level.add.container(0, 0, [this.back, this.label]).setDepth(A.depth).setVisible(false);
    // The same objects the player controller climbs, so moving and rolled-up ladders are up to date.
    this.ladders = [...climbables(level.level), ...level.ladders.climbables];
  }

  /** The kind of bubble showing, or null. The action button does what this says when two things are in reach. */
  get kind(): string | null {
    return this.shown?.item.kind ?? null;
  }

  /** Keeps quiet about this item until the hero has walked away from it. */
  mute(id: string): void {
    this.muted = id;
    this.clear();
  }

  private clear(): void {
    this.alpha = 0;
    this.shown = null;
    this.box.setVisible(false);
  }

  /** Nothing to say while the hero cannot act. */
  private get held(): boolean {
    const l = this.level;
    return (
      l.peek !== null || ui.frozen || ui.outOfLives || l.alerting || !l.playerBody.moves ||
      l.climb.active || l.cubes.turning || l.portal.panelOpen || (l.manor?.panelOpen ?? false)
    );
  }

  /** Once a frame, after the camera and the Mansion's arrow have moved. */
  update(ms: number): void {
    if (this.held) return this.clear();
    const c = this.level.controller;
    const hero: PromptHero = { x: c.x, feetY: c.feetY, onGround: c.onGround, onLadder: c.onLadder !== null };
    const items = this.items(hero);
    if (this.muted && !items.some((i) => i.id === this.muted)) this.muted = null;
    const item = nearestItem(hero, items.filter((i) => i.id !== this.muted));
    if (!item) {
      this.alpha = fadeAlpha(this.alpha, false, ms, reducedMotion());
      if (this.shown) this.box.setAlpha(this.alpha);
      if (this.alpha <= 0) this.box.setVisible(false);
      this.shown = null;
      return;
    }
    const text = promptText(item, mode);
    const prefer = this.shown?.item.id === item.id ? this.shown.place.side : undefined;
    const place = this.place(item, text, hero, prefer);
    this.shown = { item, text, place };
    this.alpha = fadeAlpha(this.alpha, true, ms, reducedMotion());
    const cam = this.level.cameras.main;
    this.box
      .setPosition(Math.round(place.box.x + place.box.w / 2 + cam.scrollX), Math.round(place.box.y + place.box.h / 2 + cam.scrollY))
      .setAlpha(this.alpha)
      .setVisible(true);
  }

  // ----- What is in reach -----

  private items(hero: PromptHero): PromptItem[] {
    const l = this.level;
    const data: LevelData = l.level;
    const { x, feetY } = hero;
    const reach = CONFIG.player.interactReach;
    const out: PromptItem[] = [];

    const lever = l.levers.within(x, feetY);
    if (lever) out.push({ id: lever.id, kind: 'lever', x: lever.x, top: lever.y - 50, floorY: lever.y, halfWidth: 22 });

    // The same reach as Stash.within, which goes quiet once taken; this says why instead.
    const chest = data.stash;
    if (chest && Math.abs(x - chest.x) <= reach && Math.abs(feetY - chest.y) <= reach) {
      const taken = l.stash.taken;
      out.push({ id: 'stash', kind: taken ? 'stashTaken' : 'stash', blocked: taken, x: chest.x, top: chest.y - 48, floorY: chest.y, halfWidth: 32 });
    }

    const gate = l.portal.at;
    if (gate && l.portal.answers && l.portal.within(x, feetY)) {
      const mood = l.portal.mood;
      const kind = mood === 'awake' ? 'portal' : mood === 'asleep' ? 'portalAsleep' : 'portalUsed';
      out.push({ id: 'portal', kind, blocked: mood !== 'awake', x: gate.x, top: gate.y - PORTAL_SIZE.h - 18, floorY: gate.y, halfWidth: PORTAL_SIZE.w / 2 });
    }

    const dial = l.cubes.switchWithin(x, feetY, hero.onGround);
    if (dial) {
      const size = cellSize(dial.room.data);
      out.push({ id: 'dial', kind: 'turn', x: dial.x, top: dial.y - size / 2, floorY: dial.y + size / 2, halfWidth: size / 2 });
    }

    if (l.manor?.within(x, feetY)) {
      const door = data.mansion!.elevators.find((d) => Math.abs(x - d.x) <= M.elevatorReachPx && Math.abs(feetY - d.y) <= reach)!;
      out.push({ id: `lift-${door.x}`, kind: 'elevator', x: door.x, top: door.y - M.doorH - FRAME.top, floorY: door.y, halfWidth: M.doorW / 2 + FRAME.side });
    }

    this.ladders.forEach((ladder, i) => {
      const action = ladderAction(hero, ladder, data.easyLadders === true);
      if (!action) return;
      out.push({
        id: `climb-${i}`, kind: action, blocked: action === 'ladderAway', beside: true,
        x: ladder.x, top: ladder.topY, bottom: ladder.bottomY, floorY: feetY, halfWidth: 36, // clear of the hero too
      });
    });

    this.secrets(hero, out);
    this.doors(hero, out);
    for (const source of registered.get(l) ?? []) out.push(...[source(hero) ?? []].flat());
    return out;
  }

  /**
   * Secrets: the bells want a press (a jump). The coin shower and the star pad start by walking into them,
   * so their bubble says to step there, or to step off first after a try. A finished one says so.
   */
  private secrets(hero: PromptHero, out: PromptItem[]): void {
    const states = this.level.secrets.states;
    const playing = states.find((s) => s.playing);
    const S = CONFIG.secrets;
    const reach = CONFIG.player.interactReach;
    for (const s of states) {
      if (playing && playing !== s) continue;
      const { x, feetY } = hero;
      if (s.kind === 'chime') {
        const game = s.game as { stage: string; chimes: { x: number; y: number }[] };
        if (s.playing && game.stage !== 'answer') continue; // the bells are ringing: just listen
        const xs = game.chimes.map((c) => c.x);
        const [left, right] = [Math.min(...xs), Math.max(...xs)];
        const bellY = Math.min(...game.chimes.map((c) => c.y));
        // Jumping at the bells stays within reach, so the bubble does not come and go with each hop.
        if (x < left - A.bellReachPx || x > right + A.bellReachPx || feetY > s.y + reach || feetY < bellY - CONFIG.player.height) continue;
        out.push({
          id: s.id, kind: s.finished ? 'secretDone' : s.playing ? 'bellsTurn' : 'bells', blocked: s.finished, x: (left + right) / 2,
          top: bellY - 80, bottom: bellY + 20, floorY: s.y, halfWidth: (right - left) / 2 + 36,
        });
        continue;
      }
      if (s.playing || Math.abs(x - s.x) > A.walkInPx || feetY - s.y > A.walkInBelowPx || s.y - feetY > reach) continue;
      // Standing on it after a try does nothing until the hero steps off.
      const onIt = Math.abs(x - s.x) <= S.triggerHalfWidth + CONFIG.player.width / 2 && Math.abs(feetY - s.y) <= S.triggerReach;
      const kind = s.finished ? 'secretDone' : !s.armed && onIt ? 'stepOff' : 'secretStart';
      out.push({ id: s.id, kind, blocked: kind !== 'secretStart', x: s.x, top: s.y - 40, floorY: s.y, halfWidth: S.triggerHalfWidth });
    }
  }

  /** The thief's house: from outside, by either door. Indoors the stash speaks for itself. */
  private doors(hero: PromptHero, out: PromptItem[]): void {
    const { x, feetY } = hero;
    (this.level.level.houses ?? []).forEach((house, i) => {
      if (Math.abs(feetY - house.y) > CONFIG.player.interactReach || (x > house.x && x < house.x + house.w)) return;
      const door = x <= house.x ? house.x : house.x + house.w;
      if (Math.abs(x - door) > A.walkInPx) return;
      out.push({ id: `house-${i}-${door}`, kind: 'house', x: door, top: house.y - A.doorPx, floorY: house.y, halfWidth: 14 });
    });
  }

  // ----- Where and how -----

  private place(item: PromptItem, text: string, hero: PromptHero, prefer?: Side): Placement {
    if (this.label.text !== text) this.label.setText(text);
    const size = { w: Math.ceil(this.label.width) + A.padX * 2, h: Math.ceil(this.label.height) + A.padY * 2 };
    const cam = this.level.cameras.main;
    const screen = { scrollX: cam.scrollX, scrollY: cam.scrollY, width: cam.width, height: cam.height };
    const half = this.level.companion?.riding ? A.riderHalfPx : CONFIG.player.width / 2 + 4;
    const tall = A.heroClearPx - 8 + (this.level.companion?.seat ?? 0); // higher when riding Maya
    const self = { x: hero.x - cam.scrollX - half, y: hero.feetY - cam.scrollY - tall, w: half * 2, h: tall };
    const signs = this.signs.map((b) => ({ ...b, x: b.x - cam.scrollX, y: b.y - cam.scrollY }));
    const place = placeBubble(size, item, screen, [...this.hudBoxes(), self], signs, prefer);
    this.draw(size, place, item.x - cam.scrollX);
    return place;
  }

  /** Everything on screen that a bubble must not run into. */
  private hudBoxes(): Rect[] {
    // The score pill, as HudScene draws it.
    const boxes: Rect[] = [{ x: 14, y: 12, w: 286, h: 46 }];
    const arrow = this.level.manor?.arrowRect;
    if (arrow) boxes.push(arrow);
    if (!this.level.scene.isActive(SCENE.hud)) return boxes;
    const hud = this.level.scene.get(SCENE.hud) as HudScene;
    const left = hud.pictureLeft; // the controls are placed on the canvas
    for (const b of hud.buttons) if (b.visible) boxes.push({ x: b.x - b.r - left, y: b.y - b.r, w: b.r * 2, h: b.r * 2 });
    const pad = hud.pad;
    if (pad?.visible) boxes.push({ x: pad.x - pad.r - left, y: pad.y - pad.r, w: pad.r * 2, h: pad.r * 2 });
    for (const b of hud.badges) boxes.push(b);
    if (hud.floorWords) boxes.push({ x: 14, y: 62, w: 160, h: 40 });
    const bar = hud.raceBoxes.bar;
    if (bar) boxes.push(bar);
    const ride = hud.rideView; // Maya mode's countdown
    if (ride) boxes.push(ride);
    boxes.push(...hud.messageBoxes);
    return boxes;
  }

  /** The white bubble with its point towards the item, centred on the container. */
  private draw({ w, h }: { w: number; h: number }, { box, side }: Placement, itemX: number): void {
    // The point under or over the item, as near as the rounded ends allow.
    const limit = Math.max(0, w / 2 - h / 2 - 4);
    const at = Math.round(Math.min(limit, Math.max(-limit, itemX - (box.x + box.w / 2))));
    const key = `${w}x${h}-${side}-${at}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const g = this.back.clear();
    const r = Math.min(h / 2, 16);
    g.fillStyle(0x0e1038, 0.22).fillRoundedRect(-w / 2 + 2, -h / 2 + 4, w, h, r);
    g.fillStyle(0xffffff, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.lineStyle(STYLE.outline, INK).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const t = A.tail;
    const point = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void => {
      g.fillStyle(0xffffff).fillTriangle(ax, ay, bx, by, cx, cy);
      g.lineStyle(STYLE.outline, INK).lineBetween(ax, ay, cx, cy).lineBetween(cx, cy, bx, by);
    };
    if (side === 'above') point(at - t, h / 2 - 1, at + t, h / 2 - 1, at, h / 2 + t);
    else if (side === 'below') point(at - t, -h / 2 + 1, at + t, -h / 2 + 1, at, -h / 2 - t);
    else if (side === 'right') point(-w / 2 + 1, -t * 0.8, -w / 2 + 1, t * 0.8, -w / 2 - t, 0);
    else point(w / 2 - 1, -t * 0.8, w / 2 - 1, t * 0.8, w / 2 + t, 0);
  }

  /** For the development test hooks. `box` and `itemBox` are in screen pixels. */
  get state() {
    if (!this.shown) return null;
    const { item, text, place } = this.shown;
    const cam = this.level.cameras.main;
    const itemBox = {
      x: item.x - item.halfWidth - cam.scrollX, y: item.top - cam.scrollY,
      w: item.halfWidth * 2, h: (item.bottom ?? item.floorY) - item.top,
    };
    return { id: item.id, kind: item.kind, text, mode, side: place.side, alpha: this.alpha, box: { ...place.box }, itemBox };
  }
}
