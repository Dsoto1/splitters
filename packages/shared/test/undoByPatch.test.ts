import { describe, expect, it } from 'vitest';
import { EditHistory, applyBrush, newTerrain, paintSlopes, type EditCommand, type HistoryChange, type MapDocument, type TerrainData } from '../src/index.ts';
import { makeMap } from './helpers.ts';

/**
 * Undo by patch (docs/MAPMAKER_TERRAIN.md, T1b): the history keeps the rectangle a terrain change touched, not the
 * whole grid on both sides of every step. Undo and redo must still give the exact documents, and `onChange` the whole
 * `setTerrain` commands it always gave.
 */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stroke(t: TerrainData, rnd: () => number): TerrainData {
  const half = ((t.cols - 1) * t.spacing) / 2;
  const at = () => (rnd() * 2 - 1) * half;
  const kind = rnd();
  const x = at();
  const z = at();
  if (kind < 0.5) return applyBrush(t, { brush: 'raise', x, z, radius: 4 + rnd() * 8, strength: 1 });
  if (kind < 0.7) return applyBrush(t, { brush: 'lower', x, z, radius: 4 + rnd() * 8, strength: 1 });
  if (kind < 0.85) return applyBrush(t, { brush: 'foliage', x, z, radius: 6, strength: 1, level: 3 });
  return paintSlopes(t, 20);
}

describe('undo by patch', () => {
  it('undo and redo give the exact documents back through sculpting, painting, plants and other edits', () => {
    const rnd = mulberry(7);
    const h = new EditHistory(makeMap([]));
    const docs: MapDocument[] = [h.doc];
    h.execute('Create terrain', { kind: 'setTerrain', before: null, after: newTerrain(120) });
    docs.push(h.doc);
    for (let i = 0; i < 40; i++) {
      const t = h.doc.terrain!;
      if (i % 7 === 3) h.execute('Name', { kind: 'setMetadata', before: { name: h.doc.metadata.name }, after: { name: `map ${i}` } });
      else if (i % 11 === 5) h.execute('Resize', { kind: 'setTerrain', before: t, after: newTerrain(120 + i * 2) });
      else if (i % 5 === 4) {
        // A stroke with a second edit joined to it, as auto-paint and snapped copies join a sculpt.
        const a = stroke(t, rnd);
        h.execute('Both', { kind: 'batch', commands: [{ kind: 'setTerrain', before: t, after: a }, { kind: 'setTerrain', before: a, after: stroke(a, rnd) }, { kind: 'setTimeOfDay', before: h.doc.timeOfDay ?? null, after: i }] });
      } else h.execute('Stroke', { kind: 'setTerrain', before: t, after: stroke(t, rnd) });
      docs.push(h.doc);
    }
    for (let i = docs.length - 2; i >= 0; i--) {
      h.undo();
      expect(h.doc).toEqual(docs[i]);
      expect(Object.keys(h.doc)).toEqual(Object.keys(docs[i]!));
    }
    expect(h.canUndo).toBe(false);
    expect(h.doc.terrain).toBeNull();
    for (let i = 1; i < docs.length; i++) {
      h.redo();
      expect(h.doc).toEqual(docs[i]);
    }
    // Back and forth in the middle, then a new edit on top.
    for (let i = 0; i < 9; i++) h.undo();
    for (let i = 0; i < 4; i++) h.redo();
    expect(h.doc).toEqual(docs[docs.length - 6]);
  });

  it('a stroke opened and closed (drag painting) is one step and comes back exactly', () => {
    const rnd = mulberry(3);
    const h = new EditHistory({ ...makeMap([]), terrain: newTerrain(80) });
    const start = h.doc;
    h.beginStroke();
    for (let i = 0; i < 6; i++) h.execute('Sculpt', { kind: 'setTerrain', before: h.doc.terrain, after: stroke(h.doc.terrain!, rnd) });
    h.endStroke();
    const end = h.doc;
    expect(h.undoLabels()).toEqual(['Sculpt']);
    h.undo();
    expect(h.doc).toEqual(start);
    h.redo();
    expect(h.doc).toEqual(end);
  });

  it('onChange still gets whole setTerrain commands, the inverse on undo', () => {
    const t0 = newTerrain(60);
    const h = new EditHistory({ ...makeMap([]), terrain: t0 });
    const t1 = applyBrush(t0, { brush: 'raise', x: 0, z: 0, radius: 6, strength: 1 });
    const seen: HistoryChange[] = [];
    h.onChange = (c) => seen.push(c);
    h.execute('Raise', { kind: 'setTerrain', before: t0, after: t1 });
    h.undo();
    h.redo();
    const cmds = seen.map((c) => c.command as Extract<EditCommand, { kind: 'setTerrain' }>);
    expect(cmds.map((c) => c.kind)).toEqual(['setTerrain', 'setTerrain', 'setTerrain']);
    expect(seen[1]!.undo).toBe(true);
    expect(cmds[1]!.before).toEqual(t1);
    expect(cmds[1]!.after).toEqual(t0);
    expect(cmds[2]!.before).toEqual(t0);
    expect(cmds[2]!.after).toEqual(t1);
    expect(seen[2]!.command && seen[2]!.doc.terrain).toEqual(t1);
  });

  it("a command whose own `before` is stale still undoes to the document's terrain", () => {
    const t0 = newTerrain(60);
    const h = new EditHistory({ ...makeMap([]), terrain: t0 });
    const t1 = applyBrush(t0, { brush: 'raise', x: 0, z: 0, radius: 6, strength: 1 });
    const t2 = applyBrush(t1, { brush: 'raise', x: 10, z: 10, radius: 6, strength: 1 });
    h.execute('Raise', { kind: 'setTerrain', before: t0, after: t1 });
    h.execute('Raise', { kind: 'setTerrain', before: t0, after: t2 });
    h.undo();
    expect(h.doc.terrain).toEqual(t1);
  });

  it('keeps the touched rectangle, not the grid: 100 strokes on a 321 by 321 ground', () => {
    const rnd = mulberry(11);
    let t = newTerrain(320, 1);
    expect(t.cols).toBe(321);
    const h = new EditHistory({ ...makeMap([]), terrain: t });
    for (let i = 0; i < 100; i++) {
      const half = 150;
      t = applyBrush(t, { brush: 'raise', x: (rnd() * 2 - 1) * half, z: (rnd() * 2 - 1) * half, radius: 6, strength: 1 });
      h.execute('Raise', { kind: 'setTerrain', before: h.doc.terrain, after: t });
    }
    // Whole grids on both sides of each step would be 100 × 103 041 heights, twice. A 6 m brush touches at most
    // 13 × 13 vertices: before and after, at most 338 numbers a step.
    expect(h.keptTerrainNumbers).toBeLessThanOrEqual(100 * 338);
    expect(h.keptTerrainNumbers).toBeGreaterThan(100 * 50);
    for (let i = 0; i < 100; i++) h.undo();
    expect(h.doc.terrain).toEqual(newTerrain(320, 1));
  });
});
