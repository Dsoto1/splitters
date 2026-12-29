/**
 * Trim… on one of My styles (STYLE-TRIM F2b; shared editor/lookTrim.ts): a patterned band, a damp base and a cornice of a
 * mapmaker's own choosing, in the style itself. Everything that wears it follows: buildings, and the walls marked on the
 * card of a set piece of your own. Drawn only.
 */
import {
  DAMP_SHADES,
  ROLE_LABELS,
  TRIM_LABELS,
  coreMaterials,
  dampLook,
  dampShadeOf,
  lookUses,
  otherTrim,
  updateLookCommand,
  withLookTrim,
  type DampShade,
  type SetPieceLookDef,
  type SetPieceMaterialRole,
  type TrimLook,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { $ } from './editorDom.ts';
import { LOOKS_FULL, lookLibraryHasRoom, saveLook } from './storage.ts';

/** Materials whose pattern is one band high: laid as a band it shows whole repeats. */
const BANDS: ReadonlySet<string> = new Set(['stepped_band', 'fan_tile']);
/** The style's own materials a band or cornice can be in. */
const ROLES = ['stone', 'trim', 'wood', 'metal'] as const satisfies readonly SetPieceMaterialRole[];

const valueOf = (v: TrimLook | undefined): string => (!v ? '' : 'role' in v ? `role:${v.role}` : v.material);
/** The choices of a band or cornice: none, the style's own materials, or one from the library (`bands`: patterned ones first). */
function fill(sel: HTMLSelectElement, now: TrimLook | undefined, bands: boolean): void {
  sel.replaceChildren(new Option('None', ''));
  const group = (label: string, options: [string, string][]): void => {
    if (!options.length) return;
    const g = document.createElement('optgroup');
    g.label = label;
    for (const [value, name] of options) g.append(new Option(name, value));
    sel.append(g);
  };
  const all = coreMaterials.all().filter((m) => m.category !== 'Ground');
  const patterned = bands ? all.filter((m) => BANDS.has(m.pattern)) : [];
  group('Patterned', patterned.map((m) => [m.id, m.displayName]));
  group("The style's own", ROLES.map((r) => [`role:${r}`, ROLE_LABELS[r]]));
  for (const c of [...new Set(all.map((m) => m.category))]) group(c, all.filter((m) => m.category === c && !patterned.includes(m)).map((m) => [m.id, m.displayName]));
  // (One this build hasn't got stays what it is until another is picked.)
  const value = valueOf(now);
  if (value && !value.startsWith('role:') && !all.some((m) => m.id === value)) sel.append(new Option(`${value} (not in this version)`, value));
  sel.value = value;
}
/** What a choice means; the one it was keeps its tint and shade. */
const chosen = (value: string, was: TrimLook | undefined): TrimLook | null => (!value ? null : value === valueOf(was) ? was! : value.startsWith('role:') ? { role: value.slice(5) as SetPieceMaterialRole } : { material: value });

export function openLookTrimDialog(app: EditorApp, look: SetPieceLookDef): void {
  const dialog = $<HTMLDialogElement>('ed-trim-dialog');
  const [band, damp, cornice] = [$<HTMLSelectElement>('ed-trim-band'), $<HTMLSelectElement>('ed-trim-damp'), $<HTMLSelectElement>('ed-trim-cornice')];
  const was = look.building?.trim;
  $('ed-trim-title').textContent = `Trim of "${look.displayName}"`;
  const n = lookUses(app.doc, look.id);
  $('ed-trim-note').textContent = `Drawn on buildings in this style, and on walls you mark on the card of a set piece of your own. It changes only what is seen, never what you stand on or shoot at.${n ? ` ${n} here wear${n === 1 ? 's' : ''} it and change${n === 1 ? 's' : ''} with it.` : ''}`;
  fill(band, was?.frieze, true);
  fill(cornice, was?.cornice, false);
  const shade = dampShadeOf(look);
  damp.replaceChildren(new Option('None', ''), ...(Object.keys(DAMP_SHADES) as DampShade[]).map((k) => new Option(k[0]!.toUpperCase() + k.slice(1), k)), ...(shade === 'own' ? [new Option('As it is (its own)', 'own')] : []));
  damp.value = shade ?? '';
  // What else it was saved with, each a tick: off takes it out.
  const others = otherTrim(look).map((kind) => {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = true;
    box.dataset.trim = kind;
    const label = document.createElement('label');
    label.className = 'ed-dialog-check';
    const words = document.createElement('span');
    words.textContent = `${TRIM_LABELS[kind]}${kind === 'plinth' ? ' (stands before a damp base and hides most of it)' : ''}`;
    label.append(box, words);
    return { kind, box, label };
  });
  $('ed-trim-others').replaceChildren(...others.map((o) => o.label));
  $('ed-trim-others').hidden = !others.length;
  $<HTMLButtonElement>('ed-trim-cancel').onclick = () => dialog.close();
  $<HTMLButtonElement>('ed-trim-ok').onclick = () => {
    const next = withLookTrim(look, { frieze: chosen(band.value, was?.frieze), cornice: chosen(cornice.value, was?.cornice), ...(damp.value === 'own' ? {} : { damp: damp.value ? (damp.value === shade ? was!.damp! : dampLook(damp.value as DampShade)) : null }) }, others.filter((o) => !o.box.checked).map((o) => o.kind));
    // Kept in your library where it is one of yours; one that came with the map changes there alone.
    if (app.pieces.myLooks.has(look.id)) {
      if (!lookLibraryHasRoom(look.id)) return app.toast(LOOKS_FULL, true);
      if (!saveLook(next)) return app.toast('Could not save to browser storage: free some space, or Export your maps', true);
    }
    dialog.close();
    const cmd = updateLookCommand(app.doc, next);
    if (cmd) app.run(`Trim of ${look.displayName}`, cmd);
    app.pieces.loadMyLooks();
    app.toast(`"${look.displayName}": ${next.building ? 'trim set' : 'no trim'}${n ? `, ${n} here show${n === 1 ? 's' : ''} it` : ''}`);
  };
  dialog.showModal();
}
