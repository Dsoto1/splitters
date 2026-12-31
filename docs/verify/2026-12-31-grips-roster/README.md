# The support hand over the whole roster (2026-12-31)

Every look (246: the 210 characters and their variants) posed on `/?mode=grips` with five guns: the Assault Rifle bare, with
the Foregrip, the Titan Grip and the Angled Grip, and the Submachine Gun (MP5K, its own handle). Each as others see it and
as its own full body in first person: 2,460 poses before and the same after. The arms-only first person uses one pair of
arms for everybody, so it was only sampled: nothing to mend, its wrists bend 51 degrees at most.

![Before and after](sheet.jpg)

## What was wrong, and the mend

- **Wrists broken over a front handle.** The fist stood square to the gun whatever way the forearm came. It now turns round
  the handle, and tips on it, by what the wrist would bend past 49 degrees (`fistToward`, `fistArm` in characterAnimator.ts).
- **Ring and little fingers hanging down the handle** (Mozart, Wallace, Nobunaga): some rigs bend them sideways. A closed
  finger more than 20 degrees off square to the handle is levelled at its knuckle (`levelFingers`).

Looks whose wrist bends more than 70 degrees (in brackets: more than 60), of 246:

| Gun | Others see: before | after | Own full body: before | after |
| --- | --- | --- | --- | --- |
| Assault Rifle, bare (not changed) | 2 (10) | 2 (10) | 0 (0) | 0 (0) |
| + Foregrip | 3 (16) | 0 (4) | 0 (0) | 0 (0) |
| + Titan Grip | 16 (66) | 0 (3) | 1 (24) | 0 (3) |
| + Angled Grip | 17 (67) | 0 (3) | 1 (18) | 0 (2) |
| Submachine Gun | 56 (148) | 0 (3) | 0 (1) | 0 (0) |

The worst was the Axolotl with the Submachine Gun, 110 degrees; now 43. No arm is too short for its handle and no elbow
bends the wrong way, before or after. The bare rifle's hold is not touched.

## Cost and steadiness

The fist's turn is kept on the arm from pose to pose and eased (`fistArm`, `easeTurn`), so the arm is solved once a pose, as
before. A pose's after-clip work on the Axolotl and Dale, before and after (best of three runs, 1,500 poses each; memory
thrown away a pose):

| | Submachine Gun, time | memory | bare rifle, time | memory |
| --- | --- | --- | --- | --- |
| Axolotl | 182 to 192 us | 63 to 67 KB | 174 to 162 us | 49 to 50 KB |
| Dale | 174 to 186 us | 68 to 71 KB | 148 to 146 us | 45 to 45 KB |

(The first version threw away 79 and 81 KB with the Submachine Gun. Time varies by some 10 % between runs.)

Six bent looks with the Submachine Gun through standing, walking, strafing, running, sprinting, crouching and looking up and
down, every frame at 60 a second, seen by others and as own full body. A square fist never turned on the gun. The first
version turned up to 17 degrees on it in one frame; now 1.6 at most. A fast look up and down moves the hand 6.2 degrees a
frame by itself and 7.3 with the fist's turn. While it catches up in such a look a wrist can be bent past 70 for a moment
(95 on the worst, 120 before). The table above and the list below
are the first version's; measured again with the eased turn, others' view: Submachine Gun 0 (8), Titan Grip 0 (4).

A reload, Axolotl with the Submachine Gun: the hand leaves and comes back in the same frames as before.

![A reload, before and after](reload.jpg)

## Left as they are

- Brickman, Wind-up Bot, Zen Capybara: hands that can't close (blocks, a boxing glove, a paw). They cover the handle.
- Ragdoll, Hobo Clown, Basalt Guardian, Jack-in-the-Box, Teddy, Gargoyle: hands bigger than the handle, so part of it is
  inside the closed hand; Hobo Clown's and the Snowman's floppy gloves also stick out past it.
- Crew Mechanic, Turkey Pilgrim: straight-ish wrists now, but the hand still slopes down and the long fingers don't close all
  the way: their rigs' knuckle lines.
- Stranger, Mantis Shrimp, Chimp Aztec, Cardinal, Amelia Earhart: the hand's middle sits 2 to 5 cm off the roster's, for
  its size and shape; in the pictures the fist is on the handle.
- "Palm rolled" (Pirate Captain, Baseball Bot, Warlord, Old Timer, Stealth Op, Ansel): the measure misreads a closed or fused
  hand; in the pictures the palms are right.
- Fishbowl Alien with the Titan Grip and Banana Man with the Foregrip: a few skin points deeper in the gun than before
  (2.5 to 3.5 cm); not to be seen in the pictures.

## The list, worst first

A look is listed when, against the roster's middle for the same gun and view, its hand is more than 2 cm off its place, its
wrist bends past 65 degrees, its palm is rolled, skin or gun is more than 3 cm in, or its elbow is nearly straight or turned.
The number adds these up over the ten poses (no unit; for the order only). 162 looks before, 132 after.

| Look | Before | What | After | What is left |
| --- | --- | --- | --- | --- |
| brickman | 21.6 | off the handle or guard, gun or hand sunk in | 20.8 | off the handle or guard, gun or hand sunk in |
| ameliaearhart | 19.1 | off the handle or guard, gun or hand sunk in, elbow, wrist bent | 17.7 | off the handle or guard, elbow, gun or hand sunk in, wrist bent |
| piratecaptain | 18.4 | palm rolled, off the handle or guard | 20.2 | palm rolled, off the handle or guard |
| cardinal | 18.2 | off the handle or guard, gun or hand sunk in, palm rolled | 19.5 | off the handle or guard, gun or hand sunk in, palm rolled |
| ragdoll | 17.7 | off the handle or guard, gun or hand sunk in | 16.9 | off the handle or guard, gun or hand sunk in |
| baseballbot | 17.6 | palm rolled, off the handle or guard | 18.0 | palm rolled, off the handle or guard |
| crewmechanic | 16.9 | gun or hand sunk in, off the handle or guard, wrist bent | 7.8 | gun or hand sunk in, off the handle or guard |
| chimp_aztec | 16.0 | off the handle or guard, gun or hand sunk in, palm rolled, wrist bent | 14.8 | off the handle or guard, palm rolled, gun or hand sunk in |
| gargoyle | 15.5 | gun or hand sunk in, wrist bent, off the handle or guard | 7.9 | gun or hand sunk in, off the handle or guard |
| merc_gladiator | 15.4 | palm rolled, gun or hand sunk in, off the handle or guard, wrist bent | 11.7 | palm rolled, off the handle or guard, gun or hand sunk in |
| axolotl | 15.2 | wrist bent, elbow, off the handle or guard, gun or hand sunk in | 3.1 | elbow, off the handle or guard, palm rolled |
| snowman | 15.0 | off the handle or guard, gun or hand sunk in, wrist bent | 12.7 | off the handle or guard, gun or hand sunk in, palm rolled |
| hoboclown | 13.8 | gun or hand sunk in, off the handle or guard | 12.8 | gun or hand sunk in, off the handle or guard |
| snikkit | 13.5 | gun or hand sunk in, wrist bent, off the handle or guard | 6.6 | gun or hand sunk in, off the handle or guard |
| windupbot | 13.0 | off the handle or guard, gun or hand sunk in, wrist bent | 9.8 | off the handle or guard, gun or hand sunk in |
| stranger | 12.8 | off the handle or guard, palm rolled | 12.7 | off the handle or guard, palm rolled |
| mantisshrimp | 12.2 | off the handle or guard, wrist bent | 11.3 | off the handle or guard |
| basaltguardian | 11.8 | gun or hand sunk in, wrist bent, off the handle or guard | 10.8 | gun or hand sunk in, off the handle or guard |
| chimp_scrapper | 10.9 | wrist bent, gun or hand sunk in, off the handle or guard | 3.0 | off the handle or guard, gun or hand sunk in |
| teddy | 10.2 | gun or hand sunk in, off the handle or guard, wrist bent | 7.9 | gun or hand sunk in, off the handle or guard |
| sumopig | 10.0 | gun or hand sunk in, off the handle or guard | 7.9 | gun or hand sunk in, off the handle or guard |
| boxduck | 9.8 | off the handle or guard, gun or hand sunk in, wrist bent, palm rolled | 8.7 | off the handle or guard, gun or hand sunk in, palm rolled |
| jackinthebox | 9.6 | gun or hand sunk in, palm rolled, off the handle or guard | 9.3 | gun or hand sunk in, palm rolled, off the handle or guard |
| oldtimer | 9.0 | palm rolled | 9.9 | palm rolled |
| tasmaniandevil | 8.8 | gun or hand sunk in, wrist bent, off the handle or guard | 6.3 | gun or hand sunk in, off the handle or guard |
| stealthop | 8.2 | palm rolled | 8.2 | palm rolled |
| ansel | 8.2 | palm rolled, off the handle or guard, wrist bent | 8.2 | palm rolled, off the handle or guard |
| barnaby | 7.5 | off the handle or guard, gun or hand sunk in | 7.0 | off the handle or guard, gun or hand sunk in |
| octobuddy | 7.2 | wrist bent, gun or hand sunk in, off the handle or guard | 1.0 | off the handle or guard |
| turkeypilgrim | 7.1 | wrist bent, off the handle or guard, gun or hand sunk in | 5.0 | off the handle or guard, gun or hand sunk in, palm rolled |
| chimp | 6.9 | gun or hand sunk in, off the handle or guard | 6.4 | gun or hand sunk in, off the handle or guard |
| medicautomaton | 6.7 | gun or hand sunk in, off the handle or guard | 5.0 | gun or hand sunk in, off the handle or guard |
| shiba | 6.7 | off the handle or guard, wrist bent, gun or hand sunk in | 5.4 | off the handle or guard, gun or hand sunk in |
| rasputin | 6.5 | palm rolled, gun or hand sunk in, off the handle or guard | 7.3 | palm rolled, gun or hand sunk in, off the handle or guard |
| chimp_disco | 6.3 | gun or hand sunk in, off the handle or guard, wrist bent | 4.5 | gun or hand sunk in, off the handle or guard |
| elephantwarrior | 6.2 | wrist bent, palm rolled, off the handle or guard | 5.6 | palm rolled, off the handle or guard |
| zombiesoldier2 | 6.0 | palm rolled, off the handle or guard | 5.9 | palm rolled, off the handle or guard |
| zencapybara | 6.0 | off the handle or guard, wrist bent | 5.7 | off the handle or guard, wrist bent |
| warlord | 5.8 | palm rolled, wrist bent, off the handle or guard | 4.6 | palm rolled, off the handle or guard |
| koala | 5.8 | off the handle or guard, gun or hand sunk in, wrist bent | 2.6 | off the handle or guard, gun or hand sunk in |
| goblinwarlord | 5.3 | wrist bent, gun or hand sunk in, off the handle or guard | 3.6 | off the handle or guard, gun or hand sunk in, wrist bent |
| t350_tutu | 5.1 | palm rolled | 5.7 | palm rolled |
| cymbalmonkey | 4.7 | gun or hand sunk in | 4.5 | gun or hand sunk in |
| trex | 4.6 | off the handle or guard | 4.7 | off the handle or guard |
| bandit | 4.5 | off the handle or guard, gun or hand sunk in | 4.7 | off the handle or guard, gun or hand sunk in, palm rolled |
| fishyfred | 4.3 | wrist bent, gun or hand sunk in, palm rolled | 0.3 | gun or hand sunk in, palm rolled |
| wackyshark | 4.3 | wrist bent, off the handle or guard | 1.2 | off the handle or guard |
| gladiator | 4.2 | palm rolled | 4.6 | palm rolled |
| terrier | 4.1 | wrist bent, gun or hand sunk in | 0.0 | nothing |
| ricochet_pearl | 4.1 | palm rolled, wrist bent | 5.1 | palm rolled |
| kato | 3.9 | palm rolled, wrist bent | 3.4 | palm rolled |
| gothickaiser | 3.9 | gun or hand sunk in, wrist bent, off the handle or guard | 1.9 | gun or hand sunk in, off the handle or guard |
| eagleace | 3.9 | gun or hand sunk in, off the handle or guard, wrist bent | 1.1 | gun or hand sunk in, off the handle or guard |
| owlsniper | 3.8 | off the handle or guard, wrist bent, gun or hand sunk in | 3.0 | off the handle or guard |
| abyssalhunter | 3.8 | off the handle or guard, palm rolled | 3.5 | off the handle or guard, palm rolled |
| undeadsoldier | 3.6 | palm rolled, off the handle or guard | 3.7 | palm rolled, off the handle or guard |
| usgrunt | 3.6 | palm rolled | 3.4 | palm rolled |
| spacemarine | 3.6 | wrist bent, gun or hand sunk in, off the handle or guard | 0.6 | gun or hand sunk in, off the handle or guard |
| frostvalkyrie | 3.4 | palm rolled, wrist bent | 3.1 | palm rolled |
| penguinking | 3.3 | gun or hand sunk in, wrist bent, off the handle or guard | 0.7 | gun or hand sunk in, off the handle or guard |
| ankhmummy | 3.3 | wrist bent, off the handle or guard | 1.5 | off the handle or guard |
| templar | 3.2 | wrist bent, gun or hand sunk in | 0.0 | nothing |
| sunpriest | 3.2 | off the handle or guard, palm rolled | 4.1 | off the handle or guard, palm rolled |
| chimp_vietnam | 3.2 | off the handle or guard, wrist bent, gun or hand sunk in | 2.3 | off the handle or guard, gun or hand sunk in |
| baboon | 3.1 | off the handle or guard, wrist bent, gun or hand sunk in | 1.2 | off the handle or guard |
| magmajuggernaut | 3.0 | wrist bent | 0.3 | off the handle or guard |
| chimp_roman | 3.0 | wrist bent, off the handle or guard | 1.8 | off the handle or guard |
| crewchronomage | 2.9 | palm rolled | 3.0 | palm rolled |
| rustydoll | 2.9 | elbow, wrist bent, palm rolled | 3.1 | elbow, wrist bent, palm rolled |
| fishbowlalien | 2.8 | gun or hand sunk in | 2.4 | gun or hand sunk in |
| pharaoh | 2.7 | wrist bent, off the handle or guard | 1.4 | off the handle or guard |
| warthog | 2.5 | gun or hand sunk in | 1.8 | gun or hand sunk in |
| whitetiger | 2.5 | wrist bent, gun or hand sunk in | 0.8 | gun or hand sunk in |
| rollerbot | 2.4 | gun or hand sunk in | 2.2 | gun or hand sunk in |
| coachtortoise | 2.4 | wrist bent, gun or hand sunk in | 1.2 | gun or hand sunk in |
| pruitt | 2.4 | gun or hand sunk in | 2.3 | gun or hand sunk in |
| chimp_egyptian | 2.4 | wrist bent, gun or hand sunk in | 0.0 | nothing |
| mechanic | 2.4 | gun or hand sunk in, wrist bent | 1.4 | gun or hand sunk in |
| badgeragent | 2.4 | wrist bent, gun or hand sunk in | 1.0 | gun or hand sunk in |
| chimp_cyber | 2.3 | wrist bent, gun or hand sunk in, off the handle or guard | 1.2 | off the handle or guard, gun or hand sunk in |
| gorillag | 2.3 | wrist bent | 0.1 | gun or hand sunk in |
| fearsomeundead | 2.3 | wrist bent, off the handle or guard | 0.8 | wrist bent, palm rolled, off the handle or guard |
| crushinator | 2.3 | palm rolled | 2.5 | palm rolled |
| hazmat | 2.3 | gun or hand sunk in | 2.3 | gun or hand sunk in |
| gymfrog | 2.3 | off the handle or guard, wrist bent | 1.4 | off the handle or guard |
| poodle | 2.2 | palm rolled | 2.2 | palm rolled |
| chimp_cowboy | 2.2 | gun or hand sunk in, wrist bent | 0.9 | gun or hand sunk in |
| franklin | 2.1 | gun or hand sunk in, wrist bent, off the handle or guard | 0.7 | gun or hand sunk in, off the handle or guard |
| knight | 2.0 | wrist bent, palm rolled | 0.8 | palm rolled |
| frida | 1.8 | off the handle or guard, wrist bent, palm rolled | 0.9 | off the handle or guard |
| hoopsafro | 1.8 | palm rolled | 1.8 | palm rolled |
| boxerbunny | 1.8 | gun or hand sunk in, off the handle or guard | 1.8 | gun or hand sunk in, off the handle or guard |
| repguard | 1.5 | wrist bent, gun or hand sunk in | 0.0 | nothing |
| vikingm | 1.5 | wrist bent, gun or hand sunk in, off the handle or guard | 0.1 | gun or hand sunk in |
| blobfish | 1.3 | gun or hand sunk in, palm rolled | 1.4 | gun or hand sunk in, palm rolled |
| chimp_ninja | 1.3 | gun or hand sunk in | 1.2 | gun or hand sunk in |
| ricochet | 1.3 | gun or hand sunk in, wrist bent | 0.5 | gun or hand sunk in |
| churchill | 1.3 | gun or hand sunk in, wrist bent | 0.6 | gun or hand sunk in |
| elder | 1.2 | wrist bent, off the handle or guard | 0.3 | off the handle or guard |
| skeleton_civilwar | 1.2 | palm rolled | 1.3 | palm rolled |
| afropi | 1.1 | palm rolled | 1.1 | palm rolled |
| chimpanzee | 1.1 | gun or hand sunk in | 1.1 | gun or hand sunk in |
| crewk9 | 1.1 | wrist bent | 0.0 | nothing |
| paratrooper | 1.1 | palm rolled | 1.3 | palm rolled |
| patton | 1.0 | gun or hand sunk in, palm rolled | 1.0 | gun or hand sunk in, palm rolled |
| tesla | 1.0 | gun or hand sunk in, wrist bent | 0.0 | nothing |
| crewalien | 0.9 | gun or hand sunk in | 0.9 | gun or hand sunk in |
| zuluwarrior | 0.9 | wrist bent | 0.0 | nothing |
| bonejack | 0.9 | off the handle or guard | 0.9 | off the handle or guard |
| tuxedocat | 0.8 | off the handle or guard, gun or hand sunk in | 0.8 | off the handle or guard, gun or hand sunk in |
| emir | 0.8 | wrist bent | 0.0 | nothing |
| astronaut | 0.8 | gun or hand sunk in | 0.8 | gun or hand sunk in |
| sheetghost | 0.8 | gun or hand sunk in, palm rolled | 0.8 | gun or hand sunk in, palm rolled |
| nobunaga | 0.8 | off the handle or guard | 0.8 | off the handle or guard |
| shambler | 0.8 | elbow, wrist bent | 0.8 | elbow, wrist bent |
| harecourier | 0.7 | palm rolled | 0.7 | palm rolled |
| imperialguard | 0.7 | wrist bent, gun or hand sunk in | 0.0 | nothing |
| veterancrew | 0.7 | gun or hand sunk in | 0.7 | gun or hand sunk in |
| acesquirrel | 0.7 | wrist bent | 0.0 | nothing |
| caesar | 0.6 | wrist bent, palm rolled | 0.4 | palm rolled |
| crtrobot | 0.6 | wrist bent | 0.6 | wrist bent |
| lionheart | 0.6 | wrist bent | 0.0 | nothing |
| eagleclan | 0.5 | wrist bent | 0.0 | nothing |
| apexscrapper | 0.5 | off the handle or guard | 0.5 | off the handle or guard |
| vietnamsoldier | 0.5 | wrist bent | 0.0 | nothing |
| emeraldrobot | 0.5 | wrist bent | 0.0 | nothing |
| wallace | 0.5 | wrist bent, off the handle or guard | 0.1 | off the handle or guard |
| paladin | 0.5 | wrist bent | 0.0 | nothing |
| greenarmy | 0.5 | wrist bent | 0.0 | nothing |
| insectoidhunter | 0.5 | wrist bent | 0.0 | nothing |
| greyfang | 0.5 | wrist bent | 0.0 | nothing |
| botboy | 0.5 | gun or hand sunk in, wrist bent | 0.3 | gun or hand sunk in |
| butcher | 0.5 | gun or hand sunk in | 0.3 | gun or hand sunk in |
| mozart | 0.4 | off the handle or guard, elbow | 0.4 | off the handle or guard, elbow |
| t350_tourist | 0.4 | wrist bent | 0.0 | nothing |
| grizzelda | 0.4 | gun or hand sunk in, off the handle or guard | 0.3 | gun or hand sunk in |
| hyena | 0.4 | gun or hand sunk in | 0.4 | gun or hand sunk in |
| rourke | 0.4 | gun or hand sunk in | 0.4 | gun or hand sunk in |
| merc | 0.4 | wrist bent | 0.0 | nothing |
| shaka | 0.4 | wrist bent | 0.0 | nothing |
| dustycolt | 0.4 | wrist bent, off the handle or guard, palm rolled | 0.2 | off the handle or guard, palm rolled |
| galloway | 0.3 | off the handle or guard | 0.3 | off the handle or guard |
| crewphase | 0.3 | wrist bent | 0.0 | nothing |
| chameleon | 0.3 | gun or hand sunk in, wrist bent | 0.0 | nothing |
| crewdemolitions | 0.3 | gun or hand sunk in | 0.4 | gun or hand sunk in |
| skeletonbiker | 0.3 | wrist bent | 0.0 | nothing |
| cheetah | 0.3 | wrist bent | 0.0 | nothing |
| cyberlion | 0.3 | gun or hand sunk in | 0.0 | nothing |
| dale | 0.3 | off the handle or guard, palm rolled | 0.1 | off the handle or guard, palm rolled |
| elf | 0.2 | off the handle or guard, palm rolled | 0.3 | off the handle or guard |
| flamingo | 0.2 | off the handle or guard, wrist bent | 0.2 | off the handle or guard |
| zombiesoldier1 | 0.2 | wrist bent | 0.0 | nothing |
| ravennoir | 0.2 | wrist bent | 0.0 | nothing |
| crewrecon | 0.2 | wrist bent | 0.0 | nothing |
| mummybot | 0.1 | wrist bent | 0.0 | nothing |
| spaceminer | 0.1 | gun or hand sunk in | 0.2 | gun or hand sunk in |
| vikingf | 0.1 | off the handle or guard | 0.1 | off the handle or guard |
| santa | 0.1 | gun or hand sunk in | 0.1 | gun or hand sunk in |
| celestialknight | 0.1 | wrist bent | 0.0 | nothing |
| fennec | 0.0 | palm rolled | 0.0 | palm rolled |
| synthwaveeel | 0.0 | off the handle or guard | 0.0 | off the handle or guard |
| ember | 0.0 | - | 0.1 | gun or hand sunk in |
| basile | 0.0 | off the handle or guard | 0.0 | off the handle or guard |
