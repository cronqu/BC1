/** Score, lives, pause, messages, touch buttons and the portrait notice. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { STYLE } from '../art/style';
import { audio } from '../audio';
import { SOUND_CONTROLS, effectsLabel, muteLabel, musicLabel, useSoundControl } from '../audio/controls';
import { go, SCENE } from '../flow';
import { input, touchSource } from '../input';
import type { Button } from '../input/InputState';
import { session, type SavedInfo } from '../session';
import { EVENTS, FONT, ui, type HintId } from '../shared';
import { RaceOverlay } from '../level/race/RaceOverlay';
import { canvasTexture, circle, css, gradient, path, roundRect } from '../art/canvas';
import { bevel, faceTexture } from '../ui/widgets';

const INK = 0x1d2433;

const HINTS: Record<HintId, { keys: string; touch: string }> = {
  move: { keys: 'Arrow keys or A and D to move', touch: 'Hold the arrow buttons to move' },
  jump: { keys: 'Space to jump. Hold for a higher jump', touch: 'Tap the jump button. Hold for higher' },
  climb: { keys: 'Up and Down (or W and S) to climb', touch: 'Use the up and down buttons to climb' },
  interact: { keys: 'Press E to use the lever', touch: 'Tap the hand button to use the lever' },
  stash: { keys: 'Press E to open the stash', touch: 'Tap the hand button to open the stash' },
  ice: { keys: 'Ice is slippery. Let go early to stop', touch: 'Ice is slippery. Let go early to stop' },
  crumble: { keys: 'That bridge cracks. Keep moving!', touch: 'That bridge cracks. Keep moving!' },
};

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

interface TouchButton {
  name: Button;
  view: Phaser.GameObjects.Container;
  face: Phaser.GameObjects.Image;
  x: number;
  y: number;
  r: number;
}

interface Message {
  box: Phaser.GameObjects.Container;
  msLeft: number;
  id?: HintId;
}

const MENU_FACE = { plain: 0x3a4474, chosen: 0x2f9e55 } as const;

const menuFace = (scene: Phaser.Scene, w: number, chosen: boolean): string =>
  faceTexture(scene, w, 68, 16, chosen ? MENU_FACE.chosen : MENU_FACE.plain, { gloss: true, line: chosen ? 0xffffff : 0xa9b0d6, lineWidth: chosen ? 4 : 2 });

/** A round glassy button with its sign, for touch screens. */
function touchTexture(scene: Phaser.Scene, name: Button, r: number): string {
  const m = r + 6;
  return canvasTexture(scene, `touch-${name}-${Math.round(r)}`, m * 2, m * 2, (c) => {
    c.translate(m, m);
    const s = r * 0.45;
    circle(c, 0, 3, r + 2, css(0x0e1038, 0.22));
    circle(c, 0, 0, r, gradient(c, 0, -r, 0, r, [[0, 0xffffff, 0.78], [0.55, 0xe4e0f8, CONFIG.touch.opacity], [1, 0xc4bdf0, CONFIG.touch.opacity]]));
    c.strokeStyle = css(INK, 0.85);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
    const fill = css(INK, 0.9);
    const shape = (points: [number, number][]): void => {
      path(c, points);
      c.fillStyle = fill;
      c.fill();
    };
    c.fillStyle = fill;
    if (name === 'left') shape([[-s, 0], [s * 0.7, -s], [s * 0.7, s]]);
    else if (name === 'right') shape([[s, 0], [-s * 0.7, -s], [-s * 0.7, s]]);
    else if (name === 'up') shape([[0, -s], [-s, s * 0.7], [s, s * 0.7]]);
    else if (name === 'down') shape([[0, s], [-s, -s * 0.7], [s, -s * 0.7]]);
    else if (name === 'jump') {
      shape([[0, -s * 1.1], [-s, 0], [s, 0]]);
      c.fillRect(-s * 0.35, 0, s * 0.7, s * 0.6);
      c.fillRect(-s, s * 0.85, s * 2, s * 0.25);
    } else if (name === 'action') {
      // a simple hand
      const block = (x: number, y: number, w: number, h: number, k: number): void => {
        roundRect(c, x, y, w, h, k);
        c.fill();
      };
      block(-s * 0.7, -s * 0.2, s * 1.4, s * 1.2, s * 0.4);
      for (let i = 0; i < 4; i++) block(-s * 0.7 + i * s * 0.36, -s, s * 0.3, s, s * 0.14);
    } else {
      c.fillRect(-s * 0.7, -s * 0.8, s * 0.45, s * 1.6);
      c.fillRect(s * 0.25, -s * 0.8, s * 0.45, s * 1.6);
    }
  });
}

export class HudScene extends Phaser.Scene {
  buttons: TouchButton[] = [];
  isTouch = false;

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
  private soundFaces: ((selected: boolean) => void)[] = [];
  private soundIndex = 0;
  private soundLabels: () => void = () => {};
  private menuStatus: Phaser.GameObjects.Text | null = null;
  private race!: RaceOverlay;

  constructor() {
    super('Hud');
  }

  /** The pause menu, for the development test hooks. */
  get menu(): { index: number; status: string } {
    return { index: this.menuIndex, status: this.menuStatus?.text ?? '' };
  }

  /** Race HUD placement, for the development test hooks. */
  get raceBoxes() {
    return this.race.boxes;
  }

  /** Where the messages are on screen now, for the development test hooks. */
  get messageBoxes(): { name: string; x: number; y: number; w: number; h: number; alpha: number }[] {
    const list = { note: this.note, banner: this.banner, toast: this.toast, hint: this.hint };
    return Object.entries(list).flatMap(([name, m]) => {
      if (!m || !m.box.visible) return [];
      const b = m.box.getBounds();
      return [{ name, x: b.x, y: b.y, w: b.width, h: b.height, alpha: m.box.alpha }];
    });
  }

  /** Text of the small notes and banner showing now, for the development test hooks. */
  get messages(): { note: string; banner: string; toast: string; hint: string } {
    const text = (m: Message | null): string =>
      (m?.box.list.find((o) => o instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text | undefined)?.text ?? '';
    return { note: text(this.note), banner: text(this.banner), toast: text(this.toast), hint: text(this.hint) };
  }

  create(): void {
    // The scene object is reused after leaving for a menu, so start from a clean slate.
    this.hint = this.toast = this.note = this.banner = null;
    this.overlay = null;
    this.menuStatus = null;
    this.menuFaces = [];
    this.hintQueue = [];
    this.targetShown = false;
    this.portrait = false;
    this.seenLevel = 0;
    this.reminderMs = 0;
    ui.paused = false;

    this.isTouch = navigator.maxTouchPoints > 0;
    const onTouch = (): void => this.enableTouch();
    window.addEventListener('touchstart', onTouch, { once: true, passive: true });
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

    this.buildButtons();
    this.buildNotice();
    this.race = new RaceOverlay(this);

    const events = this.game.events;
    this.removeGameListeners(); // never two of each, however the scene was restarted
    events.on(EVENTS.hint, this.queueHint, this);
    events.on(EVENTS.toast, this.showToast, this);
    events.on(EVENTS.outOfLives, this.showOutOfLives, this);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (ui.paused) return;
      const b = this.buttonAt(p.x, p.y);
      if (!b) return;
      if (p.wasTouch) touchSource.press(b.name);
      else if (b.name === 'pause' && !ui.outOfLives) this.setPaused(true);
    });
    const onHidden = (): void => {
      if (document.hidden && !ui.paused && !this.portrait) this.setPaused(true);
    };
    const onKey = (e: KeyboardEvent): void => this.menuKey(e);
    const onResize = (): void => this.checkOrientation();
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stop();
      this.removeGameListeners();
      this.race.destroy();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      window.removeEventListener('touchstart', onTouch);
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
  }

  update(_time: number, delta: number): void {
    if (input.pausePressed() && !this.portrait && !ui.outOfLives && (ui.paused || this.canPause())) this.setPaused(!ui.paused);
    if (this.seenLevel !== ui.levelSerial) this.onLevelStart();
    this.updateButtons();
    this.race.update();
    if (ui.paused || this.portrait) return;

    this.updateSaveNotes(delta);
    const shown = [this.hint, this.toast, this.note, this.banner];
    for (const message of shown) if (message) message.msLeft -= delta;
    // The lever and stash hints go away as soon as there is nothing left to use.
    if ((this.hint?.id === 'interact' || this.hint?.id === 'stash') && !ui.canInteract) this.hint.msLeft = 0;
    for (const message of shown) if (message) this.fadeOverPlayer(message.box);
    // A race result panel takes the middle of the screen.
    for (const message of [this.hint, this.toast]) message?.box.setVisible(!ui.race?.banner);
    this.placeNote();
    for (const key of ['hint', 'toast', 'note', 'banner'] as const) {
      if (this[key] && this[key]!.msLeft <= 0) {
        this[key]!.box.destroy();
        this[key] = null;
      }
    }
    // Hints wait while the world name has their place, or the big countdown is up.
    const next = !this.hint && !this.banner && !ui.race?.count ? this.hintQueue.shift() : undefined;
    if (next) {
      const text = HINTS[next][this.isTouch ? 'touch' : 'keys'];
      this.hint = { box: this.pill(text, CONFIG.hud.hintY, 0xffffff), msLeft: CONFIG.hud.hintMs, id: next };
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
    const pause = this.buttons.find((b) => b.name === 'pause')!;
    const bounds = this.note.box.getBounds();
    const x = this.scale.width - 14 - bounds.width / 2;
    let y = pause.y + pause.r + 12 + bounds.height / 2;
    // Drop below any centred message the note would run into (highest first).
    for (const message of [this.banner, this.hint, this.toast]) {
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
    // Worlds announce the target with their own alert.
    const announces = ui.levelKind === 'practice';
    if (!this.targetShown && announces && session.reachedTarget()) {
      this.targetShown = true;
      this.showToast(`${CONFIG.points.worldTarget} points! Target reached.`);
    }
  }

  private queueHint(id: HintId): void {
    if (this.seenHints.has(id)) return;
    this.seenHints.add(id);
    // A hint about something within reach right now jumps the queue and replaces the old one.
    if (id !== 'move' && id !== 'jump') {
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

  private pill(text: string, y: number, colour: number, fontSize = '21px'): Phaser.GameObjects.Container {
    const label = this.add
      .text(0, 0, text, { fontFamily: FONT, fontSize, fontStyle: 'bold', color: '#1d2433' })
      .setOrigin(0.5);
    const w = Math.ceil(label.width) + 34;
    const h = label.height + 12;
    const back = bevel(this, -w / 2, -h / 2, w, h, h / 2, colour, { alpha: 0.95, line: INK });
    return this.add.container(this.scale.width / 2, y, [back, label]).setDepth(5);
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
    this.hint = this.toast = this.banner = null;
    if (ui.levelTitle) {
      const box = this.pill(ui.levelTitle, CONFIG.hud.bannerY, STYLE.uiPanel, '34px');
      this.banner = { box, msLeft: CONFIG.hud.bannerMs };
    }
    if (session.slot !== null && !session.storageAvailable()) this.warnCannotSave();
  }

  private showOutOfLives(): void {
    for (const message of [this.hint, this.toast, this.banner]) if (message) message.msLeft = 0;
    this.hintQueue = [];
    this.banner?.box.destroy();
    this.banner = null;
    this.overlay?.destroy();
    const place = ui.levelKind === 'practice' ? 'yard' : 'world';
    this.overlay = this.makeOverlay('Out of lives', `Starting the ${place} again...`);
  }

  private makeOverlay(title: string, subtitle: string): Phaser.GameObjects.Container {
    const { width, height } = this.scale;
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
    this.overlay?.destroy();
    this.overlay = null;
    this.menuStatus = null;
    if (paused) {
      this.scene.pause(SCENE.level);
      this.menuIndex = 0;
      this.soundIndex = 0;
      this.overlay = this.makePauseMenu();
    } else {
      if (!this.portrait) this.scene.resume(SCENE.level);
      input.clearEdges();
    }
    for (const message of [this.hint, this.toast, this.note, this.banner]) message?.box.setVisible(!paused);
  }

  private menuItems(): { label: string; run: () => void }[] {
    return [
      { label: 'Resume', run: () => this.setPaused(false) },
      { label: 'Save now', run: () => this.saveNow() },
      { label: 'Quit to title', run: () => this.quit() },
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
    if (!ui.paused || this.portrait) return;
    // The buttons, then the sound row as one more line.
    const items = this.menuItems();
    const lines = items.length + 1;
    const onSound = this.menuIndex === items.length;
    const across = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : 0;
    const step = e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : 0;
    if (step !== 0) {
      this.menuIndex = (this.menuIndex + step + lines) % lines;
      this.drawMenuFocus();
    } else if (across !== 0 && onSound) {
      this.soundIndex = (this.soundIndex + across + SOUND_CONTROLS.length) % SOUND_CONTROLS.length;
      this.drawMenuFocus();
    } else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !e.repeat) {
      e.preventDefault();
      audio.sfx('click');
      if (onSound) this.useSound(this.soundIndex);
      else items[this.menuIndex].run();
    }
  }

  private drawMenuFocus(): void {
    this.menuFaces.forEach((draw, i) => draw(i === this.menuIndex));
    this.soundFaces.forEach((draw, i) => draw(this.menuIndex === this.menuFaces.length && i === this.soundIndex));
  }

  private useSound(index: number): void {
    useSoundControl(SOUND_CONTROLS[index]);
    this.soundLabels();
  }

  /** The bottom line of the pause menu: music, effects and mute. */
  private makeSoundRow(menu: Phaser.GameObjects.Container): void {
    const { width, height } = this.scale;
    const y = height / 2 + 222;
    const style = { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff' };
    // Centres from the middle of the screen, and widths. 68 stays at least 48 CSS px on a phone.
    const spots: [number, number][] = [[-305, 68], [-125, 68], [-45, 68], [159, 68], [275, 132]];
    const texts = [-215, 57, 275].map((dx) => this.add.text(width / 2 + dx, y, '', { ...style, fontSize: '18px' }).setOrigin(0.5));
    this.soundLabels = () => [musicLabel(), effectsLabel(), muteLabel()].forEach((value, i) => texts[i].setText(value));
    this.soundFaces = spots.map(([dx, w], i) => {
      const x = width / 2 + dx;
      const face = bevel(this, x - w / 2, y - 34, w, 68, 16, MENU_FACE.plain);
      const sign = i < 4 ? this.add.text(x, y - 2, i % 2 === 0 ? '-' : '+', { ...style, fontSize: '36px' }).setOrigin(0.5) : null;
      const hit = this.add.zone(x, y, w, 68).setInteractive({ useHandCursor: true });
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        audio.sfx('click');
        this.useSound(i);
      });
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
        this.menuIndex = this.menuFaces.length;
        this.soundIndex = i;
        this.drawMenuFocus();
      });
      menu.add(sign ? [face, sign, hit] : [face, hit]);
      return (selected: boolean): void => {
        face.setTexture(menuFace(this, w, selected));
      };
    });
    menu.add(texts);
    for (const label of texts) menu.bringToTop(label);
    this.soundLabels();
    this.drawMenuFocus();
  }

  private makePauseMenu(): Phaser.GameObjects.Container {
    const menu = this.makeOverlay('Paused', 'Take a breather.');
    this.menuSub = menu.list[2] as Phaser.GameObjects.Text;
    const { width, height } = this.scale;
    this.menuFaces = this.menuItems().map((item, i) => {
      // 68 tall stays at least 48 CSS px on an 844 by 390 phone.
      const y = height / 2 - 6 + i * 76;
      const face = bevel(this, width / 2 - 130, y - 34, 260, 68, 16, MENU_FACE.plain);
      const label = this.add
        .text(width / 2, y, item.label, { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' })
        .setOrigin(0.5);
      const hit = this.add.zone(width / 2, y, 260, 68).setInteractive({ useHandCursor: true });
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
        face.setTexture(menuFace(this, 260, selected));
      };
      draw(i === this.menuIndex);
      return draw;
    });
    this.menuStatus = this.add
      .text(width / 2, height / 2 - 74, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffe27a' })
      .setOrigin(0.5);
    menu.add(this.menuStatus);
    this.makeSoundRow(menu);
    return menu;
  }

  private enableTouch(): void {
    if (this.isTouch) return;
    this.isTouch = true;
    this.layout();
  }

  private buildButtons(): void {
    const names: Button[] = ['left', 'right', 'jump', 'up', 'down', 'action', 'pause'];
    this.buttons = names.map((name) => {
      const face = this.add.image(0, 0, '__DEFAULT');
      const view = this.add.container(0, 0, [face]).setVisible(false).setDepth(10);
      return { name, view, face, x: 0, y: 0, r: 0 };
    });
  }

  private drawButton(b: TouchButton): void {
    b.face.setTexture(touchTexture(this, b.name, b.r));
  }

  /** Place everything that depends on the screen size. */
  private layout(): void {
    const { width, height } = this.scale;
    const T = CONFIG.touch;
    // Grow the buttons if the screen scales them below a comfortable size.
    const shown = this.scale.displayScale.x > 0 ? 1 / this.scale.displayScale.x : 1;
    const size = Math.max(T.buttonSize, Math.ceil(T.minCssPx / shown));
    const r = size / 2;
    const step = size + T.gap;
    const bottom = height - T.margin - r;
    const right = width - T.margin - r;
    const spots: Record<Button, [number, number]> = {
      left: [T.margin + r, bottom],
      right: [T.margin + r + step, bottom],
      jump: [right, bottom],
      up: [right - step, bottom],
      down: [right - step * 2, bottom],
      action: [right - step, bottom],
      pause: [right, T.margin + r],
    };
    // Mouse players get a small pause button.
    const small = CONFIG.hud.desktopPauseSize / 2;
    if (!this.isTouch) spots.pause = [width - 14 - small, 14 + small];
    for (const b of this.buttons) {
      [b.x, b.y] = spots[b.name];
      b.r = !this.isTouch && b.name === 'pause' ? small : r;
      b.view.setPosition(b.x, b.y);
      this.drawButton(b);
    }
    for (const message of [this.hint, this.toast, this.banner]) message?.box.setX(width / 2);
    this.placeNote();
    this.race.layout();
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = ui.paused ? this.makePauseMenu() : null;
    }
    this.checkOrientation();
  }

  private buttonAt(x: number, y: number): TouchButton | undefined {
    const slack = CONFIG.touch.gap / 2;
    return this.buttons.find((b) => b.view.visible && Phaser.Math.Distance.Between(x, y, b.x, b.y) <= b.r + slack);
  }

  private updateButtons(): void {
    for (const b of this.buttons) {
      const held = b.name === 'pause' ? !this.canPause() : ui.frozen;
      let visible = (this.isTouch || b.name === 'pause') && !ui.paused && !ui.outOfLives && !held;
      if (b.name === 'up' || b.name === 'down') visible &&= ui.nearLadder;
      if (b.name === 'action') visible &&= ui.canInteract;
      b.view.setVisible(visible);
    }
    const action = this.buttons.find((b) => b.name === 'action')!;
    const up = this.buttons.find((b) => b.name === 'up')!;
    const down = this.buttons.find((b) => b.name === 'down')!;
    action.x = up.view.visible ? down.x - (up.x - down.x) : up.x;
    action.view.x = action.x;

    // Poll every finger, so sliding from one button to another switches cleanly.
    const held = new Set<Button>();
    for (const p of this.input.manager.pointers) {
      if (!p.isDown || !p.wasTouch) continue;
      const b = this.buttonAt(p.x, p.y);
      if (b) held.add(b.name);
    }
    for (const b of this.buttons) {
      if (held.has(b.name)) touchSource.press(b.name);
      else touchSource.release(b.name);
      b.view.setScale(held.has(b.name) ? 0.92 : 1);
    }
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
    } else if (!ui.paused) {
      this.scene.resume(SCENE.level);
      input.clearEdges();
    }
  }
}
