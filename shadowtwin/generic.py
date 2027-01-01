"""The same loop for any program that turns text into text.

A case is the whole input as one string. A program with memory gets several lines in
one case, so the twin has to reproduce what the program remembers between them.
"""
import datetime
import random
import subprocess
from dataclasses import dataclass
from typing import Callable

from shadowtwin import llm
from shadowtwin.runner import ROOT
from shadowtwin.sandbox import load

BUILD = ROOT / "build" / "generic"

TASK = """You are reverse engineering an old program. You cannot see its code.
Below are inputs and the exact output for each. Find the rules.

Reply with exactly two fenced blocks:
1. ```markdown``` a numbered rulebook in plain English.
2. ```python``` a function solve(text: str) -> str that returns the output for an input.
   Lines are separated by newline characters. Only `import math` is allowed.
"""


@dataclass
class Target:
    source: str
    flags: list[str]
    case: Callable[[random.Random], str]
    arguments: bool  # True: the input is command line arguments. False: standard input.


def day(rng: random.Random) -> str:
    start = datetime.date(1700, 1, 1).toordinal()
    end = datetime.date(2400, 12, 31).toordinal()
    return datetime.date.fromordinal(rng.randint(start, end)).strftime("%Y%m%d")


def orders(rng: random.Random) -> str:
    return "\n".join(f"{rng.randrange(100, 90_000):06d}" for _ in range(rng.randint(1, 12)))


def months(rng: random.Random) -> str:
    basic = rng.randrange(3_000, 15_000, 50)
    return "\n".join(f"{basic:05d}{rng.choice((0, rng.randrange(100), 39, 40, 41)):02d}{rng.randint(1, 3)}" for _ in range(rng.randint(1, 13)))


def claim(rng: random.Random) -> str:
    amount = rng.choice((rng.randrange(0, 4_000), rng.randrange(4_000, 20_000), rng.randrange(20_000, 120_000), 9_999, 10_000))
    return f"{amount:06d}{rng.randint(0, 20):02d}{rng.choice((rng.randint(18, 80), 22, 23)):02d}{rng.choice((0, 0, 1, 2, 3, 4, 5, 6))}{rng.choice((rng.randint(0, 30), rng.randint(0, 120), 30, 31, 90, 91)):03d}"


def income(rng: random.Random) -> str:
    amount = rng.choice((rng.randrange(0, 400_000), rng.randrange(0, 60_000), 30_000, 30_001, 90_000, 90_001, 250_000, 250_001))
    return f"{amount:07d}{rng.randint(0, 6)}{rng.randint(1, 2)}{rng.choice((0, rng.randrange(0, 40_000), 12_000, 12_001)):05d}"


def loan(rng: random.Random) -> str:
    return f"{rng.choice((rng.randrange(500, 250_000), 1_000 * rng.randint(1, 200), 999, 100_001))} {rng.choice((rng.randint(1, 66), 12, 13, 60, 61))} {rng.randint(1, 3)}"


TARGETS = {
    "daysdiff": Target("third_party/daysdiff.cbl", ["-std=mf"],
                       lambda r: f"{day(r)} {day(r)}", True),
    "weekday": Target("third_party/weekday.cbl", ["-std=mf"], day, True),
    "loyalty": Target("loyalty.cob", ["-free"], orders, False),
    "payroll": Target("payroll.cob", ["-free"], months, False),
    "claims": Target("claims.cob", ["-free"], claim, False),
    "tax": Target("tax.cob", ["-free"], income, False),
    "loan": Target("loanfee.f", [], loan, False),
}


def program(name: str) -> Callable[[str], str]:
    """Compile the program and return a function that runs it on one case."""
    target = TARGETS[name]
    BUILD.mkdir(parents=True, exist_ok=True)
    binary = BUILD / name
    compiler = ["gfortran"] if target.source.endswith(".f") else ["cobc", "-x"]
    subprocess.run([*compiler, *target.flags, "-o", str(binary), str(ROOT / "legacy" / target.source)], check=True, capture_output=True)

    def answer(text: str) -> str:
        arguments = text.split() if target.arguments else []
        done = subprocess.run([str(binary), *arguments],
                              input=None if target.arguments else text + "\n",
                              capture_output=True, text=True, timeout=5, check=True)
        return done.stdout.strip()

    return answer


def call(twin, text: str) -> str:
    try:
        return str(twin(text)).strip()
    except Exception as error:  # a crashing twin is a wrong answer
        return "ERROR:" + type(error).__name__


def recover(legacy, case, ask, rounds: int = 4, seed: int = 1, log=print) -> dict:
    rng = random.Random(seed)
    shown = [case(rng) for _ in range(150)]
    seen = "\n".join(f"input: {text!r} output: {legacy(text)!r}" for text in shown)
    checks = [(text, legacy(text)) for text in (case(rng) for _ in range(1_000))]
    held = random.Random(seed + 90_000)
    final = [(text, legacy(text)) for text in (case(held) for _ in range(2_000))]
    prompt, best, history = f"{TASK}\n{seen}", None, []
    for number in range(1, rounds + 1):
        try:
            found = llm_blocks(ask(prompt))
            twin = load(found[1], "solve")
        except (ValueError, SyntaxError) as error:
            log(f"round {number}: unusable reply ({error})")
            continue
        wrong = [(t, want, call(twin, t)) for t, want in checks if call(twin, t) != want]
        rate = 1 - len(wrong) / len(checks)
        history.append(rate)
        log(f"round {number}: {rate:.2%} match")
        if best is None or rate > best["rate"]:
            best = {"rate": rate, "rulebook": found[0], "code": found[1]}
        if not wrong:
            break
        listed = "\n".join(f"input: {t!r} right: {want!r} yours: {got!r}"
                           for t, want, got in wrong[:40])
        prompt = f"{TASK}\n{seen}\n\nYour code:\n```python\n{best['code']}```\n" \
                 f"It was wrong here:\n{listed}\nFix it and reply in the same format."
    if best is None:
        raise SystemExit("the model never produced usable code")
    twin = load(best["code"], "solve")
    best.update(history=history,
                holdout_rate=sum(call(twin, t) == want for t, want in final) / len(final))
    return best


def llm_blocks(reply: str) -> tuple[str, str]:
    from shadowtwin.agent import blocks
    return blocks(reply)


def run_target(name: str, ask=llm.complete) -> dict:
    llm.used.clear()
    result = recover(program(name), TARGETS[name].case, ask)
    return {"program": name, "model": ", ".join(sorted(llm.used)), **result}
