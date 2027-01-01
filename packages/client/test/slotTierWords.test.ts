import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isUnlistedMap, type GameMode, type MapDocument, type VoteCandidate } from '@tiletrigger/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { suitePool } from '../../server/src/rotation.ts';
import type { ArcadeMap } from '../src/frontend/frontEnd.ts';
import type { MapIndexEntry } from '../src/mapIndex.ts';
import { mainFunction, mainPiece } from './mainPiece.ts';
import { pageDom } from './pageDom.ts';

/**
 * What the Publish dialog says of a map's tier (shared map/slot.ts, `slot.tier`; its words: shared test/slot.test.ts) is
 * what happens: marked Experimental, an official map leaves the vote for the next map, the hub's and the page's own, and is
 * listed under Experimental; marked Core it is back in both. Looked at for each of the trilogy's three places, with nothing
 * read of what is on the maps.
 */

pageDom();
let menu: typeof import('../src/frontend/frontEnd.ts');
let quick: typeof import('../src/frontend/quickPlay.ts');
beforeAll(async () => {
  menu = await import('../src/frontend/frontEnd.ts');
  quick = await import('../src/frontend/quickPlay.ts');
}, 60000);

const TIERS = ['experimental', undefined] as const;
const MODE: GameMode = 'core.tdm';

describe.each(['jungle_steps', 'vinefall_sanctum', 'step_temple'])('%s, Experimental and Core', (id) => {
  const file = JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')) as MapDocument;
  const marked = (tier: (typeof TIERS)[number]): MapDocument => ({ ...file, metadata: { ...file.metadata, tier } });
  /** The site's index entry for it (mapIndexPlugin.ts makes it at build time). */
  const entry = (tier: (typeof TIERS)[number]) => ({ key: id, metadata: marked(tier).metadata, modes: [MODE], caps: [24] }) as unknown as MapIndexEntry;

  it('the vote for the next map: out of it, and in it again, on a server and on the page', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tier-'));
    try {
      const onServer = TIERS.map((tier) => {
        writeFileSync(join(dir, `${id}.json`), JSON.stringify(marked(tier)));
        return suitePool(dir).forMode(MODE).map((c) => c.map);
      });
      expect(onServer).toEqual([[], [id]]);
    } finally {
      rmSync(dir, { recursive: true });
    }
    const onPage = TIERS.map((tier) => {
      const pool = mainPiece<(mode: GameMode) => VoteCandidate[]>('pool', (main) => /^ {4}pool: (\(mode\) =>[\s\S]*?\}\)),$/m.exec(main)?.[1]?.replace(/^/, 'const pool = '), { MAP_INDEX: [entry(tier)], inSuite: () => true, isUnlistedMap });
      return pool(MODE).map((c) => c.map);
    });
    expect(onPage).toEqual([[], [id]]);
  });

  it('the list: under the Experimental heading, and with the core maps again', () => {
    const headings = TIERS.map((tier) => {
      const arcadeMaps = mainPiece<() => ArcadeMap[]>('arcadeMaps', mainFunction('arcadeMaps'), {
        MAP_INDEX: [entry(tier)],
        OFFLINE_MAPS: {},
        EXPERIMENTAL_GROUP: menu.EXPERIMENTAL_GROUP,
        isOfflineMap: () => false,
        isUnlistedMap,
        suggestedBots: quick.suggestedBots,
        builtInEntry: (key: string, _: unknown, rest: object) => ({ key, ...rest }),
        blurbOf: () => '',
        byName: () => 0,
      });
      return arcadeMaps().map((m) => [m.key, m.group]);
    });
    expect(headings).toEqual([[[id, menu.EXPERIMENTAL_GROUP]], [[id, undefined]]]);
  });

  it("is on none of Quick Play's lists: were it, its tier would count there too, and the dialog would have to say so", () => {
    expect(Object.values(quick.QUICK_MAPS).flat()).not.toContain(id);
  });
});
