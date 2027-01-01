import { mapNow } from '@tiletrigger/shared';

/**
 * What this browser keeps about maps, by their id: favourites and recent maps, the setups saved by name, the last one,
 * and Play again with each mode's next map. Once as the page loads, before the menu reads them, an id whose place
 * another map took (shared map/retired.ts MOVED_MAPS) becomes that map's: the same match on the map that is there now,
 * a favourite or recent map once where both were in the list. Only ids change, never the form; nothing is written
 * where there is none to change, and what isn't the menu's own (broken, foreign) stays as it lies. None of it travels
 * with an account.
 */
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const moved = (v: unknown): v is string => typeof v === 'string' && mapNow(v) !== v;

/** `v[key]` renamed in place where it is a moved map's id. */
function moveId(v: unknown, key: string): void {
  if (isRec(v) && moved(v[key])) v[key] = mapNow(v[key]);
}

/** `v[key]`, a list of ids: moved ones renamed, each once (a list without one stays as it is). */
function moveList(v: Rec, key: string): void {
  const list = v[key];
  if (Array.isArray(list) && list.some(moved)) v[key] = [...new Set(list.map((x: unknown) => (moved(x) ? mapNow(x) : x)))];
}

const KEPT: Readonly<Record<string, (v: unknown) => void>> = {
  'tiletrigger.mapBrowse': (v) => {
    if (!isRec(v)) return;
    moveList(v, 'favs');
    moveList(v, 'recent');
  },
  'cs.setups': (v) => {
    if (Array.isArray(v)) for (const s of v as unknown[]) if (isRec(s)) moveId(s.setup, 'map');
  },
  'cs.arcade': (v) => moveId(v, 'map'),
  'tiletrigger.quickPlay': (v) => {
    if (!isRec(v)) return;
    moveId(v, 'last');
    moveId(v.setup, 'map');
    if (isRec(v.next)) for (const mode of Object.keys(v.next)) moveId(v.next, mode);
  },
};

export function moveKeptMaps(from?: Pick<Storage, 'getItem' | 'setItem'>): void {
  for (const [key, move] of Object.entries(KEPT)) {
    try {
      const kept = from ?? localStorage;
      const v = JSON.parse(kept.getItem(key) ?? 'null') as unknown;
      const before = JSON.stringify(v);
      move(v);
      const after = JSON.stringify(v);
      if (after !== before) kept.setItem(key, after);
    } catch {
      // No storage, a full one, or not ours to read: it stays as it is (the menu says where such a setup plays instead).
    }
  }
}
