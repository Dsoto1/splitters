// The painting layers (docs/MAPMAKER_PAINTING_PLAN.md, Phase 2): the warning's counts before a Structure theme change
// (themeChangeImpact), "Keep current look" (keepCurrentLookCommand: today's look pinned as paint, the theme changed,
// one command) leaving every surface drawn exactly as it was, paint surviving every theme, and the cursor's chain
// (surfaceLayer: base theme → set piece look → your paint).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  EditHistory,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  coreMaterials,
  resetCopyCommand,
  placementLookRoles,
  copyDifferences,
  clearPaintCommand,
  coreThemes,
  drawnSlots,
  dressingOf,
  emptyPaint,
  expandSetPieces,
  faceSlot,
  groundLayerAt,
  impactChanges,
  invertCommand,
  keepCurrentLookCommand,
  loadMap,
  newTerrain,
  openingCommand,
  resetWords,
  resolveSurface,
  roomCommand,
  setThemeCommand,
  structurePaintCommand,
  structurePaintTarget,
  styleKey,
  surfaceLayer,
  themeChangeImpact,
  tileSlots,
  visibleFaces,
  type MapDocument,
  type MapEntity,
  type PieceScope,
  type SetPiecePlacement,
  type StructureTarget,
  type TilePlacement,
  type WorldBox,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const library = builtInSetPieces();
const BRICK = { material: 'core.pbr_brick_old', tint: null };

const block = (id: string, position: [number, number, number], extra: Partial<Extract<MapEntity, { kind: 'block' }>> = {}): MapEntity =>
  ({ id, kind: 'block', position, size: [2, 2, 2], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...extra }) as MapEntity;

/** Two rooms (one with painted walls), two blocks (one painted), a Cage Block on the theme's look and one with its own (Military). */
function scene(): MapDocument {
  const map = makeMap(
    [
      { id: 'plain', tile: 'core.room', x: -3, y: 0, z: 0, rotation: 0 },
      { id: 'painted', tile: 'core.room', x: -6, y: 0, z: 0, rotation: 0, surfaces: { walls: BRICK } },
    ],
    [[-60, 0, -60]],
  );
  const pieces: SetPiecePlacement[] = [
    { id: 'cage_theme', piece: 'setpiece.cage_block', x: 2, y: -3, z: 0, rotation: 0, mirror: false },
    { id: 'cage_own', piece: 'setpiece.cage_block', x: 8, y: -3, z: 0, rotation: 0, mirror: false, pack: 'military' },
  ];
  return {
    ...map,
    classicStructure: { ...map.classicStructure, theme: 'core.imperial' },
    entities: [...map.entities, block('blk_plain', [40, 0, 0]), block('blk_painted', [44, 0, 0], { material: 'core.pbr_brick_old' })],
    setPieces: pieces,
  };
}

type Piece = TilePlacement | Extract<MapEntity, { kind: 'block' }>;
const look = (map: MapDocument, piece: Piece, slot: Parameters<typeof resolveSurface>[2]) => {
  if ('tile' in piece) return styleKey(resolveSurface(map, piece, slot));
  const own = piece.material ? coreMaterials.get(piece.material) : undefined;
  return own ? `${own.id}|${piece.tint ?? '-'}` : styleKey(resolveSurface(map, undefined, slot));
};

/**
 * Every surface the map draws, by piece and slot, as the style it resolves to (set pieces expanded), plus each part's
 * facade, glass and door style: what "looks the same" means here.
 */
function drawnLooks(doc: MapDocument): Map<string, string> {
  const map = expandSetPieces(doc, library).map;
  const boxes: WorldBox[] = [...buildMapGeometry(map), ...buildMapDecor(map)];
  const pieces = new Map<string, Piece>([...map.classicStructure.tiles.map((t) => [t.id, t] as const), ...map.entities.filter((e): e is Extract<MapEntity, { kind: 'block' }> => e.kind === 'block' && !e.glass).map((e) => [e.id, e] as const)]);
  const out = new Map<string, string>();
  for (const [id, slots] of drawnSlots(map, boxes)) {
    const piece = pieces.get(id);
    if (piece) for (const slot of slots) out.set(`${id}|${slot}`, look(map, piece, slot));
  }
  for (const t of map.classicStructure.tiles) out.set(`${t.id}|shape`, JSON.stringify([t.options?.facade ?? 'none', t.glass ?? {}]));
  for (const e of map.entities) if (e.kind === 'door') out.set(`${e.id}|door`, e.style ?? 'sliding');
  for (const e of map.entities) if (e.kind === 'block') out.set(`${e.id}|glass`, e.glass ?? '');
  return out;
}

/** The keys whose look differs between two maps (blocks allowed to differ left out). */
function differences(a: Map<string, string>, b: Map<string, string>, allow: readonly string[] = []): string[] {
  const skip = (k: string) => allow.some((id) => k.startsWith(`${id}|`));
  const keys = new Set([...a.keys(), ...b.keys()]);
  return [...keys].filter((k) => !skip(k) && a.get(k) !== b.get(k));
}

/**
 * What a plain theme change really changes, worked out face by face: surfaces that follow the theme itself (a tile
 * slot nothing paints, a block with no material: one each), and the set pieces any of whose surfaces change.
 */
function themedChanges(doc: MapDocument, to: string): { surfaces: number; setPieces: string[] } {
  const before = expandSetPieces(doc, library);
  const changed = differences(drawnLooks(doc), drawnLooks(applyCommand(doc, setThemeCommand(doc, to))));
  const pieces = new Map<string, Piece>([...before.map.classicStructure.tiles.map((t) => [t.id, t] as const), ...before.map.entities.filter((e): e is Extract<MapEntity, { kind: 'block' }> => e.kind === 'block').map((e) => [e.id, e] as const)]);
  let surfaces = 0;
  const blocks = new Set<string>();
  const setPieces = new Set<string>();
  for (const k of changed) {
    const [id, slot] = k.split('|') as [string, string];
    const placement = before.partOf.get(id);
    if (placement) setPieces.add(placement);
    const piece = pieces.get(id);
    if (!piece || slot === 'shape' || slot === 'door' || slot === 'glass') continue;
    if (!('tile' in piece)) {
      if (!piece.material && !blocks.has(id)) {
        blocks.add(id);
        surfaces++;
      }
    } else if (!piece.surfaces?.[slot as 'floor'] && !(slot === 'roof' && piece.surfaces?.floor)) surfaces++;
  }
  return { surfaces, setPieces: [...setPieces].sort() };
}

const loadedCoverage = loadMap(JSON.parse(readFileSync(new URL('../../../maps/test_coverage.json', import.meta.url), 'utf8')));
if (!loadedCoverage.ok) throw new Error('the coverage map loads');
const coverage = loadedCoverage.map;

describe('themeChangeImpact: the warning counts', () => {
  it('counts what follows the theme, what you painted and the set pieces, from Imperial to Industrial', () => {
    const doc = scene();
    const i = themeChangeImpact(doc, library, 'core.industrial');
    expect(i.from).toBe('core.imperial');
    expect(i.to).toBe('core.industrial');
    // The plain room's every drawn slot, the painted room's unpainted ones, and the plain block: they follow the theme.
    const drawn = drawnSlots(expandSetPieces(doc, library).map);
    const roomSlots = drawn.get('plain')!.size;
    expect(drawn.get('painted')!.size).toBe(roomSlots);
    expect(i.changing.pieces.sort()).toEqual(['blk_plain', 'painted', 'plain']);
    // At least every slot of the plain room and the painted room's unpainted ones (the two themes differ in these).
    const differ = [...drawn.get('plain')!].filter((s) => styleKey(resolveSurface(doc, undefined, s)) !== styleKey(resolveSurface({ ...doc, classicStructure: { ...doc.classicStructure, theme: 'core.industrial' } }, undefined, s))).length;
    expect(i.surfacesChange).toBeGreaterThanOrEqual(differ + (differ - 1) + 1);
    // Painted: the room's walls and the painted block.
    expect(i.surfacesPainted).toBe(2);
    // The cage on the theme's look changes with the look; the one with its own look (Military) keeps it (its
    // undersides, which no look gives, follow the theme and count with the surfaces).
    expect(i.changing.setPieces).toContain('cage_theme');
    expect(i.piecesChange).toBe(1);
    expect(i.piecesOwnLook).toBe(1);
    expect(i.skyFollows).toBe(true);
    expect(impactChanges(i)).toBe(i.surfacesChange + 1);
    expect(i.surfacesChange).toBe(themedChanges(doc, 'core.industrial').surfaces);
  });

  it('agrees with what a plain change really changes, surface by surface', () => {
    const doc = scene();
    const i = themeChangeImpact(doc, library, 'core.industrial');
    const real = themedChanges(doc, 'core.industrial');
    expect(i.surfacesChange).toBe(real.surfaces);
    expect([...i.changing.setPieces].sort()).toEqual(real.setPieces);
  });

  it('a set piece painted across the piece and on a part counts those as yours', () => {
    const doc = scene();
    doc.setPieces![0] = { ...doc.setPieces![0]!, overrides: { roles: { stone: BRICK }, paint: { '0': { floor: BRICK, walls: BRICK } } } };
    expect(themeChangeImpact(doc, library, 'core.industrial').surfacesPainted).toBe(2 + 1 + 2);
  });

  it('a backdrop of its own: the sky does not follow', () => {
    const doc = { ...scene(), backdrop: { sky: 'clear', scenery: 'hills', ground: 'grass' } } as unknown as MapDocument;
    expect(themeChangeImpact(doc, library, 'core.industrial').skyFollows).toBe(false);
  });

  it('nothing to change: an empty map, or the same theme', () => {
    const empty = makeMap([]);
    expect(impactChanges(themeChangeImpact(empty, library, 'core.industrial'))).toBe(0);
    expect(impactChanges(themeChangeImpact(scene(), library, 'core.imperial'))).toBe(0);
  });

  it('counts on the coverage map, from Prototype (no look) to Industrial: they match a real change', () => {
    const i = themeChangeImpact(coverage, library, 'core.industrial');
    expect(i.surfacesChange).toBeGreaterThan(100);
    expect(i.surfacesPainted).toBeGreaterThan(100);
    expect(i.surfacesChange).toBe(themedChanges(coverage, 'core.industrial').surfaces);
  });
});

describe('keepCurrentLookCommand: the theme changes, what is built looks the same', () => {
  it('pins exactly today\'s materials on the scene, one undo step', () => {
    const doc = scene();
    const { command, approximate } = keepCurrentLookCommand(doc, library, 'core.industrial');
    const h = new EditHistory(doc);
    h.execute('Change theme, keep the look', command);
    expect(h.doc.classicStructure.theme).toBe('core.industrial');
    expect(differences(drawnLooks(doc), drawnLooks(h.doc), approximate)).toEqual([]);
    // Pinned as paint: the plain room now has surfaces, the plain block a material, the themed cage overrides.
    expect(h.doc.classicStructure.tiles.find((t) => t.id === 'plain')!.surfaces).toBeDefined();
    expect((h.doc.entities.find((e) => e.id === 'blk_plain') as { material: string | null }).material).not.toBeNull();
    expect(h.doc.setPieces!.find((p) => p.id === 'cage_theme')!.overrides).toBeDefined();
    // Your paint is as it was.
    expect(h.doc.classicStructure.tiles.find((t) => t.id === 'painted')!.surfaces!.walls).toEqual(BRICK);
    // Everything that would have changed is pinned: going back to Imperial changes nothing.
    expect(impactChanges(themeChangeImpact(h.doc, library, 'core.imperial'))).toBe(0);
    h.undo();
    expect(h.doc).toEqual(doc);
    expect(h.canUndo).toBe(false);
  });

  for (const to of ['core.industrial', 'core.desert_city', 'core.neon', 'core.castle']) {
    it(`on the coverage map (Prototype → ${to}): every surface resolves to the same material`, () => {
      const { command, approximate } = keepCurrentLookCommand(coverage, library, to);
      const after = applyCommand(coverage, command);
      expect(after.classicStructure.theme).toBe(to);
      expect(differences(drawnLooks(coverage), drawnLooks(after), approximate)).toEqual([]);
      // Blocks that showed two theme materials (a top and sides) keep one of them: the one they show most.
      const before = drawnLooks(coverage);
      const now = drawnLooks(after);
      for (const id of approximate) {
        const keys = [...before.keys()].filter((k) => k.startsWith(`${id}|`) && !k.endsWith('|glass'));
        expect(keys.some((k) => before.get(k) === now.get(k)), id).toBe(true);
      }
      // Everything that would have changed is pinned: going back to Prototype changes nothing.
      expect(impactChanges(themeChangeImpact(after, library, 'core.prototype'))).toBe(0);
    });
  }

  it('from a theme with a look to one with another: the set pieces keep their look too', () => {
    const doc = { ...coverage, classicStructure: { ...coverage.classicStructure, theme: 'core.medieval' } };
    const { command, approximate } = keepCurrentLookCommand(doc, library, 'core.orbital');
    expect(differences(drawnLooks(doc), drawnLooks(applyCommand(doc, command)), approximate)).toEqual([]);
  });

  it('a block whose top and sides showed two theme materials keeps its top\'s, and is named', () => {
    const doc = scene();
    const { approximate } = keepCurrentLookCommand(doc, library, 'core.industrial');
    const floor = (t: string) => styleKey(resolveSurface({ ...doc, classicStructure: { ...doc.classicStructure, theme: t } }, undefined, 'floor'));
    const under = (t: string) => styleKey(resolveSurface({ ...doc, classicStructure: { ...doc.classicStructure, theme: t } }, undefined, 'underside'));
    expect(approximate.includes('blk_plain')).toBe(floor('core.imperial') !== under('core.imperial'));
  });
});

describe('KEEP-FRAMES: the frame round an opening in a built wall is in the theme\'s trim, unless the wall\'s finish has a dressing', () => {
  const empty = (theme: string): MapDocument => {
    const blank = { ...makeMap([], [[-60, 0, -60]]), entities: [], setPieces: [] } as MapDocument;
    return { ...blank, classicStructure: { ...blank.classicStructure, theme } };
  };
  const run = (doc: MapDocument, r: ReturnType<typeof openingCommand>): MapDocument => {
    if ('error' in r) throw new Error(r.error);
    return applyCommand(doc, r.command);
  };
  /** A room of the Build tool, two bays by two, with a door and a window, or with whole walls. */
  const house = (theme: string, open: boolean): MapDocument => {
    let doc = run(empty(theme), roomCommand(empty(theme), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    if (open) for (const [x, kind] of [[0, 'door'], [1, 'window']] as const) doc = run(doc, openingCommand(doc, { bay: [x, 0], side: 'S' }, 0, kind));
    return doc;
  };
  /** Every box the map draws, by where it stands, with what its faces are drawn in (client mapMeshes.ts, infoOf). */
  const faces = (doc: MapDocument): Map<string, { look: string; box: WorldBox }> => {
    const map = expandSetPieces(doc, library).map;
    const tiles = new Map(map.classicStructure.tiles.map((t) => [t.id, t]));
    const out = new Map<string, { look: string; box: WorldBox }>();
    for (const box of [...buildMapGeometry(map), ...buildMapDecor(map)]) {
      if (box.kind === 'barrier') continue;
      const look = ([[0, 1, 0], [1, 0, 0]] as const).map((n) => (box.surface ? `${box.surface.material}|${box.surface.tint ?? '-'}` : styleKey(resolveSurface(map, tiles.get(box.sourceId), faceSlot(box, n)))));
      out.set(`${box.sourceId} ${box.kind} ${[...box.min, ...box.max].map((n) => n.toFixed(3)).join()}`, { look: look.join(' / '), box });
    }
    return out;
  };
  /** The boxes drawn in something else after "Keep current look". */
  const lost = (doc: MapDocument, to: string): WorldBox[] => {
    const { command, approximate } = keepCurrentLookCommand(doc, library, to);
    const [was, now] = [faces(doc), faces(applyCommand(doc, command))];
    return [...was].filter(([k, f]) => !approximate.includes(f.box.sourceId) && now.get(k)?.look !== f.look).map(([, f]) => f.box);
  };

  it('a house with a door and a window keeps its frames too, one undo step; without Keep they change, and the impact counts their walls', () => {
    for (const [from, to] of [['core.prototype', 'core.tomb'], ['core.medieval', 'core.orbital'], ['core.temple', 'core.canyon']] as const) {
      const doc = house(from, true);
      expect(lost(doc, to), `${from} to ${to}`).toEqual([]);
      expect(themeChangeImpact(doc, library, to).framesChange, `${from} to ${to}`).toBe(2);
      const { command } = keepCurrentLookCommand(doc, library, to);
      const kept = applyCommand(doc, command);
      expect(kept.setPieces![0]!.overrides!.roles!.frames).toEqual({ material: resolveSurface(doc, undefined, 'trim').material.id, tint: resolveSurface(doc, undefined, 'trim').tint ?? null });
      expect(applyCommand(kept, invertCommand(command))).toEqual(doc);
      // Kept once, they are kept for good: the next theme finds nothing of theirs to change.
      expect(themeChangeImpact(kept, library, from).framesChange, `${from} to ${to}`).toBe(0);
      const again = loadMap(JSON.parse(JSON.stringify(kept)), undefined, { forEditing: true, openWithErrors: true });
      expect(again.ok && faces(again.map)).toEqual(faces(kept));
      // The theme alone still changes them.
      const plain = applyCommand(doc, setThemeCommand(doc, to));
      expect(faces(plain)).not.toEqual(faces(doc));
    }
  });

  it('from every theme, to the next in the list and one far from it', () => {
    const themes = coreThemes.all().map((t) => t.id);
    expect(themes.length).toBeGreaterThan(10);
    // (All 1,260 pairs of 36 themes held on 2026-12-28; they take 4 s.)
    for (const [i, from] of themes.entries()) for (const to of [themes[(i + 1) % themes.length]!, themes[(i + 7) % themes.length]!]) {
      expect(lost(house(from, true), to), `${from} to ${to}`).toEqual([]);
      expect(lost(wall(from, 'core.pbr_brick_old', 'window_arched'), to), `${from} to ${to}`).toEqual([]);
    }
  });

  it('they are one of a copy\'s Materials: listed as its own, reset with it, saved with its look, cleared with its paint', () => {
    // Two linked copies, one with frames of its own.
    const one = house('core.prototype', true);
    const p = one.setPieces![0]!;
    const frames = { material: 'core.oak_beam', tint: null };
    const doc: MapDocument = { ...one, setPieces: [{ ...p, overrides: { roles: { frames } } }, { ...p, id: 'bld_two', x: p.x + 6 }] };
    const drawn = (d: MapDocument, id: string) => [...faces(d).values()].filter((f) => f.box.kind === 'trim' && f.box.sourceId.startsWith(`sp_${id}_`)).some((f) => f.look.startsWith('core.oak_beam|'));
    expect([drawn(doc, p.id), drawn(doc, 'bld_two')]).toEqual([true, false]);
    expect(copyDifferences(doc, p.id).map((d) => [d.what, d.now, d.others])).toEqual([['Frames', coreMaterials.get('core.oak_beam')!.displayName, 'the theme’s']]);
    const reset = resetCopyCommand(doc, p.id);
    if ('error' in reset) throw new Error(reset.error);
    expect(applyCommand(doc, reset.command).setPieces![0]!.overrides).toBeUndefined();
    expect(placementLookRoles(doc, doc.setPieces![0]!, doc.setPieceDefs![0]!, library).frames).toEqual(frames);
    const cleared = clearPaintCommand(doc, [p.id]);
    if ('error' in cleared) throw new Error(cleared.error);
    expect(drawn(applyCommand(doc, cleared), p.id)).toBe(false);
  });

  it('a wall of the map\'s own keeps them on itself, painted or not; new walls follow the new theme', () => {
    for (const material of ['core.pbr_brick_old', null]) {
      const doc = wall('core.prototype', material as string);
      const kept = applyCommand(doc, keepCurrentLookCommand(doc, library, 'core.tomb').command);
      const block = kept.entities[0] as Extract<MapDocument['entities'][number], { kind: 'block' }>;
      expect(block.frames?.material, `${material}`).toBe(resolveSurface(doc, undefined, 'trim').material.id);
      expect(frames(kept), `${material}`).toEqual(frames(doc));
      const { frames: _, ...fresh } = block;
      expect(frames({ ...kept, entities: [{ ...fresh, material: 'core.pbr_brick_old' }] })).toEqual(frames(wall('core.tomb', 'core.pbr_brick_old')));
    }
  });

  const wall = (theme: string, material: string, style = 'door_arched'): MapDocument => ({
    ...empty(theme),
    entities: [{ id: 'blk_wall', kind: 'block', name: 'Wall', position: [0, 0, 0], size: [8, 4, 0.5], yaw: 0, material, tint: null, behaviour: 'solid', doorways: [{ style, at: 0 }] }],
  } as unknown as MapDocument);
  const frames = (doc: MapDocument) => new Set([...faces(doc).values()].filter((f) => f.box.kind === 'trim').map((f) => f.look));

  it('but a wall whose finish names its own dressing (Collegiate Rubble) keeps it under every theme, and the impact has nothing to say', () => {
    const dressing = dressingOf('core.pbr_collegiate_rubble')!;
    for (const theme of ['core.castle', 'core.prototype', 'core.medieval']) {
      const look = `${dressing.material}|${dressing.tint}`;
      expect(frames(wall(theme, 'core.pbr_collegiate_rubble')), theme).toEqual(new Set([`${look} / ${look}`]));
      // Any other wall's: the theme's trim, as before.
      const trim = styleKey(resolveSurface(empty(theme), undefined, 'trim'));
      expect(frames(wall(theme, 'core.pbr_brick_old')), theme).toEqual(new Set([`${trim} / ${trim}`]));
    }
    expect(lost(wall('core.castle', 'core.pbr_collegiate_rubble'), 'core.tomb')).toEqual([]);
    expect(themeChangeImpact(wall('core.castle', 'core.pbr_collegiate_rubble'), library, 'core.tomb').framesChange).toBe(0);
    expect(themeChangeImpact(wall('core.castle', 'core.pbr_brick_old'), library, 'core.tomb').framesChange).toBe(1);
  });

  it("an arched window's surround of plain dressed stone is cut from that dressing too; its painted bars stay, and so does a room door's oak frame", () => {
    const dressing = dressingOf('core.pbr_collegiate_rubble')!;
    const [plain, dressed] = ['core.stone_trim|-', `${dressing.material}|${dressing.tint}`].map((look) => `${look} / ${look}`);
    const inBrick = frames(wall('core.castle', 'core.pbr_brick_old', 'window_arched'));
    expect(inBrick.has(plain!)).toBe(true);
    expect(inBrick.size).toBe(2);
    expect(frames(wall('core.castle', 'core.pbr_collegiate_rubble', 'window_arched'))).toEqual(new Set([...inBrick].map((look) => (look === plain ? dressed : look))));
    const oak = frames(wall('core.castle', 'core.pbr_brick_old', 'door_room'));
    expect([...oak].some((look) => look.startsWith('core.oak_beam|'))).toBe(true);
    expect([...frames(wall('core.castle', 'core.pbr_collegiate_rubble', 'door_room'))].filter((look) => look.startsWith('core.oak_beam|'))).toEqual([...oak].filter((look) => look.startsWith('core.oak_beam|')));
  });

  it('nothing to say: no opening, a new theme with the same trim, or a tile\'s own doorway (its trim is kept as paint)', () => {
    const tile: MapDocument = { ...empty('core.prototype'), classicStructure: { ...empty('core.prototype').classicStructure, tiles: [{ id: 'r', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:S': 'door' } } as TilePlacement] } };
    for (const [doc, to] of [[house('core.prototype', false), 'core.tomb'], [house('core.factory', true), 'core.lab'], [tile, 'core.tomb']] as const) {
      expect(lost(doc, to)).toEqual([]);
      expect(themeChangeImpact(doc, library, to).framesChange).toBe(0);
    }
  });
});

describe('paint survives every theme', () => {
  it('a painted wall, block and set-piece part show the same in every theme', () => {
    const doc = scene();
    doc.setPieces![0] = { ...doc.setPieces![0]!, overrides: { paint: { '0': { walls: BRICK } } } };
    const base = drawnLooks(doc);
    for (const t of coreThemes.all()) {
      const looks = drawnLooks(applyCommand(doc, setThemeCommand(doc, t.id)));
      expect(looks.get('painted|walls'), t.id).toBe(base.get('painted|walls'));
      expect(looks.get('blk_painted|floor'), t.id).toBe(base.get('blk_painted|floor'));
      expect(looks.get('sp_cage_theme_0|walls'), t.id).toBe(base.get('sp_cage_theme_0|walls'));
    }
  });
});

describe('surfaceLayer: the cursor\'s chain', () => {
  const doc = scene();
  const exp = expandSetPieces(doc, library);
  const boxes = buildMapGeometry(exp.map);
  const at = (pred: (b: WorldBox) => boolean, normal: [number, number, number] = [1, 0, 0]): StructureTarget => {
    const box = boxes.find(pred)!;
    const t = structurePaintTarget(doc, exp, library, { box, normal });
    expect(t.kind).not.toBe('refused');
    return t as StructureTarget;
  };

  it('an unpainted wall: the theme shows', () => {
    const l = surfaceLayer(doc, library, at((b) => b.sourceId === 'plain' && b.kind === 'wall'));
    expect(l.surface).toBe('Wall');
    expect(l.winner).toBe('base');
    expect(l.base.source).toBe('Imperial Arena');
    expect(l.look.style).toBeNull();
    expect(l.paint.style).toBeNull();
  });

  it('a painted wall: your paint shows', () => {
    const l = surfaceLayer(doc, library, at((b) => b.sourceId === 'painted' && b.kind === 'wall'));
    expect(l.winner).toBe('paint');
    expect(l.paint.style!.material.id).toBe(BRICK.material);
  });

  it("a set piece's wall: the look shows, named as the theme's; painted across the piece, your paint", () => {
    const target = at((b) => b.sourceId.startsWith('sp_cage_theme_') && b.kind === 'wall');
    const l = surfaceLayer(doc, library, target);
    expect(l.winner).toBe('look');
    expect(l.look.source).toMatch(/\(the theme's\)$/);
    const own = surfaceLayer(doc, library, at((b) => b.sourceId.startsWith('sp_cage_own_') && b.kind === 'wall'));
    expect(own.look.source).not.toMatch(/the theme's/);
    const painted: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === 'cage_theme' ? { ...p, overrides: { roles: { stone: BRICK } } } : p)) };
    const t2 = { ...target, placement: painted.setPieces![0]! } as StructureTarget;
    const l2 = surfaceLayer(painted, library, t2);
    expect(l2.winner).toBe('paint');
    expect(l2.paint.source).toBe('across the piece');
  });

  it('a block: the theme for the face, else its paint', () => {
    const l = surfaceLayer(doc, library, at((b) => b.sourceId === 'blk_plain'), 'floor');
    expect(l.surface).toBe('Block');
    expect(l.winner).toBe('base');
    expect(surfaceLayer(doc, library, at((b) => b.sourceId === 'blk_painted')).winner).toBe('paint');
  });
});

describe('resetWords: what a right-click takes off, as the card says it', () => {
  const STEEL = { material: 'core.pbr_steel', tint: '#aa2233' };
  /** The part of a set piece with its first wall, under the pointer (a built room's walls are blocks, over 3 m high). */
  const wallOf = (doc: MapDocument, id: string): StructureTarget => {
    const exp = expandSetPieces(doc, library);
    const box = buildMapGeometry(exp.map).find((b) => b.sourceId.startsWith(`sp_${id}_`) && (b.kind === 'wall' || b.max[1] - b.min[1] > 3))!;
    return structurePaintTarget(doc, exp, library, { box, normal: [1, 0, 0] }) as StructureTarget;
  };
  const words = (doc: MapDocument, id: string, scope: PieceScope) => resetWords(wallOf(doc, id), surfaceLayer(doc, library, wallOf(doc, id)), scope);
  const reset = (doc: MapDocument, id: string, scope: PieceScope) => structurePaintCommand(doc, wallOf(doc, id), null, 'surface', scope);
  const shown = (doc: MapDocument, id: string): string => {
    const l = surfaceLayer(doc, library, wallOf(doc, id));
    return l[l.winner].style!.material.id;
  };
  const cage = (overrides?: SetPiecePlacement['overrides']): MapDocument => {
    const doc = scene();
    return { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === 'cage_theme' ? { ...p, ...(overrides ? { overrides } : {}) } : p)) };
  };
  /** A room of the Build tool, in `from`'s look, kept as the theme changes to `to`. */
  const kept = (from: string, to: string): { doc: MapDocument; id: string } => {
    const blank = { ...makeMap([], [[-60, 0, -60]]), entities: [], setPieces: [] } as MapDocument;
    const empty: MapDocument = { ...blank, classicStructure: { ...blank.classicStructure, theme: from } };
    const r = roomCommand(empty, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0);
    if ('error' in r) throw new Error(r.error);
    const doc = applyCommand(empty, r.command);
    return { doc: applyCommand(doc, keepCurrentLookCommand(doc, library, to).command), id: doc.setPieces![0]!.id };
  };

  it('nothing painted, or the brush across the piece: back to the style', () => {
    for (const scope of ['part', 'piece'] as const) expect(words(cage(), 'cage_theme', scope)).toEqual({ click: 'Right-click resets to the style.', nothing: null });
    const painted = cage({ roles: { stone: BRICK } });
    expect(words(painted, 'cage_theme', 'piece')).toEqual({ click: 'Right-click resets to the style.', nothing: null });
    expect(shown(applyCommand(painted, reset(painted, 'cage_theme', 'piece')), 'cage_theme')).toBe(shown(cage(), 'cage_theme'));
  });

  it('painted across the piece, with "This surface only": nothing comes off, and it says so', () => {
    const doc = cage({ roles: { stone: BRICK } });
    const w = words(doc, 'cage_theme', 'part');
    expect(w.click).toMatch(/^Right-click changes nothing: .+ is painted across the piece/);
    expect(w.nothing).toMatch(/^Nothing is painted on this surface only: .+ Set Paint to "Across the piece" to reset it$/);
    expect(emptyPaint(reset(doc, 'cage_theme', 'part'))).toBe(true);
  });

  it('a surface painted by itself on top of that: its paint comes off, and the one across the piece shows', () => {
    const across = cage({ roles: { stone: BRICK } });
    const doc = applyCommand(across, structurePaintCommand(across, wallOf(across, 'cage_theme'), STEEL, 'surface', 'part'));
    expect(shown(doc, 'cage_theme')).toBe(STEEL.material);
    expect(words(doc, 'cage_theme', 'part')).toEqual({ click: `Right-click takes the paint off this surface: ${coreMaterials.get(BRICK.material)!.displayName}, painted across the piece, shows.`, nothing: null });
    expect(shown(applyCommand(doc, reset(doc, 'cage_theme', 'part')), 'cage_theme')).toBe(BRICK.material);
  });

  it('after "Keep current look" a surface can be reset by itself: a kept style stays the style, a look kept as paint comes off', () => {
    // Prototype has no style of its own: each part keeps its look, and Reset gives one surface the new theme's.
    const plain = kept('core.prototype', 'core.tomb');
    expect(words(plain.doc, plain.id, 'part').nothing).toBeNull();
    expect(emptyPaint(reset(plain.doc, plain.id, 'part'))).toBe(false);
    // Imperial Arena has one: the building keeps it, nothing on it is paint, and Reset is back to it.
    const styled = kept('core.imperial', 'core.industrial');
    const is = shown(styled.doc, styled.id);
    for (const scope of ['part', 'piece'] as const) expect(words(styled.doc, styled.id, scope)).toEqual({ click: 'Right-click resets to the style.', nothing: null });
    const painted = applyCommand(styled.doc, structurePaintCommand(styled.doc, wallOf(styled.doc, styled.id), STEEL, 'surface', 'part'));
    expect(shown(painted, styled.id)).toBe(STEEL.material);
    expect(shown(applyCommand(painted, reset(painted, styled.id, 'part')), styled.id)).toBe(is);
  });
});

describe('groundLayerAt: the ground under Ground paint', () => {
  it('names the ground, the Ground theme and its base, and whether the cell is painted', () => {
    const t = newTerrain(16, 2, [0, 0], 'ground.quarry');
    t.grounds = ['core.pbr_sand'];
    t.materials[0] = 1;
    const corner = groundLayerAt(t, t.origin[0] + 0.5, t.origin[1] + 0.5)!;
    expect(corner).toEqual({ material: 'core.pbr_sand', base: 'core.pbr_gravel', theme: 'ground.quarry', painted: true });
    expect(groundLayerAt(t, 0.5, 0.5)).toEqual({ material: 'core.pbr_gravel', base: 'core.pbr_gravel', theme: 'ground.quarry', painted: false });
    expect(groundLayerAt(t, 1000, 0)).toBeNull();
  });
});

// TILE-SURFACES: MapMaker's tile card offered floor, walls, pillars, underside and trim on every tile: a platform's walls,
// a room's pillars where it has none. Paint on those is on nothing. Metal was offered by the tile's walls alone, not on a stairwell's rails.
describe('the surfaces a tile shows (its card offers paint for these)', () => {
  const tile = (id: string, more: Partial<TilePlacement> = {}): TilePlacement => ({ id: 'tile_one', tile: id, x: 3, y: -2, z: 1, rotation: 1, ...more });
  const doc = makeMap([], []);
  const of = (id: string, more: Partial<TilePlacement> = {}) => tileSlots(doc, tile(id, more)).join(' ');

  it('by kind, and by its walls and room options', () => {
    expect(of('core.platform')).toBe('floor underside');
    expect(of('core.room')).toBe('floor walls underside trim');
    expect(of('core.room', { edges: { '0,0,0:E': 'bars' } })).toBe('floor walls underside trim metal');
    expect(of('core.room', { options: { ceiling: 'roof' } })).toContain('roof');
    expect(of('core.stairwell')).toContain('metal');
  });

  // LEVEL-FINISH: 39 kinds offered a floor that lies under a finish of their own (a street, a lawn, ice) or a flight of
  // steps: nothing of it shows, or strips a millimetre wide. Each was painted pink in MapMaker, saved and opened again.
  it('no floor where a finish or steps lie over all of it', () => {
    const under = ['gothic.cemetery', 'medieval.road', 'desert.street', 'snow.frozen_lake', 'snow.ice_ridge', 'jungle.overgrown_ruin', 'suburban.gas_station', 'egypt.pyramid', 'jungle.cave', 'core.stairs', 'core.ramp', 'core.cavea'];
    for (const id of under) expect(of(id), id).not.toContain('floor');
    expect([of('gothic.cemetery'), of('core.stairs')]).toEqual(['underside', 'walls solids underside trim']);
    // A strip one does see keeps it: 5 cm round the lighthouse and the emperor's box, the bottom of the hole in the ice.
    for (const id of ['core.platform', 'harbor.lighthouse', 'imperial.emperor_box', 'snow.ice_hole', 'gothic.crypt']) expect(of(id), id).toContain('floor');
    // An unpainted roof's top wears the floor's paint, so a roofed tile offers it whatever lies on its floor.
    expect(of('core.stairs', { options: { ceiling: 'roof' } })).toMatch(/^floor .*roof/);
  });

  it('paint on one of them changes what is drawn; on any other nothing', () => {
    const drawn = (t: TilePlacement) => {
      const map = { ...doc, classicStructure: { ...doc.classicStructure, tiles: [t] } };
      const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
      return visibleFaces(boxes).map((f) => (boxes[f.box]!.surface ? 'own' : resolveSurface(map, t, faceSlot(boxes[f.box]!, f.normal)).material.id)).join();
    };
    for (const id of ['core.street', 'core.room', 'core.platform', 'core.stairwell', 'jungle.overgrown_ruin']) {
      const plain = drawn(tile(id));
      const shown = tileSlots(doc, tile(id));
      for (const slot of ['floor', 'walls', 'solids', 'trim', 'metal'] as const) expect([id, slot, drawn(tile(id, { surfaces: { [slot]: { material: 'core.pbr_brick_old', tint: null } } })) !== plain]).toEqual([id, slot, shown.includes(slot)]);
    }
  });
});
