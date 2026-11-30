// Records the spoken lines of cutscenes with ElevenLabs, one mp3 per line, for the game to play.
// Usage: node tools/voice-lines.ts <scene-id>... [--generate] [--budget=500]
// Without --generate it only lists the lines and what they would cost, and spends nothing.
// Lines that already have a clip are never recorded again. Needs ELEVENLABS_API_KEY in .env.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NARRATOR, voiceKey } from '../client/src/audio/voiceKey.ts';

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
  Guard: 'CwhRBWXzGAHq8TQ4Fs17', // Roger: laid-back, resonant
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

/** Every plain-string line of each cutscene, in order; lines built at run time are left out. */
function readLines(): Line[] {
  const lines: Line[] = [];
  for (const file of readdirSync(SCENES_DIR).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(join(SCENES_DIR, file), 'utf8');
    for (const chunk of source.split(/export const \w+: Cutscene = \{/).slice(1)) {
      const scene = field(chunk, 'id');
      if (!scene) continue;
      const beat = new RegExp(String.raw`say:\s*\{([^}]*)\}|narrate:\s*${STRING}`, 'g');
      for (const match of chunk.matchAll(beat)) {
        if (match[2] !== undefined) {
          lines.push({ scene, speaker: NARRATOR, mood: 'neutral', text: unescape(match[2]) });
          continue;
        }
        const say = match[1] ?? '';
        const who = field(say, 'who');
        const text = field(say, 'text');
        if (who && text) lines.push({ scene, speaker: who, mood: field(say, 'mood') ?? 'neutral', text });
      }
    }
  }
  return lines;
}

function castOf(speaker: string): string | undefined {
  return CAST[speaker] ?? CAST[speaker.replace(/\s*\d+$/, '')];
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
    body: JSON.stringify({ text: spokenText(line), model_id: MODEL }),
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
  const wanted = readLines().filter((line) => scenes.includes(line.scene));
  const todo = wanted.filter((line) => !clips.has(keyOf(line)));
  const missingCast = [...new Set(todo.filter((l) => !castOf(l.speaker)).map((l) => l.speaker))];
  const cost = todo.reduce((sum, line) => sum + spokenText(line).length, 0);

  for (const line of wanted) {
    const state = clips.has(keyOf(line)) ? 'done' : castOf(line.speaker) ? 'new ' : 'NO VOICE';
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
    const voice = castOf(line.speaker) ?? '';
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
