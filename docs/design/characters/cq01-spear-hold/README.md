# CQ01-SPEAR-HOLD: the front hand on the spear's shaft (hold D)

The owner's yes, 2026-12-24: hold D for 181 of the 195 playable characters; the 14 it would set further off the shaft keep the older hold. The study, with the
holds not taken and every body's figures: `proto/cq01-spear-hold` (never merges).

## What is built
In third person (what others see, your own third-person view, Character Select), the spear in both hands, no shield:
- **The guard** (`SPEAR_GUARD_3P`, `game/shieldArm3p.ts`): the shaft raised and turned in a little; the right hand hardly moves.
- **The front hand** takes the shaft as it takes a long gun's handguard: its shoulder comes forward (`reachShoulder`), then the hand slides back along the shaft
  as far as its arm still needs, never past the shaft's nearest point to the shoulder (`slideBack`). The study slid it in whole centimetres; this is worked out in
  one step, without ticks.
- **It ends softly**, 5 cm before that point (`SLIDE_SOFT`), which the study's D did not. To the letter, near that point a millimetre of sway moves the hand centimetres
  along the shaft: it jumped (up to 8 cm in a frame on crouching), and Napster's hands came within 21 cm of each other. The arm gives 2 mm of its bend for it.
- **The fourteen** (`SPEAR_KEPT`, one list with its reason, beside the guard) keep the older guard and the hand at the hold's fixed point; their outfits go with them. So
  does a body that is no character (an NPC's mannequin).

Unchanged: the spear beside a shield, a strike's clip and timing, the throw, first person, every other weapon, damage and reach. (A strike or a throw lets go of the hold over the same
sixth of a second as before, now from the new pose.)

## Before and after
How far the middle of the front hand, as drawn, is from the middle of the shaft; all 195, the fourteen with their own hold in both columns. (The rear hand, which
sits right on the shaft, reads 3 cm by the same measure.)

| cm | before | now |
|---|---|---|
| at rest: the usual (median) / the worst | 10.9 / 29.1 | **2.6 / 9.8** |
| walking (a stride's mean) | 8.3 / 26.1 | 2.7 / 12.3 |
| running | 9.9 / 26.7 | 2.6 / 11.9 |
| crouched | 10.5 / 32.6 | 4.7 / 17.5 |
| looking up 40° | 20.7 / 39.4 | 4.6 / 18.9 |
| looking down 40° | 5.9 / 24.1 | 4.3 / 8.4 |
| characters more than 5 cm off: at rest / walking / running / crouched / looking up | 182 / 164 / 183 / 185 / 195 | 14 / 19 / 24 / 71 / 85 |
| the hands from each other along the shaft: at rest, the usual / the closest in any of these | 40.1 / 28.1 | 40.5 / 25.5 |
| characters whose shaft runs into their own body at rest | 21 | 17 (one new: Brother Silencio) |
| characters whose front fingers bend the wrong way: at rest / walking / running | 133 / 186 / 187 | 26 / 49 / 60 |
| characters whose front fingers change sides within a walking stride | 63 | 15 |

The seven characters whose own weapon is the Spear all have the new hold; at rest: Balam 10.9 to 1.2 cm, Imperial Guard 12.2 to 2.6, Talon Skycrest 7.5 to 1.8, Lancer Mei 6.0 to 3.8, and with their
shield off the arm Shaka 17.8 to 1.7, Valeria Sandstorm 7.9 to 2.5, Themba Ironspear 16.6 to 6.3.

The most the hand moves along the shaft in one frame, on the four bodies that jumped most (in brackets, the study's D): walking 0.3 cm (1.0), running 0.2 (1.9), looking up and
down 0.8 (2.7), walking and looking 0.3 (1.7), crouching 4.6 (7.7).

## Pictures
Left the hold before, right now (the grip page, the spear at the size a match draws it):
- `1-rest.jpg`: Balam, Shaka and Axel Gainz at rest, close on the front hand and whole.
- `2-walk-strike-up.jpg`: the same three walking, in a strike (0.13 s in: the same clip) and looking up 40°. Looking up, Balam's and Shaka's palms
  are at the shaft with the fingers open; Axel's hand stays off it.
- `3-worst-ten.jpg`: the ten furthest off with D, at rest.
- `4-kept.jpg`: Chilly Flakes, Genghis Khan and T-350, who keep the older hold.
- `5-crouch-up.jpg`: Balam, Napster and Axel crouched; Axel, Balam and Shaka looking up, where the hold shows its limits.
- `6-match.jpg`: a match on Medium, another player with the Spear 3, 12 and 21 m away (from 18 m the coarse body); the same gaps as on the grip page. In your own third-person view, from behind,
  the body hides the front hand: there only the shaft's end hangs a little lower.

## What is still off, and why
- **Ten of the 181 are still over 5 cm off at rest:** Bricksby 9.8, Ignatius Slagg 8.5, Axel Gainz 8.1, Gorilla G 7.5, Polly 6.7, Themba Ironspear 6.3, Gears Okafor 5.6, Slugger Boltsworth 5.5, Coach
  Hank Shelton 5.3, Tusk 5.1. Axel, Ignatius, Gorilla G and Tusk have arms too short for the shaft even at its nearest point (by 14, 9, 7 and 5 cm), which shows most crouched and looking up (Axel 17.5
  and 18.3). Bricksby's hand is a thick block that can't close, and the game rests a palm further off the thicker it is (6.6 cm here, 3.2 for Balam's). The other five reach; what is left is how
  their big hands lie, not traced further.
- **Fingers bent the wrong way round** on 26 at rest and 49 walking (133 and 186 before), about 3 cm of gap where it happens. `closeHand` closes them toward the side of the
  knuckles the shaft lies on, starting from the last frame's pose, so it can settle either way: Kesi Tallgrass walks 2.0 or 5.2 cm off (4.8 before), by the moment the walk begins.
  Closing them always toward the palm set other hands further off, so it is left as it was.
- **Looking down 40°** (not one of the rule's four) thirty of the 181 stand 0.5 to 2.8 cm further off than before, most within 5 cm (the most: Zorp Gleebix, 1.8 to 4.6).
- **The fourteen** keep what they had: Rad Rootley and Chilly Flakes 7.4 cm off at rest, Genghis Khan 6.1, Lyra Vantis 6.0. Khan is on the list by a hair: with D the gap would go from 3.5 to 4.0 walking,
  but from 6.1 to 3.4 at rest and from 8.6 to 3.3 crouched.
- **Outfits go with their character:** T-350's five would all be nearer with D (7 to 10 cm at rest, 1 to 4 with it). Two of Dog Tag Doyle's (Matey, Vietnam) stand up to 3 cm further off with it
  than before, about 5 cm at most.
- **MapMaker's own characters** (not among the 195) take D: four are nearer, Sir Galloway is further off (1.3 to 3.3 cm at rest, 1.1 to 4.1 walking).
