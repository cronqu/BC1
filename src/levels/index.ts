/** Every level by id. Ids: "practice", "openingRace", "world:<worldId>", "race:<worldId>". */
import { cubeWorld } from './cube';
import { cubeRace } from './cubeRace';
import { desertWorld } from './desert';
import { desertRace } from './desertRace';
import { fallingWorld } from './falling';
import { fallingRace } from './fallingRace';
import { iceWorld } from './ice';
import { iceRace } from './iceRace';
import { ladderWorld } from './ladder';
import { ladderRace } from './ladderRace';
import { mansionFloors, mansionLobby } from './mansion';
import { mansionRace } from './mansionRace';
import { normalWorld } from './normal';
import { normalRace } from './normalRace';
import { openingRace } from './openingRace';
import { practiceYard } from './practiceYard';
import { testFalling } from './testFalling';
import { scaryWorld } from './scary';
import { scaryRace } from './scaryRace';
import { testScary } from './testScary';
import { testCube } from './testCube';
import { testDogLevels } from './testDog';
import { testDogArtLevels } from './testDogArt';
import { testLadder } from './testLadder';
import { testManorFloors, testManorLobby, testManorRace } from './testManor';
import { testWorld } from './testWorld';
import { countrysideDemo, countrysideRaceDemo, cubeDemo, cubeRaceDemo, desertDemo, desertRaceDemo, manorDemos, rungDemo, rungRaceDemo, rungStreetDemo, skyDemo, skyRaceDemo, spookyDemo, spookyRaceDemo } from './themeDemo';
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
  'race:ladder': ladderRace,
  'world:ladder': ladderWorld,
  'race:scary': scaryRace,
  'world:scary': scaryWorld,
  // World 8, the Mansion: the entrance hall, the five floors and the race up the wall.
  'world:mansion': mansionLobby,
  ...mansionFloors,
  'race:mansion': mansionRace,
  'test:world': testWorld, // development playtest: every element close together
  'test:falling': testFalling, // development playtest: gliding and scrolling drops
  'test:scary': testScary, // development playtest: the dark, lanterns and ghosts
  'test:cube': testCube, // development playtest: turning rooms
  ...testDogLevels, // development playtest: Maya mode (test:dog-*)
  ...testDogArtLevels, // development fixtures: Maya's poses and the hidden names (test:dog-art, test:dog-art-<theme>)
  'test:ladder': testLadder, // development playtest: sliding and rolling ladders, a tall climb
  // Development playtest: a tiny Mansion (lobby, five floors, roof race).
  'test:manor-lobby': testManorLobby,
  ...Object.fromEntries(Object.entries(testManorFloors).map(([style, data]) => [`test:manor-floor-${style}`, data])),
  'test:manor-race': testManorRace,
  // Development fixtures that show everything a theme can draw.
  'test:desert': desertDemo,
  'test:countryside': countrysideDemo,
  'test:race-desert': desertRaceDemo,
  'test:race-countryside': countrysideRaceDemo,
  'test:sky': skyDemo,
  'test:cube-demo': cubeDemo,
  'test:race-sky': skyRaceDemo,
  'test:race-cube': cubeRaceDemo,
  'test:rung': rungDemo,
  'test:rung-street': rungStreetDemo,
  'test:spooky': spookyDemo,
  'test:race-rung': rungRaceDemo,
  'test:race-spooky': spookyRaceDemo,
  ...Object.fromEntries(Object.entries(manorDemos).map(([name, data]) => [`test:manor-theme-${name}`, data])),
};

export function getLevel(id: string): LevelData | null {
  return LEVELS[id] ?? null;
}

export function levelIds(): string[] {
  return Object.keys(LEVELS);
}
