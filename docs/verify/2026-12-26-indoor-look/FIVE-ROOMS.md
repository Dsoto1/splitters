# St. Jasper's: the five worst rooms furnished, and six more places

26 December 2026, Architecture session, for lane B's lead. **The five rooms are approved by the owner as pictured** (16:30 UTC, passed on by the lead); lane A lays them after the halls, the gym and the grounds. The six more places are a draft. All of it was tried on a copy: nothing is on the map.

List: [`steps-rooms-five.json`](steps-rooms-five.json). It goes on top of `washstand-pair-with-four-cadets.patch` and its 35 steps, `steps-gatehouse.json` and `steps-aldergrove-landing.json`. Each step's text begins with its room; `"skip": true` leaves a step out.

Pictures, before and after: [High](five-rooms-High.jpg), [Low](five-rooms-Low.jpg). Noon, from this container (software). Looked at.

| | Room | What it gets | Props |
|---|---|---|---|
| 1 | DeVarne's empty office, ground (48, 0, −56) | the bay's own choice: door open, desk, chair, bookcase | 3 |
| 2 | DeVarne's stair hall east and the strip beside it | the administration's reception: crest in the floor, board of honours, two leather sofas facing each other, a row of officers' portraits, blue rug | 6 |
| 3 | Harlan Pryce's stair hall east, ground | a residence's sitting corner: piano, rose sofa and armchair, paintings, red rug | 5 |
| 4 | Aldergrove's stair hall south-west, upper | a place to read: full bookcase, two green armchairs, globe, blue rug | 5 |
| 5 | Brennock's entrance hall | a classroom building's collections: case of specimens, wall map, globe, a portrait | 4 |

23 props: 1,448 to **1,471 of 1,500**. No new kind (119 of 120), blocks 2,921, lights 224, draws 132 of 136 (the estimate): all as before.

## Checked

- **Bots' ways:** all 1,888 there, none longer than before by more than 14 cm. A first draft made four ways 14 m longer: the piano's place changed how the bots' floor is cut up. It stands 30 cm further along now.
- **One correction since the approval,** with the same pieces: Harlan Pryce's row of paintings moved 50 cm, to hang centred over the sofa ([before and after](pictures-rehung.jpg)). Its uneven gaps are built into the piece. The sofa can't move instead: 20 cm along, the 14 m detour is back. DeVarne's hall is as approved.
- **Free floor:** the ways pass the sofas, chairs, desk and bookcases at 1.9 m or more. The piano, the specimens and the globes stand in corners; at Brennock's arch the globe is 1.2 m and the case 1.1 m to the side of the opening, not before it.
- **Cover:** every sofa and chair has its back to a wall, so there is nothing to crouch behind at a stair head. The desk in the office is cover, as in the other offices.
- **Traps:** 40 bodies of each size at random in each room, 24 seconds each: asked 3,592 times whether they can leave, always yes.
- **Starts:** the nearest is 12 m from a new piece.

**What I don't like yet:** the two DeVarne sofas look small on their walls. Harlan Pryce's open door hides the corner from one side. Brennock's floor stays empty in the middle, on purpose: 54 ways run there.

## The stairs, on the joined map

The five rooms and the six places together, against the copy without them. Measured straight across the bots' way, at 1.0 and 1.5 m height, every 25 cm from the hall below to the hall above. The game's three bodies then went up and down, walking and running.

| Stair | Narrowest before | Narrowest now | Where | Bodies through |
|---|---|---|---|---|
| DeVarne east, 0 to 4 m | 3.15 m | 3.15 m | on the flight | 12 of 12 |
| DeVarne east, 4 to 8 m | 2.60 m | 2.60 m | half-landing | 12 of 12 |
| DeVarne east, 8 to 12 m | 3.15 m | 3.15 m | on the flight | 12 of 12 |
| DeVarne west, 0 to 4 m | 2.35 m | 2.35 m | corridor above | 12 of 12 |
| Harlan Pryce east, 0 to 4 m | 2.38 m | 2.38 m | corridor above | 12 of 12 |
| Wexcombe east, 0 to 8 m | 2.60 m | 2.60 m | half-landing | 12 of 12 |
| Aldergrove south-west, 0 to 4 m | 3.29 m | 2.60 m | half-landing | 12 of 12 |
| Brennock west, 0 to 4 m | 2.40 m | 2.40 m | corridor above | 12 of 12 |
| Room over the gate to DeVarne's corridor | 2.31 m | 2.31 m | corridor | 12 of 12 |

Aldergrove's number differs because the bots' line crosses its half-landing at another spot; none of the pieces stands there. **No new piece stands in a corridor or on a flight,** and the nearest solid one is about 5 m from the foot or head of a stair (read off the plans).

## DeVarne's five shut offices: who gets in, who sees in

Tried with the game's own movement, 72 climbs for each body at each window, panes taken as shot out.

| Office | Get in | See in | Proposal |
|---|---|---|---|
| (48, 0, −56), ground | **yes**: small and standard with a plain jump in half a second, large with a jump and a crouch (20 of 72). All get out again | yes | group 1 |
| (48, 4, −56), upstairs | no, any body | from the ground only a pale ceiling and wall | leave it |
| (48, 4, −40), upstairs | no, any body | the same | leave it |
| (48, −4, −64), basement | no: walls on every side, no window | no; the door's panes are frosted | leave it |
| (48, −4, −48), basement | no: the same | no | leave it |

For the two upstairs: opened and furnished they cost 3 props each. A drawn blind costs no prop, but a block for each of the four windows (2,925 of 3,000). [With and without](blinds.jpg): from the ground hardly any difference, so the lead decided against blinds; they aren't in the list. Not looked at: the view in from a roof or an upper window across the street.

## The washstand patch, rebuilt whole

`pnpm content:rebuild` ran to its end with the patch, `content:check` included. Beyond the patch's own files it changes:

- `packages/shared/src/content/propContacts.generated.ts`: one line, the pair's flat faces
- `content/provenance.json`: one line
- `packages/client/public/thumbs/palette.json`, and new pictures `kitprops.9303194b58.webp` and `setpieces.8c82ae3ebe.webp` in place of `kitprops.0e870fab11.webp` and `setpieces.aaff1ffd12.webp`

Lane A should run it again on its own state, as other pieces will be in the same pictures by then. In a cloud container it needs `CHROMIUM=/opt/pw-browsers/chromium`, and about 2 GB of free disk for the build.

## The rest of the bare places

Six places are drafted now, see below. What is left then waits, as 15 props are to stay free:

| Place | Ways | What | Props |
|---|---|---|---|
| Brennock's stair hall east, ground | 33 | a map or board | 1 |
| Aldergrove's stair halls, ground, two | 64, 18 | pictures, an armchair each | 4 |
| Wexcombe's stair hall east, 8 m | 37 | three pieces | 3 |
| DeVarne's stair hall west, 8 m | 32 | three pieces | 3 |
| Harlan Pryce's stair halls, 8 m, two, and west on the ground | 23, 0, 11 | three, three, two | 8 |
| Brennock's stair halls, 8 m, two | 0 | two each | 4 |
| Wexcombe's kitchen | not counted | two work tables | 2 |
| DeVarne's basement hall | 0 | three pieces | 3 |
| Aldergrove's washrooms, two | not counted | one piece each | 2 |
| **All of it** | | | **30** |

One kit piece holding sofa, rug and paintings together would cost one prop instead of three, but the last free kind. The lead lets that wait.

## Six more places

List: [`steps-rooms-six.json`](steps-rooms-six.json), on top of the five. Again each step's text begins with its place. Pictures: [High](six-places-High.jpg), [Low](six-places-Low.jpg), looked at.

| | Place | What it gets | Props |
|---|---|---|---|
| 1 | DeVarne's stair hall east, 4, 8 and 12 m | a different wall on each floor: paintings, officers, a board of honours; the floor stays free | 3 |
| 2 | Wexcombe's stair hall east, ground | the green crest over a green sofa | 2 |
| 3 | DeVarne's stair hall west, ground | a board of honours over a blue sofa | 2 |
| 4 | Room over the gate | the sand table on which a drill is planned, on a red rug, and the wall map | 3 |
| 5 | Brennock's stair hall west, ground | a chalkboard | 1 |
| 6 | The new gym's lobby | trophy case on the brick, the crest in the floor | 2 |
| 7 | DeVarne's hall, optional | one officer's portrait centred over each sofa in place of the row of three ([picture](pictures-rehung.jpg)) | 1 more |

14 props: **1,485 of 1,500, 15 free.** Group 7 changes a hall the owner has approved, so it needs their yes; without it 16 stay free. Kinds, blocks, lights and draws as before.

- **Bots' ways:** all 1,888, none more than 14 cm longer than without the eleven; the biggest gain is 3 m. DeVarne's west sofa stands 50 cm off the middle of its wall, because in the middle it turned one way to a hill 7 m longer.
- **Free floor:** the ways pass the sand table at 1.5 m, the trophy case at 1.65, the west hall's sofa at 2.1, Wexcombe's at 2.7.
- **Traps:** in the eight halls and Harlan Pryce's, 40 bodies of each size, 24 seconds each: asked 6,462 times, always able to leave.
- **Cover:** the sand table can be crouched behind, on purpose, off the way.

**What I don't like yet:** Brennock's west hall is still plain with one board. The three pictures in a row hang unevenly on both landings (the piece). The rug's far side runs under the sand table's legs, so half its pattern shows.

## Not proven

- No play, no real graphics card; pictures at noon only.
- What is left over is reckoned, not placed.
- The climb took the pane as gone; I didn't shoot one out in a running match.
- The copy is the landing as I hold it (base b05910c7e), not main.
