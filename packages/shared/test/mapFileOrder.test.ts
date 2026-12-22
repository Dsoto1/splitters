// A map file keeps its sections where they are. An edit that sets one (a walk moved, a set piece placed) leaves it last in
// the document (editor/commands.ts); written in that order, the whole section changed places in the file, and one point of
// a walk read as thousands of lines changed. The next save without such an edit put it back, and showed as many again.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MapActions, loadMap, serializeMap, type MapDocument, type MapStep } from '../src/index.ts';

const open = (id: string): MapDocument => {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')), undefined, { forEditing: true });
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  return r.map;
};
const edited = (doc: MapDocument, ...steps: MapStep[]): MapDocument => {
  const a = new MapActions(doc);
  for (const s of steps) a.step(s);
  return a.doc;
};
/** The lines of `a` and `b` from the first that differs to the last, and how many `a` has of them. */
const changed = (a: string, b: string): number => {
  const [p, q] = [a.split('\n'), b.split('\n')];
  let from = 0;
  while (from < p.length && p[from] === q[from]) from++;
  let end = 0;
  while (end < p.length - from && end < q.length - from && p.at(-1 - end) === q.at(-1 - end)) end++;
  return p.length - from - end;
};

describe('a map file keeps its sections where they are', () => {
  it('one point of a walk moved: the lines of that point change, no others', () => {
    const doc = open('test_coverage');
    const walk = doc.paths!.find((p) => p.points.length > 2)!;
    const [x, z] = [walk.points[1]![0]!, walk.points[1]!.at(-1)!];
    const after = edited(doc, { op: 'pathmove', id: walk.id, point: 1, to: [x + 0.5, z] } as MapStep);
    expect(after.paths).not.toEqual(doc.paths);
    expect(Object.keys(after).at(-1)).toBe('paths');
    expect(changed(serializeMap(doc), serializeMap(after))).toBeLessThanOrEqual(5);
  });

  it('whichever section an edit set last, the file is the same', () => {
    const doc = open('test_coverage');
    const text = serializeMap(doc);
    for (const k of Object.keys(doc) as (keyof MapDocument)[]) {
      const { [k]: section, ...rest } = doc;
      expect(serializeMap({ ...rest, [k]: section } as MapDocument) === text, k).toBe(true);
    }
  });

  it('a section this version doesn’t know is written too, after the others', () => {
    const doc = { later: { a: 1 }, ...open('test_coverage') } as MapDocument;
    const back = JSON.parse(serializeMap(doc)) as Record<string, unknown>;
    expect(Object.keys(back).at(-1)).toBe('later');
    expect(back).toEqual(JSON.parse(JSON.stringify(doc)));
  });
});
