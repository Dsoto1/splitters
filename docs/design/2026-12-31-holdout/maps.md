# Soldiers, Mixed and Turned, map by map

Measured on 2027-01-01 on the round's branch `wip/lane-b-next-7-20261231` at 0d394a7660, headless, bots only, no map edited.
80 maps: every map that offers the wave mode, without the test, practice and lab maps.

**Short:** 66 of the 80 showed nothing that stops these modes. Seven aren't fit for any of them, and the same seven have
the same trouble with today's Zombies. Three freeze or hitch in Turned only, from one cause in the code that is not the
maps' fault. Four lose many enemies in Turned.

## Not fit yet

| Map | Why | Today's Zombies |
|---|---|---|
| m4_outpost, dead_reel, blackout | The map's own enemy groups stand there from the first tick, before any wave. One person in Turned is down within 15 seconds in all nine matches. | the same groups |
| primeval_park | The map's own creatures, from the first tick (17 enemies up at once in Soldiers' second wave, 7 elsewhere); 5 to 12 % of the enemies stand still or get lost. | the same |
| underdrain | 12 to 24 % of the enemies get lost or stand still; the slowest ticks of all maps (1 in 100 takes 12 to 15 ms in Turned). | 14 of 48 lost or still |
| erosion | In Soldiers and Mixed 55 to 70 % of the enemies die with nobody credited; Turned with twelve bots is over within 20 seconds. | 148 of 191 |
| m3_vault | Too small: no match of Soldiers, Mixed or Turned lasted two minutes. | over after 0.7 min |

**Turned only, until the code is cured:** frost_basin, sunstone_crag, eagle_spires (next section).

**Turned, enemies lost:** express_lobby 13 and 18 %, glasswork_office 6 and 13 %, reactor 5 and 4 %, and
sky_islands 2 and 8 % with 12 and 22 % falling. A lost one is taken off after 30 s and rises elsewhere, so nobody is stuck in a
match; there are only fewer in the fight.

**Playable, but many enemies die with nobody credited (falls mostly):** canyon up to 25 %, sandsweep 7 to 11 %, shingle_point
up to 19 %, fernwood_moon up to 21 % (Mixed and Turned). Today's Zombies do so there too.

## Turned freezes the match where somebody's room is shut

With twelve bots, frost_basin stops for 0.68 to 0.84 s in single ticks, on both seeds; sunstone_crag for 0.12 to 0.21 s,
eagle_spires for 0.07 to 0.13 s. The cause is the rule that no zombie rises in a room the living hold shut
(`Match.shutInWith`, asked by `risePlace` in `sim/zombies.ts`). It is asked place by place, with a path search each time. Where
most places are refused, one rise goes through nearly all of them:

| Map, seed | Tick | Places asked | Refused | Path searches | ms in them | ms of the tick |
|---|---|---|---|---|---|---|
| frost_basin 1 | 2684 | 4,776 | 4,698 | 14,328 | 763 | 799 |
| frost_basin 1 | 7455 | 4,863 | 4,780 | 4,946 | 731 | 759 |
| sunstone_crag 2 | 3119 | 2,683 | 2,667 | 2,683 | 188 | 208 |
| eagle_spires 1 | 911 | 1,437 | 1,413 | 10,179 | 102 | 133 |

One player counted as held shut is enough. My first idea for a cure: ask at most some 40 places a tick
and go on with the rest in the next; a rise then comes a second or two late instead of the match standing still.

Single ticks over 33 ms, seen once and not looked into: underdrain 75, pharaohs_reach 47, sandfall_colosseum 35 (Turned),
capitol_mall 35 (Soldiers).

As first seen, before the cure: at tick 911 of eagle_spires all twelve living count as held shut. They may only be somewhere with no plain
walking way to most of the map. If so, the rule keeps zombies away from people who hold no room at all.

**Cured** on `wip/turned-freeze`. None of the three maps has a door: the players counted as shut in were in the air on the way down
from their starts, or up where no walking way leads on. Now only what a shut door shuts off counts, and a rise makes at most 16 searches a tick
and goes on in the next. Same seeds, twelve bots, worst tick before and after: frost_basin 836 and 649 to 16 and 22 ms, sunstone_crag
180 and 210 to 20 and 13, eagle_spires 141 and 66 to 20 and 12. Six maps with 4 to 45 doors: worst tick 12 to 21 ms.

## How it was played

- Soldiers and Mixed: 4 bots, capped at 6 minutes. Turned: one bot alone (seeds 1 to 3), and 12 bots (4 minutes to hold out).
- Seed 1 everywhere; the 24 maps that looked worst also seed 2, and today's Zombies once beside them.
- Turned alone: one bot held out in 120 of 240 matches. Twelve bots held out in 72 of 80 (seed 1).
- Soldiers beat four bots on every map, after 2.6 minutes in the middle; waves reached 1 to 5, mostly 2 or 3. Mixed: mostly 5.
- One or two matches a map find what is plainly broken, not small differences. Bots are not people: how hard a wave feels is
  for a person to say. Milliseconds are this machine's, one match at a time; the host's whole tick has 16.7.

## Today's Zombies beside them (4 bots, seed 1)

| Map | Wave | Lost+still/risen | Nobody credited | Tick ms: 1 in 100 / worst |
|---|---|---|---|---|
| canyon | 6+ | 0+0/179 | 32 | 3.3/9.6 |
| m4_outpost | 1 | 0+0/27 | 0 | 3.3/7.5 |
| m3_vault | 1 | 0+0/15 | 0 | 2.3/6.9 |
| reactor | 5+ | 5+0/124 | 0 | 2/7.4 |
| sky_islands | 5 | 0+4/135 | 23 | 1.7/5.1 |
| dead_reel | 5+ | 4+5/181 | 0 | 2.3/7.7 |
| sandsweep | 6+ | 0+0/180 | 21 | 2.1/8.6 |
| cedar_lane | 5 | 0+0/135 | 0 | 2.5/7.9 |
| blackout | 1 | 0+0/20 | 0 | 3/3.9 |
| gallows_yard | 6+ | 0+0/180 | 0 | 2/6.8 |
| obsidian_orb | 5+ | 0+0/135 | 2 | 2.3/10.2 |
| erosion | 7 | 0+0/191 | 148 | 1.2/8.6 |
| frost_basin | 5+ | 0+0/135 | 0 | 2.9/11.4 |
| express_lobby | 5+ | 15+0/122 | 0 | 2.2/6.5 |
| glasswork_office | 5+ | 6+0/141 | 0 | 1.7/6.1 |
| iron_coast | 6+ | 0+0/161 | 0 | 2.4/8.2 |
| shingle_point | 5 | 0+0/135 | 29 | 3.2/22.6 |
| iron_maw | 5+ | 2+0/131 | 0 | 3.2/9 |
| eagle_spires | 5+ | 2+0/137 | 0 | 2.7/15.7 |
| primeval_park | 5+ | 7+11/159 | 0 | 3.9/11.3 |
| sunstone_crag | 5+ | 0+0/135 | 0 | 2.6/5.8 |
| fernwood_moon | 6+ | 0+0/139 | 10 | 3/16 |
| underdrain | 3+ | 10+4/48 | 0 | 8/25.5 |
| st_johns | 5+ | 0+0/135 | 0 | 2.9/11 |

## All 80 maps

Each cell: wave reached (`+` = still going at 6 minutes) or, for Turned, `held` or the minute it was lost; enemies lost + enemies that stood
still over 30 s / enemies risen; enemies dead with nobody credited; tick in ms, 1 in 100 / the worst. Two lines are two seeds.
"Turned, one" lists three matches: `held`, or the minute it was lost.

| Map | Soldiers | Mixed | Turned, one | Turned, twelve |
|---|---|---|---|---|
| apex_ring | 3; 0+0/30; 3; 2.8/24.8 | 5+; 2+0/137; 7; 3.1/5.5 | held, held, held | held; 2+0/259; 5; 7.2/17.9 |
| atomic_court | 2; 0+0/17; 0; 1.9/5 | 6+; 0+0/159; 0; 1.6/9.7 | held, held, held | held; 0+0/291; 0; 3.5/8.9 |
| backwoods | 2; 0+0/17; 0; 1.7/4.5 | 5; 0+0/135; 0; 1.9/8.1 | held, 4, held | held; 0+0/289; 0; 5/12.9 |
| blackout | 1; 0+0/19; 0; 3/9.2<br>1; 0+0/21; 0; 2.6/5.7 | 1; 0+0/14; 0; 2.5/2.9<br>1; 0+0/17; 0; 2.5/3.6 | 0.2, 0.1, 0 | lost 3.2; 1+0/159; 2; 3.6/9.4<br>lost 1.7; 0+0/113; 0; 3.7/6.3 |
| breakyard | 3; 0+0/30; 0; 1.5/4.9 | 6; 0+0/180; 0; 1.3/4.1 | 1.7, 2.7, 3.2 | held; 0+0/291; 0; 2.5/4.6 |
| bunker_cross | 1; 1+0/8; 0; 1.9/7.5 | 5+; 1+0/136; 0; 2.3/6.5 | 2.6, 1.2, 2.8 | held; 0+0/290; 0; 5.7/13.9 |
| canyon | 1; 0+0/7; 1; 3.4/6.8<br>1; 0+0/7; 1; 3/10.5 | 6+; 1+0/171; 42; 3.3/8.6<br>2; 0+0/36; 6; 2.6/4.8 | held, 0.7, 3.9 | held; 1+0/200; 48; 4.8/17<br>held; 1+0/210; 23; 4.8/12.5 |
| capitol_mall | 3; 0+0/30; 0; 2.2/34.8 | 5; 0+0/135; 0; 2.6/15.1 | held, held, held | held; 3+0/233; 0; 5.1/13.1 |
| cedar_lane | 2; 0+0/17; 0; 2/6<br>3; 0+0/26; 0; 1.8/7.7 | 6+; 4+1/140; 0; 1.5/5<br>5; 0+0/128; 0; 1.5/4 | held, 2.3, held | held; 0+0/291; 0; 3.4/14.9<br>lost 3.1; 1+0/201; 0; 3.3/8.3 |
| cinder_foundry | 4; 0+0/40; 0; 2.2/7.8 | 4; 0+0/96; 6; 2.6/6.8 | held, held, 4 | held; 10+2/187; 1; 5.3/21.3 |
| citadel | 3; 0+0/29; 0; 1.9/6 | 6+; 0+0/143; 0; 2/4.7 | held, held, held | held; 0+0/269; 0; 5.6/22.3 |
| coldwater_gulch | 3; 1+0/29; 0; 2.3/11 | 5+; 2+0/137; 0; 3.2/8.8 | held, held, 3.8 | held; 0+0/237; 0; 6.1/13.5 |
| concrete_annex | 3; 0+0/30; 0; 1.7/8.9 | 5+; 2+0/137; 0; 1.7/8.7 | held, 0.8, held | held; 0+0/273; 0; 3.7/9.1 |
| crossroads | 4; 0+0/43; 0; 1.6/6.8 | 4; 0+0/96; 0; 1.8/10.3 | held, held, held | held; 0+0/291; 0; 4.1/8.8 |
| dead_reel | 2; 1+2/60; 0; 2/9<br>1; 0+1/46; 0; 2.4/6.5 | 5+; 4+3/181; 0; 2.1/10.1<br>4+; 4+2/141; 0; 1.9/7.2 | 0.1, 0.1, 0.1 | held; 21+9/251; 0; 4.1/9.8<br>held; 20+4/256; 0; 4.6/15.4 |
| diamond_park | 3; 0+0/30; 0; 2/7.1 | 5; 0+0/135; 0; 2.2/5.7 | held, 1.5, held | held; 0+0/289; 0; 6.1/29.7 |
| dockside_depot | 2; 0+0/17; 0; 1.8/4.8 | 6+; 0+0/165; 0; 1.7/7.6 | held, held, held | held; 0+0/291; 0; 3.8/9.3 |
| dustwater | 2; 0+0/17; 0; 3/8.1 | 5+; 0+0/135; 3; 2.2/10.1 | held, 1.7, held | held; 0+0/289; 9; 5.4/13.4 |
| eagle_spires | 3; 0+0/30; 0; 2.2/13.9<br>3; 0+0/29; 0; 2.2/16 | 5+; 1+0/136; 0; 2.7/6.9<br>4; 5+0/101; 0; 2.7/6.8 | held, held, held | held; 0+0/273; 0; 5.6/121<br>held; 2+0/230; 0; 5.7/67.2 |
| erosion | 5; 0+0/58; 35; 1.8/5.4<br>5; 0+0/56; 39; 1.4/7.5 | 4; 0+0/87; 59; 1/6.3<br>1; 0+0/11; 6; 1.2/2.2 | 0.1, 0.1, 0.2 | lost 0.3; 0+0/9; 0; 3.6/13<br>lost 0.2; 0+0/9; 0; 5.7/18 |
| express_lobby | 1; 2+0/9; 0; 2.8/8<br>1; 0+0/7; 0; 2.5/6.5 | 3; 3+0/66; 0; 2.5/5<br>3; 8+0/70; 0; 2/8.3 | 3.9, 1.7, 2.4 | held; 23+0/175; 0; 4.6/9.6<br>held; 31+1/177; 0; 3.6/14.2 |
| fernwood_moon | 1; 0+0/7; 1; 3/8.5<br>1; 0+0/7; 0; 2.6/4.6 | 5; 0+0/127; 9; 2.8/8.7<br>2; 2+1/38; 7; 2.5/7.3 | 3.9, 3.1, 3.7 | held; 6+3/176; 37; 5.5/27.8<br>lost 2.9; 1+1/150; 4; 6.2/11.7 |
| flatpack_depot | 2; 0+0/17; 0; 1.8/5.5 | 5+; 1+0/136; 0; 2.1/9.1 | held, 1.8, held | held; 1+0/170; 5; 4.6/20.7 |
| frost_basin | 1; 0+0/7; 0; 2.5/6.8<br>1; 0+0/7; 0; 2.2/7.2 | 4; 0+0/96; 0; 2.7/12.7<br>4+; 0+0/96; 0; 2.6/15.7 | held, 1.7, 1.3 | held; 0+0/237; 0; 7/839.1<br>held; 2+0/239; 0; 7.3/676.9 |
| gallows_yard | 2; 0+0/17; 0; 2/7.4<br>2; 0+0/17; 0; 2/14 | 6+; 0+0/170; 0; 1.9/9.3<br>3; 0+0/63; 0; 2/7.8 | 1.7, 1.6, 2.6 | held; 5+4/291; 0; 4.3/24<br>lost 3.2; 6+3/197; 0; 3.9/21.4 |
| glacier_line | 3; 0+0/30; 4; 2.4/8.9 | 5+; 1+0/136; 0; 2.8/32.2 | held, 3.9, 3.4 | held; 0+0/273; 8; 5.3/15.9 |
| glasswork_office | 3; 0+0/30; 0; 1.8/7<br>3; 0+0/27; 0; 1.9/8.7 | 5+; 3+0/138; 0; 2/8.6<br>5+; 3+0/130; 0; 1.8/5.7 | held, held, held | held; 17+0/271; 0; 3.9/11.8<br>held; 33+0/262; 0; 3.8/9.4 |
| grand_marquee | 2; 0+0/17; 0; 1.7/4.5 | 5+; 0+0/135; 0; 1.8/21 | held, 1.1, held | held; 2+0/188; 0; 3.9/19.2 |
| halcyon_station | 2; 0+0/17; 0; 1.6/6 | 6+; 0+0/159; 0; 1.5/6.6 | 2, 2.2, held | held; 0+0/197; 0; 3.9/10 |
| hollowmere_manor | 3; 0+0/30; 0; 1.8/5.5 | 5+; 0+0/135; 1; 2.2/7.5 | held, 1.6, 0.9 | held; 0+0/289; 1; 5.2/19.4 |
| iron_coast | 2; 2+0/19; 0; 2.1/6.5<br>3; 0+0/30; 0; 1.9/7.4 | 5; 0+0/135; 0; 2.2/3.8<br>5+; 1+0/115; 0; 2.1/8.2 | held, 3.4, 2.9 | held; 0+0/285; 0; 10/17.7<br>held; 3+0/275; 0; 10.3/18.7 |
| iron_compound | 2; 0+0/17; 0; 1.9/5.4 | 4; 0+0/96; 0; 2/10.9 | 3.6, 3.1, held | held; 2+3/272; 0; 4.5/9 |
| iron_maw | 3; 6+0/35; 0; 2.6/8.9<br>2; 0+0/17; 0; 3/17.1 | 4+; 6+0/102; 0; 3.1/8.5<br>4+; 1+0/75; 0; 3.1/7.9 | held, 3.4, held | held; 1+1/278; 0; 11.2/32.9<br>held; 14+1/166; 0; 7.2/22.7 |
| iron_tide | 2; 1+0/18; 0; 2.1/6.8 | 4; 4+0/100; 0; 2.1/8.5 | held, held, held | held; 5+0/200; 0; 4.6/18.6 |
| ironhold_prison | 4; 1+3/47; 0; 2.6/11.8 | 5+; 0+2/123; 0; 2.2/10.3 | held, held, held | held; 1+1/265; 0; 6.4/17.5 |
| ironworks | 1; 0+0/7; 0; 2.2/5.5 | 6+; 0+0/177; 0; 1.7/6.5 | 3.1, 1, 3.3 | held; 0+0/291; 0; 3/10.9 |
| jade_sanctum | 3; 0+0/30; 0; 1.7/6.2 | 6+; 0+0/180; 0; 1.4/7.1 | held, 3, held | held; 0+0/291; 0; 3.5/9.5 |
| jungle_steps | 2; 0+0/16; 0; 2.1/5.9 | 5+; 0+0/135; 0; 1.9/4.5 | held, held, held | held; 9+0/291; 0; 4.7/25.5 |
| m3_vault | 1; 0+2/7; 0; 2.1/8.3<br>1; 0+0/7; 0; 1.7/6.6 | 1; 0+0/15; 0; 1.8/7.1<br>1; 0+0/15; 1; 1.6/2.5 | 0.5, 0.3, 1.7 | lost 1.6; 1+1/86; 6; 3.9/12.1<br>lost 0.6; 0+0/27; 3; 2.9/7.1 |
| m4_outpost | 1; 1+3/20; 0; 2.1/5.6<br>1; 0+0/18; 0; 2.6/7.1 | 1; 3+7/48; 0; 2.6/8.6<br>1; 3+4/34; 0; 2.5/5.5 | 0.1, 0, 0.1 | lost 3; 5+7/271; 0; 4.4/13.2<br>lost 2.6; 4+10/239; 1; 3.5/11.1 |
| maple_court | 3; 0+0/30; 0; 2.1/6.8 | 5; 0+0/135; 0; 1.7/7.7 | 3.5, 2.7, held | held; 0+0/268; 0; 3.8/6.5 |
| market_town | 1; 0+0/7; 0; 2/9.7 | 2; 0+0/36; 0; 1.7/5.4 | 0.6, 0.6, 2.3 | held; 2+1/125; 0; 3.4/9.4 |
| mercy_ward | 3; 0+0/29; 0; 2.1/12.4 | 6; 0+0/174; 0; 1.4/10.2 | held, held, held | held; 0+0/291; 0; 3.2/15.1 |
| neon_galleria | 2; 0+0/17; 0; 2.4/6.9 | 3; 0+0/63; 0; 2.3/8.4 | held, held, held | held; 0+0/239; 0; 6.4/23.5 |
| neon_spire | 2; 1+0/18; 1; 2.2/6.4 | 5+; 0+0/116; 3; 2.1/8.8 | held, 0.3, 1.4 | held; 4+0/207; 4; 4.4/22.8 |
| norman_shores | 3; 2+0/32; 0; 2.6/6.5 | 5+; 6+0/141; 0; 2.7/11.3 | 0.7, 3, 3.9 | held; 5+0/206; 0; 6.1/26 |
| obsidian_orb | 3; 0+0/30; 0; 2.1/10.2<br>1; 0+0/7; 0; 2.4/7.2 | 5+; 1+1/136; 4; 2.4/8.7<br>3; 0+0/63; 0; 2.5/8.9 | held, held, 0.5 | held; 5+12/274; 9; 4.5/28.4<br>held; 2+0/291; 5; 4.6/12.4 |
| pantry_raid | 1; 0+0/7; 0; 2.2/5.3 | 2; 0+0/33; 0; 1.7/3.5 | 0.3, 0.9, 1.6 | held; 2+0/195; 12; 3.7/8.8 |
| pharaohs_reach | 2; 0+0/17; 1; 1.8/5.5 | 4; 0+0/96; 0; 1.8/4.7 | 2, 0.9, held | held; 0+0/279; 10; 4.2/46.6 |
| primeval_park | 2; 0+2/28; 0; 3.9/9.8<br>2; 0+4/32; 0; 3.6/10.2 | 5+; 7+11/159; 0; 3.8/9.8<br>5+; 2+11/131; 0; 3.4/11.6 | held, 3, held | held; 15+6/250; 1; 6.9/15.8<br>held; 8+4/239; 2; 6.5/22.1 |
| pump_tower | 2; 1+0/18; 0; 1.7/6.3 | 5+; 6+0/105; 0; 1.9/9.8 | held, held, held | held; 4+0/272; 0; 4.3/16.9 |
| qasr_medina | 4; 0+0/46; 0; 1.6/8 | 6+; 0+0/145; 0; 1.5/9.6 | held, 3.9, 3.2 | held; 1+0/289; 0; 5.2/12.6 |
| rail_stockyard | 2; 0+0/17; 0; 1.9/6.6 | 3; 0+0/63; 0; 1.8/7.6 | 2.7, held, 2 | held; 1+0/246; 0; 3.8/8.6 |
| ravenscroft_hall | 3; 0+0/30; 0; 1.8/6.2 | 5; 0+0/135; 0; 1.7/7.5 | 2.5, 1.8, held | held; 0+0/291; 0; 3.8/12.9 |
| razor_edge | 3; 0+0/30; 0; 1.8/5.8 | 5+; 0+0/135; 0; 1.9/5.6 | held, held, 1.9 | held; 0+0/291; 0; 3.6/26.2 |
| reactor | 2; 0+0/17; 0; 2/10.6<br>1; 0+0/7; 0; 1.7/8.3 | 3; 0+0/63; 0; 2.1/7.5<br>4; 4+0/100; 0; 2.5/7.7 | held, held, held | held; 14+0/264; 0; 5.3/8.7<br>held; 9+1/252; 0; 4.7/10.2 |
| riot_junction | 4; 0+0/44; 0; 1.8/6.8 | 5+; 0+0/135; 0; 2.3/6.9 | held, held, 1.5 | held; 1+0/247; 2; 4.1/19.1 |
| runway_nine | 3; 0+0/30; 0; 2/11.4 | 5+; 1+0/135; 0; 2.4/7.7 | held, held, held | held; 0+0/286; 0; 5.4/21.4 |
| saltmarsh_harbor | 3; 0+0/30; 0; 1.9/5.5 | 6+; 2+0/139; 0; 2.1/5.6 | held, held, held | held; 1+1/276; 0; 5/12 |
| sandfall_colosseum | 1; 0+0/7; 0; 2.3/4.4 | 2; 1+1/37; 0; 3.8/8.7 | 0.3, 1.9, 0.8 | held; 1+0/186; 3; 5.8/34.8 |
| sandgate | 3; 0+0/30; 0; 1.9/24.7 | 5; 0+0/135; 0; 2.2/21.6 | 2.6, held, held | held; 4+1/272; 1; 4.5/28.8 |
| sandsweep | 1; 0+0/7; 4; 1.9/4.2<br>1; 0+0/7; 0; 2.5/4.9 | 7+; 0+0/181; 20; 2.3/11.1<br>4; 2+0/98; 7; 2/4.1 | held, 3.8, 0.1 | held; 0+0/214; 21; 4.7/9.3<br>lost 3.8; 0+0/213; 19; 4.3/24.8 |
| serene_city | 3; 0+0/30; 0; 2.3/7.8 | 4; 0+0/96; 2; 2.1/7.9 | held, 2, 1.7 | held; 2+0/286; 8; 4.8/19.4 |
| serpent_gorge | 2; 0+0/17; 1; 2.1/7 | 4; 0+0/86; 5; 2.2/4.8 | held, 0.6, held | held; 0+0/254; 16; 5.4/16.1 |
| shingle_point | 3; 1+0/31; 3; 2.4/4.8<br>1; 0+0/7; 0; 3.3/5.8 | 5+; 15+0/145; 9; 2.9/6.8<br>1; 3+0/18; 2; 2.7/7.1 | 3.9, held, 2.7 | lost 3.2; 5+0/145; 27; 5.3/21.6<br>held; 0+0/263; 20; 5.7/15.4 |
| silo_complex | 3; 0+0/30; 0; 1.6/8 | 4; 0+0/96; 0; 2/9 | 1.1, 3.5, 0.9 | held; 0+0/291; 0; 3/14.4 |
| sky_islands | 3; 0+0/28; 2; 1.9/6.9<br>2; 0+0/17; 0; 2.3/7.7 | 5; 0+0/114; 4; 1.4/4.9<br>3; 0+0/60; 1; 2/4.9 | 0.3, 1.7, 0.2 | lost 2.2; 0+3/137; 17; 3.3/8.6<br>held; 1+13/170; 37; 2.9/14.1 |
| skyward | 3; 0+0/26; 0; 1.7/8.6 | 7+; 0+0/198; 4; 1/7.3 | 2.4, 2.8, 3.8 | held; 0+0/291; 1; 2.5/10.1 |
| st_johns (St. Jasper's) | 3; 5+0/35; 0; 2.5/7.3<br>3; 0+0/30; 0; 2.6/15 | 5+; 6+0/141; 0; 3/14.2<br>5+; 2+0/133; 0; 3/9.5 | held, 1.3, held | held; 6+1/237; 0; 8.1/29.1<br>lost 3.7; 3+0/190; 0; 6/26.2 |
| step_temple | 3; 0+0/26; 0; 1.8/7.5 | 4; 0+0/96; 0; 2.1/9.6 | held, 0.8, held | held; 0+0/290; 0; 4.5/14.4 |
| sunken_kingdom | 3; 0+0/30; 0; 1.8/7.7 | 5+; 6+0/141; 0; 2.1/5.3 | held, held, 3.4 | held; 0+0/284; 0; 6.6/22.2 |
| sunstone_crag | 3; 0+0/30; 0; 2.3/6.9<br>2; 0+0/17; 0; 2.3/5.8 | 5+; 0+0/135; 0; 2.8/5.6<br>5+; 4+0/131; 0; 2.4/6.8 | held, 3.7, held | held; 0+0/275; 0; 6.4/122.3<br>held; 0+0/249; 0; 5.4/213.5 |
| the_spillway | 3; 0+0/30; 0; 2.1/7.5 | 5; 0+0/135; 0; 2/7.7 | held, 3.9, held | held; 0+0/264; 0; 5.7/18.5 |
| twin_spires | 2; 1+0/18; 0; 1.5/6 | 4; 2+0/98; 1; 1.7/6.3 | held, 0.4, 3.7 | held; 0+0/275; 0; 4.5/7.8 |
| underdrain | 3; 5+3/33; 0; 4.4/14.6<br>3; 3+1/32; 0; 2/12.3 | 2+; 9+2/45; 0; 7.9/27.3<br>3+; 12+5/75; 0; 4.2/21.4 | held, held, held | held; 35+7/229; 0; 15.1/74.7<br>held; 36+4/239; 0; 12.2/33.8 |
| undergate_transit | 1; 0+0/7; 1; 2.5/12.8 | 3; 0+0/63; 3; 2.1/7.1 | 3.1, 1.2, 3.7 | lost 3.4; 7+0/147; 4; 3.8/15.7 |
| verdant_ziggurat | 2; 0+0/16; 0; 1.9/5.6 | 5; 0+0/135; 2; 1.8/8 | 3.2, 4, 3.4 | held; 0+0/250; 11; 3.6/10.8 |
| vinefall_sanctum | 3; 0+0/28; 0; 1.9/20.4 | 5+; 0+0/135; 0; 2.2/11.1 | 2.3, 2.7, held | held; 1+0/272; 0; 5.2/13.3 |
| void_yard | 4; 0+0/44; 1; 1.3/6.7 | 6; 0+0/160; 0; 1.1/8.9 | held, 1.4, 1.5 | lost 3.5; 0+0/179; 3; 2.4/9.3 |
| whiteout_station | 2; 0+0/17; 0; 1.9/8 | 4; 0+0/96; 0; 2.1/4.5 | held, held, held | held; 0+0/263; 0; 4.9/11.9 |
