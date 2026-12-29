/** The Mansion's levels as registered, for the things that need to see all of them at once. */
import { getLevel } from '../../levels';
import type { LevelData, SecretData } from '../../levels/types';
import { session } from '../session';
import { coinsElsewhere, mansionLevelIds, type ManorSet } from './mansionPlan';

/** Which set a level belongs to. Works on a copy of the level too: the `mansion` block is the same object. */
export const manorSetOf = (level: LevelData): ManorSet =>
  mansionLevelIds('test').some((id) => getLevel(id)?.mansion === level.mansion) ? 'test' : 'real';

/** The lobby and floors of this level's set that exist. */
export const manorLevels = (level: LevelData): LevelData[] =>
  mansionLevelIds(manorSetOf(level)).flatMap((id) => getLevel(id) ?? []);

export function manorCoinsElsewhere(level: LevelData): number {
  if (!level.mansion) return 0;
  return coinsElsewhere(level.mansion, manorLevels(level), session.state.progress.collectedCoinIds);
}

/** The two secrets are spread over the floors, so the pause menu counts them all. */
export const manorSecrets = (level: LevelData): SecretData[] => manorLevels(level).flatMap((l) => l.secrets ?? []);
