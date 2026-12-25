/**
 * The big shapes around the play layer: landmarks behind it, misty depths in the gaps,
 * and dark, soft leaves or boughs in front, framing the view. All baked pictures, none redrawn.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { canvasTexture, circle, css, ellipse, foliage, glow, gradient, grain, random, rock, softly, strand } from '../art/canvas';
import { FLOATING, landmarkTexture, STANDING } from '../art/landmarks';
import { mix, PALETTES, type ThemeId } from '../art/style';

const HORIZON = 420;
const DEEP = 0x0e1038;
/** Landmarks stand this far below the horizon, so their feet are hidden by the ground. */
const SUNK = 12;

/** A picture that slides at its own rate and is hidden while off screen. */
interface Slider {
  image: Phaser.GameObjects.Image;
  x: number; // left edge at scroll 0
  w: number;
  factor: number;
}

export class SetPieces {
  private sliders: Slider[] = [];

  constructor(
    private scene: Phaser.Scene,
    private level: LevelData,
  ) {
    this.placeLandmarks();
    this.fillGaps();
    // Tall levels would have the frame pass over their ledges.
    if (level.height <= CONFIG.view.height) this.frame();
  }

  private slide(key: string, x: number, y: number, factor: number, depth: number, scale = 1, flip = false): void {
    const image = this.scene.add.image(x, y, key).setOrigin(0, 1).setScale(scale).setFlipX(flip).setScrollFactor(0).setDepth(depth);
    this.sliders.push({ image, x, w: image.displayWidth, factor });
  }

  private placeLandmarks(): void {
    const { scene, level } = this;
    const { landmarkParallax: near, floatParallax: far } = CONFIG.camera;
    const rand = random(level.width + level.name.length * 17);
    const reach = (factor: number): number => level.width * factor + CONFIG.view.maxWidth * (1 - factor);
    const standing = STANDING[level.theme];
    let x = level.race ? 40 : 150;
    for (let i = 0; x < reach(near); i++) {
      const key = landmarkTexture(scene, level.theme, standing[i % standing.length]);
      const scale = 0.92 + rand() * 0.16;
      this.slide(key, x, HORIZON + SUNK, near, -20, scale, rand() > 0.5);
      x += scene.textures.get(key).getSourceImage().width * scale + 90 + rand() * 150;
    }
    const floating = FLOATING[level.theme];
    if (floating.length === 0) return;
    for (let fx = 330, i = 0; fx < reach(far); fx += 520 + rand() * 260, i++) {
      const key = landmarkTexture(scene, level.theme, floating[i % floating.length]);
      this.slide(key, fx, 250 + rand() * 50, far, -21, 0.7 + rand() * 0.25, rand() > 0.5);
    }
  }

  /** Where no ground reaches the view, a world-fixed picture of the depths stands behind the gap. */
  private fillGaps(): void {
    const { level, scene } = this;
    const step = 5;
    const street = level.spawn.y;
    const covered = (x: number): boolean =>
      level.platforms.some((p) => p.style === 'ground' && p.y <= street + 1 && x > p.x + 4 && x < p.x + p.w - 4);
    let from = -1;
    for (let x = 0; x <= level.width; x += step) {
      const open = x < level.width && !covered(x);
      if (open && from < 0) from = x;
      if (open || from < 0) continue;
      const left = from - 6;
      const w = Math.min(1024, x - left + 6);
      const image = scene.add.image(left, street - (level.race ? 0 : 24), depthsTexture(scene, level.theme, w)).setOrigin(0).setDepth(level.race ? -8.8 : -10);
      image.setDisplaySize(x - left + 6, image.height);
      from = -1;
    }
  }

  /** Dark foreground shapes in the top and bottom corners of the view, never in the middle of it. */
  private frame(): void {
    const { scene, level } = this;
    const factor = CONFIG.camera.fringeParallax;
    const rand = random(level.width * 3 + 1);
    const reach = level.width * factor;
    for (let x = -120, i = 0; x < reach; x += 560 + rand() * 240, i++) this.slide(frameTexture(scene, level.theme, 'low', i % 2), x, CONFIG.view.height + 2, factor, 22);
    for (let x = -170, i = 0; x < reach; x += 860 + rand() * 260, i++) {
      this.slide(frameTexture(scene, level.theme, 'high', i % 2), x, FRAME.high.h - 6, factor, 22);
    }
  }

  /** `covered` is true while something solid hides everything far away. */
  update(covered: boolean): void {
    const cam = this.scene.cameras.main;
    for (const s of this.sliders) {
      const x = s.x - cam.scrollX * s.factor;
      const seen = x < cam.width && x + s.w > 0 && !(covered && s.factor < 1);
      if (s.image.visible !== seen) s.image.setVisible(seen);
      if (seen) s.image.x = x;
    }
  }
}

const FRAME = { low: { w: 330, h: 62 }, high: { w: 360, h: 92 } };

function frameTexture(scene: Phaser.Scene, theme: ThemeId, where: 'low' | 'high', variant: number): string {
  const { w, h } = FRAME[where];
  const p = PALETTES[theme];
  return canvasTexture(scene, `frame-${theme}-${where}-${variant}`, w, h, (c) => {
    softly(c, w, h, 1.7, (s) => {
      const rand = random(variant * 71 + theme.length + (where === 'low' ? 3 : 40));
      const dark = mix(p.close, DEEP, 0.72);
      if (where === 'low') {
        if (theme === 'ice') {
          // Shaded drifts, one behind the other. Nothing pointed that could look like a spike.
          for (const [at, rise, half, hi, lo] of [[0.3, 40, 0.24, 0x4f74bc, 0x1d2f70], [0.72, 34, 0.22, 0x4568b0, 0x1a2a68], [0.5, 27, 0.47, 0x6d97d8, 0x16245c]] as const) {
            ellipse(s, w * at, h + 14, w * half, rise + 14, gradient(s, 0, h - rise, 0, h, [[0, hi], [0.4, mix(hi, lo, 0.6)], [1, lo]]));
          }
          return;
        }
        const tones = theme === 'meadow' ? [dark, 0x0a3336, 0x0f4a3c, 0x1f6a3c] : [dark, 0x1a2c50, 0x1f4660, 0x5a4a78];
        const clumps: [number, number, number][] = [];
        for (let i = 0; i < 9; i++) clumps.push([28 + i * 34, h + 6 - Math.sin((i / 8) * Math.PI) * 16, 20 + rand() * 9]);
        // Broad rounded leaves: nothing pointed that could look like a spike.
        for (let i = 0; i < 18; i++) {
          s.save();
          s.translate(34 + i * 15.4, h + 2);
          s.rotate((rand() - 0.5) * 1.1);
          ellipse(s, 0, -20 - rand() * 14, 6, 22, css(tones[1 + (i % 2)]));
          s.restore();
        }
        foliage(s, clumps, tones, 17 + variant, 6);
        return;
      }
      if (theme === 'ice') {
        // A snowy bough dipping into view.
        s.strokeStyle = css(dark);
        s.lineWidth = 9;
        s.lineCap = 'round';
        s.beginPath();
        s.moveTo(-10, -8);
        s.quadraticCurveTo(w * 0.5, 34, w * 0.94, 20);
        s.stroke();
        for (let i = 0; i < 26; i++) {
          const t = i / 25;
          const x = w * (0.02 + t * 0.92);
          const y = -4 + Math.sin(t * 2.2) * 28;
          const len = (1 - Math.abs(t - 0.45)) * 40;
          for (const lean of [-0.5, 0.1, 0.65]) {
            s.strokeStyle = css(i % 2 ? dark : mix(dark, 0x2f7fa0, 0.35));
            s.lineWidth = 6;
            s.beginPath();
            s.moveTo(x, y);
            s.lineTo(x + Math.sin(lean) * len, y + Math.cos(lean) * len);
            s.stroke();
          }
        }
        for (let i = 0; i < 9; i++) ellipse(s, w * (0.06 + i * 0.105), 2 + Math.sin((0.06 + i * 0.105) * 2.2) * 24, 22, 7, css(i % 2 ? 0x6f97d6 : 0x4d74b8));
        return;
      }
      const tones = theme === 'meadow' ? [dark, 0x08302f, 0x0f4a36, 0x2a7a34] : [dark, 0x221f52, 0x1f4660, 0x7a4a78];
      const clumps: [number, number, number][] = [];
      for (let i = 0; i < 10; i++) clumps.push([10 + i * 34, 4 + rand() * 6, 34 - Math.abs(i - 3) * 2.6]);
      for (let i = 0; i < 11; i++) strand(s, 20 + i * 27 + rand() * 12, 20, 30 + rand() * 38, tones[1], i + variant * 20, tones[2]);
      foliage(s, clumps, tones, 5 + variant, 6.5);
    });
  });
}

/** Looking down into a gap: layered rock sinking into glowing mist. It fades in from the top, so no edge shows. */
function depthsTexture(scene: Phaser.Scene, theme: ThemeId, w: number): string {
  const p = PALETTES[theme];
  const h = CONFIG.view.height - HORIZON + 26;
  return canvasTexture(scene, `depths-${theme}-${w}`, w, h, (c) => {
    const back = mix(p.close, DEEP, 0.3);
    const air = theme === 'ice' ? 0x3f9fc0 : theme === 'town' ? 0xc0508a : 0x4fb088;
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, back, 0], [0.14, back, 0.75], [0.24, back], [0.62, mix(back, air, 0.34)], [1, mix(back, air, 0.6)]]);
    c.fillRect(0, 0, w, h);
    const rand = random(w + 3);
    for (const [row, tone] of [[0, 0.5], [1, 0.22]] as const) {
      for (let x = -30; x < w + 30; x += 46 + rand() * 40) {
        const top = 34 + row * 22 + rand() * 26;
        const half = 16 + rand() * 20;
        rock(c, [[x - half, h + 4], [x - half * 0.8, top + 16], [x - half * 0.3, top], [x + half * 0.5, top + 5], [x + half, top + 24], [x + half * 1.1, h + 4]],
          mix(back, air, tone * 0.5), mix(back, air, tone), Math.round(x) + 90);
      }
      c.fillStyle = gradient(c, 0, h * 0.45, 0, h, [[0, air, 0], [1, air, 0.42]]);
      c.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < w / 26; i++) {
      const [x, y] = [rand() * w, 40 + rand() * (h - 50)];
      glow(c, x, y, 7, mix(air, 0xffffff, 0.5), 0.6);
      circle(c, x, y, 1.2, css(0xeafff6, 0.8));
    }
    // Sides fall into shade, so the walls of the gap have depth.
    for (const [x0, x1] of [[0, 34], [w, w - 34]] as const) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = gradient(c, x0, 0, x1, 0, [[0, DEEP, 0.7], [1, DEEP, 0]]);
      c.fillRect(Math.min(x0, x1), 0, 34, h);
    }
    grain(c, w, h, 0.1);
  });
}
