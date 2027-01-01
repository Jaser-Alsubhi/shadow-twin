"""Asks the old program the questions of the switch-over page while the site is being built, so that visitors do not wait for 700 runs.

    python -m web.warm        writes build/answers.json"""
import json
from dataclasses import astuple

from shadowtwin.attack import parcels as edge_parcels
from shadowtwin.compare import sample
from shadowtwin.runner import ROOT, Parcel, run

FILE = ROOT / "build" / "answers.json"


def traffic(seed: int) -> list[Parcel]:
    return sample(70_000 + seed, 400)


def edges(source: str, seed: int) -> list[Parcel]:
    return edge_parcels(source, 300, seed=seed)


def load() -> dict:
    if not FILE.exists():
        return {}
    return {Parcel(w, z, bool(f), bool(m), v, d): (s, c) for w, z, f, m, v, d, s, c in json.loads(FILE.read_text())}


if __name__ == "__main__":
    twin = ROOT / "artifacts" / "twin.py"
    asked = {p for seed in range(5) for p in traffic(seed)} | ({p for seed in range(5) for p in edges(twin.read_text(encoding="utf-8"), seed)} if twin.exists() else set())
    FILE.write_text(json.dumps([[*astuple(p), *run(p)] for p in asked]))
    print(len(asked), "answers kept")
