import {
  BROWSER_MAX_PLAYERS,
  DEFAULT_RULES,
  MATCH_DEFAULT_SKILLS,
  MODE_LABELS,
  SCORE_LIMIT_MAX,
  hasMatchDefaults,
  isTeamMode,
  isTwoTeamMode,
  mapTeams,
  matchDefaultsSummary,
  playableModes,
  type EditCommand,
  type GameMode,
  type MapDocument,
  type MatchDefaults,
} from '@tiletrigger/shared';
import { choice, teamEditor, type TeamEditorState } from '../frontend/setupControls.ts';
import { button, row, small } from './editorDom.ts';

/** What the panel needs of MapMaker: the map, and a way to run one undoable command. */
export interface MatchDefaultsHost {
  doc(): MapDocument;
  run(label: string, cmd: EditCommand): void;
}

/** The defaults with nothing empty in them (no key for a field left to follow; null when nothing is set). */
export function tidyDefaults(d: MatchDefaults): MatchDefaults | null {
  const out: MatchDefaults = {};
  if (d.mode) out.mode = d.mode;
  if (d.skill) out.skill = d.skill;
  if (d.bots !== undefined) out.bots = d.bots;
  if (d.scoreLimit !== undefined) out.scoreLimit = d.scoreLimit;
  if (d.minutes !== undefined) out.minutes = d.minutes;
  // Lists: cut after the last team that sets something; none at all when no team does.
  for (const k of ['teamNames', 'teamColors', 'teamEmblems'] as const) {
    const list = (d[k] ?? []).map((v) => v.trim());
    while (list.length && !list[list.length - 1]) list.pop();
    if (list.length) out[k] = list;
  }
  return hasMatchDefaults(out) ? out : null;
}

/**
 * MapMaker's Map settings → Modes and players → **Match defaults** (map format v72; QUEUE "Custom match teams" part 3,
 * owner 2026-12-14): what Custom match starts from when this map is picked. The mode, the bots' skill, the bots in a
 * free-for-all, the score and time limits (blank: they follow the match's size, as without defaults), and in team modes
 * each team's name, colour (the team colour wheel, with its closeness warning and Nudge) and identity (Random: one of the
 * owner's 20 teams). How many teams and players on each is the map's Teams layout above (the same `teamSetup` Custom
 * match already used); its card steppers here change that layout. Every change is one undoable step; Clear removes the
 * defaults (the map then starts as before). Players can still change everything in Match setup.
 */
export function matchDefaultsPanel(host: MatchDefaultsHost): HTMLElement {
  const doc = host.doc();
  const d: MatchDefaults = doc.matchDefaults ?? {};
  const box = document.createElement('div');
  box.id = 'ed-md';
  box.className = 'ed-md';
  const head = document.createElement('h3');
  head.textContent = 'Match defaults';
  const sum = small(hasMatchDefaults(d) ? `Custom match starts from: ${matchDefaultsSummary(d)}.` : "None: Custom match starts from the map's own mode and bots, the score and time following the size.");
  sum.id = 'ed-md-sum';
  box.append(head, sum);

  const set = (label: string, patch: Partial<MatchDefaults>, also: EditCommand[] = []) => {
    const now = host.doc().matchDefaults ?? null;
    const after = tidyDefaults({ ...(now ?? {}), ...patch });
    if (JSON.stringify(after) === JSON.stringify(now) && !also.length) return;
    const cmd: EditCommand = { kind: 'setMatchDefaults', before: now, after };
    host.run(label, also.length ? { kind: 'batch', commands: [...also, cmd] } : cmd);
  };
  const stack = (label: string, control: HTMLElement) => {
    const r = row(label, control);
    r.classList.add('stack');
    return r;
  };

  // The mode: the map's pick (as before: its main mode, or the one the player had where the map plays it), or one it plays.
  const modes = playableModes(doc);
  const modeNow = d.mode && modes.includes(d.mode as GameMode) ? d.mode : '';
  const modeBox = choice<string>([['', "Player's or map's"], ...modes.map((m) => [m, MODE_LABELS[m]] as [string, string])], modeNow, (v) => set(v ? `Match defaults: ${MODE_LABELS[v as GameMode]}` : 'Match defaults: no mode', { mode: v || undefined }), 'ed-md-mode');
  modeBox.classList.add('wrap');
  const modeRow = stack('Mode', modeBox);
  modeRow.title = "Custom match opens on this mode when the map is picked. Player's or map's: the mode the player had, where the map plays it, else the map's own.";
  box.append(modeRow);
  const mode: GameMode = (modeNow as GameMode) || modes[0] || 'core.deathmatch';

  // The bots' skill.
  const skillBox = choice<string>([['', "Player's"], ...MATCH_DEFAULT_SKILLS.map((s) => [s, s[0]!.toUpperCase() + s.slice(1)] as [string, string])], d.skill ?? '', (v) => set('Match defaults: bot skill', { skill: (v || undefined) as MatchDefaults['skill'] }), 'ed-md-skill');
  box.append(stack('Bot skill', skillBox));

  // Numbers: blank follows (bots: the map's size; score and time: the match's size).
  const num = (id: string, label: string, value: number | undefined, placeholder: string, min: number, max: number, key: 'bots' | 'scoreLimit' | 'minutes', tip: string) => {
    const i = document.createElement('input');
    i.type = 'number';
    i.id = id;
    i.min = String(min);
    i.max = String(max);
    i.placeholder = placeholder;
    i.value = value === undefined ? '' : String(value);
    i.addEventListener('change', () => {
      const raw = i.value.trim();
      const v = Number(raw);
      if (raw !== '' && !Number.isFinite(v)) {
        i.value = value === undefined ? '' : String(value);
        return;
      }
      set(`Match defaults: ${label.toLowerCase()}`, { [key]: raw === '' ? undefined : Math.max(min, Math.min(max, key === 'minutes' ? v : Math.round(v))) });
    });
    const r = row(label, i);
    r.title = tip;
    return r;
  };
  if (!isTeamMode(mode)) box.append(num('ed-md-bots', 'Bots', d.bots, 'map size', 0, BROWSER_MAX_PLAYERS - 1, 'bots', 'Free-for-all: bots besides the player. Blank: from the map\'s recommended players.'));
  box.append(
    num('ed-md-score', 'Score limit', d.scoreLimit, `follows size (${DEFAULT_RULES[mode].scoreLimit})`, 0, SCORE_LIMIT_MAX, 'scoreLimit', `The score to win in ${MODE_LABELS[mode]}${d.mode ? '' : ' (with no mode set: whatever mode is played)'}. Blank: it follows the match's size.`),
    num('ed-md-minutes', 'Time limit (min)', d.minutes, 'follows size', 0, 120, 'minutes', 'Minutes a match lasts (0: no limit). Blank: it follows the match\'s size.'),
  );

  // Teams: the cards Match setup uses (name, the colour wheel, Random), their sizes the map's Teams layout.
  if (isTeamMode(mode)) {
    const sizes = (doc.teamSetup?.sizes ?? [4, 4]).slice(0, isTwoTeamMode(mode) ? 2 : undefined);
    const own = mapTeams(doc, sizes.length);
    const state: TeamEditorState = {
      sizes: [...sizes],
      names: sizes.map((_, i) => d.teamNames?.[i] || own[i]?.name || ''),
      colors: sizes.map((_, i) => d.teamColors?.[i] || own[i]?.color || '#888888'),
      emblems: sizes.map((_, i) => d.teamEmblems?.[i] ?? ''),
      you: null,
    };
    const editor = teamEditor({
      state,
      id: 'ed-md',
      mode,
      maxPlayers: BROWSER_MAX_PLAYERS,
      countLocked: isTwoTeamMode(mode) ? `${MODE_LABELS[mode]} is always two teams` : null,
      onChange: (next) => {
        const teams = mapTeams(host.doc(), next.sizes.length);
        // A name or colour the same as the map's own team's is left to follow it ('').
        const names = next.names.map((n, i) => (n.trim() && n.trim() !== teams[i]?.name ? n.trim() : ''));
        const colors = next.colors.map((c, i) => (c && c.toLowerCase() !== teams[i]?.color.toLowerCase() ? c.toLowerCase() : ''));
        const emblems = (next.emblems ?? []).map((e) => e ?? '');
        const before = host.doc().teamSetup;
        const layout: EditCommand[] = next.sizes.join(',') !== sizes.join(',') ? [{ kind: 'setTeamSetup', before, after: { sizes: next.sizes } }] : [];
        set(layout.length ? 'Match defaults: teams' : 'Match defaults: team names and colours', { teamNames: names, teamColors: colors, teamEmblems: emblems }, layout);
      },
    });
    box.append(editor, small("Each team's name, colour and identity (Random: one of the owner's 20 teams). Sizes are the map's Teams layout; bots fill every team."));
  }

  const clear = button('Clear match defaults', () => {
    const now = host.doc().matchDefaults ?? null;
    if (now) host.run('Clear match defaults', { kind: 'setMatchDefaults', before: now, after: null });
  });
  clear.id = 'ed-md-clear';
  clear.disabled = !doc.matchDefaults;
  box.append(row('', clear), small('Players can still change every one of these in Match setup.'));
  return box;
}
