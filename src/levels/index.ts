/** Every level by id. Ids: "practice", "openingRace", "world:<worldId>", "race:<worldId>". */
import { iceWorld } from './ice';
import { iceRace } from './iceRace';
import { openingRace } from './openingRace';
import { practiceYard } from './practiceYard';
import { testWorld } from './testWorld';
import type { LevelData } from './types';

const LEVELS: Record<string, LevelData> = {
  practice: practiceYard,
  openingRace,
  'race:ice': iceRace,
  'world:ice': iceWorld,
  'test:world': testWorld, // development playtest: every element close together
};

export function getLevel(id: string): LevelData | null {
  return LEVELS[id] ?? null;
}

export function levelIds(): string[] {
  return Object.keys(LEVELS);
}
