import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { usernameWordProblem } from '@tiletrigger/shared/chat';
import { emptyProgress, mergeProgress, progressShape, resetProgress, type CampaignProgress, CLASS_IDS, HISTORY_AGE_DAYS, keysShape, prefsShape, guestsShape, opticShape, addVouched, readVouched, vouchProblem, type VouchReport, type Vouched, KeyedLimiter, addMatch, cleanEmblemCode, hasTitle, isTitleId, careerProblem, cleanSummary, emptyCareer, isRegion, matchProblem, readCareer, usernameKey, usernameProblem, type Career, type MatchSummary, type Profile, type PublicCard, type Region } from '@tiletrigger/shared';
import { clientIp } from './clientIp.ts';
import type { VerifiedUser } from './auth.ts';

/** What the file keeps per account (missing fields: older files, read as empty). */
interface Stored {
  username: string | null;
  region: Region | null;
  at: number;
  favClass?: string | null;
  career?: Career;
  /** Phase 2: the emblem ("<id>.<colour>") and the title the player wears. */
  emblem?: string | null;
  title?: string | null;
  /** Phase 4: what other people's hosts counted (net/vouch.ts). */
  vouched?: Vouched;
  /** Optic picks per gun (the same list as hello.op; its shape checked here, which optic fits which gun the match checks). */
  optics?: Record<string, string>;
  /** Key bindings (client keyBindings.ts: action → "key,alt", changes from the defaults only; shape checked here). */
  keys?: Record<string, string>;
  prefs?: Record<string, string>;
  /** Split screen's saved guests (shared net/profile.ts guestsShape). */
  guests?: unknown;
  /** Story campaign progress (shared campaign/progress.ts), merged by union with each save. */
  campaign?: CampaignProgress;
  /**
   * The ids of the last RECEIPTS_MAX matches this account was credited with (oldest first; docs/SAVE_INTEGRITY.md,
   * SV03): a match sent again with one of them (its reply was lost) is answered as taken, not counted again.
   */
  receipts?: string[];
  /** The ids of the last few guest careers moved onto this account (SV05): the same move again is answered as done. */
  imports?: string[];
  /** When this account last started fresh (ms, the hub's clock; SV06): absent for one that never did. */
  careerResetAt?: number;
}

/** A refusal that says the request came too late (HTTP 409): a match from before Start fresh (SV06). */
export class Conflict extends Error {}

/** Match receipts kept per account (ids of ~40 bytes: ~20 KB at most); docs/SAVE_INTEGRITY.md, "The hub's stored profile". */
export const RECEIPTS_MAX = 500;
/** Guest-career moves remembered per account (SV05). */
export const IMPORTS_MAX = 20;
/** A match's id as a browser makes it (a UUID, or its fallback of letters, digits and dashes). */
const MATCH_ID = /^[A-Za-z0-9-]{8,64}$/;

/** How long the hub remembers the tickets it gave for a join code (a host's report comes at a match's end). */
const TICKET_MEMORY_MS = 6 * 3600_000;
const MAX_TICKET_CODES = 5000;
const MAX_TICKETS_PER_CODE = 128;

/**
 * Player profiles (shared/net/profile.ts): a signed-in player's username,
 * unique in Tile Trigger whatever the case, region, favourite class and career
 * stats (shared/net/career.ts), by Cognito account. Kept in
 * PROFILES_DIR/profiles.json (one small file: written whole, in one step; a
 * username or region at once, a match within a couple of seconds, so a busy
 * evening's match ends write it once). The name and email of the player's Google account are
 * never stored or shown. Account tickets (tickets.ts) carry the username, so a
 * host shows it as a verified account.
 */
export class ProfileStore {
  private bySub = new Map<string, Stored>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private byName = new Map<string, string>();
  private readonly file: string;
  /** Phase 4: the tickets given, by join code: account → when (vouch() keeps lines only for these). */
  private readonly tickets = new Map<string, { at: number; subs: Map<string, number> }>();
  /** Phase 4: when a host last vouched for an account in a game (`code|sub`), so lines come no faster than play. */
  private readonly lastVouch = new Map<string, number>();
  /** The clock (tests move it). */
  now: () => number = Date.now;

  constructor(dir: string) {
    mkdirSync(dir, { recursive: true });
    this.file = join(dir, 'profiles.json');
    if (existsSync(this.file)) {
      const all = JSON.parse(readFileSync(this.file, 'utf8')) as Record<string, Stored>;
      for (const [sub, p] of Object.entries(all)) {
        this.bySub.set(sub, p);
        if (p.username) this.byName.set(usernameKey(p.username), sub);
      }
    }
  }

  get(sub: string): Profile {
    const p = this.bySub.get(sub);
    return { username: p?.username ?? null, region: p?.region ?? null, favClass: p?.favClass ?? null, career: readCareer(p?.career) ?? emptyCareer(), emblem: cleanEmblemCode(p?.emblem), title: p?.title && isTitleId(p.title) ? p.title : null, vouched: readVouched(p?.vouched), optics: opticShape(p?.optics, true) ?? {}, keys: keysShape(p?.keys) ?? {}, prefs: prefsShape(p?.prefs) ?? {}, campaign: progressShape(p?.campaign) ?? emptyProgress(), guests: guestsShape(p?.guests) ?? [], ...(p?.careerResetAt ? { careerResetAt: p.careerResetAt } : {}) };
  }

  /** A player's public card by username (any case), or null when no account has that name. */
  card(name: string): PublicCard | null {
    const sub = this.byName.get(usernameKey(name.trim()));
    const p = sub ? this.get(sub) : null;
    if (!p?.username) return null;
    return { username: p.username, emblem: p.emblem, title: p.title, favClass: p.favClass, career: p.career, vouched: p.vouched };
  }

  /** The hub gave this account a ticket to join this code (auth.ts): a host's report may vouch for it there. */
  ticketIssued(code: string, sub: string): void {
    const t = this.now();
    let e = this.tickets.get(code);
    if (!e) {
      if (this.tickets.size >= MAX_TICKET_CODES) this.prune(t);
      if (this.tickets.size >= MAX_TICKET_CODES) this.tickets.delete(this.tickets.keys().next().value!);
      this.tickets.set(code, (e = { at: t, subs: new Map() }));
    }
    e.at = t;
    if (e.subs.has(sub) || e.subs.size < MAX_TICKETS_PER_CODE) e.subs.set(sub, e.subs.get(sub) ?? t);
  }

  private prune(t: number): void {
    for (const [k, v] of this.tickets) if (t - v.at > TICKET_MEMORY_MS) this.tickets.delete(k);
    for (const [k, at] of this.lastVouch) if (t - at > TICKET_MEMORY_MS) this.lastVouch.delete(k);
  }

  /**
   * A host's end-of-match standings (net/vouch.ts, Phase 4): each line counts for its account when the hub gave that
   * account a ticket for this code in the last few hours, it isn't the host's own account, and the time it claims
   * fits since the ticket and since the last line for that account in this game. Returns how many counted.
   */
  vouch(hostSub: string, report: unknown): { counted: number } {
    const why = vouchProblem(report);
    if (why) throw new Error(why);
    const r = report as VouchReport;
    const t = this.now();
    this.prune(t);
    const given = this.tickets.get(r.code);
    let counted = 0;
    const seen = new Set<string>();
    for (const l of r.lines) {
      if (l.sub === hostSub || seen.has(l.sub)) continue;
      seen.add(l.sub);
      const since = given?.subs.get(l.sub);
      if (since === undefined) continue;
      const key = `${r.code}|${l.sub}`;
      const from = Math.max(since, this.lastVouch.get(key) ?? 0);
      // (A minute's grace: the ticket comes a moment before the player is in.)
      if (l.seconds * 1000 > t - from + 60_000) continue;
      this.lastVouch.set(key, t);
      const cur = this.bySub.get(l.sub) ?? { username: null, region: null, at: 0 };
      this.bySub.set(l.sub, { ...cur, vouched: addVouched(readVouched(cur.vouched), l), at: t });
      counted++;
    }
    if (counted) this.save(true);
    return { counted };
  }

  /** The username of this account, if it has one. */
  username(sub: string): string | null {
    return this.bySub.get(sub)?.username ?? null;
  }

  /** Why `name` can't be this account's username (taken, or not allowed), or null. */
  problem(sub: string, name: string): string | null {
    // The word filter too (fix batch 2026-12-01): a username the chat filter would mask is refused.
    const bad = usernameProblem(name) ?? usernameWordProblem(name);
    if (bad) return bad;
    const owner = this.byName.get(usernameKey(name));
    return owner && owner !== sub ? 'that name is taken' : null;
  }

  /** Change what's given (`username`, `region`, `favClass`); throws with a message for the page. */
  update(sub: string, patch: { username?: unknown; region?: unknown; favClass?: unknown; emblem?: unknown; title?: unknown; optics?: unknown; keys?: unknown; prefs?: unknown; campaign?: unknown; guests?: unknown }): Profile {
    const cur = this.bySub.get(sub) ?? { username: null, region: null, at: 0 };
    const next = { ...cur, at: Date.now() };
    if (patch.username !== undefined) {
      if (typeof patch.username !== 'string') throw new Error('username must be text');
      const name = patch.username.trim();
      const why = this.problem(sub, name);
      if (why) throw new Error(why);
      next.username = name;
    }
    if (patch.region !== undefined) {
      if (patch.region !== null && !isRegion(patch.region)) throw new Error('unknown region');
      next.region = patch.region;
    }
    if (patch.favClass !== undefined) {
      if (patch.favClass !== null && !(CLASS_IDS as readonly unknown[]).includes(patch.favClass)) throw new Error('unknown class');
      next.favClass = patch.favClass as string | null;
    }
    if (patch.emblem !== undefined) {
      if (patch.emblem !== null && !cleanEmblemCode(patch.emblem)) throw new Error('unknown emblem');
      next.emblem = patch.emblem === null ? null : cleanEmblemCode(patch.emblem);
    }
    if (patch.optics !== undefined) {
      const op = opticShape(patch.optics, true);
      if (!op) throw new Error('bad optic picks');
      next.optics = op;
    }
    if (patch.keys !== undefined) {
      const k = keysShape(patch.keys);
      if (!k) throw new Error('bad key bindings');
      next.keys = k;
    }
    if (patch.prefs !== undefined) {
      const k = prefsShape(patch.prefs);
      if (!k) throw new Error('bad settings');
      next.prefs = k;
    }
    if (patch.guests !== undefined) {
      const g = guestsShape(patch.guests);
      if (!g) throw new Error('bad guests');
      next.guests = g;
    }
    if (patch.campaign !== undefined) {
      const c = progressShape(patch.campaign);
      if (!c) throw new Error('bad campaign progress');
      // A union with what the hub has: a browser that missed another device's wins never takes them away.
      const mine = progressShape(cur.campaign) ?? emptyProgress();
      // Only Reset Story (resetCampaign) moves this account's reset time on (SV10): a save carrying a newer one (an
      // older browser's copy that held another account's reset, on a shared device) is taken as this account's own
      // time, so it adds its wins and erases nothing.
      const { resetAt: _theirs, ...lists } = c;
      const sent = (c.resetAt ?? 0) > (mine.resetAt ?? 0) ? { ...lists, ...(mine.resetAt ? { resetAt: mine.resetAt } : {}) } : c;
      next.campaign = mergeProgress(mine, sent);
    }
    if (patch.title !== undefined) {
      if (patch.title !== null && !isTitleId(patch.title)) throw new Error('unknown title');
      if (patch.title !== null && !hasTitle(readCareer(cur.career) ?? emptyCareer(), patch.title)) throw new Error('that title is not earned yet');
      next.title = patch.title as string | null;
    }
    if (cur.username && cur.username !== next.username) this.byName.delete(usernameKey(cur.username));
    if (next.username) this.byName.set(usernameKey(next.username), sub);
    this.bySub.set(sub, next);
    this.save();
    return this.get(sub);
  }

  /**
   * One match more on this account's career (shared/net/career.ts); throws with a message when the summary is
   * out of bounds. (How often an account may send one is the handler's: a few a minute.)
   */
  addMatch(sub: string, summary: unknown): Career {
    return this.takeMatch(sub, summary).career;
  }

  /**
   * A match summary, once (SV03): with an `id` (newer browsers), one already credited to this account answers with
   * the career as it is (`duplicate`), so a browser that lost the reply can send it again safely. Without one (older
   * browsers) every delivery counts, as before.
   */
  takeMatch(sub: string, summary: unknown): { career: Career; receipt?: string; duplicate?: true } {
    const why = matchProblem(summary);
    if (why) throw new Error(why);
    const id = (summary as { id?: unknown }).id;
    if (id !== undefined && (typeof id !== 'string' || !MATCH_ID.test(id))) throw new Error('bad match id');
    const cur = this.bySub.get(sub) ?? { username: null, region: null, at: 0 };
    const receipts = Array.isArray(cur.receipts) ? cur.receipts.filter((r): r is string => typeof r === 'string') : [];
    if (id && receipts.includes(id)) return { career: readCareer(cur.career) ?? emptyCareer(), receipt: id, duplicate: true };
    // SV06: a match played before this account started fresh (the browser says which start it knew, `since`, and the
    // match ended before the reset by its own clock) doesn't count. Older browsers send no `since`: counted, as before.
    const since = (summary as { since?: unknown }).since;
    const reset = cur.careerResetAt ?? 0;
    const ended = (summary as MatchSummary).at;
    if (reset && typeof since === 'number' && since < reset && (typeof ended !== 'number' || ended * 1000 < reset)) throw new Conflict('your career was reset after this match');
    // Its history line's time: the browser's own (a match that waited for the hub ended earlier), within the last
    // HISTORY_AGE_DAYS and not ahead of the hub's clock; else now.
    const now = Math.floor(Date.now() / 1000);
    const said = (summary as MatchSummary).at;
    const at = typeof said === 'number' && said <= now + 60 && said >= now - HISTORY_AGE_DAYS * 86_400 ? Math.min(said, now) : now;
    const career = addMatch(readCareer(cur.career) ?? emptyCareer(), cleanSummary(summary as MatchSummary), at);
    this.bySub.set(sub, { ...cur, career, ...(id ? { receipts: [...receipts, id].slice(-RECEIPTS_MAX) } : {}), at: Date.now() });
    this.save(true);
    return { career, ...(id ? { receipt: id } : {}) };
  }

  /**
   * The one-time move of a guest's career (kept in their browser) onto this account, at their first sign-in: only
   * while the account has no matches of its own, and only totals real matches could make (careerProblem).
   */
  importCareer(sub: string, career: unknown): Career {
    const why = careerProblem(career);
    if (why) throw new Error(why);
    // SV05: newer browsers say which move this is and which account it is for.
    const { importId, for: meant } = career as { importId?: unknown; for?: unknown };
    if (importId !== undefined && (typeof importId !== 'string' || !MATCH_ID.test(importId))) throw new Error('bad transfer id');
    if (meant !== undefined && meant !== sub) throw new Error('this career is for another account');
    const cur = this.bySub.get(sub) ?? { username: null, region: null, at: 0 };
    const imports = Array.isArray(cur.imports) ? cur.imports.filter((r): r is string => typeof r === 'string') : [];
    if (importId && imports.includes(importId)) return readCareer(cur.career) ?? emptyCareer();
    if ((readCareer(cur.career)?.matches ?? 0) > 0) throw new Error('this account has a career already');
    // SV06: an account that started fresh isn't a new one: a guest career here doesn't move onto it by itself.
    if (cur.careerResetAt) throw new Error('this account has started fresh: its career is its own');
    const next = readCareer(career)!;
    this.bySub.set(sub, { ...cur, career: next, ...(importId ? { imports: [...imports, importId].slice(-IMPORTS_MAX) } : {}), at: Date.now() });
    this.save(true);
    return next;
  }

  /**
   * Start fresh (the owner, 2026-12-13): this account's career back to empty, so its levels, challenges, milestones
   * and the unlocks worked out from them start over; a title it had earned is taken off (it is no longer earned).
   * Campaign progress, the name and the settings stay.
   */
  resetCareer(sub: string): Career {
    return this.startFresh(sub).career;
  }

  /** Start fresh, stamped (SV06): strictly after any start before it. */
  startFresh(sub: string): { career: Career; careerResetAt: number } {
    const cur = this.bySub.get(sub) ?? { username: null, region: null, at: 0 };
    const career = emptyCareer();
    const title = cur.title && hasTitle(career, cur.title) ? cur.title : undefined;
    const careerResetAt = Math.max(this.now(), (cur.careerResetAt ?? 0) + 1);
    this.bySub.set(sub, { ...cur, career, title, careerResetAt, at: Date.now() });
    this.save(true);
    return { career, careerResetAt };
  }

  /**
   * Reset Story (the owner, 2026-12-13: apart from Start fresh): this account's campaign progress back to none (no
   * stages won, sectors repaired, convergences found or Story characters), stamped with the hub's time so a device
   * still holding the old wins can't merge them back (shared campaign/progress.ts mergeProgress). The career stays.
   */
  resetCampaign(sub: string): CampaignProgress {
    const cur = this.bySub.get(sub) ?? { username: null, region: null, at: 0 };
    // Strictly after any reset before it, even within the same millisecond.
    const campaign = resetProgress(Math.max(this.now(), (cur.campaign?.resetAt ?? 0) + 1));
    this.bySub.set(sub, { ...cur, campaign, at: Date.now() });
    this.save(true);
    return campaign;
  }

  /**
   * On disk before the answer (SV09, owner-approved; docs/SAVE_INTEGRITY.md, "SV09: measured"): what the handler
   * changed is written, and this resolves once it is (rejects when the write fails: the answer is then an error, and the
   * browser sends again later). Everything changed in the same turn of the event loop goes in one write (requests that
   * arrive while a write runs share the next one), so a burst costs a write per turn, not per request.
   */
  committed(): Promise<void> {
    this.commit ??= new Promise<void>((resolve, reject) =>
      setImmediate(() => {
        this.commit = null;
        if (this.saveTimer) clearTimeout(this.saveTimer);
        this.saveTimer = null;
        try {
          this.write(true);
          resolve();
        } catch (e) {
          reject(e as Error);
        }
      }),
    );
    return this.commit;
  }
  private commit: Promise<void> | null = null;

  /** Write anything waiting now (a match's write waits a moment; a shutdown or a test calls this). */
  flush(): void {
    if (!this.saveTimer) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.write();
  }

  private save(soon = false): void {
    if (!soon) {
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.saveTimer = null;
      return this.write();
    }
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.write();
    }, 2000);
    this.saveTimer.unref?.();
  }

  /** The whole file, in one step (a temp file renamed over it). `sync`: flushed to the disk first (fsync), as a confirmed write is. */
  private write(sync = false): void {
    const tmp = `${this.file}.tmp`;
    const data = JSON.stringify(Object.fromEntries(this.bySub));
    if (!sync || process.env.PROFILES_FSYNC === '0') writeFileSync(tmp, data);
    else {
      const fd = openSync(tmp, 'w');
      try {
        writeFileSync(fd, data);
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
    }
    renameSync(tmp, this.file);
  }
}

/**
 * /api/v1/profile (signed in):
 *   GET  /api/v1/profile                 { username, region }
 *   PUT  /api/v1/profile                 { username?, region? } → the profile, or { error }
 *   GET  /api/v1/profile/check?name=…    { ok, problem? }: whether this account could take the name
 *   PUT  /api/v1/profile                 also { favClass } (a class id, or null)
 *   POST /api/v1/profile/match           a match summary (shared/net/career.ts), optionally with its `id` → { career, receipt?, duplicate? }, or { error }
 *   POST /api/v1/profile/career          a guest's career, moved once onto an account with none → { career }, or { error }
 *   POST /api/v1/profile/career/reset    start fresh: this account's career back to empty → { career, careerResetAt }
 *   POST /api/v1/profile/match           also `since` (the start-fresh time the browser knew): from before the last → 409
 *   POST /api/v1/profile/campaign/reset  reset Story: this account's campaign progress back to none → { campaign }
 *   PUT  /api/v1/profile                 also { emblem } ("<id>.<colour>", or null) and { title } (an earned title id, or null)
 *   GET  /api/v1/profile/card?u=<name>   anyone: that player's public card (PublicCard), or 404
 *   PUT  /api/v1/profile                 also { campaign } (campaign progress: merged with the hub's by union)
 *   PUT  /api/v1/profile                 also { guests } (split screen's saved guests: shared guestsShape; the list replaces the hub's)
 *   POST /api/v1/profile/vouch           signed in (a host): its end-of-match standings (net/vouch.ts) → { counted }
 */
export function profileHandler(store: ProfileStore, o: { verify: ((token: string) => Promise<VerifiedUser>) | null; trustProxy: boolean }) {
  const reads = new KeyedLimiter({ perMinute: 120, burst: 40 });
  const writes = new KeyedLimiter({ perMinute: 10, burst: 5 });
  // Match summaries by account: a match lasts minutes, so a few a minute (a browser sending the ones it held while the hub was away).
  const matches = new KeyedLimiter({ perMinute: 3, burst: 6 });
  return async (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> => {
    const url = new URL(req.url ?? '/', 'http://hub');
    const path = url.pathname.replace(/\/+$/, '');
    const routes = ['/api/v1/profile', '/api/v1/profile/check', '/api/v1/profile/match', '/api/v1/profile/career', '/api/v1/profile/career/reset', '/api/v1/profile/campaign/reset', '/api/v1/profile/card', '/api/v1/profile/vouch'];
    if (!routes.includes(path)) return next();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Cache-Control', 'no-store');
    const send = (status: number, body: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') return void ((res.statusCode = 204), res.end());
    const ip = clientIp(req, o.trustProxy);
    const writing = req.method === 'PUT' || req.method === 'POST';
    if (!(writing ? writes : reads).allow(ip)) return send(429, { error: 'slow down' });
    // Another player's card: public fields, no sign-in (a scoreboard row's card; the roster's ✓ proved the name).
    if (path === '/api/v1/profile/card') {
      if (req.method !== 'GET') return send(405, { error: 'method not allowed' });
      const card = store.card(url.searchParams.get('u') ?? '');
      return card ? send(200, card) : send(404, { error: 'no such player' });
    }
    if (!o.verify) return send(404, { error: 'sign-in is not set up on this hub' });
    const m = /^Bearer ([A-Za-z0-9_.-]+)$/.exec(String(req.headers.authorization ?? ''));
    if (!m) return send(401, { error: 'sign in first' });
    let user: VerifiedUser;
    try {
      user = await o.verify(m[1]!);
    } catch (e) {
      return send(401, { error: (e as Error).message || 'sign-in could not be checked' });
    }
    if (path === '/api/v1/profile/check' && req.method === 'GET') {
      const problem = store.problem(user.sub, (url.searchParams.get('name') ?? '').trim());
      return send(200, problem ? { ok: false, problem } : { ok: true });
    }
    if (path === '/api/v1/profile/check') return send(405, { error: 'method not allowed' });
    const posting = path === '/api/v1/profile/match' || path === '/api/v1/profile/career' || path === '/api/v1/profile/career/reset' || path === '/api/v1/profile/campaign/reset' || path === '/api/v1/profile/vouch';
    if (path === '/api/v1/profile' && req.method === 'GET') return send(200, store.get(user.sub));
    if (req.method !== (posting ? 'POST' : 'PUT')) return send(405, { error: 'method not allowed' });
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of req) {
      size += (c as Buffer).length;
      // A guest's career moving onto an account carries its modes, guns and history (Phase 3): a few KB more.
      // (Campaign progress, a few hundred ids at most, also fits in 16 KB.)
      if (size > (path === '/api/v1/profile/career' || path === '/api/v1/profile/vouch' || path === '/api/v1/profile' ? 16_384 : 4096)) return send(413, { error: 'too large' });
      chunks.push(c as Buffer);
    }
    let body: unknown;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return send(400, { error: 'send JSON' });
    }
    if (typeof body !== 'object' || body === null) return send(400, { error: 'send a JSON object' });
    try {
      // A career change is answered once it is on disk (SV09): a hub stopped right after can't lose a confirmed one.
      const durable = async (out: unknown) => {
        await store.committed();
        send(200, out);
      };
      if (path === '/api/v1/profile/match') return matches.allow(user.sub) ? await durable(store.takeMatch(user.sub, body)) : send(429, { error: 'slow down' });
      if (path === '/api/v1/profile/career') return await durable({ career: store.importCareer(user.sub, body) });
      if (path === '/api/v1/profile/career/reset') return writes.allow(user.sub) ? await durable(store.startFresh(user.sub)) : send(429, { error: 'slow down' });
      if (path === '/api/v1/profile/campaign/reset') return writes.allow(`c:${user.sub}`) ? await durable({ campaign: store.resetCampaign(user.sub) }) : send(429, { error: 'slow down' });
      if (path === '/api/v1/profile/vouch') return matches.allow(`v:${user.sub}`) ? send(200, store.vouch(user.sub, body)) : send(429, { error: 'slow down' });
      return send(200, store.update(user.sub, body as Record<string, unknown>));
    } catch (e) {
      // (A write that failed: the change may not be kept, so not a refusal: the browser tries again later.)
      if ((e as NodeJS.ErrnoException).code) return send(503, { error: 'could not save now' });
      return send(e instanceof Conflict ? 409 : 400, { error: (e as Error).message });
    }
  };
}
