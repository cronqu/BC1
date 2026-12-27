/**
 * The time travel portal of a world level. It stands behind the scenery at the saved hiding spot,
 * gives itself away with drifting motes and a soft hum, and opens the panel drawn by the HUD.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { isPortalAsleep, portalChoices } from '../../rules';
import { PORTAL_COLOURS, PORTAL_SIZE, ensurePortalTextures, type PortalKeys } from '../art/portalArt';
import { audio } from '../audio';
import { SCENE } from '../flow';
import type { HudScene } from '../scenes/HudScene';
import { session } from '../session';
import { EVENTS, FONT } from '../shared';
import type { LevelContext } from './context';

export type PortalMood = 'awake' | 'asleep' | 'used';

interface Gate {
  box: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Image;
  pool: Phaser.GameObjects.Image;
  swirl: Phaser.GameObjects.Image;
  shut: Phaser.GameObjects.Image;
}

interface Mote {
  image: Phaser.GameObjects.Image;
  age: number; // negative while waiting to appear
  x: number;
  phase: number;
}

const P = CONFIG.portal;

export class Portal {
  readonly at: { x: number; y: number } | null;
  private keys!: PortalKeys;
  private back!: Gate;
  private front!: Gate;
  private glowImage!: Phaser.GameObjects.Image;
  private zzz!: Phaser.GameObjects.Text;
  private motes: Mote[] = [];
  private puffMs = 0;
  private humMs = 0;
  private time = 0;
  /** How loud the last hum was, 0 to 1, for the development test hooks. */
  hum = 0;

  constructor(private ctx: LevelContext) {
    const { level, scene } = ctx;
    const spot = session.state.progress.portal.spot;
    // The Mansion hides its one portal in a single level, whatever spot the world picked.
    this.at = level.kind === 'world' && spot !== null ? (level.portalSpots?.[level.mansion ? 0 : spot] ?? null) : null;
    if (!this.at) return;
    const { x, y } = this.at;
    this.keys = ensurePortalTextures(scene);
    this.glowImage = scene.add.image(x, y - PORTAL_SIZE.centre, 'soft-glow').setDisplaySize(150, 150).setTint(PORTAL_COLOURS.violet).setDepth(-6.6);
    // One copy behind the scenery, and one in front that shows itself as the player comes close.
    this.back = this.gate(-6.5);
    this.front = this.gate(P.frontDepth);
    this.front.box.setAlpha(0);
    this.zzz = scene.add
      .text(x + 24, y - PORTAL_SIZE.h, 'z z z', { fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#d9ccff', stroke: '#2a1760', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(17);
    for (let i = 0; i < P.moteMax; i++) {
      const image = scene.add.image(x, y, this.keys.motes[i % 2]).setDepth(16).setVisible(false);
      this.motes.push({ image, age: P.moteLifeMs, x: 0, phase: i });
    }
    this.update(0, null);
  }

  private gate(depth: number): Gate {
    const { scene } = this.ctx;
    const up = -PORTAL_SIZE.centre;
    const frame = scene.add.image(0, 2, this.keys.frame).setOrigin(0.5, 1);
    const pool = scene.add.image(0, up, this.keys.pool);
    const swirl = scene.add.image(0, 0, this.keys.swirl);
    // Squashed, so the swirl turns inside the oval opening.
    const lens = scene.add.container(0, up, [swirl]).setScale(PORTAL_SIZE.holeW / PORTAL_SIZE.swirl, 1);
    const shut = scene.add.image(0, up, this.keys.shut);
    const box = scene.add.container(this.at!.x, this.at!.y, [pool, lens, shut, frame]).setDepth(depth);
    return { box, frame, pool, swirl, shut };
  }

  get mood(): PortalMood {
    if (session.state.progress.portal.used) return 'used';
    return isPortalAsleep(session.state) ? 'asleep' : 'awake';
  }

  /**
   * False with the thief on the way (a race, or the target reached in a world): then it does nothing at all,
   * which lasts as long as the ride when Maya mode holds the thief's call. In the Mansion no thief arrives at
   * the target, so the sleeping portal still answers past it.
   */
  get answers(): boolean {
    return !session.state.progress.raceActive && (!session.reachedTarget() || !!this.ctx.level.mansion);
  }

  within(x: number, feetY: number): boolean {
    const reach = CONFIG.player.interactReach;
    return !!this.at && Math.abs(x - this.at.x) <= reach && Math.abs(feetY - this.at.y) <= reach;
  }

  private get hud(): HudScene {
    return this.ctx.scene.scene.get(SCENE.hud) as HudScene;
  }

  get panelOpen(): boolean {
    return !!this.at && this.ctx.scene.scene.isActive(SCENE.hud) && this.hud.portalOpen;
  }

  /** The action button at the portal. A sleeping or used portal only says why, and charges nothing. */
  use(): void {
    const { scene } = this.ctx;
    if (!this.at || !this.answers) return;
    const mood = this.mood;
    if (mood === 'used') scene.game.events.emit(EVENTS.toast, 'The portal is closed. It works once in each world.');
    else if (mood === 'asleep') scene.game.events.emit(EVENTS.toast, 'The portal is asleep. There is no other world to choose.');
    else {
      audio.sfx('portalOpen');
      this.hud.openPortal();
    }
  }

  /** Animation, motes and hum. `player` is null during the fly-over, when there is no hum. */
  update(dt: number, player: { x: number; feetY: number } | null): void {
    if (!this.at) return;
    this.time += dt;
    const mood = this.mood;
    const distance = player ? Math.hypot(player.x - this.at.x, player.feetY - this.at.y) : Infinity;
    const reveal = Math.min(1, Math.max(0, (P.revealFarPx - distance) / (P.revealFarPx - P.revealNearPx)));
    const turn = mood === 'awake' ? P.swirlDegPerSec : P.asleepSwirlDegPerSec;
    for (const gate of [this.back, this.front]) {
      gate.swirl.angle += (turn * dt) / 1000;
      gate.swirl.setVisible(mood !== 'used');
      gate.pool.setVisible(mood !== 'used');
      gate.shut.setVisible(mood === 'used');
      const tint = mood === 'awake' ? 0xffffff : 0x77719a;
      for (const part of [gate.frame, gate.pool, gate.swirl]) part.setTint(tint);
    }
    this.front.box.setAlpha(reveal * P.frontAlpha);
    this.glowImage.setAlpha(mood === 'awake' ? 0.42 + Math.sin(this.time / 500) * 0.12 : 0.08);
    this.zzz.setVisible(mood === 'asleep');
    this.zzz.y = this.at.y - PORTAL_SIZE.h - 4 + Math.sin(this.time / 700) * 5;
    this.updateMotes(dt, mood === 'awake');
    this.updateHum(dt, mood === 'awake' ? distance : Infinity);
  }

  private updateMotes(dt: number, awake: boolean): void {
    this.puffMs -= dt;
    if (awake && this.puffMs <= 0) {
      this.puffMs = P.moteEveryMs;
      let wanted: number = P.motesPerPuff;
      for (const m of this.motes) {
        if (wanted === 0) break;
        if (m.age < P.moteLifeMs) continue;
        wanted -= 1;
        m.age = -wanted * P.moteGapMs;
        m.x = (Math.random() - 0.5) * PORTAL_SIZE.holeW;
        m.phase = Math.random() * Math.PI * 2;
      }
    }
    for (const m of this.motes) {
      if (m.age >= P.moteLifeMs) continue;
      m.age += dt;
      const t = m.age / P.moteLifeMs;
      const shown = awake && t >= 0 && t < 1;
      m.image.setVisible(shown);
      if (!shown) continue;
      m.image.setPosition(
        this.at!.x + m.x + Math.sin(m.phase + t * 6) * P.moteSwayPx,
        this.at!.y - PORTAL_SIZE.centre - t * P.moteRisePx,
      );
      m.image.setAlpha(Math.min(1, t * 6) * (1 - t * t * t)).setScale(P.moteScale);
    }
  }

  private updateHum(dt: number, distance: number): void {
    this.humMs -= dt;
    if (distance >= P.clueDistancePx) {
      this.hum = 0;
      return;
    }
    if (this.humMs > 0) return;
    this.humMs = P.humEveryMs;
    this.hum = P.humQuietest + (1 - P.humQuietest) * (1 - distance / P.clueDistancePx);
    audio.sfx('portalHum', this.hum);
  }

  /** Read only, for the development test hooks. */
  snapshot() {
    const { spot, used } = session.state.progress.portal;
    return {
      present: !!this.at,
      spot,
      x: this.at?.x ?? null,
      y: this.at?.y ?? null,
      mood: this.at ? this.mood : null,
      asleep: isPortalAsleep(session.state),
      used,
      panelOpen: this.panelOpen,
      choices: portalChoices(session.state),
      motes: this.motes.filter((m) => m.image.visible).length,
      moteSprites: this.motes.length,
      hum: this.hum,
      zzz: this.at ? this.zzz.visible : false,
    };
  }
}
