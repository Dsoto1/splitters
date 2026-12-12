/**
 * Weapons as data (docs/CONTENT_SCALABILITY.md, "Weapons as data"): every weapon, throwable and class fully resolved
 * (definition, gunplayOf, network code) must stay exactly what it was before the tables moved to content/*.json.
 * The fixture was written from the hand-written tables, before the move; it is only rewritten on purpose:
 *   UPDATE_WEAPON_FIXTURE=1 pnpm vitest run packages/shared/test/weaponsData.test.ts
 * and the diff of test/fixtures/weapons-resolved.json then shows exactly what changed.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  CLASS_DEFS,
  CLASS_IDS,
  CORE_WEAPONS,
  DISPENSER,
  THROWABLES,
  THROWABLE_DEFS,
  WEAPONS_BY_SLOT,
  classFromSay,
  classIndex,
  classSay,
  gunplayOf,
  throwableWeaponId,
  weaponByCode,
  weaponCode,
} from '../src/index.ts';

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/weapons-resolved.json');

/** JSON that keeps -0 and drops undefined, so the comparison is exact. */
const norm = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) => (Object.is(x, -0) ? '-0' : x)));

function resolved() {
  return norm({
    weapons: Object.values(CORE_WEAPONS).map((def) => ({ code: weaponCode(def), id: def.id, def, gunplay: gunplayOf(def) })),
    bySlot: WEAPONS_BY_SLOT.map((w) => w.id),
    throwables: THROWABLES.map((kind, code) => ({ code, kind, weaponId: throwableWeaponId(kind), def: THROWABLE_DEFS[kind] })),
    classes: CLASS_IDS.map((id) => ({ code: classIndex(id), say: classSay(id), def: CLASS_DEFS[id] })),
    dispenser: DISPENSER,
  }) as {
    weapons: { code: number; id: string }[];
    throwables: { code: number; kind: string }[];
    classes: { code: number; say: number; def: { id: string } }[];
  };
}

describe('weapons as data: the resolved tables', () => {
  if (process.env.UPDATE_WEAPON_FIXTURE) {
    it('writes the fixture', () => {
      writeFileSync(FIXTURE, JSON.stringify(resolved(), null, 1) + '\n');
    });
    return;
  }

  it('deep-equal the fixture written before the move', () => {
    expect(existsSync(FIXTURE)).toBe(true);
    expect(resolved()).toEqual(JSON.parse(readFileSync(FIXTURE, 'utf8')));
  });

  it('keep the ability numbers that were constants in sim/classes.ts', () => {
    // SENTRY_REBUILD_SECONDS, DISPENSER, CLOAK_SECONDS, CLOAK_RECHARGE_SECONDS, OVERCHARGE_SECONDS, OVERCHARGE_HEALING.
    expect(norm(ABILITIES)).toEqual({
      sentry: { rebuildSeconds: 12, dispenser: { radius: 3.5, hps: 10, ammo: 0.25 } },
      cloak: { seconds: 9, rechargeSeconds: 10 },
      overcharge: { seconds: 6, healing: 300 },
    });
  });

  it('keep every network code (weapons, throwables, classes)', () => {
    const fx = JSON.parse(readFileSync(FIXTURE, 'utf8')) as ReturnType<typeof resolved>;
    for (const w of fx.weapons) {
      expect(weaponCode({ id: w.id }), w.id).toBe(w.code);
      expect(weaponByCode(w.code)?.id, String(w.code)).toBe(w.id);
    }
    for (const t of fx.throwables) expect(THROWABLES.indexOf(t.kind as (typeof THROWABLES)[number])).toBe(t.code);
    for (const c of fx.classes) {
      expect(classIndex(c.def.id as (typeof CLASS_IDS)[number])).toBe(c.code);
      expect(classFromSay(c.say)).toBe(c.def.id);
    }
  });
});

/**
 * What a weapon's description says it holds is what it holds (2026-12-11: the Heavy Revolver's said six, its cylinder
 * is five). The descriptions are the weapon files' `notes.description` (the armoury and the Weapon Manager show them).
 */
describe('weapon descriptions', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '../../../content/weapons');
  const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  const notes = readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'families.json')
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { id?: string; magazine?: number; notes?: { description?: string } })
    .filter((w) => w.id && w.notes?.description);

  it('the Heavy Revolver: five of them', () => {
    const revolver = notes.find((w) => w.id === 'core.revolver')!;
    expect(CORE_WEAPONS['core.revolver']!.magazine).toBe(5);
    expect(revolver.notes!.description).toContain('five of them');
    expect(revolver.notes!.description).not.toMatch(/\bsix\b/i);
  });

  it('a capacity a description states ("a six-shot…", "an eight-round…", "five of them") is the magazine', () => {
    let stated = 0;
    for (const w of notes) {
      for (const m of w.notes!.description!.matchAll(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|\d+)(?:-shot|-round| of them)\b/gi)) {
        const n = WORDS[m[1]!.toLowerCase()] ?? Number(m[1]);
        expect(n, `${w.id}: "${m[0]}"`).toBe(CORE_WEAPONS[w.id!]!.magazine);
        stated++;
      }
    }
    // (The Heavy Revolver, the M1 Garand and the Runebreaker at least.)
    expect(stated).toBeGreaterThanOrEqual(3);
  });
});
