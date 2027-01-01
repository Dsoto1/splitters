// Whom a change to a linked copy is for (docs/MAPMAKER_BLOCKS.md 1.2, landing 4; editor/copyScope.ts, copyCard.ts; the rules
// themselves: shared test onlyThisCopy.test.ts): the first change asks All copies · Only this copy · Make unique, the answer
// holds while that copy stays picked, its card shows it and lists what the copy has of its own, each with its Reset. Until
// then every change went to all copies, and "Only this copy" stood there greyed out.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DOOR_WORDS,
  EditHistory,
  applyCommand,
  builtInSetPieces,
  copyDifferences,
  expandSetPieces,
  newMapDocument,
  openingCommand,
  roomCommand,
  shapeWords,
  type EditCommand,
  type MapDocument,
  type MapEdge,
  type Selection,
  type SetPieceDefinition,
} from '@tiletrigger/shared';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import type { SetPieceTools as Tools } from '../src/editor/setPieceTools.ts';
import { El, body, page, pageDom, win } from './pageDom.ts';

/** What of MapMaker this test doesn't look at: whatever is asked of it does nothing. */
const idle: unknown = new Proxy(() => undefined, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? () => [][Symbol.iterator]() : idle), set: () => true, apply: () => idle });
const stub = <T extends object>(o: T): T => new Proxy(o, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : idle) });
pageDom();
Object.assign(El.prototype, { getContext: () => idle });
vi.stubGlobal('OffscreenCanvas', El);
vi.stubGlobal('innerWidth', 1600);
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string, _d?: boolean, selected?: boolean) {
    super('option');
    Object.assign(this, { textContent: label, value, selected: !!selected });
  }
});
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { SetPieceTools } = await import('../src/editor/setPieceTools.ts');
const { CopyScope } = await import('../src/editor/copyScope.ts');
const { copyCard } = await import('../src/editor/copyCard.ts');
const { wallCardSection } = await import('../src/editor/wallCardPanel.ts');
const { deletePickedPart } = await import('../src/editor/partPick.ts');
const { BuildTool } = await import('../src/editor/buildTool.ts');
const { StyleTools } = await import('../src/editor/styleTools.ts');
const { TopBar } = await import('../src/editor/topBar.ts');

const lib = builtInSetPieces();
/** The page MapMaker stands on: the question goes there. */
const editor = new El('div');
body.append(editor);
Object.assign(page, { getElementById: (id: string) => (id === 'editor' ? editor : null), createTextNode: (t: string) => t });
let now: { close: () => void } | null = null;
beforeEach(() => now?.close());

const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};
/** A bay side of copy `n` (they stand 24 m apart, two bays by two, windows on the south). */
const side = (n: number, x = 0, s: MapEdge['side'] = 'S'): MapEdge => ({ bay: [n * 6 + x, s === 'N' ? 1 : 0], side: s });

/** MapMaker with this many linked copies of a Hall bay, named copy0, copy1…, the second one picked. */
function maker(copies = 3) {
  const start = newMapDocument('Copies');
  let one: MapDocument = { ...start, classicStructure: { ...start.classicStructure, tiles: [], theme: 'core.city' }, terrain: null };
  one = run(one, roomCommand(one, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 'room', lib));
  for (const x of [0, 1]) one = run(one, openingCommand(one, { bay: [x, 0], side: 'S' }, 0, 'window', false, lib));
  const def: SetPieceDefinition = { ...one.setPieceDefs![0]!, id: 'local.hall_bay', displayName: 'Hall bay' };
  const history = new EditHistory({ ...one, setPieceDefs: [def], setPieces: Array.from({ length: copies }, (_, i) => ({ ...one.setPieces![0]!, id: `copy${i}`, piece: def.id, x: i * 3 })) });
  const said: string[] = [];
  const notices: { text: string; act: () => void }[] = [];
  const drawn = { inspector: 0 };
  const app = stub(Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors({
    history,
    setPieceLib: lib,
    tool: { kind: 'select' },
    inPlace: null as string | null,
    pointerAt: { x: 400, y: 300 },
    level: 0,
    partPick: null as unknown,
    designer: { on: false },
    terrain: { autoPaint: false },
    fights: { wallRow: () => page.createElement('div'), buildingRow: () => page.createElement('div') },
    outliner: stub({ locked: new Set<string>() }),
    adoptSelection: (sel: Selection) => (Object.assign(state, { sel }), true),
    updateSelectionVisuals: () => undefined,
    setPartPick: (p: unknown) => Object.assign(app, { partPick: p }),
    inspector: { renderInspector: () => void drawn.inspector++ },
    hover: { updateHover: () => undefined, hoverPick: null, pickedPart: () => null, wallPointUnderPointer: () => null },
    view: stub({ guides: { links: [] } }),
    toast: (text: string) => void said.push(text),
    notice: (text: string, _label: string, act: () => void) => void notices.push({ text, act }),
  })) as App);
  const state = { sel: { tiles: [], entities: [], setPieces: ['copy1'] } as Selection };
  const tools = Object.assign(Object.create(SetPieceTools.prototype) as Tools, { app, myPieces: new Map(), myLooks: new Map(), myLooksRev: 0 }, { whyOpen: new Set<string>() } as object);
  for (const [k, value] of Object.entries({ copyScope: new CopyScope(app), pieces: tools, build: new BuildTool(app), styles: new StyleTools(app) })) Object.defineProperty(app, k, { value });
  Object.defineProperty(app, 'selection', { get: () => state.sel });
  now = app.copyScope;
  /** The wall's card and the copy's card, drawn anew. */
  const wall = (n: number, x = 0) => wallCardSection(app, { kind: 'building', placement: `copy${n}`, level: 0, edge: side(n, x) }) as unknown as El;
  const card = (id: string) => copyCard(app, app.placementOf(id)!, app.pieceDef(app.placementOf(id)!.piece) as never) as unknown as El | null;
  const builtAs = (n: number, style: string, x = 0) => choose(wall(n, x).querySelector('#ed-wall-style')!, style);
  const styleOf = (n: number, x = 0) => (wall(n, x).querySelector('#ed-wall-style') as unknown as { value: string }).value;
  const pick = (id: string | null) => app.setSelection({ tiles: [], entities: [], ...(id ? { setPieces: [id] } : {}) });
  return { app, said, notices, wall, card, builtAs, styleOf, pick, tools, drawn };
}
/** A choice in a list, as a player makes it. */
function choose(sel: El, value: string): El {
  Object.assign(sel, { value, selectedOptions: sel.options.filter((o) => o.value === value).map((o) => ({ text: o.textContent })) });
  sel.dispatch('change');
  return sel;
}
const asked = () => editor.querySelector('#ed-copies-ask');
const answer = (key: 'all' | 'one' | 'unique') => editor.querySelector(`#ed-ask-${key}`)!.click();
const offered = () => (['all', 'one', 'unique'] as const).map((k) => [editor.querySelector(`#ed-ask-${k}`)!.textContent, !editor.querySelector(`#ed-ask-${k}`)!.disabled]);

describe('the first change to a linked copy', () => {
  it('asks: All 3 copies, Only this copy or Make unique; nothing changes before the answer', () => {
    const m = maker();
    const doc = m.app.doc;
    m.builtAs(1, 'wall');
    expect(asked()!.querySelector('.ed-copies-ask-head')!.textContent).toBe('⛓ Hall bay, copy 2 of 3. Change:');
    expect(offered()).toEqual([['All 3 copies', true], ['Only this copy', true], ['Make unique', true]]);
    expect(m.app.doc).toBe(doc);
    // The strip has the focus, no answer in it: a key held to fly presses none.
    expect(page.activeElement === asked()).toBe(true);
  });

  it('Only this copy: the wall goes on that copy, the others stay the same objects, and the next change doesn’t ask', () => {
    const m = maker();
    const was = m.app.doc;
    m.builtAs(1, 'wall');
    answer('one');
    expect([asked(), m.styleOf(0), m.styleOf(1), m.styleOf(2)]).toEqual([null, 'window', 'wall', 'window']);
    expect(m.app.doc.setPieceDefs).toBe(was.setPieceDefs);
    expect([0, 2].map((i) => m.app.doc.setPieces![i] === was.setPieces![i])).toEqual([true, true]);
    m.builtAs(1, 'arch', 1);
    expect([asked(), m.styleOf(1, 1), m.styleOf(0, 1)]).toEqual([null, 'arch', 'window']);
    // One undo step each.
    m.app.history.undo();
    m.app.history.undo();
    expect(m.app.doc.setPieces).toEqual(was.setPieces);
  });

  it('All copies: every copy has it, the clicked one’s own there goes, and it holds', () => {
    const m = maker();
    m.builtAs(1, 'wall');
    answer('one');
    m.pick('copy2');
    m.pick('copy1');
    m.builtAs(1, 'arch');
    answer('all');
    expect([0, 1, 2].map((n) => m.styleOf(n))).toEqual(['arch', 'arch', 'arch']);
    expect(m.card('copy1')!.querySelector('#ed-copy-differs')).toBeNull();
    m.builtAs(1, 'window_sash');
    expect([asked(), m.styleOf(0)]).toEqual([null, 'window_sash']);
  });

  it('Make unique: its own structure with the change in it, one undo step, the others as before', () => {
    const m = maker();
    const was = m.app.doc;
    m.builtAs(1, 'arch');
    answer('unique');
    expect(m.app.doc.setPieces!.map((p) => p.piece)).toEqual(['local.hall_bay', 'local.hall_bay_2', 'local.hall_bay']);
    expect([0, 1, 2].map((n) => m.styleOf(n))).toEqual(['window', 'arch', 'window']);
    expect(m.said.at(-1)).toBe('This copy is Hall bay 2 now; 2 copies of Hall bay are as before');
    // (It is the only one of its structure: no card for copies, no question.)
    expect(m.card('copy1')).toBeNull();
    m.builtAs(1, 'wall');
    expect([asked(), m.styleOf(1)]).toEqual([null, 'wall']);
    m.app.history.undo();
    m.app.history.undo();
    expect(m.app.doc).toEqual(was);
  });

  it('called off (Esc, a click beside it, an undo): nothing changes, and the list shows what is', () => {
    for (const off of [() => win.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' })), () => win.dispatchEvent(new Event('pointerdown')), (m: ReturnType<typeof maker>) => (m.app.history.undo(), m.app.copyScope.frame())]) {
      const m = maker();
      m.builtAs(1, 'arch', 1);
      answer('one');
      m.pick('copy2');
      const doc = m.app.doc;
      const list = m.builtAs(2, 'wall');
      expect([list.value, !!asked()]).toEqual(['wall', true]);
      off(m);
      expect([list.value, asked()]).toEqual(['window', null]);
      if (off.length === 0) expect(m.app.doc).toBe(doc);
      // The next change asks again.
      m.builtAs(2, 'arch');
      expect(asked()).not.toBeNull();
      m.app.copyScope.close();
    }
  });
});

describe('what one copy can’t have', () => {
  it('its shape: Only this copy is greyed with the reason; All copies there leaves the answer for the rest as it was', () => {
    const m = maker();
    m.app.copyScope.set('copy1', 'one');
    const el = page.createElement('div') as unknown as El;
    m.tools.buildingRows(el as unknown as HTMLElement, 'copy1', m.app.pieceDef('local.hall_bay') as never);
    choose(el.querySelector('#ed-bld-roof')!, 'gable');
    expect(offered()).toEqual([['All 3 copies', true], ['Only this copy', false], ['Make unique', true]]);
    expect(editor.querySelector('#ed-ask-why')!.textContent).toBe(shapeWords(3));
    answer('all');
    expect(m.app.pieceDef('local.hall_bay')!.building!.roof).toBe('gable');
    expect(m.app.copyScope.to('copy1')).toBe('one');
    m.builtAs(1, 'wall');
    expect([asked(), m.styleOf(1), m.styleOf(0)]).toEqual([null, 'wall', 'window']);
  });

  it('a door of its own, and what its door does', () => {
    const m = maker();
    m.builtAs(1, 'door');
    expect([offered()[1], editor.querySelector('#ed-ask-why')!.textContent]).toEqual([['Only this copy', false], DOOR_WORDS]);
    answer('all');
    expect([0, 1, 2].map((n) => m.styleOf(n))).toEqual(['door', 'door', 'door']);
    m.app.copyScope.set('copy1', 'one');
    choose(m.wall(1).querySelector('#ed-wall-door-kind')!, 'oak');
    expect(offered()[1]).toEqual(['Only this copy', false]);
  });

  it('nothing is asked for the only copy, in the Structure Designer, or where nothing can be done', () => {
    const alone = maker(1);
    alone.builtAs(0, 'wall');
    expect([asked(), alone.styleOf(0), alone.card('copy0')]).toEqual([null, 'wall', null]);
    const m = maker();
    Object.assign(m.app.designer, { on: true });
    expect([m.app.copyScope.copies('copy1'), m.card('copy1')]).toEqual([0, null]);
    Object.assign(m.app.designer, { on: false });
    expect(m.app.copyScope.change('copy1', { label: 'Nothing', all: () => ({ error: 'There is nothing here' }), one: () => ({ error: 'Nor here' }) })).toBe(false);
    expect([asked(), m.said.at(-1)]).toEqual([null, 'Nothing: nothing changed. There is nothing here']);
  });
});

describe('the answer', () => {
  it('goes with the copy it was given for, and stays when a deleted part leaves nothing picked', () => {
    const m = maker();
    m.app.copyScope.set('copy1', 'one');
    m.app.setPartPick({ placement: 'copy1', target: { kind: 'edge', edge: side(1) }, level: 0, style: 'window' });
    deletePickedPart(m.app);
    expect([asked(), m.styleOf(1), m.styleOf(0), m.app.selection.setPieces]).toEqual([null, 'wall', 'window', undefined]);
    expect(m.app.copyScope.to('copy1')).toBe('one');
    m.pick('copy1');
    expect(m.app.copyScope.to('copy1')).toBe('one');
    m.pick('copy2');
    expect([m.app.copyScope.to('copy1'), m.app.copyScope.to('copy2')]).toEqual([null, null]);
    m.app.copyScope.set('copy2', 'all');
    m.pick(null);
    expect(m.app.copyScope.to('copy2')).toBeNull();
  });

  it('is asked for once; Undo of that very change takes the answer back too, a later one’s doesn’t', () => {
    const m = maker();
    m.builtAs(1, 'wall');
    answer('one');
    m.builtAs(1, 'arch', 1);
    expect(asked()).toBeNull();
    m.app.undo();
    expect([m.styleOf(1), m.styleOf(1, 1), m.app.copyScope.to('copy1')]).toEqual(['wall', 'window', 'one']);
    m.app.undo();
    expect([m.styleOf(1), m.app.copyScope.to('copy1')]).toEqual(['window', null]);
    m.builtAs(1, 'wall');
    expect(asked()).not.toBeNull();
    answer('all');
    m.app.undo();
    expect([m.styleOf(0), m.app.copyScope.to('copy1')]).toEqual(['window', null]);
    // Several steps at once, from the undo history's list: the same.
    m.builtAs(1, 'wall');
    answer('one');
    m.builtAs(1, 'arch', 1);
    TopBar.prototype.undoSteps.call({ app: m.app } as never, 2);
    expect([m.styleOf(1), m.styleOf(1, 1), m.app.copyScope.to('copy1')]).toEqual(['window', 'window', null]);
    // (Given on the card, before any change: that stays.)
    m.app.copyScope.set('copy1', 'one');
    m.builtAs(1, 'wall');
    m.app.undo();
    expect(m.app.copyScope.to('copy1')).toBe('one');
  });

  it('of two copies it says both', () => {
    const m = maker(2);
    m.builtAs(1, 'wall');
    expect(offered()).toEqual([['Both copies', true], ['Only this copy', true], ['Make unique', true]]);
    answer('all');
    expect([m.app.copyScope.says('copy1'), shapeWords(2)]).toEqual(['a change goes to both copies', 'This changes its shape: change both copies, or Make unique']);
  });

  it('is all copies while one is edited in place, as that says', () => {
    const m = maker();
    m.app.copyScope.set('copy1', 'one');
    Object.assign(m.app, { inPlace: 'copy1' });
    expect([m.app.copyScope.to('copy1'), m.card('copy1')!.querySelector('#ed-copies-one')!.disabled]).toEqual(['all', true]);
    m.builtAs(1, 'wall');
    expect([asked(), m.styleOf(0)]).toEqual([null, 'wall']);
  });
});

describe('the copy’s card', () => {
  const words = (el: El | null | undefined) => el?.textContent;
  it('says which copy it is and whom a change goes to; the answer can be given there first', () => {
    const m = maker();
    let card = m.card('copy1')!;
    expect(words(card.querySelector('.ed-copies-head'))).toBe('Hall bay · copy 2 of 3⛓ Linked · 3 copies');
    const pressed = () => ['all', 'one'].map((k) => card.querySelector(`#ed-copies-${k}`)!.getAttribute('aria-pressed'));
    expect([pressed(), !!card.querySelector('#ed-copies-asks')]).toEqual([['false', 'false'], true]);
    card.querySelector('#ed-copies-one')!.click();
    expect(m.drawn.inspector).toBeGreaterThan(0);
    card = m.card('copy1')!;
    expect([pressed(), card.querySelector('#ed-copies-asks')]).toEqual([['false', 'true'], null]);
    expect(words(m.wall(1).querySelector('#ed-wall-where'))).toContain('Hall bay · a change goes to this copy only');
    m.builtAs(1, 'wall');
    expect([asked(), m.styleOf(1), m.styleOf(0)]).toEqual([null, 'wall', 'window']);
  });

  it('lists what the copy has of its own, each with Reset, and Reset copy', () => {
    const m = maker();
    m.app.copyScope.set('copy1', 'one');
    m.builtAs(1, 'wall');
    m.builtAs(1, 'wall', 1);
    choose(m.tools.roleSelect(m.app.placementOf('copy1')!, m.app.pieceDef('local.hall_bay')!, 'floor', () => undefined) as unknown as El, 'core.pbr_walnut');
    const card = m.card('copy1')!;
    expect(words(card.querySelector('#ed-copy-differs'))).toBe('● This copy differs: 2 walls, 1 material');
    const rows = card.querySelectorAll('li');
    expect(rows.map((r) => r.dataset.kind)).toEqual(['wall', 'role']);
    expect(words(rows[0])).toBe('South wall, 2 bays: Wall (the others: Window)Reset');
    rows[0]!.querySelector('button')!.click();
    expect([m.styleOf(1), copyDifferences(m.app.doc, 'copy1', lib).map((d) => d.kind)]).toEqual(['window', ['role']]);
    m.card('copy1')!.querySelector('#ed-copy-reset')!.click();
    expect([m.card('copy1')!.querySelector('#ed-copy-differs'), m.said.at(-1)]).toEqual([null, 'This copy is as the others again · Ctrl+Z brings its changes back']);
    // (The other copies' cards say nothing of it.)
    expect(m.card('copy0')!.querySelector('li')).toBeNull();
  });
});

describe('a change whose wall is gone', () => {
  it('is on the copy’s card, and Remove takes it off, one undo step', () => {
    const m = maker();
    // (A Save took the room's east half away; the copy had a wall in a window's place there.)
    const [copy, def] = [m.app.placementOf('copy1')!, m.app.pieceDef('local.hall_bay')!];
    m.app.history.execute('Lost', { kind: 'updateSetPieces', before: [copy], after: [{ ...copy, overrides: { edges: { 0: { '7,0:S': 'wall', '0,0:S': 'wall' } } } }] });
    expect(m.app.pieceDef('local.hall_bay')).toBe(def);
    const row = m.card('copy1')!.querySelector('li[data-kind="lost"]')!;
    expect(row.textContent).toBe('1 change has no wall any moreRemove');
    row.querySelector('button')!.click();
    expect(m.app.placementOf('copy1')!.overrides).toEqual({ edges: { 0: { '0,0:S': 'wall' } } });
    m.app.undo();
    expect(m.card('copy1')!.querySelector('li[data-kind="lost"]')).not.toBeNull();
  });
});

describe('style and Materials', () => {
  it('one copy in a style of its own keeps it when all copies change; Clear overrides too takes it off', () => {
    const m = maker();
    m.tools.applyLook(['copy1'], 'collegiate');
    answer('one');
    expect(m.app.doc.setPieces!.map((p) => p.pack)).toEqual([undefined, 'collegiate', undefined]);
    m.pick('copy0');
    m.tools.applyLook(['copy0'], 'medieval');
    answer('all');
    expect([m.app.pieceDef('local.hall_bay')!.building!.style, m.app.placementOf('copy1')!.pack]).toEqual(['medieval', 'collegiate']);
    expect(m.notices.map((n) => n.text)).toEqual(['1 copy keeps its own look']);
    m.notices[0]!.act();
    expect(m.app.placementOf('copy1')!.pack).toBeUndefined();
  });

  it('a storey’s style is all copies’ or nobody’s; Change style asks too, but not with Every copy chosen', () => {
    const m = maker();
    m.tools.storeyStyle('copy1', 0, 'medieval');
    expect([offered()[1], editor.querySelector('#ed-ask-why')!.textContent]).toEqual([['Only this copy', false], 'One copy wears one style on all its storeys: change that storey for all 3 copies, or Make unique']);
    m.app.copyScope.close();
    m.app.styles.armed = 'medieval';
    expect(m.app.styles.hoverLine('copy1')!.text).toMatch(/^Change style: Hall bay \(3 copies\) → Medieval.*The click asks: all copies, or only this one$/);
    expect(m.app.styles.applyAt('copy1')).toBeNull();
    answer('one');
    expect([m.app.placementOf('copy1')!.pack, m.app.styles.last!.text]).toEqual(['medieval', expect.stringMatching(/^Changed: Hall bay \(only this copy\) → Medieval/)]);
    m.app.styles.scope = 'every';
    expect(m.app.styles.applyAt('copy0')).toBe(true);
    expect([asked(), m.app.pieceDef('local.hall_bay')!.building!.style]).toEqual([null, 'medieval']);
  });
});

describe('the Build tool on a linked copy', () => {
  /** A press with a part in hand on a copy's south side. */
  const press = (m: ReturnType<typeof maker>, tool: object, at: { x: number; z: number }) => {
    Object.assign(m.app, { tool: { kind: 'build', style: 'arch', stair: 'straight', ...tool }, hoverPoint: { ...at, y: 0 } });
    m.app.build.update();
    m.app.build.pointerDown(false);
  };
  /** The middle of a copy's south wall in its first bay (a bay is 4 m, the first one from −4 to 0). */
  const south = (n: number) => ({ x: n * 24 - 2, z: -3.9 });

  it('asks at the click, builds nothing before the answer, and says on its card whom the next one is for', () => {
    const m = maker();
    m.pick(null);
    const doc = m.app.doc;
    press(m, { part: 'opening' }, south(1));
    expect([!!asked(), m.app.doc === doc]).toEqual([true, true]);
    answer('one');
    expect([m.styleOf(0), m.styleOf(1), m.styleOf(2)]).toEqual(['window', 'arch', 'window']);
    Object.assign(m.app, { hoverPoint: { ...south(1), x: 24 + 2, y: 0 } });
    m.app.build.update();
    expect(m.app.build.card()!.lines).toContain('⛓ For this copy only');
    m.app.build.pointerDown(false);
    expect([asked(), m.styleOf(1, 1), m.styleOf(0, 1)]).toEqual([null, 'arch', 'window']);
    // Another copy asks for itself; a stair is its shape.
    Object.assign(m.app, { hoverPoint: { ...south(0), y: 0 } });
    m.app.build.update();
    expect(m.app.build.card()!.lines).toContain('⛓ 3 linked copies: the click asks which to change');
    press(m, { part: 'post', post: 'square' }, { x: 24, z: 0 });
    expect(offered()[1]).toEqual(['Only this copy', false]);
  });
});

it('is played so: the one copy with its wall open, the others as they were', () => {
  const m = maker();
  /** A copy's blocks, from its own corner (the copies stand 24 m apart). */
  const blocks = (n: number) => expandSetPieces(m.app.doc, lib).map.entities.flatMap((e) => (e.kind === 'block' && e.id.startsWith(`sp_copy${n}_`) ? [[e.position[0] - n * 24, e.position[1], e.position[2], ...e.size].map((v) => Math.round(v * 1000))] : []));
  const was = blocks(0);
  expect(blocks(1)).toEqual(was);
  m.builtAs(1, 'none');
  answer('one');
  expect([blocks(0), blocks(2)]).toEqual([was, was]);
  expect(blocks(1)).not.toEqual(was);
});
