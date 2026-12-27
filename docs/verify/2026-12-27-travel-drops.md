# TRAVEL-DROPS: a change of map keeps what the host chose

27 December 2026. Base `44f09dd9d` (`wip/fixes-20261226-campaign`). Patch: `2026-12-27-travel-drops/travel-drops.patch`
(`packages/shared/src/sim/hostRules.ts` and the new `packages/shared/test/travelRules.test.ts`; nothing in
`packages/server` or `infra`, but a dedicated server uses the same function, see below).

## What was wrong
In a Custom Match, Change map dropped seven of the host's rules: lethality, ballistics, the teams' names, colours and
**emblems** (the seventh, not in the report), the hill's seconds and the flag's seconds. `rulesForTravel` carries two
lists, and these stood in neither.

## Every rule, and what a change of map does to it
| | Rules | Why |
| --- | --- | --- |
| Kept | who goes on which team, the host's team, character sizes, stats and random characters, emotes, aim assist, bot style, bot characters and themed names, kill streaks, power-ups off, mixed pickups, weapon drops, akimbo, weapon set, weather, day cycle, spawn on teammates, friendly fire, weapons, classes and their limit, vehicle damage, gravity, fall damage, lunar, headshots, ammo, reloads, wall penetration, damage, health; **new: lethality, ballistics, team names, team colours, team emblems** | the host's choice for the match, neither the map's nor the mode's |
| Kept in the same mode only | score, time, respawn, Fort Wars' four, Breakthrough's three, Roulette's seven, team outlines; **new: hill seconds, flag seconds** | they mean something else, or nothing, in another mode |
| Worked out anew | mode, team sizes | the new map's modes and player limits |
| Kept where the mode has them | leaders, fireteams | own code in `rulesForTravel`, unchanged |
| The mode's | starting weapons and grenades, the pause between matches, spawn protection | no host sets them |
| Left behind | a Story mission's own ending (`missionEnds`) | it belongs to its map |

A new rule in none of the lists fails twice: the type check (`'"brandNewRule"' does not satisfy the constraint 'never'`)
and the test. Both tried with a made-up rule.

**A map with its own team names.** The host's win. `matchTeams` already puts the match's names over the map's, and a
map's match defaults are only what Custom match starts from when the map is picked in the menu (docs/GAME_MODES.md, "A
map's match defaults"); they aren't read when a match changes map. One consequence: if Match Setup was filled from the
first map's recommended names, those travel too, as nothing tells them from names the host typed. No map in `maps/`
has match defaults today.

**A free-for-all in between** shows no teams; the next team match has the names again.

## Tests
- `travelRules.test.ts`, 10 cases. Before the change 8 of the first 9 failed (the ninth, that a mission's ending stays
  behind, held already); the tenth, for servers, was added after the change.
- 46 files, 463 tests passed with the change. Rotations: `rotation`, `hostControls` (server), `hostControl` (a server's
  players on every map), `playerCaps`, `matchLimits`. Playlists: `playlist`, `chain`. Votes: `mapVote`, `votePad`. Story:
  `campaign`, `campaignProgress` and the `story*` files. Play again: `playAgain`.
- Types clean in every package; the site builds.

**What does change beyond Change map:** rotations and votes in a browser-hosted match go through the same function, so
they keep these seven too. A server that keeps its own rules (`RULES`) still decides on each map: what it doesn't set goes
back to the default (`applyServerRules`; tested). A dedicated server without them, whose admin changes map, keeps them as
the browser does. The code reaches a server only with its next build; whether the hub rule applies is the lander's call.

## One real match
`play.cjs`, on both builds, in the browser, offline, 3 against 3 with bots: King of the Hill on Dustwater, Change map to
Cinder Foundry (same mode), then to Coldwater Gulch in Capture the Flag. Read from the running match:

| | Start | Same mode, before | Same mode, after | Capture the Flag, before | Capture the Flag, after |
| --- | --- | --- | --- | --- | --- |
| Lethality | tactical | standard | tactical | standard | tactical |
| Ballistics | advanced | standard | advanced | standard | advanced |
| Teams | Reds, Blues | Embers, Tide | Reds, Blues | Red, Blue | Reds, Blues |
| Colours and emblems | host's | map's | host's | map's | host's |
| Hill moves | 45 s | 60 s | 45 s | none | none |
| Flag returns | none | none | none | 30 s (the mode's) | 30 s (the mode's) |
| Score, minutes | 90, 12 | 90, 12 | 90, 12 | 3, 10 | 3, 10 |

No page errors. `before-after.jpg`: top without the change, bottom with it, looked at. Software rendering in a container.
Seen in passing, not from this change: with dark team colours (`#aa2222`, `#2222aa`) the score digits are nearly
unreadable on their plates.

## Not tried
A hosted match with friends, a real server, a rotation or vote played to its end in the browser. The flag's seconds in
the same mode are tested in code, not in the browser match.

Changelog line: "Changing map in a Custom Match keeps lethality, ballistics, team names, colours and emblems, and the hill
and flag timers within the same mode."
