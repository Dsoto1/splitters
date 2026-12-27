/**
 * What to put in place of a prop, how large and turned how: the rows "Replace all" on a prop's card (inspector.ts) and
 * the Replace of a set piece's own props (setPieceDefEdit.ts) share. operations.ts propSwap does what they say.
 */
import { ENV_SPECIES, getKitFamily, type ReplaceSize } from '@tiletrigger/shared';
import { fillWhenOpened, row, type ChoiceGroups } from './editorDom.ts';
import { REPLACEMENTS, offeredProps } from './paletteCatalog.ts';

/** The rows for one `model`, appended to `el`, their controls' ids starting with `id`; and what is chosen in them. */
export function replaceRows(el: HTMLElement, model: string, id: string): { to(): string; name(): string; size(): ReplaceSize; turn(): number } {
  const target = document.createElement('select');
  target.id = `${id}-with`;
  // Every prop and every look of it, by group, in the list's order: [label, value] pairs.
  const groups: ChoiceGroups = [];
  const species: [string, string][] = [];
  for (const s of ENV_SPECIES)
    for (const v of s.variants) {
      const value = v.index ? `${s.id}#${v.index}` : s.id;
      if (value !== model) species.push([`${s.displayName} (${v.name})`, value]);
    }
  groups.push(['Our species', species]);
  for (const [category, props] of offeredProps()) {
    const group: [string, string][] = [];
    for (const def of props.filter((d) => d.id !== model)) {
      group.push([def.displayName, def.id]);
      // A kit family's other looks (content/kitProps.ts), each its own choice: a retired piece's replacement can
      // be one of them (the striped barrier, the blue container).
      for (const v of getKitFamily(def.id)?.variants ?? []) {
        if (v.index) group.push([`${def.displayName} (${v.name.replace(/_/g, ' ')})`, `${def.id}#${v.index}`]);
      }
    }
    if (group.length) groups.push([category, group]);
  }
  fillWhenOpened(target, groups, REPLACEMENTS[model]);
  el.append(row('With', target));
  const size = document.createElement('select');
  size.id = `${id}-size`;
  size.append(new Option('Keep height', 'height', true, true), new Option('Keep scale', 'scale'), new Option('Keep length', 'length'), new Option('Fit inside', 'fit'));
  size.title = 'Keep length: the longest side across the ground stays as it was (rows of hedges or walls stay closed). Fit inside: nowhere larger than the old one (ways and cover stay as they were)';
  el.append(row('Size', size));
  const turn = document.createElement('select');
  turn.id = `${id}-turn`;
  turn.title = 'Turn every new piece by this much (for a piece modelled along the other axis)';
  turn.append(new Option('As placed', '0', true, true), new Option('+90°', '1'), new Option('180°', '2'), new Option('−90°', '3'));
  el.append(row('Turn', turn));
  return { to: () => target.value, name: () => target.selectedOptions[0]?.textContent ?? target.value, size: () => size.value as ReplaceSize, turn: () => Number(turn.value) };
}
