import { afterEach, describe, expect, it } from 'vitest';
import { TEAM_CLOSE_GROUPS, TEAM_IDENTITIES, cleanTeamEmblems, inCloseGroup, teamIdentityByName } from '@tiletrigger/shared';
import { TEAM_EMBLEM_ART, teamEmblemBody } from '../src/game/teamEmblems.ts';
import { setTeamEmblems, teamSymbolSvg, teamTag } from '../src/game/teamSymbols.ts';
import { randomChoices, randomTeam, randomTeams } from '../src/frontend/randomTeam.ts';
import { colourClash, colourClashes, type Vision } from '../src/frontend/teamColourPick.ts';

/** A seeded generator (mulberry32), so a failing roll can be replayed. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** The owner's table (docs/reference/team-names-owner-2026-12-14.md). */
const OWNER = 'Tide TID 00B7FF,Ember EMB FF5A36,Havoc HVK A800FF,Frost FRO 7FD6FF,Onyx ONX 8A8A8A,Viper VIP 7CFF56,Rift RFT C084FF,Apex APX FFD166,Echo ECO 00E5FF,Volt VLT FFE600,Vortex VTX FF4D9E,Phantom PHT B3B3FF,Flint FLN D97945,Talon TLN E53935,Surge SRG 00FFD1,Wraith WRH FFFFFF,Cinder CND FF8C42,Stratus STR 4DA3FF,Reign RGN D4AF37,Rook ROK 5E7FFF';

/** RECUR-TEAMS-a option B (owner, 2026-12-21; docs/design/team-colours/2026-12-21-recur-teams-a.md): two more, appended. */
const ADDED = 'Grove GRV 00A569,Coral CRL FFA5B4';

/** FNV-1a of a string: the 20 emblems' drawings stay exactly as they were. */
const fnv = (s: string) => {
  let h = 0x811c9dc5;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16);
};

describe("team identities: the owner's 20 teams (2026-12-14), and Grove and Coral (2026-12-21)", () => {
  it('are the reference table, then the two added: name, tag, colour, in order', () => {
    expect(TEAM_IDENTITIES).toHaveLength(22);
    expect(TEAM_IDENTITIES.map((t) => `${t.name} ${t.tag} ${t.color.slice(1).toUpperCase()}`).join(',')).toBe(`${OWNER},${ADDED}`);
    expect(TEAM_IDENTITIES.slice(20).map((t) => [t.id, t.name, t.tag, t.color])).toEqual([['grove', 'Grove', 'GRV', '#00a569'], ['coral', 'Coral', 'CRL', '#ffa5b4']]);
    expect(new Set(TEAM_IDENTITIES.map((t) => t.tag)).size).toBe(22);
    expect(new Set(TEAM_IDENTITIES.map((t) => t.id)).size).toBe(22);
    for (const t of TEAM_IDENTITIES) expect(t.tag).toMatch(/^[A-Z]{3}$/);
  });

  it("the owner's 20 are unchanged: ids, names, tags, colours and emblems (append only)", () => {
    const twenty = TEAM_IDENTITIES.slice(0, 20);
    expect(twenty.map((t) => `${t.id}:${t.name}:${t.tag}:${t.color}`).join(' ')).toBe(
      OWNER.split(',').map((r) => { const [n, tag, c] = r.split(' '); return `${n!.toLowerCase()}:${n}:${tag}:#${c!.toLowerCase()}`; }).join(' '),
    );
    expect(fnv(twenty.map((t) => `${t.id} ${JSON.stringify(TEAM_EMBLEM_ART[t.id])}`).join('\n'))).toBe('86ce052c');
  });

  it('a name typed in full finds its identity, any case', () => {
    expect(teamIdentityByName('  vIpEr ')?.id).toBe('viper');
    expect(teamIdentityByName('Vipers')).toBeUndefined();
  });

  it('a match keeps only known ids', () => {
    expect(cleanTeamEmblems(['tide', 'nope', 'rook', 'volt'], 3)).toEqual(['tide', '', 'rook']);
    expect(cleanTeamEmblems(['grove', 'coral'], 2)).toEqual(['grove', 'coral']);
    expect(cleanTeamEmblems(['', 'x'], 2)).toBeUndefined();
    expect(cleanTeamEmblems('tide', 2)).toBeUndefined();
  });
});

describe('the in-house emblems', () => {
  it('every identity has one: path data only, inside its 100 × 100 box', () => {
    for (const t of TEAM_IDENTITIES) {
      const a = TEAM_EMBLEM_ART[t.id];
      expect(a, t.id).toBeTruthy();
      for (const d of [a!.fill, a!.stroke].filter((x): x is string => !!x)) {
        expect(d, t.id).toMatch(/^[MLCAZ0-9 .\-]+$/);
        const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
        for (const n of nums) expect(n, t.id).toBeGreaterThanOrEqual(-1), expect(n, t.id).toBeLessThanOrEqual(101);
      }
      expect(teamEmblemBody(t.id, '#123456')).toContain('#123456');
    }
    expect(Object.keys(TEAM_EMBLEM_ART).sort()).toEqual(TEAM_IDENTITIES.map((t) => t.id).sort());
  });

  afterEach(() => setTeamEmblems(null));

  it("a team playing as an identity wears its emblem as its symbol and has its tag; a plain team keeps its shape", () => {
    setTeamEmblems(['rook', '', 'nonsense']);
    expect(teamSymbolSvg(0)).toContain('data-sym="rook"');
    expect(teamSymbolSvg(0)).toContain('Rook emblem');
    expect(teamTag(0)).toBe('ROK');
    expect(teamSymbolSvg(1)).toContain('data-sym="●"');
    expect(teamTag(1)).toBeNull();
    expect(teamTag(2)).toBeNull();
    expect(teamSymbolSvg(-1)).toBe('');
    setTeamEmblems(null);
    expect(teamSymbolSvg(0)).toContain('data-sym="▲"');
  });

  it('Grove and Coral wear their own emblems and tags', () => {
    setTeamEmblems(['grove', 'coral']);
    expect(teamSymbolSvg(0)).toContain('Grove emblem');
    expect(teamTag(0)).toBe('GRV');
    expect(teamSymbolSvg(1)).toContain('Coral emblem');
    expect(teamTag(1)).toBe('CRL');
  });
});

describe('Random: a team takes one of the 22, never close in colour to another team', () => {
  const visions: Vision[] = ['default', 'redgreen', 'tritan'];

  it('a whole match of random teams: no two of a close group, every colour apart (2 to 8 teams, normal vision)', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const n = 2 + (seed % 7);
      const ts = randomTeams(n, 'default', seeded(seed));
      expect(new Set(ts.map((t) => t.id)).size).toBe(n);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) expect(inCloseGroup(ts[i]!.id, ts[j]!.id), `${ts[i]!.id} ${ts[j]!.id}`).toBe(false);
        expect(colourClash(ts.map((t) => t.color), i, 'default'), `seed ${seed}`).toBeNull();
      }
    }
  });

  it('with a Colour vision setting, as that setting sees the colours too (up to 7 teams)', () => {
    for (const v of visions.slice(1))
      for (let seed = 1; seed <= 60; seed++) {
        const ts = randomTeams(2 + (seed % 6), v, seeded(seed));
        ts.forEach((_, i) => expect(colourClash(ts.map((t) => t.color), i, v), `${v} seed ${seed}`).toBeNull());
      }
  });

  it("one team's roll: a new identity, not another team's, none of their close groups, apart from their colours", () => {
    const now = { colors: ['#00b7ff', '#ff5a36', '#4cc25a'], emblems: ['tide', 'ember', ''] };
    for (let seed = 1; seed <= 100; seed++) {
      const t = randomTeam(now, 2, 'default', seeded(seed));
      expect(['tide', 'ember']).not.toContain(t.id);
      expect(inCloseGroup(t.id, 'tide') || inCloseGroup(t.id, 'ember')).toBe(false);
      expect(colourClash([...now.colors.slice(0, 2), t.color], 2)).toBeNull();
    }
    expect(randomTeam(now, 0, 'default', seeded(3)).id).not.toBe('tide');
    // Frost is not in Tide's group, but too close to its colour by CIEDE2000: Random parts them too.
    expect(randomChoices(now, 2).map((t) => t.id)).not.toContain('frost');
  });

  it("after Random teams (six or fewer), each card's own Random still keeps apart from the rest (RECUR-TEAMS)", () => {
    // The e2e teams flow's step: Random teams for six, then one card's Random. CI 2026-12-14..20 failed it as
    // Onyx → Vortex (Rift's colour, ΔE 22.8) and Onyx → Tide (Surge's close group): when the draw leaves a card no
    // clean identity, its Random falls back to the furthest one, which can still be close. Unit: about 1 in 200 draws.
    const bad: string[] = [];
    for (let seed = 1; seed <= 1200; seed++) {
      const n = 2 + (seed % 5);
      const rng = seeded(seed);
      const ts = randomTeams(n, 'default', rng);
      for (let i = 0; i < n; i++) {
        const now = { colors: ts.map((t) => t.color), emblems: ts.map((t) => t.id) };
        const t = randomTeam(now, i, 'default', rng);
        const colors = now.colors.map((c, j) => (j === i ? t.color : c));
        const close = ts.some((o, j) => j !== i && inCloseGroup(o.id, t.id));
        if (close || colourClash(colors, i, 'default') !== null) bad.push(`seed ${seed}: ${ts.map((x) => x.id).join(',')}, card ${i} → ${t.id}`);
      }
    }
    expect(bad, bad.slice(0, 3).join('; ')).toEqual([]);
  });

  /** What the setup screen's warning shows for these teams (setupControls: colourClashes with the Colour vision setting). */
  const warned = (ids: readonly string[], colors: readonly string[], v: Vision) =>
    colourClashes(colors, v).length > 0 || ids.some((a, i) => ids.some((b, j) => j > i && inCloseGroup(a, b)));

  it("after Random teams, every card keeps a clean identity of its own for its Random, in each Colour vision setting (RECUR-TEAMS)", () => {
    // Seven teams or fewer in every setting since Grove and Coral (RECUR-TEAMS-a option B). With the 20 alone it was
    // six for tritan and five for red-green: at six they left some card nothing apart under the red-green views.
    const most: Record<Vision, number> = { default: 7, tritan: 7, redgreen: 7 };
    const bad: string[] = [];
    for (const v of ['default', 'tritan', 'redgreen'] as Vision[])
      for (let n = 2; n <= most[v]; n++)
        for (let seed = 1; seed <= (v === 'default' ? 200 : 60); seed++) {
          const rng = seeded(seed * 97 + n);
          const ts = randomTeams(n, v, rng);
          const now = { colors: ts.map((t) => t.color), emblems: ts.map((t) => t.id) };
          if (warned(now.emblems, now.colors, v)) bad.push(`${v} n ${n} seed ${seed}: the draw itself`);
          for (let i = 0; i < n; i++) {
            if (!randomChoices(now, i, v).length) bad.push(`${v} n ${n} seed ${seed}: card ${i} (${ts[i]!.id}) has no clean choice`);
            const t = randomTeam(now, i, v, rng);
            const ids = now.emblems.map((id, j) => (j === i ? t.id : id));
            if (warned(ids, now.colors.map((c, j) => (j === i ? t.color : c)), v)) bad.push(`${v} n ${n} seed ${seed}: card ${i} → ${t.id}`);
          }
        }
    expect(bad, bad.slice(0, 3).join('; ')).toEqual([]);
  }, 60_000);

  it("the study's measure (RECUR-TEAMS-a, option B): at six and seven teams, 400 draws a size, every setting: no close draw, every card a clean Random", () => {
    // tools/proto/teamColours.measure.ts on proto/team-colours: close draws 0, stuck cards 0, close rerolls 0 for B at
    // 6 and 7 teams in default, red-green and tritan (and default at 8). Same seeds: mulberry32(seed × 97 + teams).
    const tally: Record<string, [number, number, number]> = {};
    for (const v of ['default', 'redgreen', 'tritan'] as Vision[])
      for (const n of v === 'default' ? [6, 7, 8] : [6, 7]) {
        let closeDraws = 0, stuck = 0, closeRerolls = 0;
        for (let seed = 1; seed <= 400; seed++) {
          const rng = seeded(seed * 97 + n);
          const ts = randomTeams(n, v, rng);
          const now = { colors: ts.map((t) => t.color), emblems: ts.map((t) => t.id) };
          if (warned(now.emblems, now.colors, v)) closeDraws++;
          for (let i = 0; i < n; i++) {
            if (!randomChoices(now, i, v).length) stuck++;
            const t = randomTeam(now, i, v, rng);
            if (warned(now.emblems.map((id, j) => (j === i ? t.id : id)), now.colors.map((c, j) => (j === i ? t.color : c)), v)) closeRerolls++;
          }
        }
        tally[`${v} ${n}`] = [closeDraws, stuck, closeRerolls];
      }
    for (const [k, [d, s, r]] of Object.entries(tally)) expect({ k, closeDraws: d, stuckCards: s, closeRerolls: r }).toEqual({ k, closeDraws: 0, stuckCards: 0, closeRerolls: 0 });
  }, 120_000);

  it('seven and eight teams still draw, within a bounded number of tries, in every setting (the fallback kept)', () => {
    for (const v of ['default', 'tritan', 'redgreen'] as Vision[])
      for (const n of [7, 8])
        for (let seed = 1; seed <= 6; seed++) {
          let calls = 0;
          const base = seeded(seed + n * 1000);
          const ts = randomTeams(n, v, () => (calls++, base()));
          expect(ts.length, `${v} ${n} ${seed}`).toBe(n);
          expect(new Set(ts.map((t) => t.id)).size).toBe(n);
          // At most 24 draws, each taking at most one random number a team.
          expect(calls).toBeLessThanOrEqual(24 * n);
        }
  });

  it("a card's Random changes that card only: the others' names, colours and identities stay as they were", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const n = 2 + (seed % 7);
      const rng = seeded(seed);
      const ts = randomTeams(n, 'default', rng);
      const now = Object.freeze({ colors: Object.freeze(ts.map((t) => t.color)), emblems: Object.freeze(ts.map((t) => t.id)) });
      const i = seed % n;
      const t = randomTeam(now, i, 'default', rng);
      expect(now.emblems).toEqual(ts.map((x) => x.id));
      expect(t.id).not.toBe(ts[i]!.id);
      expect(now.emblems.filter((_, j) => j !== i)).not.toContain(t.id);
      // As setupControls' rollTeam applies it: only index i moves.
      const next = now.emblems.map((id, j) => (j === i ? t.id : id));
      next.forEach((id, j) => j !== i && expect(id).toBe(ts[j]!.id));
    }
  });

  it('the close groups are the reference\'s', () => {
    expect(TEAM_CLOSE_GROUPS.map((g) => g.join(' '))).toEqual(['tide echo surge stratus', 'ember cinder flint talon', 'rift phantom havoc', 'apex volt reign']);
  });

  it('when nothing is far enough, the furthest free one (never a taken one)', () => {
    const colors = TEAM_IDENTITIES.slice(0, 8).map((t) => t.color);
    const emblems = TEAM_IDENTITIES.slice(0, 8).map((t) => t.id);
    const t = randomTeam({ colors, emblems }, 7, 'redgreen', seeded(1));
    expect(emblems.slice(0, 7)).not.toContain(t.id);
    expect(t.id).not.toBe(emblems[7]);
  });
});
