# STJ-MESSAGES: what the page does with each message from the match

St. Jasper's, 32v32 CTF, Chaos weapons, one player; nothing drawn, about 30 pictures and 30 messages a second. Two runs of 60 s for time and 60 s for memory (`a / b`). My machine is not the owner's: read the shares, not the milliseconds. Measured on df861ffac; the message code of fa492c0a6 differs from it in 38 lines (`scenarioState.ts`, `session.ts`), none of them in the rows below. No game code changed.

**In short:** half of the time is one thing, and it has one cause: the physics world on the page takes about 1 ms to take in *any* change, because the player's own capsule in it is kept switched off and moved all the same. Kept on, the same step takes about 0.1. The memory from messages is only about 4 % of what the page makes anew: 1.4 of 34 MB a second. The rest is outside this task (bodies' clips, `sample`, drawing).

## The table, the dearest first

| what | ms a picture | KB a second | where |
| --- | --- | --- | --- |
| physics step when a vehicle, door or lift has moved | 0.60 / 0.56 | 9 / 0 | `mountState.ts` `apply` → `physics.ts` `commit` |
| events: rounds striking the level (what surface, for the sound) | 0.14 / 0.15 | 28 / 21 | `view.ts` `surfaceStruck` |
| unpacking the message | 0.14 / 0.13 | 192 / 182 | `snapshotBinary` `read`, `readRows` |
| the rest of `onMessage` itself, line by line | 0.09 / 0.08 | 53 / 55 | `session.ts` |
| the bots' state as text, for the F3 panel | 0.06 / 0.03 | 217 / 212 | `session.ts` 3759 `botStates` |
| events: shots' sounds | 0.04 / 0.04 | 34 / 33 | `sessionAudio.ts` |
| the kill feed | 0.03 / 0.04 | 6 / 7 | `hud.ts` |
| events: where everybody stands, for the sounds | 0.02 / 0.03 | 279 / 274 | `interpolation.ts` `sample` (**lane A's**) |
| mode, scores and announcer | 0.02 / 0.01 | 26 / 28 | `session.ts` |
| keeping the message for drawing between | 0.01 / 0.02 | 134 / 138 | `interpolation.ts` `push` |
| the rest, many small ones: maps and sets made anew, mounts' rows, reconciling, vehicles' springs, passing the message on | about 0.35 | about 455 | `session.ts`, `mountState.ts` |
| **all of it** | **1.5 / 1.4** | **1430 / 1410** | |

Merging messages (`snapshotMerge.ts`) does not show: at this pace they come one to a picture. On a page slower than the messages it would.

## The physics step

St. Jasper's has 18,589 collision shapes on the page. In a run of 40 s (1,201 messages) there were 418 steps, 0.9 ms each, and every one was asked for rightly: a bot's buggy driving (189 moves), doors sliding (488 moves of a leaf), doors, crates and the like switched on or off (40). No step was asked for by something standing still.

What a step costs there, measured alone (Node, the real map):

| changed since the last step | ms |
| --- | --- |
| nothing, or one box moved | 0.005 to 0.01 |
| one box switched on or off, made or taken away | 0.6 |
| one box moved, and a **switched-off** capsule moved | **0.72** |
| one box moved, and the same capsule switched **on**, set to touch nothing | **0.007** |

`createPlayerCollider` (`physics.ts` 348) switches the capsule off "so it costs nothing". In the Rapier we have (0.21) it is the other way about: a shape that is off and has been moved goes the way of one just taken out, and that way grows with the map.

In the page, the same fight, the capsule off and on in turn, 20 s each:

| | off | on | off | on | off | on |
| --- | --- | --- | --- | --- | --- | --- |
| steps | 364 | 168 | 169 | 120 | 30 | 11 |
| a step, median | 0.9 ms | 0.1 | 1.0 | 0.1 | 1.0 | 0.2 |
| ms a picture | 0.46 | 0.03 | 0.25 | 0.04 | 0.04 | 0.01 |

How many steps there are follows what moves on the map, so the gain does too: 0.04 to 0.6 ms a picture here. The prediction was put right by the match once in the two minutes, in a stretch with the capsule on; too few to say anything by.

**The match has the same cost, every tick.** 64 bots, 2,400 ticks, Node: the step is 0.86 ms of a tick's 5 to 6. With the players' capsules on it is 0.43 (something else switched off still moves), and the tick is 4.0 to 4.2 ms. **But the match does not stay the same tick for tick:** today's version run twice is the same to the end, with the capsules on it parts from it at tick 895. (Why, and what could be done: docs/coordination/2026-12-29-match-capsules.) It is not part of what I propose below.

## What I would change

1. **Your own capsule on, on the page only.** `physics.ts` `createPlayerCollider(on)`, asked for by `prediction.ts`. It gets groups that touch nothing, so no ray or body can meet it. Saves up to about nine tenths of the step: 0.04 to 0.5 ms a picture, by how much moves. Something switched on or off or made anew still costs its 0.6 ms. The match's own world is left as it is. Needs a test that it moves as before (a run over the map, off and on, place by place), and one that no query finds it.
2. **The bots' state text only while the F3 panel is up.** `session.ts`, one line. Saves 210 KB a second and 0.03 to 0.06 ms. Nothing else reads it.
3. **Small ones, only if you want them:** the non-players' info object kept instead of made anew, the maps and sets for pickups and blocked players filled again instead of new. Perhaps 50 to 100 KB a second together (guessed from the table, not tried).

Not proposed: unpacking (it fills its rows in place already; what is left is mostly the rows' own numbers), the surface struck (0.14 ms; it is the look at the level for the right sound, and I have not found it doing anything twice). For lane A: the sounds ask `sample` for everybody's place, about 275 KB a second, though most sounds want one person's; a way to ask for one would spare most of it.

1 and 2 together: about 0.1 to 0.55 of the 1.5 ms, and 210 of the 1,430 KB. The page's memory as a whole will hardly show it: its makers are elsewhere.

## Built: 1 and 2 (`wip/messages-cost` c9b4d6aeee)

The real page, two runs of 45 s each way, in turn; each run is a match of its own, so how much moves differs:

| | before | with it | before | with it |
| --- | --- | --- | --- | --- |
| steps | 373 | 443 | 407 | 900 |
| a step, median | 0.9 ms | under 0.1 | 0.9 | under 0.1 |
| steps over 0.5 ms | 367 | 20 | 370 | 30 |
| ms a picture | 0.215 | 0.026 | 0.225 | 0.045 |
| put right by the match | 1 | 0 | 2 | 0 |

The F3 panel lists the bots as before; their text is made only when it is written. Nothing else read it: not the performance recorder, crash reports or the tests.

Mended with it: a couch player who left stayed behind in the page's world as an empty capsule. It now goes with them.
