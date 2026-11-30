import { attackWeapon, BATTLE_PEOPLES, type PeopleId, type UnitKind, type UnitView } from '@tumblehorde/shared';
import { type ArmyPalette, LINEUP } from '../visualConfig.ts';
import { Color3, Color4, DirectionalLight, Engine, FreeCamera, HemisphericLight, Scene, ShadowGenerator, Vector3 } from './babylon.ts';
import { PartFactory } from './parts.ts';
import { animatePerson, createPersonRig, type PersonRig, startCheer } from './rigs.ts';

/** One army in the line-up: its people, in the colors it will wear in the battle. */
export interface LineupGroup {
  people: PeopleId;
  palette: ArmyPalette;
}

/** One figure in the line-up: who it is and where it stands. */
interface Figure {
  group: number;
  kind: UnitKind;
  x: number;
  z: number;
  yaw: number;
}

interface Placed {
  figure: Figure;
  person: PersonRig;
}

/** The figures face the camera, each group turned a little towards the middle. */
function facing(center: number): number {
  return Math.PI - Math.sign(center) * LINEUP.inwardTurn;
}

/**
 * A group's figures around its center: a commander in front and soldiers behind (riders are shown
 * on foot). With many armies on the stage each brings one soldier fewer, so nobody overlaps.
 */
function groupFigures(group: number, center: number, width: number, crowded: boolean): Figure[] {
  const yaw = facing(center);
  const spread = Math.min(LINEUP.soldierSpread, width * LINEUP.groupFill);
  const commander: Figure = { group, kind: 'commander', x: center, z: LINEUP.commanderZ, yaw };
  if (crowded) return [{ group, kind: 'swordsman', x: center + spread * 0.6, z: LINEUP.soldierZ, yaw }, commander];
  return [
    { group, kind: 'swordsman', x: center - spread, z: LINEUP.soldierZ, yaw },
    { group, kind: 'swordsman', x: center + spread, z: LINEUP.soldierZ, yaw },
    commander,
  ];
}

/** A unit standing still, as the animation code reads it. */
function idleView(id: number, figure: Figure, people: PeopleId): UnitView {
  return {
    id,
    kind: figure.kind,
    armyId: figure.group,
    x: figure.x,
    y: 0,
    z: figure.z,
    yaw: figure.yaw,
    vx: 0,
    vy: 0,
    vz: 0,
    hp: 1,
    maxHp: 1,
    alive: true,
    onGround: true,
    shieldUp: false,
    stunTimer: 0,
    action: 'none',
    actionTimer: 0,
    invulnerable: false,
    mountId: null,
    riderId: null,
    respawnTimer: 0,
    group: 0,
    weapon: attackWeapon(BATTLE_PEOPLES[people].setup.faction ?? 'roman'),
    drunk: false,
    crouching: false,
    hero: null,
  };
}

function groupKey(group: LineupGroup): string {
  return `${group.people}:${group.palette.body}`;
}

/**
 * A small 3D stage of its own on the menu, showing every army of the battle with the battle's own
 * figures, side by side. It has its own engine and canvas, so the fights behind the menu are never
 * touched, and it only draws while it is shown.
 */
export class ArmyLineup {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: FreeCamera;
  private readonly parts: PartFactory;
  private placed: Placed[] = [];
  private groups: LineupGroup[] = [];
  private shownKeys: string[] = [];
  private running = false;
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, alpha: true });
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0, 0, 0, 0);
    const { camera: c } = LINEUP;
    this.camera = new FreeCamera('lineup-camera', new Vector3(c.x, c.y, c.z), this.scene);
    this.camera.setTarget(new Vector3(0, c.targetY, 0));
    this.camera.fov = c.fov;
    const hemi = new HemisphericLight('lineup-hemi', new Vector3(0, 1, 0), this.scene);
    hemi.intensity = LINEUP.hemiIntensity;
    hemi.specular = Color3.Black();
    const [dx, dy, dz] = LINEUP.sunDirection;
    const sun = new DirectionalLight('lineup-sun', new Vector3(dx, dy, dz).normalize(), this.scene);
    sun.intensity = LINEUP.sunIntensity;
    this.parts = new PartFactory(this.scene, new ShadowGenerator(LINEUP.shadowMapSize, sun));
    window.addEventListener('resize', () => this.engine.resize());
  }

  /** How wide the stage is (meters) where the figures stand. */
  private stageWidth(): number {
    const distance = Math.abs(LINEUP.camera.z);
    const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight());
    return 2 * distance * Math.tan(this.camera.fov / 2) * aspect * LINEUP.stageMargin;
  }

  /** Shows the armies left to right, each in an equal slice of the stage. */
  show(groups: readonly LineupGroup[]): void {
    const keys = groups.map(groupKey);
    if (keys.join('|') === this.shownKeys.join('|')) return;
    const changed = keys.map((key, i) => key !== this.shownKeys[i]);
    this.shownKeys = keys;
    this.groups = [...groups];
    for (const p of this.placed) p.person.root.dispose();
    this.engine.resize();
    const width = this.stageWidth();
    const slice = width / Math.max(1, groups.length);
    const figures = groups.flatMap((_, i) => groupFigures(i, -width / 2 + slice * (i + 0.5), slice, groups.length > 2));
    this.placed = figures.map((figure, i) => {
      const group = groups[figure.group];
      const people = BATTLE_PEOPLES[group?.people ?? 'roman'];
      const look = figure.kind === 'commander' ? people.setup.looks?.commander : people.setup.looks?.soldier;
      const person = createPersonRig(this.scene, this.parts, figure.kind, group?.palette ?? LINEUP.fallbackPalette, people.setup.faction ?? 'roman', i, look ?? null);
      return { figure, person };
    });
    // Whoever was just picked cheers; the others keep still.
    this.placed.forEach((p, i) => {
      if (changed[p.figure.group]) startCheer(p.person, i * LINEUP.cheerDelay, i);
    });
  }

  /** Draws only while visible. */
  setActive(active: boolean): void {
    if (active === this.running) return;
    this.running = active;
    if (!active) {
      this.engine.stopRenderLoop();
      return;
    }
    this.engine.resize();
    this.engine.runRenderLoop(() => this.frame());
  }

  private frame(): void {
    const dt = Math.min(this.engine.getDeltaTime() / 1000, LINEUP.maxFrameTime);
    this.time += dt;
    const sway = Math.sin(this.time * LINEUP.swaySpeed) * LINEUP.swayAmount;
    this.placed.forEach((p, i) => {
      const ctx = { dt, now: this.time, mounted: false, feasting: false, displayYaw: p.figure.yaw + sway };
      animatePerson(p.person, idleView(i, p.figure, this.groups[p.figure.group]?.people ?? 'roman'), ctx);
    });
    this.scene.render();
  }
}
