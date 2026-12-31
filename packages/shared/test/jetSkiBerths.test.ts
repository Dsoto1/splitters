// Norman Shores' jet skis (docs/map-briefs/norman_shores/steps-1-jet-skis.json): moored in the corner between jetty, boathouse and
// shore, a bot whose way led past the jetty drove against it and got off into the lake. They lie at the boathouses' gates now.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_ELIM_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';

let map: MapDocument;
beforeAll(async () => {
  await initPhysics();
  await initNavigation();
  const read = loadMap(readFileSync(new URL('../../../maps/norman_shores.json', import.meta.url), 'utf8'));
  if (!read.ok) throw new Error("Norman Shores doesn't load");
  map = read.map;
});

type Ski = { pos: { x: number; y: number; z: number } };
const insides = (m: Match) => m as unknown as { mounts: Ski[]; enterMount(c: Combatant): boolean; mode: { botGoal: unknown; host: { teams: { id: string }[] } } };
/** The six at the boathouses: where each lies, and which way the lake is (+1: towards greater x). */
const BERTHS = [['mount_376', 1], ['mount_378', 1], ['mount_380', 1], ['mount_382', -1], ['mount_384', -1], ['mount_386', -1]] as const;

/** A match with one bot at the ski, its goal far up or down the lake. */
function aboard(id: string, from: (x: number, y: number, z: number) => [number, number, number], goalZ: number) {
  const [x, y, z] = (map.entities.find((e) => e.id === id) as { position: [number, number, number] }).position;
  const match = new Match(map, { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0, timeLimitSeconds: 0 }, 1);
  const bot = match.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true, { team: insides(match).mode.host.teams[0]!.id })!;
  for (let t = 0; t < 30 && !bot.alive; t++) match.step();
  const { mounts, enterMount, mode } = insides(match);
  mode.botGoal = () => ({ pos: { x: 0, y: 0.4, z: goalZ }, radius: 4, push: true });
  const ski = mounts.reduce((a, b) => (Math.hypot(b.pos.x - x, b.pos.z - z) < Math.hypot(a.pos.x - x, a.pos.z - z) ? b : a));
  const [px, py, pz] = from(x, y, z);
  bot.move = { pos: { x: px, y: py, z: pz }, velY: 0, grounded: true } as Combatant['move'];
  return { match, ski, home: { x, z }, on: enterMount.call(match, bot) };
}

describe("Norman Shores' jet skis", () => {
  it.each(BERTHS)('%s: one steps aboard from the boathouse floor', (id, lake) => {
    // The floor ends 1.8 m from the ski's middle, level with y = 0; one stands with a body's half width on it.
    expect(aboard(id, (x, _y, z) => [x - lake * 2.2, 0, z], 0).on).toBe(true);
  });

  it.each(BERTHS)('%s: a bot at the wheel gets away from the berth, up the lake and down', (id) => {
    for (const goalZ of [-120, 120]) {
      const { match, ski, home, on } = aboard(id, (x, y, z) => [x, y + 1, z], goalZ);
      expect(on).toBe(true);
      let far = 0;
      for (let t = 0; t < 8 * TICK_RATE && far < 15; t++) {
        match.step();
        far = Math.max(far, Math.hypot(ski.pos.x - home.x, ski.pos.z - home.z));
      }
      expect(far, `towards z ${goalZ}`).toBeGreaterThanOrEqual(15);
    }
  });
});
