#!/usr/bin/env node
// A stand-in for `gh release …` with a folder per release ($FAKE_GH/<tag>), for the publish tests. $FAKE_GH/log lists uploads.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const root = process.env.FAKE_GH;
const [noun, verb, tag, ...rest] = process.argv.slice(2);
if (noun === 'api') process.exit(0);
const dir = join(root, tag);
const opt = (n) => (rest.includes(n) ? rest[rest.indexOf(n) + 1] : undefined);
const assets = () => readdirSync(dir).map((name) => ({ name, size: statSync(join(dir, name)).size, state: 'uploaded', createdAt: statSync(join(dir, name)).mtime.toISOString() }));
if (noun !== 'release') process.exit(2);
if (verb === 'create') mkdirSync(dir, { recursive: true });
else if (!existsSync(dir)) process.exit(1);
if (verb === 'view' && rest.includes('--json')) {
  const jq = opt('--jq');
  const list = assets();
  if (!jq) console.log(JSON.stringify({ assets: list }));
  else console.log((jq.includes('sort_by') ? list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) : list).map((a) => a.name).join('\n'));
} else if (verb === 'upload') {
  // FAKE_GH_FAIL / FAKE_GH_HANG: what an upload does at a file with that in its name.
  for (const f of rest.filter((a) => a !== '--clobber')) {
    if (process.env.FAKE_GH_FAIL && basename(f).includes(process.env.FAKE_GH_FAIL)) { console.error('HTTP 408: Request Timeout'); process.exit(1); }
    if (process.env.FAKE_GH_HANG && basename(f).includes(process.env.FAKE_GH_HANG)) await new Promise((r) => setTimeout(r, 60_000));
    copyFileSync(f, join(dir, basename(f)));
    appendFileSync(join(root, 'log'), `${tag} ${basename(f)}\n`);
  }
} else if (verb === 'delete-asset') {
  if (!existsSync(join(dir, rest[0]))) process.exit(1);
  rmSync(join(dir, rest[0]));
} else if (verb === 'download') {
  for (const a of assets()) if (a.name.endsWith(opt('--pattern').slice(1))) copyFileSync(join(dir, a.name), join(opt('--dir'), a.name));
}
