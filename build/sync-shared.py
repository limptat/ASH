#!/usr/bin/env python3
"""Copy the site header and footer from index.html into the other pages.

    python3 website/build/sync-shared.py

Every page has the same header (with its menus) and footer. Change them in index.html, then run this. It points their
links at the home page and marks which page you are on; it changes nothing else in those pages.
"""
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
PRODUCTS = ["arah.html", "airov.html", "seabedai.html", "sgr.html"]
PAGES = PRODUCTS + ["about.html"]
home = (SITE / "index.html").read_text()

for name in PAGES:
    page = (SITE / name).read_text()
    for part in ("app-site-header", "app-site-footer"):
        block = re.compile(rf"<!-- ▼ {part} -->.*?<!-- ▲ {part} -->", re.S)
        new = block.search(home).group(0)
        new = new.replace(' aria-current="page"', "").replace('href="#top"', 'href="index.html"').replace('href="#', 'href="index.html#')
        if part == "app-site-header":
            new = new.replace(f'href="{name}"', f'href="{name}" aria-current="page"')
            if name in PRODUCTS:
                new = new.replace('data-opens="products-menu"', 'aria-current="true" data-opens="products-menu"')
        page, n = block.subn(lambda m: new, page)
        if n != 1:
            raise SystemExit(f"{name}: expected one {part}, found {n}. Nothing was changed in this page.")
    (SITE / name).write_text(page)
    print(f"{name}: header and footer are the same as in index.html")
