/** Builds the still parts of a level: ground, ladders, ropes, hazards, levers, decor, houses. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { BridgeData, LevelData, Platform, Rect } from '../../levels/types';
import { canvasTexture, css, glow, gradient, roundRect, type C } from '../art/canvas';
import { paintSails } from '../art/countryScenery';
import { DECOR_MILL } from '../art/decorWorlds';
import { rug, RUGS } from '../art/desertScenery';
import { addPlatformImages, decorTexture, spikesTexture } from '../art/levelArt';
import { addSnowman } from './snowman';
import { edge, lighten, PALETTES, shade, STYLE } from '../art/style';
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

/** Draws shapes in level coordinates once, into a picture covering the given area. Smoother than live shapes, and free to redraw. */
function bake(ctx: LevelContext, key: string, area: Rect, depth: number, draw: (g: Phaser.GameObjects.Graphics) => void): void {
  const { scene, level } = ctx;
  const [x, y] = [Math.floor(area.x), Math.floor(area.y)];
  const name = `baked-${level.kind}-${level.theme}-${key}`;
  if (!scene.textures.exists(name)) {
    const g = scene.make.graphics({}, false);
    g.translateCanvas(-x, -y);
    draw(g);
    g.generateTexture(name, Math.ceil(area.w), Math.ceil(area.h));
    g.destroy();
  }
  scene.add.image(x, y, name).setOrigin(0).setDepth(depth);
}

/** Ladders and ropes as one list for the player controller. */
export function climbables(level: LevelData): Climbable[] {
  return [
    ...level.ladders.map((l) => ({ ...l, solidTop: true })),
    ...(level.ropes ?? []).map((r) => ({ ...r, rope: true, solidTop: r.solidTop ?? false })),
  ];
}

export function buildClimbables(ctx: LevelContext): void {
  const wood = PALETTES[ctx.level.theme].wood;
  climbables(ctx.level).forEach((l, i) => {
    const area = { x: l.x - 28, y: l.topY - 76, w: 56, h: l.bottomY - l.topY + 84 };
    bake(ctx, `climb-${i}`, area, 5, (g) => {
      if (l.rope) {
        drawRope(g, l.x, l.topY - 60, l.bottomY - 6, wood);
        // A wooden beam and post knob for the rope to hang from.
        g.fillStyle(wood).fillRoundedRect(l.x - 24, l.topY - 72, 48, 14, 6);
        g.lineStyle(STYLE.outline, edge(wood)).strokeRoundedRect(l.x - 24, l.topY - 72, 48, 14, 6);
        g.fillStyle(lighten(wood, 0.4)).fillRoundedRect(l.x - 20, l.topY - 70, 40, 3, 1);
      } else {
        const top = l.topY - 26; // rails stick up past the landing
        for (const dx of [-14, 14]) {
          g.lineStyle(8, edge(wood, 0.72)).lineBetween(l.x + dx, top, l.x + dx, l.bottomY);
          g.lineStyle(5, wood).lineBetween(l.x + dx, top, l.x + dx, l.bottomY);
          g.lineStyle(2, lighten(wood, 0.45)).lineBetween(l.x + dx - 1, top + 2, l.x + dx - 1, l.bottomY);
        }
        for (let y = l.bottomY - 12; y > l.topY - 8; y -= 18) {
          g.lineStyle(7, edge(wood, 0.72)).lineBetween(l.x - 14, y, l.x + 14, y);
          g.lineStyle(4, lighten(wood, 0.35)).lineBetween(l.x - 13, y, l.x + 13, y);
        }
      }
    });
    if (l.solidTop) staticBox(ctx, ctx.oneWays, { x: l.x - 18, y: l.topY, w: 36, h: 10 });
  });
}

/** A thick twisted rope with a knot at the bottom. */
export function drawRope(g: Phaser.GameObjects.Graphics, x: number, top: number, bottom: number, colour: number): void {
  const rope = lighten(colour, 0.42);
  g.lineStyle(9, edge(colour, 0.72)).lineBetween(x, top, x, bottom);
  g.lineStyle(5, rope).lineBetween(x, top, x, bottom);
  g.lineStyle(2, shade(rope));
  for (let y = top + 6; y < bottom - 4; y += 9) g.lineBetween(x - 3, y + 3, x + 3, y - 2);
  g.fillStyle(rope).fillCircle(x, bottom, 6);
  g.lineStyle(2, edge(colour, 0.72)).strokeCircle(x, bottom, 6);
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
      const { accent, stone } = PALETTES[level.theme];
      handle.lineStyle(6, edge(stone, 0.7)).lineBetween(0, 0, 0, -26);
      handle.lineStyle(2, lighten(stone, 0.4)).lineBetween(-1, 0, -1, -25);
      handle.fillStyle(accent).fillCircle(0, -30, 8);
      handle.fillStyle(lighten(accent, 0.55)).fillCircle(-2.5, -32.5, 2.5);
      handle.lineStyle(2, edge(accent)).strokeCircle(0, -30, 8);
      handle.setAngle(-35);
      this.handles.set(lever.id, handle);
      const base = scene.add.graphics().setDepth(9);
      base.fillStyle(PALETTES[level.theme].stone).fillRoundedRect(lever.x - 18, lever.y - 14, 36, 14, 5);
      base.fillStyle(lighten(PALETTES[level.theme].stone, 0.4)).fillRoundedRect(lever.x - 14, lever.y - 12, 28, 3, 1);
      base.lineStyle(STYLE.outline, edge(PALETTES[level.theme].stone, 0.7)).strokeRoundedRect(lever.x - 18, lever.y - 14, 36, 14, 5);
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
    const image = ctx.scene.add
      .image(d.x, d.y + 2, decorTexture(ctx.scene, ctx.level.theme, d.kind))
      .setOrigin(0.5, 1)
      .setScale(d.scale ?? 1)
      .setFlipX(d.flip ?? false)
      // The forest backdrop sits behind all other decor.
      .setDepth(d.kind === 'grove' ? -7 : -6);
    if (d.kind === 'windmill') addSails(ctx, image);
  }
}

/** Turning sails on the hub of a windmill. */
function addSails({ scene }: LevelContext, mill: Phaser.GameObjects.Image): void {
  const { h, hubY, sails } = DECOR_MILL;
  const key = canvasTexture(scene, 'decor-windmill-sails', sails, sails, (c) => paintSails(c, sails));
  const k = mill.scale;
  const image = scene.add.image(mill.x, mill.y - (h - hubY) * k, key).setScale(k).setDepth(mill.depth + 0.1);
  scene.tweens.add({ targets: image, angle: 360, duration: 21_000, repeat: -1 });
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
  board.fillStyle(0x151638, 0.22).fillRoundedRect(x - w / 2 + 3, y - 88 - h / 2, w, h, 8);
  board.fillStyle(0xfff6e6).fillRoundedRect(x - w / 2, y - 92 - h / 2, w, h, 8);
  board.lineStyle(STYLE.outline, shade(wood, 0.3)).strokeRoundedRect(x - w / 2, y - 92 - h / 2, w, h, 8);
}

/** A house with its front cut away, so the player stays visible inside. */
export function buildHouses(ctx: LevelContext): void {
  const H = CONFIG.house;
  const p = PALETTES[ctx.level.theme];
  const snowy = ctx.level.theme === 'ice';
  const desert = ctx.level.theme === 'desert';
  const country = ctx.level.theme === 'countryside';
  // Sandstone walls in the desert, pale plaster between oak boards in the countryside.
  const wallColour = desert ? 0xb0604e : p.wood;
  (ctx.level.houses ?? []).forEach((house, index) => {
    const { x, y, w, h } = house;
    const top = y - h;
    const id = `house-${ctx.level.theme}-${w}x${h}-${index}`;
    const picture = (key: string, ox: number, oy: number, pw: number, ph: number, depth: number, draw: (c: C) => void) => {
      canvasTexture(ctx.scene, `${id}-${key}`, pw, ph, draw);
      ctx.scene.add.image(ox, oy, `${id}-${key}`).setOrigin(0).setDepth(depth);
    };
    const block = (c: C, bx: number, by: number, bw: number, bh: number, colour: number, radius = 3): void => {
      roundRect(c, bx, by, bw, bh, radius);
      c.fillStyle = gradient(c, bx, 0, bx + bw, 0, [[0, lighten(colour, 0.18)], [0.4, colour], [1, shade(colour, 0.3)]]);
      c.fill();
      c.strokeStyle = css(edge(colour, 0.68));
      c.lineWidth = 2;
      c.stroke();
    };

    // The back wall: warm boards, a lit window and a shelf with jars.
    picture('back', x, top, w, h, -5, (c) => {
      const inside = desert ? 0x7a3c50 : country ? 0x80503c : shade(p.wood, 0.34);
      c.fillStyle = gradient(c, 0, 0, 0, h, [[0, shade(inside, 0.35)], [0.45, inside], [1, shade(inside, 0.12)]]);
      c.fillRect(0, 0, w, h);
      c.fillStyle = css(shade(inside, 0.4), 0.7);
      if (desert) {
        // Courses of cut stone, and rugs on the wall.
        for (let py = 20, k = 0; py < h; py += 20, k++) {
          c.fillRect(0, py, w, 1.6);
          for (let px = (k % 2) * 17 + 12; px < w; px += 34) c.fillRect(px, py, 1.6, 20);
        }
        rug(c, w * 0.02 + 8, 34, 24, 58, RUGS[2], RUGS[3], 1);
        rug(c, w * 0.44, 40, 22, 48, RUGS[0], 0xeac4a4, 2);
      } else for (let px = 24; px < w; px += 24) c.fillRect(px, 0, 2, h);
      if (country) {
        // A plaster band with oak braces.
        c.fillStyle = css(0xc09a84, 0.55);
        c.fillRect(0, 22, w, 58);
        c.fillStyle = css(shade(inside, 0.35));
        c.fillRect(0, 19, w, 5);
        c.fillRect(0, 78, w, 5);
        for (const px of [w * 0.13, w * 0.5]) c.fillRect(px, 22, 6, 58);
      }
      const wx = w * 0.22;
      glow(c, wx + 22, 49, 66, p.warm, 0.55);
      roundRect(c, wx, 30, 44, 38, 6);
      c.fillStyle = gradient(c, 0, 30, 0, 68, [[0, 0xfff4d8], [1, p.warm]]);
      c.fill();
      c.strokeStyle = css(edge(p.wood, 0.7));
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = css(edge(p.wood, 0.7));
      c.fillRect(wx + 21, 30, 2, 38);
      c.fillRect(wx, 48, 44, 2);
      block(c, w * 0.56, 56, 66, 7, p.wood, 2);
      [p.accent, p.block, p.foliage].forEach((colour, i) => block(c, w * 0.56 + 8 + i * 20, 40, 12, 16, colour, 4));
      c.strokeStyle = css(edge(p.wood, 0.7));
      c.lineWidth = 3;
      c.strokeRect(1.5, 1.5, w - 3, h - 3);
    });

    // Walls above each doorway are solid. The doorways stay open.
    const wallH = Math.max(0, h - H.doorHeight);
    for (const [side, wx] of [['left', x], ['right', x + w - H.wallWidth]] as const) {
      if (wallH <= 0) continue;
      const wall: Rect = { x: wx, y: top, w: H.wallWidth, h: wallH };
      picture(side, wx - 1, top - 1, H.wallWidth + 2, wallH + 2, 3, (c) => {
        block(c, 1, 1, H.wallWidth, wallH, wallColour);
        c.fillStyle = css(shade(wallColour, 0.4), 0.7);
        for (let py = 16; py < wallH; py += 16) c.fillRect(2, py, H.wallWidth - 2, 2);
      });
      staticBox(ctx, ctx.solids, wall);
    }

    const roof: Rect = { x: x - H.roofOverhang, y: top - H.roofHeight, w: w + H.roofOverhang * 2, h: H.roofHeight };
    picture('chimney', x + w - 58, roof.y - 30, 28, 36, 1, (c) => {
      block(c, 2, 4, 24, 30, p.stone);
      if (snowy) block(c, 1, 1, 26, 8, 0xf2f9ff, 4);
    });
    picture('roof', roof.x - 2, roof.y - 2, roof.w + 4, roof.h + 14, 3, (c) => {
      block(c, 2, 2, roof.w, roof.h, p.accent, 8);
      if (desert) {
        // Striped cloth with a scalloped edge.
        const wide = 22;
        c.save();
        roundRect(c, 3, 3, roof.w - 2, roof.h + 8, 7);
        c.clip();
        for (let px = 2, k = 0; px < roof.w; px += wide, k++) {
          const tone = k % 2 ? 0xe8bc9c : p.accent;
          c.beginPath();
          c.rect(px, 2, wide, roof.h - 4);
          c.arc(px + wide / 2, roof.h - 3, wide / 2, 0, Math.PI);
          c.fillStyle = gradient(c, 0, 2, 0, roof.h + 8, [[0, lighten(tone, 0.2)], [0.5, tone], [1, shade(tone, 0.35)]]);
          c.fill();
        }
        c.restore();
      }
      c.fillStyle = css(shade(p.accent, 0.28));
      if (!desert) for (let px = 14; px < roof.w - 6; px += 20) {
        c.beginPath();
        c.arc(px, roof.h - 4, 6, 0, Math.PI);
        c.fill();
      }
      const cap = snowy ? 0xfafdff : desert ? 0xffe6c4 : lighten(p.accent, 0.4);
      roundRect(c, 2, 2, roof.w, 9, 4);
      c.fillStyle = css(cap);
      c.fill();
      if (!snowy) return;
      for (let px = 12; px < roof.w - 8; px += 23) {
        c.beginPath();
        c.arc(px, 10, 4 + (px % 3), 0, Math.PI);
        c.fill();
      }
    });
    staticBox(ctx, ctx.oneWays, roof);
  });
}

/** Supports under raised stone, the finish flag and the practice sign. */
export function buildScenery(ctx: LevelContext): void {
  const { level, scene } = ctx;
  const p = PALETTES[level.theme];
  for (const stone of level.oneWay.filter((q) => q.style === 'stone')) {
    const top = stone.y + stone.h - 2;
    const h = level.spawn.y - top;
    if (h <= 0) continue;
    // A column of blocks, dark under the slab and lit down its right side.
    const key = canvasTexture(scene, `support-${level.theme}-${h}`, 22, h, (c) => {
      for (let y = 0, row = 0; y < h; y += 18, row++) {
        const tone = shade(p.stone, 0.2 + (row % 3) * 0.05);
        roundRect(c, 1, y, 20, 17, 3);
        c.fillStyle = gradient(c, 1, 0, 21, 0, [[0, shade(tone, 0.5)], [0.6, tone], [1, lighten(tone, 0.4)]]);
        c.fill();
      }
      c.fillStyle = gradient(c, 0, 0, 0, Math.min(h, 60), [[0, 0x0e1038, 0.6], [1, 0x0e1038, 0]]);
      c.fillRect(1, 0, 20, h);
    });
    for (const x of [stone.x + 50, stone.x + stone.w - 30]) scene.add.image(x, top, key).setOrigin(0.5, 0).setDepth(-5);
  }
  if (level.flag) {
    const { x, y } = level.flag;
    bake(ctx, 'flag', { x: x - 10, y: y - 134, w: 74, h: 136 }, -5, (g) => {
      g.lineStyle(7, edge(p.wood, 0.72)).lineBetween(x, y, x, y - 120);
      g.lineStyle(3, lighten(p.wood, 0.3)).lineBetween(x - 1, y - 2, x - 1, y - 119);
      g.fillStyle(lighten(p.wood, 0.3)).fillCircle(x, y - 122, 7);
      g.fillStyle(p.accent).fillTriangle(x + 3, y - 116, x + 58, y - 98, x + 3, y - 80);
      g.fillStyle(shade(p.accent, 0.25)).fillTriangle(x + 3, y - 98, x + 58, y - 98, x + 3, y - 80);
      g.fillStyle(lighten(p.accent, 0.35)).fillTriangle(x + 6, y - 112, x + 30, y - 104, x + 6, y - 102);
      g.lineStyle(STYLE.outline, edge(p.accent)).strokeTriangle(x + 3, y - 116, x + 58, y - 98, x + 3, y - 80);
    });
  }
  if (level.kind === 'practice') {
    // The yard's name, on a signboard standing behind everything you can touch.
    const x = level.spawn.x + 40;
    const top = 200;
    const words = scene.add
      .text(x, top + 8, level.name, { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#4a2f22' })
      .setDepth(-4);
    const board = scene.add.graphics().setDepth(-4.1);
    const width = words.width + 36;
    for (const post of [x - 2, x + words.width - 8]) {
      board.fillStyle(edge(p.wood, 0.45)).fillRect(post, top + 40, 10, level.spawn.y - top - 40);
      board.fillStyle(p.wood).fillRect(post + 2, top + 40, 4, level.spawn.y - top - 40);
    }
    board.fillStyle(edge(p.wood, 0.55), 0.35).fillRoundedRect(x - 14, top + 5, width, 52, 14);
    board.fillStyle(0xfff0d2).fillRoundedRect(x - 18, top, width, 52, 14);
    board.lineStyle(4, edge(p.wood, 0.35)).strokeRoundedRect(x - 18, top, width, 52, 14);
  }
}
