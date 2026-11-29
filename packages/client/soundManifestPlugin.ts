import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const LABELS = 'virtual:sound-labels';
const LABELS_RESOLVED = `\0${LABELS}`;

/**
 * content/sounds.json as the client imports it (audio/audio.ts, tools/weaponManagerData.ts): each sound's playback
 * fields, with its file variants reduced to a count-long list. The manifest's packs, processing settings and each
 * variant's source file and cut are for the content tools (tools/content/build.mjs, sonniss-audio.mjs); the client only
 * counts a sound's variants (`<id>_<n>.ogg`, audio.ts loadOne). The picker's names (`label`) are `virtual:sound-labels`,
 * which only the Weapon Manager imports: with every Sonniss file in the picker (pass 4, docs/AUDIO.md) the labels
 * alone were about 12 kB gzipped of the menu's first JavaScript (tools/ci/bundle-budget.mjs).
 */
export function soundManifestPlugin(manifest: string): Plugin {
  return {
    name: 'tiletrigger:sound-manifest',
    enforce: 'pre',
    resolveId: (id) => (id === LABELS ? LABELS_RESOLVED : null),
    load(id) {
      if (id !== LABELS_RESOLVED) return null;
      this.addWatchFile(manifest);
      const m = JSON.parse(readFileSync(manifest, 'utf8')) as { sounds: Record<string, { label?: string }> };
      const labels = Object.fromEntries(Object.entries(m.sounds).flatMap(([k, s]) => (s.label ? [[k, s.label]] : [])));
      return `export default ${JSON.stringify(labels)};`;
    },
    transform(code, id) {
      if (!/[\\/]content[\\/]sounds\.json$/.test(id.split('?')[0]!)) return null;
      const m = JSON.parse(code) as { sounds: Record<string, { label?: string; variants: number | unknown[] }> };
      const sounds = Object.fromEntries(
        Object.entries(m.sounds).map(([k, { label: _label, ...s }]) => [k, { ...s, variants: Array.isArray(s.variants) ? s.variants.map(() => 0) : s.variants }]),
      );
      // Still JSON: Vite's own JSON plugin turns it into a module after this.
      return { code: JSON.stringify({ sounds }), map: null };
    },
  };
}
