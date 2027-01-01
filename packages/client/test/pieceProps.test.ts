// "Props in it" on the card of a set piece of your own (docs/BUILDING_KIT.md, "Edit the piece: every copy"): each kind of
// prop the piece is made of, what to put in its place, and one press for every copy. Before, Replace all reached only the
// props that stand on the map by themselves.
import { describe, expect, it, vi } from 'vitest';
import { applyCommand, newMapDocument, type EditCommand, type MapDocument, type SetPieceDefinition } from '@tiletrigger/shared';
import { El, page, pageDom } from './pageDom.ts';

pageDom();
// (No canvas here to measure the longest names of a list on: their letters are counted.)
Object.assign(El.prototype, { getContext: () => null });
// (Nor does a list here know the option it is on: its value is said instead of its name.)
Object.defineProperty(El.prototype, 'selectedOptions', { get: () => [] });
Object.assign(document, { createTextNode: (words: string) => Object.assign(new El('#text'), { textContent: words }) });
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string, _default?: boolean, selected?: boolean) {
    super('option');
    Object.assign(this, { textContent: label, value, selected: !!selected });
  }
});
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { definitionEditRows } = await import('../src/editor/setPieceDefEdit.ts');

const vessel = (model: string, x: number) => ({ kind: 'prop' as const, model, position: [x, 0.9, 0] as [number, number, number], yaw: 0, scale: 1, solid: true, tint: null });
const STALL = {
  id: 'local.stall', displayName: 'Stall', family: 'custom', category: 'My pieces', packs: [], footprint: { cells: [[0, 0]], levels: [0, 0] }, mirror: 'free', ports: [],
  parts: [{ kind: 'block', position: [0, 0, 0], size: [3, 0.9, 1], yaw: 0, material: 'core.oak_planks', tint: null }, vessel('prop.rn_urn', -1), vessel('prop.pot', 0), vessel('prop.pot', 1)],
} as unknown as SetPieceDefinition;

/** The card's rows for a map with that piece, and what it has run and said. */
function card(def = STALL) {
  const base = newMapDocument('Stalls');
  const copies = [0, 3].map((x, i) => ({ id: `copy_${i}`, piece: def.id, x, y: 0, z: 0, rotation: 0 as const, mirror: false }));
  const app = {
    doc: { ...base, setPieceDefs: [def], setPieces: copies } as MapDocument,
    said: '',
    run(_label: string, cmd: EditCommand | { error: string }) {
      if ('error' in cmd) return (this.said = cmd.error) === '';
      this.doc = applyCommand(this.doc, cmd);
      return true;
    },
    toast(words: string) {
      this.said = words;
    },
  };
  const el = page.createElement('div') as unknown as El;
  definitionEditRows(app as never, el as unknown as HTMLElement, def, (part) => part.kind);
  const at = (id: string) => el.querySelector(`#${id}`)!;
  return { app, el, at, models: () => app.doc.setPieceDefs![0]!.parts.flatMap((p) => (p.kind === 'prop' ? [p.model] : [])) };
}

describe('the props in a set piece of your own', () => {
  it('lists each kind with its number, and replaces it in the piece itself, every copy with it', () => {
    const c = card();
    expect(c.at('ed-sp-prop-which').children.map((o) => o.textContent)).toEqual(['Clay Pot · 2 parts', 'Urn · 1 part']);
    c.at('ed-sp-prop-which').value = 'prop.pot';
    c.at('ed-sp-prop-with').value = 'prop.dc_jars';
    c.at('ed-sp-prop-size').value = 'fit';
    c.at('ed-sp-prop-go').click();
    expect(c.models()).toEqual(['prop.rn_urn', 'prop.dc_jars', 'prop.dc_jars']);
    expect(c.app.doc.setPieces).toHaveLength(2);
    expect(c.app.said).toMatch(/^Replaced 2 Clay Pot in Stall .*every copy follows$/);
  });

  it('only the ticked parts, when some are ticked', () => {
    const c = card();
    c.el.querySelectorAll('input[data-pick]')[3]!.checked = true;
    c.at('ed-sp-prop-which').value = 'prop.pot';
    c.at('ed-sp-prop-with').value = 'prop.dc_vase';
    c.at('ed-sp-prop-go').click();
    expect(c.models()).toEqual(['prop.rn_urn', 'prop.pot', 'prop.dc_vase']);
    expect(c.app.said).toMatch(/^Replaced 1 Clay Pot/);
  });

  it('a piece without a prop has no such rows', () => {
    expect(card({ ...STALL, parts: STALL.parts.slice(0, 1) }).el.querySelector('#ed-sp-prop-go')).toBeNull();
  });
});

describe('walls that wear the style’s trim, on the same card (STYLE-TRIM F1)', () => {
  const wall = (size: [number, number, number], x: number) => ({ kind: 'block', position: [x, 0, 0], size, yaw: 0, material: { role: 'stone' }, tint: null, behaviour: 'solid' });
  const YARD = { ...STALL, id: 'local.yard', displayName: 'Yard', parts: [wall([6, 4, 0.5], 0), wall([0.5, 4, 6], 3), wall([1, 0.9, 1], -3)] } as unknown as SetPieceDefinition;
  const faces = (c: ReturnType<typeof card>) => c.app.doc.setPieceDefs![0]!.parts.map((p) => (p.kind === 'block' ? p.wall?.faces : undefined));
  const words = (c: ReturnType<typeof card>) => [c.el, ...c.el.querySelectorAll('*')].map((x) => x.textContent).join(' ');

  it('marks the upright ones on the sides chosen, ticked or all, and takes the mark off', () => {
    const c = card(YARD);
    expect(c.at('ed-sp-wall-off').disabled).toBe(true);
    c.at('ed-sp-wall-sides').value = 'both';
    c.at('ed-sp-wall-mark').click();
    expect(faces(c)).toEqual([['front', 'back'], ['right', 'left'], undefined]);
    expect(c.app.said).toBe('2 walls marked: each copy’s style draws its trim on them');
    const again = card(c.app.doc.setPieceDefs![0]!);
    expect(words(again)).toContain('2 blocks marked (both long sides).');
    again.el.querySelectorAll('input[data-pick]')[0]!.checked = true;
    again.at('ed-sp-wall-off').click();
    expect(faces(again)).toEqual([undefined, ['right', 'left'], undefined]);
  });

  it('a block that can’t be one is named', () => {
    const c = card(YARD);
    c.el.querySelectorAll('input[data-pick]')[2]!.checked = true;
    c.at('ed-sp-wall-sides').value = 'all';
    c.at('ed-sp-wall-mark').click();
    expect(c.app.said).toBe("Not marked: it can't be a wall: it is under 1.5 m high");
    expect(faces(c)).toEqual([undefined, undefined, undefined]);
  });
});
