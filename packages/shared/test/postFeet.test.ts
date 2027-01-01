// The posts under a building's overhang against the ground (map/postFeet.ts; owner, 2027-01-01: posts "must visibly meet
// the floor or a fitted base"): a warning where their feet hang, and its one-click fix.
import { describe, expect, it } from 'vitest';
import { applyCommand, builtInSetPieces, coreCatalog, invertCommand, issueFix, MapEntity, newMapDocument, newTerrain, roomCommand, validateMap, type EditCommand, type MapDocument } from '../src/index.ts';

const lib = builtInSetPieces();
const done = (d: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(d, r.command);
};
const named = (d: MapDocument) => validateMap(d, coreCatalog, lib).filter((i) => i.code === 'structure.post_hangs');
/** A room with a longer one over it, its overhang east of x = 0 on two posts at x = 3.65; the ground falls `slope` m in every metre from there. */
function house(slope: number, { ground = undefined as 'fit' | undefined, twice = false } = {}): MapDocument {
  const t = newTerrain(96);
  t.heights = t.heights.map((_, i) => Math.round(-Math.max(0, t.origin[0] + (i % t.cols) * t.spacing) * slope * 100));
  const d0 = newMapDocument('Posts');
  let d: MapDocument = { ...d0, terrain: t, entities: [], classicStructure: { ...d0.classicStructure, tiles: [] } };
  d = done(d, roomCommand(d, { x0: 0, y0: 0, x1: 0, y1: 0 }, 0));
  d = done(d, roomCommand(d, { x0: 0, y0: 0, x1: 1, y1: 0 }, 1));
  const [p] = d.setPieces!;
  return { ...d, setPieces: [{ ...p!, ...(ground ? { ground } : {}) }, ...(twice ? [{ ...p!, id: 'second', y: p!.y + 4 }] : [])] };
}
/** A block of this size on the ground plan at x, its top at `top`. */
const block = (x: number, z: number, top: number) => MapEntity.parse({ id: `block_${z < -2 ? 'a' : 'b'}`, kind: 'block', position: [x, top - 3, z], yaw: 0, size: [2, 3, 2], material: 'core.pbr_concrete' });

describe('posts under an overhang', () => {
  it('are named where the ground falls away under them, and not on level ground', () => {
    expect(named(house(0))).toEqual([]);
    const [issue, ...rest] = named(house(0.3));
    expect(rest).toEqual([]);
    expect(issue!.severity).toBe('warning');
    expect(issue!.message).toMatch(/: 2 posts under its overhang hang in the air, up to 1\.\d m over the ground: Fit ground to it$/);
  });

  it('are named with the copy’s ground fitted too: that levels the ground under the ground storey only', () => {
    expect(named(house(0.6, { ground: 'fit' }))).toHaveLength(1);
  });

  it('once for each building', () => {
    expect(named(house(0.3, { twice: true })).map((i) => i.targetId)).toHaveLength(2);
  });

  it('are not named where a block is under both, and one is where only one has it', () => {
    const d = house(0.3);
    const feet = [-3.65, -0.35];
    const on = (zs: number[]) => ({ ...d, entities: zs.map((z) => block(3.65, z, 0)) });
    expect(named(on(feet)).map((i) => i.message)).toEqual([]);
    expect(named(on([feet[0]!]))[0]!.message).toContain('a post under its overhang hangs');
  });

  it('“Fit ground to this” brings the ground to them; one undo step', () => {
    const d = house(0.3);
    const [issue] = named(d);
    const fix = issueFix(d, issue!, coreCatalog, lib)!;
    expect(fix.label).toBe('Fit ground to this');
    const r = fix.run();
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(d, r.command);
    expect(named(after)).toEqual([]);
    expect(applyCommand(after, invertCommand(r.command))).toEqual(d);
  });
});
