// updateVisibleFaces (MapMaker's faces kept between edits): after any edit it gives the faces a full pass gives.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildMapDecor, buildMapGeometry, facesFromHanded, handFaces, loadMap, updateVisibleFaces, visibleFaces, type FaceCache, type RenderFace, type WorldBox } from '../src/index.ts';

const MAPS = new URL('../../../maps/', import.meta.url);
const drawnBoxes = (id: string): WorldBox[] => {
  const loaded = loadMap(readFileSync(new URL(`${id}.json`, MAPS), 'utf8'));
  if (!loaded.ok) throw new Error(`${id} failed to load`);
  return [...buildMapGeometry(loaded.map), ...buildMapDecor(loaded.map)];
};

/** A seeded generator (mulberry32). */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const r = (v: number) => Math.round(v * 1e4) / 1e4 + 0;
/** A face as text, whatever corner it starts at; a list of faces as sorted text. */
const faceText = (f: RenderFace) => {
  const pts = f.corners.map((p) => p.map(r).join(','));
  const flat = f.flat.map((p) => p.map(r).join(','));
  const start = pts.indexOf([...pts].sort()[0]!);
  const turn = <T,>(l: T[]) => [...l.slice(start), ...l.slice(0, start)];
  return `${f.box}|${f.normal.map(r).join(',')}|${turn(pts).join(' ')}|${turn(flat).join(' ')}|${f.flatNormal.map(r).join(',')}`;
};
const text = (faces: readonly RenderFace[]) => faces.map(faceText).sort();
const box = (min: [number, number, number], max: [number, number, number], kind: WorldBox['kind'] = 'wall', extra: Partial<WorldBox> = {}): WorldBox => ({ min, max, kind, sourceId: 't', ...extra });
const moved = (b: WorldBox, d: [number, number, number]): WorldBox => ({ ...b, min: [b.min[0] + d[0], b.min[1] + d[1], b.min[2] + d[2]], max: [b.max[0] + d[0], b.max[1] + d[1], b.max[2] + d[2]] });

describe('updateVisibleFaces', () => {
  it('starts with a full pass, and returns the same cache for the same list', () => {
    const boxes = [box([0, 0, 0], [4, 0.5, 4], 'floor'), box([0, 0.5, 0], [0.3, 3, 4])];
    const c = updateVisibleFaces(null, boxes);
    expect(c.full).toBe(true);
    expect(text(c.faces)).toEqual(text(visibleFaces(boxes)));
    expect(updateVisibleFaces(c, boxes)).toBe(c);
  });

  it('clips only the boxes near a move, and uncovers what the moved box hid', () => {
    const floor = box([0, 0, 0], [40, 0.5, 4], 'floor');
    const walls = Array.from({ length: 40 }, (_, i) => box([i, 0.5, 0], [i + 0.3, 3, 4]));
    const crate = box([0.3, 0.5, 1], [1, 1.5, 2], 'solid');
    const a = [floor, ...walls, crate];
    const before = updateVisibleFaces(null, a);
    const b = [floor, ...walls, moved(crate, [20, 0, 0])];
    const after = updateVisibleFaces(before, b);
    expect(after.full).toBe(false);
    // The crate, the floor under it and the walls it touched or touches: not the other 36.
    expect(after.redone).toBeLessThan(8);
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  it('keeps every face when only props, barriers or the order of what draws nothing changed', () => {
    const a = [box([0, 0, 0], [4, 0.5, 4], 'floor'), box([1, 0.5, 1], [2, 1.5, 2], 'prop'), box([0, 0.5, 0], [0.3, 3, 4])];
    const before = updateVisibleFaces(null, a);
    const b = [box([3, 0.5, 3], [3.5, 1, 3.5], 'prop'), a[0]!, a[2]!, box([-1, 0, -1], [0, 9, 5], 'barrier')];
    const after = updateVisibleFaces(before, b);
    expect(after.redone).toBe(0);
    expect(after.changed).toBe(false);
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  it('says the faces changed when a box that touched nothing is taken away', () => {
    const a = [box([0, 0, 0], [1, 1, 1]), box([10, 0, 0], [11, 1, 1]), ...Array.from({ length: 12 }, (_, i) => box([30 + i * 3, 0, 0], [31 + i * 3, 1, 1]))];
    const b = a.slice(1);
    const after = updateVisibleFaces(updateVisibleFaces(null, a), b);
    expect(after.full).toBe(false);
    expect(after.changed).toBe(true);
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  it("cuts a turned box's faces in the frame a full pass uses, to the last bit", () => {
    // Yaws 0.7 and 0.7 − π/2 share a frame, but their remainders of a quarter turn differ in the last bit: a full pass
    // takes the frame's turn from the first box in the list (the far one), so the partial pass must too.
    const far = box([100, 0, 0], [102, 1, 2], 'solid', { yaw: 0.7 });
    const floor = box([-10, -0.5, -10], [10, 0, 10], 'floor');
    const wall = box([0, 0, 0], [3, 2, 0.4], 'wall', { yaw: 0.7 - Math.PI / 2 });
    const crate = box([-8, 0, -8], [-7, 1, -7], 'solid');
    const before = updateVisibleFaces(null, [far, floor, wall, crate]);
    const b = [far, floor, wall, moved(crate, [9, 0, 8.5])];
    const after = updateVisibleFaces(before, b);
    expect(after.full).toBe(false);
    expect(after.redone).toBeLessThan(4);
    const exact = (faces: readonly RenderFace[]) => faces.filter((f) => f.box === 2).map((f) => JSON.stringify(f)).sort();
    expect(exact(after.faces)).toEqual(exact(visibleFaces(b)));
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  it('the same where a frame holds turns rounded to either side of it, whichever box is in the part', () => {
    // (3.1416, 1.570796 and 4.7124 stand for whole quarter turns: one frame with the unturned; 0.3927 and 1.9635 for 22.5° and a quarter more.)
    const list = [
      box([200, 0, 150], [204, 3, 150.3], 'wall', { yaw: 3.1416 }),
      box([150, 0, -90], [151, 3, -86], 'wall', { yaw: 1.9635 }),
      box([-10, -0.5, -10], [10, 0, 10], 'floor'),
      box([3.85, 0, -2], [4.15, 2, 2], 'wall', { yaw: 1.570796 }),
      box([-4.15, 0, -2], [-3.85, 2, 2], 'wall', { yaw: 4.7124 }),
      box([-1, 0, 5], [2, 2, 5.4], 'wall', { yaw: 0.3927 }),
      box([-8, 0, -8], [-7, 1, -7], 'solid'),
      box([-6, 0.5, -9], [-4, 0.8, -3], 'floor', { yaw: 3.14159, pitch: 0.1 }),
      box([-6, 0.5, -5], [-4, 0.8, 1], 'floor', { yaw: 3.141594, pitch: 0.1 }),
    ];
    const cache = updateVisibleFaces(null, list);
    for (const [k, by] of [[6, [11, 0, 7.5]], [6, [3.5, 0, 7.5]], [6, [8, 0, 12.8]], [6, [2, 0, 0]], [3, [0.002, 0, 0]], [4, [0, 0, 0.3]], [5, [0.4, 0, 0]], [7, [0, 0, 0.5]]] as const) {
      const b = list.map((x, i) => (i === k ? moved(x, [...by]) : x));
      const after = updateVisibleFaces(cache, b);
      expect(after.full).toBe(false);
      const exact = (faces: readonly RenderFace[]) => faces.map((f) => JSON.stringify(f)).sort();
      expect(exact(after.faces), `box ${k} moved by ${by.join(', ')}`).toEqual(exact(visibleFaces(b)));
    }
  });

  it('cuts a face by the boxes in their own order, so the first box of a turn, far away, can go (CUT-ORDER)', () => {
    // Two slabs at their own turns lie in the floor and in each other; a crate 100 m off has the second one's turn.
    const crate = box([100, 0, 0], [102, 1, 2], 'solid', { yaw: 0.5 });
    const b = [box([-5, -1, -5], [5, 0, 5], 'floor'), box([-3, -0.5, -1], [2, 0, 1], 'floor', { yaw: 0.3 }), box([-1, -0.5, -3], [1, 0, 2], 'floor', { yaw: 0.5 })];
    const after = updateVisibleFaces(updateVisibleFaces(null, [crate, ...b]), b);
    expect(after.full).toBe(false);
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  it("cuts a wall's side where a tilted block covers it, whatever else stands first in that plane (CUT-ORDER)", () => {
    // Boxes whose far sides lie in a plane 10 m from the middle, `along` metres along it.
    const at = (yaw: number, along: number, up: number, half: [number, number, number], extra: Partial<WorldBox> = {}) => {
      const c = [Math.sin(yaw) * (10 - half[2]) + Math.cos(yaw) * along, up, Math.cos(yaw) * (10 - half[2]) - Math.sin(yaw) * along];
      return box([c[0]! - half[0], c[1]! - half[1], c[2]! - half[2]], [c[0]! + half[0], c[1]! + half[1], c[2]! + half[2]], 'floor', { yaw, ...extra });
    };
    const side = (boxes: WorldBox[], wall: WorldBox) => {
      let area = 0;
      for (const f of visibleFaces(boxes)) {
        if (boxes[f.box] !== wall || f.normal[0] * Math.sin(0.7) + f.normal[2] * Math.cos(0.7) < 0.999) continue;
        const [p, ...rest] = f.corners;
        for (let i = 0; i + 1 < rest.length; i++) {
          const [a, b] = [rest[i]!, rest[i + 1]!].map((q) => q.map((v, k) => v - p![k]!));
          area += Math.hypot(a![1]! * b![2]! - a![2]! * b![1]!, a![2]! * b![0]! - a![0]! * b![2]!, a![0]! * b![1]! - a![1]! * b![0]!) / 2;
        }
      }
      return area;
    };
    const wall = at(0.7, 80, 0, [3, 1, 1]);
    const ramp = at(0.7, 81, 0, [3, 1, 1], { roll: 0.3 });
    // Above them, touching neither: turned three millionths more.
    const shelf = at(0.700003, 80, 9, [1, 1, 1]);
    expect(side([wall], wall)).toBeCloseTo(12, 3);
    const cut = side([wall, ramp], wall);
    expect(cut).toBeLessThan(5);
    expect(side([wall, ramp, shelf], wall)).toBeCloseTo(cut, 3);
    expect(side([shelf, wall, ramp], wall)).toBeCloseTo(cut, 3);
  });

  it('leaves the faces before as they were unless told to take them over', () => {
    const floor = box([0, 0, 0], [40, 0.5, 4], 'floor');
    const walls = Array.from({ length: 40 }, (_, i) => box([i, 0.5, 0], [i + 0.3, 3, 4], 'wall', { sourceId: `w${i}` }));
    const a = [floor, ...walls];
    const before = updateVisibleFaces(null, a);
    const was = text(before.faces);
    // A box early in the list taken away: every later box's index moves.
    const b = [floor, ...walls.slice(1)];
    const copied = updateVisibleFaces(before, b);
    expect(text(before.faces)).toEqual(was);
    expect(text(copied.faces)).toEqual(text(visibleFaces(b)));
    const taken = updateVisibleFaces(before, b, true);
    expect(text(taken.faces)).toEqual(text(visibleFaces(b)));
    expect(taken.faces.filter((f) => before.faces.includes(f)).length).toBeGreaterThan(100);
  });

  it('falls back to a full pass when much changed', () => {
    const a = Array.from({ length: 30 }, (_, i) => box([i * 2, 0, 0], [i * 2 + 1, 1, 1]));
    const b = a.map((x, i) => (i % 2 ? moved(x, [0, 0, 5]) : x));
    const after = updateVisibleFaces(updateVisibleFaces(null, a), b);
    expect(after.full).toBe(true);
    expect(after.why).toBe('many');
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  it('stays partial when a third of the boxes are new or gone in places far apart (a structure\'s linked copies), and matches a full pass', () => {
    // Ten copies of a 6-box house far apart above a big floor of 340 other boxes; every copy's boxes change (30 % of the
    // drawn boxes new or gone, 15 % to clip again).
    const ground = Array.from({ length: 340 }, (_, i) => box([(i % 20) * 10, -1, Math.floor(i / 20) * 10], [(i % 20) * 10 + 10, 0, Math.floor(i / 20) * 10 + 10], 'floor', { sourceId: `g${i}` }));
    const house = (c: number, h: number) => Array.from({ length: 6 }, (_, k) => box([c * 15 + k, 5, 50], [c * 15 + k + 1, 5 + h, 51], 'floor', { sourceId: `sp_${c}` }));
    const a = [...ground, ...Array.from({ length: 10 }, (_, c) => house(c, 1)).flat()];
    const b = [...ground, ...Array.from({ length: 10 }, (_, c) => house(c, 2)).flat()];
    const after = updateVisibleFaces(updateVisibleFaces(null, a), b);
    expect(after.full).toBe(false);
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  it('stays partial with over a quarter of the drawn boxes to clip again (copies with their trim and the walls it touches), and matches a full pass', () => {
    // Ten copies far apart above 340 floor boxes: each copy's 7 boxes (6 and a trim course) change, and each has 6
    // unchanged walls touching them: 130 of 470 drawn boxes (28 %) clipped again, where a full pass costs about 3 times as much.
    const ground = Array.from({ length: 340 }, (_, i) => box([(i % 20) * 10, -1, Math.floor(i / 20) * 10], [(i % 20) * 10 + 10, 0, Math.floor(i / 20) * 10 + 10], 'floor', { sourceId: `g${i}` }));
    const walls = Array.from({ length: 10 }, (_, c) => Array.from({ length: 6 }, (_, k) => box([c * 15 + k, 5, 51], [c * 15 + k + 1, 9, 51.2], 'wall', { sourceId: `w_${c}` }))).flat();
    const house = (c: number, h: number) => [
      ...Array.from({ length: 6 }, (_, k) => box([c * 15 + k, 5, 50], [c * 15 + k + 1, 5 + h, 51], 'floor', { sourceId: `sp_${c}` })),
      box([c * 15, 5 + h, 51.2], [c * 15 + 6, 5 + h + 0.2, 51.4], 'trim', { sourceId: `sp_${c}` }),
    ];
    const a = [...ground, ...walls, ...Array.from({ length: 10 }, (_, c) => house(c, 1)).flat()];
    const b = [...ground, ...walls, ...Array.from({ length: 10 }, (_, c) => house(c, 2)).flat()];
    const after = updateVisibleFaces(updateVisibleFaces(null, a), b);
    expect(after.full).toBe(false);
    expect(after.redone).toBeGreaterThan(0.25 * b.length);
    expect(text(after.faces)).toEqual(text(visibleFaces(b)));
  });

  // MapMaker's level view cuts the levels above the one being edited away: what an edit touches there waits until it is
  // shown.
  describe('boxes whose faces are not wanted', () => {
    const levelOf = (b: WorldBox) => Math.floor((b.min[1] + 0.6) / 4);
    /** Rooms of a floor and four walls, `storeys` high, `n` in a row, and a crate in each. */
    const block = (n: number, storeys: number): WorldBox[] =>
      Array.from({ length: n }, (_, i) =>
        Array.from({ length: storeys }, (_, z) => {
          const [x, y] = [i * 4, z * 4];
          const s = { sourceId: `r${i},${z}` };
          return [
            box([x, y - 0.5, 0], [x + 4, y, 4], 'floor', s),
            box([x, y, 0], [x + 0.2, y + 3.5, 4], 'wall', s),
            box([x + 3.8, y, 0], [x + 4, y + 3.5, 4], 'wall', s),
            box([x, y, 0], [x + 4, y + 3.5, 0.2], 'wall', s),
            box([x, y, 3.8], [x + 4, y + 3.5, 4], 'wall', s),
            box([x + 1, y, 1], [x + 2, y + 1, 2], 'solid', s),
          ];
        }).flat(),
      ).flat();
    const upTo = (list: readonly WorldBox[], level: number) => (i: number) => levelOf(list[i]!) <= level;

    const waiting = (c: FaceCache) => (c.left ? [...c.left.keys()].filter((i) => c.left![i]) : []);
    /** Everything but the boxes left waiting is as a full pass gives it, and so is every box shown. */
    const holds = (c: FaceCache, list: readonly WorldBox[], level: number) => {
      const left = new Set(waiting(c));
      expect(text(c.faces)).toEqual(text(visibleFaces(list).filter((f) => !left.has(f.box))));
      expect([...left].filter(upTo(list, level))).toEqual([]);
    };

    it('wait when an edit touches them, still hiding and cutting the others, until they are wanted', () => {
      const a = block(12, 3);
      let c = updateVisibleFaces(null, a, true, upTo(a, 0));
      // (A whole pass is of every level: a level up is drawn from it at once.)
      expect(waiting(c)).toEqual([]);
      // An edit to a level cut away clips what it touches on the levels shown: nothing here.
      const crate = a.findIndex((b) => b.kind === 'solid' && levelOf(b) === 2);
      const b = a.map((x, i) => (i === crate ? moved(x, [0.5, 0, 0]) : x));
      c = updateVisibleFaces(c, b, true, upTo(b, 0));
      expect(c.full).toBe(false);
      expect(c.redone).toBe(0);
      expect(waiting(c)).toEqual([crate - 5, crate]);
      holds(c, b, 0);
      // An edit on the level shown, that touches the floor over it too.
      const wall = b.findIndex((x) => x.kind === 'wall' && levelOf(x) === 0);
      const d = b.map((x, i) => (i === wall ? moved(x, [0, 0, 0.25]) : x));
      c = updateVisibleFaces(c, d, true, upTo(d, 0));
      expect(c.full).toBe(false);
      expect(waiting(c).map((i) => levelOf(d[i]!)).sort()).toEqual([1, 2, 2]);
      holds(c, d, 0);
      // Up a level with nothing edited (the same list): that level's box alone is clipped.
      c = updateVisibleFaces(c, d, true, upTo(d, 1));
      expect(c.redone).toBe(1);
      expect(waiting(c)).toHaveLength(2);
      holds(c, d, 1);
      // Down again: nothing to do; every level: the rest.
      expect(updateVisibleFaces(c, d, true, upTo(d, 0))).toBe(c);
      c = updateVisibleFaces(c, d, true);
      expect(waiting(c)).toEqual([]);
      expect(text(c.faces)).toEqual(text(visibleFaces(d)));
    });

    it('a match started from them has every face (facesFromHanded)', () => {
      const a = block(6, 3);
      const crate = a.findIndex((b) => b.kind === 'solid' && levelOf(b) === 1);
      const b = a.map((x, i) => (i === crate ? moved(x, [0.5, 0, 0]) : x));
      const c = updateVisibleFaces(updateVisibleFaces(null, a, true, upTo(a, 0)), b, true, upTo(b, 0));
      expect(waiting(c)).toContain(crate);
      handFaces(c);
      const all = facesFromHanded(b);
      handFaces(null);
      expect(text(all)).toEqual(text(visibleFaces(b)));
    });

    it('come out as a full pass gives them through a run of edits and levels on st_johns', () => {
      let boxes = drawnBoxes('st_johns');
      const rand = rng(77);
      let c: FaceCache | null = null;
      const levels = [0, 0, -1, 1, 1, 9, 0, 2];
      levels.forEach((level, n) => {
        const next = [...boxes];
        for (let k = 0; k < (n % 3) * 20; k++) {
          const i = Math.floor(rand() * next.length);
          if (k % 2) next[i] = moved(next[i]!, [Math.round(rand() * 8 - 4) / 4, 0, Math.round(rand() * 8 - 4) / 4]);
          else next.splice(i, 1);
        }
        c = updateVisibleFaces(c, next, true, upTo(next, level));
        boxes = next;
        expect(text(c.faces.filter((f) => upTo(boxes, level)(f.box))), `step ${n}`).toEqual(text(visibleFaces(boxes, upTo(boxes, level))));
      });
    }, 120_000);
  });

  // The maps MapMaker was slow on (free blocks by the thousand, many turned), and one built from tiles with trim.
  // Each edit is its own test (they run in order, each on the last one's faces): a full pass over test_coverage takes
  // seconds, and the eight edits and their full passes were one test under one budget, outgrown on a busy machine
  // (123 s against 120 at a load of 16).
  for (const id of ['st_johns', 'iron_maw', 'test_coverage']) {
    describe(`matches a full pass after each of a run of edits on ${id}`, () => {
      let boxes: WorldBox[] = [];
      let cache: FaceCache;
      const rand = rng(id.length * 7919);
      const pick = () => Math.floor(rand() * boxes.length);
      const step = () => Math.round((rand() * 4 - 2) * 4) / 4;
      it('a full pass to start from', () => {
        boxes = drawnBoxes(id);
        cache = updateVisibleFaces(null, boxes);
        expect(cache.full).toBe(true);
      }, 120_000);
      for (let n = 0; n < 8; n++) it(`edit ${n}`, () => {
        expect(boxes.length, 'the full pass to start from ran').toBeGreaterThan(0);
        const next = [...boxes];
        const kind = n % 4;
        if (kind === 0 || kind === 1) {
          // A move: by quarter metres (flush with its neighbours again, often), sometimes up or down.
          const i = pick();
          next[i] = moved(next[i]!, [step(), n % 3 ? 0 : step(), step()]);
        } else if (kind === 2) next.splice(pick(), 1);
        else {
          // A copy set down beside its original, later in the list (as a paste is), and a resize.
          const i = pick();
          next.push(moved({ ...next[i]!, sourceId: `copy${n}` }, [0.5, 0, 0.5]));
          const j = pick();
          next[j] = { ...next[j]!, max: [next[j]!.max[0] + 0.5, next[j]!.max[1], next[j]!.max[2]] };
        }
        // (As the editor runs it: the faces before taken over, a kept face's box index moved in place.)
        cache = updateVisibleFaces(cache, next, true);
        boxes = next;
        expect(cache.full, `edit ${n}`).toBe(false);
        expect(text(cache.faces), `edit ${n}`).toEqual(text(visibleFaces(boxes)));
      }, 120_000);
    });
  }
});
