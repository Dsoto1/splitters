import { emptyProgress, guestsShape, progressShape, type ProfileGuest, type CampaignProgress, keysShape, readVouched, opticShape, cleanEmblemCode, emptyCareer, isRegion, isTitleId, readCareer, readPublicCard, regionForTimeZone, type Profile, type PublicCard, type Region, type VouchReport } from '@tiletrigger/shared';
import { accessToken, currentAccount } from './account.ts';
import { hubApi } from './publishedMaps.ts';

/**
 * Your profile (shared/net/profile.ts): signed in, a username (your name in
 * every match, shown as a verified account) and a region, kept on the hub
 * (packages/server/src/profiles.ts). Signed out, the region alone, kept in
 * this browser. The name and email of your Google account are never shown.
 */
const REGION_KEY = 'tiletrigger.region';
let cache: { sub: string; profile: Profile } | null = null;
/** The small settings chosen on this page that the account hasn't confirmed (savePref). */
let unsaved: { sub: string; prefs: Record<string, string> } | null = null;

/** Hold a profile the hub sent, the choices it hasn't confirmed laid over it: an older answer never puts one back. */
function hold(sub: string, profile: Profile): Profile {
  cache = { sub, profile: unsaved?.sub === sub ? { ...profile, prefs: { ...profile.prefs, ...unsaved.prefs } } : profile };
  return cache.profile;
}

/** A profile as the hub sent it, filled in (an older hub sends no favourite class or career). */
function readProfile(v: unknown): Profile {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Partial<Record<keyof Profile, unknown>>;
  return {
    username: typeof o.username === 'string' ? o.username : null,
    region: isRegion(o.region) ? o.region : null,
    favClass: typeof o.favClass === 'string' ? o.favClass : null,
    career: readCareer(o.career) ?? emptyCareer(),
    emblem: cleanEmblemCode(o.emblem),
    title: isTitleId(o.title) ? o.title : null,
    vouched: readVouched(o.vouched),
    optics: opticShape(o.optics, true) ?? {},
    keys: keysShape(o.keys) ?? {},
    // (Checked by the hub; each reader checks its own value: captionPrefs.ts parseCaptionMode.)
    prefs: (o.prefs ?? {}) as Record<string, string>,
    campaign: progressShape(o.campaign) ?? emptyProgress(),
    // (An older hub sends none: undefined, and this browser keeps its own.)
    ...(o.guests !== undefined ? { guests: guestsShape(o.guests) ?? [] } : {}),
    ...(typeof o.careerResetAt === 'number' && o.careerResetAt > 0 ? { careerResetAt: Math.floor(o.careerResetAt) } : {}),
  };
}

/** The signed-in profile with a new career (careerStats.ts, after the hub added a match). */
export function setCachedCareer(career: Profile['career']): void {
  if (cache && cache.sub === currentAccount()?.sub) cache = { sub: cache.sub, profile: { ...cache.profile, career } };
}

/** The signed-in profile with new Story progress (campaign/storyProgress.ts, after the hub reset it). */
export function setCachedCampaign(campaign: CampaignProgress): void {
  if (cache && cache.sub === currentAccount()?.sub) cache = { sub: cache.sub, profile: { ...cache.profile, campaign } };
}

export async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const url = hubApi(path);
  const token = accessToken();
  if (!url) throw new Error('no hub: profiles need the game server');
  if (!token) throw new Error('sign in first');
  const res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw Object.assign(new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `the server answered ${res.status}`), { status: res.status });
  return res;
}

/** The signed-in player's profile (asked once per page), or null when signed out or it can't be reached. */
export async function loadProfile(): Promise<Profile | null> {
  const who = currentAccount();
  if (!who) return null;
  if (cache?.sub === who.sub) return cache.profile;
  try {
    const profile = readProfile(await (await call('profile')).json());
    return hold(who.sub, profile);
  } catch {
    return null;
  }
}

/**
 * The signed-in player's profile asked again (another tab changed it: careerStats.ts), or null when it can't be had
 * (then the copy from before stays).
 */
export async function refreshProfile(): Promise<Profile | null> {
  const who = currentAccount();
  if (!who) return null;
  try {
    const profile = readProfile(await (await call('profile')).json());
    return currentAccount()?.sub === who.sub ? hold(who.sub, profile) : profile;
  } catch {
    return null;
  }
}

/** The profile as last loaded (null: signed out, or not loaded yet). */
export function cachedProfile(): Profile | null {
  const who = currentAccount();
  return cache && who && cache.sub === who.sub ? cache.profile : null;
}

/**
 * A host's end-of-match standings for the signed-in friends in its match (Phase 4; shared net/vouch.ts): the hub adds
 * each line to that player's host-counted record. Best effort: an older hub (404), offline, signed out: nothing.
 */
export function sendVouch(report: VouchReport): void {
  if (!report.lines.length || !currentAccount()) return;
  void call('profile/vouch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report), keepalive: true }).catch(() => undefined);
}

export async function saveProfile(patch: { username?: string; region?: Region; favClass?: string | null; emblem?: string | null; title?: string | null; optics?: Record<string, string>; keys?: Record<string, string>; prefs?: Record<string, string>; campaign?: CampaignProgress; guests?: ProfileGuest[] }): Promise<Profile> {
  const who = currentAccount();
  const res = await call('profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  const profile = readProfile(await res.json());
  if (patch.region) saveLocalRegion(patch.region);
  return who ? hold(who.sub, profile) : profile;
}

/**
 * Keep one of the account's small settings (its `prefs`; Options): in the profile this page holds at once, then on the
 * account. A match that starts before the save is answered, or after it failed, has the new choice, not the account's
 * old one (game/prefSync.ts), and the next setting saved carries this one along. The hub takes `prefs` as a whole, so
 * with no profile yet it waits for one; one that can't be had: the choice stays in this browser. Signed out: nothing.
 */
export function savePref(name: string, value: string): void {
  const sub = currentAccount()?.sub;
  if (!sub) return;
  unsaved = { sub, prefs: { ...(unsaved?.sub === sub ? unsaved.prefs : {}), [name]: value } };
  if (cache?.sub === sub) hold(sub, cache.profile);
  void sendPrefs(sub).catch(() => undefined);
}

async function sendPrefs(sub: string): Promise<void> {
  const profile = await loadProfile();
  if (!profile || currentAccount()?.sub !== sub || unsaved?.sub !== sub) return;
  const sent = unsaved.prefs;
  await saveProfile({ prefs: { ...profile.prefs, ...sent } });
  // Confirmed, unless changed again meanwhile.
  if (unsaved?.sub === sub) unsaved = { sub, prefs: Object.fromEntries(Object.entries(unsaved.prefs).filter(([k, v]) => sent[k] !== v)) };
}

/** Whether this account could take `name` ({ ok } or { ok: false, problem }). */
export async function checkUsername(name: string): Promise<{ ok: boolean; problem?: string }> {
  return (await (await call(`profile/check?name=${encodeURIComponent(name)}`)).json()) as { ok: boolean; problem?: string };
}

function saveLocalRegion(r: Region): void {
  try {
    localStorage.setItem(REGION_KEY, r);
  } catch {
    // This page only.
  }
}

/** Your region: your profile's, else the one picked in this browser, else a guess from your time zone. */
export function myRegion(): Region {
  const fromProfile = cachedProfile()?.region;
  if (fromProfile) return fromProfile;
  try {
    const saved = localStorage.getItem(REGION_KEY);
    if (isRegion(saved)) return saved;
  } catch {
    // Storage blocked: guess.
  }
  try {
    return regionForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '');
  } catch {
    return 'na-east';
  }
}

/** Set the region: on your profile when signed in, and in this browser either way. */
export async function setRegion(r: Region): Promise<void> {
  saveLocalRegion(r);
  if (currentAccount()) await saveProfile({ region: r });
}

/** Other players' cards (GET profile/card?u=, no sign-in needed), asked once per name a page; a few minutes at most. */
const cards = new Map<string, { at: number; card: Promise<PublicCard | null> }>();
const CARD_FRESH_MS = 5 * 60_000;

/**
 * A signed-in player's public card from the hub (docs/PLAYER_PROFILES_PLAN.md, Phase 2), or null: no hub, a hub
 * without cards (an older one answers 404), no such player, offline. The scoreboard's card then shows what the match
 * knows of them.
 */
export function loadCard(username: string): Promise<PublicCard | null> {
  const key = username.toLowerCase();
  const had = cards.get(key);
  if (had && performance.now() - had.at < CARD_FRESH_MS) return had.card;
  const url = hubApi(`profile/card?u=${encodeURIComponent(username)}`);
  const card = url
    ? fetch(url, { signal: AbortSignal.timeout(15_000) })
        .then(async (r) => (r.ok ? readPublicCard(await r.json()) : null))
        .catch(() => null)
    : Promise.resolve(null);
  cards.set(key, { at: performance.now(), card });
  // A card that couldn't be had is asked again next time (the hub may be back).
  void card.then((c) => c === null && cards.get(key)?.card === card && cards.delete(key));
  if (cards.size > 200) cards.delete(cards.keys().next().value!);
  return card;
}
