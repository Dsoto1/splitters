# SP01 fix: a third-person local player posed once per view (2026-12-20)

`wip/fix-split-pose-per-view`. The measurement before it: docs/perf/2026-12-20-sp01-third-person-pose.md.
Drawing only: the match, hit judgement, lag compensation, tick pairing and the seats' coalescer are untouched.

## What changed

- **The body.** A local player in third person is posed at their prediction for the frame (their own view). Every
  other view moves their character back to the match's delayed copy for its own draw alone, then puts it back
  (`GameView.setBodyBack`, `beforeSeatDrawn`/`afterSeatDrawn`). session.ts and seatPlayer.ts hand the view both poses.
- **The shadow.** Babylon draws every shadow map once a frame, before any view, from the frame's pose. It does not
  work world matrices out again for that draw. With the body moved in the other views only, the shadow stayed at the
  prediction: half a metre ahead of the body there at a run.
  - At High each seat has its own cascades, and the main map is the first seat's. Each map now gets its view's pose,
    with matrices worked out again around the draw (`Atmosphere.shadowDraw`).
  - Medium's one map is shared by every view. It keeps each player at their own view's pose, so in the other views
    their shadow runs up to 0.5 m ahead of the body at a run.

## Checks

- **e2e `splitpose`**: Iron Compound, deathmatch, the frame clock stepped at 60 Hz. The second player's rounds
  go at a running third-person first player's chest and head, aimed as the second player's view drew them.

  **Since 2026-12-21 the test leads its aim by one frame's movement, compensating for a frame of aim lag the product
  has.** A green head run does not mean a head is judged exactly where it was drawn. The game stamps a round with the
  view tick of the frame it reads the input in, one frame after the frame the player aimed at. The flow now steps
  30 frames a second, where that is two ticks, about 0.16 m at a run. Aimed at the last frame's drawing, the head run
  failed every time at E2E_THROTTLE=3 (5 of 5), and with the lead it passed 5 of 5. Check run 50723712096's flaky
  head run was this. The product side, and judging away from the drawn body when the view extrapolates, is
  LAGCOMP-ROUND (docs/QUEUE.md, "GPT review requests"; failing case on `proto/lagcomp-round`).

  | | Chest | Head | Views' gap |
  |---|---|---|---|
  | Main | torso 1/4 (arms 3) | head 0/4 (arms 4) | 0 |
  | Fix | torso 4/4 | head 4/4 | 0.49 m |
  | First person, both builds | torso 4/4 | — | 0 |

- **e2e `splitposereverse`** (2026-12-21, the other seat order): the second player runs in third person and the first
  player shoots, with splitpose's clock alignment and its one-frame aim lead (the same compensation for the product's
  frame of aim lag, LAGCOMP-ROUND). The second player's third person comes on through their R3's own action. On main
  2cc7b6ece at E2E_THROTTLE=3, 5 of 5 passed (262-273 s): the views drew them 0.66-0.69 m apart at a run, and the chest
  and head rounds struck torso 4/4 and head 4/4 every time. First person is not run again there (splitpose covers it).

- **e2e `splitposeshadow`** (the same run at High, no rounds): mid-run, the second player's own cascades draw the body
  where their view does. Drawn again with the per-view shadow pose switched off, they read it at the prediction: a
  built-in fault proof.
- **Pixels, not only positions** (`pixel.mjs`, Iron Compound, mid-run). In seat 2's view, the frame drawn with and
  without the first player's body (`seat2-body-pixels.png`). The torso's pixels sit at x 0.504 of the view. The
  delayed copy projects to 0.503 and the prediction to 0.519, so the body really is drawn moved back.
- **Inside the shadow maps** (`shadowpx.mjs`, Cedar Lane, High, mid-run). A skinned mesh's world position was read
  inside each map's draw:
  - Seat 1's map (three cascades): x −7.562, its own view's pose.
  - Seat 2's cascades: x −8.046, exactly where seat 2's view draws the body.
  - After the draw the root is back at −7.562.
- **Unchanged:** splitscreen9, firstperson and slidepeek (one view, third person) pass on the fix. dodgeroll fails the
  same way on main's build on this machine (pace: 5.63 m main, 5.71 m fix). With one view nothing is set
  (`setBodyBack` does nothing with fewer than two views).

## Pictures

- `sp01-main-vs-fix.png` (the one to read first): the second player's view of the first player, in third person, running
  to the left on Cedar Lane at Medium; main's build on the left, the fix on the right, at the same frame of the same
  script (`compare.mjs`, frame 165). The green dashes outline the body the match judges the second player's rounds
  against: the first player's record at the second player's view tick (lag compensation), feet at x -8.08 in both
  runs. On main the body is drawn at the prediction, x -7.53, 0.55 m ahead of the outline; with the fix it is drawn at
  x -8.08, inside it. Full views: `seat2-view-main.png`, `seat2-view-fix.png`.
- `cedar-lane-high-both-views.png`: Cedar Lane, High, mid-run (gap 0.48 m). Top: the first player's own view, pitched
  down. Bottom: the second player's view. The runner there is in a post's shadow, so their own shadow can't show from
  that side; the numbers above stand for it.
- `cedar-lane-high-seat1-body-and-shadow.png`: the top view with the body in red and its shadow in blue. The pixels are
  separated by drawing the same frame three times: as is, with the body hidden from the cameras, and with the body gone.
  The shadow leaves the feet back and to the left, away from the sun.
- `iron-compound-fix.png`: Iron Compound, High, mid-run. The low sun puts the whole yard in the wall's shadow.
  `iron-compound-seat2-view.png`: the second player's view of it at Medium.
