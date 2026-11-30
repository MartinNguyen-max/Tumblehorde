import {
  type ArmySetup,
  armySizeOn,
  ARMY,
  type ArmySize,
  BATTLE_PEOPLES,
  DEFENDER_TEAM,
  type GameMode,
  isPeopleId,
  isSkirmishMap,
  MAP,
  type MapId,
  MAPS,
  mapFromRandom,
  type MatchSettings,
  PEOPLE_IDS,
  type PeopleId,
  SKIRMISH_MAP_IDS,
} from '@tumblehorde/shared';
import { paletteForArmy } from '../palettes.ts';
import { BattlePreview, type PreviewArmy, type PreviewPart } from './battlePreview.ts';
import { byId, escapeHtml, segmented } from './dom.ts';
import { MAP_BLURBS, RANDOM_MAP_BLURB } from './menuText.ts';
import { readViewMode, storeViewMode } from './viewSetting.ts';

export interface LandingHooks {
  onStartLocal(settings: MatchSettings): void;
  onCreateRoom(name: string): void;
  onJoinRoom(name: string, code: string): void;
}

const NAME_STORAGE_KEY = 'tumblehorde.name';
const DEFAULT_PEOPLE: PeopleId = 'roman';
/** The bot armies' peoples until picked otherwise: a different foe in each. */
const DEFAULT_BOT_PEOPLES: readonly PeopleId[] = ['viking', 'mongol', 'greek'];
const RANDOM = 'random';

function defaultTeams(armyCount: number): number[] {
  return Array.from({ length: armyCount }, (_, i) => i % 2);
}

export function readStoredName(): string {
  try {
    return localStorage.getItem(NAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function storeName(name: string): void {
  try {
    localStorage.setItem(NAME_STORAGE_KEY, name);
  } catch {
    // Private mode: the name is simply not remembered.
  }
}

function options(entries: readonly (readonly [string, string])[], selected: string): string {
  return entries.map(([value, label]) => `<option value="${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
}

const PEOPLE_OPTIONS = PEOPLE_IDS.map((id) => [id, BATTLE_PEOPLES[id].name] as const);

/** The landing page: the campaign, a quick battle against bots, and online play (coming soon). */
export class Landing {
  private readonly root = byId('landing');
  private readonly mapSelect = byId('opt-map', HTMLSelectElement);
  private readonly botsSelect = byId('opt-bots', HTMLSelectElement);
  private readonly armyPicks = byId('army-picks');
  private readonly size = segmented(byId('opt-size'), () => this.changed('armies'));
  private readonly role = segmented(byId('opt-role'), () => this.changed(null));
  private readonly siegeField = byId('siege-field');
  private readonly mode = segmented(byId('opt-mode'), () => {
    this.renderArmies();
    this.changed('armies');
  });
  private readonly view = segmented(byId('opt-view'), (value) => storeViewMode(value === 'first' ? 'first' : 'third'));
  private readonly teamField = byId('team-field');
  private readonly teamList = byId('team-list');
  private readonly startButton = byId('start-local', HTMLButtonElement);
  private readonly nameInput = byId('player-name', HTMLInputElement);
  private readonly codeInput = byId('room-code', HTMLInputElement);
  readonly onlineHint = byId('online-hint');
  private readonly preview = new BattlePreview();
  private teams = defaultTeams(2);
  /** Your people first, then each bot army's: kept while the number of bot armies changes. */
  private peoples: PeopleId[] = [DEFAULT_PEOPLE, ...DEFAULT_BOT_PEOPLES];

  constructor(hooks: LandingHooks) {
    this.nameInput.value = readStoredName();
    this.view.set(readViewMode());
    const maps = SKIRMISH_MAP_IDS.map((id) => [id, MAP_BLURBS[id]?.name ?? MAPS[id].name] as const);
    this.mapSelect.innerHTML = options([[RANDOM, RANDOM_MAP_BLURB.name], ...maps], RANDOM);
    this.mapSelect.addEventListener('change', () => {
      this.renderArmies();
      this.changed('map');
    });
    this.botsSelect.addEventListener('change', () => {
      this.teams = defaultTeams(this.botCount() + 1);
      this.renderArmies();
      this.changed('armies');
    });
    this.armyPicks.addEventListener('change', (e) => {
      const select = e.target instanceof HTMLSelectElement ? e.target : null;
      const index = Number(select?.dataset.army);
      if (!select || !Number.isInteger(index) || !isPeopleId(select.value)) return;
      this.peoples[index] = select.value;
      this.renderTeamChips();
      this.changed('armies');
    });
    this.teamList.addEventListener('click', (e) => {
      const chip = e.target instanceof HTMLElement ? e.target.closest<HTMLButtonElement>('.team-chip') : null;
      const index = Number(chip?.dataset.index);
      if (!chip || chip.disabled || !Number.isInteger(index)) return;
      this.teams[index] = this.teams[index] === 0 ? 1 : 0;
      this.renderArmies();
      this.changed('armies');
    });
    this.startButton.addEventListener('click', () => hooks.onStartLocal(this.settings()));
    byId('create-room').addEventListener('click', () => hooks.onCreateRoom(this.playerName()));
    byId('join-room').addEventListener('click', () => hooks.onJoinRoom(this.playerName(), this.codeInput.value));
    this.renderArmies();
    this.changed(null);
  }

  playerName(): string {
    const name = this.nameInput.value.trim() || 'Commander';
    storeName(name);
    return name;
  }

  setVisible(visible: boolean): void {
    this.root.hidden = !visible;
    this.preview.setVisible(visible);
  }

  private botCount(): number {
    const count = Number(this.botsSelect.value);
    return Number.isInteger(count) && count >= ARMY.minArmies - 1 && count <= ARMY.maxArmies - 1 ? count : 1;
  }

  private chosenSize(): ArmySize {
    const chosen = Number(this.size.get());
    return ARMY.sizes.find((s) => s === chosen) ?? ARMY.sizes[0];
  }

  private gameMode(): GameMode {
    return this.mode.get() === 'teams' ? 'teams' : 'ffa';
  }

  /** The people army `index` brings: you are 0, the bot armies 1 and up. */
  private peopleOf(index: number): PeopleId {
    return this.peoples[index] ?? DEFAULT_PEOPLE;
  }

  private armySetups(mode: GameMode): ArmySetup[] {
    const count = this.botCount() + 1;
    const teams = this.teams.slice(0, count);
    const placeholder = teams.map((team, id) => ({ id, team }));
    return teams.map((team, i) => {
      const side = mode === 'ffa' ? i : team;
      const people = BATTLE_PEOPLES[this.peopleOf(i)];
      return { name: i === 0 ? 'You' : `${paletteForArmy(placeholder, i, mode).name} ${people.host}`, team: side, isBot: i !== 0, ...people.setup };
    });
  }

  /** Teams only count when the battlefield is not the fort (where the gate decides the sides). */
  private playsInTeams(): boolean {
    return this.gameMode() === 'teams' && this.mapSelect.value !== 'castle';
  }

  /** Each army in its battle colors, left to right as the preview shows them: you, your allies, the rest. */
  private previewArmies(): (PreviewArmy & { team: number })[] {
    const mode = this.gameMode();
    const setups = this.armySetups(mode);
    const placeholder = setups.map((s, id) => ({ id, team: s.team }));
    const armies = setups.map((s, i) => ({
      people: this.peopleOf(i),
      palette: paletteForArmy(placeholder, i, mode),
      label: i === 0 ? 'You' : `${paletteForArmy(placeholder, i, mode).name} army`,
      team: s.team,
    }));
    if (!this.playsInTeams()) return armies;
    const mine = armies[0]?.team;
    return [...armies.filter((a) => a.team === mine), ...armies.filter((a) => a.team !== mine)];
  }

  /** One people dropdown per army, labelled in that army's color; the teams list under More options. */
  private renderArmies(): void {
    const armies = this.armySetups(this.gameMode());
    const placeholder = armies.map((a, id) => ({ id, team: a.team }));
    this.armyPicks.style.setProperty('--armies', String(armies.length));
    this.armyPicks.innerHTML = armies
      .map((_, i) => {
        const palette = paletteForArmy(placeholder, i, this.gameMode());
        const label = i === 0 ? 'Your army' : `${palette.name} army`;
        return `<label class="pick army-pick" style="--army:${palette.body}"><span class="field-label"><i></i>${escapeHtml(label)}</span><select data-army="${i}">${options(PEOPLE_OPTIONS, this.peopleOf(i))}</select></label>`;
      })
      .join('');
    this.renderTeamChips();
  }

  private renderTeamChips(): void {
    const siege = this.mapSelect.value === 'castle';
    this.siegeField.hidden = !siege && this.mapSelect.value !== RANDOM;
    const isTeams = this.playsInTeams();
    this.teamField.hidden = !isTeams;
    const setups = this.armySetups('teams');
    this.teamList.innerHTML = setups
      .map((a, i) => {
        const color = paletteForArmy(setups.map((s, id) => ({ id, team: s.team })), i, 'teams').body;
        const label = `${escapeHtml(a.name)} · ${a.team === 0 ? 'Team 1' : 'Team 2'}`;
        return `<button class="team-chip" data-index="${i}" style="background:${color}" ${i === 0 ? 'disabled' : ''}>${label}</button>`;
      })
      .join('');
    const sides = new Set(setups.map((s) => s.team));
    this.startButton.disabled = isTeams && sides.size < 2;
  }

  /** Something was picked: the preview beside the menu shows the battle as it now stands. */
  private changed(part: PreviewPart): void {
    const armies = this.previewArmies();
    const teams = this.playsInTeams();
    const separators = armies.slice(1).map((a, i) => (teams && a.team === armies[i]?.team ? '&' : 'VS'));
    this.preview.show({ map: this.chosenMap(), armies, separators }, part);
  }

  settings(): MatchSettings {
    const map = this.pickMap();
    const armySize = armySizeOn(map, this.chosenSize());
    const seed = (Date.now() ^ MAP.seed) | 0;
    const mode = this.gameMode();
    if (MAPS[map].layout === 'siege') return { mode, armySize, armies: this.siegeSetups(mode), seed, map };
    return { mode, armySize, armies: this.armySetups(mode), seed, map };
  }

  /**
   * At the castle one army holds the gate: you, or the first bot. In free-for-all every attacker
   * fights for itself (the defender too); in 2 teams the attackers are allies.
   */
  private siegeSetups(mode: GameMode): ArmySetup[] {
    const defending = this.role.get() === 'defend';
    return this.armySetups(mode).map((army, i) => {
      const defends = defending ? i === 0 : i === 1;
      if (mode === 'ffa') return { ...army, defends };
      return { ...army, defends, team: defends ? DEFENDER_TEAM : DEFENDER_TEAM + 1 };
    });
  }

  /** The chosen battlefield, or null for random. */
  chosenMap(): MapId | null {
    const chosen = this.mapSelect.value;
    return isSkirmishMap(chosen) ? chosen : null;
  }

  /** "Random" picks a new battlefield every battle. */
  pickMap(): MapId {
    return this.chosenMap() ?? mapFromRandom(Math.random(), SKIRMISH_MAP_IDS);
  }
}
