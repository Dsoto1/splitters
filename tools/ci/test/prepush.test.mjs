import { describe, expect, it } from 'vitest';
import { prepushRefusal, prepushSteps, releasedNotesRefusal } from '../prepush.mjs';

describe('pnpm prepush', () => {
  const sha = '0123456789abcdef';
  it('refuses a commit that origin/main is not merged into: checks before the merge do not count', () => {
    expect(prepushRefusal({ mainInHead: false, mainSha: sha, dirty: [] })).toMatch(/origin\/main \(01234567\) is not in this commit: merge it first/);
    // (Not merged comes first: a dirty tree matters only for the commit that would be checked.)
    expect(prepushRefusal({ mainInHead: false, mainSha: sha, dirty: ['a.ts'] })).toMatch(/merge it first/);
  });
  it('refuses uncommitted changes, naming a few', () => {
    expect(prepushRefusal({ mainInHead: true, mainSha: sha, dirty: ['a.ts', 'b.ts'] })).toMatch(/uncommitted changes \(a\.ts, b\.ts\): commit them first/);
    expect(prepushRefusal({ mainInHead: true, mainSha: sha, dirty: ['a', 'b', 'c', 'd', 'e'] })).toMatch(/\(a, b, c, and 2 more\)/);
  });
  it('runs on a clean commit with main merged', () => {
    expect(prepushRefusal({ mainInHead: true, mainSha: sha, dirty: [] })).toBeNull();
  });
  it('typecheck, content check, the unit tests for the change, then the plan; the flows only when asked', () => {
    expect(prepushSteps({ e2e: false }).map((s) => s[1].join(' '))).toEqual(['pnpm typecheck', 'pnpm content:check', 'pnpm test:changed', 'pnpm ci:plan']);
    expect(prepushSteps({ e2e: true }).map((s) => s[1].join(' ')).slice(4)).toEqual(['pnpm build', 'pnpm e2e:changed']);
  });

  describe("a released version's notes stay as on main", () => {
    const main = '# Changelog\n\n## Unreleased\n\n- Ladders.\n\n## 0.13.0 (2026-12-28)\n\n- Doors.\n- Boats.\n\n## 0.12.0 (2026-12-21)\n\n- Hats.\n';
    it('a new line under Unreleased is fine, and so is a version being cut', () => {
      expect(releasedNotesRefusal(main, main.replace('- Ladders.', '- Ladders.\n- Trees.'))).toBeNull();
      expect(releasedNotesRefusal(main, main.replace('## Unreleased\n', '## Unreleased\n\n## 0.14.0 (2027-01-04)\n'))).toBeNull();
    });
    it('refuses a line that slid into a finished version, naming both', () => {
      expect(releasedNotesRefusal(main, main.replace('- Boats.', '- Trees.\n- Boats.'))).toMatch(/section of 0\.13\.0.*"- Trees\."/);
    });
    it('refuses a finished version that lost a line or is gone', () => {
      expect(releasedNotesRefusal(main, main.replace('- Hats.\n', ''))).toMatch(/section of 0\.12\.0.*a line is missing/);
      expect(releasedNotesRefusal(main, main.slice(0, main.indexOf('## 0.12.0')))).toMatch(/section of 0\.12\.0.*it is gone/);
    });
  });
});
