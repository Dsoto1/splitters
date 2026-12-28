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
  ENV_SPECIES,
  KIT_ALIASES,
  LEGACY_PACK_PROPS,
  LEGACY_PACK_TILES,
  MAP_TEMPLATES,
  MapActions,
  ROOM_TYPES,
  SCATTER_SETS,
  SCENARIO_PALETTE,
  STYLE_PACKS,
  applyCommand,
  builtInSetPieces,
  coreCatalog,
  explodeSetPieceCommand,
  getProp,
  isKitModel,
  isListedTile,
  isTileOptionTwin,
  loadMap,
  newMapDocument,
  newScenarioEntities,
  recipeModels,
  serializeMap,
  type MapDocument,
  type ScenarioPaletteKey,
} from '@tiletrigger/shared';
import { beltModels } from '../src/backdrop.ts';
import { REPLACEMENTS, RETIRED_CARDS, RETIRED_PROPS, isDoorLeaf, offeredProps, offeredTiles, pictureKeys } from '../src/editor/paletteCatalog.ts';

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

    // One does, for now: the refectory bay's old banner plays as the red Wall Banner on every map (2026-12-28). Whether St. Jasper's hangs the
    // academy's purple there is the owner's to say; the set piece names one of ours when that is settled, and leaves this list.
    const settled = new Set(['content/setpieces/academy.json setpiece.refectory_bay: prop.dg_banner', 'built set piece setpiece.refectory_bay: prop.dg_banner']);
    const hits = Object.entries(named).flatMap(([where, models]) => models.filter((m) => retired.has(m)).map((m) => `${where}: ${m}`));
    expect(hits.filter((h) => !settled.has(h)).map((h) => `${h} (now ${aliases[h.split(': ')[1]!]!.model})`)).toEqual([]);
    expect(hits.length, 'the refectory bay names its old banner still').toBe(settled.size);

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

/**
 * The 14 stock set pieces that still hold old pieces, and which: a known exception until each is rebuilt with pieces of
 * ours, when it leaves this list. MapMaker offers these set pieces as before, so placing one, or "Explode to tiles" on it,
 * is one way an old piece still gets onto a map anew. The other: copy, paste and duplicate of what a map has, and a
 * player's own saved set piece that holds some (packages/shared/test/legacyPieces.test.ts).
 */
const HOLD_OLD_PIECES: Record<string, string[]> = {
  'setpiece.concrete_frame': ['prop.pallet'],
  'setpiece.crossroads_plaza': ['prop.yard_lamp'],
  'setpiece.dorm_bay_end': ['prop.hm_shower'],
  'setpiece.dorm_corner_bay': ['prop.hm_armchair', 'prop.hm_couch_large', 'prop.hm_fireplace', 'prop.hm_houseplant_tall', 'prop.hm_rug_round', 'prop.hm_shower', 'prop.hm_toilet'],
  'setpiece.dorm_entry_bay': ['prop.hm_houseplant_tall', 'prop.hm_rug'],
  'setpiece.dorm_office_bay': ['prop.hm_shower', 'prop.hm_toilet'],
  'setpiece.gym_front': ['prop.hm_toilet'],
  'setpiece.hall_centre': ['prop.hm_houseplant_tall', 'prop.hm_rug'],
  'setpiece.loading_dock': ['prop.pallet', 'prop.supply_truck'],
  'setpiece.pool_locker_wing': ['prop.hm_shower', 'prop.hm_toilet'],
  'setpiece.power_core_hall': ['prop.os_terminal'],
  'setpiece.reactor_room': ['prop.computer', 'prop.computer_bank', 'prop.computer_wide', 'prop.os_generator'],
  'setpiece.refectory_bay': ['prop.dg_banner', 'prop.dg_table_long', 'prop.hm_chandelier'],
  'setpiece.server_vault': ['prop.computer', 'prop.computer_bank'],
};

/**
 * The props by Kenney and Quaternius (content/legacy-packs.json; owner, 2026-12-22: "we dont want kenny or quaternius
 * assets used"): a map that has one keeps it, and nothing in MapMaker puts a new one down but the 14 set pieces above.
 * (Not looked at here: the scenery belt past a map's edge, `beltModels()` in backdrop.ts. It is lane B's, still draws
 * some, and gets its own landing.)
 */
describe("the two old asset packs' props", () => {
  const old = new Set(LEGACY_PACK_PROPS);

  it('are held by 14 stock set pieces and no other', () => {
    const held = [...builtInSetPieces().pieces].flatMap(([id, def]) => {
      const models = [...new Set(def.parts.flatMap((q) => (q.kind === 'prop' && old.has(q.model) ? [q.model] : [])))].sort();
      return models.length ? [[id, models] as const] : [];
    });
    expect(Object.fromEntries(held)).toEqual(HOLD_OLD_PIECES);
  });

  it('come onto a map with "Explode to tiles" of one of those, as ordinary pieces that save, open and play as before', () => {
    const read = (text: string, forEditing: boolean): MapDocument => {
      const r = loadMap(text, undefined, forEditing ? { forEditing, openWithErrors: true } : {});
      if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
      return r.map;
    };
    const olds = (m: MapDocument) => m.entities.flatMap((e) => (e.kind === 'prop' && old.has(e.model) ? [e.model] : []));
    for (const [piece, models] of Object.entries(HOLD_OLD_PIECES)) {
      const def = builtInSetPieces().pieces.get(piece)!;
      const seen = new Set<string>();
      // Placed with each set of choices an old part of it comes with (a dorm bay's end has its showers as a washroom).
      const choices = new Map(def.parts.flatMap((q) => (q.kind === 'prop' && old.has(q.model) ? [[JSON.stringify(q.when ?? {}), q.when ?? {}] as const] : [])));
      for (const when of choices.values()) {
        const a = new MapActions(newMapDocument('Explode'));
        const id = a.placeSetPiece(piece, 8, 8);
        for (const [name, value] of Object.entries(when)) a.setOption(id, name, [value].flat()[0]!);
        const map = a.doc;
        expect(olds(map), piece).toEqual([]);
        const r = explodeSetPieceCommand(map, id);
        if ('error' in r) throw new Error(`${piece}: ${r.error}`);
        const exploded = applyCommand(map, r.command);
        for (const m of olds(exploded)) seen.add(m);
        const text = serializeMap(exploded);
        const again = read(text, true);
        expect(again.entities, piece).toEqual(exploded.entities);
        expect(again.classicStructure, piece).toEqual(exploded.classicStructure);
        // As played: the set piece and its loose parts are the same things.
        const parts = (m: MapDocument) => m.entities.filter((e) => e.kind === 'prop').map((e) => JSON.stringify(e)).sort();
        expect(parts(read(text, false)), piece).toEqual(parts(read(serializeMap(map), false)));
      }
      expect([...seen].sort(), piece).toEqual(models);
    }
  });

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

/**
 * The tiles drawn with a model of the two (the city's buildings and streets, Neon Megacity's towers): Phase 0 took the
 * props out of MapMaker's offer and left these in it (OLD-TILES-OFFERED, 2026-12-25). A map that has one keeps it.
 */
describe("the two old asset packs' tiles", () => {
  const files = new Set(Object.values((JSON.parse(readFileSync(new URL('content/legacy-packs.json', ROOT), 'utf8')) as { packs: Record<string, string[]> }).packs).flat());
  const all = coreCatalog.all();
  const ids = (defs: readonly { id: string }[]) => defs.map((d) => d.id).sort();
  const old = ids(all.filter((d) => d.model && files.has(d.model.file)));

  it('are the ones the game goes by: every tile drawn with a model on the list', () => {
    expect([...LEGACY_PACK_TILES]).toEqual(old);
    // One that gets a model of ours leaves the list and is offered again by itself: lower this with it.
    expect(old).toHaveLength(11);
  });

  it('have no card and no picture in the palette; every other tile is offered as before', () => {
    const offered = all.filter(isListedTile);
    expect(ids(offered).filter((id) => old.includes(id))).toEqual([]);
    expect([...ids(offered), ...old, ...ids(all.filter((d) => d.unlisted || isTileOptionTwin(d)))].sort()).toEqual(ids(all));
    const pictured = new Set(pictureKeys().map((k) => k.key));
    expect(old.filter((id) => pictured.has(`tile:${id}`))).toEqual([]);
  });

  it("are in the inspector's Type list only as the tile's own", () => {
    const usual = ids(offeredTiles());
    expect(usual).toEqual(ids(all.filter((d) => !d.unlisted && !old.includes(d.id))));
    for (const own of old) expect(ids(offeredTiles(own)), own).toEqual([...usual, own].sort());
    expect(ids(offeredTiles('core.room'))).toEqual(usual);
    expect(ids(offeredTiles('core.room_pair'))).toEqual([...usual, 'core.room_pair'].sort());
  });

  it('are listed by no Style Pack', () => {
    expect(STYLE_PACKS.flatMap((p) => p.tiles.filter((t) => old.includes(t)).map((t) => `${p.id}: ${t}`))).toEqual([]);
    // A pack that has a street in its words has one in its list.
    for (const id of ['neon', 'urban']) expect(STYLE_PACKS.find((p) => p.id === id)!.tiles).toEqual(expect.arrayContaining(['core.street', 'core.intersection']));
  });

  it('stand on no starter layout and in no set piece', () => {
    for (const { id } of MAP_TEMPLATES) {
      const map = JSON.parse(readFileSync(new URL(`maps/templates/${id}.json`, ROOT), 'utf8')) as MapDocument;
      expect(map.classicStructure.tiles.map((t) => t.tile).filter((t) => old.includes(t)), id).toEqual([]);
    }
    expect([...builtInSetPieces().pieces].flatMap(([id, def]) => def.parts.flatMap((q) => (q.kind === 'tile' && old.includes(q.tile) ? [`${id}: ${q.tile}`] : [])))).toEqual([]);
  });
});
