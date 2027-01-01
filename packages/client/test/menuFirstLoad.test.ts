import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The menu's first JS has a budget (tools/ci/bundle-budget.mjs, docs/LOADING.md "The budget"). These modules are on
// the menu's path; each keeps something the first menu screen doesn't need out of it. A static import that brings it
// back passes every other test and only shows as a red bundle budget in CI, so it is checked here, by the source.
const src = (path: string): string => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
/** The names a module imports statically from a specifier (`import { a, b as c } from '<from>'`). */
const staticNames = (code: string, from: string): string[] =>
  [...code.matchAll(/^import\s+(?!type\b)\{([^}]*)\}\s+from\s+'([^']+)';/gm)]
    .filter((m) => m[2] === from)
    .flatMap((m) => m[1]!.split(',').map((n) => n.trim().replace(/\s+as\s+.*/, '')))
    .filter((n) => n && !n.startsWith('type '));

describe("the menu's first load", () => {
  it('portraits read the weapon table through its loader (the table loads apart: weaponTableLoader.ts)', () => {
    const code = src('frontend/portraits.ts');
    expect(staticNames(code, '@tiletrigger/shared')).not.toContain('getWeapon');
    expect(code).toContain("from '../weaponTableLoader.ts'");
  });
});

describe("what the menu's setup brings with it", () => {
  /** Every file of the shared package `start` brings in by static imports, each with the one that brought it. */
  const brings = (start: string): Map<string, string> => {
    const root = new URL('../../shared/src/', import.meta.url);
    const from = new Map([[start, '']]);
    for (const file of from.keys()) {
      const code = readFileSync(new URL(file, root), 'utf8');
      for (const m of code.matchAll(/^(?:import|export)\s+(?!type\b)([^;'"]*?)\s*from\s+'(\.[^']+)';/gm)) {
        const names = /^\{([^}]*)\}$/.exec(m[1]!)?.[1]?.split(',').map((n) => n.trim()).filter(Boolean);
        if (names?.every((n) => n.startsWith('type '))) continue;
        const path = new URL(m[2]!, new URL(file, root)).href.slice(root.href.length);
        if (!from.has(path)) from.set(path, file);
      }
    }
    return from;
  };

  it('Match Setup and its variants reach neither the weapon table nor a mode that reads it', () => {
    for (const start of ['sim/matchSetup.ts', 'sim/setupVariants.ts']) {
      const from = brings(start);
      const way: string[] = [];
      for (let at = 'content/weapons.generated.ts'; from.has(at); at = from.get(at)!) way.push(at);
      expect(way, start).toEqual([]);
      expect(from.has('sim/rules.ts'), start).toBe(true); // (the walk did walk)
    }
  });
});

describe('the map library (localMaps.ts)', () => {
  it('main.ts loads it on demand, and the editing session lives with MapMaker', () => {
    const main = src('main.ts');
    expect(main).not.toMatch(/^import\s+(?!type\b).*from\s+'\.\/localMaps\.ts';/m);
    expect(main).toContain("import('./localMaps.ts')");
    expect(src('editorResume.ts')).not.toContain('editorSession');
  });
});

describe('the menu scene and the portraits', () => {
  it('main.ts fetches them with import() beside the engine (their characters and animation code stay out of the first JS)', () => {
    const code = src('main.ts');
    for (const path of ['./frontend/menuScene.ts', './frontend/portraits.ts']) {
      expect(code).not.toMatch(new RegExp(`^import\\s+(?!type\\b)[^;]*from '${path.replace(/\./g, '\\.')}';`, 'm'));
      expect(code).toContain(`import('${path}')`);
    }
  });
});

describe('the painted characters', () => {
  it('the menu starts with what Home needs of them; where each shows on the Characters page comes with that page', () => {
    for (const path of ['main.ts', 'frontend/frontEnd.ts', 'frontend/design/home.ts', 'frontend/design/parts.ts']) expect(src(path), path).not.toMatch(/^import\s[^;]*characterArt\.generated/m);
    expect(staticNames(src('frontend/frontEnd.ts'), './design/homeArt.generated.ts')).toEqual(['HOME_ART']);
    expect(staticNames(src('frontend/design/collection.ts'), './characterArt.generated.ts')).toEqual(['CHARACTER_ART']);
  });
});

describe('the environment BRDF table', () => {
  it('is a file of its own, not base64 in the menu chunk (content/brdf.ts)', () => {
    const code = src('content/brdf.ts');
    expect(code).toMatch(/from '\.\/envBrdfRgbd\.png\?url'/);
    expect(code).not.toContain('?inline');
  });
});

describe('mouse and stick settings (game/mousePrefs.ts)', () => {
  it("Options reads them without the match's input code", () => {
    expect(staticNames(src('frontend/frontEnd.ts'), '../game/input.ts')).toEqual([]);
  });

  it('input.ts re-exports the same functions, and they keep and clamp the settings', async () => {
    const prefs = await import('../src/game/mousePrefs.ts');
    const input = await import('../src/game/input.ts');
    expect(input.loadMousePrefs).toBe(prefs.loadMousePrefs);
    expect(input.saveMousePrefs).toBe(prefs.saveMousePrefs);
    const store = new Map<string, string>();
    const was = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } });
    try {
      expect(prefs.loadMousePrefs().padDeadzone).toBe(prefs.STICK_DEADZONE);
      prefs.saveMousePrefs({ ...prefs.loadMousePrefs(), sensitivity: 9, invertY: true });
      expect(prefs.loadMousePrefs()).toMatchObject({ sensitivity: 4, invertY: true });
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: was });
    }
  });
});

describe('the vehicle table', () => {
  it('models.ts reads it only on demand, for a failed mount model', () => {
    const code = src('content/models.ts');
    expect(staticNames(code, '@tiletrigger/shared')).not.toContain('MOUNT_DEFS');
    expect(code).toContain("import('@tiletrigger/shared/mountTable')");
  });

  it('the stand-ins loaded on demand: each vehicle model a hull made from its box, each tire a plain one', async () => {
    const { mountModelFallbacks } = await import('../src/content/models.ts');
    const { MOUNT_DEFS } = await import('@tiletrigger/shared');
    const want = Object.fromEntries(Object.values(MOUNT_DEFS).filter((d) => d.model.startsWith('vehicles/')).flatMap((d) => [[d.model, `procedural/hull/${d.id}`], ...(d.wheels ? [[d.wheels.model, 'procedural/tire']] : [])]));
    expect(await mountModelFallbacks()).toEqual(want);
  });
});
