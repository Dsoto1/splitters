// What the browser flows print about a join into a hosted match (run.mjs joinOutcome), whether it worked, failed or
// never ended. CI's logs are public: no line names the game (its join code, an invite link's party), and a request is
// named by its file alone.

/** `text` without a game's code or party: PeerJS's words, the menu's and an invite link all carry them. */
export const withoutCode = (text) =>
  String(text)
    .replace(/tiletrigger-\w+/gi, 'the game')
    .replace(/([?&#](?:join|party|code)=)[\w-]+/gi, '$1…')
    .replace(/\b(code) [A-Z0-9]{6}\b/gi, '$1 …');

/** One line of a page's own log: a warning or error of its console, cut to a readable length. */
export const pageLine = (seconds, text) => `${seconds.toFixed(0)} s ${withoutCode(text).slice(0, 160)}`;

/** Which file a request was for, without its address or query. */
export function requestedFile(url) {
  try {
    return new URL(url).pathname;
  } catch {
    return 'a request';
  }
}

/**
 * A join in one line: how it ended (`why`; none: it worked), after how long, then what both pages said and what
 * happened to both ends of the link (client linkLog.ts), the last few of each.
 */
export function joinLine({ why = '', after, page = [], host = [], link = '', hostLinks = '' }) {
  const parts = [
    `${why ? `${why}, ` : 'joined '}after ${Math.round(after)} s`,
    page.length ? `the page said: ${page.slice(-6).join(' / ')}` : '',
    host.length ? `the host said: ${host.slice(-6).join(' / ')}` : '',
    link ? `its link: ${link}` : '',
    hostLinks ? `the host's links: ${hostLinks}` : '',
  ];
  return withoutCode(parts.filter(Boolean).join('; '));
}
