/**
 * Retired catalogue props (content/kitprops.json `aliases`: the Kenney pieces our kit families replaced) stay loadable
 * for old maps, and nothing of ours names them any more: the set pieces, Dress room's recipes, the Style Packs and
 * the scenery belt past a map's edge all name the families. This fails when one of them names a retired prop again.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENV_SPECIES, KIT_ALIASES, ROOM_TYPES, STYLE_PACKS, builtInSetPieces, getProp, isKitModel, recipeModels } from '@tiletrigger/shared';
import { beltModels } from '../src/backdrop.ts';
import { RETIRED_PROPS } from '../src/editor/paletteCatalog.ts';

const ROOT = new URL('../../../', import.meta.url);
const aliases = JSON.parse(readFileSync(new URL('content/kitprops.json', ROOT), 'utf8')).aliases as Record<string, { model: string }>;
const retired = new Set(Object.keys(aliases));

describe('retired props', () => {
  it('are named by no set piece, Dress room recipe, Style Pack or scenery belt', () => {
    expect(retired.size).toBeGreaterThan(40);
    expect([...retired].sort()).toEqual(KIT_ALIASES.map((a) => a.from).sort());

    // What each names, by where: every list is read, and each names kit families (so the check sees real ids).
    const named: Record<string, string[]> = {};
    const families = readdirSync(new URL('content/setpieces/', ROOT)).filter((f) => f.endsWith('.json') && f !== 'aliases.json');
    for (const f of families) {
      const json = JSON.parse(readFileSync(new URL(`content/setpieces/${f}`, ROOT), 'utf8')) as { pieces: { id: string; parts: { kind: string; model?: string }[] }[] };
      for (const p of json.pieces) named[`content/setpieces/${f} ${p.id}`] = p.parts.flatMap((q) => (q.kind === 'prop' && q.model ? [q.model] : []));
    }
    // (As built: the generated table map loading reads.)
    for (const [id, def] of builtInSetPieces().pieces) named[`built set piece ${id}`] = def.parts.flatMap((q) => (q.kind === 'prop' ? [q.model] : []));
    for (const t of ROOM_TYPES) named[`Dress room: ${t}`] = recipeModels(t);
    for (const p of STYLE_PACKS) named[`Style Pack ${p.id}`] = [...p.props];
    named['scenery belt'] = beltModels();

    const hits = Object.entries(named).flatMap(([where, models]) => models.filter((m) => retired.has(m)).map((m) => `${where}: ${m} (now ${aliases[m]!.model})`));
    expect(hits).toEqual([]);

    const all = Object.values(named).flat();
    expect(all.length).toBeGreaterThan(1000);
    for (const group of ['content/setpieces/', 'built set piece', 'Dress room', 'Style Pack', 'scenery belt']) {
      const models = Object.entries(named).filter(([where]) => where.startsWith(group)).flatMap(([, m]) => m);
      expect(models.some(isKitModel), `${group}: names a kit family`).toBe(true);
    }
    // Every prop or kit family named exists (the plants of the belt are species, `env.…`).
    for (const m of new Set(all)) if (!m.startsWith('env.')) expect(getProp(m), m).toBeTruthy();
  });

  it('the scenery belt: every species and look it names exists, and its rocks and logs are our own', () => {
    const models = beltModels();
    const missing = models.filter((m) => {
      if (!m.startsWith('env.')) return false;
      const [id, look] = m.split('#');
      return !ENV_SPECIES.find((s) => s.id === id)?.variants.some((v) => v.index === Number(look ?? 0));
    });
    expect(missing).toEqual([]);
    expect(models.filter((m) => /^prop\.(rock|cliff|debris|log)/.test(m))).toEqual([]);
    expect(models.filter((m) => /^env\.(rock|deadwood)\./.test(m)).length).toBeGreaterThan(8);
  });

  // Everything the palette no longer offers (the plants our species replaced as well as the kit aliases): a pack that
  // listed one would count a piece its picker can't show. Maps that place them still load; only the lists changed.
  it('are listed by no Style Pack, whatever retired them', () => {
    for (const id of retired) expect(RETIRED_PROPS.has(id), id).toBe(true);
    const hits = STYLE_PACKS.flatMap((p) => p.props.filter((id) => RETIRED_PROPS.has(id)).map((id) => `${p.id}: ${id}`));
    expect(hits).toEqual([]);
    // Retired, not removed: each still resolves for the maps that place it.
    for (const id of ['prop.cactus', 'prop.hedge', 'prop.palm', 'prop.fern', 'prop.tree_round']) {
      expect(RETIRED_PROPS.has(id), id).toBe(true);
      expect(getProp(id), id).toBeTruthy();
    }
  });
});
