# ARMS-RUST: arms drawn alone in the wrong colours (28 December 2026)

Branch `wip/arms-rust` off main d9d3b17a5. On a split screen, with First person: Arms only, and in seats, a whole-body
character wears the shared arms (`ranger_arms_m/f`), dyed in colours read off its model.

## Cause: three faults in the dyeing, on nearly everybody

1. **Hands tinted twice.** The hands' picture is skin-coloured already and was multiplied by the character's skin. Reckoned
   for all 234: the hand's colour is off by more than 10 (CIE76) on 230, by more than 20 on 138.
2. **Sleeves too dark and too strong in colour.** They were shaded against the middle lightness of the whole ranger outfit
   (0.16); the arms' part of it has 0.10. Cai's skin-coloured forearm came out orange.
3. **Gloves in the upper arm's colour,** which is off the screen: Cai's red cuffs, a policeman's blue sleeve. On 52 of 234
   it is plainly another colour than the forearm's.

The first reading (bare arms drawn as sleeves and bracers in skin and rust, about 96 characters) was part of it: 3.

## The mend

`content/dye.ts` and `content/characters.ts`: the tint is divided by the hands' own picture; sleeves and gloves are shaded
against the arms' part; gloves take the hand's colour; women's arms leave off the ranger's bracers with their buckles. The
same draws (one fewer for women), no new file, no new download, no change to grips, bodies or part-built looks.

**Ten colours read anew.** The colour of a part was the median of its red, green and blue apart: on Brickman (red, blue and
white bricks) a violet nobody wears. Where hardly any of a part has its median colour, the reading now takes the one most of
it is near (`mainColour`, arm-colours.mjs). Taken over for ten: Brickman, the clown, the pink and the fishbowl alien, the
dark astronaut, the royal engineer, the penguin king, Rourke, the skeleton biker, T-350 in a suit. The other readings in
`content/grip-fit.json` are as they were (many are a shade off today's models; the next grip fit brings them up to date.
Look at Windup Bot's then: read anew his red sleeve comes out peach).

## Pictures

- `close.jpg`: eight characters near: whole body, arms before, arms after.
- `sheet-1.jpg` (hand and forearm of like colour), `sheet-2.jpg` (the rest): all 234; the body, whole body in first person,
  arms before, arms after.
- `split-2-and-4.jpg`: a match with two and with four players, after.

## What stays

- One colour per part: no patterns, cuffs or tattoos; a bare forearm under a dark glove comes out dark where most of
  the forearm is the glove (Biker girl).
- The shared arms and their pictures are from the Quaternius pack (in the list of what still ships of theirs). Each
  character's own arms (`<id>_fparms.glb`, 91 MB in all, used by nobody) were tried in the same poses: right in colour,
  but they end in torn strips halfway along the forearm, in view. They would need cutting anew before they could take over.
