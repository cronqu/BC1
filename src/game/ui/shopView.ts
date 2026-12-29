/**
 * "Treats for Maya", the shop inside the portal panel (PortalPanel.ts): a card for the dog treat and one for the
 * wheel of cheese. The rules of buying and refusing are in rules/shop.ts; this only draws them.
 */
import type Phaser from 'phaser';
import { CONFIG } from '../../config';
import { cheeseRefusal, treatRefusal, type GameState, type ShopRefusal } from '../../rules';
import { cheeseTexture, treatTexture } from '../art/treatArt';
import { BUTTON, bevel, type ButtonSpec } from './widgets';

const K = CONFIG.companion;
const seconds = K.treat.addMs / 1000;

export type Goods = 'treat' | 'cheese';

/** What the panel lends the shop, so that its words and buttons behave like the rest of it. */
export interface ShopCanvas {
  scene: Phaser.Scene;
  say(x: number, y: number, value: string, size: number, color?: string, wrap?: number): void;
  button(spec: ButtonSpec, disabled?: boolean): void;
}

const riding = (state: GameState): boolean => (state.progress.companionMs ?? 0) > 0;
const needs = (state: GameState, cost: number): string => (state.score < cost ? `You need ${cost - state.score} more coins.` : '');

/** The line under a card: why it cannot be bought, or what is held. Empty when there is nothing to say. */
export function cardStatus(state: GameState, goods: Goods): string {
  if (goods === 'treat') {
    const refusal: ShopRefusal | null = treatRefusal(state);
    if (refusal === 'full') return `Maya's treat bag is full: ${K.maxTreats} treats.`;
    if (refusal === 'used') return 'Maya has had her run. No more treats needed!';
    if (needs(state, K.treat.cost)) return needs(state, K.treat.cost);
    if (riding(state)) return 'Maya eats it at once!';
    const held = state.shop.treats;
    return held ? `Saved for Maya: ${held} of ${K.maxTreats} (+${held * seconds} s).` : '';
  }
  const refusal = cheeseRefusal(state);
  if (refusal === 'held') return state.progress.companionWinged ? 'Maya has her wings!' : 'A cheese is ready. Find Maya!';
  if (refusal === 'used') return 'Maya has had her run here. Try in the next world.';
  if (needs(state, K.cheese.cost)) return needs(state, K.cheese.cost);
  return riding(state) ? 'Wings for this very ride!' : '';
}

/** What to say once something has been bought. */
export function thanks(state: GameState, goods: Goods): string {
  if (goods === 'treat') return riding(state) ? `Yum! ${seconds} more seconds!` : "Yum! Saved for Maya's next run.";
  return riding(state) ? 'Wings on! You will fly after this ride.' : 'Cheese packed! Find Maya to give her wings.';
}

/** True when the card's button works. */
export const canBuy = (state: GameState, goods: Goods): boolean =>
  goods === 'treat'
    ? !treatRefusal(state) && state.score >= K.treat.cost
    : !cheeseRefusal(state) && state.score >= K.cheese.cost;

const CARDS: Record<Goods, { name: string; does: string; cost: number; art: (scene: Phaser.Scene, size: number) => string }> = {
  treat: { name: 'Dog treat', does: `Maya mode lasts ${seconds} seconds longer.`, cost: K.treat.cost, art: treatTexture },
  cheese: { name: 'Wheel of cheese', does: 'Wings! Maya flies you to the next world.', cost: K.cheese.cost, art: cheeseTexture },
};

/**
 * The two cards side by side between top + 130 and top + 386 of a panel `w` wide about `cx`. The Mansion has no
 * next world, so there it sells treats only.
 */
export function drawShop(on: ShopCanvas, state: GameState, cx: number, top: number, w: number, buy: (goods: Goods) => void): void {
  const goods: Goods[] = state.worldOrder[state.worldIndex] === 'mansion' ? ['treat'] : ['treat', 'cheese'];
  const gap = 20;
  const cardW = Math.min(340, (w - 60) / 2);
  goods.forEach((what, i) => {
    const x = cx + (i - (goods.length - 1) / 2) * (cardW + gap);
    const card = CARDS[what];
    bevel(on.scene, x - cardW / 2, top + 130, cardW, 256, 18, 0xfff6e2, { line: 0xc98a3c });
    on.scene.add.image(x, top + 170, card.art(on.scene, 68));
    on.say(x, top + 214, card.name, 25);
    on.say(x, top + 252, card.does, 17, '#1d2433', cardW - 16);
    on.say(x, top + 290, cardStatus(state, what), 17, '#8a2f9e', cardW - 16);
    const open = canBuy(state, what);
    on.button(
      // 70 tall stays 48 CSS px even on a 667 by 375 phone.
      { id: `buy-${what}`, label: `Buy for ${card.cost} coins`, x, y: top + 342, w: cardW - 32, h: 70, size: 24, colour: open ? BUTTON.go : 0xaab0c0, onPress: () => buy(what) },
      !open,
    );
  });
}
