/**
 * Moving and swinging platforms. They are not physics bodies: each step they move,
 * then carry or catch the player themselves, so riding never slides or jitters.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { MoverData, SurfaceKind, SwingData } from '../../levels/types';
import { addPlatformImages } from '../art/levelArt';
import { edge, lighten, PALETTES, STYLE } from '../art/style';
import type { LevelContext, PlayerRef } from './context';

const THICKNESS = 22;
/** A rider over a ledge this little above their feet steps onto it (a swing dips below its landings). */
const STEP_UP = 24;

interface Carrier {
  id: string;
  w: number;
  surface: SurfaceKind;
  x: number; // left
  y: number; // top
  at(timeMs: number): { x: number; y: number };
  view: Phaser.GameObjects.Container;
  redraw?: () => void;
}

export class MovingPlatforms {
  riding: Carrier | null = null;
  private list: Carrier[] = [];
  private timeMs = 0;

  constructor(private ctx: LevelContext) {
    for (const m of ctx.level.movers ?? []) this.addMover(m);
    for (const s of ctx.level.swings ?? []) this.addSwing(s);
  }

  get states(): { id: string; x: number; y: number; w: number }[] {
    return this.list.map(({ id, x, y, w }) => ({ id, x, y, w }));
  }

  private makeView(w: number, style: 'slab' | 'stone', surface: SurfaceKind): Phaser.GameObjects.Container {
    const { scene, level } = this.ctx;
    const images = addPlatformImages(scene, level.theme, { style, surface }, 0, 0, w, THICKNESS);
    return scene.add.container(0, 0, images).setDepth(4);
  }

  private push(carrier: Omit<Carrier, 'x' | 'y'>): void {
    const start = carrier.at(0);
    carrier.view.setPosition(start.x, start.y);
    this.list.push({ ...carrier, x: start.x, y: start.y });
  }

  private addMover(m: MoverData): void {
    // A faint dotted track shows where it goes.
    const track = this.ctx.scene.add.graphics().setDepth(-2);
    const dx = m.toX - m.x;
    const dy = m.toY - m.y;
    const length = Math.hypot(dx, dy);
    track.fillStyle(lighten(PALETTES[this.ctx.level.theme].stone, 0.3), 0.45);
    for (let d = 0; d <= length; d += 16) {
      track.fillCircle(m.x + m.w / 2 + (dx * d) / length, m.y + THICKNESS / 2 + (dy * d) / length, 3);
    }
    const travel = (length / m.speed) * 1000;
    const pause = m.pauseMs ?? 0;
    const surface = m.surface ?? 'normal';
    this.push({
      id: m.id,
      w: m.w,
      surface,
      view: this.makeView(m.w, 'stone', surface),
      at: (time) => {
        const cycle = 2 * (travel + pause);
        const t = time % cycle;
        let k: number;
        if (t < pause) k = 0;
        else if (t < pause + travel) k = (t - pause) / travel;
        else if (t < pause * 2 + travel) k = 1;
        else k = 1 - (t - pause * 2 - travel) / travel;
        return { x: m.x + dx * k, y: m.y + dy * k };
      },
    });
  }

  private addSwing(s: SwingData): void {
    const { scene, level } = this.ctx;
    const surface = s.surface ?? 'normal';
    const ropes = scene.add.graphics().setDepth(3);
    const wood = PALETTES[level.theme].wood;
    const view = this.makeView(s.w, 'slab', surface);
    const redraw = (): void => {
      ropes.clear();
      for (const [colour, width] of [[edge(wood, 0.78), 6], [lighten(wood, 0.3), 3]] as const) {
        ropes.lineStyle(width, colour);
        for (const dx of [8, s.w - 8]) ropes.lineBetween(s.pivotX, s.pivotY, view.x + dx, view.y + 4);
      }
      ropes.fillStyle(wood).fillCircle(s.pivotX, s.pivotY, 10);
      ropes.lineStyle(STYLE.outline, edge(wood, 0.78)).strokeCircle(s.pivotX, s.pivotY, 10);
    };
    this.push({
      id: s.id,
      w: s.w,
      surface,
      view,
      redraw,
      at: (time) => {
        const phase = (((time + (s.offsetMs ?? 0)) % s.periodMs) / s.periodMs) * Math.PI * 2;
        const angle = ((s.angle * Math.PI) / 180) * Math.sin(phase);
        return { x: s.pivotX + Math.sin(angle) * s.length - s.w / 2, y: s.pivotY + Math.cos(angle) * s.length };
      },
    });
    redraw();
  }

  release(): void {
    this.riding = null;
  }

  /** Top of a fixed ledge under the player that is level with, or just above, these feet. */
  private ledgeUnder(x: number, feetY: number): number | undefined {
    const half = CONFIG.player.width / 2;
    const { platforms, oneWay } = this.ctx.level;
    return [...platforms, ...oneWay].find(
      (p) => x + half > p.x && x - half < p.x + p.w && feetY > p.y && feetY <= p.y + STEP_UP,
    )?.y;
  }

  /** Call once per physics step, before the player controller. */
  update(dt: number, player: PlayerRef, playerActive: boolean): void {
    this.timeMs += dt * 1000;
    const { body, controller } = player;
    const half = CONFIG.player.width / 2;
    let stillOn: Carrier | null = null;
    for (const c of this.list) {
      const oldX = c.x;
      const oldY = c.y;
      const next = c.at(this.timeMs);
      c.x = next.x;
      c.y = next.y;
      c.view.setPosition(c.x, c.y);
      c.redraw?.();
      if (!playerActive || controller.onLadder || body.velocity.y < 0 || stillOn) continue;
      const dx = c.x - oldX;
      const riding = this.riding === c;
      const x = controller.x + (riding ? dx : 0);
      if (x + half <= c.x || x - half >= c.x + c.w) continue;
      // Landing: the feet crossed the top from above since the last step.
      const previousFeet = body.prev.y + body.height;
      const landing = previousFeet <= oldY + 3 && controller.feetY >= c.y - 0.5;
      if (!riding && !landing) continue;
      // Without this a swing would pull its rider down through the ledge they are walking onto.
      const ledge = riding ? this.ledgeUnder(x, c.y) : undefined;
      body.position.x += riding ? dx : 0;
      body.position.y = (ledge ?? c.y) - body.height;
      body.updateCenter();
      body.velocity.y = 0;
      body.blocked.down = true;
      if (ledge === undefined) stillOn = c;
    }
    this.riding = stillOn;
  }
}
