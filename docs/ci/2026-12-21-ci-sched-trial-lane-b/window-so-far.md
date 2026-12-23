# Every check run of the trial's window so far, and the runs before it

Measured 00:30 UTC, 23 Dec 2026, with `trial.mjs` on `window-runs.tsv` (cancelled runs left out). "trial": planned on up to 20 shards with a
retry reserve; "standard": the usual plan, 16 shards at most. A negative wait is a job carried over from the first attempt.

| Run/attempt | Branch | Plan | e2e jobs | Flows | of them lane B | Second attempt needed | Retries not started | Deadline overruns | Not run (time up) | Queue wait per e2e job, min / median / max s | Time left at a shard's end, min / median s | Flows without room for a retry | Runner minutes, whole run | of it e2e | Longest e2e job, min | First job created to last done, min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 51195556774/1 | bot-mine-nav | trial | 20 | 130 | 38 | 0 | 0 | 0 | 0 | 1 / 2 / 568 | 510 / 1,241 | 1 | 550 | 467 | 34 | 45 |
| 51178767873/1 | lane-a-next-3 | trial | 20 | 130 | 38 | 0 | 0 | 0 | 0 | 2 / 233 / 561 | 620 / 1,201 | 3 | 557 | 471 | 32 | 46 |
| 51173641834/1 | lane-b-next-3 (after the red run) | standard | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 1 / 1 / 1 | 2,307 / 2,307 | 0 | 92 | 4 | 4 | 18 |
| 51163940691/1 | lane-b-next-3 (red) | trial | 20 | 130 | 38 | 1 | 0 | 0 | 0 | 2 / 3 / 627 | 721 / 993 | 2 | 572 | 494 | 30 | 46 |
| 51149028624/1 | fix-own-looks | trial | 20 | 130 | 38 | 0 | 0 | 0 | 0 | 2 / 2 / 593 | 564 / 1,007 | 1 | 581 | 482 | 33 | 49 |
| 51132589685/1 | fix-designer-save | trial | 20 | 130 | 38 | 0 | 0 | 0 | 0 | 2 / 2 / 628 | 533 / 1,209 | 5 | 591 | 489 | 33 | 55 |
| 51117161164/1 | lane-b-next-2 | trial | 20 | 130 | 38 | 1 | 0 | 0 | 0 | 1 / 2 / 682 | 561 / 1,076 | 3 | 574 | 484 | 33 | 45 |
| 51109503235/1 | lane-a-next-2 (after 51076555839) | no browser tests needed | | | | | | | | | | | | | | |
| 51098517176/1 | own-structures | trial | 20 | 131 | 38 | 1 | 0 | 0 | 0 | 2 / 3 / 671 | 634 / 1,031 | 2 | 587 | 498 | 31 | 45 |
| 51076555839/1 | lane-a-next-2 | trial | 20 | 131 | 38 | 0 | 0 | 0 | 0 | 2 / 2 / 765 | 671 / 1,031 | 2 | 587 | 492 | 31 | 52 |
| 51066169021/1 | campus-walks | standard | 3 | 3 | 1 | 0 | 0 | 0 | 0 | 2 / 2 / 2 | 2,051 / 2,233 | 0 | 69 | 16 | 8 | 16 |
| 51053349029/1 | joint-b | trial | 20 | 130 | 38 | 0 | 0 | 0 | 0 | 2 / 3 / 920 | 664 / 971 | 1 | 584 | 495 | 31 | 50 |
| 51040937005/1 | joint-a | trial | 20 | 130 | 38 | 1 | 0 | 0 | 0 | 2 / 2 / 600 | 418 / 1,194 | 5 | 562 | 467 | 35 | 54 |
| 51014357128/1 | fixes-b-corefeel | trial | 20 | 130 | 38 | 0 | 0 | 0 | 0 | 2 / 3 / 602 | 575 / 1,240 | 2 | 548 | 464 | 32 | 46 |
| 51005274925/1 | fix-mm-save | trial | 20 | 127 | 35 | 0 | 0 | 0 | 0 | 2 / 3 / 722 | 670 / 1,199 | 2 | 548 | 456 | 31 | 48 |
| 50995418248/1 | train-065810 | trial | 20 | 127 | 35 | 0 | 0 | 0 | 0 | 2 / 3 / 722 | 641 / 1,271 | 2 | 553 | 468 | 31 | 44 |
| 50990368394/1 | stj-repairs | standard | 2 | 3 | 1 | 0 | 0 | 0 | 0 | 1 / 2 / 2 | 1,954 / 2,068 | 0 | 74 | 17 | 10 | 26 |
| 50988218193/1 | fix-sceneret-decoder | standard | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 43 / 43 / 43 | 1,686 / 1,686 | 0 | 34 | 14 | 14 | 35 |
| 50981897734/1 | cq01-recoil-r2 | trial | 20 | 127 | 35 | 1 | 0 | 0 | 0 | 530 / 1,229 / 1,777 | 101 / 882 | 6 | 621 | 528 | 40 | 85 |
| 50975470404/1 | art02-frieze | trial | 20 | 127 | 35 | 0 | 0 | 0 | 0 | 132 / 805 / 2,839 | 645 / 1,294 | 2 | 547 | 456 | 31 | 104 |
| 50975105983/1 | fixes-b (red) | trial | 20 | 130 | 38 | 2 | 1 | 0 | 0 | 231 / 1,354 / 2,436 | 539 / 1,179 | 2 | 535 | 456 | 33 | 94 |
| 50974058178/1 | stj-flagpole | trial | 20 | 128 | 35 | 2 | 0 | 0 | 0 | 1 / 2 / 471 | 525 / 1,293 | 2 | 522 | 443 | 33 | 56 |
| 50963404994/1 | train-032818 | trial | 20 | 127 | 35 | 1 | 0 | 0 | 0 | 2 / 3 / 443 | 708 / 1,279 | 0 | 537 | 458 | 30 | 42 |
| 50954993385/1 | release-0.12.0 (second) | trial | 20 | 127 | 35 | 0 | 0 | 0 | 0 | 2 / 3 / 943 | 602 / 1,295 | 2 | 534 | 447 | 32 | 52 |
| 50932968593/1 | train-001356 | no browser tests needed | | | | | | | | | | | | | | |
| 50927058021/1 | train-233804 | no browser tests needed | | | | | | | | | | | | | | |
| 50925672745/1 | fix-sceneret-ask | standard | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 2 / 2 / 2 | 1,581 / 1,581 | 0 | 40 | 16 | 16 | 41 |
| 50923489650/1 | fixes-b-client | trial | 20 | 127 | 35 | 0 | 0 | 0 | 0 | 32 / 357 / 1,096 | 750 / 1,109 | 2 | 557 | 470 | 30 | 50 |
| 50912461192/1 | release-0.12.0 (first, red) | standard | 16 | 127 | 35 | 1 | 1 | 0 | 0 | 472 / 1,567 / 2,075 | 340 / 1,014 | 11 | 543 | 437 | 36 | 71 |
| 50912461192/2 | release-0.12.0 (first, red) | standard | 16 | 127 | 35 | 1 | 1 | 0 | 0 | -3,409 / -2,261 / 264 | 340 / 1,014 | 11 | 531 | 438 | 36 | 41 |
| 50911611033/1 | train-221154 | trial | 20 | 127 | 35 | 0 | 0 | 0 | 0 | 190 / 474 / 1,801 | 759 / 1,292 | 0 | 519 | 438 | 29 | 60 |
| 50831083978/1 | train-151228 | standard | 16 | 129 | 37 | 1 | 1 | 1 | 0 | 806 / 1,378 / 1,915 | 56 / 947 | 24 | 551 | 468 | 41 | 70 |
| 50846408335/1 | train-162846 | standard | 16 | 127 | 35 | 3 | 0 | 0 | 2 | 2 / 3 / 418 | 75 / 1,035 | 9 | 513 | 426 | 41 | 46 |
| 50846408335/2 | train-162846 | standard | 16 | 127 | 35 | 0 | 0 | 0 | 0 | -3,010 / -3,009 / 2 | 509 / 1,054 | 3 | 496 | 406 | 34 | 24 |
| 50863028423/1 | train-175404 | standard | 16 | 127 | 35 | 0 | 0 | 0 | 0 | 2 / 2 / 273 | 392 / 1,100 | 6 | 499 | 417 | 36 | 46 |
| 50872318856/1 | main nightly (dispatch) | standard | 16 | 96 | 18 | 1 | 1 | 1 | 0 | 1,109 / 3,710 / 4,917 | 54 / 1,324 | 12 | 528 | 344 | 41 | 94 |
| 50872318856/2 | main nightly (dispatch) | standard | 16 | 130 | 30 | 2 | 1 | 1 | 1 | -4,194 / 1,463 / 3,406 | 52 / 1,125 | 13 | 605 | 421 | 41 | 76 |
| 50879276956/1 | ci-sched-trial | standard | 16 | 127 | 35 | 0 | 0 | 0 | 0 | 1,559 / 2,872 / 4,399 | 249 / 686 | 16 | 562 | 467 | 38 | 145 |

Flows that needed more than one attempt:

| Run | Flow | Result | Attempts | Seconds | Job |
|---|---|---|---|---|---|
| 51163940691/1 | story | FAIL | 2 | 543 | e2e (17/20) |
| 51117161164/1 | lobby | FLAKY | 2 | 329 | e2e (11/20) |
| 51098517176/1 | vault | FLAKY | 2 | 85 | e2e (7/20) |
| 51040937005/1 | breakthrough | FLAKY | 2 | 75 | e2e (11/20) |
| 50981897734/1 | sceneretention | FLAKY | 2 | 1615 | e2e (2/20) |
| 50975105983/1 | breakthrough | FLAKY | 2 | 132 | e2e (11/20) |
| 50975105983/1 | splitscreen6 | FAIL | 1 | 852 | e2e (15/20) |
| 50974058178/1 | hostgame | FLAKY | 2 | 191 | e2e (17/20) |
| 50974058178/1 | splitscreen8 | FLAKY | 2 | 164 | e2e (12/20) |
| 50963404994/1 | sandgate | FLAKY | 2 | 120 | e2e (9/20) |
| 50912461192/1 | sceneretention | FAIL | 1 | 836 | e2e (2/16) |
| 50912461192/2 | sceneretention | FAIL | 1 | 949 | e2e (2/16) |
| 50831083978/1 | progression | FAIL | 1 | 38 | e2e (15/16) |
| 50846408335/1 | splitscreen6 | FAIL | 2 | 1221 | e2e (7/16) |
| 50846408335/1 | splitscreen8 | FAIL | 1 | 0 | e2e (7/16) |
| 50846408335/1 | splitsun | FAIL | 1 | 0 | e2e (7/16) |
| 50872318856/1 | splitlamps | FAIL | 1 | 141 | e2e (3/16) |
| 50872318856/2 | splitpose | FAIL | 1 | 878 | e2e (4/16) |
| 50872318856/2 | captions | FAIL | 1 | 0 | e2e (4/16) |

Shards that ended with less than 400 s:

| Run | Shards |
|---|---|
| 50981897734/1 | e2e (2/20): 101 s |
| 50912461192/1 | e2e (9/16): 340 s; e2e (11/16): 380 s |
| 50912461192/2 | e2e (2/16): 367 s; e2e (11/16): 380 s; e2e (9/16): 340 s |
| 50831083978/1 | e2e (5/16): 231 s; e2e (16/16): 345 s; e2e (15/16): 56 s; e2e (13/16): 224 s |
| 50846408335/1 | e2e (7/16): 75 s |
| 50863028423/1 | e2e (16/16): 392 s |
| 50872318856/1 | e2e (3/16): 54 s; e2e (15/16): 362 s |
| 50872318856/2 | e2e (4/16): 52 s; e2e (15/16): 362 s |
| 50879276956/1 | e2e (2/16): 249 s; e2e (6/16): 334 s; e2e (13/16): 277 s |

Full runs, first attempts, up to 20 shards (the trial): 21; flows 2,706 (lane B's 771); second attempt needed, or failed 10; retries not started 1; deadline overruns 0; not run 0; without room for a retry after the shard's last flow 47. Min / median / max: whole run 42 / 50 / 104 min, runner minutes 519 / 557 / 621, longest e2e job 29 / 32 / 40 min.

Full runs, first attempts, 16 shards: 6; flows 733 (lane B's 195); second attempt needed, or failed 6; retries not started 3; deadline overruns 2; not run 2; without room for a retry after the shard's last flow 78. Min / median / max: whole run 46 / 71 / 145 min, runner minutes 499 / 543 / 562, longest e2e job 36 / 41 / 41 min.
