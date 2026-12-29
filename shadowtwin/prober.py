"""Collects observations from the legacy program.

Two strategies:
  explore()     random inputs, to see the general behaviour
  find_jumps()  bisection on one number, to locate thresholds where the answer jumps
It knows the input fields and their ranges, and nothing about the rules.
"""
import argparse
import json
import random
from dataclasses import asdict, replace
from pathlib import Path

from shadowtwin.runner import ROOT, Parcel, run

NUMERIC = {"weight_g": (0, 100_000), "value": (0, 5_000_000)}


class Recorder:
    """Calls the program once per distinct input and remembers the answer."""

    def __init__(self, program=run):
        self.program = program
        self.seen: dict[Parcel, tuple[str, int]] = {}

    def __call__(self, parcel: Parcel) -> tuple[str, int]:
        if parcel not in self.seen:
            self.seen[parcel] = self.program(parcel)
        return self.seen[parcel]

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w") as out:
            for parcel, (status, price) in self.seen.items():
                out.write(json.dumps({**asdict(parcel), "status": status, "price": price}) + "\n")


def random_parcel(rng: random.Random) -> Parcel:
    return Parcel(
        weight_g=rng.randint(*NUMERIC["weight_g"]),
        zone=rng.randint(0, 5),
        fragile=rng.random() < 0.5,
        member=rng.random() < 0.5,
        value=rng.randint(*NUMERIC["value"]),
        day=rng.randint(0, 8),
    )


def explore(record: Recorder, rng: random.Random, count: int) -> None:
    for _ in range(count):
        record(random_parcel(rng))


def find_jumps(record: Recorder, base: Parcel, field: str, parts: int = 64,
               min_jump: int = 100) -> list[int]:
    """Return values v where the answer jumps between v - 1 and v.

    A jump is a status change or a price change of at least min_jump halalas.
    Smooth slopes are ignored. Two jumps that cancel out inside one step are missed.
    """
    low, high = NUMERIC[field]

    def answer(value: int):
        return record(replace(base, **{field: value}))

    def differs(a: int, b: int) -> bool:
        (status_a, price_a), (status_b, price_b) = answer(a), answer(b)
        return status_a != status_b or abs(price_a - price_b) >= min_jump

    jumps = []

    def search(a: int, b: int) -> None:
        if not differs(a, b):
            return
        if b - a == 1:
            jumps.append(b)
            return
        middle = (a + b) // 2
        search(a, middle)
        search(middle, b)

    step = max(1, (high - low) // parts)
    points = [*range(low, high, step), high]
    for a, b in zip(points, points[1:]):
        search(a, b)
    return jumps


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--seed", type=int, default=1)
    args.add_argument("--random", type=int, default=2000)
    args.add_argument("--contexts", type=int, default=40)
    args.add_argument("--out", type=Path, default=ROOT / "data" / "observations.jsonl")
    opts = args.parse_args()

    rng = random.Random(opts.seed)
    record = Recorder()
    explore(record, rng, opts.random)
    found = {field: set() for field in NUMERIC}
    for _ in range(opts.contexts):
        base = replace(random_parcel(rng), zone=rng.randint(1, 4), day=rng.randint(1, 7),
                       weight_g=rng.randint(1, 60_000))
        for field in NUMERIC:
            found[field].update(find_jumps(record, base, field))
    record.save(opts.out)
    print(f"{len(record.seen)} observations saved to {opts.out}")
    for field, jumps in found.items():
        print(f"{field}: {len(jumps)} thresholds found")


if __name__ == "__main__":
    main()
