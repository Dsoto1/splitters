// Apply the owner's Character Manager change set (docs/FEATURES.md, "Character Manager"; the format:
// tools/content/character-edits-format.mjs) to the character content data:
//
//   node tools/content/apply-character-edits.mjs <change-set.json>            check it, write it, rebuild the character tables
//   node tools/content/apply-character-edits.mjs <change-set.json> --check    check it only; nothing is written
//   node tools/content/apply-character-edits.mjs <change-set.json> --no-build write the data, skip the generator
//
// The file may be the page's download or what its Copy put on the clipboard (a ```json fence around it is fine).
// Checks the whole set first (known looks, the lists a manifest may name, names against every other character, the
// bots' and the NPC roles' names, variants and their bases, rows), then every manifest check
// (tools/content/character-manifests.mjs) on the manifests as the set would leave them, and writes nothing if anything
// is wrong. Then it writes:
//   content/characters/<id>.json              name, group, branch, size, blood, voice, nameTheme, seesInDark, bio, locomotion, variant,
//                                             variantOf, portrait (its Character Select portrait's framing; null: automatic,
//                                             the key dropped)
//   packages/shared/src/content/looks.ts      CHARACTER_NEIGHBOURS (a dragged row becomes one list in the owner's order),
//                                             RETIRED_LOOKS (a removed look → its replacement; older entries that led
//                                             to it lead to the replacement, one step), NPC_ONLY_PLAYS
//   a removal also deletes the manifest, its built files (content/meshy.lock.json's entries and the files they name),
//   its portrait (and its line in portraitIndex.ts) and its grip fit (content/grip-fit.json)
//   a portrait framing change sets the look's shipped picture aside (its line in portraitIndex.ts, its stamp and the file): the
//                                             menu renders it live with the saved framing until the next capture
//   docs/QUEUE.md                             each note as a line under "Character notes from the owner"
// keeping every untouched line of those files as it was, runs the character generator (the tables the game reads),
// lists the files that still name a removed look (they play the replacement through RETIRED_LOOKS; tests that name it
// need a current look) and prints a summary. `pnpm content:rebuild` then checks everything before the branch goes to a
// check run, like any other change; a session lands it.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keepFormat } from './json-keep-format.mjs';
import { BLOOD, BRANCHES, COLLECTIONS, GROUPS, NAME_THEMES, isPlayable, isQueued, listProblems, manifestProblems, staleShippedPortraits, stampsText } from './character-manifests.mjs';
import { samePortrait, tidyPortrait } from './portrait-framing.mjs';
import { CHANGE_SET_FORMAT, MOVEMENT_LOCOMOTION, botNames, editedInfo, movementOf, rowOf, validateChangeSet } from './character-edits-format.mjs';

export { botNames };

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const LOOKS_TS = 'packages/shared/src/content/looks.ts';
const PORTRAIT_INDEX = 'packages/client/src/frontend/portraitIndex.ts';
const PORTRAIT_STAMPS = 'content/portrait-stamps.json';
const NOTES_HEADING = '## Character notes from the owner';
const GROUP_LABELS = { soldiers: 'Soldiers & Spies', folk: 'Everyday Folk', space: 'Otherworldly', legends: 'Legends', historical: 'Historical', animals: 'Animalia', toys: 'Toys', holiday: 'Holiday', machines: 'Machines', horror: 'Horrors & Creatures', chrono: 'Chrono Crew', experimental: 'Experimental' };

/** A change set from a file's text: plain JSON, or JSON inside a ``` fence (pasted from chat). */
export function parseChangeSet(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('no JSON object in the file');
  return JSON.parse(body.slice(start, end + 1));
}

/** The span of `export const <name> ... = <open>` up to its closing line (`\n];` or `\n};`) in a source text. */
function constSpan(text, name, open) {
  const at = text.indexOf(`export const ${name}`);
  if (at < 0) throw new Error(`${LOOKS_TS}: no ${name}`);
  const start = text.indexOf(`= ${open}\n`, at) + 3;
  const end = text.indexOf(`\n${open === '[' ? ']' : '}'};`, start);
  return { start, end };
}

/** Everything the check and the writer read from the repo. */
export function loadRepo(root = ROOT) {
  const manifests = new Map();
  const dir = join(root, 'content/characters');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const rel = `content/characters/${f}`;
    const text = readFileSync(join(root, rel), 'utf8');
    const file = JSON.parse(text);
    manifests.set(file.look ?? `queued:${file.id}`, { rel, text, file });
  }
  const looksTs = readFileSync(join(root, LOOKS_TS), 'utf8');
  const retired = new Set([...looksTs.slice(...Object.values(constSpan(looksTs, 'RETIRED_LOOKS', '{'))).matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]));
  const read = (rel) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8') : null);
  const npcs = JSON.parse(read('content/npcs.json') ?? '{"roles":[]}').roles;
  return {
    root,
    manifests,
    looksTs,
    retired,
    bots: botNames(read('packages/shared/src/content/botNames.ts') ?? ''),
    npcLabels: npcs.map((r) => r.label).filter(Boolean),
    lockText: read('content/meshy.lock.json'),
    gripText: read('content/grip-fit.json'),
    portraitIndex: read(PORTRAIT_INDEX),
    portraitStamps: JSON.parse(read(PORTRAIT_STAMPS) ?? 'null'),
  };
}

/** A manifest as the check sees it (character-edits-format.mjs CharacterInfo). */
export const infoOf = (m, retired = new Set()) => ({
  id: m.id,
  name: m.name,
  group: m.group ?? null,
  branch: m.branch ?? null,
  collection: m.collection ?? null,
  tier: m.tier ?? 'core',
  size: m.size ?? 'standard',
  blood: m.blood,
  voice: m.voice ?? null,
  nameTheme: m.nameTheme ?? null,
  seesInDark: typeof m.seesInDark === 'boolean' ? m.seesInDark : null,
  bio: m.bio ?? '',
  movement: movementOf(m.locomotion),
  variant: m.variant ?? null,
  variantOf: m.variantOf ?? null,
  portrait: m.portrait ?? null,
  npcOnly: !!m.npcOnly,
  playable: isPlayable(m) && !retired.has(m.look),
});

/** The check's view of the repo (validateChangeSet's ctx). */
export function context(repo) {
  const characters = new Map();
  for (const [look, { file }] of repo.manifests) if (!isQueued(file)) characters.set(look, infoOf(file, repo.retired));
  const reserved = new Map();
  for (const n of repo.bots) reserved.set(n.toLowerCase(), `a bot's name (botNames.ts)`);
  for (const n of repo.npcLabels) reserved.set(n.toLowerCase(), `an NPC role's name (content/npcs.json)`);
  return { characters, groups: GROUPS, branches: BRANCHES, bloods: BLOOD, nameThemes: NAME_THEMES, reserved, rows: [...GROUPS, ...COLLECTIONS, 'experimental'] };
}

/** Put `key` into an object before the first of `before` it has (or at the end), keeping the other keys' order. */
function withKey(o, key, value, before) {
  if (key in o) return { ...o, [key]: value };
  const out = {};
  let put = false;
  for (const [k, v] of Object.entries(o)) {
    if (!put && before.includes(k)) {
      out[key] = value;
      put = true;
    }
    out[k] = v;
  }
  if (!put) out[key] = value;
  return out;
}
const without = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const TAIL = ['notes', 'source', 'finish', 'firstPerson', 'fixes', 'hitbox', 'stats', 'landmarks', 'clipsFrom'];

/** One manifest with an edit applied (a new object; the file's key order kept, new keys where they belong), and what changed. */
export function applyToManifest(file, e) {
  let f = structuredClone(file);
  const lines = [];
  const was = infoOf(file);
  const to = editedInfo(was, e);
  if (to.name !== was.name) {
    lines.push(`name "${was.name}" → "${to.name}"`);
    f.name = to.name;
  }
  if (to.group !== was.group) {
    lines.push(`row ${was.group} → ${to.group}`);
    f.group = to.group;
  }
  if (to.branch !== was.branch) {
    lines.push(to.branch ? `branch ${was.branch ?? 'none'} → ${to.branch}` : `branch ${was.branch} dropped`);
    f = to.branch ? withKey(f, 'branch', to.branch, ['collection', 'tier', 'blood', 'nameTheme', 'bio']) : without(f, 'branch');
  }
  if (to.size !== was.size) {
    lines.push(`size ${was.size} → ${to.size}`);
    f = to.size === 'standard' ? without(f, 'size') : withKey(f, 'size', to.size, ['locomotion', 'hover', 'clips', 'clipsWhy', ...TAIL]);
  }
  if (to.blood !== was.blood) {
    lines.push(`blood ${was.blood} → ${to.blood}`);
    f.blood = to.blood;
  }
  if (to.voice !== was.voice) {
    lines.push(`voice ${was.voice ?? 'by its body'} → ${to.voice ?? 'by its body'}`);
    f = to.voice ? withKey(f, 'voice', to.voice, ['nameTheme', 'bio', 'body']) : without(f, 'voice');
  }
  if (to.nameTheme !== was.nameTheme) {
    lines.push(`name theme ${was.nameTheme ?? "its row's"} → ${to.nameTheme ?? "its row's"}`);
    f = to.nameTheme ? withKey(f, 'nameTheme', to.nameTheme, ['bio', 'body']) : without(f, 'nameTheme');
  }
  if (to.seesInDark !== was.seesInDark) {
    const say = (v) => (v === null ? 'by its name theme' : v ? 'yes' : 'no');
    lines.push(`sees in the dark ${say(was.seesInDark)} → ${say(to.seesInDark)}`);
    f = to.seesInDark === null ? without(f, 'seesInDark') : withKey(f, 'seesInDark', to.seesInDark, ['bio', 'body']);
  }
  if (to.bio !== was.bio) {
    lines.push(`bio "${to.bio}"`);
    f = withKey(f, 'bio', to.bio, ['body']);
  }
  if (to.movement !== was.movement) {
    lines.push(`movement ${was.movement} → ${to.movement}`);
    const loc = MOVEMENT_LOCOMOTION[to.movement];
    f = without(f, ...(loc === 'hover' ? [] : ['hover']));
    f = loc ? withKey(f, 'locomotion', loc, ['hover', 'clips', 'clipsWhy', ...TAIL]) : without(f, 'locomotion');
  }
  if (to.variant !== was.variant) {
    lines.push(to.variant ? `variant label "${to.variant}"` : 'variant label dropped');
    f = to.variant ? withKey(f, 'variant', to.variant, ['variantOf']) : without(f, 'variant');
  }
  if (to.variantOf !== was.variantOf) {
    lines.push(to.variantOf ? `a variant of ${to.variantOf}` : `no longer a variant of ${was.variantOf}`);
    f = to.variantOf ? withKey(f, 'variantOf', to.variantOf, []) : without(f, 'variantOf');
  }
  if (!samePortrait(to.portrait, was.portrait)) {
    const p = to.portrait;
    lines.push(p ? `portrait framing: yaw ${p.yaw}°, pitch ${p.pitch}°, distance ×${p.distance}, offset [${p.offset.join(', ')}] m, pose ${p.pose}${p.pose === 'clip' ? ` (${p.clip} at ${p.time} s)` : ''}` : 'portrait framing back to automatic');
    f = p ? withKey(f, 'portrait', tidyPortrait(p), TAIL) : without(f, 'portrait');
  }
  return { file: f, lines };
}

// ---------------------------------------------------------------- looks.ts

/** CHARACTER_NEIGHBOURS' lists: each one's ids and the span of its text (its comment lines above and its trailing comment included). */
export function neighbourLists(text) {
  const { start, end } = constSpan(text, 'CHARACTER_NEIGHBOURS', '[');
  const lists = [];
  let depth = 0;
  let open = -1;
  for (let i = start; i < end; i++) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/') {
      i = text.indexOf('\n', i) - 1;
      continue;
    }
    if (c === "'") {
      i = text.indexOf("'", i + 1);
      continue;
    }
    if (c === '[') {
      if (depth === 0) open = i;
      depth++;
    } else if (c === ']') {
      depth--;
      if (depth === 0) {
        const body = text.slice(open, i + 1);
        const ids = [...body.replace(/\/\/[^\n]*/g, '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
        // The list's text: from its line's start (and the comment lines just above it) to the end of its line.
        let from = text.lastIndexOf('\n', open) + 1;
        for (;;) {
          const prev = text.lastIndexOf('\n', from - 2) + 1;
          if (prev < start || !/^\s*\/\//.test(text.slice(prev, from))) break;
          from = prev;
        }
        const to = text.indexOf('\n', i) + 1;
        lists.push({ ids, from, to, open });
      }
    }
  }
  return { start, end, lists };
}

const listText = (ids, comment) => {
  const rows = [];
  for (let i = 0; i < ids.length; i += 6) rows.push(ids.slice(i, i + 6).map((x) => `'${x}'`).join(', '));
  return `  // ${comment}\n  [\n${rows.map((r) => `    ${r},`).join('\n')}\n  ],\n`;
};

/**
 * looks.ts with the rows in the owner's order: each row's list replaces the lists holding its members (where the first
 * of them was), and looks that left their row or the game leave every list (a list left with one is dropped).
 */
export function applyRows(text, rows, { leaving = new Set(), day, names = new Map() } = {}) {
  const { end, lists } = neighbourLists(text);
  const inRows = new Map();
  for (const [sec, ids] of Object.entries(rows)) for (const id of ids) inRows.set(id, sec);
  const out = [];
  let cursor = 0;
  const placed = new Set();
  const lines = [];
  for (const l of lists) {
    out.push(text.slice(cursor, l.from));
    cursor = l.to;
    const secs = [...new Set(l.ids.filter((id) => inRows.has(id)).map((id) => inRows.get(id)))];
    for (const sec of secs.filter((s) => !placed.has(s))) {
      placed.add(sec);
      out.push(listText(rows[sec], `Owner, ${day} (Character Manager): the ${GROUP_LABELS[sec] ?? sec} row in the owner's order.`));
      lines.push(`${GROUP_LABELS[sec] ?? sec} row: ${rows[sec].map((id) => names.get(id) ?? id).join(', ')}`);
    }
    const drop = l.ids.filter((id) => inRows.has(id) || leaving.has(id));
    const keep = l.ids.filter((id) => !drop.includes(id));
    if (!drop.length) out.push(text.slice(l.from, l.to));
    else if (keep.length >= 2) {
      // Only the ids that went leave the list's text: its comments stay.
      let t = text.slice(l.from, l.to);
      for (const id of drop) t = t.replace(new RegExp(`'${id.replace(/\./g, '\\.')}',?[ \\t]?`), '');
      out.push(t.replace(/\n[ \t]*\n/g, '\n').replace(/^[ \t]+\n/gm, ''));
    }
  }
  // The rows no list held go at the array's end (before its `];`).
  const close = text.indexOf('];', end);
  out.push(text.slice(cursor, close));
  for (const sec of Object.keys(rows).filter((s) => !placed.has(s))) {
    out.push(listText(rows[sec], `Owner, ${day} (Character Manager): the ${GROUP_LABELS[sec] ?? sec} row in the owner's order.`));
    lines.push(`${GROUP_LABELS[sec] ?? sec} row: ${rows[sec].map((id) => names.get(id) ?? id).join(', ')}`);
  }
  out.push(text.slice(close));
  return { text: out.join(''), lines };
}

/** looks.ts with removed looks in RETIRED_LOOKS (older entries leading to one lead to its replacement) and out of NPC_ONLY_PLAYS. */
export function applyRemovals(text, removed, { day, names = new Map() } = {}) {
  if (!removed.size) return text;
  const q = (id) => id.replace(/\./g, '\\.');
  let t = text;
  // One step: an older retirement (or a MapMaker-only look's play) that led to a removed look leads to its replacement.
  for (const name of ['RETIRED_LOOKS', 'NPC_ONLY_PLAYS']) {
    const { start, end } = constSpan(t, name, '{');
    let body = t.slice(start, end);
    for (const [id, rep] of removed) body = body.replace(new RegExp(`(:\\s*)'${q(id)}'`, 'g'), `$1'${rep}'`);
    if (name === 'NPC_ONLY_PLAYS') for (const id of removed.keys()) body = body.replace(new RegExp(`^[ \\t]*'${q(id)}':[^\\n]*\\n`, 'm'), '');
    t = t.slice(0, start) + body + t.slice(end);
  }
  const { end } = constSpan(t, 'RETIRED_LOOKS', '{');
  const block = [`  // Owner, ${day} (Character Manager): removed completely; a saved pick, setup or map naming one plays the look named.`, ...[...removed].map(([id, rep]) => `  '${id}': '${rep}', // ${names.get(id) ?? id} -> ${names.get(rep) ?? rep}`)].join('\n');
  return `${t.slice(0, end)}\n${block}${t.slice(end)}`;
}

// ---------------------------------------------------------------- removal's files

/** What removing a character deletes and rewrites: its manifest, its built files (by the lock), portrait, grip fit. */
export function removalFiles(repo, m) {
  const del = [repo.manifests.get(m.look).rel];
  const write = [];
  if (repo.lockText) {
    const lock = JSON.parse(repo.lockText);
    const mine = (e) => e.id === m.id || e.id === `${m.id}_fparms`;
    for (const e of lock.files.filter(mine)) del.push(`packages/client/public/${e.file}`);
    const files = lock.files.filter((e) => !mine(e));
    if (files.length !== lock.files.length) write.push(['content/meshy.lock.json', (text) => keepFormat({ ...JSON.parse(text), files }, text)]);
  }
  del.push(`packages/client/public/portraits/${m.look}.webp`);
  if (repo.portraitIndex?.includes(`'${m.look}':`)) write.push([PORTRAIT_INDEX, (text) => text.replace(new RegExp(`^[ \\t]*'${m.look.replace(/\./g, '\\.')}':[^\\n]*\\n`, 'm'), '')]);
  if (repo.gripText && JSON.parse(repo.gripText).characters?.[m.id]) {
    write.push(['content/grip-fit.json', (text) => {
      const g = JSON.parse(text);
      delete g.characters[m.id];
      return keepFormat(g, text);
    }]);
  }
  return { del: del.filter((rel) => existsSync(join(repo.root, rel))), write };
}

/** docs/QUEUE.md with the notes added under "Character notes from the owner" (before "Waiting on the owner"); a note already there isn't added again. */
export function addNotesToQueue(queue, cs, names, day) {
  const notes = Object.entries(cs.characters).filter(([, e]) => typeof e.note === 'string' && e.note.trim());
  const added = [];
  const lines = notes
    .map(([id, e]) => `- S · B · Character note, **${names.get(id) ?? id}** (\`${id}\`; owner, ${day}, Character Manager): "${e.note.trim().replace(/\s+/g, ' ').replace(/"/g, '”')}"`)
    .filter((l) => {
      const dup = queue.includes(l.slice(l.indexOf('):') + 2)) && queue.includes(l.slice(0, l.indexOf(';')));
      if (!dup) added.push(l);
      return !dup;
    });
  if (!lines.length) return { queue, added };
  let q = queue;
  if (!q.includes(`${NOTES_HEADING}\n`)) {
    const at = q.indexOf('\n## Waiting on the owner');
    const block = `\n${NOTES_HEADING}\n(From the owner's Character Manager, \`?mode=characters&view=manage\` → Send changes; \`tools/content/apply-character-edits.mjs\` adds them. Take one like any Feature: claim it in HANDOFF first.)\n`;
    q = at >= 0 ? `${q.slice(0, at)}${block}${q.slice(at)}` : `${q.trimEnd()}\n${block}`;
  }
  const h = q.indexOf(`${NOTES_HEADING}\n`);
  const next = q.indexOf('\n## ', h + NOTES_HEADING.length);
  const end = next < 0 ? q.length : next;
  q = `${q.slice(0, h)}${q.slice(h, end).trimEnd()}\n${lines.join('\n')}\n${q.slice(end)}`;
  return { queue: q, added };
}

/** A row's final list: the given order (looks no longer in it dropped), then the row's other members in their current order. */
function fullRow(sec, list, finals) {
  const members = [...finals].filter(([, c]) => rowOf(c) === sec).map(([id]) => id);
  return [...list.filter((id) => members.includes(id)), ...members.filter((id) => !list.includes(id))];
}

/**
 * Check and apply a change set to the repo at `root`. Returns { problems, warnings, written, deleted, summary };
 * with problems nothing is written. `write: false` checks only.
 */
export function applyChangeSet(cs, { root = ROOT, write = true, day = new Date().toISOString().slice(0, 10) } = {}) {
  const repo = loadRepo(root);
  const ctx = context(repo);
  const { problems, warnings } = validateChangeSet(cs, ctx);
  const none = { problems, warnings, written: [], deleted: [], summary: [] };
  if (problems.length) return none;
  const names = new Map([...ctx.characters].map(([id, c]) => [id, c.name]));
  const finals = new Map([...ctx.characters].map(([id, c]) => [id, editedInfo(c, cs.characters[id])]));
  const summary = [];
  const files = [];
  const deleted = [];
  const removed = new Map();
  const after = [];
  for (const [look, { rel, text, file }] of repo.manifests) {
    const e = cs.characters[look];
    if (!e) {
      after.push(file);
      continue;
    }
    if (e.remove) {
      removed.set(look, e.remove.replacement);
      summary.push(`${look} (${file.name}): removed; plays ${e.remove.replacement} (${names.get(e.remove.replacement)})`);
      continue;
    }
    const { file: f, lines } = applyToManifest(file, e);
    after.push(f);
    names.set(look, f.name);
    if (lines.length) {
      files.push([rel, keepFormat(f, text)]);
      summary.push(`${look} (${f.name}): ${lines.join('; ')}`);
    }
  }
  // Every manifest check, on the manifests as the set leaves them.
  const deep = [...after.flatMap((m) => manifestProblems(m, `${m.id}.json`)), ...listProblems(after)];
  if (deep.length) return { ...none, problems: deep.map((p) => `after the edits, ${p}`) };

  // looks.ts: rows, and looks that left a row or the game leave its lists.
  const rows = Object.fromEntries(Object.entries(cs.rows ?? {}).map(([sec, list]) => [sec, fullRow(sec, list, finals)]));
  const leaving = new Set([...removed.keys(), ...[...finals].filter(([id, c]) => rowOf(c) !== rowOf(ctx.characters.get(id))).map(([id]) => id)]);
  let looks = repo.looksTs;
  if (Object.keys(rows).length || leaving.size) {
    const r = applyRows(looks, rows, { leaving, day, names });
    looks = r.text;
    if (r.lines.length) summary.push(...r.lines);
  }
  looks = applyRemovals(looks, removed, { day, names });
  if (looks !== repo.looksTs) files.push([LOOKS_TS, looks]);

  // A removal's files.
  const rewrites = new Map();
  for (const look of removed.keys()) {
    const { del, write: w } = removalFiles(repo, repo.manifests.get(look).file);
    deleted.push(...del);
    for (const [rel, f] of w) rewrites.set(rel, [...(rewrites.get(rel) ?? []), f]);
  }
  // A framing saved (or set back to automatic): the look's shipped picture, captured with the old one, is set aside, so
  // the menu renders it live with the saved framing at once; the next capture ships it again (QUEUE Bugs, 2026-12-02).
  if (repo.portraitIndex && repo.portraitStamps) {
    const stale = staleShippedPortraits(repo.portraitIndex, after, repo.portraitStamps).stale.filter((s) => !removed.has(s.look));
    if (stale.length) {
      rewrites.set(PORTRAIT_INDEX, [...(rewrites.get(PORTRAIT_INDEX) ?? []), (text) => staleShippedPortraits(text, after, repo.portraitStamps).text]);
      files.push([PORTRAIT_STAMPS, stampsText(staleShippedPortraits(repo.portraitIndex, after, repo.portraitStamps).stamps)]);
      deleted.push(...stale.map((s) => `packages/client/public/portraits/${s.file}`).filter((rel) => existsSync(join(root, rel))));
      summary.push(`portraits rendered live until the next capture (their framing changed; the Capture portraits workflow ships them again): ${stale.map((s) => s.look).join(', ')}`);
    }
  }
  for (const [rel, fs] of rewrites) files.push([rel, fs.reduce((t, f) => f(t), readFileSync(join(root, rel), 'utf8'))]);

  const queuePath = 'docs/QUEUE.md';
  if (existsSync(join(root, queuePath))) {
    const { queue, added } = addNotesToQueue(readFileSync(join(root, queuePath), 'utf8'), cs, names, day);
    if (added.length) {
      files.push([queuePath, queue]);
      summary.push(`notes: ${added.length} added to ${queuePath} ("${NOTES_HEADING.slice(3)}")`);
    }
  }
  if (write) {
    for (const [rel, text] of files) writeFileSync(join(root, rel), text);
    for (const rel of deleted) rmSync(join(root, rel), { force: true });
  }
  return { problems, warnings, written: files.map(([rel]) => rel), deleted, summary, removed: [...removed.keys()] };
}

/** Files that still name any of `looks` (as a quoted id), outside the ones the tool keeps: for the session to look at. */
export function stillNamed(looks, root = ROOT) {
  const out = [];
  const skip = new Set(['node_modules', '.git', 'dist', 'public', 'docs', 'assets-src']);
  const walk = (dir) => {
    for (const f of readdirSync(join(root, dir))) {
      if (skip.has(f)) continue;
      const rel = dir ? `${dir}/${f}` : f;
      const st = statSync(join(root, rel));
      if (st.isDirectory()) walk(rel);
      else if (/\.(json|ts|mjs|js)$/.test(f) && st.size < 4_000_000 && rel !== LOOKS_TS && rel !== 'content/provenance.json') {
        const t = readFileSync(join(root, rel), 'utf8');
        if (looks.some((id) => t.includes(`'${id}'`) || t.includes(`"${id}"`))) out.push(rel);
      }
    }
  };
  walk('');
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const path = args.find((a) => !a.startsWith('--'));
  if (!path) {
    console.error('usage: node tools/content/apply-character-edits.mjs <change-set.json> [--check] [--no-build]');
    process.exit(2);
  }
  let cs;
  try {
    cs = parseChangeSet(readFileSync(resolve(path), 'utf8'));
  } catch (e) {
    console.error(`apply-character-edits: ${path} is not a change set (${e.message}); expected the Character Manager's JSON ("format": "${CHANGE_SET_FORMAT}")`);
    process.exit(1);
  }
  const check = args.includes('--check');
  const r = applyChangeSet(cs, { write: !check });
  for (const w of r.warnings) console.warn(`warning: ${w}`);
  if (r.problems.length) {
    console.error(`apply-character-edits: ${r.problems.length} problem(s); nothing written\n  ${r.problems.join('\n  ')}`);
    process.exit(1);
  }
  const n = Object.keys(cs.characters).length;
  console.log(`apply-character-edits: ${n} character${n === 1 ? '' : 's'}${cs.rows ? ` and ${Object.keys(cs.rows).length} row(s)` : ''} in the change set (${cs.created ?? 'undated'})${check ? '; checked, nothing written' : ''}`);
  for (const l of r.summary) console.log(`  ${l}`);
  if (!r.summary.length) console.log('  nothing to change: the repo already matches');
  if (check || (!r.written.length && !r.deleted.length)) return;
  console.log(`wrote ${r.written.join(', ')}${r.deleted.length ? `; deleted ${r.deleted.join(', ')}` : ''}`);
  if (r.removed.length) {
    const left = stillNamed(r.removed);
    if (left.length) console.log(`still naming a removed look (it plays the replacement through RETIRED_LOOKS; point tests, NPC roles and Roulette at a current look): ${left.join(', ')}`);
  }
  if (!args.includes('--no-build')) execFileSync(process.execPath, [join(ROOT, 'tools/content/character-manifests.mjs')], { cwd: ROOT, stdio: 'inherit' });
  console.log('next: pnpm content:rebuild (checks everything: hitboxes, Roulette, provenance), then `pnpm prepush` and a check run, like any change; a session lands it');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
