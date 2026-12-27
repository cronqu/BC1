/**
 * Development only, called by devHooks.ts, so builds drop it: Maya in every pose along the start of "test:dog-art",
 * and Maya behind her cover, then beside the hero, in "test:dog-art-cover-...".
 */
import Phaser from 'phaser';
import { FONT } from '../shared';
import { HeroView } from '../player/HeroView';
import { session } from '../session';
import { coinBurst, MAYA, mayaIconTexture, mayaPawTexture, MayaView, riderSeat, starPoof, type MayaAction } from './companionArt';
import { MAYA_COVER, mayaCoverRustle, mayaCoverTexture, woofMarkRise, woofMarkTexture } from './companionCovers';
import { ensureHeroTextures } from './heroArt';
import type { ThemeId } from './style';

const G = 420;
type Pose = [label: string, x: number, action: MayaAction, facing: 1 | -1, speed: number, up?: number];

const ALONE: Pose[] = [
  ['waiting', 260, 'wait', 1, 0], ['hero near', 390, 'greet', -1, 0], ['bark', 590, 'bark', 1, 0], ['trot', 740, 'trot', -1, 150], ['stand', 900, 'stand', 1, 0],
];
const RIDING: Pose[] = [
  ['ride: stand', 1070, 'stand', 1, 0], ['ride: run', 1230, 'run', 1, 250], ['ride: run', 1450, 'run', -1, 250],
  ['ride: jump', 1600, 'jump', 1, 0, 60], ['ride: fall', 1780, 'fall', -1, 0, 20], ['ride: climb', 1930, 'climb', 1, 120, 30], ['ride: climb', 2110, 'climb', -1, 120, 30],
];

/** What belongs in a "test:dog-art" level, by its id. */
export function showMayaArt(scene: Phaser.Scene, id: string, theme: ThemeId): void {
  if (id === 'test:dog-art') showMayaPoses(scene, theme);
  if (id.startsWith('test:dog-art-cover')) showMayaCover(scene, theme);
}

const BARK_EVERY = 2200;

/** Maya hidden on a ledge at x 510, barking, and out in the open at x 780, with the hero starting between them. */
function showMayaCover(scene: Phaser.Scene, theme: ThemeId): void {
  const K = MAYA_COVER;
  const spot = { x: 510, y: G - 92 }; // on the ledge of the fixture
  const [hidden, out] = [new MayaView(scene, theme), new MayaView(scene, theme)];
  const cover = scene.add.image(spot.x, spot.y, mayaCoverTexture(scene, theme)).setOrigin(K.originX, K.originY).setDepth(14.6);
  const mark = scene.add.image(spot.x, spot.y, woofMarkTexture(scene)).setDepth(20.4);
  let clock = 0;
  const update = (_time: number, ms: number): void => {
    clock = (clock + ms) % BARK_EVERY;
    hidden.show(ms, { action: clock < 400 ? 'bark' : 'wait', x: spot.x + K.dogX, y: spot.y + K.dogY, facing: 1, depth: 14.5 });
    out.show(ms, { action: 'wait', x: 780, y: G, facing: -1, depth: 14.5 });
    const r = mayaCoverRustle(clock);
    cover.setPosition(spot.x + r.x, spot.y).setAngle(r.angle).setScale(r.scaleX, r.scaleY);
    const m = woofMarkRise(clock);
    mark.setPosition(spot.x, spot.y - K.markY + m.y).setScale(m.scale).setAlpha(m.alpha);
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}

function showMayaPoses(scene: Phaser.Scene, theme: ThemeId): void {
  const words = (text: string, x: number, y: number): void => {
    scene.add.text(x, y, text, { fontFamily: FONT, fontSize: '14px', color: '#ffffff', stroke: '#1d2433', strokeThickness: 4 }).setOrigin(0.5, 0).setDepth(30);
  };
  const leg = ensureHeroTextures(scene, session.state.hero).leg;
  const cast = [...ALONE, ...RIDING].map((pose, i) => {
    words(pose[0], pose[1], G + 14);
    return { pose, maya: new MayaView(scene, theme), hero: i < ALONE.length ? null : new HeroView(scene) };
  });
  [72, 60, 48].forEach((size, i) => scene.add.image(230 + i * 90, 210, mayaIconTexture(scene, size)).setDepth(30));
  scene.add.image(490, 210, mayaPawTexture(scene, 28)).setDepth(30);
  let clock = 1400;
  const update = (_time: number, ms: number): void => {
    for (const { pose: [, x, action, facing, speed, up = 0], maya, hero } of cast) {
      const y = G - up;
      maya.show(ms, { action, x, y, facing, speed, riderLeg: hero ? leg : undefined });
      hero?.update(ms, { x, feetY: y - riderSeat(action), vx: 0, vy: 0, facing, onGround: true, onLadder: false, seated: true });
    }
    clock += ms;
    if (clock < 1500) return;
    clock = 0;
    starPoof(scene, 1345, 200);
    coinBurst(scene, 1345, 200, 10, () => ({ x: 1230, y: G - MAYA.seat - 30 }));
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
