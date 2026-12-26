/**
 * The Scary world's dark. One small picture of the dark is laid over the level, with a soft hole in it
 * for every light; it is painted a quarter of the view's size and stretched, so it costs little. The HUD
 * is another scene on top, so it is never dimmed. Only levels with `dark` data have one of these.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LanternData } from '../../levels/types';
import { PORTAL_SIZE } from '../art/portalArt';
import { handLanternTexture, LIGHT_SIZE, lanternTexture, lightTexture } from '../art/scaryFx';
import { STYLE } from '../art/style';
import { audio } from '../audio';
import type { LevelScene } from '../scenes/LevelScene';
import { session } from '../session';
import { EVENTS, type HintId } from '../shared';
import { edgePoints, lanternLight, readableReach, type Light } from './darkPlan';
import { reducedMotion } from './falling';

/** Everything in the level is under this; the alert, the fly-over's frame and the HUD are over it. */
export const DARK_DEPTH = 30;

/** A switch for the development hooks, to compare a level with and without the dark. */
export const darkTuning = { enabled: true };

/** TODO(phase 7): every light flicker and ghost wobble goes through here, so reduced motion can still them. */
export function calm(amount: number): number {
  return reducedMotion() ? 0 : amount;
}

export type LightKind =
  | 'hero' | 'fixed' | 'lantern' | 'unlit' | 'coin' | 'stash' | 'door' | 'sign' | 'flag' | 'portal' | 'secret'
  | 'hazard' | 'edge' | 'trap' | 'helper' | 'piece' | 'ghost' | 'racer' | 'view';

interface Spot extends Light {
  kind: LightKind;
  strength: number;
}

interface Lantern {
  data: LanternData;
  lit: boolean;
  litMs: number;
  post: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
}

export class Dark {
  private layer: Phaser.GameObjects.RenderTexture;
  /** Reused pictures of a light, stamped into the layer to make holes. */
  private stamps: Phaser.GameObjects.Image[] = [];
  private coinHalos: Phaser.GameObjects.Image[] = [];
  private racerLanterns: Phaser.GameObjects.Image[] = [];
  private readonly lanterns: Lantern[];
  private readonly still: Spot[];
  private spots: Spot[] = [];
  private readonly hero = { x: 0, y: 0, radius: CONFIG.dark.heroRadius as number, placed: false };
  private readonly full: number;
  private darkness: number;
  private clockMs = 0;
  /** No hint until the level's name has gone: the HUD starts afresh in the first frame of a level. */
  private hintWaitMs: number = CONFIG.hud.bannerMs;
  private readonly hinted = new Set<HintId>();

  constructor(private scene: LevelScene) {
    const D = CONFIG.dark;
    const { level } = scene;
    this.full = level.dark!.darkness ?? D.darkness;
    this.darkness = scene.peek ? D.peekDarkness : this.full;
    lightTexture(scene);
    this.layer = this.newLayer();

    this.lanterns = (level.dark!.lanterns ?? []).map((data) => {
      const lit = data.lit !== false;
      const post = scene.add.image(data.x, data.y + 2, lanternTexture(scene, lit)).setOrigin(0.5, 1).setDepth(6);
      const at = lanternLight(data);
      const halo = this.halo(at.x, at.y, at.radius * 1.3, STYLE.lamplight, lit ? D.glowAlpha : 0);
      return { data, lit, litMs: lit ? D.lanternGrowMs : 0, post, halo };
    });
    this.still = this.stillLights();
    // Warm light over the fixed lights, the stash and the doors.
    for (const l of level.dark!.lights ?? []) {
      const warmth = l.warmth ?? D.warmth;
      if (warmth > 0) this.halo(l.x, l.y, (l.radius ?? D.lightRadius) * 1.4, STYLE.lamplight, D.glowAlpha * warmth);
    }
  }

  /** The size of the dark's picture: the view, a few times smaller. */
  private size(): { w: number; h: number } {
    const cam = this.scene.cameras.main;
    const k = CONFIG.dark.resolution;
    return { w: Math.ceil(cam.width / k), h: Math.ceil(cam.height / k) };
  }

  private newLayer(): Phaser.GameObjects.RenderTexture {
    const { w, h } = this.size();
    return this.scene.add
      .renderTexture(0, 0, w, h)
      .setName('dark')
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DARK_DEPTH)
      .setScale(CONFIG.dark.resolution);
  }

  private halo(x: number, y: number, size: number, colour: number, alpha: number): Phaser.GameObjects.Image {
    return this.scene.add
      .image(x, y, 'soft-glow')
      .setDisplaySize(size, size)
      .setTint(colour)
      .setAlpha(alpha)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DARK_DEPTH + 0.1);
  }

  /** Lights that never move: what a child must be able to see. */
  private stillLights(): Spot[] {
    const D = CONFIG.dark;
    const { level } = this.scene;
    const out: Spot[] = [];
    const add = (kind: LightKind, x: number, y: number, radius: number, strength = 1): void => {
      out.push({ kind, x, y, radius, strength });
    };
    for (const l of level.dark!.lights ?? []) add('fixed', l.x, l.y, l.radius ?? D.lightRadius);
    for (const h of level.hazards) {
      const count = Math.max(1, Math.ceil(h.w / D.hazardRadius));
      for (let i = 0; i < count; i++) add('hazard', h.x + ((i + 0.5) * h.w) / count, h.y + h.h / 2, D.hazardRadius);
    }
    for (const p of edgePoints(level)) add('edge', p.x, p.y + 6, D.edgeRadius, 0.9);
    for (const h of level.houses ?? []) {
      for (const x of [h.x, h.x + h.w]) add('door', x, h.y - 36, D.doorRadius, 0.9);
    }
    for (const d of level.decor ?? []) {
      if (d.kind === 'sign') add('sign', d.x, d.y - (d.text ? 76 : 30), D.signRadius, 0.95);
    }
    if (level.flag) add('flag', level.flag.x + 16, level.flag.y - 80, D.signRadius);
    for (const lever of level.levers) add('piece', lever.x, lever.y - 24, D.pieceRadius, 0.9);
    for (const l of [...level.ladders, ...(level.ropes ?? [])]) add('piece', l.x, l.topY - 10, D.pieceRadius, 0.8);
    for (const c of level.crumbling ?? []) add('piece', c.x + c.w / 2, c.y + 6, Math.max(D.pieceRadius, c.w * 0.7), 0.85);
    return out;
  }

  /** The lanterns burning now: ghosts stay faded in these. */
  litLanterns(): Light[] {
    return this.lanterns.filter((l) => l.lit).map((l) => lanternLight(l.data));
  }

  /** True when the hero's middle is in a lit lantern's light: nothing can bump them there. */
  sheltered(x: number, y: number): boolean {
    return this.litLanterns().some((l) => Math.hypot(x - l.x, y - l.y) <= l.radius);
  }

  /** Walking past lights a lantern, and it stays lit. */
  private lightLanterns(): void {
    const D = CONFIG.dark;
    const c = this.scene.controller;
    for (const l of this.lanterns) {
      if (l.lit || Math.abs(c.x - l.data.x) > D.lanternReachX || Math.abs(c.feetY - l.data.y) > D.lanternReachY) continue;
      l.lit = true;
      l.litMs = 0;
      l.post.setTexture(lanternTexture(this.scene, true));
      this.scene.tweens.add({ targets: l.post, scaleY: 1.12, scaleX: 0.92, yoyo: true, duration: 140 });
      audio.sfx('lantern');
    }
  }

  /** One hint at a time, with a pause between them, so none is cut short. */
  private hints(): void {
    if (this.hintWaitMs > 0) return;
    const D = CONFIG.dark;
    const c = this.scene.controller;
    const near = (x: number, reach: number): boolean => Math.abs(c.x - x) < reach;
    const wanted: [HintId, boolean][] = [
      ['dark', true],
      ['ghost', this.scene.ghosts.states.some((g) => near(g.x, CONFIG.ghosts.hintNearPx) && g.phase !== 'held')],
      // The one beside the start does not count: the first meeting is further along.
      ['lantern', !!this.scene.level.ghosts?.length && this.lanterns.some((l) => near(l.data.x, D.hintNearPx) && Math.abs(l.data.x - this.scene.level.spawn.x) > D.hintNearPx)],
    ];
    const next = wanted.find(([id, when]) => when && !this.hinted.has(id));
    if (!next) return;
    this.hinted.add(next[0]);
    this.hintWaitMs = D.hintGapMs;
    this.scene.game.events.emit(EVENTS.hint, next[0]);
  }

  /**
   * Once a frame, after the camera has moved. `live` is true while the player can act: only then are
   * lanterns lit and hints given.
   */
  update(ms: number, live: boolean): void {
    this.clockMs += ms;
    if (live) {
      this.hintWaitMs -= ms;
      this.lightLanterns();
      this.hints();
    }
    this.moveHero(ms);
    this.easeDarkness(ms);
    this.spots = this.gather(ms);
    this.paint();
  }

  private moveHero(ms: number): void {
    const D = CONFIG.dark;
    const c = this.scene.controller;
    const x = c.x + c.facing * D.leadPx;
    const y = c.feetY - CONFIG.player.height / 2;
    const h = this.hero;
    const wide = session.hasPowerUp('bigLantern') ? CONFIG.powerUps.bigLanternLight : 1;
    const radius = D.heroRadius * wide;
    const seconds = ms / 1000;
    h.radius += (radius - h.radius) * Math.min(1, seconds * D.radiusPerSecond);
    if (!h.placed || Math.hypot(x - h.x, y - h.y) > D.snapPx) {
      h.x = x;
      h.y = y;
      h.radius = radius;
      h.placed = true;
      return;
    }
    const k = 1 - Math.exp(-D.followPerSecond * seconds);
    h.x += (x - h.x) * k;
    h.y += (y - h.y) * k;
  }

  private easeDarkness(ms: number): void {
    const target = this.scene.peek ? CONFIG.dark.peekDarkness : this.full;
    const step = (CONFIG.dark.fadePerSecond * ms) / 1000;
    this.darkness += Phaser.Math.Clamp(target - this.darkness, -step, step);
  }

  /** Every light there is now. */
  private gather(ms: number): Spot[] {
    const D = CONFIG.dark;
    const scene = this.scene;
    const level = scene.level;
    const cam = scene.cameras.main;
    const out: Spot[] = [];
    const add = (kind: LightKind, x: number, y: number, radius: number, strength = 1): void => {
      out.push({ kind, x, y, radius, strength });
    };
    add('hero', this.hero.x, this.hero.y, this.hero.radius);
    if (scene.peek) add('view', cam.scrollX + cam.width / 2, cam.scrollY + cam.height / 2, D.peekRadius, 0.9);
    out.push(...this.still);

    this.lanterns.forEach((l, i) => {
      const at = lanternLight(l.data);
      if (!l.lit) {
        add('unlit', at.x, at.y, D.unlitRadius, 0.75);
        return;
      }
      l.litMs = Math.min(D.lanternGrowMs, l.litMs + ms);
      const grown = Phaser.Math.Easing.Back.Out(l.litMs / D.lanternGrowMs);
      const flicker = Math.sin(this.clockMs / 190 + i * 2) + Math.sin(this.clockMs / 77 + i) * 0.5;
      add('lantern', at.x, at.y, Math.max(1, at.radius * grown + calm(flicker * D.flickerPx)));
      l.halo.setAlpha(D.glowAlpha * Math.min(1, l.litMs / D.lanternGrowMs) + calm(flicker * D.flickerAlpha));
    });

    this.coinLights(add);
    const stash = level.stash;
    if (stash) add('stash', stash.x, stash.y - 24, D.stashRadius, session.state.progress.stashTaken ? 0.7 : 1);
    const gate = scene.portal.at;
    if (gate) {
      const awake = scene.portal.mood === 'awake';
      const middle = gate.y - PORTAL_SIZE.centre;
      add('portal', gate.x, middle - 16, D.portalRadius, awake ? 0.85 : 0.6);
      // Its clue: the motes that float up from it.
      if (awake) add('portal', gate.x, middle - CONFIG.portal.moteRisePx * 0.8, D.secretRadius, 0.8);
    }
    this.secretLights(add);

    for (const t of scene.traps.states) {
      const data = level.traps!.find((d) => d.id === t.id)!;
      const awake = t.phase !== 'idle';
      const radius = awake ? D.trapWarnRadius : D.trapRadius;
      if (data.kind === 'icicle') {
        add('trap', t.x, t.y - 4, radius);
        add('trap', t.x, (data.floorY ?? t.y) - 24, radius, awake ? 1 : 0.8);
      } else add('trap', t.x, t.y - 30, radius);
    }
    for (const h of scene.helpers.states) add('helper', h.x, h.y - 18, D.helperRadius);
    for (const m of scene.movers.states) add('piece', m.x + m.w / 2, m.y + 6, Math.max(D.pieceRadius, m.w * 0.7), 0.9);
    for (const g of scene.ghosts.glows) add('ghost', g.x, g.y, CONFIG.ghosts.lightRadius, g.strength);
    this.racerLights(add);
    return out;
  }

  /** Coins glow a little, so a trail of them leads the way. */
  private coinLights(add: (kind: LightKind, x: number, y: number, radius: number, strength?: number) => void): void {
    const D = CONFIG.dark;
    const cam = this.scene.cameras.main;
    let used = 0;
    for (const coin of this.scene.coins.places) {
      const x = coin.x - cam.scrollX;
      const y = coin.y - cam.scrollY;
      if (x < -D.coinRadius || x > cam.width + D.coinRadius || y < -D.coinRadius || y > cam.height + D.coinRadius) continue;
      add('coin', coin.x, coin.y, D.coinRadius, 0.95);
      const halo = (this.coinHalos[used] ??= this.halo(0, 0, D.coinRadius * 1.6, STYLE.coinLight, D.coinGlowAlpha));
      halo.setPosition(coin.x, coin.y).setVisible(true);
      used += 1;
    }
    for (let i = used; i < this.coinHalos.length; i++) this.coinHalos[i].setVisible(false);
  }

  /** A small light on each secret's trigger, and on all of its game while it is played. */
  private secretLights(add: (kind: LightKind, x: number, y: number, radius: number, strength?: number) => void): void {
    const D = CONFIG.dark;
    for (const s of this.scene.secrets.states) {
      const data = this.scene.level.secrets!.find((d) => d.id === s.id)!;
      add('secret', s.x, s.y - 26, D.secretRadius, 0.9);
      add('secret', s.twinkleAt.x, s.twinkleAt.y, D.secretRadius * 0.6, 0.8);
      if (data.kind === 'chime') {
        for (const c of data.chimes) add('secret', c.x, c.y, D.secretRadius, s.playing ? 1 : 0.7);
      } else if (s.playing && data.kind === 'trail') {
        for (const p of data.path) add('secret', p.x, p.y, D.secretRadius);
      } else if (s.playing && data.kind === 'catch') {
        const { x, w, floorY } = data.area;
        for (let px = x; px <= x + w; px += D.secretRadius) {
          for (let up = 30; up <= CONFIG.secrets.catchDropHeight; up += D.secretRadius) add('secret', px, floorY - up, D.secretRadius);
        }
      }
    }
  }

  /** In a race up a dark building, the thief and the rivals each carry a lantern. */
  private racerLights(add: (kind: LightKind, x: number, y: number, radius: number, strength?: number) => void): void {
    const race = this.scene.race;
    if (!race) return;
    race.state.racers.forEach((r, i) => {
      const x = r.x + 17;
      const y = r.y - 22;
      const image = (this.racerLanterns[i] ??= this.scene.add.image(x, y, handLanternTexture(this.scene)).setDepth(14.5));
      image.setPosition(x, y);
      add('racer', x, y, CONFIG.dark.racerRadius);
    });
  }

  /** The dark, with a hole for each light that is in view. */
  private paint(): void {
    const D = CONFIG.dark;
    const cam = this.scene.cameras.main;
    const on = darkTuning.enabled;
    this.layer.setVisible(on);
    if (!on) return;
    if (this.layer.width !== this.size().w || this.layer.height !== this.size().h) {
      this.layer.destroy(); // the window changed shape: a resized picture does not fill properly
      this.layer = this.newLayer();
    }

    const holes: Phaser.GameObjects.Image[] = [];
    for (const s of this.spots) {
      const x = s.x - cam.scrollX;
      const y = s.y - cam.scrollY;
      if (x + s.radius < 0 || x - s.radius > cam.width || y + s.radius < 0 || y - s.radius > cam.height) continue;
      const stamp = (this.stamps[holes.length] ??= this.scene.make.image({ key: lightTexture(this.scene) }, false));
      stamp
        .setPosition(x / D.resolution, y / D.resolution)
        .setScale((s.radius * 2) / D.resolution / LIGHT_SIZE)
        .setAlpha(s.strength);
      holes.push(stamp);
    }

    this.layer.clear();
    this.layer.fill(D.colour, this.darkness);
    const texture = this.layer.texture as Phaser.Textures.DynamicTexture;
    if (texture.renderTarget) {
      texture.beginDraw();
      texture.batchDraw(holes);
      texture.endDraw(true);
    } else this.layer.erase(holes); // the plain canvas renderer
  }

  /** For the development test hooks. */
  get state() {
    return {
      on: darkTuning.enabled,
      darkness: this.darkness,
      readable: readableReach(this.hero.radius, this.full),
      hero: { x: this.hero.x, y: this.hero.y, radius: this.hero.radius },
      lights: this.spots.map(({ kind, x, y, radius, strength }) => ({ kind, x, y, radius, strength })),
      lanterns: this.lanterns.map((l) => ({ id: l.data.id, lit: l.lit, ...lanternLight(l.data) })),
    };
  }
}
