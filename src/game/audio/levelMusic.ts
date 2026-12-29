/** Which tune a level plays. A later world only needs an entry here (and its track in tracks.ts). */
import type { LevelKind } from '../../levels/types';
import type { ThemeId } from '../art/style';
import type { TrackId } from './tracks';

const WORLD: Partial<Record<ThemeId, TrackId>> = { ice: 'ice', desert: 'desert', countryside: 'countryside', sky: 'sky', cube: 'cube', rung: 'ladder', spooky: 'scary',
  manorLobby: 'mansion', manorClock: 'mansion', manorAttic: 'mansion', manorBasement: 'mansion', manorKitchen: 'mansion', manorBallroom: 'mansion', manorOutside: 'mansion' };
const THIEF_RACE: Partial<Record<ThemeId, TrackId>> = {};

export function levelTrack(level: { kind: LevelKind; theme: ThemeId }): TrackId {
  if (level.kind === 'thiefRace') return THIEF_RACE[level.theme] ?? 'race';
  if (level.kind === 'world') return WORLD[level.theme] ?? 'town';
  return 'town';
}
