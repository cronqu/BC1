/**
 * The Cube world's turning rooms. A switch turns the whole room a quarter turn: the hero is held
 * still while the room spins (or fades, with reduced motion), then its cubes, coins and switches
 * are put down at their turned places and the bodies rebuilt there. Gravity never turns, so
 * standing, coins and coming back work the same in every orientation. The level asks `turning`
 * and holds everything else while it is true.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import {
  cellAt, cellCentre, cellRect, cellSize, cellsWith, coinsOf, heroAfterTurn, mergedRects, nextOrientation,
  orientCell, orientRows, roomCoinsAt, roomRect, roomSafeSpot, roomSize, safeSpotAfterTurn, touchesPrickle,
  turnedPoint, type Cell, type RoomCoin, type Spot, type Turn,
} from '../../levels/cubeRoom';
import type { CoinData, CubeRoomData, Rect } from '../../levels/types';
import { blockTexture, blockTone, dialTexture, exitTexture, FRAME_PAD, lightTexture, panelTexture, prickleTexture, sillTexture, standTexture } from '../art/cubeFx';
import { STYLE } from '../art/style';
import { audio } from '../audio';
import type { Coins } from './coins';
import { staticBox, type LevelContext, type PlayerRef } from './context';
import { reducedMotion } from './falling'; // the one reduced motion switch for now (TODO phase 7)

const C = CONFIG.cube;
const PANEL_DEPTH = 1.6;
const BLOCK_DEPTH = 2;
const HALO_DEPTH = 1.9;

/** A switch as it stands now. */
export interface Dial {
  room: Room;
  turn: Turn;
  cell: Cell;
  x: number;
  y: number; // the middle of its cell
}

interface Room {
  data: CubeRoomData;
  orientation: number;
  rows: string[];
  bodies: Phaser.GameObjects.GameObject[];
  /** The covers over gaps in the floor. */
  sills: Phaser.GameObjects.Image[];
  panel: Phaser.GameObjects.Image;
  layer: Phaser.GameObjects.Container;
  coins: (RoomCoin & { data: CoinData })[];
}

interface Turning {
  room: Room;
  turn: Turn;
  ms: number;
  lengthMs: number;
  fade: boolean;
  rows: string[]; // the layout being turned to
  orientation: number;
  next: Phaser.GameObjects.Container | null; // the turned layout, drawn upright
  from: { x: number; y: number }; // the hero's feet before
  to: Spot; // and after
  safe: Spot | null;
  coinsFrom: Map<string, { x: number; y: number }>;
}

const ease = (p: number): number => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

export class CubeRooms {
  private rooms: Room[];
  private now: Turning | null = null;
  private cooldownMs = 0;
  private landing = false;
  private focus: Room | null = null;
  private coins: Coins | null = null;
  private halo: Phaser.GameObjects.Image | null = null;
  private clockMs = 0;

  /** `startX` is where the hero begins: rooms already behind them are turned so the way back is open. */
  constructor(private ctx: LevelContext, startX: number) {
    this.rooms = (ctx.level.cubeRooms ?? []).map((data) => this.build(data, startX));
    if (this.rooms.length === 0) return;
    const glow = lightTexture(ctx.scene, 96, STYLE.lamplight, 0.95);
    this.halo = ctx.scene.add.image(0, 0, glow).setDepth(HALO_DEPTH).setVisible(false); // behind the dial
  }

  /** The level for the coin keeper: the loose coins and then the rooms' coins, which move. */
  coinContext(ctx: LevelContext): LevelContext {
    if (this.rooms.length === 0) return ctx;
    const coins = [...ctx.level.coins, ...this.rooms.flatMap((room) => room.coins.map((c) => c.data))];
    return { ...ctx, level: { ...ctx.level, coins } };
  }

  /** The coin keeper, whose pictures go round with a room. */
  carry(coins: Coins): void {
    this.coins = coins;
  }

  get turning(): boolean {
    return this.now !== null;
  }

  private build(data: CubeRoomData, startX: number): Room {
    const { scene, level } = this.ctx;
    const rect = roomRect(data);
    const n = roomSize(data);
    let orientation = 0;
    if (rect.x + rect.w <= startX) {
      // A door in the right wall at floor level, so the hero can walk back in.
      const open = [0, 1, 2, 3].find((o) => orientRows(data.layout, o)[n - 2][n - 1] === '.');
      orientation = open ?? 0;
    }
    const centre = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    const panel = scene.add.image(centre.x, centre.y, panelTexture(scene, rect.w, cellSize(data))).setDepth(PANEL_DEPTH);
    const under = level.height - (rect.y + rect.h);
    if (under > 0) {
      scene.add
        .image(rect.x - FRAME_PAD, rect.y + rect.h, standTexture(scene, level.theme, rect.w + FRAME_PAD * 2, under + 8))
        .setOrigin(0)
        .setDepth(PANEL_DEPTH + 0.1);
      // The base: a gap that turns into the floor is only a dip, never a pit.
      staticBox(this.ctx, this.ctx.solids, { x: rect.x, y: rect.y + rect.h, w: rect.w, h: under + 8 });
    }
    // The lid: nothing gets out through the top.
    const lid = data.lid ?? C.lidPx;
    staticBox(this.ctx, this.ctx.solids, { x: rect.x, y: rect.y - lid, w: rect.w, h: lid });

    const rows = orientRows(data.layout, orientation);
    const at = roomCoinsAt(data, orientation);
    const room: Room = {
      data,
      orientation,
      rows,
      bodies: [],
      sills: [],
      panel,
      layer: this.draw(data, rows, orientation),
      coins: coinsOf(data).map((coin, i) => ({ ...coin, data: { ...at[i] } })),
    };
    this.solidify(room);
    return room;
  }

  /** Puts the room's bodies (and floor sills) where its cubes now are. */
  private solidify(room: Room): void {
    for (const part of [...room.bodies, ...room.sills]) part.destroy();
    const body = (group: Phaser.Physics.Arcade.StaticGroup, rect: Rect): Phaser.GameObjects.GameObject =>
      staticBox(this.ctx, group, rect).gameObject as Phaser.GameObjects.GameObject;
    room.bodies = mergedRects(room.data, room.rows, '#^').map((rect) => body(this.ctx.solids, rect));
    room.sills = [];
    // A gap in the floor gets a sill: flat to walk on, and it can be jumped up through.
    const n = roomSize(room.data);
    for (const { r, c } of cellsWith(room.rows, '.')) {
      if (r !== n - 1) continue;
      const gap = cellRect(room.data, { r, c });
      room.bodies.push(body(this.ctx.oneWays, { x: gap.x, y: gap.y, w: gap.w, h: C.sillPx }));
      const key = sillTexture(this.ctx.scene, this.ctx.level.theme, gap.w, C.sillPx);
      room.sills.push(this.ctx.scene.add.image(gap.x, gap.y, key).setOrigin(0).setDepth(BLOCK_DEPTH + 0.1));
    }
  }

  /** The cubes, dials and door lights of one orientation, upright, about the middle of the room. */
  private draw(data: CubeRoomData, rows: string[], orientation: number): Phaser.GameObjects.Container {
    const { scene, level } = this.ctx;
    const rect = roomRect(data);
    const size = cellSize(data);
    const n = roomSize(data);
    const mx = rect.x + rect.w / 2;
    const my = rect.y + rect.h / 2;
    const parts: Phaser.GameObjects.Image[] = [];
    const put = (cell: Cell, key: string): Phaser.GameObjects.Image => {
      const at = cellCentre(data, cell);
      const image = scene.add.image(at.x - mx, at.y - my, key);
      parts.push(image);
      return image;
    };
    // Lamplight in every doorway shows the ways in and out.
    const door = lightTexture(scene, size * 2, STYLE.lamplight, 0.55);
    cellsWith(rows, '.').forEach(({ r, c }) => {
      if (r === 0 || c === 0 || r === n - 1 || c === n - 1) put({ r, c }, door);
    });
    // A green arrow in a doorway shows where the way out is now. It goes round with the room. On the
    // way through, the way in (the floor door on the left, as written) has none.
    cellsWith(data.layout, '.').forEach((home) => {
      if (!(home.r === 0 || home.c === 0 || home.r === n - 1 || home.c === n - 1)) return;
      if (!data.optional && home.r === n - 2 && home.c === 0) return;
      const cell = orientCell(home, n, orientation);
      const way = cell.c === 0 ? 'left' : cell.c === n - 1 ? 'right' : cell.r === 0 ? 'up' : 'down';
      const sign = put(cell, exitTexture(scene, way, size));
      if (way === 'down') sign.y += C.sillPx / 2; // clear of the sill over a door in the floor
    });
    // Block colours go by the home cell.
    const homes = new Map<string, Cell>();
    cellsWith(data.layout, '#').forEach((home) => {
      const cell = orientCell(home, n, orientation);
      homes.set(`${cell.r},${cell.c}`, home);
    });
    for (const { r, c, char } of cellsWith(rows, '#^<>')) {
      if (char === '#') {
        const home = homes.get(`${r},${c}`)!;
        put({ r, c }, blockTexture(scene, size, blockTone(home.r, home.c, n)));
      } else if (char === '^') put({ r, c }, prickleTexture(scene, level.theme, size));
      else put({ r, c }, dialTexture(scene, char === '>' ? 1 : -1, size));
    }
    return scene.add.container(mx, my, parts).setDepth(BLOCK_DEPTH);
  }

  // ----- Asking -----

  /** The room holding a spot (feet), or null. */
  private holding(x: number, y: number): Room | null {
    return this.rooms.find((room) => cellAt(room.data, x, y - 1) !== null) ?? null;
  }

  holds(x: number, y: number): boolean {
    return this.holding(x, y) !== null;
  }

  /** The fair spot under the hero's feet in a room, or null. */
  safeSpot(x: number, y: number): Spot | null {
    const room = this.holding(x, y);
    return room ? roomSafeSpot(room.data, room.rows, x, y) : null;
  }

  private dials(room: Room): Dial[] {
    return cellsWith(room.rows, '<>').map(({ r, c, char }) => ({
      room,
      turn: char === '>' ? 1 : -1,
      cell: { r, c },
      ...cellCentre(room.data, { r, c }),
    }));
  }

  /** The switch the hero can use now: on the ground, in the room, close by and not just used. */
  switchWithin(x: number, feetY: number, onGround: boolean): Dial | null {
    if (this.now || this.cooldownMs > 0 || !onGround) return null;
    const room = this.holding(x, feetY);
    if (!room) return null;
    const half = cellSize(room.data) / 2;
    const near = this.dials(room).filter((d) => Math.abs(x - d.x) <= C.switchReachX && Math.abs(feetY - (d.y + half)) <= C.switchReachY);
    near.sort((a, b) => Math.hypot(x - a.x, feetY - a.y) - Math.hypot(x - b.x, feetY - b.y));
    return near[0] ?? null;
  }

  /** True when the box touches a prickly cube. */
  touching(box: Rect): boolean {
    return this.rooms.some((room) => cellsWith(room.rows, '^').some((cell) => touchesPrickle(box, cellRect(room.data, cell))));
  }

  // ----- Turning -----

  turn(dial: Dial, { controller, body }: PlayerRef): void {
    const { room, turn } = dial;
    const x = controller.x;
    const y = controller.feetY;
    const orientation = nextOrientation(room.orientation, turn);
    const rows = orientRows(room.data.layout, orientation);
    const hero = heroAfterTurn(room.data, room.rows, x, y, turn);
    const fade = reducedMotion();
    this.now = {
      room,
      turn,
      ms: 0,
      lengthMs: fade ? C.fadeMs : C.turnMs,
      fade,
      rows,
      orientation,
      next: fade ? null : this.draw(room.data, rows, orientation).setDepth(BLOCK_DEPTH + 0.05).setAlpha(0),
      from: { x, y },
      to: hero.spot,
      safe: safeSpotAfterTurn(room.data, rows, hero.cell),
      coinsFrom: new Map(room.coins.map((c) => [c.id, { x: c.data.x, y: c.data.y }])),
    };
    body.setVelocity(0, 0);
    body.moves = false;
    for (const sill of room.sills) sill.setVisible(false);
    audio.sfx('turn');
    this.pose(this.now);
  }

  /**
   * One physics step of a turn. When it is over, the room is put down turned and the hero set free;
   * the result is then the new spot to come back to.
   */
  advance(ms: number, player: PlayerRef): Spot | null {
    const t = this.now;
    if (!t) return null;
    t.ms += ms;
    if (t.ms < t.lengthMs) return null;
    return this.finish(player);
  }

  /** Ends a turn at once. */
  finish({ controller, body }: PlayerRef): Spot | null {
    const t = this.now;
    if (!t) return null;
    this.now = null;
    const room = t.room;
    room.orientation = t.orientation;
    room.rows = t.rows;
    room.layer.destroy();
    room.layer = t.next ?? this.draw(room.data, t.rows, t.orientation);
    room.layer.setDepth(BLOCK_DEPTH).setAngle(0).setScale(1).setAlpha(1);
    room.panel.setAngle(0).setScale(1).setAlpha(1);
    this.solidify(room);
    const at = roomCoinsAt(room.data, t.orientation);
    room.coins.forEach((coin, i) => {
      // The coin keeper holds these very objects, so collecting and returning follow them.
      Object.assign(coin.data, at[i]);
      this.coins?.imageOf(coin.id)?.setPosition(at[i].x, at[i].y).setScale(1).setAlpha(1);
    });
    body.moves = true;
    controller.place(t.to.x, t.to.y);
    this.cooldownMs = C.cooldownMs;
    this.landing = true;
    return t.safe;
  }

  /** True once, on the first step the hero is on the ground again after a turn. */
  justLanded(onGround: boolean): boolean {
    if (!this.landing || !onGround) return false;
    this.landing = false;
    return true;
  }

  /** Counts the cool-down, once per physics step. */
  cool(ms: number): void {
    this.cooldownMs = Math.max(0, this.cooldownMs - ms);
  }

  /** How far through the turn the spin is, 0 to 1, eased. */
  private progress(t: Turning): number {
    return ease(clamp(t.ms / t.lengthMs, 0, 1));
  }

  /** Draws one moment of a turn. */
  private pose(t: Turning): void {
    const { room } = t;
    if (t.fade) {
      const half = t.ms / t.lengthMs < 0.5;
      const alpha = this.alpha;
      if (!half && !t.next) {
        t.next = this.draw(room.data, t.rows, t.orientation);
        room.layer.setVisible(false);
      }
      (half ? room.layer : t.next!).setAlpha(alpha);
      const at = half ? null : roomCoinsAt(room.data, t.orientation);
      room.coins.forEach((coin, i) => {
        const place = at?.[i] ?? t.coinsFrom.get(coin.id)!;
        this.coins?.imageOf(coin.id)?.setPosition(place.x, place.y).setAlpha(alpha);
      });
      return;
    }
    const p = this.progress(t);
    const angle = t.turn * 90 * p;
    const scale = 1 - C.spinShrink * Math.sin(Math.PI * p);
    room.panel.setAngle(angle).setScale(scale);
    room.layer.setAngle(angle).setScale(scale);
    // The turned layout starts a quarter turn back, over the old one, and takes its light with it.
    const mix = clamp((p - (1 - C.spinCrossFade) / 2) / C.spinCrossFade, 0, 1);
    t.next!.setAngle(angle - t.turn * 90).setScale(scale).setAlpha(mix);
    for (const coin of room.coins) {
      const from = t.coinsFrom.get(coin.id)!;
      const at = turnedPoint(room.data, from.x, from.y, (angle * Math.PI) / 180, scale);
      this.coins?.imageOf(coin.id)?.setPosition(at.x, at.y).setScale(scale);
    }
  }

  /** How see-through the hero is: only the reduced motion fade hides them. */
  get alpha(): number {
    const t = this.now;
    if (!t?.fade) return 1;
    return clamp(Math.abs(1 - (2 * t.ms) / t.lengthMs), 0, 1);
  }

  /** Where to draw the hero during a turn (feet), carried round with the room; null otherwise. */
  heroPose(): { x: number; feetY: number } | null {
    const t = this.now;
    if (!t) return null;
    if (t.fade) {
      const at = t.ms / t.lengthMs < 0.5 ? t.from : t.to;
      return { x: at.x, feetY: at.y };
    }
    const p = this.progress(t);
    const half = CONFIG.player.height / 2;
    const round = (angle: number, scale: number): { x: number; y: number } =>
      turnedPoint(t.room.data, t.from.x, t.from.y - half, angle, scale);
    const at = round((t.turn * p * Math.PI) / 2, 1 - C.spinShrink * Math.sin(Math.PI * p));
    // The little step into the empty cell is eased in along the way.
    const end = round((t.turn * Math.PI) / 2, 1);
    return { x: at.x + (t.to.x - end.x) * p, feetY: at.y + half + (t.to.y - half - end.y) * p };
  }

  /** Pictures only, once per frame. `dial` is the switch in reach, to light it up. */
  animate(dtMs: number, dial: Dial | null): void {
    this.clockMs += dtMs;
    if (this.now) this.pose(this.now);
    if (!this.halo) return;
    this.halo.setVisible(dial !== null && !this.now);
    if (dial) this.halo.setPosition(dial.x, dial.y).setAlpha(0.7 + 0.3 * Math.sin((this.clockMs / CONFIG.touch.usePulseMs) * Math.PI * 2));
  }

  /**
   * While the hero is in a room the view holds the whole room. Returns true when it has moved the
   * camera, so the usual following is left out.
   */
  holdCamera(cam: Phaser.Cameras.Scene2D.Camera, dtMs: number, x: number, feetY: number): boolean {
    if (this.rooms.length === 0) return false;
    const inside = (room: Room, margin: number): boolean => {
      const r = roomRect(room.data);
      return x >= r.x + margin && x <= r.x + r.w - margin && feetY > r.y && feetY <= r.y + r.h + cellSize(room.data);
    };
    if (this.focus && !inside(this.focus, -C.focusMargin)) this.focus = null;
    this.focus ??= this.rooms.find((room) => inside(room, C.focusMargin)) ?? null;
    if (!this.focus) return false;
    const r = roomRect(this.focus.data);
    const { level } = this.ctx;
    const follow = 1 - Math.exp((-C.cameraPerSecond * dtMs) / 1000);
    const toX = clamp(r.x + r.w / 2 - cam.width / 2, 0, Math.max(0, level.width - cam.width));
    const toY = clamp(r.y + r.h / 2 - cam.height / 2, 0, Math.max(0, level.height - cam.height));
    cam.scrollX += (toX - cam.scrollX) * follow;
    cam.scrollY += (toY - cam.scrollY) * follow;
    return true;
  }

  /** For the development hooks. */
  get states() {
    return this.rooms.map((room) => {
      const here = new Set(this.coins?.left.map((c) => c.id) ?? []);
      return {
        id: room.data.id,
        orientation: room.orientation,
        turning: this.now?.room === room,
        progress: this.now?.room === room ? this.now.ms / this.now.lengthMs : 0,
        fading: this.now?.room === room && this.now.fade,
        cooling: this.cooldownMs > 0,
        focused: this.focus === room,
        rect: roomRect(room.data),
        cell: cellSize(room.data),
        rows: [...room.rows],
        switches: this.dials(room).map((d) => ({ turn: d.turn, x: d.x, y: d.y, ...d.cell })),
        coins: room.coins.filter((c) => here.has(c.id)).map((c) => ({ ...c.data })),
      };
    });
  }
}
