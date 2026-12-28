/**
 * The big shapes around the play layer: landmarks behind it, misty depths in the gaps,
 * and dark, soft leaves or boughs in front, framing the view. All baked pictures, none redrawn.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import type { LevelData } from '../../levels/types';
import { canvasTexture, circle, css, ellipse, foliage, glow, gradient, grain, random, rock, softly, strand } from '../art/canvas';
import { DIM, heap, TOY, toyBlock } from '../art/cubeScenery';
import { palm } from '../art/desertScenery';
import { faded } from '../art/tiers';
import { FLOATING, landmarkTexture, millSails, STANDING } from '../art/landmarks';
import { STOREY_W, STOREYS, type StoreyKind } from '../art/rungScenery';
import { isOwn, paintFrame, paintRungDepths, STOREY_FOOT, storeyTexture } from '../art/sceneRungSpooky';
import { BLOSSOM, cloudHeap, TURF } from '../art/skyScenery';
import { isManor } from '../art/manorKit';
import { MANOR_AIR, paintManorDepths, paintManorFrame } from '../art/manorScenery';
import { mix, PALETTES, type ThemeId } from '../art/style';
import { reducedMotion } from '../motion';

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
  /** Turns slowly on the spot, in radians a second. */
  spin?: number;
  /** Set for pieces that also slide up as the view goes down: the foot on screen at scroll 0. */
  y?: number;
  /** How much of the view's fall such a piece shows, if not CONFIG.themes.skyPieceDrift. */
  drift?: number;
}

/** What drifts by at every height in the tall levels of the Falling world. All of it floats. */
const ADRIFT = ['fallsIsle', 'roseBalloon', 'skyIslet', 'isleVillage', 'violetBalloon', 'skyIslet'] as const;

export class SetPieces {
  private sliders: Slider[] = [];

  constructor(
    private scene: Phaser.Scene,
    private level: LevelData,
  ) {
    if (this.falls()) this.placeIslands();
    else if (this.climbs()) this.placeStacks();
    else this.placeLandmarks();
    this.fillGaps();
    // Tall levels would have the frame pass over their ledges.
    if (level.height <= CONFIG.view.height) this.frame();
  }

  private falls(): boolean {
    const { theme, race, height } = this.level;
    return theme === 'sky' && !race && height > CONFIG.view.height;
  }

  /** A tall level of the Ladder world. */
  private climbs(): boolean {
    const { theme, race, height } = this.level;
    return theme === 'rung' && !race && height > CONFIG.view.height;
  }

  /** Houses, tanks and gardens stacked on each other from the street to the clouds, with kites between them. */
  private placeStacks(): void {
    const { scene, level } = this;
    const far = (key: string): string => faded(scene, key, 'backdrop', level.theme);
    const near = CONFIG.camera.landmarkParallax;
    const { rungDrift: drift, rungStackGap: gap, rungLowest, rungHighest } = CONFIG.newWorlds;
    const rand = random(level.width + level.height);
    const reach = level.width * near + CONFIG.view.maxWidth * (1 - near);
    const climb = (level.height - CONFIG.view.height) * drift;
    const foot = HORIZON + SUNK + climb;
    const pin = (y: number): void => void Object.assign(this.sliders[this.sliders.length - 1], { y, drift });
    const middle: StoreyKind[] = ['house', 'garden', 'shop', 'tank'];
    for (let x = 30 + rand() * 60, i = 0; x < reach; x += gap + rand() * 160, i++) {
      const tall = 330 + climb * (i % 2 ? rungLowest + rand() * 0.2 : rungHighest - rand() * 0.25);
      const scale = 0.94 + rand() * 0.12;
      const kinds: StoreyKind[] = ['foot'];
      let sum = STOREYS.foot;
      for (let k = i; sum + STOREYS.cap < tall; k++) {
        kinds.push(middle[k % 4]);
        sum += STOREYS[middle[k % 4]];
      }
      kinds.push('cap');
      // From the top down, so each deck lies over the posts of the storey below it.
      let y = foot - (sum + STOREYS.cap) * scale;
      for (let k = kinds.length - 1; k >= 0; k--) {
        y += STOREYS[kinds[k]] * scale;
        this.slide(far(storeyTexture(scene, kinds[k], i + k)), x, 0, near, -20, scale);
        pin(y + STOREY_FOOT * scale);
      }
      // Something in the air between this stack and the next.
      const float = far(landmarkTexture(scene, level.theme, FLOATING.rung[i % 2]));
      this.slide(float, x + STOREY_W + 10 + rand() * 60, 0, near * 0.8, -21, 0.8);
      pin(foot - 300 - climb * (0.25 + rand() * 0.7));
    }
  }

  /** Islands and balloons at every height, deeper in colour the lower they are. */
  private placeIslands(): void {
    const { scene, level } = this;
    const far = (key: string): string => faded(scene, key, 'backdrop', level.theme);
    const near = CONFIG.camera.landmarkParallax;
    const { skyIsleGap: gap, skyPieceDrift: drift, skyDeepPiece } = CONFIG.themes;
    const rand = random(level.width + level.height);
    const reach = level.width * near + CONFIG.view.maxWidth * (1 - near);
    const depth = (level.height - CONFIG.view.height) * drift + CONFIG.view.height;
    for (let y = 330, row = 0; y < depth + 200; y += gap, row++) {
      for (let x = (row % 2) * -260 + 20 + rand() * 120, i = row * 2; x < reach; x += 420 + rand() * 220, i++) {
        const key = far(landmarkTexture(scene, level.theme, ADRIFT[i % ADRIFT.length]));
        this.slide(key, x, 0, near, -20, 0.58 + rand() * 0.24, rand() > 0.5);
        const piece = this.sliders[this.sliders.length - 1];
        piece.y = y + rand() * 110;
        piece.image.setTint(mix(0xffffff, skyDeepPiece, Math.min(1, piece.y / depth)));
      }
    }
  }

  private slide(key: string, x: number, y: number, factor: number, depth: number, scale = 1, flip = false): Phaser.GameObjects.Image {
    const image = this.scene.add.image(x, y, key).setOrigin(0, 1).setScale(scale).setFlipX(flip).setScrollFactor(0).setDepth(depth);
    this.sliders.push({ image, x, w: image.displayWidth, factor });
    return image;
  }

  private placeLandmarks(): void {
    const { scene, level } = this;
    const far = (key: string): string => faded(scene, key, 'backdrop', level.theme);
    const { landmarkParallax: near, floatParallax } = CONFIG.camera;
    const rand = random(level.width + level.name.length * 17);
    const reach = (factor: number): number => level.width * factor + CONFIG.view.maxWidth * (1 - factor);
    const standing = STANDING[level.theme];
    let x = level.race ? 40 : 150;
    for (let i = 0; x < reach(near); i++) {
      const id = standing[i % standing.length];
      const key = far(landmarkTexture(scene, level.theme, id, id === 'windmill'));
      const scale = 0.92 + rand() * 0.16;
      this.slide(key, x, HORIZON + SUNK, near, -20, scale, rand() > 0.5 && id !== 'manorBigClock'); // numbers must not read backwards
      if (id === 'windmill') this.turnSails(this.sliders[this.sliders.length - 1], scale);
      x += scene.textures.get(key).getSourceImage().width * scale + 90 + rand() * 150;
    }
    const floating = FLOATING[level.theme];
    if (floating.length === 0) return;
    for (let fx = 330, i = 0; fx < reach(floatParallax); fx += 520 + rand() * 260, i++) {
      const key = far(landmarkTexture(scene, level.theme, floating[i % floating.length]));
      this.slide(key, fx, 250 + rand() * 50, floatParallax, -21, 0.7 + rand() * 0.25, rand() > 0.5);
    }
  }

  /** Sails for a windmill, turning in front of it. */
  private turnSails(mill: Slider, scale: number): void {
    const { key, hubX, hubY } = millSails(this.scene);
    const { image } = mill;
    const size = image.height * scale;
    const x = mill.x + (image.flipX ? image.width - hubX : hubX) * scale;
    const sails = this.scene.add.image(x, image.y - size + hubY * scale, faded(this.scene, key, 'backdrop', 'countryside')).setScale(scale).setScrollFactor(0).setDepth(-19.9);
    this.sliders.push({ image: sails, x, w: sails.displayWidth / 2, factor: mill.factor, spin: CONFIG.effects.sailSpin });
  }

  /** Where no ground reaches the view, a world-fixed picture of the depths stands behind the gap. */
  private fillGaps(): void {
    const { level, scene } = this;
    if (this.falls()) return;
    if (this.climbs()) return; // the town goes on below the street, roof behind roof
    if (level.drops) return; // ledges at many heights over open sky: there is no one street with gaps in it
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
      const image = scene.add.image(left, street - (level.race ? 0 : 24), faded(scene, depthsTexture(scene, level.theme, w), 'wall', level.theme)).setOrigin(0).setTint(CONFIG.clarity.gapShade).setDepth(level.race ? -8.8 : -10);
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
    for (let x = -120, i = 0; x < reach; x += 560 + rand() * 240, i++) this.slide(frameTexture(scene, level.theme, 'low', i % 2), x, CONFIG.view.height + CONFIG.clarity.fringe.sink, factor, 22).setTint(CONFIG.clarity.fringe.shade);
    if (level.cubeRooms?.length) return; // a turning room reaches the top of the view, and nothing may hang in front of it
    for (let x = -170, i = 0; x < reach; x += 860 + rand() * 260, i++) {
      this.slide(frameTexture(scene, level.theme, 'high', i % 2), x, FRAME.high.h - 6, factor, 22).setTint(CONFIG.clarity.fringe.shade);
    }
  }

  /** Where the far pieces are on screen (null while out of view), for the playtests. */
  get farPieces(): (number | null)[] {
    return this.sliders.filter((s) => s.factor < 1).map((s) => (s.image.visible ? s.image.x : null));
  }

  /**
   * `covered` is true while something solid hides everything far away. With reduced motion on, the far
   * pieces hold still where they stood at the start, and the frame moves with the ground, not faster.
   */
  update(covered: boolean, deltaMs = 0): void {
    const cam = this.scene.cameras.main;
    const still = reducedMotion();
    // Where the view starts in a tall level: at the bottom of a climb, at the top of a way down.
    const startY = this.climbs() ? this.level.height - CONFIG.view.height : 0;
    for (const s of this.sliders) {
      const x = s.x - cam.scrollX * (still ? (s.factor > 1 ? 1 : 0) : s.factor);
      if (s.spin && !still) s.image.rotation += (s.spin * deltaMs) / 1000;
      let seen = x - (s.spin ? s.w : 0) < cam.width && x + s.w > 0 && !(covered && s.factor < 1);
      if (s.y !== undefined) {
        const y = s.y - (still ? startY : cam.scrollY) * (s.drift ?? CONFIG.themes.skyPieceDrift);
        seen &&= y > 0 && y - s.image.displayHeight < cam.height;
        if (seen) s.image.y = y;
      }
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
      if (isOwn(theme)) return paintFrame(s, theme, where, variant, w, h);
      if (isManor(theme)) return paintManorFrame(s, theme, where, variant, w, h);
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
        if (theme === 'desert') {
          // Shaded dunes and the round pads of a prickly pear.
          for (const [at, rise, half, hi, lo] of [[0.28, 38, 0.26, 0xa8566a, 0x432450], [0.74, 32, 0.24, 0x9a4c68, 0x3a2050], [0.5, 25, 0.47, 0xc46e68, 0x36204c]] as const) {
            ellipse(s, w * at, h + 14, w * half, rise + 14, gradient(s, 0, h - rise, 0, h, [[0, hi], [0.4, mix(hi, lo, 0.6)], [1, lo]]));
          }
          const cx = w * (variant ? 0.7 : 0.3);
          for (const [dx, y, rx, ry, tone] of [[-17, 38, 11, 15, 0x1a4458], [17, 40, 11, 14, 0x1f5262], [0, 46, 14, 19, 0x23606a], [4, 21, 10, 13, 0x2a7070]] as const) {
            ellipse(s, cx + dx, y, rx, ry, css(tone));
            ellipse(s, cx + dx + 2, y - 3, rx * 0.66, ry * 0.68, css(mix(tone, 0x7ab88a, 0.3)));
          }
          for (const [dx, y] of [[8, 9], [-20, 23], [22, 27]] as const) circle(s, cx + dx, y, 4, css(0xc85a80));
          return;
        }
        if (theme === 'cube') {
          // A low heap of felt blocks in the shade.
          heap(s, w * (variant ? 0.62 : 0.36), h + 8, 27, [7, 4, 1], (col, row) => [0x235a6c, 0x2a6a70, 0x2c5480, 0x30706c][(col * 3 + row * 2 + variant) % 4], { felt: true, bevel: 0.8 });
          toyBlock(s, w * (variant ? 0.12 : 0.8), h - 27, 32, 32, variant ? 0x7a5484 : 0x4a6aa0, { mark: variant ? 'star' : 'moon', bevel: 0.8 });
          return;
        }
        if (theme === 'sky') {
          // Cloud in violet shade, with blossom growing out of it.
          foliage(s, [[w * 0.3, h - 16, 17], [w * 0.4, h - 24, 18], [w * 0.52, h - 16, 16]], variant ? [0x1c3a54, 0x235a60, 0x347a5c, 0x7ab868] : [0x3a2560, 0x6a3c80, 0x9c5490, 0xd488ac], 7 + variant, 5);
          cloudHeap(s, w * 0.3, h + 10, 190, 40, 0x3f3474, 0x7c64a8, 3 + variant, true);
          cloudHeap(s, w * 0.7, h + 10, 210, 46, 0x3f3474, 0x8468ac, 8 + variant, true);
          return;
        }
        const tones = theme === 'countryside' ? [0x0f4038, 0x155a3e, 0x23783e, 0x5aa83e] : theme === 'meadow' ? [dark, 0x0a3336, 0x0f4a3c, 0x1f6a3c] : [dark, 0x1a2c50, 0x1f4660, 0x5a4a78];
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
        if (theme === 'countryside') {
          for (let i = 0; i < 12; i++) {
            const [x, y] = [34 + i * 24, h - 12 - Math.sin((i / 11) * Math.PI) * 24 - rand() * 8];
            const petal = [0xf4ecff, 0xe07a9c, 0x7f9cf0][i % 3];
            for (let a = 0; a < 5; a++) circle(s, x + Math.cos(a * 1.26) * 4, y + Math.sin(a * 1.26) * 4, 3.4, css(petal));
            circle(s, x, y, 2.4, css(0xb8688a));
          }
        }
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
      if (theme === 'desert') {
        // Palm fronds reaching in, or a striped cloth with tassels.
        if (variant) {
          for (let i = 0; i < 12; i++) {
            const [x, wide] = [i * 30, 30];
            const drop = 6 + Math.sin(((i + 0.5) / 12) * Math.PI) * 40;
            s.beginPath();
            s.moveTo(x, -4);
            s.lineTo(x + wide, -4);
            s.lineTo(x + wide, drop);
            s.arc(x + wide / 2, drop, wide / 2, 0, Math.PI);
            s.closePath();
            s.fillStyle = gradient(s, 0, 0, 0, 60, [[0, i % 2 ? 0x14485c : 0x5c3350], [1, i % 2 ? 0x1d7478 : 0xa8646c]]);
            s.fill();
          }
          return;
        }
        s.save();
        s.scale(1, 0.46);
        palm(s, w * 0.5, 6, 14, 0, [0x173a54, 0x1d5c66, 0x2f8074], [0x173a54, 0x1d5c66], 5, 9.4);
        s.restore();
        return;
      }
      if (theme === 'cube') {
        // Felt squares on a cord, or blocks hanging from strings like a mobile.
        const at = (t: number): [number, number] => [w * (0.02 + t * 0.96), 2 + Math.sin(t * Math.PI) * 30];
        s.strokeStyle = css(mix(TOY.cream, DIM, 0.3));
        s.lineWidth = 3;
        s.beginPath();
        for (let i = 0; i <= 20; i++) s.lineTo(...at(i / 20));
        s.stroke();
        for (let i = 0; i < 9; i++) {
          const [x, y] = at((i + 0.5) / 9);
          const hang = variant ? 10 + ((i * 7) % 4) * 6 : 0;
          s.fillStyle = css(mix(TOY.cream, DIM, 0.3));
          s.fillRect(x - 1, y, 2, hang);
          if (y + hang + 28 < h) toyBlock(s, x - 13, y + hang, 26, 26, mix([TOY.rose, TOY.blue, TOY.sage, TOY.lilac][(i + variant) % 4], DIM, 0.36), { felt: !variant, back: variant ? 0.2 : 0, bevel: 0.8 });
        }
        return;
      }
      if (theme === 'sky') {
        const leaves = variant ? BLOSSOM.map((tone) => mix(tone, 0x3a2560, 0.35)) : TURF.map((tone) => mix(tone, 0x1c3a54, 0.35));
        const clumps: [number, number, number][] = [];
        for (let i = 0; i < 11; i++) clumps.push([28 + i * 30, 2 + rand() * 5, 12 + Math.sin(((i + 0.6) / 11.2) * Math.PI) * 22]);
        for (let i = 0; i < 12; i++) strand(s, 24 + i * 27, 16, 26 + rand() * 40, 0x2c4a60, i + variant * 20, mix(TURF[1], 0x1c3a54, 0.3));
        foliage(s, clumps, leaves, 5 + variant, 5.6);
        return;
      }
      const tones = theme === 'countryside' ? [0x0f4038, 0x155a3e, 0x23783e, 0x62b03e] : theme === 'meadow' ? [dark, 0x08302f, 0x0f4a36, 0x2a7a34] : [dark, 0x221f52, 0x1f4660, 0x7a4a78];
      const clumps: [number, number, number][] = [];
      if (theme === 'countryside') for (let i = 0; i < 11; i++) clumps.push([30 + i * 30, 2 + rand() * 5, 12 + Math.sin(((i + 0.6) / 11.2) * Math.PI) * 24]);
      else for (let i = 0; i < 10; i++) clumps.push([10 + i * 34, 4 + rand() * 6, 34 - Math.abs(i - 3) * 2.6]);
      for (let i = 0; i < 11; i++) strand(s, 20 + i * 27 + rand() * 12, 20, 30 + rand() * 38, tones[1], i + variant * 20, tones[2]);
      foliage(s, clumps, tones, 5 + variant, 6.5);
      if (theme !== 'countryside') return;
      for (let i = 0; i < 7; i++) {
        const [x, y] = [30 + i * 44 + rand() * 14, 20 + rand() * 24];
        circle(s, x, y, 6.5, css(0x7a2840));
        circle(s, x + 1, y - 1, 5, css(0xb23a4a));
      }
    });
  });
}

/** Looking down into a gap: layered rock sinking into glowing mist. It fades in from the top, so no edge shows. */
function depthsTexture(scene: Phaser.Scene, theme: ThemeId, w: number): string {
  const p = PALETTES[theme];
  const h = CONFIG.view.height - HORIZON + 26;
  return canvasTexture(scene, `depths-${theme}-${w}`, w, h, (c) => {
    const back = theme === 'sky' ? 0x6a56a0 : theme === 'cube' ? 0x4a5c94 : theme === 'rung' ? 0x4a8a98 : theme === 'spooky' ? 0x2a2760 : mix(p.close, DEEP, 0.3);
    const air = theme === 'ice' ? 0x3f9fc0 : theme === 'town' ? 0xc0508a : theme === 'desert' ? 0xd0687a : theme === 'countryside' ? 0x5ab4b0 : theme === 'sky' ? 0xc48cc4 : theme === 'cube' ? 0x7aa8c8 : theme === 'rung' ? 0x74b8bc : theme === 'spooky' ? 0x5c74c4 : isManor(theme) ? MANOR_AIR[theme] : 0x4fb088;
    c.fillStyle = gradient(c, 0, 0, 0, h, [[0, back, 0], [0.14, back, 0.75], [0.24, back], [0.62, mix(back, air, 0.34)], [1, mix(back, air, 0.6)]]);
    c.fillRect(0, 0, w, h);
    const rand = random(w + 3);
    if (theme === 'sky') {
      // Nothing down there but cloud, soft and deep.
      for (let row = 0; row < 3; row++) {
        for (let x = (row % 2) * 60 - 20, i = 0; x < w + 60; x += 92, i++) {
          cloudHeap(c, x, 88 + row * 34, 150 + rand() * 50, 38 + rand() * 18, mix(0x7a62b0, 0x4c3f88, row / 2), mix(0xe0a8cc, 0x9a7cbc, row / 2), i + row * 9 + 1, true);
        }
        c.fillStyle = css(mix(0x7a62b0, 0x4c3f88, row / 2));
        c.fillRect(0, 87 + row * 34, w, h);
      }
      return grain(c, w, h, 0.08);
    }
    if (isManor(theme)) {
      paintManorDepths(c, theme, w, h, back, air);
      return grain(c, w, h, 0.08);
    }
    if (theme === 'rung') {
      paintRungDepths(c, w, h, back, air);
      return grain(c, w, h, 0.08);
    }
    if (theme === 'cube') {
      // Stacks of blocks going down into a blue shade.
      for (const [row, s, tone] of [[0, 34, 0.42], [1, 44, 0.12]] as const) {
        for (let col = Math.ceil(w / s); col >= -1; col--) {
          const tall = 1 + ((col * 7 + row * 3 + 11) % 3);
          for (let k = 0; k < tall; k++) toyBlock(c, col * s - 6, h - (k + 1) * s + (row ? 26 : 6), s, s, mix(mix([0x6a6cb0, 0x4f86a4, 0x7a5f9c][(((col + k) % 3) + 3) % 3], back, 0.4), air, tone), { bevel: 0.6 });
        }
        c.fillStyle = gradient(c, 0, h * 0.35, 0, h, [[0, air, 0], [1, air, 0.4]]);
        c.fillRect(0, 0, w, h);
      }
      return grain(c, w, h, 0.08);
    }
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
