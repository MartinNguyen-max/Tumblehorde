import { describe, expect, it } from 'vitest';
import { campaignBattle, STORY_BATTLE } from '../src/campaign/battles.ts';
import { newSave } from '../src/campaign/save.ts';
import { killUnit } from '../src/combat.ts';
import { isArmyDefeated, stepMatch } from '../src/match.ts';
import { livingSoldiers } from '../src/orders.ts';
import { createMatch } from '../src/setup.ts';
import type { MatchState } from '../src/types.ts';

const DT = 1 / 30;
/** The Mongols in the street to Livia are the second army of the battle. */
const STREET = 1;

function run(state: MatchState, seconds: number): void {
  for (let t = 0; t < seconds; t += DT) stepMatch(state, new Map(), DT);
}

function streetLiving(state: MatchState): number {
  return livingSoldiers(state, state.armies[STREET]!).length;
}

function clearStreet(state: MatchState): void {
  for (const unit of livingSoldiers(state, state.armies[STREET]!)) killUnit(state, unit, null, { x: 0, y: 0, z: 0 });
}

describe('the street to Livia: the Mongols come in waves of five', () => {
  const street = (): MatchState => {
    const battle = campaignBattle('the-gate', { ...newSave(0), chapter: 'the-gate' })!;
    return createMatch(battle.settings);
  };

  it('starts with one wave, and the next waves come on the timer', () => {
    const state = street();
    expect(streetLiving(state)).toBe(STORY_BATTLE.streetWave.count);
    for (let wave = 1; wave <= STORY_BATTLE.streetWave.waves!; wave++) {
      clearStreet(state);
      run(state, STORY_BATTLE.streetWave.every + 1);
      expect(streetLiving(state)).toBe(STORY_BATTLE.streetWave.count);
    }
  }, 30000);

  it('is only beaten once the last wave is down', () => {
    const state = street();
    for (let wave = 0; wave < STORY_BATTLE.streetWave.waves!; wave++) {
      clearStreet(state);
      expect(isArmyDefeated(state, state.armies[STREET]!)).toBe(false);
      run(state, STORY_BATTLE.streetWave.every + 1);
    }
    clearStreet(state);
    expect(isArmyDefeated(state, state.armies[STREET]!)).toBe(true);
  }, 30000);
});
