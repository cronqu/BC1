/** The race parts of the HUD: countdown, progress bar, result banner and Continue button. */
import Phaser from 'phaser';
import { ensureHeroTextures } from '../../art/heroArt';
import { STYLE } from '../../art/style';
import { session } from '../../session';
import { FONT, ui, type RaceBanner } from '../../shared';
import { bevel, faceTexture } from '../../ui/widgets';
import { calm } from '../../motion';

/** The bar stays between the pause button and notes above, and the jump button below. */
export const BAR = { top: 162, bottom: 420, fromRight: 30 };
const BUTTON = { w: 260, h: 70 };

/** The space the bar takes with its usual place at `x`, rivals aside. */
export const raceBarBox = (x: number) => ({ x: x - 62, y: BAR.top - 26, w: 80, h: BAR.bottom - BAR.top + 40 });
const INK = STYLE.ink;

const box = (r: Phaser.Geom.Rectangle) => ({ x: r.x, y: r.y, w: r.width, h: r.height });

export class RaceOverlay {
  private bar: Phaser.GameObjects.Graphics;
  private rail: Phaser.GameObjects.Image;
  private faces = new Map<string, Phaser.GameObjects.Image>();
  private count: Phaser.GameObjects.Text;
  private panel: Phaser.GameObjects.Container | null = null;
  private shown: RaceBanner | null = null;
  private counted = '';
  /** Where the bar stands, if the touch buttons push it in from the right edge. */
  private barAt: number | null = null;
  private onKey = (e: KeyboardEvent): void => {
    if (ui.paused || e.repeat || !this.shown?.button) return;
    if (e.code !== 'Enter' && e.code !== 'NumpadEnter' && e.code !== 'Space') return;
    e.preventDefault();
    ui.race?.proceed?.();
  };

  constructor(private scene: Phaser.Scene) {
    const long = BAR.bottom - BAR.top + 20;
    this.rail = scene.add.image(0, 0, faceTexture(scene, 16, long, 8, 0xf4efff, { alpha: 0.95, line: INK })).setDepth(4).setVisible(false);
    this.bar = scene.add.graphics().setDepth(4);
    this.count = scene.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '110px', fontStyle: 'bold', color: '#ffffff', stroke: '#1d2433', strokeThickness: 14 })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(false);
    window.addEventListener('keydown', this.onKey);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.faces.clear();
    this.panel = null;
    this.shown = null;
  }

  /** Where things are, for the development test hooks. */
  get boxes(): { bar: { x: number; y: number; w: number; h: number } | null; count: string; countBox: { x: number; y: number; w: number; h: number } | null; button: { x: number; y: number; w: number; h: number } | null } {
    const { width, height } = this.scene.cameras.main;
    return {
      bar: ui.race ? raceBarBox(this.barX) : null,
      count: this.count.visible ? this.count.text : '',
      countBox: this.count.visible ? box(this.count.getBounds()) : null,
      button: this.shown?.button ? { x: width / 2, y: height / 2 - 6, w: BUTTON.w, h: BUTTON.h } : null,
    };
  }

  private get barX(): number {
    return this.barAt ?? this.scene.cameras.main.width - BAR.fromRight;
  }

  /** `barAt` moves the bar in from its place by the right edge. */
  layout(barAt: number | null = null): void {
    this.barAt = barAt;
    this.shown = null; // rebuilt at the new size on the next update
    this.panel?.destroy();
    this.panel = null;
  }

  update(): void {
    const race = ui.race;
    const { width, height } = this.scene.cameras.main;
    const visible = !ui.paused;

    const count = race?.count ?? '';
    this.count.setVisible(visible && count !== '').setPosition(width / 2, height / 2 - 90);
    if (count !== this.counted) {
      this.counted = count;
      this.count.setText(count).setColor(count === 'Go!' ? '#8dff8d' : '#ffffff').setScale(1 + calm(0.4)); // reduced motion: no pop
      this.scene.tweens.add({ targets: this.count, scale: 1, duration: 260, ease: 'Back.easeOut' });
    }

    this.drawBar(visible && !ui.outOfLives);

    const banner = visible && !ui.outOfLives ? (race?.banner ?? null) : null;
    if (banner !== this.shown) {
      this.panel?.destroy();
      this.panel = banner ? this.makePanel(banner) : null;
      this.shown = banner;
    }
  }

  private drawBar(visible: boolean): void {
    const race = ui.race;
    const g = this.bar;
    g.clear();
    if (!race || !visible) {
      this.rail.setVisible(false);
      for (const face of this.faces.values()) face.setVisible(false);
      return;
    }
    const x = this.barX;
    const { top, bottom } = BAR;
    this.rail.setVisible(true).setPosition(x, (top + bottom) / 2);
    // Finish flag on top: a little chequered square.
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) g.fillStyle((i + j) % 2 === 0 ? INK : 0xffffff).fillRect(x - 12 + i * 6, top - 28 + j * 6, 6, 6);
    }
    g.lineStyle(2, INK).strokeRect(x - 12, top - 28, 24, 18);

    // Rivals sit to the left of the bar in their own columns; the player's marker is on the right of them all.
    let column = 0;
    for (const marker of race.markers) {
      const y = bottom - marker.progress * (bottom - top);
      const player = marker.texture === null;
      const mx = player ? x : x - 20 - column++ * 19;
      g.lineStyle(3, marker.colour).lineBetween(mx, y, x, y);
      g.fillStyle(marker.colour).fillCircle(mx, y, player ? 13 : 12);
      g.lineStyle(player ? 4 : 2, player ? 0xffffff : INK).strokeCircle(mx, y, player ? 13 : 12);
      let face = this.faces.get(marker.key);
      if (!face) {
        const key = marker.texture ?? ensureHeroTextures(this.scene, session.state.hero).upper;
        face = this.scene.add.image(0, 0, key).setDepth(player ? 6 : 5);
        // Only the head fits in the dot.
        const w = face.width;
        face.setCrop(0, 0, w, face.height * 0.62).setOrigin(0.55, 0.34).setScale(player ? 26 / w : 24 / w);
        this.faces.set(marker.key, face);
      }
      face.setVisible(true).setPosition(mx, y);
    }
  }

  private makePanel(banner: RaceBanner): Phaser.GameObjects.Container {
    const { width, height } = this.scene.cameras.main;
    const w = Math.min(width - 150, 600);
    const top = height / 2 - 190;
    const h = banner.button ? 232 : 148;
    const back = bevel(this.scene, width / 2 - w / 2, top, w, h, 22, STYLE.uiPanel, { line: INK, lineWidth: 4 });
    const g = this.scene.add.graphics();
    g.fillStyle(banner.good ? STYLE.coinGold : 0x9fd8ff).fillRoundedRect(width / 2 - w / 2 + 10, top + 10, w - 20, 10, 5);
    const style = { fontFamily: FONT, fontStyle: 'bold', color: '#1d2433', align: 'center', wordWrap: { width: w - 40 } };
    const title = this.scene.add.text(width / 2, top + 62, banner.title, { ...style, fontSize: '34px' }).setOrigin(0.5);
    const sub = this.scene.add.text(width / 2, top + 112, banner.subtitle, { ...style, fontSize: '22px' }).setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [back, g, title, sub];
    if (banner.button) {
      const y = height / 2 - 6;
      const face = bevel(this.scene, width / 2 - BUTTON.w / 2, y - BUTTON.h / 2, BUTTON.w, BUTTON.h, 18, 0x2f9e55, { line: INK, gloss: true });
      const label = this.scene.add
        .text(width / 2, y, banner.button, { ...style, fontSize: '30px', color: '#ffffff' })
        .setOrigin(0.5);
      const hit = this.scene.add.zone(width / 2, y, BUTTON.w, BUTTON.h).setInteractive({ useHandCursor: true });
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => ui.race?.proceed?.());
      parts.push(face, label, hit);
    }
    const panel = this.scene.add.container(0, 0, parts).setDepth(25);
    panel.setAlpha(0);
    this.scene.tweens.add({ targets: panel, alpha: 1, duration: 200 });
    return panel;
  }
}

