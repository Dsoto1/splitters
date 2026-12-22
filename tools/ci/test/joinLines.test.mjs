// What the browser flows print about a hosted join (e2e/joinLines.mjs): CI's logs are public, so no line may name the game.
import { describe, expect, it } from 'vitest';
import { joinLine, pageLine, requestedFile, withoutCode } from '../../../e2e/joinLines.mjs';

/** A made-up game: its join code and party must be in no line. */
const CODE = 'QX7R2K';
const PARTY = 'pTy83kLmN0';
const page = [
  pageLine(1.2, `Could not connect to peer tiletrigger-${CODE}`),
  pageLine(3.4, `404 ${requestedFile(`https://play.example/maps/arena.json?join=${CODE}&party=${PARTY}`)}`),
];
const host = [pageLine(4, `closing a connection: too many messages (?join=${CODE}&party=${PARTY})`)];
const link = 'the page: 2.0 s host: open / 4.1 s host: closed, 2.1 s after it opened';
const none = (line) => {
  expect(line).not.toContain(CODE);
  expect(line).not.toContain(PARTY);
};

describe('a hosted join in one line', () => {
  it('that worked', () => {
    const line = joinLine({ after: 5.6, page, host, link, hostLinks: '3.9 s friend 1: open' });
    none(line);
    expect(line).toBe(`joined after 6 s; the page said: 1 s Could not connect to peer the game / 3 s 404 /maps/arena.json; the host said: 4 s closing a connection: too many messages (?join=…&party=…); its link: ${link}; the host's links: 3.9 s friend 1: open`);
  });

  it('that failed: the menu names the code to the player, the line does not', () => {
    const line = joinLine({ why: `Disconnected: no game open with code ${CODE} — check the code, and that the host still has the match open (Esc → Host game)`, after: 12.4, page });
    none(line);
    expect(line).toMatch(/^Disconnected: no game open with code … — check the code, .*, after 12 s; the page said: /);
  });

  it('that never ended: where the page stood, its status and invite link included', () => {
    const stood = JSON.stringify({ phase: 'waiting', status: `Joining code ${CODE}…`, banner: `https://play.example/?join=${CODE}&party=${PARTY}` });
    const line = joinLine({ why: `not in play: ${stood}`, after: 180, host });
    none(line);
    expect(line).toContain('"phase":"waiting"');
    expect(line).toContain('after 180 s; the host said: ');
  });

  it('keeps the last six lines of a page, each cut short', () => {
    const lines = Array.from({ length: 9 }, (_, i) => pageLine(i, `line ${i}`));
    expect(joinLine({ after: 1, page: lines })).toBe(`joined after 1 s; the page said: ${lines.slice(3).join(' / ')}`);
    expect(pageLine(0, 'x'.repeat(500))).toHaveLength(164);
  });

  it('leaves ordinary words alone', () => {
    const said = 'closing Friend’s link: silent 21 s (loading); the code is checked';
    expect(withoutCode(said)).toBe(said);
    expect(requestedFile('not an address')).toBe('a request');
  });
});
