import type { MapDocument } from '@tiletrigger/shared';
import { mapThumbs, pictureSource, thumbPair } from '../frontend/mapThumbs.ts';

/** What a row's "No picture" box says on hover: where a map's picture comes from (it is the maker's to take). */
const NO_PICTURE_HINT = 'no picture yet. Open the map, then Map card → About → Set thumbnail takes one from the view';

/**
 * A map's picture and plan for a row of MapMaker's Open list. The map is only
 * loaded and its plan drawn once the row scrolls into view (the list holds
 * every template and saved map).
 */
export function libraryThumb(load: () => MapDocument | null | Promise<MapDocument | null>, shipped: boolean): HTMLElement {
  const slot = document.createElement('span');
  slot.className = 'ed-lib-thumb';
  const fill = async () => {
    const map = await Promise.resolve(load()).catch(() => null);
    if (!map) return;
    const t = mapThumbs(map, shipped);
    // (The house walkthrough, 2026-12-12: "No picture" on a map just saved read as something lost.)
    if (!pictureSource(map, shipped)) t.pic.title = `${map.metadata.name}: ${NO_PICTURE_HINT}`;
    slot.replaceChildren(thumbPair(t, 'ed-lib-thumbs'));
    requestAnimationFrame(t.draw);
  };
  if (typeof IntersectionObserver === 'undefined') {
    requestAnimationFrame(() => void fill());
    return slot;
  }
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    void fill();
  });
  seen.observe(slot);
  return slot;
}
