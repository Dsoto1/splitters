# COI01-DRAWS: the draws at every start and pickup of `jungle_steps` (revision 11)

Lane B, performance session, 2 January 2027, on main 2da13e1a83. Software renderer: these are counts, which don't depend on the machine; no times are claimed. Ids, places and numbers only.

**Result: it passes.** No settled view goes over 650 on High with one player: 475 at most alone, 615 with a full 6v6, 584 in a Story replay. Nothing needs to change for 6v6 or Story.

Every start (26: its own direction and six round the compass) and every pickup (21: six directions), each place from its own page load: 308 views a setting. A view settles for 3 s, then the middle picture of the next 2 s (5 s with people) counts.

| High, one player | typical view | busiest view | views over 650 | most in a single picture | views with such a single picture over 650 |
|---|---|---|---|---|---|
| alone | 364 | 475 | 0 | 698 | 27 |
| full 6v6 | 425 | 615 | 0 | 840 | 149 |
| Story replay's cast | 410 | 584 | 0 | 825 | 126 |

Lane A's 658 and 669 were counted on revision 10. They don't come back at any of the 26 starts as a settled view; whether those two were single pictures of the kind below I can't tell from the note.

## The three busiest places, full 6v6: Medium and two players

| place | High, one | Medium, one | High, two | Medium, two |
|---|---|---|---|---|
| `spawn_yddkouo903` (42, 0, -6.5) | 615 | 447 | 751 | 751 |
| `pickup_sun_w` (-20.7, 0, 23.9) | 603 | 438 | 770 | 774 |
| `pickup_0odv1ugcrh` (31, -0.13, -22) | 597 | 475 | 804 | 782 |

The limit of 650 is for one player; two players together have none written down. For comparison: the map this one replaced drew 971 on High with two players (QUEUE, COI01-DRAWS, 26 December).

## The single pictures over 650

At the busiest place, the one checked picture by picture, they are the shadow cache's precaution (`REFRESH_FRAMES`, `shadowCache.ts`), and the same is taken to hold elsewhere: each of High's three kept squares is drawn again every 240 pictures, one a picture, whether anything changed or not. Standing still at `spawn_yddkouo903`, alone: 434 draws in each of 2,662 pictures, and 526 to 654 in the 33 that redrew a square. With a full 6v6: 499 to 606, and 608 to 798 in the 27 that did. No other picture after the first 5 s was over 650. A player who walks also has squares redrawn because they moved out of them; that was not counted here.

| square | draws it adds | of them plant shadows | pixels changed by it |
|---|---|---|---|
| near | 92 | 86 | 0 of 810,000 |
| middle | 220 | 187 | 0 of 810,000 |
| far | 153 | 117 | 0 of 810,000 |

(One player alone, page clock held. With two players and 11 others 0, 2 and 5 of 576,000 pixels changed, by 12 of 255 at most.)

**The cheapest cure, if one is wanted:** make the precaution rarer, for instance once a minute instead of every four seconds (one number in `shadowCache.ts`). It changes no picture as long as every real change already marks its square, which is what the precaution is there to cover: a missed one would then show for up to a minute instead of four seconds. It helps somebody who stands or fights in one spot, and hardly somebody who runs. Not built; I don't recommend it for this map, which is inside the limit without it.

## What a busy view is made of

`spawn_yddkouo903`, yaw 5.24, alone: 436 draws, 286 of them the main picture, 139 the side passes, 11 moving shadows. Of 284 main draws asked with an occlusion query, **196 show no pixel** (85 trees, shrubs and rocks; 34 effects; 24 scripted pieces; 19 ground plants; 14 static pieces; 13 pickups; 7 ground and backdrop). `pickup_0odv1ugcrh` with two players, in the moment taken apart: 669 draws, 464 of 599 asked show no pixel. Leaving such things out was tried at St. Jasper's (docs/perf/2027-01-01-stj-crowded): under 1 ms, not kept.

## Every place

The busiest settled view of each, with its direction (yaw) in brackets.

| place | at | alone | full 6v6 | Story replay |
|---|---|---|---|---|
| `spawn_yddkouo903` | 42, 0, -6.5 | 440 (4.19) | 615 (5.24) | 549 (5.24) |
| `pickup_sun_w` | -20.7, 0, 23.9 | 442 (2.09) | 603 (2.09) | 584 (3.14) |
| `pickup_0odv1ugcrh` | 31, -0.13, -22 | 456 (5.24) | 597 (5.24) | 564 (5.24) |
| `spawn_5s7w6deofj` | 39, 0, -13 | 468 (5.24) | 594 (5.24) | 575 (5.24) |
| `spawn_m8jm44lcxl` | -42, 0, 6.5 | 449 (2.09) | 592 (2.09) | 544 (2.09) |
| `spawn_wrwi25r6yr` | -40, 0, 18.5 | 459 (2.09) | 589 (2.09) | 518 (2.09) |
| `spawn_r0wmxg5lcl` | -39, 0, 13 | 451 (2.09) | 585 (2.09) | 535 (2.09) |
| `spawn_ffa04` | 41, -0.15, -17 | 475 (5.24) | 567 (5.24) | 581 (5.24) |
| `spawn_ffa01` | -41, -0.15, 19 | 460 (2.09) | 580 (2.09) | 564 (2.09) |
| `spawn_q0lnag9pse` | -40, 0, -18.5 | 448 (1.05) | 577 (1.05) | 513 (1.05) |
| `pickup_rleokbu6da` | -24, 0, 10 | 438 (2.09) | 569 (2.09) | 521 (2.09) |
| `spawn_1wd2dydktu` | 40, 0, 18.5 | 441 (4.19) | 565 (4.19) | 548 (4.19) |
| `spawn_ffa14` | 9, 4, 9 | 438 (3.14) | 565 (4.19) | 544 (3.14) |
| `pickup_sun_e` | 20.7, 0, 23.9 | 432 (4.19) | 564 (4.19) | 547 (3.14) |
| `spawn_fy3ht90jzi` | 40, 0, -18.5 | 444 (5.24) | 563 (5.24) | 556 (5.24) |
| `spawn_gw0lxwzrez` | 42, 0, 6.5 | 436 (4.19) | 562 (4.19) | 547 (4.19) |
| `spawn_ffa09` | -34, 0, 24 | 436 (2.09) | 521 (2.09) | 560 (2.09) |
| `spawn_ok7o5ywlld` | -39, 0, -13 | 455 (1.05) | 559 (1.05) | 527 (1.05) |
| `spawn_zvm2r9m050` | 39, 0, 13 | 444 (4.19) | 549 (4.19) | 559 (4.19) |
| `pickup_o232ev9rid` | 24, 0, 10 | 431 (4.19) | 556 (4.19) | 525 (4.19) |
| `pickup_reed_e` | 18.6, -0.15, -21.4 | 457 (5.24) | 556 (5.24) | 545 (5.24) |
| `spawn_ffa06` | 21, 0, 15 | 440 (-2.75) | 555 (3.14) | 521 (3.14) |
| `spawn_ffa02` | 41, -0.15, 19 | 437 (4.19) | 551 (4.19) | 513 (4.19) |
| `pickup_k3tr0n44os` | 30, 0, 25.4 | 408 (4.19) | 549 (4.19) | 504 (4.19) |
| `pickup_jade_husk` | 0, 0, 3.05 | 403 (3.14) | 549 (2.09) | 451 (3.14) |
| `pickup_c76bc267wp` | -33, 0, 0 | 435 (2.09) | 547 (2.09) | 497 (2.09) |
| `pickup_reed_w` | -18.6, -0.15, -21.4 | 442 (1.05) | 547 (1.05) | 510 (1.05) |
| `pickup_fang_w` | -13.7, -0.12, 0 | 416 (2.09) | 539 (2.09) | 543 (2.09) |
| `spawn_ffa10` | 34, 0, 24 | 412 (4.19) | 541 (4.19) | 497 (4.19) |
| `pickup_s7iqmnh3mt` | -31, -0.13, -22 | 462 (1.05) | 540 (1.05) | 519 (1.05) |
| `spawn_ffa03` | -41, -0.15, -17 | 450 (1.05) | 534 (1.05) | 530 (1.05) |
| `spawn_ffa07` | -8, 0, -1 | 395 (2.09) | 482 (2.09) | 533 (2.09) |
| `pickup_ufstji1wwp` | -24, 0, -10 | 438 (2.09) | 532 (1.05) | 519 (2.09) |
| `pickup_o6rktgh2o4` | -30, 0, 25.4 | 430 (2.09) | 532 (2.09) | 525 (2.09) |
| `spawn_soabhlvmd7` | -42, 0, -6.5 | 447 (2.09) | 530 (2.09) | 515 (2.09) |
| `pickup_yom3yxvbdg` | 33, 0, 0 | 426 (4.19) | 529 (4.19) | 504 (4.19) |
| `spawn_ffa11` | -6, -0.15, -16 | 423 (2.09) | 523 (1.05) | 503 (1.05) |
| `pickup_2xe8e03k8x` | 24, 0, -10 | 435 (4.19) | 518 (5.24) | 502 (5.24) |
| `pickup_5w52zpfd3m` | 0, 4, 24 | 399 (3.14) | 515 (3.14) | 515 (3.14) |
| `pickup_ejy7tdhkb8` | 0, 0, -24 | 412 (2.09) | 513 (0) | 467 (1.05) |
| `pickup_coi_offering` | 0, 4, 11.65 | 411 (3.14) | 503 (2.09) | 511 (3.14) |
| `spawn_ffa13` | -9, 4, -9 | 415 (2.09) | 508 (1.05) | 476 (1.05) |
| `pickup_bhxgv90cq8` | 0, 4, -6 | 391 (3.14) | 507 (2.09) | 487 (2.09) |
| `spawn_ffa05` | -22, 0, -16 | 440 (2.09) | 497 (2.09) | 501 (1.05) |
| `spawn_ffa12` | 6, -0.15, -16 | 405 (4.19) | 470 (1.05) | 501 (5.24) |
| `pickup_fang_e` | 13.7, -0.12, 0 | 406 (4.19) | 493 (5.24) | 466 (3.14) |
| `spawn_ffa08` | 8, 0, 1 | 392 (4.19) | 480 (3.14) | 480 (3.14) |

Tools: `scripts/zz-coi.mjs` (the count), `zz-peak.mjs` (each picture beside the squares redrawn in it), `zz-coia.mjs` (a picture taken apart).
