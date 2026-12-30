"""The website. Visitors send parcel values, never code. The server holds no API key."""
import json
import random
import time
from collections import defaultdict, deque
from functools import lru_cache
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from shadowtwin import baseline
from shadowtwin.compare import call, sample
from shadowtwin.runner import ROOT, Parcel, run
from shadowtwin.sandbox import load
from shadowtwin.switchover import rollout

STATIC = Path(__file__).parent / "static"
ARTIFACTS = ROOT / "artifacts"
app = FastAPI(title="Shadow Twin")
app.mount("/static", StaticFiles(directory=STATIC), name="static")
legacy = lru_cache(maxsize=50_000)(run)
hits: dict[str, deque] = defaultdict(deque)


@lru_cache(maxsize=1)
def twin():
    """The agent's rewrite if it exists, otherwise the baseline."""
    source = ARTIFACTS / "twin.py"
    if source.exists():
        return load(source.read_text(encoding="utf-8")), "agent"
    return baseline.load_saved(), "baseline"


def limit(request: Request, cost: int = 1, per_minute: int = 60) -> None:
    now = time.monotonic()
    # Render puts the visitor's address last in this header.
    forwarded = request.headers.get("x-forwarded-for", "")
    who = forwarded.split(",")[-1].strip() or request.client.host
    queue = hits[who]
    while queue and now - queue[0] > 60:
        queue.popleft()
    if len(queue) + cost > per_minute:
        raise HTTPException(429, "Too many requests. Wait a minute.")
    queue.extend([now] * cost)


class ParcelIn(BaseModel):
    weight_g: int = Field(ge=0, le=999_999)
    zone: int = Field(ge=0, le=9)
    fragile: bool = False
    member: bool = False
    value: int = Field(ge=0, le=9_999_999)
    day: int = Field(ge=0, le=9)


@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")


@app.get("/health")
def health():
    return {"ok": True}


@app.get("/api/status")
def status():
    result = ARTIFACTS / "result.json"
    rulebook = ARTIFACTS / "rulebook.md"
    benchmarks = {}
    for name in ("baseline", "agent"):
        path = ARTIFACTS / f"benchmark_{name}.json"
        if path.exists():
            benchmarks[name] = json.loads(path.read_text())
    return {
        "benchmarks": benchmarks,
        "twin": twin()[1],
        "result": json.loads(result.read_text()) if result.exists() else None,
        "rulebook": rulebook.read_text(encoding="utf-8") if rulebook.exists() else None,
    }


@app.post("/api/price")
def price(parcel: ParcelIn, request: Request):
    limit(request)
    p = Parcel(**parcel.model_dump())
    old, new = legacy(p), call(twin()[0], p)
    return {"legacy": {"status": old[0], "price": old[1]},
            "twin": {"status": new[0], "price": new[1]}, "match": old == new}


@app.post("/api/rollout")
def run_rollout(request: Request, bug: bool = False):
    limit(request, cost=10)
    function, kind = twin()
    if bug:
        good = function

        def function(**parcel):
            status, amount = good(**parcel)
            return status, amount + 100 if parcel["day"] == 5 else amount

    parcels = sample(70_000 + random.randrange(5), 400)
    return {"twin": kind, "bug": bug, **rollout(legacy, function, parcels)}
