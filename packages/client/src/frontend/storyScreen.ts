import { cycleStartHours, resolveBackdrop, stageStates, type CampaignData, type CampaignProgress, type MapDocument } from '@tiletrigger/shared';
import type { MapMeta } from '../mapIndex.ts';
import { cardId } from './design/atlasRows.ts';

/**
 * Story's page (docs/CAMPAIGN.md; docs/design/MENU_REDESIGN.md, "Story"): the Rift Atlas, every sector a row of its missions
 * (design/atlas.ts, design/atlasRows.ts). This is the chunk the front end loads for it.
 */
export { atlas, atlasKept } from './design/atlas.ts';

/**
 * Back from a Story match, the button in focus: the start of the next mission of its sector (or convergence; after a loss the
 * same one again); with all of them won, its first card, from where the other rows are a step away. By id; null: no such row.
 */
export function missionFocus(data: CampaignData, progress: CampaignProgress, owner: string): string | null {
  const row = data.sectors.find((s) => s.id === owner) ?? data.convergences.find((c) => c.id === owner && progress.convergences.includes(c.id));
  if (!row) return null;
  const next = stageStates(row, progress).find((m) => m.state === 'next');
  return next ? `story-launch-${next.map}` : cardId(row, 1);
}

/** One of our campaign maps' larger picture (1280 × 720, tools/content/capture-map-shots.mjs), but where its maker gave it a picture of its own. */
export const storyPicture = (m: { metadata: MapMeta }): string | null => (m.metadata.thumbnail ? null : `${import.meta.env.BASE_URL}maps/story/${m.metadata.id}.webp`);

/** The hour a match on one of our maps begins at: its own once it is loaded, till then what the index says (nothing: by day). Null: no day there. */
export function startHour(m: { map?: MapDocument; metadata: MapMeta }): number | null {
  if (m.map) return cycleStartHours(m.map, resolveBackdrop(m.map).sky);
  return m.metadata.hour === undefined ? 12 : m.metadata.hour;
}
