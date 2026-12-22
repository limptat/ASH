#!/usr/bin/env python3
"""Make the drawings the block in the hero needs: assets/js/block-data.js.

    python3 website/build/block-data.py

The block (assets/js/block.js) stands ARAH's login city up in 3D and lays AIROV's contours on its sea. This takes both from
the login graphics in arah.html and airov.html, leaves out what lies outside the block, and writes them to one file, so the
home page doesn't have to carry the two drawings. Run it after sync-logins.py.
"""
import json
import re
from collections import Counter
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
arah, airov = ((SITE / f).read_text() for f in ("arah.html", "airov.html"))
data = json.loads(re.search(r'id="roads-data">(.*?)</script>', arah, re.S).group(1))
Z0, YH, YN = (data["proj"][k] for k in ("Z0", "YH", "YN"))
LEFT, RIGHT, NEAR, FAR = -730, 1230, 570, 2730                 # the part of ARAH's map on the block, in map units
# The route that is driven, along ARAH's streets: from the far bank, over the bridge and into town. If the streets of the map
# change, take another: the login page's own routes are in the same units ("routes" in roads-data).
ROUTE = [[-636.5, 1461.1], [-508.0, 1441.2], [-432.2, 1386.2], [-244.0, 1260.3], [-187.8, 1224.3], [-142.5, 1198.8], [-126.7, 1461.8], [-109.7, 1673.5], [-87.5, 1878.0], [-75.4, 1969.7], [-58.7, 2081.7], [-17.5, 2117.8], [-13.8, 2105.5], [10.0, 2152.5], [114.8, 2105.8], [223.6, 2054.5]]
KEEP = ["park", "minor", "contour", "road", "river", "pond", "ripple", "bank", "lane", "zebra", "rail-ties", "rail", "truss",
        "tree", "tree-far", "deck", "express", "pylon", "cable"]


def flat(x, y):                                                # from the tilted drawing back to the map (see block.js)
    s = (y - YH) / (YN - YH)
    return (x - 500) / s, Z0 / s - Z0


def pieces(d):
    """Each M… of a path, as its own text and its points."""
    for text in re.findall(r"M[^M]*", d):
        pts, x, y = [], 0.0, 0.0
        for c, args in re.findall(r"([MlLhz])([^MlLhz]*)", text):
            n = [float(v) for v in re.findall(r"-?\d*\.?\d+", args)]
            if c == "h":
                x += n[0]; pts.append((x, y)); continue
            for i in range(0, len(n) - 1, 2):
                x, y = (n[i], n[i + 1]) if c in "ML" else (x + n[i], y + n[i + 1])
                pts.append((x, y))
        yield text.strip(), pts


def on_block(pts, every=False):
    test = all if every else any
    return test(LEFT < mx < RIGHT and NEAR < mz < FAR for mx, mz in (flat(*p) for p in pts))


city_svg = re.search(r'<svg class="roads".*?</svg>', arah, re.S).group(0)
paths = [(c.split(), d) for c, d in re.findall(r'<path class="([^"]+)" d="([^"]*)"', city_svg)]
city = {k: "".join(t for names, d in paths if names[-1] == k for t, p in pieces(d) if on_block(p)) for k in KEEP}
walls, roofs = (next(list(pieces(d)) for names, d in paths if names == [k]) for k in ("wall", "roof"))
corner = lambda p: [(round(p[0] * 5) + i, round(p[1] * 5) + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]     # to a fifth of a unit, and its neighbours
at = {}
for i, (_, pts) in enumerate(walls):
    for p in pts:
        at.setdefault((round(p[0] * 5), round(p[1] * 5)), set()).add(i)
pairs = []
for text, pts in roofs:                                        # a roof belongs to the wall it shares the most corners with
    if not on_block(pts, every=True):
        continue
    shared = Counter(i for p in pts for i in {i for c in corner(p) for i in at.get(c, ())})
    if shared and shared.most_common(1)[0][1] >= 2:
        pairs.append((walls[shared.most_common(1)[0][0]][0], text))
if len(pairs) < 500:
    raise SystemExit("ARAH's walls and roofs no longer fit together. The login drawing may have a new structure; nothing was written.")
city["wall"], city["roof"] = "".join(w for w, _ in pairs), "".join(r for _, r in pairs)

sonar = {"minor": [], "major": []}
for d, c in re.findall(r'<path d="([^"]*)"[^>]*class="contour-(minor|major)"', re.search(r'<svg class="bathymetry".*?</svg>', airov, re.S).group(0)):
    sonar[c].append(d)
if not all(sonar.values()) or not all(city[k] for k in ("river", "road", "wall", "roof")):
    raise SystemExit("A part of the login drawings is missing. They may have a new structure; nothing was written.")

near = lambda pts: any(LEFT < x < RIGHT and NEAR < z < FAR for x, z in pts)
out = {"proj": data["proj"], "route": ROUTE, "rail": data["rail"], "traffic": [t for t in data["traffic"] if near(t["p"])], "city": city, "sonar": sonar}
file = SITE / "assets" / "js" / "block-data.js"
file.write_text("/* ASH — the login drawings on the block in the hero. Made by build/block-data.py from arah.html and airov.html; don't edit it by hand. */\n"
                "window.ASH = { ...(window.ASH || {}), blockData: " + json.dumps(out, separators=(",", ":")) + " };\n")
print(f"assets/js/block-data.js: {len(pairs)} buildings, {file.stat().st_size // 1024} KB")
