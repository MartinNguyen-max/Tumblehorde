import { campaignBattle, type CampaignBattle, type CampaignSave, fillRanksFor, type MapId, type MatchSettings, type MatchView, newSave, SIM, type SimEvent, type Vec3 } from '@tumblehorde/shared';
import type { BattleSet } from '../campaign/battleSet.ts';
import { storyBattleSet } from '../campaign/storyBattle.ts';
import { Vector3 } from '../render/babylon.ts';
import type { BattleRenderer } from '../render/battle.ts';
import type { FollowCamera } from '../render/camera.ts';
import { setShadowArea, type World } from '../render/world.ts';
import { SHOWREEL } from '../visualConfig.ts';
import { LocalSession } from './session.ts';

type ReelScene = (typeof SHOWREEL.scenes)[number];

export interface ShowreelHost {
  /** Loads a battlefield for the next clip (and clears the last one's soldiers). */
  useMap(map: MapId): void;
}

/** The story so far as the reel needs it: friends spared, Lucius leading, the legion at full strength. */
function reelSave(scene: ReelScene): CampaignSave {
  const fresh = newSave(0);
  const { legion } = fillRanksFor(scene.chapter, fresh.legion);
  return { ...fresh, chapter: scene.chapter, legion, choices: { eirikSpared: true, hrolfSpared: true, son: 'lucius' } };
}

/** A story battle with bots on every side, the player's army led by its own commander. */
export function reelSettings(battle: CampaignBattle): MatchSettings {
  const armies = battle.settings.armies.map((army, i) => ({ ...army, isBot: true, commander: i === 0 ? true : army.commander }));
  const prepareTime = Math.min(battle.settings.prepareTime ?? SHOWREEL.prepareTime, SHOWREEL.prepareTime);
  return { ...battle.settings, armies, prepareTime };
}

/** The middle of the given points, or null when there are none. */
function middle(points: readonly Vec3[]): Vec3 | null {
  if (points.length === 0) return null;
  const sum = points.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y, z: a.z + p.z }), { x: 0, y: 0, z: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length, z: sum.z / points.length };
}

/** Everyone still standing (horses aside). */
function standing(view: MatchView): Vec3[] {
  return view.units.filter((u) => u.alive && u.kind !== 'horse');
}

/** Where the blows among `events` landed. */
function blowsLanded(view: MatchView, events: readonly SimEvent[]): Vec3[] {
  const points: Vec3[] = [];
  for (const e of events) {
    if (e.type !== 'hit') continue;
    const target = view.units.find((u) => u.id === e.targetId);
    if (target) points.push(target);
  }
  return points;
}

/**
 * The fights behind the menu: a fixed loop of short clips from the campaign's battles, played by
 * bots, each with its title in the corner. It never changes with what is picked in the menu.
 * Behind the fade the next battle is run ahead to its first blow, so every clip opens on fighting.
 */
export class Showreel {
  private session: LocalSession | null = null;
  private set: BattleSet | null = null;
  private index = 0;
  private elapsed = 0;
  /** True while the battle is run ahead, unseen. */
  private leading = false;
  private focus: Vec3 = { x: 0, y: 0, z: 0 };
  /** Recent blows, each with how long ago it landed: the camera looks at them. */
  private action: { at: Vec3; age: number }[] = [];
  private readonly world: World;
  private readonly renderer: BattleRenderer;
  private readonly camera: FollowCamera;
  private readonly host: ShowreelHost;
  private readonly caption: HTMLElement;
  private readonly fade: HTMLElement;

  constructor(world: World, renderer: BattleRenderer, camera: FollowCamera, host: ShowreelHost, caption: HTMLElement, fade: HTMLElement) {
    this.world = world;
    this.renderer = renderer;
    this.camera = camera;
    this.host = host;
    this.caption = caption;
    this.fade = fade;
  }

  get running(): boolean {
    return this.session !== null;
  }

  private scene(): ReelScene | undefined {
    return SHOWREEL.scenes[this.index % SHOWREEL.scenes.length];
  }

  /** Sets up the current clip's battle and starts running it ahead, behind the fade. */
  start(): void {
    this.stop();
    const scene = this.scene();
    if (!scene) return;
    const battle = campaignBattle(scene.chapter, reelSave(scene));
    if (!battle) return;
    const settings = reelSettings(battle);
    this.host.useMap(settings.map);
    this.set = storyBattleSet(this.world, battle);
    this.session = new LocalSession(settings, null);
    this.elapsed = 0;
    this.action = [];
    this.leading = true;
    this.fade.classList.add('on');
  }

  /** Moves straight on to the next clip. */
  skip(): void {
    this.index++;
    this.start();
  }

  /** Takes the battle and its scenery down (a real battle or the story takes the screen). */
  stop(): void {
    this.session?.dispose();
    this.session = null;
    this.set?.dispose();
    this.set = null;
    this.leading = false;
    this.caption.hidden = true;
    this.fade.classList.remove('on');
  }

  /** Runs the unseen battle on until the first blow lands; then the clip is shown. */
  private lead(session: LocalSession): void {
    const step = 1 / SIM.localTickRate;
    for (let i = 0; i < SHOWREEL.leadStepsPerFrame; i++) {
      session.update(step);
      const events = session.takeEvents();
      const landed = events.some((e) => e.type === 'hit');
      if (landed || session.match.time >= SHOWREEL.maxLeadSeconds || session.match.phase !== 'playing') {
        this.reveal(session, events);
        return;
      }
    }
  }

  private reveal(session: LocalSession, events: readonly SimEvent[]): void {
    this.leading = false;
    const scene = this.scene();
    const view = session.view();
    if (!scene || !view) return;
    this.focus = middle(blowsLanded(view, events)) ?? middle(standing(view)) ?? { x: 0, y: 0, z: 0 };
    this.camera.setMode('third');
    this.camera.distance = scene.distance;
    this.camera.pitch = scene.pitch;
    this.camera.snap(this.focus, 'yaw' in scene ? scene.yaw : this.camera.yaw);
    this.showCaption(scene);
    this.fade.classList.remove('on');
  }

  private showCaption(scene: ReelScene): void {
    this.caption.hidden = false;
    this.caption.innerHTML = `<span class="reel-from">From the campaign</span><b>${scene.title}</b><span>${scene.line}</span>`;
    // Restart the caption's entrance animation.
    this.caption.classList.remove('in');
    void this.caption.offsetWidth;
    this.caption.classList.add('in');
  }

  /** The camera drifts towards where the blows have been landing (or the middle of everyone). */
  private follow(view: MatchView, events: readonly SimEvent[], dt: number): void {
    for (const a of this.action) a.age += dt;
    this.action = this.action.filter((a) => a.age < SHOWREEL.actionMemory);
    for (const at of blowsLanded(view, events)) this.action.push({ at, age: 0 });
    const aim = middle(this.action.map((a) => a.at)) ?? middle(standing(view));
    if (!aim) return;
    const k = 1 - Math.exp(-SHOWREEL.followRate * dt);
    this.focus = { x: this.focus.x + (aim.x - this.focus.x) * k, y: this.focus.y + (aim.y - this.focus.y) * k, z: this.focus.z + (aim.z - this.focus.z) * k };
  }

  frame(dt: number, now: number): void {
    const session = this.session;
    if (!session) return;
    this.set?.update(dt);
    if (this.leading) {
      this.lead(session);
      return;
    }
    session.update(dt);
    const events = session.takeEvents();
    this.renderer.handleEvents(events, now);
    const view = session.view();
    if (view) {
      this.renderer.sync(view, dt, now);
      this.follow(view, events, dt);
    }
    const scene = this.scene();
    if (scene && !('yaw' in scene)) this.camera.orbit(dt);
    this.camera.update(dt, this.focus, 1);
    setShadowArea(this.world.sun, new Vector3(this.focus.x, this.focus.y, this.focus.z));
    this.elapsed += dt;
    if (this.elapsed > SHOWREEL.sceneSeconds - SHOWREEL.fadeSeconds) this.fade.classList.add('on');
    if (this.elapsed > SHOWREEL.sceneSeconds) this.skip();
  }
}
