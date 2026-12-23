// What MapMaker says when it refuses an edit (EditorApp.run and the Paths tool; shared editor/commands.ts refusalWords): a right
// sentence, whatever the edit's label. "Can't" stands before a label that says what is done ("Can't move: …"); a label that is the
// name of a thing keeps it ("Building plinth: nothing changed. …"). Until 2026-12-23 all of them had it: "Can't building plinth: …".
import { describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { newMapDocument, type MapPath } from '@tiletrigger/shared';
import { PathTool } from '../src/editor/pathTool.ts';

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
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');

/** What the toast says when an edit of this label is refused for this reason. */
const refused = (label: string, reason: string): string => {
  let said = '';
  EditorApp.prototype.run.call({ toast: (t: string) => (said = t) } as never, label, { error: reason });
  return said;
};

describe('an edit refused', () => {
  it.each([
    ['Move', 'no move', "Can't move: no move"],
    ['Place Temple Terrace', 'it overlaps a Room', "Can't place Temple Terrace: it overlaps a Room"],
    ['Edit DO', 'why', "Can't edit DO: why"],
    ['Erase: Stair', 'No stair here', "Can't erase: No stair here"],
    ['Set scale', 'why', "Can't set scale: why"],
    ['Building plinth', 'this building is mirrored', 'Building plinth: nothing changed. This building is mirrored'],
    ['Stair type', 'No stair here', 'Stair type: nothing changed. No stair here'],
    ['Set piece material', 'why', 'Set piece material: nothing changed. Why'],
    ['Wall: Window (clear glass)', 'No building’s wall here', 'Wall: nothing changed. No building’s wall here'],
    ['No wall', 'No wall here', 'No wall: nothing changed. No wall here'],
    // (First words nobody has listed: the name of a thing, and something done. Both read right.)
    ['Fence height', 'why', 'Fence height: nothing changed. Why'],
    ['Straighten wall', 'why', 'Straighten wall: nothing changed. Why'],
  ])('%s, because "%s"', (label, reason, sentence) => {
    expect(refused(label, reason)).toBe(sentence);
  });

  it('in the Paths tool too', () => {
    const paths = [{ id: 'a', points: [[0, 0, 0], [20, 0, 0]], closed: false, uses: ['road'], width: 3, style: 'dirt', lay: false } as unknown as MapPath];
    const said: string[] = [];
    const tool = new PathTool({ doc: () => ({ ...newMapDocument('Paths'), paths }), run: () => true, toast: (t) => said.push(t), scene: new Scene(new NullEngine()), ground: () => null, screen: () => null, pointer: () => null });
    (tool as unknown as { commit(label: string, after: MapPath[]): boolean }).commit('Path width', [{ ...paths[0]!, width: -1 }]);
    (tool as unknown as { commit(label: string, after: MapPath[]): boolean }).commit('Move path point', [{ ...paths[0]!, width: -1 }]);
    expect(said.map((t) => t.split(/[.:] /, 1)[0])).toEqual(['Path width', "Can't move path point"]);
  });
});
