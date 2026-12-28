# A clip put in step works out its pose once, not twice (28 December 2026)

Part of STJ-FRAMES (45 pictures a second in heavy fights at St. Jasper's).

A character's walk, run and climb are put on the frame their footsteps ask for as they start or change over
(`goToFrame`), and a kept shot clip is put back to its first frame at every shot. Babylon's jump does more than that:
it works out every joint's value at that frame and writes it at once, past the clip's weight and mask, although the step
that follows works out and writes them all afresh. And it does it again at every change of the clip's speed until that
next step comes. The joints a mask keeps out of a clip (a walk's upper body, while another clip holds it) are paused and
never take that step, so for them it ran again at every change of a runner's speed, picture after picture.

**What it cost.** In a Chaos fight of 64 on High (527 pictures, processor times by function, in software on the build
machine): 265 of the 1,324 ms of `updateAvatars`, half a millisecond of a picture's 32.6; 203 of the 265 through the
speed changes.

**Now** (`jumpTo` in `game/characterAnimator.ts`): the jump keeps the clip's books, where it goes on from at its next step,
and leaves the joints alone. The hold on a dead body's last pose keeps Babylon's jump, which is to be seen at once.

**What else changes.** A clip that starts fades from what its joints hold at that moment. That was often the bare frame the
last jump had left, a pose nobody had seen; now it is the pose last drawn. `clipJump.test.ts` gives one body the same
half minute twice (speeds, walking back, jumps, shots, three rates of pictures), once each way:

| | before | now |
|---|---|---|
| all clips' frames and weights in every evaluated picture | | the same |
| joints moved between two evaluations | most | none |
| turned in all, body (radians; dapper look) | 1,090.6 | 1,087.0 |
| turned in all, arms and hands | 667.1 | 654.0 |
| joint steps over 0.6 rad in a picture, body / arms | 18 / 19 | 16 / 15 |
| most a joint turned in one picture | 1.25 (left forearm) | 1.03 (right shin) |

So fades are a little smoother. The put-back of all joints after a kept shot's restart (`restartKept`) is no longer
needed and is gone; its test (`smoothedGunReturn.test.ts`) stays green. There is no `?perfoff=` name: nothing is left to
compare by eye. The gain in a real fight comes with the next profile.
