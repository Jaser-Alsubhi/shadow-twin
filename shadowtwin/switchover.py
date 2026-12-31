"""Gradual switch-over from the legacy program to the twin, with automatic rollback.

At each stage a share of the traffic is answered by the twin. Every request is also
sent to the legacy program, so a wrong twin answer is noticed at once.
"""
import random

from shadowtwin.compare import call

STAGES = (0.01, 0.10, 0.50, 1.00)


def rollout(legacy, twin, parcels, max_error_rate: float = 0.001, seed: int = 0) -> dict:
    rng = random.Random(seed)
    size = len(parcels) // len(STAGES)
    stages = []
    for number, share in enumerate(STAGES):
        chunk = parcels[number * size:(number + 1) * size]
        wrong = served = 0
        for p in chunk:
            expected, got = legacy(p), call(twin, p)
            wrong += expected != got
            served += rng.random() < share
        error_rate = wrong / len(chunk) if chunk else 0.0
        passed = error_rate <= max_error_rate
        stages.append({"share": share, "requests": len(chunk), "served_by_twin": served,
                       "mismatches": wrong, "error_rate": error_rate, "passed": passed})
        if not passed:
            return {"outcome": "rolled_back", "stages": stages}
    return {"outcome": "switched_over", "stages": stages}


def audit(result: dict) -> list[str]:
    """One line for every decision the switch-over took, in order."""
    lines = [f"stage {s['share']:.0%}: {s['requests']} requests checked, "
             f"{s['mismatches']} wrong, {'continue' if s['passed'] else 'stop'}"
             for s in result["stages"]]
    return [*lines, "decision: " + result["outcome"].replace("_", " ")]
