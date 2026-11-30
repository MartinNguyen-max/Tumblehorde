// Takes a picture of every battlefield offered in the menu, from the air and empty, for the box
// beside the menu. Usage (with the dev server on 5173): npx tsx tools/map-pictures.ts [outDir]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CASTLE, SKIRMISH_MAP_IDS, type MapId } from '../shared/src/maps.ts';
import { openGame } from './promo.ts';

const URL = process.env.GAME_URL ?? 'http://localhost:5173/?debug';
const WIDTH = 1280;
const HEIGHT = 720;
/** The pictures are shown small: half the window, as JPEG. */
const SCALE = 0.5;
const QUALITY = 82;
/** Seconds for the map, its shadows and its scenery to settle before the picture. */
const SETTLE_MS = 2500;

/** Where the camera looks at on each map, and from where: yaw round that spot, pitch above the ground, distance. */
const VIEWS: Partial<Record<MapId, { focus: { x: number; y: number; z: number }; yaw: number; pitch: number; distance: number }>> = {
  city: { focus: { x: 0, y: 0, z: 0 }, yaw: 0.6, pitch: 0.62, distance: 70 },
  // From the field, over the moat, at the gate in the west wall.
  castle: { focus: { x: CASTLE.west - 4, y: 0, z: 0 }, yaw: 2.1, pitch: 0.45, distance: 62 },
  north: { focus: { x: 0, y: 0, z: 0 }, yaw: 0.9, pitch: 0.5, distance: 72 },
  steppe: { focus: { x: 0, y: 0, z: 0 }, yaw: 0.4, pitch: 0.42, distance: 64 },
  // Beside the mast, so the camera is not pulled in against it.
  longship: { focus: { x: 4, y: 1, z: 0 }, yaw: -0.6, pitch: 0.65, distance: 26 },
};
const FALLBACK_VIEW = { focus: { x: 0, y: 0, z: 0 }, yaw: 0.6, pitch: 0.55, distance: 70 };

const outDir = resolve(process.argv[2] ?? 'client/public/maps');
mkdirSync(outDir, { recursive: true });
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const game = await openGame(URL, WIDTH, HEIGHT);
await game.run(`(() => {
  const style = document.createElement('style');
  style.textContent = 'body *:not(canvas) { visibility: hidden !important; } canvas#scene { visibility: visible !important; }';
  document.head.appendChild(style);
  return true;
})()`);
for (const map of SKIRMISH_MAP_IDS) {
  const view = VIEWS[map] ?? FALLBACK_VIEW;
  await game.run(`(() => { window.tumblehorde.showMap(${JSON.stringify(map)}, ${JSON.stringify(view.focus)}, ${view.yaw}, ${view.pitch}, ${view.distance}); return true; })()`);
  await sleep(SETTLE_MS);
  const shot = await game.send('Page.captureScreenshot', { format: 'jpeg', quality: QUALITY, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: SCALE } });
  writeFileSync(join(outDir, `${map}.jpg`), Buffer.from(shot.result?.data ?? '', 'base64'));
  console.log(`${map}.jpg`);
}
// Chrome may still hold its profile folder on Windows; the pictures are written either way.
try {
  game.close();
} catch (error) {
  console.warn('Could not remove the browser profile:', error);
}
