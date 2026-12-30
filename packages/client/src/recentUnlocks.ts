import type { Unlock } from '@tiletrigger/shared';

/**
 * Which characters a match unlocked, and when (Characters, "Recently unlocked"; owner, 2026-12-30). Written down as it happens (main.ts, a match's end) in
 * this browser, for the account that played or the guest. What was unlocked before, or on another device, has no known time: it is not listed, never guessed.
 */
const KEY = 'tiletrigger.recentUnlocks';
const GUEST = 'guest';
/** The last so many are kept for each. */
const MOST = 24;
export interface RecentUnlock {
  id: string;
  at: number;
}

function all(): Record<string, RecentUnlock[]> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).map(([who, list]) => [who, Array.isArray(list) ? list.filter((x): x is RecentUnlock => typeof x?.id === 'string' && Number.isFinite(x.at)) : []]));
  } catch {
    return {};
  }
}

/** Newest first. `owner`: the account; null: a guest. */
export const recentUnlocks = (owner: string | null): string[] => (all()[owner ?? GUEST] ?? []).sort((a, b) => b.at - a.at).map((x) => x.id);

export function keepRecentUnlocks(got: readonly Unlock[], owner: string | null, at = Date.now()): void {
  const ids = got.filter((u) => u.kind === 'character').map((u) => u.id);
  if (!ids.length) return;
  const kept = all();
  const who = owner ?? GUEST;
  kept[who] = [...ids.map((id) => ({ id, at })), ...(kept[who] ?? []).filter((x) => !ids.includes(x.id))].slice(0, MOST);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Storage unavailable: nothing to list then.
  }
}
