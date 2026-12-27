/**
 * Music and sound effects made with the Web Audio API. No audio files.
 * Nothing here throws: if audio is missing or blocked, the game carries on in silence.
 */
import { CONFIG } from '../../config';
import { STEPS_PER_BAR, TRACKS, notes, type Note, type Track, type TrackId } from './tracks';

export type SfxId = 'ghostTell' | 'lantern' | 'coin' | 'jump' | 'land' | 'hurt' | 'click' | 'countdown' | 'go' | 'save' | 'portalHum' | 'portalOpen' | 'portalUse' | 'stormWarn' | 'stormBlow'
  // Falling world
  | 'glide' | 'edgeWarn' | 'edgePush'
  // Cube world
  | 'turn'
  // Secrets (mini games)
  | 'chime0' | 'chime1' | 'chime2' | 'chime3' | 'secretStart' | 'secretFound' | 'tick' | 'tryAgain'
  // Power-ups
  | 'powerUp' | 'pop'
  // Kinder play: a bump from a helper, and the rescue bubble
  | 'bump' | 'rescue'
  // Ladder world: a rolling ladder's warning, and the rattle as it rolls
  | 'ladderWarn' | 'ladderRoll'
  // Maya mode: the dog's bark, an enemy popping and the ride's jingle
  | 'bark' | 'poof' | 'rideStart';

export interface Settings {
  musicVolume: number;
  effectsVolume: number;
  muted: boolean;
}

interface Playing {
  id: TrackId;
  track: Track;
  gain: GainNode;
  lead: Note[];
  bass: Note[];
  drums: string[];
  steps: number;
  step: number;
  time: number;
}

const A = CONFIG.audio;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

function loadSettings(): Settings {
  const settings: Settings = { musicVolume: A.musicVolume, effectsVolume: A.effectsVolume, muted: false };
  try {
    const saved = JSON.parse(window.localStorage.getItem(A.storageKey) ?? '{}') as Partial<Settings>;
    if (typeof saved.musicVolume === 'number') settings.musicVolume = clamp01(saved.musicVolume);
    if (typeof saved.effectsVolume === 'number') settings.effectsVolume = clamp01(saved.effectsVolume);
    if (typeof saved.muted === 'boolean') settings.muted = saved.muted;
  } catch {
    // Unreadable or blocked storage: keep the defaults.
  }
  return settings;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private failed = false;
  private master!: GainNode;
  private musicBus!: GainNode;
  private duckBus!: GainNode;
  private effectsBus!: GainNode;
  private noise!: AudioBuffer;
  private playing: Playing | null = null;
  /** The track that should be heard, even before audio is allowed to start. */
  private wanted: TrackId | null = null;
  private paused = false;
  private settings = loadSettings();
  private scheduled = 0;
  private jingles: TrackId[] = [];
  private effects: Partial<Record<SfxId, number>> = {};

  /** Call from a tap or key press: browsers only allow sound after one. */
  unlock(): void {
    this.safely(() => {
      if (!this.ctx) this.build();
      if (this.ctx && this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {});
    });
  }

  private build(): void {
    if (this.failed) return;
    const Ctor = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) {
      this.failed = true;
      return;
    }
    try {
      const ctx = new Ctor();
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      const soften = ctx.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = A.lowPassHz;
      soften.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(soften);
      this.duckBus = ctx.createGain();
      this.duckBus.connect(this.musicBus);
      this.effectsBus = ctx.createGain();
      this.effectsBus.connect(soften);
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.ctx = ctx;
      this.applySettings();
      this.duckBus.gain.value = this.paused ? A.pausedLevel : 1;
      window.setInterval(() => this.safely(() => this.schedule()), A.schedulerMs);
    } catch {
      this.failed = true;
    }
  }

  private safely(run: () => void): void {
    try {
      run();
    } catch {
      // Sound is never worth stopping the game for.
    }
  }

  // ----- Music -----

  /** Cross-fades to a track. Does nothing if it is already the one playing. */
  playMusic(id: TrackId, opts: { fadeMs?: number } = {}): void {
    if (this.wanted === id) return;
    this.wanted = id;
    this.safely(() => {
      this.drop(opts.fadeMs ?? A.fadeMs);
      this.schedule();
    });
  }

  stopMusic(fadeMs: number = A.fadeMs): void {
    this.wanted = null;
    this.safely(() => this.drop(fadeMs));
  }

  private drop(fadeMs: number): void {
    const old = this.playing;
    if (!old || !this.ctx) return;
    this.playing = null;
    const now = this.ctx.currentTime;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setValueAtTime(old.gain.gain.value, now);
    old.gain.gain.linearRampToValueAtTime(0, now + fadeMs / 1000);
    window.setTimeout(() => this.safely(() => old.gain.disconnect()), fadeMs + 500);
  }

  private prepare(id: TrackId, out: AudioNode): Playing {
    const ctx = this.ctx!;
    const track = TRACKS[id];
    const gain = ctx.createGain();
    gain.connect(out);
    const drums = track.drums.join(' ').trim().split(/\s+/);
    return {
      id, track, gain, drums,
      lead: notes(track.lead),
      bass: notes(track.bass),
      steps: track.lead.length * STEPS_PER_BAR,
      step: 0,
      time: ctx.currentTime + 0.05,
    };
  }

  /** Queues notes a little ahead on the audio clock, so dropped frames do not disturb the beat. */
  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.wanted) return;
    if (!this.playing) {
      this.playing = this.prepare(this.wanted, this.duckBus);
      const fade = this.playing.gain.gain;
      fade.setValueAtTime(0, ctx.currentTime);
      fade.linearRampToValueAtTime(1, ctx.currentTime + A.fadeMs / 1000);
    }
    const p = this.playing;
    // After a stall, carry on from now instead of playing everything that was missed at once.
    if (p.time < ctx.currentTime) p.time = ctx.currentTime + 0.05;
    while (p.time < ctx.currentTime + A.lookAheadMs / 1000) this.playStep(p);
  }

  private playStep(p: Playing): void {
    const length = 60 / p.track.tempo / 2;
    const at = p.step % p.steps;
    for (const n of p.lead) if (n.step === at) this.voice(p, n, length, p.track.voice, A.leadLevel);
    for (const n of p.bass) if (n.step === at) this.voice(p, n, length, 'sine', A.bassLevel);
    const hit = p.drums[p.step % p.drums.length];
    if (hit === 'k') this.tone(p.gain, p.time, 130, 0.14, A.drumLevel * 2.5, 'sine', 55);
    else if (hit === 's') this.hiss(p.gain, p.time, 1800, 0.09, A.drumLevel);
    else if (hit === 'h') this.hiss(p.gain, p.time, 6000, 0.04, A.drumLevel * 0.6);
    p.step += 1;
    p.time += length;
  }

  private voice(p: Playing, n: Note, stepSeconds: number, voice: Track['voice'], level: number): void {
    const hz = hertz(n.midi);
    const held = n.length * stepSeconds;
    this.scheduled += 1;
    if (voice === 'bell') {
      this.tone(p.gain, p.time, hz, held + 0.5, level * 0.8, 'sine');
      this.tone(p.gain, p.time, hz * 3, 0.25, level * 0.18, 'sine');
    } else {
      this.tone(p.gain, p.time, hz, held * 0.95 + 0.04, level, voice);
    }
  }

  /** One note with a soft start and end, optionally sliding to another pitch. */
  private tone(
    out: AudioNode, time: number, hz: number, seconds: number, level: number,
    type: OscillatorType, slideTo?: number,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, time);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, time + seconds);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(level, time + Math.min(0.02, seconds / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + seconds);
    osc.connect(gain).connect(out);
    osc.start(time);
    osc.stop(time + seconds + 0.02);
  }

  private hiss(out: AudioNode, time: number, hz: number, seconds: number, level: number): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = this.noise;
    band.type = 'bandpass';
    band.frequency.value = hz;
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + seconds);
    source.connect(band).connect(gain).connect(out);
    source.start(time, Math.random() * 0.5, seconds + 0.02);
  }

  /** A gust: soft noise that swells and fades while its pitch slides. */
  private wind(out: AudioNode, time: number, fromHz: number, toHz: number, seconds: number, level: number): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = this.noise;
    source.loop = true; // the noise is only a second long
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(fromHz, time);
    band.frequency.exponentialRampToValueAtTime(toHz, time + seconds);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(level, time + seconds * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + seconds);
    source.connect(band).connect(gain).connect(out);
    source.start(time, Math.random() * 0.5);
    source.stop(time + seconds + 0.02);
  }

  /** A short one-shot tune. The looping music steps back while it plays. */
  jingle(id: TrackId): void {
    this.jingles = [...this.jingles.slice(-9), id];
    this.safely(() => {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const once = this.prepare(id, this.musicBus);
      while (once.step < once.steps) this.playStep(once);
      const seconds = once.time - ctx.currentTime;
      const duck = this.duckBus.gain;
      duck.cancelScheduledValues(ctx.currentTime);
      duck.setValueAtTime(A.jingleDuckLevel, ctx.currentTime);
      duck.setValueAtTime(A.jingleDuckLevel, ctx.currentTime + seconds);
      duck.linearRampToValueAtTime(this.paused ? A.pausedLevel : 1, ctx.currentTime + seconds + 0.6);
      window.setTimeout(() => this.safely(() => once.gain.disconnect()), seconds * 1000 + 1000);
    });
  }

  // ----- Effects -----

  /** A way into the effects from one side (-1 left, 1 right). Without stereo panning, the middle. */
  private panned(pan: number): AudioNode {
    const ctx = this.ctx!;
    if (!ctx.createStereoPanner) return this.effectsBus;
    const side = ctx.createStereoPanner();
    side.pan.value = Math.max(-1, Math.min(1, pan));
    side.connect(this.effectsBus);
    window.setTimeout(() => this.safely(() => side.disconnect()), 1500);
    return side;
  }

  /** `strength` (0 to 1) makes a clue sound quieter and `pan` moves it to one side; most effects ignore both. */
  sfx(id: SfxId, strength = 1, pan = 0): void {
    this.effects[id] = (this.effects[id] ?? 0) + 1;
    this.safely(() => {
      const ctx = this.ctx;
      // Skipped rather than queued while sound is not running.
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.01;
      const out = pan ? this.panned(pan) : this.effectsBus;
      const play = (hz: number, delay: number, seconds: number, level: number, slide?: number, type: OscillatorType = 'sine'): void =>
        this.tone(out, t + delay, hz, seconds, level, type, slide);
      switch (id) {
        case 'coin':
          play(1319, 0, 0.08, 0.16);
          play(1976, 0.05, 0.16, 0.14);
          break;
        case 'jump':
          play(300, 0, 0.14, 0.14, 620, 'triangle');
          break;
        case 'land':
          this.hiss(out, t, 300, 0.07, 0.06);
          break;
        case 'hurt':
          play(440, 0, 0.3, 0.18, 180, 'triangle');
          break;
        case 'bump': // a soft double tap and two little coin notes
          play(330, 0, 0.12, 0.12, 250, 'triangle');
          play(1047, 0.09, 0.09, 0.05);
          play(784, 0.17, 0.14, 0.05);
          break;
        case 'rescue': // a gentle rising bubble
          [523, 659, 784, 1047].forEach((hz, i) => play(hz, i * 0.12, 0.3, 0.08, hz * 1.06));
          break;
        case 'ladderWarn': // two creaky knocks, then a third
          [0, 0.22, 0.55].forEach((at, i) => play(i === 2 ? 392 : 330, at, 0.14, 0.11, i === 2 ? 294 : 262, 'triangle'));
          break;
        case 'ladderRoll': // a wooden rattle
          [0, 0.07, 0.14, 0.21].forEach((at, i) => {
            play(220 + i * 45, at, 0.05, 0.07, undefined, 'triangle');
            this.hiss(out, t + at, 1200, 0.03, 0.04);
          });
          break;
        case 'click':
          play(660, 0, 0.06, 0.12, 880, 'triangle');
          break;
        case 'countdown':
          play(587, 0, 0.18, 0.18, undefined, 'triangle');
          break;
        case 'go':
          play(880, 0, 0.35, 0.18, undefined, 'triangle');
          break;
        // Each chime has its own bell note.
        case 'chime0':
        case 'chime1':
        case 'chime2':
        case 'chime3': {
          const hz = hertz([72, 76, 79, 84][Number(id.slice(-1))]);
          play(hz, 0, 0.6, 0.17);
          play(hz * 3, 0, 0.22, 0.04);
          break;
        }
        case 'secretStart':
          play(988, 0, 0.12, 0.08);
          play(1319, 0.08, 0.2, 0.08);
          break;
        case 'secretFound':
          [72, 76, 79, 84, 79, 84].forEach((n, i) => play(hertz(n), i * 0.11, i === 5 ? 0.5 : 0.16, 0.13, undefined, 'triangle'));
          break;
        // A gentle rising shimmer, after the "secret found" tune has had its say.
        case 'powerUp':
          [76, 83, 88].forEach((n, i) => play(hertz(n), 0.7 + i * 0.09, i === 2 ? 0.5 : 0.2, 0.09));
          break;
        case 'pop':
          play(520, 0, 0.09, 0.13, 1040);
          this.hiss(out, t, 1600, 0.05, 0.05);
          break;
        case 'tick':
          play(1568, 0, 0.04, 0.06);
          break;
        case 'tryAgain':
          play(392, 0, 0.18, 0.09);
          play(330, 0.14, 0.3, 0.09);
          break;
        case 'save':
          play(784, 0, 0.18, 0.1);
          play(1047, 0.1, 0.3, 0.1);
          break;
        case 'stormWarn':
          this.wind(out, t, 250, 900, 1.6, 0.16);
          break;
        case 'stormBlow':
          this.wind(out, t, 800, 550, 1.4, 0.2);
          break;
        case 'glide':
          this.wind(out, t, 320, 760, 0.45, 0.1);
          play(523, 0.02, 0.25, 0.05, 659);
          break;
        case 'edgeWarn':
          play(659, 0, 0.22, 0.07, 587);
          play(659, 0.24, 0.3, 0.07, 587);
          break;
        case 'edgePush':
          this.wind(out, t, 1100, 320, 0.5, 0.2);
          break;
        case 'turn': // a soft wooden roll and two round notes
          this.wind(out, t, 380, 700, 0.6, 0.09);
          play(262, 0.02, 0.3, 0.09, 330, 'triangle');
          play(392, 0.3, 0.34, 0.08, 440, 'triangle');
          break;
        case 'ghostTell': // a silly wobbly "woo-oo-OOP"
          play(330, 0, 0.34, 0.09, 494);
          play(494, 0.32, 0.34, 0.08, 349);
          play(392, 0.68, 0.2, 0.08, 880, 'triangle');
          break;
        case 'lantern': // a soft puff and two warm notes
          this.hiss(out, t, 900, 0.18, 0.04);
          play(523, 0.04, 0.35, 0.09);
          play(784, 0.16, 0.6, 0.08);
          break;
        case 'portalHum':
          play(392, 0, 0.9, 0.09 * strength, 415);
          play(587, 0.12, 0.8, 0.06 * strength, 622);
          break;
        case 'portalOpen':
          play(330, 0, 0.3, 0.1, 660);
          play(495, 0.1, 0.35, 0.09, 990);
          break;
        case 'bark': { // two short, happy yaps; quieter from far off
          const near = Math.max(0.01, strength);
          play(392, 0, 0.08, 0.1 * near, 587, 'square');
          play(294, 0.06, 0.07, 0.07 * near, 220, 'square');
          play(440, 0.17, 0.09, 0.1 * near, 659, 'square');
          play(330, 0.24, 0.09, 0.07 * near, 247, 'square');
          this.hiss(out, t, 900, 0.05, 0.05 * near);
          break;
        }
        case 'poof': // a soft puff and a little upward twinkle
          this.hiss(out, t, 700, 0.22, 0.09);
          play(523, 0.03, 0.14, 0.09, 1047);
          play(1568, 0.14, 0.2, 0.05);
          break;
        case 'rideStart': // a skipping tune that climbs
          [72, 76, 79, 76, 79, 84, 88].forEach((n, i) => play(hertz(n), i * 0.1, i === 6 ? 0.55 : 0.14, 0.12, undefined, 'triangle'));
          break;
        case 'portalUse':
          [523, 659, 784, 988, 1175].forEach((hz, i) => play(hz, i * 0.08, 0.35, 0.11, undefined, 'triangle'));
          this.hiss(out, t, 2400, 0.5, 0.04);
          break;
      }
    });
  }

  // ----- Settings and pausing -----

  get musicVolume(): number {
    return this.settings.musicVolume;
  }

  set musicVolume(value: number) {
    this.change({ musicVolume: clamp01(Math.round(value * 100) / 100) });
  }

  get effectsVolume(): number {
    return this.settings.effectsVolume;
  }

  set effectsVolume(value: number) {
    this.change({ effectsVolume: clamp01(Math.round(value * 100) / 100) });
  }

  get muted(): boolean {
    return this.settings.muted;
  }

  set muted(value: boolean) {
    this.change({ muted: value });
  }

  private change(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    this.safely(() => this.applySettings());
    try {
      window.localStorage.setItem(A.storageKey, JSON.stringify(this.settings));
    } catch {
      // Blocked storage: the choice lasts until the page is closed.
    }
  }

  private applySettings(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.settings.muted ? 0 : 1;
    this.musicBus.gain.value = this.settings.musicVolume;
    this.effectsBus.gain.value = this.settings.effectsVolume;
  }

  /** Lowers the music while the game is paused. */
  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.safely(() => {
      if (!this.ctx) return;
      this.duckBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.duckBus.gain.setTargetAtTime(paused ? A.pausedLevel : 1, this.ctx.currentTime, 0.1);
    });
  }

  /** Silences everything while the tab is hidden. */
  setHidden(hidden: boolean): void {
    this.safely(() => {
      if (!this.ctx) return;
      void (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
    });
  }

  /** Read only, for the development test hooks. */
  state() {
    return {
      context: this.ctx?.state ?? ('none' as const),
      track: this.wanted,
      sounding: this.playing?.id ?? null,
      paused: this.paused,
      scheduled: this.scheduled,
      jingles: [...this.jingles],
      effects: { ...this.effects },
      ...this.settings,
    };
  }
}
