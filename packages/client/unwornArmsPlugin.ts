import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

const ARMS = /^(meshy_.+)_fparms\.glb$/;

/** The own first-person arms (`<id>_fparms.glb`) in a folder of character files that no manifest wears (`firstPerson.arms: own`). */
export function unwornArms(charactersDir: string, manifestsDir: string): string[] {
  const own = new Set(
    readdirSync(manifestsDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(readFileSync(join(manifestsDir, f), 'utf8')) as { id?: string; firstPerson?: { arms?: string } })
      .filter((m) => m.firstPerson?.arms === 'own')
      .map((m) => m.id),
  );
  return readdirSync(charactersDir).filter((f) => ARMS.test(f) && !own.has(ARMS.exec(f)![1]));
}

/**
 * Leaves out of the built site what the game never asks for: every character's own first-person arms, since all wear the
 * universal ones (docs/CHARACTERS.md, "First-person arms"). They were 94 MB of the site, and on 2026-12-29 they put its
 * package over the 1 GiB the box's updater takes (docs/HOSTING.md, "The package's size"). The files stay in public/ for
 * the content tools and the dev server; a manifest that says `arms: own` ships its file again by itself.
 */
export function unwornArmsPlugin(manifestsDir: string): Plugin {
  let out = '';
  return {
    name: 'tiletrigger:unworn-arms',
    apply: 'build',
    configResolved(config) {
      out = resolve(config.root, config.build.outDir, 'characters');
    },
    closeBundle() {
      if (existsSync(out)) for (const f of unwornArms(out, manifestsDir)) rmSync(join(out, f));
    },
  };
}
