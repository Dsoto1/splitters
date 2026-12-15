# Host migration and match continuity

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · 15 December 2026

**A fresh handoff can change who wins.** In Capture the Flag the correct time reappeared but sudden death switched off. In Team Deathmatch the leader changed without another point being scored. Prioritize the overtime fix and add a migration case to the existing team scoring work.

## HC01 · P0 · Capture the Flag loses overtime

A tied ten-minute match entered its [120-second overtime](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/GAME_MODES.md#L180-L196). Transfer immediately with both flags home. Both copies showed 120 seconds and 0–0. The original ended the round when Tide captured. The successor recorded Tide's capture and kept playing at 0–1. Two subsequent Embers captures and an accelerated clock expiry gave Embers the win instead.

In a second fixture, overtime had one second left. Embers had carried the flag for 121 ticks and Tide for 120. The checkpoint stored 2.02 and 2 seconds and restored **both tick counts exactly**. After 60 ticks the original awarded Embers the win on flag time. The successor started a new 120-second overtime.

[The checkpoint](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L1131-L1145) contains the displayed clock and phase `playing`. [Resume](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8771-L8784) resets the mode and uses those seconds as regulation time. [CTF](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/modes/ctf.ts#L109-L165) clears `overtimeEnd`, which controls both sudden death and the tie-break. An ordinary 0–1 lead with one second left produced the same winner on both hosts.

**Simulation and host owners.** Preserve whether the clock belongs to overtime and restore its remaining duration after age adjustment. Require one end event on the next capture, or the original tie-break on expiry, including when takeover consumes the last second. Repeat across a second migration. A tied regulation checkpoint must still start overtime exactly once. Confidence is high in both failures.

## HC02 · P0 on main · Team Deathmatch reassigns earlier points

Three people started on Embers, Tide and Embers, with individual scores 1, 6 and 6. Moving the third person to Tide through an accepted switch and respawn left the old host at **7–6**. Immediate takeover gave **1–12** with the same people, team assignments and personal scores. One second later, without new points, the original awarded Embers the win and the successor awarded Tide the win.

[Switching](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L2360-L2372) banks the player's earlier contribution on the old team. [Team totals](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L1659-L1666) use that bank and the player's baseline. Main [saves team scores only for objective modes](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L1131-L1144). Without a switch, 7–6 survived along with both party tags, the players' sides, one death, two assists and three objective plays. Confidence is high for the main fixture.

**Verify the existing lane A change.** [The branch writer](https://github.com/Dsoto1/splitters/blob/e9e42fc806b105d21529ed0de895ed140c7aa801/packages/client/src/game/matchHost.ts#L1131-L1145) includes the ledger and [the reader](https://github.com/Dsoto1/splitters/blob/e9e42fc806b105d21529ed0de895ed140c7aa801/packages/shared/src/sim/match.ts#L8928-L8948) restores it. This was source review only. After integration replay a switch that occurs before the team lock, score through real match events and require identical final totals and winner. Recheck older peers because [an older successor ignores the ledger](https://github.com/Dsoto1/splitters/blob/f1598c7bceb729516e37b1fae5923b88706fdbc7/docs/MULTIPLAYER_PROTOCOL.md#L819-L820). Coordinate with [the original match integrity findings](HUD.md).

## HC03 · P1 · A failed rejoin can trigger takeover without confirming host loss

The [documented rule](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/MULTIPLAYER_PROTOCOL.md#L449-L455) requires two reports that the old code is gone, three seconds apart, after a dropped link. [The retry function](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/handoff.ts#L142-L164) can also stop on a refusal. [The controller](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L938-L969) checks for success after trying again, then proceeds with a fresh checkpoint even if the last failure was inconclusive.

| Scripted result with a matching standby and fresh checkpoint | Controller called takeover |
|---|---|
| Successful first or second join | No |
| Code gone twice | Yes |
| Full response on the first join | Yes |
| Code gone, then a five-second timeout | Yes |
| Code gone, then full | Yes |

The full response came from [the host handler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L896-L904) with ten occupied guest connections supplied in memory. The [session rejection](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/session.ts#L3251-L3254) and [join controller](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L905-L926) passed it to the retry logic. Confidence is high in this control flow. Whether it leads to simultaneous live matches remains unverified.

**Browser host owner.** Keep an explicit goodbye separate. On drops require both absence confirmations and recheck checkpoint age afterward. Test the table with two real browser hosts under controlled disconnects and require a single continuing match. Coordinate with [full-host rejoin](ARCH-RECOVERY.md).

## HC04 · P1 · A late capture can fall between checkpoints

Take a 0–0 checkpoint with 12 regulation ticks left. Tide takes and captures over the next two ticks. Simulate a drop immediately after that event and two code-gone responses three seconds apart. The uninterrupted match gave Tide the win ten ticks later. The older checkpoint restored 0–0 with one second left and then went into overtime. A checkpoint made after the capture retained the lead and winner.

This is a **rollback window** in [periodic saves](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L1065-L1070), separate from HC01. [Goodbye](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/localTransport.ts#L237-L249) carries no final checkpoint. Confidence is high in the observed state difference. Delivery of that particular capture to other players was outside this test.

**Host owner.** Refresh on scoring and round transitions. For orderly exits verify that the successor has the latest result before leaving when feasible. Test drops immediately before and after receipt. An abrupt failure can still lose changes that never reached the successor.

## Clock, party and vote controls

- [Age](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/peerLink.ts#L458-L461) starts at receipt. With 60 seconds displayed, ages 0, 2.25 and 30 seconds restored 60, 58 and 30. Age 30.001 and a wrong map both prevented takeover. Untimed play stayed untimed. [Timed play](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L642-L651) retained at least one second.
- An open 1–2 vote restored with nine of twelve seconds left after three seconds of age. The majority won. For a 1–1 tie, [the current host](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L744-L766) broke the open tie. A result already closed by the old host retained its winner and reason. A ballot aged past closing settled on the first tick.
- [Documented exclusions](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/GAME_MODES.md#L150-L157) matter. Omitting one spectator turned a 1–2 vote into 1–1 and the new host picked the other map in the tie. A closed result still kept the original winner. [Flags reset to base](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/MULTIPLAYER_PROTOCOL.md#L456-L464) as specified. A carrier's 61 accumulated ticks survived.

## Reproduction limits

Two fresh Node 24 runs matched on 31 assertions each. Use the [three-room test geometry](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/test/ctfOvertime.test.ts#L12-L41), seed 5 and a 60 Hz Match. Set scores and near-expiry clocks directly. Place players at each flag in turn and use real simulation steps for captures and endings. Serialize MatchHost.checkpoint through JSON and the peer checkpoint handler. Run the app's join and takeover methods in isolation with a synthetic clock, screen and signaling outcomes. Stop at the local launch request and apply its restore object to a fresh Match using [the host's restore sequence](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L336-L342). Reclaim held players by checkpoint key before comparing scores.

These tests exercised isolated TypeScript logic. They did not launch gameplay, time performance, contact a broker, test travel to the next map or measure incident frequency.
