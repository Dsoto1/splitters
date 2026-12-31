# The Pointed Doorway Front: a tile in the cell before a wall with an Arched doorway (the wall on its north side, z = 4). A pointed arch in two orders of
# dressed stones with joints, and a thin skin of the wall's own stone that hides the round head's voussoirs.
import math, json, sys
A, SPRING, TIP = 1.15, 1.5, 3.26            # half the clear width, where the arcs begin, the opening's tip
W1, W2 = 0.22, 0.27                          # how wide the inner and the outer order are
SKIN, D1, D2, BACK = 0.10, 0.17, 0.28, 0.02  # how far each stands out from the wall; the orders' backs lie 2 cm behind the skin's face's back
SIDE, TOP, FOOT = 3.6, 3.9, -0.3
JOINT, PROUD = 0.015, 0.025                  # how deep a joint is (3 cm deep and open at the arch's edge, each showed as a lit notch, and as one of wall at the outer edge); how far feet, imposts and keystones stand out from their order
H = TIP - SPRING; d = (H * H - A * A) / (2 * A); R0 = A + d; R1 = R0 + W1; R2 = R1 + W2
r4 = lambda v: round(v + 0.0, 4)
def box(u0, u1, y0, y1, v0, v1, kind, roll=0.0):
    b = {"box": [r4(u0), r4(y0), r4(4 - v1), r4(u1), r4(y1), r4(4 - v0)]}
    if abs(roll) > 1e-9: b["roll"] = r4(roll)
    b["kind"] = kind; return b
line = lambda R, u: SPRING + math.sqrt(R * R - (u + d) ** 2)
def piece(s, ra, rb, th, L, front):           # one stone across the ring at angle th, L long along it
    rm, t = (ra + rb) / 2, rb - ra; u, y = rm * math.cos(th) - d, SPRING + rm * math.sin(th)
    if th <= math.pi / 4: w, h, roll = t, L, s * th
    else: w, h, roll = L, t, s * (th - math.pi / 2)
    return box(s * u - w / 2, s * u + w / 2, y - h / 2, y + h / 2, BACK, front, "trim", roll)
def order(ra, rb, front, n, key):
    out = []; rm = (ra + rb) / 2; t0 = 0.05 / rm; t1 = math.acos((d + 0.05) / rm); step = (t1 - t0) / n
    for s in (-1, 1):
        a, b = sorted((s * (ra - d), s * (rb - d))); p = PROUD; low, high = a - p * 0.8, b + p * 0.8
        out.append(box(a, b, FOOT, SPRING, BACK, front, "trim"))
        out.append(box(low, high, FOOT, 0.16, BACK, front + p, "trim"))
        out.append(box(low, high, SPRING - 0.06, SPRING + 0.06, BACK, front + p, "trim"))
        # the joints' ground: its own joints lie behind the stones' middles
        for k in range(n + 1): out.append(piece(s, ra + 0.004, rb - 0.008, t0 + k * step, 2 * rb * math.tan(step / 2) + 0.02, front - JOINT - (0.01 if k == n and s < 0 else 0)))   # (the two that meet behind the keystone never share a plane)
        for k in range(n): out.append(piece(s, ra, rb, t0 + (k + 0.5) * step, 2 * ra * math.tan(step / 2) - 0.008, front))
    out.append(box(-key, key, line(ra, 0) - 0.004, line(rb, 0) + 0.004, BACK, front + PROUD, "trim")); return out   # (its foot at the tip: the stones beside it keep the opening pointed)
def skin():
    out = []
    for s in (-1, 1):
        for u0, u1, y0 in ((1.28, SIDE, FOOT), (1.0, 1.28, 2.5), (0.6, 1.0, 3.0)):
            a, b = sorted((s * u0, s * u1)); out.append(box(a, b, y0, TOP, 0, SKIN, "wall"))
    out.append(box(-0.6, 0.6, 3.38, TOP, 0, SKIN, "wall")); return out
def legs():   # trim is drawn, never solid: a leg's inside is wall, 1 cm behind the stone one sees, so nobody's shoulder sinks into it (no higher than 1.2 m: no foothold over that)
    out = []
    for s in (-1, 1):
        for ra, rb, front in ((R0, R1, D1), (R1, R2, D2)):
            a, b = sorted((s * (ra - d + 0.01), s * (rb - d - 0.01))); out.append(box(a, b, FOOT, 1.19, 0, front - 0.01, "wall"))
    return out
STEP = [box(-1.9, 1.9, FOOT, 0, 0, 1.6, "floor")]   # the doorstep before it
SOLIDS = STEP + skin() + legs() + order(R0, R1, D1, 8, 0.065) + order(R1, R2, D2, 9, 0.07)
def check():
    assert line(R2, 0) + 0.012 <= 3.81, line(R2, 0)
    for u0, u1, y in ((1.0, 1.28, 2.5), (0.6, 1.0, 3.0), (0.0, 0.6, 3.38)): assert line(R0, u0) + 0.02 < y < line(R2, u1) - 0.02, (u0, line(R0, u0), y, line(R2, u1))
j = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
DOC = {"id": "core.door_front_pointed", "category": "Buildings", "displayName": "Pointed Doorway Front",
  "blurb": "A pointed stone arch in two steps, set before an Arched doorway in the middle of the wall on its north side: from outside the round door is a pointed one, 2.3 m wide, a step before it",
  "cells": [[0, 0, 0]], "floors": [], "ports": [], "open": True, "edgeDefault": "open"}
NOTES = {"design": "What makes a Gothic door of the Arched doorway (3 m wide, a round head, its voussoirs 8 cm proud) without touching the wall or the door: it stands in the cell outside, against the wall. A doorstep 1.6 m deep lies before it, level with the floor inside. A skin of the wall's stone 10 cm thick over the bay, 7.2 m wide and up to 3.9 m, hides the round head; its sides are meant to end behind buttresses, its top under an eaves course at 3.82 m. On it two orders of dressed stone, 22 and 27 cm wide, 17 and 28 cm proud: feet, straight legs, an impost at 1.5 m, then arcs struck from two points 0.77 m past the middle, eight and nine stones a side with joints 1.5 cm deep, closed at both edges, a keystone over the tip of each. The joints' ground is a second ring behind, broken where a stone covers it, so no two faces of it share a plane. Clear way 2.3 m wide, 3.26 m high in the middle, 2.4 m high at 0.9 m from it. The legs are solid to 1.2 m, what is above is drawn only: nothing on it gives a foothold. The door swings inwards, clear of it."}
if __name__ == "__main__":
    check(); f = sys.argv[1]; t = open(f).read(); end = "\n  ]\n}\n"; assert t.endswith("    }" + end)
    k = t.find('    {\n      "id": "%s"' % DOC["id"]); rest = ""
    if k > 0:   # (in its place: the tiles after it stay)
        n = t.find('\n    },\n', k); rest = t[n + 7:-len(end)] if n > 0 else ""; t = t[:k].rstrip().rstrip(",") + end
    L = ["    {"] + [f'      "{a}": {j(b)},' for a, b in DOC.items()] + ['      "solids": ['] + ["        " + j(q) + ("," if i < len(SOLIDS) - 1 else "") for i, q in enumerate(SOLIDS)] + ["      ],", f'      "notes": {j(NOTES)}', "    }"]
    open(f, "w").write(t[: -len(end)] + ",\n" + "\n".join(L) + (",\n" + rest.lstrip("\n") if rest else "") + end)
    print("solids", len(SOLIDS), "R0 %.3f R2 %.3f d %.3f outer tip %.3f" % (R0, R2, d, line(R2, 0)), "clear height at 0.5/0.9/1.0 m: %.2f %.2f %.2f" % tuple(line(R0, u) for u in (0.5, 0.9, 1.0)))
