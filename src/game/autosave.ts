/** Saves on a timer and when the tab is hidden or closed. Install once from main.ts. */
import { CONFIG } from '../config';
import { session } from './session';

export function installAutosave(): void {
  window.setInterval(() => session.save('auto'), CONFIG.save.autosaveMs);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') session.save('auto');
  });
  window.addEventListener('pagehide', () => session.save('auto'));
}
