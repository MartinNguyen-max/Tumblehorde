/**
 * Names a recorded line after who says it, how and what, so a clip goes out of date by itself
 * when the line is rewritten. Shared by the game and `tools/voice-lines.ts`, which records the clips.
 */

/** The speaker of a narrated line. */
export const NARRATOR = 'narrator';

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const HEX = 16;
const KEY_LENGTH = 8;

/** FNV-1a: tiny, stable across Node and the browser, and plenty for a few hundred lines. */
function fnv1a(text: string): number {
  let hash = FNV_OFFSET;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

export function voiceKey(speaker: string, mood: string, text: string): string {
  return fnv1a(`${speaker}\n${mood}\n${text}`).toString(HEX).padStart(KEY_LENGTH, '0');
}
