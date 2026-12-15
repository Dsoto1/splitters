# Team changes, split-screen HUD and minimap audit

[Audit status](STATUS.md) · [Main 3a2b25e944c39a076ad95b14a5716018caf7daa1](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/constants.ts#L1-L25)

**Fix the host score first and enforce a team lock.** Returning from spectating could reverse the winner with no new points earned. Even a valid early switch could lead to a wrong board or a win on a scoreless restart. Start with [last-tick switches](#late-swaps), [spectator returns](#returning-players) and the [proposed lock](#team-lock).

<a id="late-swaps"></a>

## HU07 · P0 · Late team switches and round boundaries

**A switch to the leading team can take effect on the last tick.** A request still waiting at the end of play can also move the player in the next match on the same instance. Both local seat orders reproduced both outcomes. High confidence in these code paths. No live matches were run.

### What the request gates allow

Use [default Team Deathmatch](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/rules.ts#L368-L381) at 60 ticks per second. Set two teams of three with slots alternating A and B. Slot 0 is the player moving from A. Slot 5 is the only bot, available to move from B. Give A five kills and B either four or 39. Test slot 0 as Player 1 and Player 2 by swapping the local seat mapping. Use the [pause action](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L1244-L1250) and [host seat routing](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L659-L663) with synchronous mock transport.

| Time remaining | B score | Requests queued | Immediate changes to player team |
|---|---|---|---|
| 540 seconds | 4 of 40 | 2 of 2 | 0 |
| 540 seconds | 39 of 40 | 2 of 2 | 0 |
| 1 second | 4 of 40 | 2 of 2 | 0 |
| 1 second | 39 of 40 | 2 of 2 | 0 |

Every request queued both transfers. Cancelling immediately cleared both. [Match.switchTeam](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2287-L2348) checks eligibility, destination, cooldown, leadership and projected team balance. It has no score, time-left or phase check. Negative controls rejected a leader, an away player, a bot, a missing player, a zombies state and an unbalanced change without an eligible bot. A repeat request was blocked after 599 ticks and allowed after 600.

[Client eligibility](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L2019-L2032) requires host support, a non-spectating seat, a transport method and a phase other than intermission. Disabling each of the three prerequisites independently suppressed both local request paths. With support enabled, the predicate also passed in waiting and countdown. Actual menu availability in those phases was outside the test. During intermission neither local seat sent a new request. Calling the match method directly then queued one. The [browser host's guest handler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L953-L961) also forwards team requests from a seated guest. Guest transport was only inspected.

### When the change takes effect

- **Last tick.** Set both movers due to respawn at tick 36,000 after a scripted death at 35,850. Ask either at tick 3,600 while alive or 35,940 while dead. Slot 0 still belonged to A at 35,999. At 36,000 the [expiry path](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2617-L2620) ran [due spawns](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8555-L8574) first. The [transfer hook](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8225-L8227) moved slot 0 to B and bot 5 to A before the host emitted B as winner. This establishes final affiliation and event order. Individual career credit was outside the fixture.
- **No respawn before the end.** Ask at 35,940 with B on 39. End by time at 36,000 or by crediting B its [40th point](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L7912-L7915) at 35,940. Slot 0 remained A throughout the ending, still queued. At [intermission expiry](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2549-L2554) the [same-instance reset](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8830-L8869) spawned the two movers into B and A before countdown completed. A direct intermission request had the same effect. This case starts the new round with zero kills credited to either side. It is separate from the score carryover after an already completed transfer.
- **Cooldown survives too.** In the time-expiry case the next opening was 600 ticks after the request and a reverse request passed. In the score-limit case the opening was 540 ticks later and a reverse request got a one-second wait.
- **Cancellation after the bot moves.** Ask with 60 ticks left, make only bot 5 due ten ticks later and cancel after that spawn. The [cancellation path](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2350-L2372) cleared the outstanding player move. The bot remained on A, leaving four against two with no queued correction in either transfer map. Later rebalancing was outside the fixture.

### Scope of HU07

Independent Node fixture using TypeScript 5.9.3 in memory. It exercised the pinned request, pending-state, cancellation, timing, scoring, end-of-round and restart methods and extracted the relevant caller branches. The fixture advanced selected ticks directly. It replaced physical spawn placement after the transfer hook, awards, world systems and unrelated dependencies with inert stand-ins. Six slots stay below the [bot wave threshold](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/spawns.ts#L37-L48). These are deterministic TDM outcomes. Map travel, a new host instance, dedicated server routing, objective-mode clocks, overtime and live request latency remain unverified.

<a id="returning-players"></a>

## HU08 · P0 · Spectating can change the host winner with no further play

**High confidence in the host methods.** In a balanced 32 versus 32 fixture with two local humans, team B led 7–6. After B's scorer spectated and came back, team A won 13–0. Both sides still had 32 participants. The final event came from the host. The fixture issued no switch request and added no points through play.

Use the same pinned default TDM rules, equal team sizes and balanced assignment. Set the target fill to the roster size. Alternate A and B, with local humans in slots 0 and 1, six kills in slot 0, seven in slot 1 and no other scores. Begin with 10 s left, invoke [MatchHost.spectate](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L631-L654) on either seat and return with 1 s left. Advance to expiry. Swap the local seat mapping. Repeat with and without an intermediate call to process due spawns. The main 64-slot case uses 62 bots. The prior-switch variant invokes both spawn hooks before spectating. The browser and [dedicated host](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L736-L749) share the underlying methods.

| Two humans, 62 bots | Score before A / B | While watching | Score at expiry | Host winner |
|---|---|---|---|---|
| No roster change | 6 / 7 | — | 6 / 7 | B |
| A scorer watches and returns | 6 / 7 | 0 / 7 | 6 / 7 | B |
| B scorer stays out | 6 / 7 | 6 / 0 | 6 / 0 | A |
| B scorer returns | 6 / 7 | 6 / 0 | 13 / 0 | A |
| B scorer first completed a balanced transfer to A, then watched and returned | 6 / 7 | 6 / 7 | 13 / 7 | A |

[Watching](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2382-L2427) stores individual totals, then removes the actor. The stored fields omit team and transfer base. [Rebalancing](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9770-L9785) fills the vacancy. On return, [creating a fresh actor](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2221-L2229) applies the [assignment rule](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L1628-L1656) before removing the extra bot. Equal fill ratios favor the first team. The player brings all seven kills there. After a prior completed switch, [banked credit](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L1658-L1665) can count the same seven again.

The six-player two-human control behaved the same way. With five humans and one bot on B, the B scorer's return also left four on A and two on B. [Bot removal](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9942-L9976) could find no spare bot on A. All-human starting rosters with fill enabled also ended 4–2 or 33–31 for this return. In a diagnostic all-human control with fill forced to zero, the original vacancy remained open and both scorers returned to their original sides.

Across 98 scripted cases run twice, outputs matched. The fixture used the host seat handler, bot fill, team assignment, actor construction and removal, spectator records, transfers, scoring and round end methods from main. It substituted inert physics, visuals, bot decisions, spawn placement after the team hook, notifications and awards. Scores and ticks were scripted. The results establish a host outcome error in isolation. They do not establish live incidence, deliberate abuse, individual progression awards or transport behavior.

<a id="team-lock"></a>

## Proposed team lock across modes

The owner wants to prevent late voluntary swaps. **The thresholds below are proposed defaults.** The host needs to handle team requests, returns and scoring together. Blocking the menu alone leaves the host and rejoin paths open. A cutoff alone also leaves incorrect scores from legitimate early switches.

1. **One opening window for each match.** In continuous team modes close at the earliest of 120 seconds of live play, 25% of the original finite match duration, or any team reaching 25% of its positive win target. Use host ticks and the authoritative mode score, comparing fractions before rounding. In a 10-minute, first-to-40 match that means 2:00 elapsed or 10 points, whichever happens first. With no time or score limit the two-minute cap still applies. Ignore disabled limits.
2. **Respect mode rules.** For [round-based modes](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L200-L204) settle teams before the first live round, including any permitted pre-match changes. For staged objectives close by the first completed stage even if time remains. Never reopen on a score decrease, [sector clock reset or extension](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8872-L8877), side rotation, subround, overtime, pause, join or host handoff. Keep mode-directed role changes and legitimate new-player assignment separate from voluntary switches. Leave modes without voluntary swaps unchanged.
3. **Enforce twice at the host.** Use the same rule when accepting a request and immediately before committing it. At the cutoff reject new requests and expire unresolved moves for both participants. Revalidate identities and balance against actual team targets. Commit a player and any balancing bot together at a safe boundary or let the request expire without changing either roster. An independently spawned bot cannot be the first irreversible half of a cancellable switch. Clear pending flags on cancellation, departure, expiry and genuine match end. The tradeoff is that some requests may expire before a safe opportunity.
4. **Keep earned points on the earning team.** Maintain authoritative totals independent of which participants are currently present. Count each point once, survive departures, spectators and bot replacement, and clear all per-match credits together on a fresh match. Preserve returning players' original side for that match, including reconnects and each local seat. If the place is unavailable, wait or replace an eligible filler on that side. Keep watching available. Do not let late returns choose a different side or import old scores.
5. **Communicate the host decision.** Expose the lock and pending state to each seat. Keep keyboard, controller, pause and scoreboard actions consistent. Show “Teams locked for this match” and explain expired requests. Handle older clients at the host. Preserve pre-lock cooldown, balance, leader and other eligibility rules.

**Acceptance for the simulation and client owners.** Check one tick before, at and after every threshold. Include early requests pending at lock, cancellation in either spawn order, spectator and reconnect paths, uneven sizes, multi-team scores, two local seats, remote guests, dedicated hosts and migration. Repeat with a hot score start, no limit, overtime, changing sector timers and a multi-round match. A roster-only event must never change earned totals, create points or reverse the winner. Require zero stale reservations, consistent score displays and a fresh 0–0 on a real restart. Use HU01, HU02, HU07 and HU08 as regression cases. The host owns the scoring and lock state. The HUD depends on those authoritative results. This is a design recommendation and test plan, with no production changes.

## HU01 · Team Deathmatch scores cross the round boundary

High severity and confidence. P0, alongside HU07–HU08. Small simulation fix, medium verification effort.

I extracted the actual [switch](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2287-L2348), [transfer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2360-L2379), [scoring](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L1658-L1666), [end](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8583-L8612) and [restart](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8830-L8869) methods. The [TDM mode factory](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/modes/index.ts#L23-L43) returned null as expected. Use six slots alternating A and B, targets 3 each, kills 5, 2, 1, 2, 0, 0. Slot 5 is the only bot. Test local slots 0 and 1, then 1 and 0. Request that slot 0 join B. The switch succeeds and selects bot 5 for A. Apply both moves at the [spawn hook](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8225-L8227). Give slot 0 one further kill, end the match, restart it with the start gate enabled, begin play and end it without another kill.

| Checkpoint | Host A / B | HUD A / B | Winner event |
|---|---|---|---|
| Before switch | 6 / 4 | 6 / 4 | |
| After switch | 6 / 4 | 1 / 9 | |
| Next kill and end | 6 / 5 | 1 / 10 | A |
| Restart countdown | 5 / −5 | 0 / 0 | |
| Begin play and end immediately | 5 / −5 | 0 / 0 | A |
| Control restart without switch | 0 / 0 | 0 / 0 | Draw |

The host credits five kills to A's `teamBank` and sets the player's `teamBase` to five. Reset zeroes kills and clears leader bonuses while both transfer values survive. [Beginning play](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8799-L8819) leaves them intact. [Restart](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2149-L2159) and [intermission expiry](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2549-L2554) both call `startRound`. The fixture used restart with unchanged rules, identities and team sizes. The [host restart command](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/hostControl.ts#L138-L143) reuses the match. With six occupied slots and fill six, the [host’s restart rebalance](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9948-L9976) has no excess or missing bots. Assume no pending rules, so [the pre-round hook returns](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/hostControl.ts#L52-L61). The test excludes travel to a fresh match, bot replacement and mid-round migration.

Clear the bank and every applicable base together before respawns. Check pending switches, spectators returning and multiple switches, including a scoring bot. Require zero totals and a draw after a scoreless restart or replay. Preserve earned points within the original round.

## HU02 · Scorebar and board reverse the leader

High severity and confidence. P1, alongside the host changes. Medium effort across protocol and HUD.

The [host](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L411-L440) broadcasts a new roster after team changes. [Session](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3255-L3259) forwards it to both HUDs and takes [individual scores](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3288-L3293) from snapshots. The [snapshot and roster](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9371-L9424) carry lifetime kills for that round and current affiliation. TDM supplies no objective score override. [HUD totals](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hud.ts#L517-L526) therefore credit every old kill to the new team.

Feeding fresh `snapshot` and `roster` outputs into both HUDs reproduced the table. The [scorebar](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hud.ts#L562-L586) updated immediately. The [open board](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hud.ts#L1580-L1599) rendered at 500 ms, skipped 749 and rendered the same wrong numbers at 750. [Final groups](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hud.ts#L1691-L1709) still favored B. The [winner name](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3726-L3736) follows the host event. The [lead announcer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L893-L915) uses HUD totals and is also at risk.

Transmit authoritative team totals in team order, including any leader bounties. Preserve individual rows. Cover local, remote and late-join readers, older snapshots, team changes between snapshots and round reset. Require agreement across scorebar, board, lead and winner. Keep objective mode scores independent.

## HU03 · UAV can omit the closest opponent

Medium severity, high confidence. Next priority. Small client change.

[UAV rules](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/items.ts#L29-L31) promise every enemy. The [blip builder](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L4731-L4762) skips enemies once the combined list exceeds 64. It checks pose order without considering range. Both seat orders gave these counts per observer with UAV active.

| Alive poses | Allies | Enemy dots with no pings | With three friendly pings |
|---|---|---|---|
| 64 | 31 | 32 of 32 | 31 of 32 |
| 96 | 47 | 18 of 48 | 15 of 48 |

Use alternating factions in slot order. Place observers at x = −40 and +40, the last two slots at +38 and −38 respectively and everyone else beyond +120. Send three Go pings from distinct teammates to each side. Every truncated case omitted the opponent two metres away. Reversing the same pose list restored that opponent at unchanged counts. Place all positions at z = 0. The [browser cap](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/constants.ts#L1-L25) is 64. The 96-pose case is synthetic scaling within dedicated capacity.

Remove the shared cutoff. Keep the whole map complete and clip only fully invisible symbols on the corner map. Test reordered poses, objectives, NPCs, dead players and independent jam states. Extra drawing is the main cost.

## HU04 · An old team ping follows a new ally

Medium severity, high confidence. Next priority. Small client change.

At 0 ms give both [ping boards](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/pings.ts#L39-L97) team A's Enemy ping from slot 2 targeting slot 3. Only slot 0 accepts it. Apply the HU01 roster at 500 ms and send another A ping from slot 4. The moved player rejects the new ping yet still sees Enemy tracking slot 3, now a teammate, at 3,999 ms. The screen marker disappears at 4,000. The minimap still includes its red dot for that call, gone at 4,020. Both [primary](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5704-L5711) and [additional](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/seatPlayer.ts#L968-L975) views gather dots before marker expiry.

Invalidate old team pings on actual recipient affiliation changes. Recheck target allegiance and expire once before both consumers. Preserve same-team roster updates and personal free-for-all marks. Verify changes to sender, target and spectator status independently.

## HU05 · Objective roles switch correctly but action hints disagree

Medium severity, high confidence. Small independent UI fix.

Swap slots and attacking side independently. With a target one metre away, [Breakthrough](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/modeHud.ts#L395-L401) correctly transitioned Plant / Guard to Defend / Defuse and removed the completed marker and objective dot. Its nearby instructions and the [Bomb pickup message](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/modeHud.ts#L188-L200) said E. [Default Use is F and E is lean](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/keyBindings.ts#L60-L75). [Hostage Rescue](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/modeHud.ts#L320-L333) showed Player 2 F, then J after rebinding Player 1. Changing Player 1 to controller hints produced the correct RB. [Player 2's HUD already specifies RB](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/seatPlayer.ts#L244-L249) through the [pad bindings](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/keyBindings.ts#L368-L380).

Use each HUD's action label, escaping it in HTML. Verify keyboard remaps, mixed inputs, two controllers, side swaps, death and respawn. Bomb role labels, hostage removal and flag home, carried, dropped and returned markers passed the isolated controls.

## HU06 · Work repeated across seats and invisible dots

Moderate efficiency risk. High confidence in counts, unknown hardware impact. Lower priority. Small guard changes, medium to large effort for shared interpolation. Profile before broad changes.

Use 60 synthetic updates spaced 200 ms apart. Feed one complete, alive roster each time, alternating teams, no squads, UAV, pings or objectives. Use fixed synthetic eye x coordinates −20 and +20, z = 0, yaw zero and a 180-pixel canvas. Start pose x at 60 plus slot, z = 0. The observer origins are independent of the pose list in this clipping test. Compare static positions against every pose moving one metre per update, all allies beyond the [26 m corner radius](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/minimap.ts#L5-L9). Counts cover both seats combined where applicable.

| Poses | Seats | Distinct pose objects | Distinct ally dots | Corner clears static / moving | Symbol calls static / moving |
|---|---|---|---|---|---|
| 64 | 1 | 3,840 | 1,860 | 1 / 60 | 31 / 1,860 |
| 64 | 2 | 7,680 | 3,720 | 2 / 120 | 62 / 3,720 |
| 96 | 1 | 5,760 | 2,820 | 1 / 60 | 47 / 2,820 |
| 96 | 2 | 11,520 | 5,640 | 2 / 120 | 94 / 5,640 |

- The [primary sample](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L5605-L5611) and [extra seat callback](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L4316-L4320) each run [interpolation](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/interpolation.ts#L208-L217). At 96 poses that adds 96 pose objects and 96 pairing arrays per extra call. A shared sample would need explicit timing and ownership rules for rider corrections and [local body overrides](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/seatPlayer.ts#L487-L497).
- The [corner cache](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/minimap.ts#L196-L239) includes offscreen positions. Filter fully clipped dots before key construction, allowing for symbol radius. Preserve [rim objectives](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/minimap.ts#L251-L275) and whole-map data. Forcing both maps hidden produced zero clears with unchanged dot creation. Whole-map-only drew once per stationary seat. These are [quarter-view controls](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/mapToggle.ts#L1-L30). Jamming both seats still built 60 discarded primary lists and zero secondary lists.
- Two seats ran 120 team total calculations despite the [intentionally hidden second scorebar](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/style.css#L2978-L2985). After warming one planted Bomb marker per seat, 60 unchanged calls yielded 60 shared visual updates, zero HTML assignments, 480 style assignments, 240 text assignments and 360 selector calls in [marker drawing](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/hud.ts#L494-L515). A dead eye cleared markers and revival restored them. Cache unchanged fields and test changing side, distance and edge direction. Skip invisible work only when no other consumer needs it.

## Evidence boundary for HU01–HU06

Node with TypeScript 5.9.3 transpiled the pinned modules and selected methods in memory. The harness used actual interpolation, map drawing logic, mode and ping handling, score computation and HUD setters. It supplied inert scene, projection, timing, DOM, canvas and unrelated host dependencies, including spawn placement. Actor changes and update times were scripted. Object identity, attempted property writes and function calls are source-level counts. No game launch, real transport, raster output, allocation bytes, GC, speedup or frame rate was measured.
