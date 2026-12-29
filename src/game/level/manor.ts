/**
 * World 8 in a level: the elevator doors, the thief waiting on a floor and escaping, the arrow that
 * points the way, and riding between floors. The plain logic is in mansionPlan.ts.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { Rect } from '../../levels/types';
import { NAMES } from '../../names';
import type { FloorStyle } from '../../rules';
import { CHARACTER_KEYS, ensureCharacterTextures } from '../art/characters';
import { ARROW_COLOURS, FRAME, badgeTextureFor, pointerTexture } from '../art/elevatorArt';
import { manorLiftDoor, manorLiftFrame, writeFloorNumber } from '../art/sceneManor';
import { STYLE } from '../art/style';
import { audio } from '../audio';
import { go, raceStartStop, SCENE, type Stop } from '../flow';
import type { HudScene } from '../scenes/HudScene';
import type { LevelScene } from '../scenes/LevelScene';
import { session } from '../session';
import { EVENTS, FONT } from '../shared';
import { bevel } from '../ui/widgets';
import type { LevelContext } from './context';
import { burst } from './effects';
import { manorSetOf } from './manorLevels';
import {
  arrowBox, chooseFloor, clearOfBoards, escapePose, isChased, mansionLevelId, nearestDoor, placeArrow, raceGate, showsSetPiece, toLobby,
  type ArrowPlace,
  type EscapeGround,
} from './mansionPlan';
import { calm, reducedMotion } from '../motion';

const M = CONFIG.manor;
const thiefName = NAMES.thief.split(' ')[0];
/** How long elevator doors take to slide. With reduced motion they are simply open or shut. */
const doorMs = (ms: number): number => (reducedMotion() ? 1 : ms);
/** Light things to shout on being found. */
const SHOUTS = ['Yikes! You found me!', 'Eep! Time to go!', 'Oh, crumbs! Bye-bye!', 'Whoops! Next floor, please!', 'Hee hee! Not yet!'];

export type ElevatorChoice = { kind: 'floor'; floor: number } | { kind: 'lobby' } | { kind: 'race' };
export type ThiefPhase = 'waiting' | 'startled' | 'running' | 'boarding' | 'gone';

interface Door {
  x: number;
  y: number;
  panels: Phaser.GameObjects.Image[];
}

interface Thief {
  image: Phaser.GameObjects.Image;
  phase: ThiefPhase;
  /** Time in this phase. */
  ms: number;
  x: number;
  y: number;
  from: { x: number; y: number };
  door: Door;
}

interface Hero {
  x: number;
  feetY: number;
}

export class Manor {
  private doors: Door[] = [];
  private thief: Thief | null = null;
  private bubble: Phaser.GameObjects.Container | null = null;
  private bubbleMs = 0;
  private shouted = '';
  private arrow!: { badge: Phaser.GameObjects.Image; face: Phaser.GameObjects.Image; pointer: Phaser.GameObjects.Image };
  private place: (ArrowPlace & { target: 'thief' | 'elevator' }) | null = null;
  private clockMs = 0;

  constructor(private ctx: LevelContext, private level: LevelScene) {
    const { scene } = ctx;
    const manor = ctx.level.mansion!;
    ensureCharacterTextures(scene);
    const frame = manorLiftFrame(scene);
    const leaf = manorLiftDoor(scene);
    // The plate over each door says which floor this is, or L in the entrance hall.
    const words = manor.floor ? String(session.state.mansion.currentFloor ?? '?') : 'L';
    this.doors = manor.elevators.map(({ x, y }) => {
      scene.add.image(x, y + 1, frame).setOrigin(0.5, 1).setDepth(-4);
      writeFloorNumber(scene, x, y, words, FONT).setDepth(-3.9);
      const panels = [-1, 1].map((side) =>
        scene.add.image(x + (side * M.doorW) / 2, y, leaf).setOrigin(side < 0 ? 0 : 1, 1).setFlipX(side > 0).setDepth(-3),
      );
      return { x, y, panels };
    });

    // The hero steps out of the first elevator as its doors close behind.
    const first = this.doors[0];
    for (const panel of first.panels) panel.scaleX = 0.15;
    scene.tweens.add({ targets: first.panels, scaleX: 1, delay: 500, duration: doorMs(400) });
    scene.cameras.main.fadeIn(M.rideMs, 12, 16, 30);

    const spot = manor.thief;
    if (spot && manor.floor && !isChased(session.state, manor.floor)) {
      const image = scene.add.image(spot.x, spot.y, CHARACTER_KEYS.thief).setOrigin(0.5, 1).setScale(CONFIG.race.racerScale).setDepth(14);
      this.thief = { image, phase: 'waiting', ms: 0, x: spot.x, y: spot.y, from: { x: spot.x, y: spot.y }, door: nearestDoor(this.doors, spot) };
    }
    this.buildArrow(scene);
  }

  private buildArrow(scene: Phaser.Scene): void {
    const fixed = <T extends Phaser.GameObjects.Image>(image: T, depth: number): T => image.setScrollFactor(0).setDepth(depth).setVisible(false);
    const badge = fixed(scene.add.image(0, 0, badgeTextureFor(scene, 'thief')), 55);
    // The thief's head, inside the badge.
    const face = fixed(scene.add.image(0, 0, CHARACTER_KEYS.thief), 56).setCrop(0, 0, 48, 36).setScale(0.85);
    const pointer = fixed(scene.add.image(0, 0, pointerTexture(scene, 'thief')), 54);
    this.arrow = { badge, face, pointer };
  }

  // ----- The elevator -----

  private get hud(): HudScene {
    return this.ctx.scene.scene.get(SCENE.hud) as HudScene;
  }

  get panelOpen(): boolean {
    return this.ctx.scene.scene.isActive(SCENE.hud) && this.hud.elevatorOpen;
  }

  private doorWithin(x: number, feetY: number): Door | undefined {
    return this.doors.find((d) => Math.abs(x - d.x) <= M.elevatorReachPx && Math.abs(feetY - d.y) <= CONFIG.player.interactReach);
  }

  /** True where the action button calls the elevator. */
  within(x: number, feetY: number): boolean {
    return this.doorWithin(x, feetY) !== undefined;
  }

  openPad(): void {
    audio.sfx('click');
    this.hud.openElevator((choice) => this.travel(choice));
  }

  /** The number pad's answer: ride to a floor or the lobby, or start the roof race. */
  private travel(choice: ElevatorChoice): void {
    const { scene } = this.ctx;
    const state = session.state;
    const next = choice.kind === 'floor' ? chooseFloor(state, choice.floor) : null;
    if (next && next.kind !== 'floor') return;
    if (choice.kind === 'race' && !raceGate(state, thiefName).ready) return;
    const door = this.doorWithin(this.level.controller.x, this.level.controller.feetY) ?? this.doors[0];
    this.leaveFloor();
    let stop: () => Stop;
    if (choice.kind === 'race') {
      session.startRace();
      stop = raceStartStop;
    } else {
      // Read the mansion again: leaving may just have marked this floor chased.
      const after = choice.kind === 'floor' ? chooseFloor(session.state, choice.floor) : null;
      const style: FloorStyle | null = after?.kind === 'floor' ? after.style : null;
      session.moveInMansion(after?.kind === 'floor' ? after.state : toLobby(session.state));
      const levelId = mansionLevelId(style, manorSetOf(this.ctx.level));
      stop = () => ({ scene: SCENE.level, data: { levelId } });
    }
    this.level.setControlEnabled(false);
    this.level.leaveLevel();
    scene.tweens.add({ targets: door.panels, scaleX: 0.15, duration: doorMs(M.rideMs / 2) });
    audio.sfx('lantern');
    const cam = scene.cameras.main;
    cam.fadeOut(M.rideMs, 12, 16, 30);
    cam.once('camerafadeoutcomplete', () => go(scene, stop()));
  }

  // ----- The thief -----

  /** Leaving a floor while the thief is fleeing still counts: they were found. */
  private leaveFloor(): void {
    const t = this.thief;
    if (t && t.phase !== 'waiting' && t.phase !== 'gone') this.chased();
  }

  private chased(): void {
    const t = this.thief!;
    t.phase = 'gone';
    t.image.setVisible(false);
    // Only when the save agrees which floor this is (a development jump might not).
    if (session.state.mansion.currentStyle === this.ctx.level.mansion!.floor) session.chaseFloor();
  }

  /** One physics step. `canNotice` is false while the hero cannot be seen (hurt, held still). */
  update(dt: number, hero: Hero, canNotice: boolean): void {
    const ms = dt * 1000;
    if (this.bubble) {
      this.bubbleMs -= ms;
      if (this.bubbleMs <= 0) {
        this.bubble.destroy();
        this.bubble = null;
      }
    }
    const t = this.thief;
    if (!t || t.phase === 'gone') return;
    t.ms += ms;
    if (t.phase === 'waiting') {
      const notice = this.ctx.level.mansion!.thief!.noticePx ?? M.noticePx;
      t.image.setFlipX(hero.x < t.x);
      t.image.y = t.y - calm(Math.abs(Math.sin(t.ms / 420)) * 2);
      if (canNotice && Math.hypot(hero.x - t.x, hero.feetY - t.y) <= notice) this.startle(t);
    } else if (t.phase === 'startled') {
      t.image.y = t.y - calm(Math.max(0, Math.sin(Math.min(1, t.ms / 300) * Math.PI)) * 22);
      if (t.ms >= M.startleMs) {
        t.phase = 'running';
        t.ms = 0;
        t.image.setFlipX(t.door.x < t.x);
      }
    } else if (t.phase === 'running') {
      const pose = escapePose(t.from, t.door, t.ms, M.thiefRunSpeed, this.escapeGround());
      t.x = pose.x;
      t.y = pose.y;
      // The running bob and waddle stay on the ground; a jump is the plain arc.
      const bob = pose.leaping ? 0 : calm(Math.abs(Math.sin(t.ms / 70)) * 4);
      t.image.setPosition(pose.x, pose.y - bob).setAngle(pose.leaping ? 0 : calm(Math.sin(t.ms / 70) * 6));
      if (pose.done) {
        t.phase = 'boarding';
        t.ms = 0;
        t.image.setPosition(t.door.x, t.door.y).setAngle(0).setDepth(-3.5); // inside, behind the doors
        const slide = doorMs(M.boardMs * 0.35);
        // Shut for as long either way.
        this.ctx.scene.tweens.add({ targets: t.door.panels, scaleX: 0.15, duration: slide, yoyo: true, hold: M.boardMs - 2 * slide });
        audio.sfx('lantern');
      }
    } else if (t.ms >= M.boardMs) {
      burst(this.ctx.scene, 'spark', t.door.x, t.door.y - 60, 8, 40);
      this.chased();
      this.announce();
    }
  }

  /** What the fleeing thief has to run over or hop. */
  private escapeGround(): EscapeGround {
    const { platforms, oneWay } = this.ctx.level;
    return { solid: platforms, ledges: [...platforms, ...oneWay] };
  }

  private startle(t: Thief): void {
    t.phase = 'startled';
    t.ms = 0;
    t.from = { x: t.x, y: t.y };
    t.door = nearestDoor(this.doors, t);
    this.shouted = SHOUTS[session.state.mansion.visits.length % SHOUTS.length];
    this.say(t.x, t.y - 124, this.shouted);
    audio.sfx('ghostTell');
  }

  private say(x: number, y: number, words: string): void {
    const { scene } = this.ctx;
    this.bubble?.destroy();
    const text = scene.add.text(0, 0, words, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#1d2433' }).setOrigin(0.5);
    const w = Math.ceil(text.width) + 30;
    const h = text.height + 14;
    const back = bevel(scene, -w / 2, -h / 2, w, h, h / 2, 0xffffff, { line: STYLE.ink });
    const tail = scene.add.triangle(0, h / 2 + 5, 0, 0, 16, 0, 8, 11, 0xffffff).setStrokeStyle(2, STYLE.ink);
    const left = scene.cameras.main.scrollX + w / 2 + 8;
    this.bubble = scene.add.container(Math.min(Math.max(x, left), this.ctx.level.width - w / 2 - 8), y, [tail, back, text]).setDepth(19);
    this.bubbleMs = M.shoutMs;
  }

  private announce(): void {
    const gate = raceGate(session.state, thiefName);
    let words = `${thiefName} rode away! Follow in the elevator.`;
    if (gate.chased >= gate.total) {
      words = gate.ready ? 'All five floors done! Ride the elevator to the roof!' : `All five floors done! Find ${gate.short} more ${gate.short === 1 ? 'coin' : 'coins'}.`;
    }
    this.ctx.scene.game.events.emit(EVENTS.toast, words);
  }

  // ----- The arrow -----

  /** The screen space the arrow takes now, which the action bubbles keep off. */
  get arrowRect(): Rect | null {
    return this.place ? arrowBox(this.place) : null;
  }

  /** The arrow's gentle nod: none with reduced motion on. */
  private bob(): number {
    return calm(Math.sin((this.clockMs / M.arrow.bobMs) * Math.PI * 2) * M.arrow.bobPx);
  }

  /** Once a frame: points to the thief, or to the nearest elevator once there is none. */
  animate(ms: number, hero: Hero, show: boolean): void {
    this.clockMs += ms;
    const { badge, face, pointer } = this.arrow;
    for (const part of [badge, face, pointer]) part.setVisible(false);
    this.place = null;
    const t = this.thief && this.thief.phase !== 'gone' ? this.thief : null;
    if (!show) return;
    const cam = this.ctx.scene.cameras.main;
    const target = t ? 'thief' : 'elevator';
    const door = nearestDoor(this.doors, { x: hero.x, y: hero.feetY });
    // The middle of what is pointed at, and how far its top is above that.
    const [x, y, above] = t ? [t.image.x, t.image.y - 28, 28] : [door.x, door.y - (M.doorH + FRAME.top) / 2, (M.doorH + FRAME.top) / 2];
    const view = { width: cam.width, height: cam.height };
    const aim = { x: x - cam.scrollX, y: y - cam.scrollY };
    const placed = placeArrow(aim, above, { x: hero.x - cam.scrollX, y: hero.feetY - cam.scrollY - 22 }, view);
    // No marker over a shouting or boarding thief, or over an elevator the hero is standing at.
    if (placed.onScreen && (t ? t.phase === 'startled' || t.phase === 'boarding' : this.within(hero.x, hero.feetY))) return;
    const at = clearOfBoards(placed, aim, this.boards());
    this.place = { ...at, target };
    pointer.setTexture(pointerTexture(this.ctx.scene, target)).setRotation(at.angle);
    if (at.onScreen) {
      pointer.setVisible(true).setScale(0.85).setPosition(at.x, at.y + this.bob());
      return;
    }
    const nudge = Math.abs(this.bob());
    badge.setTexture(badgeTextureFor(this.ctx.scene, target));
    const px = at.x - Math.cos(at.angle) * nudge;
    const py = at.y - Math.sin(at.angle) * nudge;
    badge.setVisible(true).setPosition(px, py);
    face.setVisible(!!t).setPosition(px, py + 6);
    pointer.setVisible(true).setScale(1).setPosition(px + Math.cos(at.angle) * 33, py + Math.sin(at.angle) * 33);
  }

  /** The level's sign boards, in screen pixels. */
  private boards() {
    const cam = this.ctx.scene.cameras.main;
    return (this.ctx.boards ?? []).map((b) => ({ ...b, x: b.x - cam.scrollX, y: b.y - cam.scrollY }));
  }

  /** Read only, for the development test hooks. */
  snapshot() {
    const state = session.state;
    const floor = this.ctx.level.mansion!.floor ?? null;
    return {
      floor,
      setPiece: floor !== null && showsSetPiece(state, floor),
      elevators: this.doors.map((d) => ({ x: d.x, y: d.y })),
      thief: this.thief
        ? { phase: this.thief.phase, x: this.thief.x, y: this.thief.y, door: { x: this.thief.door.x, y: this.thief.door.y } }
        : null,
      shout: this.bubble ? this.shouted : '',
      arrow: this.place ? { ...this.place, colour: ARROW_COLOURS[this.place.target], box: arrowBox(this.place) } : null,
      boards: this.boards(),
      gate: raceGate(state, thiefName),
    };
  }
}
