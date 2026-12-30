"""Runs the legacy program as a black box.

The program reads one fixed-width line from stdin:
    weight_g (6 digits), zone (1), fragile (Y/N), member (Y/N), value (7), day (1)
and prints a status word and the price in halalas.
"""
import subprocess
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
        limits = (("weight_g", 999999), ("zone", 9), ("value", 9999999), ("day", 9))
        for name, top in limits:
            if not 0 <= getattr(self, name) <= top:
                raise ValueError(f"{name} must be between 0 and {top}")
        fragile = "Y" if self.fragile else "N"
        member = "Y" if self.member else "N"
        return (f"{self.weight_g:06d}{self.zone}{fragile}{member}"
                f"{self.value:07d}{self.day}")


def run(parcel: Parcel, binary=None) -> tuple[str, int]:
    """Run BINARY with the encoded parcel and return (status, price)."""
    done = subprocess.run([str(binary or BINARY)], input=parcel.encode() + "\n",
                          capture_output=True, text=True, timeout=5, check=True)
    status, price = done.stdout.split()
    return status, int(price)
