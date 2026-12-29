/** What a level element needs to build and run itself. */
import type Phaser from 'phaser';
import type { LevelData, Rect } from '../../levels/types';
import type { PlayerController } from '../player/PlayerController';

export interface LevelContext {
  scene: Phaser.Scene;
  level: LevelData;
  /** Static bodies the player cannot pass through. */
  solids: Phaser.Physics.Arcade.StaticGroup;
  /** Static bodies that only catch a falling player. */
  oneWays: Phaser.Physics.Arcade.StaticGroup;
  /** Where the readable sign boards are, so that screen markers can keep off them. */
  boards?: Rect[];
}

export interface PlayerRef {
  controller: PlayerController;
  body: Phaser.Physics.Arcade.Body;
}

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** True when feet at (x, y) are on the top of something spanning left..left+width. */
export const standsOn = (x: number, feetY: number, left: number, top: number, width: number, halfWidth: number): boolean =>
  Math.abs(feetY - top) < 3 && x + halfWidth > left && x - halfWidth < left + width;

/** Adds an invisible static body covering a rectangle. */
export function staticBox(
  ctx: LevelContext,
  group: Phaser.Physics.Arcade.StaticGroup,
  r: Rect,
): Phaser.Physics.Arcade.StaticBody {
  const zone = ctx.scene.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
  ctx.scene.physics.add.existing(zone, true);
  group.add(zone);
  return zone.body as Phaser.Physics.Arcade.StaticBody;
}
