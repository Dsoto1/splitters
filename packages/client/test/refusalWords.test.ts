// What MapMaker says when it refuses an edit (EditorApp.run and the Paths tool; shared editor/commands.ts refusalWords): a right
// sentence, whatever the edit's label. "Can't" stands before a label that says what is done ("Can't move: …"); a label that is the
// name of a thing keeps it ("Building plinth: nothing changed. …"). Until 2026-12-23 all of them had it: "Can't building plinth: …".
import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as ts from 'typescript';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { BUILD_PART_LABELS, EDGE_STYLE_LABELS, MODE_LABELS, POST_LOOK_LABELS, RULE_ORDER, newMapDocument, ruleInfo, type BuildingData, type MapPath } from '@tiletrigger/shared';
import { PathTool } from '../src/editor/pathTool.ts';

// (editorApp.ts brings the whole editor: names drawn on canvases go to do-nothing ones under Node.)
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class NoCanvas {
  getContext(): unknown {
    return noop2d();
  }
}
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('OffscreenCanvas', NoCanvas);
vi.stubGlobal('document', { createElement: () => new NoCanvas(), getElementById: () => null, hasFocus: () => true, ...quiet });
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), ...quiet });
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');

/** What the toast says when an edit of this label is refused for this reason. */
const refused = (label: string, reason: string): string => {
  let said = '';
  EditorApp.prototype.run.call({ toast: (t: string) => (said = t) } as never, label, { error: reason });
  return said;
};

describe('an edit refused', () => {
  it.each([
    ['Move', 'no move', "Can't move: no move"],
    ['Place Temple Terrace', 'it overlaps a Room', "Can't place Temple Terrace: it overlaps a Room"],
    ['Edit DO', 'why', "Can't edit DO: why"],
    ['Erase: Stair', 'No stair here', "Can't erase: No stair here"],
    ['Set scale', 'why', "Can't set scale: why"],
    ['Building plinth', 'this building is mirrored', 'Building plinth: nothing changed. This building is mirrored'],
    ['Stair type', 'No stair here', 'Stair type: nothing changed. No stair here'],
    ['Set piece material', 'why', 'Set piece material: nothing changed. Why'],
    ['Wall: Window (clear glass)', 'No building’s wall here', 'Wall: nothing changed. No building’s wall here'],
    ['No wall', 'No wall here', 'No wall: nothing changed. No wall here'],
    // (A word nobody has listed yet.)
    ['Fence height', 'why', 'Fence height: nothing changed. Why'],
  ])('%s, because "%s"', (label, reason, sentence) => {
    expect(refused(label, reason)).toBe(sentence);
  });

  it('in the Paths tool too', () => {
    const paths = [{ id: 'a', points: [[0, 0, 0], [20, 0, 0]], closed: false, uses: ['road'], width: 3, style: 'dirt', lay: false } as unknown as MapPath];
    const said: string[] = [];
    const tool = new PathTool({ doc: () => ({ ...newMapDocument('Paths'), paths }), run: () => true, toast: (t) => said.push(t), scene: new Scene(new NullEngine()), ground: () => null, screen: () => null, pointer: () => null });
    (tool as unknown as { commit(label: string, after: MapPath[]): boolean }).commit('Path width', [{ ...paths[0]!, width: -1 }]);
    (tool as unknown as { commit(label: string, after: MapPath[]): boolean }).commit('Move path point', [{ ...paths[0]!, width: -1 }]);
    expect(said.map((t) => t.split(/[.:] /, 1)[0])).toEqual(['Path width', "Can't move path point"]);
  });
});

// ---------------------------------------------------------------- every label an edit is run with

/** First words of labels that are the names of things. */
const THINGS = new Set(
  (
    'Ambience Auto-paint Bay Block Bot Breakable Building Category Ceiling Clouds Combat Copy Curbs Day Deck Door Everything Fixed Floor Glass Ground Heights Indoors ' +
    'Lake Map Match NPC No Only Opening Path Patrol Pit Plants Plateau Post Ramp Random River Roof Room Season Seats Shots Sign Stair Starter Steps Supports Terrain Theme ' +
    'Time Tunnel Wall Weapon Weather'
  ).split(' '),
);
/** Labels (or their first words) taken from a table, as the code writes them. */
const TABLES: Record<string, string[]> = {
  'BUILD_PART_LABELS[t.part]': Object.values(BUILD_PART_LABELS).filter((l) => l !== 'Erase'),
  'BUILD_PART_LABELS[part]': [BUILD_PART_LABELS.ceiling, BUILD_PART_LABELS.roof],
  'EDGE_STYLE_LABELS[t.style]': Object.values(EDGE_STYLE_LABELS),
  'POST_LOOK_LABELS[look]': Object.values(POST_LOOK_LABELS),
  'MODE_LABELS[mode]': Object.values(MODE_LABELS),
  'w.name': RULE_ORDER.map((r) => ruleInfo(r, { roof: 'flat' } as BuildingData).name),
  // (The Stair part's: "Straight stair", "Ladder"…)
  "STAIR_KIND_LABELS[t.stair].replace(/^An? /, '').replace(/^./, (c) => c.toUpperCase())": ['Straight stair', 'L stair', 'Ramp', 'Ladder'],
};

/**
 * Every label MapMaker's code runs an edit with, read from its sources: the first argument of `run`, followed back through the
 * functions that pass a label on, constants, choices and `{ label, result }` objects. By names alone (a second for all of it; the
 * type checker takes twenty). What stands inside a label (`${…}`) is left as written.
 */
function editLabels(): string[] {
  const all: ts.Node[] = [];
  for (const dir of ['../src/editor', '../../shared/src/editor'])
    for (const f of readdirSync(join(import.meta.dirname, dir)).filter((f) => f.endsWith('.ts'))) {
      const visit = (n: ts.Node): void => {
        all.push(n);
        ts.forEachChild(n, visit);
      };
      visit(ts.createSourceFile(f, readFileSync(join(import.meta.dirname, dir, f), 'utf8'), ts.ScriptTarget.Latest, true));
    }
  const calls = all.filter(ts.isCallExpression);
  const functions = all.filter(ts.isFunctionDeclaration);
  const labels = new Set<string>();
  // (An edit handed over with its label: the Build tool's `{ label, result }`, the Mirror dialog's `{ label, r }`, a fix's `{ label, run }`.)
  const offers = all.filter(ts.isObjectLiteralExpression).filter((o) => {
    const has = (name: string) => o.properties.some((p) => p.name?.getText() === name);
    return has('result') || has('r') || (has('run') && o.getSourceFile().fileName === 'issueFixes.ts');
  });
  /** The constant or parameter a name stands for where it is used. */
  const meant = (e: ts.Identifier): ts.VariableDeclaration | ts.ParameterDeclaration | undefined => {
    for (let n: ts.Node | undefined = e.parent; n; n = n.parent) {
      const inScope = [
        ...(ts.isFunctionLike(n) ? n.parameters : []),
        ...(ts.isBlock(n) || ts.isCaseClause(n) ? n.statements.filter(ts.isVariableStatement).flatMap((s) => [...s.declarationList.declarations]) : []),
      ].find((d) => d.name.getText() === e.text);
      if (inScope) return inScope;
    }
    return undefined;
  };
  // Functions that take a label, and as which argument: by name in their file (a constant's by itself), and by name alone for
  // who asks the editor or a panel's host.
  const takers = new Map<string | ts.Node, number>([['run', 0]]);
  const inFile = (e: ts.Node, name: string) => (name === 'run' ? name : `${e.getSourceFile().fileName}: ${name}`);
  const take = (f: ts.SignatureDeclaration, i: number): void => {
    const name = (f.name ?? (f.parent as ts.NamedDeclaration).name)?.getText();
    if (name) takers.set(inFile(f, name), i).set(ts.isVariableDeclaration(f.parent) ? f.parent : name, i);
  };
  const called = ({ expression: e }: ts.CallExpression): string | ts.Node => {
    if (ts.isPropertyAccessExpression(e)) {
      const [of, name] = [e.expression.getText(), e.name.text];
      return of === 'this' ? inFile(e, name) : name === 'run' || /(^|\.)(app|host|terrain)$/.test(of) ? name : e;
    }
    // (A function handed to a function goes by its name in this file.)
    const d = ts.isIdentifier(e) ? meant(e) : undefined;
    return d ? (ts.isVariableDeclaration(d) ? d : inFile(e, e.getText())) : e.getText();
  };
  /** What an expression can say (each looked at once); `inside` a label: what is handed to the function stays as written. */
  const known = new Map<ts.Node, string[]>();
  const texts = (e: ts.Node | undefined, inside = false): string[] => {
    if (!e) return [];
    if (!known.has(e)) {
      known.set(e, []);
      known.set(e, read(e, inside));
    }
    return known.get(e)!;
  };
  const read = (e: ts.Node, inside: boolean): string[] => {
    if (ts.isStringLiteralLike(e)) return [e.text];
    if (ts.isTemplateExpression(e)) {
      const [first, ...more] = e.templateSpans;
      const starts = e.head.text ? [`${e.head.text}\${${first!.expression.getText()}}`] : texts(first!.expression, true);
      return starts.map((s) => s + first!.literal.text + more.map((m) => `\${${m.expression.getText()}}${m.literal.text}`).join(''));
    }
    if (ts.isConditionalExpression(e)) return [...texts(e.whenTrue, inside), ...texts(e.whenFalse, inside)];
    if (ts.isParenthesizedExpression(e)) return texts(e.expression, inside);
    const d = ts.isIdentifier(e) ? meant(e) : undefined;
    if (d && ts.isVariableDeclaration(d) && d.initializer) return texts(d.initializer, inside);
    if (inside) return [`\${${e.getText()}}`];
    // (The label comes from who calls this function.)
    if (d && ts.isParameter(d)) return take(d.parent, d.parent.parameters.indexOf(d)), [];
    if (ts.isPropertyAccessExpression(e) && e.name.text === 'label') return offers.flatMap((o) => texts(o.properties.filter(ts.isPropertyAssignment).find((p) => p.name.getText() === 'label')?.initializer));
    const f = ts.isCallExpression(e) && functions.find((q) => q.name?.text === called(e));
    if (!f) return [`\${${e.getText()}}`];
    const out: string[] = [];
    const returns = (n: ts.Node): void => {
      if (ts.isReturnStatement(n)) out.push(...texts(n.expression));
      ts.forEachChild(n, returns);
    };
    returns(f);
    return out;
  };
  for (let n = 0; n !== takers.size; ) {
    n = takers.size;
    for (const c of calls) {
      const i = takers.get(called(c));
      if (i !== undefined && c.arguments.length > Math.max(i, 1)) for (const t of texts(c.arguments[i])) labels.add(t);
    }
  }
  return [...labels].sort();
}

describe('every label MapMaker runs an edit with', () => {
  const labels = editLabels();
  /** A label that starts with something put in, once for each thing it can be; null: what that is, this test can't tell. */
  const told = (label: string): string[] | null => {
    const put = /^\$\{(.*?)\}(?=\s|$)/s.exec(label);
    return put ? (TABLES[put[1]!]?.map((t) => t + label.slice(put[0].length)) ?? null) : [label];
  };

  it('is found in the sources', () => {
    expect(labels.length).toBeGreaterThan(340);
    for (const l of ['Building plinth', 'Move', 'Add ceiling', 'Pit lane', 'Mirror a copy', 'Add a health pickup', 'Deck ${h} m', 'Erase: ${what}', "Reset block${scope === 'surface' ? '' : 's'}"]) expect(labels).toContain(l);
  });

  it('starts with a word of ours, not with a name out of the map (a "Turn House" would read as something done)', () => {
    expect(labels.filter((l) => !told(l))).toEqual([]);
  });

  it('gives a right sentence when it is refused: no "Can\'t" before the name of a thing', () => {
    // A label listed here starts with a word that is new: one that says what is done goes in DEEDS (shared editor/commands.ts), the name
    // of a thing in THINGS above. (A thing whose first word is also something one does needs its own line in refusalWords: "Set piece".)
    const thing = (l: string) => THINGS.has(l.split(/[ :]/, 1)[0]!) || l.startsWith('Set piece ');
    const inTable = new Set(Object.values(TABLES).flat());
    const wrong = labels.flatMap((l) => told(l) ?? []).filter((l) => refused(l, 'why').startsWith("Can't ") === (thing(l) || [...inTable].some((t) => l.startsWith(t))));
    expect(wrong.map((l) => refused(l, 'why'))).toEqual([]);
  });
});
