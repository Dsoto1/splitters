import type { MapDocument } from '../map/schema.ts';
import { newIssues } from '../map/slot.ts';
import { mapAsPlayed, type ValidationIssue } from '../map/validate.ts';
import { validateMapPlay } from './padFlight.ts';

/**
 * What only the navmesh knows of a new version for an official map's place (map/slot.ts, whose slotCheck has the
 * rest): bots' map as CI asks it of our own maps (validateMapPlay `official`, test/allMapsCheck.ts): starts cut off,
 * inside something solid or off the walkable ground, traps, objectives a side can't get to; and the jump pads flown.
 * Only what the new version brings. Both maps as made; needs initPhysics() and initNavigation(), and takes seconds.
 */
export function slotNavCheck(official: MapDocument, map: MapDocument): ValidationIssue[] {
  const found = (doc: MapDocument): ValidationIssue[] =>
    // Under the slot's ID: what is left as it is on a map of ours goes by it (nav/auditKnown.ts).
    validateMapPlay(mapAsPlayed({ ...doc, metadata: { ...doc.metadata, id: official.metadata.id } }), true).issues.map((i) => (i.code === 'nav.spawn_off_mesh' ? { ...i, severity: 'error' as const } : i));
  const now = found(map);
  // (Nothing to tell: the official map needn't be looked at.)
  return now.length ? newIssues(found(official), now) : [];
}
