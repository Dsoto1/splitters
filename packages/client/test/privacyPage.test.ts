import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The privacy page (packages/client/public/privacy/index.html; wording approved by the owner, 28 December 2026). It is a
 * promise to players: what it must keep saying, what it must not say again, and that the game announces a new version.
 */
const page = readFileSync(new URL('../public/privacy/index.html', import.meta.url), 'utf8');
const text = page.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the privacy page', () => {
  it('closes every element it opens', () => {
    const open: string[] = [];
    for (const [, end, tag, , self] of page.replace(/<!doctype html>/i, '').matchAll(/<(\/?)([a-z][a-z0-9]*)((?:\s[^>]*?)?)(\/?)>/g)) {
      if (self || tag === 'meta') continue;
      if (end) expect(open.pop()).toBe(tag);
      else open.push(tag!);
    }
    expect(open).toEqual([]);
  });

  it('says what the game does today', () => {
    expect(text).not.toMatch(/has no chat|no other user records/); // (Both were true once.)
    for (const part of ['When you use chat', 'Story progress', 'crash report', 'community map', 'IP addresses', 'within 30 days', 'Limited Use', 'ages 13 and up']) expect(text).toContain(part);
  });

  it('names no hosting product and no region code', () => {
    expect(text).not.toMatch(/amazon|\baws\b|lightsail|cognito|cloudfront|us-(east|west)-\d/i);
    expect(text).toContain('service providers in the United States');
  });

  it('gives a way to reach us, and its links lead somewhere', () => {
    expect(page).toMatch(/<h2 id="contact">[\s\S]*mailto:/);
    for (const [, to] of page.matchAll(/href="#([^"]+)"/g)) expect(page).toContain(`id="${to}"`);
    expect(page).toContain('href="/"');
  });

  it('is announced in the game with the day it took effect', () => {
    const [, iso, shown] = page.match(/Effective <time datetime="(\d{4}-\d\d-\d\d)">([^<]+)<\/time>/)!;
    expect(new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })).toBe(shown);
    const news = readFileSync(new URL('../src/frontend/frontEnd.ts', import.meta.url), 'utf8').match(/^\s+news: '([^']+)'/m)![1];
    expect(news).toContain(`privacy policy on ${shown}`);
  });
});
