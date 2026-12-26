# The first minute of a match: its frames over 50 ms (perf session, 26 Dec 2026)

A finding; nothing is built. `wip/draw-round-6` 4591b7758, one player, 11 bots, St. Jasper's, Market Town, Frost Basin, Backwoods, Skyward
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
