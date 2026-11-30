import type { MapId, PeopleId } from '@tumblehorde/shared';

/** What the menu says about a battlefield: its name in the list and a line on what fighting there is like. */
export interface MapBlurb {
  name: string;
  text: string;
}

export const RANDOM_MAP_BLURB: MapBlurb = { name: 'Random', text: 'A different battlefield every battle.' };

export const MAP_BLURBS: Partial<Record<MapId, MapBlurb>> = {
  city: { name: 'The City', text: 'Narrow streets and squares. The enemy can be round any corner.' },
  castle: { name: 'The Fort', text: 'Walls and a moat. One army holds the gate, the others storm it.' },
  north: { name: 'The Frozen North', text: 'Snowy hills, longhouses and frozen lakes. Run on the ice and you slip.' },
  steppe: { name: 'The Steppe', text: 'Open grass with nowhere to hide. Plenty of room for riders.' },
  longship: { name: 'The Ship', text: 'A narrow deck at sea, between two shield walls. At most 10 to an army.' },
};

/** A line on how each people fights. */
export const PEOPLE_BLURBS: Record<PeopleId, string> = {
  roman: 'Shield walls and spears. Strong in formation.',
  viking: 'Axes that bite through shields. Quick on their feet.',
  bandit: 'A rough crowd with swords and no rules.',
  mongol: 'Horse archers: they circle and shoot, then charge.',
  greek: 'Hoplites with big bronze shields. They fight like the legion.',
  dead: 'Groaning, clawing, and they come as a swarm.',
};
