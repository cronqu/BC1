/** Every level by id. Ids: "practice", "openingRace", "world:<worldId>", "race:<worldId>". */
import { desertWorld } from './desert';
import { desertRace } from './desertRace';
import { iceWorld } from './ice';
import { iceRace } from './iceRace';
import { normalWorld } from './normal';
import { normalRace } from './normalRace';
import { openingRace } from './openingRace';
import { practiceYard } from './practiceYard';
import { testWorld } from './testWorld';
import { countrysideDemo, countrysideRaceDemo, desertDemo, desertRaceDemo } from './themeDemo';
import type { LevelData } from './types';

const LEVELS: Record<string, LevelData> = {
  practice: practiceYard,
  openingRace,
  'race:ice': iceRace,
  'world:ice': iceWorld,
  'race:normal': normalRace,
  'world:normal': normalWorld,
  'race:desert': desertRace,
  'world:desert': desertWorld,
  'test:world': testWorld, // development playtest: every element close together
  // Development fixtures that show everything a theme can draw.
  'test:desert': desertDemo,
  'test:countryside': countrysideDemo,
  'test:race-desert': desertRaceDemo,
  'test:race-countryside': countrysideRaceDemo,
};

export function getLevel(id: string): LevelData | null {
  return LEVELS[id] ?? null;
}

export function levelIds(): string[] {
  return Object.keys(LEVELS);
}
