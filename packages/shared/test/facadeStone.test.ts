import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  coreMaterials,
  expandSetPieces,
  explodeSetPieceCommand,
  invertCommand,
  loadMap,
  serializeMap,
  setPieceFromSelection,
  validateMap,
  type MapDocument,
  type WorldBox,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

/**
 * "Stone outside" on St. Jasper's halls (owner, 30 December 2026): an option of the set piece, drawn on the map as played and never written as a field
 * or a facade of its own, since a released game refuses a facade it doesn't know and drops a field it doesn't know without a word.
 */
const library = builtInSetPieces();
const HALLS = [...library.pieces.values()].filter((d) => d.options?.some((o) => o.name === 'stone'));
/** Every facade a released game of format 82 knows. A new one needs a new format number. */
const FACADES_82 = 'none brick storefront plaster hull glass neon concrete corrugated false_front adobe gothic_stone collegiate_stone collegiate_red collegiate_fieldstone manor_brick temple overgrown clapboard suburban_brick roman egyptian timber_frame village_plaster prefab snow_bunker desert_ashlar desert_plaster harbour_render tarred_timber'.split(' ');
const RUBBLE = 'core.pbr_collegiate_rubble';
const LIMESTONE = 'core.pbr_limestone_buff';

const hall = (piece: string, options?: Record<string, string>): MapDocument => ({
  ...makeMap([], [[40, 0, 40]]),
  setPieces: [{ id: 'hall', piece, x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', ...(options ? { overrides: { options } } : {}) }],
});
const drawn = (m: MapDocument): WorldBox[] => [...buildMapGeometry(m), ...buildMapDecor(m)];
const shapes = (boxes: WorldBox[]) => boxes.map((b) => [...b.min, ...b.max].map((v) => v.toFixed(3)).join(' ')).sort();
const count = (boxes: WorldBox[], material: string) => boxes.filter((b) => b.surface?.material === material).length;
const played = (doc: MapDocument) => expandSetPieces(doc, library).map;
const front = (piece: string): Record<string, string> => ({ stone: 'buff', ...(piece === 'setpiece.stair_end_bay_tower' ? { front: 'framed' } : {}) });
const facades = (json: string) => [...json.matchAll(/"facade":\s*"([^"]+)"/g)].map((m) => m[1]!);

describe('a hall front in another stone', () => {
  it('has a stone of its own: Dressed Limestone lifted in shade, less than rubble is, and Dressed Limestone itself left as it was', () => {
    const own = coreMaterials.get(LIMESTONE)!;
    const dressed = coreMaterials.get('core.pbr_limestone')!;
    for (const k of ['texture', 'base', 'scale', 'shine', 'surface'] as const) expect(own[k], k).toEqual(dressed[k]);
    expect(dressed.shadeLift ?? 0).toBe(0);
    expect(own.shadeLift).toBeGreaterThan(0.1);
    expect(own.shadeLift).toBeLessThan(coreMaterials.get(RUBBLE)!.shadeLift!);
  });

  it('is offered by the five pieces of the long front', () => {
    expect(HALLS.map((d) => d.id).sort()).toEqual(['setpiece.dorm_bay', 'setpiece.dorm_bay_closed', 'setpiece.dorm_corner_bay', 'setpiece.dorm_entry_bay', 'setpiece.stair_end_bay_tower']);
  });

  it.each(HALLS.map((d) => d.id))('%s: limestone outside, the same shapes, and nothing about it in the file', (piece) => {
    const { stone: _s, ...rest } = front(piece);
    void _s;
    const [was, now] = [hall(piece, rest), hall(piece, front(piece))];
    const [a, b] = [drawn(played(was)), drawn(played(now))];
    expect(count(a, LIMESTONE)).toBe(0);
    expect(count(b, LIMESTONE)).toBeGreaterThan(20);
    expect(count(a, RUBBLE)).toBeGreaterThan(count(b, RUBBLE));
    expect(shapes(b)).toEqual(shapes(a));
    // Only rubble turned to limestone: the pale bands and the red brick are as they were.
    for (const m of new Set(a.map((x) => x.surface?.material ?? 'theme'))) if (m !== RUBBLE) expect(count(b, m), m).toBe(count(a, m));
    expect(serializeMap(now)).not.toMatch(/facadeStone/);
    expect(validateMap(now).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('the rooms behind the tower front keep their stone: the outside of each wall is limestone, its inside rubble', () => {
    const map = played(hall('setpiece.stair_end_bay_tower', front('setpiece.stair_end_bay_tower')));
    const tiles = new Map(map.classicStructure.tiles.map((t) => [t.id, t]));
    const slot = { wall: 'walls', solid: 'solids' } as Record<string, 'walls' | 'solids'>;
    const at = (x: number, y: number, z: number) => {
      const b = buildMapGeometry(map).find((q) => !q.yaw && [x, y, z].every((v, i) => v > q.min[i]! && v < q.max[i]!))!;
      return b.surface?.material ?? tiles.get(b.sourceId)?.surfaces?.[slot[b.kind]!]?.material;
    };
    // [outside, inside] of the tower at the stair's foot, at the first floor, the upper front, the porch with its door wall.
    for (const [out, inside] of [[[-4.3, 1.5, 2], [-3.55, 1.5, 2]], [[-4.3, 6, 2], [-3.55, 6, 2]], [[-1.15, 6, 11], [-0.75, 6, 11]], [[-4, 1.5, 9.5], [-2.65, 1.5, 9.5]]] as [[number, number, number], [number, number, number]][]) {
      expect(at(...out), `outside ${out}`).toBe(LIMESTONE);
      expect(at(...inside), `inside ${inside}`).toBe(RUBBLE);
    }
  });

  it('a player who joins a match sees the same stone, and a made-up one is left out', () => {
    const map = played(hall('setpiece.dorm_bay', { stone: 'buff' }));
    const sent = JSON.parse(JSON.stringify(map));
    const got = loadMap(sent, undefined, { played: true });
    if (!got.ok) throw new Error(JSON.stringify(got.issues));
    expect(count(drawn(got.map), LIMESTONE)).toBe(count(drawn(map), LIMESTONE));
    const bad = loadMap({ ...sent, facadeStones: { sp_hall_0: 'gold', '__proto__x': 'buff', nobody: 'buff' } }, undefined, { played: true });
    if (!bad.ok) throw new Error(JSON.stringify(bad.issues));
    expect('facadeStones' in bad.map).toBe(false);
  });

  it.each(HALLS.map((d) => d.id))('%s exploded or saved as a set piece goes back to rubble whole, says so, and holds nothing a released game does not know', (piece) => {
    const { stone: _s, ...rest } = front(piece);
    void _s;
    const doc = hall(piece, front(piece));
    const r = explodeSetPieceCommand(doc, 'hall');
    if ('error' in r) throw new Error(r.error);
    expect(r.note).toBe('Its front goes back from buff limestone to rubble: only the set piece can have buff limestone');
    const flat = applyCommand(doc, r.command);
    const json = serializeMap(flat);
    expect(json).not.toMatch(/facadeStone/);
    expect(facades(json).length).toBeGreaterThan(0);
    for (const f of facades(json)) expect(FACADES_82).toContain(f);
    expect(drawn(flat)).toEqual(drawn(played(hall(piece, rest))));
    expect(serializeMap(applyCommand(flat, invertCommand(r.command)))).toBe(serializeMap(doc));

    const made = setPieceFromSelection(doc, { tiles: [], entities: [], setPieces: ['hall'] }, [0, 0, 0], { displayName: 'My hall' });
    if ('error' in made) throw new Error(made.error);
    expect(JSON.stringify(made.definition)).not.toMatch(/facadeStone|pbr_limestone/);
    expect(made.problems[0]).toMatch(/goes back from buff limestone to rubble/);
  });

  it('a hall in rubble explodes without a word', () => {
    const r = explodeSetPieceCommand(hall('setpiece.dorm_bay'), 'hall');
    if ('error' in r) throw new Error(r.error);
    expect(r.note).toBeUndefined();
  });

  it('a plain room cannot name the stone: the field is not kept, and a facade called after it is refused', () => {
    const room = (options: object) => ({ ...makeMap([]), classicStructure: { ...makeMap([]).classicStructure, tiles: [{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, options }] } });
    const kept = loadMap(room({ facade: 'collegiate_stone', facadeStone: 'buff' }), undefined, { forEditing: true });
    if (!kept.ok) throw new Error(JSON.stringify(kept.issues));
    expect(serializeMap(kept.map)).not.toMatch(/facadeStone/);
    expect(loadMap(room({ facade: 'collegiate_limestone' }), undefined, { forEditing: true }).ok).toBe(false);
  });

  it("St. Jasper's: Aldergrove's visible front and long wing have it, nine pieces and no other", () => {
    const campus = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'), undefined, { forEditing: true });
    if (!campus.ok) throw new Error(JSON.stringify(campus.issues));
    const buff = (campus.map.setPieces ?? []).filter((p) => p.overrides?.options?.stone === 'buff').map((p) => p.id.replace('setpiece_', '')).sort();
    expect(buff).toEqual(['2ls5ymrezs', '4brurges11', 'c35wf9iphd', 'g9sbbpnwrm', 'gnormrx3xx', 'ki80jn7ntk', 'pt158vt9jp', 'tb0jpttlgd', 'x6k4wkf6iv']);
  });
});
