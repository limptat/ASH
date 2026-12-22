#!/usr/bin/env python3
"""Draw the "raw survey data to a decision" picture, for the home page and two product pages.

    python3 website/build/draw-steps.py

One seabed profile runs through three panels: the raw survey (every sonar trace), the same traces with the layers
picked and one find approved, and the finished ground with its risk along the seabed and a rig anchored clear of the
gas. It writes the three drawings into the "steps: …" blocks of index.html, seabedai.html and sgr.html; colours are the .step-* classes in
src/styles.css, so light and dark mode need one drawing only.
"""
import math
import random
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "seabedai.html", "sgr.html"]
W, H = 400, 300
rnd = random.Random(12)


def seabed(x): return 92 + 13 * math.sin(x / 118 + 0.4) + 6 * math.sin(x / 47 + 1.2) + x * 0.012
def layer(x): return 176 + 17 * math.sin(x / 150 + 2.1) + 7 * math.sin(x / 61) - 0.006 * x
def deep(x): return 244 + 12 * math.sin(x / 170 + 0.9) + 5 * math.sin(x / 73 + 2)


def gas(x, centre): return max(0.0, 1 - ((x - centre) / 62) ** 2)      # a pocket of gas under the layer: how bright, 0..1


def path(points): return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in points)


def traces(x0, centre):
    out = []
    for x in range(x0 + 5, x0 + W, 10):
        ph, pts = rnd.random() * 6.28, []
        y = 34.0
        while y <= H - 4:
            a = 0.9 + 1.5 * rnd.random()
            for at, amp, width in ((seabed(x), 7.5, 5), (layer(x), 4.6 + 5 * gas(x, centre), 6), (deep(x), 3.6, 7)):
                a += amp * math.exp(-(((y - at) / width) ** 2))
            if y < seabed(x) - 9: a *= 0.25
            pts.append((x - x0 + a * math.sin(y * 0.95 + ph * 0.25), y)); y += 3.2
        out.append(path(pts))
    return "".join(out)


def curve(f, x0, a=0, b=W, step=8): return [(x - x0, f(x)) for x in range(x0 + a, x0 + b + 1, step)]
def fill(f, x0, g=None): return path(curve(f, x0) + ([(x, y) for x, y in reversed(curve(g, x0))] if g else [(W, H), (0, H)])) + "Z"


def svg(body, label): return f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{label}">\n{body}\n          </svg>'


def acquire():
    return svg(f'            <path class="step-trace" d="{traces(0, -400)}"/>', "Raw sonar traces over the seabed")


def interpret():
    x0, c = W, W + 205
    y = layer(c)
    ticks = "".join(f'<circle cx="{x - x0}" cy="{f(x):.1f}" r="2.6"/>' for f in (seabed, layer) for x in range(x0 + 20, x0 + W, 45))
    return svg("\n".join([
        f'            <path class="step-trace step-trace-read" d="{traces(x0, c)}"/>',
        f'            <path class="step-pick" d="{path(curve(seabed, x0))}{path(curve(layer, x0))}{path(curve(deep, x0))}"/><g class="step-dot">{ticks}</g>',
        f'            <rect class="step-find" x="{c - x0 - 70}" y="{y - 21:.0f}" width="140" height="46" rx="6"/>',
        f'            <g class="step-ok" transform="translate({c - x0 + 70} {y - 21:.0f})"><circle r="12"/><path d="M-5 .4l3.4 3.6 6.4-7.4"/></g>',
        f'            <text class="step-text" x="{c - x0 - 70}" y="{y + 44:.0f}">Shallow gas, approved</text>',
    ]), "The same traces with the layers picked, and a pocket of shallow gas found and approved")


def decide():
    x0, c, rig = 2 * W, 2 * W + 118, 2 * W + 268
    y = layer(c)
    pocket = [(x - x0, layer(x) - 1) for x in range(c - 62, c + 63, 4)] + [(x - x0, layer(x) + 17 * math.sqrt(gas(x, c))) for x in range(c + 62, c - 63, -4)]
    sea = 40
    rx = rig - x0
    lines = "".join(f"M{rx + s * 15} {sea + 4}Q{rx + s * 34} {seabed(rig + s * d) - 4:.1f} {rx + s * d} {seabed(rig + s * d):.1f}" for s, d in ((-1, 74), (-1, 52), (1, 74), (1, 52)))
    ends = "".join(f'<circle cx="{rx + d}" cy="{seabed(rig + d):.1f}" r="3.4"/>' for d in (-74, -52, 52, 74))
    return svg("\n".join([
        f'            <path class="step-water" d="{path([(0, sea), (W, sea)] + list(reversed(curve(seabed, x0))))}Z"/>',
        f'            <path class="step-sand" d="{fill(seabed, x0, layer)}"/><path class="step-clay" d="{fill(layer, x0, deep)}"/><path class="step-rock" d="{fill(deep, x0)}"/>',
        f'            <path class="step-gas" d="{path(pocket)}Z"/>',
        f'            <path class="step-risk step-risk-high" d="{path(curve(seabed, x0, 48, 188, 7))}"/><path class="step-risk step-risk-mid" d="{path(curve(seabed, x0, 0, 48))}"/><path class="step-risk step-risk-low" d="{path(curve(seabed, x0, 188, 400, 4))}"/>',
        f'            <path class="step-line" d="{lines}"/><g class="step-anchor">{ends}</g>',
        f'            <g class="step-rig"><path d="M{rx - 21} {sea - 5}h42v7h-42zM{rx - 15} {sea + 2}h6v8h-6zM{rx + 9} {sea + 2}h6v8h-6z"/><path d="M{rx - 7} {sea - 5}l5-24h4l5 24z"/></g>',
        f'            <text class="step-text step-on" x="{c - x0}" y="{y + 34:.0f}" text-anchor="middle">High risk</text><text class="step-text step-on" x="{rx}" y="{seabed(rig) + 27:.0f}" text-anchor="middle">Clear to anchor</text>',
    ]), "The finished ground: high risk over the gas, and a rig anchored on clear seabed")


drawings = {"acquire": acquire(), "interpret": interpret(), "decide": decide()}
for file in PAGES:                      # the home page has all three; SeabedAI's page the first two, Smart GeoRisk's the last
    page = (SITE / file).read_text()
    for key, drawing in drawings.items():
        page = re.sub(rf"(<!-- ▼ steps: {key} -->).*?(\s*<!-- ▲ steps: {key} -->)", lambda m: m.group(1) + "\n          " + drawing + m.group(2), page, flags=re.S)
    (SITE / file).write_text(page)
    print(f"{file}: the drawings are in place")
