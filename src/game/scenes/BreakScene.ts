/**
 * The get-ready break, between a completed world and its thief race. The player picks Move, Water, Bathroom or
 * Fresh air; the hero leads; finishing gives a tennis ball for Maya. There is no way round it: no skip, no
 * close, no pause menu, and it stays owed in the save until done. A session's clock runs only while the device
 * is left alone, and a grown-up holds "Yes" at the end (a
 * setting can switch that last step off). Rules in rules/breaks.ts and rules/handsOff.ts, moves in
 * data/breakMoves.ts, the hero's loops in art/breakPoses.ts.
 */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { BREAK_MOVES, breakMove } from '../../data/breakMoves';
import {
  BREAK_CHOICES, advanceBreak, breakSteps, breakTimeUp, isAway, newBreakTimer, pickBreak,
  type BreakChoice, type BreakStep, type BreakTimer,
} from '../../rules/breaks';
import { handsBusy, handsInput, handsPass, newHandsOff, type DeviceInput, type HandsOff } from '../../rules/handsOff';
import type { BreakHistory } from '../../rules/types';
import { BASIN, basinTexture, bubble, choiceTexture, drawHands, tennisBallTexture } from '../art/breakArt';
import { BreakHero } from '../art/breakHero';
import { breathAt, poseAt, stillPoseAt, type Pose } from '../art/breakPoses';
import { DEFAULT_THEME } from '../art/characterPaint';
import { mayaIconTexture } from '../art/companionArt';
import { colourNumber } from '../art/heroArt';
import { STYLE, lighten } from '../art/style';
import { audio } from '../audio';
import { devBreak } from '../devBreak';
import { watchHands } from '../input/breakHands';
import { calm, reducedMotion } from '../motion';
import { SCENE, raceStartStop } from '../flow';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { ground, hills, sky } from '../ui/scenery';
import { BUTTON, makeButton, panel, text, type Focusable } from '../ui/widgets';

/** Everything that matters is inside a stage this wide, in the middle of any screen. */
const STAGE = 720;
const FLOOR = 500;
const HERO_SCALE = 5.4;
const RING_R = 52;
const HOLD_KEYS = ['Enter', 'NumpadEnter', 'Space'];

type Phase = 'choose' | 'session' | 'done' | 'grownup' | 'ball';

const NAMES: Record<BreakChoice, string> = { move: 'Move', water: 'Water', bathroom: 'Bathroom', air: 'Fresh air' };

/** What to do away from the screen. */
const SHOW: Record<Exclude<BreakChoice, 'move'>, { title: string; lines: string[]; wait?: string[] }> = {
  water: { title: 'Water time', lines: ['Thirsty? Have a drink of water.'] },
  bathroom: { title: 'Bathroom time', lines: ['Need the toilet? Go now,', 'and wash your hands.'] },
  air: {
    title: 'Fresh air time',
    lines: ['Go to a window or outside.', 'Take five slow breaths.'],
    wait: ['Now look far away.', 'Count slowly to 20.'],
  },
};

export class BreakScene extends MenuScene {
  private phase: Phase = 'choose';
  private choice: BreakChoice = 'move';
  private steps: BreakStep[] = [];
  private timer: BreakTimer = newBreakTimer();
  private history: BreakHistory = { last: [], used: [] };
  private timeShare = 1;
  /** Time on this screen, for the guard against presses left over from the one before. */
  private shownMs = 0;
  private lastWall = 0;
  private hero: BreakHero | null = null;
  private props: Phaser.GameObjects.Graphics | null = null;
  private basin: Phaser.GameObjects.Image | null = null;
  private clock: { g: Phaser.GameObjects.Graphics; x: number; y: number; count: Phaser.GameObjects.Text } | null = null;
  private note: Phaser.GameObjects.Text | null = null;
  private hands: HandsOff = newHandsOff();
  private handsNote: Phaser.GameObjects.Text | null = null;
  /** The grown-up's "Yes": how long it has been held, by which finger or mouse, or by which key. */
  private heldMs = 0;
  private holdPointer: Phaser.Input.Pointer | null = null;
  private holdKey: string | null = null;
  private yes: Focusable | null = null;
  private holdRing: Phaser.GameObjects.Graphics | null = null;
  /** What this frame drew of the things that move, for the development test hooks. */
  private drawn: { pose: Pose | null; breath: number | null; bubbles: number[]; ballY: number | null } = { pose: null, breath: null, bubbles: [], ballY: null };

  constructor() {
    super(SCENE.break);
  }

  protected setup(): void {
    this.phase = 'choose';
    this.steps = [];
    this.timer = newBreakTimer();
    this.shownMs = 0;
    this.scene.stop(SCENE.hud);
    this.scene.stop(SCENE.pads);
    session.save('auto'); // the break is owed from here until it is done

    this.hands = newHandsOff();
    this.dropHold();
    const stopWatching = watchHands((heard) => this.hear(heard));
    const down = (pointer: Phaser.Input.Pointer): void => {
      if (this.phase !== 'grownup' || this.shownMs < CONFIG.breaks.guardMs || !this.onYes(pointer)) return;
      this.holdPointer = pointer;
      this.heldMs = 0;
    };
    const up = (pointer: Phaser.Input.Pointer): void => {
      if (pointer === this.holdPointer) this.dropHold();
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, down);
    this.input.on(Phaser.Input.Events.POINTER_UP, up);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, up);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopWatching();
      this.input.off(Phaser.Input.Events.POINTER_DOWN, down);
      this.input.off(Phaser.Input.Events.POINTER_UP, up);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, up);
    });
  }

  private get step(): BreakStep | null {
    return this.steps[this.timer.step] ?? null;
  }

  private get left(): number {
    return (this.scale.width - STAGE) / 2;
  }

  // ----- What happens -----

  private guarded(act: () => void): () => void {
    return () => {
      if (this.shownMs >= CONFIG.breaks.guardMs) act();
    };
  }

  private screen(phase: Phase): void {
    this.phase = phase;
    this.shownMs = 0;
    this.dropHold();
    this.focusId = '';
    this.refresh();
  }

  private choose(choice: BreakChoice): void {
    if (this.phase !== 'choose') return;
    this.choice = choice;
    const { picked, history } = pickBreak(choice, BREAK_MOVES, session.state.breaks, Math.random);
    this.history = history;
    const share = (this.timeShare = devBreak().timeShare); // 1 in a build
    this.steps = breakSteps(choice, picked.map(breakMove)).map((s) => ({ ...s, ms: s.ms * share }));
    this.timer = newBreakTimer();
    this.hands = newHandsOff(); // the press that chose is no part of the check
    this.lastWall = Date.now();
    audio.sfx('chime0', 0.6);
    this.screen('session');
  }

  /** "Done" or "I'm back!": on to the grown-up, who has the last word, unless the check is switched off. */
  private finish(): void {
    if (this.phase !== 'done' || !breakTimeUp(this.timer, this.steps)) return;
    if (CONFIG.breaks.grownUp.enabled && session.settings.grownUpCheck) this.screen('grownup');
    else this.complete();
  }

  private complete(): void {
    session.finishBreak(this.history);
    audio.sfx('powerUp');
    this.screen('ball');
  }

  private notYet(): void {
    if (this.phase !== 'grownup') return;
    this.steps = [];
    this.timer = newBreakTimer();
    this.screen('choose');
  }

  protected tick(delta: number): void {
    this.shownMs += delta;
    if (this.phase === 'session') this.runClock(delta);
    else if (this.phase === 'grownup') this.runHold(delta);
    this.animate();
  }

  /** Something was touched, pressed or moved. */
  private hear(heard: DeviceInput): void {
    if (heard.kind === 'releaseAll' || (heard.kind === 'up' && heard.id === `key:${this.holdKey}`)) this.dropHold();
    if (this.phase !== 'session') return;
    this.runClock(0); // what has gone by so far still counts
    if (this.phase === 'session') this.hands = handsInput(this.hands, heard);
  }

  private runClock(delta: number): void {
    const now = Date.now();
    const away = !!this.step && isAway(this.step);
    // Time away counts with the screen off; a move only counts while it can be seen.
    const passed = away ? Math.max(0, now - this.lastWall) : Math.min(delta, 100);
    this.lastWall = now;
    const { state, counted } = handsPass(this.hands, passed);
    this.hands = state;
    const before = this.timer.step;
    this.timer = advanceBreak(this.timer, this.steps, counted);
    if (this.timer.step === before) return;
    const up = breakTimeUp(this.timer, this.steps);
    audio.sfx(up ? 'secretFound' : 'chime1', 0.6);
    if (!up) return this.refresh();
    session.rememberBreakMoves(this.history);
    this.screen('done');
  }

  // ----- The grown-up's "Yes" -----

  private onYes(pointer: Phaser.Input.Pointer): boolean {
    const b = this.yes;
    return !!b && Math.abs(pointer.x - b.x) <= b.w / 2 && Math.abs(pointer.y - b.y) <= b.h / 2;
  }

  private dropHold(): void {
    this.heldMs = 0;
    this.holdPointer = null;
    this.holdKey = null;
  }

  /** A held Enter or Space fills the ring; it takes a fresh press, not one left over from "Done". */
  protected handleKey(event: KeyboardEvent): boolean {
    if (this.phase !== 'grownup' || this.focusId !== 'grownup-yes' || !HOLD_KEYS.includes(event.code)) return false;
    if (!event.repeat && this.shownMs >= CONFIG.breaks.guardMs) {
      this.holdKey = event.code;
      this.heldMs = 0;
    }
    return true;
  }

  private runHold(delta: number): void {
    const pointer = this.holdPointer;
    const touching = !!pointer && pointer.isDown && this.onYes(pointer);
    const keying = this.holdKey !== null && this.focusId === 'grownup-yes';
    if (!touching && !keying) return this.dropHold();
    this.heldMs += Math.min(delta, 100);
    if (this.heldMs >= CONFIG.breaks.grownUp.holdMs) this.complete();
  }

  // ----- Drawing -----

  protected build(): void {
    this.hero = null;
    this.props = null;
    this.basin = null;
    this.clock = null;
    this.note = null;
    this.handsNote = null;
    this.yes = null;
    this.holdRing = null;
    this.drawn = { pose: null, breath: null, bubbles: [], ballY: null };
    sky(this, DEFAULT_THEME);
    hills(this, DEFAULT_THEME, 440);
    ground(this, DEFAULT_THEME, FLOOR);
    if (this.phase === 'choose') this.buildChoose();
    else if (this.phase === 'ball') this.buildBall();
    else if (this.phase === 'grownup') this.buildGrownUp();
    else this.buildSession();
    if (this.phase === 'session') {
      this.handsNote = text(this, this.left + STAGE / 2, 518, 'Hands off! Let your hands rest.', 26, {
        backgroundColor: '#fff3c4', padding: { x: 14, y: 4 },
      }).setVisible(false);
    }
    this.animate();
  }

  private heading(title: string, lines: readonly string[], size = 34): void {
    const x = this.left + STAGE / 2;
    const h = 58 + lines.length * 34;
    const words = [text(this, x, 38, title, size)];
    lines.forEach((line, i) => words.push(text(this, x, 76 + i * 33, line, 26)));
    const w = Math.min(STAGE, Math.max(...words.map((t) => t.width)) + 48);
    panel(this, x, 8 + h / 2, w, h).setAlpha(0.94);
    for (const t of words) this.children.bringToTop(t);
  }

  private standHero(x: number, scale = HERO_SCALE): void {
    this.add.ellipse(x, FLOOR + 2, 30 * scale, 6 * scale, STYLE.ink, 0.22);
    this.hero = new BreakHero(this, session.state.hero, x, FLOOR, scale);
    this.props = this.add.graphics();
  }

  private buildChoose(): void {
    this.heading('The thief is fast.', ["Let's get ready to catch them!"]);
    this.standHero(this.left + 100, 4.6);
    BREAK_CHOICES.forEach((choice, i) => {
      const [w, h] = [236, 176];
      const x = this.left + 236 + w / 2 + (i % 2) * (w + 14);
      const y = 140 + h / 2 + Math.floor(i / 2) * (h + 14);
      const item = this.button({ id: choice, label: '', x, y, w, h, onPress: this.guarded(() => this.choose(choice)) });
      item.label = NAMES[choice];
      if (choice === 'move') {
        // The hero, at it already.
        new BreakHero(this, session.state.hero, x, y + 32, 1.75).show(poseAt('moveIcon', 0, 1));
      } else this.add.image(x, y - 24, choiceTexture(this, choice, 100));
      text(this, x, y + h / 2 - 30, NAMES[choice], 30);
    });
  }

  private buildSession(): void {
    const done = this.phase === 'done';
    const step = this.step;
    const x = this.left;
    if (step?.kind === 'safety') {
      this.heading('Go slowly.', ['Stop if it hurts or you feel dizzy.']);
      this.standHero(x + 250);
      this.buildClock(x + 630, 210);
      return;
    }
    if (step?.kind === 'move') {
      const move = breakMove(step.moveId!);
      this.heading(move.name, move.lines);
      this.standHero(x + 250);
      this.buildClock(x + 630, 210);
      const moves = this.steps.filter((s) => s.kind === 'move');
      const count = moves.length > 1 ? `Move ${moves.indexOf(step) + 1} of ${moves.length}` : 'First, one move';
      text(this, x + 630, 284, count, 22, { backgroundColor: '#ffffffd0', padding: { x: 8, y: 3 } });
      return;
    }
    if (this.choice === 'move') {
      this.heading('Great job!', ['You are ready.']);
      this.standHero(x + 250);
      this.button({ id: 'break-done', label: 'Done', x: x + 560, y: 330, w: 240, h: 96, colour: BUTTON.go, size: 36, onPress: this.guarded(() => this.finish()) });
      return;
    }
    const show = SHOW[this.choice];
    const waiting = done || step?.kind === 'wait';
    if (waiting) this.heading('See you soon!', show.wait ?? show.lines);
    else this.heading(show.title, show.lines);
    this.standHero(x + 210);
    this.add.image(x + 560, 230, choiceTexture(this, this.choice, 150));
    if (done) {
      this.button({ id: 'break-back', label: "I'm back!", x: x + 560, y: 390, w: 250, h: 96, colour: BUTTON.go, size: 36, onPress: this.guarded(() => this.finish()) });
    } else if (waiting) {
      this.buildClock(x + 560, 390);
    } else if (this.choice === 'air') {
      this.note = text(this, x + 560, 450, '', 30, { backgroundColor: '#ffffffd0', padding: { x: 10, y: 4 } });
    }
  }

  private buildGrownUp(): void {
    const x = this.left + 490;
    this.heading('Grown-up: did the player take the break?', ['Hold "Yes" until the ring is full.'], 30);
    this.standHero(this.left + 170);
    this.yes = this.addFocusable(makeButton(this, { id: 'grownup-yes', label: '', x, y: 265, w: 340, h: 120, colour: BUTTON.go, onPress: () => {} }));
    this.yes.label = 'Yes';
    text(this, x + 40, 262, 'Hold: Yes', 36, { color: '#ffffff' });
    this.holdRing = this.add.graphics().setPosition(x - 112, 263);
    this.button({ id: 'grownup-notyet', label: 'Not yet', x, y: 420, w: 340, h: 84, size: 32, onPress: this.guarded(() => this.notYet()) });
  }

  private buildClock(x: number, y: number): void {
    const g = this.add.graphics();
    this.clock = { g, x, y, count: text(this, x, y, '', 34) };
  }

  private buildBall(): void {
    const x = this.left;
    this.heading('You got a tennis ball for Maya!', ['Maya can jump extra high with it.']);
    this.standHero(x + 210);
    this.add.image(x + 470, 260, tennisBallTexture(this, 120)).setName('ball');
    this.add.image(x + 610, 270, mayaIconTexture(this, 120));
    this.button({ id: 'break-race', label: 'To the race!', x: x + 540, y: 410, w: 270, h: 96, colour: BUTTON.go, size: 34, onPress: this.guarded(() => this.goNext(raceStartStop())) });
  }

  // ----- Every frame -----

  private animate(): void {
    const hero = this.hero;
    if (!hero) return;
    const { name, t, length } = this.loopNow();
    // Reduced motion: the same moves, shown at the ends of each movement with a cut between them.
    const pose = (reducedMotion() ? stillPoseAt : poseAt)(name, t, length);
    this.drawn.pose = pose;
    hero.show(pose);
    this.drawProps(hero, name, pose, t, length);
    this.drawClock();
    this.handsNote?.setVisible(handsBusy(this.hands));
    this.drawHold();
    const ball = this.children.getByName('ball') as Phaser.GameObjects.Image | null;
    ball?.setPosition(this.left + 470, 260 - calm(Math.abs(Math.sin(this.shownMs / 420)) * 36));
    this.drawn.ballY = ball?.y ?? null;
  }

  /** Which of the hero's loops is running, how far into it, and how long one move or breath is. */
  private loopNow(): { name: string; t: number; length: number } {
    const still = { t: this.shownMs, length: 1 };
    if (this.phase === 'ball') return { name: 'ball', ...still };
    if (this.phase === 'choose' || this.phase === 'grownup') return { name: 'wave', ...still };
    if (this.phase === 'done') return { name: this.choice === 'move' ? 'cheer' : 'wave', ...still };
    const step = this.step!;
    const t = this.timer.ms;
    if (step.kind === 'safety') return { name: 'wave', t: this.shownMs, length: 1 };
    if (step.kind === 'move') return { name: breakMove(step.moveId!).pose, t, length: step.ms };
    if (step.kind === 'wait') return { name: 'wave', t, length: 1 };
    if (this.choice === 'water') return { name: 'drink', t, length: 1 };
    if (this.choice === 'bathroom') return { name: t < step.ms * 0.4 ? 'wave' : 'wash', t, length: 1 };
    return { name: 'breathe', t, length: CONFIG.breaks.breathMs * this.timeShare };
  }

  private drawProps(hero: BreakHero, name: string, pose: Pose, t: number, length: number): void {
    const g = this.props!;
    g.clear();
    this.drawn.breath = null;
    this.drawn.bubbles = [];
    if (pose.hands && this.phase === 'session') {
      drawHands(g, this.left + 545, 410, 90, pose.hands, colourNumber(session.state.hero.skinTone), lighten(colourNumber(session.state.hero.outfitColour), 0.08));
    }
    if (name === 'wash') {
      // A basin under the hands, with its tap, and bubbles over it.
      const at = hero.at(5, -17);
      this.basin ??= this.add.image(at.x, at.y + 14, basinTexture(this)).setOrigin(BASIN.x / BASIN.w, BASIN.y / BASIN.h);
      this.children.bringToTop(g);
      for (let i = 0; i < 7; i++) {
        const rise = ((calm(t) / 900 + i / 7) % 1) * 44; // reduced motion: the bubbles hang where they are
        this.drawn.bubbles.push(rise);
        bubble(g, at.x - 36 + ((i * 29) % 72), at.y + 8 - rise, 5 + (i % 3) * 2);
      }
    }
    if (name === 'breathe') {
      // Reduced motion: the circle does not swell; the words under it count the breaths.
      const full = reducedMotion() ? 0.5 : breathAt(t, length);
      const [x, y] = [this.left + 560, 370];
      const r = 26 + full * 44;
      this.drawn.breath = r;
      g.fillStyle(0xbfe9ff, 0.9).fillCircle(x, y, r);
      g.fillStyle(0xe6f8ff, 0.9).fillCircle(x + r * 0.12, y - r * 0.14, r * 0.74);
      g.fillStyle(0xffffff).fillEllipse(x + r * 0.36, y - r * 0.42, r * 0.34, r * 0.24);
      g.lineStyle(6, 0x2f9be8).strokeCircle(x, y, r);
      const breaths = Math.round(this.step!.ms / length);
      const at = Math.min(breaths, Math.floor(t / length) + 1);
      this.note?.setText(`${t % length < length / 2 ? 'In' : 'Out'}  ${at} of ${breaths}`);
    }
  }

  private drawClock(): void {
    const step = this.step;
    if (!this.clock || !step) return;
    const { g, x, y, count } = this.clock;
    // Waiting: the ring covers the whole time away, the pictures included.
    const total = isAway(step) ? this.steps.filter(isAway).reduce((sum, s) => sum + s.ms, 0) : step.ms;
    const msLeft = step.ms - this.timer.ms;
    const share = Phaser.Math.Clamp(msLeft / total, 0, 1);
    g.clear();
    g.fillStyle(0xffffff, 0.94).fillCircle(x, y, RING_R + 6);
    g.lineStyle(12, 0xd9cfe8).strokeCircle(x, y, RING_R - 6);
    g.lineStyle(12, handsBusy(this.hands) ? 0x8b93a7 : 0x2f9e55).beginPath();
    g.arc(x, y, RING_R - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - share));
    g.strokePath();
    count.setText(`${Math.ceil(msLeft / 1000)}`);
  }

  private drawHold(): void {
    const g = this.holdRing;
    if (!g) return;
    const share = Math.min(1, this.heldMs / CONFIG.breaks.grownUp.holdMs);
    g.clear();
    g.fillStyle(0xffffff).fillCircle(0, 0, 36);
    g.lineStyle(10, 0xd9cfe8).strokeCircle(0, 0, 26);
    if (share <= 0) return;
    g.lineStyle(10, STYLE.ink).beginPath();
    g.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
    g.strokePath();
  }

  protected debugInfo(): Record<string, unknown> {
    const step = this.step;
    return {
      phase: this.phase,
      choice: this.choice,
      step: this.timer.step,
      kind: this.phase === 'session' ? step?.kind : null,
      moveId: this.phase === 'session' ? step?.moveId ?? null : null,
      moves: this.steps.flatMap((s) => (s.moveId ? [s.moveId] : [])),
      msLeft: step ? step.ms - this.timer.ms : 0,
      stepMs: this.steps.map((s) => s.ms),
      /** Time the session's clock has counted, all steps together. */
      countedMs: this.steps.slice(0, this.timer.step).reduce((sum, s) => sum + s.ms, this.timer.ms),
      busy: this.phase === 'session' && handsBusy(this.hands),
      heldMs: this.heldMs,
      drawn: this.drawn,
    };
  }
}
