# Changelog

Tile Trigger uses [semantic versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.
Until the public launch (1.0.0), a minor bump marks a release with new features
and a patch bump a fix-only release. The version shows on the main menu
(`packages/client/package.json`). Each release is a git tag `vX.Y.Z` on `main`,
made only on a commit that passed CI on a check branch.

## Unreleased
- Phones and tablets with much memory (many Android ones): on High, edges are smoothed as they are on other phones, instead of every roof, lamp post and window showing steps.
- A shotgun fired into water throws up one splash where the blast goes in, not one for every pellet.
- A bolt, an arrow, a nail or a thrown spear that hits without killing now gives you the hit marker and the hit sound a bullet gives: body, armour or shield.
- Water stops shotgun pellets as it stops other rounds: weaker with every bit of water, and nothing past 0.7 m of it (the Net Scattergun's slugs 1 m).
- MapMaker: one building can go on from level -16 to 16, and on sideways, past what used to stop it ("Too tall", "Too long", "Too many parts"). It stays one building to build on, select, paint, move and copy, and Dig basement goes on under a basement.
- MapMaker: draw the area people may play in (Map card → Rules): an outline of up to 64 points that follows your map instead of a rectangle, and areas closed off inside it, with a floor and a ceiling so that what lies over or under stays open. Each edge stops people, stops shots too, or warns whoever steps out and puts them back after six seconds. Maps saved with one need this version or a newer one.
- High: a shorter hitch in the moment you respawn or a spectator changes fighter.
- MapMaker: each edit on a large map takes about a fifth less time.
- The Riot Shield you plant as cover keeps its true shape: no more stretched frame, bolts and light lines, and clear windows in place of milky ones. Its cover is the same size.
- If your browser loses the graphics for a moment while a match loads, everything comes back: trees, roofs, your gun and distant players could stay missing until the match ended.
- Blowing a hole in a wall makes the picture hang for a shorter moment on Medium and High.
- St. Jasper's: on Medium and High the joints between stones, tiles and boards are darker and read better.
- The campus lawns look full again on Medium and High: the tufts of grass are nearly their old size, and they thin out past the edge of the map towards the trees instead of ending in a line.
- Controller: a menu page you open has its main button in focus at once (Start match, Start mission, Host for friends), so one press of A does it.
- St. Jasper's: laid stones lead to the student hall's west door, a small house's back door and the red hall's street door, and the dirt track behind the student hall ends at the walk.
- St. Jasper's: the graves by the red hall have their iron fence all the way round with a way in from the walk, the tennis court has benches and stones to its gate, and the sand court a low timber edge and a bench in the shade.
- Our own steam locomotive stands in Rail Stockyard and Undergate Transit and pulls Dustwater's train, in place of the old one; the black boxes on that train are gone.
- MapMaker: the Bench with a Leaning Back, Short Round Column, Round-headed Headstone, Statue of a Rearing Stag, Bare Forked Tree and Canisters on a Trolley are a little fuller and give better cover.
- St. Jasper's: bare earth under the big trees and in the worn corners of the walks.
- MapMaker: dorm bays have a choice with their end walls built in (Room doors), which takes four solid blocks fewer a bay.
- Match Setup has a new look: your map fills the screen, with one Start match, the mode, five rows for everything you can set, and the maps beside yours to flick through. Find map has the whole list with its search and filters.
- Match Setup: a map says how many players it is best with and, apart from that, the most you can choose on your device.
- St. Jasper's: nobody gets stuck between the small tables and the pillars in Wexcombe's dining hall any more.
- St. Jasper's: red brick walks from Lantern Hall to the avenue, to Brennock's west door and across to the fountain; Harlan Pryce's walk no longer runs through its gate wall; four small faults with furniture and field guns mended.
- St. Jasper's: Harlan Pryce's ground-floor office is two cadet rooms now, and the open stair beside it stands on a solid base.
- St. Jasper's: no more pale line where Lantern Hall's rounded roof end meets the ridge; the window hidden behind DeVarne's outside stair is closed.
- St. Jasper's: Aldergrove's roof and the clock tower's terrace have their battlement all the way round, the pool wing's top landing its rail, and the stairs in two brick houses a handrail.
- MapMaker: a **Weeping Willow** (Trees): a stout trunk, arching boughs and a curtain of hanging shoots one can see, walk and shoot through; grey-green or autumn.
- Bots use a bridge or floor again in the next round after it was broken in the last one.
- Controller: the hints on the screen name your controller's buttons in more places (map, wheel, parachute, Fort Wars, the tutorial), in PlayStation's or Nintendo's own words on theirs, and change at once when you switch device.
- Roulette on a controller: D-pad left and right along the three cards, A takes one, X rerolls.
- MapMaker: a Recommended Play Test of a map with large teams holds to the players your phone or tablet runs, with smaller teams.
- Controller: "Stick feel" in Options → Controls and the pause menu. Quick turns the view exactly the way you push and faster; Classic, as before, stays the default.
- Pump Tower is now The Annex: the same idea, built anew at full size, with a red pump floor, a blue control gallery, two stair climbs and two hangars. Your favourites and saved setups lead there.
- Concrete Annex and The Annex are one entry in the map lists now: The Annex. Favourites, recent maps, saved setups, Play again, rotations and a Host Service set to Concrete Annex play The Annex; searching for Pump Tower or Concrete Annex finds it.
- Maple Court is now The Cul-de-sac: one circle of asphalt with a delivery truck in the middle and six homes round it, built anew. The same modes and player limits; your favourites and saved setups lead there.
- The Cul-de-sac: grass grows in the yards, and the trampoline works: step onto its mat and it throws you into the street circle.
- The Cul-de-sac: the homes and garages are finished properly: back stairs that meet the ground and the landing, white trim on gables, eaves and corners, and bark on the tree house's trunk.
- Throwing: a clearer guide while you hold a grenade. A thin line shows its flight, dashed after the first bounce, with a diamond at each bounce; a small target marks where it ends, with the distance in metres. A tinted area shows what it reaches: amber for a blast, cyan dashes for smoke, mint dots for where a mine triggers.
- Split screen: every player sees a guide for their own throw, in their own view only. Before, only the first player had one.
- Bots fall into the void less often where they jump a gap: they no longer run off the edge in mid-hop, walk at the far side from beside the jump, or fight a jump pad's throw.
- Zombies: when a wave is beaten, everyone still standing gets full health, ammo and grenades back.
- Zombies: a wave no longer hangs when its last zombie is stuck close by where nobody can see it.
- Guns, ammo and grenades no longer lie about under Spears only or in Disc Arena, where nobody can pick them up, nor disc powers where nobody throws discs.
- St. Jasper's: the lawns look grown, not laid out: a finer mown texture with quiet changes of colour, shorter grass, and worn, uneven edges along the paths and worn ground, on Low too.
- St. Jasper's: the court before Wexcombe Hall's porch is paved from the refectory's arch to the cobbled walk; the porch's small oak door that led nowhere is gone and the gap beside it closed in stone.
- St. Jasper's: upstairs at the east end of Wexcombe Hall, the cadet room beside the sofa is flush with the hall and has its sink and mirror.
- St. Jasper's: fewer, fuller tufts of grass at walls and trees, and the lawn before each memorial is clear, so its names can be read.
- St. Jasper's: a stair in the pool hall leads from the shallow end up to the spectators' gallery. MapMaker: Pool Hall has it as a choice (Stair to the gallery), Pool Locker Wing the gap for it (Gallery's half wall).
- St. Jasper's: the class stones stand evenly along the main brick walk, four a side; the memorials on the green each have a lawn of their own by a path, and the benches stand in the shade.
- St. Jasper's: the curved wall west of Harlan Pryce Hall is one capped stone wall, stepping down the slope, with no gaps to see or shoot through.
- Collection and Armory: pictures load as you come near them, so the page asks for less memory and data.
- MapMaker: the Corner Desk and the Tavern Table can be shot to pieces, as the old ones can.
- St. Jasper's: upstairs on Aldergrove Hall's lawn front are six ordinary dorm rooms now with sash windows under brick arches, in place of a bedroom for four, a common room and an office.
- St. Jasper's: four stair windows that had the stair's own steps right behind them are solid stone now.
- Match Setup: "Recommended" and "Custom size" stand beside the players, with the real total of people and bots; Recommended brings the map's own size back.
- MapMaker: Play Test's ▾ menu has "Custom size", so many per team or in all, up to what your device runs, for the next test only. Your map keeps its numbers.
- Zombies: their hands are empty again; they were drawn holding a knife.
- Kill feed: a zombie's kill says Claws (it showed a knife), and names without a picture (Punch, Barrel) no longer run into the players' names.
- Split screen: the second player's kill feed and kill cam name zombies and other characters of the map (they said Enemy).
- Split screen with Random characters: the other players' own hands change with their new character too.
- The Gun Buggy, Supply Buggy, Armored Rover and Troop Truck no longer jolt over kerbs, steps and landings: long springs carry the body, and the wheels rise and fall with the ground. They drive as before.
- MapMaker: a building's Dome roof is round, of tilted panels; before, it was a heap of stepped stars. Domes you saved stay as they are until you next edit their building.
- St. Jasper's: fourteen blocks no longer draw an end nobody sees in the joint to their neighbour.
- MapMaker: ▶ beside Ambience and Indoors in Map settings lets you hear the one chosen; MapMaker's music goes quiet meanwhile.
- A match or a MapMaker Test on a big map with many breakable walls starts sooner.
- MapMaker: when ground you raise takes a building up into something above it, MapMaker says so at once; before, only the Problems list did.
- MapMaker: paint lands on the surface you see where a floor and the finish on it lie at one height (the Tomb Corridor, the Imperial Tunnel and others); before, it could go under the finish, unseen.
- MapMaker: drag a road's point and the paths that end on it come along, in one undo step; hold Alt to move the road alone.
- MapMaker: five new pieces of our own: an air cargo case, a switch cabinet, a smith's bench, a jerrycan and a village well.
- On a computer without a graphics card, the far ground no longer lies over half the picture when you start looking exactly along a map's axis.
- Split screen: fires, smoke, torches and the light of shots and blasts near one player are drawn however far off player 1 is. They vanished for everyone once player 1 was some 70 m away.
- MapMaker, Parts, Stairs and ladders: Roof access, a stair from the top floor to a flat roof with a small house and a door over it, and Porch steps, a few steps from the ground up to one door. Bots use both.
- The fieldstone walls, gate piers, stone cairns, fountain corners and the guard post no longer flicker as much when you walk past far away.
- St. Jasper's Military Academy: no more pale gap beside the spire of Lantern Hall's roof, and no dashed line where its rounded end meets the ridge.
- Norman Shores: the six jet skis lie at their boathouses' gates, facing the lake; before, they pointed at their own jetty, and bots could get stuck there and jump into the water.
- When you are shot, your own blood no longer hangs before your eyes as red balls and pale spheres. Other players still see it, and it still marks walls and floors.
- Your own big maps, and those with ready-made buildings or basements, can become Community Picks: what the host's page sent for them was refused.
- A server's admin is no longer offered a time limit for Fort Wars, which plays to its score.
- Bots call in an airstrike they have earned when an enemy is in reach, instead of holding it until they fall, and stay clear of its bombs.
- Classes: a cloaked Shade with an airstrike in hand can uncloak with G again; the next press calls the airstrike. An airstrike that arrives just as you press G for your ability is no longer thrown by that press.
- Bots no longer stand under a thrown spear or disc stuck too high in a wall to reach, or walk to one they have no use for.
- Two people who open the same door at the same moment no longer shut it on each other: a press within 0.4 s of somebody else's does nothing.
- Classes: a Mechanic, Medic or Shade leaves grenades and mines for teammates (G is their ability, so they could never throw them), and an airstrike from a kill streak can now be called in with G before the ability is back.
- Oak double doors on every map: no more light dots along the top of the leaves, where one could see through the joints. St. Jasper's: the great chapel's rear arch has no lit notches between its stones.
- St. Jasper's Military Academy: the walks beside the health center reach its two side doors.
- St. Jasper's Military Academy: a wall lamp by the red chapel's front door and one by its north east door, lit from dusk to dawn.
- St. Jasper's Military Academy: a wall lamp beside each side door of the health center, lit from dusk to dawn.
- St. Jasper's Military Academy: the last seven doors of the older oak kind are the oak double doors of the other halls; the paving before Aldergrove Hall is whole again, and doorsteps join four doors to their paths.
- The first glint of a sniper's scope in a match no longer costs a moment: it is made ready while the match loads.
- Map cards: on the small plan, houses on hills have their walls, floors and furniture (Iron Coast, Sunken Kingdom, Shingle Point and 13 more maps); before, they were pale empty squares.
- Open arched and pointed doors (the Chapel door, the Arched door) no longer stop shots in the empty air above their curve.
- High graphics: the shading in corners is smooth on walls seen at a slant, so the pale seam along St. Jasper's upstairs corridors shimmers less, and trees have no dark rim against the sky.
- MapMaker: doors in what you save as a set piece keep the kind you chose; before, a Blast door could come back as an Oak or a sliding one.
- MapMaker: the list of sides for walls that wear trim shows the sides they are marked on, not always both.
- MapMaker: a set piece with walls marked to wear its style's trim keeps the marks when you save it as another set piece, and says before you explode it that the trim goes.
- MapMaker: a door that a button opened, changed to a Sensor door on a room tile's wall or on the door's own card, now opens by itself and the button lets go of it; before, the button's rule stayed.
- Matches with bots on maps with many doors and windows, such as St. Jasper's, take about a tenth less computing.
- Characters: a hand on a foregrip or the Submachine Gun's front handle no longer has a broken-looking wrist or fingers hanging down beside it; the fist turns round the handle to suit the arm.
- Phones and tablets: in Classes the Mechanic, Medic and Shade always have a button for their Sentry, Overcharge or Cloak, with its recharge on it, and the class screen's cards can be tapped.
- Phones and tablets: in Roulette, Reroll can be tapped, and when you are down the damage list, your next character, Reroll and the watch buttons no longer cover one another; the streak pick has the screen to itself.
- Parachute and gliding lines no longer start with the Use key, which has nothing to do with them.
- The minimap and the M map show buildings that stand on a hill, as they do on flat ground: 17 maps gain houses, walls and floors that were missing (Iron Coast, Shingle Point, Sunken Kingdom, the red chapel of St. Jasper's).
- St. Jasper's Military Academy: no more thin bright lines on Aldergrove Hall's round turret.
- St. Jasper's Military Academy: DeVarne Hall's basement has a plaster ceiling instead of one that looked black.
- Doors: at a door told to shut that somebody in the doorway holds open, the prompt says Keep open, which is what the next press does.
- Phones and tablets: the hints in a match name the button on the screen (USE, Jump, Throw) while you play by touch; a tablet's keyboard or controller gets its own keys back as soon as you use it.
- Characters by controller: Recently unlocked no longer stops the controller for good, and an empty list no longer blocks the way up from the row under it.
- Match Setup: Back from Characters or the Armory returns to the character card, and on a phone the settings and the maps no longer slip sideways under a finger.
- Armory: closing the Gunsmith returns to its button (or to the gun shown, not the first in the list), and on a phone its way back and the short section names are wide enough for a finger.
- Back from your Profile returns to the page you opened it from, and on a touch screen the signs that turn a character or a weapon are easier to hit.
- Home by controller: the Privacy link can be reached, and Back from Options or your Profile returns to the button that opened it.
- Fixed: when the host leaves and you are waiting for a character a bot plays, neither of you changes body any more; it is yours once the bot has been down.
- Fixed: if your link drops and you pick another character before you come back, you play it from your next life (once nobody else has it). Until now you kept the old one for the rest of the match.
- Fixed: when you join while somebody plays your character, the health panel shows the character you play until yours is free, not the one you picked.
- Fixed: after the host leaves and a friend carries the match on, bots have their own character's size, speed and health again. Some had another's for the rest of the match.
- St. Jasper's Military Academy: open doors no longer end in a wall, a pew or a bookcase, and nobody gets stuck behind the basin in the gym's washroom.
- St. Jasper's Military Academy: DeVarne Hall's four empty offices are furnished and can be entered: two clerks' desks, a store clerk, the dean and a counsellor. Their doors are shut at the start; open them by hand.
- MapMaker: the Dorm door comes half-glazed, with frosted panes (finish Frosted glass); the Admin Bay's north office can start with its door shut.
- St. Jasper's Military Academy: 54 doors to classrooms, offices and halls open and shut by hand; they stand open at the start. MapMaker: Classroom, Admin, Stair End Bays and the Barracks Centre have that as a choice.
- St. Jasper's Military Academy: the front doors of the six houses and the Lantern Hall's red door open and shut by hand. MapMaker: the Dorm door comes in red too.
- St. Jasper's Military Academy: every working door is opened and shut by hand, with Use; none opens by itself any more.
- St. Jasper's Military Academy: birches, spruces and pines stand among the oaks and maples, the parade field is short open grass, and ferns and taller grass grow under trees and along walls.
- St. Jasper's Military Academy: the three stone tiers by the fountain curve round it, and the gym's roof ends cleanly at the corner tower.
- St. Jasper's Military Academy: a brick path, a stone landing, a second handrail and a street lantern join the Lantern Hall's gabled door to the brick walk.
- St. Jasper's Military Academy: Harlan Pryce's entrance is framed by low stepped walls and two piers with lanterns; the pier that hung in the air stands on the ground.
- St. Jasper's Military Academy: the memorials stand together on the central green, the bronze eagle has a stone pad by the library's walk, and low stone seats with ways between them edge the parade field where thick walls stood.
- St. Jasper's Military Academy: the dormitories' shut rooms have solid stone walls outside, where bulletproof windows showed rooms nobody can enter. MapMaker: the Dorm Bay with two rooms shut has that as a choice, Solid wall beside Window.
- St. Jasper's Military Academy: the officer's flat in Aldergrove Hall has its own front door upstairs, dark oak with a brass knob and a name plate. It is shut at the start; open it by hand.
- MapMaker: a set piece whose stone or other choice can't be kept as loose parts says so in the inspector before you explode or save it.
- Grand Marquee: the auditorium's six doors match the front, maroon with brass bars. The film still seals them.
- Dead Reel: maroon glazed doors with brass bars in the lobby, the auditorium and the booth. They open when they did.
- Hollowmere Manor: the great hall, the secret passage and the crypt have iron-bound oak doors. They seal and open as before.
- Serene City: the warden's office has glazed swing doors, opened by hand.
- Grand Marquee: maroon glazed front doors with brass bars, opened by hand.
- Flatpack Depot: the entrance, exits, staff and yard doors are glazed swing doors, opened by hand.
- Glasswork Office: six glazed swing doors with push bars, opened by hand, where sliding steel doors stood.
- Maple Court: the houses have painted double doors and the liquor store glazed ones, opened and shut by hand, where sliding steel doors stood.
- Dustwater: the saloon doors are opened and shut by hand.
- Sandfall Colosseum: the sixteen oak street doors are opened and shut by hand.
- MapMaker: the Gym Front's roof can end at its round corner tower, with a dark metal flashing, where its corner stuck out past the stone. The roof end is also a piece by itself, for either side.
- MapMaker: a new door is opened and shut by hand, with Use; one that opens by itself is the Sensor door in a doorway's Kind list. Pieces with doors have a choice for it. Doors on maps you have made stay as they are.
- MapMaker: stone seating in curved sections that join round one centre, a Fountain Corner whose three tiers bend round its fountain, and a town fountain with round seating placed as one.
- Tufts of grass no longer stand out pale on a dark lawn at dusk and at night.
- Menus: Story opens sooner once you have unlocked much, and going back to Home again and again no longer fills memory.
- Characters: Historical is now Icons of History (the 20 real people, oldest first) and Warriors of Time (24); every section says how many you have unlocked, with Unlocked only, Recently unlocked and Random favourite, and Billy and Suzy FunFun lead to each other.
- Match Setup: Deathmatch and Elimination each offer Free-for-All and Teams on one line, and changing the layout keeps you in the same game. Last Man Standing is now listed as Elimination, Free-for-All.
- St. Jasper's Military Academy: at Aldergrove Hall's north arch the deep slot beside the stair is closed by a wall, and the pale stones of the arch sit without gaps.
- St. Jasper's Military Academy: Aldergrove Hall's front and long wing are in warm buff limestone, under the same pale bands and red brick; inside it is as before. MapMaker: the dorm bays and the Stair End Bay with the tower have that as a choice, Stone outside.
- St. Jasper's Military Academy: the glass of the ten banner lamps and of the globes on the gate piers glows from dusk to dawn, as the street lamps' does. By day it is as before.
- St. Jasper's Military Academy: the refectory's four academy banners, purple and white, hang beside the bay windows; the old red ones were hidden inside the wall. MapMaker's Refectory Bay has them too.
- St. Jasper's Military Academy: Harlan Pryce's centre stair turns left at a landing on both climbs, so the entrance's arch is free and the seats stand under the upper flight. MapMaker: the Barracks Centre has that as a choice, and the Side Stair comes turning left too.
- The Battle Axe is an axe only: its trigger swings it, as hard as before (85 damage and a shove). The gun in its haft, its shells and its reload are gone, for bots too. The Blunderbuss stays a weapon of its own.
- The Battle Axe is held and swung in both hands, fists closed round the haft, in your own view and on other players: back over the shoulder, then chopped down ahead.
- One of each character at a time: no two players or bots in a match play the same character, outfits included, in every mode. A player's pick comes before a bot's, the bots written into a map included, and between two players the first in the match keeps it.
- Roulette Bodies: bots have general names, as in Roulette, instead of keeping the name of the first character they played.
- Short-armed characters (Axolotl, Croakley, Octobuddy, Space Marine) keep the support hand off a bare Assault Rifle's magazine in full-body view, and the Axolotl's fist closes on the Submachine Gun's front grip instead of beside it.
- Hosting a match with a big crowd sends less: the copies of the match that one friend keeps, to carry it on if you leave, take less than half the data they did.
- MapMaker: five pieces for a manor. A wall bookcase as high as a storey, a ladder to lean on it, a great chandelier whose candles glow at night, a longcase clock, and long curtains tied back.
- The support hand closes round a Foregrip, Titan Grip or Angled Grip, and round the front grip that the Submachine Gun, Rocket Launcher, Swarm Launcher and Flak Cannon have of their own, instead of cupping the gun behind them. On a bare Assault Rifle it holds the handguard clear of the magazine.
- Camp fires, burn barrels, burning wrecks and flares burn golden and orange on Medium and High graphics; the flames were pink and cream.
- MapMaker: new hanging pieces, 1 m and 2 m wide: a leaf edge for roofs (green palm, dry palm, thatch) that joins without a seam, dyed cloth in soft folds that takes a tint, and vine strands without a net.
- MapMaker: a River Canoe, 5.6 m long, empty or loaded with dyed cloth. You can jump into it.
- MapMaker: Dyed Cloth also comes with a pale toothed band near its foot, in indigo, madder red and weld yellow.
- Bots no longer walk up to a secret bookcase or sliding wall that has shut, on maps with 14 or more glass panes.
- MapMaker: two lit windows for closed walls, one square and one tall and pointed: a stone frame, lead bars and amber glass that glows at night.
- MapMaker: the wooden balustrade also comes 2 m and 1 m long, with a whole post for its ends and corners.
- MapMaker: two pieces for jungle maps. The Buttressed Root stands round any tree, or alone as a hollow stump. The Temple Panel is a carved wall panel with a serpent or a sun, painted or in plain stone.
- MapMaker: the Far Planet, a blue planet to stand past the edge of a map in space, with clouds, a dark side and a bright rim.
- Bots on their last magazine head for an ammo box within reach instead of wandering past it, and no longer stop at every box for a pistol, a gun still a third full, or with an enemy just out of sight.
- MapMaker: rock walls in pieces, in pale limestone and warm sandstone: cliff faces 4 m and 8 m high that join sideways and upwards, corners (one with rubble), and a pale boulder.
- MapMaker: a new wall finish, Figured Damask, with real woven leaves and fruit: deep red, or ivory to tint any colour. The striped Damask Wallpaper is as before.
- Shops and kitchens are drawn again: shelves, market stalls, counters, checkouts, bakery and produce stands, freezers, fridges, stoves and washing machines, with goods, bread and fruit one can tell apart. Cover and size are as before.
- MapMaker: Save as set piece can put the piece in place of the blocks it is made of, in one undo step; blocks with a name, in use elsewhere or locked stay.
- MapMaker: Fit to its pattern, a button on a carved or patterned block: it moves and resizes the block a little so that no motif is cut at its edges.
- MapMaker: in a style of your own with both a plinth and a damp base, the plinth is damp too; no other style and no map of ours changes.
- MapMaker: a patterned band in a style of your own shows whole repeats between corners, piers and doors instead of stopping mid-pattern.
- MapMaker: Hang on walls, a tick beside the props: banners, boards, awnings and vines go on the wall where you click, over water too, and a drag along the wall hangs a row.
- MapMaker: choosing only a colour in Paint no longer changes the material. A block's card has a Tint, and several blocks and props can be given one tint, or one material, in one step.
- A wall's damp base no longer has a row of bright or dark dots along its top edge.
- Jump pads: their rising rings look the same with a seventh of the drawing work, which helps slower devices on maps with many pads.
- MapMaker: a style of your own keeps its trim: "Save as my style…" takes a building's ledges, cornice and posts along, Trim… gives it a patterned band, a damp base and a cornice, and blocks of your own set piece you mark as walls wear them too. Maps saved from now on need this version of the game.
- Swarm Launcher: its rockets show their fins behind a narrow white and orange flame and leave thin grey trails that follow their turns, and each volley leaves with four flames at the tubes. In your hands it kicks back a little harder, and its four lights show the volleys left: one goes out with each, and the reload fills them again. The Bamboo Rockets look as before.
- St. Jasper's Military Academy: at Harlan Pryce's centre stair the hall and the lounge are one open room on all three floors. MapMaker: the Barracks Centre has that as a choice.
- Oda Nobunaga: both hands close round pistols, revolvers and rifles instead of standing off them.
- St. Jasper's Military Academy: Aldergrove Hall has a new south front by the cairn: a porch with a round brick arch and oak doors between a round turret and the stair tower, a four-lobed window over it, and brick arches over the wing's windows.
- St. Jasper's Military Academy: the three walk-in freezers in the mess hall's kitchen have steel doors that open as you walk up.
- MapMaker: the Rose Window has a four-lobed look (quatrefoil) in a deep stone ring.
- MapMaker: Arched Window Heads, brick arches over the paired windows of a two-floor dorm bay, on both sides or one.
- MapMaker: the Stair End Bay with Tower has a second front, a low porch with a brick arch between a round turret and the square tower, whose top is closed with a metal cap.
- Three new Historical characters: William Wallace, Oda Nobunaga and Wolfgang Amadeus Mozart.
- Five new characters: Billy and Suzy FunFun (Toys), Harlow Barksdale, Dee Bellylaff and Tonkazan (Animals).
- Characters grunt when hurt, cry out going down and strain at a heavy landing, each in the voice of its kind: people, robots, the undead, monsters and animals.
- The announcer has 32 new lines: its own calls at 3, 7, 12, 20 and 25 kills, overtime, sudden death, the last thirty and ten seconds, hills, hostages, sectors and waves, revenge, comebacks, and a few jokes.
- A new track in the menus: Temporal Rift Warriors.
- Big fights: a fighter raising or lowering a handgun no longer has every finger worked out anew in each picture.
- MapMaker: a smooth, flanged Pipe Bend that fits the Pipe Valve, from the floor, upwards or level, in seven colours and one plain look to tint; with it a straight Pipe (4 m and 2 m) and a Valve Stand with a hand wheel.
- MapMaker: a pointed library window, 4 m wide and 7.4 m high, and a turned gallery balustrade, 4 m long, each in several looks.
- Collection and Character Select: characters stand at ease, feet a little apart with one ahead and the knees soft, instead of at attention.
- Story: every sector is a row of mission cards with the briefing beside it, and each character stands on the card of the mission that earns it. The arrow keys walk all the cards.
- Vex Scrapjaw now stands with the Machines in Character Select and the Collection.
- Collection and Character Select: the T-350's left foot, and the Disco T-350's left boot, lie flat on the floor instead of on their edge.
- MapMaker: a door turned to a quarter stands exactly on it; it was a hair off and counted as a slanted door.
- Doors stop shots where you see them: oak, vault, saloon, arched and painted doors swing and portcullises rise for bullets too, instead of two unseen halves sliding aside. You can shoot over and under a shut saloon door.
- St. Jasper's Military Academy: sixteen of its ways in have doors that really open and shut, by themselves or by hand: oak at the halls' ends, red under the chapel's porch, a round one at Aldergrove, glazed ones with push bars at the pool's locker room, the health center and the post office.
- MapMaker: the Dorm Entry Bay can have a round oak door that opens by itself (Way in, Round door).
- After an update that changes a gun, your next visit downloads that gun alone, not every gun of your match again (about 4 MB on St. Jasper's instead of 32).
- High: trees seen through a window are green instead of whitish, and windows are clearer, most of all at a slant.
- The room furniture (armchairs, sofas, chairs, desks, tables, bookcases, cabinets, wall shelves, bins, beds) is drawn again: rounded cushions, turned and tapered legs, panelled drawers and doors; their looks differ in form too. Size and cover are as before.
- Burned-out camp fires, coolant pipes, support trusses, station columns, frame modules and stacked coins are drawn again: field stones and charred logs, bolted flanges, rolled steel beams, thin coins. Size and cover are as before.
- Street lamps and lantern posts, toilets, candles and the stone cross are drawn again: turned cast iron, round porcelain, wax that ran, carved stone. Size, light and cover are as before.
- The computer bank, globe table, fire bowl, round shield, fusion generator and canister trolley are drawn again, and the anvil's iron no longer shows wood grain. Size and cover are as before.
- Wooden fences, supply chests, nightstands, station barrels, canisters and cargo crates, ore skips and high guard frames are drawn again: moulded cases, round kegs with rolled hoops, sloping steel skips, bolted beams. Size and cover are as before.
- Wooden and framed crates, the open bin, cartons, narrow track, the conveyor and the concrete barrier are drawn again: separate boards, bolted steel, soft cardboard, slanting stripes. Size and cover are as before.
- School and hall pieces are drawn again: painted portraits, the wall map, honours boards, the crest, the globe, notice boards, washstands, the candle chandelier, tall library cases, chalkboards and the iron fence; archive boxes stand on the filing cabinets. Size and cover are as before.
- Pipes, factory machines, the control console, hoppers, warning signs, traffic cones, factory crates and stone walls are drawn again: round flanges and bolts, louvres and portholes, braced crates with shipping labels, laid stones. Size and cover are as before.
- Chairs, shelves, lamps, consoles, crates, wagons and other furniture on 57 maps are pieces of our own now, 105 kinds of them; cover, ways and health are as before.
- MapMaker: Rubble, Brick Rubble, a Concrete Block, a Broken Barrier, a Stone Altar, a stout Column, a Wide Container and Hanging Moss of our own, in three looks each.
- MapMaker: a Flat Television, a Wide Rug, a High Bar Stool, a Pail, a Corner Desk and a Tavern Table of our own, in three looks each.
- MapMaker: 11 oddments of our own (a flag on a pole, a round shield, a pipe rack, a grave mound, two skips, an old bookcase, a generator, a canister rack, a station table and a carved pumpkin), each in three looks or more.
- MapMaker: two sturdy chairs, a washing machine, a tall open carton, a dungeon crate, a small wood fire, a station railing and a stone urn with a lid are new pieces, and two shelves have a grey look.
- Field Medic Automaton has a new body: the red crosses are gone, its crosses are blue and white.
- MapMaker: the ten class stones each stand in a setting of their own (field stones, brick, gravel, slate, setts and more) and no longer bring two benches; the bronze bird has feathers and a plate, the fieldstone cairn a bronze plate; new Lawn Memorial with an open book or a wreath.
- The browser's memory clean-up after loading a big map now starts behind the loading screen instead of in the first seconds of the fight (Chrome and Edge on a computer).
- Big matches: a crowd that comes into view at once, as at a new life, is posed over a few pictures instead of all in one, so that picture is shorter; whoever is near or aimed at goes first.
- Walks and roads go down to the grass at their edges: lying beside one you no longer look in under it, at a dark gap.
- MapMaker: the ground beside a floor no longer comes out a little different because of a floor far away on the map.
- MapMaker: five new doors made of parts: Dorm, Oak entrance, Chapel (round or pointed), Gym and Utility. Pick one by its picture on the wall's card; under Parts choose its finish, handle, hinges, threshold, the way it opens and a number for its brass plate.
- MapMaker: Repeat sets houses of any width flush. One an odd number of 4 m bays wide used to leave a gap of 4 m.
- Ramming another vehicle in an online match counts every time; about one ram in twelve did nothing when the driver's inputs reached the host two at a time.
- Online, a loose barrel you walk into moves with you at once instead of holding you up in small jolts.
- Online, stepping up on a barrel that leans on something no longer throws you back by a metre now and then.
- St. Jasper's Military Academy: Aldergrove Hall's short wing is one officer's apartment over both floors, with a bay window, a dining room, two bedrooms and two baths.
- St. Jasper's Military Academy: Aldergrove Hall's north-west corner stands a low storey taller, with battlements and a slate cap; the stair ends in an attic with a door to the roof.
- St. Jasper's Military Academy: Aldergrove Hall's washrooms lie in the corner on both floors, with one more cadets' room beside each, and brick paving and a planted bed lead to its entrance.
- St. Jasper's Military Academy: new toilets in every washroom.
- MapMaker: the Officer's End Bay is a new set piece, the dorm corner bay can hold the washroom (The corner), and a dorm room can be one piece with its open door.
- MapMaker: a ceremonial field gun and a low stone pad with posts and chains to stand it on, each in two looks (Town & Market).
- MapMaker: two toilets, a basin, a shower, a kitchen sink and two bathtubs of our own, each in three looks.
- St. Jasper's Military Academy: ten class stones stand in planted beds along the central brick walk and on its lawns, each with the year and names of a class, two benches and low bushes, and six more trees.
- St. Jasper's Military Academy: the visitor road runs on past the brick entrance to Tamarack Street, and at the gate two rows of parking bays lie along low fieldstone walls.
- St. Jasper's Military Academy: a stone path crosses the lawn from the junction to the gym, between two low welcome walls.
- St. Jasper's Military Academy: a fountain corner across the avenue from Brennock Hall's tower: a small round fountain in the bend of a low wall, with stone tiers to sit on.
- St. Jasper's Military Academy: shade trees stand along the central lawns and by Aldergrove Hall, and groups of trees and bushes on the outer lawns.
- St. Jasper's Military Academy: Brennock Hall's west stair goes on to the roof, and its corner tower ends as a corner of the battlements, without a ladder.
- St. Jasper's Military Academy: the bare landings under the roofs have a use: two cadets' rooms, a lounge, a table to plan at and a board of honours.
- St. Jasper's Military Academy: DeVarne Hall's third-floor landing is a study lounge, with a sofa, class photographs and a desk by the window.
- St. Jasper's Military Academy: the mounted machine gun on DeVarne Hall's roof is gone; the sniper rifle stays.
- St. Jasper's Military Academy: DeVarne Hall's gate tower is a whole tower on the roof too, with a room you can walk through.
- St. Jasper's Military Academy: Wexcombe Hall's mess hall serves a meal: trays, a roast with potatoes and vegetables, bread and fruit, a menu on the wall; its kitchen has a hood, a wash sink and three walk-in freezers side by side.
- MapMaker: a mess hall's kitchen pieces (range hood, wash sink, prep things, walk-in freezer, delivery corner), a menu board, and serving lines with a beginning and an end.
- St. Jasper's Military Academy: Brennock Hall's stair to the roof has a low stone cover with battlements, and the empty square corner beside it is gone.
- St. Jasper's Military Academy: ten bare rooms and landings have a use, among them a small museum over Coldbrook Gate, a trunk room and a porter's room.
- St. Jasper's Military Academy: on Harlan Pryce Hall's second and third floor the arch is the one way from the hall to the middle landing.
- St. Jasper's Military Academy: Heritage Court, three stone arches with the crest and two bronze plaques in the chapel's side wall, a ceremonial field gun on either side of the path to it; the two old cannons are gone.
- MapMaker: a new set piece, Roof Tower Room, makes a tower of a front that stands before a flat-roofed hall.
- St. Jasper's Military Academy: every class stone has a setting, seats and planting of its own, and four lawn memorials stand on open grass and by the churchyard's path.
- MapMaker: a new set piece, Honors Wall, and two more stair heads for the Stair End Bay with a roof stair: under battlements, plain or with blind slits.
- MapMaker: a Dorm Bay's Furniture has One piece for two rooms, half as many props for the same rooms, and a Dorm Bay End's washroom can take sinks with a mirror cabinet.
- St. Jasper's Military Academy: King of the Hill has five more hills: in the gym, the dining hall, the library and the chapel, and on DeVarne Hall's roof.
- St. Jasper's Military Academy: in Capture the Flag, Tide's flag stands in the gym, in the middle of the court.
- St. Jasper's Military Academy: the gym's west entrance is wider.
- St. Jasper's Military Academy: pictures, boards, cases and a clock hang and stand clear of the walls and of the doors beside them.
- St. Jasper's Military Academy: no grass shows any more in the doorway between Lantern Hall's library and its annex.
- The academy's cups, shields and plaques shine like polished metal, and no wood grain runs over them or over a trophy case's glass shelves.
- Bots that come up one flight of stairs and go straight down the next look where they walk.
- MapMaker: a Class Stone in ten shapes, a Mulched Bed, both together with two benches, a Parking Row at a fieldstone wall, a Fountain Corner and an Officer's Desk with its Chair are new pieces.
- MapMaker: the Stair End Bay's roof stair can come up into a low open well behind the battlements, and the Square Corner Tower can end as a corner of them.
- MapMaker: the Rounded Hall End with a doorway has a floor in the doorway; the ground showed there.
- St. Jasper's Military Academy: a straight brick walk leads from the avenue to the chapel's steps, with a pale edge, stone benches, planted beds and an oak on either side.
- St. Jasper's Military Academy: class photographs, an honor roll and a season's trophy case in its halls, a cap and a stencilled footlocker in the cadets' rooms, and a name plate by the door of five halls.
- St. Jasper's Military Academy: bots watch the campus from six look-outs on its upper floors and on DeVarne Hall's roof.
- St. Jasper's Military Academy: on the third floor a wide open passage leads from DeVarne Hall's stair landing to Wexcombe Hall, where a single door stood.
- St. Jasper's Military Academy: a trodden way crosses the green from the avenue to DeVarne Hall.
- St. Jasper's Military Academy: the pool has a shallow north end with wide steps out and a deep end under the diving board, both marked in tiles on the deck.
- MapMaker: the Pool Hall can have a shallow and a deep end (Depth), with wide steps out, a ladder at the deep end and the depths in tiles on the deck.
- MapMaker: the three-floor Stair End Bay can have an open passage on its top floor (Top-floor door), 6 m wide and without a door.
- MapMaker: class photographs, an honor roll, a trophy case of a season, name plates for six halls and a bunk with a cadet's cap and boots are new looks of Corridor Paintings, Honours Board, Trophy Case, Crest Shield and Bunk Bed with Footlocker; the Admin Bay can hang the photographs.
- The Trophy Case is closed at the top: seen from below, the wall behind it showed through.
- MapMaker: the Roof Lookout is a new set piece for a flat roof, three steps up to a shallow platform before pointed arches, with low battlements.
- St. Jasper's Military Academy: the stair beside Harlan Pryce Hall's lounge reaches the wall, without the empty gap behind it.
- St. Jasper's Military Academy: six mature trees stand on the green before Brennock Hall, and its north door has a brick threshold between two planted beds.
- Updating the public server takes larger versions of the game (up to 1.5 GiB), checks for disk space first, and says plainly why a download failed.
- MapMaker: two buildings can stand flush half a cell apart, one wall between the two. MapMaker refused that because they share an 8 m cell.
- Chapel Lean-to Aisles laid side by side have one closed roof. A gap of 10 cm showed the sky at every joint.
- MapMaker: a door in a corner bay stands clear of the corner's post on all four sides of a building. On the north and south sides its frame stood in the post. Buildings on saved maps keep their doors where they are until you next change them.
- MapMaker: room doors, 2 m wide and 2.6 m high like a house's, that open, lock and answer to buttons as every door does. Put a Room doorway in a wall (it is among the openings now) and choose its door on the wall's card, in oak or with the new Painted door.
- MapMaker: a group can lie in another group. The Outliner lists them one under the other, Ungroup opens one level at a time, and a map holds 1,024 groups instead of 256.
- MapMaker: Dress room keeps a room's furniture together as a group and remembers what it was dressed as, also after you save and open the map again. Alt-click still picks a single piece.
- MapMaker: "Keep current look" keeps the frames of doors and windows too when you change a map's theme, and Materials has a row to give them a look of their own.
- MapMaker: mark single walls breakable, on set pieces too. Press Choose walls… under Breakable walls and click or tap the walls you want; the card counts them against the 64 a map can have.
- Breakable walls with a stone, concrete, timber or other built facade can be blown open too: one ragged hole goes through the wall and its front. Walls behind City brick, Shopfront, Painted plaster, hull, glass and neon fronts stay solid for now, and MapMaker's check says which.
- MapMaker's check tells you when a set piece or structure marked breakable has no wall that can break (its walls are built of blocks or models).
- MapMaker's orange mark for breakable walls now shows on the front of a building, not only on the wall hidden behind it.
- Big fights on large maps run a little lighter: flying debris, spent cases and fallen bodies cost less, and a short hitch every ten seconds is gone.
- Several fire bombs or explosions going off together no longer make the game stutter as much: their burning patches are laid over a few pictures, under the fireball, and an explosion uses the pieces of the one before it.
- Reloading: with Auto-reload on, a reload cut short once the new magazine is in now finishes by itself even with no spare rounds left. The finish sound plays only when a reload really finishes. On touch, Reload also shows with an extended magazine that isn't full and when only chambering is left.
- Ammo panel while reloading: your rounds and spare ammo stay on screen, shells count up as they go in, and a thin bar shows how far the reload is, with a notch and a brighter part for chambering. A reload cut short before chambering keeps its bar until it is finished.
- Your own reloads sound stage by stage: the new magazine or each shell as it goes in, and the bolt or slide only when the gun was empty.
- Reloading a pair, or any gun while you carry a pair, no longer blinks out just after the key press or repeats its sounds when the game's host is a moment away.
- Large maps: a vehicle on the move or an opening door no longer costs every player's page extra time with each picture.
- Capture the Flag and the other modes with signs on the map: the minimap costs far less with each picture.
- Matches of about 64 players or bots on large maps run a little lighter for whoever hosts them.
- Driving in an online match on a big map takes far less work from the browser each time the host answers.
- Fire from a flare or fire bomb that goes off high in the air now falls to the floor below and burns there; it used to hang in the air. A flare stuck high on a wall still burns where it sticks.
- Reloading in first person: rifles tilt in and change their magazine, an emptied gun is chambered, shotguns take their shells one by one, heavy guns move with weight. No reload is faster or slower for it.
- **Seven famous people join Historical:** Annie Oakley, Amelia Earhart, Cleopatra, Leonardo da Vinci, Harry Houdini, Joan of Arc and Rasputin, each with their own painting in Collection and on Home.
- Home on a computer shows more of your character's painting: it is a little smaller, and the footer no longer cuts off its foot. In Cyber Commando Ziggy's painting the stray mark under his right eye is gone, and Albert Einstein no longer squints in his.
- Characters stand with both feet on the ring in Collection, whatever their size, and so do the ones that hover in a match. Before, their feet dangled.
- Characters: the info beside a name shows their whole painting next to their stats, loadout and how they play as a bot (on a phone held upright above them).
- The game's site is about 90 MB smaller: model files that nothing in the game used are no longer sent to the server.
- Fewer short stalls in big fights: a fighter's first hold on a rifle no longer measures the whole body and gun in one picture.
- Big fights: walking, dying and coming back throw away far less memory, which makes the short hitches of a full match rarer.
- Fighters farther off, or in a crowd, no longer run with empty hands for a moment after every change of weapon.
- Bakery and produce stands, market stalls, pennants, bus stops, framed crates and some pipes no longer flicker where two of their colours met.
- Windows, signs, doors, shop fronts and stonework keep their look from far away. From about 60 m on, a pane or a line could change places with what is behind it, and flickered as you moved. Glazed gables show their glazing bars. Shop headers, chests and carts keep their colours from far away.
- MapMaker: 18 hall and churchyard pieces of our own, each in three looks: a burning torch in a wall bracket and an iron fire bowl, a bench with a back, a short column, an eight-sided pillar and a pedestal, a bale of hay, a cross, a round and a broken headstone, a tall cask, a bare tree, a long banner, a trestle table, a carved chair, a rack of swords, an open coffin and a desk computer.
- MapMaker: the pictures of our own pieces in the palette are sharp again, and only the kinds you open are loaded.
- MapMaker: seven door leaves of our own, each in three looks: a panelled dorm door in oak or painted, a plank door with a small barred window, a chapel's round-topped leaf, a pointed one, a glazed steel door and a utility door with a vent.
- MapMaker: 16 supplies of our own, each in three looks: a potted dracaena, a petrol can, a wheeled bin, a table under a parasol, a gas bottle, a rucksack, a burning torch and a burning camp fire, a sheet of corrugated iron, a fallen trunk, a radio, a powder keg that blows up, a heap of planks, a ring of boulders, a shovel and a cooking pot.
- The old camp fires burn about a metre high now; their flame stood nearly three metres tall over logs of thirty centimetres.
- Broadleaf trees from 30 m on cost the graphics card a third less to draw and keep their shape: a birch no longer turns into a ball at that distance.
- Ravenscroft Hall: the moving walnut wall and bookcase show their grain in the shade; they were nearly black.
- Broadleaf trunks and fallen logs wear real bark close up: plates, furrows and cracks where there were a few broad black bands.
- Tents, carts, logs, stumps, barrels, urns, coffins, chests, lanterns, camp fires, banners and other old camp and ruin pieces are drawn as our own new ones, on every map that has them: same places, same cover.
- Split screen on High graphics runs lighter: the shadows of things that stand still are kept for every player, not only the first, and the trees around a map now shade the ground the same in every view.
- Chaos: a Gravity Inverter waits 30 seconds, not 90. If nobody has stepped on it by then, it goes off for any enemy in its square, a floor up or down too; with none there it just goes.
- Capture the Flag, and every mode with signs on the minimap, takes less work: a marker's changing distance no longer has the page work out the whole display again.
- **Doors sound like what they are:** oak, saloon and arched doors like wood, a vault and a portcullis like iron. A door you open or shut by hand no longer clicks like a button, and one held open by somebody in it is heard once it really shuts.
- Fixed: a door that can't shut yet because somebody stands in it said Close, and Use opened it again. It says what Use will do.
- Big fights: a new line in the kill feed, a power-up's seconds and the strip between several players' views no longer have the page work out its display again.
- New mode: Last Man Standing. Everyone for themselves with one life a round; the last one alive wins it. Works with bots, every weapon set, split screen and online.
- **Elimination:** bots take better care of their one life a round: they fall back sooner when hurt and leave a losing fight even with no teammate near. Rounds and scoring are unchanged.
- Fixed: the kill feed says "Goblina fell" again; it had run the name and the word together.
- While you hold the list of players open, the "Downed by" card and the big line step aside for it.
- On a phone, the line under whom you watch names the buttons on the screen, not keys.
- In third person and while you watch someone, the marker over that fighter's head no longer stands in the middle of your view. Everyone else still sees it.
- Express Lobby: bots get on the lifts again. They used to stand at the open doors, sometimes for minutes, while one cab after another left without them.
- **Bots open doors that are opened by hand,** walk through, and never shut one on anybody. Locked doors and the other team's they still go round.
- Big fights: many fighters starting, stopping or changing their movement at the same moment ask less of the computer.
- **Fires:** on Medium and High a torch, camp fire or fire bowl burns with its real flame alone again. A stiff painted one stood inside it.
- A fighter killed in the very moment they came into view could lie there unseen on a slow computer. Every fallen body shows now.
- High graphics: the sun's rays through trees and past buildings, and the soft shading in corners, ask far less of the graphics card. It looks the same.
- Clearer window glass: the room behind a pane, and whoever stands in it, is easier to make out from both sides.
- Smoother big fights: players behind a wall, fallen bodies and sheep grenades you can't see are no longer drawn, flags and flying shots take fewer pieces, and doors, parked vehicles, fallen bodies and trodden grass are only worked out while they move. The picture is the same.
- Fights throw less away as they go: fired nails, darts, rockets and the walking sheep use the bodies of the last ones again, so the browser has less to clean up.
- Big matches on maps with parked vehicles take less work, and the performance display (F3) no longer slows the pictures it counts: its numbers change four times a second.
- A match takes every sight and attachment you picked, also more than 64; your account keeps the 64 newest.
- Players and bots climb ladders and vines hand over hand, their hands and feet on the rungs and the gun on the back until they use it. Before, they hung in the air beside them.
- Fixed: on St. Jasper's, grass no longer comes up through the floor in the corner of the Lantern Hall library and at the door to its annex.
- Stone arches: from below, no more light tabs and dotted lines between their stones.
- Fixed: a menu opened in the Bots window right as it comes up keeps the keys; they could jump to Add bot.
- A gun new in your hands no longer holds up the picture as its paint comes in.
- Fixed: on Low, the gun of a see-through player (the Phantom power-up, a cloaked Shade) wasn't drawn. It is seen as faintly as they are, as on Medium and High.
- Fixed: a blast beside a vehicle left no scorch on the ground, and shreds of one hung in the air once it had driven off.
- Fixed: Esc pressed just as a match begins keeps the pause menu open. It could shut again by itself a moment later.
- Fixed: an explosion upstairs left dark streaks on the walls of the room below, and one downstairs on the walls above. Its marks end at the floor, the ceiling and the next room's wall now.
- A scorch, a pool or blood lying across grass, a path and a road is evenly dark; before, a hard-edged black block could show where they met.
- MapMaker: edits on big maps take about a quarter less time; the ground under floors is only worked out again round the change.
- A Blast door stops shots, players and vehicles at the steel you see; they went 10 cm into it before.
- On Low quality the burn barrel and the burning landing craft show a still flame; before, neither showed any fire. Medium and High keep their moving flames; past about 70 m, where no moving flame is drawn, the still one now shows there too.
- Bullets fly through fire: the flames of braziers, torches, fire bowls and camp fires no longer stop a shot, only what holds them does.
- On Medium and High, low health greys the picture again: while the day runs, as it does in most matches, the grey was lost. In split screen nobody's health greys the shared picture any more. On Low, a night or a storm no longer changes colour with a jump every few seconds.
- High graphics: a fighter behind a camp fire, a burning patch or a burning wreck no longer shows through the flames as a dark figure.
- MapMaker: 22 more pieces of our own: a burial enclosure, a pillar with a cross, two dish aerials, a transmitter, a slot vent, a broad road barrier, a cannon, a pile of logs, a hay cart, a water wheel, two round-lidded chests, a raft, a wide steel stair, floor spikes, a sprung pad, a bear trap and four floor marks. The plank heap, the fire bowl and the hanging banner are fuller.
- Hosted matches: when the host's browser closes or crashes without a goodbye, the match goes on with the next player as host after about 20 to 30 seconds. Before, it always ended.
- The Annex: players could jump over the red doors beside the pump room and get out of the building, on both sides. The gaps are walled up.
- The Annex: its corners, stairs and hangar supports are finished properly, and standing on the control room's blue panels no longer sends you back.
- The Annex: the side of both hangar stairs is closed and finished, where a green board stood loose in front of the steps, and two ammo boxes no longer stand in the galleries' walking line.
- MapMaker: drawing a playable area, only a click on the first point itself closes the line, so the last corner can stand close to it with the whole map in view; the point grows when a click would close it. Touch keeps the wider reach.
- Shooting in water: your bullets are drawn only as far as the water lets them go, instead of flying on to the bottom or the far wall.
- The red edge when you are hurt no longer points at explosions too far away to have touched you, and in split screen it now shows every player where a bolt or arrow came from.
- Swimming: let go and you float still with your head out; hold crouch to dive (phones: hold the middle of the movement pad); each jump press is one hop, and jump held takes you up a bank. Rising from deep water is as before.

## 0.13.0 (2026-12-28)
**In short:**
- **A new menu.** Home is one list over a painting of your character, with Quick Match on top. Custom Match shows the chosen map large and the setup beside it, thirteen modes on a page of their own. Favourites, recent maps and the search stand right over the maps. Collection, Armory and Story are new pages in the same look, and nearly every character (226 of 231) has a painting of their own.
- **The first campaign trilogy** is in the game: Cradle of Idols, Vinefall Sanctum and Step Temple, one after the other from the Story page.
- **St. Jasper's Military Academy** is rebuilt from the chapel to the barracks: furnished rooms, open dorm hallways, an assault course, a red rappelling tower, a tower clock that chimes, and a chapel and pool hall that ring like real ones.
- **Split screen** has a compact HUD for two, three and four players, shields for all, sides you choose, and a scope that sways and steadies for everybody.
- **New weapons** to place on your own maps in MapMaker (ours carry none of them yet): the Barrier Foam Cannon, whose foam swells into a wall; the EMP Pulse Disruptor, which stops vehicles, turrets and mines for a few seconds; and the Rewind Mine, which puts whoever steps on it back where they were three seconds ago. The Gravity Inverter has a new look, lets your own team walk over it, and lifts everybody within one map tile.
- **You hear and see more of a fight:** far gunfire, near misses, a sound of its own for body, head, armour and shield, and new hit markers. Third person shows each gun's recoil, and the camera changes shoulders.
- **Under water** you see and hear your air run low, on every map with water deep enough to dive.
- **Bots** no longer get trapped behind jumps, go round mines, drive where they mean to, ride lifts without falling, see out of open vehicles, and in Capture the Flag clear the way for their flag carrier instead of crowding round.
- **Lighter and quicker:** at High a big map takes far less work to draw, at St. Jasper's a third fewer things one by one, and what used to pile up in single pictures of a big fight is spread out; on a slow line Home is there in about half the time on a first visit, and after an update only what changed is loaded again.
- **MapMaker** repeats windows and props along a wall, lets one copy of a linked building be different and stay linked, puts groups of props down against the wall with one click, warns of doors and ladders nobody can use, and has a great chapel, round corners and roads that join. The lawn meets every building's floor.
- **Pieces of our own in MapMaker:** trains with their wagons and track, streets and a depot, an elevated railway, a space station and a ship's hull, bedrooms, kitchens and living rooms, 123 pieces in all; and Dress room furnishes any room, fuller than before.
- **Shots strike what you see:** on open doors, lamps, headstones, domes and other round pieces they no longer fly through a part that looks solid.
- **Trees, bushes and grass** take the sun and the sky as the ground they stand on does, on every graphics setting; before, they stood nearly black in the shade.
- **The sea** outside a map looks like the map's own water on Medium and High, without a seam, and the forest ends at the shore.

**All changes:**
- St. Jasper's and other maps with a tower clock: one picture at the very start of a match failed. It doesn't any more.
- Fixed: with more than 64 sights and attachments picked, a hosted match and your account took none of them. They take your 64 newest now, and this browser keeps them all.
- On High a big map takes far less work to draw, for more pictures a second in a crowded match: at St. Jasper's a third fewer things are drawn one by one. Trees, roads, furniture and brick fronts look as before; Medium gains a little too.
- On High, trees some way off at the sides of the picture no longer show dark stripes.
- No more thin dark strokes in the sky above trees far away.
- Less to draw on big maps: medkits, ammo boxes and guns lying far off are drawn as lighter models, and only those you can see; the bars of windows no longer cost anything in the shadows while no window breaks. The picture is the same.
- On Medium and High the sea outside a map looks like the map's own water: it reflects the sky and takes that water's colour, with no dark or turquoise band and, on High, no white strip of foam where the two meet.
- Outside a map by the sea, no trees float over the water or stand in it any more (Iron Coast, Shingle Point, Norman Shores).
- Every Exploding Sheep is the same size; before, the first one of a match came out much smaller than the rest.
- Shots strike what you see: open doors, market stalls, lamps' lanterns, washstand mirrors, headstones, great windows, hoppers, pipes and the closed domes of Sandgate let some of them through.
- MapMaker: Dress room has fifteen kinds of rooms with more in them: a coat stand by the door, a small fireplace, a large palm, a long table in one piece, a round rug in the reading corner, candles on the altar and in the crypt, speakers and a crate of bottles in the bar, an open carton among the stores, a first aid case on the armoury's wall.
- MapMaker: Dress a room furnishes any room now, not tile rooms alone. Click a building's room, or drag a rectangle on any floor (half a hall, a room of a kit piece), then pick one of the 25 kinds of room. Drawn over a wall or a stairwell it says why not.
- MapMaker: 17 machines and stores of our own for stations and laboratories, each in three looks: Station Terminal, Desk, Corner, Standing and Wide Console, Computer Bank, Big Display, Globe Table, Map Table, Power Unit, Station Chair, Supply Chest, Cargo Crate, Supply and Tall Canister, Station Barrel and Ore Skip. Their screens glow in the dark; they are in the Orbital Station Style Pack too.
- MapMaker: 30 pieces of our own for space stations and laboratories, each in three looks: airlocks (open, shut, with a window, with a gate of light), full-height walls and a wall of windows, a tall doorway, columns, open frames, floor plates, a floor window, lights, vents and a ventilator, cables, a round platform, low walls, a round viewport, an item stand and a globe drawn in light.
- MapMaker: our palisade splinters and knocks like wood when shot; it rang like stone.
- MapMaker has street and yard pieces of our own, each in three looks: Street Light and Double Street Light, two Traffic Lights, Street Name Sign, Overhead Sign Gantry, Power Line, Floodlight Mast, Yard Lamp, two Guard Frames, Pallet, Fuel Tank, Storage Tank, Steel Water Tower, Supply Truck and Flatbed Truck. The lamps' glass shines at night.
- MapMaker: an elevated train line of our own in three looks: Skytrain Cab, Car and Tail astride the Skytrain Beam, its Pylon and the Elevated Pier. The windows shine at night.
- MapMaker's Steam Train is one of our own now, a locomotive and flat wagons: ride a wagon, the footplate or the cab's roof. With it come 15 more railway pieces, most in three looks: five other wagons and a passenger car, a coal tub, a log wagon and a trolley for narrow track, a diesel shunter, a metro car and an old tram, track in two widths and bare rails.
- MapMaker: prop groups. A few props saved together are put down again with one click, their back to the wall and into the corner, as ordinary props you can move one by one. Seven of ours are in Dress, Props; single props can stand against walls too.
- An armed Gravity Inverter shows by its floating grit alone: no ring and no glow on the ground any more.
- The Gravity Inverter waits for an enemy: you and your team can walk over it. When an enemy steps on it, everybody within one map tile (8 x 8 m) goes up, you and your team too, on that level and the ones above and below, through walls and floors.
- Gravity Inverters come one at a time: one carried, one set per player, two per team and four in a match. If yours can't be set, you keep it and read why.
- Chaos deals the Gravity Inverter half as often: one grenade in eight, at spawn and from pickups.
- Coming down from a Gravity Inverter costs up to 5 health by how far you drop (nothing on water, a pad, a ladder or under a parachute), and a second one can't lift you again straight away.
- Dark team colours can be read on the HUD: the score's digits turn light on a dark plate, and team marks, names and the flag and hill lines take a lighter shade of the same colour. Bright team colours look as before.
- Your arms match your character wherever only the arms are drawn (split screen, or First person: Arms only): Cai's are no longer rust-red, and nobody's are too dark.
- MapMaker: a click picks the things in a room under a roof. The roof, cut away on the level you edit, still took the click, and the whole building was picked.
- MapMaker: a map holds 256 groups, and MapMaker says so when it is full. One more could be made before, and the saved map didn't open again.
- The lawn meets the floors of buildings on every map: no ditch along a wall any more, no grass over a floor's edge. On Diamond Park you walk into the sunken paths without a jump.
- A map published in a newer version of the game than the page you have open is played from the page's own copy; before, it didn't load.
- Joining a game whose host still runs an older version of the game now says so and what to do, before you play; the games list marks such games. Before, you played it with walls and doors that could stand otherwise than the host's. Games opened before the update need their host to reload once.
- MapMaker: one copy of a linked building can be different and stay linked. The first change to a copy asks: All copies, Only this copy or Make unique. Its card says where changes go and lists what differs, each with a Reset; a dot marks the copy.
- MapMaker: "Save as my style" on a linked copy with a look of its own puts the style on that copy; before, all copies took it on.
- Big fights stutter less: several blasts at once, a match's first fire and the first pistol each character holds no longer pile up in one picture.
- Fixed: a large scorch or pool on busy ground could lack pieces.
- Fixed: a short hitch in big fights each time hot air began or stopped shimmering over a fire, a blast or an exhaust.
- Settings, Advanced: performance: Compare graphics passes measures, while you stand still on High, what each part of the picture costs your graphics card.
- A performance recording (Pause, Settings, Record performance) now also says how long the graphics chip needs for each picture and its parts, and which weapon set was played.
- Leaving MapMaker for the menu frees the memory of the map you had open; it used to stay behind every match you played afterwards.
- Your left forearm no longer opens into a slit while you walk or sprint with a rifle in full-body first person (Cai, Teddy, Scary Larry and the Pharaoh Mummy Warrior).
- Capture the Flag: on larger teams the bots no longer follow the flag carrier in one heap. A few stay beside it, others clear the way ahead, cover the sides and hold off whoever follows, and with both flags away some go after yours at once.
- 210 more characters, nearly everyone, have their own painting: behind them on the Characters page, on their tile there, and on the menu's main page when you play as them.
- The privacy policy is written anew in plain words: accounts and saved progress, team chat, community maps, crash reports you choose to send, and how long each is kept. News on the main page says so too.
- The Characters page shows more of each painting: less enlarged and sharper, it goes on behind the list and fades into the dark there, with no edge beside it.
- Where the painting of who you play as doesn't load, the menu's main page shows Balam Nightclaw's instead of an empty ground.
- On the Characters and Armory pages a picture that didn't load comes by itself once the connection is back; before, its tile stayed empty until you opened the page again.
- The Characters page says so when a character's 3D figure doesn't load, with a button to try again; the one before stood there under the new name.
- On a slow line the squad list in a match has everybody's picture at once; a painted character's place stood empty for some seconds.
- A tower clock chimes every two and a half minutes, a flag flaps on its pole and birds sing on the academy's grounds by day; a shot near by silences them for a while. All of it stays quieter than the fight.
- In the Armory and Gunsmith a weapon stays as large in the picture with a light or a laser on it: only the weapon and its parts are shown there, without the light's cone or the laser's line.
- On a wide screen the painting on the menu's main page is a tenth smaller and sharper, with some air round the figure.
- A chapel and an indoor pool sound like one: a shot rings on for three seconds under a stone vault, and slaps bright between a pool hall's tiles.
- Fixed: a match played after a visit to MapMaker no longer keeps MapMaker's own page behind it, which made each change on the match's screen dearer.
- Trees, bushes and grass take the sun and the sky as the ground they stand on does, on every graphics setting; before, they stood nearly black in the shade.
- Bots aboard a Gunship, Armored Rover, Troop Truck, Hauler or Gun Jeep see the players round them and fire, and bots on the ground see who drives one: the vehicle's own hull used to hide each from the other.
- A bot no longer crouches in wait for a player it is looking at.
- Under water you see and hear your air: a meter only while you are down, the world muffled, bubbles and a throat that strains more as it runs low, a gasp when you come up late. Air comes back over a few seconds, not in one gulp.
- A player or bot in a creature's skin (Cyclops, Oculus, Zombie and others) no longer leaves its gun standing in the air over the body when it dies.
- A fast lift no longer kills whoever jumps in it on the way down or stands beside it as it goes by (Express Lobby's cabs, Iron Maw's platforms), and a jump in a moving lift or tram is a jump as on the ground.
- Bots no longer walk on into the open shaft of a lift whose platform is away, and only those whose way takes the ride wait for one.
- St. Jasper's Military Academy: the 20 pale and bright green street lamps are black cast-iron ones now, each on its old spot, and their glass shines from dusk to dawn.
- MapMaker: three new street lamps of our own in black and in green, a cast-iron lamp post, a double one and a slim street lantern. Their glass shines from dusk to dawn, coming on softly with the other lights, and is plain glass by day.
- MapMaker: 18 house pieces of our own, each in three looks: a desk lamp and a floor lamp whose glass glows, two open shelves one sees and shoots through, a club chair, a club sofa and a sofa with rolled arms, a bar stool, a round and an oval table on turned feet, a glass chandelier, a cactus and other tall slim plants, a split-leaf plant, a narrow kitchen counter with a cooker, a slim fridge and a larder to match, and a round bin with a lid.
- MapMaker: seven bedroom pieces of our own, each in three looks: a single and a king bed, a bunk bed with a leaning ladder, a nightstand, a dresser, a long chest of drawers and a crew bunk for ships and stations.
- MapMaker: eleven home pieces of our own, each in three looks: a coat stand, burning candles, a small fireplace, a large palm, a crate of bottles, a standing speaker, two round rugs, a long table, an open carton and a first aid case.
- MapMaker: 23 new pieces of our own for camps, cellars and ruins, each in two to four looks: urns, a vase, a cask, a camp fire, tents and canvas shelters, a banner and an awning, a hand cart, a rowing boat, a chest, a coffin, candles, coins, a skull, logs and stumps, a lantern, a potted plant and a stone fountain.
- St. Jasper's Military Academy: the stone of the halls and the chapel is a warm buff in the shade too, with pale stones round its doors and windows. Shaded sides were nearly black before.
- St. Jasper's Military Academy: the lawns are mown and sunlit, on the campus and on the land around it.
- St. Jasper's Military Academy: the chapel has a floor of worn flagstones, and its pews, roof boards and trusses are warm brown wood you can make out.
- St. Jasper's Military Academy: the red rappelling tower is a faded barn red.
- MapMaker: Mown Lawn is a new ground, the base of the new Ground theme Lawn, and the land past the border goes on in it.
- MapMaker: Paint can change one finish for another wherever the map shows it (Apply to, Every surface with this finish), with one click and one undo.
- St. Jasper's Military Academy: Harlan Pryce Hall has a second front door on the volleyball court's side, an arched double door of oak under a stone gable with lanterns, and a cobbled forecourt with steps down to the court and the street. The low annex that stood there is gone.
- St. Jasper's Military Academy: trees and bushes stand round the obstacle course in loose groups, nothing hangs over it any more, and trodden ways lead to both halves and the red tower.
- MapMaker: the three-floor Stair End Bay can have a double oak door under a round arch in its lobby, and the Stone Portal a gable on two piers with iron lanterns.
- The menu is there sooner on a first visit: its loading screen waits for what Home shows, no longer for the 3D scene behind it or everyone's portraits.
- The menu opens on a connection that goes quiet as it loads: files that only Characters and the Armory show no longer keep it away.
- Fixed: MapMaker: Erase on a door or window in a wall inside a building puts the wall back; it took the wall out with it. A second Erase takes the wall.
- MapMaker: Erase, a wall, no wall or another opening put on the right half of a wide window or arch changes it, as on its left half; before, nothing happened, and a gap could come out there later.
- MapMaker's Problems list reads the front door of a house on a hill as well: one that lies under the earth, or too high to walk in at.
- MapMaker: a house built on a hill gets its base and its steps with a Plinth; before, it went up with nothing under it and nobody could walk in.
- MapMaker: a house built on a hill stays on it: Fit ground no longer digs the hill away under it, down to Ground, and Settle no longer lifts it into the air. The same goes for a house whose cellar was drawn before the house. While it is drawn, the card says that it stands on the ground there.
- Juno, Rio, T-350 and Quartzanox have new paintings, each in a place of their own: a hangar, a neon street, a foundry and a crystal cave, in place of the same moon for all four.
- A connection that is away for a moment no longer costs you the characters: after it nobody could show any more, in the menu or in a match, until the page was loaded anew, and the game said something had gone wrong.
- Characters: your character comes as soon as a connection that was away is back; until now the stage could stay empty until you picked another one.
- Fixed: with damage numbers on, a hit's number no longer goes missing when the game stutters at that moment.
- A player who joins and leaves on the same screen no longer stays in memory until somebody in the match is hit.
- A hit on somebody under spawn protection no longer sounds like flesh: everyone near hears a short crackle where it was stopped, and so do you when the protection is yours.
- MapMaker: "Keep current look" stays on a linked building's walls and floors when the copy beside it is moved, deleted or set against it; before, up to a third of its parts changed their look.
- MapMaker: exploding a building that shares a wall with the one beside it leaves one wall there; before, the other one drew a second.
- MapMaker: where two buildings touch, the wall's card, Erase and Opening work on the wall you see; before, a window of the building behind it couldn't be changed from this side.
- MapMaker: a list tapped right after typing a value stays open, and what is picked in it is saved beside the value; before, it shut at once.
- MapMaker: a map with many lamps goes to another level quicker (St. Jasper's, one level up for the first time: 2.7 seconds instead of 4.5 on the machine it was measured on).
- MapMaker: where a part can't be built, the card at the pointer gives the reason and no longer says "Release to build" or "Click to build" above it.
- MapMaker's Problems list names a door of a building that nobody can walk in at because the step up to it is too high (over a cellar, whose walls draw the lawn down along the house, or upstairs against a hill), and puts a step before it with one press. A door on a bank that one does walk in at is no longer named.
- MapMaker: Fit ground and Settle onto the ground go by the ground floor of a house with a cellar too. Before, Fit ground dug the lawn 4 m deep all round it, and Settle set the house a level up, on top of its cellar.
- MapMaker: a ladder, flag, light, hostage, launch pad, portal, vehicle or squad shows one Facing field; it showed two.
- MapMaker: behind the Name field of a thing stands its own number ("Ladder 3"); it said "Ladder 0" on every one.
- Play again on the card after a match plays the same match once more: a Story mission keeps its size (10 against 12 came back as 12 against 12, 14 against 14 as 6 against 6), a Custom Match its uneven teams, team names and colours, lethality, ballistics and the hill's and the flag's times.
- MapMaker's Problems list names a ladder whose head stands behind a rail or a wall, so that nobody can step onto it from above, and says where to leave an opening.
- MapMaker: a building that you give another height, or whose ground you raise or lower, takes along what stands in it and hangs on it; before, its furniture stayed behind in the air or under the floor.
- MapMaker: on a slope, what you move, turn, mirror, duplicate or paste stays together and on the ground: the crate on its table, the light at its lamp post, pickups and player starts. Before, they were left hanging in the air or inside the hill.
- MapMaker: Repeat. A window or door on a building goes into every bay of its wall, every second one, the opposite side or the storeys above with one press, and what you select can be copied up to 24 times north, east, south or west, side by side.
- Bots at the wheel find their way round what stands before them (a post, a flower bed, a parked car, a house) instead of getting out there and walking or driving into it, brake for a bend they can't see round, and drive up to a building before they go in. Afloat they no longer turn away from banks and wrecks deep under them.
- New hit markers, told apart by shape: white ticks for a body hit, an amber chevron for the head, blue brackets for armour that part when it breaks, a gold ring for a shield, a red X for a kill. A hit just after a kill now shows at once, and in split screen every player has all of them, with the hit marker and crosshair you chose.
- Under spawn protection an enemy can no longer shove, freeze, slow, burn or poison you.
- A hit that Overdrive blocks shows the gold ring, as a shield's does.
- A shot or bolt on somebody under spawn protection sparks as on a raised shield; nothing draws blood from them, a blade neither.
- Your hits tell apart by ear as they do on the crosshair: a raised shield gives a hollow ping (before, it sounded like a body hit), as spawn protection does, and the shot that kills is heard as the kill, with no tick under it.
- A bullet, a blade or a fist stopped by a raised shield sounds like metal (or hide) to everyone near; before, it sparked but sounded like flesh.
- Gunfire far away sounds far away: you see the flash and hear the shot after it, duller, and it rings out differently in a street, among hills and over open ground.
- Rounds that only just miss you crack past your head (rifles, snipers, machine guns) or whizz by (pistols, SMGs, shotguns), louder the closer they come, and one that lands beside you snaps, thuds or sings off. Sound captions call all of them "Shots nearby".
- MapMaker: a tile whose own floor lies under its paving, lawn, ice or steps no longer offers paint for that floor (39 kinds of tile): the paint showed nowhere.
- MapMaker: Make unique on a linked copy's card gives that copy a structure of its own, with its own style and paint, so a change to it leaves the other copies alone.
- Step Temple is a new map in the old one's place, with open courts, covered halls and jungle all round. It plays the same modes, and your Story win, its characters and your favourites stay with it.
- Vinefall Sanctum is a new map in the old one's place, with hills, water and plants. It plays the same modes, and your Story win, its character and your favourites stay with it.
- Cradle of Idols is a new map, built from the ground up, with water and more ways round. It now also plays Capture the Flag and Fort Wars. Your Story win, its character and your favourites stay with it.
- The box that says who downed you goes away when you are back in play even if you went down and came back while the game was behind another tab or window (before, it could stay up for the whole next life).
- A map marked Experimental keeps its one card in the map lists when the owner publishes a new version of it; before, a second card for the same map stood beside it.
- MapMaker: a prop in a set piece of your own can be replaced in every copy at once (the piece's card, Props in it). There and in Replace all, the size Fit inside makes the new prop nowhere larger than the old one.
- The wooden beams of the jungle kit look like dark weathered wood: over the Overgrown Ruins and under the ceilings of the Beamed Colonnade and the Carved Temple. They came out black.
- MapMaker: a tile's card offers paint only for the surfaces the tile shows; before, most tiles listed walls, pillars or trim they don't have, and a stairwell's rails were missing.
- MapMaker: publishing an older copy of an official map really puts it live; before, it said "Published" while the game went on with its newer version.
- MapMaker: a house whose basement you drew first takes no plinth, like one with a dug basement; before, the base was laid under the basement and its doors stood in the air.
- MapMaker: a building set on a plinth takes along what stands in it: furniture, lights, pickups and player starts go up with the floor instead of staying inside the base.
- MapMaker: a room that joins the structure you are editing in place to a building beside it goes into that structure every time; before, your copy could vanish into the other building.
- MapMaker answers sooner on big maps when you place, delete or undo a set piece with rooms in it, or a single room: its own work for that is about half of what it was.
- MapMaker: Mirror sets a building that stands half a cell off the grid where its mirror image belongs; before, it landed 8 m beside it.
- MapMaker: a building that stands half a cell off the grid turns together with the props and buildings picked with it; before, they came out metres apart.
- St. Jasper's Military Academy: a gate with two stone piers and an iron sign opens the walk to the parade field. The school's flagpole stands right behind it, in a round of brick pavers, mulch and bushes; the old pole in the field is gone. Bots at the wheel drive round it.
- MapMaker: two new pieces for gates and grounds, a Tall Flagpole in four colours and a bowed iron Gateway Sign.
- St. Jasper's Military Academy: five bare rooms are furnished: a sitting corner with a piano in Harlan Pryce, a reception in DeVarne, a place to read in Aldergrove, a collection in Brennock's entrance.
- St. Jasper's Military Academy: Aldergrove Hall's upper stair landing is a place to sit: sofas under the windows, a rug, paintings.
- MapMaker: the Dorm Bay's two washstands can be one prop (its option Washstands), which leaves room for more furniture on a full map.
- St. Jasper's Military Academy: a cobbled walk runs from the street through the gatehouse to the court.
- St. Jasper's Military Academy: the drill course and the red tower stand by the north road now, the course along the field side of the road and the tower by the junction; the field's west side is open lawn with its three oaks again.
- St. Jasper's Military Academy: the chapel has a straight middle aisle from the front doors under the gallery to the altar, a dark wooden gallery rail with pointed arches and a clock, and new stained glass over and beside the way in.
- MapMaker: the Great Chapel Bay's gallery end can have an open middle aisle (Under the gallery): a round-headed way in line with the front doors, three shield windows on either side of it and a dark wooden gallery rail of pointed arches with a clock; the Great Chapel Front's great window can be figured glass inside, its outside the same.
- Your match history keeps the "·" in a map's name.
- MapMaker: publishing into an official map's place says what the tier really changes there: the vote for the next map and the heading it is listed under, not Quick Play.
- The snow on distant mountains thins out along the ridge; before, a white cap could end in one straight cut across the mountain.
- No more small dark ticks where two walls meet at an outside corner: the skirting board and the board under the ceiling end inside the wall round the corner instead of poking through it.
- A door, gate or parked vehicle that comes to rest or moves off costs less: on High the shadow map is drawn again only for the part of the view it stands in, one part a frame, not all of it at once.
- Online: after a minute and a half away from the keyboard, Spectate and Switch team work at the first press; before, they did nothing until you had moved.
- Bots that end up on a narrow edge, a shelf under a low beam or in a ditch beside a wall get off or climb out again instead of standing there for the rest of the match.
- Bots ride lifts whose landing stands a little off the platform: on Neon Spire they walked over it and stood waiting underneath.
- Bots going down a ladder with a railing before it hop over the railing and onto the rungs instead of running against it.
- Bots: one that fights on its way to a flag, a hill or a site keeps to that way instead of zigzagging between it and its enemy.
- Bots go round deep water where that is shorter to walk, come up for air, and find their way out of a lake with steep banks: on Norman Shores one drowns in a match where twenty did.
- Bots fight an enemy across a river from the bank where their gun reaches, and swim over where it doesn't.
- Bot drivers take the road round a gap too narrow for their vehicle instead of getting out before it.
- Bots that camp or snipe stay at their spot instead of driving off in a vehicle parked beside it.
- Bots no longer step back into lava in a fight.
- Bots in a fight no longer hang on a ladder's rungs: they climb on, up or down.
- You breathe when your own character's eyes are out of the water: a large one drowned with its head above it, a small one breathed under it.
- A Story map marked Experimental, as every new map from MapMaker is, keeps its card in Match Setup's Story collection and stays locked until it is won.
- St. Jasper's Military Academy: the churchyard by the old parish church is full again, with weathered headstones and obelisks of our own, and its iron fence is one line with a gateway.
- St. Jasper's Military Academy: the north-east gate has iron leaves, a wall on either side and pillars in the campus's rough stone.
- St. Jasper's Military Academy: a short walk leads to every door of the six houses, the health center, the student hall and the old parish church; twelve doors had none.
- St. Jasper's Military Academy: a cobbled walk leads past Harlan Pryce Hall's east door to the street and another over its front lawn between four maples, stone slabs lie before three doors, Lantern Hall's porch is built of the hall's own stone, and the cannon by the chapel stands on a base.
- St. Jasper's Military Academy: the walls round the drill field are the halls' rough stone.
- St. Jasper's Military Academy: the six houses have gardens, drives that end at them and a hedge or two, low stone walls close the streets' ends, and there is an orchard on the north-west lawn and more trees by DeVarne and the gym.
- St. Jasper's Military Academy: the post office is a new brick building with a public hall, a counter and a sorting room.
- St. Jasper's Military Academy: the white concrete is gone. The middle road and the loop round the cairn are brick, the houses' drives brown gravel.
- St. Jasper's Military Academy: shrubs and tufts grow in strips of mulch along the walls of the halls, with white flowers beside the doors, and the cairn's bed has real flowers.
- St. Jasper's Military Academy: the walks lead up to the doors they used to stop short of, and the gym's front door has a walk of its own.
- St. Jasper's Military Academy: the gym, the locker rooms and the pool are one building now, with doors from the court through the locker rooms to the pool, and a street entrance to the pool, by steps or a ramp, under a stone portal. The gym's front is in the campus's rough stone.
- St. Jasper's Military Academy: Lantern Hall has a round stone arch on its annex's west wall and dark red boards on its upper floor.
- St. Jasper's Military Academy: Wexcombe has windows on its east end; the clock tower has a stair and a door frame in dressed stone, a duty desk at the stair's head and a bell in its belfry.
- St. Jasper's Military Academy: Aldergrove has a bedroom for four cadets, a common room and the cadet officers' room upstairs, each behind a wide arched window, and its main door has arched leaves.
- St. Jasper's Military Academy: Brennock has classrooms for science, history and maps, field lessons, study and music, and windows on both ends.
- St. Jasper's Military Academy: DeVarne's offices are furnished, each for its own work (records, duty, registrar, meetings, the commandant), and its north door is a broad stone porch with one double door.
- The Characters page has a new look: your character stands on a painted stage and turns as you drag, beside the portraits (ten to a row on a wide screen, three on a phone). Balam, Juno, Rio, T-350 and Quartzanox have a painting of their own; Equip plays as the one shown.
- Ziggy has a painting of his own on the Characters page, and so has each of his ten variants, from the Aztec warrior to the SWAT officer; the picture behind him changes with the variant you look at.
- Ziggy's Swat Team look is called that on its button too; it still said Chester there, a name it no longer has.
- The Armory has the same new look: larger, brighter pictures of every weapon, the one you pick floating in a ring over its plinth beside them, and one press goes into the range with it, to the Gunsmith, or plays its shot. Sights, attachments and stats are in reach in every window, 1024 x 768 and phones too, and a weapon whose model doesn't load says so instead of showing the one before it.
- Gunsmith: an attachment you take off comes off the gun and out of its stats at once; before, it stayed until the next pick.
- With Reduce flashing on, the dimming behind the pause menu comes and goes over half a second, so pausing in a bright room no longer darkens or lights the whole screen in one flash; the menu, and the fight after it, are there at once.
- After a match against bots the results page also comes on a computer that runs far behind (before, the next round could begin without it), and what a Story mission itself unlocked comes first on it, no longer under "+N more".
- Gunsmith on a phone: the gun stays at the top of the screen while you go through its places and what fits there.
- A page of the menu that didn't load (Characters, the Armory, Story, Change Mode, the list of keys in Options) has a Try again button that brings it, and your place in the menu with it.
- Parts of Match Setup that didn't load say so and can be asked for again: the Bots window, Story's sectors, the combat rules; so do a couch player's list of sights and the search on your network. Before, they stayed empty or loaded for ever.
- Match Setup (Custom Match) has more things one press away: All, Favourites, Recent and the search stand over the maps, every mode the map plays is a button under the mode's name, Even teams is a box beside Your team, and Start Match says who plays, how good the bots are, the score and the time. On a controller LB / RB step All, Favourites and Recent.
- The main menu has a new look: a painting of the character you play as (Balam's where they have none), one list to walk, Quick Match's choices in the list's own place, and at the right one press starts what you played last again, or the featured map; it says mode, map, size and how good the bots are before you press.
- Characters and the Armory are one entry, Collection; the Armory is its second tab. P opens it from the main menu; your profile is the card at the upper right, or Y on a controller.
- Story has a new look, the Rift Atlas: a sector's missions stand along a path over the open one's own map, and beside it what the mission is, when in the day it begins, whom a win unlocks and how good the bots are, which you pick there. LIST VIEW has every sector, the Recovery log what you have won; a mission still sealed no longer gives its name away.
- Story says the size a mission is really played at on your device; before, it named the campaign's own numbers and waves that nobody plays.
- The kill feed's small pictures show every weapon whole (17 were cut off at the top and bottom), and shields from their front.
- With Reduce flashing on, the loading screen gives way to the match over 0.8 seconds, not a third of one, so a bright first view no longer comes out of the dark in one flash.
- Colour vision, changed in Options after a match, is in the very next match (before, only after a reload); signed in, a match started right after changing it or Sound captions no longer puts the old choice back.
- MapMaker: the right-click menu shows a key only where there is one (no empty boxes), and a thing's ID stands on its own line in the inspector.
- MapMaker: with several things picked, the two settle buttons say which is which: "Settle each prop on what's under it" and "Settle as one onto the ground"; the first is in the right-click menu too.
- MapMaker: a slider grabbed right after typing a value follows the pointer at once; before, it stopped moving and took a second try.
- MapMaker: the check names a ladder that hangs too high over the floor for anyone to walk onto it, with a button that sets its foot down; its top stays.
- A ladder whose foot hangs up to 75 cm over the ground takes you when you walk into it; before, over 20 cm it took a jump.
- MapMaker: type a value and go on: after Tab or a click on the next field you can type at once in every panel (before, the field lost the focus, what you typed was dropped, and Backspace deleted the thing); a button or a list pressed right after typing works at the first try; a number is never saved half typed; Ctrl+Z takes your last edit back though a field has the focus.
- Reduce flashing also calms the crosshair's kill mark and breaking armor in matches started with Quick Play or a join link; before, only after opening Custom match.
- The jungle and snow watchtowers have slim braces between their posts, no longer two large dark boards one could walk and shoot through but not see through (Vinefall Sanctum, Verdant Ziggurat).
- New weapon: the EMP Pulse Disruptor, a map pickup. Hold to charge, let go: its slow orb bursts into a ring that stops vehicles and turrets for a few seconds, switches mines off, and takes an enemy's minimap, ammo count and hit markers for three seconds.
- Bots with an EMP Pulse Disruptor fire it at enemy vehicles, turrets and bunches of enemies, never where it would catch themselves or their own side's vehicles, and leave a turret an EMP has stopped.
- Several players on one screen: every player reads their own radar sweep, jammed minimap, power-ups, jetpack fuel, kill streak, power disc and class ability, no longer player 1 alone; a map's countdowns and objectives stand once in the middle, for everyone; the results after a match are no longer covered by the score strip, nor "Watching …" by the box about your death.
- MapMaker: in the Structure Designer, Undo takes back a name you have just typed, not the edit before it.
- MapMaker: undoing a structure's Save on the map says that My structures still keeps the saved version.
- MapMaker: a picked Style Pack's description takes two lines over its pieces, the rest behind More, so the pieces are in view at once.
- MapMaker: "Settle on ground" sets a picked thing down on the floor under it on any storey, however little it hovers, with what stands on it if that is picked too; before, a chair just over an upper floor stayed in the air.
- MapMaker: a Dorm Bay's one large room behind the arched window can be a bedroom for four cadets (South side, "One room: four cadets").
- Bots that come to a ladder from behind or from the side walk round to its front and climb; some went back and forth under the ledge above, or hung there.
- Bots walk round an ammo box in their way; they ran into it and stood there for a second or two.
- Bots that end up behind an open door or in a corner indoors find their way out again; under a low ceiling some hopped on the spot.
- Small maps give the graphics card less to draw: props, trees and plants there are only a few of are drawn in one go, no longer cut in four at the middle of the map.
- On High, maps with water or a low sun give the graphics card less to draw: trees, plants and props far from the water or out of the sun's line no longer count for the water's depth and the sun's shafts.
- The academy halls' stair landings show plaster with a thin floor edge on their open side, no longer half a band of dark terrazzo; in MapMaker that plaster is White Plaster on Stone, which stops shots as masonry does.
- MapMaker: things moved or settled in a room stay on its floor where the ground comes up under the house, and things set down beside a house on a hill stand on the ground levelled round it; before, they rose 17 cm or sank up to half a metre.
- St. Jasper's Military Academy: beside the arches of Harlan Pryce's low west wing the wall ends on one stone foot, no longer on two short ends that looked like loose stubs.
- St. Jasper's Military Academy: an assault course along the drill field's west side, with hurdles, balancing logs, a climbing wall and a ramp, and at its end a red rappelling tower: stairs inside, a deck to look from, and a drop down the worn red wall onto pebbles.
- MapMaker: a rappelling tower among the towers: a red wall leaning back, worn where boots ran, stairs inside with a landing to wait on, a deck with low rails and a bed of pebbles below; and the wall's worn red boards as a material of their own.
- MapMaker: a set piece without rooms or stairs of its own (a porch, a bandstand, a corner tower) has a Height on its card, so it can stand on a slope or in a dip.
- MapMaker: the outline round a selected building on a slope stands at the building's own floor, not at its level's.
- The milky glass in oak doors no longer shows wood grain.
- MapMaker: the Square Corner Tower's door has a true round arch of stones; St. Jasper's two towers show it.
- St. Jasper's Military Academy: no stub of pale skirting beside the chapel's two stair towers.
- St. Jasper's Military Academy: the steps of the halls' stairs can be told apart on Low.
- MapMaker: the Stair End Bay has a sash window over its door, in line with the one above, instead of one wide bare pane; St. Jasper's halls show it.
- St. Jasper's Military Academy: the rows in the classrooms stand far enough apart for every body size.
- St. Jasper's Military Academy: the teacher's desks stand across the corner, with room behind them and to the board.
- MapMaker: the corridor between an academy hall's cadet rooms takes a colour with one click on its wall, both sides at once.
- MapMaker: a Row of Old Headstones, three weathered stones in one piece, and an Old Stone Obelisk (Gothic).
- Stone, wood, cloth and painted pieces no longer carry fine, even lines across their surface when you stand close to them (Medium and High).
- St. Jasper's Military Academy: Harlan Pryce's three dorm floors have one open hallway from end to end, two furnished cadets' rooms on each upper floor in place of the chart room and the study, and a small lounge by the ground floor's stair.
- Split screen: a second player can sit down in a match you started alone, and leave it. Pause, open Match, and press A on a free controller (on the keyboard, press Add a player first). They take a bot's place, and a bot takes it back when they go.
- Fairer sides: both teams' bots now get the same mix of characters, whatever the size of the teams, and also when a map brings its own bots. Before, with 5, 6, 7 or 10 a side, one team had more attackers.
- Bots lying on a lookout no longer give it up because they crawl back to it slowly.
- Starting on a mine is rarer: a start within reach of an armed mine that would go off for you now counts as a bad one, as one an enemy can see does.
- Through a scope, things far away keep their detail: market stalls their stripes, containers their doors. They were drawn as the plain shapes meant for the naked eye.
- Fixed: with your full body in first person, the picture caught for a moment each time you came back into the match.
- Fixed: on maps where you start in the plane (Frost Basin, Eagle Spires) the picture caught for a moment as you first had your gun in your hands.
- Fixed: about two seconds into a match on a big map, the picture stood still for a moment (St. Jasper's Military Academy, Backwoods, Market Town).
- Fixed: the open land outside a map no longer shows rows of light and dark patches where it is snow, dirt, moss or stone (Whiteout Station, Sandgate, Cinder Foundry, Flavius Rule).
- Fixed: a fighter in a creature's skin (the imp, the puglin …) now shows Overdrive's gold, other power-ups' colours and the spawn shield's blue on the body, as people do.
- Fixed: with the trial graphics (`?renderer=webgpu`) the whole picture was lost for a moment whenever a prop changed between its near and far look.
- **New grenade: the Rewind Mine** (for now only as a pickup you place in MapMaker): whoever steps on it, you too, goes back to where they were 3 seconds ago, with the health they had then; shoot it to break it.
- Far trees, bushes and rocks have the colours of the hill they stand on; in haze they looked pale and bluish. People and vehicles look as they did.
- MapMaker: the Barracks Centre has new choices: one open hallway on every floor instead of shut fire doors across it, cadets' rooms in place of the two upper offices, and a small lounge by the ground floor's stair. Barracks already on a map stay as they are.
- St. Jasper's Military Academy: small mends in Harlan Pryce: cobbles up to its arch, the officers' living rooms no longer show a sofa's back to the door and their kitchens and bedrooms and the washroom are lighter, and stone piers close the corners of the low west wing. The old parish church's belfry posts cover the ends of their plinth.
- St. Jasper's Military Academy: the back doors of the six houses have their door leaves, standing open; the doorways were bare.
- On a bad connection, a weapon or vehicle whose model doesn't arrive shows as a plain shape of the right size and changes to the real one as soon as it comes, in your hands too.
- The Tank's cannon and the Speeder's guns show today's vehicles in the kill feed, not the old ones.
- Bots under fire no longer slide into cover over a mine they know of (Gravity Inverter, Proximity Mine).
- Fixed: a party mate who goes idle in a free-for-all keeps the friendly name, marker and scoreboard mark.
- Fixed: an idle player, a bot playing for them, counts when the next map or the vote's maps are picked for the number of people here, and in the host's team counts; a map too small for everyone could come up.
- MapMaker: Back to map from the Structure Designer is quicker on big maps (St. Jasper's: 0.7 s of work instead of 2.4).
- Fixed: in MapMaker's palette the Side Stair shows its flights, no longer the wall behind them.
- Fixed: in MapMaker a log lying on other logs, or a thing standing on a boulder, no longer counts as "floating", and "Settle" leaves it there.
- Fixed: MapMaker's problem list no longer calls banners, boards and lamps hung on a wall or from a ceiling "floating", nor a roof that rests on its walls, and "Settle" leaves them there; what does float comes down onto the floor under it instead of the ground below that floor, and things on a floor level with the lawn are no longer pressed into it.
- Fixed: MapMaker's posts along an open side stand in one line with those at its corners, inside the building; and a straight stair or a dug basement no longer leaves "outside the footprint" in the problem list.
- The card after a match calls a Style Pack you unlocked a Style Pack, as MapMaker does, no longer a tileset.
- Fixed: MapMaker's Vehicles heading and the line on the tool in hand name the key you play with, also after you change it in Options without reloading the page.
- Fixed: a hip roof from MapMaker's Build tool has straight edges with a board along each, no longer teeth like a saw, and is closed at the eaves. Houses already on a map get it with their next edit and keep their paint.
- Fixed: in MapMaker, Twin windows and Twin sash windows stay whole where an inner wall meets the wall between them; they were cut to half windows without frames. Classroom windows and a Shopfront leave no room for a wall there, and the tool now says so. A building saved before is mended at its next edit.
- Changed: MapMaker no longer offers the last building and street tiles in the older models by Kenney and Quaternius (Brownstone, Midrise, Office Block, City Street and City Crossroads, Neon Megacity's towers, shop and apartment block). Take Street and Intersection, or rooms with a facade. A map that has them opens, plays and saves as before.
- The Neon Megacity reward shows one of its pieces, no longer a plain grey slab.
- Fixed: in MapMaker, the boards along the ends of a gable or lean-to roof reach right down to the eaves. A small dark gap showed under each board's lower end, and at a lean-to's high wall a strip of the roof stuck out past the board. Houses already on a map look right at once.
- St. Jasper's Military Academy: small mends in the first buildings: porches in smooth white paint, a sash window and a head board for the long house's garage, and in the health center and four houses furniture moved so that every body size gets round it; a stone pier closes a corner of Harlan Pryce's west wing.
- MapMaker: the Painted Doors are in smooth gloss paint; on High the old one looked like scratched velvet.
- Most of the thin dotted lines at the joints of curved walls, bent roads, stone arches and roof ridges are gone.
- Half-timbered houses show the doors and windows of their ground floor, and the painted band on Egyptian walls stops at doorways.
- Arched doors, windows and archways on stone, brick, timber and plaster fronts wear one ring of stones along the arch's curve; the trim climbed round it in steps.
- Pines, spruces and larches in the distance keep their whole crown; between about 40 and 140 m they were a bare pole with a tuft on top.
- Brick walks and cobbled paths have bricks and stones about as small as real ones; they were drawn twice as large.
- St. Jasper's Military Academy: small mends in the chapel (quieter stone on the buttresses, a clean top step on the stair down, the rear rooms' lamps on their walls instead of half inside them) and on Harlan Pryce's west wing; the tennis court's white lines are wider and show from across the street.
- St. Jasper's Military Academy: no bare bulbs in the chapel's side aisles; the light is the same.
- St. Jasper's Military Academy: Harlan Pryce has a new middle, a round arch and a bay window outside, a hall with a straight stair inside, furnished offices with two doors each, and showers in the washrooms.
- MapMaker: Test, a bot test run and Play with friends no longer refuse a map for a problem your last edit has just solved. The map is looked at again at once, and then it starts.
- St. Jasper's Military Academy: the old parish church, the hall, the health center and the six houses are new inside and out, with furnished rooms and more ways in.
- MapMaker's Publish, for the game's owner: a map can go out in the place of an official one. That map's favourites, Story wins and unlocks stay, and before it goes a list says what would break or change.
- The Crossbow, Scorpio Carbine, Harpoon Bolter, Hornet, Blaster X42, Heart Seeker and Stormvolt shoot where you aim: each round already had its own kick in it and flew high (the Crossbow's 30 cm at 15 m). Past close range, lift for the drop of those that drop.
- Fixed: a player who walks away from a match is set away after 90 seconds again, with a bot in their place until they are back; with auto-reload on (the default) it never happened.
- When a bot plays for you because you were idle, your screen says so and how to take over: any key, button or touch does. Others can still mute you or, if they host, remove you, and a host's restart asks first.
- Fixed: while you wait to come back, a leftover prompt (the parachute's keys, say) no longer stands under the line that a bot plays for you; and an idle player's chat lines carry their own name, without "(away)"; the chat box also opens when the only other person is idle.
- Third person: the camera can look over either shoulder. J swaps, or L3 while aiming on a controller; choose your side, a slide or an instant change, and whether a swap is remembered, in the pause menu. In split screen each player has their own.
- Fixed: in third person, aim assist keeps your crosshair on an enemy. It pulled it about half a metre off to the side.
- Fixed: in third person a ping, or an order to your squad, marks what your crosshair is on. It landed about half a metre beside it.
- Fixed: in third person a Disc Arena disc strikes whoever your crosshair is on. It flew about half a metre beside them. The guided rocket follows the crosshair there too.
- Fixed: in third person you could see through a wall you walked beside; the camera now comes in until its whole picture is on your side.
- Third person: turning past the end of a wall, the camera glides back out behind you instead of jumping there in one frame.
- Fixed: when the host left and another player took the match over, or your connection came back, you were put back in first person and on your saved shoulder.
- Fixed: lying under a parked truck or behind a market stall you are no longer told that you left the play area, and moved away after six seconds. Whoever can crawl out is left alone.
- Fixed: on Skyward Yard's towers and high perches you are no longer told that you left the play area, and put back down after six seconds.
- Fixed: a player pressed into a very tight spot, under a sloped block or a wall hanging too low, could creep into it and come out on the other side. Solid blocks hold now, at any size and in every stance.
- Fixed: pressed at a slant under a sloped ceiling (a flight of stairs, a fallen slab, an eave) you slide on along it. You used to stick there until you backed out.
- Fixed: running, crawling or sprinting exactly from corner to corner of a very large floor could still stand still for up to a second.
- Roads, streets and walks that meet run into one another, in every map: rounded corners instead of square ends lying over the other road, a street's lines open for another street and go round into its own, and a road no longer sinks or heaves where a drive or a walk ends on it.
- MapMaker: the end of a road or path goes right onto the path it is dropped beside, and a ring shows where. With Alt held it stays where you put it; for a gap leave more than 1 m, or more than half the path's width.
- You no longer start a life looking at a wall: where a fixed starting point faced one, you now look at the nearest open way. Nobody starts at another place.
- Fixed: a large character could hang at the top of a ladder under a low roof (on Maple Court and Ironhold Prison's towers) and never get onto the floor.
- Fixed: bots no longer hang on a ladder under the edge of the next floor, some of them until the match ended (Express Lobby's lift shafts).
- Fixed: in someone else's match online, your shots go where your crosshair is when you pull down against a gun's recoil. The host never heard of the pull, so a spray climbed over the crosshair.
- Fixed: on a dedicated server, the admin's changes to Breakthrough (reinforcements, sector time, second round) take effect at the next restart. They were dropped without a word.
- On Low graphics (every phone) furnished places take less work to draw: our own furniture that stands near each other is drawn in one go, whatever it is made of. It looks the same.
- Arched doors, windows and archways: plaster and the wall's edges no longer show through the stones on the underside of an arch.
- The first explosion of a match makes the picture catch less, most of all on maps with many props: part of its work is done while the match loads.
- Bots at a look-out placed in MapMaker crouch or stand where a window sill or a parapet would block their view lying down.
- MapMaker's Test on a big map starts sooner: the level it draws comes ready from the check that runs while you build. With a slow graphics card, MapMaker no longer keeps it busy while nothing moves.
- Split screen: players 2 to 4 can raise their shield (LT, held), see it on their arm, and read its wear and the button that plants it; with three or four players those lines stand clear of everything else.
- Fixed: with three or four players in a low window, armour or crouching made the health panel grow onto the line that says what Use does.
- The grain on furniture, crates and other props (wood, stone, metal, fabric) has its right size on every piece. Before, whichever kind of prop loaded first set the size for all, and on the others it came out ten times too small or too large.
- Fixed: a fighter killed behind you beside a wall or a crate no longer lies inside it with the legs sticking out.
- Fixed: a body on a hillside lies along the slope, not level with an arm in the ground.
- Fixed: now and then a fighter killed far off stayed half sitting up; it lies down before it goes still.
- Fixed: a fighter killed near you while standing still sometimes stayed sitting or kneeling for good; it slumps over to a side now.
- Fixed: fighters killed far off lay stiff, an arm in the air or through the floor; their arms and legs now lie on the ground.
- Fixed: when many die at once, one of them no longer stays standing, dead.
- Fixed: in matches of more than 24, a fighter killed behind you left no body; it lies there when you turn round.
- Furnished rooms are lighter to draw: furniture that can break is drawn together with the rest of its room until it breaks.
- Fixed: on Medium and High graphics, a drum, crate or barrier that can break lost its shadow when you were some 15 to 25 m away.
- Fixed: light shone through the joints of shut doors (plank, arched, sliding and blast doors).
- Fixed: on Low graphics our rocks and boulders are stone grey, as on Medium and High; they were nearly black.
- Fixed: past a map's border, rocks, crates and buildings on a slope stand in the ground; some hung in the air, buildings by up to 7 m.
- Fixed: past the border of a large map, trees, rocks and buildings stand on every side; one side was nearly bare on St. Jasper's, Eagle Spires, Flavius Rule, Sandsweep Circuit, Sandgate and Sunstone Crag.
- Fixed: the trees of a forest border stand on the land outside; some hung in the air by up to 5 m, and many stood deep in a hillside. The black patches between their crowns are gone.
- Fire and explosions are orange and their smoke is dark grey on every graphics level. On High they were cream, on Low and Medium the smoke was black.
- Fixed: on a computer without a graphics card, the sky covered buildings and hills when you looked exactly along a diagonal, and the clouds were gone when you looked exactly level.
- Fixed: on Medium and High graphics, a thin dark dotted line no longer runs across the ground through the middle of a map with clouds (seen on plain floors such as a tennis court).
- Maps with many hand-placed flowers, grass tufts, ferns or pebbles take less work to draw. They look the same.
- On High graphics, a pool's or a lake's reflection is no longer drawn while walls hide the water: less work on maps such as St. Jasper's. What you see is the same.
- MapMaker's hints call the halls of St. Jasper's by the names the game uses.
- Crossbow bolts, harpoons, flechettes, nails, flak and thrown spears now damage what they hit, as bullets do: sandbags, foam walls, crates, barrels, vehicles, turrets and Fort Wars pieces.
- Fixed: a bolt or thrown spear no longer hangs in the air when somebody breaks the crate, wall or block it is stuck in, or opens that door: it falls, and the spear can be picked up.
- Weapon pickups that change are more varied: a match opens with as many different guns as its map allows, and a new gun is rarely one that lies or is carried close by.
- Fixed: bots that drop into a nook beside a stair, as on Serpent Gorge's temple stairs, get out of it in seconds; some hopped there for half a minute and more.
- MapMaker's check names a start point where a large character gets stuck, between the legs of a desk or in a gap narrower than it is.
- Fixed: bots that hop over a sill or a low wall no longer turn back in mid-air.
- Fixed: bots that drop off a roof no longer stop on its curb, right over where they wanted to land.
- Fixed: bots get off roofs with battlements (gothic and collegiate stone, desert fronts) over the wall, as a player does; a player up there no longer counts as out of play.
- Fixed: bots that stood for good on a wall's top, a ledge, a ladder's landing or in a gap beside a deck get off it and back into play.
- Fixed: bots no longer push for minutes against a tank that fills a passage when there is another way, and a large bot stuck on top of a generator before a doorway steps down.
- MapMaker is as quick after an edit as it was before the rooftop walls became solid, on maps with brick, shop, plaster, hull, glass or neon fronts.
- A match on a big map starts sooner: finding the seams where lines of sun would come through walls takes less than half as long. Rooms look the same.
- Fixed: with "only these bots", the teams could stay 6 against 4 after a player had left. A bot that is down now comes back on the smaller side.
- Fixed: from the second match on the same map on, bots on a ledge of Express Lobby's lift shafts knew only one way of their ladder, and climbed up for a goal below them.
- Split screen: in Match setup, under Split screen, player 1 chooses which side each of the others starts on. Together unless you change it. The setup's bot counts leave room for everyone at the screen.
- Fixed: with several players at one screen and random sides, the pause menu's Host tab said each team has one bot less wherever you land. It says fewer, as Match Setup does.
- Fixed: with "Your team" on the second team or on Random, players at one screen could start against each other. They start together now, as long as their side has room.
- Added: new pieces in MapMaker: the middle of a three-storey barracks with a room behind every door, a cadet room's furniture as one piece, office and classroom furniture, painted portraits, potted plants and shower stalls. The dorm and admin pieces have more choices for their rooms, a large one behind an arched window among them.
- Fixed: beside the arch of the Sentinel Chapel's porch a large player could walk into a narrow slot and not get out again. Both are closed with stone.
- Fixed: shots and falling players no longer go through the curved roof of the gym on St. Jasper's.
- Split screen on a phone with a touch player: the views stand side by side on every phone, and Chat, the stick and the buttons no longer cover a player's badge, health, rounds, minimap or crosshair.
- Added: in MapMaker, a building's corner can be round. The Rounded Building Corner takes a corner Room's place on each storey, and its tops finish the roof with a low round of battlements, flat or between two of the new Lean-to Roofs.
- St. Jasper's Military Academy: the Sentinel Chapel is easier to fight in. One can walk between the pews and to every corner upstairs, the upper seats face the altar, and the stair down is on the left again. Its rear is half as deep, with rounded corners, red-tiled roofs and a rose window over the one back door; the side door is a window now.
- St. Jasper's Military Academy: the last old rugs, couches, armchairs, plants and toilets from another pack are gone from five halls.
- St. Jasper's Military Academy: the tennis court on Tamarack Street has a real wire fence in place of four black walls. You can see and shoot through it and walk in by two open gateways; there are a net and lines on the court. The fence with its net is in MapMaker's palette too (Tennis Court Fence and Net).
- Added: in MapMaker, the great chapel has a rear: a low range with rounded corners, stepped buttresses and a red-tiled roof, a rose window in a pointed stone arch, a pointed front for an arched doorway, and an aisle window where a side door was.
- Added: in MapMaker, the Pool Hall can be entered from the street, by steps or a ramp, through a new Stone Portal, and its locker rooms can have doors to the court and to the pool.
- Added: in MapMaker, the middle of the three-storey barracks can have large offices with two doors each. An officer's desk with chairs and a long table with six come on their own too, and a cloth banner for walls in three colours.
- Added: in MapMaker, the Round Corner Turret can have slit windows, and the Stair End Bay an arched window on top.
- Fixed: on St. Jasper's, the floor of the gym's upper storey no longer comes through the wall beside its round tower, and no stone band stands in the clock tower's doorway.
- Fixed: in Match Setup a press on the map's "i", its fit sign or Filter did nothing right after that window had been shut, on a slow computer.
- Fixed: a controller that shut Change Mode and opened it again at once, on a slow computer, steered the page beneath it.
- Fixed: bots no longer jam on the stairs of lighthouses, watch towers and outside stairs, trying to jump down through the flight below them.
- Fixed: bots no longer walk into the void after hopping over the jump pad they meant to take.
- Fixed: bots taking cover behind a parked vehicle walk round it, instead of pushing against its other side.
- A parked, empty Troop Buggy stays where it was left: on a gentle slope it used to slide away sideways for as long as the match ran.
- Fixed: on a map of your own, Custom Match suggests as many bots as on ours: enough for the players the map is made for. It said 4 on every one, so a copy of Runway Nine began Deathmatch with 5 players where Runway Nine begins with 12.
- Fixed: on Match Setup's character card a name of two words lost its second one on a phone ("Cyber" for Cyber Lion); the card is as wide as the name now.
- Fixed: on Match Setup's large picture a long map name could run into the match's size beside it (St. Jasper's Military Academy and "12 PLAYERS"). It ends in dots before the size.
- Controller: LT + D-pad down fires a gun's second trigger (the Assault Rifle's grenade, the Shotgun's both barrels), and R3 held switches the fire mode; a tap of R3 is still the camera. D-pad down while aiming no longer respawns you.
- Phones: an Alt button for a gun's second trigger, and a tap on the ammo panel switches the fire mode; each shows only with a gun that has it.
- While you wait to come back, whom you are watching is no longer hidden behind the box about your death.
- Coming into a running match to watch, or while down in Deathmatch, you follow a player after a moment; you were left with a free camera outside the walls.
- Small windows: Fort Wars' building list stands under the crosshair, not over it; Breakthrough's "Respawning…" no longer covers the objectives; the featured map's buttons stay inside its card.
- Split screen on a phone or tablet beside controllers, two to four players: health, ammo, minimaps and player numbers keep their size and stand clear of the touch buttons and the move pad.
- On a phone the kill feed no longer covers the score, in either hand: it keeps to the room beside it and shortens the names. Chat stands beside the minimap instead of on it.
- On a phone or tablet, power-ups, the kill streak and the jetpack's fuel stand beside the move pad instead of under it.
- The line under your ammo names the button that fires a gun's second trigger: middle mouse, not right mouse, which aims. On a controller or a phone, which have no button for it, it only says what the trigger does.
- On a tablet, or a phone with Medium or Large buttons, the ammo panel no longer lies under the Weapons button; left-handed, Chat and Ping stand beside the minimap.
- In split screen the kill cam's box stands under the mode's line and clear of your health and rounds, and a player's number no longer lies on the scoreboard.
- With a controller the fire mode no longer shows the U key, which a controller doesn't have; in split screen each player's weapon hints name their own buttons.
- In a small window the kill feed, the map, the health panel and the weapon bar no longer lie over the score or each other; a long kill line shortens its names.
- While a character still loads, the plain shape standing in for them wears their team's colour, so a team mate no longer looks like an enemy for a moment.
- A match left while it still loads is let go at once; it used to take up the computer's memory for up to half a minute more.
- Fixed: bots lying in wait with a sniper rifle, or camping, no longer watch a wall: they turn to where they can see something, or crouch instead of lying down.
- Whoever steps off a map's open edge and lands on the hidden floor below it, with no way back up, is put back into play after about six seconds (Ravenscroft Hall's yard, Riot Junction and 15 more maps); before, they stayed down there.
- Signed in while our server can't be reached: your level and everything you unlocked stay, instead of showing as a new player's until the next visit.
- A Story mission won without a connection reaches your account as soon as there is one again, so your other devices have the next mission too.
- Custom Match has a new look: the map you picked stands large over the maps to choose from, the setup beside them in four tabs, and Change Mode opens a page with all thirteen modes: how each is won, the maps that play it, how a locked one opens. On a phone held upright it is one page to scroll, with Start Match always at hand. Everything you could set before is still there; Spectate is a box to tick now.
- King of the Hill: bots hold a hill from places round it when something solid stands on its middle, instead of pushing against it (St. Jasper's flagpole, Atomic Court, Halcyon Station).
- Fixed: bots no longer stand waiting at a bridge whose plank has crumbled when there is another way round.
- Fixed: climbing onto a wall that leans a little towards you stopped halfway when you stood right at it.
- Story: after a mission you come back to its sector's page with the next mission ready to launch, not to the main menu. The card after it offers Play again and Back to Story, whichever comes next already chosen.
- Story: the card after a mission says at its top whether you won or lost it, with the final score.
- Every other match's card says so too: Match won, lost or drawn, with the final score.
- The card after a match keeps its buttons in sight in a small window, however much it unlocked.
- Without a network, a weapon on that card shows a letter instead of a broken picture, as characters do.
- Fixed: walls of a building that stands at an angle no longer show a thin dark line where two of their blocks meet.
- Fixed: "Sentry up" and "… is full on your team" were shown to every player; now only to the one who built or asked.
- Fixed: the flash and the bullet streaks of a Heavy MG Turret and of the Gun Buggy's roof gun leave the gun's own barrel, for everyone looking on. They came out of the gun in the gunner's hands.
- New weapon: the Barrier Foam Cannon, a map pickup. It fires a glob of foam that swells into a waist-high wall and stops every shot, yours too, until somebody shoots it to pieces.
- The low walls along the roofs of brick, shop, plaster, hull, glass and neon buildings are solid now: they stop shots and hold a player lying flat, as they always looked. They are open where a ladder, a bridge, a plank or a lift leads onto the roof (Riot Junction, Neon Spire, Maple Court).
- Fixed: in a match without bots, friends who came by your invite link all landed on your side, with nobody to play against. The sides stay even now, and Breakthrough begins with your first friend.
- Fixed: with two or more players at the host's screen, a change of map could set them against each other, or leave one of them without a place, when a friend was back first. They sit down first now, together.
- Fixed: standing on a walkway behind a low rail (Express Lobby's, across the atrium) no longer says you are outside the play area and puts you back.
- Fixed: bots hear the guns of a tank, a hauler, an Armored Rover and a gunship as far as the same guns elsewhere. They never heard the first three, however close, and the gunship only from near by.
- Fixed: in Bomb, defending bots guard every site (a whole side stood at one), and bots stand still to plant and defuse, with the others covering. In Hostage Rescue, bots guard every hostage.
- Fixed: bots no longer stand for good beside a Gravity Inverter that a teammate crowds them toward. They wait a moment, shoot it and go on. They also walk away from one freely.
- Elimination: once a round has run half a minute, bots run for the nearest enemy left and keep to it. Few rounds end on the clock now.
- Fixed: on High graphics, smoke hides whoever stands in it. A fighter in a smoke grenade's cloud, a toxic cloud or a vehicle's smoke showed through it as a grey figure.
- Fixed: a damaged vehicle's light smoke is soft smoke. Its crew saw it as big see-through balls going up past them.
- Fixed: on High graphics, no dotted white line along the top of a wall with water behind it.
- Fixed: wide shallow water is clear, with foam along its shores and round what stands in it. At Shingle Point the water round and in the landing craft was a sheet of white foam.
- Fixed: with three or four players on one screen, the lower views sometimes had no health, rounds or frame for the whole match.
- Fixed: on the Characters page, Choose can be pressed in smaller windows and on tablets. At 1,280 pixels across and under it ran out of its panel and lay under the strip that turns the character; on a phone held upright, what a locked character asks for ran off the screen.
- Big rocks no longer show their dark spots as a repeating pattern (Medium and High).
- Fixed: on Medium and High, small spots of sun no longer show on the floor inside a closed room, where light slipped through hair cracks at the top of a wall.
- Two players on one screen: the clock, scores, players alive, the objective and the match's news stand once on the line between the views. Each view keeps its badge, minimap, kill feed, health and rounds, and the map button now steps through minimap, big map and nothing for each player.
- Three players on one screen: the same compact HUD as four. The fourth quarter has one map with an arrow for each of you and the objectives, the mode's goal, and the kill feed.
- Two players can play side by side: "Two players" in Options → Display and, while two play, in the pause menu. Automatic keeps top and bottom, and stands them side by side in a window more than twice as wide as it is high.
- Split screen: the other players' scopes have the first player's distance marks and each gun's own reticle.
- Fix: with several players on one screen, Player 1's health and objective markers stay inside their own view, and a scope's range marks fit the view.
- Four players on one screen: the clock, scores, players alive, the objective and the match's news stand once where the four views meet. Each view keeps a badge with the player's part (Rescue, Guard, their team), small health and rounds, and their own prompts and notices.
- Fixed: in MapMaker, a house with a gable or lean-to roof is closed under the boards at its ends, and a lean-to along its high side. One could look and shoot right through the roof there. A house already on a map is closed by the next change to it.
- Fixed: MapMaker names the key players press for doors, vehicles, hostages and ziplines: F, or the one you chose in Options. It still said E, which leans now.
- Fixed: MapMaker's palette shows every prop from its front. Boards, clocks, pictures, cupboards, wardrobes, washing machines and many more showed their back or their rim.
- Fixed: in MapMaker, a picked Style Pack's name can be read, in full when pointed at: Use theme stands under it now, not beside it. In a narrow window, This mode only above the cards is no longer cut off.
- Fixed: in MapMaker, taking a prop from Dress → Props no longer pushes the cards down under the pointer. Randomise stands above them from the start.
- Fixed: in MapMaker, a count of one reads as one: "the mover and the part it carries", "Settled 1 prop", "1 thing on it". They said "the 1 parts", "1 props", "1 things".
- Fixed: in MapMaker, what a thing's card or the Map card holds stays inside the side panel. Long lists (a building's Posts and Style, a prop's Model, the map's Ambience), a building's Name and the points of a moving build ran past the window's edge. A list too narrow for its choice says it in full when pointed at.
- Fixed: in MapMaker, the minimap and Tile View show a drawn building's walls, with its doors open, and its stairs, columns and crates. The walls showed as the floor of the level above, and level by level a building was one plain patch.
- Fixed: in MapMaker, opening another map lets go of the last one's things. Up to a thousand of them stayed in memory, out of sight, for as long as the page was open.
- Fixed: in MapMaker, with the levels above hidden, the wall over a window, a door or an arch is drawn with its storey. It vanished with the level above and left a gap up to the ceiling.
- Fixed: in MapMaker, a click with Select on a wall of a mirrored building shows the wall's card: where it is, its cover, what it is built as, and why it can't be changed there. No card came, and nothing said why.
- Added: MapMaker's Problems list names a pickup or a player start that lies under the ground, and how deep. A click on the line selects it.
- St. Jasper's Military Academy: the Sentinel Chapel is built anew, wide and tall: two stair towers with a winding stone stair in each up to the gallery, low aisles beside the nave, great coloured windows, and a hall, two rooms and a cellar behind the altar. The rocket launcher lies in the middle of the nave now.
- Added: MapMaker's palette has a great chapel in two set pieces: its front, a porch between two towers with a winding stair in each, and one bay to repeat, with pews, a gallery or an altar. Its parts come on their own too: the stair tower, two great coloured windows, a timber truss roof and arched double doors.
- Fixed: in MapMaker, the preview of a light (or of a set piece or structure with lamps) gives no light once it is put away, as the pointer leaves the map or you take another tool. It went on lighting the place you pointed at last.
- Fixed: in MapMaker, a building's card says when its ground floor hangs in the air: a room drawn from Level 8 up, or a structure placed on an upper level, with nothing right under it. It said so only of upper floors with their supports off.
- Fixed: in MapMaker, the question before a change of Structure theme says that "Keep current look" doesn't keep the frames of doors and windows in built walls: they take the new theme's trim.
- Fixed: in MapMaker, a change that can't be made is refused in a right sentence. "Can't building plinth: …" reads "Building plinth: nothing changed. …" now, and so for every name of a thing (Stair type, Weapon set, Clouds, a wall or a room you draw…).
- Fixed: in MapMaker, the first deep dig after a page is opened, or the first stroke of a paint the map didn't have yet, no longer shows the sky through the ground for up to a second.
- Fixed: a door or window off the middle of its wall turns with its set piece. On a copy turned or mirrored it stood on the wrong side of the wall's middle (no map has such a copy yet).
- Fixed: MapMaker's Mirror takes a door's opening along in a wall of loose blocks. The door went to its mirrored place and hung in the solid wall, the hole stayed on the other side of the wall's middle.
- Fixed: the ladder of the set piece Hatch Riser (Corner) leads up through its hatch. It faced away from it, and whoever climbed bumped their head on the floor above.
- The parked red pickup no longer has a real car maker's name on its tailgate.
- Split screen on High is lighter to draw: the second player's shadows take about half to three quarters fewer steps (45 to 74 % on three maps), and far trees no longer look too dark in that view.
- Fixed: a bullet hole in a walk, a road or a race track shows from close by too; it lay hidden under the road until you stood far off.
- Fixed: on a slow device your own shot sometimes showed no muzzle flash; every shot that has one now shows it at least once.
- Breakthrough: when nobody is left on one side, the screen says why the clock stands ("Nobody attacks: the clock waits").
- Breakthrough: whoever only watches reads who attacks and what happened, in no side's words; they read "Defend".
- Fixed: Breakthrough: coming back to a match while down with no reinforcements left no longer says "Out of reinforcements" when your return was already paid for.
- Fixed: on a phone or in a small window, the line that says when you are back ("Down: back at the next wave") stays on one row and no longer lies behind the box that says who you watch.
- Fixed: bots no longer run or sidestep off the edge of the map when they dodge a grenade or fight beside it (Void Yard most of all).
- Fixed: guns that launch what they fire (rocket and grenade launchers, the Nailgun, the Plasma Rifle, bows and more) are now seen and heard when others fire them: their gun flashes, sounds and kicks once a shot, and bots hear it. You hear others fire the tank's cannon, mounted rockets and the speeder's blasters too.
- Fixed: Stormvolt Blaster: you now see, hear and feel all three bolts of your own burst; only the first showed.
- Fixed: on open maps you could start a life right beside an enemy, in full view: when the best starting places were all in somebody's sight, the game gave a worse one that it had never checked. Now it checks on down the list.
- Fixed: bots now find their way up every spiral stair, MapMaker's own too. On about one in ten they had none, depending on where on the map the stair stood.
- Fixed: bots on Express Lobby hopped on the spot behind the rails of the lift shafts. They climb over to the ladders now and fight on the upper floors too.
- Fixed: in split screen, the trees outside the map are drawn in full, with their shadows, for every player who stands near them. They were the flat far ones unless Player 1 was near too.
- The rocks and fallen logs past the edge of 24 maps are our own now: stone, snow and sandstone in place of lilac blocks and red boxes.
- In split screen the props past a map's edge are drawn in full for the player standing by them, not only for the first player.
- Fixed: Zombies and Horde: a wave could never end, because one of its enemies had risen outside the walls with no way in. They rise only where they can get to you, and one that gets lost comes up elsewhere.
- Fixed: after you win a map in Story, the card shows the look the Story list promised, not the character's usual name and picture.
- Fixed: a match in which you down more than 500 enemies (a long Zombies match) counts in your career, up to 500 of them. Signed in, the whole match was lost.
- Fixed: the ring under a gun waiting on the map no longer sinks into the floor each time the gun bobs down.
- Fixed: every match on Medium or High left one small picture (the clouds' shade on the ground) in memory until the page was closed.
- Capture the Flag and Fort Wars: overtime shows each side's flag time, which decides the match if nobody captures.
- Split screen: every player now sees their own kill streaks and healing; only Player 1 did.
- Fixed: in Zombies and co-op a squadmate's radar (UAV) now shows on everyone's minimap, and their Counter-UAV no longer jams yours or reads as an enemy's.
- Split screen: every player now sees the match's messages ("Time's up: last round", overtime, the barrier coming down); only Player 1 did.
- The respawn key does nothing for five seconds after an enemy last hit you, in every mode: it took the kill from them. Press it then and the screen says how long is left; a hit on the vehicle you are in counts too. Stuck and not under fire, it works as before.
- Fixed: if you hosted a match signed in, left it to a friend and came back, your place, score and wait are yours again. You came in as a new player, in play at once.
- Fixed: reconnecting no longer brings you back from a death. If you fell and then left while spectating, or stayed away until your place was given up, you return to your side and wait for the next round, wave or respawn, even if the match's host has changed. Spectators who reconnect get their score back.
- Fixed: when a match's host leaves, more of the match goes on where it was. Fort Wars keeps its forts, phase and cycle (it started again on an open field), Zombies its wave, King of the Hill its hill and Elimination the round's number, and whoever is out in Breakthrough stays out.
- Fixed: Spectate and then Join game no longer brings you back from a death: in Elimination, Bomb, Hostage Rescue and Zombies you wait for the next round or wave, elsewhere for the respawn time; in Breakthrough it costs a reinforcement, or with none left a standing bot's place.
- Fixed: in Zombies, Spectate and then Join game no longer brings a fallen bot back each time.
- Fixed: Breakthrough without bots: when one side is left empty the clock now waits and the reinforcements stay as they are (leaving and joining again filled them up). Once they are spent, the defenders win after ten seconds with nobody attacking.
- Fixed: Breakthrough without bots: whoever left the attack and came back while the round still waited for a player on the other side could cost it a reinforcement before it began.
- Fixed: Breakthrough: switching to the attack once its reinforcements are spent no longer brings it an extra player and leaves the defence a bot that never comes back.
- Fixed: when the host left between rounds of Elimination, Bomb or Hostage Rescue, the side that had just won got the next round too; the new host now starts that round with everyone in it.
- Fixed: when a match's host leaves, everyone keeps the grenades and underbarrel rounds they had: no refills, and none lost. A second pistol, a worn shield, a jetpack and a glider come along too.
- Fixed: a player who loses the connection keeps their place for 60 seconds, also when the host leaves meanwhile. The next host kept it for two minutes more, and without bots the others waited for as long.
- Fixed: on a map with a co-op mission, the mission's end no longer ends a team match, a deathmatch or a Zombies game played there.
- Split screen: while you wait for the next round, wave or respawn, your own view says so (only the first player had the line, across the whole screen). Come in during a round and it says "You join at the next round".
- Fixed: the final scoreboard covered the line that says who won and why; now it stands at the top of the board, a draw too, also with several players on one screen, each of whom sees their own row; and turning a phone during the vote no longer leaves the card over it.
- Fixed: "Waves survived" ran out of its box on the results card.
- Fixed: on a slow computer the results card could take the final scoreboard's place for the whole vote on the next map; the board stays up while everyone votes.
- Fixed: Breakthrough said "Out of reinforcements" to an attacker who was about to come back.
- What a match unlocked for you is in sight on the results card on a phone and with the map vote up, up to five things at once.
- Fixed: Roulette: a third kill that landed just after your own death promised a pick of three characters that never came; now you choose for that respawn.
- Fixed: Zombies no longer rise in closed rooms upstairs that they can't leave (Sandgate): the whole wave comes for you, so the waves press harder there.
- Fixed: on some roofs, rocks and yards the "outside the play area" warning came or stayed away by who had stood there first; now a spot with a way back never counts as outside because of somebody else.
- Disc Arena: the knock-offs to win follow the number of players (20 with 6, 30 with 12). They were 10 for everyone, over in two minutes.
- Bomb and Breakthrough: pressing Use at a bomb a bot is already defusing now makes the defuse yours, with the time the bot has done. Your press did nothing. The same goes for planting in Breakthrough.
- Fort Wars: level after the last combat phase, the match goes to overtime as in Capture the Flag (the next capture wins, then flag time, then kills). It ended in a draw.
- Breakthrough: taking a sector now brings back the attackers who fell after the reinforcements had run out, in the order they fell, one new reinforcement each. They stayed out for the rest of the round.
- Bomb and Hostage Rescue: when the match time runs out during a round, that round now plays to its end before the match is decided. It was cut off, even with the bomb about to blow.
- Fixed: a dedicated server keeps the number of players it was set to (`BOT_FILL`) when the map changes. The second map went by the first one's team sizes: 96 players became 16, and a server set to have no bots got 16 of them.
- MapMaker: a map's file keeps its sections in one order, so a file saved after one small change (a walk's point moved, a set piece placed) differs from the last only where the change is. It had moved the whole section to the end of the file.
- Elimination, Bomb and Hostage Rescue show the round's own clock beside who is standing; Elimination says once who a round goes to when it runs out.
- King of the Hill: a side is announced once it has kept the hill for a moment, not at every change of hands, and the side holding it is told when it is contested.
- The minimap and the whole map show the hill, both flag bases and a flag that is away.
- Fixed: words that didn't fit the mode: Disc Arena counts knock-offs and Roulette points, one kill's Roulette bonuses share a line, Zombies ends with the wave that overran you, and the first death's tip says when you wait for the next round.
- Fixed: Bomb, Hostage Rescue and Elimination: the line at a round's end says what decided it (defused, exploded, rescued, time), and at half the new round's line says which side you are on now.
- Fixed: Breakthrough: the announcer says "Attackers win" when the attackers break through (it always said "Defenders win" in a one-round match).
- Fixed: Capture the Flag and Fort Wars: carrying their flag while yours is away, the screen says to get yours back first instead of "Take it home!".
- Phones held upright: the main menu scrolls, so everything on it can be reached.
- Fixed: on a phone or in a small window the menu's messages (a lost host, a map that didn't load) stand on a panel of their own instead of across the maps and buttons; tap to close.
- Fixed: on a phone, a finger pulled to the right in the menus or the pause menu no longer leaves the game; the browser took it for its way back.
- Fixed: in the app on an iPhone's or iPad's Home Screen, held upright, the menus stand between the clock and the home bar; before, their header lay under the one and their last line under the other. With the phone on its side the Bots window keeps clear of the notch.
- Fixed: Esc in the Bots window closes that window alone; after a press on its empty ground, Clear list or starting from a set, it left Match Setup and the window stayed.
- Fixed: five characters nobody could earn can be earned now, in Zombies: Chilly Flakes and Inspector Bigotes for 250 and 1,000 enemies downed there, Cpl. Tinwhistle, Blix Orrin and Dog Tag Doyle for 3, 10 and 25 finished matches. They asked for wins in Zombies, which nobody wins, or for Horde, which isn't in the menu. What you did in Zombies before counts.
- Fixed: with several players on one screen on Low and Medium, each view has its own softly darkened edge, the same for everyone; one edge lay over the whole screen, so every view was darker on its outer side.
- Fixed: the shower's curtain and the small houseplant's leaves are there from behind too (they were drawn on one side only).
- Fixed: ten of our own pieces had faces turned inside out: the Pediment's roof slopes (Capitol Mall), one shoulder of the Ornate Arch and the Market Canopy's cloth tips (Qasr Medina), the landing craft's port side, the temple banners' points, the gilded eagle's wing, the amphorae's handles.
- Fixed: running exactly along the corner-to-corner line of a floor no longer stops you dead on open ground until you turn or let go; it could happen right after a spawn, with two movement keys held.
- Fixed: in MapMaker, the whole sky no longer blinks grey when a stroke digs the map's lowest ground (every deeper stroke of a pond did it), and what stands past the map's edge no longer looks lighter for a moment after a stroke there.
- Fixed: in MapMaker, the cliffs, forest, skyline, fence or shore outside a map now follow when you sculpt the map's edge, or move or raise the sea there; they stayed where they were until the map was opened again.
- Fixed: a shot or swing made at the very moment you switch to third person now shows on your character.
- Fixed: the Crossbow, Scorpio Carbine, Harpoon Bolter, Heart Taser and Repulsion Cannon no longer show a gun's muzzle flash when they fire.
- On Medium and High, a pickup casts its shadow only when a player is within about 20 m, so maps with many pickups draw far less into the shadows each frame (most in split screen).
- Fixed: shop, office and station fronts on 14 maps (Riot Junction, Diamond Park, St. Jasper's, Neon Spire, Halcyon Station and others), and the city round six more, are no longer drawn inside out: they catch the sun, no longer turn black on High, and the neon and orbital ones show their outside.
- Fixed: in split screen, player 1's knife swings, punches, kicks, throws and shield plants now show on their character for the other players on the screen; in third person, player 1 sees them on their own character too.
- Fixed: in MapMaker, the Structure Designer's Save writes the structure as you see it there. A roof chosen there went back to the old one, a new name was lost, and props ended up in the wrong place when you had turned the structure.
- Fixed: in MapMaker, a mirrored copy of a structure stays where it stands when you change the structure. It moved, by 8 m or more, when the structure got wider or narrower.
- Fixed: in MapMaker, the Structure Designer says so when you place something a structure can't hold (a pickup, a tile, a loose block); it took it, and Save left it out. A structure pasted there keeps its props and lights, and drawing a room no longer turns a mirrored structure over.
- Fixed: in MapMaker, a building in a style of your own (My styles) keeps it when you delete or explode something else, copy the building to another map, place or update it from My structures, or save it in the Structure Designer. It went back to the theme's look. A building that has already lost its style is now listed among the map's problems: pick the style and click the building to put it back.
- Fixed: on Iron Coast, the shore past the map's east and west sides meets the map's edge with no gap to see through, and the dark slab over the trees by the beach is gone.
- Fixed: MapMaker no longer uses a little more memory with every edit (moving a set piece kept its old walls until the page was closed).
- Fixed: in MapMaker's Structure Designer, moving the structure about (arrow keys, a drag) no longer moves its copies on the map when you save. One arrow step moved each of them 8 m.
- Fixed: in MapMaker's Structure Designer, a structure you turn, mirror or move takes its props and lights along. They stayed behind, and Save then put them in the wrong place on every copy.
- Fixed: in MapMaker's Structure Designer, a plinth raises the structure and what stands on its floor, there and on every copy when you save. It sank into the ground. A crate in front of a building stays on the ground when you give it a plinth on the map, too.
- Fixed: in MapMaker's Structure Designer, Test structure starts you at the first door of a structure you turned or mirrored there, too. It started you at another side of it.
- Changed: MapMaker's Structure Designer no longer shows the rows that belong to one copy on the map (where it stands, its ground, mirror and turn, breakable walls); its Save never took them.
- Fixed: in MapMaker, the Structure Designer says so when you want to shape or paint its ground or change a map setting there; it took it, and Save left it out.
- Fixed: in MapMaker, a building on a plinth and one with a basement don't join any more: it says to set the Plinth to None first. Joined, they took no further change, or lost the plinth without a word. Paint on a building joined so before says it too.
- Fixed: in MapMaker a room drawn above a house (two levels up, or right over a linked or mirrored copy, a set piece or a tile) no longer sends its posts down through it: it stands at its own level, and the hint says so. "Supports here" on its card puts posts under it. Over open ground, a street or a terrace it still stands on posts.
- Fixed: in MapMaker, buildings joined by a room, a floor or a preset stand on the plinth when any of them does, whichever you drew first. The plinth, and the paint on its base, went without a word unless that building came first.
- Fixed: in MapMaker, the posts under a storey that hangs in the air stand on the roof of the room under them in the same building. They went down through that room; beside a taller house, and beside a building on a plinth, they ended in the air. A building saved before keeps its posts until you change it.
- Fixed: in MapMaker, the Build tool says when a building is mirrored, and how to go on: press M to turn it back, or open it in the designer. It told you to move the building, or found none there; a window pointed at its wall could end up loose in front of it; and Edit in place opened although it could change nothing.
- Fixed: in MapMaker, Paint says so where a part of a kit piece has its own finish (Temple Terrace's stone, a facade's cladding, a sash window's frame). It took the paint and showed it on its card, and nothing changed. Alt+click there picks that finish up.
- Fixed: in MapMaker, painting a building that can't be changed where it stands (you raised the ground under it, and it went up into a platform on the next level) says why, and so does a right-click there. They did nothing, without a word.
- MapMaker: "Save as my style…" says before you save what a style of your own can't hold: a building in a style that gives trim, posts of their own look or other materials on the upper storeys loses them as you save (Undo brings them back). They went without a word.
- Fixed: in MapMaker, a structure you export takes the styles of your own it wears along in its file, and Import puts them into My styles. It came out in the theme's look in the other browser.
- MapMaker: deleting one of My styles names the structures in My structures that wear it; without it they take the theme's look on another map.
- Fixed: MapMaker's Ramp tool says when a ramp is walkable for players but too steep for bots (over 36°); it promised bots up to 50°.
- Fixed: on a server with more places than the map's team sizes (Frost Basin set to 48 v 48, say), one player joining or leaving no longer replaces most of the bots; only the one bot makes room or comes back, and the others keep their lives and scores.
- Fixed: a player who takes the place of a bot sitting in a vehicle appears at their own start at once; they were drawn gliding there from the vehicle's seat for a quarter of a second.
- Fixed: a friend joining a game you host in your browser is no longer thrown out now and then just as they get in ("lost the connection to the host").
- Fixed: joining a game whose host runs an older version now shows the host's own cover and ground, so what you hide behind and stand on is what the host plays.
- Changed: MapMaker's palette, Dress room and the Style Packs offer our own pieces and no longer the older ones by Kenney and Quaternius. The ten headings that held only theirs are gone (the five plain Sci-Fi ones, Pirate & Coast, Castle & Siege, Survival, Ruins, Dungeon). A map that has any of it opens, plays and can be edited as before.
- When a game's map has something new that your open page doesn't know yet, the menu now says to reload the page, at once. Before, it said "invalid map", or tried again for a minute or two.
- Fixed: players no longer start on top of each other when a side has more players than free spawn points (Pantry Raid's Capture the Flag at every start; now and then on 28 maps with twelve a side; servers filled past a map's team sizes).
- Fixed: the tall buildings of the city outside six maps (Apex Ring, Serene City, Capitol Mall, Diamond Park, Express Lobby and Mercy Ward) are lit by the sky and the sun again; on High they stood there black, by day too. And an electric fence's warning sign shows its bolt from both sides.
- Fixed: on High and Medium, thin lines of sunlight no longer come through solid walls into rooms where a ledge, sill or other trim meets the wall outside.
- **No pale rim round painted parking bays:** where a painted ground meets another, its soft edge now carries on its own pattern; the bays at St. Jasper's had a light band about a metre wide all round them.
- **Bots no longer get trapped behind a jump:** a bot that came back to a jump it had just made was counted as held up there, and the jump was then closed to every bot for the rest of the match. On Iron Coast that shut the only way out of a sunken floor, and bots piled up in it. And a bot that falls short of a jump counts as one miss: every hop it made down in the gap was a miss of its own, and three misses shut the jump too.
- Fixed: in MapMaker, a door in a wall one bay long, such as that of a small room walled off in the corner of a bigger one, can be built. It failed, or left a map that could be neither drawn nor saved until you undid it (with some posts a slit, a window, an embrasure or a round arch did it too).
- Fixed: a new round (Elimination, Bomb, Hostage Rescue, Breakthrough, each Fort Wars phase) starts everyone at their own spawns; part of a team could start far forward, where a teammate had finished the round before.
- Fixed: in MapMaker, placing one more copy of a set piece of your own no longer changes the copies already on the map when your library has another version of it: the new one is this map's version, as its preview shows. **Use your library's version** changes every copy, as a step of its own.
- **Out of the pool by its ladder:** a ladder standing in deep water (a pool's) can be climbed straight from the water (St. Jasper's pool, Saltmarsh Harbor's docks); bots no longer stay stuck there.
- **Jump swims up from the bottom:** standing on the bottom of deep water, jump now takes you up; before, you could not leave the floor and drowned (Iron Tide's sea, Saltmarsh Harbor).
- **No more torn ground round a basement open to the sky:** the ground by the edge of a basement room's roof at ground level (St. Jasper's, by the chapel) meets the roof instead of hanging over it with a light gap.
- Fixed: Halcyon Station, Obsidian Orb and Void Yard (the starry skies) no longer leave about 8 MB of graphics memory in use after each match with glass or wet paint, until the page was closed.
- Fixed: MapMaker no longer warns that a rule listening to **any** button, zone or door needs one picked, nor that the buttons and zones it listens to are unused.
- Fixed: a thin dark line no longer flashes between a window and a door, or any two wall pieces side by side, as you walk past.
- Fixed: the first shot that cracks a window no longer makes a short stutter; that work now happens on the loading screen.
- Fewer short stops when characters holding pistols come into a match: the game measures each kind of character's hands once, not again for everyone who looks the same.
- Fixed: on High, seeing a pool for the first time in a match, the first bullet hole in a wooden prop, the first burning patch, the first vehicle to blow up, the first weapon dropped by a fallen player, the first shield planted and the first rocket fired no longer make a short stutter.
- Fixed: leaving a match while it was still getting ready no longer leaves about half a megabyte of pictures on the graphics card each time, until the page was closed.
- Fixed: a quick message from a player whose place a bot had taken over for being idle now brings them back and goes out (it was lost unless they also moved or turned).
- Two new teams for Random teams: **Grove** (emerald, GRV, a leaf) and **Coral** (soft pink, CRL, a branching coral); with the Red-green or Tritanopia Colour vision setting, Random teams now gives up to seven teams colours that read apart.
- Fixed: computer-run enemies with a short-range gun (Gunners, Pirates, Boglurkers) now close in to fight; they used to hide too far away to hit anything.
- St. Jasper's Military Academy: the ring of pirate flags round the drill field is gone, with the big one that hung in the air and the ones left standing in the street; one tall flagpole now flies over the middle of the field, on its stone base. The map's menu picture shows the campus as it is now.
- St. Jasper's Military Academy: trees, shrubs and lamp posts no longer stand in the middle of its walks and roads, the armour by the flagpole lies on the ground instead of hanging in the air, and the bare white edge under Wexcombe's street wall is gone.
- St. Jasper's Military Academy: the walks go round the low curved wall and keep clear of the halls' front walls, grass no longer comes up through the floors by DeVarne's north stair and in the gym's front hall, and the pool stair's outside door has a doorstep, so bots use it too.
- MapMaker styles can give buildings a **frieze**, look only: a patterned band from the door head to the ceiling, outside and repeated inside, its pattern starting whole at each wall (no shipped style uses it yet).
- Third person: a character's gun now kicks back and up with every shot (the shoulder and upper body go with it; a pistol, a rifle and a shotgun each kick their own way, a burst builds up to a limit, and it settles within about a fifth of a second). Only the picture changes: aim, recoil and where rounds go are as before.
- Fixed: from far away, hedges, bushes and wide trees now stand as high as they do close by; they were drawn too low and off the ground, so a player behind a hedge could be seen from afar while the hedge still stopped the shots.
- Fixed: your own character now plays the firing motion with each shot, as other players' characters do, in third person and as the other players of a split screen see it (it never did).
- Fixed: bots with a Katana, a spear, an axe, a bat, a shield or another one-strike-a-press melee weapon now keep striking in reach (they struck once, then stood still holding the button).
- Fixed: set pieces with a stair open to the sky now have a roof over it: the Pool Locker Wing (the stair up to the gallery), the Chapel Narthex, wide (both spiral stairs) and the Chapel Narthex at two storeys.
- Fixed: the Pool Locker Wing's stone corner column stands on the ground (its lower half was missing).
- Fixed: the Pool Locker Wing's outside walls and the Gym Front's two side walls are the gym's dark brick; they showed patches of the orange brick kept for indoors.
- Changed: the wall under the Pool Locker Wing's stair, beside its way in, is brick like the walls round it; it wore the floor's terrazzo.
- Fixed: the two-storey library set pieces are plaster indoors from floor to roof upstairs, and the Faceted Hall End's spiral stair is stone; the outside's roof shingles no longer show round the windows, in the corners or on the steps.
- Fixed: a building's brick, shop or plaster front (the Facade option) no longer shows its hollow inside, in a strip 32 cm wide, where it ends beside a plain wall, or through a gap before its corner column beside a yard or a street (Riot Junction, Hollowmere Manor, St. Jasper's gym and seven more maps).
- Fixed: at a building's corners the parapet of a front from the Facade option (brick, shop, plaster, hull, glass, neon) no longer has a notch in it: the corner column goes on past the roof line (Riot Junction, Halcyon Station, St. Jasper's gym and nine more maps).
- Fixed: the small leaded windows of the Gable Annex and the Small Stucco Wing show their glass; the stucco stood in front of it.
- MapMaker: the Stair End Bay (3 floors) can have windows in its end wall (option **End front**): on every floor, in pairs, or over the lobby's door only. The one with the roof stair has the paired set too.
- MapMaker: the Basement Stair Bay can end a hall (option **End**, Stone wall): a stone wall with a round-arched doorway to the outside.
- MapMaker: the Gable Annex's bare west wall can have a blind stone arch or the tall leaded window of its other side (option **West wall**).
- MapMaker: when the browser refuses a Save, the message now says whether your changes are safe in Open… as a draft, and after a refused Save as a copy, that you're now editing the copy.
- Fixed: small and large bots now throw grenades and smoke, and shoot a Gravity Inverter in their way, as accurately as medium ones (they aimed from a medium body's height).
- MapMaker: a big map shows an edit sooner. On St. Jasper's (some 5,000 pieces), undoing the Save of a structure with ten linked copies, or doing it again, takes about half as long as before; with one copy, or moving a set piece, about 40% less.
- Fixed: in MapMaker, dimming a light made its room brighter, because the old light stayed on. A light you change, delete or hide in the outliner now goes out at once, and so do a higher level's lights when you go back down.
- Fixed: in MapMaker, a ceiling light no longer hangs a few centimetres under its ceiling after you go up a level (until its next edit).
- Fixed: a thin bright upright line no longer comes and goes in the sky due west (strongest at dusk).
- Fixed: split screen: a map's indoor sound (a hall, a cellar) plays when any player is inside, not only the first; one inside and one out hear a doorway's mix of both.
- Fixed: in big matches (more than 40 bots), bots waiting to respawn no longer take thinking time from the ones still fighting, which could answer a tick late while many were down.
- Fixed: the first gun put in a hand during a match no longer makes the game build a shader for it on the spot, which could cost a slow frame on Medium and High.
- Fixed: in MapMaker, linked copies of a structure that touch each other: painting "This surface only" colours the part you click, on every copy (on one of the two, most clicks coloured another part or nothing), "Keep current look" keeps the look of every part, and "Explode to tiles" no longer puts the wall they share there twice.
- MapMaker's Paint card says what a right-click really takes off. On a building or piece painted "Across the piece", "This surface only" had promised "resets to the style" and then did nothing; now it says so, and which setting resets it.
- Fixed: in MapMaker, after a theme change with "Keep current look", the first click with Paint on a building now shows (it took two), Reset gives a part the new theme's look where the old theme has no style of its own, such as Prototype (it did nothing), and "Clear its paint too" clears the building at once, every linked copy with it.
- Fixed: in MapMaker, a theme change with "Keep current look" keeps a building's columns, ledges and skirting too, not only its materials. The Structure Designer opens such a building in the look it has on the map, and a style or Materials you choose there show on every copy; "Save as set piece" saves it in that look.
- Fixed: in MapMaker, after a theme change with "Keep current look", drawing a room between two buildings (which joins them into one) keeps the second one's look too: its walls, floors, ceilings, posts, stairs and decks turned to the new theme's.
- Fixed: in MapMaker, after a theme change with "Keep current look", a structure changed and saved in the Structure Designer (or updated from My structures) keeps that look on the right walls, and the designer shows it.
- MapMaker: with the Paths tool, Shift-click right beside another path's point now puts a point in the path you are editing (it picked the other path).
- Fixed: in MapMaker a room or a building can be longer than 64 m (16 bays). Before, dragging a Room past that, or joining rooms into as much, showed no ghost and built nothing, without a word.
- MapMaker: a building bigger than a map can hold (over 256 m from where it was started, more than 8 levels up or down, more than 1,024 parts) is now refused with the reason. It used to be built, and the map could then not be saved until you undid it.
- Fixed: in MapMaker the Room tool's hint no longer says that supports carry a room down where it stands at its own level with none (32 m up or higher, or drawn apart from the building you are editing in place).
- Fixed: in MapMaker, after a theme change with "Keep current look", a Plinth chosen on the building's card (or changed, or taken off) no longer gives walls, posts and ceilings each other's looks.
- Fixed: in MapMaker, paint on a roof stays where you put it when you draw a room against the building or take a bay off it. The colour of one side of a flat roof's parapet moved to another side, and a gable with a room added to its west or south lost its colours. A side of the parapet you left out stays the one left out.
- Fixed: in MapMaker, several changes in a row to a structure that is also in **My structures** now all stay, on the map and in the Structure Designer. Each change used to start from the version saved in My structures and undid the ones before it.
- Fixed: grass and dirt no longer come through the middle of walks and roads on uneven ground (St. Jasper's, Iron Maw, Sandsweep, Backwoods).
- Fixed: a walk or road that runs on under a floor no longer shows through it from a few metres away (St. Jasper's porches, a tunnel on Iron Maw), and where two roads cross, the lower one's painted lines no longer show through the upper one.
- Fixed: in a match, walks and roads end at the edge of a floor they run in under, so nothing of them shows through it from far away either (St. Jasper's main gate, Iron Maw's tunnel).
- Fixed: a road through a tunnel ends at the tunnel's mouths. It climbed the banks beside them and stood across the entrance like a wall of earth (Iron Maw's south rim, where you could always walk through).
- Fixed: in MapMaker, blocks show a new Structure theme at once, and a light, a portal or a team's vehicle its new colour; they kept the old look until something else about them changed.
- Fixed: in MapMaker, a prop standing on a floor no longer sinks into it when you move it sideways (18 cm on most maps); it keeps its height, goes to the ground outside the door and stands on the floor again back inside.
- MapMaker: a block can be made as thin as 5 cm by hand (its width or depth; it stopped at 20 cm unless it was glass), for partitions and panels.
- Fixed: no thin bright line of sky shows any more under the land where a map's own ground ends (St. Jasper's, Iron Maw, Step Temple and others); in MapMaker the land outside now follows when you sculpt or paint the map's edge.
- **Matches no longer pile up in memory:** each match played from the menu stayed in the browser's memory after you left it, until the page was closed; it now goes with the match.
- Fixed: a match left while its characters were still loading no longer keeps its memory for up to a minute and a half.
- Fixed: a match left while its graphics were still being prepared no longer stays in the browser's memory at the menu; it stayed until the next match ended.
- Fixed: in Story, a match won after **Play again** now counts: the map is won, its character unlocked and the next map open. Only a win on the first try, or after the host's Restart, did.
- Fixed: MapMaker, opened again after a Save with an edit right before or right after it, could say a newer save was in your maps when it was your own, call saved changes unsaved, and list that save as an unsaved draft in Open…. Drafts left like that now go by themselves.
- Bots no longer stop dead at a Proximity Mine: they walk over their own side's, and go round an enemy's or shoot it from outside its blast when nobody is there to fight.
- Fixed: a Story match now ends on its own card and waits for you, instead of a vote that led out of Story to another map.
- Fixed: when the vote for the next map is up, it no longer covers the buttons under your XP (Play again, Menu and the others) on laptops and phones.
- Fixed: with several players on one screen, the card after a match, the awards and the vote for the next map stand over the whole screen (they were cut off at the first player's view, buttons and all).
- Fixed: when the match's last hit is the one that downs you, "Downed by…" no longer stays over the results and into the next match (in Zombies alone, that was every match).
- Fixed: MapMaker no longer keeps the trees of a forest border in memory after it is redrawn or another map is opened.
- The buildings past a map's edge wear real walls again, brick, dark concrete and office windows with glass fronts, instead of the theme's plain blocks, warning stripes and black walls (19 maps; no brick on neon maps).
- Fixed: a picture that fails to load (one lost request was enough) no longer leaves a wall, the ground or the whole horizon in a red and black checkerboard until the page is loaded again: the game asks for it again, shows plain grey if it still doesn't come, and puts it in as soon as it does.
- Fixed: one lost request no longer leaves the sleeves on your own arms in the wrong colour for the rest of the visit (in split screen, in a vehicle's seat, or with First person set to Arms only), or a match without its quicker drawing of the level.
- Fixed: a character whose model didn't download at first (a lost connection) stood there as a plain capsule until the match ended, and you were offered a crash report; now it comes a little later. Creatures and your own arms too.
- Fixed: a gun, vehicle, pickup or piece of the map whose model didn't download at first (a lost connection) stayed missing until the match ended, so you bumped into walls and crates you couldn't see; now it comes a little later.
- Fixed: a character holding a Spear in both hands now has the front hand on the shaft, as other players see them and in Character Select; it used to float about 11 cm beside it. A few with very short arms (Axel Gainz, Gorilla G) still don't quite reach it, and fourteen (Chilly Flakes, T-350 and others) hold it as before.
- Fixed: a fighter killed with a power-up on, or just after coming into the match, no longer lies there glowing.
- Fixed: Overdrive's gold on a fighter swells slowly, as it was meant to (it stood still), and the blue of the spawn shield no longer goes out on a fighter who picks up a power-up under it.
- Fixed: a fighter killed while cloaked or in Phantom is seen to fall and lies there solid, instead of nearly invisible, and the next one with the same look is drawn properly.
- Fixed: a crack like a shot window's stood in the air at the middle of every map with glass, and half a bullet hole at the middle of every map, from the first second of a match.
- After an update of the game only what changed is loaded again. Until now it was every model, picture and sound, about 80 MB for a match on St. Jasper's.
- Thirteen maps with a weapon set of their own (Market Town, Pantry Raid, Frost Basin …) have 4 to 10 MB less to load: the guns the map was built with, which nobody in the match can get, are no longer fetched.
- Getting into the first vehicle of a match hardly halts the picture any more: its cockpit is ready by then.
- On a slow machine a match starts sooner: the pictures still coming in no longer wait for frames nobody sees behind the loading screen.
- A match has a fifth to a quarter fewer shaders to build while it loads, and its first shot, grenade, parachute, burning fighter, burnt-out oil patch or dropped molotov can no longer make the picture catch.
- Fixed: a grenade that lies in the shade is no longer lit as if it lay in the sun (Medium and High).
- Fixed: in a creature's skin the gun floated in front of you without hands in first person.
- With several players at one screen, everybody's scope now sways and can be steadied, as the first player's always could.
- With several players at one screen, everybody now looks through the glass of a 2× optic or the Battle Rifle's scope when they aim; players two to four only had the plain sights.
- With three or four players in a small window, a long message no longer covers the health and rounds of the lower views.
- On a controller you hold your breath through a scope by holding L3, standing still too; before, it only worked while walking. The scope says L3 there instead of Shift.

## 0.12.0 (2026-12-21)
- Fixed: a far-off player's muzzle flash no longer goes missing when they fire just as their gun is being swapped or loaded on a slow frame; it now shows once, no brighter or longer than before.
- Fixed: match setup's **Random teams** now leaves every card a team of its own to roll to, so a card's Random right after it no longer lands on a colour or team group close to another card's (up to six teams; five with the red-green Colour vision setting).
- MapMaker styles can give buildings two weathering bands, look only: rising **damp** a little darker on the wall's own finish up to 0.6 m over the ground, fading out at the top, and a faint broken **salt** line just above it (no shipped style uses them yet).
- Fixed: a match's on-screen cues (the hold ring, charge bar, low-health and night-sight edges, "Click to fight") no longer stay hidden in the page after you leave it, one set per match.
- Fixed: bots facing an Inverter mine in their way now shoot it with any gun that can (Plasma Rifle and other projectile guns from a safe distance, and the Railgun, which they now wind up), instead of standing still in front of it; King of the Hill bots on maps like Halcyon and Twin Spires spend far less time idle.
- Fixed: rain under a roof: in split screen each player's view now fades the rain by their own roof (it followed the first player's), and on Low the rain is heard quieter under a roof as on the other settings.
- Fixed: joining a game on a newer map format from an older page now says so in one sentence ("This game runs a newer map format (v79; yours reads up to v78). Reload the page to update, or pick another game.") instead of saying it twice. Dedicated servers say it the same way from their next update (the line is shared code).
- MapMaker: on a set piece of your own, **Use style role** (inspector, "Edit the piece: every copy") turns a material the piece wears as itself into a role (Stone, Trim, Floor…), so every copy in the map follows its style; paint on one copy's part still wins.
- MapMaker: on a set piece of your own, **Make option** puts the ticked parts under a new option, On by default, that each copy's Options row can switch Off (removable ornament in one switch).
- Fixed: matches whose mode shows a status line under the score (Fort Wars, and other objective modes) no longer stay in memory after you leave them (60 MB or more each in our tests).
- Fixed: standing in a room whose only way out is Breakable Planks or a breakable wall no longer counts as outside the play area, so you are no longer moved through the planks after a few seconds.
- Fixed: in team modes, two teammates respawning at once beside the same teammate no longer appear inside each other; each gets a place of its own (when every place beside them is taken, as before).
- Fixed: an objective marker on a moving platform (the mover, or a block or prop it carries) now follows the platform, on every player's screen, instead of staying where the platform was placed.
- Fixed: rounds no longer skip off dirt, sand and other soft ground: a shot into the terrain is made of the ground it lands on (soil never ricochets), as its impact already showed.
- Fixed: on High, the first time a tree, a building or a player passes in front of the sun no longer makes a short stutter while the sun shafts get ready for it; that work now happens on the loading screen.
- Fixed: on Medium and High, moving or turning after standing still for a second no longer makes a heavier frame that draws every building's and tree's shadow again (a small stutter).
- Fixed: a logic rule no longer misses the event its IF is true for after hearing more than 30 events in a second with the IF false (a counter rule waiting for a variable to reach 31 or more, counted at once, never fired). A rule still fires at most 30 times a second.
- Fixed: split screen at High: the second player's view no longer shades sunlit walls (they read about half as bright as in the first player's view).
- **MapMaker: a new ground, Red Clay.** Dry cracked red clay for Ground paint (offered first on Desert, Moorland and Woodland maps); it plays as dirt underfoot and under fire.
- **MapMaker: a new ground, River Silt.** Smooth, dark, damp river mud for Ground paint (offered first on Desert and Moorland maps); it plays as sand underfoot and under fire.
- **MapMaker: a new ground, Rippled Sand.** Wind-rippled sand for Ground paint (offered first on Desert maps); it plays as sand underfoot and under fire.
- **MapMaker: two new Tile finishes, Jade Stepped Band and Lapis Fan Tile.** A stepped jade inlay band on ochre and a row of lapis fans on ivory tile, for a band over a doorway or a painted course; in the Materials palette's Tile group, for per-part paint and Dress picks.
- Fixed: MapMaker keeps an unsaved draft an older tab left in browser storage when the maps library holds another draft of that map from the very same moment, instead of dropping it.
- Fixed: that kept draft also survives when the browser refuses to store it in the maps library and you edit the map before the next visit.
- Fixed: a kept draft no longer shows twice in Open… after the page closed while tidying old browser storage.
- Fixed: MapMaker, opening for the first time after a very old version, keeps both of two unsaved drafts of one map saved at the very same moment, instead of one.
- Fixed: MapMaker without its maps library (browser storage off) no longer loses an older unsaved draft when the browser refuses to rewrite its drafts list during a Save or a discard.
- Fixed: MapMaker no longer leaves a copy of what you just saved as "unsaved changes", which made the next visit say a newer save existed and the next Save ask.
- Fixed: MapMaker says a saved map couldn't be read just now (it may still be there) instead of "not found".
- MapMaker says when this window can't open your maps library (browser storage off or failed) and saves go to a small fallback, instead of showing an empty library without a word.
- Fixed: MapMaker, opening for the first time after a very old version, now keeps the newer of two unsaved drafts of one map that version left, instead of sometimes the older.
- Fixed: in MapMaker, a Save over a map that a tab of an older version saved at the very same moment and size now asks first instead of replacing it, and an older tab's delete no longer deletes a newer save of that map.

- Fixed: in split screen, a player in third person is drawn for the other players where their rounds are judged, so shots at their body as seen hit it (before, it was drawn a step ahead at a run and rounds at the chest struck the arms).
- The performance overlay (F3) and its copied report no longer show a "worst frame" as long as the time since the page opened (or since F3 was last closed).
- Fixed: in split screen at High, the other players' water no longer turns white or shows Player 1's reflection (it reads its own depth and the sky, as at Medium).
- Another player's far-off muzzle star now shows even when frames are slow (Safari at 16 FPS), instead of being skipped.
- Muzzle flashes up close (yours and nearby players') now show for every shot when frames are very slow (under 8 FPS), instead of a shot sometimes flashing nothing.
- Fixed: a new player's first matches (with the key card) and a Practice range left with the weapon picker open no longer stay in memory after the match.
- The performance overlay's texture memory counts compressed maps at their real size: characters' maps on Macs and phones read twice as large before.
- Fixed: MapMaker's messages about a saved map that can't be opened now say it is missing from this browser's storage (not "local storage"), and a Restore whose version and the map's last save both fail says both.
- Fixed: after a death recap or the pause menu's Loadout panel, leaving the match no longer keeps that match in memory for the rest of the session (about 50 MB each in our tests).
- Fixed: if the death recap's (or the Loadout panel's) look failed to download once, it now loads again the next time instead of showing unstyled for the rest of the session.
- Fixed: a bot driving a tank on a long way round no longer gives up and climbs out as if stuck while it is still getting closer.
- Fixed: in matches of more than 32 players, someone who joined in a bot's place (or a bot that took a leaver's) could show for an instant where the one before stood when the connection hiccuped, or glide a few metres from there; they now appear only where they are.
- Fixed: in MapMaker, a Save made in another tab at the very same moment and size as a map deleted in a tab without browser storage could still be deleted, or have an older version put over it, when a page next opened; it now stays.
- The Medkit and the Medi-Beam look slightly sharper in your own hands on Medium and High (finer latches and edges).
- Fixed: with friendly fire on, a bullet fired through a teammate no longer skips them and hits the enemy behind just because that teammate had a bullet of their own in the air.
- Fixed: with friendly fire off, a bullet in the air no longer hurts a teammate because its shooter left the match or changed team before it landed (it keeps the side it was fired for; with friendly fire on it hurts as the setting says).
- Fixed: a player who takes the place of someone who just left no longer gets the kill, streak or hit for a bullet that player fired before leaving; the bullet still lands, credited to nobody.
- Fixed: rockets, grenades, mines and discs keep the side they were fired, thrown or laid for: a player who takes a leaver's place no longer gets their kills or steers their guided rocket, and a mine no longer changes side (or blows up former teammates) when the one who laid it leaves or changes team.
- Fixed: fire, toxic and goo fields, and the burning or poison they leave, keep the side they were lit for: a player who takes a leaver's place no longer gets their kills, and a fire no longer turns on former teammates (friendly fire off) when the one who lit it leaves or switches team.
- Fixed: a fall after a disc, Overdrive or harpoon shove no longer counts as a kill for a player who took the shover's place after they left.
- Fixed: a sticky grenade stuck to someone who leaves the match now goes off where they were, instead of jumping onto whoever takes their place.
- Fixed: a Mechanic's sentry now comes down when its builder switches team (also when a bot is moved to keep the teams even), instead of going on firing at their new teammates.
- Fixed: in MapMaker, a Save made in another tab while a page was opening could be deleted along with its versions (after a map was deleted in a tab without browser storage); a stale edit saved in the same second at the same size went over the save in between; and two copies of a map found in browser storage came back as one.
- Fixed: in matches of more than 32 players, someone who took a place another player had just left could show for a moment where that player last stood; they now appear only where they are, and a far player who leaves stays on screen up to their last moment instead of blinking out early.
- Fixed: MapMaker's My set pieces and My styles no longer drop your oldest one to make room when full (64 each): a new one is refused with a note to delete one first, and an Import says how many didn't fit.
- Fixed: MapMaker keeps a change you make while Open, Import or Restore is switching maps (it was lost), and a Restore you close before it finishes no longer replaces your map. A saved map whose file is missing opens from its newest kept version instead of saying none opens.
- **Weapon Manager:** the owner can choose a gun's round (its family's, another family's profile, or hitscan) and how its rounds land (the surface's own, or one of the projectiles' looks, like the Blaster X-42's energy scorch).
- Bots now know how well every gun kills at each distance (43 of 77 had never been measured, the Hyper Lumen among them), so they pick and switch guns better, the newer ones included.
- Fixed: bots no longer stand on crumbling floors and trapdoors until they give way: they cross them at a run or step off (on Sky Islands, falls through a bridge's slabs down by 85%).
- Fixed: bots no longer walk into the gap a fallen bridge slab or trapdoor leaves while fighting or backing off (on Sky Islands, bots falling off the map down by more than half).
- Fixed: bots no longer take cover under a parked vehicle and push against its side, and walk round it to cover beside it (on Sky Islands, bots stuck by the parked skyfighter down by more than half).
- **The group 1 weapons join random spawns:** the Stormvolt, Hyper Lumen and Repulsion Cannon can turn up wherever a special weapon rolls (a random special pickup, the host's mix-up, the Mixed set), and the Gravity Inverters in the Mixed, Sci-fi and Chaos sets' grenades; bots now let a charged Lumen shot go only with a clear line to you.
- Fixed: bots driving vehicles no longer cause a stutter when they pick a new route: the check that the vehicle fits along it is spread over a few ticks.
- Fixed: bots no longer walk onto a crumbling bridge's fallen slabs (on Sky Islands half as many bots fall to their deaths), on maps with any number of floors that give way.
- Fixed: the first enemy soldier (or hostage) seen far off could stutter as it was first drawn, and a character whose look nobody else wore could do the same far away; they're prepared while the match loads now.
- Fixed: bots no longer fight a jump pad's push in mid-air and fall short (on Void Yard most bot deaths were falls off its pads), and plan their way again when they come down off it.
- Fixed: a match's first spent cases, debris, smoke puffs and far players' muzzle flashes could stutter as they were first drawn (most in Safari); they're prepared while the match loads now.
- Fixed: on a phone held sideways, Start in the match setup sat 8 px from the screen's bottom edge; it now keeps 16 px (more above a home indicator).
- Fixed: bots no longer fight a jump pad's push in mid-air and fall short (on Void Yard most bot deaths were falls off its pads), and plan their way again when they come down off it.
- **Bots and the Repulsion Cannon:** bots use it to shove you off edges and into hazards (they'll fire it from further out when that would finish you), never blast a teammate with it, and sidestep when they hear yours winding up.
- **Bots use the Gravity Inverter:** they pick it up, drop one in front of you when you rush them and lay one in a doorway they hold. They also no longer know where your Gravity Inverters are until they've seen one, and shoot one that's in their way.
- Fixed: a match's first bullet holes, blood and scorch marks, smoke cloud, arc beam and sight glass could stutter as they were first drawn (most in Safari); they're prepared while the match loads now.
- Fixed: in MapMaker without browser storage, a map deleted while another tab was moving the library came back; a stale Save made in the same instant as another tab's could replace it; and a map file from a newer version could be saved over when its version came late in the file.
- Fixed: leaving Custom match (Back, or a match started from it) no longer keeps its old screen in memory.
- **MapMaker: trim from the style.** A building made of parts takes its style's trim, drawn only: string courses at each floor, a plinth, skirting inside, sills and lintels, a cornice under the roof and pilasters on long walls (Collegiate Gothic, Imperial Arena, Urban & Civilian and Medieval Village, each with its own set); a style file chooses its kinds.
- **Bots use the Gravity Inverter:** they pick it up, drop one in front of you when you rush them and lay one in a doorway they hold. They also no longer know where your Gravity Inverters are until they've seen one, and shoot one that's in their way.
- **The HUD does less each frame**: the corner minimap stops redrawing for players off its edge, a split-screen seat's hidden scorebar isn't worked out, and unchanged objective, ping and hint markers aren't rewritten.
- **MapMaker: a storey in another style.** Change style's scope "One storey of a building" (or the storey's row on the building's card) puts one storey in a style of its own, kept by every linked copy and a saved structure; Medieval Village now builds its upper storeys in timber and plaster over stone.
- Fixed: a map saved in a tab without browser storage while another tab was moving the library into it could vanish from the library after a reload; it's kept now, and maps left unlisted that way come back as drafts.
- Fixed: grenade smoke in Safari could show grids of coloured dots; the smoke's puff now looks the same in every browser, and the performance overlay's effect count includes smoke clouds.
- The performance overlay (F3) and its copied report show the pixels the game draws and their ratio to the screen's (the `pixels` line).
- An armed Gravity Inverter now shows its reach as a faint, see-through lift, with grit and small stones rising off the ground and hanging in it, inside a softer ring.
- **Mode HUD text no longer overlaps:** Breakthrough's status line wraps beside the minimap instead of running off the screen, a target's marker no longer covers the Use hint, and Hostage Rescue's labels stop piling up: the nearest hostage keeps its label.
- Fixed: in Breakthrough, the player named to take over a friend's hosted game now hears at once when the defenders hold a round or the second round starts (it could be up to 3 s late, and a host lost meanwhile left them in the wrong round).
- Fixed: a quick message sent on the match's end screen (the menu or the quick-chat wheel) now reaches everyone; it was dropped.
- **The group 1 weapons sound like themselves:** the Stormvolt Blaster crackles and its bolts snap as they leap, the Hyper Lumen hums higher as it charges (a tap fires a smaller crack than a full charge), the Repulsion Cannon wails as it winds up and lets go a deep blast, and the Gravity Inverter knocks and shimmers as it lifts. You hear other players' charges and wind-ups too.
- **New grenade: the Gravity Inverter** (a map pickup for now): a floor mine that floats whoever steps on it, you too, up about 4 m for 2 s (you can still shoot, not jump or sprint), then drops them; shoot it to break it.
- **Proximity Mines pop when shot:** one round sets a planted mine off where it lies.
- Fixed: when a friend's hosted game drops and you were named to take over, the match no longer starts a second copy on your machine while the host is still running it (a full or banned answer, or a connection that just failed); you take over only once the host is really gone.
- **Team scores stay with the team that earned them:** in Team Deathmatch the score bar, the scoreboard (the final one too) and the announcer's lead calls used to move a player's kills to their new team when they switched; they now show the host's team points.
- **Bomb, Breakthrough and Hostage Rescue hints name your Use key:** "plant it at a site (F…)" and "F: plant a charge" said E (lean), ignored a rebound key, and a second player on a controller saw Player 1's key instead of RB.
- **A team's pings leave with the team:** after a team switch, your old team's Enemy call no longer follows a player who is now on your side, on screen or on the minimap.
- **UAV shows every enemy in a big match:** in a full match the sweep could leave the enemy beside you off the minimap; it now shows them all (the nearest first when a horde passes 64).
- **New grenade: the Gravity Inverter** (a map pickup for now): a floor mine that floats whoever steps on it, you too, up about 4 m for 2 s (you can still shoot, not jump or sprint), then drops them; shoot it to break it.
- **Proximity Mines pop when shot:** one round sets a planted mine off where it lies.
- Fixed: on a slow computer your own bullet holes no longer vanish a moment after you fire (the match's word on where your round went was dropped when the page fell a second behind).
- Split screen: each view draws window glass only to 150 m with two players and 100 m with three or four.
- Split screen: with three or four players, a machine that still can't hold 30 frames a second with every other cut made draws at 75 % render scale for the rest of the match.
- **You respawn facing the right way after a stall:** if the game froze for the whole of a death (a hidden tab, a long load hitch), your new life could start turned to where you last looked; it now faces where it spawns. In split screen, every player also stops moving at the match's end, not just the first.
- Split screen: with three or four players, Iron Coast's fine terrain is drawn at the Low setting's detail, a quarter of its triangles.
- **Split screen runs lighter per view:** with more players on one screen, props and trees switch to their simpler models nearer, bloom and far-off effects are reduced, and every player's view gets shadows from the characters nearest them.
- **Split screen for three and four:** cards 3 and 4 on the couch screen join like card 2; four views in quarters, each framed in its player's colour with their number, the scores in the middle, and with three a shared map in the fourth quarter; every player's HUD shows their own character's portrait. Played here only (no hosting), 16 players at most, on a screen of 1280 × 720 or more.
- **Spectators who disconnect leave the game:** a spectator whose connection closes is taken off the scoreboard at once, instead of staying listed for good, taking a place a new player could have had ("match full" with nobody there) and showing up twice when they came back.
- **MapMaker's Dress workspace:** Props, Lights and Styles in one place; pick a style card (each a picture of a house in that style) and Change style (C) puts it on a building, every linked copy with it, in one click; "Look" is now "Style", and the theme chips moved from the top bar to the Map card.
- **Coming back to a tab no longer fires a stray action:** a key pressed just before switching tabs, minimizing or letting go of the mouse (Space, F, V…) no longer jumps, uses or dodges once you click back in.
- **Phones: a touch the system cancels doesn't jump or throw:** a swipe-in gesture or call cancelling your thumb on the pad's middle no longer counts as a tap, and a cancelled Throw is called off.
- **Match endings are fair to the last tick:** everything scored in a match's final moment counts before the winner is named (a draw when it ends level), so the scoreboard, the winner and your career always agree and player order never decides it; in Capture the Flag, a flag returned or taken in that same moment counts before a capture.
- **Bots no longer stand stuck pushing against an edge:** a bot held where it stands (on the side edge of a sloped slab, such as Fernwood Moon's walkway ramp) backs off the way it can move after 2 s and finds its way again, instead of pushing there for the rest of the match.
- **A player joining in a bot's place no longer changes who wins:** the bot's kills stay with its team, in Team Deathmatch's score and in Capture the Flag's overtime tie-break on kills.
- **A capture just before the host leaves still counts:** the friend standing by to take over hears of every score change, overtime and the match's end at once, not up to 3 s later.
- **Capture the Flag overtime survives the host leaving:** a match handed on to a friend in overtime stays in overtime, so the next capture still wins and the flag-time tie-break still decides when it runs out (before, the new host played on as if it were normal time).
- **When a browser host leaves, the score stays as it was:** the friend named to take over is one whose game keeps everything the match carries (Team Deathmatch points earned before someone switched side, the team lock); an older game is picked only when no one else can.
- **Team matches can't be decided by switching side:** teams lock for the rest of a match after 2 minutes (or a quarter of the time or score limit), Team Deathmatch points stay with the team that earned them whoever switches, spectates or leaves, a restart starts 0-0, and spectators come back on their own team.
- **A game never goes over its player count when someone reconnects:** a place kept for a player whose connection dropped (or who went idle) now counts as taken, so a newcomer can't take that room and leave the match with too many players once the first player comes back; the place is free again when the wait for them runs out.
- **Spectators who disconnect leave the game:** a spectator whose connection closes is taken off the scoreboard at once, instead of staying listed for good, taking a place a new player could have had ("match full" with nobody there) and showing up twice when they came back.
- **Game browser: "Needs a newer game version"** on a listed game that plays a newer map format than your game reads (Join becomes Update: reload the page), instead of letting you try to join and be turned away.
- **Joining a game your version can't play:** a host on a newer map format now turns your game away before you join, with "this host runs a newer map format… Reload the page to update", instead of letting you in and then failing to load the map; and an out-of-date second tab can no longer knock your working tab out of the game.
- **A game on a newer map format:** if your game can't read the map a host is playing, you go straight back to the menu with "This game runs a newer map format… Reload the page to update", instead of trying to reconnect for a minute or two and then saying your place had gone.
- Fixed: MapMaker no longer loses work between tabs, imports and saves: each tab keeps its own unsaved drafts, a Save that would replace a newer save from another tab or a newer version of the game asks first (Save as a copy, Replace it or Cancel), switching maps waits until your changes are kept, saved maps that aren't finished yet open again, and no draft is dropped to make room (docs/MAPMAKER_SAVE_RECOVERY.md).
- Fixed: MapMaker's Logic panel can no longer make a map that fails to open: + Rule, + Variable, + Timer, + Objective, + Faction, + IF, + DO and Duplicate stop at the map format's limits and say so beside the button; a Save that would not open again is refused, and a saved map that no longer opens offers its newest version that does.
- Fixed: signed-in matches always reach your account: a fresh page could stop sending wins altogether (they showed but were never saved, and the oldest were dropped after 20); waiting matches are now retried until the server takes them, up to 500 are kept, and your profile says how many are still to be sent.
- Fixed: two tabs, or two accounts on one browser, no longer erase each other's saves: a match finished in one tab can't be lost or counted twice because of another, each account keeps its own waiting matches and prize finds, and Start fresh only touches the account that asked.
- Fixed: Story progress belongs to its own account: another account's Reset Story on a shared computer no longer wipes your Story; progress played signed out moves onto the first account that signs in, once.
- Fixed: a match is never counted twice when its reply is lost or two tabs send it, and a win the server confirmed survives a server restart (the server now writes before it answers).
- Fixed: a match that ends after your sign-in ran out still goes to the account you started it with, and a signed-out career moves onto exactly one account, even when the connection drops mid-move.
- Fixed: Start fresh can't be undone by an older match arriving late, and Start fresh or Reset Story with a dropped connection tells you whether it happened instead of guessing.
- Fixed: when the browser's storage is full or blocked, wins and Story progress stay on the page (and still reach your account), and your profile says what isn't saved.
- Fixed: careers from before rank points keep their XP when the next match is played.
- **Fix: co-op chains on a dedicated server keep each player's own score**: kills and deaths carried to the next map follow the player's account or browser, so two players with the same name no longer lose or swap them, a name change keeps them, and a newcomer with that name starts at zero.
- **Scenery and characters come back whole after a graphics reset:** when the browser loses and restores its graphics (a GPU reset, out of video memory), merged props, trees and other batched scenery and static shadows are drawn again instead of vanishing until the map is reloaded, and characters out of view at the time keep their stand-in until their textures are back.
- **A slow match start can be left:** after 15 seconds the loading screen says "Still starting… (N s)" with a Back to menu button (Back to MapMaker in MapMaker's Test) that keyboard, mouse and controller reach; the start is never ended for you.
- **The loading screen says what a match's start is doing:** under the bar, "Preparing the map" while One-tap Play's map preparation finishes, then "Starting the match" with its step (physics, the bots' paths, almost ready), offline, in MapMaker's Test and when you host.
- **Breakthrough survives the host leaving:** a match handed on to a friend carries on in the same round and sector, with the reinforcements, the clock, captured zones and burning charges as they were (before, the new host started the attack again from the first sector, and a second round's winner could change).
- **Awards follow the player, not the place:** someone joining in a bot's place no longer gets the bot's Longest Streak or Nemesis, and downing them is no Revenge for what the bot did; a player taking back their own place after a drop keeps theirs.
- **A death counts once:** a kill that reached a body already down (a squadmate's hit took a low-health enemy, then your shot struck the body) no longer gives a second kill, points, streak, award or kill-feed line; falls, wrecks and the respawn key on a body already down count nothing either.
- **A match that stops running now takes you back to the menu:** if an offline, MapMaker TEST or hosted match broke or its background worker stopped after it had started, the game froze in place with the match gone; now it ends once and the menu says what happened.
- **Your own matches no longer lose the command after an error:** when something in an offline, MapMaker TEST or hosted match failed on one of your commands, the next one (Ready, a seat change, a friend's message) was quietly dropped; it now goes through.
- **Play's Again replays your whole Custom match**: after a Custom match on Team Deathmatch, Deathmatch or Capture the Flag, Again plays it with its size, bots and rules (a 32v32 played again ran as the map's own 12v12).
- **The Play picker says how big each match is**: Again and each mode show their size ("12v12 · 24 players", "11 players").
- **Split screen from Custom match**: a Split screen link in Custom match (and its "2 players on this screen · Change") opens the split-screen screen and comes back to Custom match with your setup kept, instead of going to the Play picker.
- **Split screen: Player 1 keeps the menus**: with the guest's controller plugged in after Player 1's (and listed first by the browser), Player 1's Menu and B work again, and the guest's buttons no longer press anything on the Play picker or in Custom match (their own card's buttons still do on the split-screen screen).
- **Split screen: Enter goes on** from the split-screen screen, as its hint says, when nothing is selected.
- Fixed: a small memory leak: each force field, gravity zone and (on Low graphics) water surface kept a spare texture until the page closed.
- **MapMaker: waterfalls and river currents:** a river drawn over a cliff now falls there as white water instead of running down a long ramp, and a river can have a Current that carries players and bots downstream (twice as hard down a waterfall).
- **MapMaker: Ground's tabs are Shape and Cover:** sculpting in one tab; ground paint, its rules, grass, trees and rocks in the other (the Nature tab's palette moved there). Time of day is set in the Map card only; the View menu no longer has it.
- **Fewer hitches as props change detail:** a square of props redraws only the part whose detail changed, not every part again.
- **Joining a game your version can't play:** a host on a newer map format now turns your game away before you join, with "this host runs a newer map format… Reload the page to update", instead of letting you in and then failing to load the map; and an out-of-date second tab can no longer knock your working tab out of the game.
- Fixed: a faint white ring with a small cube no longer sits on the ground at the middle of the map (seen on St. Jasper's beside the concrete path) when no one is splashing in water.
- **Fewer hitches after a stall:** a single slow frame in play no longer lets a crowd of characters be built in the next frames at once (one a frame, as usual; only a page that is always slow catches up), and a character who left before their body was built no longer has one built and thrown away.
- **After a stall, old shots stay history:** when the page was held up for more than a second, the shots and blasts from over a second ago no longer all go off at once when it catches up.
- **A screen that doesn't load says so:** if MapMaker, a match or the tutorial can't load its files, you get Reload and Back instead of a blank screen; one that is just slow says so after 15 seconds, and Back cancels it.
- **When the game can't start, it says so:** if the game's files don't load (a new version just came out, or the connection dropped), the loading screen offers Reload instead of staying on Loading forever; a start that is just slow says so after 15 seconds.
- **MapMaker: "+ Add rule for this" works on every piece that offers it**: a mover (a Drawbridge selected whole) starts a "Mover arrives" rule, a block or breakable prop an "Object destroyed" one, and a light or portal a rule that toggles or opens it; pieces no rule can use no longer show a button that did nothing.
- **MapMaker: cross-pack search**: with a Style Pack picked, a search offers **Show matches outside <pack>**, each marked with the pack it comes from, and Ctrl+K lists them after the pack's own, so a map mixing packs no longer needs All pieces.
- **MapMaker: modes remember their place**: going back to Build, Props, Gameplay or Ground opens the tab you left it on, scrolled where you were.
- **MapMaker: doorway sills checked**: a building's door whose outside buries the sill (by more than 5 cm) or drops away under it (more than a step) is a warning naming the building and the path laid over it, with a one-click **Fit ground to it**.
- **MapMaker: the Ramp tool says which vehicles can drive a ramp:** beside the walking verdict, its line now says whether vehicles can drive it; the Troop Buggy stops at 37°, the others at 60°.
- Fixed: entering a match while gun attachments were still loading (St. Jasper's in split screen) no longer throws an error, and an attachment that finishes loading after its gun is gone no longer stays behind in the scene.
- **Split screen: a controller that drops out no longer passes to someone else:** only that player's seat waits (the match pauses and says so) until A is pressed on their controller or a free one, and a button held through the unplug does nothing.
- **MapMaker: stair tiles become parts:** Stairs, Stairwell, Spiral Stair, Long Ramp, Open Stairs, Fire Escape and Grand Flight moved from the Tiles tab to the Parts tab's Presets: placed, each is a Build tool stair you can edit, turn and join to buildings; Convert to parts takes placed ones, a Stairwell with Open under or Below ground on included. Old maps keep their tiles.
- **Custom match: Random team names**: a team card's Random (or Random teams for all of them) gives a team one of 20 ready-made teams, its name, colour and emblem, never one close in colour to another team's; in the match the emblem is the team's symbol and its three-letter tag shows in the kill feed, on a crowded scoreboard and on a phone's score bar.
- **MapMaker: Match defaults** (Map settings → Modes and players): a map sets the mode, bot skill, bots, score and time limits and its teams' names, colours and identities (the colour wheel and Random) that Custom match starts from when the map is picked; players can still change everything, and maps without defaults start as before (map format v78; docs/GAME_MODES.md, "A map's match defaults").
- **Custom match: team colours from a free colour wheel** (drag or tap it, or step Hue, Light and Colour with the − and + or a controller's left and right; the palette and hex stay): a colour too close to another team's (also as your Colour vision setting sees it) is marked, with a one-click **Nudge** to the nearest colour every team can tell apart.
- **Custom match: team colours from a free colour wheel** (drag or tap it, or step Hue, Light and Colour with the − and + or a controller's left and right; twenty quick colours and the hex too): a colour too close to another team's (also as your Colour vision setting sees it) is marked, with a one-click **Nudge** to the nearest colour every team can tell apart.
- **Custom match: Random team names**: a team card's Random (or Random teams for all of them) gives a team one of 20 ready-made teams, its name, colour and emblem, never one close in colour to another team's (the cards fit six and eight teams on a desktop and a phone); in the match the emblem is the team's symbol and its three-letter tag shows in the kill feed, on a crowded scoreboard and on a phone's score bar.
- **Custom match: team colours from a free colour wheel** (drag or tap it, or step Hue, Light and Colour with the − and + or a controller's left and right; twenty quick colours and the hex too): a colour too close to another team's (also as your Colour vision setting sees it) is marked, with a one-click **Nudge** that turns its hue to the nearest colour every team can tell apart, as bright as it was.
- On a phone, the match setup marks the top of its settings while they are scrolled (a line under the tabs and a short fade), so a row passing under the tabs no longer looks like part of them.

## 0.11.0 (2026-12-15)
- **Back into a full game after a dropped connection:** your browser now takes its old place even when the server is full, instead of being sent to the menu with "server full"; if someone else got in first, the menu says the server filled up and to try again. Opening the game in a second tab moves you there and the first tab says so, and someone the server refuses can no longer knock you out with your browser's key.
- **MapMaker: a Lake card:** Liquids has a Lake card: click it into a basin in the terrain and water fills it to its shore, 1.5 m deep where you clicked; its Level is in the inspector.
- **MapMaker: long sculpting sessions use far less memory:** undo remembers only the patch of ground a stroke changed, not the whole terrain for every step (500 strokes on Iron Coast: 288 MB down to 3 MB).
- **Split screen: each card names its controller, and you can test it:** "Controller 2 · Xbox Wireless Controller" on the card; A on Controls → Vibration gives that controller a short rumble.
- **No more T-posing characters at a match's start:** while guns and props were still loading, characters could stand with their arms out for a second or more; they now start moving on the first frame and never show before their first pose.
- **New weapon: the Hyper Lumen Rifle X** (a map pickup for now): hold to charge, let go to fire; a full charge to the head kills, and its violet trace gives you away. A thin bar under the crosshair shows the charge.
- **New weapon: the Repulsion Cannon** (a map pickup for now): a short-range blast of force that throws everyone in front of you and knocks grenades and mines away; three blasts, one back every 4 s (pips in the ammo counter).
- **Your own bullet holes hold still on a slow frame:** when the game stalls for a moment after you fire, the hole your shot left no longer vanishes and reappears.
- **Split screen has its own screen:** the menu's Split screen shows four player cards; Player 2 presses A on their controller to join and picks a character from what Player 1 has unlocked, then Continue opens the Play picker. Match setup's Players tab is gone.
- **Split screen: saved guests with names you can change:** Player 2 comes back as the guest they were last time (name and character) or picks another saved guest; Y opens a keyboard on their card to rename them with their controller. Guests are kept with Player 1, and the match shows their name.
- **Split screen: Ready, class and controls on each card:** Player 2 holds A to be ready (the match waits for them), picks a class to start as, and sets their own look speed, aim speed, dead zone, invert, aim assist and vibration on their card (X); all kept with their saved guest.
- **Split screen: a character picker on each card:** tap A on a guest's character to browse every character as portraits in their card, a section at a time (LB / RB), with their recent picks first.
- **Split screen: each guest picks their sights:** red dot, holographic, 2×, iron sights or the same as Player 1, on every gun that takes it; their own guns show it.
- **Split screen: sights per gun for guests:** tap A on a guest's Sights line to set the sight on each gun.
- **Split screen: guests change their own sights mid-match:** paused by a guest, Loadout… changes the gun in their hands, kept with their saved guest.
- **Split screen guests follow your account:** signed in, your saved guests (names and characters) are on your account, so every browser you sign in on has them (hub redeploy needed; until then they stay in the browser).
- **Split screen: each player's eyes adjust to their own view:** a dark room opens up for the player in it, whatever the other player is looking at.
- **Split screen: Player 2's own stick settings:** look speed, aim speed, dead zone and invert look, set from Player 2's own pause menu and kept for next time.
- Fixed: far players' and bots' guns no longer jump off their hands for a moment as they step back out past 15 m, as you lower a scope, or as they fire while coming into view.
- **New weapon: the Stormvolt Blaster** (a map pickup for now): bursts of cyan lightning bolts, each leaping from the player it strikes to another enemy within 5 m for half damage; runs on heat, no reloads.
- **Bots stop spraying at long range:** past the range their gun is good for, a bot fires single aimed shots instead of bursts, and holds its fire entirely when far beyond it unless it is being shot at (a rifle taps from 35 m; snipers and marksman rifles keep their reach).
- **Bots keep their target through a blink:** an enemy out of sight for a moment (a post, a doorframe, a quick duck) is no longer forgotten and found again twice a second; the bot keeps its gun on where you were, without firing and without following you through the wall, and gives up after about half a second.
- **Bots run between fights:** on a long open stretch with nobody about, a bot now sprints in spells instead of strolling, slows before corners, doorways and anywhere it knows of an enemy, and each bot runs more or less by its character.
- **MapMaker: simple layout tiles become parts:** Dead End, Long Corridor, Crossroads and the Crates, Low Wall and Ruins courtyards moved to the Parts tab's Presets: the room is a building you can edit, its cover is Block objects, the Crossroads' pillars are Posts on its corners. Convert to parts takes placed ones.
- **MapMaker: Seats and Floor hole:** two new parts: Seats (rows of a stand, with or without an aisle stair) and Floor hole (a 2 × 2 m hole in a floor: a pit, a drop). The Seating Tier, the Pit and the Drop Shaft are Parts presets now. (Map format v76.)
- **MapMaker: Passage under seats:** a new part: a passage through a stand under its top rows, an aisle stair beside it. The Seating Tier (Vomitorium) is a preset built from it. (Map format v77.)
- **MapMaker: Decks and Steps:** two new parts in the Parts tab: a Deck raises bays to a height between floors (0.5 to 3 m), on legs and railed where nobody passes; Steps climb to the deck beside them (R turns them), and from a deck on to a higher one or the level above. The Watchtower is a Parts preset built from them. (Map format v75.)
- **MapMaker: the Corridor is a Parts preset, and converted cover keeps its colour:** a Block with no material can take the theme's cover paint (Material: Theme's cover paint), as a tile's crates and low walls do; cover made by Convert to parts or a preset has it. (Map format v71.)
- **MapMaker: the Corridor is a Parts preset, and converted cover keeps its colour:** a Block with no material can take the theme's cover paint (Material: Theme's cover paint), as a tile's crates and low walls do; cover made by Convert to parts or a preset has it. (Map format v74.)
- **No dark band along the bottom of the view:** indoors, lamps no longer leave the bottom ninth of the screen unlit (the floor at your feet, your gun), in one player and in split screen; it stayed put as you looked up and down.
- **MapMaker: stair tiles become parts:** Stairs, Stairwell, Spiral Stair, Long Ramp, Open Stairs, Fire Escape and Grand Flight moved from the Tiles tab to the Parts tab's Presets: placed, each is a Build tool stair you can edit, turn and join to buildings; Convert to parts takes placed ones, a Stairwell with Open under or Below ground on included. Old maps keep their tiles.
- MapMaker terrain: the sculpt brushes have a Falloff (soft to hard: a hard brush is at full strength right out to its edge), the brush ring shows it, and Alt-click takes the height, the ground or the plants under the pointer.
- MapMaker terrain: Flatten now ends exactly on its height (it stopped a few centimetres short, more on fast screens), and a low Strength still moves the ground.
- MapMaker: sculpting terrain is much smoother on large maps (a stroke redraws only the ground it moved).
- MapMaker: Ramp and Plateau tools in the Terrain tab: drag a ramp from foot to top (it says whether players and bots can walk it) or a level pad on the bay grid at a storey height.
- MapMaker: Auto-paint rules in the Terrain tab, saved with the map: the ground is painted by slope and height (cliffs turn to rock as you sculpt them); new terrains start with their Ground theme's rule. Replaces "Paint steep slopes as rock". Map format 71.
- MapMaker: lakes. Tick Lake on a liquid and it fills the basin it stands in up to its level, its shore following the terrain; swimming, boats and deadly liquids work as in a box. Map format 72.
- Fixed: ground paint sometimes drew with hard square edges in MapMaker instead of fading into the ground beside it.
- MapMaker: rivers. A River path carves its bed along its line and carries water downstream, to wade or to swim where it is dug deeper; a river that ends in a lake joins it. Map format 73.
- MapMaker: Environment and Paths are now one workspace, Ground: Terrain, Nature, Roads (with rivers), Sky and Paint, with the terrain, plants and paths tools on one bar.
- **MapMaker: a tunnel joins a building on any level:** a passage that runs up to a building's opening (basement, ground floor or upstairs; an Opening placed on the bay corner the passage runs to, or both bays open) walks straight in, with no closing face, no warning and no portal dropped into the building; an end at a wall says how to join them. Hills and banked earth no longer lie inside a building's rooms, and a player's view no longer draws ground across basements.
- **MapMaker: Ctrl+drag (⌘+drag on a Mac) draws a selection box anywhere** with Select, over tiles and floors too; a building only partly in the box gives the floors in it, so a second floor's middle comes out in one Delete and its edge stays.
- **An in-house Banana Plant** (torn paddle leaves, a sheathed stem, dead leaves, a bunch and purple bud; three looks) in MapMaker's Trees; the Meshy oak, birch, fir and banana leave the palette and play as our Oak, Silver Birch, Spruce and Banana Plant on the maps that place them.
- **Our own crates and barriers in place of the Meshy ones:** the wooden crates, crate stack, army crate, WW2 ammo boxes, hazard jersey barrier, hazard block and plastic water barrier are sharp up close (board seams, nails, stencils, latches, moulded profiles, fine soft-edged wear) at about half the download; each keeps its size and plays as before, with more paints in MapMaker.
- **Our own shipping containers in place of the Meshy ones:** sharp up close (crisp corrugation and door detail instead of a blurry picture), weathered with rust, runs and grime from one shared texture (worn at the bottom, the corners and the doors, more on the old ones, no repeat from afar), at under a third of the download; the white, rusty blue and rusty red containers, the old one with its doors open (hollow, corrugated inside, both faces of its doors detailed) and the long red site office with its windows, doorway and step keep their size and play as before (the open one's box is 40 cm shorter, its doors at the same spots). New in MapMaker: a 40 ft container, and more paints for the 20 ft one.
- Characters hold an axe, a scimitar, a katana and a spear beside a shield in a proper fist, the wrist in line with the arm, instead of folded back (Kato Emberline, Shaka Mpande, the Vikings, Elder Tomo and others, in Character Select and in matches).
- Grass, flowers and bushes no longer grow on drawn roads, trails and walks (their width and half a metre either side) or in water and at its edge; MapMaker's Environment brush keeps every plant off roads too. Trees and plants already placed in a map stay where they are.
- Picking up a weapon no longer takes it out: it goes into your inventory, and comes up only when you have no gun in hand.
- Custom match: picking another map puts every setting back to that map's own (teams, team names and colours, bots, rules, weapon set, weather); only the mode stays where the map has it.
- Split screen ends when you leave it: back on the main menu, Custom match starts with one player again unless its Players tab says two.
- **Bots notice a hidden, still player over time instead of at once:** above or below them, partly behind cover or at a window takes longer; shooting gives you away.
- **Bots hear footsteps:** sprinting and hard landings carry about 15 m, walking about 7 m; crouch-walking is silent. A bot that hears you turns to look but doesn't know where you are yet.
- **Bots check before they fight:** a bot that half-noticed you walks a few metres toward where it saw something to look, and fights only once it is sure.
- **Bots remember where shots came from:** they come for that spot the long way round, off your line of fire, or lob a grenade in.
- **Bots see less in the dark:** at night or in an unlit room a bot takes longer to notice you and doesn't spot you far off at all; under a lamp you're as plain as by day. Firing still gives you away.
- **Quieter guns are harder to place:** a suppressed gun is heard about half as far as a rifle and only gives you away at once up close; machine guns, shotguns and launchers carry further.
- **Glass slows a bot's eye:** someone behind a window is noticed about half as fast, and shots and steps carry less far through glass and walls.
- **The noticed cue:** a small calm eye at the screen's edge shows a bot that is starting to notice you, and opens as it does; Options → HUD → Noticed cue (on by default).
- Split screen runs a little lighter: a two-player match starts with the frame-rate governor a quarter on (it eases off within seconds on a machine with room), and each player's HUD no longer redraws health, ammo and its panels every frame when nothing changed.
- Split screen draws a little less: with two or more players, props switch to their lighter detail and plants fade out at three quarters of the usual distance (about 8–10 % fewer draws on an open map, no visible change).
- **MapMaker: stair tiles become parts:** Stairs, Spiral Stair, Long Ramp and Open Stairs moved from the Tiles tab to the Parts tab's Presets: placed, each is a Build tool stair you can edit, turn and join to buildings; Convert to parts takes placed ones (and a plain Stairwell). Old maps keep their tiles.
- **Capture the Flag: a last tie-break after overtime:** if overtime ends with the captures still level, the side that carried the enemy flag longest wins, then the side with more kills; the result says which ("Red wins the round on flag time"), and a draw is left only when all three are level.
- **Capture the Flag: the flag carrier is armoured:** while carrying the enemy flag you take half the damage others deal you; the shooters see their hits on you as armour hits.
- **A locked start:** new players begin with 4 characters and the knife, pistol and rifle; the rest is earned: about a third of the characters in the Story, an early drip on levels, many on long-term milestones and mode challenges, and most guns for kills with their class. The post-match Next shows your nearest goals. A gun you pick up before unlocking it counts toward nothing for that gun.
- **Awards show who won them:** every end-of-match award has the winner's character portrait beside their name; you are highlighted in bright green with a "You" tag (in split screen each screen's player, "You · P2"), other people in a darker green with a "Human" tag, bots plain; the scoreboard highlights the same way.
- **Start fresh:** Profile can reset your career and unlocks to a new player's, after a confirm (Story progress stays).
- **Reset Story:** its own button beside Start fresh in Profile, after a confirm: your Story stages go back to the start, and characters Story unlocked lock again unless you earned them another way; your career stays.
- **Unlocks up front:** the post-match screen's Unlocked row comes right under the level bar, each unlock a large card with its picture (the character's portrait, the weapon, the map's card, the mode's icon, the Style Pack's first tile), easing in as the level-up lands, and a "Next" line shows the next level's rewards with small pictures and the XP still to go.
- **The SMGs reach 25 m:** the Submachine Gun, APC9, P90, Scorpion EVO and Woodland SMG spray tighter when the trigger stays down, so a kill at 25 m takes the Submachine Gun about 18 rounds and 1.2 s instead of the whole magazine; up close nothing changes, and from 25 m out the Assault Rifle is still far quicker.
- **The Assault Rifle's climb tapers:** held down without pulling against it, the muzzle rises less than half as far over a magazine: each round kicks a little less than the last instead of the same for ever (the first three rounds are as they were); the Jungle Carbine climbs the same way.
- **The APC9 and the Woodland SMG kick:** neither had any recoil to pull down (each round settled before the next); the APC9 now climbs gently, a little each round, and the Woodland SMG's rounds each kick harder than the last before levelling off.
- **The Squad Rifle hits a little softer:** 24 a round (was 26), so a body kill takes five rounds and 0.47 s instead of four and 0.35 s; up close it is still a touch quicker than the Assault Rifle.
- **The M1 Garand fires slower:** a round every 0.25 s (was 0.17 s), so its three body rounds take 0.50 s instead of 0.33 s; it is still quicker than the Battle Rifle and the Marksman Rifle.
- **The Laser Blaster fades with distance:** like the Pulse Pistol it does full damage to 15 m and less beyond (five shots to a body up close, seven at 25 m, seventeen from 45 m); it used to take five at every range.
- **The Laser Blaster overheats after nine quick shots**, as its description says (it took 36); paced, it never does.
- **The Compact Carbine's spray stays tighter than the other SMGs'**, so it kills at 40 m inside its magazine.
- MapMaker: a ladder climbs several storeys. Build → Ladder, press and drag up: one ladder through up to 6 storeys (24 m) to the floor it reaches; a click is still one storey. Against a building's outer wall it goes up the outside, onto the roof or a balcony. Each floor it passes has a hatch round it: jump off to land on that floor, walk into the hatch to climb on.
- MapMaker: supports can be turned off for single bays of a floor that hangs (the bay inspector's "Supports here", or Erase on a support post); a post another bay still needs stays (map format v70).
- MapMaker: a building keeps its look. Its style, Materials and paint are the building's own, so every copy wears them and a structure saved in the designer keeps them; paint on one wall or floor bay stays on it through any later edit; corner posts follow the style (map format v69; docs/MAPMAKER_DRESS.md).
- MapMaker: a building's door with no kind chosen is the door of the look the building wears (oak in Medieval Village, a blast door in Military Compound, saloon doors in Frontier Dust), as its wall card says.
- MapMaker: the ends of a Gable or Lean-to roof are wall: they wear the building's wall material instead of its roof's.
- Split screen at High: the second player's view has its own shadows (they were fitted to the first player's view only).
- Split screen: lamps light the top player's view in the right places (dark and lit blocks slid across indoor walls as they looked around).
- Aim assist has a strength (Auto, Off, Low, Standard, High; Auto is Standard on a controller and Off with a mouse; the old switch's Off becomes Auto, its On Standard) and on a controller now also slows the stick while you're on an enemy; hosts can allow it for everyone, controllers only, or nobody; each split-screen player has their own (Options → Controls, the pause menu, Match setup → Rules).
- **Bomb and Hostage Rescue: sides swap at half:** after round 3 of a first-to-4 match the teams change roles, so every match plays both sides (attack and defence, rescue and guard), and their spawns with them; the rounds won stay with each team, and the round line shows your side.
- **Frost-Bore: a solid hit freezes solid.** Four or more shards of one blast into the same player or bot freeze them for a second (no moving, turning, shooting or using; they still take hits), then they can't be frozen by chill for 4 s; lighter hits still only slow, and nobody in a vehicle is frozen. A full chill bar from the Freeze Ray's beam freezes the same way now, and held in the Freeze Ray's block of ice you can't turn either.
- **Harpoon Bolter: a harpoon reels its target in.** A harpoon now does 90 (was 120, a kill), and a player or bot who lives through it is pulled about 3.5 m toward you on a rope (never closer than 1.5 m); walls stop it and a blocked line breaks it. People in vehicles, held in ice or giants aren't pulled.
- **Sixteen more new guns.** The Laser Cutter, Flechette Launcher, Hunting Rifle, Vector SSG, Anti-Materiel Rifle, Revolving Rifle, Blunderbuss, Net-Slug Scattergun, Dragon Pistol, Siege Culverin, Scorpio, Harpoon Bolter, Deck-Sweeper, Obsidian Rifle, Bamboo Rockets and Frost-Bore, in the owner's own models, as pickups and in the Armory.
- **Sharper resupply crate up close:** the Weapons Cache (the Ammo Box in play) now reads its "AMMO RESUPPLY" lettering and panel lines, and draws a lighter copy from 15 m.
- MapMaker's Play from here always starts you facing the camera's way, and a respawn always starts facing the spawn's way (a busy machine could turn you back to where you were looking before).
- **A gentler start:** a new player's first three matches, from Play or Story, are against Easy bots, then Normal as before (Play's picker says so while it lasts); Custom match's Bot skill does the same until you pick one yourself.
- Split screen for two: the second player has their own Sound captions, from where they stand, and their own announcer for their kills; the announcers take turns in one voice, and captions sit under the Use prompt in a split view.
- Split screen for two: the second player's rounds are drawn the moment they fire, from the gun in their hands, with one hole a shot; their hits show on their crosshair at any range, heavy shots, hits and blasts shake their own view, and each player's controller rumbles for their own game only.
- Split screen: the second player's shots no longer drift from where they aim when their character is a different size.
- Split screen for two: the second player has third person on foot (R3): their own camera over the shoulder with their character in view, and their rounds go where the crosshair points.
- Split screen: a running player's character is drawn where the other player's shots are judged (the first player's was drawn a step ahead, so shots at it could miss).
- Split screen for two: the second player hears their own game: their gun, reloads, steps and hits play as the first player's do, and sounds in the world come from the side they are on for whichever player is nearest.
- Characters: Coach Hank Shelton has a second look, Coach Hank 3000 (a futuristic tortoise in armour with a glowing shell), on his variant picker in Character Select.
- The game has its own icon: the Tile Trigger "TT" mark in the browser tab, on the home screen and as the installed app's icon.
- **Bots have more ways to play a fight (Deathmatch and Team Deathmatch):** a bot presses in on an enemy who is nearly down, busy healing or outnumbered; a careful bot waits on the corner where an enemy vanished instead of running after them; a lone flanker goes round the side. Bot thinking also costs less each tick.
- **Capture the Flag: nobody spawns beside their own flag:** a team respawns at least 20 m from its own flag (if all its spawns are closer, at the farther ones), so a flag is guarded by its defenders rather than by a stream of fresh respawns; MapMaker warns about CTF spawns that close.
- **Capture the Flag: overtime, no more draws on the clock:** a match whose time runs out with the captures level plays on and the next capture wins; overtime lasts 2 to 3 minutes (a fifth of the match) on the clock; if nobody captures, the tie-break decides (flag time, then kills).
- Split screen for two: in a vehicle or at a turret the second player has their own seat view (the cockpit, or the chase camera on R3, with their character at the wheel), their hands off their weapon at the wheel, a mounted gun's reticle and heat, and driving that answers at once.
- Split screen: a turret's gun sits in front of its own gunner only (the other player on the screen sees it on its tripod); the chase camera stands further back so the whole vehicle is in a half-height view, and a ride's health panel sits at the side of each view.
- Split screen for two: the second player has the Use prompt under their own crosshair (a vehicle's seats, doors, buttons, ziplines, ammo boxes) with their controller's button in it, and the ring of a hold to resupply.
- Split screen: the first player's key hints stay their own keys while another player uses a controller.
- MapMaker: a building's door with no kind chosen is the door of the look the building wears (oak in Medieval Village, a blast door in Military Compound, saloon doors in Frontier Dust), as its wall card says.
- MapMaker: the ends of a Gable or Lean-to roof are wall: they wear the building's wall material instead of its roof's.
- **Capture the Flag: bots make runs for the flag:** a few attackers of each side go for the enemy flag together by a lane of their own, without stopping for fights off their way, and a fresh group goes when no flag has been taken for a minute, so flags are taken sooner and more often (the first take after about a minute and a half instead of nearly three).
- Split screen for two: the second player has their own ping wheel and quick messages (hold d-pad up), and their own order wheel when they lead a fireteam.
- Controllers: A no longer makes you jump when it sends a quick message from the wheel, and that wheel now says how to use it.
- Controls: a click so quick it goes down and up between two game ticks now always fires.
- Options → Accessibility → Crouch: Toggle (as before) or Hold (crouched while the key is held).
- MapMaker: the Parts tab lists Openings right under the shell parts (then Stairs and ladders, Posts, Presets); the Build tool warns when a wall, post or stair would go through a spawn point, before the click and after it; a building's hover outline goes out when the pointer leaves the map; a building with one copy no longer wears a "1/1" tag and a second frame, and tags and problem pins keep off the bars; a map's plan draws the buildings made with the Build tool (File → Open and the Map card showed only spawn dots); one hover box over a palette card, not two.
- MapMaker: Play test's bots default to Auto (you walk a map with one spawn point alone; three bots once it has two); Validation names things as the outliner does ("Spawn 1", not its id); a building's door has one name in rules and on its wall's card; the Roof part says where the roof shapes are; clearer refusals for an opening at a bay corner.
- MapMaker: a Room dragged over an upper level walls the sides its stair landing had left open; the building card shows the building's own choices (roof, plinth, stairs, checks) first; a building's hover card gives its size in bays and storeys.
- MapMaker: each stair on the building card is one tidy box (Type, Made of, Steps off, then its ticks) headed with the stair's name and bay.
- **MapMaker: plinth and porch steps:** the building card's Plinth raises a building up to 1.5 m on a solid base, with steps down to the ground from every ground-floor door, arch and open side (map format v68).
- Goo Gun puddles bubble less: fewer bubbles, and they fade out much lower.
- Split screen is hidden on phones and tablets (the menu entry and Match setup's Players tab) unless a controller is connected; it appears when one connects.
- MapMaker: straight stairs (or ramps) placed side by side, climbing the same way, join into one wide staircase, with handrails only down its outer sides.
- Split screen: the pause menu no longer credits Player 1 when the second player paused during a long hitch.
- Split screen for two: the second player has their own chat log and their own whole map (a quick tap of View on a controller; hold it for the scoreboard), each sized to its view.
- Split screen for two: the second player has their own kill cam, and while out of play follows other players or flies the free camera (Y) in their own view.
- Split screen for two: the second player sees their team's pings as markers in their own view (and pings with d-pad up), and has their own squad panel in Fireteams.
- Split screen for two: the second player has their own weapon wheel (hold Y), and the pause menu's Respawn, Switch team and Spectate act for whoever paused.
- **King of the Hill: bots stand on the hill:** part of a side holding the hill stays on it and fights from it, and a side that doesn't hold it goes onto it to take it back, so the hill is held or fought over most of the match instead of standing empty; the suggested score is 20 hill seconds a minute (200 in 10 minutes) to match.
- **Bomb, Hostage Rescue and Elimination matches end by rounds, not the clock:** Match setup now suggests first to 4 rounds for Bomb and Hostage Rescue (first to 7 in 10 minutes almost always ran out of time), and the time for all three grows with the teams (15 minutes from 7 a side, 20 from 17); Elimination rounds run 150 s from 12 a side.
- MapMaker: Play test's bots default to Auto (you walk a map with one spawn point alone; three bots once it has two); Validation names things as the outliner does ("Spawn 1", not its id); a building's door has one name in rules and on its wall's card; the Roof part says where the roof shapes are; clearer refusals for an opening at a bay corner.
- MapMaker: a Room dragged over an upper level walls the sides its stair landing had left open; the building card shows the building's own choices (roof, plinth, stairs, checks) first; a building's hover card gives its size in bays and storeys.
- MapMaker: each stair on the building card is one tidy box (Type, Made of, Steps off, then its ticks) headed with the stair's name and bay.
- **MapMaker: plinth and porch steps:** the building card's Plinth raises a building up to 1.5 m on a solid base, with steps down to the ground from every ground-floor door, arch and open side (map format v68).
- **The Heavy Revolver's description counts right:** it says five rounds, which is what the cylinder holds (it said six).
- **Breaking armour tells you:** the shot of yours that takes the last of someone's armour has its own sound (a deep clank and a crack) and its own marker on the crosshair, and a kill gives the crosshair a small pulse (calmer with Reduce flashing on; nothing flashes).
- **Paced shots are true shots:** a semi-automatic's aim starts to settle a tenth of a second after each shot instead of after a whole cycle, so the Heavy Revolver fired at its own pace hits where you aim (its second and third shots used to go wide with nothing to show it); firing sooner than its rhythm still throws wide, and the Hand Cannon, Flintlock and Marksman Rifle follow up tighter.
- **No more dropped clicks on semi-automatic guns:** a click on a pistol, revolver, marksman rifle or burst rifle made up to 133 ms before the gun is ready now fires the moment it is, instead of being forgotten; clicking faster than the gun cycles no longer shoots slower (one click is still one shot).
- **The view glides up stairs:** going up steps the first-person camera rises evenly instead of bumping with each step.
- **A quicker combat roll:** the roll is faster and shorter (the same 3.3 m in 0.4 s instead of 0.55 s), so rolling out of a sprint no longer loses ground and the gun is down for less time.
- **Sprint lasts twice as long:** a full stamina bar is 8 s of sprinting (was 4), and running dry costs half a second out of breath (was 1.6 s); slides, dodges and rolls cost what they did.
- **Jumping forgives small mistimings:** a jump pressed just before landing (a tenth of a second) or just after walking off a ledge still jumps, and holding jump to climb onto a ledge no longer hops you again on top.
- **Ladders don't grab you as you walk past:** a ladder is climbed from the ground only when you walk into it facing it; bots face a ladder to take it and no longer look about on its first rungs.
- **A slide ends on your feet:** with sprint and forward still held a slide now ends standing and sprinting instead of leaving you crouch-walking, and it carries you a little further than sprinting would (6 m, was 4.6 m).
- **Slide-jumps are a small bonus, not double speed:** jumping out of a slide (or after a dodge-step) now takes off a little faster than a sprint (up to about 9 m/s) instead of nearly twice as fast, and a roll or dodge-step no longer lurches forward as it ends.
- Split screen: its own entry on the main menu; the loading screen covers the whole screen until everyone is in; the weapon wheel opens in its player's own view.
- Split screen for two: the second player has their own minimap, objective markers, low-health warning and damage numbers.
- Split screen for two: the pause menu says who paused and any player's controller works in it; in Classes each player picks their class in their own view (d-pad and A on a controller).
- **Bots don't all run for the same pickup:** at most two of a team go for one item, and a bot only crosses the map for something it really needs (health when badly hurt, a real gun, rounds for an empty one) or when it has met nobody for a while; squad members stay with their squad, and a squad that finds the enemy's side empty goes looking elsewhere.
- **Snipers pick better spots and stay while it pays:** no more lying at the map's edge on the ground, snipers of a team keep further apart, and a sniper stays on a spot while it sees enemies and moves on sooner when it sees nothing.
- **CTF defenders and attackers stop jittering:** a bot that loses sight of its enemy for a moment stays in the fight instead of flicking back to its post and out again.
- **Bots read the fight:** outnumbered, a careful bot falls back to a teammate; a hurt bot with teammates around fights on; some squad members slip round the side when their leader is in a fight.
- **MapMaker, Basement and below:** the grid covers the whole level, and the buildings above show on the floor you are building on (a faint wash and their outline).
- **MapMaker, more stair options:** an L, U or spiral stair can turn left (M while placing); a straight stair or ramp can run three bays or be two bays wide, and a long stair can step off to the left or right from a top landing; any stair can be wood or metal, have open treads and handrails. On the building's card, a row per stair.
- **MapMaker, stair towers:** a U or spiral stair placed over the same stair on the floor below carries it on up, storey after storey (inside, a stairwell; outside in metal with open treads, a fire escape).
- **MapMaker, outside stairs:** a stair built against the outside of a building, up to a floor already there, no longer removes that floor's wall or walls its own landing in, and the building's checks no longer call it blocked.
- **MapMaker, building a house:** a door or window goes in the wall you point at (not the ground behind it); a stair says when it starts against a wall; walls are named from the house's own side; Erase says what it takes out; a wall under the hidden ceiling opens its card.
- **Your maps always show in Custom match:** opening Play before your map library had finished loading could leave your own maps (and Community Picks) off the list until you left the screen and came back; the list now updates when they arrive.
- **Bots play the gun they carry:** with a sniper's or marksman's rifle a bot takes high spots and calls out what it sees, with a machine gun or launcher it holds lanes where the enemy was seen and keeps firing on them, with a rifle it leads the push, and with an SMG or shotgun it flanks; a picked-up gun changes its job after a few seconds. With Classes on, class bots play their class (the Marksman snipes, Defence holds, Runner and Shade flank, the Medic stays with the push).
- **MapMaker, building a house:** a door or window goes in the wall you point at (not the ground behind it); a stair says when it starts against a wall; walls are named from the house's own side; Erase says what it takes out; a wall under the hidden ceiling opens its card.
- **Fixed: a bot drawn without its body** (only its gun, rail light and marker floating) after it took the body you left when you died with shadows on.
- **St. Jasper's draws less for the same picture:** far pickups update less often, the pool's mirror is drawn only when you can see the pool, and the sun's shafts skip what can't cover the sun (docs/perf/2026-12-11-stjaspers-speed-1.md).
- **Split screen for two, a first cut:** Match setup → Players → 2 puts a second player on the screen in matches on this machine (offline and Host game), one view above the other, each with their own controls and HUD, on the same team. The second player plays a controller and on foot for now (no vehicle views, wheels, kill cam or minimap of their own yet: docs/SPLIT_SCREEN.md section 11).
- **The keys list fits:** in pause → Settings → Keys and Options → Controls, "Pick in an open menu" shows just its keys (1–9 · 0 - =) in one line, the quick messages' extra keys said in its label.
- **Goo and acid get their own burst:** goo splats pink and sticks to the ground, walls and props round it, flinging pink drops; an acid bubble bursts green, its gas rolling out as the cloud swells in. No orange explosion for either.
- **Explosions far away play smoothly instead of stuttering under load,** with fewer, larger particles to keep the cost.
- **Bots no longer pile up at ladders:** a bot on the rungs finishes its climb before changing its route, squads don't hold single file at a ladder, and a bot after a pickup past a ladder its teammates are crowding goes for something else (Iron Maw's pit ladders: no more bots stepping on and off for a minute).
- **Bots take the high ground when it suits them:** lone wolves, snipers and campers between posts and tactical bots now pick reachable upper floors and roofs that overlook the fight (not dead ends far behind it), spread over them instead of all choosing one, and keep watch from them for a short spell; squads still push.
- **Both teams get a fair mix of bots:** each side's bot filler deals the same spread of bot kinds, and snipers, campers and the other roles go to both sides evenly instead of mostly to one.
- **Squads move less like a drill team:** a bot follows its squad leader on its own clock and only re-plans once the leader has moved far enough, so a squad drifts and catches up instead of every member turning at the same moment.
- **News spreads bot by bot:** a squad's new goal, an alert, a far shot heard or a teammate's callout reaches each bot after a short, uneven moment (quicker for sharp and Hard bots); being shot at still gets an instant answer.
- **Fewer bot hitches in big matches:** a bot checking whether a vehicle fits its route spreads the check over several moments, and long route searches are shared out per moment, so 64-bot matches lose their worst stalls.
- **MapMaker: View → Fights.** In any workspace, the map's lines of sight are drawn measured in bays and coloured by the range they suit (close: shotguns and SMGs, mid: rifles and carbines, long: rifles and snipers), with the heights of low cover and how much of the map sees each spawn; a building's, wall's and spawn's cards give their fight lines. On maps with many spawns, a spawn's exposure shows when it is selected or the camera is close, and problem pins no longer cover one another.
- **MapMaker: Alt-click again on the same spot picks the part under the one picked** (a wall under a ceiling); the inspector names what the next Alt-click picks.
- **MapMaker: Alt-click (Option-click) on a building picks a single floor, ceiling, wall or stair to delete:** marked red and named in the inspector; Delete takes out just that part (one undo step), or says why it can't.
- **MapMaker: a Room drawn inside a building no longer adds walls; place them with Wall.** Where its floor is all there it does nothing and says so; where a floor was taken out it puts the floor back.
- **MapMaker: a selected building is outlined once instead of a box on every cell:** one outline of its footprint on each level.
- **MapMaker: the levels above the one you edit show as one faint outline each, not a cage of every block.**
- **MapMaker: placing a wall adds just the wall, no floor or ceiling with it:** on Level 1 over a building its ghost is the wall and its end posts alone.
- **Fewer hitches after a slow load:** on a slow machine, guns', vehicles' and props' pictures that arrive after the match has started reach the graphics card a few at a time, after characters' skins, instead of many in one frame.
- **Fewer hitches as characters come near in big matches:** a near character's sharper skin now reaches the graphics card one at a time, never several in one frame, and characters' skins load with less work.
- **Play opens a quick picker:** the main menu's Play offers Again (your last mode and map), then Team Deathmatch, Deathmatch and Capture the Flag (each naming the map it plays, kept steady between visits) and Pick map and rules…; Quick Play is folded into it, Local is now Custom match, and each play entry has a short line under it.
- **A first visit offers the tutorial on the first-launch line:** Tutorial · 2 min or Not now, asked once (Options → General still has it).
- **A key card in your first match:** a calm card with the keys to move, shoot, aim, reload, dodge and pause shows for the first 8 seconds of play, then fades; Options → HUD → Key card sets first match, every match or off.
- **Pause → Settings shows your keys:** the key list by group, with the performance tools folded under Advanced.
- **A tidier main menu:** one highlighted entry, the featured map's card with its modes apart from the blurb and its own Play button (no "Inspired by" line), News readable in full, a legible Privacy link, Profile showing your name and whether you're a guest or signed in, and no black slabs or stray coloured strips behind the menus.
- **Custom match's maps in one row:** Collection (All, Story, Arenas, Arcade, Battlegrounds), Mine, Favourites, Recent, search and Filter…; the categories, sort and view moved into Filter….
- **Saved setups in one place:** Custom match's Presets tab saves the setup by name and lists the saved ones with Load and Delete.
- **Here or Host for friends beside Start:** Custom match says where the match runs on its foot bar instead of in a menu.
- **Online opens on hosting:** Host for friends… opens Custom match set to host; joining a server by its address and another community's game list fold away; an empty list says "No games listed right now".
- **After the match: Play again, Next map, Edit a copy in MapMaker, Menu.** Offline the XP card waits for you with these buttons (a controller picks them with the d-pad and A); online it offers Ready and Vote, the host's rotation as before.
- **Edit a copy in MapMaker on map cards:** Custom match's map and the featured map open a copy of the map in MapMaker to make your own (your own maps: Edit).
- **Sights and attachments in one place, the Armory:** Profile's Optics list and the pause menu's attachment rows became a Loadout… button: in the pause menu it opens the Armory's Gunsmith panel for the gun in your hands, mid-match.
- **Your name in Profile:** a guest's name and clan tag are edited in Profile, with a card showing you as players see you; Options links there.
- **One range name:** the Armory offers Try it in the range and Try my loadout in the range.
- **Profile tidied:** one highlighted button, the favourite weapon a tile of its own, and locked titles say how to earn them.
- **Characters and Armory:** the category strip shows arrows where there are more; brighter gun pictures; George Michael is now Cosmo Peelwright.
- **Phones:** the tagline on one line, solid menu buttons over the character, the featured map under the menu, titles on one line beside Back, Character Select four across, Options' tabs with arrows.
- **Fixed:** on a Mac (and some Android phones) a match showed only the sky, with no ground or buildings, since cloud shadows came in.
- **Fixed:** cloud shadows no longer race over the ground and walls as the day cycle moves the sun or moon (it looked like flicker, worst in the morning, evening and under the moon); they are fainter at night and with the sun low.
- **Burning oil without the pulsing mound:** the glowing ring and bed under a fire's flames lie low and faint on the ground, so the slick or scorch shows through, and barely move; the flames are as they were.
- **Cleo Groovestone stands on her heels:** her platform heels keep their shape and she stands and walks on the heel and the sole's front, not on her ankles.
- **Light through leaves:** leaves and grass glow softly when the sun is behind them, most at dawn and dusk; a steady glow, calmer with Reduce flashing on.
- **Grass fades out and bends:** grass and small plants fade out one by one at the edge of their range instead of thinning in patches, and bend round players, bots and vehicles' wheels (and away from blasts) before springing back over a few seconds; on Low only blasts bend it.
- **Moving clouds and cloud shadows:** clouds drift across the sky with the wind and their soft shadows slide over the ground, walls and props (Medium and High; Low draws the clouds only), warm at dusk and dark at night; MapMaker's Map properties set how much sky is cloud, clear to overcast (map format v64), else it follows the weather. Slow and soft, never a flicker.
- **Heat haze:** the air over fires, fresh blasts and driving vehicles' exhausts ripples, bending what's behind it a little (Medium and High; slower and smaller with Reduce flashing).
- **Attachments fit their guns:** red dots, holographic and 2x sights are sized to the gun's top and sit centred and low on it (a pistol's red dot is a low plate sight), muzzle devices on the barrel, rail lights and lasers against the handguard; the extended magazine now shows as the gun's own magazine drawn longer instead of a separate magazine.
- **The flamethrower is gone.** Its pickups are off every map, and the Torch class, Chaos weapons and Roulette carry one gun fewer; molotovs, flares, fire zones and flame traps stay. A map that still places one loads and plays, that pickup giving nothing, and MapMaker offers to remove it.
- **Singularity Cannon opens a void portal:** its well is now a dark violet portal standing at the well round its black core, facing you, with its reach still shown faintly.
- **Pickup glows for everything:** powerups, throwables, jetpacks, gliders and UAVs now glow on the ground like weapons do, and a drop still falling wears a floating glow.
- **Status and powerup auras:** a frozen player is wrapped in a crystal shell, yellow-green crosses rise round anyone being healed (medic, medkit, dispenser), and each of the eight powerups has its own aura in place of the flame at the feet.
- **Acid and gas clouds show their reach on the ground:** a green poison patch with a bright rim lies under every toxic cloud, the dome over it now very faint, and acid bubbles burst with a green splash.
- **Goo Gun puddles:** goo now lies as a glossy purple puddle with rising bubbles, and each blob lands with a purple splash instead of a pink flash.
- **Pistols and revolvers sit in the hand in third person and on Character Select:** the grip in the shooting palm, the fingers round it, the web high on the backstrap, the fingers round the strap under the trigger guard, the trigger finger at the trigger and the other hand round the shooting hand (it stood on a flat palm, both hands clasped under the gun).
- **The second hand wraps the pistol in third person:** on Character Select and in play the support hand's fingers now curl round the front of the shooting hand to the grip's far side, under the trigger guard, instead of sticking straight out ahead under it.
- **Arms hang naturally holding a pistol:** characters no longer hold a pistol up at eye level with their arms raised level with their shoulders (Ziggy, Patton, Cai); the hands sit a little under the shoulders and the elbows bend and hang, the gun still pointing where you aim.
- **Held pistols look their size in third person:** a pistol in a character's hand is drawn a little bigger (1.15 times) in third person and on Character Select, so it no longer vanishes in a large hand (long guns keep their size); first person, pickups, hit boxes and every gun's numbers are unchanged.
- **Gloved hands close round the gun:** long-fingered gloves (the pirate's) no longer stick their fingertips out below a pistol's grip, and thumbs lie along the gun's side instead of up along the slide.
- **Characters' fingers move on their own:** on almost every character each finger now bends by itself and the thumb moves with its hand's thumb, so a trigger finger can lie on the trigger and the other fingers close round a grip (most characters' four fingers bent together as one paddle and their thumbs stood rigid).
- **Fire effects draw their burning rings, fire domes and fireball cores:** the Fire VFX pack's ground rings, domes and the glowing heart of its fireballs now show in the game (they drew nothing, or only flat orange blobs).
- **Portal looks:** MapMaker's portal inspector gains a Shape (gate, oval, round) and a Look (the pack's eleven colour sets), and a portal now shuts and opens again as someone steps through instead of flashing.
- **Areas of light:** King of the Hill's hill wears a rim in its holder's colour, bomb sites ripple, rescue zones stand under a soft pillar of light, gravity zones lift or press, spawn protection is a rim at the feet, and MapMaker's new Area of Light puts a glow, rim, pillar, ripples or lift on the ground under any light.
- **Fire in flight:** flares and molotovs fly as fireballs, flame traps shoot real fire instead of a pale yellow beam, and fire zones and flame traps burn a ring on the floor.
- **Stream hits are lighter on the network:** a host sends a held stream's hits only as often as you see them, so big fights cost every player less; damage and effects are unchanged.
- **Goo and other stream hits are no longer explosions:** their hits are a pink splat or a pop of their own, without the grenade's fireball, scorch, smoke, shake or boom, so big fights with these guns run much smoother on every map.
- **The scenery past the border costs less to draw:** its rocks, walls, containers and city blocks are drawn together instead of one by one (St. Jasper's 281 pieces now 11, city maps' 600 now 30-40), the picture unchanged.
- **MapMaker: openings and doors on the wall's card:** with Select, click a wall (a building's or a tile's side) to change its opening and its doorway's door (kind, opened by walking up, pressing E, locked or a button, starts open); logic can name a building's doors. The Walls tab and tool are gone, and Gameplay keeps only free-standing gates and force fields (docs/MAPMAKER_SHELL.md).
- **MapMaker: saving a structure with many copies is quicker to undo and redo:** only the plants, paths and props near the change are drawn again, not the whole map.
- **Lava glows orange on High again:** lava and acid pools no longer turn cream-white on the High look (the mist burns off them, and their glow is no longer clipped).
- **Glow lights the room on maps with no lamps:** Grid Rings, Void Yard and Sky Islands' lava pool now cast their glow on what is round them.
- **Splats no longer stick to moving things:** blood and oil stay off your gun, your view's head and the spinning pickups (and every player's body and gear, rounds in flight), so none hang in the air after those move.
- **Big maps draw a little lighter, most on tablets:** the models' hidden originals no longer get checked every frame (two fifths less of that work on St. Jasper's), the picture unchanged.
- **A first visit starts with the buildings round your spawn drawn:** the map's structures near the spawns download before the guns, and the match waits for those round your team's spawn (up to 40 s; the loading screen counts them: "Buildings round your spawn 120 / 608"); the rest of the map comes in after, as before. A slow line or a tablet no longer starts a match among half-missing walls.
- **Smoke, broken glass, debris and spent cases cost less in a big fight:** a smoke grenade's cloud is now one drawn piece instead of 22, and every glass shard, debris chunk and spent case of a kind is drawn together, so a busy fight has far fewer things for the game to look at each frame; they look as before.
- **Big fights keep their frame rate on any map:** when frames start running late the game now trims what you can't see (far characters animate a little less often, fewer far characters cast shadows, far hits throw fewer sparks, far effects and splats are thinned) and gives it back once frames are on time; nearby fighting is never cut. Works the same on every map, community maps included (docs/perf/2026-12-07-big-battles.md).
- **Blood and oil splats cost less to land on any map:** a splat looks only at the surfaces near it (a fifth to two fifths less work a splat).
- **No more stalls as a big fight comes into view:** a match's shots, hits, blasts and kills no longer hold up the frame while their flashes, tracers, holes and blood are set up; that work runs on the frame's own time, nearest first, and starting any effect no longer gets slower the bigger the map is.
- **Far effects cost less in big fights:** while frames run late, effects far off or out of view move every second or third frame (keeping their timing) and far blasts throw fewer, shorter-lived chunks; a burst of kills near you lays its blood pools over a few frames instead of one; anything near you looks exactly as before, on any map.
- **Fewer garbage-collection pauses in big fights:** effects' particles, fires and smoke, tracers, splats, new bodies and falling debris now reuse what they made instead of making new objects every frame (an effect's frame makes a third to a fifth of the garbage it did), so the long pauses that clear it come less often, on any map.
- **MapMaker: buildings adapt:** gable, hip, lean-to and dome roofs from the footprint, L, U and spiral stairs that bots climb, rails round stairwells, supports under rooms drawn over open ground, Dig basement, the hover and "Why this shape?" say which rule made a part (with switches), and the building card checks it can be walked and has headroom.
- **Holding a pistol in first person no longer costs frames:** your own hands on a pistol took about 9 ms a frame since the grip fix of 2026-12-07 (more on arms-only view); now well under 1 ms, the hold looking as it did.
- **MapMaker: one grid with names, and a simpler shell:** the 4 m bay grid is always on with its rows lettered and columns numbered (the pointer's bay, sizes and the hover card read in bays), new maps start with a room of parts (or an empty site) on Build → Parts, a File menu holds New, Open, Save (the first asks the name), Versions, Export, Import and Play with friends, Map settings became the Map card's five sections, Test left the workspace bar (▶ Play test with its bots ▾ and ▶ Here stay; Bot test and Plan view are in View), and problems show as numbered pins on the map.
- **Glowing surfaces light what's round them:** neon tubes, light panels, glow trim, beacons, lava and acid cast a steady light of their own colour on the walls and floor near them (the nearest at once: Low 4, Medium 8, High 16; outdoors dimmer by day on a day-cycle map); MapMaker has a Glow light switch and strength on each glowing block and liquid.
- **Shots and blasts light the world:** muzzle flashes and explosions throw a brief warm light on the walls, floor and faces round them, at night and indoors most of all (the nearest few at once: Low 2, Medium 4, High 8); with Reduce flashing on it is dimmer and eased, a gun firing one steady glow, never a flicker.
- **Big fights' debris costs less:** blast and break chunks are drawn together in one go and at most 160 lie about at once (the oldest go first), so a crowd's grenades no longer pile up hundreds of extra draws.
- **Fire looks like fire, smoke moves smoothly:** burning patches, fire zones, flame traps, burning vehicles and wrecks, braziers and torches burn with Binbun's Fire VFX (licking flame tongues, a bright yellow-orange core and darker red tips), and smoke no longer stutters: puffs keep their shape, nearby fires and smoke columns don't restart as you turn, a smoke grenade's cloud grows smoothly at any frame rate, and a vehicle catching fire no longer leaves a dark disc rising over its smoke
- **The pause menu says Resume once:** the Match tab's Resume button shows its key (Esc), the Back button and the doubled "Esc Resume" hints are gone where they did the same; elsewhere Back goes back.
- **MapMaker: Esc closes the Logic panel.**
- **Structure Designer shows only the structure:** the map's Logic panel closes as it opens, the map's Validation and problems count hide (its own issues are in its panel), and the Outliner lists the structure's things.
- **Online screen in plain words:** no developer commands, and the "On your network" card fits on screen at 1280 x 720 and scrolls into view on a phone.
- **Armory tags say how shots fly:** Bullet, Pellets, Beam, Instant or Projectile instead of "Hitscan".
- **MapMaker: posts where walls meet, clean wall tops, and the Post part:** buildings get posts at their corners, T and X joins and free ends in their style's look (square, timber, stone quoins, pillar, column; the building card's Posts row turns them off or changes the look), half walls, railings and parapets meet with clean caps and copings, and Post, Pillar and Column in the Build palette put one on any bay corner (Shift+click takes one out); old tiles' stairs now show where they arrive on the level above, and a prop dropped over a stairwell lands on the stair below.
- **No more skin shards round the pistol's grip:** in first person the support palm now lies on the shooting hand's fingertips (they poked out beside the grip), and a hand whose fingertips are joined no longer tears into needles through the gun.
- **No thin coloured lines on your hands:** the forearms and hands no longer pick up slivers of the clothes' colours along their texture seams (Cai's blue lines on the back of the hand).
- **MapMaker: a cleaner level view, and Plan view as a floor plan:** one grid on the level you edit, round the pointer and fading a few bays out, with the level tinted and named by the pointer; levels above cut away to faint outlines; the Build tool's preview outlined on the floor (dashed where hidden) with a drop line to the ground from upper levels; PgUp/PgDn glide the camera a storey; Plan view (K) draws walls solid and you can build in it, in the Structure Designer too.
- **MapMaker: build anything anywhere:** a wall, a doorway, a stair or a ceiling drawn on open ground stands there on its own (touching a building it joins it, one wall between), Ceiling and Roof are parts of their own, and a room's floor, walls and ceiling come out and go back one at a time (Shift+click with the part).
- **Shots and blasts light the world:** muzzle flashes and explosions throw a brief warm light on the walls, floor and faces round them, at night and indoors most of all (the nearest few at once: Low 2, Medium 4, High 8); with Reduce flashing on it is dimmer and eased, a gun firing one steady glow, never a flicker.
- **MapMaker: the Structure Designer:** + New structure (My structures, the Parts tab, Ctrl+K) or Open in designer on a copy opens a design space of its own: flat ground with the earth cut away under a datum line, every level from the basement up, the Build tool, props and lights that belong to the structure, an issues list, Test structure and its own undo; Save names it, draws its picture and updates every linked copy on the map in one step (growing it west or south moves none of them), and a map with an older copy offers Update to rev N.
- **Riot Shield held alone looks right in first person:** its inside shows its own textures, and its window's edge is smooth instead of a saw of triangles
- **Pistol after the Riot Shield: the crosshair is clear:** in full-body first person your own body no longer keeps the put-away shield in front of the camera
- **How to plant the Riot Shield:** with it in hand the ammo panel shows "Plant as cover" and your Reload key (or the controller's X; touch's button reads Plant), and Options → Controls lists Reload as planting it
- **Burning oil looks like fire:** a lit patch catches from where the flame reached it and runs across in under half a second, glows like embers in its own shape and chars dark, with licking flames, a dark smoke column, rising embers and a warm light; it dies down unevenly and leaves a scorch (calmer with Reduce flashing).
- **Blasts leave their mark:** a scorch on the ground and nearby walls, small fires from incendiaries or oil, a smoke plume lit warm from below, debris and dust of what was hit, a low dust ring, and plants bending away.
- **MapMaker's Test carries less:** while you playtest, MapMaker's own page (its panels and lists) steps out of the way and comes back when you return.
- **St. Jasper's in a big fight runs faster again:** blood and oil splats are built a few a second however fast your screen draws (a big fight built dozens a second at a high frame rate), and specks far away aren't built at all.
- **Your gun is ready when the match says so:** after a reload or a weapon switch under latency, your shots go off on the same input the match fires them (they could come a tick or two apart, or not at all).
- **One shot, one bullet hole:** the Heavy Revolver (and any gun whose round goes through a wall) no longer leaves two holes a few centimetres apart; the round you see land is where the match says it went, its hole the only one, and a round that hit someone leaves no hole in the wall behind them.
- **MapMaker: structures on any hillside:** pick a building under My structures and click the map to place a linked copy that Snaps to the ground (its average or lowest point) or stands at a Free height (R turns it); its ground Fits round it, is Cut under it or Left as it is (basements always sink into the earth), Bake into the ground writes it into the terrain, and Edit in place changes every copy at once, each copy outlined and tagged.
- **Pistols and revolvers sit in your hands in first person:** the grip goes deep in the shooting hand with the fingers wrapped round it and the index along the frame as a trigger finger, the support hand snug round it; big or thick hands (George S. Patton's) no longer hold the gun over flat fingers.
- **Splats wrap over what they land on:** oil, goo, blood and scorch lie on a road or path's top (not under it), follow slopes, bend over kerbs and props, and a splash beside a wall runs down the wall; each has its own irregular shape that spreads in from the hit, a darker rim, oil's faint rainbow sheen, goo's wet pink and blood that darkens and dulls as it dries.
- **Quick messages go out while you're down:** a line from the quick-message menu or the quick-chat wheel sent while you wait to respawn now reaches everyone (it was dropped without a word); Follow me and Hold here order your bots only while you're up.
- **Riders sit on their seats, whatever their size:** a vehicle's riders no longer sink into the cushions or float over them when they got in from afar or mid-stride; each body's hips rest on its seat.
- **A quick tap of Tab shows the scoreboard, even on a hitch:** a tap during a slow frame no longer flicks the weapon wheel open and shut (picking from it) instead of showing the board.
- **MapMaker: a stair brings a small landing:** a stair now adds only a landing floor on the level above (its stairwell and the spot where it arrives, no walls or roof) instead of a copy of the whole storey below; add walls and a roof yourself, or draw the rest of that level with Room or Floor and it joins the landing.
- **The menu's first download is 49 kB smaller** (808.6 → 759.5 kB gzip): the weapon and vehicle tables, the match's input code and a lighting table load when they are needed, not before the menu.
- **MapMaker: design each floor:** a room drawn inside a building walls a room in it (on any storey), props land on the floor you're editing instead of the roof above, and going up a level shows where each stair arrives (its stairwell and top step) over a faint trace of the walls below; going down shows the opening each stair needs above.
- **Your shadow in first person, always:** with Arms only, a shield on your arm, a hat or cape that would fill the view, or seated in a vehicle, your body still casts its shadow on the ground (it was hidden and cast none); Full body is unchanged.
- **MapMaker joins what touches:** a room, floor or preset drawn against other buildings, or over one, makes one building with one wall between rooms (an opening there goes through that one wall); maps whose buildings already touch show one wall there too.
- **Openings inside a room build their wall:** click a door or window on an edge between two bays with no wall, and the wall comes with it in one step.
- **Shields on your arm face forward in first person:** the Gladiator, Riot, Zulu and Space Shields no longer look turned in toward the middle of the screen; each faces out ahead as if strapped to your forearm, sitting a little further out and lower so your view stays clear.
- **The Zulu Shield is carried the right way round:** its stick and bindings face you, with your left fist round the stick at its middle, and the plain hide faces the enemy, in first and third person, Character Select and on the ground; it blocks and wears exactly as before.
- **Explosive barrels and gas cylinders tip, roll and blow on a hard hit:** walk, drive, shoot or blast them and they move, roll downhill and settle, the same for everyone; a hard knock lights a short fuse, so a barrel thrown by a blast bursts where it lands. MapMaker's inspector can keep one fixed (Physical off).
- **Your eyes adjust to the light, and each sky has its own colour:** a dark room opens up after a second and stepping out into daylight is bright for a moment before it settles (with Reduce flashing on, slower and never brighter than normal); sunsets look warm, nights cold and storms grey, blending as the day cycle turns, and MapMaker shows each sky's grade.
- **Bullets hit props by their real shape:** rounds fly through the gaps in chairs, tables, desks and benches and hit what is behind them, and hit a leg or a seat where it really is, instead of stopping on an invisible box round the prop; walking and cover are unchanged.
- **MapMaker's plain tiles are parts presets now:** the Corner, T-Junction, Clear and Windowed Corridors and the Platform with a railing moved from Tiles to the Parts tab's Presets; a click places one as a building of parts you can change with the Build tool.
- **The bay inspector opens in Tile View:** select a building and press Bay inspector… (or Enter) to pick a storey and a bay on its plan and set each side: a wall, no wall, a door or a window.
- **MapMaker's tour teaches the Build tool:** draw a room, give it a door, then a spawn, a pickup and a test.
- **Map step lists run without a browser:** the steps agents write for a map run through MapMaker's own actions in seconds (`tools/maps/apply-steps.ts`), giving the same map as clicking through MapMaker.
- **Sword and shield fighters hold the sword like a sword:** in Character Select and third person, Decimus Stonejaw and Julius Caesar stand with the elbow bent, the gladius upright at the waist with its edge to the front, the hand a fist round the grip; swords held alone (the katana) also turn their edge to the front and close the fist.
- **The Zulu Shield is a real war shield:** 1.45 m tall and 0.55 m wide (it was 1.23 × 0.43), reaching the chin, in every view and as the hit shape that stops rounds; it turns blows over the same arc as before.
- **Spears are spear-sized in others' hands:** in Character Select, third person, on the ground and thrown, the Spear is a 1.9 m spear with a slim shaft instead of a thick club-like pole, and a spear carried beside a shield stands upright in the right hand instead of floating level across the shield; your own first-person spear is unchanged.
- **Metal and glossy surfaces reflect the sky** (Medium and High graphics): guns in your hands, containers, drums and other metal pick up the sky's colour, by day, at sunset and at night, changing with the day cycle and calmer indoors.
- **Big matches are lighter:** other players' character textures load at half size and sharpen as they come near (about half the characters' video memory, nothing changes on screen), nearby players' shadows are drawn once instead of three times on High, and players joining or respawning build faster.
- **Shields wear down and break, and are a bit bigger:** what a shield stops (rounds, blows, and now blasts in front of it, which wear it hardest) comes off its own health, shown as a bar under your ammo; it dents and cracks under half and splinters near the end with a crack you can hear, then breaks into pieces and your other weapon comes up (a whole one next life or from a pickup). The Riot Shield now covers you to the knees, the Gladiator and Zulu Shields are about a sixth bigger.
- **Smoother movement online:** when the host nudges you back a little (being hit, a bad connection), you glide there over a tenth of a second instead of popping; big jumps (respawns, teleports) still happen at once, and your shots always go from where you really are.
- **You notice night sight now:** playing a robot, alien or cat, your eyes adjust at dusk and dawn with a soft green-blue edge and a quiet whirr, purr or hum, and a small eye by your health fills as night sight comes on.
- **Every weapon now turns up in a themed weapon set:** Military gains the ten newer real-world guns (Covert and Duty Pistol, Scorpion Evo, Micro Uzi, P90, APC9, Jungle Carbine, M1 Garand, Squad Rifle, HEAT RPG) and the Riot Shield; Medieval the Gladius and the Gladiator and Zulu Shields; Chaos the Flamethrower and Heart Taser.
- **A shield beside a sword or spear looks right in first person:** its face points out and you see its plain inside with your hand on the grip, your sword hand closes in a fist round the handle, and the shield tucks down out of the way while you swing so the blade passes in front of it.
- **No more lag at dusk and dawn for characters that see in the dark.** Playing a robot, alien or cat, every frame of each dusk and dawn of the day cycle took about a third of a second (around 4 fps) while night sight eased in or out, on St. Jasper's most; it now costs nothing.
- **Plant the Riot Shield as cover:** Reload with it in hand sets it down in front of you, a tall middle that hides you standing between two lower wings that hide you crouched; it stops every round until it breaks, and Use beside it takes it back. Bots carrying one plant theirs in a fight at range and hide behind it.
- **MapMaker redraws only what an edit changed:** a Build tool edit on St. Jasper's is drawn again in about 55 ms (was half a second), and Test starts about two seconds sooner; an arch or door on a wall that meets another wall at a corner no longer runs into it.
- **Melee weapons are held like melee weapons, not guns:** swords, knives and axes in one hand in a ready guard at the side, blade up, and the spear low in both hands, point forward, in Character Select, third person and first person (in first person a sword stands upright in your right hand at the edge of the view, the spear low in both hands with its head ahead, the Battle Axe in both hands with its head up).
- **The main menu in three groups: Play, Make, Collect.** Play (Play, Story, Quick Play, Local, Online) first and largest, Make (MapMaker), Collect (Characters, Armory); Options and Profile are icon buttons in the top corner, in view on every window size. Q / E (LB / RB) jump between the groups, O (controller Menu) opens Options.
- **A sent crash report shows its code** (like `#1d50cff7`): mention it when you tell us about the problem, and we can find that exact report.
- **A character's portrait framing shows on Character Select as soon as it's saved,** no longer only after the portraits are next captured.
- **Ranks rank names up instead of doubling their titles:** with Ranks & badges on, Gefr. Otto Brandt, Doc Seraphine Vale, Master Bodhi, Lancer Mei, Brigadier Fudge and the like show the rank in place of their own title ("Sgt. Otto Brandt"), as Det., Dr., Sarge and the Army's ranks already did; off, every name keeps its title.
- **MapMaker: the Build tool (Shift+O, the new Parts tab).** Drag rooms and floors on a 4 m bay grid, then walls, doors, windows and arches on their edges, stairs and ladders up a storey; a building is one set piece of parts (map format v60) with its own inspector, saves to My set pieces and places turned; plain room tiles Convert to parts.
- **Robots' legs are rigid metal.** Botboy, Slugger Boltsworth, CRT Robot, Crushinator 4000, Emerald Robot, Field Medic Automaton, Sully, T-350 and Tik Winderly now hinge at the knee, ankle and elbow instead of their shins bending like rubber; Botboy hovers with his legs straight and a little wider than his hips, boots apart.
- **Props fade between their far and near looks.** A shelf, a chair or a crate changing its level of detail now dissolves from one look to the other over a third of a second instead of popping, a prop whose model arrives late fades in, and the props nearest the spawns load first.
- **Crash reports keep their stack frames.** Safari's and Firefox's frames (`function@file.js:line:col`) were blanked as if they were emails; they now keep the function and file, and an iPad's reports say iPadOS instead of macOS.
- **Shields block.** A shield on your arm stops most of a bullet, pellet, arrow or blade that hits its face from the front (Riot 90 %, Space 80 %, Gladiator 75 %, Zulu 65 %); blasts, and anything from the side or behind, still hurt.
- **Raise your shield.** With a shield in hand, or beside a Gladius, Knife or Scimitar, right mouse (LT) holds it up over your chest and face: you walk a little slower and can't sprint, and can still swing. Others see it raised; bots raise theirs when you close in.
- **The first-person shield faces forward,** its inner rim edge-on toward the middle of the screen, and the shield bash now drives it out and across.
- **With a shield worn, the blade is held low at your side** in third person, no longer raised at face height like an aimed gun.
- **Your own swing shows in third person.** Swinging a blade or bat now plays the swing on your character, as others always saw it.
- **High graphics on an iPad no longer loads to black.** High on an iPad or iPhone leaves out ambient occlusion (its extra screen-sized buffers were more video memory than Safari gives a tab); if a graphics effect can't get its buffer on any device it switches itself off and the match goes on, and an error in one frame no longer stops the game drawing.
- **MapMaker: Build up.** On the level above a room, the Walls tool (or Place with a Room) offers "Build up: add a storey over Room": a click adds a storey with the walls and windows of the one below (doors become walls), ready to edit; also in the selection menu and the inspector.
- **The Goo Gun and the Acid Blaster (was the Bubble Blaster) shoot what their colour says:** the pink gun is now the Goo Gun (pink goo), the green Biohazard gun the Acid Blaster (green acid bubbles); your loadouts keep them.
- **Every Character Select tile takes a click on a wide screen** (the 9th and 10th in a row didn't), and the Armory's right column too.
- **MapMaker: Add supports.** Select a building hanging over a slope and Add supports…: timber, stone, steel or concrete posts down to the ground every one or two bays, with footings, a beam under the edge and braces where the drop is tall, all one group and one undo step.
- **MapMaker: a ceiling on any piece.** Corridors, stairs' tops and pack pieces take the rooms' Ceiling choices (roof, skylight, beamed roof, vault); Add ceiling… gives a whole selection one, set pieces and blocks included.
- **MapMaker quick wins:** the camera reaches every build level; the ground turns see-through on a hillside storey too (View → See-through ground, [ ] sizes the circle); a stair's ghost shows where its headroom is too low; the Stairwell's copies are its options (Open under, Below ground); Ways up groups stairs, ladders and lifts in the Build palette; time of day and a Walkable overlay in the View menu; Ctrl+K searches every tool, setting and piece; one-click fixes in the issues list; an undo history list; the outliner names levels as the level strip does.
- **A quick tap of Tab shows the scoreboard even during a hitch;** a slow frame no longer turns the tap into a weapon-wheel hold.
- **St. Jasper's gym and pool, second pass.** The gym and pool move south to meet the tree line by the road; the pool is joined to the gym by a locker wing (locker rooms, showers, a hall up to the deck) with a spectators' gallery over it behind a half wall; the pool gains starting blocks, backstroke flags, a pace clock, a diving board, a lifeguard chair, benches and banners; the gym's front gets a hallway, weight room, office, washroom and a mezzanine, a limestone front with an arched entrance and a round domed corner tower.
- **Every character stands on re-seated legs.** The rest of the roster (George Washington, Elder Tomo, the animals, robots and the rest) was rebuilt with the hip and ankle joints re-seated, so their feet stand under them with the soles flat.
- **MapMaker can't crash-loop on a big map.** If the tab closes unexpectedly while MapMaker is checking navigation, it reopens with navigation checks off and a notice with a button to turn them back on; the check also uses less memory (St. Jasper's opens again).
- **MapMaker keeps your last ten saves of each map.** Open… → Versions… lists them; Restore brings one back as an edit you can undo.
- **MapMaker's unsaved drafts are kept in the browser's larger map storage**, ten maps' worth, and it tells you if a draft couldn't be stored.
- **Prize bubbles go "bloop" when you find one:** the synthesised Bubble sound.
- **Character Select shows 10 to a row on a wide screen** (16:9 from about 1920 across, and ultrawide); smaller windows and phones are as before.
- **Dual wielding is called Akimbo** in Match Setup, the Host tab and a dedicated server's rules.
- **Guns no longer look shrunken in first person.** Every gun in your hands is drawn about a third larger (its own narrower lens, as most shooters do), so the Blast Rockets read long and the pistols full size; big gloved or furry hands are drawn no larger than a real hand. Aiming down the sights and third person are unchanged.
- **The newer characters stand better.** Their hip and ankle joints are re-seated from the model (hips in, ankles down into the shin), so George Michael, Swisha Sweets, Kix Vantharr, Churchill, Patton, Lucius Gravitas and the rest of the round of 2026-11-28 stand with their feet under them and their soles flat, like The Dapper.
- **St. Jasper's chapel: side aisles you walk, in left and right from the doors.** Enclosed aisles open into the pews through low arches; a wider entrance hall sends you round a screen; at the east end an organ chamber, a hallway behind the altar to a way out, and a stair down to a small basement with a reward (new: Chapel Narthex (wide); options on the Nave Bay, Lean-to Aisle and Chancel).
- **The day cycle moves smoothly:** the sun, light and sky turn every frame instead of in 5-second jumps, and shadows creep along about once a second without a hitch (Low graphics keeps the 5-second steps).
- **St. Jasper's Aldergrove Hall has a stair tower on its south front:** the stair rises in a battlemented tower beside a porch with a red-brick round-arched door, the floor above steps back behind a parapet with a deep round window, and a round turret stands at the corner (MapMaker: Stair End Bay (tower front); the Rose Window's Deep variant).
- **Interiors sound like interiors.** Under a roof every shot, footstep, reload and impact (yours too) rings in the room's echo, a short one in rooms and corridors and a long dark one in halls, gyms and hangars; MapMaker's Ambience has an Indoors bed (office hum, hall, cellar drips, hangar) that fades in as you walk inside while the outdoor bed fades down. St. Jasper's buildings play the Hall bed.
- **Fixed: a day cycle picked in the Host tab now moves the sun** after the restart (or the next round) on the same map; before, only a new map started it.
- **Frame each character's portrait yourself.** The Character Manager has a Portrait tab: turn, zoom and move the character in a live view, pick a pose, see the picture at Character Select's sizes, and send the framing with your other character changes (or reset it to automatic).
- **The three campaign bosses draw as themselves** (Emperor Kronax, The Unhour, Inquisitor Vesk Tockley) in the Character Manager and wherever an NPC uses them, instead of the default character.
- **Character Select portraits framed by hand** for 233 characters (the owner's Character Manager save); Duke Dashwood is now Chesta, Swisher Sweets is Swisha Sweets, and Fishy Fred is large.
- **The owner's character names and sizes of 2026-12-01.** About 45 characters renamed (Lenny Peelington is George Michael, Swish Holloway is Swisher Sweets, The Dapper is Dapper Dan, Newt Calloway is D-Newts, the T-TreeFittys are T-350s…), four made large (Swisher Sweets, Crushinator, Quartzanox, Kix Vantharr), the Celestial Knight and the Sun Priest float, and the rows in the owner's order.
- **The owner's character names and sizes of 2026-12-01.** About 45 characters renamed (Lenny Peelington is George Michael, Swish Holloway is Swisher Sweets, The Dapper is Dapper Dan, Newt Calloway is D-Newts, the T-TreeFittys are T-350s…), four made large (Swisha Sweets, Crushinator, Quartzanox, Kix Vantharr), the Celestial Knight and the Sun Priest float, and the rows in the owner's order.
- **Day cycle: the time of day moves during a match.** A map can set a day cycle in MapMaker (Map properties, beside Time of day: 12, 24, 48 or 96 minutes a day) and the host can play another or none; the sun and moon move, the sky and light change, and lit windows, outdoor lamps and the night crickets come on at dusk. Characters that see in the dark (Vex Scrapjaw, robots, aliens, cats; a Character Manager setting) get night sight.
- **Maps cycle by default:** every map goes through a whole day in 24 minutes, starting at its time of day, unless its maker picks another length or Off (fixed time) in MapMaker; the host can still play another or none.
- **St. Jasper's entrance cairn back to its squared stones** under the open reddish arch (the owner preferred the first version).
- **St. Jasper's chapel front made symmetric:** two matching round turrets at its corners and one great pointed window with stone mullions nearly filling the wall between them, over the centred porch.
- **St. Jasper's entrance cairn rebuilt like the photos:** one pointed outline of rounded field stones with an open niche and a flame near the top; post and chain edging along the walk and a round window on Aldergrove's south front (new MapMaker props: Fieldstone Cairn (open arch), Post and Chain Edging).
- **St. Jasper's gym and pool rebuilt.** A barrel-vaulted court of warm wood planks on dark wood arched ribs, hoops, court paint, a scoreboard and bleachers, doors at both ends; the pool as its own wing to the east; the Vault Bay's arched variants are warm wood now.
- **Vex Scrapjaw is a robot.** He sparks and leaks oil instead of bleeding, his bots carry robot names, and his bio says what he is.
- **Vex Scrapjaw's right leg fixed.** Rebuilt from the owner's re-rig: his right foot turns at the ankle again instead of about 5 cm behind it, walking and crouching.
- **The menu's size check counts what players download.** CI fails only over the menu's gzip budget (810 kB); over the raw total (2835 kB) it prints a warning.
- **St. Jasper's chapel rebuilt from the owner's photo.** A tall crenellated west front with a deep porch, a broad three-lancet window, a square tower and an eight-sided turret; a three-storey nave with tall stained windows seen inside and out, the rear gallery over the entrance up two spiral stairs, a chancel, and an open lean-to aisle along the south side; Lantern Hall's roofs are solid now (new set pieces Chapel West Front and Chapel Lean-to Aisle; a Height option on the chapel pieces).
- **St. Jasper's corner, gate tower and north end from the owner's photos.** DeVarne's gate tower is a five-storey block with its turrets above it; its north end has windows on every floor and a crenellated entrance bay with the notice kiosk and a bin beside it; a small hooded door at the foot of the DeVarne–Wexcombe corner and a spruce in the court (new set piece options: Gate Tower Tower, Stair End Bay End front, Entrance Porch Head and Small door beside).
- **Matches end smoothly.** When a match ends while you run or shoot, you stop where you are instead of freezing and being tugged back, and the scoreboard is ready when it comes up.
- **Botboy's feet sit level while he hovers.** His thruster boots no longer tip their toes up.
- **The Battle Axe is a shotgun first.** The trigger fires its blunderbuss and right mouse swings the axe; it's held level like a gun, and bots fire it first too.
- **Seven more maps sound like their place.** Bunker Cross and Coldwater Gulch play desert wind, Eagle Spires a cold mountain wind, Dead Reel the city, Outpost Siege machinery, and Pantry Raid's giant kitchen is quiet.
- **Quick Play: Capture the Flag replaces Horde; Horde is put away until it's reworked.**
- **Standing legs no longer wrung.** On Character Select and standing in a match, a character's shin faces where its foot points: no more shin curving in with the foot rolled onto its edge (Elder Tomo's right leg).
- **Names go through the word filter.** A username the chat filter would mask can't be picked, a guest name it masks becomes "Player" and a clan tag it masks is dropped; hosts check again when you join.
- **The main menu's lower entries stay put under the mouse.** MapMaker, Characters, Armory and Options no longer go dark and vanish when you hover or pick them, and Options stays clear of the bottom bar in short windows.
- **Fort Meadow and Sushi Belt Sumo only in their own mode.** Fort Meadow comes up only for Fort Wars, and Sushi Belt Sumo and Grid Rings only for Disc Arena, in Quick Play, rotations and votes; in MapMaker, a Fort Wars or Disc Arena map offers just the modes ticked.
- **St. Jasper's sounds calm.** The campus bed is a soft breeze through grass and trees, as quiet as the other maps' beds; the crows and calling birds are gone.
- **Every map sounds like its place.** Sunstone Crag plays desert wind, not cave drips; beaches, the ship and the prison island play surf; jungle ruins play the jungle; city maps that hummed like a space station or chirped with crickets play the city; temples and the lodge in the woods play the woods.
- **Jump the dunes without fear.** Vehicles no longer take damage landing from ramp and dune jumps (Sunstone Crag's in the buggy included); only a fall of 25 m or more still dents one. Crashes into walls hurt as before.
- **St. Jasper's corner and gate tower as photographed.** DeVarne's gate tower is a five-storey block with its turrets above it (Gate Tower Front option Tower: Five-storey block, or Over the roof as before); the mess hall has an arched door in the inner corner by the porch, a spruce stands in the court, and a notice kiosk by DeVarne's north door.
- **DeVarne's offices as photographed.** The Admin Bay (St. Jasper's DeVarne Hall) has office fronts: one office behind a panelled partition with reeded glass in oak frames (it breaks), the other's door half-glazed, a capped wainscot, a picture rail, oak posts, framed pictures and a grey-green hall floor (Admin Bay option Fittings: Office fronts, or Plain walls as before).
- **Unlocks.** A few characters, weapons, maps, modes and MapMaker Style Packs are earned by levels, challenges or prize bubbles hidden on maps; locked ones show how to earn them, and the post-match screen reveals what you unlocked. MapMaker has a Prize Bubble piece.
- **XP and levels after the match.** After the scoreboard, a screen shows the XP the match earned, your level's bar filling (a level-up glows calmly), the match's stats and a row for unlocks to come; nothing shows during play. Your level is on your profile card.
- **Floating characters point their toes down.** The Veiled Vanguard and Mujina (and every hovering character) let their feet hang as they float, toes down and knees soft, instead of standing on thin air; Botboy holds his straight and together, soles flat, like the jets under his feet.
- **St. Jasper's outside details.** The Collegiate stone halls' windows have red brick surrounds with brick quoins, and their buttresses' set-offs slope; the main entrance porch has glazed double doors standing open under a fanlight, a three-light window over it, and sloping set-offs on its buttresses (Entrance Porch options: Doors in the arch, Window over the porch).
- **One-tap Play.** The main menu's first entry, Play, goes straight into a match against bots (your last Quick Play mode on a map picked for you, named on the button), and the menu loads that match while you look at it, so it starts sooner.
- **Eleven new characters and a new Ricochet.** Ricochet has a new main look, with the pearlescent one as his female variant; new are a Roman senator, a Royal Engineers officer, a banana-suited showman, a basketball player, two robots and five aliens and spacefarers.
- **Six more in the owner's own models, and the Heart Seeker.** The Hornet (a spiked needler), Flak Cannon (a heavy two-barrel cannon held by both grips), Laser Blaster (copper coils), Pulse Pistol (cyan cells), Builder (a yellow building tool with a blueprint screen) and the healing sidearm, renamed the **Heart Seeker** to match its new model (its emerald chamber glowing), take the owner's models; their lit parts glow steadily.
- **The last weapons in the owner's own models, and the Rocket Launcher aimed beside its tube.** The Oil Slicker (a cryo-gel sprayer), Disc Launcher (a ricochet launcher, aimed down its own flip-up sights), Arena Disc (a horizontal disc crossbow), Bubble Blaster (pink), Goo Gun (a biohazard rifle, held at the shoulder now), Flamethrower, Freeze Ray (a Viking pistol), Knife, Battle Axe (Viking) and Spear (obsidian, thrown as itself) take the owner's models, their lit tanks and crystals glowing steadily; the frag and smoke grenades are an MK2 and an AN-M8, and the 40 mm round, the swarm's rockets and the RPG round fly as models. The Rocket Launcher takes its heavy anti-armor model, aimed from beside the tube as a real AT4 is, so its rear flare stays out of the middle of the view. The Lever-Action and Crossbow wear the plain scope low on their rails instead of the brass one.
- **Matches load only the guns they can hand out.** Every match also loaded every gun's model on a computer (most never seen); now only its own guns load with it, the rest when first seen: half the gun files, and a quicker start.
- **Nine new guns.** The Covert Pistol (a PPK), Duty Pistol (a P229), Scorpion EVO, Micro Uzi, P90, APC9, Jungle Carbine, M1 Garand and Squad Rifle, in the owner's own models, as pickups and in the Armory.
- **Colour-coded ammo and a new resupply crate.** Every typed ammo pickup is an ammo box in its ammo's colour (light yellow, rifle orange, shells red, sniper blue, explosives olive, cells mint, fuel orange-red, chem purple); a map's Ammo Box is now the Weapons Cache, also a prop in MapMaker.
- **Stairwells with railings.** The Stairwell tiles have a black metal railing along the upper flight's open side and an oak beam under the floor's edge where the stair is cut out; the open-under Stairwell (St. Jasper's double doors) has a square pillar under its raised steps and a railing on the first flight's open side. Every map with a Stairwell gets them.
- **A ping wheel and a death recap.** Hold T (controller: d-pad up; phone: Ping) to call out an enemy, a place to go, danger, an item or a spot to defend for your team, shown on screen and on the minimap; your bots go and look at a pinged enemy. While you're down, a recap shows who got you, with what, and the damage you took from each source.
- **Bots face the way they walk on stairs.** Going down a switchback, bots no longer turn back up the stairs on the second flight: on stairs they keep their look to the way they go.
- **Bots mind their teammates with friendly fire on.** They hold fire with a teammate in the line of fire, and don't fire a rocket or launcher grenade, or throw a grenade, where a teammate would be in the blast.
- **Sharper baseball robots.** The Baseball Robot and Slugger Boltsworth are rebuilt: Slugger's plating and lettering are crisper close up, and both stay whole at a distance instead of looking jagged.
- **The Grenade Launcher's recorded report is back.**
- **Character Select's rows, the owner's way.** The Chrono Crew comes first; Outer Space is now **Otherworldly** (Cool Hands Rex, Ser Aurelian and Astor Moonvale joined it) and the list ends Historical, Legends, Otherworldly, Horrors. Animalia is reordered, Patchwork Polly and Scary Larry have their own tiles, and some names changed: Chad Ribbington, Dr. Huego Boss, Pvt. Plastic, Cousin Spangle. Many characters changed size or blood.
- **Horde.** A new co-op mode: you and your bot squad against waves of armed soldiers, each wave bigger and tougher, with a breather to heal and resupply between them; how far you got and your kills at the end. In Quick Play and Local.
- **Cleaner ambience.** The woods, cave and jungle beds are new, clean recordings (the woods had an old, hissy wind); the night crickets' hiss is gone. New Campus bed (a quiet quad with birds, crickets after dark), and St. Jasper's plays it.
- **The Bubble Blaster's description** now says what it does: bouncing bubbles that burst into toxic gas.
- **Set up for your device on the first launch.** The first time you play, the game picks graphics and render scale for your phone, tablet or computer (by its graphics chip) and says so in one line on the menu; settings you saved are never changed.
- **Heat-Seeker.** A new RPG whose rocket turns onto the nearest enemy ahead, as a pickup and in the Armory.
- **The owner's sound picks, round 3.** 45 weapons and 6 throwables play the sounds the owner chose in the Weapon Manager (fire, reload, impact, explosion, active); the fastest guns fire a short cut of their pick so shots don't cut each other off, and the Bubble Blaster's sizzle and the Vortex Grenade's vacuum loop smoothly while they last. The Swarm leaves the Sci-fi set (docs/AUDIO.md).
- **The Gunsmith.** Armory → ⚙ Gunsmith: a gun's sights and attachments on one page, the gun turning as you change it, its stats with your picks against its own (now with a Stability bar). Camo is coming.
- **Bigger, layered explosions.** A blast is now a near crack and boom with a far rumble that arrives later the farther away it is, sized by the blast (a grenade's pop to a rocket's or airstrike's boom), with a short echo under a roof and rubble after the big ones; several recordings per layer so repeats differ. A weapon's own Explosion sound still replaces the boom.
- **Shields on the left arm.** Shields are worn on your left arm, out at the edge of the view, so the middle of the screen stays clear; with a gladius, spear, scimitar or knife in hand, a shield you carry stays on your arm and still blocks. Character Select shows each character holding its own weapon and shield.
- **Every recorded sound in the Weapon Manager.** 479 more Sonniss recordings are in its sound picker: guns, energy shots, handling, impacts, melee, casings, explosions, thunder, loops, engines, ambience beds, doors, foley, voices, creatures, UI and sci-fi effects. Each one loads only when you preview or pick it.
- **Characters start with their own weapons.** A gladiator starts with a gladius and shield, a Zulu warrior with a shield and spear, cowboys with a revolver and lever-action, pirates with a scimitar and flintlock, astronauts with lasers, and more (about 36 characters); your own class, Try it or Roulette pick still wins. New: the Gladiator Shield, Riot Shield (its window clear glass), Zulu Shield and Gladius. The Weapon Manager edits who starts with what.
- **Character Manager (the owner's).** `?mode=characters&view=manage`: every character by row, turned round in 3D holding a weapon; rename, change row, drag the order, size, blood, voice, walker / floater / glider, variants and removal, sent as a change file that `tools/content/apply-character-edits.mjs` applies.
- **Mantle and vault.** Jump into a wall with a top in reach (about 2 m) and you climb onto it; jump at low cover on the run and you vault over it. You keep your gun the whole way, and bots climb what you climb.
- **Floaters stay upright, gliders lie low.** Hovering characters (Mujina, the Veiled Vanguard, Botboy, Wisp Linenwick) can't crouch, go prone or slide; rolling ones (the Baseball Robot, Chilly Flakesworth) can't crouch but can go prone. Bots follow the same rule.
- **St. Jasper's: a double door from DeVarne to Wexcombe.** The 2nd-floor door under DeVarne's south stair into Wexcombe is now the 3 m double door, as at the skyway.
- **No more flicker on St. Jasper's bunks and fireplace.** The bunk beds' sheet, blanket fold and pillow and the dining-hall fireplace no longer shimmer where their surfaces overlapped.
- **Assists in every mode.** Hurting an enemy someone else downs within 10 s is an assist in every mode: a K / A / D scoreboard, the assister small in the kill feed, a quiet "Assist" note for you; assists add to your own rank points and career, never the team score.
- **More attachments.** A laser (tighter hip-fire, a steady red beam) or a rail light on the side rail, a bipod that steadies your aim crouched or prone, and an extended magazine (more rounds, slower reload); pick them in the Armory or for the gun in hand in the pause menu, at most three on a gun.
- **Weapon attachments.** In the Armory, rifles, SMGs, pistols and snipers take a muzzle attachment (two suppressors: quieter, muffled and heard closer, at a little range; a compensator for less climb; a muzzle brake for much less kick; a flash hider for no flash) and long guns a foregrip (steadier, or an angled grip for faster aim); everyone sees them on your gun, and they are kept with your loadout.
- **A weapon picker in the ranges, and quicker ranges.** On the Practice range and Test my loadout, P (controller View, a phone's Guns button) lists every weapon by category; a pick is in your hands at once, no reload ([ and ] step through them); Back to the Armory lands on the weapon you held last. Alone, the ranges start sooner and skip what a solo test doesn't use (bots' map, countdown).
- **Weapon attachments.** In the Armory, rifles, SMGs, pistols and snipers take a muzzle attachment (two suppressors: quieter, muffled and heard closer, at a little range; a compensator for less climb; a muzzle brake for much less kick; a flash hider for no flash) and long guns a foregrip (steadier, or an angled grip for faster aim); everyone sees them on your gun, and they are kept with your loadout.
- **Fires crackle, gas hisses, gravity pulls.** What a grenade or gun leaves behind now sounds while it lasts: burning fire, a gas cloud's hiss, a smoke canister, the Gravity Grenade's pull, a burning flare; each weapon's and throwable's own "Active" sound can be picked in the Weapon Manager, where throwables now have pictures too.
- **Grenades bounce audibly.** A grenade knocking on the ground or a wall is heard, by surface (hard ground, metal, wood, soft ground), with a "Grenade bounces" caption.
- **Recorded vehicle engines.** Cars, tanks and trucks, hover craft and flyers each run a recorded engine that climbs with speed, in place of the synthesised drone.
- **Ambience beds.** Each map plays a quiet bed of its place under the match (city traffic, woods, crickets after dark, machinery, a ship's hum, desert or arctic wind, surf, jungle, cave drips), chosen by its theme; map makers can pick another or none in MapMaker (Map properties → Ambience; map format v57).
- **Bots move like people.** Bots turn with acceleration instead of at a fixed spin (a big flick lands a little past and settles), take corners in curves, ease in and out of stops, glance at doorways, noises and where enemies were instead of sweeping, and their first shot on a new target settles before it lands; Hard is as deadly as before.
- **Big maps load whole on iPads and phones.** iPads, iPhones and low-memory devices now load textures at 1024 px at most and stay within a video-memory budget (stepping down calmly instead of running out), load only the match's own guns up front, and a model that fails to load is tried again instead of leaving a hole in a building.
- **Rolling characters are hit where they're drawn.** The Baseball Robot and Chilly Flakesworth stay upright when crouched or prone, and now so do their hit shapes (before, shots could pass over their heads).
- **Dedicated servers set the combat rules.** A dedicated server's Match rules (host.json `RULES`, the console's `rules`, the launcher) now set headshots, ammo, reloads, bullets through walls, damage scale and health scale, over a map's own (`map`: the map's, else the standard).
- **Straight legs stay straight.** If the part of the game that straightens standing legs failed to download once (a dropped connection, or the site updating under an open tab), characters kept the bowed stance for the rest of the session, Character Select included; it now loads again.
- **New characters and fourteen new models.** Nikola Tesla, Winston Churchill and George S. Patton join the famous people in Historical, with Decimus Stonejaw the gladiator beside Valeria Sandstorm; Slugger Boltsworth (a baseball robot on two legs, beside the rolling one), Maestro Redcrest (a cardinal conductor) and Wisp Linenwick (a floating sheet ghost) join Machines, Animalia and Horrors & Creatures. Hazmat Joe, Inspector Bigotes, Iron Knight, Old Timer, Pharaoh Mummy Warrior, The Mechanic, Azure Sentinel, Flt. Lt. Ember, Kenji, Mummy Bot, Stealth Operative, Ricochet, Space Marine and Rourke have new models. Botboy hovers.
- **Tablets start sharper.** An iPad (or any touch screen at least 600 points on its short side) now starts on Medium graphics and the Auto render scale instead of Low and 75 %, which drew it blurry with rough edges. Phones keep their lighter defaults; a setting you picked is kept.
- **Test weapons moved to the Armory, and a wider Profile.** Armory → **Test my loadout** opens the Training Range with your class and optics (Back returns to the Armory); Profile's loadout has a **Weapons** button into the Armory, and on a wide screen the Profile uses two columns. Every weapon in the Armory has a short description now.
- **The Armory: every weapon on one page.** Main menu → Armory lists every weapon you can hold by category (like Character Select: search, favourites, controller and touch), shows the one you pick large and turnable, with its role, stats, sights (pick its optic for your loadout) and fire sound, and **Try it in the range** drops you on the Practice range holding it.
- **The pirates join Historical, and the famous people go by their real names.** Cap'n Ezra Blackwake, Mr. Gideon Tarr and Scarlet Brinewell sit in Character Select's Historical row (the age of sail), and the Pirates row and bot type are gone (a saved Pirates choice plays Historical). Julius Caesar, Genghis Khan, George Washington, Benjamin Franklin, Abraham Lincoln, Theodore Roosevelt and Albert Einstein are named as themselves, together in the row by period.
- **New models from the owner's own weapon set.** The Singularity Cannon (its purple core lit, sharp up close on Medium and High, a red dot on its top rail), an RPG for Blast Rockets and the Guided Rocket, the Grapple Hook as a claw gun (the claw leaves the gun when you fire and bites where the rope lands), the Medkit (and Medi-Beam and small health pickup) and the Ammo Box pickup.
- **Ten more weapons in the owner's own models, the scoped ones wearing the owner's scopes.** The Battle Rifle (a SCAR), Marksman Rifle (a DMR), Sniper Rifle (a Steyr SSG 69), Railgun (a cyan plasma sniper, its cells lit), Lever-Action (a Civil War repeater) and Crossbow (a repeating arbalest) each carry one of the owner's scope models on the rail (the black Scope, or the Brass Sentinel on the Lever-Action and Crossbow), with the same zoom and scope as before. Also the Plasma Rifle (orange, a holographic sight on its rail, a red dot to choose), Flare Gun (also in your hands for the Airstrike Flare), Grenade Launcher (a revolving 40 mm) and Swarm Launcher; the Flare Gun, Grenade Launcher and Swarm Launcher now line up on their own sights when aimed.
- **Twelve more guns in the owner's own models.** The Assault Rifle (an AK-47), Submachine Gun (an MP5K), Pistol (a Glock), Shotgun, Burst Rifle, Sawed-Off, Auto Shotgun (an obsidian pump), Heavy Revolver, Hand Cannon (a Desert Eagle), Machine Pistol, Gilded Pistol (a gold PPK, now with iron sights and a red dot to choose) and the Spin Gun (a rotary minigun), each sharp up close on Medium and High. The Burst Rifle now comes with a red dot on its rail (its iron sights, the holographic sight and the 2x optic to choose).
- **The Armory: every weapon on one page.** Main menu → Armory lists every weapon you can hold by category (like Character Select: search, favourites, controller and touch), shows the one you pick large and turnable, with its role, stats, sights (pick its optic for your loadout) and fire sound, and **Try it in the range** drops you on the Practice range holding it.
- **Combat rules for map makers.** MapMaker's Map properties set a map's own headshots (off, normal, high), ammo (normal, unlimited, scarce), reloads, bullets through walls, and damage and health (0.5× to 2×); the host sees and can change each in Match setup → Rules, and bots and the gun report play by them. Every map keeps the standard rules unless its maker changes them.
- **Characters stand straighter.** Standing still, every character's knees sit over its feet and its toes point nearly ahead (no more bowed legs and splayed ankles); the shooting elbow hangs a little lower; the hand under a rifle's or shotgun's handguard turns along the forearm instead of wringing the wrist (first and third person).
- **New models from the owner's own weapon set.** The Singularity Cannon (its purple core lit, sharp up close on Medium and High, a red dot on its top rail), an RPG for Blast Rockets and the Guided Rocket, the Grapple Hook as a claw gun (the claw leaves the gun when you fire and bites where the rope lands), the Medkit (and Medi-Beam and small health pickup) and the Ammo Box pickup.
- **St. Jasper's: the skyway goes through.** The clock tower stands half a tile further out into the court, and the skyway over the carriageway now runs on behind it into a back hall that meets the tower's stair and Wexcombe's halls on both upper floors; the extra door under the skyway is gone. MapMaker has the new set piece **Clock Tower, forward** and the Carriageway's East side **Open**.
- **MapMaker's team Layout chips: just the common ones.** 1v1, 2v2, 4v4, 8v8, 2v2v2, 3v3v3, 2v2v2v2 and 4v4v4v4; any other mix is set with the team steppers, and a map saved with one shows it as its own lit chip.
- **MapMaker shows which walls break.** Breakable walls are hatched in orange, with a dashed outline, in MapMaker's 3D view (View → Breakable walls turns it off); never in play or Test.
- **Swimming is in the play area.** In the water inside a map's bounds, or down on the seabed under it (Norman Shores), you're no longer warned and returned; a spot behind a fence still is.
- **Getting out of a moving vehicle puts you out behind it.** Above a walking pace you step out back along its way (never in front of it), and for a second it can't run you over as it glides on.
- **Inside an explosion the room stays in view.** Its fire and smoke fade as they reach the camera and a light dark-grey haze comes up instead, so walls and floor no longer seem to vanish behind flat slabs; with Reduce flashing on a dimmed fireball keeps its orange.
- **Dropped guns land on the ground.** A gun dropped by someone killed in a vehicle seat, mid-jump, off a ledge or blown into the air falls to the floor under them (inside a building, its floor; a rider's beside the vehicle) instead of hanging where they died; off a ledge into nothing it lies on the nearest floor, in water there's none, and one whose crate or floor breaks falls with it.
- **Match Setup by sector.** The map list has the tabs Story · Arenas · Arcade · Battlegrounds · Custom: Story shows each Story sector as a row (its maps in order, the ones not won yet dimmed and locked for hosting, then its Unknown tile); Arenas, Arcade and Battlegrounds sort the maps by their modes and size; Custom is every map, as before.
- **Characters load before the rest of the map on a first visit.** Your own body and everyone's in the match now download ahead of the props and guns, so on a slow line players and bots show up as themselves by the start instead of staying coloured capsules for half a minute or more.
- **Characters come back after the graphics card resets.** When the browser loses and restores the game's graphics, each character shows as a capsule until its textures are rebuilt, instead of vanishing; bullet holes and static shadows are rebuilt too, and the performance report records each reset.
- **One sight per gun.** The Woodland SMG aims down its own iron sights and the Arc Caster through its own scope tube, instead of an added red dot or holographic box stacked on top; added red dots sit on the gun rather than on a post.
- **Phones: Add to Home Screen plays full screen.** The game installs as a web app (its own icon, landscape, no browser bars); an iPhone in Safari shows a one-time line saying how ("Share → Add to Home Screen").
- **Phones: no more accidental zoom.** A double tap or a pinch no longer zooms the page, in menus or in a match; under a notch or beside the home bar the menus and controls keep clear of it.
- **Phones: fewer, smaller buttons.** A phone starts on Small buttons (a size you pick wins); Use, Reload and Throw appear only when they can act (something in reach, a gun not full, a grenade in hand) and fade in and out; dragging anywhere off the buttons turns the view; the first match points to Options → Controls → Touch.
- **A refresh no longer loses your online match.** Reloading the page (or coming back to the tab) during an online match goes straight to "Rejoining your match…" and back to your place and score; a match played in the tab itself (solo or hosted) says plainly it can't be rejoined, and the browser asks "Leave this game?" before a reload in a match.
- **The Veiled Vanguard and Mujina hover**: they float a hand's breadth off the ground with a slow, gentle bob, and shots land where they are drawn.
- **A Historical row on Character Select**, next to Legends: the famous real people and the period characters (Rome, vikings, knights, Mongols, Mesoamerica, Southern Africa, the Wild West), oldest first; Legends keeps its seven, Brother Silencio, Elder Tomo, Grandpa Chains and Cool Hands Rex join Everyday Folk, The Veiled Vanguard and Iron Knight Outer Space. Historical is a bot type of its own, with its own ranks.
- **Random bots wear variant looks.** A bot dealt a character with variant looks (Ziggy's eras, Dog Tag Doyle's skeletons, T-TreeFitty's outfits…) wears one of them at random, the base look included; every character is still as likely as any other, and everyone in the match sees the same looks.
- **Character Select loads characters faster.** Resting on a portrait starts fetching that character (and the ones beside it), so a pick is usually ready at once; while one still loads, the character shown stays and a thin calm bar under their feet fills, then fades as the new one appears.
- **St. Jasper's classrooms: the front aisle is open past the open door.** The row of desks by the door has three desks, its hall end free, so players and bots get round the door's leaf (MapMaker: School Desks, row of three).
- **Bullet hits look and sound like what they hit.** Wood throws long splinters, stone and brick chunky grit, soil clods, leaves flutter down, glass and ice shards; holes take the surface's look; brick and rock, thin metal and ice have hit sounds of their own, and wood, metal and dirt more takes. Bulletproof glass glints pale instead of sparking, and **ice** is its own surface (no sparks, a hard glassy knock). With Reduce flashing on, sparks are thinner.
- **The pause menu's Host tab is Match Setup itself.** Offline and hosting, the Host tab has Match Setup's own tabs (Match setup, Bots & AI, Rules, Presets) for the match being played, so every setting is there (Spawn on teammates too), each marked Now or At restart; one button says what it will do: Apply now, or Restart with these. Kick, ban, the rotation and Change map stay.
- **Simpler pickers in Rules and MapMaker's settings.** Match Setup's Rules tab: Weather and Weapon set as chips, the on/off rules as switches. MapMaker's Map settings: mode, category, weapon set, team layout, gravity, broken glass, walls, blood, weather and tier as chips, fall damage, Everything breaks and Test map as switches, team sizes as steppers. Saved setups and maps load as before.
- **Bots no longer get stuck on propped-open doors**: their routes go round an open door's leaf instead of through it.
- **Practice range.** Quick Play → **Practice range**: alone, no bots or score, every weapon on the racks behind the firing line, steel targets at 10 to 200 m with their distance signs, plates at 15 m, a spray target, a peek wall and a slide lane. Each hit on a target reads out the zone, the distance, the damage and how many such hits down a player.
- **MapMaker: Practice Targets.** Objects → Practice places a steel silhouette (head, body and legs) or a plate that reports every hit to the shooter, knocks down and stands back up (or stays up), with a "Target hit" logic event (map format v55).
- **New models for 14 characters** (Bonejack, Shaka Mpande, Honest Abe, Cal, Teddy, Brother Silencio, Sgt. Mackie, Orange Suit Engineer, Chef Basile, The Butcher, Grandpa Chains, Biker Gang Girl, Old Timer, Hazmat Joe; same names and places), and **Rourke is back** with a new model.
- **29 new characters:** historical figures, crusaders, WW2 and Desert Storm soldiers, city folk and four office zombies, animals and a pirate captain.
- **A Toys row on Character Select:** Cpl. Tinwhistle, Pvt. Pete Plastic, Teddy and five new toys. Characters from the same period now sit side by side in each row, and the famous historical figures are together in Legends.
- **Eleven more characters are removed** (The Purple Comet, Frost Viking, Scamp, Armored Sentinel, Steel Guardian, Botney Mullz, Goblin Gunslinger, Sugar Skull, The Masked Figure, The Hollow Pilgrim, Cap'n Rusty Barnacle; a saved pick plays a near look); Dredge Marrow moves to Legends.
- **Fishy Fred is a scuba fish now, and Puddles Ironbill is Puddles Backspin, a tennis duck**; **Biscuit and Kiko Banyan are removed** (a saved pick plays Sterling Purrcival and Chester Knuckleby).
- **Ziggy Bananas, a chimp with ten looks** (one per era): pick one on his variant picker in Character Select.
- **Kato Emberline is Ashwalker's replacement** (a saved Ashwalker pick plays him); **Shaka Mpande** stays as his own character.
- **The Veiled Vanguard** takes Luther Vanguard's place: a dark hooded figure who floats instead of walking.
- **T-TreeFitty has a new model and six looks** (Original, Disco, Lifeguard, Tourist, Tutu, Suit) on his variant picker.
- **Pvt. Pete Plastic bleeds green.**
- **Two new Character Select rows: Pirates and Holiday** (Santa, a witch, an elf, a gliding snowman, Uncle Sam, the pumpkin scarecrow, a turkey pilgrim and the Easter bunny), each with its own ranks.
- **More characters with looks to pick:** the skeleton soldiers (six eras, the pirate skeleton too), Dez's four zombies, Goblina's goblins, Ziggy with Chester, Teddy with Patchwork Polly, Frida with Scary Larry, and a new space mercenary with five looks.
- **New characters:** vikings, a Khan, gladiators and an emperor, a paladin, a Republican Guard sergeant, a space miner, an alien, a pale stranger, a faceless spirit and a gargoyle.
- **New models** for Gorgle, Count Bonesworth, The Visitor, the astronauts, Botboy, Emerald Robot, Field Medic Automaton, Barnaby Bruin, Octo Buddy, Pink Mantis, Imperial Guard and Lancer Mei.
- **Groaner, Shambler, Fearsome Undead, Sir Galloway and Ser Brannock are MapMaker characters now** (figures and a map's own bots), not picks; **31 older characters are removed** (a saved pick plays a near one).
- **Ranks:** the Toys have their own nine titles and a toy-brick badge, and with ranks on a name's own title (Det., Dr., Sarge, Sir, Capt. …) gives way to the rank instead of doubling up.
- **Chat in online matches.** Enter types a line to everyone, I to your team (Tab switches in the box); the host holds back floods and masks rude words. **Quick chat** has more lines (Need ammo!, Defend A!, Defend B!, Fall back!, Sorry!: B, then 1-9, 0, - or =), a wheel on a controller (hold d-pad up) and on touch (Chat), and shows in the chat log. **Mute** anyone from their card (click their name on the pause menu's scoreboard), remembered on your device; whoever runs the match can **Kick** from the same card.
- **Bullet holes on breakable props.** Crates, barrels and every solid prop on an 'Everything breaks' map keep the holes you put in them (wood, metal and stone each their own look), and the holes go when the prop breaks.
- **Dodge-step and combat roll.** Press **V** (a controller: **B while aiming**; touch: **Dodge**) for a quick step the way you're moving (back, with no direction), or, crouched or sprinting, a combat roll of about 3 m with the gun lowered. Both use stamina (a step less than a slide, a roll more) and share the slide's short cooldown; the first-person view never flips. The second trigger's spare V key moved to Dodge (middle mouse stays; Options → Controls can give it another).
- **Breakable walls.** In MapMaker, mark a piece's walls (or one side, or every wall of a set piece) breakable, with their health and whether shots break them too (explosives only by default): in play a blast leaves a ragged hole you can shoot, see and walk through, back next round (map format v54).
- **New models for Cyber Lion, Croakley, Greyfang, Gorilla G and Boglurker** (same names and places); **Lion in a Suit is now Kesi Tallgrass**, a safari lioness; Elephant Warrior is now **Ellis Velvetrope** (a bouncer), Hyena Warrior **Rollo Splitworth** (a bowler) and Juice **Puddles Ironbill** (a duck in a mech), each with a new model.
- **Seven new characters:** El Zarpazo (a white tiger luchador), Tetl Stonewarden (a basalt temple guardian, Legends), Rocco Tickwell (a K9, joins the Chrono Crew), and for the history wars Capt. Elias Harrowgate, Col. Josiah Beaumont, Pfc. Danny Okerlund and Lien Vo (Soldiers).
- **Chrono Crew:** Blix Orrin moves to Outer Space; the crew's 14th place shows as Unknown until the story unlocks it.
- **MapMaker: Figures.** NPCs → Figures places a character standing in a pose (standing, cheering, dancing, crouching) for scenarios and set dressing: anyone on the roster.
- **Gorilla G, Ellis Velvetrope, Boogie Tuskworth, El Zarpazo and Napsworth hold a pistol with both hands on it**, and Puddles Ironbill's support hand reaches its shotgun's and sniper rifle's handguards.
- **Brutus Hornbeck is removed** (a saved pick plays Gorilla G).
- **St. Jasper's dorm bunks sit snug in the room's corner**, the footlocker at the open end (the Bunk Bed with Footlocker piece, every dorm room).
- **Switching weapon cancels a throw you're aiming**: the grenade or mine stays in your pocket, nothing leaves your hand.
- **The Blaster X-42's bolts leave a mark**: a small orange energy splash and a scorch where they land, a hit puff on bodies, their own crackle; nails, arrows, darts, discs, shards, the healing slime and the freeze blast land with an impact of their own too (calm with Reduce flashing on).
- **Fixed:** a rare error report when the game asked for the mouse as the window lost focus (crash report 1d50cff7).
- **Characters that weren't the owner's own are gone**: eleven from the roster (Bill, Bill the Barbarian, Big Bogdan, Wealthy Otter, The Hollow Visitor, Crimson Operative, Goblin, Rourke, Rusty Mech, Santa, Umpire) and eighteen retired looks; a saved pick or bot set that named one plays a similar character of the owner's own. The goblin, sniper otter and strongman enemies now look like Goblina, Ottis Crema and Ignatius Slagg.
- **Doors that fit themselves.** In MapMaker a door cuts the wall it goes in to its own shape, in a room's wall or a wall of blocks, framed on both faces, and hangs in the middle of the wall; a new **Arched door** cuts an arched doorway; changing a door's look re-cuts it, and removing the door leaves the doorway.
- **Sharper characters up close.** Character colour maps are twice as detailed (2048 px) for 177 of the 209 characters, and every character's maps now stay compressed on the graphics card, so all of them together take about 40% less video memory than before; the game downloads a little more per character.
- **Story** heads the main menu (Story · Quick Play · Local · Online): the Operations Database, three placeholder sectors on today's maps, played one map at a time against bots and saved on your device and your account; a sector's later maps can't be hosted until you've won them in Story (joining is fine).
- **Seamless tunnels and a Stair Tunnel.** Brick, stone and concrete now run on across tunnel pieces (vaults and arches, pieces turned east-west or back to front, curves and junctions) with no jump or stone band at the joints, and every tunnel family has a Stair Tunnel in MapMaker: down a level over two cells, with landings and room to stand on every step.
- **The Character Designer is gone**, with over 200 characters to choose from: no Design new, Customise or Yours on Character Select. A design you saved plays Cal, the default character; pick anyone you like. The menu's news line is current again.
- **Pip Quickfoot is a her**: a woman's body and arms.
- **A new model for Elder Tomo** (same name, size and place in Character Select).
- **Bottomless Mag's pickup is a small stack of rounds under a glowing ∞** (it read like a pair of scissors).
- **Every projectile gun's shot leaves its barrel**, like the Blaster X-42's bolts: the Crossbow's arrows, the Nailgun's nails, the Hornet's stingers, the Flak's shards, the Singularity's vortex, the Heart Taser's slime, rockets, launcher grenades, discs, flares and the Swarm's rockets no longer appear from the middle of the screen.
- **Colour vision.** Options → Accessibility → Colour vision gives the teams colours that stay apart with red-green or blue-yellow colour blindness, and every team now has a symbol (▲ ● ■ ✚ …) beside its colour in the kill feed, scoreboard, minimap and objectives. Signed in, the setting follows your account.
- **Match Setup: one tab per map.** The categories are Modern, Historic, Future & Space, Weird and Custom (your own and community maps); every map is under exactly one, so the tabs' counts add up, and the row of sub-tags is gone. MapMaker's Map properties → Category is one pick (map format v51).
- **Weapon Manager: Explosion and Impact sounds.** Beside Fire, Alt-fire and Reload, a weapon that blows something up can pick its own explosion and any weapon its own hit sound (layered on the surface's); throwables pick their explosion too. Both are none until picked, so nothing sounds different yet.
- **Freeze Ray: freeze blast on the second trigger.** A slow cold ball that holds whoever it hits in a block of ice for about 3 s: they can't move or shoot, take slow damage and every other hit in full, and the block is solid to everyone else (bots go round it). A 6 s cooldown and a big share of the heat bar; the frozen player's view frosts gently from the edges. Bots use it up close and go for frozen targets.
- **Chrono Crew: Clio Everwhen joins and leads it with Sarge Tobias Crane** (the first two in its Character Select section), two new members, **Blix Orrin** (an alien recruit) and **Juno Hartwell** (a pilot); Fuse Hollister moves to Machines.
- **Fifteen new characters:** Cpl. Tinwhistle and Pvt. Pete Plastic (Soldiers), Silas Coilwhisper, Talon Skycrest and Balam Nightclaw (Legends), Cutter McCrae (Everyday Folk), Fenn Dustwhirl, Kiko Banyan, Deuce Droopwell, Ottis Crema, Boogie Tuskworth, Det. Drake Montego and Napsworth (Animalia), with the two new Chrono Crew.
- **New models for Pip Quickfoot, Anoobys and Thornweaver** (now a plains huntress); Ignatius Slagg moves to Legends.
- **Seven new power-ups:** Overdrive (rare: a few seconds nothing hurts you and you knock enemies flying, a steady gold glow), Regen, Rapid Fire, Phantom (nearly invisible until you fire), Moon Boots, Vampire and Bottomless Mag, each with its own pickup, sound and HUD timer, in MapMaker's palette and switchable one by one in Match setup and a server's rules.
- **"Something went wrong": send a crash report.** When the game breaks, a small calm panel offers Send report or Dismiss; a report holds the error, the game version, the map and mode, the graphics quality and the browser type, never your name, account or address, and is sent only if you press Send (docs/CRASH_REPORTS.md).
- **St. Jasper's halls, streets and gate have fictional names**: Ravelstone and Harlan Pryce barracks on Tamarack Street, the Brennock block, the Coldbrook Gate, Wexcombe Hall, DeVarne Hall, Lantern Hall, the Sentinel Chapel, Aldergrove Hall, the Marchbank gym and the Tolland pool (the map's description; docs/map-briefs/st_johns/NAMES.md).
- **Plain glass mirrors in the dorms and washrooms**: no wood grain on the Sink with Mirror Cabinet (pale silver glass with soft slanting highlights, a smooth white vanity), and the washrooms' dark mirrors are a new Wall Mirror (plain glass) in MapMaker's palette.
- **MapMaker rests when you do.** It draws only while something moves or changes and a few frames a second otherwise (water and plants still move), so an idle MapMaker no longer keeps the computer busy; a tile's or set piece's inspector is built once per edit, not twice.
- **St. Jasper's Military Academy**, a fictional school: its name in every map list, Featured, Quick Play and MapMaker, and its description (the map's id stays `st_johns`).
- **Roofs and windows: no light through the seams.** A sloped timber roof over thin walls no longer shows sky along the wall tops (St. Jasper's library annex and every roof of that kind), and the library's glass windows no longer show a slit of light up their sides and along their heads.
- **St. Jasper's dorm rooms: a mirror cabinet over every sink, a black footlocker at the foot of every bunk, and the two desks side by side in the corner by the window** (in every dorm piece in MapMaker; no extra props a room).
- **Small characters on turrets and vehicle guns** see and fire from a full-size gunner's eye: a small bot on a turret now fires it.
- **Blaster X-42: bolts leave the gun's muzzle**, first and third person (they came out of the middle of the screen).
- **Bullet holes on breakable and moving blocks** (the Training Range's plank boards, a mover's platforms): rounds leave holes and splinters that ride with the block and go when it breaks and comes back.
- **Menu music shuffles in the Map Maker tracks** with the Arena ones, for variety; MapMaker still plays its own.
- **Newt Calloway, Rufus Boomtown, Barnaby Burrows and Ollie Hootman are small**, like the other first nine Animalia.
- **Brutus Hornbeck retired** as playable (a saved pick plays Gorilla G).
- **Sound captions** (Options → Accessibility: Off, On, or On with direction): important sounds written near the bottom of the screen, like "Gunfire, left ×3", "Grenade! behind" or "Footsteps, right", for playing with the sound low or off; saved with your profile when signed in.
- **All the Experimental characters moved up to the roster.** Nothing is under Experimental now, and all of them can be random bots and Roulette picks. Rufus Boomwell is **Rufus Boomtown**, Bandit is **Rascal McGraw** and the Salamander Warlord is **Newt Calloway** (new bio); saved picks keep working. Nine animals open Animalia: Pip Quickfoot, Rocket Nutley, Rowdy Gnashwell, Rufus Boomtown, Ollie Hootman, Barnaby Burrows, Rascal McGraw, Chester Knuckleby, Newt Calloway. Linktifa and Sprout are retired from play (a saved pick plays Honest Abe and Lancer Mei; the Designer keeps Linktifa's body as its base), and a new player now starts as a random character. Astronaut Explorer, Neon Shadow Ninja, Neon Guardian, Bill the Barbarian, Brass Hare, Big Bab, Shellback, Giggles and the Dummy are retired too (a saved pick plays Spacewalker, Shadow Enforcer, Star Voyager, Cal, Biscuit, Gorilla G, Coach Hank Shelton, Teddy and Stealth Operative; training targets keep the Dummy's mannequin); Character Select puts Freaky Frida and Scary Larry, the zombie soldiers, the shambling undead, the skeletons, the mummies, the two kings and Imperial Guard with Lancer Mei side by side.
- **Verdant Ziggurat retired**: too close to Vinefall Sanctum.
- **MapMaker: New map asks theme, modes, players and boundary on its one screen**, all pre-filled (Create straight away as before) and changeable later in Map properties; players suggest a size, and a boundary picked there is fitted round the new map from the start. A Start from layout keeps its own settings and shows them.
- **Match Setup: map categories.** Over the map grid, All dimensions and the six categories (Temporal, Dimensional, Environmental, Fictional, Anomalous, Custom), each with its count; a category's sub-tags (Medieval, Desert, Classic remake…) narrow it further. Retired maps and the Training Range are on no tab. Custom holds your own MapMaker maps and community maps, labelled "Community map".
- **MapMaker: Map properties → Categories**, a tick per sub-tag, so a map lists where it belongs in Match Setup (map format v50).
- **St. Jasper's is Featured and in Quick Play Deathmatch**, in Citadel's place: Featured is Sandgate, Canyon and St. Jasper's.
- **Match Setup: lighter map cards.** Each card's picture is a small copy of the map's in-game shot, fetched as the card comes into view: opening Match Setup fetches 0.6 MB of pictures instead of 1.8 MB.
- **Match Setup: one team size control.** The size chips and Teams / Per team set the teams; the team boxes show who plays (players and bots), and get their own sizes only with Even teams off.
- **Match Setup: glow only on the map you picked and Start match**, steady, and dimmer with Reduce flashing on.
- **Match Setup with a controller.** The d-pad or left stick moves a focus ring over the map cards and into the settings (held, it repeats); A picks, Menu starts the match, Y stars a map, LB / RB change category, LT / RT the settings tab, the right stick scrolls, and the hints show the controller's buttons.
- **Match Setup on phones: the map grid first**, the settings a sheet that slides up from a strip along the bottom (the map, the setup and Start).
- **St. Jasper's: Lantern Hall's pass.** Its four corners are rounded, the roofs following (a rounded spire and a rounded hip end); its windows are real glass you see through, and a shot breaks a pane open; one spiral stair (the south one); more bookcases, taller; a bench along the upper floor's court wall to stand on and look and shoot out over the court; the small gabled annex moved over onto the middle of the hall's north end, and you go in at its red door and on into the library.
- **St. Jasper's: Wexcombe's end bay by the clock tower.** Its 2nd and 3rd floors are washrooms (toilet stalls, showers, sinks with mirrors); its ground floor, reachable only from the lane, is closed up.
- **Roofs: no more see-through edges.** A gabled roof's verge is closed by a barge board, so the slit along its edge where you could see into and through the roof is gone (St. Jasper's library and its annex, and every roof of that kind).
- **MapMaker: rounded hall pieces, glass windows and washrooms.** New tiles Hall Bay (two storeys) and Rounded Hall End (plain, doorway, spiral stair); props Rounded Spire, Rounded Hip End and taller bookcases; a Gable Annex set piece; the library pieces' Plan, Annex door and Window bench options; the Dorm Bay End's Room option (dorm, washroom, closed).
- **Fewer draws for furniture and props.** A prop's flat colours share one material per pack, and still props standing together are drawn as one where they share it (a dorm room's sink, desk, bunk and door): far fewer draw calls on St. Jasper's and other furnished maps, the look unchanged.
- **Citadel is retired, and the Training Range is for testing only.** Neither is in the map list, votes or rotations any more; Profile → Favourite loadout → **Test weapons** opens the Training Range alone with your class and optics, no score or clock, and Back returns to the loadout (docs/FEATURES.md).
- **Big matches draw a little cheaper.** Doors and buttons of one kind are drawn together (Flavius Rule's views about 30 % fewer draw calls), and the lights and shadows check less every frame; nothing looks different (docs/PERF_DRAWS_2026-11-23.md).
- **The Mounted MG and the Machine Pistol no longer stutter.** They fire short cuts of their reports (0.39 s and 0.29 s), so at 15 and 20 shots a second each shot rings out instead of the one before being cut off; the other guns on those sounds are unchanged.
- **Slow guns ring out.** Snipers, shotguns, revolvers and the Hand Cannon, the lever and flintlock guns, launchers and rockets, the railgun, vortex and disc now let their report ring for up to 1.5 s instead of stopping short (and the tank cannon sound no longer has extra shots in it); full-auto guns are unchanged.
- **Controller: lean, prone.** While aiming (LT) the d-pad left and right lean (held; otherwise they switch weapons as before), and holding B goes prone (a tap is still crouch); a controller the browser doesn't report a standard layout for now gets a one-time message instead of being silently ignored; the use prompt and in-game hints show the controller's buttons (RB to get in) after a controller press; Menu opens the pause menu and View shows the scoreboard; the stick has its own Stick look, Stick aim and Stick dead zone settings (the Mouse slider no longer moves the stick); the next-map vote takes the d-pad or stick and A.
- **Remap every control; Q and E lean.** Options → Controls lists every keyboard and mouse action by group (click, press a key or mouse button; clash warning with Swap; Reset to defaults), saved with your account when signed in. New defaults: Q / E lean, F use and doors, X last weapon, hold Tab the weapon wheel, a tap of Tab the scoreboard; keys you had moved stay yours, and every hint shows your keys (docs/CONTROLS.md).
- **Red dots and holographic sights sit at a sensible size.** On long guns the eye comes to the glass instead of the whole gun being drawn up to three times larger, so the housing no longer fills the middle of the screen and the gun's rear no longer blocks the bottom (the Woodland SMG and every rifle, SMG and shotgun that takes one); the red dot's mount is slimmer.
- **Roof parapets are solid.** The coping, merlons and pinnacles along a roof edge (St. Jasper's halls and every other stone, concrete or adobe building) stop players and bullets; you can lie behind a merlon, and nobody walks or shoots through the battlement.
- **The Laser Blaster fires a recorded laser blast** (the Laser Rifle keeps its synthesised beam); the announcer no longer says "That guy just blew up a dog".
- **Recorded sci-fi guns and a fuller sound picker.** The plasma, pulse, railgun, arc, vortex, disc, goo, nail, grenade launcher and rocket sounds are recorded now, and the Weapon Manager's picker offers 56 more named gun, reload, sci-fi, energy and launcher sounds (and the old synthesised ones), loaded only when used (docs/AUDIO.md).
- **Crossbow bolts (and nails, stingers, spears, rockets) no longer leave the gun sideways:** they were drawn across the shot for their first moments, and are now hidden until they point along their flight.
- **Hands on guns cost less.** Fitting your own first-person hands and other players' hands onto their guns takes a fraction of the time it did, and they look exactly as before (big matches: about 6% of a frame back).
- **Station, industrial and bunker walls are real cover; lights no longer stop bullets.** White Orbital Station and Industrial panels shoot like sheet metal and Bunker Concrete like concrete (both were see-through as glass), light strips and glow trim let rounds through, neon tubes are glass, and temple, lighthouse and sandstone walls are stone (GUNPLAY_SPEC §8).
- **St. Jasper's: the clock tower is Wexcombe's stair now.** It stands one cell back, in Wexcombe's west end, where Wexcombe's own switchback stair was; its winding stair lands on Wexcombe's 2nd and 3rd floor halls, and the court is open where the tower stood. The halls end in a dorm room beside it, and the ground floor there has a side door onto the lane. The Carriageway is walled on the tower's side.
- **MapMaker: the Clock Tower's Stair option "Hall floors"** (landings level with a building's 2nd and 3rd floors, the hall's way in at its corner), a **Dorm Bay End** (a dorm hall's last cell beside a tower), and a **Carriageway** that can be walled on its east side.
- **Footsteps sound like what you walk on.** Concrete, metal, wood, grass, dirt, gravel and snow each have their own recorded steps, yours and other players'; bullets hitting a painted floor or wall sound like its material too.
- **The pump shotgun pumps.** A recorded pump follows each shot, done before the next one can come; you hear other players' too.
- **The recorded guns hit harder.** Pistols, rifles, SMGs and shotguns are about 4 dB louder and more compressed, the heavy guns a little louder; still under explosions, and none of them clip.
- **Four new Experimental characters and three new models.** Ignatius Slagg (a magma juggernaut), Sterling Purrcival (a tuxedo cat), Rufus Boomwell (a baboon) and Chester Knuckleby (a chimpanzee) join; Shiba, the Salamander Warlord and Bandit wear new models (Zero Ringtail's raccoon is Bandit now).
- **Weapon wheel by category; number keys by category.** The wheel is eight slices (Pistols, SMGs, Rifles, Shotguns, Snipers, Heavy, Energy, Melee & gadgets) whose weapons open on an outer arc with names, each slice remembering your last pick; keys 1-8 pick the same categories (again: the next in it), rebindable in Options → Controls, and no longer land only on the Pistol or the AK.
- **St. Jasper's: the mess hall furnished as the owner remembers it.** You step down half a metre into Wexcombe's mess hall, under a dark timber beam ceiling on stone piers: four rows of long tables with a cross aisle, stone arches down the street side with small tables behind them, the fireplace and drink stations at the clock tower end, a lectern and bell, chandeliers and flags, and the serving line and kitchen at the DeVarne end.
- **St. Jasper's: the corner's last answers.** Wexcombe's 2nd floor is dorm rooms end to end, and every hall's stairs have black metal railings.
- **MapMaker: a room's facade now dresses the wall round a Round arch or Twin arches**, as it does round windows, so a doorway no longer shows a bare panel in a stone front.
- **Recorded sound effects.** Pistols, rifles, SMGs, shotguns, snipers and heavy guns, reloads, melee swings, explosions, bullet impacts, breaking glass, walls and crates, doors, footsteps, falls, rain and wind now use studio recordings (the Sonniss GDC bundles); bullets whizz past your head and jump pads sound their launch, and the Weapon Manager offers two other recordings for each gun.
- **The Flare Gun has its picture again** in the kill feed, the loadout, the weapon wheel and the Weapon Manager (it showed none after it got its new model).
- **St. Jasper's wall crest no longer shimmers.** Its gold border lay on the board's face and flickered as you moved; every layer of the crest now stands clear of the one under it.
- **Emblems and titles.** Pick an emblem (16 shapes, 12 colours) and a title your career has earned on Profile; your emblem shows by your name on the scoreboard, in the kill feed and on your card.
- **Other players' cards.** Click a player on the pause menu's Match tab or the end-of-match board to see their card: emblem, title, character, this match, and a signed-in player's career.
- **Match history and stats by mode and weapon.** Profile's Career has Modes, Weapons and History tabs: your last 20 matches, and your record in each mode and with each weapon.
- **Host-counted stats.** When you play in someone else's online game signed in, their game tells the server how your match went; Profile and your card show what other hosts counted.
- **Pick the optic on your guns.** Profile → Favourite loadout → Optics (or Pause → Settings → Optic for the gun in hand): many guns can carry their own sights, a red dot, a holographic sight or a new 2× optic; others see the optic you picked on your gun, and snipers keep their scopes.
- **The new guns aim true.** The Woodland SMG's iron sights line up (and it comes with a red dot), the Desert Carbine, Twin-Shot Rifle and Blaster X-42 aim through their own sights with a red dot, the Flintlock Pistol's hands no longer cover the aim, and the Blaster X-42 fires orange energy bolts.
- **Toggle aim lets go when you sprint.** With Aim set to Toggle, Shift (L3 on a controller, Sprint on touch) drops the sights and sprints; with a scope or optic in hand Shift still holds your breath, and a reload keeps your aim.
- **Camera shake covers the zipline too.** Off / Reduced now also calms the view's roll and sway on a zipline, like the lean's.
- **The pause menu has an Accessibility group:** Reduce flashing, Camera shake, Aim and controller Vibration together, as in Options.
- **Controller vibration in more browsers:** where a browser only has the older single-motor haptics, the controller pulses instead.
- **Long melee weapons show your hands in first person.** The Katana, Scimitar, Baseball Bat, Battle Axe and Spear are held in both hands where you can see them, raised at the ready (the Spear level), with a cut across the view (the Spear a thrust) and a draw up from the shoulder; third person is unchanged.
- **Weapon Manager (for the owner).** The weapon tuning page (`?mode=weapons`) has a Manage tab: rename, hide or unhide, pick sounds from the game's library, edit sets, stats and descriptions with the comparisons live, and leave notes; Send changes makes a change file a session applies in the repo (docs/FEATURES.md, "Weapon Manager").
- **Slide.** Sprint, then crouch: a short slide that keeps your speed, slows over about three quarters of a second and ends crouched. It costs stamina like a sprint (none in the air, a short cooldown, a little longer downhill); bots slide into cover too.
- **Peek (lean).** Hold ` or Left Alt (rebind in Options → Controls; Q and E were taken) to lean round a corner: your head, gun and where you can be hit move out together, lag compensation included. Everyone sees the lean, in first and third person; bots peek from cover with it.
- **The Gas Mask Engineer is retired.** He's gone from Character Select, random characters and the bots; a saved choice or bot set that named him plays Grunt '68.
- **MapMaker: Terrain → Resize…** Grow or shrink the terrain at any edge (or all of them) without removing it: sculpting, paint and plants stay where they are, new ground continues the edge, and what's on cut-off ground is listed first.
- **MapMaker: the level you're editing has a green grid.** The other levels with something on them show a fainter blue grid, and the level list highlights the working level in the same green.
- **Jump pads look alive.** Their chevrons glide over the plate the way the pad throws you and soft rings rise off it, at a steady brightness (slower with Reduce flashing on).
- **Switch team during a match.** Pause menu → Switch team, a team's Join on the scoreboard, or O: you move at your next respawn (the next round in Elimination, Bomb and Hostage), with no death counted; refused if it would leave the teams uneven, unless a bot can move the other way.
- **Maps can be 3 MB** (2 MB before). Hosts, the hub, joiners and publishing all take a map file up to 3 MB, so a map of 8,192 things placed by hand fits as MapMaker saves it.
- **39 new characters under Experimental** (the owner's own Meshy models, and Juice from the Meshy Community), each with a name of their own, among them a new **Chrono Crew** section in Character Select (Vesper Quill, Nova Kade, Fuse Hollister, Dex Calloway, Gears Okafor, Doc Seraphine Vale, Flicker, Wren Halloway, Sarge Tobias Crane, Mags Petrov, Lyra Vantis) and twelve more animals (Brutus Hornbeck, Duke Dashwood and friends); Goblina and Dusty Ranger have new models, and Santa moves to Legends. Bots, random picks and Roulette leave the experimental ones alone until they join the roster.
- **The Spear pokes and throws.** Fire pokes (you keep the spear); right mouse throws it; walk over a thrown or dropped spear to have it back in your hands.
- **Katana, Scimitar, Baseball Bat and Space Shield.** A long two-hit blade, a quick three-hit blade you run faster with, a bat that knocks people flying, and a shield that takes most of a hit from the front.
- **Heart Taser.** A sidearm whose slime flies to the nearest hurt teammate and heals them 25; it never hurts anyone.
- **The Gas Grenade has a new model**, a pinecone-shaped grenade.
- **Thirteen new guns.** Desert Carbine, Twin-Shot Rifle (a double tap every pull), Compact Carbine, Woodland SMG, Amarillo (1,800 rpm), Nova 6 (energy marksman), Lever-Action, Runebreaker (a six-shot revolving shotgun), Flintlock Pistol, Crossbow (a bolt you watch fly), Blaster X-42, Laser Blaster (never reloads, overheats) and Hornet (homing stingers): each has a pickup and lies in its weapon sets (Military, Sci-fi, Medieval, Chaos); docs/ARSENAL.md, "Weapons intake of 2026-11-18".
- **New looks for four weapons.** The Laser Rifle (its beam now cyan), Arc Caster, Railgun and Flak Cannon have new models; they fire as before.
- **Medieval weapon set: crossbows and flintlock pistols.** Its rifle and sniper pickups roll a crossbow, its pistol pickups a flintlock pistol.
- **St. Jasper's: the corner where DeVarne meets Wexcombe, corrected from the owner's photos.** The main entrance is now a stone porch with a pointed arch on DeVarne's side of the corner (Wexcombe's wall has its windows back); DeVarne's 2nd and 3rd floor corridors carry on round the corner into Wexcombe's dorm halls; the mess hall has a door beside the clock tower; DeVarne's court entrance is a gate tower front with a crenellated landing reached by two mirrored outside stairs and a door into the 2nd floor; the dorm stairwells have black metal railings. MapMaker gains the pieces behind it: Entrance Porch (pointed arch), Gate Tower Front (twin stairs), a Stair Railing prop, and new choices on the Stair End Bays (stair rails, a lobby side door, a top-floor door), the Dorm Entry Bay and the Admin Entry Bay (way in).
- **MapMaker: pieces for a mess hall.** The Refectory Bay can have its floor sunk half a metre with a step at every doorway, a dark timber beam ceiling, a side aisle behind a row of stone arches, rows of mess tables with chairs, chandeliers with pale bowls, hanging flags, a lectern and bell, and an end wall with a fireplace, a picture, panelling and tall windows, or drink stations. New pieces: the Refectory Serving Bay (a serving line), the Refectory Kitchen, the Sunk Room tile, and thirteen props (Props: Mess Table, Serving Line, Drink Station, Lectern, Bell on a Stand, Chandelier with Bowl, Hanging Flags, Stone Arcade, Stone Fireplace with Picture, Panelled Wall Bay, Timber Ceiling Bay, Walk-in Cooler Door). Not yet on St. Jasper's.
- **St. Jasper's: Lantern Hall, the library, rebuilt as it really looks.** Two storeys under a tall faceted spire and a lower shingle roof: fieldstone below, tile-hung above with a band of wide leaded windows under the eave, a big pale stone arch in its wall at the end of the brick walk with a panelled porch behind it, a small stucco wing with a red door up a few steps. Inside, bookcase alcoves with benches and reading ledges, a globe, worn red rugs and hanging lanterns on the ground floor; upstairs, rows of bookcases either side of a red runner under an open timber roof, with the school crest on a truss. Two spiral stairs join the floors. MapMaker gains the pieces: a faceted hall end, a spire and roofs, bookcases, leaded windows, a stone arch, a globe, rugs, a lantern, a bronze bird.
- **MapMaker: 120 different prop models a map** (80 before). MapMaker's Models row and the map check count to 120; the Draws estimate keeps its own limit, so a map packed with different models still shows amber there.
- **St. Jasper's: DeVarne Hall rebuilt and joined to Wexcombe.** The old block hall is gone; the new one stands on the corner with Wexcombe: a stair from its upper floors down into a lobby at the mess hall's door, a reception with the school crest off the court, offices, a dorm floor, basement offices and a roof walk reached by the north stair between two round turrets (the roof gun and sniper rifle are back up there). MapMaker gains the pieces behind it: a stair bay that reaches the roof, a bay with a stair down to a basement, an Admin Bay with an entrance, and basement room and stairwell tiles that dig only their own cell.
- **St. Jasper's: a main entrance into the mess hall.** Two round arches on a stone pier open Wexcombe Hall's mess hall onto the court, beside the corner where DeVarne meets it. MapMaker gains the wall style behind it, Twin arches, and the Refectory Bay a "Main entrance" choice for either long wall (map format 49).
- **Dual wielding.** Pick up a second Machine Pistol, Pulse Pistol, Sawed-Off or Pistol to hold one in each hand: each gun fires and reloads on its own trigger, and everyone sees both guns, their flashes and tracers; a host can turn it off in Match Setup.
- **St. Jasper's dorm room doors are a little wider.** The slim room doors and their doorways are 1.5 m instead of 1.2 m, in every dorm hall and the stair-end upper door; bots still walk through them.
- **Characters hold long guns properly in third person and Character Select.** The support hand sits on the handguard instead of behind the magazine or under the gun, the stock comes in to the shoulder, and fingers close round the gun without folding into the palm.
- **A Pistol pickup in MapMaker.** Maps can place a Pistol (palette, Weapons); it lies only where it is placed (random pickups never roll it); walking over it with your own Pistol makes a pair.
- **Grenades going off right in front of you no longer flicker with Reduce flashing on.** A blast close to the camera is drawn smaller as well as dimmer, so you see the fireball in front of you instead of standing inside it.
- **Freaky Frida's shoulders hold together.** She is rebuilt from the owner's own rigged Meshy model, and her vest no longer lifts or opens at the back of her shoulders when she holds a gun.
- **The sniper glint is exact.** A scope glints only while its owner is really looking through it (aim held, gun ready), not on a guess from how they stand.
- **Freaky Frida's shoulders hold together.** She is rebuilt from the owner's own rigged Meshy model, and her vest no longer lifts or opens at the back of her shoulders when she holds a gun.
- **A door standing ajar is cover too.** Its leaf is solid at its angle, beside the doorway it still closes.
- **Scope feel.** Inside a scope the picture darkens toward the edge and a shadow slides in as you turn, sway or take a kick, settling when you hold your breath (Shift; the controller's sprint button too) with an "Out of breath" cue when it's spent. A sniper looking your way shows a small, soft glint on the scope (steady, dimmer and slower under Reduce flashing). Entering a scope no longer flashes bright for a frame. Sway, breath and zoom steps are unchanged in size and are now data.
- **Real optics by gun.** Guns with no sights of their own now carry one: a red dot on the Laser Rifle, Bubble Blaster and Sawed-Off; a holographic sight on the Arc Caster, Flak Cannon, Disc Launcher, Arena Disc and Plasma Rifle. The dot and ring are drawn on the glass and stay on your aim; iron sights show no dot and are drawn larger on long guns; the Battle Rifle and Marksman get a chevron, the Sniper Rifle and Railgun a fine crosshair. No gun's zoom has changed.
- **After the countdown, straight into the fight.** No pause menu or Tab board pops up when a match starts; if the game doesn't have the mouse yet, one small "Click to fight" line shows instead (Tap on a phone). Esc still pauses.
- **Esc always closes the Bots window over the pause menu.** If the game took the mouse late after Resume, opening the Bots window now lets it go, and the first Esc closes the window.
- **MapMaker warns about stairs too low to walk standing.** As you build, a stair or ramp with less room over it than the tallest character needs (2.62 m over steps, a little over 2.1 m on a ramp) shows a warning naming the piece, its clear height and what is over it.
- **Flavius Rule: walk down the gate stairs standing.** The two stair wells beside each corner's Gladiator Gate, down to the hypogeum, have a room's height (3.7 m) over every step; the ground over their lower half came down to 2.5 m, so a large character had to crouch on the way down.
- **Building trim you can stand against.** Buttresses, pilasters, plinths and other facade pieces that stand out at least 10 cm from a wall (St. Jasper's halls, Flavius Rule, Step Temple and every map with a stone, Roman, temple or brick facade) are solid now: no walking through them, and they stop rounds as cover. Thin trim and the roofline stay as they were.
- **Open doors are cover.** An open room door (St. Jasper's dorms and halls, any map's Oak or Painted Door standing open) is solid now: you can't walk through its leaf and it stops you like cover (wood, so heavy rounds still go through); the doorway beside it stays open, and bots still walk into the rooms.
- **Nobody gets stuck outside the map.** A crouched or prone player (a small character most easily) could squeeze between the posts of a fence at the map's edge, as on Atomic Court, and then teammates spawned beside them out there. Fences and bars at a map's edge now stop every body (shots and sight still pass), teammates never spawn beside someone outside the play area, and anyone who ends up outside it is told and, after a few seconds, put back inside. Atomic Court's boundary now runs along its fence.
- **Iron sights that line up.** Aiming down sights now puts your eye behind each gun's own drawn sights, measured from the model: 13 guns (pistols, SMGs, the Assault and Burst Rifles, the shotguns and more), each within 0.1° of where the shot goes. Guns with no sights drawn keep their old aim; nothing about how a gun shoots has changed.
- **MapMaker: building below ground.** On Basement the ground turns to glass with a clear circle at the pointer and the tunnels' roofs come off when seen from above, so a tunnel's layout shows and can be edited; its open ends and joints are marked, and the plan view shows the basement. A buried tunnel's unbuilt end is closed with a face of its own rock, brick or concrete (no more looking out at the sky) until a portal or a Dead End goes there.
- **MapMaker: picking things inside others.** Spawns, pickups, lights and logic show through walls and set pieces as icons and are picked through them; a click again at the same spot steps through everything there (a small list says what); the move gizmo's handle drags a thing out from inside something.
- **Less memory churn in solo and local matches:** the match's snapshots reach the game as one compact binary message (about a twelfth of the garbage they made at 64 players). Online play is unchanged.
- **Simpler Match Setup pickers.** Bots & AI: a tick-box for each of the eight bot types (the long "Named as" list folded into them), then Ranks & badges and Themed names as plain switches. Teams & players: Teams and Per team steppers over one row of layouts (1v1 to 32v32, FFA) in place of the More layouts list. Saved setups keep loading.
- **MapMaker: a campus kit (for St. Jasper's next halls, and any map).** New set pieces: **Admin Bay** (offices off a wainscoted corridor, trophies and portraits, or our own crest in the floor), **Library Bay** and **Library Porch** (a round porch under a tall red cone), **Chapel Nave Bay** (tall stained-glass windows, side aisles, pews), **Chapel Chancel** (altar, rose window, organ), **Chapel Narthex** (two spiral stone stairs up to a gallery), **Gym Bay** and **Gym Entrance** (a barrel vault on steel trusses, bleachers, a hoop, a balcony), **Pool Hall** (a four-lane pool you can swim in). New tiles: **Spiral Stair**, **Tall Hall** (no column), **Round Porch**; new props: pews, bleachers, stained glass and rose windows, altar, pipe organ, trophy case, honours board, crest roundel and shield, court lines, wall hoop, pool lanes.
- **Ranks & badges, for everyone, as a setting.** A new switch in Options (and the pause menu), off by default: off, names are plain and heads carry the old arrows (the soldiers' badges too); on, every player and bot wears a rank title and a badge in their group's style (Army ranks, the Agency ring, a skull, a star, a gear, a crown, a paw, a chevron) in the kill feed, on the scoreboards and over heads. Ranks rise quietly with points and kills and carry from match to match, yours with your career; a rank-up makes the badge swell and glow for a second (calmer with Reduce flashing). Details in docs/CHARACTERS.md.
- **Our own trees and rocks on ten more maps.** Eagle Spires, Step Temple, Primeval Park, Coldwater Gulch, Norman Shores, Fernwood Moon, Sunstone Crag, Sandgate, Citadel and Backwoods swap their bought trees, bushes, logs and rocks for our generated ones, in the same spots and sizes (bushes still hide you, rocks still stop bullets); a new Dead Tree joins MapMaker. MapMaker's Environment pane gains **Swap natural props for ours** to do the same on any map in one undo step.
- **Our own trees and rocks on thirteen more maps:** Frost Basin, Iron Maw, Glacier Line, Jungle Steps, Apex Ring, Gallows Yard, Sandsweep, Hollowmere Manor, Sunken Kingdom, Atomic Court, Dustwater, Fort Meadow and Serpent Gorge (sandstone boulders on the desert ones).
- **…and on nineteen more:** Diamond Park, Maple Court, Dockside Depot, Crossroads, Dead Reel, Blackout, Glasswork Office, Jade Sanctum, Verdant Ziggurat, Cinder Foundry, Market Town, Vinefall Sanctum, Capitol Mall, Rail Stockyard, Sky Islands, Reactor, Underdrain, Pharaoh's Reach and Ravenscroft Hall.
- **…and the last of them.** New **Sandstone Spires** (red or tan) stand where the red rock spires stood on Dustwater, Sunken Kingdom and Iron Maw; tall rocks on sandy ground are sandstone now (Sandsweep); Backwoods and two more maps get our fallen logs; St. Jasper's grounds get our oaks, maples, birches and shrubs. The swap button also handles the Kenney Nature Kit's trees, logs and stumps. The old bought nature pack is gone from the download; older maps that use it still open, with our trees in its place.
- **St. Jasper's clock tower: room to stand all the way up.** The tower's stair now winds round its core on all four sides with a landing in each corner, so there is a room's height (3.7 m) over every step and inside the door, which is wider; the belfry gallery is where it was.
- **Deathmatch spawns spread out.** Players and bots no longer start or respawn on top of each other: everyone gets a spawn point of their own (all of a map's points in free-for-all when the shared ones run short), and with more players than points they start beside one, clear of everyone.
- **St. Jasper's: Wexcombe Hall and its clock tower.** The old block Wexcombe south-east of the court is rebuilt as a three-storey Collegiate hall: a long mess hall on the ground floor (arched windows, stone piers, long tables and benches under chandeliers, a fireplace, doors to the court and Tamarack Street), classrooms above it joined to the bridge, dorm rooms on top, stairs at both ends. Beside the bridge stands a new 24 m clock tower with four clock faces (the hands don't move) and a belfry you can climb to, a perch over the court. MapMaker: new Clock Tower tile and set piece, Refectory Bay set piece and Clock Face prop.
- **Your automatic fire sounds whole in big matches.** In a crowded match the bots' gunfire cut your own shots' sound short after a few hundredths of a second, so full-auto stuttered; your own sounds are never cut for the world's now (distant sounds give way to near ones), and shots fired within one slow frame keep their even rhythm.
- **Shots no longer lag with sprint held.** Holding Shift (or the pad's sprint) while tapping the trigger made every shot wait the gun's sprint-exit time, and a quick click with a rifle fired nothing; now only the first shot out of a real sprint waits (briefly, as before), every tap after it fires at once, and a click while the gun comes up fires as soon as it's up.
- **A new Bucket-Wheel Excavator in MapMaker, with a deck you can stand on.** Mines & Caves gets the **Bucket-Wheel Excavator (Walkable Deck)**: a cel-shaded 30 m bucket-wheel machine (the owner's own model) whose roof is a flat deck 9.2 m up, railed round, that players can stand and fight on; its tracks, house and booms block shots and players. Lighter than the older excavator (9,000 triangles, 4,000 from 60 m). Iron Maw gets it when the map is refreshed.
- **A lighter start and smoother frames.** The main menu loads about 150 kB less script on a first visit; pickups, the spawn shield's shimmer and your own movement corrections cost less each frame (details in docs/PERF_96.md).
- **Return visits download almost nothing.** Models, textures and sounds you already have are checked instead of downloaded again after an hour away (~0.1 MB instead of ~24 MB); the server side gains a CDN, a hard monthly spend cap and nightly backups of profiles and published maps (docs/HOSTING.md, "Cost guard, CDN and backups").
- **Starting a match looks right.** Start match shows the map's card (picture, name, mode) and a progress bar from the click, with no grey frame; partway through, the match's goal and the Tab board (teams, players and bots) join it, then it fades into the countdown, which shows the map, mode and goal under the number ("Sandgate · Team Deathmatch", "First team to 50 kills"). The pause menu no longer pops up over the loading screen or the countdown.
- **A grenade of every kind.** In a weapon set with its own grenades (Military, Sci-fi, Medieval, Chaos, Mixed Bag) each life starts with the next from a shuffled deck of the set's grenades, every kind before a repeat; grenade pickups cycle through them the same way.
- **The announcer follows your spree.** Streak calls at 3, 5, 7, 10, 12, 15, 20 and 25 kills without dying, each once a life; Double and Triple Kill at most once a life, then a quick chain is called only when it beats your best that life; more hype lines between, never two in a row. A death starts it all again.
- **Shot-out sash windows are clear.** When a sash window's glass breaks, its centre bars and inner frame go with it (the outer frame stays), and they come back with the glass.
- **MapMaker's Test starts sooner on slow machines.** The game no longer draws an empty scene before the map has arrived.
- **Blood by character.** Every character bleeds what it is: red for people, green or blue for aliens, black oil and sparks for robots and machines, bone dust for skeletons, stone dust for Bronzer, and a soft white-grey spectral wisp for The Hollow Pilgrim (no stains for those three). Characters without their own (the classic presets, your designs) still bleed the map's blood colour; the map's amount and your Blood switch still rule. With Reduce flashing on the sparks and wisps are smaller, dimmer and come at most once a second.
- **Hands on guns fitted automatically; bullets from the gun.** In first person (Arms only) every character now holds every gun with the same arms, gloves and sleeves tinted to the character. In third person each character's grip is fitted from its own hands and checked by an audit, so far fewer need hand tuning. Your shots in third person now leave your character's gun and flash on it, and everyone's tracers start at the muzzle as drawn.
- **Jungle plants in MapMaker.** The Environment group gains the Jungle Tree (lianas hanging from its limbs), the Tree Fern and the Elephant Ear, and the Jungle preset paints them.
- **Alpine woods read lighter.** The Mountain Pine is brighter with a bare trunk under its branches, the Spruce has a lighter Alpine look, and the Alpine preset paints fewer, lighter spruces among more pines and larches.
- **MapMaker: a season for the whole map.** Environment brush → **Season (whole map)**: Autumn, Snow-dusted, Dry season or Summer, then **Apply to map** turns every placed tree, plant and rock to its look for that season in one undo step (looks you picked on purpose, like moss or flower colours, stay).
- **Mixed woods draw faster.** A species' looks (summer and autumn, green and dry) now draw together, so a wood of many looks costs fewer draw calls; small plants' far shadows are dropped on High.
- **Bigger maps: a map now holds up to 8,192 things** (blocks, props, lights and the rest, set pieces' parts included; 4,096 before). MapMaker's Entities counter goes to 8,192; the 2 MB map size limit and the prop, block and light budgets are unchanged. (Map format v48: an older game refuses a v48 map.)
- **St. Jasper's: Brennock is a real school building.** The old open-walled block hall south of the court is rebuilt as a three-storey school in warm fieldstone with battlements: a hall down the middle of each floor and classrooms either side, each with a wall of tall sash windows, twelve desks facing a chalkboard and a pull-down screen, and the teacher's desk. Stairs at both ends; the east end meets the bridge (the archway beside it) on the ground and the first floor, so you can cross from the bridge's room straight into the school. New in MapMaker for everyone: the **Classroom Bay** set piece (it can close the end of a floor), the **Classroom windows** wall style, the **Collegiate fieldstone** facade, and props: **Chalkboard** (green, black or white board), **Projector Screen**, **Notice Board** (outdoor, under a little shingle roof) and **School Desks** (a row of four with chairs). Both ends of the school are three storeys, with stairs to every floor; the court has its own door into the school, under a round stone arch; a few classrooms have strings of pennants in the school's purple, white and red. MapMaker also gets the **Classroom Entry Bay**, a **Pennants** choice on the Classroom Bay (off unless you pick a classroom), a **First-floor door** choice on the three-floor Stair End Bay (where a bridge meets it), and the **Pennant String** prop.
- **Soldiers wear their rank.** A soldier's rank badge (chevrons for privates to staff sergeants, bars for lieutenants and captains, stars for majors and colonels; a ring-and-dot Agency mark for spies) shows before their name in the kill feed and on the scoreboard, and is their marker over the head: in your ally colour over teammates, red over enemies when enemy markers are on. Everyone else keeps the arrow. Shingle Point's bots are Army only, and the Operatives join Agency.
- **Music and an announcer of our own.** The main menu, Match Setup and lobbies play their own music, MapMaker its own (shuffled, crossfading, faded out when a match starts), and a new announcer calls the match: the countdown, the last minute, flags and bombs, round wins by side, your multi-kills, streaks, headshots and other special kills. **Music** and **Announcer** volumes in Options (the Announcer in the pause menu too); 0 turns either off.
- **Soldiers wear their rank.** A soldier's rank badge (chevrons for privates to staff sergeants, bars for lieutenants and captains, stars for majors and colonels; a ring-and-dot Agency mark for spies) shows before their name in the kill feed and on the scoreboard, and is their marker over the head: in your ally colour over teammates, red over enemies when enemy markers are on. Everyone else keeps the arrow. Shingle Point's bots are Army only, and the Operatives join Agency.
- **Player profiles: your career and favourite class.** Profile now keeps your career (matches, wins, kills, deaths, K/D, accuracy, headshot kills, best streak, time played and favourite weapon), in this browser as a guest or on your ToshiroPlay account when signed in (a guest career moves onto your account at your first sign-in), and a favourite class that is picked for you in matches with classes; your profile card shows under the Tab scoreboard and the end-of-match board.

- **More trees, plants, rocks and cliffs in MapMaker.** Seventeen new kinds in the Environment group, each in two or three looks: Silver Birch, Olive, Mountain Pine, Larch and Italian Cypress; Creeping Juniper and Sagebrush; Tall Grass and Tussock; Alpine Flowers and Desert Marigold; Barrel Cactus and Agave; a tall Shard Boulder and a Sandstone Boulder; a layered Sandstone Cliff and a tall Mountain Crag. The brush's presets paint them too (Temperate adds birches and tall grass, Jungle tall grass and agave, Alpine mountain pines, larches, juniper, tussock, alpine flowers and shard boulders, Arid barrel cacti, agave, sagebrush, desert marigold, sandstone boulders, olives and cypresses). Maps already made look exactly as before.
- **MapMaker: save and name your own looks.** Select a set piece, paint it or pick its materials, then **Save as my look…** in its inspector: the look as it shows gets a name and goes into **My looks** (Set pieces tab), kept in this browser. Put other pieces in it from My looks (**Apply**) or from any piece's **Look**, now grouped This map's themes, My looks and All looks; rename, update or delete your looks; select several set pieces to give them one look. A map carries the looks its pieces wear, so it plays and looks the same anywhere. Saving never changes how the piece looks; your paint still sits on top of the look, and a theme change keeps both. (Map format v47.)
- **St. Jasper's: Brennock is a real school building.** The old open-walled block hall south of the court is rebuilt as a three-storey school in warm fieldstone with battlements: a hall down the middle of each floor and classrooms either side, each with a wall of tall sash windows, twelve desks facing a chalkboard and a pull-down screen, and the teacher's desk. Stairs at both ends; the east end meets the bridge (the archway beside it) on the ground and the first floor, so you can cross from the bridge's room straight into the school. New in MapMaker for everyone: the **Classroom Bay** set piece (it can close the end of a floor), the **Classroom windows** wall style, the **Collegiate fieldstone** facade, and props: **Chalkboard** (green, black or white board), **Projector Screen**, **Notice Board** (outdoor, under a little shingle roof) and **School Desks** (a row of four with chairs).

- **Guns handle differently.** What you carry sets how fast you run with it: sidearms and SMGs at full speed, rifles and shotguns 97 %, battle and marksman rifles 95 %, the sniper rifle 93 %, rocket launchers 92 % and the LMG 90 %. A sprint is as fast with every weapon. Coming out of a sprint the gun comes up before it fires: 50 ms for a pistol, about 0.1 s for an SMG, 0.13 s for a rifle, 0.2 s for the sniper rifle and launchers, 0.22 s for the LMG (a knife at once). Hold the trigger as you stop and it fires the moment the gun is up. Bots play by the same rules, and online play predicts it exactly.
- **Holdover marks in scopes.** The sniper's scope and the Battle Rifle's optic carry short marks down the crosshair at 200, 300, 400 m and on (labelled in hundreds of metres): put the mark for the distance on your target and the round lands there. They follow the match's ballistics setting and the second zoom.
- **Weapon tuning page (team tool).** `?mode=weapons` compares up to three weapons side by side: stat bars on one scale across the arsenal, the recoil path over a magazine, the spread cones at 25 m against a body, damage and time to kill over distance, and bullet drop with holdover.
- **MapMaker: Tile View.** Select a room, a set piece or a group and press **Enter** (or double-click it, in the view or on the minimap): the dock shows it from straight above, with everything standing in it. Click a prop, block, light or door to pick it, drag it to move it on a fine snap (1, 5, 10 or 50 cm; hold Ctrl or Shift for none), nudge it with the arrow keys, turn it with R, or type its X, Z, height and facing, in the room's own coordinates (turned with the room) or the map's. Click a wall side to make it a door, a window or any other style, on every side of a big room. A set piece's insides are shown read-only. Each move is one undo step; Esc steps back to the room, then to the minimap.

- **MapMaker: keyboard, window sizes and remembered settings.** Tile View and the minimap work from the keyboard: Tab into either; in Tile View **]** and **[** step through the things and wall sides, **Enter** goes to the picked thing's fields, **+**, **−**, **Home** and **Alt+arrows** zoom, fit and pan; the minimap zooms and pans the same way and **Enter** opens Tile View. The `?` list has a new Tile View and minimap section. The right dock follows the window: narrowed under 900 px it folds to the minimap card and comes back when the window grows; a width you dragged fits a smaller window and returns on a bigger one; its edge also takes Home and End. On small windows the tool bar shows icons only and keeps clear of the minimap card. **View → Grid**, **Full grid** and **Snap** are remembered for your next visit (in this browser, never in the map). Tile View no longer redraws while the pointer moves over it (it now costs nothing until you change something), and every map in the game is checked to open and save in MapMaker with nothing lost.

## 0.10.0 (2026-11-17)

**Highlights:** MapMaker painting made clear (Structure and Ground painters, the Ground theme, themes first in the palette) and a live minimap; the tunnel kit (brick, mine, cave and 7 m road tunnels, joins between them; Iron Maw's tunnels rebuilt through the rock); the Troop Buggy as a real physics body; the Battle Rifle, punchier hits and the Heavy Revolver's short range; much less memory and cheaper shadows and far looks; St. Jasper's dorm halls, entrance, grounds and school colours; phone layouts for map cards, touch controls and Character Select; the Dropship's riders on their seats, its whole deck and calmer team paint on every vehicle.

- **Vehicles keep their own colours in team paint, and the Dropship's deck is whole.** Every vehicle now takes its team's colour (or a paint skin) at half strength, as the Dropship already did: the full colour turned most of them several times darker, near black on the darker models, so a team's vehicles read as their own models with the team colour over them. Seen from above, the ground no longer shows through triangular gaps in the Dropship's deck between the benches and the aisle: the model's floor had holes there, now covered by a deck plate in the floor's colour.
- **Character Select: Horrors & Creatures, Soldiers & Spies.** Creatures joined Horrors as **Horrors & Creatures**, and Agents & Spies joined Soldiers as **Soldiers & Spies**, where each character is **Army** or **Agency** (shown on its card). Bot characters (Match Setup, the pause menu, MapMaker's Map properties and the server's `cast` rule) can pick Army or Agency alone, so a map of a real battle can field soldiers only; a saved choice of Agents & Spies or Creatures still works. Steel Guardian moved to Machines, Shadow Enforcer to Outer Space, and Teddy, The Hollow Pilgrim and Scary Larry to Horrors & Creatures; the astronauts now sit together in Outer Space.
- **Warrior Sentinel's shoulders and Rattles' posture.** Warrior Sentinel's support shoulder no longer sinks into his vest when he holds a gun (his shoulder joints sat outside his body). Rattles stands up straight, his head over his shoulders instead of hung over the gun.
- **Phones: pick a map from cards.** On a phone (and any window under 900 px wide) Match Setup's map is a button with the map's name; it opens the full map list over the screen: pictures, mode tags, the tabs (All, Featured, Recent, Favourites), Filter maps, search and sort, and a tap on a card picks it. Quick Play has a third card, **Pick a map**, that goes straight there. A phone held upright no longer shows the featured map over the main menu's buttons.
- **Phones: touch layout options.** Options → Controls → Touch: **Button size** (Small, Medium, Large; Large stays a little smaller on short screens), **Button opacity** (30-100 %; a pressed button shows in full) and **Left-handed** (the pad on the right, the buttons on the left, look on the left half; the minimap, health, kill feed and ammo panel swap sides with them). **Aim** is there too, the same setting as Accessibility → Aim: the touch Aim button now follows it (Hold aims while your finger is down; Toggle, a phone's default, as before), and a toggled aim now lets go on a weapon change, in a vehicle or on death, as it does with a mouse.
- **Character Select on phones, with search and favourites.** On a phone the portraits take the height and the details are a sheet along the bottom: a strip with the name and Choose, pulled up by a tap on a portrait (or its handle) to show the bio, stats, loadout and Customise. Held upright the grid takes the width and the sheet shows the portrait. On every screen the section strip gains a search box and a ★ Favourites-only switch, and each portrait a star to keep it; on a touch screen the strip's ends are arrows instead of Q / E keys.
- **St. Jasper's: spruces and a curved stone wall at Harlan Pryce / Ravelstone.** Two spruces now stand either side of the hall's arched entrance, with a banner lamp post each side of the path to it in the school's royal purple, white and red (a new Royal purple look for the Lamp Post with Banner in MapMaker, for any map), and a low curved sandstone wall with a stone pier runs along the walk to the west, as in the campus photos. They were held back until shadows from small things got cheaper; with that change the hall's front costs less to draw than before they were added.
- **A broken prop's shadow goes with it.** Some breakable props (a crate, a barrel placed only a few times on a map) left their shadow on the ground after they broke, until the map's shadows were rebuilt. Now the shadow goes the moment the prop breaks, and comes back with it at a new round.
- **Far props look like themselves.** Shop shelves, shop stands, bookcases, tables, chairs, sofas, cabinets, beds and appliances no longer turn into plain coloured blocks in the distance: their lighter far looks are now made from the full model, so a shelf keeps its rows of goods in their colours, a bookcase its books and a table its legs, and the change as you walk up is hard to see. The same goes for every other generated prop: crates, drums, containers, walls, machines, pipes, street furniture, signs and domes (a drum keeps its bands, a stone wall its stones, an arch its openings). Same number of draws; a few more triangles.
- **Fewer hitches when players respawn in big matches.** A match of more than 32 players keeps up to 32 spare character bodies (16 before), so about half of all respawns take one back at once instead of building a new body: on Flavius Rule with 64 bots, body builds fell from 24 to 13 a minute for about 13 MB more memory.
- **Iron Maw: its three tunnels go through the rock.** The south rim road tunnel, the West Bench Tunnel and the Deep Drift are real tunnels bored through the quarry's rock now (a road tunnel and two concrete tunnels), not trenches under a lid of rock slabs, with the same ways in and out, their lights, and the King of the Hill hills inside. Built tunnels on a quarry's terraces no longer heap a ramp of earth down onto the bench below.
- **Caves and transitions (Tileset 04, fifth part).** Every tunnel piece now also comes as a **Cave**: raw broken rock lining the passage, rubble along the walls, a dirt floor, stalactites in the chamber, and no lamps (light it yourself). A **Cave Mouth** opens the hill with tumbled rock and boulders instead of a headwall. **Joints** take a run from one family to another in one piece: concrete, brick or a mine into a cave (a cast collar, a brick ring or a heavy timber set with rock breaking over it), brick or a mine into concrete (a cast frame with a grate), a mine into brick, and a mine's **Bay to Road** into the 7 m road bore under a roll-up door.
- **Road tunnels (Tileset 04, fourth part).** A 7 m bore for vehicles: **Wide** straights, curves, T-junctions, four-ways, dead ends (a roll-up door) and portals, a **Wide Ramp** that climbs a level over two cells at a slope vehicles drive, and a **Reducer** down to the 3.6 m passage. They come as a **Road Tunnel** (asphalt with lane lines, raised walkways and a guardrail along the walls, strip lights) and in concrete or brick. MapMaker warns where a wide bore meets a narrow passage, and Add a portal and Close open ends put the right size. Road points laid in MapMaker sit on a tunnel's cutting and floor, and a road through a tunnel leaves the hill over it alone. Also: the mine track now follows its curves and turns out of a T, and the brick and mine chambers hang lanterns.
- **A broken prop's shadow goes with it.** Some breakable props (a crate, a barrel placed only a few times on a map) left their shadow on the ground after they broke, until the map's shadows were rebuilt. Now the shadow goes the moment the prop breaks, and comes back with it at a new round.
- **Trees, low walls and lamp posts cost less in the sun's shadows.** Trees, shrubs and rocks now cast their shadows from shadow-only copies that never change as you walk: a still or slowly turning view no longer draws them into the shadow map every frame (they are kept with the rest of the static shadows), and the far shadow cascade on High uses a lighter tree. Props with a near and a far look (low walls, piers, lamp posts, benches) cast their full-detail shadow through the map's merged shadows instead of one draw each per frame. Shadows no longer change shape when a tree or prop switches to its far look, and small clutter now casts within 20 m (was 15) and stops only past 24 m, so its shadow no longer blinks at the line. Options → Graphics is unchanged; this makes room for St. Jasper's spruces and curved limestone wall (docs/PERF_SHADOW_CASTERS_2026-11-17.md).
- **Far props look like themselves.** Shop shelves, shop stands, bookcases, tables, chairs, sofas, cabinets, beds and appliances no longer turn into plain coloured blocks in the distance: their lighter far looks are now made from the full model, so a shelf keeps its rows of goods in their colours, a bookcase its books and a table its legs, and the change as you walk up is hard to see. Same number of draws; a few more triangles.
- **Fewer hitches when players respawn in big matches.** A match of more than 32 players keeps up to 32 spare character bodies (16 before), so about half of all respawns take one back at once instead of building a new body: on Flavius Rule with 64 bots, body builds fell from 24 to 13 a minute for about 13 MB more memory.
- **Combat accessibility.** Options → Accessibility (and the pause menu's Settings) has three new settings. **Aim**: Hold, as before, or Toggle: press the aim button once to aim down the sights or scope and again to stop (changing weapons, getting in a vehicle or dying lets go; it works with every scope and the Battle Rifle's optic). **Camera shake**: Full, Reduced or Off, for the view's own shaking: the jolt of a heavy shot, the kick when you are hit, blasts and crashes near you (your weapon's recoil still climbs, as it is where your rounds go; Reduce flashing keeps its calmer kick on top). **Controller vibration** and its strength: a controller rumbles when you fire, take a hit or a blast goes off near you, where the browser can (Chrome and Edge; hidden where it can't).
- **Arms are their own hit zone.** A round that clips an arm without reaching the chest does 0.9× (the chest 1×, legs 0.8-0.9×, the head more), so rifles, SMGs, the Spin Gun and the Marksman Rifle take one round more on the arms (the Machine Pistol two); the pistols, revolvers and the Precision Rifle are unchanged. A round through a forearm into the chest still counts as the chest. Ranges are unchanged.
- **A shield hit marker.** Hitting someone still under spawn protection shows a gold ring and a thin ping instead of the usual marker: the shield took it, no damage.
- **A team's Dropship keeps its colours.** On a team-owned Dropship (Shingle Point's, and any given a team in MapMaker) the team colour was laid over the whole model at full strength, so its olive and white came out as a near-black and blue box. It now takes the team colour, or a paint skin, at half strength: still olive and white, with the team's colour over it. Its open deck and benches are the model's own.
- **Riders sit properly in their seats.** A rider looking along the vehicle or back over its shoulder was drawn with its legs swung off the seat, into the backrest, so in the Dropship (and any vehicle with seats) some riders looked as if they were standing. A seated rider now turns only as far as a waist turns, so its legs stay on the seat. The drop route's dropship spreads its twelve riders evenly along the benches (the two at each end sat half off them).
- **The Wall Shelf is a wall shelf.** The Wall Shelf on 14 maps (Flatpack Depot, Riot Junction, Maple Court and others) was a standing shelf unit shrunk to 40 cm, a tiny bookcase stuck on the wall. It is now a plank on two brackets with books, jars or a plant, in the same place. The shelf unit is back at its real size as the Open Shelf Unit.
- **Shelves and furniture keep their look as you walk up.** Shop shelves no longer turn their goods into flat coloured blocks a few metres away, and nothing flickers between its near and far look at that distance: props keep their full look until they are small on screen (at least 20 m), and switch only once past the line.
- **Flame, goo, bubble, plasma and oil streams leave the gun.** They came out of where your eyes were a tenth of a second earlier and trailed behind the gun while you moved; now they leave the muzzle, yours and other players', and ease into their real path.
- **Tunnels: brick sewers and mines (Tileset 04, third part).** Every tunnel piece now also comes as a **Brick Sewer** (old brick under a round arch, a water channel between walkways with grates, a lantern) and a **Mine** (rough rock held by timber sets, lagging, a narrow-gauge track, a lantern): pick it with Family in the Tunnel box, for one piece or the whole run. A new **Outfall** is a portal barred with iron (water, light and shots pass, people don't). Set pieces take a Family too (the Lit Tunnel Run, Shaft and Riser), a **Lit Tunnel Chamber** has a real light in each corner, and **Close open ends** puts a Dead End on every end that leads nowhere. The shaft's hatch lid now has a handle, hinges and a hazard edge.
- **Bots no longer all react as one when you go down.** When the one player a crowd of bots was shooting at died, every one of them dropped them on the same tick and paused, crouched and faced where they fell. Now each takes it in after a beat of its own (a fifth of a second to just over one, quicker for harder bots), forgets the dead player's spot, and goes its own way: after another enemy it knows of, on with its goal, searching on past where you fell, back to a teammate, or holding and watching a direction of its own.
- **Big matches use far less memory, with less garbage collection.** On Flavius Rule with 64 bots the page held about 1.1 GB after the garbage collector ran; it now holds about 650 MB, and the collector spends a fraction of the time it did. Three copies of data nothing reads were dropped or halved: Babylon's per-vertex picking points on every character's meshes, the shadow stand-ins' triangles once they are on the graphics card, and the merged level's vertex data, now kept as 32-bit floats. Each respawn also no longer builds a fresh shape for the status aura, and snapshots are filed with less garbage. In a crowd, characters beyond the nearest eight animate a little less often (never anyone within about 8 m, each still smoothed): 13-24 % fewer animation updates in an arena. Nothing looks different up close.
- **The Troop Buggy is a real physics body.** Its body is now simulated by the physics engine, with its own springs and tyres pushing it (they keep their grip, slides, drift and climbing as before): it no longer stutters or catches on invisible edges, rocks and walls stop it or throw it as they really would, and a jump lands the way you took it (no hidden levelling in the air: W/S and A/D still steer it in flight). Hard landings sink into a progressive bump rubber and then the body itself instead of hitting a hard stop. Your own buggy is still predicted on your machine and stays within a few millimetres of the host at 150 ms. `?drive=own` drives it the previous way, for comparison.
- **St. Jasper's: the main gate, a Cadet Post, visitor parking and a volleyball court.** The stone gateway with its black arch now stands where the campus plan has it, over St. Jasper's Road at the map's east edge, with a small stone guard post (the Cadet Post) just inside it; Church Street's east end is open road. Beside the visitor drive a strip of painted parking bays with three parked cars leads to the gym, and west of Harlan Pryce / Ravelstone Hall there is a sand volleyball court with its net. MapMaker gains the pieces: **Guard Post**, **Volleyball Net** (bots see and shoot through it) and **Sand Court** in the Props palette.
- **Punchier hits.** A hit shoves harder: most from shotguns, the Precision and Marksman rifles, the Heavy Revolver and Hand Cannon, and the Battle Rifle (a shotgun blast moves someone about half a metre, was a third); a little more from rifles; SMGs and pistols stay light. Someone in the air takes half as much again and carries it until they land. The flinch you see on the one you hit is bigger, heavy hits play the hit animation, and when you are hit your view kicks a little, up and away from the round (smaller and eased in with Reduce flashing). No stun-lock: a hit still slows you at most half, for at most 0.6 s, then you are free for half a second.
- **Damage by impact speed, and clearer ranges.** Under Standard and Advanced ballistics a bullet hits by how fast it is still going: each gun keeps the kill distances it had at Standard, Advanced rounds fade sooner, Arcade is unchanged. Close-range guns now reach less far and fade lower: the Pistol 110 m (40 % far out), the SMG 100 m (35 %), the Pulse Pistol 90 m (30 %), the Hand Cannon and the Heavy Revolver 110 m (40 %; the revolver's head shot now kills to about 45 m instead of at any range), the Machine Pistol 60 m (35 %); rifles, the Spin Gun, the Battle Rifle and the snipers stay long. Bots fight the close guns closer.
- **MapMaker: a live minimap.** The right dock's top panel now has two tabs, **Minimap** and **Outliner**, and the compact dock (Shift+\\) is the minimap. It shows the level you are editing from above: the ground, floors, walls, blocks and props, tile outlines, spawns, flags, objectives and pickups, where your camera is and what it sees, and what you have selected (dashed when it is on another level). Click something on it to select and frame it, as in the Outliner (Shift adds, Alt picks one part); click open ground to fly the camera there. The wheel or + / − zoom, a drag pans once zoomed, ⌂ fits the level. It follows the level strip and View → Map layers, and redraws a moment after you stop editing, so edits on big maps are no slower. The tab you chose and the zoom are kept in this browser, not in the map.
- **The Battle Rifle: Single or a 3-round Burst, a sharper model and a real 3.5x scope.** Press U to switch its fire mode (a click, and the HUD shows Single or Burst under the weapon's name); the burst fires three rounds in a sixth of a second for close quarters, Single owns range, and bots pick between them. The rifle in your own hands is now a far finer copy of the same model (60,000 triangles instead of 14,000, sharper maps, real metal and roughness). Aiming brings its own scope to your eye: you look through the eyepiece at a 3.5x view with a reticle, with the scope's sway and Shift to hold your breath.
- **MapMaker: tall wall styles no longer go through the floors above.** The Grand arch, Gate arch, High wall and Towering wall reach more than one storey, so one on an inside wall with rooms over it went straight through the next level's floor (and out of the roof). MapMaker now refuses one there, and the card under the pointer says so before you click ("would rise through Level 3's floor here: use it under an open storey, or a one-storey style"); an outside wall may still rise past the storey above or a roof, as a high perimeter wall or a parapet does. A map that already has one gets a warning in its validation list. And the thick-walled arches (Grand arch, Gate arch, Embrasure) now dress their own inside face: their voussoirs and frames were buried inside the 0.8-1.2 m wall, so the curve showed as a staircase of blocks.
- **MapMaker: the Arid brush says where it paints.** Picking a preset also picks the grounds it suits (Arid: sand, dirt, gravel and stone), so on a grass map a stroke used to paint nothing and say nothing. The brush panel now says "Paints only on sand, dirt, gravel or stone" with a "Paint on any ground" button, the pointer says so over grass before you click, and a stroke that paints nothing says why. Its acacias, laurels and grass come out in their dry colours.
- **MapMaker: the Paint list fits its panel again.** Structure paint's materials (and Ground paint's) laid out four columns that a long name such as "Prototype Orange" pushed past the Assets panel's edge, so the last column (Grey Stone, Crate, Floor grate, Hex tiles, Light panels…) was cut off with no way to reach it. The lists now take as many columns as the panel fits, a long name ends in "…" (the card under the pointer gives it whole), and every tab of the panel was checked at 1100, 1440 and 2000 px.
- **Long matches no longer pile up characters' materials.** Every character that left play (past the bodies kept for reuse: deaths, new rounds, look changes) left its own copies of its materials and texture objects behind for the rest of the match: on Flavius Rule with 65 players, about 3 materials and 3.4 textures a second (318 → 1,083 textures in 200 s). The pictures on the graphics card were shared, so video memory stayed flat, but each copy cost script memory and the engine's per-frame lists. A body now frees exactly the copies it made, and nothing shared.
- **Beams stay on the gun.** The freeze ray's beam, lasers, the Pulse Pistol, the railgun's rail and the Arc Caster's lightning now leave the muzzle and stay on it every frame while you strafe, turn or jump, in first person and third person, and on other players' guns; their far end stays on what they hit. Before, a beam stayed where the gun had been when it fired, so it glided half a metre to a metre behind while you moved.
- **MapMaker: a Ground theme, and every ground paints as itself.** Map settings now have a **Ground theme** under the Structure theme (and a chip beside it in the top bar): the base ground every terrain cell you haven't painted shows, from ten themes (Meadow, Woodland, Rocky, Desert, Quarry, Snowfield, Moorland, Urban, Volcanic, Coastal). Changing it asks first, with how many square metres follow it and how many you painted (they stay), and offers Keep current look; changing the Structure theme offers its matching Ground theme as a tick box. Ground paint offers all 21 grounds (Packed Snow, Lake Ice, Shingle, Asphalt, Lava…) and draws each as itself, with no look-alike swapped in, plus a Base chip (or Shift+drag) that puts cells back to following the theme. A new terrain starts as its Ground theme's base. Maps saved before load as they were, cell for cell (map format v45; a test checks every shipped map looks exactly the same), and their export versions are kept.
- **MapMaker: the Paint list fits its panel again.** Structure paint's materials (and Ground paint's) laid out four columns that a long name such as "Prototype Orange" pushed past the Assets panel's edge, so the last column (Grey Stone, Crate, Floor grate, Hex tiles, Light panels…) was cut off with no way to reach it. The lists now take as many columns as the panel fits, a long name ends in "…" (the card under the pointer gives it whole), and every tab of the panel was checked at 1100, 1440 and 2000 px.
- **MapMaker: typed positions move things as a drag does, and the panels stay in step.** Typing X, Height or Z in the inspector now gives exactly what a drag or the arrow keys give: the position is rounded to the millimetre and a prop resting on a slope settles onto the ground where it lands (before, it kept its old height, half buried or floating). On a moving build selected whole, X, Z, Facing and the quick facings move or turn the mover with its blocks and props (before, only the mover moved and the lift stayed behind). Esc in a number field puts the value back, and an empty field no longer sets 0. Clicking a moving build's part in the outliner selects the whole build, as in the view (Alt-click: the part alone), and selecting something in the view scrolls the outliner to its row.
- **MapMaker's palette follows your map's theme.** The asset browser opens on "This map's themes": the tiles, props, set pieces and gameplay pieces of the Style Packs made for the map's theme come first in each group, marked with a small dot, and everything else follows; "All pieces" is one click away. Structure paint lists the theme's own materials, its packs' materials and what you painted lately, with every material under All; Ground paint lists the grounds your map already uses first. The top bar's theme picker is now a Structure theme chip that opens Map settings, so the theme changes in one place, with its warning.
- **St. Jasper's: the entrance and the grounds.** The skybridge between DeVarne and Aldergrove is gone; in its place the drive splits round a kerbed flower bed with a tall fieldstone cairn (an arched niche near its top), fieldstone gate piers with caged globe lamps and low fieldstone walls stand at the drive's mouth, and King of the Hill's Church Street hill is now round the cairn. Harlan Pryce / Ravelstone's north walk now curves round the hall's forward block instead of running into it, with a flagstone path to the arched entrance. A red brick walk crosses the lawn from the court to the library past stone benches and black lamp posts with banners; the chapel lawn has a dark marker stone, one of the flagpole's cannons and shrubs along the chapel's foot. New in MapMaker: the cairn, the island bed, gate piers (plain or with a lamp), low fieldstone walls (4 m and 2 m, fieldstone or limestone), the banner lamp post, the marker stone, a stone bench, and a Brick walk path style.
- **Dorm rooms cost fewer pieces.** Each room's two desks and their chairs are now one piece, and its two closet fronts another (they look and collide as before), so a room is 5 pieces instead of 9 and big halls fit in a map's budget: St. Jasper's went from 4,068 of its 4,096 things to 3,748 before the grounds were added. The dorm pieces' new Room furniture option keeps the separate pieces for anyone who wants them.
- **The Hollow Pilgrim holds its guns properly.** Its support hand now reaches a rifle's handguard and a shotgun's slide instead of hanging back under the receiver, both hands meet round a pistol, and the shooting hand's fingers no longer tear into shards when they close. Its shoulders had been set out at the robe's wide shoulder seam, leaving its arms too short to reach.
- **MapMaker's palette follows your map's theme.** The asset browser opens on "This map's themes": the tiles, props, set pieces and gameplay pieces of the Style Packs made for the map's theme come first in each group, marked with a small dot, and everything else follows; "All pieces" is one click away. Structure paint lists the theme's own materials, its packs' materials and what you painted lately, with every material under All; Ground paint lists the grounds your map already uses first. The top bar's theme picker is now a Structure theme chip that opens Map settings, so the theme changes in one place, with its warning.
- **St. Jasper's: Harlan Pryce / Ravelstone Hall rebuilt, and slimmer dorm room doors.** The long dormitory along the parade ground's south is now a real three-floor hall in the same rubble stone as Aldergrove, with red sandstone trim: stairs at both ends, dorm rooms down a hall on every floor (about half of one side's rooms shut on some bays), and in the middle a block standing forward with a round-arched entrance, a stair to every floor and open landings. Round turrets stand either side of the entrance (battlements) and at the back corner (a red shingle cone). Every dorm room door, in Aldergrove Hall too, is now a 1.2 m oak door in a doorway brought in by the wall either side, instead of a 2 m door filling the whole opening; bots walk through them. In MapMaker the dorm set pieces have a Room doors choice (Wide or Slim) in the inspector, the new Round Corner Turret a Top choice (battlements, slate cone or red cone), and Collegiate stone comes with red trim too.
- **The Troop Buggy, after the owner's first drive.** Bots now hear a vehicle being driven and come for it, and for its driver once out (before, a buggy behind them went unnoticed until you fired). It drives up stairs, carries its speed up steep slopes (the faster you hit one, the higher you get before it slides back), no longer gets stuck still with its wheels spinning, and is lighter: more air off jumps, livelier springs, quicker to tip in the air.
- **MapMaker's issues list catches up sooner after an edit.** Its navigation check no longer builds the bots' navigation twice (once for the check, once more to fly the jump pads): on Iron Maw a check takes about 4 s instead of 7, and a map without jump pads skips the flights. Pressing Test stops a check still running, so it no longer competes with the Test's own start; it runs again when you are back in MapMaker. Edits also make fewer page elements (the outliner, the level strip and the hover card change only what changed).
- **The next match on the same map starts sooner.** The bots' navigation built for a map is kept: a server keeps it while it runs, and when you host in the browser it is kept in the browser's storage too, so playing or hosting the same map again (even after a reload) skips building it (Iron Maw: seconds less before the match). Any change to the map, or a new version of the game, builds it again.
- **Character Select's new categories.** The roster is now sorted the way the owner laid it out on the Roster Board: Soldiers, Everyday Folk, Outer Space, Agents & Spies, Legends, Creatures, Animalia, Machines and Horrors (Knights & Legends became Legends, Creatures & Machines split into Creatures and Machines, Animals is Animalia, Undead & Horror is Horrors). About fifty characters moved, among them the astronauts and aliens into Outer Space, the robots into Machines, the knights and kings into Everyday Folk or Legends as the board asked, and Santa, Kenji, Zhao, the Stealth Operative and the Dummy into Agents & Spies. Uncle Bao and the Rusty Mech are off the roster: a saved choice of either plays the Old Timer or T-TreeFitty. The section strip's chips are a little tighter so all ten fit.
- **Long MapMaker sessions no longer wear the tab down.** Every Test left the ended match in memory under MapMaker (about 200 MB on Iron Maw with 15 bots), and the textures of models still loading when a Test or match ended stayed on the graphics card for the rest of the tab's life (about 36 MB a short Test on Iron Maw, more with every map, character and gun seen). Both are freed now: ten Tests in a row and ten matches in a row leave the page where it was. This is the likeliest cause of the slow, then crashed ("Aw, Snap!") tab after a long MapMaker session.
- **A reload takes you back to MapMaker.** Reloading the tab (or Chrome's Reload after "Aw, Snap!") while in MapMaker or one of its Tests now opens MapMaker on the map you were making, its unsaved changes included, instead of the main menu. A new tab or the menu still start fresh.
- **Memory in the performance overlay, and a note when the tab slows.** The overlay (F3) and match recordings now show the page's memory each second (script memory, what the engine holds, textures on the graphics card, the page's elements) and the time each frame loses outside the game's own work; recordings note the moments a MapMaker Test starts and ends. When that lost time stays high for 30 s in a tab that ran smoothly earlier, the match says once, quietly, that the tab is slowing and a reload helps. MapMaker shows the memory figure in its status bar with `?memory=1`.
- **MapMaker's Test starts sooner and smoother.** When the map hasn't changed since MapMaker last checked its navigation, Test reuses the bots' navigation it already built instead of building it again (seconds on a big map: on the owner's Iron Maw Remix about 4 s of the 10 s start), and the match plays exactly as it would have. The first moments of loading no longer freeze while every effect warms up (it now happens a few at a time), and the screen's hurt edge no longer waits for the graphics card at the start.
- **MapMaker asks before a theme change, and the paint cursor shows where a look comes from.** Changing the Structure theme (Map settings, the top bar or the palette's "Use theme") now opens a warning with real counts: the surfaces that follow the theme and will change, the set pieces that will change, the surfaces you painted and the set pieces with a look of their own that stay, and whether the sky follows. Choose Change, Keep current look (the theme changes for new pieces and the palette, and everything built keeps today's look as your paint) or Cancel; each is one undo step. Structure paint's card by the cursor names the surface and shows its layers, Structure theme → set piece look → your paint, with the one you see ticked and what a click will do; Ground paint names the ground under it and whether it is the map's main ground or painted.
- **A map rebuilt in the game wins over an older published copy.** When one of our maps has changed in the game since the version it records as published, or the published copy is an older revision of it, the map list, matches, MapMaker and Host Services use the game's version until the owner publishes again, and the nightly sync no longer writes the older published copy back over it (it skips it and says why). Publish in MapMaker now stamps the map's release (the next revision), so the published file and the game agree on which version is newer; its dialog, and opening the official map, say when the game's version is newer than the last publish.
- **The Troop Buggy drives like a real buggy.** It is now a body on its springs: it pitches over crests, leans and can roll over off a kerb or a bad landing, lands jumps on its springs with its momentum, and its tyres have a limit, so it slides back down slopes too steep to grip (about 46°), drifts in hard turns at speed, and the handbrake swings the tail. In the air the nose follows the arc; W, S, A and D tip it from how you took off. On its side or roof, press Space to flip it back (the prompt says so); an empty one rights itself. Your own buggy answers your keys at once online too: it is predicted on your machine and corrected smoothly. Other vehicles drive as before.
- **Flavius Rule is an octagon.** The sand's corners are cut off: the arena is now a near-regular octagon, with angled stands on the four diagonals as tall and deep as the straight ones, galleries running round every corner, and the gates moved to the middle of the diagonals. Each gate keeps its portcullis, winch and chain; short stairs up the podium either side of it stay open when it drops, and stair wells off its passage lead down into the hypogeum. A gatehouse tower stands over each gate's outer end, with arrow slits and a string course, stairs to every tier and a lookout 32 m up. The corner courts and their stair towers are gone; each team spawns along its two gate passages and in the courts outside them. Same 4 m squares, 12 v 12, modes and village; the map's description no longer mentions the lift cages, beast lift, aqueduct or portal it lost earlier.
- **Flavius Rule: stairs up into the middle gallery.** Each corner now has a stair either side of its diagonal from the ground gallery (through an arch in its back wall) up into the middle gallery ring behind the seats, which had no way in; a parapet guards the stair's opening in the gallery floor. Bots use them.
- **MapMaker: two painters, and every part of a set piece paintable.** Structure paint (B) paints rooms, blocks, bars, thin walls and set pieces, and never the ground: over bare ground it does nothing and says to use Ground paint (Shift+B), the Terrain tool's ground brush, which paints only the ground and passes under buildings. No more silent swaps (Marble Checker no longer turns into Gravel). Ground materials go on floors and roofs, never on walls. On a set piece a click paints that material across the piece (all its stone, say), or "This surface only" paints one part, the bars included, without Explode; it stays through a theme change. **Bars and barred gates are iron** (a Cage Block's bars no longer turn brick with the theme, in any look): their own Metal surface, paintable. Bars on Cinder Foundry, Hollowmere Manor, Iron Tide, Ironhold Prison, Norman Shores, Obsidian Orb, Pump Tower and Flavius Rule are iron now, and the Loading Dock's metal on Blackout, Crossroads and Iron Maw; railings and fences look as before. Map format v41.
- **Breakable props are cheaper to draw while they stand.** Props that can break (every solid prop on a map where everything breaks, such as Breakyard, crates and furniture the catalogue makes breakable, and logs given health) now draw in the same batches as the other props until they break; a broken one leaves its batch at once and comes back at the next round. Their shadows go with them when they break. MapMaker's budget bar now counts breakable props under Destructibles as the map check does.
- **Hold E to resupply, hold to heal, and a clear low-health warning.** Restocking at a Supply Buggy's back or an Ammo Box now takes holding E for 1.5 s (a ring round the crosshair fills, "Resupplying"), and the Medkit heals on a held trigger over 2.5 s (50 health, on the teammate you aim at or yourself); letting go, walking off, firing, switching weapons or taking a hit stops it, and the HUD says why. Bots stand and wait it out. Below 35 % health the screen's edges darken, the world greys, a slow heartbeat plays, the health bar pulses gently and a marker points to the nearest health pack, all growing as health falls; nothing in it flashes (Reduce flashing eases it in more slowly).
- **Less work per frame for the graphics driver.** The game no longer sends the graphics card settings it already has: the sun's shadow settings on every draw, the same position for every batch of trees and props, and the scene's extra targets switched off and on around each draw. On St. Jasper's (High) the main view sends about 45 % fewer commands a frame (some 4,000 to 2,200 at a spawn) and the shadows about a fifth fewer, looking the same. Also less garbage each frame: map pieces that never animate are no longer walked every frame, and a character's chest is measured once per look instead of once per new body.
- **St. Jasper's: Aldergrove Hall in rubble stone.** The hall's outside walls and its corner tower are now irregular rubble stone (Roman Rubblework toned to a grey buff, under the pale dressed-stone plinth, string courses and window hoods) instead of the grey block pattern. The stones run on unbroken round the corners and buttresses, and the walls in shade still read as stone. Only Aldergrove Hall (the one hall built from the new pieces) changes; the other halls follow as they are rebuilt.
- **MapMaker: an exploded Arena Corner mirrors.** Mirror… (Shift+M) and M's flip now take an Arena Corner exploded to its storey tiles, placing each storey turned, so the result is exactly the set piece mirrored: the same stands, trim, lights and (on the gate) portcullis, in one undo step. Before, it refused the corner's tiles.
- **MapMaker: "Sky Cruiser" finds the Gunship.** The vehicle palette's search now reads each vehicle's description too, and the Gunship's says it is the Sky Cruiser (its model since 2026-11-12).
- **MapMaker: the Arena Corner's gate and gatehouse** (Flavius Rule's octagon, phase 3). A new set piece, Arena Corner (Gate): a Gladiator Gate on the corner's diagonal, its passage running from the sand out under the stand and through the facade, with a 45° portcullis in its mouth; a stair well either side of the passage down to the level below (for a hypogeum); a short stair up the podium wall either side of the gate, so the sand has ways out with the portcullis down; and a gatehouse tower over the gate's outer end, turned 45°, with switchback stairs to a landing every 4 m (the arcades at 8 and 16 m, the attic walk and its roof) and a lookout at 32 m. In the tile inspector, the corner's ground and attic storeys have a new Gate checkbox; the tower is its own tile under Vertical. The corner's ground storey no longer has hidden walls from the sand's Courtyard tiles poking up through its podium. No map uses it yet.
- **MapMaker's new layout.** Map settings open in the right-hand dock from the map's title or the new left rail's Map button, grouped as General, Gameplay, Presentation and Advanced, with the 3D view still live beside them. With nothing selected, Properties is one line ("Nothing selected · Map settings…"). The right dock has three states, expanded, compact and hidden, cycled with Shift+\ and kept in this browser; it starts compact under 900 px wide. Each tab has its own tool bar (Paint, Terrain and the plant brush are on Environment's), and its ⋯ menu lists every tool. Grid, Full grid, Overlaps, the plan view and the map layers are in a new View menu; Bot test is on the Test tab's bar; the problems pill is in a shorter status bar, which also says how much of the selection is on other levels. The top bar no longer cuts off the map name, Snap or the bots' skill at 1440 px.
- **Fewer hitches when bodies go.** In a crowded match past its body limit, and when a new round clears every body, the bodies are now put away over the next few frames instead of all in one (St. Jasper's: a new round's frame of 30-50 ms on a slow machine is now about 5 ms).
- **Map format v39.** Race mode's leftover track settings (laps, start grid, race vehicle, combat) are dropped from maps as they load and no longer written; a track keeps its curbs, NPC cars and pit lane.
- **Fewer shadows to draw indoors.** Furniture and other props under a roof, a ceiling or the floor above no longer go into the sun's shadow map on any map (the roof's own shadow already covers them): about a quarter to a third fewer shadow casters where buildings are full of furniture (Flatpack Depot, St. Jasper's dorms), with the same look inside and out.
- **St. Jasper's: Aldergrove Hall rebuilt.** The L-shaped dorm hall is now a real two-storey stone hall: a hall down the middle of each floor with dorm rooms both sides (oak doors between built-in closets, desks with hutches, bunks, sash windows with glass), a lounge with a fireplace and a washroom where the hall turns the corner, half-turn stairs at both ends, a round-arched door at the far end and a side entrance on the west face, and a square corner tower with firing slits and a ladder to a battlemented lookout. Half the rooms on two of its bays are shut. The railgun and its cells are still upstairs; the skybridge still joins it to DeVarne until the entrance is built. Made in MapMaker from five new set pieces (Dorm Corner Bay, Dorm Entry Bay, two Stair End Bay doors, Square Corner Tower).
- **Fixes from the flaky-test sweep.** A player kicked or refused by a dedicated host is told why even on a congested link (the host waits for them to leave, 5 s at most, before closing the link). A dedicated host started on a busy machine recognises signed-in players from the start (it asked for the hub's keys while it was still building the map, and waited 30 s to ask again). Damage numbers show at least once on a very slow page. A character who stood up while out of view no longer comes back into view crouched (Hyena Warrior).
- **Options and Match Setup on phones.** Options is one column on a phone: the sections are chips along the top, the panel takes the whole height, and every setting is one line, its name and control side by side, with what it does behind an (i). Match Setup's header, which stays put while the setup scrolls, names the mode too, and the steppers' − and + are 40 px squares.
- **Calmer terrazzo.** The speckled terrazzo floors (Flatpack Depot, the labs and offices) have finer, softer specks that no longer read as noise on a phone.
- **Sun Warrior holds his guns properly**: his fingers close round the grip and his hands sit on the grip and the handguard, in first and third person. The Hollow Pilgrim's shooting hand sits on the grip.
- **Status auras read in daylight.** A burning, poisoned or gooed character past the three nearest (which wear the full effect) now has a steady glowing outline in the status' colour instead of a see-through slab, and poisoned and gooed characters keep that outline under their bubbles, so they show in sunlight with Reduce flashing on.
- **No square of path ground past a path's end** (St. Jasper's, most visible on Low graphics).
- **Twelve new characters** (Meshy Community, CC0; the owner moved them from Experimental to the roster the same day): Velvet Vance, Warrior Sentinel, Armored Sentinel, Rosa Rivets, Spike Scavenger, Azure Sentinel (navy coat, amber lenses), Sun Warrior, Spud Marshal (olive armour, grey-green skin), Mister Lanky, Reef Wanderer, Bronzer (a living bronze statue) and The Hollow Pilgrim, who glides on its robe instead of walking. They sit in their own Character Select sections, and bots, random picks and Roulette can wear them.
- **MapMaker: the Arena Corner** (Flavius Rule's octagon, phase 2). A new set piece in the Arena stands family, and its four storey tiles under Vertical: a 45° corner of an arena's stands that meets the straight Arena Bays flush on both sides. The podium and three tiers of seats turn the corner with an aisle up each mitre and up the middle, a vomitorium on the upper tier, the galleries behind the seats at levels 0, 2 and 4 run right round, and the facade's arcades and attic follow. Its new arches collide plainly (piers and lintel). Mirrored, it is the same corner turned. No map uses it yet.
- **Big maps draw far less each frame, looking the same.** St. Jasper's on High went from about 1,500 draw calls a frame to about 550 (Norman Shores 2,200 to 1,060, Backwoods 1,690 to 850, Capitol Mall 970 to 530): the sun's shafts draw only what can hide the sun (they redrew most of the map every frame), far trees and furniture share batches over wider squares, each shadow cascade draws only the batches it reaches, and a door's parts and the paths are merged.
- **MapMaker's kit: pieces at any angle** (Flavius Rule's octagon, phase 1). Kit tiles can now turn any group of parts (stairs, vaults, columns, rails) to any angle, and build any wall style (wall, Round arch, Grand arch, window) along any line, with a plainer collision for the new arches (their piers and one lintel; they look the same). A door turned off the grid now blocks bots, the navmesh and spawns by its own slab, not the square round it. No map or piece changes yet: the octagon's corner pieces come next.
- **Twelve new characters under Experimental** (Meshy Community, CC0): Velvet Vance, Warrior Sentinel, Armored Sentinel, Rosa Rivets, Spike Scavenger, Azure Sentinel (navy coat, amber lenses), Sun Warrior, Spud Marshal (olive armour, grey-green skin), Mister Lanky, Reef Wanderer, Bronzer (a living bronze statue) and The Hollow Pilgrim, who glides on its robe instead of walking. Pick them in Character Select's Experimental section; bots, random picks and Roulette leave them alone until they join the roster.
- **No hitch when a match starts.** Characters now settle into their aim and come into view over a few frames instead of all in the same one: a big match on St. Jasper's had one frame of about 185 ms some 5 s in (157 ms of it fitting rifle stocks to every nearby character at once).
- **Effects fixes.** Pantry Raid's mouse holes are real ways through: the skirting board stops at each hole, so every body size and the bots get through, and the holes show a dark painted swirl (MapMaker: a portal's new Swirl option, Pack effect or Painted). Pickups' floor rings get a thin dark outline, so they read on sand, snow and white tile. On Low graphics, effects you can't see no longer take the places of the pads, portals and pickup glows in front of you. Guns waiting to be picked up are drawn bigger (1.4x), clear of walls.
- **The Heavy MG Turret sits at the hip.** It is drawn 2.1 times its model's size (2.4 before): its receiver's top is 1.35 m up, a quarter of a metre under your eye, so the ground shows from about 26 degrees under the crosshair where the gun hid everything within about 6; standing behind it, characters hold it at hip height, not at the belly. Its box is a little smaller (cover to 1.34 m) and the gunner stands 1.5 m behind the pintle.
- **MapMaker: vehicle pictures with their tires.** The palette pictures of the Troop, Gun and Supply Buggy, the Troop Truck and the Armored Rover now show their tires (they showed the bodies alone).
- **The Spillway: the long stair has cheeks.** Concrete slabs flush with the steps now run up either side of the long stair to the crest, so it reads 8 m wide; the 2 m ledges beside each flight, dead ends where bots got stuck, are gone (stuck recoveries about 80 a match before, about 50 after). Built in MapMaker.
- **Steampunk Warrior's hands** no longer fold into shards on a rifle's handguard: his fingers are skinned more smoothly and his support hand closes less.
- **MapMaker: selecting and editing a prop is quicker.** The inspector's two long lists (Model, and Replace all's With: about 1,500 and 1,900 entries) are filled when you open them, not on every selection and edit; selecting a prop on a big map costs less than half the page work it did. The route tool (drop routes, movers, ziplines) no longer rebuilds its markers on every step.
- **Twelve characters join the roster** (Meshy Community, CC0; they were under Experimental): Neon Guardian, Star Voyager, Neon Shadow Ninja, The Mechanic, The Prospector, Warrior of the Skies, Astronaut Explorer, The Racer, Botney Mullz, Cyber Lion, Lion in a Suit and Gorilla G. They now sit in their own Character Select sections, and bots, random picks and Roulette can wear them. Gorilla G holds a rifle with both hands on it.
- **The Vortex Grenade is now the Gravity Grenade.** Only the name changes: the grenade, its pickup (Gravity Grenades) and the maps that place it are as before.
- **More for Style Pack 14.** Two new tiles: a **fire escape** (a steel switchback stair on a building's face, stackable by storey; its landing meets the west part of the wall, so use an Arch there) and a **scaffold bay** (two plank decks on tube frames with a stair). A **bus stop sign** in four looks, now on the bus shelter. The **bandstand** is rebuilt as one: an octagonal plank stage with steps, posts, picket rails and a pitched roof. The set pieces' tab reads "Town pieces".
- **For map makers and agents:** `PERF_STILL=1` makes `tools/perf/client-perf.mjs` measure from fixed cameras with no bots, so two runs on an unchanged map agree (`docs/PERF_TOOLS.md`).
- **MapMaker is quicker on big maps** (from the owner's recording): dragging or hovering a point in the Paths tool no longer freezes (a step that took about 180 ms takes about 10); the Map properties panel no longer rebuilds on every edit (its plan and quality-gates line catch up half a second after you stop); selecting something redraws only the changed rows of the outliner; and finding what is under the pointer costs half as much.
- Ammo Boxes: map ammo boxes are solid crates you resupply at (10 uses), a throwable Ammo Box Kit sets one down, and a shot-up box cooks off.
- **Ammo boxes you can shoot.** Every Ammo Box on the maps is now a solid crate: press Use beside it to resupply (full reserves for every gun you carry, underbarrel rounds and grenades). Each holds ten resupplies, and you wait a few seconds between two. Shoot one or blow it up and it cooks off in a round of small blasts and pops that hurt anyone close, a bigger round the fuller it was. Emptied or destroyed, it comes back after a while. Tanks refill beside one.
- **The Ammo Box Kit.** A new pickup: carry it like Sandbags and throw it to set down an ammo box of your own (ten resupplies, two minutes, one at a time).
- **MapMaker: Fit ground, the owner's answers.** A lone platform (a slab with nothing built on it) now stands on the ground: Fit brings the ground up to its underside, while a foundation with walls or pieces on it keeps the ground flush with its top. Props standing on the ground a Fit moves are set back on it in the same step, so one undo takes back both.
- **A new parachute.** The canopy is a round dome of sixteen fabric panels with a scalloped edge and a vent, on lines that run to four risers behind your neck (it was a flat red disc on lines from your feet). Eight colour schemes, one per player for the whole match: Sunset, Harbour, Field, Hazard, Lagoon, Regal, Plain and Kite. It sways slowly, more gently with Reduce flashing on, and costs half the triangles of the old one. The glider is unchanged.
- **Urban set pieces** for Style Pack 14, built in MapMaker: a porch, a bus shelter, a parking deck bay and its ramp (vehicles drive up it), a bare concrete frame of one and two storeys, a bandstand, and a shop unit with the shopfront, awning and painted door. They are under the Urban tab of the set pieces. No map uses them yet.
- **The arched window is neater:** thin pale stones round the arch, a small keystone and a slim sill, where it had dark, chunky blocks. Its opening, glass and collision are unchanged.
- Vehicles: the Supply Buggy (resupply at its tailgate, bots use it too), the six-seat Troop Buggy, the three-seat Gun Buggy, and a seven-place Armored Rover with its rear gunner at the gun; the old Buggy becomes the Troop Buggy on every map.
- **Troop Buggy and Supply Buggy.** The Buggy is now two vehicles. The **Troop Buggy** (the Tactical Off-Road Beast, the long sand-coloured one with a roof gun) seats six: a driver, a front passenger, two seated behind and two standing in the back row, their shoulders out of the roof. Every Buggy on the official maps is a Troop Buggy now. The **Supply Buggy** (the dark sci-fi buggy) seats two, and players on foot at its tailgate press Use to resupply (full reserves for every gun you carry, underbarrel rounds, grenades topped up). It holds ten resupplies, each player waits a few seconds between two, and it comes back full when it respawns.
- **The Gun Jeep is the Gun Buggy** and seats three: the driver and a passenger in the cab and a gunner standing at the roof gun.
- **The Armored Rover seats seven:** the driver and a passenger in front, two on the bench behind them, one rider hanging on each side, and the rear gunner on the roof. The front gun is gone.
- **Paths join roads cleanly.** Where a footpath, trail or boardwalk meets a road, the road's surface is drawn on top, so the path ends under it instead of lying over the lane markings; streets also go over the wider concrete and gravel ways that cross them. In the game and in MapMaker.
- **The Spillway: walk off the crest's east end.** The ground beside the dam's east end was up to 8 m below the crest; it is raised to meet it now (in MapMaker), so the east abutment is walked onto from the dam like the west end.
- **The Spillway: the crest's edges close up and the hillside stair gets legs.** The south parapet now returns to the two tower bridges and the long stair's head, with a rail on each side of the three short slabs over the slot between tower and dam; the north parapet runs on into the west hillside; and the open stair up to the east bench stands on eight concrete legs. Built in MapMaker from solid blocks.
- **Style Pack 14: Urban & Civilian.** A pack for streets, shops, houses, car parks, yards and squares, made mostly of pieces the game already had (44 tiles, 85 props, 24 materials, 7 facades listed by reference), with an `urban` look for 16 set pieces. New with it: two wall styles for any room, a **shopfront** (a low riser and one wide pane) and an **arched window**, both of which take glass; four materials (parking bay markings, tactile paving, graffiti on brick, damaged plaster); painted doors (red, blue, white, a glazed shop door) and a striped shop awning; and street pieces: bollards, a bike rack you can shoot through, a mailbox, a newspaper box, cable spools and chain-link fences (panel, gate, a site panel on feet). No map uses the pack yet.
- **Map format 38** (the two wall styles). Older maps load unchanged; a map that uses a new style needs this build or later.
- Retired plant props no longer appear in five style packs' lists.
- MapMaker: editing big maps is two to three times quicker (moving, undoing, selecting); select an existing path or road to edit it; fit the ground to a build.
- **MapMaker: fit the ground to a build.** Select a building, a set piece, blocks or props and press **Fit ground to this** (the inspector's Ground section, or right-click): the ground rises or drops to meet its base and eases back into the ground about, so foundations no longer hang over a slope. **Settle onto the ground** does the reverse and moves the build onto the ground instead. A path has both in the Paths pane. One undo step each.
- **MapMaker: click a road to edit it.** With the Select tool, a road, trail, track or route lights up under the pointer and a click opens it in Paths, its points ready to drag, add and remove. The Paths pane sets its length by number and adds points at either end.
- **MapMaker is quicker on big maps.** Moving, placing or undoing a piece on a map of thousands of blocks no longer rebuilds the whole level: on St. Jasper's an edit takes between a third and a half of the time on the page it did, and the map's checks run in the background.
- Tunnels: stairs, slopes, shafts with ladders, risers and chambers for every tunnel family; in MapMaker, click the ground over a buried piece to select it.
- **MapMaker and `validate-map` fly every jump pad.** A player's body is flown off each pad; a pad that lands more than 2.5 m from where it says it will (a roof or beam over the arc, a slide off the landing) shows as a warning in MapMaker's Problems list and in `validate-map`.
- **For map makers and agents:** `pnpm bot-report <map> --base=origin/main` compares a map's pace (kills a minute, time to the first fight) before and after a change and warns on a big drop. Check branches now report every failing unit and e2e shard in one run, and a change to characters alone runs the character flows, not the whole suite.
- **Tunnels under hills (Tileset 04, first part).** A tunnel can now run under the ground with the hill left on top: MapMaker cuts the ground only where it crosses the passage, opens it at the mouths and brings the earth to the walls by itself, so nothing is carved by hand and a tunnel that moves takes its mouth with it. The vaulted tunnels get an **Under ground** option and a **Tunnel Portal**. A new **Tunnels** group has the concrete tunnel kit: straight, curve, T-junction, four-way, dead end and portal, all the same 3.6 m passage. In the tile inspector's **Tunnel** box, **Family** changes a piece or its whole connected run to another material family (concrete, and a brick preview until the sewer family is built), and **Add a portal at the open end** puts a mouth on any end that leads nowhere. A run placed a level down under flat ground leaves the surface flat and each portal digs its own ramp down to it; on ground level it is an earth mound. Buried passages show as dashes on the minimap, the map plan and in MapMaker. The **Lit Tunnel Run** set piece is three modules with real lights. The validator warns of a buried end with no portal and of water reaching into a tunnel. Map format v37 (a placed tile's `family`); older maps load unchanged.
- **Tunnels that climb, drop and open out (Tileset 04, second part).** Six more pieces in the Tunnels group, in every family: **Stairs** and **Slope** take a buried passage up one level with the earth kept over them; **Surface Stairs** are the way down from flat ground into a tunnel a level under it; **Shaft** is a hatch to the surface and **Riser** a well between two tunnel levels (the **Tunnel Shaft** and **Tunnel Riser** set pieces come with their ladders, which bots climb); **Chamber** is a 14 m room on four columns with a passage on each side. In MapMaker, a click on the ground over a buried tunnel now selects it, and a selected buried set piece offers **Add a portal** on its open ends. The tunnel's pipe is thicker and eight-sided, so it reads as a pipe.
- **The Spillway: parapets on the crest and legs under the long stair.** A 1 m concrete parapet runs along both edges of the dam's crest, open where the two tower bridges and the long stair come up, and the long stair stands on pairs of concrete legs. Built in MapMaker from solid blocks.
- **The Spillway seats 64.** Eight more spawns a side, placed in MapMaker: Embers between their two rows on the dam's crest, Tide beside theirs in the valley.
- **The dome kit's parts read in the palette.** The cap, panels, broken panels and drum quarters fill their palette pictures now (they were small slivers framed by the whole dome's size).
- **Status auras.** A burning character is wrapped in twisting flame streaks, a poisoned one in green haze and bubbles, a slowed one in pink goo wisps and a chilled one in pale ice crystals (the Binbun Status FX pack), on the nearest three characters within 40 m; others keep the plain coloured shell. Nothing changes in damage or timing, and you see no aura on yourself. With Reduce flashing on the auras move at half speed, dimmer, and the plain shell no longer pulses.
- **Portals swirl and jump pads rise.** A portal's frame holds a moving swirl in its pair's colour (the Binbun Portal pack), and a jump pad stands in a column of rising light (Magic Area pack) with its plate, ring and chevrons still showing. Portals and pads are drawn ahead of loot glows when effects run short. With Reduce flashing on both are held still, dimmer and eased in.
- **Zombies are your zombies.** Every zombie in Zombies mode (and in co-op squads) now wears one of the roster's six zombie characters: the Groaner, Lurcher, Rotter, Shambler and the two Zombie Soldiers. Two in three used to wear a stock zombie body that had no ragdoll, so it tipped over flat like a box when it died; now every zombie falls as a ragdoll, thrown by the shot or blast that killed it, the same as a player.
- **Guns show on their pickups again.** Fifteen of the older gun models (the Auto Shotgun, Sawed-Off, SMG, LMG, Revolver, Hand Cannon, Marksman and Sniper rifles, Burst Rifle, Machine Pistol and more) drew nothing on a pickup or when dropped: only the glowing ring showed. They were stored in a form the pickup's drawing code dropped. Every gun now shows on its pickup and on the ground.
- **The Auto Shotgun has a proper model:** a textured steel-and-wood shotgun in place of the thin near-black shape.
- **Sandgate's doorways are clear.** A facade's plinth ran straight across its doorway, a low bar sticking out of the floor in the entrance. The plinth now stops at each side of a door, on all twelve facade styles.
- **Calmer Desert City plaster.** The plaster walls had hard, dark-rimmed patches of bare stone. It is now worn thin in a few small, soft places.
- **Sandfall Colosseum is now Flavius Rule,** after the owner's board game of the same theme and layout.
- **One switch for random bodies.** The Rules tab's "Random characters" row is gone: it did the same as the Roulette Bodies variant, which now only gives everyone a random character each life (turn on Character stats in Rules if the bodies' stats should count).
- **Pickups glow.** Weapons, health, armor and ammo sit in a soft ground glow from the Binbun Loot pack, coloured by kind (weapon gold, health green, armor blue, ammo pale), on the nearest pickups within 28 m. Steady and eased in; with Reduce flashing on it is dimmer, held still and has no sparkles.
- **Fix:** an effect asked for late in a slow frame no longer restarts each frame.
- **Sandgate's roofs wear the new domes.** Its seven small roof domes are kit domes now, placed in MapMaker: white plaster, and blue tile on the west hall. They are closed domes on solid drums with blind arches, solid as the old ones were.
- **Closed domes in the dome kit:** whole one-cell domes with 8 or 12 segments on a solid drum with blind arches, in the kit's six looks, for roofs where nobody should get inside.
- **Dormitory pieces, the first step of St. Jasper's rework.** New in MapMaker: tall sash windows with real glass (wall styles Sash window and Twin sash windows: a painted sash with a meeting rail and glazing bars, a stone sill), the Room doorway (2 m wide in an oak frame), and the Oak Door as a still prop that fits it: shut, ajar or standing open, with plank, half-glazed, diamond-panelled and dark leaves, iron strap hinges and a ring handle. A desk with a shelf hutch, a slim closet, a closet front to set in a wall and a navy-blanket bunk join the furniture. Under Set pieces, the Academy family builds a dormitory floor in bays: the Dorm Bay (a hall with two furnished rooms each side: closets built into the entry wall, two desks, a sink, a bunk), the same with two rooms shut, the Stair End Bay for two or three floors, and the Dorm Office Bay (a straight stair, an office behind a half-glazed door, bathrooms). Place bays end to end and the hall runs through them. St. Jasper's itself is not changed yet.
- **The Go-Kart and the Ice Cream Truck are retired** (owner, 2026-11-12). They are gone from MapMaker's palette. A map that placed a Go-Kart has a Hover Bike there (also one seat and no gun), and one that placed an Ice Cream Truck has a Buggy (also no mounted gun, its riders shooting their own weapons); a track whose NPC cars were karts laps Hover Bikes. Old, saved and community maps that still name the two load and play that way, with nothing about the file changed; MapMaker shows what each plays as and replaces them all with one button (Replace all, in the vehicle's inspector or the track's pane). Changed that way in MapMaker: Apex Ring (its twelve lapping karts are Hover Bikes, about half as fast again), Diamond Park, Flatpack Depot, Neon Galleria, Capitol Mall, Runway Nine, Cedar Lane and Sandsweep; the test map lost its two.
- **The Transport Plane is a giant Hauler.** The air-drop craft is the Hauler's model at 2.35 times its size: a 16 m armoured hover freighter with six engines, in place of the plain grey cargo plane. Its 24 riders are in the hold and jump out behind it as before; the route, the air drop and the parachutes are unchanged.
- **The Heavy MG Turret is full size.** It was knee high; it is now twice the size: 3 m long, its receiver chest high to the gunner standing behind it. Its box is a little larger (cover up to 1.3 m) and the gunner stands 35 cm further back.
- **You see the gun you are manning.** On the Heavy MG Turret and the Rocket Turret your own gun was hidden while you manned it; it is drawn now, in front of you, turning with your view.
- **Dormitory pieces, the first step of St. Jasper's rework.** New in MapMaker: tall sash windows with real glass (wall styles Sash window and Twin sash windows: a painted sash with a meeting rail and glazing bars, a stone sill), the Room doorway (2 m wide in an oak frame), and the Oak Door as a still prop that fits it: shut, ajar or standing open, with plank, half-glazed, diamond-panelled and dark leaves, iron strap hinges and a ring handle. A desk with a shelf hutch, a slim closet and a navy-blanket bunk join the furniture. Under Set pieces, the Academy family builds a dormitory floor in bays: the Dorm Bay (a hall with two furnished rooms each side), the same with two rooms shut, the Stair End Bay for two or three floors, and the Dorm Office Bay (a straight stair, an office behind a half-glazed door, bathrooms). Place bays end to end and the hall runs through them. St. Jasper's itself is not changed yet.
- **The Go-Kart and the Ice Cream Truck are retired** (owner, 2026-11-12). They are gone from MapMaker's palette, and their models from the game. A map that placed a Go-Kart has a Hover Bike there (also one seat and no gun), and one that placed an Ice Cream Truck has a Buggy (also no mounted gun, its riders shooting their own weapons); a track whose NPC cars were karts laps Hover Bikes. Old, saved and community maps that still name the two load and play that way, with nothing about the file changed; MapMaker shows what each plays as and replaces them all with one button (Replace all, in the vehicle's inspector or the track's pane). Changed that way in MapMaker: Apex Ring (its twelve lapping karts are Hover Bikes, about half as fast again), Diamond Park, Flatpack Depot, Neon Galleria, Capitol Mall, Runway Nine, Cedar Lane and Sandsweep; the test map lost its two.
- **The Transport Plane is the Drop Carrier, a giant Hauler.** The air-drop craft has a new name and a new shape: the Hauler's model at 2.35 times its size, a 16 m armoured hover freighter with six engines, in place of the plain grey cargo plane. MapMaker calls it Drop Carrier too (the Carrier Drop Route card, the Aircraft list, its checks). Its 24 riders are in the hold and jump out behind it as before; the route, the air drop and the parachutes are unchanged.
- **The Heavy MG Turret is full size.** It was knee high; it is now 2.4 times the size: 3.6 m long, its receiver chest high to the gunner standing behind it. Its box is larger (cover up to 1.5 m) and the gunner stands 55 cm further back.
- **You see the gun you are manning.** On the Heavy MG Turret and the Rocket Turret your own gun was hidden while you manned it; it is drawn now, in front of you, turning with your view (ducked behind it, it is left out so you can see).
- **Sandgate's roofs wear the new domes.** Its seven small roof domes are kit domes now, placed in MapMaker: white plaster, and blue tile on the west hall. They stand on arched drums you can step into from the roof.
- **The Desert City dome kit.** Domes you build from parts in MapMaker, from the owner's dome set sheet: a cap, dome panels for 4, 6, 8 and 12 segments (plain, with a window, broken), drum quarters with arched doorways, windows or solid wall, three ring trims, and 4-, 3- and 2-way arch transitions a drum stands on. Every part shares the dome's centre, so you drop them on one point and turn each by its step. Whole domes too: one-cell domes and 15 m hall domes with 8 or 12 segments, and three ruins. Six looks: stone, sandstone, white plaster, copper, blue tile and green tile. You can stand inside under a dome; doorways, windows and breaks are open.
- **Our own anvil and station pipes** (kit-prop generators, Phase 6 part 11): an anvil on a timber block, a coolant pipe and a pipe junction, four looks each, replace the last Kenney anvil and space-kit pipes in the palette and on ten maps (15 placements, swapped with MapMaker's Replace all). The anvil is metal to shots now (it was concrete).
- **Our own factory machines, hoppers, pipes, workbench and traffic cones** (kit-prop generators, Phase 6 part 10): heavy machines and machines with a guarded chamber, round and tall hoppers, pistons, scanner gates, levers, cogs, glass pipes, pipe risers, workbenches and two traffic cones, each in four or five looks, replace the Kenney pieces in MapMaker's palette and on 30 maps (200 placements, swapped with MapMaker's Replace all). Cover is where it was. Two changes: the hoppers and the pipe riser are closed to the rim (the old ones were pits you could drop into), and the workbench is wood and the lever thin metal to shots.
- **Wheels that turn properly on the Buggy, Gun Jeep, Troop Truck and Armored Rover.** All four now ride on the separate off-road tire, one at each hub, sized to the vehicle (the truck's six are the biggest): each spins about its own axle, the front pair steers, and each rides its spring. Before, their tires were pieces cut from the body that took bits of fender with them and wobbled off-centre, and the Armored Rover's never turned at all. The rover gained springs for this; its speed, turning and grip are as they were.
- **Style Pack 13: Industrial Factory, with its demo map Ironworks.** Seven tiles in MapMaker's Style Pack palette on a new soot-and-steel theme: a factory hall, a pipe rack, a catwalk crossing, a conveyor line, a loading bay, a silo and a control room. The loading dock, power core, reactor, server vault, catwalk bridges, skybridges and stair towers take the pack's look when it is chosen. Ironworks (Deathmatch and Team Deathmatch, experimental) is a walled factory lot built from them in MapMaker: the hall in the middle, the loading bay and the silo at the two ends, pipe racks and conveyors between.
- **Orbital Station grows a research wing.** Eight more tiles in the Orbital pack: a lab module, an airlock tube, a landing pad, a comms array, a greenhouse, a sky tube, a rover bay and a hab dome.
- **Our own market fittings, control consoles and pipe valves** (kit-prop generators, Phase 6 part 9): wire shopping carts, bakery and produce stands, checkouts with a till, chest freezers, bottle-return machines, factory control consoles and flanged pipe valves with a hand wheel, several looks each. They replace the Kenney toy pieces at the same size and with the same finer collision; 181 placements on 32 maps were swapped with MapMaker's Replace all. The stands and checkout now take rounds as wood, the freezer, bottle return and console as thin metal.
- **Zombies: a bigger horde, zombie skins only, and the dead stay.** Waves are larger and grow with the squad, bots included (a bot counts as half a person, it was a third), with up to 64 zombies up at once (it was 32). A Zombies match takes 16 players at the most for now. Every zombie wears a zombie body or one of the zombie characters' skins (a third of them used to be plain mannequins tinted green), and bodies stay where they fall for the whole match, up to 96 of them, whatever the Bodies setting.
- **Ten new characters** (Meshy Community, CC0), under Experimental in Character Select until they have been looked over in game: Octo Buddy, Sugar Skull, Inspector Bigotes, Steel Guardian, Shadow Enforcer, Steampunk Warrior, Sentinel in Green, Goblin Gunslinger, The Purple Comet and Elephant Warrior.
- **Rockfall Canyon, refreshed.** Its 81 Kenney rocks, logs, bushes and trees are now our generated ones: rounded and angular boulders, slabs to hop onto, tall outcrops, fallen logs, shrubs, pines, spruce, maple and oak. The layout is unchanged; the logs can no longer be shot apart.
- **Fallen logs break only if you say so.** A generated fallen log is solid cover. Give a placed log Health in its inspector and it can be shot apart (wood debris, back next round); "Everything breaks" on a map leaves logs alone. Breakyard has one of each.
- **The Spillway: the long stair.** A third way up the dam: six open flights in one line on its face, from the toe terrace to the crest, between the powerhouse and the east tower. Faster than the stair towers and exposed all the way.
- **More generated rocks, and a fallen log.** Beside the angular boulder, MapMaker's Nature palette now has a rounded boulder, a flat slab to hop onto, a tall outcrop (its notches stay open to shots) and a fallen log, each bare or mossy. The log is cover you can't break, for now.
- **Our own shipping crates, warning signs, conveyors and shop freezers** (kit-prop generators, Phase 6 part 8): big shipping crates with a saddle across the top, long crates, free-standing warning signs (striped panels, a wet-floor frame, a post marker), belt conveyors with rollers and guard rails, and banks of upright shop freezers stocked behind glass doors. They replace the Kenney toy pieces at the same size and collision; 195 placements on 25 maps were swapped with MapMaker's Replace all. The warning sign and the freezers now take rounds as thin metal (they stopped them like concrete); the conveyor still plays as concrete.
- **The Gunship is the Sky Cruiser** (Meshy Community, CC0): a red and white hover craft with a door open on each side. The pilot sits in the cab and each door gunner sits in their doorway, feet on the step board; handling, health and the guns are as before.
- **The Hauler is the Ironbound Voyager** (Meshy Community, CC0): an armoured hover freighter with six engines. The pilot sits in the nose, the rocket gunner stands on the deck and the four passengers sit along its edges; handling, health and the rockets are as before.
- **The Troop Truck is on Iron Maw and Sunstone Crag:** one for each team at its base.
- **The Tank's turret turns all the way round** for a gunner in the cannon seat, at its own pace (a half turn in about two and a half seconds); the cannon fires as the barrel reaches where you are looking, so a shell always goes where you aim. A driver alone still fires only ahead (about 34 degrees either side).
- **Duck down in standing places.** Riding where you stand (the Troop Truck's flatbed, the roof guns of the Gun Jeep and the Armored Rover, the Hauler and Dropship places, a turret), crouch ducks you down: a lower eye and a smaller target, as on foot. Not at the wheel, where crouch is "down". Bots riding there duck when rounds come in and come up to shoot.
- **A hit keeps your hands on your gun** in first person (they hung off it for half a second each time you were shot).
- **Our own pieces everywhere the Kenney ones were named.** Set pieces (the fort, the casemate, the loading dock, the plaza and six more), MapMaker's Dress room, the Style Packs and the scenery belt past a map's edge now use our own kit pieces directly. With a Style Pack picked, the palette shows the kit pieces (it hid them all). Rooms dress exactly as before; the set pieces' palette pictures show the new pieces.
- **Our own office chairs, beds and corner sofas** (kit-prop generators, Phase 6 part 6): swivel office chairs, round and six-sided pedestal tables, double beds, bunk beds with a ladder and corner sofas, five looks each. They replace the Kenney toy pieces at the same size and with the same finer collision (you still shoot between the bunks and under a table top); 223 placements on 30 maps were swapped with MapMaker's Replace all. Beds, bunk beds and the corner sofa now take rounds as wood (they stopped them like concrete).
- **The Spillway: one team in the valley, the other up on the dam.** Embers now start on the dam's crest and Tide in the valley below; Embers' flag stands on the west abutment and the crest's hill moved to the east bench.
- **Core and experimental characters.** A character's tier is set in its content file (the owner's Workbench has the field). Experimental characters are listed under their own "Experimental" heading in Character Select and are never drawn for bots, random characters or Roulette; a person can still pick one. `pnpm quality-gates` now checks characters too: triangle budget, a far copy, measured hands, a complete clip set, a measured hitbox and a portrait must pass for a core character and are only reported for an experimental one. Every character today is core.
- **Hands stay on the pistol when you move.** In first person the shooting hand jumped about 10 cm off the grip for a frame, several times a second, while walking or running (never standing still). The walk and run animations leave the fingers alone, and the grip was reading its own last pose back; the fingers are now put back as the hold left them before each frame's grip.
- **Riders sit where the vehicle has a seat.** The Kart's driver sits inside its pod, the Hover Bike's and the Speeder's riders sit astride their saddles, the Skyfighter's pilot sits in the cockpit, the Ice Cream Truck's four sit inside (their heads no longer come out through the roof) and the Tank's crew ride in their hatches, head and shoulders out. The Buggy's four deck riders sit on the edges of the deck facing out instead of standing.
- **Roulette: who you hit.** A bot keeps one name for the whole match, so its score is easy to follow; the name over the health bar of whoever you hit now adds the character they are wearing this life ("Mildred · The Dapper").
- **Vehicle fit fixes.** The Gun Jeep and the Buggy now collide where their tires are drawn (both are 2.9 m wide to walls, rounds and other vehicles; their tires used to pass 0.3-0.4 m through things). The Armored Rover has a proper cab in the cockpit view (doors, pillars, a dash with gauges, the wheel, seats) in place of loose shards of its body, and its driver and two passengers sit instead of standing up through the roof. The Buggy's four deck riders stand nearer its middle.
- **Our own soft seats, cabinets and appliances** (kit-prop generators, Phase 6 part 5): cushioned chairs, armchairs and two-seat sofas (some with a throw or a cushion), kitchen and TV cabinets, fridges, stoves and washing machines, each in several looks. They replace the Kenney toy pieces at the same size (286 placements on 23 maps, swapped with MapMaker's Replace all). Sofas and cabinets now take rounds as wood, and the fridge, stove and washer as thin metal (they stopped them like concrete; the cabinets like thin metal).
- **MapMaker: Everything breaks.** A map can turn on destruction in Map properties: every solid prop can then be shot apart, not only crates, barrels and the like (natural rocks, walls, floors, terrain and doors stay). Any prop can be marked Unbreakable or given its own Health in its inspector. Broken pieces come back at the next round. No official map uses it yet. A broken piece's debris and sound follow what it is made of. **Breakyard**, a small experimental map, is built for trying it: a walled yard of containers, stone walls, crates and fences that all come apart.
- **New map: The Spillway** (experimental; MAP 02, rebuilt in MapMaker after the owner's review): a 28 m concrete dam across a mountain gorge, the lake behind it and the river running out below, for big team battles (24 v 24). Two stair towers climb the dam's face from the powerhouse terrace to the crest, a hillside stair reaches the east bench, and woods cover the valley's sides. Team Deathmatch, Capture the Flag and King of the Hill; the Military weapon set. Listed under Experimental until the owner promotes it.
- **New vehicle: the Troop Truck** (Meshy Community, CC0), in MapMaker's Vehicles palette: a six-wheeled army truck for six. A driver and a passenger sit in the cab, four ride standing on the flatbed, and every rider shoots their own weapon. Wheeled heavy: a little quicker than the Armored Rover, slower than the Gun Jeep, 700 health; its six tires spin, steer and bounce.
- **Core and experimental maps.** A map's tier is set in MapMaker's Map properties and saved in its file. Experimental maps are listed under their own "Experimental maps" heading and are never Quick Play's pick, the featured map or on the next-map ballot; a host can still put one in a rotation. Every map offered today is core; a new map starts experimental and goes to core only when its quality gates pass (spawn points for its players, budgets, a card shot that isn't a wall; `pnpm quality-gates` adds the navigation audit and a bots-only match). Map format v35.
- **Our own furniture and shop pieces** (kit-prop generators, Phase 6 part 4): tables (one with a runner), desks with a drawer pedestal, side tables, chairs (slatted, ladder-back, cushioned), benches, bookcases and wide cabinets full of books, shop shelving stocked with boxes, bags, tins or bottles, market stalls under striped canopies, market counters and waste bins, each in several looks. They replace the Kenney toy pieces at the same size, so collision is as it was. Desks, benches, bookcases, stalls and counters now take rounds as wood (they stopped them like concrete), and bins as thin metal. All 1,184 placements on 43 maps were swapped with MapMaker's Replace all.
- **Our own fences, walls, barriers and containers** (kit-prop generators, Phase 6 parts 2 and 3): wooden fences (post and rail, boards, pickets), a palisade, a town fence, iron railings (whole and broken), drystone walls (whole and crumbling), concrete road barriers (plain, striped, hazard, worn) and a corrugated shipping container in six paints replace the Kenney pieces. See-through pieces stay see-through: a rail fence collides as its posts and rails, railings as their kerb, posts, rails and bars (the gaps differ a little from the old pieces'). The official maps name them (MapMaker's Replace all: 247 placements on 14 maps), and Replace all now offers a family's other looks.
- **Thrown sheep show again.** The sheep's model was drawn about 7 mm tall (and pure white), so a thrown sheep looked like nothing; it is now its 0.7 m woolly self, and a throwable whose model loads at a size no throwable has keeps its plain shapes instead.
- **The Buggy seats six and has a new model** (Meshy Community, CC0): a sci-fi tube-frame buggy. A driver and a front passenger sit in the cage; four more stand on the open deck behind it, and all five riders shoot their own weapons. Its tires spin, steer and bounce, and the driver's cockpit (wheel, gauges, cage) is refitted to it. Handling, health and the rest unchanged.
- **Four vehicles get new models** (Meshy Community, CC0): the Gun Jeep is a Warthog-style buggy with a pintle gun (its own tires spin, steer and bounce), the Hover Bike a winged one-seater, the Speeder a heavy armoured hover bike and the Armored Rover a closed off-roader. Seats sit on the new models; handling, guns and health are unchanged.
- Throwables: the sheep walks with its own model and walk; the Flare Gun has a real model, and the airstrike marker is fired from it as a fizzing, smoking flare.

- **Painted ground blends.** A painted path or patch fades into the ground beside it instead of ending in hard square edges (Medium and High graphics). Nothing changes underfoot.
- **The team leader's gold marker no longer stays over their body** after they die.
- **MapMaker: Show all levels** is a button at the top of the level list (it was a small checkbox under it), lit when on, and stays as you left it. H still switches it.
- **The official maps name our own crates, drums and cartons** (MapMaker's Replace all: 722 placements on 57 maps). Nothing changes in play: they already drew them.
- **Iron Coast loads again.** Every mode on it fell back to the menu ("local match failed: Maximum call stack size exceeded"): its fine terrain grid has 78,385 heights, more than the browser takes in one call.
- **Roulette: bots have general names.** A bot named after the character it first wore (Biscuit, the cat) kept the name while every life dealt it another look, so the name over the old man read Biscuit.
- **Smoother big matches, step 2.** Characters out of view (and spare bodies) no longer keep their paused animations on the engine's running list, which every animation change had to search; glow colours are set only when they change.
- **Smoother big Roulette matches (St. Jasper's, step 1).** Hidden spare characters no longer pile up (at most 16 kept), a replaced character is cleared away in one pass, and the spawn-shield fade is skipped out of view. More to come.
- Dynamite now wears the Emergency Flare model (Meshy Community CC0): a red stick with a fuse, in hand, in flight and on its pickup. Mechanics unchanged.
- The Sandbags wear the owner's mur de sacs model (Meshy Community CC0), and the deployed wall is drawn from it too. Mechanics unchanged.
- The Holy Bomb now wears a gold orb model (Meshy Community CC0), in hand, in flight and on its pickup. Mechanics unchanged.

**Our own crates, drums and cartons** (kit-prop generators, Phase 6 part 1; owner-approved 2026-11-05):
- **The Kenney toy crates, barrels and cardboard boxes are replaced by ones we generate in code:** board crates in a
  batten frame with a diagonal or X brace, long crates on skids, open cargo bins between tall corner posts, steel-framed
  crates, steel drums with rolled hoops, worn paint and rust (closed, or open with something inside), and taped
  cartons. Each comes in several looks (pine, weathered, dark, military green; red, blue, olive, rusty or yellow drums;
  plain, labelled or cross-taped cartons) and draws lighter versions of itself further away.
- **Every map picks them up by itself**, saved maps and old files too: the old pieces now play and draw as the new
  ones, with the same size, the same cover, the same health when shot apart and the same effect on rounds, so nothing
  about the fight changes. MapMaker's palette offers only the new ones (Crates & Barrels), the prop inspector picks a
  look (Variant), Randomise rolls one, and Replace all suggests the new piece for an old one.
**Fireteams: CTF squad roles, squad points kept when the host leaves** (Fireteams follow-ups, docs/FIRETEAMS_PLAN.md):
- Capture the Flag with Fireteams: with 4 or more squads a side the smallest squad defends its flag (holds by its
  base, returns it when dropped) and the rest attack; with 3 or fewer every squad attacks. A bot-led squad defends rather than
  yours when sizes tie, and your squad does what you order: the role is only its default until you give one.
- Your squad's line on the HUD says its role: "Squad · Attack · Follow me", until you give your squad an order.
- When the host leaves and a friend takes over, every squad keeps its points and every player theirs (they started
  from zero before).
- `pnpm bot-report`: a squad-score line (each squad's points, Best Squad, the MVP) and CTF defence numbers.

**Bots remember, call out, and keep watch like players** (Bot AI Phase D):
- Bots remember where they saw enemies, where shots came from and what teammates called out, and watch and pre-aim
  those spots; a teammate's sighting reaches the bots nearby.
- A bot holding a spot scans its angles one at a time and peeks past cover instead of sweeping back and forth.
- Easy, normal and hard differ in more than aim: reaction (slower when surprised, quicker where they expected you),
  memory, how fast they turn to fire from an unseen shooter, and how often they make the second-best choice.
- Bots use the map's bot hints from MapMaker (sniper and camp spots, staging spots, chokepoints, jump links).
- `?botdebug=1` (offline and when hosting): every bot's route, state, goal, scores and why it stopped, and where routes
  failed.
**Phones: the dark block on lit walls, and a clearer HUD** (owner-picked mobile audit proposals 1, 5, 6, 10 and 12, docs/MOBILE_AUDIT.md):
- **Map lamps on phones:** on Low (a phone's default) lamps glow but no longer light rooms; instead, under a roof the
  sky light rises, easing in over about a second. This removes the lamp mask behind the dark block and halves the cost
  of lamps. On Medium and High a phone keeps the lamps, 4 to a mask layer instead of 8. Each tile's sum then stays
  exact in a lower-precision float target. The mask is sized to the map's lamp count and the device's texture limit,
  so no map can overflow it (the earlier one-lamp-a-layer try put every lamp on Flatpack Depot out).
- **Room lights** (Options → Display, and the pause menu's Settings): on by default. Off, lamps glow but light nothing,
  to check whether the dark block goes with them. Also `?roomlights=0`; `?lampbatch=1` or `?lampbatch=8` try other mask
  layouts, and `?lamps=1` keeps the lamps on Low.
- **Ammo by the fire buttons** on touch: the panel sits above Reload and Throw, clearing the lower centre.
- **Tap the scorebar** on touch to show the scoreboard, and tap again to hide it (before, only the pause menu showed
  scores).
- **Touch text is at least 12 px:** button labels, the mode label, the scorebar's names, the kill feed, the pad's
  "hold: crouch" (about 6.5 px before) and Match Setup's mode tiles, variants, size chips and field names.
- **The kill feed keeps 3 lines** on a phone sideways (5 elsewhere), so it never reaches the Weapons button or the ammo.
- Desktop looks the same.

**Community maps: save as many maps as you like, host them, and Community Picks** (owner-approved plan, docs/COMMUNITY_MAPS.md):
- **Unlimited local saving:** MapMaker's saved maps live in your browser's IndexedDB (as many as your disk allows; a
  few MB of localStorage held about 15 before). Maps you saved before move over by themselves. Open… adds
  **Duplicate** and **Rename** beside Delete; Export and Import move maps between browsers as files.
- **Host your own map:** your saved maps are in Match setup under **Your maps**. Host one online and the game browser
  lists it as a **Community map**, with its name and its creator (the signed-in player who first shared it, ✓). The
  game browser has a map filter: All maps, Our maps, Community maps.
- **Community Picks:** the hub counts plays of each map version (signed-in players only, each once; no bots, not the
  creator's own plays, one match an hour from each host). A map with 25+ players from 5+ hosts over 3+ days, under 30 %
  early quits and under 3 reports per 100 players, that passes the hub's own check (it loads and validates, spawns
  reachable, no logic loops), becomes a Community Pick: the hub keeps its file, and it has its own tab in the map
  list, playable while its creator is offline.
- **Safety:** a word filter on listing names, map names and a map's own text; a **Report** button on every community
  map (signed in); a map hides itself past a report threshold until the owner looks. Creators withdraw their own maps
  from Profile → Community maps.
- **For the owner:** Profile → Community maps shows the week's summary (new picks, hidden maps, the most played) with
  **Make Official** (published as an official map), **Take down** and **Restore**; also
  `GET /api/v1/community/summary?format=text` and `pnpm --filter @tiletrigger/server community-summary` on the box.

**Bots walk round parked vehicles** (Bot AI Phase C, part 3):
- **Bots on foot no longer walk into parked vehicles, wrecks and turrets.** These aren't part of the map bots plan
  their routes on, so a bot walked into a parked jeep or a landed dropship until it gave up and stepped aside, six
  seconds or more. Now it goes round by the nearer end, keeping clear of walls the vehicle is parked against. On the
  vehicle maps, stuck moments by a parked vehicle fell by a fifth, and long stands (10 s or more) almost halved.
- **Bots taking a side way to an objective keep to it further.** A bot sent the left or right way now follows one of
  the map's own side routes, where there is one on that side, instead of re-joining the main way halfway.
**Fireteams, part 3: squad scores, the squad MVP and a party preset** (owner-approved, 2026-11-10):
- **Squad scores:** a kill 10, an assist 5, an objective 30 (captures, plants, defuses, rescues, zones), and a point a
  second on the hill in King of the Hill. The scoreboard groups each team by squad (your squad first) with each
  squad's points and a Pts column.
- **Squad MVP:** at the end of the match, Best Squad and your squad's MVP join the awards, and every squad's MVP is
  named on its line of the scoreboard, above the vote on the next map.
- **Fireteams party preset:** one click in Match setup for Team Deathmatch with Fireteams, squads sized to the map's
  teams; on a map too small for squads it moves to one that suits. Friends who follow your invite link land on your
  side and each lead a squad.

**Phones: bulky guns sit lower, Character Select shows your characters, a tidier HUD** (owner's mobile audit, 2026-11-09)
- **First-person guns**: the big sci-fi guns (Flak Cannon, Laser Rifle, Singularity Cannon, Blast Rockets, Guided
  Rocket, Swarm Launcher, Oil Slicker, Grenade Launcher) sit lower in your hands; none covers more than about a tenth
  of the screen (the Flak Cannon 14 % → 10 %).
- **Character Select on a phone held sideways**: the info strip is half as tall, so you see two rows of characters
  with their names (one cut-off row before; none on smaller phones).
- **HUD on narrow phones**: the kill feed no longer runs over the score bar, "Weapons" fits its button, and your
  health stays clear of the move pad.
- **Pause menu on a phone**: no keyboard keys shown on its buttons.
- The audit and what's next for phones: docs/MOBILE_AUDIT.md.

**MapMaker: a first-time tour** (MapMaker overhaul Phase 6): the first visit walks you through a tiny map with the real
tools: place a room, a spawn and a pickup, then play it. Each step moves on when you do it; Skip or Esc ends it, and it
won't show again. Take it again from the tool bar's Help button or the `?` key list.

**Bot vehicle routing and getting out by a wall** (bugs found on Whiteout Station and Riot Junction):
- **Bots no longer drive vehicles into doorways they only fit square on.** A bot checked the route for a vehicle's
  width only every 2 m, so a door a little wider than the vehicle passed, and the vehicle stalled in it (Whiteout
  Station's Snow Sleds in the hangar's doors). Bots now sweep the vehicle's whole footprint along the route, turning
  with it at corners. A route it doesn't fit through is kept off, or the bot goes on foot. On the old Whiteout layout
  (sleds on the garage apron, King of the Hill, seeds 1-4) sled stalls fell from 10 to 0.
- **Getting out of a vehicle parked against a wall puts you on your side of it.** The step-out spot was checked only
  for headroom, so beside Riot Junction's east wall a Buggy put its rider beyond the wall. The rider fell 4 m under the
  street and couldn't get out. The spot now needs nothing solid between it and the vehicle and ground under it (else
  the next side, or the roof).
**Map line-up** (owner, 2026-11-09):
- **Six maps retired:** Fogbound, Bottling Plant, Dune Harbor, No Man's Field, Overhang and Starhaven are gone from
  the game (menus, Quick Play, the map vote, rotations). In the rotations Pump Tower and Razor Edge take their places
  in Deathmatch Classics, Midnight Keel and Runway Nine in Objective Mix (Bomb), Market Town in Flag Run.
- **Three maps renamed:** Iron Tide is now **Midnight Keel**, Ironhold Prison **Cormorant Isle** and Jungle Steps
  **Cradle of Idols** (same maps, same places).
- **Iron Maw** is for 16-64 players (was 16-32).
**MapMaker: modes, folding panels and an outliner** (MapMaker overhaul Phase 2):
- **Seven mode tabs:** Build, Props, Gameplay, Logic, Environment, Paths and Test, each with its own palette tabs and its
  own part of the side panel. Roads, the track and the drop routes have their own Paths mode; Test gathers Play test,
  Play from here, the bot test and the plan view.
- **An outliner:** everything in the map in one list, searchable, grouped by kind and level. Click to select and frame;
  hide or lock things while you work (MapMaker only, kept per map in your browser, never in the map). Quick with 4,096
  things.
- **Folding panels:** the Outliner, Inspector and Validation fold from their headings and stay as you left them.
- **Favourites and recent follow the mode:** the mode's own pieces first, or only them.
- Under the hood, MapMaker's 6,500-line controller is split into 16 modules, with no change in behaviour.

**Iron Coast, part 3: natural cliffs and banks, the beach goes on** (owner, 2026-11-08/09; all in MapMaker)
- **Finer ground**: the terrain is on a 1.25 m grid (Terrain → Change grid, Smooth), so slopes are drawn smoothly.
- **The cliff** leans back over 6-10 m of rock with a rounded lip and scree at its foot along the stretches clear of
  the stairs, casemates and cave; it is still too steep to climb, so the seven ways up are still the only ones.
- **No more sheer drops inland**: the bank behind the crest (12 m to 16 m, beside the trenches and bunkers), the bank
  by the east bunker, the west plateau's banks, the knoll's west side and the grand stair's plaza walls are grassy
  slopes you can walk.
- **The coast carries on**: east and west, the sand and shallows run on past the edge of the map with low headlands
  and dunes, the woods only inland; the playable area is the same.
- **Balance**: the beach's two zones take 45 s to capture (were 20): in bot matches the beach now falls in 84-109 s
  (was 52-69 s at 16 v 16 and 56-83 s at 24 v 24).
**Far characters** (`wip/far-copies`):
- Far-off characters are drawn in the same pose as up close: 74 characters' low-detail copies moved onto their body's
  skeleton (Hyena Warrior was drawn 15-30% short at a distance, Honest Abe 15%).
- Far characters' hands stay on their guns: a far character's first animation step drew its hands 10-25 cm off the
  gun until the next one.
**Gunplay pass 3: the network check and bots' weapon ranges** (owner-approved audit candidates 7 and 8):
- **Fewer snap-backs and lost shots on a lossy connection.** When a packet was lost and resent, the inputs behind it
  reached the host together, and the host dropped the oldest past 16. You snapped back (up to 1.4 m) and rounds you
  saw leave were never fired. The host now holds 32 inputs. At 150 ms and 5 % loss, snap-backs fell from 2.7 to 0.3
  a minute; at 250 ms, inputs dropped fell from 717 to 7 in 25 s.
- **Bots draw the gun that wins at the distance, as measured.** Which gun a bot holds now comes from each gun's time
  to kill measured in the game's own simulation (`pnpm gun-report`), not a hand-set range. A shotgun comes out at arm's
  length, a Precision Rifle far off, and bots' hit rates rose for most guns. How far bots stand is unchanged.
- **`pnpm net-report`** (for developers): a real host with 8 players over links with latency, jitter and packet loss.
  It measures hit registration, lag-compensation error, time to the hit marker, rubber-banding and bandwidth
  (docs/GUNPLAY_AUDIT.md, "G3").
- **`pnpm bot-report`** lists each weapon's rounds, hit rate and hit distance, and how evenly bots use their guns.
**MapMaker fixes** (the owner's answers, 2026-11-09, and bugs found building The Spillway):
- **Paste into a map of another theme:** the pieces take the new map's theme and keep their own paint; the toast says
  so.
- **Mirror half the map** brings its bot hints, and team hints (a staging spot, a camp) swap sides like spawns. A new
  **Terrain and paths too** box mirrors the terrain (heights, ground paint and plant cover) and copies the paths on
  that half.
- **Plants on a fine terrain grid** (finer than 2 m, Terrain → Change grid) grow as many to the square metre as a
  2.5 m grid.
- **The Scatter Brush sets are retired** (Pine forest, Leafy woods and the rest): the Environment brush and its
  presets replace them, and N now takes up the Environment brush. Plants already placed stay as they are.
- **The bot test runs up to 64 bots.**
- **The inspector keeps the first edit after a placement** (it was lost when the inspector redrew a frame later), and
  a field you are typing in survives any redraw.
- **Stairs from the ground:** the ground at the foot of a flight (or any step) comes up to just under its first step,
  worked out as the map loads and in MapMaker (the map file keeps its own ground), so bots and players climb it as a
  step, not a 0.4 m lip. Bot test (Sunken Kingdom, Glacier Line and Fogbound, TDM, 2 seeds of 120 s): stuck recoveries
  42 → 25 a match (Glacier Line 75 → 27).
- **Cut ground to floors** (the selection menu): lowers the ground under the selected floors however deep, one undo
  step, for a tunnel's cut or a sunken yard. The automatic lowering still stops 3 m above a floor (deeper, it would
  open Sandfall's hypogeum rooms and the tops of flights cut into terraces on shipped maps; docs/BUILDING_KIT.md).
- **The top bar** fits Export, Import and Publish again at 1400 px.

**Time of day and weather** (MapMaker overhaul Phase 5; map format v34):
- **Time of day:** Map properties → Time of day sets the hour (a slider, or Dawn, Morning, Noon, Afternoon, Dusk,
  Night). The sun crosses the sky (east at dawn, high in the south at noon, west at dusk; the moon by night), and its
  light, the haze and the sky picture blend between the sky presets: night, dusk, sunrise, the map's own sky by day,
  sunset. The slider previews live; the time is fixed for the match. Maps without a time look exactly as before.
- **Weather:** rain or snow (how hard), wind and fog banks, with rain and wind sounds (our own synthesiser). Fog is
  its one effect on play: everyone sees less far. Under a roof the rain fades out and is heard on it. Low graphics
  (phones) draw no rain or snow, only the fog. No lightning, nothing that flashes; the flicker check has heavy rain
  and a blizzard at night among its moments.
- **The host may play another weather** (Match setup's Advanced rules, the pause menu's Host tab: Clear, Rain, Heavy
  rain, Snow, Blizzard, Fog); from the Host tab it plays from the next match.
- MapMaker: the boulder and cliff face species show their pictures in the palette, not text cards.

**Whiteout Station, the owner's follow-ups** (2026-11-09, in MapMaker): King of the Hill on three hills (the yard, the
radar ridge and the ice cave); three snow sleds to drive at the south road's west end (the two
parked snowmobiles on the garage apron are gone); Tide's spawns a cell nearer the yard, so Team Deathmatch comes out even.

**Fireteams, part 2** (owner-approved 2026-11-08):
- **Bot squads play the objective first.** A bot-led squad goes for the flag, the hill or the bomb site together, on
  one route and push of the team's plan, rather than trailing its leader; when its leader falls, the next best member
  leads on, and whoever carries the flag leads the squad home. Kills are back to the variant-off levels in Team
  Deathmatch and the hill is held as long; CTF captures are partly back (docs/FIRETEAMS_PLAN.md, "Part 2").
- **Your squad forms up round you:** single file through corridors and doorways, a wedge, spread out on open ground;
  Hold here, Go there and Defend the objective put them on a ring round the place.
- **Spread out / Stay tight** on the order wheel (its seventh entry).
- **Bounding:** in a fight on the move, half the squad covers (firing where the enemy ducked) while the other half
  moves up cover to cover.
- **The squad HUD:** your squadmates' portraits with their health and the squad's order, your squad on the minimap
  (and where you sent it), and your squad's orange marker over their heads. On a phone it sits beside your health.
**MapMaker follow-ups** (the owner's answers, 2026-11-08):
- **The measure tool's jump hint looks at the ground along the line**, not only at its two ends: a slope you can walk
  up reads walkable, a ledge reads a step (with its height), and a pit you couldn't climb out of reads a gap (with its
  width, jumpable or too far). A ditch you can climb out of is a drop and a step.
- **Nothing is placed over nothing:** spawns, pickups, props, vehicles and NPCs with no floor, ground or water under
  them are refused; the ghost goes red and says why, and the click does nothing. Spawns, pickups, vehicles and NPCs
  outside the playable boundary are refused the same way. Props outside it are scenery, as before.
- **The budget bar sits in the bottom status bar**, compact: its colour, its word and the budget it names; the name
  still selects what it counts and the arrow still lists every budget.

**MapMaker: bot hints** (map format v33; MapMaker overhaul Phase 4 item 3, Bot AI Phase D item 5): mark chokepoints,
sniper, camp and staging spots and jump links for bots (the Bot hints tool, Y; the Entities tab). Pins with their
radius, facing and jump arcs in the 3D view and the plan view, edited in the inspector, one undo step each; warnings for
a hint outside the boundary or off the navmesh, a jump a player couldn't make and duplicates. "What bots know" shows
the bots' own computed spots (vantage spots, parkour links), read-only. Bots don't use the hints yet (the data is
documented in docs/BOTS.md, "Bot hints (map data)").

**MapMaker: a bot test run and spawn exposure** (MapMaker overhaul Phase 4, items 1 and 2):
- **Bot test** in the top bar opens the Test panel. **Run bots** plays a bot match on the map you're editing in the
  background (pick the mode, bots a team or in all, and 30 seconds to 5 minutes), with progress and Cancel; you can
  keep building meanwhile.
- **Afterwards, heatmaps** over the map, in 3D and in the plan view, each on its own switch: where bots went, where
  they got stuck, where they died and where their routes failed. A short summary says the kills, stuck recoveries,
  failed route searches and when the objective's moments first happened.
- **Check spawns** labels every spawn with how much of the map can see it and from how far, draws its longest lines
  of sight and the map's long sightlines (50 m and more), and warns about spawns half the map can see in the list of
  problems (until the map changes).
- Nothing is saved in the map.

**MapMaker says track / NPC traffic:** the Race Track card, the Paths pane, the key list (Shift+G) and the Vehicles
  tab call it the track (NPC traffic). The track's pane keeps its NPC cars, their vehicle, the curbs, where the cars
  start and the pit lane, and no longer shows Laps, Start grid, Vehicle or Combat (nothing reads them now). Map
  properties no longer offers Race as a mode, and a map that still lists it gets a **Drop Race** button (undo brings
  it back); picking a main mode drops it too.

**MapMaker: paint our trees and plants (Environment Phase 3):**
- **The Nature tab opens on Environment:** our species by Trees, Plants, Ground cover, Rocks, Boulders and Cliffs.
  Click one to place it like a prop (it lands on what's under the pointer, R turns it, Randomise varies it).
- **The Environment brush** paints or erases a mix in strokes (one undo step each): Temperate, Jungle, Alpine and
  Arid presets (mix any species you like), density, brush size, seed (the same seed repaints the same plants), size
  and turn variation, a weight and variant per species, and where it grows: slope, height and ground material, never
  inside buildings.
- **Keeps play clear:** trees, boulders, cliffs, hedges and the bushes you hide in stay off spawns, routes,
  objectives, vehicles and pickups unless you say otherwise; placing one there by hand asks first. **Show what
  blocks** draws what stops movement, shots and sight.
- The brush stops at the map's environment budget, and painted plants export and import exactly as placed.

**Fireteams, part 2** (owner-approved 2026-11-08):
- **Bot squads play the objective first.** A bot-led squad goes for the flag, the hill or the bomb site together, on
  one route and push of the team's plan, rather than trailing its leader; when its leader falls, the next best member
  leads on, and whoever carries the flag leads the squad home. Kills are back to the variant-off levels in Team
  Deathmatch and the hill is held as long; CTF captures are partly back (docs/FIRETEAMS_PLAN.md, "Part 2").
- **Your squad forms up round you:** single file through corridors and doorways, a wedge, spread out on open ground;
  Hold here, Go there and Defend the objective put them on a ring round the place.
- **Spread out / Stay tight** on the order wheel (its seventh entry).
- **Bounding:** in a fight on the move, half the squad covers (firing where the enemy ducked) while the other half
  moves up cover to cover.
- **The squad HUD:** your squadmates' portraits with their health and the squad's order, your squad on the minimap
  (and where you sent it), and your squad's orange marker over their heads. On a phone it sits beside your health.
**Set pieces, part 6: swapping the old big pieces** (docs/SET_PIECES_PLAN.md, "As built: part 6"):
- **Replace all with a set piece…** in every tile's inspector in MapMaker: every placement of a tile becomes a set piece
  where it stands, one undo step.
- **Town Wall Gatehouse**, a new set piece: Market Town's gate is now one (the walks through its guard room, its roof up
  a ladder).
- **Bunker**, a new set piece the size of the Bunker tile: Iron Maw and Shingle Point's bunkers are now Bunkers, their
  warehouses Loading Docks; Neon Spire, Riot Junction and Underdrain's 4 × 4 crossroads are the Crossroads Plaza.
- **City Wall Gatehouse** and **Temple Pylon**, new set pieces: Qasr Medina's gate is now the gatehouse, Pharaoh's
  Reach and Sunken Kingdom's pylons the Temple Pylon set piece; Blackout and Crossroads' warehouses are Loading Docks,
  their bunkers Bunkers.
- Shingle Point's card picture is taken from a few metres further back, so the cliff-top buildings show.

**Sandfall Colosseum, rebuilt** (the owner's Flavius Rule board, built in MapMaker; docs/map-briefs/sandfall_colosseum/):
- **The arena** is the board at 4 m a square: 52 m of sand (7 × 7 cells) with its twelve pillars, five medallions
  (King of the Hill's hills), four hatches down to the hypogeum and the beast pit's spikes and fire jets in the middle.
- **The stands** rise seven storeys on all four sides (28 bays of podium, two upper tiers with vomitoria, the
  arcaded facade and the attic walk at 28 m); the **emperor's box** is back at the centre of the north side, facing
  the main entrance; **gates 1-4** at the corners; a stair tower in each corner court climbs to the top.
- **The hypogeum** runs round under the podium: hatch halls, beast cages north, south and east, the gladiators'
  cells west, and stairs up into the corner courts and out to the village on all four sides.
- **The Roman village** round it: sixteen insulae and the main square (triumphal arch, forum, temple, colonnades)
  leading north to the arena; a volcano smokes far off behind the emperor's box.
- Team Deathmatch, Capture the Flag (gates 3/4 against gates 1/2) and King of the Hill; 12 v 12; the Medieval set.

**Sandfall Colosseum, the owner's follow-ups** (2026-11-09, in MapMaker):
- **Lighter to load:** the arcades under the tiers (all four sides; the gate passages kept) and the east and west
  stands' outer arcades are gone, solid limestone in their place: 31,724 collision boxes → 22,240. From the sand
  it looks the same: the podium, the tiers, the vomitoria and the attic walk are all there.
- **The portcullis gates are back:** each of gates 1-4 has a portcullis in its opening onto the sand, worked by a
  winch in the passage and a chain on the sand (press either to raise or drop it, with the buzzer). They start raised.
- **Deathmatch** is offered again, beside Team Deathmatch, Capture the Flag and King of the Hill.
- The vaulted tunnels at the four ways out have side walls (below), so the ground beside them meets masonry.
- The hatch ladders now let you off onto the sand at the top (they let you off over the open hatch, and bots fell
  back in): bots no longer queue at them.

**MapMaker: tunnels with side walls.** Select a Vaulted Tunnel (or its Bend, Junction or Crossing; one or several) and
tick **Side walls** in the inspector's Options: its masonry rises to a kerb at ground level and the ground round it
stays up there, instead of banking down to the passage as earth. One undo step; paint and walls are kept.

**Backdrop: Hills and a volcano** (Map properties → Environment → Sky → Scenery): dry hills round the map and a lone
volcano far to the north, a steady ember glow in its crater and a still plume of smoke. Nothing in it moves or
flickers, so it is the same with Reduce flashing on.

**MapMaker:** exploding or deleting the last placement of a map's own set piece (one saved from a selection) takes its
definition out of the map too; it stays in your library, and one undo brings both back.

**Whiteout Station rebuilt (MAP 03 Frostbite Station, made in MapMaker)**:
- A compact arctic research station in a snowbound hollow, for 8-16 players: an offset central yard with a tunnel
  under it, the two-storey main lab and its server vault, a two-storey lab wing round a glowing core, the comms
  annex under its mast, the snow vehicle garage, the fuel tanks, the radar shelter up on its ridge (the long look over
  the station) and an ice cave in the rocks; three outdoor flanks and a sunken service trench.
- Deathmatch and Team Deathmatch (Elimination with it); the old map's flags and hills are gone. Military weapons.

**Tests**:
- The e2e `teams` flow's friendly fire and team kill checks no longer fail at random: every bot holds fire while your
  rounds are tested, the teammate's spawn shield is cleared, and its damage is counted by who dealt it.
**Small fixes (owner, 2026-11-08)**:
- Bots no longer queue 10-20 s for Fernwood Moon's north rope lift: they hop down off the north deck onto its ramp
  when the lift is away (the navmesh had lost that 0.7 m hop).
- The armour pickup's sparkle, armour breaking, heavy hits and kill-streak bursts read across a room: seen from
  further than 3 m they keep the size they have 3 m off (an armour pickup 7 m off was a speck).
- The tutorial shows no Deathmatch score bar (You / Leader).
- capture-map-shots can write pictures outside the build (SHOT_OUT, SHOT_SUFFIX, SHOT_QUALITY, SHOT_TEST,
  SHOT_RENDERED).
**Race mode removed** (owner, 2026-11-08: "steer away from racing and focus on battles and maps"):
- **No more Race** in Match Setup, Quick Play, the next-map vote, rotations, playlists, the host panel or the server
  rules (`laps`, `racevehicle`, `racecombat` are gone). The race HUD (lap, place, running order, countdown), the race
  scoring and the start grid are gone too.
- **Tracks stay, as map spice:** a map's track still carries its NPC cars in every mode. On Apex Ring twelve karts lap
  the Grand Prix circuit while the teams fight; they run anyone over and can be shot up or taken over, as before.
  Roads still grip better on a track map.
- **Old maps** that list Race load and simply don't offer it; MapMaker's checks say to drop it from the modes. The map
  format is unchanged.
- **Apex Ring** and **Sandsweep Circuit** no longer list Race (MapMaker, Map properties): Apex Ring plays Deathmatch,
  Team Deathmatch, CTF and King of the Hill with its karts lapping; Sandsweep plays Deathmatch.
**MapMaker: a finer terrain grid, Change grid, and the coast border** (map format v32; the editor half of the Iron
Coast job):
- **A finer grid:** a terrain can be up to 321 vertices a side (was 161), so a 380 m map can be 1.25 m apart. New
  terrains are made as before; finer is a choice. The map file writes the terrain a grid row to a line (a 1.25 m
  Iron Coast is 1.1 MB, where one value a line it would have been over the 2 MB budget).
- **Terrain → Change grid…:** resample the terrain finer or coarser (1-4 m), heights, ground paint and plants, one
  undo step, with a preview of the vertices, triangles and file size against the budget first. Heights where the
  grids meet are kept exactly; Smooth curves rolling ground between them and keeps cliffs sharp, Exact keeps the
  surface as it is.
- **Coast border side** (Sky → Border → Per side): for a side a shoreline runs out through. Sand and shallow water
  carry on past the boundary along the shore, cliffs ease to low headlands and dunes, forest grows only inland.
  Scenery only: nothing to bump into.
**Parties and the next-map vote, part 2** (owner-approved follow-ups, 2026-11-08):
- **Host handoff keeps the party together:** when a browser host leaves and a friend takes over, everyone keeps their
  party and side, and a vote on the next map that was open goes on with the new host (the same maps, votes and time
  left; one that had just closed keeps its winner).
- **Free-for-all parties:** friends who came together see each other's names in a friendly colour (kill feed,
  messages, scoreboard) with the ally marker over their heads, and tend to spawn near each other (never at the cost of
  a safe spawn). They can still shoot each other: damage and scoring are unchanged.
- **The /host page** gets "Vote on the next map" and every Match setup rule (score, time, respawn, friendly fire,
  weapon set, teams and the rest under More rules), each tagged with when it applies. Stopped, they go with Start;
  running, a change reaches the match at once. The Host Service launcher's Rotation card gets the vote box too, and
  the console `rotation vote on|off`.
- **The menu's first download** is 32 kB smaller (746 → 714 kB gzip): the hit-shape table loads with the match, not
  the menu. The budget goes back to 800 kB.

**Set pieces, part 5: the brainstorm list, retired tiles, MAP 21's sea wall** (docs/SET_PIECES_PLAN.md, "As built: part 5"):
- **Twelve new set pieces** in MapMaker's Set pieces tab, each in its own group: Power Core Hall, Catwalk Bridge (three
  lengths), Twin-Stair Overlook, Atrium Tower, Loading Dock, Sunken Arena, Reactor Room, Bunker Cluster, Courtyard
  Gate, Server Vault, Crossroads Plaza and Ramp Junction, themed by the looks they suit. New kit tiles: Arena Pit,
  Arena Tiers and Arena Tiers (Corner) (a pit 2 m down that carves the terrain).
- **Retired tiles:** the Catwalk Gantry leaves the Tiles tab for the Catwalk Bridge (Up). Maps that place it still
  load and play it as the bridge; its inspector in MapMaker offers **Replace all** (one undo step).
- **Sea Wall** and **Sea Wall (Breached)** for MAP 21 (Iron Coast): a bay of concrete sea wall with a wave lip and a
  fire step, and the same bay blown open with a rubble ramp through the gap.
**Our own trees, bushes and hedges everywhere; no more Kenney foliage** (Environment Phase 2, owner-approved
2026-11-08: "I don't want to see those"):
- **Nine new generated species**, grounded and natural rather than toy-like: Field Maple (summer, autumn), Umbrella
  Acacia (green, dry), Spruce (summer, snow), Coconut Palm and Leaning Palm (green, dry), Saguaro (green, dry), Laurel
  Bush (green, dry), Privet Hedge and Yew Hedge. Each has levels of detail and a far stand-in, sways in the wind, and
  plays like the piece it replaces: trunks, palms and cacti stop people and rounds, hedges are solid walls of cover,
  bushes hide you as before.
- **34 maps moved over** in MapMaker with Replace all: 1,482 Kenney trees, bushes, hedges and cacti (Norman Shores 267,
  Primeval Park 209, St Jaspers 136, Eagle Spires 126, Backwoods 92 and 29 more). Fernwood Moon: one pine moved off a
  spawn its trunk now reached.
- **The forest border and the scenery** past every map are our trees too (they were Quaternius models and low-poly
  cones): undergrowth, a wall of pines, spruces, oaks and maples (snowy pines on snow, palms, acacias and saguaros on
  sand), and the far forest round the map.
- **MapMaker:** Nature → Trees offers our oak, maple, acacia, pines, spruce, palms and saguaro; Plants & Flowers the
  laurel and the hedges. Every Kenney tree, bush, hedge, cactus and plant is retired from the palette (maps that place
  them still load them), and Replace all suggests each one's species. The scatter brushes plant our species.
- **Drawn faster:** in matches, our species are drawn in batches with levels of detail by default (`?env=0` turns that
  off).

**Gunplay pass 2** (docs/GUNPLAY_AUDIT.md, "Pass 2"; the audit's candidates 1-6, owner-approved):
- **Every gun owns its range.** The SMG wins up close (0.40 s to a kill to 15 m, the Assault Rifle 0.50; hip fire at
  25 m 0.77 s, was 3.4); the Assault Rifle owns 20-50 m and loses damage from 25 m; the Precision Rifle kills a body in two shots in under a second at every range (was 1.25-1.38 s) and owns
  100 m and beyond; the Marksman is the mid-range one (three rounds to 60 m, 200 rpm); the Pulse Pistol's beam now
  fades past 15 m.
- **Shotguns kill across a room:** the pump gun's shell kills to 9 m (was 5), the Sawed-Off's two barrels to 9 m, the
  Auto Shotgun in three shells at 10 m (was eight).
- **Reloads:** auto-reload (Options → Controls, on by default): an empty magazine reloads by itself; a quick melee
  breaks a reload on your screen too (it already did in the match); the Spin Gun comes up 0.3 s quicker.
- **New HUD options** (Options → HUD, off by default): **damage numbers** over what you hit (gold for the head, cyan
  through armour, on the Training Range's boards what that round would do to a body) and a **spray pattern** panel
  that plots your last burst and how long your aim took to settle.
- **New weapon: the Battle Rifle** (slot 3): heavy, accurate, 300 rounds a minute, 20 to a magazine; four rounds kill
  to 40 m, two to the head anywhere, and it climbs hard held down. In the Military set, as a pickup, and on the
  Training Range's front rack.
**MapMaker: groups, copy and paste, templates, mirror, note pins** (MapMaker overhaul Phase 3, items 3-7):
- **Groups** (Ctrl+G, or the inspector's Group): keep things together. A click on any of a group picks it all (Alt-click
  just that one), so it moves, turns, mirrors (M flips it east ↔ west over its middle), duplicates and deletes as
  one; a duplicate is a group of its own. Name it in the inspector; Ctrl+Shift+G ungroups. Groups belong to their map.
- **Copy and paste between maps** (Ctrl+C, Ctrl+V; the right-click menu): the copy is kept in this browser and pasted
  with new ids where the pointer is, on the level being edited, in this map or another one (its groups and its own
  set pieces come too). A map on another grid or in another theme refuses it, saying why.
- **Templates:** New map → start from a layout: Arena, Symmetric CTF, Assault (Breakthrough) or Open terrain. Each
  becomes a map of your own; the layouts never show in map lists.
- **Mirror…** (Shift+M, the inspector, the right-click menu): the selection or half the map, across an east–west or
  north–south line or through a point, as one undo step. In a mirrored copy, team things swap sides: spawns, flag
  bases, team-only zones, doors and buttons, team vehicles. Tiles mirror as their own mirror image (a corridor's cover
  goes to the other side, stairs climb the other way); a tile that has none is refused across a line, saying which.
- **Note pins** (J, or Map properties → Pin a note): notes for the map's makers pinned on the map. Click to pin one, click a
  pin to edit or delete it, drag it to move it; Map properties lists them all. They show in MapMaker only, never in
  play. Groups and notes are stored in the map (format v31; older maps load as they were).
**Maps: no more spots you can't get out of** (owner's "Fix all", 2026-11-08; all in MapMaker):
- Skyward: the two spawn points on the one-way gun towers are on the central deck now.
- Sky Islands: a jump pad on the sky platform drops you back onto the west arm.
- Grand Marquee: a gap at the back of each side panel on the marquee top; drop down to the street.
- Obsidian Orb: the reactor shaft is bottomless again (the core isn't solid, its floor is gone): a fall is a fall, not
  a pit. The glowing trims along the shaft walls are gone, so nothing lands on a ledge.
- Reactor: railings beside the roof's stair head and along the stairs' open side; no more drop into the outer yard.
- Serpent Gorge: climbing vines up from the gorge floor beside the river.
- Erosion: the corner pad pillars meet the lower deck along an edge, so bots walk onto them too.
- Outpost Siege: a smaller dais in the uplink room and the north room's low cover set back from the walls; bots get
  round to the armour and the north rooms.
- Iron Compound: the gantry MG turret sits in the gantry's end corner, out of the walkway.
**Friends stay with the party after a vote**: a friend in your hosted game follows you to the next map (the vote's
winner, the rotation, Change map) until your match there lets them in, instead of giving up after one early try while
your browser was still loading it.

**Flaky e2e checks fixed at the cause** (tests only): mobile (bots knocking the player into the air before the jump
tap), physicsfx (bodies dropped and blasts set off by cover, a race with bots respawning, range bots in front of the glass), characters3 (a weapon key pressed while only the view
lagged) and weaponsets (a respawn picking up last life's dropped gun).
**Team kills show as team kills, and reward nothing** (owner's bug report, 2026-11-08: "Teamkills should not count
towards a kill streak (should end one) or show anything rewarding. It should actually show in the upper right that it
was a TK."):
- **The kill feed marks it.** With friendly fire on, downing a teammate shows in the kill feed (upper right) with a
  **TK** tag and a warning-yellow edge, for everyone who sees the feed.
- **Nothing rewarding.** No kill or points for you or your side, no kill marker or kill-confirm sound, no multi-kill
  call, no headshot mark, no "kills in a row" or streak burst, no streak reward (UAV and the rest), no revenge or
  nemesis callout, nothing toward the end-of-match awards (Longest Streak, Nemesis, Most Revenge), no Roulette credit
  (bonuses, rerolls, kills toward a streak pick) and no mode credit. It still counts as your teammate's death.
- **It ends your streak.** A team kill sets your kill streak back to nothing (and Roulette's kills toward a streak pick).
- **Every way it can happen:** rounds, rocket and other blasts, grenades, running a teammate over, turrets, burns and
  a barrel you set off; by players and bots; in every team mode. Running a teammate over now needs friendly fire on and
  then hurts like any other friendly fire (it never did before). Your own deaths are unchanged.

**Breakthrough Range is a test map again** (owner, 2026-11-08): hidden from every list (Play, Match setup, Quick
Play, rotations, the host's picker, the vote). Breakthrough is played on Iron Coast.

**MapMaker: Play from here, the plan view, the card shot** (MapMaker overhaul Phase 3, items 1, 2 and 8):
- **Play from here** (Shift+F5, or ▶ Here beside PLAY TEST): a test match with you standing on the floor or ground
  below the camera, facing where it looks (the nearest spot with room to stand, within 4 m). Where there's nowhere to
  stand (nothing below, no room, too steep, outside the boundary) it says why instead. Esc (or the pause menu's Back to
  MapMaker) brings you back to the same view, with the selection and undo as they were.
- **The plan view** (K, or Plan in the top bar): the level being edited from straight above, cut a little above its
  floor so rooms show inside, with the tiles outlined (the level below faint) and icons for spawns (in their team's
  colour), objectives, flags, hills and pickups. The level selector picks the level; select and move things as usual;
  the wheel zooms, a right drag or WASD pans, Home fits the map. **Export PNG** saves the plan with a key.
- **The card shot** (Map properties → Card shot): set the menu card's shot from the view, at eye level (1.7 m over the
  ground or floor under the camera) unless you untick it, seen through the card's own 16:9 frame and lens; Preview
  shows it again. It is stored in the map as a camera (map format v30, `metadata.cardCamera`; older maps load as they
  were), and the card picture is rendered from it by the capture tool.
**Fixes**
- Debris from a vehicle or turret blowing up no longer falls through the ground: its chunks start above it, and any
  that get under the world anyway are cleared away.

**Bots:** large bots crouch through a short low roof (a dugout's stair top, a low doorway) when the way round is long,
and go round a long one (docs/BOT_AI_PLAN.md, "The moderate price"; in 0.9.0 they went round however far). Measured on
48 CTF matches and a Team Deathmatch sample: the same stuck recoveries and captures; Diamond Park's large bots crouch
through its dugout steps, about 10 s a match.

**MapMaker: feedback while building** (MapMaker overhaul Phase 1, part A; docs/MAPMAKER_OVERHAUL_PLAN.md):
- **The ghost says why.** Beside the pointer, before you click, a refused tile or set piece says why in a few words
  ("Overlaps the Corridor on Ground", "Past the build limit (16 levels up or down)"; the status line has the whole
  reason). Spawns, pickups, props, vehicles and NPCs over nothing say "No floor under it", outside the boundary say so,
  and the scenery zone is a note ("Outside the playable area: scenery zone"), never a refusal.
- **A live budget bar** beside the level strip: green **OK**, amber **Near** (80 %), red **Over**, naming the budget
  nearest its limit (entities, props, prop models, a draw estimate, lights, destructibles, vehicles, the environment
  species budgets, the file's size). Click the name to select what it counts; the arrow lists every budget. Counted
  from each edit, not a full check every frame.
- **`?` lists every key** MapMaker binds, grouped (also the tool bar's **Keys** button); Esc or `?` closes it. The
  keys, the fly camera and the list all come from one table, so it can't go stale. `/` still searches the palette.

- **You in the driver's seat** (owner's bug report, 2026-11-08). In a vehicle's chase view your own character now
  sits in your seat (driver, gunner or passenger, in every vehicle with seats, the planes' chase view included),
  posed and turned like every other rider; the seat no longer looks empty. The cockpit and seat views look out from
  your own eyes and still leave your body out, as first person on foot does.


## 0.9.0 (2026-11-08)

**MapMaker: measure, props on surfaces, Randomise** (MapMaker overhaul Phase 1, items 3 and 4):
- **Measure tool** (U, or Measure in the tool bar): click two points for the distance, the height difference and the
  slope (degrees and percent); a third click chains a path and shows its total. It snaps to the grid, to surfaces and
  to objects' tops (Ctrl or Alt: no snap) and says whether a player could walk, jump or not make the step and the gap
  (from the real movement numbers). Right-click takes a point back; the line and its numbers stay until the next
  measure or Esc. Editor-only: nothing goes in the map.
- **Props land on what's under the pointer:** a tabletop, a roof, a ledge or the ground (bedded into it), as the
  see-through preview shows; against a wall, at its foot.
- **Randomise** (Props tab, off by default): each placement gets a random turn (any way, or within ±90°, ±45°, ±15°),
  size (±5 to ±30 %, within the prop's allowed scale) and variant where the prop has them. The preview shows the
  next one, so what you see is what you place.

**MapMaker: turning by mouse** (MapMaker overhaul Phase 3, item 9; owner, 2026-11-07):
- **A rotate ring** round the selection's gizmo: drag it to turn the selection about its centre. It snaps by the
  selected thing's own step, as R does (props and vehicles 15°, spawns 45°, the rest 90°; Shift: the finer step);
  tiles, set pieces, zones and water keep to quarter turns. The angle shows by the pointer while you drag, Esc cancels,
  and one drag is one undo step.
- **Quick facings** in the inspector: 0°, 90°, 180°, 270° in one click, for anything with a facing (tiles and set
  pieces too).
- Fixed: turning tiles or set pieces the other way (a negative quarter turn) could give them a rotation out of range.

**Fireteams, part 1** (owner-approved, 2026-11-08; docs/FIRETEAMS_PLAN.md):
- A new **variant** for Team Deathmatch, Capture the Flag, King of the Hill, Bomb, Hostage and Breakthrough (Match
  setup's Variants row; servers `rules fireteams 5`). The host picks the **squad size**: 4, 5 or 6, you included.
- **You lead your own squad of bots.** Nobody joins another player's squad; bot-led squads of the same size fill the
  rest of each team. A friend joining mid-match takes over a bot-led squad (its leader steps down; nobody respawns);
  when a player leaves, a bot leads their squad.
- **The order wheel:** hold **B** (a quick tap still opens the quick messages), hold a controller's **d-pad up** (a tap
  still pings), or tap **Orders** on a phone. Follow me, Hold here, Go there (where you ping or aim), Attack that (the
  enemy you aim at or ping), Defend the objective, Regroup. A squadmate answers in the chat ("Holding here!"), and the
  HUD shows your squad's order. The orders are checked by the match.
- **Your squad respawns near you** when it's safe there, else at your team's spawn. While you're down your squad holds
  its ground and fights; when you're back it forms up on you.
- Bot-led squads play the team brain's pushes as squads. `pnpm bot-report` measures squads (distance to the leader,
  members alive, orders carried out; `--fireteams=5 --orders`), and `pnpm bench --fireteams=5`.

**Passengers ride with the vehicle** (owner's bug report, 2026-11-08):
- **Riders stay in their seats at speed.** Driver and passengers, bots and people, are drawn on their seats of the
  vehicle as you see it this frame (bumps and tilt included), in every vehicle, online and offline, whoever is
  watching. Before, they were drawn where their own, slightly older, position had them: at full speed a passenger
  slid 2-3 m out of the back of a Buggy and slid back in as it slowed. Getting in and out still eases into and out of
  the seat.
- **No footsteps from a seat.** Riders, you included, no longer make footsteps (or a landing) as the vehicle carries
  them.
- **Engines.** A vehicle anyone rides runs its engine, pitched up with speed (lower for the Tank, higher for
  hovercraft and flyers): yours as you ride, and the two nearest others from where they are. A placeholder until the
  sound pass's recorded engine loops.
**Play on with friends: vote on the next map, parties** (owner, 2026-11-08):
- **Vote on the next map.** When a match ends, the scoreboard (and its awards) shares the screen with two or three of
  our maps that fit the players and the mode, the rotation's next first. Press 1-3, click or tap; change your mind
  until the vote closes (12 s). The winner shows for 3 s and everyone goes there: the next match starts about 20 s
  after the last, no trip to the menu. Bots don't vote; a tie goes to the host's vote, else the first on the ballot.
  Browser hosts, dedicated servers and offline alike. Pause menu → Host → Rotation → **Vote on the next map** turns it
  off (plain rotation); dedicated servers `MAP_VOTE=0`.
- **Parties.** Invite links carry your party: friends who follow yours play on your side in team modes (taking bots'
  places there) and stay together into the next map. Players who joined by code get an invite link of their own in
  the pause menu; the scoreboard marks your party. Online → Join a friend's game takes a pasted invite link and offers
  **Rejoin your last friend's game**.
- **Player caps hold for people too:** a join past the map's most for the mode is turned away ("match full").

**New players** (owner-approved, 2026-11-08):
- **Quick Play** heads the main menu: pick Team Deathmatch or Deathmatch and you're in a match against normal bots,
  on one of our well-tested maps for that mode (not the one you played last), with as many players as the map
  recommends for the mode (fewer on a phone). It remembers your last choice. "Choose map and rules…" opens Match setup.
- **Tutorial** on the Training Range, about two minutes: look, move, sprint, crouch, shoot, aim down the sights,
  reload, switch weapon, throw a grenade, drive the buggy. Each step finishes when you do it; a card shows what to
  press (keyboard and mouse, or the touch controls on a phone) and how far you are; Skip is always there (and in the
  pause menu). It's offered once on your first visit (never forced), and is in Quick Play and Options → General.
  The Training Range gained a buggy and Frag Grenades by each group of spawns (MapMaker).
- **First-time tips**: a short hint the first time you run low on ammo, have a vehicle in reach, see a pickup, pick up
  armour, spawn protected or die. Each shows once, one at a time, below the crosshair. Options → HUD turns them off
  or shows them all again.

**Gunplay audit, measured** (owner-approved; no weapon changed): `pnpm gun-report` drives the shared sim and measures
every gun: time to kill at 10/25/50/100 m on an unarmoured and an armoured player (body and head; ideal, hip and
aimed), shots to kill, first shot, draw, reloads and reload cancels, recoil recovery, hip/aimed/running spread and
falloff. docs/GUNPLAY_AUDIT.md is the report card (strengths, weaknesses against the direction doc, outliers, a ranked
list of candidate improvements, the spec's G0-G6 checklist), with the numbers (docs/gunplay-audit.json) and a TTK
chart (docs/gunplay-ttk.svg). The **Training Range** now has every gun of the arsenal on two racks behind the firing
line (placed in MapMaker).

**Deathmatch and Team Deathmatch play better** (owner, 2026-11-08):
- **Safer spawns.** Every spawn point is scored for its distance to the nearest enemy, enemy sight lines to it and
  fresh deaths near it, and one is picked at random among the safest few, the same for people and bots. Team modes
  favour points near teammates who aren't in a fight; on shared spawns each side keeps its own end of the map, so the
  sides don't swap ends; spawning beside a teammate picks one no enemy can see.
- **Spawn protection.** Every respawn in Deathmatch and Team Deathmatch is shielded for 3 s (Roulette 2 s): nobody
  else's damage gets through until it runs out or you fire. A faint shimmer shows it (a steady glow with Reduce
  flashing on), and a line under your crosshair. Bots hold fire for most of it and mostly leave shielded enemies be.
- **Player caps.** Every map has a recommended and a most player count for each mode, worked out from its size and
  spawn points unless set in MapMaker (Map properties, Players by mode). Match Setup shows them; map changes and the
  rotation keep matches within them.
- **Awards in every mode:** Most Accurate, Longest Streak, Nemesis and Most Revenge Kills on the scoreboard at the end
  (with Roulette's own in Roulette), and **revenge and nemesis callouts**.
- **New effects:** a blue burst for armour pickups, sparks when armour breaks, a low flame at the feet while a
  powerup is on, a heavy hit's impact (and your screen's edges darkening when it's you), and a burst over a player on
  a kill streak. All respect Reduce flashing.
- bot-report measures the pace of play: spawn deaths, time between fights, engagement distance and how evenly kills
  spread over the map.

**Empty vehicles stop; bots park out of the way** (follow-up to the hovercraft fix): a vehicle nobody drives now brakes
to a stop within a few metres (`vehicle.idleBrake` in its data) instead of gliding on; bots slow under 3 m/s before
getting out (unless it is burning or about to blow), and don't jump out over water; bot drivers keep off routes their vehicle doesn't fit
(`vehicle.routeFit`, the tanks' route check for every ground vehicle and hovercraft), so they no longer drive a Hauler
into Iron Tide's 3 m doors, or a tank up its centre stairs under a beam, and leave them plugging the way. Driven vehicles handle exactly as before.
**Hovercraft no longer get stuck under structures** (owner, 2026-11-07: a Hauler stuck under Iron Tide's platforms):
a vehicle squeezed into a gap narrower than itself (Iron Tide's door at the top of the stairs) used to rise up it into
the lintel and the roof and stay there; it now stops at floor height and backs out. Hovercraft (and other ground
vehicles) also go under decks, beams and lintels their hull fits under (Iron Tide's decks, Dune Harbor's arcade), where
the invisible collision shape over the hull used to catch. Over open ground they drive exactly as before.
**Tanks play properly** (owner, 2026-11-07): the crew is sealed in (no bullet, blast or blade from outside reaches
them) and dies with the tank; its armour takes a tenth of bullet damage and 1.25 times blasts (about 6 rockets or 5
shells kill it); the cannon carries 10 shells, shown in the HUD, one back every 15 s and all at an ammo pickup; alone at
the wheel you fire the cannon yourself; it turns on the spot. Bots drive tanks, fight from them at a stand-off, keep
shells for targets worth one, refill at ammo pickups and get out under a quarter of its health. All in the tank's
vehicle data (Workbench).

**Tanks can be beaten** (owner, 2026-11-08): rockets do twice their damage to vehicles (never to players), so 3 or 4
Rocket Launcher hits destroy a tank instead of about 6 (the Guided Rocket, Swarm Launcher, Blast Rockets and Mounted
Rockets too; light vehicles go down quicker as well). Bots with nothing that hurts a tank go further for a launcher
when one is about, draw a launcher they carry and aim it at the hull. The cannon now refills only from the general
Ammo Box (Light, Rifle, Shells and Sniper rounds don't), and tank drivers out of shells drive to one. Rockets'
`vehicleDamage` and the seat's `ammo.pickups` are data.

**Ammo Boxes by the tank routes** (owner, 2026-11-08): every map with a tank has an Ammo Box where its tank drives
(placed in MapMaker): Iron Tide on the hangar deck, Iron Maw on each side's haul road, Coldwater Gulch on each side's
tank lane, Frost Basin on the road down from each tank, Glacier Line mid-field, Shingle Point on the garrison's bluff
road. Bot tank drivers now go for one when the cannon is low (3 of 10 or fewer, out of a fight, up to 70 m off) as
well as when it is empty (120 m), also for the gunner beside them, and stop treating their own crewmate as a target.

**Iron Coast, part 2: the coast looks like a coast** (owner, 2026-11-07/08; all in MapMaker)
- **Terrain**: the jagged mountains round the map are gone (the sea's shoreline to the south, woods round the other
  sides); the cliff's foot is cleaned of the spikes and pits the cuts left, with a scree apron, a shingle band and
  stone on the steep faces; the crest's inland terrace banks are softened; shell craters on the beach. The cliff stays
  as steep as before, so the seven ways up are still the only ones.
- **Plants**: long grass and scrub along the crest, scrub on the bluffs, lush ground round the village, none on the
  sand; 114 bushes along the crest and the routes' heads (cover that hides you, from bots too), 24 trees and four
  hedgerows on the flanks, out of the main sightlines.
- **The beach**: hedgehogs in ragged bands, Belgian gates in the surf (a new piece in MapMaker's Military props), tank
  traps by the cliff, two cold wrecks and two burning wrecks with smoke (the new **Burning Landing Craft Wreck**; it
  never flashes); golden-hour haze and a low sea mist.
- **Balance**: the beach's defenders are posted forward: sandbag positions in front of A1 and A2, and half the beach
  sector's defenders spawn on the cliff top over them. In bot matches at 24 v 24 (the Map's pick) the beach now holds 57-81 s (was 39-60); at 16 v 16 it still falls in 38-52 s (was 42-51).
- **Stairs**: bots no longer jam on the far-west steps (route 1) and the wooden stair under B3 (route 5): rock cheeks
  close the gaps beside the flights where they got stuck. Stuck recoveries per match fell from 95-1405 to 75-297.

**Iron Coast (MAP 21), part 1: the beach assault and Breakthrough's showcase** (MapMaker only, from the owner's reference)
- **A new map, Iron Coast** (`iron_coast`): 380 × 320 m of coast for 24-32 a side (24 v 24 is the Map's pick; 16 to 64
  players). Landing craft beached on the sand, an irregular cliff (8 m at the grand stair's
  gatehouse, 12 m west and centre, 16 m on the east headland), seven ways up it, four gun casemates at their own
  heights, trenches and terraces on the crest, and the village with its round fort. It plays **Breakthrough**: take the
  beach (the two cliff-foot strongpoints), destroy two of the four guns, hold the fort's command room; and **Team
  Deathmatch** over the whole map. Military weapons.
- **MapMaker**: a terrain can be oblong (width and depth, 2.5 m apart past 320 m: up to 400 m each way); the Flatten
  brush levels to a height you type ("Flatten to (m)"); Map properties' **Also offered** lists the modes a map offers
  besides its main one; Import and the drafts open an unfinished map (no spawn point yet), listing what's left to fix
  (it exported, but wouldn't import back).
- **Breakthrough**: when a sector fell, its defenders could be sent for one moment to a post the next sector doesn't
  have (a goal with no place); they now get their next sector's duties at once.

**Friendly fire works** (owner, 2026-11-07: turned on, shots still didn't hurt teammates): with it on (Half or Full,
Match setup or the Host tab), your rounds, pellets, rockets, blades and fire hit a teammate in the way and hurt them
(half as much on Half), and burns and poison stick; blasts already did. Off (the default), shots pass through
teammates as before. A team kill still earns nothing.

**Frozen characters fixed** (owner, 2026-11-07: big bot matches showed figures standing mid-run, some in the air):
these were the dead. A character that died some 15 m or more away, where its animation is smoothed between steps
(performance round 4), kept the smoothing after its death, so its body was drawn in its last living pose where it
died instead of as its ragdoll; it stayed so until the body sank. Bodies now fall and lie as they should at any
distance, and a body kept for the next player of its look stands up fresh.

- Reduce flashing no longer turns blast smoke black: a dimmed blast scaled every piece's colour, so the toon smoke (drawn over the scene, not added to it) came out black near the camera; now only added light is scaled, and the rest have their bright parts capped.
- The sheep walks on its legs: its body stood half sunk in the ground, so it slid along like a worm (the sim keeps a walking sheep's position on the ground; the model now stands on it).

**New mode: Roulette** (docs/ROULETTE_MODE_PLAN.md; docs/GAME_MODES.md, "Roulette")
- **A new character every life**, dealt from your own shuffled deck of the roster (no quick repeats), with that
  character's stats (size, health, speed). A spawn card tells you who you are ("You are Big Bab · Large: tougher,
  slower") and a moment of spawn protection covers you until you fire. Free-for-all; plays on every Deathmatch or Team
  Deathmatch map.
- **On unless you switch them off:** signature loadouts (the knight spawns with a spear, a soldier a rifle, an alien a
  ray gun; outside the weapon set, its main gun), jackpot rolls (a gold glow, a better weapon and armour; now and then a
  tiny body), the Giant Slayer bonus (a small character downing a large one), and the streak pick (3 kills in one life:
  choose your next character from three).
- **Variants in Match Setup:** Earned rerolls (a token per 2 kills, R on the death screen), Swap on kill (become your
  victim), Variety bonus, Teams (Team Deathmatch with strong team-colour outlines), and Lunar, which now brings its
  extras wherever its low gravity is on: a point for an air kill, blasts that throw players about, floaty ragdolls,
  stronger jump pads and a gravity storm every minute (3-second warning).
- **Awards** at the end: Shapeshifter, Giant Slayer, Moonwalker, Unluckiest Roll.
- The **Lunar Roulette** party preset now plays the Roulette mode with Lunar on.
- Bots take picks and reroll tokens sensibly and play to their body: small ones flank, large ones push.
- Nothing in it flashes: the jackpot glow and the storm's warning ease in and hold, dimmer with Reduce flashing on.
- The spawn card stays up for 2 s of play even when the game hitches as your new body loads, and goes when you go
  down or the round ends.
- `pnpm bot-report <maps> --mode=core.roulette [--roulette=lunar,rerolls,swap,variety]` reports kills by character and
  body size, picks and rerolls.

**Bot AI Phase C follow-up, part 1** (docs/BOT_AI_PLAN.md, "Phase C follow-up"): a bot standing on a ledge outside a
wall, where the walkable ground nearest it was the room behind the wall (Capitol Mall's office sills), now steps off
toward ground it can walk to instead of pushing into the wall; bots following their group's corridor are counted on
it, so the team spreads its groups by them. Measured on 48 CTF matches: as before.
(Large bots ducking wherever there's no room to stand was held back: fewer stuck bots, but fewer captures; part 2 below
went in instead.)

**Bot AI Phase C follow-up, part 2** (docs/BOT_AI_PLAN.md, "Part 2"):
large bots go round roofs too low for them to stand under (a dugout's stair top, a low doorway) instead of walking into
them and sticking there, and crouch through one only where nothing else gets them where they're going. Small and
standard bots keep their routes. Measured on 48 CTF matches: about 15 % fewer stuck recoveries, no ducking, but fewer captures
on Diamond Park (its large defenders are back in play).

**Bot AI Phase C, items 1-4** (docs/BOT_AI_PLAN.md, "Phase C items 1-4, measured"; docs/BOTS.md):
- Bots drop off ledges, jump gaps and jump up onto ledges as players do: links found at load and each checked by
  playing it through the real movement code; flankers, scouts, snipers and Arena bots use them most, and snipers look
  for spots on roofs and ledges only a jump reaches.
- Routes keep off a bridge that has crumbled, a trapdoor that has opened, a drawbridge that is up, and come back when
  the ground does.
- Teammates meeting head-on in a doorway, a tunnel or on stairs pass each other on the right.
- A squad's bots keep to their own lane all the way to the objective; route searches are spread over ticks in big
  matches.
- `pnpm bot-report`: parkour moves, routes along a lane, searches put off, sniper spots only parkour reaches.

**Two new characters: Cool Hands Rex and Fishy Fred** (the owner's import list, batch 1; docs/IMPORT_LIST.md)
- **Cool Hands Rex**, a T-rex in a bomber jacket and shades, the owner's own Meshy model ("i made him in meshy"). Large
  (2.12 m, 115 health), under Creatures & Machines; his bots take gangster names. His tail rides his hips: it stays off
  the ground walking, running and crouching, and, like every tail, it can't be shot.
- **Fishy Fred**, a big fish on striped legs in red sneakers (Meshy Community, CC0). Small (1.40 m, 85 health), under
  Animals; his bots take the river-critter names. "Fishy Fred" is the download's own name until the owner names him.
  His head shots are on his face, not the whole fish: the fish counts as his body.
- Both close their hands round rifle and pistol grips in third and first person (grip audit 0 for both), and have their
  own portraits.

**Bot AI Phase C, item 0** (docs/BOT_AI_PLAN.md, "Phase C item 0, measured"):
- Fixed: a Breakthrough match could stop with an error when a defender sent to fall back to the next sector was on the
  last one.
- `pnpm bot-report`: Breakthrough's sectors, when each fell, how the round ended and the reinforcements left; `--compare`
  shows the share of time bots spend retreating.
- Hurt bots keep retreating from what they see, as before: seven ways of cutting the retreat short all made
  Breakthrough's attackers worse (measured; the table is in the plan).

**Small fixes from the owner's play, 2026-11-07**
- **The Breakthrough Range is an ordinary map**: it was marked as a test map, so no list showed it (and the test hook
  that added it works only on test builds). Now it is in Play and Match Setup (Breakthrough its mode), rotations and
  the host's map list, with its own map picture. Unmarked in MapMaker's Map properties; its id stays
  `test_breakthrough`.
- **The gun no longer vanishes from your hands after the scope** (the owner saw it on Count Bonesworth after a sniper on
  a St. Jasper's roof; it could happen to anyone). On Medium and High a gun you pick up fetches a sharper copy for your
  own hands; when that copy came in while the gun was put away (looking through a scope, or in third person) it took
  "hidden" from the scope and kept it, so when the scope came down the hands held nothing (until you switched guns).
  The sharper copy now takes over shown or hidden as the gun itself was.
- **The use prompt reads on any background**: white words and a light green key on a dark cap, with a soft dark
  outline (the key's letter was the dark ink of the menu's keys, on a dark cap: nearly invisible). Refusals ("Locked",
  "The Dropship is full") stay light red.
- **A Dropship can no longer wedge on Shingle Point's beach**, and bots stop going back and forth to one they can't
  use. A bot had flown one into a landing craft wreck's hull and left it turned across it: its nose and tail poked out
  past its enter radius and its sides were inside the hull, so nobody could get in (E did nothing), and bots kept
  walking up to it, giving up and coming back. Now flyers driven into something they can't pass climb over it on their
  own and settle back to their height after; you can get into any vehicle from within 1.6 m of its hull, not only
  within its enter radius of its centre (long hulls: the Dropship, the Gunship, the tank); a vehicle in reach with every
  seat taken says "The … is full"; a vehicle driven and going nowhere for 3 s is marked wedged and bots leave it for
  something else until it is got out; and a bot that presses E and still isn't in (twice), or can't reach the seat,
  gives up on that one, for longer each time (30 s, then 60, 120, 240). Iron Tide, Dune Harbor and the other beach maps
  had the same wreck, hedgehogs and landing craft: the same fixes apply there.
**Performance round 4: crowds, 32 v 32 in a browser, 64 v 64 on a dedicated host** (owner, 2026-11-06: "32v32 would be
max I want to shoot for without dedicated host … push dedicated hosts to 64v64 if at all possible"; docs/PERF_96.md,
"Performance round 4")
- **Far runners don't stutter any more.** Characters further off were animated 8-20 times a second and held each pose
  in between, so a running foot stood still for two to four frames and then jumped. Now the frames in between are drawn
  part way from one pose to the next (the gun with them), and the rate goes by how big a character is on screen (a
  scope brings far ones back to full rate): every frame to about 15 m, then 30, 20, 15, 10 and 5 times a second out to
  150 m and beyond, each at least as often as before to 150 m, and smooth.
- **A crowd's animation costs about a fifth less** (56 characters running and strafing, 5-60 m): the arm and hand
  fitting on far guns starts at 25 m (was 35), and clips leaving a crossfade are kept a moment instead of stopped and
  started again (a strafing crowd started some 50 a second).
- **32 v 32 in a browser** (was 24 v 24): Match Setup's Max is 32v32; past 48 players its check says it takes a recent
  desktop or a fast laptop. Phones stay at 16. **64 v 64 on a dedicated host** (was 48 v 48; protocol 5, so older
  clients are told the server speaks another protocol).
- **Hitches:** effects physics (ragdolls, casings, debris) no longer walks every level collider after each step (a
  third of each step and half a megabyte of garbage on Shingle Point); joints are turned in place (less garbage for the
  long collections); the loading screen waits for the looks and guns the match needs before it starts counting the
  shader warm-up, so a first visit after an update no longer builds the spawn wave's shaders in the first seconds.
- **Tests:** the host handoff flow runs each of its three pages in a browser of its own (sharing one GPU process, a
  joining friend's page waited up to a minute on its shader builds behind the other two pages' frames); `pnpm bench
  … --wire` reports what each player is sent.

**Reduce flashing: a seizure-safety setting, on by default** (owner, 2026-11-06, after dropping the flashbang: "I
don't want to give people seizures"; docs/LOOK.md, "Reduce flashing")
- **Options → Accessibility → Reduce flashing**, also in the pause menu's Settings; on unless you switch it off.
- With it on, lightning (the Arc Caster, arc turrets, electric fences) holds a steady glow instead of crackling bolts,
  fence wires and an arc turret's charge stop flickering, blasts near you are dimmer and fade in instead of whiting
  out the screen, muzzle flashes are smaller and dimmer, blinking map lights and indicators pulse gently at most once
  a second, a light's "Flash" flares less and eases, the haze of water you dive into eases in, and taking damage
  tints the screen edge a duller red that eases in and holds instead of flashing red with every hit.
- **A flicker check in CI** (e2e flow `flashing`): the brightest moments (an arc fight up close, the fence, grenade
  blasts in front of you, a machine gun in a dark room, a red alarm light) are recorded frame by frame and held to
  WCAG 2.3.1's flash and red-flash thresholds with the setting on; with it off they are measured and reported.

**Breakthrough: a new asymmetric mode** (owner-approved for Iron Coast, MAP 21; docs/GAME_MODES.md, "Breakthrough")
- The attackers push through a map's sectors in order; the defenders hold each line in turn. A sector falls when its
  **capture zones** are taken (attackers alone in a zone capture it, faster with more; a defender inside contests it)
  and enough of its **targets** are destroyed (plant a charge with E and hold still, 20 s fuse; defenders defuse it the
  same way; a sector can ask for "two of three"). The last sector's **final hold** ends the round.
- When a sector falls both sides' spawns move on, the next sector's objectives switch on and its time goes on the
  clock; defenders left behind the new line get a 10 s fall-back warning, then it hurts. The attackers have a pool of
  reinforcements (topped up for each sector taken); the defenders respawn without end, a little slower. Out of time
  or reinforcements, the defenders win. An optional second round swaps the sides; more sectors, then more time left,
  wins.
- The HUD: your side, the sector strip, the pool, each objective's state (capture %, contested, a charge's fuse),
  markers and minimap labels on the objectives, the fall-back warning, and announcer lines for both sides.
- Match Setup offers it on maps with sectors, with its settings in "what wins": reinforcements, sector time (both
  follow the match's size) and the second round; the host panel has them too. Team setups now go to 48 a side.
- MapMaker: new pieces in Entities → Spawns & Objectives: **Sector** (its order, name, targets to destroy, time),
  **Capture Zone**, **Destroy Target**, **Final Hold**, **Attackers' Spawn**, **Defenders' Spawn** (each in a sector's
  group), with inspectors and checks in the issues list. A game mode's pieces now show whatever Style Pack the
  palette is narrowed to. Map properties has a **Map ID** field (the file name an official or test map is saved as).
- Bots play it by Breakthrough's playbook: the attackers take the least defended objective first, spreading over the
  sector's ways in groups that move up cover to cover (with smoke, to screen the open ground they cross) and gather
  to push a held one, and guard their charges; the
  defenders man the guns, hold the trenches and sandbags, snipe from high ground over the objectives and hold the
  objectives, some falling back early to the next line, and rush to defuse. A bot at a target holds still, crouched,
  to plant or defuse (they used to fight on the move and seldom planted), and one caught behind the line runs for it.
  Map format v29 (after the weapon sets' v28): older maps load unchanged, and a map stamped for release keeps its
  version (a format change alone isn't a change to the map).
- **The Breakthrough Range** (test map, made in MapMaker): three sectors to try it on.

**Iron Coast's fort and gatehouse** (docs/SET_PIECES_PLAN.md, "As built: part 4")
- **Command Bunker**: a round fort 31.6 m across with three gates in a thick wall with firing slits, round a keep: the
  command room (big enough for a final hold), the radio room and a roof terrace over it, a stair to the roof.
  Military Compound, Coastal Harbor and Snow Outpost looks.
- **Grand Cliff Stair (Gatehouse)**: the grand stair with a twin arched gate between its flights, high flanking walls
  and piers.
- New kit for any map: the **Fort Ring** and **Fort Ring Gate** tiles (quarters of a round fort's wall) and the
  **Gate arch** wall style.

**Weapon sets: Standard, Military, Sci-fi, Medieval, Chaos and Mixed bag** (owner, 2026-11-06: "I have never once
seen the sheep weapon, hardly see swarm launcher or gravity weapon … weapon sets for map defaults"; docs/WEAPON_SETS_PLAN.md,
docs/ARSENAL.md "Weapon sets")
- **A set decides what you spawn with, what the pickups hold and what drops.** Military: a knife, a pistol and an
  assault rifle, real-world guns only. Sci-fi: a knife, a pulse pistol and a plasma rifle, energy weapons only.
  Medieval: a knife and a throwing spear, every weapon pickup a spear or a battle axe. Chaos: a knife, a pistol and a
  random oddball every life, a sheep to throw. Mixed bag: a knife, a pistol and a random main gun every life, any
  weapon in any pickup. Standard: as before.
- **Pickups roll within the set:** a weapon pickup holds one of the set's weapons of its own kind, else of the nearest
  kind it has (a sniper rifle pickup in Sci-fi is the railgun), a new one each time it comes back; grenade pickups hold
  the set's grenades (Military frag, mine and smoke, Sci-fi sticky, vortex and smoke, Medieval incendiary and holy
  bomb, Chaos sheep, holy bomb and cluster bomb); in Military the frag looks like the realistic frag, in Sci-fi the
  smoke grenade is the sci-fi canister.
- **Each map has a default set** (MapMaker → Map properties → Weapon set; maps without one play Standard), and the host
  can pick another: Match setup → Advanced rules → Weapons ("Map default" names the map's own, and the setup's facts
  show the set in play), the pause menu's Host tab (it applies at once), or a server's `set` rule.
- **Bots** use the sets' weapons: sniper-role bots spawn with Military's marksman rifle or Sci-fi's railgun, bots throw
  the sheep (short, so it waddles the rest of the way) and the holy bomb (then run clear of it), and light their oil
  slicks with the oil slicker's igniter. `bot-report --set=…` and the scorecard list kills by weapon per set.
- **The official maps' defaults:** Military on 16 maps (Sandgate, Shingle Point, Fogbound, Rockfall Canyon, Bunker
  Cross, Atomic Court …), Sci-fi on 12 (Halcyon Station, Starhaven, Twin Spires, Void Yard, Neon Spire, Frost Basin,
  Fernwood Moon …), Medieval on Market Town and Sandfall Colosseum, Chaos on Cinder Foundry, Pantry Raid, Flatpack
  Depot and Erosion, Mixed bag on Neon Galleria, Grand Marquee and Primeval Park; every other map stays Standard.
- Map format v28 (the map's `weaponSet`); older maps load unchanged and play Standard. Saved setups keep their choice.
- **Fixed:** on the space maps (no haze), the first step into a smoke cloud, or into water, no longer freezes the game
  while every material in view is rebuilt: the fog is on there at nothing, so smoke only thickens it.

**New weapon and grenade models, sharper textures for the gun in your hands, and a Smoke Grenade** (owner,
2026-11-06: "replace our tommy gun with the 3DModelsCC0 one, and bring in those others to replace any one-off
originals"; "we want these weapons to look a little sharper, clearer, better resolution"; docs/ARSENAL.md, "Weapons
intake of 2026-11-06")
- **Guns:** the Submachine Gun is a Suomi KP, the Assault Rifle an AK-47, the Burst Rifle an M4A1, the Pistol a
  Makarov, the Machine Pistol a Grease Gun, the Shotgun a pump shotgun and the Marksman Rifle a scoped hunting rifle
  (the CC0 Guns & Explosives pack); the Hand Cannon is the BK 220, the Heavy Revolver the Revolver Rustique, the Gilded
  Pistol a gilded flintlock, the Pulse Pistol the Plasma Defender and the Nailgun the Scrapfire Assault Blaster (Meshy
  Community). Each is held by points read off its own grip, handguard and stock, and still falls back to its model
  built from the repo if its own fails to load.
- **Grenades have models:** in your hands while you line up a throw (the gun goes away, both hands on it), in flight,
  and as the pickup (two of it, not coloured balls): the frag is the Globe Grenade, the sticky the Countdown Sphere,
  the vortex "just a grenade", the cluster bomb the Sunburst, the gas grenade the Toxic Splash, the incendiary a
  Molotov; the mine's pickup is the AT mine. The holy bomb, sheep, airstrike flare, sandbags and dynamite stay as they
  were.
- **Sharper:** the gun in your own hands draws a copy with a 1024 px (Medium) or 2048 px (High) colour map and a
  512 / 1024 px normal map, fetched only for the guns you carry and freed when you drop one; everyone else's copy
  stays at 512 px. The new models keep their own metal and roughness (no flat matte finish), and steel reflects a soft
  gradient in the map's own light.
- **Smoke Grenade** (new, pickup "Smoke Grenades"): a grey cloud about 5 m across its middle for 18 s. Bots, turrets
  and homing missiles can't see through it; you can't either (inside it, a grey haze you see 2-3 m through), and an
  enemy's marker behind it isn't drawn. Bullets still go through. A hurt bot caught in the open throws one between
  itself and its enemy, and a bot bounding cover to cover sends one ahead before it crosses open ground. No flash,
  no white-out: there is still no flashbang.

**Bots: snipers, cover to cover, playbooks per mode** (docs/BOT_AI_PLAN.md Phase B, part 2; docs/BOTS.md, "Snipers",
"Cover-to-cover advance", "Team brain and route variety")
- **Snipers play like snipers**: a sniper-role bot goes for a scoped gun first, then takes a high, tucked-away spot
  with a wall behind it that looks down the ways the enemy comes, sees through the scope out to its gun's reach, takes
  calculated shots (the aim lined up, the target still, unaware or lined up a while, never sprinting across), and moves
  to another spot after two or three shots, when it's spotted, or after a kill.
- **Cover to cover**: on their way to an objective, Tactical bots (and Mixed ones in a fight at range) move up in
  bounds, half covering while half move; bots stay in cover while reloading or hurt; Tactical and Mixed routes keep out
  of open ground. Arena bots keep the rush. Time in cover in a fight: Tactical 24 → 40 %, Mixed 18 → 28 %, Arena as
  before.
- **Playbooks per mode**, as data (bots/playbooks.ts): Capture the Flag's roles and the team brain's numbers per mode,
  and Breakthrough's (attackers spread over the ways and bounding up the beach, defenders on the guns, in the trenches
  and on the crest, some falling back early) for its mode to read.
- Flankers take 45 % of the attackers after the recon pair (were 30 %): on the long CTF maps every team trip uses two
  ways or more.

**Bots: scored choices, a team brain, ways of their own** (docs/BOT_AI_PLAN.md Phase B, part 1; docs/BOTS.md, "Scored
choices", "Team brain and route variety")
- **Bots choose by score**: with nobody in sight, a bot weighs its goal, cover, a pickup it needs, an enemy that slipped
  away and a noise by its personality, health, ammo and distance, and keeps its choice unless another is clearly better.
  CTF defenders now stay by their flag instead of chasing gunfire across the map; a bot on the hill stays on it; a
  person's order holds a bot; a carrier never leaves its run; a hurt bot lets a noise go by.
- **Different ways to the objective**: the two or three genuinely different ways between each mode's places (base to
  flag, spawn to hill, spawn to site) are worked out at match start. On the long Capture the Flag maps (Fernwood Moon
  and longer) a team splits its attackers into a main push, flankers and a recon pair, each on its own way; a push on a
  flag at its base gathers out of the flag's sight and goes in together. Loose bots and squads heading for the enemy
  take the way that is least crowded and where fewest teammates died lately.
- Measured on a sample of every mode (33 matches, against before): King of the Hill's hill held 26 → 49 % of the time,
  Bomb plants 0.5 → 1.5 a match, a hostage rescued (none before), Elimination's round 120 → 70 s, Team Deathmatch's
  busiest way 54 → 43 % of a team's bots; Capture the Flag a few more captures (20 → 23) from fewer flag takes (176 →
  127): the defenders hold their flags now, so a take is a real attack.

**MapMaker gives the ground back when a floor moves** (owner: "fix the ground bug")
- MapMaker used to write the ground it lowers under floors into the map: every edit lowered the terrain under every
  floor and nothing ever raised it back, so a floor moved across a field left a dip at each place it passed and a
  deleted floor left its pad (props on the ground there were left floating). Now the map keeps the ground you sculpted,
  and the ground kept under the floors is worked out from it, after every edit and when the map loads, the same way
  for both: move, turn or delete a floor and the ground where it stood comes back; an edit and its undo leave the
  terrain exactly as it was; opening a map and exporting it changes nothing; the map plays as MapMaker shows it. No
  change to the map format: existing maps load as before.
- Props bedded on the ground beside a floor are played bedded on the ground kept under it, as MapMaker draws them: on
  Blackout and Dockside Depot (their files have ground 5 cm through a floor's edge) 18 props, mostly trees and lamp
  posts, sit 1–5 cm lower.
- Step Temple: the 2.2 m slot the old behaviour cut beside the west terrace stair is filled again (in MapMaker). No
  other shipped map had ground lowered where no floor stands now.

**Furniture at human size** (owner: "Can we scale the props to the normal human character size? Some of them are
tiny, like chairs and such"; docs/CONTENT_PIPELINE.md, "Real-world sizes")
- Every furniture and everyday prop was measured by what it is for (a chair's seat, a table's top, a basin's rim)
  against real-world sizes beside the 1.8 m character. 13 that were more than 10 % off are the right size now: the
  Kenney bench (its seat was 0.22 m off the floor) and office chair, the graveyard bench, the dungeon chair, the four
  Quaternius sofas and armchairs, the metro platform seats, and the household toilet, desk and wash basin come up or
  down to their seats and tops; the Quaternius dresser comes down to 0.8 m.
- The maps follow, edited in MapMaker: benches that were scaled up by hand to look right (×2.5 in Ironhold Prison,
  Diamond Park and Neon Galleria) and St Jasper's shrunken dressers are back at ×1, monitors and lamps sit on the lower
  desk tops, and sofas, armchairs and benches that would now reach into the wall behind them moved clear of it.
- New tools: a lineup sheet per prop pack (its furniture beside small, standard and large characters and a ruler,
  from a player's eye and from the side) and a size table measured from the models.

**Props collide as what you see: the slack pass** (owner's bug report, Capitol Mall: "These pillars are blocking my
bullets"; docs/CONTENT_PIPELINE.md, "Prop collision")
- **Columns**: the white Ionic column collided as one box as wide as its plinth and capital all the way up, so rounds
  aimed just past its round shaft stopped in the air (0.37 m beside it along the colonnade, 0.73 m at 45°, at Capitol
  Mall's size). It collides as its shaft now, and so do 27 more columns, pillars, obelisks and posts (the papyrus,
  round ruin, sci-fi, sandstone, dungeon and Kenney columns among them).
- **The slack audit**: a prop's collision is measured against its model along x, z and both diagonals. Air 0.15 m or
  wider beside the model over 30 % or more of its height is slack; `pnpm content:check` fails a box prop that carries
  it unless it says why. 363 more props (statues, vehicles, furniture, machines, fences) collide as their shape now;
  18 round or thin ones keep their box, which is already their best fit.
- In play: rounds beside a column fly on, rounds at it stop on the stone, players stand right against it and cover
  behind it still holds (tested in the sim at the column's two sizes). Prop collision boxes on the maps in play went
  from 31,682 to 58,638 (Iron Maw, the busiest, 3,281); map load and shot costs stayed within the noise.

**Bots: a navigation audit, no standing still on a failed route, a scorecard** (docs/BOT_AI_PLAN.md Phase A;
docs/BOTS.md, "Navigation audit", "Never standing still on a failed route", "Scorecard")
- **Navigation audit** of every map, from every polygon of the bots' navmesh: traps (places bots fall or jump-pad into
  and can't walk out of), spawn points, objectives and pickups cut off, with a picture per map (`pnpm nav-audit`).
  Errors on the official maps, warnings in MapMaker. No official map has an error left: the 15 findings left on 9 maps
  are listed for the owner with why and what would fix each (Skyward's and Sky Islands' pad perches, Grand Marquee's
  marquee top, Obsidian Orb's reactor core, Reactor's yard, Serpent Gorge's gorge floor, Erosion's lower deck, M4
  Outpost's uplink room).
- **Bots get down off ledges**: one-way drop links off ledges, roofs, scaffolds and cliff shelves that have no other
  way down, generated at load (within fall damage: with it on, only drops that cost at most about 30 health).
- **Bots get up out of pits**: a bot cut off from where it is going hops across to ground that routes there, up a
  ledge of up to 1.4 m with its legs tucked up as players do (Undergate Transit's track beds, St Jasper's court), and
  over a step or gap the navmesh is too cautious for (M4 Outpost's uplink dais).
- **Fixed in the navmesh's generation**: floors Recast found inside solid boxes (Eagle Spires' spires had one in every
  rock block) are left out; jump pads land on crumbling and breakable blocks as players do. The navmesh still keeps
  0.8 m from walls: 0.6 broke the tiles' narrow stairs and wasn't better for bots.
- **No bot stands still on a failed route**: a goal no route reaches is swapped for the nearest place a route does
  (a flag on a ledge, a pickup on a crate: the last step straight to it), a bot knocked off the navmesh walks back
  onto it, long searches walk the part they found, and bots pick only goals they can get to. Buttons on cooldown
  aren't pressed again and again (Primeval Park: a bot stood 218 s at one), and a bot at a console's button looks up
  at it and presses (they stood under Serene City's thaw console looking level). A bot gives up on a pickup it
  stands at and doesn't get (five bots stood round a dropped spear they already had on Sandfall Colosseum), and
  nobody spawns beside a teammate stuck where nobody walks (Dune Harbor: under a street floor).
- **Shingle Point** (owner's playtest): bots no longer push each other off the seawall ladders or back and forth in
  the MG nest by hill 1 (teammates steer each other aside, never back, and not at all at a ladder).
- **Spawn points inside something solid moved out of it** in MapMaker on 25 maps, and are now an error on the
  official maps. Dune Harbor's consoles are 1.2 m shorter, so the aisle between them opens wide enough for bots.
- **Scorecard**: `pnpm bot-report` over every mode (`--suite=all`), with limits in a checked-in file; `--check` runs
  in CI when the bots, navigation, the sim or a map it plays change, and the full scorecard runs nightly with its
  report and every map's nav picture.

**Four maps retired** (owner, 2026-11-06): Obsidian Orb, Reactor, Serpent Gorge and Iron Compound are out of the menus, playlists, rotations and the host's map picker (their files stay for tests).

**Hosting: a friend whose game freezes for a moment keeps their place.** A friend on a slow machine can freeze for up
to half a minute while joining. While that happens, their connection is still up. The host used to drop them after 20 s
of silence. Now it checks the connection itself, and gives a friend whose connection is up 60 s. A dead link still goes
after 20 s.

**Score and time follow the match's size** (owner, 2026-11-06: "24v24 in a 40 pt match means on average 1 kill per
[player]. 24v24 plays ok with 500 points, but also 15–20 min"): Match setup suggests the score and time for the
players and bots, and they follow every size change until you set them yourself. Yours then stay, marked **Custom**,
with **Back to suggested** one click away. The suggestions are fitted to how fast bots score on real maps
(`pnpm bot-report`, which now prints each match's team scores and its top bot's kills; checked again with the Phase A
bots), so a match is usually won near its time limit, not in two minutes (docs/BOTS.md, "Score and time"):
- **Team Deathmatch**: a point for each player on a team per minute of the time limit, which is 10 minutes up to 6 a
  side, 15 up to 16 and 20 above: 4v4 40 points in 10 minutes, 8v8 120 in 15, 12v12 180 in 15, 24v24 500 in 20.
- **Deathmatch**: the leader's kills grow gently with the players (12 × √players), in 10 minutes: 15 for 2 players,
  35 for 8, 50 for 16, 70 for 32.
- **Capture the Flag** keeps 3 captures, with 10, 15 or 20 minutes by team size; **King of the Hill**'s hill seconds
  go with the time (12 a minute: 120 in 10 minutes, 180 in 15, 240 in 20).
- Rounds modes, co-op and Zombies are as before.

Saved setups keep working: a score or time you set stays; the old defaults (40 points, 10 minutes) follow the size.
Scores can now go up to 5,000 (they stopped at 1,000).

**Host online means the same everywhere** (owner, 2026-11-06): Match setup's Host online now starts the match online
**and listed** in the game browser, as the pause menu's does (with a community hub; without one, a join code). The
join code still shows. Spectate follows the switch: offline you watch the bots, online you watch while friends play.

**Save for next match** (owner, 2026-11-06): in the pause menu's Host tab, when you change a rule that needs a new
match (score, time, respawn, friendly fire), choose **Restart now** or **Next match** beside Apply. Next match keeps
the rules for the next match (after this one's scoreboard, or Restart, Change map or the rotation) and this one
carries on; the foot says which will happen. The Host tab also shows the suggested score and time for the players
being set, with **Use suggested**.

**Co-op sizes stop at the map's size** (owner, 2026-11-06): co-op and Zombies' size presets go up to what the map is
made for (its team layout, or its recommended most), not a Big squad of 24 or Max of 48 beyond it.

**Signing in doesn't flash a red line** (owner, 2026-11-06): after Google sign-in the menu no longer shows "Signed in" in the red status line bottom left (the profile corner top right shows it); sign-in problems still show there.

**Match setup, redesigned** (the owner's report and the approved design, 2026-11-06)
- **What matters most is always on top**, with no steps to go through: the game mode, its variants, what wins (score
  and time) and the mode's own key setting (flag return, the hill timer, laps, Fort Wars' build and combat phases).
- **Presets that scale with the map:** Duel, Small, Map's pick (the map's own layout), Big battle and Max, worked out
  from the map's size, its spawn points, the mode and what this computer (or phone) runs. Any change makes it Custom.
  The fixed shapes are still there under More layouts.
- **Party presets**, one click each: **Lunar Roulette** (low gravity, a new random character every life, stats and
  all; Team Deathmatch on a map with teams) and **Spear Fight**.
- **Variants:** on/off chips under the modes: Lunar, Roulette bodies, Classes, Spears only, Discs only (greyed, with
  the reason, where they can't be used). A variant shows as on however its settings were set.
- **People apart from bots:** "You + 47 bots · 24v24", and each team reads "You + 23 bots". Adding a bot grows its
  team (a team of 10 takes an eleventh instead of snapping back), **Even teams** keeps them matched, and a limit says
  whose it is ("24 per team is this computer's limit").
- **One fit indicator** instead of the yellow notes: Fits, Crowded or Problem. Click it for the spawn points, the map's
  recommended size and performance, with buttons that act ("Use 12v12"). A real problem stays in view, in red.
- **Advanced rules in one line** ("9 changed · Low gravity · Tactical bots +7"), its chips and Reset inside it.
- **A foot that never scrolls away:** Offline / Host online beside **Start match** (Enter does what the switch says),
  saved setups in a small menu, and **Spectate**.
- Small screens and phones open one section at a time; a desktop as many as you like. It fits from a phone sideways
  (900 × 415) to 2560 wide. A setup saved on a computer and opened on a phone plays what the phone runs, and says so.

**Spectate before the start works** (owner's report, 2026-11-06): a spectator who has loaded counts for the start, so
a match only spectators watch (bots against bots) begins at once instead of waiting out the 30 s for a player who
isn't there. Match setup's new **Spectate** starts a match that way, straight into the spectator camera.

**The pause menu's Host tab, made like Match setup:** what wins, players and teams (presets for the map, Even teams,
people apart from bots, the fit indicator), bots and rules, every setting that needs a restart marked. One foot:
**Resume** (Esc too), **Apply** named by what it does (Apply now, or Apply & restart), what it changes, the
Offline / Host online switch and **Leave match**. The join code, invite link, listing, players and kicks, rotation and
Change map are all still there.

**Set pieces, part 2: MapMaker** (owner-approved, docs/SET_PIECES_PLAN.md; how to use it: docs/BUILDING_KIT.md, "Set
pieces")
- **A Set pieces tab** (Build): every set piece with its picture, grouped by family, found by search, narrowed to the
  Style Pack you pick.
- **Place a whole piece in one click:** a see-through ghost of it follows the pointer in its real materials, green
  where it fits and red where it doesn't, and it says why. R turns it, M mirrors it (a piece that can't be mirrored
  says why). Its look follows the map's theme, the Style Pack you pick, or any look you choose.
- **One piece, one click:** clicking any part of a placed piece selects all of it; it moves, turns, mirrors,
  duplicates and deletes as one, with undo. The inspector shows its look, mirror and place, its doors and openings,
  and changes a material or leaves a part out for that piece alone.
- **Doors and openings shown:** the ghost and the selected piece mark where they connect, in red where a wall is in
  the way, with a warning that says which wall.
- **Explode to tiles** turns a piece into ordinary tiles, blocks and props to edit one by one; one undo brings it back.
- **Make your own:** drag a box over tiles, blocks and props to select them, then **Save as set piece**. Your pieces
  are kept in this browser next to your maps, place in any map (the map carries them), and export and import as
  files. The owner can export one to ship with the game.
- **St. Jasper's gets two set pieces, placed in MapMaker:** the Coldbrook Gate is now a two-storey castellated carriageway
  (St. Jasper's stone, Collegiate stone facade, the shallow vault) from Tamarack Street to the drill field, with a door
  into Brennock on one side and, on the other, a new two-storey east tower against Wexcombe with its own door onto the
  drill field and a window on the street; and a covered skybridge on the first floor joins DeVarne and Aldergrove over
  Church Street, battlements and all, its floor high enough that nobody inside it holds the Church Street hill in King
  of the Hill. Spawns and objectives are where they were.
- A set piece's own parts no longer count in MapMaker's overlaps warning (only your pieces against it do); placing a
  set piece lowers the ground under its floors at once (a sunk trench's slot), as loading the map does, so an
  exported map loads exactly as it was saved; the Collegiate and Gothic stone plinth stops at doorways instead of
  running across them.
- The coverage test map has one of every set piece.

**Set pieces, part 3: pieces for the beach assault and the colosseum** (owner-approved, docs/SET_PIECES_PLAN.md)
- **For MAP 21 (Military Compound look):** the Gun Casemate and the Cliff Casemate (a gun port to the sea, and rooms
  in a loop: two ways in, no dead ends); trench runs sunk into the ground (straight, bend, junction, end, and a jog
  round a traverse; fire steps, duckboards, timber or sandbag walls; crouch in the trench and you're hidden); the
  Grand Cliff Stair and the Cliff Stair Tower; a landing craft beached with its ramp down, which never moves: cover to
  fight from, up the ramp and into its well.
- **For the Sandfall Colosseum rebuild (Imperial Arena look):** arena bays (podium, upper tier, vomitorium), the
  Grand Arcade and the attic, stacking six storeys high; hypogeum tunnels with hatches and ladders up to the sand;
  cage blocks with barred gates and a lift-cage riser; three insulae with shops and flats; stair towers of 4, 6 and 8
  levels.
- **New building pieces for every map:** the Round arch, Grand arch (two storeys), Embrasure and Barred gate wall
  styles; Sunken Trench tiles that carve their own slot in the ground; the Grand Flight (two cells wide), Seating Tier
  and Vomitorium, Vaulted Tunnel, Grand Gallery and Corner Hatch; a Sandbags material; the Landing Craft (Beached)
  prop (Meshy community, CC0), in the Military Compound and Coastal Harbor packs.

**Astronauts, a crocodile and a tortoise** (the owner's models of 2026-11-06)
- **Capt. Nova** got the light-blue astronaut (a slender spacesuit in pale blue over a black bodysuit, with a dark
  visor and a backpack), then was retired the same day (below).
- **Boglurker** is a crocodile now, in iron pauldrons, bracers and greaves, with a long tail. Still large, still a
  creature, and still the Boglurker the NPC squads bring.
- **New:** **Spacewalker**, a white spacesuit with a gold visor (Soldiers), **Starfarer**, a dark teal and violet suit
  with glowing magenta strips (Soldiers), and **Shellback**, a humanoid tortoise (Animals). The owner kept the names.
- **Bamboo is retired:** a saved choice of Bamboo, or a bot set naming it, plays Shellback.
- The crocodile's and the tortoise's claws close round the grips; every new hand is tuned on the rifle, the pistol and
  the shotgun. The crocodile stands over its own feet (its long tail had put its body 0.4 m ahead of them).
- **Licences:** Meshy models from the owner's Drive are recorded as Meshy Community CC0 unless the owner made them
  (owner, 2026-11-06). The provenance audit that day moved the Drive models recorded as owned (characters, weapons and
  turrets, props, helmets) to community CC0; only the mining machines stay owned (below). Nothing in the game changes.

**The owner's answers on the new characters** (2026-11-06)
- **Capt. Nova is retired:** a saved choice of her, or a bot set naming her, plays Spacewalker, the nearest astronaut.
  The Knights vs Space Crew bot set's Capt. Orion is a Spacewalker now.
- **Shellback is standard size** ("should be smaller, not that big at all"): 1.80 m tall, 100 health and normal
  speed (it came in large: 2.12 m, 115 health, 0.94 speed). Its hit shapes and Character Select's model shrink with it.
- **Starfarer's back pack keeps its shape:** the pack and the tank on top are held whole by the chest. Before, they
  bent with the head, arms and spine. The tank tipped when Starfarer looked up or down or ran, the box sheared with the
  arms, and its bottom flared into a skirt round the waist when crouching.
- **Licences:** the airliner shell, the buggy and its tire, and the Alien Biker are Meshy Community CC0 too. The owner:
  "I did not make any, they are Meshy community." The mining machines stay owned, because we generated them through
  the Meshy API with the owner's approval. Nothing in the game changes.

## 0.8.0 (2026-11-06)

Highlights:
- **Bots play the objective.** CTF bots go for the flag: captures over the 44-map CTF suite went from 21 to 145, and
  bots no longer stand about.
- **Shots pass through arches, windows and holes.** 207 props got collision built from their real shape.
- **Smoother big matches.** On an M1 Pro, Shingle Point went from 21.8 to 17.3 ms a frame and Market Town from 22.1
  to 17.6 ms. Every body in a mass blast is thrown.
- **Looks right.** No texture or prop flicker, far enemies are drawn whole, and a less toy-like world: our own grass,
  flowers, rocks, pebbles and ferns.
- **Characters.** Eleven new characters and a WWII tank, pistols held deep in the hand, re-tuned hands, and a HUD
  portrait that follows Random characters.
- **Maps and MapMaker.**
  - Shingle Point has new assets.
  - Set pieces arrive: a Collegiate Gothic carriageway and an enclosed skybridge.
  - MapMaker shows where you can build, and lets you put floors over tall pieces.

**Hands round 5: support hands, big hands, the Knight's gauntlets, the Spear** (owner-approved, 2026-11-06)
- **The Spear, the Medkit and the Medi-Beam in first person**: the hand closes round the shaft and the handle again.
  The new pistol hold (below) had turned and closed them as a raked pistol grip, their fingers sticking straight out
  over the shaft and splayed in the air above the Medkit's handle; it now holds only two-handed pistol grips.
- **Support hands** on 14 looks (Pharaoh, Gorgle, Luther Vanguard, Croakley, Big Bab, Desert Ranger, Stealth
  Operative, Tactical Soldier, The Masked Figure, Anoobys, Greyfang, Kenji, Seetah, WWII Infantry): their own grip
  settings were tuned before the palms were read the right way round (2026-11-05). On a pistol the support hand now
  wraps round the shooting hand instead of hanging back under the wrist; on a rifle it holds the handguard; where a
  shooting hand hung off a rifle's grip it sits on it. Gorgle's shooting hand closes on the grip (it was measured a
  fist and left rigid, an open claw).
- **Frost Viking and the Goblin Warlord**: hands about 20 cm long (they were 24-28 cm and fanned like claws), their
  fingers brought together as they close, so a pistol grip shows between them in first person and their fists sit on
  the grips. **Bamboo** holds a rifle at its chest, not across its snout.
- **The Iron Knight's gauntlets** close round the grip (they were measured thick and closed only half way) and its
  fist sits on a rifle's grip.
- Team tools: `fixes.hands.together` (a fanned hand's fingers come in toward the middle finger as it closes, every
  view); a hand scaled at import with the download's own fingers takes its finger joints with it; the grip audit
  curl-tests a rifle's support hand against the handguard's line (`CURL=points`: as before).

**The HUD portrait follows your body** (owner's report, 2026-11-06: playing the hooded figure with Random characters on, the portrait bottom left still showed the panda picked in the menu): with Random characters, each new life's character now shows in the HUD portrait.

**Set pieces, part 1: placed as one, made of the ordinary pieces** (owner-approved plan, docs/SET_PIECES_PLAN.md)
- **Maps can hold set pieces** (map format 27, `setPieces`): a carriageway or a skybridge placed as one, turned and
  mirrored, themed by a role pack. It is stored as one entry and becomes its parts (ordinary tiles, blocks, doors and
  lights) when the map loads, so play, the server, bots, collision and the flicker clipping see ordinary pieces. Older
  maps load as they were. MapMaker's Set pieces tab, placing and Explode come in part 2.
- **First pieces:** the Carriageway (one cell wide) and the Wide Carriageway (two, on a central column), a vaulted
  passage under a building with a shallow segmental stone arch at each end, a door into the building on each side and
  a room over the arch; the Skybridge in 2, 3 and 4 cells, enclosed, with windows down both sides, between two
  buildings' upper floors and nothing underneath. Shots, players and bots go through every arch and doorway.
- **New building pieces for every map:** the Segmental arch wall style and the Vaulted ceiling room option (a shallow
  barrel vault with stone ribs).
- **Collegiate Gothic** look for St. Jasper's (grey lannonstone, dressed limestone trim, granite setts, oak, slate), and
  a look for each Style Pack.
- Team tools: `content/setpieces/` (pieces and role packs) with `node tools/content/setpieces.mjs` in
  `pnpm content:check` and `pnpm content:rebuild`; the shared commands MapMaker will use (place, move, turn, mirror,
  delete, explode, save a selection as a piece).

**Pistols sit deep in the hand** (owner's report, 2026-11-05: "Looks as if their fingers are just pinching the grip")
- **First person, every pistol-class gun, every character** (full body and arms only): the shooting hand takes the
  grip deep in the palm, the web of the thumb high on the backstrap, the fingers wrapped round to the grip's far side
  and the index finger at the trigger; the support hand wraps round the shooting hand's fingers, its thumb forward
  along the frame. Before, each hand's palm went on the middle of the grip, so the knuckles stood 2-3 cm ahead of the
  front strap and the fingers closed round the trigger guard, and the support hand lay beside the grip, thumb up.
- **Guns held by the wrong spot**: the Machine Pistol was held by the end of its wire stock, 11 cm behind its grip, and
  the Freeze Ray inside its trigger guard; the Hand Cannon by its grip's front edge, the Flare Gun and the Grapple by
  the foot of their raked grips. Each is now held on its own grip, in first and third person (the Gilded and Pulse
  Pistols' points re-read too; the Machine Pistol sits 4 cm nearer the eye, so the hands are where the other
  pistols' are).
- **Third person**: a pistol sits by the middle of the hand's width (a Meshy hand's palm point can sit well toward a
  finger).
- Team tools: `view.hold.rake` (a pistol grip's lean, which the hands' knuckles follow); `__grips.pistol(...)` tunes the
  first-person hold live on the grip page; `__grips.drawn()` also says where each hand sits on the gun (`atR`, `atL`)
  and how far the shooting fingers wrap round the grip (`wrapR`).

**Far enemies drawn whole again** (owner's report, 2026-11-06: "I see enemy in distance not fully there, only feet")
- **Characters no longer lose their upper body**: after a fight, a character that left your view and came back (in a
  big match characters out of view sleep and wake when seen again) or a body reused for a respawn could be drawn as
  legs only, mostly far off and running. The shot and hit clips a fight keeps ready (paused, at no weight) were
  started again on waking; the engine's clip blending then divided zero by zero for the upper body's joints, and a
  far character, animated only every few frames, kept that pose (and the aim measurement it spoiled kept a running
  body's upper half gone until it next stood still). Waking now restarts only what sleep paused, a clip at no weight
  never joins a blend, and the animator never keeps a measurement that isn't a number.
- Team tools: a unit test of the blend, and the characters test now checks, in a 27-player match after a fight and a
  turn away and back, that every character past its low-detail switch draws each part's low-detail mesh and its whole
  body (drawn bounds near its full height, every vertex a number).

**Performance round 3: big open maps** (the owner's Shingle Point recording on an M1 Pro, 2026-11-05;
docs/PERF_96.md, "Performance round 3")
- **Big maps draw about half as much**: in a 49-player fight on Shingle Point's beach the frame now makes about 490 draws
  and looks at about 470 meshes (from 1,030 and 1,310); Market Town looks at about 300 meshes (from 510).
- **Props drawn in batches**: on maps with many copies of a prop (Shingle Point's trees, grass, flowers, crates), a
  model's copies are drawn in batches per 128 m square instead of one by one, with the same tints, levels of detail
  and shadows. Props that break or ride a mover are drawn as before; collision is unchanged.
- **Ladders, jump pads and bomb sites** are merged per square (Shingle Point's six ladders were 86 draws a frame).
- **Fog no longer draws the view twice**: on high graphics it reads the depth the ambient occlusion already writes
  (about 400 draws a frame fewer on Shingle Point).
- **Shadows kept while you look around**: the shadow cascades now stay put as you turn (they are centred on you) and
  are drawn again only after you have walked a few metres (a full turn drew them again 30 times in 24 frames; now 3).
- **Big matches**: a held gun and a pickup's model are one mesh each (they were three to five), team markers are drawn
  together per colour, blood splats as one batch.
- **No shader builds mid-match**: the guns and characters of the match are drawn once in view while the loading screen
  is up (out of sight if the game starts first), so every pass that will draw them builds its shaders then; so are
  your own first-person copy of each gun, a shot's tracer, parachutes and gliders, and water's splash drops (the
  owner's 55 s hitch on Shingle Point built 8 shader programs mid-fight).
- **HUD**: the minimap draws only the part of the map around you, from a ready image, and only when something on it
  moved (Shingle Point's minimap was most of the HUD's 0.7 ms).
- **Mass casualties**: a big blast's bodies start a few per frame (nearest first), small far bodies get the light
  ragdoll and bodies that have landed stop being simulated sooner. **Every body a blast kills flies with it**: when
  the starts were spread over several frames on a slow frame rate, the last bodies lost the blast's push and dropped
  where they stood (23 of 30 in a test on a slow machine; now none).
- Team tools: `?perfoff=propbatch,fogprepass` for comparisons; the physics test checks that every body a blast kills in
  view is thrown out and up (with screenshots before and after); unit tests for props keeping their flush and hung
  lifts in batches and for the one-mesh copies.

**Shingle Point: new assets, same battle** (owner, 2026-11-05: an asset refresh, layout and gameplay kept)
- **Landing craft, wrecks and hedgehogs** are real pieces now instead of grey blocks: four landing craft at the
  waterline, six rusted wrecks sunk in the sand and 46 Czech hedgehogs of riveted steel angles. The craft and wrecks
  block exactly what their blocks did (to the centimetre); a hedgehog blocks as its three beams, so a crouching
  player finds a little more cover on the beach.
- **Our own nature and props**: the beach's logs are squared obstacle timbers, the rowing boats wooden dories, the
  bluff's barriers sandbag stacks, the village's hay bales straw bales and its woodpiles timbers (they now stop
  rounds); trees are our oaks, bushes our shrubs (they hide you as before), wildflowers and wheat our meadow flowers
  and dry grass, rocks our boulders, rubble our pebbles; tall hedges, crates, lamp posts, carts and the crumbling
  walls come from our in-house, owned and CC0 packs. Breakable pieces stay breakable. The furniture indoors stays for
  now (it breaks; ours doesn't yet).
- The bunkers wear the Military Compound look (no more hazard stripes) and the machine-gun nests' walls burlap.
- **No more draws**: the new pieces, the box hedge and the hay cart are one material each (their colours painted on),
  so all copies of one share a draw call and each is one instance; over ten views of the map 3 % fewer draw calls and
  16 % fewer meshes than before.
- MapMaker's **Replace all** can keep a piece's length (rows of hedges stay closed) and turn the new pieces a quarter.

**CTF bots go for the flag; no bots standing about** (owner's reports, 2026-11-05/06: "no bots are actually going
for the flag, most just hang out and do little"; Diamond Park, "most of the team hung out in the tunnel/dugout
area"; Fernwood Moon, "why would some bots not be moving at all?"; docs/BOTS.md, "Capture the Flag" and "Standing
still")
- **Roles as the owner set them**: 2 defenders a team (3 on teams of 12 or more), everyone else attacks; the
  attackers nearest a carrier escort it home; anyone near their own flag when it's taken or dropped goes after it.
- **Attackers keep to the flag**: they no longer run off after noises or enemies that slipped away (unless within
  12 m), take cover only when hurt, fight on the move, sprint to the flag and spread over the map's routes. Carriers
  sprint home and shoot back at anyone close, and keep watch round their base while their own flag is away. A bot
  with only a pistol grabs a gun on its way. Out of the transport plane, bots come down where their role sends them
  (defenders by their own flag), open the canopy straight away and steer it in (Eagle Spires' attackers landed on the
  cliffs under the enemy flag).
- **A flag dropped into lava goes home at once**, as one lost over the void does (rule change, for players too:
  Cinder Foundry's lay in its lava pit all match, taken and dropped by one carrier after another).
- **Nobody stuck where they can't get out**: Diamond Park's dugouts (three spawn points a side; bots that spawned
  there never left: the roofs were too low over the steps at the dugout ends, so the dugouts were cut off from the
  bots' navmesh; raised 0.4 m in MapMaker), Capitol Mall's reflecting pool, a goal on a ledge, Fernwood Moon's
  Garrison spawning in its bunker with only the enemy's door on its way, doors that a crowd of bots opened and shut
  again, a vehicle parked in the way, a ladder left halfway up, a queue at a lift.
- **Holding a spot looks alive**: defenders, escorts and bots told to hold walk between places round their spot,
  watch the way the enemy comes, glance about and crouch; campers shift and peek; bots waiting for a lift look about.
- **Iron Compound's main gate opens again** (its buttons opened and shut it in the same press, for players too;
  fixed in MapMaker). **Fernwood Moon**: the bunker's reactor core moved half a metre so the Garrison can leave by
  its rear door. **Sandfall Colosseum**: a spawn point inside the stand's steps moved out of them. MapMaker and
  validate-map warn about rules on one event that undo each other, and about spawn points inside something solid.
- Team tools: `pnpm bot-report` (what every bot did and why it stood still, per map; before/after compare).
- Measured over every CTF map (44 maps, two five-minute matches each): captures 21 → 145, matches with a capture
  17 → 55 of 88, maps with a capture 13 → 31, flag takes 77 → 906; bots standing still out of a fight 17.9 → 5.6 %
  of their time, idle spells of 10 s and more 19 → 2.7 a match. Diamond Park: 0.5 → 1.5 captures and 2.5 → 19.5
  flag takes a match, idle 32.9 → 3.1 %. Team Deathmatch on Fernwood Moon: idle 23.0 → 7.6 %. Bot thinking at 96
  bots stays within its 2.5 ms a tick.

**Rounds go through arches, windows and holes** (owner's report, 2026-11-06: bullet holes in empty air inside a stone
arch and a ruined wall's window on Fogbound, and under a giant root on Fernwood Moon, with puffs in the air by the trees)
- **Openings are open**: arches, windows, holes, doorways, gates, the space under tables, beds, bridges, stalls and
  balconies, the inside of tents and boats and the wide gaps in fences (0.5 m and up: bars closer than that still stop
  rounds) no longer stop rounds or players. 134 props now collide with
  boxes that follow their model in 3D (voxel collision: the Quaternius ruins' arches and walls, the dungeon arch, the
  giant root, the Wild West balconies, gallows and wagons, the sci-fi trusses and frames, the skytrain, the armoured
  truck, the gantry crane, the fence gates, the hedge gate, the drawbridge, tables, bunks, stalls, siege engines and
  more); their stone, wood and metal still stop
  rounds as before (same materials, same thickness for penetration), and cover behind their solid parts still works.
  Players walk through arches and doorways tall enough, and bots path through them.
- **Trees and poles collide where their trunk is**: their column stood in the middle of their footprint, which a
  crown or an arm to one side moves off the trunk (birches 1.5 m off, the broadleaf trees 0.6 m, street lights 0.9 m),
  so rounds stopped in the air beside the tree and you could walk through the trunk. The column now stands on the
  trunk, as thick as it, follows a palm's or a leaning trunk's curve, and stops where a broadleaf tree forks
  (47 trees and poles). This was the Fernwood Moon screenshot: its broadleaf trees and pines, and the boxes round
  its mossy stumps and logs (up to 1.2 m off the stump), which now follow their shape too.
- **No walls of air over corner pieces**: corner and stair-corner pieces, round railings, sandbag nests, the pediment,
  the pyramidion and the burnt-out car no longer stand an invisible wall at their tallest height over their lower
  parts (26 props).
- **Breakable props with openings** (tents, fences, barriers, pipes, machines with windows) collide as their own
  shape too; a shot anywhere on one still damages it.
- Still filled, with the reason written down: under the long open stair flights (solid so they climb reliably), the
  airliner's and its boarding stairs' hand-built collision, the bucket-wheel excavator's lattice and one narrow gap
  under a city block. Glazed windows stop rounds on their glass, as before.
- Team tools: `collide: "voxel"` for props (docs/CONTENT_PIPELINE.md, "Prop collision"), with a box budget per prop;
  `pnpm content:check` now fails on a prop whose collision fills an opening without saying why
  (`tools/content/prop-openings.mjs`, which also lists the slack round props' outlines with `--slack`); a fixture test
  lists every prop whose collision changed.

**No flicker on props** (owner's report on Flatpack Depot, 2026-11-05: "significant flickering", "flicker when I look
around", on an Android phone; docs/LOOK.md, "No flicker: props")
- **Rugs, shelves, crates and boxes no longer fight the floor**: many props have flat faces in the floor's own plane
  (a rug whose cloth is its base, the double-sided bottoms of shelving, crates and freezers); the level is now drawn a
  hair behind whatever lies in its planes (a depth bias), so the prop always shows, at any range and on a phone. On
  every map: 4,915 such places over the 89 maps (298 on Flatpack Depot).
- **Props stacked flush on props** (a box on a crate, shelves back to back, rail lengths end over end: 754 places, 58
  on Flatpack Depot) are drawn a few millimetres apart, in the game and in MapMaker. Drawn only: collision is unchanged.
- **Glass no longer pops**: windows seen through other windows (the showroom over the warehouse) stayed hidden or
  showed depending on which glass was drawn first; glass now blends in any order.
- **Phones: speckled floors twinkle less when you turn** (terrazzo, gravel, carpet): at the phone's render scale each
  drawn pixel is shown 3-4 screen pixels wide, so the level's textures are taken a touch softer there (barely
  any on a desktop).
- Team tools: the z-fighting audit now checks props against the level and against each other on every map (none left);
  the props' contact faces are measured from the models (`tools/content/prop-contacts.mjs`, in `pnpm content:check`).

**Bigger pebbles, a red meadow flower, pictures in the Nature tab** (the owner's environment follow-ups, 2026-11-05)
- **Pebbles you can see**: our pebbles are now four rounded stones up to about half a metre across (1.2 m wide and
  0.3 m high at scale 1, near the Kenney stones they replaced; they were 0.8 × 0.13 m and vanished past a few metres),
  wherever the plants brush grows them and wherever they are placed. Still decoration: you walk through them.
- **Sunstone Crag**: its 36 pebble clusters (once Kenney stones) are grey again, as the stones were, so they stand out
  on the sand (set in MapMaker's inspector).
- **Red meadow flowers**: a red variant (a poppy) for our meadow flowers; Serene City's red flower is red again.
- **MapMaker**: grass, meadow flowers, fern, shrub, eelgrass and pebbles in Nature now show a picture like every
  other piece.

**Palms face the right way** (owner's report, 2026-11-05)
- **Hands no longer hold guns back to front**: on some characters the game read the back of the hand as the palm, so the shooting hand held the grip palm out and the support hand lay palm down on the handguard (the new Hyena Warrior, Honest Abe and others). Which side of a hand is the palm now comes from the hand's own joints (a right hand and a left hand are mirror images: the knuckles across the fingers say which side the palm is), in third person, first person, Character Select and on creatures.
- **Snikkit's hands** are three quarters of their old size (they were longer than his forearms) and sit deeper on the grip; the **Hyena Warrior's** left paw now closes round the handguard.
- Team tools: the grip audit flags palms facing the wrong way (`palm`), `__grips.palms()` shows how each palm was read, and the characters test checks that shooting palms face in and support palms face up.
**Performance round 2: big fights on a laptop** (the owner's second M1 Pro recording of Market Town, 2026-11-05;
docs/PERF_96.md, "Performance round 2")
- **Shadows cached**: the level, terrain and props are drawn into each shadow cascade only when that cascade moves
  (past a margin round the view, about every half second, or when they change); every other frame the cascade starts
  from that copy and only what moves (characters, guns, pickups) is drawn on top. Doors and gates join the cached part
  once they have stood still for a second. Shadow draws a frame about halved again. WebGL2; WebGPU as before.
- **Level drawn in a few draws**: on WebGL2 the level's and terrain's surfaces (one draw each, 34 meshes on Market
  Town) are merged into a few meshes over shared array textures, with each surface's texture, tint and shine kept per
  vertex: the same look, collision unchanged. On every map.
- **Far characters animate less often**: 20 Hz at 15-35 m (was 30), 12 Hz at 35-70 m (was 15), 8 Hz beyond (was 10);
  past 35 m the arms keep the last full grip's pose instead of being solved afresh. Creatures' clips now step by
  distance too (only their state machine did), and not at all out of view.
- **Cheaper bookkeeping**: stopping a clip and removing a mesh no longer search the scene's 8,000 running animations;
  each frame only the meshes switched on are looked at (about a third of a big match's 3,300); the level's and props'
  materials are frozen once settled.
**MapMaker: see where you can build** (the owner's request, 2026-11-05)
- **The grid follows you**: instead of a fixed patch round the centre of the map, the level grid covers the cells round where the camera looks, fades out at its edge and draws every 4th line stronger; it widens as you fly higher.
- **Two outlines, always shown**: the **playable boundary** (orange: the map's boundary, or its terrain's edge when it has none) and the **build limit** (white, dashed: 256 cells, about 2 km, from the centre and 16 levels up or down), where placement stops. Both show through hills and buildings.
- **The scenery zone**: between the two, a hatched band just outside the boundary and a label ("Scenery zone · building here is fine") mark it, since scenery there blends the map into the world round it. The status bar names the zone under the pointer.
- **Full grid** (top bar, next to Grid) shows the grid over the whole build area on demand.
- A piece refused at the edge now says it is **past the build limit**; the camera can fly out that far.

**MapMaker: floors over tall pieces** (the owner's report, 2026-11-05)
- **A floor or ceiling over a piece that stands two or more levels tall**: such a piece (Triumphal Arch, Hypostyle Hall, Temple Pylon, Tall Room, Arena Seating, City Wall…) holds its cell on its upper levels too, so nothing could be placed there. Now a **Platform** placed on that cell becomes the piece's own floor there, or select the piece and tick **Floor on Level N** under *Upper floors* in the inspector (its whole footprint). A full floor slab you can stand and build on; what rises through it (columns, arches) stays. Not on stairs, ramps and towers (their upper level is the way up) or model buildings. Map format v26 (`upperFloors` on tiles; older maps load as they were).
- **Refusals say what to do**: "Can't place" now names the piece and level in the way and what to do instead (a free cell, another level, move or delete it, or the floor above as above), instead of "overlaps another tile".

**Eleven new characters and a new tank** (Meshy models, 2026-11-05)
- **Ten new characters**: **Patches** (a hobo clown, Everyday Folk), **Tactical Soldier** (Soldiers), **Umpire** (Everyday Folk), **The Butcher** (Everyday Folk), **Old Timer** (Everyday Folk), **Bamboo** (a large panda, Animals), **Frost Viking** (large, Knights & Legends) **Imperial Guard** (an ancient Chinese soldier, Knights & Legends), **Goblin Warlord** (Knights & Legends) and **The Masked Figure** (Undead & Horror) join the roster, with their portraits: the shared clips, their own first-person arms, a far copy and their own hit shapes. Names are placeholders for the owner.
- **The Tank is a WWII tank now**: the owner's Meshy model replaces the Quaternius tank (kept as the fallback if it fails to load), 6.2 m long with a 1.2 m gun barrel, 19k triangles with a 5.6k far copy from 45 m and a baked normal map. Its turret turns and its barrel pitches with the cannon gunner's aim (the roof gun no longer moves it). Same collision box, health, handling and weapons; the driver now stands at the front left of the deck and both gunners on the turret roof.
- **Bill** (Everyday Folk) joins them: a grey-haired man in a patterned shirt and jeans ("T Pose on Green Screen", which is not the CRT Robot's model).
- **Goblins are small**: the Goblin Warlord is small now, as Goblin, Goblina and Snikkit already were (body, hit shapes, health and speed follow the size).
- **The Tank's collision box fits its hull**: 2.94 m wide instead of 4.2 m (shots and bodies no longer stop on air beside the tracks) and 6.12 m long; the seats, getting in and getting out are unchanged.
- **Characters keep Meshy's own finger rig where it's better** (`fixes.fingers`): a re-rigged download with whole finger chains now keeps its own finger joints and weights instead of having the fingers re-fitted from the mesh (the Tactical Soldier, Frost Viking and Goblin Warlord); a look the grip audit scored worse keeps the re-fit (The Butcher, Bill).
- **Licences**: this intake's new characters are recorded as Meshy Community models, CC0 per the owner (authors and post URLs to follow), instead of the owner's own.
- **New models for five characters** (names and ids kept, new portraits): the **Iron Knight** (now the dark "Iron Warden" armour), the **Hyena Warrior** (a gnoll warrior), **Barnaby Bruin** (a bear warrior), **Snikkit** (a mohawked goblin, still small) and **Giggles** (a tattered circus clown, still small); Giggles is back on the roster, since the old model's tearing at the waist is gone.
- **Re-rigged characters**: The Dapper, Croakley, the Field Medic Automaton, the Stealth Operative, the Beanie Alien, the Alien Biker, Customs Agent Zhao, Old King Halvard, King Aldric and the CRT Robot are rebuilt from Meshy's new rigs (the Beanie Alien holds its guns better; the others as well as before); Desert Ranger, Grandpa Chains, Grunt '68, Hazmat Joe, WWII Infantry, Big Bab and Freaky Frida keep their old builds, which held their guns better than the new rigs.
- **Briggs and Hollis leave the roster** (owner's call; files kept): a saved choice of either plays Grunt '68 or WWII Infantry.
- Vehicles now draw their far copy (a lower level of detail) past its distance; before, vehicle models stayed at full detail at any range.

**Our own pebbles, eelgrass and ferns everywhere** (the owner's answers on the procedural environment, 2026-11-05)
- **Pebbles and eelgrass of our own**: two new generated species, a cluster of small faceted stones (grey, and sandy on sand) and a clump of long swaying eelgrass ribbons (green and olive). The plants brush grows them on stony, gravel, snowy and sandy ground and in shallow water instead of Kenney's stones and the Meshy eelgrass, and the Rocks, Desert scrub and Water plants scatter brushes plant them.
- **Ferns hide you like the Kenney fern did**: our bracken fern now hides a player from bots as a bush does (crouch or lie down in one as tall as the old fern), so the Kenney fern and small bush leave MapMaker's palette; our fern and broadleaf shrub take their place there and in the Jungle, Undergrowth and Bushes brushes. Maps that place the old pieces still load them.
- **Maps updated**: the Kenney grass, ferns, flowers, low plants and stones placed by hand on nine maps are now our species, standing as tall as before (stones as pebbles of the same size): Backwoods Lodge (its teal tufts), Coldwater Gulch, Jungle Steps, Primeval Park, Serene City, Serpent Gorge, Shingle Point, St. Jasper's and Sunstone Crag. Where a fern or low plant was, you can now hide from bots by crouching or lying in it.
- **MapMaker: Replace all**: select a prop and its inspector offers "Replace all N <prop>" with any prop or species (and variant), keeping each one's place, facing and height (or its scale), bedded into the ground; one undo step. A retired piece suggests the species that replaced it.

**Our own grass and flowers, more real rock** (the owner's review of the procedural environment)
- **Meadows grow our own plants, on every map**: wherever the terrain's plants brush is painted (every level, thin to thick grass), the ground now grows the generated grass clump, new meadow flowers (white daisies, yellow buttercups, purple clover, on stems with leaves) and a bracken fern, with the generated shrub for bushes, instead of Kenney's toy-like grass, tulips and spiky plants. The same places as before; the grass at the density reviewed in the preview (a clump is a few blades, so a little over twice as many clumps as Kenney patches); fewer triangles; they sway in the wind. Pebbles and water plants are unchanged.
- **MapMaker**: the generated grass, flowers and fern are in Nature → Plants & Flowers and the "Flowers & grass" scatter brush plants them; Kenney's grass, flowers and low plant leave the palette (maps that use them still show them).
- **Boulders look like rock**: more and cleaner fracture faces with crisp edges (their collision follows the new shape: still full cover, about the same size), bedding grooves and chipped corners, darker cavities and paler worn edges, moss that sits on top and in hollows, warm and cool colour patches. Rock surfaces (boulders and cliffs) get a new stone picture with joints, grain, pits and lichen, drawn from all three sides in world space on Medium and High, so no two boulders repeat the same patch and faces never stretch it. Cliff faces gain jointed blocks up close (their collision is unchanged) and no longer show colour seams between panels.
- **Procedural environment budget**: maps get a budget of their own for environment species (4,000 placed, 3,000 that collide, 120 cliff panels, 24 variants), apart from the 1,500-prop budget, so the environment showcase validates clean.

**Busy fights run smoother** (docs/PERF_96.md, "Market Town on an M1 Pro")
- **Far characters cost less, even when frames are slow**: characters past 15 m animate every 2nd frame, past 35 m every 3rd and past 70 m every 4th (on top of the 30 / 15 / 10 Hz steps they had), in every match rather than only big ones, so a busy 25-40 fps fight no longer animates every character every frame; past 15 m their fingers keep the grip of their last full close. Nearby characters are unchanged.
- **Shots and hits in a firefight are cheap**: another player's repeated shots and hit flinches restart their clip instead of rebuilding it on every joint; past 35 m their recoil twitch is left out.
- **Shadows draw a third as many things**: the level, placed props and the border cast their shadows through a few merged meshes per area instead of one per material in every shadow cascade; pickups and held guns cast only near you, as small clutter does. Shadows look the same.
- **High-quality water** only redraws what is in or round it for its soft shore, instead of the whole view a second time.
- **Fewer respawn hitches**: at most one new character is built after each frame, and a body that has sunk away is kept and reused for the next player of that look instead of building a new one. Blood splats draw in one go.

**No more texture flicker**
- **Map surfaces stop flickering**: where two pieces' faces lay in the same plane (a floor slab's edge under the wall over it, wall runs meeting at corners, trim and facades flush with walls, floors over floors, a block level with a tile, the joints of curved walls) they fought for the same pixels and shimmered at grazing angles and range. Maps are now built so only one face draws there, by a fixed priority (floors on top, walls over slab edges, trim and style-pack pieces over what they dress), and hidden faces are dropped. Nothing else about the look changes, except that floor slab edges no longer show as dark bands at random cells on outside walls. Collision is unchanged. A test checks every map in maps/ for overlaps left (none).
- **MapMaker**: a warning when a block's face lies in the same plane as another piece's in a different look (only one shows), and **Overlaps** in the top bar highlights those places.
- **WebGPU** (`?renderer=webgpu`) gets a float depth buffer with reverse depth, for precise depth at any range.

**Procedural environment, Phase 1 (preview, behind `?env=1`)**
- **Six generated species to review**: an oak, a tall pine, a broadleaf shrub, a grass clump, an angular boulder and a cliff face, each with a material variant (autumn oak and shrub, snow pine and cliff, mossy boulder, dry grass). They are generated in code from seeds by `pnpm content:environment` (owned; no downloads, no AI): branching trunks and limbs with root flare and leaf-cluster cards, whorled pines with needle sprays, fractured boulders with worn edges and strata, cliff panels that butt seamlessly; levels of detail and a two-card stand-in for the distance; one shared bark, rock and leaf picture set.
- **Collision that matches what you see**: a tree's trunk stops everything (heavy wood, full cover) and its thick limbs stop shots and sight overhead, but rounds pass through its crown; boulders collide as their own shape, cliffs as their face; shrubs hide you from bots as bushes do and stop nothing; grass is decoration only. Bots walk round trunks, boulders and cliffs, not through them, and straight through grass. The same colliders on every host and client.
- **A new renderer behind `?env=1`**: species drawn as thin instances in 64 m batches with distance levels of detail, wind (vertex shader, WebGL2 and WebGPU) and the terrain's painted grass grown as the generated clump. Without the flag the species still draw, as ordinary props. MapMaker with `?env=1`: an Environment (preview) group in Nature, procedural forest, shrub and boulder scatter brushes, and a Variant choice in the inspector.
- **`?envlab`**: every species at eye height next to the Kenney and Quaternius pieces it would replace, with level of detail, wireframe, collider, wind and tier toggles. `maps/env_showcase.json` (a 200 m forest made in MapMaker; retired, never offered) for play tests and performance runs. The owner reviews the slice before Phase 2.

**Surface types**
- **Trees, bushes and boulders shoot and look like what they are**: one shared list of surface types (content/surface-types.json) gives each surface its ballistic class and its impact, so the server and the client agree. Tree trunks, stumps and logs are bark: still full cover (a new heavy-wood class; no ricochet), now with splinters and a wood knock instead of stone dust. Bushes are foliage (pass-through, still hide you from bots), no longer "metal" (read from "bus"); `tree_plateau` no longer "metal" (from "plate"); boulders and cliffs are rock (stone) instead of concrete. Rounds now sound like what they hit (wood, metal, soft ground, glass). Props and library materials can name their surface; nothing else changed (a fixture test proves it).

**Hitboxes, character stats and random characters**
- **Every character is hit where it is drawn**: shots test each look's own head sphere, torso, thighs, shins and (where they stick out) arms, measured from its model standing, crouching and prone, instead of one 0.8 m-wide capsule for everyone. A head shot is the head sphere (no fixed 0.32 m head band, a third of a small character's height), legs are the leg shapes; small and thin characters are still a little harder to hit, broad ones easier. Every shape has a generous margin so overall hit rates and time to kill stay where they were. Lag compensation, bullets in flight, rockets, spears and sentries use the same shapes; melee keeps its forgiving reach. Bots aim at the real head and chest. Creatures are hit as drawn (no more player-sized capsule on a puglin or a scolitex). docs/CHARACTERS.md, "Hitboxes".
- **Show hitboxes** (Options → Display, on a dev server or a test build; or `?hitboxes=1`), and Hitboxes, Crouch and Prone buttons in the character viewer: every body's shapes over it, with the margin as a faint shell.
- **Character stats**: a character may have its own health, speed, size, damage, stamina, jump, melee strength and armor (`stats` in its manifest; the Workbench's new Characters collection). One without them plays its size, so nothing has changed yet. Character Select shows them as bars. New match setting **Character stats** (On / Off), in match setup and the host rules.
- **Random characters**: a new match setting (Off by default): everyone, players and bots, plays a random character from the roster each life.
- **Wealthy Otter and Shade leave the roster** (their source models weren't in a T-pose, so their hands can't be fixed): a saved choice of either plays Brass Hare or Lancer Mei; the otter NPC keeps its model.
**Look: less like a toy** (docs/LOOK.md)
- **A calmer, filmic grade for the world**: matches and MapMaker use ACES tone mapping at a lower exposure with firmer contrast and colour curves that take the edge off saturated paint, so whites stop glowing and candy colours settle; a little less sky fill and more sun, a darker ground bounce and tighter shadow bias, so shadows meet what casts them; stronger, tighter ambient occlusion on high. No cost on low or medium; the same on WebGPU and WebGL2. The menu, Character Select and the HUD keep their look.
- **Real surfaces on man-made Kenney props**: crates, furniture, shelving, machinery, castle walls, trains and street furniture now show wood grain, painted and bare metal, concrete, stone, fabric, plastic, cardboard and glass, with a little wear and grime, while keeping their colours. Natural pieces (trees, plants, rocks) are unchanged. Barrels, the powder keg, bottle, bucket, anvil, lantern, candles, shopping cart, oak barrel and fridge are closer to real-world size. On low graphics the surface detail is left off.
**Snowmobile**
- **The Snow Sled is a snowmobile now**: "Snowmobile" by roygbpjyt (Meshy Community, CC0) replaces the toy-like Kenney sled, 3.0 m long with skis, track, handlebars and windscreen (20k triangles, a 5k one from 40 m). The driver and passenger sit astride its saddle (new seat `straddle`), feet in the footwells; collision box and cockpit view refitted. Handling unchanged.

**Performance tools and big-match fixes**
- **The F3 overlay splits each frame by system**: rendering (main pass, shadow maps, post-processing), characters (animation, skinning), effects, ragdolls, prop flames, HUD and network, with how many characters were animated and skinned, ragdolls awake and lasting effects drawn. Copy performance report includes the same split.
- **Record performance** (Pause → Settings): records a whole match, each second's split plus a snapshot of every hitch (where you were, what was in view, your settings, the server's tick), and downloads it as a file when you stop. `tools/perf/compare.mjs` summarises one recording or compares two. Nothing is uploaded.
- **Capture 10 s trace** (same menu): marks every system's time for a Chrome DevTools Performance recording and downloads a trace file that ui.perfetto.dev opens. How to use all three: docs/PERF_TOOLS.md.
- **Host Service**: the tick split (bot think, perceive, path, aim; simulation; snapshot building), snapshot size per player and ticks over budget show on the /host page and the launcher; slow ticks are written to `logs/perf-spikes.log`.
- **Busy matches draw less**: only the nearest 12 characters in view cast shadows (and anyone within 10 m), small clutter (grass, wheat, flowers, small rocks) casts shadows only within 15 m, characters 15–35 m away animate at 30 Hz, and in crowds characters switch to their low-detail model at 12.6 m instead of 18 m. Nothing changes close to you.
- **No stall on the first sight of an effect or a character**: the loading screen now builds the shaders for every character in the match and every effect the map can play.

**Loading**
- **The menu's first download is about a fifth smaller** (837 to 649 kB gzipped): MapMaker's building pieces, the prop table and the map checks now load with the first map that is drawn, opened or played, not before the menu. The game, maps and MapMaker work as before.

**Maps**
- **MapMaker: the airliner and its cabin kit** (category Airliner Cabin): the widebody shell (doors open, walkable wings) and fuselage sections that snap together inside it: the nose and flight deck, door, straight, short, over-wing and tail sections; economy triple and pair seats, business suites, pilot seats, overhead bins, a galley, a lavatory, a cabin divider and boarding stairs.
- **Map reworks from the owner's review** (made in MapMaker):
  - **Runway Nine**: Flight 9 is a real widebody now, the owner's white airliner, standing at gate 9 with a full cabin you walk through. Board by the jet bridge from the gate lounge, by the stair trucks at the front right and rear left doors, or climb the ladders onto the wings and duck in at the over-wing exits. Inside: the flight deck behind its windscreen, business suites, two aisles of economy, a galley, lavatories and the rear galley. Cargo containers, crates and barriers give cover round the plane. The bomb sites are the flight deck door and the mid-cabin galley.
  - **Step Temple** is a stepped sun temple in carved stone: an inlaid court with cover, roofed galleries, and outside on each side a broad stair to a terrace with a shrine (armour) and an arch into the galleries. The owner's temple statues, fire bowls, banners and braziers; ammo matched to each wing's weapon; the spear for the laser rifle.
  - **Verdant Ziggurat**: the jungle closes in over ruined walls, and there is more mist. A stone bridge and stepping stones cross the river, a zipline runs from the giant tree to the temple, and a watch tower stands in the south-east. Mayan guardians stand at the gateway and Overgrown Ruins fill the side courts. Grapples at both ends.
  - **Dustwater** is a fuller frontier town in red-rock country. It gains a hotel, a gunsmith, a barber, an assay office, a graveyard and the gallows, and each building has its own boards, brick or plaster. A stagecoach, wagons and troughs give cover along the street. Red Rock Spires mesas, low rises and desert scrub fill the plain. Revolvers at each end of town.
  - **Bottling Plant** has roofs now: concrete over the corridors, corrugated steel over the tank hall, a glass skylight over the atrium. The black-and-yellow stripes are gone (steel, brick, painted steel). Chemical drums and an acid spill in the tank hall.
  - **Concrete Annex**: each part of the works has its own materials, so the hangars, hall, tunnels and corridors tell apart, and the hazard stripes are gone. The owner's shipping containers and crates fill the hangars, and a flame jet runs in the tunnels.
  - **Dune Harbor**: real domes instead of stacked slabs, the cantina and trading house in blue tiles; the market in the Desert City kit and the owner's stalls, well and raider buggies.
  - **Coldwater Gulch**: one family of mossy rock instead of five mismatched ones, bedded into the slopes.
  - **Fogbound**: no-man's land is shelled (craters, mud in the deepest), with knocked-out vehicles out in it, a ruined farm on each flank, more shattered trees and a stormy sky.
  - **Citadel**: a town under the castle. Through a new gate and down the hill are a market square with a fountain and stalls, houses, a smithy, a bell tower and a watchtower, with spawns and pickups down there.
  - **Eagle Spires**: ziplines from the four flank spires down into the valley, low walls for cover on the mesas and the summit, boulders across the valley floor, and snow-capped tops.
  - **Express Lobby**: a sky bridge across the atrium on every floor (alternating ends, glass rails). Cars, bins, benches and kiosks fill the street.
  - **Gallows Yard**: the gallows itself on the central platform, fire bowls for the crystal baskets, weeping angels, sarcophagi, a mistier night.
  - **Sandgate**: in the Desert City style. Ashlar and plaster fronts, roofs and domes, market dressing and a desert sky; same layout.
  - **Sandfall Colosseum**: a gladiator school by Embers' gate, a market by Tide's forum, cypress avenues, and broken columns on the arena sand.
  - **Capitol Mall** no longer feels strange: smooth domes (white on the capitol, copper green on the museum) instead of stacked slabs, Ionic columns on the memorial and the capitol porticos, broad oaks and birches for the blocky trees, a row of historic buildings along each side lawn, a security cordon round the obelisk (barriers, sandbags, a burnt-out car and an armoured truck on the drive), marble capitol chambers and a sunset sky.
  - **Capitol Mall, domes and roofs**: the capitol's white dome now stands on a drum ringed by a colonnade, with an attic and a lantern, and the museum's copper-green dome on a limestone drum with windows: no more skirt of stacked slabs round them, and from the rotunda below you see the dome's ceiling. The capitol roofs are marble (the four corner chambers' were black from above), the museum's travertine; proper pediments over the porticos and a pointed cap on the monument.
  - **Atomic Court**: the block-built bus, truck and cars are real vehicles now (a delivery truck, a burnt-out car, a pickup, a flatbed, family cars), and the yards are a suburb: picket fences, box hedges, swing sets, slides, trampolines, barbecues, mailboxes and hydrants to fight round. A little furniture inside, golden hour.
  - **Backwoods Lodge**: smooth dirt trails and a gravel road instead of stair-stepped painted ground; the attackers start from a camp (campfire, tents, torches, a pickup); rocks and logs along the creek, a cart and a woodpile in the yard.
  - **St. Jasper's**: better paths. The dark flagstone walks are lighter, wider cobbled walks, and five new walks with lantern posts cross the two bases' lawns (to the flagpole, the roads, the barracks and the hall on the slope).
  - **Iron Compound**: a third way in, a barricaded breach in the west wall you shoot open; a container yard, a motor pool and a stores row inside; cover in front of the raiders' spawns and wrecks in no-man's land; deathmatch spawns inside the walls; burn barrels and a sunset.
- **New props: Capitol Dome, Copper Dome, Pediment** (MapMaker → Imperial Arena) **and Pyramidion** (→ Sands of Egypt): a capitol dome on a colonnaded drum, a weathered-copper dome on a windowed drum (both lined inside and open below, for a rotunda), a classical pediment for a portico and a gilded cap for an obelisk or monument.
- **MapMaker: paint a roof's top on its own.** A room with a roof (Ceiling: Roof, skylight or beams) has a **Roof** surface in the inspector, and the Paint tool paints it when you click the roof. Until it is painted it looks like the room's floor, as before, so a carpeted room no longer needs a carpet roof.
- **New prop: Burn Barrel** (MapMaker → Military): an oil drum burning scrap wood, with a real flame.
- **New props: Plaster Dome and Blue Tiled Dome** (MapMaker → Desert City): round roofs for desert houses, 5 m across, Scale for any size.
- **Five maps removed, three more retired** (owner's review of 3 Nov): After Hours, Clockwork, Fallout Lane, Ridge Camp and Stonewatch Keep are deleted with their pictures; Blackout, Cedar Lane and Glacier Line stay only as test fixtures (retired: no menu, playlist or host picker offers them).
- **Better automatic map pictures**: the capture tool now aims at the busy area (spawns, pickups, objectives) and can take a three-quarter aerial view framed to it, so Citadel, Silo Complex and Step Temple show their layout instead of a wall or empty ground; map plans crop tighter to what is built.

**Effects (the owner's purchased Binbun FX packs)**
- **Lightning looks like lightning.** The Arc Caster's chain, the Arc Turret's violet lock and electric fences now throw crackling bolts (Electric FX) along each jump with a burst where they land, instead of thin jagged lines; a shock trap going off crackles. The Arc Turret's wind-up is a ball of violet lightning over its orb (same size and timing as before). Damage, timing and range are unchanged.
- **Fire burns.** Burning patches (molotovs, the flamethrower, flares, lit oil), burning vehicles and smouldering wrecks, flares and flame traps carry stylised flames (Flame FX) in place of the orange cones and puffs.
- **Gas and smoke.** Toxic gas rolls as a glowing green cloud over its (now fainter) dome, and badly damaged, burning or wrecked vehicles trail a column of pack smoke (Poison VFX, Smoke VFX).
- **Fire props burn too.** Braziers, fire bowls, hanging braziers, temple altars, fire stands, the forge, wall torches, torch stands, campfires, wood fires, the writing desk's candle and the graveyard lantern now carry Flame FX flames in place of the models' simple flame shapes. Torches and candles use the pack's smaller candle flame; on maps full of torches only the nearest are drawn, after every fire that matters in a fight.
- Low graphics plays fewer of these at once (and thinner fires); far away, or when many are going, the old plain look stands in. On low graphics fire props keep their own flames.

**Pickups and props**
- **Large health has its own model**: a battered medical bag with a red cross, in place of the bigger copy of the small medkit. It heals the same as before (50, back in 25 s); small health keeps the medkit.
- **Rifle rounds have a model**: an olive ammo box instead of the striped block. The other ammo pickups (general ammo, light rounds, shells, sniper rounds, explosives, energy cells, fuel and chem canisters) keep the striped block in their colour.
- **New prop: WWII Ammo Crate** (MapMaker → Crates & Barrels, and the Military style pack): two stacked wooden ammo crates, 0.9 m tall. It blocks players and shots and breaks like the other crates.

**Characters**
- **Hands, look by look (skin weights)**: Zombie Soldier A's right hand no longer grows a long needle on a gun; the Iron Knight's tabard no longer tears open between his legs as he stands, runs or strafes, and his gauntlet's fingers no longer tear apart; the Hyena Warrior's right paw closes round the grip instead of hanging under it; bots in the Imp's skin hold a rifle's handguard from below with the left claw instead of holding it above, claws up.
- **Better grips, look by look** (owner's list of 3 Nov): the support hand now sits under the pistol and wraps the shooting hand instead of hanging open below it on 27 characters (Desert Ranger, Grunt '68, Luther Vanguard, Space Marine, Stealth Operative, Virtua Soldier, WWII Infantry, Anoobys, Honest Abe, Iron Knight, Shade, Customs Agent Zhao, Bonejack, Gorgle, Mummy Bot, Punkin, Shambler, Big Bab, Croakley, Greyfang, Hyena Warrior, Seetah, Wealthy Otter, Alien Biker, Beanie Alien, Botboy, Emerald Robot), and many hold the rifle's grip further back. Santa and Zombie Soldier A hold the rifle out at the shoulder instead of in front of the face. Each is its own manifest setting (`fixes.grip`); nothing shared changed.
- **Barnaby, Slugger and Rusty Mech rebuilt** with their correct surface detail (the cap's logo, the visor's lights and panel lines show as modelled).
- **Cleaner faces on fifteen characters** (Biker Gang Girl, Cal, WWII Infantry, Sgt. Mackie, Stealth Operative, Thornweaver, Lancer Mei, Rourke, Elder Tomo, Grandpa Chains, Dog Tag Doyle, Rattles, Count Bonesworth, Grinning Gus, Pemberton). Faces built from low-poly downloads shaded in flat facets (their smooth shading was read upside down), and the model cut laid triangles across the texture's seams, which drew dark and pale wedges over eyes and noses. Rattles' skull no longer follows his collarbones when he raises the gun.
- **Off the roster:** Vampire, The Hollow Visitor, Dust Trooper, Goblin, Rotter and Giggles (Rotter and Giggles tore open at the sides). A saved choice of one plays Count Bonesworth, The Visitor, Desert Ranger, Goblina, Shambler or Punkin. Goblin NPCs keep their look. The Imp and the Puglin are no longer offered in Character Select; they stay NPCs and bot looks.
- **Character Select shows each body at its size**: small characters (Goblina, the Space Marine and the rest) stand at 1.40 m and large ones at 2.12 m, as a match draws them, instead of everyone at 1.80 m. The Imp's portrait is framed on its head and shoulders like the others.
- **Honest Abe is large** (gameplay): 2.12 m tall, speed ×0.94, 115 health, and a bigger hit box, like the other large characters.
- **Goblina looks up**: her head no longer hangs down over the gun.
- **Shooting shoulder no longer tucked in** with a rifle: the body turns less side-on (0.22 rad, was 0.45), the stock sits 4 cm inside the shoulder (was 7) and the shooting elbow comes out to the side, so the right shoulder and arm stand out from the chest instead of running along it (owner's note on Santa and Zombie Soldier A; every character). Aim, recoil and hit boxes are unchanged.
- **Faces closer to their models**: Grinning Gus's skull is glossy black chrome and Dog Tag Doyle's helmet and skull smooth and glossy, as modelled (their builds kept one matte finish and dropped the model's metal/roughness map); Cal, Sgt. Mackie and Elder Tomo lose the dark wedges and lines across their faces (the rebuilt surface's shading was read upside down); Biker Gang Girl loses the pale wedge down her nose (her model is used uncut with its own shading map).

**Infrastructure**
- Faster CI: a commit whose code matches one already green on a check branch (only docs differ) isn't tested again; `tools/ci/train.mjs` lands several green branches as one candidate; a change to the match renderer or a content manifest runs only the browser tests that exercise it.
- CI rounds in about 9 minutes instead of 36: browser tests packed into up to 16 runners by measured time (refreshed by CI), the character checks in three parts, unit tests and perf checks side by side, and the browser tour of every map nightly only. Every change to shared, map or content code checks every map headless (loads, builds, 90 ticks with bots), and the new test map `test_coverage` (hidden from the map lists; MapMaker's Map properties: Test map) holds one of every tile, wall style, prop pack, pickup kind, vehicle, liquid, path, logic piece and mode marker.
- Pickups are data: health, armour, ammo, throwables, weapon pickups, powerups and the other pickup items (amounts, respawn times, bot value) and the pickup rules (armour cap and absorption, powerup multiples, pickup reach) live in `content/pickups.json` and show in the Workbench. Nothing plays differently.
- Surface materials are data: every library material (name, palette group, pattern or scanned texture, colours, tiling, shine, glow), the themes (each surface's default material and tint, the sky colour) and the tint swatches live in `content/materials.json` and show in the Workbench. Nothing looks different.
- The core building kit is data: every core tile (rooms, corridors, stairs, platforms, open ground, buildings, curves, the city and Orbital/Neon pieces: cells, ports, default walls and the parts each is built from) and every wall style (doorways, windows, half walls, railings, arches, fences, bars, shutters: what collides, the trim, the window openings) live in `content/tiles/` and show in the Workbench. Every map builds exactly as before.

## 0.7.0 (2026-11-03)

**Turrets, weapons and props**
- **New: the Arc Turret** (MapMaker → Vehicles → Turrets & Sentries). An auto-turret with a tell: when it sees an enemy within 22 m it winds up for 0.75 s (it glows brighter, a violet ball grows over the gun and you hear a warning), then locks an energy arc onto them that never misses (5 damage ten times a second) and jumps to one enemy next to them for half. Break its line of sight or get out of its reach and it lets go; the next lock needs the whole wind-up again. A lock lasts 2 s at most (100 damage), then it vents for 1.25 s. Slower to kill than the Sentry Gun (about 2.65 s in the open against 1.6 s), never in an instant. Bots shoot it like the Sentry Gun. It wears the Rocket Turret's cannon in its own energy colour. MapMaker warns when one stands within 12 m of a spawn it would shoot at. It isn't on any official map yet.
- **The Singularity Cannon has a new model**: a heavy plasma blaster with the cannon's purple glow in its panels and muzzle ring, held by its rear grip with the other hand under the front. It works exactly as before.
- **New prop: Mossy Rock Spire** (Rocks & Wood), a 2.4 m stack of mossy boulders. Like the other rocks it beds into the ground, leans with the slope and blocks players and shots.

**Bots**
- **Teammate bots stay in your vehicle when you drive off.** They used to get out about a second after you set off (a "parked" check that read any moving vehicle as parked). They now ride along, shooting from their seats, and get out when it's on fire or about to blow, or once you've parked a while. A bot driver going round in circles somewhere it can't drive out of gives up instead of taking its riders round and round.
- **Squads push.** Tactical squads with a team leader no longer stand at their spawn walking into a wall for a pickup they can't reach (a bot now gives up on such a pickup for a while), go back to the squad's goal after grabbing something instead of wandering off on their own, and keep heading for a far goal instead of swapping goals every half minute. On Shingle Point the assault side now stands about 12 % of the time out of a fight instead of 28 %.

**Maps**
- **Roads that overlap no longer flicker through each other in jagged patches.** Where two drawn paths cover the same ground (Iron Maw's pale concrete crusher apron laid over the brown rim haul road, a spur joining a road), the later path in the map's list now lies cleanly on top; before, both sat at the same height and the depth buffer picked a winner pixel by pixel, which read as hard-edged snow patches on dirt.
- Ceiling lights hang from the ceiling: a ceiling panel, strip light, hanging bulb or chandelier light placed a little under a ceiling is drawn fastened to it (the bulb's cord and the chandelier's chain reach up), and chandeliers and other hung props are drawn with their top against the ceiling over them. On St. Jasper's every ceiling panel floated half a metre under its ceiling and the chapel's chandeliers a metre under the roof. Every map, in the game and in MapMaker.
- Props stay on the ground beside walks and roads: MapMaker beds props on the map's ground, and the game lays the paths into that ground when the map loads, so a bush or lamp post by a walk could end up sunk into it or standing off it. They now follow the ground as played (in MapMaker too).
- St. Jasper's: a stray glowing panel off a fourth-floor window is gone, and the north-south hall's ground floor reaches its south wall (grass showed along its edge).
- **St. Jasper's: the east-west hall is built to the top.** Its north wall rose to 16 m over a roof at 8 m, a two-storey screen with sky through its windows. The hall now has a 3rd and 4th storey like the north-south hall it joins: floors at 8 and 12 m, south and end walls with windows up to 16 m, the roof and its battlements on top. Stairs carry on up from the hall's own stairwell (turning back at each floor), and a doorway on each new floor leads onto the north-south hall's stair landings, so the floors connect both ways. Inside: bunks, dressers and long tables for cover, three ceiling lights a floor, rifle ammo on the 3rd, and on the 4th a marksman rifle by the window over the courtyard (the east side's answer to the one upstairs in Ravelstone) and a small health. The wide openings over the courtyard got sills.
- St. Jasper's: the chapel's ten wall banners are cloth (Canvas, in their colours) instead of the glowing striped Light Panel.

**Ragdolls**
- **Bodies no longer fold in impossible ways.** A ragdoll's joints were free: knees and elbows bent backwards, thighs swung up behind the back, heads and arms twisted round, so corpses (whole-body characters and creatures most of all) came to rest with limbs pointing up or splayed and twisted. Every joint now moves like a body's: knees and elbows fold one way only, hips swing forward a long way and back a little, shoulders cover the arm's reach, the neck nods and turns but never round. The limits are worked out from each body's own pose at death, so they hold for every character, modular or whole-body, small or large, the rolling Baseball Robot included. No extra cost (bodies settle sooner).

**Characters**
- **Giggles, Dust Trooper, Goblina and Luther Vanguard look right in every pose.** Long strands and sheets ran from their hands and sleeves down to their hips (Giggles' and the Dust Trooper's "sleeve spikes", threads from Vanguard's fingertips, Goblina's hands smeared into flaps), and swung about whenever they held a gun or ran. Their models stood with their arms down and hands on their hips, and the skin there was tied to both the arm and the hip; it is now cleaned before the arms are raised, so hands are hands again (they also close round the gun better). Vanguard is rigged afresh with his shoulders and elbows set by hand.

**New characters**
- **Seetah J. Chloth** (Animals): the owner's cheetah/sloth hybrid. Fastest cat alive, for about four seconds a day; bots wearing him take cat names.
- **Biker Gang Girl** (Everyday Folk), **The Hollow Visitor** (Creatures & Machines; a grey alien in a worn sweater, not The Visitor) and **Fearsome Undead** (Undead & Horror): the three models the shared shooting clips came from, now playable themselves. They move on those clips like everyone else; bots wearing them take gangster, alien and undead names.
- **Emerald Robot** (Creatures & Machines), **Space Marine** (Soldiers; a short green alien in a red uniform, small) and **Spiked Skeleton Biker** (Undead & Horror): three more of the owner's rigged models, on the same shooting clips; bots wearing them take robot, soldier and undead names.

**Third person: shooting while moving**
- **Strafing no longer twists the body off the gun.** Strafing turns the hips and legs toward where you go and the shoulders back onto the aim; the shoulders were turned the wrong way, so a strafe (or a bot dodging while it fires) wound the chest about 140° away from the gun while the arms wrapped round to it. Now the chest stays square to the aim whichever way you move, for every character, players, bots and remote players alike. The fix (turns about world axes through the mirrored skeleton) also puts the hit flinch, the kick and the seated legs the way they were meant to go.
- **Aiming in third person: your gun points at what the crosshair is on.** Your rounds already went there (since 0.6.1), but the gun pointed along the view beside it, so aiming down the sights magnified the gap between the barrel and the target. Now the gun and shoulders turn onto the point the rounds go to. First person is unchanged.

**Everyone moves with authored clips while armed**
- **Every walking character now runs, strafes and backs up while shooting on authored animation clips** instead of the generated animation: modular characters, every whole-body character, Designer looks and characters added later, with nothing to set per character. Running while firing has its own upper body (a running shot), which takes over from the walking shot as the legs speed up; backing up uses a backward shooting walk with longer strides at full speed. Crouch, prone, jumps, seats, unarmed movement and first person are unchanged. The rolling Baseball Robot keeps its glide.
- The clips come from three rigged downloads (CC0 models the owner rigged and animated on Meshy; four were measured), each clip from whichever download fits the game's skeleton best, in one shared 103 KB file loaded once. WWII Infantry moves with the shared set too (it has a running shot his own download lacks).
- New: **clip retargeting** (tools/content/clip-set.mjs). Clips made on a Meshy auto-rig are turned into clips on the game's own skeleton (rest pose compensated bone by bone, root motion stripped, scaled to the rig's legs, each clip's walking speed measured from its planted foot). A character can name another clip set or opt out (`clips` in its manifest, with the reason).

## 0.6.1 (2026-11-01)

**New characters (batch 3)**
- Fifteen new characters: **Orange Suit Engineer** and **Coffee Brown** (Everyday Folk), **Gas Mask Engineer**, **Stealth Operative** and **WWII Infantry** (Soldiers), **Mummy Bot**, **Pharaoh Mummy Warrior** and **Vampire** (Undead & Horror), **CRT Robot**, **Field Medic Automaton** (a large one), **Alien Biker**, **Pink Mantis**, **Alien Encounter** and **Beanie Alien** (both small) and the **Baseball Robot** (Creatures & Machines).
- The Baseball Robot has no feet: he **rolls** on his ball. No walk cycle: he glides, leaning into his speed and into his turns, and still holds and fires every gun. (Any character can be made to roll: `locomotion: roll` in its manifest.)
- **The Dapper** is rebuilt from the owner's new model: a sharper face, a bowler hat, real hands on the gun. **Rusty Mech** keeps more of its shape (16k → 18k triangles).

**Gunplay**
- **Third person: your rounds go where the crosshair points.** The camera sits over your shoulder, above and behind your eyes; rounds used to leave your eyes along the view, so crouched behind low cover you could see a target over it while your rounds hit the cover (and up close they landed beside the crosshair). Now they go from your eyes to what the crosshair is on. They still start at your eyes, so cover in front of you stops them as before. First person is unchanged.

**Characters (the owner's Roster Board)**
- Fourteen of the original modular characters leave Character Select and the bot rotation (Huntress, Bulwark, Scout, Farmhand, Tracker, Pathfinder, Drifter, Wayfarer, Brawler, Commando, Frost, Operative, Medic, Sentinel), and Ivory Rustwalker with them. A saved profile, bot set or map that still names one plays its closest kept character.
- Renamed: Ashwalker is now **Shaka Mpande**, Dale is **Cal**, Hector is **Bill the Barbarian**, Saint Nick is **Santa**, T-350 is **T-TreeFitty** ("built to sweep floors for $3.50/hr") and Agent Zhao is **Customs Agent Zhao**.
- Moved: Bill the Barbarian, Santa and Cap'n Barnacle to Knights & Legends; Elder Tomo and Customs Agent Zhao to Everyday Folk.
- Second pass: Engineer and Warden leave too (a saved Engineer plays Cal, a Warden Grunt '68). Renamed: Brother Ansel is **Brother Silencio**, Cap'n Barnacle **Cap'n Rusty Barnacle**, Grizzelda **Goblina**, Sgt. Pruitt **Sgt. Mackie**, Anubis **Anoobys**, Dusty Colt **Dusty Ranger**, Hazmat **Hazmat Joe**, Vanguard **Luther Vanguard**, and the mannequin skin is **Dummy** (enemy troopers keep their name). Linktifa is "a general larper".
- Slugger-9 leaves the roster for now (owner): a saved Slugger-9 plays T-TreeFitty.

**Bots named after their characters**
- Every character is a kind of creature now, and its bots are named that way: the first bot playing Scamp is **Scamp**, the next monkeys are Coco Bean, Chitter, Mango…; soldiers are a rank and a surname (**Pvt. Haskett**, **Sgt. Dunmore**, **Capt. Lindqvist**). 23 name lists of at least 96 names each (soldiers, monkeys, bears, wolves, dogs, cats, raccoons, critters, frogs, pirates, knights, ninjas, wizards, barbarians, zombies, horrors, robots, aliens, goblins, cowboys, gangsters, townsfolk, gods & legends); no two in a match share a name, players' names and your bot set's included. Designs of yours take the general bot names.
- **Bot characters**: keep random bots to some characters, e.g. soldiers only for a D-Day map (any new soldier skin joins in). The map sets it (MapMaker → map properties → Bots → Bot characters: groups and/or name themes) and the host can change it: Play → Match setup → Bots → Bot characters (Map default, All, a group or a theme), the pause menu (live: bots out of it change where they stand), or a server's rules (`rules cast soldiers`). Your own bots (bot sets) keep their names and looks.

**MapMaker**
- Painting the ground with a style pack's swatch now paints the terrain that matches it: Packed Snow, Snow Drift and the ices paint snow, Shingle gravel, Root Cover dirt, and so on (it used to paint whatever ground the Terrain tab had, often dirt or grass). The status bar says what it paints, e.g. "paint Snow (Packed Snow)".

**The original characters' hats, glasses and beards**
- Head gear is now made to fit each character's own head (men's and women's heads differ) instead of sitting on it as bowls and rings. **Caps** have six seams up to a button and a curved peak; the **beret** has a leather band and badge and drapes down over the right ear; the **wide-brim hat** has a pinched crown, a band and a brim turned up at the sides; the **beanie** a ribbed, turned-up cuff; the **headband** lies over the hair and is knotted at the back; the **bandana mask** hangs in a point below the chin. Hair under a hat no longer pokes through it.
- **Sunglasses** sit on the nose with their arms back over the ears; **goggles** have cups against the face and a strap round the head.
- **Helmets are real models** (the owner's Meshy helmets), each seated on the head it's worn on: Engineer wears the brimmed helmet, and the combat helmet is the military model. The steel, aviator, brimmed and horned helmets are also in the Character Designer.
- **Beards** are full beards now, from the sideburns down the jaw with a moustache, in the hair colour (the old one read as a stuck-on moustache).

**Bots**
- 108 bot names (from 12): even a full 96-bot match gives every bot its own name instead of "Mildred 2", "Mildred 3"…
- **Bots stop shooting rocks.** A bot fired whenever its aim was on the target, even when the line from its eye (where every shot starts) ran into a boulder, a wall or a slope in between: on Shingle Point a quarter of bots' trigger pulls went into the world short of the target, the gully boulders worst of all. Now a bot holds fire when that line is blocked and fixes it: it brings a wandering aim back onto a target in the open, aims at the head and shoulders that show over low cover, or stands up from a crouch / steps aside. Over eight seeded two-minute Shingle Point matches (24 bots) shots into the world short of the target went from 28 % to 8 % of trigger pulls, rounds that hit someone from 8.8 % to 10.5 %, with about as many kills (206 → 201) from a quarter fewer rounds; trigger pulls aimed into the gully boulders: 190 → 7.
- Small and large characters' bots now see, aim and shoot from their own eye height (a small bot used to look over a wall its rounds then hit), and aim at the middle of a small or large body.
- Small and large characters join a match at their full health (85 / 115); their first life used to start on 100.
- Suppression fire (SUPPRESSOR bots) at the spot an enemy ducked out of sight is shorter (1.5 s) and only while the rounds reach that spot.

**Weapon wheel**
- Carrying a lot no longer crowds the wheel: up to nine weapons look as before; with more, the items shrink to fit the ring, the names move to the middle (which shows the one you point at), and past sixteen only the icons stay round the ring.

**Vehicles**
- The buggy's cockpit is built in-house and stays crisp up close: a roll cage of clean round tubes in dark powder coat, bucket seats with red five-point harnesses in all three rows, a floor pan and footwell, a dash with a sand cowl, toggle switches and dials, and a steering wheel that turns as you steer. The speedometer's needle reads your speed and the rev counter climbs through the gears. Only you see it, in first person; everyone else sees the buggy as before. The cropped Meshy interior it replaces is gone (3.6 MB less to download).

**Characters**
- **Five new characters** in Character Select, all the owner's own Meshy models: **Barnaby Bruin** (Animals), a bear in a striped red coat and top hat; **Slugger-9** (Creatures & Machines, large), a robot ballplayer; **Rusty Mech** (Creatures & Machines, large), a white war machine gone to rust; **Freaky Frida** and **Scary Larry** (Undead & Horror), wide-eyed and grinning. Each holds every weapon with its own hands, in third and first person.
- Characters whose textures are cut into thousands of small pieces (Barnaby's coat, Slugger's plating, the Mech's armour) now get a fresh texture layout painted from the full model, so they fit the character budget with their colours where they belong.
- **Nine more new characters**, all the owner's own Meshy models: **Honest Abe** (Knights & Legends), stovepipe hat and frock coat; five soldiers, **Virtua Soldier** (low-poly, in blue camouflage), **Hollis**, **Briggs**, **Pemberton** and **Kenji**; and three undead ones (Undead & Horror): **Zombie Soldier A**, a skeleton paratrooper, **Grinning Gus** and **Dog Tag Doyle**.
- **Characters look right from a distance.** Past 18 m every character switches to a lighter copy of itself, and that copy used to scramble its colours (Saint Nick wore white streaks over his red coat, Croakley went grey, Big Bab's shirt turned to noise). The far copies are now cut so each piece of the texture stays where it belongs, and Saint Nick's has half again the detail. Through a scope, characters keep their full detail as far out as the scope magnifies (a sniper scope: about 70 m).
- **Sharper faces and hands** on King Aldric, Bandit, Desert Ranger, Dust Trooper, Grizzelda, Thornweaver, Lancer Mei, Sgt. Pruitt, Rotter and Saint Nick: rebuilt with more detail where it shows (head and hands) and finer surface detail.
- **Bandit** holds his rifle lower and out beside his snout instead of across his face.
- **Character portraits** reframed for Bandit, Boglurker, Croakley, Sir Galloway, Grizzelda, Lancer Mei, Rattles, Rotter, Shade and Saint Nick: the face in the middle of the picture, nothing cut off.

## 0.6.0 (2026-11-01)

**Main menu**
- **Characters** is back on the main menu (Character Select), beside the Profile entry top right.

**Weapons**
- The Spear is now a carved wooden spear with an iron head (the owner's pick, a Meshy community model), about as long as a person is tall: in your hands in first person, in other players' hands, lying as a pickup, in flight and stuck where it lands.
- A thrown spear points the way it flies and stays at that slant where it sticks (it used to fly and land facing one fixed direction).

**Effects**
- **Fuller hit and explosion effects** (Binbun's Stylized Hit FX and Explosion FX, the full editions the owner bought, CC0): rockets, grenades, barrels, traps, the bomb, plasma and orb launchers, flares, discs and vehicles each blow up their own way, and a blast with nothing under it is an air burst.
- **Rounds land differently on each surface**: metal throws sparks with a hot glint, wood and earth puff their own dust and no sparks, stone a grey puff; hits on bodies get a small flash with the blood. Muzzle flashes stay matched to each weapon class.
- **Moments of play have effects**: picking something up (by kind: health, weapon, power-up, the rest), spawning, stepping through a portal (both ends), being thrown by a jump pad, a trap going off (shock traps crackle) and grabbing a zipline.
- Which effect plays where is data (content/vfx.json `map`), and a match fetches only the effects it uses (about 9 kB each, gzipped); quick effects give way when a big fight has many playing, so explosions always show.

**New props (the owner's Meshy models)**
- **Military**: Concrete Barrier (hazard stripes), Hazard Block Barrier, Plastic Road Barrier, and two parked vehicles: **Raider Buggy** and **Armoured 8x8 Truck** (also under Vehicles).
- **Medieval Village**: Smithy Workbench (anvil and tools) and a Tiled Well. **Jungle Ruins**: a Ruined Stone Stair you can climb.

**New character**
- **Rourke** (Folk): a rugged drifter in a leather coat. A robot batter, Slugger-9, is ready but waits for a lighter build, like Barnaby.

**Ziplines (map format v25)**
- Real **ziplines**: press **E** under either post (or anywhere under the cable) to grab one, hang below it and ride to the far end. The trolley holds the line's speed (uphill too) and runs faster downhill; **Space or E** lets go and keeps your momentum; the far end drops you off onto the ground or platform there; a hard hit knocks you off. One hand holds the trolley: **sidearms and blades** fire while you ride, two-handed guns wait until you let go. Predicted like any movement; the view banks with the ride; a trolley over every rider and its whirr.
- **MapMaker → Zipline** (Platforms & Climbing; also in the Jungle Ruins pack): place the start post, then **Place ends on the map** puts the far post where you click (drag either end). Inspector: far end, post height, speed, both ways, team only, droop. The validator checks length and slope, that the cable and a hanging rider clear the level all along, and that both ends can be reached and landed on.
- **Bots** ride ziplines when it's the shorter way (each line is a one-way link in their navigation; a two-way line goes both ways; team lines only for that team).
- **Vinefall Sanctum** has two gorge ziplines, one from each team's terrace down across the gorge to the far bank.

**Vehicles**
- **The buggy drives like a Warthog** (and the gun jeep like its firmer cousin): each wheel has its own spring, so the body bounces over bumps, leans out of turns, squats when you floor it and dives when you brake, tips its nose a little in the air off a jump and lands bouncing. The tires roll with your speed, the front ones steer and each one rides its spring (the gun jeep's own wheels too). Both are loose at speed: a hard turn flat out powerslides. In the cockpit view your head follows the bounce gently, so it reads in the dash rather than your stomach. Tank and armored rover stay heavy; hovercraft and flyers are unchanged.
- **Look to steer** (Options → Controls → Vehicle steering): the vehicle turns toward where you look, Warthog style, and the view stays where you point it; A and D still steer. Classic A/D steering stays the default.
- Driving no longer shakes: the body's lean, squat and dive come from the vehicle's real speed and turn rate instead of from frame-to-frame movement of its drawn position, and that position no longer jumps with the few ms each update arrives early or late. Most noticeable in the buggy's cockpit view.
- The buggy's cockpit is drawn in far more detail while you drive it in first person (seats, wheel, dash and roll cage at about twice the geometry, with a sharper surface map); everyone else still sees the lighter model.

**Hands on guns (grip pass 2)**
- Support hands hold a long gun's handguard: the hand cups it over the base of its fingers and closes all the way round it (it used to sit under the gun, palm up with its fingers standing open: King Aldric, Dusty Colt, the Dapper, Shade, Ricochet and others).
- Mitten-like hands (most Meshy hands, whose fingers can't be told apart) curl along the whole finger instead of folding once at the knuckles like a paddle; long fingers (Croakley, Scamp, Old King Halvard) curl further.
- King Aldric has real hands: his fur cuffs had been taken for his hands (their fingers curled into flaps) and his model's hands were cut to a few dozen triangles; he is re-cut from his Meshy rig with more detail kept for the hands.
- Capt. Nova no longer holds her rifle against her helmet: a long gun's barrel keeps clear of every character's head.
- Biscuit is rebuilt from his T-pose model (a cleaner body and paws); his paws stay firm on the grip in every view.
- Teddy's round paws no longer tear when they close on a gun, and the Hyena Warrior's claw sits round the grip.

**New characters and sharper ones**
- Six new characters from the owner's Meshy T-pose models: **Croakley** (a frog in suspenders), **Scamp** (a small monkey) and **Greyfang** (a wolf) in Animals, **Snikkit** (a goblin) in Creatures & Machines, **Old King Halvard** in Knights & Legends and **Sgt. Pruitt** (a police officer) in Soldiers. A seventh, Barnaby Bruin (a gentleman bear), waits for a lighter build.
- The Visitor, Elder Tomo, Flt. Lt. Ember and Merrow the Wise are rebuilt from fresh downloads of the same models: sharper faces and hands, and hands fitted to the T-pose so they close on the grip. Merrow's hands come out of his sleeves.
- Bandit (the raccoon) is built from his Meshy rig again (a later rebuild had fallen back to a fit that fused his legs and turned his head).

**Main menu: Profile**
- The character card top right is now your **Profile**: your character's portrait and name, your player name and whether you're signed in (Guest, ✓ Signed in, Pick a username). It opens the Profile panel (also P, or Y on a controller): your character with **Change character**, your name, **Sign in** / **Sign out** and your username, your region and the privacy link. The separate Characters item is gone from the menu.
- **Sign in** is no longer a small link in the bottom bar: signed out, an orange Sign in button sits under the Profile card and in the Profile panel. (Same Google sign-in as before.)
- The bottom bar is tidier: key hints in three groups (getting about, the screen's actions with the main one in cyan, Fullscreen), the same size everywhere; the news shows on the main menu only, and the turn keys moved next to the turn buttons. Phones show no bottom bar off the main menu.

**Character Select**
- Characters are grouped by what they are: **Soldiers**, **Knights & Legends**, **Everyday Folk**, **Undead & Horror**, **Animals** and **Creatures & Machines** (plus Yours), instead of by how the look was built (Originals, Ranger, Peasant, Sportswear, NPCs).
- One scrolling grid instead of a long row of tabs: each group under a compact header with its count, and a strip of section chips above that lights the section you're looking at. Click a chip, or press Q / E (LB / RB), to glide to a section; the wheel, trackpad and touch scroll straight through, and arrow keys and the d-pad move across section ends. It opens on your character. Back and Choose return to where you opened it (Profile or Online).
- Clicking a character shows them; **Choose** (or Enter / A again, or a double-click) makes them yours, and Back keeps the one you had. Hovering no longer swaps the preview, so you can drag the model round with the mouse. Your current character wears a **Chosen** badge.

**Props: the owner's Meshy models**
- Twelve new hero props made by the owner with Meshy, each with a baked normal map and a lighter version for distance: market stalls for Desert City, Medieval Village and a rustic one for the harbour, frontier and desert sets; a wishing well; a crawler crane (10 m); a Mayan guardian, a fire-dragon statue, a spear guardian and a seated monk for Jungle Ruins and Desert City; a tiered plaza fountain, a lion-head wall fountain and an eagle stone fountain for Medieval Village, Desert City and Coastal Harbor.
- They replace the simple stand-ins under the same names, so maps that place them update on their own: Desert City's market stall, well and crane, Medieval Village's well and Jungle Ruins' large temple guardian (Qasr Medina, Market Town, Vinefall Sanctum).
- Market Town's square has the new tiered fountain on its plinth.
- You can walk under the crane's boom: only its tracks and cab are solid.

**MapMaker: drop routes**
- The **Dropship** can fly a drop route: Paths has **Plane Drop Route** and **Dropship Drop Route**, and the inspector an **Aircraft** choice. Routes can be drawn in and out of the map's boundary (green over the play area, grey outside).
- Players and bots can only jump out over the map, above ground they can land on (not off the map, over the void, lava or acid); a jump elsewhere says "Not over the drop zone", and anyone still aboard when the craft leaves the map is dropped at the last good point. Bots pick a jump point near their objective that lands them somewhere they can walk from. Same rules for the transport plane.

**Market Town and Style Pack 10 Medieval Village**
- The Market Hall's roof was upside down (a V); it's an A now, on every map that uses it.
- The square's fountain is sized to its plinth and stands on it (it was 9 m across, overhanging and floating).
- Building details: no more flickering bands along the tops of house fronts and the balcony edge or on the hall's floor; the shop awning slopes on brackets instead of hanging posts; the shop shelves no longer block the side door; the stone plinth stops at doorways; the watchtower has cross-beams instead of a board through its lookout; the bell tower's belfry floor no longer flickers; the tarp tent's canvas meets its ridge pole, the hay cart's shafts rest on the ground and the shop sign hangs clear of its bracket.

**Graphics**
- Models made with Meshy keep their shape: props, weapons and several characters were cut down from the downloads so hard that they turned lumpy and flat-shaded. Each now carries a normal map baked from the full download (its fine shape and Meshy's own surface detail), so a cut mesh shades like the original.
- More detail where it shows: the first-person weapons, turrets and the buggy carry 10,000–14,000 triangles (from 4,000–6,000) with a sharper 1024 px colour map, the big landmark props (excavator, haul truck, historic building, gantry crane, shipping containers) 7,000–14,000, small props 4,500. Copies far away (a crowd's guns past 12 m, landmark props past 40 m) draw a lighter version.

**Host Service (dedicated host)**
- Every match setting a browser host has is now in the launcher, the console and the settings: score and time limits, respawn, friendly fire, mixed-up pickups, weapon drops, team leaders, spawn on teammates, kill streaks, character sizes, gravity, fall damage, lethality, ballistics, emotes, spears or discs only, classes, vehicle damage, the number of teams, team names and colours, team balance, and the Fort Wars, CTF, King of the Hill and race settings. A new **Match rules** card in the launcher; `rules` in the console; `RULES` in host.json. They apply as on a browser host (live, at the restart, or at the next match, and the launcher says which), for every match the server plays, with score, time and respawn kept per mode and any rule settable for one map only.
- Bot skill and style, people at most and the idle limits change live from the launcher (Players card) and the console (`skill`, `style`, `maxplayers`, `afk`, `idlekick`); uneven teams from the console (`teams 10 8`); a join message each player gets (`motd`, the launcher's Game browser card, `MOTD`).
- Whatever is changed while the server runs (from the launcher, the console or an in-game admin) is kept for the next start.
- Players' games follow a restart with new rules (the score limit on the HUD).
- Smoother big matches: the server makes about 40% less garbage a tick at 96 players (half as many garbage collections in a tick on Iron Maw), and the match process runs with a bigger young generation, so the hiccups from collections are rarer and shorter.

**Characters**
- Hands on guns, fixed for the Meshy characters (the Dapper and others): their hands were turned a quarter round on the grip, palm to the camera and fingers spread beside the gun, in first person (Full body and Arms only) and third person. Each hand is now turned onto the gun by its own shape; in Full body your hands are drawn a little smaller and the shooting hand follows the gun when you look up or down.
- Full body first person: looking up no longer shows a strip of your own coat across the sky.
- The Grapple Hook's rope leaves the launcher's muzzle (it seemed to come out of your chest) and stays on it while you're pulled in.
- Imp and Puglin players hold their guns forward at the chest with both hands (the gun hung backwards at the hip), and stand about a player's height (the Imp was half one). Looks only: the hitbox is unchanged.
- Scolitex is no longer a playable character (owner's call); it stays an enemy and a saved choice of it still loads.
- Body sizes (owner's call): Giggles and The Visitor are small, Boglurker and Rattles large, and Punkin back to normal.
- Every character's hands close round the gun: many Meshy characters held it on flat, open palms or with their fingers bent back off the grip (Big Bogdan, Shade, Hector, Grunt '68, the Dapper, Saint Nick, Sir Galloway and others). Relaxed hands that were taken for fists now bend, hands turned on their wrists are read the right way round, and fingers always close onto the gun.
- Sharper faces and hands on the most cut-down characters (Lancer Mei, Sir Galloway, Dale, Brother Ansel, Merrow the Wise, King Aldric): the head and the hands now keep their share of the model's detail.
- Character Select shows your character three-quarter on, so you see how it holds its gun (the rifle used to point straight at you).

**Maps**
- New map: **Vinefall Sanctum**, an overgrown temple city split by a river gorge for 8–24 players (Deathmatch, Team Deathmatch, Capture the Flag, King of the Hill), the demo of the refreshed Style Pack 06 Jungle Ruins. The Embers hold the south sanctum, the Tide the north; each side has a stepped ziggurat crowned by a shrine (a sniper rifle at its altar), two carved temples with portcullis gates and roofs you can run along, waterfalls with a way through behind the falls and a timber watch tower at each end. Cross the gorge by three rope bridges, by the high rope and stone bridges between the terraces, or wade the river below for the dynamite and heavy armour, then climb out by the gorge steps or the vines. Made in MapMaker.
- New map: **Saltmarsh Harbor**, a working fishing harbour for 12–24 players (Deathmatch, Team Deathmatch, Capture the Flag, King of the Hill), the demo of Style Pack 11. The Embers hold the net sheds in the south-west of the town, the Tide the end of the east mole. Fight along the quay and through the fish market, out along the pier to the breakwater, over the boardwalk to the lighthouse, or straight across the harbour on a jet ski or swimming, and climb out by the sea wall steps, the slipway, the beach or a ladder. Snipe from the lighthouse gallery or the crane. Made in MapMaker.
- New map: **Whiteout Station**, an arctic research outpost on a frozen lake for 8–24 players (Deathmatch, Team Deathmatch, Capture the Flag, King of the Hill), the demo of Style Pack 12. The Embers hold the vehicle hangar and barracks on the south shore, the Tide the radar dome, comms mast and barracks on the north. Cross the lake between pressure ridges (thin ice gives way over the holes), take the frozen ridge in the west up its snow drifts, or push up the east past the bunkers, along the pipe catwalk and the snow road where the snowmobiles run. Climb hut and barracks roofs by their outside stairs; roll the hangar door down from the button inside. Made in MapMaker.
- New map: **Qasr Medina**, a walled desert medina for 8–24 players (Deathmatch, Team Deathmatch, Capture the Flag, King of the Hill), the demo of Style Pack 09 Desert City. The Embers camp outside the south wall, the Tide come in from the palms by the domed hall and the minaret. Through the gate (a portcullis) or the gaps at either end of the wall, up the high street under rope bridges and cedar galleries, past market stalls and a well court to the covered bazaar and the courtyard of arcades. Climb the houses' stairs or the outside stairs onto rows of flat roof terraces joined by rope bridges, hold the courtyard's terrace or one of the watch towers. Made in MapMaker.
- New map: **Market Town**, a walled medieval market town for 8–24 players (Deathmatch, Team Deathmatch, Capture the Flag, King of the Hill), the demo of Style Pack 10. The Embers camp outside the south wall, the Tide hold the churchyard round the bell tower. Through the gate (raise or drop its portcullis; a ladder to its roof) or the gaps at either end of the wall, over the stream by one of three stone bridges, up the high street to the market square and its hall. Fight room by room through half-timbered houses whose upper floors open into each other and onto a walkway over the street, climb outside stairs onto the red tile roofs, and hold the watchtowers or the bell tower over the whole high street. Made in MapMaker.
- New map: **Sunken Kingdom**, a partly flooded sandstone oasis city for 16–32 players (Team Deathmatch, Capture the Flag, Deathmatch, King of the Hill; Elimination, Fort Wars and Zombies too). A ruined palace round a circular arcaded courtyard sits in the low town; the western colonnade looks down from its cliff over the turquoise lagoon, the eastern gatehouse holds the road, and the market arcade, the north spring and gate and the stepped temple stand on the upper terraces, with falls pouring into the lower courts. Three loops on the surface (the northern terraces, the palace ring, the southern water courts) and the buried cistern underneath, from the west stair court to the east, with rockets in its flooded hall. Made in MapMaker from the owner's brief and reference picture.

**MapMaker**
- **Style Pack 06 Jungle Ruins, refreshed** (from the owner's Jungle Ruins and Ancient Temple tileset sheets, folded into one pack): 20 new pieces (Temple Terrace and Terrace Stair that stack into ziggurats, Carved Temple with a portcullis gate and a roof walk, Summit Shrine, Carved, Relief, Window, Arch, Column and Low temple walls, Beamed Colonnade, Arched Vault, Jungle Watch Tower, Chasm, Gorge Steps, Chasm Rope Bridge, Rope and Stone Bridge Spans, Waterfall Wall with a passage behind the falls, Overgrown Ruins), 26 props of our own (zipline post, crane and pulley, wooden platform, temple guardians, obelisk, spire, fire bowl, hanging brazier, wall torch, teal and red banners, tree root arch, mossy trunk, plant cluster, planter, pottery, rubble, collapsed and broken columns, sarcophagus, spike row, chain and rope rails, altar, overgrown beam), an Ancient Temple theme and new materials (mossy stone slabs, carved temple stone, relief carving, teal-and-gold inlay tiles, root cover, mossy planks, temple sandstone, palm thatch). The pack now lists the portcullis, braziers, wall torches, ladders and the Grapple Hook (for crossing between zipline posts: there is no zipline ride yet). Every earlier Jungle Ruins piece is still there and the maps built with them load as before.
- **Style Pack 11 Coastal Harbor** (from the owner's Coastal Harbor tileset sheet): 20 pieces (Timber Pier, Pier Head, Boardwalk and its corner, Quay Wall and its corners, Sea Wall Steps, Slipway, Shingle Beach, Harbour Basin, Breakwater, Harbour Warehouse, Net Shed, Harbourmaster's Office, Fish Market, Lighthouse, Harbour Crane, Harbour Arch, Quayside), 18 props of our own (bollard, capstan, lobster pots, buoys, net rack, fish stall and boxes, fishing boat, anchor, rope, lamp post, life ring, nets, gull, tide board, mooring dolphin, tyre fenders), a Coastal Harbor theme, new materials (pier decking, quay granite, harbour setts, shingle, sea bed, rusty and blue corrugated iron, tarred boards, harbour render, lighthouse bands, harbour paint, lamp glow), Harbour render and Tarred timber facades, and **Harbour Water** (deep enough to swim, 1.5 m under the quay).
- **Style Pack 12 Snow Outpost** (from the owner's Snow Outpost tileset sheet): 17 pieces (Prefab Hut, Barracks and Comms Tower with snow roofs you climb onto by outside steel stairs, Vehicle Hangar with a mezzanine, Snow Bunker with a drift up onto its roof, Steel Watchtower, Radar Dome, Fuel Depot, Steel Catwalk, Metal Stair, Ice Wall, Frozen Cliff, Snow Drift, Frozen Lake, Pressure Ridge, Ice Hole, Snow Road), 16 props of our own (satellite dish, antenna mast, diesel heater, generator, snowmobile, crates under a tarp, lamp post, flagpole, chain-link and snow fences, pipe run, oil drums, radio console, ski rack, supply sled, snow pile), a Snow Outpost theme with a snowy, misty backdrop, new materials (packed snow, snow drift, lake and glacier ice, red and white prefab panels, snowy concrete, frozen rock, steel grating, red beacon), Prefab panels and Snowy concrete facades, and three gameplay pieces: a **Roll-up Door** for hangars, a breakable **Ice Block** and **Thin Ice** that gives way under you.
- **Style Pack 09 Desert City** replaces 09 Sands of Egypt (from the owner's Desert City tileset sheet): 18 pieces (Plaster, Ashlar and Shop houses two storeys high with stairs up to flat roof terraces, Outside Stair, Rope Bridge, Cedar Gallery, Courtyard, Covered Bazaar, Market Street, Domed Hall, Watch Tower, Minaret, City Wall, Wall Stair, City Gate, Arcaded Terrace, Well Court, Paved Street), 20 props of our own (market stall and canopy, banner, hanging lantern, palm planter, water well, vase, jars, rug, timber crane, cloth line, scaffold, awning, lattice and shuttered windows, spice baskets, floor cushions, rug rack, column, ornate arch), a Desert City theme, new materials (sandstone ashlar, weathered plaster, blue dome tiles, zellige, worn paving, sandstone tiles, market rug, mashrabiya lattice, red canopy, cedar beam), Desert ashlar and Desert plaster facades and a breakable **Lattice Screen**. Every Sands of Egypt piece is still there (maps that use them load as before) and comes with the Desert City pack in the picker.
- **Style Pack 10 Medieval Village** (from the owner's Medieval Village tileset sheet): 16 pieces (Timber, Shop and Plaster houses two storeys high with walkable red tile roofs, Outside Stair, Timber Walkway, Market Square, Market Hall, Town Wall, Wall Stair, Town Gate, Bell Tower, Watchtower, Stream, Stone Bridge, Cobbled Road, Blacksmith Forge), 20 props of our own (well, awning, pavilion, shop sign, hay cart, forge, workbench, planter, tarpaulined crates, tarp tent, chimney, wattle and spiked fences, church bell, market cross, stocks, oak post, grain sacks, bay window, shutters), a Medieval Village theme, new materials (cobblestones, granite setts, market tiles, red roof tiles, timber and plaster, wattle, packed dirt, whitewash, oak beam), Half-timbered and Village whitewash facades, an **Oak Door** look and a breakable **Wattle Hurdle**.
- Fifteen more props made with Meshy: wooden, blue, yellow hazard and three rusty barrels (they break when shot), two trash cans, a wheelie bin, two trash piles, a dumpster, a fuel can, a hanging shop sign and a historic city building.
- Thirteen new props made with Meshy: an army crate, three wooden crates, a crate stack and a sci-fi cargo crate (Crates & Barrels); five shipping containers (old and rusty with its doors open, rusty blue, rusty red, long red and white), a yellow gantry crane and an IBC tank (Industrial).
- Two new props in Mines & Caves, made with Meshy for Iron Maw: a Bucket-Wheel Excavator (29 m long, 16 m tall) and a Mining Haul Truck (12 m long, 7.4 m tall). Both are solid scenery you can take cover behind.
- The top bar fits itself: whenever its buttons don't fit (Safari draws them wider than Chrome), it shortens labels and tucks away the less-used ones until they do, so PLAY TEST is always on screen.
- Paths laid into the ground no longer paint a staircase of squares along their edges: only ground wholly under the road takes its material (the road covers it), and plants clear just along it.
- Terrain → Main ground: change the material the terrain is mostly made of in one step (what you painted by hand stays).
- Terrain → **Smooth all** (Light, Medium, Strong): smooths the whole ground in one undo step. Small bumps and pits go; slopes, banks and hills keep their shape. The ground under blocks standing on it (and 1.5 m round) stays as it is, so buildings and walls neither float nor sink, and spawns, pickups, flags, vehicles and props on the ground move with it.
- Real places: **Heights from a height grid file** gives smooth ground. A grid thinned to fit now averages the heights round each point instead of taking the one under it (lidar's kerbs, hedges and building edges no longer alias into a jagged surface), and a new **Smoothing** amount (Off, Light, Medium, Strong; Medium by default) smooths the file before it becomes the terrain.

**Maps**
- New map: **Iron Maw**, the biggest yet (480 m of ground, a 408 m play area, built for 48 v 48): a gigantic open-pit mine. Six benches of rock spiral down round the excavation to the pit floor, where the bucket-wheel excavator works among haul trucks. Drive the spiral haul road from the crusher to the floor or the steep switchbacks on the south-east face; climb the ladder at every bench end, ride the headframe and shaft lifts, or cut through the rock tunnels on the south rim and the west and deep benches. Embers hold the motor pool on the north-west rim, Tide the workers' barracks on the north-east, with the ore crusher, screen house and mills between them joined by walkable conveyor gantries, a 300 m overland conveyor to the stockpile yard and a rail loadout in the south-east. Team Deathmatch, Capture the Flag, King of the Hill (five hills), Fort Wars, Bomb, Elimination, Deathmatch and Zombies; buggies, gun jeeps, armoured rovers, tanks and hover bikes at both camps and more on the benches.
- St. Jasper's: the ground is smooth. The jagged little bumps left over from the survey are gone; the terrace, the church knoll and the bluff to the river flats keep their shape, and the halls still stand on their levelled ground.
- St. Jasper's is laid out on the real campus: every hall stands on its OpenStreetMap footprint at its real place and size (Ravelstone and Harlan Pryce along Tamarack Street, the Brennock block, the Coldbrook Gate, Wexcombe with its clock tower and DeVarne's long wing, Lantern Hall, the Sentinel Chapel, Aldergrove Hall, the Marchbank gym, the old red church in its churchyard, Millbrook Hall), the streets and walks are the real ones, and the ground is the real ground from USGS 3DEP elevation: the halls on their terrace, the church on its knoll and the bluff falling 8 m to the river flats in the south-east. The map covers 400 × 300 m round the drill field (the real campus and the lake run on past it), with trees along the streets. The castle halls keep their towers, battlements and rooms, stretched to the real footprints; the team bases, pickups, vehicles and modes are as before. Map data © OpenStreetMap contributors (ODbL); elevation: USGS 3DEP (public domain).
- MapMaker, for the game's owner (like Publish): Environment → Terrain → **Real places**. **Heights from a height grid file** turns an ESRI ASCII grid (`.asc`, heights in metres laid out in map metres) into the terrain in one undo step, thinned to fit 161 × 161 heights (so up to 400 m at 2.5 m), with the height you type (or the one at the centre) at ground level; **Trace image** lays a plan or map of the place over the ground while you build, see-through, at the edges you type. Neither file is kept in the map.

**Characters and vehicles**
- Full-body first person: look down and you see your own character, its legs and feet walking, running, crouching and jumping with you, and its own hands on the gun (no more torn-off forearm swinging into view on long guns). The gun handles exactly as before (bob, recoil, aiming down the sights, reloads, switches). Options → Display → First person: Full body (the default) or Arms only (the old view). In a vehicle seat the view keeps the arms.
- The Iron Knight holds his guns: his gauntlets close round the grip and the handguard (they used to float open beside the gun), in third person and first; in full-body first person his pauldrons no longer fill the view.
- Characters stand flat on their feet: 19 of the new characters (King Aldric, Uncle Bao, Thornweaver, Desert Ranger, Ashwalker, Agent Zhao, Vanguard and others) stood with their toes up, 7 to 23 degrees (and Bonesworth and Rotter on their toes). Their feet are now levelled on their soles when they are built.
- Count Bonesworth no longer hunches over his rifle; Ivory Rustwalker, Rotter and Grandpa Chains stand a little straighter too.
- The Buggy is now the owner's own Tactical Off-Road Beast: a long tube-frame buggy on big off-road tires. It seats a driver and three passengers on the model's two rows, and every passenger shoots their own weapon, all round (no more roof gunner). Its hit box now matches the body.
- Riders sit in the buggy's and the gun jeep's seats instead of standing in them (and through the roof): legs over the seat and down to the floor, hips facing the way the seat faces while the shoulders follow the aim. A seated passenger's rounds leave through the vehicle they ride in instead of hitting it, and shooting from a moving vehicle spreads like shooting on the run.
- The Gun Jeep takes five: besides the driver, the roof gunner and the cab passenger, two more ride sitting on the bed's side rails, legs over the side. Its hit box now matches the truck.

**Menus and look**
- Pause menu, laid out again: the Host tab is a set of cards in two balanced columns (Online; Teams & bots with its own Apply; Rules with "Apply on restart" right under them; Match, where Restart and End match sit apart in red under Change map; Rotation; Players). "Live" and "⟳ On restart" are said once per card instead of on every row, labels and controls line up, and Settings is three cards side by side. The menu scrolls inside only when it doesn't fit the window.
- Back, always one level: Esc, controller B and a new Back button at the top left of every menu screen, the pause menu and its windows (Bots…, Change map…, Add map…) go back one step: a text box first, then a window, then a tab, then the game. A held Esc no longer runs through several levels, and an Esc the browser uses to leave fullscreen or to free the mouse (Safari, or Chrome without Keyboard Lock) does nothing more in the menu. Fullscreen is one click away in the pause menu's and the main menu's footer (or F11).
- The key hints at the bottom of the menus are buttons: click "Esc Back", "Q E Tabs", "Start", "Fullscreen"… to do it. They show keyboard keys, and controller buttons (B, LB RB, A) only after you use a controller; a controller now also drives the main menu (d-pad, A, B, LB / RB, X / Y).
- Character Select: drag over the character (mouse or touch) to turn them round and see the whole look; a flick keeps them turning. The turn buttons (or , and .) do it too; leaving the screen faces them forward again.
- Character Select opens much faster: every built-in character now ships its portrait (18 Meshy characters and the 8 NPC skins were drawn in the browser, and each one froze the page while it was read back), a design of yours is drawn only after the grid is up, and the sounds no longer all synthesise at once on the first click.
- Your own designs get their portrait as soon as you save them, kept in your browser, so Character Select never draws them again.
- Character Select lists one mannequin (Trooper) instead of five that looked the same, and no longer the cyclops and oculus blobs. They're still enemies in the game, and a saved choice of one still loads.
- Scrolling through weapons is smooth: one weapon per wheel notch (a trackpad or smooth-scrolling mouse used to skip through several at once), and guns you've held are kept ready, so switching back no longer hitches.
- MapMaker: a new map starts on 160 m of open ground; New offers Skirmish (96 m), Medium, Large (240 m), Huge (320 m) or a sky map with no terrain (Environment → Terrain still adds or removes it). A map with nothing to stand on says so, and that terrain counts, not "no structural tiles".
- First person: your support hand holds big guns properly. On launchers, the Singularity Cannon, the Spin Gun, sniper rifles and other long guns it used to stop short and float in front of the gun (with a character's own arms, a hand on a stub of forearm near the middle of the screen); now both hands are on the gun for every character, the forearms rise from the bottom of the screen, the support hand cups the handguard from below, and on a gun too long to reach it slides back along the handguard.
- Weapon switching: after you had switched weapons by hand, the game kept asking for that weapon, so picking up a better gun no longer brought it up (or brought it up for a moment); the game's own switches stick again.
- Muzzle flashes no longer light up every wall on the map (each shot brightened the whole scene's ambient light, which flickered across buildings, indoors and out, with automatic weapons).

**Weapon wheel**
- Hold Q to open a wheel of the weapons you carry (each with its icon, name and ammo; empty ones dimmed), point at one with the mouse and let go to switch (a click picks too). A quick tap of Q still goes back to your last weapon; number keys and the mouse wheel work as before. Rebind it in Options → Controls. On a controller hold Y (a tap is still the next weapon) and point with the right stick. While the wheel is open you keep moving but don't fire, and the view holds still. It is only an overlay: no slow motion, the match keeps running.

**Phones and tablets**
- Touch controls, held sideways: a movement pad on the left (its middle jumps on a tap and crouches on a hold; push past its rim to sprint), drag on the right half to look, and Fire (drag it to aim while firing), Aim, Melee, Reload, Use, Throw and Weapons (the wheel) buttons, with a pause button top left. They feed the same input as the keyboard and mouse. Held upright, the game asks you to turn the phone sideways. No pointer lock: Resume starts play (fullscreen where the phone allows).
- Phones start on Low graphics and the Performance render scale (Options can raise them), and a match hosted on a phone holds at most 16 players.
- Menus by touch: bigger tap targets, (i) help opens on a tap, the home screen fits a phone's height, key hints are hidden.

**Spectating**
- Kill cam: when someone kills you, the view turns to them and follows them from just behind your body for a few seconds (or until you respawn), with a banner naming them, their weapon and the health they have left. If they're out of view it looks where the shot came from. Click or Space skips it.
- Watching while dead: follow players over the shoulder (click or → for the next, right click or ← for the previous; RB / LB on a controller) or fly a free camera (Space or Y; WASD, E/Q up and down, Shift faster) inside the map. In team modes online a dead player watches only their own team, with no free camera; free-for-all, offline matches, the host and pure spectators can watch anyone and fly. Touch players get ◀ Camera ▶ buttons.
- Spectate by choice: pause menu → Spectate takes you out of the match (a bot plays in your place; your slot and score wait for you) to follow players or fly the free camera; Join game (or J) puts you back. The scoreboard lists who is spectating.
- Watching counts as being there: turning, picking whom to watch or flying the camera keeps the away and idle rules off you (a spectator who touches nothing for the idle-kick time is removed, as before).

**Battle Axe**
- The Battle Axe is a black-powder blunderbuss as well as an axe: left mouse (or quick melee) swings it as before, right mouse fires the gun in its stock, a wide short-range blast of nine pellets with a heavy kick, a big flash and a cloud of smoke from the barrel. It holds two loads, loaded one at a time by hand from shotgun shells (R, or right mouse on an empty barrel; a swing stops loading at once). Up close blast and swing kill together; at range it falls off much faster than the Shotgun. The HUD shows its loads and shells.
- Bots with the axe close in to swing, fire the blunderbuss a few steps out, and load it again when clear. Bots with a knife or the axe now close all the way in rather than hovering just out of reach.

**Combat feel**
- Stopping power: a round that hits someone shoves them a little along the shot and slows them for a moment. A pistol barely does it; a shotgun or a sniper rifle noticeably (each weapon has its own value, defaults by category). It never stun-locks: within a fraction of a second the shove and the slow stop adding up, and then there is half a second's immunity. Bots feel it too, so suppressing fire slows a push.
- Hit flinch: a body reacts where it was hit: the head snaps back, the shoulders twist away from the round, a leg hit buckles it a little; heavy hits play the hit reaction.
- Explosions throw people up and out, much harder than before (every real explosion now does, grenades and rockets included), and they land again. Rocket jumps still work: your own rocket at your feet lifts you about 2.4 m. Blast kills fling the body with the explosion's force.
- Punch and kick: the quick-melee key (a side mouse button, or Y) punches with whatever gun you hold (jab and cross in turn), or kicks when you're moving forward or straight after a punch: a little damage and a stagger, no wait before you can shoot again. With a melee weapon in hand it swings that. Bots out of ammo up close punch too.
- Every death is physical: near you or in view a full ragdoll, far away a cheaper one, out of view the body is laid on the ground along the hit. Ragdolls come to rest sooner and then cost nothing; a blast that kills twenty doesn't stall the frame.

**Bots**
- Arena characters on the Mixed bot style (Pathfinder and the like) only hop in a fight, and less often; constant bunny-hopping is the Arena style's.
- Bots at the wheel no longer sit stuck: a vehicle that stops getting anywhere (wedged, or grinding along a wall) is backed out for a second, and if it is still stuck right after, the bot gets out and goes on foot, and leaves that vehicle alone for a while. Riders get out of a vehicle a bot driver has got stuck, and everyone gets out of one that is on fire.
- Bots fight enemies in vehicles: they switch to a rocket or grenade launcher (aimed at the hull), lob a grenade under one that has stopped, go and fetch a launcher lying close by, take cover from a vehicle they can't hurt, and step out of the way of one driven at them. Easier bots often don't see it coming and react later.

**Weapons**
- New models for many weapons, made by the owner with Meshy: the Submachine Gun is a Tommy Gun, the Spin Gun a rotary Gatling gun, the Sniper Rifle a scoped military rifle with a bipod, the Burst Rifle the Neon Flux, the Marksman Rifle the Frontier Rifle, the Plasma Rifle a futuristic blaster, the Pulse Pistol an energy handgun, the Freeze Ray a frosted freeze gun and the Goo Gun a glue gun. The Heavy MG Turret is a machine gun on a tripod, the Sentry Gun a big armoured sentry, and health pickups and the Medkit are a first-aid case. Each gun is held by its own grip, handguard and stock, in first and third person.
- New weapon: the Battle Axe (slot 1, a pickup). A slow, heavy swing (85 damage) that shoves whoever it hits.
- Weapons now have a category (pistols, SMGs and machine guns, rifles, shotguns, snipers, explosives, melee, specials).

**Pickups**
- Random weapon pickups (MapMaker → a weapon pickup → Weapon: "Random from category"): the pickup holds a random weapon of that category, and a new one each time it comes back. Host and players always see the same weapon.
- "Mix up weapon pickups" (Play → Match setup → Arsenal, and the pause menu's Host tab, where it applies at once): every weapon pickup holds a random weapon of the same category as the one placed there. A pickup marked "Keep fixed" in MapMaker stays as placed. Off by default.
- Drop weapon on death (on by default; Play → Match setup → Arsenal, and the pause menu's Host tab, where it applies at once): when a player or bot dies, their primary with ammo left (the gun in hand, else their best one; never the starting knife and pistol or a class's own loadout, tools or mounted guns) lies on the ground at the body for 30 s with exactly the ammo it had. Walk over it to take it; if you already have that gun you take its ammo up to your reserve and the rest stays. The rest of what they carried is recycled. At most 24 lie at once (the oldest goes first); none in Disc Arena, races or spears/discs only. Bots go for them like weapon pickups.

**Characters**
- Meshy characters hold their weapons with their own hands: each hand is measured from the model (palm, length, width, thickness), the palm that goes on the grip is the character's real palm, big hands wrap the grip instead of sinking into it or hovering beside it, and open hands close their fingers round it (hands that are already a fist or a gauntlet stay as they are).
- Every Meshy character shows its own forearms and hands in first person, instead of borrowed universal arms.
- 18 new characters: Ivory Rustwalker, T-350, Lancer Mei, Grunt '68, Sir Galloway, Hector, Count Bonesworth, Ricochet, Shambler, Rotter, Dale, Grandpa Chains, Hazmat, Shade, Botboy, Chef Basile, Dusty Colt and Shiba.
- 24 more characters, rigged by Meshy: King Aldric, Saint Nick, Brass Hare, Grizzelda, Bandit, Rattles, Teddy, Anubis, Ser Brannock, Brother Ansel, Big Bab, Agent Zhao, Desert Ranger, Groaner, Gorgle, Giggles, Vanguard, Dust Trooper, Punkin, Merrow the Wise, Uncle Bao, Bonejack, Ashwalker and Thornweaver.
- Lancer Mei, Count Bonesworth and Rotter have hands of the right size again (their arms were found too short, so a "hand" took in half the forearm), and Dusty Colt's fingers close round the grip.
- Unrigged models are rigged automatically: the joints are found from the model's shape (T- or A-pose), or Meshy rigs it when the API key is set. Meshy gets the download itself (`source.modelUrl: "upload"`, cut to 200k triangles when it's denser, since Meshy fails very dense models); it refuses links that don't end in `.glb`, so Drive links don't work.
- Adding a Meshy character is one manifest (`content/characters/<id>.json`) and one command (`pnpm content:meshy <downloads>`); community models are downloaded by hand, the owner's own are fetched through the Meshy API. A grip sheet (`tools/content/grip-sheet.mjs`) shows each character holding a pistol, rifle, shotgun and knife in third and first person (docs/CHARACTERS.md, "Adding a Meshy character").

**Performance**
- Kills no longer stall big fights: the kill feed's weapon pictures ship with the site instead of being drawn from each gun's 3D model the first time someone dies by it (each one built a model, compiled its shaders and read the picture back from the graphics card in the middle of the fight). In a 96-player brawl that was the biggest single cost on the page.
- Sparks, dust, smoke and blood are reused instead of made and thrown away for every hit (a brawl made about a thousand a second, and throwing one away searched all twelve thousand of the characters' running animations). Sparks in the air at once are capped at 600 and blood drops at 500, which look the same in a crowd.
- Bullet holes: a hit sends only the new hole to the graphics card, once a frame, instead of all 700 every hit.
- Parachutes and gliders are reused, with shared materials, instead of built for every player who drops in.
- Blood and dust cast no shadows (they are effects), and their shaders are built while the match loads, not at the first kill.
- Together, in a 96-player brawl with 53 characters in view, the page's main thread went from busy most of the time to idle about three quarters of it.
- Fewer draw calls in big fights (St. Jasper's, 48 players): about 1,280 main and 130 shadow draws became 440 and 160 on Medium; on High 2,060 and 885 became 780 and 160.
  - Medium: a map's ground mist thickens the ordinary distance fog instead of drawing the whole scene a second time for depth (30 maps have mist).
  - High: the sun's light shafts are blocked by big things only (buildings, terrain, trees), not by every mesh in a second pass.
  - Shadows: each shadow map, and on High each of the three cascades, draws only what falls inside it and skips things smaller than a few of its pixels. The far cascade alone was drawing over a thousand props. High's shadows reach 120 m, not 160, and Medium's shadow area sits ahead of you instead of around you.
  - Wall-hit dust and blood mist draw as one batch each instead of one draw per puff.
- On a slow frame, effects age by the clock instead of living several times longer while new hits kept coming (which made slow frames slower). Dust, smoke and mist are capped.

**Bots**
- Your own bots: name them and pick each one's look (a portrait picker), skill, style, team and squad, in a small Bots window from Play → Match setup → Bots and from the pause menu (Bots…, live: changes swap in a bot at a time). Fill the rest with random bots or play only these. Built-in sets (Knights vs Space Crew, Zombie horde, Classic mix) and sets you save in your browser. Bots in a squad stick together and follow their leader.
- Dedicated hosts: `BOTSET` (a built-in set, a JSON file or a list), the console's `botset` and a Bots card in the Host Service launcher.
- Scenario maps can carry their own bots (MapMaker → map properties → Bots); they play unless the host picks a set.
- Bots take ladders up to roofs: a ladder up a wall with a window beside it no longer looks to them like a way through the window (they never path through intact glass), so snipers take the tower roofs instead of setting off across the map for far ledges they rarely reached.

**Matches**
- A match in the browser (offline or Host game) takes at most 48 players (24 v 24): every bot thinks and every character draws on that one computer. Dedicated hosts keep 96 (48 v 48). Bigger saved setups shrink to fit, and the "very big match" warning starts past 40.
- Bots driving a vehicle follow a road or route that runs their way: they keep to the right-hand side of two-way roads, never drive a one-way path backwards and keep to its speed limit.

**Controls**
- Mouse look in Safari: movement Safari merges between frames is added up again (it used to report only part of a fast move, so the faster you turned the more was lost); the jump right after the pointer locks and lone wild spikes are dropped; and look turns once per frame from everything that arrived. The flat "Safari ×2" now applies only to Safari versions that can't report the merged moves.
- Zoom sensitivity: aiming down the sights and scopes now slow the look by the zoom itself, so the view moves on screen as much per inch of mouse as in hip fire (it used to slow by the plain angle ratio, which made scopes feel faster than the hip). A new **Zoom sensitivity** setting (Options → Controls and pause menu → Settings, 0.2–3×, default 1×) adjusts it.

**Menus**
- The pause menu uses wide screens: up to 1400 px wide, with the Host tab in two columns (Online and teams & bots | rules, Apply, Change map / Restart / End, rotation) and Settings in groups side by side. Below 1000 px wide it's one column as before.

**MapMaker**
- Paths: the road follows its line, corners join cleanly without kinks or folds, the handles sit on the road, are drawn over everything, light up under the pointer and are easy to grab at any zoom, and clicking another path selects it. Roads past the buildings get ground (and collision) under them.
- One Paths tool for roads, the race track and routes. A path can be a road (drawn), the race track, a route for the AI (dashed in MapMaker, never drawn in the game), or several at once. Join a path's ends into a loop by clicking its first point with the last selected (or Close loop); Open and Reverse direction in the pane; arrows show which way each path runs. Paths can be one-way and carry a speed limit for driving bots. The race track's settings (laps, grid, vehicle, curbs, combat, ambient cars, start line, pit lane) live in the same pane; the separate Road tool is gone (Vehicles → Race Track and Shift+G open Paths on the race track). An open race path is a point-to-point race.
- NPC squads can patrol a route: give them the patrol order and pick the route in the inspector (or draw a new one). They walk round a loop, or there and back along an open route.
- Maps are format 23: older maps' race tracks become race paths when they load, and race exactly as before.
- Paint works at any zoom: zoomed out, it hit the map's invisible boundary walls (the big yellow slab). It also paints terrain ground now, with a brush ring.
**Hosting**
- Map rotation for regular matches: whoever runs a match (offline, Host game, a dedicated server's admin) keeps a list of up to 20 maps of our suite, each in a mode, in pause menu → Match → **Rotation**: Add map… (the map picker), remove, move up and down, start from a preset, Shuffle, and **Skip to next**. When a match ends, after the scoreboard everyone goes on to the next map instead of replaying it, round and round; the panel says "Next up: <map> · <mode>". An empty rotation replays, as before; a co-op playlist still moves on only when a map is won.
- Everyone's end-of-match scoreboard says where the match goes next ("Next map: Diamond Park (Capture the Flag)"), guests and online players too.
- Five built-in rotations to start from (maps/rotations/): Deathmatch Classics, Team Deathmatch Tour, Flag Run, Objective Mix and Big Battles (shuffled).
- Dedicated hosts: `ROTATION` (environment or config file: `frost_basin:tdm,diamond_park:ctf`, or `preset:flag_run`) and `ROTATION_SHUFFLE`; maps that aren't ours and modes a map can't play are dropped with a log line. The console has `rotation` (add, remove, move, preset, shuffle, clear) and `skip`; the launcher has a Rotation card that edits the list (the next Start's while stopped); changes made in-game are kept for the next start.

**Online**
- When the browser hosting your game leaves, you're no longer dropped to the menu with a bare error: you see the last scoreboard, "The host left", and **Host this map** (one click hosts the same map, mode and rules with about as many players, listed in the game browser so the others can find it) or **Back to menu**. A host leaving on purpose (Leave match, closing the tab) now says goodbye first; when the connection just drops, you get a few seconds of "Reconnecting to host…" before the game is called over.
- Games hosted in a browser survive their host leaving: the host picks the friend with the best connection as its successor in advance (everyone is told who) and keeps them up to date every few seconds. When the host leaves or drops, that friend's browser carries the match on (players, teams, scores, the clock, where everyone stood, health and weapons) and the others reconnect to it by themselves (they keep trying for a minute and a half while that browser starts the match), back in their own places with their scores ("The host left: Ann is taking over…"). The listing in the game browser moves to the new host. What starts fresh: shots in flight, pickups, vehicles, doors and map logic, NPCs, flags, Zombies waves and race progress. If the handoff can't happen, you get the host-left screen.

## 0.5.0 (2026-10-29)

**Performance**
- Effects no longer slow fights: muzzle flashes, hits and explosions cast no shadows (they were most of a fight's shadow casters, each drawn twice), and each effect is built while the match loads instead of stalling the game the first time it appears (the first explosion of a match stalled for a moment).
- A performance overlay (F3, or Options → Display → Performance overlay): frame rate, how long frames take (average, slowest 5 %, worst), hitches over 50 ms in the last minute, where a frame's time goes (simulation, network, game, rendering), what it draws (draw calls, meshes, shadow casters, characters, effects) and your graphics card. Pause → Settings → **Copy performance report** puts the last minute of all that, with your browser, screen and settings, on the clipboard to send.
- Big fights stutter less: another player's first shot built their muzzle flash in tens of milliseconds with 96 players (each new material walked every mesh in the scene, and every piece was a deep copy); now under 3 ms. Hits and explosions start faster too.
- CI now also fails when an effect lands in the shadow pass, when a 96-player fight averages more than 600 shadow casters, or when starting any effect takes over 40 ms.

**Menus**
- Character portraits fixed: hats and helmets were drawn as see-through rings, hoods and hair as mosaics, and some faces were missing. The portrait renderer's camera didn't match the game's reversed depth buffer, so the farthest surface won (and characters had been turned round to hide it). All 40 shipped portraits were rendered again, Capt. Nova's included; MapMaker's piece pictures, drawn by the same kind of camera, were rendered again too.
- Character Select fits its space: the grid fills the room down to the character panel and scrolls (a fade shows there's more) instead of cutting a row in half, faces fill more of each tile, and the shipped portraits appear at once instead of waiting for the few drawn live.
- Options, redone: a wide panel with its sections down the side (General, Display, Controls, HUD, Online; Q / E step through them) instead of one long thin column. Every setting is a row: what it is and what it does on the left, its control on the right; on/off settings are switches; keyboard and controller bindings are listed apart, in two columns.

**Disc Arena**
- Discs are picked up like ammo: a disc no longer flies home by itself. It drops where its flight ends (after its bounces, or at the feet of whoever it hit), and anyone short of three picks it up by walking over it. A disc lost over the void, or left lying 15 s, goes back to its thrower; the player it just hit can't grab it for a moment. Bots fetch discs whenever their hand isn't full.

**MapMaker**
- Objects and NPCs preview where they'll go before you click, like props: doors, walls and lasers in the doorway they snap to, pads, traps, lights, movers with what they carry (a whole train), squads with their area. They turn with R.
- Placement previews of models (props, vehicles, a train's locomotive) are really see-through now, and every preview goes away when you switch to another tool.

## 0.4.0 (2026-10-28)

**Effects**
- Muzzle flashes from Binbun's Muzzle Flash VFX (CC0): each gun family has its own flash (short, wide, big, star), drawn on your own gun and on other players' within 45 m (on up to 8 guns at a time; the plain star beyond). Your own is in front of the muzzle at the barrel's height, so the gun never hides it.
- Hits and explosions from Binbun's Stylized Hit FX and Explosion FX (CC0), played by a small player for the packs' Godot particles and shaders: melee hits on bodies, where railgun rounds land, explosions and vehicles blowing up (at most 10 at once).

**Fixes**
- Busy matches no longer freeze: a full hit or explosion effect used to keep trying to add particles for ever (the page stalled, and hosted and dedicated games dropped their players).
- Terrain never shows through a floor: wherever a floor lies over the ground (or within 3 m above it), the ground is lowered just under it, on every map load and with every MapMaker edit of tiles, blocks or terrain (same undo step). Ground flush with a floor made streaks and patches; 16 maps had some.
- Switching to third person shows your character at once: your body stays loaded (hidden) while you play in first person, instead of being built again and standing in as a grey capsule meanwhile.
- The public site no longer makes your browser ask to "access other apps and services on this device" when you open Online: looking for servers on your own computer (LAN) now waits for **Scan**. Pages served from your computer or network still scan by themselves.
- MapMaker: ground floors no longer drawn see-through with the terrain showing through them (Sandgate's rooms looked mossy and streaked in MapMaker but not in play). Floors are put on a level by their top, not their bottom.
- Safari: offline and MapMaker TEST matches no longer fail with "undefined is not an object (evaluating 'o.rawintegrationparameters_new')". The match worker's entry is now a small loader, so Safari no longer loads a second, never-started copy of the physics engine; CI checks no chunk imports from it.

**Online play**
- Away players: idle for 90 s (after a warning), a bot plays your place as "Name (away)" until you move again. A dropped connection (a phone that went to sleep) keeps your place for a minute, a bot playing it, and the game reconnects you by itself ("Reconnecting…") with your body, team and score. Silent connections are noticed within 20 s. Hosts can change the idle time (`AFK_SECONDS`, 0 off).
- Profiles: signed in, pick a username (unique) and a region in Profile. Your username is your name in every match, marked ✓ as a verified account; other players show GUEST. Your Google name is no longer shown anywhere.
- The game browser lists games in your region first and shows each game's region.
- Protections on every host: players idle for 10 minutes are removed (`IDLE_KICK_MINUTES`); at most 10 joins a minute from one network (60 in all), 4 players from one network at once, one place per browser; connections that never say hello are capped. (MULTIPLAYER_SECURITY.md)
- Hosting online: the status line (listed or code only, players, join code) moved from over the score and clock into the Tab scoreboard.
- Hosting from a phone warns that the match stops if the screen turns off.

**Maps**
- The owner publishes maps from MapMaker: signed in as the owner, official maps open as they are (not as a remix) and **Publish** puts the new version live for everyone (the map list, new matches, MapMaker, Host Services), or adds a new official map. The hub checks every map itself and keeps every earlier version (Restore, or back to the built-in one). Only the owner's account can publish; players still upload nothing. A daily workflow copies published maps into the repository on a check branch.
- Your account ID: click **Signed in as …** in the main menu to copy it.
- Removed the maps imported from TimeSplitters MapMaker saves (and the `?imported` list): they didn't convert well. The importer and its tools went with them. Our own homage maps are unchanged.

**Infrastructure**
- The cost budget counts only this project's costs by default (filtered on the `Project` cost allocation tag, or `AppName` with `--budget-tag`; `--budget-scope account` for the whole account). The instance carries both tags.
- No Cognito IDs in the repository: the deploy looks up the shared pool (from its login domain) and Trigger's app client (by name) each run; the hub hands the page its sign-in settings at `/auth-config.js`.
- Removed stray `*.orig` files and ignored them.

**Hosting**
- The Host Service's launcher opens in a window of its own (Edge or Chrome in app mode: no tabs or address bar) instead of a browser tab; a tab is the fallback (`--browser` or `HOST_APP_WINDOW=0` to always use one). Closing it leaves the server running; `launcher` opens it again.

**MapMaker**
- Paths: draw any number of roads, streets, dirt trails, cobbles, flagstones, gravel, sand and boardwalks (Terrain pane → Paths & Roads). Click points, drag them, Shift-click to insert, right-click or Del to remove; style, width, loop and "lay into the ground" per path. Laid paths level the ground along them (following the hills, smoothed), blend their edges and paint the ground under them when the map loads, so moving a path in MapMaker takes its dip with it. Every change is one undo step.
- The palette and the side panel fold away (tabs on their inner edges, \\ and Shift+\\).
- One way to work across tools. Right-click takes back what the tool does (Paint and Walls reset, Scatter clears, Paths, Road and routes remove a point, a placing tool removes a thing of its kind); with Select it opens a menu (Rotate, Duplicate, Focus, Delete…).
- Paint, Walls, Scatter and Erase work as you drag, and a drag undoes in one step. Shift does the opposite (reset, clear), Alt picks (a style, or one piece of a moving build), and Ctrl places without snapping for every placing tool.
- Placing shows a see-through preview of props, vehicles, spawns and pickups where they will land (on the terrain under the pointer, else the level's floor), and dragged things preview where they land.
- Rotation steps per kind everywhere (R, Shift+R for fine steps, the inspector): spawns 45°/15°, props and vehicles 15°/5°, tiles, zones and liquids 90°. Groups turn about their centre.
- Mover and plane routes are drawn on the map with the same hands as Paths.
- A key for every tool (G Paths, Shift+G race Road, N Scatter); Page Up/Down only change level and [ ] only the brush size. One hint line per tool says what click, right-click, R and the modifiers do.
- One home per pane: Nature and Terrain are only in Environment, the backdrop in Environment → Sky; inspector walls and surfaces use the Walls and Paint tools' own options. Undoable removals no longer ask for confirmation.
- Faster edits: an edit rebuilds only what it changed (no terrain rebuild for a moved prop: most of an edit's time on big maps), and terrain meshes build several times faster.

**Menus**
- Match setup, reorganised: the map list has a tab per game mode, a search box, sorting (Featured, A–Z, Size, Favourites), a grid or list view and a star to keep favourite maps (remembered in this browser). Every card is the same size: picture (Featured badge, star), name, a row of short mode tags and the plan. The setup panel goes step by step: Game mode (icon tiles) → Players & teams → Bots → Advanced rules; the step you're on is open, finished ones fold into a line with a check mark (click one to go back), and Start match and Host are always there. The header shows the players and how long the match runs.
- A start-up loading screen (the logo, a progress bar and what's loading) stays until the menu is really ready: the graphics, fonts, the menu scene with your character, the character portraits and the first map pictures. Nothing pops in after it goes; it never waits more than 12 s, and a match or MapMaker opened by a link takes over at once.
- Character Select loads at once: portraits of the built-in characters ship with the site as small pictures (rendered by the "Capture portraits" workflow with the menu's own renderer) instead of being built from each 3D character in your browser; your own designs are still drawn live.
- Portraits framed for any body: head and shoulders from the neck joint to the top of the model (the otter, the cat and big helmets no longer show an eye or a cheek; soldiers keep their heads), and creatures whole from a three-quarter view.
- Map select: every map card is the same size (picture on top, then the name beside the top-down plan); the map's description and modes moved to the setup panel beside the list. Cards no longer stretch with the number of modes or show their picture off-centre.

**MapMaker**
- Moving builds: a mover and the blocks and props it carries are selected, moved, rotated (about the mover, route included), duplicated (the copy carries its own blocks) and deleted as one piece; Alt-click picks a single part. The *Carries* list always shows every carried block. Duplicating a portal pair links the copies to each other.
- Every map, our own included, is now its map file, made and edited in MapMaker: the official maps' build scripts are retired, so an edit made in MapMaker is never overwritten.
- Fixed: placed props drew white (untextured) once you moved on to placing a different prop: the placement preview disposed the materials and textures every copy of its model shares.

**Hosting**
- Tile Trigger Host Service (`packages/host`): a dedicated host on your own computer that people join from trigger.toshiroplay.com (game browser or join code) with no port forwarding, certificates or browser tab. It registers on the hub's broker like a browser host, connects players over WebRTC (node-datachannel), takes TURN credentials from the hub, lists itself as a **Dedicated host**, reconnects after losing the hub (players in the match carry on), and runs the match in a supervised process (restart after a crash or hang, crash-loop protection).
- One download per OS (Windows, macOS, Linux: Node runtime + service + maps, no install) built and attested by CI; double-click opens a server console (live log, `help`, `players`, `kick`, `ban`, `map`, `bots`, `say`, `visibility`, `stop`…), logs rotate in `logs/`. `pnpm host` runs it from the repository.
- `/host` page (Online → Host a dedicated server): hosting in the browser (nothing to install) or the optional Host Service; the download is offered only there, and the page looks for a Host Service on this computer only when opened. Paired with the service (key in the link its window shows), it starts, stops and restarts the server and kicks or bans players. Its control API listens on 127.0.0.1 only, for the official site's pages.
- Kick and ban for dedicated servers, Host Services and Host game hosts (pause menu → Match → Players). Bans hold signed-in players by account (hub-signed account tickets; the host never sees a sign-in token) and guests by browser key and address (weak).
- Listings can't pass for official: names claiming "Official", "ToshiroPlay" or "Tile Trigger" are refused.
- The Host Service launcher: starting the Host Service opens its own page in your browser (on this computer only, in the site's look) with the server console (live log with filters, a command line with suggestions, Tab completion and history) and a right bar of controls: start, stop, restart or end the match; map with its picture and modes; players and bots, team size, people at most; game browser name and visibility; the people playing (kick, ban); a message to everyone; the admin token and bans. Each control runs the console command it shows, and the console window keeps working alongside (`launcher` opens the page again; `--no-open` skips it).

**Loading**
- The first visit shows the main menu much sooner: it downloads about 0.75 MB of JavaScript (gzipped) instead of 4.4 MB. Maps load one at a time when played, opened or drawn (the menu reads a build-time index); the match, MapMaker and Character Designer load when first opened, and the match code and the map Play opens on are fetched while the menu sits idle. Physics starts with the match, WebGPU's engine only when asked for, glTF extensions only when a model uses one. The match worker reuses the page's physics download (docs/LOADING.md).
- CI checks a budget for the JavaScript loaded before the menu (`tools/ci/bundle-budget.mjs`); `tools/perf/first-load.mjs` measures time to the menu and Play → in match on a throttled network.

## 0.3.0 (2026-10-27)

**Bots**
- Safer spawns: spawn points scored on enemy distance, occupancy, recent use and sightlines; big matches spawn in waves and add extra navmesh spawn points when a side has too few.
- Squads of 3–6 with a leader and their own route; each side explores the map's regions; roles: campers, snipers (scoped, long sightlines, relocate after a kill) and lone wolves.

**Multiplayer**
- Browser-hosted 48v48 with friends is playable: friends merge a snapshot backlog instead of falling behind, snapshots send only what changed (about half the upload), compression runs in the match worker, and far players move smoothly between updates.
- Network protocol 4 (delta snapshots): 0.2.0 clients can't join 0.3.0 hosts or servers.
- Privacy page (/privacy).

**Hosting**
- The Lightsail box no longer builds the site. CI packages each green build (reproducible tarball, build.json, SHA-256 sums), attests it with Sigstore build provenance and publishes it to GitHub Releases (`main-latest`, `vX.Y.Z`, `check-builds`); `sudo tiletrigger-update` downloads the build for the exact commit, verifies it, switches to it in seconds and rolls back on a failed health check (`--rollback`, `--release`, `--status`; optional hourly timer). `--build-here` is the only way to build on the box.
- The hub restarts only when its own code changes; a site-only update is served at once. It runs as one Node process with production dependencies only.
- The hub only serves files inside the site folder (a sibling folder whose name starts the same is no longer reachable).

## 0.2.0 (2026-10-27)

**Gunplay**
- Arcade feel pass on the seven benchmark weapons (pistol, heavy revolver, SMG, rifle, shotgun, precision rifle, rockets); shotgun pellet fix; lighter movement spread; bullets slowed by water.
- The Training Range is now the gunplay test arena.

**Big matches (up to 48v48)**
- The match runs in a Web Worker; bot AI is cheaper in clumps.
- Characters draw as 2 meshes; destructibles, pickups, props and foliage are batched; far characters animate at a lower rate and cast no shadows in crowds.
- Snapshot catch-up merging and non-blocking texture reads cut warm-up stalls.

**Look and feel**
- Smoother running and strafing (planted feet, blended gaits), smooth remote movement, even frame pacing.
- Glass that reflects, cracks and shatters (breakable and bulletproof); new water with waves, shoreline foam and splashes.
- Menu rifle grip and first-load flicker fixes.

**Content**
- Match setup screen: 2–8 teams of any size, saved setups, Host button.
- Map pictures and plans for every map; Set thumbnail in MapMaker.
- MapMaker palette: colour-coded tabs, picture atlases, search, favourites.
- Wild West, dungeon and fence packs; fence and wall borders; Mercy Ward and Dustwater redressed.
- New characters: Goblin, Wealthy Otter, Boglurker, Salamander Warlord, Hyena Warrior, Elder Tomo, The Visitor, Biscuit, Flt. Lt. Ember, Cap'n Barnacle, Big Bogdan.
- New models: Ironclad revolver, Spin Gun, arc-cannon turret; oak, birch, fir, banana plant, shrub, fern, eelgrass, rock spires, rock pile, control cabinet, burnt-out car, dinosaur statue.
- Map review: 10 maps removed, 9 retired.

**Online**
- Multiplayer direction, review, security and protocol docs; CloudFormation template and CloudShell deploy script for the Lightsail hub and relay.

## 0.1.0

Everything before versioning started.
