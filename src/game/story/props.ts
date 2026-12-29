/** Scenery and props only the story scenes need, drawn in code. Stage coordinates. */
import type Phaser from 'phaser';
import type { DecorKind } from '../../levels/types';
import { cottage } from '../art/backdrop';
import { canvasTexture, ellipse, foliage, gradient } from '../art/canvas';
import { homestead, LEAVES } from '../art/countryScenery';
import { cubeHouse, FELT_LEAVES, heap, TOY } from '../art/cubeScenery';
import { decorTexture } from '../art/decorArt';
import { adobe } from '../art/desertScenery';
import { isManor } from '../art/manorKit';
import { MANOR_PIECES, MANOR_PRINT, paintManorHome } from '../art/sceneManor';
import { isOwn, paintStoryHome, PRINTS } from '../art/sceneRungSpooky';
import { capHouse, SAILS, TURF } from '../art/skyScenery';
import { PALETTES, STYLE, lighten, mix, shade } from '../art/style';
import { ground, hills, sky, type Piece } from '../ui/scenery';
import { GROUND, SLIDE, STAGE_WIDTH, type Story } from './data';

const WATER = 0x6fd3f2;
/** Backgrounds carry on this far past the stage, for wide screens. */
const EDGE = 280;

/** Set pieces that stand behind each kind of scene, by theme. They keep clear of the middle, where the story plays. */
export const PIECES: Record<Story['theme'], readonly Piece[]> = {
  ice: [
    { id: 'cabinRock', x: 40, scale: 0.95 }, { id: 'crystals', x: 330, scale: 0.72 }, { id: 'frostTree', x: 700 },
    { id: 'iceArch', x: -210 }, { id: 'crystals', x: 950, flip: true },
  ],
  town: [
    { id: 'balloon', x: 230, scale: 0.8, up: 230 }, { id: 'clockTower', x: 60 }, { id: 'rooftops', x: 360, scale: 0.8 },
    { id: 'domeHall', x: 690 }, { id: 'rooftops', x: -200 }, { id: 'clockTower', x: 930, scale: 0.9 },
  ],
  meadow: [
    { id: 'isle', x: 350, scale: 0.7, up: 180 }, { id: 'treeHouse', x: 40, scale: 0.95 }, { id: 'cliff', x: 720, scale: 0.95 },
    { id: 'treeHouse', x: 960, flip: true }, { id: 'cliff', x: -240 },
  ],
  desert: [
    { id: 'mesaTown', x: 30, scale: 0.95 }, { id: 'sandArch', x: 352, scale: 0.72 }, { id: 'oasisHall', x: 712, scale: 0.95 },
    { id: 'cactusHouse', x: -230 }, { id: 'caravan', x: 1010, scale: 0.9 },
  ],
  countryside: [
    { id: 'kite', x: 290, scale: 0.8, up: 220 }, { id: 'windmill', x: 50, scale: 0.95 }, { id: 'stoneBridge', x: 372, scale: 0.7 }, { id: 'redVillage', x: 730, scale: 0.92 },
    { id: 'greatOak', x: -230 }, { id: 'barn', x: 1050 },
  ],
  sky: [
    { id: 'roseBalloon', x: 290, scale: 0.8, up: 210 }, { id: 'spireHome', x: 40, scale: 0.86 }, { id: 'skyArch', x: 376, scale: 0.62 }, { id: 'isleVillage', x: 704, scale: 0.86 },
    { id: 'fallsIsle', x: -270, scale: 0.9 }, { id: 'balloonDock', x: 1050, scale: 0.9 },
  ],
  cube: [
    { id: 'cubeBalloon', x: 296, scale: 0.75, up: 210 }, { id: 'cubeCastle', x: -10, scale: 0.78 }, { id: 'cubeRainbow', x: 384, scale: 0.66 }, { id: 'cubeTown', x: 706, scale: 0.86 },
    { id: 'cubeOak', x: -290, scale: 0.9 }, { id: 'toyTrain', x: 1060, scale: 0.9 },
  ],
  rung: [
    { id: 'patchKite', x: 300, scale: 0.8, up: 200 }, { id: 'stiltStack', x: 30, scale: 0.74 }, { id: 'tankTower', x: 372, scale: 0.56 }, { id: 'treeDecks', x: 716, scale: 0.8 },
    { id: 'roofTerrace', x: -270, scale: 0.9 }, { id: 'scaffoldTower', x: 1040, scale: 0.9 },
  ],
  spooky: [
    { id: 'batFlock', x: 262, scale: 0.8, up: 230 }, { id: 'crookedManor', x: 30, scale: 0.92 }, { id: 'rootArch', x: 366, scale: 0.6 }, { id: 'pumpkinHouse', x: 716, scale: 0.86 },
    { id: 'owlTree', x: -260, scale: 0.9 }, { id: 'hatTower', x: 1030, scale: 0.95 },
  ],
  ...MANOR_PIECES,
};

/** A round, glossy tube drawn as strokes from dark to light, with a soft shadow. */
function tube(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, width: number, colour: number): void {
  const strokes: [number, number, number][] = [
    [width + 6, shade(colour, 0.68), 0], [width, shade(colour, 0.4), 0], [width * 0.84, shade(colour, 0.16), -width * 0.05],
    [width * 0.62, colour, -width * 0.11], [width * 0.36, lighten(colour, 0.24), -width * 0.19], [width * 0.1, lighten(colour, 0.72), -width * 0.27],
  ];
  for (const [w, paint, lift] of strokes) {
    g.lineStyle(w, paint).lineBetween(x0, y0 + lift, x1, y1 + lift);
    g.fillStyle(paint).fillCircle(x1, y1 + lift, w / 2);
  }
}

/** A waterslide mouth: a tube that the runners dive into. */
function slideMouth(scene: Phaser.Scene, x: number, y: number, colour: number): void {
  scene.add.image(x, y - 40, 'soft-glow').setDisplaySize(300, 260).setTint(0x7fe0ff).setAlpha(0.4);
  const g = scene.add.graphics();
  const arch = (half: number, top: number, paint: number, low = 14): void => {
    g.fillStyle(paint).fillRoundedRect(x - half, y - top, half * 2, top + low, { tl: half, tr: half, bl: 6, br: 6 });
  };
  g.fillStyle(0x0e1038, 0.35).fillEllipse(x, y + 14, 150, 20);
  arch(59, 107, shade(colour, 0.68), 16);
  arch(56, 104, shade(colour, 0.3));
  arch(52, 101, colour);
  arch(46, 96, lighten(colour, 0.3));
  arch(42, 90, shade(colour, 0.45));
  arch(38, 85, shade(colour, 0.78), 10);
  g.fillStyle(0xffffff, 0.65).fillEllipse(x - 34, y - 72, 9, 26);
  g.fillStyle(shade(WATER, 0.25)).fillEllipse(x, y + 8, 86, 20);
  g.fillStyle(WATER).fillEllipse(x, y + 6, 78, 14);
  g.lineStyle(3, lighten(WATER, 0.6)).lineBetween(x - 22, y + 5, x + 4, y + 5).lineBetween(x + 14, y + 9, x + 28, y + 9);
}

/** The tall building, with its door and lamplight at the foot. */
function tower(scene: Phaser.Scene, theme: Story['theme']): void {
  scene.add.image(560, GROUND + 5, decorTexture(scene, theme, 'tower')).setOrigin(0.5, 1).setScale(1.04);
  lightPool(scene, 540, GROUND + 6, 260);
}

function lightPool(scene: Phaser.Scene, x: number, y: number, w: number): void {
  scene.add.image(x, y, 'soft-glow').setDisplaySize(w, w * 0.2).setTint(STYLE.lamplight).setAlpha(0.6);
}

/** Where the stage is. The house and the footprints are dressed to match it. */
let place: Story['theme'] = 'ice';

/** Draws the background of a story. */
export function drawSet(scene: Phaser.Scene, story: Story): void {
  const { theme, set } = story;
  place = theme;
  const atTower = set === 'towerFoot' || set === 'desertTower' || set === 'countrysideTower' || set === 'skyTower' || set === 'cubeTower' || set === 'rungTower' || set === 'spookyTower' || set === 'manorTower';
  const high = set === 'rooftop' || set === 'summit';
  sky(scene, theme, -EDGE, STAGE_WIDTH + EDGE);
  // A big building needs clear sky behind it.
  // From the roof of the Mansion there is no Mansion to see.
  const pieces = PIECES[theme].filter((q) => !(atTower && Math.abs(q.x - 580) <= 200) && !(high && q.id === 'manorWing'));
  hills(scene, theme, high ? 470 : 400, -EDGE, STAGE_WIDTH + EDGE, pieces);
  ground(scene, theme, GROUND, -EDGE, STAGE_WIDTH + EDGE, high);
  if (atTower) tower(scene, theme);
  if (set === 'desert' || set === 'countryside' || set === 'desertTower' || set === 'countrysideTower' || theme === 'sky' || theme === 'cube' || isOwn(theme) || isManor(theme)) dress(scene, theme, set);
  if (high) {
    // Lamp posts light the roof.
    for (const x of [-90, 250, 840]) {
      scene.add.image(x, GROUND + 2, decorTexture(scene, theme, 'lampPost')).setOrigin(0.5, 1);
      scene.add.image(x, GROUND - 105, 'soft-glow').setDisplaySize(180, 180).setTint(STYLE.lamplight).setAlpha(0.55);
      lightPool(scene, x, GROUND + 5, 190);
    }
    slideMouth(scene, SLIDE.x, SLIDE.y, set === 'rooftop' ? 0x3d9bd9 : 0x8a6fd6);
  }
  if (set === 'snow' || set === 'desert' || set === 'countryside' || set === 'sky' || set === 'cube' || set === 'rung' || set === 'spooky' || set === 'manor') {
    // The end of the waterslide the hero rode in on.
    const g = scene.add.graphics();
    tube(g, -EDGE, 40, 68, 196, 52, 0x3d9bd9);
    g.fillStyle(shade(0x3d9bd9, 0.68)).fillEllipse(78, 199, 46, 56);
    g.fillStyle(lighten(0x3d9bd9, 0.35)).fillEllipse(79, 199, 41, 51);
    g.fillStyle(shade(0x3d9bd9, 0.76)).fillEllipse(81, 200, 32, 42);
    g.fillStyle(WATER).fillEllipse(83, 214, 24, 12);
  }
}

/** Decor at the sides of the stage, well clear of where the story plays. */
function dress(scene: Phaser.Scene, theme: Story['theme'], set: Story['set']): void {
  const put = (kind: DecorKind, x: number, scale = 1): void => {
    scene.add.image(x, GROUND + 3, decorTexture(scene, theme, kind)).setOrigin(0.5, 1).setScale(scale);
  };
  const near: Partial<Record<Story['set'], [DecorKind, number, number?][]>> = {
    desert: [['palm', -120, 1.25], ['pot', -30], ['cactus', 24, 0.9], ['palm', 700, 1.2], ['rock', 640], ['scrub', 790], ['tent', 900]],
    desertTower: [['palm', -110, 1.25], ['rug', 16], ['pot', 392, 0.9], ['scrub', 720], ['palm', 800, 1.3]],
    countryside: [['oak', -150], ['fence', -20], ['flowerBed', 24, 0.8], ['fence', 660], ['appleTree', 716, 1.1], ['hedge', 850], ['haystack', 960]],
    countrysideTower: [['appleTree', -110, 1.1], ['flowerBed', 10], ['well', 370, 0.95], ['fence', 740], ['oak', 860]],
    sky: [['skyTree', -140, 1.15], ['pinwheels', -20], ['cloudTuft', 30, 0.8], ['windsock', 680], ['skyRock', 756], ['skyTree', 856, 1.2], ['birdPerch', 980]],
    skyTower: [['skyTree', -110, 1.15], ['skyRock', 20], ['pinwheels', 372, 0.9], ['windsock', 744], ['skyTree', 850, 1.2]],
    cube: [['blockTree', -130, 1.2], ['blockFlower', -30], ['dotBlock', 30, 0.8], ['blockStack', 668, 0.8], ['blockTree', 752, 1.1], ['blockBush', 850], ['spinningTop', 930]],
    cubeTower: [['blockTree', -110, 1.2], ['blockFlower', 14], ['blockStack', 372, 0.8], ['toyFlag', 742], ['blockTree', 838, 1.2]],
    rung: [['pottedTree', -130, 1.2], ['flowerBox', -30], ['crateStack', 24, 0.7], ['clothesLine', 706, 0.9], ['pottedTree', 838, 1.25], ['roofGarden', 960]],
    rungTower: [['pottedTree', -110, 1.2], ['flowerBox', 10], ['crateStack', 384, 0.8], ['signalFlag', 734], ['stiltHouse', 850]],
    spooky: [['twistyTree', -140, 1.1], ['glowshrooms', -40, 0.8], ['pumpkin', 24, 0.7], ['wonkyFence', 672, 0.9], ['lanternLit', 760], ['bareTree', 862, 1.15], ['patchScarecrow', 980]],
    spookyTower: [['twistyTree', -110, 1.1], ['pumpkin', 14, 0.8], ['owlPost', 372, 0.85], ['lanternLit', 742], ['bareTree', 842, 1.15]],
    manor: [['topiary', -110, 1.1], ['stoneUrn', -20, 0.8], ['gardenLamp', 660], ['topiary', 740, 1.1], ['gargoyle', 860], ['ivyTrellis', 980]],
    manorTower: [['topiary', -90, 1.1], ['stoneUrn', 14, 0.8], ['gardenLamp', 372], ['stoneUrn', 742], ['topiary', 850, 1.2]],
  };
  for (const [kind, x, scale] of near[set] ?? []) put(kind, x, scale);
}

/** A trail of footprints leading to the right from x, y. */
export function prints(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(place === 'desert' ? 0x9a4a56 : place === 'countryside' ? 0x2c6a34 : place === 'sky' ? 0x2c6a5c : place === 'cube' ? 0x2f7470 : isOwn(place) ? PRINTS[place] : isManor(place) ? MANOR_PRINT : 0x3f6fb8);
  for (let i = 0; i < 9; i++) g.fillEllipse(i * 34, (i % 2) * 8, 20, 9);
  return scene.add.container(0, 0, [g]);
}

/** A little house far away, with smoke. */
export function house(scene: Phaser.Scene): Phaser.GameObjects.Container {
  const ownHome = place === 'desert' || place === 'countryside' || place === 'sky' || place === 'cube' || isOwn(place) || isManor(place);
  const p = PALETTES[ownHome ? place : 'ice'];
  // The new worlds have no snow bank for it, so their house stands on a rise of its own that reaches down to the ground.
  const [w, h] = ownHome ? [230, 202] : [130, 120];
  const key = canvasTexture(scene, ownHome ? `story-house-${place}` : 'story-house', w, h, (c) => {
    if (isOwn(place)) return paintStoryHome(c, place, w, h);
    if (isManor(place)) return paintManorHome(c, w, h);
    if (place === 'cube') {
      // Three steps of blocks, with a block house on top.
      heap(c, 118, h, 28, [8, 6, 4], (col, row) => FELT_LEAVES[(col * 3 + row) % 4], { felt: true });
      cubeHouse(c, 88, 118, 20, 3, 2, TOY.cream, TOY.rose, p.warm, 1);
      return;
    }
    if (ownHome) {
      const [lit, low] = place === 'desert' ? [0xf0b088, 0x9a5474] : place === 'sky' ? [0xa0dc78, 0x2f6a78] : [0x9ad850, 0x23704a];
      const slope = (shift: number, top: number): void => {
        c.beginPath();
        c.moveTo(0, h);
        c.bezierCurveTo(62 + shift, h - 14, 58 + shift, top, 115 + shift, top);
        c.bezierCurveTo(172 + shift, top, 168 + shift, h - 14, w, h);
        c.closePath();
      };
      slope(0, 110);
      c.fillStyle = gradient(c, 30, 0, 200, 0, [[0, low], [0.5, mix(lit, low, 0.45)], [1, lit]]);
      c.fill();
      // A nearer fold in shade, then bushes or stones at the foot.
      slope(-26, 150);
      c.fillStyle = gradient(c, 0, 150, 0, h, [[0, mix(lit, low, 0.5)], [1, low]]);
      c.fill();
      if (place === 'desert') {
        for (const [x, y, r] of [[64, 192, 9], [82, 196, 6], [158, 190, 7]] as const) ellipse(c, x, y, r * 1.4, r, gradient(c, x - r, 0, x + r, 0, [[0, 0x6a3460], [1, 0xe09a78]]));
      } else foliage(c, [[74, 122, 8], [156, 124, 9], [168, 146, 9], [58, 176, 11], [76, 184, 11], [148, 184, 12], [170, 188, 11]], place === 'sky' ? TURF : LEAVES, 8, 2.8);
      if (place === 'desert') adobe(c, 80, 118, 70, 58, { wall: 0xb8685e, rim: 0xffc088, warm: p.warm, lit: 1 }, 6, true);
      else if (place === 'sky') {
        capHouse(c, 104, 118, 46, 40, SAILS[2], p.warm);
        capHouse(c, 142, 119, 28, 26, SAILS[0], p.warm, false);
      } else homestead(c, 84, 118, 62, 46, { wall: 0xf6e8cc, roof: 0xc04e3e, timber: 0x8a5a44, paint: 0x2f86a8 }, 6, 0, true);
      return;
    }
    cottage(c, 34, 116, 62, 42, { wall: 0x7a4c44, roof: 0x39306a, warm: p.warm, rim: 0x9ac4ee, snow: 0xe6f2ff, lit: 1 }, 6);
  });
  const smoke = [[14, -86, 0.6], [26, -102, 0.8], [42, -120, 1]].map(([x, y, k]) => scene.add.image(x, y, 'smoke').setScale(k).setAlpha(0.7));
  const light = scene.add.image(0, -22, 'soft-glow').setDisplaySize(170, 130).setTint(STYLE.lamplight).setAlpha(0.5);
  return scene.add.container(0, 0, [light, ...smoke, scene.add.image(0, 4, key).setOrigin(0.5, ownHome ? 120 / h : 1)]);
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
  g.lineStyle(5, 0xffffff, 0.55);
  for (let i = 0; i < 3; i++) {
    if (climbing) g.lineBetween(x - 22 + i * 22, y + 8, x - 22 + i * 22, y + 40 + i * 6);
    else g.lineBetween(x - facing * 44, y - 20 - i * 22, x - facing * (80 + i * 8), y - 20 - i * 22);
  }
}
