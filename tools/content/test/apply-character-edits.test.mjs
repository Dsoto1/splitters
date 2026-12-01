import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyChangeSet, applyRows, botNames, context, loadRepo, neighbourLists, parseChangeSet } from '../apply-character-edits.mjs';
import { CHANGE_SET_FORMAT, CHANGE_SET_VERSION, buildChangeSet, validateChangeSet } from '../character-edits-format.mjs';
import { ROOT } from '../apply-character-edits.mjs';

/** The Character Manager's change set (docs/FEATURES.md, "Character Manager") and the repo tool that applies it. */

const FILES = ['content/characters', 'packages/shared/src/content/looks.ts', 'packages/shared/src/content/botNames.ts', 'content/npcs.json', 'content/meshy.lock.json', 'content/grip-fit.json', 'packages/client/src/frontend/portraitIndex.ts', 'docs/QUEUE.md'];

let root;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'character-edits-'));
  for (const f of FILES) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(join(ROOT, f), join(root, f), { recursive: true });
  }
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const cs = (characters, rows) => ({ format: CHANGE_SET_FORMAT, version: CHANGE_SET_VERSION, created: '2026-11-29T10:00:00Z', from: 'test', characters, ...(rows ? { rows } : {}) });
const manifest = (id) => JSON.parse(readFileSync(join(root, `content/characters/${id}.json`), 'utf8'));
const text = (rel) => readFileSync(join(root, rel), 'utf8');
const apply = (characters, rows) => applyChangeSet(cs(characters, rows), { root, day: '2026-11-29' });
const problemsOf = (characters, rows) => validateChangeSet(cs(characters, rows), context(loadRepo(root))).problems;
/** A character the repo has, by what it is: so the test doesn't hang on one name. */
const pick = (test) => [...loadRepo(root).manifests.values()].map((m) => m.file).find((m) => m.status !== 'queued' && test(m));

describe('character change sets: the format', () => {
  it('a change set from the page is versioned, keeps nulls (they remove a field) and leaves out empty edits', () => {
    const set = buildChangeSet({ 'core.abe': { name: 'Abe', variant: null }, 'core.mei': {}, 'core.dale': { note: '  ' } }, { created: 'now', rows: { legends: ['core.a'], folk: [] } });
    expect(set).toEqual({ format: CHANGE_SET_FORMAT, version: 1, created: 'now', from: 'Character Manager', characters: { 'core.abe': { name: 'Abe', variant: null } }, rows: { legends: ['core.a'] } });
  });

  it('reads a pasted change set inside a fence', () => {
    expect(parseChangeSet('here:\n```json\n{"format":"x","characters":{}}\n```').format).toBe('x');
  });

  it('refuses a wrong format, a newer version, unknown looks and fields, and values off the lists', () => {
    const ctx = context(loadRepo(root));
    expect(validateChangeSet({ ...cs({}), format: 'x' }, ctx).problems.join()).toMatch(/format/);
    expect(validateChangeSet({ ...cs({}), version: 2 }, ctx).problems.join()).toMatch(/newer than this tool reads/);
    expect(problemsOf({ 'core.nobody': { name: 'X' } }).join()).toMatch(/no such character/);
    expect(problemsOf({ 'core.abe': { colour: 'red' } }).join()).toMatch(/colour: unknown/);
    const p = problemsOf({ 'core.abe': { group: 'pirates', size: 'huge', blood: 'ink', voice: 'yodel', movement: 'hopper' } }).join('\n');
    for (const k of ['group', 'size', 'blood', 'voice', 'movement']) expect(p).toMatch(new RegExp(`\\.${k}:`));
  });

  it('checks names against the other characters, the bots and the NPC roles', () => {
    const other = pick((m) => m.look !== 'core.abe' && m.use !== 'npc');
    expect(problemsOf({ 'core.abe': { name: other.name.toUpperCase() } }).join()).toMatch(/name/);
    const bot = [...botNames(text('packages/shared/src/content/botNames.ts'))][0];
    expect(problemsOf({ 'core.abe': { name: bot } }).join()).toMatch(/a bot's name/);
    expect(problemsOf({ 'core.abe': { name: 'Wealthy Otter' } }).join()).toMatch(/an NPC role's name/);
    expect(problemsOf({ 'core.abe': { name: '' } }).join()).toMatch(/1-24 characters/);
    // A swap of two names is fine: each is checked against the other's new name.
    expect(problemsOf({ 'core.abe': { name: other.name }, [other.look]: { name: 'Abraham Lincoln' } })).toEqual([]);
  });

  it('Soldiers & Spies needs a branch; a variant needs a base with a label in its row; a removal needs a current replacement', () => {
    expect(problemsOf({ 'core.abe': { group: 'soldiers' } }).join()).toMatch(/needs a branch/);
    expect(problemsOf({ 'core.abe': { group: 'soldiers', branch: 'army' } })).toEqual([]);
    const plain = pick((m) => m.use !== 'npc' && !m.variant && !m.variantOf && !m.npcOnly && m.group === 'historical' && m.look !== 'core.abe');
    expect(problemsOf({ [plain.look]: { variantOf: 'core.abe', variant: 'Tall hat' } }).join()).toMatch(/needs a variant label of its own/);
    expect(problemsOf({ [plain.look]: { variantOf: 'core.abe' }, 'core.abe': { variant: 'Classic' } }).join()).toMatch(/needs its own label/);
    expect(problemsOf({ [plain.look]: { variantOf: 'core.abe', variant: 'Tall hat' }, 'core.abe': { variant: 'Classic' } })).toEqual([]);
    const elsewhere = pick((m) => m.use !== 'npc' && !m.variant && !m.variantOf && !m.npcOnly && m.group === 'animals' && !m.collection && !m.tier);
    expect(problemsOf({ [elsewhere.look]: { variantOf: 'core.abe', variant: 'Tall hat' }, 'core.abe': { variant: 'Classic' } }).join()).toMatch(/keeps its base's row/);
    expect(problemsOf({ 'core.abe': { remove: {} } }).join()).toMatch(/replacement/);
    expect(problemsOf({ 'core.abe': { remove: { replacement: 'core.abe' } } }).join()).toMatch(/not a character on the roster/);
    const base = pick((m) => m.variant && !m.variantOf);
    expect(problemsOf({ [base.look]: { remove: { replacement: 'core.abe' } } }).join()).toMatch(/variants? of it/);
  });

  it('a row names only its own members', () => {
    const animal = pick((m) => m.group === 'animals' && m.use !== 'npc' && !m.variantOf && !m.npcOnly && !m.collection && !m.tier);
    expect(problemsOf({}, { legends: [animal.look] }).join()).toMatch(/not in this row/);
    expect(problemsOf({}, { nowhere: [] }).join()).toMatch(/no such row/);
  });
});

describe('character change sets: applying them', () => {
  it('writes each field kind into the manifest and keeps the rest of the file byte for byte', () => {
    const before = text('content/characters/meshy_abe.json');
    const r = apply({ 'core.abe': { name: 'Honest Abe', group: 'soldiers', branch: 'army', size: 'small', blood: 'stone', voice: 'deep', movement: 'floater', note: 'taller hat please' } });
    expect(r.problems).toEqual([]);
    const m = manifest('meshy_abe');
    expect(m).toMatchObject({ name: 'Honest Abe', group: 'soldiers', branch: 'army', size: 'small', blood: 'stone', voice: 'deep', locomotion: 'hover' });
    const keys = Object.keys(m);
    expect(keys.indexOf('branch')).toBe(keys.indexOf('group') + 1);
    expect(keys.indexOf('voice')).toBeLessThan(keys.indexOf('bio'));
    // Untouched lines are as they were.
    const after = text('content/characters/meshy_abe.json');
    expect(after.split('\n').filter((l) => !before.includes(l)).length).toBeLessThanOrEqual(7);
    expect(text('docs/QUEUE.md')).toMatch(/## Character notes from the owner[\s\S]*Character note, \*\*Honest Abe\*\* \(`core\.abe`; owner, 2026-11-29, Character Manager\): "taller hat please"/);
    expect(r.summary.join('\n')).toMatch(/Honest Abe.*row historical → soldiers.*size large → small.*blood red → stone.*voice by its body → deep.*movement walker → floater/);
  });

  it('back to the defaults takes the fields away (standard size, walker, the body\'s voice, out of Soldiers)', () => {
    expect(apply({ 'core.abe': { size: 'large', movement: 'floater' } }).problems).toEqual([]);
    expect(manifest('meshy_abe')).toMatchObject({ size: 'large', locomotion: 'hover' });
    const r = apply({ 'core.abe': { size: 'standard', movement: 'walker' } });
    expect(r.problems).toEqual([]);
    const m = manifest('meshy_abe');
    expect('size' in m || 'locomotion' in m || 'hover' in m).toBe(false);
    const soldier = pick((m) => m.group === 'soldiers' && m.use !== 'npc' && !m.variantOf && !m.variant);
    expect(apply({ [soldier.look]: { group: 'folk' } }).problems).toEqual([]);
    expect('branch' in manifest(soldier.id)).toBe(false);
    expect(apply({ 'core.abe': { voice: 'robot' } }).problems).toEqual([]);
    expect(apply({ 'core.abe': { voice: 'auto' } }).problems).toEqual([]);
    expect('voice' in manifest('meshy_abe')).toBe(false);
  });

  it('bot names (name theme) and the bio (owner, 2026-12-01: Vex Scrapjaw a robot): checked, written in place, and "auto" takes the theme away', () => {
    expect(problemsOf({ 'core.abe': { nameTheme: 'dragon', bio: '' } }).join('\n')).toMatch(/\.nameTheme:[\s\S]*\.bio: 1-200/);
    expect(problemsOf({ 'core.abe': { bio: 'x'.repeat(201) } }).join()).toMatch(/\.bio:/);
    const before = text('content/characters/meshy_abe.json');
    const r = apply({ 'core.abe': { nameTheme: 'robot', bio: '  Four score\n and seven  gears ago.' } });
    expect(r.problems).toEqual([]);
    const m = manifest('meshy_abe');
    expect(m).toMatchObject({ nameTheme: 'robot', bio: 'Four score and seven gears ago.' });
    const keys = Object.keys(m);
    expect(keys.indexOf('nameTheme')).toBeLessThan(keys.indexOf('bio'));
    expect(text('content/characters/meshy_abe.json').split('\n').filter((l) => !before.includes(l)).length).toBeLessThanOrEqual(2);
    expect(r.summary.join('\n')).toMatch(/name theme .* → robot.*bio "Four score and seven gears ago\."/);
    expect(apply({ 'core.abe': { nameTheme: 'auto' } }).problems).toEqual([]);
    expect('nameTheme' in manifest('meshy_abe')).toBe(false);
  });

  it('sees in the dark (the day cycle\'s night sight): yes or no written in place, "auto" takes it away, anything else refused', () => {
    expect(problemsOf({ 'core.abe': { seesInDark: 'maybe' } }).join()).toMatch(/\.seesInDark: one of auto, yes, no/);
    const r = apply({ 'core.abe': { seesInDark: 'yes' } });
    expect(r.problems).toEqual([]);
    expect(manifest('meshy_abe').seesInDark).toBe(true);
    expect(r.summary.join('\n')).toMatch(/sees in the dark by its name theme → yes/);
    expect(apply({ 'core.abe': { seesInDark: 'no' } }).problems).toEqual([]);
    expect(manifest('meshy_abe').seesInDark).toBe(false);
    expect(apply({ 'core.abe': { seesInDark: 'auto' } }).problems).toEqual([]);
    expect('seesInDark' in manifest('meshy_abe')).toBe(false);
  });

  it('a glider rolls; variants are made and undone', () => {
    const plain = pick((m) => m.use !== 'npc' && !m.variant && !m.variantOf && !m.npcOnly && m.group === 'historical' && m.look !== 'core.abe' && !m.locomotion);
    expect(apply({ [plain.look]: { movement: 'glider', variantOf: 'core.abe', variant: 'Tall hat' }, 'core.abe': { variant: 'Classic' } }).problems).toEqual([]);
    expect(manifest(plain.id)).toMatchObject({ locomotion: 'roll', variant: 'Tall hat', variantOf: 'core.abe' });
    expect(manifest('meshy_abe').variant).toBe('Classic');
    expect(apply({ [plain.look]: { variantOf: null, variant: null }, 'core.abe': { variant: null } }).problems).toEqual([]);
    expect('variantOf' in manifest(plain.id) || 'variant' in manifest(plain.id) || 'variant' in manifest('meshy_abe')).toBe(false);
  });

  it('a dragged row becomes one CHARACTER_NEIGHBOURS list in that order; its members leave their old lists', () => {
    const legends = neighbourLists(text('packages/shared/src/content/looks.ts')).lists.find((l) => l.ids.includes('core.basaltguardian'));
    const order = [...legends.ids].reverse();
    const r = apply({}, { legends: order });
    expect(r.problems).toEqual([]);
    const after = neighbourLists(text('packages/shared/src/content/looks.ts')).lists;
    const mine = after.filter((l) => l.ids.some((id) => order.includes(id)));
    expect(mine.length).toBe(1);
    // The row's other members follow the dragged ones (none here: Legends was one list).
    expect(mine[0].ids.slice(0, order.length)).toEqual(order);
    expect(text('packages/shared/src/content/looks.ts')).toMatch(/Owner, 2026-11-29 \(Character Manager\): the Legends row in the owner's order/);
    // Every other list is untouched.
    expect(after.length).toBe(neighbourLists(text('packages/shared/src/content/looks.ts')).lists.length);
  });

  it('a look that changes row leaves its list (its comments kept); a list left with one goes', () => {
    const src = text('packages/shared/src/content/looks.ts');
    // The toy soldiers' pair (Cpl. Tinwhistle, Pvt. Plastic): one leaving leaves the other alone, so the list goes.
    const out = applyRows(src, {}, { leaving: new Set(['core.caesar', 'core.toysoldier']), day: 'd' }).text;
    const lists = neighbourLists(out).lists;
    expect(lists.some((l) => l.ids.includes('core.caesar') || l.ids.includes('core.toysoldier'))).toBe(false);
    expect(lists.some((l) => l.ids.includes('core.greenarmy'))).toBe(false);
    expect(out).toMatch(/the age of sail/);
    expect(neighbourLists(src).lists.length - lists.length).toBe(1);
  });

  it('a removal maps the look to its replacement in RETIRED_LOOKS and deletes its manifest, lock entries, portrait and grip fit', () => {
    // Its built files, made up in the copy so their deletion shows.
    const m = manifest('meshy_abe');
    for (const rel of ['packages/client/public/characters/meshy_abe.glb', 'packages/client/public/characters/meshy_abe_fparms.glb', 'packages/client/public/portraits/core.abe.webp']) {
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      writeFileSync(join(root, rel), 'x');
    }
    // An older retirement that led to Abe.
    expect(text('packages/shared/src/content/looks.ts')).toMatch(/'core\.ranger': 'core\.abe'/);
    const r = apply({ 'core.abe': { remove: { replacement: 'core.washington' } } });
    expect(r.problems).toEqual([]);
    const looks = text('packages/shared/src/content/looks.ts');
    expect(looks).toMatch(/'core\.abe': 'core\.washington', \/\/ Abraham Lincoln -> /);
    expect(looks).toMatch(/'core\.ranger': 'core\.washington'/);
    expect(looks).not.toMatch(/'core\.ranger': 'core\.abe'/);
    expect(neighbourLists(looks).lists.some((l) => l.ids.includes('core.abe'))).toBe(false);
    expect(existsSync(join(root, 'content/characters/meshy_abe.json'))).toBe(false);
    for (const rel of ['packages/client/public/characters/meshy_abe.glb', 'packages/client/public/portraits/core.abe.webp']) expect(existsSync(join(root, rel))).toBe(false);
    expect(text('content/meshy.lock.json')).not.toMatch(/"id":"meshy_abe(_fparms)?"/);
    expect(JSON.parse(text('content/grip-fit.json')).characters.meshy_abe).toBeUndefined();
    expect(text('packages/client/src/frontend/portraitIndex.ts')).not.toMatch(/'core\.abe':/);
    expect(m.look).toBe('core.abe');
  });

  it('a MapMaker-only look removed leaves NPC_ONLY_PLAYS', () => {
    const r = apply({ 'core.galloway': { remove: { replacement: 'core.templar' } } });
    expect(r.problems).toEqual([]);
    const looks = text('packages/shared/src/content/looks.ts');
    const plays = looks.slice(looks.indexOf('export const NPC_ONLY_PLAYS'), looks.indexOf('export const playerLookId'));
    expect(plays).not.toMatch(/core\.galloway/);
    expect(looks).toMatch(/'core\.galloway': 'core\.templar', \/\/ Sir Galloway -> /);
  });

  it('checks the manifests as the set leaves them, and writes nothing when anything is wrong', () => {
    const before = text('content/characters/meshy_abe.json');
    const r = apply({ 'core.abe': { name: 'Fine' }, 'core.nobody': {} });
    expect(r.problems.length).toBeGreaterThan(0);
    expect(text('content/characters/meshy_abe.json')).toBe(before);
    expect(applyChangeSet(cs({ 'core.abe': { name: 'Fine' } }), { root, write: false }).written).toEqual(['content/characters/meshy_abe.json']);
    expect(text('content/characters/meshy_abe.json')).toBe(before);
  });
});
