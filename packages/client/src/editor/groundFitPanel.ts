import { GROUND_FIT_BLEND_RANGE, convertTileCommand, convertibleTile } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, row, small } from './editorDom.ts';

/** The two ways down, by how much is picked: each prop onto what is under it, or all of it as it stands onto the ground (TWO-SETTLES). */
export const settleNames = (picked: number): { props: string; all: string } =>
  picked > 1 ? { props: "Settle each prop on what's under it", all: 'Settle as one onto the ground' } : { props: "Settle on what's under it", all: 'Settle onto the ground' };

/**
 * The inspector's Ground section for a selection on a map with terrain (groundFit.ts): Fit ground to this (the
 * ground raised or lowered to meet the build and eased into the ground about), Settle onto the ground (the build
 * moved instead), and how far the ground is eased. One undo step each.
 */
export function groundFitSection(app: EditorApp): HTMLElement {
  const box = document.createElement('div');
  box.className = 'ed-ground-fit';
  const fit = button('Fit ground to this', () => app.edits.fitGround());
  fit.id = 'ed-fit-ground';
  fit.title = 'Raise or lower the ground under and round this to meet its base, eased into the ground about (the ground changes; this stays). A floor slab with walls on it gets the ground flush with its top; a lone platform stands on it. Props on the moved ground are re-bedded. One undo step';
  const settle = button(settleNames(app.selCount()).all, () => app.edits.settleOnGround());
  settle.id = 'ed-settle-ground';
  settle.title = 'Move this down or up onto the ground under it (this moves; the ground stays): blocks and props until nothing hangs, tiles and set pieces by whole levels. One undo step';
  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  buttons.append(fit, settle);
  const blend = document.createElement('input');
  blend.type = 'number';
  blend.id = 'ed-fit-blend';
  blend.min = String(GROUND_FIT_BLEND_RANGE.min);
  blend.max = String(GROUND_FIT_BLEND_RANGE.max);
  blend.step = '1';
  blend.value = String(app.groundBlend);
  blend.addEventListener('change', () => {
    const v = Number(blend.value);
    if (Number.isFinite(v)) app.groundBlend = Math.max(GROUND_FIT_BLEND_RANGE.min, Math.min(GROUND_FIT_BLEND_RANGE.max, v));
    blend.value = String(app.groundBlend);
  });
  const blendRow = row('Blend (m)', blend);
  blendRow.title = 'How far from it the ground is eased back into the ground about (0: only under it). Where the ground is far above or below, the bank runs further so it can be walked';
  box.append(small('Ground'), buttons, blendRow);
  return box;
}

/** The end of Fit's toast: how many props on the moved ground were re-bedded with it (groundFit.ts). */
export function groundFitRebedNote(n: number): string {
  return n ? `; ${n} prop${n === 1 ? '' : 's'} on it re-bedded` : '';
}

/**
 * The inspector's Build section for any selection (MapMaker phase 0): Add supports… under hanging floors and Add
 * ceiling… on any tile, set piece or blocks (buildPartsDialog.ts), beside the Ground section's Fit and Settle.
 */
export function buildPartsSection(app: EditorApp): HTMLElement {
  const box = document.createElement('div');
  box.className = 'ed-build-parts-section';
  const supports = button('Add supports…', () => app.edits.addSupports());
  supports.id = 'ed-add-supports';
  supports.title = 'Posts, beams, braces and footings under the hanging part of the selected floors, down to the ground or the floor below (one group, one undo step)';
  const ceiling = button('Add ceiling…', () => app.edits.addCeiling());
  ceiling.id = 'ed-add-ceiling';
  ceiling.title = 'A roof, skylight, beamed roof or vault over the selection: tiles take it as their Ceiling option, set pieces and blocks get it built at the top of their walls (one undo step)';
  const up = button('Build up', () => app.edits.buildUp());
  up.id = 'ed-build-up';
  up.title = 'A storey over each selected room or tile on the level above: its walls and windows copied, doors as solid walls, its floor the ceiling below (one undo step; stairs, towers and buildings from a model can\'t take one)';
  up.disabled = !app.selection.tiles.length;
  // Convert to parts (MapMaker phase 1, question 9a: on request only): one plain room tile becomes a building of parts.
  const one = app.selection.tiles.length === 1 && !app.selection.entities.length ? app.doc.classicStructure.tiles.find((t) => t.id === app.selection.tiles[0]) : undefined;
  const why = one ? convertibleTile(one) : 'Select one room tile';
  const convert = button('Convert to parts', () => {
    if (!one) return;
    const r = convertTileCommand(app.doc, one.id, undefined, app.placeLib);
    if (app.run('Convert to parts', 'error' in r ? r : r.command) && !('error' in r)) app.setSelection({ tiles: [], entities: [], setPieces: [r.placement] });
  });
  convert.id = 'ed-convert-parts';
  convert.disabled = !!why;
  convert.title = why ?? 'Make this room a building of parts on the 4 m bay grid (the Build tool edits it): the same walls, openings and floor, one undo step';
  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  buttons.append(supports, ceiling, up, convert);
  box.append(small('Build'), buttons);
  return box;
}
