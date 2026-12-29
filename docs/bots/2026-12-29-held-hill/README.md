# The last bot walks off a hill its side holds (2026-12-29): the cause, no mend

**Not the lift.** On Express Lobby the lift is the only way off the hill's gallery, so it is the next corner of any way off it. It happens on hills without a lift too, more often.

**The cause: a side's keepers are picked by their number, not by who is there.** While a side doesn't hold the hill, all its bots keep to it. As soon as it holds it, half of them do
(`sim/modes/koth.ts` `hillKeepers`, `HILL_KEEP_SHARE`): those with the lowest slots, wherever they are. A bot with a high slot that takes the hill alone is let go the moment it has taken
it, and a retreat, a chase, a noise or a fight draws it off. On Express Lobby, 20 matches: 71 of the 85 who walked off weren't keepers, and the nearest keeper was 16 m away (median).

**Tried in the script only:** whoever stands on the hill counts first. A match, before → with it:

| | Express Lobby (20 seeds, 300 s) | Flatpack Depot (10, 180 s) | Riot Junction (10, 180 s) |
|---|---|---|---|
| the last one walks off | 4.3 → 1.3 | 18.3 → 3.8 | 8.4 → 0.8 |
| hill held by one side | 168 → 161 s (-7.5, standard error 6.4) | 128 → 129 s | 111 → 110 s |
| empty | 130 → 137 s | 49 → 48 s | 36 → 33 s |
| points | 167 → 160 | 127 → 128 | 110 → 109 |
| kills | 175 → 164 (-11, standard error 4.7) | 131 → 137 | 241 → 231 |

**So it is the cause of the walking off, but the walking off isn't what leaves the hill empty.** The hill is held no longer on any of the three, and Express Lobby has fewer kills.
Not looked at: how it looks to a person playing, and the hill's time with people in the match.

## Again
From packages/server: `npx tsx ../../docs/bots/2026-12-29-held-hill/held.mts <seed> <map> <seconds> <bots> [there]`.
