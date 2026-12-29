import { type Profile, addMatch, careerRankPoints, cleanEmblemCode, cleanFinds, emptyCareer, hasTitle, lockOf, openPicks, readCareer, trackedSummary, unlockByKey, type Career, type MatchSummary, type Unlock, type UnlockKind, type UnlockProgress } from '@tiletrigger/shared';
import { testMode } from './testMode.ts';
import { myStoryProgress, sendStory, setStorySender, syncStoryProgress } from './campaign/storyProgress.ts';
import { currentAccount } from './account.ts';
import { myOptics, onOpticsChange, PICKS_SENT, picksRuleChanged, picksToSend, replaceMyOptics, setPicksRule } from './opticPrefs.ts';
import { myKeys, onBindingsChange, replaceMyKeys } from './game/keyBindings.ts';
import { syncGuests } from './couchGuests.ts';
import { cachedProfile, call, loadProfile, refreshProfile, saveProfile, setCachedCareer } from './profile.ts';

/**
 * Career stats and the favourite class (docs/PLAYER_PROFILES_PLAN.md, Phase 1; shared/net/career.ts).
 * - A guest's career lives in this browser (`tiletrigger.career`).
 * - Signed in, it lives on the hub with the profile: each match is sent there (POST /api/v1/profile/match). One the
 *   hub can't take now (offline, busy, an older hub) waits in this browser (`tiletrigger.career.pending.<account>`,
 *   at most PENDING_MAX) and is tried again with backoff (RETRY_MS), at the next sign-in, match or when the browser
 *   comes back online. A full list keeps the matches it has and counts the newer ones it couldn't keep (unsentMatches:
 *   the profile says so); none is dropped quietly (docs/SAVE_INTEGRITY.md, SV01).
 * - The first time an account with no matches signs in here, this browser's guest career moves onto it, once.
 * The favourite class is kept here for everyone and on the profile when signed in.
 */
const CAREER_KEY = 'tiletrigger.career';
const PENDING_KEY = 'tiletrigger.career.pending';
const FAV_CLASS_KEY = 'tiletrigger.favClass';
const EMBLEM_KEY = 'tiletrigger.emblem';
const TITLE_KEY = 'tiletrigger.title';
/** Matches kept waiting for the hub (a summary is a few hundred bytes: this is ~200 KB at most). */
export const PENDING_MAX = 500;
/** How long to wait before trying the hub again after a failure (unreachable, busy: 429), step by step. */
export const RETRY_MS = [5_000, 15_000, 30_000, 60_000, 120_000, 300_000] as const;

/**
 * What this page couldn't write to storage (full or blocked; SV07): kept here, by key, and read before storage, so a
 * match, a prize or a career isn't lost while the page is open (a signed-in match still goes to the hub) and the
 * profile says it isn't saved in this browser. Each later write tries storage again.
 */
const notWritten = new Map<string, unknown>();
/** Whether something of yours is kept only in this page (storage full or blocked). */
export const unsavedHere = (): boolean => notWritten.size > 0;

function read(key: string): unknown {
  if (notWritten.has(key)) return notWritten.get(key);
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
  } catch {
    return null;
  }
}
/** Whether it reached storage (else this page keeps it: notWritten). */
function write(key: string, v: unknown): boolean {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
    notWritten.delete(key);
    return true;
  } catch {
    notWritten.set(key, v);
    return false;
  }
}

/** This browser's (guest) career. */
export const localCareer = (): Career => readCareer(read(CAREER_KEY)) ?? emptyCareer();

/**
 * Your career and where it's kept: on your account (signed in: the loaded profile's, else the one the hub gave last),
 * else in this browser.
 */
export function myCareer(): { career: Career; where: 'account' | 'browser' } {
  const who = currentAccount();
  const hubs = who ? (cachedProfile()?.career ?? lastKnown(who.sub)) : null;
  if (!who || !hubs) return { career: localCareer(), where: 'browser' };
  // Matches still waiting for the hub count already (the hub adds them when it can).
  return { career: pendingFor(who.sub).reduce((c, w) => addMatch(c, w.m), hubs), where: 'account' };
}

/**
 * The career the hub gave last for an account, kept in this browser (SV13): what counts while the profile can't be
 * loaded (the page opened with the hub out of reach), so what the account earned isn't locked and shown as a guest's.
 * Only read here: it is never sent to the hub and never joined into the guest's career.
 */
const lastKnown = (sub: string): Career | null => readCareer(read(own(sub).known));
/** The hub gave this account's career: the page's profile has it, and this browser keeps it. */
function hubCareer(sub: string, career: Career): void {
  if (currentAccount()?.sub === sub) setCachedCareer(career);
  // (Storage full: the copy from before stays; nothing of yours is lost with it, so the profile's note needn't say so.)
  const key = own(sub).known;
  if (!write(key, career)) notWritten.delete(key);
  picksRuleChanged();
}

/**
 * Your career with its Phase 3 detail (modes, guns, history). Signed in, the hub keeps them; a hub from before them
 * keeps only the totals, so then the detail comes from this browser's copy of the matches played here signed in
 * (`tiletrigger.career.mirror.<account>`) and `local` says so.
 */
export function myCareerDetail(): { career: Career; where: 'account' | 'browser'; local: boolean } {
  const mine = myCareer();
  if (mine.where === 'browser' || mine.career.history.length) return { ...mine, local: false };
  const m = mirrorFor(currentAccount()!.sub);
  return m.matches ? { career: { ...mine.career, modes: m.modes, weaponRounds: m.weaponRounds, history: m.history }, where: 'account', local: true } : { ...mine, local: false };
}

const MIRROR_KEY = 'tiletrigger.career.mirror';
function mirrorFor(sub: string): Career {
  return readCareer(read(own(sub).mirror)) ?? emptyCareer();
}

/**
 * Each account's records in this browser under keys of its own (SV04: the matches waiting, the mirror and the prize
 * finds each kept one account, so the next account to play here overwrote them, and Start fresh on one erased
 * another's): `<key>.<account>`. A guest's stay where they were (`tiletrigger.career`, `tiletrigger.finds`).
 * The keys from before (`tiletrigger.career.pending`, `.mirror`, `tiletrigger.finds.account`: one account each, its
 * id inside) move to their account's keys the first time any is read, and again whenever an older page still open
 * writes one: matches appended, finds joined, the mirror with more matches kept. Nothing is dropped.
 */
function own(sub: string): { pending: string; mirror: string; finds: string; started: string; known: string } {
  moveOldKeys();
  return { pending: `${PENDING_KEY}.${sub}`, mirror: `${MIRROR_KEY}.${sub}`, finds: `${ACCOUNT_FINDS_KEY}.${sub}`, started: `${CAREER_KEY}.started.${sub}`, known: `${CAREER_KEY}.known.${sub}` };
}
function moveOldKeys(): void {
  const pending = read(PENDING_KEY) as { sub?: unknown } | null;
  if (pending !== null) {
    const old = typeof pending.sub === 'string' ? pendingShape(pending) : null;
    if (old) {
      const key = `${PENDING_KEY}.${old.sub}`;
      const here = pendingShape(read(key)) ?? { sub: old.sub, items: [] };
      const ids = new Set(here.items.map((x) => x.id));
      const items = [...old.items.filter((x) => !ids.has(x.id)), ...here.items];
      const overflow = (old.overflow ?? 0) + (here.overflow ?? 0);
      // Couldn't write: the old key stays (and this page holds the list meanwhile).
      if (!write(key, { sub: old.sub, items, ...(overflow ? { overflow } : {}) } satisfies Pending)) return;
    }
    write(PENDING_KEY, null);
  }
  const mirror = read(MIRROR_KEY) as { sub?: unknown; career?: unknown } | null;
  if (mirror !== null) {
    const career = typeof mirror.sub === 'string' ? readCareer(mirror.career) : null;
    if (career) {
      const key = `${MIRROR_KEY}.${mirror.sub as string}`;
      const here = readCareer(read(key));
      if ((!here || here.matches < career.matches) && !write(key, career)) return;
    }
    write(MIRROR_KEY, null);
  }
  const finds = read(ACCOUNT_FINDS_KEY) as { sub?: unknown; finds?: unknown } | null;
  if (finds !== null) {
    if (typeof finds.sub === 'string') {
      const key = `${ACCOUNT_FINDS_KEY}.${finds.sub}`;
      const all = cleanFinds([...cleanFinds(read(key)), ...cleanFinds(finds.finds)]);
      if (!write(key, all)) return;
    }
    write(ACCOUNT_FINDS_KEY, null);
  }
}

/**
 * A match waiting for the hub, with an id of its own (SV02), so sending one takes off exactly that one, from the list
 * as it is in storage then: another tab may have added or sent some meanwhile.
 */
type Waiting = { id: string; m: MatchSummary; since?: number };
/** As stored: `items` (each with its id); `matches` is the list before ids (read once, given ids, written as items). */
type Pending = { sub: string; items: Waiting[]; overflow?: number };
const newId = (): string => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
function pendingShape(raw: unknown): Pending | null {
  const p = raw as { sub?: unknown; items?: unknown; matches?: unknown; overflow?: unknown } | null;
  if (!p || typeof p !== 'object' || typeof p.sub !== 'string') return null;
  const items = Array.isArray(p.items) ? p.items.filter((x): x is Waiting => typeof x?.id === 'string' && typeof x.m === 'object' && x.m !== null) : [];
  const old = Array.isArray(p.matches) ? (p.matches as MatchSummary[]).map((m) => ({ id: newId(), m })) : [];
  return { sub: p.sub, items: [...items, ...old], ...(typeof p.overflow === 'number' && p.overflow > 0 ? { overflow: p.overflow } : {}) };
}
const readPending = (sub: string): Pending | null => {
  const p = pendingShape(read(own(sub).pending));
  return p?.sub === sub ? p : null;
};
function pendingFor(sub: string): Waiting[] {
  return readPending(sub)?.items.slice(0, PENDING_MAX) ?? [];
}
function setPending(sub: string, items: Waiting[], overflow = 0): void {
  write(own(sub).pending, items.length || overflow ? ({ sub, items, ...(overflow ? { overflow } : {}) } satisfies Pending) : null);
}
/** One more match waiting: kept when there's room (the oldest are never pushed out), else counted as not kept. */
function appendPending(sub: string, m: MatchSummary): void {
  const had = readPending(sub) ?? { sub, items: [], overflow: 0 };
  const since = knownStart(sub);
  if (had.items.length >= PENDING_MAX) setPending(sub, had.items, (had.overflow ?? 0) + 1);
  else setPending(sub, [...had.items, { id: newId(), m, ...(since !== undefined ? { since } : {}) }], had.overflow ?? 0);
}

/**
 * When this account last started fresh, as this browser knows it (SV06; 0: never, undefined: not known here yet):
 * the loaded profile's, else the one kept from the last time it was (`tiletrigger.career.started.<account>`). Each
 * waiting match carries it (`since`), so a hub that has seen a newer start fresh doesn't count a match from before.
 */
function knownStart(sub: string): number | undefined {
  const p = currentAccount()?.sub === sub ? cachedProfile() : null;
  if (p) return p.careerResetAt ?? 0;
  const v = read(own(sub).started);
  return typeof v === 'number' && v >= 0 ? v : undefined;
}
function keepStart(sub: string, at: number | undefined): void {
  write(own(sub).started, at ?? 0);
}
/** Ids this page took off the list (a storage event about them is no news here). */
const ackedHere = new Set<string>();
/** The hub has match `id` (or refused it for good): off the list as it is in storage now. */
function ackPending(sub: string, id: string): void {
  ackedHere.add(id);
  const p = readPending(sub);
  if (p) setPending(sub, p.items.filter((x) => x.id !== id), p.overflow ?? 0);
}

/**
 * Matches played here signed in that the hub doesn't have yet (they count in your career already), how many fit, and
 * how many newer ones a full list couldn't keep (`overflow`). Zeros for a guest.
 */
export function unsentMatches(): { count: number; max: number; overflow: number } {
  const who = currentAccount();
  const p = who ? readPending(who.sub) : null;
  return p ? { count: Math.min(p.items.length, PENDING_MAX), max: PENDING_MAX, overflow: p.overflow ?? 0 } : { count: 0, max: PENDING_MAX, overflow: 0 };
}

/** For the profile's note: what still waits in this browser for the hub, or nothing when all of it is there. */
export function unsentNote(): string {
  const u = unsentMatches();
  const waiting = u.count ? ` ${u.count} match${u.count === 1 ? '' : 'es'} from this browser still to be sent (counted already).` : '';
  const full = u.overflow ? ` ${u.overflow} more couldn't be kept here while the server was away.` : '';
  const page = unsavedHere() ? " Some progress couldn't be saved in this browser (storage full or blocked): it is kept only while this page is open." : '';
  return waiting + full + page;
}

async function post(path: string, body: unknown): Promise<Career> {
  const res = await call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return readCareer(((await res.json()) as { career?: unknown }).career) ?? emptyCareer();
}

/**
 * Whether the hub refused the summary itself (it will never take it: drop it) rather than being unreachable, busy
 * (429), signed out or older (404): a 400 or 413 answer. (An error without a status, from before: by its words.)
 */
const refused = (e: unknown): boolean => {
  const status = (e as { status?: unknown })?.status;
  // (409: from before the account started fresh, SV06.)
  if (typeof status === 'number') return status === 400 || status === 409 || status === 413;
  return /range|short|unknown|bad|more than|must be|send a/.test((e as Error)?.message ?? '');
};

/** The send under way, by account (one at a time), and whether another match came while it ran. */
const sending = new Map<string, Promise<void>>();
const again = new Set<string>();
let retry: { timer: ReturnType<typeof setTimeout>; sub: string } | null = null;
let retryStep = 0;

/**
 * One tab of this browser sends an account's matches at a time (SV02: two tabs reading the same match both sent it,
 * and the hub counted it twice): the sender holds `tiletrigger.career.sending.<account>` (this page's id, until when),
 * renewed with every match and let go when done; another tab waits for it to go or run out (LEASE_MS: a tab closed
 * mid-send).
 */
const SENDING_KEY = 'tiletrigger.career.sending';
/** Accounts whose send waits for another tab's (only those resume when it lets go: no ping-pong while offline). */
const waitingForLease = new Set<string>();
const LEASE_MS = 30_000;
const PAGE = newId();
type Lease = { page: string; until: number };
function lease(sub: string): Lease | null {
  const l = read(`${SENDING_KEY}.${sub}`) as Lease | null;
  return l && typeof l.page === 'string' && typeof l.until === 'number' ? l : null;
}
/** Take (or renew) the send for this page: false while another page holds it. */
function takeLease(sub: string): boolean {
  const l = lease(sub);
  if (l && l.page !== PAGE && l.until > Date.now()) return false;
  write(`${SENDING_KEY}.${sub}`, { page: PAGE, until: Date.now() + LEASE_MS } satisfies Lease);
  return lease(sub)?.page === PAGE;
}
function dropLease(sub: string): void {
  if (lease(sub)?.page === PAGE) write(`${SENDING_KEY}.${sub}`, null);
}

/**
 * Send the matches waiting for this account, oldest first, one at a time; on a failure that may pass, try again
 * later (RETRY_MS). The running send is kept before it can finish (SV01: an empty list used to finish at once and
 * leave a finished send in place, so no later match was ever sent).
 */
function sendPending(sub: string): Promise<void> {
  const running = sending.get(sub);
  if (running) {
    again.add(sub);
    return running;
  }
  const run = drain(sub).finally(() => {
    dropLease(sub);
    if (sending.get(sub) === run) sending.delete(sub);
  });
  sending.set(sub, run);
  return run;
}

async function drain(sub: string): Promise<void> {
  let storyWaits = false;
  do {
    again.delete(sub);
    if (currentAccount()?.sub !== sub) return;
    storyWaits = !(await storySent(sub));
    for (;;) {
      if (currentAccount()?.sub !== sub) return;
      const head = pendingFor(sub)[0];
      if (!head) break;
      if (!takeLease(sub)) {
        // Another tab is sending: once it lets go (a storage event) or its hold runs out.
        waitingForLease.add(sub);
        const l = lease(sub);
        return waitFor(sub, Math.max(0, (l?.until ?? Date.now()) - Date.now()) + 500);
      }
      try {
        // With its id (SV03): a hub that has it already answers without counting it again.
        hubCareer(sub, await post('profile/match', { ...head.m, id: head.id, ...(head.since !== undefined ? { since: head.since } : {}) }));
        retryStep = 0;
      } catch (e) {
        if (!refused(e)) return retryLater(sub);
      }
      ackPending(sub, head.id);
    }
  } while (again.has(sub));
  if (storyWaits) retryLater(sub);
}

/**
 * The Story wins the account lacks go with the matches (SV14): false when they still wait (tried again as a match is).
 * One the hub refuses for good isn't sent again before the next win or page. The matches don't wait for them.
 */
async function storySent(sub: string): Promise<boolean> {
  const known = cachedProfile();
  try {
    if (await sendStory(sub)) retryStep = 0;
  } catch (e) {
    if (!refused(e)) return false;
  }
  // The profile a page opened with the hub away couldn't load: what the hub has counts from here.
  const p = known ? null : cachedProfile();
  if (p && currentAccount()?.sub === sub) {
    keepStart(sub, p.careerResetAt);
    hubCareer(sub, p.career);
  }
  return true;
}
setStorySender((sub) => sendPending(sub));

function retryLater(sub: string): void {
  waitFor(sub, RETRY_MS[Math.min(retryStep++, RETRY_MS.length - 1)]!);
}
function waitFor(sub: string, wait: number): void {
  if (retry?.sub === sub) return;
  if (retry) clearTimeout(retry.timer);
  retry = {
    sub,
    timer: setTimeout(() => {
      retry = null;
      if (currentAccount()?.sub === sub) void sendPending(sub);
    }, wait),
  };
}

/**
 * Another tab changed this account's list (SV02): matches it sent are on the hub now, so this page's copy of the
 * career is out of date (the profile is asked again); one it let go of the send: what waits here goes.
 */
function otherTab(key: string | null, oldValue: string | null, newValue: string | null): void {
  const who = currentAccount();
  if (!who) return;
  if (key === `${SENDING_KEY}.${who.sub}` && !newValue) {
    if (waitingForLease.delete(who.sub) && pendingFor(who.sub).length) void sendPending(who.sub);
    return;
  }
  if (key !== `${PENDING_KEY}.${who.sub}`) return;
  const ids = (raw: string | null) => {
    try {
      const v = JSON.parse(raw ?? 'null') as { sub?: unknown; items?: { id?: unknown }[] } | null;
      return v?.sub === who.sub && Array.isArray(v.items) ? v.items.map((x) => String(x?.id)) : [];
    } catch {
      return [];
    }
  };
  const now = new Set(ids(newValue));
  if (ids(oldValue).some((id) => !now.has(id) && !ackedHere.has(id))) void refreshProfile().then((p) => p && hubCareer(who.sub, p.career));
}
if (typeof addEventListener === 'function') addEventListener('storage', (e: StorageEvent) => otherTab(e.key, e.oldValue, e.newValue));

// Back online: what waits goes now.
if (typeof addEventListener === 'function')
  addEventListener('online', () => {
    const who = currentAccount();
    if (who) void sendPending(who.sub);
  });

/**
 * Start fresh (owner, 2026-12-13: "I want my account to start fresh i will unlock everything as i go"): your career
 * (its totals, modes, weapons, history: what your level, challenges and milestones are worked out from) and your prize
 * finds back to nothing, so every unlock but the starter kit locks again. Story progress stays. A guest's is this
 * browser's. Signed in, the hub keeps the career: it is reset there first (POST /api/v1/profile/career/reset), and
 * only then this browser's copies (the mirror, matches waiting, the account's finds); a hub that can't reset one
 * refuses and nothing changes (the Error says so).
 */
export async function startFresh(): Promise<void> {
  const who = currentAccount();
  if (!who) {
    write(CAREER_KEY, null);
    write(FINDS_KEY, null);
    return;
  }
  const before = await refreshProfile();
  if (!before) throw new Error("Your account can't be reached right now. Nothing was changed.");
  let career: Career;
  let started: number | undefined;
  try {
    const res = await call('profile/career/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const body = (await res.json()) as { career?: unknown; careerResetAt?: unknown };
    career = readCareer(body.career) ?? emptyCareer();
    started = typeof body.careerResetAt === 'number' ? body.careerResetAt : undefined;
  } catch (e) {
    // No answer, or a refusal: what the hub has now says whether it happened (SV06); never asked again by itself.
    const after = await refreshProfile();
    const happened = after && ((after.careerResetAt ?? 0) > (before.careerResetAt ?? 0) || (before.careerResetAt === undefined && before.career.matches > 0 && after.career.matches === 0));
    if (!after) throw new Error("We couldn't tell whether your career was reset (the connection dropped). Check your profile again once you're back online before trying again.");
    if (!happened) {
      const status = (e as { status?: unknown }).status;
      throw new Error(status === 404 ? "Your account's career can't be reset yet: the game server doesn't offer it. Nothing was changed." : "Your career wasn't reset (the game server didn't answer). Nothing was changed.");
    }
    career = after.career;
    started = after.careerResetAt;
  }
  hubCareer(who.sub, career);
  keepStart(who.sub, started);
  // This account's copies only (SV04): another account's waiting matches and finds here stay as they are.
  const keys = own(who.sub);
  write(keys.mirror, null);
  write(keys.pending, null);
  write(keys.finds, null);
}

/** A match ended (game/careerTally.ts made the summary): onto your account's career, else this browser's. */
export function recordMatch(played: MatchSummary, owner: string | null = matchOwner()): void {
  // A weapon still locked for you counts toward none of its lines until you unlock it (shared net/unlocks.ts trackedSummary).
  const m = unlocksActive() ? trackedSummary(played, myUnlockProgress()) : played;
  if (!owner) {
    write(CAREER_KEY, addMatch(localCareer(), m));
    return picksRuleChanged();
  }
  write(own(owner).mirror, addMatch(mirrorFor(owner), m));
  appendPending(owner, m);
  picksRuleChanged();
  // Sent while that account is signed in here (now, or at its next sign-in).
  void sendPending(owner);
}

/**
 * Whose match this is (SV05): the account signed in as it starts (main.ts takes it then), so a sign-in that runs out
 * during a long match, or another account signing in before it ends, doesn't move it to the guest or to someone
 * else. Null: a guest's.
 */
export const matchOwner = (): string | null => currentAccount()?.sub ?? null;

/**
 * A match starts (main.ts): whose it is (matchOwner), and the account's profile asked again meanwhile, so a start
 * fresh made on another device is known before the match is queued (SV06: it is stamped with it).
 */
export function startMatch(): string | null {
  const owner = matchOwner();
  if (owner) void refreshProfile().then((p) => {
    if (!p || currentAccount()?.sub !== owner) return;
    keepStart(owner, p.careerResetAt);
    hubCareer(owner, p.career);
  });
  return owner;
}

/**
 * The guest's career moving onto an account (`tiletrigger.career.transfer`: its id and the account it is for; SV05),
 * kept from before it is sent until the hub's answer is known. While one waits for an answer (a lost reply: the hub
 * may have taken it), it is offered to no other account: the next sign-in of the account it was for sends it again
 * with the same id, and a hub that took it already says so, so the career and the prize finds go to that account,
 * once, never to the next account to sign in here.
 */
const TRANSFER_KEY = 'tiletrigger.career.transfer';
type Transfer = { id: string; for: string };
function readTransfer(): Transfer | null {
  const t = read(TRANSFER_KEY) as Transfer | null;
  return t && typeof t.id === 'string' && typeof t.for === 'string' ? t : null;
}

async function adoptGuestCareer(sub: string, profile: Profile): Promise<void> {
  const has = profile.career;
  const guest = localCareer();
  const waiting = readTransfer();
  if (guest.matches === 0) return void (waiting && write(TRANSFER_KEY, null));
  if (waiting && waiting.for !== sub) return; // Another account's, not answered yet.
  // Only onto an account with none that never started fresh (SV06: a reset account isn't a new one).
  if (!waiting && (has.matches > 0 || profile.careerResetAt)) return;
  const t = waiting ?? { id: newId(), for: sub };
  if (!write(TRANSFER_KEY, t)) return void notWritten.delete(TRANSFER_KEY); // Storage blocked: no move that couldn't be followed up.
  let career: Career;
  try {
    career = await post('profile/career', { ...guest, importId: t.id, for: t.for });
  } catch (e) {
    const status = (e as { status?: unknown }).status;
    if (typeof status !== 'number' || status >= 500 || status === 429 || status === 401 || status === 404) return; // Not answered, or not now: kept.
    // Refused. An older hub (no transfer ids) refuses a second try because the first went through: the account then
    // has at least the guest's matches.
    if (waiting && /career already/.test((e as Error).message) && has.matches >= guest.matches) career = has;
    else return void write(TRANSFER_KEY, null);
  }
  hubCareer(sub, career);
  // The guest's prize finds go with their career (kept in this browser for the account: the hub keeps none); off
  // the guest's list only once the account's has them (storage full: both keep them).
  const finds = cleanFinds(read(FINDS_KEY));
  const all = cleanFinds([...accountFinds(sub), ...finds]);
  if (!finds.length || write(own(sub).finds, all)) {
    write(FINDS_KEY, null);
    write(CAREER_KEY, null);
    write(TRANSFER_KEY, null);
  }
}

/**
 * After sign-in (the menu calls it once the profile has loaded): move this browser's guest career onto an account
 * that has none yet, then send any matches waiting for it.
 */
export async function syncCareer(): Promise<void> {
  const who = currentAccount();
  if (!who) return;
  const p = cachedProfile() ?? (await loadProfile());
  // Out of reach: what an earlier page left waiting is tried again from here (SV14).
  if (!p) return void sendPending(who.sub);
  keepStart(who.sub, p.careerResetAt);
  hubCareer(who.sub, p.career);
  await adoptGuestCareer(who.sub, p);
  await sendPending(who.sub);
  // This browser's Story copy and the account's in step too (a guest's copy moves onto the account once: SV10).
  await syncStoryProgress();
  syncOptics();
  syncKeys();
  syncGuests();
}

/**
 * Optic picks on the account (owner, 2026-11-22, "3a"): signed in, your account's picks are yours in this browser; an
 * account with none takes this browser's. Every change after that is saved on the account too (an older hub keeps
 * them in the browser only). The account takes 64 (opticPrefs.ts PICKS_SENT); what it has no room for is kept here for
 * that account and laid under its list at the next sign-in.
 */
export function syncOptics(): void {
  const who = currentAccount();
  const p = who ? cachedProfile() : null;
  if (!p) return;
  if (Object.keys(p.optics).length) {
    const rest = read(PICKS_REST_KEY);
    // (No record yet: a browser from before. A list longer than 64 there is one the account kept refusing: none of it goes.)
    const mine = rest === null ? (Object.keys(myOptics()).length > PICKS_SENT ? myOptics() : {}) : (restOf(rest)[who!.sub] ?? {});
    replaceMyOptics({ ...mine, ...p.optics }, true);
    if (rest === null) keepRest(who!.sub, myOptics());
  } else if (Object.keys(myOptics()).length) saveOptics(who!.sub, myOptics());
  stopOpticSave ??= onOpticsChange((op) => {
    const sub = currentAccount()?.sub;
    if (sub) saveOptics(sub, op);
  });
}
let stopOpticSave: (() => void) | null = null;

/** The picks each account has no room for, by account: { <account>: { <pick>: <kind> } }. */
const PICKS_REST_KEY = 'tiletrigger.optics.rest';
const restOf = (v: unknown): Record<string, Record<string, string>> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Record<string, string>>) : {});
function keepRest(sub: string, op: Readonly<Record<string, string>>): void {
  const sent = picksToSend(op);
  const rest = Object.fromEntries(Object.entries(op).filter(([k]) => !(k in sent)));
  const { [sub]: _, ...others } = restOf(read(PICKS_REST_KEY));
  write(PICKS_REST_KEY, Object.keys(rest).length ? { ...others, [sub]: rest } : others);
}
function saveOptics(sub: string, op: Readonly<Record<string, string>>): void {
  keepRest(sub, op);
  void saveProfile({ optics: picksToSend(op) }).catch(() => undefined);
}

/**
 * Key bindings on the account (owner, 2026-11-23: "saved with the profile"), as optic picks are: signed in, your
 * account's keys are yours in this browser; an account with none takes this browser's. Every change after that
 * (Options → Controls) is saved on the account too; an older hub keeps them in the browser only.
 */
export function syncKeys(): void {
  const who = currentAccount();
  const p = who ? cachedProfile() : null;
  if (!p) return;
  if (Object.keys(p.keys ?? {}).length) replaceMyKeys(p.keys, true);
  else if (Object.keys(myKeys()).length) void saveProfile({ keys: myKeys() }).catch(() => undefined);
  stopKeySave ??= onBindingsChange(() => {
    if (currentAccount()) void saveProfile({ keys: myKeys() }).catch(() => undefined);
  });
}
let stopKeySave: (() => void) | null = null;


/** Your career's rank points (shared content/ranks.ts: Options → Ranks & badges), sent as you join so others see your rank. */
export const myRankPoints = (): number => careerRankPoints(myCareer().career);

/** Your favourite class (a ClassId): your profile's when signed in, else this browser's; null for none. */
export function myFavClass(): string | null {
  const fromProfile = currentAccount() ? cachedProfile()?.favClass : null;
  if (fromProfile) return fromProfile;
  const v = read(FAV_CLASS_KEY);
  return typeof v === 'string' ? v : null;
}

/** Set (or clear) the favourite class: here, and on your profile when signed in. */
export async function setFavClass(id: string | null): Promise<void> {
  write(FAV_CLASS_KEY, id);
  if (currentAccount()) await saveProfile({ favClass: id });
}

/**
 * Your emblem (shared content/emblems.ts, "<id>.<colour>"; Phase 2): your profile's when signed in and the hub keeps
 * one, else this browser's; null for none. Sent as you join, so everyone's scoreboard and kill feed show it.
 */
export function myEmblem(): string | null {
  const fromProfile = currentAccount() ? cachedProfile()?.emblem : null;
  return fromProfile ?? cleanEmblemCode(read(EMBLEM_KEY));
}

/** Set (or clear) your emblem: here, and on your profile when signed in (an older hub keeps it here only). */
export async function setEmblem(code: string | null): Promise<void> {
  write(EMBLEM_KEY, cleanEmblemCode(code));
  if (currentAccount()) await saveProfile({ emblem: cleanEmblemCode(code) });
}

/** Your title (shared content/titles.ts): one your career has earned, your profile's when signed in, else this browser's. */
export function myTitle(): string | null {
  const fromProfile = currentAccount() ? cachedProfile()?.title : null;
  const v = fromProfile ?? read(TITLE_KEY);
  return typeof v === 'string' && hasTitle(myCareer().career, v) ? v : null;
}

/** Wear a title (or none): only one your career has earned. */
export async function setTitle(id: string | null): Promise<void> {
  if (id !== null && !hasTitle(myCareer().career, id)) throw new Error('not earned yet');
  write(TITLE_KEY, id);
  if (currentAccount()) await saveProfile({ title: id });
}

/** Your emblem and title as a hello carries them (`em`, `tt`): only the ones you have. */
export function emblemAndTitle(): { em?: string; tt?: string } {
  const em = myEmblem();
  const tt = myTitle();
  return { ...(em ? { em } : {}), ...(tt ? { tt } : {}) };
}

// ---------------------------------------------------------------- unlocks (shared net/unlocks.ts)

/**
 * Prize bubbles found (unlock keys), kept with the career: a guest's in this browser (`tiletrigger.finds`); signed in,
 * in this browser for that account (`tiletrigger.finds.account.<account>`: the hub keeps no finds yet, so another
 * device doesn't know them). The guest's move onto the account at the first sign-in, with the career.
 */
const FINDS_KEY = 'tiletrigger.finds';
const ACCOUNT_FINDS_KEY = 'tiletrigger.finds.account';
function accountFinds(sub: string): string[] {
  return cleanFinds(read(own(sub).finds));
}

/** Your prize finds. */
export function myFinds(): string[] {
  const who = currentAccount();
  return who ? accountFinds(who.sub) : cleanFinds(read(FINDS_KEY));
}

/** You found a prize bubble holding `key`: kept now (true), or false when it's no unlock or already yours. */
export function addFind(key: string, owner: string | null = matchOwner()): boolean {
  if (!unlockByKey(key)) return false;
  const had = owner ? accountFinds(owner) : cleanFinds(read(FINDS_KEY));
  if (had.includes(key)) return false;
  const finds = cleanFinds([...had, key]);
  if (owner) write(own(owner).finds, finds);
  else write(FINDS_KEY, finds);
  return true;
}

/** What your unlocks are worked out from: your career and your finds. */
export const myUnlockProgress = (): UnlockProgress => ({ career: myCareer().career, finds: myFinds(), story: myStoryProgress().characters });

/**
 * Unlocks are on (owner, 2026-11-29). Browser tests (`?test=1`, automated browsers) have everything open unless a test
 * asks for them (`&unlocks=1`), as with Story's map locks.
 */
export function unlocksActive(): boolean {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('unlocks') === '1') return true;
  return !testMode() && !(typeof navigator !== 'undefined' && navigator.webdriver);
}

// Which gun items of your picks list are used: those your career has opened (shared net/gunItems.ts).
setPicksRule((op) => (unlocksActive() ? openPicks(op, { career: myCareer().career }) : op));

/** What still locks this for you (only what you pick: never what a host, a map or a bot uses), or null. */
export function myLock(kind: UnlockKind, id: string): Unlock | null {
  return unlocksActive() ? lockOf(kind, id, myUnlockProgress()) : null;
}
