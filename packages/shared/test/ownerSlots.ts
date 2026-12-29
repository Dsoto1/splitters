/**
 * The official maps the owner is replacing with versions of their own, published in their place (docs/HOSTING.md, "A new
 * version in an official map's place"). The slot stays: the ID, Story's mission, the rotation. What is on the map
 * changes when the owner says, not with a commit of ours, so the tests ask of these what they ask of any map and
 * nothing that is written down by hand for the one there today (its sound bed, its look, its category). Once one is
 * settled, take it off this list and write those down again.
 */
export const OWNER_SLOTS: ReadonlySet<string> = new Set(['jungle_steps', 'vinefall_sanctum', 'step_temple']);
