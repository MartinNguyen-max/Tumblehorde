import { describe, expect, it } from 'vitest';
import { campaignBattle, SHIP_WIZARD_ARMY, STORY_BATTLE } from '../src/campaign/battles.ts';
import { newSave } from '../src/campaign/save.ts';
import { killUnit } from '../src/combat.ts';
import { distanceXZ } from '../src/math.ts';
import { isArmyDefeated, shouldSummon, stepMatch } from '../src/match.ts';
import { livingSoldiers } from '../src/orders.ts';
import { createMatch } from '../src/setup.ts';
import type { MatchState, Unit } from '../src/types.ts';

const DT = 1 / 30;
/** The wizard's summoned dead come after him among the ship battle's armies. */
const SUMMONED = SHIP_WIZARD_ARMY + 1;
const NO_PUSH = { x: 0, y: 0, z: 0 };

function step(state: MatchState, times = 1): void {
  for (let i = 0; i < times; i++) stepMatch(state, new Map(), DT);
}

function ship(): { state: MatchState; wizard: Unit } {
  const battle = campaignBattle('the-ship', { ...newSave(0), chapter: 'the-ship' })!;
  const state = createMatch(battle.settings);
  const wizard = state.units[state.armies[SHIP_WIZARD_ARMY]!.soldierIds[0]!]!;
  return { state, wizard };
}

function summoned(state: MatchState): Unit[] {
  return livingSoldiers(state, state.armies[SUMMONED]!);
}

describe('the wizard on the ship calls up two of the dead near the end', () => {
  it('starts alone: his dead wait, and do not count as beaten', () => {
    const { state } = ship();
    step(state);
    expect(summoned(state)).toHaveLength(0);
    expect(state.armies[SUMMONED]!.eliminated).toBe(false);
  });

  it('calls them only once he is close to dying, beside him, and only once', () => {
    const { state, wizard } = ship();
    wizard.hp = wizard.maxHp * (STORY_BATTLE.wizardSummons.atHealth + 0.05);
    step(state);
    expect(summoned(state)).toHaveLength(0);
    wizard.hp = wizard.maxHp * (STORY_BATTLE.wizardSummons.atHealth - 0.05);
    step(state);
    expect(summoned(state)).toHaveLength(STORY_BATTLE.wizardSummons.count);
    for (const dead of summoned(state)) expect(distanceXZ(dead.pos, wizard.pos)).toBeLessThan(4);
    step(state, 10);
    expect(state.armies[SUMMONED]!.soldierIds).toHaveLength(STORY_BATTLE.wizardSummons.count);
  });

  it('calls ordinary dead: no stronger than any of their kind', () => {
    const { state, wizard } = ship();
    wizard.hp = 1;
    step(state);
    const hp = summoned(state).map((d) => d.maxHp);
    expect(hp.every((h) => h < wizard.maxHp / 5)).toBe(true);
  });

  it('when he falls, his dead fall with him and the battle can be won', () => {
    const { state, wizard } = ship();
    wizard.hp = 1;
    step(state);
    killUnit(state, wizard, 0, NO_PUSH);
    step(state);
    expect(summoned(state)).toHaveLength(0);
    expect(isArmyDefeated(state, state.armies[SHIP_WIZARD_ARMY]!)).toBe(true);
    expect(isArmyDefeated(state, state.armies[SUMMONED]!)).toBe(true);
  });

  it('if he dies before he can call them, nobody is left waiting', () => {
    const { state, wizard } = ship();
    killUnit(state, wizard, 0, NO_PUSH);
    step(state);
    expect(summoned(state)).toHaveLength(0);
    expect(isArmyDefeated(state, state.armies[SUMMONED]!)).toBe(true);
  });

  it('shouldSummon: only the living, and only at or under the mark', () => {
    const { wizard } = ship();
    wizard.hp = wizard.maxHp * 0.5;
    expect(shouldSummon(wizard, 0.3)).toBe(false);
    wizard.hp = wizard.maxHp * 0.3;
    expect(shouldSummon(wizard, 0.3)).toBe(true);
    wizard.alive = false;
    expect(shouldSummon(wizard, 0.3)).toBe(false);
  });
});
