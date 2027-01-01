import { PAINTED, pictureAfter, pictureSource, shippedCardPicture, type MapSource } from '../mapThumbs.ts';

/**
 * The picture a screen stands on: one at a time, the map picked's, over the whole page (Match Setup). It is fetched once the
 * page is up and decoded before it is shown, so neither the setup nor a press waits for it; until then the map's small card
 * picture, which the list has already, stands there. A picture that comes after another map was picked is dropped. The last
 * few stay decoded, for going back and forth; all of them go with the screen.
 */

/** How many decoded pictures are kept, the one shown among them. */
export const KEPT = 3;

/** A map's illustration, wide or cut for a phone held upright; else its picture. */
export const backdropSource = (map: MapSource, shipped: boolean, narrow: boolean): string | null => {
  const { id, thumbnail } = map.metadata;
  // (A maker's own picture goes before ours, as everywhere.)
  if (shipped && !thumbnail && PAINTED.has(id)) return `${import.meta.env.BASE_URL}maps/backdrops/${id}${narrow ? '-phone' : ''}.webp`;
  return pictureSource(map, shipped);
};

export interface Backdrop {
  /** Show this map's; `none`: it has no picture (its plan can stand there instead). */
  show(map: MapSource, shipped: boolean, none: () => void): void;
}

export function backdrop(box: HTMLElement, narrow: () => boolean, gone: AbortSignal): Backdrop {
  const kept = new Map<string, HTMLImageElement>();
  let now = '';
  let small = '';
  const put = (img: HTMLImageElement) => {
    box.querySelector('.d-shot')?.remove();
    box.prepend(img);
  };
  const drop = (src: string) => {
    const img = kept.get(src);
    kept.delete(src);
    // (Without its address the browser need not keep it decoded.)
    img?.removeAttribute('src');
    img?.remove();
  };
  gone.addEventListener('abort', () => {
    now = '';
    for (const src of [...kept.keys()]) drop(src);
  });
  const load = (src: string, had: HTMLImageElement | undefined, none: () => void) => {
    const img = had ?? document.createElement('img');
    img.className = 'd-shot';
    img.alt = '';
    img.decoding = 'async';
    const come = (ok: boolean) => {
      if (gone.aborted || now !== src) return drop(src);
      if (ok) return put(img);
      drop(src);
      // (An illustration that doesn't come: the map's automatic picture, then what stands for none.)
      const next = pictureAfter(src);
      if (!next) return none();
      load((now = next), undefined, none);
    };
    kept.set(src, img);
    while (kept.size > KEPT) drop(kept.keys().next().value!);
    img.src = src;
    void img.decode().then(() => come(true), () => come(false));
  };
  let asked = '';
  return {
    show(map, shipped, none) {
      const src = backdropSource(map, shipped, narrow());
      if (src === asked && src) return;
      now = asked = src ?? '';
      const card = src && shipped && !map.metadata.thumbnail ? `url("${shippedCardPicture(map.metadata.id)}")` : '';
      if (card !== small) box.style.backgroundImage = small = card;
      const had = src ? kept.get(src) : undefined;
      if (had?.complete && had.naturalWidth) {
        kept.delete(src!);
        kept.set(src!, had);
        return put(had);
      }
      box.querySelector('.d-shot')?.remove();
      if (!src) return none();
      load(src, had, none);
    },
  };
}
