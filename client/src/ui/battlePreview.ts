import { BATTLE_PEOPLES, type MapId, type PeopleId, SKIRMISH_MAP_IDS } from '@tumblehorde/shared';
import { ArmyLineup } from '../render/lineup.ts';
import type { ArmyPalette } from '../visualConfig.ts';
import { byId, escapeHtml } from './dom.ts';
import { MAP_BLURBS, PEOPLE_BLURBS, RANDOM_MAP_BLURB } from './menuText.ts';

/** One army of the quick battle, as the preview shows it. */
export interface PreviewArmy {
  people: PeopleId;
  palette: ArmyPalette;
  /** "You", or the bot army's color. */
  label: string;
}

/** What the quick battle is set up as, for the preview beside the menu. */
export interface PreviewChoice {
  /** Null: a random battlefield. */
  map: MapId | null;
  /** Left to right, you first. */
  armies: readonly PreviewArmy[];
  /** Between each army and the next: "VS", or "&" for allies. */
  separators: readonly string[];
}

/** Which part of the preview a change was about; that part lights up briefly. */
export type PreviewPart = 'map' | 'armies' | null;

/** A picture of each battlefield, taken in the game (`tools/map-pictures.ts`). */
export function mapPictureUrl(map: MapId): string {
  return `${import.meta.env.BASE_URL}maps/${map}.jpg`;
}

function picture(map: MapId): string {
  return `<img src="${mapPictureUrl(map)}" alt="" decoding="async">`;
}

/**
 * The box beside the menu: a picture of the battlefield with a line about it, and every army of
 * the battle side by side as 3D figures. If the browser cannot draw a second 3D view, only the
 * army names show.
 */
export class BattlePreview {
  private readonly mapPart = byId('preview-map');
  private readonly mapPic = byId('preview-map-pic');
  private readonly mapName = byId('preview-map-name');
  private readonly mapText = byId('preview-map-text');
  private readonly armiesPart = byId('preview-armies');
  private readonly vs = byId('preview-vs');
  private readonly sides = byId('preview-sides');
  private readonly lineup: ArmyLineup | null;
  private shownMap: MapId | null | undefined = undefined;

  constructor() {
    let lineup: ArmyLineup | null = null;
    try {
      lineup = new ArmyLineup(byId('preview-lineup', HTMLCanvasElement));
    } catch (error) {
      console.warn('No 3D line-up on the menu:', error);
      this.armiesPart.classList.add('flat');
    }
    this.lineup = lineup;
  }

  show(choice: PreviewChoice, changed: PreviewPart): void {
    this.showMap(choice.map);
    const n = Math.max(1, choice.armies.length);
    this.sides.style.setProperty('--armies', String(n));
    this.sides.innerHTML = choice.armies
      .map((army) => {
        const people = BATTLE_PEOPLES[army.people].name;
        return `<span class="army-tag" style="--army:${army.palette.body}" title="${escapeHtml(PEOPLE_BLURBS[army.people])}"><small>${escapeHtml(army.label)}</small>${escapeHtml(people)}</span>`;
      })
      .join('');
    this.vs.innerHTML = choice.separators
      .map((word, i) => `<span class="${word === 'VS' ? 'vs' : 'and'}" style="left:${((i + 1) / n) * 100}%">${escapeHtml(word)}</span>`)
      .join('');
    this.lineup?.show(choice.armies.map(({ people, palette }) => ({ people, palette })));
    if (changed) this.flash(changed === 'map' ? this.mapPart : this.armiesPart);
  }

  private showMap(map: MapId | null): void {
    if (map === this.shownMap) return;
    this.shownMap = map;
    const blurb = map ? (MAP_BLURBS[map] ?? RANDOM_MAP_BLURB) : RANDOM_MAP_BLURB;
    this.mapName.textContent = blurb.name;
    this.mapText.textContent = blurb.text;
    this.mapPic.classList.toggle('mosaic', map === null);
    this.mapPic.innerHTML = map ? picture(map) : `${SKIRMISH_MAP_IDS.map(picture).join('')}<span class="dice">?</span>`;
  }

  /** The part that just changed lights up for a moment. */
  private flash(part: HTMLElement): void {
    part.classList.remove('flash');
    void part.offsetWidth;
    part.classList.add('flash');
  }

  /** The 3D line-up draws only while the menu is open. */
  setVisible(visible: boolean): void {
    this.lineup?.setActive(visible);
  }
}
