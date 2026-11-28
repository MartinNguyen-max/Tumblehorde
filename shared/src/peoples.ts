import { STORY_LOOKS } from './campaign/battles.ts';
import type { ArmySetup } from './types.ts';

/**
 * The peoples a battle against bots can be fought with. Mongols and Greeks are no factions of
 * their own: they fight as bandits on horseback and as Romans, and look like themselves, the same
 * as in the story.
 */
export const PEOPLE_IDS = ['roman', 'viking', 'bandit', 'mongol', 'greek', 'dead'] as const;
export type PeopleId = (typeof PEOPLE_IDS)[number];

export interface People {
  /** The menu's name for them. */
  name: string;
  /** What an army of them is called after its color ("Red Legion", "Blue Mongols"). */
  host: string;
  /** What makes an army this people. */
  setup: Pick<ArmySetup, 'faction' | 'looks' | 'mounted' | 'horseArchers'>;
}

/** Seconds Mongol bots ride round shooting before they charge, as on the open field. */
const MONGOL_ARCHERY = 30;

export const BATTLE_PEOPLES: Record<PeopleId, People> = {
  roman: { name: 'Romans', host: 'Legion', setup: { faction: 'roman' } },
  viking: { name: 'Vikings', host: 'Vikings', setup: { faction: 'viking' } },
  bandit: { name: 'Bandits', host: 'Bandits', setup: { faction: 'bandit' } },
  mongol: {
    name: 'Mongols',
    host: 'Mongols',
    setup: { faction: 'bandit', mounted: true, horseArchers: MONGOL_ARCHERY, looks: { soldier: STORY_LOOKS.mongol, commander: STORY_LOOKS.khan } },
  },
  greek: { name: 'Greeks', host: 'Greeks', setup: { faction: 'roman', looks: { soldier: STORY_LOOKS.hoplite, commander: STORY_LOOKS.strategos } } },
  dead: { name: 'The Dead', host: 'Dead', setup: { faction: 'zombie' } },
};

export function isPeopleId(value: unknown): value is PeopleId {
  return typeof value === 'string' && (PEOPLE_IDS as readonly string[]).includes(value);
}

/**
 * The people of each bot army: allies are your people; enemies are whom you picked, or with
 * "mixed" every enemy a different people from yours, in turn.
 */
export function peopleOfArmy(index: number, mine: PeopleId, enemies: PeopleId | 'mixed', ally: boolean): PeopleId {
  if (index === 0 || ally) return mine;
  if (enemies !== 'mixed') return enemies;
  const others = PEOPLE_IDS.filter((p) => p !== mine);
  return others[(index - 1) % others.length] ?? mine;
}
