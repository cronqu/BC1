/** Scenery and props only the story scenes need, drawn in code. Stage coordinates. */
import type Phaser from 'phaser';
import { PALETTES, STYLE, lighten, shade } from '../art/style';
import { ground, hills, sky } from '../ui/scenery';
import { GROUND, SLIDE, STAGE_WIDTH, type Story } from './data';

const WATER = 0x6fd3f2;
/** Backgrounds carry on this far past the stage, for wide screens. */
const EDGE = 280;

/** A waterslide mouth: a tube that the runners dive into. */
function slideMouth(scene: Phaser.Scene, x: number, y: number, colour: number): void {
  const g = scene.add.graphics();
  g.fillStyle(colour).fillRoundedRect(x - 56, y - 104, 112, 118, { tl: 56, tr: 56, bl: 6, br: 6 });
  g.lineStyle(STYLE.outline, STYLE.ink).strokeRoundedRect(x - 56, y - 104, 112, 118, { tl: 56, tr: 56, bl: 6, br: 6 });
  g.fillStyle(shade(colour, 0.5)).fillRoundedRect(x - 38, y - 84, 76, 96, { tl: 38, tr: 38, bl: 4, br: 4 });
  g.fillStyle(WATER).fillEllipse(x, y + 8, 82, 18);
  g.lineStyle(3, lighten(WATER, 0.6)).lineBetween(x - 22, y + 6, x + 4, y + 6).lineBetween(x + 14, y + 11, x + 28, y + 11);
}

function tower(scene: Phaser.Scene, theme: Story['theme']): void {
  const p = PALETTES[theme];
  const g = scene.add.graphics();
  g.fillStyle(p.stone).fillRect(470, 40, 180, GROUND - 40);
  g.fillStyle(shade(p.stone)).fillRect(618, 40, 32, GROUND - 40);
  g.lineStyle(STYLE.outline, shade(p.stone, 0.45)).strokeRect(470, 40, 180, GROUND - 40);
  g.fillStyle(p.block).fillRoundedRect(454, 26, 212, 26, 8);
  g.fillStyle(p.accent);
  for (let y = 76; y < GROUND - 110; y += 62) for (let x = 488; x < 610; x += 46) g.fillRoundedRect(x, y, 24, 34, 10);
  g.fillStyle(shade(p.wood)).fillRoundedRect(512, GROUND - 76, 56, 76, { tl: 26, tr: 26, bl: 0, br: 0 });
}

function rooftops(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  const p = PALETTES.town;
  for (let x = -EDGE, i = 0; x < STAGE_WIDTH + EDGE; x += 118, i++) {
    const top = 320 + ((i * 47) % 60);
    g.fillStyle(lighten(p.stone, 0.25)).fillRect(x, top, 100, GROUND - top);
    g.fillStyle(lighten(p.block, 0.3)).fillTriangle(x - 8, top, x + 108, top, x + 50, top - 36);
  }
}

function roofFloor(scene: Phaser.Scene, theme: Story['theme']): void {
  const p = PALETTES[theme];
  const g = scene.add.graphics();
  const height = scene.scale.height;
  g.fillStyle(p.stone).fillRect(-EDGE, GROUND, STAGE_WIDTH + EDGE * 2, height - GROUND);
  g.fillStyle(p.block).fillRect(-EDGE, GROUND, STAGE_WIDTH + EDGE * 2, 18);
  g.lineStyle(STYLE.outline, STYLE.ink).lineBetween(-EDGE, GROUND, STAGE_WIDTH + EDGE, GROUND);
  g.lineStyle(3, shade(p.stone, 0.2));
  for (let x = -EDGE + 30; x < STAGE_WIDTH + EDGE; x += 90) g.lineBetween(x, GROUND + 44, x + 50, GROUND + 44);
}

/** Draws the background of a story. */
export function drawSet(scene: Phaser.Scene, story: Story): void {
  const { theme, set } = story;
  sky(scene, theme, -EDGE, STAGE_WIDTH + EDGE);
  if (set === 'rooftop') rooftops(scene);
  else hills(scene, theme, set === 'summit' ? 450 : 390, -EDGE, STAGE_WIDTH + EDGE);
  if (set === 'towerFoot') tower(scene, theme);
  if (set === 'rooftop' || set === 'summit') {
    roofFloor(scene, set === 'rooftop' ? 'town' : theme);
    slideMouth(scene, SLIDE.x, SLIDE.y, set === 'rooftop' ? 0x3d9bd9 : 0x8a6fd6);
  } else ground(scene, theme, GROUND, -EDGE, STAGE_WIDTH + EDGE);
  if (set === 'snow') {
    // The end of the waterslide the hero rode in on.
    const g = scene.add.graphics();
    g.lineStyle(58, STYLE.ink).lineBetween(-EDGE, 40, 68, 196);
    g.lineStyle(50, 0x3d9bd9).lineBetween(-EDGE, 40, 68, 196);
    g.fillStyle(0x3d9bd9).fillCircle(68, 196, 27);
    g.lineStyle(STYLE.outline, STYLE.ink).strokeCircle(68, 196, 28);
    g.fillStyle(shade(0x3d9bd9, 0.5)).fillCircle(74, 199, 19);
  }
}

/** A trail of footprints leading to the right from x, y. */
export function prints(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(0x2c4a75);
  for (let i = 0; i < 9; i++) g.fillEllipse(i * 34, (i % 2) * 8, 20, 9);
  return scene.add.container(0, 0, [g]);
}

/** A little house far away, with smoke. */
export function house(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(0x8a5a2b).fillRect(-30, -40, 60, 40);
  g.fillStyle(0xf4f8ff).fillTriangle(-40, -38, 40, -38, 0, -70);
  g.lineStyle(3, STYLE.ink).strokeRect(-30, -40, 60, 40).strokeTriangle(-40, -38, 40, -38, 0, -70);
  g.fillStyle(0xffe27a).fillRect(-20, -30, 14, 14);
  g.fillStyle(0x6b4a2b).fillRect(16, -68, 10, 18);
  g.fillStyle(0xffffff, 0.85).fillCircle(24, -82, 9).fillCircle(34, -96, 12).fillCircle(48, -110, 15);
  return scene.add.container(0, 0, [g]);
}

/** Drifting snowflakes, redrawn each frame from the time passed. */
export function snow(g: Phaser.GameObjects.Graphics, t: number, width: number): void {
  g.clear().fillStyle(0xffffff, 0.9);
  for (let i = 0; i < 45; i++) {
    const x = ((i * 137 + Math.sin(t / 700 + i) * 22 + t * 0.012) % width) - (width - STAGE_WIDTH) / 2;
    const y = (i * 71 + t * (0.025 + (i % 4) * 0.008)) % 540;
    g.fillCircle(x, y, 2 + (i % 3));
  }
}

/** Short lines trailing someone who is dashing. */
export function speedLines(g: Phaser.GameObjects.Graphics, x: number, y: number, climbing: boolean, facing: number): void {
  g.lineStyle(5, STYLE.ink, 0.45);
  for (let i = 0; i < 3; i++) {
    if (climbing) g.lineBetween(x - 22 + i * 22, y + 8, x - 22 + i * 22, y + 40 + i * 6);
    else g.lineBetween(x - facing * 44, y - 20 - i * 22, x - facing * (80 + i * 8), y - 20 - i * 22);
  }
}
