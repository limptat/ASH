#!/usr/bin/env python3
"""Draw the four pictures of the platforms on the home page, one for each, as one set.

Not in use: the home page now shows the login graphics themselves (build/soundings-data.py). Kept for its drawings.

    python3 website/build/draw-platforms.py

  arah       a street map from above: a route that goes round the traffic, to a pin with the time of arrival
  airov      a section of the sea: the ROV on its line, the ship, and the live signal by satellite to the engineers on land
  seabedai   one survey line: the raw traces on the left; read, picked and approved on the right
  sgr        the ground under the sea: a pocket of gas with high risk over it, and a rig anchored on clear seabed

It writes them into the "platform: …" blocks of index.html. The colours are the .step-*, .pic-* and .map-* classes in src/styles.css,
so light and dark mode need one drawing only.
"""
import math
import random
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
W, H = 480, 230


def path(points): return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in points)
def svg(body, label): return f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{label}">\n            {body}\n          </svg>'


# ── ARAH ─────────────────────────────────────────────────────────────────────
def arah():
    symbol = re.findall(r' d="([^"]*)"', re.sub(r"<metadata.*?</metadata>", "", (SITE / "assets/img/arah-symbol.svg").read_text(), flags=re.S))
    grid_v = [("M52 -5L64 235", 7), ("M128 -5L138 235", 11), ("M214 -5L214 235", 7), ("M296 -5L288 235", 11), ("M372 -5L360 235", 7), ("M446 -5L432 235", 7)]
    grid_h = [("M-5 34L485 26", 7), ("M-5 86L485 84", 11), ("M-5 190L485 200", 11)]
    minor = "M92 -5L100 88M172 -5V86M252 -5V85M332 -5L329 84M410 -5L404 84M-5 60L485 56M100 184V235M176 186V235M250 190V235M325 195L322 235M398 198L392 235M-5 214L485 222"
    river = "M-10 150C60 118 130 128 200 142S350 164 490 122"
    route = "M100 212L136.8 210L136 188L132 87L214 85.4L214 31L294.6 29L292.4 84.4L369 84.2L365.8 138"
    slow = "M214 85.4L292.4 84.4"
    pin = f'<g class="map-pin" transform="translate(365.6 142)"><path d="M0 0C-4 -7 -17 -16 -17 -29a17 17 0 1 1 34 0C17 -16 4 -7 0 0Z"/><circle cx="0" cy="-29" r="13"/>' \
          + "".join(f'<path class="map-pin-{i}" d="{d}" transform="translate(0 -29) scale(.439) translate(-21 -21.1)"/>' for i, d in enumerate(symbol)) + "</g>"
    chip = '<g class="map-chip" transform="translate(390 98)"><rect width="78" height="28" rx="8"/><text x="39" y="18.6" text-anchor="middle">09:42</text></g>'
    return svg("\n            ".join([
        f'<path class="map-park" d="M144 92H208V126C186 118 164 118 142 124ZM300 150L356 152L357 190L296 188Z"/>',
        f'<path class="map-street map-minor" d="{minor}"/>',
        f'<path class="map-river" d="{river}"/>',
        "".join(f'<path class="map-street" d="{d}" stroke-width="{w}"/>' for d, w in grid_h + grid_v),
        f'<path class="map-slow" d="{slow}"/>',
        f'<path class="map-route-edge" d="{route}"/><path class="map-route" d="{route}"/>',
        '<g class="map-here"><circle cx="100" cy="212" r="6"/></g>',
        '<path class="map-arrow" d="M0 -11L8.5 9L0 4.4L-8.5 9Z" transform="translate(133.6 128) rotate(-2)"/>',
        pin, chip,
    ]), "A street map: a route goes round the slow traffic to a pin, with the time of arrival")


# ── AIROV ────────────────────────────────────────────────────────────────────
def airov():
    sea = 96
    def bed(x): return 201 + 3 * math.sin(x / 40 + 1) + 2.5 * math.sin(x / 17)
    wave = f"M0 {sea}" + "".join("q12 -5 24 0t24 0" for _ in range(8)) + f"H480V230H0Z"
    ground = path([(x, bed(x)) for x in range(0, 361, 10)]) + f"L406 {sea - 5}H480V230H0Z"
    up, down = "M150 66C180 30 214 22 252 27", "M300 28C350 28 390 34 432 44"
    return svg("\n            ".join([
        f'<path class="step-water" d="{wave}"/>',
        f'<path class="step-sand" d="{ground}"/>',
        '<path class="pic-pipe" d="M0 201C60 199 110 203 160 201S260 199 330 203"/>',
        f'<g class="pic-path"><path d="{up}"/><path d="{down}"/><path d="M108 158C140 150 150 128 152 102"/></g><g class="pic-move"><path d="{up}"/><path d="{down}"/><path d="M108 158C140 150 150 128 152 102"/></g>',
        '<path class="pic-beam" d="M62 165L14 176V200L40 199Z"/>',
        '<g class="pic-rov" transform="translate(34 -22) scale(1)"><rect x="26" y="176" width="54" height="14" rx="4"/><path d="M31 190v17h44v-17M27 207h52M44 190v17M62 190v17"/><circle cx="30" cy="199" r="3.6"/></g>',
        f'<g class="pic-ship" transform="translate(-160 -14)"><path d="M262 104H394L377 128H277Z"/><path d="M282 104V84H326V104ZM290 84V70H314V84Z"/><path class="pic-thin" d="M310 70V80M356 104L380 80"/></g>',
        '<g class="pic-sat" transform="translate(-355 -14)"><rect x="619" y="30" width="24" height="22" rx="3"/><path d="M590 34H614V48H590ZM648 34H672V48H648ZM602 34V48M660 34V48M614 41H619M643 41H648"/><path d="M631 52V60M623 62Q631 70 639 62"/></g>',
        f'<g class="pic-hq" transform="translate(-538 -30)"><path d="M968 122V86H1000V122ZM966 122V72H1002V122Z"/><path class="pic-win" d="M974 84H994M974 95H994M974 106H994"/></g>',
        '<g class="pic-live" transform="translate(14 14)"><rect width="66" height="28" rx="8"/><circle cx="16" cy="14" r="4.5"/><text x="28" y="18.8">Live</text></g>',
    ]), "An ROV inspects a pipeline. Its ship sends the live picture by satellite to the engineers on land")


# ── SeabedAI and Smart GeoRisk: one seabed ───────────────────────────────────
def seabed(x): return 74 + 10 * math.sin(x / 118 + 0.4) + 5 * math.sin(x / 47 + 1.2) + x * 0.01
def layer(x): return 138 + 13 * math.sin(x / 150 + 2.1) + 5 * math.sin(x / 61) - 0.006 * x
def deep(x): return 194 + 9 * math.sin(x / 170 + 0.9) + 4 * math.sin(x / 73 + 2)
def gas(x, c, r=66): return max(0.0, 1 - ((x - c) / r) ** 2)
def curve(f, a=0, b=W, step=8): return [(x, f(x)) for x in range(a, b + 1, step)]


def seabedai():
    rnd, cut, c = random.Random(12), 170, 318
    raw, read = [], []
    for x in range(5, W, 10):
        ph, pts, y = rnd.random() * 6.28, [], 26.0
        while y <= H - 4:
            a = 0.9 + 1.5 * rnd.random()
            for at, amp, width in ((seabed(x), 7.5, 5), (layer(x), 4.6 + 5 * gas(x, c), 6), (deep(x), 3.6, 7)):
                a += amp * math.exp(-(((y - at) / width) ** 2))
            if y < seabed(x) - 9: a *= 0.25
            pts.append((x + a * math.sin(y * 0.95 + ph * 0.25), y)); y += 3.2
        (raw if x < cut else read).append(path(pts))
    dots = "".join(f'<circle cx="{x}" cy="{f(x):.1f}" r="2.6"/>' for f in (seabed, layer) for x in range(cut + 22, W, 45))
    y = layer(c)
    return svg("\n            ".join([
        f'<path class="step-trace" d="{"".join(raw)}"/><path class="step-trace step-trace-read" d="{"".join(read)}"/>',
        f'<path class="step-scan" d="M{cut} 12V{H - 4}"/>',
        f'<path class="step-pick" d="{path(curve(seabed, cut))}{path(curve(layer, cut))}{path(curve(deep, cut))}"/><g class="step-dot">{dots}</g>',
        f'<rect class="step-find" x="{c - 72}" y="{y - 20:.0f}" width="144" height="42" rx="6"/>',
        f'<g class="step-ok" transform="translate({c + 72} {y - 20:.0f})"><circle r="12"/><path d="M-5 .4l3.4 3.6 6.4-7.4"/></g>',
        f'<text class="step-text" x="{c - 72}" y="{y + 40:.0f}">Shallow gas, approved</text>',
    ]), "One survey line: raw sonar traces, then the same traces with the layers picked and a pocket of gas found and approved")


def sgr():
    c, rx, sea = 142, 334, 40
    pocket = [(x, layer(x) - 1) for x in range(c - 66, c + 67, 4)] + [(x, layer(x) + 17 * math.sqrt(gas(x, c))) for x in range(c + 64, c - 67, -4)]
    fill = lambda f, g=None: path(curve(f) + (list(reversed(curve(g))) if g else [(W, H), (0, H)])) + "Z"
    legs = ((-1, 96), (-1, 68), (1, 96), (1, 68))
    lines = "".join(f"M{rx + s * 16} {sea + 4}Q{rx + s * 40} {seabed(rx + s * d) - 3:.1f} {rx + s * d} {seabed(rx + s * d):.1f}" for s, d in legs)
    ends = "".join(f'<circle cx="{rx + s * d}" cy="{seabed(rx + s * d):.1f}" r="3.4"/>' for s, d in legs)
    return svg("\n            ".join([
        f'<path class="step-water" d="{path([(0, sea), (W, sea)] + list(reversed(curve(seabed))))}Z"/>',
        f'<path class="step-sand" d="{fill(seabed, layer)}"/><path class="step-clay" d="{fill(layer, deep)}"/><path class="step-rock" d="{fill(deep)}"/><path class="step-gas" d="{path(pocket)}Z"/>',
        f'<path class="step-risk step-risk-high" d="{path(curve(seabed, 64, 220, 6))}"/><path class="step-risk step-risk-mid" d="{path(curve(seabed, 0, 64))}"/><path class="step-risk step-risk-low" d="{path(curve(seabed, 220, W, 4))}"/>',
        f'<path class="step-line" d="{lines}"/><g class="step-anchor">{ends}</g>',
        f'<g class="step-rig"><path d="M{rx - 23} {sea - 5}h46v7h-46zM{rx - 16} {sea + 2}h6v8h-6zM{rx + 10} {sea + 2}h6v8h-6z"/><path d="M{rx - 7} {sea - 5}l5-24h4l5 24z"/></g>',
        f'<text class="step-text step-on" x="{c}" y="{seabed(c) + 30:.0f}" text-anchor="middle">High risk</text><text class="step-text step-on" x="{rx}" y="{seabed(rx) + 28:.0f}" text-anchor="middle">Clear to anchor</text>',
    ]), "The ground under the sea: high risk over a pocket of gas, and a rig anchored on clear seabed")


if __name__ == "__main__":
    page = (SITE / "index.html").read_text(encoding="utf-8")
    for key, draw in (("arah", arah), ("airov", airov), ("seabedai", seabedai), ("sgr", sgr)):
        page, n = re.subn(rf"(<!-- ▼ platform: {key} -->).*?(<!-- ▲ platform: {key} -->)", lambda m: m.group(1) + draw() + m.group(2), page, flags=re.S)
        if n != 1:
            raise SystemExit(f"index.html: no 'platform: {key}' block")
    (SITE / "index.html").write_text(page, encoding="utf-8")
    print("index.html: the four drawings are in place")
