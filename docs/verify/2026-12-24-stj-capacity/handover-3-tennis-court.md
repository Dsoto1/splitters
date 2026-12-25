# Handover 3, the tennis court's fence: holds

Capacity and validation, 25 December 2026. Architecture's piece and list (e7fde803c: `patches/tennis-court.patch`, `steps-court.json`, seed 202,
[its page](../2026-12-24-stj-architecture/COURT.md) on that session's branch), checked on the chapel's stage, wip/chapel-map-2 d0940cc2e. Without the court the
map's content is `1f66898ac13c`, with it `fd3b1b76d7c4`, as handed over. The draws were counted with the piece as it was an hour before (d34bab632); since then the
net's posts have moved 40 cm inwards, 24 triangles fewer. Nothing here is on the map.

**The fence costs next to nothing: at most one draw more, by day and at night. What it changes is sight: the black walls hid the ground behind them, the mesh hides nothing.**

| Draws a picture, triangles in thousands | Low, without | Low, with | High, without | High, with |
|---|---|---|---|---|
| From the street | 126, 668 | 126, 676 | 257, 1,491 | 258, 1,508 |
| From the lawn | 197, 915 | 197, 923 | 298, 1,278 | 298, 1,285 |
| Inside by the north-east gateway | 124, 685 | 124, 692 | 242, 1,055 | 242, 1,061 |

**At night** with 64 players on High (CI's gate, at most 650 draws), from the start nearest to the court, spawn_2932, looking north: **558 without it, 559 with it.** One draw is the
fence. The rest is chance and cancels out here: 13 fewer for players, because fewer were in view, 18 more for tree shadows that come and go by themselves.

## What it does to sight

The four black walls were 3.5 m high and hid what lay behind them. The mesh hides nothing, so the whole piece of ground opens up:

| A body's eye to another one's chest, up to 90 m apart (459 spots, 4 m grid) | Without the court | With it |
|---|---|---|
| Into the court or out of it: one sees the other | 10 % | 70 % |
| Right across it | 13 % | 55 % |
| Lines longer than 50 m, both together | 3,368 | 18,645 |

- **Rounds go through as well:** on lines open to sight 89 % of 6,000 rounds meet nothing at all, 10 % touch the fence, 2 % stop at a post. A rifle round keeps 96 % of its
  force on average. So the fence is no cover; before, the walls stopped or slowed four rounds of five.
- **Starts:** no start sees a flag, a hill or another start it didn't see before, but for two pairs more than 220 m apart.
- **The cloth at the south end** is the only thing there that hides anybody (1.75 m high; rounds go through).

## How bots play it

24 matches on the server, team deathmatch, flags and hill, seeds 1 to 4, 12 without the court and 12 with it:

| Mean of 12 (least to most of one match) | Without | With |
|---|---|---|
| Kills a minute | 30.1 (17.0 to 39.7) | 30.1 (17.3 to 43.3) |
| Stuck for a moment, a bot an hour | 27.8 | 26.5 |
| Stuck for good, a bot an hour | 1.67 (0 to 4.17) | 1.94 (0 to 5.00) |
| Share of the time within 25 m of the court | 0.2 % | 0.4 % |

No difference beyond chance. **But bots hardly go there and nobody died there, so these matches say nothing about how the open lawn plays.** Only people can.

## The rest of the check

- **Counts:** 2,919 → 2,921 solid blocks, 1,493 → 1,494 props, **119 → 120 kinds: the limit itself, nothing over it,** estimate 130 → 131, 604 → 605 KB. 96 of 96 partitions.
  Nothing more of the two old packs.
- **Ways:** 1,888, all found; mean 5 cm longer; seven more than 5 m longer (at most 13.6 m, round the court), none more than 5 m shorter. No traps. No floor shut off.
- **Walks:** between the 16 places, both ways, in three sizes: 188 of 188 each arrive. Headroom 2.40 m at the gateways.
- **Loose bodies:** 144 in each of three sizes, 20 s at random round the court: none shut in, none caught.
- **Not looked at:** pictures (Architecture's and the lead's), the piece's own unit test, the common copy with the court, frame times on a real graphics card.

**A gap in my own check, closed:** `check.sh` said "0 traps" also for a map its tool couldn't open. It happened here because I had started the tool in the wrong
checkout. `traps.sh` now fails then. All earlier runs were looked through: in each of them the map was open.

`fence.mts` (sight and rounds across a piece of ground, two copies side by side) is new; `gate-starts.mjs` takes single starts by name (`START=`).
