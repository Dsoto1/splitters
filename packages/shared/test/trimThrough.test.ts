/**
 * A side's skirting board and the board under its ceiling run as wide as their bay. Round an outside corner they went on
 * through the next side's wall and ended in its outer face: a small dark tick on the outside of the building. They end at that
 * wall's inner face, and only there: along a wall that goes on, at an open side and over a low wall they are as wide as before.
 */
import { describe, expect, it } from 'vitest';
import { buildMapDecor, type MapDocument, type WorldBox } from '../src/index.ts';
import { makeMap } from './helpers.ts';

type Tile = MapDocument['classicStructure']['tiles'][number];
/** An 8 m room round (8x, 0), its walls half a metre thick; `edges`: other looks for some of its sides. */
const room = (id: string, x: number, edges: Record<string, string> = {}): Tile =>
  ({ id, tile: 'core.room', x, y: 0, z: 0, rotation: 0, edges: { '0,0,0:N': 'wall', '0,0,0:S': 'wall', '0,0,0:E': 'wall', '0,0,0:W': 'wall', ...Object.fromEntries(Object.entries(edges).map(([s, e]) => [`0,0,0:${s}`, e])) } }) as unknown as Tile;

const near = (v: number): number => Math.round(v * 1000) / 1000;
/** The boards of a room that run along `axis`: 'skirting' or 'ceiling', where each begins and ends. */
function boards(doc: MapDocument, id: string, axis: 0 | 2): string[] {
  const long = (b: WorldBox) => (b.max[0] - b.min[0] > b.max[2] - b.min[2] ? 0 : 2);
  return buildMapDecor(doc)
    .filter((b) => b.kind === 'trim' && b.sourceId === id && long(b) === axis && (b.max[1] < 0.2 || b.min[1] > 3.7))
    .map((b) => `${b.max[1] < 0.2 ? 'skirting' : 'ceiling'} ${near(b.min[axis])} to ${near(b.max[axis])}`)
    .sort();
}

describe('the boards along a tile\'s walls', () => {
  it('end at the inner face of the wall round an outside corner, on all four sides', () => {
    const doc = makeMap([room('a', 0)]);
    for (const axis of [0, 2] as const) expect(boards(doc, 'a', axis)).toEqual(['ceiling -3.5 to 3.5', 'ceiling -3.5 to 3.5', 'skirting -3.5 to 3.5', 'skirting -3.5 to 3.5']);
  });

  it('run on where the wall goes on into the next bay, without a gap', () => {
    const doc = makeMap([room('a', 0, { E: 'open' }), room('b', 1, { W: 'open' })]);
    expect(boards(doc, 'a', 0)).toEqual(['ceiling -3.5 to 4', 'ceiling -3.5 to 4', 'skirting -3.5 to 4', 'skirting -3.5 to 4']);
    expect(boards(doc, 'b', 0)).toEqual(['ceiling 4 to 11.5', 'ceiling 4 to 11.5', 'skirting 4 to 11.5', 'skirting 4 to 11.5']);
  });

  it('keep their width at an open side, where the wall itself ends', () => {
    expect(boards(makeMap([room('a', 0, { E: 'open' })]), 'a', 0)).toEqual(['ceiling -3.5 to 4', 'ceiling -3.5 to 4', 'skirting -3.5 to 4', 'skirting -3.5 to 4']);
  });

  it('beside an opening in the next wall end as beside the wall; a low wall stops the skirting alone; a thick one stops both at its own face', () => {
    for (const style of ['door', 'door_arched', 'wide', 'window', 'windows_school', 'arch'])
      expect(boards(makeMap([room('a', 0, { E: style })]), 'a', 0), style).toEqual(['ceiling -3.5 to 3.5', 'ceiling -3.5 to 3.5', 'skirting -3.5 to 3.5', 'skirting -3.5 to 3.5']);
    expect(boards(makeMap([room('a', 0, { E: 'half' })]), 'a', 0)).toEqual(['ceiling -3.5 to 4', 'ceiling -3.5 to 4', 'skirting -3.5 to 3.5', 'skirting -3.5 to 3.5']);
    expect(boards(makeMap([room('a', 0, { E: 'embrasure' })]), 'a', 0)).toEqual(['ceiling -3.5 to 3', 'ceiling -3.5 to 3', 'skirting -3.5 to 3', 'skirting -3.5 to 3']);
  });
});
