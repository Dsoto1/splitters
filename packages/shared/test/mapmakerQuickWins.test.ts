// MapMaker phase 0 quick wins in shared code: level names, validation wording and the issues list's one-click fixes.
import { describe, expect, it } from 'vitest';
import { EditHistory, MapEntity, coreCatalog, isTileOptionTwin, setTileOptionCommand, tileOptionsOf, STAIR_HEADROOM, applyCommand, ghostHeadroom, issueFix, levelName, newMapDocument, validateMap, type MapDocument } from '../src/index.ts';

/** A 3 × 3 block of rooms at Ground, no spawns or pickups. */
function rooms(): MapDocument {
  const d = newMapDocument('Quick wins');
  const tiles = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `room_${x + 1}${y + 1}`, tile: 'core.room', x, y, z: 0, rotation: 0 as const });
  return { ...d, classicStructure: { ...d.classicStructure, tiles }, entities: [] };
}

describe('MapMaker phase 0 quick wins', () => {
  it('names levels as the level strip does (the outliner showed L1 for Ground)', () => {
    expect(levelName(0)).toBe('Ground');
    expect(levelName(2)).toBe('Level 2');
    expect(levelName(-1)).toBe('Basement');
    expect(levelName(-3)).toBe('Basement 3');
  });

  it('says "1 spawn point", not "1 spawn points"', () => {
    const d = rooms();
    const one = { ...d, entities: [{ id: 'spawn_1', kind: 'spawn', position: [0, 0, 0], yaw: 0, faction: null }] } as MapDocument;
    const msg = validateMap(one).find((i) => i.code === 'spawn.few')!.message;
    expect(msg).toMatch(/^1 spawn point for up to/);
  });

  it('fixes no spawns in one click: spawns spread out on the floors, clear overhead, as many as the players', () => {
    const d = rooms();
    const issue = validateMap(d).find((i) => i.code === 'spawn.none')!;
    const fix = issueFix(d, issue)!;
    expect(fix.label).toMatch(/^Add \d+ spawns spread out$/);
    const r = fix.run();
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(d, r.command);
    const spawns = after.entities.filter((e) => e.kind === 'spawn');
    expect(spawns.length).toBe(d.metadata.recommendedPlayers.max);
    for (const s of spawns) {
      expect(s.position[1]).toBe(0);
      expect(Math.abs(s.position[0])).toBeLessThanOrEqual(12);
      expect(Math.abs(s.position[2])).toBeLessThanOrEqual(12);
    }
    // Spread: no two closer than 3 m.
    for (let i = 0; i < spawns.length; i++) for (let j = i + 1; j < spawns.length; j++) expect(Math.hypot(spawns[i]!.position[0] - spawns[j]!.position[0], spawns[i]!.position[2] - spawns[j]!.position[2])).toBeGreaterThan(3);
    expect(validateMap(after).some((i) => i.code === 'spawn.none' || i.code === 'spawn.few')).toBe(false);
  });

  it('adds a health pickup where the fighting is', () => {
    const d = rooms();
    const issue = validateMap(d).find((i) => i.code === 'pickup.no_health')!;
    const r = issueFix(d, issue)!.run();
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(d, r.command);
    expect(after.entities.filter((e) => e.kind === 'pickup')).toHaveLength(1);
    expect(validateMap(after).some((i) => i.code === 'pickup.no_health')).toBe(false);
  });

  it('has no fix where there is no one answer', () => {
    expect(issueFix(rooms(), { code: 'tile.overlap', message: '' })).toBeNull();
  });

  it('measures a stair ghost\'s headroom live: clear in the open, red marks under a low slab', () => {
    const d0 = newMapDocument('Stairs');
    const d = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [] }, entities: [] } as MapDocument;
    expect(ghostHeadroom(d, 'core.stairs', 0, 0, 0, 0)).toBeNull();
    // No steps: nothing to say.
    expect(ghostHeadroom(d, 'core.room', 0, 0, 0, 0)).toBeNull();
    const low = { ...d, entities: [MapEntity.parse({ id: 'slab_low', kind: 'block', position: [0, 2.2, 0], size: [16, 0.3, 16] })] };
    const r = ghostHeadroom(low, 'core.stairs', 0, 0, 0, 0)!;
    expect(r.note.tone).toBe('warn');
    expect(r.note.text).toContain(STAIR_HEADROOM.toFixed(2));
    expect(r.low.length).toBeGreaterThan(0);
  });

  it('lists the undo history newest first, the last 20 steps', () => {
    const d = rooms();
    const h = new EditHistory(d);
    for (let i = 0; i < 25; i++) h.execute(`Step ${i}`, { kind: 'setTheme', before: h.doc.classicStructure.theme, after: i % 2 ? 'core.prototype' : 'core.castle' });
    const labels = h.undoLabels();
    expect(labels).toHaveLength(20);
    expect(labels[0]).toBe('Step 24');
    expect(labels[19]).toBe('Step 5');
  });

  it('folds the Stairwell copies into one tile with options; maps that name the old ids load as the Stairwell with them on', () => {
    const opts = tileOptionsOf('core.stairwell');
    expect(opts.map((o) => [o.option, o.label, o.on, o.onTile])).toEqual([
      ['openUnder', 'Open under', false, 'core.stairwell_open_under'],
      ['belowGround', 'Below ground', false, 'core.stairwell_basement'],
    ]);
    // Out of the palette: one Stairwell card.
    expect(isTileOptionTwin(coreCatalog.get('core.stairwell_open_under'))).toBe(true);
    expect(isTileOptionTwin(coreCatalog.get('core.stairwell_basement'))).toBe(true);
    expect(isTileOptionTwin(coreCatalog.get('core.stairwell'))).toBe(false);
    // An old map's open-under stairwell: the Stairwell with Open under on.
    expect(tileOptionsOf('core.stairwell_open_under').find((o) => o.option === 'openUnder')!.on).toBe(true);
    expect(tileOptionsOf('core.stairwell_basement').find((o) => o.option === 'belowGround')!.on).toBe(true);
    const d0 = newMapDocument('Stairs');
    const d = { ...d0, classicStructure: { ...d0.classicStructure, tiles: [{ id: 'stair_1', tile: 'core.stairwell', x: 0, y: 0, z: 0, rotation: 1 as const }] } };
    const cmd = setTileOptionCommand(d, ['stair_1'], 'openUnder', true);
    if ('error' in cmd) throw new Error(cmd.error);
    const t = applyCommand(d, cmd).classicStructure.tiles[0]!;
    expect(t.tile).toBe('core.stairwell_open_under');
    expect(t.rotation).toBe(1);
  });
});
