# St. Jasper's: the five worst rooms furnished

26 December 2026, Architecture session, for lane B's lead. A proposal, tried on a copy: nothing is on the map.

List: [`steps-rooms-five.json`](steps-rooms-five.json). It goes on top of `washstand-pair-with-four-cadets.patch` and its 35 steps, `steps-gatehouse.json` and `steps-aldergrove-landing.json`. Each step's text begins with its room; `"skip": true` leaves a step out.

Pictures, before and after: [High](five-rooms-High.jpg), [Low](five-rooms-Low.jpg). Noon, from this container (software). Looked at.

| | Room | What it gets | Props |
|---|---|---|---|
| 1 | DeVarne's empty office, ground (48, 0, −56) | the bay's own choice: door open, desk, chair, bookcase | 3 |
| 2 | DeVarne's stair hall east and the strip beside it | the administration's reception: crest in the floor, board of honours, two leather sofas facing each other, officers' portraits, blue rug | 6 |
| 3 | Harlan Pryce's stair hall east, ground | a residence's sitting corner: piano, rose sofa and armchair, paintings, red rug | 5 |
| 4 | Aldergrove's stair hall south-west, upper | a place to read: full bookcase, two green armchairs, globe, blue rug | 5 |
| 5 | Brennock's entrance hall | a classroom building's collections: case of specimens, wall map, globe, a portrait | 4 |

23 props: 1,448 to **1,471 of 1,500**. No new kind (119 of 120), blocks 2,921, lights 224, draws 132 of 136 (the estimate): all as before.

## Checked

- **Bots' ways:** all 1,888 there, none longer than before by more than 14 cm. A first draft made four ways 14 m longer: the piano's place changed how the bots' floor is cut up. It stands 30 cm further along now.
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

## The rest of the bare places, reckoned

29 props are free after the five. With 15 kept, **14 can be spent.** Reckoned from what the five took; nothing drafted.

| Order | Place | Ways | What | Props | Left of 1,500 |
|---|---|---|---|---|---|
| 1 | DeVarne's stair hall east, 4, 8 and 12 m | 148, 123 | a row of pictures on each floor; no furniture, the floor is all way | 3 | 26 |
| 2 | Wexcombe's stair hall east, ground | 85 | sofa, pictures, rug | 3 | 23 |
| 3 | DeVarne's stair hall west, ground | 54 | board of honours, sofa | 2 | 21 |
| 4 | Room over the gate | 43 | table with chairs, wall map, rug | 3 | 18 |
| 5 | Brennock's stair hall west, ground | 46 | wall map | 1 | 17 |
| 6 | Gym's street lobby | not counted | trophy case, crest in the floor | 2 | **15** |
| | **Here it stops** | | | **14** | |
| 7 | Brennock's stair hall east, ground | 33 | wall map | 1 | |
| 8 | Aldergrove's stair halls, ground, two | 64, 18 | pictures, an armchair each | 4 | |
| 9 | Wexcombe's stair hall east, 8 m | 37 | three pieces | 3 | |
| 10 | DeVarne's stair hall west, 8 m | 32 | three pieces | 3 | |
| 11 | Harlan Pryce's stair halls, 8 m, two, and west on the ground | 23, 0, 11 | three, three, two | 8 | |
| 12 | Brennock's stair halls, 8 m, two | 0 | two each | 4 | |
| 13 | Wexcombe's kitchen | not counted | two work tables | 2 | |
| 14 | DeVarne's basement hall | 0 | three pieces | 3 | |
| 15 | Aldergrove's washrooms, two | not counted | one piece each | 2 | |
| | **All of it** | | | **44** | 15 too many |

Places 7 to 15 would need 30 more. **A way there:** one kit piece holding sofa, rug and paintings together, in a few looks, costs one prop instead of three. It would take the last free kind (120 of 120), and it is lane A's to weigh. Places 7 to 12 would then cost about 10 props instead of 23.

## Not proven

- No play, no real graphics card; pictures at noon only.
- The second list is reckoned, not placed.
- The climb took the pane as gone; I didn't shoot one out in a running match.
- The copy is the landing as I hold it (base b05910c7e), not main.
