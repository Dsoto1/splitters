import { CORE_LOOKS, lookVariants } from '@tiletrigger/shared';
import { SHIPPED_PORTRAITS } from '../portraitIndex.ts';
import type { PortraitRenderer } from '../portraits.ts';
import { el } from '../setupControls.ts';
import { CHARACTER_ART } from './characterArt.generated.ts';
import { ICONS_SECTION } from './historicalSplit.ts';
import { pickList, type PickList, type PickListOptions } from './pickList.ts';
import { shortName } from './shortNames.ts';
import { artUrl } from './stage.ts';

/** Everyone there is to play as: Characters' left column (collection.ts). How such a list goes is pickList.ts; here is whose tiles they are. */
export interface CharacterSection {
  id: string;
  label: string;
  looks: readonly { id: string; name: string }[];
  /** Places kept for characters the story unlocks: an Unknown each. */
  unknown: number;
}

export interface CharacterListOptions extends Pick<PickListOptions, 'lock' | 'kept' | 'press' | 'soon' | 'finding' | 'host' | 'recent'> {
  sections: readonly CharacterSection[];
  portraits: PortraitRenderer;
  /** Whose look you play in: their tile wears the tick. */
  yours: string;
  /** Settled once the painting beside the list is there, or doesn't come. */
  painted(): Promise<unknown>;
}

/** The tile a look stands under: its own, or (a variant) its base's. */
export const tileOf = (look: string): string => lookVariants(CORE_LOOKS, look)[0]?.id ?? look;

const unknown = (): HTMLElement => {
  const u = el('div', { class: 'char-unknown', role: 'img', title: 'Unknown: joins the crew when the story is complete' }, el('b', { textContent: '?' }), el('span', { textContent: 'Unknown' }));
  u.setAttribute('aria-label', 'Unknown crew member, locked');
  return u;
};

export function characterList(o: CharacterListOptions): PickList {
  return pickList({
    ...o,
    id: 'char',
    where: 'char-eras',
    data: 'look',
    favourites: 'tiletrigger.charFavs',
    words: { one: 'character', many: 'characters', all: 'All eras', tile: 'portrait', ticked: 'Chosen', mine: 'yours' },
    sections: o.sections.map((s) => ({ id: s.id, label: s.label, items: s.looks.map((l) => ({ ...l, short: shortName(l.id, l.name) })), ...(s.id === ICONS_SECTION ? { emblem: 'laurel' as const } : {}), more: Array.from({ length: s.unknown }, unknown) })),
    progress: true,
    ticked: tileOf(o.yours),
    tileOf,
    // (A painted one has their own square of the painting; locked, everyone is a dark shape, cut from the portrait.)
    face({ id }, locked) {
      const img = el('img', { alt: '' });
      return { pic: el('i', { class: `c-pic${CHARACTER_ART[id] && !locked ? ' art' : ''}` }, img), img };
    },
    async fill(look, { pic, img }) {
      const art = pic.classList.contains('art') ? CHARACTER_ART[look] : undefined;
      img.src = art ? artUrl(art.tile) : await o.portraits.get(look);
      await img.decode().catch(async (e: unknown) => {
        if (!art) throw e;
        // (The painting's square didn't come: their portrait. Where that doesn't either, the square first again the next time.)
        pic.classList.remove('art');
        img.src = await o.portraits.get(look);
        await img.decode().catch((e: unknown) => {
          pic.classList.add('art');
          throw e;
        });
      });
    },
    late: (look, { pic }) => !SHIPPED_PORTRAITS[look] && !pic.classList.contains('art'),
    first: o.painted,
  });
}
