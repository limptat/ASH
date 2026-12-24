#!/usr/bin/env python3
"""Copy the graphic behind each product's login page into the header of its page on the ASH website.

Run it after a login graphic changes, from anywhere:

    python3 website/build/sync-logins.py            the product folders sit next to ASH
    python3 website/build/sync-logins.py <folder>   they are somewhere else

It copies the drawings of ARAH (the city and its routes), AIROV (the contours and the ship) and Smart GeoRisk (the
relief) from <product>/platform/login.html into the "login graphic" blocks of arah.html,
airov.html and sgr.html. SeabedAI's floor has no drawing to copy: code draws all of it.

The code and the styles that move the graphics are not copied, because the headers need small changes to them (see the top
of each assets/js/scene-*.js). When they change on a login page, this script says so. Bring the change over by hand,
then run the script with --accept to record it as done.

It only reads the product folders. It changes those three pages and build/logins.json, nothing else.
Afterwards run block-data.py, so the block on the home page matches.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
ROOT = Path(args[0]).expanduser() if args else SITE.parent.parent
RECORD = SITE / "build" / "logins.json"

# key: (folder, where the animation code starts and ends in login.js, where the graphic's styles start and end in styles.css)
PRODUCTS = {
    "arah": ("arah", "(function city()", "const LABELS", "/* ── Login: the city", "/* Touch screens"),
    "airov": ("airov", "/* ── Sonar contacts", None, "/* Login: the depth gradient", "/* Touch screens"),
    "seabedai": ("seabedAI", "(function floor()", "/* ── The way in", "/* ── Login: the seabed floor", "/* ── Dashboard"),
    "sgr": ("SmartGeoRisk", "(function glints()", "const LABELS", "/* ── Login: the seabed relief", "/* Touch screens"),
}


def one(pattern, text, what):
    found = re.search(pattern, text, re.S)
    if not found:
        sys.exit(f"Could not find {what}. The login page may have a new structure; nothing was changed.")
    return found.group(0)


def lay_out(svg):
    """Leave the placing to .scene > svg in src/styles.css, and drop the notes and the indent."""
    svg = re.sub(r"<!--.*?-->\s*", "", svg, flags=re.S)
    svg = re.sub(r' (?:aria-hidden|focusable|preserveAspectRatio|data-z0|data-yh|data-yn)="[^"]*"', "", svg)
    svg = re.sub(r'class="(roads-live|roads|bathymetry|relief)\b[^"]*"', r'class="\1"', svg)
    return re.sub(r"\n\s*", "\n          ", re.sub(r"\s*\n\s*(viewBox=)", r" \1", svg)).strip()


def graphic(key, page):
    if key == "arah":
        data = one(r'<script type="application/json" id="roads-data">.*?</script>', page, "ARAH's routes")
        return [lay_out(one(r'<svg class="roads .*?</svg>', page, "ARAH's city")),
                lay_out(one(r'<svg class="roads-live .*?</svg>', page, "ARAH's moving layer")), data]
    if key == "airov":
        ship = one(r'<symbol id="sonar-vehicle".*?</symbol>', page, "AIROV's ship")
        return [lay_out(one(r'<svg class="bathymetry .*?</svg>', page, "AIROV's contours")),
                f'<svg class="hidden">{ship}</svg>']
    return [lay_out(one(r'<svg class="relief .*?</svg>', page, "Smart GeoRisk's relief"))]


def part(text, start, end, what):
    i = text.find(start)
    if i < 0:
        sys.exit(f"Could not find {what} ({start}). Nothing was changed.")
    j = text.find(end, i) if end else -1
    return text[i:j if j > 0 else None]


known = json.loads(RECORD.read_text()) if RECORD.exists() else {}
now, notes = {}, []
for key, (folder, start, end, styles, styles_end) in PRODUCTS.items():
    base = ROOT / folder / "platform"
    page, code, css = ((base / f).read_text() for f in ("login.html", "assets/js/login.js", "src/styles.css"))
    if key != "seabedai":
        block = re.compile(rf"(<!-- ▼ login graphic: {key} -->).*?(\n\s*<!-- ▲ login graphic: {key} -->)", re.S)
        new = "".join("\n          " + g for g in graphic(key, page))
        file = SITE / f"{key}.html"
        old = file.read_text()
        fresh = block.sub(lambda m: m.group(1) + new + m.group(2), old)
        notes.append(f"{folder}: drawing {'updated' if fresh != old else 'already the same'}")
        file.write_text(fresh)
    now[key] = {
        "code": hashlib.sha256(part(code, start, end, f"{folder}'s animation").encode()).hexdigest()[:16],
        "styles": hashlib.sha256(part(css, styles, styles_end, f"{folder}'s styles").encode()).hexdigest()[:16],
    }
    for what, where in (("code", "assets/js/login.js"), ("styles", "src/styles.css")):
        if key in known and known[key][what] != now[key][what]:
            notes.append(f"{folder}: the animation {what} changed in {where}. Bring it over by hand, then run with --accept.")

if not known or "--accept" in sys.argv:
    RECORD.write_text(json.dumps(now, indent=2) + "\n")
print("\n".join(notes))
