"""Draws the picture each page shows when its link is shared, and the README picture. Needs playwright and a running site: python web/share.py http://localhost:8000"""
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from web import brand  # noqa: E402
from web.app import PAGES  # noqa: E402

CARD = """<!doctype html><html dir="{dir}" lang="{lang}"><link rel="stylesheet" href="/static/style.css"><style>.c {{ position: relative; width: 1200px; height: 630px; padding: 70px 80px; overflow: hidden; background: #091723; }}
.c b {{ font-size: 36px; font-weight: 800; }} .c h1 {{ position: absolute; inset-inline: 80px 480px; top: 180px; font-size: {size}px; max-width: none; }} .c p {{ position: absolute; inset-inline: 80px 480px; bottom: 66px; margin: 0; font-size: 32px; line-height: 1.45; color: #b4c2cc; }}
.c svg {{ position: absolute; inset-inline-end: -60px; top: 130px; width: 540px; }}</style><div class="c"><b>Shadow Twin</b><h1>{name}</h1><p>{say}</p>{mark}</div></html>"""

if __name__ == "__main__":
    out = Path(__file__).parent / "static" / "share"
    out.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        page.goto(sys.argv[1] + "/about")
        save = lambda path: Image.open(io.BytesIO(page.screenshot())).convert("RGB").quantize(64, dither=Image.Dither.NONE).save(path, optimize=True)  # noqa: E731
        for template, title, title_ar, say, say_ar in PAGES.values():
            for end, name, line in (("", title if template != "home" else "Rebuild old software without reading it", say), ("-ar", title_ar if template != "home" else "أعد بناء البرامج القديمة دون قراءتها", say_ar)):
                drawn = brand.moving(apart=14).replace('class="cl" cx="50"', 'class="cl" cx="36"').replace('class="cr" cx="50"', 'class="cr" cx="64"')
                page.set_content(CARD.format(dir="rtl" if end else "ltr", lang="ar" if end else "en", name=name, say=line, mark=drawn, size=82 if len(name) < 22 else 64))
                page.evaluate("document.fonts.ready")
                page.wait_for_timeout(60)
                save(out / f"{template}{end}.png")
        wide = browser.new_page(viewport={"width": 1400, "height": 860}, reduced_motion="reduce")
        wide.goto(sys.argv[1])
        wide.wait_for_timeout(1500)
        wide.screenshot(path=Path(__file__).parent.parent / "docs" / "website.png")
