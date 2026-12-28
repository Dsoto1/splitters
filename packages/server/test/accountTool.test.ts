import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { CommunityStore } from '../src/community.ts';
import { ProfileStore } from '../src/profiles.ts';

/** infra/tiletrigger-account.py (the owner's answer to "show me" or "delete me") on files the hub's own stores wrote. */
const INFRA = join(dirname(fileURLToPath(import.meta.url)), '../../../infra');
const HASH = `sha256:${'a'.repeat(64)}`;
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function hubState(): { state: string; tool: (...args: string[]) => string } {
  const state = mkdtempSync(join(tmpdir(), 'tt-account-'));
  dirs.push(state);
  const profiles = new ProfileStore(join(state, 'profiles'));
  profiles.update('sub-gone', { username: 'LeavingSoon' });
  profiles.update('sub-stays', { username: 'StayingOn' });
  const community = new CommunityStore(join(state, 'community'));
  const listed = (mapId: string, contentHash: string, code: string, sub: string, name: string) => community.listed({ code, name: 'x', host: name, map: mapId, mode: 'core.tdm', players: 2, max: 8, version: 2, relay: false, community: true, mapId, versionId: 'v1', contentHash } as never, sub, name);
  listed('stays_map', HASH, 'ABC234', 'sub-stays', 'StayingOn');
  listed('gone_map', `sha256:${'b'.repeat(64)}`, 'ABC235', 'sub-gone', 'LeavingSoon');
  community.ticketIssued('ABC234', 'sub-third');
  community.report('sub-gone', { code: 'ABC234', contentHash: HASH, players: ['sub-gone', 'sub-third'].map((sub) => ({ sub, minutes: 10, early: false })) });
  community.reportMap('sub-gone', HASH);
  community.saveNow();
  return { state, tool: (...args) => execFileSync('python3', ['-I', join(INFRA, 'tiletrigger-account.py'), ...args], { env: { ...process.env, TILETRIGGER_STATE: state }, encoding: 'utf8' }) };
}
const read = (state: string) => readFileSync(join(state, 'profiles/profiles.json'), 'utf8') + readFileSync(join(state, 'community/community.json'), 'utf8');

describe('the owner\'s account tool', () => {
  it('shows what is kept, by username in any case, and changes nothing without --yes', () => {
    const { state, tool } = hubState();
    const before = read(state);
    const shown = JSON.parse(tool('--show', 'leavingsoon'));
    expect(shown).toMatchObject({ account: 'sub-gone', profile: { username: 'LeavingSoon' }, communityMaps: { made: ['gone_map'], played: ['stays_map'], hosted: ['stays_map'], reported: ['stays_map'] } });
    expect(tool('--delete', 'sub-gone')).toContain('Nothing deleted');
    expect(read(state)).toBe(before);
  });

  it('deletes the profile and every trace of the account, and nobody else\'s', () => {
    const { state, tool } = hubState();
    tool('--delete', 'sub-gone', '--yes');
    expect(read(state)).not.toMatch(/sub-gone|LeavingSoon/);
    expect(() => tool('--show', 'sub-gone')).toThrow();
    // The hub reads its files again: the other player and their map stand, one player counted, the name is free.
    const profiles = new ProfileStore(join(state, 'profiles'));
    expect(profiles.get('sub-stays').username).toBe('StayingOn');
    profiles.update('sub-new', { username: 'LeavingSoon' });
    const community = new CommunityStore(join(state, 'community'));
    expect(community.mine('sub-stays')[0]!.versions[0]).toMatchObject({ players: 1, hosts: 0, reports: 0, matches: 1 });
    expect(community.mine('sub-gone')).toEqual([]);
  });
});

describe('the box\'s own log files', () => {
  it('turn over daily and are gone after 14 days, as the privacy page says', () => {
    const setup = readFileSync(join(INFRA, 'host-setup.sh'), 'utf8');
    const line = setup.split('\n').find((l) => l.startsWith('sed -i') && l.includes('/etc/logrotate.d/rsyslog'))!;
    const file = join(hubState().state, 'rsyslog');
    // Ubuntu 24.04's own file.
    writeFileSync(file, '/var/log/syslog\n/var/log/kern.log\n/var/log/auth.log\n{\n\trotate 4\n\tweekly\n\tmissingok\n\tnotifempty\n\tcompress\n\tdelaycompress\n\tsharedscripts\n\tpostrotate\n\t\t/usr/lib/rsyslog/rsyslog-rotate\n\tendscript\n}\n');
    // (Twice: every deploy runs it again.)
    for (let i = 0; i < 2; i++) execFileSync('bash', ['-c', line.replaceAll('/etc/logrotate.d/rsyslog', file)]);
    const after = readFileSync(file, 'utf8');
    expect(after).toContain('\trotate 13\n\tmaxage 14\n\tdaily\n');
    expect(after).not.toMatch(/weekly|rotate 4/);
    expect(after.match(/maxage/g)).toHaveLength(1);
  });
});
