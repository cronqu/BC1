/** Hears every touch, press, key and mouse movement while the break is up, for the hands-off rule. */
import type { DeviceInput } from '../../rules/handsOff';

/** Returns the way to stop listening. */
export function watchHands(hear: (input: DeviceInput) => void): () => void {
  const key = (e: KeyboardEvent): string => `key:${e.code || e.key}`;
  const listeners: [string, (e: Event) => void][] = [
    ['keydown', (e) => hear({ kind: 'down', id: key(e as KeyboardEvent) })],
    ['keyup', (e) => {
      // A Mac sends no release for keys let go while Command is held.
      if ((e as KeyboardEvent).key === 'Meta') hear({ kind: 'releaseAll' });
      else hear({ kind: 'up', id: key(e as KeyboardEvent) });
    }],
    ['pointerdown', (e) => hear({ kind: 'down', id: `pointer:${(e as PointerEvent).pointerId}` })],
    ['pointerup', (e) => hear({ kind: 'up', id: `pointer:${(e as PointerEvent).pointerId}` })],
    ['pointercancel', (e) => hear({ kind: 'up', id: `pointer:${(e as PointerEvent).pointerId}` })],
    ['pointermove', (e) => {
      const p = e as PointerEvent;
      if (p.pointerType === 'mouse') hear({ kind: 'move', x: p.clientX, y: p.clientY });
    }],
    ['wheel', () => hear({ kind: 'nudge' })],
    ['blur', () => hear({ kind: 'releaseAll' })],
  ];
  const options = { capture: true, passive: true };
  for (const [type, heard] of listeners) window.addEventListener(type, heard, options);
  return () => {
    for (const [type, heard] of listeners) window.removeEventListener(type, heard, options);
  };
}
