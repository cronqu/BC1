/** Builds the still parts of a level: ground, ladders, ropes, hazards, levers, decor, houses. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { BridgeData, LevelData, Platform, Rect } from '../../levels/types';
import { addPlatformImages, decorTexture, spikesTexture } from '../art/levelArt';
import { addSnowman } from './snowman';
import { lighten, PALETTES, shade, STYLE } from '../art/style';
import type { Climbable } from '../player/PlayerController';
import { FONT } from '../shared';
import { staticBox, type LevelContext } from './context';

export function buildPlatforms(ctx: LevelContext): void {
  const add = (p: Platform, group: Phaser.Physics.Arcade.StaticGroup): void => {
    const height = Math.min(p.h, ctx.level.height - p.y + 8);
    const look = { style: p.style, surface: p.surface ?? 'normal' };
    for (const image of addPlatformImages(ctx.scene, ctx.level.theme, look, p.x, p.y, p.w, height)) {
      image.setDepth(p.style === 'ground' ? 0 : 1);
    }
    staticBox(ctx, group, p);
  };
  for (const p of ctx.level.platforms) add(p, ctx.solids);
  for (const p of ctx.level.oneWay) add(p, ctx.oneWays);
}

/** Ladders and ropes as one list for the player controller. */
export function climbables(level: LevelData): Climbable[] {
  return [
    ...level.ladders.map((l) => ({ ...l, solidTop: true })),
    ...(level.ropes ?? []).map((r) => ({ ...r, rope: true, solidTop: r.solidTop ?? false })),
  ];
}

export function buildClimbables(ctx: LevelContext): void {
  const g = ctx.scene.add.graphics().setDepth(5);
  const wood = PALETTES[ctx.level.theme].wood;
  for (const l of climbables(ctx.level)) {
    if (l.rope) {
      drawRope(g, l.x, l.topY - 60, l.bottomY - 6, wood);
      // A wooden beam and post knob for the rope to hang from.
      g.fillStyle(wood).fillRoundedRect(l.x - 24, l.topY - 72, 48, 14, 6);
      g.lineStyle(STYLE.outline, STYLE.ink).strokeRoundedRect(l.x - 24, l.topY - 72, 48, 14, 6);
    } else {
      const top = l.topY - 26; // rails stick up past the landing
      for (const dx of [-14, 14]) {
        g.lineStyle(8, STYLE.ink).lineBetween(l.x + dx, top, l.x + dx, l.bottomY);
        g.lineStyle(4, wood).lineBetween(l.x + dx, top, l.x + dx, l.bottomY);
      }
      for (let y = l.bottomY - 12; y > l.topY - 8; y -= 18) {
        g.lineStyle(7, STYLE.ink).lineBetween(l.x - 14, y, l.x + 14, y);
        g.lineStyle(3, lighten(wood)).lineBetween(l.x - 13, y, l.x + 13, y);
      }
    }
    if (l.solidTop) staticBox(ctx, ctx.oneWays, { x: l.x - 18, y: l.topY, w: 36, h: 10 });
  }
}

/** A thick twisted rope with a knot at the bottom. */
export function drawRope(g: Phaser.GameObjects.Graphics, x: number, top: number, bottom: number, colour: number): void {
  const rope = lighten(colour, 0.2);
  g.lineStyle(9, STYLE.ink).lineBetween(x, top, x, bottom);
  g.lineStyle(5, rope).lineBetween(x, top, x, bottom);
  g.lineStyle(2, shade(rope));
  for (let y = top + 6; y < bottom - 4; y += 9) g.lineBetween(x - 3, y + 3, x + 3, y - 2);
  g.fillStyle(rope).fillCircle(x, bottom, 6);
  g.lineStyle(2, STYLE.ink).strokeCircle(x, bottom, 6);
}

export function buildSpikes(ctx: LevelContext): void {
  const key = spikesTexture(ctx.scene, ctx.level.theme);
  for (const h of ctx.level.hazards) {
    const count = Math.max(1, Math.round(h.w / 24));
    for (let i = 0; i < count; i++) {
      ctx.scene.add.image(h.x + i * (h.w / count), h.y + h.h, key).setOrigin(0, 1).setDepth(6);
    }
  }
}

export interface Bridge {
  data: BridgeData;
  body: Phaser.Physics.Arcade.StaticBody;
  view: Phaser.GameObjects.Container;
  open: boolean;
}

/** Levers and the bridges they slide out. */
export class Levers {
  readonly bridges = new Map<string, Bridge>();
  private handles = new Map<string, Phaser.GameObjects.Graphics>();

  constructor(private ctx: LevelContext) {
    const { scene, level } = ctx;
    for (const data of level.bridges) {
      const images = addPlatformImages(scene, level.theme, { style: 'slab', surface: 'normal' }, 0, 0, data.w, data.h);
      const view = scene.add.container(data.x, data.y, images).setDepth(4).setVisible(false);
      const body = staticBox(ctx, ctx.oneWays, data);
      body.enable = false;
      this.bridges.set(data.id, { data, body, view, open: false });
    }
    for (const lever of level.levers) {
      const handle = scene.add.graphics({ x: lever.x, y: lever.y - 10 }).setDepth(8);
      handle.lineStyle(6, STYLE.ink).lineBetween(0, 0, 0, -26);
      handle.fillStyle(PALETTES[level.theme].accent).fillCircle(0, -30, 8);
      handle.lineStyle(2, STYLE.ink).strokeCircle(0, -30, 8);
      handle.setAngle(-35);
      this.handles.set(lever.id, handle);
      const base = scene.add.graphics().setDepth(9);
      base.fillStyle(PALETTES[level.theme].stone).fillRoundedRect(lever.x - 18, lever.y - 14, 36, 14, 5);
      base.lineStyle(STYLE.outline, STYLE.ink).strokeRoundedRect(lever.x - 18, lever.y - 14, 36, 14, 5);
    }
  }

  /** The lever the player could pull from here, if any. */
  within(x: number, feetY: number) {
    const reach = CONFIG.player.interactReach;
    return this.ctx.level.levers.find(
      (l) => !this.bridges.get(l.opens)?.open && Math.abs(x - l.x) <= reach && Math.abs(feetY - l.y) <= reach,
    );
  }

  pull(leverId: string, bridgeId: string): boolean {
    const bridge = this.bridges.get(bridgeId);
    if (!bridge) return false;
    bridge.open = true;
    bridge.body.enable = true;
    bridge.view.setVisible(true);
    bridge.view.scaleX = 0;
    this.ctx.scene.tweens.add({ targets: bridge.view, scaleX: 1, duration: 450, ease: 'Sine.easeOut' });
    const handle = this.handles.get(leverId);
    if (handle) this.ctx.scene.tweens.add({ targets: handle, angle: 70, duration: 200 });
    return true;
  }
}

export function buildDecor(ctx: LevelContext): void {
  for (const d of ctx.level.decor ?? []) {
    if (d.text) buildBoard(ctx, d.x, d.y, d.text);
    if (d.kind === 'snowman') addSnowman(ctx, d);
    ctx.scene.add
      .image(d.x, d.y + 2, decorTexture(ctx.scene, ctx.level.theme, d.kind))
      .setOrigin(0.5, 1)
      .setScale(d.scale ?? 1)
      .setFlipX(d.flip ?? false)
      // The forest backdrop sits behind all other decor.
      .setDepth(d.kind === 'grove' ? -7 : -6);
  }
}

/** A readable board floating above a sign post. */
function buildBoard(ctx: LevelContext, x: number, y: number, words: string): void {
  const text = ctx.scene.add
    .text(x, y - 92, words, {
      fontFamily: FONT,
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#1d2433',
      align: 'center',
      wordWrap: { width: 190 },
    })
    .setOrigin(0.5)
    .setDepth(-3);
  const w = text.width + 24;
  const h = text.height + 14;
  const board = ctx.scene.add.graphics().setDepth(-4);
  const wood = PALETTES[ctx.level.theme].wood;
  board.fillStyle(wood).fillRect(x - 3, y - 92, 6, 40);
  board.fillStyle(STYLE.uiPanel).fillRoundedRect(x - w / 2, y - 92 - h / 2, w, h, 8);
  board.lineStyle(STYLE.outline, wood).strokeRoundedRect(x - w / 2, y - 92 - h / 2, w, h, 8);
}

/** A house with its front cut away, so the player stays visible inside. */
export function buildHouses(ctx: LevelContext): void {
  const H = CONFIG.house;
  const p = PALETTES[ctx.level.theme];
  for (const house of ctx.level.houses ?? []) {
    const { x, y, w, h } = house;
    const top = y - h;
    const back = ctx.scene.add.graphics().setDepth(-5);
    const inside = shade(p.wood, 0.42);
    back.fillStyle(inside).fillRect(x, top, w, h);
    back.lineStyle(2, shade(inside, 0.2));
    for (let px = x + 24; px < x + w; px += 24) back.lineBetween(px, top + 4, px, y);
    // A window and a shelf with jars.
    back.fillStyle(0xffe9a8).fillRoundedRect(x + w * 0.22, top + 30, 44, 38, 6);
    back.lineStyle(STYLE.outline, STYLE.ink).strokeRoundedRect(x + w * 0.22, top + 30, 44, 38, 6);
    back.lineBetween(x + w * 0.22 + 22, top + 30, x + w * 0.22 + 22, top + 68);
    back.lineBetween(x + w * 0.22, top + 49, x + w * 0.22 + 44, top + 49);
    back.fillStyle(p.wood).fillRect(x + w * 0.56, top + 56, 66, 7);
    for (const [dx, c] of [[8, p.accent], [28, p.block], [48, p.foliage]] as const) {
      back.fillStyle(c).fillRoundedRect(x + w * 0.56 + dx, top + 40, 12, 16, 4);
      back.lineStyle(2, STYLE.ink).strokeRoundedRect(x + w * 0.56 + dx, top + 40, 12, 16, 4);
    }
    back.lineStyle(STYLE.outline, STYLE.ink).strokeRect(x, top, w, h);

    // Walls above each doorway are solid. The doorways stay open.
    const walls = ctx.scene.add.graphics().setDepth(3);
    for (const wx of [x, x + w - H.wallWidth]) {
      const wall: Rect = { x: wx, y: top, w: H.wallWidth, h: Math.max(0, h - H.doorHeight) };
      if (wall.h > 0) {
        walls.fillStyle(p.wood).fillRect(wall.x, wall.y, wall.w, wall.h);
        walls.lineStyle(STYLE.outline, STYLE.ink).strokeRect(wall.x, wall.y, wall.w, wall.h);
        staticBox(ctx, ctx.solids, wall);
      }
    }
    const roof: Rect = { x: x - H.roofOverhang, y: top - H.roofHeight, w: w + H.roofOverhang * 2, h: H.roofHeight };
    const chimney = ctx.scene.add.graphics().setDepth(1);
    chimney.fillStyle(p.stone).fillRect(x + w - 56, roof.y - 26, 24, 30);
    chimney.lineStyle(STYLE.outline, STYLE.ink).strokeRect(x + w - 56, roof.y - 26, 24, 30);
    const tiles = ctx.scene.add.graphics().setDepth(3);
    tiles.fillStyle(p.accent).fillRoundedRect(roof.x, roof.y, roof.w, roof.h, 8);
    tiles.fillStyle(shade(p.accent));
    for (let px = roof.x + 12; px < roof.x + roof.w - 8; px += 20) tiles.fillCircle(px, roof.y + roof.h - 6, 5);
    tiles.fillStyle(ctx.level.theme === 'ice' ? 0xffffff : lighten(p.accent)).fillRoundedRect(roof.x, roof.y, roof.w, 9, 4);
    tiles.lineStyle(STYLE.outline, STYLE.ink).strokeRoundedRect(roof.x, roof.y, roof.w, roof.h, 8);
    staticBox(ctx, ctx.oneWays, roof);
  }
}

/** Supports under raised stone, the finish flag and the practice sign. */
export function buildScenery(ctx: LevelContext): void {
  const { level, scene } = ctx;
  const p = PALETTES[level.theme];
  const g = scene.add.graphics().setDepth(-5);
  for (const stone of level.oneWay.filter((q) => q.style === 'stone')) {
    const ground = level.spawn.y;
    for (const x of [stone.x + 50, stone.x + stone.w - 30]) {
      g.fillStyle(shade(p.stone, 0.18)).fillRect(x - 9, stone.y + stone.h, 18, ground - stone.y - stone.h);
      g.lineStyle(2, STYLE.ink, 0.6).strokeRect(x - 9, stone.y + stone.h, 18, ground - stone.y - stone.h);
    }
  }
  if (level.flag) {
    const { x, y } = level.flag;
    g.lineStyle(6, STYLE.ink).lineBetween(x, y, x, y - 120);
    g.fillStyle(p.wood).fillCircle(x, y - 122, 7);
    g.fillStyle(p.accent).fillTriangle(x + 3, y - 116, x + 58, y - 98, x + 3, y - 80);
    g.lineStyle(STYLE.outline, STYLE.ink).strokeTriangle(x + 3, y - 116, x + 58, y - 98, x + 3, y - 80);
  }
  if (level.kind === 'practice') {
    scene.add
      .text(level.spawn.x + 40, 210, level.name, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1d2433',
        strokeThickness: 6,
      })
      .setDepth(-4);
  }
}
