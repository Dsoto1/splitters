#!/usr/bin/env python3
"""One player's account on the hub: see or delete it (installed on the box as /usr/local/bin/tiletrigger-account).

  sudo tiletrigger-account --show WHO      everything the hub keeps about them, as JSON (for "what do you have on me?")
  sudo tiletrigger-account --delete WHO    what would go; add --yes to do it

WHO is an account ID (the player's "Copy my account ID", or the user's `sub` in Cognito) or a username.
Deleting stops the hub for a second or two (it holds these files in memory and would write them back), removes the
profile, takes the account out of the community maps' counts and off the maps it made, and starts the hub again.
The sign-in itself (email, name) is in Cognito, and copies stay in the nightly backups until they run out:
docs/HOSTING.md, "A player asks to see or delete their account".
"""
import argparse
import base64
import hashlib
import json
import os
import subprocess
import sys

LIVE = '/var/lib/tiletrigger'
STATE = os.environ.get('TILETRIGGER_STATE', LIVE)
PROFILES = os.path.join(STATE, 'profiles', 'profiles.json')
COMMUNITY = os.path.join(STATE, 'community', 'community.json')


def load(path):
    if not os.path.exists(path):
        return {}
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save(path, data):
    """Whole or not at all, with the owner and mode the hub gave the file."""
    st = os.stat(path)
    tmp = path + '.account'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.flush()
        os.fsync(f.fileno())
    os.chmod(tmp, st.st_mode & 0o7777)
    if os.geteuid() == 0:
        os.chown(tmp, st.st_uid, st.st_gid)
    os.replace(tmp, path)


def account(profiles, who):
    """The account ID for an ID or a username (any case); an ID without a profile may still be in the map counts."""
    if who in profiles:
        return who
    named = [sub for sub, p in profiles.items() if (p.get('username') or '').lower() == who.lower()]
    return named[0] if named else who


def traces(community, sub):
    """The account's salted hash in the community records (community.ts, pid) and where it stands."""
    digest = hashlib.sha256(f"{community.get('salt', '')}:{sub}".encode()).digest()
    pid = base64.urlsafe_b64encode(digest).decode()[:12]
    versions = community.get('versions', {}).values()
    return pid, {
        'made': [i for i, m in community.get('maps', {}).items() if m.get('creator') == pid],
        'played': [v['name'] for v in versions if pid in v['players']],
        'hosted': [v['name'] for v in versions if pid in v['hosts']],
        'reported': [v['name'] for v in versions if pid in v['reporters']],
    }


def remove(profiles, community, sub, pid):
    profiles.pop(sub, None)
    for m in community.get('maps', {}).values():
        if m.get('creator') == pid:
            m['creator'] = m['creatorName'] = ''
    for v in community.get('versions', {}).values():
        v['players'].pop(pid, None)
        v['hosts'] = [h for h in v['hosts'] if h != pid]
        v['reporters'] = [r for r in v['reporters'] if r != pid]
    community.get('hostLast', {}).pop(pid, None)


def hub(action):
    if STATE == LIVE:
        subprocess.run(['systemctl', action, 'tiletrigger-hub'], check=True)


def main():
    ap = argparse.ArgumentParser(description='See or delete one player\'s account on the hub.')
    what = ap.add_mutually_exclusive_group(required=True)
    what.add_argument('--show', metavar='WHO')
    what.add_argument('--delete', metavar='WHO')
    ap.add_argument('--yes', action='store_true', help='really delete')
    o = ap.parse_args()
    profiles, community = load(PROFILES), load(COMMUNITY)
    sub = account(profiles, o.show or o.delete)
    pid, found = traces(community, sub)
    if sub not in profiles and not any(found.values()):
        sys.exit(f'nothing kept about {sub}')
    print(json.dumps({'account': sub, 'profile': profiles.get(sub), 'communityMaps': found}, indent=2, ensure_ascii=False))
    if o.show:
        return
    if not o.yes:
        print('\nNothing deleted. Add --yes to delete the above.')
        return
    hub('stop')
    try:
        # (Read again: the hub may have written as it stopped.)
        profiles, community = load(PROFILES), load(COMMUNITY)
        remove(profiles, community, sub, pid)
        for path, data in ((PROFILES, profiles), (COMMUNITY, community)):
            if os.path.exists(path):
                save(path, data)
    finally:
        hub('start')
    print(f'\nDeleted on the hub: {sub}. (The sign-in itself is in Cognito: docs/HOSTING.md.)')


if __name__ == '__main__':
    main()
