/** The one audio engine for the game. */
import { AudioEngine } from './engine';

export type { SfxId } from './engine';
export type { TrackId } from './tracks';
export { levelTrack } from './levelMusic';

export const audio = new AudioEngine();

/** Starts sound on the first tap or key press, and quiets it when the tab is hidden. Call once. */
export function installAudio(): void {
  const unlock = (): void => audio.unlock();
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(type, unlock, true);
  document.addEventListener('visibilitychange', () => audio.setHidden(document.visibilityState === 'hidden'));
}
