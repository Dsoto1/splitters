import { isCampus } from './groundGrass.ts';
import type { MapDocument } from '@tiletrigger/shared';

/**
 * STJ-LOOKS (owner, 2026-12-31): trials of St. Jasper's look, all off, each alone or together: `?looks=materials,shade`.
 * - `materials`: dark joints from the pictures its walls and floors have (surfaceLook.ts). Not on Low.
 * - `shade`: corners and wall feet darker, worked out at the load (bakedShade.ts). On Medium: High darkens corners itself, and Low got slower.
 */
export type Look = 'materials' | 'shade';

/** The trials a page's address asks for. */
export function looksAsked(search: string): Set<string> {
  return new Set((new URLSearchParams(search).get('looks') ?? '').split(',').map((s) => s.trim()).filter(Boolean));
}

/** Whether this map is drawn with a trial: on the campus alone, and only if the page asks. */
export function lookOn(look: Look, doc: Pick<MapDocument, 'metadata'>, search = (globalThis as { location?: { search: string } }).location?.search ?? ''): boolean {
  return isCampus(doc.metadata) && looksAsked(search).has(look);
}
