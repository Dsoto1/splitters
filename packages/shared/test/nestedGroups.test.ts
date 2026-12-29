// Groups in groups, and what furnished a room (NEXT-FORMAT 3; docs/MAPMAKER_BLOCKS.md 3.2, landing 8).
import { describe, expect, it } from 'vitest';
import {
  anyRoomAt,
  applyCommand,
  clearDressingCommand,
  copySelection,
  deleteCommand,
  dressBuiltRoomCommand,
  dressedAs,
  dressedIn,
  duplicateCommand,
  groupCommand,
  groupsIn,
  groupThings,
  groupTree,
  invertCommand,
  loadMap,
  MAX_MAP_GROUPS,
  moveCommand,
  outlineEntries,
  outlineRows,
  outerGroupOf,
  pasteCommand,
  putGroupCommand,
  rotateCommand,
  roomCommand,
  selectedGroups,
  selectionGroup,
  selectionOf,
  serializeMap,
  ungroupCommand,
  validateMap,
  withCopiedGroups,
  withGroups,
  withGroupsTidied,
  type AnyRoom,
  type EditCommand,
  type MapDocument,
  type MapGroup,
  type Selection,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const box = (id: string, x: number) => ({ id, kind: 'prop' as const, model: 'kit.crate.wood', position: [x, 0, 0] as [number, number, number], yaw: 0, scale: 1, tint: null, solid: true });
/** Eight crates in a row, `aaaa` to `hhhh`, with these groups. */
const row = (groups?: MapGroup[]): MapDocument => {
  const doc = makeMap([{ id: 'room_far', tile: 'core.room', x: 0, y: 5, z: 0, rotation: 0 }], [[0, 0, 40]]);
  return { ...doc, entities: [...doc.entities, ...[...'abcdefgh'].map((c, i) => box(c.repeat(4), i * 3))], ...(groups ? { groups } : {}) } as MapDocument;
};
const sel = (...ids: string[]): Selection => ({ tiles: [], entities: ids });
const ok = <T extends object>(r: T | { error: string }): T => {
  if ('error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const cmd = (r: EditCommand | { command: EditCommand } | { error: string }): EditCommand => ('command' in ok(r) ? (r as { command: EditCommand }).command : (r as EditCommand));
/** (Undo puts a deleted thing back at the end of the list.) */
const inOrder = (doc: MapDocument): MapDocument => ({ ...doc, entities: [...doc.entities].sort((p, q) => (p.id < q.id ? -1 : 1)) });
/** An edit as MapMaker runs it, checked to undo to the very map it was made on. */
const run = (doc: MapDocument, r: EditCommand | { command: EditCommand } | { error: string }): MapDocument => {
  const c = withGroupsTidied(doc, cmd(r));
  const after = applyCommand(doc, c);
  expect(inOrder(applyCommand(after, invertCommand(c)))).toEqual(inOrder(doc));
  return after;
};
const reopen = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
};
/** A washroom (a sink row of two, a bin) in a wing with a crate: `wing` holds `room`, `room` holds `sinks`. */
const wing: MapGroup[] = [
  { id: 'sinks', name: 'Sinks', members: ['aaaa', 'bbbb'], in: 'room' },
  { id: 'room', name: 'Washroom', members: ['cccc'], in: 'wing' },
  { id: 'wing', name: 'Wing', members: ['dddd'] },
];

describe('groups in groups', () => {
  it('Group keeps the groups in it; a click picks the outermost; Ungroup opens one level at a time', () => {
    let doc = run(row(), groupCommand(row(), sel('aaaa', 'bbbb'), 'Sinks'));
    doc = run(doc, groupCommand(doc, withGroups(doc, sel('aaaa', 'cccc')), 'Washroom'));
    const [sinks, room] = doc.groups!;
    expect([sinks!.in, room!.in, room!.members]).toEqual([room!.id, undefined, ['cccc']]);
    expect(withGroups(doc, sel('bbbb')).entities.sort()).toEqual(['aaaa', 'bbbb', 'cccc']);
    expect(outerGroupOf(doc, 'bbbb')).toBe(room);
    expect(selectionGroup(doc, sel('aaaa', 'bbbb', 'cccc'))).toBe(room);
    expect(selectionGroup(doc, sel('aaaa', 'bbbb'))).toBe(sinks);
    expect(selectedGroups(doc, sel('aaaa', 'bbbb', 'cccc', 'dddd'))).toEqual([room]);
    expect('error' in groupCommand(doc, sel('aaaa', 'bbbb', 'cccc'))).toBe(true);
    // A group of groups alone.
    const two = run(doc, groupCommand(doc, sel('eeee', 'ffff')));
    const both = run(two, groupCommand(two, withGroups(two, sel('aaaa', 'eeee')), 'Hall'));
    expect(both.groups!.at(-1)).toMatchObject({ name: 'Hall', members: [] });
    expect(groupsIn(both, both.groups!.at(-1)!).map((g) => g.name)).toEqual(['Washroom', undefined]);
    expect(reopen(both).groups).toEqual(both.groups);
    // Opened again, a level at a time.
    const once = run(both, ungroupCommand(both, sel('aaaa', 'bbbb', 'cccc', 'eeee', 'ffff')));
    expect(once.groups!.map((g) => [g.name, g.in === undefined])).toEqual([['Sinks', false], ['Washroom', true], [undefined, true]]);
    const twice = run(once, ungroupCommand(once, sel('aaaa', 'bbbb', 'cccc')));
    expect(twice.groups!.map((g) => [g.name, g.in])).toEqual([['Sinks', undefined], [undefined, undefined]]);
  });

  it('a group gone moves what it held up to the one it lay in', () => {
    const doc = row(wing);
    // The middle one ungrouped, picked by itself (from the outliner).
    const open = run(doc, ungroupCommand(doc, sel('aaaa', 'bbbb', 'cccc')));
    expect(open.groups).toEqual([{ ...wing[0]!, in: 'wing' }, { ...wing[2]!, members: ['dddd', 'cccc'] }]);
    // Left with one group and nothing else, by deleting its bin: the same.
    const less = run(doc, deleteCommand(doc, sel('cccc')));
    expect(less.groups).toEqual([{ ...wing[0]!, in: 'wing' }, wing[2]]);
    // An outermost one: its groups are groups of their own.
    const top = run(less, ungroupCommand(less, sel('aaaa', 'bbbb', 'dddd')));
    expect(top.groups).toEqual([{ id: 'sinks', name: 'Sinks', members: ['aaaa', 'bbbb'] }]);
    // All its things deleted: nothing is left of the three.
    expect(run(doc, deleteCommand(doc, sel('aaaa', 'bbbb', 'cccc', 'dddd'))).groups).toBeUndefined();
  });

  it('a group goes into another and out again, never into itself, one inside it, or one that is not there', () => {
    const doc = row([...wing, { id: 'yard', name: 'Yard', members: ['eeee', 'ffff'] }]);
    const why = (id: string, into: string | null) => (putGroupCommand(doc, id, into) as { error: string }).error;
    expect(why('wing', 'wing')).toBe("“Wing” can't go into itself");
    expect(why('wing', 'sinks')).toBe("“Wing” can't go into “Sinks”, which lies in it");
    expect(why('room', 'nowhere')).toBe('no such group to put it into');
    expect(why('nowhere', 'room')).toBe('no such group');
    expect(why('wing', null)).toBe('“Wing” lies in no other group');
    const into = run(doc, putGroupCommand(doc, 'yard', 'sinks'));
    expect(groupThings(into, into.groups!.find((g) => g.id === 'wing')!).sort()).toEqual(['aaaa', 'bbbb', 'cccc', 'dddd', 'eeee', 'ffff']);
    const out = run(doc, putGroupCommand(doc, 'sinks', null));
    // (The washroom had only the bin left then: it goes, the bin to the wing.)
    expect(out.groups!.map((g) => [g.id, g.in, g.members])).toEqual([['sinks', undefined, ['aaaa', 'bbbb']], ['wing', undefined, ['dddd', 'cccc']], ['yard', undefined, ['eeee', 'ffff']]]);
  });

  it('copies get names of their own throughout, their links following: duplicated, and pasted into another map', () => {
    const doc = row(wing);
    const all = sel('aaaa', 'bbbb', 'cccc', 'dddd');
    const twice = applyCommand(doc, withCopiedGroups(doc, all, ok(duplicateCommand(doc, all))).command);
    const clip = JSON.parse(JSON.stringify(ok(copySelection(doc, all))));
    const pasted = applyCommand(row(), ok(pasteCommand(row(), clip, [0, 6], 0)).command);
    for (const [groups, had] of [[twice.groups!.slice(3), new Set(['sinks', 'room', 'wing'])], [pasted.groups!, new Set<string>()]] as const) {
      expect(groups.map((g) => g.name)).toEqual(['Sinks', 'Washroom', 'Wing']);
      expect(groups.map((g) => g.in)).toEqual([groups[1]!.id, groups[2]!.id, undefined]);
      expect(groups.some((g) => had.has(g.id))).toBe(false);
      expect(new Set(groups.map((g) => g.id)).size).toBe(3);
    }
    // A part of a group copied is no group; an inner one copied whole is, on its own.
    const inner = applyCommand(doc, withCopiedGroups(doc, sel('aaaa', 'bbbb', 'cccc'), ok(duplicateCommand(doc, sel('aaaa', 'bbbb', 'cccc')))).command);
    expect(inner.groups!.slice(3).map((g) => [g.name, g.in === undefined])).toEqual([['Sinks', false], ['Washroom', true]]);
  });

  it('a map holds 1,024 groups', () => {
    expect(MAX_MAP_GROUPS).toBe(1024);
    const deep: MapGroup[] = Array.from({ length: 1024 }, (_, i) => ({ id: `grp_${i}`, members: i === 1023 ? ['aaaa', 'bbbb'] : [], ...(i ? { in: `grp_${i - 1}` } : {}) }));
    const doc = row(deep);
    expect(reopen(doc).groups).toHaveLength(1024);
    expect(groupThings(doc, doc.groups![0]!)).toEqual(['aaaa', 'bbbb']);
    expect((groupCommand(doc, sel('cccc', 'dddd')) as { error: string }).error).toContain('1,024 groups, the most');
    expect(loadMap(serializeMap(row([...deep, { id: 'one_more', members: ['cccc', 'dddd'] }]))).ok).toBe(false);
  });
});

describe('links that lead nowhere, or round in a circle', () => {
  const wrong: MapGroup[] = [
    { id: 'lost', name: 'Lost', members: ['aaaa', 'bbbb'], in: 'gone' },
    { id: 'first', members: ['cccc'], in: 'third' },
    { id: 'second', members: ['dddd'], in: 'first' },
    { id: 'third', members: ['eeee'], in: 'second' },
    { id: 'self', members: ['ffff', 'gggg'], in: 'self' },
    { id: 'under', members: ['hhhh'], in: 'second' },
  ];

  it('are left out in the file’s order, the same every time, before anything walks the groups', () => {
    const { parent, broken } = groupTree(wrong);
    expect(broken.map((b) => [b.group.id, b.in, b.why])).toEqual([['lost', 'gone', 'missing'], ['first', 'third', 'circle'], ['self', 'self', 'circle']]);
    expect([...parent].map(([id, up]) => [id, up.id])).toEqual([['second', 'first'], ['third', 'second'], ['under', 'second']]);
    // Listed the other way round the circle opens at its then first group.
    expect(groupTree([...wrong].reverse()).broken.map((b) => b.group.id)).toEqual(['self', 'third', 'lost']);
    const doc = row(wrong);
    expect(withGroups(doc, sel('hhhh')).entities.sort()).toEqual(['cccc', 'dddd', 'eeee', 'hhhh']);
    expect(outerGroupOf(doc, 'eeee')!.id).toBe('first');
  });

  it('are warnings that name them; the map opens, plays, and is saved again as it came', () => {
    const doc = row(wrong);
    const said = validateMap(doc).filter((i) => i.code === 'group.link');
    expect(said.map((i) => [i.severity, i.targetId])).toEqual([['warning', 'lost'], ['warning', 'first'], ['warning', 'self']]);
    expect(said[0]!.message).toContain("group gone, which isn't in the map");
    expect(said[1]!.message).toContain('a circle');
    const played = loadMap(serializeMap(doc));
    expect(played.ok).toBe(true);
    const opened = reopen(doc);
    expect(opened.groups).toEqual(wrong);
    expect(serializeMap(reopen(opened))).toBe(serializeMap(opened));
    // Moving a crate, or deleting one of another group, leaves what was written alone; undo gives back all of it (`run`).
    expect(run(opened, moveCommand(opened, sel('aaaa'), 0, 0, 0.5)).groups).toEqual(wrong);
  });

  it('commands made on such a map work, and never write another', () => {
    const doc = row(wrong);
    const open = run(doc, ungroupCommand(doc, sel('cccc', 'dddd', 'eeee', 'hhhh')));
    expect(open.groups!.some((g) => g.id === 'first')).toBe(false);
    expect(groupTree(open.groups).broken.map((b) => b.group.id)).toEqual(['lost', 'self']);
    const up = run(doc, groupCommand(doc, withGroups(doc, sel('aaaa', 'ffff'))));
    expect(groupTree(up.groups).broken.map((b) => b.group.id)).toEqual(['first']);
  });

  it('an old save opens as ever, its groups the same', () => {
    const old = { ...row([{ id: 'base', name: 'Base', members: ['aaaa', 'bbbb'] }]), formatVersion: 79 };
    const r = loadMap(JSON.parse(JSON.stringify(old)), undefined, { forEditing: true });
    expect(r.ok && r.map.groups).toEqual([{ id: 'base', name: 'Base', members: ['aaaa', 'bbbb'] }]);
  });
});

describe('the outliner', () => {
  it('lists the groups first, each with those in it under it, and what they hold in all', () => {
    const doc = row([...wing, { id: 'other', members: ['eeee', 'ffff'] }]);
    const rows = outlineRows(outlineEntries(doc));
    expect(rows[0]).toMatchObject({ type: 'group', label: 'Groups', count: 4 });
    const groups = rows.flatMap((r) => (r.type === 'item' && r.entry.kind === 'group' ? [[r.entry.id, r.entry.name, r.entry.depth ?? 0]] : []));
    expect(groups).toEqual([['wing', 'Wing (4)', 0], ['room', 'Washroom (3)', 1], ['sinks', 'Sinks (2)', 2], ['other', 'Group (2)', 0]]);
    expect(outlineRows(outlineEntries(doc), { query: 'sinks' }).filter((r) => r.type === 'item')).toHaveLength(1);
    expect(outlineRows(outlineEntries(row())).some((r) => r.type === 'group' && r.label === 'Groups')).toBe(false);
  });

  it('a circle or a missing group in the file: every group once', () => {
    const doc = row([{ id: 'one', members: ['aaaa'], in: 'two' }, { id: 'two', members: ['bbbb'], in: 'one' }, { id: 'lost', members: ['cccc', 'dddd'], in: 'nowhere' }]);
    const ids = outlineEntries(doc).filter((e) => e.kind === 'group').map((e) => e.id);
    expect(ids).toEqual(['one', 'two', 'lost']);
  });
});

describe('what furnished a room', () => {
  const house = (() => {
    const bare = makeMap([{ id: 'room_far', tile: 'core.room', x: 5, y: 5, z: 0, rotation: 0 }], [[40, 0, 40]]);
    return applyCommand(bare, ok(roomCommand(bare, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0)).command);
  })();
  const roomOf = (doc: MapDocument) => anyRoomAt(doc, { x: 2, y: 0, z: 2 }) as AnyRoom;
  const dressed = (doc: MapDocument, type: 'office' | 'kitchen', roll = 0) => run(doc, dressBuiltRoomCommand(doc, roomOf(doc), type, { density: 'full', roll }));

  it('is kept by the group Dress room makes: known after a save, taken over by the next, gone with Clear', () => {
    const doc = dressed(house, 'office', 3);
    const [g] = doc.groups!;
    const { size } = g!.from!;
    expect(g).toMatchObject({ name: 'Office', from: { room: 'office', density: 'full', roll: 3, yaw: 0 } });
    expect(size[0]).toBeGreaterThan(6);
    expect(g!.members).toEqual(dressedIn(doc, roomOf(doc)).map((e) => e.id));
    const again = reopen(doc);
    expect(dressedAs(again, roomOf(again))).toMatchObject({ type: 'office', density: 'full', roll: 3, own: false });
    // Dressed again: the same group, in the same place, under the name you gave it.
    const mine = { ...doc, groups: [{ ...g!, name: "The dean's", in: 'wing' }, { id: 'wing', members: [doc.entities[0]!.id] }] } as MapDocument;
    const next = dressed(mine, 'kitchen');
    expect(next.groups![0]).toMatchObject({ id: g!.id, name: "The dean's", in: 'wing', from: { room: 'kitchen', density: 'full' } });
    expect(dressed(doc, 'kitchen').groups![0]!.name).toBe('Kitchen');
    expect(run(doc, clearDressingCommand(doc, roomOf(doc))).groups).toBeUndefined();
  });

  it('goes with its things moved or turned as one; one moved by hand makes it the room’s own', () => {
    const doc = dressed(house, 'office');
    const [g] = doc.groups!;
    const all = withGroups(doc, sel(g!.members[0]!));
    const moved = run(doc, moveCommand(doc, all, 5, 0, 0)).groups![0]!;
    expect([moved.own, moved.from!.at[0] - g!.from!.at[0], moved.from!.at[2]]).toEqual([undefined, 40, g!.from!.at[2]]);
    const turned = run(doc, rotateCommand(doc, all)).groups![0]!;
    expect(turned.own).toBeUndefined();
    expect(Math.abs(turned.from!.yaw)).toBeCloseTo(Math.PI / 2, 3);
    const nudged = run(doc, moveCommand(doc, sel(g!.members[0]!), 0.5, 0, 0));
    expect(nudged.groups![0]).toEqual({ ...g, own: true });
    expect(dressedAs(nudged, roomOf(nudged))!.own).toBe(true);
    // Deleting one, too; and something else on the map moved is none of it.
    expect(run(doc, deleteCommand(doc, sel(g!.members[0]!))).groups![0]).toMatchObject({ own: true, from: g!.from });
    expect(run(doc, moveCommand(doc, sel(doc.entities[0]!.id), 1, 0, 0)).groups![0]).toBe(g);
  });

  it('a copy says it of its own room', () => {
    const doc = dressed(house, 'office');
    const [g] = doc.groups!;
    const all = selectionOf(doc, g!.members);
    const r = ok(duplicateCommand(doc, all));
    const twin = applyCommand(doc, withCopiedGroups(doc, all, r).command).groups![1]!;
    const first = (d: MapDocument, id: string) => d.entities.find((e) => e.id === id)!.position;
    const after = applyCommand(doc, r.command);
    const by = first(after, twin.members[0]!)[0] - first(doc, g!.members[0]!)[0];
    expect(twin.own).toBeUndefined();
    expect(twin.from!.at[0] - g!.from!.at[0]).toBeCloseTo(by, 3);
  });
});
