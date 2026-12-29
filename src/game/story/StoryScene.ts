/** Plays one story from data.ts, then carries on with the game. */
import Phaser from 'phaser';
import { CONFIG } from '../../config';
import { CHARACTER_KEYS, largeCharacter } from '../art/characters';
import { largeCoin } from '../art/propArt';
import { audio, type TrackId } from '../audio';
import { SCENE, withoutPeek, type Stop } from '../flow';
import { drawHeroPreview, type HeroPreview } from '../player/HeroView';
import { session } from '../session';
import { MenuScene } from '../ui/MenuScene';
import { BUTTON, CAPTION, panel, setCaption, text } from '../ui/widgets';
import { STAGE_WIDTH, captionAt, getStory, musicAt, stateAt, type Story } from './data';
import { drawSet, house, prints, snow, speedLines } from './props';
import { calm } from '../motion';

type View =
  | { kind: 'hero'; hero: HeroPreview }
  | { kind: 'other'; object: Phaser.GameObjects.Image | Phaser.GameObjects.Container };

export class StoryScene extends MenuScene {
  private storyId = '';
  private story!: Story;
  private after?: Stop;
  private elapsed = 0;
  private views = new Map<string, View>();
  private marks = new Map<string, Phaser.GameObjects.Text>();
  private effects!: Phaser.GameObjects.Graphics;
  private flakes: Phaser.GameObjects.Graphics | null = null;
  private words!: Phaser.GameObjects.Text;
  private captionBox!: Phaser.GameObjects.Container;

  constructor() {
    super(SCENE.story);
  }

  protected setup(data: { storyId?: string; after?: Stop }): void {
    this.storyId = data.storyId ?? '';
    this.story = getStory(this.storyId) ?? getStory('world:none:start')!;
    this.after = data.after;
    this.elapsed = 0;
    // A tap anywhere skips, once the scene has had a moment to be seen.
    this.input.on(Phaser.Input.Events.POINTER_UP, this.lateSkip, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off(Phaser.Input.Events.POINTER_UP, this.lateSkip, this));
  }

  protected music(): TrackId {
    return musicAt(this.story, this.elapsed);
  }

  private skip(): void {
    // One Skip ends the whole intro, so the fly-over of the level is left out too.
    this.goNext(this.after && withoutPeek(this.after));
  }

  private lateSkip(): void {
    if (this.elapsed >= CONFIG.story.skipAfterMs) this.skip();
  }

  protected handleKey(event: KeyboardEvent): boolean {
    if (event.repeat) return true;
    // Choosing the Skip button is deliberate, so it works at once. Other keys wait a moment.
    const press = event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space';
    if (press && this.focusId === 'skip') this.skip();
    else this.lateSkip();
    return true;
  }

  protected debugInfo(): Record<string, unknown> {
    return {
      storyId: this.storyId,
      elapsed: this.elapsed,
      length: this.story.ms,
      caption: captionAt(this.story, this.elapsed),
      captionWidth: this.words.displayWidth,
      captionSize: parseInt(String(this.words.style.fontSize), 10),
    };
  }

  protected build(): void {
    this.views.clear();
    this.marks.clear();
    const { width, height } = this.scale;
    const before = this.children.length;
    drawSet(this, this.story);
    const coinKey = largeCoin(this, 1.4);
    for (const actor of this.story.actors) {
      if (actor.kind === 'hero') {
        this.views.set(actor.id, { kind: 'hero', hero: drawHeroPreview(this, session.state.hero, 0, 0, 2, this.story.theme) });
        continue;
      }
      const object =
        actor.kind === 'thief'
          ? this.add.image(0, 0, largeCharacter(this, CHARACTER_KEYS.thief, 1.9, this.story.theme)).setOrigin(0.5, 1)
          : actor.kind === 'coin' ? this.add.image(0, 0, coinKey)
          : actor.kind === 'prints' ? prints(this)
          : house(this);
      this.views.set(actor.id, { kind: 'other', object });
    }
    for (const actor of this.story.actors) {
      this.marks.set(actor.id, text(this, 0, 0, '!', 46, { color: '#ffffff', stroke: '#1d2433', strokeThickness: 8 }).setVisible(false));
    }
    this.effects = this.add.graphics();
    this.flakes = this.story.set === 'snow' ? this.add.graphics() : null;
    const back = panel(this, 0, 0, 480, 60);
    this.words = text(this, 0, 0, '', CAPTION.size);
    this.captionBox = this.add.container(STAGE_WIDTH / 2, 118, [back, this.words]);
    const stage = this.add.container(0, 0, this.children.list.slice(before) as Phaser.GameObjects.GameObject[]);
    stage.x = (width - STAGE_WIDTH) / 2;

    // Slim bars, so it reads as a little film.
    this.add.rectangle(0, 0, width, 20, 0x0c1524).setOrigin(0);
    this.add.rectangle(0, height - 20, width, 20, 0x0c1524).setOrigin(0);
    this.button({ id: 'skip', label: 'Skip', x: width - 76, y: 50, w: 124, onPress: () => this.skip(), colour: BUTTON.plain });
    this.place();
  }

  private place(): void {
    const margin = (this.scale.width - STAGE_WIDTH) / 2;
    const state = stateAt(this.story, this.elapsed, margin, calm(1));
    this.effects.clear();
    for (const [id, view] of this.views) {
      const s = state[id];
      if (view.kind === 'hero') {
        view.hero.running = s.moving;
        view.hero.container
          .setPosition(s.x, s.y)
          .setScale(s.facing * s.size, s.size)
          .setRotation(s.rotation)
          .setVisible(s.visible);
      } else {
        view.object.setPosition(s.x, s.y).setScale(s.size).setRotation(s.rotation).setVisible(s.visible);
        if ('setFlipX' in view.object && this.story.actors.find((a) => a.id === id)?.kind === 'thief') {
          view.object.setFlipX(s.facing < 0);
        }
      }
      this.marks.get(id)!.setPosition(s.x, s.y - 122).setVisible(s.alarm && s.visible);
      if (s.dashing && s.visible && calm(1)) speedLines(this.effects, s.x, s.y, Math.abs(s.x - 540) < 2, s.facing);
    }
    if (this.flakes) snow(this.flakes, calm(this.elapsed), this.scale.width); // held still with reduced motion
    const caption = captionAt(this.story, this.elapsed);
    // A world's arrival captions make room on the panel; the captions of the other stories are as they were.
    if (this.words.text !== caption) {
      if (/^world:\w+:start$/.test(this.storyId)) setCaption(this.words, caption);
      else this.words.setText(caption);
    }
    this.captionBox.setVisible(caption !== '');
  }

  protected tick(delta: number): void {
    const before = this.elapsed;
    this.elapsed += delta;
    for (const beat of this.story.beats) {
      if ('sfx' in beat && beat.at > before && beat.at <= this.elapsed) audio.sfx(beat.sfx);
    }
    audio.playMusic(musicAt(this.story, this.elapsed));
    if (this.elapsed >= this.story.ms) return this.goNext(this.after);
    this.place();
  }
}
