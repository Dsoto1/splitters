# St. Jasper's on today's map, three trees (lane B weapons, 2026-12-22, 11:05 to 11:17 UTC)

GPT's condition for NPC-COVER-RANGE and BOT-OWN-EYE. Map file 78ca6b16d in all three; team deathmatch, King of the Hill, CTF
and Elimination, seeds 1 and 2, 180 s. Files: `<tree>-<mode>.json.gz`; `more<tree>-*.json.gz` are Elimination seeds 3 to 18.

1. `12fadc3ed`: lane A's check commit. 2. `1238bec0f`: plus NPC-COVER-RANGE. 3. `f9d8a37a6`: plus BOT-OWN-EYE.

- **1 and 2: 8 of 8 the same field for field** (timings left out).
- **3 beside 2** (8 matches): kills a bot-minute 1.23 → 1.19, stuck 0.54 → 0.59 a bot-minute, no bot died by its own hand in either.
- **Limits judged on these 8 rows alone** (they are set for the whole suite): trees 1 and 2 miss CTF captures (0.00, limit 0.45)
  and flag takes (1.50, limit 3.00); tree 3 misses flag takes (2.00) and Elimination's round time (139.8 s, limit 120).
- **The round time, on 18 seeds:** 110 → 115 s a match (+4.6, 95 % −7 to +17): under the limit, and no difference shown.
  Seeds 1 and 2 alone gave 112 → 140. Kills, stuck time and spawn deaths: no difference shown either. 18 matches can't
  rule out a shift smaller than that range. Over the whole suite Elimination's rounds were 37 → 36 s.
- A round here takes three times the suite's average with or without the fixes, so 120 s is a tight line for this map alone.
