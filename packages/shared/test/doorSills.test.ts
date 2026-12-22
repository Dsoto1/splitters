// The doorway sill check (feasibility review item 5, map/doorSills.ts): a building's ground-storey door whose outside,
// as played, buries the sill (over 5 cm) or drops away under it (over a step), and its one-click Fit ground.
import { describe, expect, it } from 'vitest';
import { applyCommand, builtInSetPieces, coreCatalog, expandSetPieces, issueFix, newMapDocument, newTerrain, piecesFor, validateMap, type MapDocument, type MapPath } from '../src/index.ts';
import { doorSills, SILL_OVER, SILL_UNDER } from '../src/map/doorSills.ts';

const lib = builtInSetPieces();
/** A Reactor Room (two doors out, on its ground storey) on ground `cm` from its floor, its ground left as it is (or Fit). */
function doc(cm: (x: number, z: number) => number, ground?: 'fit', paths: MapPath[] = []): MapDocument {
  const t = newTerrain(120, 2);
  t.heights = t.heights.map((_, i) => Math.round(cm(t.origin[0] + (i % t.cols) * 2, t.origin[1] + Math.floor(i / t.cols) * 2)));
  return { ...newMapDocument('Sills'), terrain: t, paths, setPieces: [{ id: 'room', piece: 'setpiece.reactor_room', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...(ground ? { ground } : {}) }] };
}
const sills = (d: MapDocument) => doorSills(d, expandSetPieces(d, lib, coreCatalog), piecesFor(d, lib));
const flagged = (d: MapDocument) => validateMap(d, coreCatalog, lib).filter((i) => i.code === 'structure.door_sill');

describe('doorway sills', () => {
  it('the thresholds: a path may stand 5 cm proud, the ground lie a step under', () => {
    expect(SILL_OVER).toBe(0.05);
    expect(SILL_UNDER).toBe(0.3);
  });

  it('a building on ground at its floor, or a little under it (a base showing), is fine; its doors are found', () => {
    const doors = expandSetPieces(doc(() => 0), lib, coreCatalog).map.entities.filter((e) => e.kind === 'door');
    expect(doors.length).toBeGreaterThan(0);
    expect(sills(doc(() => 0))).toEqual([]);
    expect(sills(doc(() => -15))).toEqual([]);
    expect(sills(doc(() => 0, 'fit'))).toEqual([]);
  });

  it('earth over the sill, or a drop under it, is flagged once a door, with the building and how far', () => {
    const buried = sills(doc(() => 40));
    expect(buried.length).toBeGreaterThan(0);
    expect(buried.every((s) => s.placement === 'room' && Math.round((s.top - s.sill) * 100) === 40 && s.path === null)).toBe(true);
    const hung = flagged(doc(() => -80));
    expect(hung.length).toBe(buried.length);
    expect(hung[0]!.message).toMatch(/^room: a door is 80 cm over the ground outside it: Fit ground to it, add steps, or lower it$/);
    expect(flagged(doc(() => 40))[0]!.message).toMatch(/^room: a door is 40 cm under the ground outside it: Fit ground to it, or clear the earth/);
  });

  it('a laid path up a slope to the door of a Fit building meets the sill high (its own height, an average along it): flagged, naming the path', () => {
    // Ground rising 5 cm a metre away from the room's south face, a walk up to a door there.
    const d0 = doc(() => 0, 'fit');
    const door = expandSetPieces(d0, lib, coreCatalog).map.entities.find((e) => e.kind === 'door')!;
    const [x, , z] = door.position;
    const yaw = (door as { yaw: number }).yaw;
    // Outward: the side of the door with nothing built (the test finds it the way the check does).
    const out = [Math.sin(yaw), Math.cos(yaw)];
    const side = sills(doc(() => 40)).find((s) => s.door === door.id)!;
    const sign = Math.sign((side.at[0] - x) * out[0]! + (side.at[1] - z) * out[1]!) || 1;
    const dir = [out[0]! * sign, out[1]! * sign];
    const rise = (px: number, pz: number) => 5 * Math.max(0, (px - x) * dir[0]! + (pz - z) * dir[1]!);
    const walk: MapPath = { id: 'walk', points: [[x + dir[0]! * 30, 1.5, z + dir[1]! * 30], [x + dir[0]! * 0.2, 0, z + dir[1]! * 0.2]], closed: false, uses: ['road'], width: 2, style: 'dirt', lay: true };
    const s = sills(doc(rise, 'fit', [walk])).find((q) => q.door === door.id);
    expect(s?.path).toBe('walk');
    expect(s!.top - s!.sill).toBeGreaterThan(SILL_OVER);
  });

  it('a building standing over another one or a tile has an upper floor’s doors: a storey down to the ground is no sill, a step still is', () => {
    const over = (d: MapDocument, tile?: string): MapDocument => ({ ...d, setPieces: [{ ...d.setPieces![0]!, z: 1 }, ...(tile ? [] : [{ ...d.setPieces![0]!, id: 'under' }])], classicStructure: { ...d.classicStructure, tiles: tile ? [{ id: 't', tile, x: 0, y: 0, z: 0, rotation: 0 }] : [] } });
    // In the air over open ground its doors are named, as before; over a house or a tile they aren't.
    const alone = over(doc(() => 0), 'core.room');
    expect(new Set(flagged({ ...alone, classicStructure: { ...alone.classicStructure, tiles: [] } }).map((i) => i.targetId))).toEqual(new Set(['room']));
    expect(flagged(alone)).toEqual([]);
    expect(flagged(over(doc(() => 0)))).toEqual([]);
    // On a hill with a tunnel's tile in it, the ground 40 cm under its floor.
    expect(flagged(over(doc(() => 360), 'core.room'))[0]!.message).toMatch(/^room: a door is 40 cm over the ground outside it/);
  });

  it('the fix: Fit ground to it, one undo step, and the doorways are clear after', () => {
    const d = doc(() => 40);
    const issue = flagged(d)[0]!;
    const fix = issueFix(d, issue, coreCatalog, lib);
    expect(fix?.label).toBe('Fit ground to it');
    const r = fix!.run();
    expect('command' in r && r.command.kind).toBe('setTerrain');
    if (!('command' in r)) return;
    expect(flagged(applyCommand(d, r.command))).toEqual([]);
  });
});
