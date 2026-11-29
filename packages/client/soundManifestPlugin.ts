import type { Plugin } from 'vite';

/**
 * content/sounds.json as the client imports it (audio/audio.ts, tools/weaponManagerData.ts): each sound's playback
 * fields and label, with its file variants reduced to a count-long list. The manifest's packs, processing settings and
 * each variant's source file and cut are for the content tools (tools/content/build.mjs, sonniss-audio.mjs), and with
 * every picker alternate of the Sonniss bundles listed they were tens of kB of the menu's first JavaScript
 * (tools/ci/bundle-budget.mjs). The client only counts a sound's variants: `<id>_<n>.ogg` (audio.ts loadOne).
 */
export function soundManifestPlugin(): Plugin {
  return {
    name: 'tiletrigger:sound-manifest',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]content[\\/]sounds\.json$/.test(id.split('?')[0]!)) return null;
      const m = JSON.parse(code) as { sounds: Record<string, { variants: number | unknown[] }> };
      const sounds = Object.fromEntries(Object.entries(m.sounds).map(([k, s]) => [k, { ...s, variants: Array.isArray(s.variants) ? s.variants.map(() => 0) : s.variants }]));
      // Still JSON: Vite's own JSON plugin turns it into a module after this.
      return { code: JSON.stringify({ sounds }), map: null };
    },
  };
}
