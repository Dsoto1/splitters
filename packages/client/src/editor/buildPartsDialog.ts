import {
  CEILINGS,
  CEILING_LABELS,
  SUPPORT_SPACING,
  SUPPORT_STYLES,
  SUPPORT_STYLE_LABELS,
  type Ceiling,
  type CeilingResult,
  type MapDocument,
  type Selection,
  type SupportStyle,
  type SupportsResult,
} from '@tiletrigger/shared';

/**
 * Add supports… and Add ceiling… (MapMaker phase 0; the commands: shared editor/supports.ts and editor/ceilings.ts),
 * from the selection menu and the inspector, beside Fit ground, Settle and Cut ground. Each dialog says beforehand
 * what it will build, or why it can't, as Mirror… does; one command, one undo step.
 */
export interface BuildPartsHost {
  doc(): MapDocument;
  selection(): Selection;
  supports(doc: MapDocument, sel: Selection, opts: { style: SupportStyle; spacing: number; braces: boolean }): SupportsResult | { error: string };
  ceiling(doc: MapDocument, sel: Selection, ceiling: Ceiling): CeilingResult | { error: string };
  apply(label: string, r: { command: SupportsResult['command'] }, note: string): void;
  root: HTMLElement;
}

/** The last choices, kept while MapMaker is open. */
const last = { style: 'timber' as SupportStyle, spacing: SUPPORT_SPACING.bay as number, braces: true, ceiling: 'roof' as Ceiling };

function dialogShell(id: string, title: string, note: string, body: string, goLabel: string, root: HTMLElement) {
  document.getElementById(id)?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = id;
  dialog.className = 'ed-mirror ed-build-parts';
  dialog.innerHTML = `<h2>${title}</h2><p class="ed-note">${note}</p>${body}<p class="ed-note ed-build-why"></p><div class="ed-dialog-actions"><button class="primary ed-build-go">${goLabel}</button><button class="ed-build-cancel">Cancel</button></div>`;
  root.append(dialog);
  const why = dialog.querySelector<HTMLElement>('.ed-build-why')!;
  const go = dialog.querySelector<HTMLButtonElement>('.ed-build-go')!;
  dialog.querySelector('.ed-build-cancel')!.addEventListener('click', () => (dialog.close(), dialog.remove()));
  dialog.addEventListener('close', () => dialog.remove());
  return { dialog, why, go };
}

export function openSupportsDialog(host: BuildPartsHost): void {
  const { dialog, why, go } = dialogShell(
    'ed-supports-dialog',
    'Add supports',
    'Posts under the hanging part of the selected floors, on their outer edge, each down to the ground or the floor below, with a footing, a beam under the edge and braces where the drop is over 3 m. Built as blocks in one group: a click picks them all; Delete takes them away.',
    `<label class="ed-dialog-field"><span>Style</span><select id="ed-supports-style">${SUPPORT_STYLES.map((s) => `<option value="${s}">${SUPPORT_STYLE_LABELS[s]}</option>`).join('')}</select></label>
     <label class="ed-dialog-field"><span>Posts every</span><select id="ed-supports-spacing"><option value="4">1 bay (4 m)</option><option value="8">2 bays (8 m)</option></select></label>
     <label class="ed-mirror-check"><input type="checkbox" id="ed-supports-braces"> Braces (knee braces over 3 m, cross bracing on tall runs; kept clear of anyone walking under)</label>`,
    'Add supports',
    host.root,
  );
  const style = dialog.querySelector<HTMLSelectElement>('#ed-supports-style')!;
  const spacing = dialog.querySelector<HTMLSelectElement>('#ed-supports-spacing')!;
  const braces = dialog.querySelector<HTMLInputElement>('#ed-supports-braces')!;
  style.value = last.style;
  spacing.value = String(last.spacing);
  braces.checked = last.braces;
  const plan = () => host.supports(host.doc(), host.selection(), { style: style.value as SupportStyle, spacing: Number(spacing.value), braces: braces.checked });
  const update = () => {
    const r = plan();
    go.disabled = 'error' in r;
    why.classList.toggle('err', 'error' in r);
    why.textContent = 'error' in r ? `Can't: ${r.error}` : `Adds ${r.posts} post${r.posts === 1 ? '' : 's'} (the longest ${r.deepest} m), ${r.beams} beam${r.beams === 1 ? '' : 's'}, ${r.braces} brace${r.braces === 1 ? '' : 's'} and ${r.footings} footing${r.footings === 1 ? '' : 's'}.`;
  };
  for (const el of [style, spacing, braces]) el.addEventListener('change', update);
  update();
  go.addEventListener('click', () => {
    const r = plan();
    if ('error' in r) return update();
    Object.assign(last, { style: style.value, spacing: Number(spacing.value), braces: braces.checked });
    dialog.close();
    dialog.remove();
    host.apply('Add supports', r, `Added ${r.posts} ${SUPPORT_STYLE_LABELS[style.value as SupportStyle].toLowerCase()} post${r.posts === 1 ? '' : 's'}, ${r.beams} beam${r.beams === 1 ? '' : 's'} and ${r.braces} brace${r.braces === 1 ? '' : 's'} (one group)`);
  });
  dialog.showModal();
  go.focus();
}

export function openCeilingDialog(host: BuildPartsHost): void {
  const { dialog, why, go } = dialogShell(
    'ed-ceiling-dialog',
    'Add ceiling',
    'The room options\' Ceiling for anything selected: tiles take it as their own option (corridors, pack pieces, stairs\' tops, rooms; left off where something is built on top). Set pieces and blocks get it built as blocks at the top of their walls, in one group.',
    `<label class="ed-dialog-field"><span>Ceiling</span><select id="ed-ceiling-pick">${CEILINGS.map((c) => `<option value="${c}">${CEILING_LABELS[c]}</option>`).join('')}</select></label>`,
    'Add ceiling',
    host.root,
  );
  const pick = dialog.querySelector<HTMLSelectElement>('#ed-ceiling-pick')!;
  pick.value = last.ceiling;
  const plan = () => host.ceiling(host.doc(), host.selection(), pick.value as Ceiling);
  const update = () => {
    const r = plan();
    go.disabled = 'error' in r;
    why.classList.toggle('err', 'error' in r);
    go.textContent = pick.value === 'open' ? 'Take ceiling off' : 'Add ceiling';
    why.textContent = 'error' in r ? `Can't: ${r.error}` : [r.tiles ? `${r.tiles} tile${r.tiles === 1 ? '' : 's'} set to ${CEILING_LABELS[pick.value as Ceiling]}` : '', r.blocks ? `${r.blocks} block${r.blocks === 1 ? '' : 's'} built on set pieces and blocks` : ''].filter(Boolean).join('; ') + '.';
  };
  pick.addEventListener('change', update);
  update();
  go.addEventListener('click', () => {
    const r = plan();
    if ('error' in r) return update();
    last.ceiling = pick.value as Ceiling;
    dialog.close();
    dialog.remove();
    host.apply(pick.value === 'open' ? 'Take ceiling off' : 'Add ceiling', r, `Ceiling: ${CEILING_LABELS[pick.value as Ceiling]}${r.tiles ? ` on ${r.tiles} tile${r.tiles === 1 ? '' : 's'}` : ''}${r.blocks ? `, ${r.blocks} block${r.blocks === 1 ? '' : 's'} built` : ''}`);
  });
  dialog.showModal();
  go.focus();
}

