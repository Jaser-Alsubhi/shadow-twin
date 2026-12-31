"""Turns test evidence into what a decision maker needs: money, risk and a verdict.

Writes artifacts/assessment.json and artifacts/regression.csv. No AI is involved.
"""
import bisect
import csv
import json
from collections import Counter
from dataclasses import asdict

from shadowtwin import baseline
from shadowtwin.attack import attack, constants, parcels as edge_parcels
from shadowtwin.benchmark import build
from shadowtwin.compare import call, compare, sample
from shadowtwin.explain import rule_lines, rule_texts, rules_used
from shadowtwin.prober import Recorder
from shadowtwin.runner import ROOT, run
from shadowtwin.sandbox import load

ARTIFACTS = ROOT / "artifacts"


def money(mismatches: list, total: int) -> dict:
    """What the wrong answers would cost, scaled to 10,000 parcels. Amounts in halalas."""
    under = over = status = 0
    for _, (want_status, want), (got_status, got) in mismatches:
        if want_status != got_status:
            status += 1
        elif got < want:
            under += want - got
        else:
            over += got - want
    scale = 10_000 / total if total else 0
    return {"undercharged": round(under * scale), "overcharged": round(over * scale),
            "wrong_status": round(status * scale)}


def risk(random_rate: float, edge_rate: float, rules: int) -> int:
    """0 is safest, 100 is riskiest. A plain weighted sum, so anyone can check it."""
    score = (1 - random_rate) * 100 * 40 + (1 - edge_rate) * 100 * 20 + rules * 2
    return min(100, round(score))


def verdict(random_rate: float, edge_rate: float) -> str:
    if random_rate == 1 and edge_rate == 1:
        return "Go, in stages"
    if random_rate >= 0.999 and edge_rate >= 0.99:
        return "Not yet: fix the known mismatches first"
    return "No go"


def cell(cuts: list[int], zone: int, value: int) -> str:
    """A region of inputs: one zone, between two of the twin's own value thresholds."""
    return f"{zone}:{bisect.bisect_left(cuts, value)}"


def regression(legacy, source: str, twin, lines: dict) -> list[dict]:
    """A few parcels for every distinct route through the rules, with the old answer."""
    kept, seen = [], Counter()
    for p in edge_parcels(source, 4_000, seed=11):
        route = tuple(rules_used(twin, p, lines))
        if seen[route] < 3:
            seen[route] += 1
            status, price = legacy(p)
            kept.append({**asdict(p), "status": status, "price": price})
    return kept


def edges_of(source: str) -> list[int]:
    return [c for c in constants(source) if c >= 10_000]


def assess(legacy, source: str, rulebook: str) -> dict:
    twin = load(source)
    lines = rule_lines(source)
    texts = rule_texts(rulebook)
    normal = compare(legacy, twin, sample(5_000, 10_000))
    hard = attack(legacy, twin, source)
    failures, per_rule = [], Counter()
    for p, want, got in hard.mismatches:
        route = rules_used(twin, p, lines)
        per_rule.update(route)
        if len(failures) < 12:
            failures.append({**asdict(p), "old": want, "twin": got, "rules": route})
    evidence = {}
    for p in sample(6_000, 3_000):
        for rule in rules_used(twin, p, lines):
            found = evidence.setdefault(rule, [])
            if len(found) < 3 and legacy(p) == call(twin, p):
                found.append({**asdict(p), "answer": legacy(p)})
    rules = [{"number": n, "text": t, "examples": evidence.get(n, []),
              "mismatches_on_route": per_rule[n]} for n, t in texts.items()]
    cuts = edges_of(source)
    unsure = sorted({cell(cuts, p.zone, p.value) for p, _, _ in hard.mismatches})
    fresh = compare(legacy, twin, sample(8_000, 10_000))
    flagged = sum(cell(cuts, p.zone, p.value) in unsure for p in sample(8_000, 10_000))
    caught = sum(cell(cuts, p.zone, p.value) in unsure for p, _, _ in fresh.mismatches)
    return {
        "unsure": {"cuts": cuts, "cells": unsure, "flagged": flagged, "of": 10_000,
                   "caught": caught, "mismatches": len(fresh.mismatches)},
        "random": {"rate": normal.rate, "total": normal.total,
                   "money": money(normal.mismatches, normal.total)},
        "edges": {"rate": hard.rate, "total": hard.total,
                  "money": money(hard.mismatches, hard.total)},
        "risk": risk(normal.rate, hard.rate, len(texts)),
        "verdict": verdict(normal.rate, hard.rate),
        "rules": rules,
        "failures": failures,
    }


def runs() -> list[dict]:
    """Attack every finished evaluation run, and keep the no-AI score next to it."""
    found = []
    for path in sorted((ARTIFACTS / "experiments").glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        if not data["experiments"]:
            continue
        binary = build(data["program"]) if data["program"] else None
        legacy = Recorder((lambda p, b=binary: run(p, b)) if binary else run)
        hard = attack(legacy, load(data["code"]), data["code"], 4_000)
        found.append({"program": data["program"], "run": data["run"], "agent": data["agent"],
                      "baseline": data["baseline"], "edges": hard.rate,
                      "history": data["history"], "minutes": round(data["seconds"] / 60, 1),
                      "calls": data["calls"],
                      "risk": risk(data["agent"], hard.rate,
                                   len(rule_texts(data["rulebook"])))})
    return found


def main() -> None:
    legacy = Recorder()
    source = (ARTIFACTS / "twin.py").read_text(encoding="utf-8")
    rulebook = (ARTIFACTS / "rulebook.md").read_text(encoding="utf-8")
    result = assess(legacy, source, rulebook)
    result["runs"] = runs()
    (ARTIFACTS / "assessment.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
    rows = regression(legacy, source, load(source), rule_lines(source))
    for bad in result["failures"]:
        case = {key: bad[key] for key in rows[0] if key in bad}
        rows.append({**case, "status": bad["old"][0], "price": bad["old"][1]})
    with (ARTIFACTS / "regression.csv").open("w", newline="", encoding="utf-8") as out:
        writer = csv.DictWriter(out, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"random {result['random']['rate']:.4%}, edges {result['edges']['rate']:.4%}, "
          f"{result['verdict']}, {len(rows)} regression cases, {len(result['runs'])} runs")


if __name__ == "__main__":
    main()
