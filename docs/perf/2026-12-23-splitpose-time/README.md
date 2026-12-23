# SPLITPOSE-TIME: the same checks in half the time

Branch `wip/fix-splitpose-time` 27bea8b87, on main 04b5b43ac. `e2e/run.mjs` only: `splitpose` and `splitposereverse` open a 640 x 360 page
(`splitRide`'s own size option). No run, round, check, limit or retry changed. Not checked on GitHub.

| Flow, this machine, software drawing | 1280 x 720 | 640 x 360 |
|---|---|---|
| `splitpose` (4 runs each) | 301-344 s | 146-169 s |
| `splitposereverse` (3 runs each) | 227-251 s | 117-130 s |

The committed flows, once each: 184 s and 134 s. All pass at first try.

## Are the numbers the same?
**Two page loads never print the same digits, at either size:** the gap between the two drawn positions was 0.55-0.68 m in four loads at 1280 x 720
and 0.61-0.68 m at 640 x 360. It depends on where in a tick the page was when its clock was stopped. So the sizes were compared
**inside one page**, chest and head runs at 1280, 1280, 640, 640, 1280:

| | Gap, all ten runs | Struck | Where the rounds ended: most difference between two runs |
|---|---|---|---|
| `splitpose` | 0.6328 m, every one | 4/4 chest, 4/4 head, every run | same size 8.6 cm, across sizes 9.1 cm |
| `splitposereverse` | 0.6908 m, every one | the same | same size 6.1 cm, across sizes 8.7 cm |

So the gap is the same to the digit and what was struck is the same. The ends are not the same to the digit, but they differ as much between two runs at one
size. Raw lines: [same-page-splitpose.txt](same-page-splitpose.txt), [same-page-splitposereverse.txt](same-page-splitposereverse.txt).

## Do they still fail when they should?
With the one-frame lead taken out, at 640 x 360, both flows fail on their head run (`head, head, torso, torso` and `head, head, torso, miss`).

`e2e/timings.json` is left for CI's timings job.
