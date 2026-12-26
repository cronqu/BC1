import { InputSource, InputState } from './InputState';
import { KeyboardSource } from './KeyboardSource';

/** Touch buttons are drawn by the HUD, which feeds this source. */
export const touchSource = new InputSource();
export const input = new InputState([new KeyboardSource(), touchSource]);
