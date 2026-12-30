// MODULAR-DOORS step 1 (docs/design/2026-12-28-modular-doors.md, section 3): one table says how each leaf of a door moves
// (sim/scenarioDefs.ts doorMotion), and its body is worked out from it (leafBox). Every door of before keeps the body it
// had, to the last digit: two leaves that slide into the wall. Those drawn swinging or rising have that motion
// since step 2. (Those made of parts: madeDoors.test.ts.)
import { describe, expect, it } from 'vitest';
import { DOOR, doorHeight, doorLeaves, doorMotion, doorWidth, leafBox, localToWorld, type LeafMotion, type MapEntity, type OBox } from '../src/index.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;
const door = (e: Partial<Door> = {}): Door => ({ id: 'd', kind: 'door', position: [3.7, 1.25, -8.1], yaw: 0, startOpen: false, locked: false, auto: true, team: null, ...e }) as Door;

/** The leaves as they were worked out before there was a table (main 1190a04d5). */
function before(e: Door, open: number): OBox[] {
  const o = { x: e.position[0], y: e.position[1], z: e.position[2] };
  const width = doorWidth(e);
  const w = width / 4;
  const h = doorHeight(e);
  // (A Blast door's since 29 December 2026: as thick as it is drawn, blastDoorBody.test.ts.)
  const half = { x: w, y: h / 2, z: (e.style === 'blast' ? 0.4 : 0.2) / 2 };
  const shift = open * (width / 2);
  return [
    { center: localToWorld(o, e.yaw, -w - shift, h / 2, 0), half, yaw: e.yaw },
    { center: localToWorld(o, e.yaw, w + shift, h / 2, 0), half, yaw: e.yaw },
  ];
}
/** A leaf's two upright edges on the ground, the one at its hinge first, in the door's own frame (a door at yaw 0). */
function edges(m: LeafMotion, box: OBox): [number, number][] {
  return [-1, 1].map((s) => {
    const p = localToWorld(box.center, box.yaw, s * m.way * box.half.x, 0, 0);
    return [p.x, p.z] as [number, number];
  });
}

describe('how the leaves of a door move', () => {
  it('an Oak door is one leaf from its right post that swings to its front; a Portcullis one that rises and hangs out 30 cm', () => {
    for (const [size, w, h] of [[undefined, 3, 3], ['room', 2, 2.6]] as const) {
      const [oak, gate] = (['oak', 'portcullis'] as const).map((style) => door({ style, size, position: [0, 0, 0] }));
      expect(doorMotion(oak!)).toEqual([{ kind: 'swing', at: w / 2, way: -1, width: w, height: h, thick: 0.12, travel: Math.PI * 0.55, seconds: DOOR.travelSeconds, into: 1 }]);
      expect(doorMotion(gate!)).toEqual([{ kind: 'rise', at: w / 2, way: -1, width: w, height: h, thick: 0.12, travel: h - 0.3, seconds: DOOR.travelSeconds }]);
      expect(edges(doorMotion(oak!)[0]!, doorLeaves(oak!, 1)[0]!)[1]![1]).toBeCloseTo(w * Math.sin(Math.PI * 0.55), 9);
      expect(doorLeaves(gate!, 1)[0]!.center.y - h / 2).toBeCloseTo(h - 0.3, 9);
    }
  });

  it('a Vault, a Saloon, an Arched and a Painted door swing as they are drawn; a Saloon door leaves room over and under it', () => {
    const at0 = (style: Door['style'], size?: 'room') => door({ style, size, position: [0, 0, 0] });
    const said = (e: Door) => doorMotion(e).map((m) => [m.kind, m.at, m.way, m.width, m.into, Math.round((m.travel * 180) / Math.PI), m.seconds]);
    expect(said(at0('vault'))).toEqual([['swing', 1.5, -1, 3, 1, 108, 0.6]]);
    expect(said(at0('saloon'))).toEqual([['swing', -1.5, 1, 1.5, 1, 90, 0.6], ['swing', 1.5, -1, 1.5, 1, 90, 0.6]]);
    expect(said(at0('arched'))).toEqual([['swing', -1.5, 1, 1.5, -1, 90, 0.6], ['swing', 1.5, -1, 1.5, -1, 90, 0.6]]);
    expect(said(at0('painted'))).toEqual([['swing', -1.44, 1, 1.44, 1, 90, 0.6], ['swing', 1.44, -1, 1.44, 1, 90, 0.6]]);
    expect(said(at0('painted', 'room'))).toEqual([['swing', 0.94, -1, 1.88, 1, 90, 0.6]]);
    const half = doorLeaves(at0('saloon'), 1)[0]!;
    expect([half.center.y - half.half.y, half.center.y + half.half.y].map((y) => Math.round(y * 100) / 100)).toEqual([0.69, 2.11]);
  });

  it('a Sliding and a Blast door keep their bodies: two leaves sliding into the wall, in 0.6 s', () => {
    for (const style of [undefined, 'sliding', 'blast'] as const)
      for (const size of [undefined, 'room'] as const)
        for (const yaw of [0, Math.PI / 2, 0.7, -2.1]) {
          const e = door({ style, size, yaw });
          expect(doorMotion(e).map((m) => [m.kind, m.way, m.seconds])).toEqual([['slide', 1, DOOR.travelSeconds], ['slide', -1, DOOR.travelSeconds]]);
          for (let k = 0; k <= 36; k++) expect(doorLeaves(e, k / 36), `${style} ${size} ${yaw} ${k}`).toEqual(before(e, k / 36));
        }
  });

  const o = { x: 0, y: 0, z: 0 };
  const leaf = (m: Partial<LeafMotion>): LeafMotion => ({ kind: 'swing', at: 0.94, way: -1, width: 1.88, height: 2.54, thick: 0.08, travel: Math.PI / 2, seconds: 0.5, into: 1, ...m });

  it('a swinging leaf turns about its hinge, to the side it opens to', () => {
    for (const way of [1, -1] as const)
      for (const into of [1, -1] as const) {
        const m = leaf({ way, at: -way * 0.94, into });
        for (const open of [0, 0.3, 1]) {
          const [hinge, end] = edges(m, leafBox(m, o, 0, open));
          expect(hinge![0]).toBeCloseTo(m.at, 9);
          expect(hinge![1]).toBeCloseTo(0, 9);
          const turn = open * m.travel;
          expect(end![0]).toBeCloseTo(m.at + way * 1.88 * Math.cos(turn), 9);
          expect(end![1]).toBeCloseTo(into * 1.88 * Math.sin(turn), 9);
        }
      }
  });

  it('one that opens away from whoever opens it goes to the side it is told', () => {
    const m = leaf({ into: 'away' });
    const end = (side: 1 | -1) => edges(m, leafBox(m, o, 0, 1, side))[1]![1];
    expect([end(1), end(-1)].map((z) => Math.round(z * 100) / 100)).toEqual([1.88, -1.88]);
    // (One with a side of its own goes there, whoever opens it.)
    const own = leaf({ into: -1 });
    expect(leafBox(own, o, 0, 1, 1)).toEqual(leafBox(own, o, 0, 1, -1));
  });

  it('a rising one goes straight up; shut, all three stand in the same place', () => {
    const rise = leaf({ kind: 'rise', travel: 2.5 });
    expect(leafBox(rise, o, 0.4, 1)).toEqual({ ...leafBox(rise, o, 0.4, 0), center: { ...leafBox(rise, o, 0.4, 0).center, y: 1.27 + 2.5 } });
    const shut = (['slide', 'swing', 'rise'] as const).map((kind) => leafBox(leaf({ kind }), { x: 1, y: 2, z: 3 }, 0.4, 0));
    for (const b of shut) for (const k of ['x', 'y', 'z'] as const) expect(b.center[k]).toBeCloseTo(shut[0]!.center[k], 9);
    expect(new Set(shut.map((b) => b.yaw.toFixed(9))).size).toBe(1);
  });
});
