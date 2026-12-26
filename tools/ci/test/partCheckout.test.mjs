// A job that checks out only a few paths has every file its scripts read as they start: the nightly `flakes` job made no
// list for ten nights, because flakes.mjs took one small function from train.mjs, and that had begun to read the e2e
// flows' table (the job only warns, so nobody noticed).
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** The jobs of ci.yml that name the few paths they check out (not "everything but"): those, and the scripts they run. */
function partJobs() {
  const yml = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  return yml
    .slice(yml.indexOf('\njobs:'))
    .split(/\n(?=  [\w-]+:\n)/)
    .flatMap((job) => {
      const paths = /sparse-checkout: \|\n((?: {12}\S.*\n)+)/.exec(job)?.[1].trim().split(/\s+/) ?? ['/*'];
      if (paths.includes('/*')) return [];
      return [{ name: /^ {2}([\w-]+):/.exec(job)[1], paths, scripts: [...new Set([...job.matchAll(/\bnode ([\w./-]+\.mjs)/g)].map((m) => m[1]))] }];
    });
}

/** What a script says when it is loaded, not run, where only these paths are ('' = nothing: it loads). */
function loadedAlone(paths, script) {
  const dir = mkdtempSync(join(tmpdir(), 'part-checkout-'));
  try {
    for (const p of paths) {
      const from = join(ROOT, p);
      if (existsSync(from)) cpSync(from, join(dir, p), { recursive: true, filter: (f) => statSync(f).isDirectory() || /\.(mjs|js|json|md|sh)$/.test(f) });
    }
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(`./${script}`)});`], { cwd: dir, encoding: 'utf8' });
    return r.status === 0 ? '' : r.stderr;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('jobs that check out a part of the repository', () => {
  it('are found, with their scripts', () => {
    expect(partJobs().map((j) => [j.name, j.scripts])).toContainEqual(['flakes', ['tools/ci/flakes.mjs']]);
  });

  it.each(partJobs().flatMap((j) => j.scripts.map((s) => [j.name, s, j.paths])))('%s: %s loads with what is checked out', (_, script, paths) => {
    expect(loadedAlone(paths, script)).toBe('');
  });
});
