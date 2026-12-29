import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { getLevel } from '../src/levels';
import { mansionLevelIds } from '../src/game/level/mansionPlan';
import { validateLevel } from '../src/levels/validate';
import {
  activePowerUps,
  cancelNextCost,
  chargeBump,
  chargeHazard,
  completeWorld,
  deserialize,
  endRace,
  enterWorld,
  finishSecret,
  grantPowerUp,
  hasPowerUp,
  loseRace,
  POWER_UPS,
  restartWorldAfterGameOver,
  serialize,
  spendPowerUp,
  startRace,
  type GameState,
} from '../src/rules';
import { deepFreeze, game } from './helpers';

const inWorld = (): GameState => deepFreeze(enterWorld(game({ score: 40, scoreAtWorldEntry: 40 }), () => 0.5));
const withOnes = (...ids: Parameters<typeof grantPowerUp>[1][]): GameState =>
  deepFreeze(ids.reduce((state, id) => grantPowerUp(deepFreeze(state), id), inWorld()));

describe('power-ups', () => {
  it('start with none, and are gained once each', () => {
    expect(activePowerUps(inWorld())).toEqual([]);
    const state = withOnes('grip', 'shield', 'grip');
    expect(activePowerUps(state)).toEqual(['grip', 'shield']);
    expect(hasPowerUp(state, 'grip')).toBe(true);
    expect(hasPowerUp(state, 'spring')).toBe(false);
  });

  it('last through the thief race, a lost race included', () => {
    const racing = deepFreeze(startRace(withOnes('grip', 'shield')));
    expect(activePowerUps(racing)).toEqual(['grip', 'shield']);
    const lost = loseRace(racing);
    expect(activePowerUps(lost)).toEqual(['grip', 'shield']);
    // The shield is for bumps and hazards: losing the race still costs a life.
    expect(lost.lives).toBe(racing.lives - 1);
  });

  it('are gone once the world is completed', () => {
    const next = completeWorld(deepFreeze(endRace(startRace(withOnes('grip', 'shield')))));
    expect(activePowerUps(next)).toEqual([]);
    expect(next.progress.spentPowerUps).toEqual([]);
  });

  it('are gone after a game over, the used-up one included', () => {
    const spent = deepFreeze(spendPowerUp(withOnes('shield', 'magnet'), 'shield'));
    const again = restartWorldAfterGameOver(spent);
    expect(again.progress.powerUps).toEqual([]);
    expect(again.progress.spentPowerUps).toEqual([]);
    expect(hasPowerUp(grantPowerUp(deepFreeze(again), 'shield'), 'shield')).toBe(true);
  });

  it('the shield lets off one hazard: no life and no points, then it is used up', () => {
    const state = withOnes('shield');
    const first = chargeHazard(state);
    expect(first.cancelled).toBe(true);
    expect([first.state.lives, first.state.score, first.state.stats.livesLost]).toEqual([state.lives, state.score, 0]);
    expect(activePowerUps(first.state)).toEqual([]);
    const second = chargeHazard(deepFreeze(first.state));
    expect(second.cancelled).toBe(false);
    expect(second.state.lives).toBe(state.lives - 1);
  });

  it('the shield lets off one helper bump instead: no coins lost', () => {
    const state = withOnes('shield');
    const first = chargeBump(state);
    expect(first.cancelled).toBe(true);
    expect(first.state.score).toBe(state.score);
    const second = chargeBump(deepFreeze(first.state));
    expect(second.cancelled).toBe(false);
    expect(second.state.score).toBe(state.score - CONFIG.bump.coinCost);
    expect(cancelNextCost(deepFreeze(second.state), 'hazard').cancelled).toBe(false);
  });

  it('the shield is kept when a bump has no coins to take', () => {
    const state = deepFreeze({ ...withOnes('shield'), score: 0 });
    const bumped = chargeBump(state);
    expect(bumped.state.score).toBe(0);
    expect(hasPowerUp(bumped.state, 'shield')).toBe(true);
    expect(chargeHazard(state).cancelled).toBe(true);
  });

  it('a used-up shield cannot be gained again in the same attempt', () => {
    const spent = deepFreeze(spendPowerUp(withOnes('shield'), 'shield'));
    expect(hasPowerUp(grantPowerUp(spent, 'shield'), 'shield')).toBe(false);
  });
});

describe('saving power-ups', () => {
  const played = () => deepFreeze(spendPowerUp(withOnes('grip', 'shield'), 'shield'));

  it('keeps the gained and the used-up ones through a save', () => {
    const state = played();
    const loaded = deserialize(serialize(state, 1));
    expect(loaded).toMatchObject({ ok: true, state });
    if (loaded.ok) expect(activePowerUps(loaded.state)).toEqual(['grip']);
  });

  it.each([1, 2])('loads a version %i save with none', (version) => {
    const old = JSON.parse(serialize(deepFreeze(finishSecret(inWorld(), 'a', 3)), 1));
    old.version = version;
    old.state.version = version;
    delete old.state.progress.powerUps;
    delete old.state.progress.spentPowerUps;
    if (version === 1) {
      delete old.state.progress.finishedSecretIds;
      delete old.state.progress.secretCoins;
      delete old.state.stats.foundSecretIds;
    }
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.version).toBe(CONFIG.saveVersion);
    expect(loaded.state.score).toBe(43);
    expect(loaded.state.progress.powerUps).toEqual([]);
    expect(loaded.state.progress.spentPowerUps).toEqual([]);
    expect(loaded.state.progress.finishedSecretIds).toEqual(version === 1 ? [] : ['a']);
  });

  it('reports an unknown power-up as damaged', () => {
    for (const key of ['powerUps', 'spentPowerUps']) {
      const data = JSON.parse(serialize(played(), 1));
      data.state.progress[key] = ['wings'];
      expect(deserialize(JSON.stringify(data))).toEqual({ ok: false, reason: 'damaged' });
    }
  });
});

describe('the sixteen secrets', () => {
  // The Mansion's two are on different floors, so its hall and floors are read together.
  const given = (world: string) =>
    (world === 'mansion' ? mansionLevelIds() : [`world:${world}`]).flatMap((id) => getLevel(id)!.secrets ?? []).map((s) => s.powerUp);

  it('each give a power-up, in the order of the level data', () => {
    expect(given('ice')).toEqual(['grip', 'shield']);
    expect(given('desert')).toEqual(['sandShoes', 'goggles']);
    expect(given('normal')).toEqual(['spring', 'magnet']);
    expect(given('falling')).toEqual(['bigLeaf', 'cloudBoots']);
    expect(given('cube')).toEqual(['magnet', 'shield']);
    expect(given('ladder')).toEqual(['quickClimb', 'spring']);
    expect(given('scary')).toEqual(['bigLantern', 'shield']);
    expect(given('mansion')).toEqual(['cloudBoots', 'quickClimb']);
    expect(CONFIG.worlds.defaultOrder.flatMap(given)).toHaveLength(16);
  });

  it('use every power-up somewhere', () => {
    const used = new Set(CONFIG.worlds.defaultOrder.flatMap(given));
    expect([...used].sort()).toEqual([...POWER_UPS].sort());
  });

  it('a level naming an unknown one is reported', () => {
    const level = structuredClone(getLevel('world:ice')!);
    (level.secrets![0] as { powerUp?: string }).powerUp = 'wings';
    expect(validateLevel(level).join()).toContain('unknown power-up');
  });
});
