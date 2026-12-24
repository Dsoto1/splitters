import { describe, expect, it } from 'vitest';
import { BOMB_CARRIED, BOMB_DROPPED, BOMB_PLANTED, BT_OBJ_ACTIVE, BT_OBJ_DONE, FLAG_CARRIED, FLAG_HOME, HOSTAGE_FOLLOWING, HOSTAGE_RESCUED, HOSTAGE_WAITING, type MapDocument, type ModeSnapshot } from '@tiletrigger/shared';
import { clearOf, sharedMarks, spreadApart } from '../src/game/sharedMap.ts';

/** The map three players share shows only what either side sees marked (docs/design/2026-12-24-hud-three.md). */
const at = (kind: string, x: number, more = {}) => ({ kind, position: [x, 0, x + 1], ...more });
const marks = (md: Record<string, unknown>, entities: unknown[] = [], flagHomes = new Map<number, [number, number]>()) =>
  sharedMarks({ md: { ts: [0, 0], ...md } as unknown as ModeSnapshot, map: { entities } as unknown as MapDocument, colors: ['#a', '#b'], flagHomes }).map((m) => `${m.label}${m.x},${m.z}`);

describe('the shared map', () => {
  it('hostages: the ones waiting, not one being led or saved', () => {
    expect(marks({ hg: [[1, 0, 2, 0, HOSTAGE_WAITING, -1], [3, 0, 4, 0, HOSTAGE_FOLLOWING, 2], [5, 0, 6, 0, HOSTAGE_RESCUED, -1]] })).toEqual(['H1,2']);
  });
  it('bomb: the sites; the bomb itself only once planted', () => {
    const sites = [at('bombsite', 10, { label: 'A' }), at('bombsite', 20, { label: 'B' })];
    for (const state of [BOMB_CARRIED, BOMB_DROPPED]) expect(marks({ bm: [state, 7, 0, 8, 1, 0, -1, -1, -1] }, sites)).toEqual(['A10,11', 'B20,21']);
    expect(marks({ bm: [BOMB_PLANTED, 7, 0, 8, -1, 30, -1, -1, 0] }, sites)).toEqual(['✱7,8']);
  });
  it('flags: both bases and a flag that is away, whoever carries it', () => {
    const homes = new Map<number, [number, number]>([[0, [1, 1]], [1, [9, 9]]]);
    expect(marks({ fl: [[0, FLAG_HOME, 1, 0, 1, -1, 0], [1, FLAG_CARRIED, 4, 0, 5, 0, 0]] }, [], homes)).toEqual(['⌂1,1', '⌂9,9', '⚑4,5']);
  });
  it('the hill, and the objectives in play; nothing in a mode without any', () => {
    expect(marks({ hl: [0, -1, 0] }, [at('hill', 3)])).toEqual(['▲3,4']);
    expect(marks({ bo: [[0, BT_OBJ_ACTIVE, 0, 0, -1], [1, BT_OBJ_DONE, 0, 0, -1]] }, [at('objective', 3, { label: 'A', objective: 'zone' }), at('objective', 5, { label: 'B', objective: 'zone' })])).toEqual(['A3,4']);
    expect(marks({})).toEqual([]);
  });
  it('players on one spot are moved just far enough apart, the others stay', () => {
    const p = [{ x: 50, y: 50 }, { x: 50, y: 50 }, { x: 52, y: 51 }, { x: 200, y: 50 }];
    spreadApart(p, 26);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(Math.hypot(p[i]!.x - p[j]!.x, p[i]!.y - p[j]!.y)).toBeGreaterThan(25);
    expect(p[3]).toEqual({ x: 200, y: 50 });
    for (const q of p.slice(0, 3)) expect(Math.hypot(q.x - 50, q.y - 50)).toBeLessThan(32);
  });
  it('a mark under an arrow stands beside it, clear of the others; one in the open stays', () => {
    expect(clearOf({ x: 90, y: 90 }, [{ x: 50, y: 50 }], 26)).toEqual({ x: 90, y: 90 });
    expect(clearOf({ x: 50, y: 50 }, [{ x: 50, y: 50 }], 26)).toEqual({ x: 50, y: 24 });
    const three = [{ x: 50, y: 50 }, { x: 24, y: 50 }, { x: 76, y: 50 }];
    const m = clearOf({ x: 50, y: 50 }, three, 26);
    for (const a of three) expect(Math.hypot(a.x - m.x, a.y - m.y)).toBeGreaterThan(25.9);
  });
});
