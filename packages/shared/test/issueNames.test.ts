import { describe, expect, it } from 'vitest';
import { namedIssue, newMapDocument, outlineEntries, validateMap } from '../src/index.ts';

const names = new Map([
  ['spawn_0xjpfsq335', 'Spawn 1'],
  ['spawn_b', 'Spawn 2'],
  ['prop_9', 'Wardrobe'],
  ['zip-1', 'Zipline 3'],
]);

describe('validation messages in the outliner\'s words', () => {
  it('an id becomes the thing\'s name; the kind word before it is said once', () => {
    expect(namedIssue("spawn spawn_0xjpfsq335 is inside something solid: whoever spawns there can't move", names)).toBe("Spawn 1 is inside something solid: whoever spawns there can't move");
    expect(namedIssue('spawn spawn_b cannot be reached from spawn spawn_0xjpfsq335', names)).toBe('Spawn 2 cannot be reached from Spawn 1');
    expect(namedIssue('prop prop_9 uses unknown model "x"', names)).toBe('prop Wardrobe uses unknown model "x"');
    expect(namedIssue('zipline zip-1: the ground at its start is not walkable', names)).toBe('Zipline 3: the ground at its start is not walkable');
    expect(namedIssue('2 props float above the ground (worst: prop_9, 0.4 m)', names)).toBe('2 props float above the ground (worst: Wardrobe, 0.4 m)');
  });
  it('leaves an id in quotes, ids it does not know, and messages without ids', () => {
    expect(namedIssue('duplicate ID "spawn_b"', names)).toBe('duplicate ID "spawn_b"');
    expect(namedIssue('spawn spawn_zzz is not on walkable ground', names)).toBe('spawn spawn_zzz is not on walkable ground');
    expect(namedIssue('map has no spawn points', names)).toBe('map has no spawn points');
    expect(namedIssue('spawn spawn_b is odd', new Map())).toBe('spawn spawn_b is odd');
  });
  it('with a real map\'s outliner names: a spawn outside the boundary is named as the outliner names it', () => {
    const doc = newMapDocument('Names');
    const spawn = doc.entities.find((e) => e.kind === 'spawn')!;
    const far = { ...doc, bounds: { min: [-64, -64] as [number, number], max: [64, 64] as [number, number], style: 'invisible' as const, height: 8 }, entities: doc.entities.map((e) => (e.id === spawn.id ? { ...e, position: [9999, 0, 9999] as [number, number, number] } : e)) };
    const byId = new Map(outlineEntries(far).map((e) => [e.id, e.name]));
    const issue = validateMap(far).find((i) => i.code === 'bounds.outside')!;
    expect(issue.message).toContain(spawn.id);
    const shown = namedIssue(issue.message, byId);
    expect(shown).not.toContain(spawn.id);
    expect(shown).toMatch(/^Spawn 1 is outside the map boundary/);
  });
});
