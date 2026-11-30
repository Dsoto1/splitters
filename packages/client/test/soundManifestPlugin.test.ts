// The client's view of content/sounds.json (soundManifestPlugin.ts): no packs, cuts or names in the menu's manifest;
// the names apart, in `virtual:sound-labels`.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { soundManifestPlugin } from '../soundManifestPlugin.ts';

const file = fileURLToPath(new URL('../../../content/sounds.json', import.meta.url));

describe('sound manifest plugin', () => {
  const plugin = soundManifestPlugin(file);
  const raw = readFileSync(file, 'utf8');
  const full = JSON.parse(raw) as { sounds: Record<string, { label?: string; variants: number | unknown[] }> };

  it('keeps every sound and its variant count, without packs, cuts or names', () => {
    const out = (plugin.transform as unknown as (code: string, id: string) => { code: string })(raw, file);
    const slim = JSON.parse(out.code) as { sounds: Record<string, Record<string, unknown>>; packs?: unknown };
    expect(slim.packs).toBeUndefined();
    expect(Object.keys(slim.sounds)).toEqual(Object.keys(full.sounds));
    for (const [id, s] of Object.entries(full.sounds)) {
      const v = slim.sounds[id]!.variants;
      expect(Array.isArray(v) ? (v as unknown[]).length : v, id).toBe(Array.isArray(s.variants) ? s.variants.length : s.variants);
      expect(slim.sounds[id]!.label, id).toBeUndefined();
      if (Array.isArray(v)) expect(v.every((x) => x === 0), id).toBe(true);
    }
    expect(out.code.length).toBeLessThan(raw.length / 2);
  });

  it('serves the names as virtual:sound-labels', () => {
    const id = (plugin.resolveId as unknown as (id: string) => string | null)('virtual:sound-labels')!;
    const code = (plugin.load as unknown as (this: { addWatchFile: () => void }, id: string) => string).call({ addWatchFile: () => undefined }, id);
    const labels = JSON.parse(code.replace(/^export default /, '').replace(/;$/, '')) as Record<string, string>;
    expect(labels['fire.rifle']).toBe(full.sounds['fire.rifle']!.label);
    expect(Object.keys(labels).length).toBe(Object.values(full.sounds).filter((s) => s.label).length);
  });
});
