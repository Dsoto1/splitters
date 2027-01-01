import { isCampus } from './groundGrass.ts';
import { perfOn } from './game/perfSwitches.ts';
import type { GraphicsQuality } from './game/graphicsSettings.ts';
import type { MapDocument } from '@tiletrigger/shared';

/**
 * STJ-LOOKS (owner, 2026-12-31): St. Jasper's in a match (`?perfoff=stjlooks`: as before, whatever is on;
 * docs/verify/2027-01-01-stj-materials, docs/verify/2027-01-01-stj-shade). MapMaker shows the map without it.
 */
export interface CampusLooks {
  /** Dark joints from the pictures its walls and floors have (surfaceLook.ts): approved by the owner on 2027-01-01. */
  joints: boolean;
  /** How much darker corners and wall feet are, worked out at the load (bakedShade.ts); 0: not at all. */
  shade: number;
}

/** Whether the baked shade is on by itself. Not decided yet: off, and `?looks=shade` turns it on for a look. */
export const SHADE_ON = false;

/** Whether the page asks for a look that isn't on by itself. */
export const lookAsked = (look: string, search = (globalThis as { location?: { search: string } }).location?.search ?? ''): boolean =>
  (new URLSearchParams(search).get('looks') ?? '').split(',').includes(look);

/**
 * What a match draws of it. Low stays as it is: without the normal layer there are no joints, and with the shade it got 2.5 %
 * slower walking at Pryce's entrance. High has no shade: its ambient occlusion darkens corners already.
 */
export function campusLooks(doc: Pick<MapDocument, 'metadata'>, quality: GraphicsQuality, on = perfOn('stjlooks'), shade = SHADE_ON || lookAsked('shade')): CampusLooks {
  const here = on && isCampus(doc.metadata);
  return { joints: here && quality !== 'low', shade: here && shade && quality === 'medium' ? 0.6 : 0 };
}
