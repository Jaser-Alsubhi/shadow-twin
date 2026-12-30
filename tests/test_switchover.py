from shadowtwin.compare import compare, sample
from shadowtwin.switchover import rollout


def fake_legacy(p):
    return "OK", 500 + p.weight_g // 1000


def good_twin(weight_g, **_):
    return "OK", 500 + weight_g // 1000


def test_good_twin_switches_over_and_bad_twin_rolls_back():
    parcels = sample(1, 400)
    assert rollout(fake_legacy, good_twin, parcels)["outcome"] == "switched_over"
    result = rollout(fake_legacy, lambda **_: ("OK", 0), parcels)
    assert result["outcome"] == "rolled_back"
    assert len(result["stages"]) == 1


def test_crashing_twin_counts_as_wrong():
    report = compare(fake_legacy, lambda **_: 1 / 0, sample(1, 10))
    assert report.matched == 0
