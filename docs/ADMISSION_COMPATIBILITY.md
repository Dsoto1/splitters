# Admission and compatibility: who gets in, who keeps their place

Lane B, 15 December 2026. Design for the owner's review, answering GPT's audit at `wip/gpt-engine-audit` 394cf4bd
(`docs/audits/gpt/BOT-TRANSITIONS.md` BT01 and BT02, `docs/audits/gpt/MIXED-VERSIONS.md` MV01, MV02 and MV03).
**Owner, 2026-12-15: section 3 approved (optional `mf`, close 4013, policy A with `MF_INTRODUCED = 78`; v79 held until it lands); built on `wip/fix-map-format-admission` (landing 4).** Phase 1 is done: the reproductions are in. **Section 3 changes the network protocol and needed
the owner's yes before it is built.** Sections 1, 2 and 4 change no protocol.

## 0. Reproductions (branch `wip/fix-admission`)

Each case is an `it.fails`. Made a plain `it`, each one fails at its last assertion (the loss) and not at setup. Each
was run on origin/main 3a2b25e9 and on N07 (`wip/fix-rejoin-full` d428e22e), and again after main 43d6a48f (v78) was merged in. It failed the same way, at the same line,
on both. N07 changes none of these results. The controls pass on both.

| Finding | Test (file › name) | Main | N07 |
|---|---|---|---|
| BT01 browser | `client/test/admission.test.ts` › BT01 › "is gone from the roster after the idle check" | fails (1 entry left) | fails |
| BT01 browser | › "three such spectators do not fill a 4-person map" | fails ("match full", 0 guests) | fails |
| BT01 browser | › "the same friend coming back is on the roster once" | fails (2 entries) | fails |
| BT01 dedicated | `server/test/admission.test.ts` › BT01 › "no stale spectator stays…", "coming back, they are on the roster once" | fails | fails |
| BT02 browser | `client/…/admission.test.ts` › BT02 › "a dropped player returning within the hold…" | fails (5 humans) | fails |
| BT02 browser | › "two drops, two newcomers, two returns before the next tick" | fails (6 humans) | fails |
| BT02 browser | › "an idle friend covered by a bot, a local seat joining…" | fails (5 humans) | fails |
| BT02 dedicated | `server/…/admission.test.ts` › BT02 › "a dropped player returning within the hold…" | fails (5 humans) | fails |
| MV01 browser and dedicated | › MV01 › "…refused before it gets a seat" | fails (welcomed with a slot) | fails |
| MV02 browser and dedicated | › MV02 › "does not displace the working guest…" | fails (old link closed 4010, 0 connected) | fails |
| MV03 | `client/test/rejoinPolicy.test.ts` › MV03 › "reload and rejoin", "following the host", "the menu keeps the specific reason" | fails (`retry`) | fails |

Controls that pass today: a normal fifth person is refused on both hosts; a connected spectator who idles 10 minutes is
removed; a local seat that spectates and then leaves frees its place; a compatible same-key second tab takes the place
over (N07); transport failures still retry; a first join with a format error goes to the menu.

MV01 and MV02 stand in an older reader by a number. The hello field `mf` is the newest map format the guest reads.
`migrateMapDocument(welcome.map, MIGRATIONS, mf)` is the guest's real reader, run on what the host really sent. That
reader throws `map format vN is newer than this game supports (vN-3)`. No old revision is loaded.

## 1. BT01: a spectator whose link closes (no protocol change)

**Cause.** Both close paths (`MatchHost.closed`, the server's `conn.onClose`) call `BotFiller.hold`. For a spectator
there is no body, so `hold` returns false and does nothing. The idle check only removes spectators that are still
connected (`people`), so the stale entry stays for good. The browser counts it toward the map cap
(`humans + spectatorCount`). The dedicated server counts connections, so there it only causes the duplicate entry.

**Fix (recommended): release on close.** In `BotFiller.hold`, a slot with no body that is a spectator's is removed
(`this.match.remove(slot)`, as `leave` already does) and `hold` returns false. One place covers both hosts. A returning
player joins afresh. They lose only the score they had kept while spectating.

**Alternative: a bounded reservation.** Give spectators an `away`-style `{ key, until }` so the same identity gets
its spectator place and score back within `holdSeconds`, and `watch` expires it. This means more `match.ts` edits (the
spectators map, `watch`, `reclaim`) in lane A's file. Not worth it unless the owner wants spectating to survive a
reload.

## 2. BT02: places owed count once (no protocol change)

**Cause.** The cap check counts the wrong things. The browser counts `kind === 'human'` + spectators, so a held body
(a bot playing a dropped or idle player's place) doesn't count. The dedicated server counts connections. A newcomer
gets the held place's room, then `reclaim` returns the original owner without a check. `seatJoin` has the same gap
for an idle (afk) friend.

**Fix.** Use one count, "places taken" = active players + held places (`isPerson`: human, or `away` of either kind) +
spectators. Do this in three spots: the browser hello, `seatJoin` and the server's map-cap line. `reclaim` stays
exempt, because the place is owed. That makes the newcomer the one refused ("match full"). When a hold runs out
(`release`), the place counts as free again, so the next newcomer gets in. The upload cap (`BROWSER_HOST_MAX_GUESTS`,
the server's `maxPlayers`) stays a count of connections. That is what it limits, and N07 already handles same-key
handoffs at that cap.

`isPerson` already exists in `match.ts`. The fix exports one small helper beside it
(`placesTaken(match)`) and doesn't touch the hold, reclaim or watch logic. Tests to add with the fix: admitted after
expiry, a connected spectator counting, a second local seat, both departure orders.

## 3. MV01 and MV02: map-reader capability (PROTOCOL CHANGE: owner's review)

**Cause.** The hub lists by `PROTOCOL_VERSION` only. The hello carries no map-reader capability. Both hosts seat the
guest (a bot's place taken, a roster entry, N07's handoff of an old link) before the guest finds out, from the
welcome's map, that it can't read it.

**What the host sends.** The host keeps its map migrated to its own `MAP_FORMAT_VERSION`, and that is the
`formatVersion` in the welcome. "The format actually sent" is `this.map.formatVersion`, compared as such. The tag or
menu version is never compared.

**Protocol additions (all optional fields; `PROTOCOL_VERSION` stays 5):**

1. Hello gains `mf?: number`: the newest map format this build reads (its `MAP_FORMAT_VERSION`). Both senders
   (`peerLink.ts`, `netTransport.ts`) send it. The parser (`clientMessages.ts`) keeps it when it is an integer from 1
   to 9999. Today's hosts drop unknown fields, so a new guest still joins an old host as before.
2. A new refusal reason with a stable prefix, e.g. `MAP_FORMAT_REASON` = `"map format v79 needs a newer game"`,
   followed by the menu wording: "This host runs a newer map format (v79; your game reads up to v78). Reload the page
   to update, or pick another game." The server closes with a new code, 4013 `format`. Old clients show any reject as
   "Disconnected: <reason>" and go to the menu, so they get a clear message without any client change.
3. Listings (`LobbyListing`, the server's `/info`) gain `mf?: number`, the format the game sends. The game browser
   shows a listing with `mf` above its own reader as "Needs a newer game version" (greyed, Join disabled) rather than
   hiding it, so the player knows to reload. The hub only validates and passes the field on. A listing without `mf`
   (an old host) is shown as today.

**Where the check sits.** In both hosts the check goes right after the protocol check, before ban, cap, N07's
old-link lookup and any seat: `if (guestReads < sent) refuse`. That ordering makes MV02 (with `mf`) fall out for free,
because an incompatible replacement is refused before N07 retires the old link. The old link stays, and only one owner
is left after a compatible handoff (N07's existing tests).

**Older guests that send no `mf` (policy, the owner's choice; recommended A):**

- **A. Bounded inference (recommended).** Every build without `mf` predates the build that introduced it, so its reader
  is at most `MF_INTRODUCED` (a constant: the `MAP_FORMAT_VERSION` of the build that ships `mf`). When the host sends a
  format above `MF_INTRODUCED`, an `mf`-less guest certainly can't read it: refuse it before the seat with the same
  clear reason. When the host sends `MF_INTRODUCED` or less, the guest may or may not read it, so keep today's
  behaviour (admit; the guest validates). This is exact for every format bump after `mf` ships, keeps every
  compatible older client working, and needs no probe.
- B. Treat absent as unknown, always admit (today's behaviour). Simplest, but MV01 stays open for every old client.
- C. Bump `PROTOCOL_VERSION` to 6. That refuses all old clients, including compatible ones. It breaks "preserve
  compatible older clients", so not recommended.
- D. A format-only probe before the seat. Old clients don't know any new message, so a probe can't be answered by the
  clients it is meant for. Not possible.

**MV02 for older guests (A's "unknown" band).** A same-key replacement with no `mf`, at a host format of
`MF_INTRODUCED` or less, can still fail after it is welcomed. Option: a provisional handoff. The new link is welcomed
into the same slot, and the old link is retired only when the new one sends `ready` (it has loaded the map). If the new
link closes first, the old one plays on. That is about 30 lines per host plus tests. Recommended as its own small
landing after MV01, or skipped: once the next format bump lands, that band is empty.

**Acceptance checks to add:** a changed build on tab reload (new `mf` takes the place over); a rollback with an open
tab (an older build's tab with the same key is refused, the open tab keeps playing); the listing label; `mf`-less
guests above and at `MF_INTRODUCED`.

**Order against map format reservations.** Main is at **v78** (43d6a48f: lane A's train landed v77, passages,
and v78, match defaults). The next reserved bump is **v79 (waterfalls)**. Every format bump makes MV01 bite, because
each one splits players into "updated" and "not yet". **`mf` must ship while main is still at v78
(`MF_INTRODUCED = 78`)**, so that v79 and every later bump meets guests that are either refused cleanly or admitted
correctly. **Tabs on v76 or v77 builds are already uncovered against v78 hosts:** they send no `mf`, they sit in the
"unknown" band (at or below 78), and they get today's failure (welcomed, seated, then "invalid map"). Nothing can fix
that from the host side; it ends as those tabs reload. MV03's client fix only helps builds that have it. If v79 lands
before `mf`, `MF_INTRODUCED` becomes 79 and v78 tabs join that uncovered group for one more bump. Ask the map-format
owners (lane A, and the terrain and MapMaker sessions in HANDOFF) to hold v79 until MV01 lands, or accept that one
bump uncovered.

A later refinement, separate and not needed now: many bumps are identity migrations (optional new fields). A map
could carry the lowest format that reads it ("min reader"), so an older guest could still join a map that uses none
of the new fields. That needs the validator to accept the newer number and is a map-format decision, not admission.

## 4. MV03: a format failure is terminal (no protocol change)

**Cause.** `afterLinkEnds` treats any end while `rejoining` or `following` as temporary. The session exits on
`invalid map: map format vN is newer than this game supports (vM)` with no `how`, so the reload path retries for
`RECONNECT_FOR_MS` (15 tries, "your place there has gone"). The follow path retries for `FOLLOW_TRAVEL_MS`
(27 tries, "the host changed map (couldn't get back in)").

**Fix.** In `rejoinPolicy.ts`, `formatReason(reason)` matches the local reader's error and, once section 3 is in, the
host's `MAP_FORMAT_REASON`. `afterLinkEnds` returns `menu` for it before the `following` rule. `leaveMessage` returns
"This game runs a newer map format (vN; yours reads up to vM). Reload the page to update." Transport failures keep
retrying, and N07's replaced and full rules are unchanged. main.ts needs no change, because `leaveMessage` is already
consulted.

**Widened (OLD-PAGE-PIECE, 2026-12-22): any map this page can't open is final.** A new prop, kit piece or tile comes
without a format step, so a page opened before that release reads the map's format but not the piece: `invalid map: prop
… uses unknown model "…"`. That was retried like a lost link (seated and gone again each time), and a first join said
just that. `badMapReason` (it was `formatReason`) now covers every `invalid map: …` of the welcome, and `leaveMessage`
says "This game's map has something your page doesn't know yet. Reload the page to update."; a newer format keeps its
own line with both numbers. What was unknown goes to the console. No protocol change. It only helps pages that have it,
so it ships a release before the first new pieces.

## 5. Shared files and lane A

- `packages/shared/src/sim/match.ts` belongs to lane A (BT03's tie-break and score ledger near `remove` and team
  totals, and HC01/HC02 host continuity in `BotFiller.restore` and the checkpoints). Lane B's edits there stay to two
  spots, claimed in HANDOFF first: `BotFiller.hold`'s no-body branch (BT01, about 3 lines) and a `placesTaken` export
  beside `isPerson` (BT02, about 6 lines). No hold, reclaim, watch or restore logic changes.
- `matchHost.ts` and `server.ts` hello paths: N07's, landing first. These branches build on it.
  `matchHost.ts` also takes HC01/HC02 changes (checkpoint and successor), but not in the hello path.
- `protocol.ts` and `clientMessages.ts`: only additive (section 3). `docs/MULTIPLAYER_PROTOCOL.md` gets the hello
  field, the reason and close code 4013, and the listing field.

## 6. Sizes and landings (small, separate)

| Landing | Parts | Code lines (approx.) | Tests | Protocol | Depends on |
|---|---|---|---|---|---|
| 1. MV03 | `rejoinPolicy.ts` | 15 | flip 3, add 1 | no | N07 |
| 2. BT01 | `match.ts` `hold` | 5 | flip 5, add reconnect and replace cases about 30 | no | N07 (tests) |
| 3. BT02 | `match.ts` helper, `matchHost.ts` (hello, `seatJoin`), `server.ts` cap line | 20 | flip 5, add expiry, spectator, seat about 60 | no | 2 (same count) |
| 4. MV01 + MV02 | `protocol.ts`, `clientMessages.ts`, `peerLink.ts`, `netTransport.ts`, `matchHost.ts`, `server.ts`, `rejoinPolicy.ts` (prefix), MULTIPLAYER_PROTOCOL.md | 70 | flip 4, add reload, rollback, `mf`-less above and at bound about 80 | **yes, optional fields** | owner's yes; before v79 |
| 5. Listing label | `lobby.ts` (shared and server), `hub.ts`, the game browser card, `/info` | 40 | about 30 | yes (optional listing field) | 4 |
| 6. (optional) MV02 provisional handoff for `mf`-less guests | `matchHost.ts`, `server.ts` | 60 | about 60 | no | 4 |

Landings 1 to 3 are fixes for lane A's daily batch, or each can land alone. Landing 4 is the urgent one for ordering
(before v79, waterfalls), as soon as the owner agrees to the optional `mf` field and policy A.

## 7. The other direction: a host whose page is older (lane A, 27 Dec 2026, with map format v80)

**Asked for** with the approval of v80 (GPT's list, 27 Dec 13:01 UTC): a clear refusal for incompatible versions in both
directions before play. Until then a page newer than its host's opened the host's map, brought it to its own format and
played: a wall, a door or the number of a part may not be the same in both formats, so what the guest saw and what the host
reckoned with could differ, and nobody was told.

**Where.** The guest's own page, at the welcome (`session.ts`; `welcomeRefusal` in `rejoinPolicy.ts`): the welcome's
`map.formatVersion` is the host's `MAP_FORMAT_VERSION` (section 3), and one below this page's own ends the visit before
anything of the match is made here. Old hosts can't check this (they let a newer guest in and always will), so no host
changes and no message does. The guest holds its place for the moment between hello and leaving.

**Final,** as a map this page can't open is (section 4): on the first join, after a dropped link or a reload (a page reloaded to a
newer version while its match runs on an older one), and at the host's next map. The menu says "This game's host runs an
older version. Ask them to reload their page, or pick another game."; of a dedicated server or a Host Service, which has no
page, "This server runs an older version of the game. Try again later, or pick another game."

**In the games list** a listing whose `mf` is below this page's own is marked "Host on an older version" (or "Server on…") and can't be
joined, as one above it is ("Needs a newer game version"). A listing without `mf` is shown as before: the welcome tells.

**What it means at a release with a new map format:** games that were open before it take no page loaded after it, until the
host's page is loaded anew; a Host Service, until its owner updates it. A release without one splits nobody.

Tests: `client/test/rejoinPolicy.test.ts` ("a host whose page is older than this one").
