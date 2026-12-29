/**
 * The EMP Pulse Disruptor lies only where a map maker puts it: no weapon set, class, mode, character, mission or shipped
 * map hands it out, and having it in the game changes no match without it (docs/weapons/2026-12-26-emp-plan.md, step 3).
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { CORE_ITEMS, WEAPON_CATEGORIES, WEAPON_SET_DEFS, categoryItems, getItem, setCategoryPool, setMainGuns } from '../src/index.ts';

const EMP = 'core.emp';
const ITEM = 'core.weapon_emp';
const at = (path: string) => new URL(`../../../${path}`, import.meta.url);
const files = (dir: string): string[] => readdirSync(at(dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

afterAll(() => void vi.resetModules());

describe('nothing hands it out', () => {
  it('its pickup is there to be placed, and never rolled', () => {
    expect(getItem(ITEM)?.rolls).toBe(false);
    for (const c of WEAPON_CATEGORIES) expect(categoryItems(c).map((i) => i.id), c).not.toContain(ITEM);
  });

  it('no weapon set spawns with it or turns a pickup into it', () => {
    for (const set of Object.values(WEAPON_SET_DEFS)) {
      expect([...(set.spawn ?? []), ...(set.sniper ? [set.sniper] : []), ...(Array.isArray(set.weapons) ? set.weapons : [])], set.id).not.toContain(EMP);
      expect(setMainGuns(set).map((w) => w.id), set.id).not.toContain(EMP);
      for (const c of WEAPON_CATEGORIES) expect(setCategoryPool(set, c).map((i) => i.id), `${set.id} ${c}`).not.toContain(ITEM);
    }
  });

  it('no content that hands weapons out names it: classes, characters, NPCs, Roulette, missions, vehicles', () => {
    // Its own definition, and the tables that only say how it looks or sounds.
    const own = /^content\/(weapons\/emp|codes\.lock|pickups|optics|sight-fit|guns|guns\.lock|sounds|sonniss\.lock|provenance)\.json$/;
    const named = files('content').filter((f) => f.endsWith('.json') && !own.test(f) && /"core\.(weapon_)?emp"/.test(readFileSync(at(f), 'utf8')));
    expect(named).toEqual([]);
  });

  it('no shipped map places it', () => {
    const maps = files('maps').filter((f) => f.endsWith('.json'));
    expect(maps.length).toBeGreaterThan(50);
    expect(maps.filter((f) => /"core\.(weapon_)?emp"/.test(readFileSync(at(f), 'utf8')))).toEqual([]);
  });
});

/** Bot matches played on a fresh copy of the game, with the EMP or with it taken out of the tables: a hash of all they did. */
async function played(withEmp: boolean): Promise<Record<string, string>> {
  vi.resetModules();
  const { CORE_WEAPONS } = await import('../src/content/weapons.generated.ts');
  const items = (await import('../src/content/pickups.generated.ts')).CORE_ITEMS as unknown as { id: string }[];
  if (!withEmp) {
    delete (CORE_WEAPONS as Record<string, unknown>)[EMP];
    items.splice(items.findIndex((i) => i.id === ITEM), 1);
  }
  const I = await import('../src/index.ts');
  const M = await import('../src/match.ts');
  await Promise.all([I.initPhysics(), M.initNavigation()]);
  expect(I.CORE_ITEMS.some((i) => i.id === ITEM)).toBe(withEmp);
  const out: Record<string, string> = {};
  // Every weapon rolled again and again (Mixed bag, mixed pickups), a set's own guns, and one with turrets and vehicles.
  for (const [file, mode, weaponSet] of [['halcyon_station', 'core.tdm', 'mixed'], ['razor_edge', 'core.tdm', 'chaos'], ['saltmarsh_harbor', 'core.tdm', 'standard']] as const) {
    const loaded = I.loadMap(readFileSync(at(`maps/${file}.json`), 'utf8'));
    if (!loaded.ok) throw new Error(`${file} doesn't load`);
    const map = loaded.map;
    const m = new M.Match(map, { ...I.DEFAULT_RULES[mode], teamSizes: [4, 4], weaponSet, mixPickups: true, scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    new M.BotFiller(m).join('Host', 'core.dale', 8);
    const h = createHash('sha1');
    let taken = 0;
    for (let t = 0; t < 40 * I.TICK_RATE; t++) {
      const ev = m.step();
      taken += ev.filter((e) => e.e === 'pickup').length;
      h.update(JSON.stringify(ev));
    }
    expect(taken, `${file}: pickups taken`).toBeGreaterThan(3);
    h.update(JSON.stringify(m.combatants().map((c) => [c.slot, c.move.pos, c.yaw, c.health, [...c.weapons.keys()]])));
    out[`${file} ${mode} ${weaponSet}`] = h.digest('hex');
    m.destroy();
  }
  return out;
}

it('a match without it plays the same to the last number as if it did not exist', async () => {
  const withIt = await played(true);
  expect(await played(false)).toEqual(withIt);
  expect(new Set(Object.values(withIt)).size).toBe(3);
}, 240_000);
