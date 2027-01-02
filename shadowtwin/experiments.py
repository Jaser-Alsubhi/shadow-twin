"""Runs the evaluation one agent run at a time, and can be stopped and resumed.

Each finished run is one file in artifacts/experiments, so nothing is ever repeated.
Exit codes: 0 one run finished, 3 nothing left to do, 4 no model available for now.
"""
import argparse
import json
import sys
import time
from statistics import mean

from shadowtwin import baseline, llm
from shadowtwin.agent import run_agent
from shadowtwin.benchmark import build
from shadowtwin.compare import compare, sample
from shadowtwin.prober import Recorder
from shadowtwin.runner import ROOT, run

FOLDER = ROOT / "artifacts" / "experiments"
PENDING = ROOT / "artifacts" / "pending"  # answers of a run the daily limit cut short
PROGRAMS = range(1, 21)  # generated programs; 0 means the sealed program


def plan() -> list[tuple[int, int, bool]]:
    """(program, run number, experiments on), most useful first."""
    tasks = [(p, 1, True) for p in range(1, 6)]
    tasks += [(0, r, True) for r in range(1, 6)]
    tasks += [(p, 1, False) for p in range(0, 6)]
    tasks += [(p, 1, True) for p in PROGRAMS if p > 5]
    return tasks


def name(program: int, number: int, experiments: bool) -> str:
    return f"p{program:02d}-r{number}{'' if experiments else '-noexp'}.json"


def one(program: int, number: int, experiments: bool, ask) -> dict:
    binary = build(program) if program else None
    record = Recorder((lambda p: run(p, binary)) if binary else run)
    base = compare(record, baseline.train(record), sample(999, 5000)).rate
    before = dict(llm.usage)
    llm.used.clear()
    start = time.monotonic()
    result = run_agent(record, ask, seed=number, experiments=experiments)
    return {
        "program": program, "run": number, "experiments": experiments, "baseline": base,
        "agent": result["holdout_rate"], "no_repair": result["first_holdout_rate"],
        "history": result["history"], "model": ", ".join(sorted(llm.used)),
        "seconds": round(time.monotonic() - start + llm.memo["seconds"]),
        **{key: llm.usage[key] - before[key] for key in llm.usage},
        "rulebook": result["rulebook"], "code": result["code"],
    }


def results() -> list[dict]:
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(FOLDER.glob("*.json"))]


def pct(values) -> str:
    return f"{mean(values):.2%}" if values else "not run"


def report(rows: list[dict]) -> str:
    full = [r for r in rows if r["experiments"]]
    lines = ["# Results", "", "Written by `python3 -m shadowtwin.experiments --report`.", "",
             f"{len(rows)} of {len(plan())} planned runs finished.", "",
             "| Program | Runs | Baseline | Agent average | Agent worst |",
             "|---|---|---|---|---|"]
    for program in sorted({r["program"] for r in full}):
        group = [r for r in full if r["program"] == program]
        label = str(program) if program else "sealed"
        lines.append(f"| {label} | {len(group)} | {group[0]['baseline']:.2%} | "
                     f"{pct([r['agent'] for r in group])} | {min(r['agent'] for r in group):.2%} |")
    pairs = [(r, f) for r in rows if not r["experiments"]
             for f in full if (f["program"], f["run"]) == (r["program"], r["run"])]
    lines += ["", "## Removing parts", "", "| Setup | Average |", "|---|---|",
              f"| Full agent | {pct([r['agent'] for r in full])} |",
              f"| No repair loop (first attempt) | {pct([r['no_repair'] for r in full])} |",
              f"| No experiments, on {len(pairs)} paired programs | "
              f"{pct([r['agent'] for r, _ in pairs])} against {pct([f['agent'] for _, f in pairs])} |"]
    if rows:
        lines += ["", "## Cost per run", "", "| Measure | Average |", "|---|---|",
                  f"| Model calls | {mean(r['calls'] for r in rows):.1f} |",
                  f"| Input tokens | {mean(r['input_tokens'] for r in rows):,.0f} |",
                  f"| Output tokens | {mean(r['output_tokens'] for r in rows):,.0f} |",
                  f"| Minutes | {mean(r['seconds'] for r in rows) / 60:.1f} |"]
    return "\n".join(lines) + "\n"


def write_report() -> None:
    rows = results()
    (ROOT / "docs" / "RESULTS.md").write_text(report(rows), encoding="utf-8")
    site = [{"program": r["program"], "agent": r["agent"]} for r in rows
            if r["program"] and r["run"] == 1 and r["experiments"]]
    (ROOT / "artifacts" / "benchmark_agent.json").write_text(json.dumps(site, indent=2),
                                                             encoding="utf-8")


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--report", action="store_true", help="only rebuild the report")
    if args.parse_args().report:
        write_report()
        return
    FOLDER.mkdir(parents=True, exist_ok=True)
    todo = [t for t in plan() if not (FOLDER / name(*t)).exists()]
    if not todo:
        sys.exit(3)
    task = todo[0]
    print(f"running {name(*task)} ({len(todo)} left)", flush=True)
    llm.remember(PENDING / name(*task))
    try:
        outcome = one(*task, llm.complete)
    except SystemExit as stop:
        if "no model answered" not in str(stop):
            raise
        print(stop)
        sys.exit(4)
    (FOLDER / name(*task)).write_text(json.dumps(outcome, indent=2), encoding="utf-8")
    write_report()
    llm.forget()
    print(f"agent {outcome['agent']:.2%}, baseline {outcome['baseline']:.2%}")


if __name__ == "__main__":
    main()
