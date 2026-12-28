/** Builds the still parts of a level: ground, ladders, ropes, hazards, levers, decor, houses. */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { BridgeData, LevelData, Platform, Rect } from '../../levels/types';
import { canvasTexture, css, glow, gradient, roundRect, type C } from '../art/canvas';
import { paintSails } from '../art/countryScenery';
import { DIM, TOY, toyBlock } from '../art/cubeScenery';
import { DECOR_FALL } from '../art/decorSkyCube';
import { DECOR_MILL } from '../art/decorWorlds';
import { rug, RUGS } from '../art/desertScenery';
import { faded, standHere } from '../art/tiers';
import { addPlatformImages, decorPicture, spikesTexture } from '../art/levelArt';
import { isOwn, paintThiefBack, paintThiefRoof, propTexture, THIEF_HOUSE } from '../art/sceneRungSpooky';
import { paintKeel } from '../art/skyScenery';
import { addSnowman } from './snowman';
import { isManor } from '../art/manorKit';
import { paintManorChimney, paintManorHouseBack, paintManorHouseRoof, paintManorHouseWall } from '../art/sceneManor';
import { moveManorDecor } from './manorMotion';
import { edge, lighten, PALETTES, shade, STYLE } from '../art/style';
import type { Climbable } from '../player/PlayerController';
import { FONT } from '../shared';
import { staticBox, type LevelContext } from './context';
import { ambientTween } from './stillness';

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
  if (ctx.level.theme === 'sky' && !ctx.level.race) hangKeels(ctx);
  if (ctx.level.theme === 'rung') propUp(ctx);
}

/** Ledges of the Ladder world stand on quiet timber posts, or on knee braces where the drop is long or there is a wall. */
function propUp({ scene, level }: LevelContext): void {
  const every = [...level.platforms, ...level.oneWay];
  for (const p of every) {
    const foot = p.y + p.h;
    if (foot >= level.height - 20) continue;
    for (const [side, x] of [[-1, p.x + 16], [1, p.x + p.w - 16]] as const) {
      const below = every.filter((q) => q !== p && q.x < x && q.x + q.w > x && q.y >= foot - 1).map((q) => q.y);
      const room = Math.min(Infinity, ...below) - foot;
      if (room < 14) continue;
      const post = !level.race && room <= CONFIG.newWorlds.rungPostMax;
      const image = scene.add.image(x, foot - 2, propTexture(scene, post ? 'post' : 'knee')).setOrigin(0.5, 0).setDepth(-5.6);
      if (post) image.setDisplaySize(9, room + 4);
      else image.setOrigin(0.15, 0).setFlipX(side > 0).setX(side < 0 ? x : x - 28);
    }
  }
}

/** Islands of the Falling world: rock and roots hang under every ground or stone platform with open air below it. */
function hangKeels({ scene, level }: LevelContext): void {
  const every = [...level.platforms, ...level.oneWay];
  for (const p of every) {
    if (p.style !== 'ground' && p.style !== 'stone') continue;
    const foot = p.y + p.h;
    const below = every.filter((q) => q !== p && q.x < p.x + p.w && q.x + q.w > p.x && q.y + q.h > foot + 1).map((q) => q.y);
    const room = Math.min(level.height + 200, ...below) - foot;
    if (foot >= level.height - 20 || room < 90) continue;
    const lobes = Math.max(1, Math.round(p.w / 300));
    // The lobes overlap a little and end just inside both edges of the platform.
    const wide = (p.w - 10) / (lobes - (lobes - 1) * 0.12);
    for (let i = 0; i < lobes; i++) {
      const kind = (i + Math.round(p.x)) % 3;
      const key = canvasTexture(scene, `sky-keel-${kind}`, 300, 170, (c) => paintKeel(c, 300, 170, kind * 7 + 2));
      scene.add.image(p.x + 5 + (0.5 + i * 0.88) * wide, foot - 3, key).setOrigin(0.5, 0).setDepth(-5)
        .setDisplaySize(wide, Math.min(170, room * 0.6, 26 + p.w * 0.34)).setFlipX(i % 2 === 1);
    }
  }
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
    // Keyed by place and size: two levels of one kind and theme must not share a ladder's picture.
    bake(ctx, `climb-${i}-${l.x}-${l.topY}-${l.bottomY}`, area, 5, (g) => {
      if (l.rope) {
        drawRope(g, l.x, l.topY - 60, l.bottomY - 6, wood);
        // A wooden beam and post knob for the rope to hang from.
        g.fillStyle(wood).fillRoundedRect(l.x - 24, l.topY - 72, 48, 14, 6);
        g.lineStyle(STYLE.outline, edge(wood)).strokeRoundedRect(l.x - 24, l.topY - 72, 48, 14, 6);
        g.fillStyle(lighten(wood, 0.4)).fillRoundedRect(l.x - 20, l.topY - 70, 40, 3, 1);
      } else {
        const top = l.topY - 26; // rails stick up past the landing
        // The white rim of things to use, then the rails in their dark line.
        for (const dx of [-14, 14]) g.lineStyle(11.5, STYLE.white).lineBetween(l.x + dx, top - 1.5, l.x + dx, l.bottomY);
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
  g.lineStyle(12, STYLE.white).lineBetween(x, top, x, bottom); // the white rim of things to use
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
      handle.lineStyle(9.5, STYLE.white).lineBetween(0, 0, 0, -26).fillStyle(STYLE.white).fillCircle(0, -30, 11);
      handle.lineStyle(6, edge(stone, 0.7)).lineBetween(0, 0, 0, -26);
      handle.lineStyle(2, lighten(stone, 0.4)).lineBetween(-1, 0, -1, -25);
      handle.fillStyle(accent).fillCircle(0, -30, 8);
      handle.fillStyle(lighten(accent, 0.55)).fillCircle(-2.5, -32.5, 2.5);
      handle.lineStyle(2, edge(accent)).strokeCircle(0, -30, 8);
      handle.setAngle(-35);
      this.handles.set(lever.id, handle);
      const base = scene.add.graphics().setDepth(9);
      base.lineStyle(6.5, STYLE.white).strokeRoundedRect(lever.x - 18, lever.y - 14, 36, 14, 5);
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
      .image(d.x, d.y + 2, decorPicture(ctx.scene, ctx.level.theme, d.kind))
      .setOrigin(0.5, 1)
      .setScale(d.scale ?? 1)
      .setFlipX(d.flip ?? false)
      // The forest backdrop sits behind all other decor.
      // The portal's back half stands inside the nook, so the nook goes behind it.
      .setDepth(d.kind === 'grove' ? -7 : d.kind === 'dreamNook' ? -6.9 : -6);
    moveManorDecor(ctx.scene, image, d.kind, ctx.level.theme);
    if (d.kind === 'windmill') addSails(ctx, image);
    if (d.kind === 'waterfall') addWater(ctx, image);
    if (d.kind === 'balloon' || d.kind === 'skyKite') sway(ctx, image, d.kind);
  }
}

/** Turning sails on the hub of a windmill. */
function addSails({ scene }: LevelContext, mill: Phaser.GameObjects.Image): void {
  const { h, hubY, sails } = DECOR_MILL;
  const key = canvasTexture(scene, 'decor-windmill-sails', sails, sails, (c) => paintSails(c, sails));
  const k = mill.scale;
  const image = scene.add.image(mill.x, mill.y - (h - hubY) * k, faded(scene, key, 'soft', 'countryside')).setScale(k).setDepth(mill.depth + 0.1);
  ambientTween(scene, { targets: image, angle: 360, duration: 21_000, repeat: -1 }, () => void image.setAngle(0));
}

/** Balloons rise and sink a little on their rope, and kites lean with the wind. */
function sway({ scene }: LevelContext, image: Phaser.GameObjects.Image, kind: 'balloon' | 'skyKite'): void {
  const { balloonBobPx, kiteSwayDeg } = CONFIG.themes;
  const [{ y }, slow] = [image, (image.x % 700) + 2400];
  if (kind === 'balloon') ambientTween(scene, { targets: image, y: y + balloonBobPx, duration: slow, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }, () => void image.setY(y));
  else ambientTween(scene, { targets: image, angle: { from: -kiteSwayDeg, to: kiteSwayDeg }, duration: slow, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }, () => void image.setAngle(0));
}

/** Moving streaks over a waterfall. One small picture slides down for ever. */
function addWater({ scene }: LevelContext, fall: Phaser.GameObjects.Image): void {
  const { h, top, wide, reach } = DECOR_FALL;
  const tall = 128;
  const key = canvasTexture(scene, 'sky-water', wide, tall, (c) => {
    c.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const x = 5 + ((i * 17) % (wide - 10));
      const y = (i * 47) % tall;
      c.strokeStyle = css(i % 4 ? 0xffffff : 0x5fa8dc, i % 4 ? 0.7 : 0.5);
      c.lineWidth = 1.2 + (i % 3) * 0.7;
      c.beginPath();
      for (const dy of [0, -tall]) {
        c.moveTo(x, y + dy);
        c.lineTo(x, y + dy + 16 + (i % 5) * 7);
      }
      c.stroke();
    }
  });
  const k = fall.scale;
  const water = scene.add.tileSprite(fall.x, fall.y - (h - top) * k, wide * 0.86, reach, key).setOrigin(0.5, 0).setScale(k).setDepth(fall.depth + 0.1);
  water.setAlpha(0.8, 0.8, 0, 0);
  const flow = { targets: water, tilePositionY: { from: 0, to: -tall }, duration: (tall / CONFIG.themes.waterPxPerSecond) * 1000, repeat: -1 };
  ambientTween(scene, flow, () => void (water.tilePositionY = 0));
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
  (ctx.boards ??= []).push({ x: x - w / 2, y: y - 92 - h / 2, w: w + 3, h: h + 4 }); // with its shadow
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
  const sky = ctx.level.theme === 'sky';
  const cube = ctx.level.theme === 'cube';
  // Sandstone walls in the desert, pale plaster between oak boards in the countryside, violet stone in the sky.
  const wallColour = desert ? 0xb0604e : sky ? 0xa890c0 : isOwn(ctx.level.theme) ? THIEF_HOUSE[ctx.level.theme].wall : p.wood;
  (ctx.level.houses ?? []).forEach((house, index) => {
    const { x, y, w, h } = house;
    const top = y - h;
    // In the Mansion only the house with the stash is the thief's; the others are the small houses of each floor.
    const manor = isManor(ctx.level.theme) ? ctx.level.theme : null;
    const { stash } = ctx.level;
    const thiefs = !!stash && stash.x >= x && stash.x <= x + w && Math.abs(stash.y - y) < h;
    const id = `house-${ctx.level.theme}-${w}x${h}-${index}${manor && thiefs ? '-thief' : ''}`;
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
      if (manor) return paintManorHouseBack(c, manor, thiefs, w, h);
      const inside = desert ? 0x7a3c50 : country ? 0x80503c : sky ? 0x6e4c7c : isOwn(ctx.level.theme) ? THIEF_HOUSE[ctx.level.theme].inside : shade(p.wood, 0.34);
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
      if (cube) {
        // Rows of painted blocks in the lamplight, darker towards the floor.
        const s = w / Math.round(w / 30);
        for (let py = h - s, k = 0; py > -s; py -= s, k++) {
          for (let px = 0, i = 0; px < w - 1; px += s, i++) toyBlock(c, px + 0.5, py, s - 1, s - 1, [0x7a4c6c, 0x6c4a78, 0x84546a][(i + k * 2) % 3], { back: 0, bevel: 0.5, mark: (i * 3 + k * 5) % 13 === 6 ? 'moon' : undefined });
        }
      }
      if (sky) {
        // A sail cloth hung along the wall, and a coil of rope.
        for (let i = 0; i < 6; i++) {
          c.fillStyle = css(i % 2 ? 0xd8b8c8 : p.accent, 0.55);
          c.beginPath();
          c.rect(w * 0.42 + i * 5 - 4, 26, 5, 62);
          c.fill();
        }
        c.strokeStyle = css(0xd0a894, 0.9);
        c.lineWidth = 3;
        for (const r of [6, 10, 14]) {
          c.beginPath();
          c.ellipse(w * 0.1 + 4, 62, r * 0.8, r, 0, 0, Math.PI * 2);
          c.stroke();
        }
      }
      if (isOwn(ctx.level.theme)) paintThiefBack(c, ctx.level.theme, w);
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
        if (manor) return paintManorHouseWall(c, manor, thiefs, H.wallWidth, wallH);
        if (cube) {
          const n = Math.max(1, Math.round(wallH / H.wallWidth));
          for (let k = 0; k < n; k++) toyBlock(c, 1, 1 + (k * wallH) / n, H.wallWidth, wallH / n, k % 2 ? TOY.cream : TOY.wood, { back: 0 });
          return;
        }
        block(c, 1, 1, H.wallWidth, wallH, wallColour);
        c.fillStyle = css(shade(wallColour, 0.4), 0.7);
        for (let py = 16; py < wallH; py += 16) c.fillRect(2, py, H.wallWidth - 2, 2);
      });
      staticBox(ctx, ctx.solids, wall);
    }

    const roof: Rect = { x: x - H.roofOverhang, y: top - H.roofHeight, w: w + H.roofOverhang * 2, h: H.roofHeight };
    picture('chimney', x + w - 58, roof.y - 30, 28, 36, 1, (c) => {
      if (manor) return paintManorChimney(c, manor, thiefs);
      if (cube) {
        toyBlock(c, 4, 12, 21, 22, TOY.lilac, { back: 0 });
        toyBlock(c, 2, 2, 25, 12, TOY.cream, { back: 0 });
        return;
      }
      block(c, 2, 4, 24, 30, p.stone);
      if (snowy) block(c, 1, 1, 26, 8, 0xf2f9ff, 4);
    });
    const paintRoof = (c: C): void => {
      if (cube) {
        // One row of roof blocks with a felt fringe, plum and blue in turn: only the thief's house has these.
        const n = Math.round(roof.w / 34);
        const s = roof.w / n;
        for (let i = 0; i < n; i++) toyBlock(c, 2 + i * s, 2, s, roof.h, i % 2 ? 0x5468c0 : TOY.plum, { back: 0, mark: i % 2 ? undefined : 'moon' });
        for (let i = 0; i < n * 2; i++) toyBlock(c, 3 + (i * s) / 2, roof.h - 2, s / 2 - 2, 10, i % 2 ? TOY.cream : TOY.rose, { back: 0, felt: true });
        roundRect(c, 2, 2, roof.w, 6, 3);
        c.fillStyle = css(0xfff4e8);
        c.fill();
        return;
      }
      if (manor) return paintManorHouseRoof(c, manor, thiefs, roof.w, roof.h);
      if (isOwn(ctx.level.theme)) return paintThiefRoof(c, ctx.level.theme, roof.w, roof.h);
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
    };
    picture('roof', roof.x - 2, roof.y - 2, roof.w + 4, roof.h + 14, 3, (c) => {
      paintRoof(c);
      c.setTransform(1, 0, 0, 1, 0, 0);
      standHere(c, ctx.level.theme, 2, roof.w + 4, true, true, { h: roof.h });
    });
    staticBox(ctx, ctx.oneWays, roof);
  });
}

/** Supports under raised stone, the finish flag and the practice sign. */
export function buildScenery(ctx: LevelContext): void {
  const { level, scene } = ctx;
  const p = PALETTES[level.theme];
  // Stone shelves in the Falling world float: see hangKeels. The Ladder world has its own timber: see propUp.
  for (const stone of level.theme === 'sky' || level.theme === 'rung' ? [] : level.oneWay.filter((q) => q.style === 'stone')) {
    const top = stone.y + stone.h - 2;
    const h = level.spawn.y - top;
    if (h <= 0) continue;
    // A column of blocks, dark under the slab and lit down its right side.
    const key = canvasTexture(scene, `support-${level.theme}-${h}`, 22, h, (c) => {
      if (level.theme === 'cube') {
        const n = Math.max(1, Math.round(h / 21));
        for (let k = 0; k < n; k++) toyBlock(c, 0.5, (k * h) / n, 21, h / n, shade(k % 2 ? TOY.lilac : TOY.blue, 0.22), { back: 0, bevel: 0.8 });
        c.fillStyle = gradient(c, 0, 0, 0, 40, [[0, DIM, 0.6], [1, DIM, 0]]);
        c.fillRect(0, 0, 22, Math.min(h, 40));
        return;
      }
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
