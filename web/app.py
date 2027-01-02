"""The website. Visitors send parcel values and questions, never code. A model key is optional and only the assistant uses it."""
import bisect
import itertools
import json
import os
import random
import re
import time
from collections import Counter, defaultdict, deque
from functools import lru_cache
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response, StreamingResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from jinja2 import Environment, FileSystemLoader, pass_context, select_autoescape
from markupsafe import Markup
from pydantic import BaseModel, Field

from shadowtwin import baseline
from shadowtwin.compare import call, sample
from shadowtwin.explain import rule_lines, rule_texts, rules_used
from shadowtwin.runner import ROOT, Parcel, run
from shadowtwin.sandbox import load
from shadowtwin.switchover import audit, rollout
from web.samples import CATALOG
from web import answers, chat, brand, visitor, warm
from web.guard import Guard
from web.squeeze import Squeeze

HERE = Path(__file__).parent
STATIC, ARTIFACTS = HERE / "static", ROOT / "artifacts"
SITE = os.environ.get("RENDER_EXTERNAL_URL", "https://shadow-twin-jcz4.onrender.com")
LIVE = bool(os.environ.get("RENDER"))
app = FastAPI(title="Shadow Twin", description="Prices a parcel with the old COBOL program and its rebuilt twin, and shows where they differ.", docs_url=None, redoc_url=None)
app.mount("/static", StaticFiles(directory=STATIC), name="static")
kept = warm.load()


@lru_cache(maxsize=20_000)
def legacy(p: Parcel) -> tuple[str, int]:
    """The old program itself, or the answer it gave to the same question while the site was built."""
    return kept.get(p) or run(p)


hits: dict[str, deque] = defaultdict(deque)
faults: deque = deque(maxlen=50)

# path: (template, English title, Arabic title, one line in each language)
PAGES = {
    "": ("home", "Shadow Twin", "Shadow Twin", "Know your old system. Rebuild it from its answers, and check it before it takes over.", "اعرف نظامك القديم. أعد بناءه من إجاباته، وافحصه قبل أن يحل محله."),
    "demo": ("demo", "In a nutshell", "باختصار", "The whole idea in a short video.", "الفكرة كلها في فيديو قصير."),
    "watch": ("watch", "Watch it work", "شاهده يعمل", "One old program, from the first question to a checked rebuild.", "برنامج قديم واحد، من أول سؤال إلى نسخة مفحوصة."),
    "code": ("code", "Old code, new code", "الشيفرة القديمة والجديدة", "The COBOL next to the Python, rule by rule.", "شيفرة COBOL بجوار Python، قاعدة بقاعدة."),
    "plant-a-bug": ("bug", "Plant a bug", "ازرع خطأ", "Break the copy and see whether the checks catch it.", "أفسد النسخة وانظر هل تكتشفه الفحوص."),
    "beat-it": ("beat", "Beat the machine", "تحدَّ البرنامج", "Guess the price before the new program does.", "خمّن السعر قبل البرنامج الجديد."),
    "find-the-rules": ("rules", "Find the rules", "استخرج القواعد", "Past inputs and outputs in, the rules behind them out.", "أدخل المدخلات والمخرجات السابقة، واحصل على القواعد."),
    "read-cobol": ("cobol", "Read old COBOL", "اقرأ COBOL القديمة", "An old program in plain sentences, with its line numbers.", "برنامج قديم بجمل واضحة، ومعها أرقام الأسطر."),
    "compare": ("compare", "Compare two systems", "قارن نظامين", "Every answer that differs, what it costs and what the wrong ones share.", "كل إجابة مختلفة وكلفتها وما يجمع الأخطاء."),
    "make-tests": ("tests", "Make the tests", "اصنع الاختبارات", "Tests that sit right on the edge of every rule.", "اختبارات تقف على حافة كل قاعدة."),
    "ready": ("ready", "Ready to switch?", "جاهز للانتقال؟", "A go or a no, with a report for the manager.", "قرار بالانتقال أو عدمه، مع تقرير للمدير."),
    "plan": ("plan", "Migration plan", "خطة الانتقال", "The steps, in order, with dates.", "الخطوات بالترتيب ومعها التواريخ."),
    "your-work": ("saved", "Your work", "أعمالك", "What you kept, on this device only.", "ما حفظته، على هذا الجهاز فقط."),
    "computer": ("computer", "On your computer", "على جهازك", "The same tools for the terminal, GitHub and AI assistants.", "الأدوات نفسها لسطر الأوامر وGitHub والمساعدات الذكية."),
    "mistakes": ("mistakes", "Its mistakes", "أخطاؤه", "What the rebuilt program gets wrong, and why.", "ما يخطئ فيه البرنامج الجديد، ولماذا."),
    "how": ("how", "How it works", "كيف يعمل", "Five steps, and what each one cannot do.", "خمس خطوات، وحدود كل واحدة."),
    "case": ("case", "Case study", "دراسة حالة", "A parcel pricing program nobody was allowed to read.", "برنامج تسعير طرود لم يُسمح لأحد بقراءته."),
    "about": ("about", "About", "عن Shadow Twin", "Why it exists and where it stops.", "لماذا وُجد وأين يتوقف."),
    "privacy": ("privacy", "Privacy", "الخصوصية", "What happens to what you put in.", "ماذا يحدث لما تُدخله."),
    "terms": ("terms", "Terms", "الشروط", "What you can expect from it.", "ما يمكنك توقعه منه."),
    "status": ("status", "Is it working?", "هل يعمل؟", "The state of each part right now.", "حالة كل جزء الآن."),
}
TOOLS = ("find-the-rules", "read-cobol", "compare", "make-tests", "ready", "plan", "your-work", "computer")
PLAY = ("demo", "watch", "code", "plant-a-bug", "beat-it")


@pass_context
def both(context, english: str, arabic: str) -> str:
    return Markup(arabic if context["ar"] else english)


env = Environment(loader=FileSystemLoader(HERE / "templates"), autoescape=select_autoescape(["html"]), trim_blocks=True, lstrip_blocks=True)
env.globals.update(t=both, mark=Markup(brand.mark(key="h").replace(brand.MATCH, "var(--match)")), moving=Markup(brand.moving()), site=SITE)


@lru_cache(maxsize=1)
def twin():
    """The agent's rewrite if it exists, otherwise the baseline."""
    source = ARTIFACTS / "twin.py"
    if source.exists():
        return load(source.read_text(encoding="utf-8")), "agent"
    return baseline.load_saved(), "baseline"


@lru_cache(maxsize=1)
def source() -> str:
    path = ARTIFACTS / "twin.py"
    return path.read_text(encoding="utf-8") if path.exists() else ""


@lru_cache(maxsize=1)
def texts() -> dict[int, str]:
    path = ARTIFACTS / "rulebook.md"
    return {n: re.sub(r"\s*\(certainty: [^)]*\)", "", x).replace("`", "") for n, x in rule_texts(path.read_text(encoding="utf-8")).items()} if path.exists() else {}


@lru_cache(maxsize=1)
def assessment_data() -> dict:
    path = ARTIFACTS / "assessment.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


@lru_cache(maxsize=1)
def others() -> list[dict]:
    """The other programs the agent is given, each with its score once it has one."""
    said = {"payroll": ("Payroll that remembers the year, in COBOL", "رواتب تتذكر ما مضى من السنة، بلغة COBOL"), "loyalty": ("A shop's loyalty scheme that remembers earlier orders, in COBOL", "برنامج ولاء يتذكر الطلبات السابقة، بلغة COBOL"),
            "claims": ("Car insurance claims, in COBOL", "مطالبات تأمين السيارات، بلغة COBOL"), "tax": ("Income tax, in COBOL", "ضريبة دخل، بلغة COBOL"), "loan": ("Loan payments, in Fortran", "أقساط القروض، بلغة Fortran"),
            "daysdiff": ("Days between two dates, written by someone else", "الأيام بين تاريخين، من كتابة شخص آخر"), "weekday": ("The day of the week, written by someone else", "يوم الأسبوع، من كتابة شخص آخر")}
    score = lambda n: json.loads(p.read_text(encoding="utf-8"))["holdout_rate"] if (p := ARTIFACTS / "generic" / f"{n}.json").exists() else None  # noqa: E731
    return [{"en": en, "ar": ar, "score": score(n)} for n, (en, ar) in said.items()]


@lru_cache(maxsize=1)
def facts() -> dict:
    """Every number the pages show. All of them are counted from the saved runs, never typed."""
    runs = [json.loads(p.read_text(encoding="utf-8")) for p in sorted((ARTIFACTS / "experiments").glob("*.json"))]
    full = [r for r in runs if r["experiments"]]
    sealed = [r["agent"] for r in full if not r["program"]]
    made = [r["agent"] for r in full if r["program"]]
    mean = lambda x: sum(x) / len(x) if x else 0  # noqa: E731
    first = json.loads((ARTIFACTS / "result.json").read_text()) if (ARTIFACTS / "result.json").exists() else {}
    return {"others": others(), "runs": len(runs), "planned": 31, "sealed": mean(sealed), "sealed_runs": len(sealed), "sealed_worst": min(sealed, default=0), "made": mean(made), "made_runs": len(made),
            "average": mean([r["agent"] for r in full]), "worst": min([r["agent"] for r in full], default=0), "perfect": sum(r["agent"] == 1 for r in full), "full": len(full),
            "baseline": mean([r["baseline"] for r in full]), "history": first.get("history", []), "holdout": first.get("holdout_rate", 0), "total": first.get("holdout_total", 0), "model": first.get("model", ""),
            "minutes": round(mean([r["seconds"] / 60 for r in full])), "calls": round(mean([r["calls"] for r in full]), 1), **({"check": assessment_data()} if assessment_data() else {"check": None})}


env.filters["pct"] = lambda x, n=2: f"{x * 100:.{n}f}%"
env.filters["sar"] = lambda halalas: f"{halalas / 100:,.2f}"


def explain(p: Parcel) -> dict:
    """The rules behind the twin's answer, and whether it sits where mistakes were found."""
    function, kind = twin()
    if kind != "agent":
        return {"rules": [], "unsure": False}
    unsure = assessment_data().get("unsure", {"cuts": [], "cells": []})
    cell = f"{p.zone}:{bisect.bisect_left(unsure['cuts'], p.value)}"
    return {"rules": rules_used(function, p, rule_lines(source())), "unsure": cell in unsure["cells"]}


def limit(request: Request, cost: int = 1, per_minute: int = 150) -> None:
    now = time.monotonic()
    who = visitor.address(request)
    if len(hits) > 5_000:
        for name in [n for n, q in hits.items() if not q or now - q[-1] > 60]:
            del hits[name]
    queue = hits[who]
    while queue and now - queue[0] > 60:
        queue.popleft()
    if len(queue) + cost > per_minute:
        raise HTTPException(429, "Too many requests. Wait a minute.")
    queue.extend([now] * cost)


CSP = ("default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")


@app.middleware("http")
async def headers(request: Request, call_next):
    try:
        reply = await call_next(request)
    except Exception:
        faults.append(time.time())
        raise
    reply.headers.update({"Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "strict-origin-when-cross-origin",
                          "Speculation-Rules": '"/ahead"', "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()", "Cross-Origin-Opener-Policy": "same-origin"})
    if SITE.startswith("https"):
        reply.headers["Strict-Transport-Security"] = "max-age=31536000"
    if request.url.path.startswith("/static/") and reply.status_code < 400:  # a missing file is never remembered
        reply.headers["Cache-Control"] = "public, max-age=31536000, immutable" if request.url.query else "public, max-age=3600"
    return reply


app.add_middleware(Squeeze)
app.add_middleware(Guard)  # added last, so it stands in front of everything else
_pages: dict = {}


@lru_cache(maxsize=1)
def stamp() -> str:
    """Changes whenever a file does, so a browser never shows an old script with a new page."""
    import hashlib
    made = hashlib.sha256()
    for path in sorted([*STATIC.glob("*.*s"), *STATIC.glob("demo.*")]):
        made.update(path.read_bytes())
    return made.hexdigest()[:8]


def page(path: str, arabic: bool, code: int = 200) -> HTMLResponse:
    key = (path, arabic)
    if LIVE and key in _pages and code == 200:
        return HTMLResponse(_pages[key])
    template, title, title_ar, say, say_ar = PAGES.get(path, ("missing", "That page is not here", "الصفحة غير موجودة", "", ""))
    html = env.get_template(f"{template}.html").render(
        ar=arabic, base="/ar" if arabic else "", path=path, title=title_ar if arabic else title, say=say_ar if arabic else say, pages=PAGES, names=json.dumps({p: PAGES[p][2 if arabic else 1] for p in TOOLS}, ensure_ascii=False), tools=TOOLS, play=PLAY, v=stamp(),
        f=facts(), ai=chat.available(), catalog=CATALOG, rules=texts(), twin=source(), cobol=parts(), line_of=rule_lines(source()) if source() else {}, spoken=(STATIC / "demo.txt").read_text(encoding="utf-8").strip(), picture=f"share/{template}{'-ar' if arabic else ''}.png")
    if code == 200:
        _pages[key] = html
    return HTMLResponse(html, code)


# Which paragraph of the COBOL does the work of which rule. Read by a person, once, after the agent had published its rulebook.
PARAGRAPHS = {"check-input": (1, 2), "base-price": (3,), "heavy-price": (3,), "zone-price": (4,), "fragile-price": (5,), "insurance-price": (6,), "day-price": (7,), "member-price": (8,), "final-caps": (8, 9)}


@lru_cache(maxsize=1)
def parts() -> list[dict]:
    """The COBOL, cut at its paragraphs, each with the rules the agent found for it."""
    text = (ROOT / "legacy" / "parcel.cob").read_text(encoding="utf-8")
    body = text[text.index("check-input.\n"):]
    return [{"name": name, "rules": PARAGRAPHS[name], "text": body[body.index(f"{name}.\n"):].split("\n\n")[0].rstrip()} for name in PARAGRAPHS]


for _path in PAGES:
    app.get(f"/{_path}", include_in_schema=False)(lambda p=_path: page(p, False))
    app.get(f"/ar/{_path}" if _path else "/ar", include_in_schema=False)(lambda p=_path: page(p, True))


@app.get("/results", include_in_schema=False)
@app.get("/ar/results", include_in_schema=False)
def gone(request: Request):
    """The results page was removed. Links already shared land on the front page."""
    return RedirectResponse("/ar" if request.url.path.startswith("/ar") else "/", 301)


@app.exception_handler(RequestValidationError)
def unfit(request: Request, error: RequestValidationError):
    """Names the field and the reason. What was sent is not repeated: infinity, for one, cannot be written back as JSON."""
    return JSONResponse({"detail": [{"field": str(e["loc"][-1]), "problem": e["msg"]} for e in error.errors()][:5]}, 422)


@app.exception_handler(404)
def missing(request: Request, error):
    if request.url.path.startswith(("/api/", "/static/")):
        return JSONResponse({"detail": "Not found."}, 404)
    return page("missing", request.url.path.startswith("/ar"), 404)


@app.get("/robots.txt", include_in_schema=False)
def robots():
    return Response(f"User-agent: *\nDisallow: /api/\nSitemap: {SITE}/sitemap.xml\n", media_type="text/plain")


@app.get("/sitemap.xml", include_in_schema=False)
def sitemap():
    rows = "".join(f"<url><loc>{SITE}{lead}/{p}</loc></url>".replace("/ar/<", "/ar<") for p in PAGES for lead in ("", "/ar"))
    return Response(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{rows}</urlset>', media_type="application/xml")


class ParcelIn(BaseModel):
    weight_g: int = Field(ge=0, le=999_999)
    zone: int = Field(ge=0, le=9)
    fragile: bool = False
    member: bool = False
    value: int = Field(ge=0, le=9_999_999)
    day: int = Field(ge=0, le=9)


@app.get("/ahead", include_in_schema=False)
def ahead():
    """Tells the browser to fetch a page when the pointer rests on its link, so the click feels instant."""
    links = {"and": [{"href_matches": "/*"}, {"not": {"href_matches": ["/api/*", "/static/*"]}}]}
    return Response(json.dumps({"prefetch": [{"where": links, "eagerness": "moderate"}]}), media_type="application/speculationrules+json", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/health", include_in_schema=False)
def health():
    """The old program is asked a question too. A page that opens while the program is broken is not well."""
    recent = sum(time.time() - at < 3600 for at in faults)
    try:
        good = run(Parcel(2500, 2, False, False, 30_000, 1))[0] == "OK"
    except Exception:
        good = False
    return {"ok": good, "faults": recent, "twin": twin()[1], "version": os.environ.get("RENDER_GIT_COMMIT", "")}


@app.get("/api/status")
def status():
    f = facts()
    return {"twin": twin()[1], "runs": f["runs"], "planned": f["planned"], "average": f["average"], "worst": f["worst"]}


@app.get("/api/answers", include_in_schema=False)
def written():
    """What the assistant says. Written by us, with the numbers of the day."""
    return [{**x, "name_en": PAGES[x["page"]][1], "name_ar": PAGES[x["page"]][2]} for x in answers.answers(facts())]


class Turn(BaseModel):
    me: bool
    text: str = Field(max_length=4000)


class AskIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    before: list[Turn] = Field(default=[], max_length=8)


@app.post("/api/ask", include_in_schema=False)
def ask(said: AskIn, request: Request):
    """A model answers, piece by piece. 503 tells the page to use the written answers instead."""
    limit(request, cost=15)  # ten questions a minute from one address
    if not chat.available() or not chat.room():
        raise HTTPException(503, "The assistant is resting.")
    turns = [("user" if t.me else "model", t.text) for t in said.before] + [("user", said.text)]
    pieces = chat.stream(chat.told(answers.answers(facts()), PAGES), turns)
    first = next(pieces, None)
    if first is None:
        raise HTTPException(503, "The assistant is resting.")
    return StreamingResponse(itertools.chain([first], pieces), media_type="text/plain; charset=utf-8", headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})


@app.post("/api/price")
def price(parcel: ParcelIn, request: Request):
    """One parcel, priced by the old program and by the twin."""
    limit(request)
    p = Parcel(**parcel.model_dump())
    old, new = legacy(p), call(twin()[0], p)
    found = explain(p)
    return {"legacy": {"status": old[0], "price": old[1]}, "twin": {"status": new[0], "price": new[1]}, "match": old == new, **found, "texts": {n: texts().get(n, "") for n in found["rules"]}}


class Probe(BaseModel):
    field: str = Field(pattern="^(weight_g|value)$")
    zone: int = Field(2, ge=1, le=4)
    fragile: bool = False
    member: bool = False


@lru_cache(maxsize=64)
def sweep(field: str, zone: int, fragile: bool, member: bool) -> dict:
    """Walks one input from end to end, then closes in on every place where the price jumps, down to the exact gram or halala."""
    top, steps = {"weight_g": 12_000, "value": 200_000}[field], 60
    ask = lambda n: legacy(Parcel(**{"weight_g": 1500, "zone": zone, "fragile": fragile, "member": member, "value": 0, "day": 1, field: n}))[1]  # noqa: E731
    points = [(n, ask(n)) for n in range(1, top + 1, top // steps)]
    asked, jumps = len(points), []
    for (a, x), (b, y) in zip(points, points[1:]):
        if field == "value" and abs(y - x) < 150 or x == y:
            continue
        while b - a > 1:
            middle = (a + b) // 2
            m, asked = ask(middle), asked + 1
            if m == x or (field == "value" and abs(m - x) < abs(y - m)):
                a, x = middle, m
            else:
                b, y = middle, m
        jumps.append({"last": a, "next": b, "before": x, "after": y})
    return {"points": points, "jumps": jumps, "asked": asked}


@app.post("/api/probe")
def probe(what: Probe, request: Request):
    """Sends real questions to the COBOL program and returns where its answers jump."""
    limit(request, cost=8)
    return sweep(what.field, what.zone, what.fragile, what.member)


def _spoil(good, bug: str):
    """The twin with one mistake of the kind people really make."""
    def function(**p):
        state, amount = good(**p)
        if state != "OK":
            return state, amount
        if bug == "friday" and p["day"] == 5:
            amount += 100
        elif bug == "edge" and p["weight_g"] == 2000:  # "under 2,000" written instead of "up to 2,000"
            return good(**{**p, "weight_g": 2001})
        elif bug == "member" and p["member"] and p["day"] == 5:
            amount = amount * 90 // 100
        elif bug == "round" and p["zone"] == 4:
            amount = (amount + 50) // 100 * 100
        elif bug == "limit" and p["weight_g"] > 60_000:
            return "REJECT", 0
        return state, amount
    return function


@app.post("/api/rollout")
def run_rollout(request: Request, bug: str = ""):
    """Sends traffic to the twin in four stages, then tries the edges of every rule. A planted bug has to get past both."""
    limit(request, cost=10)
    if bug not in ("", "friday", "edge", "member", "round", "limit"):
        raise HTTPException(422, "Unknown bug.")
    good, kind = twin()
    function = _spoil(good, bug) if bug else good
    result = rollout(legacy, function, warm.traffic(random.randrange(5)))
    edges = None
    if result["outcome"] == "switched_over" and source():
        tried = warm.edges(source(), random.randrange(5))
        wrong = [p for p in tried if legacy(p) != call(function, p)]
        known = sum(legacy(p) != call(good, p) for p in tried)
        edges = {"tried": len(tried), "wrong": len(wrong), "known": known, "example": wrong[0].__dict__ if wrong else None}
    return {"twin": kind, "bug": bug, "audit": audit(result), "edges": edges, **result}


@app.get("/api/examples")
def examples(request: Request):
    """Forty fresh parcels with both answers, for the live comparison."""
    limit(request, cost=6)
    function, out = twin()[0], []
    for p in sample(90_000 + random.randrange(20), 40):
        old, new = legacy(p), call(function, p)
        out.append({"weight_g": p.weight_g, "zone": p.zone, "value": p.value, "day": p.day, "fragile": p.fragile, "member": p.member, "old": old, "twin": new})
    return out


@app.get("/api/assessment")
def assessment():
    return assessment_data()


@app.get("/regression.csv", include_in_schema=False)
def regression():
    return FileResponse(ARTIFACTS / "regression.csv", filename="shadow-twin-regression.csv")


@app.get("/sample/{name}.csv", include_in_schema=False)
def sample_file(name: str):
    """Small example files for the tools, so that nobody needs their own data to try one."""
    from web import samples
    if name not in samples.MADE:
        raise HTTPException(404)
    return Response(samples.MADE[name](), media_type="text/csv", headers={"Cache-Control": "public, max-age=3600"})


OLD_PROGRAMS = {"parcel": "parcel.cob", "payroll": "payroll.cob", "claims": "claims.cob"}


@app.get("/sample/{name}.cob", include_in_schema=False)
def sample_program(name: str):
    if name not in OLD_PROGRAMS:
        raise HTTPException(404)
    return FileResponse(ROOT / "legacy" / OLD_PROGRAMS[name], media_type="text/plain; charset=utf-8")


assert Counter(p[0] for p in PAGES.values()).most_common(1)[0][1] == 1

