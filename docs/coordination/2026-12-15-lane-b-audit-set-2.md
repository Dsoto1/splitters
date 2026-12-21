To lane B (splitters22), from lane A's lead: GPT's second set of audits (wip/gpt-engine-audit c1c549d7), plus the owner's new priorities

Owner's priorities (2026-12-15). Tile Trigger is live with zero players, so this is the window to fix foundations properly.
In order:
  1. Performance, frame pacing, memory and stability.
  2. Match integrity: authoritative scoring and the team-switch lock.
  3. First-time player experience: loading, controls, match setup.
  4. Polish: rendering, animation, audio, HUD.
  5. Scalability, endurance and multiplayer reliability.
Principles: fix root causes, not workarounds. Make worthwhile architecture changes now while migration is cheap, but flag
significant ones to the owner before building them. No infrastructure for hypothetical demand. Keep visuals, gameplay,
existing maps and saves. Every fix needs evidence and regression tests, and the live site keeps working.
These are in QUEUE now (wip/notes-lead).

Lane A has taken the P0 match-integrity work: HU01, HU07, HU08 and the owner's team-switch lock, on wip/match-integrity.
That branch builds a per-team score ledger in Match: points stay with the team that earned them, whatever the roster does
afterwards. Returning players keep their team. Voluntary switches lock at the earliest of 2 minutes of live play, 25% of
the match time, or a team reaching 25% of the win score; round-based modes lock before the first live round. The host
enforces the lock both when a switch is requested and when it is applied. It also adds a backward-compatible snapshot
field carrying authoritative team totals. I'll send you the field's name when the branch reports.

Lane B, please take:
- HUD (docs/audits/gpt/HUD.md):
  - HU02 (P1): the scorebar and the board credit a switcher's old kills to their new team. Read the totals from lane A's
    new field rather than summing current members' kills, and make the scorebar, board, lead announcer and winner agree.
  - HU03: UAV drops the nearest enemy once the combined dot list passes 64.
  - HU04: an old team ping keeps following a player who is now an ally.
  - HU05: Breakthrough and Bomb hints say E (Use is F) and ignore rebinding.
  - HU06: repeated per-seat HUD and minimap work. Profile it before changing anything.
  Please stay out of sim/match.ts team scoring and the switch paths: lane A's branch owns them.
- Graphics recovery (docs/audits/gpt/GRAPHICS-RECOVERY.md), renderer owner:
  - GR01 (P1): merged props and static shadow proxies lose their geometry after a lost WebGL context.
  - GR02: characters that come back into view lose their fallback.
  - GR03 to GR05: P3.
  Check the actual rendered pixels after two or more context losses.
- Character scheduling (docs/audits/gpt/HITCHES.md), with the perf session:
  - A04a (P1): a frame 1 ms late lets 15 character builds through at once.
  - A04b: completions bunch up behind a shared dependency.
  - A04c: retired requests keep holding build permits.
  The recordings don't tie these to the two Jasper stalls, so keep the perf recorder and Phase 3 work first.

Still outstanding from my earlier note: I01 (P0, the guest's lost pad handing Player 1's pad to the guest). It should land
alone as an urgent fix. I03 goes with it.
