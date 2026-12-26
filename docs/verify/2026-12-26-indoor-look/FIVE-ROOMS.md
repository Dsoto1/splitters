# St. Jasper's: the five worst rooms furnished, and six more places

26 December 2026, Architecture session, for lane B's lead. A proposal, tried on a copy: nothing is on the map.

List: [`steps-rooms-five.json`](steps-rooms-five.json). It goes on top of `washstand-pair-with-four-cadets.patch` and its 35 steps, `steps-gatehouse.json` and `steps-aldergrove-landing.json`. Each step's text begins with its room; `"skip": true` leaves a step out.

Pictures, before and after: [High](five-rooms-High.jpg), [Low](five-rooms-Low.jpg). Noon, from this container (software). Looked at.

| | Room | What it gets | Props |
|---|---|---|---|
| 1 | DeVarne's empty office, ground (48, 0, −56) | the bay's own choice: door open, desk, chair, bookcase | 3 |
| 2 | DeVarne's stair hall east and the strip beside it | the administration's reception: crest in the floor, board of honours, two leather sofas facing each other, an officer's portrait centred over each, blue rug | 7 |
| 3 | Harlan Pryce's stair hall east, ground | a residence's sitting corner: piano, rose sofa and armchair, paintings, red rug | 5 |
| 4 | Aldergrove's stair hall south-west, upper | a place to read: full bookcase, two green armchairs, globe, blue rug | 5 |
| 5 | Brennock's entrance hall | a classroom building's collections: case of specimens, wall map, globe, a portrait | 4 |

24 props: 1,448 to **1,472 of 1,500**. No new kind (119 of 120), blocks 2,921, lights 224, draws 132 of 136 (the estimate): all as before.

## Checked

- **Bots' ways:** all 1,888 there, none longer than before by more than 14 cm. A first draft made four ways 14 m longer: the piano's place changed how the bots' floor is cut up. It stands 30 cm further along now.
- **Pictures hung by the furniture** ([first draft and now](pictures-rehung.jpg)): a portrait over each of DeVarne's sofas took one prop more, as a row of three can't be split. Harlan Pryce's row is centred over the sofa; its uneven gaps are built into the piece. The sofa itself can't move: 20 cm along, the 14 m detour is back.
- **Free floor:** the ways pass the sofas, chairs, desk and bookcases at 1.9 m or more. The piano, the specimens and the globes stand in corners; at Brennock's arch the globe is 1.2 m and the case 1.1 m to the side of the opening, not before it.
- **Cover:** every sofa and chair has its back to a wall, so there is nothing to crouch behind at a stair head. The desk in the office is cover, as in the other offices.
- **Traps:** 40 bodies of each size at random in each room, 24 seconds each: asked 3,592 times whether they can leave, always yes.
- **Starts:** the nearest is 12 m from a new piece.

**What I don't like yet:** the two DeVarne sofas look small on their walls. Harlan Pryce's open door hides the corner from one side. Brennock's floor stays empty in the middle, on purpose: 54 ways run there.

## DeVarne's five shut offices: who gets in, who sees in

Tried with the game's own movement, 72 climbs for each body at each window, panes taken as shot out.

| Office | Get in | See in | Proposal |
|---|---|---|---|
| (48, 0, −56), ground | **yes**: small and standard with a plain jump in half a second, large with a jump and a crouch (20 of 72). All get out again | yes | group 1 |
| (48, 4, −56), upstairs | no, any body | from the ground only a pale ceiling and wall | leave it |
| (48, 4, −40), upstairs | no, any body | the same | leave it |
| (48, −4, −64), basement | no: walls on every side, no window | no; the door's panes are frosted | leave it |
| (48, −4, −48), basement | no: the same | no | leave it |

For the two upstairs: opened and furnished they cost 3 props each. A drawn blind costs no prop, but a block for each of the four windows (2,925 of 3,000). [With and without](blinds.jpg): from the ground hardly any difference, so the blinds are in the list as group 6 but skipped. Not looked at: the view in from a roof or an upper window across the street.

## The washstand patch, rebuilt whole

`pnpm content:rebuild` ran to its end with the patch, `content:check` included. Beyond the patch's own files it changes:

- `packages/shared/src/content/propContacts.generated.ts`: one line, the pair's flat faces
- `content/provenance.json`: one line
- `packages/client/public/thumbs/palette.json`, and new pictures `kitprops.9303194b58.webp` and `setpieces.8c82ae3ebe.webp` in place of `kitprops.0e870fab11.webp` and `setpieces.aaff1ffd12.webp`

Lane A should run it again on its own state, as other pieces will be in the same pictures by then. In a cloud container it needs `CHROMIUM=/opt/pw-browsers/chromium`, and about 2 GB of free disk for the build.

## The rest of the bare places

Six places are drafted now, see below. What is left then, at 1,485 of 1,500 with 15 kept free, waits:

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

13 props, not 14: the second portrait in DeVarne took one, so Wexcombe has no rug. **1,485 of 1,500, 15 free.** Kinds, blocks, lights and draws as before.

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
