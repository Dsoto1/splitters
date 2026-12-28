# What a pose throws away, and what a clip costs to start and stop

28 December 2026. Two steps for even pictures in a fight of 64 at St. Jasper's: less memory thrown away (every so often the
browser stops to clean up), and no long moment when several fighters change their movement at once. Nothing looks different.

## 1. A joint's turn (`characterAnimator.ts`)

Placing the arms, hands and fingers on a gun reads a joint's turn about a hundred times a pose. Each reading made a matrix,
each joint it turned got a new object, and those lived just long enough to be moved to the memory's old part, which is the
dear one to clean. Now one matrix is written over each time, and every joint has one object of its own that is used again.

| Thrown away by one fighter in one picture | before | after |
|---|---|---|
| rifle | 163 kB | 144 kB |
| shotgun | 166 kB | 144 kB |
| pistol | 393 kB | 264 kB |

The working time is the same (three runs of each by turns: 0.56 to 0.69 ms with a rifle, no difference beyond chance).

**The same picture:** 12 ways of holding (two characters; knife, spear, pistols, rifles, a mounted gun, a medkit), each at
three levels of detail, 170 pictures with walking, running, jumping, firing, reloading, a melee and a death: 6.8 million
numbers of the joints and the gun, all the same to the last bit. The object a joint holds may be a running clip's own, so the
turn is never written into that one; a test keeps watch (`settledHands.test.ts`).

## 2. Starting and stopping a clip (`animPatches.ts`)

A fight of 64 has up to 10,000 joint animations running, on one list. The engine goes through the whole list to take a
stopped clip's 23 to 57 out, and sorts the whole list each time one starts, by a play order no clip of ours has. But a clip's
own stand side by side on that list. They are cut out in one piece now, and nothing is sorted.

| | before | after |
|---|---|---|
| one stop among 15,760 (without the game) | 0.49 ms | 0.08 ms |
| one start among 15,760 (without the game) | 0.63 ms | 0.10 ms |
| starts and stops, each picture of a fight (25 s, about 1,000 of them) | 0.45 ms | 0.25 ms |
| the eight worst pictures of that fight | 4.4, 3.3, 3.2, 2.9, 2.9, 2.5, 2.4, 2.4 ms | 7.5, 2.3, 1.8, 1.8, 1.5, 1.4, 1.3, 1.3 ms |

(Two different fights, on this machine without a graphics card. The 7.5 ms is one stop that spent 7.2 ms telling its joints it was over, with nobody listening;
most likely the browser cleaned up just then.)

**The same clips:** two scenes go through 600 random starts, stops, pauses and weights, one the engine's own way: after every
one the same animations stand on the list in the same order, and the joints stand alike (`animPatches.test.ts`).

## 3. A mark on a walk (`pathLift.ts`)

Whether a bullet's mark lies on the mouth of a walk is a plain loop now. 23,250 places on four maps: the same height to the bit.

## Not done

- The clips' own step throws away about 60 kB a fighter a picture. Most of it is the engine's and short-lived.
- No time on a real graphics card yet.
- **Looked into and left: asking materials whether they are ready.** In a fight of 64 at St. Jasper's (533 pictures, High) the engine
  asks 261 times a picture, 1.8 ms of about 22 in software, spread over some fifty materials; the dearest, the goo marks, take
  0.15 ms. The still ones are frozen and hardly ever woken (8 times in 25 s, by a new weapon in somebody's hands). Freezing the
  handful left that never change would save about 0.2 ms here: not worth a rule of its own.
- **And the walk over the meshes:** 3.9 ms a picture in software, no part of it over 0.6. The drawing itself is the largest part, 7.6 ms.
