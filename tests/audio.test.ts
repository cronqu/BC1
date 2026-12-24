import { describe, expect, it } from 'vitest';
import { levelTrack } from '../src/game/audio/levelMusic';
import { STEPS_PER_BAR, TRACKS, midi, notes, type TrackId } from '../src/game/audio/tracks';

const ids = Object.keys(TRACKS) as TrackId[];
const tokens = (bar: string): string[] => bar.trim().split(/\s+/);

describe('music data', () => {
  it('has every track the game asks for', () => {
    for (const id of ['title', 'story', 'storyTense', 'storyHappy', 'town', 'ice', 'race', 'win', 'lose']) {
      expect(ids).toContain(id);
    }
  });

  it.each(ids)('%s is well formed', (id) => {
    const track = TRACKS[id];
    expect(track.tempo).toBeGreaterThanOrEqual(60);
    expect(track.tempo).toBeLessThanOrEqual(180);
    if (track.loop) {
      expect(track.lead.length).toBeGreaterThanOrEqual(8);
      expect(track.lead.length).toBeLessThanOrEqual(16);
    }
    expect(track.bass.length).toBe(track.lead.length);
    for (const bar of [...track.lead, ...track.bass]) {
      expect(tokens(bar)).toHaveLength(STEPS_PER_BAR);
      for (const token of tokens(bar)) if (token !== '.' && token !== '-') expect(midi(token)).not.toBeNull();
    }
    for (const bar of track.drums) {
      expect(tokens(bar)).toHaveLength(STEPS_PER_BAR);
      for (const token of tokens(bar)) expect(['k', 's', 'h', '.']).toContain(token);
    }
    // Notes stay in a gentle range.
    for (const note of notes(track.lead)) expect(note.midi >= 60 && note.midi <= 96).toBe(true);
    for (const note of notes(track.bass)) expect(note.midi >= 36 && note.midi <= 64).toBe(true);
  });

  it('joins held notes and leaves rests out', () => {
    expect(notes(['C4 - - . D4 . . E4'])).toEqual([
      { step: 0, midi: 60, length: 3 },
      { step: 4, midi: 62, length: 1 },
      { step: 7, midi: 64, length: 1 },
    ]);
  });

  it('chooses the tune from the kind of level and its theme', () => {
    expect(levelTrack({ kind: 'openingRace', theme: 'town' })).toBe('town');
    expect(levelTrack({ kind: 'world', theme: 'ice' })).toBe('ice');
    expect(levelTrack({ kind: 'thiefRace', theme: 'ice' })).toBe('race');
  });
});
