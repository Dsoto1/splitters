import { coreMaterials, selectionFinish, selectionFinishCommand } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, plural, row, small } from './editorDom.ts';

/**
 * (DYERS-TOOLS D) The Material and Tint rows of the blocks and props selected (shared editor/blockFinish.ts): on one
 * block's card the Tint alone (its Material row is there already), with several selected both. Null: nothing here takes either.
 */
export function finishRows(app: EditorApp, ids: readonly string[], one = false): HTMLElement | null {
  const now = selectionFinish(app.doc, ids);
  if (!now.blocks && !now.props) return null;
  const box = document.createElement('div');
  box.id = 'ed-finish';
  const set = (label: string, change: Parameters<typeof selectionFinishCommand>[2]) => {
    const cmd = selectionFinishCommand(app.doc, ids, change);
    if (cmd) app.run(label, cmd);
  };
  if (now.blocks && !one) {
    const mats = document.createElement('select');
    mats.id = 'ed-finish-material';
    if (now.material === undefined) mats.append(new Option('Mixed: each its own', '@mixed'));
    mats.append(new Option("Theme's floor paint", ''), new Option("Theme's cover paint", '@solids'));
    for (const m of coreMaterials.all()) mats.append(new Option(m.displayName, m.id));
    mats.value = now.material === undefined ? '@mixed' : (now.material ?? '');
    mats.addEventListener('change', () => mats.value !== '@mixed' && set(`Material of ${plural(now.blocks, 'block')}`, { material: mats.value || null }));
    box.append(row(now.props ? `Material (${plural(now.blocks, 'block')})` : 'Material', mats));
  }
  const takes = now.blocks - now.themed + now.props;
  if (takes) {
    const tint = document.createElement('input');
    tint.type = 'color';
    tint.id = 'ed-finish-tint';
    tint.title = 'Coloured over the material it has: it can only darken it, so a pale material takes a colour best';
    tint.value = now.tint ?? '#ffffff';
    tint.addEventListener('change', () => set(one ? 'Tint block' : `Tint ${plural(takes, 'thing')}`, { tint: tint.value }));
    box.append(row(now.tint === undefined ? 'Tint (mixed)' : 'Tint', tint));
    if (now.tint !== null) {
      const none = button('No tint', () => set('Take the tint off', { tint: null }));
      none.id = 'ed-finish-untint';
      box.append(none);
    }
  }
  if (now.themed) box.append(small(one ? "The theme's paint takes no tint: give it a material first." : `${plural(now.themed, 'block')} in the theme's paint ${now.themed === 1 ? 'takes' : 'take'} no tint: give ${now.themed === 1 ? 'it' : 'them'} a material first.`));
  return box;
}
