import type { GameMode, UnlockKind } from '@tiletrigger/shared';
import { PaletteAtlas } from '../editor/paletteAtlas.ts';
import { shippedCardPicture, shippedPicture } from '../frontend/mapThumbs.ts';
import { modeIcon } from '../frontend/modeIcons.ts';
import { SHIPPED_PORTRAITS } from '../frontend/portraitIndex.ts';
import { weaponIcon } from '../frontend/weaponIcons.ts';

/**
 * An unlock's picture (owner, 2026-12-13: "always show the character, map, weapon, etc. image thumbnail to go along
 * with the text"), from the pictures the game already has: a character's portrait (Character Select's, shipped in
 * public/portraits/, else drawn live by `portraitOf`), a weapon's side-on icon (the Armory's and the kill feed's), a
 * map's card picture (Match Setup's), a mode's line icon (its Match Setup tile) and a Style Pack's first own tile (or its
 * piece, `packPictureKey`) from MapMaker's palette atlas. Every picture sits in a box of the same size (`.up-pic`), so
 * the cards line up while a picture is still loading; one that can't be had leaves the box with the kind's initial.
 */
export type PortraitOf = (look: string) => Promise<string>;

/** A shipped portrait's URL, or null (a look new since the last capture is drawn live by the session). */
export const shippedPortrait = (look: string): string | null => {
  const file = SHIPPED_PORTRAITS[look];
  return file ? `${import.meta.env.BASE_URL}portraits/${file}` : null;
};

/** Style Packs without a tile of their own: the piece they are pictured by (Neon Megacity's towers were an old asset pack's). */
const PACK_PIECE: Readonly<Record<string, string>> = { neon: 'prop:prop.nc_holo_kiosk' };

/** The palette key of a Style Pack's picture, among those the atlas has. */
export const packPictureKey = (id: string, keys: readonly string[]): string | undefined => keys.find((k) => k.startsWith(`tile:${id}.`)) ?? keys.find((k) => k === PACK_PIECE[id]);

let atlas: PaletteAtlas | null = null;

const img = (cls: string, alt = ''): HTMLImageElement => {
  const i = document.createElement('img');
  i.className = cls;
  i.alt = alt;
  i.decoding = 'async';
  i.draggable = false;
  return i;
};

const asked = new Map<string, HTMLImageElement>();

/**
 * The portraits the squad list shows, asked for before the bodies: everyone's on the side of a player on this screen
 * (`seats`; none without fireteams, where there is no list), 8 kB each. Behind the bodies a painted squad mate's place
 * stood empty for 5 s on 3 Mbit/s (the menu fetches the painted characters' ahead no more: main.ts, prefetchPortraits).
 * The other side's come when they are shown. Each once a page; one that doesn't come is asked for again where it is shown.
 */
export function portraitsFirst(players: readonly { slot: number; look: string; team: string | null }[], seats: readonly number[]): void {
  const sides = new Set(players.filter((p) => p.team !== null && seats.includes(p.slot)).map((p) => p.team));
  for (const { look, team } of players) {
    const src = sides.has(team) && !asked.has(look) ? shippedPortrait(look) : null;
    if (!src) continue;
    const face = img('');
    face.fetchPriority = 'high';
    face.src = src;
    asked.set(look, face);
  }
}

/** The box with the picture of `kind:id` in it (filled now, or as soon as the picture has loaded). */
export function unlockPicture(kind: UnlockKind, id: string, portraitOf?: PortraitOf): HTMLElement {
  const box = document.createElement('span');
  box.className = `up-pic ${kind}`;
  box.setAttribute('aria-hidden', 'true');
  const stand = () => {
    if (!box.firstChild) box.textContent = kind[0]!.toUpperCase();
    box.classList.add('none');
  };
  if (kind === 'character') {
    const face = img('up-img');
    const shipped = shippedPortrait(id);
    if (shipped) face.src = shipped;
    else if (portraitOf) void portraitOf(id).then((src) => (face.src = src), stand);
    else return (stand(), box);
    face.addEventListener('error', () => (face.remove(), stand()), { once: true });
    box.append(face);
  } else if (kind === 'weapon') {
    const icon = weaponIcon(id, 'up-img');
    if (!icon) return (stand(), box);
    icon.addEventListener('error', () => (icon.remove(), stand()), { once: true });
    box.append(icon);
  } else if (kind === 'map') {
    const card = img('up-img');
    card.src = shippedCardPicture(id);
    // No card copy: the map's shot, else the stand-in.
    card.addEventListener('error', () => (card.src.endsWith('.jpg') ? (card.remove(), stand()) : (card.src = shippedPicture(id))));
    box.append(card);
  } else if (kind === 'mode') {
    box.append(modeIcon(id as GameMode));
  } else {
    // A Style Pack: its first own tile (or its piece), as MapMaker's palette draws it.
    atlas ??= new PaletteAtlas();
    const a = atlas;
    void a.manifest.then(async (m) => {
      const key = m && packPictureKey(id, Object.keys(m.items));
      if (!key || !(await a.paint(box, key))) stand();
    });
  }
  return box;
}
