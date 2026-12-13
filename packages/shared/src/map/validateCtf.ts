import { CTF_SPAWN_CLEAR } from '../sim/constants.ts';
import { mapTeams } from '../sim/npc.ts';
import type { MapDocument } from './schema.ts';
import type { ValidationIssue } from './validate.ts';

/**
 * MapMaker's check of a CTF map's spawns (spawns off the flag, sim/modes/ctf.ts ctfSpawnSpots): Capture the Flag
 * doesn't spawn a team within CTF_SPAWN_CLEAR of its own flag (a team with no other spawns uses the farther half), so
 * the map maker hears which spawns those are, one warning per team. A MapMaker check (editor/mapChecks.ts) rather than
 * one of validateMap's: the rule handles such spawns in play, so a map that has them still loads clean.
 */
export function ctfSpawnIssues(map: MapDocument): ValidationIssue[] {
  if (!map.metadata.supportedModes.includes('core.ctf')) return [];
  const issues: ValidationIssue[] = [];
  const flags = map.entities.filter((e) => e.kind === 'flag');
  for (const t of mapTeams(map, 2)) {
    const base = flags.find((f) => f.team === t.id);
    if (!base) continue;
    const own = map.entities.filter((e): e is Extract<typeof e, { kind: 'spawn' }> => e.kind === 'spawn' && e.faction === t.id);
    const dist = (sp: (typeof own)[number]) => Math.hypot(sp.position[0] - base.position[0], sp.position[2] - base.position[2]);
    const near = own.filter((sp) => dist(sp) < CTF_SPAWN_CLEAR);
    if (!near.length) continue;
    const which = near.map((sp) => `${sp.id} (${Math.round(dist(sp))} m)`).join(', ');
    const then = near.length === own.length ? 'all of its spawns are, so it uses the farther half of them' : 'those are left out';
    issues.push({ severity: 'warning', code: 'ctf.spawn_near_flag', message: `team ${t.name}: ${near.length} spawn${near.length > 1 ? 's' : ''} within ${CTF_SPAWN_CLEAR} m of its own flag, where Capture the Flag doesn't spawn it (${then}): ${which}`, targetId: near[0]!.id });
  }
  return issues;
}
