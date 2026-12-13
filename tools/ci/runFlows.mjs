// Which e2e flows a change to e2e/run.mjs touches. The runner is one file of about 250 top-level functions, and nearly
// every branch edits it (a new flow, a fixed wait), which used to run every flow. This compares the file before and
// after by its top-level statements and follows who uses what: a flow is touched when its entry in the `flows` table,
// or anything that entry reaches (helpers, constants, imports), changed. Anything this can't be sure of is "full"
// (run everything): a statement it can't classify, a change to the runner's own code outside the `flows` table, a
// changed helper the runner itself uses, a `flows` table that doesn't match e2e/flowMap.mjs FLOWS.
//
// No parser (CI's plan job installs nothing): the file is cut where a line starts in column 0, and every piece must
// compile by itself (node:vm), so a cut in the wrong place (inside a template string, say) is noticed and reads "full".
// Names are matched as words, comments and strings included, so a use can be seen where there is none (more flows
// run), never missed. Tested in tools/ci/test/runFlows.test.mjs.
import vm from 'node:vm';

const WORD = /[A-Za-z_$][\w$]*/g;
const words = (text) => new Set(text.match(WORD) ?? []);
const LEADING_COMMENTS = /^(?:\s+|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*/;
/** `import a, { b as c } from 'x';`, `import * as n from 'x';`, `import 'x';`: the whole statement, nothing after it. */
const IMPORT = /^import\s+(?:([\w$\s,{}*]+?)\s+from\s+)?(['"])[^'"\n]+\2\s*;?\s*$/;
/** The runner's table of flows: one statement on one line, `const flows = { name: nameFlow, ...spread };`. */
const TABLE = /^[ \t]*const flows = \{(.*)\};[ \t]*$/m;
const TABLE_MARK = '/* the flows table */';

class Unsure extends Error {}

function compiles(code) {
  try {
    // (`import.meta` only reads in a module: any other name does here.)
    new vm.Script(code.replace(/\bimport\.meta\b/g, 'import_meta'));
    return true;
  } catch {
    return false;
  }
}
/** As a function's body, so `await` and `yield` may stand at the top level. */
const asBody = (code) => `(async function* () {\n${code}\n})`;

/**
 * The file's top-level statements: [{ text, kind: 'function' | 'class' | 'var' | 'import' | 'other', names }].
 * Comments above a statement belong to it. Throws Unsure when a piece doesn't stand by itself.
 */
export function topLevel(source) {
  const pieces = [];
  let lines = [];
  let hasCode = false;
  for (const line of source.split('\n')) {
    const starts = /^[A-Za-z_$/]/.test(line);
    if (starts && hasCode) {
      pieces.push(lines.join('\n'));
      lines = [];
      hasCode = false;
    }
    if (starts && !/^\/[/*]/.test(line)) hasCode = true;
    lines.push(line);
  }
  if (lines.some((l) => l.trim())) pieces.push(lines.join('\n'));
  return pieces.map((text) => {
    const at = LEADING_COMMENTS.exec(text)[0].length;
    const code = text.slice(at);
    if (/^import\b/.test(code)) {
      const m = IMPORT.exec(code);
      if (!m) throw new Unsure('an import it cannot read');
      return { text, kind: 'import', names: [...words(m[1] ?? '')].filter((w) => w !== 'as') };
    }
    // `export` can't stand in a function body: the statement without it.
    const body = text.slice(0, at) + code.replace(/^export\s+(?:default\s+)?/, '');
    if (!compiles(asBody(body))) throw new Unsure('a top-level statement that does not stand by itself');
    const fn = /^(?:export\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/.exec(code) ?? /^(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/.exec(code);
    // Exactly one function or class: the piece reads as one expression.
    if (fn) return compiles(`(\n${body}\n)`) ? { text, kind: /class/.test(fn[0]) ? 'class' : 'function', names: [fn[1]] } : { text, kind: 'other', names: [] };
    if (/^(?:export\s+)?(?:const|let|var)\s/.test(code)) {
      // Exactly one declaration (it fits a for loop's first clause), and the names it declares: those that can't be
      // declared again beside it.
      if (!compiles(asBody(`for (${body}\n;) {}`)) && !compiles(asBody(`for (${body}\n;;) {}`))) return { text, kind: 'other', names: [] };
      const names = [...words(code)].filter((w) => {
        try {
          new vm.Script(asBody(`let ${w};\n${body}`).replace(/\bimport\.meta\b/g, 'import_meta'));
          return false;
        } catch (e) {
          return /already been declared/.test(e.message);
        }
      });
      return names.length ? { text, kind: 'var', names } : { text, kind: 'other', names: [] };
    }
    return { text, kind: 'other', names: [] };
  });
}

/** Split at the commas of the outermost level (brackets and quotes kept whole). */
function splitTop(text) {
  const out = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === ',' && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  if (depth !== 0 || quote) throw new Unsure('a flows table it cannot read');
  return out.map((s) => s.trim()).filter(Boolean);
}

/** The `flows` table's entries: [{ text, flows, uses }]. `lists` are flowMap's flow lists by name (MAP_FLOWS, …). */
function tableEntries(source, lists) {
  const found = source.match(new RegExp(TABLE.source, 'gm')) ?? [];
  if (found.length !== 1) throw new Unsure('no flows table on one line (or more than one)');
  return splitTop(TABLE.exec(source)[1]).map((text) => {
    const uses = words(text);
    if (text.startsWith('...')) {
      // A spread makes one flow per name of a flowMap list (`...Object.fromEntries(MAP_FLOWS.map(…))`).
      const named = Object.keys(lists).filter((l) => uses.has(l));
      if (!named.length) throw new Unsure(`a spread in the flows table that names no flow list: ${text.slice(0, 60)}`);
      return { text, flows: named.flatMap((l) => lists[l]), uses };
    }
    const m = /^(?:([A-Za-z_$][\w$]*)|'([^']+)'|"([^"]+)")\s*:\s*\S/.exec(text);
    if (!m) throw new Unsure(`a flows table entry it cannot read: ${text.slice(0, 60)}`);
    return { text, flows: [m[1] ?? m[2] ?? m[3]], uses };
  });
}

function read(source, lists) {
  const pieces = topLevel(source);
  const entries = tableEntries(source, lists);
  /** name → the text that declares it. */
  const declared = new Map();
  for (const p of pieces) {
    for (const n of p.names) {
      if (declared.has(n)) throw new Unsure(`${n} is declared twice`);
      declared.set(n, p.text);
    }
  }
  // The runner's own code: every statement that declares nothing, the flows table left out.
  const runner = pieces.filter((p) => p.kind === 'other').map((p) => p.text.replace(TABLE, TABLE_MARK));
  return { pieces, entries, declared, runner };
}

/**
 * The flows a change of e2e/run.mjs touches: { flows } (in `flows`' order; may be empty: a comment, an unused helper),
 * or { full: true, reason }. `flows` is flowMap's FLOWS, `lists` its flow lists by name ({ MAP_FLOWS, … }).
 */
export function changedRunFlows(before, after, { flows, lists = {} }) {
  try {
    if (typeof before !== 'string' || typeof after !== 'string') throw new Unsure('no earlier e2e/run.mjs to compare with');
    if (before === after) return { flows: [] };
    const was = read(before, lists);
    const now = read(after, lists);
    const tabled = new Set(now.entries.flatMap((e) => e.flows));
    const drift = [...flows.filter((f) => !tabled.has(f)), ...[...tabled].filter((f) => !flows.includes(f))];
    if (drift.length) throw new Unsure(`the flows table and e2e/flowMap.mjs FLOWS differ: ${drift.slice(0, 5).join(', ')}`);
    if (was.runner.length !== now.runner.length || was.runner.some((t, i) => t !== now.runner[i])) throw new Unsure('the runner\'s own code changed (outside the flows table)');

    // Changed: declared now with another text than before (or new), or gone.
    const changed = new Set();
    for (const [n, text] of now.declared) if (was.declared.get(n) !== text) changed.add(n);
    for (const n of was.declared.keys()) if (!now.declared.has(n)) changed.add(n);

    // Who uses what, by name.
    const uses = new Map();
    for (const p of now.pieces) {
      const mine = [...words(p.text)].filter((w) => now.declared.has(w) || changed.has(w));
      for (const n of p.names) uses.set(n, mine);
    }
    const reach = (from) => {
      const seen = new Set();
      const todo = [...from].filter((w) => now.declared.has(w) || changed.has(w));
      while (todo.length) {
        const n = todo.pop();
        if (seen.has(n)) continue;
        seen.add(n);
        for (const u of uses.get(n) ?? []) if (!seen.has(u)) todo.push(u);
      }
      return seen;
    };
    const hit = (seen) => [...seen].find((n) => changed.has(n));
    const runnerHit = hit(reach(now.runner.flatMap((t) => [...words(t)])));
    if (runnerHit) throw new Unsure(`the runner itself uses ${runnerHit}, which changed`);

    const wasEntries = new Set(was.entries.map((e) => e.text));
    const touched = new Set();
    for (const e of now.entries) if (!wasEntries.has(e.text) || hit(reach(e.uses))) for (const f of e.flows) touched.add(f);
    return { flows: flows.filter((f) => touched.has(f)) };
  } catch (e) {
    if (e instanceof Unsure) return { full: true, reason: e.message };
    throw e;
  }
}
