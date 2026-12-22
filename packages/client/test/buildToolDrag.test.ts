// A drag of the Build tool (editor/buildTool.ts) round the sizes a block and a building stop at (16 bays, 66 bays): Esc
// in the middle of it, letting go, and undo, on the map and in the Structure Designer. The tool and what it runs its
// command with (EditorApp.run) are MapMaker's own; round them stands just what they ask for: the pointer, the undo
// history, and a view that keeps the ghost it is told to show.
import { describe, expect, it, vi } from 'vitest';
import { EditHistory, buildingsOn, builtInSetPieces, deriveBuilding, designerMap, expandSetPieces, newMapDocument, serializeMap, type EditCommand, type MapDocument, type WorldBox } from '@tiletrigger/shared';
import { BuildTool } from '../src/editor/buildTool.ts';
import type { EditorApp as App } from '../src/editor/editorApp.ts';

// (editorApp.ts brings the whole editor: names drawn on canvases go to do-nothing ones under Node.)
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class NoCanvas {
  getContext(): unknown {
    return noop2d();
  }
}
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('OffscreenCanvas', NoCanvas);
vi.stubGlobal('document', { createElement: () => new NoCanvas(), getElementById: () => null, hasFocus: () => true, ...quiet });
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), ...quiet });
// (The built-in maps' index is made by the client's build.)
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');

const lib = builtInSetPieces();
const blank = (): MapDocument => {
  const d = newMapDocument('Drags');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};

/** MapMaker with Room in hand, on an empty map or on the Structure Designer's empty ground. */
function maker(designer: boolean) {
  const history = new EditHistory(designer ? designerMap(null).doc : blank());
  /** What the view shows and what was last said. */
  const now = { ghost: [] as WorldBox[], ok: true, said: '' };
  const app = {
    tool: { kind: 'build', part: 'room' },
    history,
    get doc(): MapDocument {
      return history.doc;
    },
    placeLib: lib,
    level: 0,
    inPlace: null,
    partPick: null,
    boxParts: [],
    hoverPoint: null as { x: number; z: number } | null,
    designer: { on: designer },
    terrain: { autoPaint: false },
    checks: { nameOf: (id: string) => id },
    hover: { updateHover: () => build.update() },
    setPartPick: () => undefined,
    toast: (text: string) => void (now.said = text),
    run(label: string, command: EditCommand | { error: string }): boolean {
      return EditorApp.prototype.run.call(app as unknown as App, label, command);
    },
    view: {
      ground: null,
      guides: { links: [] },
      levelMarks: { setPreview: () => undefined },
      setBuildGhost: (key: string | null, boxes: () => WorldBox[], ok: boolean) => Object.assign(now, { ghost: key ? boxes() : [], ok }),
    },
  };
  const build = new BuildTool(app as unknown as App);
  return {
    now,
    history,
    build,
    /** The pointer over a bay's middle. */
    over(x: number, y: number): void {
      app.hoverPoint = { x: x * 4 - 2, z: y * 4 - 2 };
      app.hover.updateHover();
    },
    /** The level edited (PgUp, PgDn). */
    level(z: number): void {
      app.level = z;
    },
    /** How far the ghost reaches from west to east (m), or 0 when none is shown. */
    reach: (): number => (now.ghost.length ? Math.max(...now.ghost.map((b) => b.max[0])) - Math.min(...now.ghost.map((b) => b.min[0])) : 0),
  };
}
const EDITORS = [
  ['on the map', false],
  ['in the Structure Designer', true],
] as const;
const words = (m: ReturnType<typeof maker>): string => `${m.build.card()!.lines.join(' | ')}${m.build.card()!.bad ? ` | ✗ ${m.build.card()!.bad}` : ''}`;

describe.each(EDITORS)('the Room tool dragged, %s', (_where, designer) => {
  it.each([16, 17])('%i bays: Esc in the middle drops it, and letting go then builds nothing', (n) => {
    const m = maker(designer);
    const was = m.history.doc;
    m.over(1, 1);
    const hover = structuredClone(m.now.ghost);
    m.build.pointerDown(false);
    m.over(n, 3);
    expect(words(m)).toContain(`${n} × 3 bays`);
    expect(m.now.ok).toBe(true);
    // (The walls stand 0.15 m out over their bays at most: the parapet's coping.)
    expect(Math.abs(m.reach() - 4 * n)).toBeLessThan(1);
    expect(m.build.cancel()).toBe(true);
    // The ghost is the one bay under the pointer again, as before the press.
    expect(m.now.ghost).toHaveLength(hover.length);
    expect(m.reach()).toBeLessThan(5);
    m.build.pointerUp();
    m.over(n + 3, 5);
    m.build.pointerUp();
    expect([m.history.doc, m.history.canUndo, m.now.said]).toEqual([was, false, '']);
    // (Esc again is for others: no drag is left to drop.)
    expect(m.build.cancel()).toBe(false);
  });

  it.each([16, 17])('%i bays: let go, it is one step, and one undo takes it all away', (n) => {
    const m = maker(designer);
    const was = m.history.doc;
    m.over(1, 1);
    m.build.pointerDown(false);
    m.over(n, 3);
    const ghost = m.reach();
    m.build.pointerUp();
    expect(m.history.undoLabels()).toEqual(['Room']);
    const blocks = expandSetPieces(m.history.doc, lib).map.entities.flatMap((e) => (e.kind === 'block' ? [e] : []));
    expect(Math.max(...blocks.flatMap((e) => e.size))).toBeLessThanOrEqual(64);
    expect(Math.max(...blocks.map((e) => e.position[0] + e.size[0] / 2)) - Math.min(...blocks.map((e) => e.position[0] - e.size[0] / 2))).toBeCloseTo(ghost, 2);
    m.history.undo();
    expect(m.history.doc).toEqual(was);
    expect(serializeMap(m.history.doc)).toBe(serializeMap(was));
  });

  it('two rooms side by side into 17 bays: Esc in the middle of the second leaves the first as it was; drawn, they are one', () => {
    const m = maker(designer);
    const drag = (x0: number, x1: number, end: 'esc' | 'let go'): void => {
      m.over(x0, 1);
      m.build.pointerDown(false);
      m.over(x1, 3);
      if (end === 'esc') m.build.cancel();
      m.build.pointerUp();
    };
    drag(1, 8, 'let go');
    const first = m.history.doc;
    drag(9, 17, 'esc');
    expect([m.history.doc, m.history.undoLabels()]).toEqual([first, ['Room']]);
    drag(9, 17, 'let go');
    expect(buildingsOn(m.history.doc)).toHaveLength(1);
    m.history.undo();
    expect(m.history.doc).toEqual(first);
  });

  it('past the 66 bays a building may reach: refused in words, before and after letting go; Esc drops it as any other', () => {
    const m = maker(designer);
    const was = m.history.doc;
    m.over(1, 1);
    for (const end of ['esc', 'let go']) {
      m.build.pointerDown(false);
      m.over(67, 1);
      expect(words(m)).toContain('✗ Too long: a building reaches at most 256 m from where it was started');
      expect(m.now.ok).toBe(false);
      if (end === 'esc') m.build.cancel();
      m.build.pointerUp();
      expect(m.now.said).toBe(end === 'esc' ? '' : 'Can\'t room: Too long: a building reaches at most 256 m from where it was started');
      m.over(1, 1);
      expect(m.now.ok).toBe(true);
    }
    expect([m.history.doc, m.history.canUndo]).toEqual([was, false]);
  });
});

it.each(EDITORS)('a room on an upper level %s: the card says how it is carried, and so it is built', (_where, designer) => {
  const m = maker(designer);
  const draw = (x0: number, y0: number, x1: number, y1: number): void => {
    m.over(x0, y0);
    m.build.pointerDown(false);
    m.over(x1, y1);
    m.build.pointerUp();
  };
  draw(1, 1, 6, 6);
  m.level(2);
  // Over the house: until 2026-12-22 "no building under it", and eight posts down through it.
  m.over(3, 3);
  expect(words(m)).toContain(`Level 2 · ${designer ? 'part of the structure: supports carry it down' : 'it stands at its own level, with no supports under it'}`);
  m.over(9, 9);
  expect(words(m)).toContain(`Level 2 · ${designer ? 'part of the structure: supports carry it down' : 'no building under it: it stands on the ground level, supports carry it down'}`);
  draw(3, 3, 4, 4);
  const built = buildingsOn(m.history.doc, lib);
  const last = built.at(-1)!;
  expect(built).toHaveLength(designer ? 1 : 2);
  expect([last.placement.z, last.def.building.storeys.map((s) => s.z), deriveBuilding(last.def.building).rules.includes('support')]).toEqual(designer ? [0, [0, 2], true] : [0, [2], false]);
  // One level down it is a storey of the house, on the map and in the designer.
  m.history.undo();
  m.level(1);
  m.over(3, 3);
  expect(words(m)).toMatch(/Level 1 · a storey on .+, over its roof/);
});

it('in the Structure Designer a room drawn too far from the structure to join it isn’t built, and MapMaker says why', () => {
  const m = maker(true);
  for (const x of [1, 71]) {
    m.over(x, 1);
    m.build.pointerDown(false);
    m.over(x + 2, 3);
    m.build.pointerUp();
  }
  expect(m.now.said).toBe('Can\'t room: Too long: a building reaches at most 256 m from where it was started');
  expect([buildingsOn(m.history.doc).length, m.history.undoLabels()]).toEqual([1, ['Room']]);
});
