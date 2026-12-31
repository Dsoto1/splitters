import { describe, expect, it } from 'vitest';
import { builtInSetPieces, expandSetPieces, type MapDocument, type MapEntity } from '../src/index.ts';
import { makeMap } from './helpers.ts';

/**
 * The halls' room doors (the lead, 30 December 2026, after the owner's word on old leaves at usable openings): leaves that stood open and never moved
 * have working twins, by hand and open at the start. A piece that says nothing keeps the still leaves, so older maps are as they were.
 */
const library = builtInSetPieces();
type Door = Extract<MapEntity, { kind: 'door' }>;
const PIECES: [piece: string, working: Record<string, string>, base?: Record<string, string>][] = [
  ['setpiece.classroom_bay', { leaves: 'working' }],
  ['setpiece.classroom_entry_bay', { leaves: 'working' }],
  ['setpiece.stair_end_bay_3', { leaves: 'working' }],
  ['setpiece.stair_end_bay_3', { leaves: 'working' }, { lobbySide: 'door', topDoor: 'end' }],
  ['setpiece.admin_entry_bay', { leaves: 'working' }],
  ['setpiece.barracks_centre', { leaves: 'working' }],
  ['setpiece.barracks_centre', { leaves: 'working' }, { offices: 'duty' }],
  ['setpiece.admin_bay', { offices: 'open_working' }],
  ['setpiece.admin_bay', { offices: 'open_working' }, { fit: 'plain' }],
];
const placed = (piece: string, options: Record<string, string>): MapEntity[] => {
  const map: MapDocument = { ...makeMap([], [[60, 0, 60]]), setPieces: [{ id: 'p', piece, x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', ...(Object.keys(options).length ? { overrides: { options } } : {}) }] };
  return expandSetPieces(map, library).map.entities;
};
const leaves = (e: MapEntity[]) => e.filter((x) => x.kind === 'prop' && x.model === 'kit.door.oak_open');
const doors = (e: MapEntity[]) => e.filter((x): x is Door => x.kind === 'door' && x.name === 'Room door');

describe('room doors that work', () => {
  for (const [piece, working, base = {}] of PIECES) {
    it(`${piece}: a working door for every still leaf, only when asked for`, () => {
      const before = placed(piece, base);
      const after = placed(piece, { ...base, ...working });
      expect(leaves(before).length).toBeGreaterThan(0);
      expect(doors(before)).toEqual([]);
      expect(leaves(after)).toEqual([]);
      expect(doors(after)).toHaveLength(leaves(before).length);
      for (const d of doors(after)) {
        expect([d.style, d.auto, d.startOpen, d.locked ?? false]).toEqual(['dorm', false, true, false]);
        // In the wall the old leaf's frame stood in, and turned the same way: it opens to the same side.
        const old = leaves(before).find((l) => Math.hypot(l.position[0] - d.position[0], l.position[2] - d.position[2]) < 0.95 && Math.abs(l.position[1] - d.position[1]) < 0.01) as { yaw?: number } | undefined;
        expect(old, JSON.stringify(d.position)).toBeDefined();
        expect(Math.cos((old!.yaw ?? 0) - d.yaw)).toBeCloseTo(1, 3);
      }
      const rest = (e: MapEntity[]) => e.filter((x) => !leaves([x]).length && !doors([x]).length).map((x) => JSON.stringify({ ...x, id: '' })).sort();
      expect(rest(after)).toEqual(rest(before));
    });
  }

  it('Admin Bay, the north office furnished behind a door that is shut at the start', () => {
    for (const fit of ['fronts', 'plain']) {
      const open = placed('setpiece.admin_bay', { fit, north: 'registrar', offices: 'open_working' });
      const shut = placed('setpiece.admin_bay', { fit, north: 'registrar', offices: 'north_shut' });
      const [a, b] = [doors(open), doors(shut)];
      expect(b.map((d) => [d.position, d.yaw, d.style, d.auto])).toEqual(a.map((d) => [d.position, d.yaw, d.style, d.auto]));
      expect(b.map((d) => d.startOpen ?? false)).toEqual([true, false]);
      const rest = (e: MapEntity[]) => e.filter((x) => !doors([x]).length).map((x) => JSON.stringify({ ...x, id: '' })).sort();
      expect(rest(shut)).toEqual(rest(open));
    }
  });
});
