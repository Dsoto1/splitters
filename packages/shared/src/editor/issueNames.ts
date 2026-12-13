/**
 * A validation message in the outliner's words (the house walkthrough, 2026-12-12: "spawn spawn_0xjpfsq335 is inside
 * something solid" while the outliner calls it "Spawn 1"). The checks name things by id (stable, and what tests and
 * the hosts' logs match); MapMaker shows the message with each id it knows replaced by the thing's outliner name.
 */

/** A word that says what kind of thing the id after it is: dropped when the name already says so ("spawn Spawn 1"). */
const KIND_WORD = /^[a-z]+$/;

/**
 * `message` with every id in `names` replaced by its name. An id in quotes stays (a duplicate id is about the id
 * itself); a kind word before it goes when the name starts with that word; the sentence keeps its capital.
 */
export function namedIssue(message: string, names: ReadonlyMap<string, string>): string {
  if (!names.size) return message;
  let out = '';
  let last = 0;
  const re = /[A-Za-z0-9_-]+/g;
  for (let m = re.exec(message); m; m = re.exec(message)) {
    const name = names.get(m[0]);
    if (name === undefined) continue;
    if (message[m.index - 1] === '"') continue;
    let before = message.slice(last, m.index);
    // "spawn " before "Spawn 1": said once.
    const kind = /([A-Za-z]+) $/.exec(before);
    if (kind && KIND_WORD.test(kind[1]!.toLowerCase()) && name.toLowerCase().startsWith(kind[1]!.toLowerCase())) before = before.slice(0, -kind[0].length);
    out += before + name;
    last = m.index + m[0].length;
  }
  out += message.slice(last);
  return out;
}
