#!/usr/bin/env node
// A stand-in for `gh` with a release that remembers (tools/ci/test/clientRelease.test.mjs): the calls
// tools/ci/client-release.sh makes, against a folder. One file per asset under $GH_STATE/<tag>/, their upload order in
// $GH_STATE/<tag>.order (createdAt), every call in $GH_STATE/calls.log.
//
// It fails the way GitHub does where the tests need it to:
//   - an asset uploaded while one of that name exists: "HTTP 422 … already_exists" (--clobber deletes the old one first,
//     as gh does, so two uploads of one name at once still collide);
//   - a delete of an asset that isn't there: "asset <name> not found in release <tag>" (gh's own words);
//   - GH_GONE_AT_DELETE=<name>: that asset vanishes just as its delete arrives (another publish's prune took it);
//   - GH_DENY_LIST=1: listing the assets "HTTP 403" (after the upload: only the prune's listings);
//   - GH_DENY_DELETE=1: every delete "HTTP 403: Resource not accessible by integration";
//   - GH_FAIL_UPLOAD_AFTER=n: the upload stops after n files (a job cancelled or a connection lost mid-way).
// GH_BARRIER="upload:2" or "delete-asset:2": the first such call of each publisher (PUB_ID) waits until that many
// publishers have reached it (4 s at most), so two publishes really are in that step at the same moment.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const state = process.env.GH_STATE;
const argv = process.argv.slice(2);
const id = process.env.PUB_ID ?? 'one';
mkdirSync(state, { recursive: true });
appendFileSync(join(state, 'calls.log'), `${id} ${argv.join(' ')}\n`);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const fail = (msg, code = 1) => {
  process.stderr.write(`${msg}\n`);
  process.exit(code);
};
const dirOf = (tag) => join(state, tag);
const names = (tag) => (existsSync(dirOf(tag)) ? readdirSync(dirOf(tag)) : []);
/** Newest upload first, as `sort_by(.createdAt) | reverse`. */
const newestFirst = (tag) => {
  const order = existsSync(`${dirOf(tag)}.order`) ? readFileSync(`${dirOf(tag)}.order`, 'utf8').split('\n').filter(Boolean) : [];
  const have = new Set(names(tag));
  const seen = new Set();
  return order.reverse().filter((n) => have.has(n) && !seen.has(n) && seen.add(n));
};
function barrier(op) {
  const [want, n] = (process.env.GH_BARRIER ?? '').split(':');
  if (want !== op) return;
  const file = join(state, `barrier-${op}`);
  const here = () => (existsSync(file) ? new Set(readFileSync(file, 'utf8').split('\n').filter(Boolean)) : new Set());
  if (here().has(id)) return;
  appendFileSync(file, `${id}\n`);
  for (let i = 0; i < 80 && here().size < Number(n); i++) sleep(50);
}

const [group, verb, tag] = argv;
if (group === 'api') process.exit(0);
if (group !== 'release') fail(`fake gh: unknown command ${argv.join(' ')}`, 2);
if (verb === 'view') {
  if (!existsSync(dirOf(tag))) fail('release not found');
  const jq = argv[argv.indexOf('--jq') + 1] ?? '';
  if (argv.includes('--json') && process.env.GH_DENY_LIST) fail('HTTP 403: Resource not accessible by integration');
  if (argv.includes('--json')) process.stdout.write((jq.includes('sort_by') ? newestFirst(tag) : names(tag)).map((n) => `${n}\n`).join(''));
} else if (verb === 'create') {
  mkdirSync(dirOf(tag), { recursive: true });
} else if (verb === 'edit') {
  if (!existsSync(dirOf(tag))) fail('release not found');
} else if (verb === 'upload') {
  const clobber = argv.includes('--clobber');
  const files = argv.slice(3).filter((a) => !a.startsWith('--'));
  barrier('upload');
  // gh --clobber: delete what is there, then upload.
  if (clobber) for (const f of files) rmSync(join(dirOf(tag), basename(f)), { force: true });
  if ((process.env.GH_BARRIER ?? '').startsWith('upload:')) sleep(300);
  const stopAfter = process.env.GH_FAIL_UPLOAD_AFTER ? Number(process.env.GH_FAIL_UPLOAD_AFTER) : Infinity;
  let done = 0;
  for (const f of files) {
    if (done >= stopAfter) fail('Post "https://uploads.github.com/…": unexpected EOF');
    const to = join(dirOf(tag), basename(f));
    try {
      writeFileSync(to, readFileSync(f), { flag: 'wx' });
    } catch {
      fail(`HTTP 422: Validation Failed (https://uploads.github.com/…)\nReleaseAsset.name already exists (already_exists): ${basename(f)}`);
    }
    appendFileSync(`${dirOf(tag)}.order`, `${basename(f)}\n`);
    done++;
    sleep(20);
  }
} else if (verb === 'delete-asset') {
  const name = argv[3];
  barrier('delete-asset');
  if (process.env.GH_GONE_AT_DELETE === name) {
    rmSync(join(dirOf(tag), name), { force: true });
    fail(`asset ${name} not found in release ${tag}`);
  }
  if (process.env.GH_DENY_DELETE) fail('HTTP 403: Resource not accessible by integration (https://api.github.com/repos/o/r/releases/assets/1)');
  const at = join(dirOf(tag), name);
  if (!existsSync(at)) fail(`asset ${name} not found in release ${tag}`);
  try {
    rmSync(at);
  } catch {
    fail(`asset ${name} not found in release ${tag}`);
  }
} else fail(`fake gh: unknown release command ${verb}`, 2);
