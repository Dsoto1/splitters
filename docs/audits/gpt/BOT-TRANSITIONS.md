# Bot replacement and live roster changes

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Main 3a2b25e9](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1) · 15 December 2026 UTC

**A new player could reverse the winner simply by taking a bot’s place.** Start with the Capture the Flag kill tie-break. Reuse lane A’s existing Team Deathmatch scoring work for its companion case. The two admission failures below also need separate controls because one refuses a valid arrival and the other admits too many.

## BT03 · P0 · A late join can change the winner

Start 2v2 with the host, two guests and one Tide bot. Give Embers one scoring event and the bot two through the [match’s kill and respawn paths](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L7846-L7884). Compare two fresh runs. With one tick left, either leave the roster alone or admit a fourth person. No more kills, switches, spectating or host migration.

| Mode | Control | New player replaces the bot |
|---|---|---|
| Team Deathmatch | Embers 1–2 Tide. Tide wins. | 1–0. Embers wins. |
| Capture the Flag at overtime expiry | Captures and carry time tied at zero. Tide wins on kills, 1–2. | Both remain tied at zero. Embers wins on kills, 1–0. |

The newcomer correctly starts with zero personal kills. [Removing the bot](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L1982-L2012) also removes its contribution from [team totals](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L1658-L1665). Independently, [CTF counts only current combatants](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/modes/ctf.ts#L134-L154) when breaking a tie. Both CTF end events explicitly gave `why: kills`. This alters the [published result rule](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/docs/GAME_MODES.md#L187-L196).

**Acceptance** · Preserve each side’s earned tie-break kills through roster changes. Require Tide to win all four cases, with personal scores still clean on entry. Verify that a capture and then greater flag time still outrank kills. Clear totals at a new round. [Lane A’s ledger](https://github.com/Dsoto1/splitters/blob/e9e42fc806b105d21529ed0de895ed140c7aa801/packages/shared/src/sim/match.ts#L1666-L1683) covers the TDM design, leaving objective modes to their own code. Source review only. Add this TDM regression to [HU01](HUD.md) and check CTF alongside [HC01–02](HOST-CONTINUITY.md).

## BT01 · P1 · A disconnected spectator still occupies the roster

In a browser host, one guest spectated and disconnected. No guest remained connected. The spectator still appeared after the idle check at 601 simulated seconds. The same guest returned as a player on another slot while the original spectator remained visible. Three such departures left the host with **zero guests and three stale spectators**. On a four-person map, both the returning guest and someone new received `match full`.

In the dedicated-server handler, the last human leaving while spectating left four bots and one stale spectator with zero connections. A returning guest also appeared twice. The dedicated server [counts connections](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L593-L603), so that single orphan did not consume a place in its map admission count. The [browser counts spectators](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L920-L934).

Both [browser close](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L987-L997) and [dedicated close](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L764-L776) call [hold](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9790-L9812), which returns immediately for a slot without a body. The [idle check](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9897-L9906) only removes connected spectators. Controls passed when a local spectating seat left or a still-connected spectator idled out. The [existing spectator test](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/test/spectate.test.ts#L59-L70) exercises explicit leave.

**Acceptance** · Release the spectator on link closure, or keep a bounded reservation that the same identity can reclaim. Repeat disconnect, reconnect and replacement of an old link. Require one entry per person and capacity restored on expiry. [N05](ARCH-NETWORK.md) concerns Host Service upload reporting. These are gameplay roster and admission checks.

## BT02 · P1 · A held place can put a 2v2 match over capacity

With the map cap and fill both four, a fifth person was refused on both hosts. Disconnect a keyed player, admit a different person during the 60-second hold and let the original player return. Both hosts accepted all five, leaving **3v2**. The dedicated connection limit was 16 so the four-person map cap was the deciding limit.

- In the browser host, dropping two guests and then joining two new people and both returning guests before the next simulation tick left **six humans, 3v3**, in both departure orders. Both returning players reclaimed their own bodies.
- An idle but connected guest also exposed the browser issue. After 91 seconds, one bot covered the inactive player. A [local seat](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L581-L596) joined. When the guest sent active input again the roster held five humans.

The [browser](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/matchHost.ts#L920-L934) excludes held bodies from its human count. The [dedicated host](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L664-L673) excludes disconnected players. Both allow a reclaim and [add a new human when no unreserved bot can yield](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L9734-L9747). [N07](ARCH-RECOVERY.md) covered replacing a connected link at the guest limit. The [N07 change](https://github.com/Dsoto1/splitters/blob/d428e22ee3e89640cc052599f0c92c623ed41c88/packages/client/src/game/matchHost.ts#L898-L935) still counts the same way at the browser map limit by inspection.

**Acceptance** · Count active identities and valid reservations once. Keep the [normal cap check](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/test/localHost.test.ts#L120-L139) passing. Reclaim the original slot, refuse an unrelated newcomer when all places are owed and admit one after expiry. Include AFK, a connected spectator and a second local seat.

## BT04 · P2 · Newcomers can inherit awards and callouts

A bot scored five times against the same opponent. With no change, it earned Longest Streak and Nemesis. After replacement, both [award lines](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/awards.ts#L157-L168) named the new player for five kills despite a personal score of zero. Separately, eliminating the newcomer triggered Revenge for a previous defeat by the departed bot.

[MatchAwards](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/awards.ts#L43-L61) indexes players and pairs by slot. [Round end](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/sim/match.ts#L8592-L8598) passes current slots, and the [HUD](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/awardsHud.ts#L65-L71) resolves current names. Check that a new occupant starts a fresh tally, pair history and revenge state. Keep the original person’s history when reclaiming their own held body. This is separate from the stale pose in [N09](ARCH-RECOVERY.md).

## BT05 · P1 · Two equal guest names can lose or exchange co-op scores

Use two distinct guest keys. Both passed [normal name handling](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/src/net/chat.ts#L99-L106) with the display name Tea. Score two and seven NPC kills respectively through the simulation, then carry scores to a fresh co-op match. Values below are in original player order.

| Names and carry | Return order | Kills on arrival |
|---|---|---|
| Tea, Sun · on | First, second | 2, 7 |
| Tea, Tea · on | First, second | 2, 0 |
| Tea, Tea · on | Second, first | 0, 2 |
| Tea, Tea · off | First, second | 0, 0 |

The [dedicated server’s travel code](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L909-L919) writes by display name in combatant order. One row overwrites the other. The [first matching join consumes it](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L692-L697). Reversing arrival order gave the seven-kill player the other person’s two. A separate trial seeding scores of 2/1 and 7/3 reproduced the same behavior for kills and deaths.

**Acceptance** · Match carry to the continuing player identity. Preserve both scores in both return orders, including when someone changes their name. Check an unrelated same-name arrival. Scope is [score-enabled co-op chains](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L825-L849). Ordinary rotation disables carry. No claim about permanent career saves, rewards or live accounts.

## Controls and reproduction boundaries

- Two fresh Node 24.22.3 runs matched at 41 recorded checkpoints each. The four earned co-op cases were an additional control. Use [in-memory test geometry](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/shared/test/helpers.ts#L16-L28), three adjacent rooms, seed 5, normal bot skill, 60 Hz and map cap and fill four. Use team sizes 2/2 in team modes. Invoke the actual Match, BotFiller and MatchHost handlers. Supply JSON hello and ready messages, unique guest keys and in-memory links. Replay the dedicated server’s [accept handler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/server.ts#L599-L777) with the same simulation modules. The chain test uses the carry-building portion of `doTravel` followed by actual admissions to a fresh simulation.
- For the winner tests, place the players away from both flags, call scoring and respawn methods directly and advance the clocks to one tick before expiry. Enter CTF overtime through regulation expiry first. For holds and idleness advance the tick counter and run the monitor. Timings are simulated. Same-tick events were processed in stated order.
- With the last dedicated player disconnected, three ordinary bots and one held body remained. Reconnecting after 59 seconds restored the same slot and score. At 60 seconds the next hold expired into four ordinary bots. A fresh arrival started at zero. With a browser host watching, the all-bot roster also refilled correctly. A carried flag stayed with a held body and returned to its player on immediate reclaim. Leaving without a key or choosing to spectate cleared the carrier.
- No full game launches, deployed services, real accounts, live transport, app rendering, hardware benchmarks or tests of unfinished branches. Confidence is high in the recorded code paths. Frequency, hosting configuration and real network timing remain open.
