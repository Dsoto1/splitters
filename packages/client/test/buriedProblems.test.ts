// MapMaker's Problems list names a pickup or a start that lies in the ground (shared editor/buried.ts), going by the
// ground as the view shows it, paths and pads worked in, and a click on the line selects the thing.
import { MapEntity, newMapDocument, newTerrain, type MapDocument } from '@tiletrigger/shared';
import { expect, it, vi } from 'vitest';

it('a pickup under the ground as shown is in the list, and its line selects it', async () => {
  // (The check a moment later never comes: `allIssues` works the list out at once.)
  vi.stubGlobal('window', { setTimeout: () => 0, addEventListener: () => undefined });
  const { MapChecks } = await import('../src/editor/mapChecks.ts');
  const terrain = newTerrain(64, 2);
  const entities = [MapEntity.parse({ id: 'disc', kind: 'pickup', item: 'core.health_large', position: [0, 0.2, 0] })];
  const doc: MapDocument = { ...newMapDocument('Raised'), terrain, entities };
  const selected: unknown[] = [];
  const app = {
    doc,
    oneDoc: doc,
    viewDoc: doc,
    shownGround: { ...terrain, heights: terrain.heights.map(() => 50) },
    mapBoxes: () => [],
    issuesNow: [],
    set issues(v: never[]) {
      this.issuesNow = v;
    },
    mapTest: { issues: () => [] },
    expansion: { partOf: new Map() },
    placementOf: () => undefined,
    setLevel: () => undefined,
    setSelection: (s: unknown) => selected.push(s),
    setTool: () => undefined,
    focusSelection: () => undefined,
  };
  const checks = new MapChecks(app as never);
  checks.validate();
  const line = checks.allIssues().find((i) => i.code === 'pickup.buried');
  expect(line?.message).toBe('pickup disc lies 30 cm under the ground');
  checks.focusIssue(line!);
  expect(selected).toEqual([{ tiles: [], entities: ['disc'] }]);
});
