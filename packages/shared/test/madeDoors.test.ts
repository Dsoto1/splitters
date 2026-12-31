// MODULAR-DOORS step 3, the shared half (docs/design/2026-12-28-modular-doors.md; map format v82): the five looks of a door
// made of parts. Each has its own doorway and leaves that move as they are drawn (sim/scenarioDefs.ts doorMotion), and one
// may have other parts than its look comes with. An older door, and an older map, is what it was.
import { twoRooms } from './kit20.ts';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  offGrid,
  BUILD_OPENINGS,
  ARCHED_DOOR_HEIGHT,
  DOOR,
  DOORWAY_SIZES,
  DOOR_FINISHES,
  DOOR_HANDLES,
  DOOR_HINGES,
  DOOR_MAKES,
  DOOR_METALS,
  DOOR_STYLES,
  MADE_DOORS,
  MAP_FORMAT_VERSION,
  MIGRATIONS,
  MapActions,
  PhysicsWorld,
  ROOM_DOOR,
  ScenarioBodies,
  applyCommand,
  blockDoorwayPieces,
  buildMapDecor,
  buildMapGeometry,
  buildingsOn,
  coplanarOverlaps,
  doorCommand,
  doorHardware,
  doorHeight,
  doorLeafModel,
  doorLeaves,
  doorMotion,
  doorPartsOf,
  doorWidth,
  doorwayOf,
  edgeTrimBoxes,
  expandSetPieces,
  builtInSetPieces,
  fitDoor,
  getKitFamily,
  getProp,
  initPhysics,
  leafBox,
  loadMap,
  localToWorld,
  mapFormatRefusal,
  mirrorEntity,
  newMapDocument,
  openingCommand,
  roomCommand,
  serializeMap,
  sizedToWall,
  wallAt,
  visibleFaces,
  type DoorFinish,
  type DoorParts,
  type DoorStyle,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type MirrorPlane,
} from '../src/index.ts';

beforeAll(() => initPhysics());

type Door = Extract<MapEntity, { kind: 'door' }>;
const door = (style: DoorStyle | undefined, extra: Partial<Door> = {}): Door => ({ id: 'door_1', kind: 'door', position: [0, 0, 0], yaw: 0, ...(style ? { style } : {}), startOpen: false, locked: false, auto: true, ...extra });
const ok = (r: { command: EditCommand } | { error: string }): EditCommand => {
  if ('error' in r) throw new Error(r.error);
  return r.command;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Doors', new Date(0));
  return { ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const reopened = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  return r.map;
};
const degrees = (r: number) => Math.round((r * 180) / Math.PI);
const cm = (v: number) => Math.round(v * 100) / 100;

describe('a door made of parts', () => {
  it('has the leaves, hinges, travel and side the plan says', () => {
    expect([DOORWAY_SIZES.door, DOORWAY_SIZES.door_arched.height, DOORWAY_SIZES.door_room]).toEqual([{ width: DOOR.width, height: DOOR.height }, ARCHED_DOOR_HEIGHT, ROOM_DOOR]);
    const table = Object.fromEntries(MADE_DOORS.map((s) => [s, doorMotion(door(s)).map((m) => [m.kind, cm(m.at), m.way, cm(m.width), cm(m.height), degrees(m.travel), m.seconds, m.into])]));
    expect(table).toEqual({
      dorm: [['swing', 0.94, -1, 1.88, 2.54, 90, 0.5, 1]],
      entrance: [['swing', -1.44, 1, 1.44, 2.94, 90, 0.6, 'away'], ['swing', 1.44, -1, 1.44, 2.94, 90, 0.6, 'away']],
      chapel: [['swing', -1.5, 1, 1.5, 3.2, 90, 0.8, -1], ['swing', 1.5, -1, 1.5, 3.2, 90, 0.8, -1]],
      gym: [['swing', -1.44, 1, 1.44, 2.94, 90, 0.4, 'away'], ['swing', 1.44, -1, 1.44, 2.94, 90, 0.4, 'away']],
      utility: [['swing', 0.94, -1, 1.88, 2.54, 90, 0.5, -1]],
    });
  });

  it('may have others: its hinge, its side, the way it moves; a size of its own it has not', () => {
    const of = (parts: DoorParts) => doorMotion(door('dorm', { parts }))[0]!;
    expect([of({ hinge: 'left' }).at, of({ hinge: 'left' }).way].map(cm)).toEqual([-0.94, 1]);
    expect([of({ into: 'back' }).into, of({ into: 'away' }).into]).toEqual([-1, 'away']);
    expect([of({ motion: 'slide' }), of({ motion: 'rise' })].map((m) => [m.kind, cm(m.travel), m.into])).toEqual([['slide', 1.88, undefined], ['rise', 2.54, undefined]]);
    expect(doorPartsOf(door('dorm', { parts: { threshold: 'none', number: '12' } }))).toMatchObject({ finish: 'oak', threshold: 'none', number: '12' });
    expect(doorPartsOf(door('oak', { parts: { threshold: 'none' } }))).toBeNull();
    for (const style of MADE_DOORS) expect([doorWidth(door(style, { size: 'room' })), doorHeight(door(style, { size: 'room' }))], style).toEqual([doorWidth(door(style)), doorHeight(door(style))]);
  });

  it('a finish changes the picture only: frosted glass has the body and the material of oak', () => {
    for (const style of MADE_DOORS)
      for (const finish of Object.keys(DOOR_MAKES[style].finishes) as DoorFinish[])
        for (const open of [0, 0.5, 1]) expect(doorLeaves(door(style, { parts: { finish } }), open), `${style} ${finish}`).toEqual(doorLeaves(door(style), open));
    expect(doorLeafModel(door('dorm', { parts: { finish: 'sand' } }))).toEqual(['kit.door.leaf_dorm', 3]);
  });

  it('is drawn with a leaf of the kit as wide, as high and as thick as its body, in every finish it comes in', () => {
    for (const style of MADE_DOORS) {
      const m = doorMotion(door(style))[0]!;
      for (const finish of Object.keys(DOOR_MAKES[style].finishes) as DoorFinish[]) {
        const [model, variant] = doorLeafModel(door(style, { parts: { finish } }))!;
        const family = getKitFamily(model)!;
        expect(family.variants[variant], `${style} ${finish}`).toMatchObject({ name: finish });
        const box = getProp(model)!.boxes!;
        const span = (k: number) => Math.max(...box.map((b) => b[k + 3]!)) - Math.min(...box.map((b) => b[k]!));
        expect([span(0), span(1), span(2)].map(cm), `${style} ${finish}`).toEqual([m.width, m.height, m.thick].map(cm));
      }
      // (One it doesn't come in: the one it comes with.)
      const none = DOOR_FINISHES.find((f) => !DOOR_MAKES[style].finishes[f])!;
      expect(doorLeafModel(door(style, { parts: { finish: none } })), style).toEqual(doorLeafModel(door(style)));
    }
    expect(doorLeafModel(door('oak'))).toBeNull();
    // Every handle, hinge and metal there is to choose is a piece of the kit in that look.
    for (const handle of DOOR_HANDLES)
      for (const hinges of DOOR_HINGES)
        for (const metal of DOOR_METALS) {
          const pieces = doorHardware(door('gym', { parts: { handle, hinges, metal } }));
          expect(pieces.map((p) => p.edge)).toEqual([...(hinges === 'plain' ? [] : ['hinge']), ...(handle === 'none' ? [] : ['latch'])]);
          for (const p of pieces) expect(getKitFamily(p.model)?.variants[p.variant], `${p.model} in ${metal}`).toMatchObject({ name: metal });
        }
  });

  it('cuts its own doorway, in a wall of blocks', () => {
    const wall = { id: 'wall_1', kind: 'block', position: [0, 0, 0], size: [12, 4, 0.5], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, startHidden: false } as MapEntity;
    const doc: MapDocument = { ...blank(), entities: [wall] };
    const cut = MADE_DOORS.map((style) => {
      const d = door(style);
      expect(sizedToWall(doc, d)).toBe(d);
      const fit = fitDoor(doc, d);
      const after = applyCommand(doc, { kind: 'batch', commands: fit.commands });
      return [style, after.entities.flatMap((e) => (e.kind === 'block' ? (e.doorways ?? []).map((w) => w.style) : []))];
    });
    expect(cut).toEqual([['dorm', ['door_room']], ['entrance', ['door']], ['chapel', ['door_round']], ['gym', ['door']], ['utility', ['door_room']]]);
  });

  it("is hung in a building's wall, which takes the doorway it needs, with its own parts; saved and opened again the same", () => {
    const EDGE = { bay: [2, 1] as const, side: 'S' as const };
    let doc = applyCommand(blank(), ok(roomCommand(blank(), { x0: 1, y0: 1, x1: 3, y1: 3 }, 0)));
    doc = applyCommand(doc, ok(openingCommand(doc, EDGE, 0, 'door')));
    for (const [kind, style] of [['dorm', 'door_room'], ['chapel', 'door_round'], ['gym', 'door'], ['utility', 'door_room']] as const) {
      const parts: DoorParts = { number: '7A', into: 'away', threshold: 'none' };
      doc = reopened(applyCommand(doc, ok(doorCommand(doc, EDGE, 0, { kind, parts, press: true }))));
      expect(wallAt(doc, EDGE, 0)!.style, kind).toBe(style);
      const played = expandSetPieces(doc, builtInSetPieces()).map.entities.filter((e): e is Door => e.kind === 'door');
      expect(played.map((d) => [d.style, d.size, d.parts, d.auto]), kind).toEqual([[kind, undefined, parts, false]]);
    }
    // An older kind in its place: nothing of the parts stays with it.
    doc = applyCommand(doc, ok(doorCommand(doc, EDGE, 0, { kind: 'oak' })));
    expect(expandSetPieces(doc, builtInSetPieces()).map.entities.filter((e): e is Door => e.kind === 'door').map((d) => [d.style, d.parts])).toEqual([['oak', undefined]]);
  });

  it('open, its leaves stay clear of the frame that stands out beside the doorway', () => {
    for (const style of MADE_DOORS)
      for (const side of [1, -1] as const)
        for (const [k, m] of doorMotion(door(style)).entries()) {
          const b = leafBox(m, { x: 0, y: 0, z: 0 }, 0, 1, side);
          // How far its side towards the post reaches along the wall, where it passes the wall's face.
          const far = Math.max(...[-1, 1].flatMap((x) => [-1, 1].map((z) => Math.abs(localToWorld(b.center, b.yaw, x * b.half.x, 0, z * b.half.z).x))));
          expect(far, `${style} ${k}`).toBeLessThanOrEqual(doorWidth(door(style)) / 2 + (DOOR_MAKES[style].lining ? 0 : m.thick / 2) + 1e-9);
        }
  });

  it('has a lining and a threshold in its doorway, trim of the wall: round its leaves, none in the way, nothing in one plane', () => {
    const bricks = { id: 'wall_1', kind: 'block', position: [0, 0, 0], size: [12, 4, 0.5], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, startHidden: false } as Extract<MapEntity, { kind: 'block' }>;
    for (const yaw of [0, Math.PI / 2, 0.5])
      for (const style of MADE_DOORS) {
        const empty: MapDocument = { ...blank(), entities: [{ ...bricks, yaw, frames: { material: 'core.brass', tint: null } }] };
        const fit = fitDoor(empty, door(style, { yaw }));
        const doc = applyCommand(empty, { kind: 'batch', commands: [{ kind: 'addEntities', entities: [fit.door] }, ...fit.commands] });
        const trim = buildMapDecor(doc).filter((b) => b.sourceId === 'door_1');
        const make = DOOR_MAKES[style];
        expect(trim.map((b) => b.surface?.material), style).toEqual([...(make.lining ? Array(3).fill(make.doorway === 'door_room' ? 'core.oak_beam' : 'core.brass') : []), { wood: 'core.oak_beam', stone: 'core.stone_trim', metal: 'core.pbr_steel' }[make.parts.threshold as 'wood']]);
        for (const b of trim) expect(b.kind).toBe('trim');
        expect(buildMapGeometry(doc).some((b) => b.sourceId === 'door_1'), style).toBe(false);
        // Leaf and lining touch, neither stands in the other; the threshold is low enough to step over without noticing.
        const top = trim.at(-1)!;
        // (The lining as deep as the wall: none of it bare beside the frame.)
        if (make.lining && yaw === 0) for (const b of trim.slice(0, 3)) expect([b.min[2], b.max[2]].map(cm), style).toEqual([-0.25, 0.25]);
        expect(top.max[1] - top.min[1], style).toBeLessThanOrEqual(0.03);
        const boxes = [...buildMapGeometry(doc), ...buildMapDecor(doc)];
        expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) }), `${style} ${yaw}`).toEqual([]);
        const bare = buildMapDecor({ ...doc, entities: doc.entities.map((e) => (e.kind === 'door' ? { ...e, parts: { threshold: 'none' as const } } : e)) }).filter((b) => b.sourceId === 'door_1');
        expect(bare).toEqual(trim.slice(0, -1));
      }
    // An older door brings nothing of its own.
    expect(buildMapDecor({ ...blank(), entities: [door('oak'), door('arched')] })).toEqual([]);
  });

  it('the Chapel door comes pointed as well: a doorway and leaves of that shape, which the doorway decides', () => {
    const pointed = door('chapel', { parts: { top: 'pointed' } });
    expect([doorwayOf('chapel', undefined, pointed.parts), doorWidth(pointed), doorHeight(pointed), doorLeafModel(pointed)]).toEqual(['door_gothic', 3, 3.2, ['kit.door.leaf_gothic', 0]]);
    expect(doorHardware(pointed).map((h) => h.model)).toEqual(['kit.hardware.straps_gothic', 'kit.hardware.ring']);
    // (Another door has no second shape.)
    expect(doorwayOf('gym', undefined, { top: 'pointed' })).toBe('door');
    const EDGE = { bay: [2, 1] as const, side: 'S' as const };
    let doc = applyCommand(blank(), ok(roomCommand(blank(), { x0: 1, y0: 1, x1: 3, y1: 3 }, 0)));
    doc = applyCommand(doc, ok(openingCommand(doc, EDGE, 0, 'door_gothic')));
    const hung = () => expandSetPieces(doc, builtInSetPieces()).map.entities.filter((e): e is Door => e.kind === 'door').map((d) => [d.style, d.parts]);
    const set = (o: Parameters<typeof doorCommand>[3]) => void (doc = reopened(applyCommand(doc, ok(doorCommand(doc, EDGE, 0, o)))));
    expect(hung()).toEqual([['chapel', { top: 'pointed' }]]);
    set({ kind: 'chapel', parts: { finish: 'oak' } });
    expect([wallAt(doc, EDGE, 0)!.style, hung()]).toEqual(['door_gothic', [['chapel', { finish: 'oak', top: 'pointed' }]]]);
    set({ kind: 'chapel', parts: { finish: 'oak', top: 'round' } });
    expect([wallAt(doc, EDGE, 0)!.style, hung()]).toEqual(['door_round', [['chapel', { finish: 'oak' }]]]);
    set({ kind: 'chapel', parts: { top: 'pointed' } });
    expect(wallAt(doc, EDGE, 0)!.style).toBe('door_gothic');
    set({ kind: 'dorm' });
    expect([wallAt(doc, EDGE, 0)!.style, hung()]).toEqual(['door_room', [['dorm', undefined]]]);
  });

  it('the pointed doorway is open along its curve and shut beside it; its stones make a ring with no gap, nothing in one plane', () => {
    const wall = { id: 'wall_1', kind: 'block', position: [0, 0, 0], size: [12, 5, 0.5], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, startHidden: false } as MapEntity;
    const empty: MapDocument = { ...blank(), entities: [wall] };
    const fit = fitDoor(empty, door('chapel', { parts: { top: 'pointed' } }));
    const doc = applyCommand(empty, { kind: 'batch', commands: fit.commands });
    const physics = new PhysicsWorld(buildMapGeometry(doc));
    // (Two arcs from 1 m up at the sides to the point at 3.2 m, each about a centre past the middle.)
    const PAST = (2.2 ** 2 - 1.5 ** 2) / 3;
    const R = 1.5 + PAST;
    const free = (x: number, y: number) => physics.raycastWorld({ x, y, z: -3 }, { x: 0, y: 0, z: 1 }, 6) === null;
    const curve = (x: number) => 1 + Math.sqrt(R ** 2 - (Math.abs(x) + PAST) ** 2);
    for (let x = -1.49; x < 1.5; x += 0.02) {
      expect(free(x, curve(x) - 0.01), `under the curve at ${x}`).toBe(true);
      expect(free(x, Math.max(curve(x) + 0.25, 1.6)), `over it at ${x}`).toBe(false);
    }
    physics.free();
    const boxes = [...buildMapGeometry(doc), ...buildMapDecor(doc)];
    expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
    // In a storey's wall, 3.5 m high under its ceiling, the ring is whole, keystone and all.
    const inWall = (h: number) => blockDoorwayPieces({ ...(wall as Extract<MapEntity, { kind: 'block' }>), size: [12, h, 0.5], doorways: [{ style: 'door_gothic', at: 0 }] }).trim.length;
    expect(inWall(3.5)).toBe(inWall(5));
    expect(inWall(3)).toBeLessThan(inWall(5));
    expect(Math.max(...edgeTrimBoxes('door_gothic', 2, 5, true, 'all', { bare: true }).map((p) => (p.tilt ? 0 : p.y1)))).toBeLessThanOrEqual(3.5);
    // Along the middle of the ring, a stone everywhere from one springing to the other.
    const stones = edgeTrimBoxes('door_gothic', 2, 5, true, 'all', { bare: true }).filter((p) => p.v0 < 0);
    const on = (u: number, y: number) => stones.some((p) => {
      const [dx, dy, t] = [u - (p.u0 + p.u1) / 2, y - (p.y0 + p.y1) / 2, p.tilt ?? 0];
      return Math.abs(dx * Math.cos(t) + dy * Math.sin(t)) <= (p.u1 - p.u0) / 2 + 1e-6 && Math.abs(-dx * Math.sin(t) + dy * Math.cos(t)) <= (p.y1 - p.y0) / 2 + 1e-6;
    });
    for (const out of [0.02, 0.12, 0.2])
      for (let a = Math.asin(PAST / R) + 0.002; a < Math.PI / 2 - 0.002; a += 0.01) for (const side of [-1, 1]) expect(on(side * ((R + out) * Math.sin(a) - PAST), 1 + (R + out) * Math.cos(a)), `${side} ${a.toFixed(2)} ${out}`).toBe(true);
    for (let y = 3.22; y < 3.45; y += 0.02) for (const u of [-0.04, 0, 0.04]) expect(on(u, y), `over the point, ${u} ${y.toFixed(2)}`).toBe(true);
  });

  it('the round doorway is whole under a storey\'s ceiling: a ring with no gap from foot to foot; the Arched one stays as it was', () => {
    const wall = { id: 'wall_1', kind: 'block', position: [0, 0, 0], size: [12, 3.5, 0.5], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, startHidden: false } as Extract<MapEntity, { kind: 'block' }>;
    const stones = (style: 'door_round' | 'door_gothic' | 'door_arched', h: number) => blockDoorwayPieces({ ...wall, size: [12, h, 0.5], doorways: [{ style, at: 0 }] }).trim.length;
    expect(stones('door_round', 3.5)).toBe(stones('door_round', 5));
    // (The Arched doorway's crown is at 3.6 m: a storey's wall ends below it, on today's maps too.)
    expect(stones('door_arched', 3.5)).toBeLessThan(stones('door_arched', 5));
    expect([doorHeight(door('chapel')), doorHeight(door('arched')), doorwayOf('arched'), DOORWAY_SIZES.door_arched]).toEqual([3.2, 3.6, 'door_arched', { width: 3, height: 3.6 }]);
    const doc: MapDocument = { ...blank(), entities: [{ ...wall, doorways: [{ style: 'door_round', at: 0 }] }] };
    const physics = new PhysicsWorld(buildMapGeometry(doc));
    const free = (x: number, y: number) => physics.raycastWorld({ x, y, z: -3 }, { x: 0, y: 0, z: 1 }, 6) === null;
    const curve = (x: number) => 1.7 + Math.sqrt(1.5 ** 2 - x ** 2);
    for (let x = -1.49; x < 1.5; x += 0.02) {
      expect(free(x, curve(x) - 0.01), `under the curve at ${x}`).toBe(true);
      expect(free(x, Math.max(curve(x) + 0.2, 2.1)), `over it at ${x}`).toBe(false);
    }
    physics.free();
    const boxes = [...buildMapGeometry(doc), ...buildMapDecor(doc)];
    expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) })).toEqual([]);
    const ring = edgeTrimBoxes('door_round', 2, 3.5, true, 'all', { bare: true }).filter((p) => p.v0 < 0);
    const on = (u: number, y: number) => ring.some((p) => {
      const [dx, dy, t] = [u - (p.u0 + p.u1) / 2, y - (p.y0 + p.y1) / 2, p.tilt ?? 0];
      return Math.abs(dx * Math.cos(t) + dy * Math.sin(t)) <= (p.u1 - p.u0) / 2 + 1e-6 && Math.abs(-dx * Math.sin(t) + dy * Math.cos(t)) <= (p.y1 - p.y0) / 2 + 1e-6;
    });
    for (const out of [0.02, 0.12, 0.2]) for (let a = -Math.PI / 2; a <= Math.PI / 2; a += 0.01) expect(on((1.5 + out) * Math.sin(a), 1.7 + (1.5 + out) * Math.cos(a)), `${a.toFixed(2)} ${out}`).toBe(true);
    // (MapMaker's list offers it before the Arched one, which stays for the maps that have it.)
    expect(BUILD_OPENINGS.slice(0, 4)).toEqual(['door', 'door_round', 'door_gothic', 'door_arched']);
    // Both rings of the Chapel door stand on a foot stone at each side.
    for (const [style, spring] of [['door_round', 1.7], ['door_gothic', 1]] as const)
      expect(edgeTrimBoxes(style, 2, 3.5, true, 'all', { bare: true }).filter((p) => p.v0 < 0 && !p.tilt && Math.abs(p.y1 - spring) < 1e-9).map((p) => [p.u0, p.u1]), style).toEqual([[-1.77, -1.5], [1.5, 1.77]]);
  });

  it('stands alone by a step list as well: put down, given its look and parts, its wall cut to fit; changed later', () => {
    const m = new MapActions(twoRooms([]) as MapDocument);
    const id = /placed (\S+)/.exec(m.step({ op: 'place', pick: 'scenario:door', pos: [4, 0, 0], x: 4, z: 0, facing: 90, door: { kind: 'dorm', parts: { into: 'back' }, opens: 'press' } }))![1]!;
    const now = () => m.doc.entities.find((e): e is Door => e.id === id && e.kind === 'door')!;
    expect(now()).toMatchObject({ style: 'dorm', parts: { into: 'back' }, auto: false, locked: false, position: [4, 0, 0] });
    expect(Object.values(m.doc.classicStructure.tiles.flatMap((t) => Object.values(t.edges ?? {})))).toContain('door_room');
    m.step({ op: 'set', id, door: { kind: 'gym', opens: 'near' } });
    expect(now()).toMatchObject({ style: 'gym', auto: true, locked: false });
    expect(now().parts).toBeUndefined();
    expect(Object.values(m.doc.classicStructure.tiles.flatMap((t) => Object.values(t.edges ?? {})))).toContain('door');
    expect(() => m.step({ op: 'set', id, door: { kind: 'oak', parts: { number: '1' } } })).toThrow('no parts to choose');
    expect(() => m.step({ op: 'set', id, door: { kind: 'gym', size: 'room' } })).toThrow('one size');
  });

  it('comes with the Dorm Entry Bay where that is chosen (St. Jasper\'s, Aldergrove): a round oak door in its own doorway; the arch stays what the bay is without a choice', () => {
    const bay = (wayIn?: string) => expandSetPieces({ ...blank(), setPieces: [{ id: 'bay', piece: 'setpiece.dorm_entry_bay', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...(wayIn ? { overrides: { options: { wayIn } } } : {}) }] } as unknown as MapDocument, builtInSetPieces()).map;
    const doors = (m: MapDocument) => m.entities.filter((e): e is Door => e.kind === 'door');
    const sides = (m: MapDocument) => m.classicStructure.tiles.flatMap((t) => Object.values(t.edges ?? {}));
    expect(doors(bay())).toEqual([]);
    expect(sides(bay())).toContain('arch_round');
    expect(bay('arch').entities.map((e) => [e.kind, e.position])).toEqual(bay().entities.map((e) => [e.kind, e.position]));
    const round = bay('round');
    expect(doors(round).map((d) => [d.style, d.parts, d.auto, d.position])).toEqual([['chapel', { finish: 'oak' }, true, [0, 0, -3.75]]]);
    expect(sides(round)).toContain('door_round');
    expect(sides(round)).not.toContain('arch_round');
  });

  it('is laid by a step list too, with its parts; one it has not is refused', () => {
    const m = new MapActions(blank());
    m.step({ op: 'room', rect: [1, 1, 3, 3] });
    m.step({ op: 'opening', edge: [2, 1, 'S'], style: 'door' });
    m.step({ op: 'door', edge: [2, 1, 'S'], kind: 'dorm', parts: { number: '12', metal: 'steel' } });
    const played = expandSetPieces(m.doc, builtInSetPieces()).map.entities.filter((e): e is Door => e.kind === 'door');
    expect(played.map((d) => [d.style, d.parts])).toEqual([['dorm', { number: '12', metal: 'steel' }]]);
    expect(doorHardware(played[0]!)).toEqual([{ model: 'kit.hardware.knob', variant: 2, edge: 'latch' }]);
    expect(() => m.step({ op: 'door', edge: [2, 1, 'S'], kind: 'dorm', parts: { number: 'too long' } })).toThrow();
  });

  it('mirrored, a single leaf hangs on the other side and still opens to the same side of the wall', () => {
    const doc = applyCommand(blank(), ok(roomCommand(blank(), { x0: 1, y0: 1, x1: 2, y1: 2 }, 0)));
    const EDGE = { bay: [1, 1] as const, side: 'S' as const };
    const hung = applyCommand(applyCommand(doc, ok(openingCommand(doc, EDGE, 0, 'door'))), { kind: 'batch', commands: [] });
    const made = applyCommand(hung, ok(doorCommand(hung, EDGE, 0, { kind: 'dorm' })));
    const p = buildingsOn(made)[0]!.placement;
    const doorOf = (d: MapDocument) => expandSetPieces(d, builtInSetPieces()).map.entities.find((e): e is Door => e.kind === 'door')!;
    /** Where the open leaf's far edge stands from its own wall's middle line, in the map: along the wall and across it. */
    const stands = (d: Door) => {
      const b = doorLeaves(d, 1)[0]!;
      return [b.center.x - d.position[0], b.center.z - d.position[2]];
    };
    const [a, b] = [doorOf(made), doorOf({ ...made, setPieces: [{ ...p, mirror: true }] })];
    expect(b.parts).toEqual({ hinge: 'left' });
    const [sa, sb] = [stands(a), stands(b)];
    expect(sb[0]).toBeCloseTo(-sa[0]!, 6);
    expect(sb[1]).toBeCloseTo(sa[1]!, 6);
    // One on its own too, and twice mirrored it is itself.
    const own = door('utility', { position: [3, 0, 5], yaw: 0.6, parts: { number: '9' } });
    for (const across of ['eastWest', 'northSouth'] as const) {
      const m: MirrorPlane = { across, at: [0, 0] };
      const once = mirrorEntity(own, m) as Door;
      expect(once.parts).toEqual({ number: '9', hinge: 'left' });
      expect((mirrorEntity(once, m) as Door).parts).toEqual({ number: '9' });
    }
    expect((mirrorEntity(door('gym'), { across: 'eastWest', at: [0, 0] }) as Door).parts).toBeUndefined();
  });

  it('in play its body turns with it: at an angle half open, across the doorway again once shut', () => {
    const doc: MapDocument = { ...blank(), entities: [door('dorm')] };
    const physics = new PhysicsWorld([]);
    const bodies = new ScenarioBodies(physics, doc);
    // (A shot's way: on its way or open, a leaf that swings stops shots, not bodies.)
    const reach = (x: number) => physics.raycastHit({ x, y: 1.2, z: -3 }, { x: 0, y: 0, z: 1 }, 6)?.dist ?? null;
    const shut = [-0.8, 0, 0.8].map(reach);
    for (const r of shut) expect(r).toBeCloseTo(3 - 0.04, 3);
    bodies.setDoorOpen(0, 0.5);
    physics.commit();
    // (45 degrees about the hinge at x 0.94, to +z: the leaf's near face there.)
    expect(reach(0.44)!).toBeCloseTo(3 + 0.5 - 0.04 * Math.SQRT2, 2);
    expect(reach(-0.8)).toBeNull();
    bodies.setDoorOpen(0, 0);
    physics.commit();
    expect([-0.8, 0, 0.8].map(reach)).toEqual(shut);
    physics.free();
  });
});

describe('map format v82', () => {
  it('a v81 map opens as it was, field for field, its doors too', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(82);
    const older = DOOR_STYLES.filter((s) => !(MADE_DOORS as readonly string[]).includes(s));
    const start = newMapDocument('Doors', new Date(0));
    const doc: MapDocument = { ...start, entities: [...start.entities, ...older.map((style, i) => door(style, { id: `door_${i}`, position: [i * 6, 0, 0], ...(i % 2 && style !== 'arched' ? { size: 'room' } : {}) }))] };
    const raw = { ...(JSON.parse(serializeMap(doc)) as Record<string, unknown>), formatVersion: 81 };
    expect(MIGRATIONS.get(81)!(raw)).toEqual(raw);
    const r = loadMap(raw, undefined, { forEditing: true });
    expect(r.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(r.ok && { ...(JSON.parse(serializeMap(r.map)) as object), formatVersion: 81 }).toEqual(raw);
  });

  it('a page that reads 81 is told to reload', () => {
    expect(mapFormatRefusal(82, 81)).toContain('This game runs a newer map format (v82; yours reads up to v81)');
    expect(mapFormatRefusal(81, 82)).toBeNull();
  });

  it('a loose door turned to a quarter stands exactly on it, so it is no slanted door; another turn is kept', () => {
    for (const [facing, yaw] of [[90, Math.PI / 2], [-90, -Math.PI / 2], [45, 0.785]] as const) {
      const m = new MapActions(newMapDocument('turned', new Date(0)));
      m.step({ op: 'place', pick: 'scenario:door', x: 4, z: 4, facing, door: { kind: 'dorm' } });
      const d = m.doc.entities.find((e): e is Door => e.kind === 'door')!;
      expect(d.yaw).toBe(yaw);
      expect(offGrid(d.yaw)).toBe(facing === 45);
    }
  });
});
