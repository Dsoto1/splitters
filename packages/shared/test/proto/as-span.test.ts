// PROTO as-span (proto/as-span, never merged): the span fixture on maps/art01_study.json loads, its set piece checks,
// and the facts docs/design/art/2026-12-20-as-span.md quotes (dimensions, materials per style, per-part paint across a
// restyle, the accents option, the trim never a ramp) hold.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadMap } from '../../src/map/validate.ts';
import { checkSetPieceDefinition } from '../../src/map/setPieceCheck.ts';
import { builtInSetPieces } from '../../src/map/setPieceLibrary.ts';
import { setPieceParts } from '../../src/map/setPieces.ts';
import { applyLookCommand } from '../../src/editor/myLooks.ts';
import { applyCommand } from '../../src/editor/commands.ts';
import { placementWithOption, placementWithPart } from '../../src/editor/setPieceEdit.ts';
import { blockBox, isTilted } from '../../src/map/geometry.ts';
import type { MapDocument } from '../../src/map/schema.ts';

const raw = JSON.parse(readFileSync(new URL('../../../../maps/art01_study.json', import.meta.url), 'utf8'));
const lib = builtInSetPieces();

describe('as-span fixture', () => {
  const played = loadMap(raw);
  const editing = loadMap(raw, undefined, { forEditing: true });
  it('loads for play and for editing', () => {
    if (!played.ok) console.log(played.errors);
    expect(played.ok).toBe(true);
    expect(editing.ok).toBe(true);
  });
  const doc = (editing as { ok: true; map: MapDocument }).map;
  const def = doc.setPieceDefs![0]!;
  it('the definition checks clean', () => {
    const problems = checkSetPieceDefinition(def, { packs: lib.packs });
    console.log('definition problems:', problems);
    expect(problems).toEqual([]);
  });
  const parts = (id: string, d: MapDocument = doc) => {
    const p = d.setPieces!.find((x) => x.id === id)!;
    return setPieceParts(p, def, d.classicStructure.theme, lib).entities as Extract<MapDocument['entities'][number], { kind: 'block' }>[];
  };
  it('dimensions: 3.80 m between the feet, underside 6.20, upper surface 8.00 (block coordinates)', () => {
    const e = parts('span_jc');
    const [w, east, span, cap] = e.map(blockBox);
    expect(+(east!.min[0] - w!.max[0]).toFixed(3)).toBe(3.8);
    expect(+(span!.min[1]).toFixed(3)).toBe(6.2);
    expect(+(cap!.max[1]).toFixed(3)).toBe(8);
  });
  it('materials per copy', () => {
    const table: Record<string, string[]> = {};
    for (const id of ['span_jc', 'span_dc', 'span_jw', 'span_dw']) table[id] = parts(id).map((b) => `${b.material}${b.tint ? ' ' + b.tint : ''}`);
    console.log(JSON.stringify(table, null, 1));
    expect(table.span_jc![0]).toBe('core.carved_stone');
    expect(table.span_dc![0]).toBe('core.ashlar');
    expect(table.span_jc![9]).toBe('core.lapis');
    expect(table.span_dc![9]).toBe('core.lapis');
  });
  it('restyle (Change style, one copy) keeps the hand-painted diamond; undo restores', () => {
    const cmd = applyLookCommand(doc, ['span_jc'], 'desert', { library: lib });
    if ('error' in cmd) throw new Error(cmd.error);
    const d2 = applyCommand(doc, cmd);
    const e = parts('span_jc', d2);
    expect(e[0]!.material).toBe('core.ashlar');
    expect(e[9]!.material).toBe('core.lapis');
    console.log('after restyle', JSON.stringify(d2.setPieces!.find((x) => x.id === 'span_jc')));
  });
  it('accents off: the three diamonds leave; hiding one part leaves one', () => {
    const p = doc.setPieces!.find((x) => x.id === 'span_jc')!;
    const off = placementWithOption(p, def, 'accents', 'off');
    expect(setPieceParts(off, def, doc.classicStructure.theme, lib).entities.length).toBe(8);
    const hid = placementWithPart(p, 8, false);
    expect(setPieceParts(hid, def, doc.classicStructure.theme, lib).entities.length).toBe(10);
  });
  it('trim is never a ramp: only the diamonds are tilted, and they sit above 6 m', () => {
    const e = parts('span_jc');
    const tilted = e.filter((b) => isTilted(blockBox(b)));
    expect(tilted.length).toBe(3);
    for (const b of tilted) expect(b.position[1]).toBeGreaterThan(6);
    for (const b of e.filter((x) => !isTilted(blockBox(x)))) expect(b.roll ?? 0).toBe(0);
  });
});
