/**
 * An older client in a match whose host has a newer team identity (Grove, Coral, added 2026-12-21): MatchRules.teamEmblems
 * carries the id, which the older build doesn't know. It must show that team plain: its name, its colour and the team's
 * plain symbol (no emblem, no tag), and draw it on the minimap without a crash. Here the older build is the client with
 * the shared list cut back to the owner's 20.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tiletrigger/shared', async (orig) => {
  const m = await orig<typeof import('@tiletrigger/shared')>();
  const twenty = m.TEAM_IDENTITIES.slice(0, 20);
  const known = new Map(twenty.map((t) => [t.id, t]));
  return { ...m, TEAM_IDENTITIES: twenty, teamIdentity: (id: unknown) => (typeof id === 'string' ? known.get(id) : undefined) };
});

const { drawTeamSymbol, setTeamEmblems, teamIdentityOf, teamSymbolSvg, teamTag } = await import('../src/game/teamSymbols.ts');

/** A canvas context that records the calls the symbol makes. */
function fakeCanvas() {
  const calls: string[] = [];
  const g = new Proxy({ fillStyle: '#00a569', strokeStyle: '#000', lineWidth: 1 } as Record<string, unknown>, {
    get: (o, k) => (k in o ? o[k as string] : (...a: unknown[]) => calls.push(`${String(k)}(${a.length})`)),
    set: (o, k, v) => ((o[k as string] = v), true),
  });
  return { g: g as unknown as CanvasRenderingContext2D, calls };
}

describe('an older client given an identity it does not know', () => {
  afterEach(() => setTeamEmblems(null));

  it('shows the plain symbol and the name: no emblem, no tag', () => {
    setTeamEmblems(['tide', 'grove', 'coral', '']);
    expect(teamIdentityOf(0)?.id).toBe('tide');
    expect(teamSymbolSvg(0)).toContain('data-sym="tide"');
    expect(teamIdentityOf(1)).toBeUndefined();
    expect(teamSymbolSvg(1)).toContain('data-sym="●"');
    expect(teamSymbolSvg(1)).not.toContain('emblem');
    expect(teamTag(1)).toBeNull();
    expect(teamSymbolSvg(2)).toContain('data-sym="■"');
    expect(teamTag(2)).toBeNull();
  });

  it('draws it on the minimap as the plain shape', () => {
    setTeamEmblems(['grove']);
    const { g, calls } = fakeCanvas();
    expect(() => drawTeamSymbol(g, 0, 10, 10, 5)).not.toThrow();
    expect(calls).toContain('beginPath(0)');
    expect(calls.filter((c) => c.startsWith('lineTo')).length).toBe(2);
    expect(calls).toContain('fill(0)');
  });
});
