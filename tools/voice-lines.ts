// Records the spoken lines of cutscenes with ElevenLabs, one mp3 per line, for the game to play.
// Usage: node tools/voice-lines.ts <scene-id>... [--generate] [--budget=500] [--redo=<speaker>]
// Without --generate it only lists the lines and what they would cost, and spends nothing.
// Lines that already have a clip are never recorded again. Needs ELEVENLABS_API_KEY in .env.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NARRATOR, voiceKey } from '../client/src/audio/voiceKey.ts';
import { ARENA_FIGHTS } from '../shared/src/campaign/economy.ts';
import { LEGIONARY_NAMES } from '../shared/src/campaign/roster.ts';

const SCENES_DIR = resolve('client/src/cinematic/scenes');
const CLIPS_DIR = resolve('client/public/voices');
const MANIFEST = resolve('client/src/audio/voiceClips.ts');
const API = 'https://api.elevenlabs.io/v1/text-to-speech';
const MODEL = 'eleven_v4';
const FORMAT = 'mp3_44100_128';
/** Bits per second of FORMAT, to tell a clip's length from its size. */
const BITRATE = 128_000;
const DEFAULT_BUDGET = 500;

/** ElevenLabs voice per speaker; a speaker's trailing number is dropped ("Bandit 2" is "Bandit"). */
const CAST: Readonly<Record<string, string>> = {
  [NARRATOR]: 'nPczCjzI2devNBz1zQrb', // Brian: deep, resonant, comforting
  Cassian: 'SOYHLrjzK2X1ezoPC6cr', // Harry: fierce warrior
  Anselm: 'pqHfZKP75CvOlQylNhV4', // Bill: wise, mature
  Hrolf: 'pNInz6obpgDQGcFmaJgB', // Adam: dominant, firm
  Bandit: 'N2lVS1w4EtoT3dr4eOWO', // Callum: husky trickster
  Varro: 'JBFqnCBsd6RMkjVDRZzb', // George: warm, mature; the blacksmith who becomes a father
  Felix: 'iP95p4xoKVk53GoZ742B', // Chris: charming, down-to-earth; the brother who talks
  Rufus: 'IKne3meq5aSn9XLyUdCD', // Charlie: deep, energetic; the brother who laughs
  Galba: 'onwK4e9ZLuTAKqWW03F9', // Daniel: steady, formal; the commander
  'Emperor Severus': 'cjVigY5qzO86Huf0OWal', // Eric: smooth, classy
  Livia: 'pFZP5JQG7iQjIQuC4Bku', // Lily: velvety; she narrates the end too
  Eirik: 'bIHbv24MWmeRgasZH58o', // Will: young
  Jorgai: 'N2lVS1w4EtoT3dr4eOWO', // Callum: husky, menacing
  Sigurd: 'TX3LPaxmHKxFdv7VOQHJ', // Liam: young, energetic; Hrolf's man
  // Adam: dominant, firm; the son nobody wanted. Hrolf's voice too, but Hrolf is dead by then.
  Marcus: 'pNInz6obpgDQGcFmaJgB',
  Lucius: 'bIHbv24MWmeRgasZH58o', // Will: the little brother who has to be emperor
  // Bill: the only old voice (Anselm's too, but he is long dead by then), slowed down a little.
  'The Wizard': 'pqHfZKP75CvOlQylNhV4',
  'Senator 0': 'cjVigY5qzO86Huf0OWal', // Eric
  'Senator 3': 'pqHfZKP75CvOlQylNhV4', // Bill
  Townswoman: 'XrExE9yKIg1WjnnlVkGX', // Matilda
  Toghan: 'N2lVS1w4EtoT3dr4eOWO', // Callum: the Mongol chief after Jorgai
  Stranger: 'cjVigY5qzO86Huf0OWal', // Eric: smooth; the Greek spy
  'The Strategos': 'onwK4e9ZLuTAKqWW03F9', // Daniel: formal; Galba is not in these scenes
  // Harry: Cassian's voice, free in the last book; the young prisoner who is shaking.
  'Greek soldier': 'SOYHLrjzK2X1ezoPC6cr',
  'A woman': 'Xb7hH8MSUJpSbSDYk0k2', // Alice
  Greek: 'CwhRBWXzGAHq8TQ4Fs17', // Roger
  // Soldiers with a line or two share one plain voice.
  Guard: 'CwhRBWXzGAHq8TQ4Fs17', // Roger: laid-back, resonant
  Scout: 'CwhRBWXzGAHq8TQ4Fs17',
  Sentry: 'CwhRBWXzGAHq8TQ4Fs17',
  Messenger: 'CwhRBWXzGAHq8TQ4Fs17',
  'Gate captain': 'CwhRBWXzGAHq8TQ4Fs17',
  Legionary: 'CwhRBWXzGAHq8TQ4Fs17',
  Bjorn: 'CwhRBWXzGAHq8TQ4Fs17',
};

/** Livia tells the story from Cassian's death on. */
const LIVIA_NARRATES = { [NARRATOR]: 'pFZP5JQG7iQjIQuC4Bku' };
/** Felix tells the last road: he marched it, and the statue "laughing, with a cup" is his brother's. */
const FELIX_NARRATES = { [NARRATOR]: 'iP95p4xoKVk53GoZ742B' };

/** Voices for one scene only, where a name means someone else (Varro's son Lucius, not Cassian's). */
const SCENE_CAST: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'varro-memory': { Lucius: 'TX3LPaxmHKxFdv7VOQHJ' }, // Liam: young, nineteen
  // The brothers as small boys: the youngest-sounding voices there are.
  'two-boys': {
    Marcus: 'cgSgspJ2msm6clMCkdW9', // Jessica: bright, cute
    Lucius: 'FGY2WhTYpPnrIDTdsKH5', // Laura: quirky
    Boy: 'EXAVITQu4vr4xnSDxMaL', // Sarah: young
  },
  'cassian-falls': LIVIA_NARRATES,
  heaven: LIVIA_NARRATES,
  mourning: LIVIA_NARRATES,
  'the-crowning': LIVIA_NARRATES,
  'marcus-path': LIVIA_NARRATES,
  'lucius-path': LIVIA_NARRATES,
  'brothers-end': LIVIA_NARRATES,
  spring: LIVIA_NARRATES,
  'the-spy': FELIX_NARRATES,
  'fort-siege': FELIX_NARRATES,
  'fort-prisoner': FELIX_NARRATES,
  'into-greece': FELIX_NARRATES,
  'the-sewers': FELIX_NARRATES,
  'greek-feast-surround': FELIX_NARRATES,
  'wizard-returns': FELIX_NARRATES,
  'the-flight': FELIX_NARRATES,
  'ship-council': FELIX_NARRATES,
  'wizard-falls': FELIX_NARRATES,
  homecoming: FELIX_NARRATES,
};

/** What a name in a scene can stand for while the game runs, so every version is recorded. */
const VARIANTS: Readonly<Record<string, readonly string[]>> = {
  meName: ['Marcus', 'Lucius'],
  eastName: ['Lucius', 'Toghan'],
  reward: [...new Set(ARENA_FIGHTS.map((fight) => String(fight.reward)))],
  name: LEGIONARY_NAMES,
};

/** Voice settings for one speaker, where the plain voice does not fit them. */
const SETTINGS: Readonly<Record<string, { speed: number }>> = {
  'The Wizard': { speed: 0.88 },
};

/** Eleven v4 audio tags for moods the words alone do not carry. */
const MOOD_TAG: Readonly<Record<string, string>> = {
  crying: '[crying]',
  shout: '[shouting]',
};

interface Line {
  scene: string;
  speaker: string;
  mood: string;
  text: string;
}

const STRING = String.raw`'((?:[^'\\]|\\.)*)'`;

function unescape(text: string): string {
  return text.replace(/\\(.)/g, '$1');
}

function field(source: string, name: string): string | null {
  const match = new RegExp(`${name}:\\s*${STRING}`).exec(source);
  return match?.[1] === undefined ? null : unescape(match[1]);
}

/** Every quoted string in a bit of source, unescaped. */
function strings(source: string): string[] {
  return [...source.matchAll(new RegExp(STRING, 'g'))].map((m) => unescape(m[1] ?? ''));
}

/** Who can say a line: a name, a variable the scene sets from the story, or a choice between names. */
function speakersOf(expression: string): string[] {
  const choice = expression.indexOf('?');
  if (choice >= 0) return strings(expression.slice(choice));
  const quoted = strings(expression);
  return quoted.length > 0 ? quoted : [...(VARIANTS[expression.trim()] ?? [])];
}

/** Every version of a line's text, with each `${name}` filled in by every value it can take. */
function textsOf(expression: string): string[] {
  const template = /^`(.*)`$/s.exec(expression.trim());
  if (!template) return strings(expression).slice(0, 1);
  let texts = [template[1] ?? ''];
  for (const slot of (template[1] ?? '').matchAll(/\$\{(\w+)\}/g)) {
    const values = VARIANTS[slot[1] ?? ''] ?? [];
    texts = texts.flatMap((text) => values.map((value) => text.replace(slot[0], value)));
  }
  return texts;
}

/** The source of one `say:` up to the beat's next field, which may hold a choice between two lines. */
function sayAt(chunk: string, start: number): string {
  const rest = chunk.slice(start);
  const end = /\n\s*(?:[a-z]\w*:|\}|\])/.exec(rest);
  return end ? rest.slice(0, end.index) : rest;
}

function linesOfSay(scene: string, say: string): Line[] {
  const lines: Line[] = [];
  for (const object of say.matchAll(/\{((?:[^{}]|\$\{\w+\})*)\}/g)) {
    const body = object[1] ?? '';
    const who = /who:\s*([^,]+),/.exec(body)?.[1] ?? '';
    const text = /text:\s*('(?:[^'\\]|\\.)*'|`[^`]*`)/.exec(body)?.[1] ?? '';
    const mood = field(body, 'mood') ?? 'neutral';
    for (const speaker of speakersOf(who)) for (const t of textsOf(text)) lines.push({ scene, speaker, mood, text: t });
  }
  return lines;
}

/** Every line of each cutscene in order, in every version the story can make of it. */
function readLines(): Line[] {
  const lines: Line[] = [];
  for (const file of readdirSync(SCENES_DIR).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(join(SCENES_DIR, file), 'utf8');
    for (const chunk of source.split(/export const \w+: Cutscene = \{/).slice(1)) {
      const scene = field(chunk, 'id');
      if (!scene) continue;
      for (const match of chunk.matchAll(/say:|narrate:([^\n]*)/g)) {
        if (match[1] !== undefined) {
          for (const text of strings(match[1])) lines.push({ scene, speaker: NARRATOR, mood: 'neutral', text });
        } else {
          lines.push(...linesOfSay(scene, sayAt(chunk, match.index + match[0].length)));
        }
      }
    }
  }
  return lines;
}

/** A trailing space marks a second actor for the same person (Cassian in other clothes). */
function castOf(line: Line): string | undefined {
  const name = line.speaker.trim();
  const role = name.replace(/\s*\d+$/, '');
  const scene = SCENE_CAST[line.scene];
  return scene?.[name] ?? scene?.[role] ?? CAST[name] ?? CAST[role];
}

function spokenText(line: Line): string {
  const tag = MOOD_TAG[line.mood];
  return tag ? `${tag} ${line.text}` : line.text;
}

function keyOf(line: Line): string {
  return voiceKey(line.speaker, line.mood, line.text);
}

function readManifest(): Map<string, number> {
  const clips = new Map<string, number>();
  if (!existsSync(MANIFEST)) return clips;
  for (const m of readFileSync(MANIFEST, 'utf8').matchAll(/'([0-9a-f]{8})': ([\d.]+)/g)) {
    if (m[1] && m[2]) clips.set(m[1], Number(m[2]));
  }
  return clips;
}

function writeManifest(clips: Map<string, number>): void {
  const entries = [...clips].sort(([a], [b]) => a.localeCompare(b)).map(([key, seconds]) => `  '${key}': ${seconds},\n`);
  writeFileSync(MANIFEST, `// Written by tools/voice-lines.ts: every recorded line (by voiceKey) and its length in seconds.\nexport const VOICE_CLIPS: Readonly<Record<string, number>> = {\n${entries.join('')}};\n`);
}

async function record(line: Line, voice: string, apiKey: string): Promise<{ audio: Buffer; cost: string }> {
  const response = await fetch(`${API}/${voice}?output_format=${FORMAT}`, {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: spokenText(line), model_id: MODEL, voice_settings: SETTINGS[line.speaker.trim()] }),
  });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return { audio: Buffer.from(await response.arrayBuffer()), cost: response.headers.get('character-cost') ?? '?' };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const generate = args.includes('--generate');
  const budget = Number(args.find((a) => a.startsWith('--budget='))?.split('=')[1] ?? DEFAULT_BUDGET);
  const scenes = args.filter((a) => !a.startsWith('--'));
  if (scenes.length === 0) throw new Error('Name the scenes to record, e.g. prologue-morning.');

  const clips = readManifest();
  // In the order the scenes were named, so the story's first scenes are recorded first.
  const wanted = readLines()
    .filter((line) => scenes.includes(line.scene))
    .sort((a, b) => scenes.indexOf(a.scene) - scenes.indexOf(b.scene));
  // --redo=<speaker> records that speaker's lines again, after a change of voice.
  const redo = args.find((a) => a.startsWith('--redo='))?.slice('--redo='.length);
  const todo = wanted.filter((line) => !clips.has(keyOf(line)) || line.speaker.trim() === redo);
  const missingCast = [...new Set(todo.filter((l) => !castOf(l)).map((l) => l.speaker))];
  const cost = todo.reduce((sum, line) => sum + spokenText(line).length, 0);

  for (const line of wanted) {
    const state = todo.includes(line) ? (castOf(line) ? 'new ' : 'NO VOICE') : 'done';
    console.log(`${state} ${line.scene.padEnd(18)} ${line.speaker.padEnd(10)} ${spokenText(line)}`);
  }
  console.log(`\n${wanted.length} lines, ${todo.length} to record, about ${cost} characters (budget ${budget}).`);
  if (missingCast.length > 0) throw new Error(`No voice cast for: ${missingCast.join(', ')}`);
  if (!generate) return console.log('Dry run: nothing was spent. Add --generate to record.');
  if (cost > budget) throw new Error(`That is over the budget of ${budget}; raise it with --budget=N.`);

  process.loadEnvFile('.env');
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error('ELEVENLABS_API_KEY is missing from .env.');
  mkdirSync(CLIPS_DIR, { recursive: true });
  for (const line of todo) {
    const voice = castOf(line) ?? '';
    const { audio, cost: spent } = await record(line, voice, apiKey);
    const key = keyOf(line);
    writeFileSync(join(CLIPS_DIR, `${key}.mp3`), audio);
    clips.set(key, Math.round(((audio.length * 8) / BITRATE) * 100) / 100);
    writeManifest(clips);
    console.log(`recorded ${key} (${spent} credits) ${line.speaker}: ${line.text}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
