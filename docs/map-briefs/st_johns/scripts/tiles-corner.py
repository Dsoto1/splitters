#!/usr/bin/env python3
"""corner.py <core.json>: the rounded building corner (storey, the same open under, two tops), the lean-to's eaves, and the turret grown into a corner.
Frame: the tile's own cell, -4..4; x east, z north, y up. The outer corner is the south-east one, as the Lean-to Roof Corner's."""
import json, math, sys
R, T, C, N = 2.0, 0.5, (2.0, -2.0), 24                 # the rounding: outer radius, wall, centre; a full round in 24 flat faces
A = 2 * math.pi / N; TAN = math.tan(A / 2); LAP = 0.004   # (neighbouring faces run 4 mm into each other, so no hairline shows between them)
PALE = {"material": "core.stone_trim"}
r4 = lambda v: round(v + 0.0, 4) + 0.0
def box(x0, x1, y0, y1, z0, z1, kind, **k):
    b = {"box": [r4(x0), r4(y0), r4(z0), r4(x1), r4(y1), r4(z1)]}
    for a in ("yaw", "pitch", "roll", "tex"):
        if k.get(a): b[a] = r4(k[a])
    b["kind"] = kind
    if k.get("surface"): b["surface"] = k["surface"]
    return b
def face(deg, r0, r1, y0, y1, kind, c=C, half=None, tan=TAN, **k):   # one flat face of a round: its outer side at r1 from the middle, as long as the polygon's side there
    a = math.radians(deg); m = (r0 + r1) / 2; mx, mz = c[0] + m * math.cos(a), c[1] + m * math.sin(a); h = half if half is not None else r1 * tan + LAP
    yaw = -(a + math.pi / 2); yaw = (yaw + math.pi) % (2 * math.pi) - math.pi
    return box(mx - h, mx + h, y0, y1, mz - (r1 - r0) / 2, mz + (r1 - r0) / 2, kind, yaw=yaw if abs(yaw) > 1e-6 else 0, **k)
def board(deg, p0, p1, w, apex, slope, t, kind, c, **k):              # a roof board from p0 to p1 out from the middle, falling outwards from the apex
    a = math.radians(deg); pm = (p0 + p1) / 2; top = apex - pm * math.tan(slope)
    m, y = pm - t / 2 * math.sin(slope), top - t / 2 * math.cos(slope); L = (p1 - p0) / math.cos(slope)
    mx, mz = c[0] + m * math.cos(a), c[1] + m * math.sin(a); yaw = -(a + math.pi / 2); yaw = (yaw + math.pi) % (2 * math.pi) - math.pi
    return box(mx - w / 2, mx + w / 2, y - t / 2, y + t / 2, mz - L / 2, mz + L / 2, kind, yaw=yaw if abs(yaw) > 1e-6 else 0, pitch=slope, **k)
QUARTER = [270 + 15 * i for i in range(1, 6)]                          # the five faces between the two walls (each wall is itself the next one)
E = R * TAN                                                            # how far a wall runs on past the rounding's start

def ring(cx):                                                          # the pale ring the Build tool puts round an Arched window's outside, on the wall z = -4
    out = [box(cx - 1.24, cx + 1.24, .83, .9, -4.14, -4, "trim", surface=PALE), box(cx - 1.2, cx - 1, .9, 2, -4.03, -4, "trim", surface=PALE), box(cx + 1, cx + 1.2, .9, 2, -4.03, -4, "trim", surface=PALE)]
    n, r = 13, 1.0; step = math.pi / n; w = 2 * (r + .2) * math.sin(step / 2) * .9 if False else None
    for i in range(n):
        th = math.pi - (i + .5) * step                                 # stone i's direction from the springing's middle
        if i == n // 2: out.append(box(cx - .1089, cx + .1089, 3.0, 3.25, -4.045, -4, "trim", surface=PALE)); continue
        rm = r + .1; u, y = cx + rm * math.cos(th), 2 + rm * math.sin(th)
        out.append(box(u - .1089, u + .1089, y - .1, y + .1, -4.03, -4, "trim", roll=th - math.pi / 2, surface=PALE))
    return out
def slab(y0, y1, edge, kind="floor"):                                  # the storey's slab, cut to the rounding: its steps end inside the wall's thickness
    out = [box(-4, edge, y0, y1, -2, 4, kind), box(-4, 2, y0, y1, -edge, -2, kind)]
    for x, z0, z1 in ((1.72, 0, .5), (1.55, .5, 1.0), (1.2, 1.0, 1.5)): out.append(box(2, 2 + x, y0, y1, -2 - z1, -2 - z0, kind))
    return out
def stair_slab(y0, y1):                                                # the same with one bay left open beside the south wall: a stair from below comes up along it, a low wall guards the hole
    out = [box(-4, 3.5, y0, y1, 0, 4, "floor"), box(0, 3.5, y0, y1, -2, 0, "floor"), box(0, 2, y0, y1, -3.5, -2, "floor")] + slab(y0, y1, 3.5)[2:]
    return out + [box(-4, 0, y0, 1.1, -.25, 0, "wall"), box(-4, 0, 0, 1.1, 0, .25, "wall"), box(-4, .04, 1.1, 1.18, -.29, .29, "trim", surface=PALE), box(-4, .04, 0, .16, .25, .29, "trim"), box(0, .04, 0, .16, -.25, .25, "trim")]
def storey(floor=True):
    out = slab(-.5, 0, 3.5) if floor else stair_slab(-.5, 0)
    out += [{"wallRun": {"from": [-4, -4], "to": [2, -4], "style": "window_arched"}}, {"wallRun": {"from": [4, -2], "to": [4, 4], "style": "window_arched"}}]
    out += [box(2, 2 + E, 0, 4, -4, -3.5, "wall"), box(3.5, 4, 0, 4, -2 - E, -2, "wall")]
    out += [box(-4, 2 + E, -.5, 0, -4, -3.5, "wall"), box(3.5, 4, -.5, 0, -2 - E, 4, "wall")]
    out += [face(a, R - T, R, -.5, 4, "wall") for a in QUARTER]
    i = (R - T) * TAN
    out += [box(2, 2 + i, 0, .16, -3.5, -3.46, "trim"), box(3.46, 3.5, 0, .16, -2 - i, -2, "trim")] + [face(a, R - T - .04, R - T, 0, .16, "trim", half=(R - T) * TAN) for a in QUARTER]
    out += ring(-1.0) + [{"turned": {"turns": 3, "pivot": [0, 0], "parts": ring(1.0)}}]
    return out

# --- the lean-to: 9.6 degrees, its low edge 0.1 m over the level, 1.35 m up at the wall (content/tiles/core.json, Lean-to Roof)
P = 0.1672; TP = math.tan(P)
def strip(z0, z1, x1):
    zm = (z0 + z1) / 2; top = .1 + (zm + 4) * TP; L = (z1 - z0) / math.cos(P); zc, yc = zm + .1 * math.sin(P), top - .1 * math.cos(P)
    return zc, yc, L, zm / math.cos(P), x1
def slopes(cut):                                                       # both slopes, each ending on the hip; nothing beyond `cut` (it would lie under the crown)
    out = []; rows = []; i = 0
    while -4 + .5 * i < 4 and 3.75 - .5 * i > cut: rows.append((-4 + .5 * i, -3.5 + .5 * i, 3.75 - .5 * i)); i += 1
    first = i                                                          # (strips that would all end at the cut are one board)
    if cut < 3.75:
        k = 0
        while 3.75 - .5 * k > cut - 1e-9: k += 1
        rows = [(-4, -4 + .5 * k, cut)]; i = k
    while i < 16: rows.append((-4 + .5 * i, -3.5 + .5 * i, 3.75 - .5 * i)); i += 1
    for z0, z1, x1 in rows:
        zc, yc, L, tex, x = strip(z0, z1, x1)
        if z1 > 3.99: zc -= .0169; L -= .034; yc -= .003
        out.append(box(-4, x, yc - .1, yc + .1, zc - L / 2, zc + L / 2, "floor", pitch=P, tex=tex))
    for z0, z1, x1 in rows:
        zc, yc, L, tex, x = strip(z0, z1, x1)
        if z1 > 3.99: zc -= .0169; L -= .034; yc -= .003
        out.append(box(-zc - L / 2, -zc + L / 2, yc - .1, yc + .1, -x, 4, "floor", roll=-P, tex=-tex))
    out.append(box(-4, -3.75, 1.33, 1.452, 3.75, 4, "floor"))
    return out
HIP = {"c": (.0491, .7434, -.0491), "z": (-5.5359, 5.5359), "pitch": .1188}   # the hip's long board: middle, half its length, its fall
def hip(low):                                                          # the hip board from the wall down to `low` metres past the cell's middle (towards the corner)
    s, c = math.sin(HIP["pitch"]), math.cos(HIP["pitch"]); z0, z1 = -low / c, HIP["z"][1]; m = (z0 + z1) / 2
    cx, cy, cz = HIP["c"]; cx, cz, cy = cx - m * c * math.sqrt(.5), cz + m * c * math.sqrt(.5), cy + m * s
    return box(cx - .22, cx + .22, cy - .08, cy + .08, cz - (z1 - z0) / 2, cz + (z1 - z0) / 2, "floor", yaw=-math.pi / 4, pitch=HIP["pitch"])
EAVE = (-.18, .12, .22)                                                # the pale course under a low roof's edge: from, to, how far it stands out (drawn)
def eaves(x1, z0):
    y0, y1, o = EAVE; return [box(-4, x1, y0, y1, -4 - o, -3.95, "trim"), box(3.95, 4 + o, y0, y1, z0, 4, "trim")]

# --- the crown: a low ring of battlements on the rounding's own middle, a tiled cap inside it
def cap(c, rim, apex, slope, sectors=16, rings=((.78, 1.0), (.0, .85))):
    out = []; tan = math.tan(math.pi / sectors)
    for f0, f1 in rings:
        for i in range(sectors): out.append(board(360 / sectors * i, f0 * rim if f0 else 0, f1 * rim, 2 * f1 * rim * tan, apex, slope, .12, "solid", c))   # (solid: one paint on every side, so no board shows an edge of another colour)
    return out
def finial(c, apex):                                                   # two small eight-sided stones where the boards meet
    return [box(c[0] - h, c[0] + h, apex + y0, apex + y1 - q, c[1] - h, c[1] + h, "trim", yaw=w) for h, y0, y1 in ((.17, -.14, .06), (.1, .05, .2)) for w, q in ((0, 0), (math.pi / 4, .004))]
OUT, IN, SILL, TOP = 2.0, 1.68, .95, 1.5
SLOPE = math.radians(24)
def crown(foot=0.0):
    out = [face(15 * i, IN, OUT, foot, SILL, "wall") for i in range(N)]
    for i in range(N):
        if i % 3 == 0: out.append(face(15 * i, IN - .03, OUT + .04, SILL, SILL + .05, "trim"))        # a gap's sill (one in the middle of each eighth: the outer corner's too)
        else: out += [face(15 * i, IN, OUT, SILL, TOP, "wall"), face(15 * i, IN - .03, OUT + .04, TOP, TOP + .07, "trim")]
    apex = .87 + IN * math.tan(SLOPE)
    return out + cap(C, IN + .08, apex, SLOPE) + finial(C, apex)
def top_lean_to():
    o = EAVE[2]
    return slab(-.5, 0, 3.9) + slopes(2.0) + [hip(.95)] + eaves(2 + (R + o) * TAN, -2 - (R + o) * TAN) + [face(a, R - .05, R + o, EAVE[0], EAVE[1], "trim") for a in QUARTER] + crown()
def top_flat(): return slab(-.5, 0, 3.985) + [face(15 * i, 1.95, R + .05, -.06, .08, "trim") for i in range(N)] + crown()   # (a pale course where the crown leaves the walls)

# --- B: the turret grown into a finished corner (its frame: the cell outside the corner; the building's corner is this cell's north-west one)
def turret():
    c = (-4 - .95, 4 + .95); tan = math.tan(math.pi / 8); S = 1.75; out = []; seen = (225, 270, 315, 360, 405)
    for a in seen:
        out.append(face(a, S - .3, S + .15, -.3, .98, "wall", c, tan=tan))
        out.append(face(a, S - .3, S, .98, 4.0, "wall", c, tan=tan))
        lean, L, t = .547284, .36, .2                                 # the buttresses' own set-off: the same lean, at the same height
        out.append(set_off(a, c, S, tan, lean, L, t))
        out.append(face(a, S - .05, S + .2, 3.82, 4.12, "trim", c, tan=tan))
    for a in (270, 315, 360): out.append(face(a, S - .02, S + .012, 1.9, 3.1, "trim", c, half=.08, surface={"material": "core.pbr_steel", "tint": "#141517"}))
    o, i0 = 1.81, 1.47
    for k in range(8):
        a = 45 * k; h = o * tan; out.append(face(a, i0, o, 3.95, 4.95, "wall", c, tan=tan)); out.append(face(a, i0 - .03, o + .04, 4.95, 5.0, "trim", c, tan=tan))
        for s in (-1, 1): out += half_merlon(a, s, c, i0, o, h)
    apex = 4.8 + 1.5 * math.tan(SLOPE)
    for k in range(4): out.append(face(45 * k, -1.5, 1.5, 4.45 + .004 * k, 4.7 + .004 * k, "floor", c, half=1.5 * tan))
    return out + cap(c, 1.55, apex, SLOPE) + finial(c, apex)
def set_off(a, c, S, tan, lean, L, t):
    m = S - .02 + .085 - t / 2 * math.cos(lean); y = .96 + L / 2 * math.cos(lean) - t / 2 * math.sin(lean) + .03; b = face(a, m - t / 2, m + t / 2, y - L / 2, y + L / 2, "trim", c, half=(S + .1) * tan); b2 = dict(b)
    return {**{k: v for k, v in b.items() if k != "kind"}, "pitch": r4(lean), "kind": "trim"}
def half_merlon(a, s, c, i0, o, h):
    w = .44; m = s * (h - w / 2); ra = math.radians(a); tx, tz = -math.sin(ra), math.cos(ra)
    cc = (c[0] + m * tx, c[1] + m * tz)
    return [face(a, i0, o, 4.95, 5.5, "wall", cc, half=w / 2), face(a, i0 - .03, o + .04, 5.5, 5.57, "trim", cc, half=w / 2 + .03)]

j = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
ONE = {"floors": [], "ports": [], "open": True, "edgeDefault": "open"}
STOREY = {"cells": [[0, 0, 0]], "ports": [{"side": "N", "level": 0, "cell": [0, 0]}, {"side": "W", "level": 0, "cell": [0, 0]}]}
TILES = [
  ({"id": "core.building_corner_round", "category": "Curves", "displayName": "Rounded Building Corner", "blurb": "A building's corner, rounded outside and in, an arched window in each wall. Put it in place of the corner Room on every storey, then a Rounded Corner Top over the last",
    "cells": STOREY["cells"], "floors": [], "ports": STOREY["ports"], "edgeDefault": "open"}, storey(), ""),
  ({"id": "core.building_corner_round_open", "category": "Curves", "displayName": "Rounded Building Corner (Open Under)", "blurb": "The Rounded Building Corner with one bay of its floor left open beside a wall, a low wall round it: a stair from the storey below comes up there",
    "cells": STOREY["cells"], "floors": [], "ports": STOREY["ports"], "edgeDefault": "open", "optionOf": {"tile": "core.building_corner_round", "option": "openUnder"}}, storey(False), ""),
  ({"id": "core.building_corner_top", "category": "Curves", "displayName": "Rounded Corner Top", "blurb": "The roof over a Rounded Building Corner: flat, with a low round of battlements on the corner and a small tiled cap in it", "cells": [[0, 0, 0]], **ONE}, top_flat(), ""),
  ({"id": "core.building_corner_top_lean_to", "category": "Curves", "displayName": "Rounded Corner Top (Lean-to)", "blurb": "The roof over a Rounded Building Corner between two Lean-to Roofs: the tiles run up to a low round of battlements on the corner", "cells": [[0, 0, 0]], **ONE}, top_lean_to(), ""),
]
def lines(head, solids, notes):
    return ["    {"] + [f'      "{a}": {j(b)},' for a, b in head.items()] + ['      "solids": ['] + ["        " + j(q) + ("," if i < len(solids) - 1 else "") for i, q in enumerate(solids)] + ["      ]" + (("," + "\n" + f'      "notes": {j(notes)}') if notes else ""), "    }"]
def put(t, head, solids, notes):                                       # a tile's entry replaced where it stands, or added at the end
    end = "\n  ]\n}\n"; assert t.endswith("    }" + end); new = "\n".join(lines(head, solids, notes)); k = t.find('    {\n      "id": "%s"' % head["id"])
    if k < 0: return t[: -len(end)] + ",\n" + new + end
    e = t.find("\n    }", k) + len("\n    }"); return t[:k] + new + t[e:]
if __name__ == "__main__":
    f = sys.argv[1]; t = open(f).read()
    for head, solids, notes in TILES: t = put(t, head, solids, {"design": notes} if notes else None)
    d = {x["id"]: x for x in json.loads(t)["tiles"]}
    for i, z0 in (("core.roof_lean_to", None), ("core.roof_lean_to_corner", -4 - EAVE[2])):   # the low roofs bring their eaves
        x = d[i]; s = [q for q in x["solids"] if q["kind"] != "trim"]
        s += [box(-4, 4, EAVE[0], EAVE[1], -4 - EAVE[2], -3.95, "trim")] if z0 is None else eaves(4 + EAVE[2], z0)
        t = put(t, {k: v for k, v in x.items() if k not in ("solids", "notes")}, s, x.get("notes"))
    x = d["core.corner_turret"]; t = put(t, {k: v for k, v in x.items() if k not in ("solids", "notes")}, turret(), x.get("notes"))
    json.loads(t); open(f, "w").write(t)
    for head, solids, _ in TILES: print(head["id"], len(solids))
    print("turret", len(turret()))
