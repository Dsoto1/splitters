# Holdout, step (a2): the soldiers, the refill, Mixed

Branch `wip/holdout-a2` 68b2f82b95, on `wip/holdout-a` and `wip/lane-b-next-5-20261231`. No screen offers Soldiers or Mixed. What
players notice today is in Zombies only: the refill, and waves that no longer hang.

## The soldiers' bodies

![The four soldiers](soldiers.jpg)

Crossroads, on the car park beside the brick wall, a place on the floor where a player can stand. Left High, right Low. Rows: 5 m;
15 m; 28 m, enlarged three times; shot down. From the left: trooper (Azure Sentinel), gunner (Badger Agent), sniper (Stealth Op), heavy (Merc).
At 28 m two of them stand behind and on the parked cars: the script put them there.

- Real-war uniforms are left out on purpose. They load before the first wave, and a Zombies match loads none of them (seen in the browser).
- Not looked at: Medium, and a real fight on a graphics card (this machine has none).
- Wave enemies are outside the one-of-each rule: it goes by players' places, and they have none.

![What an older page draws](older-page.jpg)

A page that doesn't know the setting draws the mannequin it has always drawn, gun in hand, no errors. This was today's page with the
setting taken away from it, not a real older build in a real room.

## Waves reached, bots only

Atomic Court, Sandgate, Crossroads, seeds 1 to 3: nine games each. Median wave (all nine), median minutes.

| | 1 bot | 4 bots | 8 bots |
|---|---|---|---|
| Zombies before the refill | 3 (1–3), 1.7 | 9 (4–10), 11.0 | 10 (7–11), 16.6; three still going at 20 min |
| **Zombies with it** | 3 (1–4), 2.0 | 9 (5–12), 10.6 | 10 (7–11), 15.5 |
| Mixed before (refill on) | not played | 3 (2–4), 2.5 | 4 (3–4), 4.9 |
| **Mixed now** | 2 (1–4), 1.7 | 6 (4–8), 6.1 | 6 (5–8), 8.5 |
| Soldiers, none lost, before | 1 (1–2), 0.4 | 2 (1–3), 1.9 | not played |
| **Soldiers now** | 2 (1–3), 1.6 | 3 (2–4), 2.7 | 3 (1–4), 3.0 |

"Mixed before" with 8 bots was played before the lost soldiers were mended; its "before" with 4 bots, after. The Zombies rows were played
before the stuck-zombie rule below; the 4-bot row was played again after it, with the same waves.

- **Mixed**: one in ten is a soldier from wave 2 on (it rose to a third); up at once a twelfth of wave × headcount, 1 to 12 (it was
  always 12). It now ends within waves 4 to 8, but is still a third to a half shorter than Zombies: even one soldier up at a time costs a
  squad about three waves. Fewer than that is hardly Mixed.
- **Soldiers alone**: 3 in wave 1, one at a time, then 5 with 3 up, 7 with 4 up (it was 6 with 6 up, 8 with 7, 10 with 9). The relief is
  whole for one player and gone at a headcount of three, so squads keep their numbers. Eight of nine games now get past wave 1; before, one did.
- Aim, health and roles are untouched. Bots are no measure of how it feels: that is the owner's play.

## Lost and stuck

- HOLDOUT-LOST (the St. Jasper's session's patch) is in as it came, its two tests with mine.
- **A wave could hang for good, in Zombies too.** On Sandgate one zombie stood in a hollow at about (59, -0.4, 26.5), 2.5 m from six bots
  who could not see it; the rule for the lost left anybody within 16 m alone. Now time spent near counts half, so it rises elsewhere after
  60 s. One that somebody can see still stays. How it gets into that place is not looked into (a map or way-finding matter).

## Checks

`holdout`, `horde`, `zombies` and `handoverState` tests pass, as do the types of shared, client, host and server and the browser flows
`zombies` and `horde`. Two tests were changed for the new numbers: `horde` (6 for one player is now 3) and the cut-off rim
test in `zombies` (a side of three, since one player no longer meets a crowd). No whole test run and no prepush.
