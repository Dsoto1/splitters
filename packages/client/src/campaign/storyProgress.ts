import { emptyProgress, mapLock, mergeProgress, progressShape, readCampaign, recordWin, sameProgress, setUnlockCampaign, settleProgress, type CampaignData, type CampaignEvents, type CampaignProgress } from '@tiletrigger/shared';
import campaignJson from '../../../../content/campaign.json';
import { currentAccount } from '../account.ts';
import { cachedProfile, call, loadProfile, saveProfile, setCachedCampaign } from '../profile.ts';
import { testMode } from '../testMode.ts';

/**
 * The player's Story progress (docs/CAMPAIGN.md; shared campaign/progress.ts). The device keeps a copy
 * (`tiletrigger.campaign`), so Story works signed out and offline; signed in, the hub keeps it on the profile too, and
 * the two merge by union (STORY_CAMPAIGN answer 2). Nothing here knows about matches: main.ts reports a Story win.
 */
export const CAMPAIGN: CampaignData = readCampaign(campaignJson);
// Its characters are a third of the roster's unlocks (shared net/unlocks.ts, "Story").
setUnlockCampaign(CAMPAIGN);

const KEY = 'tiletrigger.campaign';

function readLocal(): CampaignProgress {
  try {
    return progressShape(JSON.parse(localStorage.getItem(KEY) ?? 'null')) ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

function writeLocal(p: CampaignProgress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage blocked: this page only.
  }
}

/** Your progress: this device's, with your account's when signed in (and its profile is loaded), settled. */
export function myStoryProgress(): CampaignProgress {
  const account = currentAccount() ? cachedProfile()?.campaign : undefined;
  return settleProgress(account ? mergeProgress(readLocal(), account) : readLocal(), CAMPAIGN).progress;
}

/** Signed in: this device and the account brought in step (each gets what the other has). Best effort. */
export async function syncStoryProgress(): Promise<void> {
  if (!currentAccount()) return;
  const profile = await loadProfile();
  if (!profile) return;
  const merged = settleProgress(mergeProgress(readLocal(), profile.campaign), CAMPAIGN).progress;
  writeLocal(merged);
  if (!sameProgress(merged, profile.campaign)) await saveProfile({ campaign: merged }).catch(() => undefined);
}

/**
 * Reset Story (owner, 2026-12-13: apart from Start fresh, which keeps it): no stages won, no sectors repaired or
 * convergences found, and the characters Story unlocked lock again unless earned another way. The career stays. A
 * guest's is this device's. Signed in, the hub resets the account's first (POST /api/v1/profile/campaign/reset; its
 * reset time keeps other devices' old copies from merging back), then this device's copy; a hub that can't refuses
 * and nothing changes (the Error says so).
 */
export async function resetStory(): Promise<void> {
  if (!currentAccount()) return writeLocal(emptyProgress());
  let campaign: CampaignProgress;
  try {
    const res = await call('profile/campaign/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    campaign = progressShape(((await res.json()) as { campaign?: unknown }).campaign) ?? emptyProgress();
  } catch {
    throw new Error("Your account's Story can't be reset yet: the game server doesn't offer it. Nothing was changed.");
  }
  setCachedCampaign(campaign);
  writeLocal(campaign);
}

/**
 * The completion event: you won a Story match on `map` of sector (or convergence) `owner`. Saved on this device at
 * once and sent to your account when signed in; a stage already won changes nothing.
 */
export function recordStoryWin(owner: string, map: string): CampaignEvents {
  const { progress, events } = recordWin(myStoryProgress(), CAMPAIGN, owner, map);
  if (!events.completed.length) return events;
  writeLocal(progress);
  if (currentAccount()) void saveProfile({ campaign: progress }).catch(() => undefined);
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
