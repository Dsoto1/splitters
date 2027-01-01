# FLICKER-WHITE: how bright the starts' own facings are (weapons session, 26 December 2026)

**Added 14:00 UTC: the loading screen's own fade into Mercy Ward's first view does cross line B on Low: 0.32 against 0.25 (last section but one). The rest stands.**

**Answer: from no start on any of the 67 public maps does a respawn or a round's start cross line B, on High or Low, nor line A once seen at full size. By these lines the easing isn't needed.
One map has no margin: Mercy Ward on Low comes to 0.24 against a line of 0.25.**

Lines (`WHITE_LIMITS`, `wip/flicker-lines` 9812d9e12): **A** half the view by 0.4 to 0.7 or brighter; **B** 80 % of the view by 0.25. Reduce flashing on, one player, noon.

## The count
Every start of every public map (2,096), looking the way it faces, against the dark views found on the same map: 215,462 pairs on High and as many on Low.

| | Pairs over B | Pairs over A |
|---|---|---|
| Low | 0 | 0 |
| High | 0 | 26, all at Mercy Ward: four starts (numbers 5, 11, 20, 21), 0.51 to 0.56 of the view against 0.50 |

**The worst ten maps for B** (each map's worst start from its darkest view; the line is 0.25):

| Map | B | Setting | Start | A there |
|---|---|---|---|---|
| Mercy Ward | 0.19 | Low | 20 | 0.08 |
| Glasswork Office | 0.17 | High | 2 | 0.04 |
| Underdrain | 0.15 | High | 18 | 0.00 |
| Undergate Transit | 0.13 | High | 4 | 0.29 |
| Maple Court | 0.13 | Low | 26 | 0.00 |
| Runway Nine | 0.10 | Low | 21 | 0.00 |
| Apex Ring | 0.10 | High | 28 | 0.10 |
| Crossroads | 0.09 | High | 2 | 0.00 |
| Flavius Rule | 0.09 | Low | 25 | 0.00 |
| Qasr Medina | 0.09 | Low | 5 | 0.00 |

After Mercy Ward, the next highest for A are Undergate Transit 0.34, Serene City 0.32, Concrete Annex 0.29 and Iron Tide 0.29 (all High).

## The worst ones played at 1920 × 1080
Mercy Ward, a real respawn and a real round's start, from the dark places the count named:

| Setting, start, from | Respawn A / B | Round's start A / B | |
|---|---|---|---|
| High, 20, from (-8, 0, -15) | 0.39 / 0.18 | 0.43 / 0.10 | under both |
| **Low, 20, from (-8, 0, -15)** | 0.00 / **0.24** | 0.01 / 0.10 | under both, just |
| High, 20, from (-32, 0, -8) | 0.36 / 0.02 | 0.42 / 0.05 | under both |
| High, 21, from (-8, 0, -15) | 0.38 / 0.13 | 0.43 / 0.10 | under both |

So the count reads A too high (a real picture has the gun and the hands in it: 0.56 there, 0.43 here) and **B up to 0.05 too low** (0.19 there, 0.24 here). Give every map on the list that 0.05 and the second worst, Glasswork Office, is at 0.22: still under.

What the player lands in there, Low left, High right: ![Mercy Ward, start 20 on Low and one of its neighbours on High](mercy-ward.jpg)

## The loading screen into the first view (played 26 December, 1920 × 1080, `wip/emp-3`'s page)
The loading screen fades out in 0.35 s with Reduce flashing on or off (`hud.ts` `endLoading`, style.css `.ls-out`). The page's clock was stopped as that fade began, the view behind it set to Mercy Ward's
start 20, the screen put back as it stood and its fade played at 30 pictures a second, judged by the same two lines. Reduce flashing on.

| | A | B | |
|---|---|---|---|
| **Low** | 0.00 | **0.32** | **over line B** |
| High | 0.44 | 0.22 | under both; A close to its 0.50 |

**A longer fade clears it.** By calculation from the same two pictures (it gives 0.31 and 0.22 for today's fade, so it agrees with what was played), same curve (`ease`):

| Fade | Low: B | High: A / B |
|---|---|---|
| 0.35 s (today) | 0.31 | 0.45 / 0.22 |
| 0.5 s | 0.26 | 0.38 / 0.18 |
| 0.6 s | 0.23 | 0.34 / 0.16 |
| **0.8 s** | **0.18** | **0.14 / 0.13** |
| 1.0 s | 0.15 | 0.00 / 0.10 |

**It may not be Mercy Ward alone:** out of black, the count had Glasswork Office at 0.24 and Undergate Transit at 0.21, and it reads B up to 0.05 too low; not played. 0.8 s has room for them.
It runs inside the three seconds of countdown, so nobody waits longer.

## What it doesn't cover
- Noon only. Dark views were looked for at up to 16 places a map in four directions, so a darker corner can exist.
- The easing would protect a cut into any direction. Respawns that crossed on the earlier page (Halcyon Station 0.28, Serene City's round 0.27) went into the brightest view of the map, which is no start's own facing. The largest such change found this time is 0.82 (Undergate Transit, High), so a start turned or added on a map could bring it back.

## Recommendation
0. **The loading screen fades in 0.8 s instead of 0.35 with Reduce flashing on** (off: as today). One line of style, one in `endLoading`, a test, and a sentence in LOOK.md. Not built.
1. **Don't build an easing at respawns and rounds.** It would change every respawn on 67 maps for a crossing none of them has.
2. **Mercy Ward has no margin on Low.** It is the owner's map: whether its four starts in the white corridor are turned or stay is for the owner, not for me. Easing in only there would be a rule for one map, which we don't do.
3. If you want a guard, the count can become a check that runs when a map's starts or lights change. Not built.

## Built: 0.8 s with Reduce flashing on (`wip/loading-fade` c15b2187b, 14:35 UTC)

Played at 1920 × 1080 with the page's own fade, Reduce flashing on, noon (line B: 0.25; line A: half the view):

| First view | Setting | A | B at 0.8 s | B at 0.35 s |
|---|---|---|---|---|
| Mercy Ward, start 20 | Low | 0.00 | **0.17** | 0.32 |
| Mercy Ward, start 20 | High | 0.24 | **0.12** | 0.22 |
| Glasswork Office, start 2 | Low | 0.03 | 0.06 | not played |
| Glasswork Office, start 2 | High | 0.00 | 0.10 | not played |

- **When you may move and shoot:** unchanged. Six local matches on Rockfall Canyon, setting on and off in turn: 180 ticks
  from the countdown's start to play every time. The game says "ready" in the same step the fade starts, not after it.
- **The page didn't always know the setting.** Its mark for calm rules (`html.calm`) was set only by the Custom match screen, so
  a match from Quick Play or a join link had none of the style sheet's calm rules (this fade; the kill's punch at the crosshair;
  armour breaking). It is set as the page starts now, with a test.
- **Flicker check:** `loadfade` in `flashing14`. The two lines alone let 0.35 s through there (0.21: the small window's HUD is
  dark), so it also holds the rule itself: no quarter second with 60 % of the brightening. 47 % at 0.8 s; 95 % at 0.35 s, which fails.

### The other covers (listed only)

| Cover | How it goes | Onto | B |
|---|---|---|---|
| Start-up splash | 0.35 s ease | the menu | 0.00 |
| 3D view behind the menu, first visit | 0.3 s ease-out | the dark menu scene | 0.00 |
| MapMaker's first view | 0.3 s ease-out | a new map: its panels and a dark lawn | 0.00 |
| A guest's first picture, the next map, the next mission | the loading screen: the same rule | the match | as above |
| Split screen, a change of views | 0.3 s, picture to picture | the match | not measured |
| A round's restart | hard cut, view to view | the match | counted above |
| A match's or mission's end | no cover: board and card over the picture | | not measured |

The first three are calculated from pictures at 1280 × 720. MapMaker opening a bright map of your own first was not looked at.

**The other way round is over the line: a hard cut from a bright view to a dark screen.** The line counts darkening too.
The loading screen comes up at once (next map, next mission), and leaving a match goes to the dark menu at once. Calculated from
the same pictures as one cut from the view to the loading screen: Mercy Ward start 20 comes to **0.37 on Low** and **0.28 on High**
(where A is just over as well, 52 %); Glasswork Office is under both. Not played, and nothing built: the lead decides.

### Each way in, seen calm from the first picture (real build, a fresh browser each, Custom match never opened)

| Way in | First picture | Pictures without the mark | The loading fade |
|---|---|---|---|
| Quick Play, clicked from the menu | calm | 0 of 422 | 0.8 s ease-out |
| A join link, a friend's hosted match through a local hub | calm | 0 of 176 | 0.8 s ease-out |
| Switched off in the pause menu, the next match | | | 0.35 s ease |
| Switched on again there, the next match | | | 0.8 s ease-out |

### The same kind of fault elsewhere (listed only)

- **Colour vision: a change after a match doesn't reach the next one.** Options writes the saved value itself
  (`frontEnd.ts` 4598); the game reads it once a page and keeps it (`colourVision.ts` 37). So: play a match, change Colour
  vision in Options, play again: the old team colours, until the page is reloaded, though Options says "from the next
  match". Before the first match it works; signed in, the account's value corrects it (`prefSync.ts`). Shown by a unit probe
  (picked `redgreen`, the game still said `default`), not seen in a match.
- Read and found right: captions, camera shake and the other combat settings, room lights, frame cap (each writes through the
  module the game reads); touch and key-hint marks (set as the page starts); touch layout (set by the match's own controls);
  volume (set as the page starts). There is no text size or contrast setting.

