import {
  groupName,
  groupsIn,
  groupThings,
  groupTree,
  putGroupCommand,
  renameGroupCommand,
  ROOM_TYPE_LABELS,
  selectedGroups,
  selectionGroup,
  type EditCommand,
  type MapDocument,
  type MapGroup,
  type Selection,
} from '@tiletrigger/shared';
import { plural } from './editorDom.ts';

/**
 * The inspector's group row (MapMaker overhaul Phase 3, item 3; the commands: shared editor/groups.ts): a selection
 * that is one group shows its name (to rename), what it lies in and Ungroup; any other selection of two things or more
 * offers Group.
 */
export interface GroupHost {
  doc(): MapDocument;
  selection(): Selection;
  run(label: string, cmd: EditCommand | { error: string }): boolean;
  group(): void;
  ungroup(): void;
  /** Save as prop group… (propGroupTools.ts). */
  saveAsPropGroup(): void;
}

export function groupSection(host: GroupHost): HTMLElement {
  const doc = host.doc();
  const sel = host.selection();
  const wrap = document.createElement('div');
  wrap.className = 'ed-group-row';
  wrap.id = 'ed-group-row';
  const one = selectionGroup(doc, sel);
  const btn = (id: string, label: string, title: string, run: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', run);
    return b;
  };
  // (Tiles and set pieces go in a set piece: Save as set piece…, under it.)
  const things = !sel.tiles.length && !sel.setPieces?.length && sel.entities.length > 1;
  const savePropGroup = () => {
    const b = btn('ed-save-propgroup', 'Save as prop group…', 'Keep these as a prop group of yours, to put down again against a wall, on any map', () => host.saveAsPropGroup());
    b.hidden = !things;
    return b;
  };
  if (one) {
    const name = document.createElement('input');
    name.type = 'text';
    name.id = 'ed-group-name';
    name.maxLength = 40;
    name.value = one.name ?? '';
    name.placeholder = groupName({});
    name.title = "The group's name (MapMaker only)";
    name.addEventListener('change', () => {
      if (name.value.trim() !== (one.name ?? '')) host.run('Rename group', renameGroupCommand(host.doc(), one.id, name.value));
    });
    const label = document.createElement('span');
    label.textContent = 'Group';
    wrap.append(label, name, btn('ed-ungroup', 'Ungroup', 'Ungroup (Ctrl+Shift+G): the things stay, no longer kept together', () => host.ungroup()));
    wrap.append(savePropGroup());
    const into = liesIn(host, one);
    if (into) wrap.append(into);
    const note = document.createElement('small');
    note.id = 'ed-group-note';
    note.textContent = groupWords(doc, one);
    wrap.append(note);
    return wrap;
  }
  const whole = selectedGroups(doc, sel);
  wrap.append(btn('ed-group', 'Group', 'Group (Ctrl+G): keep these together, picked, moved, turned and mirrored as one', () => host.group()));
  wrap.append(savePropGroup());
  if (whole.length) wrap.append(btn('ed-ungroup', `Ungroup ${whole.length === 1 ? `“${groupName(whole[0]!)}”` : `${whole.length} groups`}`, 'Ungroup (Ctrl+Shift+G)', () => host.ungroup()));
  return wrap;
}

/** What the row says of a group: how much it holds, what a click picks, and what furnished the room it is. */
export function groupWords(doc: MapDocument, g: MapGroup): string {
  const inner = groupsIn(doc, g).length;
  const up = groupTree(doc.groups).parent.get(g.id);
  const held = `${plural(groupThings(doc, g).length, 'thing')} kept together${inner ? `, ${plural(inner, 'group')} among them` : ''}`;
  const pick = up ? `a click on any picks all of the outermost group it lies in; the outliner's Groups pick this one` : 'a click on any picks them all (Alt-click: just that one)';
  const room = g.from && `${ROOM_TYPE_LABELS[g.from.room as keyof typeof ROOM_TYPE_LABELS] ?? g.from.room} by Dress room${g.own ? ', changed by hand since' : ''}. `;
  return `${room || ''}${held}: ${pick}. Move, turn, mirror (M), duplicate and copy it as one.`;
}

/** The group a group lies in, to choose: none, or any but itself and those inside it. Null where there is no other. */
function liesIn(host: GroupHost, g: MapGroup): HTMLElement | null {
  const doc = host.doc();
  const tree = groupTree(doc.groups);
  const under = (x: MapGroup): boolean => x === g || (tree.parent.has(x.id) && under(tree.parent.get(x.id)!));
  const others = tree.groups.filter((x) => !under(x));
  if (!others.length) return null;
  const now = tree.parent.get(g.id);
  const select = document.createElement('select');
  select.id = 'ed-group-in';
  select.title = 'Put this group into another: a click picks the outer one, Ungroup there lets this one out again whole';
  select.append(new Option('no other group', ''));
  // (Several of one name: numbered as they come.)
  const seen = new Map<string, number>();
  for (const x of others) {
    const name = groupName(x);
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    select.append(new Option(n > 1 ? `${name} ${n}` : name, x.id));
  }
  select.value = now?.id ?? '';
  select.addEventListener('change', () => host.run(select.value ? 'Put group in a group' : 'Take group out', putGroupCommand(host.doc(), g.id, select.value || null)));
  const label = document.createElement('label');
  label.className = 'ed-group-in';
  label.append('Lies in', select);
  return label;
}
