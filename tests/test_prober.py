from shadowtwin.prober import Recorder, find_jumps
from shadowtwin.runner import Parcel

BASE = Parcel(1000, 1, False, False, 0, 1)


def fake(parcel):
    """A made-up program: one threshold on weight, plus a smooth slope."""
    return "OK", (500 if parcel.weight_g < 1234 else 900) + parcel.weight_g // 1000


def test_finds_the_threshold_and_ignores_the_slope():
    assert find_jumps(Recorder(fake), BASE, "weight_g") == [1234]


def test_same_input_is_only_run_once():
    calls = []
    record = Recorder(lambda p: calls.append(p) or ("OK", 1))
    record(BASE)
    record(BASE)
    assert len(calls) == 1
