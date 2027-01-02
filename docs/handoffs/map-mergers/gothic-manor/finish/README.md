# Thornwick Manor: ways out, and the finish standard of 1 January

Put aside by the lead on 2 January. **No new play file**: `../estate/thornwick-manor.json` is unchanged. What is here was tried on a copy and can go into the planting pass the owner wants after Grand Marquee.

| File | What it is |
| --- | --- |
| `finish.py` | the repairs, worked into the manor's steps: `python3 finish.py ../estate/steps.json out.json`, then `../estate/make.ts` as in `../estate/README.md` |
| `closed-areas.json` | areas closed to players, for the playable-area field (format 84, `wip/playable-area`) |
| `ways-out-crouched.patch` | a small fix for `tools/maps/ways-out.ts` on that branch |
| `sheet-high.jpg`, `sheet-low.jpg`, `sheet-more.jpg` | before and after, brightened so the edges show |

## Ways out

On the play file as it is, two ways lead where nobody should be:

- **The court's side walls:** from the shed roofs one jumps over to two outer strips. The match sends the player back.
- **The roofs:** sills and trim let one climb house and chapel, up to 14.4 m.

With the ten closed areas on the play file, for a normal body, one with a higher jump (1.15) and a small one (0.78): nobody outside, nobody sent back, highest place 6.0, 6.0 and 6.3 m. Shots pass through the areas. Bots: of 560 ways only the 13 to the top of the cellar's hood are lost. On the repaired copy the same (normal body): nobody outside, nobody sent back, highest 6.0 m. Left as it was: two small places a bot has no way back from, the top of the cellar's hood (10 squares) and a corner upstairs behind a rail (16).

**The tool's flaw:** a place found crouched, with no room to stand, was set off from standing. The body then began inside what was over it and walked through, and the tool reported a way out that isn't one. The patch sets off crouched from such places.

## Finish

Found and repaired on the copy (41 blocks changed, 23 new; starts, routes, traps untouched):

1. Red floor edge and dark hollows under the house and chapel where the lawn lies low: a base course goes down into the ground.
2. Towers, piers and corner stones 4 to 9 cm over the lawn: deeper.
3. A stone kerb across the side room's garden door: ends at the door.
4. Hedges, park walls and the marsh walls with air under them: deeper.
5. Seven lining posts that showed through the stone as a strip of wood: cut back, and one corner lined again.
6. Three handrails that stopped short of their posts: run on to them.
7. Six shed posts without a foot: a stone each.

**Measured** (software, 17 views): at most one draw more, on High; none on Low. Of 560 bot ways 556 are the same; two are 2.4 m longer, one 2.2 m and one 8.7 m shorter.

**Left:** a light strip in the wall by the left window of the garden side, and a small dark hole where the cellar's hood meets the house.

**Not proven**

- No usable picture from prone: the camera lay under the ground. Undersides of stairs and the gallery weren't gone over one by one.
- Two of the three handrails weren't seen close up.
- Draws and pictures come from software; no real graphics card.
