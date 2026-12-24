/** The sound settings as a list of controls, shared by the title screen and the pause menu. */
import { CONFIG } from '../../config';
import { audio } from './index';

export type SoundControlId = 'music-down' | 'music-up' | 'effects-down' | 'effects-up' | 'mute';

export const SOUND_CONTROLS: readonly SoundControlId[] = ['music-down', 'music-up', 'effects-down', 'effects-up', 'mute'];

export function useSoundControl(id: SoundControlId): void {
  const step = CONFIG.audio.volumeStep;
  if (id === 'music-down') audio.musicVolume -= step;
  else if (id === 'music-up') audio.musicVolume += step;
  else if (id === 'effects-down') audio.effectsVolume -= step;
  else if (id === 'effects-up') audio.effectsVolume += step;
  else audio.muted = !audio.muted;
}

const percent = (v: number): string => `${Math.round(v * 100)}%`;

export const musicLabel = (): string => `Music ${percent(audio.musicVolume)}`;
export const effectsLabel = (): string => `Effects ${percent(audio.effectsVolume)}`;
export const muteLabel = (): string => (audio.muted ? 'Muted' : 'Sound on');
