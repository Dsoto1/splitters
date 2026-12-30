// DYERS-TOOLS C (docs/design/art/2026-12-30-dyers-tools): a patterned band shows whole repeats between its ends. On the two
// Dyers' Landing maps 47 of 122 stopped mid-pattern.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAND_STRETCH, SetPieceDefinition, SetPieceLookDef, applyCommand, bandFit, buildingTrim, builtInSetPieces, deriveBuilding, expandSetPieces, loadMap, mapAsPlayed, newMapDocument, roomCommand, visibleFaces, type MapDocument, type TrimPiece, type WorldBox } from '../src/index.ts';

const played = (length: number, copy: object = {}, yaw = 0, band = 'core.jade_band') => {
  const def = SetPieceDefinition.parse({ id: 'local.wall', displayName: 'Wall', category: 'Walls', family: 'custom', footprint: { cells: [[0, 0]], levels: [0, 1] }, parts: [{ kind: 'block', position: [0, 0, 0], yaw, size: [length, 4, 0.5], material: { role: 'stone' }, wall: { faces: ['front'] } }] });
  const look = SetPieceLookDef.parse({ id: 'my_band', displayName: 'Band', roles: { stone: { material: 'core.pbr_plaster_white', tint: null } }, building: { trim: { frieze: { material: band } } } });
  const d = newMapDocument('band', new Date(0));
  const r = loadMap({ ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [] }, setPieceDefs: [def], lookDefs: [look], setPieces: [{ id: 'copy', piece: def.id, x: 2, y: 3, z: 0, rotation: 0, mirror: false, pack: 'my_band', ...copy }] } as never, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return expandSetPieces(r.map, builtInSetPieces()).map as typeof r.map & { setPieceTrim?: WorldBox[] };
};
/** Where the pattern starts and ends on the band's long face, in repeats of 0.5 m, as it is drawn. */
const ends = (boxes: WorldBox[]) => {
  const face = visibleFaces(boxes).filter((f) => Math.abs(f.normal[1]) < 0.5).sort((a, b) => span(b.flat) - span(a.flat))[0]!;
  const u = face.flat.map((p) => (Math.abs(face.flatNormal[0]) > 0.5 ? p[2] : p[0]) / 0.5);
  return [Math.min(...u), Math.max(...u)] as const;
};
const span = (flat: number[][]) => Math.max(...[0, 2].map((i) => Math.max(...flat.map((p) => p[i]!)) - Math.min(...flat.map((p) => p[i]!))));
const off = (v: number) => Math.abs(v - Math.round(v));

describe('a patterned band', () => {
  it.each([3.4, 4.03, 2.88, 3.75, 6.2, 11.3])('%s m long: whole repeats from end to end, however the copy stands', (length) => {
    for (const [copy, yaw] of [[{}, 0], [{ rotation: 1 }, 0], [{ rotation: 2, mirror: true }, 0], [{}, 0.4], [{ rotation: 3 }, 0.4]] as const) {
      const [a, b] = ends(played(length, copy, yaw).setPieceTrim!);
      expect(off(a)).toBeLessThan(2e-3);
      expect(off(b)).toBeLessThan(2e-3);
      expect(Math.abs((b - a) * 0.5 / length - 1)).toBeLessThanOrEqual(BAND_STRETCH + 0.02);
    }
  });

  it('too short for that (0.75 m, by a door): not stretched, a motif in its middle and both ends cut alike', () => {
    for (const length of [0.75, 0.74, 0.3, 1.25]) {
      expect(bandFit('core.jade_band', length)!.stretch).toBeUndefined();
      const [a, b] = ends(played(length).setPieceTrim!);
      expect((b - a) * 0.5).toBeCloseTo(length - 0.004, 3);
      expect(off((a + b) / 2 - 0.5)).toBeLessThan(5e-3);
    }
  });

  it('is never pulled further than a share of its length, and only bands are', () => {
    for (let cm = 5; cm < 3000; cm++) expect(Math.abs((bandFit('core.jade_band', cm / 100)!.stretch ?? 1) - 1)).toBeLessThanOrEqual(BAND_STRETCH + 1e-9);
    expect(bandFit('core.jade_band', 4)).toEqual({});
    expect([bandFit('core.pbr_limestone', 3.4), bandFit(null, 3.4)]).toEqual([null, null]);
    expect(played(3.4, {}, 0, 'core.pbr_limestone').setPieceTrim!.some((b) => b.texStretch)).toBe(false);
  });

  it('on a building it ends at the piers, which hide what is behind them, and is whole between them', () => {
    const d = newMapDocument('piers', new Date(0));
    let doc = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null } as MapDocument;
    const r = roomCommand(doc, { x0: 0, y0: 0, x1: 4, y1: 2 }, 0);
    if ('error' in r) throw new Error(r.error);
    doc = applyCommand(doc, r.command);
    const b = doc.setPieceDefs![0]!.building!;
    const out = buildingTrim(b, deriveBuilding(b), () => ({ frieze: { material: 'core.jade_band' }, pilasters: { role: 'trim' } }));
    const along = (t: TrimPiece) => { const [x, , z] = t.block.position; const [w, , dd] = t.block.size as [number, number, number]; return w > dd ? { x: true, line: z, from: x - w / 2, to: x + w / 2 } : { x: false, line: x, from: z - dd / 2, to: z + dd / 2 }; };
    const piers = out.filter((t) => t.kind === 'pilasters').map((t) => { const [x, , z] = t.block.position; const [w, , dd] = t.block.size as [number, number, number]; return w > dd ? { x: true, line: z, at: x } : { x: false, line: x, at: z }; });
    const outside = out.filter((t) => t.kind === 'frieze').map(along).filter((f) => piers.some((q) => q.x === f.x && Math.abs(q.line - f.line) < 0.2));
    expect([piers.length, outside.length > 8]).toEqual([12, true]);
    for (const f of outside) {
      for (const q of piers.filter((q) => q.x === f.x && Math.abs(q.line - f.line) < 0.2)) expect(f.to <= q.at - 0.249 || f.from >= q.at + 0.249, `${JSON.stringify(f)} behind ${JSON.stringify(q)}`).toBe(true);
    }
    expect(outside.filter((f) => Math.abs(f.to - f.from - 3.5) < 1e-3).length).toBeGreaterThan(3);
    expect(bandFit('core.jade_band', 3.5)).toEqual({});
  });

  it('reaches a joining player, and nothing of it is saved', () => {
    const map = played(3.4);
    const r = loadMap(JSON.parse(JSON.stringify(map)), undefined, { played: true });
    if (!r.ok) throw new Error(r.issues[0]!.message);
    expect((r.map as typeof map).setPieceTrim).toEqual(map.setPieceTrim);
    expect(map.setPieceTrim!.some((b) => b.texStretch)).toBe(true);
  });

  it('no map of ours has a band, so each is drawn as before', () => {
    const dir = new URL('../../../maps/', import.meta.url);
    let trims = 0;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const r = loadMap(JSON.parse(readFileSync(new URL(f, dir), 'utf8')), undefined, { forEditing: true, openWithErrors: true });
      if (!r.ok) throw new Error(`${f}: ${r.issues[0]!.message}`);
      const trim = (mapAsPlayed(r.map) as { setPieceTrim?: WorldBox[] }).setPieceTrim ?? [];
      trims += trim.length;
      expect(trim.filter((b) => b.texOrigin || b.texStretch), f).toEqual([]);
    }
    expect(trims).toBeGreaterThan(100);
  }, 120_000);
});
