# Character limbs: knees, ankles and elbows

Measured (lane A, 2026-11-27; owner's report: in Character Select many characters' knees and ankles bow outward, most
at the ankles, and some elbows bend wrong, Grandpa Chains and Elder Tomo among them). Diagnosis only: no fix here.

## How it is measured

`tools/content/limb-audit.mjs` poses every pickable character as Character Select does (standing, holding the rifle,
the game's own animator and arm IK; client `?mode=grips`, `__grips.limbs()` in `tools/limbProbe.ts`) and scores it
with `tools/content/limbs.mjs` (unit test `tools/content/test/limbs.test.mjs`). All angles in degrees, left / right:

- **knee bow**: in the front view, the knee's angle off the hip-to-ankle line; + bow legs, − knock knees.
- **shin out**: in the front view, the shin's lean off straight down; + the ankle further out than the knee.
- **knee points**: seen from above, the way the bent knee points (0 ahead, + out); – when the leg is nearly straight.
- **foot yaw**: the foot (ankle to ball) off straight ahead, + toes out.
- **sole roll**: the drawn sole's tilt across (its skin's lowest points); + inner edge up, standing on the outer edge.
- **skin bow**: the drawn shin's lean (its skin) minus the bones' shin; + the drawn shin leans further out than its bones.
- **elbow**: round the shoulder-to-hand line, from straight down: 0 down, 90 out, 180 up, − in toward the chest.
  Wrong past 100 (up) or under −10 (in).
- **Legs** score: the worst of |knee bow|, |shin out|, |sole roll|, |skin bow| and |knee points|/3; **Elbows**: degrees past
  the wrong line.

```
pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4860
node tools/content/limb-audit.mjs http://localhost:4860 /tmp/limbs          # the table below, /tmp/limbs/limbs.json
PICTURES=1 node tools/content/limb-audit.mjs http://localhost:4860 /tmp/limbs  # and front/side pictures per look
node tools/content/limb-sheet.mjs /tmp/limbs                                  # the contact sheet of the worst 20
```

## Finding (step 3, confirmed with the switches)

**Legs: the bow is the shared clips' standing pose, the same on every body; not a rest-pose roll.**

- (a) refuted as stated. Every pickable look (176, all whole-body Meshy builds) has its limb joints' rest rotations equal
  to the rig's: `node tools/content/limb-rest.mjs` finds 0.03° at most over all 215 Meshy body files (the only
  differences, 9.6° at `foot_l` and 11.3° at `clavicle_l`, are the 26 modular `_f`/`_m` part files, which no pickable
  look uses). `prepare-meshy-characters.mjs` keeps the rig's joint orientations, so there is no roll to correct.
- The joints' pose is the same on all 176 to within 2-4°: roster medians knee bow 5.7° / 9.9° (L/R, bow legs), left shin
  out 7.8°, right knee pointing 44° out, right toes 30° out. That is the clip's rifle stance, and it reads as bowed knees
  and splayed ankles on any body; wide hips and thin bare shins (Grandpa Chains, Elder Tomo) show it most, robes and
  wide trousers hide it.
- Switch: `LEGS_REST=1` (client `__grips.legsAtRest(true)`, the grip sheet's own switch, run after the clips are
  evaluated; the game's path is untouched) holds the legs at rest. Elder Tomo, Grandpa Chains and Space Marine: knee bow
  5.7/9.9 → 0/0, shin out 7.8/3.2 → 0/0, knee points 13.7/44.5 → 0/0, foot yaw 7.6/30.3 → 0/0, and the drawn legs stand
  straight (picture below). Their skin follows their bones (skin bow at rest: Tomo 1.0/0.2, Grandpa −3.2/−4.5); Space
  Marine's −16/−20 at rest is its own short, padded shin, not the pose.
- What sets the per-look ranks apart is the skin measures (sole roll, skin bow). They are rough: cloth weighted to a
  foot or calf (capes, robes, Sigrun's and Aurelio's hems) throws sole roll far off (Grandpa's 74.5° left sole roll is
  his slipper turned 30° by the clip; 3.5° at rest). Read the table's joint columns as the clip, the skin columns as
  the body, and check a high skin number on the sheet.

**Elbows: the arm IK's pole decides them, and with the default pole every body's elbows point out and down.**

- Left (support) elbow 10-22° from straight down, right (shooting) elbow 47-61° (straight out is 90°): none in or up,
  no spread with body width (narrow and broad bodies alike), so (b) as "wrong for narrow or broad bodies" is not borne
  out in Character Select's pose.
- Switch: the pole moved with the look's tune (`TUNE='{"elbowOut":-0.9,"elbowDown":-0.6}'`) turns the right elbow up and
  in: Tomo 58.9° → −139.4°, Grandpa 59.9° → −138.8°, Space Marine 60.7° → −136.4°; the left (its own fixed pole) stays.
  So the elbow is the pole's, and the default (`ELBOW_POLE_OUT` 0.45 out, `ELBOW_POLE_DOWN` 0.18 down, about 68° from
  down) holds the shooting elbow high and out, nearly level, on every body: if that is what reads as "Tomo's elbows bend
  wrong", it is the constant, not his rig. Not confirmed from the owner's screenshot; no look measured an in or up elbow.
- (A neutral tune, `elbowOut −0.45, elbowDown −0.18`, puts the pole on the shoulder and changes nothing: the solver
  keeps the previous bend.)

Pictures (scratchpad, not in the repo): `before_after.jpg` (rows Tomo, Grandpa, Space Marine; columns: legs as shipped,
legs at rest, elbows default, pole moved) and `limb-sheet.jpg` (the worst 20 and Elder Tomo, front, side, upper front
and support side), in `/tmp/claude-0/-home-user/99559628-4a1b-594f-bb6f-7638c8757e80/scratchpad/legs/`.

For the fix (lane B): the legs' stance in the standing armed clips (or a pass straightening the knees and squaring the
feet when standing still), not a per-rig correction; the elbow pole's out/down ratio if the owner wants it lower.

## After: the fix (lane B, 2026-11-27, `wip/limbs-fix-1127`)

For every character at once; no per-look `tune` was needed (the leftovers in the table are the skin measures' cloth:
capes, robes, spurs and clown shoes, checked on the sheet).

- **Legs, standing still** (`packages/client/src/game/standLegs.ts`, run by CharacterAnimator.pose after the clips): each
  leg re-solved as a two-bone chain while the standing loops (aim_idle, idle) hold the body, by their weight (so it eases
  in as the feet plant and out as a walk, run, crouch, jump or dance takes over; none seated, rolling, dodging or lying,
  nor far off at coarse detail). The hip stays where the clip put it; the ankle keeps the clip's height and place along
  the body but comes in to at most `STANCE_LEAN` 3° out from under the hip (85 % of the way); the knee bends toward the
  toes (`KNEE_OUT` 6° out from ahead); the foot keeps the clip's pitch and roll on the ground and is turned about the
  vertical to `TOE_OUT` 7° out. The clip's knee flex is kept. Unit test `packages/client/test/standLegs.test.ts`.
- **Elbows:** the shooting elbow's pole drops further (`ELBOW_POLE_DOWN` 0.18 → 0.30, its reach out, `ELBOW_POLE_OUT`
  0.45, kept): never in toward the body (the owner's Grandpa Chains note).
- **Support wrist under a handguard** (first and third person, long guns): the forearm rolls about its own line by
  `FOREARM_TWIST_SHARE` 40 % of the hand's twist off rest, the hand turned back by as much (it stays on the gun; in the
  joints' own frames, so mirroring doesn't matter). `shareWristTwist`, unit test `packages/client/test/wristTwist.test.ts`.
- Before/after switch: `__grips.limbFix(false)` (`FIX=0` in limb-audit.mjs) turns all three off; `WRISTS=<guns>` measures
  the wrists (`__grips.wrists()`: each hand's bend and twist on its forearm, the forearm's roll, degrees off rest).

All 176 pickable looks, roster medians (L / R), before → after:

| measure | before | after |
|---|---|---|
| knee bow | 5.7 / 9.9 | 3.1 / 2.2 |
| shin out | 7.8 / 3.2 | 2.6 / 2.6 |
| knee points | 13.7 / 44.3 | 5.5 / 7.2 |
| foot yaw | 7.6 / 30.3 | 7 / 7 |
| sole roll | 2.1 / 1.3 | 2.9 / 2.6 |
| skin bow | -1.9 / -3.2 | -2 / -2.1 |
| elbow (support / shooting) | 16.3 / 57.5 (shooting 47-61) | 16.3 / 46.7 (shooting 38-52) |
| elbows wrong (in or up) | 0 | 0 |
| leg score, median | 14.8 | 8.7 |

Worst five by leg score, before: Sigrun Frostmane 85.7, Grandpa Chains 74.5, Aurelio Dawnmantle 70.8, Patches 56.3, Silas
Coilwhisper 51.5; after: Sigrun Frostmane 89, Dex Calloway 60.5, Patches 56.6, Space Marine 53.2, Silas Coilwhisper 50.5
(all the skin measures: Sigrun's cape, Dex's spurs, Patches' shoes, Space Marine's padded shins, Silas' fringes; their
joints read as the roster's and they stand straight on the sheet). Grandpa Chains 74.5 → 13.1 (his slipper, turned 30°
by the clip, now points ahead), Elder Tomo 14.8 → 4.5.

Support wrist, Grandpa Chains (degrees off rest, the hand on its forearm, bend / twist, and the forearm's roll):

| gun, view | before | after |
|---|---|---|
| Auto Shotgun, first person (arms) | 31 / −129, forearm −39 | 31 / −77, forearm −91 |
| Auto Shotgun, full body | 28 / −132, −47 | 28 / −79, −100 |
| Rifle, first person | 34 / −131, −39 | 34 / −78, −92 |
| SMG, first person | 34 / −130, −39 | 34 / −78, −92 |
| Rifle, third person | 33 / −127, −45 | 33 / −76, −96 |

The bend is the cup's own (the hand palm up, fingers round the handguard's far side) and is unchanged.

## On Character Select (lane A, 2026-11-28; owner's photo of Elder Tomo with the AK)

Measured on Character Select itself, not the grip sheet: `tools/content/select-limbs.mjs` reads the menu scene's own
animator (`__front.scene.anim`) after the pick settles, same measures (limbs.mjs). Main at 23ebae99 (the fix has been on
main since a1be8f35, 2026-11-28 00:39 UTC):

| Character Select | leg score | knee bow L/R | shin out L/R | knee points L/R | foot yaw L/R | sole roll L/R | skin bow L/R | elbow L/R |
|---|---|---|---|---|---|---|---|---|
| Elder Tomo, pass off | 14.8 | 5.7 / 9.9 | 7.8 / 3.2 | 13.7 / 44.5 | 7.6 / 30.3 | −5.9 / 2 | −0.2 / 4 | 16.1 / 57.5 |
| Elder Tomo, main | **4.5** | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | −4.5 / 3.2 | 0 / 4.3 | 16 / 47.4 |
| Grandpa Chains, pass off | 18.4 | 5.7 / 9.9 | 7.8 / 3.2 | 13.7 / 44.3 | 7.6 / 30.3 | −18.4 / 5 | −6.7 / −16.4 | 15.6 / 58.6 |
| Grandpa Chains, main | 19.1 (his slipper's sole roll −19; joints as the roster's) | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | −19.1 / 5.4 | −7.1 / −13.1 | 15.7 / 48.5 |

- The pass runs on Character Select: the lazy chunk loads there (the first animator built starts it), the menu
  preview's animator is the game's (`pose()` after the clips, full detail: the menu has no animation LOD), and the
  standing gate opens (aim_idle's weight 1, so `standWeight` 1). The same on a 960×540 and 1920×1080 window and an
  emulated iPad Pro 11 (tablets on Medium): Tomo 4.5, the grip sheet's number. Tomo's wrapped shins follow their
  bones (skin bow 0 / 4.3, sole roll −4.5 / 3.2): the leg target is right for his rig.
- The owner's photo (right shin bowed with its knee and foot turned, the other foot turned out, the shooting elbow wide)
  is the pose with the pass off, side by side in the pictures. So that screen ran without it: a build from before
  a1be8f35 (the box updates by hand: `build.json` on the site names its commit), or the pass's chunk failing to load
  once, which kept it off for the whole session (`loadLimbPass` kept the rejected load). The latter is fixed:
  a failed load is tried again by the next animator built or a standing pose 3 s later (`limbPassWanted`; unit test
  `packages/client/test/limbPassLoad.test.ts`).
- Elbow: with the fix the shooting elbow is 47° from straight down on Character Select (57.5° without: the "wide"
  one); not changed further (owner: never tucked in, at most a little lower).

Pictures (scratchpad): `elder_tomo_select_before_after.png`, `grandpa_chains_select_before_after.png` (left the pass off,
right main) and `ipad/elder_crop.png` in `/tmp/claude-0/-home-user/99559628-4a1b-594f-bb6f-7638c8757e80/scratchpad/legs2/`.

## Wrung shins (lane A, 2026-12-01; owner's photo of Elder Tomo on a824e421)

The owner's second photo was the pass running, not missing: on Character Select (pictured front and side at
DPR 1, the hero turned to face the camera) Tomo's right leg with the pass looked worse than without it. The joint
measures above only read where the joints are; the wrong part was each joint's turn about its own bone. The standing
clips stand the right knee twisted 42° on its thigh (that is how its knee points 44° out), and the pass moved the
knee and turned the foot back toward ahead without untwisting anything: the ankle then sat twisted 32° the other way
on the shin. Two opposite twists wring a skinned shin (Tomo's wrapped one most): it curves in, the ankle pinches and
the foot looks rolled onto its outer edge.

The pass now ends by taking those twists up the leg (`standLeg`, with `shareWristTwist` as the wrists use it): the
foot's twist on the shin goes into the shin, then the shin's on the thigh into the thigh, against each joint's bind
pose (`Leg.calfRest`/`footRest`, read when the animator is built). No joint moves and the foot keeps its turn; the
shin faces where the foot points and the knee is a plain hinge. Floaters (`locomotion: hover`) are left as they were.
Tests: `packages/client/test/standLegs.test.ts` ("takes the clips knee and ankle twists up the leg"); e2e
`characters` (every standing body in the viewer, and Tomo on Character Select: knee and ankle within 3° of bind).
Pictures (scratchpad `legs/`): `tomo_cmp.png` (Tomo front and side, before and after) and `contact_1.png` to
`contact_3.png` (Tomo and twelve others: Grandpa Chains, Space Marine, Tik Winderly, Bricksby, The Butcher, Goblina,
King Waddleston, Sigrun Frostmane, Patches, Dex Calloway, Sarge Tobias Crane, Teddy; no other change seen).

## Leg joints re-seated (lane A, 2026-12-01; owner: "fix the skeletons from the drive folder")

The newer characters stood worse than The Dapper on Character Select with the same pass, clips and grips: the
difference was the skeleton. The Dapper was re-rigged on a Mixamo skeleton (hip joints 15% of the leg's length apart,
ankles 5.8% of the height above the sole); Meshy's auto-rig puts the hips at the thighs' outer half (25-42%) and the
ankles up the shin and ahead of it (8-12%), so the feet splayed and the soles tipped or rolled. The character build
now re-seats both from the skin (`fixes.seat`, tools/content/legseat.mjs; docs/CHARACTERS.md, "Leg joints
re-seated") and, on those bodies, levels the feet across as well as along. Round (e) (14 characters) was rebuilt
from the owner's Drive downloads. Character Select, measured by this audit (hip joints and ankle joints apart, cm at
1.83 m; sole roll L/R; skin bow L/R, degrees):

| Look | hips | feet | sole roll | skin bow |
|---|---|---|---|---|
| The Dapper (reference, unchanged) | 12.0 | 36.4 | 0.5 / -2.4 | -3.2 / 0.5 |
| Cosmo Peelwright (`core.bananaman`) | 21.3 → 15.5 | 41.5 → 38.2 | -13.2 / -5.1 → 0.4 / -3.4 | -2.7 / -6 → 4.6 / 2 |
| Swisha Sweets (`core.hoopsafro`) | 19.2 → 15.1 | 41.1 → 39.9 | 2.8 / 5.4 → 0.9 / 1.9 | -1.4 / -0.6 → 1.5 / 0.6 |
| Kix Vantharr | 21.3 → 19.9 | 42.3 → 42.7 | 0.2 / -3.5 → 0.1 / -0.7 | -15.1 / -16.6 → -9.9 / -19.7 |
| Winston Churchill | 22.8 → 15.8 | 42.1 → 38.6 | 2.6 / 2.8 → -0.1 / 0.2 | -11.7 / -11.7 → -4.3 / -4.6 |
| George S. Patton | 21.6 → 15.1 | 42.3 → 39.3 | -2.6 / 2.1 → 0.9 / 0.5 | -8.8 / -11 → -6.6 / -10.4 |
| Lucius Gravitas | 24.1 → 23.3 | 41.7 → 42.5 | 2.4 / 5.5 → 0.6 / 0.4 | 0.3 / -8.5 → -3.3 / -11.9 |
| Ricochet | 22.6 → 18.2 | 43.3 → 41.6 | -1.5 / -0.1 → 0.4 / -0.8 | -0.7 / 0.4 → 0.4 / 0.1 |
| Lt. Percival Thornbury | 20.1 → 14.8 | 42.2 → 40.0 | 3.4 / 3.1 → 0.2 / 0 | 0 / -1.4 → -0.2 / -1.6 |
| Nikola Tesla | 16.5 → 16.6 | 40.2 → 41.6 | 1.8 / 4.8 → 1.2 / 0 | -2.7 / -0.8 → -1.8 / -0.2 |
| Rourke | 22.5 → 16.7 | 42.2 → 39.7 | 1.4 / 4.1 → -0.8 / 0 | -3.4 / -7 → 0.1 / -4.5 |

The ankles moved 4-11 cm (down 3-6 cm, and back or forward onto the shin's line: Ricochet's right ankle had been
about 11 cm behind its left). The skin bow on Kix Vantharr's right shin and Lucius Gravitas's right (both under long cloth,
a coat's and a toga's hems weighted to the shin) is a little worse and Churchill's much better; it is a skin matter
(the cloth's weights), not the joints', and is left for the skin fixes. Older characters (George Washington, Elder
Tomo and the rest, 2026-11-25/26 and before) measure the same way (hips 20-30%, ankles about 9%) and get the step
when they are next rebuilt from their downloads.

### The whole roster (lane A, 2026-12-02; owner: "rebuild the rest from the drive")

Every other rigged Meshy character (213: everyone in content/meshy.lock.json built from a rigged download, but for
round (e) above and Vex's own re-rig) was rebuilt from its download in the owner's Drive, so the step now applies to
the whole roster. 203 had joints moved; 10 measure within the limits and come out as they were (The Dapper, Chesta,
Det. Drake Montego, Mujina, Pink Mantis, King Guinz, Baseball Robot (`core.rollerbot`), Chilly Flakes, The Veiled Vanguard, Tutu T-350; The Dapper's file is kept byte
for byte as the reference). None was skipped (every download stands in its bind pose). Over the 193 pickable looks
this audit measures (medians, before → after): hip joints 21.2 → 15.9 cm apart, ankle joints 41.6 → 39.3 cm, the
worse sole's roll 5.2° → 1°, the worse shin's skin bow 4.1° → 3.7°, the legs' score 7.5 → 4.2 (109 better by over
a point, 22 worse). A sample (hip and ankle joints apart, cm at 1.83 m; degrees):

| Look | hips | feet | sole roll L/R | skin bow L/R |
|---|---|---|---|---|
| Dapper Dan (`core.dapper`) | 12.0 → 12.0 | 36.4 → 36.4 | 0.5/-2.4 → 0.5/-2.4 | -3.2/0.5 → -3.2/0.5 |
| George Washington (`core.washington`) | 22.6 → 15.4 | 43.3 → 40.1 | 2.6/0.4 → 0.6/-0.2 | -5.3/-2.5 → -9/-8.9 |
| Elder Tomo (`core.elder`) | 25.1 → 15.1 | 43.9 → 37.8 | -4.5/2.9 → 0.2/0 | 0.7/1.1 → 1.3/0.3 |
| Rocket Nutley (`core.acesquirrel`) | 18.7 → 16.3 | 37.7 → 36.0 | -2.6/-1 → -0.5/2.1 | -11/-15.7 → -11.3/-15.1 |
| Rio Flyguy (`core.flamingo`) | 14.8 → 14.1 | 33.0 → 34.8 | 9.4/11.3 → -0.2/-0.7 | 14.3/15.2 → 12.1/10.6 |
| Chesta (`core.cheetah`) | 16.3 → 16.3 | 40.1 → 40.1 | 11.1/20.5 → 11.1/20.5 | -31.6/-23.5 → -31.6/-23.5 |
| King Guinz (`core.penguinking`) | 15.6 → 15.6 | 23.1 → 23.1 | -2.6/-1.4 → -2.6/-1.4 | /32 → /32 |
| Slugger Boltsworth (`core.baseballbot`) | 22.0 → 22.0 | 43.0 → 44.8 | 2.8/-1 → 3.7/0.8 | -1.2/-1.5 → 1.2/-1.4 |
| Tik Winderly (`core.windupbot`) | 19.5 → 19.6 | 34.1 → 35.9 | 5.2/3.8 → -0.1/-0.8 | 9.5/7.6 → 7.5/3 |
| T-350 (`core.t350`) | 18.2 → 18.3 | 41.0 → 42.3 | -0.6/-1.4 → 2.5/-3 | -1.1/1.4 → -1.2/0.2 |
| Ignatius Slagg (`core.magmajuggernaut`) | 25.6 → 16.1 | 42.3 → 36.8 | -7.2/ → 9.1/ | 0.3/0.6 → -0.5/-0.8 |
| Gorilla G (`core.gorillag`) | 27.9 → 16.7 | 44.7 → 37.0 | 10.7/2.7 → 0.1/1.1 | -3.6/-4.8 → -4.1/-6.6 |
| Mujina (`core.facelessspirit`) | 11.6 → 11.6 | 11.5 → 11.5 | 7/-15.3 → 6.9/-15.3 | -13.9/-11.9 → -13.9/-12 |
| Bandit (`core.bandit`) | 22.7 → 22.7 | 41.3 → 42.3 | 13.4/7.9 → 0.6/-1.1 | 1.8/-6.1 → 1.7/-1 |
| Silas Coilwhisper (`core.snakeshaman`) | 20.7 → 16.4 | 42.0 → 39.3 | -48.5/36.8 → 0.8/0.2 | -7.5/-4 → -5.8/-4.3 |
| Emerald Robot (`core.emeraldrobot`) | 21.0 → 16.8 | 41.8 → 38.9 | 15.7/7.4 → -0.1/0.7 | -1.7/-0.4 → -0.9/-0.5 |
| Goblina (`core.grizzelda`) | 23.4 → 19.7 | 42.1 → 39.6 | 12.4/19.8 → -0.3/1.3 | -4.9/-4.8 → -1.1/-1.2 |
| Sigrun Frostmane (`core.frostvalkyrie`) | 25.6 → 15.7 | 46.8 → 42.3 | 88.7/39.3 → 6/-4.4 | 14.5/19.6 → 17.9/31.2 |
| Cutter McCrae (`core.outlawranger`) | 25.5 → 25.6 | 46.2 → 47.7 | 16.1/19.3 → 0/-81.1 | -7.4/-10.6 → -7.3/-9.9 |
| Botboy (`core.botboy`) | 15.3 → 15.5 | 12.2 → 12.3 | 5.4/4.1 → 15.3/12.5 | -3.5/-7.4 → 2.1/0.2 |
| Inspector Bigotes (`core.inspector`) | 18.5 → 13.4 | 38.8 → 36.5 | 3.2/3.1 → 1.9/-0.5 | -8.1/-10 → -17.4/-17.7 |
| Orange Suit Engineer (`core.orangeengineer`) | 28.0 → 16.8 | 46.4 → 41.0 | 1.6/-1.3 → 1/1 | -4.2/-2.8 → 10.9/12.1 |
| Mr. Gideon Tarr (`core.firstmate`) | 25.3 → 16.0 | 46.1 → 42.1 | 6.1/3.7 → -0.4/-1.1 | -2.7/-2.5 → 5.1/12 |
| Napster (`core.koala`) | 21.4 → 16.9 | 31.2 → 29.5 | -0.4/1.3 → -1.5/0.6 | 27.2/-1.4 → 33.2/28.7 |

Flagged by the numbers and looked at (front and side, before over after): the skin bow got worse on some bodies
whose trouser or boot cloth is weighted to the shin (Inspector Bigotes, Orange Suit Engineer, Mr. Gideon Tarr,
George Washington, Napster), as on Kix and Lucius in round (e); in the pictures their feet stand flat and the shins
read straight, so it is left for the skin fixes. The larger sole rolls after (Cutter McCrae's right -81°, Botboy,
Balam Nightclaw, Madame Zephyrine's left) are the measure catching a spur, a round robot foot or a hem: their
pictures stand as well as or better than before (Botboy's feet flat where they tipped). No body was opted out
(`fixes.seat`). Bodies with one ankle just over 7% moved on that side only (Goblina, Emerald Robot, Silas
Coilwhisper) and stand level; DJ L-Voltage's (`core.synthwaveeel`) left ankle moved 26 cm (its download's left foot joint sat far off
the shin) and measures better.

## Robots skinned rigid (lane B, 2026-12-03; owner's photo of Botboy hovering on Character Select)
Botboy's metal shins bent like rubber, bowed at the knees with the feet angled in. Not the pose: the skin. Meshy's
auto-rig spread each robot plate over its neighbouring bones (Botboy's left leg: 713 vertices held by the shin, foot
and toes at once, 434 by thigh and shin, 205 by the shin alone), so whenever a knee or ankle turned, the plate between
them curved. A blend that hides a fold on cloth or skin reads as rubber on metal. The fix is a build option for
mechanical looks, `fixes.skin.hinge` (docs/CHARACTERS.md, "A look's own skin weights"): each limb vertex rides one
bone, cut at the knee, ankle, toes and elbow; the hip and shoulder still blend. After it: 772 foot, 662 shin, 367
thigh, 78 toes, and only the hip's own blend left. Applied with `legs` and `arms` to Botboy, Slugger Boltsworth, CRT
Robot, Crushinator 4000, Emerald Robot, Field Medic Automaton, Sully, T-350 and Tik Winderly.

His thruster stance (`hoverPose: thrusters`, landed with `wip/hover-toes`) held the legs straight already, but turned
each thigh in 0.05 rad, so seen from the front his wide boots crossed over each other. Now each thigh turns out
0.16 rad (owner, 2026-12-03: "Botboy b good", "his stance should technically be wider"): feet a little wider than the
hips, a clear gap between the boots, soles still flat. `thrusters` is Botboy's pose alone; the other floaters (The
Veiled Vanguard, the faceless spirit, the sheet ghost, Mujina) hang in `dangle`, unchanged (owner: "Vanguard should be
untouched, he good straight legged"; `docs/pictures/botboy-legs-vanguard.jpg`, Vanguard before and after).

Pictures (before over after): `docs/pictures/botboy-legs-select.jpg` (Character Select, four sides),
`docs/pictures/botboy-legs-match.jpg` (in a match: idle, walking and in the air, front, side and three-quarter),
`docs/pictures/robots-hinge.jpg` (the other eight, Character Select and in a match).

## Table, worst first (after the fix)

<!-- limb-table -->
| # | Look | Legs (off median) | worst | Elbows | knee bow L/R | shin out L/R | knee points L/R | foot yaw L/R | sole roll L/R | skin bow L/R | elbow L/R |
|---|---|---|---|---|---|---|---|---|---|---|---|
| | **roster median** (194) | | | | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.1 / 0 | -0.1 / -0.2 | 17 / 46.7 |
| 1 | Cutter McCrae (`core.outlawranger`) | 81.1 | footRoll R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0 / -81.1 | -7.3 / -9.9 | 16.6 / 48.4 |
| 2 | Napster (`core.koala`) | 33.3 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.8 | 5.6 / 7.3 | 7 / 7 | -1.5 / 0.6 | 33.2 / 28.7 | 15.3 / 41.2 |
| 3 | King Guinz (`core.penguinking`) | 32.2 | skinBow R | 0 | 3.3 / 2.6 | 2.2 / 2.3 | 5.4 / 7 | 7 / 7 | -2.6 / -1.4 | – / 32 | 20.2 / 43.7 |
| 4 | Chesta (`core.cheetah`) | 31.5 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 11.1 / 20.5 | -31.6 / -23.5 | 17.4 / 44.1 |
| 5 | Sigrun Frostmane (`core.frostvalkyrie`) | 31.4 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 6 / -4.4 | 17.9 / 31.2 | 17.1 / 49.5 |
| 6 | Lien Vo (`core.vcscout`) | 28.7 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 3 / -0.2 | 28.6 / 26.1 | 17.5 / 48 |
| 7 | Brother Silencio (`core.ansel`) | 24.2 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -1 / -0.9 | -14 / 24 | 17.3 / 47.7 |
| 8 | Aurelio Dawnmantle (`core.sunpriest`) | 22.9 | footRoll R | 0 | 6.4 / -5.7 | -5 / 4.5 | 13.5 / -12.9 | 1.6 / 31 | -2.6 / 22.9 | -6 / -2.2 | 15.9 / 42.5 |
| 9 | Dr. Huego Boss (`core.chameleon`) | 22.2 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0 / 0.2 | -3 / -22.4 | 15.9 / 42 |
| 10 | Master Bodhi (`core.zencapybara`) | 20.9 | skinBow L | 0 | 3.2 / 2.3 | 2.5 / 2.5 | 5.4 / 7.1 | 7 / 7 | -0.4 / 0.2 | 20.8 / -2.2 | 14.3 / 42.9 |
| 11 | Col. Josiah Beaumont (`core.rebelcommander`) | 20.7 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.3 / 1.4 | -18 / -20.9 | 17.2 / 46.7 |
| 12 | Botboy (`core.botboy`) | 19.5 | kneePoint R | 0 | -1.8 / -3.4 | -0.8 / 0.7 | -23.1 / -51.2 | 6 / 27.6 | 15.3 / 12.5 | 2.1 / 0.2 | 18 / 48.9 |
| 13 | Kix Vantharr (`core.insectoidhunter`) | 19.5 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.1 / -0.7 | -9.9 / -19.7 | 16.6 / 47.6 |
| 14 | Maximus Clucksimus (`core.gladiatorrooster`) | 18.2 | skinBow R | 0 | 3.2 / 2.5 | 2.3 / 2.4 | 5.4 / 7 | 7 / 7 | 0.4 / -0.2 | 2.7 / 18 | 17.9 / 45.8 |
| 15 | Bricksby (`core.brickman`) | 18.2 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -4.9 / -4.7 | -18.3 / -5.3 | 17 / 45.5 |
| 16 | Inspector Bigotes (`core.inspector`) | 17.5 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 1.9 / -0.5 | -17.4 / -17.7 | 16.9 / 48.7 |
| 17 | Mujina (`core.facelessspirit`) | 15.3 | footRoll R | 0 | 6.3 / -5.8 | -4.9 / 4.6 | 13.5 / -12.9 | -7.8 / 25.7 | 6.9 / -15.3 | -13.9 / -12 | 15.2 / 48.2 |
| 18 | Rocket Nutley (`core.acesquirrel`) | 14.9 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.5 / 2.1 | -11.3 / -15.1 | 17.5 / 46.8 |
| 19 | Madame Zephyrine (`core.mystic`) | 13.9 | skinBow L | 0 | 3.2 / 2.3 | 2.4 / 2.6 | 5.4 / 7.1 | 7 / 7 | 10.1 / 1.5 | -14 / -4.3 | 16.2 / 48.4 |
| 20 | Puddles McEnrow (`core.boxduck`) | 13.8 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.2 / 1.1 | 13.7 / 13.3 | 17.8 / 41.7 |
| 21 | Chef Basile (`core.basile`) | 13.3 | footRoll R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 4.5 / 13.3 | -4.7 / -4.2 | 17.7 / 46.4 |
| 22 | Capt. Elias Harrowgate (`core.unionofficer`) | 13.2 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 2.3 / -0.4 | -13.3 / -9.8 | 17.6 / 47.3 |
| 23 | Ryo Snapclaw (`core.mantisshrimp`) | 13 | skinBow R | 0 | 3.2 / 2.4 | 2.4 / 2.5 | 5.4 / 7.1 | 7 / 7 | 1.8 / 0.5 | 3.8 / 12.8 | 16.3 / 46.6 |
| 24 | Chilly Flakes (`core.snowman`) | 12.7 | kneePoint R | 0 | 5.5 / 10 | 7.9 / 3 | 13.3 / 45.2 | 7.1 / 30.9 | – / – | – / – | 14.1 / 41 |
| 25 | Jingle Tinsel (`core.elf`) | 12.6 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.8 / -0.1 | 12.5 / 5.6 | 17.8 / 48.8 |
| 26 | Orange Suit Engineer (`core.orangeengineer`) | 12.3 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1 / 1 | 10.9 / 12.1 | 17 / 45 |
| 27 | Baseball Robot (`core.rollerbot`) | 12.3 | kneePoint R | 0 | 5.7 / 9.9 | 7.8 / 3.2 | 13.5 / 44.1 | 7.6 / 30.3 | – / – | – / – | 14.8 / 46.4 |
| 28 | Rio Flyguy (`core.flamingo`) | 12.2 | skinBow L | 0 | 3.1 / 2.1 | 2.9 / 2.8 | 5.6 / 7.2 | 7 / 7 | -0.2 / -0.7 | 12.1 / 10.6 | 17.6 / 49.3 |
| 29 | Mr. Gideon Tarr (`core.firstmate`) | 12.2 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.4 / -1.1 | 5.1 / 12 | 18.3 / 45.3 |
| 30 | Sgt. Mackie (`core.pruitt`) | 11.9 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.3 / 1 | 0.4 / 11.7 | 17.8 / 45.9 |
| 31 | Octo Buddy (`core.octobuddy`) | 11.7 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | -4 / 0.8 | 11.6 / 8.2 | 23.3 / 44.5 |
| 32 | Lucius Gravitas (`core.romanforum`) | 11.7 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.6 / 0.4 | -3.3 / -11.9 | 15.9 / 42.8 |
| 33 | Ulf Ravenshield (`core.vikingm`) | 11.5 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 1 / 0.9 | 9.8 / 11.3 | 17.3 / 48.5 |
| 34 | Balam Nightclaw (`core.aztecjaguar`) | 11.3 | footRoll R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -4.6 / -11.3 | 0.5 / 0.2 | 18.1 / 45.9 |
| 35 | The Veiled Vanguard (`core.vanguard`) | 11.2 | footRoll L | 0 | 6.4 / -5.8 | -4.9 / 4.6 | 13.5 / -13 | -3.1 / 25.6 | 11.3 / 8.7 | -1.1 / 1.5 | 18 / 47.8 |
| 36 | Genghis Khan (`core.khan`) | 11.2 | skinBow L | 0 | 3.1 / 2.3 | 2.5 / 2.6 | 5.5 / 7.1 | 7 / 7 | 1 / 0 | -11.3 / -10.7 | 14.4 / 42.6 |
| 37 | Dusty Ranger (`core.dustycolt`) | 11 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.4 / -1.3 | -10.4 / -11.2 | 17.7 / 45.4 |
| 38 | Badge Burrows (`core.badgeragent`) | 11 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.9 / 0.7 | 10.9 / 9.4 | 18.1 / 47.4 |
| 39 | Axel Gainz (`core.axolotl`) | 10.2 | skinBow L | 0 | 3.2 / 2.3 | 2.5 / 2.6 | 5.4 / 7.1 | 7 / 7 | -0.9 / -2.3 | -10.3 / 1.3 | 15.2 / 53 |
| 40 | George S. Patton (`core.patton`) | 10.2 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.9 / 0.5 | -6.6 / -10.4 | 17 / 45.5 |
| 41 | Ser Castor Brightmoor (`core.celestialknight`) | 10 | footRoll R | 0 | 6.3 / -5.8 | -4.9 / 4.6 | 13.5 / -13 | 3 / 30.8 | 7.5 / 10 | -0.7 / 4.3 | 16.9 / 50.2 |
| 42 | Old Timer (`core.oldtimer`) | 9.8 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0 / 0 | 6.1 / 9.6 | 17.4 / 48.8 |
| 43 | Kato Emberline (`core.kato`) | 9.5 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.1 / -0.4 | -9.1 / -9.7 | 17.8 / 48.1 |
| 44 | Nebka the Unwrapped (`core.ankhmummy`) | 9.2 | skinBow R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 4.2 / 1 | -1.3 / 9 | 14.9 / 46.8 |
| 45 | Barnaby Bruin (`core.barnaby`) | 9 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.9 / 1.3 | -9.1 / -8.6 | 14.7 / 41.5 |
| 46 | Ignatius Slagg (`core.magmajuggernaut`) | 9 | footRoll L | 0 | 3.1 / 2.1 | 2.9 / 2.8 | 5.6 / 7.2 | 7 / 7 | 9.1 / – | -0.5 / -0.8 | 17.2 / 45.7 |
| 47 | George Washington (`core.washington`) | 8.9 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.6 / -0.2 | -9 / -8.9 | 18.3 / 47.4 |
| 48 | Gobbles Plymouth (`core.turkeypilgrim`) | 8.2 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 4.6 / -0.1 | 8 / 8 | 14.3 / 46.5 |
| 49 | Cai (`core.dale`) | 8 | skinBow R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0 / -1.3 | 3.3 / 7.8 | 17.8 / 46.7 |
| 50 | Cleo Groovestone (`core.afropi`) | 8 | skinBow L | 0 | 3.1 / 2.1 | 2.9 / 2.8 | 5.6 / 7.2 | 7 / 7 | 0.2 / -1.4 | -8.1 / -5 | 15.9 / 48.7 |
| 51 | Ghosted (`core.sheetghost`) | 7.9 | kneeBow R | 0 | 6.4 / -5.7 | -5 / 4.5 | 13.5 / -12.9 | -11.3 / 25.6 | – / – | – / – | 16.3 / 48 |
| 52 | Tik Winderly (`core.windupbot`) | 7.6 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | -0.1 / -0.8 | 7.5 / 3 | 17.1 / 44.2 |
| 53 | Orbo Glimmerfin (`core.fishbowlalien`) | 7.6 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.5 / -1.9 | 7.5 / 5.1 | 15.8 / 43 |
| 54 | Ottis Crema (`core.baristaotter`) | 7.5 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.5 / -2.8 | 7.4 / 3 | 15.5 / 43 |
| 55 | Patches (`core.hoboclown`) | 7.4 | skinBow R | 0 | 3.1 / 2 | 3 / 2.8 | 5.7 / 7.3 | 7 / 7 | 3 / 4.7 | -1.1 / -7.6 | 15.7 / 40.7 |
| 56 | The Mechanic (`core.mechanic`) | 7.4 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0 / -0.5 | -5.8 / -7.6 | 18.2 / 46.6 |
| 57 | Sgt. Samir Haddad (`core.repguard`) | 7.4 | skinBow R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.6 / 0.1 | 6.1 / 7.2 | 18.5 / 45.2 |
| 58 | Thornweaver (`core.thornweaver`) | 7 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -5.1 / -1.1 | 6.9 / 5.4 | 15.7 / 47.3 |
| 59 | Benjamin Franklin (`core.franklin`) | 7 | skinBow L | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0 / -0.2 | -7.1 / -4.3 | 18.1 / 48.9 |
| 60 | Det. Drake Montego (`core.detectiveduck`) | 6.9 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 1.6 / 6 | -2.3 / -7.1 | 17.5 / 44.7 |
| 61 | Emir Tariq Falconsword (`core.emir`) | 6.9 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.1 / -0.1 | -7 / -1 | 17.1 / 47.8 |
| 62 | Dredge Marrow (`core.abyssalhunter`) | 6.8 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 2.6 / 0.9 | -5.5 / -7 | 16.4 / 51 |
| 63 | Clangers (`core.cymbalmonkey`) | 6.5 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1.3 / 0.1 | -1.5 / 6.3 | 15.7 / 48.4 |
| 64 | Kringleton (`core.santa`) | 6.5 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.5 / -0.4 | 6.4 / 6.3 | 18.5 / 46.6 |
| 65 | Gorilla G (`core.gorillag`) | 6.4 | skinBow R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.1 / 1.1 | -4.1 / -6.6 | 19.9 / 44 |
| 66 | Cyber Lion (`core.cyberlion`) | 6.3 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -0.3 / 0 | 6.2 / -0.5 | 18.3 / 42.8 |
| 67 | Ollie Hooter (`core.owlsniper`) | 6.3 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 2.4 / 1.2 | -6.4 / 3.1 | 17.1 / 48.5 |
| 68 | Teddy (`core.teddy`) | 6.2 | skinBow R | 0 | 3.1 / 2.3 | 2.5 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.8 / -0.3 | -4.6 / -6.4 | 19.6 / 45.4 |
| 69 | Maestro Redcrest (`core.cardinal`) | 6.2 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -0.4 / -0.5 | 6.1 / -1.8 | 16.3 / 43.8 |
| 70 | Tusk (`core.elephantwarrior`) | 6 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.6 / 0.4 | 5.1 / 5.8 | 20.4 / 43.2 |
| 71 | Coach Hank Shelton (`core.coachtortoise`) | 6 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.4 / -0.2 | 5.9 / 5.1 | 18.6 / 43.5 |
| 72 | Pfc. Danny Okerlund (`core.vietnamsoldier`) | 5.8 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.1 / 0.4 | 5.7 / 2.2 | 17.9 / 46.8 |
| 73 | The Butcher (`core.butcher`) | 5.7 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.2 / -0.8 | -5.8 / -3.2 | 18.2 / 46.8 |
| 74 | Silas Coilwhisper (`core.snakeshaman`) | 5.7 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.8 / 0.2 | -5.8 / -4.3 | 15.9 / 46.2 |
| 75 | Tetl Stonewarden (`core.basaltguardian`) | 5.7 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.1 / 1 | 5.6 / 3.3 | 17.5 / 47.1 |
| 76 | Doc Seraphine Vale (`core.crewmedic`) | 5.5 | skinBow L | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.5 / -0.8 | -5.6 / -5 | 14.6 / 45.6 |
| 77 | Fred (`core.fishyfred`) | 5.4 | skinBow L | 0 | 3.1 / 2.1 | 2.9 / 2.8 | 5.6 / 7.2 | 7 / 7 | 0.1 / 0.5 | 5.3 / 4.2 | 16.1 / 45.1 |
| 78 | Vex Scrapjaw (`core.apexscrapper`) | 5.4 | footRoll L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 5.5 / 3 | 2.4 / 3 | 15.3 / 42.7 |
| 79 | Sarge Tobias Crane (`core.veterancrew`) | 5.3 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.8 / 0 | -3.8 / -5.5 | 16.5 / 42.3 |
| 80 | Buster Haymaker (`core.boxerbunny`) | 5.3 | skinBow R | 0 | 3.2 / 2.4 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 2.2 / -0.2 | -3.8 / -5.5 | 18 / 43.1 |
| 81 | Jolly Springjack (`core.jackinthebox`) | 5.3 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.5 / 0.8 | -1.4 / 5.1 | 15.4 / 47.2 |
| 82 | Kaiser Ironhelm (`core.gothickaiser`) | 5.3 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -1.3 / 1.4 | 4.6 / 5.1 | 17 / 47.5 |
| 83 | Theodore Roosevelt (`core.roosevelt`) | 5.1 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -0.8 / 0.3 | -3.8 / -5.3 | 18 / 47.9 |
| 84 | Themba Ironspear (`core.zuluwarrior`) | 4.9 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -1.6 / 0.9 | 3.1 / 4.7 | 20 / 46.1 |
| 85 | Albert Einstein (`core.einstein`) | 4.9 | skinBow R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | -1 / -0.9 | 4 / 4.7 | 17.5 / 48.4 |
| 86 | Boogie Tuskworth (`core.warthog`) | 4.8 | skinBow L | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.4 / 0.3 | -4.9 / -1.7 | 19.9 / 43 |
| 87 | Rollo Splitworth (`core.hyena`) | 4.7 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -3 / 1.2 | -2.3 / -4.9 | 18.3 / 42.5 |
| 88 | Scary Larry (`core.larry`) | 4.7 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.7 / -0.6 | 4 / 4.5 | 13.3 / 45.7 |
| 89 | Cosmo Peelwright (`core.bananaman`) | 4.7 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.4 / -1.9 | 4.6 / 2 | 17.1 / 49.1 |
| 90 | Space Marine (`core.spacemarine`) | 4.6 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1.7 / 0.1 | -4.7 / 1.1 | 18.3 / 43.2 |
| 91 | Mags Petrov (`core.crewquartermaster`) | 4.6 | footRoll L | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -4.5 / -2.2 | -1.9 / -0.4 | 16.3 / 47.4 |
| 92 | Tag Malone (`core.graffitiraccoon`) | 4.6 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.1 / -0.2 | -4.7 / 2.7 | 19.3 / 43 |
| 93 | Hazel Hexley (`core.witch`) | 4.6 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.1 / 0.2 | 4.5 / 3.5 | 14 / 48.9 |
| 94 | Julius Caesar (`core.caesar`) | 4.4 | footRoll R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1.4 / -4.4 | 2.8 / -0.2 | 17.9 / 49.9 |
| 95 | Winston Churchill (`core.churchill`) | 4.4 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.1 / 0.2 | -4.3 / -4.6 | 17.7 / 48.5 |
| 96 | Sully (`core.rustyhustler`) | 4.4 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.1 / 0.5 | 3.9 / 4.2 | 14.8 / 44.2 |
| 97 | Rourke (`core.rourke`) | 4.3 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.8 / 0 | 0.1 / -4.5 | 16.9 / 47.1 |
| 98 | Hopsworth Eggleton (`core.easterbunny`) | 4.3 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1.3 / -0.5 | 2.5 / 4.1 | 14 / 47.7 |
| 99 | Cpl. Tinwhistle (`core.toysoldier`) | 4.1 | skinBow L | 0 | 3.1 / 2.3 | 2.5 / 2.5 | 5.5 / 7.1 | 7 / 7 | 0.5 / -0.4 | -4.2 / -1.5 | 15.6 / 44.4 |
| 100 | Quartzanox (`core.crystalalien`) | 4.1 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -2.9 / -0.8 | -4.2 / -3.5 | 16.4 / 48.1 |
| 101 | Freaky Frida (`core.frida`) | 3.9 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.2 / -1 | 3.8 / 0 | 14.3 / 47.4 |
| 102 | Biker Gang Girl (`core.bikergirl`) | 3.9 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.2 / 0.2 | 2 / 3.7 | 15.6 / 47 |
| 103 | Rowdy Gnashes (`core.tasmaniandevil`) | 3.9 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | -0.2 / -0.1 | 3.8 / 2.9 | 22.6 / 44.3 |
| 104 | Bronzer (`core.bronzer`) | 3.8 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.4 / 0.4 | 3.7 / -2.5 | 15.6 / 45.7 |
| 105 | Ser Godric Vale (`core.templar`) | 3.8 | skinBow L | 0 | 3.2 / 2.4 | 2.4 / 2.4 | 5.4 / 7.1 | 7 / 7 | -0.2 / 1.2 | 3.7 / 0.5 | 18.1 / 48 |
| 106 | Grandpa Chains (`core.grandpachains`) | 3.7 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1.2 / 1 | -0.3 / -3.9 | 16.3 / 49.4 |
| 107 | Hazmat Joe (`core.hazmat`) | 3.7 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.1 / 1.3 | 3.3 / 3.5 | 16.5 / 48.5 |
| 108 | DJ L-Voltage (`core.synthwaveeel`) | 3.7 | skinBow L | 0 | 3.1 / 2.1 | 3 / 2.8 | 5.6 / 7.2 | 7 / 7 | -2 / -0.6 | -3.8 / 1.2 | 21.5 / 39.8 |
| 109 | Boglurker (`core.boglurker`) | 3.6 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | – / – | 0.6 / 3.4 | 16.9 / 44.2 |
| 110 | Field Medic Automaton (`core.medicautomaton`) | 3.6 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0 / 0 | 2.4 / 3.4 | 16.8 / 44.5 |
| 111 | Slugger Boltsworth (`core.baseballbot`) | 3.6 | footRoll L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 3.7 / 0.8 | 1.2 / -1.4 | 19.5 / 47.8 |
| 112 | Toshiro Greyfang (`core.greyfang`) | 3.5 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.9 / 0.7 | 3.4 / -0.5 | 16.4 / 41.7 |
| 113 | Abraham Lincoln (`core.abe`) | 3.5 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.8 / 0.2 | 3.4 / 0 | 17.9 / 47.9 |
| 114 | Dusty Orebeck (`core.spaceminer`) | 3.5 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -1.9 / -0.6 | -0.9 / -3.7 | 16 / 48 |
| 115 | Flt. Lt. Ember (`core.ember`) | 3.4 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.8 / -0.3 | -2.7 / -3.6 | 16.8 / 47 |
| 116 | Pharaoh Mummy Warrior (`core.pharaoh`) | 3.3 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.3 / -2.5 | -3.4 / -2.5 | 16.2 / 45.7 |
| 117 | Imperial Guard (`core.imperialguard`) | 3.3 | skinBow L | 0 | 3.1 / 2.3 | 2.5 / 2.5 | 5.5 / 7.1 | 7 / 7 | 0.2 / 0 | 3.2 / -1.5 | 18.4 / 49.7 |
| 118 | Vesper Quill (`core.crewalchemist`) | 3.3 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1.9 / -1 | -1.9 / -3.5 | 14.3 / 49 |
| 119 | Punkin (`core.punkin`) | 3.2 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.3 / 1 | 3.1 / 1.7 | 16.1 / 48.7 |
| 120 | Scarlet Brinewell (`core.femalepirate`) | 3.2 | footRoll L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -3.1 / 2.1 | 0.6 / -2.3 | 15.4 / 46.8 |
| 121 | Grimspire (`core.gargoyle`) | 3.2 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | -0.7 / -0.5 | 3.1 / -0.6 | 19.1 / 47.8 |
| 122 | Dapper Dan (`core.dapper`) | 3.1 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.5 / -2.4 | -3.2 / 0.5 | 15.4 / 45.3 |
| 123 | Anoobys (`core.anubis`) | 3.1 | footRoll L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 3.2 / 0.5 | -2.3 / -2 | 17.7 / 45.2 |
| 124 | T-350 (`core.t350`) | 3 | footRoll R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 2.5 / -3 | -1.2 / 0.2 | 16.3 / 47.6 |
| 125 | Spacewalker (`core.astronaut`) | 3 | skinBow L | 0 | 3.1 / 2.1 | 2.9 / 2.8 | 5.6 / 7.2 | 7 / 7 | 0.9 / 0 | 2.9 / 2.5 | 17.4 / 46.4 |
| 126 | Clio Everwhen (`core.timetraveler`) | 2.9 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 2.2 / 0.9 | -1.1 / -3.1 | 15.3 / 46.9 |
| 127 | Sterling Purrcival (`core.tuxedocat`) | 2.9 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.7 | 5.5 / 7.2 | 7 / 7 | 1.2 / 0.2 | 2.8 / 1.4 | 17.5 / 45.2 |
| 128 | Pvt. Hank Dowling (`core.usgrunt`) | 2.9 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.1 / -0.8 | 2.2 / 2.7 | 17.5 / 48 |
| 129 | Astrid Stormbrand (`core.vikingf`) | 2.9 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.7 / 1.3 | -3 / -3.1 | 16.5 / 47.4 |
| 130 | Cap'n Ezra Blackwake (`core.piratecaptain`) | 2.9 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.2 / -0.1 | 2.8 / 1 | 16.6 / 44.9 |
| 131 | Cool Hands Rex (`core.trex`) | 2.8 | skinBow R | 0 | 3.3 / 2.6 | 2.3 / 2.3 | 5.4 / 7 | 7 / 7 | -0.2 / -0.2 | 2 / -3 | 15.8 / 46.5 |
| 132 | Chompers McFinn (`core.wackyshark`) | 2.8 | skinBow R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | -1.2 / -0.9 | -1.7 / -3 | 22.4 / 43.9 |
| 133 | Rufus Baboom (`core.baboon`) | 2.8 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -0.1 / -1.5 | 2.7 / 1 | 17.1 / 42.5 |
| 134 | Blix Orrin (`core.crewalien`) | 2.8 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0 / -0.2 | -1.7 / 2.6 | 15.8 / 47.5 |
| 135 | Lancer Mei (`core.mei`) | 2.6 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.3 / -0.9 | -2.7 / -1.9 | 16.1 / 48.6 |
| 136 | Fuse Hollister (`core.crewdemolitions`) | 2.6 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.2 / -0.3 | 2.5 / 0.2 | 17.4 / 46.6 |
| 137 | Gears Okafor (`core.crewmechanic`) | 2.6 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | -1.3 / 0.1 | -2.7 / -2.3 | 16.9 / 40.7 |
| 138 | Decimus Stonejaw (`core.gladiator`) | 2.6 | footRoll L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -2.5 / 1.4 | -0.9 / 1.1 | 17.5 / 45.7 |
| 139 | Astor Moonvale (`core.ts2wizard`) | 2.5 | skinBow R | 0 | 3.1 / 2.3 | 2.5 / 2.5 | 5.5 / 7.1 | 7 / 7 | 1.2 / 0.5 | 0.9 / -2.7 | 16 / 45.1 |
| 140 | Gefr. Otto Brandt (`core.germanpara`) | 2.5 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.4 / 0.5 | -1.5 / -2.7 | 17.1 / 46.5 |
| 141 | Kesi Tallgrass (`core.lionsuit`) | 2.4 | footRoll R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.2 / -2.4 | -0.4 / 0 | 16.1 / 46 |
| 142 | Pvt. Plastic (`core.greenarmy`) | 2.4 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.7 / 0.2 | -1.5 / -2.6 | 18.6 / 46.9 |
| 143 | Polly (`core.ragdoll`) | 2.4 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 1.6 / -0.4 | -1.9 / 2.2 | 16.7 / 49 |
| 144 | Ziggy Bananas (`core.chimp`) | 2.4 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.1 / -0.2 | -2.5 / -0.2 | 17.9 / 48.9 |
| 145 | Ser Aurelian Dawnshield (`core.paladin`) | 2.4 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.6 / -0.9 | 2.3 / -1.5 | 17.2 / 48 |
| 146 | Rocco Tickwell (`core.crewk9`) | 2.3 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.2 / -0.3 | 2.2 / 0.9 | 17.5 / 47.5 |
| 147 | Ser Aldous Lionmane (`core.lionheart`) | 2.3 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.4 / -0.2 | 1.1 / 2.1 | 18.2 / 47.3 |
| 148 | Rad Rootley (`core.radishman`) | 2.2 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -0.1 / -1 | 0.7 / 2 | 12.1 / 49 |
| 149 | Nova Kade (`core.crewcyborg`) | 2.2 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.2 / -0.8 | 0.4 / -2.4 | 14.8 / 48.1 |
| 150 | Wren Halloway (`core.crewrecon`) | 2.2 | skinBow L | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.4 / 0.4 | -2.3 / -2.4 | 16.7 / 47.4 |
| 151 | CRT Robot (`core.crtrobot`) | 2.1 | footRoll L | 0 | 3.1 / 2.2 | 2.7 / 2.6 | 5.5 / 7.2 | 7 / 7 | -2 / 0 | 0.7 / 1.5 | 12.2 / 38.5 |
| 152 | Seetah J. Chloth (`core.seetah`) | 2.1 | footRoll L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | -2 / -0.5 | -0.2 / -0.1 | 15.7 / 46.4 |
| 153 | Valeria Sandstorm (`core.gladiatrix`) | 2.1 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -1.1 / 1.6 | -0.2 / -2.3 | 16.5 / 47.8 |
| 154 | Kenji (`core.resolvesoldier`) | 2 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0 / -0.5 | -2.1 / 0.5 | 16.3 / 45.7 |
| 155 | Dex Calloway (`core.crewgunslinger`) | 2 | footRoll R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | -1.2 / 2 | -1.5 / 0.7 | 17.9 / 48.7 |
| 156 | Lyra Vantis (`core.crewchronomage`) | 2 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -0.6 / -0.5 | -2.1 / -1.1 | 15.4 / 46.4 |
| 157 | Pip Quickfoot (`core.harecourier`) | 2 | footRoll R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 1.2 / 2 | -1.1 / -0.8 | 13.9 / 44.9 |
| 158 | Count Bonesworth (`core.bonesworth`) | 1.9 | footRoll L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 2 / 0.8 | 0.6 / 0 | 16.9 / 49.3 |
| 159 | Shiba (`core.shiba`) | 1.9 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.5 / -0.7 | 0.6 / 1.7 | 15.8 / 47.5 |
| 160 | Swisha Sweets (`core.hoopsafro`) | 1.9 | footRoll R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.9 / 1.9 | 1.5 / 0.6 | 17.7 / 48.7 |
| 161 | Bandit (`core.bandit`) | 1.8 | skinBow L | 0 | 3.2 / 2.3 | 2.5 / 2.5 | 5.4 / 7.1 | 7 / 7 | 0.6 / -1.1 | 1.7 / -1 | 16.5 / 44.1 |
| 162 | Zorp Gleebix (`core.abnormalalien`) | 1.8 | skinBow L | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.2 / -0.4 | 1.7 / -0.8 | 16.7 / 49 |
| 163 | Cousin Spangle (`core.unclesam`) | 1.8 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.6 / -0.6 | -1.9 / -0.2 | 16.8 / 47.6 |
| 164 | Chad Ribbington (`core.gymfrog`) | 1.7 | skinBow L | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | -0.2 / -1.4 | 1.6 / 0.6 | 20.6 / 45.3 |
| 165 | Shaka Mpande (`core.shaka`) | 1.7 | footRoll R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -1.4 / -1.7 | -1.7 / -1.5 | 18.6 / 44.5 |
| 166 | Ace Featherstone (`core.eagleace`) | 1.7 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.8 / -0.1 | -1.8 / -1.3 | 17.9 / 43.4 |
| 167 | Nikola Tesla (`core.tesla`) | 1.7 | skinBow L | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 1.2 / 0 | -1.8 / -0.2 | 16.6 / 49.2 |
| 168 | Pink Mantis (`core.pinkalien`) | 1.6 | footRoll R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.4 / -1.6 | -0.2 / 0.2 | 17 / 48.5 |
| 169 | Juno Hartwell (`core.crewpilot`) | 1.6 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -1.1 / -0.7 | 0.1 / -1.8 | 13.8 / 48.6 |
| 170 | The Pale Stranger (`core.stranger`) | 1.6 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.2 / 0.9 | -0.1 / -1.8 | 17.4 / 48.1 |
| 171 | D-Newts (`core.warlord`) | 1.5 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.1 / 0.3 | 0.4 / 1.3 | 17.9 / 45.5 |
| 172 | Ryker Voss (`core.merc`) | 1.5 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.2 / 0.1 | 1 / -1.7 | 17.2 / 45.1 |
| 173 | Elder Tomo (`core.elder`) | 1.4 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.2 / 0 | 1.3 / 0.3 | 17.4 / 48.7 |
| 174 | Talon Skycrest (`core.eagleclan`) | 1.4 | footRoll R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.9 / 1.4 | 0.1 / 0.2 | 18.3 / 49.7 |
| 175 | Corvin Blackquill (`core.ravennoir`) | 1.4 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.6 / 0.5 | 0.7 / 1.2 | 17.2 / 48.9 |
| 176 | Lt. Percival Thornbury (`core.royalengineer`) | 1.4 | skinBow R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | 0.2 / 0 | -0.2 / -1.6 | 16.5 / 48.8 |
| 177 | Iron Knight (`core.knight`) | 1.3 | footRoll R | 0 | 3.1 / 2.3 | 2.6 / 2.6 | 5.5 / 7.1 | 7 / 7 | -0.6 / 1.3 | -0.8 / -0.7 | 17.7 / 48.8 |
| 178 | Goblina (`core.grizzelda`) | 1.3 | footRoll R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.3 / 1.3 | -1.1 / -1.2 | 14 / 43.9 |
| 179 | Dog Tag Doyle (`core.undeadsoldier`) | 1.3 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.1 / 0.2 | 0.1 / -1.5 | 15.1 / 45.9 |
| 180 | Starfarer (`core.darkastronaut`) | 1.2 | skinBow R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.3 / 0.2 | 0.1 / -1.4 | 16 / 43.4 |
| 181 | Flicker (`core.crewphase`) | 1.1 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.1 / -0.6 | -1 / -1.3 | 15.7 / 49.7 |
| 182 | El Gato Mysterio (`core.whitetiger`) | 1.1 | footRoll R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.3 / 1.1 | 0.5 / 0.6 | 17.8 / 45.2 |
| 183 | Crushinator 4000 (`core.crushinator`) | 1.1 | skinBow R | 0 | 3.1 / 2.1 | 2.8 / 2.7 | 5.6 / 7.2 | 7 / 7 | 0.1 / 0 | 0.8 / 0.9 | 17.5 / 45.5 |
| 184 | Gorgle (`core.gorgle`) | 1 | skinBow L | 0 | 3.1 / 2.1 | 2.9 / 2.8 | 5.6 / 7.2 | 7 / 7 | 0.7 / 0.4 | 0.9 / -0.9 | 18 / 48.7 |
| 185 | Deuce Droopwell (`core.blobfish`) | 1 | skinBow L | 0 | 3.2 / 2.4 | 2.6 / 2.7 | 5.5 / 7.1 | 7 / 7 | -0.2 / 0.2 | -1.1 / 0.2 | 16.2 / 42.1 |
| 186 | Fenn (`core.fennec`) | 0.9 | footRoll R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.1 / 0.9 | -0.2 / -0.9 | 18.3 / 44.3 |
| 187 | Sgt. Mickey Callahan (`core.paratrooper`) | 0.9 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.1 / 0.6 | -0.1 / -1.1 | 15.8 / 45 |
| 188 | Ricochet (`core.ricochet`) | 0.8 | footRoll R | 0 | 3.1 / 2.2 | 2.8 / 2.7 | 5.5 / 7.2 | 7 / 7 | 0.4 / -0.8 | 0.4 / 0.1 | 17.2 / 45.7 |
| 189 | Emerald Robot (`core.emeraldrobot`) | 0.8 | skinBow L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.1 / 0.7 | -0.9 / -0.5 | 19.1 / 48.8 |
| 190 | Mummy Bot (`core.mummybot`) | 0.7 | skinBow L | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | 0.2 / 0.2 | -0.8 / -0.1 | 17 / 47.8 |
| 191 | Stealth Operative (`core.stealthop`) | 0.7 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.1 / -0.1 | 0.5 / -0.9 | 15.9 / 48 |
| 192 | Azure Sentinel (`core.azuresentinel`) | 0.6 | skinBow R | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.3 / -0.2 | 0.3 / 0.4 | 16.2 / 44.6 |
| 193 | The Visitor (`core.visitor`) | 0.5 | skinBow R | 0 | 3.1 / 2.2 | 2.6 / 2.6 | 5.5 / 7.2 | 7 / 7 | -0.2 / -0.1 | -0.4 / 0.3 | 15.1 / 47 |
| 194 | Croakley (`core.croakley`) | 0.4 | footRoll L | 0 | 3.1 / 2.2 | 2.7 / 2.7 | 5.5 / 7.2 | 7 / 7 | -0.3 / -0.1 | -0.2 / -0.3 | 18.1 / 44.1 |
<!-- /limb-table -->
