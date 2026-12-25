// RAIL-LIGHT (owner, 2026-12-25: "Keep bot vision and behavior unchanged"): a weapon's Rail Light lights the world on the
// players' pages (client game/railLight.ts). The match and its bots know nothing of it.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, buildMapGeometry, getWeapon, initPhysics, weaponCode } from '../src/index.ts';
import { BotFiller, Match, initNavigation } from '../src/match.ts';
import { attachmentMods } from '../src/sim/attachments.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** What every fighter does, tick for tick, over `seconds` of a match against four bots, the player's rifle with these picks. */
function played(picks: Record<string, string>, seconds = 20): string[] {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const match = new Match(makeMap(tiles, [[0, 0, 4], [8, 0, 4], [30, 0, 20], [30, 0, 4]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 60, scoreLimit: 0 }, 7);
  const me = match.addHuman('A')!;
  match.setOptics(me.slot, picks);
  new BotFiller(match, BOT_DIFFICULTIES.hard, { botSet: null }).rebalance(5);
  const def = getWeapon('core.rifle');
  const out: string[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    if (me.alive && me.current !== weaponCode(def)) {
      me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
      me.current = weaponCode(def);
    }
    // Up and down before them, the light sweeping over them.
    match.queueInputs(me.slot, [{ seq: t + 1, buttons: 0, forward: Math.sin(t / 50) > 0 ? 1 : -1, right: 0, yaw: Math.sin(t / 40), pitch: 0 }]);
    match.step();
    out.push(match.combatants().map((c) => [c.slot, c.alive, c.health, c.yaw, c.pitch, c.current, c.move.pos.x, c.move.pos.y, c.move.pos.z, c.kills].join(' ')).join('|'));
  }
  match.destroy();
  return out;
}

describe('RAIL-LIGHT: what its rays meet', () => {
  it('how far it is, which way it faces, and whether it is furniture; nothing within reach is nothing', () => {
    const map = makeMap([]);
    map.entities.push(
      { id: 'bench', kind: 'prop', model: 'prop.stall_bench', position: [0, 0, 6], yaw: 0, scale: 1, solid: true, tint: null },
      { id: 'wall', kind: 'block', position: [3, 0, 8], size: [2, 3, 1], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 },
    );
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const at = (x: number, max = 20) => {
      const on = { x: 0, y: 0, z: 0, prop: undefined as boolean | undefined };
      const dist = physics.sightDistance({ x, y: 0.4, z: 0 }, { x: 0, y: 0, z: 1 }, max, on);
      expect(physics.sightDistance({ x, y: 0.4, z: 0 }, { x: 0, y: 0, z: 1 }, max)).toBe(dist);
      return { dist, ...on };
    };
    expect(at(0)).toMatchObject({ prop: true, z: -1 });
    expect(at(0).dist).toBeCloseTo(6 - 3.335 / 2, 2);
    expect(at(3)).toMatchObject({ prop: false, z: -1 });
    expect(at(3).dist).toBeCloseTo(7.5, 3);
    expect(at(3, 5).dist).toBeNull();
    physics.free();
  });
});

describe('RAIL-LIGHT: bots do not notice it', () => {
  it('the same match with and without one on the player\'s rifle: everyone does the same in every tick', () => {
    const dark = played({});
    // (The bots fight in it: else the same would say nothing.)
    expect(new Set(dark.map((t) => t.split('|').slice(1).map((c) => c.split(' ')[6]).join())).size).toBeGreaterThan(600);
    expect(dark.at(-1)!.split('|').some((c) => Number(c.split(' ')[9]) > 0)).toBe(true);
    expect(played({ 'core.rifle-sr': 'raillight' })).toEqual(dark);
    expect(attachmentMods('core.rifle', { 'core.rifle-sr': 'raillight' })).toEqual({});
  });

  it('no file of theirs speaks of it', () => {
    const dir = fileURLToPath(new URL('../src/bots/', import.meta.url));
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(10);
    expect(files.filter((f) => /rail_?light|railLight|flashlight/i.test(readFileSync(dir + f, 'utf8')))).toEqual([]);
  });
});
