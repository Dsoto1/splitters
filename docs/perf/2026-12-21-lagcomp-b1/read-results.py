#!/usr/bin/env python3
"""Reads the results.json of a B1 evening (the kit's start page writes it) and says what the numbers show.

  python3 -I read-results.py results.json

Every shot is judged twice, as today's build would and as B1 would, whichever build was running. So the two are
compared on the same shots (a sign test on the shots they judge differently), and the builds beside each other only
for the hand that played them.
"""
import json
import sys
from math import comb, sqrt


def wilson(k, n):
    """The range a share of k in n is good for, 19 times in 20."""
    if not n:
        return (0.0, 1.0)
    z, p = 1.96, k / n
    mid, half, d = p + z * z / (2 * n), z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)), 1 + z * z / n
    return ((mid - half) / d, (mid + half) / d)


def sign_test(a, b):
    """How often chance alone splits a + b differing shots at least this unevenly."""
    n = a + b
    if not n:
        return 1.0
    return min(1.0, 2 * sum(comb(n, i) for i in range(max(a, b), n + 1)) / 2**n)


def pct(k, n):
    lo, hi = wilson(k, n)
    return f'{k} of {n}' + (f' ({100 * k / n:.0f} %, {100 * lo:.0f} to {100 * hi:.0f})' if n else '')


def paired(rounds):
    t = [r['hitToday'] != '-' for r in rounds]
    b = [r['hitB1'] != '-' for r in rounds]
    only_t = sum(x and not y for x, y in zip(t, b))
    only_b = sum(y and not x for x, y in zip(t, b))
    return sum(t), sum(b), only_t, only_b


def line(name, rounds):
    if not rounds:
        return f'  {name}: no such shots'
    t, b, only_t, only_b = paired(rounds)
    p = sign_test(only_t, only_b)
    say = 'no difference to see' if only_t == only_b else ('more than chance' if p < 0.05 else 'could be chance')
    return f'  {name}: {len(rounds)} shots, counted as today {t}, as B1 {b}; only today {only_t}, only B1 {only_b}: {say} (p {p:.3f})'


def main(path):
    runs = json.load(open(path, encoding='utf-8'))['runs']
    print(f'{len(runs)} runs')
    for r in runs:
        odd = [w for w, on in (
            (f"drew {r['fpsMeasured']} of {r['fps']} frames a second", r['fpsMeasured'] < 0.8 * r['fps']),
            (f"only {r['fired']} shots", r['fired'] < 50),
            (f"{r['lost']} shots lost", r['lost']),
            (f"{r['unlike']} judged unlike the match", r['unlike']),
            (f"{r.get('stampOff', 0)} with another stamp", r.get('stampOff', 0))) if on]
        if odd:
            print(f"  look at: {r['block']} {r['build']} {r['fps']} fps player {r['shooter']} ({r['at'][11:16]}): {', '.join(odd)}")
    for block, title in (('A', 'A, accuracy: shots with the crosshair on the body in the last picture'), ('B', 'B, shots fired when the runner was fully behind cover')):
        mine = [r for r in runs if r['block'] == block]
        if not mine:
            continue
        print(f'\n{title}')
        for fps in (30, 60):
            for seat in (1, 2):
                for build in ('today', 'b1'):
                    rs = [r for r in mine if (r['fps'], r['shooter'], r['build']) == (fps, seat, build)]
                    if not rs:
                        continue
                    n = sum(r['onBody' if block == 'A' else 'firedAfterCover'] for r in rs)
                    k = sum(r['onBodyHit' if block == 'A' else 'afterCover'] for r in rs)
                    print(f"  {fps} fps, player {seat}, {'Today' if build == 'today' else 'B1   '}: {pct(k, n)}")
        want = (lambda x: x['onBody']) if block == 'A' else (lambda x: x['gone'] >= 1)
        print(' The same shots judged both ways')
        for fps in (30, 60):
            print(line(f'{fps} fps', [x for r in mine if r['fps'] == fps for x in r['rounds'] if want(x)]))
        print(line('all', [x for r in mine for x in r['rounds'] if want(x)]))


if __name__ == '__main__':
    main(sys.argv[1])
