import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CORE_LOOKS } from '@tiletrigger/shared';
import { afterAll, describe, expect, it } from 'vitest';
import { unwornArms, unwornArmsPlugin } from '../unwornArmsPlugin.ts';

const dir = mkdtempSync(join(tmpdir(), 'tt-arms-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const manifests = join(dir, 'manifests');
const characters = join(dir, 'dist/characters');
mkdirSync(manifests);
mkdirSync(characters, { recursive: true });
writeFileSync(join(manifests, 'meshy_a.json'), JSON.stringify({ id: 'meshy_a' }));
writeFileSync(join(manifests, 'meshy_b.json'), JSON.stringify({ id: 'meshy_b', firstPerson: { arms: 'own' } }));
for (const f of ['meshy_a.glb', 'meshy_a_fparms.glb', 'meshy_b.glb', 'meshy_b_fparms.glb', 'athlete_fparms_m.glb', 'ranger_arms_m.glb']) writeFileSync(join(characters, f), 'x');

describe("characters' own first-person arms in the built site", () => {
  it('are left out unless the character wears them; everything else ships', () => {
    const plugin = unwornArmsPlugin(manifests) as unknown as { configResolved(c: unknown): void; closeBundle(): void };
    plugin.configResolved({ root: dir, build: { outDir: 'dist' } });
    plugin.closeBundle();
    expect(readdirSync(characters).sort()).toEqual(['athlete_fparms_m.glb', 'meshy_a.glb', 'meshy_b.glb', 'meshy_b_fparms.glb', 'ranger_arms_m.glb']);
  });

  it('never leaves out what a character in the game wears', () => {
    const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
    const out = new Set(unwornArms(at('../public/characters'), at('../../../content/characters')).map((f) => f.replace(/\.glb$/, '')));
    expect(out.size).toBeGreaterThan(200);
    expect(CORE_LOOKS.filter((l) => l.whole).length).toBeGreaterThan(200);
    expect(CORE_LOOKS.flatMap((l) => [...l.parts, ...(l.whole ? [l.whole.arms] : [])]).filter((p) => out.has(p))).toEqual([]);
  });
});
