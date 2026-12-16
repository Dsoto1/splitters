import type { ValidationIssue } from '@tiletrigger/shared';

/** A list's name in the save format, as a map maker says it. */
const PLURAL: Record<string, string> = { rules: 'rules', variables: 'variables', timers: 'timers', objectives: 'objectives', factions: 'factions', if: 'conditions', do: 'actions', entities: 'objects' };

/**
 * Why a map's file would not open, in a map maker's words (audit E01): "more than 256 rules", "rule 2: more than 32
 * actions", "rule 1 name longer than 80 characters". A problem that is not the format's says its own message.
 */
export function sayFormatIssue(issue: ValidationIssue | undefined): string {
  if (!issue) return 'it is not a map file';
  if (issue.code !== 'schema') return issue.message;
  const m = /^(.*?): (.*)$/.exec(issue.message);
  if (!m) return issue.message;
  const path = m[1]!.split('.');
  const what = m[2]!;
  const words: string[] = [];
  for (let k = 0; k < path.length; k++) {
    const seg = path[k]!;
    const next = path[k + 1];
    if (PLURAL[seg] && next !== undefined && /^\d+$/.test(next)) {
      words.push(`${PLURAL[seg]!.replace(/s$/, '')} ${Number(next) + 1}`);
      k++;
    } else if (seg !== 'logic') words.push(PLURAL[seg] ?? seg);
  }
  const last = path.at(-1)!;
  const items = /<=(\d+) items/.exec(what);
  const chars = /<=(\d+) characters/.exec(what);
  if (items) {
    const owner = words.slice(0, -1).join(' ');
    return `${owner ? `${owner}: ` : ''}more than ${items[1]} ${PLURAL[last] ?? last}`;
  }
  if (chars) return `${words.join(' ')} longer than ${chars[1]} characters`;
  return `${words.join(' ') || 'the map'}: ${what}`;
}
