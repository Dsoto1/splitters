// MapMaker step 1.5 (docs/STRUCTURE_DESIGNER.md sections 6 and 14): basements always sink, whatever the copy's ground.
// A copy left on the ground as made (Leave) or baked into it (Bake into the ground, which sets the copy to Leave)
// keeps its basement's ground cut, so nothing in play stands someone in the basement up on the ground over it: a bot
// in a big match moving coarsely over the terrain's height (Match.relaxedMove) stays on the basement's floor.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BOT_DIFFICULTIES,
  CORE_BOT_PROFILES,
  applyCommand,
  bakeGroundCommand,
  buildingDefinition,
  builtInSetPieces,
  initPhysics,
  loadMap,
  mapGroundBores,
  newMapDocument,
  newTerrain,
  placeStructureCommand,
  rulesForMode,
  serializeMap,
  type BuildingData,
  type MapDocument,
  type SetPieceDefinition,
} from '../src/index.ts';
import { BOT_FULL_RATE, Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};

/** A 3 × 2 bay ground storey with a door and a 2 × 2 bay basement under its west end (x −4 … 4, z −4 … 4 placed at 0, 0). */
const CELLAR: BuildingData = {
  roof: 'flat',
  storeys: [
    { z: -1, bays: ['0,0', '1,0', '0,1', '1,1'] },
    { z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '1,0:S': 'door' } },
  ],
};
const cellar = (): SetPieceDefinition => ({ ...buildingDefinition('local.cellar', 'Cellar', CELLAR), category: 'My structures' });

/** Flat ground 0.15 m under Ground (a new map's), one copy at the datum with `ground`, spawns out on the grass. */
function mapWith(ground: 'none' | 'fit'): MapDocument {
  const d = newMapDocument('Cellar');
  const spawns = [-30, -20, 20, 30].map((x, i) => ({ id: `spawn_${i}`, kind: 'spawn', position: [x, 0, 30], yaw: 0 }) as MapDocument['entities'][number]);
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: spawns, terrain: { ...newTerrain(96, 2), baseY: -0.15 }, setPieceDefs: [cellar()] };
  doc = applyCommand(doc, ok(placeStructureCommand(doc, doc.setPieceDefs![0]!, { x: 0, y: 0, rotation: 0, seat: { mode: 'free' }, ground, datum: 0 }, lib)).command);
  return doc;
}
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const baked = (): MapDocument => {
  const doc = mapWith('fit');
  return applyCommand(doc, ok(bakeGroundCommand(doc, doc.setPieces![0]!.id, lib)));
};

describe('basements always sink', () => {
  it('a Leave copy and a baked one keep the basement cut out of the ground', () => {
    for (const doc of [mapWith('none'), baked()]) {
      expect(doc.setPieces![0]!.ground).toBe('none');
      const cuts = mapGroundBores(played(doc)).cuts;
      // (The basement's cut first, then the ground storey's room: no ground crosses a room over the datum either.)
      expect(cuts).toHaveLength(2);
      expect(cuts[0]!.min.map((v) => Math.round(v * 100) / 100)).toEqual([-4, -4.55, -4]);
      expect(cuts[0]!.max.map((v) => Math.round(v * 100) / 100)).toEqual([4, -0.01, 4]);
    }
  });

  it('a bot standing in the basement of a Leave or baked copy, in a big match (coarse moves), stays on its floor', { timeout: 60_000 }, () => {
    for (const doc of [mapWith('none'), baked()]) {
      const map = played(doc);
      const match = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, botFill: 0 } as never, 7);
      // More bots than think every tick: a big match, where a bot standing still moves over the terrain's height.
      for (let i = 0; i <= BOT_FULL_RATE; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
      for (let k = 0; k < 30; k++) match.step();
      const bot = match.combatants().find((c) => c.alive)!;
      // In the basement's middle, on its floor (4 m under the datum), standing still.
      bot.move = { ...bot.move, pos: { x: 0, y: -4, z: 0 }, velY: 0, vx: 0, vz: 0, grounded: true };
      let high = -Infinity;
      for (let k = 0; k < 4; k++) {
        match.step();
        high = Math.max(high, bot.move.pos.y);
      }
      // Never up on the ground over it (0.15 m under the datum, in the ground storey's slab).
      expect(high, `the bot's feet reached ${high.toFixed(2)} m`).toBeLessThan(-3.5);
      match.destroy();
    }
  });
});
