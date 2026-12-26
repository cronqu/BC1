import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { peekPoints, planPeek } from '../src/game/level/peekPlan';
import { captionAt, getStory, stateAt, storyIds } from '../src/game/story/data';
import { getLevel } from '../src/levels';
import { validateLevel } from '../src/levels/validate';

const generic = ['world:desert:start', 'race:desert:start', 'world:desert:end'];

describe('story data', () => {
  it('has the stories of the first loop', () => {
    expect(storyIds()).toEqual(
      expect.arrayContaining(['openingRace:won', 'openingRace:lost', 'world:ice:start', 'race:ice:start', 'world:ice:end']),
    );
  });

  it.each([...storyIds(), ...generic])('%s is well formed', (id) => {
    const story = getStory(id)!;
    expect(story.ms).toBeGreaterThanOrEqual(8000);
    expect(story.ms).toBeLessThanOrEqual(15_000);
    const who = story.actors.map((a) => a.id);
    let last = 0;
    for (const beat of story.beats) {
      expect(beat.at).toBeGreaterThanOrEqual(last);
      expect(beat.at).toBeLessThan(story.ms);
      last = beat.at;
      if ('who' in beat) expect(who).toContain(beat.who);
      if ('caption' in beat) expect(beat.caption.split(/\s+/).length).toBeLessThanOrEqual(8);
    }
    expect(captionAt(story, story.ms)).not.toBe('');
  });

  it('has no story for an unknown id', () => {
    expect(getStory('nothing')).toBeNull();
  });

  it('works out where everyone is from the time', () => {
    const story = getStory('openingRace:won')!;
    expect(stateAt(story, 0, 100).hero.x).toBe(-190);
    expect(stateAt(story, 2000, 100).hero.x).toBe(190);
    expect(stateAt(story, story.ms).thief.visible).toBe(false);
  });
});

describe('the fly-over before a level', () => {
  const view = { width: 960, height: 540 };
  const home = (id: string) => ({ x: 0, y: Math.max(0, getLevel(id)!.height - view.height) });

  it.each([
    ['world:ice', 6000, 9000],
    ['openingRace', 3000, 4000],
    ['race:ice', 3000, 4000],
  ])('%s takes its time and ends where it began', (id, min, max) => {
    const plan = planPeek(getLevel(id)!, home(id), view);
    expect(plan.totalMs).toBeGreaterThanOrEqual(min);
    expect(plan.totalMs).toBeLessThanOrEqual(max);
    expect(plan.at(0)).toMatchObject(home(id));
    expect(plan.at(plan.totalMs)).toMatchObject(home(id));
    for (const stop of getLevel(id)!.peek!) expect(stop.caption!.split(/\s+/).length).toBeLessThanOrEqual(8);
  });

  it('keeps a whole intro under 20 seconds', () => {
    const intro = (story: string, level: string): number => getStory(story)!.ms + planPeek(getLevel(level)!, home(level), view).totalMs;
    expect(intro('world:ice:start', 'world:ice')).toBeLessThan(20_000);
    expect(intro('race:ice:start', 'race:ice')).toBeLessThan(20_000);
    expect(CONFIG.menu.introMs + planPeek(getLevel('openingRace')!, home('openingRace'), view).totalMs).toBeLessThan(20_000);
  });

  it('works out stops for a level that lists none', () => {
    const world = { ...getLevel('world:ice')!, peek: undefined };
    const points = peekPoints(world);
    expect(points.length).toBeGreaterThanOrEqual(3);
    expect(points.length).toBeLessThanOrEqual(5);
    expect(points.some((p) => p.caption === "Find the thief's house")).toBe(true);
    const bare = { ...world, houses: [], stash: undefined, flag: undefined };
    expect(peekPoints(bare)).toHaveLength(3);
    expect(peekPoints({ ...getLevel('race:ice')!, peek: undefined })).toHaveLength(2);
  });

  it('reports a stop outside the level', () => {
    const bad = { ...getLevel('world:ice')!, peek: [{ x: -5, y: 100 }] };
    expect(validateLevel(bad)).toContain('a peek stop is outside the level');
  });
});
