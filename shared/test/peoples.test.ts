import { describe, expect, it } from 'vitest';
import { armySizeOn, isSkirmishMap, LONGSHIP, MAP_IDS, MAPS, SKIRMISH_MAP_IDS } from '../src/maps.ts';
import { stepMatch } from '../src/match.ts';
import { PEOPLE_IDS, BATTLE_PEOPLES } from '../src/peoples.ts';
import { createMatch, defaultSettings } from '../src/setup.ts';
import { armySpawn } from '../src/spawn.ts';
import { insideStructure, mapStructures } from '../src/structures.ts';
import { inWater } from '../src/terrain.ts';
import type { GameMode, MatchSettings } from '../src/types.ts';

const DT = 1 / 30;

describe('the peoples of a battle against bots', () => {
  it.each(PEOPLE_IDS)('%s can be led by the player and fought by bots', (id) => {
    const people = BATTLE_PEOPLES[id];
    const settings = defaultSettings({
      map: 'meadow',
      mode: 'ffa',
      armies: [
        { name: 'You', team: 0, isBot: false, ...people.setup },
        { name: 'Bots', team: 1, isBot: true, ...people.setup },
      ],
    });
    const state = createMatch(settings);
    expect(state.armies[0]?.commanderId).not.toBeNull();
    expect(state.armies[1]?.faction).toBe(people.setup.faction);
    for (let t = 0; t < 5; t += DT) stepMatch(state, new Map(), DT);
    expect(state.phase).toBe('playing');
    expect(state.units.every((u) => Number.isFinite(u.pos.x) && Number.isFinite(u.pos.z))).toBe(true);
  });
});

describe('the battlefields in the menu', () => {
  it('are only a few places, all different, and online keeps to its own', () => {
    expect(SKIRMISH_MAP_IDS.length).toBeLessThanOrEqual(5);
    expect(new Set(SKIRMISH_MAP_IDS.map((m) => MAPS[m].name)).size).toBe(SKIRMISH_MAP_IDS.length);
    expect(isSkirmishMap('longship')).toBe(true);
    expect(isSkirmishMap('arena')).toBe(false);
    expect(MAP_IDS).not.toContain('longship');
  });

  it.each(['ffa', 'teams'] as GameMode[])('the ship (%s): every soldier starts on deck, armies no bigger than it holds', (mode) => {
    const map = 'longship';
    const settings = defaultSettings({
      map,
      mode,
      armySize: armySizeOn(map, 25),
      armies: [0, 1, 2, 3].map((i) => ({ name: `A${i}`, team: i % 2, isBot: true })),
    });
    const state = createMatch(settings);
    expect(settings.armySize).toBe(LONGSHIP.maxArmySize);
    for (const u of state.units) {
      expect(Math.abs(u.pos.x), `${u.id}`).toBeLessThan(LONGSHIP.halfLength);
      expect(Math.abs(u.pos.z), `${u.id}`).toBeLessThan(LONGSHIP.halfWidth);
    }
    for (let t = 0; t < 20; t += DT) stepMatch(state, new Map(), DT);
    expect(state.units.filter((u) => u.alive).every((u) => Math.abs(u.pos.z) < LONGSHIP.halfWidth + 1)).toBe(true);
  });

  it.each(SKIRMISH_MAP_IDS)('%s: every army starts on dry, open ground', (map) => {
    for (const mode of ['ffa', 'teams'] as GameMode[]) {
      for (let count = 2; count <= 4; count++) {
        const armies = Array.from({ length: count }, (_, i) => ({ name: `A${i}`, team: i % 2, isBot: true }));
        const settings: Pick<MatchSettings, 'map' | 'mode' | 'armies'> = { map, mode, armies };
        for (let i = 0; i < count; i++) {
          const { position } = armySpawn(settings, i);
          const where = `${mode} ${count} #${i}`;
          expect(inWater(map, position.x, position.z), where).toBe(false);
          expect(mapStructures(map).some((s) => insideStructure(s, position.x, position.z, 1)), where).toBe(false);
        }
      }
    }
  });
});
