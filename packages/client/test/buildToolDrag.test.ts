// A drag of the Build tool (editor/buildTool.ts) round the sizes a block and a building stop at (16 bays, 66 bays): Esc
// in the middle of it, letting go, and undo, on the map and in the Structure Designer. The tool and what it runs its
// command with (EditorApp.run) are MapMaker's own; round them stands just what they ask for: the pointer, the undo
// history, and a view that keeps the ghost it is told to show.
import { describe, expect, it, vi } from 'vitest';
import { EditHistory, buildingsOn, builtInSetPieces, deriveBuilding, designerMap, expandSetPieces, mirrorSetPieceCommand, newMapDocument, newTerrain, serializeMap, type EditCommand, type MapDocument, type Vec3, type WorldBox } from '@tiletrigger/shared';
import { BuildTool } from '../src/editor/buildTool.ts';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import { withCopyScope } from './withCopyScope.ts';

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
const { Hover } = await import('../src/editor/hover.ts');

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
    tool: { kind: 'build', part: 'room', style: 'window', stair: 'straight' },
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
    ray: null as { origin: Vec3; dir: Vec3 } | null,
    designer: { on: designer },
    terrain: { autoPaint: false },
    checks: { nameOf: (id: string) => id },
    hover: { updateHover: () => build.update(), wallPointUnderPointer: () => Hover.prototype.wallPointUnderPointer.call({ app } as never) },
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
  withCopyScope(app, lib);
  const build = new BuildTool(app as unknown as App);
  return {
    now,
    history,
    build,
    /** Another part in hand, or another map. */
    hand: (tool: Record<string, unknown>) => void Object.assign(app.tool, tool),
    /** The pointer over a bay's middle. */
    over(x: number, y: number): void {
      app.hoverPoint = { x: x * 4 - 2, z: y * 4 - 2 };
      app.hover.updateHover();
    },
    /** The pointer on a point of the view from `eye` (its ray goes on to the level's floor). */
    aim(eye: [number, number, number], at: [number, number, number]): void {
      const d = at.map((v, i) => v - eye[i]!);
      const n = Math.hypot(...d);
      const [x, y, z] = d.map((v) => v / n) as [number, number, number];
      app.ray = { origin: { x: eye[0], y: eye[1], z: eye[2] }, dir: { x, y, z } };
      app.hoverPoint = { x: eye[0] - (x * eye[1]) / y, z: eye[2] - (z * eye[1]) / y };
      app.hover.updateHover();
    },
    /** Another part of the Build tool in hand. */
    hold(part: string): void {
      app.tool.part = part;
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

  it('dragged too long it says why, and no more to let go and build; back in its size it does', () => {
    const m = maker(designer);
    m.over(1, 1);
    m.build.pointerDown(false);
    m.over(80, 3);
    if (designer) {
      expect(m.build.card()!.bad).toMatch(/^Too (big|long)/);
      expect(words(m)).not.toMatch(/to build/);
    } else {
      // (LONG-BUILDING) On the map it goes on, in sections: no more to do than let go.
      expect(m.build.card()!.bad).toBeNull();
      expect(words(m)).toMatch(/to build/);
    }
    m.over(3, 3);
    expect(words(m)).toMatch(/\| Release to build$/);
    m.build.cancel();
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

  it('past the 66 bays a piece may reach: in sections on the map; in the designer refused in words, before and after letting go; Esc drops it as any other', () => {
    const m = maker(designer);
    const was = m.history.doc;
    m.over(1, 1);
    if (!designer) {
      // (LONG-BUILDING) On the map it is built, in sections: one building, one step, one undo.
      m.build.pointerDown(false);
      m.over(67, 1);
      expect(m.now.ok).toBe(true);
      m.build.pointerUp();
      expect(m.history.undoLabels()).toEqual(['Room']);
      expect(buildingsOn(m.history.doc)).toHaveLength(1);
      expect(m.history.doc.setPieces).toHaveLength(2);
      m.history.undo();
      expect(m.history.doc).toEqual(was);
      return;
    }
    for (const end of ['esc', 'let go']) {
      m.build.pointerDown(false);
      m.over(67, 1);
      expect(words(m)).toContain('✗ Too long: a building reaches at most 256 m from where it was started');
      expect(m.now.ok).toBe(false);
      if (end === 'esc') m.build.cancel();
      m.build.pointerUp();
      expect(m.now.said).toBe(end === 'esc' ? '' : 'Room: nothing changed. Too long: a building reaches at most 256 m from where it was started');
      m.over(1, 1);
      expect(m.now.ok).toBe(true);
    }
    expect([m.history.doc, m.history.canUndo]).toEqual([was, false]);
  });
});

it('a room on an upper level on a hill: the card says it stands on the ground there, and names supports only past the hill', () => {
  const m = maker(false);
  // A hill 15 cm under Level 1, to the west of x 12.
  const t = newTerrain(64, 2);
  const heights = t.heights.map((_, i) => (t.origin[0] + (i % t.cols) * t.spacing < 12 ? 385 : -15));
  m.history.execute('Hill', { kind: 'setTerrain', before: null, after: { ...t, baseY: 0, heights } });
  m.level(1);
  m.over(1, 1);
  expect(words(m)).toContain('Level 1 · on the hill: it stands on the ground here');
  m.over(4, 1);
  expect(words(m)).toContain('Level 1 · no building under it: it stands on the ground level, supports carry it down');
  // Half over the edge it is carried too.
  m.over(2, 1);
  m.build.pointerDown(false);
  m.over(4, 1);
  expect(words(m)).toContain('Level 1 · no building under it: it stands on the ground level, supports carry it down');
  m.build.cancel();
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
  expect(m.now.said).toBe('Room: nothing changed. Too long: a building reaches at most 256 m from where it was started');
  expect([buildingsOn(m.history.doc).length, m.history.undoLabels()]).toEqual([1, ['Room']]);
});

describe.each(EDITORS)('a mirrored building, %s', (_where, designer) => {
  const WHY = `the Building is mirrored, and no Build tool works on a mirrored building: select it and press M to turn it back${designer ? '' : ', or Open in designer'}`;
  /** A house at bays 2 to 5 each way, mirrored where it stands. */
  const mirrored = () => {
    const m = maker(designer);
    m.over(2, 2);
    m.build.pointerDown(false);
    m.over(5, 5);
    m.build.pointerUp();
    m.history.execute('Mirror', mirrorSetPieceCommand(m.history.doc, m.history.doc.setPieces![0]!.id) as EditCommand);
    m.over(1, 1);
    return m;
  };
  const click = (m: ReturnType<typeof maker>): void => {
    m.build.pointerDown(false);
    m.build.pointerUp();
  };

  it.each([
    ['room', 'Room: nothing changed. '],
    ['floor', 'Floor: nothing changed. '],
    ['ceiling', 'Ceiling: nothing changed. '],
    ['stair', 'Straight stair: nothing changed. '],
    ['deck', 'Deck 1.5 m: nothing changed. '],
    ['steps', 'Steps: nothing changed. '],
    ['hole', 'Floor hole: nothing changed. '],
    ['post', 'Post: nothing changed. '],
    ['erase', "Can't erase: "],
  ])('pointed at with %s: the card says so in red, with the ways out, and a click changes nothing', (part, refused) => {
    const m = mirrored();
    const was = m.history.doc;
    m.hold(part);
    m.over(3, 4);
    expect(m.build.card()!.bad).toBe(WHY);
    expect(words(m)).not.toContain('open ground');
    expect(m.now.ok).toBe(false);
    click(m);
    expect(m.now.said).toBe(refused + (part === 'erase' ? WHY : WHY.replace(/^the/, 'The')));
    expect(m.history.doc).toBe(was);
  });

  it('refused, the card does not ask for the click that would build nothing; how to turn a stair stays', () => {
    const m = mirrored();
    m.hold('stair');
    m.over(3, 4);
    expect(words(m)).not.toMatch(/to build/);
    expect(words(m)).toContain('R turns it');
  });

  // (Until 2026-12-22 the pointer went through its walls: the window went in the floor's bay behind, loose where that was open ground.)
  it.each([
    ['its south wall from outside', [10, 9, -8], [10, 3, 4]],
    ['its north wall from inside, over the wall before it', [10, 14, 0], [10, 3.4, 20]],
    ['its north wall, standing inside', [10, 1.7, 6], [10, 1, 20]],
  ] as [string, [number, number, number], [number, number, number]][])('a window pointed at %s: it is that wall the card means, and nothing is built', (_which, eye, at) => {
    const m = mirrored();
    const was = m.history.doc;
    m.hold('opening');
    m.aim(eye, at);
    expect(m.build.card()!.bad).toBe(WHY);
    click(m);
    expect(m.history.doc).toBe(was);
  });

  it('a room drawn beside it: a building of its own on the map, and the card says whose neighbour it is; refused in the designer', () => {
    const m = mirrored();
    m.over(6, 3);
    if (designer) expect(m.build.card()!.bad).toBe(WHY);
    else expect(words(m)).toBe('1 × 1 bay · 4 × 4 m · R26 | Ground | next to Building (mirrored), not joined: turn it back (M) or Open in designer to change it | Drag a rectangle (a click: one bay)');
    click(m);
    expect(buildingsOn(m.history.doc, lib)).toHaveLength(designer ? 1 : 2);
  });
});

// (owner, 2026-12-12: "more stair options"; the commands themselves: shared test/stairAccess.test.ts.)
describe('the Stair part\'s Roof access and Porch steps cards', () => {
  const click = (m: ReturnType<typeof maker>, shift = false): void => {
    m.build.pointerDown(shift);
    m.build.pointerUp();
  };
  const room = (m: ReturnType<typeof maker>): void => {
    m.over(2, 2);
    m.build.pointerDown(false);
    m.over(6, 5);
    m.build.pointerUp();
  };

  it('Roof access: says which stair and what stands over it, one click builds it, one undo takes it out', () => {
    const m = maker(false);
    room(m);
    m.hand({ part: 'stair', stair: 'roof' });
    m.over(4, 3);
    expect(m.build.card()).toMatchObject({ title: 'Roof access', bad: null });
    expect(words(m)).toMatch(/straight stair climbs \w+ from Ground to the flat roof \| Its opening is walled and roofed, with a door onto the roof/);
    const before = m.history.doc;
    click(m);
    const top = buildingsOn(m.history.doc, lib)[0]!.def.building.storeys.find((s) => s.z === 1)!;
    expect(JSON.stringify(top.edges)).toContain('"door"');
    m.history.undo();
    expect(m.history.doc).toEqual(before);
    // Outside: why not, and no ask for a click.
    m.over(20, 20);
    expect(m.build.card()!.bad).toContain('Click inside a building');
    expect(words(m)).not.toContain('Click to build');
  });

  it('Porch steps: on level ground it says none are needed, and R and M turn nothing', () => {
    const m = maker(false);
    room(m);
    m.hand({ part: 'stair', stair: 'porch' });
    m.over(3, 2);
    expect(m.build.card()!.title).toBe('Porch steps');
    expect(m.build.card()!.bad).toBeTruthy();
    m.build.turn();
    expect(m.build.mirror()).toBe(false);
    expect(m.now.said).not.toMatch(/turns|climbs/);
  });
});
