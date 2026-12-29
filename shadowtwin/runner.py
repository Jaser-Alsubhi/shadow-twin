"""Runs the legacy program as a black box. The agent only ever calls run().

YOUR FIRST TASK: fill in encode() and run() until `make test` passes.

The program reads one line from stdin, fixed width, no separators:
    weight_g  6 digits, zero padded
    zone      1 digit
    fragile   Y or N
    member    Y or N
    value     7 digits, zero padded
    day       1 digit
It prints one line: a status word, a space, then the price in halalas.
"""
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BINARY = ROOT / "build" / "parcel"


@dataclass(frozen=True)
class Parcel:
    weight_g: int
    zone: int
    fragile: bool
    member: bool
    value: int
    day: int

    def encode(self) -> str:
        """Return the input line. Raise ValueError if a number does not fit its field."""
        raise NotImplementedError


def run(parcel: Parcel) -> tuple[str, int]:
    """Run BINARY with the encoded parcel and return (status, price)."""
    raise NotImplementedError
