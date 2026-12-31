# Three small ones: the glint's shader, line 691, line 632

31 December 2026. Two patches, one answer. Nothing in `maps/`, no format, no protocol.

| Line | Result | File | Base |
|---|---|---|---|
| 815, WARM-SCOPE-GLINT | cured | `warm-scope-glint.patch` | `wip/lane-b-drawing-20261231` c13c52ebc3 |
| 691 (a), Fort Wars' time limit | cured | `line-691.patch` | `wip/lane-b-play-next-20261231` d6660a5718 |
| 691 (b), a playlist entry in another mode | real in the code, cured by one rule; no shipped playlist reaches it | the same patch | the same |
| 632, GREY-ASKED-ALL-DAY | close: nothing asks once a minute, and nothing ever did | none | |

Each patch applies cleanly to its base. Both add one line at the top of CHANGELOG's Unreleased, so the second one to land meets the
first there (keep both lines).

## 815: the glint's shader

`ScopeGlints.warmDraw(stage)` makes one square by the same code as play's, at no level and 2 mm small, while the match
loads; the warm-up takes it away. The material stays, and the first real glint wears it. In `view.ts` only the
warm-up's list and its comment changed.

Browser flow `warmvariants` (it lists every shader program built after the warm-up), with a new step in which a scope 40 m off turns
onto you. The same build both times, the call taken out of the built file for "without":

| | Programs before the fight | Built in the fight |
|---|---|---|
| Without | 131 | 1: `scopeGlint`, for the glint's square |
| With | 132 | 0 |

- **In play:** no draw more. The unit test counts one mesh and no material more at the first glint.
- **What it does cost:** a match in which no sniper ever aims at you now holds that one small program and its material
  too, which it did not before. Its size in memory was not measured.
- The new step is in the fight that `warmvariants` and `warmvariants2` share. Only `warmvariants` was run here;
  `warmvariants2` (St. John's) was not.
- Tests: `warmDraws.test.ts` 18 of 18, type check clean.

## 691

**(a)** The admin's own panel offered every mode but Breakthrough a time limit. For Fort Wars it no longer does, as
Match Setup and the server's rules already don't. A host's own match uses Match Setup's tabs and was right before. A
limit sent by hand past the panel is still taken by `hostControl.ts`; left alone.

**(b)** On a map that offers Co-op, a mission's "players win" is passed over in every other mode (`match.ts`, `endRound` of
the logic). A playlist moves on only at that win, so an entry that names, say, Team Deathmatch would stand still.
Now an entry that names its mode is played with `missionEnds`, as a Story stage is. No shipped playlist can meet it:
the only one, Night Shift, names no modes, and all four of its maps are retired, so the game offers no playlist at all.

Not changed: a team match won in the ordinary way, by score or time, doesn't move a playlist on either. That would be
a new rule, not a mend.

Tests: `hostPanelLimits.test.ts` and `playlistRules.test.ts`, both failing without the mend and passing with it; with six
neighbouring files 51 of 51; type check clean. No browser was opened for this patch.

## 632: who asks once a minute

Nobody. The line comes from a proposal of ours of 23 December (`docs/verify/2026-12-23-lane-b-next-6`, "For what stays
grey in MapMaker itself"): *if* MapMaker asked once a minute, a file that never comes would cost 65 requests in its
first hour instead of 6. It was tried on a made-up network, never built, and read later as a fault.

Checked in a real MapMaker page (blank map, build of c13c52ebc3, every plain picture answered 404):

| Run | Most requests for one picture | Last request |
|---|---|---|
| 5 minutes as they are | 7 (a picture two textures use; the others 6 or fewer) | 49 s after the page was opened |
| waits of 5 s and more run 20 times faster, 3.2 minutes: about an hour of them | 7, the same pictures | with the last of the set tries |

The code agrees: `pictureRetry.ts` tries after 0.5, 1, 2, 10 and 30 s and then only waits for the browser to be "online" again.

**What is true in the line:** if the server comes back while the browser never noticed being offline, MapMaker's grey stays until the page is
loaded again. A match asks anew by itself. **Smallest mend, if it is wanted:** in `keepAsking` (`pictureRetry.ts`), after the
set tries, one more every ten minutes while the texture is there: about 6 requests an hour for each missing picture. I would leave it as it
is, since loading the page again does the same.
