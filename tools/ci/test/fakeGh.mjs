#!/usr/bin/env node
// A stand-in for GitHub's releases behind `gh`, for the publish tests. $FAKE_GH holds state.json (releases, their
// assets; `line`: the commits of main in order), the assets' bytes, and `log`: a line per call that changed or read
// something, each ending with whether build.json was up after it.
// Faults: state.faults, a list of { on: <regular expression on the call's line>, times, after, starter }: that call answers
// HTTP 500, before doing its work or (after) once it is done; starter: an upload leaves its broken-off asset behind;
// kill: the whole job stops dead there (SIGKILL to its process group); garble: a read answers, with one digit changed.
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const root = process.env.FAKE_GH;
const file = join(root, 'state.json');
const st = JSON.parse(readFileSync(file, 'utf8'));
const argv = process.argv.slice(2);
const opt = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const rel = (tag) => st.releases.find((r) => r.tag === tag);
let line = '';
const end = (code, message) => {
  writeFileSync(file, JSON.stringify(st));
  const m = rel('main-latest');
  appendFileSync(join(root, 'log'), `${line} ${m?.assets.some((a) => a.name === 'build.json' && a.state === 'uploaded') ? 'pointer' : 'no-pointer'}\n`);
  if (message) console.error(message);
  process.exit(code);
};
const missing = () => end(1, 'gh: Not Found (HTTP 404)');
/** One call: named, failed if a fault says so, else done. */
function call(name, work, extra) {
  line = name;
  const f = st.faults.find((x) => x.times > 0 && new RegExp(x.on).test(name));
  if (!f) return work();
  f.times--;
  if (f.garble) return work(true);
  if (f.after) work();
  else if (f.starter) extra?.();
  if (f.kill) {
    writeFileSync(file, JSON.stringify(st));
    process.kill(0, 'SIGKILL');
  }
  end(1, `HTTP 500 (https://api.github.com/${name})`);
}
const add = (r, path, state = 'uploaded') => {
  const bytes = readFileSync(path);
  const id = ++st.id;
  writeFileSync(join(root, `bytes-${id}`), bytes);
  r.assets.push({ id, name: basename(path), size: bytes.length, state, digest: state === 'uploaded' ? `sha256:${createHash('sha256').update(bytes).digest('hex')}` : null, created_at: new Date(1.7e12 + ++st.clock * 1000).toISOString() });
};
const drop = (r, id) => { r.assets = r.assets.filter((a) => a.id !== id); };

if (argv[0] === 'release') {
  const [, verb, tag] = argv;
  const r = rel(tag);
  if (verb === 'create') call(`create ${tag}`, () => { st.releases.push({ id: ++st.id, tag, target: opt('--target'), assets: [] }); });
  else if (!r) { line = `${verb} ${tag}`; end(1, 'release not found'); }
  else if (verb === 'edit') call(`edit ${tag}`, () => { r.title = `${opt('--title')} ${readFileSync(opt('--notes-file'), 'utf8')}`; });
  else if (verb === 'view') {
    line = `view ${tag}`;
    const all = r.assets.map((a) => ({ ...a, createdAt: a.created_at }));
    if (opt('--jq')) console.log((opt('--jq').includes('sort_by') ? all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) : all).map((a) => a.name).join('\n'));
  } else if (verb === 'delete-asset') call(`DELETE ${argv[3]}`, () => drop(r, r.assets.find((a) => a.name === argv[3])?.id));
  else if (verb === 'upload') {
    for (const path of argv.slice(3).filter((a) => a !== '--clobber')) {
      const old = r.assets.find((a) => a.name === basename(path));
      if (old && !argv.includes('--clobber')) { line = `upload ${tag} ${basename(path)}`; end(1, 'asset under the same name already exists'); }
      // As gh does it: the old one is deleted first, and a delete that fails ends the command.
      if (old) { call(`DELETE ${old.name}`, () => drop(r, old.id)); appendFileSync(join(root, 'log'), `DELETE ${old.name} ${basename(path) === 'build.json' ? 'no-pointer' : 'pointer'}\n`); }
      call(`upload ${tag} ${basename(path)}`, () => add(r, path), () => add(r, path, 'starter'));
      if (path !== argv.filter((a) => a !== '--clobber').at(-1)) appendFileSync(join(root, 'log'), `${line} -\n`);
    }
  }
  end(0);
}
if (argv[0] === 'api') {
  const url = argv.find((a) => a.startsWith('repos/')).replace(/^repos\/[^/]+\/[^/]+\//, '');
  const method = opt('-X') ?? 'GET';
  let m;
  if ((m = /^releases\/tags\/(.+)$/.exec(url))) call(`GET release ${m[1]}`, () => (rel(m[1]) ? console.log(rel(m[1]).id) : missing()));
  else if ((m = /^releases\/(\d+)\/assets\?per_page=100&page=(\d+)$/.exec(url))) {
    const r = st.releases.find((x) => x.id === Number(m[1]));
    call(`GET assets ${r.tag}`, () => { for (const a of r.assets.slice((m[2] - 1) * 100, m[2] * 100)) console.log([a.name, a.id, a.size, a.state, a.digest ?? '-', a.created_at].join('\t')); });
  } else if ((m = /^releases\/assets\/(\d+)$/.exec(url))) {
    const r = st.releases.find((x) => x.assets.some((a) => a.id === Number(m[1])));
    const a = r?.assets.find((x) => x.id === Number(m[1]));
    if (!a) { line = `${method} asset`; missing(); }
    if (method === 'GET') call(`READ ${a.name}`, (garble) => {
      const text = readFileSync(join(root, `bytes-${a.id}`), 'utf8');
      process.stdout.write(garble ? text.replace(/[0-9a-f](?=  tiletrigger|",?\n  "size")/, (d) => (d === '0' ? '1' : '0')) : text);
    });
    else if (method === 'DELETE') call(`DELETE ${a.name}`, () => drop(r, a.id));
    else {
      const to = opt('-f').slice(5);
      if (r.assets.some((x) => x.name === to)) { line = `RENAME ${a.name} ${to}`; end(1, 'gh: Validation Failed (HTTP 422)'); }
      call(`RENAME ${a.name} ${to}`, () => { a.name = to; });
    }
  } else if ((m = /^compare\/(\w+)\.\.\.([\w.]+)\?/.exec(url))) {
    call(`compare ${m[1].slice(0, 1)} ${m[2].slice(0, 1)}`, () => {
      const at = (c) => st.line.indexOf(c.startsWith('v') ? rel(c)?.target : c);
      const [a, b] = [at(m[1]), at(m[2])];
      if (a < 0 || b < 0) console.log('diverged');
      else console.log(a === b ? 'identical' : a < b ? 'ahead' : 'behind');
    });
  } else if (method === 'PATCH') call('tag', () => { st.tagAt = opt('-f').slice(4); });
  end(0);
}
process.exit(2);
