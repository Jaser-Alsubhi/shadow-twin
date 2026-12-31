"""Attacks the twin where it is most likely to be wrong: around its own numbers.

Every constant in the twin's code is a claimed threshold. This asks the old program
and the twin about parcels just below, on and above each one. No AI is involved.
"""
import ast
import random

from shadowtwin.compare import compare
from shadowtwin.prober import NUMERIC
from shadowtwin.runner import Parcel


def constants(source: str) -> list[int]:
    return sorted({node.value for node in ast.walk(ast.parse(source))
                   if isinstance(node, ast.Constant) and type(node.value) is int})


def edges(source: str, field: str) -> list[int]:
    low, high = NUMERIC[field]
    near = {c + d for c in constants(source) for d in (-1, 0, 1)} | {low, low + 1, high}
    return sorted(v for v in near if low <= v <= high)


def parcels(source: str, count: int = 20_000, seed: int = 7) -> list[Parcel]:
    rng = random.Random(seed)
    weights, values = edges(source, "weight_g"), edges(source, "value")
    return [Parcel(rng.choice(weights), rng.randint(0, 5), rng.random() < 0.5,
                   rng.random() < 0.5, rng.choice(values), rng.randint(0, 8))
            for _ in range(count)]


def attack(legacy, twin, source: str, count: int = 20_000):
    return compare(legacy, twin, parcels(source, count))
