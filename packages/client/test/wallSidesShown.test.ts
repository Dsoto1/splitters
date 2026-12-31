// The sides of the walls a piece of your own has marked for its style's trim (editor/setPieceDefEdit.ts): the list always
// said "Both long sides", whatever they were marked on.
import { SetPieceDefinition, markWallsCommand, applyCommand, newMapDocument, type MapDocument } from '@tiletrigger/shared';
import { expect, it, vi } from 'vitest';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { El, pageDom } from './pageDom.ts';

pageDom();
Object.assign(document, { createTextNode: (text: string) => Object.assign(new El('#text'), { textContent: text }) });
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string, _d?: boolean, selected = false) {
    super('option');
    Object.assign(this, { textContent: label, value, selected });
  }
});
vi.mock('virtual:map-index', () => ({ default: [] }));
const { definitionEditRows } = await import('../src/editor/setPieceDefEdit.ts');

it('the list of sides shows the ones the walls are marked on, and the line says them', () => {
  const block = (x: number) => ({ kind: 'block', position: [x, 0, 0], yaw: 0, size: [3, 4, 0.5], material: { role: 'stone' } });
  const def = SetPieceDefinition.parse({ id: 'local.yard', displayName: 'Yard', category: 'Walls', family: 'custom', footprint: { cells: [[0, 0]], levels: [0, 1] }, ports: [], parts: [block(-2), block(2)] });
  let doc = { ...newMapDocument('Yard', new Date(0)), setPieceDefs: [def], setPieces: [{ id: 'yard', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }] } as MapDocument;
  const card = () => {
    const box = new El('div');
    definitionEditRows({ doc } as EditorApp, box as never, doc.setPieceDefs![0]!, (p) => p.kind);
    // (A list with none chosen shows its first, as in a browser.)
    const options = box.querySelector('#ed-sp-wall-sides')!.children as unknown as { value: string; selected: boolean }[];
    const shown = (options.find((o) => o.selected) ?? options[0]!).value;
    return [shown, box.all().map((e) => e.textContent).find((t) => /marked/i.test(t) && /\./.test(t))!.split('.')[0]];
  };
  const mark = (sides: 'one' | 'other' | 'all', parts?: number[]) => {
    const r = markWallsCommand(doc, def.id, sides, parts);
    if ('error' in r) throw new Error(r.error);
    doc = applyCommand(doc, r.command);
  };
  expect(card()).toEqual(['both', 'None marked']);
  mark('other');
  expect(card()).toEqual(['other', '2 blocks marked (the other long side)']);
  mark('all', [0]);
  expect(card()).toEqual(['both', '2 blocks marked (not all on the same sides)']);
});
