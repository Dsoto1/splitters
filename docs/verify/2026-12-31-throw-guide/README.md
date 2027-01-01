# The throw guide's Landing marker (THROW-ARC)

Branch `wip/throw-arc` 27b0f831fd, joined to `wip/lane-b-next-7-20261231`. Owner approved, GPT's list 21:01 UTC 31 December 2026. Throw physics, timing, controls and the network are unchanged; the path is the prediction the old guide used.

**What it draws.** A thin white line to the first contact, a hollow diamond at each bounce (six at most, 0.6 m apart; the first one also when it is as near as 0.25 m to the end), dashes after the first bounce, a small bullseye at the end with the distance in whole metres. The area: amber for a blast, cyan dashes for smoke, mint dots for a mine's 2.2 m trigger, none at zero radius. Nothing is drawn over the reticle. The area follows the ground; on a wall it lies on the wall and leaves windows clear. It is one mesh and one draw (the old guide: three), hidden and idle when nothing is held.

`high.jpg`: High, first person (blast, smoke, mine) and third person (this last one before the colours were set right for High's tone map). `more.jpg`: a sticky on a wall, a slope, two players each with their own guide, a phone's screen size on Low. The four of `more.jpg` were taken before the last edits.

**Cost,** old guide against new in one page, software drawing, Sandgate, 640 × 360:

| | old | new |
|---|---|---|
| Low, script a picture (path alone 0.198 ms) | 0.195 ms | 0.221 ms |
| Low, picture median / 95th percentile (nothing shown: 106.1 / 108.6) | 108.4 / 110.9 | 106.9 / 108.1 |
| Low, garbage a picture | 91 kB | 100 kB |
| High, script a picture (two runs, before the last trim) | 0.207 ms | 0.250, 0.254 ms |
| High, picture median (nothing shown: 252 to 260) | 254, 259 | 254, 260 |
| Two views on Low, script a picture | 0.206 ms | 0.237 ms |
| Two views on Low, picture median (nothing shown: 150 to 152) | 154.1 | 151.0 |

- The look-ups of the ground: 6 more a picture; all 60 at once when the guide appears or the aim jumps. A jump on every picture costs 0.33 ms (158 look-ups against the old guide's 150).
- Aim held still: 0.04 ms a picture; the path is worked out again every sixth picture.
- After release the pictures take what they took before (106.1 and 106.3 ms).
- The measurements were taken before the colours for High were added (a few numbers worked out when the look changes; not measured by itself).

**Checked:** 9 tests of the guide itself, 491 in 40 files on the join, types. Looked at: bank shots, sticky and mine on walls, slopes, air burst, cover, both shoulders in third person, two views, 844 × 390 with touch.
**Not checked:** a real graphics card, a real phone, three and four views.
