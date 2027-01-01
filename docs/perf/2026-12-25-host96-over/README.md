# HOST96-OVER: what a friend in a hosted match is sent (perf session, 25 Dec 2026)

A finding and a proposal; nothing is changed. `pnpm perf:host96` allows a friend 30 KB/s in a crowd of 96 on Frost Basin and
reads 55 to 64 on main 75f2e3057 (no CI job runs it).

**In short:** what is sent of the match (the snapshots) hasn't grown. What came on top is the host handoff: one friend, the one who
would take the match over, is also sent a copy of the whole match, every 3 seconds and at every change of the team score. In Team
Deathmatch that is every kill. In a crowd of 96 it is half of all that friend is sent. In rooms of 8 and 16 it is 0.2 and 0.5 KB/s.

**Who fits the limit of 30 KB/s today:** everybody in a room of 8 to 16 (at most 8.2 KB/s of snapshots measured, checkpoints 0.2 to 0.5 on
top). Over it goes only the successor, in a match of 96 with a crowd: 32 to 37 KB/s, 55 to 61 in the first seconds. Every other friend
there gets 17 to 19, and 29 to 31 in the first seconds, at the limit itself. (One of four runs with the 96 spread out had 31.0 without
checkpoints.)

## Measured

Real pages (one host, one friend, Low, software); the friend's messages caught and packed again as the link packs them
(`net/peerZip.ts`, one deflate stream). KB/s; "without" leaves the checkpoints out of the stream.

| Frost Basin, 96 players | Seconds measured | All | Without checkpoints | Checkpoints |
|---|---|---|---|---|
| crowd (into a 40 m square every 2 s) | 21 to 22, five runs | 32.3, 33.9, 34.1, 36.7, 33.4 | 17.4, 17.4, 17.9, 19.0, 17.1 | 72 to 86, of 26 KB each before packing |
| crowd, the check's own length | 9, two runs | 54.6, 61.2 | 28.6, 30.7 | 51, 61 |
| spread over the map | 21, four runs | 35.2, 26.9, 28.4, 34.2 | 31.0, 23.7, 25.7, 30.0 | 11 to 17 |

| Breakyard, a room of | All | Without checkpoints | Checkpoints in 31 s |
|---|---|---|---|
| 16 | 5.7 | 5.2 | 24, of 4 KB |
| 8 | 2.9 | 2.7 | 15, of 2 KB |

The check measures the first seconds of the crowd, right after a match has begun: the kills come thickest there, 5 to 7
checkpoints a second. The snapshots alone reach its limit then.

**By kind** (the crowd, a bot's stream in Node, 20 s, `net.mts`; raw, and what the wire would save without it): players 81.0 and 16.4
(moves 5.7, yaw 4.4, pitch 2.7), projectiles 8.5 and 3.6, vehicles and mounted guns 26.5 and 1.7, events 4.3 and 1.2, things lying
about and map changes 7.7 and 0.7, scores 4.1 and 0.5, your own state 3.4 and 0.2. All: 142.9 raw, 23.8 on the wire.

**What came since the limit of 30** (27 Oct): the same measure on older code, 20 s: 24.8 KB/s (28 Oct), 26.6 (8 Nov), 23.4 (20 Nov), 23.0
(1 Dec), 23.9 (10 Dec), 24.3 (18 Dec), 23.8 (today). No growth. The handoff came on 29 Oct (a checkpoint every 3 s), and the one at every
change of the score with GPT's HC04 (`matchHost.ts`, `standing`): a host lost right after a kill must not take it along.

**Why the unit guard stayed green:** `bigMatch.test.ts` writes snapshots only. It is right, they haven't grown (its limit is 220 KB/s raw).
Nothing guards the checkpoints' size or how often they go.

**A friend's snapshots in the rooms most hosts have** (Node, 40 s, bots; Frost Basin and Breakyard): 8 players 4.5 and 3.3 KB/s, 12
6.4 and 4.5, 16 8.2 and 5.5. The binary format the offline match uses isn't on this link.

Corrected: my note of 19:06 UTC said docs/PERF_96.md "already has 47 to 57 KB/s for that scene". Those are a dedicated server's, packed
less; 47 is 96 players, 57 is 128.

## What each cure would leave (the same caught messages, packed again; KB/s for that one friend)

| | Crowd, 21 s (two runs) | The check's length (two runs) | As safe as today? |
|---|---|---|---|
| today | 36.7, 33.4 | 54.6, 61.2 | |
| **A. The checkpoints packed in a stream of their own** | 23.8, 21.4 | 35.0, 38.5 | yes: the same copy at the same moments |
| B. At a change of the score only the standing (phase, scores, round), whole copies every 3 s | 20.3, 18.5 | 30.4, 32.6 | the score yes; places, health and guns are up to 3 s old where a busy match has them fresher today |
| A and B | 19.7, 17.8 | 29.5, 31.7 | as B |

Why A works: two checkpoints one after the other are nearly the same 26 KB, but deflate looks back 32 KB, and between two of
them a crowd's snapshots push the last one out of sight. In a stream of its own a checkpoint is 1.2 to 1.6 KB.

## Proposal

**A, as a step of its own.** The host keeps a second packer for whoever is successor; a piece says in its first byte which stream it
belongs to. Only a friend whose build says it can read that gets it (`hv`, as with the checkpoints' other versions), else as today. A new
successor starts a new stream. Snapshots and the checkpoint's contents don't change. Tests: old and new builds both ways, a change of
successor in the middle, a host lost between two pieces, the `handoff` flow.

With it, a guard that is missing: a unit test of what checkpoints cost in a crowd, beside the snapshots' own.

**What a player would notice:** in a room of 8 to 16 nothing. In a crowd of 96 the host sends 12 KB/s less, to one friend. So it is worth
doing for big matches and slow uplinks, not urgent.

**The check stays red with A alone** (35 to 38 against 30): in its first seconds the snapshots alone are at the limit. Whether it should
measure those seconds or a longer stretch (21 s: 21 to 24 with A) is the lead's to decide; the limit itself isn't touched here.

Not tried: a real network, more than one friend, other modes than Team Deathmatch (in a free-for-all a checkpoint goes when the
leader scores, so seldom), the host's own time for writing and packing them.

## Built (lane B's lead, 30 Dec 2026): cure A

The host packs the checkpoints of whoever is successor in a second stream (`Zipper`'s `second`, `net/peerZip.ts`; `matchHost.ts`
`sinkTo`), for a friend whose build says it reads one (`hv` 9, `CHECKPOINT_STREAM_READS`); any other gets them as before. The
same copies go at the same moments. `packages/client/test/checkpointStream.test.ts` is the missing guard: in Node, 96 bots in a
crowd, five checkpoints a second, a checkpoint of 26 KB costs 1,507 bytes in its own stream and 3,866 among the snapshots (which
themselves go from 29.7 to 26.9 KB/s, no longer pushed out by it). It fails with the second stream switched off. Not measured
again in real pages or on a real network. `pnpm perf:host96` and its limit are unchanged.
