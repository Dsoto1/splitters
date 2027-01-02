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

## Found while trying it out (2027-01-02)

- **An id is taken by a section too.** Edits run on the map with each building in one piece, where the other sections'
  ids don't show. Whoever names a new piece asks `defIdsTaken`; an edit that would still take a section's id is refused.
- **A post under something hanging more than 32 m up** is laid as several blocks, one on the other (`blockLengths`): a
  block in the format is at most 32 m tall.
- **The ground as played stops 50 m down**, the lowest the format has (`LOWEST_GROUND`, `map/settle.ts`). It followed the
  floors of the deepest basements further, and the match refused the map. Their rooms are cut out of the ground all the same.

- **Linked copies have their sections in one order**, whatever order the map lists them in, and in a row of copies the
  sections that belong together are those lying the same way off in every copy (`shiftsShared`). An edit used to go to the
  other copies by the order in the list.

## What a full tower takes of a map

A tower of 4 by 4 bays from level -16 to 16 with a stair on every storey: 4 set pieces of 1,024, 4 of the map's own 64,
about 710 KB of its 3 MiB, 1,422 blocks as played. It reaches 16 without meeting a limit of the map. Where a map has no
room for one more section the edit is refused ("This building needs more sections than the map has room for: ...") and
nothing changes. Linked copies share their pieces. Sections that no longer fit together (one deleted, moved, or written
by an older version) are buildings of their own; nothing is lost.

## What it costs (software drawing, this container, main before and this branch after)

| | main | this branch |
| --- | --- | --- |
| St. Jasper's: one edit drawn / moved / Build tool refresh (the 200 ms gate) | 116 / 63 / 64 ms | 115 / 66 / 65 ms |
| Tower of 16 storeys, a wall pointed at / clicked and drawn / a drag step | 27 to 29 / 123 / 5 ms | 27 to 28 / 125 to 138 / 5 ms |
| Tower of 33 storeys, the same | 13 to 30 / 66 to 116 / 3 to 5 ms | 59 to 79 / 106 to 137 / 3 to 6 ms |
| Tower of 33 storeys, a frame, five views | 233 to 380 ms | 235 to 395 ms |
| Tower of 33 storeys, draws in the editor, five views | 42 to 103 | 56 to 131 |

On main the 33 storeys are four buildings that don't know each other, as nobody could build them in one. So its edits work
out a quarter of the tower, and it has fewer posts under the overhangs (the editor draws each slanted brace by itself; that is
the difference in draws). Every shipped map's set pieces come out the same as on main, part for part.
