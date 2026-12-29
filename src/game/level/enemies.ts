/** The thief's helpers, walking their patrol routes. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { PatrolRoute, Rect } from '../../levels/types';
import { overlaps, type LevelContext } from './context';
import { eased } from '../../rules/easyMode';
import { session } from '../session';
import { calm } from '../motion';

interface Walker {
  route: PatrolRoute;
  image: Phaser.GameObjects.Image;
  x: number;
  dir: 1 | -1;
}

export class Helpers {
  private list: Walker[];

  constructor(ctx: LevelContext) {
    this.list = ctx.level.helpers.map((route) => ({
      route,
      image: ctx.scene.add.image(route.x2, route.y, 'helper').setOrigin(0.5, 1).setDepth(15),
      x: route.x2,
      dir: -1,
    }));
  }

  get states(): { x: number; y: number }[] {
    return this.list.map((h) => ({ x: h.x, y: h.route.y }));
  }

  update(dt: number): void {
    const speed = eased(CONFIG.helper.speed, CONFIG.helper.easySpeedMultiplier, session.state.easyMode);
    for (const h of this.list) {
      h.x += h.dir * speed * (h.route.speed ?? 1) * dt;
      if (h.x >= h.route.x2) h.dir = -1;
      else if (h.x <= h.route.x1) h.dir = 1;
      h.x = Phaser.Math.Clamp(h.x, h.route.x1, h.route.x2);
      h.image.setPosition(h.x, h.route.y - calm(Math.abs(Math.sin(h.x / 9)) * 3)).setFlipX(h.dir < 0);
    }
  }

  /** Maya mode: takes away every helper touching `area`, for this visit. Returns where each one was (its middle). */
  pop(area: Rect): { x: number; y: number }[] {
    const { width: w, height: h } = CONFIG.helper;
    const gone: { x: number; y: number }[] = [];
    this.list = this.list.filter((e) => {
      if (!overlaps(area, { x: e.x - w / 2, y: e.route.y - h, w, h })) return true;
      gone.push({ x: e.x, y: e.route.y - h / 2 });
      e.image.destroy();
      return false;
    });
    return gone;
  }

  dangers(): Rect[] {
    const { width: w, height: h } = CONFIG.helper;
    return this.list.map((e) => ({ x: e.x - w / 2, y: e.route.y - h, w, h }));
  }
}
