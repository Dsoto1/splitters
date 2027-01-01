// DYERS-TOOLS E (docs/design/art/2026-12-30-dyers-tools): a wall piece hangs on the wall where the pointer is, over water
// too, and a drag makes a row. Clicked 2.4 m up a wall, a banner used to land at its foot, or was refused over water.
import { describe, expect, it } from 'vitest';
import { HANG_MOST, buildMapGeometry, getProp, hangAt, hangRow, hangsThere, loadMap, newMapDocument, propDrop, serializeMap, settlePropsCommand, tiltedHere, wallPiece, type PropEntity, type WorldBox } from '../src/index.ts';

/** A wall 12 m long and 4 m high along x, its face at z = 0 looking to −z, standing in the air (over water). */
const wall = (o: Partial<WorldBox> = {}): WorldBox => ({ min: [-6, 1, 0], max: [6, 5, 0.5], kind: 'wall', sourceId: 'wall', ...o });
const from = { x: 0, y: 3, z: -10 };
const to = (x: number, y: number, z = 0) => { const d = [x - from.x, y - from.y, z - from.z]; const l = Math.hypot(...d); return { x: d[0]! / l, y: d[1]! / l, z: d[2]! / l }; };
const banner = { model: 'kit.wall.banner', scale: 1, turn: 0 };
const [W, H, D] = getProp(banner.model)!.size;

describe('hang on walls', () => {
  it('goes where one points, its back on the wall, with nothing under it', () => {
    const at = hangAt(from, to(2, 3.4), [wall()], null, banner)!;
    expect(at.position[0]).toBeCloseTo(2, 2);
    expect(at.position[1] + H / 2).toBeCloseTo(3.4, 2);
    expect(at.position[2]).toBeCloseTo(-D / 2 - 0.005, 2);
    expect(Math.abs(at.yaw)).toBeCloseTo(Math.PI, 3);
    // (As a click did, and does with the tick off: nothing there to stand on.)
    expect(propDrop(from, to(2, 3.4), [wall()], null, { ...banner, yaw: 0, size: [W, H, D] })).toBeNull();
    // It stays there: "Settle all" sees a thing that hangs.
    expect(hangsThere([wall()], { id: 'b', model: banner.model, position: at.position, yaw: at.yaw, scale: 1 })).toBe(true);
  });

  it('follows a turned wall, and lays the flat side of a piece made the other way on it', () => {
    const yaw = 0.5;
    const turned = wall({ yaw });
    const n = [-Math.sin(yaw), -Math.cos(yaw)];
    const at = hangAt(from, to(0, 3), [turned], null, banner)!;
    expect([Math.sin(at.yaw), Math.cos(at.yaw)].map((v, i) => Math.abs(v - n[i]!) < 1e-3)).toEqual([true, true]);
    expect(hangsThere([turned], { id: 'b', model: banner.model, position: at.position, yaw: at.yaw, scale: 1 })).toBe(true);
    const long = hangAt(from, to(0, 3), [wall()], null, { model: 'kit.hall.banner_hung', scale: 1, turn: 0 })!;
    expect(long.width).toBeCloseTo(getProp('kit.hall.banner_hung')!.size[2], 6);
    expect(Math.abs(Math.sin(long.yaw))).toBeCloseTo(1, 3);
  });

  it('only wall pieces, only on walls: all else is placed as ever', () => {
    expect(['kit.wall.banner', 'kit.shop.awning', 'prop.jg_vine_curtain', 'kit.garden.moss_hanging', 'kit.camp.awning'].filter((m) => !wallPiece(m))).toEqual([]);
    expect(['kit.vessel.urn', 'prop.dc_canopy', 'prop.mv_awning', 'kit.crate.wood', 'kit.house.chandelier_glass', 'env.fern.bracken', 'kit.home.rug_round'].filter(wallPiece)).toEqual([]);
    expect(hangAt(from, to(2, 3), [wall()], null, { ...banner, model: 'kit.vessel.urn' })).toBeNull();
    expect(hangAt(from, to(2, 3), [wall({ kind: 'prop' })], null, banner)).toBeNull();
    // A floor pointed at from above.
    expect(hangAt({ x: 0, y: 9, z: 0.2 }, { x: 0, y: -1, z: 0 }, [wall()], null, banner)).toBeNull();
  });

  it('not on a tilted eave, and MapMaker can say so', () => {
    const eave = wall({ pitch: 0.4 });
    expect([hangAt(from, to(2, 3), [eave], null, banner), tiltedHere(from, to(2, 3), [eave], null)]).toEqual([null, true]);
    expect([tiltedHere(from, to(2, 3), [wall()], null), tiltedHere(from, to(2, 3), [wall({ pitch: 0.4, kind: 'prop' })], null)]).toEqual([false, false]);
  });

  it('a drag makes a row side by side, and stops where the wall does', () => {
    const first = hangAt(from, to(-4, 3), [wall()], null, banner)!;
    const row = hangRow(first, from, to(-4 + 2.9 * W, 3.9), [wall()], banner);
    expect([row.at.length, row.stopped]).toEqual([4, null]);
    row.at.forEach((h, i) => {
      expect(h.position[0]).toBeCloseTo(-4 + i * W, 2);
      expect([h.position[1], h.position[2], h.yaw]).toEqual([first.position[1], first.position[2], first.yaw]);
    });
    expect(hangRow(first, from, to(-4 - 0.3 * W, 3), [wall()], banner).at).toHaveLength(1);
    const past = hangRow(first, from, to(30, 3), [wall()], banner);
    expect(past.stopped).toBe('the wall ends there');
    expect(past.at.at(-1)!.position[0] + 0.4 * W).toBeLessThanOrEqual(6.001);
    expect(past.at.at(-1)!.position[0] + 1.4 * W).toBeGreaterThan(6);
    // Over an opening too: nothing hangs in the air.
    const gap = hangRow(first, from, to(5, 3), [wall({ max: [-1, 5, 0.5] }), wall({ min: [2, 1, 0] })], banner);
    expect(gap.at.at(-1)!.position[0]).toBeLessThan(-1);
  });

  it('and at the most one drag hangs, or the map takes', () => {
    const long = wall({ min: [-200, 1, 0], max: [200, 5, 0.5] });
    const first = hangAt(from, to(0, 3), [long], null, banner)!;
    expect(hangRow(first, from, to(190, 3), [long], banner)).toMatchObject({ at: { length: HANG_MOST }, stopped: `${HANG_MOST} is the most one drag hangs` });
    expect(hangRow(first, from, to(190, 3), [long], banner, 3)).toMatchObject({ at: { length: 3 }, stopped: 'the map is full' });
  });

  it('a hung row is ordinary props: saved, read again, and left by "Settle all"', () => {
    const d = newMapDocument('hang', new Date(0));
    const block = { id: 'wall1', kind: 'block', position: [0, 1, 20.25], size: [12, 4, 0.5], yaw: 0, material: null, tint: null, behaviour: 'solid' };
    const boxes = buildMapGeometry({ ...d, entities: [block] } as never).filter((b) => b.sourceId === 'wall1');
    const eye = { x: 0, y: 3, z: 10 };
    const dir = (x: number) => { const l = Math.hypot(x, 0.4, 10); return { x: x / l, y: 0.4 / l, z: 10 / l }; };
    const row = hangRow(hangAt(eye, dir(-3), boxes, null, banner)!, eye, dir(3), boxes, banner);
    const props = row.at.map((h, i) => ({ id: `hung${i}`, kind: 'prop', model: banner.model, position: h.position, yaw: h.yaw, scale: 1, solid: true, tint: null }) as PropEntity);
    const r = loadMap({ ...d, entities: [...d.entities, block, ...props] } as never, undefined, { forEditing: true, openWithErrors: true });
    if (!r.ok) throw new Error(r.issues[0]!.message);
    expect(props.length).toBeGreaterThan(3);
    expect(JSON.parse(serializeMap(r.map)).entities.filter((e: { kind: string }) => e.kind === 'prop').map((e: { position: number[] }) => e.position)).toEqual(props.map((p) => p.position));
    const settled = settlePropsCommand(r.map) as { after: { id: string }[] };
    expect(settled.after.filter((e) => e.id.startsWith('hung'))).toEqual([]);
  });
});
