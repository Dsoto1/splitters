// MapMaker's Paths tool under the pointer: which point a click takes hold of, and where Shift-click puts a new one.
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { applyCommand, newMapDocument, type MapDocument, type MapPath } from '@tiletrigger/shared';
import { PathTool } from '../src/editor/pathTool.ts';

const path = (id: string, points: [number, number, number][]): MapPath => ({ id, points, closed: false, uses: ['road'], width: 3, style: 'dirt', lay: false }) as MapPath;

/** The tool on a map with two walks, the first one edited; `click` presses and lets go at (x, z), the pointer off every ball. */
function maker() {
  let doc: MapDocument = { ...newMapDocument('Paths'), paths: [path('a', [[0, 0, 0], [20, 0, 0], [40, 0, 0]]), path('b', [[0, 0, 10], [30, 0, 2]])] };
  const labels: string[] = [];
  const tool = new PathTool({
    doc: () => doc,
    run: (label, cmd) => {
      doc = applyCommand(doc, cmd);
      labels.push(label);
      return true;
    },
    toast: () => {},
    scene: new Scene(new NullEngine()),
    ground: () => null,
    screen: () => null,
    pointer: () => null,
  });
  tool.setActive(true);
  tool.edit('a');
  const click = (x: number, z: number, shift = false) => {
    tool.pointerDown({ x, y: 0, z }, shift);
    tool.pointerUp();
  };
  const spots = (id: string) => doc.paths!.find((p) => p.id === id)!.points.map((q) => [q[0], q[2]]);
  return { tool, click, spots, labels };
}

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
