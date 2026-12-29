/** The sound settings as a list of controls, for the settings panel. */
import { CONFIG } from '../../config';
import type { Preferences } from '../../rules/settings';

export type SoundControlId = 'music-down' | 'music-up' | 'effects-down' | 'effects-up' | 'mute';

export const SOUND_CONTROLS: readonly SoundControlId[] = ['music-down', 'music-up', 'effects-down', 'effects-up', 'mute'];

const volume = (value: number): number => Math.min(1, Math.max(0, Math.round(value * 100) / 100));

/** What pressing a sound control changes. */
export function soundPatch(id: SoundControlId, now: Preferences): Partial<Preferences> {
  const step = CONFIG.audio.volumeStep;
  if (id === 'music-down') return { musicVolume: volume(now.musicVolume - step) };
  if (id === 'music-up') return { musicVolume: volume(now.musicVolume + step) };
  if (id === 'effects-down') return { effectsVolume: volume(now.effectsVolume - step) };
  if (id === 'effects-up') return { effectsVolume: volume(now.effectsVolume + step) };
  return { muted: !now.muted };
}

export const percent = (v: number): string => `${Math.round(v * 100)}%`;
