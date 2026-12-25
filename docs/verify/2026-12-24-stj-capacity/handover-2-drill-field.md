# Handover 2, the drill field's assault course: holds

Capacity and validation, 25 December 2026. Architecture's list `steps-drill.json` (407692bb6, [its page](../2026-12-24-stj-architecture/DRILL.md) on that
session's branch), checked alone on the common copy 1ee9ff6fb. Nothing here is on the map.

**Bots play as before, and nobody gets stuck on the course.** `check.sh` found nothing wrong.

| 12 matches each, the same modes and seeds, 24 bots, 3 minutes | Without the course | With it |
|---|---|---|
| Kills a minute | 31.3 (14.3 to 41.7) | 30.5 (16.3 to 42.3) |
| Stuck, a bot and hour | 28.7 (20.0 to 42.5) | 25.5 (18.3 to 32.5) |
| Of them for good | 1.53 | 1.53 |
| Put back into the play area | 0 | 0 |
| Metres walked, a bot and minute | 253 | 255 |
| Time on the drill field | 1.6 % | 1.1 % |
| Time on the strip with the course | 0.2 % | 0.2 % |
| Deaths on the drill field, all 12 matches | 1 | 0 |

In brackets the least and the most of one match: the differences are chance.

- **So the matches say little about the course itself: bots hardly come here, with or without it.** How it plays for people, only people can say.
- **Counts:** +9 solid blocks (2,823 → 2,832), +30 logs and +2 hedges (plants, no props), estimate 131 → 132, 975 → 987 KB. 93 of 96 partitions, as asked.
- **Ways:** 1,888, all found; mean 8 cm shorter; 13 more than 5 m longer (at most 14.1 m), 20 more than 5 m shorter (at most 13.5 m).
- **Walks** between the 24 places, both ways, in three sizes: all arrive. **Bodies let loose** round the course, 144 large and 144 small, 20 s at random: none shut in, none caught.
- **Not repeated:** Architecture's test of the cover with eight guns, and the jumps over each obstacle. No draws measured, no night picture looked at.

`matches.ts` now also counts who falls in each named area.
