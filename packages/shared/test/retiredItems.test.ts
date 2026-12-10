import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_ITEMS, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, RETIRED_ITEMS, applyCommand, initPhysics, isRetiredItem, issueFix, loadMap, validateMap, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { loadArena } from './helpers.ts';

/**
 * The flamethrower was taken out of the game (owner, 2026-12-09: removed, not replaced). Maps name a pickup's item by
 * id, so a map made before still names it (sim/items.ts RETIRED_ITEMS): it loads and plays as written, that pickup
 * giving nothing, and MapMaker's checks warn and remove them in one step.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function withFlamethrower(): MapDocument {
  const arena = loadArena();
  const at = arena.entities.find((e) => e.kind === 'spawn')!.position;
  const old = { id: 'pickup_old_flamer', kind: 'pickup', item: 'core.weapon_flamethrower', position: [at[0] + 2, at[1], at[2]], respawnSeconds: null } as MapEntity;
  return { ...arena, entities: [...arena.entities, old] };
}

describe('a retired pickup item (the flamethrower)', () => {
  it('is gone from the game: no weapon, no pickup', () => {
    expect(CORE_WEAPONS['core.flamethrower']).toBeUndefined();
    expect(CORE_ITEMS.some((i) => i.id === 'core.weapon_flamethrower')).toBe(false);
    expect(RETIRED_ITEMS['core.weapon_flamethrower']).toBe('Flamethrower');
    expect(isRetiredItem('core.weapon_flamethrower')).toBe(true);
    expect(isRetiredItem('core.weapon_rifle')).toBe(false);
  });

  it('a map that still places one loads and plays, the pickup giving nothing', () => {
    const r = loadMap(JSON.stringify(withFlamethrower()));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const told = r.issues.filter((i) => i.code === 'pickup.retired');
    expect(told.map((i) => [i.severity, i.targetId])).toEqual([['warning', 'pickup_old_flamer']]);
    expect(told[0]!.message).toMatch(/Flamethrower was taken out of the game/);
    expect(r.issues.some((i) => i.code === 'pickup.unknown')).toBe(false);
    const match = new Match(r.map, DEFAULT_DEATHMATCH_RULES, 1);
    match.addHuman('me');
    for (let i = 0; i < 5; i++) match.step();
    const ids = (match as unknown as { pickups: { id: string }[] }).pickups.map((p) => p.id);
    expect(ids).not.toContain('pickup_old_flamer');
  });

  it('an item that never existed is still refused', () => {
    const doc = withFlamethrower();
    const bad = { ...doc, entities: doc.entities.map((e) => (e.id === 'pickup_old_flamer' ? { ...e, item: 'core.weapon_unicorn' } : e)) } as MapDocument;
    expect(validateMap(bad).some((i) => i.code === 'pickup.unknown' && i.severity === 'error')).toBe(true);
  });

  it("MapMaker's fix removes them in one step", () => {
    const doc = withFlamethrower();
    const issue = validateMap(doc).find((i) => i.code === 'pickup.retired')!;
    const fix = issueFix(doc, issue)!;
    expect(fix.label).toBe('Remove them');
    const done = fix.run();
    expect('command' in done).toBe(true);
    if (!('command' in done)) return;
    const after = applyCommand(doc, done.command);
    expect(after.entities.some((e) => e.id === 'pickup_old_flamer')).toBe(false);
    expect(validateMap(after).some((i) => i.code === 'pickup.retired')).toBe(false);
  });
});
