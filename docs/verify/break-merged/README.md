# Furniture that can break, in its square's mesh: before and after (BREAK-MERGED, 24 Dec 2026)

`wip/break-merged` 78ca23581 (code 14ccf3450) against the same build with `?perfoff=breakmerge`, which draws as main does.
Counts and pictures from software drawing; no word on a real machine's frame rate. How it works, every number and what it
costs: docs/PERF_PROPS_2026-11-23.md on the branch, "What can break too".

- `whole-and-broken.jpg`: St. Jasper's furnished copy and Breakyard, whole and with 37 and 18 pieces broken, before | after.
- `drum-changing.jpg`: a drum changing its level of detail, some 24 m off, close up. Before it jumped and lost its shadow;
  now it dithers over and keeps it. The one visible difference.

## Pictures compared, pixel by pixel

The camera held, the same clock and the same random numbers; whole, the frame a piece breaks in and the two after it, 17
frames on, broken, after a lost graphics context, the next round, and a piece changing its level of detail. Share of
pixels more than 24 of 255 apart, the most of any picture:

| | whole to next round | what differs |
|---|---|---|
| the furnished copy, Low | 0.02 % | the hands in front |
| the furnished copy, High | 0.11 % | leaves in the wind behind a window |
| the furnished copy, Medium, two players | 0.02 % | leaves in the wind |
| Breakyard, Low | 0.004 % | the hands |
| Breakyard, Medium | 0.03 % | the hands, a crate's far look |
| Breakyard, High | 0.03 % (after a lost context: 1.7 %) | the hands; see below |
| Breakyard, High, two players | 0.02 % | a crate's far look |

**Seen, not this change's:** right after a lost graphics context a wall's shadow can be missing in one of High's three
distances until the still-shadow cache draws itself anew (at most 240 frames). In two runs of the same moment it was
missing once before this change and once after it.
