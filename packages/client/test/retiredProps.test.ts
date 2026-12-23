/**
 * Retired catalogue props (content/kitprops.json `aliases`: the Kenney pieces our kit families replaced) stay loadable
 * for old maps, and nothing of ours names them any more: the set pieces, Dress room's recipes, the Style Packs and
 * the scenery belt past a map's edge all name the families. This fails when one of them names a retired prop again.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CORE_PROPS,
  ENV_PRESETS,
  KIT_ALIASES,
  LEGACY_PACK_PROPS,
  MAP_TEMPLATES,
  ROOM_TYPES,
  SCATTER_SETS,
  SCENARIO_PALETTE,
  STYLE_PACKS,
  builtInSetPieces,
  getProp,
  isKitModel,
  newMapDocument,
  newScenarioEntities,
  recipeModels,
  type MapDocument,
  type ScenarioPaletteKey,
} from '@tiletrigger/shared';
import { beltModels } from '../src/backdrop.ts';
import { REPLACEMENTS, RETIRED_CARDS, RETIRED_PROPS, isDoorLeaf, offeredProps } from '../src/editor/paletteCatalog.ts';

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

  // Everything the palette no longer offers (the plants our species replaced as well as the kit aliases): a pack that
  // listed one would count a piece its picker can't show. Maps that place them still load; only the lists changed.
  it('are listed by no Style Pack, whatever retired them', () => {
    for (const id of retired) expect(RETIRED_PROPS.has(id), id).toBe(true);
    // (The two old asset packs' props leave the Style Packs with Dress's recipes, in the next step.)
    const hits = STYLE_PACKS.flatMap((p) => p.props.filter((id) => RETIRED_PROPS.has(id) && (retired.has(id) || !LEGACY_PACK_PROPS.includes(id))).map((id) => `${p.id}: ${id}`));
    expect(hits).toEqual([]);
    // Retired, not removed: each still resolves for the maps that place it.
    for (const id of ['prop.cactus', 'prop.hedge', 'prop.palm', 'prop.fern', 'prop.tree_round']) {
      expect(RETIRED_PROPS.has(id), id).toBe(true);
      expect(getProp(id), id).toBeTruthy();
    }
  });
});

/**
 * The props by Kenney and Quaternius (content/legacy-packs.json; owner, 2026-12-22: "we dont want kenny or quaternius
 * assets used"): a map that has one keeps it, and nothing in MapMaker puts a new one down.
 */
describe("the two old asset packs' props", () => {
  const old = new Set(LEGACY_PACK_PROPS);

  it('have no card in the palette and no line in "Replace all"', () => {
    const offered = offeredProps().flatMap(([, props]) => props.map((d) => d.id));
    expect(offered.filter((id) => old.has(id))).toEqual([]);
    // Everything else is offered, but what one of ours replaced: no other piece went with them.
    expect([...offered, ...RETIRED_PROPS].sort()).toEqual(CORE_PROPS.map((d) => d.id).sort());
    expect(Object.values(REPLACEMENTS).filter((to) => RETIRED_PROPS.has(to.split('#')[0]!))).toEqual([]);
  });

  it("are in the inspector's Model list only as the piece's own model", () => {
    const ids = (own?: string) => offeredProps(own).flatMap(([, props]) => props.map((d) => d.id));
    const usual = ids();
    for (const own of LEGACY_PACK_PROPS) {
      const list = ids(own);
      expect(list.length, own).toBe(usual.length + 1);
      expect(list, own).toContain(own);
    }
    // One of ours, or a species of the environment, changes nothing.
    expect(ids('prop.sandbag_wall')).toEqual(usual);
    expect(ids('env.broadleaf.oak')).toEqual(usual);
  });

  it('are named by no Dress room recipe', () => {
    expect(ROOM_TYPES.flatMap((t) => recipeModels(t).filter((m) => old.has(m)).map((m) => `${t}: ${m}`))).toEqual([]);
  });

  it('come from no gameplay card, plants brush or starter layout', () => {
    const gone = (model: string) => old.has(model) || RETIRED_PROPS.has(model);
    const doc = newMapDocument('Cards');
    const puts = (key: ScenarioPaletteKey) => newScenarioEntities(key, [0, 0, 0], 0, doc).flatMap((e) => (e.kind === 'prop' ? [e.model] : []));
    const cards = SCENARIO_PALETTE.map((c) => c.key).filter((k) => !isDoorLeaf(k) && !RETIRED_CARDS.has(k));
    expect(cards.length).toBeGreaterThan(80);
    expect(cards.flatMap((k) => puts(k).filter(gone).map((m) => `${k}: ${m}`))).toEqual([]);
    // A card stays off the palette only while it needs an old piece: with a train of our own, this says to bring it back.
    for (const k of RETIRED_CARDS) expect(puts(k as ScenarioPaletteKey).some(gone), k).toBe(true);
    expect(Object.entries(SCATTER_SETS).flatMap(([id, set]) => set.models.filter(([m]) => gone(m.split('#')[0]!)).map(([m]) => `${id}: ${m}`))).toEqual([]);
    expect(Object.entries(ENV_PRESETS).flatMap(([id, set]) => set.species.filter(([m]) => gone(m)).map(([m]) => `${id}: ${m}`))).toEqual([]);
    for (const { id } of MAP_TEMPLATES) {
      const map = JSON.parse(readFileSync(new URL(`maps/templates/${id}.json`, ROOT), 'utf8')) as MapDocument;
      expect(map.entities.flatMap((e) => (e.kind === 'prop' && gone(e.model) ? [e.model] : [])), id).toEqual([]);
    }
  });
});
