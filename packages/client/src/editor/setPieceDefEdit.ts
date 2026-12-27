/**
 * The set piece inspector's "Edit the piece: every copy" rows (docs/BUILDING_KIT.md): edits to a map's own
 * piece definition, so every copy in the map follows (editor/setPieceAuthor.ts does the work, pure and undoable).
 * Shown only for a map's own (`local.*`) piece the map carries, not a shipped one or a building (definitionEditRefusal).
 *
 * - Tick parts to work on some of them (none ticked: the whole piece).
 * - Materials of its own: each literal material the parts wear, a role and "Use style role" (its parts then take that
 *   role from the copy's style; paint on one part of one copy still wins).
 * - Props in it: each kind of prop it is made of, what to put in its place, and "Replace" (the rules of Replace all).
 * - Option from ticked parts: a name and "Make option" (the parts go under it, on by default; each copy's Options row
 *   switches them off).
 */
import {
  SET_PIECE_MATERIAL_ROLES,
  coreMaterials,
  definitionEditRefusal,
  definitionMaterials,
  definitionProps,
  getProp,
  makeOptionCommand,
  replacePiecePropsCommand,
  useStyleRoleCommand,
  type SetPieceDefinition,
  type SetPieceMaterialRole,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, plural, row, small } from './editorDom.ts';
import { ROLE_LABELS } from './editorParts.ts';
import { replaceRows } from './replaceRows.ts';

/** The rows, appended to `el`; nothing for a piece these edits don't apply to. */
export function definitionEditRows(app: EditorApp, el: HTMLElement, def: SetPieceDefinition, partLabel: (part: SetPieceDefinition['parts'][number]) => string): void {
  if (definitionEditRefusal(app.doc, def.id)) return;
  const head = document.createElement('h3');
  head.textContent = 'Edit the piece: every copy';
  el.append(head, small(`Changes this map's ${def.displayName} itself: every copy in the map follows (Undo puts it back). Tick parts to work on some of them; none ticked is the whole piece.`));
  const picks = document.createElement('div');
  picks.className = 'ed-sp-parts';
  picks.id = 'ed-sp-def-picks';
  def.parts.forEach((part, i) => {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.dataset.pick = String(i);
    const lab = document.createElement('label');
    lab.append(box, document.createTextNode(partLabel(part)));
    picks.append(lab);
  });
  el.append(picks);
  const picked = () => [...picks.querySelectorAll<HTMLInputElement>('input[data-pick]')].filter((b) => b.checked).map((b) => Number(b.dataset.pick));

  // Use style role (AS-E1): a literal material becomes a role in the definition.
  const mats = definitionMaterials(def);
  const matHead = document.createElement('h4');
  matHead.className = 'ed-sp-defsub';
  matHead.textContent = 'Materials of its own';
  el.append(matHead);
  if (!mats.length) el.append(small('None: every part takes its materials from the style (or the theme).'));
  else el.append(small('Each part in one of these keeps it whatever the style. Use style role gives those parts a role instead, so every copy takes it from its style.'));
  mats.forEach((m, k) => {
    const line = document.createElement('div');
    line.className = 'ed-sp-defmat';
    const chip = document.createElement('i');
    const info = coreMaterials.get(m.material);
    chip.style.background = m.tint ?? info?.base ?? '#888';
    const name = document.createElement('span');
    name.textContent = `${info?.displayName ?? m.material}${m.tint ? ` (${m.tint})` : ''} · ${m.parts.length} part${m.parts.length === 1 ? '' : 's'}`;
    const role = document.createElement('select');
    role.id = `ed-sp-defrole-${k}`;
    role.title = 'The role these parts take';
    for (const r of SET_PIECE_MATERIAL_ROLES) role.append(new Option(ROLE_LABELS[r], r));
    const use = button('Use style role', () => {
      const only = picked();
      app.run(`Use style role (${ROLE_LABELS[role.value as SetPieceMaterialRole].toLowerCase()})`, useStyleRoleCommand(app.doc, def.id, m, role.value as SetPieceMaterialRole, only.length ? only : undefined));
    });
    use.id = `ed-sp-userole-${k}`;
    use.title = 'Every part in this material (or the ticked ones) takes the role: every copy then wears its style’s material for it. Paint on one part of one copy stays';
    line.append(chip, name, role, use);
    el.append(line);
  });

  // Replace a prop of the piece (every part of that kind, or the ticked ones) with another.
  const props = definitionProps(def);
  if (props.length) {
    const nameOf = (model: string) => getProp(model)?.displayName ?? model;
    const propHead = document.createElement('h4');
    propHead.className = 'ed-sp-defsub';
    propHead.textContent = 'Props in it';
    const which = document.createElement('select');
    which.id = 'ed-sp-prop-which';
    for (const p of props) which.append(new Option(`${nameOf(p.model)} · ${plural(p.parts.length, 'part')}`, p.model));
    const how = document.createElement('div');
    let chosen = replaceRows(how, which.value, 'ed-sp-prop');
    which.addEventListener('change', () => {
      how.replaceChildren();
      chosen = replaceRows(how, which.value, 'ed-sp-prop');
    });
    const go = button('Replace in every copy', () => {
      const from = which.value;
      const only = picked();
      const n = props.find((p) => p.model === from)!.parts.filter((i) => !only.length || only.includes(i)).length;
      const by = chosen.name();
      if (app.run(`Replace ${nameOf(from)} in ${def.displayName}`, replacePiecePropsCommand(app.doc, def.id, from, chosen.to(), chosen.size(), chosen.turn(), only.length ? only : undefined)))
        app.toast(`Replaced ${n} ${nameOf(from)} in ${def.displayName} with ${by}: every copy follows`);
    });
    go.id = 'ed-sp-prop-go';
    go.title = 'Every one of this prop in the piece (or the ticked ones), in one undo step';
    el.append(propHead, row('Replace', which), how, go);
  }

  // Make option from parts (AS-E2): ticked parts go under a new option, on by default.
  const optHead = document.createElement('h4');
  optHead.className = 'ed-sp-defsub';
  optHead.textContent = 'Option from ticked parts';
  el.append(optHead, small('The ticked parts go under a new option, On by default: copies keep their look, and each copy’s Options row can switch the group Off (removable ornament).'));
  const line = document.createElement('div');
  line.className = 'buttons';
  const label = document.createElement('input');
  label.id = 'ed-sp-opt-name';
  label.placeholder = 'Ornament';
  label.maxLength = 40;
  const make = button('Make option', () => {
    const parts = picked();
    const r = makeOptionCommand(app.doc, def.id, parts, label.value || label.placeholder);
    if ('error' in r) return void app.toast(`Can't make the option: ${r.error}`, true);
    if (app.run(`Make option ${r.option.label}`, r.command)) app.toast(`${r.option.label}: ${parts.length} part${parts.length === 1 ? '' : 's'} under it, On in every copy; a copy's Options row switches it`);
  });
  make.id = 'ed-sp-make-option';
  make.title = 'Put the ticked parts under a new option (On by default) that each copy can switch Off';
  line.append(label, make);
  el.append(line);
}
