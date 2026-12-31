// A thrown spear or disc is taken up by whoever comes within RETRIEVE_REACH of it and has a throw of it to spare
// (Match.retrieve). Bots go for one only where a body can: one stuck high in a wall they stood under (Sandfall Colosseum, 20 s).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { getWeapon, initPhysics, loadMap, rulesFromSetup, thrownSpec, weaponCode, type MapDocument, type Vec3 } from '../src/index.ts';
import { BotFiller, Match, initNavigation } from '../src/match.ts';
import { twoRooms } from './kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const SPEAR = 'core.spear';

const loaded = (doc: unknown): MapDocument => {
  const l = loadMap(doc as Any);
  if (!l.ok) throw new Error('map');
  return l.map;
};

/** One bot stood at `from`, a spear stuck at `at`: whether it goes for it and takes it, and how long it stands near it for nothing (s). */
function sendFor(map: MapDocument, from: Vec3, at: Vec3, o: { carries?: boolean; bare?: boolean } = {}): { went: boolean; took: boolean; under: number } {
  const { rules } = rulesFromSetup({ map: 'x', mode: 'core.tdm', bots: 1, teams: [1, 0], skill: 'normal', scoreLimit: 0, minutes: 30 } as Any, map);
  const m = new Match(map, rules, 1) as Any;
  new BotFiller(m).rebalance(1);
  while (m.phase !== 'playing') m.step();
  const c = [...m.combatants()].find((k: Any) => k.kind === 'bot') as Any;
  const def = getWeapon(SPEAR);
  if (o.bare) {
    c.weapons.clear();
    m.give(c, 'core.battle_axe');
    c.weapons.get(weaponCode(getWeapon('core.battle_axe'))).mag = 0;
  }
  if (o.carries !== false) {
    const gun = c.current;
    m.give(c, SPEAR);
    c.weapons.get(weaponCode(def)).mag = 0;
    c.current = gun;
  }
  m.pickups.length = 0;
  m.drops.length = 0;
  c.move = { pos: { ...from }, velY: 0, grounded: true };
  // (Infinity: in the first wall to the east.)
  if (at.x === Infinity) at = { ...at, x: 6 + m.physics.raycastHit({ x: 6, y: at.y, z: at.z }, { x: 1, y: 0, z: 0 }, 20).dist };
  m.projectiles.push({ id: 9999, owner: 99, by: c, side: null, spec: thrownSpec(def), weapon: SPEAR, pos: { ...at }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 60 * 60, age: 0, stuck: true });
  let under = 0;
  let went = false;
  for (let t = 0; t < 20 * 60; t++) {
    const p = { ...c.move.pos };
    m.step();
    went ||= c.bot.doing === 'pickup';
    if (!m.projectiles.some((q: Any) => q.id === 9999)) return { went, took: true, under };
    const q = c.move.pos;
    if (Math.hypot(q.x - at.x, q.z - at.z) < 1.6 && Math.hypot(q.x - p.x, q.z - p.z) < 0.01) under += 1 / 60;
  }
  return { went, took: false, under };
}

describe('a spear stuck where nobody reaches it', () => {
  it('1.9 m up the wall in Sandfall Colosseum: the bot does not stand under it', () => {
    const map = loaded(JSON.parse(readFileSync(fileURLToPath(new URL('../../../maps/sandfall_colosseum.json', import.meta.url)), 'utf8')));
    const r = sendFor(map, { x: -31, y: 0.05, z: -26 }, { x: -27.991, y: 1.9055, z: -24.184 });
    expect(r.took).toBe(false);
    expect(r.under).toBeLessThan(2);
  });

  // (The east wall of the plain test rooms, found by a line.)
  it.each([[0.4, true], [1, true], [1.4, true], [1.75, false], [2.4, false]])('%s m up a plain wall: taken %s', (y, took) => {
    const r = sendFor(loaded(twoRooms([])), { x: -3, y: 0.05, z: 0 }, { x: Infinity, y, z: 1 });
    expect(r.took).toBe(took);
    expect(r.under).toBeLessThan(2);
  });
});

describe('a spear lying within reach', () => {
  // (An axe with its barrel empty in hand, as in Sandfall Colosseum: a spear seems worth the walk, though
  // only somebody who has one can take it up. It stood before one there for 22 s.)
  it.each([[true, true], [false, false]])('a bot with a throw of it to spare: %s, goes for it and takes it: %s', (carries, took) => {
    for (const at of [{ x: 1, y: 0.1, z: 1 }, { x: Infinity, y: 0.6, z: 1 }, { x: Infinity, y: 1.3, z: -1 }]) {
      const r = sendFor(loaded(twoRooms([])), { x: -3, y: 0.05, z: 0 }, at, { carries, bare: true });
      expect(r.took, `at ${at.x}, ${at.y}`).toBe(took);
      expect(r.went, `at ${at.x}, ${at.y}`).toBe(took);
    }
  });
});
