// DYERS-TOOLS F (docs/design/art/2026-12-30-dyers-tools): a carved panel fitted to its motif. The pattern lies in the map's
// own grid, so a panel put down by eye showed a sun off its middle with its neighbours cut in half.
import { describe, expect, it } from 'vitest';
import { applyCommand, buildMapGeometry, invertCommand, loadMap, newMapDocument, serializeMap, visibleFaces, type MapDocument, type MapEntity } from '../src/index.ts';
import { fitToPattern, fitToPatternCommand, fitWords, hasMotif } from '../src/editor/patternFit.ts';

type Block = Extract<MapEntity, { kind: 'block' }>;
const panel = (o: object = {}): Block => ({ id: 'panel', kind: 'block', position: [3.1, 1.3, 7.4], size: [1.6, 1.6, 0.1], yaw: 0, material: 'core.relief_stone', tint: '#ccbbaa', behaviour: 'solid', ...o }) as Block;
/** Where the edges of its long face fall in its pattern as drawn, in repeats: [across, across, up, up]. */
const edges = (b: Block, scale = 2.4) => {
  const box = buildMapGeometry({ ...newMapDocument('p', new Date(0)), terrain: null, entities: [b] } as MapDocument).filter((x) => x.sourceId === b.id);
  const area = (f: { flat: number[][] }) => [0, 1, 2].map((i) => Math.max(...f.flat.map((p) => p[i]!)) - Math.min(...f.flat.map((p) => p[i]!))).filter((v) => v > 1e-6).reduce((n, v) => n * v, 1);
  const face = visibleFaces(box).filter((f) => Math.abs(f.normal[1]) < 0.5).sort((p, q) => area(q) - area(p))[0]!;
  const u = face.flat.map((p) => (Math.abs(face.flatNormal[0]) > 0.5 ? p[2] : p[0]) / scale);
  const v = face.flat.map((p) => p[1] / scale);
  return [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)];
};
const off = (v: number, per: number, from = 0) => Math.abs((v - from) * per - Math.round((v - from) * per)) / per;

describe('fit to its pattern', () => {
  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.3, -0.6, Math.PI / 2 + 0.4])('a carved panel turned by %s has whole motifs, and has moved by half a motif at most', (yaw) => {
    const b = panel({ yaw });
    expect(edges(b).some((e) => off(e, 2) > 0.02)).toBe(true);
    const fit = fitToPattern(b);
    for (const e of edges(fit)) expect(off(e, 2)).toBeLessThan(1e-3);
    expect([fit.size[0], fit.size[1]].map((s) => Math.round((s / 1.2) * 1000) / 1000)).toEqual([1, 1]);
    // Along its own face alone: it stays on its wall. (Turned, the pattern's grid is met a little further off.)
    const [dx, dz] = [fit.position[0] - b.position[0], fit.position[2] - b.position[2]];
    expect(dx * Math.sin(yaw) + dz * Math.cos(yaw)).toBeCloseTo(0, 2);
    expect(Math.hypot(dx, dz)).toBeLessThan(0.6 / Math.cos(Math.PI / 4) + 0.3);
    expect(fit).toMatchObject({ yaw, tint: '#ccbbaa', material: 'core.relief_stone', id: 'panel' });
    expect(fit.size[2]).toBe(0.1);
    // Fitted once, it fits.
    expect(fitToPattern(fit)).toBe(fit);
  });

  it('it keeps as near its place and its size as whole motifs allow; one made along z is fitted along z', () => {
    expect(fitToPattern(panel({ size: [5.1, 2.6, 0.2] })).size).toEqual([4.8, 2.4, 0.2]);
    // Two rows (2.4 m) are nearer 1.96 m than one, though its foot is a little nearer the row's.
    expect(fitToPattern(panel({ position: [3.1, 0.62, 7.4], size: [2.2, 1.96, 0.1] })).size[1]).toBe(2.4);
    const along = fitToPattern(panel({ size: [0.2, 2.2, 3.9] }));
    expect(along.size).toEqual([0.2, 2.4, 3.6]);
    for (const e of edges(along)) expect(off(e, 2)).toBeLessThan(1e-3);
  });

  it('a fret between its hooks, a band whole, signs between their columns', () => {
    const fret = edges(fitToPattern(panel({ material: 'core.carved_stone', size: [2.2, 1.4, 0.1] })));
    expect([off(fret[0]!, 4, 1 / 8), off(fret[1]!, 4, 1 / 8), off(fret[2]!, 2), off(fret[3]!, 2)].every((v) => v < 1e-3)).toBe(true);
    const band = edges(fitToPattern(panel({ material: 'core.jade_band', size: [3.3, 0.4, 0.1] })), 0.5);
    expect(band.every((e) => off(e, 1) < 5e-3)).toBe(true);
    const signs = edges(fitToPattern(panel({ material: 'core.hieroglyphs', size: [1.7, 1.9, 0.1] })));
    expect([off(signs[0]!, 6), off(signs[1]!, 6)].every((v) => v < 1e-3)).toBe(true);
  });

  it('is one step, undone to the same file, and touches no other block', () => {
    const d = newMapDocument('p', new Date(0));
    const r = loadMap({ ...d, entities: [...d.entities, panel(), panel({ id: 'other', position: [9.3, 0.7, 2.2] })] } as never, undefined, { forEditing: true, openWithErrors: true });
    if (!r.ok) throw new Error(r.issues[0]!.message);
    const fit = fitToPatternCommand(r.map, 'panel');
    if ('error' in fit) throw new Error(fit.error);
    const after = applyCommand(r.map, fit.command);
    expect(after.entities.filter((e, i) => e !== r.map.entities[i]).map((e) => e.id)).toEqual(['panel']);
    expect(serializeMap(applyCommand(after, invertCommand(fit.command)))).toBe(serializeMap(r.map));
    expect(fitToPatternCommand(after, 'panel')).toEqual({ error: 'It fits its pattern already' });
  });

  it('is offered only where there is a motif: not on plain stone, a tilted block, glass or a field', () => {
    expect(hasMotif(panel())).toBe(true);
    for (const o of [{ material: 'core.pbr_limestone' }, { material: null }, { pitch: 0.2 }, { glass: 'breakable' }, { field: true }]) {
      expect(hasMotif(panel(o))).toBe(false);
      expect(fitToPattern(panel(o))).toEqual(panel(o));
    }
  });

  it('says how far the block moved, its size now, and why', () => {
    const b = panel({ size: [2.3, 2.1, 0.1], position: [3.33, 0.55, 7.4] });
    expect(fitWords(b, fitToPattern(b))).toBe("Fitted to its pattern: moved 27 cm east and 40 cm down, now 2.4 × 2.4 × 0.1 m. The pattern is fixed to the map's grid; Undo puts it back");
    const still = { ...fitToPattern(b), size: [2.38, 2.4, 0.1] } as Block;
    expect(fitWords(still, fitToPattern(b))).toMatch(/^Fitted to its pattern: now 2\.4 × 2\.4 × 0\.1 m\. /);
    const turned = panel({ yaw: 0.6 });
    expect(fitWords(turned, fitToPattern(turned))).toMatch(/moved \d+ cm (east|west), \d+ cm (north|south) and \d+ cm (up|down), now/);
  });
});
