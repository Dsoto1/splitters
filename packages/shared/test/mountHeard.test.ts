import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_FIRE, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, MOUNT_DEFS, TICK_RATE, initPhysics, loadMap, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, initNavigation, type Combatant, type NoiseView } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * MOUNT-EAR (2026-12-23): a bot heard no gun fired from high over the floor (a tank's, a hauler's roof rockets) at any
 * distance, and a vehicle's own hull counted as a wall between its gun and the ear. Every mounted gun is heard over its
 * range, as a gun in hand is, from every side of what it is on; a real wall between still cuts it short.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Inside {
  noises: NoiseView[];
  mounts: { alive: boolean; seats: (number | null)[]; pos: { x: number; y: number; z: number } }[];
}
type Brain = { yaw: number; pitch: number; heard: { pos: { x: number; y: number; z: number } } | null; heardNews: { pos: { x: number; y: number; z: number } } | null };

/** One pull of the trigger from `seat` of `model`, `x` m from a bot that looks away; `yaw`: how the mount stands (its front toward the bot, or its back). */
function fired(model: string, seat: number, x: number, o: { front?: boolean; wall?: boolean } = {}): { range: number; up: number; heard: { x: number; y: number; z: number } | null } {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let i = -1; i < 11; i++) for (let j = -1; j < 3; j++) tiles.push({ id: `y${i}_${j}`, tile: 'core.yard', x: i, y: j, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 12], [x, 0, 12]]);
  if (o.wall) map.entities.push({ id: 'wall', kind: 'block', position: [x / 2, 0, 12], size: [0.5, 7, 28], yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null } as unknown as MapEntity);
  map.entities.push({ id: 'mount', kind: 'mount', model, position: [x, 0, 12], yaw: ((o.front ? -1 : 1) * Math.PI) / 2, faction: null, respawnSeconds: null } as unknown as MapEntity);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const match = new Match(r.map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 1);
  const inside = match as unknown as Inside;
  const me = match.addHuman('me')!;
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, false)! as Combatant;
  const brain = bot.bot as unknown as Brain;
  inside.mounts[0]!.seats[seat] = me.slot;
  me.mount = { index: 0, seat };
  let noise: NoiseView | undefined;
  let heard: { x: number; y: number; z: number } | null = null;
  let at = -1;
  for (let t = 0; t < 30 + 3 * TICK_RATE && (at < 0 || t - at < 12); t++) {
    bot.move = { pos: { x: 0, y: 0, z: 12 }, velY: 0, grounded: true };
    brain.yaw = -Math.PI / 2;
    brain.pitch = 0;
    me.health = me.maxHealth;
    // (Aimed up and away from the bot, so nothing lands near it.)
    match.queueInputs(me.slot, [{ seq: t + 1, forward: 0, right: 0, yaw: Math.PI / 2, pitch: 0.5, buttons: t >= 30 && at < 0 ? BUTTON_FIRE : 0 }]);
    match.step();
    const n = inside.noises.find((k) => k.shot && k.by === me.slot);
    if (n && at < 0) {
      noise = n;
      at = t;
    }
    // (Its round's own blast is heard besides: only what comes with the shot counts here.)
    const h = brain.heard ?? brain.heardNews;
    if (at >= 0 && h) heard ??= { ...h.pos };
  }
  match.destroy();
  return { range: noise?.range ?? 0, up: noise?.pos.y ?? 0, heard };
}

/** Every seat with a gun, of every mount. */
const GUNS = Object.values(MOUNT_DEFS).flatMap((d) => d.seats.flatMap((s, seat) => (s.weapon ? [{ model: d.id, seat, gun: s.weapon }] : [])));

describe('bots hear a mounted gun', () => {
  for (const { model, seat, gun } of GUNS)
    it(`${gun} on the ${model} (seat ${seat}): inside its range from ahead and from behind, not outside`, () => {
      const { range, up } = fired(model, seat, 14);
      expect(range).toBeGreaterThan(0);
      // (A bot adds twice the height of the sound over its feet, and hears it to the edge of what is left.)
      const edge = range - 2 * up;
      for (const front of [true, false]) {
        for (const x of [14, 26, Math.floor(edge) - 4]) {
          const { heard } = fired(model, seat, x, { front });
          expect(heard, `${x} m, ${front ? 'ahead' : 'behind'}`).not.toBeNull();
          // (Roughly where it stands, on the ground there: what the bot goes to.)
          expect(Math.abs(heard!.x - x)).toBeLessThan(8);
          expect(Math.abs(heard!.y)).toBeLessThan(0.6);
        }
        expect(fired(model, seat, Math.ceil(edge) + 3, { front }).heard, `outside, ${front ? 'ahead' : 'behind'}`).toBeNull();
      }
    });

  it('a wall between still cuts it to 0.6 of its range, as for a gun in hand', () => {
    for (const [model, seat] of [['tank', 1], ['hauler', 1], ['gunship', 0], ['armored_rover', 2]] as const) {
      const { range, up } = fired(model, seat, 14);
      expect(fired(model, seat, Math.floor(range * 0.6 - 2 * up) - 2, { wall: true }).heard, model).not.toBeNull();
      expect(fired(model, seat, Math.ceil(range * 0.6 - 2 * up) + 3, { wall: true }).heard, model).toBeNull();
    }
  });
});
