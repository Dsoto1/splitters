# Match endings and same-tick fairness

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Tested main `3a2b25e9`](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1)

**Fix ME01 first.** The final TDM board showed Embers 41–40, the banner named Tide and the career summary gave Embers a loss. Reversing slot assignments preserved the score and changed the winner. This is a result consistency defect. ME02 and ME03 expose choices about simultaneous events where the displayed and recorded outcomes agreed.

## ME01 · The score can change after the winner is declared

At 39–39 in TDM, three players crossed the fall boundary on the same tick with recent enemy credit. All three credits appeared in the final scores. Only the first counted towards the decision and the career summaries. The analogous DM fixture started at 14–14.

| Final tick | Final board | Banner and career winner |
| --- | --- | --- |
| TDM, roles in slots 0, 1, 2, 3 | Embers 41–40 Tide | Tide |
| TDM, same roles in slots 3, 2, 1, 0 | Embers 41–40 Tide | Embers |
| DM, original order | R2 16, R1 15 | R1 |
| DM, reverse order | R2 16, R1 15 | R2 |

**Reproduce.** Use four human roles R0–R3, alternating Embers and Tide for TDM. Give R1 and R2 one point below the cap and everyone else zero. Set R0, R1 and R3 airborne at `killY + 0.01` with vertical speed −6. Seed current-tick `knockedBy` credit to R1, R2 and R2 respectively. Queue one neutral input each via `queueInputs`, then call `step()` once. The score events in original order were R1 over R0 → `round_end` → R2 over R1 → R2 over R3. R2's career increment was zero kills. Reversing input submission alone changed nothing. Two reciprocal falls also yielded a named winner on 15–15 and 40–40 boards. A single fall at the cap agreed across consumers. With three points left to the cap and the clock expiring, all three credits preceded the result and the higher score won.

The [actor loop](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2589-L2592) continues through the tick. A [fall](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L4238-L4239) with [recent credit](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L4688-L4695) enters [kill scoring](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L7846-L7867) directly. The [limit check](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L7912-L7914) closes the round immediately. [Repeat decisions are suppressed](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8583-L8614) while later credits still change [snapshot scores](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9371-L9377).

**Acceptance.** Use one boundary for scoring and deciding the winner. Either freeze all subsequent scoring at the first valid finish or resolve the complete tick before declaring the result. In both orders require exactly one terminal result, no later score changes, and matching board, winner and per-player tally deltas. Include the single, reciprocal and three-fall cases in both modes.

## ME02 · CTF slot order can decide a match at either deadline

| Same-tick touches | Carrier processed first | Other player processed first |
| --- | --- | --- |
| Last regulation tick, trailing 0–1. Teammate returns the home flag elsewhere as the carrier reaches base | Return only, 0–1 loss | Return then capture, 1–1 into overtime |
| Last overtime tick, 0–0. An opponent touches the home flag as the carrier arrives | Capture then theft, 1–0 win | Theft blocks capture, 0–0 loss on flag time |

Both directions reproduced for both teams. Switch the Embers carrier between slots 0 and 2 against Tide 1, or Tide between 1 and 3 against Embers 2. Put the carrier and thief 0.4 m to opposite sides of home base. Begin overtime via the regulation tie, give the opponent two prior seconds of carry time and set overtime expiry to the next tick. For regulation, take both flags, drop the home flag through a status death at (8, 0, 0), then move the carrier home and their teammate to the drop on the deadline.

The [slot list](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L1868-L1870) supplies a [single loop for returns, thefts and captures](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/modes/ctf.ts#L190-L215). Each carrier gets one check. An earlier return, or an automatic return due that tick, allowed the equalizer in all four arrangements. An automatic return due one tick later failed to equalize. An earlier theft blocked all four captures. Without that challenge all four scored. The [overtime rules](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/modes/ctf.ts#L116-L154) also passed the separate controls for a one-tick carry advantage despite fewer kills, equal carry with a kill lead and exact draws. A 2–2 regulation capture ended 3–2.

**Decision and acceptance.** Specify whether same-tick defensive returns and thefts take effect before capture eligibility. Recommend resolving both before checking carriers, then running the clock and tie-break. Mirror slots and colors and require identical outcomes for the same roles. Keep the earlier and later deadline controls.

## ME03 · Reciprocal status at the cap favors the later victim slot

Seed both opponents one point below the limit, each with 0.01 health, no protection and a final burn tick credited to the other. The [status pass](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L7624-L7636) visits victims in slot order. After the first score [damage stops](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L7734-L7736). Reversing the roles flipped the winner in DM and TDM. With three points left and time expiring both scored, both drew and the banner read “Round over.”

**Decision and acceptance.** Treat this as a policy question alongside ME01. If the whole tick counts, require both credits and a draw in these symmetric cases. If the first event wins, document how equal-time events are ordered and apply that cutoff consistently to falls as well. No independent career or HUD defect reproduced here.

## Scope and evidence

2026-12-15 UTC · Node 24.22.3 · [`3a2b25e944c39a076ad95b14a5716018caf7daa1`](https://github.com/Dsoto1/splitters/commit/3a2b25e944c39a076ad95b14a5716018caf7daa1). Isolated shared `Match` fixtures, seed 5, three adjoining `core.room` tiles, flag bases at (−1, 0, 0) and (17, 0, 0), four fixed humans, default scoring, 900-second regulation with clocks moved to the tested boundary. 98 executions including mirrored and repeated controls. Positions, prior credits, effects and timers were seeded. No roster changes, host migration or live play.

Fed the [final snapshot](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9391-L9400) through the actual [HUD board](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hud.ts#L1641-L1711), [winner assignment](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3734-L3738) and [status text](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hud.ts#L1100-L1119) extracted into a Node harness with stub display elements. Replayed [session event order](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3429-L3452) through [CareerTally](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/careerTally.ts#L106-L117) for each slot with 60 seconds of eligibility. Only the final tick contributed to career deltas. The [tally stops after finish](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/careerTally.ts#L59-L65). These checks establish deterministic boundary behavior and summary inputs. Rendering, persistent writes, live incidence and deployment remain untested.

**Later main, source review only.** The [delta through `43d6a48f`](https://github.com/Dsoto1/splitters/compare/3a2b25e944c39a076ad95b14a5716018caf7daa1...43d6a48fc7054d708ec0a5efc022886d4926d456) left `match.ts`, `modes/ctf.ts` and `careerTally.ts` unchanged. Edits in `rules.ts`, `session.ts`, `hud.ts` and `scoreBoard.ts` added team emblems and short labels. The score arithmetic and result selection examined here were unchanged. All fixture observations above remain pinned to `3a2b25e9`.
