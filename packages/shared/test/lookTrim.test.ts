// STYLE-TRIM F2b (docs/design/art/2026-12-29-style-trim/FORMAT.md): what Trim… on one of My styles sets, and what it leaves.
import { describe, expect, it } from 'vitest';
import { DAMP_SHADES, SetPieceLookDef, applyCommand, dampLook, dampShadeOf, invertCommand, lookNeeds, newMapDocument, otherTrim, updateLookCommand, withLookTrim, type MapDocument } from '../src/index.ts';

const PLAIN = SetPieceLookDef.parse({ id: 'my_plain', displayName: 'Plain', roles: { stone: { material: 'core.pbr_brick_red', tint: null } } });
const BAND = { material: 'core.jade_band' };

describe('the trim of a style of your own', () => {
  it('sets band, damp and cornice, takes each out again, and leaves what else it holds', () => {
    const d = withLookTrim(PLAIN, { frieze: BAND, damp: dampLook('strong'), cornice: { role: 'trim' } });
    expect(d.building).toEqual({ trim: { frieze: BAND, damp: { role: 'stone', shade: DAMP_SHADES.strong }, cornice: { role: 'trim' } } });
    expect(withLookTrim(d, { damp: null }).building!.trim).toEqual({ frieze: BAND, cornice: { role: 'trim' } });
    const rich = SetPieceLookDef.parse({ ...PLAIN, building: { trim: { sills: { role: 'trim' }, skirting: { role: 'wood' } } } });
    expect(otherTrim(rich)).toEqual(['skirting', 'sills']);
    expect(withLookTrim(rich, { frieze: BAND }).building!.trim).toEqual({ sills: { role: 'trim' }, skirting: { role: 'wood' }, frieze: BAND });
    expect(withLookTrim(rich, {})).toEqual(rich);
    expect(withLookTrim(rich, {}, ['skirting']).building!.trim).toEqual({ sills: { role: 'trim' } });
    expect(withLookTrim(rich, {}, ['skirting', 'sills'])).toEqual(PLAIN);
  });

  it('with none left it says nothing of trim, so older builds go on reading the style', () => {
    const d = withLookTrim(PLAIN, { frieze: BAND });
    expect(lookNeeds(d)).not.toBeNull();
    const back = withLookTrim(d, { frieze: null });
    expect([back, lookNeeds(back)]).toEqual([PLAIN, null]);
  });

  it('knows a damp by its shade, and keeps one of another making', () => {
    for (const k of ['light', 'medium', 'strong'] as const) expect(dampShadeOf(withLookTrim(PLAIN, { damp: dampLook(k) }))).toBe(k);
    expect(dampShadeOf(PLAIN)).toBeNull();
    for (const damp of [{ role: 'stone', shade: '#123456' }, { role: 'trim' }, { material: 'core.pbr_concrete' }] as const) expect(dampShadeOf(withLookTrim(PLAIN, { damp }))).toBe('own');
  });

  it("goes into the map's copy in one step, and back", () => {
    const doc = { ...newMapDocument('m', new Date(0)), lookDefs: [PLAIN] } as MapDocument;
    const next = withLookTrim(PLAIN, { cornice: { role: 'trim' } });
    const cmd = updateLookCommand(doc, next)!;
    const after = applyCommand(doc, cmd);
    expect(after.lookDefs).toEqual([next]);
    expect(applyCommand(after, invertCommand(cmd))).toEqual(doc);
    expect(updateLookCommand(after, next)).toBeNull();
    expect(updateLookCommand(newMapDocument('n'), next)).toBeNull();
  });
});
