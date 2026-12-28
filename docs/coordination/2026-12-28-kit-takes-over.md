# Our camp, tomb and vessel pieces take over from the old ones

28 December 2026, lane A, the menu helper's session (KIT-TAKES-OVER). The 23 pieces of `2026-12-27-camp-kit.md` now stand where the old ones stood, on every map, by alias (docs/CONTENT_PIPELINE.md, "Aliases"). The old wall banner goes with them: `prop.dg_banner` is `kit.wall.banner` in red. No map file is edited, and MapMaker still opens a map as it was made.

Lands only after version 0.13.0 is out and lane B has checked an older page against a newer host.

## 1. What changes places

24 aliases in `content/kitprops.json`: the 23 of `2026-12-27-camp-kit/pairs.json`, each to its first, neutral look, and `prop.dg_banner` to the banner's red look (`variant` 1, `ownSize`: ours is 1.55 m wide, the old one 1.554, and neither collides).

As played, 342 pieces on 40 maps change: 310 of the 23 on 39 maps, 22 banners placed on five maps, and 10 banners that come out of a set piece:

- **St. Jasper's, four:** the Refectory Bay (`setpiece.refectory_bay`) names the old banner, so the four in the refectory (x 21.6, 29.6, 37.6 and 45.6, z −91.66) come through the alias. They turn from the old deep red to ours in the same place. Whether they become the academy's purple is the owner's open question and would come through the set piece.
- **The coverage map, six,** the same way.

The saloon's scenery belt outside the map names our cart now (`packages/client/src/backdrop.ts`).

## 2. The ways and the cover are the same

`node --experimental-transform-types --no-warnings docs/coordination/2026-12-28-kit-takes-over/same.mts` compares every map as played, once with the old pieces and once with ours. **On all 40 maps that hold one, the match's collision geometry is identical:** the same boxes in the same order, 0.0000 m apart, with the same say in walking, climbing and the bots' ground. Bots' ways and sight, footing and what stops a player cannot differ. Health is the same too.

Rounds meet the drawn shape, not the boxes, so that was measured with `tools/content/compare-pieces.mts` for every pair on main of 28 December: 14 collide and all 14 are within every limit, 10 collide with nothing. No reason had to be written down. The table is in section 3 of the camp kit's page; it came out equal.

## 3. How a hit looks and sounds

A kit piece takes both its stopping power and its sound from one surface type. To keep what the old cart and boat did to a round, ours had been `sheet_metal` and `concrete`, and would have rung like sheet metal and knocked like stone where the old ones splinter like wood. Two surface types are new for that, named for what they do and not after a piece:

| Type | To a round | Mark, splinters, sound, steps | Used by |
|---|---|---|---|
| `planks_as_sheet` | thin metal | wood | `kit.camp.cart` |
| `planks_as_concrete` | concrete | wood | `kit.camp.rowboat` |

`packages/shared/test/surfaceTypes.test.ts` fires the same rounds of three weapons at each from eight sides, once with the new type and once with the plain class, somebody standing behind: every event and what that player has left are equal. With wood's own class it fails. A piece of planks that has to keep a third class gets its type the same way.

What else sounds different, none of it with another effect on a round:

- The barrel rings as thin sheet instead of heavy plate.
- Tents and shelters answer with fabric's soft hit instead of concrete's dust.
- Ten pieces nothing collides with have the class of what they are made of now (`REMATERIALLED` in `packages/shared/test/kitProps.test.ts`). No round reaches them.
- The shards of the urn and the vase are the clay's colour.

## 4. Drawn no heavier from where it counts

An alias's second level may have no more triangles than the piece it stands in for. Two were over and were mended in their generators:

- **The log:** its branch stubs are three-sided from level 1. 434 / 87 / 29 triangles, before 434 / 96 / 32; the old log has 88.
- **The wall banner:** its pole is seven-sided at level 1. 1,496 / 557 / 96, before 1,496 / 588 / 96; the old banner has 564.

