#!/usr/bin/env python3
"""Make the drawings for the four cards on the home page: assets/js/soundings-data.js.

    python3 website/build/soundings-data.py

Each card shows a part of its product's login graphic. This takes the drawings from arah.html, airov.html and sgr.html, leaves
out what lies outside the card, and writes them to one file. soundings.js loads it when the cards come near the screen, so the
home page itself stays light. SeabedAI needs no drawing: its floor is drawn by code. Run it after sync-logins.py.
"""
import json
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
# The part of each drawing a card can show, in the drawing's own units: left, top, right, bottom. The place and the size of the
# drawing in its card are in src/styles.css (.tile .scene-arah and so on). If you move it there, move it here too.
SHOWN = {"arah": (110, 190, 540, 700), "airov": (110, 0, 740, 720), "sgr": (440, 180, 1130, 960)}


def graphic(name):
    page = (SITE / f"{name}.html").read_text(encoding="utf-8")
    return re.search(rf"<!-- ▼ login graphic: {name} -->(.*?)<!-- ▲ login graphic: {name} -->", page, re.S).group(1)


def tidy(markup): return re.sub(r"\s*\n\s*", "\n", markup).strip()


def pieces(d):
    """Each M… of a path, with the box around it."""
    for text in re.findall(r"M[^M]*", d):
        x = y = 0.0
        xs, ys = [], []
        for c, args in re.findall(r"([MLHVCZmlhvcz])([^MLHVCZmlhvcz]*)", text):
            n = [float(v) for v in re.findall(r"-?\d*\.?\d+", args)]
            if c in "Zz":
                continue
            if c in "Hh":
                x = n[-1] if c == "H" else x + sum(n); xs.append(x); ys.append(y); continue
            if c in "Vv":
                y = n[-1] if c == "V" else y + sum(n); xs.append(x); ys.append(y); continue
            step = 6 if c in "Cc" else 2
            for i in range(0, len(n) - step + 1, step):
                pts = [(n[i + j], n[i + j + 1]) for j in range(0, step, 2)]
                if c in "mlc":
                    pts = [(x + a, y + b) for a, b in pts]
                xs += [p[0] for p in pts]; ys += [p[1] for p in pts]
                x, y = pts[-1]
        yield text.strip(), (min(xs), min(ys), max(xs), max(ys))


def crop(markup, box):
    """Leave out the pieces of every path that lie outside the box, and the paths that then have nothing left."""
    def cut(m):
        d = "".join(t for t, b in pieces(m.group(2)) if b[2] > box[0] and b[0] < box[2] and b[3] > box[1] and b[1] < box[3])
        return f"{m.group(1)}{d}{m.group(3)}" if d else ""
    return re.sub(r'(<path[^>]*? d=")([^"]*)("[^>]*>)', cut, markup)


def arah():
    box, markup = SHOWN["arah"], graphic("arah")
    data = json.loads(re.search(r'id="roads-data">(.*?)</script>', markup, re.S).group(1))
    Z0, YH, YN = (data["proj"][k] for k in ("Z0", "YH", "YN"))
    def seen(line):                                            # does this line on the map come through the box?
        for (ax, az), (bx, bz) in zip(line, line[1:]):
            for t in range(11):
                x, z = ax + (bx - ax) * t / 10, az + (bz - az) * t / 10
                s = Z0 / (z + Z0)
                if box[0] < 500 + x * s < box[2] and box[1] < YH + (YN - YH) * s < box[3]:
                    return True
        return False
    data["routes"] = [r for r in data["routes"] if seen(r)]
    data["traffic"] = [t for t in data["traffic"] if seen(t["p"])]
    data.pop("port", None)                                     # the harbour lies further back than a card shows
    markup = re.sub(r'(id="roads-data">).*?(</script>)', lambda m: m.group(1) + json.dumps(data, separators=(",", ":")) + m.group(2), markup, flags=re.S)
    return tidy(crop(markup, box))


def airov():
    drawing = re.sub(r'<svg class="bathymetry".*?</svg>', lambda m: crop(m.group(0), SHOWN["airov"]), graphic("airov"), flags=re.S)   # not the ship's symbol
    contacts = [("var(--ping-x)", "var(--ping-y)", 0.9), ("20%", "72%", 0.95), ("74%", "24%", 0.7), ("70%", "80%", 1.1),
                ("26%", "20%", 0.65), ("78%", "52%", 0.9), ("14%", "46%", 0.8), ("44%", "88%", 1.1)]
    dots = "\n".join(f'<span class="sonar-dot" data-sonar-contact style="--x: {x}; --y: {y}; --s: {s}"></span>' for x, y, s in contacts)
    return tidy(f'<span class="contours">{drawing}</span><span class="sonar-field">'
                f'<span class="sonar-sweep"><span></span><span></span></span>\n{dots}</span>')


def sgr():
    """Only the profiles that show, and only the stretch that shows. soundings.js adds the ground under each (.occlude)."""
    left, top, right, bottom = SHOWN["sgr"]
    lines = []
    for d, style in re.findall(r'<path class="profile" d="M([^"]*)"([^>]*?)/>', graphic("sgr")):
        n = [float(v) for v in re.findall(r"-?[\d.]+", d)]
        pts = list(zip(n[::2], n[1::2]))
        first = max(0, next(i for i, p in enumerate(pts) if p[0] > left) - 1)
        last = next((i for i, p in enumerate(pts) if p[0] > right), len(pts) - 1)
        pts = pts[first:last + 1]
        if max(p[1] for p in pts) > top and min(p[1] for p in pts) < bottom:
            lines.append((pts, style))
    paths = [f'<path class="profile" d="M{" ".join(f"{x:g} {y:g}" for x, y in pts)}"' + re.sub(r"--k: \d+", f"--k: {k}", style) + "/>"
             for k, (pts, style) in enumerate(lines)]
    return '<svg class="relief" viewBox="0 0 1000 1000">\n' + "\n".join(paths) + "\n</svg>"


drawings = {"arah": arah(), "airov": airov(), "sgr": sgr()}
out = SITE / "assets/js/soundings-data.js"
out.write_text("/* Made by build/soundings-data.py from the login graphics in arah.html, airov.html and sgr.html. Don't edit it by hand. */\n"
               f"(window.ASH ||= {{}}).soundings = {json.dumps(drawings, ensure_ascii=False, separators=(',', ':'))};\n", encoding="utf-8")
print(f"{out.relative_to(SITE)}: {out.stat().st_size / 1024:.0f} KB (" + ", ".join(f"{k} {len(v) / 1024:.0f}" for k, v in drawings.items()) + ")")
