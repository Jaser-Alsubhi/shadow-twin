"""Measures how often a twin gives the same answer as the legacy program."""
import random
from dataclasses import asdict, dataclass

from shadowtwin.prober import random_parcel
from shadowtwin.runner import Parcel


def sample(seed: int, count: int) -> list[Parcel]:
    """Random parcels, half anywhere and half on round numbers, where rules tend to sit."""
    rng = random.Random(seed)
    parcels = []
    for index in range(count):
        p = random_parcel(rng)
        if index % 2:
            near = rng.choice((-1, 0, 1))
            p = Parcel(max(0, rng.randrange(0, 100_001, 1000) + near), p.zone, p.fragile,
                       p.member, max(0, rng.randrange(0, 5_000_001, 10_000) + near), p.day)
        parcels.append(p)
    return parcels


@dataclass
class Report:
    total: int
    matched: int
    mismatches: list

    @property
    def rate(self) -> float:
        return self.matched / self.total if self.total else 0.0


def call(twin, parcel: Parcel) -> tuple[str, int]:
    try:
        status, price = twin(**asdict(parcel))
        return str(status), int(price)
    except Exception as error:  # a crashing twin is a wrong answer, not a crash here
        return "ERROR:" + type(error).__name__, 0


def compare(legacy, twin, parcels) -> Report:
    mismatches = []
    for p in parcels:
        expected, got = legacy(p), call(twin, p)
        if expected != got:
            mismatches.append((p, expected, got))
    return Report(len(parcels), len(parcels) - len(mismatches), mismatches)
