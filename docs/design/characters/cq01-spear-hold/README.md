# CQ01-SPEAR-HOLD: the spear's left hand in third person, all 195 playable characters

A study (`proto/cq01-spear-hold`, from main 9b636f39a; never merges). Script: `packages/client/test/spearHold.proto.test.ts`, the game's own bodies
and animator without a browser. It gives lane A's numbers on Balam exactly (10.9 cm off the shaft, elbow 174.9°). Every body at player height.

- **today:** `SPEAR_GUARD_3P` ahead 0.3, down 0.72, out 0.05, tip 0.2, inward 0.32.
- **A, the guard's numbers only:** ahead 0.2, down 0.6, out 0.05, tip 0.35, inward 0.45.
- **B, reach-in** (off by default, `__spearReach`): ahead 0.2, down 0.6, tip 0.3, inward 0.4, and the spear brought in by what the left arm falls short, 25 cm at most.

## The game's own two steps for the left hand (lane B's lead's idea, 22 December)
A long gun brings the left shoulder forward (`reachShoulder`), then slides the hand back until the arm reaches; the spear does neither. Added in
`characterAnimator.ts` behind `__spearSlide` (off; lane A's file, this branch only): 1 as a long gun does it, 2 no further back than the
shaft's nearest point. **D** is 2 with ahead 0.28, down 0.68, tip 0.35, inward 0.45: nearly today's right hand (1.3 cm moved), the shaft raised and turned a little.

| at rest, 195 bodies | today | A | C (step 1) | A and C | C (step 2) | A and C (step 2) | **D** |
|---|---|---|---|---|---|---|---|
| gap, median / worst, cm | 10.9 / 29.1 | 3.5 / 17.5 | 2.9 / 22.2 | 3.6 / 13.7 | 2.4 / 17.7 | 3.4 / 8.7 | **2.6 / 9.9** |
| over 5 cm | 181 | 22 | 60 | 18 | 38 | 8 | **13** |
| over 5 cm looking up | 195 | 114 | 178 | 95 | 174 | 55 | **76** |
| shaft through the body / newly | 21 / 0 | 34 / 18 | 21 / 0 | 34 / 18 | 21 / 0 | 34 / 18 | **17 / 1** |
| hands apart, median / least, cm | 40 / 31 | 41 / 31 | 28 / 1 | 40 / 16 | 32 / 13 | 41 / 27 | least **27** |
| hands under 25 cm apart | 0 | 0 | 81 | 20 | 29 | 0 | **0** |
| slid the whole way and still short | | | 92 | 41 | 0 | 0 | not taken |
| right elbow, median | 134° | 105° | 134° | 105° | 134° | 105° | **129°** |

D's worst: Snowman 9.9, Brickman 9.8, Ignatius Slagg 8.5, Axel Gainz 8.1, Gorilla G 7.5. Newly crossed: Ansel. Walking 24 over 5 cm (today 160). In a strike the
point goes out to 140 cm against today's 148, from 102 at rest against 123. Every body: [all-195-reach.md](all-195-reach.md).

## The first table: the guard's numbers, and the reach-in (B, dropped)

| | today | A | B |
|---|---|---|---|
| gap at rest, median / worst, cm | 10.9 / 29.1 | 3.5 / 17.5 | 3.1 / 9.0 |
| bodies over 5 cm: at rest / walking / looking up 40° | 181 / 161 / 195 | 22 / 27 / 114 | 25 / 8 / 145 |
| left arm straight at rest | 195 | 104 | 156 |
| right elbow, median | 133° | 105° | 102° |
| right hand from its hip joint, median, cm | 22.2 | 25.0 | 25.0 |
| shaft cut by the drawn body at rest (over 1 cm) | 21 | 34 | 40 |

A closed hand on a handguard reads about 3 cm. Full figures for every moment: [all-195.txt](all-195.txt).

**Worst ten at rest, cm.** Today: axolotl 29.1, magmajuggernaut 27.6, gorillag 27.3, fishyfred 24.4, elephantwarrior 24, wackyshark 24, spacemarine 23.6, coachtortoise 22.7, penguinking 21.8, warthog 20.9. A: magmajuggernaut 17.5, axolotl 16.9, gorillag 14.5, fishyfred 13.6, wackyshark 13, elephantwarrior 10.8, spacemarine 10.4, penguinking 9.5, warthog 9, gymfrog 8.5. B: windupbot 9, magmajuggernaut 8.5, teddy 8.2, gorillag 8, coachtortoise 7.9, turkeypilgrim 7.8, brickman 7.5, santa 6.8, mechanic 6.8, spacemarine 6.7.

**Newly cut by the shaft.** A: coachtortoise, warthog, mechanic, badgeragent, orangeengineer, patton, astronaut, bandit, usgrunt, grandpachains, trex, crewgunslinger, ansel, undeadsoldier, abnormalalien, crewpilot, shiba, witch. B: axolotl, spacemarine, coachtortoise, penguinking, warthog, mechanic, gargoyle, octobuddy, santa, badgeragent, orangeengineer, patton, astronaut, bandit, germanpara, usgrunt, trex, crewgunslinger, undeadsoldier, abnormalalien, crewpilot, shiba, witch. (Every skin triangle not on an arm counts, so coats, tails and
belts do too; only the pictures tell which of these show.)

**The strike, the point and the shield** (ten bodies, three to four of each size; the point's distance ahead of the shoulders, means, cm):

| | today | A | B |
|---|---|---|---|
| point ahead at rest (least of the ten) | 123 (121) | 104 (102) | 109 (101) |
| strike, 6 frames in | 148 | 139 | 139 |
| strike, 9 frames in | 146 | 145 | 144 |
| the whole strike's furthest | 148 | 145 | 144 |
| back at rest | by frame 60 | by frame 60 | by frame 60 |

- The strike plays the same clip at the same speed; it starts from a rest place 14 to 19 cm further back, so its first 6 frames are 9 cm behind.
  Damage, range and timing are the match's own and don't read the pose.
- The point stays a metre ahead of the body on the small and the large ones.
- **With a shield** (`SPEAR_SHIELD_FIST_3P`): unchanged within 0.1 on every figure. The free hand's gap through a strike is as today (the swing lets go of the hold).
- **From the code, not measured:** the throw lets go of the hold as a strike does (`HANDS_OFF`); first person doesn't come through this guard.

**Still to do:** pictures (both places, the worst ten, the bodies newly cut), first person among them.

## Every body at rest: gap cm · left / right elbow · cm of shaft inside the body
| | today | A | B |
|---|---|---|---|
| axolotl | 29.1 · 175° / 175° · 0 | 16.9 · 175° / 134° · 0 | 2.8 · 175° / 102° · 9.9 |
| magmajuggernaut | 27.6 · 174° / 175° · 0 | 17.5 · 174° / 140° · 0 | 8.5 · 174° / 102° · 0 |
| gorillag | 27.3 · 175° / 175° · 0 | 14.5 · 175° / 123° · 0 | 8 · 175° / 96° · 0 |
| fishyfred | 24.4 · 175° / 128° · 0 | 13.6 · 175° / 101° · 0 | 3.6 · 175° / 84° · 0 |
| elephantwarrior | 24 · 175° / 175° · 0 | 10.8 · 175° / 127° · 0 | 6.2 · 175° / 104° · 0 |
| wackyshark | 24 · 175° / 175° · 0 | 13 · 175° / 143° · 0 | 6.6 · 175° / 110° · 0 |
| spacemarine | 23.6 · 175° / 175° · 0 | 10.4 · 175° / 129° · 0 | 6.7 · 175° / 108° · 16.8 |
| coachtortoise | 22.7 · 175° / 175° · 0 | 7.6 · 175° / 137° · 5.1 | 7.9 · 175° / 121° · 34.1 |
| penguinking | 21.8 · 175° / 155° · 0 | 9.5 · 175° / 117° · 0 | 5.5 · 175° / 97° · 37.7 |
| warthog | 20.9 · 175° / 175° · 0 | 9 · 175° / 133° · 12.8 | 5.8 · 175° / 110° · 16.4 |
| windupbot | 20.4 · 175° / 175° · 0 | 6.5 · 175° / 122° · 0 | 9 · 175° / 118° · 0 |
| tasmaniandevil | 20.1 · 175° / 175° · 0 | 6.2 · 175° / 127° · 0 | 6.4 · 175° / 107° · 0 |
| mechanic | 19.9 · 175° / 158° · 0 | 6.4 · 175° / 119° · 12.2 | 6.8 · 175° / 108° · 10.6 |
| gargoyle | 19.7 · 175° / 175° · 0 | 6.2 · 175° / 139° · 0 | 6.2 · 175° / 123° · 1.2 |
| gymfrog | 19.5 · 175° / 175° · 0 | 8.5 · 175° / 128° · 0 | 5.9 · 175° / 107° · 0 |
| octobuddy | 19.4 · 175° / 145° · 0 | 5.7 · 175° / 113° · 0 | 2.7 · 175° / 87° · 28.9 |
| hoboclown | 19 · 175° / 148° · 4.9 | 4.6 · 175° / 114° · 0 | 3.8 · 175° / 101° · 26.9 |
| repguard | 18.6 · 175° / 146° · 0 | 4.5 · 175° / 113° · 0 | 4.7 · 175° / 103° · 0 |
| eagleace | 17.9 · 175° / 134° · 0 | 3.5 · 175° / 106° · 0 | 2.3 · 175° / 94° · 0 |
| shaka | 17.8 · 175° / 159° · 0 | 5.7 · 175° / 118° · 0 | 5.8 · 175° / 108° · 0 |
| dustycolt | 17.3 · 175° / 175° · 4.6 | 2.6 · 175° / 126° · 3.6 | 5.1 · 175° / 121° · 3.3 |
| boxerbunny | 17.3 · 175° / 143° · 0 | 4.6 · 175° / 109° · 0 | 6.1 · 175° / 104° · 0 |
| santa | 17.2 · 175° / 175° · 0 | 4.5 · 175° / 132° · 0.8 | 6.8 · 175° / 126° · 3.1 |
| templar | 16.7 · 175° / 132° · 0 | 3.3 · 175° / 104° · 0 | 4 · 175° / 96° · 0 |
| zuluwarrior | 16.6 · 175° / 144° · 0 | 4.1 · 175° / 112° · 0 | 3.6 · 175° / 99° · 0 |
| cardinal | 16.2 · 175° / 134° · 0 | 3.1 · 175° / 106° · 0 | 3.9 · 175° / 98° · 0 |
| teddy | 16.1 · 175° / 175° · 0 | 5 · 175° / 175° · 0 | 8.2 · 175° / 175° · 0 |
| boxduck | 16.1 · 175° / 110° · 0 | 2.4 · 175° / 86° · 0 | 1 · 175° / 73° · 0 |
| graffitiraccoon | 15.6 · 175° / 147° · 0 | 2.8 · 175° / 113° · 0 | 4.6 · 175° / 108° · 0 |
| fishbowlalien | 15.5 · 175° / 175° · 0 | 3.2 · 175° / 125° · 0 | 5.3 · 175° / 120° · 0 |
| tuxedocat | 15.4 · 175° / 158° · 0 | 2.7 · 175° / 117° · 0 | 4.9 · 175° / 115° · 0 |
| pruitt | 15.2 · 175° / 143° · 14.5 | 1.9 · 175° / 110° · 33.1 | 4.7 · 175° / 108° · 26.2 |
| firstmate | 15.1 · 175° / 158° · 0 | 2.1 · 175° / 120° · 0 | 3.5 · 175° / 112° · 0 |
| knight | 14.7 · 175° / 138° · 0 | 1.9 · 175° / 108° · 0 | 3.5 · 175° / 106° · 0 |
| boglurker | 14.7 · 175° / 140° · 0 | 1.1 · 175° / 107° · 0 | 4.2 · 175° / 106° · 0 |
| medicautomaton | 14.7 · 175° / 166° · 0 | 2.5 · 175° / 120° · 0 | 4.4 · 175° / 118° · 0 |
| whitetiger | 14.7 · 175° / 109° · 0 | 2.9 · 175° / 85° · 0 | 2.1 · 175° / 74° · 0 |
| badgeragent | 14.6 · 175° / 137° · 0 | 2.1 · 175° / 108° · 14.3 | 3.1 · 175° / 102° · 17.6 |
| cyberlion | 14.4 · 175° / 134° · 0 | 2.4 · 175° / 105° · 0 | 3.9 · 175° / 100° · 0 |
| crewk9 | 14.3 · 175° / 132° · 0 | 0.9 · 175° / 103° · 0 | 3.8 · 175° / 102° · 0 |
| jackinthebox | 14.3 · 175° / 175° · 0 | 3.6 · 175° / 137° · 0 | 5.4 · 175° / 134° · 0 |
| anubis | 14.1 · 175° / 128° · 0 | 1 · 175° / 101° · 0 | 2.3 · 175° / 95° · 0 |
| rourke | 13.9 · 175° / 145° · 7.2 | 2.4 · 175° / 112° · 17.9 | 3.5 · 175° / 110° · 15.3 |
| orangeengineer | 13.8 · 175° / 141° · 0 | 1.9 · 175° / 111° · 19.1 | 3.2 · 175° / 108° · 19.6 |
| baseballbot | 13.8 · 175° / 133° · 0 | 2.9 · 175° / 106° · 0 | 5.3 · 175° / 104° · 0 |
| ragdoll | 13.7 · 175° / 154° · 0 | 5.2 · 175° / 116° · 0 | 5.5 · 175° / 114° · 0 |
| emeraldrobot | 13.7 · 175° / 143° · 0 | 3.6 · 175° / 111° · 0 | 4.2 · 175° / 109° · 0 |
| patton | 13.7 · 175° / 136° · 0 | 0.9 · 175° / 107° · 8.4 | 2.7 · 175° / 105° · 8 |
| lionheart | 13.6 · 175° / 139° · 0 | 1.6 · 175° / 108° · 0 | 3.6 · 175° / 106° · 0 |
| crewmechanic | 13.5 · 175° / 130° · 0 | 1.4 · 175° / 103° · 0 | 1.4 · 175° / 93° · 0 |
| roosevelt | 13.5 · 175° / 142° · 0 | 0.9 · 175° / 111° · 0 | 2.7 · 175° / 109° · 0 |
| fennec | 13.5 · 175° / 143° · 0 | 1.5 · 175° / 111° · 0 | 3.5 · 175° / 109° · 0 |
| butcher | 13.5 · 175° / 138° · 0 | 0.1 · 175° / 109° · 0 | 2.2 · 175° / 105° · 0 |
| chimp | 13.5 · 175° / 175° · 0 | 3.1 · 175° / 131° · 0 | 4.4 · 175° / 128° · 0 |
| chameleon | 13.3 · 175° / 156° · 0 | 2.4 · 175° / 118° · 0 | 2.9 · 175° / 114° · 0 |
| brickman | 13.2 · 175° / 175° · 0 | 7.2 · 175° / 138° · 0 | 7.5 · 175° / 134° · 0 |
| synthwaveeel | 13.1 · 175° / 146° · 0 | 0.9 · 175° / 115° · 0 | 2.2 · 175° / 112° · 0 |
| stranger | 13.1 · 175° / 152° · 0 | 2.4 · 175° / 118° · 0 | 2.7 · 175° / 115° · 0 |
| franklin | 13 · 175° / 139° · 43.3 | 4.5 · 175° / 109° · 57.1 | 3.9 · 175° / 107° · 52.7 |
| merc | 13 · 175° / 148° · 0 | 0.8 · 175° / 114° · 0 | 2.5 · 175° / 110° · 0 |
| gladiatorrooster | 12.9 · 175° / 120° · 0 | 0.7 · 175° / 96° · 0 | 1 · 175° / 94° · 0 |
| zencapybara | 12.8 · 175° / 154° · 49.1 | 1.4 · 159° / 118° · 57.2 | 2.6 · 175° / 116° · 53.1 |
| baboon | 12.8 · 175° / 130° · 0 | 1.7 · 175° / 102° · 0 | 1.4 · 175° / 100° · 0 |
| detectiveduck | 12.8 · 175° / 147° · 0 | 1.3 · 175° / 116° · 0 | 1.9 · 175° / 113° · 0 |
| inspector | 12.7 · 175° / 163° · 0 | 3.1 · 175° / 120° · 0 | 2.6 · 175° / 118° · 0 |
| veterancrew | 12.7 · 175° / 134° · 0 | 2.8 · 175° / 104° · 0 | 3.2 · 175° / 102° · 0 |
| greyfang | 12.5 · 175° / 124° · 0 | 1.4 · 175° / 98° · 0 | 1.4 · 175° / 92° · 0 |
| kato | 12.5 · 175° / 152° · 0 | 1.2 · 175° / 116° · 0 | 2.2 · 175° / 114° · 0 |
| azuresentinel | 12.3 · 175° / 134° · 0 | 3.1 · 175° / 106° · 0 | 3.4 · 175° / 104° · 0 |
| astronaut | 12.3 · 175° / 146° · 0 | 2.6 · 175° / 114° · 9.3 | 2.6 · 175° / 111° · 9.1 |
| ricochet | 12.2 · 175° / 134° · 0 | 2.4 · 175° / 105° · 0 | 3 · 175° / 104° · 0 |
| imperialguard | 12.2 · 175° / 133° · 0 | 3.4 · 175° / 105° · 0 | 2.5 · 175° / 103° · 0 |
| bandit | 12.2 · 175° / 139° · 0 | 3.6 · 175° / 108° · 13.6 | 3.3 · 175° / 106° · 10.5 |
| blobfish | 12.1 · 175° / 125° · 0 | 0.2 · 175° / 99° · 0 | 1.8 · 175° / 94° · 0 |
| elf | 12 · 175° / 144° · 0 | 2.5 · 175° / 112° · 0 | 2.4 · 175° / 110° · 0 |
| bananaman | 11.9 · 175° / 147° · 0 | 4.7 · 175° / 113° · 0 | 3.8 · 175° / 111° · 0 |
| greenarmy | 11.8 · 175° / 115° · 0 | 2.1 · 175° / 93° · 0 | 1.8 · 175° / 91° · 0 |
| hoopsafro | 11.7 · 175° / 152° · 0 | 2.9 · 175° / 116° · 0 | 2 · 175° / 114° · 0 |
| basile | 11.7 · 175° / 146° · 0 | 2 · 175° / 113° · 0 | 2.4 · 175° / 111° · 0 |
| baristaotter | 11.5 · 175° / 136° · 0 | 2.5 · 175° / 108° · 0 | 1.8 · 175° / 106° · 0 |
| crushinator | 11.5 · 175° / 138° · 0 | 1.6 · 175° / 109° · 0 | 0.4 · 175° / 104° · 0 |
| cheetah | 11.5 · 175° / 125° · 0 | 1.7 · 175° / 100° · 0 | 1.3 · 175° / 98° · 0 |
| croakley | 11.5 · 175° / 135° · 0 | 1.3 · 175° / 107° · 0 | 1 · 175° / 103° · 0 |
| germanpara | 11.4 · 175° / 140° · 0 | 2.5 · 175° / 109° · 0 | 2.2 · 175° / 107° · 11.1 |
| hyena | 11.4 · 175° / 118° · 0 | 2.3 · 175° / 94° · 0 | 2.5 · 175° / 92° · 0 |
| ember | 11.3 · 175° / 122° · 0 | 3.6 · 157° / 97° · 0 | 2.7 · 175° / 95° · 0 |
| barnaby | 11.3 · 175° / 120° · 0 | 2.4 · 175° / 95° · 0 | 0.5 · 175° / 94° · 0 |
| romanforum | 11.3 · 175° / 140° · 71 | 3.2 · 175° / 109° · 76.2 | 1.1 · 175° / 107° · 74.7 |
| mummybot | 11.2 · 175° / 126° · 0 | 3.8 · 175° / 99° · 0 | 2.4 · 175° / 97° · 0 |
| unionofficer | 11.2 · 175° / 138° · 0 | 4.4 · 165° / 109° · 0 | 2.3 · 175° / 106° · 0 |
| usgrunt | 11.2 · 175° / 138° · 0 | 3.5 · 173° / 108° · 16.6 | 1.8 · 175° / 106° · 17.8 |
| crewdemolitions | 11.2 · 175° / 122° · 0 | 2.6 · 175° / 97° · 0 | 0.6 · 175° / 96° · 0 |
| ravennoir | 11.2 · 175° / 136° · 0 | 3 · 175° / 107° · 0 | 1.9 · 175° / 105° · 0 |
| oldtimer | 11 · 175° / 148° · 0 | 3.4 · 175° / 115° · 0 | 1.3 · 175° / 112° · 0 |
| vietnamsoldier | 11 · 175° / 122° · 0 | 3.1 · 175° / 98° · 0 | 0.8 · 175° / 96° · 0 |
| cymbalmonkey | 11 · 175° / 156° · 0 | 4.2 · 158° / 116° · 0 | 3.3 · 175° / 114° · 0 |
| grandpachains | 10.9 · 175° / 147° · 0 | 3.8 · 175° / 113° · 1.8 | 1.7 · 175° / 111° · 0 |
| aztecjaguar | 10.9 · 175° / 141° · 0 | 2.5 · 175° / 110° · 0 | 2.5 · 175° / 108° · 0 |
| warlord | 10.9 · 175° / 140° · 0 | 1.5 · 175° / 109° · 0 | 1.5 · 175° / 108° · 0 |
| trex | 10.8 · 175° / 134° · 0 | 2.9 · 140° / 105° · 23.8 | 2.9 · 160° / 103° · 17.4 |
| vanguard | 10.6 · 175° / 141° · 0 | 3.2 · 175° / 110° · 0 | 1.7 · 175° / 108° · 0 |
| paladin | 10.6 · 175° / 129° · 0 | 3.2 · 175° / 102° · 0 | 1.2 · 175° / 100° · 0 |
| sheetghost | 10.6 · 175° / 133° · 0 | 5 · 148° / 104° · 0 | 4.7 · 175° / 103° · 0 |
| sunpriest | 10.6 · 175° / 116° · 12.3 | 1.4 · 175° / 91° · 0 | 0.9 · 175° / 85° · 1.5 |
| dale | 10.5 · 175° / 124° · 0 | 3.4 · 156° / 100° · 0 | 2.6 · 175° / 98° · 0 |
| rebelcommander | 10.5 · 175° / 138° · 0 | 3.7 · 175° / 108° · 0 | 1.9 · 175° / 106° · 0 |
| pharaoh | 10.4 · 175° / 121° · 0 | 2.6 · 165° / 96° · 0 | 0.3 · 175° / 94° · 0 |
| vcscout | 10.4 · 175° / 136° · 41.1 | 4.7 · 175° / 108° · 32.3 | 2.3 · 175° / 106° · 29.2 |
| basaltguardian | 10.4 · 175° / 125° · 0 | 3.7 · 175° / 100° · 0 | 2 · 175° / 97° · 0 |
| hazmat | 10.3 · 175° / 148° · 0 | 3.9 · 164° / 114° · 0 | 2 · 175° / 112° · 0 |
| gothickaiser | 10.3 · 175° / 128° · 0 | 3.2 · 157° / 101° · 0 | 1.7 · 175° / 100° · 0 |
| churchill | 10 · 175° / 114° · 47.1 | 4.7 · 149° / 92° · 23.6 | 4.3 · 175° / 90° · 23.9 |
| flamingo | 10 · 175° / 132° · 0 | 2.9 · 175° / 106° · 0 | 0.8 · 175° / 104° · 0 |
| washington | 9.9 · 175° / 128° · 0 | 3.8 · 166° / 102° · 0 | 2.3 · 175° / 100° · 0 |
| vikingm | 9.9 · 175° / 131° · 0 | 4.9 · 158° / 103° · 0 | 3.4 · 175° / 101° · 0 |
| resolvesoldier | 9.8 · 175° / 132° · 0 | 3.6 · 154° / 104° · 0 | 2.4 · 175° / 102° · 0 |
| darkastronaut | 9.8 · 175° / 132° · 0 | 4.6 · 165° / 104° · 0 | 3 · 175° / 102° · 0 |
| royalengineer | 9.7 · 175° / 152° · 0 | 4.4 · 162° / 116° · 0 | 2.5 · 175° / 114° · 0 |
| elder | 9.7 · 175° / 118° · 0 | 2.3 · 148° / 94° · 0 | 1.5 · 175° / 92° · 0 |
| crewgunslinger | 9.7 · 175° / 122° · 0 | 2.7 · 148° / 97° · 7.9 | 1.9 · 175° / 95° · 7.2 |
| abe | 9.6 · 175° / 124° · 0 | 3.4 · 147° / 98° · 0 | 2.9 · 175° / 97° · 0 |
| hoodieguy | 9.6 · 175° / 147° · 0 | 3.7 · 155° / 114° · 0 | 2.3 · 175° / 112° · 0 |
| apexscrapper | 9.6 · 175° / 123° · 0 | 2.7 · 157° / 98° · 0 | 0.9 · 175° / 96° · 0 |
| unclesam | 9.6 · 175° / 131° · 0 | 3.5 · 143° / 104° · 0 | 3.3 · 175° / 102° · 0 |
| acesquirrel | 9.5 · 175° / 147° · 0 | 4.3 · 164° / 112° · 0 | 2.6 · 175° / 110° · 0 |
| koala | 9.5 · 175° / 124° · 0 | 2.1 · 175° / 99° · 0 | 0.5 · 175° / 94° · 0 |
| insectoidhunter | 9.4 · 175° / 129° · 0 | 4 · 150° / 103° · 0 | 2.9 · 175° / 101° · 0 |
| crystalalien | 9.4 · 175° / 131° · 0 | 3.6 · 150° / 104° · 0 | 2.6 · 175° / 102° · 0 |
| botboy | 9.3 · 175° / 136° · 0 | 5.1 · 169° / 106° · 0 | 2.5 · 175° / 104° · 0 |
| bonesworth | 9.3 · 175° / 146° · 0 | 3.6 · 150° / 114° · 0 | 2.7 · 175° / 112° · 0 |
| piratecaptain | 9.2 · 175° / 122° · 0 | 1.7 · 143° / 96° · 0 | 1.7 · 175° / 95° · 0 |
| crewrecon | 9.2 · 175° / 127° · 0 | 4.1 · 151° / 100° · 0 | 3.1 · 175° / 99° · 0 |
| grizzelda | 9.2 · 175° / 134° · 13.7 | 3.8 · 156° / 103° · 25.9 | 2.3 · 175° / 102° · 24.8 |
| gladiator | 9.1 · 175° / 113° · 0 | 3.4 · 142° / 90° · 0 | 3.2 · 175° / 88° · 0 |
| snakeshaman | 9 · 175° / 128° · 0 | 4.6 · 152° / 101° · 0 | 3.5 · 175° / 100° · 0.7 |
| dapper | 9 · 175° / 138° · 0 | 3.4 · 150° / 108° · 0 | 2.3 · 175° / 106° · 0 |
| harecourier | 9 · 175° / 133° · 0 | 4.1 · 145° / 103° · 0 | 3.7 · 175° / 102° · 0 |
| frostvalkyrie | 9 · 175° / 119° · 4.5 | 2.3 · 136° / 94° · 5.2 | 2.2 · 155° / 93° · 5.7 |
| owlsniper | 8.9 · 175° / 125° · 0 | 3.7 · 157° / 100° · 0 | 2.2 · 175° / 98° · 0 |
| bronzer | 8.9 · 175° / 127° · 0 | 3.9 · 152° / 101° · 0 | 2.8 · 175° / 99° · 0 |
| paratrooper | 8.8 · 175° / 128° · 0 | 4.3 · 158° / 101° · 0 | 2.8 · 175° / 100° · 0 |
| mantisshrimp | 8.8 · 175° / 112° · 0 | 3.7 · 153° / 90° · 0 | 2.4 · 175° / 88° · 0 |
| crewalien | 8.7 · 175° / 133° · 0 | 3 · 148° / 105° · 0 | 2.4 · 175° / 103° · 0 |
| ansel | 8.7 · 175° / 117° · 0 | 3.5 · 156° / 94° · 1.1 | 1.8 · 175° / 92° · 0.8 |
| rustyhustler | 8.5 · 175° / 128° · 0 | 3.6 · 150° / 102° · 0 | 2.4 · 175° / 100° · 0 |
| ts2wizard | 8.4 · 175° / 133° · 0 | 3.6 · 150° / 106° · 0 | 2.5 · 175° / 103° · 0 |
| emir | 8.1 · 175° / 120° · 0 | 3.5 · 144° / 95° · 0 | 3.1 · 175° / 94° · 0 |
| punkin | 8 · 175° / 134° · 0 | 4.1 · 144° / 104° · 0 | 3.9 · 175° / 102° · 0 |
| seetah | 7.9 · 175° / 123° · 0 | 4.6 · 130° / 98° · 0 | 4.5 · 146° / 96° · 0 |
| gladiatrix | 7.9 · 175° / 127° · 0 | 4.3 · 144° / 100° · 0 | 4.1 · 175° / 99° · 0 |
| femalepirate | 7.9 · 175° / 146° · 0 | 4.1 · 150° / 112° · 0 | 3.2 · 175° / 110° · 0 |
| toysoldier | 7.8 · 175° / 123° · 0 | 4.2 · 151° / 97° · 0 | 3.1 · 175° / 95° · 0 |
| einstein | 7.8 · 175° / 125° · 31.8 | 3.7 · 137° / 100° · 45.8 | 3.9 · 160° / 98° · 42 |
| easterbunny | 7.6 · 175° / 148° · 0 | 4.4 · 145° / 114° · 0 | 4.1 · 175° / 112° · 0 |
| eagleclan | 7.5 · 175° / 131° · 0 | 3.1 · 140° / 104° · 0 | 3.1 · 170° / 102° · 0 |
| tesla | 7.5 · 175° / 128° · 0 | 3.5 · 133° / 101° · 0 | 3.5 · 150° / 100° · 0 |
| crewmedic | 7.4 · 175° / 128° · 35.8 | 3.2 · 133° / 101° · 29.1 | 3 · 151° / 99° · 29.5 |
| facelessspirit | 7.4 · 175° / 134° · 0 | 4 · 139° / 107° · 0 | 4 · 166° / 105° · 0 |
| radishman | 7.4 · 175° / 139° · 0 | 4 · 144° / 110° · 0 | 3.9 · 173° / 108° · 0 |
| outlawranger | 7.4 · 175° / 134° · 2.6 | 3.6 · 139° / 106° · 0 | 3.5 · 162° / 104° · 0 |
| snowman | 7.4 · 175° / 110° · 0 | 6.7 · 175° / 88° · 0 | 5.4 · 175° / 86° · 0 |
| gorgle | 7.3 · 175° / 127° · 0 | 3.6 · 150° / 100° · 0 | 2.6 · 175° / 99° · 0 |
| lionsuit | 7.1 · 175° / 135° · 2.7 | 3.9 · 150° / 107° · 1.9 | 2.9 · 175° / 105° · 0 |
| stealthop | 7 · 175° / 130° · 7.2 | 4.3 · 140° / 102° · 0 | 4.3 · 165° / 100° · 0 |
| mystic | 7 · 175° / 126° · 0 | 3.6 · 127° / 100° · 0 | 3.6 · 143° / 98° · 0 |
| thornweaver | 7 · 175° / 133° · 0 | 3.8 · 137° / 106° · 0 | 3.8 · 158° / 104° · 0 |
| bikergirl | 6.9 · 175° / 121° · 0 | 3.4 · 128° / 95° · 0 | 3.3 · 143° / 94° · 0 |
| spaceminer | 6.9 · 175° / 126° · 0 | 4.4 · 138° / 99° · 0 | 4.4 · 159° / 98° · 0 |
| crtrobot | 6.8 · 175° / 114° · 0 | 3.6 · 151° / 91° · 0 | 2.7 · 175° / 88° · 0 |
| pinkalien | 6.8 · 175° / 130° · 0 | 3.9 · 144° / 103° · 0 | 3.6 · 175° / 101° · 0 |
| crewalchemist | 6.6 · 175° / 130° · 18.8 | 3.3 · 125° / 102° · 17.1 | 3.2 · 138° / 101° · 16.7 |
| afropi | 6.5 · 175° / 131° · 0 | 4 · 136° / 103° · 0 | 4.1 · 156° / 102° · 0 |
| celestialknight | 6.3 · 175° / 137° · 0 | 3.9 · 136° / 107° · 0 | 3.9 · 156° / 105° · 0 |
| undeadsoldier | 6.2 · 175° / 117° · 0 | 3.4 · 125° / 94° · 38.4 | 3.4 · 141° / 92° · 34 |
| khan | 6.1 · 175° / 118° · 15.3 | 3.3 · 122° / 94° · 0 | 3.2 · 136° / 92° · 0 |
| visitor | 6 · 175° / 126° · 0 | 3.5 · 134° / 100° · 0 | 3.3 · 155° / 99° · 0 |
| crewchronomage | 6 · 175° / 117° · 0 | 3.6 · 122° / 93° · 0 | 3.5 · 134° / 92° · 0 |
| mei | 6 · 175° / 119° · 0 | 3.8 · 130° / 95° · 0 | 3.7 · 146° / 93° · 0 |
| caesar | 5.7 · 175° / 134° · 0 | 3.8 · 131° / 106° · 0 | 3.8 · 147° / 104° · 0 |
| timetraveler | 5.7 · 175° / 120° · 6.8 | 3.4 · 128° / 94° · 5.5 | 3.3 · 145° / 93° · 5.2 |
| vikingf | 5.4 · 175° / 115° · 0 | 3.7 · 130° / 91° · 0 | 3.6 · 146° / 90° · 0 |
| abnormalalien | 5 · 175° / 125° · 0 | 3.6 · 127° / 99° · 22 | 3.6 · 142° / 97° · 22.6 |
| turkeypilgrim | 5 · 175° / 99° · 0 | 7.8 · 134° / 77° · 0 | 7.8 · 154° / 75° · 0 |
| ankhmummy | 4.8 · 175° / 110° · 0 | 3.7 · 123° / 88° · 0 | 3.5 · 138° / 86° · 0 |
| crewpilot | 4.7 · 175° / 137° · 0 | 3.7 · 121° / 110° · 13.1 | 3.7 · 134° / 107° · 13.1 |
| crewphase | 4.5 · 175° / 126° · 0 | 3.6 · 118° / 100° · 0 | 3.4 · 129° / 98° · 0 |
| shiba | 4.2 · 175° / 106° · 0 | 3.5 · 115° / 83° · 30.8 | 3.3 · 127° / 82° · 29.9 |
| larry | 4.1 · 175° / 120° · 0 | 4.3 · 119° / 94° · 0 | 4.2 · 131° / 92° · 0 |
| witch | 3.9 · 175° / 134° · 0 | 4 · 125° / 105° · 22.3 | 4 · 139° / 103° · 21.6 |
| t350 | 3.6 · 175° / 110° · 0 | 3.6 · 118° / 87° · 0 | 3.4 · 130° / 86° · 0 |
| frida | 3.6 · 175° / 108° · 0 | 4 · 119° / 85° · 0 | 3.8 · 131° / 84° · 0 |
| crewcyborg | 3.3 · 175° / 132° · 8.8 | 3.1 · 114° / 105° · 12.3 | 3 · 124° / 103° · 11.7 |
| rollerbot | 3.3 · 175° / 112° · 0 | 2.6 · 109° / 88° · 0 | 2.4 · 119° / 87° · 0 |
| crewquartermaster | 1.3 · 175° / 109° · 0 | 3.5 · 106° / 86° · 0 | 3.4 · 115° / 85° · 0 |
| abyssalhunter | 1.1 · 175° / 103° · 0 | 4.9 · 105° / 81° · 0 | 4.7 · 114° / 80° · 0 |

## Does the left hand jump along the shaft?
Frame by frame at 60 frames a second (the drawn hand along the shaft; `JUMP=1` in the proto test), twelve bodies, today / C with the stop / D:

| | largest move in a frame, cm | largest range, cm | the slide turning round within 6 frames |
|---|---|---|---|
| standing, or the aim turning | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| walking | 0.4 / 1.0 / 1.0 | 1.2 / 7.9 / 2.6 | 0 / 10 / 1 |
| running | 1.0 / 3.5 / 1.9 | 1.9 / 13.8 / 3.1 | 0 / 10 / 0 |
| looking up and down, 2 s | 2.3 / 3.5 / 2.7 | 4.6 / 19.9 / 11.7 | 0 / 5 / 4 |
| walking and looking | 1.2 / 3.1 / 1.7 | 4.5 / 14.9 / 7.3 | 0 / 7 / 1 |

C's hand travels along the shaft with every step on some bodies; D's stays near today's. The slide goes in whole centimetres, so a slow slide shows as
1 cm ticks: solving for the exact distance instead would remove those, not the travel.

## The rule for a free shaft
The slide stops at the shaft's nearest point to the shoulder. Past it the hand gets no nearer, only closer to the other hand. That is the game's rule for a
free shaft, not a tuning number; a long gun's own slide is untouched.

## Pictures: today, C with the stop, D
`tools/proto/spear-hold-shots.mjs` on the grip page. [At rest, front left and side at 4 m](sheet-1-rest.jpg); [walking at 10 m (enlarged), a strike 0.13 s
in, looking up 40°](sheet-2-walk-strike-up.jpg); [the rest of D's worst ten at rest](sheet-3-worst-rest.jpg). The feet and view are the game's rig; the light is the page's.

**D is worse than today at rest on four bodies:** Snowman 7.4 to 9.9 cm, Abyssal Hunter 1.1 to 5.1, Crew Quartermaster 1.3 to 3.5, Turkey Pilgrim 5.0 to 6.1
(half a centimetre or more; 13 walking, 8 running, 6 crouched, none looking up). Snowman's and Brickman's left arm isn't stretched in D (158° and 156°), so reach is not
what keeps their hands off; the cause isn't known.

## For the owner: one sheet, before and D
[owner-sheet.jpg](owner-sheet.jpg): Balam Nightclaw, Shaka Mpande, Axel Gainz at rest, close on the left hand. [gpt-three-bodies.jpg](gpt-three-bodies.jpg): Balam, Snowman and
Brickman, today and D. Pictures only, nothing built.

**14 bodies are worse with D by half a centimetre or more in at least one pose, and keep today's:** Snowman (Chilly Flakes), Abyssal Hunter (Dredge Marrow), Crew
Quartermaster (Mags Petrov) and Turkey Pilgrim (Gobbles Plymouth) at rest too; T-350, Freaky Frida, Rad Rootley, Flicker, Lyra Vantis, Hazel Hexley, Shiba, Scary Larry, Nova Kade and
Genghis Khan only walking, running or crouched. The other 181 take D. Brickman (Bricksby) is better with D in every pose (13.2 to 9.8 at rest) but still visibly off the shaft.

**Not 1 cm everywhere:** of the 181 that change, 10 are still more than 5 cm off at rest (today 177): Brickman 9.8, Ignatius Slagg 8.5, Axel Gainz 8.1, Gorilla G 7.5, then six between 5.1 and 6.7
(ragdoll, zuluwarrior, crewmechanic, baseballbot, coachtortoise, elephantwarrior).

**Why Brickman stays off: his hand, not his arm.** With D the arm is bent (156°) and the slide isn't short, so it reaches. But his hand is a thick block measured as unable to close (curl 0), and the
game rests a palm further from the shaft the thicker the hand is: 6.6 cm for him, 3.2 cm for Balam. So about two thirds of his 9.8 cm is that rule; the rest (about 3 cm) isn't traced. Snowman's mitten is
the same kind (7.6 cm by the rule). No guard numbers can close that; only a hand rule for thick, stiff hands could, and none is proposed here.
