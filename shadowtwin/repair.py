"""Uses the evidence against the twin to repair it, after the evaluation has finished.

A second model call (the critic) proposes parcels likely to break the rules. Those,
plus the edge attack, give the mismatches the repair prompt is built from. The repaired
twin is stored in artifacts/repaired and never replaces the original by itself.
"""
import json
import re
import sys

from shadowtwin import llm
from shadowtwin.agent import TASK, blocks, row
from shadowtwin.attack import attack
from shadowtwin.compare import compare, sample
from shadowtwin.prober import Recorder
from shadowtwin.runner import ROOT, Parcel
from shadowtwin.sandbox import load

FOLDER = ROOT / "artifacts" / "repaired"


def critic(rulebook: str, ask) -> list[Parcel]:
    reply = ask(
        "These rules claim to describe a parcel pricing program. Try to break them.\n"
        f"{rulebook}\n\nReply only with JSON: a list of up to 60 objects with keys "
        "weight_g, zone, fragile, member, value, day, choosing inputs where a rule is "
        "most likely to be wrong or missing.")
    found = re.search(r"\[.*\]", reply, re.S)
    parcels = []
    for item in json.loads(found.group(0)) if found else []:
        try:
            parcel = Parcel(**item)
            parcel.encode()
            parcels.append(parcel)
        except (TypeError, ValueError):
            continue
    return parcels


def score(legacy, twin, source: str) -> tuple[float, float]:
    return (compare(legacy, twin, sample(91_000, 10_000)).rate,
            attack(legacy, twin, source).rate)


def repair(legacy, source: str, rulebook: str, ask, rounds: int = 3) -> dict:
    best = {"code": source, "rulebook": rulebook, "critic_found": 0}
    best["before"] = best["after"] = score(legacy, load(source), source)
    for _ in range(rounds):
        twin = load(best["code"])
        try:
            ideas = critic(best["rulebook"], ask)
        except json.JSONDecodeError:
            ideas = []
        broken = compare(legacy, twin, ideas).mismatches
        best["critic_found"] += len(broken)
        wrong = broken + attack(legacy, twin, best["code"]).mismatches[:60]
        if not wrong:
            break
        listed = "\n".join(f"{row(p, want)}   (your code said {got[0]} {got[1]})"
                           for p, want, got in wrong[:80])
        reply = ask(f"{TASK}\nYour rulebook:\n{best['rulebook']}\nYour code:\n"
                    f"```python\n{best['code']}```\nIt is wrong on these parcels:\n{listed}\n"
                    "Fix the rule that is wrong or missing and reply in the same format.")
        try:
            new_rules, code = blocks(reply)
            result = score(legacy, load(code), code)
        except (ValueError, SyntaxError):
            continue
        if sum(result) > sum(best["after"]):
            best.update(code=code, rulebook=new_rules, after=result)
    return best


def main() -> None:
    if (FOLDER / "result.json").exists():
        return
    artifacts = ROOT / "artifacts"
    try:
        outcome = repair(Recorder(), (artifacts / "twin.py").read_text(encoding="utf-8"),
                         (artifacts / "rulebook.md").read_text(encoding="utf-8"), llm.complete)
    except SystemExit as stop:
        if "no model answered" not in str(stop):
            raise
        sys.exit(4)
    FOLDER.mkdir(parents=True, exist_ok=True)
    (FOLDER / "twin.py").write_text(outcome.pop("code"), encoding="utf-8")
    (FOLDER / "rulebook.md").write_text(outcome.pop("rulebook"), encoding="utf-8")
    (FOLDER / "result.json").write_text(json.dumps(outcome, indent=2), encoding="utf-8")
    print(outcome)


if __name__ == "__main__":
    main()
