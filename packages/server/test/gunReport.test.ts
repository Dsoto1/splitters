import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * `pnpm gun-report` (src/tools/gun-report.ts) on two guns: its `ideal` column has the gunplay cone off and its cone
 * columns are measured. Both went wrong without a word when people's rounds moved to the seeded roll (Match.roundDir,
 * 2026-12-05): the tool only watched Match.spreadDir, so "ideal" kept the cone and the cones printed "-".
 */
describe('gun-report', () => {
  const server = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dir = mkdtempSync(join(tmpdir(), 'tt-gun-report-'));
  const out = join(dir, 'audit.json');

  it('measures the cone, and leaves it out of the ideal column', () => {
    try {
      execFileSync(process.execPath, ['--import', 'tsx', 'src/tools/gun-report.ts', '--weapons=core.smg,core.revolver', '--trials=2', '--distances=25', `--json=${out}`], { cwd: server, stdio: 'pipe' });
      const report = JSON.parse(readFileSync(out, 'utf8')) as { weapons: { id: string; magazine: number; rpm: number; ttk: Record<string, Record<string, { ideal: number | null; stk: number | null; hip: number | null }>>; spread: Record<string, number | null> }[] };
      const smg = report.weapons.find((w) => w.id === 'core.smg')!;
      const revolver = report.weapons.find((w) => w.id === 'core.revolver')!;
      // The cones are numbers again: the first round standing, aimed, running, and the SMG's 10th of a spray.
      for (const k of ['hip', 'ads', 'run', 'spray10']) expect(smg.spread[k], `smg ${k}`).toBeGreaterThan(0);
      for (const k of ['hip', 'ads', 'run']) expect(revolver.spread[k], `revolver ${k}`).toBeGreaterThan(0);
      expect(smg.spread.ads!).toBeLessThan(smg.spread.hip!);
      expect(smg.spread.spray10!).toBeGreaterThan(smg.spread.hip! * 2);
      expect(revolver.spread.run!).toBeGreaterThan(revolver.spread.hip! * 2);
      // Ideal: every round lands, so the kill takes exactly the damage model's rounds at the gun's own rate...
      const body = smg.ttk['25']!['unarmoured.body']!;
      expect(body.stk).not.toBeNull();
      expect(body.stk!).toBeLessThan(smg.magazine);
      const cycle = 60_000 / smg.rpm;
      // (first round to the kill: stk - 1 cycles and the last round's flight, under 100 ms at 25 m)
      expect(body.ideal!).toBeGreaterThanOrEqual((body.stk! - 1) * cycle - 20);
      expect(body.ideal!).toBeLessThanOrEqual((body.stk! - 1) * cycle + 100);
      // ...and the hip-fired kill, bloom and all, is slower (it was the same figure while the cone stayed on).
      expect(body.hip === null || body.hip > body.ideal!).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
