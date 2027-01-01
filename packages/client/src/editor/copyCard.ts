import {
  copyDifferences,
  differenceSummary,
  resetCopyCommand,
  shapeWords,
  structureCopyRows,
  type BuildingData,
  type CopyDifference,
  type SetPieceDefinition,
  type SetPiecePlacement,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, plural, small } from './editorDom.ts';

/** The mark of a copy that has something of its own (its card, its row in the outliner, its tag in the view): steady, never blinking. */
export const DIFFERS = '●';
export const DIFFERS_SAYS = 'This copy differs from its linked copies';
/** The line after a change to all copies' style or Materials that some of them cover, and the way to take that off (the owner's 6a). */
export const ownLooksSay = (n: number): string => `${plural(n, 'copy keeps its', 'copies keep their')} own look`;
export const CLEAR_OWN = 'Clear overrides too';

/**
 * The top of a linked copy's card (docs/MAPMAKER_BLOCKS.md 1.2): which copy it is, whom a change goes to (All 4 copies or
 * Only this copy; none pressed: the first change asks, copyScope.ts), Make unique, and what this copy has otherwise than the
 * others, each with its Reset, and Reset copy. Null where nothing is linked: the only copy, or the Structure Designer.
 */
export function copyCard(app: EditorApp, p: SetPiecePlacement, def: SetPieceDefinition & { building: BuildingData }): HTMLElement | null {
  const n = app.copyScope.copies(p.id);
  if (!n) return null;
  const box = document.createElement('div');
  box.id = 'ed-copies';
  box.className = 'ed-copies';
  const head = document.createElement('div');
  head.className = 'ed-copies-head';
  const which = document.createElement('b');
  which.textContent = `${def.displayName} · copy ${structureCopyRows(app.doc, def.id).find((r) => r.id === p.id)?.n ?? 1} of ${n}`;
  head.append(which, linkedLine(n, def));
  box.append(head);

  const to = app.copyScope.to(p.id);
  const inPlace = app.inPlace === p.id;
  const row = document.createElement('div');
  row.className = 'ed-copies-to';
  const label = document.createElement('span');
  label.textContent = 'Changes go to';
  const pair = document.createElement('span');
  pair.className = 'ed-copies-pair';
  pair.setAttribute('role', 'group');
  pair.setAttribute('aria-label', 'Changes go to');
  const choice = (key: 'all' | 'one', words: string, title: string) => {
    const b = button(words, () => app.copyScope.set(p.id, key));
    b.id = `ed-copies-${key}`;
    b.title = title;
    b.classList.toggle('on', to === key);
    b.setAttribute('aria-pressed', String(to === key));
    pair.append(b);
    return b;
  };
  choice('all', n === 2 ? 'Both copies' : `All ${n} copies`, 'A change goes to the structure: every linked copy shows it');
  const one = choice('one', 'Only this copy', `A change stays on this copy, which stays linked: walls, openings, paint, style, Materials, a part left out. ${shapeWords(n)}`);
  if (inPlace) {
    one.disabled = true;
    one.title = 'Editing in place changes all copies: Done editing in place (Esc) first';
  }
  const unique = button('Make unique', () => app.pieces.makeUnique(p.id));
  unique.id = 'ed-struct-unique';
  unique.title = `A structure of its own for this copy, with what it holds of its own: from then on a change to it changes nothing else. It stays where it is, and the other ${plural(n - 1, 'copy stays', 'copies stay')} linked`;
  row.append(label, pair, unique);
  box.append(row);
  if (!to) {
    const asks = small('The first change asks. The answer holds while this copy stays picked.');
    asks.id = 'ed-copies-asks';
    box.append(asks);
  }

  const all = copyDifferences(app.doc, p.id, app.placeLib);
  if (all.length) box.append(...differs(app, p.id, all));
  return box;
}

/** "⛓ Linked · 4 copies · rev 2". */
export function linkedLine(n: number, def: SetPieceDefinition & { building: BuildingData }): HTMLElement {
  const linked = document.createElement('span');
  linked.id = 'ed-struct-linked';
  linked.className = 'ed-struct-linked';
  linked.textContent = `⛓ Linked · ${plural(n, 'copy', 'copies')}${def.building.rev ? ` · rev ${def.building.rev}` : ''}`;
  linked.title = 'Every copy shares one structure: a change to all of them goes there';
  return linked;
}

/** "● This copy differs: 2 walls, 1 material" with Reset copy, and the list: what, what it has, what the others have, Reset. */
function differs(app: EditorApp, id: string, all: readonly CopyDifference[]): HTMLElement[] {
  const line = document.createElement('div');
  line.className = 'ed-copy-differs';
  const says = document.createElement('span');
  says.id = 'ed-copy-differs';
  says.textContent = `${DIFFERS} This copy differs: ${differenceSummary(all)}`;
  const back = button('Reset copy', () => {
    if (app.run('Reset copy', cmdOf(resetCopyCommand(app.doc, id, 'all', app.placeLib)))) app.toast('This copy is as the others again · Ctrl+Z brings its changes back');
  });
  back.id = 'ed-copy-reset';
  back.title = 'Take off everything this copy has of its own: it is as the others again. Where it stands, its turn and its ground stay';
  line.append(says, back);
  const list = document.createElement('ul');
  list.id = 'ed-copy-list';
  list.className = 'ed-copy-list';
  for (const d of all) {
    const li = document.createElement('li');
    li.dataset.kind = d.kind;
    const text = document.createElement('span');
    const what = document.createElement('b');
    what.textContent = d.now ? `${d.what}: ` : d.what;
    text.append(what, d.now ?? '');
    if (d.others) text.append(' ', small(`(the others: ${d.others})`));
    const lost = d.kind === 'lost';
    const reset = button(lost ? 'Remove' : 'Reset', () => app.run(lost ? 'Remove changes with no place' : `Reset ${d.what}`, cmdOf(resetCopyCommand(app.doc, id, [d], app.placeLib))));
    reset.title = lost ? 'They do nothing where they are, and come back to life with the wall or part they are on. Remove takes them off this copy' : 'As the others have it';
    li.append(text, reset);
    list.append(li);
  }
  return [line, list];
}

const cmdOf = (r: ReturnType<typeof resetCopyCommand>) => ('error' in r ? r : r.command);
