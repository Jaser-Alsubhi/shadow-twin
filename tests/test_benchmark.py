from shadowtwin.benchmark import build
from shadowtwin.runner import Parcel, run


def test_generated_programs_compile_and_answer(tmp_path):
    for seed in (1, 2, 3):
        status, price = run(Parcel(2500, 2, False, False, 1000, 1), build(seed, tmp_path))
        assert status == "OK" and price > 0
