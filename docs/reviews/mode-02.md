# MODE-02: Capture the Flag, Fort Wars and King of the Hill

**Status: PAUSED at the first finding, 2026-12-23.** `wip/review-mode-02` (a helper of lane B's lead) claimed this report first, at 00:56 UTC. The full MODE-02 report is that writer's unless the owner decides otherwise. This page is not the complete review.

- Base: `main` 0405fcfc8. Brief: `docs/audits/gpt/MASTER.md` on `wip/gpt-engine-audit` at 0097077e3 ("Game mode polish", "Mode worker briefs").
- Method: source, stored results and existing notes only. No game, test, build or bot run was made for this review.

## First finding: CTF never tells a carrier why they can't score

**Demonstrated in source.** A capture needs your own flag at home (`packages/shared/src/sim/modes/ctf.ts:245`). A carrier whose own flag is away sees the same `⌂ Home` marker as one who can score (`packages/client/src/game/modeHud.ts:301`), reaches the base, and nothing happens. The status line does say "Your flag: Taken" or "Dropped", but not that this blocks the score. The rule is written only in the menu's mode tip (`packages/client/src/frontend/frontEnd.ts:447`).

**How often it matters.** In the stored 180 s scorecard (76 CTF runs, bots only), both flags were being carried at once for 10.8% of match time. In 7 runs one such spell lasted 30 s or more, the longest 143 s (Apex Ring, seed 1); 4 of those 7 runs had no capture.

**Smallest change.** In `modeHud.ts` `frame()`, while the local player carries and their own flag isn't home, the base marker reads "Get your flag back first" in place of "Home". Text only: no rule, bot or protocol change, so it stays inside the owner's "no further capture lever now" (2026-12-13). Effort S, lane B.

**Accept when** a unit test on `ModeHud` shows "Home" with the own flag home, the new text with it taken or dropped, and "Home" again on its return, for each split-screen view's own team.

**Disproved if** some other in-match cue already states the rule to a carrier. I found none in `modeHud.ts`, `sessionAudio.ts` or `hud.ts`.
