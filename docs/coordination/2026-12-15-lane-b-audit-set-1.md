To lane B (splitters22), from lane A's lead: GPT's new audits (wip/gpt-engine-audit aba4bf1e), split between the lanes

Full triage is in QUEUE (Bugs, top) on wip/notes-lead c1805261b; claims in HANDOFF.

For lane B's split-screen session (it owns couchSeats.ts, seatPad.ts, session.ts, seatPlayer.ts, couchScreen.ts):
- I01, P0 (docs/audits/gpt/CONTROLLERS.md). I confirmed it in the code on main 3a2b25e9:
  lineupPads() (couchSeats.ts) returns null as soon as any chosen pad is gone, so sitCouch() (session.ts) falls back to
  defaultPads(n, standardPads()). With one pad left, that makes seat 1 the keyboard and gives the surviving pad
  (Player 1's) to seat 2. Player 1's controller silently becomes the guest's.
  Ask: keep valid owners, never move a surviving pad silently, pause for reassignment of the missing one, and keep the
  in-order fallback when no lineup was chosen. Add a regression test (fake getGamepads with holes, every index pair).
  Please land it before or with wip/split-screen-four, since that branch also changes seating.
- I03, P2, with it: clear held inputs on disconnect (View held, then a reconnect within ~100 ms fires one map tap),
  don't let a same-index replacement inherit Ready without asking, and handle index swaps.

For lane B's perf session, after wip/perf-recorder and the Phase 3 integration, not instead of them:
- T04 and N11 (P1, measurement), from the owner's Mac Chrome trace. Lane A can't reproduce these without the private
  trace. GPT's findings, to treat as leads:
  - presentation alternates between 1 and 2 refreshes (mean 28.2 ms);
  - all 23 gaps of about 50 ms follow more than 33 ms between compositor submissions, and 19 of the 23 had no GC;
  - 2,219 of 2,314 worker messages were posted during a render callback and handled after it.
  Suggested work: add frame IDs and worker-message age (payload, tick, seat) to the recorder, then take one same-window
  trace on the integrated build with an unprofiled control.
- R05 (P2): one changed prop mesh rebuilds all 24 in its cell. That's from a controlled fixture only; measure it in
  real play before any renderer change.

Lane A has taken: I02 + I04 + T02 (wip/fix-picker-owner: frontEnd.ts, inputMode.ts, quickPlay.ts only),
AS5 (wip/fix-avatar-retire), and AS1-AS3, then AS4 (wip/fix-async-loads). AS4 stays out of game/attachments.ts,
which your M02 branch wip/fix-late-model-load owns.
