import pytest

from shadowtwin.runner import Parcel, run

# Passes CI until the runner is written. Other errors still fail.
pytestmark = pytest.mark.xfail(raises=NotImplementedError)


def test_program_answers():
    status, price = run(Parcel(1000, 1, False, False, 0, 1))
    assert status == "OK" and price > 0


def test_same_input_same_output():
    parcel = Parcel(12345, 3, True, True, 80000, 6)
    assert run(parcel) == run(parcel)


def test_bad_input_rejected():
    assert run(Parcel(0, 1, False, False, 0, 1))[0] == "REJECT"


def test_out_of_range_field():
    with pytest.raises(ValueError):
        Parcel(1000000, 1, False, False, 0, 1).encode()
