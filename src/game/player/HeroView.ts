/** The hero's looks and code-driven animation. It follows the physics body. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { HeroLook } from '../../rules/types';
import { DEFAULT_THEME } from '../art/characterPaint';
import { lightCharacters } from '../art/characters';
import { HERO_UPPER, ensureHeroTextures, setHeroLight, type HeroTextures } from '../art/heroArt';
import type { ThemeId } from '../art/style';
import { calm } from '../motion';
import { session } from '../session';

const HIP = 6; // legs sit this far either side of the centre

/** True for the short moment the eyes are closed. */
const blinking = (clockMs: number): boolean => clockMs % CONFIG.menu.blinkEveryMs < CONFIG.menu.blinkForMs;

export class HeroView {
  private container: Phaser.GameObjects.Container;
  private legBack: Phaser.GameObjects.Image;
  private legFront: Phaser.GameObjects.Image;
  private upper: Phaser.GameObjects.Image;
  private textures: HeroTextures;
  private stride = 0;
  private squashLeft = 0;
  private clock = CONFIG.menu.blinkForMs;

  constructor(scene: Phaser.Scene) {
    // Everyone in the level is painted in its light.
    const theme = (scene as Phaser.Scene & { level?: { theme?: ThemeId } }).level?.theme ?? DEFAULT_THEME;
    setHeroLight(theme);
    lightCharacters(scene, theme);
    // The container's origin is at the feet, so squash and stretch stay on the ground.
    this.textures = ensureHeroTextures(scene, session.state.hero);
    this.legBack = scene.add.image(-HIP, 0, this.textures.leg).setOrigin(0.5, 1);
    this.legFront = scene.add.image(HIP, 0, this.textures.leg).setOrigin(0.5, 1);
    this.upper = scene.add.image(0, -HERO_UPPER.lift, this.textures.upper).setOrigin(0.5, 1);
    this.container = scene.add.container(0, 0, [this.legBack, this.legFront, this.upper]).setDepth(20);
  }

  land(): void {
    this.squashLeft = CONFIG.effects.squashMs;
  }

  setAlpha(alpha: number): void {
    this.container.setAlpha(alpha);
  }

  setTint(colour: number | null): void {
    for (const part of [this.legBack, this.legFront, this.upper]) {
      if (colour === null) part.clearTint();
      else part.setTint(colour);
    }
  }

  update(
    deltaMs: number,
    s: { x: number; feetY: number; vx: number; vy: number; facing: 1 | -1; onGround: boolean; onLadder: boolean; seated?: boolean },
  ): void {
    const E = CONFIG.effects;
    this.clock += deltaMs;
    this.upper.setTexture(blinking(this.clock) ? this.textures.blink : this.textures.upper);
    this.stride += ((Math.abs(s.onLadder ? s.vy : s.vx) * deltaMs) / 1000 / E.stridePixels) * Math.PI * 2;
    let back = 0;
    let front = 0;
    let lift = 0;
    let bob = 0;
    if (s.seated) {
      this.stride = 0; // riding: the legs hang still
      back = -2;
      front = 2;
    } else if (s.onLadder) {
      lift = Math.sin(this.stride) * E.legSwingPixels;
    } else if (!s.onGround) {
      back = -3;
      front = 3;
    } else if (Math.abs(s.vx) > 10) {
      back = Math.sin(this.stride) * E.legSwingPixels;
      front = -back;
    } else {
      this.stride = 0;
      bob = calm(Math.sin((this.clock / CONFIG.menu.bobMs) * Math.PI * 2) > 0.4 ? 1 : 0);
    }
    this.legBack.setPosition(-HIP + back, -Math.max(0, lift));
    this.legFront.setPosition(HIP + front, -Math.max(0, -lift));
    this.upper.y = -HERO_UPPER.lift + bob;

    this.squashLeft = Math.max(0, this.squashLeft - deltaMs);
    let squash = (this.squashLeft / E.squashMs) * E.squashAmount;
    if (!s.onGround && !s.onLadder && !s.seated) squash = -Math.min(1, Math.abs(s.vy) / CONFIG.player.jumpSpeed) * E.stretchAmount;
    this.container.setScale(s.facing * (1 + squash), 1 - squash);
    this.container.setPosition(s.x, s.feetY);
  }
}

export interface HeroPreview {
  container: Phaser.GameObjects.Container;
  /** Swings the legs as if running. */
  running: boolean;
}

/** A larger hero for the menus, feet at x and y. It blinks and bobs, and stops when destroyed. */
export function drawHeroPreview(scene: Phaser.Scene, look: HeroLook, x: number, y: number, scale: number, theme: ThemeId = DEFAULT_THEME): HeroPreview {
  setHeroLight(theme);
  const textures = ensureHeroTextures(scene, look, scale);
  const legBack = scene.add.image(-HIP * scale, 0, textures.leg).setOrigin(0.5, 1);
  const legFront = scene.add.image(HIP * scale, 0, textures.leg).setOrigin(0.5, 1);
  const upper = scene.add.image(0, -HERO_UPPER.lift * scale, textures.upper).setOrigin(0.5, 1);
  const preview: HeroPreview = { container: scene.add.container(x, y, [legBack, legFront, upper]), running: false };
  let clock: number = CONFIG.menu.blinkForMs;
  const tick = (_time: number, delta: number): void => {
    clock += delta;
    upper.setTexture(blinking(clock) ? textures.blink : textures.upper);
    const swing = preview.running ? Math.sin(clock / 70) * CONFIG.effects.legSwingPixels * 0.6 : 0;
    legBack.x = (-HIP + swing) * scale;
    legFront.x = (HIP - swing) * scale;
    upper.y = (-HERO_UPPER.lift + calm(Math.sin((clock / CONFIG.menu.bobMs) * Math.PI * 2) * 0.6)) * scale;
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  const stop = (): void => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
  };
  preview.container.once(Phaser.GameObjects.Events.DESTROY, stop);
  return preview;
}
