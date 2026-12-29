// MapMaker's Paths tool under the pointer: which point a click takes hold of, where Shift-click puts a new one, and where an end by another path goes.
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { applyCommand, createRng, endJoin, MapActions, newMapDocument, newTerrain, pathJoins, setIdRandom, type MapDocument, type MapPath, type TerrainData } from '@tiletrigger/shared';
import { PathTool } from '../src/editor/pathTool.ts';

const path = (id: string, points: [number, number, number][]): MapPath => ({ id, points, closed: false, uses: ['road'], width: 3, style: 'dirt', lay: false }) as MapPath;

/** The tool on a map with two walks, the first one edited; `click` presses and lets go at (x, z), the pointer off every ball. `terrain` and `ground`: the map's, and as it is shown. */
function maker(paths = [path('a', [[0, 0, 0], [20, 0, 0], [40, 0, 0]]), path('b', [[0, 0, 10], [30, 0, 2]])], terrain: TerrainData | null = null, ground: (doc: MapDocument) => TerrainData | null = () => null) {
  let doc: MapDocument = { ...newMapDocument('Paths'), ...(terrain ? { terrain } : {}), paths };
  const labels: string[] = [];
  const held = { free: false, adding: false };
  const scene = new Scene(new NullEngine());
  const tool: PathTool = new PathTool({
    doc: () => doc,
    run: (label, cmd) => {
      doc = applyCommand(doc, cmd);
      labels.push(label);
      // (As MapMaker does after every change of the document.)
      tool.refresh();
      return true;
    },
    toast: () => {},
    scene,
    ground: () => ground(doc),
    screen: () => null,
    pointer: () => null,
    free: () => held.free,
    adding: () => held.adding,
  });
  tool.setActive(true);
  tool.edit('a');
  const click = (x: number, z: number, shift = false) => {
    tool.pointerDown({ x, y: 0, z }, shift);
    tool.pointerUp();
  };
  const spots = (id: string) => doc.paths!.find((p) => p.id === id)!.points.map((q) => [q[0], q[2]]);
  /** Where a ring shows that an end joins another path. */
  const rings = () => scene.meshes.filter((m) => m.name === 'pathRing').map((m) => [m.position.x, m.position.z]);
  /** Take hold of a point and drag it to (x, z); let go with `drop`. */
  const drag = (from: readonly number[], x: number, z: number) => {
    tool.pointerDown({ x: from[0]!, y: 0, z: from[1]! }, false);
    tool.hover({ x, y: 0, z });
  };
  /** The balls on the paths' points. */
  const balls = () => scene.meshes.filter((m) => /^pathPt\d+$/.test(m.name)) as Mesh[];
  return { tool, click, drag, drop: () => tool.pointerUp(), spots, rings, balls, labels, held, paths: () => doc.paths! };
}

describe('the balls on the points of the paths', () => {
  it('of one size share one shape, drawn again too: every edit that lays the ground anew draws them all again', () => {
    const m = maker();
    const seen = m.balls();
    const shapes = new Set(seen.map((b) => b.geometry));
    expect(seen).toHaveLength(5);
    expect(shapes.size).toBe(2);
    // (Half a metre round the edited path's points, 35 cm round the other's, each where its point is.)
    const half = (b: Mesh) => b.getBoundingInfo().boundingBox.extendSizeWorld.x;
    expect(seen.map((b) => [b.position.x, b.position.z, Math.round(half(b) * 100)])).toEqual([[0, 0, 50], [20, 0, 50], [40, 0, 50], [0, 10, 35], [30, 2, 35]]);
    m.tool.edit('b');
    const again = m.balls();
    expect(again).toHaveLength(5);
    expect(again.some((b) => seen.includes(b))).toBe(false);
    expect(again.every((b) => shapes.has(b.geometry))).toBe(true);
    expect(again.map((b) => Math.round(half(b) * 100))).toEqual([35, 35, 35, 50, 50]);
  });
});

describe('the Paths tool under the pointer', () => {
  it("Shift-click beside another path's point puts a point in the edited path; a plain click picks that path", () => {
    const m = maker();
    m.click(30.3, 1.6, true);
    expect(m.spots('a')).toEqual([[0, 0], [20, 0], [30.3, 1.6], [40, 0]]);
    expect(m.tool.current).toBe('a');
    expect(m.spots('b')).toEqual([[0, 10], [30, 2]]);
    const n = maker();
    n.click(30.3, 2.2);
    expect(n.tool.current).toBe('b');
    expect(n.labels).toEqual([]);
  });

  it("Shift-click on the edited path's own point takes hold of it: no second point beside it", () => {
    const m = maker();
    m.click(20.4, 0.3, true);
    expect(m.spots('a')).toEqual([[0, 0], [20, 0], [40, 0]]);
    expect(m.tool.selected).toBe(1);
  });
});

describe('an end by another path', () => {
  /** A road along z = 0 (3 m wide: its near edge at 1.5), and a walk (3 m) that comes down to it from the north and stops well short. */
  const two = () => {
    const m = maker([path('road', [[0, 0, 0], [20, 0, 0], [40, 0, 0]]), path('walk', [[20, 0, 30], [20, 0, 12]])]);
    m.tool.edit('walk');
    return m;
  };
  const near = (q: readonly number[] | undefined, x: number, z: number) => {
    expect(q![0]).toBeCloseTo(x, 1);
    expect(q![1]).toBeCloseTo(z, 1);
  };

  it("dragged within reach of its side goes on its edge, a ring there: where the map is drawn with it joined; one step to undo", () => {
    const m = two();
    // (Half its own width off: 1.5 m. Straight on from (20, 30) by (22, 2.9) it comes to the edge at x = 22.1.)
    m.drag([20, 12], 22, 2.9);
    expect(m.rings()).toHaveLength(1);
    near(m.rings()[0], 22.1, 1.5);
    expect(m.tool.joinNote).toMatch(/^Joins Path 1/);
    m.drop();
    near(m.spots('walk')[1], 22.1, 1.5);
    expect([m.rings(), m.labels, m.tool.joinNote]).toEqual([[], ['Move path point'], null]);
    const drawn = endJoin(m.paths()[1]!, 1, pathJoins(m.paths()))!;
    expect(drawn.on.id).toBe('road');
    near([drawn.at[0], drawn.at[2]], 22.1, 1.5);
  });

  it('goes to its end where the two are drawn as one path that bends there', () => {
    const m = two();
    m.drag([20, 12], 40.9, 1.2);
    expect(m.rings()).toEqual([[40, 0]]);
    m.drop();
    expect(m.spots('walk')[1]).toEqual([40, 0]);
  });

  it('a little further off than the reach stays under the pointer: a gap that is meant', () => {
    const m = two();
    m.drag([20, 12], 22, 3.1);
    expect([m.rings(), m.tool.joinNote]).toEqual([[], null]);
    m.drop();
    expect(m.spots('walk')[1]).toEqual([22, 3.1]);
  });

  it('with Alt it stays under the pointer, pressed or let go in the middle of a drag too; the ring still tells that it is drawn joined', () => {
    const m = two();
    m.drag([20, 12], 22, 2.9);
    m.held.free = true;
    m.tool.keysChanged();
    near(m.rings()[0], 22.1, 1.5);
    expect(m.tool.joinNote).toMatch(/^Stays here/);
    m.drop();
    expect(m.spots('walk')[1]).toEqual([22, 2.9]);
    m.drag([22, 2.9], 24, 2.8);
    m.held.free = false;
    m.tool.keysChanged();
    m.drop();
    expect(m.spots('walk')[1]![1]).toBeCloseTo(1.5, 1);
  });

  it('put with a click goes there as well, where the ring was under the pointer; with Shift also from on the other path', () => {
    const m = two();
    m.tool.hover({ x: 18, y: 0, z: 2.6 });
    const [ring] = m.rings();
    m.click(18, 2.6);
    expect(m.spots('walk')).toHaveLength(3);
    near(m.spots('walk')[2], ring![0]!, ring![1]!);
    expect(m.spots('walk')[2]![1]).toBeCloseTo(1.5, 1);
    // A click on the other path picks it, as ever: no ring there. With Shift it puts the end on that one's edge.
    const n = two();
    n.tool.hover({ x: 18, y: 0, z: 0.4 });
    expect(n.rings()).toEqual([]);
    n.held.adding = true;
    n.tool.keysChanged();
    expect(n.rings()).toHaveLength(1);
    n.click(18, 0.4, true);
    expect(n.spots('walk')[2]![1]).toBeCloseTo(1.5, 1);
    expect(n.labels).toEqual(['Add path point']);
  });

  it("a new path's two ends each go where they are joined, one step to undo", () => {
    const m = maker([path('north', [[0, 0, 20], [40, 0, 20]]), path('south', [[0, 0, 0], [40, 0, 0]])]);
    m.tool.startNew();
    m.click(12, 2.8);
    m.tool.hover({ x: 12, y: 0, z: 17.5 });
    expect(m.rings()).toHaveLength(2);
    m.click(12, 17.5);
    expect(m.labels).toEqual(['Draw path']);
    const [a, b] = m.spots(m.tool.current!);
    near(a, 12, 1.5);
    near(b, 12, 18.5);
  });

  it('only an open end of a drawn path: not a point between, not a route', () => {
    const m = maker([path('road', [[0, 0, 0], [40, 0, 0]]), path('walk', [[10, 0, 30], [20, 0, 12], [30, 0, 30]]), { ...path('route', [[5, 0, 30], [5, 0, 12]]), uses: ['route'] }]);
    m.tool.edit('walk');
    m.drag([20, 12], 20, 2.4);
    expect(m.rings()).toEqual([]);
    m.drop();
    expect(m.spots('walk')[1]).toEqual([20, 2.4]);
    m.tool.edit('route');
    m.drag([5, 12], 5, 2.4);
    expect(m.rings()).toEqual([]);
    m.drop();
    expect(m.spots('route')[1]).toEqual([5, 2.4]);
  });
});

describe('a new path', () => {
  it("is drawn by a step list's `path` as by the clicks: the same points on the same ground, joined to the same path", () => {
    const start = new MapActions({ ...newMapDocument('Paths'), terrain: newTerrain(64, 2), paths: [path('street', [[-30, 0, 20], [30, 0, 20]])] });
    start.step({ op: 'raise', points: [[-10, -10], [10, 4]], radius: 9, hold: 900 });
    // (Over two hills to the street, its last point 60 cm off that one's edge.)
    const points: [number, number][] = [[-24, -16], [-10, -10], [0.5, -7.3], [10, 4], [12, 17.9]];
    const list = new MapActions(start.doc);
    expect(list.step({ op: 'path', style: 'dirt', width: 3, points })).toMatch(/its start open, its end joined to street$/);
    const m = maker(start.doc.paths, start.doc.terrain, (doc) => new MapActions(doc).shownGround());
    m.tool.preset('road');
    m.tool.startNew();
    m.held.free = true;
    for (const [x, z] of points) m.click(x, z);
    const [drawn, told] = [m.paths().at(-1)!, list.doc.paths!.at(-1)!];
    expect(drawn.points.map((p) => p[1]).filter((y) => y > 0.5)).toHaveLength(2);
    expect({ ...drawn, id: '' }).toEqual({ ...told, id: '' });
    expect(m.labels).toEqual(list.history);
  });

  it('takes its id with the click, however often the pointer moved before', () => {
    const made = (moves: number): string => {
      setIdRandom(createRng(5));
      const m = maker();
      m.tool.startNew();
      m.click(0, 30);
      for (let i = 0; i < moves; i++) m.tool.hover({ x: i, y: 0, z: 40 });
      m.click(12, 44);
      return m.tool.current!;
    };
    try {
      expect(made(0)).toMatch(/^path_\w{10}$/);
      expect(made(7)).toBe(made(0));
    } finally {
      setIdRandom(Math.random);
    }
  });
});
