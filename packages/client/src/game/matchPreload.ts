import { getItem, getWeapon, heldModel, setPickupPool, setSpawnWeapons, weaponSetInPlay, type MapDocument, type MatchRules } from '@tiletrigger/shared';
import { versioned } from '../assetUrl.ts';
import { MODEL_BASE } from '../content/models.ts';
import { currentCap, heldQuality } from './deviceBudget.ts';
import { loadGraphicsQuality } from './graphicsSettings.ts';

/**
 * The pickups whose thing the match deals: the map's weapon set, a random category or the host's mix-up put something
 * of their own there. What the map placed isn't in the match, and only the host says what is (the snapshots' `pw`).
 */
export function dealtPickups(map: Pick<MapDocument, 'entities' | 'weaponSet'>, rules: MatchRules): Set<string> {
  const set = weaponSetInPlay(rules, map);
  return new Set(map.entities.flatMap((e) => (e.kind === 'pickup' && setPickupPool(set, e, !!rules.mixPickups) ? [e.id] : [])));
}

/**
 * One-tap Play's preload of a match's files (main.ts prefetchPlay; docs/LOADING.md, "One-tap Play"): while the menu
 * sits idle, the weapon models the match starts with and its map's weapon pickups hold, and the sharper copies of the
 * starting guns for your own hands, fetched at low priority into the browser's cache, so the loading screen finds them
 * there. Nothing is parsed or built here; a file that fails is simply fetched again by the match.
 */
export function matchModelPaths(map: MapDocument, rules: MatchRules, quality = heldQuality(loadGraphicsQuality(), currentCap())): string[] {
  const out = new Set<string>();
  const add = (id: string, held: boolean) => {
    try {
      const def = getWeapon(id);
      out.add(def.view.model);
      const sharp = held ? heldModel(def, quality) : null;
      if (sharp) out.add(sharp);
    } catch {
      // (A weapon gone from the tables: nothing to fetch.)
    }
  };
  const set = weaponSetInPlay(rules, map);
  for (const id of set ? setSpawnWeapons(set, rules) : rules.startingWeapons) add(id, true);
  const dealt = dealtPickups(map, rules);
  for (const e of map.entities) {
    // (One the match deals: the host says what it holds, once there is a match.)
    if (e.kind !== 'pickup' || dealt.has(e.id)) continue;
    const fx = getItem(e.item)?.effect;
    if (fx?.kind === 'weapon') add(fx.weapon, false);
  }
  return [...out].filter((p) => !p.startsWith('procedural/'));
}

/** Fetch the match's model files into the browser's cache, a few at a time, at low priority; resolves with how many came in. */
export async function prefetchMatchModels(map: MapDocument, rules: MatchRules): Promise<number> {
  const paths = matchModelPaths(map, rules);
  let n = 0;
  const one = async (p: string) => {
    try {
      const r = await fetch(versioned(`${MODEL_BASE}${p}`), { priority: 'low' } as RequestInit);
      if (r.ok) {
        await r.arrayBuffer();
        n++;
      }
    } catch {
      // Offline, or gone: the match fetches it itself.
    }
  };
  for (let i = 0; i < paths.length; i += 3) await Promise.all(paths.slice(i, i + 3).map(one));
  return n;
}
