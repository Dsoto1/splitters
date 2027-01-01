# Your own body's joints are worked out once a picture (28 December 2026)

Part of STJ-FRAMES (45 pictures a second in heavy fights at St. Jasper's).

After the clips have moved your own body in first person, it is shifted a little so that its neck sits under the eye, and
everything below its holder is brought up to date for the grip that follows. That was a forced compute of each joint, and
Babylon's forced compute works out the whole chain above a joint again: for 68 joints 807 world matrices.

`freshDown` (`game/freshWorld.ts`) goes down from the holder once, a parent before its children, and works each joint out
one time: 70 matrices. The neck is read through `freshWorld`, which works out only what is stale. What hangs from a mesh, a
frozen node and a billboard take the forced compute as before.

| a real body (`core.dale`), 400 pictures a round, node, five rounds after the first | matrices | time a picture |
|---|---|---|
| each joint forced | 807 | 0.40 to 0.45 ms |
| once from the top | 70 | 0.034 to 0.039 ms |

In the profile of a Chaos fight of 64 on High the function took 0.35 ms of each picture (`place`, in software on the build
machine). The matrices are the same number for number (`freshWorld.test.ts`: 400 random poses of a body with side
branches, a gun's mesh in the hand and a frozen node). `?perfoff=gripfit` takes the old way, as for the hands.
