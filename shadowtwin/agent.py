"""The agent: observe, guess the rules, write a twin, test it, learn from the mistakes.

The model never sees the COBOL source. It sees inputs and outputs only.
The final score is measured on parcels the model was never shown.
"""
import argparse
import json
import random
import re
from dataclasses import replace

from shadowtwin import llm
from shadowtwin.compare import compare, sample
from shadowtwin.prober import NUMERIC, Recorder, find_jumps, random_parcel
from shadowtwin.runner import ROOT
from shadowtwin.sandbox import load

OUT = ROOT / "artifacts"

TASK = """You are reverse engineering an old parcel pricing program. You cannot see its code.
Inputs: weight_g (int, grams), zone (int), fragile (bool), member (bool),
value (int, declared value in halalas), day (int).
Output: a status (OK, REJECT or MANUAL) and a price in halalas (int).

Find the exact rules, including order of operations and rounding.

Reply with exactly two fenced blocks:
1. ```markdown``` a rulebook in plain English, one numbered rule per line. State how
   sure you are of each rule.
2. ```python``` a function price_parcel(weight_g, zone, fragile, member, value, day)
   returning (status, price). Only `import math` is allowed.
"""


def row(parcel, answer) -> str:
    return (f"{parcel.weight_g},{parcel.zone},{int(parcel.fragile)},{int(parcel.member)},"
            f"{parcel.value},{parcel.day} -> {answer[0]} {answer[1]}")


def evidence(record, seed: int, experiments: bool = True) -> str:
    """Controlled experiments: change one thing at a time, and show where answers jump."""
    rng = random.Random(seed)
    lines = ["Columns: weight_g,zone,fragile,member,value,day -> status price", "",
             "Experiments (same parcel, one field changed at a time):"]
    for number in range(8 if experiments else 0):
        base = replace(random_parcel(rng), weight_g=rng.randint(500, 20_000),
                       zone=rng.randint(1, 4), value=rng.randint(0, 200_000),
                       day=rng.randint(1, 4))
        lines.append(f"# base {number}")
        changes = [{}, *({"zone": z} for z in range(6)), *({"day": d} for d in range(9)),
                   {"fragile": not base.fragile}, {"member": not base.member},
                   *({"weight_g": w} for w in (0, 1, 999, 1000, 1001, 2000))]
        lines += [row(p, record(p)) for p in (replace(base, **c) for c in changes)]
        for field in NUMERIC:
            for at in find_jumps(record, base, field)[:12]:
                pair = (replace(base, **{field: at - 1}), replace(base, **{field: at}))
                lines.append(f"# {field} jumps at {at}")
                lines += [row(p, record(p)) for p in pair]
    lines += ["", "Random parcels:"]
    count = 150 if experiments else 600
    lines += [row(p, record(p)) for p in (random_parcel(rng) for _ in range(count))]
    return "\n".join(lines)


def blocks(reply: str) -> tuple[str, str]:
    found = dict(re.findall(r"```(markdown|python)\n(.*?)```", reply, re.S))
    if "python" not in found:
        raise ValueError("the reply had no python block")
    return found.get("markdown", ""), found["python"]


def run_agent(record, ask, rounds: int = 6, seed: int = 1, log=print,
              experiments: bool = True) -> dict:
    seen = evidence(record, seed, experiments)
    prompt = f"{TASK}\n{seen}"
    best = first = None
    history = []
    for number in range(1, rounds + 1):
        try:
            rulebook, code = blocks(ask(prompt))
            twin = load(code)
        except (ValueError, SyntaxError) as error:
            log(f"round {number}: unusable reply ({error})")
            prompt = f"{TASK}\n{seen}\n\nYour last reply could not be used: {error}"
            continue
        report = compare(record, twin, sample(seed + number, 3000))
        history.append(report.rate)
        first = first or code
        log(f"round {number}: {report.rate:.2%} match, {len(report.mismatches)} mismatches")
        if best is None or report.rate > best["rate"]:
            best = {"rate": report.rate, "rulebook": rulebook, "code": code}
        if not report.mismatches:
            break
        wrong = "\n".join(f"{row(p, want)}   (your code said {got[0]} {got[1]})"
                          for p, want, got in report.mismatches[:60])
        prompt = (f"{TASK}\n{seen}\n\nYour best rulebook so far:\n{best['rulebook']}\n"
                  f"Your best code so far:\n```python\n{best['code']}```\n"
                  f"It matched {best['rate']:.2%}. The latest attempt was wrong here:\n{wrong}\n"
                  "Work out which rule is wrong or missing, then reply in the same format.")
    if best is None:
        raise SystemExit("the model never produced usable code")
    final = compare(record, load(best["code"]), sample(90_000 + seed, 10_000))
    # What the first usable attempt scored: the result without the repair loop.
    unrepaired = compare(record, load(first), sample(90_000 + seed, 10_000))
    best.update(history=history, holdout_rate=final.rate, holdout_total=final.total,
                first_holdout_rate=unrepaired.rate)
    return best


def save(result: dict) -> None:
    OUT.mkdir(exist_ok=True)
    (OUT / "rulebook.md").write_text(result["rulebook"], encoding="utf-8")
    (OUT / "twin.py").write_text(result["code"], encoding="utf-8")
    keep = {k: result[k] for k in ("holdout_rate", "holdout_total", "history", "model")}
    (OUT / "result.json").write_text(json.dumps(keep, indent=2), encoding="utf-8")


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--rounds", type=int, default=6)
    opts = args.parse_args()
    result = run_agent(Recorder(), llm.complete, rounds=opts.rounds)
    result["model"] = ", ".join(sorted(llm.used))
    save(result)
    print(f"final score on parcels it never saw: {result['holdout_rate']:.2%}")


if __name__ == "__main__":
    main()
