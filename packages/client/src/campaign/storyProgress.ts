import { emptyProgress, mapLock, mergeProgress, progressShape, readCampaign, recordWin, sameProgress, setUnlockCampaign, settleProgress, type CampaignData, type CampaignEvents, type CampaignProgress } from '@tiletrigger/shared';
import campaignJson from '../../../../content/campaign.json';
import { currentAccount } from '../account.ts';
import { cachedProfile, call, loadProfile, refreshProfile, saveProfile, setCachedCampaign } from '../profile.ts';
import { testMode } from '../testMode.ts';

/**
 * The player's Story progress (docs/CAMPAIGN.md; shared campaign/progress.ts). The device keeps a copy, so Story works
 * signed out and offline; signed in, the hub keeps it on the profile too, and the two merge by union (STORY_CAMPAIGN
 * answer 2). Nothing here knows about matches: main.ts reports a Story win.
 *
 * Each owner's copy is its own (SV10, docs/SAVE_INTEGRITY.md): a guest's in `tiletrigger.campaign`, an account's in
 * `tiletrigger.campaign.<account>`. Before, every account and the guest shared the one key, so one account's Reset
 * Story (its reset time) reached the next account to open Story on that device, and through its profile save, the
 * hub. An account's copy only ever holds that account's reset time (from its hub); only the hub's reset (resetStory)
 * moves it on.
 */
export const CAMPAIGN: CampaignData = readCampaign(campaignJson);
// Its characters are a third of the roster's unlocks (shared net/unlocks.ts, "Story").
setUnlockCampaign(CAMPAIGN);

const KEY = 'tiletrigger.campaign';
const keyOf = (sub: string | null): string => (sub ? `${KEY}.${sub}` : KEY);

/**
 * A copy this page couldn't write (storage full or blocked; SV12), by key, read before storage: a Story win reported
 * stays won while the page is open (signed in, it goes to the hub too). Each later write tries storage again.
 */
const notWritten = new Map<string, CampaignProgress | null>();
/** Whether some Story progress is kept only in this page (storage full or blocked). */
export const storyUnsavedHere = (): boolean => notWritten.size > 0;

function readLocal(sub: string | null): CampaignProgress {
  const k = keyOf(sub);
  if (notWritten.has(k)) return notWritten.get(k) ?? emptyProgress();
  try {
    return progressShape(JSON.parse(localStorage.getItem(k) ?? 'null')) ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

/** Whether it was kept in storage (full or blocked: no, and this page keeps it). */
function writeLocal(sub: string | null, p: CampaignProgress | null): boolean {
  const k = keyOf(sub);
  try {
    if (p) localStorage.setItem(k, JSON.stringify(p));
    else localStorage.removeItem(k);
    notWritten.delete(k);
    return true;
  } catch {
    notWritten.set(k, p);
    return false;
  }
}

const hasAny = (p: CampaignProgress): boolean => p.maps.length + p.sectors.length + p.convergences.length + p.characters.length > 0;

/** Your progress: this device's copy (yours: the guest's, or your account's), with your account's when signed in (and its profile is loaded), settled. */
export function myStoryProgress(): CampaignProgress {
  const who = currentAccount();
  const account = who ? cachedProfile()?.campaign : undefined;
  const local = readLocal(who?.sub ?? null);
  return settleProgress(account ? mergeProgress(local, account) : local, CAMPAIGN).progress;
}

/**
 * The guest's copy on this device onto the account signing in, once (it moves: the next account to sign in here
 * doesn't get it too), as the guest's career does: its wins only, under the account's own reset time, so it never
 * resets the account. A copy from before this account's last reset (`resetAt` older than the account's: an older
 * device's, or a guest copy written before the account reset) isn't taken and stays the guest's, so old wins can't
 * come back. The guest copy is the one key from before accounts had their own, so this also brings an account's own
 * offline wins kept there into its copy.
 */
function adoptGuestCopy(sub: string, account: CampaignProgress): void {
  const guest = readLocal(null);
  if (!hasAny(guest) || (guest.resetAt ?? 0) < (account.resetAt ?? 0)) return;
  const lists: CampaignProgress = { maps: guest.maps, sectors: guest.sectors, convergences: guest.convergences, characters: guest.characters, ...(account.resetAt ? { resetAt: account.resetAt } : {}) };
  const merged = settleProgress(mergeProgress(readLocal(sub), lists), CAMPAIGN).progress;
  if (writeLocal(sub, merged)) writeLocal(null, null);
}

/**
 * Who sends an account's Story wins: careerStats.ts, with the matches and their retries (SV14; it names itself here, as
 * it already reads this file). Alone (no career on the page), one try.
 */
let sender: (sub: string) => Promise<void> = (sub) => sendStory(sub).then(() => undefined, () => undefined);
export const setStorySender = (send: (sub: string) => Promise<void>): void => void (sender = send);

/**
 * This device's copy of `sub`'s Story onto the account when it holds something the account lacks (what counts as
 * waiting: there is no list of its own, as wins join by union and going twice changes nothing). True: it was sent.
 * Throws when the account can't be reached or refuses. The hub's answer is what this device then keeps, so a Story
 * reset elsewhere meanwhile ends the old copy here too.
 */
export async function sendStory(sub: string): Promise<boolean> {
  if (!hasAny(readLocal(sub))) return false;
  const profile = await loadProfile();
  if (currentAccount()?.sub !== sub) return false;
  if (!profile) throw new Error('the account is out of reach');
  const merged = settleProgress(mergeProgress(readLocal(sub), profile.campaign), CAMPAIGN).progress;
  if (sameProgress(merged, profile.campaign)) return false;
  const { campaign } = await saveProfile({ campaign: merged });
  writeLocal(sub, settleProgress(mergeProgress(readLocal(sub), campaign), CAMPAIGN).progress);
  return true;
}

/** Signed in: this device and the account brought in step (each gets what the other has). Best effort. */
export async function syncStoryProgress(): Promise<void> {
  const who = currentAccount();
  if (!who) return;
  const profile = await loadProfile();
  if (!profile || currentAccount()?.sub !== who.sub) return;
  adoptGuestCopy(who.sub, profile.campaign);
  const merged = settleProgress(mergeProgress(readLocal(who.sub), profile.campaign), CAMPAIGN).progress;
  writeLocal(who.sub, merged);
  if (!sameProgress(merged, profile.campaign)) await sender(who.sub);
}

/**
 * Reset Story (owner, 2026-12-13: apart from Start fresh, which keeps it): no stages won, no sectors repaired or
 * convergences found, and the characters Story unlocked lock again unless earned another way. The career stays. A
 * guest's is this device's. Signed in, the hub resets the account's first (POST /api/v1/profile/campaign/reset; its
 * reset time keeps other devices' old copies from merging back), then this device's copy; a hub that can't refuses
 * and nothing changes (the Error says so).
 */
export async function resetStory(): Promise<void> {
  const who = currentAccount();
  if (!who) return void writeLocal(null, emptyProgress());
  // What the hub has before (asked fresh: SV11), so an answer that never comes can be checked against it.
  const before = await refreshProfile();
  if (!before) throw new Error("Your account can't be reached right now. Nothing was changed.");
  let campaign: CampaignProgress;
  try {
    const res = await call('profile/campaign/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    campaign = progressShape(((await res.json()) as { campaign?: unknown }).campaign) ?? emptyProgress();
  } catch (e) {
    // No answer, or a refusal: the hub, asked again (never the copy this page holds), says whether it happened. A reset
    // is never sent again by itself.
    const after = await refreshProfile();
    if (!after) throw new Error("We couldn't tell whether your Story was reset (the connection dropped). Check Story again once you're back online before trying again.");
    if ((after.campaign.resetAt ?? 0) <= (before.campaign.resetAt ?? 0)) {
      const status = (e as { status?: unknown }).status;
      throw new Error(status === 404 ? "Your account's Story can't be reset yet: the game server doesn't offer it. Nothing was changed." : "Your Story wasn't reset (the game server didn't answer). Nothing was changed.");
    }
    campaign = after.campaign;
  }
  setCachedCampaign(campaign);
  writeLocal(who.sub, campaign);
}

/**
 * The completion event: you won a Story match on `map` of sector (or convergence) `owner`. Saved on this device at
 * once and sent to your account when signed in (now, or once it can be reached); a stage already won changes nothing.
 */
export function recordStoryWin(owner: string, map: string): CampaignEvents {
  const { progress, events } = recordWin(myStoryProgress(), CAMPAIGN, owner, map);
  if (!events.completed.length) return events;
  const who = currentAccount();
  writeLocal(who?.sub ?? null, progress);
  if (who) void sender(who.sub);
  return events;
}

/**
 * Map locks are on (owner, 2026-11-25: real progression). Browser tests (`?test=1`, automated browsers) and bots
 * play every map unless a test asks for the locks (`&maplocks=1`).
 */
export function mapLocksActive(): boolean {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('maplocks') === '1') return true;
  return !testMode() && !(typeof navigator !== 'undefined' && navigator.webdriver);
}

/**
 * Why you can't host this map yet (a sector's 2nd or 3rd map not won in Story), or null. `name` gives a map's name.
 * Joining a match someone else hosts on it is never refused.
 */
export function hostLockReason(map: string, name: (key: string) => string): string | null {
  if (!mapLocksActive()) return null;
  const lock = mapLock(CAMPAIGN, myStoryProgress(), map);
  if (!lock) return null;
  return lock.previousWon ? `Win ${name(map)} in Story to unlock it (${lock.sector.name}).` : `Win ${name(lock.previous)} in Story to unlock ${name(map)} (${lock.sector.name}).`;
}
