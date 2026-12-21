import { describe, expect, it, vi } from 'vitest';
import { editor, logic, starter, useLogicEditorBrowser } from './logicEditor.ts';

/**
 * Audit E01: a Save or draft that would not open again is refused (the last readable one stays), and a save already
 * unreadable (from an older build) opens its newest readable version, saying so.
 */
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));

useLogicEditorBrowser();

describe('saves that would not open (E01)', () => {
  it('a Save that would not open again is refused, saying why, and the last save and draft stay readable', async () => {
    const e = await editor();
    expect(await e.saving.save()).toBe(true);
    e.button('+ Rule').click();
    e.saving.flushDraft();
    expect(await e.saving.draftWrites).toBe(true);
    // An edit past the format (as an older build's panel could make).
    const l = logic(e.history);
    const rule = l.rules[0]!;
    e.history.execute('Rename rule', { kind: 'setLogic', before: l, after: { ...l, rules: [{ ...rule, name: 'x'.repeat(85) }] } });
    expect(await e.saving.save()).toBe(false);
    expect(e.toasts.at(-1)![1]).toBe(true);
    expect(e.toasts.at(-1)![0]).toMatch(/Not saved.*would not open.*rule 1 name longer than 80 characters/i);
    e.saving.flushDraft();
    expect(await e.saving.draftWrites).toBe(false);
    // The library still holds the last readable save; the draft is the last readable one.
    const { openFromLibrary, openDraft } = await import('../src/editor/storage.ts');
    expect('map' in (await openFromLibrary('map_caps', true))).toBe(true);
    const draft = await openDraft('map_caps');
    expect(draft?.logic.rules[0]!.name).toBe(rule.name);
  });

  it('an already unreadable save opens its newest readable version, and says so', async () => {
    const e = await editor();
    e.button('+ Rule').click();
    expect(await e.saving.save()).toBe(true);
    const good = structuredClone(e.history.doc);
    // A later save from an older build, past the format: 257 rules.
    const broken = { ...good, metadata: { ...good.metadata, updatedAt: '2099-01-01T00:00:00.000Z' }, logic: { ...good.logic, rules: Array.from({ length: 257 }, (_, i) => ({ ...good.logic.rules[0]!, id: `rule_${String(i).padStart(4, '0')}` })) } };
    const m = broken.metadata;
    await e.lib.writeLocalMapVersion({ id: m.id, name: m.name, updatedAt: m.updatedAt, description: m.description, author: m.author, recommendedPlayers: m.recommendedPlayers, modes: [] }, JSON.stringify(broken));
    const fresh = await editor(await starter().then((s) => ({ ...s, metadata: { ...s.metadata, id: 'other' } })));
    expect(await fresh.saving.openSaved('map_caps', 'Caps')).toBe(true);
    expect(fresh.history.doc.logic).toEqual(good.logic);
    expect(fresh.saving.isDirty()).toBe(true);
    const [said, bad] = fresh.toasts.at(-1)!;
    expect(bad).toBe(true);
    expect(said).toMatch(/can't be opened.*256.*rules.*readable version/i);
    // The unreadable save is still there until a Save replaces it.
    expect(JSON.parse((await e.lib.readLocalMap('map_caps'))!).logic.rules).toHaveLength(257);
  });
});

describe('why a file would not open, in words (E01)', () => {
  it('says the format problems a map maker can make, and a map past 3 MB', async () => {
    const { sayFormatIssue } = await import('../src/editor/saveProblems.ts');
    const { mapFormatIssues, serializeMap } = await import('@tiletrigger/shared');
    const say = (message: string) => sayFormatIssue({ severity: 'error', code: 'schema', message });
    expect(say('logic.rules: Too big: expected array to have <=256 items')).toBe('more than 256 rules');
    expect(say('logic.rules.1.do: Too big: expected array to have <=32 items')).toBe('rule 2: more than 32 actions');
    expect(say('logic.rules.0.name: Too big: expected string to have <=80 characters')).toBe('rule 1 name longer than 80 characters');
    expect(say('factions: Too big: expected array to have <=16 items')).toBe('more than 16 factions');
    const map = await starter();
    expect(mapFormatIssues(serializeMap(map))).toEqual([]);
    const big = { ...map, metadata: { ...map.metadata, description: 'x'.repeat(3.2 * 1024 * 1024) } };
    const [issue] = mapFormatIssues(serializeMap(big));
    expect(sayFormatIssue(issue)).toMatch(/at most 3 MB/);
  });
});
