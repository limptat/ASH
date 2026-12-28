#!/usr/bin/env python3
"""Draw more of the login graphics to the right, for the wide headers of the product pages.

    python3 website/build/extend-graphics.py            both
    python3 website/build/extend-graphics.py arah       one of them (arah, airov)

A login graphic is drawn on a 1000 x 1000 square and stops just past its right edge. The header of a product page is
wider than that, and the graphic must keep the size it has on the login page. So this script draws what lies beyond the
edge, and writes it into the "more to the right" block of each page. The login drawing itself is not touched.

  ARAH            the city ends and the country begins, as on the block of the home page: the bay closes at a headland,
                  the expressway and the railway go into tunnels under a mountain with contour lines, the river runs on
                  through the valley, and in front of it are a lake, woods and an airport. Farther right, for very wide
                  pages, a second range, wind turbines and another small town. It goes far (FAR), because the header
                  shows the whole height of the city, from the harbour to the stadium, however wide the page is
  AIROV           the contours go on: the depth is worked out from the lines at the edge, then drawn the same way

SeabedAI and Smart GeoRisk need no drawing: scene-seabedai.js and scene-sgr.js go on by themselves.
Run it after sync-logins.py when a drawing has changed, and look at the seam: the roads of ARAH are placed by hand (see
"The lines that go on"). It needs numpy, scipy, shapely and contourpy (pip install ...).
"""
import json
import math
import random
import re
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import splev, splprep
from shapely import affinity
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

SITE = Path(__file__).resolve().parent.parent


def subpaths(d):
    """The points of each subpath. The drawings use M, l and z only."""
    out = []
    for sub in re.findall(r"M[^M]*", d):
        n = [float(v) for v in re.findall(r"-?\d*\.?\d+", sub)]
        x, y = n[0], n[1]
        pts = [(x, y)]
        for k in range(2, len(n) - 1, 2):
            x += n[k]
            y += n[k + 1]
            pts.append((x, y))
        out.append(pts)
    return out


def fmt(v):
    s = f"{v:.1f}".rstrip("0").rstrip(".")
    s = "0" if s in ("-0", "") else s
    return s.replace("0.", ".", 1) if s.startswith(("0.", "-0.")) else s


def path(points, close=False):
    x, y = round(points[0][0], 1), round(points[0][1], 1)
    out, first = f"M{fmt(x)} {fmt(y)}", True
    for px, py in points[1:]:
        px, py = round(px, 1), round(py, 1)
        if (px, py) == (x, y):
            continue
        out += ("l" if first else " ") + f"{fmt(px - x)} {fmt(py - y)}"
        x, y, first = px, py, False
    return "" if first else out + ("z" if close else "")


def polys(g):
    if g.is_empty:
        return []
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if isinstance(p, Polygon) and p.area > 0]


def lines(g):
    if g.is_empty:
        return []
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if isinstance(p, LineString)]


def area_path(g):
    return "".join(path(list(r.coords)[:-1], True) for p in polys(g) for r in [p.exterior, *p.interiors])


def write(page, key, svg):
    file = SITE / page
    text = file.read_text(encoding="utf-8")
    block = re.compile(rf"(<!-- ▼ more to the right: {key} -->).*?(\n\s*<!-- ▲ more to the right: {key} -->)", re.S)
    if not block.search(text):
        sys.exit(f"{page} has no 'more to the right: {key}' block. Nothing was changed.")
    file.write_text(block.sub(lambda m: m.group(1) + "\n        " + svg + m.group(2), text), encoding="utf-8")
    print(f"{page}: {len(svg) // 1024} KB drawn beyond the edge")


# ── ARAH: the city ───────────────────────────────────────────────────────────
def arah():
    text = (SITE / "arah.html").read_text(encoding="utf-8")
    data = json.loads(re.search(r'id="roads-data">(.*?)</script>', text, re.S).group(1))
    login = text[text.index("▼ login graphic: arah"):text.index("▲ login graphic: arah")]
    Z0, YH, YN = data["proj"]["Z0"], data["proj"]["YH"], data["proj"]["YN"]
    EDGE, FAR, LOW = 1030, 2400, 690         # where the login drawing stops, and how far right and down this one goes
    rnd = random.Random(26)

    # The tilt: the ground (x across, z away) and where it shows, both ways
    def show(x, z):
        s = Z0 / (z + Z0)
        return 500 + x * s, YH + (YN - YH) * s

    def ground(X, Y):
        s = (Y - YH) / (YN - YH)
        return (X - 500) / s, Z0 / s - Z0

    def flat(g):                             # a ground shape, as it shows
        from shapely import transform
        return transform(g, lambda a: np.column_stack(show(a[:, 0], a[:, 1])))

    def curve(pts, n=160):                    # a smooth line on the ground through points given as they show
        g = np.array([ground(*p) for p in pts])
        tck, _ = splprep(g.T, s=0, k=min(3, len(g) - 1))
        return LineString(np.column_stack(splev(np.linspace(0, 1, n), tck)))

    # The lines that go on. The first two or three points of each lie on the login drawing, so nothing kinks at the edge
    coast = curve([(1006, 205), (1018, 206.8), (1030, 208.6), (1060, 210.5), (1096, 206), (1134, 194), (1168, 174), (1194, 146), (1210, 112), (1220, 70), (1228, 24), (1236, -36)])
    river = curve([(1012, 312.4), (1021, 310.6), (1030, 308.4), (1085, 297.5), (1155, 291), (1235, 294), (1315, 304), (1395, 311), (1470, 310), (1570, 300), (1680, 288), (1800, 283), (1930, 291), (2060, 305), (2200, 311), (2330, 301), (2450, 290)])
    express = curve([(1012, 243.3), (1021, 237.4), (1030, 231.4), (1062, 214.5), (1105, 200), (1160, 191.5), (1215, 187), (1262, 184)])   # both end under the mountain
    rail = curve([(1012, 237.2), (1021, 234.8), (1030, 232.3), (1080, 221.5), (1150, 212), (1210, 208), (1262, 206)])
    B = curve([(1004.6, 215.4), (1015, 216), (1030, 216.8), (1082, 220.5), (1150, 227), (1192, 231)])
    north = river.offset_curve(105)
    south = river.offset_curve(-108)
    D = curve([(1006, 424), (1019, 423.6), (1030, 423.3), (1110, 420.5), (1200, 416), (1300, 418), (1400, 428), (1570, 443), (1690, 446), (1820, 436), (1950, 421), (2080, 413), (2220, 418), (2340, 428), (2450, 435)])
    C = curve([(1011, 388.8), (1022.5, 392.6), (1030, 395.3), (1072, 409), (1112, 421)], 24)
    E_ = curve([(1002, 501.5), (1017, 503), (1030, 504), (1110, 511), (1206, 513)])
    F = curve([(1008, 653.2), (1020, 649), (1030, 645.5), (1100, 632), (1180, 626), (1300, 634), (1440, 641), (1570, 640), (1700, 632), (1840, 620), (1980, 611), (2120, 607), (2260, 611), (2450, 620)])
    G = curve([(1010, 720), (1021, 716.7), (1030, 713.9), (1110, 700), (1200, 690), (1300, 692), (1400, 700), (1570, 710), (1700, 714), (1860, 706), (2000, 692), (2150, 684), (2300, 694), (2450, 712)])
    N1 = curve([(1194, 230), (1187, 262), (1181, 292), (1180, 335), (1187, 380), (1197, 416), (1206, 462), (1206, 513), (1192, 558), (1182, 600), (1180, 640), (1184, 690), (1194, 750), (1210, 850)])
    N3 = curve([(1592, 300), (1596, 340), (1602, 390), (1610, 444), (1622, 511), (1640, 612), (1664, 700), (1680, 760)])
    N5 = curve([(1952, 293), (1974, 360), (1994, 417), (2030, 503), (2072, 589), (2110, 679), (2140, 760)])
    avenues = [N1, N3, N5]

    win = Polygon([ground(EDGE - 5, -30), ground(FAR + 15, -30), *[ground(FAR + 15, y) for y in range(0, LOW + 31, 40)], ground(EDGE - 5, LOW + 30)])
    half = 10.2                              # half an arterial's width
    streets = [B, north, south, D, C, E_, F, G, *avenues]
    road = unary_union([c.buffer(half, cap_style="flat") for c in streets]
                       + [Point(*ground(*p)).buffer(24) for p in ((1206, 513), (1612, 444), (1994, 417))]
                       + [N1.interpolate(N1.project(Point(*ground(1197, 416)))).buffer(18)])
    express_area = express.buffer(23, cap_style="flat")
    water = river.buffer(75, cap_style="flat")
    sea = Polygon([*coast.coords, ground(EDGE - 14, -34)])
    land = win.difference(unary_union([water, sea]))

    # Where nothing is built: beside the roads, the rails and the water
    quiet = unary_union([road.buffer(5), express_area.buffer(9), rail.buffer(11), river.buffer(80), sea.buffer(16)])

    # The country. Hills are height fields on the ground, cut into levels: every level is a flat shape lifted to its height, and
    # they are laid one on the other from the foot up, so the edges read as contour lines, as on the block of the home page.
    # A peak: where the middle of its foot shows (X, Y), half its width and depth there, and how high it stands, all as they show
    ranges = [("hill hill-far", 7, [(1330, 122, 130, 24, 40), (1505, 114, 160, 26, 52), (1700, 110, 170, 26, 44), (1905, 106, 180, 26, 52), (2120, 102, 190, 26, 46), (2330, 100, 170, 26, 42)]),
              ("hill", 16, [(1392, 204, 118, 34, 112), (1330, 222, 84, 24, 66), (1472, 216, 96, 28, 74), (1268, 230, 58, 17, 28), (1420, 236, 80, 16, 34), (1556, 224, 92, 24, 44)]),
              ("hill", 12, [(1840, 192, 150, 42, 92), (1985, 206, 120, 38, 56), (2235, 188, 170, 44, 100), (2370, 206, 100, 36, 52)])]
    hills, feet = [], []
    for n_range, (cls, steps, peaks) in enumerate(ranges):
        gen = np.random.default_rng(41 + n_range)
        near, away_ = max(p[1] + 2.2 * p[3] for p in peaks), max(24, min(p[1] - 2 * p[3] for p in peaks))
        gx = np.linspace(min(ground(p[0] - 2 * p[2], near)[0] for p in peaks), max(ground(p[0] + 2 * p[2], away_)[0] for p in peaks), 560)
        gz = np.linspace(ground(0, near)[1], ground(0, away_)[1], 260)
        mx, mz = np.meshgrid(gx, gz)
        X, Y = show(mx, mz)
        from scipy.ndimage import gaussian_filter
        rough = sum(w * (lambda q: (q - q.mean()) / q.std())(gaussian_filter(gen.standard_normal(mx.shape), (sg * 0.7, sg))) for sg, w in ((34, 0.55), (17, 0.3), (8, 0.13)))
        top_h = max(p[4] for p in peaks)
        field = np.zeros_like(mx)
        for (px, py, pw, pd, ph) in peaks:
            r = np.hypot((X - px) / pw, (Y - py) / pd)
            field = np.maximum(field, 0) + ph * np.exp(-(r / 0.56) ** 1.28) * (1 + 0.24 * rough)
        field *= np.clip((1.2 - np.min([np.hypot((X - p[0]) / (1.35 * p[2]), (Y - p[1]) / (1.35 * p[3])) for p in peaks], axis=0)) / 0.7, 0, 1)
        from contourpy import contour_generator
        cut = contour_generator(gx, gz, field)
        base_y = sum(p[1] for p in peaks) / len(peaks)
        levels_ = np.linspace(top_h * 0.035, top_h * 0.97, steps)
        layers_ = []
        for level in levels_:
            shapes_ = []
            for ring in cut.lines(level):
                if len(ring) < 12:
                    continue
                Xr, Yr = show(ring[:, 0], ring[:, 1])
                s_ = (Yr - YH) / (YN - YH)
                shape = Polygon(np.column_stack([Xr, Yr - level * s_ / ((base_y - YH) / (YN - YH))])).buffer(0)
                shapes_ += [q for q in polys(shape.simplify(0.25)) if q.area > 14]
            if shapes_:
                layers_.append(shapes_)
        hills.append((cls, layers_))
        if cls == "hill":
            feet += [Polygon(ring).buffer(0) for ring in cut.lines(levels_[0]) if len(ring) > 12]
    foot = unary_union(feet)

    def blob(X, Y, w, h, seed, rough=0.12):  # an uneven round shape on the ground, by where it shows
        r = random.Random(seed)
        waves = [(k, rough / k ** 0.6 * r.uniform(0.6, 1.2), r.uniform(0, 6.28)) for k in (2, 3, 4, 5)]
        out = []
        for k in range(90):
            t = k / 90 * 2 * math.pi
            m = 1 + sum(a * math.sin(q * t + p) for q, a, p in waves)
            out.append(ground(X + w * m * math.cos(t), Y + h * m * math.sin(t)))
        return Polygon(out).buffer(0)
    lake = blob(1405, 377, 78, 16, 5)
    lake2 = blob(2120, 367, 70, 14, 9)
    woods = [blob(1405, 378, 178, 38, 3), blob(1090, 372, 44, 26, 12), blob(2125, 368, 130, 34, 4), blob(1470, 262, 120, 14, 8, 0.2), blob(1760, 366, 110, 26, 14), blob(1700, 560, 40, 44, 21), blob(1255, 372, 30, 28, 30)]

    # The airport, laid out along its runway: u along it, v across it, towards you
    ax, az = ground(1412, 534)
    tilt = math.radians(-17)
    spot = lambda u, v: (ax + u * math.cos(tilt) + v * math.sin(tilt), az + u * math.sin(tilt) - v * math.cos(tilt))
    slab = lambda u0, v0, u1, v1: Polygon([spot(u0, v0), spot(u1, v0), spot(u1, v1), spot(u0, v1)])
    field_ = slab(-285, -170, 285, 172)
    runway = slab(-268, 78, 268, 112)
    taxi = unary_union([slab(-240, 26, 240, 40), slab(-240, 26, -226, 80), slab(226, 26, 240, 80), slab(-70, 26, -56, 80), slab(84, 26, 98, 80), slab(-176, -46, 150, 26)])
    PLANE = [(18, 0), (15, 2), (6, 2.3), (-3, 17), (-7.5, 17), (-2.5, 2.3), (-12, 1.8), (-15.5, 7), (-18, 7), (-16.5, 0)]
    def plane(u, v, turn, k=1.0):
        c, q = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        ring = PLANE + [(a, -b) for a, b in reversed(PLANE[1:-1])]
        return Polygon([spot(u + k * (a * c - b * q), v + k * (a * q + b * c)) for a, b in ring])
    planes = [plane(u, -22, 90, 1.0) for u in (-150, -108, -66, -24, 18, 60, 102)] + [plane(-196, 95, 0, 1.25), plane(166, 33, 180, 1.05)]
    halls = [(slab(-172, -78, 126, -54), 15), (slab(-92, -100, 40, -78), 24), (slab(152, -92, 196, -58), 17), (slab(206, -92, 250, -58), 17), (slab(-268, -96, -214, -70), 11), (slab(-268, -58, -214, -34), 11)]
    halls += [(slab(u, -150, u + 34, -128), h) for u, h in ((-250, 9), (-205, 12), (-160, 9), (-60, 10), (-15, 13), (60, 9), (110, 11), (165, 9))]
    parking = slab(-90, -124, 40, -104)
    wild = unary_union([foot.buffer(10), *woods, lake, lake2, field_.buffer(4)])
    seam = LineString([ground(1038 + 5 * math.sin(y / 31) + 2 * math.sin(y / 11), y) for y in range(-30, 870, 6)])   # a lane along the edge, where the login's lanes end
    districts = sorted((p for p in polys(land.difference(quiet).difference(wild).buffer(-1).buffer(1)) if p.area > 2600 and show(p.centroid.x, p.centroid.y)[1] > 205), key=lambda p: -p.area)

    def at(X, Y):
        q = Point(*ground(X, Y))
        return next((d for d in districts if d.contains(q)), None)

    park = at(1110, 256)                     # a park beside the river, where the words are
    # A turn, a street spacing and a height for each part of town, by a point in it
    towns = [((1300, 262), 8, (92, 58), (8, 14)), ((1450, 262), -14, (84, 56), (8, 13)), ((1300, 215), 3, (120, 74), (7, 10)), ((1480, 210), 5, (120, 74), (7, 10)),
             ((1110, 370), 24, (88, 58), (8, 14)), ((1290, 362), -8, (84, 60), (11, 26)), ((1450, 372), 16, (92, 60), (9, 15)),
             ((1110, 465), 12, (84, 56), (9, 17)), ((1300, 462), -5, (80, 60), (15, 40)), ((1460, 465), 20, (88, 58), (9, 16)),
             ((1100, 565), 28, (90, 56), (8, 13)), ((1290, 545), -12, (88, 58), (9, 18)), ((1470, 548), 10, (92, 58), (8, 13)),
             ((1100, 655), 26, (92, 56), (8, 12)), ((1260, 630), -6, (90, 56), (8, 13)), ((1450, 640), 14, (90, 58), (8, 12)),
             ((1100, 760), 22, (92, 56), (8, 12)), ((1270, 740), -8, (90, 56), (8, 12)), ((1470, 760), 12, (92, 58), (8, 12)),
             ((1110, 186), 4, (150, 80), (7, 9)), ((1240, 181), 6, (150, 70), (7, 9)), ((1400, 172), 4, (130, 80), (7, 10))]
    look = {}
    for point, *how in towns:
        d = at(*point)
        if d is not None:
            look.setdefault(id(d), how)

    # Far from the middle the tilt pulls everything sideways. There the streets turn to where a square still looks square,
    # and the blocks are cut to the size they have elsewhere: along is how much longer things show, across how much flatter
    def far(d):
        X, Y = show(d.centroid.x, d.centroid.y)
        s = (Y - YH) / (YN - YH)
        rise = (YN - YH) * s * s / Z0
        _, (long, flat_), v = np.linalg.svd(np.array([[s, -(X - 500) * s / Z0], [0, -rise]]))
        turn = math.degrees(math.atan2(v[0][1], v[0][0]))
        return (turn + 90) % 180 - 90, s / long, rise / flat_

    minor, blocks = [], []
    for d in districts:
        if d is park:
            continue
        turn, (wide, deep), tall = look.get(id(d), (rnd.uniform(-20, 25), (90, 58), (8, 13)))
        along = 1
        if show(d.centroid.x, d.centroid.y)[0] > 1500:
            turn, along, across_ = far(d)
            turn += rnd.uniform(-5, 5)
            wide, deep, tall = 92 * along, 58 * across_, rnd.choice([(8, 13), (8, 14), (9, 17), (11, 24)])
        c, reach = d.centroid, max(d.bounds[2] - d.bounds[0], d.bounds[3] - d.bounds[1])
        rim, core = d.buffer(5.5), d.buffer(-3)
        spin = lambda g: affinity.rotate(g, turn, origin=c)
        rows, y = [], c.y - reach + rnd.uniform(0, deep)
        while y < c.y + reach:
            rows.append(y)
            y += deep * rnd.uniform(0.92, 1.1)
        for y in rows:
            minor += lines(spin(LineString([(c.x - reach, y), (c.x + reach, y)])).intersection(rim))
        for y, top in zip(rows, rows[1:]):
            x = c.x - reach + rnd.uniform(0, wide)
            while x < c.x + reach:
                right = x + wide * rnd.uniform(0.8, 1.45)
                minor += lines(spin(LineString([(x, y), (x, top)])).intersection(rim))
                # two rows of buildings back to back in every block
                gap, depth = 4.5, (top - y - 13) / 2
                for base in (y + gap, y + gap + depth + 4):
                    u = x + gap
                    while u < right - 14:
                        w = min(rnd.uniform(15, 31) * (1.5 if wide > 110 else along), right - gap - u)
                        if w > 9 and rnd.random() > 0.2:
                            dd = depth * rnd.uniform(0.74, 1)
                            foot = spin(box(u, base + (0 if base < y + 10 else depth - dd), u + w, base + dd + (0 if base < y + 10 else depth - dd)))
                            if core.contains(foot):
                                h = rnd.uniform(*tall)
                                if tall[1] > 30 and rnd.random() < 0.7:
                                    h *= 0.55
                                blocks.append((foot, h))
                        u += w + rnd.uniform(3.5, 9)
                x = right
    # the login's lanes that end at the edge run on to the lane along it
    lane_in = LineString([show(*p) for p in seam.coords])
    blocks += halls
    for p in subpaths(re.search(r'<path class="minor"[^>]* d="([^"]*)"', login).group(1)):
        for a, b in ((p[-1], p[-2]), (p[0], p[1])) if len(p) > 1 else ():
            if a[0] >= EDGE - 0.6 and a[0] > b[0]:
                far = LineString([a, (a[0] + 26, a[1] + 26 * (a[1] - b[1]) / (a[0] - b[0]))])
                hit = far.intersection(lane_in)
                if not hit.is_empty:
                    q = hit if hit.geom_type == "Point" else list(hit.geoms)[0]
                    minor.append(LineString([ground(*a), ground(q.x, q.y)]))
    minor += lines(seam.intersection(unary_union([d.buffer(5.5) for d in districts if d is not park])))

    # Buildings: the walls you see and the roof, nearest first, each hidden by what stands in front of it
    blocks = [b for b in blocks if show(b[0].centroid.x, b[0].centroid.y)[1] < LOW + 25 and not b[0].intersects(seam.buffer(4))]
    blocks.sort(key=lambda b: b[0].centroid.y)
    walls, roofs, lit, shapes = [], [], [], []
    for foot, h in blocks:
        base = flat(foot)
        s = Z0 / (foot.centroid.y + Z0)
        top = affinity.translate(base, 0, -h * s)
        shapes.append((base.union(top).convex_hull, top, h, s))
    tree = STRtree([a[0] for a in shapes])
    for k, (hull, top, h, s) in enumerate(shapes):
        front = [shapes[j][0] for j in tree.query(hull) if j < k]
        cover = unary_union(front) if front else None
        wall = hull.difference(top)
        roof = top
        if cover is not None:
            wall, roof = wall.difference(cover), top.difference(cover)
        walls += [p for p in polys(wall) if p.area > 0.4]
        roofs += [p for p in polys(roof) if p.area > 0.4]
        if h > 17 and not wall.is_empty and wall.area > 12:
            for _ in range(2):
                q = wall.representative_point()
                lit.append([(q.x + rnd.uniform(-3, 3), q.y + rnd.uniform(-4, 4)), (q.x + rnd.uniform(-3, 3) + 1.6, q.y + rnd.uniform(-4, 4) + 0.6)])
                lit[-1][1] = (lit[-1][0][0] + 1.7, lit[-1][0][1] + 0.7)
                if not wall.contains(LineString(lit[-1])):
                    lit.pop()

    seen = box(EDGE - 5, -30, FAR, LOW)     # it starts a little early: the new roads cover the ends of the login's roads
    beyond = box(EDGE, -30, FAR, LOW)       # but the water is see-through, so it starts where the login's water stops
    def across(line, frame=seen):            # a ground line, as it shows, inside what is seen
        return "".join(path(list(p.coords)) for p in lines(flat(line).intersection(frame)))

    # Water: light on the river, longer strokes on the bay
    ripples = []
    for _ in range(380):
        t, off = rnd.random(), rnd.uniform(-60, 60)
        a = river.interpolate(t, normalized=True)
        b = river.interpolate(min(1, t + 0.006), normalized=True)
        n = math.hypot(b.x - a.x, b.y - a.y) or 1
        length = rnd.uniform(14, 40)
        p = (a.x - (b.y - a.y) / n * off, a.y + (b.x - a.x) / n * off)
        ripples.append(LineString([p, (p[0] + (b.x - a.x) / n * length, p[1] + (b.y - a.y) / n * length)]))
    # Trees along the river roads and in the park, and the park's pond and paths
    trees = []
    for c, off in ((north, -16), (south, 16), (B, 15), (N1, 15), (N3, 15), (N5, 15)):
        for t in np.arange(12, c.length, 21):
            q = c.offset_curve(off).interpolate(t)
            trees.append(show(q.x + rnd.uniform(-2, 2), q.y + rnd.uniform(-2, 2)))
    pond = affinity.rotate(affinity.scale(Point(*ground(1132, 262)).buffer(1), 74, 24), 6)
    inside = park.buffer(-9)
    for _ in range(90):
        q = Point(rnd.uniform(*park.bounds[::2]), rnd.uniform(*park.bounds[1::2]))
        if inside.contains(q) and not pond.buffer(8).contains(q):
            trees.append(show(q.x, q.y))
    walk = [pond.buffer(13).exterior, LineString([ground(1036, 262), ground(1078, 268), ground(1110, 263)]), LineString([ground(1158, 262), ground(1172, 256), ground(1186, 252)])]

    # The woods: small conifers, far to near
    firs = []
    dry = unary_union([road.buffer(9), river.buffer(84), lake.buffer(9), lake2.buffer(9), field_.buffer(6), rail.buffer(10)])
    for k, wood in enumerate(woods):
        x0_, z0_, x1_, z1_ = wood.bounds
        for _ in range(int(wood.area / (330 if k != 3 else 700))):
            q = Point(rnd.uniform(x0_, x1_), rnd.uniform(z0_, z1_))
            if wood.contains(q) and not dry.contains(q):
                firs.append((*show(q.x, q.y), Z0 / (q.y + Z0)))
    firs = sorted((f for f in firs if EDGE < f[0] < FAR and f[1] < LOW), key=lambda f: f[1])
    fir = "".join(f"M{fmt(x - 4.2 * q)} {fmt(y)}l{fmt(4.2 * q)} {fmt(-15 * q * g)} {fmt(4.2 * q)} {fmt(15 * q * g)}z" for (x, y, q), g in ((f, rnd.uniform(0.8, 1.25)) for f in firs))
    # The wind turbines on the plain behind the second town, and the control tower
    mills, blades = [], []
    for X, Y, turn in ((1668, 262, 12), (1722, 254, 50), (1778, 262, 88), (1662, 366, 30), (2300, 262, 70), (2350, 270, 20)):
        q = (Y - YH) / (YN - YH)
        mast = 92 * q
        mills.append([(X, Y), (X, Y - mast)])
        for k in range(3):
            t = math.radians(turn + 120 * k)
            blades.append([(X, Y - mast), (X + 44 * q * math.cos(t), Y - mast - 44 * q * math.sin(t))])
    tx, ty = show(*spot(142, -70))
    tq = (ty - YH) / (YN - YH)
    tower = f"M{fmt(tx - 2.2)} {fmt(ty)}L{fmt(tx - 1.6)} {fmt(ty - 46 * tq)}H{fmt(tx + 1.6)}L{fmt(tx + 2.2)} {fmt(ty)}ZM{fmt(tx - 5)} {fmt(ty - 57 * tq)}H{fmt(tx + 5)}L{fmt(tx + 3.2)} {fmt(ty - 46 * tq)}H{fmt(tx - 3.2)}Z"
    centre = "".join(across(LineString([spot(u, 95), spot(u + 22, 95)])) for u in range(-222, 214, 40))
    stripes = "".join(across(LineString([spot(e, v), spot(e + 16, v)])) for e in (-262, 246) for v in range(82, 112, 5))
    guide = across(LineString([spot(-233, 33), spot(233, 33)])) + "".join(across(LineString([spot(u, -46), spot(u, 26)])) for u in (-129, -87, -45, -3, 39, 81))
    bays = "".join(across(LineString([spot(u, -122), spot(u, -106)])) for u in range(-84, 40, 8))
    def portal(line, w):                     # the mouth of a tunnel, where a line reaches the foot of the mountain
        face = unary_union(hills[1][1][1])   # the mountain's second level, as it is drawn
        p = next((q for q in (line.interpolate(t, normalized=True) for t in np.linspace(0, 1, 400)) if face.contains(Point(*show(q.x, q.y)))), line.interpolate(1, normalized=True))
        X, Y = show(p.x, p.y)
        return p, f"M{fmt(X - w)} {fmt(Y + w * .5)}v{fmt(-w * .8)}a{fmt(w)} {fmt(w)} 0 0 1 {fmt(2 * w)} 0v{fmt(w * .8)}z"
    ex_end, mouth1 = portal(express, 9.5)
    ra_end, mouth2 = portal(rail, 5)
    from shapely.ops import substring
    express = substring(express, 0, express.project(ex_end) + 6)
    rail = substring(rail, 0, rail.project(ra_end) + 4)
    express_area = express.buffer(23, cap_style="flat")

    show_road = flat(road).intersection(seen)
    decks = [flat(c.buffer(half, cap_style="flat").intersection(river.buffer(84))) for c in avenues]
    dots = "".join(f"M{fmt(x)} {fmt(y)}h0" for x, y in trees if EDGE - 2 < x < FAR and y < LOW)
    bay = flat(sea)
    hills[0] = (hills[0][0], [[part_ for q in shapes_ for part_ in polys(q.difference(bay))] for shapes_ in hills[0][1]])   # not behind the see-through water
    hill = lambda n: "\n".join(f'          <path class="{hills[n][0]}" d="{"".join(path(list(q.exterior.coords)[:-1], True) for q in shapes_ if q.intersects(seen))}"/>' for shapes_ in hills[n][1])
    layers = [
        hill(0),
        ("river", area_path(flat(unary_union([water, sea])).intersection(beyond))),
        ("channel", area_path(flat(river.buffer(44, cap_style="flat")).intersection(beyond))),
        ("ripple", "".join(across(r, beyond) for r in ripples)),
        ("bank", across(coast, beyond) + across(river.offset_curve(75), beyond) + across(river.offset_curve(-75), beyond)),
        ("park", area_path(flat(park).intersection(seen))),
        ("wood-floor", "".join(area_path(flat(w).intersection(seen)) for w in woods)),
        ("river lake", area_path(flat(lake)) + area_path(flat(lake2))),
        ("bank", area_path(flat(lake)) + area_path(flat(lake2))),
        ("pond", area_path(flat(pond))),
        ("park-path", "".join(across(LineString(w.coords).intersection(park)) for w in walk)),
        ("minor", "".join(across(m) for m in minor)),
        ("airfield", area_path(flat(field_))),
        ("road", area_path(show_road)),
        ("deck", "".join(area_path(d) for d in decks)),
        ("lane", "".join(across(c) for c in (D, E_, F, G, *avenues))),
        ("road runway", area_path(flat(unary_union([taxi, parking])))), ("road runway", area_path(flat(runway))),
        ("lane", guide), ("runway-line", centre), ("runway-mark", stripes), ("minor", bays),
        ("rail-ties", across(rail)), ("rail", across(rail)),
        ("tree tree-far", dots),
        ("express", area_path(flat(express_area).intersection(seen))),
        ("median", across(express)),
        hill(1), hill(2),
        ("portal", mouth1 + mouth2),
        ("fir", fir),
        ("wall", "".join(area_path(w) for w in walls)),
        ("roof", "".join(area_path(r) for r in roofs)),
        ("lit", "".join(path(p) for p in lit)),
        ("plane", "".join(area_path(flat(p)) for p in planes)),
        ("station", tower),
        ("cable mill", "".join(path(c) for c in blades)),
        ("pylon mill", "".join(path(p) for p in mills)),
    ]
    svg = '<svg class="roads roads-more" viewBox="0 0 1000 1000">\n' \
        + f'          <defs><mask id="roads-fog-more" maskUnits="userSpaceOnUse" x="{EDGE - 1.5}" y="-40" width="{FAR - EDGE + 31.5}" height="{LOW + 60}"><rect x="{EDGE - 1.5}" y="-40" width="{FAR - EDGE + 31.5}" height="{LOW + 60}" fill="url(#roads-fade)"/></mask><linearGradient id="hill-shade"><stop class="hill-lit" offset="0.1"/><stop class="hill-dim" offset="0.95"/></linearGradient></defs>\n' \
        + '          <g class="city" mask="url(#roads-fog-more)">\n' \
        + "\n".join(q if isinstance(q, str) else f'          <path class="{q[0]}" d="{q[1]}"/>' for q in layers) + "\n        </g></svg>"
    # What drives and sails there: the login's lines that are cut off get a new end, and the new roads get lights
    tail = lambda c, n=110: [[round(x, 1), round(z, 1)] for x, z in (c.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, n)) if show(x, z)[0] > EDGE and show(x, z)[0] < FAR + 10]
    ends = {}
    # The road that ends at the avenue goes on by it to the road along the airport
    turn = Point(*ground(1206, 513))
    by = substring(N1, N1.project(turn), N1.project(D.interpolate(D.project(Point(*ground(1197, 416))))))
    after = substring(D, D.project(Point(by.coords[-1])), D.length)
    E_ = LineString([*E_.coords, *by.coords, *after.coords])
    for k, t in enumerate(data["traffic"]):
        for X, Y, c in ((1030, 504, E_), (1030, 423, D), (1030, 645, F), (1030, 231.4, express)):
            crossing = [show(*p) for p in t["p"]]
            near = min((abs(x - X) + abs(y - Y) for x, y in crossing), default=99)
            if near < 14 and crossing[-1][0] > EDGE:
                ends[str(k)] = tail(c)
    sail = [[round(v, 1) for v in ground(X, Y)] for X, Y in ((1196, -24), (1190, 8), (1180, 36), (1164, 60), (1140, 80))]
    more = {"edge": EDGE, "ends": ends, "rail": tail(rail), "in": sail,
            "traffic": [{"p": tail(c, 50 if c in avenues else 130), "n": n, "w": 5} for c, n in (*((a, 4) for a in avenues), (B, 7), (north, 7), (south, 7))]}
    write("arah.html", "arah", svg + f'\n        <script type="application/json" id="roads-more">{json.dumps(more, separators=(",", ":"))}</script>')
    print(f"  {len(roofs)} roofs, {len(districts)} districts, ends for traffic {list(ends)}")


# ── AIROV: the contours ──────────────────────────────────────────────────────
def airov():
    from contourpy import contour_generator
    from scipy.interpolate import PchipInterpolator
    from scipy.ndimage import gaussian_filter

    EDGE, FAR = 895, 1720                    # where the login drawing stops, and how far it goes on
    text = (SITE / "airov.html").read_text(encoding="utf-8")
    login = text[text.index("▼ login graphic: airov"):text.index("▲ login graphic: airov")]
    # Where the lines meet the edge, with their slope there. Every fifth line is a major one
    ends = []
    for tag in re.findall(r"<path [^>]*>", login):
        kind = re.search(r"contour-(minor|major)", tag)
        if not kind:
            continue
        for sub in re.findall(r"M[^M]*", re.search(r' d="([^"]*)"', tag).group(1)):
            n = [float(v) for v in re.findall(r"-?\d*\.?\d+", sub)]
            p = list(zip(n[::2], n[1::2]))
            if "Z" not in sub:
                ends += [(a[1], (a[1] - b[1]) / min(-0.5, b[0] - a[0]) * -1, kind.group(1) == "major") for a, b in ((p[0], p[1]), (p[-1], p[-2])) if a[0] >= EDGE - 0.5]
    ends.sort()
    # Their depths: each is one step from its neighbour, or the same where the ground turns between them. Two lines that
    # run into each other just beside the edge are one line that turns there; the major lines fall on every fifth step
    best = {(0, 1): (0, [0]), (0, -1): (0, [0])}
    first = next(i for i, e in enumerate(ends) if e[2])
    ends = ends[first:]
    for before, here in zip(ends, ends[1:]):
        one = before[1] * here[1] < 0 and (here[0] - before[0]) / abs(here[1] - before[1]) < 30
        step = {}
        for (level, way), (cost, levels) in best.items():
            for new, heading, turn in ((level + way, way, 0), (level, -way, 1)):
                if (new % 5 == 0) != here[2]:
                    continue
                price = cost + (0 if bool(turn) == one else 30)
                if (new, heading) not in step or price < step[(new, heading)][0]:
                    step[(new, heading)] = (price, levels + [new])
        best = step
    levels = min(best.values())[1]
    # The depth along the edge, its slope away from it, and a sea of its own further out
    ys, hs = [ends[0][0] - 90], [levels[0] - (levels[1] - levels[0] or 1) * 3.5]
    for k, (e, level) in enumerate(zip(ends, levels)):
        ys.append(e[0])
        hs.append(level)
        if k + 1 < len(levels) and levels[k + 1] == level:
            if k and levels[k - 1] == level:           # a third line of the same depth: the ground turns back
                way = -way
            else:
                way = 1 if level > next(v for v in reversed([hs[0], *levels[:k]]) if v != level) else -1
            ys.append((e[0] + ends[k + 1][0]) / 2)
            hs.append(level + way * min(0.45, (ends[k + 1][0] - e[0]) / 150))   # gently where the two lie close
    ys.append(ends[-1][0] + 90)
    hs.append(levels[-1] + (levels[-1] - levels[-2]) * 2)
    edge = PchipInterpolator(ys, hs, extrapolate=True)
    grow = edge.derivative()
    lean = PchipInterpolator([e[0] for e in ends], [np.clip(e[1], -2.2, 2.2) for e in ends], extrapolate=True)
    x, y = np.arange(EDGE, FAR + 1, 3.0), np.arange(-20, 1021, 3.0)
    X, Y = np.meshgrid(x, y)
    away = X - EDGE
    side = lambda yy: np.clip(yy, ends[0][0], ends[-1][0])
    near = edge(Y - lean(side(Y)) * away * np.exp(-away / 260))      # follow each line on along its slope
    soft = np.clip(away / 70, 0, 1)
    near = near * (1 - soft) + gaussian_filter(near, (16, 5)) * soft
    hills = [(1010, 110, 150, 9), (1240, 60, 170, -11), (1120, 330, 150, 12), (1330, 330, 130, 7), (1010, 470, 120, 7), (1235, 560, 170, -13), (1040, 700, 140, -9), (1330, 800, 160, 9), (1130, 900, 170, -12),
             (1500, 150, 160, 10), (1460, 470, 140, 9), (1660, 330, 160, -11), (1530, 700, 150, -10), (1700, 640, 150, 8), (1490, 930, 150, 10), (1690, 900, 150, -9)]
    sea = -3 + sum(h * np.exp(-(((X - a) / r) ** 2 + ((Y - b) / (r * 0.86)) ** 2)) for a, b, r, h in hills)
    t = np.clip((away - 12) / 250, 0, 1)
    depth = near + (sea - near) * t * t * (3 - 2 * t)
    depth += 0.45 * np.exp(-(((X - 1006) / 60) ** 2 + ((Y - 568) / 60) ** 2))      # moves a saddle off a level, or two lines would touch there
    calm = np.clip(away / 60, 0, 1)
    depth = depth * (1 - calm) + gaussian_filter(depth, 7) * calm
    draw = contour_generator(x, y, depth)
    kinds = {"minor": "", "major": ""}
    for level in range(math.floor(depth.min()), math.ceil(depth.max()) + 1):
        for line in draw.lines(level + 1e-6):
            if len(line) > 6:
                line = LineString(line).simplify(0.14)
                if line.length > (90 if line.is_ring else 26):      # no specks on the hilltops
                    kinds["major" if level % 5 == 0 else "minor"] += path(list(line.coords))
    svg = f'<svg class="bathymetry bathymetry-more" viewBox="0 0 {FAR} 1000">\n' + "\n".join(
        f'          <path class="contour-{k}" fill="none" stroke-width="{w}" vector-effect="non-scaling-stroke" d="{kinds[k]}"/>' for k, w in (("minor", 1), ("major", 1.25))) + "\n        </svg>"
    write("airov.html", "airov", svg)
    print("  levels at the edge:", levels)


DRAW = {"arah": arah, "airov": airov}
if __name__ == "__main__":
    for key in sys.argv[1:] or list(DRAW):
        DRAW[key]()
