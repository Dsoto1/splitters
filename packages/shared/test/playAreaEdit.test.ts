import { describe, expect, it } from 'vitest';
import { AreaDraft, PLAY_RING_POINTS, nearestRingSide, snapEdges, snapPoint, withRingPoint, withRingPointAdded, withoutRingPoint, type PlayRing, type WorldBox } from '../src/index.ts';

const square: PlayRing = [[0, 0], [10, 0], [10, 10], [0, 10]];
const box = (min: number[], max: number[], more: Partial<WorldBox> = {}) => ({ min, max, kind: 'wall', sourceId: 'w', ...more }) as WorldBox;

describe("an outline's points", () => {
  it('move, go in after the side pressed, and come out, never under three', () => {
    expect(withRingPoint(square, 2, [12, 12])).toEqual([[0, 0], [10, 0], [12, 12], [0, 10]]);
    const side = nearestRingSide(square, 9.6, 4);
    expect(side).toMatchObject({ index: 1, at: [10, 4] });
    expect(withRingPointAdded(square, side.index, [11, 4])).toEqual([[0, 0], [10, 0], [11, 4], [10, 10], [0, 10]]);
    // The last side goes back to the first point: its new one comes last.
    expect(withRingPointAdded(square, nearestRingSide(square, 0.2, 5).index, [-1, 5]).at(-1)).toEqual([-1, 5]);
    const three = withoutRingPoint(square, 0)!;
    expect(three).toEqual([[10, 0], [10, 10], [0, 10]]);
    expect(withoutRingPoint(three, 0)).toBeNull();
  });
  it('no more than there may be', () => {
    const full: PlayRing = Array.from({ length: PLAY_RING_POINTS.max }, (_, i): [number, number] => [i, i * i]);
    expect(withRingPointAdded(full, 0, [1, 2])).toBe(full);
  });
});

describe('snapping', () => {
  const edges = snapEdges([box([0, 0, 0], [4, 3, 0.2]), box([10, 0, 10], [14, 0.3, 14]), box([-9, 0, -9], [9, 60, 9], { kind: 'barrier' }), box([19, 0, -1], [21, 2, 1], { yaw: Math.PI / 4 })]);
  it('to a corner first, then an edge, else the half metre; a low step and the unseen walls are no edges', () => {
    expect(snapPoint(edges, 4.3, -0.3)).toEqual({ at: [4, 0], to: 'corner' });
    expect(snapPoint(edges, 2.13, 0.6)).toEqual({ at: [2.13, 0.2], to: 'edge' });
    expect(snapPoint(edges, 10.1, 9.8)).toEqual({ at: [10, 10], to: 'grid' });
    expect(snapPoint(edges, 9.1, 4.2)).toEqual({ at: [9, 4], to: 'grid' });
  });
  it('to what stands turned', () => {
    const { at, to } = snapPoint(edges, 20, 1.6);
    expect(to).toBe('corner');
    expect(at[0]).toBeCloseTo(20, 2);
    expect(at[1]).toBeCloseTo(Math.SQRT2, 2);
  });
});

describe('a drawing keeps its own steps', () => {
  it('back and forward, a new one dropping those ahead', () => {
    const d = new AreaDraft({ outline: square, closed: [{ points: square, from: 0, to: 4 }] });
    d.set(d.withRing(-1, withRingPoint(square, 0, [-5, 0])));
    d.set(d.withRing(0, withRingPoint(square, 0, [1, 1])));
    expect([d.ring(-1)![0], d.ring(0)![0], d.ring(1)]).toEqual([[-5, 0], [1, 1], undefined]);
    expect(d.undo()).toBe(true);
    expect([d.ring(-1)![0], d.ring(0)![0]]).toEqual([[-5, 0], [0, 0]]);
    expect(d.redo()).toBe(true);
    d.undo();
    d.undo();
    expect(d.undo()).toBe(false);
    d.set(d.withRing(-1, withRingPoint(square, 1, [20, 0])));
    expect(d.redo()).toBe(false);
  });
});
