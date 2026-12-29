// A hill whose middle nobody can stand on (a monument, a pillar): its keepers take places round it (bots/brain.ts
// watchSpot, sim/modes/koth.ts botGoal), as they do on a clear hill.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_KOTH_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, loadMap, type MapDocument, type MapEntity } from '../src/index.ts';
import { KothMode, Match, initNavigation, onHill, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const MID = { x: 10, z: 12 };
const dist = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);

/** A yard with a hill of 6 m; `pillar`: a solid block of that width stands on its middle. */
function hold(pillar: number, seed: number) {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = -1; x < 6; x++) for (let z = -1; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [[0, 0, 4], [0, 0, 16], [40, 0, 4], [40, 0, 16]]);
  doc.metadata.supportedModes = ['core.koth'];
  doc.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = DEFAULT_TEAMS[i < 2 ? 0 : 1]!.id;
  });
  doc.entities.push({ id: 'hill', kind: 'hill', position: [MID.x, 0, MID.z], radius: 6 } as MapEntity);
  if (pillar) doc.entities.push({ id: 'pillar', kind: 'block', position: [MID.x, 0, MID.z], size: [pillar, 5, pillar], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapEntity);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const match = new Match(r.map, { ...DEFAULT_KOTH_RULES, scoreLimit: 0, timeLimitSeconds: 0, hillSeconds: 600 }, seed);
  // Three keepers of one side (each slot has its own radius), nobody to fight.
  const bots = [0, 1, 2].map((i) => match.addBot(`keeper${i}`, { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: DEFAULT_TEAMS[0]!.id })! as Combatant);
  const koth = match.mode as KothMode;
  const spots = bots.map(() => new Set<string>());
  let middle = 0;
  let onIt = 0;
  let watched = 0;
  const from = 12 * TICK_RATE;
  for (let t = 0; t < 40 * TICK_RATE; t++) {
    match.step();
    if (t < from) continue;
    bots.forEach((b, i) => {
      if (onHill(koth.hill, b.move.pos)) onIt++;
      const w = (b.bot! as unknown as { watch: { spot: { x: number; z: number } } | null }).watch;
      if (!w) return;
      watched++;
      spots[i]!.add(`${w.spot.x.toFixed(1)},${w.spot.z.toFixed(1)}`);
      if (dist(w.spot, MID) < pillar / 2) middle++;
    });
  }
  const n = bots.length * 28 * TICK_RATE;
  match.destroy();
  return { places: spots.map((s) => s.size), middle, on: onIt / n, watched: watched / n };
}

describe('holding a hill with something solid on its middle', () => {
  for (const pillar of [0, 1.5, 3.4])
    it(`${pillar ? `a pillar ${pillar} m wide` : 'a clear hill'}: every keeper watches from places it can stand on, and changes them`, () => {
      for (const seed of [1, 2]) {
        const r = hold(pillar, seed);
        expect(r.middle, 'ticks wanting to stand in the pillar').toBe(0);
        expect(Math.min(...r.places), `places of each keeper: ${r.places.join(', ')}`).toBeGreaterThanOrEqual(2);
        expect(r.on, 'share of the time on the hill').toBeGreaterThan(0.95);
        expect(r.watched, 'share of the time at its watch').toBeGreaterThan(0.95);
      }
    }, 60_000);
});
