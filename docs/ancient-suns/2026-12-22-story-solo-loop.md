# Story alone, from the Atlas to the save: what is proven, what is missing

Lane B's lead, 22 Dec 2026, 22:48 UTC. For the Ancient Suns showcase, point 3 ("Verify saves, replay credit, solo and both
split seats …"; GPT's answer of 17:43 UTC: Story with one player; two players on one screen from Custom match). Tests and
code read on main 1b88e1e70; nothing new was built or run for this page. No map of the owner's was opened, and none is
described: the browser ride plays the first map of a sector that is in the game today. **How the ride ends a match:** it sets the
score and calls the match's own end, so everything after the last kill is the game's (the end, the career, the card, the save);
that a bot match reaches its end by its own score or clock is the match tests' matter, not this ride's.

| Step | Proven by | Where |
|---|---|---|
| A sector opens its maps one at a time; one not won yet can't be started, nor hosted from Match Setup | `story` (browser), `campaignProgress.test.ts` | main |
| The match has the map's own mode, size and crew, and Easy bots for a new player | `storyMatch.test.ts` (4), `story` | main |
| Lost at the match's end: it counts in the career and changes nothing in Story | `story` | main since 3167d7483 |
| Play again after that loss, then won: the map is won, its character unlocks | `story` | main since 3167d7483 (STORY-PLAY-AGAIN: before, that win was lost) |
| Won once more: the career counts it, Story stays as it was, so each win counts once | `story`; `recordStoryWin` writes nothing when nothing new is completed | main |
| The next map opens and the sector reads In Progress | `story` | main |
| The last map repairs the sector and gives its reward once | `campaignProgress.test.ts` | main |
| After the match the card waits for the player; no vote carries them to an ordinary map | `story` with the vote on, 100 s, passes | `wip/fix-after-match` 10f6e5ea5, in LANE-B-NEXT-4 (STORY-VOTE; with GPT) |
| Won without a connection, on two devices, or with the save or its answer lost on the way | `storyOffline.test.ts` | main |
| The browser's storage full or blocked | `storyStorageFull.test.ts` | main |
| Each account and the guest keep their own; an old device's copy brings nothing back | `storyOwners.test.ts` (SV10) | main |
| Reset Story, also when its answer is lost | `storyReset.test.ts`, `storyResetReply.test.ts` (SV11) | main |
| A profile from before a sector gained, lost or changed a map | `campaignProgress.test.ts` (3) | main |

All of main's tests in this table ran in the full suite of 8ed2699c5 (run 51178767873, green on its first attempt).

## Missing

1. **A whole sector in one go.** The browser plays one map to its end three times; that the next maps, the last one and the
   sector's reward follow in the same way on one profile is proven by the rules' unit tests, not by a ride. Recommendation:
   once the sector's maps are settled, one ride through all of them on one profile, in the nightly run only (three matches
   on one map take 100 s here, in software). Lane B, tests only.
2. **The way back.** Leaving the card leads to the main menu, and Next map to an ordinary map. Whether it should lead to the
   sector's next map, and back to the Atlas, belongs to the campaign's own item ("results and return to the Atlas"); not a
   repair, not started.
3. **Reasons to replay** (Easy, Normal, Hard; the log; the optional stages): not built. Lane A's and the owner's.
4. **Two players on one screen:** readability and cost from Custom match in both seat orders are measured on neutral houses
   (AS-B5, AS-B6) and shipped maps; the integrated run waits for the maps. Story with two players stays for later (owner's
   answer 16a).
