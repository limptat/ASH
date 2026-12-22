#!/usr/bin/env python3
"""Take the stills in the Products menu: assets/img/menu-*.webp, one per product and colour mode.

    python3 website/build/shoot-menu.py

Each is a photo of the moving graphic in the header of that product's page. Run it after sync-logins.py. It needs
Playwright with Chromium (pip install playwright pillow; playwright install chromium).
"""
import io
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parent.parent
W, H = 800, 440                         # twice the size of a tile's picture on a 1440px screen
# page: (colour modes, left edge of the photo in the header, how long the graphic runs first, in ms)
SHOTS = {"arah": (("light", "dark"), 170, 2500), "airov": (("light", "dark"), 40, 4300), "seabedai": (("dark",), 60, 7000), "sgr": (("dark",), 60, 6600)}

with sync_playwright() as p:
    browser = p.chromium.launch()
    for key, (modes, left, wait) in SHOTS.items():
        for mode in modes:
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.add_init_script(f"localStorage.setItem('ash.colorMode', '{mode}')")
            page.goto((SITE / f"{key}.html").as_uri())
            page.wait_for_timeout(wait)
            top = page.locator(".band").bounding_box()["y"] + page.locator(".site-header").bounding_box()["height"]
            shot = Image.open(io.BytesIO(page.screenshot(clip={"x": left, "y": top, "width": W, "height": H}))).convert("RGB")
            name = f"menu-{key}{'-dark' if mode == 'dark' and len(modes) > 1 else ''}.webp"
            shot.save(SITE / "assets/img" / name, quality=80, method=6)
            print(name, round((SITE / "assets/img" / name).stat().st_size / 1024), "KB")
            page.close()
    browser.close()
