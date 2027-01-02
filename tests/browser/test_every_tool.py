"""Opens the site in a real browser and uses every tool, in both languages, before an update may go live."""
import os
import subprocess
import sys
import time
import urllib.request

import pytest

sync = pytest.importorskip("playwright.sync_api")
from web.app import PAGES, PLAY, TOOLS  # noqa: E402

SITE = "http://127.0.0.1:8765"


@pytest.fixture(scope="module")
def browser():
    server = subprocess.Popen([sys.executable, "-m", "uvicorn", "web.app:app", "--port", "8765", "--log-level", "error"])
    for _ in range(60):
        try:
            urllib.request.urlopen(f"{SITE}/health")
            break
        except OSError:
            time.sleep(0.5)
    with sync.sync_playwright() as p:
        yield p.chromium.launch()
    server.terminate()


def opened(browser, path, wrong, **more):
    page = browser.new_context(reduced_motion="reduce", **{"viewport": {"width": 1280, "height": 900}, **more}).new_page()
    page.on("pageerror", lambda e: wrong.append(f"{path}: {e}"))
    page.on("console", lambda m: wrong.append(f"{path}: {m.text}") if m.type == "error" else None)
    page.goto(f"{SITE}{path}")
    return page


def use(page, name, arabic):
    see = lambda id_, *words: sync.expect(page.locator(id_)).to_contain_text(words[1] if arabic else words[0], timeout=15_000)  # noqa: E731
    if name == "":
        see("#verdict", "They agree", "متفقان")
        page.click("#odd")
        see("#verdict", "They differ", "يختلفان")
    elif name == "demo":
        page.click(".script summary")
        see(".script", "Shadow Twin finds out", "Shadow Twin finds out")
        assert page.evaluate("document.querySelector('video').src").split("?")[0].endswith("demo.mp4")
    elif name == "watch":
        page.click("#probe")
        see("#say1", "5 jumps", "5 قفزات")
        page.click("#forty")
        see("#say4", "of 40", "من 40")
    elif name == "code":
        page.click('[data-rule="6"]')
        assert page.locator("#both .lit").count() == 2
    elif name == "plant-a-bug":
        page.click("#go")
        see("#answer", "Caught", "انكشف")
    elif name == "beat-it":
        sync.expect(page.locator("#known tbody tr")).to_have_count(5, timeout=15_000)
        page.fill("#guess", "30")
        page.press("#guess", "Enter")
        see("#say", "It was", "كان السعر")
    elif name == "find-the-rules":
        page.click("[data-sample=loan]")
        see("#answer", "every rule", "كل القواعد")
        with page.expect_download() as got:
            page.click(".get summary")
            page.click(".get button >> nth=0")
        assert got.value.suggested_filename.endswith(".docx")
        page.click("#toTests")
        see("#answer", "tests", "اختباراً")
    elif name == "read-cobol":
        page.click("[data-sample=parcel]")
        see("#answer", "steps in 10 parts", "في 10 أجزاء")
        see("#parts", "If weight is more than 70,000", "إذا كان weight أكبر من 70,000")
        page.fill("#source", "hello")
        page.click("#go")
        see("#say", "PROCEDURE DIVISION", "PROCEDURE DIVISION")
    elif name == "your-work":
        see("#none", "Nothing is kept", "لا شيء محفوظ")
    elif name == "computer":
        assert "npx" in page.locator("pre >> nth=0").inner_text()
    elif name == "compare":
        page.click("#example")
        see("#answer", "102 of 1,200", "102 من 1,200")
        page.click("#out a")
        assert page.input_value("#checked") == "1200"
    elif name == "make-tests":
        page.click("[data-sample=claims]")
        with page.expect_download():
            page.click("#pytest")
    elif name == "ready":
        for id_ in ("edges", "parallel", "rollback", "data", "owner", "sign"):
            page.check(f"#{id_}")
        page.fill("#checked", "5000")
        page.fill("#wrong", "0")
        see("#answer", "Yes", "نعم")
    elif name == "plan":
        page.fill("#name", "Payroll")
        see("#answer", "Payroll", "Payroll")


@pytest.mark.parametrize("arabic", [False, True], ids=["english", "arabic"])
def test_every_tool_works(browser, arabic):
    wrong = []
    for name in ("", *PLAY, *TOOLS):
        page = opened(browser, f"{'/ar' if arabic else ''}/{name}".rstrip("/") or "/", wrong, accept_downloads=True)
        use(page, name, arabic)
        page.context.close()
    assert not wrong


def test_nothing_runs_off_a_phone(browser):
    wrong, wide = [], []
    for name in PAGES:
        for lead in ("", "/ar"):
            page = opened(browser, f"{lead}/{name}".rstrip("/") or "/", wrong, viewport={"width": 360, "height": 760})
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            if over > 0:
                wide.append((lead, name, over))
            page.context.close()
    assert not wide and not wrong


@pytest.mark.skipif(not os.environ.get("AXE"), reason="AXE must point at axe.min.js from the axe-core package")
@pytest.mark.parametrize("look", ["dark", "light"])
def test_everyone_can_use_it(browser, look):
    page, wrong = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce", bypass_csp=True).new_page(), {}
    page.add_init_script(f"localStorage.setItem('look', '{look}')")
    axe = open(os.environ["AXE"], encoding="utf-8").read()
    for name in PAGES:
        for lead in ("", "/ar"):
            page.goto(f"{SITE}{lead}/{name}".rstrip("/"))
            page.evaluate(axe)
            found = page.evaluate("axe.run(document, {runOnly: ['wcag2a', 'wcag2aa']}).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 140)}`))")
            if found:
                wrong[f"{lead}/{name}"] = found
    assert not wrong


def test_work_is_kept_and_comes_back(browser):
    wrong = []
    page = opened(browser, "/compare", wrong)
    page.click("#example")
    sync.expect(page.locator("#answer")).to_contain_text("102 of 1,200", timeout=15_000)
    page.get_by_role("button", name="Keep on this device").click()
    sync.expect(page.locator(".toast")).to_contain_text("Kept")
    page.goto(f"{SITE}/your-work")
    page.locator("#works a").click()
    sync.expect(page.locator("#answer")).to_contain_text("102 of 1,200", timeout=15_000)
    page.goto(f"{SITE}/your-work")
    page.click("#all")
    sync.expect(page.locator("#none")).to_be_visible()
    assert not wrong, wrong


def test_the_assistant_answers(browser):
    wrong = []
    page = opened(browser, "/", wrong)
    page.click("#askOpen")
    page.fill("#askText", "is my data private?")
    page.press("#askText", "Enter")
    sync.expect(page.locator("#askLog")).to_contain_text("stays in your browser")
    page.fill("#askText", "weather tomorrow in jeddah")
    page.press("#askText", "Enter")
    sync.expect(page.locator("#askLog")).to_contain_text("rather not guess")
    assert not wrong, wrong
