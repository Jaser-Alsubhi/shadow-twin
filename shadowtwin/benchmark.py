"""Tests the agent on programs nobody wrote by hand.

Each seed produces a new COBOL pricing program with random rules, so neither the
author nor the prompt can have been tuned to it.
"""
import argparse
import json
import random
import subprocess
from pathlib import Path

from shadowtwin import baseline, llm
from shadowtwin.agent import run_agent
from shadowtwin.compare import compare, sample
from shadowtwin.prober import Recorder
from shadowtwin.runner import ROOT, run

WORK = ROOT / "build" / "unseen"


def generate(seed: int) -> str:
    """Return the source of a random pricing program with the usual input line."""
    r = random.Random(seed)
    base = [r.randrange(800, 6000, 100) for _ in range(4)]
    step = r.choice((250, 500, 1000))
    rules = [
        f"IF WEIGHT = 0 OR ZONE < 1 OR ZONE > 4 OR WDAY < 1 OR WDAY > 7",
        f"    MOVE 'REJECT' TO STATUS-OUT",
        f"ELSE IF WEIGHT > {r.randrange(30000, 80000, 5000)}",
        f"    MOVE 'MANUAL' TO STATUS-OUT",
        "ELSE",
        "    EVALUATE ZONE",
        *[f"        WHEN {z} MOVE {b} TO PRICE" for z, b in enumerate(base, 1)],
        "    END-EVALUATE",
        f"    IF WEIGHT > {r.randrange(1000, 6000, 1000)}",
        f"        COMPUTE PRICE = PRICE + ((WEIGHT - 1) / {step}) * {r.randrange(50, 400, 10)}",
        "    END-IF",
    ]
    extras = [
        ["IF FRAGILE = 'Y'", f"    ADD {r.randrange(200, 1500, 50)} TO PRICE", "END-IF"],
        ["IF MEMBER = 'Y'", f"    COMPUTE PRICE = PRICE * {r.randrange(80, 97)} / 100", "END-IF"],
        [f"IF WDAY = {r.randrange(1, 8)}",
         f"    COMPUTE PRICE = PRICE * {r.randrange(103, 130)} / 100", "END-IF"],
        [f"IF DECLARED > {r.randrange(50_000, 500_000, 10_000)}",
         f"    COMPUTE PRICE = PRICE + DECLARED * {r.randrange(1, 4)} / 100", "END-IF"],
    ]
    r.shuffle(extras)  # the order of operations changes the answer
    rules += [f"    {line}" for extra in extras for line in extra]
    rules += ["    MOVE 'OK' TO STATUS-OUT", "END-IF", "END-IF"]
    return "\n".join([
        "IDENTIFICATION DIVISION.", f"PROGRAM-ID. UNSEEN{seed}.", "DATA DIVISION.",
        "WORKING-STORAGE SECTION.",
        "01 LINE-IN.", "   05 WEIGHT PIC 9(6).", "   05 ZONE PIC 9.", "   05 FRAGILE PIC X.",
        "   05 MEMBER PIC X.", "   05 DECLARED PIC 9(7).", "   05 WDAY PIC 9.",
        "01 STATUS-OUT PIC X(6).", "01 PRICE PIC 9(9) VALUE 0.", "01 PRICE-OUT PIC Z(8)9.",
        "PROCEDURE DIVISION.", "ACCEPT LINE-IN", *rules,
        "MOVE PRICE TO PRICE-OUT",
        "DISPLAY FUNCTION TRIM(STATUS-OUT) ' ' FUNCTION TRIM(PRICE-OUT)",
        "STOP RUN.", "",
    ])


def build(seed: int, folder: Path = WORK) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    source, binary = folder / f"unseen{seed}.cob", folder / f"unseen{seed}"
    source.write_text(generate(seed), encoding="utf-8")
    subprocess.run(["cobc", "-x", "-free", "-o", str(binary), str(source)], check=True,
                   capture_output=True)
    return binary


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--programs", type=int, default=5)
    args.add_argument("--agent", action="store_true", help="also run the AI agent (costs money)")
    opts = args.parse_args()
    results = []
    for seed in range(1, opts.programs + 1):
        binary = build(seed)
        record = Recorder(lambda p: run(p, binary))
        model = baseline.train(record)
        score = {"program": seed,
                 "baseline": compare(record, model, sample(999, 5000)).rate}
        if opts.agent:
            score["agent"] = run_agent(record, llm.complete)["holdout_rate"]
        results.append(score)
        print(score)
    name = "benchmark_agent.json" if opts.agent else "benchmark_baseline.json"
    (ROOT / "artifacts" / name).write_text(json.dumps(results, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
