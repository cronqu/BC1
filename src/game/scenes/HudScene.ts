/** Score, lives, pause, messages, touch buttons and the portrait notice. */
import { mayaIconTexture } from '../art/companionArt';
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { STYLE } from '../art/style';
import { audio } from '../audio';
import { go, SCENE } from '../flow';
import { input, touchSource } from '../input';
import { session, type SavedInfo } from '../session';
import { EVENTS, FONT, ui, type HintId } from '../shared';
import { BAR, raceBarBox, RaceOverlay } from '../level/race/RaceOverlay';
import { controlSizes } from '../../rules/panels';
import { framePicture, picture, PICTURE_EVENT, shownScale, touchOn } from '../ui/picture';
import { PortalPanel } from '../ui/PortalPanel';
import { SettingsPanel } from '../ui/SettingsPanel';
import { ElevatorPanel } from '../ui/ElevatorPanel';
import type { ElevatorChoice } from '../level/manor';
import { manorSecrets } from '../level/manorLevels';
import { TouchControls, type Pad, type TouchButton } from '../ui/TouchControls';
import { bevel, faceTexture } from '../ui/widgets';
import { stickerTexture } from '../art/secretArt';
import { tennisBallTexture } from '../art/breakArt';
import { badgeTexture } from '../art/powerUpArt';
import { cheeseTexture, treatTexture } from '../art/treatArt';
import { POWER_UP_WORDS } from '../level/powerUps';
import type { PowerUpId } from '../../rules/powerUps';
import type { LevelScene } from './LevelScene';
import { reducedMotion } from '../motion';

const INK = 0x1d2433;
/** Where the score and lives pill ends. */
const SCORE_PILL = { right: 300, bottom: 58 };
/** The size of Maya mode's countdown. */
const RIDE_W = 176;
const RIDE_H = 54;
/** Where its words start, from the left end; and the clear space between them and the tennis ball. */
const RIDE_TEXT_X = 56;
const RIDE_BALL_GAP = 10;
/** The tennis ball beside the score while one is held, and on the ride's countdown while it is in use. */
const BALL = { held: 34, riding: 28 };

const HINTS: Record<HintId, { keys: string; touch: string }> = {
  ladderSlide: { keys: 'This ladder slides. Hop on!', touch: 'This ladder slides. Hop on!' },
  ladderRoll: { keys: 'This ladder rolls up. Wait for it.', touch: 'This ladder rolls up. Wait for it.' },
  dark: { keys: 'Your lantern lights the way.', touch: 'Your lantern lights the way.' },
  lantern: { keys: 'Lanterns keep ghosts away.', touch: 'Lanterns keep ghosts away.' },
  ghost: { keys: 'Ghosts can only bump you when they glow. Wait, then go!', touch: 'Ghosts can only bump you when they glow. Wait, then go!' },
  quicksand: { keys: 'Quicksand! Keep jumping to get out', touch: 'Quicksand! Keep jumping to get out' },
  storm: { keys: 'A sandstorm is coming! Hide behind a rock.', touch: 'A sandstorm is coming! Hide behind a rock.' },
  move: { keys: 'Arrow keys or A and D to move', touch: 'Use the pad to move' },
  jump: { keys: 'Space to jump. Hold for a higher jump', touch: 'Tap the big button to jump. Hold for higher' },
  climb: { keys: 'Up and Down (or W and S) to climb', touch: 'Push up or down on the pad to climb' },
  ice: { keys: 'Ice is slippery. Let go early to stop', touch: 'Ice is slippery. Let go early to stop' },
  crumble: { keys: 'That floor cracks. Keep moving!', touch: 'That floor cracks. Keep moving!' },
  glide: { keys: 'Hold jump (Space) to glide', touch: 'Hold the jump button to glide' },
  // The Mansion's kitchen: slippery like ice, but it is soap.
  mopped: { keys: 'Wet floor! Let go early to stop', touch: 'Wet floor! Let go early to stop' },
  // The thief's call is waiting for Maya (rules/companion.ts). The level says when: once in each visit.
  maya: { keys: CONFIG.companion.waitHint.world, touch: CONFIG.companion.waitHint.world },
  mayaManor: { keys: CONFIG.companion.waitHint.mansion, touch: CONFIG.companion.waitHint.mansion },
};

const isWaitHint = (id: HintId | undefined): boolean => id === 'maya' || id === 'mayaManor';

/** Saves can happen before the HUD is running (entering a world), so note them as they come. */
let unseenSave: SavedInfo | null = null;
let failureShown = false;
session.onSaved((info) => {
  if (info.kind !== 'auto' || !info.ok) unseenSave = info;
});

const CANNOT_SAVE = 'Progress cannot be saved in this browser';

const agoText = (ms: number): string => {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'less than a minute ago';
  return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
};

interface Message {
  box: Phaser.GameObjects.Container;
  msLeft: number;
  id?: HintId;
}

/** What is held for Maya, said in the pause menu. Null with nothing held. */
function bagLine(): string | null {
  const { treats, cheese } = session.state.shop;
  const held = [treats ? `${treats} dog treat${treats > 1 ? 's' : ''}` : '', cheese ? 'a wheel of cheese' : ''].filter(Boolean);
  return held.length ? `Saved for Maya: ${held.join(' and ')}.` : null;
}

const MENU_FACE = { plain: 0x3a4474, chosen: 0x2f9e55 } as const;

const menuFace = (scene: Phaser.Scene, w: number, h: number, chosen: boolean): string =>
  faceTexture(scene, w, h, 16, chosen ? MENU_FACE.chosen : MENU_FACE.plain, { gloss: true, line: chosen ? 0xffffff : 0xa9b0d6, lineWidth: chosen ? 4 : 2 });

export class HudScene extends Phaser.Scene {
  isTouch = false;
  private controls!: TouchControls;

  private score!: Phaser.GameObjects.Text;
  private lives!: Phaser.GameObjects.Text;
  private hint: Message | null = null;
  private toast: Message | null = null;
  private hintQueue: HintId[] = [];
  private seenHints = new Set<HintId>();
  private overlay: Phaser.GameObjects.Container | null = null;
  private targetShown = false;
  private notice!: HTMLDivElement;
  private portrait = false;
  private note: Message | null = null;
  private banner: Message | null = null;
  private seenLevel = 0;
  private reminderMs = 0;
  private menuIndex = 0;
  private menuFaces: ((selected: boolean) => void)[] = [];
  private menuSub: Phaser.GameObjects.Text | null = null;
  private menuStatus: Phaser.GameObjects.Text | null = null;
  private race!: RaceOverlay;
  private portalPanel: PortalPanel | null = null;
  /** The Mansion: the elevator's number pad, and the floor the hero is on. */
  private elevatorPanel: ElevatorPanel | null = null;
  /** Opened from the pause menu: the game stays paused behind it. */
  private settingsPanel: SettingsPanel | null = null;
  private floorPill: Phaser.GameObjects.Container | null = null;
  /** The banner for a power-up just gained, and the badges of those working. */
  private power: Message | null = null;
  private badgeList: { id: PowerUpId; image: Phaser.GameObjects.Image }[] = [];
  /** What is held for Maya from the treat shop: a small pill after the badges. Its name says what it shows. */
  private heldPill: Phaser.GameObjects.Container | null = null;
  private heldRight = 0;
  private heldBall: Phaser.GameObjects.Image | null = null;

  /** Maya mode's countdown: her face in a ring that empties, and the seconds left. */
  private ridePill: { box: Phaser.GameObjects.Container; ring: Phaser.GameObjects.Graphics; count: Phaser.GameObjects.Text; label: Phaser.GameObjects.Text; w: number } | null = null;

  constructor() {
    super('Hud');
  }

  // ----- Time travel portal -----

  get portalOpen(): boolean {
    return this.portalPanel !== null;
  }

  /** Shows the portal panel and holds the whole level still until it closes. */
  openPortal(): void {
    if (this.portalPanel || ui.paused || ui.outOfLives) return;
    this.scene.pause(SCENE.level);
    touchSource.clear();
    input.clearEdges();
    for (const message of [this.hint, this.toast, this.note, this.banner, this.power]) message?.box.setVisible(false);
    this.portalPanel = new PortalPanel(this, () => this.closePortal(), () => this.portrait);
  }

  private closePortal(): void {
    this.dropPortalPanel();
    for (const message of [this.hint, this.toast, this.note, this.banner, this.power]) message?.box.setVisible(true);
    input.clearEdges(); // the key that closed the panel does nothing else
    if (!this.portrait) this.scene.resume(SCENE.level);
  }

  private dropPortalPanel(): void {
    this.portalPanel?.destroy();
    this.portalPanel = null;
  }

  /** What the portal panel shows, for the development test hooks. */
  get portalView() {
    return this.portalPanel?.snapshot() ?? null;
  }

  // ----- The Mansion's elevator -----

  get elevatorOpen(): boolean {
    return this.elevatorPanel !== null;
  }

  /** Shows the number pad and holds the level still. `picked` gets the choice once it closes. */
  openElevator(picked: (choice: ElevatorChoice) => void): void {
    if (this.elevatorPanel || this.portalPanel || ui.paused || ui.outOfLives) return;
    this.scene.pause(SCENE.level);
    touchSource.clear();
    input.clearEdges();
    for (const message of [this.hint, this.toast, this.note, this.banner, this.power]) message?.box.setVisible(false);
    this.elevatorPanel = new ElevatorPanel(
      this,
      (choice) => {
        this.dropElevatorPanel();
        for (const message of [this.hint, this.toast, this.note, this.banner, this.power]) message?.box.setVisible(true);
        input.clearEdges(); // the key that closed the pad does nothing else
        if (!this.portrait) this.scene.resume(SCENE.level);
        if (choice) picked(choice);
      },
      () => this.portrait,
    );
  }

  private dropElevatorPanel(): void {
    this.elevatorPanel?.destroy();
    this.elevatorPanel = null;
  }

  /** What the number pad shows, for the development test hooks. */
  get elevatorView() {
    return this.elevatorPanel?.snapshot() ?? null;
  }

  /** "Floor 42" under the score, for as long as the hero is on a floor. */
  private refreshFloor(): void {
    const level = (this.scene.get(SCENE.level) as LevelScene).level;
    const floor = level?.mansion?.floor ? session.state.mansion.currentFloor : null;
    const words = floor === null ? '' : `Floor ${floor}`;
    if ((this.floorPill?.name ?? '') === words) return;
    this.floorPill?.destroy();
    this.floorPill = null;
    if (!words) return;
    this.floorPill = this.pill(words, 0, 0xd9f4ff, '20px').setName(words);
    this.floorPill.setPosition(14 + this.floorPill.getBounds().width / 2, 82);
  }

  /** The floor pill's words, for the development test hooks. */
  get floorWords(): string {
    return this.floorPill?.name ?? '';
  }

  /** What can be pressed on screen, and where. */
  get buttons(): TouchButton[] {
    return this.controls?.buttons ?? [];
  }

  /** The four-way pad, for the development test hooks. */
  get pad(): Pad | null {
    return this.controls?.pad ?? null;
  }

  /** The pause menu, for the development test hooks. */
  get menu(): { index: number; status: string } {
    return { index: this.menuIndex, status: this.menuStatus?.text ?? '' };
  }

  /** The pause menu's line under "Paused", for the development test hooks. */
  get pauseLine(): string {
    return this.overlay && ui.paused ? (this.menuSub?.text ?? '') : '';
  }

  /** The pause menu's secrets line, for the development test hooks. */
  get secretsLine(): { text: string; x: number; y: number; w: number; h: number } | null {
    const line = this.overlay?.getByName('secrets-line') as Phaser.GameObjects.Text | null | undefined;
    if (!line) return null;
    const b = line.getBounds();
    return { text: line.text, x: b.x, y: b.y, w: b.width, h: b.height };
  }

  // ----- Settings -----

  private openSettings(): void {
    if (!ui.paused || this.settingsPanel) return;
    this.overlay?.setVisible(false);
    this.settingsPanel = new SettingsPanel(this, () => this.closeSettings(), () => this.portrait);
  }

  private closeSettings(): void {
    this.dropSettingsPanel();
    this.overlay?.setVisible(true);
    input.clearEdges(); // the key that closed the panel does nothing else
  }

  private dropSettingsPanel(): void {
    this.settingsPanel?.destroy();
    this.settingsPanel = null;
  }

  /** What the settings panel shows, for the development test hooks. */
  get settingsView() {
    return this.settingsPanel?.snapshot() ?? null;
  }

  /** Race HUD placement, for the development test hooks. */
  get raceBoxes() {
    return this.race.boxes;
  }

  /** Where the messages are on screen now, for the development test hooks. */
  get messageBoxes(): { name: string; x: number; y: number; w: number; h: number; alpha: number }[] {
    const list = { note: this.note, banner: this.banner, toast: this.toast, hint: this.hint, power: this.power };
    return Object.entries(list).flatMap(([name, m]) => {
      if (!m || !m.box.visible) return [];
      const b = m.box.getBounds();
      return [{ name, x: b.x, y: b.y, w: b.width, h: b.height, alpha: m.box.alpha }];
    });
  }

  /** Text of the small notes and banner showing now, for the development test hooks. */
  get messages(): { note: string; banner: string; toast: string; hint: string; power: string } {
    const text = (m: Message | null): string =>
      (m?.box.list.find((o) => o instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text | undefined)?.text ?? '';
    return { note: text(this.note), banner: text(this.banner), toast: text(this.toast), hint: text(this.hint), power: text(this.power) };
  }

  create(): void {
    // The scene object is reused after leaving for a menu, so start from a clean slate.
    this.hint = this.toast = this.note = this.banner = this.power = null;
    this.badgeList = [];
    this.heldPill = null;
    this.heldRight = 0;
    this.heldBall = null;
    this.overlay = null;
    this.portalPanel = null;
    this.elevatorPanel = null;
    this.settingsPanel = null;
    this.floorPill = null;
    this.ridePill = null;
    this.menuStatus = null;
    this.menuFaces = [];
    this.hintQueue = [];
    this.targetShown = false;
    this.portrait = false;
    this.seenLevel = 0;
    this.reminderMs = 0;
    ui.paused = false;

    this.isTouch = touchOn();
    framePicture(this); // everything here is laid out on the picture, not the panels
    // Only add the extra fingers once: the input manager outlives the scene.
    const extra = CONFIG.touch.pointers + 1 - (this.input.manager.pointers.length - 1);
    if (extra > 0) this.input.addPointer(extra);

    bevel(this, 14, 12, 286, 46, 23, 0xf4efff, { alpha: 0.95, line: INK });
    this.add.image(40, 35, 'coin').setScale(1.25);
    this.add.image(218, 36, 'heart');
    const style = { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#1d2433' };
    this.score = this.add.text(62, 35, '', style).setOrigin(0, 0.5);
    this.lives = this.add.text(240, 35, '', style).setOrigin(0, 0.5);
    this.refresh();
    const stop = session.onChange(() => this.refresh());

    this.controls = new TouchControls(this.scene.get(SCENE.pads));
    this.buildNotice();
    this.race = new RaceOverlay(this);

    const events = this.game.events;
    this.removeGameListeners(); // never two of each, however the scene was restarted
    events.on(EVENTS.hint, this.queueHint, this);
    events.on(EVENTS.toast, this.showToast, this);
    events.on(EVENTS.outOfLives, this.showOutOfLives, this);
    events.on(EVENTS.powerUp, this.showPowerUp, this);
    events.on(EVENTS.ride, this.showRide, this);

    events.on(PICTURE_EVENT, this.layout, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (ui.paused) return;
      if (p.wasTouch) return this.controls.down(p);
      const pause = this.controls.button('pause');
      const onPause = Phaser.Math.Distance.Between(p.x, p.y, pause.x, pause.y) <= pause.r + CONFIG.touch.gap / 2;
      if (pause.visible && onPause && !ui.outOfLives) this.setPaused(true);
    });
    const onHidden = (): void => {
      if (document.hidden && !ui.paused && !this.portrait && !this.portalPanel && !this.elevatorPanel) this.setPaused(true);
    };
    const onKey = (e: KeyboardEvent): void => this.menuKey(e);
    const onResize = (): void => this.checkOrientation();
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stop();
      this.dropPortalPanel();
      this.dropElevatorPanel();
      this.dropSettingsPanel();
      this.removeGameListeners();
      this.race.destroy();
      this.game.events.off(PICTURE_EVENT, this.layout, this);
      this.controls.destroy();
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      this.notice.remove();
      audio.setPaused(false);
      touchSource.clear();
      ui.paused = false;
    });
    this.layout();
  }

  private removeGameListeners(): void {
    const events = this.game.events;
    events.off(EVENTS.hint, this.queueHint, this);
    events.off(EVENTS.toast, this.showToast, this);
    events.off(EVENTS.outOfLives, this.showOutOfLives, this);
    events.off(EVENTS.powerUp, this.showPowerUp, this);
    events.off(EVENTS.ride, this.showRide, this);
  }

  update(_time: number, delta: number): void {
    if (this.portalPanel) {
      // The panel stands alone: Escape belongs to it, and messages wait.
      input.pausePressed();
      this.portalPanel.update();
      this.updateButtons();
      return;
    }
    if (this.elevatorPanel) {
      // Like the portal panel: Escape belongs to the pad, and messages wait.
      input.pausePressed();
      this.elevatorPanel.update();
      this.updateButtons();
      return;
    }
    if (this.settingsPanel) {
      input.pausePressed();
      this.settingsPanel.update();
      this.updateButtons();
      return;
    }
    if (input.pausePressed() && !this.portrait && !ui.outOfLives && (ui.paused || this.canPause())) this.setPaused(!ui.paused);
    if (this.seenLevel !== ui.levelSerial) this.onLevelStart();
    this.updateButtons();
    this.updateBall();
    this.updateRide();
    this.race.update();
    if (ui.paused || this.portrait) return;

    this.updateSaveNotes(delta);
    const shown = [this.hint, this.toast, this.note, this.banner, this.power];
    for (const message of shown) if (message) message.msLeft -= delta;
    // A rolled-up ladder's action bubble says what its hint says, so the bubble has it to itself.
    if (this.hint?.id === 'ladderRoll' && (this.scene.get(SCENE.level) as LevelScene).prompts?.kind === 'ladderAway') this.hint.msLeft = 0;
    for (const message of shown) if (message) this.fadeOverPlayer(message.box);
    // A race result panel takes the middle of the screen.
    for (const message of [this.hint, this.toast, this.power]) message?.box.setVisible(!ui.race?.banner);
    this.placeNote();
    for (const key of ['hint', 'toast', 'note', 'banner', 'power'] as const) {
      if (this[key] && this[key]!.msLeft <= 0) {
        this[key]!.box.destroy();
        this[key] = null;
      }
    }
    // Hints wait while the world name has their place, or the big countdown is up.
    const next = !this.hint && !this.banner && !ui.race?.count ? this.hintQueue.shift() : undefined;
    if (next) {
      const text = HINTS[next][this.isTouch ? 'touch' : 'keys'];
      const ms = isWaitHint(next) ? CONFIG.companion.waitHint.ms : CONFIG.hud.hintMs;
      this.hint = { box: this.pill(text, CONFIG.hud.hintY, 0xffffff), msLeft: ms, id: next };
    }
  }

  private updateSaveNotes(delta: number): void {
    if (unseenSave) {
      const info = unseenSave;
      unseenSave = null;
      if (info.ok) {
        this.showNote('Progress saved');
        audio.sfx('save');
      }
      else this.warnCannotSave();
    }
    this.reminderMs += delta;
    if (this.reminderMs >= CONFIG.save.reminderMs) {
      this.reminderMs = 0;
      if (session.slot !== null && session.lastSavedAt !== null) {
        this.showNote(`Last saved ${agoText(Date.now() - session.lastSavedAt)}`);
      }
    }
  }

  private warnCannotSave(): void {
    if (failureShown) return;
    failureShown = true;
    this.showNote(CANNOT_SAVE);
  }

  /** A small message in the top right corner, under the pause button. */
  private showNote(text: string): void {
    this.note?.box.destroy();
    const box = this.pill(text, 0, 0xffffff, '17px');
    this.note = { box, msLeft: CONFIG.hud.noteMs };
    this.placeNote();
  }

  private placeNote(): void {
    if (!this.note) return;
    const pause = this.controls.button('pause');
    const bounds = this.note.box.getBounds();
    const x = this.cameras.main.width - 14 - bounds.width / 2;
    let top = pause.y + pause.r + 12;
    if (this.pauseOnPanel) top = this.ridePill ? 12 + RIDE_H + 10 : 14;
    let y = top + bounds.height / 2;
    // Drop below any centred message the note would run into (highest first).
    for (const message of [this.banner, this.hint, this.toast, this.power]) {
      if (!message?.box.visible) continue;
      const other = message.box.getBounds();
      const across = x - bounds.width / 2 < other.right && x + bounds.width / 2 > other.left;
      const down = y - bounds.height / 2 < other.bottom && y + bounds.height / 2 > other.top;
      if (across && down) y = other.bottom + 6 + bounds.height / 2;
    }
    this.note.box.setPosition(x, y);
  }

  private fadeOverPlayer(box: Phaser.GameObjects.Container): void {
    const pill = box.getBounds();
    const half = CONFIG.player.width / 2;
    const { x, top, bottom } = ui.player;
    const covering = x + half > pill.left && x - half < pill.right && bottom > pill.top && top < pill.bottom;
    box.setAlpha(covering ? CONFIG.hud.coveringAlpha : 1);
  }

  /** The player is held still during a race countdown, but the game can still be paused. */
  private canPause(): boolean {
    return !ui.frozen || ui.race?.phase === 'countdown';
  }

  private refresh(): void {
    const s = session.state;
    this.score.setText(`${s.score} / ${CONFIG.points.worldTarget}`);
    this.lives.setText(`${s.lives}`);
    this.refreshBadges();
    this.refreshHeld();
    this.refreshFloor();
    // Worlds announce the target with their own alert.
    const announces = ui.levelKind === 'practice';
    if (!this.targetShown && announces && session.reachedTarget()) {
      this.targetShown = true;
      this.showToast(`${CONFIG.points.worldTarget} points! Target reached.`);
    }
  }

  private queueHint(id: HintId): void {
    // Maya mode: nothing to dodge, so these wait for a time when they are true.
    if (ui.ride && (id === 'quicksand' || id === 'storm' || id === 'ghost')) return;
    if (!isWaitHint(id)) { // that one comes again in the next world
      if (this.seenHints.has(id)) return;
      this.seenHints.add(id);
    }
    // A hint about something within reach right now jumps the queue and replaces the old one.
    if (id !== 'move' && id !== 'jump') {
      // The word about Maya comes back after it: it is only said once.
      if (isWaitHint(this.hint?.id) && this.hint!.msLeft > 0) this.hintQueue.unshift(this.hint!.id!);
      this.hintQueue.unshift(id);
      if (this.hint) this.hint.msLeft = 0;
    } else {
      this.hintQueue.push(id);
      // Do not leave the next hint waiting while the player walks past what it is about.
      if (this.hint) this.hint.msLeft = Math.min(this.hint.msLeft, CONFIG.hud.hintMinMs);
    }
  }

  private showToast(text: string): void {
    this.toast?.box.destroy();
    this.toast = { box: this.pill(text, CONFIG.hud.toastY, 0xffe27a), msLeft: CONFIG.hud.toastMs };
  }

  // ----- Power-ups -----

  /** One small badge for each power-up working, in a row beside the score. */
  private refreshBadges(): void {
    const active = session.activePowerUps();
    if (active.join() === this.badgeList.map((b) => b.id).join()) return;
    for (const badge of this.badgeList) badge.image.destroy();
    const { badgeSize: size, badgeGap: gap } = CONFIG.powerUps;
    this.badgeList = active.map((id, i) => ({
      id,
      image: this.add.image(308 + size / 2 + i * (size + gap), 35, badgeTexture(this, id, size)).setDepth(5),
    }));
  }

  /** The badges on screen, for the development test hooks. */
  get badges(): { id: PowerUpId; x: number; y: number; w: number; h: number }[] {
    return this.badgeList.map(({ id, image }) => {
      const b = image.getBounds();
      return { id, x: b.x, y: b.y, w: b.width, h: b.height };
    });
  }

  // ----- Treats for Maya -----

  /** A treat and how many, and the cheese, in the top row after the score and the badges. */
  private refreshHeld(): void {
    const { treats, cheese } = session.state.shop;
    const left = this.badgeList.length ? Math.max(...this.badges.map((b) => b.x + b.w)) + 8 : SCORE_PILL.right + 8;
    const name = treats || cheese ? `${treats} ${cheese ? 1 : 0} ${left}` : '';
    if ((this.heldPill?.name ?? '') === name) return;
    this.heldPill?.destroy();
    this.heldPill = null;
    this.heldRight = 0;
    if (!name) return;
    const style = { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#1d2433' };
    const parts: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
    let x = 8;
    const icon = (key: string): void => {
      parts.push(this.add.image(x + 18, 0, key));
      x += 38;
    };
    if (treats) {
      icon(treatTexture(this, 36));
      const count = this.add.text(x, 0, `${treats}`, style).setOrigin(0, 0.5);
      parts.push(count);
      x += count.width + (cheese ? 10 : 4);
    }
    if (cheese) icon(cheeseTexture(this, 36));
    const w = x + 8;
    const back = bevel(this, 0, -22, w, 44, 22, 0xfff6e2, { alpha: 0.95, line: INK });
    this.heldPill = this.add.container(left, 35, [back, ...parts]).setName(name).setDepth(5);
    this.heldRight = left + w;
  }

  /** The held treats and cheese on screen, for the development test hooks. */
  get heldView(): { treats: number; cheese: boolean; x: number; y: number; w: number; h: number } | null {
    if (!this.heldPill) return null;
    const { treats, cheese } = session.state.shop;
    return { treats, cheese, x: this.heldPill.x, y: this.heldPill.y - 22, w: this.heldRight - this.heldPill.x, h: 44 };
  }

  private showPowerUp(id: PowerUpId): void {
    this.power?.box.destroy();
    const box = this.pill(POWER_UP_WORDS[id], CONFIG.powerUps.bannerY, 0xd9f4ff);
    const icon = this.add.image(-box.getBounds().width / 2 - 8, 0, badgeTexture(this, id, CONFIG.powerUps.badgeSize));
    box.add(icon);
    this.power = { box, msLeft: CONFIG.powerUps.bannerMs };
  }

  // ----- Maya mode -----

  /** The banner as the ride starts. It takes the world name's place, so hints wait for it. */
  private showRide(): void {
    // The banner's place is the hints' place: one already up gives way, and comes back after it.
    // Found her: nothing left to say about where she is.
    this.hintQueue = this.hintQueue.filter((id) => !isWaitHint(id));
    if (this.hint?.id && !isWaitHint(this.hint.id)) this.hintQueue.unshift(this.hint.id);
    this.hint?.box.destroy();
    this.hint = null;
    this.banner?.box.destroy();
    const box = this.pill('Maya mode!', CONFIG.hud.bannerY, 0xd62f3a, '34px');
    (box.list[box.list.length - 1] as Phaser.GameObjects.Text).setColor('#ffffff');
    this.banner = { box, msLeft: CONFIG.hud.bannerMs };
  }

  /** The last seconds of the ride blink. With reduced motion on they only turn yellow, and hold steady. */
  private rideBlink(msLeft: number): number {
    const K = CONFIG.companion;
    return !reducedMotion() && msLeft <= K.warnMs && Math.floor(msLeft / K.blinkMs) % 2 === 0 ? 0.35 : 1;
  }

  private buildRidePill(): NonNullable<HudScene['ridePill']> {
    const ring = this.add.graphics();
    const words = { fontFamily: FONT, fontStyle: 'bold', color: '#1d2433' };
    const ball = session.state.progress.ballRide;
    const label = this.add.text(0, -11, 'Maya mode', { ...words, fontSize: '17px', color: '#b3202c' }).setOrigin(0, 0.5);
    // With the tennis ball in use the pill is wider, so the ball has clear space of its own after the words.
    const w = ball ? Math.max(RIDE_W, Math.ceil(RIDE_TEXT_X + label.width + RIDE_BALL_GAP + BALL.riding + 8)) : RIDE_W;
    const back = bevel(this, -w / 2, -RIDE_H / 2, w, RIDE_H, RIDE_H / 2, 0xfff1ee, { alpha: 0.96, line: INK });
    const face = this.add.image(-w / 2 + 28, 0, mayaIconTexture(this, 38));
    label.setX(-w / 2 + RIDE_TEXT_X);
    const count = this.add.text(-w / 2 + RIDE_TEXT_X, 11, '', { ...words, fontSize: '22px' }).setOrigin(0, 0.5);
    const box = this.add.container(0, 0, [back, face, ring, label, count]).setDepth(6);
    if (ball) box.add(this.add.image(w / 2 - 8 - BALL.riding / 2, 0, tennisBallTexture(this, BALL.riding)).setName('ride-ball'));
    return { box, ring, count, label, w };
  }

  private updateRide(): void {
    const ride = ui.ride;
    if (!ride) {
      this.ridePill?.box.destroy();
      this.ridePill = null;
      return;
    }
    const pill = (this.ridePill ??= this.buildRidePill());
    const { ring, box, count, w } = pill;
    const cx = -w / 2 + 28;
    const left = Math.max(0, Math.min(1, ride.msLeft / ride.totalMs));
    const colour = ride.msLeft <= CONFIG.companion.warnMs ? 0xf2a900 : 0xd62f3a;
    ring.clear();
    ring.lineStyle(5, 0xd9cfe8).strokeCircle(cx, 0, 22);
    ring.lineStyle(5, colour).beginPath();
    ring.arc(cx, 0, 22, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
    ring.strokePath();
    count.setText(`${Math.ceil(ride.msLeft / 1000)} s`);
    // Top right, left of the pause button if it is there; a row lower if the power-up badges reach that far.
    const pause = this.controls.button('pause');
    const right = this.pauseOnPanel ? this.cameras.main.width - 14 : pause.x - this.pictureLeft - pause.r - 12;
    const x = right - w / 2;
    const ball = this.heldBall ? this.heldBall.x + BALL.held / 2 : 0;
    const badges = Math.max(this.heldRight, ball, ...(this.badgeList.length ? this.badges.map((b) => b.x + b.w) : [SCORE_PILL.right]));
    const y = x - w / 2 < badges + 8 ? 58 + 10 + RIDE_H / 2 : 12 + RIDE_H / 2;
    box.setPosition(x, y).setAlpha(this.rideBlink(ride.msLeft));
  }

  /** The held tennis ball, in the same row: after the badges, and after the treats and cheese if any are held. */
  private updateBall(): void {
    if (session.state.ball === null) {
      this.heldBall?.destroy();
      this.heldBall = null;
      return;
    }
    const { badgeSize: size, badgeGap: gap } = CONFIG.powerUps;
    this.heldBall ??= this.add.image(0, 35, tennisBallTexture(this, BALL.held)).setDepth(5);
    const left = this.heldPill ? this.heldRight + 8 : 308 + this.badgeList.length * (size + gap);
    this.heldBall.setX(left + BALL.held / 2);
  }

  /** The tennis ball on screen, for the development test hooks: held, or in use on the countdown. */
  get ballView(): { held: boolean; riding: boolean; x: number; y: number; clear: number | null } {
    const box = this.ridePill?.box;
    const inUse = box?.getByName('ride-ball') as Phaser.GameObjects.Image | null | undefined;
    const label = this.ridePill?.label;
    // The space between the countdown's words and its tennis ball.
    const clear = inUse && label ? inUse.x - inUse.displayWidth / 2 - (label.x + label.width) : null;
    return { held: this.heldBall !== null, riding: Boolean(inUse), x: this.heldBall?.x ?? box?.x ?? 0, y: this.heldBall?.y ?? box?.y ?? 0, clear };
  }

  /** Where the countdown is and what it says, for the development test hooks. */
  get rideView(): { text: string; x: number; y: number; w: number; h: number; alpha: number } | null {
    const p = this.ridePill;
    if (!p) return null;
    const { x, y, alpha } = p.box;
    return { text: `Maya mode ${p.count.text}`, x: x - p.w / 2, y: y - RIDE_H / 2, w: p.w, h: RIDE_H, alpha };
  }

  private pill(text: string, y: number, colour: number, fontSize = '21px'): Phaser.GameObjects.Container {
    const label = this.add
      .text(0, 0, text, { fontFamily: FONT, fontSize, fontStyle: 'bold', color: '#1d2433' })
      .setOrigin(0.5);
    const w = Math.ceil(label.width) + 34;
    const h = label.height + 12;
    const back = bevel(this, -w / 2, -h / 2, w, h, h / 2, colour, { alpha: 0.95, line: INK });
    return this.add.container(this.cameras.main.width / 2, y, [back, label]).setDepth(5);
  }

  private onLevelStart(): void {
    this.seenLevel = ui.levelSerial;
    this.overlay?.destroy();
    this.overlay = null;
    touchSource.clearEdges();
    this.refresh();
    this.hintQueue = [];
    this.hint?.box.destroy();
    this.toast?.box.destroy();
    this.banner?.box.destroy();
    this.power?.box.destroy();
    this.hint = this.toast = this.banner = this.power = null;
    if (ui.levelTitle) {
      const box = this.pill(ui.levelTitle, CONFIG.hud.bannerY, STYLE.uiPanel, '34px');
      this.banner = { box, msLeft: CONFIG.hud.bannerMs };
    }
    if (session.slot !== null && !session.storageAvailable()) this.warnCannotSave();
  }

  private showOutOfLives(): void {
    for (const message of [this.hint, this.toast, this.banner, this.power]) if (message) message.msLeft = 0;
    this.hintQueue = [];
    this.banner?.box.destroy();
    this.banner = null;
    this.overlay?.destroy();
    const place = ui.levelKind === 'practice' ? 'yard' : 'world';
    this.overlay = this.makeOverlay('Out of lives', `Starting the ${place} again...`);
  }

  private makeOverlay(title: string, subtitle: string): Phaser.GameObjects.Container {
    const { width, height } = this.cameras.main;
    const shade = this.add.rectangle(0, 0, width, height, 0x0c1524, 0.72).setOrigin(0).setInteractive();
    const head = this.add
      .text(width / 2, height / 2 - 130, title, { fontFamily: FONT, fontSize: '54px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    const sub = this.add
      .text(width / 2, height / 2 - 74, subtitle, { fontFamily: FONT, fontSize: '22px', color: '#d8e2f2' })
      .setOrigin(0.5);
    return this.add.container(0, 0, [shade, head, sub]).setDepth(30);
  }

  setPaused(paused: boolean): void {
    if (ui.paused === paused) return;
    ui.paused = paused;
    audio.setPaused(paused);
    this.dropSettingsPanel();
    this.overlay?.destroy();
    this.overlay = null;
    this.menuStatus = null;
    if (paused) {
      this.scene.pause(SCENE.level);
      this.menuIndex = 0;
      this.overlay = this.makePauseMenu();
    } else {
      if (!this.portrait) this.scene.resume(SCENE.level);
      input.clearEdges();
    }
    for (const message of [this.hint, this.toast, this.note, this.banner, this.power]) message?.box.setVisible(!paused);
  }

  private menuItems(): { label: string; run: () => void }[] {
    return [
      { label: 'Resume', run: () => this.setPaused(false) },
      { label: 'Save now', run: () => this.saveNow() },
      { label: 'Quit to title', run: () => this.quit() },
      { label: 'Settings', run: () => this.openSettings() },
    ];
  }

  private saveNow(): void {
    let text = 'This game is not being saved.';
    if (session.slot !== null) text = session.save('manual') ? 'Progress saved.' : `${CANNOT_SAVE}.`;
    unseenSave = null; // the menu has already said it
    if (text === 'Progress saved.') audio.sfx('save');
    this.menuSub?.setVisible(false); // the answer takes the subtitle's place
    this.menuStatus?.setText(text);
  }

  private quit(): void {
    session.leaveGame();
    unseenSave = null;
    this.scene.stop(SCENE.level);
    go(this, { scene: SCENE.title });
  }

  private menuKey(e: KeyboardEvent): void {
    if (!ui.paused || this.portrait || this.settingsPanel) return;
    const items = this.menuItems();
    const step = e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : 0;
    if (step !== 0) {
      this.menuIndex = (this.menuIndex + step + items.length) % items.length;
      this.drawMenuFocus();
    } else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !e.repeat) {
      e.preventDefault();
      audio.sfx('click');
      items[this.menuIndex].run();
    }
  }

  private drawMenuFocus(): void {
    this.menuFaces.forEach((draw, i) => draw(i === this.menuIndex));
  }

  private makePauseMenu(): Phaser.GameObjects.Container {
    const menu = this.makeOverlay('Paused', bagLine() ?? 'Take a breather.');
    this.menuSub = menu.list[2] as Phaser.GameObjects.Text;
    const { width, height } = this.cameras.main;
    this.menuFaces = this.menuItems().map((item, i) => {
      // On an 844 by 390 phone 68 tall is at least 48 CSS px, and 78 (the settings) at least 56.
      const tall = item.label === 'Settings' ? 78 : 68;
      const y = height / 2 - 14 + i * 76 + (tall - 68) / 2;
      const face = bevel(this, width / 2 - 130, y - tall / 2, 260, tall, 16, MENU_FACE.plain);
      const label = this.add
        .text(width / 2, y, item.label, { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' })
        .setOrigin(0.5);
      const hit = this.add.zone(width / 2, y, 260, tall).setInteractive({ useHandCursor: true });
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        audio.sfx('click');
        item.run();
      });
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
        this.menuIndex = i;
        this.drawMenuFocus();
      });
      menu.add([face, label, hit]);
      const draw = (selected: boolean): void => {
        face.setTexture(menuFace(this, 260, tall, selected));
      };
      draw(i === this.menuIndex);
      return draw;
    });
    this.menuStatus = this.add
      .text(width / 2, height / 2 - 74, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffe27a' })
      .setOrigin(0.5);
    menu.add(this.menuStatus);
    this.makeSecretsLine(menu);
    return menu;
  }

  /** "Secrets 1 / 2" at the top of the pause menu, in worlds that have them. */
  private makeSecretsLine(menu: Phaser.GameObjects.Container): void {
    const level = (this.scene.get(SCENE.level) as LevelScene).level;
    const secrets = level.mansion ? manorSecrets(level) : level.kind === 'world' ? (level.secrets ?? []) : [];
    if (secrets.length === 0) return;
    const { width, height } = this.cameras.main;
    const found = secrets.filter((s) => session.state.stats.foundSecretIds.includes(s.id)).length;
    const label = this.add
      .text(width / 2 + 18, height / 2 - 204, `Secrets ${found} / ${secrets.length}`, { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5)
      .setName('secrets-line');
    const star = this.add.image(label.x - label.width / 2 - 24, label.y, stickerTexture(this));
    // In a narrow picture the line would run into the score pill: it goes just under it.
    if (star.x - star.width / 2 < SCORE_PILL.right + 8) {
      label.y = star.y = SCORE_PILL.bottom + 8 + Math.max(star.height, label.height) / 2;
    }
    menu.add([star, label]);
  }

  /** The picture's left edge on the canvas. The controls are placed on the canvas, the HUD on the picture. */
  get pictureLeft(): number {
    return this.cameras.main.x;
  }

  /**
   * With narrow panels the controls stay at the outer edges and overlap the picture a little. The race
   * bar then stands left of whichever button would cover it. Null: its usual place.
   */
  private raceBarPlace(): number | null {
    const { panel, full, width } = picture(this.scale);
    if (!this.isTouch || panel === 0 || full) return null;
    const { slack } = controlSizes(shownScale(this.scale));
    const usual = width - BAR.fromRight;
    const bar = raceBarBox(usual);
    const inTheWay = [this.controls.button('jump'), this.controls.button('action')]
      .map((b) => ({ x: b.x - panel, y: b.y, r: b.r + slack }))
      .filter((b) => Math.hypot(b.x - Phaser.Math.Clamp(b.x, bar.x, bar.x + bar.w), b.y - Phaser.Math.Clamp(b.y, bar.y, bar.y + bar.h)) < b.r);
    if (inTheWay.length === 0) return null;
    return Math.min(...inTheWay.map((b) => b.x - b.r)) - (bar.x + bar.w - usual) - 4;
  }

  /** Where the pause button is on the panel, the picture's top right corner is free. */
  private get pauseOnPanel(): boolean {
    return this.isTouch && picture(this.scale).full;
  }

  /** Place everything that depends on the screen size. */
  private layout(): void {
    this.isTouch = touchOn();
    framePicture(this);
    const { width } = this.cameras.main;
    // The controls grow if the screen scales them below a comfortable size.
    this.controls.layout(this.scale.width, this.scale.height, shownScale(this.scale), this.isTouch);
    for (const message of [this.hint, this.toast, this.banner, this.power]) message?.box.setX(width / 2);
    this.placeNote();
    this.race.layout(this.raceBarPlace());
    this.portalPanel?.redraw();
    this.elevatorPanel?.redraw();
    this.settingsPanel?.redraw();
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = ui.paused ? this.makePauseMenu() : null;
      if (this.settingsPanel) this.overlay?.setVisible(false);
    }
    this.checkOrientation();
  }

  private updateButtons(): void {
    this.controls.update({
      touch: this.isTouch,
      open: !ui.paused && !ui.outOfLives && !this.portalPanel && !this.elevatorPanel,
      held: ui.frozen,
      canPause: this.canPause(),
    });
  }

  private buildNotice(): void {
    document.getElementById('rotate-notice')?.remove(); // only ever one
    const div = document.createElement('div');
    div.id = 'rotate-notice';
    div.style.cssText =
      'position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;' +
      `gap:18px;padding:32px;text-align:center;background:#1d3557;color:#fff;font-family:${FONT};z-index:10`;
    div.innerHTML =
      '<div style="width:56px;height:96px;border:6px solid #ffd23f;border-radius:12px;transform:rotate(90deg);margin:8px 0 20px"></div>' +
      '<div style="font-size:28px;font-weight:bold">Turn your phone sideways</div>' +
      '<div style="font-size:18px">The chase is waiting for you.</div>';
    document.body.appendChild(div);
    this.notice = div;
  }

  private checkOrientation(): void {
    const portrait = this.isTouch && window.innerHeight > window.innerWidth;
    this.notice.style.display = portrait ? 'flex' : 'none';
    if (portrait === this.portrait) return;
    this.portrait = portrait;
    if (portrait) {
      touchSource.clear();
      this.scene.pause(SCENE.level);
    } else if (!ui.paused && !this.portalPanel && !this.elevatorPanel) {
      this.scene.resume(SCENE.level);
      input.clearEdges();
    }
  }
}
