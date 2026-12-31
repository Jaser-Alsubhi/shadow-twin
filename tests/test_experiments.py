from shadowtwin import experiments


def test_plan_has_every_program_once_and_the_sealed_one_five_times():
    plan = experiments.plan()
    assert len(plan) == len(set(plan))
    for program in range(0, 6):
        assert (program, 1, False) in plan
    assert all((p, 1, True) in plan for p in range(1, 21))
    assert all((0, r, True) in plan for r in range(1, 6))
    assert len(plan) == 31


def test_one_run_records_scores_and_cost():
    reply = ("```markdown\n1. rule\n```\n```python\ndef price_parcel(weight_g, zone, fragile, "
             "member, value, day):\n    return 'OK', 1\n```")
    row = experiments.one(1, 1, False, lambda _: reply)
    assert row["agent"] == row["no_repair"] < row["baseline"]
    assert "Full agent" in experiments.report([row])
