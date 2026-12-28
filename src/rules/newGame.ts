import { CONFIG } from '../config';
import { NAMES } from '../names';
import { startingLives } from './lives';
import { createMansion } from './mansion';
import { freshProgress } from './progress';
import type { Rng } from './random';
import type { GameSettings } from './settings';
import { noItems } from './shop';
import { shuffleSlides } from './slides';
import type { GameState, HeroLook } from './types';

export function defaultHero(): HeroLook {
  return {
    name: NAMES.defaultHero,
    skinTone: '#e0ac7e',
    hairStyle: 'short',
    hairColour: '#5a3620',
    outfitColour: '#2f7de1',
    accessory: 'none',
  };
}

export function createNewGame(opts: { rng?: Rng; easyMode?: boolean; settings?: GameSettings } = {}): GameState {
  const rng = opts.rng ?? Math.random;
  const easyMode = opts.easyMode ?? false;
  return {
    version: CONFIG.saveVersion,
    score: 0,
    scoreAtWorldEntry: 0,
    lives: startingLives(easyMode),
    worldOrder: [...CONFIG.worlds.defaultOrder],
    worldIndex: 0,
    easyMode,
    easyBonusUsed: false,
    hero: defaultHero(),
    openingRaceDone: false,
    slides: shuffleSlides(rng),
    slidePicked: null,
    progress: freshProgress(),
    shop: noItems(),
    shopAtWorldEntry: noItems(),
    mayaPlaces: {},
    mansion: createMansion(rng),
    stats: { playTimeMs: 0, coinsCollected: 0, livesLost: 0, foundSecretIds: [] },
    settings: opts.settings ?? null,
    ball: null,
    breaks: { last: [], used: [] },
  };
}
