// A ladder's head behind a rail (lane A's lead, 26 December 2026): on Express Lobby and Norman Shores 16 ladders have a balustrade or a rim between their head and
// the floor there. From below one climbs over it; from above nobody walks onto the rungs: one runs against the rail, hops it and flies past them. MapMaker's check names
// such a ladder. What it says is held against a body walking there in the game.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Match, initNavigation } from '../src/match.ts';
import { DEFAULT_RULES, builtInSetPieces, expandSetPieces, initPhysics, ladderAt, loadMap, mapLadders, railedLadders, validateMap, type MapDocument, type MapEntity } from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Tile = MapDocument['classicStructure']['tiles'][number];
const block = (id: string, position: [number, number, number], size: [number, number, number], yaw = 0): MapEntity =>
  ({ id, kind: 'block', position, size, yaw, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 }) as MapEntity;

/** An open yard, 24 m square, with a deck 4 m high on it (8 m wide, its edge at z 10) and a ladder up that edge at x 8, looking at -z; `more` on the deck. */
function deck(...more: MapEntity[]): MapDocument {
  const tiles: Tile[] = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `yard${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [[0, 0, 0], [16, 0, 0]]);
  doc.entities.push(block('deck', [8, 0, 13], [8, 4, 6]), { id: 'ladder_1', kind: 'ladder', position: [8, 0, 9.95], yaw: Math.PI, height: 4, width: 0.9 } as MapEntity, ...more);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
/** A rail along the deck's edge from x to x, so high. */
const rail = (id: string, x0: number, x1: number, high = 0.9): MapEntity => block(id, [(x0 + x1) / 2, 4, 10.1], [x1 - x0, high, 0.2]);
const said = (map: MapDocument) => validateMap(map).filter((i) => i.code === 'ladder.head_railed');

/** Whether the rungs take somebody who walks at the ladder from the deck. */
function getsOn(map: MapDocument): boolean {
  const m = new Match(map, { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const me = m.addHuman('p')!;
  m.step();
  me.move = { pos: { x: 8, y: 4.02, z: 11.6 }, velY: 0, grounded: true };
  let on = false;
  for (let i = 1; i <= 180 && !on; i++) {
    m.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw: Math.PI, pitch: -0.9, buttons: 0 }]);
    m.step();
    on = me.move.pos.y < 3.7 && !!ladderAt(mapLadders(map.entities), me.move.pos, true);
  }
  m.destroy();
  return on;
}

describe('a ladder whose head stands behind a rail', () => {
  it('is named, and nobody walks onto it from above', () => {
    const map = deck(rail('rail', 4, 12));
    expect(getsOn(map)).toBe(false);
    const [issue, ...rest] = said(map);
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({ severity: 'warning', targetId: 'ladder_1' });
    expect(issue!.message).toBe('ladder_1: rail stands between its head and the floor there, so nobody can step onto it from above; leave an opening 1.8 m wide in it at the ladder');
  });

  it('nothing is said with no rail, nor of one with an opening there, and the rungs take a walker', () => {
    for (const map of [deck(), deck(rail('left', 4, 7.1), rail('right', 8.9, 12))]) {
      expect(getsOn(map)).toBe(true);
      expect(said(map)).toEqual([]);
    }
  });

  it('an opening too narrow for a body is none; a kerb one walks over is no rail', () => {
    const narrow = deck(rail('left', 4, 7.7), rail('right', 8.3, 12));
    expect(getsOn(narrow)).toBe(false);
    expect(said(narrow)).toHaveLength(1);
    const kerb = deck(rail('kerb', 4, 12, 0.25));
    expect(getsOn(kerb)).toBe(true);
    expect(said(kerb)).toEqual([]);
  });

  it('a wall there is named too; what stands beside the way, or overhead, is not in it', () => {
    expect(said(deck(rail('wall', 4, 12, 3)))).toHaveLength(1);
    expect(said(deck(rail('beside', 4, 7), block('beam', [8, 6.2, 10.1], [8, 0.3, 0.2])))).toEqual([]);
  });

  it('with no floor behind its head nothing is said: a ladder up a mast', () => {
    const map = deck(rail('rail', 4, 12));
    expect(said({ ...map, entities: map.entities.filter((e) => e.id !== 'deck') })).toEqual([]);
  });

  it('on our own maps it names these, for their next rework, and no other', () => {
    const maps = new URL('../../../maps/', import.meta.url);
    const found: Record<string, number> = {};
    let ladders = 0;
    for (const f of readdirSync(maps).filter((n) => n.endsWith('.json'))) {
      const text = readFileSync(new URL(f, maps), 'utf8');
      if (!text.includes('"ladder"') && !text.includes('"setPieces"')) continue;
      const r = loadMap(text);
      if (!r.ok) throw new Error(f);
      const { map } = expandSetPieces(r.map, builtInSetPieces());
      ladders += map.entities.filter((e) => e.kind === 'ladder').length;
      const n = railedLadders(map).length;
      if (n) found[f] = n;
    }
    expect(ladders).toBeGreaterThan(100);
    // (A body walked at all 153 ladders on 27 December 2026: these 18 don't take it. Mended ones come off this list.)
    expect(found).toEqual({ 'express_lobby.json': 10, 'iron_maw.json': 2, 'norman_shores.json': 6 });
  }, 120_000);
});
