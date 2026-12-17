# Review of GPT's three architecture audits (split-screen input, hosted multiplayer, startup)

Lane B perf session, 2026-12-15. Source: `docs/audits/gpt/STATUS.md`, `ARCH-SPLIT.md`, `ARCH-NETWORK.md`,
`ARCH-RECOVERY.md`, `ARCH-LOADING.md` on `wip/gpt-engine-audit` at 2749213d (read only; the audit branch is not
modified). Every audited file is unchanged between the audited revision 6842bdc8 and main at review time (6842bdc8).

**Verdict.** All three P0s are confirmed against main. N07 is a real P0. N03 and N09 are real defects, but the evidence
supports P1 and P2, not P0. Regression tests for N07 and N09 are on `wip/gpt-arch-tests`, written as `it.fails`. The
test passes while the defect is there; the fix turns it into `it`. N03's test needs the fix's seam and goes in with the
fix. Fixes go through their owners. None of this touches Phase 3: GPT's integrated-build checks of the recorder, body
culling, route fit and the texture clone.

## The P0s

### N07 · One player key, two connections: **accepted, P0**

Verified by reading `packages/server/src/server.ts` 592–665 and by test against a real server and real sockets.
`hello` checks `humans() >= maxPlayers` before it looks for the same key's old connection. Three outcomes:

1. **At a full host, a player whose link dropped can't get back in.** The server closes a silent connection only after
   20 s (`SILENT_MS`; longer for a loading or stalled page). A reconnect inside that window gets "server full". That is
   an explicit refusal, so the client goes back to the menu without retrying (`rejoinPolicy.afterLinkEnds`: a reject
   means menu). On a 16-person Host Service game, any network blip during a full match costs the player their place.
   Test: `packages/server/test/replaceConnection.test.ts`. On main the reconnect gets
   `{ reject: 'server full (2 players)' }`.
2. **A newcomer the host refuses still knocks out the player whose key it carries.** The old connection is retired
   (closed with 4010, its slot held) before `opts.admission` (the ban list) is checked. Found while writing the
   tests; GPT's report only says to "check eligibility before retiring the incumbent". The guest key proves nothing
   (`playerKey.ts`), so a banned person with someone's key can kick them. Test: same file. On main Alice's link closes
   with 4010.
3. **Two tabs of one browser trade the place back and forth.** The displaced tab gets 4010 "replaced by a new
   connection" after its welcome, so the session reports a lost link and retries (`afterLinkEnds` → `retry`). Test:
   `packages/client/test/rejoinPolicy.test.ts`, "a tab another connection replaced".

Kept by the tests: below the cap, the same key replaces the old connection in the same slot and the old one gets 4010.
The fix is one policy across server and client. Look for the incumbent first, then check eligibility (ban list,
address limit, join rate) before retiring it. A same-key handoff takes the existing place, even at the cap. The
displaced tab gets a terminal outcome, explains it, and doesn't retry. A genuine loss still retries. The browser host
(`matchHost.ts` 894–918) has the same capacity-first order and needs the same change. One open decision for the owner:
whether a full-host handoff takes the place at once (the proposal above) or waits for the old link to time out.

### N03 · A merged respawn loses the spawn facing: **accepted as a defect; P1, not P0**

Verified by reading. The session copies the host's facing only on a dead-to-alive edge it sees itself
(`session.ts` 3359–3368: `me.alive && !this.local.alive`; `seatPlayer.ts` 377–408 the same). `LocalPlayer.reconcile`
takes the new life's ID whenever the body is alive (`prediction.ts` 1117–1124), and the host accepts the input's facing
once the ID reaches the new life (`match.ts` 3829–3833). When the coalescer merges a burst spanning the whole death
(alive → dead … → alive), the session never sees the death. The input then carries the new life's ID with the old yaw,
and the host turns the fresh body to where the player last looked.

Why P1: the consequence is a spawn facing the wrong way, not lost input, a crash or lost data. It needs the page to miss
every snapshot of a death: a stall as long as the respawn delay, such as a hidden tab, a load hitch, or the owner's
1.45 s freeze with a short respawn. The split path today delivers every snapshot, so it's safe until N01/N02 change
dispatch. GPT is right on the order: **N03 is fixed before any change to snapshot dispatch** (N01/N02), and that
blocking order matters more than the severity label.

Fix direction: take the spawn facing when the private state's life ID (`me.lf`) differs from the one the predictor
last took, not on the alive edge; the same in `SeatPlayer`. Regression test: the snapshot handler touches about 60
session fields, so a module test needs the fix to give the "new life, take its facing" decision its own function. Test
it there with GPT's fixture: a solo burst of 96 snapshots, dead from 6 to 184, the new life at 186 with yaw 0.93; the
next input must carry life 186 *and* yaw 0.93; then the same two-seat case.

### N09 · A reused slot shows its previous occupant: **accepted as a defect; P2, not P0**

Verified by test (`packages/client/test/staleSlotPose.test.ts`), reproducing GPT's numbers exactly. The old occupant is
drawn at 180 m for snapshots 4–7, nobody for 8–11, and the new occupant is held for 12–14. Snapshots 12–14 draw the
slot at the old occupant's 180 m, and 190 m from 15. The cause is in `Interpolator.sample` (`interpolation.ts`
221–233): a held slot's search skips every frame without that slot, including frames where it was neither sent nor
held.

Why P2: only over 32 players (interest management), only when a slot is reused within the 2 s history, and for at most
three samples (≤100 ms at 30 snapshots a second). The ghost is drawn and the HUD and aim assist read it. Hits are
decided by the host's own history, so no damage goes to the wrong place. Small fix: a frame where the slot is neither
in `players` nor `hold` ends the search. The test also keeps the ordinary hold, where a held player stays drawn.

## The rest

| Finding | Verdict | Why | Proposed owner |
|---|---|---|---|
| N04 · Player 2 keeps predicting through intermission | **Accept, P1** | Read: `session.ts` 3245–3246 halts and resumes only `this.local`; `seatPlayer.ts` has no `halt`/`resume`. | Split-screen session, with N03 (same files) |
| N01/N02 · The seats message makes Player 1 reconcile every snapshot | **Accept (known since phase 1), P1, after N03** | Same as phase 1's N01; GPT's counts (32 / 1 reconciles in a 32-pair burst) fit the code. No time measured. | Split-screen session, after its couch stack (unchanged from phase 1) |
| N05 · The host's upload readout drops spectators | **Accept, P1 (measurement)** | Read: `host.ts` 400 shows bytes-per-connected-client × human combatants; a spectator keeps a slot but isn't a combatant; bytes of a client that left mid-window are dropped. | Lane A, with N07 (same server file) |
| L01 · The first-load benchmark finishes before the overlay lets go of input | **Accept as stated, P1 (measurement)**, not re-run | Test mode calls `finishBoot()` at once; the probe doesn't wait for the overlay's `.done`. | Lane B perf (me): perf tooling, after the current checks land |
| N08 · Retry deadline checked at scheduling only; listeners kept | **Accept as stated, P2**, not re-run | Plausible from the code GPT cites; no player-visible harm beyond a late retry. | Lane A, with N07 (same retry code) |
| N10 · The host's 32-input queue can drop predicted inputs silently | **Defer (diagnostic)** | A counter first, as GPT says; no change to either bound without a trace. | Lane B perf, with the T01 recorder fields |
| N06 · Upload sizing by recipients and density | **Defer (data, no defect)** | Useful sizing table; no action until hosting capacity is decided. | Owner / lane A hosting |
| L02 · 259 portraits decoded on the first menu | **Defer behind L01** | Needs L01's input-ready marker to measure. | Menu owner (lane A) |
| L03 · Direct St. Jasper's entry waits on Sandgate | **Defer behind L01**, small | Plausible; a cheap experiment once L01 measures it. | Lane A, `main.ts` (coordinate with reconnect changes in the same file) |
| L04 · A second size check for code loaded after the entry | **Defer, P2** | An advisory budget; no defect. | Lane A CI tooling |

## Order

1. **Now:** N07 (lane A, as an urgent fix: a player who can't get back into a full game; the owner decides the
   full-host handoff), with N05 and N08 if they're cheap in the same files.
2. **Next fix batch:** N09 (lane A; small, `interpolation.ts`).
3. **Split-screen session, before any dispatch change:** N03 then N04, then N01/N02 as planned.
4. **Lane B perf:** L01 after the current checks land; N10's counter with the recorder.
5. **Deferred:** N06, L02–L04.

Phase 3 is untouched: none of these files are in the recorder, body-culling, route-fit or texture-clone changes it
waits on.

## Regression tests added (`wip/gpt-arch-tests`, from main 6842bdc8)

- `packages/server/test/replaceConnection.test.ts`: N07. Below the cap the same key replaces (passes). At a full host
  the same key is turned away (`it.fails`). A refused newcomer knocks out the key's player (`it.fails`).
- `packages/client/test/rejoinPolicy.test.ts`: N07, client side. A genuine loss retries (passes). A deliberate
  replacement retries (`it.fails`).
- `packages/client/test/staleSlotPose.test.ts`: N09. An ordinary hold stays drawn (passes). A reused slot is drawn at
  the old occupant's place (`it.fails`).

Each `it.fails` fails today for the stated reason (checked by running it as `it`: "server full (2 players)", close
4010, `retry`, x = 180). When a fix lands, its `it.fails` starts failing, so the fixer must turn it into `it`.
