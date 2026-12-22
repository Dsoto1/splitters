# BOT-OWN-EYE: the full bot scorecard, before and after (2026-12-22)

In one line for a player: **small and large bots now throw and shoot at an Inverter from their own eyes, and matches play
as before; no size of bot got stronger or weaker.**

- **Before**: NPC-COVER-RANGE (79b5e8c2a's code), this morning's 368 rows. **After**: the same tree plus only this fix. Same maps,
  modes and seeds (`--suite=all --seeds=1,2 --seconds=180`, 75 maps). 41 % of the bots are small (1,693) or large (1,347).
- **All 20 limits held.** 29 matches are the same field for field; the rest differ, as one throw landing elsewhere changes
  what follows it.
- Ranges are 95 %, resampled over matches (`size.py`). None of the measures by size, and none overall, moved outside chance.

| | Small | Standard | Large |
|---|---|---|---|
| Kills a bot-minute | 1.57 → 1.56 (−0.06 to +0.04) | 1.57 → 1.60 (0.00 to +0.05) | 1.73 → 1.71 (−0.08 to +0.04) |
| Average life, s | 46.1 → 45.8 (−1.5 to +0.7) | 34.5 → 34.4 (−0.6 to +0.4) | 31.7 → 31.6 (−0.8 to +0.7) |
| Fights won (kills of kills + deaths) | 54.7 → 54.3 % (−1.3 to +0.4) | 47.5 → 47.8 % (0.0 to +0.7) | 47.8 → 47.4 % (−1.2 to +0.5) |
| On the winning team (321 matches with a winner before) | 59.2 → 58.3 % (−2.5 to +0.7) | 48.3 → 48.4 % (−0.4 to +0.7) | 44.1 → 44.7 % (−0.7 to +1.9) |

| Kills a bot-minute, by mode | before → after |
|---|---|
| Team deathmatch | 1.36 → 1.37 (−0.02 to +0.05) |
| King of the Hill | 2.31 → 2.34 (−0.02 to +0.08) |
| Capture the Flag | 1.79 → 1.77 (−0.06 to +0.02) |
| Elimination | 1.05 → 1.07 (−0.03 to +0.08) |
| Bomb | 0.48 → 0.44 (−0.10 to +0.01) |
| Hostage | 0.66 → 0.75 (−0.03 to +0.19) |
| All | 1.60 → 1.61 (−0.01 to +0.03) |

- **Spawn deaths**, of all deaths: 1.31 → 1.48 % (−0.02 to +0.37; the limit is 8 %).
- **Grenade kills** (frag, sticky, incendiary, holy, dynamite, cluster): 643 → 621. Throws land where the bot aims
  them, but that didn't bring more kills over a whole suite; body size per throw isn't recorded.
- Why so little: the guns' aim always came from the match's own eye. Only throws, smoke, walkers and shooting an Inverter had the
  wrong one, and those are a small share of a fight.
- Seen on both sides, so not this fix: small bots win more of their fights (54.7 %) than standard and large ones (47.5, 47.8 %).

Rows: scorecard/. The tests are packages/shared/test/botOwnEye.test.ts.
The rows before: wip/fix-npc-cover-range, docs/core-feel/2026-12-22-npc-cover/scorecard/shard-*.json.gz.
