// Trim… on one of My styles (STYLE-TRIM F2b; editor/lookTrimDialog.ts): the choices it opens with, what it saves in this
// browser and in the map, and what it leaves alone.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, SetPieceLookDef, newMapDocument, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { El, pageDom } from './pageDom.ts';

pageDom();
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    Object.assign(this, { textContent: label, value });
  }
});
const { openLookTrimDialog } = await import('../src/editor/lookTrimDialog.ts');
const { listLooks, saveLook } = await import('../src/editor/storage.ts');

const JADE = SetPieceLookDef.parse({ id: 'my_jade', displayName: 'Jade', roles: { stone: { material: 'core.pbr_brick_red', tint: null } }, building: { trim: { cornice: { material: 'core.pbr_limestone', tint: '#eeddcc' }, sills: { role: 'trim' } } } });
// (The page's own, by their ids: every one the dialog asks for must be in index.html.)
const PAGE = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const made = new Map<string, El>();
Object.assign(document, { getElementById: (id: string) => (PAGE.includes(` id="${id}"`) ? (made.get(id) ?? made.set(id, new El('div')).get(id)!) : null) });
const el = (id: string) => document.getElementById(id) as unknown as El & { value: string; onclick: () => void; hidden: boolean };
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  Object.assign(El.prototype, { showModal() {}, close() {} });
});

function open(look = JADE, mine = true) {
  if (mine) saveLook(look);
  const history = new EditHistory({ ...newMapDocument('m', new Date(0)), lookDefs: [look] } as MapDocument);
  const app = { get doc() { return history.doc; }, said: '', run: (label: string, c: EditCommand) => void history.execute(label, c), toast(w: string) { this.said = w; }, pieces: { myLooks: new Map(mine ? [[look.id, look]] : []), loadMyLooks: vi.fn() } };
  openLookTrimDialog(app as never, look);
  return { history, app, trim: () => history.doc.lookDefs![0]!.building?.trim };
}

describe('Trim… on a style of your own', () => {
  it('opens with what the style has, and names the rest it keeps', () => {
    open();
    expect([el('ed-trim-band').value, el('ed-trim-damp').value, el('ed-trim-cornice').value]).toEqual(['', '', 'core.pbr_limestone']);
    expect(el('ed-trim-others').querySelectorAll('input').map((b) => [b.dataset.trim, b.checked])).toEqual([['sills', true]]);
    const groups = el('ed-trim-band').children.filter((c) => (c as unknown as { label?: string }).label);
    expect((groups[0] as unknown as { label: string }).label).toBe('Patterned');
    expect(groups[0]!.children.map((o) => o.textContent)).toEqual(['Jade Stepped Band', 'Lapis Fan Tile']);
  });

  it('Set trim: in My styles and in the map, one step back; a choice left alone keeps its tint', () => {
    const o = open();
    el('ed-trim-band').value = 'core.jade_band';
    el('ed-trim-damp').value = 'strong';
    el('ed-trim-ok').onclick();
    const want = { cornice: { material: 'core.pbr_limestone', tint: '#eeddcc' }, sills: { role: 'trim' }, frieze: { material: 'core.jade_band' }, damp: { role: 'stone', shade: '#a4aab8' } };
    expect(o.trim()).toEqual(want);
    expect(listLooks()[0]!.look.building!.trim).toEqual(want);
    expect(o.app.pieces.loadMyLooks).toHaveBeenCalled();
    o.history.undo();
    expect(o.trim()).toEqual(JADE.building!.trim);
  });

  it('unticked, what else it was saved with goes; with nothing left the style says nothing of trim', () => {
    const o = open();
    el('ed-trim-cornice').value = '';
    el('ed-trim-others').querySelectorAll('input')[0]!.checked = false;
    el('ed-trim-ok').onclick();
    expect(o.history.doc.lookDefs![0]).not.toHaveProperty('building');
  });

  it('all three taken out, the rest ticked: the rest stays; a style that came with the map changes there alone', () => {
    const o = open(JADE, false);
    el('ed-trim-cornice').value = '';
    el('ed-trim-ok').onclick();
    expect(o.trim()).toEqual({ sills: { role: 'trim' } });
    expect(listLooks()).toEqual([]);
  });
});
