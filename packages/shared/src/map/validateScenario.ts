import { ACTION_INFO, CONDITION_INFO, EVENT_INFO, entityFitsTarget, type ActionType, type ConditionType, type LogicAction, type LogicRule, type TargetKind } from './logic.ts';
import { isBreakableProp } from './geometry.ts';
import { isMapId } from '../sim/playlist.ts';
import { PLAYERS_FACTION, type MapDocument } from './schema.ts';
import { MAX_TEAMS, mapFactions, mapTeams, rosterSize } from '../sim/npc.ts';
import type { ValidationIssue } from './validate.ts';
import { breakthroughIssues } from './validateBreakthrough.ts';
import { CTF_SPAWN_CLEAR } from '../sim/constants.ts';

const KIND_LABEL: Record<TargetKind, string> = {
  door: 'door',
  button: 'button',
  destructible: 'destructible, block, practice target or breakable prop',
  zone: 'zone',
  trap: 'trap',
  pickup: 'pickup',
  encounter: 'encounter',
  toggleable: 'button, zone, trap, pickup, block, mover, light or portal',
  light: 'light',
  block: 'block',
  mover: 'mover',
  variable: 'variable',
  timer: 'timer',
  objective: 'objective',
  target: 'practice target',
};

/**
 * Creator-facing checks of the scenario: broken references, rules that can
 * never fire and objects that do nothing. Reference problems are warnings
 * rather than errors so deleting an object never blocks TEST; the runtime
 * simply skips missing targets.
 */
export function validateScenario(map: MapDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { logic } = map;
  const entities = new Map(map.entities.map((e) => [e.id, e]));

  const ids = new Set(map.entities.map((e) => e.id));
  for (const item of [...logic.variables, ...logic.timers, ...logic.objectives, ...logic.rules]) {
    if (ids.has(item.id)) issues.push({ severity: 'error', code: 'id.duplicate', message: `duplicate ID "${item.id}" in logic`, targetId: item.id });
    ids.add(item.id);
  }

  const lists: Record<'variable' | 'timer' | 'objective', Set<string>> = {
    variable: new Set(logic.variables.map((v) => v.id)),
    timer: new Set(logic.timers.map((t) => t.id)),
    objective: new Set(logic.objectives.map((o) => o.id)),
  };
  const matches = (id: string, kind: TargetKind): boolean => {
    if (kind === 'variable' || kind === 'timer' || kind === 'objective') return lists[kind].has(id);
    const e = entities.get(id);
    if (!e) return false;
    return entityFitsTarget(e.kind, kind, isBreakableProp(e, !!map.metadata.destruction));
  };
  const checkTarget = (ruleId: string, ruleName: string, where: string, target: string | null, kind: TargetKind | null): void => {
    if (!kind) return;
    if (target === null) {
      issues.push({ severity: 'warning', code: 'logic.target_missing', message: `rule "${ruleName}": ${where} needs a ${KIND_LABEL[kind]}`, targetId: ruleId });
    } else if (!matches(target, kind)) {
      issues.push({ severity: 'warning', code: 'logic.target_broken', message: `rule "${ruleName}": ${where} refers to a missing ${KIND_LABEL[kind]} (${target})`, targetId: ruleId });
    }
  };

  const used = { buttons: new Set<string>(), zones: new Set<string>(), unlocked: new Set<string>(), fired: new Set<string>(), completed: new Set<string>(), dropped: new Set<string>(), shown: new Set<string>(), sent: new Set<string>() };
  for (const rule of logic.rules) {
    const name = rule.name || rule.id;
    const when = EVENT_INFO[rule.when.event];
    checkTarget(rule.id, name, `WHEN "${when.label}"`, rule.when.target, when.target);
    if (rule.when.event === 'button_pressed' && rule.when.target) used.buttons.add(rule.when.target);
    if ((rule.when.event === 'zone_enter' || rule.when.event === 'zone_exit') && rule.when.target) used.zones.add(rule.when.target);

    for (const c of rule.if) {
      const info = CONDITION_INFO[c.type];
      checkTarget(rule.id, name, `IF "${info.label}"`, c.target, info.target);
      if (info.states && !info.states.includes(c.state)) {
        issues.push({ severity: 'warning', code: 'logic.state', message: `rule "${name}": IF "${info.label}" needs one of ${info.states.join(', ')}`, targetId: rule.id });
      }
      if (c.type === 'zone_count' && c.target) used.zones.add(c.target);
    }

    if (rule.do.length === 0) issues.push({ severity: 'warning', code: 'logic.no_actions', message: `rule "${name}" does nothing yet (add a DO action)`, targetId: rule.id });
    for (const a of rule.do) {
      const info = ACTION_INFO[a.type];
      checkTarget(rule.id, name, `DO "${info.label}"`, a.target, info.target);
      if (info.states && a.state && !info.states.includes(a.state)) {
        issues.push({ severity: 'warning', code: 'logic.state', message: `rule "${name}": DO "${info.label}" needs one of ${info.states.join(', ')}`, targetId: rule.id });
      }
      if (a.type === 'next_map' && !isMapId(a.text.trim())) issues.push({ severity: 'warning', code: 'logic.next_map', message: `rule "${name}": "Next map" needs a map ID from our suite (like creature_lab)`, targetId: rule.id });
      if (a.type === 'message' && !a.text.trim()) issues.push({ severity: 'warning', code: 'logic.empty_message', message: `rule "${name}": message is empty`, targetId: rule.id });
      if ((a.type === 'door_unlock' || a.type === 'door_open' || a.type === 'door_toggle') && a.target) used.unlocked.add(a.target);
      if ((a.type === 'trap_fire' || a.type === 'enable') && a.target) used.fired.add(a.target);
      if (a.type === 'objective' && a.state === 'complete' && a.target) used.completed.add(a.target);
      if ((a.type === 'destroy' || a.type === 'block_drop' || a.type === 'disable') && a.target) used.dropped.add(a.target);
      if ((a.type === 'block_restore' || a.type === 'enable') && a.target) used.shown.add(a.target);
      if ((a.type === 'mover_go' || a.type === 'mover_to') && a.target) used.sent.add(a.target);
      if (a.type === 'light_color' && a.text.trim() && !/^#[0-9a-fA-F]{6}$/.test(a.text.trim())) {
        issues.push({ severity: 'warning', code: 'logic.color', message: `rule "${name}": "Set light colour" needs a colour like #ff2020 (or nothing for the light's own)`, targetId: rule.id });
      }
      const mover = a.target ? entities.get(a.target) : undefined;
      if (a.type === 'mover_to' && mover?.kind === 'mover' && (a.value < 1 || a.value > mover.points.length || !Number.isInteger(a.value))) {
        issues.push({ severity: 'warning', code: 'logic.mover_point', message: `rule "${name}": mover ${mover.id} has points 1 to ${mover.points.length}, not ${a.value}`, targetId: rule.id });
      }
    }
  }

  issues.push(...undoingRules(logic.rules));

  for (const o of logic.objectives) {
    if (o.marker && !entities.has(o.marker)) issues.push({ severity: 'warning', code: 'logic.marker', message: `objective "${o.text}" points at a missing object`, targetId: o.id });
    if (!used.completed.has(o.id)) issues.push({ severity: 'suggestion', code: 'logic.objective_never_completes', message: `objective "${o.text}" is never completed by a rule`, targetId: o.id });
  }

  const factionIds = new Set([PLAYERS_FACTION, ...mapFactions(map).map((f) => f.id)]);
  for (const f of map.factions) {
    for (const other of Object.keys(f.relations)) {
      if (!factionIds.has(other)) issues.push({ severity: 'warning', code: 'faction.unknown', message: `faction "${f.name}" has a relation with unknown faction "${other}"` });
    }
  }
  for (const e of map.entities) {
    if (e.kind !== 'encounter') continue;
    if (!factionIds.has(e.faction) || e.faction === PLAYERS_FACTION) issues.push({ severity: 'error', code: 'encounter.faction', message: `encounter ${e.id} uses unknown faction "${e.faction}"`, targetId: e.id });
    if (rosterSize(e.roster) === 0) issues.push({ severity: 'warning', code: 'encounter.empty', message: `encounter ${e.id} has nobody in its squad`, targetId: e.id });
    const route = e.route ? map.paths?.find((p) => p.id === e.route) : undefined;
    if (e.route && !route) issues.push({ severity: 'warning', code: 'encounter.route', message: `encounter ${e.id} patrols route "${e.route}", which the map doesn't have`, targetId: e.id });
    // A patrol walks its route, or else goes to its target and back.
    if ((e.order === 'defend' || (e.order === 'patrol' && !route)) && (!e.orderTarget || !entities.has(e.orderTarget))) {
      issues.push({ severity: 'warning', code: 'encounter.target', message: `encounter ${e.id} is ordered to ${e.order} but has no ${e.order === 'patrol' ? 'route or ' : ''}target object`, targetId: e.id });
    }
  }
  if (map.metadata.supportedModes[0] === 'core.coop' && !map.entities.some((e) => e.kind === 'encounter')) {
    issues.push({ severity: 'suggestion', code: 'coop.no_enemies', message: 'co-op map has no NPC encounters to fight' });
  }
  if (map.metadata.supportedModes[0] === 'core.tdm') {
    const teams = mapTeams(map);
    const spawns = map.entities.filter((e) => e.kind === 'spawn');
    const anyTeam = mapTeams(map, MAX_TEAMS);
    for (const sp of spawns) {
      if (sp.faction !== null && !anyTeam.some((t) => t.id === sp.faction)) {
        issues.push({ severity: 'warning', code: 'tdm.spawn_team', message: `spawn ${sp.id} belongs to "${sp.faction}", which is not a team`, targetId: sp.id });
      }
    }
    const counts = teams.map((t) => spawns.filter((sp) => sp.faction === t.id).length);
    if (counts.some((n) => n > 0) && counts.some((n) => n === 0)) {
      const missing = teams[counts.indexOf(0)]!;
      issues.push({ severity: 'warning', code: 'tdm.spawn_missing', message: `${missing.name} has no spawn points of its own; it will use the shared ones` });
    }
  }

  // Capture the Flag: one base for each of the two teams.
  const flags = map.entities.filter((e) => e.kind === 'flag');
  const ctfTeams = mapTeams(map, 2);
  // Fort Wars builds round the same two bases.
  if (map.metadata.supportedModes.includes('core.ctf') || map.metadata.supportedModes.includes('core.forts') || flags.length) {
    const listed = map.metadata.supportedModes.includes('core.ctf') || map.metadata.supportedModes.includes('core.forts');
    for (const t of ctfTeams) {
      const n = flags.filter((f) => f.team === t.id).length;
      if (n === 0) issues.push({ severity: listed ? 'error' : 'warning', code: 'ctf.flag_missing', message: `Capture the Flag needs a flag base for ${t.name}` });
      else if (n > 1) issues.push({ severity: 'warning', code: 'ctf.flag_extra', message: `${t.name} has ${n} flag bases; only the first is used` });
    }
    for (const f of flags) {
      if (!ctfTeams.some((t) => t.id === f.team)) issues.push({ severity: 'warning', code: 'ctf.flag_team', message: `flag base ${f.id} belongs to "${f.team}", which is not one of the two teams`, targetId: f.id });
    }
    // Spawns off the flag (sim/modes/ctf.ts CTF_SPAWN_CLEAR): Capture the Flag doesn't use a team's spawn points this
    // close to its own flag (a team with no others uses the farther half), so the map maker hears which those are.
    if (map.metadata.supportedModes.includes('core.ctf')) {
      for (const t of ctfTeams) {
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
    }
    if (flags.length >= 2) {
      const [a, b] = ctfTeams.map((t) => flags.find((f) => f.team === t.id));
      if (a && b && Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]) < 16) issues.push({ severity: 'suggestion', code: 'ctf.flags_close', message: 'the two flag bases are less than 16 m apart' });
    }
  }
  if (map.metadata.supportedModes.includes('core.koth') && !map.entities.some((e) => e.kind === 'hill')) {
    issues.push({ severity: 'error', code: 'koth.no_hill', message: 'King of the Hill needs at least one hill' });
  }
  // Breakthrough: sectors in a complete order, each with objectives and both sides' spawn groups.
  issues.push(...breakthroughIssues(map));

  // Team-only buttons, doors and zones name a team or faction.
  const sides = new Set([PLAYERS_FACTION, ...mapTeams(map, MAX_TEAMS).map((t) => t.id), ...mapFactions(map).map((f) => f.id)]);
  // Movers: blocks they carry exist, and each is carried by one mover only.
  const carriedBy = new Map<string, string>();
  for (const e of map.entities) {
    if ((e.kind === 'button' || e.kind === 'door' || e.kind === 'zone') && e.team && !sides.has(e.team)) {
      issues.push({ severity: 'warning', code: 'team.unknown', message: `${e.kind} ${e.id} is for team "${e.team}", which is not a team or faction of this map`, targetId: e.id });
    }
    if (e.kind !== 'mover') continue;
    for (const id of e.blocks) {
      const b = entities.get(id);
      if (b?.kind !== 'block') issues.push({ severity: 'warning', code: 'mover.block', message: `mover ${e.id} carries a missing block (${id})`, targetId: e.id });
      else if (carriedBy.has(id)) issues.push({ severity: 'error', code: 'mover.shared_block', message: `block ${id} is carried by two movers (${carriedBy.get(id)} and ${e.id})`, targetId: e.id });
      else carriedBy.set(id, e.id);
    }
    // Props riding along are drawn only: they must exist and not be solid (the blocks are what collides).
    for (const id of e.props ?? []) {
      const p = entities.get(id);
      if (p?.kind !== 'prop') issues.push({ severity: 'warning', code: 'mover.prop', message: `mover ${e.id} carries a missing prop (${id})`, targetId: e.id });
      else if (carriedBy.has(id)) issues.push({ severity: 'error', code: 'mover.shared_prop', message: `prop ${id} is carried by two movers (${carriedBy.get(id)} and ${e.id})`, targetId: e.id });
      else if (p.solid) issues.push({ severity: 'error', code: 'mover.solid_prop', message: `mover ${e.id} carries prop ${id}, which is solid: carried props never collide, so untick Solid (its blocks are what you stand on)`, targetId: e.id });
      else carriedBy.set(id, e.id);
    }
    if ((e.angles?.length ?? 0) > e.points.length) issues.push({ severity: 'warning', code: 'mover.angles', message: `mover ${e.id} has more angles than points; the extra ones are ignored`, targetId: e.id });
    if (e.mode === 'trigger' && !used.sent.has(e.id)) issues.push({ severity: 'warning', code: 'mover.never_moves', message: `mover ${e.id} only moves when logic sends it, but no rule does`, targetId: e.id });
  }

  // Portals: two to a pair, apart, and switched on by something if they start off.
  const pairs = new Map<string, Extract<MapDocument['entities'][number], { kind: 'portal' }>[]>();
  for (const e of map.entities) if (e.kind === 'portal') pairs.set(e.pair, [...(pairs.get(e.pair) ?? []), e]);
  for (const [pair, list] of pairs) {
    const first = list[0]!;
    if (list.length === 1) issues.push({ severity: 'warning', code: 'portal.unpaired', message: `portal ${first.id} has no other end (pair "${pair}"): place a second portal with the same pair`, targetId: first.id });
    else if (list.length > 2) issues.push({ severity: 'error', code: 'portal.pair_crowded', message: `pair "${pair}" has ${list.length} portals; a pair links exactly two`, targetId: list[2]!.id });
    else {
      const [a, b] = list as [typeof first, typeof first];
      if (Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1], a.position[2] - b.position[2]) < Math.max(a.size[0], b.size[0]) + 1) {
        issues.push({ severity: 'warning', code: 'portal.too_close', message: `portals ${a.id} and ${b.id} (pair "${pair}") are on top of each other`, targetId: b.id });
      }
    }
    for (const e of list) {
      if (!e.startEnabled && !used.shown.has(e.id)) issues.push({ severity: 'warning', code: 'portal.never_opens', message: `portal ${e.id} starts off and no rule ever enables it`, targetId: e.id });
    }
  }

  for (const e of map.entities) {
    if (e.kind === 'block' && (e.behaviour === 'crumble' || e.behaviour === 'trapdoor') && e.trigger === 'logic' && !used.dropped.has(e.id)) {
      issues.push({ severity: 'warning', code: 'block.never_drops', message: `block ${e.id} only gives way from logic, but no rule drops it`, targetId: e.id });
    } else if (e.kind === 'block' && e.startHidden && !used.shown.has(e.id)) {
      issues.push({ severity: 'warning', code: 'block.never_appears', message: `block ${e.id} starts hidden and no rule ever rebuilds or enables it`, targetId: e.id });
    } else if (e.kind === 'button' && !used.buttons.has(e.id)) {
      issues.push({ severity: 'warning', code: 'button.unused', message: `button ${e.id} does nothing (no rule uses it)`, targetId: e.id });
    } else if (e.kind === 'zone' && !used.zones.has(e.id) && e.gravity === undefined) {
      // (A low-gravity zone does its job without rules.)
      issues.push({ severity: 'suggestion', code: 'zone.unused', message: `zone ${e.id} isn't used by any rule`, targetId: e.id });
    } else if (e.kind === 'door' && e.locked && !e.startOpen && !used.unlocked.has(e.id)) {
      issues.push({ severity: 'warning', code: 'door.never_opens', message: `door ${e.id} is locked and no rule ever unlocks or opens it`, targetId: e.id });
    } else if (e.kind === 'trap' && e.trap !== 'mine' && e.activation === 'logic' && !used.fired.has(e.id)) {
      issues.push({ severity: 'warning', code: 'trap.never_fires', message: `trap ${e.id} only fires from logic, but no rule fires it`, targetId: e.id });
    }
  }
  return issues;
}

/** Actions that put a target straight back the way another left it. */
const UNDOES: Partial<Record<ActionType, ActionType>> = {
  door_open: 'door_close',
  door_close: 'door_open',
  door_lock: 'door_unlock',
  door_unlock: 'door_lock',
  enable: 'disable',
  disable: 'enable',
  light_on: 'light_off',
  light_off: 'light_on',
};

/** What an action changes that a condition can read (actions and conditions on the same thing share a key). */
const ACTION_STATE: Partial<Record<ActionType, string>> = {
  door_open: 'door',
  door_close: 'door',
  door_toggle: 'door',
  door_lock: 'door',
  door_unlock: 'door',
  enable: 'enabled',
  disable: 'enabled',
  light_on: 'light',
  light_off: 'light',
  light_toggle: 'light',
  set_var: 'variable',
  add_var: 'variable',
  objective: 'objective',
  block_drop: 'block',
  block_restore: 'block',
  mover_go: 'mover',
  mover_to: 'mover',
};
const CONDITION_STATE: Partial<Record<ConditionType, string>> = { door: 'door', enabled: 'enabled', light: 'light', variable: 'variable', objective: 'objective', block: 'block', mover_at: 'mover' };

/**
 * Rules on the same event that undo each other. They run one after another,
 * each checking its IF just before it runs, so a pair like "open the gate if
 * it's shut" and "shut the gate if it's open" on one button both fire on a
 * press: the second puts the gate straight back and nothing happens (Iron
 * Compound's main gate, 2026-11-06). Only what a rule does before any Wait
 * counts (opening now and closing after a Wait is a timed door). A warning:
 * one rule with Toggle door, or reacting to "Door opened" / "Door closed",
 * does what was meant.
 */
function undoingRules(rules: readonly LogicRule[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const byEvent = new Map<string, LogicRule[]>();
  for (const r of rules) {
    if (!r.enabled) continue;
    const k = `${r.when.event}|${r.when.target ?? ''}`;
    const list = byEvent.get(k);
    if (list) list.push(r);
    else byEvent.set(k, [r]);
  }
  for (const list of byEvent.values()) {
    if (list.length < 2) continue;
    // What each rule does straight away (before any Wait): to a target that can be put back, and what it changes
    // that a later rule's IF might read.
    const now = list.map((r) => {
      const out: LogicAction[] = [];
      for (const a of r.do) {
        if (a.type === 'wait') break;
        if (a.target && UNDOES[a.type]) out.push(a);
      }
      return out;
    });
    const writes = list.map((r) => {
      const out = new Set<string>();
      for (const a of r.do) {
        if (a.type === 'wait') break;
        const k = a.target ? ACTION_STATE[a.type] : undefined;
        if (k) out.add(`${k}:${a.target}`);
      }
      return out;
    });
    for (let j = 1; j < list.length; j++) {
      // The later rule fires after the earlier one whenever its IF holds then: always without one, and when its IF
      // reads what the earlier one just changed, because of it. (IFs on other things, like which floor a lift
      // stopped at, keep such rules apart.)
      const reads = list[j]!.if.map((c) => (c.target && CONDITION_STATE[c.type] ? `${CONDITION_STATE[c.type]}:${c.target}` : '')).filter(Boolean);
      for (let i = 0; i < j; i++) {
        if (reads.length && !reads.some((k) => writes[i]!.has(k))) continue;
        const b = now[j]!.find((x) => now[i]!.some((a) => a.target === x.target && UNDOES[a.type] === x.type));
        if (!b) continue;
        const a = now[i]!.find((x) => x.target === b.target && UNDOES[x.type] === b.type)!;
        const first = list[i]!.name || list[i]!.id;
        const second = list[j]!.name || list[j]!.id;
        issues.push({
          severity: 'warning',
          code: 'logic.undoes',
          message: `rules "${first}" and "${second}" run one after the other on the same event: "${ACTION_INFO[b.type].label}" (${b.target}) undoes "${ACTION_INFO[a.type].label}" straight away, so nothing changes. To switch something back and forth use one rule (Toggle door, Toggle light), or react to "Door opened" / "Door closed"`,
          targetId: list[j]!.id,
        });
        break;
      }
    }
  }
  return issues;
}
