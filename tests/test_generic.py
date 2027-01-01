import random
import shutil

import pytest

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


def test_payroll_remembers_the_year():
    run = program("payroll")
    assert run("12000000") == "10830.00"
    assert run("12000401") == "13830.00"  # 40 extra hours at 50 an hour, one and a half times
    year = [float(x) for x in run("\n".join(["12000000"] * 12)).split()]
    assert year[6] == 10830 and year[7] == 12000 - (9000 - 7 * 1170) and year[11] == 12500  # the fund is full, then the yearly extra


def test_claims():
    run = program("claims")
    assert run("00525001400010") == "PAY 5000" and run("00525001220010") == "PAY 3750"
    assert run("00525001400031") == "REFUSE 0" and run("09900001400091") == "REFUSE 0" and run("06000001400001") == "MANUAL 59750"


@pytest.mark.skipif(not shutil.which("gfortran"), reason="Fortran is not installed")
def test_a_fortran_program():
    run = program("loan")
    assert run("12000 12 1") == "1055" and run("999 12 1") == "NO" and run("100001 24 3") == "NO"


def test_every_case_gets_an_answer():
    for name in TARGETS:
        if name == "loan" and not shutil.which("gfortran"):
            continue
        run, rng = program(name), random.Random(5)
        assert len({run(TARGETS[name].case(rng)) for _ in range(60)}) > 5, name


def test_tax():
    run = program("tax")
    assert run("0030000" "0" "1" "00000") == "0.00" and run("0040000" "0" "1" "00000") == "1000.00"
    assert run("0100000" "0" "1" "00000") == "8000.00"  # 60,000 at 10 percent, then 10,000 at 20
    assert run("0100000" "2" "1" "00000") == "7000.00" and run("0100000" "0" "2" "00000") == "7200.00"
    assert run("0100000" "0" "1" "20000") == "5800.00"  # only 12,000 of the gifts count
