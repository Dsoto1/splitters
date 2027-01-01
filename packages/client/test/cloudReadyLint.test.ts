import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * WARM-CLOUD (c): Babylon announces a new material a task late (Scene.addMaterial: TimingTools.SetImmediate), so a lit
 * material made and drawn in the same frame mid-match compiled once without the cloud-shadow plugin, then again with it
 * (warmvariants2's puff, the splats). Where the game makes such a material mid-match it calls cloudReady(material) right
 * after its own setup, which attaches the plugin then, in the order the watch's own loop uses (same programs as materials
 * made before the gate).
 *
 * This lint lists every `new StandardMaterial(` / `new PBRMaterial(` in the client. One followed (within 30 lines) by
 * cloudReady( is fine. The rest are pinned per file: made with the view or the map, before the cloud watch (the watch's
 * loop gives them the plugin), unlit, or in a scene the clouds never watch (menus, tools). Only the four lazy ones below
 * are audited; the pinned counts are as found on main 92a41eda5, NOT individually audited. A new construction site, or one
 * more in a pinned file, fails here: decide whether it can be made mid-match (then call cloudReady) or pin it with why.
 * Audited mid-match sites: impactVisuals.ts (a hole look's material, a puff's), splatDecals.ts (a splat look's, the glow);
 * WARM-CLOUD-2: view.ts solid() (avatars, projectiles, blasts, debris), a broken pane's shards, the kick boot;
 * arsenalVisuals mat, opticHousing bodyMaterial, pickupVisuals mat, shieldView insideMaterial (both kinds); flagVisuals mat,
 * coverState sandbagMaterial, iceBlocks iceMaterial, fortsClient fortMaterial (pieces, team strips, barrier, ghost);
 * cockpitInterior cockpitMaterial; glassVisuals' cracks (drawn by the warm-up too, warmDraw).
 * `.clone()` isn't counted: a clone of a material that has the plugin carries it at once (test/cloudReady.test.ts), and
 * sources are made before the gate. Materials the glTF loader makes mid-match, and the lazy pinned sites the audit found
 * lit, are WARM-CLOUD-2 (docs/QUEUE.md).
 */
const PINNED: Record<string, number> = {
  'backdrop.ts': 1,
  'borderVisuals.ts': 4,
  'content/gear.ts': 1,
  'content/mergeParts.ts': 1,
  'content/models.ts': 1,
  'editor/breakWallMarks.ts': 1,
  'editor/buildAreaVisuals.ts': 3,
  'editor/designerVisuals.ts': 1,
  'editor/editorView.ts': 8,
  'editor/groundGlass.ts': 1,
  'editor/levelGuides.ts': 1,
  'editor/mapTestOverlay.ts': 1,
  'editor/pathTool.ts': 1,
  // The outline's markers in MapMaker: unlit, never in a match.
  'editor/playAreaTool.ts': 1,
  'editor/routeTool.ts': 1,
  'editor/smallIcons.ts': 1,
  'editor/walkableOverlay.ts': 1,
  // (Calls cloudReady after its own plugins, further down than the 30 lines looked at: test/cloudReadyTrees.test.ts.)
  'environment/envMaterials.ts': 1,
  'foliage.ts': 2,
  'frontend/menuScene.ts': 2,
  'game/arsenalVisuals.ts': 4,
  'game/attachments.ts': 1,
  'game/bloodVisuals.ts': 2,
  'game/canopyVisuals.ts': 2,
  'game/firstPersonBody.ts': 1,
  'game/flagVisuals.ts': 1,
  'game/glassVisuals.ts': 3,
  'game/hitboxOverlay.ts': 1,
  'game/impactVisuals.ts': 5,
  'game/insigniaMesh.ts': 1,
  'game/muzzleVisuals.ts': 1,
  'game/opticHousing.ts': 1,
  'game/pickupVisuals.ts': 1,
  'game/scenarioVisuals.ts': 7,
  'game/shadowProxy.ts': 1,
  'game/shieldView.ts': 1,
  'game/shieldWear.ts': 1,
  'game/skyEffects.ts': 1,
  'game/skyEnvironment.ts': 1,
  'game/steadyArcs.ts': 1,
  // (One, made with the view, unlit: the watch leaves it alone.)
  'game/swarmFx.ts': 1,
  'game/view.ts': 7,
  'levelMerge.ts': 1,
  'mapMeshes.ts': 1,
  'roadMeshes.ts': 1,
  'tools/characterManager.ts': 1,
  'tools/characterViewer.ts': 1,
  'tools/envLab.ts': 1,
  'tools/gripSheet.ts': 2,
  'tools/propLineup.ts': 3,
  'tools/sightSheet.ts': 2,
};

const root = join(__dirname, '../src');
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
});

describe('materials made mid-match take the cloud-shadow plugin at once (cloudReady)', () => {
  it('every construction site calls cloudReady or is pinned', () => {
    const found: Record<string, number> = {};
    for (const p of files(root)) {
      const lines = readFileSync(p, 'utf8').split('\n');
      lines.forEach((l, i) => {
        if (!/new (StandardMaterial|PBRMaterial)\(/.test(l)) return;
        // The material's own variable (`const m = new …`, `this.dustMat = new …`): cloudReady must name it, so a second
        // material made near an existing call isn't counted as covered.
        const v = /([\w.$]+)\s*=\s*new (?:StandardMaterial|PBRMaterial)\(/.exec(l)?.[1];
        const call = v ? `cloudReady(${v})` : 'cloudReady(';
        if (lines.slice(i, i + 30).join('\n').includes(call)) return;
        const k = relative(root, p).split('\\').join('/');
        found[k] = (found[k] ?? 0) + 1;
      });
    }
    expect(found).toEqual(PINNED);
  });
});
