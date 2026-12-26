import { InputSource, type Button } from './InputState';

const KEYS: Record<string, Button> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'jump',
  KeyE: 'action',
  Escape: 'pause',
};

export class KeyboardSource extends InputSource {
  private codes = new Set<string>();

  constructor() {
    super();
    window.addEventListener('keydown', (e) => {
      const button = KEYS[e.code];
      if (!button || e.ctrlKey || e.metaKey) return; // leave browser shortcuts alone
      e.preventDefault(); // stop the page scrolling
      if (e.repeat) return;
      this.codes.add(e.code);
      this.press(button);
    });
    window.addEventListener('keyup', (e) => {
      const button = KEYS[e.code];
      if (!button) return;
      e.preventDefault();
      this.codes.delete(e.code);
      // Two keys can drive one button (Right and D), so release only when both are up.
      if (![...this.codes].some((c) => KEYS[c] === button)) this.release(button);
    });
    window.addEventListener('blur', () => {
      this.codes.clear();
      this.clear();
    });
  }
}
