# Player saves: integrity

How a player's career, prizes and Story progress are kept safe in the browser and on the hub, and what was fixed for
GPT's audit (`docs/audits/gpt/PROGRESSION.md` on `wip/gpt-engine-audit`, findings SV01–SV12). The owner approved the
hub part of the proposal on 2026-12-15 (this file at 9cf8a0d7); it is built, and **deploying it is a separate
approval** ([Deploying the hub change](#deploying-the-hub-change)).

## Fixed

| Finding | What went wrong | Now |
|---|---|---|
| SV01 | With nothing waiting at startup the match sender stored a finished promise, so no later win was ever sent; the 20-match list then pushed out the oldest unsent wins. | The running send is kept before it can finish (one per account). Temporary failures (offline, 429, 5xx, an older hub's 404, signed out) are retried with backoff (5 s, 15 s, 30 s, 1, 2, then every 5 min) and when the browser comes back online; only a 400, 409 or 413 answer drops a summary. The list keeps **500** matches (about 200 KB) and never pushes one out: past 500 a new match is counted as not kept, and the profile's note says how many wait and how many weren't kept (`unsentMatches`, `unsentNote`). |
| SV02 | A tab wrote back the tail of the list it had read before its request, erasing a match another tab added meanwhile; two tabs both sent the same match. | Each waiting match has its own id; adding and acknowledging are read-modify-writes of the list as it is in storage at that moment. One tab sends an account's matches at a time (`tiletrigger.career.sending.<account>`: the page's id and a time, renewed per match, 30 s at most for a closed tab). When another tab's send takes matches off the list, this tab asks the hub for the profile again (storage event). |
| SV03 | A reply lost after the hub counted a match, or a second tab sending the same match, counted it twice. | **Match receipts** (hub): the waiting match's id goes with it; the hub keeps the last 500 ids per account and answers a repeat with the career as it is (`duplicate: true`), so a retry is always safe. |
| SV04 | The waiting list, the career mirror and the account prize finds each held one account in one key; the next account overwrote them, and Start fresh erased whole keys. | Each account's under its own keys; a guest's where they were. Start fresh clears only the account that asked. A guest's prizes leave the guest's list only once the account's list has them. |
| SV05 | A sign-in that expired during a match gave the win to the guest (and on to the next account); a guest career move whose reply was lost could be offered to another account. | A match belongs to the account signed in when it **started** (`startMatch`): held for that account until it signs in again. The guest career move has an id and the account it is for (`tiletrigger.career.transfer` `{ id, for }`), kept until answered: no other account is offered it meanwhile, a retry is answered as done by the hub (`imports`, last 20 per account), and the guest's prizes then follow the career to that account. |
| SV06 | Start fresh could be undone by a match played before it and delivered after it, and a reset account looked new, so a guest career moved onto it. | **Reset generations** (hub): `careerResetAt`, strictly increasing, in the profile and the reset's answer. Each waiting match carries the `careerResetAt` it was played under (`since`); the hub refuses (409) a match from before the last reset that also ended before it. A guest career never moves onto an account that started fresh. |
| SV07 | A failed storage write (full or blocked) was silent: a guest's win, or a signed-in match's place in the waiting list, was simply gone. | `write()` reports failure. What couldn't be written is kept in the page (`notWritten`) and read back from there; a signed-in match is still sent from the page; the profile's note says "Some progress couldn't be saved in this browser (storage full or blocked): it is kept only while this page is open." |
| SV08 | A career from before rank points (kills only) lost its kills' score at its first match with points. | `addMatch` adds the match's points to the career's current rank points (`careerRankPoints`: the kills' worth for an old career), once, so the XP shown before the match is kept. |
| SV09 | The hub answered a match before writing it (2 s batches): a hub stopped in that window lost confirmed wins. | A career change (match, guest move, Start fresh, Reset Story) is answered only once it is on disk (written, flushed with fsync, renamed). Everything changed in the same turn of the event loop shares one write. A failed write answers 503, so the page keeps the match and sends it again. [Measured](#sv09-measured). |
| SV10 | Every account and the guest shared one Story key, so account A's reset time reached account B's profile when B opened Story on that device. | Each owner's Story copy is its own; an account's copy only ever holds its own hub's reset time. **Hub:** a profile save whose Story `resetAt` is newer than the account's own is taken under the account's own generation (its wins kept, nothing erased); only Reset Story moves it on, so an older client on a shared device can't reset another account either. |
| SV11 | A lost reply to Reset Story (or Start fresh) said "nothing changed" when the hub had reset, or invited a blind second reset. | The page asks the hub for the profile before and after a failed reset: the reset time moved, it worked; it didn't, "Nothing was changed"; no answer, "We couldn't tell whether … was reset" (check again once online). It never sends a reset again by itself. |
| SV12 | A guest's Story win that couldn't be written vanished (and its character with it). | The win is kept in the page (`storyUnsavedHere`), signed in it still reaches the hub, and the account's copy is only taken off the guest's once written. |
| SV13 | Signed in, with the page opened while the hub couldn't be reached, the career shown and the unlocks worked out from it were this browser's guest's: level 1, and what the account had earned locked again (nothing was lost). | The career the hub gave last is kept in this browser for each account, and counts (plus the matches still waiting) until the profile loads. It is only read: never sent, never joined into the guest's; Start fresh replaces it. Nothing kept yet: the guest's, as before. |
| SV14 | A Story win made with the hub out of reach reached the account only at the menu's next load (its match went as soon as it could), so another device didn't have the next mission; and a page opened with the hub away never tried again what an earlier page had left waiting. | Story goes with the matches' own sending, with the same retries: this device's copy holding something the account lacks counts as waiting. It joins by union, so twice changes nothing; the hub's answer is what the device keeps, so a Reset Story made elsewhere meanwhile ends the old copy. A page that couldn't load the profile tries too, and has the account once the hub answers. |

### Storage keys

| Record | Guest | Account (new) | Key before (migrated) |
|---|---|---|---|
| Career | `tiletrigger.career` | on the hub | – |
| Matches waiting for the hub | – | `tiletrigger.career.pending.<account>` `{ sub, items: [{ id, m, since? }], overflow? }` | `tiletrigger.career.pending` `{ sub, matches }` |
| Career mirror (detail for an older hub) | – | `tiletrigger.career.mirror.<account>` (a Career) | `tiletrigger.career.mirror` `{ sub, career }` |
| Prize finds | `tiletrigger.finds` | `tiletrigger.finds.account.<account>` (a list) | `tiletrigger.finds.account` `{ sub, finds }` |
| Who is sending | – | `tiletrigger.career.sending.<account>` `{ page, until }` | – |
| The Start fresh this browser knows | – | `tiletrigger.career.started.<account>` (ms) | – |
| The career the hub gave last | – | `tiletrigger.career.known.<account>` (a Career; read only while the profile isn't loaded) | – |
| A guest career move not yet answered | `tiletrigger.career.transfer` `{ id, for }` | – | – |
| Story progress | `tiletrigger.campaign` | `tiletrigger.campaign.<account>` | `tiletrigger.campaign` (shared by all) |
| Split screen's guests (lane B, unchanged) | `tiletrigger.couchGuests` | `tiletrigger.couchGuests.<account>` and the profile's `guests` | – |

**Migration.** The career keys from before name their account inside, so they move to that account's keys the first
time any career record is read, whoever is signed in, and again whenever an older page still open writes one: waiting
matches are appended (given ids), finds joined, the mirror with more matches kept. An old key is removed only once its
account's key holds it (a full storage keeps the old key). Nothing is dropped. Tests: `careerAccounts.test.ts`,
`saveMigration.test.ts` (a browser with every key as main kept it: waiting wins, prizes, Story and both couch guest
lists, after sync, Start fresh and Reset Story).

**Story's old key has no owner.** It stays the guest's copy. Today's guest adoption is kept, made safe: when an account
signs in (startup sync and opening Story), the guest copy moves onto it **once** (it is then removed, so the next
account to sign in doesn't get it too), with its wins only, under the account's own reset time, so it can never reset
the account. A copy from before this account's last reset is not taken and stays the guest's, so old wins can't come
back after Reset Story. Tests: `storyOwners.test.ts`.

### The hub's stored profile

New fields per account in `profiles.json`, all optional (absent reads as before, so **no migration step**: an
existing file is read as it is, and a profile gains a field on its next change):

| Field | What | Size |
|---|---|---|
| `receipts` | the last 500 match ids taken (SV03) | ≤ 500 × 36 bytes |
| `imports` | the last 20 guest career moves taken (SV05) | ≤ 20 × 36 bytes |
| `careerResetAt` | the latest Start fresh, ms on the hub's clock, strictly increasing (SV06) | a number |

API (all additions; old requests answer as before):
- `POST /api/v1/profile/match` takes `id` (8–64 of `A-Za-z0-9-`) and `since` (the `careerResetAt` the match was played
  under). Answer `{ career, receipt?, duplicate? }`; 409 for a match from before the last Start fresh; 503 when the
  write failed (not kept: send again).
- `POST /api/v1/profile/career` takes `importId` and `for` (the account it is meant for; another is refused). The same
  `importId` again answers with the career as it is. An account with `careerResetAt` refuses a guest career.
- `POST /api/v1/profile/career/reset` answers `{ career, careerResetAt }`; `GET /api/v1/profile` includes
  `careerResetAt` once set.

**How long receipts are kept, and after.** The last **500 ids per account**, with no time limit: the 501st match pushes
out the oldest id. A retry of a match whose id has been pushed out would count again. That needs a page to keep a match
unsent while the same account sends 500 newer ones, which can't happen with this client: one page sends an account's
matches in order, oldest first, and holds at most 500 (a newer one past 500 is counted as not kept, never queued
ahead). Guest career moves keep their last 20 ids the same way (an account takes at most one).

Tests: `packages/server/test/profileIntegrity.test.ts` (receipts, the 500 limit, malformed ids, a restart; moves;
generations and 409; Story clamp), `profileMigration.test.ts` on a copy of a real-shaped file
(`fixtures/profiles-main-3a2b25e9.json`: an account from before careers, a legacy career without points, a career with
split screen's guests, Story, settings and vouches, an account that started fresh and reset Story): everything reads
as before, guests included, and a match with a receipt, a Start fresh and a save keep every other field.

### Compatibility

| | Old hub (main 3a2b25e9) | New hub |
|---|---|---|
| **Old client** | – | Matches without `id`/`since` count as before (no dedupe for them: SV03 stays for an old page until it is reloaded). A guest move without `importId` is taken as before, except onto an account that started fresh (refused, the guest keeps it). A profile save with a foreign Story reset is clamped (SV10), wins kept. |
| **New client** | `id` and `since` are ignored (`cleanSummary` drops them): matches count, without dedupe. A lost guest move reply: the retry's "career already" answer, with the account holding at least the guest's matches, is taken as done. Start fresh and Reset Story read their outcome from the profile (`careerResetAt` absent: the career's emptiness decides). | Everything above. |

Checked by running the new client's tests against main's `packages/server/src/profiles.ts` (`careerSends`,
`careerTabs`, `careerAccounts`, `storyOwners`: 14/14), and main's `ProfileStore` reading a file the new hub wrote
(the rollback case below: it kept `receipts`, `careerResetAt`, `imports` and `guests` through its own writes).

### Tests

`packages/client/test/saveHarness.ts` runs the real hub (`ProfileStore` + `profileHandler` in a temp dir, normal rate
limits) behind fresh copies of the client modules per tab, with a map-backed localStorage per device and storage events
between its tabs. A request can be held after the hub handled it (a lost reply), failed before it reaches the hub
(offline), or dropped; the hub can be stopped and restarted (`restart({ crash })`: without its pending write) on
either side of a reply; storage can refuse writes. Files: `careerSends` (SV01), `careerTabs` (SV02), `careerReceipts`
(SV03: a lost reply, offline, identical matches, a tab outliving its hold), `careerAccounts` (SV04 and the migration),
`careerAdoption` (SV05: an expired sign-in, a lost move reply, account switching), `careerResets` (SV06, SV11 for
Start fresh), `careerStorageFull` (SV07), `careerRestart` (SV09: killed after the reply, between the write and the
reply, before the match arrived; a failed write), `storyOwners` (SV10), `storyResetReply` (SV11), `storyStorageFull`
(SV12), `careerLastKnown` (SV13), `storyDelivery` (SV14), `saveMigration` (today's keys and the couch guests), and `packages/shared/test/legacyXp.test.ts` (SV08). Each
finding's tests failed on the code before its fix (numbers in the branch's report).

## SV09: measured

`pnpm --filter @tiletrigger/server profile-writes 100 1000 10000` (`packages/server/src/tools/profile-writes.ts`):
real-shaped accounts (40 matches of history, Story, guests, 100 receipts: about 6 KB each), 200 matches one after
another (the answer's p50, p95) and a burst of 200 at once. One 4-core 2.3 GHz Xeon container, local disk; before and
after on the same machine.

| Accounts (file) | Before: p50 / p95 | Before: burst | After: p50 / p95 | After: burst | After, `PROFILES_FSYNC=0` |
|---|---|---|---|---|---|
| 100 (0.63 MB) | 0.03 / 0.11 ms | 16,975 answers/s, 1 write | 2.2 / 5.7 ms | 12,381/s, 1 write | 1.9 / 5.6 ms, 18,747/s |
| 1,000 (6.3 MB) | 0.03 / 0.06 ms | 18,095/s, 1 write | 21.1 / 30.6 ms | 6,417/s, 1 write | 22.0 / 27.3 ms, 6,396/s |
| 10,000 (63 MB) | 0.03 / 0.16 ms | 33,625/s, 1 write | 274.7 / 320.4 ms | 665/s, 1 write | 266 / 317 ms, 612/s |

Before, the answer didn't wait, but each 2 s batch still wrote the whole file (3.6 / 23 / 263 ms), blocking the hub for
that long. After, a match's answer waits for one whole-file write; a burst still costs one write (batching kept: every
request in the same turn shares it), so matches one after another (~500/s, ~45/s, ~3.7/s) are the slow case, not
bursts. fsync itself is a small part here (the serialization and the write dominate). Today's file is a few hundred
KB at most, so answers stay in single milliseconds. Beyond about 2,000 accounts, per-account files or an append log
are the next step ([Remaining limitations](#remaining-limitations)).

## Deploying the hub change

Not done: deploying needs the owner's approval. The hub and the site deploy together from one green `main` commit
(`docs/HOSTING.md`, "Updates"), so first the branch lands like any other (check branch, train). **If the box's
auto-update timer is on, landing on `main` deploys it by itself**: check first with `sudo tiletrigger-update --status`
(the `auto-update timer:` line), and turn it off for the day if the deploy should wait
(`sudo systemctl disable --now tiletrigger-update.timer`; back on: `sudo systemctl enable --now tiletrigger-update.timer`).

All commands on the box: Lightsail console → the instance → **Connect**.

**1. Back up the profile store.**
```sh
sudo tiletrigger-backup --check        # what it would copy, and where
sudo tiletrigger-backup                # profiles, community, maps → the backup bucket, backups/tiletrigger-<UTC time>.tar.gz
sudo cp -a /var/lib/tiletrigger/profiles /var/lib/tiletrigger/profiles.before-save-integrity   # an instant local copy too
sudo ls -l /var/lib/tiletrigger/profiles.before-save-integrity/profiles.json
```
(The hub writes `profiles.json` whole and renames it into place, so a copy is never half-written. The local copy sits
outside what the nightly backup takes.)

**2. Deploy.**
```sh
sudo tiletrigger-update --status       # the build running now: note its sha (the rollback target)
sudo tiletrigger-update                # latest green main build; or: sudo tiletrigger-update --release vX.Y.Z
```
It downloads CI's build for the commit, checks its SHA-256 and provenance, moves the hub's code to the commit, restarts
the hub (its code changed), and health-checks it; a failed check switches back by itself. The hub flushes pending writes
on SIGTERM, so the restart loses nothing. No setting is needed: fsync is on; `PROFILES_FSYNC=0` in
`/etc/tiletrigger.env` (then `sudo systemctl restart tiletrigger-hub`) turns it off if the disk proves slow.

**3. Verify.**
```sh
curl -s https://trigger.toshiroplay.com/lobby/health
sudo tiletrigger-update --status
sudo journalctl -u tiletrigger-hub -n 50 --no-pager
```
Then a test account's save round-trip and a duplicate counting once: open https://trigger.toshiroplay.com, sign in with
a **test account**, and run in the browser console (F12). It adds one tiny match to that account's career.
```js
const t = JSON.parse(sessionStorage['tiletrigger.auth']).accessToken;
const h = { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' };
const matches = async () => (await (await fetch('/api/v1/profile', { headers: h })).json()).career.matches;
const m = { mode: 'core.tdm', result: 'win', kills: 1, deaths: 0, shots: 1, hits: 1, headshots: 0, bestStreak: 1, seconds: 60, weaponKills: {}, id: crypto.randomUUID() };
const before = await matches();
for (const n of [1, 2]) console.log(n, await (await fetch('/api/v1/profile/match', { method: 'POST', headers: h, body: JSON.stringify(m) })).json());
const after = await matches();
console.log('before', before, 'after', after, after === before + 1 ? 'OK: counted once' : 'NOT OK');
```
The second answer has `duplicate: true`. Then `sudo systemctl restart tiletrigger-hub` on the box and, once
`/lobby/health` answers, `await matches()` in the console again: the same number (it was on disk). Reload the page:
the career shows the match.

**4. Roll back** (if anything is wrong):
```sh
sudo tiletrigger-update --rollback     # the build before this one, kept on disk: seconds; restarts the hub on its code
curl -s https://trigger.toshiroplay.com/lobby/health
```
**Does a rollback lose data?** No. The old hub reads the new file as it is: it keeps every field it doesn't know
(`receipts`, `imports`, `careerResetAt`) because it saves a profile as `{ ...stored, changes }`, and its matches,
Story wins and settings go on counting (checked: main's `ProfileStore` read a file the new hub wrote, took a match, and
kept `receipts`, `careerResetAt`, `imports` and `guests`). What the old hub does **not** do while it runs: no dedupe of
retried matches (a lost reply can count twice again), no 409 for a match from before a Start fresh, no refusal of a
guest career onto a reset account, no Story reset clamp, and a match is confirmed before it is written (2 s window).
The new client works against it (see Compatibility). Rolling forward again picks the fields up where they were.

**Restoring the backup** is only for a damaged store, and it **loses every change since the backup** (matches, Story,
names, settings), so it is the last resort:
```sh
sudo systemctl stop tiletrigger-hub
sudo cp -a /var/lib/tiletrigger/profiles /var/lib/tiletrigger/profiles.damaged-$(date -u +%Y%m%dT%H%M%SZ)
sudo cp -a /var/lib/tiletrigger/profiles.before-save-integrity/. /var/lib/tiletrigger/profiles/
sudo systemctl start tiletrigger-hub && curl -s https://trigger.toshiroplay.com/lobby/health
```
or from the S3 backup, from CloudShell: `infra/deploy-multiplayer.sh --restore latest` (or
`--restore backups/tiletrigger-<time>.tar.gz`): it stops the hub, moves the box's state aside and unpacks the backup
(profiles, community and maps together).

## Remaining limitations

- **Old pages.** A page from before this change, still open during the upgrade, sends matches without an id or
  `since`: a lost reply there can still count twice (SV03), and its match from before a Start fresh still counts
  (SV06), until it is reloaded. It also keeps only 20 waiting matches. Its writes to the old keys are moved by new
  pages, but its own view (e.g. the shared Story key) stays as wrong as before.
- **A Start fresh and a skewed clock.** A match is refused only when its `since` is older than the last Start fresh
  **and** it ended (by the browser's clock) before it; a page whose clock runs ahead can still credit a match played
  before a Start fresh it didn't know about.
- **Story's old guest key** goes to the first account that signs in on a shared device after the upgrade (wins only,
  never a reset), as any account did before.
- **The hub's write blocks it.** Each confirmed change writes the whole `profiles.json` (as the 2 s batch did before,
  now on the answer's path): fine at today's size (single milliseconds), about 21 ms at 1,000 accounts and 270 ms at
  10,000, during which the hub answers nothing else (lobby included). Next step past ~2,000 accounts: per-account files
  or an append log. fsync on Lightsail's disk wasn't measured (this container only).
- **Not every write is confirmed on disk.** Profile saves (name, settings, Story wins via `PUT /profile`) are written
  at once but without fsync, and vouches still batch for 2 s; the directory isn't fsynced after the rename. A power cut
  (not a hub restart, which flushes) could lose the last of these.
- **Storage full, Story screen.** `storyUnsavedHere()` exists but the Story screen doesn't show it yet (the profile's
  note covers the career); a guest's unsaved Story win is kept only while the page is open.
- **Receipts are per account, 500 deep** (see above); a match whose id was pushed out would count again on a retry.
- **Not deployed.** Until the owner approves and deploys, the live hub is main's: the client fixes (SV01, SV02, SV04,
  SV05 client side, SV07, SV08, SV10, SV11, SV12) work against it; receipts, reset generations, the Story clamp and
  confirmed writes wait for the hub.
