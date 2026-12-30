# SUPPORT-HAND, lane B's check (2026-12-30)

`wip/hand-glass-20261230` at 41a4f1324a beside main 29dc67e47e. High, set in localStorage and read back in the matches
(the grip page has no quality to read back). Software drawing on 4 cores: compare times, don't quote them. No file of
lane A's was changed.

**Result: better than main everywhere I compared them but one: the Axolotl with the MP5K in third person. Two faults left, both on
characters with short or odd arms. Two players and cost: nothing found.**

![Sheet](sheet.jpg)

## Findings, worst first

1. **Axolotl, MP5K, third person: the hand closes beside the handle, not round it** (sheet C). Its middle is 6 to 7 cm
   from the handle's point at rest and 9 cm in recoil; main has an open hand 4.6 cm away. `support().short` says 0, so
   the probe doesn't report it. In first person, full body, the same pair is right (1.3 cm).
2. **Bare Assault Rifle, full body: a few characters still reach the magazine** (sheet A). The hand is clear of it up to
   8.5 cm back (`Guard.clear`). At the hip the Axolotl slides 18 cm (12 aimed), Space Marine 11 (8), Octobuddy 11 (7),
   Croakley 10 (9). That is 4 of the 68 characters I went through before the time limit; the other 142 were not
   looked at in this view. The other 64 stop at 4.5 to 7 cm. On main all six I compared, these four among them, hold it
   20 to 27 cm back.
   The way there is the second `slideSupport` in `slide` (`characterAnimator.ts`), which has no limit when the straight
   arm falls short.
3. **Third person, handle a little off for some**: of 105 characters, the hand's middle is over 4 cm from the handle for
   7 with the MP5K and 8 with the Titan Grip (worst: Crew Mechanic 5.5 cm, mostly too high; Mantis Shrimp 5.4). The
   median is about 2 cm.
4. **Axolotl, bare rifle, third person** (sheet D): stops at its limit, 8.5 cm; the last fingers still lie across the top
   of the magazine. A little better than main.

## What is right

- Foregrip, Titan Grip and Angled Grip on the rifle, for the Axolotl (short arms) and the Crew Cyborg (long arms), in all three
  views on the grip page: a fist round the handle, 0.5 to 3 cm from its point, right hand unchanged. The Crew Cyborg
  with the MP5K too.
- Arms only, bare rifle: on the handguard, 4.5 cm back; main holds the magazine (sheet B).
- In matches, hip, aimed, both shots, after a finished reload, and after a reload broken off by a swap and back: the
  hold comes back to the same place every time. Played: Axolotl with Foregrip and bare rifle (three views) and MP5K
  (full body, third person); Crew Cyborg with the bare rifle (full body, third person).
- **Two players** (sheet E), Foregrip beside Titan Grip, Angled Grip and nothing: each seat has its own hold and its own
  part on the gun.

## Cost

- The handguard is measured **once per hold**, not per draw, seat or respawn: 11 bodies with the LMG (60,000 triangles
  at its finest) through four lives, one measuring for it; the same for the rifle. A bipod on the first gun gives the
  same answer as a bare one (clear 8.5 cm, back 14).
- That one measuring: LMG 9.4 ms (main 14.2), rifle 11.7 and 10.8. One run each, so not a gain, only no loss.
- 32 bodies, animator time per frame, three runs of each build in turn, medians: new 3.86, 3.70, 3.92 ms; main 3.66,
  3.78, 3.92. After it: new 7.17, 6.84, 7.78; main 6.68, 6.91, 7.13. Runs of one build differ from each other by as much as the builds do.

## Not looked at

Titan and Angled Grip, and the Crew Cyborg with any grip or the MP5K, through the moments of a match (grip page only);
full body bare rifle for 142 characters; third person grips for 105. In third person my own body's hand stays on the
gun in both mid-reload pictures; I did not compare that with main.
