/**
 * Match setup's Random (owner, 2026-12-14; QUEUE "Custom match teams" (2)): a team takes one of the owner's 20 team
 * identities (shared content/teamIdentities.ts: name, tag, colour, emblem), as random bots take random names. Random
 * never gives two teams close colours: not two of an owner's close group, and every pair apart by CIEDE2000 as the
 * colour wheel's warning measures it (teamColourPick.ts: normal vision, and the Colour vision setting's view).
 */
import { TEAM_IDENTITIES, inCloseGroup, type TeamIdentity } from '@tiletrigger/shared';
import { colourClash, CLOSE_NORMAL, CLOSE_SIMULATED, visionViews, type Vision } from './teamColourPick.ts';
import { deltaE2000, hexRgb, simulate } from '../game/colourSim.ts';

/** The teams as they stand: each one's colour and its identity's id ('' or absent: none). */
export interface TeamsNow {
  colors: readonly string[];
  emblems?: readonly (string | undefined)[];
}

/** How far `color` keeps from every other team's colour beyond the warning's bar (the least, over teams and views). */
function margin(color: string, now: TeamsNow, i: number, vision: Vision): number {
  let least = Infinity;
  for (const view of visionViews(vision)) {
    const a = view ? simulate(hexRgb(color), view) : hexRgb(color);
    now.colors.forEach((c, j) => {
      if (j === i) return;
      const b = view ? simulate(hexRgb(c), view) : hexRgb(c);
      least = Math.min(least, deltaE2000(a, b) - (view ? CLOSE_SIMULATED : CLOSE_NORMAL));
    });
  }
  return least;
}

/**
 * The identities team `i` may take now: not one another team has, not its own (Random changes it), none in a close
 * group with another team's identity, and a colour every other team's reads apart from.
 */
export function randomChoices(now: TeamsNow, i: number, vision: Vision = 'default'): TeamIdentity[] {
  const others = (now.emblems ?? []).filter((id, j): id is string => j !== i && !!id);
  return TEAM_IDENTITIES.filter((t) => {
    if (t.id === now.emblems?.[i] || others.includes(t.id) || others.some((o) => inCloseGroup(o, t.id))) return false;
    const colors = [...now.colors];
    colors[i] = t.color;
    return colourClash(colors, i, vision) === null;
  });
}

/**
 * A random identity for team `i`. When every one is too close to some team's colour (eight teams already in strong
 * colours of their own), the one furthest from them all among those no other team has.
 */
export function randomTeam(now: TeamsNow, i: number, vision: Vision = 'default', rng: () => number = Math.random): TeamIdentity {
  const ok = randomChoices(now, i, vision);
  if (ok.length) return ok[Math.floor(rng() * ok.length) % ok.length]!;
  const free = TEAM_IDENTITIES.filter((t) => t.id !== now.emblems?.[i] && !(now.emblems ?? []).some((id, j) => j !== i && id === t.id));
  return free.reduce((best, t) => (margin(t.color, now, i, vision) > margin(best.color, now, i, vision) ? t : best), free[0]!);
}

/**
 * Every team at once (Random teams): each in turn, keeping apart from those before it. A turn can run out of
 * identities far enough from all the rest (seven or eight teams), so the draw starts again, up to RANDOM_TEAMS_TRIES
 * times. A draw is kept at once only when every card also keeps a clean identity of its own for its Random afterwards
 * (RECUR-TEAMS, 2026-12-21: otherwise that card's Random falls back to the furthest one, which can still be close).
 * Failing that, the first draw with every colour apart; failing that, the draw whose closest pair is furthest apart.
 */
export function randomTeams(count: number, vision: Vision = 'default', rng: () => number = Math.random): TeamIdentity[] {
  let best: TeamIdentity[] = [];
  let bestGap = -Infinity;
  let firstClean: TeamIdentity[] | null = null;
  for (let k = 0; k < RANDOM_TEAMS_TRIES; k++) {
    const out: TeamIdentity[] = [];
    let clean = true;
    for (let i = 0; i < count; i++) {
      const now = { colors: out.map((t) => t.color), emblems: out.map((t) => t.id) };
      if (!randomChoices(now, i, vision).length) clean = false;
      out.push(randomTeam(now, i, vision, rng));
    }
    if (clean) {
      const now = { colors: out.map((t) => t.color), emblems: out.map((t) => t.id) };
      if (out.every((_, i) => randomChoices(now, i, vision).length > 0)) return out;
      firstClean ??= out;
      continue;
    }
    if (firstClean) continue;
    const gap = Math.min(...out.map((t, i) => margin(t.color, { colors: out.map((x) => x.color) }, i, vision)));
    if (gap > bestGap) [best, bestGap] = [out, gap];
  }
  return firstClean ?? best;
}

/** Draws Random teams makes before settling for the best it has (each draw takes at most one rng() per team). */
export const RANDOM_TEAMS_TRIES = 24;
