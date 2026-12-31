# QUEUE-TRUE: what of the list is done, and what is really open

Read on 31 December 2026: `docs/QUEUE.md` on `wip/notes-b` c16bda9b35, the sections “Bugs”, “Easy wins” and “Known issues and loose ends”, against main 45382a9876. Only reading and counting; no code and no list changed.

- **188 entries are landed** and can go to Done (1a and 1b), **29 more are closed for another reason** (1c).
- **25 are really open** (list 2).
- 34 stay as they are (list 3), and 58 are lane A’s and were not judged.

**How “landed” was proven:** the commit or merge is in main, and where a count is given its own lines still stand in main’s code (“48 of 48” means: lines of code it added, and how many are there today; the missing ones were changed by later work). On top of that the 210 test files that belong to these entries ran on main: 3,044 tests, all passed. Where a picture would have to be seen again, it says “not checked”.

Each entry is named by its first words exactly as they stand, in `first-words.json` as well: a line of QUEUE that begins with them is that entry, and no other line does.

## 1a. To Done: landed

| line | first words | proof |
|---|---|---|
| 576 | `` - **LOW-BARREL-FIRE (18:07 UTC 12-30, seen by core-feel):** `` | commit 47dbb5433b (merge); in main since the round 45382a9876. The line still says it waits for our next round |
| 578 | `` - **Mended, on main since 06:00 UTC 12-31 (45382a9876).** ** `` | merge 47dbb5433b; main 45382a9876 |
| 579 | `` - **PADS-LIGHT** (core-feel, 12-30): a jump pad's ring is 6, `` | commit 9ec0d5c915, 48 of 48 lines still there |
| 582 | `` - **SLIDEPEEK-PARK (13:07 UTC 12-30):** the flow `slidepeek` `` | commit 5e1bb8f0d6, 4 of 4 lines still there |
| 583 | `` - **GLASS-BOT-STICK (13:46 UTC 12-30, seen by the Architectu `` | commit 819b4a1088, 50 of 50 lines still there |
| 586 | `` - **SMALL-BODY-AMMO (00:04 UTC 12-30, found by lane A):** a `` | commit c802fea747, 14 of 16 lines still there |
| 588 | `` - **Done, on main since 15:26 UTC 12-29 (ca3576203).** **JAM `` | commit b7be958625, 49 of 49 lines still there |
| 596 | `` - S · B (the same; `wip/couch-scope`) · **PAD-BREATH: with a `` | commit 63da1f412f, 169 of 173 lines still there |
| 598 | `` - **P1** · XS · B (core-feel session, claimed 19:15 UTC 12-2 `` | commit 7e03a599a2, 66 of 66 lines still there |
| 599 | `` - **P3** · XS · B (core-feel session, claimed 19:24 UTC 12-2 `` | commit 2bef7c11f8, 27 of 27 lines still there |
| 600 | `` - S · B (core-feel session, claimed 19:15 UTC 12-24, after t `` | commit 9c881e1823, 103 of 118 lines still there |
| 601 | `` - **P3** · XS · B (core-feel session, given 20:23 UTC 12-24, `` | commit 4a320be7a5, 57 of 61 lines still there |
| 602 | `` - P2 · XS · B (core-feel session, the lead's word 20:58 UTC `` | commit 742bb8cb91, 162 of 162 lines still there |
| 603 | `` - S–M · B (perf session, from 15:51 UTC 12-24; `packages/cli `` | commit 14ccf3450f, 326 of 331 lines still there |
| 604 | `` - M · B (Capacity session builds step 1, the perf session re `` | commit 3c11b974e9, 252 of 300 lines still there |
| 606 | `` - **P1** · M · B (perf session, from 12:27 UTC 12-24; `packa `` | commit f5f6cae14a, 69 of 74 lines still there |
| 607 | `` - **P1** · S · B (lead, from 07:43 UTC 12-25; `wip/fix-death `` | commit 04056aa3ef, 101 of 109 lines still there |
| 608 | `` - S · B (weapons, after the next gameplay round's card; `pac `` | commit 4d32d61eac, 70 of 74 lines still there |
| 609 | `` - S · B · **MSG-NO-ADDRESS: two messages meant for one playe `` | commit 8a1e96806b, 7 of 7 lines still there |
| 610 | `` - M · B · **COUCH-MIDMATCH: nobody can sit down or leave dur `` | commit 72df6efc15, 312 of 325 lines still there |
| 612 | `` - S–M · B · **COUCH-SIDES: player 1 can't put the players of `` | commit 886c7b25c0, 21 of 25 lines still there |
| 613 | `` - S · B · **COUCH-PARTED: with "Your team" on the second tea `` | merge dc19e08018 |
| 614 | `` - S · B (split-screen session, `wip/fix-mode-screen-small`; `` | commit d5a7bdc720, 37 of 39 lines still there |
| 615 | `` - XS · B (split-screen session, the same branch) · **FORTS-L `` | main de17bbd7e9. The code is there; the picture at 640 x 360: not checked |
| 616 | `` - S · B · **TOUCH-FEED-LEFT: on a phone held sideways, left- `` | commit 0fe33dd824, 81 of 81 lines still there |
| 618 | `` - S · B · **DED-FILL-CHURN: on a server with more places tha `` | commit a4ef95f4ba, 92 of 93 lines still there |
| 619 | `` - XS · B · **Built: `wip/fix-set-sides` 73d3679fd, for the n `` | commit 73d3679fd4, 68 of 68 lines still there |
| 621 | `` - S · B (core-feel, on `wip/fix-mode-rules`) · **OUTSIDE-BY- `` | commit b77150a0a1, 30 of 31 lines still there |
| 622 | `` - S · B (weapons, after CQ01-PROJ-SHOT's two scorecards) · **SIDESTEP- `` | merge 32901fb93d |
| 623 | `` - S · B (weapons, claimed 12:28 UTC) · **SPAWN-UNSEEN: a sta `` | commit 2205c650f1, 17 of 17 lines still there |
| 624 | `` - XS · B (weapons) · **OWN-STAR-FRAME: your own muzzle star `` | commit 58bc4f3608, 10 of 10 lines still there |
| 625 | `` - XS · B (`e2e/run.mjs` only) · **BOARD-FOUR: the look at th `` | commit 57c22dbbe8, 4 of 4, and f4534796e7, 3 of 3; tests only |
| 626 | `` - XS · B (the lead, claimed 14:58 UTC 12-23) · **WARM-UP-ONE `` | commit 6c25d51c51, 50 of 50 lines still there |
| 627 | `` - S · B (split-screen session) · **GUEST-HUD: with three or `` | commit 4a560d135f, 13 of 13 lines still there |
| 628 | `` - S · B · **PARTY-ONE-SIDE: friends who follow your invite l `` | merge 2d627df4ed |
| 629 | `` - S · B (`game/view.ts`, `content/retryLoad.ts`, `content/cr `` | commit 9a680b5e97, 190 of 196 lines still there |
| 630 | `` - S · B (the lead; **built, `wip/fix-piece-refused` 6da46bc2 `` | commit 6da46bc25a, 270 of 288 lines still there |
| 631 | `` - S · B (`game/session.ts`, when the results card may come; `` | commit 4387eeb695, 97 of 102 lines still there |
| 634 | `` - XS · B (core-feel, in work since 07:04 UTC 12-24; `package `` | commit 0d67097a40, 37 of 37 lines still there |
| 635 | `` - XS · B (found in the campus' pictures, 07:34 UTC 12-24; `p `` | commit 9a9145e685, 5 of 7 lines still there |
| 637 | `` - S · B (weapons, after CQ01-PROJ-SHOT's two scorecards) · **MOUNT-EAR `` | commit ffd630970d, 14 of 19 lines still there |
| 638 | `` - S · B (weapons, after the Group 1 counters; `packages/shar `` | commit 91a807e093, 10 of 10 lines still there |
| 639 | `` - S · B (weapons, after Bomb's guards) · **MINE-ABOVE: two b `` | commit 7a1f8ed23c, 2 of 2 lines still there |
| 642 | `` - S · B (weapons, asked 20:36 UTC 12-23, after Zombies on th `` | commit 5c8eb626d6, 51 of 55 lines still there |
| 643 | `` - S · B (weapons session, built; found while proving the Bar `` | commit a38a029995, 45 of 45 lines still there |
| 644 | `` - P3 · XS–S · B (weapons session, after JAM-SPOTS; `Match.st `` | main 7d4212bc60 |
| 645 | `` - S · B · **SERVER-SHRINK: a server filled past a map's team `` | commit e01a07cdec, 41 of 42 lines still there |
| 646 | `` - S · B · **MATCH-OVER-500: signed in, a match with more tha `` | commit 5df53a8917, 71 of 71 lines still there |
| 647 | `` - S · B · **VOTE-OVER-CARD: on a laptop the vote for the nex `` | commit 10f6e5ea5f, 5 of 6 lines still there |
| 648 | `` - XS · B · **DOWNED-BOX-OVER-CARD: "Downed by…" stays up ove `` | commit 0891fb02ef, 2 of 2 lines still there |
| 649 | `` - S · B (core-feel wrote it, the lead brought it forward) · `` | commit 333c6e832a, 25 of 25 lines still there |
| 650 | `` - XS · B (core-feel, an hour at most, after the round's chec `` | commit 9cf8fc67ea, 23 of 23 lines still there |
| 651 | `` - XS · B (lead) · **SQUAD-RADAR: in Zombies, Horde and co-op `` | commit 4971e5b235, 17 of 19 lines still there |
| 652 | `` - XS · B (split-screen session, on `wip/fix-mode-screen`) · `` | commit 65dd9decd1, 39 of 50 lines still there |
| 654 | `` - XS · B · **LOW-GHOST-GUN: on Low, the gun of a see-through `` | commit 1abfaa6ca9, 75 of 75 lines still there |
| 655 | `` - XS · B (weapons) · **MARKERS-IN-WATER: the markers over te `` | merge 75f4a796cc. The line does not say so |
| 656 | `` - XS · B · **ESC-BEFORE-LOCK: the pause menu closes by itsel `` | commit 41c0e2d31f, 97 of 97 lines still there |
| 657 | `` - S · B (split-screen session, after MODE-SCREEN) · **CARD-O `` | main 95910c728 and dadd1891d; its rest (left-handed feed on the left score) is cured by TOUCH-FEED-LEFT 0fe33dd824, 81 of 81 |
| 658 | `` - XS · B (match screen; `session.ts` 3167, `#banner` in `sty `` | commit 0d5ad3931a, 21 of 21 lines still there |
| 659 | `` - XS · B (`environment/envMaterials.ts`) · **ROCK-DARK-ON-LO `` | cured with ROCK-LOW, c8a8d95ed7, 32 of 32 lines |
| 660 | `` - XS · B (lead, on `wip/fix-rewards-reach`) · **STORY-REWARD `` | commit cb49c71b13, 24 of 30 lines still there |
| 661 | `` - S · B · **SPLIT-CARD: with two players on one screen the c `` | commit 1176e46a4b, 26 of 33 lines still there |
| 662 | `` - S · B · **STORY-VOTE: after a Story match the vote for ord `` | `afterMatch.ts:57` afterChoices offers no vote after a Story match; `afterMatch.test.ts` |
| 663 | `` - XS · B (perf) · **LONE-CRACK: a white crack stands in the `` | merge ec1d5fc826 |
| 664 | `` - S · B (perf, claimed 15:56 UTC 12-25, HANDOFF; **for lane `` | commit e6df61bfc0, 100 of 104 lines still there |
| 666 | `` - S · B (perf, a later step; the lead's word 17:34 UTC 12-25 `` | commit 89e67c8d8a, 2 of 2 lines still there |
| 667 | `` - S · B (perf, proposed 15:56 UTC 12-25) · **VEIL-DRAWS: beh `` | commit 5a13c3a69b, 28 of 28 lines still there |
| 668 | `` - S · B (perf, proposed 22:12 UTC 12-25) · **COCKPIT-WARM: t `` | commit 6f7292d7e0, 65 of 66 lines still there |
| 671 | `` - S · B (perf, claimed 15:29 UTC 12-25, HANDOFF) · **PICKUPS `` | commit 84fb0ec35c, 131 of 132 lines still there |
| 672 | `` - S · B (perf, after RAIL-LIGHT) · **SHADERS-LATE: on a slow `` | commits ea75d31663 (20 of 20) and 8ba00fa8e2; `askedAsDrawn.ts`, `newInScene.ts` |
| 673 | `` - XS · B (perf) · **LEFT-EARLY-TEXTURES: a match left before `` | commit a74e935c94, 19 of 21 lines still there |
| 674 | `` - S · C · **SPAWN-DOUBLE: on Pantry Raid's Capture the Flag `` | commit a8307cc0e3, 45 of 45 lines still there |
| 676 | `` - S · B · **SPLIT-EDGE-SHADE: on Low and Medium the picture' `` | commit 681034a89b, 59 of 59 lines still there |
| 677 | `` - XS · B (weapons) · **SWITCH-FRAME: alone, a shot made on t `` | commit 78eef7487f, 8 of 8 lines still there |
| 678 | `` - XS · B (weapons) · **NO-FLASH-GUNS: guns set to have no mu `` | commit 1c4be523c2, 9 of 9 lines still there |
| 680 | `` - S · B (core-feel, `wip/fix-mount-flash`) · **MOUNT-FLASH: `` | commit f7b0dc49ef, 8 of 8 lines still there |
| 681 | `` - **BT-WAIT-LINE: built, not checked on GitHub** (split-scre `` | commit ccff50e375, 55 of 65 lines still there |
| 682 | `` - **SPLITPOSE-TIME: built, read by the lead (right), in `wip `` | commit 27bea8b87d, 5 of 5 lines still there |
| 683 | `` - XS · B (core-feel, later) · **SEAT-SMOKE-BALLS: from a dam `` | commit 87edc61a23, 3 of 3 lines still there |
| 684 | `` - S · B (core-feel, after SEAT-SMOKE-BALLS; pictures first, `` | commit 7c1671888d, 13 of 13 lines still there |
| 685 | `` - XS · B (core-feel, after SSAO-OVER-FX) · **WATER-EDGE-DOTS `` | commit d149dfaf03, 11 of 13 lines still there |
| 686 | `` - S · B (core-feel, after ROCK-LOW; pictures first, the owne `` | commit d345d331aa; main c986655dc |
| 688 | `` - S · B (core-feel, in work since 03:12 UTC 12-24, ahead of `` | commit a2cbbf6b44, 3 of 3 lines still there |
| 689 | `` - S · B (core-feel, now; pictures first, the owner sees them `` | commit c8a8d95ed7, 32 of 32 lines still there |
| 690 | `` - XS · B (core-feel, later) · **ROCK-REPEAT: the rock pictur `` | commit 02b05d4c15, 11 of 11 lines still there |
| 692 | `` - XS · B weapons (two commits of their own on `wip/cq01-proj `` | commit 9c06f76145, 3 of 4 lines still there |
| 693 | `` - XS · B (lead) · **OLD-PAGE-PIECE: a friend whose page is o `` | commit d37bb9cff5, 41 of 47 lines still there |
| 694 | `` - XS · B (split-screen session's menu work, after its order) `` | commit 5f09696c0d, 18 of 24 lines still there |
| 695 | `` - XS · B (the lead, 19:47 UTC 12-24, with SKY-CUT) · **CLOUD `` | commit 7bf9728943, 91 of 91 lines still there |
| 696 | `` - XS · to find · B (perf, next; asked 23:57 UTC 12-23) · **C `` | the cause named there (faces 0.38 to 0.43 mm apart) is covered by FACES-NEAR 4dc834a0c7, 316 of 329, which joins blocks up to 1.5 mm apart. Picture: not checked |
| 698 | `` - XS · B (lead) · **RECAP-HOLD: the browser flow `pingrecap` `` | commit 44ed11ef0b, 2 of 2 lines still there |
| 699 | `` - S · B (St. Jasper's session builds it, the lead takes it o `` | commit d13600912f, 214 of 215 lines still there |
| 700 | `` - XS · B (St. Jasper's session, on `wip/fix-picture-refused` `` | commit a490384047, 17 of 18 lines still there |
| 701 | `` - XS · B (lead) · **BORDER-EDGE-PAST: in MapMaker the border `` | merge 63d494b8cf |
| 702 | `` - XS · B (split-screen) · **RIDER-SLIDE: a newcomer who take `` | commit 63061308bb, 41 of 41 lines still there |
| 703 | `` - XS · B (built by perf, measured by the campus session) · * `` | commit 9d875b094a, 47 of 47 lines still there |
| 710 | `` - S · B · **DIAGONAL-STOP: a player who runs exactly along a `` | commit def7bb0058, 67 of 71 lines still there |
| 713 | `` - S · C · **FOREST-OVER-WATER: no land under a forest or sky `` | commit 41180c6340, 26 of 26 lines still there |
| 715 | `` - S · B · **MM-BORDER-SCULPT: in MapMaker the cliffs, forest `` | commit f658f21616, 75 of 76 lines still there |
| 716 | `` - **Mended by lane B, on main since 21:43 UTC 22 Dec, 3167d7 `` | summary line, everything in it is on main |
| 717 | `` - **Mended, on main since 22 Dec (their full entries: this l `` | summary line, everything in it is on main |
| 718 | `` - **Mended, on main since 23 Dec (17:01:07 UTC, e9ebcaad6, L `` | summary line, everything in it is on main |
| 719 | `` - **Mended, on main since 23 Dec (04:23:30 UTC, 124adc786; t `` | summary line, everything in it is on main |
| 720 | `` - **Mended, on main since 23 Dec (01:11:57 UTC, 0c05cf848; i `` | summary line, everything in it is on main |
| 734 | `` - XS · B (weapons session, with its next look at bots at a h `` | commit 4753a2b0e7, 29 of 29 lines still there |
| 735 | `` - XS · B (weapons session, later; found reading BOT-OWN-EYE- `` | commit f6e03e14b8, 17 of 17 lines still there |
| 736 | `` - S · B (perf session, after STORY-RETURN's pictures; found `` | commit fbbe2b38a8, 120 of 120 lines still there |
| 738 | `` - XS · B (`session.ts`; found in a memory check of the menu, `` | commit 49601511b3, 1 of 1 lines still there |
| 739 | `` - XS · B (perf session, after LOADING-WAIT-HOLDS; `packages/ `` | commit a273ebfdfe, 23 of 24 lines still there |
| 740 | `` - S · B (core-feel, after DOOR-SLITS, once GPT has answered `` | commit 452f587aa9, test 6915b41e37 |
| 741 | `` - S/M · B (core-feel, `wip/fix-parked-creep`; `packages/shar `` | commit c0f104a26d, 21 of 21 lines still there |
| 742 | `` - S · B (core-feel, `wip/fix-vehicles-steer` 4a6ac28e7) · ** `` | commit 4a6ac28e74, 7 of 7 lines still there |
| 744 | `` - S · B (weapons, claimed 11:54 UTC 12-24; `sim/match.ts`'s `` | commit 472a60c124, 9 of 13 lines still there |
| 745 | `` - XS · B (the lead takes `sim/catchFloor.ts` for this one ch `` | commit 958b0f60d4, 94 of 96 lines still there |
| 746 | `` - XS · B (the lead since 05:49 UTC 12-25, `sim/physics.ts` ` `` | commit a76ffd000b, 132 of 138 lines still there |
| 747 | `` - S · B (core-feel, `sim/physics.ts`; after INVERTER-CUES an `` | commit a76ffd000b, 132 of 138 lines still there |
| 748 | `` - S · B (weapons session, after PLACED-POSTS' matches; `sim/ `` | merge 40995adf05 |
| 750 | `` - S · B (split-screen session, after the light's switch; `si `` | commit 25e974d94e, 148 of 151 lines still there |
| 751 | `` - XS · B (split-screen session; given by the lead 13:21 UTC `` | main b4d00ab58; tests only |
| 753 | `` - S · B (core-feel, `game/waterVisuals.ts`; before WEDGE-STI `` | commit 0fa40bc021, 114 of 114 lines still there |
| 756 | `` - XS · B (tests only; the lead; `e2e/run.mjs`, the runner's `` | commit a7debd603b, 2 of 2 lines still there |
| 757 | `` - XS · B (weapons session; `bots/vantage.ts`, `bots/postView `` | commit 4421b88c8d, 21 of 21 lines still there |
| 758 | `` - XS · B (weapons session, `sim/movement.ts` `stepMovement`; `` | commit 51d80e726a, 9 of 9 lines still there |
| 759 | `` - S · B (weapons, after OUT-OF-PLAY-BELOW; `packages/shared/ `` | commit bdcbc54912; main de17bbd7e9 |
| 760 | `` - S · B (lead; `wip/fix-storey-heights`, claimed 18:12 UTC 1 `` | commit 8b8a42e50a, 127 of 127 lines still there |
| 761 | `` - S · B (weapons, after LADDER-BEHIND; what touches `nav/` a `` | commit 692dc6c07b, 62 of 70 lines still there |
| 762 | `` - XS-S · B (weapons session, the lead's word 21:51 UTC 12-24 `` | commit f531854a1c, 38 of 38 lines still there |
| 763 | `` - XS · B (weapons session, `sim/modes/bomb.ts` and `hostage. `` | commit 2e6d715ecd, 12 of 12 lines still there |
| 769 | `` - S · B (found by the lead in ATTACH-3's pictures, 03:11 UTC `` | commit ed308e2c04, 38 of 38 lines still there |
| 770 | `` - XS · B (the HUD; found by the Athletics session, 09:40 UTC `` | commit 8b61aed227, 136 of 145 lines still there |
| 771 | `` - XS · B (the lead; found through `arsenal`'s red runs at th `` | commit 72824b7a7c, 86 of 86 lines still there |
| 776 | `` - XS · C (campus session; `brain.ts` with lane A) · **SKI-BE `` | commit 62fc1609f6, 58 of 66 lines still there |
| 777 | `` - S · B (campus session, patch on lane A's bot batch; found `` | commit 36a8ef6ecf, 65 of 76 lines still there |
| 780 | `` - XS–S · B (lead looks first; `packages/client/src/backdrop. `` | commit 7bf9728943, 91 of 91 lines still there |
| 781 | `` - XS · B (the lead, 01:28 UTC 12-25, claimed and built; ride `` | commit 901ce5b1ce, 31 of 31 lines still there |
| 782 | `` - XS · B (the lead; `standsInPlay` in `sim/match.ts`) · **PE `` | commit c8414d8251, 34 of 34 lines still there |
| 784 | `` - XS · B (perf, after ASSET-ADDRESSES; `tools/perf/perf96.mj `` | main d523e333c9; `tools/perf/perf96.mjs` |
| 785 | `` - M · B (perf, after VEIL-DRAWS; a finding first) · **HOST96 `` | commit 74c6183679, 133 of 133 lines still there |
| 786 | `` - S · B (weapons session for the lead, given 19:35 UTC 12-25 `` | commit cb6a6c24af, 63 of 71 lines still there |
| 787 | `` - XS · B (split-screen session, next play round; `style.css` `` | commit fc75b4fbcd, 54 of 54 lines still there |
| 788 | `` - XS · B (the lead) · **CHAT-TO-IDLE: the chat box doesn't o `` | commit c5c5026c60, 12 of 12 lines still there |
| 791 | `` - S · each flow's owner (lane A, 20:59 UTC 12-25; found with `` | main 2e59452cc7 |
| 794 | `` - S · B (lead, claimed 13:40 UTC 12-24; `wip/fix-nav-reused` `` | commit e717c55908, 19 of 19 lines still there |
| 813 | `` - S · B (perf session) · **WARM-PICKUP-INST: the pickup ring `` | cured by SHADERS-LATE: `warmDropRing` in `pickupVisuals.ts:521`, called in `view.ts:8027`; `warmDraws.test.ts` |
| 814 | `` - S · B (perf session) · **WARM-PBR-INST: a PBR material fir `` | cured by SHADERS-LATE: `askedAsDrawn.ts` asks each batch as play draws it. The first-named mesh was never found, so by the rule, not by that mesh |
| 816 | `` - S · B (perf session) · **WARM-CLOUD-2: 26 more lit materia `` | 3f5e5fe56e (70 of 71) and 16cc2e5266 (60 of 61); the sites left over are dressed before they are drawn since 8ba00fa8e2 (`newInScene.ts`) |
| 824 | `` - S · B (perf session) · **HUD-CUE-DIVS: a match's cue divs `` | commit 31e043f7e6, 8 of 10 lines still there |
| 825 | `` - **SS-SEAT2-SHADOW · split screen at High: the second playe `` | commit b1d608327e, 50 of 50 lines still there |
| 829 | `` - S · B (the core-feel session; the lead 20:48 UTC) · **MR06 `` | commit 34c257bad0, 29 of 29 lines still there |
| 842 | `` - S · B · **M01 · retained match scenes: a lazy chunk's styl `` | M01 and its follow-ups: fix-m01-css-retry f21d4c93bb, and the one it calls open, M01f, 9cd5306dfb |
| 847 | `` - ~~XS · B · **Far muzzle stars dropped when a frame is long `` | merge ee52031b21 |
| 848 | `` - S · B · **Reopened (lead, 12:20 UTC): the far star's two C `` | d819326882 (11 of 12), and the distance print it asks for: 91f8dab604 |
| 855 | `` - S · B · **Investigation: a body rests on a 0.3 m slab's si `` | merge eacb20763b; looked into, no change needed |
| 858 | `` - XS · B · **Built on `wip/fix-env-template-leak` (2026-12-17, the core-feel session): a ` `` | merge ab5daae496; `disposed` in `environmentVisuals.ts` |
| 859 | `` - S · B · **Mode HUD text overlaps (found 2026-12-17 verifyi `` | commit eb216939eb |
| 865 | `` - ~~e2e teams, phone 900 × 415 "Start stays in view…" (2026- `` | merge 2b5e4a5f06 |
| 882 | `` - **WM01** (owner, 2026-12-15; GPT `WATER-MARKER.md` on `wip `` | merge 42d818fb29 |
| 899 | `` - **DS01–DS04, display scale and High's render targets** (P1 `` | merge 2031baa7b2; ef8de5738c, 156 of 157 |
| 944 | `` - S · B · **Flaky e2e splitscreen9** (2026-12-15): "with a w `` | merge aacb939ef1 |
| 946 | `` - **Urgent, lane A (2026-12-15, from the review of the outsi `` | merge b29ed933d6 |
| 947 | `` - **Urgent, built: `wip/fix-late-model-load` 748d2a943c (att `` | merge f9ec87582f |
| 948 | `` - **Urgent, built: `wip/fix-rejoin-full` 1fffc03b1e (N07 + N `` | merge 9531fbcd21 |
| 949 | `` - **Closed 2026-12-22 (checked on main):** N09 (a reused slo `` | says so itself |
| 950 | `` - S · B · **N03 + N04** (P1, the split-screen session, owner `` | commit f7158b6229, 110 of 110 lines still there |
| 977 | `` - S · C · **FAR-TREES-PALE: far trees on the hills outside a `` | commit 65c8e268e9, 11 of 11 lines still there |
| 978 | `` - S · D · **WEBGPU-9-BUFFERS: with `?renderer=webgpu` no fra `` | commit 0ae5c2ef63, 51 of 51 lines still there |
| 979 | `` - S · C · **DRY-GRASS-GRID: Flavius Rule's dry grass outside `` | commit 491e77665e, 40 of 51 lines still there |
| 980 | `` - XS · C (core-feel, `wip/webgpu-fade`, after the ground; cl `` | merge 86e4c255ad |
| 985 | `` - XS · B (weapons session, on the lead's order 13:33 UTC 12- `` | commit c15b2187bc, 105 of 110 lines still there |
| 987 | `` - S · B (weapons session, on the lead's order; claimed 16:13 `` | commit 711de1131b |
| 988 | `` - XS · B (weapons session, after COVER-DARK; claimed 14:38 U `` | commit 621b693dd6, 42 of 42 lines still there |
| 989 | `` - S · **ready, in the small bot batch** · C (the campus sess `` | commit c9dcbb5dd2, 105 of 105 lines still there |
| 991 | `` - S · **ready, in the small bot batch** · B (lane B's lead, `` | commit 2f8b2457e8, 42 of 42 lines still there |
| 995 | `` - S · **On main since 22:58:02 UTC 27 Dec (fdd842334f), with `` | commit 3eae6c455a, 14 of 14 lines still there |
| 1001 | `` - XS · B (test only; the lead, 23:24 UTC 12-24) · **Two chec `` | commit 63a182ac2e, 5 of 5 lines still there |
| 1004 | `` - XS · B · **Built on `wip/fix-env-template-leak` (2026-12-17, the core-feel session, with `` | merge ab5daae496; `perfOverlay.ts:120` |

## 1b. The long review lines: lane B’s part is landed

Every branch they name for lane B is merged. 910, 916, 923, 933 and 938 also hold lane A’s parts, which I did not judge: move those once lane A says the same.

| line | first words | merges on main |
|---|---|---|
| 866 | `` - **GPT audits at a1535afa, lane B's share** (owner, 2026-12 `` | MR01–MR06 f8f4dc0582, HC03 dfedfdfc3a, BR01/BR02 9d06da503b, BR03 eed7f95b15, R03 b1d608327e and the SHADERS-LATE work |
| 880 | `` - **GPT audits at 394cf4bd, lane B's share** (owner, 2026-12 `` | BT01 afb23de736, BT02 ca8929663f, MV01 9e893629d0, MV02 8febfdd2d8, MV03 e9d24b41a0 |
| 883 | `` - **GPT audits at 189b3adc9, lane B's share** (owner, 2026-1 `` | T03/A02 c504821f5b, LR01 and LR03 landed with their branches |
| 888 | `` - **GPT design proposals, feasibility review** (owner, 2026- `` | UX01 e797c9fad8, 36 of 36 (d3b907c92a) |
| 890 | `` - **GPT audit sets 1 and 2, lane B's share** (lane A's lead' `` | I01/I03 5ea34ae20e, GR01/GR02 489efa1ce6, HU03–HU06 d3ebf1618b, R05 4d9ffe070f, T04 05319b9e59. Two small rests are in list 2 |
| 900 | `` - **Map format collision v77** (urgent, M · A; GPT master li `` | v77, v78 and v79 are all on main |
| 908 | `` - **GPT's Home and MapMaker proposal (EXPERIENCE-PROPOSAL.md `` | search outside the pack is there (`palette.ts:490`), UX01 too |
| 910 | `` - **GPT match-endings, landing-risk and performance-calibrat `` | LR01, LR03, T03, A02 as above |
| 916 | `` - **GPT bot-transition, worker-recovery and mixed-version au `` | BT and MV as above |
| 923 | `` - **GPT host-continuity, map-recovery and browser-resume aud `` | MR, HC03, BR as above |
| 933 | `` - **GPT team, HUD, character-scheduling and graphics-recover `` | HU, GR as above; A04a–c cae19e2c89 |
| 938 | `` - **GPT controller, async-lifetime and Chrome-delivery audit `` | I01/I03, T04, R05 as above; M02 f9ec87582f |

Two small things in 890 have no code on main: a short notice while the graphics come back after a lost context, and the black wall on Maple Court (`map_merged_512`; not checked). They belong with the lost-context entry in list 2.

## 1c. To Done: closed for another reason

| line | first words | why |
|---|---|---|
| 584 | `` - **DYERS-EAST-SHELTER (13:53 UTC 12-30, found by core-feel, `` | mended in the draft itself (version 3) |
| 587 | `` - **POSE-CAP-COUCH (looked at 30 December, core-feel): keep `` | looked at, stays at twelve |
| 605 | `` - XS–S · B (core-feel, `packages/shared/src/sim/physics.ts` `` | dropped |
| 617 | `` - S · B · **PAD-DOWN-DEAD: on a controller D-pad down respaw `` | as meant |
| 620 | `` - XS · B (core-feel, after MODE-RULES' joining again) · **OU `` | split: the fault is OUTSIDE-BY-WHO-ASKS (landed), the rest was looked at with it |
| 636 | `` - XS · B · **OLD-CONTEXT-LINE: after a lost graphics context `` | nothing to do |
| 640 | `` - XS to try, then S · B (weapons, after CQ01-PROJ-SHOT's two `` | tried, closed |
| 641 | `` - S to find · B (after CQ01-PROJ-SHOT's scorecards: it touch `` | closed in its own words; 6 of 6 games end |
| 653 | `` - XS · map notes, the owner's (lane A, 12:47 UTC 12-28; coun `` | a map note, not a fault of the code |
| 665 | `` - XS · B (perf, 16:21 UTC 12-29) · **SCORCH-BEHIND-WALL: not `` | not to be done, says so itself |
| 697 | `` - XS · B perf, measuring only · **GRASS-ON-ROAD: at one star `` | the software drawing’s own oddity |
| 707 | `` - S · C · **BELT-SEAM: a hair-wide light line where two of t `` | closed |
| 712 | `` - S · C · **VEHICLE-DIP: a ground vehicle driven exactly alo `` | measured and dropped |
| 743 | `` - XS · B (weapons, after BRIDGE-WAIT; found in the eyes' mat `` | cured with BRIDGE-WAIT |
| 749 | `` - S · B (weapons session, a commit of its own after PROJ-OWN `` | not taken |
| 755 | `` - **LOW-WAY-IN: closed, no fault** (02:09 UTC 12-26; docs/ve `` | closed, no fault |
| 779 | `` - S · B (the same, after it) · **SEA-BED: about nine bots dr `` | cured by ASHORE (b7193cec3a) and the water batch: Norman Shores, Team Deathmatch, 24 bots, four matches of six minutes, none drowned (the entry said about nine a match) |
| 783 | `` - S · B (weapons) · **MINE-PLACING: bots lay many mines and `` | measured, laying stays as it is |
| 792 | `` - XS · note (the lead, 03:55 UTC 12-25; the coverage map onl `` | cause found and cured as COARSE-TURNS (7680cf8be9) |
| 801 | `` - **For the campus session, request 30 (a room's roof shows `` | answered and settled |
| 811 | `` - XS · B? · **Iron Coast: a spot two bots could walk into an `` | main’s Iron Coast has a way out now: from both spots a way to all 96 starts (counted headless) |
| 823 | `` - S · ? (the lead assigns; memory only, no fix now) · **SIM- `` | closed |
| 827 | `` - S · B (perf session) · **warmvariants2: programs built in `` | taken over by the WARM-CLOUD lines |
| 856 | `` - S · B · **Bots stop on floors that give way** (follow-up t `` | Sky Islands is retired (`retired.ts:10`) |
| 857 | `` - S · B · **Sky Islands: edge walk-offs and blast throws** ( `` | Sky Islands is retired; the ledge check came with SIDESTEP-EDGE |
| 984 | `` - S · C (weapons count, builder named after it; 07:33 UTC 12 `` | dropped |
| 986 | `` - S · B (weapons session, after EMP step 3; claimed 14:38 UT `` | left as it is |
| 1008 | `` - XS · B · (check: may be done: `beams`, `tracers` and `vehi `` | the flow now asks the host’s own clock and holds the buggy in its burning band (`e2e/run.mjs`, “catches fire”) |
| 1009 | `` - ~~XS · B · Tests near their timeouts at load 16-25, CPU-bo `` | checked, nothing to mend |

## 2. Really open, what a player notices most first

| | line | first words | size | whose | what is left | files |
|---|---|---|---|---|---|---|
| 1 | 577 | `` - **NIGHT-COLOUR-JUMP (23:07 UTC 12-30, found by core-feel): `` | S | core-feel (claimed, branch `wip/night-colour-jump`) | Low, at night: the whole picture jumps in colour every few seconds. Not on main yet. | in HANDOFF’s claim |
| 2 | 573 | `` - **PHONE-TOUCH, MINIMAP-GROUND, SEAM-RELIEF (lane B, 01:41 `` | XS | lane B (branch `wip/seam-relief`) | Only its third part is left: the shimmering wall seam at St. Jasper’s. PHONE-TOUCH and MINIMAP-GROUND are built and wait for the round. | in HANDOFF’s claim |
| 3 | 766 | `` - M · open, lane B's or ours after a talk (01:14 UTC 27 Dec; `` | M | **free** | Phones, 64 players, every map: about 465 MB of pictures against a budget of 450, so later ones come in at 512 pixels. By `PHONE.md` guns take the most on the card (145 MB), then characters (102 MB); of 204 MB fetched, characters alone are 142. | `content/characterTextures.ts`, `content/ktx2Uploads.ts`, `game/deviceBudget.ts` |
| 4 | 972 | `` - M · B · **St. Jasper's on an iPad: what's left** (owner, 2 `` | M | lane B, perf | The wait for the structures near your start is on main (`spawnView.ts`, `session.ts:4453`). Left: textures by distance, cheaper shadows on tablets, frame rate on an iPad (last reading about 20). Needs a new recording first. | `view.ts`, `atmosphere.ts` |
| 5 | 754 | `` - M · B (Capacity session; `wip/stj-capacity` d00e4929c, tak `` | S | lane B, perf (the pieces themselves landed) | After a lost graphics context on High: a lamp post at St. Jasper’s comes back nearly black, Vinefall’s floors brighter. Causes unknown. | `glStateCache.ts`, `propBatches.ts`, `environmentVisuals.ts`; browser |
| 6 | 669 | `` - M · B (perf, a finding, 00:38 UTC 12-26; docs/perf/2026-12 `` | XS | lane B, perf (the rest landed) | One shader is still built in play (Frost Basin on High, 53 s in, a frame of 69 ms). Name it first. | `game/warmDraw.ts`, `view.ts` |
| 7 | 815 | `` - S · B (perf session) · **WARM-SCOPE-GLINT: the scope glint `` | XS | **free** (was perf) | The first sniper glint of a match builds its shader in the fight. Nothing on main warms it. | `game/scopeGlint.ts`, `view.ts` |
| 8 | 595 | `` - S · B or A, with the mode passes · **VANTAGE-LUCK: any edi `` | S | B or A, with a mode pass | Any edit to a map can move the bots’ lookout posts: `vantage.ts:73` still takes every n-th place. | `packages/shared/src/bots/vantage.ts` |
| 9 | 572 | `` - **BOT-AIRSTRIKE-LATE (07:19 UTC 12-31, found by lane B's c `` | XS–S | lane A (`brain.ts`) | Bots hold a kill streak’s airstrike far too long (two thrown in 12 matches), and have no ability meanwhile. | `bots/brain.ts` |
| 10 | 585 | `` - **LAMP-SOFT-LIMIT (00:04 UTC 12-30, from lane A's CORRIDOR `` | S | lane B, perf; the owner looks at pictures first | Close to a lamp the light is cut off at white: walls turn flat with a hard edge. A softer limit changes walls near lamps on every map. | the lamps’ shader part; pictures of five maps |
| 11 | 704 | `` - S · C · **CORNICE-SEAT-SHADE: under a cornice the wall is `` | S | lane B, perf | Two players on High: under a cornice the wall is about 5 % lighter for the second. | `game/atmosphere.ts` seatShadows; browser |
| 12 | 679 | `` - XS · C (not started, no order) · **REPULSION-ONLOOKER: on `` | XS | nobody, no order | On a split screen the other player hardly sees a Repulsion Cannon fire. | `view.ts` |
| 13 | 768 | `` - S · B (weapons session; measured 15:38 UTC 27 Dec, docs/BO `` | S | lane B, weapons; no hurry | A third of the bots’ EMP shots catch nothing; they may switch off their own side’s Proximity Mines (`docs/BOTS.md`, “Known gaps”). | `bots/empUse.ts` |
| 14 | 632 | `` - S · B (`pictureRetry.ts`; later) · **GREY-ASKED-ALL-DAY: a `` | S | lane B | MapMaker asks once a minute for a picture that never comes. `pictureRetry.ts` itself stops after five tries, so the asking comes from elsewhere: not checked, needs a browser. | `pictureRetry.ts`, MapMaker’s page |
| 15 | 1489 | `` - S · B · Gunplay gaps from the audit **(checked against mai `` | S | lane B, weapons | Gunplay gaps: dummies that don’t shoot back, armoured targets, a view of the round’s path. The Training Range they were meant for is retired (`retired.ts:41`): the lead’s word first whether they are still wanted. | `sim/npc.ts`, a map |
| 16 | 983 | `` - XS · B (lead) · **LOG-14-DAYS: the server's second set of `` | XS | lane B’s lead | The server’s second set of logs isn’t held to 14 days: `infra/host-setup.sh:106` limits journald only. The steps for deleting an account are written nowhere. | `infra/host-setup.sh`, docs (hub rule applies) |
| 17 | 691 | `` - XS · B · **Two small ones from the second reading of the m `` | XS | **free** | (a) a host can still set a time limit for Fort Wars (`hostPanel.ts`, “Time limit” has no exception for it); (b) a playlist that names another mode on a co-op map: read, not proven. Neither happens with what ships. | `game/hostPanel.ts`, `main.ts:939` |
| 18 | 687 | `` - S · B (core-feel, later; pictures first) · **SSAO-OVER-FX: `` | S | lane B, core-feel | Smoke’s part landed (2dc75a991). Left: on High the shading of corners lies over fires and blasts too. BLAST-DARK, which it waited for, is on main. | `game/atmosphere.ts`; browser |
| 19 | 996 | `` - XS · B perf, later · **RESET-TEXTURES: after a lost graphi `` | XS | lane B, perf | More textures counted after a lost graphics context (407 to 503 on Low). | browser |
| 20 | 981 | `` - XS · B perf, with the next look at WebGPU · **WEBGPU-GLSLA `` | XS | lane B, perf | The trial graphics (`?renderer=webgpu`) fetch a file from the engine maker’s server: it is the engine’s own default, `engine.ts:68` gives no address of ours. | `engine.ts` |
| 21 | 831 | `` - S · B (split-screen session; lead passes the test fix) · * `` | S | lane B, split screen (test only) | `splitscreen9` can read a body between two frames. No cure found on main. | `e2e/run.mjs` splitRide |
| 22 | 580 | `` - **AXIS-VIEW-SLIVER** (seen 12-30 in the software browser o `` | XS | nobody | A sliver of far grass over a near wall when one looks exactly along an axis; software drawing only. | browser |
| 23 | 945 | `` - S · ? · **Black rectangle near the horizon on Maple Court* `` | S | nobody | A black block at Maple Court’s horizon, software drawing only. Not checked today. | browser |
| 24 | 795 | `` - XS · B (lead, 03:58 UTC 12-24; seen once, cause not found) `` | XS | lane B’s lead | MapMaker’s page once didn’t come up. Seen once, no cause. | – |
| 25 | 974 | `` - ? · B · Unconfirmed: a large flat blue shape seen twice in `` | ? | lane B | A flat blue shape, seen twice in software pictures. Not checked today. | browser |

The first two are being mended already, so the first free one is **PHONE-CHARACTERS** (line 766).

## 3. Left as they are

- Wait for the owner (a word, a recording or a phone): 575, 594, 730, 954, 975, 976, 1003, 1488, 1490.
- Held, parked or waiting for an order; 752 is about the weapon light, which is a prototype and not on main: 611, 633, 670, 714, 752, 841, 982.
- Lane A’s, though the line does not begin with it: 574, 581, 726, 727, 812, 958.
- Map notes and reports: 571, 709, 723, 992, 993, 994.
- Standing work or rules, not single faults: 889, 901, 902, 927, 951, 970.
