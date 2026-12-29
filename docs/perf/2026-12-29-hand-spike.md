# HAND-SPIKE: 9.5 to 23 ms of weapon hand placement in one picture (2026-12-29, lane A)

**The question.** In the owner's recording of 02:59 UTC 12-29 (32v32 Chaos CTF, High), three of the four long pictures held 9.5 to 23.2 ms of weapon hand placement; an ordinary one holds a millisecond or two for everyone.

**What falls there.** Two things are measured once and kept, inside hand placement, at the moment they are first needed. Which of them was in the owner's three pictures the recording doesn't say.

| Measured | When | Before | Now |
|---|---|---|---|
| The front of a look's chest (where a rifle's stock rests, `TorsoSurface`) | the first time a look settles a long gun | 14 to 29 ms | 1.4 to 10 ms |
| A gun's handguard (`guardOf`) | the first time a gun is held; **with a foregrip at every draw and respawn**, as its hold was made anew each time (matches too small for the crowd rules, which leave attachments off) | 945 ms for 316 measurements of all gun files | 469 ms, once a gun |

(Times on this machine, software only, with a test run beside it: compare the columns, not with the owner's computer. Seven looks, posed.)

**What changed.** Pictures and results are the same to the last digit (checked on seven posed looks and on every gun file at two support points).
- Which points and triangles are the chest's doesn't depend on the pose: they are read off the skin soon after a body is built, one mesh every 60 ms (`torsoSkinAhead`, as hands' marks already are), and the measurement poses those alone, with Babylon's own skinning. `?perfoff=torsoahead`: read in the measurement.
- A gun's points go into typed arrays, and each centimetre of the handguard looks only at the triangles over it.
- A foregrip's hold is kept (`holdWith`).

**Left.** The owner's next recording on High says whether the long pictures are gone. The longest one there (121.7 ms) held 67 ms outside the game's own work; that is not this.
