import { describe, expect, it } from 'vitest';
import { applyCommand, getProp, newMapDocument, newTerrain, settlePropsCommand, settledPropY, type MapDocument, type PropEntity } from '../src/index.ts';
import { block } from './kit20.ts';

/**
 * "Settle on ground" with things picked (SETTLE-NEAR-FLOOR, 2026-12-26): each comes down onto what is under it. A chair
 * 12 cm over an upper floor stayed in the air ("Already on the ground"): it was neither near the ground nor reported
 * floating, which goes by the ground too.
 */

const prop = (id: string, position: [number, number, number], model = 'prop.crate'): PropEntity => ({ id, kind: 'prop', model, position, yaw: 0, scale: 1, solid: true, tint: null });
const crate = (id: string, position: [number, number, number]) => prop(id, position, 'kit.crate.wood');
const [WIDE, HIGH] = getProp('kit.crate.wood')!.size;

/** Open ground 15 cm under 0, and a deck over it, `top` its top (x and z from -4 to 4). */
function deck(top: number, ...entities: MapDocument['entities']): MapDocument {
  const doc = newMapDocument('Deck', new Date(0));
  const terrain = newTerrain(96, 2);
  terrain.baseY = -0.15;
  return { ...doc, classicStructure: { ...doc.classicStructure, tiles: [] }, terrain, entities: [block('deck', [0, top - 0.3, 0], { size: [8, 0.3, 8] }), ...entities] };
}
const heights = (d: MapDocument) => Object.fromEntries(d.entities.filter((e) => e.kind === 'prop').map((e) => [e.id, Math.round(e.position[1] * 1000) / 1000]));
/** The heights after "Settle on ground" with these picked, or (none given) after "Settle all props on ground". */
const settled = (d: MapDocument, ...ids: string[]) => heights(applyCommand(d, settlePropsCommand(d, ids.length ? ids : undefined)));
const mm = (n: number) => Math.round(n * 1000) / 1000;

describe('Settle on ground, by hand', () => {
  it('a little over a floor or a lot, near the ground or storeys up: down onto the floor', () => {
    for (const top of [0, 0.4, 2, 4, 12]) {
      for (const over of [0.06, 0.12, 0.19, 0.3, 0.7, 2.6]) {
        const d = deck(top, prop('chair', [0, top + over, 0]), crate('box', [2, top + over, 0]), prop('there', [-2, top, 0]));
        expect(settled(d, 'chair'), `${over} over ${top}`).toEqual({ chair: top, box: mm(top + over), there: top });
        expect(settled(d, 'chair', 'box', 'there'), `${over} over ${top}`).toEqual({ chair: top, box: top, there: top });
      }
    }
  });

  it('a hair over its floor it stands on it (a chair on a rug)', () => {
    const d = deck(4, prop('chair', [0, 4.03, 0]), crate('box', [2, 4.04, 0]));
    expect(settlePropsCommand(d, ['chair', 'box'])).toMatchObject({ after: [] });
  });

  it('one alone comes down from any height, several only from up to 3 m', () => {
    const d = deck(4, prop('lamp', [0, 9, 0]), prop('kite', [20, 9, 0]), prop('chair', [2, 5, 0]));
    expect(settled(d, 'lamp')).toEqual({ lamp: 4, kite: 9, chair: 5 });
    expect(settled(d, 'kite')).toEqual({ lamp: 9, kite: settledPropY(d.terrain!, d.entities[2] as PropEntity), chair: 5 });
    expect(settled(d, 'lamp', 'kite', 'chair')).toEqual({ lamp: 9, kite: 9, chair: 4 });
    // (Other things picked with it, the deck here, don't make it several.)
    expect(settled(d, 'lamp', 'deck')).toEqual({ lamp: 4, kite: 9, chair: 5 });
  });

  it('what stands on a thing comes down with it if it is picked too, whichever was placed first', () => {
    for (const over of [0.15, 0.7, 2.6]) {
      const at = 4 + over;
      const d = deck(4, prop('lamp', [0, at + 2 * HIGH, 0]), crate('table', [0, at, 0]), crate('box', [0, at + HIGH, 0]));
      expect(settled(d, 'lamp', 'table', 'box'), `${over}`).toEqual({ lamp: mm(4 + 2 * HIGH), table: 4, box: mm(4 + HIGH) });
      // The table alone is taken from under them.
      expect(settled(d, 'table'), `${over}`).toEqual({ lamp: mm(at + 2 * HIGH), table: 4, box: mm(at + HIGH) });
      expect(settled(d, 'lamp', 'box'), `${over}`).toEqual(heights(d));
    }
  });

  it('what lies across two things comes down with both of them, and stays while one of them does', () => {
    for (const over of [0.15, 0.7]) {
      const at = 4 + over;
      const d = deck(4, crate('left', [-0.7 * WIDE, at, 0]), crate('right', [0.7 * WIDE, at, 0]), crate('over', [0, at + HIGH, 0]));
      expect(settled(d, 'left', 'right', 'over'), `${over}`).toEqual({ left: 4, right: 4, over: mm(4 + HIGH) });
      expect(settled(d, 'left', 'over'), `${over}`).toEqual({ left: 4, right: mm(at), over: mm(at + HIGH) });
    }
    // Across two kerbs 10 cm high it doesn't come down between them.
    const kerb = (id: string, x: number) => block(id, [x, 4, 0], { size: [0.1, 0.1, 2] });
    const d = deck(4, kerb('west', -0.4 * WIDE), kerb('east', 0.4 * WIDE), crate('box', [0, 4.1, 0]));
    expect(settlePropsCommand(d, ['box'])).toMatchObject({ after: [] });
  });

  it('a thing set over another that comes down too lands on it where that lands', () => {
    const d = deck(4, prop('lamp', [0, 5.9, 0]), crate('table', [0, 4.5, 0]));
    expect(settled(d, 'lamp', 'table')).toEqual({ lamp: mm(4 + HIGH), table: 4 });
  });

  it('Settle all goes on leaving alone what is a little over a floor', () => {
    const d = deck(4, prop('chair', [0, 4.12, 0]), prop('lamp', [2, 6, 0]));
    expect(settlePropsCommand(d)).toMatchObject({ after: [] });
  });
});
