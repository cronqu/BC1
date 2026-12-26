/**
 * The music, as data. No Phaser and no Web Audio here, so tests can read it.
 *
 * To add a track, add an entry to the list. Each bar is eight eighth notes separated
 * by spaces: a note name ("C5", "F#4"), "-" to hold the note before, or "." for a rest.
 * Drum bars use "k" (soft thump), "s" (brush), "h" (tick) or ".".
 */
export interface Track {
  /** Beats per minute. */
  tempo: number;
  /** False for a one-shot jingle. */
  loop: boolean;
  voice: 'triangle' | 'sine' | 'bell';
  lead: readonly string[];
  bass: readonly string[];
  /** Repeated over the bars if shorter than the tune. */
  drums: readonly string[];
}

export const STEPS_PER_BAR = 8;

const list = {
  // Menus: a bright, strolling tune.
  title: {
    tempo: 108, loop: true, voice: 'triangle',
    lead: [
      'E5 . G5 . C6 - G5 .', 'A5 . G5 E5 D5 - . .', 'F5 . A5 . C6 - A5 .', 'G5 - E5 . D5 - . .',
      'E5 . G5 . C6 - D6 .', 'E6 . D6 C6 A5 - . .', 'F5 . A5 . G5 . B5 .', 'C6 - - . G5 . . .',
    ],
    bass: [
      'C3 . G3 . C3 . G3 .', 'A2 . E3 . A2 . E3 .', 'F2 . C3 . F2 . C3 .', 'G2 . D3 . G2 . D3 .',
      'C3 . G3 . C3 . G3 .', 'A2 . E3 . A2 . E3 .', 'F2 . C3 . G2 . D3 .', 'C3 . G3 . C3 - . .',
    ],
    drums: ['k . h . s . h .'],
  },
  // Story scenes: gentle and curious.
  story: {
    tempo: 92, loop: true, voice: 'triangle',
    lead: [
      'C5 . E5 . G5 - - .', 'A5 . G5 . E5 - - .', 'F5 . E5 . D5 . A4 .', 'D5 - - . G4 . . .',
      'C5 . E5 . G5 - - .', 'C6 . B5 . A5 - - .', 'F5 . G5 . A5 . F5 .', 'E5 - D5 - C5 - . .',
    ],
    bass: [
      'C3 - - - G3 - - -', 'A2 - - - E3 - - -', 'F2 - - - C3 - - -', 'G2 - - - D3 - - -',
      'C3 - - - G3 - - -', 'A2 - - - E3 - - -', 'F2 - - - F3 - - -', 'G2 - - - C3 - - -',
    ],
    drums: ['. . h . . . h .'],
  },
  // The thief appears or gets away: sneaky, never scary.
  storyTense: {
    tempo: 112, loop: true, voice: 'triangle',
    lead: [
      'A4 . C5 . E5 . D#5 .', 'E5 . . . C5 . A4 .', 'D5 . F5 . A5 . G#5 .', 'A5 . . . E5 . . .',
      'A4 . C5 . E5 . D#5 .', 'E5 . G5 . F5 . E5 .', 'D5 . C5 . B4 . G#4 .', 'A4 - . . E4 . . .',
    ],
    bass: [
      'A2 . E3 . A2 . E3 .', 'A2 . E3 . A2 . E3 .', 'D3 . A3 . D3 . A3 .', 'A2 . E3 . A2 . E3 .',
      'A2 . E3 . A2 . E3 .', 'C3 . G3 . C3 . G3 .', 'D3 . A3 . E3 . B3 .', 'A2 . E3 . A2 . . .',
    ],
    drums: ['k . h h k . h .'],
  },
  // A win: bouncy.
  storyHappy: {
    tempo: 120, loop: true, voice: 'triangle',
    lead: [
      'G5 G5 . E5 G5 . C6 .', 'B5 . G5 . D5 - . .', 'A5 A5 . F5 A5 . C6 .', 'B5 . D6 . C6 - . .',
      'E6 . D6 . C6 . G5 .', 'A5 . B5 . C6 . E5 .', 'F5 . A5 . G5 . B5 .', 'C6 - - . C5 . . .',
    ],
    bass: [
      'C3 . G3 . E3 . G3 .', 'G2 . D3 . B2 . D3 .', 'F2 . C3 . A2 . C3 .', 'G2 . D3 . C3 . G3 .',
      'C3 . G3 . E3 . G3 .', 'A2 . E3 . C3 . E3 .', 'F2 . C3 . G2 . D3 .', 'C3 . G3 . C3 . . .',
    ],
    drums: ['k . h . s . h h'],
  },
  // The opening race through town.
  town: {
    tempo: 126, loop: true, voice: 'triangle',
    lead: [
      'G4 . B4 D5 G5 . D5 .', 'E5 . G5 . D5 - B4 .', 'C5 . E5 G5 A5 . G5 .', 'F#5 . E5 . D5 - . .',
      'G4 . B4 D5 G5 . B5 .', 'A5 . G5 E5 C5 - . .', 'D5 . F#5 . A5 . C6 .', 'B5 - G5 . G5 . . .',
    ],
    bass: [
      'G2 . D3 . G2 . D3 .', 'E3 . B3 . G2 . D3 .', 'C3 . G3 . C3 . G3 .', 'D3 . A3 . D3 . A3 .',
      'G2 . D3 . G2 . D3 .', 'C3 . G3 . C3 . G3 .', 'D3 . A3 . D3 . F#3 .', 'G2 . D3 . G2 . . .',
    ],
    drums: ['k . h . s . h .'],
  },
  // World 1: sparkly, like little bells.
  ice: {
    tempo: 96, loop: true, voice: 'bell',
    lead: [
      'E6 . B5 . G5 . B5 .', 'D6 . A5 . F#5 - . .', 'C6 . G5 . E5 . G5 .', 'B5 . F#5 . D#5 - . .',
      'E5 . G5 . B5 . E6 .', 'F#6 . D6 . A5 - . .', 'G6 . E6 . C6 . A5 .', 'B5 - - . E6 . . .',
    ],
    bass: [
      'E3 - - - B3 - - -', 'D3 - - - A3 - - -', 'C3 - - - G3 - - -', 'B2 - - - F#3 - - -',
      'E3 - - - B3 - - -', 'D3 - - - A3 - - -', 'A2 - - - E3 - - -', 'B2 - - - E3 - - -',
    ],
    drums: ['. . h . . . h h'],
  },
  // World 2: warm and unhurried, a little mysterious, over a soft hand drum.
  desert: {
    tempo: 88, loop: true, voice: 'triangle',
    lead: [
      'D5 - F#5 G5 A5 - - .', 'A#5 . A5 G5 F#5 - D5 .', 'G5 - A5 G5 F#5 . D#5 .', 'D5 - - - . . A4 .',
      'D5 - F#5 G5 A5 - C6 .', 'A#5 . A5 G5 A5 - - .', 'G5 . F#5 D#5 F#5 . G5 .', 'D5 - - - . . . .',
    ],
    bass: [
      'D3 - - . A3 . D3 .', 'G2 - - . D3 . G2 .', 'C3 - - . G3 . C3 .', 'D3 - - . A3 . D3 .',
      'D3 - - . A3 . D3 .', 'G2 - - . D3 . G2 .', 'D#3 - - . A#3 . D#3 .', 'D3 - - . A3 . D3 .',
    ],
    drums: ['k . . h k . h .'],
  },
  // World 3: a sunny walking tune to hum.
  countryside: {
    tempo: 104, loop: true, voice: 'triangle',
    lead: [
      'F5 - A5 - C6 . A5 .', 'A#5 . A5 . G5 - - .', 'E5 - G5 - A#5 . G5 .', 'A5 . G5 . F5 - - .',
      'F5 - A5 - C6 . D6 .', 'C6 . A#5 . A5 - F5 .', 'G5 . G5 A5 G5 . E5 .', 'F5 - - . C5 . F5 .',
      'D6 . D6 . C6 - A5 .', 'C6 . C6 . A#5 - G5 .', 'A#5 . D6 . C6 . A5 .', 'G5 - - . C5 . E5 .',
      'F5 - A5 - C6 . D6 .', 'C6 . A#5 . A5 - F5 .', 'G5 . A5 . G5 . E5 .', 'F5 - - - . . . .',
    ],
    bass: [
      'F2 . C3 . A2 . C3 .', 'G2 . D3 . C3 . E3 .', 'C3 . G3 . E3 . G3 .', 'F2 . C3 . F2 . A2 .',
      'F2 . C3 . A2 . C3 .', 'A#2 . F3 . F2 . C3 .', 'C3 . G3 . C3 . E3 .', 'F2 . C3 . F2 . . .',
      'A#2 . F3 . F2 . C3 .', 'C3 . G3 . E3 . G3 .', 'G2 . D3 . F2 . C3 .', 'C3 . G2 . C3 . E3 .',
      'F2 . C3 . A2 . C3 .', 'A#2 . F3 . F2 . C3 .', 'C3 . G3 . C3 . E3 .', 'F2 . C3 . F2 - . .',
    ],
    drums: ['k . h . k . h h'],
  },
  // World 4: high and floating, with room to breathe between the notes.
  sky: {
    tempo: 84, loop: true, voice: 'sine',
    lead: [
      'D5 - G5 - - . B5 .', 'C#6 - - A5 - - . .', 'B5 - G5 - - . E5 .', 'F#5 - - - . . D5 .',
      'D5 - G5 - - . B5 .', 'C#6 - - E6 - - . .', 'D6 . B5 . C6 . A5 .', 'G5 - - - . . . .',
      'E5 . G5 . C6 - - .', 'B5 - - G5 - - . .', 'A5 . C6 . E6 - - .', 'D6 - - - . . A5 .',
      'E5 . G5 . C6 - - .', 'D6 - - B5 - - . .', 'C6 . A5 . F#5 . A5 .', 'G5 - - - . . . .',
    ],
    bass: [
      'G2 - - - D3 - - -', 'A2 - - - E3 - - -', 'E3 - - - B3 - - -', 'D3 - - - A3 - - -',
      'G2 - - - D3 - - -', 'A2 - - - E3 - - -', 'D3 - - - F#3 - - -', 'G2 - - - D3 - - -',
      'C3 - - - G3 - - -', 'G2 - - - D3 - - -', 'A2 - - - E3 - - -', 'D3 - - - A3 - - -',
      'C3 - - - G3 - - -', 'G2 - - - D3 - - -', 'D3 - - - A3 - - -', 'G2 - - - - - . .',
    ],
    drums: ['. . . . h . . .', '. . h . . . h .'],
  },
  // World 5: a toy box march. Short plucked notes that hop about, then a turn-around.
  cube: {
    tempo: 112, loop: true, voice: 'triangle',
    lead: [
      'A4 . E5 . C#5 . E5 .', 'F#5 . E5 . C#5 - . .', 'D5 . A5 . F#5 . A5 .', 'G#5 . E5 . B4 - . .',
      'A4 . E5 . C#5 . E5 .', 'A5 . G#5 F#5 E5 - . .', 'D5 F#5 . D5 B4 D5 . G#4', 'A4 - . . E5 . A5 .',
      'C#6 . . A5 . . F#5 .', 'B5 . . G#5 . . E5 .', 'A5 . . F#5 . . D5 .', 'E5 . G#5 . B5 - . .',
      'C#6 . . A5 . . F#5 .', 'B5 . . G#5 . . E5 .', 'D5 . E5 . F#5 . G#5 .', 'A5 - - . . . . .',
    ],
    bass: [
      'A2 . E3 . A2 . E3 .', 'F#2 . C#3 . F#2 . C#3 .', 'D3 . A3 . D3 . A3 .', 'E3 . B3 . E3 . B2 .',
      'A2 . E3 . A2 . E3 .', 'F#2 . C#3 . A2 . E3 .', 'D3 . A3 . E3 . B3 .', 'A2 . E3 . A2 . . .',
      'F#2 . C#3 . F#2 . C#3 .', 'E3 . B3 . E3 . B3 .', 'D3 . A3 . D3 . A3 .', 'E3 . B3 . E3 . G#3 .',
      'F#2 . C#3 . F#2 . C#3 .', 'E3 . B3 . E3 . B3 .', 'D3 . A3 . E3 . B3 .', 'A2 . E3 . A2 . . .',
    ],
    drums: ['k . h . k h s .'],
  },
  // World 8: a big old house at tea time. A gentle grand march, with a music-box curl at the end of each half.
  mansion: {
    tempo: 100, loop: true, voice: 'bell',
    lead: [
      'G5 - D5 . B4 . D5 .', 'G5 - . A5 B5 - G5 .', 'C6 - A5 . E5 . A5 .', 'F#5 . G5 . A5 - . .',
      'B5 - G5 . D5 . G5 .', 'C6 . B5 . A5 - E5 .', 'D5 . F#5 . A5 . C6 .', 'B5 - G5 - . . . .',
      'E5 - G5 . B5 - . A5', 'G5 . E5 . B4 - . .', 'C5 - E5 . G5 - . F#5', 'E5 . C5 . G4 - . .',
      'A4 . C5 . E5 . A5 .', 'G5 . F#5 . E5 . C5 .', 'D5 . E5 . F#5 . A5 .', 'G5 - - . D5 . G4 .',
    ],
    bass: [
      'G2 . D3 . G3 . D3 .', 'G2 . D3 . G3 . D3 .', 'A2 . E3 . A3 . E3 .', 'D3 . A3 . D3 . C3 .',
      'G2 . D3 . G3 . D3 .', 'C3 . G3 . A2 . E3 .', 'D3 . A3 . D3 . F#3 .', 'G2 . D3 . G2 . . .',
      'E2 . B2 . E3 . B2 .', 'E2 . B2 . E3 . D3 .', 'C3 . G3 . C3 . G3 .', 'C3 . G3 . C3 . B2 .',
      'A2 . E3 . A3 . E3 .', 'A2 . E3 . C3 . A2 .', 'D3 . A3 . D3 . A2 .', 'G2 . D3 . G2 . . .',
    ],
    drums: ['k . h . s . h .', 'k . h . s . h h'],
  },
  // World 7: a cosy night. A music box over tiptoe steps, with an owl's two notes at the turns.
  scary: {
    tempo: 90, loop: true, voice: 'bell',
    lead: [
      'D5 . A5 . F5 - E5 .', 'D5 . . . . . A4 .', 'C5 . G5 . E5 - D5 .', 'C#5 - . . A4 . . .',
      'D5 . A5 . C6 - A5 .', 'A#5 . G5 . D5 - . .', 'F5 E5 . D5 . C#5 . E5', 'D5 - - . . . . .',
      'F5 - - A5 - - G5 .', 'E5 - - C5 - - . .', 'D5 - - F5 - - E5 .', 'C#5 - - - E5 - . .',
      'F5 . A5 . D6 - C6 .', 'A#5 . A5 . G5 - . .', 'F5 . D5 . E5 . C#5 .', 'D5 - . . G4 . F4 .',
    ],
    bass: [
      'D3 . . A3 . . F3 .', 'D3 . . A3 . . . .', 'C3 . . G3 . . E3 .', 'A2 . . E3 . . . .',
      'D3 . . A3 . . F3 .', 'G2 . . D3 . . A#2 .', 'A2 . . E3 . . C#3 .', 'D3 . . A2 . . D2 .',
      'F2 . . C3 . . A2 .', 'C3 . . G3 . . E3 .', 'A#2 . . F3 . . D3 .', 'A2 . . E3 . . C#3 .',
      'D3 . . A3 . . F3 .', 'G2 . . D3 . . A#2 .', 'A2 . . E3 . . A2 .', 'D3 . . A2 . . D2 .',
    ],
    drums: ['. . . h . . . .', '. . . h . . h .'],
  },
  // World 6: Rungtown. The tune keeps going up three notes at a time, like feet on rungs, and skips down.
  ladder: {
    tempo: 104, loop: true, voice: 'sine',
    lead: [
      'G4 B4 D5 . A4 C5 E5 .', 'B4 D5 G5 - . . D5 .', 'C5 E5 G5 . D5 F#5 A5 .', 'G5 - F#5 E5 D5 - . .',
      'G4 B4 D5 . A4 C5 E5 .', 'B4 D5 G5 . A5 . B5 .', 'C6 . G5 E5 A5 . E5 C5', 'D5 F#5 A5 - C6 - . .',
      'E5 . G5 . B5 - G5 .', 'C5 . E5 . A5 - E5 .', 'A4 C5 E5 G5 F#5 . A5 .', 'G5 - . D5 G4 - . .',
    ],
    bass: [
      'G2 . D3 . A2 . E3 .', 'G2 . D3 . G2 . B2 .', 'C3 . G3 . D3 . A3 .', 'B2 . D3 . G2 . D3 .',
      'G2 . D3 . A2 . E3 .', 'G2 . D3 . D3 . G3 .', 'C3 . G3 . A2 . E3 .', 'D3 . A3 . D3 . F#3 .',
      'E3 . B3 . E3 . B3 .', 'A2 . E3 . A2 . E3 .', 'A2 . E3 . D3 . A3 .', 'G2 . D3 . G2 . . .',
    ],
    drums: ['k . h . k . h h'],
  },
  // The race with the thief: faster.
  race: {
    tempo: 144, loop: true, voice: 'triangle',
    lead: [
      'A4 C5 E5 . A5 . E5 .', 'G5 . E5 C5 D5 E5 . .', 'F5 . A5 . C6 . A5 .', 'G5 . B5 . D6 . B5 .',
      'A4 C5 E5 . A5 . C6 .', 'B5 . G5 E5 G5 A5 . .', 'F5 E5 D5 . E5 D5 C5 .', 'B4 . E5 . A5 - . .',
    ],
    bass: [
      'A2 A2 E3 . A2 A2 E3 .', 'C3 C3 G3 . C3 C3 G3 .', 'F2 F2 C3 . F2 F2 C3 .', 'G2 G2 D3 . G2 G2 D3 .',
      'A2 A2 E3 . A2 A2 E3 .', 'E3 E3 B3 . E3 E3 B3 .', 'D3 D3 A3 . D3 D3 A3 .', 'E3 E3 B3 . A2 . . .',
    ],
    drums: ['k h s h k h s h'],
  },
  // ----- The victory scene (phase 6): a short, happy tune for the whole town. -----
  victory: {
    tempo: 116, loop: true, voice: 'bell',
    lead: [
      'F5 . A5 C6 . A5 F5 .', 'G5 . A#5 D6 . A#5 G5 .', 'A5 . C6 F6 . E6 D6 .', 'C6 - A5 . C6 - . .',
      'D6 . C6 A#5 . D6 F6 .', 'C6 . A5 F5 . A5 C6 .', 'A#5 . G5 E5 . G5 C6 .', 'F5 - A5 . F5 - . .',
    ],
    bass: [
      'F2 . C3 . A2 . C3 .', 'G2 . D3 . A#2 . D3 .', 'F2 . C3 . A2 . C3 .', 'F2 . C3 . F3 . C3 .',
      'A#2 . F3 . D3 . F3 .', 'F2 . C3 . A2 . C3 .', 'C3 . G3 . E3 . G3 .', 'F2 . C3 . F2 - . .',
    ],
    drums: ['k . h h s . h .'],
  },
  // Jingles.
  win: {
    tempo: 132, loop: false, voice: 'bell',
    lead: ['C5 E5 G5 C6 - G5 C6 E6', '- - - . . . . .'],
    bass: ['C3 - - - G3 - - -', 'C3 - - . . . . .'],
    drums: ['. . . k . . . k'],
  },
  lose: {
    tempo: 100, loop: false, voice: 'triangle',
    lead: ['G5 - E5 - C5 - D5 -', 'C5 - - - . . . .'],
    bass: ['E3 - - - G2 - - -', 'C3 - - - . . . .'],
    drums: ['. . . . . . . .'],
  },
} satisfies Record<string, Track>;

export type TrackId = keyof typeof list;
export const TRACKS: Record<TrackId, Track> = list;

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** MIDI number of a note name such as "C4" or "F#5", or null if it is not one. */
export function midi(name: string): number | null {
  const match = /^([A-G])(#?)([1-7])$/.exec(name);
  return match ? 12 * (Number(match[3]) + 1) + SEMITONES[match[1]] + (match[2] ? 1 : 0) : null;
}

export interface Note {
  step: number;
  midi: number;
  /** Length in steps. */
  length: number;
}

/** The notes of one line, with held notes joined. */
export function notes(bars: readonly string[]): Note[] {
  const out: Note[] = [];
  let open: Note | null = null;
  bars.join(' ').trim().split(/\s+/).forEach((token, step) => {
    if (token === '-') {
      if (open) open.length += 1;
      return;
    }
    const value = midi(token);
    open = value === null ? null : { step, midi: value, length: 1 };
    if (open) out.push(open);
  });
  return out;
}
