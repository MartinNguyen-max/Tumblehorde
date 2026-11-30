import { ARMY } from '../config.ts';
import { CAPITAL_POINTS, DUEL_POINTS, FOREST_POINTS, FORT_POINTS, FORTRESS_POINTS, LONGSHIP_POINTS, type MapPoint, NORTH_POINTS, RIVER_POINTS, SEWER_POINTS, STEPPE_POINTS, VILLAGE_POINTS } from '../maps.ts';
import { declareVictory } from '../match.ts';
import type { ArmySetup, BotStyle, Faction, Formation, MatchSettings, MatchState, Order } from '../types.ts';
import { type ChapterId, isAtOrAfter } from './chapters.ts';
import { heroesIn, type HeroId, livingLegion } from './roster.ts';
import type { CampaignSave } from './save.ts';

/**
 * The story's battles: who fights where, in what light, and what counts as winning. Built from
 * the save, so the legion fights with the men it has left and Eirik only if he was spared.
 */

/** Rout: beat every enemy. Hold: last out the clock (or beat them sooner). Last stand: it cannot be won. */
/** `warlord`: the battle is won when the enemy's leader (`CampaignBattle.warlordArmy`'s commander) falls. */
/** `lastStand`: cannot be won; it ends when the player's commander falls, or after `seconds`. */
export type BattleGoal = { kind: 'rout' } | { kind: 'hold'; seconds: number; label: string } | { kind: 'lastStand'; seconds?: number } | { kind: 'warlord' };

export type TimeOfDay = 'day' | 'dusk' | 'night';

/** What happens when the battle is lost: try again, choose between trying again and leaving, or the story goes on. */
export type OnLoss = 'retry' | 'retryOrLeave' | 'continue';

/**
 * The campaign teaches as it goes: a hint (with an arrow on the command it names) that stays up
 * until the player does what it says, or for a while.
 */
export interface TutorialStep {
  text: string;
  /** The HUD command the arrow points at. */
  points: 'follow' | 'hold' | 'attack' | 'rally' | 'banquet' | null;
  done: { order: Order } | { formation: Formation } | { seconds: number } | { banquet: true };
  /** The enemy holds back until the player has done it: some things must be learned before the charge. */
  waits?: boolean;
}

export interface CampaignBattle {
  chapter: ChapterId;
  /** Hints shown one after another at the start (an empty list once the player knows it all). */
  tutorial: readonly TutorialStep[];
  /** What to do, shown at the top of the screen. */
  objective: string;
  settings: MatchSettings;
  goal: BattleGoal;
  time: TimeOfDay;
  onLoss: OnLoss;
  /** The legionaries in the player's army, in soldier order after the heroes. */
  legionNames: string[];
  /** Names shown over the commanders of other armies, by army index. */
  commanders: Record<number, string>;
  /** The army led by Hrolf the Red, whose fall the story waits for. */
  warlordArmy: number | null;
}

export interface BattleResult {
  won: boolean;
  /** Legionaries who fell, in soldier order. */
  fallenNames: string[];
  warlordDefeated: boolean;
}

export const HERO_NAMES: Record<HeroId, string> = { varro: 'Varro', felix: 'Felix', rufus: 'Rufus', eirik: 'Eirik' };

export const STORY_BATTLE = {
  seed: 7,
  /** Story battles start sooner than skirmishes: the enemy is already on its way. */
  prepareTime: 6,
  /**
   * The story's enemies come in hordes: many more of them than the legion, each far weaker. Their
   * soldiers' hit points and damage, times these.
   */
  weakling: { hp: 0.35, damage: 0.3 },
  bandits: 10,
  /** In each of the three bands round Galba. */
  villageRaiders: 13,
  galbasMen: 8,
  bridgeWave: 40,
  bridgeSecondWave: 45,
  bridgeHold: 150,
  ambushSide: 32,
  outpost: 70,
  /** The north's own warriors, at home on the ice: tougher than the raiders of the south. */
  northmen: { hp: 0.5, damage: 0.5 },
  nightRaiders: { hp: 0.38, damage: 0.36 },
  nightRaidFirst: 32,
  nightRaidSecond: 32,
  nightRaidHold: 150,
  alliedArmy: 10,
  horde: 100,
  /** Hrolf's own warriors are no raiders: the last battle costs the legion dearly. */
  hrolfsHost: { hp: 0.4, damage: 0.4 },
  hrolfToughness: 3,
  /** A veteran legionary's hit points, times this. */
  veteranToughness: 1.2,
  /** Seconds between the ambush scene and the charge: time to read the hint and form a ring. */
  ambushWarning: 6,
  /** Seconds the enemy is held back at a time while a waiting hint is up. */
  hintHold: 1,
  /** The Mongols: riders, fewer than the Vikings but tougher than raiders on foot, and a second band on the flank. */
  mongolRiders: 23,
  mongolFlank: 12,
  mongolFlankAt: 35,
  /** Seconds the Mongols ride round the legion shooting before they charge. */
  mongolArchery: 30,
  riderHorde: { hp: 0.38, damage: 0.32 },
  khanToughness: 2.5,
  /** Hrolf's best men, if he was spared. */
  hrolfBand: 24,
  /** Cassian alone, up the street to Livia: the Mongols come in waves of five, and the last wave is the last. */
  streetWave: { every: 15, count: 5, waves: 2 },
  /** The five in the street: half-starved looters, not the Khan's best. */
  looters: { hp: 0.5, damage: 0.3 },
  /** The last patrol: a handful of men against the Greeks, who keep coming. */
  patrolMen: 12,
  greeksPerSide: 20,
  /** Old, but still the toughest man on the road. */
  oldLegateToughness: 1.6,
  greekWave: { every: 10, count: 5 },
  /** A last stand ends when Cassian first falls, or after this long at the latest. */
  lastStandMax: 240,
  /** Seconds the enemy keeps coming after Cassian falls, before the story moves on. */
  lastStandAftermath: 3,
  /** The brothers' war: the legion of Lucius with Felix and Rufus, against Marcus's riders and the dead. */
  luciusLegion: 30,
  oldFriendsArmy: 14,
  marcusRiders: 14,
  theDead: 34,
  deadWave: { every: 10, count: 6 },
  deadWithMarcus: 26,
  marcusToughness: 1.6,
  /** The Greek feast: the hardest fight there is. Strong, many, and in a ring that will not break. */
  greeks: 72,
  greekToughness: 1.4,
  strategosToughness: 2.5,
  alliedLegion: 24,
  alliedVikings: 22,
  alliedRiders: 18,
  /** The duel: Hrolf alone, tougher than any man, with an axe in each hand. */
  /** Two axes: he hits much harder, and blocks nothing (no shield). */
  duelKit: { hp: 800, damage: 2, block: 0 },
  /** The border fort: a Greek garrison behind walls. */
  fortGarrison: 44,
  /** Of them, the ones holding the gateway. */
  fortGate: 24,
  fortToughness: 1.1,
  fortAllies: 18,
  /** The sewers: a handful of men in the dark against the Greek watch. */
  sewerMen: 14,
  sewerVikings: 8,
  sewerWatch: 9,
  sewerGuards: { hp: 0.45, damage: 0.45 },
  /** The risen: only a few of the Greeks' dead, but nothing a living man can stop. */
  risenFew: 12,
  risenStrength: { hp: 9, damage: 2.5 },
  /** A few more climb out of the dark while the fight goes on, so the dead are never all down. */
  risenWave: { every: 12, count: 3 },
  /** How long they hold before the retreat is sounded. */
  risenStand: 70,
  /** The ship: the wizard alone, hard to kill but not unkillable, and the son's old companion. */
  wizardKit: { hp: 2600, damage: 2.4, block: 0.4 },
  /** Near the end the wizard calls two of the dead up onto the deck beside him: ordinary dead, not the risen of the square. */
  wizardSummons: { atHealth: 0.2, count: 2 },
  companionKit: { hp: 500, damage: 1.2, block: 0.3 },
  /** After the feast: what is left of the three peoples. */
  survivors: 16,
} as const;

/** The line at the top of the screen in each story battle. */
const BATTLE_OBJECTIVES: Partial<Record<ChapterId, string>> = {
  'forest-road': 'Save the villagers: beat the bandits',
  'burning-village': 'Drive the raiders out of the village',
  bridge: 'Hold the bridge',
  'dark-forest': 'Ambush! Fight them off',
  outpost: 'Take the outpost',
  'night-raid': 'Hold the camp',
  'last-battle': 'Break the horde. Find Hrolf the Red',
  'open-field': 'Break the Mongol riders',
  'the-gate': 'Fight your way to Livia',
  'last-patrol': 'Protect the wagons',
  'greek-feast': 'Break the Greek ring',
  'the-duel': 'Defeat Hrolf the Red',
  'border-fort': 'Storm the fort: through the gate!',
  sewers: 'Fight your way through the sewers',
  'the-risen': 'Hold them as long as you can',
  'the-ship': 'Kill the wizard'
};

function at(point: MapPoint): ArmySetup['spawn'] {
  return { x: point.x, z: point.z, yaw: point.yaw };
}

interface Side {
  name: string;
  team: number;
  faction: Faction;
  soldiers: number;
  spawn: MapPoint;
  bot?: boolean;
  commander?: boolean;
  heroes?: readonly string[];
  arriveAt?: number;
  style?: BotStyle;
  commanderToughness?: number;
  reinforce?: { every: number; count: number; waves?: number };
  summon?: { by: number; atHealth: number; count: number };
  horde?: { hp: number; damage: number };
  /** All soldiers ride (the Mongols). */
  mounted?: boolean;
  /** Seconds of riding round and shooting before the charge (see `ArmySetup.horseArchers`). */
  horseArchers?: number;
  /** A people's color other than the faction's (the Mongols, the Greeks). */
  color?: string;
  startOrder?: Order;
  startFormation?: Formation;
  /** Named people's looks (see `ArmySetup.looks`). */
  looks?: Record<string, string>;
}

/** Story armies wear their people's colors, the same as in the scenes. */
export const STORY_COLORS: Record<Faction, string> = {
  roman: '#C8423A',
  viking: '#3E5A7A',
  bandit: '#4A4A3A',
  zombie: '#4E4638',
};

/** Peoples that fight as another faction in the simulation but wear their own colors. */
export const PEOPLE_COLORS = { mongol: '#A8743A', greek: '#2E5AA8' } as const;

/**
 * How the story's people look in each part of the story, named after the client's cast, so a
 * battle shows them exactly as the scenes around it do.
 */
export const STORY_LOOKS = {
  cassianPrisoner: 'cassianPrisoner',
  cassianSilver: 'cassianTraveller',
  cassianLegate: 'cassianHelmet',
  cassianOld: 'cassianOld',
  varro: 'varroArmored',
  felix: 'felix',
  rufus: 'rufus',
  felixLegion: 'felixLegion',
  rufusLegion: 'rufusLegion',
  felixOld: 'felixOld',
  rufusOld: 'rufusOld',
  eirik: 'eirik',
  marcus: 'marcusYoung',
  galba: 'galba',
  quintus: 'quintus',
  hrolf: 'hrolf',
  cassianGrey: 'cassianGrey',
  mongol: 'mongol',
  khan: 'khan',
  hoplite: 'hoplite',
  strategos: 'strategos',
  lucius: 'lucius',
  marcusMongol: 'marcusMongol',
  sigurd: 'sigurd',
  hrolfDuel: 'hrolfDuel',
  wizard: 'wizard',
  risen: 'risen',
  masked: 'masked',
  maskedChief: 'maskedChief',
} as const;

/** Cassian as he looks in `chapter`: silver armor from the smith, the legion's red from the Emperor on, old at the end. */
function cassianLook(chapter: ChapterId): string {
  if (isAtOrAfter(chapter, 'new-life')) return STORY_LOOKS.cassianGrey;
  return isAtOrAfter(chapter, 'emperor') ? STORY_LOOKS.cassianLegate : STORY_LOOKS.cassianSilver;
}

/** A hero's look in `chapter`: Felix and Rufus are villagers until they join the legion. */
function heroLook(hero: HeroId, chapter: ChapterId): string {
  const legion = isAtOrAfter(chapter, 'emperor');
  switch (hero) {
    case 'varro':
      return STORY_LOOKS.varro;
    case 'felix':
      return legion ? STORY_LOOKS.felixLegion : STORY_LOOKS.felix;
    case 'rufus':
      return legion ? STORY_LOOKS.rufusLegion : STORY_LOOKS.rufus;
    case 'eirik':
      return STORY_LOOKS.eirik;
  }
}

function army(side: Side): ArmySetup {
  const setup: ArmySetup = {
    name: side.name,
    team: side.team,
    isBot: side.bot ?? true,
    faction: side.faction,
    soldiers: side.soldiers,
    spawn: at(side.spawn),
    color: side.color ?? STORY_COLORS[side.faction],
  };
  if (side.mounted) setup.mounted = true;
  if (side.horseArchers) setup.horseArchers = side.horseArchers;
  if (side.looks) setup.looks = side.looks;
  if (side.commander) setup.commander = true;
  if (side.heroes) setup.heroes = side.heroes;
  if (side.arriveAt !== undefined) setup.arriveAt = side.arriveAt;
  if (side.style) setup.style = side.style;
  if (side.commanderToughness) setup.commanderToughness = side.commanderToughness;
  if (side.reinforce) setup.reinforce = side.reinforce;
  if (side.summon) setup.summon = side.summon;
  if (side.horde) setup.horde = side.horde;
  if (side.startOrder) setup.startOrder = side.startOrder;
  if (side.startFormation) setup.startFormation = side.startFormation;
  return setup;
}

function settings(map: MatchSettings['map'], armies: ArmySetup[], prepareTime: number = STORY_BATTLE.prepareTime): MatchSettings {
  return { mode: 'teams', armySize: ARMY.sizes[0], armies, seed: STORY_BATTLE.seed, map, prepareTime, noSplit: true };
}

/** A raiding horde: many, weak, and all running at you at once. */
function raiders(name: string, faction: Faction, soldiers: number, spawn: MapPoint, extra: Partial<Side> = {}): ArmySetup {
  return army({ name, team: 1, faction, soldiers, spawn, style: 'rush', horde: STORY_BATTLE.weakling, ...extra });
}

/** The hints of each battle: the first fights teach the orders the story needs. */
const TUTORIALS: Partial<Record<ChapterId, readonly TutorialStep[]>> = {
  'the-gate': [{ text: 'Tight streets: first person for this fight. Press T, or pick the view in the pause screen, to change it.', points: null, done: { seconds: 9 } }],
  sewers: [{ text: 'The tunnels are tight: first person for this fight. Press T, or pick the view in the pause screen, to change it.', points: null, done: { seconds: 9 } }],
  'the-risen': [{ text: 'They cannot be killed. Keep 2 held down for a tight formation and hold as long as you can.', points: 'hold', done: { seconds: 10 } }],
  'the-ship': [{ text: 'Two against one. Rufus draws the wizard; strike when he turns his back.', points: null, done: { seconds: 8 } }],
  'forest-road': [
    { text: 'Press 1: Follow. Varro comes with you wherever you go.', points: 'follow', done: { order: 'follow' } },
    { text: 'Run to the villagers! Left click strikes, right click raises your shield.', points: null, done: { seconds: 9 } },
  ],
  'burning-village': [{ text: 'Press 3: Attack. Your friends go for the raiders on their own.', points: 'attack', done: { order: 'attack' } }],
  bridge: [
    { text: 'Your men are all over the place. Keep 2 held down and pick Two lines.', points: 'hold', done: { formation: 'double' } },
    { text: 'Hold the bridge. Your men thrust their spears over their shields; R throws a volley.', points: null, done: { seconds: 9 } },
  ],
  'dark-forest': [
    { text: 'Ambush! They are all around you. Keep 2 held down and pick Circle around me. They will not wait long!', points: 'hold', done: { formation: 'circle' }, waits: true },
  ],
  'last-battle': [{ text: 'Press 6 for a rally speech: your legion fights with courage.', points: 'rally', done: { seconds: 10 } }],
  'open-field': [
    {
      text: 'Press 5 for the Banquet while they are still far off: your men feast, then fight drunk. They hit harder and shrug off blows.',
      points: 'banquet',
      done: { banquet: true },
    },
  ],
};

/**
 * While a hint that `waits` is not yet done, the enemy keeps forming up instead of charging: the
 * battle's form-up time is pushed on, a moment at a time.
 */
export function holdForHint(state: MatchState, step: TutorialStep): void {
  if (!step.waits) return;
  state.settings.prepareTime = Math.max(state.settings.prepareTime ?? 0, state.time + STORY_BATTLE.hintHold);
}

/** True once the player has done what a hint asks (or it has been up long enough). */
export function tutorialStepDone(step: TutorialStep, state: MatchState, shownFor: number): boolean {
  const mine = state.armies[0];
  if (!mine) return true;
  if ('seconds' in step.done) return shownFor >= step.done.seconds;
  if ('banquet' in step.done) return mine.banquet !== 'ready';
  if ('order' in step.done) {
    const wanted = step.done.order;
    return mine.groupOrders.some((g) => g.order === wanted);
  }
  return mine.formation === step.done.formation && mine.groupOrders.some((g) => g.order === 'hold');
}

/** Cassian's own army: the heroes with him first, then the living legionaries (from the Emperor on). */
/**
 * What Cassian is called (and so how he looks) at each point of the story: a wanderer before the
 * Emperor gives him the legion, its legate after, an old man on the last night.
 */
export const CASSIAN_NAMES = { wanderer: 'Cassian', legate: 'Legate Cassian', old: 'Old Cassian' } as const;

/** The sons, as their armies are named at the end. */
export const SON_NAMES = { marcus: 'Marcus', lucius: 'Lucius' } as const;

/**
 * Where Cassian fights on foot: before the Emperor gives him a horse, in the dark forest where
 * everyone dismounted for the ambush, and at the night camp.
 */
const ON_FOOT: readonly ChapterId[] = ['forest-road', 'burning-village', 'dark-forest', 'night-raid', 'the-gate', 'last-patrol', 'the-duel'];

function cassianName(chapter: ChapterId): string {
  if (isAtOrAfter(chapter, 'new-life')) return CASSIAN_NAMES.old;
  return isAtOrAfter(chapter, 'emperor') ? CASSIAN_NAMES.legate : CASSIAN_NAMES.wanderer;
}

function cassian(save: CampaignSave, chapter: ChapterId, spawn: MapPoint, heroes: readonly HeroId[], withLegion: boolean): { setup: ArmySetup; legionNames: string[] } {
  const heroNames = heroes.map((h) => HERO_NAMES[h]);
  const legion = withLegion ? livingLegion(save.legion) : [];
  const legionNames = legion.map((l) => l.name);
  const looks: Record<string, string> = { commander: cassianLook(chapter) };
  for (const hero of heroes) looks[HERO_NAMES[hero]] = heroLook(hero, chapter);
  const setup = army({ name: cassianName(chapter), team: 0, faction: 'roman', soldiers: heroNames.length + legionNames.length, spawn, bot: false, heroes: heroNames, looks });
  if (ON_FOOT.includes(chapter)) setup.onFoot = true;
  // Survivors of a deadly battle are veterans: a little harder to bring down.
  if (legion.some((l) => l.veteran)) setup.toughness = [...heroNames.map(() => 1), ...legion.map((l) => (l.veteran ? STORY_BATTLE.veteranToughness : 1))];
  return { setup, legionNames };
}

function heroesFor(save: CampaignSave, chapter: ChapterId): HeroId[] {
  return heroesIn(chapter, save.choices.eirikSpared);
}

/** The battle of a battle chapter, or null for chapters without one. Generals go by their own names. */
export function campaignBattle(chapter: ChapterId, save: CampaignSave): CampaignBattle | null {
  const battle = buildBattle(chapter, save);
  if (!battle) return null;
  const armies = battle.settings.armies.map((setup, i) => {
    const name = battle.commanders[i];
    return name ? { ...setup, commanderName: name } : setup;
  });
  return { ...battle, settings: { ...battle.settings, armies } };
}

function buildBattle(chapter: ChapterId, save: CampaignSave): CampaignBattle | null {
  const heroes = heroesFor(save, chapter);
  const rout: BattleGoal = { kind: 'rout' };
  const objective = BATTLE_OBJECTIVES[chapter] ?? 'Win the battle';
  const tutorial = TUTORIALS[chapter] ?? [];
  const base = { chapter, objective, tutorial, goal: rout, time: 'day' as TimeOfDay, onLoss: 'retry' as OnLoss, commanders: {}, warlordArmy: null };
  switch (chapter) {
    case 'forest-road': {
      // Varro rides with Cassian; Felix and Rufus are the villagers fighting for their lives up the road.
      const me = cassian(save, chapter, FOREST_POINTS.arrival, heroes.filter((h) => h === 'varro'), false);
      const villagers = army({ name: 'Villagers', team: 0, faction: 'bandit', soldiers: 2, spawn: FOREST_POINTS.villagers, heroes: [HERO_NAMES.felix, HERO_NAMES.rufus], looks: { [HERO_NAMES.felix]: STORY_LOOKS.felix, [HERO_NAMES.rufus]: STORY_LOOKS.rufus } });
      const bandits = raiders('Bandits', 'bandit', STORY_BATTLE.bandits, FOREST_POINTS.bandits);
      // The fight is on before Cassian gets there: no forming up.
      return { ...base, settings: settings('forest', [me.setup, villagers, bandits], 0), legionNames: me.legionNames };
    }
    case 'burning-village': {
      const me = cassian(save, chapter, VILLAGE_POINTS.arrival, heroes, false);
      // Galba's men are already surrounded when Cassian comes over the hill.
      const galba = army({ name: 'Galba', team: 0, faction: 'roman', soldiers: STORY_BATTLE.galbasMen, spawn: VILLAGE_POINTS.defenders, commander: true, startFormation: 'circle', looks: { commander: STORY_LOOKS.galba } });
      const ring = [VILLAGE_POINTS.raidersNorth, VILLAGE_POINTS.raidersSouth, VILLAGE_POINTS.raidersEast].map((spawn) => raiders('Vikings', 'viking', STORY_BATTLE.villageRaiders, spawn));
      return { ...base, time: 'dusk', settings: settings('village', [me.setup, galba, ...ring], 0), legionNames: me.legionNames, commanders: { 1: 'Galba' } };
    }
    case 'bridge': {
      const me = cassian(save, chapter, RIVER_POINTS.bridgehead, heroes, true);
      // The men mill about until Cassian forms them up.
      me.setup.startFormation = 'swarm';
      const first = raiders('Vikings', 'viking', STORY_BATTLE.bridgeWave, RIVER_POINTS.firstWave);
      const second = raiders('More Vikings', 'viking', STORY_BATTLE.bridgeSecondWave, RIVER_POINTS.secondWave);
      const goal: BattleGoal = { kind: 'hold', seconds: STORY_BATTLE.bridgeHold, label: 'last cart over in' };
      return { ...base, goal, settings: settings('river', [me.setup, first, second]), legionNames: me.legionNames };
    }
    case 'dark-forest': {
      const me = cassian(save, chapter, FOREST_POINTS.column, heroes, true);
      const north = raiders('Vikings', 'viking', STORY_BATTLE.ambushSide, FOREST_POINTS.ambushNorth);
      const south = raiders('Vikings', 'viking', STORY_BATTLE.ambushSide, FOREST_POINTS.ambushSouth);
      return { ...base, time: 'night', settings: settings('forest', [me.setup, north, south], STORY_BATTLE.ambushWarning), legionNames: me.legionNames };
    }
    case 'outpost': {
      const me = cassian(save, chapter, NORTH_POINTS.outpostApproach, heroes, true);
      const outpost = raiders('The Outpost', 'viking', STORY_BATTLE.outpost, NORTH_POINTS.outpost, { horde: STORY_BATTLE.northmen });
      return { ...base, settings: settings('north', [me.setup, outpost]), legionNames: me.legionNames };
    }
    case 'night-raid': {
      const me = cassian(save, chapter, NORTH_POINTS.camp, heroes, true);
      const first = raiders('Raiders', 'viking', STORY_BATTLE.nightRaidFirst, NORTH_POINTS.raidNorth, { horde: STORY_BATTLE.nightRaiders });
      const second = raiders('Raiders', 'viking', STORY_BATTLE.nightRaidSecond, NORTH_POINTS.raidEast, { horde: STORY_BATTLE.nightRaiders });
      const goal: BattleGoal = { kind: 'hold', seconds: STORY_BATTLE.nightRaidHold, label: 'dawn in' };
      return { ...base, goal, time: 'night', settings: settings('north', [me.setup, first, second]), legionNames: me.legionNames };
    }
    case 'last-battle': {
      const me = cassian(save, chapter, FORTRESS_POINTS.legion, heroes, true);
      const galba = army({ name: 'Galba', team: 0, faction: 'roman', soldiers: STORY_BATTLE.alliedArmy, spawn: FORTRESS_POINTS.leftWing, commander: true, style: 'steady', looks: { commander: STORY_LOOKS.galba } });
      const quintus = army({ name: 'Quintus', team: 0, faction: 'roman', soldiers: STORY_BATTLE.alliedArmy, spawn: FORTRESS_POINTS.rightWing, commander: true, style: 'steady', looks: { commander: STORY_LOOKS.quintus } });
      const horde = army({
        name: 'Hrolf',
        team: 1,
        faction: 'viking',
        soldiers: STORY_BATTLE.horde,
        spawn: FORTRESS_POINTS.horde,
        commander: true,
        commanderToughness: STORY_BATTLE.hrolfToughness,
        style: 'rush',
        horde: STORY_BATTLE.hrolfsHost,
        looks: { commander: STORY_LOOKS.hrolf },
      });
      return {
        ...base,
        onLoss: 'retryOrLeave',
        settings: settings('fortress', [me.setup, galba, quintus, horde]),
        legionNames: me.legionNames,
        commanders: { 1: 'Galba', 2: 'Quintus', 3: 'Hrolf the Red' },
        warlordArmy: 3,
      };
    }
    case 'open-field': {
      const me = cassian(save, chapter, STEPPE_POINTS.legion, heroes, true);
      const sides: ArmySetup[] = [me.setup];
      const commanders: Record<number, string> = {};
      // Hrolf's best men if he was spared; Galba's cohort if not.
      if (save.choices.hrolfSpared === true) {
        commanders[sides.length] = 'Hrolf the Red';
        sides.push(army({ name: 'Hrolf', team: 0, faction: 'viking', soldiers: STORY_BATTLE.hrolfBand, spawn: STEPPE_POINTS.vikings, commander: true, style: 'charge', looks: { commander: STORY_LOOKS.hrolf } }));
      } else {
        commanders[sides.length] = 'Galba';
        sides.push(army({ name: 'Galba', team: 0, faction: 'roman', soldiers: STORY_BATTLE.hrolfBand, spawn: STEPPE_POINTS.vikings, commander: true, style: 'steady', looks: { commander: STORY_LOOKS.galba } }));
      }
      const riders = (name: string, soldiers: number, spawn: MapPoint, extra: Partial<Side> = {}): ArmySetup =>
        army({ name, team: 1, faction: 'bandit', soldiers, spawn, mounted: true, horseArchers: STORY_BATTLE.mongolArchery, style: 'rush', horde: STORY_BATTLE.riderHorde, color: PEOPLE_COLORS.mongol, looks: { soldier: STORY_LOOKS.mongol, commander: STORY_LOOKS.khan }, ...extra });
      const khanArmy = sides.length;
      commanders[khanArmy] = 'Jorgai the Hawk';
      sides.push(riders('Mongols', STORY_BATTLE.mongolRiders, STEPPE_POINTS.riders, { commander: true, commanderToughness: STORY_BATTLE.khanToughness }));
      sides.push(riders('Mongols', STORY_BATTLE.mongolFlank, STEPPE_POINTS.flank, { arriveAt: STORY_BATTLE.mongolFlankAt }));
      return { ...base, onLoss: 'retryOrLeave', settings: settings('steppe', sides), legionNames: me.legionNames, commanders, warlordArmy: khanArmy };
    }
    case 'the-gate': {
      // Alone: the legion holds the gate behind him while he runs up the street to her house.
      const me = cassian(save, chapter, CAPITAL_POINTS.gate, [], false);
      const street = army({ name: 'Mongols', team: 1, faction: 'bandit', soldiers: STORY_BATTLE.streetWave.count, spawn: CAPITAL_POINTS.street, style: 'rush', horde: STORY_BATTLE.looters, reinforce: STORY_BATTLE.streetWave, color: PEOPLE_COLORS.mongol, looks: { soldier: STORY_LOOKS.mongol } });
      return { ...base, time: 'night', settings: settings('city', [me.setup, street], 0), legionNames: [] };
    }
    case 'last-patrol': {
      // Years later: an old legate, a few men and the grain wagons, and the Greeks in the trees.
      const old = cassian(save, chapter, FOREST_POINTS.column, [], false);
      const me: ArmySetup = { ...old.setup, soldiers: STORY_BATTLE.patrolMen, commanderToughness: STORY_BATTLE.oldLegateToughness };
      // Greeks, but nobody can tell: they come in bandit rags and masks.
      const greeks = (spawn: MapPoint, extra: Partial<Side> = {}): ArmySetup =>
        army({ name: 'Bandits', team: 1, faction: 'roman', soldiers: STORY_BATTLE.greeksPerSide, spawn, style: 'rush', horde: STORY_BATTLE.weakling, color: STORY_COLORS.bandit, reinforce: STORY_BATTLE.greekWave, looks: { soldier: STORY_LOOKS.masked, commander: STORY_LOOKS.maskedChief }, ...extra });
      return {
        ...base,
        goal: { kind: 'lastStand' },
        onLoss: 'continue',
        settings: settings('forest', [me, greeks(FOREST_POINTS.ambushNorth, { commander: true }), greeks(FOREST_POINTS.ambushSouth)], STORY_BATTLE.ambushWarning),
        legionNames: [],
        commanders: { 1: 'The bandit chief' },
      };
    }
    case 'brothers':
      return brothersBattle(save, base);
    case 'greek-feast':
      return greekFeast(save, base);
    case 'the-duel': {
      // The battle is over; the legion stands in a ring of shields; Cassian and Hrolf, alone.
      const me = cassian(save, chapter, DUEL_POINTS.cassian, [], false);
      // Like an arena fighter: one man, no army, fighting for himself.
      const hrolf = army({ name: 'Hrolf the Red', team: 1, faction: 'viking', soldiers: 1, spawn: DUEL_POINTS.hrolf, style: 'charge', startOrder: 'attack', looks: { soldier: STORY_LOOKS.hrolfDuel } });
      hrolf.kit = STORY_BATTLE.duelKit;
      return { ...base, onLoss: 'retry', settings: { ...settings('fortress', [me.setup, hrolf], 3), arena: true }, legionNames: [] };
    }
    case 'border-fort':
      return borderFort(save, base);
    case 'sewers':
      return sewerFight(save, base);
    case 'the-risen':
      return theRisen(save, base);
    case 'the-ship':
      return theShip(save, base);
    default:
      return null;
  }
}

/** The last battle's hints, for the son the player leads. */
const BROTHERS_HINTS: Record<'marcus' | 'lucius', readonly TutorialStep[]> = {
  marcus: [
    { text: 'The dead fight on their own. Your riders are yours: press 3 to send them in.', points: 'attack', done: { order: 'attack' } },
    { text: 'Find Lucius. When the emperor falls, the city is yours.', points: null, done: { seconds: 8 } },
  ],
  lucius: [{ text: 'When the dead reach you, press 6 for a rally speech.', points: 'rally', done: { seconds: 10 } }],
};

/**
 * The last battle: Lucius holds the capital with Felix and Rufus; Marcus comes with his riders and
 * the dead. The player is whichever son they chose; the other side is played by the bots.
 */
function brothersBattle(save: CampaignSave, base: Omit<CampaignBattle, 'settings' | 'legionNames'>): CampaignBattle {
  const playMarcus = save.choices.son === 'marcus';
  const lucius = army({
    name: SON_NAMES.lucius,
    team: playMarcus ? 1 : 0,
    bot: playMarcus,
    faction: 'roman',
    soldiers: STORY_BATTLE.luciusLegion,
    spawn: CAPITAL_POINTS.forum,
    commander: true,
    style: 'steady',
    looks: { commander: STORY_LOOKS.lucius },
  });
  const friend = (name: 'Felix' | 'Rufus', spawn: MapPoint, look: string): ArmySetup =>
    army({ name, team: playMarcus ? 1 : 0, faction: 'roman', soldiers: STORY_BATTLE.oldFriendsArmy, spawn, commander: true, style: 'steady', looks: { commander: look } });
  const marcus = army({
    name: SON_NAMES.marcus,
    team: playMarcus ? 0 : 1,
    bot: !playMarcus,
    faction: 'bandit',
    soldiers: STORY_BATTLE.marcusRiders,
    spawn: CAPITAL_POINTS.southGate,
    mounted: true,
    commander: true,
    style: 'flank',
    color: PEOPLE_COLORS.mongol,
    looks: { commander: STORY_LOOKS.marcusMongol, soldier: STORY_LOOKS.mongol },
  });
  // Played by the bots, Marcus would ride into the legion and fall in the first charge: he is the
  // hardest man in the battle, so the fight lasts.
  if (!playMarcus) marcus.commanderToughness = STORY_BATTLE.marcusToughness;
  // Against Lucius the dead keep coming until Marcus falls; on Marcus's side they are a fixed host, so his
  // brother's legion still has a fighting chance.
  const dead = army({
    name: 'The Dead',
    team: playMarcus ? 0 : 1,
    faction: 'zombie',
    soldiers: playMarcus ? STORY_BATTLE.deadWithMarcus : STORY_BATTLE.theDead,
    spawn: CAPITAL_POINTS.eastGate,
    style: 'charge',
    ...(playMarcus ? {} : { reinforce: STORY_BATTLE.deadWave }),
  });
  const roman = [lucius, friend('Felix', CAPITAL_POINTS.forumWest, STORY_LOOKS.felixOld), friend('Rufus', CAPITAL_POINTS.forumEast, STORY_LOOKS.rufusOld)];
  const armies = playMarcus ? [marcus, dead, ...roman] : [...roman, marcus, dead];
  const commanders: Record<number, string> = playMarcus ? { 2: SON_NAMES.lucius, 3: 'Felix', 4: 'Rufus' } : { 1: 'Felix', 2: 'Rufus', 3: SON_NAMES.marcus };
  return {
    ...base,
    objective: playMarcus ? 'Take the capital: bring down Lucius' : 'Hold the capital: the dead stop when Marcus falls',
    goal: { kind: 'warlord' },
    tutorial: playMarcus ? BROTHERS_HINTS.marcus : BROTHERS_HINTS.lucius,
    time: 'dusk',
    onLoss: 'retryOrLeave',
    settings: settings('city', armies),
    legionNames: [],
    commanders,
    warlordArmy: playMarcus ? 2 : 3,
  };
}

/**
 * The last battle of all: the three peoples round the Greeks' feast. The player leads the son they
 * chose; the other armies (the Romans of Felix and Rufus, Hrolf's sons' Vikings, the Mongols) are bots.
 */
function greekFeast(save: CampaignSave, base: Omit<CampaignBattle, 'settings' | 'legionNames'>): CampaignBattle {
  const playMarcus = save.choices.son === 'marcus';
  const greekLooks = { soldier: STORY_LOOKS.hoplite, commander: STORY_LOOKS.strategos };
  const greeks = army({
    name: 'Greeks',
    team: 1,
    faction: 'roman',
    soldiers: STORY_BATTLE.greeks,
    spawn: CAPITAL_POINTS.feast,
    commander: true,
    commanderToughness: STORY_BATTLE.strategosToughness,
    style: 'ring',
    startFormation: 'circle',
    color: PEOPLE_COLORS.greek,
    looks: greekLooks,
  });
  greeks.toughness = Array<number>(STORY_BATTLE.greeks).fill(STORY_BATTLE.greekToughness);
  const marcus = army({
    name: SON_NAMES.marcus,
    team: 0,
    bot: !playMarcus,
    faction: 'bandit',
    soldiers: STORY_BATTLE.alliedRiders,
    spawn: CAPITAL_POINTS.feastWest,
    mounted: true,
    commander: true,
    style: 'flank',
    color: PEOPLE_COLORS.mongol,
    looks: { commander: STORY_LOOKS.marcusMongol, soldier: STORY_LOOKS.mongol },
  });
  const lucius = army({ name: SON_NAMES.lucius, team: 0, bot: playMarcus, faction: 'roman', soldiers: STORY_BATTLE.alliedLegion, spawn: CAPITAL_POINTS.feastSouth, commander: true, style: 'steady', looks: { commander: STORY_LOOKS.lucius } });
  // With Marcus dead, his riders follow Lucius under their own chief.
  const mongols = army({ name: 'Mongols', team: 0, faction: 'bandit', soldiers: STORY_BATTLE.alliedRiders, spawn: CAPITAL_POINTS.feastWest, mounted: true, commander: true, style: 'flank', color: PEOPLE_COLORS.mongol, looks: { commander: STORY_LOOKS.khan, soldier: STORY_LOOKS.mongol } });
  const vikings = army({ name: 'Vikings', team: 0, faction: 'viking', soldiers: STORY_BATTLE.alliedVikings, spawn: CAPITAL_POINTS.feastEast, commander: true, style: 'charge', looks: { commander: STORY_LOOKS.sigurd } });
  const felix = army({ name: 'Felix', team: 0, faction: 'roman', soldiers: STORY_BATTLE.oldFriendsArmy, spawn: CAPITAL_POINTS.feastNorth, commander: true, style: 'steady', looks: { commander: STORY_LOOKS.felixOld } });
  const armies = playMarcus ? [marcus, lucius, vikings, felix, greeks] : [lucius, mongols, vikings, felix, greeks];
  const commanders: Record<number, string> = playMarcus
    ? { 1: SON_NAMES.lucius, 2: 'Sigurd', 3: 'Felix', 4: 'The Strategos' }
    : { 1: 'Toghan', 2: 'Sigurd', 3: 'Felix', 4: 'The Strategos' };
  return { ...base, time: 'night', onLoss: 'retryOrLeave', settings: settings('city', armies), legionNames: [], commanders, warlordArmy: 4 };
}

/**
 * The son the player leads at the end, with his own men: Lucius with a legion, Marcus with his
 * Mongol riders (on foot where horses cannot go).
 */
function sonsArmy(save: CampaignSave, spawn: MapPoint, soldiers: number, onFoot = false): ArmySetup {
  if (save.choices.son === 'marcus') {
    const marcus = army({ name: SON_NAMES.marcus, team: 0, bot: false, faction: 'bandit', soldiers, spawn, mounted: !onFoot, commander: true, color: PEOPLE_COLORS.mongol, looks: { commander: STORY_LOOKS.marcusMongol, soldier: STORY_LOOKS.mongol } });
    if (onFoot) marcus.onFoot = true;
    return marcus;
  }
  const lucius = army({ name: SON_NAMES.lucius, team: 0, bot: false, faction: 'roman', soldiers, spawn, commander: true, looks: { commander: STORY_LOOKS.lucius } });
  if (onFoot) lucius.onFoot = true;
  return lucius;
}

/** The other two peoples at the son's side: Hrolf's sons' Vikings and the East (or Rome, for Marcus). */
function allies(save: CampaignSave, spawns: readonly [MapPoint, MapPoint], soldiers: number, onFoot = false): ArmySetup[] {
  const vikings = army({ name: 'Vikings', team: 0, faction: 'viking', soldiers, spawn: spawns[0], commander: true, style: 'charge', looks: { commander: STORY_LOOKS.sigurd } });
  const other =
    save.choices.son === 'marcus'
      ? army({ name: SON_NAMES.lucius, team: 0, faction: 'roman', soldiers, spawn: spawns[1], commander: true, style: 'steady', looks: { commander: STORY_LOOKS.lucius } })
      : army({ name: 'Mongols', team: 0, faction: 'bandit', soldiers, spawn: spawns[1], mounted: !onFoot, commander: true, style: 'flank', color: PEOPLE_COLORS.mongol, looks: { commander: STORY_LOOKS.khan, soldier: STORY_LOOKS.mongol } });
  if (onFoot) for (const a of [vikings, other]) a.onFoot = true;
  return [vikings, other];
}

const greekLooks = (): Record<string, string> => ({ soldier: STORY_LOOKS.hoplite, commander: STORY_LOOKS.strategos });

function borderFort(save: CampaignSave, base: Omit<CampaignBattle, 'settings' | 'legionNames'>): CampaignBattle {
  // Everyone on foot, everyone at the gate: the player gives the orders for all three peoples.
  const me = sonsArmy(save, FORT_POINTS.attack, STORY_BATTLE.fortAllies + 6, true);
  me.startOrder = 'attack';
  me.startFormation = 'wedge';
  const friends = allies(save, [FORT_POINTS.attackNorth, FORT_POINTS.attackSouth], STORY_BATTLE.fortAllies, true);
  for (const f of friends) f.followsPlayer = true;
  // The Greeks hold the gateway in a line of shields; the rest wait in the yard behind them.
  // Just inside the gate, so the fight is in the breach and the yard, not against the wall.
  const gate = army({ name: 'Greeks', team: 1, faction: 'roman', soldiers: STORY_BATTLE.fortGate, spawn: FORT_POINTS.gatehouse, commander: true, style: 'patient', startFormation: 'line', color: PEOPLE_COLORS.greek, looks: greekLooks() });
  gate.toughness = Array<number>(STORY_BATTLE.fortGate).fill(STORY_BATTLE.fortToughness);
  const yard = army({ name: 'Greeks', team: 1, faction: 'roman', soldiers: STORY_BATTLE.fortGarrison - STORY_BATTLE.fortGate, spawn: FORT_POINTS.garrison, style: 'patient', color: PEOPLE_COLORS.greek, looks: greekLooks() });
  const armies = [me, ...friends, gate, yard];
  return { ...base, onLoss: 'retryOrLeave', settings: settings('castle', armies, 4), legionNames: [], commanders: { 1: 'Sigurd', 2: save.choices.son === 'marcus' ? SON_NAMES.lucius : 'Toghan', 3: 'The fort captain' } };
}

function sewerFight(save: CampaignSave, base: Omit<CampaignBattle, 'settings' | 'legionNames'>): CampaignBattle {
  const me = sonsArmy(save, SEWER_POINTS.entry, STORY_BATTLE.sewerMen, true);
  const vikings = army({ name: 'Vikings', team: 0, faction: 'viking', soldiers: STORY_BATTLE.sewerVikings, spawn: { ...SEWER_POINTS.entry, x: SEWER_POINTS.entry.x - 3 }, style: 'charge' });
  const watch = (spawn: MapPoint): ArmySetup =>
    army({ name: 'The watch', team: 1, faction: 'roman', soldiers: STORY_BATTLE.sewerWatch, spawn, style: 'rush', horde: STORY_BATTLE.sewerGuards, color: PEOPLE_COLORS.greek, looks: greekLooks() });
  const armies = [me, vikings, watch(SEWER_POINTS.guardsNear), watch(SEWER_POINTS.guardsMiddle), watch(SEWER_POINTS.guardsFar)];
  return { ...base, time: 'night', settings: settings('sewers', armies, 0), legionNames: [] };
}

function theRisen(save: CampaignSave, base: Omit<CampaignBattle, 'settings' | 'legionNames'>): CampaignBattle {
  // Everyone on foot in the square; the wizard stays out of reach on the temple steps.
  const me = sonsArmy(save, CAPITAL_POINTS.feastSouth, STORY_BATTLE.survivors + 4, true);
  const dead = army({
    name: 'The Risen',
    team: 1,
    faction: 'zombie',
    soldiers: STORY_BATTLE.risenFew,
    spawn: CAPITAL_POINTS.feast,
    style: 'rush',
    horde: STORY_BATTLE.risenStrength,
    reinforce: STORY_BATTLE.risenWave,
    looks: { soldier: STORY_LOOKS.risen },
  });
  const armies = [me, ...allies(save, [CAPITAL_POINTS.feastEast, CAPITAL_POINTS.feastWest], STORY_BATTLE.survivors, true), dead];
  return { ...base, goal: { kind: 'lastStand', seconds: STORY_BATTLE.risenStand }, time: 'night', onLoss: 'continue', settings: settings('city', armies, 0), legionNames: [] };
}

/** The wizard's place among the ship battle's armies, so his summoned dead know whom they answer to. */
export const SHIP_WIZARD_ARMY = 2;

/**
 * On the deck: the son and Rufus against the wizard, while the others hold the dead off at both ends.
 * When the wizard is close to dying he calls two of the dead up beside him; they fall with him.
 */
function theShip(save: CampaignSave, base: Omit<CampaignBattle, 'settings' | 'legionNames'>): CampaignBattle {
  const me = sonsArmy(save, LONGSHIP_POINTS.son, 0, true);
  const rufus = army({ name: 'Rufus', team: 0, faction: 'roman', soldiers: 1, spawn: LONGSHIP_POINTS.companion, style: 'charge', startOrder: 'attack', looks: { soldier: STORY_LOOKS.rufusOld } });
  rufus.kit = STORY_BATTLE.companionKit;
  const wizard = army({ name: 'The Wizard', team: 1, faction: 'zombie', soldiers: 1, spawn: LONGSHIP_POINTS.wizard, style: 'charge', startOrder: 'attack', looks: { soldier: STORY_LOOKS.wizard } });
  wizard.kit = STORY_BATTLE.wizardKit;
  const summoned = army({
    name: 'The Dead',
    team: 1,
    faction: 'zombie',
    soldiers: 0,
    spawn: LONGSHIP_POINTS.wizard,
    style: 'charge',
    startOrder: 'attack',
    summon: { by: SHIP_WIZARD_ARMY, ...STORY_BATTLE.wizardSummons },
    looks: { soldier: STORY_LOOKS.risen },
  });
  const armies = [me, rufus, wizard, summoned];
  return { ...base, time: 'dusk', onLoss: 'retry', settings: { ...settings('longship', armies, 3), arena: true }, legionNames: [] };
}

/** How a battle went for the story, read from the finished (or abandoned) match. */
export function battleResult(battle: CampaignBattle, state: MatchState): BattleResult {
  const mine = state.armies[0];
  const won = mine !== undefined && !mine.eliminated && state.phase !== 'playing' && (state.winnerTeam === null || state.winnerTeam === mine.team);
  const heroes = mine?.soldierIds.filter((id) => state.units[id]?.hero !== null).length ?? 0;
  const fallenNames = battle.legionNames.filter((_, i) => {
    const id = mine?.soldierIds[heroes + i];
    return id !== undefined && state.units[id]?.alive === false;
  });
  const warlord = battle.warlordArmy === null ? null : state.armies[battle.warlordArmy];
  return { won, fallenNames, warlordDefeated: (warlord?.stats.commanderDeaths ?? 0) > 0 };
}

/** A hold battle is won once the clock runs out with the army still standing. */
export function holdTimeLeft(battle: CampaignBattle, time: number): number | null {
  return battle.goal.kind === 'hold' ? Math.max(0, battle.goal.seconds - time) : null;
}

/**
 * A story battle's own goal, checked after every step: holding out until the clock runs out wins,
 * and the last night ends when Cassian first falls (or after `lastStandMax`). Returns what was
 * decided this step, or null. Beating every enemy is decided by the simulation itself.
 */
export function checkStoryGoal(state: MatchState, battle: CampaignBattle): 'won' | 'lost' | null {
  const mine = state.armies[0];
  if (state.phase !== 'playing' || !mine) return null;
  if (battle.goal.kind === 'hold' && !mine.eliminated && state.time >= battle.goal.seconds) {
    declareVictory(state, mine.team);
    return 'won';
  }
  const warlord = battle.warlordArmy === null ? null : state.armies[battle.warlordArmy];
  if (battle.goal.kind === 'warlord' && !mine.eliminated && warlord && warlord.stats.commanderDeaths > 0) {
    declareVictory(state, mine.team);
    return 'won';
  }
  if (battle.goal.kind === 'lastStand' && (mine.stats.commanderDeaths > 0 || state.time > (battle.goal.seconds ?? STORY_BATTLE.lastStandMax))) {
    const enemy = state.armies.find((a) => a.team !== mine.team);
    declareVictory(state, enemy?.team ?? mine.team);
    state.endTimer = STORY_BATTLE.lastStandAftermath;
    return 'lost';
  }
  return null;
}
