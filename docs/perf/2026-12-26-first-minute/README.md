# The first minute of a match: its frames over 50 ms (perf session, 26 Dec 2026)

A finding, then three mends on the lead's word ("Built", at the end). `wip/draw-round-6` 4591b7758, one player, 11 bots, St. Jasper's, Market Town, Frost Basin, Backwoods, Skyward
Yard, Low and High, three starts each (seeds 1 to 3): 30 minutes of play, from the moment the loading screen goes. The player runs
about, looks round, fires, aims, reloads, jumps and throws by a script, and can't be hurt (a fall off the map still kills). Draw calls are
left out, so a frame is what the page itself does; a usual one takes 17 ms (18 to 24 on High on Backwoods and Skyward Yard). Every frame over 50 ms
was taken apart with a profile. Scripts: `first-minute.mjs.txt`, `agg2.py.txt`, `agg3.py.txt`.

**In short:** 351 frames over 50 ms. On Low 64 in 15 minutes, 9 of them of 100 ms or more. 16 of the 351 are the software renderer's alone.

## By cause, those on the most maps first

A frame counts for a cause that makes up 35 % of it or more. "Its share": how much of the frame that cause took, the middle of its frames
and the most.

| Cause | Maps | Runs of 30 | Frames (Low) | Frame, middle and longest | Its share |
|---|---|---|---|---|---|
| no single cause: a busy moment | 5 | 25 | 224 (18) | 56 (Low 54), 140 (Low 115) | |
| the end of the warm-up, as the screen goes | 4 | 19 | 19 (8) | 127, 446 | 87, 390 |
| **a blast near you: its mark on the ground, its light** | 4 | 11 | 15 (6) | 95, 151 | 38, 79 |
| **still materials frozen, all in one frame** | 3 | 14 | 14 (5) | 144, 247 | 111, 230 |
| rubbish collected | 3 | 7 | 11 (5) | 58, 99 | 26, 57 |
| a shader built in play | 3 | 8 | 8 (3) | 83, 106 | 43, 60 |
| the software renderer's queue | 3 | 5 | 16 (0) | 712, 1620 | *means nothing, below* |
| **your own body made anew** | 2 | 12 | 37 (16) | 69, 111 | 37, 58 |
| a mark laid without a blast in the frame | 2 | 6 | 7 (3) | 63, 85 | 30, 49 |

- **Still materials frozen** (`meshSelection.ts` `freezeStaticMaterials`): once in a match, 2.5 to 5 s into play. Every material due is frozen in the
  same frame, and Babylon's `freeze` walks over every mesh of the scene for each. St. Jasper's each time (Low 126 to 211 ms, High 211 to
  247), Backwoods (High each time, 120 to 165; Low twice, 51 and 55), Market Town on High each time (57 to 88); on the other two maps it
  never made a frame that long.
- **Your own body made anew** (`firstPersonBody.ts` `FirstPersonBodyRig`, `cutHead`): the body you look down on is a copy without its head,
  and the copy is worked out again for every life. All but six of these frames are Skyward Yard, where the scripted player runs off a
  roof about every ten seconds; the six are Frost Basin's first body. So the table makes it look rarer than it is: **in a real match it
  comes with every respawn, on every map and quality** (inferred from the code and from these falls; an ordinary death wasn't played).
- **A blast:** the mark's search of the ground (`scorch`, `land`, `gather`) and a new lamp for it. Each new lamp makes every material ask again
  what it needs (`_markSubMeshesAsDirty`, 14 to 15 ms of the longest).
- **A shader built in play:** Frost Basin at every start, Low and High, 3.3 s in: the plasma gun you start with, at the hip
  (`view_core.plasma`, `NONUNIFORMSCALING`), on High its sight too. A gap in SHADERS-LATE, mine. Two more, once each, on Backwoods and
  Skyward Yard on High; not named.
- **The end of the warm-up:** the readiness of everything asked for in one go, in the frame in which the screen begins to fade. Longest on St.
  Jasper's on High (404 to 446 ms, 8 or 9 shaders in it).
- **No single cause:** nearly all on High on Backwoods and Skyward Yard, where a usual frame is already longer: drawing lists, hands on guns,
  shadows, each a little. 69 of them are one run (Backwoods, High, seed 3) that was slow from beginning to end.

## Getting into a vehicle

Two boardings each on Low and High. The frames over 50 ms within a second: troop buggy (St. Jasper's) 54 to 111, armored rover (Iron
Compound) 57 to 129, hauler (Frost Basin) none in three of four, 66 once. No shader is built any more. What belongs to boarding: cutting the
vehicle's body open round the cockpit (`cutBody`, 14 to 23 ms, the first time for each model) and the arms finding their grip (up to 23).
**The longest of them is the measurement's own:** the script sets the player down beside a vehicle far away, and the plants there
come in (`environmentVisuals` `batch`, up to 46 ms). A player who walks up to it doesn't have that.

## Where software makes a number meaningless

- The 16 frames of 332 to 1,620 ms, all on High and nearly all after 50 s: the page stands idle or waits in a trivial call (`useProgram`, a
  uniform), because the software graphics process is behind with clearing and copying pictures. A graphics card doesn't.
- Shader times (`getProgramParameter`) are SwiftShader's compiler. That one is built is true everywhere; how long it takes isn't known from here.
- Drawing itself is left out. Script times are this machine's; a phone's will be longer, a good computer's shorter.

## Proposal, two

1. **The still materials frozen a few at a time** (BREAK-UP-FREEZE). As many a frame as fit in about 2 ms, the rest in the next ones; or mark the
   meshes once for all of them. Gain: the longest frame of the first seconds on St. Jasper's and on Backwoods on High, 126 to 247 ms, goes
   down by 86 to 230. Small, one file, no picture changes: a material frozen half a second later draws the same.
2. **Your own body's headless copy kept from one life to the next** (OWN-BODY-KEPT), for as long as you wear the same look. Gain: 24 to 58 ms of a
   frame of 51 to 111, at every respawn. First an ordinary death and respawn is measured, to see that it is what this says.

And, as it is my own gap: the plasma gun's shader on Frost Basin, warmed like the other guns'. The blast comes after these: its frames are
long, but the cure (lamps kept ready instead of made) touches the lights, which are core-feel's to see as well.

## Built (`wip/first-minute`, from `wip/draw-round-6` 8872dad22; the lead's order of 00:38 UTC)

Measured as above (software, draws left out, the same scripted player).

1. **Still materials freeze a few a frame** (`meshSelection.ts`, 0957c0c63). 2 ms of a frame, one material at the least; the ready ones wait in
   a line, a new mesh takes its material out of it, and each look (every 60 frames) makes the line again from what the scene then holds. The cap is by
   time, because one freeze costs as much as the scene has meshes (a count that suits Breakyard would hold St. Jasper's). Before, in every start, one frame
   of 126 to 211 ms (St. Jasper's Low), 211 to 247 (High), 120 to 165 (Backwoods High), 57 to 88 (Market Town High); after, two
   starts each, freezing takes 12 ms at the most in any frame over 50. Test: 90 materials, two a frame, each once, the same end state; a prop that comes in
   and a wall that goes meanwhile.
2. **The gun at the hip where you start in the plane** (`askedAsDrawn.ts`, `view.ts`, `opticHousing.ts`, 9faf6a56f). Not the plasma gun's fault and not the
   weapon set's: the lens that stretches guns at the hip follows the gun in your hands, and with `airdrop: start` your hands are empty while the
   match loads, so **every** gun was warmed unstretched. By data, two of 90 maps: Frost Basin (plasma gun) and Eagle Spires (pistol, seen: one shader 3.3 s
   in on Low and High). Every gun with a lens is now asked for both ways whatever is in your hands, and so is the sight on it. After: no shader built in
   the first nine seconds on either map, Low or High (before: one each, two on Frost Basin's High).
3. **Your own body's cut kept between lives** (`firstPersonBody.ts`, `view.ts`, 7fde4d211). An ordinary death first (Breakyard, five deaths and returns each): the
   body took 24 to 33 ms on Low, 26 to 42 on High at every return, so it was built. After: 2 ms or less at every return. The first life's is cut
   behind the loading screen: on Frost Basin 40 to 50 ms before, 7 ms on High and too little to be listed on Low after.
   - Kept are the two shapes (the body without its head, the forearms), not the body: material, team colour, marks and skeleton are the present
     body's, so they can't be an old one's. The shape is compared by its own buffers and triangles and by the skeleton's rest pose; anything changed is cut again.
   - A lost graphics context lets go of the shapes nobody wears (Babylon doesn't bring those back); worn ones come back with everything else.
   - Memory: 3.8 MB for a look (Dale), one look a player at the screen: what the body took while you lived; now also while you are dead.
     Four players with four looks: about 15 MB, as while all four live.
   - The body others see in the death camera is untouched: whole, with its head, as before.
   - A character put together from parts (not one whole model) has a shape of its own each time: it is cut again unless the same body comes back.

## The end of the warm-up: it is behind the loading screen already

The lead's question: can its work be done before the fade begins? **It is.** In all 19 cases the long frame ends 10 to 20 ms after the
screen is told to go, so its 54 to 446 ms lie before that, under a full loading screen; the fade starts with the next frame. "In the frame in
which the screen begins to fade", above, was true and misleading. What a player sees is the loading screen standing still for that
long. Nothing to move, and loading would get no shorter by it. In the fade itself (350 ms) there are one to three frames of 51 to 95 ms in 9 of
the 19, the first ones that draw everything.

## Once more, the whole drawing round against main (05:44 UTC 26 Dec)

`wip/draw-round-7` fdf9a56ac against main 6ebe05003a, which differ in the drawing round only. Measured as at the top (software, draws left out), a minute each, two
starts. Left out: the frame in which the loading screen goes (behind it, see above), and frames that stand idle or wait in one trivial graphics call (the software
renderer's queue; 12 frames, 10 of them on main).

| | longest frame, main → round (ms) | frames over 50 ms, main → round |
|---|---|---|
| St. Jasper's Low | 139, 121 → 51, 51 | 4, 1 → 1, 1 |
| St. Jasper's High | 256, 244 → 78, 59 | 4, 5 → 5, 5 |
| Backwoods High | 772, 138 → 97, 71 | 8, 2 → 4, 4 |
| Frost Basin Low | 72, 155 → 57, none | 2, 3 → 1, 0 |
| Frost Basin High | 101, 94 → 69, 63 | 3, 5 → 4, 2 |
| Skyward Low | 59, 54 → none, 57 | 4, 2 → 0, 1 |

- The three causes are gone: no frame over 50 ms in the round's 12 minutes holds the freeze of the still materials (main: every start on St. Jasper's and Backwoods, 121 to 256
  ms) or the own body made anew (main: 30 to 40 ms at Frost Basin's first body and Skyward's falls), and Frost Basin's gun builds no shader any more (main: one on Low, two on High).
- On High the number of frames just over 50 ms is as before; it is their length that fell.
- The 772 ms on Backwoods is one shader built in play, 55 s in, and the time is the software compiler's. The round built one in play too, once in 12 minutes: Frost Basin High, 53 s
  in, 69 ms. Neither was named.
- The loading screen goes as soon as before: 8 to 29 s here, the round 1.5 s sooner to 1.3 s later, no direction in it.
- **Those two shaders, two tries each to name them** (05:52 UTC, main 2e59452cc's code, same seeds, a hook on every shader made after the screen): neither came back, and none other was
  built. Left there. What the first recordings still say: on both maps it was built in the very frame in which a character was made in play and a gun copied beside it
  (`characters.ts` `build`, `models.ts` `instantiate`), so it hangs on who joins or changes then, not on the map. Whoever meets it again looks there first.
