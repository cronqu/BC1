/** Every level by id. Ids: "practice", "openingRace", "world:<worldId>", "race:<worldId>". */
import { cubeWorld } from './cube';
import { cubeRace } from './cubeRace';
import { desertWorld } from './desert';
import { desertRace } from './desertRace';
import { fallingWorld } from './falling';
import { fallingRace } from './fallingRace';
import { iceWorld } from './ice';
import { iceRace } from './iceRace';
import { normalWorld } from './normal';
import { normalRace } from './normalRace';
import { openingRace } from './openingRace';
import { practiceYard } from './practiceYard';
import { testFalling } from './testFalling';
import { testCube } from './testCube';
import { testWorld } from './testWorld';
import { countrysideDemo, countrysideRaceDemo, cubeDemo, cubeRaceDemo, desertDemo, desertRaceDemo, skyDemo, skyRaceDemo } from './themeDemo';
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
  'race:falling': fallingRace,
  'world:falling': fallingWorld,
  'race:cube': cubeRace,
  'world:cube': cubeWorld,
  'test:world': testWorld, // development playtest: every element close together
  'test:falling': testFalling, // development playtest: gliding and scrolling drops
  'test:cube': testCube, // development playtest: turning rooms
  // Development fixtures that show everything a theme can draw.
  'test:desert': desertDemo,
  'test:countryside': countrysideDemo,
  'test:race-desert': desertRaceDemo,
  'test:race-countryside': countrysideRaceDemo,
  'test:sky': skyDemo,
  'test:cube-demo': cubeDemo,
  'test:race-sky': skyRaceDemo,
  'test:race-cube': cubeRaceDemo,
};

export function getLevel(id: string): LevelData | null {
  return LEVELS[id] ?? null;
}

export function levelIds(): string[] {
  return Object.keys(LEVELS);
}
