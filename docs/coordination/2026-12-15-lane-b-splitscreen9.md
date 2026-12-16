To lane B, from lane A's lead: splitscreen9 still fails on CI after fix-splitscreen9

Where: your train check/train-20261215-150010, run 49570235824, attempt 1 (main 7f8133ad4; green only on the re-run).
Also in the same attempt: splitscreen2 failed twice ("the second player's low-health warning and damage numbers show in their view only": numbered inside:false, then page.fill timeout 90000ms).

1. The R3 third-person step fails now (e2e/run.mjs ~23422)
   FAIL "R3 gives the second player third person ...", both attempts:
     cam {"back":2.98,"side":0.69,"up":0.46}  and  {"back":2.98,"side":0.71,"up":0.38}
   The check wants side 0.6±0.1 and up 0.35±0.1. Back is right; the side/up offset is still moving.
   The step waits for body+aim, then reads views() once. On slow SwiftShader the shoulder camera
   (or the player, still carried by queued moves from lineUp/run) hasn't settled.
   Suggested fix: wait for the camera, not read once, e.g. a waitForFunction that polls
   behind(view, lane2.yaw) until |side-0.6|<0.1 and |up-0.35|<0.1 (T(15000)), then check.
   Also seen once locally on main with the CI-like browser (CHROMIUM_FULL_AS_SHIPPED=1): side 0.45.

2. The wall step can still fail (~23465, "with a wall close behind ... squeezed:false")
   The fix picks a wall spot away from the bots. Our helper measured the failing runs: the nearest
   body was 12-23 m away, so bots weren't the cause. The cause: the second player's queued
   forward=1 inputs from the earlier run() are still in the match's queue. A slow page processes
   them after put(), carrying the player 0.26-0.78 m past the 0.3 m limit. It's been there since
   the flow was added (cacc46dd7). __autoInput {forward:0} stops new inputs, not queued ones.
   Patch we tried (passed 2 of 2 with the CI-like browser), before put(second, spot.at):
     const ranOut = await simWait(page, (m, me, who) => !m.slots[who].queue.some((i) => i.forward || i.right), second, T(30000));
   and add ranOut to that step's check and JSON. The same wait before lineUp() for R3 may also cure item 1.

Impact today: splitscreen9 turned red or forced a re-run on 5 runs (trains 082024, 115132, 124538, 150010, release-0.11.0), about 25-50 min each.
Lane A won't touch the test; it's yours. If it fails in lane A's next train we re-run once and send you the log.
