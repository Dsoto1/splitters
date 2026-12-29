// The plugin in a real (tiny) Vite build: the public folder's files are copied before it runs, and it finds the output
// folder whether the config names it relative to the root ('dist', as the client's does) or absolute.
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { afterEach, expect, it } from 'vitest';
import { unwornArmsPlugin } from '../unwornArmsPlugin.ts';

let root = '';
afterEach(() => rmSync(root, { recursive: true, force: true }));

it.each(['dist', 'absolute'])('the built site leaves the unworn arms out (output folder: %s)', async (kind) => {
  root = mkdtempSync(join(tmpdir(), 'tt-unworn-arms-'));
  for (const d of ['public/characters', 'manifests']) mkdirSync(join(root, d), { recursive: true });
  for (const f of ['meshy_a.glb', 'meshy_a_fparms.glb', 'meshy_b_fparms.glb', 'athlete_fparms_m.glb']) writeFileSync(join(root, 'public/characters', f), 'x');
  writeFileSync(join(root, 'manifests/a.json'), JSON.stringify({ id: 'meshy_a' }));
  writeFileSync(join(root, 'manifests/b.json'), JSON.stringify({ id: 'meshy_b', firstPerson: { arms: 'own' } }));
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>x</title>');
  await build({ root, configFile: false, logLevel: 'silent', plugins: [unwornArmsPlugin(join(root, 'manifests'))], build: { outDir: kind === 'dist' ? 'dist' : join(root, 'dist') } });
  expect(readdirSync(join(root, 'dist/characters')).sort()).toEqual(['athlete_fparms_m.glb', 'meshy_a.glb', 'meshy_b_fparms.glb']);
  expect(readdirSync(join(root, 'public/characters'))).toHaveLength(4);
});
