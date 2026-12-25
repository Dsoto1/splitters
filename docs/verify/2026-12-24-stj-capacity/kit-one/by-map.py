# The table of all maps out of kit-by-map.mts's rows (OUT=rows.json): python3 by-map.py rows.json > by-map.md
import json, sys
COUNTED = '`iron_maw`, `test_coverage`, `runway_nine`, `breakyard`, `riot_junction`, `capitol_mall` and on the stage of `st_johns` with the front (69 → 12)'
rows = json.load(open(sys.argv[1])); held = [r for r in rows if r['before']]; none = sorted(r['map'] for r in rows if not r['before'])
print(f"""# Our own furniture on every map: merged meshes, a surface each and in one material

Capacity and validation, 25 December 2026, main 7d4212bc6. A mesh is one draw where its square of 128 m is in view, so these are the most a picture can hold. Worked out from the map files by the game's own rules
(`kit-by-map.mts`: opaque models under 120,000 vertices times their copies; a weathered piece's surface is a material of its own today). Counted in the game on {COUNTED}: the same numbers. Of the {len(rows) + 4} maps four were left unopened.

**{len(held)} maps hold such furniture: {sum(r['before'] for r in held)} meshes → {sum(r['after'] for r in held)} on Low. None has more than before, {sum(r['before'] == r['after'] for r in held)} stay as they are (one surface a square).**

| Map | Pieces of our kit | of them merged | Meshes, a surface each | **In one material** |
|---|---|---|---|---|""")
for r in sorted(held, key=lambda r: (r['after'] - r['before'], -r['before'], r['map'])): print(f"| `{r['map']}` | {r['kit']} | {r['merged']} | {r['before']} | **{r['after']}** |")
print(f"\nNo merged piece of our kit on the other {len(none)}: " + ', '.join(f'`{n}`' for n in none) + '.')
assert all(r['after'] <= r['before'] for r in held)
