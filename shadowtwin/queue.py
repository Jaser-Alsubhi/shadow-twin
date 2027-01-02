"""The extra work, one step at a time.

--new does the missed rule and the new programs, which run before the main evaluation.
Without it, everything left is done, which is the repeat runs that wait until the end.

Exit codes match experiments: 0 one step done, 3 nothing left, 4 no model for now.
"""
import json
import sys

from shadowtwin import experiments, llm, repair
from shadowtwin.generic import TARGETS, run_target
from shadowtwin.runner import ROOT

ARTIFACTS = ROOT / "artifacts"
REPEATS = [(p, r, True) for r in (2, 3) for p in range(1, 6)]


def steps() -> list[tuple[str, object]]:
    found = [("repair", ARTIFACTS / "repaired" / "result.json")]
    found += [(name, ARTIFACTS / "generic" / f"{name}.json") for name in TARGETS]
    found += [(task, ARTIFACTS / "repeats" / experiments.name(*task)) for task in REPEATS]
    return found


def save(path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


def main() -> None:
    new_only = "--new" in sys.argv[1:]
    todo = [(step, path) for step, path in steps()
            if not path.exists() and (isinstance(step, str) or not new_only)]
    if not todo:
        sys.exit(3)
    step, path = todo[0]
    print(f"queued step {step} ({len(todo)} left)", flush=True)
    llm.remember(experiments.PENDING / f"queue-{path.parent.name}-{path.name}")
    try:
        if step == "repair":
            repair.main()
        elif isinstance(step, str):
            save(path, run_target(step))
        else:
            save(path, experiments.one(*step, llm.complete))
        llm.forget()
    except SystemExit as stop:
        if stop.code == 4 or "no model answered" in str(stop):
            sys.exit(4)
        raise


if __name__ == "__main__":
    main()
