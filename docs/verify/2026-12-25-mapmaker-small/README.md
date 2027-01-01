# MapMaker's small repairs of 25 December 2026

Lane A's lead. Branch `wip/small-next` (before 25 December, 16 UTC: `wip/fixes-20261225-mapmaker`), one commit for each repair, each with a test that fails without it. No map format change, no map file changed, nothing solid moved in a finished map. A building saved before is drawn and numbered as it was until its next edit.

| Repair | Before | Now | Commit |
|---|---|---|---|
| **Gables and lean-tos (GABLE-FOOT)** | at the eaves one looked past the board into the dark end of the roof (10 × 18 cm) | the boards reach down to the outline; drawn only | ce9168809 |
| **Hip and pyramid roofs (HIP-TEETH)** | saw teeth along every edge, up to a metre deep | straight edges with a board on them, up to twelve strips a side, all in one plane | 32ecfecef, f8427a06c |
| **A pair of windows where an inner wall meets it (WINDOW-ON-A-WALL)** | both windows cut to frameless halves | both stay whole, the inner wall ends between them; where there is no room the tool says so | b5633fd62 |
| **Windows in a basement's outer wall (BASEMENT-WINDOWS)** | four newer styles went in, against the ground | refused like the others | 817ff5018 |
| **Posts and stairs (POST-OUTSIDE)** | a post on an open side stood 25 cm outside; the problem list complained of MapMaker's own stairs | posts stand in line inside, no such line on 650 buildings, 39,168 stairs and 320 basements | 954ef3c80 |
| **What hangs isn't floating (HUNG-FLOATS)** | banners and boards on walls, and a roof resting on its walls, were "floating"; Settle laid them on the ground, or under a room's floor | left where they hang or rest; what does float comes down onto the floor under it. On 49 maps, 13,258 things near the ground: 82 called floating before the third part, 78 now (the four roofs) | 7f3aea5d6, 5a6b308d1, c84d07758 |
| **Old packs' buildings and streets (OLD-TILES-OFFERED)** | eleven tiles in Kenney's and Quaternius' models on offer, with bare grey cards | not offered any more; maps that have them open, play and can be edited as before | 8beab78b3 |
| **Back to map from the Structure Designer (BACK-TO-MAP,** request 43, St. Jasper's session) | the whole map's faces were worked out again: 2.4 s of work on St. Jasper's | the view keeps what it had: 0.7 s (their measurement). While one designs, the page holds 435 MB in place of 235; its peak is lower (486 for 572) | b56c53bfa |
| **The Side Stair's card** | showed the wall behind the flights | shows the flights | 14ff66896 |
| **Your own key in the texts (VEHICLES-OLD-KEY)** | two lines named the old key until a reload | they follow at once | b98b87342 |
| **An empty ghost (GHOST-EMPTY)** | the Build tool made an empty picture object, with a warning in the console, over a door just put in | none | 393512011 |
| **The help of "Open under"** | described one stair | says what the switch does on any tile that has it | 9d65b40c8 |
| **"Style Pack" on the card after a match** | "New tileset" | the word MapMaker uses | 771ca5900 |
| **A step list places bot hints** (request 40, St. Jasper's session) | by hand only | op `hint` | a9222a57d |
| **For the tests:** wait one frame longer on a slow card (EDITOR-LABELS-LATE); the nightly list of unsteady tests (NIGHT-FLAKES) | | | f3481e43d, 529404c19 |

## Pictures (High, before and now)

Gable, from the front and from the side:

![A gable's end before and now](gables-high.jpg)

Hip roof, from the ground and at its corner:

![A hip roof before and now](hips-high.jpg)

Posts along an open side, drawn from the map's own boxes:

![Posts along an open side before and now](posts.jpg)

Twin windows where an inner wall meets them, from outside and inside, drawn the same way:

![Twin windows before and now](windows.jpg)

The thin dark line at the joint of a gable's new end is the hidden edge of the slanted board shining through; the drawing batch of the same train takes it away (`docs/verify/2026-12-25-walks-pines-joints/`).

