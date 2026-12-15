# Player saves: integrity

How a player's career, prizes and Story progress are kept safe in the browser and on the hub, what was fixed for GPT's
audit (`docs/audits/gpt/PROGRESSION.md` on `wip/gpt-engine-audit`, findings SV01–SV12), and a **proposal for the
owner** for the parts that need the hub (its stored profile format or the profile API). Nothing in the proposal is
built yet.

## Built (client only; no hub change, no deploy step)

| Finding | What went wrong | Now |
|---|---|---|
| SV01 | With nothing waiting at startup the match sender stored a finished promise, so no later win was ever sent; the 20-match list then pushed out the oldest unsent wins. | The running send is kept before it can finish (one per account). Temporary failures (offline, 429, an older hub's 404, signed out) are retried with backoff (5 s, 15 s, 30 s, 1, 2, then every 5 min) and when the browser comes back online; only a 400/413 answer drops a summary. The list keeps **500** matches (about 200 KB) and never pushes one out: past 500 a new match is counted as not kept, and the profile's note says how many wait and how many weren't kept (`unsentMatches`, `unsentNote`). |
| SV02 | A tab wrote back the tail of the list it had read before its request, erasing a match another tab added meanwhile; two tabs both sent the same match. | Each waiting match has its own id; adding and acknowledging are read-modify-writes of the list as it is in storage at that moment. One tab sends an account's matches at a time (`tiletrigger.career.sending.<account>`: the page's id and a time, renewed per match, 30 s at most for a closed tab). When another tab's send takes matches off the list, this tab asks the hub for the profile again (storage event). |
| SV04 | The waiting list, the career mirror and the account prize finds each held one account in one key; the next account overwrote them, and Start fresh erased whole keys. | Each account's under its own keys; a guest's where they were. Start fresh clears only the account that asked. A guest's prizes leave the guest's list only once the account's list has them. |
| SV10 | Every account and the guest shared one Story key, so account A's reset time reached account B's profile when B opened Story on that device. | Each owner's Story copy is its own. An account's copy only ever holds its own hub's reset time; only Reset Story (the hub's reset) moves it on. |

### Storage keys

| Record | Guest | Account (new) | Key before (migrated) |
|---|---|---|---|
| Career | `tiletrigger.career` | on the hub | – |
| Matches waiting for the hub | – | `tiletrigger.career.pending.<account>` `{ sub, items: [{ id, m }], overflow? }` | `tiletrigger.career.pending` `{ sub, matches }` |
| Career mirror (detail for an older hub) | – | `tiletrigger.career.mirror.<account>` (a Career) | `tiletrigger.career.mirror` `{ sub, career }` |
| Prize finds | `tiletrigger.finds` | `tiletrigger.finds.account.<account>` (a list) | `tiletrigger.finds.account` `{ sub, finds }` |
| Who is sending | – | `tiletrigger.career.sending.<account>` `{ page, until }` | – |
| Story progress | `tiletrigger.campaign` | `tiletrigger.campaign.<account>` | `tiletrigger.campaign` (shared by all) |

**Migration.** The career keys from before name their account inside, so they move to that account's keys the first
time any career record is read, whoever is signed in, and again whenever an older page still open writes one: waiting
matches are appended (given ids), finds joined, the mirror with more matches kept. An old key is removed only once its
account's key holds it (a full storage keeps the old key). Nothing is dropped. Tests: `careerAccounts.test.ts`.

**Story's old key has no owner.** It stays the guest's copy. Today's guest adoption is kept, made safe: when an account
signs in (startup sync and opening Story), the guest copy moves onto it **once** (it is then removed, so the next
account to sign in doesn't get it too), with its wins only, under the account's own reset time, so it can never reset
the account. A copy from before this account's last reset (its `resetAt` older than the account's: an older device's
copy, or a guest copy written before that reset) is not taken and stays the guest's, so old wins can't come back after
Reset Story. This also brings a signed-in player's own offline Story wins, kept in the old key by an older version,
onto their account. On a shared device the first account to sign in after the upgrade takes the old key's wins (never
its reset), as any account did before; Story wins are additive, so that is a gift, not a loss. Tests:
`storyOwners.test.ts`.

**An older version's page left open during the upgrade** still reads and writes the old keys (and keeps only 20
waiting matches); the new code moves whatever it writes, but such a page may send a match the new code also sends
(a double credit, SV03) until it is reloaded.

### Tests

`packages/client/test/saveHarness.ts` runs the real hub (`ProfileStore` + `profileHandler` in a temp dir, normal rate
limits, one address) behind fresh copies of the client modules per tab, with a map-backed localStorage per device and
storage events between its tabs; requests can be held after the hub handled them or fail as offline. Files:
`careerSends` (SV01), `careerTabs` (SV02), `careerAccounts` (SV04 and the migration), `storyOwners` (SV10 and the
Story key's adoption). Each finding's first test failed on main 3a2b25e9 (numbers in the branch's report).

## Proposal for the owner: the hub's part

These change the profile the hub stores or the profile API, so each needs the owner's go-ahead and a hub redeploy
(`docs/HOSTING.md`). All keep old profiles readable and old clients working.

### Match receipts (SV03, P1: a lost reply or two readers can double XP)

The client keeps an id per waiting match already (SV02). Proposal:
- **API:** `POST /api/v1/profile/match` takes an optional `id` (a UUID) in the summary. The answer adds `{ receipt: id }`.
- **Stored:** per account, `receipts: string[]`, the last 500 ids taken (a few KB), written in the same profile write as
  the match. A match whose id is already there is not added again; the answer is the career as it is (200).
- **Old clients:** no id, counted as today. **Old hubs:** ignore the field (it is not checked by `matchProblem`, and
  `cleanSummary` drops it), so the client can send it before the hub is redeployed.
- **Migration:** none; an absent `receipts` reads as empty.
- **Client follow-up:** send `id`; on a lost reply, retrying is then safe. Two different matches with identical
  statistics still count twice (their ids differ).

### Career reset generations (SV06, P1: Start fresh can reverse itself or report the wrong outcome)

- **Stored:** `careerResetAt` (ms, the hub's clock) set by `/profile/career/reset`, strictly increasing like Story's
  `resetAt`. **API:** the profile and the reset answer carry it; `/profile/match` takes an optional `since`
  (the `careerResetAt` the client had when the match was played) and refuses (409, "your career was reset") a match
  from before the account's last reset; `/profile/career` (guest import) refuses an account with a `careerResetAt`
  unless the player confirms (`{ confirm: true }`), so a reset account isn't mistaken for a new one.
- **Client:** stamp each waiting match with the `careerResetAt` it was played under; on a lost reset reply, ask the
  profile again before saying whether it worked (SV11's fix, below).
- **Old clients:** send no `since`: accepted (today's behaviour). **Migration:** absent reads as 0.

### Story: the hub takes no reset time from a profile save (SV10 hardening)

Fixed on the client, but an older client still open on a shared device can send a foreign reset time. Proposal (no
format or API change, a behaviour change in `ProfileStore.update`): a `campaign` in `PUT /profile` whose `resetAt` is
newer than the account's own is taken as that account's generation (`resetAt` clamped to the stored one) instead of
resetting the account; only `/profile/campaign/reset` moves it on. Needs a redeploy only.

### Guest adoption to the right account (SV05, P1)

- **Client (no hub change):** bind a match to the account signed in when it started (the session can expire in a long
  match: hold the summary for that account until it signs in again instead of giving it to the guest).
- **Hub:** `POST /profile/career` takes an `importId` (the guest copy's id, kept with it in this browser) and keeps the
  last few per account (`imports: string[]`); the same import again answers with the career as it is, so a lost reply
  can be retried and the guest copy and prizes then move to the account that took them, never to the next one.

### Writes that fail (SV07, P1) and Story wins that don't stick (SV12, P1): client only

Make `write()` report failure. A signed-in match whose waiting-list write fails is still sent from memory (kept in the
page until sent); a guest's career or Story win that can't be written is kept in the page and the menu says "Not saved
in this browser (storage full or blocked)". A prize is taken off the guest list only after the account list holds it
(done for SV04). No hub change.

### The hub confirms before writing to disk (SV09, P2): hub only

`ProfileStore` batches match writes for 2 s, so a hub crash in that window loses confirmed wins. With receipts (SV03)
a client could re-send safely, but only if it keeps a match until the write is durable. Options: write the file before
answering a match (simplest; profiles.json is small, a few writes a minute), or an append-only log flushed per match.
Recommendation: write before answering; measure the file size first.

### Story reset with a lost reply (SV11, P1): client only

On a failed `/profile/campaign/reset` call, ask the profile again (`refreshProfile`, added for SV02) before saying
anything: if its `resetAt` moved, it worked; else "Nothing was changed". Don't retry the reset by itself.

### Legacy XP (SV08, P2): shared code

Not part of this proposal (progression rules in `packages/shared`): keep the pre-upgrade score baseline once.
