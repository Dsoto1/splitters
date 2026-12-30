import {
  allCopies,
  applyCommand,
  changeRefusal,
  coreCatalog,
  coreMaterials,
  EDGE_STYLE_LABELS,
  EDGE_STYLES,
  edgeGlassAt,
  emptyPaint,
  faceSlot,
  finishName,
  GROUND_REFUSAL,
  groundLayerAt,
  GLASS_EDGES,
  GLASS_KIND_LABELS,
  copyPaintCommand,
  materialRefusal,
  needsAll,
  paintCommand,
  pieceAsItStands,
  piecesFor,
  resolveSurface,
  setEdgeCommand,
  setEdgeGlassCommand,
  paintLabel,
  resetWords,
  structurePaintCommand,
  structurePaintTarget,
  SURFACE_SLOT_LABELS,
  surfaceLayer,
  swapFinishCommand,
  targetName,
  groundThemeDef,
  type EdgeStyle,
  type EdgeTarget,
  type GlassKind,
  type GroundLayer,
  type MapDocument,
  type PaintRefusal,
  type PaintScope,
  type PieceScope,
  type ResolvedStyle,
  type StructureTarget,
  type SurfaceLayers,
  type SurfaceSlot,
  type SurfaceStyle,
  type TilePlacement,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { $, escapeHtml } from './editorDom.ts';

/** The Paint and Walls tools: painting surfaces and the ground, building a cell side as a wall, door or window with its glass, and picking a style up (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class PaintTools {
  constructor(readonly app: EditorApp) {}

  /** Style the Walls tool builds with. */
  edgeStyle: EdgeStyle = 'window';
  /** Cell side under the pointer for the wall tool. */
  hoverEdge: EdgeTarget | null = null;
  paintStyle: SurfaceStyle = { material: 'core.red_brick', tint: null };
  /**
   * (DYERS-TOOLS D) The brush holds a colour and no material: what it paints keeps its own. So from the first colour picked
   * until a material is picked (a swatch, Alt+click), and by the tick under the tints at any time.
   */
  colourOnly = false;
  /** A material was picked by hand: a colour picked after it goes with it. */
  private inHand = false;
  paintScope: PaintScope = 'surface';

  /** A material for the brush, picked by hand; with it goes the colour it has, or `tint`. */
  pickMaterial(material: string, tint = this.paintStyle.tint): void {
    this.paintStyle = { material, tint };
    this.inHand = true;
    this.colourOnly = false;
  }

  /** A colour for the brush: on the material in hand, or alone where none was picked. */
  pickTint(tint: string | null): void {
    this.paintStyle = { ...this.paintStyle, tint: tint?.toLowerCase() === '#ffffff' ? null : tint };
    if (!this.inHand) this.colourOnly = true;
  }

  /** What the brush puts on a target: its material and colour, or the target's own material in its colour. */
  brushOn(t: StructureTarget): SurfaceStyle {
    return this.colourOnly ? { material: this.currentLook(t).material.id, tint: this.paintStyle.tint } : this.paintStyle;
  }

  /** Why the brush can't go on a target, or null: a ground on a wall, a colour alone on a block in the theme's own paint. */
  private brushRefusal(t: StructureTarget): string | null {
    if (!this.colourOnly) return materialRefusal(t, this.paintStyle.material);
    if (t.kind === 'block' && !t.block.material) return "This block is in the theme's own paint, which takes no colour: pick a material for it first";
    return null;
  }

  /** On a set piece: paint the material across the piece (the owner's answer 5a, the default) or this part only. */
  pieceScope: PieceScope = 'piece';

  /** "Apply to", one choice for the Paint panel and a tile's card. "On a set piece" has no say in "Every surface with this finish". */
  setScope(scope: PaintScope): void {
    this.paintScope = scope;
    $<HTMLSelectElement>('ed-scope').value = scope;
    $<HTMLSelectElement>('ed-piece-scope').disabled = scope === 'finish';
    this.app.hover.updateHover();
  }

  /**
   * What Structure paint (B) would paint under the pointer: a tile's surface, a free block, a set-piece part, or why
   * not (the ground: Ground paint is Shift+B; a prop; glass; a kit tile's own finish). Painting plan Phase 1.
   */
  paintTarget(): StructureTarget | PaintRefusal {
    return structurePaintTarget(this.app.doc, this.app.expansion, this.app.setPieceLib, this.app.hoverFace);
  }

  /** The look a target shows now (what Alt/I picks up, and the label's "now"). */
  currentLook(t: StructureTarget): ResolvedStyle {
    const doc = this.app.viewDoc;
    if (t.kind === 'tile') return resolveSurface(doc, t.tile, t.slot);
    if (t.kind === 'part' && t.slot) return resolveSurface(doc, t.drawn as TilePlacement, t.slot);
    const block = t.kind === 'block' ? t.block : (t.drawn as Extract<StructureTarget, { kind: 'block' }>['block']);
    const own = block.material ? coreMaterials.get(block.material) : undefined;
    // An unpainted block shows the theme's floor on top and its underside elsewhere (as it is drawn).
    const face = this.app.hoverFace;
    return own ? { material: own, tint: block.tint ?? null } : resolveSurface(doc, undefined, face ? faceSlot(face.box, face.normal) : 'solids');
  }

  /** The layers under the cursor: base Structure theme → set piece look → your paint, the one shown marked (painting Phase 2). */
  layers(t: StructureTarget): SurfaceLayers {
    const face = this.app.hoverFace;
    return surfaceLayer(this.app.doc, this.app.setPieceLib, t, face ? faceSlot(face.box, face.normal) : undefined);
  }

  /**
   * What Structure paint says about the pointer: what is under it, the layers its look comes from, and what a click
   * does (or why not). The status line and the card by the cursor both show it.
   */
  describe(): { name: string; layers: SurfaceLayers | null; click: string; bad: boolean } {
    const t = this.paintTarget();
    if (t.kind === 'refused') {
      if (t.reason === 'ground') {
        const ground = this.groundUnder();
        return { name: ground ? `Ground · ${ground}` : 'Ground', layers: null, click: `Structure paint doesn't paint the ground. A click does nothing. ${GROUND_REFUSAL.replace("Structure paint doesn't paint the ground. ", '')}`, bad: true };
      }
      return { name: t.message.split(':')[0]!, layers: null, click: t.message, bad: true };
    }
    const layers = this.layers(t);
    const name = targetName(t, (id) => coreCatalog.get(id)?.displayName ?? id);
    const own = this.brushOn(t);
    const held = coreMaterials.get(own.material)?.displayName ?? own.material;
    const brush = this.colourOnly ? (own.tint ? `the colour ${own.tint} (its material stays)` : 'no colour (its material stays)') : held;
    const refusal = this.brushRefusal(t);
    if (refusal) return { name, layers, click: refusal, bad: true };
    if (this.paintScope === 'finish') return { name, layers, click: `Click paints ${brush} on every surface of the map with this finish: ${finishName(asStyle(this.currentLook(t)))}. Alt+click picks it up.`, bad: false };
    const where = t.kind === 'part' ? (this.pieceScope === 'part' ? 'on this surface only' : `across this ${t.def.displayName}`) : t.kind === 'block' ? (this.paintScope === 'surface' ? 'on this block' : 'on these blocks') : SCOPE_WORDS[this.paintScope];
    const shown = layerStyle(layers);
    const copies = t.kind === 'part' ? this.app.copyScope.copies(t.placement.id) : 0;
    const to = t.kind === 'part' && copies ? this.app.copyScope.to(t.placement.id) : null;
    const whom = !copies ? '' : to === 'one' ? ', on this copy only' : to === 'all' ? `, on ${allCopies(copies)}` : ` (${copies} linked copies: it asks which)`;
    // Right-click takes your paint off: the look below shows (the set piece's look, else the theme; resetWords).
    return { name, layers, click: `Click paints ${brush} ${where}${whom}. Alt+click picks up ${shown}. ${resetWords(t, layers, this.pieceScope).click}`, bad: false };
  }

  /** The ground layer under the pointer (Structure paint over bare ground names it), as "Gravel (Ground theme: Quarry)". */
  groundUnder(): string | null {
    const t = this.app.doc.terrain;
    const p = this.app.hoverPoint;
    const g = t && p ? groundLayerAt(t, p.x, p.z) : null;
    return g ? groundWords(g) : null;
  }

  /** The status line for Structure paint: what is under the cursor, its layers (the one shown ✓), and what a click does. */
  label(): string {
    const d = this.describe();
    if (!d.layers) return d.name.startsWith('Ground') ? `${d.name} · ${GROUND_REFUSAL}` : d.click;
    return `${d.name} · ${chainText(d.layers)} · ${d.click}`;
  }

  /** The card by the cursor (HTML): the surface, the three layers as chips with the shown one marked, and the click. */
  card(): { title: string; html: string; tone: string } {
    const d = this.describe();
    const [first, ...rest] = d.name.split(' · ');
    const what = d.layers ? d.layers.surface : first;
    const head = `<b><span class="ed-surface">${escapeHtml(what!)}</span>${rest.length ? ` · ${escapeHtml(rest.join(' · '))}` : ''}</b>`;
    const chain = d.layers
      ? `<div class="ed-chain">${(['base', 'look', 'paint'] as const)
          .map((k) => {
            const l = d.layers![k];
            const value = l.style ? `${l.style.material.displayName}${l.style.tint ? ` (${l.style.tint})` : ''}` : 'none';
            // A layer that gives nothing says only "none" (or why: not a set piece).
            const source = l.style || k === 'look' ? l.source : '';
            return `<span class="ed-layer ${k}${d.layers!.winner === k ? ' shown' : ''}${l.style ? '' : ' none'}" data-layer="${k}"><small>${escapeHtml(l.title)}</small>${source && source !== 'none' ? `<small>${escapeHtml(source)}</small>` : ''}<em>${escapeHtml(value)}</em></span>`;
          })
          .join('<i>→</i>')}</div>`
      : '';
    return { title: d.name, html: `${head}${chain}<span class="ed-click${d.bad ? ' bad' : ''}">${escapeHtml(d.click)}</span>`, tone: d.bad ? 'bad' : 'pick' };
  }

  paintAtHover(clear: boolean, first = true): void {
    const target = this.paintTarget();
    if (target.kind === 'refused') {
      // Says so (once a stroke): nothing is painted.
      if (first) this.app.toast(target.message, target.reason !== 'ground');
      return;
    }
    // (Whether the building can be changed at all is asked at the press; over the rest of a stroke it stays as it is.)
    const refusal = (clear ? null : this.brushRefusal(target)) ?? (first ? changeRefusal(this.app.doc, target) : null);
    if (refusal) {
      if (first) this.app.toast(refusal, true);
      return;
    }
    if (this.paintScope === 'finish') {
      // One press, one change: a stroke would change the finish of all it passes.
      if (first) this.changeFinish(this.currentLook(target), clear ? null : this.brushOn(target));
      return;
    }
    // (A linked copy of a building: all its copies, or this one.)
    if (target.kind === 'part' && this.app.copyScope.copies(target.placement.id)) return this.paintCopy(target, clear, first);
    const cmd = structurePaintCommand(this.app.doc, target, clear ? null : this.brushOn(target), this.paintScope, this.pieceScope, this.colourOnly);
    if (emptyPaint(cmd)) {
      // A Reset that takes nothing off says why, once a stroke.
      const why = clear && first ? resetWords(target, this.layers(target), this.pieceScope).nothing : null;
      if (why) this.app.toast(why);
      return;
    }
    this.app.run(paintLabel(target, clear, this.paintScope, this.pieceScope), cmd);
  }

  /**
   * Paint (or Reset) on a linked copy of a building: by the answer that holds (copyScope.ts), else the press asks, and the
   * stroke paints nothing. A stroke that runs on to another linked copy leaves it: a click there asks for that one.
   */
  private paintCopy(t: Extract<StructureTarget, { kind: 'part' }>, clear: boolean, first: boolean): void {
    const { doc, copyScope, placeLib: lib } = this.app;
    const id = t.placement.id;
    const style = clear ? null : this.brushOn(t);
    const nothing = { error: (clear && resetWords(t, this.layers(t), this.pieceScope).nothing) || SAME_PAINT };
    /** What was pointed at, on this map: after Make unique its copy is another structure's, with the same parts. */
    const on = (d: MapDocument): typeof t => {
      const placement = d.setPieces!.find((p) => p.id === id)!;
      return d === doc ? t : { ...t, placement, def: pieceAsItStands(d, piecesFor(d, lib), placement) ?? t.def };
    };
    const all = (d: MapDocument) => {
      const command = structurePaintCommand(d, on(d), style, this.paintScope, this.pieceScope, this.colourOnly);
      return emptyPaint(command) ? nothing : { command };
    };
    const one = (d: MapDocument) => copyPaintCommand(d, t, style, this.pieceScope, lib, this.colourOnly);
    const to = copyScope.to(id);
    const o = to === 'all' ? null : one(doc);
    // (Reset of paint that is on all the copies, where the answer was this one: asked again, without that answer.)
    const again = to === 'one' && !!o && 'error' in o && needsAll(o.error);
    const a = to === 'one' && !again ? null : all(doc);
    if ([a, o].every((r) => !r || 'error' in r)) {
      // (The look it has already: nothing to say. A Reset that takes nothing off says why, once a stroke.)
      if (first && nothing.error !== SAME_PAINT) this.app.toast(nothing.error);
      return;
    }
    if ((!to || again) && !first) return this.app.toast(`${t.def.displayName} is linked too: click this copy by itself to say whether all of them change`);
    copyScope.change(id, { label: paintLabel(t, clear, this.paintScope, this.pieceScope), all: (d) => (d === doc && a ? a : all(d)), one: (d) => (d === doc && o ? o : one(d)) });
  }

  /** "Every surface with this finish": what shows `from` anywhere on the map shows `to`, one undo step (shared finishSwap.ts). */
  changeFinish(from: ResolvedStyle, to: SurfaceStyle | null): void {
    if (!to) return this.app.toast('Reset takes paint off one surface, a piece type, a level or the whole map: choose one in Apply to');
    const r = swapFinishCommand(this.app.doc, this.app.setPieceLib, asStyle(from), to);
    if ('error' in r) return this.app.toast(r.error, true);
    const [was, now] = [finishName(asStyle(from)), finishName(to)];
    if (!r.changed || !this.app.run(`Change ${was} to ${now}`, r.command)) return;
    this.app.toast(`${was} is now ${now}: ${r.changed} surface${r.changed === 1 ? '' : 's'} changed${r.left ? `; ${r.left} on blocks that show two of the theme's materials stay` : ''}`);
  }

  /** A tile's card, Surfaces: one surface given a style (null: the theme's), as far as Apply to says. */
  paintTile(t: TilePlacement, slot: SurfaceSlot, style: SurfaceStyle | null): void {
    if (this.paintScope === 'finish') return this.changeFinish(resolveSurface(this.app.doc, t, slot), style);
    this.app.run(`Paint ${SURFACE_SLOT_LABELS[slot].toLowerCase()}`, paintCommand(this.app.doc, t.id, slot, style, this.paintScope));
  }

  /** Glass the wall tool puts in windows, twin windows and firing slits (none, breakable or reinforced). */
  edgeGlass: GlassKind | null = null;

  /** Wall tool: build the hovered cell side in the given style (windows get the chosen glass, or none). */
  edgeAtHover(style: EdgeStyle): void {
    const target = this.hoverEdge;
    if (!target) return;
    this.setEdge(target, style, this.edgeGlass);
  }

  /** Build a side in `style`, with `glass` in its window (the Walls tool and the inspector alike). */
  setEdge(target: EdgeTarget, style: EdgeStyle, glass: GlassKind | null): void {
    const cmd = setEdgeCommand(this.app.doc, target, style);
    if ('error' in cmd) return this.app.toast(cmd.error, true);
    // Glass goes with the window: set (or clear) it in the same undo step.
    const glazed = GLASS_EDGES.has(style as never) ? glass : null;
    const glassCmd = setEdgeGlassCommand(applyCommand(this.app.doc, cmd), target, glazed);
    const label = style === 'auto' ? 'Reset wall' : `Wall: ${EDGE_STYLE_LABELS[style]}${glazed ? ` (${GLASS_KIND_LABELS[glazed].toLowerCase()} glass)` : ''}`;
    const had = edgeGlassAt(this.app.doc, target);
    this.app.run(label, 'error' in glassCmd || (!glazed && !had) ? cmd : { kind: 'batch', commands: [cmd, glassCmd] });
  }

  /** Eyedropper: copy the hovered surface's effective style into the brush (a kit tile's own finish too: it can't be painted, but picked up). */
  pickStyleAtHover(): void {
    const target = this.paintTarget();
    let s: ResolvedStyle;
    if (target.kind === 'refused') {
      const own = target.reason === 'finish' ? this.app.hoverFace?.box.surface : undefined;
      const material = own && coreMaterials.get(own.material);
      if (!material) return this.app.toast(target.message, target.reason !== 'ground');
      s = { material, tint: own.tint };
    } else s = this.currentLook(target);
    this.pickMaterial(s.material.id, s.tint);
    this.app.palettes.syncPaintUi();
    this.app.toast(`Picked ${s.material.displayName}${s.tint ? ` tinted ${s.tint}` : ''}`);
  }

  // ---------------------------------------------------------------- UI

  /** Walls & Openings tool; `cycle` moves on to the next style. */
  wallsTool(cycle: boolean): void {
    const styles = EDGE_STYLES.filter((x) => x !== 'auto');
    const now = this.app.tool.kind === 'edge' ? this.app.tool.style : this.edgeStyle;
    const next = cycle ? styles[(styles.indexOf(now as (typeof styles)[number]) + 1) % styles.length]! : now;
    this.app.setTool({ kind: 'edge', style: next });
  }
}

const asStyle = (s: ResolvedStyle): SurfaceStyle => ({ material: s.material.id, tint: s.tint });

/** The shown layer's material name. */
const layerStyle = (l: SurfaceLayers): string => {
  const s = l[l.winner].style;
  return s?.material.displayName ?? 'its style';
};

/** The chain as words: "Structure theme Imperial Arena: Opus → Style Imperial (the theme's): Marble ✓ → Your paint: none". */
export function chainText(l: SurfaceLayers): string {
  return (['base', 'look', 'paint'] as const)
    .map((k) => {
      const step = l[k];
      const value = step.style?.material.displayName ?? 'none';
      const from = k === 'paint' || !step.style ? '' : ` ${step.source}`;
      return `${step.title}${from}: ${value}${l.winner === k ? ' ✓' : ''}`;
    })
    .join(' → ');
}

/** A ground layer as words: "Gravel (Ground theme: Quarry)" or "Sand (painted; Ground theme Quarry: Gravel)". */
export function groundWords(g: GroundLayer): string {
  const name = (id: string) => coreMaterials.get(id)?.displayName ?? id;
  const theme = groundThemeDef(g.theme).displayName;
  return g.painted ? `${name(g.material)} (painted; Ground theme ${theme}: ${name(g.base)})` : `${name(g.material)} (Ground theme: ${theme})`;
}

/** A click on a surface that has the look already does nothing and says nothing. */
const SAME_PAINT = 'It is painted that way already';

const SCOPE_WORDS: Record<PaintScope, string> = { surface: 'on this surface', sameType: 'on every piece of this type', level: 'on this level', all: 'on the whole map', finish: 'on every surface with this finish' };
