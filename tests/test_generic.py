import random

from shadowtwin.generic import TARGETS, program, recover
from shadowtwin.queue import REPEATS, steps


def test_third_party_programs_run_unchanged():
    assert program("daysdiff")("20240101 20240131") == "0000030"
    assert program("weekday")("20261231") == "THURSDAY"


def test_loyalty_remembers_earlier_orders():
    run = program("loyalty")
    assert run("010000").split() == ["10000"]
    assert run("\n".join(["080000"] * 4)).split() == ["80000", "80000", "80000", "72100"]


def test_recover_scores_a_twin():
    code = "def solve(text):\n    return text.upper()"
    reply = f"```markdown\n1. upper case\n```\n```python\n{code}\n```"
    result = recover(str.upper, lambda r: r.choice("abc"), lambda _: reply)
    assert result["holdout_rate"] == 1.0


def test_queue_starts_with_the_repair():
    assert steps()[0][0] == "repair"
    assert len(steps()) == 1 + len(TARGETS) + len(REPEATS)
    assert TARGETS["loyalty"].case(random.Random(1))
