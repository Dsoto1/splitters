# The big clean-up behind the loading screen (BIG-COLLECTION, 2026-12-29)

**Why.** The owner's recording of 13:56 UTC (22f2cb444, St. Jasper's, 64 fighters, High): 3,119 MB in use as it began, rising
about 5 MB a second to 3,736 MB, then the browser cleaned up at 129 s: stalls of 418 and 685 ms, 1,203 MB left.

**What was measured** (this container, software rendering, draw calls left out; Chromium with `--trace-gc`):
- What is alive in such a match is about 1.2 GB. Nothing of a finished match stays: three matches from the menu in one page,
  each left by "Leave match", then a forced clean-up: 274 MB.
- (Going to another address instead of the menu keeps the whole old page for a while, the browser's back/forward cache: 2.2 GB
  after a forced clean-up. The game never does that between matches.)
- A page left alone, big clean-up after loading (three matches): 3 to 5 s into play in matches 2 and 3, 155 to 161 ms at once
  plus about 600 ms of small steps.
- With one untouched 1 GB `ArrayBuffer` asked for and dropped as loading ends: about 7 s before play in the same two matches,
  none in the 15 s of play that followed. In match 1 a clean-up had just been, and the request brought none.
- On an empty test page with 560 MB of garbage and a busy frame: gone within 50 ms, 3 of 3 times; left alone, 0.3 s and more.

- The version that waits for nothing (07ccf6d747), the same three matches: the last clean-up ended 4 to 7 s before play each
  time and none came in the 20 s after. A forced clean-up 1.5 s after the last match left 580 MB there, 274 MB in the two
  earlier runs: not looked into, the third match may still have been on its way out.

**What was not shown.** The 3 GB of the owner's page was not reproduced here: this browser cleaned several times during every
loading. Whether the request also ends that long stall, the owner's next recording says: memory in use at the first second
of play (about 1.2 to 1.6 GB, not 3), and no fall of 1 GB or more in the match.

**Tried and dropped:** waiting until the memory reading falls. The reading didn't move while the page waited, and loading
took 3.6 to 4.5 s longer here.

**Switch:** `?perfoff=cleanstart`. Not on phones or tablets (one with a mouse neither), not under 8 GB, not where the browser tells no memory (Safari, Firefox).
