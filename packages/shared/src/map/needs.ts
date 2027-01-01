/**
 * Pieces and styles of your own outside a map (this browser's library, a .setpiece.json file, the clipboard) carry no map
 * format number, so a build older than a field they use dropped it without a word and saved the loss. One that uses such a
 * field is wrapped there: `{ needs: <map format>, … }`. An older build can't read it: it leaves it out of its lists, as it
 * is, and imports nothing of it (docs/design/art/2026-12-29-style-trim/FORMAT.md, section 3). Everything else is stored as
 * it always was, so older builds go on reading it.
 */
import { MAP_FORMAT_VERSION } from './mapKeys.ts';
import type { SetPieceDefinition, SetPieceLookDef } from './schema.ts';

/** The map format the trim of an own style and the wall mark came with (STYLE-TRIM). */
export const STYLE_TRIM_FORMAT = 83;

/** The map format a style of your own needs to be read whole; null: any build that knows styles. */
export const lookNeeds = (look: SetPieceLookDef): number | null => (look.building ? STYLE_TRIM_FORMAT : null);
/** The same for a set piece of your own. */
export const pieceNeeds = (def: SetPieceDefinition): number | null => (def.parts.some((p) => p.kind === 'block' && p.wall) ? STYLE_TRIM_FORMAT : null);

/** What is stored of a piece or a style: itself, or wrapped under `key` with the format it needs. */
export const wrapped = <K extends string, T>(key: K, value: T, needs: number | null): T | ({ needs: number } & Record<K, T>) => (needs === null ? value : ({ needs, [key]: value } as { needs: number } & Record<K, T>));

/** Something stored or read from a file: what is in it (unwrapped), and the format it needs where this build is older (`newer`). */
export function unwrapped(key: string, raw: unknown): { value: unknown; newer: number | null } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !('needs' in raw)) return { value: raw, newer: null };
  const { needs } = raw as { needs: unknown };
  return { value: (raw as Record<string, unknown>)[key], newer: typeof needs === 'number' && needs <= MAP_FORMAT_VERSION ? null : Number(needs) || Infinity };
}
/** Why a piece or style made with a newer build isn't read. */
export const NEWER_BUILD = 'made with a newer version of the game: reload the page to update';
