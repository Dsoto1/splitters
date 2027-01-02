# Long buildings: one building in sections (LONG-BUILDING)

A building in MapMaker is stored in one piece, and the map format holds a piece to 8 levels up, 8 down, 16 storeys,
1,024 parts and 256 cells. A map is 32 levels tall. Where a building no longer fits in one piece, the Build tool parts
it into **sections** by itself. Whoever builds goes on with one building and is never asked about sections.

No limit of the format is raised, and nothing is added to it: a section is an ordinary placement of an ordinary
building, within today's limits. A building that fits in one piece is stored exactly as before.

## How the sections of one building know each other

Each section's definition has the `family` `building_<tag>` instead of `building` (a free word in the format). The tag
is the same for all sections of a building. A section whose datum is not the building's ground adds how far off it is:
`building_<tag>_u8` stands 8 levels up, `building_<tag>_d8` 8 down. Placements with one tag, one turn and one ground
that touch are one building (at most one placement of each definition, so linked copies side by side stay two).

## Where the cut runs

Always along whole bays and whole storeys, never through a bay.

1. **A bay stays where it is.** An edit never moves a bay to another section unless its section is over a limit. So an
   edit rewrites the sections it touches, and the others stay the same objects.
2. **A new bay joins the section beside it** on its storey, else the one below, else the one above, if that section may
   hold that level. Sections at the ground hold levels −8 to 7 (from the building's ground), the others 8 levels each.
3. **Over a limit, a section is cut in two.** Too many parts or ways in: between two storeys, at the ground if it
   has storeys on both sides of it, else in the middle. One storey, or too many stairs, decks or holes on a storey, too
   many cells or too far from its anchor: sideways, between two rows of bays, where no stair's own bays are cut.

## Who owns what at a cut

There is one wall and one floor at each cut, never two. The parts of every section are worked out from the whole
building, and each section keeps its own. That is what makes the sections together equal to the building in one piece.

| At the cut | Belongs to |
| --- | --- |
| A wall, opening or door on the side between two bays | the section of the side's first bay (south or west of it) |
| The floor between two storeys | the section of the storey it is the floor of (the upper one) |
| Walls under that floor | their own storey's section; they stop under the slab as they always do |
| A post where walls meet | the section of the first bay round the corner (south-west first) |
| Roof and ceiling slabs | the section of the bay they lie over; none where a storey of another section goes on above |
| A parapet | the section under its middle; it runs on over the cut in one piece |
| Stairs, ladders, decks, steps | the section of the bay they start in; the floor above is open over them, railed |
| Supports under an overhang | the section that hangs; they stand on whatever section is under them |
| Trim | the part it dresses; the foot of the walls (plinth band, damp) only at the building's lowest storey, a cornice only where there is a roof |

A terrace, balcony or overhang at a cut keeps its roof, parapet, rails and finishes: the rule asks the whole building,
so a cut is no edge of it.

## Editing

The Build tool works on the whole. Before an edit the sections are put together into one building, the tool changes it as it
changes any building, and the result is parted again by the rules above. Every tool therefore works across the cuts, and
one edit is one undo step. Selecting, moving, copying and deleting take all sections.

An edit that fits no section changes nothing, and says which limit and where.

Not parted: a structure in the Structure Designer or your library, and a mirrored building. Their refusals stay as they are; a building in sections says so when it is opened in the designer
or saved to the library.
