# Creatures: six old bodies, what each needs, and one trial beside today's

Nothing in the game was changed. Trial: `spitter-trial.patch` (three new files, a test; nothing reads them yet).

| | Drawn where (today's maps) | Tallest, triangles | Clips | What it needs |
|---|---|---|---|---|
| Imp | `primeval_park`; retired `creature_lab`, `dead_reel`; MapMaker's Imp Pack and Roaming Monsters | 1.68 m, 8,640 | idle, walk, run, attack, hit, death on our rig | No new model: a character already in our roster, one `look` line as the goblin role has it |
| Puglin | the same | 1.12 m, 4,526 | the same six | The same: a small goblin of our roster |
| Cyclops | `primeval_park`; the two retired; MapMaker's Alien Spitters | 2.01 m, 2,084 | idle only; the rest moves the whole body in code | In-house in code: the trial, 1,962 triangles, 69 KB (today 80 KB) |
| Oculus | the same | 1.53 m, 3,880 | idle only | In-house, the same way |
| Scolitex | the same; `primeval_park` at 2.2 times the size | 2.52 m, 5,690 | idle only | In-house to try (limbs and plates); the hardest, since it is seen large |
| Zombie | no match draws it (Zombies uses our own characters); only the character viewer | 1.79 m, 2,116 | idle, walk, run, attack | Nothing: it can go once the owner allows old files to be deleted |

- **How far off they are seen** (measured headless: `primeval_park`, co-op, 8 bots, three matches of 7 minutes; the later waves did not start in them): half the time a creature in someone's view stands 44 to 80 m away, about 15 to 30 pixels tall on a 1080 picture; under 5 m at most 3 % of the time.
- **The trial** stands in today's hit shape (tested: as tall and as wide within 10 cm), needs no change to game code, has two draws as today, and a clip of its own. Looked at in the character viewer and in one match by night (High). Its brow is slightly angular from near.

## The trial beside today's Cyclops

In a real match on `primeval_park` (the creature held still, the sky set to day or night, less haze), near (3.2 m), 12 m, 25 m, from behind, attacking, fallen. Taken in a container, in software.

![High](sheet-high.jpg)

![Low](sheet-low.jpg)

Looked at, all 48:

- **Better:** today's body has no face at all, only a black hole; the trial has an eye, a mouth and a glowing throat, and at 12 and 25 m it can be told from its surroundings by its eye, by night as well. Fallen, it lies on the ground, where today's hangs in the air above its shadow. The same on Low as on High. 2 draws as before, 1,962 triangles instead of 2,084, no page errors in the eight runs.
- **To mend before it could go in:**
  1. It looks smaller than today's. Both are 2.0 m tall, but the trial only with its crest; its body ends 10 to 15 % lower. A shot at the upper edge of the hit shape would seem to hit air. The head goes up.
  2. The attack can hardly be told from standing still in these pictures; the throat should swell and glow more, slowly, with no flash.
  3. From behind it is nearly black, by night most of all. The back wants a lighter blue.
  4. The throat's glow shows its flat faces from near; fallen, a part of the eye sinks into the ground.
- **Not shown:** it moving (walking, turning), and the hit shape drawn over it.

## What the lead or the owner has to say

1. Imp and Puglin: take two characters of our own roster in their place (recommended; no new model). Which ones is a matter of taste: Snikkit for the Puglin; Gorgle or Grimspire for the Imp.
2. Cyclops: go on with this kind of body (recommended, with the four mends), and then the Oculus the same way.
3. Scolitex last, as a try.
4. Zombie: delete the unused file, once leave to delete old files is there.
